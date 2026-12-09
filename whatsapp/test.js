// Unit tests for JournalBot WhatsApp bridge (no real WhatsApp account).
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import http from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import { openWhatsappStore, normalizePhone, formatPhoneDisplay } from "./store.js";
import { routeInbound, isGroupJid, isStatusBroadcast, extractText } from "./router.js";
import { createOmbClient } from "./omb-client.js";
import { createBridge } from "./bridge.js";
import { startControlServer } from "./control.js";

const results = [];
function pass(name) { results.push({ name, ok: true }); console.log("  ok  " + name); }
function fail(name, err) { results.push({ name, ok: false, err: String(err) }); console.error("  FAIL " + name + ": " + err); }
async function test(name, fn) { try { await fn(); pass(name); } catch (e) { fail(name, e && e.stack ? e.stack : e); } }

function tmpStore() {
  const dir = mkdtempSync(join(tmpdir(), "jb-wa-"));
  return { dir, store: openWhatsappStore(dir) };
}

await test("normalizePhone strips JID and punctuation", () => {
  assert.equal(normalizePhone("85212345678@s.whatsapp.net"), "85212345678");
  assert.equal(normalizePhone("85212345678:12@s.whatsapp.net"), "85212345678");
  assert.equal(normalizePhone("+852 1234-5678"), "85212345678");
  assert.equal(formatPhoneDisplay("85212345678"), "+85212345678");
});

await test("ignore groups and status broadcasts", () => {
  assert.equal(isGroupJid("120363@g.us"), true);
  assert.equal(isStatusBroadcast("status@broadcast"), true);
  const { dir, store } = tmpStore();
  store.addAllowed("85299999999");
  const group = routeInbound(store, {
    key: { remoteJid: "120363@g.us", fromMe: false },
    message: { conversation: "hello" },
  });
  assert.equal(group.action, "ignore");
  assert.equal(group.reason, "group");
  const status = routeInbound(store, {
    key: { remoteJid: "status@broadcast", fromMe: false },
    message: { conversation: "story" },
  });
  assert.equal(status.action, "ignore");
  assert.equal(status.reason, "status");
  rmSync(dir, { recursive: true, force: true });
});

await test("ignore messages from the linked account itself", () => {
  const { dir, store } = tmpStore();
  store.addAllowed("85211112222");
  const me = routeInbound(store, {
    key: { remoteJid: "85211112222@s.whatsapp.net", fromMe: true },
    message: { conversation: "oops" },
  });
  assert.equal(me.action, "ignore");
  assert.equal(me.reason, "from-me");
  rmSync(dir, { recursive: true, force: true });
});

await test("empty allowlist ignores chat but accepts pairing code", () => {
  const { dir, store } = tmpStore();
  assert.equal(store.allowlistEmpty(), true);
  const code = store.get().pairingCode;
  assert.ok(code && code.startsWith("JB-"));

  const ignored = routeInbound(store, {
    key: { remoteJid: "85255556666@s.whatsapp.net", fromMe: false },
    message: { conversation: "hello bot" },
  });
  assert.equal(ignored.action, "ignore");
  assert.equal(ignored.reason, "allowlist-empty");

  const paired = routeInbound(store, {
    key: { remoteJid: "85255556666@s.whatsapp.net", fromMe: false },
    message: { conversation: "  " + code.toLowerCase() + "  " },
  });
  assert.equal(paired.action, "pair");
  assert.equal(paired.phone, "85255556666");
  assert.equal(store.isAllowed("85255556666"), true);
  assert.equal(store.get().pairingCode, null);
  rmSync(dir, { recursive: true, force: true });
});

await test("allowed number routes to chat; unknown is ignored", () => {
  const { dir, store } = tmpStore();
  store.addAllowed("85277778888");
  const ok = routeInbound(store, {
    key: { remoteJid: "85277778888@s.whatsapp.net", fromMe: false },
    message: { extendedTextMessage: { text: "Show trial balance" } },
  });
  assert.equal(ok.action, "chat");
  assert.equal(ok.text, "Show trial balance");

  const no = routeInbound(store, {
    key: { remoteJid: "85200001111@s.whatsapp.net", fromMe: false },
    message: { conversation: "hi" },
  });
  assert.equal(no.action, "ignore");
  assert.equal(no.reason, "not-allowed");
  rmSync(dir, { recursive: true, force: true });
});

await test("extractText reads common WhatsApp payloads", () => {
  assert.equal(extractText({ message: { conversation: "A" } }), "A");
  assert.equal(extractText({ message: { imageMessage: { caption: "pic" } } }), "pic");
  assert.equal(extractText({ message: { extendedTextMessage: { text: "B" } } }), "B");
});

await test("new pairing code and remove from allowlist", () => {
  const { dir, store } = tmpStore();
  store.addAllowed("85212121212");
  assert.equal(store.get().pairingCode, null);
  const code = store.newPairingCode();
  assert.ok(code.startsWith("JB-"));
  store.removeAllowed("85212121212");
  assert.equal(store.allowlistEmpty(), true);
  assert.ok(store.get().pairingCode);
  rmSync(dir, { recursive: true, force: true });
});

