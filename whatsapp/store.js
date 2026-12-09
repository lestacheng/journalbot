// Persist WhatsApp allowlist, pairing code, and the JournalBot thread used for WhatsApp.
import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { randomBytes } from "node:crypto";

const DEFAULT = {
  allowlist: [], // E.164 digits only, no +
  pairingCode: null,
  pairingCreatedAt: null,
  linkedNumber: null, // spare WhatsApp number digits, when known
  botId: null,
  threadId: null, // ongoing WhatsApp conversation in JournalBot
};

function nowIso() {
  return new Date().toISOString();
}

export function normalizePhone(raw) {
  if (raw == null) return "";
  let s = String(raw).trim();
  // WhatsApp JID: 85212345678@s.whatsapp.net or 85212345678:xx@s.whatsapp.net
  if (s.includes("@")) s = s.split("@")[0];
  if (s.includes(":")) s = s.split(":")[0];
  s = s.replace(/\D/g, "");
  return s;
}

export function formatPhoneDisplay(digits) {
  const d = normalizePhone(digits);
  if (!d) return "";
  return "+" + d;
}

export function openWhatsappStore(dataDir) {
  mkdirSync(dataDir, { recursive: true });
  const file = join(dataDir, "config.json");
  let data = { ...DEFAULT, allowlist: [] };
  if (existsSync(file)) {
    try {
      const parsed = JSON.parse(readFileSync(file, "utf8"));
      data = {
        ...DEFAULT,
        ...parsed,
        allowlist: Array.isArray(parsed.allowlist)
          ? [...new Set(parsed.allowlist.map(normalizePhone).filter(Boolean))]
          : [],
      };
    } catch {
      data = { ...DEFAULT, allowlist: [] };
    }
  }

  function save() {
    mkdirSync(dirname(file), { recursive: true });
    const tmp = file + ".tmp";
    writeFileSync(tmp, JSON.stringify(data, null, 2));
    renameSync(tmp, file);
  }

  // Ensure a pairing code exists when nobody is allowlisted yet.
  if (!data.allowlist.length && !data.pairingCode) {
    data.pairingCode = makePairingCode();
    data.pairingCreatedAt = nowIso();
    save();
  }

  return {
    path: file,
    get() {
      return {
        allowlist: [...data.allowlist],
        pairingCode: data.pairingCode,
        pairingCreatedAt: data.pairingCreatedAt,
        linkedNumber: data.linkedNumber,
        botId: data.botId,
        threadId: data.threadId,
      };
    },
    setLinkedNumber(phone) {
      data.linkedNumber = normalizePhone(phone) || null;
      save();
    },
    setBotAndThread(botId, threadId) {
      data.botId = botId || null;
      data.threadId = threadId || null;
      save();
    },
    isAllowed(phone) {
      const n = normalizePhone(phone);
      return Boolean(n && data.allowlist.includes(n));
    },
    allowlistEmpty() {
      return data.allowlist.length === 0;
    },
    addAllowed(phone) {
      return this.addAllowedMany([phone]);
    },
    addAllowedMany(phones) {
      const ids = [];
      for (const phone of phones || []) {
        const n = normalizePhone(phone);
        if (n && !ids.includes(n)) ids.push(n);
      }
      if (!ids.length) throw new Error("That does not look like a phone number.");
      for (const n of ids) {
        if (!data.allowlist.includes(n)) data.allowlist.push(n);
      }
      // Consuming the code after a successful link.
      data.pairingCode = null;
      data.pairingCreatedAt = null;
      save();
      return ids[0];
    },
    removeAllowed(phone) {
      const n = normalizePhone(phone);
      data.allowlist = data.allowlist.filter((p) => p !== n);
      if (!data.allowlist.length && !data.pairingCode) {
        data.pairingCode = makePairingCode();
        data.pairingCreatedAt = nowIso();
      }
      save();
      return n;
    },
    newPairingCode() {
      data.pairingCode = makePairingCode();
      data.pairingCreatedAt = nowIso();
      save();
      return data.pairingCode;
    },
    /** True when the message text is exactly the current pairing code (ignoring spaces/case). */
    matchesPairingCode(text) {
      if (!data.pairingCode) return false;
      const got = String(text || "").replace(/\s+/g, "").toUpperCase();
      const want = String(data.pairingCode).replace(/\s+/g, "").toUpperCase();
      return Boolean(got) && got === want;
    },
  };
}

function makePairingCode() {
  // Short, easy to type on a phone. Avoid ambiguous 0/O, 1/I.
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(6);
  let out = "JB-";
  for (let i = 0; i < 6; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

export { makePairingCode };
