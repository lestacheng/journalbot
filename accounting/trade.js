// Sales invoices, supplier bills, contacts, and receivables / payables ageing.
//
// Rules (same spirit as journal entries):
// - An invoice or bill starts as a DRAFT. Issuing it is the "post" step: it creates and posts the journal entry
//   (invoice: debit Accounts receivable, credit income; bill: debit expense, credit Accounts payable).
// - Payments post their own journal entry (customer payment: debit Bank, credit AR; supplier payment: debit AP, credit Bank).
// - Issued documents are never deleted. Voiding reverses their journal entries (and the journal entries of their payments).
// - Ageing uses issued documents only, minus payments dated on or before the "as of" date.
import { AccountingError, checkDate, fromCents, money, toCents } from "./ledger.js";
import { isPaymentAccount } from "./accounting_upgrade.js";

const fail = (msg) => { throw new AccountingError(msg); };

export const KINDS = {
  invoice: { label: "Invoice", party: "Customer", prefix: "INV-", control: "1100", controlName: "Accounts receivable", lineType: "income", contactTypes: ["customer", "both"] },
  bill: { label: "Bill", party: "Supplier", prefix: "BILL-", control: "2000", controlName: "Accounts payable", lineType: "expense", contactTypes: ["supplier", "both"] },
};
const CONTACT_TYPES = ["customer", "supplier", "both"];
export const AGEING_BUCKETS = [
  ["not_yet_due", "Not yet due"], ["days_1_30", "1-30 days"], ["days_31_60", "31-60 days"],
  ["days_61_90", "61-90 days"], ["over_90", "Over 90 days"],
];
const an = (word) => (/^[aeiou]/i.test(word) ? "an" : "a");
const dayNumber = (d) => Math.round(Date.parse(d + "T00:00:00Z") / 86400000);
// Local calendar date (the container runs in the user's time zone), not UTC.
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

function positiveCents(amount, what = "amount") {
  const c = toCents(amount);
  if (c <= 0) fail(`The ${what} must be more than zero`);
  return c;
}

/**
 * Server-side GST/VAT/Sales tax calculation for a single line.
 * Supports exclusive, inclusive, compound components, and non-recoverable input tax.
 */
