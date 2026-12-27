// Persist WhatsApp allowlist, pairing code, and the JournalBot thread used for WhatsApp.
import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";

const DEFAULT = {
  allowlist: [], // E.164 digits only, no +
  pairingCode: null,
  pairingCreatedAt: null,
  linkedNumber: null, // spare WhatsApp number digits, when known
  botId: null,
  threadId: null, // ongoing WhatsApp conversation in JournalBot
  greeting: { trigger: 'off', message: 'Welcome to JournalBot! How can I help?', options: ['Sales invoices', 'Bills and expenses', 'Financial reports', 'Ask another question'] },
  greeted: [],
  menuPending: [],
  selectedClients: {},
  threads: {},
  persona: '你係 JournalBot 嘅專業會計助理，請以香港繁體中文和自然、清晰、有禮嘅廣東話語氣回覆。唔肯定時請先問清楚。',
  access: null,
  verifiedPhones: {},
  verificationAttempts: {},
  roleMenu: {prompt:'請選擇登入身份：', admin:'管理員', client:'客戶', namePrompt:'請問點樣稱呼你？', clientPrompt:'請問你想辦理咩事？', clientOptions:['上載文件','新申請','查詢進度','其他查詢','Logout']},
  aiConfig: { botId: "", enableClientAi: false },
  requirePassword: true,
  requireClientPassword: true,
  allowAdminInMenu: false,
  roleSessions: {},
  chatwoot: {
    enabled: false,
    url: "http://chatwoot:3000",
    accountId: "1",
    inboxId: "",
    apiToken: "",
    webhookSecret: "",
    pauseAiOnHumanReply: true,
  },
  chatwootMap: {}, // phone digits -> { contactId, sourceId, conversationId }
  humanHandoff: {}, // phone digits -> ISO timestamp when human took over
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
    writeFileSync(tmp, JSON.stringify(data, null, 2), {mode:0o600});
    renameSync(tmp, file);
  }
  function resolvedRoleMenu() {
    const m = data.roleMenu || DEFAULT.roleMenu;
    const opts = Array.isArray(m.clientOptions) ? [...m.clientOptions] : [...DEFAULT.roleMenu.clientOptions];
    if (opts.length === 4) opts.push("Logout");
    return { ...DEFAULT.roleMenu, ...m, clientOptions: opts };
  }
  function resolvedGreeting() {
    const g = data.greeting || DEFAULT.greeting;
    if (g.message === 'Welcome to JournalBot! How can I help?' && JSON.stringify(g.options) === JSON.stringify(DEFAULT.greeting.options)) return {...g, message:'你好，歡迎使用 JournalBot！請問有咩可以幫到你？', options:['銷售發票','帳單及開支','財務報表','其他問題']};
    return g;
  }

  // Ensure a pairing code exists when nobody is allowlisted yet.
  if (!data.allowlist.length && !data.pairingCode) {
    data.pairingCode = makePairingCode();
    data.pairingCreatedAt = nowIso();
    save();
  }

  // Ensure a Chatwoot webhook secret exists
  if (!data.chatwoot) data.chatwoot = { ...DEFAULT.chatwoot };
  if (!data.chatwoot.webhookSecret) {
    data.chatwoot.webhookSecret = randomBytes(18).toString("hex");
    save();
  }
  if (!data.chatwootMap) data.chatwootMap = {};
  if (!data.humanHandoff) data.humanHandoff = {};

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
        greeting: resolvedGreeting(),
        persona: data.persona ?? DEFAULT.persona,
        accessConfigured: !!data.access,
        adminAccessConfigured: !!data.adminAccess,
        requirePassword: data.requirePassword !== false,
        requireClientPassword: data.requireClientPassword !== false,
        allowAdminInMenu: Boolean(data.allowAdminInMenu),
        aiConfig: { ...DEFAULT.aiConfig, ...(data.aiConfig || {}) },
        roleMenu: resolvedRoleMenu(),
        chatwoot: {
          ...DEFAULT.chatwoot,
          ...(data.chatwoot || {}),
          apiTokenConfigured: Boolean(data.chatwoot?.apiToken),
        },
        humanHandoffPhones: Object.keys(data.humanHandoff || {}).map((p) => ({
          phone: p,
          display: formatPhoneDisplay(p),
          since: data.humanHandoff[p],
        })),
      };
    },
    getChatwoot() {
      return { ...DEFAULT.chatwoot, ...(data.chatwoot || {}) };
    },
    setChatwoot(input = {}) {
      const cur = { ...DEFAULT.chatwoot, ...(data.chatwoot || {}) };
      const next = {
        enabled: Boolean(input.enabled),
        url: String(input.url || cur.url || "http://chatwoot:3000").trim().replace(/\/+$/, ""),
        accountId: String(input.accountId ?? cur.accountId ?? "1").trim(),
        inboxId: String(input.inboxId ?? cur.inboxId ?? "").trim(),
        apiToken: String(input.apiToken || "").trim() || cur.apiToken || "",
        webhookSecret: cur.webhookSecret || randomBytes(18).toString("hex"),
        pauseAiOnHumanReply: input.pauseAiOnHumanReply !== undefined ? Boolean(input.pauseAiOnHumanReply) : cur.pauseAiOnHumanReply,
      };
      data.chatwoot = next;
      save();
      return { ...next, apiTokenConfigured: Boolean(next.apiToken) };
    },
    getChatwootMap(phone) {
      const n = normalizePhone(phone);
      return (data.chatwootMap && data.chatwootMap[n]) || null;
    },
    setChatwootMap(phone, info) {
      const n = normalizePhone(phone);
      if (!n) return;
      if (!data.chatwootMap) data.chatwootMap = {};
      data.chatwootMap[n] = { ...(data.chatwootMap[n] || {}), ...info };
      save();
    },
    findPhoneByChatwootConversation(convId) {
      const target = String(convId || "");
      if (!target || !data.chatwootMap) return "";
      for (const [phone, info] of Object.entries(data.chatwootMap)) {
        if (String(info?.conversationId || "") === target) return phone;
      }
      return "";
    },
    isHumanHandoff(phone) {
      const n = normalizePhone(phone);
      return Boolean(n && data.humanHandoff && data.humanHandoff[n]);
    },
    setHumanHandoff(phone, active) {
      const n = normalizePhone(phone);
      if (!n) return;
      if (!data.humanHandoff) data.humanHandoff = {};
      if (active) data.humanHandoff[n] = nowIso();
      else delete data.humanHandoff[n];
      save();
    },
    getAiConfig() {
      return { ...DEFAULT.aiConfig, ...(data.aiConfig || {}) };
    },
    setAiConfig(input = {}) {
      const cur = { ...DEFAULT.aiConfig, ...(data.aiConfig || {}) };
      const next = {
        botId: String(input.botId ?? cur.botId ?? "").trim(),
        enableClientAi: input.enableClientAi !== undefined ? Boolean(input.enableClientAi) : cur.enableClientAi,
      };
      data.aiConfig = next;
      save();
      return next;
    },
    setPersona(value) { const persona = String(value || '').trim(); if (persona.length > 8000) throw new Error('Profile is too long'); data.persona = persona; save(); },
    setAccessPassword(password) {
      const value = String(password || '');
      if (value.length < 12 || value.length > 128 || /\s/.test(value)) throw new Error('Use 12–128 characters with no spaces.');
      if (this.matchesAdminPassword(value)) throw new Error('Use a different password from the admin menu password.');
      const salt = randomBytes(16); const hash = scryptSync(value, salt, 64);
      data.access = {salt:salt.toString('hex'),hash:hash.toString('hex')}; data.verifiedPhones = {}; data.roleSessions = {}; data.verificationAttempts = {}; data.globalVerificationAttempts = {count:0,until:0,startedAt:Date.now()}; save();
    },
    setAdminPassword(password) {
      const value = String(password || ''); if (value.length < 12 || value.length > 128 || /\s/.test(value)) throw new Error('Use 12–128 characters with no spaces.');
      if (this.matchesAccess(value)) throw new Error('Use a different password from the Gateway access password.');
      const salt = randomBytes(16); data.adminAccess = {salt:salt.toString('hex'),hash:scryptSync(value,salt,64).toString('hex')};
      data.adminAttempts = {}; data.globalAdminAttempts = {count:0,startedAt:Date.now(),until:0}; data.roleSessions = {}; save();
    },
    matchesAdminPassword(password) {
      if (!data.adminAccess || typeof password !== 'string' || password.length < 12 || password.length > 128 || /\s/.test(password)) return false;
      try { const got=scryptSync(password,Buffer.from(data.adminAccess.salt,'hex'),64), expected=Buffer.from(data.adminAccess.hash,'hex'); return got.length===expected.length && timingSafeEqual(got,expected); } catch { return false; }
    },
    verifyAdmin(phone, password) {
      if (!data.adminAccess) return 'not-configured';
      const global=data.globalAdminAttempts || {count:0,startedAt:Date.now(),until:0};
      if (global.until > Date.now()) return 'locked';
      if (Date.now()-global.startedAt >= 15*60*1000) { global.count=0; global.startedAt=Date.now(); global.until=0; }
      const attempts = data.adminAttempts || (data.adminAttempts = {}), a = attempts[phone] || {count:0,startedAt:Date.now(),until:0};
      if (a.until > Date.now()) return 'locked'; if (Date.now()-a.startedAt >= 15*60*1000) { a.count=0; a.startedAt=Date.now(); a.until=0; }
      let valid=false; try { const got=scryptSync(String(password),Buffer.from(data.adminAccess.salt,'hex'),64), expected=Buffer.from(data.adminAccess.hash,'hex'); valid=got.length===expected.length && timingSafeEqual(got,expected); } catch {}
      if (!valid) { a.count++; global.count++; if (a.count>=5) a.until=Date.now()+15*60*1000; if (global.count>=30) global.until=Date.now()+15*60*1000; attempts[phone]=a; data.globalAdminAttempts=global; save(); return (a.until || global.until) ? 'locked' : 'invalid'; }
      delete attempts[phone]; this.setRoleSession(phone,{stage:'admin'}); return 'ok';
    },
    setRoleMenu(value) {
      const cur = data.roleMenu || DEFAULT.roleMenu;
      const roleKeys = ['prompt', 'admin', 'client'];
      const clientKeys = ['namePrompt', 'clientPrompt'];
      const result = {};
      for (const key of roleKeys) {
        const raw = value[key] !== undefined ? String(value[key] || '').trim() : String(cur[key] || DEFAULT.roleMenu[key]).trim();
        if (!raw || raw.length > 300) throw new Error('Please fill each menu field (maximum 300 characters).');
        result[key] = raw;
      }
      for (const key of clientKeys) {
        result[key] = String(value[key] || '').trim();
        if (!result[key] || result[key].length > 300) throw new Error('Please fill each menu field (maximum 300 characters).');
      }
      result.clientOptions = Array.isArray(value.clientOptions) ? value.clientOptions.map((x) => String(x).trim()).filter(Boolean) : [];
      if (result.clientOptions.length === 4) result.clientOptions.push("Logout");
      if (result.clientOptions.length !== 5 || result.clientOptions.some((x) => !x || x.length > 150)) throw new Error('Provide exactly five client menu options.');
      data.roleMenu = result;
      save();
    },
    logoutPhone(phone) {
      const n = normalizePhone(phone);
      if (!n) return;
      if (data.verifiedPhones) delete data.verifiedPhones[n];
      if (data.roleSessions) delete data.roleSessions[n];
      save();
    },
    roleSession(phone) {
      const existing = (data.roleSessions || {})[phone];
      if (existing) return existing;
      const adminOn = data.requirePassword !== false && Boolean(data.allowAdminInMenu);
      if (adminOn) return { stage: 'role' };
      const clientPwOn = data.requirePassword !== false && data.requireClientPassword !== false;
      return { stage: clientPwOn ? 'client-name' : 'client-welcome' };
    },
    contactId(phone) { data.contactIds=data.contactIds || {}; if (!data.contactIds[phone]) { data.contactIds[phone]=randomUUID(); save(); } return data.contactIds[phone]; },
    setRoleSession(phone, session) { data.roleSessions=data.roleSessions || {}; data.roleSessions[phone]=session; save(); },
    setPasswordPolicy({ requirePassword, requireClientPassword, allowAdminInMenu } = {}) {
      data.requirePassword = Boolean(requirePassword);
      data.requireClientPassword = Boolean(requireClientPassword);
      data.allowAdminInMenu = Boolean(allowAdminInMenu);
      data.roleSessions = {};
      save();
      return {
        requirePassword: data.requirePassword,
        requireClientPassword: data.requireClientPassword,
        allowAdminInMenu: data.allowAdminInMenu,
      };
    },
    setAllowAdminInMenu(val) {
      data.allowAdminInMenu = Boolean(val);
      data.roleSessions = {};
      save();
      return data.allowAdminInMenu;
    },
    roleMenuText() {
      const m = resolvedRoleMenu();
      const adminOn = data.requirePassword !== false && Boolean(data.allowAdminInMenu);
      return adminOn
        ? `${m.prompt}\n1. ${m.admin}\n2. ${m.client}`
        : m.namePrompt;
    },
    clientMenuText() { const m = resolvedRoleMenu(); return [m.clientPrompt, ...m.clientOptions.map((x, i) => `${i + 1}. ${x}`)].join('\n'); },
    isClientPasswordRequired() { return data.requirePassword !== false && data.requireClientPassword !== false; },
    isAdminMenuEnabled() { return data.requirePassword !== false && Boolean(data.allowAdminInMenu); },
    isVerified(phone) {
      if (data.requirePassword === false || data.requireClientPassword === false) return true;
      return !!data.access && Number(data.verifiedPhones?.[phone] || 0) > Date.now();
    },
    verifyAccess(phone, password) {
      if (!data.access) return 'not-configured';
      const global = data.globalVerificationAttempts || {count:0,until:0,startedAt:Date.now()};
      if (global.until > Date.now()) return 'locked';
      if (!global.startedAt || Date.now() - global.startedAt >= 15*60*1000) { global.count = 0; global.until = 0; global.startedAt = Date.now(); }
      const attempts = data.verificationAttempts || (data.verificationAttempts = {});
      const attempt = attempts[phone] || { count:0, until:0, startedAt:Date.now() };
      if (attempt.until > Date.now()) return 'locked';
      if (!attempt.startedAt || Date.now() - attempt.startedAt >= 15*60*1000) { attempt.count = 0; attempt.until = 0; attempt.startedAt = Date.now(); }
      let valid = false;
      try { const got = scryptSync(String(password), Buffer.from(data.access.salt,'hex'), 64), expected = Buffer.from(data.access.hash,'hex'); valid = got.length === expected.length && timingSafeEqual(got,expected); } catch {}
      if (!valid) { attempt.count = (attempt.until && attempt.until <= Date.now() ? 0 : attempt.count) + 1; attempt.until = attempt.count >= 5 ? Date.now() + 15*60*1000 : 0; attempts[phone] = attempt; global.count++; if (global.count >= 30) global.until = Date.now() + 15*60*1000; data.globalVerificationAttempts = global; save(); return (attempt.until || global.until) ? 'locked' : 'invalid'; }
      delete attempts[phone]; data.verifiedPhones = data.verifiedPhones || {}; data.verifiedPhones[phone] = Date.now() + 12*60*60*1000; data.roleSessions=data.roleSessions || {}; data.roleSessions[phone]={stage: (data.requirePassword !== false && data.allowAdminInMenu) ? 'role' : 'client-name'}; save(); return 'ok';
    },
    accessConfigured() { return !!data.access; },
    matchesAccess(password) {
      if (!data.access || typeof password !== 'string' || password.length < 12 || password.length > 128 || /\s/.test(password)) return false;
      try { const actual = scryptSync(password, Buffer.from(data.access.salt,'hex'), 64), expected = Buffer.from(data.access.hash,'hex'); return actual.length === expected.length && timingSafeEqual(actual, expected); } catch { return false; }
    },
    welcome(phone) { const g = resolvedGreeting(); data.menuPending = [...new Set([...(data.menuPending || []), phone])]; data.greeted = [...new Set([...(data.greeted || []), phone])]; save(); return [g.message, ...(g.options || []).map((option,i) => `${i+1}. ${option}`)].join('\n'); },
    setGreeting(settings) {
      const trigger = String(settings.trigger || 'off');
      const message = String(settings.message || '').trim();
      const options = Array.isArray(settings.options) ? settings.options.map(x => String(x).trim()).filter(Boolean) : [];
      if (!['off','first','menu','both'].includes(trigger) || message.length > 1500 || options.length > 10 || options.some(x => x.length > 150) || (trigger !== 'off' && !message)) throw new Error('Invalid greeting settings');
      data.greeting = { trigger, message, options }; save(); return data.greeting;
    },
    greetingFor(phone, text) {
      const settings = resolvedGreeting();
      const trigger = settings.trigger || 'off';
      const greeted = Array.isArray(data.greeted) ? data.greeted : [];
      const pending = Array.isArray(data.menuPending) ? data.menuPending : [];
      const command = /^menu$/i.test(String(text).trim());
      const first = !greeted.includes(phone);
      if (first && (trigger === 'first' || trigger === 'both')) data.greeted = [...greeted, phone];
      const show = (command && (trigger === 'menu' || trigger === 'both')) || (first && (trigger === 'first' || trigger === 'both'));
      if (show) {
        data.menuPending = [...new Set([...pending, phone])]; save();
        return { reply: [settings.message, ...(settings.options || []).map((option, i) => `${i + 1}. ${option}`)].join('\n'), consume: command };
      }
      const choice = Number(String(text).trim());
      if (pending.includes(phone) && Number.isInteger(choice) && choice > 0 && choice <= (settings.options || []).length) {
        return { text: settings.options[choice - 1], selected: true };
      }
      if (pending.includes(phone) && !command) { data.menuPending = pending.filter(x => x !== phone); save(); }
      if (first && (trigger === 'first' || trigger === 'both')) save();
      return {};
    },
    clearMenu(phone) { data.menuPending = (data.menuPending || []).filter(x => x !== phone); save(); },
    selectedClient(phone) { return (data.selectedClients || {})[phone] || null; },
    setSelectedClient(phone, client) { data.selectedClients = data.selectedClients || {}; if (client) data.selectedClients[phone] = client; else delete data.selectedClients[phone]; save(); },
    phoneThread(phone) { return (data.threads || {})[phone] || null; },
    setPhoneThread(phone, botId, threadId) { data.threads = data.threads || {}; data.threads[phone] = {botId,threadId}; save(); },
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
      data.greeted = (data.greeted || []).filter((p) => p !== n);
      data.menuPending = (data.menuPending || []).filter((p) => p !== n);
      if (data.verifiedPhones) delete data.verifiedPhones[n];
      if (data.roleSessions) delete data.roleSessions[n];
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
