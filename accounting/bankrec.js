// Bank reconciliation: copy the bank statement lines into JournalBot, match them to posted journal lines on the
// same bank account, and report whether the books and the bank statement agree.
//
// Matching is one-to-one. A match must be the same amount and the same direction (money in = debit on the bank
// account, money out = credit). Auto-match only matches when there is exactly one possible partner on each side.
import { AccountingError, checkDate, fromCents, toCents } from "./ledger.js";
import { today } from "./trade.js";
import { isPaymentAccount } from "./accounting_upgrade.js";

const fail = (msg) => { throw new AccountingError(msg); };
const dayNumber = (d) => Math.round(Date.parse(d + "T00:00:00Z") / 86400000);
const daysApart = (a, b) => Math.abs(dayNumber(a) - dayNumber(b));

/** Split one pasted row: tab, semicolon, pipe, or CSV; quote amounts containing commas in CSV. */
function splitRow(line) {
  const separators = new Set();
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') { if (quoted && line[i + 1] === '"') i++; else quoted = !quoted; }
    else if (!quoted && /[\t|;,]/.test(line[i])) separators.add(line[i]);
  }
  const sep = ['\t', '|', ';', ','].find(c => separators.has(c)) || ',';
  const out = []; let cur = ""; let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; continue; }
    if (ch === sep && !q) { out.push(cur); cur = ""; continue; }
    cur += ch;
  }
  if (q) fail('Unclosed quoted field in statement row');
  out.push(cur);
  return out;
}

function parseAmount(v) {
  if (v === undefined || v === null) return 0;
  let s = String(v).trim().replace(/^(HKD|HK\$|\$)\s*/i, "").replace(/,/g, "").trim();
  if (!s) return 0;
  let sign = 1;
  if (/^\(.*\)$/.test(s)) { sign = -1; s = s.slice(1, -1); }
  if (s.startsWith("-")) { sign = -1; s = s.slice(1); }
  if (s.startsWith("+")) s = s.slice(1);
  return sign * toCents(s.trim());
}