await test("omb-client sendAndWait posts as owner and returns bot reply", async () => {
  const calls = [];
  const messages = [
    { role: "user", kind: "text", text: "Hello" },
    { role: "bot", kind: "text", text: "Books look fine." },
  ];
  let jobState = "running";
  const fetchImpl = async (path, init = {}) => {
    calls.push({ path, method: init.method || "GET", body: init.body, headers: init.headers });
    if (path.startsWith("/api/bots?") || path === "/api/bots?messages=0") {
      return { status: 200, body: { bots: [{ id: "bot1", name: "Accountant", threadId: "t-main", tasks: [{ threadId: "t-wa" }] }] } };
    }
    if (path === "/api/threads/t-wa/messages?limit=1") return { status: 200, body: { messages: [] } };
    if (path === "/api/bots/bot1/messages" && init.method === "POST") {
      const body = JSON.parse(init.body);
      assert.equal(body.threadId, "t-wa");
      assert.equal(body.text, "Hello");
      assert.ok(body.sendId);
      assert.equal(init.headers.host, "127.0.0.1:8799");
      jobState = "completed";
      return { status: 202, body: { ok: true, at: 1000, message: { id: "m1" } } };
    }
    if (path.startsWith("/api/threads/t-wa/job")) {
      return { status: 200, body: { state: jobState, version: "v1", since: 1000 } };
    }
    if (path.startsWith("/api/threads/t-wa/messages")) {
      return { status: 200, body: { messages } };
    }
    return { status: 404, body: { error: "no " + path } };
  };

  const { dir, store } = tmpStore();
  store.setBotAndThread("bot1", "t-wa");
  const omb = createOmbClient({ fetchImpl, hostHeader: "127.0.0.1:8799" });
  const result = await omb.sendAndWait(store, "Hello", { overallTimeoutMs: 5000, workingPingMs: 60_000 });
  assert.equal(result.status, "replied");
  assert.equal(result.text, "Books look fine.");
  assert.ok(calls.some((c) => c.path === "/api/bots/bot1/messages"));
  rmSync(dir, { recursive: true, force: true });
});

await test("omb-client reports needs-you when an approval card is open", async () => {
  const fetchImpl = async (path, init = {}) => {
    if (path.startsWith("/api/bots?")) {
      return { status: 200, body: { bots: [{ id: "bot1", threadId: "t1", tasks: [{ threadId: "t1" }] }] } };
    }
    if (path.includes("/messages") && init.method === "POST") {
      return { status: 202, body: { at: 1 } };
    }
    if (path.includes("/job")) {
      return { status: 200, body: { state: "needs-input", version: "v2", since: 1 } };
    }
    if (path.includes("/messages")) {
      return {
        status: 200,
        body: {
          messages: [
            { role: "user", kind: "text", text: "Post entry 1" },
            { role: "bot", kind: "card", card: { requestId: "r1", title: "Approve?" } },
          ],
        },
      };
    }
    return { status: 404, body: {} };
  };
  const { dir, store } = tmpStore();
  store.setBotAndThread("bot1", "t1");
  const omb = createOmbClient({ fetchImpl });
  const result = await omb.sendAndWait(store, "Post entry 1", { overallTimeoutMs: 3000, workingPingMs: 60_000 });
  assert.equal(result.status, "needs-you");
  assert.match(result.text, /approval/i);
  rmSync(dir, { recursive: true, force: true });
});

await test("bridge routes allowed chat through fake WA + fake OMB", async () => {
  const sent = [];
  const { dir, store } = tmpStore();
  store.addAllowed("85233334444");
  store.setBotAndThread("bot1", "t-wa");

  const omb = createOmbClient({
    fetchImpl: async (path, init = {}) => {
      if (path.startsWith("/api/bots?")) {
        return { status: 200, body: { bots: [{ id: "bot1", threadId: "t-wa", tasks: [{ threadId: "t-wa" }] }] } };
      }
      if (path.includes("/messages") && init.method === "POST") return { status: 202, body: { at: 5 } };
      if (path.includes("/job")) return { status: 200, body: { state: "completed", version: "1", since: 5 } };
      if (path.includes("/messages")) {
        return { status: 200, body: { messages: [{ role: "bot", kind: "text", text: "Done." }] } };
      }
      return { status: 200, body: {} };
    },
  });

  let openFn = null;
  const fakeSock = {
    user: { id: "85200009999:1@s.whatsapp.net" },
    ev: {
      on(ev, fn) {
        if (ev === "connection.update") openFn = fn;
      },
      off() {},
    },
    async sendMessage(jid, content) {
      sent.push({ jid, text: content.text });
    },
    end() {},
  };

  let resolveConnected;
  const connectedGate = new Promise((r) => { resolveConnected = r; });

  const bridge = createBridge({
    store,
    omb,
    sessionDir: join(dir, "session"),
    connectFactory: async () => {
      resolveConnected();
      return {
        sock: fakeSock,
        saveCreds: async () => {},
        DisconnectReason: { loggedOut: 401 },
      };
    },
  });
  bridge.start();
  await connectedGate;
  await sleep(30);
  assert.ok(openFn, "connection.update listener registered");
  await openFn({ connection: "open" });
  await sleep(20);
  assert.equal(bridge.getState().status, "linked");
  assert.equal(store.get().linkedNumber, "85200009999");

  await bridge.handleTestMessage({
    key: { remoteJid: "85233334444@s.whatsapp.net", fromMe: false },
    message: { conversation: "Trial balance please" },
  });
  assert.ok(sent.some((s) => s.text === "Done."));
  bridge.stop();
  await openFn({ connection: "close", lastDisconnect: { error: { output: { statusCode: 401 } } } });
  await sleep(50);
  rmSync(dir, { recursive: true, force: true });
});

