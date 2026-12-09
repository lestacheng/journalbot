// Baileys WhatsApp session + message loop. Safe to start unlinked: waits for QR.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { routeInbound } from "./router.js";
import { formatPhoneDisplay } from "./store.js";

const WORKING_TEXT = "Working on it…";

/**
 * @param {object} opts
 * @param {ReturnType<import('./store.js').openWhatsappStore>} opts.store
 * @param {ReturnType<import('./omb-client.js').createOmbClient>} opts.omb
 * @param {string} opts.sessionDir
 * @param {(state: object) => void} [opts.onState]
 * @param {() => Promise<{ sock: any, saveCreds: Function }>} [opts.connectFactory] test seam
 */
export function createBridge({ store, omb, sessionDir, onState, connectFactory }) {
  let sock = null;
  let status = "starting"; // starting | waiting-qr | linked | reconnecting | logged-out | error
  let lastError = null;
  let qrString = null;
  let qrDataUrl = null;
  let stopping = false;
  let busyPhones = new Set(); // one in-flight chat per phone
  const seenMessageIds = new Set();

  function emit() {
    const snap = store.get();
    onState?.({
      status,
      lastError,
      qrString,
      qrDataUrl,
      linkedNumber: snap.linkedNumber,
      allowlist: snap.allowlist,
      pairingCode: snap.pairingCode,
      pairingCreatedAt: snap.pairingCreatedAt,
      botId: snap.botId,
      threadId: snap.threadId,
    });
  }

  async function makeQrDataUrl(qr) {
    try {
      const QRCode = (await import("qrcode")).default;
      return await QRCode.toDataURL(qr, { margin: 1, width: 280 });
    } catch {
      return null;
    }
  }

  async function defaultConnect() {
    const baileys = await import("@whiskeysockets/baileys");
    const makeWASocket = baileys.default || baileys.makeWASocket;
    const { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = baileys;
    mkdirSync(sessionDir, { recursive: true });
    const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
    let version;
    try {
      const latest = await fetchLatestBaileysVersion();
      version = latest.version;
    } catch {
      version = undefined;
    }
    const socket = makeWASocket({
      auth: state,
      printQRInTerminal: false,
      syncFullHistory: false,
      markOnlineOnConnect: false,
      ...(version ? { version } : {}),
    });
    return { sock: socket, saveCreds, DisconnectReason };
  }

  async function replyText(jid, text) {
    if (!sock || !text) return;
    await sock.sendMessage(jid, { text: String(text).slice(0, 4000) });
  }

  async function handleUpsert(upsert) {
    const messages = upsert?.messages || [];
    for (const msg of messages) {
      try {
        await handleOne(msg);
      } catch (e) {
        console.error("JournalBot WhatsApp: message handler error:", e?.message || e);
      }
    }
  }

  async function handleOne(msg) {
    const messageId = msg?.key?.id;
    if (messageId) {
      if (seenMessageIds.has(messageId)) return;
      seenMessageIds.add(messageId);
      if (seenMessageIds.size > 500) {
        const first = seenMessageIds.values().next().value;
        seenMessageIds.delete(first);
      }
    }
    const decision = routeInbound(store, msg);
    const jid = msg?.key?.remoteJid;
    if (decision.action === "ignore") return;

    if (decision.action === "pair") {
      await replyText(jid, decision.reply);
      emit();
      return;
    }

    if (decision.action === "chat") {
      if (busyPhones.has(decision.phone)) {
        await replyText(jid, "Still working on your last message. One moment…");
        return;
      }
      busyPhones.add(decision.phone);
      try {
        const result = await omb.sendAndWait(store, decision.text, {
          onWorking: async () => {
            await replyText(jid, WORKING_TEXT);
          },
        });
        await replyText(jid, result.text);
        emit();
      } catch (e) {
        console.error("JournalBot WhatsApp: JournalBot call failed:", e?.message || e);
        await replyText(
          jid,
          "Sorry — JournalBot could not take that message just now. Please try again in a minute, or open the chat page.",
        );
      } finally {
        busyPhones.delete(decision.phone);
      }
    }
  }

  async function connectLoop() {
    while (!stopping) {
      try {
        status = status === "linked" ? "reconnecting" : "starting";
        qrString = null;
        qrDataUrl = null;
        lastError = null;
        emit();

        const connected = connectFactory
          ? await connectFactory()
          : await defaultConnect();
        sock = connected.sock;
        const saveCreds = connected.saveCreds;
        const DisconnectReason = connected.DisconnectReason || {};

        sock.ev.on("creds.update", saveCreds);
        sock.ev.on("messages.upsert", (u) => {
          if (u?.type !== "notify" && u?.type !== "append") return;
          handleUpsert(u);
        });

        await new Promise((resolve) => {
          const onUpdate = async (update) => {
            const { connection, lastDisconnect, qr } = update || {};
            if (qr) {
              status = "waiting-qr";
              qrString = qr;
              qrDataUrl = await makeQrDataUrl(qr);
              emit();
            }
            if (connection === "open") {
              status = "linked";
              qrString = null;
              qrDataUrl = null;
              try {
                const me = sock.user?.id || sock.authState?.creds?.me?.id;
                if (me) store.setLinkedNumber(me);
              } catch { /* ignore */ }
              emit();
            }
            if (connection === "close") {
              const code = lastDisconnect?.error?.output?.statusCode
                ?? lastDisconnect?.error?.statusCode;
              const loggedOut = code === DisconnectReason.loggedOut || code === 401;
              lastError = loggedOut
                ? "WhatsApp was unlinked. Scan a new QR code."
                : (lastDisconnect?.error?.message || "connection closed");
              status = loggedOut ? "logged-out" : "reconnecting";
              qrString = null;
              qrDataUrl = null;
              emit();
              sock.ev.off("connection.update", onUpdate);
              resolve({ loggedOut, code });
            }
          };
          sock.ev.on("connection.update", onUpdate);
        }).then(async (result) => {
          try { sock?.end?.(); } catch { /* ignore */ }
          sock = null;
          if (stopping) return;
          if (result?.loggedOut) {
            // Stay idle until admin refreshes / user scans again — clear session folder? leave files; Baileys will re-QR.
            status = "logged-out";
            emit();
            await sleep(3000);
          } else {
            await sleep(2000);
          }
        });
      } catch (e) {
        lastError = e?.message || String(e);
        status = "error";
        console.error("JournalBot WhatsApp: bridge error (chat and books still work):", lastError);
        emit();
        await sleep(5000);
      }
    }
  }

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function getState() {
    const snap = store.get();
    return {
      status,
      lastError,
      qrString,
      qrDataUrl,
      linkedNumber: snap.linkedNumber,
      linkedNumberDisplay: snap.linkedNumber ? formatPhoneDisplay(snap.linkedNumber) : null,
      allowlist: snap.allowlist.map((p) => ({ phone: p, display: formatPhoneDisplay(p) })),
      pairingCode: snap.pairingCode,
      pairingCreatedAt: snap.pairingCreatedAt,
      botId: snap.botId,
      threadId: snap.threadId,
    };
  }

  return {
    start() {
      stopping = false;
      // Never throw out of start — JournalBot must keep running.
      connectLoop().catch((e) => {
        console.error("JournalBot WhatsApp: unexpected stop:", e?.message || e);
        status = "error";
        lastError = e?.message || String(e);
        emit();
      });
    },
    stop() {
      stopping = true;
      try { sock?.end?.(); } catch { /* ignore */ }
    },
    getState,
    /** Test helper: feed a fake inbound message through the same path. */
    async handleTestMessage(msg) {
      return handleOne(msg);
    },
  };
}

export { WORKING_TEXT };
