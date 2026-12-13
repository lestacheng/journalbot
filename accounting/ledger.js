// Core double-entry rules and reports (PostgreSQL async).
import { ACCOUNT_TYPES, DEFAULT_CHART } from "./db.js";
import { ACCOUNT_SUBTYPES } from "./accounting_upgrade.js";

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
  const timestamp = DATE_RE.test(d || "") ? Date.parse(d + "T00:00:00Z") : NaN;
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== d) fail(`"${d}" is not a date in YYYY-MM-DD format`);
  return d;
}

export class Ledger {
  constructor(db) {
    this.db = db;
  }

  /** Read org lock_date for a client (from org_settings; null if unset). */
  async getLockDate(clientRef) {
    const c = await this.getClient(clientRef);
    const row = await this.db.get("SELECT lock_date FROM org_settings WHERE client_id=?", c.id);
    return row?.lock_date || null;
  }

  /** First open day after lock_date (lock_date itself is closed). */
  async firstOpenDate(clientRef) {
    const lock = await this.getLockDate(clientRef);
    if (!lock) return null;
    const d = new Date(lock + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  }

  /**
   * Enforce lock date. If date is locked and { adjust: true }, returns the first open date.
   * Otherwise throws when date <= lock_date.
   */
  async checkLockDate(clientRef, date, { adjust = false, action = "post" } = {}) {
    checkDate(date);
    const lock = await this.getLockDate(clientRef);
    if (!lock) return date;
    if (date > lock) return date;
    if (adjust) return this.firstOpenDate(clientRef);
    fail(`Cannot ${action} on ${date}: the books are locked through ${lock}. Use a date after ${lock}, or ask an admin to change the lock date in settings.`);
  }

  async addAuditNote(clientRef, { entity_type, entity_id, kind = "note", body }) {
    const c = await this.getClient(clientRef);
    const text = String(body || "").trim();
    if (!text) fail("Note cannot be empty");
    if (!["journal", "invoice", "bill", "asset", "bank_line", "client", "account", "bank_rule"].includes(entity_type)) fail("Unknown note entity type");
    if (!["system", "note"].includes(kind)) fail("Note kind must be system or note");
    const { lastInsertRowid } = await this.db.insert(
      "INSERT INTO audit_notes (client_id, entity_type, entity_id, kind, body) VALUES (?,?,?,?,?)",
      c.id, entity_type, Number(entity_id), kind, text,
    );
    return this.db.get("SELECT * FROM audit_notes WHERE id=?", Number(lastInsertRowid));
  }

  async listAuditNotes(clientRef, { entity_type, entity_id } = {}) {
    const c = await this.getClient(clientRef);
    if (entity_type && entity_id != null) {
      return this.db.all(
        "SELECT * FROM audit_notes WHERE client_id=? AND entity_type=? AND entity_id=? ORDER BY id",
        c.id, entity_type, Number(entity_id),
      );
    }
    return this.db.all("SELECT * FROM audit_notes WHERE client_id=? ORDER BY id DESC LIMIT 200", c.id);
  }

  /** Create any auto-reversals whose auto_reverse_date is on or before asOf (default today). */
  async processDueReversals(clientRef, { as_of } = {}) {
    const c = await this.getClient(clientRef);
    const asOf = as_of ? checkDate(as_of) : new Date().toISOString().slice(0, 10);
    const due = await this.db.all(
      `SELECT * FROM journal_entries
       WHERE client_id=? AND status='posted' AND auto_reverse_date IS NOT NULL
         AND auto_reverse_date <= ? AND auto_reversed_by_id IS NULL
       ORDER BY auto_reverse_date, entry_no`,
      c.id, asOf,
    );
    const created = [];
    for (const e of due) {
      const revDate = await this.checkLockDate(c.id, e.auto_reverse_date, { adjust: true, action: "auto-reverse" });
      const rev = await this.reverseEntry(c.id, e.entry_no, { date: revDate, memo: `Auto-reversal of journal entry #${e.entry_no}` });
      const revRow = await this.db.get("SELECT id FROM journal_entries WHERE client_id=? AND entry_no=?", c.id, rev.entry_no);
      await this.db.run("UPDATE journal_entries SET auto_reversed_by_id=? WHERE id=?", revRow.id, e.id);
      await this.addAuditNote(c.id, { entity_type: "journal", entity_id: e.entry_no, kind: "system", body: `Auto-reversed on ${revDate} as entry #${rev.entry_no}` });
      created.push(rev);
    }
    return { as_of: asOf, reversed: created.length, entries: created };
  }

  // ---------- clients (books) ----------
  async listClients() {
    return this.db.all(
      `SELECT c.*, (SELECT COUNT(*) FROM journal_entries e WHERE e.client_id = c.id AND e.status='posted') AS posted_entries
       FROM clients c ORDER BY c.name`,
    );
  }
  async getClient(ref) {
    if (ref === undefined || ref === null || ref === "") fail("Which client? Give the client name or id.");
    const row = typeof ref === "number" || /^\d+$/.test(String(ref))
      ? await this.db.get("SELECT * FROM clients WHERE id = ?", Number(ref))
      : await this.db.get("SELECT * FROM clients WHERE lower(name) = lower(?)", String(ref).trim());
    if (!row) {
      const all = await this.listClients();
      fail(`No client called "${ref}". Existing clients: ${all.map((c) => c.name).join(", ") || "none yet"}`);
    }
    return row;
  }
  async createClient(name, currency = "HKD", withDefaultChart = true) {
    name = String(name || "").trim();
    if (!name) fail("The client needs a name");
    if (await this.db.get("SELECT 1 FROM clients WHERE lower(name)=lower(?)", name)) fail(`A client called "${name}" already exists`);
    return this.transaction(async () => {
      const { lastInsertRowid } = await this.db.insert("INSERT INTO clients (name, currency) VALUES (?, ?)", name, String(currency || "HKD").toUpperCase());
      const client = await this.getClient(Number(lastInsertRowid));
      if (withDefaultChart) {
        for (const [code, accName, type] of DEFAULT_CHART) await this.addAccount(client.id, code, accName, type);
      }
      const accounts = await this.listAccounts(client.id);
      return { ...client, accounts: accounts.length };
    });
  }
  async renameClient(ref, newName) {
    const c = await this.getClient(ref);
    newName = String(newName || "").trim();
    if (!newName) fail("The client needs a name");
    if (await this.db.get("SELECT 1 FROM clients WHERE lower(name)=lower(?) AND id<>?", newName, c.id)) {
      fail(`A client called "${newName}" already exists`);
    }
    await this.db.run("UPDATE clients SET name = ? WHERE id = ?", newName, c.id);
    return this.getClient(c.id);
  }
  /** Delete a client only when it has no journal entries, invoices/bills or bank statement lines. */
  async deleteClient(ref) {
    const c = await this.getClient(ref);
    const journals = (await this.db.get("SELECT COUNT(*) AS n FROM journal_entries WHERE client_id=?", c.id)).n;
    const docs = (await this.db.get("SELECT COUNT(*) AS n FROM documents WHERE client_id=?", c.id)).n;
    const bank = (await this.db.get("SELECT COUNT(*) AS n FROM bank_statement_lines WHERE client_id=?", c.id)).n;
    const contacts = (await this.db.get("SELECT COUNT(*) AS n FROM contacts WHERE client_id=?", c.id)).n;
    if (journals || docs || bank) {
      fail(`Cannot delete "${c.name}": it already has ${journals} journal entry(ies), ${docs} invoice(s)/bill(s) and ${bank} bank statement line(s). Empty clients only can be removed.`);
    }
    await this.db.run("DELETE FROM clients WHERE id=?", c.id);
    return { deleted: true, name: c.name, contacts_removed: contacts };
  }

  // ---------- chart of accounts ----------
  async listAccounts(clientRef, includeInactive = false) {
    const c = await this.getClient(clientRef);
    const includeArchived = includeInactive === true || includeInactive === "true" || includeInactive === "1" || (includeInactive && includeInactive.include_archived);
    const rows = await this.db.all(
      `SELECT id, code, name, type, active, subtype, description, enable_payments, is_system, archived_at
       FROM accounts WHERE client_id = ? ${includeArchived ? "" : "AND active = 1 AND archived_at IS NULL"}
       ORDER BY code`,
      c.id,
    );
    return rows.map((a) => ({
      ...a,
      active: !!a.active,
      enable_payments: !!a.enable_payments,
      is_system: !!a.is_system,
      archived: !!a.archived_at,
    }));
  }

  async getAccount(clientId, ref) {
    const row = await this.db.get(
      "SELECT * FROM accounts WHERE client_id = ? AND (code = ? OR lower(name) = lower(?))",
      clientId, String(ref).trim(), String(ref).trim(),
    );
    if (!row) fail(`No account "${ref}" in this client's chart of accounts`);
    return row;
  }
  async addAccount(clientRef, code, name, type, opts = {}) {
    const { subtype, description = "", enable_payments = false, is_system = false } = opts || {};
    const c = await this.getClient(clientRef);
    code = String(code || "").trim(); name = String(name || "").trim(); type = String(type || "").trim().toLowerCase();
    if (!code || !name) fail("An account needs a code and a name");
    if (!ACCOUNT_TYPES.includes(type)) fail("Account type must be one of: " + ACCOUNT_TYPES.join(", "));
    if (await this.db.get("SELECT 1 FROM accounts WHERE client_id=? AND code=?", c.id, code)) fail("Account code " + code + " already exists for this client");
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
    await this.db.run(
      "INSERT INTO accounts (client_id, code, name, type, subtype, description, enable_payments, is_system) VALUES (?,?,?,?,?,?,?,?)",
      c.id, code, name, type, sub, String(description || ""), pay, is_system ? 1 : 0,
    );
    const row = await this.getAccount(c.id, code);
    try { await this.addAuditNote(c.id, { entity_type: "account", entity_id: row.id, kind: "system", body: "Created account " + code + " " + name }); } catch (_) {}
    return row;
  }
  async updateAccount(clientRef, code, fields = {}) {
    const c = await this.getClient(clientRef);
    const a = await this.getAccount(c.id, code);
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
    await this.db.run("UPDATE accounts SET " + sets.join(", ") + " WHERE id=?", ...args);
    try { await this.addAuditNote(c.id, { entity_type: "account", entity_id: a.id, kind: "system", body: "Updated account " + a.code }); } catch (_) {}
    return this.getAccount(c.id, code);
  }
  async archiveAccount(clientRef, code) {
    const c = await this.getClient(clientRef);
    const a = await this.getAccount(c.id, code);
    if (a.is_system) fail("Account " + a.code + " " + a.name + " is a system account and cannot be archived");
    if (a.archived_at) fail("Account " + a.code + " is already archived");
    await this.db.run("UPDATE accounts SET active=0, archived_at=NOW() WHERE id=?", a.id);
    try { await this.addAuditNote(c.id, { entity_type: "account", entity_id: a.id, kind: "system", body: "Archived account " + a.code }); } catch (_) {}
    return this.getAccount(c.id, code);
  }
  async restoreAccount(clientRef, code) {
    const c = await this.getClient(clientRef);
    const a = await this.db.get("SELECT * FROM accounts WHERE client_id=? AND code=?", c.id, String(code).trim());
    if (!a) fail('No account "' + code + '"');
    if (!a.archived_at && a.active) fail("Account " + a.code + " is not archived");
    await this.db.run("UPDATE accounts SET active=1, archived_at=NULL WHERE id=?", a.id);
    try { await this.addAuditNote(c.id, { entity_type: "account", entity_id: a.id, kind: "system", body: "Restored account " + a.code }); } catch (_) {}
    return this.getAccount(c.id, code);
  }

  async #lines(entryId) {
    return this.db.all(
      `SELECT l.line_no, a.code, a.name AS account, l.description, l.debit, l.credit
       FROM journal_lines l JOIN accounts a ON a.id = l.account_id WHERE l.entry_id = ? ORDER BY l.line_no`,
      entryId,
    );
  }
  async #entry(clientId, entryNo) {
    const e = await this.db.get("SELECT * FROM journal_entries WHERE client_id=? AND entry_no=?", clientId, Number(entryNo));
    if (!e) fail(`No journal entry #${entryNo} for this client`);
    const lines = await this.#lines(e.id);
    const debit = lines.reduce((s, l) => s + l.debit, 0), credit = lines.reduce((s, l) => s + l.credit, 0);
    return { ...e, lines, total_debit: debit, total_credit: credit, balanced: debit === credit && debit > 0 };
  }
  async getEntry(clientRef, entryNo) {
    const c = await this.getClient(clientRef);
    return this.#format(await this.#entry(c.id, entryNo), c);
  }
  async #format(e, c) {
    const revOf = e.reverses_id ? (await this.db.get("SELECT entry_no FROM journal_entries WHERE id=?", e.reverses_id))?.entry_no : undefined;
    const revBy = (await this.db.get("SELECT entry_no FROM journal_entries WHERE reverses_id=? AND status='posted' ORDER BY entry_no LIMIT 1", e.id))?.entry_no;
    const autoRevBy = e.auto_reversed_by_id ? (await this.db.get("SELECT entry_no FROM journal_entries WHERE id=?", e.auto_reversed_by_id))?.entry_no : undefined;
    return {
      entry_no: e.entry_no, date: e.date, memo: e.memo, reference: e.reference, status: e.status,
      reverses_entry: revOf,
      reversed_by: revBy,
      auto_reverse_date: e.auto_reverse_date || undefined,
      auto_reversed_by: autoRevBy,
      source_type: e.source_type || undefined,
      manual_reversal_blocked: await this.#manualReversalBlock(e),
      lines: e.lines.map((l) => ({
        account: `${l.code} ${l.account}`, description: l.description || undefined,
        debit: l.debit ? fromCents(l.debit) : undefined, credit: l.credit ? fromCents(l.credit) : undefined,
      })),
      total_debit: fromCents(e.total_debit), total_credit: fromCents(e.total_credit), balanced: e.balanced, currency: c.currency,
    };
  }
  async #manualReversalBlock(e) {
    if (await this.db.get("SELECT 1 FROM document_payments WHERE journal_entry_id=? LIMIT 1", e.id))
      return "Reverse this payment from the invoice or bill history, not from manual journals.";
    if (await this.db.get("SELECT 1 FROM documents WHERE journal_entry_id=? OR void_entry_id=? LIMIT 1", e.id, e.id))
      return "Correct this entry from its invoice or bill, not from manual journals.";
    if (await this.db.get("SELECT 1 FROM depreciation_runs WHERE journal_entry_id=? LIMIT 1", e.id))
      return "Use the fixed asset depreciation workflow to correct this entry.";
    if (await this.db.get("SELECT 1 FROM credit_notes WHERE journal_entry_id=? LIMIT 1", e.id))
      return "Correct this entry from its credit note, not from manual journals.";
    if (await this.db.get("SELECT 1 FROM journal_lines l JOIN bank_match_allocations m ON m.journal_line_id=l.id WHERE l.entry_id=? LIMIT 1", e.id) ||
        await this.db.get("SELECT 1 FROM journal_lines l JOIN bank_matches m ON m.journal_line_id=l.id WHERE l.entry_id=? LIMIT 1", e.id))
      return "Unmatch the bank statement before reversing this entry.";
    if (e.reverses_id || (e.source_type && e.source_type !== "manual"))
      return "This is a system-generated entry; use its source workflow to correct it.";
    return null;
  }
  async reverseManualEntry(clientRef, entryNo, options = {}) {
    const c = await this.getClient(clientRef);
    const reason = await this.#manualReversalBlock(await this.#entry(c.id, entryNo));
    if (reason) fail(reason);
    return this.reverseEntry(c.id, entryNo, options);
  }
  async #writeLines(clientId, entryId, lines, { allowInactive = false } = {}) {
    if (!Array.isArray(lines) || lines.length < 2) fail("A journal entry needs at least two lines (one debit and one credit)");
    await this.db.run("DELETE FROM journal_lines WHERE entry_id=?", entryId);
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const acc = await this.getAccount(clientId, l.account);
      if (!acc.active && !allowInactive) fail(`Account ${acc.code} ${acc.name} is inactive`);
      const debit = toCents(l.debit), credit = toCents(l.credit);
      if (debit > 0 && credit > 0) fail(`Line ${i + 1} has both a debit and a credit; use one side only`);
      if (debit === 0 && credit === 0) fail(`Line ${i + 1} (${acc.code} ${acc.name}) has no amount`);
      await this.db.run(
        "INSERT INTO journal_lines (entry_id, line_no, account_id, description, debit, credit) VALUES (?,?,?,?,?,?)",
        entryId, i + 1, acc.id, String(l.description || ""), debit, credit,
      );
    }
  }
  /** Runs fn in a PostgreSQL transaction; nested calls automatically join the outer transaction. */
  async transaction(fn) { return this.db.tx(fn); }

  /** Create a draft journal entry. Drafts may be unbalanced; posting checks the balance. */
  async createDraft(clientRef, { date, memo = "", reference = "", lines, auto_reverse_date, is_cash_basis = false, source_type = "manual" }) {
    const c = await this.getClient(clientRef);
    checkDate(date);
    if (auto_reverse_date) checkDate(auto_reverse_date);
    return this.transaction(async () => {
      const next = (await this.db.get("SELECT COALESCE(MAX(entry_no),0)+1 AS n FROM journal_entries WHERE client_id=?", c.id)).n;
      const { lastInsertRowid } = await this.db.insert(
        "INSERT INTO journal_entries (client_id, entry_no, date, memo, reference, auto_reverse_date, is_cash_basis, source_type) VALUES (?,?,?,?,?,?,?,?)",
        c.id, next, date, String(memo), String(reference), auto_reverse_date || null, is_cash_basis ? 1 : 0, String(source_type || "manual"),
      );
      await this.#writeLines(c.id, Number(lastInsertRowid), lines, { allowInactive: source_type === "reversal" });
      return this.#format(await this.#entry(c.id, next), c);
    });
  }
  async updateDraft(clientRef, entryNo, { date, memo, reference, lines, auto_reverse_date, is_cash_basis } = {}) {
    const c = await this.getClient(clientRef);
    const e = await this.#entry(c.id, entryNo);
    if (e.status !== "draft") fail(`Journal entry #${entryNo} is ${e.status}. Posted entries are never edited; reverse it and post a corrected entry instead.`);
    return this.transaction(async () => {
      if (date !== undefined) { checkDate(date); await this.db.run("UPDATE journal_entries SET date=? WHERE id=?", date, e.id); }
      if (memo !== undefined) await this.db.run("UPDATE journal_entries SET memo=? WHERE id=?", String(memo), e.id);
      if (reference !== undefined) await this.db.run("UPDATE journal_entries SET reference=? WHERE id=?", String(reference), e.id);
      if (auto_reverse_date !== undefined) {
        if (auto_reverse_date === null || auto_reverse_date === "") await this.db.run("UPDATE journal_entries SET auto_reverse_date=NULL WHERE id=?", e.id);
        else { checkDate(auto_reverse_date); await this.db.run("UPDATE journal_entries SET auto_reverse_date=? WHERE id=?", auto_reverse_date, e.id); }
      }
      if (is_cash_basis !== undefined) await this.db.run("UPDATE journal_entries SET is_cash_basis=? WHERE id=?", is_cash_basis ? 1 : 0, e.id);
      if (lines !== undefined) await this.#writeLines(c.id, e.id, lines);
      return this.#format(await this.#entry(c.id, entryNo), c);
    });
  }
  async postEntry(clientRef, entryNo) {
    const c = await this.getClient(clientRef);
    return this.transaction(async () => {
      const e = await this.#entry(c.id, entryNo);
      if (e.status === "posted") fail(`Journal entry #${entryNo} is already posted`);
      if (e.status === "void") fail(`Journal entry #${entryNo} was discarded`);
      if (e.lines.length < 2) fail(`Journal entry #${entryNo} needs at least two lines`);
      if (e.total_debit !== e.total_credit) fail(`Journal entry #${entryNo} is not balanced: debits ${money(e.total_debit, c.currency)}, credits ${money(e.total_credit, c.currency)}, difference ${money(Math.abs(e.total_debit - e.total_credit), c.currency)}`);
      if (e.total_debit === 0) fail(`Journal entry #${entryNo} has no amounts`);
      await this.checkLockDate(c.id, e.date, { action: "post" });
      await this.db.run("UPDATE journal_entries SET status='posted', posted_at=NOW() WHERE id=?", e.id);
      await this.addAuditNote(c.id, { entity_type: "journal", entity_id: entryNo, kind: "system", body: `Posted journal entry #${entryNo} dated ${e.date}` });
      if (e.auto_reverse_date) {
        const today = new Date().toISOString().slice(0, 10);
        if (e.auto_reverse_date <= today) await this.processDueReversals(c.id, { as_of: today });
      }
      return this.#format(await this.#entry(c.id, entryNo), c);
    });
  }
  async discardDraft(clientRef, entryNo) {
    const c = await this.getClient(clientRef);
    const e = await this.#entry(c.id, entryNo);
    if (e.status !== "draft") fail(`Only drafts can be discarded; #${entryNo} is ${e.status}. Reverse a posted entry instead.`);
    await this.db.run("UPDATE journal_entries SET status='void' WHERE id=?", e.id);
    return { entry_no: e.entry_no, status: "void" };
  }
  /** Reverse a posted entry with a new posted entry that swaps debits and credits. */
  async reverseEntry(clientRef, entryNo, { date, memo } = {}) {
    const c = await this.getClient(clientRef);
    return this.transaction(async () => {
      const e = await this.#entry(c.id, entryNo);
      if (e.status !== "posted") fail(`Only posted entries can be reversed; #${entryNo} is ${e.status}`);
      const already = await this.db.get("SELECT entry_no FROM journal_entries WHERE reverses_id=? AND status='posted'", e.id);
      if (already) fail(`Journal entry #${entryNo} was already reversed by #${already.entry_no}`);
      let revDate = date || e.date;
      checkDate(revDate);
      revDate = await this.checkLockDate(c.id, revDate, { adjust: true, action: "reverse" });
      const lines = e.lines.map((l) => ({ account: l.code, description: l.description, debit: fromCents(l.credit), credit: fromCents(l.debit) }));
      const draft = await this.createDraft(c.id, { date: revDate, memo: memo || `Reversal of journal entry #${entryNo}${e.memo ? ": " + e.memo : ""}`, reference: e.reference, lines, source_type: "reversal" });
      await this.db.run("UPDATE journal_entries SET reverses_id=? WHERE client_id=? AND entry_no=?", e.id, c.id, draft.entry_no);
      const posted = await this.postEntry(c.id, draft.entry_no);
      await this.addAuditNote(c.id, { entity_type: "journal", entity_id: entryNo, kind: "system", body: `Reversed by journal entry #${posted.entry_no} dated ${revDate}` });
      return posted;
    });
  }
  async listEntries(clientRef, { status, from, to, limit = 100 } = {}) {
    const c = await this.getClient(clientRef);
    const where = ["e.client_id = ?"], args = [c.id];
    if (status) { where.push("e.status = ?"); args.push(status); }
    if (from) { where.push("e.date >= ?"); args.push(checkDate(from)); }
    if (to) { where.push("e.date <= ?"); args.push(checkDate(to)); }
    const rows = await this.db.all(`SELECT e.entry_no FROM journal_entries e WHERE ${where.join(" AND ")} ORDER BY e.date, e.entry_no LIMIT ?`, ...args, Number(limit));
    const out = [];
    for (const r of rows) out.push(await this.#format(await this.#entry(c.id, r.entry_no), c));
    return out;
  }

  // ---------- reports (posted entries only) ----------
  async #balances(clientId, { from, to } = {}) {
    const where = ["e.client_id = ?", "e.status = 'posted'"], args = [clientId];
    if (from) { where.push("e.date >= ?"); args.push(checkDate(from)); }
    if (to) { where.push("e.date <= ?"); args.push(checkDate(to)); }
    return this.db.all(
      `SELECT a.id, a.code, a.name, a.type, COALESCE(SUM(l.debit),0) AS debit, COALESCE(SUM(l.credit),0) AS credit
       FROM accounts a LEFT JOIN (SELECT l.* FROM journal_lines l JOIN journal_entries e ON e.id = l.entry_id WHERE ${where.join(" AND ")}) l ON l.account_id = a.id
       WHERE a.client_id = ? GROUP BY a.id ORDER BY a.code`,
      ...args, clientId,
    );
  }
  async trialBalance(clientRef, { as_of } = {}) {
    const c = await this.getClient(clientRef);
    const rows = (await this.#balances(c.id, { to: as_of })).map((r) => {
      const net = r.debit - r.credit;
      return { code: r.code, account: r.name, type: r.type, debit: net > 0 ? fromCents(net) : undefined, credit: net < 0 ? fromCents(-net) : undefined, _net: net };
    }).filter((r) => r._net !== 0);
    const debit = rows.reduce((s, r) => s + (r._net > 0 ? r._net : 0), 0);
    const credit = rows.reduce((s, r) => s + (r._net < 0 ? -r._net : 0), 0);
    return {
      client: c.name, currency: c.currency, as_of: as_of || "today (all posted entries)",
      rows: rows.map(({ _net, ...r }) => r), total_debit: fromCents(debit), total_credit: fromCents(credit), balanced: debit === credit,
    };
  }
  async generalLedger(clientRef, accountRef, { from, to } = {}) {
    const c = await this.getClient(clientRef);
    const a = await this.getAccount(c.id, accountRef);
    const where = ["l.account_id = ?", "e.status = 'posted'"], args = [a.id];
    if (from) { where.push("e.date >= ?"); args.push(checkDate(from)); }
    if (to) { where.push("e.date <= ?"); args.push(checkDate(to)); }
    const debitNormal = a.type === "asset" || a.type === "expense";
    const opening = from
      ? await this.db.get(
          `SELECT COALESCE(SUM(l.debit),0) AS debit, COALESCE(SUM(l.credit),0) AS credit
           FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id
           WHERE l.account_id=? AND e.status='posted' AND e.date<?`,
          a.id, checkDate(from),
        )
      : { debit: 0, credit: 0 };
    let running = debitNormal ? opening.debit - opening.credit : opening.credit - opening.debit;
    const openingBalance = running;
    const rawRows = await this.db.all(
      `SELECT e.entry_no, e.date, e.memo, l.description, l.debit, l.credit FROM journal_lines l
       JOIN journal_entries e ON e.id = l.entry_id WHERE ${where.join(" AND ")} ORDER BY e.date, e.entry_no, l.line_no`,
      ...args,
    );
    const rows = rawRows.map((r) => {
      running += debitNormal ? r.debit - r.credit : r.credit - r.debit;
      return {
        entry_no: r.entry_no, date: r.date, memo: r.description || r.memo,
        debit: r.debit ? fromCents(r.debit) : undefined,
        credit: r.credit ? fromCents(r.credit) : undefined,
        balance: fromCents(running),
      };
    });
    return { client: c.name, currency: c.currency, account: `${a.code} ${a.name}`, type: a.type, opening_balance: fromCents(openingBalance), rows, closing_balance: fromCents(running) };
  }
  async profitAndLoss(clientRef, { from, to } = {}) {
    const c = await this.getClient(clientRef);
    const rows = await this.#balances(c.id, { from, to });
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
  async #fiscalYearStart(clientId, asOf) {
    let fye = "03-31";
    try {
      const row = await this.db.get("SELECT financial_year_end FROM org_settings WHERE client_id=?", clientId);
      if (row && /^\d{2}-\d{2}$/.test(String(row.financial_year_end || ""))) fye = String(row.financial_year_end);
    } catch {}
    const ref = asOf || new Date().toISOString().slice(0, 10);
    const y = Number(ref.slice(0, 4));
    const [fyeM, fyeD] = fye.split("-").map(Number);
    const fyeThisYear = `${String(y).padStart(4, "0")}-${String(fyeM).padStart(2, "0")}-${String(fyeD).padStart(2, "0")}`;
    const prevEndYear = ref > fyeThisYear ? y : y - 1;
    const prevEnd = new Date(Date.UTC(prevEndYear, fyeM - 1, fyeD));
    prevEnd.setUTCDate(prevEnd.getUTCDate() + 1);
    return prevEnd.toISOString().slice(0, 10);
  }
  async balanceSheet(clientRef, { as_of } = {}) {
    const c = await this.getClient(clientRef);
    const rows = await this.#balances(c.id, { to: as_of });
    const pickCents = (type, sign) => rows.filter((r) => r.type === type).map((r) => ({ code: r.code, account: r.name, cents: sign * (r.debit - r.credit) })).filter((r) => r.cents !== 0);
    const assetsC = pickCents("asset", 1), liabC = pickCents("liability", -1), eqC = pickCents("equity", -1);
    const toOut = (xs) => xs.map(({ code, account, cents }) => ({ code, account, amount: fromCents(cents) }));
    const sumC = (xs) => xs.reduce((s, r) => s + r.cents, 0);

    const refDate = as_of || new Date().toISOString().slice(0, 10);
    const fyStart = await this.#fiscalYearStart(c.id, refDate);
    const prevDay = new Date(Date.parse(fyStart + "T00:00:00Z") - 86400000).toISOString().slice(0, 10);
    const plCents = async (range) => (await this.#balances(c.id, range))
      .reduce((s, r) => s + (r.type === "income" ? (r.credit - r.debit) : r.type === "expense" ? -(r.debit - r.credit) : 0), 0);
    const priorCents = await plCents({ to: prevDay });
    const currentCents = await plCents({ from: fyStart, to: as_of });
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
  async closeFinancialYear(clientRef, { year_end, retained_earnings_account = "3100", lock_period = false, memo } = {}) {
    const c = await this.getClient(clientRef);
    const end = checkDate(year_end);
    await this.checkLockDate(c.id, end, { action: "close financial year" });
    return this.transaction(async () => {
      let reAcc = await this.db.get("SELECT * FROM accounts WHERE client_id=? AND code=?", c.id, String(retained_earnings_account));
      if (!reAcc && String(retained_earnings_account) === "3100") {
        await this.addAccount(c.id, "3100", "Retained earnings", "equity");
        reAcc = await this.db.get("SELECT * FROM accounts WHERE client_id=? AND code=?", c.id, "3100");
      }
      if (!reAcc) fail(`Retained earnings account ${retained_earnings_account} not found`);
      if (reAcc.type !== "equity") fail(`Retained earnings account ${reAcc.code} must be an equity account`);
      if (!reAcc.active) fail(`Retained earnings account ${reAcc.code} is inactive`);

      const rows = (await this.#balances(c.id, { to: end })).filter((r) => r.type === "income" || r.type === "expense");
      const lines = [];
      let netProfitCents = 0;
      for (const r of rows) {
        const netCredit = r.credit - r.debit;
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
      const draft = await this.createDraft(c.id, {
        date: end,
        memo: memo || `Year-end close as of ${end}`,
        reference: `YE-${end}`,
        lines,
        source_type: "year_end_close",
      });
      const posted = await this.postEntry(c.id, draft.entry_no);
      if (lock_period) {
        await this.db.run(
          "INSERT INTO org_settings (client_id, lock_date) VALUES (?, ?) ON CONFLICT(client_id) DO UPDATE SET lock_date=excluded.lock_date",
          c.id, end,
        );
      }
      await this.addAuditNote(c.id, { entity_type: "client", entity_id: c.id, kind: "system", body: `Closed financial year ${end} (entry #${posted.entry_no}, net ${money(netProfitCents, c.currency)})` });
      return {
        closed: true,
        year_end: end,
        retained_earnings_account: `${reAcc.code} ${reAcc.name}`,
        net_profit: fromCents(netProfitCents),
        journal_entry: posted,
        lock_date: lock_period ? end : await this.getLockDate(c.id),
      };
    });
  }
  /** Post opening / conversion balances as a balanced journal entry. */
  async postOpeningBalances(clientRef, { date, balances, memo = "Opening / conversion balances", reference = "OPENING" } = {}) {
    const c = await this.getClient(clientRef);
    const d = checkDate(date);
    await this.checkLockDate(c.id, d, { action: "post opening balances" });
    if (!Array.isArray(balances) || balances.length < 2) fail("Provide at least two balanced account lines for opening balances");
    return this.transaction(async () => {
      const lines = balances.map((b) => ({
        account: b.account,
        description: b.description || "Opening balance",
        debit: b.debit || 0,
        credit: b.credit || 0,
      }));
      const draft = await this.createDraft(c.id, { date: d, memo, reference, lines, source_type: "opening_balance" });
      const posted = await this.postEntry(c.id, draft.entry_no);
      await this.addAuditNote(c.id, { entity_type: "client", entity_id: c.id, kind: "system", body: `Posted opening balances dated ${d} (entry #${posted.entry_no})` });
      return { posted: true, date: d, journal_entry: posted };
    });
  }
}
