// Bank rules engine: preview then apply. Rules are deactivated, never deleted.
import { AccountingError, checkDate, fromCents, toCents } from "./ledger.js";
import { isPaymentAccount } from "./accounting_upgrade.js";

const fail = (msg) => { throw new AccountingError(msg); };

/** Largest-remainder allocation so percent lines sum exactly to remainder cents. */
export function allocateExactCents(totalCents, lines) {
  // lines: [{ line_kind: 'fixed'|'percent', amount_or_bps, ... }]
  const fixed = lines.filter((l) => l.line_kind === "fixed");
  const pct = lines.filter((l) => l.line_kind === "percent");
  let fixedSum = 0;
  const out = [];
  for (const l of fixed) {
    const amt = Number(l.amount_or_bps);
    if (!(amt > 0)) fail("Fixed rule line amount must be positive cents");
    fixedSum += amt;
    out.push({ ...l, allocated: amt });
  }
  if (fixedSum > totalCents) fail("Fixed rule lines exceed the statement amount");
  const remainder = totalCents - fixedSum;
  if (!pct.length) {
    if (remainder !== 0) fail("Rule leaves an unallocated remainder; add percent lines that total 100%");
    return out;
  }
  const bpsSum = pct.reduce((s, l) => s + Number(l.amount_or_bps), 0);
  if (bpsSum !== 10000) fail("Percent rule lines must sum to 100.00% (10000 basis points); got " + (bpsSum / 100).toFixed(2) + "%");
  // floor then largest remainder
  const raw = pct.map((l) => {
    const exact = remainder * Number(l.amount_or_bps) / 10000;
    const floor = Math.floor(exact);
    return { l, floor, frac: exact - floor };
  });
  let used = raw.reduce((s, r) => s + r.floor, 0);
  let left = remainder - used;
  raw.sort((a, b) => b.frac - a.frac);
  for (const r of raw) {
    const add = left > 0 ? 1 : 0;
    if (add) left -= 1;
    out.push({ ...r.l, allocated: r.floor + add });
  }
  const sum = out.reduce((s, x) => s + x.allocated, 0);
  if (sum !== totalCents) fail("Internal allocation error: " + sum + " != " + totalCents);
  return out;
}

function opMatch(operator, fieldValue, want) {
  const v = String(fieldValue ?? "");
  const w = String(want ?? "");
  if (operator === "is_blank") return v.trim() === "";
  if (operator === "contains") return v.toLowerCase().includes(w.toLowerCase());
  if (operator === "equals") return v.toLowerCase() === w.toLowerCase();
  if (operator === "starts_with") return v.toLowerCase().startsWith(w.toLowerCase());
  if (operator === "gt") return Number(v) > Number(w);
  if (operator === "lt") return Number(v) < Number(w);
  return false;
}

export class BankRules {
  constructor(ledger, bankRec) {
    this.ledger = ledger;
    this.db = ledger.db;
    this.bank = bankRec;
  }

  async #client(ref) { return this.ledger.getClient(ref); }

