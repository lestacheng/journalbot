// Additive upgrades for the Accounting module (lock dates, COA, bank rec, rules, assets).
// Safe to run on every startup: CREATE TABLE IF NOT EXISTS + ensureColumn via PRAGMA table_info.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

export const ACCOUNT_SUBTYPES = {
  asset: ["bank", "current_asset", "fixed_asset", "inventory", "non_current_asset", "prepayment", "receivable"],
  liability: ["current_liability", "payable", "credit_card", "non_current_liability"],
  equity: ["equity", "retained_earnings", "historical_adjustment"],
  income: ["revenue", "other_income"],
  expense: ["direct_cost", "expense", "depreciation", "overhead"],
};

export function ensureColumn(db, table, col, defSql) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  if (cols.includes(col)) return false;
  db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${defSql}`);
  return true;
}

/** One-time file backup before the first upgrade on a real DB file. */
export function backupDbFile(file) {
  if (!file || file === ":memory:" || !existsSync(file)) return null;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const destDir = process.env.JOURNALBOT_DB_BACKUP_DIR || "/tmp/journalbot-before-accounting";
  mkdirSync(destDir, { recursive: true });
  const dest = `${destDir}/accounting-${stamp}.db`;
  try {
    copyFileSync(file, dest);
    return dest;
  } catch {
    return null;
  }
}

function defaultSubtype(type, code) {
  const c = String(code || "");
  if (type === "asset") {
    if (c === "1000" || c === "1010" || c === "1020") return "bank";
    if (c === "1100") return "receivable";
    if (c === "1200") return "prepayment";
    if (c === "1500") return "fixed_asset";
    if (c === "1510") return "fixed_asset";
    return "current_asset";
  }
  if (type === "liability") {
    if (c === "2000") return "payable";
    if (c === "2200") return "credit_card";
    return "current_liability";
  }
  if (type === "equity") {
    if (c === "3100") return "retained_earnings";
    return "equity";
  }
  if (type === "income") {
    if (c === "4900") return "other_income";
    return "revenue";
  }
  if (type === "expense") {
    if (c === "5600") return "depreciation";
    // Cost of sales style codes if present
    if (/^5?0?[0-4]\d\d$/.test(c) && c.startsWith("4") === false && ["5000","5010"].includes(c) === false) {
      /* keep expense */
    }
    return "expense";
  }
  return type;
}

export function ensureAccountingUpgrade(db, { dbFile } = {}) {
  if (db.__jbAccountingUpgraded) return db.__jbAccountingUpgradeMeta || {};
  const meta = { backed_up: null, columns_added: [], tables_created: [] };

  // Backup once per process for real files
  if (dbFile && dbFile !== ":memory:" && !globalThis.__jbDbBackedUp) {
    meta.backed_up = backupDbFile(dbFile);
    globalThis.__jbDbBackedUp = true;
  }


  // Ensure extended books tables exist before ALTER (openDb runs this before ensureBooksSchema)
  db.exec(`
    CREATE TABLE IF NOT EXISTS org_settings (
      client_id INTEGER PRIMARY KEY REFERENCES clients(id) ON DELETE CASCADE,
      legal_name TEXT NOT NULL DEFAULT '',
      trading_name TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      financial_year_end TEXT NOT NULL DEFAULT '03-31',
      lock_date TEXT,
      base_currency TEXT NOT NULL DEFAULT 'HKD',
      invoice_prefix TEXT NOT NULL DEFAULT 'INV-',
      bill_prefix TEXT NOT NULL DEFAULT 'BILL-',
      quote_prefix TEXT NOT NULL DEFAULT 'QU-',
      po_prefix TEXT NOT NULL DEFAULT 'PO-',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS bank_rules (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      match_field TEXT NOT NULL DEFAULT 'description',
      match_type TEXT NOT NULL DEFAULT 'contains',
      match_value TEXT NOT NULL DEFAULT '',
      direction TEXT NOT NULL DEFAULT 'any',
      account_code TEXT NOT NULL DEFAULT '',
      contact_name TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS fixed_assets (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      asset_number TEXT NOT NULL DEFAULT '',
      purchase_date TEXT,
      purchase_price REAL NOT NULL DEFAULT 0,
      asset_account TEXT NOT NULL DEFAULT '1500',
      depreciation_account TEXT NOT NULL DEFAULT '5600',
      accumulated_account TEXT NOT NULL DEFAULT '1510',
      method TEXT NOT NULL DEFAULT 'straight_line',
      useful_life_years REAL NOT NULL DEFAULT 5,
      residual_value REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'registered',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS repeating_schedules (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      name TEXT NOT NULL,
      every_n INTEGER NOT NULL DEFAULT 1,
      unit TEXT NOT NULL DEFAULT 'month',
      next_date TEXT NOT NULL,
      end_date TEXT,
      payload TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // ---- accounts: subtypes, description, payments, system, archive ----
  for (const [col, def] of [
    ["subtype", "TEXT NOT NULL DEFAULT ''"],
    ["description", "TEXT NOT NULL DEFAULT ''"],
    ["enable_payments", "INTEGER NOT NULL DEFAULT 0"],
    ["is_system", "INTEGER NOT NULL DEFAULT 0"],
    ["archived_at", "TEXT"],
  ]) {
    if (ensureColumn(db, "accounts", col, def)) meta.columns_added.push(`accounts.${col}`);
  }

  // Backfill subtypes / system / payments for legacy rows
  const accounts = db.prepare("SELECT id, code, type, subtype, enable_payments, is_system FROM accounts").all();
  const updSub = db.prepare("UPDATE accounts SET subtype=? WHERE id=?");
  const updPay = db.prepare("UPDATE accounts SET enable_payments=1 WHERE id=?");
  const updSys = db.prepare("UPDATE accounts SET is_system=1 WHERE id=?");
  for (const a of accounts) {
    if (!a.subtype) updSub.run(defaultSubtype(a.type, a.code), a.id);
    // Bank / credit card / cash should accept payments
    const sub = a.subtype || defaultSubtype(a.type, a.code);
    if (!a.enable_payments && (sub === "bank" || sub === "credit_card" || a.code === "1000" || a.code === "1010" || a.code === "1020" || a.code === "2200")) {
      updPay.run(a.id);
    }
    if (!a.is_system && ["1100", "2000", "3100"].includes(a.code)) updSys.run(a.id);
  }

  // ---- journal_entries: auto-reverse, cash basis, source ----
  for (const [col, def] of [
    ["auto_reverse_date", "TEXT"],
    ["auto_reversed_by_id", "INTEGER REFERENCES journal_entries(id)"],
    ["is_cash_basis", "INTEGER NOT NULL DEFAULT 0"],
    ["source_type", "TEXT NOT NULL DEFAULT 'manual'"],
  ]) {
    if (ensureColumn(db, "journal_entries", col, def)) meta.columns_added.push(`journal_entries.${col}`);
  }

  // ---- audit notes ----
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_notes (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      entity_type TEXT NOT NULL CHECK (entity_type IN ('journal','invoice','bill','asset','bank_line','client','account','bank_rule')),
      entity_id INTEGER NOT NULL,
      kind TEXT NOT NULL DEFAULT 'note' CHECK (kind IN ('system','note')),
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_audit_notes_entity ON audit_notes(client_id, entity_type, entity_id);
    CREATE TABLE IF NOT EXISTS action_audit_log (
      id INTEGER PRIMARY KEY,
      client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      actor_id TEXT,
      actor_name TEXT,
      actor_role TEXT,
      source TEXT NOT NULL DEFAULT 'web',
      summary TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_action_audit_log_client ON action_audit_log(client_id, id DESC);
  `);
  meta.tables_created.push("audit_notes", "action_audit_log");
  for (const [col, def] of [
    ["actor_id", "TEXT"],
    ["actor_name", "TEXT"],
    ["actor_role", "TEXT"],
    ["source", "TEXT NOT NULL DEFAULT 'system'"],
  ]) {
    if (ensureColumn(db, "audit_notes", col, def)) meta.columns_added.push(`audit_notes.${col}`);
  }

  // ---- bank statement lines: payee + discuss ----
  for (const [col, def] of [
    ["payee", "TEXT NOT NULL DEFAULT ''"],
    ["discuss_note", "TEXT NOT NULL DEFAULT ''"],
  ]) {
    if (ensureColumn(db, "bank_statement_lines", col, def)) meta.columns_added.push(`bank_statement_lines.${col}`);
  }

  // ---- multi-match allocations ----
  db.exec(`
    CREATE TABLE IF NOT EXISTS bank_match_allocations (
      id INTEGER PRIMARY KEY,
      statement_line_id INTEGER NOT NULL REFERENCES bank_statement_lines(id) ON DELETE CASCADE,
      journal_line_id INTEGER NOT NULL REFERENCES journal_lines(id) ON DELETE CASCADE,
      amount INTEGER NOT NULL CHECK (amount > 0),
      method TEXT NOT NULL DEFAULT 'manual' CHECK (method IN ('manual','auto','rule','create','transfer')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (statement_line_id, journal_line_id)
    );
    CREATE INDEX IF NOT EXISTS idx_bma_stmt ON bank_match_allocations(statement_line_id);
    CREATE INDEX IF NOT EXISTS idx_bma_jline ON bank_match_allocations(journal_line_id);
  `);
  meta.tables_created.push("bank_match_allocations");

  // Backfill from classic 1:1 bank_matches
  try {
    db.exec(`
      INSERT OR IGNORE INTO bank_match_allocations (statement_line_id, journal_line_id, amount, method, created_at)
      SELECT m.statement_line_id, m.journal_line_id,
        CASE WHEN s.money_in > 0 THEN s.money_in ELSE s.money_out END,
        COALESCE(m.method, 'manual'),
        COALESCE(m.created_at, datetime('now'))
      FROM bank_matches m
      JOIN bank_statement_lines s ON s.id = m.statement_line_id
      WHERE CASE WHEN s.money_in > 0 THEN s.money_in ELSE s.money_out END > 0
    `);
  } catch (_) { /* bank_matches may be empty / missing in tests */ }

  // ---- bank_rules: extend existing table (do NOT recreate) ----
  for (const [col, def] of [
    ["rule_type", "TEXT NOT NULL DEFAULT 'spend'"],
    ["match_mode", "TEXT NOT NULL DEFAULT 'all'"],
    ["bank_account_id", "INTEGER REFERENCES accounts(id)"],
    ["priority", "INTEGER NOT NULL DEFAULT 100"],
    ["contact_id", "INTEGER REFERENCES contacts(id)"],
    ["reference_source", "TEXT NOT NULL DEFAULT 'statement'"],
    ["reference_value", "TEXT NOT NULL DEFAULT ''"],
    ["transfer_account_id", "INTEGER REFERENCES accounts(id)"],
  ]) {
    if (ensureColumn(db, "bank_rules", col, def)) meta.columns_added.push(`bank_rules.${col}`);
  }
  // Map legacy direction -> rule_type where still default spend
  try {
    db.exec(`
      UPDATE bank_rules SET rule_type = CASE
        WHEN direction = 'money_in' THEN 'receive'
        WHEN direction = 'money_out' THEN 'spend'
        ELSE rule_type END
      WHERE rule_type = 'spend' AND direction IN ('money_in','money_out')
    `);
  } catch (_) {}

  db.exec(`
    CREATE TABLE IF NOT EXISTS bank_rule_conditions (
      id INTEGER PRIMARY KEY,
      rule_id INTEGER NOT NULL REFERENCES bank_rules(id) ON DELETE CASCADE,
      field TEXT NOT NULL CHECK (field IN ('any_text','payee','description','reference','amount')),
      operator TEXT NOT NULL CHECK (operator IN ('contains','equals','starts_with','is_blank','gt','lt')),
      value TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS bank_rule_lines (
      id INTEGER PRIMARY KEY,
      rule_id INTEGER NOT NULL REFERENCES bank_rules(id) ON DELETE CASCADE,
      line_no INTEGER NOT NULL,
      line_kind TEXT NOT NULL CHECK (line_kind IN ('fixed','percent')),
      description TEXT NOT NULL DEFAULT '',
      account_id INTEGER NOT NULL REFERENCES accounts(id),
      amount_or_bps INTEGER NOT NULL CHECK (amount_or_bps > 0)
    );
  `);
  meta.tables_created.push("bank_rule_conditions", "bank_rule_lines");

  // Backfill one condition + one 100% line from legacy rule fields
  const legacyRules = db.prepare("SELECT * FROM bank_rules").all();
  const hasCond = db.prepare("SELECT 1 FROM bank_rule_conditions WHERE rule_id=? LIMIT 1");
  const insCond = db.prepare("INSERT INTO bank_rule_conditions (rule_id, field, operator, value) VALUES (?,?,?,?)");
  const hasLine = db.prepare("SELECT 1 FROM bank_rule_lines WHERE rule_id=? LIMIT 1");
  const insLine = db.prepare("INSERT INTO bank_rule_lines (rule_id, line_no, line_kind, description, account_id, amount_or_bps) VALUES (?,?,?,?,?,?)");
  for (const r of legacyRules) {
    if (!hasCond.get(r.id) && r.match_field && r.match_value != null) {
      const op = r.match_type === "equals" ? "equals" : r.match_type === "starts" ? "starts_with" : "contains";
      const field = r.match_field === "amount" ? "amount" : r.match_field === "reference" ? "reference" : "description";
      insCond.run(r.id, field, op, String(r.match_value ?? ""));
    }
    if (!hasLine.get(r.id) && r.account_code) {
      const acct = db.prepare("SELECT id FROM accounts WHERE client_id=? AND code=?").get(r.client_id, r.account_code);
      if (acct) insLine.run(r.id, 1, "percent", "", acct.id, 10000);
    }
  }

  // ---- asset types + extend fixed_assets ----
  db.exec(`
    CREATE TABLE IF NOT EXISTS asset_types (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      asset_account_code TEXT NOT NULL DEFAULT '1500',
      accum_dep_account_code TEXT NOT NULL DEFAULT '1510',
      dep_expense_account_code TEXT NOT NULL DEFAULT '5600',
      dep_method TEXT NOT NULL DEFAULT 'straight_line' CHECK (dep_method IN ('straight_line','declining_balance','full_at_purchase','none')),
      averaging_method TEXT NOT NULL DEFAULT 'full_month' CHECK (averaging_method IN ('actual_days','full_month')),
      rate_bps INTEGER,
      effective_life_months INTEGER,
      UNIQUE (client_id, name)
    );
  `);
  meta.tables_created.push("asset_types");

  for (const [col, def] of [
    ["asset_type_id", "INTEGER REFERENCES asset_types(id)"],
    ["cost_cents", "INTEGER NOT NULL DEFAULT 0"],
    ["accum_dep_cents", "INTEGER NOT NULL DEFAULT 0"],
    ["dep_start_date", "TEXT"],
    ["disposal_date", "TEXT"],
    ["disposal_proceeds_cents", "INTEGER NOT NULL DEFAULT 0"],
    ["disposal_entry_id", "INTEGER REFERENCES journal_entries(id)"],
    ["warranty_expiry", "TEXT"],
    ["serial_number", "TEXT NOT NULL DEFAULT ''"],
    ["notes", "TEXT NOT NULL DEFAULT ''"],
  ]) {
    if (ensureColumn(db, "fixed_assets", col, def)) meta.columns_added.push(`fixed_assets.${col}`);
  }
  // Expand status check is not possible in SQLite; allow 'draft' in app logic.
  // Backfill cost_cents from purchase_price (stored as major units / REAL)
  try {
    db.exec(`UPDATE fixed_assets SET cost_cents = CAST(ROUND(purchase_price * 100) AS INTEGER) WHERE cost_cents = 0 AND purchase_price IS NOT NULL`);
    db.exec(`UPDATE fixed_assets SET dep_start_date = purchase_date WHERE dep_start_date IS NULL AND purchase_date IS NOT NULL`);
  } catch (_) {}

  db.exec(`
    CREATE TABLE IF NOT EXISTS depreciation_runs (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      period_end TEXT NOT NULL,
      journal_entry_id INTEGER REFERENCES journal_entries(id),
      total_cents INTEGER NOT NULL DEFAULT 0,
      rolled_back INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS depreciation_run_lines (
      id INTEGER PRIMARY KEY,
      run_id INTEGER NOT NULL REFERENCES depreciation_runs(id) ON DELETE CASCADE,
      asset_id INTEGER NOT NULL REFERENCES fixed_assets(id) ON DELETE CASCADE,
      amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0)
    );
  `);
  meta.tables_created.push("depreciation_runs", "depreciation_run_lines");

  // ---- contacts: richer Modern fields (Contacts module) ----
  for (const [col, def] of [
    ["account_number", "TEXT NOT NULL DEFAULT ''"],
    ["email", "TEXT NOT NULL DEFAULT ''"],
    ["phone", "TEXT NOT NULL DEFAULT ''"],
    ["mobile", "TEXT NOT NULL DEFAULT ''"],
    ["fax", "TEXT NOT NULL DEFAULT ''"],
    ["website", "TEXT NOT NULL DEFAULT ''"],
    ["business_reg_number", "TEXT NOT NULL DEFAULT ''"],
    ["notes", "TEXT NOT NULL DEFAULT ''"],
    ["primary_first", "TEXT NOT NULL DEFAULT ''"],
    ["primary_last", "TEXT NOT NULL DEFAULT ''"],
    ["primary_email", "TEXT NOT NULL DEFAULT ''"],
    ["billing_attention", "TEXT NOT NULL DEFAULT ''"],
    ["billing_street", "TEXT NOT NULL DEFAULT ''"],
    ["billing_city", "TEXT NOT NULL DEFAULT ''"],
    ["billing_state", "TEXT NOT NULL DEFAULT ''"],
    ["billing_postal", "TEXT NOT NULL DEFAULT ''"],
    ["billing_country", "TEXT NOT NULL DEFAULT ''"],
    ["delivery_attention", "TEXT NOT NULL DEFAULT ''"],
    ["delivery_street", "TEXT NOT NULL DEFAULT ''"],
    ["delivery_city", "TEXT NOT NULL DEFAULT ''"],
    ["delivery_state", "TEXT NOT NULL DEFAULT ''"],
    ["delivery_postal", "TEXT NOT NULL DEFAULT ''"],
    ["delivery_country", "TEXT NOT NULL DEFAULT ''"],
    ["bank_account_name", "TEXT NOT NULL DEFAULT ''"],
    ["bank_account_number", "TEXT NOT NULL DEFAULT ''"],
    ["bank_details", "TEXT NOT NULL DEFAULT ''"],
    ["tax_id", "TEXT NOT NULL DEFAULT ''"],
    ["currency", "TEXT NOT NULL DEFAULT ''"],
    ["default_sales_account", "TEXT NOT NULL DEFAULT ''"],
    ["sales_due_days", "INTEGER"],
    ["sales_amounts_are", "TEXT NOT NULL DEFAULT ''"],
    ["sales_tax", "TEXT NOT NULL DEFAULT ''"],
    ["discount_pct", "REAL NOT NULL DEFAULT 0"],
    ["credit_limit", "REAL"],
    ["block_on_credit_limit", "INTEGER NOT NULL DEFAULT 0"],
    ["default_purchase_account", "TEXT NOT NULL DEFAULT ''"],
    ["purchase_due_days", "INTEGER"],
    ["purchase_amounts_are", "TEXT NOT NULL DEFAULT ''"],
    ["purchase_tax", "TEXT NOT NULL DEFAULT ''"],
  ]) {
    if (ensureColumn(db, "contacts", col, def)) meta.columns_added.push(`contacts.${col}`);
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS contact_people (
      id INTEGER PRIMARY KEY,
      contact_id INTEGER NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
      first_name TEXT NOT NULL DEFAULT '',
      last_name TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      include_in_emails INTEGER NOT NULL DEFAULT 1,
      is_primary INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  meta.tables_created.push("contact_people");


  // --- Tax module (GST/VAT/Sales tax + HK profits tax provision) ---
  for (const [col, def] of [
    ["tax_basis", "TEXT NOT NULL DEFAULT 'none'"],
    ["tax_id_number", "TEXT NOT NULL DEFAULT ''"],
    ["tax_id_display_name", "TEXT NOT NULL DEFAULT 'Tax reg'"],
    ["tax_period", "TEXT NOT NULL DEFAULT '3'"],
    ["sales_amounts_are", "TEXT NOT NULL DEFAULT 'exclusive'"],
    ["purchase_amounts_are", "TEXT NOT NULL DEFAULT 'exclusive'"],
    ["sales_tax_account", "TEXT NOT NULL DEFAULT '2310'"],
  ]) {
    if (ensureColumn(db, "org_settings", col, def)) meta.columns_added.push("org_settings." + col);
  }
  if (ensureColumn(db, "documents", "tax_mode", "TEXT NOT NULL DEFAULT 'none'")) meta.columns_added.push("documents.tax_mode");
  if (ensureColumn(db, "documents", "currency", "TEXT")) meta.columns_added.push("documents.currency");
  if (ensureColumn(db, "documents", "fx_rate", "REAL NOT NULL DEFAULT 1")) meta.columns_added.push("documents.fx_rate");
  if (ensureColumn(db, "documents", "foreign_total_cents", "INTEGER")) meta.columns_added.push("documents.foreign_total_cents");
  if (ensureColumn(db, "document_lines", "tax_rate_id", "INTEGER")) meta.columns_added.push("document_lines.tax_rate_id");
  if (ensureColumn(db, "document_lines", "tax_amount", "INTEGER NOT NULL DEFAULT 0")) meta.columns_added.push("document_lines.tax_amount");
  if (ensureColumn(db, "document_payments", "fx_rate", "REAL NOT NULL DEFAULT 1")) meta.columns_added.push("document_payments.fx_rate");
  if (ensureColumn(db, "document_payments", "foreign_amount_cents", "INTEGER")) meta.columns_added.push("document_payments.foreign_amount_cents");
  if (ensureColumn(db, "document_payments", "fx_gain_loss_cents", "INTEGER NOT NULL DEFAULT 0")) meta.columns_added.push("document_payments.fx_gain_loss_cents");
  db.exec(`
    CREATE TABLE IF NOT EXISTS fx_rates (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      currency TEXT NOT NULL,
      rate_date TEXT NOT NULL,
      rate REAL NOT NULL CHECK (rate > 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (client_id, currency, rate_date)
    );
    CREATE INDEX IF NOT EXISTS idx_fx_rates_lookup ON fx_rates(client_id, currency, rate_date DESC);
  `);
  meta.tables_created.push("fx_rates");
  db.exec(`
    CREATE TABLE IF NOT EXISTS tax_components (
      id INTEGER PRIMARY KEY,
      tax_rate_id INTEGER NOT NULL REFERENCES tax_rates(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      rate REAL NOT NULL DEFAULT 0,
      is_compound INTEGER NOT NULL DEFAULT 0,
      non_recoverable INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS tax_returns (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      from_date TEXT NOT NULL,
      to_date TEXT NOT NULL,
      basis TEXT NOT NULL DEFAULT 'accrual',
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
      group_by TEXT NOT NULL DEFAULT 'rate',
      snapshot TEXT NOT NULL DEFAULT '{}',
      note TEXT NOT NULL DEFAULT '',
      published_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  meta.tables_created.push("tax_components", "tax_returns");
  if (ensureColumn(db, "tax_components", "non_recoverable", "INTEGER NOT NULL DEFAULT 0")) meta.columns_added.push("tax_components.non_recoverable");
  const clients = db.prepare("SELECT id FROM clients").all();
  const insAcc = db.prepare("INSERT OR IGNORE INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)");
  for (const cl of clients) {
    insAcc.run(cl.id, "2310", "Sales tax / GST control", "liability");
    insAcc.run(cl.id, "5700", "Profits tax expense", "expense");
  }


  db.__jbAccountingUpgraded = true;
  db.__jbAccountingUpgradeMeta = meta;
  return meta;
}

/** True if this account can be used as a bank / credit-card payment account. */
export function isPaymentAccount(row) {
  if (!row || row.archived_at) return false;
  if (Number(row.enable_payments) === 1) return true;
  const sub = row.subtype || "";
  if (sub === "bank" || sub === "credit_card") return true;
  // Legacy fallback for rows without subtype backfill
  if (row.code === "2200") return true;
  if (row.type === "asset" && /^(1000|1010|1020)$/.test(row.code)) return true;
  if (row.type === "asset" && !/^(1100|1200|15\d\d)$/.test(row.code) && Number(row.enable_payments) === 1) return true;
  return false;
}
