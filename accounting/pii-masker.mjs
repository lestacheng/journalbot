// Compliance Red Line #2: Automatic PII Masking for HKID numbers and full bank account numbers.
// Keeps enough trailing digits for CPA reconciliation traceability while preventing full PII leakage.

export function maskPii(text) {
  if (text === null || text === undefined) return "";
  let s = String(text);

  // 1. Hong Kong ID Card: e.g. A123456(7), AB123456(A), A1234567
  s = s.replace(/\b([A-Z]{1,2})(\d{2})\d{4}\s*\(([0-9A])\)/g, "$1$2****(*)");
  s = s.replace(/\b([A-Z]{1,2})(\d{2})\d{4}([0-9A])\b(?=[\s,;.)]|$)/g, "$1$2*****");

  // 2. HK Hyphenated Bank Account Numbers: e.g. 123-456789-001 or 004-123456-838
  s = s.replace(/\b\d{3}-\d{6}-(\d{3})\b/g, "***-******-$1");
  s = s.replace(/\b\d{3}-\d{3}-(\d{3,4})\b/g, "***-***-$1");

  // 3. Long raw bank/card/reference account numbers (12 to 19 continuous digits) -> mask all but last 4
  s = s.replace(/\b(\d{8,15})(\d{4})\b/g, (_, prefix, last4) => `${"*".repeat(Math.min(8, prefix.length))}${last4}`);

  return s;
}
