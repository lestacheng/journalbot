// JournalBot sign-in gateway: username/password in front of chat + Books.
import http from "node:http";
import https from "node:https";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { URL } from "node:url";
import { randomBytes, createCipheriv, createDecipheriv, randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import {
  openUsersDb, ensureBootstrapAdmin, signIn, resolveSession, destroySession,
  listUsers, addUser, deleteUser, setUserActive, resetUserPassword, changeOwnPassword,
  getUserById, getUserClients, setUserClients, SESSION_COOKIE, SESSION_MAX_AGE_SECONDS,
} from "./users.js";
import { loginPage, changePasswordPage, usersPage, whatsappPage } from "./pages.js";
import {
  rewriteHeadersForOmb, rewriteHeadersForBooks, proxyHttp, proxyUpgrade,
} from "./proxy.js";
import { isSameOriginSafe } from "./csrf.js";

const PORT = Number(process.env.JOURNALBOT_GATEWAY_PORT || 8820);
const BIND = process.env.JOURNALBOT_GATEWAY_BIND || "127.0.0.1";
const DB_PATH = process.env.JOURNALBOT_USERS_DB || "/data/journalbot/users.db";
const PASSWORD_FILE = process.env.JOURNALBOT_INITIAL_PASSWORD_FILE || "/data/journalbot/initial-admin-password.txt";
const OMB_TARGET = process.env.JOURNALBOT_OMB_UPSTREAM || "127.0.0.1:8799";
const BOOKS_TARGET = process.env.JOURNALBOT_BOOKS_UPSTREAM || "127.0.0.1:8810";
const OMB_HOST = process.env.JOURNALBOT_OMB_HOST_HEADER || "127.0.0.1:8799";
const BOOKS_HOST = process.env.JOURNALBOT_BOOKS_HOST_HEADER || "127.0.0.1:8810";
const WHATSAPP_CONTROL = process.env.JOURNALBOT_WHATSAPP_CONTROL || "127.0.0.1:8821";

const db = await openUsersDb();
const getSiteSettings = async () => JSON.parse((await db.get('SELECT value FROM site_settings WHERE id=1'))?.value || '{"name":"JournalBot","logo":"","theme":"light"}');
const boot = await ensureBootstrapAdmin(db, PASSWORD_FILE);
if (boot.created) {
  console.log("JournalBot: created first admin account '" + boot.username + "'. Password saved to the data volume (not printed here).");
}

function parseCookies(header) {
  const out = new Map();
  if (!header) return out;
  for (const part of String(header).split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    const name = part.slice(0, eq).trim();
    if (!name) continue;
    out.set(name, part.slice(eq + 1).trim());
  }
  return out;
}

function requestIsHttps(req) {
  const xf = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
  if (xf === "https") return true;
  // Tailscale Serve terminates TLS and often forwards to local HTTP without https scheme.
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").toLowerCase();
  if (host.includes(".ts.net")) return true;
  if (xf === "http") return false;
  return Boolean(req.socket && req.socket.encrypted);
}

function sessionCookieHeader(token, req, maxAge = SESSION_MAX_AGE_SECONDS) {
  const parts = [SESSION_COOKIE + "=" + token, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=" + maxAge];
  if (requestIsHttps(req)) parts.push("Secure");
  return parts.join("; ");
}

function clearSessionCookieHeader(req) {
  const parts = [SESSION_COOKIE + "=", "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (requestIsHttps(req)) parts.push("Secure");
  return parts.join("; ");
}

function clientSource(req) {
  const xf = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return (xf || req.socket?.remoteAddress || "unknown").slice(0, 64);
}

async function readBody(req, limit = 1_000_000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error("Body too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function parseForm(body) {
  const params = new URLSearchParams(body);
  const out = {};
  for (const [k, v] of params) out[k] = v;
  return out;
}

function send(res, status, body, headers = {}) {
  const buf = typeof body === "string" ? Buffer.from(body) : body;
  res.writeHead(status, { "content-length": buf.length, ...headers });
  res.end(buf);
}

function sendHtml(res, status, html, extraHeaders = {}) {
  send(res, status, html, { "content-type": "text/html; charset=utf-8", ...extraHeaders });
}

function redirect(res, location, extraHeaders = {}) {
  res.writeHead(302, { location, ...extraHeaders });
  res.end();
}

function safeNext(next) {
  if (!next || typeof next !== "string") return "/";
  if (!next.startsWith("/") || next.startsWith("//")) return "/";
  if (next.startsWith("/login") || next.startsWith("/logout")) return "/";
  return next;
}

async function currentSession(req) {
  const token = parseCookies(req.headers.cookie).get(SESSION_COOKIE);
  return resolveSession(db, token);
}

function wantsHtml(req) {
  const accept = String(req.headers.accept || "");
  return accept.includes("text/html") || req.method === "GET";
}

async function requireUser(req, res) {
  const session = await currentSession(req);
  if (!session) {
    if (wantsHtml(req) && req.method === "GET") {
      const next = encodeURIComponent(req.url || "/");
      redirect(res, "/login?next=" + next);
    } else {
      send(res, 401, "Sign in required", { "content-type": "text/plain; charset=utf-8" });
    }
    return null;
  }
  // Sliding cookie refresh
  res.setHeader("set-cookie", sessionCookieHeader(session.token, req));
  return session;
}

function pathOf(req) {
  try { return new URL(req.url || "/", "http://localhost").pathname; }
  catch { return "/"; }
}

function pathAndQuery(req) {
  return req.url || "/";
}

async function handleLogin(req, res) {
  if (req.method === "GET") {
    const url = new URL(req.url || "/", "http://localhost");
    const session = await currentSession(req);
    if (session) {
      if (session.user.mustChangePassword) return redirect(res, "/change-password");
      const next = safeNext(url.searchParams.get("next"));
      return redirect(res, next);
    }
    return sendHtml(res, 200, loginPage({ next: url.searchParams.get("next") || "/", site: await getSiteSettings() }));
  }
  if (req.method !== "POST") { res.writeHead(405, { allow: "GET, POST" }); return res.end(); }
  let form;
  try { form = parseForm(await readBody(req)); }
  catch { return sendHtml(res, 400, loginPage({ error: "Could not read the form. Please try again.", site: await getSiteSettings() })); }
  const result = await signIn(db, form.username || "", form.password || "", clientSource(req));
  if (!result.ok) return sendHtml(res, 401, loginPage({ error: result.error, next: form.next, site: await getSiteSettings() }));
  const headers = { "set-cookie": sessionCookieHeader(result.token, req) };
  if (result.user.mustChangePassword) return redirect(res, "/change-password", headers);
  const next = safeNext(form.next); // Successful sign-in opens chat (/) by default.
  return redirect(res, next, headers);
}

async function handleLogout(req, res) {
  const token = parseCookies(req.headers.cookie).get(SESSION_COOKIE);
  await destroySession(db, token);
  redirect(res, "/login", { "set-cookie": clearSessionCookieHeader(req) });
}

async function handleChangePassword(req, res) {
  const session = await requireUser(req, res);
  if (!session) return;
  if (req.method === "GET") {
    return sendHtml(res, 200, changePasswordPage({ forced: session.user.mustChangePassword }));
  }
  if (req.method !== "POST") { res.writeHead(405, { allow: "GET, POST" }); return res.end(); }
  let form;
  try { form = parseForm(await readBody(req)); }
  catch { return sendHtml(res, 400, changePasswordPage({ error: "Could not read the form.", forced: true })); }
  if ((form.password || "") !== (form.password2 || "")) {
    return sendHtml(res, 400, changePasswordPage({ error: "The two new passwords did not match.", forced: session.user.mustChangePassword }));
  }
  try {
    await changeOwnPassword(db, session.user.id, form.current || "", form.password || "", session.token);
  } catch (e) {
    return sendHtml(res, 400, changePasswordPage({ error: e.message, forced: session.user.mustChangePassword }));
  }
  return sendHtml(res, 200, changePasswordPage({ ok: "Password updated. You can keep using JournalBot.", forced: false }));
}

async function handleUsers(req, res) {
  const session = await requireUser(req, res);
  if (!session) return;
  if (session.user.role !== "admin") {
    return send(res, 403, "Only admins can manage people.", { "content-type": "text/plain; charset=utf-8" });
  }
  if (session.user.mustChangePassword) return redirect(res, "/change-password");

  const path = pathOf(req);
  const url = new URL(req.url || "/", "http://localhost");
  const flashOk = url.searchParams.get("ok");
  const flashErr = url.searchParams.get("error");

  if (path === "/users" && req.method === "GET") {
    let html = usersPage({ user: session.user, users: await listUsers(db), ok: flashOk, error: flashErr });
    if (url.searchParams.get('embed') === '1') {
      html = html.replace('</style>', '.wrap.wide{max-width:none;margin:0;padding:0}.top nav{display:none}.top h1{display:none}body{background:#fff}.card{box-shadow:none}@media(min-width:721px){table{min-width:700px}}.card:has(table){overflow-x:auto;border-radius:22px}button,.btn{border-radius:999px}.inline-user-form input,.inline-user-form select{border-radius:999px}</style>').replace(/action="(\/users\/[^"]+)"/g, 'action="$1?embed=1"');
    }
    return sendHtml(res, 200, html);
  }

  if (req.method !== "POST") { res.writeHead(405, { allow: "GET, POST" }); return res.end(); }

  let form;
  try { form = parseForm(await readBody(req)); }
  catch { return redirect(res, "/users?error=" + encodeURIComponent("Could not read the form.")); }

  const go = (msg, isError) =>
    redirect(res, "/users?" + (url.searchParams.get('embed') === '1' ? 'embed=1&' : '') + (isError ? "error=" : "ok=") + encodeURIComponent(msg));

  if (path === "/users/add") {
    try {
      const created = await addUser(db, {
        username: form.username,
        displayName: form.displayName,
        password: form.password,
        role: form.role || "staff",
      });
      return go("Added " + created.username + ".", false);
    } catch (e) { return go(e.message, true); }
  }

  const mDelete = path.match(/^\/users\/(\d+)\/delete$/);
  if (mDelete) {
    try {
      const id = Number(mDelete[1]);
      if (id === session.user.id) return go("You cannot delete your own account while signed in.", true);
      const u = await getUserById(db, id);
      await deleteUser(db, id);
      return go("Deleted " + (u?.username || "user") + ".", false);
    } catch (e) { return go(e.message, true); }
  }

  const mToggle = path.match(/^\/users\/(\d+)\/toggle$/);
  if (mToggle) {
    try {
      const id = Number(mToggle[1]);
      if (id === session.user.id) return go("You cannot turn off your own account.", true);
      const u = await getUserById(db, id);
      const updated = await setUserActive(db, id, !u.active);
      return go((updated.active ? "Turned on " : "Turned off ") + updated.username + ".", false);
    } catch (e) { return go(e.message, true); }
  }

  const mReset = path.match(/^\/users\/(\d+)\/reset-password$/);
  if (mReset) {
    try {
      const id = Number(mReset[1]);
      const u = await getUserById(db, id);
      await resetUserPassword(db, id, form.password || "");
      return go("Password reset for " + (u?.username || "user") + ". They must sign in again.", false);
    } catch (e) { return go(e.message, true); }
  }

  return go("Unknown action.", true);
}


async function fetchWhatsappJson(path, { method = "GET", body } = {}) {
  const target = WHATSAPP_CONTROL.includes("://") ? WHATSAPP_CONTROL : ("http://" + WHATSAPP_CONTROL);
  const url = target.replace(/\/$/, "") + path;
  try {
    const res = await fetch(url, {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(5000),
    });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = null; }
    return { ok: res.ok, status: res.status, json };
  } catch (e) {
    return { ok: false, status: 0, json: null, error: e.message };
  }
}

function offlineWhatsappState() {
  return {
    status: "error",
    lastError: "The WhatsApp bridge is not running yet. It starts with JournalBot — wait a few seconds and refresh.",
    qrDataUrl: null,
    allowlist: [],
    pairingCode: null,
    linkedNumber: null,
    linkedNumberDisplay: null,
  };
}

async function handleWhatsapp(req, res) {
  const session = await requireUser(req, res);
  if (!session) return;
  if (session.user.role !== "admin") {
    return send(res, 403, "Only admins can manage WhatsApp.", { "content-type": "text/plain; charset=utf-8" });
  }
  if (session.user.mustChangePassword) return redirect(res, "/change-password");

  const path = pathOf(req);
  const url = new URL(req.url || "/", "http://localhost");
  const flashOk = url.searchParams.get("ok");
  const flashErr = url.searchParams.get("error");

  if (path === "/whatsapp/api/status" && req.method === "GET") {
    const st = await fetchWhatsappJson("/status");
    const state = st.ok && st.json ? st.json : offlineWhatsappState();
    return send(res, st.ok ? 200 : 503, JSON.stringify(state), { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  }
  if (path.startsWith("/whatsapp/api/") && req.method === "POST") {
    const sub = path.slice("/whatsapp/api/".length);
    const allowed = new Set(["password-policy", "access-password", "admin-password", "password-messages", "role-menu", "profile", "ai-config", "chatwoot", "chatwoot/resume-ai", "pairing/new", "unlink", "allowlist/remove", "module"]);
    if (!allowed.has(sub)) return send(res, 404, JSON.stringify({ error: "Unknown endpoint" }), { "content-type": "application/json; charset=utf-8" });
    let body = {};
    try { const raw = await readBody(req); body = raw ? JSON.parse(raw) : {}; }
    catch { return send(res, 400, JSON.stringify({ error: "Invalid JSON body" }), { "content-type": "application/json; charset=utf-8" }); }
    const st = await fetchWhatsappJson("/" + sub, { method: "POST", body });
    return send(res, st.ok ? 200 : (st.status || 400), JSON.stringify(st.json || { error: "Request failed" }), { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  }

  if (path === "/whatsapp" && req.method === "GET") {
    const st = await fetchWhatsappJson("/status");
    const state = st.ok && st.json ? st.json : offlineWhatsappState();
    let html = whatsappPage({ user: session.user, state, ok: flashOk, error: flashErr || (!st.ok && !flashOk ? state.lastError : null) });
    if (url.searchParams.get("embed") === "1") {
      html = html.replace('</style>', '.wrap.wide{max-width:none;margin:0;padding:0}body{background:#fafafa;font-size:13px}.top nav,.wrap>.top{display:none}.card{box-shadow:none;border:1px solid #ededed;border-radius:12px;padding:0 16px;background:#fff!important}.card>p,.card>.top,.card>table,.card>div:not(.card){padding:12px 0;margin:0;border-bottom:1px solid #eee}.card>p:last-child,.card>table:last-child{border-bottom:0}.card .top{display:flex!important;align-items:center;justify-content:space-between}.card h2{font-size:13px!important}button{border-radius:999px;font-size:13px;padding:8px 14px}.pill{border-radius:999px}.hint{font-size:12px}img{max-width:100%;height:auto}</style>').replace(/action="(\/whatsapp\/[^"]+)"/g, 'action="$1?embed=1"');
    }
    return sendHtml(res, 200, html);
  }

  if (req.method !== "POST") { res.writeHead(405, { allow: "GET, POST" }); return res.end(); }

  const go = (msg, isError) =>
    redirect(res, "/whatsapp?" + (url.searchParams.get("embed") === "1" ? "embed=1&" : "") + (isError ? "error=" : "ok=") + encodeURIComponent(msg));

  if (path === '/whatsapp/role-menu' || path === '/whatsapp/admin-password') {
    let form; try { form=parseForm(await readBody(req)); } catch { return go('Could not read the form.',true); }
    const isPassword=path.endsWith('admin-password');
    let uploadOptions;
    if (form.uploadOptionsJson) {
      try { uploadOptions = JSON.parse(String(form.uploadOptionsJson)); } catch { uploadOptions = []; }
    } else {
      uploadOptions = String(form.uploadOptions || '').split(/\r?\n/);
    }
    const body=isPassword ? {password:form.password} : {prompt:form.prompt,admin:form.admin,client:form.client,greetingMessage:form.greetingMessage,namePrompt:form.namePrompt,clientPrompt:form.clientPrompt,clientOptions:String(form.clientOptions || '').split(/\r?\n/),uploadPrompt:form.uploadPrompt,uploadOptions,uploadReply:form.uploadReply,uploadFilePrefix:form.uploadFilePrefix};
    const result=await fetchWhatsappJson(isPassword ? '/admin-password' : '/role-menu',{method:'POST',body});
    if (!result.ok) return go(result.json?.error || 'Could not save settings.',true);
    return go(isPassword ? 'Admin password saved. Choose a role again to continue.' : 'Role menu saved.',false);
  }
  if (path === '/whatsapp/profile' || path === '/whatsapp/access-password') {
    let form; try { form = parseForm(await readBody(req)); } catch { return go('Could not read the form.', true); }
    const password = path.endsWith('access-password');
    const st = await fetchWhatsappJson(password ? '/access-password' : '/profile', {method:'POST',body:password ? {password:form.password} : {persona:form.persona}});
    if (!st.ok) return go(st.json?.error || 'Could not save settings.', true);
    return go(password ? 'Access password updated. All phones must verify again.' : 'Bot profile saved.', false);
  }
  if (path === "/whatsapp/greeting") {
    let form; try { form = parseForm(await readBody(req)); } catch { return go("Could not read the form.", true); }
    const st = await fetchWhatsappJson('/greeting', { method:'POST', body:{ trigger:form.trigger, message:form.message, options:String(form.options || '').split(/\r?\n/) } });
    if (!st.ok) return go(st.json?.error || 'Could not save greeting settings.', true);
    return go('Greeting settings saved.', false);
  }
  if (path === "/whatsapp/unlink") {
    const st = await fetchWhatsappJson("/unlink", { method: "POST", body: {} });
    if (!st.ok) return go("Could not unlink WhatsApp right now.", true);
    return go("WhatsApp unlinked. A new QR code will appear shortly.", false);
  }

  if (path === "/whatsapp/pairing/new") {
    const st = await fetchWhatsappJson("/pairing/new", { method: "POST", body: {} });
    if (!st.ok) return go("Could not create a new link code. Is the WhatsApp bridge running?", true);
    return go("New link code ready. Send it from your phone to the spare number.", false);
  }

  if (path === "/whatsapp/module") {
    let form;
    try { form = parseForm(await readBody(req)); }
    catch { return go("Could not read the form.", true); }
    const mod = String(form.module || "").trim().toLowerCase() === "crm" ? "crm" : "accounting";
    const st = await fetchWhatsappJson("/module", { method: "POST", body: { module: mod } });
    if (!st.ok) return go(st.json?.error || "Could not switch module.", true);
    return go("Switched WhatsApp Gateway module to " + (mod === "crm" ? "CRM" : "Accounting") + ".", false);
  }
  if (path === "/whatsapp/ai-config") {
    let form;
    try { form = parseForm(await readBody(req)); }
    catch { return go("Could not read the form.", true); }
    const st = await fetchWhatsappJson("/ai-config", {
      method: "POST",
      body: {
        botId: form.botId || "",
        instanceId: form.instanceId || "",
        model: form.model || "",
        enableClientAi: form.enableClientAi === "1" || form.enableClientAi === "on",
      },
    });
    if (!st.ok) return go(st.json?.error || "Could not save AI settings.", true);
    return go("AI provider & model settings saved.", false);
  }

  if (path === "/whatsapp/password-policy") {
    let form;
    try { form = parseForm(await readBody(req)); }
    catch { return go("Could not read the form.", true); }
    const body = {
      requirePassword: form.requirePassword === "1" || form.requirePassword === "on",
      requireClientPassword: form.requireClientPassword === "1" || form.requireClientPassword === "on",
      allowAdminInMenu: form.allowAdminInMenu === "1" || form.allowAdminInMenu === "on",
    };
    const st = await fetchWhatsappJson("/password-policy", { method: "POST", body });
    if (!st.ok) return go(st.json?.error || "Could not save password settings.", true);
    return go("Password settings saved.", false);
  }
  if (path === "/whatsapp/password-messages") {
    let form;
    try { form = parseForm(await readBody(req)); }
    catch { return go("Could not read the form.", true); }
    const st = await fetchWhatsappJson("/password-messages", {
      method: "POST",
      body: {
        expiryMinutes: form.expiryMinutes,
        prompt: form.prompt,
        verified: form.verified,
        adminPrompt: form.adminPrompt,
        adminInvalid: form.adminInvalid,
        locked: form.locked,
      },
    });
    if (!st.ok) return go(st.json?.error || "Could not save response texts.", true);
    return go("WhatsApp password response texts saved.", false);
  }

  if (path === "/whatsapp/allow-admin-menu") {
    let form;
    try { form = parseForm(await readBody(req)); }
    catch { return go("Could not read the form.", true); }
    const allow = form.allowAdminInMenu === "1" || form.allowAdminInMenu === "on";
    const st = await fetchWhatsappJson("/allow-admin-menu", { method: "POST", body: { allowAdminInMenu: allow } });
    if (!st.ok) return go(st.json?.error || "Could not save setting.", true);
    return go(allow ? "Admin selection in menu enabled." : "Admin selection in menu disabled.", false);
  }

  if (path === "/whatsapp/chatwoot") {
    let form;
    try { form = parseForm(await readBody(req)); }
    catch { return go("Could not read the form.", true); }
    const st = await fetchWhatsappJson("/chatwoot", {
      method: "POST",
      body: {
        enabled: form.enabled === "1" || form.enabled === "on",
        url: form.url || "http://chatwoot:3000",
        accountId: form.accountId || "1",
        inboxId: form.inboxId || "",
        apiToken: form.apiToken || "",
        pauseAiOnHumanReply: form.pauseAiOnHumanReply === "1" || form.pauseAiOnHumanReply === "on",
      },
    });
    if (!st.ok) return go(st.json?.error || "Could not save Chatwoot settings.", true);
    return go("Chatwoot settings saved.", false);
  }

  if (path === "/whatsapp/chatwoot/resume-ai") {
    let form;
    try { form = parseForm(await readBody(req)); }
    catch { return go("Could not read the form.", true); }
    const st = await fetchWhatsappJson("/chatwoot/resume-ai", { method: "POST", body: { phone: form.phone } });
    if (!st.ok) return go("Could not resume AI for that phone.", true);
    return go("Resumed AI auto-reply for " + (form.phone || "that phone") + ".", false);
  }

  if (path === "/whatsapp/allowlist/remove") {
    let form;
    try { form = parseForm(await readBody(req)); }
    catch { return go("Could not read the form.", true); }
    const st = await fetchWhatsappJson("/allowlist/remove", { method: "POST", body: { phone: form.phone } });
    if (!st.ok) return go("Could not remove that phone.", true);
    return go("Removed " + (st.json?.display || form.phone || "that phone") + ".", false);
  }

  return go("Unknown action.", true);
}

function proxyToUpstream(req, res, kind, session) {
  const target = kind === "books" ? BOOKS_TARGET : OMB_TARGET;
  const headers = kind === "books"
    ? rewriteHeadersForBooks(req.headers, BOOKS_HOST)
    : rewriteHeadersForOmb(req.headers, OMB_HOST);
  if (kind === "books" && session) {
    headers["x-journalbot-user-id"] = String(session.user.id);
    headers["x-journalbot-username"] = encodeURIComponent(session.user.username);
    headers["x-journalbot-user-role"] = String(session.user.role || "staff");
    if (session.user.role !== "admin" && Array.isArray(session.user.allowedClients) && session.user.allowedClients.length) {
      headers["x-journalbot-allowed-clients"] = session.user.allowedClients.join(",");
    }
  }
  proxyHttp(req, res, { target, headers, pathAndQuery: pathAndQuery(req), allowSameOriginFrame: kind === 'omb' && pathOf(req) === '/' });
}

const server = http.createServer(async (req, res) => {
  try {
    const path = pathOf(req);
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method || "") && !isSameOriginSafe(req)) {
      return send(res, 403, JSON.stringify({ error: "Cross-site request blocked (CSRF protection)" }), { "content-type": "application/json" });
    }

    if (path === "/login") return await handleLogin(req, res);
    if (path === "/logout") return await handleLogout(req, res);
    if (path === "/change-password") return await handleChangePassword(req, res);
    if (path === "/users" || path.startsWith("/users/")) return await handleUsers(req, res);
    if (path === "/whatsapp" || path.startsWith("/whatsapp/")) return await handleWhatsapp(req, res);
    if (path === "/auth/health") {
      return send(res, 200, JSON.stringify({ ok: true, service: "journalbot-auth" }), { "content-type": "application/json" });
    }

    const session = await requireUser(req, res);
    if (!session) return;
    if (session.user.mustChangePassword && !path.startsWith("/change-password")) {
      return redirect(res, "/change-password");
    }

    if (path === "/auth/users-list" && req.method === "GET") {
      const reply = (status, value) => send(res, status, JSON.stringify(value), { "content-type": "application/json", "cache-control": "no-store" });
      if (session.user.role !== "admin") return reply(403, { error: "Admin access required" });
      return reply(200, { users: await listUsers(db) });
    }
    if (path === "/auth/user-clients") {
      const reply = (status, value) => send(res, status, JSON.stringify(value), { "content-type": "application/json", "cache-control": "no-store" });
      if (session.user.role !== "admin") return reply(403, { error: "Admin access required" });
      if (req.method === "GET") {
        const uid = Number(new URL(req.url || "/", "http://localhost").searchParams.get("userId") || 0);
        if (!uid) return reply(400, { error: "userId is required" });
        return reply(200, { userId: uid, clientIds: await getUserClients(db, uid) });
      }
      if (req.method === "POST") {
        let body; try { body = JSON.parse(await readBody(req) || "{}"); } catch { return reply(400, { error: "Invalid JSON" }); }
        const uid = Number(body.userId || 0);
        if (!uid) return reply(400, { error: "userId is required" });
        return reply(200, { userId: uid, clientIds: await setUserClients(db, uid, body.clientIds || []) });
      }
      return reply(405, { error: "Method not allowed" });
    }
    if (path === '/auth/ai-prompts') {
      const reply=(status,value)=>send(res,status,JSON.stringify(value),{'content-type':'application/json','cache-control':'no-store'});
      if (req.method === 'GET') return reply(200,Object.fromEntries((await db.all('SELECT area,prompt FROM ai_prompts')).map(r=>[r.area,r.prompt])));
      if (req.method !== 'POST') return reply(405,{error:'Method not allowed'});
      if (session.user.role !== 'admin') return reply(403,{error:'Admin access required'});
      let data; try { data=JSON.parse(await readBody(req,100000)); } catch {return reply(400,{error:'Invalid request'});}
      if (!['accounting','crm','document_audit'].includes(data.area) || typeof data.prompt !== 'string' || data.prompt.length>20000) return reply(400,{error:'Invalid prompt'});
      await db.run('INSERT INTO ai_prompts(area,prompt) VALUES(?,?) ON CONFLICT(area) DO UPDATE SET prompt=excluded.prompt',data.area,data.prompt);
      return reply(200,{ok:true});
    }
    if (path.startsWith('/auth/ai-settings')) {
      if (session.user.role !== 'admin') return send(res,403,'Admin access required');
      const reply=(status,value)=>send(res,status,JSON.stringify(value),{'content-type':'application/json','cache-control':'no-store'});
      const providers={openai:'https://api.openai.com/v1',anthropic:'https://api.anthropic.com/v1',gemini:'https://generativelanguage.googleapis.com/v1beta',openrouter:'https://openrouter.ai/api/v1',groq:'https://api.groq.com/openai/v1',deepseek:'https://api.deepseek.com/v1',mistral:'https://api.mistral.ai/v1',xai:'https://api.x.ai/v1',xiaomi:'https://api.xiaomimimo.com/v1',openai_compatible:'',anthropic_compatible:'',qwen_cn:'https://dashscope.aliyuncs.com/compatible-mode/v1',qwen_sg:'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',qwen_hk:'https://cn-hongkong.dashscope.aliyuncs.com/compatible-mode/v1',moonshot_cn:'https://api.moonshot.cn/v1',moonshot_global:'https://api.moonshot.ai/v1',zhipu_cn:'https://open.bigmodel.cn/api/paas/v4',zhipu_global:'https://api.z.ai/api/paas/v4',minimax_cn:'https://api.minimax.cn/v1',minimax_global:'https://api.minimax.io/v1',siliconflow_cn:'https://api.siliconflow.cn/v1',siliconflow_global:'https://api.siliconflow.com/v1',modelscope:'https://api-inference.modelscope.cn/v1',qianfan:'https://api.baiduqianfan.ai/v1',stepfun:'https://api.stepfun.ai/v1',longcat:'https://api.longcat.chat/openai/v1'};
      const secretPath='/data/journalbot/ai-settings.key'; let encryptionKey; try { encryptionKey=readFileSync(secretPath); } catch(e) { if(e.code!=='ENOENT') throw e; const k=randomBytes(32); try {writeFileSync(secretPath,k,{mode:0o600,flag:'wx'});} catch(err){if(err.code!=='EEXIST') throw err;} encryptionKey=readFileSync(secretPath); }
      const encrypt=(value)=>{const iv=randomBytes(12), cipher=createCipheriv('aes-256-gcm',encryptionKey,iv), ciphertext=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]); return Buffer.concat([iv,cipher.getAuthTag(),ciphertext]).toString('base64');};
      const decrypt=(value)=>{const data=Buffer.from(value,'base64'), decipher=createDecipheriv('aes-256-gcm',encryptionKey,data.subarray(0,12)); decipher.setAuthTag(data.subarray(12,28)); return Buffer.concat([decipher.update(data.subarray(28)),decipher.final()]).toString('utf8');};
      if (path === '/auth/ai-settings' && req.method === 'GET') return reply(200,{providers,presets:await db.all('SELECT id,name,provider,base_url AS "baseUrl",model,is_default AS "isDefault" FROM ai_presets ORDER BY name')});
      if (req.method !== 'POST') return reply(405,{error:'Method not allowed'});
      let data; try { data=JSON.parse(await readBody(req,100000)); } catch {return reply(400,{error:'Invalid request'});}
      const provider=String(data.provider||''), base=String(data.baseUrl||providers[provider]||'').replace(/\/+$/,'');
      const custom=['openai_compatible','anthropic_compatible'].includes(provider);
      if (!(provider in providers) || (!custom && base !== providers[provider])) return reply(400,{error:'Use the provider’s listed base URL.'});
      if (custom) { try { const u=new URL(base); if(u.protocol!=='https:' || u.username || u.password || u.search || u.hash || isIP(u.hostname) || u.hostname==='localhost') throw Error(); } catch {return reply(400,{error:'Enter a public HTTPS base URL.'});} }
      const existing=data.id ? await db.get('SELECT * FROM ai_presets WHERE id=?',String(data.id)) : null;
      let key=String(data.apiKey||'').trim(); if(!key && existing && existing.provider===provider && existing.base_url===base) key=decrypt(existing.secret);
      if (!key || key.length>4096) return reply(400,{error:'Enter an API key.'});
      if(path === '/auth/ai-settings/test') {
        const headers={}; let endpoint=base+'/models';
        if(provider==='anthropic' || provider==='anthropic_compatible') {headers['x-api-key']=key;headers['anthropic-version']='2023-06-01';}
        else if(provider==='gemini') headers['x-goog-api-key']=key;
        else headers.authorization='Bearer '+key;
        try { let payload; if(custom) { const host=new URL(endpoint).hostname; const ips=await lookup(host,{all:true,family:4}); const safe=a=>{const [x,y]=a.split('.').map(Number);return x!==0&&x!==10&&x!==127&&x<224&&!(x===169&&y===254)&&!(x===172&&y>=16&&y<=31)&&!(x===192&&y===168)&&!(x===100&&y>=64&&y<=127);}; if(!ips.length||ips.some(i=>!safe(i.address))) return reply(400,{error:'Custom endpoint must resolve to a public address.'}); payload=await new Promise((resolve,reject)=>{const request=https.get(endpoint,{headers,autoSelectFamily:false,lookup:(_host,opts,cb)=>opts.all ? cb(null,[{address:ips[0].address,family:4}]) : cb(null,ips[0].address,4),timeout:15000},response=>{if(response.statusCode<200||response.statusCode>=300){response.resume();reject(new Error('Provider returned HTTP '+response.statusCode+'. Check the base URL and API key.'));return;} let chunks='',size=0; response.on('data',chunk=>{size+=chunk.length;if(size>2000000){request.destroy();return;}chunks+=chunk;});response.on('end',()=>{try{resolve(JSON.parse(chunks));}catch(e){reject(e);}});});request.on('timeout',()=>request.destroy());request.on('error',reject);}); } else {const response=await fetch(endpoint,{headers,redirect:'error',signal:AbortSignal.timeout(15000)}); if(!response.ok) return reply(400,{error:'Connection failed (HTTP '+response.status+'). Check the key and provider.'}); payload=await response.json();} const models=(payload.data||payload.models||[]).map(m=>String(m.id||m.name||'').replace(/^models\//,'')).filter(Boolean).slice(0,1000); return reply(200,{models}); } catch (error) { const message=/^Provider returned HTTP \d+/.test(error.message) ? error.message : 'Could not connect to the provider. Check the URL and network connection.'; return reply(400,{error:message}); }
      }
      if(path === '/auth/ai-settings/save') {const name=String(data.name||'').trim().slice(0,100), model=String(data.model||'').trim().slice(0,200); if(!name||!model) return reply(400,{error:'Enter a preset name and select a model.'}); const id=existing?.id||randomUUID(); await db.tx(async ()=>{if(data.isDefault) await db.run('UPDATE ai_presets SET is_default=0'); await db.run('INSERT INTO ai_presets(id,name,provider,base_url,model,secret,is_default) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,provider=excluded.provider,base_url=excluded.base_url,model=excluded.model,secret=excluded.secret,is_default=excluded.is_default',id,name,provider,base,model,encrypt(key),data.isDefault?1:0);}); return reply(200,{id}); }
      return reply(404,{error:'Not found'});
    }
    if (path === "/auth/session" && req.method === "GET") {
      return send(res, 200, JSON.stringify({ role: session.user.role }), { "content-type": "application/json", "cache-control": "no-store" });
    }
    if (path === '/auth/site-settings') {
      if (req.method === 'GET') {
        const row = await db.get('SELECT value FROM site_settings WHERE id=1');
        return send(res, 200, row?.value || JSON.stringify({name:'JournalBot', logo:'', theme:'light'}), { 'content-type':'application/json', 'cache-control':'no-store' });
      }
      if (req.method === 'POST') {
        if (session.user.role !== 'admin') return send(res, 403, 'Admin access required', { 'content-type':'text/plain' });
        let value; try { value = JSON.parse(await readBody(req)); } catch { return send(res, 400, 'Invalid settings', { 'content-type':'text/plain' }); }
        const name = String(value.name || '').trim(), logo = String(value.logo || ''), theme = value.theme;
        if (!name || name.length > 80 || !['light','dark'].includes(theme) || (logo && (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(logo) || logo.length > 700000))) return send(res, 400, 'Invalid site settings', { 'content-type':'text/plain' });
        const stored = JSON.stringify({ name, logo, theme });
        await db.run('INSERT INTO site_settings (id,value) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value',stored);
        return send(res, 200, stored, { 'content-type':'application/json', 'cache-control':'no-store' });
      }
      return send(res, 405, 'Method not allowed', { 'content-type':'text/plain' });
    }

    if (path === "/books" || path.startsWith("/books/")) {
      return proxyToUpstream(req, res, "books", session);
    }
    return proxyToUpstream(req, res, "omb");
  } catch (e) {
    console.error("JournalBot auth gateway error:", e);
    if (!res.headersSent) {
      send(res, 500, "Something went wrong. Please try again.", { "content-type": "text/plain; charset=utf-8" });
    }
  }
});

server.on("upgrade", async (req, socket, head) => {
  try {
    if (!isSameOriginSafe(req)) {
      socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    const path = pathOf(req);
    if (path === "/login" || path === "/logout" || path.startsWith("/users") || path.startsWith("/whatsapp") || path === "/change-password") {
      socket.destroy();
      return;
    }
    const session = await currentSession(req);
    if (!session || session.user.mustChangePassword) {
      socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    const kind = (path === "/books" || path.startsWith("/books/")) ? "books" : "omb";
    const target = kind === "books" ? BOOKS_TARGET : OMB_TARGET;
    const headers = kind === "books"
      ? rewriteHeadersForBooks(req.headers, BOOKS_HOST)
      : rewriteHeadersForOmb(req.headers, OMB_HOST);
    proxyUpgrade(req, socket, head, { target, headers, pathAndQuery: pathAndQuery(req) });
  } catch {
    socket.destroy();
  }
});

server.listen(PORT, BIND, () => {
  console.log("JournalBot auth gateway on http://" + BIND + ":" + PORT);
});