function normaliseDate(v) {
  const s = String(v || "").trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if (m) return checkDate(`${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s); // day/month/year (Hong Kong style)
  if (m) return checkDate(`${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`);
  fail(`"${s}" is not a date. Use YYYY-MM-DD or DD/MM/YYYY.`);
}

const HEADER_WORDS = { date: /^(date|transaction date|value date|posting date)$/i, description: /^(description|details|narrative|particulars|transaction)$/i,
  money_in: /^(money in|deposit|deposits|credit|credits|in|paid in)$/i, money_out: /^(money out|withdrawal|withdrawals|debit|debits|out|paid out)$/i,
  amount: /^(amount|amount \(hkd\)|hkd)$/i, reference: /^(reference|ref|ref\.|cheque no\.?|cheque)$/i };

/** Turn pasted bank statement text into rows {date, description, money_in, money_out, reference} (amounts in dollars). */
export function parsePastedStatement(text) {
  const rows = String(text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => splitRow(l).map((c) => c.trim()));
  if (!rows.length) fail("No statement lines found in the pasted text");
  let cols = null;
  const first = rows[0];
  if (!/\d/.test(first[0] || "") || Object.values(HEADER_WORDS).some((re) => first.some((c) => re.test(c)))) {
    cols = {};
    first.forEach((c, i) => { for (const [k, re] of Object.entries(HEADER_WORDS)) if (re.test(c) && cols[k] === undefined) cols[k] = i; });
    if (cols.date === undefined) cols = null; else rows.shift();
  }
  return rows.map((r, idx) => {
    if (cols && r.length !== first.length) fail(`Row ${idx + 1} has ${r.length} columns; the header has ${first.length}. Quote fields containing commas.`);
    if (!cols && (r.length < 3 || r.length > 5)) fail(`Row ${idx + 1} needs 3 to 5 columns. Quote fields containing commas.`);
    const at = (k, fallback) => (cols && cols[k] !== undefined ? r[cols[k]] : cols ? undefined : r[fallback]);
    const date = normaliseDate(at("date", 0));
    const description = at("description", 1) || "";
    let money_in = 0, money_out = 0;
    // Signed single-amount column: when the header says "amount", or (no header) when the row has exactly 3 columns.
    const signed = cols ? (cols.amount !== undefined && cols.money_in === undefined ? parseAmount(r[cols.amount]) : null) : (r.length === 3 ? parseAmount(r[2]) : null);
    if (signed !== null && !(cols && cols.money_in !== undefined)) {
      if (signed > 0) money_in = signed; else money_out = -signed;
    } else {
      money_in = Math.abs(parseAmount(at("money_in", 2)));
      money_out = Math.abs(parseAmount(at("money_out", 3)));
    }
    const reference = (cols ? (cols.reference !== undefined ? r[cols.reference] : "") : r.length >= 5 ? r[4] : signed !== null && r.length === 4 ? r[3] : "") || "";
    if ((money_in > 0) === (money_out > 0)) fail(`Row ${idx + 1} (${date} ${description}) needs either money in or money out, not both and not neither`);
    return { date, description, money_in: fromCents(money_in), money_out: fromCents(money_out), reference };
  });
}

export class BankRec {
  constructor(ledger) { this.ledger = ledger; this.db = ledger.db; }

  async #bank(clientId, ref) {
    const a = await this.ledger.getAccount(clientId, ref || "1010");
    // Prefer subtype / enable_payments; fall back to legacy asset-not-AR/stock rule + credit card 2200
    if (!isPaymentAccount(a) && a.code !== "2200") {
      fail(a.code + " " + a.name + " is not a bank or credit card account");
    }
    return a;
  }
  /** Public alias used by bank rules / UI. */
  async paymentAccount(clientId, ref) { return this.#bank(clientId, ref); }

  async bankAccounts(clientRef) {
    const c = await this.ledger.getClient(clientRef);
    const accounts = await this.ledger.listAccounts(c.id);
    return accounts.filter((a) => {
      if (/^(1100|1200|15\d\d)$/.test(a.code)) return false;
      return isPaymentAccount(a) || a.code === "2200" || a.subtype === "bank" || a.subtype === "credit_card";
    }).map((a) => ({ code: a.code, name: a.name, type: a.type, subtype: a.subtype }));
  }

  async allocatedToStatement(statementLineId) {
    const row = await this.db.get("SELECT COALESCE(SUM(amount),0) AS s FROM bank_match_allocations WHERE statement_line_id=?", Number(statementLineId));
    return row?.s || 0;
  }
  async allocatedToJournalLine(journalLineId) {
    const row = await this.db.get("SELECT COALESCE(SUM(amount),0) AS s FROM bank_match_allocations WHERE journal_line_id=?", Number(journalLineId));
    return row?.s || 0;
  }
  #stmtAmount(s) { return s.money_in || s.money_out || 0; }
  #bookAmount(b) { return b.debit || b.credit || 0; }

  /** Add statement lines. Give `lines` (array) or `pasted` (text copied from the statement). Duplicates are skipped unless allow_duplicates. */
  async addStatementLines(clientRef, { bank_account, lines, pasted, allow_duplicates = false }) {
    const c = await this.ledger.getClient(clientRef);
    const bank = await this.#bank(c.id, bank_account);
    let rows = Array.isArray(lines) ? [...lines] : [];
    if (pasted) rows = rows.concat(parsePastedStatement(pasted));
    if (!rows.length) fail("No statement lines given. Give lines, or paste the statement rows as text.");
    const prepared = rows.map((l, i) => {
      const date = normaliseDate(l.date);
      let money_in = parseAmount(l.money_in), money_out = parseAmount(l.money_out);
      if (l.amount !== undefined && l.amount !== null && l.amount !== "" && !money_in && !money_out) {
        const s = parseAmount(l.amount);
        if (s > 0) money_in = s; else money_out = -s;
      }
      if ((money_in > 0) === (money_out > 0)) fail(`Line ${i + 1} (${date} ${l.description || ""}) needs either money in or money out, not both and not neither`);
      return { date, description: String(l.description || ""), reference: String(l.reference || ""), money_in, money_out };
    });
    return this.ledger.transaction(async () => {
      const added = [], skipped = [];
      const seenInBatch = new Set();
      for (const p of prepared) {
        await this.ledger.checkLockDate(c.id, p.date, { action: "add bank statement line" });
        const key = JSON.stringify(p);
        const exists = await this.db.get(
          `SELECT id FROM bank_statement_lines WHERE client_id=? AND bank_account_id=? AND date=? AND description=? AND reference=? AND money_in=? AND money_out=?`,
          c.id, bank.id, p.date, p.description, p.reference, p.money_in, p.money_out
        );
        if (!allow_duplicates && (exists || seenInBatch.has(key))) { skipped.push({ ...this.#fmtStmt(p), reason: "already recorded" }); continue; }
        seenInBatch.add(key);
        const { lastInsertRowid } = await this.db.insert(
          "INSERT INTO bank_statement_lines (client_id, bank_account_id, date, description, reference, money_in, money_out) VALUES (?,?,?,?,?,?,?)",
          c.id, bank.id, p.date, p.description, p.reference, p.money_in, p.money_out
        );
        added.push(this.#fmtStmt(await this.#stmtById(Number(lastInsertRowid))));
      }
      return { client: c.name, bank_account: `${bank.code} ${bank.name}`, added: added.length, skipped_duplicates: skipped.length,
        statement_lines: added, skipped: skipped.length ? skipped : undefined };
    });
  }
  #fmtStmt(s) {
    return { statement_line: s.id, id: s.id, date: s.date, description: s.description || undefined, reference: s.reference || undefined,
      money_in: s.money_in ? fromCents(s.money_in) : undefined, money_out: s.money_out ? fromCents(s.money_out) : undefined,
      discuss_note: s.discuss_note || undefined };
  }
  async #stmtById(id) {
    return this.db.get("SELECT * FROM bank_statement_lines WHERE id=?", id);
  }
  /** Posted journal lines on the bank account (book side). Net = debit - credit (money in positive). */
  async #bookLines(clientId, bankId, asOf) {
    const where = ["l.account_id=?", "e.status='posted'"], args = [bankId];
    if (asOf) { where.push("e.date<=?"); args.push(asOf); }
    return this.db.all(`SELECT l.id AS journal_line_id, e.entry_no, l.line_no, e.date, COALESCE(NULLIF(l.description,''), e.memo) AS description, e.reference,
        l.debit, l.credit, m.statement_line_id
      FROM journal_lines l JOIN journal_entries e ON e.id = l.entry_id
      LEFT JOIN bank_matches m ON m.journal_line_id = l.id${asOf ? " AND EXISTS (SELECT 1 FROM bank_statement_lines matched_s WHERE matched_s.id=m.statement_line_id AND matched_s.date<=?)" : ""}
      WHERE ${where.join(" AND ")} ORDER BY e.date, e.entry_no, l.line_no`, ...(asOf ? [asOf, ...args] : args));
  }
  async #stmtLines(clientId, bankId, asOf) {
    const where = ["s.client_id=?", "s.bank_account_id=?"], args = [clientId, bankId];
    if (asOf) { where.push("s.date<=?"); args.push(asOf); }
    return this.db.all(`SELECT s.*, m.journal_line_id, m.method FROM bank_statement_lines s LEFT JOIN bank_matches m ON m.statement_line_id = s.id${asOf ? " AND EXISTS (SELECT 1 FROM journal_lines matched_l JOIN journal_entries matched_e ON matched_e.id=matched_l.entry_id WHERE matched_l.id=m.journal_line_id AND matched_e.date<=?)" : ""}
      WHERE ${where.join(" AND ")} ORDER BY s.date, s.id`, ...(asOf ? [asOf, ...args] : args));
  }
  async #fmtBook(b) {
    const allocated = b.journal_line_id ? await this.allocatedToJournalLine(b.journal_line_id) : 0;
    return { journal_entry: b.entry_no, journal_line: b.line_no, journal_line_id: b.journal_line_id, date: b.date, description: b.description || undefined, reference: b.reference || undefined,
      money_in: b.debit ? fromCents(b.debit) : undefined, money_out: b.credit ? fromCents(b.credit) : undefined,
      allocated: allocated ? fromCents(allocated) : undefined, remaining: fromCents(Math.max(0, this.#bookAmount(b) - allocated)) };
  }

  async listStatementLines(clientRef, { bank_account, from, to, unmatched_only } = {}) {
    const c = await this.ledger.getClient(clientRef);
    const bank = await this.#bank(c.id, bank_account);
    if (typeof unmatched_only === "string") unmatched_only = unmatched_only === "true" || unmatched_only === "1";
    let rows = await this.#stmtLines(c.id, bank.id);
    if (from) rows = rows.filter((s) => s.date >= checkDate(from));
    if (to) rows = rows.filter((s) => s.date <= checkDate(to));
    if (unmatched_only) rows = rows.filter((s) => !s.journal_line_id);
    const bookRows = await this.#bookLines(c.id, bank.id);
    const books = new Map(bookRows.map((b) => [b.journal_line_id, b]));
    const statement_lines = [];
    for (const s of rows) {
      const allocs = await this.db.all(`SELECT a.journal_line_id, a.amount, l.line_no, e.entry_no FROM bank_match_allocations a
        JOIN journal_lines l ON l.id = a.journal_line_id JOIN journal_entries e ON e.id = l.entry_id WHERE a.statement_line_id=? ORDER BY a.amount DESC`, s.id);
      const allocated = allocs.reduce((t, a) => t + a.amount, 0);
      const target = this.#stmtAmount(s);
      statement_lines.push({ ...this.#fmtStmt(s),
        matched_to: s.journal_line_id ? await this.#fmtBook(books.get(s.journal_line_id)) : undefined, match_method: s.method || undefined,
        allocated: allocated ? fromCents(allocated) : undefined,
        partly_matched: allocated > 0 && allocated < target ? true : undefined,
        allocations: allocs.length ? allocs.map((a) => ({ journal_entry: a.entry_no, journal_line: a.line_no, amount: fromCents(a.amount) })) : undefined });
    }
    return { client: c.name, bank_account: `${bank.code} ${bank.name}`, statement_lines };
  }

  async #getStmt(clientId, bankId, id) {
    const s = await this.db.get(`SELECT s.*, m.journal_line_id FROM bank_statement_lines s LEFT JOIN bank_matches m ON m.statement_line_id=s.id WHERE s.id=?`, Number(id));
    if (!s || s.client_id !== clientId) fail(`No bank statement line ${id} for this client`);
    if (s.bank_account_id !== bankId) fail(`Bank statement line ${id} belongs to another bank account`);
    return s;
  }
  /** Find the book line: by journal line id, or by entry number (and line number if the entry has several lines on this bank account). */
  async #findBook(clientId, bankId, { journal_line_id, journal_entry, journal_line }) {
    const books = await this.#bookLines(clientId, bankId);
    if (journal_line_id) {
      const b = books.find((x) => x.journal_line_id === Number(journal_line_id));
      if (!b) fail(`Journal line ${journal_line_id} is not a posted line on this bank account`);
      return b;
    }
    if (journal_entry === undefined || journal_entry === null) fail("Which book entry? Give the journal entry number.");
    let cands = books.filter((x) => x.entry_no === Number(journal_entry));
    if (journal_line) cands = cands.filter((x) => x.line_no === Number(journal_line));
    if (!cands.length) fail(`Journal entry #${journal_entry} has no posted line on this bank account`);
    if (cands.length > 1) fail(`Journal entry #${journal_entry} has ${cands.length} lines on this bank account; say which one with journal_line (${cands.map((x) => `${x.line_no}: ${money2(x)}`).join(", ")})`);
    return cands[0];
  }

  async match(clientRef, { bank_account, statement_line, journal_entry, journal_line, journal_line_id }, method = "manual") {
    const c = await this.ledger.getClient(clientRef);
    const bank = await this.#bank(c.id, bank_account);
    const s = await this.#getStmt(c.id, bank.id, statement_line);
    await this.ledger.checkLockDate(c.id, s.date, { action: "match bank statement line" });
    if (s.journal_line_id) fail(`Bank statement line ${s.id} is already matched. Unmatch it first to change the match.`);
    const b = await this.#findBook(c.id, bank.id, { journal_line_id, journal_entry, journal_line });
    if (b.statement_line_id) fail(`Journal entry #${b.entry_no} (line ${b.line_no}) is already matched to bank statement line ${b.statement_line_id}`);
    if (s.money_in !== b.debit || s.money_out !== b.credit) {
      fail(`The amounts do not agree: statement line ${s.id} is ${money2(s)}, book line (entry #${b.entry_no}) is ${money2(b)}. Only the same amount in the same direction can be matched.`);
    }
    return this.ledger.transaction(async () => {
      await this.db.run("INSERT INTO bank_matches (statement_line_id, journal_line_id, method) VALUES (?,?,?)", s.id, b.journal_line_id, method);
      const amt = this.#stmtAmount(s);
      await this.db.run(
        "INSERT INTO bank_match_allocations (statement_line_id, journal_line_id, amount, method) VALUES (?,?,?,?) ON CONFLICT (statement_line_id, journal_line_id) DO UPDATE SET amount = excluded.amount, method = excluded.method",
        s.id, b.journal_line_id, amt, method
      );
      return { matched: true, method, statement_line: this.#fmtStmt(s), book_line: await this.#fmtBook(b),
        days_apart: daysApart(s.date, b.date) || undefined };
    });
  }

  async unmatch(clientRef, { bank_account, statement_line }) {
    const c = await this.ledger.getClient(clientRef);
    const bank = await this.#bank(c.id, bank_account);
    const s = await this.#getStmt(c.id, bank.id, statement_line);
    await this.ledger.checkLockDate(c.id, s.date, { action: "unmatch bank statement line" });
    if (!s.journal_line_id && !((await this.allocatedToStatement(s.id)) > 0)) fail(`Bank statement line ${s.id} is not matched`);
    return this.ledger.transaction(async () => {
      await this.db.run("DELETE FROM bank_matches WHERE statement_line_id=?", s.id);
      await this.db.run("DELETE FROM bank_match_allocations WHERE statement_line_id=?", s.id);
      return { unmatched: true, statement_line: this.#fmtStmt(s) };
    });
  }

  /** Auto-match: exact amount and direction, dates the same or within `days` days, and only when unambiguous on both sides. */
  async autoMatch(clientRef, { bank_account, days = 3, as_of } = {}) {
    const c = await this.ledger.getClient(clientRef);
    const bank = await this.#bank(c.id, bank_account);
    days = Number(days);
    if (!Number.isInteger(days) || days < 0 || days > 31) fail("days must be a whole number from 0 to 31");
    if (as_of) checkDate(as_of);
    return this.ledger.transaction(async () => {
      const stmts = (await this.#stmtLines(c.id, bank.id, as_of)).filter((s) => !s.journal_line_id);
      const books = (await this.#bookLines(c.id, bank.id, as_of)).filter((b) => !b.statement_line_id);
      const fits = (s, b) => s.money_in === b.debit && s.money_out === b.credit && daysApart(s.date, b.date) <= days;
      const sCands = new Map(stmts.map((s) => [s.id, books.filter((b) => fits(s, b))]));
      const bCount = new Map();
      for (const list of sCands.values()) for (const b of list) bCount.set(b.journal_line_id, (bCount.get(b.journal_line_id) || 0) + 1);
      const matched = [], ambiguous = [], none = [];
      for (const s of stmts) {
        const list = sCands.get(s.id);
        if (list.length === 1 && bCount.get(list[0].journal_line_id) === 1) {
          await this.db.run("INSERT INTO bank_matches (statement_line_id, journal_line_id, method) VALUES (?,?,'auto')", s.id, list[0].journal_line_id);
          await this.db.run(
            "INSERT INTO bank_match_allocations (statement_line_id, journal_line_id, amount, method) VALUES (?,?,?,'auto') ON CONFLICT (statement_line_id, journal_line_id) DO UPDATE SET amount = excluded.amount, method = excluded.method",
            s.id, list[0].journal_line_id, this.#stmtAmount(s)
          );
          matched.push({ statement_line: this.#fmtStmt(s), book_line: await this.#fmtBook(list[0]) });
        } else if (list.length >= 1) {
          const possible_book_lines = [];
          for (const b of list) possible_book_lines.push(await this.#fmtBook(b));
          ambiguous.push({ statement_line: this.#fmtStmt(s), possible_book_lines,
            reason: list.length > 1 ? "more than one book line fits" : "that book line also fits another statement line" });
        } else none.push(this.#fmtStmt(s));
      }
      return { client: c.name, bank_account: `${bank.code} ${bank.name}`, rule: `same amount and direction, dates within ${days} day(s), only when there is exactly one possible match`,
        matched: matched.length, left_for_manual_match: ambiguous.length, no_match_found: none.length,
        matches: matched, ambiguous: ambiguous.length ? ambiguous : undefined, unmatched_statement_lines: none.length ? none : undefined };
    });
  }

  /** Reconciliation report as of a date. */
  async report(clientRef, { bank_account, as_of, statement_closing_balance, opening_statement_balance } = {}) {
    const c = await this.ledger.getClient(clientRef);
    const bank = await this.#bank(c.id, bank_account);
    const asOf = as_of ? checkDate(as_of) : today();
    const books = await this.#bookLines(c.id, bank.id, asOf);
    const stmts = await this.#stmtLines(c.id, bank.id, asOf);
    const bookBal = books.reduce((s, b) => s + b.debit - b.credit, 0);
    const openingCents = (opening_statement_balance !== undefined && opening_statement_balance !== null && opening_statement_balance !== "")
      ? parseAmount(opening_statement_balance) : 0;
    const stmtTotal = openingCents + stmts.reduce((s, x) => s + x.money_in - x.money_out, 0);
    const allocations = await this.db.all(`SELECT a.statement_line_id, a.journal_line_id, a.amount
      FROM bank_match_allocations a JOIN bank_statement_lines s ON s.id=a.statement_line_id
      JOIN journal_lines l ON l.id=a.journal_line_id JOIN journal_entries e ON e.id=l.entry_id
      WHERE s.client_id=? AND s.bank_account_id=? AND s.date<=? AND e.date<=? AND e.status='posted'`, c.id, bank.id, asOf, asOf);
    const byBook = new Map(), byStatement = new Map();
    for (const a of allocations) {
      byBook.set(a.journal_line_id, (byBook.get(a.journal_line_id) || 0) + a.amount);
      byStatement.set(a.statement_line_id, (byStatement.get(a.statement_line_id) || 0) + a.amount);
    }
    const unmatchedBook = books.map(b => ({ ...b, remaining_cents: Math.max(0, this.#bookAmount(b) - (byBook.get(b.journal_line_id) || 0)) })).filter(b => b.remaining_cents);
    const unmatchedStmt = stmts.map(s => ({ ...s, remaining_cents: Math.max(0, this.#stmtAmount(s) - (byStatement.get(s.id) || 0)) })).filter(s => s.remaining_cents);
    const ubNet = unmatchedBook.reduce((s, b) => s + (b.debit ? b.remaining_cents : -b.remaining_cents), 0);
    const usNet = unmatchedStmt.reduce((s, x) => s + (x.money_in ? x.remaining_cents : -x.remaining_cents), 0);
    const matchedCount = stmts.filter(s => (byStatement.get(s.id) || 0) >= this.#stmtAmount(s)).length;
    const unmatched_book_items = [];
    for (const b of unmatchedBook) {
      unmatched_book_items.push({ ...(await this.#fmtBook(b)), allocated: fromCents(this.#bookAmount(b) - b.remaining_cents), remaining: fromCents(b.remaining_cents) });
    }
    // Statement balance adjusted for items in the books not yet on the statement, compared with book balance adjusted for
    // statement items not yet in the books. Equal exactly when: book - statement = unmatched book - unmatched statement.
    const difference = bookBal - stmtTotal;
    const explained = ubNet - usNet;
    const out = {
      report: "Bank reconciliation",
      client: c.name, currency: c.currency, bank_account: `${bank.code} ${bank.name}`, as_of: asOf,
      balance_per_books: fromCents(bookBal),
      ...(openingCents ? { opening_statement_balance: fromCents(openingCents) } : {}),
      balance_per_bank_statement: fromCents(stmtTotal),
      difference_books_minus_statement: fromCents(difference),
      matched_items: matchedCount,
      unmatched_book_items,
      unmatched_book_items_net: fromCents(ubNet),
      unmatched_statement_items: unmatchedStmt.map((s) => ({ ...this.#fmtStmt(s), allocated: fromCents(this.#stmtAmount(s) - s.remaining_cents), remaining: fromCents(s.remaining_cents) })),
      unmatched_statement_items_net: fromCents(usNet),
      reconciles: unmatchedBook.length === 0 && unmatchedStmt.length === 0 && difference === 0,
      note: "Balance per bank statement is the total of the statement lines recorded in JournalBot up to this date. "
        + "It reconciles when every item is matched and the two balances are equal. Unmatched statement items are on the bank statement but not yet in the books; "
        + "unmatched book items are in the books but not yet on the bank statement.",
    };
    if (statement_closing_balance !== undefined && statement_closing_balance !== null && statement_closing_balance !== "") {
      const given = parseAmount(statement_closing_balance);
      out.closing_balance_on_bank_statement = fromCents(given);
      out.recorded_statement_lines_equal_closing_balance = given === stmtTotal;
      if (given !== stmtTotal) out.reconciles = false;
    }
    out.result = out.reconciles
      ? "Reconciles: everything is matched."
      : difference === explained
        ? "Not fully reconciled: the difference is explained by the unmatched items listed below."
        : "Does not reconcile: the difference is not explained by the unmatched items. Check that all statement lines were recorded.";
    out.difference_explained_by_unmatched_items = difference === explained;
    return out;
  }

  /** Multi-match / partial / invoice payment / fee adjustments. */
  async findAndMatch(clientRef, { bank_account, statement_line, matches = [], document_payments = [], adjustments = [], allow_partial = false } = {}) {
    const c = await this.ledger.getClient(clientRef);
    const bank = await this.#bank(c.id, bank_account);
    const s = await this.#getStmt(c.id, bank.id, statement_line);
    await this.ledger.checkLockDate(c.id, s.date, { action: "reconcile bank statement line" });
    const target = this.#stmtAmount(s);
    let already = await this.allocatedToStatement(s.id);
    return this.ledger.transaction(async () => {
      let added = 0;
      // document payments first (create bank journal lines)
      for (const dp of document_payments) {
        if ((s.money_in > 0 && dp.kind !== 'invoice') || (s.money_out > 0 && dp.kind !== 'bill')) fail('Document payment direction does not match the statement line');
        const trade = this.#trade();
        const pay = await trade.recordPayment(c.id, dp.kind, dp.number, {
          date: s.date,
          amount: dp.amount,
          bank_account: bank.code,
          reference: s.reference || s.description || "",
        });
        // Find the bank line on the payment entry
        const entry = await this.ledger.getEntry(c.id, pay.payment_journal_entry?.entry_no);
        const entryNo = entry.entry_no;
        const book = await this.#findBook(c.id, bank.id, { journal_entry: entryNo });
        const amt = toCents(dp.amount);
        await this.db.run("INSERT INTO bank_match_allocations (statement_line_id, journal_line_id, amount, method) VALUES (?,?,?,'manual')", s.id, book.journal_line_id, amt);
        // keep legacy 1:1 if fully covering and empty
        added += amt;
      }
      for (const adj of adjustments) {
        const amt = toCents(adj.amount);
        const side = adj.side || "fee";
        const isOut = side === "fee" || side === "minor_out";
        const lines = isOut
          ? [{ account: adj.account || "5500", debit: fromCents(amt), description: adj.description || "Bank fee" },
             { account: bank.code, credit: fromCents(amt), description: adj.description || "Bank fee" }]
          : [{ account: bank.code, debit: fromCents(amt), description: adj.description || "Adjustment" },
             { account: adj.account || "4900", credit: fromCents(amt), description: adj.description || "Adjustment" }];
        const draft = await this.ledger.createDraft(c.id, { date: s.date, memo: adj.description || "Bank adjustment", reference: s.reference || "", lines, source_type: isOut ? "bank_spend" : "bank_receive" });
        const posted = await this.ledger.postEntry(c.id, draft.entry_no);
        const book = await this.#findBook(c.id, bank.id, { journal_entry: posted.entry_no });
        await this.db.run("INSERT INTO bank_match_allocations (statement_line_id, journal_line_id, amount, method) VALUES (?,?,?,'manual')", s.id, book.journal_line_id, amt);
        const sameDir = (s.money_in > 0 && !isOut) || (s.money_out > 0 && isOut);
        added += sameDir ? amt : -amt;
      }
      for (const m of matches) {
        const b = await this.#findBook(c.id, bank.id, m);
        const bookRem = this.#bookAmount(b) - (await this.allocatedToJournalLine(b.journal_line_id));
        let amt = m.amount != null ? toCents(m.amount) : Math.min(target - already - added, bookRem);
        if (amt <= 0) fail("Nothing left to allocate for journal entry #" + b.entry_no);
        if (amt > bookRem) fail("Allocation exceeds remaining amount on journal entry #" + b.entry_no);
        // direction check
        if ((s.money_in > 0 && b.debit <= 0) || (s.money_out > 0 && b.credit <= 0)) {
          fail("Statement and book line directions do not match for entry #" + b.entry_no);
        }
        await this.db.run(
          "INSERT INTO bank_match_allocations (statement_line_id, journal_line_id, amount, method) VALUES (?,?,?,'manual') ON CONFLICT (statement_line_id, journal_line_id) DO UPDATE SET amount = bank_match_allocations.amount + excluded.amount",
          s.id, b.journal_line_id, amt
        );
        added += amt;
      }
      const total = already + added;
      if (total > target) fail("Allocations exceed the statement line amount");
      if (!allow_partial && total !== target) {
        fail("Allocations total " + fromCents(total).toFixed(2) + " but statement line is " + fromCents(target).toFixed(2));
      }
      if (total === target) {
        // maintain legacy bank_matches with the largest allocation partner
        const top = await this.db.get("SELECT journal_line_id FROM bank_match_allocations WHERE statement_line_id=? ORDER BY amount DESC LIMIT 1", s.id);
        await this.db.run("DELETE FROM bank_matches WHERE statement_line_id=?", s.id);
        if (top) await this.db.run("INSERT INTO bank_matches (statement_line_id, journal_line_id, method) VALUES (?,?, 'manual') ON CONFLICT DO NOTHING", s.id, top.journal_line_id);
      }
      return { matched: true, statement_line: s.id, allocated: fromCents(total), statement_amount: fromCents(target), fully_reconciled: total === target };
    });
  }

  #trade() {
    if (!this._trade) {
      // lazy to avoid circular import at load; set from tools mods
      const { Trade } = this._TradeModule || {};
      if (!Trade) fail("Trade module not wired for document payments in reconcile");
      this._trade = new Trade(this.ledger);
    }
    return this._trade;
  }

  setTradeModule(mod) { this._TradeModule = mod; }

  async createAndReconcile(clientRef, { bank_account, statement_line, contact, memo = "", lines, method = "create" } = {}) {
    const c = await this.ledger.getClient(clientRef);
    const bank = await this.#bank(c.id, bank_account);
    const s = await this.#getStmt(c.id, bank.id, statement_line);
    if ((await this.allocatedToStatement(s.id)) > 0) fail("Statement line " + s.id + " already has allocations; unmatch first");
    const target = this.#stmtAmount(s);
    if (!Array.isArray(lines) || !lines.length) fail("Provide allocation lines with account and amount");
    let sum = 0;
    const jl = [];
    for (const line of lines) {
      const amt = toCents(line.amount);
      sum += amt;
      if (s.money_out > 0) {
        jl.push({ account: line.account, debit: fromCents(amt), description: line.description || s.description || "" });
      } else {
        jl.push({ account: line.account, credit: fromCents(amt), description: line.description || s.description || "" });
      }
    }
    if (sum !== target) fail("Line amounts " + fromCents(sum).toFixed(2) + " must equal statement " + fromCents(target).toFixed(2));
    if (s.money_out > 0) jl.push({ account: bank.code, credit: fromCents(target), description: memo || s.description || "Spend" });
    else jl.push({ account: bank.code, debit: fromCents(target), description: memo || s.description || "Receive" });
    return this.ledger.transaction(async () => {
      await this.ledger.checkLockDate(c.id, s.date, { action: "create bank transaction" });
      const draft = await this.ledger.createDraft(c.id, {
        date: s.date,
        memo: memo || (contact ? (contact + " · " + (s.description || "")) : (s.description || "Bank transaction")),
        reference: s.reference || contact || "",
        lines: jl,
        source_type: s.money_out > 0 ? "bank_spend" : "bank_receive",
      });
      const posted = await this.ledger.postEntry(c.id, draft.entry_no);
      const book = await this.#findBook(c.id, bank.id, { journal_entry: posted.entry_no });
      await this.db.run("INSERT INTO bank_match_allocations (statement_line_id, journal_line_id, amount, method) VALUES (?,?,?,?)",
        s.id, book.journal_line_id, target, method === "rule" ? "rule" : "create");
      await this.db.run("INSERT INTO bank_matches (statement_line_id, journal_line_id, method) VALUES (?,?,?) ON CONFLICT DO NOTHING",
        s.id, book.journal_line_id, method === "rule" ? "auto" : "manual");
      // draft fixed asset if coded to fixed asset account
      try {
        if (this._assets) {
          for (const line of lines) {
            await this._assets.maybeDraftFromPurchase(c.id, {
              name: line.description || s.description,
              purchase_date: s.date,
              amount: line.amount,
              asset_account: line.account,
              memo: memo,
            });
          }
        }
      } catch (_) {}
      return { created: true, journal_entry: posted.entry_no, statement_line: s.id, method };
    });
  }

  async transferFunds(clientRef, { from_bank_account, to_bank_account, date, amount, reference = "", memo = "", statement_line } = {}) {
    const c = await this.ledger.getClient(clientRef);
    const from = await this.#bank(c.id, from_bank_account);
    const to = await this.#bank(c.id, to_bank_account);
    if (from.id === to.id) fail("Choose two different bank accounts");
    const d = checkDate(date);
    await this.ledger.checkLockDate(c.id, d, { action: "transfer" });
    const amt = toCents(amount);
    if (!(amt > 0)) fail("Transfer amount must be positive");
    return this.ledger.transaction(async () => {
      const draft = await this.ledger.createDraft(c.id, {
        date: d,
        memo: memo || ("Transfer " + from.code + " → " + to.code),
        reference: reference || "TRANSFER",
        lines: [
          { account: to.code, debit: fromCents(amt), description: memo || "Transfer in" },
          { account: from.code, credit: fromCents(amt), description: memo || "Transfer out" },
        ],
        source_type: "bank_transfer",
      });
      const posted = await this.ledger.postEntry(c.id, draft.entry_no);
      let reconciled = null;
      if (statement_line) {
        const s = await this.db.get("SELECT * FROM bank_statement_lines WHERE id=?", Number(statement_line));
        if (!s || s.client_id !== c.id) fail("Statement line not found");
        const bankId = s.bank_account_id;
        const book = await this.#findBook(c.id, bankId, { journal_entry: posted.entry_no });
        await this.db.run("INSERT INTO bank_match_allocations (statement_line_id, journal_line_id, amount, method) VALUES (?,?,?,'transfer')",
          s.id, book.journal_line_id, this.#stmtAmount(s));
        await this.db.run("INSERT INTO bank_matches (statement_line_id, journal_line_id, method) VALUES (?,?, 'manual') ON CONFLICT DO NOTHING",
          s.id, book.journal_line_id);
        reconciled = s.id;
      }
      return { transferred: true, journal_entry: posted.entry_no, from: from.code, to: to.code, amount: fromCents(amt), statement_line: reconciled };
    });
  }

  async setDiscussNote(clientRef, { bank_account, statement_line, note = "" } = {}) {
    const c = await this.ledger.getClient(clientRef);
    const bank = await this.#bank(c.id, bank_account);
    const s = await this.#getStmt(c.id, bank.id, statement_line);
    await this.db.run("UPDATE bank_statement_lines SET discuss_note=? WHERE id=?", String(note || ""), s.id);
    if (String(note || "").trim()) {
      await this.ledger.addAuditNote(c.id, { entity_type: "bank_line", entity_id: s.id, kind: "note", body: String(note) });
    }
    return { statement_line: s.id, discuss_note: String(note || "") };
  }

  async unmatchAllocations(clientRef, { bank_account, statement_line } = {}) {
    return this.unmatch(clientRef, { bank_account, statement_line });
  }

}


function money2(x) {
  const inn = x.money_in ?? x.debit ?? 0, out = x.money_out ?? x.credit ?? 0;
  return inn ? `money in ${(inn / 100).toFixed(2)}` : `money out ${(out / 100).toFixed(2)}`;
}
