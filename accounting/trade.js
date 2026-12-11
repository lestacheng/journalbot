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
    const docs = this.db.prepare("SELECT d.*, (SELECT COALESCE(SUM(amount),0) FROM document_lines WHERE document_id=d.id) AS total, (SELECT COALESCE(SUM(amount),0) FROM document_payments WHERE document_id=d.id) AS paid FROM documents d WHERE d.client_id=? AND d.contact_id=? AND d.status='issued'").all(clientId, contactId);
    let they_owe = 0, you_owe = 0, overdue = 0;
    for (const d of docs) {
      const outstanding = Math.max(0, Number(d.total || 0) - Number(d.paid || 0));
      if (!outstanding) continue;
      if (d.kind === "invoice") { they_owe += outstanding; if (d.due_date && asOf && d.due_date < asOf) overdue += outstanding; }
      else if (d.kind === "bill") you_owe += outstanding;
    }
    return { they_owe: fromCents(they_owe), you_owe: fromCents(you_owe), overdue: fromCents(overdue) };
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
    const invoices = this.db.prepare("SELECT d.number, d.date, d.due_date, d.status, d.kind, (SELECT COALESCE(SUM(amount),0) FROM document_lines WHERE document_id=d.id) AS total_cents, (SELECT COALESCE(SUM(amount),0) FROM document_payments WHERE document_id=d.id) AS paid_cents FROM documents d WHERE d.client_id=? AND d.contact_id=? ORDER BY d.date DESC, d.id DESC LIMIT 100").all(c.id, row.id).map((d) => ({
      kind: d.kind, number: d.number, date: d.date, due_date: d.due_date, status: d.status,
      total: fromCents(d.total_cents), paid: fromCents(d.paid_cents),
      outstanding: d.status === "issued" ? fromCents(Math.max(0, d.total_cents - d.paid_cents)) : 0,
    }));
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
      for (const [table, col] of [["documents","contact_id"],["quotes","contact_id"],["purchase_orders","contact_id"],["credit_notes","contact_id"],["projects","contact_id"],["bank_rules","contact_id"],["contact_people","contact_id"]]) {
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
  #reversed(entryId) {
    return !!this.db.prepare("SELECT 1 FROM journal_entries WHERE reverses_id=? AND status='posted'").get(entryId);
  }
  #docLines(docId) {
    return this.db.prepare(`SELECT dl.line_no, dl.description, a.code, a.name AS account, dl.amount FROM document_lines dl
      JOIN accounts a ON a.id = dl.account_id WHERE dl.document_id=? ORDER BY dl.line_no`).all(docId);
  }
  #payments(docId) {
    return this.db.prepare(`SELECT p.id, p.date, p.amount, p.reference, a.code, a.name AS bank, e.entry_no, e.id AS entry_id
      FROM document_payments p JOIN accounts a ON a.id = p.bank_account_id JOIN journal_entries e ON e.id = p.journal_entry_id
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
    const paid = this.#payments(doc.id).filter((p) => !p.reversed && (!asOf || p.date <= asOf)).reduce((s, p) => s + p.amount, 0);
    return { total, paid, outstanding: total - paid };
  }
  #format(doc, client) {
    const k = KINDS[doc.kind];
    const lines = this.#docLines(doc.id);
    const payments = this.#payments(doc.id);
    const { total, paid, outstanding } = this.#outstanding(doc);
    let payment_status;
    if (doc.status === "issued") payment_status = outstanding === 0 ? "paid" : paid > 0 ? "partly paid" : "unpaid";
    const control = doc.control_account_id ? this.db.prepare("SELECT code, name FROM accounts WHERE id=?").get(doc.control_account_id) : null;
    return {
      kind: doc.kind, number: doc.number, [k.party.toLowerCase()]: doc.contact_name,
      date: doc.date, due_date: doc.due_date || undefined, memo: doc.memo || undefined, status: doc.status, payment_status,
      lines: lines.map((l) => ({ description: l.description || undefined, account: `${l.code} ${l.account}`, amount: fromCents(l.amount), tax_rate_id: l.tax_rate_id || undefined, tax_amount: fromCents(l.tax_amount || 0) })),
      tax_mode: doc.tax_mode || "none",
      subtotal: fromCents(lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0)),
      tax_total: fromCents(lines.reduce((sum, l) => sum + (Number(l.tax_amount) || 0), 0)),
      total: fromCents(total), paid: fromCents(paid), outstanding: doc.status === "draft" ? undefined : fromCents(doc.status === "void" ? 0 : outstanding), currency: client.currency,
      control_account: control ? `${control.code} ${control.name}` : undefined,
      journal_entry: this.#entryNo(doc.journal_entry_id), void_journal_entry: this.#entryNo(doc.void_entry_id), void_date: doc.void_date || undefined,
      payments: payments.map((p) => ({ date: p.date, amount: fromCents(p.amount), bank_account: `${p.code} ${p.bank}`, reference: p.reference || undefined,
        journal_entry: p.entry_no, reversed: p.reversed ? true : undefined })),
    };
  }
  #nextNumber(clientId, kind) {
    const prefix = KINDS[kind].prefix;
    let max = 0;
    for (const r of this.db.prepare("SELECT number FROM documents WHERE client_id=? AND kind=?").all(clientId, kind)) {
      const m = new RegExp(`^${prefix}(\\d+)$`, "i").exec(r.number);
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
  #writeDocLines(clientId, kind, docId, lines) {
    const k = KINDS[kind];
    if (!Array.isArray(lines) || lines.length < 1) fail(`${an(k.label)} ${k.label.toLowerCase()} needs at least one line (description, ${k.lineType} account, amount)`);
    this.db.prepare("DELETE FROM document_lines WHERE document_id=?").run(docId);
    let hasTaxCols = false; try { const cols = this.db.prepare("PRAGMA table_info(document_lines)").all().map(c => c.name); hasTaxCols = cols.includes("tax_amount"); } catch (e) {}
    const ins = hasTaxCols
      ? this.db.prepare("INSERT INTO document_lines (document_id, line_no, description, account_id, amount, tax_rate_id, tax_amount) VALUES (?,?,?,?,?,?,?)")
      : this.db.prepare("INSERT INTO document_lines (document_id, line_no, description, account_id, amount) VALUES (?,?,?,?,?)");
    lines.forEach((l, i) => {
      const a = this.#account(clientId, l.account, k.lineType);
      if (!a.active) fail(`Account ${a.code} ${a.name} is inactive`);
      if (a.type !== k.lineType) fail(`Line ${i + 1}: ${a.code} ${a.name} is ${an(a.type)} ${a.type} account. ${k.label} lines should use ${an(k.lineType)} ${k.lineType} account.`);
      const amt = positiveCents(l.amount, `amount on line ${i + 1}`);
      let taxCents = 0; let taxRateId = null;
      let taxBasis = "none";
      try { const os = this.db.prepare("SELECT tax_basis FROM org_settings WHERE client_id=?").get(clientId); taxBasis = (os && os.tax_basis) || "none"; } catch (e) {}
      if (hasTaxCols && taxBasis !== "none") {
        taxRateId = l.tax_rate_id ? Number(l.tax_rate_id) : null;
        if (l.tax_amount != null && l.tax_amount !== "") taxCents = Math.max(0, Math.round(Number(l.tax_amount) * 100));
      }
      if (hasTaxCols) ins.run(docId, i + 1, String(l.description || ""), a.id, amt, taxRateId, taxCents);
      else ins.run(docId, i + 1, String(l.description || ""), a.id, amt);
    });
  }

  /** Create a DRAFT invoice or bill. Nothing is posted to the journal until it is issued. */
  createDraft(clientRef, kind, { contact, number, date, due_date, memo = "", lines, control_account, tax_mode }) {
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
      let hasTaxMode = false; try { hasTaxMode = this.db.prepare("PRAGMA table_info(documents)").all().map(c => c.name).includes("tax_mode"); } catch (e) {}
      const { lastInsertRowid } = hasTaxMode
        ? this.db.prepare("INSERT INTO documents (client_id, kind, number, contact_id, date, due_date, memo, control_account_id, tax_mode) VALUES (?,?,?,?,?,?,?,?,?)")
            .run(c.id, kind, number, ct.id, date, due_date || null, String(memo || ""), control.id, taxMode)
        : this.db.prepare("INSERT INTO documents (client_id, kind, number, contact_id, date, due_date, memo, control_account_id) VALUES (?,?,?,?,?,?,?,?)")
            .run(c.id, kind, number, ct.id, date, due_date || null, String(memo || ""), control.id);
      this.#writeDocLines(c.id, kind, Number(lastInsertRowid), lines);
      return { ...this.#format(this.#docRow(c.id, kind, number), c),
        next_step: `This is a draft, so nothing is in the books yet. Show it to the person; call ${kind === "invoice" ? "issue_invoice" : "issue_bill"} only after they approve.` };
    });
  }
  updateDraft(clientRef, kind, number, { contact, date, due_date, memo, lines, control_account, tax_mode }) {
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
      if (tax_mode !== undefined) {
        let tm = String(tax_mode || "none").toLowerCase();
        if (tm === "tax exclusive" || tm === "exclusive") tm = "exclusive";
        else if (tm === "tax inclusive" || tm === "inclusive") tm = "inclusive";
        else if (tm === "no tax" || tm === "none") tm = "none";
        try { this.db.prepare("UPDATE documents SET tax_mode=? WHERE id=?").run(tm, d.id); } catch (e) {}
      }
      if (control_account !== undefined) { const ctl = this.#controlAccount(c.id, kind, control_account); this.db.prepare("UPDATE documents SET control_account_id=? WHERE id=?").run(ctl.id, d.id); }
      if (lines !== undefined) this.#writeDocLines(c.id, kind, d.id, lines);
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
    if (taxBasis === "none") taxTotal = 0;
    let netOnly = 0;
    try { netOnly = this.db.prepare("SELECT COALESCE(SUM(amount),0) AS t FROM document_lines WHERE document_id=?").get(d.id).t || 0; } catch (e) { netOnly = Math.max(0, total - taxTotal); }
    const gross = netOnly + taxTotal;
    if (taxTotal > 0) {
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
          ...lines.map((l) => ({ account: l.code, debit: fromCents(l.amount), description: l.description })),
          ...(taxTotal > 0 ? [{ account: taxAccount, debit: fromCents(taxTotal), description: "Purchase tax" }] : []),
          { account: control, credit: fromCents(gross), description: d.contact_name },
        ];
    return this.ledger.transaction(() => {
      const draft = this.ledger.createDraft(c.id, { date: d.date, memo: `${k.label} ${d.number} - ${d.contact_name}`, reference: d.number, lines: side });
      const posted = this.ledger.postEntry(c.id, draft.entry_no);
      this.db.prepare("UPDATE documents SET status='issued', journal_entry_id=?, issued_at=datetime('now') WHERE id=?").run(this.#entryId(c.id, posted.entry_no), d.id);
      return { ...this.#format(this.#docRow(c.id, kind, number), c), journal_entry_detail: posted };
    });
  }

  /** Record money received for an invoice / paid for a bill. Posts the journal entry; part payments allowed. */
  recordPayment(clientRef, kind, number, { date, amount, bank_account, reference = "" }) {
    const k = KINDS[kind];
    const c = this.ledger.getClient(clientRef);
    const d = this.#docRow(c.id, kind, number);
    if (d.status === "draft") fail(`${k.label} ${d.number} is still a draft. Issue it first (after the person approves), then record the payment.`);
    if (d.status === "void") fail(`${k.label} ${d.number} is void, so no payment can be recorded against it`);
    checkDate(date);
    this.ledger.checkLockDate(c.id, date, { action: "record payment" });
    if (date < d.date) fail("The payment date " + date + " is before the " + k.label.toLowerCase() + " date " + d.date);
    const cents = positiveCents(amount, "payment amount");
    const { outstanding } = this.#outstanding(d);
    if (cents > outstanding) fail(`The payment ${money(cents, c.currency)} is more than the outstanding ${money(outstanding, c.currency)} on ${k.label.toLowerCase()} ${d.number}`);
    const bank = this.#bankAccount(c.id, bank_account);
    const control = this.db.prepare("SELECT code FROM accounts WHERE id=?").get(d.control_account_id).code;
    const memo = `${kind === "invoice" ? "Payment received" : "Payment made"}: ${k.label} ${d.number} - ${d.contact_name}`;
    const jl = kind === "invoice"
      ? [{ account: bank.code, debit: fromCents(cents), description: d.contact_name }, { account: control, credit: fromCents(cents), description: d.number }]
      : [{ account: control, debit: fromCents(cents), description: d.number }, { account: bank.code, credit: fromCents(cents), description: d.contact_name }];
    return this.ledger.transaction(() => {
      const draft = this.ledger.createDraft(c.id, { date, memo, reference: String(reference || d.number), lines: jl });
      const posted = this.ledger.postEntry(c.id, draft.entry_no);
      this.db.prepare("INSERT INTO document_payments (document_id, date, amount, bank_account_id, reference, journal_entry_id) VALUES (?,?,?,?,?,?)")
        .run(d.id, date, cents, bank.id, String(reference || ""), this.#entryId(c.id, posted.entry_no));
      return { ...this.#format(this.#docRow(c.id, kind, number), c), payment_journal_entry: posted };
    });
  }

  /** Void an invoice or bill. A draft is simply marked void. An issued one gets reversing journal entries (nothing is deleted). */
  voidDocument(clientRef, kind, number, { date } = {}) {
    const k = KINDS[kind];
    const c = this.ledger.getClient(clientRef);
    const d = this.#docRow(c.id, kind, number);
    if (d.status === "void") fail(`${k.label} ${d.number} is already void`);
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
