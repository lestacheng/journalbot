// Pure routing rules for inbound WhatsApp messages (easy to unit-test).
import { normalizePhone } from "./store.js";

export function isGroupJid(jid) {
  const j = String(jid || "");
  return j.endsWith("@g.us") || j.includes("@g.us");
}

export function isStatusBroadcast(jid) {
  const j = String(jid || "");
  return j === "status@broadcast" || j.endsWith("@broadcast");
}

export function isDirectUserJid(jid) {
  const j = String(jid || "");
  if (!j) return false;
  if (isGroupJid(j) || isStatusBroadcast(j)) return false;
  // Phone-number chats and WhatsApp's newer privacy IDs (@lid) are both direct chats.
  return j.endsWith("@s.whatsapp.net") || j.endsWith("@lid");
}

/** Identities that can stand for the sender: phone number when WhatsApp includes it, plus the chat id. */
export function senderIdentities(waMessage) {
  const key = waMessage?.key || {};
  const ids = [];
  for (const raw of [key.senderPn, key.participantPn, key.remoteJid, waMessage?.remoteJid]) {
    const n = normalizePhone(raw);
    if (n && !ids.includes(n)) ids.push(n);
  }
  return ids;
}

export function unwrapMessage(message) {
  let m = message;
  for (let i = 0; i < 4 && m && typeof m === "object"; i++) {
    if (m.ephemeralMessage?.message) { m = m.ephemeralMessage.message; continue; }
    if (m.viewOnceMessage?.message) { m = m.viewOnceMessage.message; continue; }
    if (m.viewOnceMessageV2?.message) { m = m.viewOnceMessageV2.message; continue; }
    if (m.documentWithCaptionMessage?.message) { m = m.documentWithCaptionMessage.message; continue; }
    break;
  }
  return m;
}

/** Extract plain text from a Baileys-like message object. */
export function extractText(message) {
  if (!message) return "";
  const m = unwrapMessage(message.message || message);
  if (typeof m === "string") return m.trim();
  if (m.conversation) return String(m.conversation).trim();
  if (m.extendedTextMessage?.text) return String(m.extendedTextMessage.text).trim();
  if (m.imageMessage?.caption) return String(m.imageMessage.caption).trim();
  if (m.documentMessage?.caption) return String(m.documentMessage.caption).trim();
  if (m.videoMessage?.caption) return String(m.videoMessage.caption).trim();
  if (m.buttonsResponseMessage?.selectedDisplayText) {
    return String(m.buttonsResponseMessage.selectedDisplayText).trim();
  }
  if (m.listResponseMessage?.title) return String(m.listResponseMessage.title).trim();
  if (m.templateButtonReplyMessage?.selectedDisplayText) {
    return String(m.templateButtonReplyMessage.selectedDisplayText).trim();
  }
  return "";
}

/**
 * Decide what to do with one inbound WhatsApp message.
 * Returns one of:
 *   { action: 'ignore', reason }
 *   { action: 'pair', phone, reply }
 *   { action: 'chat', phone, text }
 */
export function routeInbound(store, waMessage) {
  if (!waMessage) return { action: "ignore", reason: "empty" };
  const key = waMessage.key || {};
  if (key.fromMe) return { action: "ignore", reason: "from-me" };

  const jid = key.remoteJid || waMessage.remoteJid || "";
  if (isStatusBroadcast(jid)) return { action: "ignore", reason: "status" };
  if (isGroupJid(jid)) return { action: "ignore", reason: "group" };
  if (!isDirectUserJid(jid)) return { action: "ignore", reason: "not-direct" };

  const identities = senderIdentities(waMessage);
  const phone = identities[0] || "";
  if (!phone) return { action: "ignore", reason: "no-phone" };

  const text = extractText(waMessage);
  const image = unwrapMessage(waMessage.message)?.imageMessage;
  const document = unwrapMessage(waMessage.message)?.documentMessage;
  const video = unwrapMessage(waMessage.message)?.videoMessage;
  if (!text && !image && !document && !video) return { action: "ignore", reason: "no-text" };

  if (store.matchesPairingCode(text)) {
    const added = store.addAllowedMany(identities);
    return {
      action: "pair",
      phone: added,
      reply: "已連結。請先輸入管理員提供嘅密碼以繼續。",
    };
  }

  if (typeof store.isVerified === 'function') return { action:"chat", phone, text:text || (image ? "Please analyze this image." : "Please analyze this document."), image:!!image, document:!!document, video:!!video };
  if (store.allowlistEmpty()) {
    return { action: "ignore", reason: "allowlist-empty" };
  }

  if (!identities.some((id) => store.isAllowed(id))) {
    return { action: "ignore", reason: "not-allowed" };
  }

  return { action: "chat", phone, text: text || (image ? "Please analyze this image." : "Please analyze this document."), image: Boolean(image), document: Boolean(document) };
}
