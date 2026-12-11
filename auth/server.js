// JournalBot sign-in gateway: username/password in front of chat + Books.
import http from "node:http";
import { URL } from "node:url";
import {
  openUsersDb, ensureBootstrapAdmin, signIn, resolveSession, destroySession,
  listUsers, addUser, deleteUser, setUserActive, resetUserPassword, changeOwnPassword,
  getUserById, SESSION_COOKIE, SESSION_MAX_AGE_SECONDS,
} from "./users.js";
import { loginPage, changePasswordPage, usersPage, whatsappPage } from "./pages.js";
import {
  rewriteHeadersForOmb, rewriteHeadersForBooks, proxyHttp, proxyUpgrade,
} from "./proxy.js";

const PORT = Number(process.env.JOURNALBOT_GATEWAY_PORT || 8820);
const BIND = process.env.JOURNALBOT_GATEWAY_BIND || "127.0.0.1";
const DB_PATH = process.env.JOURNALBOT_USERS_DB || "/data/journalbot/users.db";
const PASSWORD_FILE = process.env.JOURNALBOT_INITIAL_PASSWORD_FILE || "/data/journalbot/initial-admin-password.txt";
const OMB_TARGET = process.env.JOURNALBOT_OMB_UPSTREAM || "127.0.0.1:8799";
const BOOKS_TARGET = process.env.JOURNALBOT_BOOKS_UPSTREAM || "127.0.0.1:8810";
const OMB_HOST = process.env.JOURNALBOT_OMB_HOST_HEADER || "127.0.0.1:8799";
const BOOKS_HOST = process.env.JOURNALBOT_BOOKS_HOST_HEADER || "127.0.0.1:8810";
const WHATSAPP_CONTROL = process.env.JOURNALBOT_WHATSAPP_CONTROL || "127.0.0.1:8821";

const db = openUsersDb(DB_PATH);
db.exec('CREATE TABLE IF NOT EXISTS site_settings (id INTEGER PRIMARY KEY CHECK(id=1), value TEXT NOT NULL)');
const getSiteSettings = () => JSON.parse(db.prepare('SELECT value FROM site_settings WHERE id=1').get()?.value || '{"name":"JournalBot","logo":"","theme":"light"}');
const boot = ensureBootstrapAdmin(db, PASSWORD_FILE);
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

function currentSession(req) {
  const token = parseCookies(req.headers.cookie).get(SESSION_COOKIE);
  return resolveSession(db, token);
}

function wantsHtml(req) {
  const accept = String(req.headers.accept || "");
  return accept.includes("text/html") || req.method === "GET";
}

function requireUser(req, res) {
  const session = currentSession(req);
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
    const session = currentSession(req);
    if (session) {
      if (session.user.mustChangePassword) return redirect(res, "/change-password");
      const next = safeNext(url.searchParams.get("next"));
      return redirect(res, next);
    }
    return sendHtml(res, 200, loginPage({ next: url.searchParams.get("next") || "/", site: getSiteSettings() }));
  }
  if (req.method !== "POST") { res.writeHead(405, { allow: "GET, POST" }); return res.end(); }
  let form;
  try { form = parseForm(await readBody(req)); }
  catch { return sendHtml(res, 400, loginPage({ error: "Could not read the form. Please try again.", site: getSiteSettings() })); }
  const result = signIn(db, form.username || "", form.password || "", clientSource(req));
  if (!result.ok) return sendHtml(res, 401, loginPage({ error: result.error, next: form.next, site: getSiteSettings() }));
  const headers = { "set-cookie": sessionCookieHeader(result.token, req) };
  if (result.user.mustChangePassword) return redirect(res, "/change-password", headers);
  const next = safeNext(form.next); // Successful sign-in opens chat (/) by default.
  return redirect(res, next, headers);
}

function handleLogout(req, res) {
  const token = parseCookies(req.headers.cookie).get(SESSION_COOKIE);
  destroySession(db, token);
  redirect(res, "/login", { "set-cookie": clearSessionCookieHeader(req) });
}

async function handleChangePassword(req, res) {
  const session = requireUser(req, res);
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
    changeOwnPassword(db, session.user.id, form.current || "", form.password || "");
  } catch (e) {
    return sendHtml(res, 400, changePasswordPage({ error: e.message, forced: session.user.mustChangePassword }));
  }
  return sendHtml(res, 200, changePasswordPage({ ok: "Password updated. You can keep using JournalBot.", forced: false }));
}