await test("control API status, pairing, and allowlist remove", async () => {
  const { dir, store } = tmpStore();
  const omb = createOmbClient({
    fetchImpl: async () => ({ status: 200, body: { bots: [] } }),
  });
  const bridge = createBridge({
    store,
    omb,
    sessionDir: join(dir, "session"),
    connectFactory: async () => {
      // Never connects — stays starting; fine for control API.
      await sleep(60_000);
      return { sock: { ev: { on() {}, off() {} }, end() {} }, saveCreds: async () => {}, DisconnectReason: {} };
    },
  });
  // Don't start connect loop for long — just use getState
  const server = await startControlServer({ bridge, store, port: 0, bind: "127.0.0.1" });
  const port = server.address().port;

  const get = (path, method = "GET", body) => new Promise((resolve, reject) => {
    const r = http.request({ hostname: "127.0.0.1", port, path, method, headers: body ? { "content-type": "application/json" } : {} }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve({ status: res.statusCode, body: JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}") }));
    });
    r.on("error", reject);
    if (body) r.write(JSON.stringify(body));
    r.end();
  });

  const st = await get("/status");
  assert.equal(st.status, 200);
  assert.ok(st.body.pairingCode);

  store.addAllowed("85288887777");
  const removed = await get("/allowlist/remove", "POST", { phone: "85288887777" });
  assert.equal(removed.body.ok, true);
  assert.equal(store.isAllowed("85288887777"), false);

  const neu = await get("/pairing/new", "POST", {});
  assert.equal(neu.body.ok, true);
  assert.ok(neu.body.pairingCode.startsWith("JB-"));

  server.close();
  rmSync(dir, { recursive: true, force: true });
});

await test("whatsapp admin page HTML includes QR and pairing code", async () => {
  const { whatsappPage } = await import("../auth/pages.js");
  const html = whatsappPage({
    user: { id: 1, username: "admin", role: "admin" },
    state: {
      status: "waiting-qr",
      qrDataUrl: "data:image/png;base64,AAA",
      pairingCode: "JB-TEST01",
      allowlist: [],
      linkedNumberDisplay: null,
    },
  });
  assert.match(html, /JB-TEST01/);
  assert.match(html, /data:image\/png;base64,AAA/);
  assert.match(html, /Linked devices/i);
  assert.match(html, /meta http-equiv="refresh"/);
});

const failed = results.filter((r) => !r.ok);
console.log("\n" + results.length + " tests, " + (results.length - failed.length) + " passed, " + failed.length + " failed");
if (failed.length) process.exit(1);

// LID direct chats: WhatsApp may address a person as <id>@lid and include the phone in senderPn.
{
  const { routeInbound } = await import("./router.js");
  const { openWhatsappStore } = await import("./store.js");
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jb-wa-lid-"));
  const store = openWhatsappStore(dir);
  const code = store.get().pairingCode;
  const pairMsg = {
    key: { remoteJid: "111222333@lid", fromMe: false, id: "lid-1", senderPn: "85255550123@s.whatsapp.net" },
    message: { conversation: code },
  };
  const paired = routeInbound(store, pairMsg);
  const chatMsg = {
    key: { remoteJid: "111222333@lid", fromMe: false, id: "lid-2", senderPn: "85255550123@s.whatsapp.net" },
    message: { ephemeralMessage: { message: { conversation: "Show the trial balance" } } },
  };
  const chat = routeInbound(store, chatMsg);
  const stranger = routeInbound(store, {
    key: { remoteJid: "999888777@lid", fromMe: false, id: "lid-3" },
    message: { conversation: "hello" },
  });
  if (paired.action !== "pair") throw new Error("lid pairing failed: " + JSON.stringify(paired));
  if (chat.action !== "chat" || chat.text !== "Show the trial balance") throw new Error("lid chat failed: " + JSON.stringify(chat));
  if (stranger.action !== "ignore") throw new Error("stranger lid should be ignored: " + JSON.stringify(stranger));
  console.log("  ok  LID chats pair and route using the phone number WhatsApp includes");
}
