// Forward HTTP and WebSocket to OpenMausBot or the Books service.
// For OpenMausBot: make the request look like a local non-browser client so it grants owner trust.
import http from "node:http";
import https from "node:https";
import { URL } from "node:url";

/** Headers that make OpenMausBot treat a request as proxied / remote. */
export const PROXY_HEADERS = [
  "x-forwarded-for", "x-forwarded-proto", "x-forwarded-host", "x-forwarded-port", "x-forwarded-prefix",
  "forwarded", "x-real-ip", "cf-connecting-ip", "true-client-ip", "x-client-ip",
];

/** Browser markers that block loopback owner trust in OpenMausBot. */
export const BROWSER_MARKERS = [
  "sec-fetch-site", "sec-fetch-dest", "sec-fetch-mode", "sec-fetch-user",
  "origin",
];

/**
 * Build upstream headers for OpenMausBot over TCP.
 * - Host set to loopback target
 * - strip proxy / browser / Authorization headers
 * - drop omb_session_* cookies so an old pairing cookie cannot override owner trust
 */
export function rewriteHeadersForOmb(incomingHeaders, ombHostHeader) {
  const out = {};
  for (const [rawName, value] of Object.entries(incomingHeaders)) {
    if (value === undefined) continue;
    const name = rawName.toLowerCase();
    if (name === "host") continue;
    if (name.startsWith("x-journalbot-")) continue;
    if (name === "authorization") continue;
    if (PROXY_HEADERS.includes(name)) continue;
    if (BROWSER_MARKERS.includes(name)) continue;
    if (name === "connection") continue;
    if (name === "keep-alive") continue;
    if (name === "proxy-connection") continue;
    if (name === "transfer-encoding") continue;
    if (name === "cookie") {
      const filtered = filterCookies(String(Array.isArray(value) ? value.join("; ") : value));
      if (filtered) out.cookie = filtered;
      continue;
    }
    out[name] = value;
  }
  out.host = ombHostHeader;
  return out;
}

export function filterCookies(cookieHeader) {
  return cookieHeader.split(";").map((p) => p.trim()).filter((p) => {
    if (!p) return false;
    const name = p.split("=")[0].trim().toLowerCase();
    if (name.startsWith("omb_session_")) return false;
    if (name === "journalbot_session") return false;
    return true;
  }).join("; ");
}

/** Headers when proxying to the Books service (auth already checked by the gateway). */
export function rewriteHeadersForBooks(incomingHeaders, booksHostHeader) {
  const out = {};
  for (const [rawName, value] of Object.entries(incomingHeaders)) {
    if (value === undefined) continue;
    const name = rawName.toLowerCase();
    if (name === "host") continue;
    if (name.startsWith("x-journalbot-")) continue;
    if (PROXY_HEADERS.includes(name)) continue;
    if (name === "connection") continue;
    if (name === "keep-alive") continue;
    if (name === "transfer-encoding") continue;
    if (name === "cookie") {
      const filtered = filterCookies(String(Array.isArray(value) ? value.join("; ") : value));
      if (filtered) out.cookie = filtered;
      continue;
    }
    out[name] = value;
  }
  out.host = booksHostHeader;
  return out;
}

function parseTarget(target) {
  const url = target.includes("://") ? new URL(target) : new URL("http://" + target);
  return {
    protocol: url.protocol === "https:" ? "https" : "http",
    hostname: url.hostname || "127.0.0.1",
    port: Number(url.port) || (url.protocol === "https:" ? 443 : 80),
  };
}

/**
 * Proxy a normal HTTP request (including SSE / streaming bodies).
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 */
export function proxyHttp(req, res, { target, headers, pathAndQuery, allowSameOriginFrame = false }) {
  const t = parseTarget(target);
  const lib = t.protocol === "https" ? https : http;
  const upstream = lib.request(
    {
      hostname: t.hostname,
      port: t.port,
      path: pathAndQuery,
      method: req.method,
      headers,
    },
    (up) => {
      const outHeaders = { ...up.headers };
      if (allowSameOriginFrame) {
        outHeaders['x-frame-options'] = 'SAMEORIGIN';
        const policy = outHeaders['content-security-policy'];
        if (policy) {
          const directives = String(policy).split(';').map((part) => part.trim()).filter(Boolean).filter((part) => !/^frame-ancestors(?:\s|$)/i.test(part));
          directives.push("frame-ancestors 'self'");
          outHeaders['content-security-policy'] = directives.join('; ');
        }
      }
      // Hop-by-hop
      delete outHeaders["transfer-encoding"];
      delete outHeaders["connection"];
      res.writeHead(up.statusCode || 502, outHeaders);
      up.pipe(res);
    },
  );
  upstream.on("error", (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
      res.end("JournalBot could not reach the app (" + err.message + ").");
    } else {
      res.destroy(err);
    }
  });
  req.pipe(upstream);
}

/**
 * Proxy a WebSocket upgrade.
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:stream').Duplex} socket
 * @param {Buffer} head
 */
export function proxyUpgrade(req, socket, head, { target, headers, pathAndQuery }) {
  const t = parseTarget(target);
  const lib = t.protocol === "https" ? https : http;
  const upstreamReq = lib.request({
    hostname: t.hostname,
    port: t.port,
    path: pathAndQuery,
    method: req.method,
    headers: {
      ...headers,
      connection: "Upgrade",
      upgrade: String(req.headers.upgrade || "websocket"),
    },
  });
  upstreamReq.on("upgrade", (upRes, upSocket, upHead) => {
    const lines = ["HTTP/1.1 101 Switching Protocols"];
    for (const [name, value] of Object.entries(upRes.headers)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) for (const v of value) lines.push(name + ": " + v);
      else lines.push(name + ": " + value);
    }
    lines.push("", "");
    socket.write(lines.join("\r\n"));
    if (upHead && upHead.length) socket.write(upHead);
    if (head && head.length) upSocket.write(head);
    upSocket.pipe(socket);
    socket.pipe(upSocket);
    upSocket.on("error", () => socket.destroy());
    socket.on("error", () => upSocket.destroy());
  });
  upstreamReq.on("error", () => {
    try { socket.write("HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n"); } catch { /* ignore */ }
    socket.destroy();
  });
  // Some servers answer a failed upgrade as a normal response.
  upstreamReq.on("response", (upRes) => {
    const lines = ["HTTP/1.1 " + upRes.statusCode + " " + (upRes.statusMessage || "")];
    for (const [name, value] of Object.entries(upRes.headers)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) for (const v of value) lines.push(name + ": " + v);
      else lines.push(name + ": " + value);
    }
    lines.push("", "");
    socket.write(lines.join("\r\n"));
    upRes.pipe(socket);
  });
  upstreamReq.end();
}
