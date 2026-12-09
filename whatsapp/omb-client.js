// Talk to JournalBot / OpenMausBot on the local TCP port as the owner.
// Same rules as the sign-in gateway: Host 127.0.0.1:8799, no proxy/browser headers.
import http from "node:http";
import { randomBytes } from "node:crypto";

const FINAL_JOB_STATES = new Set(["needs-input", "completed", "failed", "stalled", "idle"]);

export function createOmbClient({
  baseHost = process.env.JOURNALBOT_OMB_UPSTREAM || "127.0.0.1:8799",
  hostHeader = process.env.JOURNALBOT_OMB_HOST_HEADER || "127.0.0.1:8799",
  preferredBotId = process.env.JOURNALBOT_WHATSAPP_BOT_ID || null,
  fetchImpl = null, // injectable for tests
} = {}) {
  const [hostname, portStr] = String(baseHost).replace(/^https?:\/\//, "").split(":");
  const port = Number(portStr) || 8799;

  async function request(path, { method = "GET", body, timeoutMs = 60_000 } = {}) {
    if (fetchImpl) {
      const res = await fetchImpl(path, {
        method,
        headers: {
          host: hostHeader,
          "content-type": "application/json",
          accept: "application/json",
        },
        body: body != null ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
      });
      const text = typeof res.body === "string" ? res.body : JSON.stringify(res.body ?? {});
      let json = null;
      try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text }; }
      if ((res.status || 200) >= 400) {
        const err = new Error(json?.error || ("OpenMausBot HTTP " + res.status));
        err.status = res.status;
        err.body = json;
        throw err;
      }
      return json;
    }

    return new Promise((resolve, reject) => {
      const payload = body != null ? Buffer.from(typeof body === "string" ? body : JSON.stringify(body)) : null;
      const req = http.request(
        {
          hostname: hostname || "127.0.0.1",
          port,
          path,
          method,
          headers: {
            host: hostHeader,
            accept: "application/json",
            ...(payload
              ? { "content-type": "application/json", "content-length": payload.length }
              : {}),
          },
        },
        (res) => {
          const chunks = [];
          res.on("data", (c) => chunks.push(c));
          res.on("end", () => {
            const text = Buffer.concat(chunks).toString("utf8");
            let json = null;
            try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text }; }
            if (res.statusCode >= 400) {
              const err = new Error(json?.error || ("OpenMausBot HTTP " + res.statusCode));
              err.status = res.statusCode;
              err.body = json;
              reject(err);
              return;
            }
            resolve(json);
          });
        },
      );
      req.setTimeout(timeoutMs, () => {
        req.destroy(new Error("OpenMausBot request timed out"));
      });
      req.on("error", reject);
      if (payload) req.write(payload);
      req.end();
    });
  }

  function newSendId() {
    return "wa-" + randomBytes(12).toString("base64url");
  }

  async function listBots() {
    const fleet = await request("/api/bots?messages=0");
    return Array.isArray(fleet?.bots) ? fleet.bots : [];
  }

  async function pickBot() {
    const bots = await listBots();
    if (!bots.length) throw new Error("JournalBot has no bots yet. Open the chat once and create a bot first.");
    if (preferredBotId) {
      const found = bots.find((b) => b.id === preferredBotId);
      if (found) return found;
    }
    return bots[0];
  }

  async function ensureThread(store) {
    const snap = store.get();
    const bot = await pickBot();
    if (snap.threadId && snap.botId === bot.id) {
      // Confirm the thread still exists by reading messages (404 → make a new one).
      try {
        await request("/api/threads/" + encodeURIComponent(snap.threadId) + "/messages?limit=1");
        return { bot, threadId: snap.threadId };
      } catch (e) {
        if (e.status !== 404) throw e;
      }
    }
    const created = await request("/api/bots/" + encodeURIComponent(bot.id) + "/tasks", {
      method: "POST",
      body: { title: "WhatsApp", select: false },
    });
    const threadId = created?.task?.threadId;
    if (!threadId) throw new Error("JournalBot did not create a WhatsApp conversation.");
    store.setBotAndThread(bot.id, threadId);
    return { bot, threadId };
  }

  function messageNeedsInput(message) {
    if (!message || typeof message !== "object") return false;
    const card = message.card && message.card.requestId && !message.card.answered && !message.card.dismissed && !message.card.expired && !message.card.quotaSwitch;
    const connector = message.connector && !message.connector.dismissed && !message.connector.resumed && message.connector.status !== "connected";
    const secret = message.secret && !message.secret.provided && !message.secret.dismissed && !message.secret.superseded;
    const signIn = message.signIn && !message.signIn.done && !message.signIn.cancelled && !message.signIn.superseded && !message.signIn.answeredInChat;
    return Boolean(card || connector || secret || signIn);
  }

  function latestBotText(messages) {
    const list = Array.isArray(messages) ? messages : [];
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i];
      if (m && m.role === "bot" && m.kind === "text" && String(m.text || "").trim()) {
        return String(m.text).trim();
      }
    }
    return null;
  }

  /**
   * Send a user text as the owner and wait for the bot to finish (or need approval).
   * Returns { status: 'replied'|'needs-you'|'failed'|'timed-out', text?, threadId }
   */
  async function sendAndWait(store, text, {
    overallTimeoutMs = Number(process.env.JOURNALBOT_WHATSAPP_TIMEOUT_MS || 180_000),
    workingPingMs = 20_000,
    onWorking = null,
  } = {}) {
    const { bot, threadId } = await ensureThread(store);
    const sendId = newSendId();
    const started = Date.now();

    const receipt = await request("/api/bots/" + encodeURIComponent(bot.id) + "/messages", {
      method: "POST",
      body: { text: String(text), threadId, sendId },
      timeoutMs: 60_000,
    });
    const since = typeof receipt?.at === "number" ? receipt.at : started;

    let workingSent = false;
    let version;
    let job = null;
    const deadline = started + overallTimeoutMs;

    while (Date.now() < deadline) {
      if (!workingSent && onWorking && Date.now() - started >= workingPingMs) {
        workingSent = true;
        try { await onWorking(); } catch { /* ignore */ }
      }
      const wait = Math.max(0, Math.min(15_000, deadline - Date.now()));
      const params = new URLSearchParams({
        scope: "job",
        since: String(since),
        ...(version !== undefined ? { version: String(version), wait: String(wait) } : {}),
      });
      try {
        job = await request(
          "/api/threads/" + encodeURIComponent(threadId) + "/job?" + params.toString(),
          { timeoutMs: wait + 10_000 },
        );
      } catch (e) {
        // Older servers or brief blips: fall back to polling messages.
        if (e.status === 404) break;
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      version = job?.version;
      if (job && FINAL_JOB_STATES.has(job.state)) break;
    }

    const page = await request(
      "/api/threads/" + encodeURIComponent(threadId) + "/messages?limit=40",
      { timeoutMs: 30_000 },
    );
    const messages = Array.isArray(page?.messages) ? page.messages : [];
    const needsYou = (job && job.state === "needs-input") || messages.some(messageNeedsInput);
    if (needsYou) {
      return {
        status: "needs-you",
        threadId,
        text: "JournalBot needs your approval in the web app before it can continue. Open JournalBot, check the chat, and approve or answer there. Then message me again.",
      };
    }
    const reply = latestBotText(messages);
    if (reply) return { status: "replied", threadId, text: reply };
    if (job && (job.state === "failed" || job.state === "stalled")) {
      return {
        status: "failed",
        threadId,
        text: "JournalBot could not finish that. Please try again, or open the chat page for details.",
      };
    }
    return {
      status: "timed-out",
      threadId,
      text: "JournalBot is still working. Open the chat page if you want to watch it, or send another message later.",
    };
  }

  return { request, listBots, pickBot, ensureThread, sendAndWait, newSendId, messageNeedsInput, latestBotText };
}
