// Core double-entry rules and reports.
import { ACCOUNT_TYPES, DEFAULT_CHART } from "./db.js";
import { ensureAccountingUpgrade, isPaymentAccount, ACCOUNT_SUBTYPES } from "./accounting_upgrade.js";

export class AccountingError extends Error {}
const fail = (msg) => { throw new AccountingError(msg); };

export function toCents(amount) {
  if (amount === undefined || amount === null || amount === "") return 0;
  const n = typeof amount === "number" ? amount : Number(String(amount).replace(/,/g, ""));
  if (!Number.isFinite(n)) fail(`"${amount}" is not a valid amount`);
  const cents = Math.round(n * 100);
  if (Math.abs(n * 100 - cents) > 1e-6) fail(`"${amount}" has more than 2 decimal places`);
  if (cents < 0) fail("Amounts must be positive; use the debit or credit column to show the side");
  return cents;
}
export const fromCents = (c) => Math.round(c) / 100;
export const money = (c, currency = "HKD") =>
  `${currency} ${(c / 100).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export function checkDate(d) {
  const timestamp = DATE_RE.test(d || "") ? Date.parse(d + 'T00:00:00Z') : NaN;
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== d) fail(`"${d}" is not a date in YYYY-MM-DD format`);
  return d;
}

export class Ledger {
  constructor(db) {
    this.db = db;
    try { ensureAccountingUpgrade(db); } catch (_) {}
  }

  /** Read org lock_date for a client (from org_settings; null if unset). */
  getLockDate(clientRef) {
    const c = this.getClient(clientRef);
    const row = this.db.prepare("SELECT lock_date FROM org_settings WHERE client_id=?").get(c.id);
    return row?.lock_date || null;
  }

  /** First open day after lock_date (lock_date itself is closed). */
  firstOpenDate(clientRef) {
    const lock = this.getLockDate(clientRef);
    if (!lock) return null;
    const d = new Date(lock + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  }

  /**
   * Enforce lock date. If date is locked and { adjust: true }, returns the first open date.
   * Otherwise throws when date <= lock_date.
   */
  checkLockDate(clientRef, date, { adjust = false, action = "post" } = {}) {
    checkDate(date);
    const lock = this.getLockDate(clientRef);
    if (!lock) return date;
    if (date > lock) return date;
    if (adjust) {
      const open = this.firstOpenDate(clientRef);
      return open;
    }
    fail(`Cannot ${action} on ${date}: the books are locked through ${lock}. Use a date after ${lock}, or ask an admin to change the lock date in settings.`);
  }

  addAuditNote(clientRef, { entity_type, entity_id, kind = "note", body }) {
    const c = this.getClient(clientRef);
    const text = String(body || "").trim();
    if (!text) fail("Note cannot be empty");
    if (!["journal","invoice","bill","asset","bank_line","client","account","bank_rule"].includes(entity_type)) fail("Unknown note entity type");
    if (!["system","note"].includes(kind)) fail("Note kind must be system or note");
    const { lastInsertRowid } = this.db.prepare(
      "INSERT INTO audit_notes (client_id, entity_type, entity_id, kind, body) VALUES (?,?,?,?,?)"
    ).run(c.id, entity_type, Number(entity_id), kind, text);
    return this.db.prepare("SELECT * FROM audit_notes WHERE id=?").get(Number(lastInsertRowid));
  }

  listAuditNotes(clientRef, { entity_type, entity_id } = {}) {
    const c = this.getClient(clientRef);
    if (entity_type && entity_id != null) {
      return this.db.prepare(
        "SELECT * FROM audit_notes WHERE client_id=? AND entity_type=? AND entity_id=? ORDER BY id"
      ).all(c.id, entity_type, Number(entity_id));
    }
    return this.db.prepare("SELECT * FROM audit_notes WHERE client_id=? ORDER BY id DESC LIMIT 200").all(c.id);
  }

  /** Create any auto-reversals whose auto_reverse_date is on or before asOf (default today). */
  processDueReversals(clientRef, { as_of } = {}) {
    const c = this.getClient(clientRef);
    const asOf = as_of ? checkDate(as_of) : new Date().toISOString().slice(0, 10);
    const due = this.db.prepare(`
      SELECT * FROM journal_entries
      WHERE client_id=? AND status='posted' AND auto_reverse_date IS NOT NULL
        AND auto_reverse_date <= ? AND auto_reversed_by_id IS NULL
      ORDER BY auto_reverse_date, entry_no
    `).all(c.id, asOf);
    const created = [];
    for (const e of due) {
      // Reversal date = auto_reverse_date, adjusted past lock if needed
      let revDate = this.checkLockDate(c.id, e.auto_reverse_date, { adjust: true, action: "auto-reverse" });
      const rev = this.reverseEntry(c.id, e.entry_no, { date: revDate, memo: `Auto-reversal of journal entry #${e.entry_no}` });
      const revRow = this.db.prepare("SELECT id FROM journal_entries WHERE client_id=? AND entry_no=?").get(c.id, rev.entry_no);
      this.db.prepare("UPDATE journal_entries SET auto_reversed_by_id=? WHERE id=?").run(revRow.id, e.id);
      this.addAuditNote(c.id, { entity_type: "journal", entity_id: e.entry_no, kind: "system", body: `Auto-reversed on ${revDate} as entry #${rev.entry_no}` });
      created.push(rev);
    }
    return { as_of: asOf, reversed: created.length, entries: created };
  }

  // ---------- clients (books) ----------
  listClients() {
    return this.db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM journal_entries e WHERE e.client_id = c.id AND e.status='posted') AS posted_entries
      FROM clients c ORDER BY c.name`).all();
  }
  getClient(ref) {
    if (ref === undefined || ref === null || ref === "") fail("Which client? Give the client name or id.");
    const row = typeof ref === "number" || /^\d+$/.test(String(ref))
      ? this.db.prepare("SELECT * FROM clients WHERE id = ?").get(Number(ref))
      : this.db.prepare("SELECT * FROM clients WHERE lower(name) = lower(?)").get(String(ref).trim());
    if (!row) fail(`No client called "${ref}". Existing clients: ${this.listClients().map((c) => c.name).join(", ") || "none yet"}`);
    return row;
  }
  createClient(name, currency = "HKD", withDefaultChart = true) {
    name = String(name || "").trim();
    if (!name) fail("The client needs a name");
    if (this.db.prepare("SELECT 1 FROM clients WHERE lower(name)=lower(?)").get(name)) fail(`A client called "${name}" already exists`);
    const { lastInsertRowid } = this.db.prepare("INSERT INTO clients (name, currency) VALUES (?, ?)").run(name, String(currency || "HKD").toUpperCase());
    const client = this.getClient(Number(lastInsertRowid));
    if (withDefaultChart) for (const [code, accName, type] of DEFAULT_CHART) this.addAccount(client.id, code, accName, type);
    return { ...client, accounts: this.listAccounts(client.id).length };
  }
  renameClient(ref, newName) {
    const c = this.getClient(ref);
    newName = String(newName || "").trim();
    if (!newName) fail("The client needs a name");
    if (this.db.prepare("SELECT 1 FROM clients WHERE lower(name)=lower(?) AND id<>?").get(newName, c.id)) {
      fail(`A client called "${newName}" already exists`);
    }
    this.db.prepare("UPDATE clients SET name = ? WHERE id = ?").run(newName, c.id);
    return this.getClient(c.id);
  }
  /** Delete a client only when it has no journal entries, invoices/bills or bank statement lines. */
  deleteClient(ref) {
    const c = this.getClient(ref);
    const journals = this.db.prepare("SELECT COUNT(*) AS n FROM journal_entries WHERE client_id=?").get(c.id).n;
    const docs = this.db.prepare("SELECT COUNT(*) AS n FROM documents WHERE client_id=?").get(c.id).n;
    const bank = this.db.prepare("SELECT COUNT(*) AS n FROM bank_statement_lines WHERE client_id=?").get(c.id).n;
    const contacts = this.db.prepare("SELECT COUNT(*) AS n FROM contacts WHERE client_id=?").get(c.id).n;
    if (journals || docs || bank) {
      fail(`Cannot delete "${c.name}": it already has ${journals} journal entry(ies), ${docs} invoice(s)/bill(s) and ${bank} bank statement line(s). Empty clients only can be removed.`);
    }
    // Contacts alone with no documents are safe to remove with the client (cascade).
    this.db.prepare("DELETE FROM clients WHERE id=?").run(c.id);
    return { deleted: true, name: c.name, contacts_removed: contacts };
  }

  // ---------- chart of accounts ----------
  listAccounts(clientRef, includeInactive = false) {
    const c = this.getClient(clientRef);
    const includeArchived = includeInactive === true || includeInactive === 'true' || includeInactive === '1' || (includeInactive && includeInactive.include_archived);
    const rows = this.db.prepare(`SELECT id, code, name, type, active, subtype, description, enable_payments, is_system, archived_at
      FROM accounts WHERE client_id = ? ${includeArchived ? '' : 'AND active = 1 AND archived_at IS NULL'}
      ORDER BY code`).all(c.id);
    return rows.map((a) => ({
      ...a,
      active: !!a.active,
      enable_payments: !!a.enable_payments,
      is_system: !!a.is_system,
      archived: !!a.archived_at,
    }));
  }

  getAccount(clientId, ref) {
    const row = this.db.prepare("SELECT * FROM accounts WHERE client_id = ? AND (code = ? OR lower(name) = lower(?))")
      .get(clientId, String(ref).trim(), String(ref).trim());
    if (!row) fail(`No account "${ref}" in this client's chart of accounts`);
    return row;
  }
  addAccount(clientRef, code, name, type, opts = {}) {
    const { subtype, description = "", enable_payments = false, is_system = false } = opts || {};
    const c = this.getClient(clientRef);
    code = String(code || "").trim(); name = String(name || "").trim(); type = String(type || "").trim().toLowerCase();
    if (!code || !name) fail("An account needs a code and a name");
    if (!ACCOUNT_TYPES.includes(type)) fail("Account type must be one of: " + ACCOUNT_TYPES.join(", "));
    if (this.db.prepare("SELECT 1 FROM accounts WHERE client_id=? AND code=?").get(c.id, code)) fail("Account code " + code + " already exists for this client");
    const allowed = ACCOUNT_SUBTYPES[type] || [];
    let sub = subtype || "";
    if (sub && !allowed.includes(sub)) fail("Subtype for " + type + " must be one of: " + allowed.join(", "));
    if (!sub) {
      if (type === "asset" && /^(1000|1010|1020)$/.test(code)) sub = "bank";
      else if (type === "liability" && code === "2200") sub = "credit_card";
      else if (type === "asset" && code === "1100") sub = "receivable";
      else if (type === "liability" && code === "2000") sub = "payable";
      else if (type === "equity" && code === "3100") sub = "retained_earnings";
      else if (type === "expense" && code === "5600") sub = "depreciation";
      else if (type === "asset" && /^15/.test(code)) sub = "fixed_asset";
      else if (type === "income" && code === "4900") sub = "other_income";
      else sub = (allowed[0] || "");
    }
    const pay = (enable_payments || sub === "bank" || sub === "credit_card") ? 1 : 0;
    this.db.prepare("INSERT INTO accounts (client_id, code, name, type, subtype, description, enable_payments, is_system) VALUES (?,?,?,?,?,?,?,?)")
      .run(c.id, code, name, type, sub, String(description || ""), pay, is_system ? 1 : 0);
    const row = this.getAccount(c.id, code);
    try { this.addAuditNote(c.id, { entity_type: "account", entity_id: row.id, kind: "system", body: "Created account " + code + " " + name }); } catch (_) {}
    return row;
  }
  updateAccount(clientRef, code, fields = {}) {
    const c = this.getClient(clientRef);
    const a = this.getAccount(c.id, code);
    const sets = []; const args = [];
    if (fields.name != null) { const n = String(fields.name).trim(); if (!n) fail("Account name cannot be empty"); sets.push("name=?"); args.push(n); }
    if (fields.description != null) { sets.push("description=?"); args.push(String(fields.description)); }
    if (fields.subtype != null) {
      const allowed = ACCOUNT_SUBTYPES[a.type] || [];
      if (!allowed.includes(fields.subtype)) fail("Subtype for " + a.type + " must be one of: " + allowed.join(", "));
      sets.push("subtype=?"); args.push(fields.subtype);
    }
    if (fields.enable_payments != null) { sets.push("enable_payments=?"); args.push(fields.enable_payments ? 1 : 0); }
    if (!sets.length) return this.getAccount(c.id, code);
    args.push(a.id);
    this.db.prepare("UPDATE accounts SET " + sets.join(", ") + " WHERE id=?").run(...args);
    try { this.addAuditNote(c.id, { entity_type: "account", entity_id: a.id, kind: "system", body: "Updated account " + a.code }); } catch (_) {}
    return this.getAccount(c.id, code);
  }
  archiveAccount(clientRef, code) {
    const c = this.getClient(clientRef);
    const a = this.getAccount(c.id, code);
    if (a.is_system) fail("Account " + a.code + " " + a.name + " is a system account and cannot be archived");
    if (a.archived_at) fail("Account " + a.code + " is already archived");
    this.db.prepare("UPDATE accounts SET active=0, archived_at=datetime('now') WHERE id=?").run(a.id);
    try { this.addAuditNote(c.id, { entity_type: "account", entity_id: a.id, kind: "system", body: "Archived account " + a.code }); } catch (_) {}
    return this.getAccount(c.id, code);
  }
  restoreAccount(clientRef, code) {
    const c = this.getClient(clientRef);
    const a = this.db.prepare("SELECT * FROM accounts WHERE client_id=? AND code=?").get(c.id, String(code).trim());
    if (!a) fail("No account \"" + code + "\"");
    if (!a.archived_at && a.active) fail("Account " + a.code + " is not archived");
    this.db.prepare("UPDATE accounts SET active=1, archived_at=NULL WHERE id=?").run(a.id);
    try { this.addAuditNote(c.id, { entity_type: "account", entity_id: a.id, kind: "system", body: "Restored account " + a.code }); } catch (_) {}
    return this.getAccount(c.id, code);
  }

  #lines(entryId) {
    return this.db.prepare(`SELECT l.line_no, a.code, a.name AS account, l.description, l.debit, l.credit
      FROM journal_lines l JOIN accounts a ON a.id = l.account_id WHERE l.entry_id = ? ORDER BY l.line_no`).all(entryId);
  }
  #entry(clientId, entryNo) {
    const e = this.db.prepare("SELECT * FROM journal_entries WHERE client_id=? AND entry_no=?").get(clientId, Number(entryNo));
    if (!e) fail(`No journal entry #${entryNo} for this client`);
    const lines = this.#lines(e.id);
    const debit = lines.reduce((s, l) => s + l.debit, 0), credit = lines.reduce((s, l) => s + l.credit, 0);
    return { ...e, lines, total_debit: debit, total_credit: credit, balanced: debit === credit && debit > 0 };
  }
  getEntry(clientRef, entryNo) {
    const c = this.getClient(clientRef);
    return this.#format(this.#entry(c.id, entryNo), c);
  }
  #format(e, c) {
    return {
      entry_no: e.entry_no, date: e.date, memo: e.memo, reference: e.reference, status: e.status,
      reverses_entry: e.reverses_id ? this.db.prepare("SELECT entry_no FROM journal_entries WHERE id=?").get(e.reverses_id)?.entry_no : undefined,
      reversed_by: this.db.prepare("SELECT entry_no FROM journal_entries WHERE reverses_id=? AND status='posted' ORDER BY entry_no LIMIT 1").get(e.id)?.entry_no,
      auto_reverse_date: e.auto_reverse_date || undefined,
      auto_reversed_by: e.auto_reversed_by_id ? this.db.prepare("SELECT entry_no FROM journal_entries WHERE id=?").get(e.auto_reversed_by_id)?.entry_no : undefined,
      source_type: e.source_type || undefined,
      manual_reversal_blocked: this.#manualReversalBlock(e),
      lines: e.lines.map((l) => ({ account: `${l.code} ${l.account}`, description: l.description || undefined,
        debit: l.debit ? fromCents(l.debit) : undefined, credit: l.credit ? fromCents(l.credit) : undefined })),
      total_debit: fromCents(e.total_debit), total_credit: fromCents(e.total_credit), balanced: e.balanced, currency: c.currency,
    };
  }
  #manualReversalBlock(e) {
    if (this.db.prepare('SELECT 1 FROM document_payments WHERE journal_entry_id=? LIMIT 1').get(e.id))
      return 'Reverse this payment from the invoice or bill history, not from manual journals.';
    if (this.db.prepare('SELECT 1 FROM documents WHERE journal_entry_id=? OR void_entry_id=? LIMIT 1').get(e.id,e.id))
      return 'Correct this entry from its invoice or bill, not from manual journals.';
    if (this.db.prepare('SELECT 1 FROM depreciation_runs WHERE journal_entry_id=? LIMIT 1').get(e.id))
      return 'Use the fixed asset depreciation workflow to correct this entry.';
    if (this.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='credit_notes'").get() &&
        this.db.prepare('SELECT 1 FROM credit_notes WHERE journal_entry_id=? LIMIT 1').get(e.id))
      return 'Correct this entry from its credit note, not from manual journals.';
    if (this.db.prepare('SELECT 1 FROM journal_lines l JOIN bank_match_allocations m ON m.journal_line_id=l.id WHERE l.entry_id=? LIMIT 1').get(e.id) ||
        this.db.prepare('SELECT 1 FROM journal_lines l JOIN bank_matches m ON m.journal_line_id=l.id WHERE l.entry_id=? LIMIT 1').get(e.id))
      return 'Unmatch the bank statement before reversing this entry.';
    if (e.reverses_id || (e.source_type && e.source_type !== 'manual'))
      return 'This is a system-generated entry; use its source workflow to correct it.';
    return null;
  }
  reverseManualEntry(clientRef, entryNo, options = {}) {
    const c = this.getClient(clientRef);
    const reason = this.#manualReversalBlock(this.#entry(c.id, entryNo));
    if (reason) fail(reason);
    return this.reverseEntry(c.id, entryNo, options);
  }
  #writeLines(clientId, entryId, lines, { allowInactive = false } = {}) {
    if (!Array.isArray(lines) || lines.length < 2) fail("A journal entry needs at least two lines (one debit and one credit)");
    this.db.prepare("DELETE FROM journal_lines WHERE entry_id=?").run(entryId);
    const ins = this.db.prepare("INSERT INTO journal_lines (entry_id, line_no, account_id, description, debit, credit) VALUES (?,?,?,?,?,?)");
    lines.forEach((l, i) => {
      const acc = this.getAccount(clientId, l.account);
      if (!acc.active && !allowInactive) fail(`Account ${acc.code} ${acc.name} is inactive`);
      const debit = toCents(l.debit), credit = toCents(l.credit);
      if (debit > 0 && credit > 0) fail(`Line ${i + 1} has both a debit and a credit; use one side only`);
      if (debit === 0 && credit === 0) fail(`Line ${i + 1} (${acc.code} ${acc.name}) has no amount`);
      ins.run(entryId, i + 1, acc.id, String(l.description || ""), debit, credit);
    });
  }
  // Runs fn in a transaction. If already inside one (e.g. issuing an invoice), joins it instead of nesting.
  #tx(fn) {
    if (this.db.isTransaction) return fn();
    this.db.exec("BEGIN IMMEDIATE");
    try { const r = fn(); this.db.exec("COMMIT"); return r; } catch (e) { this.db.exec("ROLLBACK"); throw e; }
  }
  /** Public wrapper so the invoice / bill / bank modules can share one transaction. */
  transaction(fn) { return this.#tx(fn); }
  /** Create a draft journal entry. Drafts may be unbalanced; posting checks the balance. */
  createDraft(clientRef, { date, memo = "", reference = "", lines, auto_reverse_date, is_cash_basis = false, source_type = "manual" }) {
    const c = this.getClient(clientRef);
    checkDate(date);
    if (auto_reverse_date) checkDate(auto_reverse_date);
    return this.#tx(() => {
      const next = this.db.prepare("SELECT COALESCE(MAX(entry_no),0)+1 AS n FROM journal_entries WHERE client_id=?").get(c.id).n;
      const { lastInsertRowid } = this.db.prepare(
        "INSERT INTO journal_entries (client_id, entry_no, date, memo, reference, auto_reverse_date, is_cash_basis, source_type) VALUES (?,?,?,?,?,?,?,?)"
      ).run(c.id, next, date, String(memo), String(reference), auto_reverse_date || null, is_cash_basis ? 1 : 0, String(source_type || "manual"));
      this.#writeLines(c.id, Number(lastInsertRowid), lines, { allowInactive: source_type === "reversal" });
      return this.#format(this.#entry(c.id, next), c);
    });
  }
  updateDraft(clientRef, entryNo, { date, memo, reference, lines, auto_reverse_date, is_cash_basis } = {}) {
    const c = this.getClient(clientRef);
    const e = this.#entry(c.id, entryNo);
    if (e.status !== "draft") fail(`Journal entry #${entryNo} is ${e.status}. Posted entries are never edited; reverse it and post a corrected entry instead.`);
    return this.#tx(() => {
      if (date !== undefined) { checkDate(date); this.db.prepare("UPDATE journal_entries SET date=? WHERE id=?").run(date, e.id); }
      if (memo !== undefined) this.db.prepare("UPDATE journal_entries SET memo=? WHERE id=?").run(String(memo), e.id);
      if (reference !== undefined) this.db.prepare("UPDATE journal_entries SET reference=? WHERE id=?").run(String(reference), e.id);
      if (auto_reverse_date !== undefined) {
        if (auto_reverse_date === null || auto_reverse_date === "") this.db.prepare("UPDATE journal_entries SET auto_reverse_date=NULL WHERE id=?").run(e.id);
        else { checkDate(auto_reverse_date); this.db.prepare("UPDATE journal_entries SET auto_reverse_date=? WHERE id=?").run(auto_reverse_date, e.id); }
      }
      if (is_cash_basis !== undefined) this.db.prepare("UPDATE journal_entries SET is_cash_basis=? WHERE id=?").run(is_cash_basis ? 1 : 0, e.id);
      if (lines !== undefined) this.#writeLines(c.id, e.id, lines);
      return this.#format(this.#entry(c.id, entryNo), c);
    });
  }
  postEntry(clientRef, entryNo) {
    const c = this.getClient(clientRef);
    return this.#tx(() => {
      const e = this.#entry(c.id, entryNo);
      if (e.status === "posted") fail(`Journal entry #${entryNo} is already posted`);
      if (e.status === "void") fail(`Journal entry #${entryNo} was discarded`);
      if (e.lines.length < 2) fail(`Journal entry #${entryNo} needs at least two lines`);
      if (e.total_debit !== e.total_credit) fail(`Journal entry #${entryNo} is not balanced: debits ${money(e.total_debit, c.currency)}, credits ${money(e.total_credit, c.currency)}, difference ${money(Math.abs(e.total_debit - e.total_credit), c.currency)}`);
      if (e.total_debit === 0) fail(`Journal entry #${entryNo} has no amounts`);
      this.checkLockDate(c.id, e.date, { action: "post" });
      this.db.prepare("UPDATE journal_entries SET status='posted', posted_at=datetime('now') WHERE id=?").run(e.id);
      this.addAuditNote(c.id, { entity_type: "journal", entity_id: entryNo, kind: "system", body: `Posted journal entry #${entryNo} dated ${e.date}` });
      // If auto_reverse_date is already due (on/before today), create the reversal now; otherwise wait until processDueReversals.
      if (e.auto_reverse_date) {
        const today = new Date().toISOString().slice(0, 10);
        if (e.auto_reverse_date <= today) this.processDueReversals(c.id, { as_of: today });
      }
      return this.#format(this.#entry(c.id, entryNo), c);
    });
  }
  discardDraft(clientRef, entryNo) {
    const c = this.getClient(clientRef);
    const e = this.#entry(c.id, entryNo);
    if (e.status !== "draft") fail(`Only drafts can be discarded; #${entryNo} is ${e.status}. Reverse a posted entry instead.`);
    this.db.prepare("UPDATE journal_entries SET status='void' WHERE id=?").run(e.id);
    return { entry_no: e.entry_no, status: "void" };
  }
  /** Reverse a posted entry with a new posted entry that swaps debits and credits. */
  reverseEntry(clientRef, entryNo, { date, memo } = {}) {
    const c = this.getClient(clientRef);
    return this.#tx(() => {
      const e = this.#entry(c.id, entryNo);
      if (e.status !== "posted") fail(`Only posted entries can be reversed; #${entryNo} is ${e.status}`);
      const already = this.db.prepare("SELECT entry_no FROM journal_entries WHERE reverses_id=? AND status='posted'").get(e.id);
      if (already) fail(`Journal entry #${entryNo} was already reversed by #${already.entry_no}`);
      let revDate = date || e.date;
      checkDate(revDate);
      // Locked natural date → first open day (corrections must always be possible)
      revDate = this.checkLockDate(c.id, revDate, { adjust: true, action: "reverse" });
      const lines = e.lines.map((l) => ({ account: l.code, description: l.description, debit: fromCents(l.credit), credit: fromCents(l.debit) }));
      const draft = this.createDraft(c.id, { date: revDate, memo: memo || `Reversal of journal entry #${entryNo}${e.memo ? ": " + e.memo : ""}`, reference: e.reference, lines, source_type: "reversal" });
      this.db.prepare("UPDATE journal_entries SET reverses_id=? WHERE client_id=? AND entry_no=?").run(e.id, c.id, draft.entry_no);
      const posted = this.postEntry(c.id, draft.entry_no);
      this.addAuditNote(c.id, { entity_type: "journal", entity_id: entryNo, kind: "system", body: `Reversed by journal entry #${posted.entry_no} dated ${revDate}` });
      return posted;
    });
  }
  listEntries(clientRef, { status, from, to, limit = 100 } = {}) {
    const c = this.getClient(clientRef);
    const where = ["e.client_id = ?"], args = [c.id];
    if (status) { where.push("e.status = ?"); args.push(status); }
    if (from) { where.push("e.date >= ?"); args.push(checkDate(from)); }
    if (to) { where.push("e.date <= ?"); args.push(checkDate(to)); }
    const rows = this.db.prepare(`SELECT e.entry_no FROM journal_entries e WHERE ${where.join(" AND ")} ORDER BY e.date, e.entry_no LIMIT ?`).all(...args, Number(limit));
    return rows.map((r) => this.#format(this.#entry(c.id, r.entry_no), c));
  }

  // ---------- reports (posted entries only) ----------
  #balances(clientId, { from, to } = {}) {
    const where = ["e.client_id = ?", "e.status = 'posted'"], args = [clientId];
    if (from) { where.push("e.date >= ?"); args.push(checkDate(from)); }
    if (to) { where.push("e.date <= ?"); args.push(checkDate(to)); }
    return this.db.prepare(`SELECT a.id, a.code, a.name, a.type, COALESCE(SUM(l.debit),0) AS debit, COALESCE(SUM(l.credit),0) AS credit
      FROM accounts a LEFT JOIN (SELECT l.* FROM journal_lines l JOIN journal_entries e ON e.id = l.entry_id WHERE ${where.join(" AND ")}) l ON l.account_id = a.id
      WHERE a.client_id = ? GROUP BY a.id ORDER BY a.code`).all(...args, clientId);
  }
  trialBalance(clientRef, { as_of } = {}) {
    const c = this.getClient(clientRef);
    const rows = this.#balances(c.id, { to: as_of }).map((r) => {
      const net = r.debit - r.credit;
      return { code: r.code, account: r.name, type: r.type, debit: net > 0 ? fromCents(net) : undefined, credit: net < 0 ? fromCents(-net) : undefined, _net: net };
    }).filter((r) => r._net !== 0);
    const debit = rows.reduce((s, r) => s + (r._net > 0 ? r._net : 0), 0);
    const credit = rows.reduce((s, r) => s + (r._net < 0 ? -r._net : 0), 0);
    return { client: c.name, currency: c.currency, as_of: as_of || "today (all posted entries)",
      rows: rows.map(({ _net, ...r }) => r), total_debit: fromCents(debit), total_credit: fromCents(credit), balanced: debit === credit };
  }
  generalLedger(clientRef, accountRef, { from, to } = {}) {
    const c = this.getClient(clientRef);
    const a = this.getAccount(c.id, accountRef);
    const where = ["l.account_id = ?", "e.status = 'posted'"], args = [a.id];
    if (from) { where.push("e.date >= ?"); args.push(checkDate(from)); }
    if (to) { where.push("e.date <= ?"); args.push(checkDate(to)); }
    const debitNormal = a.type === "asset" || a.type === "expense";
    const opening = from ? this.db.prepare(`SELECT COALESCE(SUM(l.debit),0) AS debit, COALESCE(SUM(l.credit),0) AS credit
      FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id
      WHERE l.account_id=? AND e.status='posted' AND e.date<?`).get(a.id, checkDate(from)) : { debit: 0, credit: 0 };
    let running = debitNormal ? opening.debit - opening.credit : opening.credit - opening.debit;
    const openingBalance = running;
    const rows = this.db.prepare(`SELECT e.entry_no, e.date, e.memo, l.description, l.debit, l.credit FROM journal_lines l
      JOIN journal_entries e ON e.id = l.entry_id WHERE ${where.join(" AND ")} ORDER BY e.date, e.entry_no, l.line_no`).all(...args)
      .map((r) => { running += debitNormal ? r.debit - r.credit : r.credit - r.debit;
        return { entry_no: r.entry_no, date: r.date, memo: r.description || r.memo, debit: r.debit ? fromCents(r.debit) : undefined,
          credit: r.credit ? fromCents(r.credit) : undefined, balance: fromCents(running) }; });
    return { client: c.name, currency: c.currency, account: `${a.code} ${a.name}`, type: a.type, opening_balance: fromCents(openingBalance), rows, closing_balance: fromCents(running) };
  }
  profitAndLoss(clientRef, { from, to } = {}) {
    const c = this.getClient(clientRef);
    const rows = this.#balances(c.id, { from, to });
    const isCos = (name) => /cost of (sales|goods)|cogs|cost of goods sold/i.test(String(name || ""));
    const income = rows.filter((r) => r.type === "income").map((r) => ({ code: r.code, account: r.name, amount: fromCents(r.credit - r.debit) })).filter((r) => r.amount !== 0);
    const expensesAll = rows.filter((r) => r.type === "expense").map((r) => ({ code: r.code, account: r.name, amount: fromCents(r.debit - r.credit) })).filter((r) => r.amount !== 0);
    const cost_of_sales = expensesAll.filter((r) => isCos(r.account));
    const expenses = expensesAll.filter((r) => !isCos(r.account));
    const ti = income.reduce((s, r) => s + r.amount, 0);
    const tc = cost_of_sales.reduce((s, r) => s + r.amount, 0);
    const te = expenses.reduce((s, r) => s + r.amount, 0);
    const round2 = (n) => Math.round(n * 100) / 100;
    return {
      client: c.name, currency: c.currency, basis: "accrual",
      period: { from: from || "start", to: to || "today" },
      income, total_income: round2(ti),
      cost_of_sales, total_cost_of_sales: round2(tc), gross_profit: round2(ti - tc),
      expenses, total_expenses: round2(te), total_operating_expenses: round2(te),
      net_profit: round2(ti - tc - te),
      has_cost_of_sales_accounts: cost_of_sales.length > 0,
    };
  }
  #fiscalYearStart(clientId, asOf) {
    let fye = "03-31";
    try {
      const row = this.db.prepare("SELECT financial_year_end FROM org_settings WHERE client_id=?").get(clientId);
      if (row && /^\d{2}-\d{2}$/.test(String(row.financial_year_end || ""))) fye = String(row.financial_year_end);
    } catch {}
    const ref = asOf || new Date().toISOString().slice(0, 10);
    const y = Number(ref.slice(0, 4));
    const [fyeM, fyeD] = fye.split("-").map(Number);
    // Fiscal year end in reference calendar year:
    const fyeThisYear = `${String(y).padStart(4, "0")}-${String(fyeM).padStart(2, "0")}-${String(fyeD).padStart(2, "0")}`;
    // Previous fiscal year end is either last year's FYE (if ref <= fyeThisYear) or this year's FYE (if ref > fyeThisYear)
    const prevEndYear = ref > fyeThisYear ? y : y - 1;
    const prevEnd = new Date(Date.UTC(prevEndYear, fyeM - 1, fyeD));
    prevEnd.setUTCDate(prevEnd.getUTCDate() + 1);
    return prevEnd.toISOString().slice(0, 10);
  }
  balanceSheet(clientRef, { as_of } = {}) {
    const c = this.getClient(clientRef);
    const rows = this.#balances(c.id, { to: as_of });
    const pickCents = (type, sign) => rows.filter((r) => r.type === type).map((r) => ({ code: r.code, account: r.name, cents: sign * (r.debit - r.credit) })).filter((r) => r.cents !== 0);
    const assetsC = pickCents("asset", 1), liabC = pickCents("liability", -1), eqC = pickCents("equity", -1);
    const toOut = (xs) => xs.map(({ code, account, cents }) => ({ code, account, amount: fromCents(cents) }));
    const sumC = (xs) => xs.reduce((s, r) => s + r.cents, 0);

    const refDate = as_of || new Date().toISOString().slice(0, 10);
    const fyStart = this.#fiscalYearStart(c.id, refDate);
    const prevDay = new Date(Date.parse(fyStart + "T00:00:00Z") - 86400000).toISOString().slice(0, 10);
    const plCents = (range) => this.#balances(c.id, range)
      .reduce((s, r) => s + (r.type === "income" ? (r.credit - r.debit) : r.type === "expense" ? -(r.debit - r.credit) : 0), 0);
    const priorCents = plCents({ to: prevDay });
    const currentCents = plCents({ from: fyStart, to: as_of });
    const profitCents = priorCents + currentCents;

    const totalAssetsC = sumC(assetsC);
    const totalLiabC = sumC(liabC);
    const totalEquityC = sumC(eqC) + profitCents;
    const eqLines = toOut(eqC);
    if (priorCents !== 0) eqLines.push({ code: "", account: "Retained earnings (prior periods)", amount: fromCents(priorCents) });
    eqLines.push({ code: "", account: "Current year earnings", amount: fromCents(currentCents) });

    return {
      client: c.name, currency: c.currency, as_of: as_of || "today",
      fiscal_year_start: fyStart,
      assets: toOut(assetsC), total_assets: fromCents(totalAssetsC),
      liabilities: toOut(liabC), total_liabilities: fromCents(totalLiabC),
      equity: eqLines,
      prior_years_earnings: fromCents(priorCents),
      current_year_earnings: fromCents(currentCents),
      total_equity: fromCents(totalEquityC),
      total_liabilities_and_equity: fromCents(totalLiabC + totalEquityC),
      balanced: totalAssetsC === (totalLiabC + totalEquityC),
    };
  }
  /** Post a year-end closing entry zeroing income/expense balances into Retained Earnings. */
  closeFinancialYear(clientRef, { year_end, retained_earnings_account = "3100", lock_period = false, memo } = {}) {
    const c = this.getClient(clientRef);
    const end = checkDate(year_end);
    this.checkLockDate(c.id, end, { action: "close financial year" });
    return this.#tx(() => {
      let reAcc = this.db.prepare("SELECT * FROM accounts WHERE client_id=? AND code=?").get(c.id, String(retained_earnings_account));
      if (!reAcc && String(retained_earnings_account) === "3100") {
        this.addAccount(c.id, "3100", "Retained earnings", "equity");
        reAcc = this.db.prepare("SELECT * FROM accounts WHERE client_id=? AND code=?").get(c.id, "3100");
      }
      if (!reAcc) fail(`Retained earnings account ${retained_earnings_account} not found`);
      if (reAcc.type !== "equity") fail(`Retained earnings account ${reAcc.code} must be an equity account`);
      if (!reAcc.active) fail(`Retained earnings account ${reAcc.code} is inactive`);

      const rows = this.#balances(c.id, { to: end }).filter((r) => r.type === "income" || r.type === "expense");
      const lines = [];
      let netProfitCents = 0;
      for (const r of rows) {
        const netCredit = r.credit - r.debit; // positive for normal income, negative for normal expense
        if (netCredit === 0) continue;
        netProfitCents += netCredit;
        if (netCredit > 0) {
          lines.push({ account: r.code, description: `Close ${r.name} to retained earnings`, debit: fromCents(netCredit), credit: 0 });
        } else {
          lines.push({ account: r.code, description: `Close ${r.name} to retained earnings`, debit: 0, credit: fromCents(-netCredit) });
        }
      }
      if (!lines.length) fail(`No unclosed income or expense balances to close as of ${end}`);
      if (netProfitCents > 0) {
        lines.push({ account: reAcc.code, description: `Net profit for period ended ${end}`, debit: 0, credit: fromCents(netProfitCents) });
      } else if (netProfitCents < 0) {
        lines.push({ account: reAcc.code, description: `Net loss for period ended ${end}`, debit: fromCents(-netProfitCents), credit: 0 });
      }
      const draft = this.createDraft(c.id, {
        date: end,
        memo: memo || `Year-end close as of ${end}`,
        reference: `YE-${end}`,
        lines,
        source_type: "year_end_close",
      });
      const posted = this.postEntry(c.id, draft.entry_no);
      if (lock_period) {
        this.db.prepare("INSERT INTO org_settings (client_id, lock_date) VALUES (?, ?) ON CONFLICT(client_id) DO UPDATE SET lock_date=excluded.lock_date").run(c.id, end);
      }
      this.addAuditNote(c.id, { entity_type: "client", entity_id: c.id, kind: "system", body: `Closed financial year ${end} (entry #${posted.entry_no}, net ${money(netProfitCents, c.currency)})` });
      return {
        closed: true,
        year_end: end,
        retained_earnings_account: `${reAcc.code} ${reAcc.name}`,
        net_profit: fromCents(netProfitCents),
        journal_entry: posted,
        lock_date: lock_period ? end : this.getLockDate(c.id),
      };
    });
  }
  /** Post opening / conversion balances as a balanced journal entry. */
  postOpeningBalances(clientRef, { date, balances, memo = "Opening / conversion balances", reference = "OPENING" } = {}) {
    const c = this.getClient(clientRef);
    const d = checkDate(date);
    this.checkLockDate(c.id, d, { action: "post opening balances" });
    if (!Array.isArray(balances) || balances.length < 2) fail("Provide at least two balanced account lines for opening balances");
    return this.#tx(() => {
      const lines = balances.map((b) => ({
        account: b.account,
        description: b.description || "Opening balance",
        debit: b.debit || 0,
        credit: b.credit || 0,
      }));
      const draft = this.createDraft(c.id, { date: d, memo, reference, lines, source_type: "opening_balance" });
      const posted = this.postEntry(c.id, draft.entry_no);
      this.addAuditNote(c.id, { entity_type: "client", entity_id: c.id, kind: "system", body: `Posted opening balances dated ${d} (entry #${posted.entry_no})` });
      return { posted: true, date: d, journal_entry: posted };
    });
  }
}
