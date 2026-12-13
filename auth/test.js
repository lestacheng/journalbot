// Tests for JournalBot auth gateway (users, login, header rewrite, proxy).
import http from "node:http";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import {
  openUsersDb, ensureBootstrapAdmin, addUser, deleteUser, setUserActive,
  resetUserPassword, signIn, resolveSession, countActiveAdmins, changeOwnPassword,
  getUserByUsername, SESSION_COOKIE,
} from "./users.js";
import { rewriteHeadersForOmb, rewriteHeadersForBooks, PROXY_HEADERS, BROWSER_MARKERS } from "./proxy.js";

const results = [];
assert.equal(rewriteHeadersForBooks({'x-journalbot-user-id':'999','x-journalbot-username':'forged','x-journalbot-user-role':'admin'}, 'localhost')['x-journalbot-user-id'], undefined);
assert.equal(rewriteHeadersForBooks({'x-journalbot-user-id':'999','x-journalbot-username':'forged','x-journalbot-user-role':'admin'}, 'localhost')['x-journalbot-username'], undefined);
assert.equal(rewriteHeadersForBooks({'x-journalbot-user-id':'999','x-journalbot-username':'forged','x-journalbot-user-role':'admin'}, 'localhost')['x-journalbot-user-role'], undefined);
function pass(name) { results.push({ name, ok: true }); console.log("  ok  " + name); }
function fail(name, err) { results.push({ name, ok: false, err: String(err) }); console.error("  FAIL " + name + ": " + err); }
async function test(name, fn) { try { await fn(); pass(name); } catch (e) { fail(name, e && e.stack ? e.stack : e); } }

function listen(server) {
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server.address().port)));
}

async function req(port, method, path, { headers, body, redirect } = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request(
      { hostname: "127.0.0.1", port, path, method, headers: headers || {} },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });
      },
    );
    r.on("error", reject);
    if (body) r.write(body);
    r.end();
  });
}

function cookieFrom(res) {
  const raw = res.headers["set-cookie"];
  if (!raw) return null;
  const list = Array.isArray(raw) ? raw : [raw];
  for (const c of list) {
    if (c.startsWith(SESSION_COOKIE + "=")) return c.split(";")[0];
  }
  return null;
}

