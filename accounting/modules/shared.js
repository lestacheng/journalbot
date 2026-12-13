// Shared helpers for JournalBot accounting domain modules.
import { AccountingError, checkDate, fromCents, money, toCents } from "../ledger.js";
import { today, computeLineTax } from "../trade.js";

export { AccountingError, checkDate, fromCents, money, toCents, today, computeLineTax };
export const fail = (msg) => { throw new AccountingError(msg); };

export async function clientRow(db, clientRef) {
  const c = await db.get(
    "SELECT id, name, currency FROM clients WHERE id=? OR lower(name)=lower(?)",
    Number(clientRef) || -1,
    String(clientRef || "").trim()
  );
  if (!c) fail("Client not found");
  return c;
}

export async function nextPrefixed(db, table, clientId, prefix, col = "number") {
  let max = 0;
  const rows = await db.all("SELECT " + col + " AS n FROM " + table + " WHERE client_id=?", clientId);
  const re = new RegExp("^" + prefix.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&") + "(\\d+)$", "i");
  for (const r of rows) {
    const m = String(r.n || "").match(re);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return prefix + String(max + 1).padStart(4, "0");
}