  async #loadRule(clientId, id) {
    const r = await this.db.get("SELECT * FROM bank_rules WHERE id=? AND client_id=?", Number(id), clientId);
    if (!r) fail("Bank rule " + id + " not found");
    const conditions = await this.db.all("SELECT * FROM bank_rule_conditions WHERE rule_id=? ORDER BY id", r.id);
    const lines = await this.db.all(
      "SELECT l.*, a.code AS account_code, a.name AS account_name FROM bank_rule_lines l JOIN accounts a ON a.id=l.account_id WHERE l.rule_id=? ORDER BY l.line_no",
      r.id
    );
    return { ...r, conditions, lines };
  }

  async list(clientRef, { active_only = false } = {}) {
    const c = await this.#client(clientRef);
    let rows = await this.db.all("SELECT * FROM bank_rules WHERE client_id=? ORDER BY priority, id", c.id);
    if (active_only) rows = rows.filter((r) => r.active);
    const out = [];
    for (const r of rows) out.push(await this.#loadRule(c.id, r.id));
    return out;
  }

  async create(clientRef, rule = {}) {
    const c = await this.#client(clientRef);
    const name = String(rule.name || "").trim();
    if (!name) fail("Rule name is required");
    const rule_type = rule.rule_type || (rule.direction === "money_in" ? "receive" : rule.direction === "money_out" ? "spend" : "spend");
    if (!["spend", "receive", "transfer"].includes(rule_type)) fail("rule_type must be spend, receive or transfer");
    const match_mode = rule.match_mode || "all";
    if (!["any", "all"].includes(match_mode)) fail("match_mode must be any or all");
    let bank_account_id = null;
    if (rule.bank_account) {
      const a = await this.ledger.getAccount(c.id, rule.bank_account);
      if (!isPaymentAccount(a)) fail(a.code + " is not a bank or credit card account");
      bank_account_id = a.id;
    }
    let transfer_account_id = null;
    if (rule_type === "transfer") {
      if (!rule.transfer_account) fail("transfer_account is required for transfer rules");
      const t = await this.ledger.getAccount(c.id, rule.transfer_account);
      if (!isPaymentAccount(t)) fail("transfer_account must be a bank or credit card");
      transfer_account_id = t.id;
    }
    let contact_id = null;
    if (rule.contact_id) contact_id = Number(rule.contact_id);
    else if (rule.contact_name) {
      const ct = await this.db.get("SELECT id FROM contacts WHERE client_id=? AND lower(name)=lower(?)", c.id, String(rule.contact_name).trim());
      if (ct) contact_id = ct.id;
    }

    // Legacy fields kept for older UI
    const match_field = rule.match_field || "description";
    const match_type = rule.match_type || "contains";
    const match_value = rule.match_value != null ? String(rule.match_value) : (rule.conditions?.[0]?.value || "");
    const direction = rule_type === "receive" ? "money_in" : rule_type === "spend" ? "money_out" : "any";
    let account_code = rule.account_code || "";
    if (!account_code && rule.lines?.[0]?.account) account_code = String(rule.lines[0].account);
    if (!account_code && rule_type !== "transfer") fail("account_code or lines[].account is required");

    return this.ledger.transaction(async () => {
      const { lastInsertRowid } = await this.db.insert(
        `INSERT INTO bank_rules (client_id, name, match_field, match_type, match_value, direction, account_code, contact_name, active,
          rule_type, match_mode, bank_account_id, priority, contact_id, reference_source, reference_value, transfer_account_id)
         VALUES (?,?,?,?,?,?,?,?,1,?,?,?,?,?,?,?,?)`,
        c.id, name, match_field, match_type, match_value || "", direction, account_code || (rule.transfer_account || ""),
        rule.contact_name || "", rule_type, match_mode, bank_account_id, Number(rule.priority || 100),
        contact_id, rule.reference_source || "statement", rule.reference_value || "", transfer_account_id
      );
      const id = Number(lastInsertRowid);
      const conditions = Array.isArray(rule.conditions) && rule.conditions.length
        ? rule.conditions
        : (match_value ? [{ field: match_field === "amount" ? "amount" : match_field, operator: match_type === "equals" ? "equals" : match_type === "starts" ? "starts_with" : "contains", value: match_value }] : []);
      for (const cond of conditions) {
        await this.db.run("INSERT INTO bank_rule_conditions (rule_id, field, operator, value) VALUES (?,?,?,?)",
          id, cond.field, cond.operator, String(cond.value ?? ""));
      }
      let lines = Array.isArray(rule.lines) ? rule.lines : null;
      if (!lines && account_code && rule_type !== "transfer") {
        lines = [{ line_kind: "percent", account: account_code, amount_or_bps: 10000, description: "" }];
      }
      if (rule_type !== "transfer") {
        if (!lines?.length) fail("Rule needs at least one allocation line");
        let i = 1;
        for (const line of lines) {
          const acct = await this.ledger.getAccount(c.id, line.account || line.account_code);
          const kind = line.line_kind || (line.percent != null ? "percent" : line.amount != null ? "fixed" : "percent");
          let aob;
          if (kind === "percent") aob = line.amount_or_bps != null ? Number(line.amount_or_bps) : Math.round(Number(line.percent ?? 100) * 100);
          else aob = line.amount_or_bps != null ? Number(line.amount_or_bps) : toCents(line.amount);
          await this.db.run("INSERT INTO bank_rule_lines (rule_id, line_no, line_kind, description, account_id, amount_or_bps) VALUES (?,?,?,?,?,?)",
            id, i++, kind, String(line.description || ""), acct.id, aob);
        }
        // validate allocation shape with a dummy total
        const loaded = await this.#loadRule(c.id, id);
        if (loaded.lines.some((l) => l.line_kind === "percent")) {
          allocateExactCents(10000, loaded.lines); // validates bps sum
        }
      }
      await this.ledger.addAuditNote(c.id, { entity_type: "bank_rule", entity_id: id, kind: "system", body: "Created bank rule " + name });
      return this.#loadRule(c.id, id);
    });
  }

  async update(clientRef, id, fields = {}) {
    const c = await this.#client(clientRef);
    const existing = await this.#loadRule(c.id, id);
    // For simplicity: deactivate+recreate pattern not used; update scalar fields; replace conditions/lines if provided
    return this.ledger.transaction(async () => {
      if (fields.name != null) await this.db.run("UPDATE bank_rules SET name=? WHERE id=?", String(fields.name).trim(), existing.id);
      if (fields.priority != null) await this.db.run("UPDATE bank_rules SET priority=? WHERE id=?", Number(fields.priority), existing.id);
      if (fields.match_mode != null) await this.db.run("UPDATE bank_rules SET match_mode=? WHERE id=?", fields.match_mode, existing.id);
      if (fields.active != null) await this.db.run("UPDATE bank_rules SET active=? WHERE id=?", fields.active ? 1 : 0, existing.id);
      if (Array.isArray(fields.conditions)) {
        await this.db.run("DELETE FROM bank_rule_conditions WHERE rule_id=?", existing.id);
        for (const cond of fields.conditions) {
          await this.db.run("INSERT INTO bank_rule_conditions (rule_id, field, operator, value) VALUES (?,?,?,?)",
            existing.id, cond.field, cond.operator, String(cond.value ?? ""));
        }
      }
      if (Array.isArray(fields.lines)) {
        await this.db.run("DELETE FROM bank_rule_lines WHERE rule_id=?", existing.id);
        let i = 1;
        for (const line of fields.lines) {
          const acct = await this.ledger.getAccount(c.id, line.account || line.account_code);
          const kind = line.line_kind || "percent";
          const aob = Number(line.amount_or_bps ?? (kind === "percent" ? 10000 : toCents(line.amount)));
          await this.db.run("INSERT INTO bank_rule_lines (rule_id, line_no, line_kind, description, account_id, amount_or_bps) VALUES (?,?,?,?,?,?)",
            existing.id, i++, kind, String(line.description || ""), acct.id, aob);
        }
        const reloaded = await this.#loadRule(c.id, existing.id);
        allocateExactCents(10000, reloaded.lines.filter((l) => true));
      }
      return this.#loadRule(c.id, existing.id);
    });
  }

  /** Deactivate instead of delete. */
  async deactivate(clientRef, id) {
    const c = await this.#client(clientRef);
    const r = await this.#loadRule(c.id, id);
    await this.db.run("UPDATE bank_rules SET active=0 WHERE id=?", r.id);
    await this.ledger.addAuditNote(c.id, { entity_type: "bank_rule", entity_id: r.id, kind: "system", body: "Deactivated bank rule " + r.name });
    return { deactivated: true, id: r.id, name: r.name };
  }

  async activate(clientRef, id) {
    const c = await this.#client(clientRef);
    const r = await this.#loadRule(c.id, id);
    await this.db.run("UPDATE bank_rules SET active=1 WHERE id=?", r.id);
    return this.#loadRule(c.id, r.id);
  }

  #stmtFields(s) {
    const amount = s.money_in || s.money_out || 0;
    return {
      any_text: [s.payee, s.description, s.reference].filter(Boolean).join(" "),
      payee: s.payee || "",
      description: s.description || "",
      reference: s.reference || "",
      amount: String(fromCents(amount)),
    };
  }

  #ruleMatches(rule, stmt) {
    if (!rule.active) return false;
    if (rule.bank_account_id && rule.bank_account_id !== stmt.bank_account_id) return false;
    if (rule.rule_type === "spend" && !(stmt.money_out > 0)) return false;
    if (rule.rule_type === "receive" && !(stmt.money_in > 0)) return false;
    const fields = this.#stmtFields(stmt);
    const conds = rule.conditions || [];
    if (!conds.length) {
      // legacy single condition
      if (!rule.match_value) return false;
      const op = rule.match_type === "equals" ? "equals" : rule.match_type === "starts" ? "starts_with" : "contains";
      const field = rule.match_field === "amount" ? "amount" : rule.match_field === "reference" ? "reference" : "description";
      return opMatch(op, fields[field], rule.match_value);
    }
    const results = conds.map((c) => opMatch(c.operator, fields[c.field], c.value));
    return rule.match_mode === "any" ? results.some(Boolean) : results.every(Boolean);
  }

  #propose(rule, stmt) {
    const amount = stmt.money_in || stmt.money_out;
    if (rule.rule_type === "transfer") {
      return {
        rule_id: rule.id,
        rule_name: rule.name,
        rule_type: "transfer",
        statement_line: stmt.id,
        amount: fromCents(amount),
        transfer_account_id: rule.transfer_account_id,
      };
    }
    const alloc = allocateExactCents(amount, rule.lines);
    return {
      rule_id: rule.id,
      rule_name: rule.name,
      rule_type: rule.rule_type,
      statement_line: stmt.id,
      amount: fromCents(amount),
      lines: alloc.map((l) => ({
        account: l.account_code,
        account_name: l.account_name,
        description: l.description || stmt.description || "",
        amount: fromCents(l.allocated),
      })),
    };
  }

  async preview(clientRef, { bank_account, from, to } = {}) {
    const c = await this.#client(clientRef);
    const bank = await this.bank.paymentAccount(c.id, bank_account);
    const rules = await this.list(c.id, { active_only: true });
    let stmts = await this.db.all(
      "SELECT s.* FROM bank_statement_lines s WHERE s.client_id=? AND s.bank_account_id=? ORDER BY s.date, s.id",
      c.id, bank.id
    );
    if (from) stmts = stmts.filter((s) => s.date >= checkDate(from));
    if (to) stmts = stmts.filter((s) => s.date <= checkDate(to));
    // only unmatched / partial
    const suggestions = [];
    for (const s of stmts) {
      const allocated = await this.bank.allocatedToStatement(s.id);
      const total = s.money_in || s.money_out;
      if (allocated >= total) continue;
      for (const rule of rules) {
        if (this.#ruleMatches(rule, s)) {
          suggestions.push(this.#propose(rule, s));
          break; // first matching rule wins
        }
      }
    }
    return { client: c.name, bank_account: bank.code + " " + bank.name, suggestions };
  }

  async apply(clientRef, { bank_account, statement_lines } = {}) {
    const c = await this.#client(clientRef);
    const bank = await this.bank.paymentAccount(c.id, bank_account);
    const preview = await this.preview(c.id, { bank_account: bank.code });
    let list = preview.suggestions;
    if (Array.isArray(statement_lines) && statement_lines.length) {
      const want = new Set(statement_lines.map(Number));
      list = list.filter((s) => want.has(Number(s.statement_line)));
    }
    const applied = [];
    return this.ledger.transaction(async () => {
      for (const sug of list) {
        if (sug.rule_type === "transfer") {
          const rule = await this.#loadRule(c.id, sug.rule_id);
          const other = await this.db.get("SELECT code FROM accounts WHERE id=?", rule.transfer_account_id);
          const stmt = await this.db.get("SELECT * FROM bank_statement_lines WHERE id=?", sug.statement_line);
          const fromCode = stmt.money_out > 0 ? bank.code : other.code;
          const toCode = stmt.money_out > 0 ? other.code : bank.code;
          const result = await this.bank.transferFunds(c.id, {
            from_bank_account: fromCode,
            to_bank_account: toCode,
            date: stmt.date,
            amount: fromCents(stmt.money_in || stmt.money_out),
            statement_line: stmt.id,
            memo: "Bank rule: " + rule.name,
          });
          applied.push({ statement_line: stmt.id, method: "rule", result });
        } else {
          const result = await this.bank.createAndReconcile(c.id, {
            bank_account: bank.code,
            statement_line: sug.statement_line,
            memo: "Bank rule: " + sug.rule_name,
            lines: sug.lines,
            method: "rule",
          });
          applied.push({ statement_line: sug.statement_line, method: "rule", result });
        }
      }
      return { applied: applied.length, items: applied };
    });
  }
}
