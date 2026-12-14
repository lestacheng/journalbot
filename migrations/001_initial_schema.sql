-- JournalBot Enterprise PostgreSQL 16 Schema (Idempotent)
-- All money amounts in core ledger / AR / AP / Bank / Tax / Assets are stored as BIGINT cents.

-- ============================================================
-- 1. AUTHENTICATION & ACCESS CONTROL
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_hash BYTEA NOT NULL,
  password_salt BYTEA NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','staff')),
  active INTEGER NOT NULL DEFAULT 1,
  must_change_password INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_sign_in TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower ON users (LOWER(username));

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS login_attempts (
  attempt_key TEXT PRIMARY KEY,
  failures INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS user_clients (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id BIGINT NOT NULL,
  PRIMARY KEY (user_id, client_id)
);

CREATE TABLE IF NOT EXISTS ai_presets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  provider TEXT NOT NULL,
  base_url TEXT NOT NULL,
  model TEXT NOT NULL,
  secret TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS ai_prompts (
  area TEXT PRIMARY KEY,
  prompt TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS site_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  value TEXT NOT NULL DEFAULT '{}'
);

-- ============================================================
-- 2. CORE ACCOUNTING LEDGER
-- ============================================================
CREATE TABLE IF NOT EXISTS clients (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  currency TEXT NOT NULL DEFAULT 'HKD',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS accounts (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('asset','liability','equity','income','expense')),
  active INTEGER NOT NULL DEFAULT 1,
  subtype TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  tax_rate_id BIGINT,
  enable_payments INTEGER NOT NULL DEFAULT 0,
  show_on_dashboard INTEGER NOT NULL DEFAULT 0,
  show_in_expense_claims INTEGER NOT NULL DEFAULT 0,
  is_system INTEGER NOT NULL DEFAULT 0,
  archived_at TIMESTAMPTZ,
  UNIQUE (client_id, code)
);

CREATE TABLE IF NOT EXISTS journal_entries (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  entry_no BIGINT NOT NULL,
  date TEXT NOT NULL,
  memo TEXT NOT NULL DEFAULT '',
  reference TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','posted','void')),
  reverses_id BIGINT REFERENCES journal_entries(id),
  auto_reverse_date TEXT,
  auto_reversed_by_id BIGINT,
  is_cash_basis INTEGER NOT NULL DEFAULT 0,
  source_type TEXT NOT NULL DEFAULT 'manual',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  posted_at TIMESTAMPTZ,
  UNIQUE (client_id, entry_no)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_je_reversal
  ON journal_entries(reverses_id) WHERE reverses_id IS NOT NULL AND status = 'posted';

CREATE TABLE IF NOT EXISTS journal_lines (
  id BIGSERIAL PRIMARY KEY,
  entry_id BIGINT NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
  line_no INTEGER NOT NULL,
  account_id BIGINT NOT NULL REFERENCES accounts(id),
  description TEXT NOT NULL DEFAULT '',
  debit BIGINT NOT NULL DEFAULT 0 CHECK (debit >= 0),
  credit BIGINT NOT NULL DEFAULT 0 CHECK (credit >= 0),
  CHECK (NOT (debit > 0 AND credit > 0))
);
CREATE INDEX IF NOT EXISTS idx_journal_lines_entry ON journal_lines(entry_id);
CREATE INDEX IF NOT EXISTS idx_journal_lines_account ON journal_lines(account_id);

-- Enterprise DB-level double-entry balance enforcement on posted journal entries
CREATE OR REPLACE FUNCTION fn_check_posted_je_balanced() RETURNS TRIGGER AS $$
DECLARE
  d_sum BIGINT;
  c_sum BIGINT;
  l_cnt INTEGER;
BEGIN
  IF NEW.status = 'posted' THEN
    SELECT COALESCE(SUM(debit), 0), COALESCE(SUM(credit), 0), COUNT(*)
      INTO d_sum, c_sum, l_cnt
      FROM journal_lines WHERE entry_id = NEW.id;
    IF l_cnt < 2 OR d_sum <= 0 OR d_sum <> c_sum THEN
      RAISE EXCEPTION 'Posted journal entry #% is not balanced (debits=%, credits=%, lines=%)', NEW.entry_no, d_sum, c_sum, l_cnt;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_posted_je_balanced ON journal_entries;
CREATE CONSTRAINT TRIGGER trg_check_posted_je_balanced
  AFTER INSERT OR UPDATE OF status ON journal_entries
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION fn_check_posted_je_balanced();

-- Enterprise DB-level immutability: prevent modifying posted journal entries
CREATE OR REPLACE FUNCTION fn_prevent_posted_je_mutation() RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status = 'posted' THEN
    IF NEW.status <> 'posted'
       OR NEW.date <> OLD.date
       OR NEW.client_id <> OLD.client_id
       OR NEW.entry_no <> OLD.entry_no THEN
      RAISE EXCEPTION 'Posted journal entry #% is immutable; post a reversal instead', OLD.entry_no;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_posted_je_mutation ON journal_entries;
CREATE TRIGGER trg_prevent_posted_je_mutation
  BEFORE UPDATE ON journal_entries
  FOR EACH ROW EXECUTE FUNCTION fn_prevent_posted_je_mutation();

-- ============================================================
-- 3. CONTACTS, AR/AP DOCUMENTS, PAYMENTS, CREDITS & ADVANCES
-- ============================================================
CREATE TABLE IF NOT EXISTS contacts (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('customer','supplier','both')),
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  archived INTEGER NOT NULL DEFAULT 0,
  account_number TEXT NOT NULL DEFAULT '',
  first_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  company_reg TEXT NOT NULL DEFAULT '',
  tax_number TEXT NOT NULL DEFAULT '',
  billing_address TEXT NOT NULL DEFAULT '',
  delivery_address TEXT NOT NULL DEFAULT '',
  bank_account_name TEXT NOT NULL DEFAULT '',
  bank_account_number TEXT NOT NULL DEFAULT '',
  bank_details TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT '',
  sales_account TEXT NOT NULL DEFAULT '',
  purchase_account TEXT NOT NULL DEFAULT '',
  sales_tax_type TEXT NOT NULL DEFAULT '',
  purchase_tax_type TEXT NOT NULL DEFAULT '',
  payment_terms_sales TEXT NOT NULL DEFAULT '',
  payment_terms_purchases TEXT NOT NULL DEFAULT '',
  credit_limit DOUBLE PRECISION,
  block_on_credit_limit INTEGER NOT NULL DEFAULT 0,
  branding_theme TEXT NOT NULL DEFAULT '',
  default_discount DOUBLE PRECISION NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (client_id, name)
);

CREATE TABLE IF NOT EXISTS contact_people (
  id BIGSERIAL PRIMARY KEY,
  contact_id BIGINT NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  first_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  include_in_emails INTEGER NOT NULL DEFAULT 1,
  is_primary INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS contact_groups (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  UNIQUE (client_id, name)
);

CREATE TABLE IF NOT EXISTS contact_group_members (
  group_id BIGINT NOT NULL REFERENCES contact_groups(id) ON DELETE CASCADE,
  contact_id BIGINT NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  PRIMARY KEY (group_id, contact_id)
);

CREATE TABLE IF NOT EXISTS documents (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('invoice','bill')),
  number TEXT NOT NULL,
  contact_id BIGINT NOT NULL REFERENCES contacts(id),
  date TEXT NOT NULL,
  due_date TEXT,
  memo TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','void')),
  control_account_id BIGINT NOT NULL REFERENCES accounts(id),
  journal_entry_id BIGINT REFERENCES journal_entries(id),
  void_entry_id BIGINT REFERENCES journal_entries(id),
  void_date TEXT,
  tax_mode TEXT NOT NULL DEFAULT 'none',
  currency TEXT,
  fx_rate DOUBLE PRECISION NOT NULL DEFAULT 1,
  foreign_total_cents BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  issued_at TIMESTAMPTZ,
  UNIQUE (client_id, kind, number)
);

CREATE TABLE IF NOT EXISTS document_lines (
  id BIGSERIAL PRIMARY KEY,
  document_id BIGINT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  line_no INTEGER NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  account_id BIGINT NOT NULL REFERENCES accounts(id),
  amount BIGINT NOT NULL CHECK (amount > 0),
  quantity DOUBLE PRECISION NOT NULL DEFAULT 1,
  unit_amount DOUBLE PRECISION,
  tax_rate_id BIGINT,
  tax_amount BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS document_payments (
  id BIGSERIAL PRIMARY KEY,
  document_id BIGINT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  amount BIGINT NOT NULL CHECK (amount > 0),
  bank_account_id BIGINT NOT NULL REFERENCES accounts(id),
  reference TEXT NOT NULL DEFAULT '',
  journal_entry_id BIGINT NOT NULL REFERENCES journal_entries(id),
  fx_rate DOUBLE PRECISION NOT NULL DEFAULT 1,
  foreign_amount_cents BIGINT,
  fx_gain_loss_cents BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS contact_advances (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('invoice','bill')),
  contact_id BIGINT NOT NULL REFERENCES contacts(id),
  date TEXT NOT NULL,
  amount BIGINT NOT NULL CHECK (amount > 0),
  bank_account_id BIGINT NOT NULL REFERENCES accounts(id),
  control_account_id BIGINT NOT NULL REFERENCES accounts(id),
  reference TEXT NOT NULL DEFAULT '',
  journal_entry_id BIGINT NOT NULL REFERENCES journal_entries(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS advance_allocations (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  advance_id BIGINT NOT NULL REFERENCES contact_advances(id) ON DELETE CASCADE,
  document_id BIGINT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  amount BIGINT NOT NULL CHECK (amount > 0),
  allocation_date TEXT NOT NULL,
  removal_date TEXT
);

CREATE TABLE IF NOT EXISTS payment_overpayments (
  id BIGSERIAL PRIMARY KEY,
  payment_id BIGINT NOT NULL UNIQUE REFERENCES document_payments(id) ON DELETE CASCADE,
  amount BIGINT NOT NULL CHECK (amount > 0)
);

CREATE TABLE IF NOT EXISTS overpayment_allocations (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  overpayment_id BIGINT NOT NULL REFERENCES payment_overpayments(id) ON DELETE CASCADE,
  document_id BIGINT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  amount BIGINT NOT NULL CHECK (amount > 0),
  allocation_date TEXT NOT NULL,
  removal_date TEXT
);

-- ============================================================
-- 4. BANK RECONCILIATION & BANK RULES
-- ============================================================
CREATE TABLE IF NOT EXISTS bank_statement_lines (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  bank_account_id BIGINT NOT NULL REFERENCES accounts(id),
  date TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  reference TEXT NOT NULL DEFAULT '',
  money_in BIGINT NOT NULL DEFAULT 0 CHECK (money_in >= 0),
  money_out BIGINT NOT NULL DEFAULT 0 CHECK (money_out >= 0),
  payee TEXT NOT NULL DEFAULT '',
  discuss_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (NOT (money_in > 0 AND money_out > 0)),
  CHECK (money_in > 0 OR money_out > 0)
);

CREATE TABLE IF NOT EXISTS bank_matches (
  statement_line_id BIGINT PRIMARY KEY REFERENCES bank_statement_lines(id) ON DELETE CASCADE,
  journal_line_id BIGINT NOT NULL UNIQUE REFERENCES journal_lines(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('auto','manual')),
  matched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bank_match_allocations (
  id BIGSERIAL PRIMARY KEY,
  statement_line_id BIGINT NOT NULL REFERENCES bank_statement_lines(id) ON DELETE CASCADE,
  journal_line_id BIGINT NOT NULL REFERENCES journal_lines(id) ON DELETE CASCADE,
  amount BIGINT NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL DEFAULT 'manual' CHECK (method IN ('auto','manual','rule','create','transfer')),
  matched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (statement_line_id, journal_line_id)
);

CREATE TABLE IF NOT EXISTS bank_rules (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  match_field TEXT NOT NULL DEFAULT 'description',
  match_type TEXT NOT NULL DEFAULT 'contains',
  match_value TEXT NOT NULL DEFAULT '',
  direction TEXT NOT NULL DEFAULT 'any',
  contains_text TEXT NOT NULL DEFAULT '',
  account_code TEXT NOT NULL DEFAULT '5300',
  contact_name TEXT NOT NULL DEFAULT '',
  memo TEXT NOT NULL DEFAULT '',
  rule_type TEXT NOT NULL DEFAULT 'spend',
  match_mode TEXT NOT NULL DEFAULT 'all' CHECK (match_mode IN ('all','any')),
  bank_account_id BIGINT,
  bank_account_code TEXT NOT NULL DEFAULT '',
  priority INTEGER NOT NULL DEFAULT 100,
  contact_id BIGINT,
  reference_source TEXT NOT NULL DEFAULT 'statement',
  reference_value TEXT NOT NULL DEFAULT '',
  transfer_account_id BIGINT,
  active INTEGER NOT NULL DEFAULT 1,
  target_bank_code TEXT NOT NULL DEFAULT '',
  reference_template TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bank_rule_conditions (
  id BIGSERIAL PRIMARY KEY,
  rule_id BIGINT NOT NULL REFERENCES bank_rules(id) ON DELETE CASCADE,
  field TEXT NOT NULL CHECK (field IN ('description','payee','reference','amount','any_text')),
  operator TEXT NOT NULL CHECK (operator IN ('contains','equals','starts_with','gt','lt','eq','is_blank')),
  value TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS bank_rule_lines (
  id BIGSERIAL PRIMARY KEY,
  rule_id BIGINT NOT NULL REFERENCES bank_rules(id) ON DELETE CASCADE,
  line_no INTEGER NOT NULL DEFAULT 1,
  line_kind TEXT NOT NULL DEFAULT 'percent' CHECK (line_kind IN ('percent','fixed')),
  description TEXT NOT NULL DEFAULT '',
  account_id BIGINT NOT NULL REFERENCES accounts(id),
  amount_or_bps BIGINT NOT NULL DEFAULT 10000
);

CREATE TABLE IF NOT EXISTS asset_types (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  asset_account_code TEXT NOT NULL DEFAULT '1500',
  accum_dep_account_code TEXT NOT NULL DEFAULT '1510',
  dep_expense_account_code TEXT NOT NULL DEFAULT '5600',
  dep_method TEXT NOT NULL DEFAULT 'straight_line' CHECK (dep_method IN ('straight_line','declining_balance','full_at_purchase','none')),
  averaging_method TEXT NOT NULL DEFAULT 'full_month' CHECK (averaging_method IN ('full_month','actual_days')),
  rate_bps INTEGER,
  effective_life_months INTEGER DEFAULT 60,
  UNIQUE (client_id, name)
);

CREATE TABLE IF NOT EXISTS fixed_assets (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  asset_number TEXT NOT NULL DEFAULT '',
  purchase_date TEXT,
  purchase_price DOUBLE PRECISION NOT NULL DEFAULT 0,
  asset_account TEXT NOT NULL DEFAULT '1500',
  depreciation_account TEXT NOT NULL DEFAULT '5600',
  accumulated_account TEXT NOT NULL DEFAULT '1510',
  method TEXT NOT NULL DEFAULT 'straight_line',
  useful_life_years DOUBLE PRECISION NOT NULL DEFAULT 5,
  residual_value DOUBLE PRECISION NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft',
  asset_type_id BIGINT,
  cost_cents BIGINT NOT NULL DEFAULT 0,
  accum_dep_cents BIGINT NOT NULL DEFAULT 0,
  dep_start_date TEXT,
  disposal_date TEXT,
  disposal_proceeds_cents BIGINT,
  disposal_entry_id BIGINT,
  serial_number TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS depreciation_runs (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  period_end TEXT NOT NULL,
  journal_entry_id BIGINT REFERENCES journal_entries(id),
  total_cents BIGINT NOT NULL DEFAULT 0,
  rolled_back INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS depreciation_run_lines (
  id BIGSERIAL PRIMARY KEY,
  run_id BIGINT NOT NULL REFERENCES depreciation_runs(id) ON DELETE CASCADE,
  asset_id BIGINT NOT NULL REFERENCES fixed_assets(id) ON DELETE CASCADE,
  amount_cents BIGINT NOT NULL DEFAULT 0
);

-- ============================================================
-- 6. ORG SETTINGS, TAX, FX, QUOTES, POs, CREDIT NOTES, PROJECTS
-- ============================================================
CREATE TABLE IF NOT EXISTS org_settings (
  client_id BIGINT PRIMARY KEY REFERENCES clients(id) ON DELETE CASCADE,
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
  invoice_templates TEXT NOT NULL DEFAULT '',
  tax_basis TEXT NOT NULL DEFAULT 'none',
  tax_id_number TEXT NOT NULL DEFAULT '',
  tax_id_display_name TEXT NOT NULL DEFAULT 'Tax reg',
  tax_period TEXT NOT NULL DEFAULT '3',
  sales_amounts_are TEXT NOT NULL DEFAULT 'exclusive',
  purchase_amounts_are TEXT NOT NULL DEFAULT 'exclusive',
  sales_tax_account TEXT NOT NULL DEFAULT '2310'
);

CREATE TABLE IF NOT EXISTS tax_rates (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  rate DOUBLE PRECISION NOT NULL DEFAULT 0,
  kind TEXT NOT NULL DEFAULT 'both' CHECK (kind IN ('sales','purchases','both','none')),
  active INTEGER NOT NULL DEFAULT 1,
  UNIQUE (client_id, name)
);

CREATE TABLE IF NOT EXISTS tax_components (
  id BIGSERIAL PRIMARY KEY,
  tax_rate_id BIGINT NOT NULL REFERENCES tax_rates(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  rate DOUBLE PRECISION NOT NULL DEFAULT 0,
  is_compound INTEGER NOT NULL DEFAULT 0,
  non_recoverable INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tax_returns (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  from_date TEXT NOT NULL,
  to_date TEXT NOT NULL,
  basis TEXT NOT NULL DEFAULT 'accrual',
  group_by TEXT NOT NULL DEFAULT 'rate',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  snapshot TEXT NOT NULL DEFAULT '{}',
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS contact_archive (
  contact_id BIGINT PRIMARY KEY REFERENCES contacts(id) ON DELETE CASCADE,
  archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS currencies (
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  rate DOUBLE PRECISION NOT NULL DEFAULT 1,
  PRIMARY KEY (client_id, code)
);

CREATE TABLE IF NOT EXISTS fx_rates (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  currency TEXT NOT NULL,
  rate_date TEXT NOT NULL,
  rate DOUBLE PRECISION NOT NULL CHECK (rate > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (client_id, currency, rate_date)
);
CREATE INDEX IF NOT EXISTS idx_fx_rates_lookup ON fx_rates(client_id, currency, rate_date DESC);

CREATE TABLE IF NOT EXISTS tracking_categories (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  UNIQUE (client_id, name)
);

CREATE TABLE IF NOT EXISTS tracking_options (
  id BIGSERIAL PRIMARY KEY,
  category_id BIGINT NOT NULL REFERENCES tracking_categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  UNIQUE (category_id, name)
);

CREATE TABLE IF NOT EXISTS products (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  code TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'service' CHECK (kind IN ('service','product')),
  sales_price DOUBLE PRECISION NOT NULL DEFAULT 0,
  sales_account TEXT,
  purchase_price DOUBLE PRECISION NOT NULL DEFAULT 0,
  purchase_account TEXT,
  tax_rate_id BIGINT REFERENCES tax_rates(id),
  tracked INTEGER NOT NULL DEFAULT 0,
  qty_on_hand DOUBLE PRECISION NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  UNIQUE (client_id, name)
);

CREATE TABLE IF NOT EXISTS quotes (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  number TEXT NOT NULL,
  contact_id BIGINT NOT NULL REFERENCES contacts(id),
  date TEXT NOT NULL,
  expiry_date TEXT,
  memo TEXT NOT NULL DEFAULT '',
  tax_mode TEXT NOT NULL DEFAULT 'none',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent','accepted','declined','expired','invoiced')),
  invoice_number TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (client_id, number)
);

CREATE TABLE IF NOT EXISTS quote_lines (
  id BIGSERIAL PRIMARY KEY,
  quote_id BIGINT NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  line_no INTEGER NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  account_code TEXT DEFAULT '4000',
  quantity DOUBLE PRECISION NOT NULL DEFAULT 1,
  unit_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
  amount BIGINT NOT NULL DEFAULT 0,
  tax_rate_id BIGINT,
  tax_amount BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  number TEXT NOT NULL,
  contact_id BIGINT NOT NULL REFERENCES contacts(id),
  date TEXT NOT NULL,
  delivery_date TEXT,
  memo TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','awaiting_approval','approved','billed','void')),
  bill_number TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (client_id, number)
);

CREATE TABLE IF NOT EXISTS purchase_order_lines (
  id BIGSERIAL PRIMARY KEY,
  po_id BIGINT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  line_no INTEGER NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  account_code TEXT DEFAULT '5300',
  quantity DOUBLE PRECISION NOT NULL DEFAULT 1,
  unit_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
  amount BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS credit_notes (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('sales','purchase')),
  number TEXT NOT NULL,
  contact_id BIGINT NOT NULL REFERENCES contacts(id),
  date TEXT NOT NULL,
  memo TEXT NOT NULL DEFAULT '',
  tax_mode TEXT NOT NULL DEFAULT 'none',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','void')),
  journal_entry_id BIGINT REFERENCES journal_entries(id),
  void_entry_id BIGINT REFERENCES journal_entries(id),
  void_date TEXT,
  void_reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (client_id, kind, number)
);

CREATE TABLE IF NOT EXISTS credit_note_lines (
  id BIGSERIAL PRIMARY KEY,
  credit_note_id BIGINT NOT NULL REFERENCES credit_notes(id) ON DELETE CASCADE,
  line_no INTEGER NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  account_id BIGINT NOT NULL REFERENCES accounts(id),
  amount BIGINT NOT NULL CHECK (amount > 0),
  tax_rate_id BIGINT,
  tax_amount BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS credit_allocations (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  credit_note_id BIGINT NOT NULL REFERENCES credit_notes(id) ON DELETE CASCADE,
  document_id BIGINT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  amount BIGINT NOT NULL CHECK (amount > 0),
  allocation_date TEXT NOT NULL,
  removal_date TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS projects (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  contact_id BIGINT REFERENCES contacts(id),
  estimate DOUBLE PRECISION,
  estimate_hours DOUBLE PRECISION,
  estimate_amount DOUBLE PRECISION,
  estimate_from_tasks INTEGER NOT NULL DEFAULT 0,
  visibility TEXT NOT NULL DEFAULT 'everyone',
  assigned_to_me INTEGER NOT NULL DEFAULT 1,
  deadline TEXT,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('draft','in_progress','completed','closed','cancelled')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS project_tasks (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  charge_type TEXT NOT NULL DEFAULT 'time_materials',
  rate DOUBLE PRECISION NOT NULL DEFAULT 0,
  fixed_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
  estimated_hours DOUBLE PRECISION NOT NULL DEFAULT 0,
  estimated_minutes INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS time_entries (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  task_id BIGINT REFERENCES project_tasks(id) ON DELETE SET NULL,
  staff_name TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL,
  hours DOUBLE PRECISION NOT NULL DEFAULT 0,
  rate DOUBLE PRECISION NOT NULL DEFAULT 0,
  cost_rate DOUBLE PRECISION NOT NULL DEFAULT 0,
  description TEXT NOT NULL DEFAULT '',
  billable INTEGER NOT NULL DEFAULT 1,
  invoiced INTEGER NOT NULL DEFAULT 0,
  invoiced_document_id BIGINT,
  invoice_number TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS project_expenses (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'expense',
  quantity DOUBLE PRECISION NOT NULL DEFAULT 1,
  unit_cost DOUBLE PRECISION NOT NULL DEFAULT 0,
  cost_unit DOUBLE PRECISION NOT NULL DEFAULT 0,
  cost_total DOUBLE PRECISION NOT NULL DEFAULT 0,
  charge_type TEXT NOT NULL DEFAULT 'pass_on',
  markup_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
  custom_price DOUBLE PRECISION,
  charge_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
  bill_line_id BIGINT,
  invoiced INTEGER NOT NULL DEFAULT 0,
  invoiced_document_id BIGINT,
  invoice_number TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS project_documents (
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  document_id BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (project_id, kind, document_id)
);

CREATE TABLE IF NOT EXISTS project_staff (
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  staff_name TEXT NOT NULL,
  PRIMARY KEY (project_id, staff_name)
);

CREATE TABLE IF NOT EXISTS staff_cost_rates (
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  staff_name TEXT NOT NULL,
  hourly_cost DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY (client_id, staff_name)
);

CREATE TABLE IF NOT EXISTS expenses (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  submitter TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  account_code TEXT NOT NULL DEFAULT '5300',
  contact_name TEXT NOT NULL DEFAULT '',
  amount DOUBLE PRECISION NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'to_review',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS repeating_schedules (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('invoice','bill','journal')),
  name TEXT NOT NULL,
  every_n INTEGER NOT NULL DEFAULT 1,
  unit TEXT NOT NULL DEFAULT 'month' CHECK (unit IN ('day','week','month','year')),
  next_date TEXT NOT NULL,
  end_date TEXT,
  payload TEXT NOT NULL DEFAULT '{}',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS homepage_widgets (
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  user_key TEXT NOT NULL DEFAULT 'default',
  widget_id TEXT NOT NULL,
  visible INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (client_id, user_key, widget_id)
);

CREATE TABLE IF NOT EXISTS budgets (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Overall Budget',
  account_code TEXT NOT NULL,
  period TEXT NOT NULL,
  amount DOUBLE PRECISION NOT NULL DEFAULT 0,
  UNIQUE (client_id, name, account_code, period)
);

CREATE TABLE IF NOT EXISTS saved_reports (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  tab TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'custom',
  payload TEXT NOT NULL DEFAULT '{}',
  saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 7. AUDIT TRAIL, FILES & WHATSAPP INTAKE
-- ============================================================
CREATE TABLE IF NOT EXISTS audit_notes (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('journal','invoice','bill','asset','bank_line','client','account','bank_rule')),
  entity_id BIGINT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'note' CHECK (kind IN ('system','note')),
  body TEXT NOT NULL,
  actor_id TEXT,
  actor_name TEXT,
  actor_role TEXT,
  source TEXT NOT NULL DEFAULT 'system',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_notes_entity ON audit_notes(client_id, entity_type, entity_id);

CREATE TABLE IF NOT EXISTS action_audit_log (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT REFERENCES clients(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  actor_id TEXT,
  actor_name TEXT,
  actor_role TEXT,
  source TEXT NOT NULL DEFAULT 'web',
  summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_action_audit_log_client ON action_audit_log(client_id, id DESC);

CREATE TABLE IF NOT EXISTS ops_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ops_job_runs (
  id BIGSERIAL PRIMARY KEY,
  job_type TEXT NOT NULL,
  status TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  summary TEXT NOT NULL DEFAULT '',
  details_json TEXT
);
CREATE INDEX IF NOT EXISTS idx_ops_job_runs_started ON ops_job_runs(id DESC);

CREATE TABLE IF NOT EXISTS whatsapp_contacts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS whatsapp_requests (
  id BIGSERIAL PRIMARY KEY,
  contact_id TEXT NOT NULL REFERENCES whatsapp_contacts(id),
  kind TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT '收到',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS file_folders (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  parent_id TEXT REFERENCES file_folders(id) ON DELETE CASCADE
);
ALTER TABLE file_folders ADD COLUMN IF NOT EXISTS parent_id TEXT REFERENCES file_folders(id) ON DELETE CASCADE;
ALTER TABLE file_folders ADD COLUMN IF NOT EXISTS client_id BIGINT REFERENCES clients(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS file_folders_parent_id_idx ON file_folders(parent_id);

CREATE TABLE IF NOT EXISTS client_files (
  id TEXT PRIMARY KEY,
  client_id BIGINT REFERENCES clients(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  mime TEXT NOT NULL,
  size BIGINT NOT NULL,
  source TEXT NOT NULL,
  folder_id TEXT REFERENCES file_folders(id) ON DELETE SET NULL,
  contact_id TEXT REFERENCES whatsapp_contacts(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE client_files ADD COLUMN IF NOT EXISTS sha256 TEXT;
CREATE INDEX IF NOT EXISTS idx_client_files_sha256 ON client_files(client_id, sha256) WHERE sha256 IS NOT NULL;

CREATE TABLE IF NOT EXISTS record_file_links (
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  record_kind TEXT NOT NULL CHECK (record_kind IN ('invoice','bill','bank_line','journal','credit_note','asset')),
  record_id BIGINT NOT NULL,
  file_id TEXT NOT NULL REFERENCES client_files(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (client_id, record_kind, record_id, file_id)
);

CREATE TABLE IF NOT EXISTS document_analysis_reviews (
  id TEXT PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id),
  file_id TEXT NOT NULL REFERENCES client_files(id),
  thread_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','reviewed','approved')),
  analysis TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT,
  record_kind TEXT,
  record_id BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE document_analysis_reviews ADD COLUMN IF NOT EXISTS tax_figures TEXT NOT NULL DEFAULT '[]';
ALTER TABLE document_analysis_reviews ADD COLUMN IF NOT EXISTS exceptions TEXT NOT NULL DEFAULT '[]';
ALTER TABLE document_analysis_reviews ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT '';
ALTER TABLE document_analysis_reviews ADD COLUMN IF NOT EXISTS ref_id TEXT NOT NULL DEFAULT '';
ALTER TABLE document_analysis_reviews ADD COLUMN IF NOT EXISTS needs_review INTEGER NOT NULL DEFAULT 0;
ALTER TABLE document_analysis_reviews ADD COLUMN IF NOT EXISTS suggested_record TEXT NOT NULL DEFAULT '{}';

CREATE TABLE IF NOT EXISTS document_change_history (
  id BIGSERIAL PRIMARY KEY,
  client_id BIGINT NOT NULL,
  kind TEXT NOT NULL,
  number TEXT NOT NULL,
  action TEXT NOT NULL,
  actor_id TEXT,
  actor_name TEXT,
  before_json TEXT,
  after_json TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS document_history_lookup ON document_change_history(client_id, kind, number, id);

CREATE TABLE IF NOT EXISTS pbc_engagements (
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  fy_end TEXT NOT NULL,
  fy_start TEXT NOT NULL,
  items_json TEXT NOT NULL DEFAULT '{}',
  bank_scans_json TEXT NOT NULL DEFAULT '[]',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (client_id, fy_end)
);

CREATE TABLE IF NOT EXISTS ai_batch_jobs (
  id TEXT PRIMARY KEY,
  client_id BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'audit_auto_process',
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','completed','failed','cancelled')),
  total_steps INTEGER NOT NULL DEFAULT 0,
  completed_steps INTEGER NOT NULL DEFAULT 0,
  current_label TEXT NOT NULL DEFAULT '',
  progress_json TEXT NOT NULL DEFAULT '{}',
  error TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_ai_batch_jobs_client ON ai_batch_jobs(client_id, created_at DESC);
