// Local-only HTTP API for the WhatsApp admin page (auth gateway calls this).
import http from "node:http";
import { formatPhoneDisplay } from "./store.js";

export function startControlServer({
  bridge,
  store,
  port = Number(process.env.JOURNALBOT_WHATSAPP_CONTROL_PORT || 8821),
  bind = process.env.JOURNALBOT_WHATSAPP_CONTROL_BIND || "127.0.0.1",
}) {
  async function readBody(req, limit = 100_000) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > limit) throw new Error("Body too large");
      chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString("utf8");
  }

  function send(res, status, obj) {
    const buf = Buffer.from(JSON.stringify(obj));
    res.writeHead(status, {
      "content-type": "application/json; charset=utf-8",
      "content-length": buf.length,
      "cache-control": "no-store",
    });
    res.end(buf);
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", "http://localhost");
      const path = url.pathname;

      if (path === "/health" && req.method === "GET") {
        return send(res, 200, { ok: true, service: "journalbot-whatsapp" });
      }

      if (path === "/status" && req.method === "GET") {
        return send(res, 200, { ...bridge.getState(), greeting: store.get().greeting, persona:store.get().persona, accessConfigured:store.get().accessConfigured, adminAccessConfigured:store.get().adminAccessConfigured, roleMenu:store.get().roleMenu });
      }
      if ((path === '/role-menu' || path === '/admin-password') && req.method === 'POST') {
        try { const body=JSON.parse(await readBody(req)); if (path === '/role-menu') store.setRoleMenu(body); else store.setAdminPassword(body.password); return send(res,200,{ok:true}); }
        catch(e) { return send(res,400,{error:e.message}); }
      }
      if (path === '/profile' && req.method === 'POST') {
        try { const body = JSON.parse(await readBody(req)); store.setPersona(body.persona); return send(res,200,{ok:true}); }
        catch(e) { return send(res,400,{error:e.message}); }
      }
      if (path === '/access-password' && req.method === 'POST') {
        try { const body = JSON.parse(await readBody(req)); store.setAccessPassword(body.password); return send(res,200,{ok:true}); }
        catch(e) { return send(res,400,{error:e.message}); }
      }
      if (path === "/greeting" && req.method === "POST") {
        let body; try { body = JSON.parse(await readBody(req)); } catch { return send(res, 400, {error:'Invalid settings'}); }
        try { return send(res, 200, { greeting: store.setGreeting(body) }); }
        catch (e) { return send(res, 400, { error: e.message }); }
      }

      if (path === "/pairing/new" && req.method === "POST") {
        const code = store.newPairingCode();
        return send(res, 200, { ok: true, pairingCode: code, state: bridge.getState() });
      }

      if (path === "/allowlist/remove" && req.method === "POST") {
        const raw = await readBody(req);
        let body = {};
        try { body = JSON.parse(raw || "{}"); } catch { body = {}; }
        // Also accept form: phone=...
        if (!body.phone && raw.includes("=")) {
          body.phone = new URLSearchParams(raw).get("phone");
        }
        const removed = store.removeAllowed(body.phone || "");
        return send(res, 200, {
          ok: true,
          removed,
          display: formatPhoneDisplay(removed),
          state: bridge.getState(),
        });
      }

      send(res, 404, { error: "not found" });
    } catch (e) {
      console.error("JournalBot WhatsApp control error:", e?.message || e);
      if (!res.headersSent) send(res, 500, { error: "Something went wrong." });
    }
  });

  return new Promise((resolve) => {
    server.listen(port, bind, () => {
      console.log("JournalBot WhatsApp control on http://" + bind + ":" + port);
      resolve(server);
    });
  });
}
