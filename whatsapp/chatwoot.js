// Two-way Chatwoot API Channel bridge for JournalBot's Baileys WhatsApp session.
// Zero dependency on Meta Business Account / WhatsApp Cloud API.
import { normalizePhone, formatPhoneDisplay } from "./store.js";

export function createChatwootBridge({ store, getBridge }) {
  // Track recently mirrored outgoing message contents so Chatwoot webhooks don't echo AI replies back to WhatsApp.
  const recentAiEchoes = new Map(); // key -> expiresAt

  function markAiEcho(phone, text) {
    const key = `${normalizePhone(phone)}:${String(text || "").trim().slice(0, 200)}`;
    recentAiEchoes.set(key, Date.now() + 30_000);
    if (recentAiEchoes.size > 200) {
      const now = Date.now();
      for (const [k, exp] of recentAiEchoes) {
        if (exp < now) recentAiEchoes.delete(k);
      }
    }
  }

  function consumeAiEcho(phone, text) {
    const key = `${normalizePhone(phone)}:${String(text || "").trim().slice(0, 200)}`;
    const exp = recentAiEchoes.get(key);
    if (exp && exp >= Date.now()) {
      recentAiEchoes.delete(key);
      return true;
    }
    return false;
  }

  function getConfig() {
    return store.getChatwoot();
  }

  function isReady(cfg = getConfig()) {
    return Boolean(cfg && cfg.enabled && cfg.url && cfg.accountId && cfg.inboxId && cfg.apiToken);
  }

  async function cwFetch(cfg, path, { method = "GET", body = null } = {}) {
    const base = String(cfg.url || "").replace(/\/+$/, "");
    const url = `${base}/api/v1/accounts/${encodeURIComponent(cfg.accountId)}${path}`;
    const headers = { api_access_token: cfg.apiToken };
    if (body != null) headers["content-type"] = "application/json";
    const res = await fetch(url, {
      method,
      headers,
      body: body != null ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(12_000),
    });
    const text = await res.text();
    let json = {};
    try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text }; }
    if (!res.ok) {
      throw new Error(json?.message || json?.error || `Chatwoot HTTP ${res.status}`);
    }
    return json;
  }

  async function ensureContactAndConversation(cfg, phone, displayName = "") {
    const digits = normalizePhone(phone);
    if (!digits) return null;
    const mapped = store.getChatwootMap(digits);
    const e164 = formatPhoneDisplay(digits);

    let contactId = mapped?.contactId || null;
    let sourceId = mapped?.sourceId || `wa_${digits}`;
    let conversationId = mapped?.conversationId || null;

    if (!contactId) {
      // Search existing contact by phone number
      const search = await cwFetch(cfg, `/contacts/search?q=${encodeURIComponent(e164)}`).catch(() => ({ payload: [] }));
      const found = (search?.payload || []).find((c) => normalizePhone(c.phone_number) === digits || c.identifier === `wa_${digits}`);
      if (found) {
        contactId = found.id;
        const inboxLink = (found.contact_inboxes || []).find((ci) => String(ci?.inbox?.id) === String(cfg.inboxId));
        if (inboxLink?.source_id) sourceId = inboxLink.source_id;
      } else {
        const created = await cwFetch(cfg, "/contacts", {
          method: "POST",
          body: {
            inbox_id: Number(cfg.inboxId),
            name: displayName || e164,
            phone_number: e164,
            identifier: `wa_${digits}`,
          },
        });
        const contact = created?.payload?.contact || created?.contact || created;
        contactId = contact?.id;
        sourceId = created?.payload?.contact_inbox?.source_id || sourceId;
      }
    }

    if (!contactId) return null;

    // Verify existing conversation or create a new open one
    if (conversationId) {
      const check = await cwFetch(cfg, `/conversations/${encodeURIComponent(conversationId)}`).catch(() => null);
      if (!check || check.status === "resolved") conversationId = null;
    }

    if (!conversationId) {
      const createdConv = await cwFetch(cfg, "/conversations", {
        method: "POST",
        body: {
          source_id: sourceId,
          inbox_id: Number(cfg.inboxId),
          contact_id: Number(contactId),
          status: "open",
        },
      });
      conversationId = createdConv?.id || createdConv?.payload?.id || null;
    }

    if (conversationId) {
      store.setChatwootMap(digits, { contactId, sourceId, conversationId });
    }
    return { contactId, sourceId, conversationId };
  }

  async function mirrorInbound(phone, text, displayName = "") {
    const cfg = getConfig();
    if (!isReady(cfg) || !text) return;
    try {
      const link = await ensureContactAndConversation(cfg, phone, displayName);
      if (!link?.conversationId) return;
      await cwFetch(cfg, `/conversations/${encodeURIComponent(link.conversationId)}/messages`, {
        method: "POST",
        body: {
          content: String(text).slice(0, 4000),
          message_type: "incoming",
          private: false,
        },
      });
    } catch (e) {
      console.error("JournalBot Chatwoot mirrorInbound error:", e?.message || e);
    }
  }

  async function mirrorAiReply(phone, text) {
    const cfg = getConfig();
    if (!isReady(cfg) || !text) return;
    try {
      const link = await ensureContactAndConversation(cfg, phone);
      if (!link?.conversationId) return;
      markAiEcho(phone, text);
      await cwFetch(cfg, `/conversations/${encodeURIComponent(link.conversationId)}/messages`, {
        method: "POST",
        body: {
          content: String(text).slice(0, 4000),
          message_type: "outgoing",
          private: false,
          content_attributes: { journalbot_ai: true },
        },
      });
    } catch (e) {
      console.error("JournalBot Chatwoot mirrorAiReply error:", e?.message || e);
    }
  }

  async function handleWebhook(payload, secretProvided = "") {
    const cfg = getConfig();
    if (!cfg?.enabled) return { ok: true, ignored: "disabled" };
    if (cfg.webhookSecret && secretProvided !== cfg.webhookSecret) {
      const err = new Error("Invalid Chatwoot webhook secret");
      err.status = 403;
      throw err;
    }

    const event = String(payload?.event || "");
    const conv = payload?.conversation || (event.startsWith("conversation_") ? payload : null);
    const convId = conv?.id || payload?.conversation_id || null;

    // Resolve WhatsApp phone number from sender metadata or stored map
    const senderPhone =
      conv?.meta?.sender?.phone_number ||
      payload?.sender?.phone_number ||
      (convId ? store.findPhoneByChatwootConversation(convId) : "");
    const digits = normalizePhone(senderPhone);
    if (!digits) return { ok: true, ignored: "no_phone" };

    // 1. Conversation resolved -> hand back to AI automatically
    if (event === "conversation_status_changed" && String(payload?.status || conv?.status || "") === "resolved") {
      store.setHumanHandoff(digits, false);
      return { ok: true, action: "ai_resumed", phone: digits };
    }

    // 2. Outgoing message from human agent in Chatwoot -> send to WhatsApp + pause AI
    if (event === "message_created") {
      const msgType = payload?.message_type;
      const isOutgoing = msgType === "outgoing" || msgType === 1;
      const isPrivate = Boolean(payload?.private);
      const content = String(payload?.content || "").trim();
      const isAiFlag = Boolean(payload?.content_attributes?.journalbot_ai);

      if (!isOutgoing) return { ok: true, ignored: "not_outgoing" };

      // Allow agent to type "/ai" as a private note (or message) to resume AI immediately
      if (content.toLowerCase() === "/ai") {
        store.setHumanHandoff(digits, false);
        return { ok: true, action: "ai_resumed", phone: digits };
      }
      if (isPrivate) return { ok: true, ignored: "private_note" };
      if (!content) return { ok: true, ignored: "empty_content" };
      if (isAiFlag || consumeAiEcho(digits, content)) {
        return { ok: true, ignored: "ai_echo" };
      }

      if (cfg.pauseAiOnHumanReply !== false) {
        store.setHumanHandoff(digits, true);
      }

      const bridge = typeof getBridge === "function" ? getBridge() : null;
      if (!bridge || typeof bridge.sendExternalText !== "function") {
        throw new Error("WhatsApp bridge not ready");
      }
      await bridge.sendExternalText(digits, content);
      return { ok: true, action: "sent_to_whatsapp", phone: digits };
    }

    return { ok: true, ignored: event || "unknown" };
  }

  return {
    mirrorInbound,
    mirrorAiReply,
    handleWebhook,
    isReady,
  };
}
