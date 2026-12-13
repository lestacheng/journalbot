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

export class Trade {
  /** ledger: the existing Ledger (journal entries, accounts, clients). */
  constructor(ledger) { this.ledger = ledger; this.db = ledger.db; }

  // ---------- contacts ----------
  #formatContact(row, extras = {}) {
    if (!row) return null;
    const first = row.primary_first || row.first_name || "";
    const last = row.primary_last || row.last_name || "";
    const primary = [first, last].filter(Boolean).join(" ").trim();
    return {
      id: row.id, name: row.name, type: row.type,
      account_number: row.account_number || "", email: row.email || "", phone: row.phone || "",
      mobile: row.mobile || "", fax: row.fax || "", website: row.website || "",
      business_reg_number: row.business_reg_number || row.company_reg || "", notes: row.notes || "",
      primary_person: primary || undefined,
      primary_first: first, primary_last: last, primary_email: row.primary_email || "",
      billing_address: { attention: row.billing_attention || "", street: row.billing_street || row.billing_address || "", city: row.billing_city || "", state: row.billing_state || "", postal: row.billing_postal || "", country: row.billing_country || "" },
      delivery_address: { attention: row.delivery_attention || "", street: row.delivery_street || row.delivery_address || "", city: row.delivery_city || "", state: row.delivery_state || "", postal: row.delivery_postal || "", country: row.delivery_country || "" },
      bank_account_name: row.bank_account_name || "", bank_account_number: row.bank_account_number || "", bank_details: row.bank_details || "",
      tax_id: row.tax_id || row.tax_number || "", currency: row.currency || "",
      sales_defaults: { account: row.default_sales_account || row.sales_account || "", due_days: row.sales_due_days ?? (row.payment_terms_sales ? Number(row.payment_terms_sales) || null : null), amounts_are: row.sales_amounts_are || "", tax: row.sales_tax || row.sales_tax_type || "", discount_pct: Number(row.discount_pct ?? row.default_discount ?? 0), credit_limit: row.credit_limit == null ? null : Number(row.credit_limit), block_on_credit_limit: !!Number(row.block_on_credit_limit || 0) },
      purchase_defaults: { account: row.default_purchase_account || row.purchase_account || "", due_days: row.purchase_due_days ?? (row.payment_terms_purchases ? Number(row.payment_terms_purchases) || null : null), amounts_are: row.purchase_amounts_are || "", tax: row.purchase_tax || row.purchase_tax_type || "" },
      created_at: row.created_at, ...extras,
    };
  }
  #applyContactFields(fields = {}) {
    const out = {};
    const str = (k, v) => { if (v !== undefined && v !== null) out[k] = String(v); };
    const num = (k, v) => { if (v !== undefined && v !== null && v !== "") out[k] = Number(v); };
    str("account_number", fields.account_number); str("email", fields.email); str("phone", fields.phone);
    str("website", fields.website);
    str("company_reg", fields.company_reg ?? fields.business_reg_number ?? fields.brn); str("notes", fields.notes);
    str("first_name", fields.first_name ?? fields.primary_first); str("last_name", fields.last_name ?? fields.primary_last);
    if (typeof fields.billing_address === "string") {
      str("billing_address", fields.billing_address);
    } else if (fields.billing_address || fields.billing_street !== undefined || fields.billing_city !== undefined) {
      const bill = fields.billing_address || {};
      const parts = [fields.billing_attention ?? bill.attention, fields.billing_street ?? bill.street, fields.billing_city ?? bill.city, fields.billing_state ?? bill.state, fields.billing_postal ?? bill.postal, fields.billing_country ?? bill.country].filter(Boolean);
      if (parts.length) out.billing_address = parts.join(", ");
    }
    if (typeof fields.delivery_address === "string") {
      str("delivery_address", fields.delivery_address);
    } else if (fields.delivery_address || fields.delivery_street !== undefined || fields.delivery_city !== undefined) {
      const del = fields.delivery_address || {};
      const parts = [fields.delivery_attention ?? del.attention, fields.delivery_street ?? del.street, fields.delivery_city ?? del.city, fields.delivery_state ?? del.state, fields.delivery_postal ?? del.postal, fields.delivery_country ?? del.country].filter(Boolean);
      if (parts.length) out.delivery_address = parts.join(", ");
    }
    str("bank_account_name", fields.bank_account_name); str("bank_account_number", fields.bank_account_number); str("bank_details", fields.bank_details);
    str("tax_number", fields.tax_number ?? fields.tax_id); str("currency", fields.currency);
    str("branding_theme", fields.branding_theme);
    const sd = fields.sales_defaults || {};
    str("sales_account", fields.sales_account ?? fields.default_sales_account ?? sd.account);
    if ((fields.payment_terms_sales ?? fields.sales_due_days ?? sd.due_days) !== undefined) {
      str("payment_terms_sales", fields.payment_terms_sales ?? fields.sales_due_days ?? sd.due_days);
    }
    str("sales_tax_type", fields.sales_tax_type ?? fields.sales_tax ?? sd.tax);
    if ((fields.default_discount ?? fields.discount_pct ?? sd.discount_pct) !== undefined) num("default_discount", fields.default_discount ?? fields.discount_pct ?? sd.discount_pct);
    if ((fields.credit_limit ?? sd.credit_limit) !== undefined) {
      const cl = fields.credit_limit ?? sd.credit_limit;
      out.credit_limit = cl === null || cl === "" ? null : Number(cl);
    }
    if ((fields.block_on_credit_limit ?? sd.block_on_credit_limit) !== undefined) {
      out.block_on_credit_limit = (fields.block_on_credit_limit ?? sd.block_on_credit_limit) ? 1 : 0;
    }
    const pd = fields.purchase_defaults || {};
    str("purchase_account", fields.purchase_account ?? fields.default_purchase_account ?? pd.account);
    if ((fields.payment_terms_purchases ?? fields.purchase_due_days ?? pd.due_days) !== undefined) {
      str("payment_terms_purchases", fields.payment_terms_purchases ?? fields.purchase_due_days ?? pd.due_days);
    }
    str("purchase_tax_type", fields.purchase_tax_type ?? fields.purchase_tax ?? pd.tax);
    if (fields.archived !== undefined) out.archived = fields.archived ? 1 : 0;
    return out;
  }
  async #contactBalances(clientId, contactId, asOf) {
    const docs = await this.db.all("SELECT d.* FROM documents d WHERE d.client_id=? AND d.contact_id=? AND d.date<=? AND d.status IN ('issued','void')", clientId, contactId, asOf);
    let they_owe = 0, you_owe = 0, overdue = 0;
    for (const d of docs) {
      if (d.status === 'void' && (!d.void_date || d.void_date <= asOf)) continue;
      const outstanding = Math.max(0, (await this.#outstanding({ ...d, status: 'issued' }, asOf)).outstanding);
      if (!outstanding) continue;
      if (d.kind === "invoice") { they_owe += outstanding; if (d.due_date && asOf && d.due_date < asOf) overdue += outstanding; }
      else if (d.kind === "bill") you_owe += outstanding;
    }
    const credits = await this.#unallocatedCredits(clientId, asOf, contactId);
    for (const credit of credits) {
      if (credit.kind === 'sales') they_owe -= credit.remaining;
      else you_owe -= credit.remaining;
    }
    for (const advance of await this.#unallocatedAdvances(clientId, asOf, contactId)) { if (advance.kind === 'invoice') they_owe -= advance.remaining; else you_owe -= advance.remaining; }
    for (const over of await this.#unallocatedOverpayments(clientId, asOf, contactId)) { if (over.kind === 'invoice') they_owe -= over.remaining; else you_owe -= over.remaining; }
    return { they_owe: fromCents(they_owe), you_owe: fromCents(you_owe), overdue: fromCents(overdue) };
  }
  async #unallocatedCredits(clientId, asOf, contactId = null, kind = null) {
    const where = [
      "cn.client_id=?",
      "cn.date<=?",
      "cn.journal_entry_id IS NOT NULL",
      "(cn.status='issued' OR (cn.status='void' AND cn.void_date>?))",
    ];
    const params = [asOf, asOf, clientId, asOf, asOf];
    if (contactId != null) { where.push("cn.contact_id=?"); params.push(contactId); }
    if (kind != null) { where.push("cn.kind=?"); params.push(kind); }
    const rows = await this.db.all(`SELECT cn.id,cn.kind,cn.number,cn.date,cn.contact_id,ct.name AS contact_name,
      COALESCE((SELECT SUM(amount + COALESCE(tax_amount,0)) FROM credit_note_lines WHERE credit_note_id=cn.id),0) -
      COALESCE((SELECT SUM(amount) FROM credit_allocations WHERE credit_note_id=cn.id AND allocation_date<=? AND (removal_date IS NULL OR removal_date>?)),0) AS remaining
      FROM credit_notes cn JOIN contacts ct ON ct.id=cn.contact_id
      WHERE ${where.join(" AND ")}`, ...params);
    return rows.filter(c => c.remaining > 0);
  }
  async #unallocatedOverpayments(clientId, asOf, contactId = null, kind = null) {
    const where = [
      "d.client_id=?",
      "p.date<=?",
      "NOT EXISTS(SELECT 1 FROM journal_entries r WHERE r.reverses_id=p.journal_entry_id AND r.status='posted' AND r.date<=?)",
    ];
    const params = [asOf, asOf, clientId, asOf, asOf];
    if (contactId != null) { where.push("d.contact_id=?"); params.push(contactId); }
    if (kind != null) { where.push("d.kind=?"); params.push(kind); }
    const rows = await this.db.all(`SELECT o.id, d.kind, d.contact_id, ct.name AS contact_name, d.number,
      p.date, p.journal_entry_id, o.amount - COALESCE((SELECT SUM(a.amount) FROM overpayment_allocations a
      WHERE a.overpayment_id=o.id AND a.allocation_date<=? AND (a.removal_date IS NULL OR a.removal_date>?)),0) AS remaining
      FROM payment_overpayments o JOIN document_payments p ON p.id=o.payment_id
      JOIN documents d ON d.id=p.document_id JOIN contacts ct ON ct.id=d.contact_id
      WHERE ${where.join(" AND ")}`, ...params);
    return rows.filter(o => o.remaining > 0);
  }
  async #unallocatedAdvances(clientId, asOf, contactId = null, kind = null) {
    const where = [
      "a.client_id=?",
      "a.date<=?",
      "NOT EXISTS(SELECT 1 FROM journal_entries r WHERE r.reverses_id=a.journal_entry_id AND r.status='posted' AND r.date<=?)",
    ];
    const params = [asOf, asOf, clientId, asOf, asOf];
    if (contactId != null) { where.push("a.contact_id=?"); params.push(contactId); }
    if (kind != null) { where.push("a.kind=?"); params.push(kind); }
    const rows = await this.db.all(`SELECT a.*, ct.name AS contact_name, e.entry_no,
      a.amount-COALESCE((SELECT SUM(x.amount) FROM advance_allocations x WHERE x.advance_id=a.id AND x.allocation_date<=? AND (x.removal_date IS NULL OR x.removal_date>?)),0) AS remaining
      FROM contact_advances a JOIN contacts ct ON ct.id=a.contact_id JOIN journal_entries e ON e.id=a.journal_entry_id
      WHERE ${where.join(" AND ")}`, ...params);
    return rows.filter(a => a.remaining > 0);
  }
  async #contactActivityFlags(clientId, contactId) {
    let hasSales = !!(await this.db.get("SELECT 1 FROM documents WHERE client_id=? AND contact_id=? AND kind='invoice' LIMIT 1", clientId, contactId));
    let hasPurchases = !!(await this.db.get("SELECT 1 FROM documents WHERE client_id=? AND contact_id=? AND kind='bill' LIMIT 1", clientId, contactId));
    if (!hasSales) hasSales = !!(await this.db.get("SELECT 1 FROM quotes WHERE client_id=? AND contact_id=? LIMIT 1", clientId, contactId));
    if (!hasSales) hasSales = !!(await this.db.get("SELECT 1 FROM credit_notes WHERE client_id=? AND contact_id=? AND kind='sales' LIMIT 1", clientId, contactId));
    if (!hasPurchases) hasPurchases = !!(await this.db.get("SELECT 1 FROM purchase_orders WHERE client_id=? AND contact_id=? LIMIT 1", clientId, contactId));
    if (!hasPurchases) hasPurchases = !!(await this.db.get("SELECT 1 FROM credit_notes WHERE client_id=? AND contact_id=? AND kind='purchase' LIMIT 1", clientId, contactId));
    return { has_sales_activity: hasSales, has_purchase_activity: hasPurchases };
  }
  async addContact(clientRef, name, type = "customer", fields = {}) {
    const c = await this.ledger.getClient(clientRef);
    name = String(name || "").trim();
    type = String(type || "customer").trim().toLowerCase();
    if (!name) fail("The contact needs a name");
    if (!CONTACT_TYPES.includes(type)) fail("Contact type must be one of: " + CONTACT_TYPES.join(", "));
    const existing = await this.db.get("SELECT * FROM contacts WHERE client_id=? AND lower(name)=lower(?)", c.id, name);
    if (existing) {
      if (existing.type === type || existing.type === "both") fail(existing.name + " is already " + an(existing.type) + " " + existing.type + " of " + c.name);
      await this.db.run("UPDATE contacts SET type='both' WHERE id=?", existing.id);
      const extra = this.#applyContactFields(fields);
      const keys = Object.keys(extra);
      if (keys.length) await this.db.run("UPDATE contacts SET " + keys.map((k) => k + "=?").join(", ") + " WHERE id=?", ...keys.map((k) => extra[k]), existing.id);
      return this.#formatContact(await this.db.get("SELECT * FROM contacts WHERE id=?", existing.id), { note: name + " was already " + an(existing.type) + " " + existing.type + "; it is now both a customer and a supplier." });
    }
    const extra = this.#applyContactFields(fields);
    const cols = ["client_id", "name", "type", ...Object.keys(extra)];
    const vals = [c.id, name, type, ...Object.keys(extra).map((k) => extra[k])];
    const { lastInsertRowid } = await this.db.insert("INSERT INTO contacts (" + cols.join(", ") + ") VALUES (" + cols.map(() => "?").join(",") + ")", ...vals);
    return this.#formatContact(await this.db.get("SELECT * FROM contacts WHERE id=?", Number(lastInsertRowid)));
  }
  async listContacts(clientRef, opts = {}) {
    const { type, include_archived = false, role, as_of, balances = true } = opts;
    const c = await this.ledger.getClient(clientRef);
    const asOf = as_of || new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
    let rows = await this.db.all("SELECT * FROM contacts WHERE client_id=? ORDER BY name", c.id);
    let typeFilter = type;
    if (role === "archived") rows = rows.filter((r) => Boolean(r.archived));
    else if (!include_archived) rows = rows.filter((r) => !Boolean(r.archived));
    if (typeFilter) {
      typeFilter = String(typeFilter).toLowerCase();
      rows = rows.filter((r) => r.type === typeFilter || r.type === "both");
    }
    const out = [];
    for (const r of rows) {
      const flags = await this.#contactActivityFlags(c.id, r.id);
      if (role === "customer" || role === "customers") {
        if (!(r.type === "customer" || r.type === "both" || flags.has_sales_activity)) continue;
      } else if (role === "supplier" || role === "suppliers") {
        if (!(r.type === "supplier" || r.type === "both" || flags.has_purchase_activity)) continue;
      }
      const bal = balances ? await this.#contactBalances(c.id, r.id, asOf) : { they_owe: 0, you_owe: 0, overdue: 0 };
      out.push(this.#formatContact(r, {
        archived: Boolean(r.archived), ...flags, ...bal,
        roles: [(r.type === "customer" || r.type === "both" || flags.has_sales_activity) ? "customer" : null, (r.type === "supplier" || r.type === "both" || flags.has_purchase_activity) ? "supplier" : null].filter(Boolean),
      }));
    }
    return out;
  }
  async updateContact(clientRef, id, fields = {}) {
    const c = await this.ledger.getClient(clientRef);
    const contact = await this.db.get("SELECT * FROM contacts WHERE client_id=? AND id=?", c.id, Number(id));
    if (!contact) fail("Contact not found");
    if (typeof fields === "string") fields = { name: fields };
    const patch = this.#applyContactFields(fields);
    if (fields.name !== undefined) {
      const name = String(fields.name || "").trim();
      if (!name) fail("The contact needs a name");
      if (await this.db.get("SELECT id FROM contacts WHERE client_id=? AND lower(name)=lower(?) AND id<>?", c.id, name, contact.id)) fail("A contact with this name already exists");
      patch.name = name;
    }
    if (fields.type !== undefined) {
      const t = String(fields.type || "").trim().toLowerCase();
      if (!CONTACT_TYPES.includes(t)) fail("Contact type must be one of: " + CONTACT_TYPES.join(", "));
      patch.type = t;
    }
    const keys = Object.keys(patch);
    if (!keys.length) {
      return this.#formatContact(await this.db.get("SELECT * FROM contacts WHERE id=?", contact.id));
    }
    await this.db.run("UPDATE contacts SET " + keys.map((k) => k + "=?").join(", ") + " WHERE id=?", ...keys.map((k) => patch[k]), contact.id);
    return this.#formatContact(await this.db.get("SELECT * FROM contacts WHERE id=?", contact.id));
  }
  async getContact(clientRef, id, { as_of } = {}) {
    const c = await this.ledger.getClient(clientRef);
    const row = await this.db.get("SELECT * FROM contacts WHERE client_id=? AND id=?", c.id, Number(id));
    if (!row) fail("Contact not found");
    const asOf = as_of || new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
    const archived = Boolean(row.archived);
    const flags = await this.#contactActivityFlags(c.id, row.id);
    const bal = await this.#contactBalances(c.id, row.id, asOf);
    const people = await this.db.all("SELECT id, first_name, last_name, email, include_in_emails, is_primary FROM contact_people WHERE contact_id=? ORDER BY is_primary DESC, id", row.id);
    const groups = await this.db.all("SELECT g.id, g.name FROM contact_groups g JOIN contact_group_members m ON m.group_id=g.id WHERE m.contact_id=? ORDER BY g.name", row.id);
    const docRows = await this.db.all("SELECT d.* FROM documents d WHERE d.client_id=? AND d.contact_id=? ORDER BY d.date DESC, d.id DESC LIMIT 100", c.id, row.id);
    const invoices = [];
    for (const d of docRows) {
      const { total, paid, credited = 0, outstanding } = await this.#outstanding(d);
      invoices.push({
        kind: d.kind, number: d.number, date: d.date, due_date: d.due_date, status: d.status,
        total: fromCents(total), paid: fromCents(paid), credited: fromCents(credited),
        outstanding: d.status === 'issued' ? fromCents(Math.max(0, outstanding)) : 0,
      });
    }
    const quotes = await this.db.all("SELECT number, date, status, memo FROM quotes WHERE client_id=? AND contact_id=? ORDER BY date DESC, id DESC LIMIT 50", c.id, row.id);
    const pos = await this.db.all("SELECT number, date, status, memo FROM purchase_orders WHERE client_id=? AND contact_id=? ORDER BY date DESC, id DESC LIMIT 50", c.id, row.id);
    const credit_notes = await this.db.all("SELECT number, date, status, kind, memo FROM credit_notes WHERE client_id=? AND contact_id=? ORDER BY date DESC, id DESC LIMIT 50", c.id, row.id);
    return this.#formatContact(row, { archived, ...flags, ...bal, people, groups, activity: { invoices, quotes, purchase_orders: pos, credit_notes }, as_of: asOf });
  }
  async mergeContacts(clientRef, fromId, intoId) {
    const c = await this.ledger.getClient(clientRef);
    fromId = Number(fromId); intoId = Number(intoId);
    if (fromId === intoId) fail("Choose two different contacts to merge");
    const from = await this.db.get("SELECT * FROM contacts WHERE client_id=? AND id=?", c.id, fromId);
    const into = await this.db.get("SELECT * FROM contacts WHERE client_id=? AND id=?", c.id, intoId);
    if (!from || !into) fail("Contact not found");
    return await this.ledger.transaction(async () => {
      for (const [table, col] of [["documents", "contact_id"], ["contact_advances", "contact_id"], ["quotes", "contact_id"], ["purchase_orders", "contact_id"], ["credit_notes", "contact_id"], ["projects", "contact_id"], ["contact_people", "contact_id"]]) {
        await this.db.run("UPDATE " + table + " SET " + col + "=? WHERE " + col + "=?", intoId, fromId);
      }
      const memberships = await this.db.all("SELECT group_id FROM contact_group_members WHERE contact_id=?", fromId);
      for (const m of memberships) await this.db.run("INSERT INTO contact_group_members (group_id, contact_id) VALUES (?,?) ON CONFLICT DO NOTHING", m.group_id, intoId);
      await this.db.run("DELETE FROM contact_group_members WHERE contact_id=?", fromId);
      await this.db.run("UPDATE bank_rules SET contact_name=? WHERE client_id=? AND lower(contact_name)=lower(?)", into.name, c.id, from.name);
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
      if (keys.length) await this.db.run("UPDATE contacts SET " + keys.map((k) => k + "=?").join(", ") + " WHERE id=?", ...keys.map((k) => fill[k]), intoId);
      await this.db.run("DELETE FROM contacts WHERE id=?", fromId);
      return await this.getContact(c.id, intoId);
    });
  }

  async deleteContact(clientRef, id, type) {
    const c = await this.ledger.getClient(clientRef);
    const contact = await this.db.get('SELECT * FROM contacts WHERE client_id=? AND id=?', c.id, Number(id));
    if (!contact || !['customer', 'supplier'].includes(type) || ![type, 'both'].includes(contact.type)) fail('Contact not found');
    const kind = type === 'customer' ? 'invoice' : 'bill';
    if (await this.db.get('SELECT id FROM contact_advances WHERE contact_id=? AND kind=? LIMIT 1', contact.id, kind)) fail('This contact has an advance and cannot be removed');
    if (await this.db.get('SELECT id FROM documents WHERE contact_id=? AND kind=? LIMIT 1', contact.id, kind)) fail('This contact is used by an invoice or bill and cannot be removed');
    if (contact.type === 'both') await this.db.run('UPDATE contacts SET type=? WHERE id=?', type === 'customer' ? 'supplier' : 'customer', contact.id);
    else await this.db.run('DELETE FROM contacts WHERE id=?', contact.id);
    return { deleted: true };
  }
  async #contact(client, ref, kind, createIfMissing = false) {
    const k = KINDS[kind];
    const party = k.party.toLowerCase();
    if (ref === undefined || ref === null || String(ref).trim() === "") fail(`Which ${party}? Give the ${party} name.`);
    const numeric = typeof ref === "number" || /^\d+$/.test(String(ref));
    let row = numeric
      ? await this.db.get("SELECT * FROM contacts WHERE client_id=? AND id=?", client.id, Number(ref))
      : await this.db.get("SELECT * FROM contacts WHERE client_id=? AND lower(name)=lower(?)", client.id, String(ref).trim());
    if (!row && createIfMissing && !numeric) {
      const added = await this.addContact(client.id, String(ref).trim(), k.contactTypes[0]);
      row = await this.db.get("SELECT * FROM contacts WHERE id=?", added.id);
    }
    if (!row) fail(`No contact called "${ref}" for ${client.name}. Add it with add_contact (type ${k.contactTypes[0]}). Existing contacts: ${(await this.listContacts(client.id)).map((x) => x.name).join(", ") || "none yet"}`);
    if (!k.contactTypes.includes(row.type)) fail(`${row.name} is ${an(row.type)} ${row.type}, not ${an(party)} ${party}. Add them as "${k.contactTypes[0]}" too (add_contact) if they are both.`);
    return row;
  }

  // ---------- documents ----------
  async #docRow(clientId, kind, number) {
    const d = await this.db.get("SELECT d.*, ct.name AS contact_name FROM documents d JOIN contacts ct ON ct.id = d.contact_id WHERE d.client_id=? AND d.kind=? AND lower(d.number)=lower(?)",
      clientId, kind, String(number ?? "").trim());
    if (!d) {
      const k = KINDS[kind];
      const all = (await this.db.all("SELECT number FROM documents WHERE client_id=? AND kind=? ORDER BY id", clientId, kind)).map((r) => r.number);
      fail(`No ${k.label.toLowerCase()} "${number}" for this client. Existing ${k.label.toLowerCase()}s: ${all.join(", ") || "none yet"}`);
    }
    return d;
  }
  async #entryNo(entryId) {
    return entryId ? (await this.db.get("SELECT entry_no FROM journal_entries WHERE id=?", entryId))?.entry_no : undefined;
  }
  async #entryId(clientId, entryNo) {
    return (await this.db.get("SELECT id FROM journal_entries WHERE client_id=? AND entry_no=?", clientId, entryNo)).id;
  }
  async #reversed(entryId, asOf) {
    return asOf
      ? !!(await this.db.get("SELECT 1 FROM journal_entries WHERE reverses_id=? AND status='posted' AND date<=?", entryId, asOf))
      : !!(await this.db.get("SELECT 1 FROM journal_entries WHERE reverses_id=? AND status='posted'", entryId));
  }
  async #docLines(docId) {
    return await this.db.all(`SELECT dl.line_no, dl.description, a.code, a.name AS account, dl.amount,
      dl.quantity, COALESCE(dl.unit_amount, dl.amount / 100.0) AS unit_amount, dl.tax_rate_id, dl.tax_amount
      FROM document_lines dl
      JOIN accounts a ON a.id = dl.account_id WHERE dl.document_id=? ORDER BY dl.line_no`, docId);
  }
  async #payments(docId) {
    const rows = await this.db.all(`SELECT p.id, p.date, p.amount, p.reference, a.code, a.name AS bank, e.entry_no, e.id AS entry_id, COALESCE(o.amount,0) AS excess, o.id AS overpayment_id,
      (SELECT rev.entry_no FROM journal_entries rev WHERE rev.reverses_id=e.id AND rev.status='posted' ORDER BY rev.id LIMIT 1) AS reversal_entry,
      (SELECT rev.date FROM journal_entries rev WHERE rev.reverses_id=e.id AND rev.status='posted' ORDER BY rev.id LIMIT 1) AS reversal_date
      FROM document_payments p JOIN accounts a ON a.id = p.bank_account_id JOIN journal_entries e ON e.id = p.journal_entry_id LEFT JOIN payment_overpayments o ON o.payment_id=p.id
      WHERE p.document_id=? ORDER BY p.date, p.id`, docId);
    const out = [];
    for (const p of rows) {
      out.push({ ...p, reversed: await this.#reversed(p.entry_id) });
    }
    return out;
  }
  async #total(docId) {
    const row = await this.db.get("SELECT COALESCE(SUM(amount),0) AS t, COALESCE(SUM(COALESCE(tax_amount,0)),0) AS tax FROM document_lines WHERE document_id=?", docId);
    return (row.t || 0) + (row.tax || 0);
  }
  /** Outstanding in cents as of a date (payments dated after that date are ignored). */
  async #outstanding(doc, asOf) {
    const total = await this.#total(doc.id);
    if (doc.status === "draft") return { total, paid: 0, outstanding: 0 };
    const payments = await this.#payments(doc.id);
    let paid = 0;
    for (const p of payments) {
      if (asOf && p.date > asOf) continue;
      const rev = asOf ? await this.#reversed(p.entry_id, asOf) : p.reversed;
      if (rev) continue;
      paid += p.amount - p.excess;
    }
    const allocSum = async (table) => {
      if (asOf) {
        const r = await this.db.get(`SELECT COALESCE(SUM(amount),0) AS amount FROM ${table} WHERE document_id=? AND allocation_date<=? AND (removal_date IS NULL OR removal_date>?)`, doc.id, asOf, asOf);
        return r.amount;
      }
      const r = await this.db.get(`SELECT COALESCE(SUM(amount),0) AS amount FROM ${table} WHERE document_id=? AND removal_date IS NULL`, doc.id);
      return r.amount;
    };
    const overpaidAllocations = await allocSum("overpayment_allocations");
    const advanceAllocated = await allocSum("advance_allocations");
    const credited = await allocSum("credit_allocations");
    return { total, paid, credited: credited + overpaidAllocations + advanceAllocated, outstanding: total - paid - credited - overpaidAllocations - advanceAllocated };
  }
  async #format(doc, client) {
    const k = KINDS[doc.kind];
    const lines = await this.#docLines(doc.id);
    const payments = await this.#payments(doc.id);
    const { total, paid, credited = 0, outstanding } = await this.#outstanding(doc);
    let payment_status;
    if (doc.status === "issued") payment_status = outstanding === 0 ? "paid" : paid + credited > 0 ? "partly paid" : "unpaid";
    const control = doc.control_account_id ? await this.db.get("SELECT code, name FROM accounts WHERE id=?", doc.control_account_id) : null;
    const creditAllocRows = await this.db.all('SELECT cn.number, a.amount, a.allocation_date, a.removal_date FROM credit_allocations a JOIN credit_notes cn ON cn.id=a.credit_note_id WHERE a.document_id=? ORDER BY a.id', doc.id);
    const overAllocRows = await this.db.all('SELECT source.number, a.amount, a.allocation_date, a.removal_date FROM overpayment_allocations a JOIN payment_overpayments o ON o.id=a.overpayment_id JOIN document_payments p ON p.id=o.payment_id JOIN documents source ON source.id=p.document_id WHERE a.document_id=? ORDER BY a.id', doc.id);
    const advAllocRows = await this.db.all('SELECT a.advance_id, a.amount, a.allocation_date, a.removal_date FROM advance_allocations a WHERE a.document_id=? ORDER BY a.id', doc.id);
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
      journal_entry: await this.#entryNo(doc.journal_entry_id), void_journal_entry: await this.#entryNo(doc.void_entry_id), void_date: doc.void_date || undefined,
      credit_allocations: creditAllocRows.map(a => ({ ...a, amount: fromCents(a.amount) })),
      overpayment_allocations: overAllocRows.map(a => ({ ...a, amount: fromCents(a.amount) })),
      advance_allocations: advAllocRows.map(a => ({ ...a, amount: fromCents(a.amount) })),
      payments: payments.map((p) => ({ date: p.date, amount: fromCents(p.amount), bank_account: `${p.code} ${p.bank}`, reference: p.reference || undefined,
        journal_entry: p.entry_no, overpayment_id: p.overpayment_id || undefined, overpayment_amount: p.excess ? fromCents(p.excess) : undefined, reversed: p.reversed ? true : undefined, reversal_entry: p.reversal_entry || undefined, reversal_date: p.reversal_date || undefined })),
    };
  }
  async #nextNumber(clientId, kind) {
    let prefix = KINDS[kind].prefix;
    if (kind === 'invoice') {
      const os = await this.db.get('SELECT invoice_prefix FROM org_settings WHERE client_id=?', clientId);
      prefix = String(os?.invoice_prefix || prefix).trim() || prefix;
    }
    const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let max = 0;
    for (const r of await this.db.all("SELECT number FROM documents WHERE client_id=? AND kind=?", clientId, kind)) {
      const m = new RegExp(`^${escapedPrefix}(\\d+)$`, "i").exec(r.number);
      if (m) max = Math.max(max, Number(m[1]));
    }
    return `${prefix}${String(max + 1).padStart(4, "0")}`;
  }
  async #account(clientId, ref, what) {
    try { return await this.ledger.getAccount(clientId, ref); } catch { fail(`No ${what} account "${ref}" in this client's chart of accounts`); }
  }
  async #controlAccount(clientId, kind, ref) {
    const k = KINDS[kind];
    const a = await this.#account(clientId, ref || k.control, k.controlName);
    const want = kind === "invoice" ? "asset" : "liability";
    if (a.type !== want) fail(`${a.code} ${a.name} is not ${an(want)} ${want} account, so it cannot be used as ${k.controlName.toLowerCase()}`);
    return a;
  }
  async #bankAccount(clientId, ref) {
    const a = await this.#account(clientId, ref || "1010", "bank");
    if (!isPaymentAccount(a) && a.code !== "2200") fail(a.code + " " + a.name + " is not a bank or credit card account");
    return a;
  }
  async #resolveFxRate(clientId, baseCurrency, currency, date, explicitRate) {
    const cur = String(currency || baseCurrency).trim().toUpperCase();
    if (cur === baseCurrency) return { currency: baseCurrency, fxRate: 1 };
    if (explicitRate != null && explicitRate !== "") {
      const r = Number(explicitRate);
      if (!Number.isFinite(r) || r <= 0) fail(`Invalid exchange rate for ${cur}`);
      return { currency: cur, fxRate: r };
    }
    const dated = await this.db.get("SELECT rate FROM fx_rates WHERE client_id=? AND currency=? AND rate_date<=? ORDER BY rate_date DESC LIMIT 1", clientId, cur, date);
    if (dated && Number(dated.rate) > 0) return { currency: cur, fxRate: Number(dated.rate) };
    const fallback = await this.db.get("SELECT rate FROM currencies WHERE client_id=? AND code=?", clientId, cur);
    if (fallback && Number(fallback.rate) > 0) return { currency: cur, fxRate: Number(fallback.rate) };
    fail(`No exchange rate configured for ${cur} on or before ${date}. Set a rate with set_fx_rate or pass fx_rate.`);
  }
  async #ensureFxAccounts(clientId) {
    const ensure = async (code, name, type) => {
      if (!(await this.db.get("SELECT id FROM accounts WHERE client_id=? AND code=?", clientId, code))) {
        await this.db.run("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)", clientId, code, name, type);
      }
    };
    await ensure("4910", "Foreign exchange gain", "income");
    await ensure("5910", "Foreign exchange loss", "expense");
  }
  async #writeDocLines(clientId, kind, docId, lines, { taxMode = "none", fxRate = 1 } = {}) {
    const k = KINDS[kind];
    if (!Array.isArray(lines) || lines.length < 1) fail(`${an(k.label)} ${k.label.toLowerCase()} needs at least one line (description, ${k.lineType} account, amount)`);
    await this.db.run("DELETE FROM document_lines WHERE document_id=?", docId);
    const allowedTypes = kind === "bill" ? ["expense", "asset", "liability"] : ["income", "liability"];
    let foreignTotalCents = 0;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const a = await this.#account(clientId, l.account, k.lineType);
      if (!a.active) fail(`Account ${a.code} ${a.name} is inactive`);
      if (!allowedTypes.includes(a.type)) fail(`Line ${i + 1}: ${a.code} ${a.name} is ${an(a.type)} ${a.type} account. ${k.label} lines must use ${allowedTypes.join(" or ")} accounts.`);
      const rawAmt = positiveCents(l.amount, `amount on line ${i + 1}`);
      const qty = Number(l.quantity ?? 1);
      const unitAmount = Number(l.unit_amount ?? l.price ?? (fromCents(rawAmt) / (qty || 1)));
      if (!Number.isFinite(qty) || qty <= 0) fail(`Quantity on line ${i + 1} must be greater than zero`);
      if (!Number.isFinite(unitAmount) || unitAmount < 0) fail(`Unit price on line ${i + 1} must be zero or greater`);
      const taxRateId = l.tax_rate_id ? Number(l.tax_rate_id) : null;
      const explicitTaxCents = (l.tax_amount != null && l.tax_amount !== "") ? toCents(l.tax_amount, `tax amount on line ${i + 1}`) : null;
      const effectiveMode = (taxMode === "none" && taxRateId) ? "exclusive" : taxMode;
      const computed = await computeLineTax(this.db, clientId, {
        amountCents: rawAmt,
        taxRateId,
        taxMode: effectiveMode,
        explicitTaxCents,
      });
      foreignTotalCents += computed.netCents + computed.taxCents;
      const baseNetCents = fxRate === 1 ? computed.netCents : Math.round(computed.netCents * fxRate);
      const baseTaxCents = fxRate === 1 ? computed.taxCents : Math.round(computed.taxCents * fxRate);
      await this.db.run(
        "INSERT INTO document_lines (document_id, line_no, description, account_id, amount, quantity, unit_amount, tax_rate_id, tax_amount) VALUES (?,?,?,?,?,?,?,?,?)",
        docId, i + 1, String(l.description || ""), a.id, baseNetCents, qty, Math.round(unitAmount * 100) / 100, taxRateId, baseTaxCents
      );
    }
    return { foreignTotalCents };
  }

  /** Create a DRAFT invoice or bill. Nothing is posted to the journal until it is issued. */
  async createDraft(clientRef, kind, { contact, number, date, due_date, memo = "", lines, control_account, tax_mode, currency, fx_rate }) {
    const k = KINDS[kind];
    const c = await this.ledger.getClient(clientRef);
    checkDate(date);
    if (due_date) { checkDate(due_date); if (due_date < date) fail(`The due date ${due_date} is before the ${k.label.toLowerCase()} date ${date}`); }
    return await this.ledger.transaction(async () => {
      const ct = await this.#contact(c, contact, kind, true);
      number = String(number || "").trim() || await this.#nextNumber(c.id, kind);
      if (await this.db.get("SELECT 1 FROM documents WHERE client_id=? AND kind=? AND lower(number)=lower(?)", c.id, kind, number)) fail(`${k.label} number ${number} is already used for ${c.name}`);
      const control = await this.#controlAccount(c.id, kind, control_account);
      let taxMode = String(tax_mode || "none").toLowerCase();
      if (taxMode === "tax exclusive" || taxMode === "exclusive") taxMode = "exclusive";
      else if (taxMode === "tax inclusive" || taxMode === "inclusive") taxMode = "inclusive";
      else if (taxMode === "no tax" || taxMode === "none") taxMode = "none";
      else if (!["exclusive","inclusive","none"].includes(taxMode)) taxMode = "none";
      const fx = await this.#resolveFxRate(c.id, c.currency, currency, date, fx_rate);
      const { lastInsertRowid } = await this.db.insert(
        "INSERT INTO documents (client_id, kind, number, contact_id, date, due_date, memo, control_account_id, tax_mode) VALUES (?,?,?,?,?,?,?,?,?)",
        c.id, kind, number, ct.id, date, due_date || null, String(memo || ""), control.id, taxMode
      );
      const docId = Number(lastInsertRowid);
      const { foreignTotalCents } = await this.#writeDocLines(c.id, kind, docId, lines, { taxMode, fxRate: fx.fxRate });
      const isForeign = fx.currency !== c.currency;
      await this.db.run("UPDATE documents SET currency=?, fx_rate=?, foreign_total_cents=? WHERE id=?",
        isForeign ? fx.currency : null, fx.fxRate, isForeign ? foreignTotalCents : null, docId);
      return { ...(await this.#format(await this.#docRow(c.id, kind, number), c)),
        next_step: `This is a draft, so nothing is in the books yet. Show it to the person; call ${kind === "invoice" ? "issue_invoice" : "issue_bill"} only after they approve.` };
    });
  }
  async updateDraft(clientRef, kind, number, { contact, date, due_date, memo, lines, control_account, tax_mode, currency, fx_rate }) {
    const k = KINDS[kind];
    const c = await this.ledger.getClient(clientRef);
    const d = await this.#docRow(c.id, kind, number);
    if (d.status !== "draft") fail(`${k.label} ${d.number} is ${d.status}. Issued ${k.label.toLowerCase()}s are not edited; void it and make a new one instead.`);
    return await this.ledger.transaction(async () => {
      if (contact !== undefined) { const ct = await this.#contact(c, contact, kind, true); await this.db.run("UPDATE documents SET contact_id=? WHERE id=?", ct.id, d.id); }
      if (date !== undefined) { checkDate(date); await this.db.run("UPDATE documents SET date=? WHERE id=?", date, d.id); }
      if (due_date !== undefined) {
        if (due_date === null || due_date === "") await this.db.run("UPDATE documents SET due_date=NULL WHERE id=?", d.id);
        else { checkDate(due_date); await this.db.run("UPDATE documents SET due_date=? WHERE id=?", due_date, d.id); }
      }
      const after = await this.#docRow(c.id, kind, number);
      if (after.due_date && after.due_date < after.date) fail(`The due date ${after.due_date} is before the ${k.label.toLowerCase()} date ${after.date}`);
      if (memo !== undefined) await this.db.run("UPDATE documents SET memo=? WHERE id=?", String(memo), d.id);
      let activeTaxMode = after.tax_mode || "none";
      if (tax_mode !== undefined) {
        let tm = String(tax_mode || "none").toLowerCase();
        if (tm === "tax exclusive" || tm === "exclusive") tm = "exclusive";
        else if (tm === "tax inclusive" || tm === "inclusive") tm = "inclusive";
        else if (tm === "no tax" || tm === "none") tm = "none";
        activeTaxMode = tm;
        await this.db.run("UPDATE documents SET tax_mode=? WHERE id=?", tm, d.id);
      }
      if (control_account !== undefined) { const ctl = await this.#controlAccount(c.id, kind, control_account); await this.db.run("UPDATE documents SET control_account_id=? WHERE id=?", ctl.id, d.id); }
      const fx = await this.#resolveFxRate(c.id, c.currency, currency !== undefined ? currency : (after.currency || c.currency), after.date, fx_rate !== undefined ? fx_rate : (currency !== undefined ? undefined : after.fx_rate));
      if (lines !== undefined) {
        const { foreignTotalCents } = await this.#writeDocLines(c.id, kind, d.id, lines, { taxMode: activeTaxMode, fxRate: fx.fxRate });
        const isForeign = fx.currency !== c.currency;
        await this.db.run("UPDATE documents SET currency=?, fx_rate=?, foreign_total_cents=? WHERE id=?",
          isForeign ? fx.currency : null, fx.fxRate, isForeign ? foreignTotalCents : null, d.id);
      }
      return await this.#format(await this.#docRow(c.id, kind, number), c);
    });
  }

  /** Issue a draft: post the journal entry. The bot must have the person's approval first. */
  async issue(clientRef, kind, number) {
    const k = KINDS[kind];
    const c = await this.ledger.getClient(clientRef);
    const d = await this.#docRow(c.id, kind, number);
    await this.ledger.checkLockDate(c.id, d.date, { action: "issue " + k.label.toLowerCase() });
    if (d.status === "issued") fail(`${k.label} ${d.number} is already issued`);
    if (d.status === "void") fail(`${k.label} ${d.number} is void; make a new ${k.label.toLowerCase()} instead`);
    const lines = await this.#docLines(d.id);
    const total = await this.#total(d.id);
    if (total <= 0 || !lines.length) fail(`${k.label} ${d.number} has no amounts`);
    if (kind === "invoice") {
      const ct = await this.db.get("SELECT credit_limit, block_on_credit_limit FROM contacts WHERE id=?", d.contact_id);
      if (ct && Number(ct.block_on_credit_limit) && ct.credit_limit != null) {
        const bal = await this.#contactBalances(c.id, d.contact_id, d.date);
        const exposure = Number(bal.they_owe || 0) + fromCents(total);
        if (exposure > Number(ct.credit_limit)) {
          fail("Credit limit reached for " + d.contact_name + ". Outstanding plus this invoice is " + money(toCents(exposure), c.currency) + ", limit is " + money(toCents(Number(ct.credit_limit)), c.currency) + ". Turn off blocking on the contact, raise the limit, or reduce the invoice.");
        }
      }
    }
    const control = (await this.db.get("SELECT code FROM accounts WHERE id=?", d.control_account_id)).code;

    let taxBasis = "none"; let taxAccount = "2310";
    const os = await this.db.get("SELECT tax_basis, sales_tax_account FROM org_settings WHERE client_id=?", c.id);
    if (os) { taxBasis = os.tax_basis || "none"; taxAccount = os.sales_tax_account || "2310"; }
    const taxTotal = (await this.db.get("SELECT COALESCE(SUM(tax_amount),0) AS t FROM document_lines WHERE document_id=?", d.id)).t || 0;
    const netOnly = (await this.db.get("SELECT COALESCE(SUM(amount),0) AS t FROM document_lines WHERE document_id=?", d.id)).t || 0;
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
          const calc = await computeLineTax(this.db, c.id, { amountCents: l.amount, taxRateId: l.tax_rate_id, taxMode: "exclusive", explicitTaxCents: lineTax });
          nonRecov = calc.nonRecoverableTaxCents;
          recoverableTaxTotal += calc.recoverableTaxCents;
        } else {
          recoverableTaxTotal += lineTax;
        }
        billPostingLines.push({ account: l.code, debit: fromCents(l.amount + nonRecov), description: l.description });
      }
    }
    if (recoverableTaxTotal > 0) {
      try { await this.ledger.getAccount(c.id, taxAccount); }
      catch (e) { await this.db.run("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)", c.id, taxAccount, "Sales tax / GST control", "liability"); }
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
    return await this.ledger.transaction(async () => {
      const draft = await this.ledger.createDraft(c.id, { date: d.date, memo: `${k.label} ${d.number} - ${d.contact_name}`, reference: d.number, lines: side });
      const posted = await this.ledger.postEntry(c.id, draft.entry_no);
      await this.db.run("UPDATE documents SET status='issued', journal_entry_id=?, issued_at=NOW() WHERE id=?", await this.#entryId(c.id, posted.entry_no), d.id);
      return { ...(await this.#format(await this.#docRow(c.id, kind, number), c)), journal_entry_detail: posted };
    });
  }

  /** Record money received for an invoice / paid for a bill. Posts the journal entry; part payments and FX realized gain/loss supported. */
  async recordPayment(clientRef, kind, number, { date, amount, foreign_amount, fx_rate, bank_account, reference = "", allow_overpayment = false }) {
    const k = KINDS[kind];
    const c = await this.ledger.getClient(clientRef);
    const d = await this.#docRow(c.id, kind, number);
    if (d.status === "draft") fail(`${k.label} ${d.number} is still a draft. Issue it first (after the person approves), then record the payment.`);
    if (d.status === "void") fail(`${k.label} ${d.number} is void, so no payment can be recorded against it`);
    checkDate(date);
    await this.ledger.checkLockDate(c.id, date, { action: "record payment" });
    if (date < d.date) fail("The payment date " + date + " is before the " + k.label.toLowerCase() + " date " + d.date);
    const latestCreditChange = (await this.db.get('SELECT MAX(dt) AS date FROM (SELECT COALESCE(removal_date,allocation_date) AS dt FROM credit_allocations WHERE document_id=? UNION ALL SELECT COALESCE(removal_date,allocation_date) FROM overpayment_allocations WHERE document_id=? UNION ALL SELECT COALESCE(removal_date,allocation_date) FROM advance_allocations WHERE document_id=?) AS t', d.id, d.id, d.id)).date;
    if (latestCreditChange && date < latestCreditChange) fail('The payment date cannot be before a credit allocation or removal already recorded for this document.');

    const isForeign = Boolean(d.currency && d.currency !== c.currency);
    const docFxRate = Number(d.fx_rate || 1);
    let cents, bankCents, payFxRate = 1, foreignCents = null, fxGainLossCents = 0;
    if (isForeign && (foreign_amount != null || fx_rate != null)) {
      const fx = await this.#resolveFxRate(c.id, c.currency, d.currency, date, fx_rate);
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

    const { outstanding } = await this.#outstanding(d);
    if (outstanding < 0) fail('The document balance is inconsistent; correct its allocations first.');
    const excess = Math.max(0, cents - outstanding);
    if (excess && allow_overpayment !== true) fail(`The payment ${money(cents, c.currency)} is more than the outstanding ${money(outstanding, c.currency)} on ${k.label.toLowerCase()} ${d.number}. Confirm the excess as an unallocated overpayment.`);
    const bank = await this.#bankAccount(c.id, bank_account);
    const control = (await this.db.get("SELECT code FROM accounts WHERE id=?", d.control_account_id)).code;
    const memo = `${kind === "invoice" ? "Payment received" : "Payment made"}: ${k.label} ${d.number} - ${d.contact_name}`;
    if (fxGainLossCents !== 0) await this.#ensureFxAccounts(c.id);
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
    return await this.ledger.transaction(async () => {
      const draft = await this.ledger.createDraft(c.id, { date, memo, reference: String(reference || d.number), lines: jl });
      const posted = await this.ledger.postEntry(c.id, draft.entry_no);
      const payment = await this.db.insert(
        "INSERT INTO document_payments (document_id, date, amount, bank_account_id, reference, journal_entry_id, fx_rate, foreign_amount_cents, fx_gain_loss_cents) VALUES (?,?,?,?,?,?,?,?,?)",
        d.id, date, cents, bank.id, String(reference || ""), await this.#entryId(c.id, posted.entry_no), payFxRate, foreignCents, fxGainLossCents
      );
      if (excess) await this.db.run('INSERT INTO payment_overpayments(payment_id,amount) VALUES(?,?)', payment.lastInsertRowid, excess);
      return {
        ...(await this.#format(await this.#docRow(c.id, kind, number), c)),
        payment_journal_entry: posted,
        ...(fxGainLossCents !== 0 ? { realized_fx_gain_loss: fromCents(fxGainLossCents) } : {}),
      };
    });
  }

  /** Reverse one payment without voiding its source document. */
  async reversePayment(clientRef, kind, number, { journal_entry, date, reason = '' }) {
    const c = await this.ledger.getClient(clientRef);
    const d = await this.#docRow(c.id, kind, number);
    if (d.status !== 'issued') fail('Only payments on an issued invoice or bill can be reversed.');
    const payment = (await this.#payments(d.id)).find(p => p.entry_no === Number(journal_entry));
    if (!payment) fail('Payment not found on this invoice or bill.');
    if (payment.reversed) fail('This payment has already been reversed.');
    checkDate(date);
    if (date < payment.date) fail('The reversal date cannot be before the payment date.');
    await this.ledger.checkLockDate(c.id, date, { action: 'reverse payment' });
    if (payment.overpayment_id) {
      const allocations = await this.db.all('SELECT allocation_date,removal_date FROM overpayment_allocations WHERE overpayment_id=?', payment.overpayment_id);
      if (allocations.some(a => !a.removal_date)) fail('Remove the overpayment allocations before reversing this payment.');
      if (allocations.some(a => a.removal_date > date)) fail('The reversal date cannot be before an overpayment allocation removal.');
    }
    const matched = (await this.db.get('SELECT 1 FROM journal_lines l JOIN bank_match_allocations m ON m.journal_line_id=l.id WHERE l.entry_id=? LIMIT 1', payment.entry_id)) ||
      (await this.db.get('SELECT 1 FROM journal_lines l JOIN bank_matches m ON m.journal_line_id=l.id WHERE l.entry_id=? LIMIT 1', payment.entry_id));
    if (matched) fail('Unmatch the bank statement before reversing this payment.');
    return await this.ledger.transaction(async () => {
      const reversal = await this.ledger.reverseEntry(c.id, payment.entry_no, { date, memo: `Reverse payment on ${KINDS[kind].label.toLowerCase()} ${d.number}${reason ? ': ' + String(reason).trim() : ''}` });
      return { ...(await this.#format(await this.#docRow(c.id, kind, number), c)), reversal_journal_entry: reversal };
    });
  }

  /** Void an invoice or bill. A draft is simply marked void. An issued one gets reversing journal entries (nothing is deleted). */
  async voidDocument(clientRef, kind, number, { date } = {}) {
    const k = KINDS[kind];
    const c = await this.ledger.getClient(clientRef);
    const d = await this.#docRow(c.id, kind, number);
    if (d.status === "void") fail(`${k.label} ${d.number} is already void`);
    if (await this.db.get('SELECT 1 FROM credit_allocations WHERE document_id=? AND (removal_date IS NULL OR removal_date>?) LIMIT 1', d.id, date || today())) fail('Remove all credit allocations on or before the void date before voiding this document.');
    if (await this.db.get('SELECT 1 FROM advance_allocations WHERE document_id=? AND (removal_date IS NULL OR removal_date>?) LIMIT 1', d.id, date || today())) fail('Remove all advance allocations before voiding this document.');
    if (await this.db.get('SELECT 1 FROM overpayment_allocations WHERE document_id=? AND (removal_date IS NULL OR removal_date>?) LIMIT 1', d.id, date || today())) fail('Remove all overpayment allocations before voiding this document.');
    const existingPayments = await this.#payments(d.id);
    if (existingPayments.some(p => p.overpayment_id && !p.reversed)) fail('Reverse the overpayment from payment history before voiding this document.');
    for (const p of existingPayments) {
      if (p.reversed) continue;
      const matched = (await this.db.get('SELECT 1 FROM journal_lines l JOIN bank_match_allocations m ON m.journal_line_id=l.id WHERE l.entry_id=? LIMIT 1', p.entry_id)) ||
        (await this.db.get('SELECT 1 FROM journal_lines l JOIN bank_matches m ON m.journal_line_id=l.id WHERE l.entry_id=? LIMIT 1', p.entry_id));
      if (matched) fail('Unmatch the bank statement before voiding this document.');
    }
    if (d.status === "draft") {
      await this.db.run("UPDATE documents SET status='void' WHERE id=?", d.id);
      return { kind, number: d.number, status: "void", note: "It was a draft, so no journal entry was needed." };
    }
    if (date) checkDate(date);
    let voidDate = date || today();
    if (voidDate < d.date) fail("The void date " + voidDate + " is before the " + k.label.toLowerCase() + " date " + d.date);
    voidDate = await this.ledger.checkLockDate(c.id, voidDate, { adjust: true, action: "void" });
    return await this.ledger.transaction(async () => {
      const reversedPayments = [];
      for (const p of await this.#payments(d.id)) {
        if (p.reversed) continue;
        const rev = await this.ledger.reverseEntry(c.id, p.entry_no, { date: voidDate < p.date ? p.date : voidDate, memo: `Void ${k.label.toLowerCase()} ${d.number}: reversal of payment (journal entry #${p.entry_no})` });
        reversedPayments.push(rev.entry_no);
      }
      const issueNo = await this.#entryNo(d.journal_entry_id);
      const already = await this.db.get("SELECT id, entry_no FROM journal_entries WHERE reverses_id=? AND status='posted'", d.journal_entry_id);
      const rev = already || await this.ledger.reverseEntry(c.id, issueNo, { date: voidDate, memo: `Void ${k.label.toLowerCase()} ${d.number}: reversal of journal entry #${issueNo}` });
      const revId = already ? already.id : await this.#entryId(c.id, rev.entry_no);
      await this.db.run("UPDATE documents SET status='void', void_entry_id=?, void_date=? WHERE id=?", revId, voidDate, d.id);
      return { ...(await this.#format(await this.#docRow(c.id, kind, number), c)), reversed_payment_entries: reversedPayments.length ? reversedPayments : undefined };
    });
  }

  async getDocument(clientRef, kind, number) {
    const c = await this.ledger.getClient(clientRef);
    return await this.#format(await this.#docRow(c.id, kind, number), c);
  }
  async listDocuments(clientRef, kind, { status, contact, from, to, outstanding_only } = {}) {
    const c = await this.ledger.getClient(clientRef);
    const where = ["d.client_id=?", "d.kind=?"], args = [c.id, kind];
    if (status) { where.push("d.status=?"); args.push(status); }
    if (contact) { const ct = await this.#contact(c, contact, kind); where.push("d.contact_id=?"); args.push(ct.id); }
    if (from) { where.push("d.date>=?"); args.push(checkDate(from)); }
    if (to) { where.push("d.date<=?"); args.push(checkDate(to)); }
    if (typeof outstanding_only === "string") outstanding_only = outstanding_only === "true" || outstanding_only === "1";
    const docNums = await this.db.all(`SELECT d.number FROM documents d WHERE ${where.join(" AND ")} ORDER BY d.date, d.id`, ...args);
    const rows = [];
    for (const r of docNums) {
      rows.push(await this.#format(await this.#docRow(c.id, kind, r.number), c));
    }
    const filtered = outstanding_only ? rows.filter((r) => r.status === "issued" && r.outstanding > 0) : rows;
    return filtered.map(({ lines, payments, ...r }) => {
      const payDates = (payments || []).filter((p) => !p.reversed).map((p) => p.date).filter(Boolean).sort();
      const paid_date = r.payment_status === "paid" && payDates.length ? payDates[payDates.length - 1] : undefined;
      return { ...r, line_count: lines.length, payment_count: payments.length, paid_date };
    });
  }

  async recordAdvance(clientRef, { kind, contact, date, amount, bank_account, reference = '' } = {}) {
    const c = await this.ledger.getClient(clientRef);
    if (!['invoice', 'bill'].includes(kind)) fail('Choose a customer or supplier advance.');
    checkDate(date); await this.ledger.checkLockDate(c.id, date, { action: 'record advance' });
    const cents = positiveCents(amount, 'advance amount');
    return await this.ledger.transaction(async () => {
      const party = await this.#contact(c, contact, kind, true);
      const bank = await this.#bankAccount(c.id, bank_account);
      const controlAcct = await this.#controlAccount(c.id, kind);
      const control = controlAcct.code;
      const lines = kind === 'invoice' ? [{ account: bank.code, debit: fromCents(cents) }, { account: control, credit: fromCents(cents) }] : [{ account: control, debit: fromCents(cents) }, { account: bank.code, credit: fromCents(cents) }];
      const draft = await this.ledger.createDraft(c.id, { date, memo: (kind === 'invoice' ? 'Customer advance: ' : 'Supplier advance: ') + party.name, reference: String(reference || ''), source_type: 'advance', lines });
      const entry = await this.ledger.postEntry(c.id, draft.entry_no);
      const { lastInsertRowid: id } = await this.db.insert(
        'INSERT INTO contact_advances(client_id,contact_id,kind,date,amount,bank_account_id,control_account_id,journal_entry_id,reference) VALUES(?,?,?,?,?,?,?,?,?)',
        c.id, party.id, kind, date, cents, bank.id, controlAcct.id, await this.#entryId(c.id, entry.entry_no), String(reference || '')
      );
      return { id: Number(id), kind, contact: party.name, date, amount: fromCents(cents), journal_entry: entry.entry_no };
    });
  }
  async listAdvances(clientRef, { kind } = {}) {
    const c = await this.ledger.getClient(clientRef);
    if (kind && !['invoice', 'bill'].includes(kind)) fail('Invalid advance kind.');
    const where = ["a.client_id=?"];
    const params = [c.id];
    if (kind) { where.push("a.kind=?"); params.push(kind); }
    const rows = await this.db.all(`SELECT a.*,ct.name AS contact,e.entry_no FROM contact_advances a JOIN contacts ct ON ct.id=a.contact_id JOIN journal_entries e ON e.id=a.journal_entry_id WHERE ${where.join(" AND ")} ORDER BY a.date,a.id`, ...params);
    const out = [];
    for (const a of rows) {
      const allocations = await this.db.all('SELECT x.id,x.amount,x.allocation_date,x.removal_date,d.number AS document FROM advance_allocations x JOIN documents d ON d.id=x.document_id WHERE x.advance_id=? ORDER BY x.id', a.id);
      const reversal = await this.db.get("SELECT entry_no,date FROM journal_entries WHERE reverses_id=? AND status='posted' LIMIT 1", a.journal_entry_id);
      out.push({ id: a.id, kind: a.kind, contact: a.contact, date: a.date, amount: fromCents(a.amount), currency: c.currency, reference: a.reference, journal_entry: a.entry_no, reversed: !!reversal, reversal_date: reversal?.date, available: reversal ? 0 : fromCents(a.amount - allocations.filter(x => !x.removal_date).reduce((sum, x) => sum + x.amount, 0)), allocations: allocations.map(x => ({ ...x, amount: fromCents(x.amount) })) });
    }
    return out;
  }
  async allocateAdvance(clientRef, { id, document, amount, date } = {}) {
    const c = await this.ledger.getClient(clientRef), effective = checkDate(date || today());
    if (effective > today()) fail('The allocation date cannot be in the future.');
    await this.ledger.checkLockDate(c.id, effective, { action: 'allocate advance' });
    return await this.ledger.transaction(async () => {
      const a = await this.db.get('SELECT * FROM contact_advances WHERE id=? AND client_id=?', Number(id), c.id);
      if (!a || await this.#reversed(a.journal_entry_id)) fail('Advance not found or already reversed.');
      const d = await this.#docRow(c.id, a.kind, document);
      if (d.status !== 'issued' || d.contact_id !== a.contact_id) fail('Choose an issued document for the same contact.');
      const control = (await this.db.get('SELECT code FROM accounts WHERE id=?', d.control_account_id))?.code;
      if (control !== KINDS[a.kind].control) fail('The advance and document use different control accounts.');
      if (effective < a.date || effective < d.date) fail('Allocation cannot predate the advance or document.');
      const later = (await this.db.get(`SELECT MAX(dt) AS date FROM (SELECT date AS dt FROM document_payments WHERE document_id=? UNION ALL SELECT COALESCE(removal_date,allocation_date) FROM credit_allocations WHERE document_id=? UNION ALL SELECT COALESCE(removal_date,allocation_date) FROM overpayment_allocations WHERE document_id=? UNION ALL SELECT COALESCE(removal_date,allocation_date) FROM advance_allocations WHERE document_id=? OR advance_id=?) AS t`, d.id, d.id, d.id, d.id, a.id)).date;
      if (later && effective < later) fail('The allocation date cannot precede a later payment or allocation.');
      const used = (await this.db.get('SELECT COALESCE(SUM(amount),0) AS n FROM advance_allocations WHERE advance_id=? AND removal_date IS NULL', a.id)).n;
      const cents = positiveCents(amount, 'allocation amount');
      if (cents > a.amount - used) fail('Allocation exceeds the available advance.');
      if (cents > (await this.#outstanding(d)).outstanding) fail('Allocation exceeds the document outstanding balance.');
      const result = await this.db.insert('INSERT INTO advance_allocations(client_id,advance_id,document_id,amount,allocation_date) VALUES(?,?,?,?,?)', c.id, a.id, d.id, cents, effective);
      return { id: Number(result.lastInsertRowid), date: effective, amount: fromCents(cents) };
    });
  }
  async removeAdvanceAllocation(clientRef, { id, date } = {}) {
    const c = await this.ledger.getClient(clientRef), effective = checkDate(date || today());
    if (effective > today()) fail('The removal date cannot be in the future.');
    await this.ledger.checkLockDate(c.id, effective, { action: 'remove advance allocation' });
    return await this.ledger.transaction(async () => {
      const a = await this.db.get('SELECT * FROM advance_allocations WHERE id=? AND client_id=?', Number(id), c.id);
      if (!a || a.removal_date) fail('Active advance allocation not found.');
      if (effective < a.allocation_date) fail('Removal cannot predate allocation.');
      const later = (await this.db.get(`SELECT MAX(dt) AS date FROM (SELECT date AS dt FROM document_payments WHERE document_id=? UNION ALL SELECT COALESCE(removal_date,allocation_date) FROM credit_allocations WHERE document_id=? UNION ALL SELECT COALESCE(removal_date,allocation_date) FROM overpayment_allocations WHERE document_id=? UNION ALL SELECT COALESCE(removal_date,allocation_date) FROM advance_allocations WHERE (document_id=? OR advance_id=?) AND id<>?) AS t`, a.document_id, a.document_id, a.document_id, a.document_id, a.advance_id, a.id)).date;
      if (later && effective < later) fail('The removal date cannot precede a later payment or allocation.');
      await this.db.run('UPDATE advance_allocations SET removal_date=? WHERE id=?', effective, a.id);
      return { id: a.id, removal_date: effective };
    });
  }
  async reverseAdvance(clientRef, { id, date, reason = '' } = {}) {
    const c = await this.ledger.getClient(clientRef), effective = checkDate(date || today());
    await this.ledger.checkLockDate(c.id, effective, { action: 'reverse advance' });
    return await this.ledger.transaction(async () => {
      const a = await this.db.get('SELECT * FROM contact_advances WHERE id=? AND client_id=?', Number(id), c.id);
      if (!a || await this.#reversed(a.journal_entry_id)) fail('Advance not found or already reversed.');
      if (effective < a.date) fail('Reversal cannot predate the advance.');
      const allocations = await this.db.all('SELECT allocation_date,removal_date FROM advance_allocations WHERE advance_id=?', a.id);
      if (allocations.some(x => !x.removal_date)) fail('Remove advance allocations before reversing.');
      if (allocations.some(x => x.removal_date > effective)) fail('Reversal cannot predate allocation removal.');
      const matched = (await this.db.get('SELECT 1 FROM journal_lines l JOIN bank_match_allocations m ON m.journal_line_id=l.id WHERE l.entry_id=? LIMIT 1', a.journal_entry_id)) ||
        (await this.db.get('SELECT 1 FROM journal_lines l JOIN bank_matches m ON m.journal_line_id=l.id WHERE l.entry_id=? LIMIT 1', a.journal_entry_id));
      if (matched) fail('Unmatch the bank statement before reversing this advance.');
      const entry = await this.ledger.reverseEntry(c.id, await this.#entryNo(a.journal_entry_id), { date: effective, memo: 'Reverse advance #' + a.id + (reason ? ': ' + String(reason).trim() : '') });
      return { id: a.id, reversal_entry: entry.entry_no, date: effective };
    });
  }

  async listOverpayments(clientRef, { kind } = {}) {
    const c = await this.ledger.getClient(clientRef);
    if (kind && !['invoice', 'bill'].includes(kind)) fail('Invalid document kind.');
    const where = ["d.client_id=?"];
    const params = [c.id];
    if (kind) { where.push("d.kind=?"); params.push(kind); }
    const rows = await this.db.all(`SELECT o.id,o.amount,p.date,d.kind,d.number,ct.name AS contact,p.journal_entry_id FROM payment_overpayments o JOIN document_payments p ON p.id=o.payment_id JOIN documents d ON d.id=p.document_id JOIN contacts ct ON ct.id=d.contact_id WHERE ${where.join(" AND ")} ORDER BY p.date,o.id`, ...params);
    const out = [];
    for (const o of rows) {
      if (await this.#reversed(o.journal_entry_id)) continue;
      const allocations = await this.db.all(`SELECT a.id,a.amount,a.allocation_date,a.removal_date,d.number AS document FROM overpayment_allocations a JOIN documents d ON d.id=a.document_id WHERE a.overpayment_id=? ORDER BY a.id`, o.id);
      const available = o.amount - allocations.filter(a => !a.removal_date).reduce((sum, a) => sum + a.amount, 0);
      out.push({ id: o.id, kind: o.kind, contact: o.contact, number: o.number, date: o.date, currency: c.currency, amount: fromCents(o.amount), available: fromCents(available), allocations: allocations.map(a => ({ ...a, amount: fromCents(a.amount) })) });
    }
    return out;
  }
  async allocateOverpayment(clientRef, { id, document, amount, date } = {}) {
    const c = await this.ledger.getClient(clientRef), effective = checkDate(date || today());
    if (effective > today()) fail('The allocation date cannot be in the future.');
    await this.ledger.checkLockDate(c.id, effective, { action: 'allocate overpayment' });
    return await this.ledger.transaction(async () => {
      const source = await this.db.get(`SELECT o.*,p.date,p.journal_entry_id,d.kind,d.contact_id,d.client_id,d.control_account_id FROM payment_overpayments o JOIN document_payments p ON p.id=o.payment_id JOIN documents d ON d.id=p.document_id WHERE o.id=? AND d.client_id=?`, Number(id), c.id);
      if (!source || await this.#reversed(source.journal_entry_id)) fail('Overpayment not found or its payment has been reversed.');
      const d = await this.#docRow(c.id, source.kind, document);
      if (d.status !== 'issued' || d.contact_id !== source.contact_id) fail('Choose an issued document for the same contact.');
      if (d.control_account_id !== source.control_account_id) fail('The overpayment and document use different control accounts.');
      if (effective < source.date || effective < d.date) fail('The allocation date cannot be before the payment or document date.');
      const latest = (await this.db.get(`SELECT MAX(dt) AS date FROM (SELECT date AS dt FROM document_payments WHERE document_id=? UNION ALL SELECT allocation_date FROM credit_allocations WHERE document_id=? UNION ALL SELECT removal_date FROM credit_allocations WHERE document_id=? AND removal_date IS NOT NULL UNION ALL SELECT allocation_date FROM overpayment_allocations WHERE document_id=? OR overpayment_id=? UNION ALL SELECT removal_date FROM overpayment_allocations WHERE (document_id=? OR overpayment_id=?) AND removal_date IS NOT NULL) AS t`, d.id, d.id, d.id, d.id, source.id, d.id, source.id)).date;
      const laterAdvance = (await this.db.get('SELECT MAX(COALESCE(removal_date,allocation_date)) AS date FROM advance_allocations WHERE document_id=?', d.id)).date;
      if ((latest && effective < latest) || (laterAdvance && effective < laterAdvance)) fail('The allocation date cannot be before a later payment or allocation.');
      const used = (await this.db.get('SELECT COALESCE(SUM(amount),0) AS n FROM overpayment_allocations WHERE overpayment_id=? AND removal_date IS NULL', source.id)).n;
      const cents = positiveCents(amount, 'allocation amount');
      if (cents > source.amount - used) fail('The allocation exceeds the available overpayment.');
      if (cents > (await this.#outstanding(d)).outstanding) fail('The allocation exceeds the document outstanding balance.');
      const result = await this.db.insert('INSERT INTO overpayment_allocations(client_id,overpayment_id,document_id,amount,allocation_date) VALUES(?,?,?,?,?)', c.id, source.id, d.id, cents, effective);
      return { id: Number(result.lastInsertRowid), amount: fromCents(cents), date: effective };
    });
  }
  async removeOverpaymentAllocation(clientRef, { id, date } = {}) {
    const c = await this.ledger.getClient(clientRef), effective = checkDate(date || today());
    if (effective > today()) fail('The removal date cannot be in the future.');
    await this.ledger.checkLockDate(c.id, effective, { action: 'remove overpayment allocation' });
    return await this.ledger.transaction(async () => {
      const a = await this.db.get('SELECT * FROM overpayment_allocations WHERE id=? AND client_id=?', Number(id), c.id);
      if (!a || a.removal_date) fail('Active overpayment allocation not found.');
      if (effective < a.allocation_date) fail('The removal date cannot be before the allocation date.');
      const later = (await this.db.get(`SELECT MAX(dt) AS date FROM (SELECT date AS dt FROM document_payments WHERE document_id=? UNION ALL SELECT allocation_date FROM overpayment_allocations WHERE document_id=? AND id<>? UNION ALL SELECT allocation_date FROM credit_allocations WHERE document_id=?) AS t`, a.document_id, a.document_id, a.id, a.document_id)).date;
      const laterAdvance = (await this.db.get('SELECT MAX(COALESCE(removal_date,allocation_date)) AS date FROM advance_allocations WHERE document_id=?', a.document_id)).date;
      if ((later && effective < later) || (laterAdvance && effective < laterAdvance)) fail('The removal date cannot be before a later payment or allocation.');
      await this.db.run('UPDATE overpayment_allocations SET removal_date=? WHERE id=?', effective, a.id);
      return { id: a.id, removal_date: effective };
    });
  }

  async allocateCredit(clientRef, { kind, number, document, amount, date } = {}) {
    const c = await this.ledger.getClient(clientRef);
    if (!['sales', 'purchase'].includes(kind)) fail('Invalid credit note kind');
    const effective = checkDate(date || today());
    if (effective > today()) fail('The allocation date cannot be in the future.');
    await this.ledger.checkLockDate(c.id, effective, { action: 'allocate credit' });
    return await this.ledger.transaction(async () => {
      const cn = await this.db.get('SELECT * FROM credit_notes WHERE client_id=? AND kind=? AND lower(number)=lower(?)', c.id, kind, String(number || '').trim());
      if (!cn || cn.status !== 'issued') fail('Choose an issued credit note.');
      const d = await this.#docRow(c.id, kind === 'sales' ? 'invoice' : 'bill', document);
      if (d.status !== 'issued') fail('Choose an issued invoice or bill.');
      if (d.contact_id !== cn.contact_id) fail('The credit note and document must belong to the same contact.');
      const control = (await this.db.get('SELECT code FROM accounts WHERE id=?', d.control_account_id))?.code;
      if (control !== (kind === 'sales' ? '1100' : '2000')) fail('The document and credit note use different control accounts.');
      if (effective < cn.date || effective < d.date) fail('The allocation date cannot be before the credit note or document date.');
      const laterDoc = (await this.db.get('SELECT MAX(date) AS date FROM (SELECT date FROM document_payments WHERE document_id=? UNION ALL SELECT allocation_date FROM credit_allocations WHERE document_id=? UNION ALL SELECT removal_date FROM credit_allocations WHERE document_id=? AND removal_date IS NOT NULL) AS t', d.id, d.id, d.id)).date;
      const laterCredit = (await this.db.get('SELECT MAX(COALESCE(removal_date,allocation_date)) AS date FROM credit_allocations WHERE credit_note_id=?', cn.id)).date;
      const laterOver = (await this.db.get('SELECT MAX(COALESCE(removal_date,allocation_date)) AS date FROM overpayment_allocations WHERE document_id=?', d.id)).date;
      const laterAdvance = (await this.db.get('SELECT MAX(COALESCE(removal_date,allocation_date)) AS date FROM advance_allocations WHERE document_id=?', d.id)).date;
      if ((laterAdvance && effective < laterAdvance) || (laterOver && effective < laterOver) || (laterDoc && effective < laterDoc) || (laterCredit && effective < laterCredit)) fail('The allocation date cannot be before a payment or allocation already recorded for this document or credit note.');
      const cents = positiveCents(amount, 'allocation amount');
      const total = (await this.db.get('SELECT COALESCE(SUM(amount + COALESCE(tax_amount,0)),0) AS n FROM credit_note_lines WHERE credit_note_id=?', cn.id)).n;
      const used = (await this.db.get('SELECT COALESCE(SUM(amount),0) AS n FROM credit_allocations WHERE credit_note_id=? AND removal_date IS NULL', cn.id)).n;
      if (cents > total - used) fail('The allocation exceeds the credit note’s available balance.');
      const remaining = (await this.#outstanding(d)).outstanding;
      if (cents > remaining) fail('The allocation exceeds the document’s outstanding balance.');
      const id = Number((await this.db.insert('INSERT INTO credit_allocations(client_id,credit_note_id,document_id,amount,allocation_date) VALUES(?,?,?,?,?)', c.id, cn.id, d.id, cents, effective)).lastInsertRowid);
      return { id, amount: fromCents(cents), date: effective, document: d.number, credit_note: cn.number };
    });
  }
  async removeCreditAllocation(clientRef, { id, date } = {}) {
    const c = await this.ledger.getClient(clientRef);
    const effective = checkDate(date || today());
    if (effective > today()) fail('The removal date cannot be in the future.');
    await this.ledger.checkLockDate(c.id, effective, { action: 'remove credit allocation' });
    return await this.ledger.transaction(async () => {
      const a = await this.db.get('SELECT * FROM credit_allocations WHERE id=? AND client_id=?', Number(id), c.id);
      if (!a || a.removal_date) fail('Active allocation not found.');
      if (effective < a.allocation_date) fail('The removal date cannot be before the allocation date.');
      await this.db.run('UPDATE credit_allocations SET removal_date=? WHERE id=?', effective, a.id);
      return { id: a.id, removal_date: effective };
    });
  }

  // ---------- ageing ----------
  async ageing(clientRef, kind, { as_of } = {}) {
    const k = KINDS[kind];
    const c = await this.ledger.getClient(clientRef);
    const asOf = as_of ? checkDate(as_of) : today();
    const docs = await this.db.all("SELECT d.*, ct.name AS contact_name FROM documents d JOIN contacts ct ON ct.id = d.contact_id WHERE d.client_id=? AND d.kind=? AND d.date<=? ORDER BY ct.name, d.date, d.id",
      c.id, kind, asOf);
    const zero = () => Object.fromEntries(AGEING_BUCKETS.map(([b]) => [b, 0]));
    const groups = new Map();
    const totals = zero();
    let grand = 0;
    for (const d of docs) {
      // A document voided on or before the as-of date no longer counts; one voided later still counts as of that date.
      if (d.status === "draft") continue;
      if (d.status === "void" && (!d.void_date || d.void_date <= asOf)) continue;
      const { total, paid, outstanding } = await this.#outstanding({ ...d, status: "issued" }, asOf);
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
    for (const cn of await this.#unallocatedCredits(c.id, asOf, null, kind === 'invoice' ? 'sales' : 'purchase')) {
      const days = dayNumber(asOf) - dayNumber(cn.date);
      const bucket = days <= 0 ? 'not_yet_due' : days <= 30 ? 'days_1_30' : days <= 60 ? 'days_31_60' : days <= 90 ? 'days_61_90' : 'over_90';
      if (!groups.has(cn.contact_id)) groups.set(cn.contact_id, { [k.party.toLowerCase()]: cn.contact_name, documents: [], ...zero(), total: 0 });
      const g = groups.get(cn.contact_id), outstanding = -cn.remaining;
      g.documents.push({ number: cn.number, type: 'credit_note', date: cn.date, days_overdue: Math.max(0, days), total: fromCents(outstanding), paid: 0, outstanding: fromCents(outstanding), bucket: AGEING_BUCKETS.find(([b]) => b === bucket)[1] });
      g[bucket] += outstanding; totals[bucket] += outstanding; g.total += outstanding; grand += outstanding;
    }
    for (const over of await this.#unallocatedOverpayments(c.id, asOf, null, kind)) {
      const days = dayNumber(asOf) - dayNumber(over.date);
      const bucket = days <= 0 ? 'not_yet_due' : days <= 30 ? 'days_1_30' : days <= 60 ? 'days_31_60' : days <= 90 ? 'days_61_90' : 'over_90';
      if (!groups.has(over.contact_id)) groups.set(over.contact_id, { [k.party.toLowerCase()]: over.contact_name, documents: [], ...zero(), total: 0 });
      const g = groups.get(over.contact_id), amount = -over.remaining;
      g.documents.push({ number: 'Overpayment on ' + over.number, type: 'overpayment', date: over.date, days_overdue: Math.max(0, days), total: fromCents(amount), paid: 0, outstanding: fromCents(amount), bucket: AGEING_BUCKETS.find(([b]) => b === bucket)[1] });
      g[bucket] += amount; totals[bucket] += amount; g.total += amount; grand += amount;
    }
    for (const advance of await this.#unallocatedAdvances(c.id, asOf, null, kind)) {
      const days = dayNumber(asOf) - dayNumber(advance.date);
      const bucket = days <= 0 ? 'not_yet_due' : days <= 30 ? 'days_1_30' : days <= 60 ? 'days_31_60' : days <= 90 ? 'days_61_90' : 'over_90';
      if (!groups.has(advance.contact_id)) groups.set(advance.contact_id, { [k.party.toLowerCase()]: advance.contact_name, documents: [], ...zero(), total: 0 });
      const g = groups.get(advance.contact_id), amount = -advance.remaining;
      g.documents.push({ number: 'Advance #' + advance.id, type: 'advance', date: advance.date, days_overdue: Math.max(0, days), total: fromCents(amount), paid: 0, outstanding: fromCents(amount), bucket: AGEING_BUCKETS.find(([b]) => b === bucket)[1] });
      g[bucket] += amount; totals[bucket] += amount; g.total += amount; grand += amount;
    }
    const conv = (o) => Object.fromEntries(AGEING_BUCKETS.map(([b]) => [b, fromCents(o[b])]));
    // Compare with the control account balance in the ledger, so differences (e.g. manual journal entries to AR/AP) are visible.
    let ledgerBalance;
    if (await this.db.get("SELECT 1 FROM accounts WHERE client_id=? AND code=?", c.id, k.control)) {
      const tb = await this.ledger.trialBalance(c.id, { as_of: asOf });
      const row = tb.rows.find((r) => r.code === k.control);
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
