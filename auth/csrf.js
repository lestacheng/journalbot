/** Check browser writes against the external origin presented by the trusted proxy. */
export function isSameOriginSafe(req) {
  const secFetch = String(req.headers["sec-fetch-site"] || "").toLowerCase();
  if (secFetch === "cross-site") return false;

  const originHeader = String(req.headers["origin"] || "").trim();
  if (!originHeader) return true;
  if (originHeader === "null") return false;

  const forwardedHost = String(req.headers["x-forwarded-host"] || "").split(",")[0].trim();
  const expectedHost = forwardedHost || String(req.headers["host"] || "").split(",")[0].trim();
  if (!expectedHost) return true;

  try {
    const origin = new URL(originHeader);
    const expected = new URL(`${origin.protocol}//${expectedHost}`);
    return origin.origin.toLowerCase() === expected.origin.toLowerCase();
  } catch {
    return false;
  }
}
