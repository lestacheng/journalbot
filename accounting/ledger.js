// Core double-entry rules and reports.
import { ACCOUNT_TYPES, DEFAULT_CHART } from "./db.js";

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
  if (!DATE_RE.test(d || "") || Number.isNaN(Date.parse(d))) fail(`"${d}" is not a date in YYYY-MM-DD format`);
  return d;
}

export class Ledger {
  constructor(db) { this.db = db; }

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
    return this.db.prepare(`SELECT id, code, name, type, active FROM accounts WHERE client_id = ? ${includeInactive ? "" : "AND active = 1"}
      ORDER BY code`).all(c.id).map((a) => ({ ...a, active: !!a.active }));
  }
  getAccount(clientId, ref) {
    const row = this.db.prepare("SELECT * FROM accounts WHERE client_id = ? AND (code = ? OR lower(name) = lower(?))")
      .get(clientId, String(ref).trim(), String(ref).trim());
    if (!row) fail(`No account "${ref}" in this client's chart of accounts`);
    return row;
  }
  addAccount(clientRef, code, name, type) {
    const c = this.getClient(clientRef);
    code = String(code || "").trim(); name = String(name || "").trim(); type = String(type || "").trim().toLowerCase();
    if (!code || !name) fail("An account needs a code and a name");
    if (!ACCOUNT_TYPES.includes(type)) fail(`Account type must be one of: ${ACCOUNT_TYPES.join(", ")}`);
    if (this.db.prepare("SELECT 1 FROM accounts WHERE client_id=? AND code=?").get(c.id, code)) fail(`Account code ${code} already exists for ${c.name}`);
    const { lastInsertRowid } = this.db.prepare("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)").run(c.id, code, name, type);
    return this.db.prepare("SELECT id, code, name, type FROM accounts WHERE id=?").get(Number(lastInsertRowid));
  }

  // ---------- journal entries ----------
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
      lines: e.lines.map((l) => ({ account: `${l.code} ${l.account}`, description: l.description || undefined,
        debit: l.debit ? fromCents(l.debit) : undefined, credit: l.credit ? fromCents(l.credit) : undefined })),
      total_debit: fromCents(e.total_debit), total_credit: fromCents(e.total_credit), balanced: e.balanced, currency: c.currency,
    };
  }
  #writeLines(clientId, entryId, lines) {
    if (!Array.isArray(lines) || lines.length < 2) fail("A journal entry needs at least two lines (one debit and one credit)");
    this.db.prepare("DELETE FROM journal_lines WHERE entry_id=?").run(entryId);
    const ins = this.db.prepare("INSERT INTO journal_lines (entry_id, line_no, account_id, description, debit, credit) VALUES (?,?,?,?,?,?)");
    lines.forEach((l, i) => {
      const acc = this.getAccount(clientId, l.account);
      if (!acc.active) fail(`Account ${acc.code} ${acc.name} is inactive`);
      const debit = toCents(l.debit), credit = toCents(l.credit);
      if (debit > 0 && credit > 0) fail(`Line ${i + 1} has both a debit and a credit; use one side only`);
      if (debit === 0 && credit === 0) fail(`Line ${i + 1} (${acc.code} ${acc.name}) has no amount`);
      ins.run(entryId, i + 1, acc.id, String(l.description || ""), debit, credit);
    });
  }
  // Runs fn in a transaction. If already inside one (e.g. issuing an invoice), joins it instead of nesting.
  #tx(fn) {
    if (this.db.isTransaction) return fn();
    this.db.exec("BEGIN");
    try { const r = fn(); this.db.exec("COMMIT"); return r; } catch (e) { this.db.exec("ROLLBACK"); throw e; }
  }
  /** Public wrapper so the invoice / bill / bank modules can share one transaction. */
  transaction(fn) { return this.#tx(fn); }
  /** Create a draft journal entry. Drafts may be unbalanced; posting checks the balance. */
  createDraft(clientRef, { date, memo = "", reference = "", lines }) {
    const c = this.getClient(clientRef);
    checkDate(date);
    return this.#tx(() => {
      const next = this.db.prepare("SELECT COALESCE(MAX(entry_no),0)+1 AS n FROM journal_entries WHERE client_id=?").get(c.id).n;
      const { lastInsertRowid } = this.db.prepare("INSERT INTO journal_entries (client_id, entry_no, date, memo, reference) VALUES (?,?,?,?,?)")
        .run(c.id, next, date, String(memo), String(reference));
      this.#writeLines(c.id, Number(lastInsertRowid), lines);
      return this.#format(this.#entry(c.id, next), c);
    });
  }
  updateDraft(clientRef, entryNo, { date, memo, reference, lines }) {
    const c = this.getClient(clientRef);
    const e = this.#entry(c.id, entryNo);
    if (e.status !== "draft") fail(`Journal entry #${entryNo} is ${e.status}. Posted entries are never edited; reverse it and post a corrected entry instead.`);
    return this.#tx(() => {
      if (date !== undefined) { checkDate(date); this.db.prepare("UPDATE journal_entries SET date=? WHERE id=?").run(date, e.id); }
      if (memo !== undefined) this.db.prepare("UPDATE journal_entries SET memo=? WHERE id=?").run(String(memo), e.id);
      if (reference !== undefined) this.db.prepare("UPDATE journal_entries SET reference=? WHERE id=?").run(String(reference), e.id);
      if (lines !== undefined) this.#writeLines(c.id, e.id, lines);
      return this.#format(this.#entry(c.id, entryNo), c);
    });
  }
  postEntry(clientRef, entryNo) {
    const c = this.getClient(clientRef);
    const e = this.#entry(c.id, entryNo);
    if (e.status === "posted") fail(`Journal entry #${entryNo} is already posted`);
    if (e.status === "void") fail(`Journal entry #${entryNo} was discarded`);
    if (e.lines.length < 2) fail(`Journal entry #${entryNo} needs at least two lines`);
    if (e.total_debit !== e.total_credit) fail(`Journal entry #${entryNo} is not balanced: debits ${money(e.total_debit, c.currency)}, credits ${money(e.total_credit, c.currency)}, difference ${money(Math.abs(e.total_debit - e.total_credit), c.currency)}`);
    if (e.total_debit === 0) fail(`Journal entry #${entryNo} has no amounts`);
    this.db.prepare("UPDATE journal_entries SET status='posted', posted_at=datetime('now') WHERE id=?").run(e.id);
    return this.#format(this.#entry(c.id, entryNo), c);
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
    const e = this.#entry(c.id, entryNo);
    if (e.status !== "posted") fail(`Only posted entries can be reversed; #${entryNo} is ${e.status}`);
    const already = this.db.prepare("SELECT entry_no FROM journal_entries WHERE reverses_id=? AND status='posted'").get(e.id);
    if (already) fail(`Journal entry #${entryNo} was already reversed by #${already.entry_no}`);
    const lines = e.lines.map((l) => ({ account: l.code, description: l.description, debit: fromCents(l.credit), credit: fromCents(l.debit) }));
    const draft = this.createDraft(c.id, { date: date || e.date, memo: memo || `Reversal of journal entry #${entryNo}${e.memo ? ": " + e.memo : ""}`, reference: e.reference, lines });
    this.db.prepare("UPDATE journal_entries SET reverses_id=? WHERE client_id=? AND entry_no=?").run(e.id, c.id, draft.entry_no);
    return this.postEntry(c.id, draft.entry_no);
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
    let running = 0;
    const rows = this.db.prepare(`SELECT e.entry_no, e.date, e.memo, l.description, l.debit, l.credit FROM journal_lines l
      JOIN journal_entries e ON e.id = l.entry_id WHERE ${where.join(" AND ")} ORDER BY e.date, e.entry_no, l.line_no`).all(...args)
      .map((r) => { running += debitNormal ? r.debit - r.credit : r.credit - r.debit;
        return { entry_no: r.entry_no, date: r.date, memo: r.description || r.memo, debit: r.debit ? fromCents(r.debit) : undefined,
          credit: r.credit ? fromCents(r.credit) : undefined, balance: fromCents(running) }; });
    return { client: c.name, currency: c.currency, account: `${a.code} ${a.name}`, type: a.type, rows, closing_balance: fromCents(running) };
  }
  profitAndLoss(clientRef, { from, to } = {}) {
    const c = this.getClient(clientRef);
    const rows = this.#balances(c.id, { from, to });
    const income = rows.filter((r) => r.type === "income").map((r) => ({ code: r.code, account: r.name, amount: fromCents(r.credit - r.debit) })).filter((r) => r.amount !== 0);
    const expenses = rows.filter((r) => r.type === "expense").map((r) => ({ code: r.code, account: r.name, amount: fromCents(r.debit - r.credit) })).filter((r) => r.amount !== 0);
    const ti = income.reduce((s, r) => s + r.amount, 0), te = expenses.reduce((s, r) => s + r.amount, 0);
    return { client: c.name, currency: c.currency, period: { from: from || "start", to: to || "today" }, income, total_income: Math.round(ti * 100) / 100,
      expenses, total_expenses: Math.round(te * 100) / 100, net_profit: Math.round((ti - te) * 100) / 100 };
  }
  balanceSheet(clientRef, { as_of } = {}) {
    const c = this.getClient(clientRef);
    const rows = this.#balances(c.id, { to: as_of });
    const pick = (type, sign) => rows.filter((r) => r.type === type).map((r) => ({ code: r.code, account: r.name, amount: fromCents(sign * (r.debit - r.credit)) })).filter((r) => r.amount !== 0);
    const assets = pick("asset", 1), liabilities = pick("liability", -1), equity = pick("equity", -1);
    const sum = (xs) => Math.round(xs.reduce((s, r) => s + r.amount, 0) * 100) / 100;
    const profit = this.profitAndLoss(c.id, { to: as_of }).net_profit;
    const totalEquity = Math.round((sum(equity) + profit) * 100) / 100;
    return { client: c.name, currency: c.currency, as_of: as_of || "today", assets, total_assets: sum(assets), liabilities, total_liabilities: sum(liabilities),
      equity: [...equity, { code: "", account: "Profit / (loss) for the period", amount: profit }], total_equity: totalEquity,
      total_liabilities_and_equity: Math.round((sum(liabilities) + totalEquity) * 100) / 100,
      balanced: Math.round(sum(assets) * 100) === Math.round((sum(liabilities) + totalEquity) * 100) };
  }
}