export function computeLineTax(db, clientId, { amountCents, taxRateId = null, taxMode = "none", explicitTaxCents = null } = {}) {
  let taxBasis = "none";
  try {
    const os = db.prepare("SELECT tax_basis FROM org_settings WHERE client_id=?").get(clientId);
    if (os && os.tax_basis) taxBasis = String(os.tax_basis).toLowerCase();
  } catch {}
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
  const rateRow = db.prepare("SELECT * FROM tax_rates WHERE id=? AND client_id=?").get(Number(taxRateId), clientId);
  if (!rateRow) fail(`Tax rate #${taxRateId} not found`);
  const comps = db.prepare("SELECT * FROM tax_components WHERE tax_rate_id=? ORDER BY sort_order, id").all(rateRow.id);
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

export class Trade {
  /** ledger: the existing Ledger (journal entries, accounts, clients). */
  constructor(ledger) { this.ledger = ledger; this.db = ledger.db; }

  // ---------- contacts ----------
  #contactColumns() {
    return "id, name, type, account_number, email, phone, mobile, fax, website, business_reg_number, notes, primary_first, primary_last, primary_email, billing_attention, billing_street, billing_city, billing_state, billing_postal, billing_country, delivery_attention, delivery_street, delivery_city, delivery_state, delivery_postal, delivery_country, bank_account_name, bank_account_number, bank_details, tax_id, currency, default_sales_account, sales_due_days, sales_amounts_are, sales_tax, discount_pct, credit_limit, block_on_credit_limit, default_purchase_account, purchase_due_days, purchase_amounts_are, purchase_tax, created_at";
  }
  #formatContact(row, extras = {}) {
    if (!row) return null;
    const primary = [row.primary_first, row.primary_last].filter(Boolean).join(" ").trim();
    return {
      id: row.id, name: row.name, type: row.type,
      account_number: row.account_number || "", email: row.email || "", phone: row.phone || "",
      mobile: row.mobile || "", fax: row.fax || "", website: row.website || "",
      business_reg_number: row.business_reg_number || "", notes: row.notes || "",
      primary_person: primary || undefined,
      primary_first: row.primary_first || "", primary_last: row.primary_last || "", primary_email: row.primary_email || "",
      billing_address: { attention: row.billing_attention || "", street: row.billing_street || "", city: row.billing_city || "", state: row.billing_state || "", postal: row.billing_postal || "", country: row.billing_country || "" },
      delivery_address: { attention: row.delivery_attention || "", street: row.delivery_street || "", city: row.delivery_city || "", state: row.delivery_state || "", postal: row.delivery_postal || "", country: row.delivery_country || "" },
      bank_account_name: row.bank_account_name || "", bank_account_number: row.bank_account_number || "", bank_details: row.bank_details || "",
      tax_id: row.tax_id || "", currency: row.currency || "",
      sales_defaults: { account: row.default_sales_account || "", due_days: row.sales_due_days ?? null, amounts_are: row.sales_amounts_are || "", tax: row.sales_tax || "", discount_pct: Number(row.discount_pct || 0), credit_limit: row.credit_limit == null ? null : Number(row.credit_limit), block_on_credit_limit: !!Number(row.block_on_credit_limit || 0) },
      purchase_defaults: { account: row.default_purchase_account || "", due_days: row.purchase_due_days ?? null, amounts_are: row.purchase_amounts_are || "", tax: row.purchase_tax || "" },
      created_at: row.created_at, ...extras,
    };
  }
  #applyContactFields(fields = {}) {
    const out = {};
    const str = (k, v) => { if (v !== undefined && v !== null) out[k] = String(v); };
    const num = (k, v) => { if (v !== undefined && v !== null && v !== "") out[k] = Number(v); };
    str("account_number", fields.account_number); str("email", fields.email); str("phone", fields.phone);
    str("mobile", fields.mobile); str("fax", fields.fax); str("website", fields.website);
    str("business_reg_number", fields.business_reg_number ?? fields.brn); str("notes", fields.notes);
    str("primary_first", fields.primary_first); str("primary_last", fields.primary_last); str("primary_email", fields.primary_email);
    const bill = fields.billing_address || {};
    str("billing_attention", fields.billing_attention ?? bill.attention); str("billing_street", fields.billing_street ?? bill.street);
    str("billing_city", fields.billing_city ?? bill.city); str("billing_state", fields.billing_state ?? bill.state);
    str("billing_postal", fields.billing_postal ?? bill.postal); str("billing_country", fields.billing_country ?? bill.country);
    const del = fields.delivery_address || {};
    str("delivery_attention", fields.delivery_attention ?? del.attention); str("delivery_street", fields.delivery_street ?? del.street);
    str("delivery_city", fields.delivery_city ?? del.city); str("delivery_state", fields.delivery_state ?? del.state);
    str("delivery_postal", fields.delivery_postal ?? del.postal); str("delivery_country", fields.delivery_country ?? del.country);
    str("bank_account_name", fields.bank_account_name); str("bank_account_number", fields.bank_account_number); str("bank_details", fields.bank_details);
    str("tax_id", fields.tax_id); str("currency", fields.currency);
    const sd = fields.sales_defaults || {};
    str("default_sales_account", fields.default_sales_account ?? sd.account);
    if ((fields.sales_due_days ?? sd.due_days) !== undefined) num("sales_due_days", fields.sales_due_days ?? sd.due_days);
    str("sales_amounts_are", fields.sales_amounts_are ?? sd.amounts_are); str("sales_tax", fields.sales_tax ?? sd.tax);
    if ((fields.discount_pct ?? sd.discount_pct) !== undefined) num("discount_pct", fields.discount_pct ?? sd.discount_pct);
    if ((fields.credit_limit ?? sd.credit_limit) !== undefined) {
      const cl = fields.credit_limit ?? sd.credit_limit;
      out.credit_limit = cl === null || cl === "" ? null : Number(cl);
    }
    if ((fields.block_on_credit_limit ?? sd.block_on_credit_limit) !== undefined) {
      out.block_on_credit_limit = (fields.block_on_credit_limit ?? sd.block_on_credit_limit) ? 1 : 0;
    }
    const pd = fields.purchase_defaults || {};
    str("default_purchase_account", fields.default_purchase_account ?? pd.account);
    if ((fields.purchase_due_days ?? pd.due_days) !== undefined) num("purchase_due_days", fields.purchase_due_days ?? pd.due_days);
    str("purchase_amounts_are", fields.purchase_amounts_are ?? pd.amounts_are); str("purchase_tax", fields.purchase_tax ?? pd.tax);
    return out;
  }
  #contactBalances(clientId, contactId, asOf) {
    const docs = this.db.prepare("SELECT d.* FROM documents d WHERE d.client_id=? AND d.contact_id=? AND d.date<=? AND d.status IN ('issued','void')").all(clientId, contactId, asOf);
    let they_owe = 0, you_owe = 0, overdue = 0;
    for (const d of docs) {
      if (d.status === 'void' && (!d.void_date || d.void_date <= asOf)) continue;
      const outstanding = Math.max(0, this.#outstanding({ ...d, status: 'issued' }, asOf).outstanding);
      if (!outstanding) continue;
      if (d.kind === "invoice") { they_owe += outstanding; if (d.due_date && asOf && d.due_date < asOf) overdue += outstanding; }
      else if (d.kind === "bill") you_owe += outstanding;
    }
    const credits = this.#unallocatedCredits(clientId, asOf, contactId);
    for (const credit of credits) {
      if (credit.kind === 'sales') they_owe -= credit.remaining;
      else you_owe -= credit.remaining;
    }
    for (const advance of this.#unallocatedAdvances(clientId,asOf,contactId)) { if (advance.kind === 'invoice') they_owe -= advance.remaining; else you_owe -= advance.remaining; }
    for (const over of this.#unallocatedOverpayments(clientId, asOf, contactId)) { if (over.kind === 'invoice') they_owe -= over.remaining; else you_owe -= over.remaining; }
    return { they_owe: fromCents(they_owe), you_owe: fromCents(you_owe), overdue: fromCents(overdue) };
  }
  #unallocatedCredits(clientId, asOf, contactId = null, kind = null) {
    return this.db.prepare(`SELECT cn.id,cn.kind,cn.number,cn.date,cn.contact_id,ct.name AS contact_name,
      COALESCE((SELECT SUM(amount + COALESCE(tax_amount,0)) FROM credit_note_lines WHERE credit_note_id=cn.id),0) -
      COALESCE((SELECT SUM(amount) FROM credit_allocations WHERE credit_note_id=cn.id AND allocation_date<=? AND (removal_date IS NULL OR removal_date>?)),0) AS remaining
      FROM credit_notes cn JOIN contacts ct ON ct.id=cn.contact_id
      WHERE cn.client_id=? AND cn.date<=? AND cn.journal_entry_id IS NOT NULL
        AND (cn.status='issued' OR (cn.status='void' AND cn.void_date>?))
        AND (? IS NULL OR cn.contact_id=?) AND (? IS NULL OR cn.kind=?)`).all(asOf,asOf,clientId,asOf,asOf,contactId,contactId,kind,kind).filter(c => c.remaining > 0);
  }
  #unallocatedOverpayments(clientId, asOf, contactId = null, kind = null) {
    return this.db.prepare(`SELECT o.id, d.kind, d.contact_id, ct.name AS contact_name, d.number,
      p.date, p.journal_entry_id, o.amount - COALESCE((SELECT SUM(a.amount) FROM overpayment_allocations a
      WHERE a.overpayment_id=o.id AND a.allocation_date<=? AND (a.removal_date IS NULL OR a.removal_date>?)),0) AS remaining
      FROM payment_overpayments o JOIN document_payments p ON p.id=o.payment_id
      JOIN documents d ON d.id=p.document_id JOIN contacts ct ON ct.id=d.contact_id
      WHERE d.client_id=? AND p.date<=? AND (? IS NULL OR d.contact_id=?) AND (? IS NULL OR d.kind=?)
      AND NOT EXISTS(SELECT 1 FROM journal_entries r WHERE r.reverses_id=p.journal_entry_id AND r.status='posted' AND r.date<=?)`)
      .all(asOf,asOf,clientId,asOf,contactId,contactId,kind,kind,asOf).filter(o=>o.remaining>0);
  }
  #unallocatedAdvances(clientId, asOf, contactId = null, kind = null) {
    return this.db.prepare(`SELECT a.*, ct.name AS contact_name, e.entry_no,
      a.amount-COALESCE((SELECT SUM(x.amount) FROM advance_allocations x WHERE x.advance_id=a.id AND x.allocation_date<=? AND (x.removal_date IS NULL OR x.removal_date>?)),0) AS remaining
      FROM standalone_advances a JOIN contacts ct ON ct.id=a.contact_id JOIN journal_entries e ON e.id=a.journal_entry_id
      WHERE a.client_id=? AND a.date<=? AND (? IS NULL OR a.contact_id=?) AND (? IS NULL OR a.kind=?)
      AND NOT EXISTS(SELECT 1 FROM journal_entries r WHERE r.reverses_id=a.journal_entry_id AND r.status='posted' AND r.date<=?)`)
      .all(asOf,asOf,clientId,asOf,contactId,contactId,kind,kind,asOf).filter(a=>a.remaining>0);
  }
  #contactActivityFlags(clientId, contactId) {
    let hasSales = !!this.db.prepare("SELECT 1 FROM documents WHERE client_id=? AND contact_id=? AND kind='invoice' LIMIT 1").get(clientId, contactId);
    let hasPurchases = !!this.db.prepare("SELECT 1 FROM documents WHERE client_id=? AND contact_id=? AND kind='bill' LIMIT 1").get(clientId, contactId);
    try { hasSales = hasSales || !!this.db.prepare("SELECT 1 FROM quotes WHERE client_id=? AND contact_id=? LIMIT 1").get(clientId, contactId); } catch (_) {}
    try { hasSales = hasSales || !!this.db.prepare("SELECT 1 FROM credit_notes WHERE client_id=? AND contact_id=? AND kind='sales' LIMIT 1").get(clientId, contactId); } catch (_) {}
    try { hasPurchases = hasPurchases || !!this.db.prepare("SELECT 1 FROM purchase_orders WHERE client_id=? AND contact_id=? LIMIT 1").get(clientId, contactId); } catch (_) {}
    try { hasPurchases = hasPurchases || !!this.db.prepare("SELECT 1 FROM credit_notes WHERE client_id=? AND contact_id=? AND kind='purchase' LIMIT 1").get(clientId, contactId); } catch (_) {}
    return { has_sales_activity: hasSales, has_purchase_activity: hasPurchases };
  }
  addContact(clientRef, name, type = "customer", fields = {}) {
    const c = this.ledger.getClient(clientRef);
    name = String(name || "").trim();
    type = String(type || "customer").trim().toLowerCase();
    if (!name) fail("The contact needs a name");
    if (!CONTACT_TYPES.includes(type)) fail("Contact type must be one of: " + CONTACT_TYPES.join(", "));
    const existing = this.db.prepare("SELECT * FROM contacts WHERE client_id=? AND lower(name)=lower(?)").get(c.id, name);
    if (existing) {
      if (existing.type === type || existing.type === "both") fail(existing.name + " is already " + an(existing.type) + " " + existing.type + " of " + c.name);
      this.db.prepare("UPDATE contacts SET type='both' WHERE id=?").run(existing.id);
      const extra = this.#applyContactFields(fields);
      const keys = Object.keys(extra);
      if (keys.length) this.db.prepare("UPDATE contacts SET " + keys.map((k) => k + "=?").join(", ") + " WHERE id=?").run(...keys.map((k) => extra[k]), existing.id);
      return this.#formatContact(this.db.prepare("SELECT " + this.#contactColumns() + " FROM contacts WHERE id=?").get(existing.id), { note: name + " was already " + an(existing.type) + " " + existing.type + "; it is now both a customer and a supplier." });
    }
    const extra = this.#applyContactFields(fields);
    const cols = ["client_id", "name", "type", ...Object.keys(extra)];
    const vals = [c.id, name, type, ...Object.keys(extra).map((k) => extra[k])];
    const { lastInsertRowid } = this.db.prepare("INSERT INTO contacts (" + cols.join(", ") + ") VALUES (" + cols.map(() => "?").join(",") + ")").run(...vals);
    return this.#formatContact(this.db.prepare("SELECT " + this.#contactColumns() + " FROM contacts WHERE id=?").get(Number(lastInsertRowid)));
  }
  listContacts(clientRef, opts = {}) {
    const { type, include_archived = false, role, as_of, balances = true } = opts;
    const c = this.ledger.getClient(clientRef);
    const asOf = as_of || new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
    let rows;
    try { rows = this.db.prepare("SELECT " + this.#contactColumns() + " FROM contacts WHERE client_id=? ORDER BY name").all(c.id); }
    catch (_) { rows = this.db.prepare("SELECT id, name, type, created_at FROM contacts WHERE client_id=? ORDER BY name").all(c.id); }
    let archivedIds = new Set();
    try { archivedIds = new Set(this.db.prepare("SELECT contact_id FROM contact_archive a JOIN contacts ct ON ct.id=a.contact_id WHERE ct.client_id=?").all(c.id).map((r) => r.contact_id)); } catch (_) {}
    let typeFilter = type;
    if (role === "archived") rows = rows.filter((r) => archivedIds.has(r.id));
    else if (!include_archived) rows = rows.filter((r) => !archivedIds.has(r.id));
    if (typeFilter) {
      typeFilter = String(typeFilter).toLowerCase();
      rows = rows.filter((r) => r.type === typeFilter || r.type === "both");
    }
    if (role === "customer" || role === "customers") rows = rows.filter((r) => r.type === "customer" || r.type === "both" || this.#contactActivityFlags(c.id, r.id).has_sales_activity);
    else if (role === "supplier" || role === "suppliers") rows = rows.filter((r) => r.type === "supplier" || r.type === "both" || this.#contactActivityFlags(c.id, r.id).has_purchase_activity);
    return rows.map((r) => {
      const flags = this.#contactActivityFlags(c.id, r.id);
      const bal = balances ? this.#contactBalances(c.id, r.id, asOf) : { they_owe: 0, you_owe: 0, overdue: 0 };
      return this.#formatContact(r, {
        archived: archivedIds.has(r.id), ...flags, ...bal,
        roles: [(r.type === "customer" || r.type === "both" || flags.has_sales_activity) ? "customer" : null, (r.type === "supplier" || r.type === "both" || flags.has_purchase_activity) ? "supplier" : null].filter(Boolean),
      });
    });
  }
  updateContact(clientRef, id, fields = {}) {
    const c = this.ledger.getClient(clientRef);
    const contact = this.db.prepare("SELECT * FROM contacts WHERE client_id=? AND id=?").get(c.id, Number(id));
    if (!contact) fail("Contact not found");
    if (typeof fields === "string") fields = { name: fields };
    const patch = this.#applyContactFields(fields);
    if (fields.name !== undefined) {
      const name = String(fields.name || "").trim();
      if (!name) fail("The contact needs a name");
      if (this.db.prepare("SELECT id FROM contacts WHERE client_id=? AND lower(name)=lower(?) AND id<>?").get(c.id, name, contact.id)) fail("A contact with this name already exists");
      patch.name = name;
    }
    if (fields.type !== undefined) {
      const t = String(fields.type || "").trim().toLowerCase();
      if (!CONTACT_TYPES.includes(t)) fail("Contact type must be one of: " + CONTACT_TYPES.join(", "));
      patch.type = t;
    }
    const keys = Object.keys(patch);
    if (!keys.length) {
      try { return this.#formatContact(this.db.prepare("SELECT " + this.#contactColumns() + " FROM contacts WHERE id=?").get(contact.id)); }
      catch (_) { return { id: contact.id, name: contact.name, type: contact.type }; }
    }
    this.db.prepare("UPDATE contacts SET " + keys.map((k) => k + "=?").join(", ") + " WHERE id=?").run(...keys.map((k) => patch[k]), contact.id);
    try { return this.#formatContact(this.db.prepare("SELECT " + this.#contactColumns() + " FROM contacts WHERE id=?").get(contact.id)); }
    catch (_) { return { id: contact.id, name: patch.name || contact.name, type: patch.type || contact.type }; }
  }
  getContact(clientRef, id, { as_of } = {}) {
    const c = this.ledger.getClient(clientRef);
    let row;
    try { row = this.db.prepare("SELECT " + this.#contactColumns() + " FROM contacts WHERE client_id=? AND id=?").get(c.id, Number(id)); }
    catch (_) { row = this.db.prepare("SELECT id, name, type, created_at FROM contacts WHERE client_id=? AND id=?").get(c.id, Number(id)); }
    if (!row) fail("Contact not found");
    const asOf = as_of || new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
    let archived = false;
    try { archived = !!this.db.prepare("SELECT 1 FROM contact_archive WHERE contact_id=?").get(row.id); } catch (_) {}
    const flags = this.#contactActivityFlags(c.id, row.id);
    const bal = this.#contactBalances(c.id, row.id, asOf);
    let people = [], groups = [];
    try { people = this.db.prepare("SELECT id, first_name, last_name, email, include_in_emails, is_primary FROM contact_people WHERE contact_id=? ORDER BY is_primary DESC, id").all(row.id); } catch (_) {}
    try { groups = this.db.prepare("SELECT g.id, g.name FROM contact_groups g JOIN contact_group_members m ON m.group_id=g.id WHERE m.contact_id=? ORDER BY g.name").all(row.id); } catch (_) {}
    const invoices = this.db.prepare("SELECT d.* FROM documents d WHERE d.client_id=? AND d.contact_id=? ORDER BY d.date DESC, d.id DESC LIMIT 100").all(c.id, row.id).map((d) => {
      const {total,paid,credited = 0,outstanding} = this.#outstanding(d);
      return {kind:d.kind, number:d.number, date:d.date, due_date:d.due_date, status:d.status,
        total:fromCents(total), paid:fromCents(paid), credited:fromCents(credited),
        outstanding:d.status === 'issued' ? fromCents(Math.max(0,outstanding)) : 0};
    });
    let quotes = [], pos = [], credit_notes = [];
    try { quotes = this.db.prepare("SELECT number, date, status, memo FROM quotes WHERE client_id=? AND contact_id=? ORDER BY date DESC, id DESC LIMIT 50").all(c.id, row.id); } catch (_) {}
    try { pos = this.db.prepare("SELECT number, date, status, memo FROM purchase_orders WHERE client_id=? AND contact_id=? ORDER BY date DESC, id DESC LIMIT 50").all(c.id, row.id); } catch (_) {}
    try { credit_notes = this.db.prepare("SELECT number, date, status, kind, memo FROM credit_notes WHERE client_id=? AND contact_id=? ORDER BY date DESC, id DESC LIMIT 50").all(c.id, row.id); } catch (_) {}
    return this.#formatContact(row, { archived, ...flags, ...bal, people, groups, activity: { invoices, quotes, purchase_orders: pos, credit_notes }, as_of: asOf });
  }
  mergeContacts(clientRef, fromId, intoId) {
    const c = this.ledger.getClient(clientRef);
    fromId = Number(fromId); intoId = Number(intoId);
    if (fromId === intoId) fail("Choose two different contacts to merge");
    const from = this.db.prepare("SELECT * FROM contacts WHERE client_id=? AND id=?").get(c.id, fromId);
    const into = this.db.prepare("SELECT * FROM contacts WHERE client_id=? AND id=?").get(c.id, intoId);
    if (!from || !into) fail("Contact not found");
    return this.ledger.transaction(() => {
      for (const [table, col] of [["documents","contact_id"],["standalone_advances","contact_id"],["quotes","contact_id"],["purchase_orders","contact_id"],["credit_notes","contact_id"],["projects","contact_id"],["bank_rules","contact_id"],["contact_people","contact_id"]]) {
        try { this.db.prepare("UPDATE " + table + " SET " + col + "=? WHERE " + col + "=?").run(intoId, fromId); } catch (_) {}
      }
      try {
        const memberships = this.db.prepare("SELECT group_id FROM contact_group_members WHERE contact_id=?").all(fromId);
        for (const m of memberships) this.db.prepare("INSERT OR IGNORE INTO contact_group_members (group_id, contact_id) VALUES (?,?)").run(m.group_id, intoId);
        this.db.prepare("DELETE FROM contact_group_members WHERE contact_id=?").run(fromId);
      } catch (_) {}
      try { this.db.prepare("UPDATE bank_rules SET contact_name=? WHERE contact_id=? OR (client_id=? AND lower(contact_name)=lower(?))").run(into.name, intoId, c.id, from.name); } catch (_) {}
      try { this.db.prepare("UPDATE expenses SET contact_name=? WHERE client_id=? AND lower(contact_name)=lower(?)").run(into.name, c.id, from.name); } catch (_) {}
      let type = into.type;
      if (from.type !== into.type) type = "both";
      if (from.type === "both" || into.type === "both") type = "both";
      const fill = { type };
      for (const col of Object.keys(from)) {
        if (["id", "client_id", "name", "type", "created_at"].includes(col)) continue;
        const cur = into[col], src = from[col];
        if ((cur == null || cur === "") && src != null && src !== "") fill[col] = src;
      }
      const keys = Object.keys(fill);
      if (keys.length) this.db.prepare("UPDATE contacts SET " + keys.map((k) => k + "=?").join(", ") + " WHERE id=?").run(...keys.map((k) => fill[k]), intoId);
      try { this.db.prepare("DELETE FROM contact_archive WHERE contact_id=?").run(fromId); } catch (_) {}
      this.db.prepare("DELETE FROM contacts WHERE id=?").run(fromId);
      return this.getContact(c.id, intoId);
    });
  }

    deleteContact(clientRef, id, type) {
    const c = this.ledger.getClient(clientRef);
    const contact = this.db.prepare('SELECT * FROM contacts WHERE client_id=? AND id=?').get(c.id, Number(id));
    if (!contact || !['customer', 'supplier'].includes(type) || ![type, 'both'].includes(contact.type)) fail('Contact not found');
    const kind = type === 'customer' ? 'invoice' : 'bill';
    if (this.db.prepare('SELECT id FROM standalone_advances WHERE contact_id=? AND kind=? LIMIT 1').get(contact.id, kind)) fail('This contact has an advance and cannot be removed');
    if (this.db.prepare('SELECT id FROM documents WHERE contact_id=? AND kind=? LIMIT 1').get(contact.id, kind)) fail('This contact is used by an invoice or bill and cannot be removed');
    if (contact.type === 'both') this.db.prepare('UPDATE contacts SET type=? WHERE id=?').run(type === 'customer' ? 'supplier' : 'customer', contact.id);
    else this.db.prepare('DELETE FROM contacts WHERE id=?').run(contact.id);
    return { deleted: true };
  }
  #contact(client, ref, kind, createIfMissing = false) {
    const k = KINDS[kind];
    const party = k.party.toLowerCase();
    if (ref === undefined || ref === null || String(ref).trim() === "") fail(`Which ${party}? Give the ${party} name.`);
    const numeric = typeof ref === "number" || /^\d+$/.test(String(ref));
    let row = numeric
      ? this.db.prepare("SELECT * FROM contacts WHERE client_id=? AND id=?").get(client.id, Number(ref))
      : this.db.prepare("SELECT * FROM contacts WHERE client_id=? AND lower(name)=lower(?)").get(client.id, String(ref).trim());
    if (!row && createIfMissing && !numeric) {
      const added = this.addContact(client.id, String(ref).trim(), k.contactTypes[0]);
      row = this.db.prepare("SELECT * FROM contacts WHERE id=?").get(added.id);
    }
    if (!row) fail(`No contact called "${ref}" for ${client.name}. Add it with add_contact (type ${k.contactTypes[0]}). Existing contacts: ${this.listContacts(client.id).map((x) => x.name).join(", ") || "none yet"}`);
    if (!k.contactTypes.includes(row.type)) fail(`${row.name} is ${an(row.type)} ${row.type}, not ${an(party)} ${party}. Add them as "${k.contactTypes[0]}" too (add_contact) if they are both.`);
    return row;
  }

  // ---------- documents ----------
  #docRow(clientId, kind, number) {
    const d = this.db.prepare("SELECT d.*, ct.name AS contact_name FROM documents d JOIN contacts ct ON ct.id = d.contact_id WHERE d.client_id=? AND d.kind=? AND lower(d.number)=lower(?)")
      .get(clientId, kind, String(number ?? "").trim());
    if (!d) {
      const k = KINDS[kind];
      const all = this.db.prepare("SELECT number FROM documents WHERE client_id=? AND kind=? ORDER BY id").all(clientId, kind).map((r) => r.number);
      fail(`No ${k.label.toLowerCase()} "${number}" for this client. Existing ${k.label.toLowerCase()}s: ${all.join(", ") || "none yet"}`);
    }
    return d;
  }
  #entryNo(entryId) {
    return entryId ? this.db.prepare("SELECT entry_no FROM journal_entries WHERE id=?").get(entryId)?.entry_no : undefined;
  }
  #entryId(clientId, entryNo) {
    return this.db.prepare("SELECT id FROM journal_entries WHERE client_id=? AND entry_no=?").get(clientId, entryNo).id;
  }
  #reversed(entryId, asOf) {
    return asOf
      ? !!this.db.prepare("SELECT 1 FROM journal_entries WHERE reverses_id=? AND status='posted' AND date<=?").get(entryId, asOf)
      : !!this.db.prepare("SELECT 1 FROM journal_entries WHERE reverses_id=? AND status='posted'").get(entryId);
  }
  #docLines(docId) {
    const cols = this.db.prepare("PRAGMA table_info(document_lines)").all().map((c) => c.name);
    const quantity = cols.includes("quantity") ? "dl.quantity" : "1 AS quantity";
    const unitAmount = cols.includes("unit_amount") ? "dl.unit_amount" : "(dl.amount / 100.0) AS unit_amount";
    const taxRate = cols.includes("tax_rate_id") ? "dl.tax_rate_id" : "NULL AS tax_rate_id";
    const taxAmount = cols.includes("tax_amount") ? "dl.tax_amount" : "0 AS tax_amount";
    return this.db.prepare(`SELECT dl.line_no, dl.description, a.code, a.name AS account, dl.amount, ${quantity}, ${unitAmount}, ${taxRate}, ${taxAmount} FROM document_lines dl
      JOIN accounts a ON a.id = dl.account_id WHERE dl.document_id=? ORDER BY dl.line_no`).all(docId);
  }
  #payments(docId) {
    return this.db.prepare(`SELECT p.id, p.date, p.amount, p.reference, a.code, a.name AS bank, e.entry_no, e.id AS entry_id, COALESCE(o.amount,0) AS excess, o.id AS overpayment_id,
      (SELECT rev.entry_no FROM journal_entries rev WHERE rev.reverses_id=e.id AND rev.status='posted' ORDER BY rev.id LIMIT 1) AS reversal_entry,
      (SELECT rev.date FROM journal_entries rev WHERE rev.reverses_id=e.id AND rev.status='posted' ORDER BY rev.id LIMIT 1) AS reversal_date
      FROM document_payments p JOIN accounts a ON a.id = p.bank_account_id JOIN journal_entries e ON e.id = p.journal_entry_id LEFT JOIN payment_overpayments o ON o.payment_id=p.id
      WHERE p.document_id=? ORDER BY p.date, p.id`).all(docId).map((p) => ({ ...p, reversed: this.#reversed(p.entry_id) }));
  }
  #total(docId) {
    try {
      const row = this.db.prepare("SELECT COALESCE(SUM(amount),0) AS t, COALESCE(SUM(COALESCE(tax_amount,0)),0) AS tax FROM document_lines WHERE document_id=?").get(docId);
      return (row.t || 0) + (row.tax || 0);
    } catch (e) {
      return this.db.prepare("SELECT COALESCE(SUM(amount),0) AS t FROM document_lines WHERE document_id=?").get(docId).t;
    }
  }
  /** Outstanding in cents as of a date (payments dated after that date are ignored). */
  #outstanding(doc, asOf) {
    const total = this.#total(doc.id);
    if (doc.status === "draft") return { total, paid: 0, outstanding: 0 };
    const paid = this.#payments(doc.id).filter((p) => (!asOf || p.date <= asOf) && !(asOf ? this.#reversed(p.entry_id, asOf) : p.reversed)).reduce((s, p) => s + p.amount - p.excess, 0);
    const overpaidAllocations = this.db.prepare('SELECT COALESCE(SUM(amount),0) AS amount FROM overpayment_allocations WHERE document_id=? AND (? IS NULL OR allocation_date<=?) AND (removal_date IS NULL OR (? IS NOT NULL AND removal_date>?))').get(doc.id,asOf || null,asOf || null,asOf || null,asOf || null).amount;
    const advanceAllocated = this.db.prepare('SELECT COALESCE(SUM(amount),0) AS amount FROM advance_allocations WHERE document_id=? AND (? IS NULL OR allocation_date<=?) AND (removal_date IS NULL OR (? IS NOT NULL AND removal_date>?))').get(doc.id,asOf || null,asOf || null,asOf || null,asOf || null).amount;
    const credited = this.db.prepare('SELECT COALESCE(SUM(amount),0) AS amount FROM credit_allocations WHERE document_id=? AND (? IS NULL OR allocation_date<=?) AND (removal_date IS NULL OR (? IS NOT NULL AND removal_date>?))').get(doc.id,asOf || null,asOf || null,asOf || null,asOf || null).amount;
    return { total, paid, credited: credited + overpaidAllocations + advanceAllocated, outstanding: total - paid - credited - overpaidAllocations - advanceAllocated };
  }
  #format(doc, client) {
    const k = KINDS[doc.kind];
    const lines = this.#docLines(doc.id);
    const payments = this.#payments(doc.id);
    const { total, paid, credited = 0, outstanding } = this.#outstanding(doc);
    let payment_status;
    if (doc.status === "issued") payment_status = outstanding === 0 ? "paid" : paid + credited > 0 ? "partly paid" : "unpaid";
    const control = doc.control_account_id ? this.db.prepare("SELECT code, name FROM accounts WHERE id=?").get(doc.control_account_id) : null;
    return {
      kind: doc.kind, number: doc.number, [k.party.toLowerCase()]: doc.contact_name,
      date: doc.date, due_date: doc.due_date || undefined, memo: doc.memo || undefined, status: doc.status, payment_status,
      lines: lines.map((l) => ({ description: l.description || undefined, account: `${l.code} ${l.account}`, quantity: Number(l.quantity) || 1, unit_amount: Number(l.unit_amount) || fromCents(l.amount), amount: fromCents(l.amount), tax_rate_id: l.tax_rate_id || undefined, tax_amount: fromCents(l.tax_amount || 0) })),
      tax_mode: doc.tax_mode || "none",
      subtotal: fromCents(lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0)),
      tax_total: fromCents(lines.reduce((sum, l) => sum + (Number(l.tax_amount) || 0), 0)),
      total: fromCents(total), paid: fromCents(paid), credited: fromCents(credited), outstanding: doc.status === "draft" ? undefined : fromCents(doc.status === "void" ? 0 : outstanding),
      currency: client.currency,
      ...(doc.currency && doc.currency !== client.currency ? {
        document_currency: doc.currency,
        fx_rate: Number(doc.fx_rate || 1),
        foreign_total: doc.foreign_total_cents != null ? fromCents(doc.foreign_total_cents) : undefined,
      } : {}),
      control_account: control ? `${control.code} ${control.name}` : undefined,
      journal_entry: this.#entryNo(doc.journal_entry_id), void_journal_entry: this.#entryNo(doc.void_entry_id), void_date: doc.void_date || undefined,
      credit_allocations: this.db.prepare('SELECT cn.number, a.amount, a.allocation_date, a.removal_date FROM credit_allocations a JOIN credit_notes cn ON cn.id=a.credit_note_id WHERE a.document_id=? ORDER BY a.id').all(doc.id).map(a=>({...a,amount:fromCents(a.amount)})),
      overpayment_allocations: this.db.prepare('SELECT source.number, a.amount, a.allocation_date, a.removal_date FROM overpayment_allocations a JOIN payment_overpayments o ON o.id=a.overpayment_id JOIN document_payments p ON p.id=o.payment_id JOIN documents source ON source.id=p.document_id WHERE a.document_id=? ORDER BY a.id').all(doc.id).map(a=>({...a,amount:fromCents(a.amount)})),
      advance_allocations: this.db.prepare('SELECT a.advance_id, a.amount, a.allocation_date, a.removal_date FROM advance_allocations a WHERE a.document_id=? ORDER BY a.id').all(doc.id).map(a=>({...a,amount:fromCents(a.amount)})),
      payments: payments.map((p) => ({ date: p.date, amount: fromCents(p.amount), bank_account: `${p.code} ${p.bank}`, reference: p.reference || undefined,
        journal_entry: p.entry_no, overpayment_id: p.overpayment_id || undefined, overpayment_amount: p.excess ? fromCents(p.excess) : undefined, reversed: p.reversed ? true : undefined, reversal_entry: p.reversal_entry || undefined, reversal_date: p.reversal_date || undefined })),
    };
  }
  #nextNumber(clientId, kind) {
    let prefix = KINDS[kind].prefix;
    if (kind === 'invoice') {
      try { prefix = String(this.db.prepare('SELECT invoice_prefix FROM org_settings WHERE client_id=?').get(clientId)?.invoice_prefix || prefix).trim() || prefix; } catch {}
    }
    const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let max = 0;
    for (const r of this.db.prepare("SELECT number FROM documents WHERE client_id=? AND kind=?").all(clientId, kind)) {
      const m = new RegExp(`^${escapedPrefix}(\\d+)$`, "i").exec(r.number);
      if (m) max = Math.max(max, Number(m[1]));
    }
    return `${prefix}${String(max + 1).padStart(4, "0")}`;
  }
  #account(clientId, ref, what) {
    try { return this.ledger.getAccount(clientId, ref); } catch { fail(`No ${what} account "${ref}" in this client's chart of accounts`); }
  }
  #controlAccount(clientId, kind, ref) {
    const k = KINDS[kind];
    const a = this.#account(clientId, ref || k.control, k.controlName);
    const want = kind === "invoice" ? "asset" : "liability";
    if (a.type !== want) fail(`${a.code} ${a.name} is not ${an(want)} ${want} account, so it cannot be used as ${k.controlName.toLowerCase()}`);
    return a;
  }
  #bankAccount(clientId, ref) {
    const a = this.#account(clientId, ref || "1010", "bank");
    if (!isPaymentAccount(a) && a.code !== "2200") fail(a.code + " " + a.name + " is not a bank or credit card account");
    return a;
  }
  #resolveFxRate(clientId, baseCurrency, currency, date, explicitRate) {
    const cur = String(currency || baseCurrency).trim().toUpperCase();
    if (cur === baseCurrency) return { currency: baseCurrency, fxRate: 1 };
    if (explicitRate != null && explicitRate !== "") {
      const r = Number(explicitRate);
      if (!Number.isFinite(r) || r <= 0) fail(`Invalid exchange rate for ${cur}`);
      return { currency: cur, fxRate: r };
    }
    try {
      const dated = this.db.prepare("SELECT rate FROM fx_rates WHERE client_id=? AND currency=? AND rate_date<=? ORDER BY rate_date DESC LIMIT 1").get(clientId, cur, date);
      if (dated && Number(dated.rate) > 0) return { currency: cur, fxRate: Number(dated.rate) };
    } catch {}
    try {
      const fallback = this.db.prepare("SELECT rate FROM currencies WHERE client_id=? AND code=?").get(clientId, cur);
      if (fallback && Number(fallback.rate) > 0) return { currency: cur, fxRate: Number(fallback.rate) };
    } catch {}
    fail(`No exchange rate configured for ${cur} on or before ${date}. Set a rate with set_fx_rate or pass fx_rate.`);
  }
  #ensureFxAccounts(clientId) {
    const ensure = (code, name, type) => {
      if (!this.db.prepare("SELECT id FROM accounts WHERE client_id=? AND code=?").get(clientId, code)) {
        this.db.prepare("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)").run(clientId, code, name, type);
      }
    };
    ensure("4910", "Foreign exchange gain", "income");
    ensure("5910", "Foreign exchange loss", "expense");
  }
  #writeDocLines(clientId, kind, docId, lines, { taxMode = "none", fxRate = 1 } = {}) {
    const k = KINDS[kind];
    if (!Array.isArray(lines) || lines.length < 1) fail(`${an(k.label)} ${k.label.toLowerCase()} needs at least one line (description, ${k.lineType} account, amount)`);
    this.db.prepare("DELETE FROM document_lines WHERE document_id=?").run(docId);
    let cols = []; try { cols = this.db.prepare("PRAGMA table_info(document_lines)").all().map(c => c.name); } catch (e) {}
    const hasTaxCols = cols.includes("tax_amount"), hasQuantity = cols.includes("quantity"), hasUnitAmount = cols.includes("unit_amount");
    const insertCols = ["document_id", "line_no", "description", "account_id", "amount"];
    if (hasQuantity) insertCols.push("quantity");
    if (hasUnitAmount) insertCols.push("unit_amount");
    if (hasTaxCols) insertCols.push("tax_rate_id", "tax_amount");
    const ins = this.db.prepare(`INSERT INTO document_lines (${insertCols.join(",")}) VALUES (${insertCols.map(() => "?").join(",")})`);
    const allowedTypes = kind === "bill" ? ["expense", "asset", "liability"] : ["income", "liability"];
    let foreignTotalCents = 0;
    lines.forEach((l, i) => {
      const a = this.#account(clientId, l.account, k.lineType);
      if (!a.active) fail(`Account ${a.code} ${a.name} is inactive`);
      if (!allowedTypes.includes(a.type)) fail(`Line ${i + 1}: ${a.code} ${a.name} is ${an(a.type)} ${a.type} account. ${k.label} lines must use ${allowedTypes.join(" or ")} accounts.`);
      const rawAmt = positiveCents(l.amount, `amount on line ${i + 1}`);
      const qty = Number(l.quantity ?? 1);
      const unitAmount = Number(l.unit_amount ?? l.price ?? (fromCents(rawAmt) / (qty || 1)));
      if (!Number.isFinite(qty) || qty <= 0) fail(`Quantity on line ${i + 1} must be greater than zero`);
      if (!Number.isFinite(unitAmount) || unitAmount < 0) fail(`Unit price on line ${i + 1} must be zero or greater`);
      let taxRateId = null;
      let explicitTaxCents = null;
      if (hasTaxCols) {
        taxRateId = l.tax_rate_id ? Number(l.tax_rate_id) : null;
        if (l.tax_amount != null && l.tax_amount !== "") explicitTaxCents = toCents(l.tax_amount, `tax amount on line ${i + 1}`);
      }
      const effectiveMode = (taxMode === "none" && taxRateId) ? "exclusive" : taxMode;
      const computed = computeLineTax(this.db, clientId, {
        amountCents: rawAmt,
        taxRateId,
        taxMode: effectiveMode,
        explicitTaxCents,
      });
      foreignTotalCents += computed.netCents + computed.taxCents;
      const baseNetCents = fxRate === 1 ? computed.netCents : Math.round(computed.netCents * fxRate);
      const baseTaxCents = fxRate === 1 ? computed.taxCents : Math.round(computed.taxCents * fxRate);
      const values = [docId, i + 1, String(l.description || ""), a.id, baseNetCents];
      if (hasQuantity) values.push(qty);
      if (hasUnitAmount) values.push(Math.round(unitAmount * 100) / 100);
      if (hasTaxCols) values.push(taxRateId, baseTaxCents);
      ins.run(...values);
    });
    return { foreignTotalCents };
  }

  /** Create a DRAFT invoice or bill. Nothing is posted to the journal until it is issued. */
  createDraft(clientRef, kind, { contact, number, date, due_date, memo = "", lines, control_account, tax_mode, currency, fx_rate }) {
    const k = KINDS[kind];
    const c = this.ledger.getClient(clientRef);
    checkDate(date);
    if (due_date) { checkDate(due_date); if (due_date < date) fail(`The due date ${due_date} is before the ${k.label.toLowerCase()} date ${date}`); }
    return this.ledger.transaction(() => {
      const ct = this.#contact(c, contact, kind, true);
      number = String(number || "").trim() || this.#nextNumber(c.id, kind);
      if (this.db.prepare("SELECT 1 FROM documents WHERE client_id=? AND kind=? AND lower(number)=lower(?)").get(c.id, kind, number)) fail(`${k.label} number ${number} is already used for ${c.name}`);
      const control = this.#controlAccount(c.id, kind, control_account);
      let taxMode = String(tax_mode || "none").toLowerCase();
      if (taxMode === "tax exclusive" || taxMode === "exclusive") taxMode = "exclusive";
      else if (taxMode === "tax inclusive" || taxMode === "inclusive") taxMode = "inclusive";
      else if (taxMode === "no tax" || taxMode === "none") taxMode = "none";
      else if (!["exclusive","inclusive","none"].includes(taxMode)) taxMode = "none";
      const fx = this.#resolveFxRate(c.id, c.currency, currency, date, fx_rate);
      let docCols = []; try { docCols = this.db.prepare("PRAGMA table_info(documents)").all().map(col => col.name); } catch (e) {}
      const hasTaxMode = docCols.includes("tax_mode");
      const hasFxCols = docCols.includes("currency") && docCols.includes("fx_rate") && docCols.includes("foreign_total_cents");
      const { lastInsertRowid } = hasTaxMode
        ? this.db.prepare("INSERT INTO documents (client_id, kind, number, contact_id, date, due_date, memo, control_account_id, tax_mode) VALUES (?,?,?,?,?,?,?,?,?)")
            .run(c.id, kind, number, ct.id, date, due_date || null, String(memo || ""), control.id, taxMode)
        : this.db.prepare("INSERT INTO documents (client_id, kind, number, contact_id, date, due_date, memo, control_account_id) VALUES (?,?,?,?,?,?,?,?)")
            .run(c.id, kind, number, ct.id, date, due_date || null, String(memo || ""), control.id);
      const docId = Number(lastInsertRowid);
      const { foreignTotalCents } = this.#writeDocLines(c.id, kind, docId, lines, { taxMode, fxRate: fx.fxRate });
      if (hasFxCols) {
        const isForeign = fx.currency !== c.currency;
        this.db.prepare("UPDATE documents SET currency=?, fx_rate=?, foreign_total_cents=? WHERE id=?")
          .run(isForeign ? fx.currency : null, fx.fxRate, isForeign ? foreignTotalCents : null, docId);
      }
      return { ...this.#format(this.#docRow(c.id, kind, number), c),
        next_step: `This is a draft, so nothing is in the books yet. Show it to the person; call ${kind === "invoice" ? "issue_invoice" : "issue_bill"} only after they approve.` };
    });
  }
  updateDraft(clientRef, kind, number, { contact, date, due_date, memo, lines, control_account, tax_mode, currency, fx_rate }) {
    const k = KINDS[kind];
    const c = this.ledger.getClient(clientRef);
    const d = this.#docRow(c.id, kind, number);
    if (d.status !== "draft") fail(`${k.label} ${d.number} is ${d.status}. Issued ${k.label.toLowerCase()}s are not edited; void it and make a new one instead.`);
    return this.ledger.transaction(() => {
      if (contact !== undefined) { const ct = this.#contact(c, contact, kind, true); this.db.prepare("UPDATE documents SET contact_id=? WHERE id=?").run(ct.id, d.id); }
      if (date !== undefined) { checkDate(date); this.db.prepare("UPDATE documents SET date=? WHERE id=?").run(date, d.id); }
      if (due_date !== undefined) {
        if (due_date === null || due_date === "") this.db.prepare("UPDATE documents SET due_date=NULL WHERE id=?").run(d.id);
        else { checkDate(due_date); this.db.prepare("UPDATE documents SET due_date=? WHERE id=?").run(due_date, d.id); }
      }
      const after = this.#docRow(c.id, kind, number);
      if (after.due_date && after.due_date < after.date) fail(`The due date ${after.due_date} is before the ${k.label.toLowerCase()} date ${after.date}`);
      if (memo !== undefined) this.db.prepare("UPDATE documents SET memo=? WHERE id=?").run(String(memo), d.id);
      let activeTaxMode = after.tax_mode || "none";
      if (tax_mode !== undefined) {
        let tm = String(tax_mode || "none").toLowerCase();
        if (tm === "tax exclusive" || tm === "exclusive") tm = "exclusive";
        else if (tm === "tax inclusive" || tm === "inclusive") tm = "inclusive";
        else if (tm === "no tax" || tm === "none") tm = "none";
        activeTaxMode = tm;
        try { this.db.prepare("UPDATE documents SET tax_mode=? WHERE id=?").run(tm, d.id); } catch (e) {}
      }
      if (control_account !== undefined) { const ctl = this.#controlAccount(c.id, kind, control_account); this.db.prepare("UPDATE documents SET control_account_id=? WHERE id=?").run(ctl.id, d.id); }
      const fx = this.#resolveFxRate(c.id, c.currency, currency !== undefined ? currency : (after.currency || c.currency), after.date, fx_rate !== undefined ? fx_rate : (currency !== undefined ? undefined : after.fx_rate));
      if (lines !== undefined) {
        const { foreignTotalCents } = this.#writeDocLines(c.id, kind, d.id, lines, { taxMode: activeTaxMode, fxRate: fx.fxRate });
        try {
          const isForeign = fx.currency !== c.currency;
          this.db.prepare("UPDATE documents SET currency=?, fx_rate=?, foreign_total_cents=? WHERE id=?")
            .run(isForeign ? fx.currency : null, fx.fxRate, isForeign ? foreignTotalCents : null, d.id);
        } catch {}
      }
      return this.#format(this.#docRow(c.id, kind, number), c);
    });
  }

  /** Issue a draft: post the journal entry. The bot must have the person's approval first. */
  issue(clientRef, kind, number) {
    const k = KINDS[kind];
    const c = this.ledger.getClient(clientRef);
    const d = this.#docRow(c.id, kind, number);
    this.ledger.checkLockDate(c.id, d.date, { action: "issue " + k.label.toLowerCase() });
    if (d.status === "issued") fail(`${k.label} ${d.number} is already issued`);
    if (d.status === "void") fail(`${k.label} ${d.number} is void; make a new ${k.label.toLowerCase()} instead`);
    const lines = this.#docLines(d.id);
    const total = this.#total(d.id);
    if (total <= 0 || !lines.length) fail(`${k.label} ${d.number} has no amounts`);
    if (kind === "invoice") {
      const ct = this.db.prepare("SELECT credit_limit, block_on_credit_limit FROM contacts WHERE id=?").get(d.contact_id);
      if (ct && Number(ct.block_on_credit_limit) && ct.credit_limit != null) {
        const bal = this.#contactBalances(c.id, d.contact_id, d.date);
        const exposure = Number(bal.they_owe || 0) + fromCents(total);
        if (exposure > Number(ct.credit_limit)) {
          fail("Credit limit reached for " + d.contact_name + ". Outstanding plus this invoice is " + money(toCents(exposure), c.currency) + ", limit is " + money(toCents(Number(ct.credit_limit)), c.currency) + ". Turn off blocking on the contact, raise the limit, or reduce the invoice.");
        }
      }
    }
    const control = this.db.prepare("SELECT code FROM accounts WHERE id=?").get(d.control_account_id).code;

    let taxBasis = "none"; let taxAccount = "2310";
    try {
      const os = this.db.prepare("SELECT tax_basis, sales_tax_account FROM org_settings WHERE client_id=?").get(c.id);
      if (os) { taxBasis = os.tax_basis || "none"; taxAccount = os.sales_tax_account || "2310"; }
    } catch (e) {}
    let taxTotal = 0;
    try { taxTotal = this.db.prepare("SELECT COALESCE(SUM(tax_amount),0) AS t FROM document_lines WHERE document_id=?").get(d.id).t || 0; } catch (e) { taxTotal = 0; }
    let netOnly = 0;
    try { netOnly = this.db.prepare("SELECT COALESCE(SUM(amount),0) AS t FROM document_lines WHERE document_id=?").get(d.id).t || 0; } catch (e) { netOnly = Math.max(0, total - taxTotal); }
    const gross = netOnly + taxTotal;
    // For bills, split recoverable vs non-recoverable input tax (non-recoverable is expensed to the line account)
    let recoverableTaxTotal = taxTotal;
    const billPostingLines = [];
    if (kind === "bill") {
      recoverableTaxTotal = 0;
      for (const l of lines) {
        const lineTax = Number(l.tax_amount || 0);
        let nonRecov = 0;
        if (lineTax > 0 && l.tax_rate_id) {
          const calc = computeLineTax(this.db, c.id, { amountCents: l.amount, taxRateId: l.tax_rate_id, taxMode: "exclusive", explicitTaxCents: lineTax });
          nonRecov = calc.nonRecoverableTaxCents;
          recoverableTaxTotal += calc.recoverableTaxCents;
        } else {
          recoverableTaxTotal += lineTax;
        }
        billPostingLines.push({ account: l.code, debit: fromCents(l.amount + nonRecov), description: l.description });
      }
    }
    if (recoverableTaxTotal > 0) {
      try { this.ledger.getAccount(c.id, taxAccount); }
      catch (e) { this.db.prepare("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)").run(c.id, taxAccount, "Sales tax / GST control", "liability"); }
    }
    const side = kind === "invoice"
      ? [
          { account: control, debit: fromCents(gross), description: d.contact_name },
          ...lines.map((l) => ({ account: l.code, credit: fromCents(l.amount), description: l.description })),
          ...(taxTotal > 0 ? [{ account: taxAccount, credit: fromCents(taxTotal), description: "Sales tax" }] : []),
        ]
      : [
          ...billPostingLines,
          ...(recoverableTaxTotal > 0 ? [{ account: taxAccount, debit: fromCents(recoverableTaxTotal), description: "Purchase tax" }] : []),
          { account: control, credit: fromCents(gross), description: d.contact_name },
        ];
    return this.ledger.transaction(() => {
      const draft = this.ledger.createDraft(c.id, { date: d.date, memo: `${k.label} ${d.number} - ${d.contact_name}`, reference: d.number, lines: side });
      const posted = this.ledger.postEntry(c.id, draft.entry_no);
      this.db.prepare("UPDATE documents SET status='issued', journal_entry_id=?, issued_at=datetime('now') WHERE id=?").run(this.#entryId(c.id, posted.entry_no), d.id);
      return { ...this.#format(this.#docRow(c.id, kind, number), c), journal_entry_detail: posted };
    });
  }

  /** Record money received for an invoice / paid for a bill. Posts the journal entry; part payments and FX realized gain/loss supported. */
  recordPayment(clientRef, kind, number, { date, amount, foreign_amount, fx_rate, bank_account, reference = "", allow_overpayment = false }) {
    const k = KINDS[kind];
    const c = this.ledger.getClient(clientRef);
    const d = this.#docRow(c.id, kind, number);
    if (d.status === "draft") fail(`${k.label} ${d.number} is still a draft. Issue it first (after the person approves), then record the payment.`);
    if (d.status === "void") fail(`${k.label} ${d.number} is void, so no payment can be recorded against it`);
    checkDate(date);
    this.ledger.checkLockDate(c.id, date, { action: "record payment" });
    if (date < d.date) fail("The payment date " + date + " is before the " + k.label.toLowerCase() + " date " + d.date);
    const latestCreditChange = this.db.prepare('SELECT MAX(dt) AS date FROM (SELECT COALESCE(removal_date,allocation_date) AS dt FROM credit_allocations WHERE document_id=? UNION ALL SELECT COALESCE(removal_date,allocation_date) FROM overpayment_allocations WHERE document_id=? UNION ALL SELECT COALESCE(removal_date,allocation_date) FROM advance_allocations WHERE document_id=?)').get(d.id,d.id,d.id).date;
    if (latestCreditChange && date < latestCreditChange) fail('The payment date cannot be before a credit allocation or removal already recorded for this document.');

    const isForeign = Boolean(d.currency && d.currency !== c.currency);
    const docFxRate = Number(d.fx_rate || 1);
    let cents, bankCents, payFxRate = 1, foreignCents = null, fxGainLossCents = 0;
    if (isForeign && (foreign_amount != null || fx_rate != null)) {
      const fx = this.#resolveFxRate(c.id, c.currency, d.currency, date, fx_rate);
      payFxRate = fx.fxRate;
      foreignCents = positiveCents(foreign_amount != null ? foreign_amount : amount, "payment amount");
      // Booked carrying amount in base currency (exact AR/AP reduction)
      cents = Math.round(foreignCents * docFxRate);
      // Actual cash settled in base currency at payment-date FX rate
      bankCents = Math.round(foreignCents * payFxRate);
      fxGainLossCents = kind === "invoice" ? (bankCents - cents) : (cents - bankCents);
    } else {
      cents = positiveCents(amount, "payment amount");
      bankCents = cents;
    }

    const { outstanding } = this.#outstanding(d);
    if (outstanding < 0) fail('The document balance is inconsistent; correct its allocations first.');
    const excess = Math.max(0, cents - outstanding);
    if (excess && allow_overpayment !== true) fail(`The payment ${money(cents, c.currency)} is more than the outstanding ${money(outstanding, c.currency)} on ${k.label.toLowerCase()} ${d.number}. Confirm the excess as an unallocated overpayment.`);
    const bank = this.#bankAccount(c.id, bank_account);
    const control = this.db.prepare("SELECT code FROM accounts WHERE id=?").get(d.control_account_id).code;
    const memo = `${kind === "invoice" ? "Payment received" : "Payment made"}: ${k.label} ${d.number} - ${d.contact_name}`;
    if (fxGainLossCents !== 0) this.#ensureFxAccounts(c.id);
    const jl = kind === "invoice"
      ? [
          { account: bank.code, debit: fromCents(bankCents), description: d.contact_name },
          { account: control, credit: fromCents(cents), description: d.number },
          ...(fxGainLossCents > 0 ? [{ account: "4910", credit: fromCents(fxGainLossCents), description: `Realized FX gain on ${d.number}` }] : []),
          ...(fxGainLossCents < 0 ? [{ account: "5910", debit: fromCents(-fxGainLossCents), description: `Realized FX loss on ${d.number}` }] : []),
        ]
      : [
          { account: control, debit: fromCents(cents), description: d.number },
          { account: bank.code, credit: fromCents(bankCents), description: d.contact_name },
          ...(fxGainLossCents > 0 ? [{ account: "4910", credit: fromCents(fxGainLossCents), description: `Realized FX gain on ${d.number}` }] : []),
          ...(fxGainLossCents < 0 ? [{ account: "5910", debit: fromCents(-fxGainLossCents), description: `Realized FX loss on ${d.number}` }] : []),
        ];
    return this.ledger.transaction(() => {
      const draft = this.ledger.createDraft(c.id, { date, memo, reference: String(reference || d.number), lines: jl });
      const posted = this.ledger.postEntry(c.id, draft.entry_no);
      const payment = this.db.prepare("INSERT INTO document_payments (document_id, date, amount, bank_account_id, reference, journal_entry_id) VALUES (?,?,?,?,?,?)")
        .run(d.id, date, cents, bank.id, String(reference || ""), this.#entryId(c.id, posted.entry_no));
      try {
        this.db.prepare("UPDATE document_payments SET fx_rate=?, foreign_amount_cents=?, fx_gain_loss_cents=? WHERE id=?")
          .run(payFxRate, foreignCents, fxGainLossCents, payment.lastInsertRowid);
      } catch {}
      if (excess) this.db.prepare('INSERT INTO payment_overpayments(payment_id,amount) VALUES(?,?)').run(payment.lastInsertRowid,excess);
      return {
        ...this.#format(this.#docRow(c.id, kind, number), c),
        payment_journal_entry: posted,
        ...(fxGainLossCents !== 0 ? { realized_fx_gain_loss: fromCents(fxGainLossCents) } : {}),
      };
    });
  }

  /** Reverse one payment without voiding its source document. */
  reversePayment(clientRef, kind, number, { journal_entry, date, reason = '' }) {
    const c = this.ledger.getClient(clientRef);
    const d = this.#docRow(c.id, kind, number);
    if (d.status !== 'issued') fail('Only payments on an issued invoice or bill can be reversed.');
    const payment = this.#payments(d.id).find(p => p.entry_no === Number(journal_entry));
    if (!payment) fail('Payment not found on this invoice or bill.');
    if (payment.reversed) fail('This payment has already been reversed.');
    checkDate(date);
    if (date < payment.date) fail('The reversal date cannot be before the payment date.');
    this.ledger.checkLockDate(c.id, date, { action: 'reverse payment' });
    if (payment.overpayment_id) {
      const allocations = this.db.prepare('SELECT allocation_date,removal_date FROM overpayment_allocations WHERE overpayment_id=?').all(payment.overpayment_id);
      if (allocations.some(a=>!a.removal_date)) fail('Remove the overpayment allocations before reversing this payment.');
      if (allocations.some(a=>a.removal_date > date)) fail('The reversal date cannot be before an overpayment allocation removal.');
    }
    const matched = this.db.prepare('SELECT 1 FROM journal_lines l JOIN bank_match_allocations m ON m.journal_line_id=l.id WHERE l.entry_id=? LIMIT 1').get(payment.entry_id) ||
      this.db.prepare('SELECT 1 FROM journal_lines l JOIN bank_matches m ON m.journal_line_id=l.id WHERE l.entry_id=? LIMIT 1').get(payment.entry_id);
    if (matched) fail('Unmatch the bank statement before reversing this payment.');
    return this.ledger.transaction(() => {
      const reversal = this.ledger.reverseEntry(c.id, payment.entry_no, {date, memo:`Reverse payment on ${KINDS[kind].label.toLowerCase()} ${d.number}${reason ? ': ' + String(reason).trim() : ''}`});
      return { ...this.#format(this.#docRow(c.id, kind, number), c), reversal_journal_entry: reversal };
    });
  }

  /** Void an invoice or bill. A draft is simply marked void. An issued one gets reversing journal entries (nothing is deleted). */
  voidDocument(clientRef, kind, number, { date } = {}) {
    const k = KINDS[kind];
    const c = this.ledger.getClient(clientRef);
    const d = this.#docRow(c.id, kind, number);
    if (d.status === "void") fail(`${k.label} ${d.number} is already void`);
    if (this.db.prepare('SELECT 1 FROM credit_allocations WHERE document_id=? AND (removal_date IS NULL OR removal_date>?) LIMIT 1').get(d.id,date || today())) fail('Remove all credit allocations on or before the void date before voiding this document.');
    if (this.db.prepare('SELECT 1 FROM advance_allocations WHERE document_id=? AND (removal_date IS NULL OR removal_date>?) LIMIT 1').get(d.id,date || today())) fail('Remove all advance allocations before voiding this document.');
    if (this.db.prepare('SELECT 1 FROM overpayment_allocations WHERE document_id=? AND (removal_date IS NULL OR removal_date>?) LIMIT 1').get(d.id,date || today())) fail('Remove all overpayment allocations before voiding this document.');
    if (this.#payments(d.id).some(p=>p.overpayment_id && !p.reversed)) fail('Reverse the overpayment from payment history before voiding this document.');
    for (const p of this.#payments(d.id)) {
      if (p.reversed) continue;
      const matched = this.db.prepare('SELECT 1 FROM journal_lines l JOIN bank_match_allocations m ON m.journal_line_id=l.id WHERE l.entry_id=? LIMIT 1').get(p.entry_id) ||
        this.db.prepare('SELECT 1 FROM journal_lines l JOIN bank_matches m ON m.journal_line_id=l.id WHERE l.entry_id=? LIMIT 1').get(p.entry_id);
      if (matched) fail('Unmatch the bank statement before voiding this document.');
    }
    if (d.status === "draft") {
      this.db.prepare("UPDATE documents SET status='void' WHERE id=?").run(d.id);
      return { kind, number: d.number, status: "void", note: "It was a draft, so no journal entry was needed." };
    }
    if (date) checkDate(date);
    let voidDate = date || today();
    if (voidDate < d.date) fail("The void date " + voidDate + " is before the " + k.label.toLowerCase() + " date " + d.date);
    voidDate = this.ledger.checkLockDate(c.id, voidDate, { adjust: true, action: "void" });
    return this.ledger.transaction(() => {
      const reversedPayments = [];
      for (const p of this.#payments(d.id)) {
        if (p.reversed) continue;
        const rev = this.ledger.reverseEntry(c.id, p.entry_no, { date: voidDate < p.date ? p.date : voidDate, memo: `Void ${k.label.toLowerCase()} ${d.number}: reversal of payment (journal entry #${p.entry_no})` });
        reversedPayments.push(rev.entry_no);
      }
      const issueNo = this.#entryNo(d.journal_entry_id);
      const already = this.db.prepare("SELECT id, entry_no FROM journal_entries WHERE reverses_id=? AND status='posted'").get(d.journal_entry_id);
      const rev = already || this.ledger.reverseEntry(c.id, issueNo, { date: voidDate, memo: `Void ${k.label.toLowerCase()} ${d.number}: reversal of journal entry #${issueNo}` });
      const revId = already ? already.id : this.#entryId(c.id, rev.entry_no);
      this.db.prepare("UPDATE documents SET status='void', void_entry_id=?, void_date=? WHERE id=?").run(revId, voidDate, d.id);
      return { ...this.#format(this.#docRow(c.id, kind, number), c), reversed_payment_entries: reversedPayments.length ? reversedPayments : undefined };
    });
  }

  getDocument(clientRef, kind, number) {
    const c = this.ledger.getClient(clientRef);
    return this.#format(this.#docRow(c.id, kind, number), c);
  }
  listDocuments(clientRef, kind, { status, contact, from, to, outstanding_only } = {}) {
    const c = this.ledger.getClient(clientRef);
    const where = ["d.client_id=?", "d.kind=?"], args = [c.id, kind];
    if (status) { where.push("d.status=?"); args.push(status); }
    if (contact) { const ct = this.#contact(c, contact, kind); where.push("d.contact_id=?"); args.push(ct.id); }
    if (from) { where.push("d.date>=?"); args.push(checkDate(from)); }
    if (to) { where.push("d.date<=?"); args.push(checkDate(to)); }
    if (typeof outstanding_only === "string") outstanding_only = outstanding_only === "true" || outstanding_only === "1";
    const rows = this.db.prepare(`SELECT d.number FROM documents d WHERE ${where.join(" AND ")} ORDER BY d.date, d.id`).all(...args)
      .map((r) => this.#format(this.#docRow(c.id, kind, r.number), c));
    const filtered = outstanding_only ? rows.filter((r) => r.status === "issued" && r.outstanding > 0) : rows;
    return filtered.map(({ lines, payments, ...r }) => {
      const payDates = (payments || []).filter((p) => !p.reversed).map((p) => p.date).filter(Boolean).sort();
      const paid_date = r.payment_status === "paid" && payDates.length ? payDates[payDates.length - 1] : undefined;
      return { ...r, line_count: lines.length, payment_count: payments.length, paid_date };
    });
  }

  recordAdvance(clientRef,{kind,contact,date,amount,bank_account,reference=''}={}) {
    const c=this.ledger.getClient(clientRef);
    if (!['invoice','bill'].includes(kind)) fail('Choose a customer or supplier advance.');
    checkDate(date); this.ledger.checkLockDate(c.id,date,{action:'record advance'});
    const cents=positiveCents(amount,'advance amount');
    return this.ledger.transaction(()=>{
      const party=this.#contact(c,contact,kind,true), bank=this.#bankAccount(c.id,bank_account), control=KINDS[kind].control;
      const lines=kind==='invoice'?[{account:bank.code,debit:fromCents(cents)},{account:control,credit:fromCents(cents)}]:[{account:control,debit:fromCents(cents)},{account:bank.code,credit:fromCents(cents)}];
      const draft=this.ledger.createDraft(c.id,{date,memo:(kind==='invoice'?'Customer advance: ':'Supplier advance: ')+party.name,reference:String(reference || ''),source_type:'advance',lines});
      const entry=this.ledger.postEntry(c.id,draft.entry_no);
      const id=this.db.prepare('INSERT INTO standalone_advances(client_id,contact_id,kind,date,amount,journal_entry_id,reference) VALUES(?,?,?,?,?,?,?)').run(c.id,party.id,kind,date,cents,this.#entryId(c.id,entry.entry_no),String(reference || '')).lastInsertRowid;
      return {id:Number(id),kind,contact:party.name,date,amount:fromCents(cents),journal_entry:entry.entry_no};
    });
  }
  listAdvances(clientRef,{kind}={}) {
    const c=this.ledger.getClient(clientRef);if(kind && !['invoice','bill'].includes(kind)) fail('Invalid advance kind.');
    const rows=this.db.prepare(`SELECT a.*,ct.name AS contact,e.entry_no FROM standalone_advances a JOIN contacts ct ON ct.id=a.contact_id JOIN journal_entries e ON e.id=a.journal_entry_id WHERE a.client_id=? AND (? IS NULL OR a.kind=?) ORDER BY a.date,a.id`).all(c.id,kind||null,kind||null);
    return rows.map(a=>{
      const allocations=this.db.prepare('SELECT x.id,x.amount,x.allocation_date,x.removal_date,d.number AS document FROM advance_allocations x JOIN documents d ON d.id=x.document_id WHERE x.advance_id=? ORDER BY x.id').all(a.id);
      const reversal=this.db.prepare("SELECT entry_no,date FROM journal_entries WHERE reverses_id=? AND status='posted' LIMIT 1").get(a.journal_entry_id);
      return {id:a.id,kind:a.kind,contact:a.contact,date:a.date,amount:fromCents(a.amount),currency:c.currency,reference:a.reference,journal_entry:a.entry_no,reversed:!!reversal,reversal_date:reversal?.date,available:reversal?0:fromCents(a.amount-allocations.filter(x=>!x.removal_date).reduce((sum,x)=>sum+x.amount,0)),allocations:allocations.map(x=>({...x,amount:fromCents(x.amount)}))};
    });
  }
  allocateAdvance(clientRef,{id,document,amount,date}={}) {
    const c=this.ledger.getClient(clientRef),effective=checkDate(date||today());if(effective>today()) fail('The allocation date cannot be in the future.');this.ledger.checkLockDate(c.id,effective,{action:'allocate advance'});
    return this.ledger.transaction(()=>{
      const a=this.db.prepare('SELECT * FROM standalone_advances WHERE id=? AND client_id=?').get(Number(id),c.id);
      if(!a||this.#reversed(a.journal_entry_id)) fail('Advance not found or already reversed.');
      const d=this.#docRow(c.id,a.kind,document);if(d.status!=='issued'||d.contact_id!==a.contact_id) fail('Choose an issued document for the same contact.');
      const control=this.db.prepare('SELECT code FROM accounts WHERE id=?').get(d.control_account_id)?.code;
      if(control!==KINDS[a.kind].control) fail('The advance and document use different control accounts.');
      if(effective<a.date||effective<d.date) fail('Allocation cannot predate the advance or document.');
      const later=this.db.prepare(`SELECT MAX(dt) AS date FROM (SELECT date AS dt FROM document_payments WHERE document_id=? UNION ALL SELECT COALESCE(removal_date,allocation_date) FROM credit_allocations WHERE document_id=? UNION ALL SELECT COALESCE(removal_date,allocation_date) FROM overpayment_allocations WHERE document_id=? UNION ALL SELECT COALESCE(removal_date,allocation_date) FROM advance_allocations WHERE document_id=? OR advance_id=?)`).get(d.id,d.id,d.id,d.id,a.id).date;
      if(later&&effective<later) fail('The allocation date cannot precede a later payment or allocation.');
      const used=this.db.prepare('SELECT COALESCE(SUM(amount),0) AS n FROM advance_allocations WHERE advance_id=? AND removal_date IS NULL').get(a.id).n,cents=positiveCents(amount,'allocation amount');
      if(cents>a.amount-used) fail('Allocation exceeds the available advance.');if(cents>this.#outstanding(d).outstanding) fail('Allocation exceeds the document outstanding balance.');
      const result=this.db.prepare('INSERT INTO advance_allocations(client_id,advance_id,document_id,amount,allocation_date) VALUES(?,?,?,?,?)').run(c.id,a.id,d.id,cents,effective);return {id:Number(result.lastInsertRowid),date:effective,amount:fromCents(cents)};
    });
  }
  removeAdvanceAllocation(clientRef,{id,date}={}) {
    const c=this.ledger.getClient(clientRef),effective=checkDate(date||today());if(effective>today()) fail('The removal date cannot be in the future.');this.ledger.checkLockDate(c.id,effective,{action:'remove advance allocation'});
    return this.ledger.transaction(()=>{
      const a=this.db.prepare('SELECT * FROM advance_allocations WHERE id=? AND client_id=?').get(Number(id),c.id);if(!a||a.removal_date) fail('Active advance allocation not found.');if(effective<a.allocation_date) fail('Removal cannot predate allocation.');
      const later=this.db.prepare(`SELECT MAX(dt) AS date FROM (SELECT date AS dt FROM document_payments WHERE document_id=? UNION ALL SELECT COALESCE(removal_date,allocation_date) FROM credit_allocations WHERE document_id=? UNION ALL SELECT COALESCE(removal_date,allocation_date) FROM overpayment_allocations WHERE document_id=? UNION ALL SELECT COALESCE(removal_date,allocation_date) FROM advance_allocations WHERE (document_id=? OR advance_id=?) AND id<>?)`).get(a.document_id,a.document_id,a.document_id,a.document_id,a.advance_id,a.id).date;
      if(later&&effective<later) fail('The removal date cannot precede a later payment or allocation.');
      this.db.prepare('UPDATE advance_allocations SET removal_date=? WHERE id=?').run(effective,a.id);return {id:a.id,removal_date:effective};
    });
  }
  reverseAdvance(clientRef,{id,date,reason=''}={}) {
    const c=this.ledger.getClient(clientRef),effective=checkDate(date||today());this.ledger.checkLockDate(c.id,effective,{action:'reverse advance'});
    return this.ledger.transaction(()=>{
      const a=this.db.prepare('SELECT * FROM standalone_advances WHERE id=? AND client_id=?').get(Number(id),c.id);if(!a||this.#reversed(a.journal_entry_id)) fail('Advance not found or already reversed.');if(effective<a.date) fail('Reversal cannot predate the advance.');
      const allocations=this.db.prepare('SELECT allocation_date,removal_date FROM advance_allocations WHERE advance_id=?').all(a.id);if(allocations.some(x=>!x.removal_date)) fail('Remove advance allocations before reversing.');if(allocations.some(x=>x.removal_date>effective)) fail('Reversal cannot predate allocation removal.');
      const matched=this.db.prepare('SELECT 1 FROM journal_lines l JOIN bank_match_allocations m ON m.journal_line_id=l.id WHERE l.entry_id=? LIMIT 1').get(a.journal_entry_id)||this.db.prepare('SELECT 1 FROM journal_lines l JOIN bank_matches m ON m.journal_line_id=l.id WHERE l.entry_id=? LIMIT 1').get(a.journal_entry_id);if(matched) fail('Unmatch the bank statement before reversing this advance.');
      const entry=this.ledger.reverseEntry(c.id,this.#entryNo(a.journal_entry_id),{date:effective,memo:'Reverse advance #'+a.id+(reason?': '+String(reason).trim():'')});return {id:a.id,reversal_entry:entry.entry_no,date:effective};
    });
  }

  listOverpayments(clientRef, {kind} = {}) {
    const c=this.ledger.getClient(clientRef);
    if (kind && !['invoice','bill'].includes(kind)) fail('Invalid document kind.');
    const rows=this.db.prepare(`SELECT o.id,o.amount,p.date,d.kind,d.number,ct.name AS contact,p.journal_entry_id FROM payment_overpayments o JOIN document_payments p ON p.id=o.payment_id JOIN documents d ON d.id=p.document_id JOIN contacts ct ON ct.id=d.contact_id WHERE d.client_id=? AND (? IS NULL OR d.kind=?) ORDER BY p.date,o.id`).all(c.id,kind || null,kind || null);
    return rows.filter(o=>!this.#reversed(o.journal_entry_id)).map(o=>{
      const allocations=this.db.prepare(`SELECT a.id,a.amount,a.allocation_date,a.removal_date,d.number AS document FROM overpayment_allocations a JOIN documents d ON d.id=a.document_id WHERE a.overpayment_id=? ORDER BY a.id`).all(o.id);
      const available=o.amount-allocations.filter(a=>!a.removal_date).reduce((sum,a)=>sum+a.amount,0);
      return {id:o.id,kind:o.kind,contact:o.contact,number:o.number,date:o.date,currency:c.currency,amount:fromCents(o.amount),available:fromCents(available),allocations:allocations.map(a=>({...a,amount:fromCents(a.amount)}))};
    });
  }
  allocateOverpayment(clientRef, {id, document, amount, date} = {}) {
    const c=this.ledger.getClient(clientRef), effective=checkDate(date || today());
    if (effective > today()) fail('The allocation date cannot be in the future.');
    this.ledger.checkLockDate(c.id,effective,{action:'allocate overpayment'});
    return this.ledger.transaction(()=>{
      const source=this.db.prepare(`SELECT o.*,p.date,p.journal_entry_id,d.kind,d.contact_id,d.client_id,d.control_account_id FROM payment_overpayments o JOIN document_payments p ON p.id=o.payment_id JOIN documents d ON d.id=p.document_id WHERE o.id=? AND d.client_id=?`).get(Number(id),c.id);
      if (!source || this.#reversed(source.journal_entry_id)) fail('Overpayment not found or its payment has been reversed.');
      const d=this.#docRow(c.id,source.kind,document);
      if (d.status!=='issued' || d.contact_id!==source.contact_id) fail('Choose an issued document for the same contact.');
      if (d.control_account_id!==source.control_account_id) fail('The overpayment and document use different control accounts.');
      if (effective < source.date || effective < d.date) fail('The allocation date cannot be before the payment or document date.');
      const latest=this.db.prepare(`SELECT MAX(dt) AS date FROM (SELECT date AS dt FROM document_payments WHERE document_id=? UNION ALL SELECT allocation_date FROM credit_allocations WHERE document_id=? UNION ALL SELECT removal_date FROM credit_allocations WHERE document_id=? AND removal_date IS NOT NULL UNION ALL SELECT allocation_date FROM overpayment_allocations WHERE document_id=? OR overpayment_id=? UNION ALL SELECT removal_date FROM overpayment_allocations WHERE (document_id=? OR overpayment_id=?) AND removal_date IS NOT NULL)`).get(d.id,d.id,d.id,d.id,source.id,d.id,source.id).date;
      const laterAdvance=this.db.prepare('SELECT MAX(COALESCE(removal_date,allocation_date)) AS date FROM advance_allocations WHERE document_id=?').get(d.id).date;
      if ((latest && effective<latest) || (laterAdvance && effective<laterAdvance)) fail('The allocation date cannot be before a later payment or allocation.');
      const used=this.db.prepare('SELECT COALESCE(SUM(amount),0) AS n FROM overpayment_allocations WHERE overpayment_id=? AND removal_date IS NULL').get(source.id).n;
      const cents=positiveCents(amount,'allocation amount');
      if (cents>source.amount-used) fail('The allocation exceeds the available overpayment.');
      if (cents>this.#outstanding(d).outstanding) fail('The allocation exceeds the document outstanding balance.');
      const result=this.db.prepare('INSERT INTO overpayment_allocations(client_id,overpayment_id,document_id,amount,allocation_date) VALUES(?,?,?,?,?)').run(c.id,source.id,d.id,cents,effective);
      return {id:Number(result.lastInsertRowid),amount:fromCents(cents),date:effective};
    });
  }
  removeOverpaymentAllocation(clientRef, {id, date} = {}) {
    const c=this.ledger.getClient(clientRef), effective=checkDate(date || today());
    if (effective > today()) fail('The removal date cannot be in the future.');
    this.ledger.checkLockDate(c.id,effective,{action:'remove overpayment allocation'});
    return this.ledger.transaction(()=>{
      const a=this.db.prepare('SELECT * FROM overpayment_allocations WHERE id=? AND client_id=?').get(Number(id),c.id);
      if (!a || a.removal_date) fail('Active overpayment allocation not found.');
      if (effective<a.allocation_date) fail('The removal date cannot be before the allocation date.');
      const later=this.db.prepare(`SELECT MAX(dt) AS date FROM (SELECT date AS dt FROM document_payments WHERE document_id=? UNION ALL SELECT allocation_date FROM overpayment_allocations WHERE document_id=? AND id<>? UNION ALL SELECT allocation_date FROM credit_allocations WHERE document_id=?)`).get(a.document_id,a.document_id,a.id,a.document_id).date;
      const laterAdvance=this.db.prepare('SELECT MAX(COALESCE(removal_date,allocation_date)) AS date FROM advance_allocations WHERE document_id=?').get(a.document_id).date;
      if ((later && effective<later) || (laterAdvance && effective<laterAdvance)) fail('The removal date cannot be before a later payment or allocation.');
      this.db.prepare('UPDATE overpayment_allocations SET removal_date=? WHERE id=?').run(effective,a.id);
      return {id:a.id,removal_date:effective};
    });
  }

  allocateCredit(clientRef, { kind, number, document, amount, date } = {}) {
    const c = this.ledger.getClient(clientRef);
    if (!['sales','purchase'].includes(kind)) fail('Invalid credit note kind');
    const effective = checkDate(date || today());
    if (effective > today()) fail('The allocation date cannot be in the future.');
    this.ledger.checkLockDate(c.id, effective, {action:'allocate credit'});
    return this.ledger.transaction(() => {
      const cn = this.db.prepare('SELECT * FROM credit_notes WHERE client_id=? AND kind=? AND lower(number)=lower(?)').get(c.id,kind,String(number || '').trim());
      if (!cn || cn.status !== 'issued') fail('Choose an issued credit note.');
      const d = this.#docRow(c.id,kind === 'sales' ? 'invoice' : 'bill',document);
      if (d.status !== 'issued') fail('Choose an issued invoice or bill.');
      if (d.contact_id !== cn.contact_id) fail('The credit note and document must belong to the same contact.');
      const control = this.db.prepare('SELECT code FROM accounts WHERE id=?').get(d.control_account_id)?.code;
      if (control !== (kind === 'sales' ? '1100' : '2000')) fail('The document and credit note use different control accounts.');
      if (effective < cn.date || effective < d.date) fail('The allocation date cannot be before the credit note or document date.');
      const laterDoc = this.db.prepare('SELECT MAX(date) AS date FROM (SELECT date FROM document_payments WHERE document_id=? UNION ALL SELECT allocation_date FROM credit_allocations WHERE document_id=? UNION ALL SELECT removal_date FROM credit_allocations WHERE document_id=? AND removal_date IS NOT NULL)').get(d.id,d.id,d.id).date;
      const laterCredit = this.db.prepare('SELECT MAX(COALESCE(removal_date,allocation_date)) AS date FROM credit_allocations WHERE credit_note_id=?').get(cn.id).date;
      const laterOver = this.db.prepare('SELECT MAX(COALESCE(removal_date,allocation_date)) AS date FROM overpayment_allocations WHERE document_id=?').get(d.id).date;
      const laterAdvance=this.db.prepare('SELECT MAX(COALESCE(removal_date,allocation_date)) AS date FROM advance_allocations WHERE document_id=?').get(d.id).date;
      if ((laterAdvance && effective < laterAdvance) || (laterOver && effective < laterOver) || (laterDoc && effective < laterDoc) || (laterCredit && effective < laterCredit)) fail('The allocation date cannot be before a payment or allocation already recorded for this document or credit note.');
      const cents = positiveCents(amount,'allocation amount');
      const total = this.db.prepare('SELECT COALESCE(SUM(amount + COALESCE(tax_amount,0)),0) AS n FROM credit_note_lines WHERE credit_note_id=?').get(cn.id).n;
      const used = this.db.prepare('SELECT COALESCE(SUM(amount),0) AS n FROM credit_allocations WHERE credit_note_id=? AND removal_date IS NULL').get(cn.id).n;
      if (cents > total - used) fail('The allocation exceeds the credit note’s available balance.');
      const remaining = this.#outstanding(d).outstanding;
      if (cents > remaining) fail('The allocation exceeds the document’s outstanding balance.');
      const id = Number(this.db.prepare('INSERT INTO credit_allocations(client_id,credit_note_id,document_id,amount,allocation_date) VALUES(?,?,?,?,?)').run(c.id,cn.id,d.id,cents,effective).lastInsertRowid);
      return {id, amount:fromCents(cents), date:effective, document:d.number, credit_note:cn.number};
    });
  }
  removeCreditAllocation(clientRef, { id, date } = {}) {
    const c = this.ledger.getClient(clientRef);
    const effective = checkDate(date || today());
    if (effective > today()) fail('The removal date cannot be in the future.');
    this.ledger.checkLockDate(c.id,effective,{action:'remove credit allocation'});
    return this.ledger.transaction(() => {
      const a = this.db.prepare('SELECT * FROM credit_allocations WHERE id=? AND client_id=?').get(Number(id),c.id);
      if (!a || a.removal_date) fail('Active allocation not found.');
      if (effective < a.allocation_date) fail('The removal date cannot be before the allocation date.');
      this.db.prepare('UPDATE credit_allocations SET removal_date=? WHERE id=?').run(effective,a.id);
      return {id:a.id, removal_date:effective};
    });
  }

  // ---------- ageing ----------
  ageing(clientRef, kind, { as_of } = {}) {
    const k = KINDS[kind];
    const c = this.ledger.getClient(clientRef);
    const asOf = as_of ? checkDate(as_of) : today();
    const docs = this.db.prepare("SELECT d.*, ct.name AS contact_name FROM documents d JOIN contacts ct ON ct.id = d.contact_id WHERE d.client_id=? AND d.kind=? AND d.date<=? ORDER BY ct.name, d.date, d.id")
      .all(c.id, kind, asOf);
    const zero = () => Object.fromEntries(AGEING_BUCKETS.map(([b]) => [b, 0]));
    const groups = new Map();
    const totals = zero();
    let grand = 0;
    for (const d of docs) {
      // A document voided on or before the as-of date no longer counts; one voided later still counts as of that date.
      if (d.status === "draft") continue;
      if (d.status === "void" && (!d.void_date || d.void_date <= asOf)) continue;
      const { total, paid, outstanding } = this.#outstanding({ ...d, status: "issued" }, asOf);
      if (outstanding <= 0) continue;
      const basis = d.due_date || d.date;
      const days = dayNumber(asOf) - dayNumber(basis);
      const bucket = days <= 0 ? "not_yet_due" : days <= 30 ? "days_1_30" : days <= 60 ? "days_31_60" : days <= 90 ? "days_61_90" : "over_90";
      if (!groups.has(d.contact_id)) groups.set(d.contact_id, { [k.party.toLowerCase()]: d.contact_name, documents: [], ...zero(), total: 0 });
      const g = groups.get(d.contact_id);
      g.documents.push({ number: d.number, date: d.date, due_date: d.due_date || undefined, days_overdue: days > 0 ? days : 0,
        total: fromCents(total), paid: fromCents(paid), outstanding: fromCents(outstanding), bucket: AGEING_BUCKETS.find(([b]) => b === bucket)[1] });
      g[bucket] += outstanding; totals[bucket] += outstanding; g.total += outstanding; grand += outstanding;
    }
    for (const cn of this.#unallocatedCredits(c.id,asOf,null,kind === 'invoice' ? 'sales' : 'purchase')) {
      const days = dayNumber(asOf) - dayNumber(cn.date);
      const bucket = days <= 0 ? 'not_yet_due' : days <= 30 ? 'days_1_30' : days <= 60 ? 'days_31_60' : days <= 90 ? 'days_61_90' : 'over_90';
      if (!groups.has(cn.contact_id)) groups.set(cn.contact_id, { [k.party.toLowerCase()]:cn.contact_name, documents:[], ...zero(), total:0 });
      const g = groups.get(cn.contact_id), outstanding = -cn.remaining;
      g.documents.push({number:cn.number, type:'credit_note', date:cn.date, days_overdue:Math.max(0,days), total:fromCents(outstanding), paid:0, outstanding:fromCents(outstanding), bucket:AGEING_BUCKETS.find(([b]) => b === bucket)[1]});
      g[bucket] += outstanding; totals[bucket] += outstanding; g.total += outstanding; grand += outstanding;
    }
    for (const over of this.#unallocatedOverpayments(c.id,asOf,null,kind)) {
      const days = dayNumber(asOf) - dayNumber(over.date);
      const bucket = days <= 0 ? 'not_yet_due' : days <= 30 ? 'days_1_30' : days <= 60 ? 'days_31_60' : days <= 90 ? 'days_61_90' : 'over_90';
      if (!groups.has(over.contact_id)) groups.set(over.contact_id, { [k.party.toLowerCase()]:over.contact_name, documents:[], ...zero(), total:0 });
      const g=groups.get(over.contact_id), amount=-over.remaining;
      g.documents.push({number:'Overpayment on '+over.number, type:'overpayment', date:over.date, days_overdue:Math.max(0,days), total:fromCents(amount), paid:0, outstanding:fromCents(amount), bucket:AGEING_BUCKETS.find(([b])=>b===bucket)[1]});
      g[bucket]+=amount; totals[bucket]+=amount; g.total+=amount; grand+=amount;
    }
    for (const advance of this.#unallocatedAdvances(c.id,asOf,null,kind)) {
      const days=dayNumber(asOf)-dayNumber(advance.date);
      const bucket=days<=0?'not_yet_due':days<=30?'days_1_30':days<=60?'days_31_60':days<=90?'days_61_90':'over_90';
      if (!groups.has(advance.contact_id)) groups.set(advance.contact_id,{[k.party.toLowerCase()]:advance.contact_name,documents:[],...zero(),total:0});
      const g=groups.get(advance.contact_id), amount=-advance.remaining;
      g.documents.push({number:'Advance #'+advance.id,type:'advance',date:advance.date,days_overdue:Math.max(0,days),total:fromCents(amount),paid:0,outstanding:fromCents(amount),bucket:AGEING_BUCKETS.find(([b])=>b===bucket)[1]});
      g[bucket]+=amount; totals[bucket]+=amount; g.total+=amount; grand+=amount;
    }
    const conv = (o) => Object.fromEntries(AGEING_BUCKETS.map(([b]) => [b, fromCents(o[b])]));
    // Compare with the control account balance in the ledger, so differences (e.g. manual journal entries to AR/AP) are visible.
    let ledgerBalance;
    if (this.db.prepare("SELECT 1 FROM accounts WHERE client_id=? AND code=?").get(c.id, k.control)) {
      const row = this.ledger.trialBalance(c.id, { as_of: asOf }).rows.find((r) => r.code === k.control);
      const signed = row ? Math.round(((row.debit || 0) - (row.credit || 0)) * 100) : 0;
      ledgerBalance = kind === "invoice" ? signed : -signed;
    }
    return {
      report: kind === "invoice" ? "Accounts receivable ageing" : "Accounts payable ageing",
      client: c.name, currency: c.currency, as_of: asOf,
      buckets: AGEING_BUCKETS.map(([, label]) => label),
      [kind === "invoice" ? "customers" : "suppliers"]: [...groups.values()].map((g) => ({ ...g, ...conv(g), total: fromCents(g.total) })),
      totals: { ...conv(totals), total: fromCents(grand) },
      control_account: `${k.control} ${k.controlName}`,
      control_account_balance_in_ledger: ledgerBalance === undefined ? undefined : fromCents(ledgerBalance),
      agrees_with_ledger: ledgerBalance === undefined ? undefined : ledgerBalance === grand,
    };
  }
}