async function handleUsers(req, res) {
  const session = requireUser(req, res);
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
    let html = usersPage({ user: session.user, users: listUsers(db), ok: flashOk, error: flashErr });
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
      const created = addUser(db, {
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
      const u = getUserById(db, id);
      deleteUser(db, id);
      return go("Deleted " + (u?.username || "user") + ".", false);
    } catch (e) { return go(e.message, true); }
  }

  const mToggle = path.match(/^\/users\/(\d+)\/toggle$/);
  if (mToggle) {
    try {
      const id = Number(mToggle[1]);
      if (id === session.user.id) return go("You cannot turn off your own account.", true);
      const u = getUserById(db, id);
      const updated = setUserActive(db, id, !u.active);
      return go((updated.active ? "Turned on " : "Turned off ") + updated.username + ".", false);
    } catch (e) { return go(e.message, true); }
  }

  const mReset = path.match(/^\/users\/(\d+)\/reset-password$/);
  if (mReset) {
    try {
      const id = Number(mReset[1]);
      const u = getUserById(db, id);
      resetUserPassword(db, id, form.password || "");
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
  const session = requireUser(req, res);
  if (!session) return;
  if (session.user.role !== "admin") {
    return send(res, 403, "Only admins can manage WhatsApp.", { "content-type": "text/plain; charset=utf-8" });
  }
  if (session.user.mustChangePassword) return redirect(res, "/change-password");

  const path = pathOf(req);
  const url = new URL(req.url || "/", "http://localhost");
  const flashOk = url.searchParams.get("ok");
  const flashErr = url.searchParams.get("error");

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
    const body=isPassword ? {password:form.password} : {prompt:form.prompt,admin:form.admin,client:form.client,namePrompt:form.namePrompt,clientPrompt:form.clientPrompt,clientOptions:String(form.clientOptions || '').split(/\r?\n/)};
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
  if (path === "/whatsapp/pairing/new") {
    const st = await fetchWhatsappJson("/pairing/new", { method: "POST", body: {} });
    if (!st.ok) return go("Could not create a new link code. Is the WhatsApp bridge running?", true);
    return go("New link code ready. Send it from your phone to the spare number.", false);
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

function proxyToUpstream(req, res, kind) {
  const target = kind === "books" ? BOOKS_TARGET : OMB_TARGET;
  const headers = kind === "books"
    ? rewriteHeadersForBooks(req.headers, BOOKS_HOST)
    : rewriteHeadersForOmb(req.headers, OMB_HOST);
  proxyHttp(req, res, { target, headers, pathAndQuery: pathAndQuery(req), allowSameOriginFrame: kind === 'omb' && pathOf(req) === '/' });
}

const server = http.createServer(async (req, res) => {
  try {
    const path = pathOf(req);

    if (path === "/login") return await handleLogin(req, res);
    if (path === "/logout") return handleLogout(req, res);
    if (path === "/change-password") return await handleChangePassword(req, res);
    if (path === "/users" || path.startsWith("/users/")) return await handleUsers(req, res);
    if (path === "/whatsapp" || path.startsWith("/whatsapp/")) return await handleWhatsapp(req, res);
    if (path === "/auth/health") {
      return send(res, 200, JSON.stringify({ ok: true, service: "journalbot-auth" }), { "content-type": "application/json" });
    }

    const session = requireUser(req, res);
    if (!session) return;
    if (session.user.mustChangePassword && !path.startsWith("/change-password")) {
      return redirect(res, "/change-password");
    }

    if (path === "/auth/session" && req.method === "GET") {
      return send(res, 200, JSON.stringify({ role: session.user.role }), { "content-type": "application/json", "cache-control": "no-store" });
    }
    if (path === '/auth/site-settings') {
      if (req.method === 'GET') {
        const row = db.prepare('SELECT value FROM site_settings WHERE id=1').get();
        return send(res, 200, row?.value || JSON.stringify({name:'JournalBot', logo:'', theme:'light'}), { 'content-type':'application/json', 'cache-control':'no-store' });
      }
      if (req.method === 'POST') {
        if (session.user.role !== 'admin') return send(res, 403, 'Admin access required', { 'content-type':'text/plain' });
        let value; try { value = JSON.parse(await readBody(req)); } catch { return send(res, 400, 'Invalid settings', { 'content-type':'text/plain' }); }
        const name = String(value.name || '').trim(), logo = String(value.logo || ''), theme = value.theme;
        if (!name || name.length > 80 || !['light','dark'].includes(theme) || (logo && (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(logo) || logo.length > 700000))) return send(res, 400, 'Invalid site settings', { 'content-type':'text/plain' });
        const stored = JSON.stringify({ name, logo, theme });
        db.prepare('INSERT INTO site_settings (id,value) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value').run(stored);
        return send(res, 200, stored, { 'content-type':'application/json', 'cache-control':'no-store' });
      }
      return send(res, 405, 'Method not allowed', { 'content-type':'text/plain' });
    }

    if (path === "/books" || path.startsWith("/books/")) {
      return proxyToUpstream(req, res, "books");
    }
    return proxyToUpstream(req, res, "omb");
  } catch (e) {
    console.error("JournalBot auth gateway error:", e);
    if (!res.headersSent) {
      send(res, 500, "Something went wrong. Please try again.", { "content-type": "text/plain; charset=utf-8" });
    }
  }
});

server.on("upgrade", (req, socket, head) => {
  try {
    const path = pathOf(req);
    if (path === "/login" || path === "/logout" || path.startsWith("/users") || path.startsWith("/whatsapp") || path === "/change-password") {
      socket.destroy();
      return;
    }
    const session = currentSession(req);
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
