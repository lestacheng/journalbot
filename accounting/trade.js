// Sales invoices, supplier bills, contacts, and receivables / payables ageing.
//
// Rules (same spirit as journal entries):
// - An invoice or bill starts as a DRAFT. Issuing it is the "post" step: it creates and posts the journal entry
//   (invoice: debit Accounts receivable, credit income; bill: debit expense, credit Accounts payable).
// - Payments post their own journal entry (customer payment: debit Bank, credit AR; supplier payment: debit AP, credit Bank).
// - Issued documents are never deleted. Voiding reverses their journal entries (and the journal entries of their payments).
// - Ageing uses issued documents only, minus payments dated on or before the "as of" date.
import { AccountingError, checkDate, fromCents, money, toCents } from "./ledger.js";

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
  addContact(clientRef, name, type = "customer") {
    const c = this.ledger.getClient(clientRef);
    name = String(name || "").trim();
    type = String(type || "customer").trim().toLowerCase();
    if (!name) fail("The contact needs a name");
    if (!CONTACT_TYPES.includes(type)) fail(`Contact type must be one of: ${CONTACT_TYPES.join(", ")}`);
    const existing = this.db.prepare("SELECT * FROM contacts WHERE client_id=? AND lower(name)=lower(?)").get(c.id, name);
    if (existing) {
      if (existing.type === type || existing.type === "both") fail(`${existing.name} is already ${an(existing.type)} ${existing.type} of ${c.name}`);
      // Same name added as the other kind: make it both.
      this.db.prepare("UPDATE contacts SET type='both' WHERE id=?").run(existing.id);
      return { ...this.db.prepare("SELECT id, name, type FROM contacts WHERE id=?").get(existing.id), note: `${name} was already ${an(existing.type)} ${existing.type}; it is now both a customer and a supplier.` };
    }
    const { lastInsertRowid } = this.db.prepare("INSERT INTO contacts (client_id, name, type) VALUES (?,?,?)").run(c.id, name, type);
    return this.db.prepare("SELECT id, name, type FROM contacts WHERE id=?").get(Number(lastInsertRowid));
  }
  listContacts(clientRef, { type } = {}) {
    const c = this.ledger.getClient(clientRef);
    const rows = this.db.prepare("SELECT id, name, type FROM contacts WHERE client_id=? ORDER BY name").all(c.id);
    if (!type) return rows;
    type = String(type).toLowerCase();
    return rows.filter((r) => r.type === type || r.type === "both");
  }
  updateContact(clientRef, id, name) {
    const c = this.ledger.getClient(clientRef);
    const contact = this.db.prepare('SELECT * FROM contacts WHERE client_id=? AND id=?').get(c.id, Number(id));
    if (!contact) fail('Contact not found');
    name = String(name || '').trim();
    if (!name) fail('The contact needs a name');
    if (this.db.prepare('SELECT id FROM contacts WHERE client_id=? AND lower(name)=lower(?) AND id<>?').get(c.id, name, contact.id)) fail('A contact with this name already exists');
    if (name !== contact.name && this.db.prepare('SELECT id FROM documents WHERE contact_id=? LIMIT 1').get(contact.id)) fail('This contact is used by an invoice or bill and cannot be renamed');
    this.db.prepare('UPDATE contacts SET name=? WHERE id=?').run(name, contact.id);
    return { id: contact.id, name, type: contact.type };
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
    return this.db.prepare("SELECT COALESCE(SUM(amount),0) AS t FROM document_lines WHERE document_id=?").get(docId).t;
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
      lines: lines.map((l) => ({ description: l.description || undefined, account: `${l.code} ${l.account}`, amount: fromCents(l.amount) })),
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
    if (a.type !== "asset") fail(`${a.code} ${a.name} is not a bank or cash (asset) account`);
    return a;
  }
  #writeDocLines(clientId, kind, docId, lines) {
    const k = KINDS[kind];
    if (!Array.isArray(lines) || lines.length < 1) fail(`${an(k.label)} ${k.label.toLowerCase()} needs at least one line (description, ${k.lineType} account, amount)`);
    this.db.prepare("DELETE FROM document_lines WHERE document_id=?").run(docId);
    const ins = this.db.prepare("INSERT INTO document_lines (document_id, line_no, description, account_id, amount) VALUES (?,?,?,?,?)");
    lines.forEach((l, i) => {
      const a = this.#account(clientId, l.account, k.lineType);
      if (!a.active) fail(`Account ${a.code} ${a.name} is inactive`);
      if (a.type !== k.lineType) fail(`Line ${i + 1}: ${a.code} ${a.name} is ${an(a.type)} ${a.type} account. ${k.label} lines should use ${an(k.lineType)} ${k.lineType} account.`);
      ins.run(docId, i + 1, String(l.description || ""), a.id, positiveCents(l.amount, `amount on line ${i + 1}`));
    });
  }

  /** Create a DRAFT invoice or bill. Nothing is posted to the journal until it is issued. */
  createDraft(clientRef, kind, { contact, number, date, due_date, memo = "", lines, control_account }) {
    const k = KINDS[kind];
    const c = this.ledger.getClient(clientRef);
    checkDate(date);
    if (due_date) { checkDate(due_date); if (due_date < date) fail(`The due date ${due_date} is before the ${k.label.toLowerCase()} date ${date}`); }
    return this.ledger.transaction(() => {
      const ct = this.#contact(c, contact, kind, true);
      number = String(number || "").trim() || this.#nextNumber(c.id, kind);
      if (this.db.prepare("SELECT 1 FROM documents WHERE client_id=? AND kind=? AND lower(number)=lower(?)").get(c.id, kind, number)) fail(`${k.label} number ${number} is already used for ${c.name}`);
      const control = this.#controlAccount(c.id, kind, control_account);
      const { lastInsertRowid } = this.db.prepare("INSERT INTO documents (client_id, kind, number, contact_id, date, due_date, memo, control_account_id) VALUES (?,?,?,?,?,?,?,?)")
        .run(c.id, kind, number, ct.id, date, due_date || null, String(memo || ""), control.id);
      this.#writeDocLines(c.id, kind, Number(lastInsertRowid), lines);
      return { ...this.#format(this.#docRow(c.id, kind, number), c),
        next_step: `This is a draft, so nothing is in the books yet. Show it to the person; call ${kind === "invoice" ? "issue_invoice" : "issue_bill"} only after they approve.` };
    });
  }
  updateDraft(clientRef, kind, number, { contact, date, due_date, memo, lines, control_account }) {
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
    if (d.status === "issued") fail(`${k.label} ${d.number} is already issued`);
    if (d.status === "void") fail(`${k.label} ${d.number} is void; make a new ${k.label.toLowerCase()} instead`);
    const lines = this.#docLines(d.id);
    const total = this.#total(d.id);
    if (total <= 0 || !lines.length) fail(`${k.label} ${d.number} has no amounts`);
    const control = this.db.prepare("SELECT code FROM accounts WHERE id=?").get(d.control_account_id).code;
    const side = kind === "invoice"
      ? [{ account: control, debit: fromCents(total), description: d.contact_name }, ...lines.map((l) => ({ account: l.code, credit: fromCents(l.amount), description: l.description }))]
      : [...lines.map((l) => ({ account: l.code, debit: fromCents(l.amount), description: l.description })), { account: control, credit: fromCents(total), description: d.contact_name }];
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
    if (date < d.date) fail(`The payment date ${date} is before the ${k.label.toLowerCase()} date ${d.date}`);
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
    const voidDate = date || today();
    if (voidDate < d.date) fail(`The void date ${voidDate} is before the ${k.label.toLowerCase()} date ${d.date}`);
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
    return filtered.map(({ lines, payments, ...r }) => ({ ...r, line_count: lines.length, payment_count: payments.length }));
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
