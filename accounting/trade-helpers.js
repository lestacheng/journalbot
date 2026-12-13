// Pure helpers and server-side GST/VAT tax calculation for Trade (invoices, bills, ageing).
import { AccountingError, toCents } from "./ledger.js";

export const fail = (msg) => { throw new AccountingError(msg); };
export const KINDS = {
  invoice: { label: "Invoice", party: "Customer", prefix: "INV-", control: "1100", controlName: "Accounts receivable", lineType: "income", contactTypes: ["customer", "both"] },
  bill: { label: "Bill", party: "Supplier", prefix: "BILL-", control: "2000", controlName: "Accounts payable", lineType: "expense", contactTypes: ["supplier", "both"] },
};
export const CONTACT_TYPES = ["customer", "supplier", "both"];
export const AGEING_BUCKETS = [
  ["not_yet_due", "Not yet due"], ["days_1_30", "1-30 days"], ["days_31_60", "31-60 days"],
  ["days_61_90", "61-90 days"], ["over_90", "Over 90 days"],
];
export const an = (word) => (/^[aeiou]/i.test(word) ? "an" : "a");
export const dayNumber = (d) => Math.round(Date.parse(d + "T00:00:00Z") / 86400000);
// Local calendar date (the container runs in the user's time zone), not UTC.
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export function positiveCents(amount, what = "amount") {
  const c = toCents(amount);
  if (c <= 0) fail(`The ${what} must be more than zero`);
  return c;
}

/**
 * Server-side GST/VAT/Sales tax calculation for a single line.
 * Supports exclusive, inclusive, compound components, and non-recoverable input tax.
 */
export async function computeLineTax(db, clientId, { amountCents, taxRateId = null, taxMode = "none", explicitTaxCents = null } = {}) {
  let taxBasis = "none";
  const os = await db.get("SELECT tax_basis FROM org_settings WHERE client_id=?", clientId);
  if (os && os.tax_basis) taxBasis = String(os.tax_basis).toLowerCase();
  if (taxMode === "none") {
    return { netCents: amountCents, taxCents: 0, recoverableTaxCents: 0, nonRecoverableTaxCents: 0 };
  }
  if (taxBasis === "none" && !taxRateId && explicitTaxCents == null) {
    return { netCents: amountCents, taxCents: 0, recoverableTaxCents: 0, nonRecoverableTaxCents: 0 };
  }
  if (!taxRateId) {
    const taxCents = explicitTaxCents != null ? explicitTaxCents : 0;
    return { netCents: amountCents, taxCents, recoverableTaxCents: taxCents, nonRecoverableTaxCents: 0 };
  }
  const rateRow = await db.get("SELECT * FROM tax_rates WHERE id=? AND client_id=?", Number(taxRateId), clientId);
  if (!rateRow) fail(`Tax rate #${taxRateId} not found`);
  const comps = await db.all("SELECT * FROM tax_components WHERE tax_rate_id=? ORDER BY sort_order, id", rateRow.id);
  let effRate = 0;
  let nonRecovEff = 0;
  if (comps.length) {
    for (const comp of comps) {
      const r = Number(comp.rate) || 0;
      const contrib = Number(comp.is_compound) ? r * (1 + effRate / 100) : r;
      effRate += contrib;
      if (Number(comp.non_recoverable)) nonRecovEff += contrib;
    }
  } else {
    effRate = Number(rateRow.rate) || 0;
  }
  let netCents = amountCents;
  let taxCents = 0;
  if (taxMode === "inclusive" && effRate > 0) {
    netCents = Math.round(amountCents / (1 + effRate / 100));
    taxCents = amountCents - netCents;
  } else {
    netCents = amountCents;
    taxCents = explicitTaxCents != null ? explicitTaxCents : Math.round(amountCents * effRate / 100);
  }
  const nonRecovRatio = effRate > 0 ? Math.min(1, Math.max(0, nonRecovEff / effRate)) : 0;
  const nonRecoverableTaxCents = Math.round(taxCents * nonRecovRatio);
  const recoverableTaxCents = taxCents - nonRecoverableTaxCents;
  return { netCents, taxCents, recoverableTaxCents, nonRecoverableTaxCents };
}