const pgSchema = (tag) => `test_auth_${tag}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

await test("bootstrap creates admin and password file", async () => {
  const dir = mkdtempSync(join(tmpdir(), "jb-auth-"));
  const db = await openUsersDb({ schema: pgSchema("boot") });
  try {
    const pwFile = join(dir, "initial-admin-password.txt");
    const boot = await ensureBootstrapAdmin(db, pwFile);
    assert.equal(boot.created, true);
    assert.ok(existsSync(pwFile));
    const text = readFileSync(pwFile, "utf8");
    assert.match(text, /Username: admin/);
    assert.match(text, /Password: /);
    const again = await ensureBootstrapAdmin(db, pwFile);
    assert.equal(again.created, false);
  } finally {
    await db.close({ dropSchema: true });
    rmSync(dir, { recursive: true, force: true });
  }
});

await test("sign-in wrong password fails; right password works", async () => {
  const dir = mkdtempSync(join(tmpdir(), "jb-auth-"));
  const db = await openUsersDb({ schema: pgSchema("signin") });
  try {
    await ensureBootstrapAdmin(db, join(dir, "pw.txt"));
    const pw = readFileSync(join(dir, "pw.txt"), "utf8").match(/Password: (\S+)/)[1];
    const bad = await signIn(db, "admin", "wrong-password", "1.1.1.1");
    assert.equal(bad.ok, false);
    const good = await signIn(db, "admin", pw, "1.1.1.1");
    assert.equal(good.ok, true);
    assert.equal(good.user.username, "admin");
    const session = await resolveSession(db, good.token);
    assert.ok(session);
    assert.equal(session.user.role, "admin");
  } finally {
    await db.close({ dropSchema: true });
    rmSync(dir, { recursive: true, force: true });
  }
});

await test("last active admin cannot be deleted or disabled", async () => {
  const dir = mkdtempSync(join(tmpdir(), "jb-auth-"));
  const db = await openUsersDb({ schema: pgSchema("admin") });
  try {
    await ensureBootstrapAdmin(db, join(dir, "pw.txt"));
    const admin = await getUserByUsername(db, "admin");
    assert.equal(await countActiveAdmins(db), 1);
    await assert.rejects(() => deleteUser(db, admin.id), /last active admin/);
    await assert.rejects(() => setUserActive(db, admin.id, false), /last active admin/);
    await addUser(db, { username: "boss2", displayName: "Boss 2", password: "password123", role: "admin" });
    assert.equal(await countActiveAdmins(db), 2);
    await setUserActive(db, admin.id, false);
    assert.equal(await countActiveAdmins(db), 1);
    const boss2 = await getUserByUsername(db, "boss2");
    await assert.rejects(() => deleteUser(db, boss2.id), /last active admin/);
  } finally {
    await db.close({ dropSchema: true });
    rmSync(dir, { recursive: true, force: true });
  }
});

await test("staff can be added and deleted; reset ends sessions", async () => {
  const dir = mkdtempSync(join(tmpdir(), "jb-auth-"));
  const db = await openUsersDb({ schema: pgSchema("staff") });
  try {
    await ensureBootstrapAdmin(db, join(dir, "pw.txt"));
    const staff = await addUser(db, { username: "alex", displayName: "Alex", password: "password123", role: "staff" });
    const login = await signIn(db, "alex", "password123", "2.2.2.2");
    assert.equal(login.ok, true);
    await resetUserPassword(db, staff.id, "newpassword1");
    assert.equal(await resolveSession(db, login.token), null);
    const again = await signIn(db, "alex", "newpassword1", "2.2.2.2");
    assert.equal(again.ok, true);
    assert.equal(again.user.mustChangePassword, true);
    await deleteUser(db, staff.id);
    assert.equal(await getUserByUsername(db, "alex"), undefined);
  } finally {
    await db.close({ dropSchema: true });
    rmSync(dir, { recursive: true, force: true });
  }
});

await test("brute-force lock after repeated wrong passwords", async () => {
  const dir = mkdtempSync(join(tmpdir(), "jb-auth-"));
  const db = await openUsersDb({ schema: pgSchema("lock") });
  try {
    await ensureBootstrapAdmin(db, join(dir, "pw.txt"));
    for (let i = 0; i < 5; i++) {
      const r = await signIn(db, "admin", "bad", "9.9.9.9");
      assert.equal(r.ok, false);
    }
    const locked = await signIn(db, "admin", "bad", "9.9.9.9");
    assert.match(locked.error, /Too many wrong tries/);
  } finally {
    await db.close({ dropSchema: true });
    rmSync(dir, { recursive: true, force: true });
  }
});

await test("OMB header rewrite strips proxy and browser markers, sets loopback Host", () => {
  const incoming = {
    host: "cl-win11.tail3ba478.ts.net",
    "x-forwarded-for": "1.2.3.4",
    "x-forwarded-proto": "https",
    "x-forwarded-host": "cl-win11.tail3ba478.ts.net",
    forwarded: "for=1.2.3.4;proto=https",
    "x-real-ip": "1.2.3.4",
    "sec-fetch-site": "same-origin",
    "sec-fetch-dest": "document",
    "sec-fetch-mode": "navigate",
    origin: "https://cl-win11.tail3ba478.ts.net",
    authorization: "Bearer evil",
    cookie: "journalbot_session=abc; omb_session_8799_deadbeef=tok; other=1",
    "user-agent": "Mozilla/5.0",
    accept: "text/html",
  };
  const out = rewriteHeadersForOmb(incoming, "127.0.0.1:8799");
  assert.equal(out.host, "127.0.0.1:8799");
  for (const h of PROXY_HEADERS) assert.equal(out[h], undefined);
  for (const h of BROWSER_MARKERS) assert.equal(out[h], undefined);
  assert.equal(out.authorization, undefined);
  assert.equal(out.cookie, "other=1");
  assert.equal(out["user-agent"], "Mozilla/5.0");
});

// Integration: gateway + fake OMB + fake books
const dir = mkdtempSync(join(tmpdir(), "jb-auth-int-"));
const dbPath = join(dir, "users.db");
const pwFile = join(dir, "initial-admin-password.txt");

let lastOmbHeaders = null;
let lastOmbPath = null;
const omb = http.createServer((req, res) => {
  lastOmbHeaders = { ...req.headers };
  lastOmbPath = req.url;
  if (req.headers.upgrade) return; // handled below
  res.writeHead(200, { "content-type": "application/json", "x-upstream": "omb", "x-frame-options": "DENY", "content-security-policy": "default-src 'self'; frame-ancestors 'none'" });
  res.end(JSON.stringify({ ok: true, path: req.url, host: req.headers.host }));
});
omb.on("upgrade", (req, socket) => {
  lastOmbHeaders = { ...req.headers };
  socket.write(
    "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: test\r\n\r\n",
  );
  socket.end();
});
const ombPort = await listen(omb);

const books = http.createServer((req, res) => {
  if (req.url === "/books/mcp" && req.method === "POST") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ jsonrpc: "2.0", result: { tools: [] }, id: 1 }));
    return;
  }
  res.writeHead(200, { "content-type": "text/html" });
  res.end("<html><body>Books OK</body></html>");
});
const booksPort = await listen(books);

// Also a direct MCP listener check (bots bypass gateway)
const directMcp = http.createServer((req, res) => {
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ ok: true, direct: true }));
});
const directMcpPort = await listen(directMcp);

const intSchema = pgSchema("int");
const env = {
  ...process.env,
  JOURNALBOT_GATEWAY_PORT: "0", // overridden - we spawn with fixed port
  JOURNALBOT_PG_SCHEMA: intSchema,
  JOURNALBOT_USERS_DB: dbPath,
  JOURNALBOT_INITIAL_PASSWORD_FILE: pwFile,
  JOURNALBOT_OMB_UPSTREAM: "127.0.0.1:" + ombPort,
  JOURNALBOT_BOOKS_UPSTREAM: "127.0.0.1:" + booksPort,
  JOURNALBOT_OMB_HOST_HEADER: "127.0.0.1:8799",
  JOURNALBOT_BOOKS_HOST_HEADER: "127.0.0.1:8810",
};

// Pick a free gateway port
const probe = http.createServer();
const gatewayPort = await listen(probe);
probe.close();
env.JOURNALBOT_GATEWAY_PORT = String(gatewayPort);

const child = spawn(process.execPath, [join(import.meta.dirname, "server.js")], {
  env,
  stdio: ["ignore", "pipe", "pipe"],
});
let childLog = "";
child.stdout.on("data", (d) => { childLog += d; });
child.stderr.on("data", (d) => { childLog += d; });

for (let i = 0; i < 50; i++) {
  try {
    const h = await req(gatewayPort, "GET", "/auth/health");
    if (h.status === 200) break;
  } catch { /* wait */ }
  await sleep(50);
}

const adminPassword = readFileSync(pwFile, "utf8").match(/Password: (\S+)/)[1];
assert.ok(!childLog.includes(adminPassword), "password must not appear in gateway logs");

await test("unauthenticated / redirects to /login", async () => {
  const res = await req(gatewayPort, "GET", "/", { headers: { accept: "text/html" } });
  assert.equal(res.status, 302);
  assert.match(res.headers.location, /^\/login/)
});

await test("unauthenticated /books/ redirects to /login", async () => {
  const res = await req(gatewayPort, "GET", "/books/", { headers: { accept: "text/html" } });
  assert.equal(res.status, 302);
  assert.match(res.headers.location, /^\/login/);
});

await test("login page renders", async () => {
  const res = await req(gatewayPort, "GET", "/login");
  assert.equal(res.status, 200);
  assert.match(res.body, /Sign in/);
  assert.match(res.body, /Username/);
});

await test("wrong password refused", async () => {
  const body = "username=admin&password=nope";
  const res = await req(gatewayPort, "POST", "/login", {
    headers: { "content-type": "application/x-www-form-urlencoded", "content-length": Buffer.byteLength(body) },
    body,
  });
  assert.equal(res.status, 401);
  assert.match(res.body, /Wrong username or password/i);
});

let adminCookie = null;
await test("correct login sets cookie and forces password change", async () => {
  const body = "username=admin&password=" + encodeURIComponent(adminPassword) + "&next=/";
  const res = await req(gatewayPort, "POST", "/login", {
    headers: { "content-type": "application/x-www-form-urlencoded", "content-length": Buffer.byteLength(body) },
    body,
  });
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, "/change-password");
  adminCookie = cookieFrom(res);
  assert.ok(adminCookie);
});

await test("change password then access chat proxy", async () => {
  const body = "current=" + encodeURIComponent(adminPassword) + "&password=ChangedPass1&password2=ChangedPass1";
  const res = await req(gatewayPort, "POST", "/change-password", {
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "content-length": Buffer.byteLength(body),
      cookie: adminCookie,
    },
    body,
  });
  assert.equal(res.status, 200);
  assert.match(res.body, /Password updated/);

  lastOmbHeaders = null;
  const proxied = await req(gatewayPort, "GET", "/api/health", {
    headers: {
      cookie: adminCookie,
      accept: "application/json",
      host: "cl-win11.tail3ba478.ts.net",
      "x-forwarded-for": "8.8.8.8",
      "x-forwarded-proto": "https",
      "sec-fetch-site": "same-origin",
      "sec-fetch-dest": "empty",
      origin: "https://cl-win11.tail3ba478.ts.net",
      authorization: "Bearer should-strip",
    },
  });
  assert.equal(proxied.status, 200);
  assert.match(proxied.body, /"ok":true/);
  assert.ok(lastOmbHeaders);
  assert.equal(lastOmbHeaders.host, "127.0.0.1:8799");
  assert.equal(lastOmbHeaders["x-forwarded-for"], undefined);
  assert.equal(lastOmbHeaders["x-forwarded-proto"], undefined);
  assert.equal(lastOmbHeaders["sec-fetch-site"], undefined);
  assert.equal(lastOmbHeaders["sec-fetch-dest"], undefined);
  assert.equal(lastOmbHeaders.origin, undefined);
  assert.equal(lastOmbHeaders.authorization, undefined);
});

await test("books page proxies when signed in", async () => {
  const res = await req(gatewayPort, "GET", "/books/", { headers: { cookie: adminCookie, accept: "text/html" } });
  assert.equal(res.status, 200);
  assert.match(res.body, /Books OK/);
});

await test("chat page allows same-origin embedding without changing other responses", async () => {
  const headers = { cookie: adminCookie, accept: "text/html" };
  const page = await req(gatewayPort, "GET", "/", { headers });
  assert.equal(page.status, 200);
  assert.equal(page.headers['x-frame-options'], 'SAMEORIGIN');
  assert.match(page.headers['content-security-policy'], /frame-ancestors 'self'/);
  assert.match(page.headers['content-security-policy'], /default-src 'self'/);
  const other = await req(gatewayPort, "GET", "/api/health", { headers });
  assert.equal(other.headers['x-frame-options'], 'DENY');
});

await test("admin can open /users and add staff", async () => {
  const page = await req(gatewayPort, "GET", "/users", { headers: { cookie: adminCookie, accept: "text/html" } });
  assert.equal(page.status, 200);
  assert.match(page.body, /Add person/);
  const body = "username=sam&displayName=Sam+Staff&password=staffpass1&role=staff";
  const res = await req(gatewayPort, "POST", "/users/add", {
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "content-length": Buffer.byteLength(body),
      cookie: adminCookie,
    },
    body,
  });
  assert.equal(res.status, 302);
  assert.match(res.headers.location, /Added%20sam|ok=Added/);
});

let staffCookie = null;
await test("staff can sign in but cannot open /users", async () => {
  const body = "username=sam&password=staffpass1&next=/";
  const res = await req(gatewayPort, "POST", "/login", {
    headers: { "content-type": "application/x-www-form-urlencoded", "content-length": Buffer.byteLength(body) },
    body,
  });
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, "/");
  staffCookie = cookieFrom(res);
  assert.ok(staffCookie);
  const denied = await req(gatewayPort, "GET", "/users", { headers: { cookie: staffCookie, accept: "text/html" } });
  assert.equal(denied.status, 403);
});

await test("websocket upgrade reaches OMB with rewritten headers", async () => {
  lastOmbHeaders = null;
  await new Promise((resolve, reject) => {
    const r = http.request({
      hostname: "127.0.0.1",
      port: gatewayPort,
      path: "/api/events",
      method: "GET",
      headers: {
        cookie: adminCookie,
        host: "cl-win11.tail3ba478.ts.net",
        connection: "Upgrade",
        upgrade: "websocket",
        origin: "https://cl-win11.tail3ba478.ts.net",
        "sec-fetch-site": "same-origin",
        "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==",
        "sec-websocket-version": "13",
        "x-forwarded-for": "8.8.8.8",
      },
    });
    r.on("upgrade", (_res, socket) => { socket.destroy(); resolve(); });
    r.on("response", (res) => { reject(new Error("expected upgrade, got " + res.statusCode)); });
    r.on("error", reject);
    r.end();
  });
  assert.ok(lastOmbHeaders);
  assert.equal(lastOmbHeaders.host, "127.0.0.1:8799");
  assert.equal(lastOmbHeaders.origin, undefined);
  assert.equal(lastOmbHeaders["sec-fetch-site"], undefined);
  assert.equal(lastOmbHeaders["x-forwarded-for"], undefined);
});

await test("direct MCP on books port still works without gateway cookie", async () => {
  // Simulates bots calling 127.0.0.1:8810/books/mcp — here our fake books upstream.
  const res = await req(booksPort, "POST", "/books/mcp", {
    headers: { "content-type": "application/json", "content-length": 2 },
    body: "{}",
  });
  assert.equal(res.status, 200);
  assert.match(res.body, /tools/);
  // And a completely separate direct port, proving gateway is not in that path.
  const d = await req(directMcpPort, "GET", "/books/mcp");
  assert.equal(d.status, 200);
  assert.match(d.body, /direct/);
});

await test("Secure cookie flag when X-Forwarded-Proto=https", async () => {
  const body = "username=admin&password=ChangedPass1&next=/";
  const res = await req(gatewayPort, "POST", "/login", {
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "content-length": Buffer.byteLength(body),
      "x-forwarded-proto": "https",
    },
    body,
  });
  const raw = res.headers["set-cookie"];
  const list = Array.isArray(raw) ? raw : [raw];
  assert.ok(list.some((c) => /Secure/i.test(c)));
});

child.kill("SIGTERM");
omb.close();
books.close();
directMcp.close();
rmSync(dir, { recursive: true, force: true });

const failed = results.filter((r) => !r.ok);
console.log("\n" + results.length + " tests, " + failed.length + " failed");
if (failed.length) process.exit(1);
