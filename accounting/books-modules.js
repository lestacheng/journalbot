// Extended accounting modules for JournalBot (quotes, POs, products, projects, etc.).
// Additive tables only. Does not delete posted journals or issued documents.
import { AccountingError, checkDate, fromCents, money, toCents } from "./ledger.js";
import { today, computeLineTax } from "./trade.js";
import { ensureAccountingUpgrade } from "./accounting_upgrade.js";

const fail = (msg) => { throw new AccountingError(msg); };

export function ensureBooksSchema(db) {
  try { ensureAccountingUpgrade(db); } catch (e) { console.error('accounting upgrade', e.message); }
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
    CREATE TABLE IF NOT EXISTS tax_rates (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      rate REAL NOT NULL DEFAULT 0,
      kind TEXT NOT NULL DEFAULT 'none' CHECK (kind IN ('sales','purchases','none','both')),
      active INTEGER NOT NULL DEFAULT 1,
      UNIQUE (client_id, name)
    );
    CREATE TABLE IF NOT EXISTS tracking_categories (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      UNIQUE (client_id, name)
    );
    CREATE TABLE IF NOT EXISTS tracking_options (
      id INTEGER PRIMARY KEY,
      category_id INTEGER NOT NULL REFERENCES tracking_categories(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      UNIQUE (category_id, name)
    );
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      code TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      kind TEXT NOT NULL DEFAULT 'service' CHECK (kind IN ('service','product')),
      sales_price REAL NOT NULL DEFAULT 0,
      purchase_price REAL NOT NULL DEFAULT 0,
      sales_account TEXT,
      purchase_account TEXT,
      tax_rate_id INTEGER REFERENCES tax_rates(id),
      active INTEGER NOT NULL DEFAULT 1,
      UNIQUE (client_id, name)
    );
    CREATE TABLE IF NOT EXISTS contact_groups (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      UNIQUE (client_id, name)
    );
    CREATE TABLE IF NOT EXISTS contact_group_members (
      group_id INTEGER NOT NULL REFERENCES contact_groups(id) ON DELETE CASCADE,
      contact_id INTEGER NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
      PRIMARY KEY (group_id, contact_id)
    );
    CREATE TABLE IF NOT EXISTS contact_archive (
      contact_id INTEGER PRIMARY KEY REFERENCES contacts(id) ON DELETE CASCADE,
      archived_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS quotes (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      number TEXT NOT NULL,
      contact_id INTEGER NOT NULL REFERENCES contacts(id),
      date TEXT NOT NULL,
      expiry_date TEXT,
      memo TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent','accepted','declined','expired','invoiced')),
      invoice_number TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (client_id, number)
    );
    CREATE TABLE IF NOT EXISTS quote_lines (
      id INTEGER PRIMARY KEY,
      quote_id INTEGER NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
      line_no INTEGER NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      account_code TEXT,
      quantity REAL NOT NULL DEFAULT 1,
      unit_amount REAL NOT NULL CHECK (unit_amount >= 0),
      amount INTEGER NOT NULL CHECK (amount >= 0)
    );
    CREATE TABLE IF NOT EXISTS purchase_orders (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      number TEXT NOT NULL,
      contact_id INTEGER NOT NULL REFERENCES contacts(id),
      date TEXT NOT NULL,
      delivery_date TEXT,
      memo TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','awaiting_approval','approved','billed','void')),
      bill_number TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (client_id, number)
    );
    CREATE TABLE IF NOT EXISTS purchase_order_lines (
      id INTEGER PRIMARY KEY,
      po_id INTEGER NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
      line_no INTEGER NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      account_code TEXT,
      quantity REAL NOT NULL DEFAULT 1,
      unit_amount REAL NOT NULL CHECK (unit_amount >= 0),
      amount INTEGER NOT NULL CHECK (amount >= 0)
    );
    CREATE TABLE IF NOT EXISTS credit_notes (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK (kind IN ('sales','purchase')),
      number TEXT NOT NULL,
      contact_id INTEGER NOT NULL REFERENCES contacts(id),
      date TEXT NOT NULL,
      memo TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','void')),
      journal_entry_id INTEGER REFERENCES journal_entries(id),
      void_entry_id INTEGER REFERENCES journal_entries(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (client_id, kind, number)
    );
    CREATE TABLE IF NOT EXISTS credit_note_lines (
      id INTEGER PRIMARY KEY,
      credit_note_id INTEGER NOT NULL REFERENCES credit_notes(id) ON DELETE CASCADE,
      line_no INTEGER NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      account_id INTEGER NOT NULL REFERENCES accounts(id),
      amount INTEGER NOT NULL CHECK (amount > 0),
      tax_rate_id INTEGER,
      tax_amount INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS credit_allocations (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      credit_note_id INTEGER NOT NULL REFERENCES credit_notes(id),
      document_id INTEGER NOT NULL REFERENCES documents(id),
      amount INTEGER NOT NULL CHECK (amount > 0),
      allocation_date TEXT NOT NULL,
      removal_date TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (removal_date IS NULL OR removal_date >= allocation_date)
    );
    CREATE INDEX IF NOT EXISTS credit_allocations_credit ON credit_allocations(credit_note_id);
    CREATE INDEX IF NOT EXISTS credit_allocations_document ON credit_allocations(document_id);
    CREATE TABLE IF NOT EXISTS bank_rules (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      match_field TEXT NOT NULL DEFAULT 'description' CHECK (match_field IN ('description','reference','amount')),
      match_type TEXT NOT NULL DEFAULT 'contains' CHECK (match_type IN ('contains','equals','starts')),
      match_value TEXT NOT NULL,
      direction TEXT NOT NULL DEFAULT 'any' CHECK (direction IN ('any','money_in','money_out')),
      account_code TEXT NOT NULL,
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
      status TEXT NOT NULL DEFAULT 'registered' CHECK (status IN ('registered','disposed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      contact_id INTEGER REFERENCES contacts(id),
      status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress','completed','cancelled')),
      deadline TEXT,
      estimate_hours REAL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (client_id, name)
    );
    CREATE TABLE IF NOT EXISTS time_entries (
      id INTEGER PRIMARY KEY,
      project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      staff_name TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      hours REAL NOT NULL CHECK (hours > 0),
      description TEXT NOT NULL DEFAULT '',
      billable INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      amount REAL NOT NULL CHECK (amount > 0),
      account_code TEXT,
      contact_name TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'to_review' CHECK (status IN ('to_review','approved','reimbursed','void')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS repeating_schedules (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK (kind IN ('invoice','bill','journal')),
      name TEXT NOT NULL,
      every_n INTEGER NOT NULL DEFAULT 1,
      unit TEXT NOT NULL DEFAULT 'month' CHECK (unit IN ('day','week','month','year')),
      next_date TEXT NOT NULL,
      end_date TEXT,
      payload TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS homepage_widgets (
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      user_key TEXT NOT NULL DEFAULT 'default',
      widget_id TEXT NOT NULL,
      visible INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (client_id, user_key, widget_id)
    );
    CREATE TABLE IF NOT EXISTS currencies (
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      rate REAL NOT NULL DEFAULT 1,
      PRIMARY KEY (client_id, code)
    );
  `);
  for (const [table, column, definition] of [['quotes','tax_mode',"TEXT NOT NULL DEFAULT 'none'"], ['quote_lines','tax_rate_id','INTEGER'], ['quote_lines','tax_amount','INTEGER NOT NULL DEFAULT 0'], ['credit_notes','tax_mode',"TEXT NOT NULL DEFAULT 'none'"], ['credit_note_lines','tax_rate_id','INTEGER'], ['credit_note_lines','tax_amount','INTEGER NOT NULL DEFAULT 0'], ['credit_notes','void_date','TEXT'], ['credit_notes','void_reason',"TEXT NOT NULL DEFAULT ''"]]) {
    if (!db.prepare(`PRAGMA table_info(${table})`).all().some(c => c.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}
function clientRow(db, clientRef) {
  const c = db.prepare("SELECT id, name, currency FROM clients WHERE id=? OR lower(name)=lower(?)")
    .get(Number(clientRef) || -1, String(clientRef || "").trim());
  if (!c) fail("Client not found");
  return c;
}

function nextPrefixed(db, table, clientId, prefix, col = "number") {
  let max = 0;
  const rows = db.prepare("SELECT " + col + " AS n FROM " + table + " WHERE client_id=?").all(clientId);
  const re = new RegExp("^" + prefix.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&") + "(\\d+)$", "i");
  for (const r of rows) {
    const m = String(r.n || "").match(re);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return prefix + String(max + 1).padStart(4, "0");
}

export function createBooksModules(ledger) {
  const db = ledger.db;
  ensureBooksSchema(db);

  const api = {
    get_org_settings(clientRef) {
      const c = clientRow(db, clientRef);
      if (!db.prepare('PRAGMA table_info(org_settings)').all().some(col => col.name === 'invoice_templates')) db.exec("ALTER TABLE org_settings ADD COLUMN invoice_templates TEXT NOT NULL DEFAULT '{}'");
      let row = db.prepare("SELECT * FROM org_settings WHERE client_id=?").get(c.id);
      if (!row) {
        db.prepare("INSERT INTO org_settings (client_id, legal_name, base_currency) VALUES (?,?,?)").run(c.id, c.name, c.currency);
        row = db.prepare("SELECT * FROM org_settings WHERE client_id=?").get(c.id);
      }
      return { client: c.name, ...row };
    },
    update_org_settings(clientRef, fields = {}) {
      const c = clientRow(db, clientRef);
      api.get_org_settings(c.id);
      const allowed = ["legal_name","trading_name","address","phone","email","financial_year_end","lock_date","base_currency","invoice_prefix","bill_prefix","quote_prefix","po_prefix","tax_basis","tax_id_number","tax_id_display_name","tax_period","sales_amounts_are","purchase_amounts_are","sales_tax_account","invoice_templates"];
      for (const key of allowed) {
        if (fields[key] === undefined) continue;
        let val = fields[key];
        if (key === 'invoice_templates') { if (typeof val !== 'string' || val.length > 100000) throw new Error('Invalid invoice templates'); try { JSON.parse(val); } catch { throw new Error('Invalid invoice templates'); } }
        if (key === "lock_date" && (val === "" || val === null)) val = null;
        if (key === "lock_date" && val) checkDate(val);
        db.prepare("UPDATE org_settings SET " + key + "=?, updated_at=datetime('now') WHERE client_id=?").run(val, c.id);
      }
      return api.get_org_settings(c.id);
    },
    list_tax_rates(clientRef) {
      api._ensureTaxTables();
      const c = clientRow(db, clientRef);
      return db.prepare("SELECT * FROM tax_rates WHERE client_id=? ORDER BY name").all(c.id).map((r) => api._formatTaxRate(r, c.id));
    },
    get_tax_rate(clientRef, id) {
      api._ensureTaxTables();
      const c = clientRow(db, clientRef);
      const row = db.prepare("SELECT * FROM tax_rates WHERE id=? AND client_id=?").get(Number(id), c.id);
      if (!row) fail("Tax rate not found");
      return api._formatTaxRate(row, c.id);
    },
    add_tax_rate(clientRef, { name, rate = 0, kind = "both", components = [], active = true } = {}) {
      api._ensureTaxTables();
      const c = clientRow(db, clientRef);
      name = String(name || "").trim();
      if (!name) fail("Tax rate name is required");
      kind = String(kind || "both");
      if (!["sales","purchases","none","both"].includes(kind)) kind = "both";
      let comps = Array.isArray(components) ? components.filter((x) => x && String(x.name || "").trim()) : [];
      if (!comps.length) comps = [{ name: name, rate: Number(rate) || 0, is_compound: false, non_recoverable: false }];
      const eff = api._effectiveRate(comps.map((x, i) => ({ name: x.name, rate: Number(x.rate) || 0, is_compound: !!x.is_compound, sort_order: i })));
      const { lastInsertRowid } = db.prepare("INSERT INTO tax_rates (client_id, name, rate, kind, active) VALUES (?,?,?,?,?)").run(c.id, name, eff, kind, active === false ? 0 : 1);
      const id = Number(lastInsertRowid);
      const ins = db.prepare("INSERT INTO tax_components (tax_rate_id, name, rate, is_compound, non_recoverable, sort_order) VALUES (?,?,?,?,?,?)");
      comps.forEach((x, i) => ins.run(id, String(x.name).trim(), Number(x.rate) || 0, x.is_compound ? 1 : 0, x.non_recoverable ? 1 : 0, i));
      return api.get_tax_rate(c.id, id);
    },
    update_tax_rate(clientRef, id, fields = {}) {
      api._ensureTaxTables();
      const c = clientRow(db, clientRef);
      const row = db.prepare("SELECT * FROM tax_rates WHERE id=? AND client_id=?").get(Number(id), c.id);
      if (!row) fail("Tax rate not found");
      if (fields.name !== undefined) {
        const n = String(fields.name).trim();
        if (!n) fail("Tax rate name is required");
        db.prepare("UPDATE tax_rates SET name=? WHERE id=?").run(n, row.id);
      }
      if (fields.kind !== undefined) {
        let kind = String(fields.kind || "both");
        if (!["sales","purchases","none","both"].includes(kind)) kind = "both";
        db.prepare("UPDATE tax_rates SET kind=? WHERE id=?").run(kind, row.id);
      }
      if (fields.active !== undefined) db.prepare("UPDATE tax_rates SET active=? WHERE id=?").run(fields.active ? 1 : 0, row.id);
      if (fields.components !== undefined) {
        const comps = Array.isArray(fields.components) ? fields.components.filter((x) => x && String(x.name || "").trim()) : [];
        if (!comps.length) fail("At least one tax component is required");
        db.prepare("DELETE FROM tax_components WHERE tax_rate_id=?").run(row.id);
        const ins = db.prepare("INSERT INTO tax_components (tax_rate_id, name, rate, is_compound, non_recoverable, sort_order) VALUES (?,?,?,?,?,?)");
        comps.forEach((x, i) => ins.run(row.id, String(x.name).trim(), Number(x.rate) || 0, x.is_compound ? 1 : 0, x.non_recoverable ? 1 : 0, i));
        const eff = api._effectiveRate(comps.map((x, i) => ({ name: x.name, rate: Number(x.rate) || 0, is_compound: !!x.is_compound, sort_order: i })));
        db.prepare("UPDATE tax_rates SET rate=? WHERE id=?").run(eff, row.id);
      } else if (fields.rate !== undefined) {
        const r = Number(fields.rate) || 0;
        db.prepare("UPDATE tax_rates SET rate=? WHERE id=?").run(r, row.id);
        const comps = db.prepare("SELECT id FROM tax_components WHERE tax_rate_id=?").all(row.id);
        if (comps.length === 1) db.prepare("UPDATE tax_components SET rate=? WHERE id=?").run(r, comps[0].id);
        else if (!comps.length) db.prepare("INSERT INTO tax_components (tax_rate_id, name, rate, is_compound, non_recoverable, sort_order) VALUES (?,?,?,?,?,?)").run(row.id, row.name, r, 0, 0, 0);
      }
      return api.get_tax_rate(c.id, row.id);
    },
    delete_tax_rate(clientRef, id) {
      api._ensureTaxTables();
      const c = clientRow(db, clientRef);
      const row = db.prepare("SELECT * FROM tax_rates WHERE id=? AND client_id=?").get(Number(id), c.id);
      if (!row) fail("Tax rate not found");
      const usage = api._rateUsage(c.id, row.id);
      if (usage.total > 0) fail("This tax rate is used on " + usage.total + " account(s), product(s) or document line(s). Remove those uses before deleting, or archive the rate instead.");
      db.prepare("DELETE FROM tax_components WHERE tax_rate_id=?").run(row.id);
      db.prepare("DELETE FROM tax_rates WHERE id=?").run(row.id);
      return { deleted: true };
    },
    list_tracking_categories(clientRef) {
      const c = clientRow(db, clientRef);
      return db.prepare("SELECT * FROM tracking_categories WHERE client_id=? ORDER BY name").all(c.id).map((cat) => ({ ...cat, options: db.prepare("SELECT * FROM tracking_options WHERE category_id=? ORDER BY name").all(cat.id) }));
    },
    add_tracking_category(clientRef, { name, options = [] }) {
      const c = clientRow(db, clientRef);
      name = String(name || "").trim();
      if (!name) fail("Category name is required");
      const { lastInsertRowid } = db.prepare("INSERT INTO tracking_categories (client_id, name) VALUES (?,?)").run(c.id, name);
      const id = Number(lastInsertRowid);
      for (const opt of options) { const n = String(opt || "").trim(); if (n) db.prepare("INSERT INTO tracking_options (category_id, name) VALUES (?,?)").run(id, n); }
      return api.list_tracking_categories(c.id).find((x) => x.id === id);
    },
    list_products(clientRef) { const c = clientRow(db, clientRef); return db.prepare("SELECT * FROM products WHERE client_id=? ORDER BY name").all(c.id); },
    add_product(clientRef, p = {}) {
      const c = clientRow(db, clientRef);
      const name = String(p.name || "").trim();
      if (!name) fail("Product name is required");
      const { lastInsertRowid } = db.prepare("INSERT INTO products (client_id, code, name, description, kind, sales_price, purchase_price, sales_account, purchase_account, tax_rate_id) VALUES (?,?,?,?,?,?,?,?,?,?)").run(c.id, String(p.code || ""), name, String(p.description || ""), p.kind === "product" ? "product" : "service", Number(p.sales_price) || 0, Number(p.purchase_price) || 0, p.sales_account || null, p.purchase_account || null, p.tax_rate_id || null);
      return db.prepare("SELECT * FROM products WHERE id=?").get(Number(lastInsertRowid));
    },
    update_product(clientRef, id, fields = {}) {
      const c = clientRow(db, clientRef);
      const row = db.prepare("SELECT * FROM products WHERE id=? AND client_id=?").get(Number(id), c.id);
      if (!row) fail("Product not found");
      for (const key of ["code","name","description","kind","sales_price","purchase_price","sales_account","purchase_account","tax_rate_id","active"]) {
        if (fields[key] === undefined) continue;
        db.prepare("UPDATE products SET " + key + "=? WHERE id=?").run(fields[key], row.id);
      }
      return db.prepare("SELECT * FROM products WHERE id=?").get(row.id);
    },
    list_contact_groups(clientRef) {
      const c = clientRow(db, clientRef);
      return db.prepare("SELECT * FROM contact_groups WHERE client_id=? ORDER BY name").all(c.id).map((g) => ({ ...g, members: db.prepare("SELECT ct.id, ct.name, ct.type FROM contact_group_members m JOIN contacts ct ON ct.id = m.contact_id WHERE m.group_id=? ORDER BY ct.name").all(g.id) }));
    },
    add_contact_group(clientRef, { name, contact_ids = [] }) {
      const c = clientRow(db, clientRef);
      name = String(name || "").trim();
      if (!name) fail("Group name is required");
      const { lastInsertRowid } = db.prepare("INSERT INTO contact_groups (client_id, name) VALUES (?,?)").run(c.id, name);
      const id = Number(lastInsertRowid);
      for (const cid of contact_ids) db.prepare("INSERT OR IGNORE INTO contact_group_members (group_id, contact_id) VALUES (?,?)").run(id, Number(cid));
      return api.list_contact_groups(c.id).find((g) => g.id === id);
    },
    add_contacts_to_group(clientRef, groupId, contactIds = []) {
      const c = clientRow(db, clientRef);
      const g = db.prepare("SELECT * FROM contact_groups WHERE client_id=? AND id=?").get(c.id, Number(groupId));
      if (!g) fail("Contact group not found");
      for (const cid of contactIds || []) {
        const ct = db.prepare("SELECT id FROM contacts WHERE client_id=? AND id=?").get(c.id, Number(cid));
        if (ct) db.prepare("INSERT OR IGNORE INTO contact_group_members (group_id, contact_id) VALUES (?,?)").run(g.id, ct.id);
      }
      return api.list_contact_groups(c.id).find((x) => x.id === g.id);
    },

    archive_contact(clientRef, contactId, archived = true) {
      const c = clientRow(db, clientRef);
      const contact = db.prepare("SELECT * FROM contacts WHERE id=? AND client_id=?").get(Number(contactId), c.id);
      if (!contact) fail("Contact not found");
      if (archived) db.prepare("INSERT OR IGNORE INTO contact_archive (contact_id) VALUES (?)").run(contact.id);
      else db.prepare("DELETE FROM contact_archive WHERE contact_id=?").run(contact.id);
      return { id: contact.id, name: contact.name, archived: !!archived };
    },
    list_archived_contacts(clientRef) {
      const c = clientRow(db, clientRef);
      return db.prepare("SELECT ct.id, ct.name, ct.type, a.archived_at FROM contact_archive a JOIN contacts ct ON ct.id = a.contact_id WHERE ct.client_id=? ORDER BY ct.name").all(c.id);
    },
    list_quotes(clientRef, { status } = {}) {
      const c = clientRow(db, clientRef);
      let rows = db.prepare("SELECT q.*, ct.name AS contact FROM quotes q JOIN contacts ct ON ct.id = q.contact_id WHERE q.client_id=? ORDER BY q.date DESC, q.id DESC").all(c.id);
      if (status) rows = rows.filter((r) => r.status === status);
      return rows.map((q) => {
        const qlines = db.prepare("SELECT * FROM quote_lines WHERE quote_id=? ORDER BY line_no").all(q.id);
        const subtotal = qlines.reduce((s, l) => s + l.amount, 0), tax = qlines.reduce((s,l) => s + l.tax_amount, 0);
        return { ...q, currency: c.currency, subtotal:fromCents(subtotal), tax_total:fromCents(tax), total:fromCents(subtotal + tax), lines: qlines.map((l) => ({ ...l, amount: fromCents(l.amount), tax_amount:fromCents(l.tax_amount) })) };
      });
    },
    draft_quote(clientRef, { contact, number, date, expiry_date, memo = "", lines, tax_mode = 'none', edit_number }) {
      const c = clientRow(db, clientRef);
      checkDate(date || today()); date = date || today();
      if (expiry_date) checkDate(expiry_date);
      const ct = db.prepare("SELECT * FROM contacts WHERE client_id=? AND (id=? OR lower(name)=lower(?))").get(c.id, Number(contact) || -1, String(contact || "").trim());
      if (!ct) fail("Customer not found. Add the contact first.");
      number = String(number || "").trim() || nextPrefixed(db, "quotes", c.id, api.get_org_settings(c.id).quote_prefix || "QU-");
      const existing = db.prepare("SELECT * FROM quotes WHERE client_id=? AND lower(number)=lower(?)").get(c.id, edit_number || number);
      if (edit_number && (!existing || existing.status !== 'draft')) fail('Only draft quotes can be edited');
      if (!edit_number && existing) fail("Quote number already used");
      if (!Array.isArray(lines) || !lines.length) fail("Add at least one line");
      if (!['none','exclusive','inclusive'].includes(tax_mode)) fail('Invalid tax mode');
      db.exec('SAVEPOINT save_quote');
      try {
      const qid = edit_number ? existing.id : Number(db.prepare("INSERT INTO quotes (client_id, number, contact_id, date, expiry_date, memo, tax_mode) VALUES (?,?,?,?,?,?,?)").run(c.id, number, ct.id, date, expiry_date || null, String(memo || ''), tax_mode).lastInsertRowid);
      if (edit_number) { number = existing.number; db.prepare('UPDATE quotes SET contact_id=?, date=?, expiry_date=?, memo=?, tax_mode=? WHERE id=?').run(ct.id,date,expiry_date || null,String(memo || ''),tax_mode,qid); db.prepare('DELETE FROM quote_lines WHERE quote_id=?').run(qid); }
      const ins = db.prepare("INSERT INTO quote_lines (quote_id, line_no, description, account_code, quantity, unit_amount, amount, tax_rate_id, tax_amount) VALUES (?,?,?,?,?,?,?,?,?)");
      lines.forEach((line, i) => {
        const qty = Number(line.quantity ?? 1), unit = Number(line.unit_amount ?? line.amount);
        if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(unit) || unit < 0) fail('Invalid quote quantity or unit price');
        const rate = line.tax_rate_id ? db.prepare('SELECT * FROM tax_rates WHERE id=? AND client_id=?').get(Number(line.tax_rate_id), c.id) : null;
        if (line.tax_rate_id && (!rate || !['sales','both','none'].includes(rate.kind))) fail('Invalid sales tax rate');
        const gross = Math.round(qty * unit * 100), percent = tax_mode === 'none' ? 0 : Number(rate?.rate || 0);
        const tax = tax_mode === 'inclusive' ? Math.round(gross * percent / (100 + percent)) : Math.round(gross * percent / 100);
        const net = tax_mode === 'inclusive' ? gross - tax : gross;
        ins.run(qid, i + 1, String(line.description || ""), line.account || line.account_code || null, qty, unit, net, rate?.id || null, tax);
      });
      const result = api.list_quotes(c.id).find((q) => q.number === number);
      db.exec('RELEASE SAVEPOINT save_quote');
      return result;
      } catch (error) { db.exec('ROLLBACK TO SAVEPOINT save_quote'); db.exec('RELEASE SAVEPOINT save_quote'); throw error; }
    },
    update_quote_status(clientRef, number, status) {
      const c = clientRow(db, clientRef);
      const q = db.prepare("SELECT * FROM quotes WHERE client_id=? AND lower(number)=lower(?)").get(c.id, String(number).trim());
      if (!q) fail("Quote not found");
      const allowed = ["draft","sent","accepted","declined","expired","invoiced"];
      if (!allowed.includes(status)) fail("Invalid quote status");
      db.prepare("UPDATE quotes SET status=? WHERE id=?").run(status, q.id);
      return api.list_quotes(c.id).find((x) => x.id === q.id);
    },
    list_purchase_orders(clientRef, { status } = {}) {
      const c = clientRow(db, clientRef);
      let rows = db.prepare("SELECT p.*, ct.name AS contact FROM purchase_orders p JOIN contacts ct ON ct.id = p.contact_id WHERE p.client_id=? ORDER BY p.date DESC, p.id DESC").all(c.id);
      if (status) rows = rows.filter((r) => r.status === status);
      return rows.map((p) => {
        const plines = db.prepare("SELECT * FROM purchase_order_lines WHERE po_id=? ORDER BY line_no").all(p.id);
        const total = plines.reduce((s, l) => s + l.amount, 0);
        return { ...p, currency: c.currency, total: fromCents(total), lines: plines.map((l) => ({ ...l, amount: fromCents(l.amount) })) };
      });
    },
    draft_purchase_order(clientRef, { contact, number, date, delivery_date, memo = "", lines }) {
      const c = clientRow(db, clientRef);
      checkDate(date || today()); date = date || today();
      if (delivery_date) checkDate(delivery_date);
      const ct = db.prepare("SELECT * FROM contacts WHERE client_id=? AND (id=? OR lower(name)=lower(?))").get(c.id, Number(contact) || -1, String(contact || "").trim());
      if (!ct) fail("Supplier not found. Add the contact first.");
      number = String(number || "").trim() || nextPrefixed(db, "purchase_orders", c.id, api.get_org_settings(c.id).po_prefix || "PO-");
      if (db.prepare("SELECT 1 FROM purchase_orders WHERE client_id=? AND lower(number)=lower(?)").get(c.id, number)) fail("PO number already used");
      if (!Array.isArray(lines) || !lines.length) fail("Add at least one line");
      const { lastInsertRowid } = db.prepare("INSERT INTO purchase_orders (client_id, number, contact_id, date, delivery_date, memo) VALUES (?,?,?,?,?,?)").run(c.id, number, ct.id, date, delivery_date || null, String(memo || ""));
      const pid = Number(lastInsertRowid);
      const ins = db.prepare("INSERT INTO purchase_order_lines (po_id, line_no, description, account_code, quantity, unit_amount, amount) VALUES (?,?,?,?,?,?,?)");
      lines.forEach((line, i) => {
        const qty = Number(line.quantity) || 1;
        const unit = Number(line.unit_amount ?? line.amount) || 0;
        const amt = toCents(line.amount != null ? line.amount : qty * unit);
        ins.run(pid, i + 1, String(line.description || ""), line.account || line.account_code || null, qty, unit, amt);
      });
      return api.list_purchase_orders(c.id).find((p) => p.number === number);
    },
    update_purchase_order_status(clientRef, number, status) {
      const c = clientRow(db, clientRef);
      const p = db.prepare("SELECT * FROM purchase_orders WHERE client_id=? AND lower(number)=lower(?)").get(c.id, String(number).trim());
      if (!p) fail("Purchase order not found");
      const allowed = ["draft","awaiting_approval","approved","billed","void"];
      if (!allowed.includes(status)) fail("Invalid purchase order status");
      db.prepare("UPDATE purchase_orders SET status=? WHERE id=?").run(status, p.id);
      return api.list_purchase_orders(c.id).find((x) => x.id === p.id);
    },
    list_credit_notes(clientRef, { kind } = {}) {
      const c = clientRow(db, clientRef);
      let rows = db.prepare("SELECT cn.*, ct.name AS contact FROM credit_notes cn JOIN contacts ct ON ct.id = cn.contact_id WHERE cn.client_id=? ORDER BY cn.date DESC, cn.id DESC").all(c.id);
      if (kind) rows = rows.filter((r) => r.kind === kind);
      return rows.map((cn) => {
        const clines = db.prepare("SELECT cl.line_no, cl.description, a.code AS account, cl.amount, cl.tax_rate_id, COALESCE(cl.tax_amount,0) AS tax_amount FROM credit_note_lines cl JOIN accounts a ON a.id = cl.account_id WHERE cl.credit_note_id=? ORDER BY cl.line_no").all(cn.id);
        const subtotal = clines.reduce((s, l) => s + l.amount, 0);
        const taxTotal = clines.reduce((s, l) => s + (Number(l.tax_amount) || 0), 0);
        const total = subtotal + taxTotal;
        const journal = cn.journal_entry_id ? db.prepare('SELECT entry_no FROM journal_entries WHERE id=?').get(cn.journal_entry_id)?.entry_no : null;
        const reversal = cn.void_entry_id ? db.prepare('SELECT entry_no FROM journal_entries WHERE id=?').get(cn.void_entry_id)?.entry_no : null;
        const allocations = db.prepare('SELECT a.id,a.allocation_date,a.removal_date,a.amount,d.number AS document FROM credit_allocations a JOIN documents d ON d.id=a.document_id WHERE a.credit_note_id=? ORDER BY a.id').all(cn.id).map(a => ({...a,amount:fromCents(a.amount)}));
        const allocated = allocations.filter(a => !a.removal_date).reduce((sum,a)=>sum + Math.round(a.amount*100),0);
        return { ...cn, journal_entry: journal, void_journal_entry: reversal, currency: c.currency, subtotal: fromCents(subtotal), tax_total: fromCents(taxTotal), total: fromCents(total), allocated:fromCents(allocated), available:cn.status === 'issued' ? fromCents(total-allocated) : 0, allocations, lines: clines.map((l) => ({ ...l, amount: fromCents(l.amount), tax_amount: fromCents(l.tax_amount || 0) })) };
      });
    },
    draft_credit_note(clientRef, { kind, contact, number, date, memo = "", tax_mode = "none", lines }) {
      const c = clientRow(db, clientRef);
      if (!["sales","purchase"].includes(kind)) fail("Credit note kind must be sales or purchase");
      checkDate(date || today()); date = date || today();
      const ct = db.prepare("SELECT * FROM contacts WHERE client_id=? AND (id=? OR lower(name)=lower(?))").get(c.id, Number(contact) || -1, String(contact || "").trim());
      if (!ct) fail("Contact not found");
      const prefix = kind === "sales" ? "CN-" : "PCN-";
      number = String(number || "").trim() || nextPrefixed(db, "credit_notes", c.id, prefix);
      if (db.prepare("SELECT 1 FROM credit_notes WHERE client_id=? AND kind=? AND lower(number)=lower(?)").get(c.id, kind, number)) fail("Credit note number already used");
      if (!Array.isArray(lines) || !lines.length) fail("Add at least one line");
      let taxMode = String(tax_mode || "none").toLowerCase();
      if (!["exclusive", "inclusive", "none"].includes(taxMode)) taxMode = "none";
      return ledger.transaction(() => {
        const { lastInsertRowid } = db.prepare("INSERT INTO credit_notes (client_id, kind, number, contact_id, date, memo, tax_mode) VALUES (?,?,?,?,?,?,?)").run(c.id, kind, number, ct.id, date, String(memo || ""), taxMode);
        const id = Number(lastInsertRowid);
        const ins = db.prepare("INSERT INTO credit_note_lines (credit_note_id, line_no, description, account_id, amount, tax_rate_id, tax_amount) VALUES (?,?,?,?,?,?,?)");
        lines.forEach((line, i) => {
          const acct = db.prepare("SELECT id, type, active FROM accounts WHERE client_id=? AND (code=? OR lower(name)=lower(?))").get(c.id, String(line.account || ""), String(line.account || ""));
          if (!acct) fail("Line " + (i + 1) + ": account not found");
          if (!acct.active) fail("Line " + (i + 1) + ": account is inactive");
          const rawCents = toCents(line.amount);
          const taxRateId = line.tax_rate_id ? Number(line.tax_rate_id) : null;
          const explicitTaxCents = (line.tax_amount != null && line.tax_amount !== "") ? toCents(line.tax_amount) : null;
          const effMode = (taxMode === "none" && taxRateId) ? "exclusive" : taxMode;
          const calc = computeLineTax(db, c.id, { amountCents: rawCents, taxRateId, taxMode: effMode, explicitTaxCents });
          ins.run(id, i + 1, String(line.description || ""), acct.id, calc.netCents, taxRateId, calc.taxCents);
        });
        return api.list_credit_notes(c.id, { kind }).find((x) => x.number === number);
      });
    },
    issue_credit_note(clientRef, number, kind) {
      const c = clientRow(db, clientRef);
      const cn = db.prepare("SELECT * FROM credit_notes WHERE client_id=? AND kind=? AND lower(number)=lower(?)").get(c.id, kind, String(number).trim());
      if (!cn) fail("Credit note not found");
      if (cn.status !== "draft") fail("Only draft credit notes can be issued");
      const clines = db.prepare("SELECT cl.*, a.code FROM credit_note_lines cl JOIN accounts a ON a.id = cl.account_id WHERE cl.credit_note_id=? ORDER BY line_no").all(cn.id);
      const settings = api.get_tax_settings(c.id);
      const taxAccount = settings.sales_tax_account || "2310";
      const taxTotal = settings.tax_basis === "none" ? 0 : clines.reduce((s, l) => s + (Number(l.tax_amount) || 0), 0);
      if (settings.tax_basis === "none") db.prepare("UPDATE credit_note_lines SET tax_amount=0 WHERE credit_note_id=?").run(cn.id);
      const netTotal = clines.reduce((s, l) => s + l.amount, 0);
      const grossTotal = netTotal + taxTotal;
      if (taxTotal > 0 && !db.prepare("SELECT id FROM accounts WHERE client_id=? AND code=?").get(c.id, taxAccount)) {
        db.prepare("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)").run(c.id, taxAccount, "Sales tax / GST control", "liability");
      }
      const contact = db.prepare("SELECT name FROM contacts WHERE id=?").get(cn.contact_id);
      const journalLines = kind === "sales"
        ? [
            { account: "1100", description: "Credit note " + cn.number, credit: fromCents(grossTotal) },
            ...clines.map((l) => ({ account: l.code, description: l.description, debit: fromCents(l.amount) })),
            ...(taxTotal > 0 ? [{ account: taxAccount, description: "Sales tax reversal " + cn.number, debit: fromCents(taxTotal) }] : []),
          ]
        : [
            ...clines.map((l) => ({ account: l.code, description: l.description, credit: fromCents(l.amount) })),
            ...(taxTotal > 0 ? [{ account: taxAccount, description: "Purchase tax reversal " + cn.number, credit: fromCents(taxTotal) }] : []),
            { account: "2000", description: "Credit note " + cn.number, debit: fromCents(grossTotal) },
          ];
      return ledger.transaction(() => {
        const draft = ledger.createDraft(c.id, { date: cn.date, memo: "Credit note " + cn.number + " · " + contact.name, reference: cn.number, lines: journalLines });
        const posted = ledger.postEntry(c.id, draft.entry_no);
        db.prepare("UPDATE credit_notes SET status='issued', journal_entry_id=? WHERE id=?").run(db.prepare("SELECT id FROM journal_entries WHERE client_id=? AND entry_no=?").get(c.id, posted.entry_no).id, cn.id);
        return api.list_credit_notes(c.id, { kind }).find((x) => x.number === cn.number);
      });
    },
    void_credit_note(clientRef, { number, kind, date, reason = '' } = {}) {
      const c = clientRow(db, clientRef);
      if (!['sales','purchase'].includes(kind)) fail('Invalid credit note kind');
      const cn = db.prepare('SELECT * FROM credit_notes WHERE client_id=? AND kind=? AND lower(number)=lower(?)').get(c.id,kind,String(number || '').trim());
      if (!cn) fail('Credit note not found');
      if (cn.status === 'void') fail('Credit note is already void');
      const voidDate = checkDate(date || today());
      if (voidDate < cn.date) fail('The void date cannot be before the credit note date');
      if (db.prepare('SELECT 1 FROM credit_allocations WHERE credit_note_id=? AND (removal_date IS NULL OR removal_date>?) LIMIT 1').get(cn.id,voidDate)) fail('Remove all allocations on or before the void date before voiding this credit note.');
      if (cn.status === 'issued') ledger.checkLockDate(c.id, voidDate, { action:'void credit note' });
      return ledger.transaction(() => {
        let reversalId = null;
        if (cn.status === 'issued') {
          const original = db.prepare('SELECT entry_no FROM journal_entries WHERE id=? AND client_id=? AND status=?').get(cn.journal_entry_id,c.id,'posted');
          if (!original) fail('The original posted journal could not be found');
          const reversed = ledger.reverseEntry(c.id,original.entry_no,{date:voidDate,memo:'Void credit note ' + cn.number});
          reversalId = db.prepare('SELECT id FROM journal_entries WHERE client_id=? AND entry_no=?').get(c.id,reversed.entry_no).id;
        }
        db.prepare("UPDATE credit_notes SET status='void', void_entry_id=?, void_date=?, void_reason=? WHERE id=?").run(reversalId,voidDate,String(reason || '').trim().slice(0,1000),cn.id);
        return api.list_credit_notes(c.id,{kind}).find(x => x.id === cn.id);
      });
    },
    list_bank_rules(clientRef) { const c = clientRow(db, clientRef); return db.prepare("SELECT * FROM bank_rules WHERE client_id=? ORDER BY name").all(c.id); },
    add_bank_rule(clientRef, rule = {}) {
      const c = clientRow(db, clientRef);
      const name = String(rule.name || "").trim();
      if (!name) fail("Rule name is required");
      if (!rule.account_code) fail("Account code is required");
      const { lastInsertRowid } = db.prepare("INSERT INTO bank_rules (client_id, name, match_field, match_type, match_value, direction, account_code, contact_name) VALUES (?,?,?,?,?,?,?,?)")
        .run(c.id, name, rule.match_field || "description", rule.match_type || "contains", String(rule.match_value || ""), rule.direction || "any", String(rule.account_code), String(rule.contact_name || ""));
      return db.prepare("SELECT * FROM bank_rules WHERE id=?").get(Number(lastInsertRowid));
    },
    delete_bank_rule(clientRef, id) { const c = clientRow(db, clientRef); db.prepare("DELETE FROM bank_rules WHERE id=? AND client_id=?").run(Number(id), c.id); return { deleted: true }; },
    list_fixed_assets(clientRef) { const c = clientRow(db, clientRef); return db.prepare("SELECT * FROM fixed_assets WHERE client_id=? ORDER BY name").all(c.id); },
    add_fixed_asset(clientRef, asset = {}) {
      const c = clientRow(db, clientRef);
      const name = String(asset.name || "").trim();
      if (!name) fail("Asset name is required");
      if (asset.purchase_date) checkDate(asset.purchase_date);
      const { lastInsertRowid } = db.prepare("INSERT INTO fixed_assets (client_id, name, asset_number, purchase_date, purchase_price, asset_account, depreciation_account, accumulated_account, method, useful_life_years, residual_value) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
        .run(c.id, name, String(asset.asset_number || ""), asset.purchase_date || null, Number(asset.purchase_price) || 0, asset.asset_account || "1500", asset.depreciation_account || "5600", asset.accumulated_account || "1510", asset.method || "straight_line", Number(asset.useful_life_years) || 5, Number(asset.residual_value) || 0);
      return db.prepare("SELECT * FROM fixed_assets WHERE id=?").get(Number(lastInsertRowid));
    },
    list_projects(clientRef, { status, assigned } = {}) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      let rows = db.prepare("SELECT p.*, ct.name AS contact FROM projects p LEFT JOIN contacts ct ON ct.id = p.contact_id WHERE p.client_id=? ORDER BY p.name").all(c.id);
      rows = rows.map((p) => api._enrichProject(p, c));
      if (status === "draft") rows = rows.filter((p) => p.tab_status === "draft");
      else if (status === "in_progress") rows = rows.filter((p) => p.tab_status === "in_progress");
      else if (status === "closed") rows = rows.filter((p) => p.tab_status === "closed");
      if (assigned === "me") rows = rows.filter((p) => Number(p.assigned_to_me) === 1);
      const counts = { draft: 0, in_progress: 0, closed: 0 };
      for (const p of db.prepare("SELECT status FROM projects WHERE client_id=?").all(c.id)) counts[api._projectTabStatus(p.status)]++;
      return { client: c.name, currency: c.currency, counts, projects: rows };
    },
    get_project(clientRef, id) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const p = db.prepare("SELECT p.*, ct.name AS contact FROM projects p LEFT JOIN contacts ct ON ct.id = p.contact_id WHERE p.id=? AND p.client_id=?").get(Number(id), c.id);
      if (!p) fail("Project not found");
      const enriched = api._enrichProject(p, c);
      const tasks = db.prepare("SELECT * FROM project_tasks WHERE project_id=? ORDER BY sort_order, id").all(p.id).map((t) => {
        const logged = db.prepare("SELECT COALESCE(SUM(hours),0) AS h FROM time_entries WHERE project_id=? AND task_id=?").get(p.id, t.id).h;
        let amount = 0;
        if (t.charge_type === "hourly") amount = logged * (Number(t.rate) || 0);
        else if (t.charge_type === "fixed") amount = Number(t.fixed_amount) || 0;
        const estH = (Number(t.estimated_minutes) || 0) / 60;
        const pct = estH > 0 ? Math.min(100, Math.round((logged / estH) * 10000) / 100) : (logged > 0 ? 100 : 0);
        return { ...t, estimated_hours: estH, logged_hours: logged, logged_label: api._fmtHours(logged), estimated_label: api._fmtHours(estH), amount: Math.round(amount * 100) / 100, progress_pct: pct };
      });
      const expenses = db.prepare("SELECT * FROM project_expenses WHERE project_id=? ORDER BY kind, id").all(p.id);
      const time = db.prepare("SELECT t.*, tk.name AS task_name FROM time_entries t LEFT JOIN project_tasks tk ON tk.id=t.task_id WHERE t.project_id=? ORDER BY t.date DESC, t.id DESC").all(p.id);
      const staff = db.prepare("SELECT * FROM project_staff WHERE project_id=? ORDER BY staff_name").all(p.id);
      const quotes = api._projectQuotes(p.id);
      const invoices = api._projectInvoiced(p.id).documents;
      let days_to_go = null;
      if (p.deadline) {
        const todayD = new Date(); todayD.setHours(0,0,0,0);
        const dl = new Date(p.deadline + "T00:00:00");
        days_to_go = Math.round((dl - todayD) / 86400000);
      }
      const spent = api._projectSpent(p.id);
      const invTotal = enriched.invoiced;
      const profit = Math.round((invTotal - spent.cost_to_you) * 100) / 100;
      const margin = invTotal > 0 ? Math.round((profit / invTotal) * 10000) / 100 : null;
      return {
        ...enriched, days_to_go, tasks,
        expenses: expenses.filter((e) => e.kind === "expense"),
        estimated_expenses: expenses.filter((e) => e.kind === "estimated"),
        time_entries: time, staff, quotes, invoices,
        profitability: {
          profit, profit_margin: margin, invoiced: invTotal, cost_to_you: spent.cost_to_you,
          estimate: enriched.estimate_amount,
          remaining: enriched.estimate_amount != null ? Math.round((enriched.estimate_amount - spent.spent) * 100) / 100 : null,
          value_of_time_tasks_expenses: spent.spent, uninvoiced: spent.uninvoiced,
          time_recorded: api._fmtHoursColon(spent.hours_logged),
          largest_costs: tasks.slice().sort((a, b) => b.amount - a.amount).slice(0, 5).map((t) => ({ name: t.name, cost: 0, price: t.amount })),
        },
      };
    },
    add_project(clientRef, { name, contact, deadline, estimate_hours, estimate_amount, estimate_from_tasks, status, visibility } = {}) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      name = String(name || "").trim();
      if (!name) fail("Project name is required");
      if (!contact) fail("Contact is required");
      if (deadline) checkDate(deadline);
      const ct = db.prepare("SELECT id FROM contacts WHERE client_id=? AND (id=? OR lower(name)=lower(?))").get(c.id, Number(contact) || -1, String(contact).trim());
      if (!ct) fail("Contact not found");
      let st = String(status || "in_progress");
      if (st === "closed") st = "completed";
      if (!["draft", "in_progress", "completed", "cancelled"].includes(st)) fail("Invalid project status");
      const vis = String(visibility || "public") === "private" ? "private" : "public";
      const fromTasks = estimate_from_tasks ? 1 : 0;
      const estAmt = estimate_amount != null && estimate_amount !== "" ? Number(estimate_amount) : null;
      const { lastInsertRowid } = db.prepare("INSERT INTO projects (client_id, name, contact_id, status, deadline, estimate_hours, estimate_amount, estimate_from_tasks, visibility) VALUES (?,?,?,?,?,?,?,?,?)")
        .run(c.id, name, ct.id, st, deadline || null, estimate_hours != null ? Number(estimate_hours) : null, estAmt, fromTasks, vis);
      return api.get_project(c.id, Number(lastInsertRowid));
    },
    update_project(clientRef, id, fields = {}) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const p = db.prepare("SELECT * FROM projects WHERE id=? AND client_id=?").get(Number(id), c.id);
      if (!p) fail("Project not found");
      let name = fields.name != null ? String(fields.name).trim() : p.name;
      if (!name) fail("Project name is required");
      let contactId = p.contact_id;
      if (fields.contact != null) {
        const ct = db.prepare("SELECT id FROM contacts WHERE client_id=? AND (id=? OR lower(name)=lower(?))").get(c.id, Number(fields.contact) || -1, String(fields.contact).trim());
        if (!ct) fail("Contact not found");
        contactId = ct.id;
      }
      let deadline = fields.deadline !== undefined ? (fields.deadline || null) : p.deadline;
      if (deadline) checkDate(deadline);
      let status = fields.status != null ? String(fields.status) : p.status;
      if (status === "closed") status = "completed";
      if (!["draft", "in_progress", "completed", "cancelled"].includes(status)) fail("Invalid project status");
      const vis = fields.visibility != null ? (String(fields.visibility) === "private" ? "private" : "public") : (p.visibility || "public");
      const fromTasks = fields.estimate_from_tasks != null ? (fields.estimate_from_tasks ? 1 : 0) : (p.estimate_from_tasks || 0);
      const estAmt = fields.estimate_amount !== undefined ? (fields.estimate_amount != null && fields.estimate_amount !== "" ? Number(fields.estimate_amount) : null) : p.estimate_amount;
      db.prepare("UPDATE projects SET name=?, contact_id=?, status=?, deadline=?, estimate_amount=?, estimate_from_tasks=?, visibility=? WHERE id=?")
        .run(name, contactId, status, deadline, estAmt, fromTasks, vis, p.id);
      return api.get_project(c.id, p.id);
    },
    update_project_status(clientRef, id, status) { return api.update_project(clientRef, id, { status }); },
    duplicate_project(clientRef, id) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const src = api.get_project(c.id, id);
      let name = src.name + " (copy)";
      let n = 2;
      while (db.prepare("SELECT 1 FROM projects WHERE client_id=? AND lower(name)=lower(?)").get(c.id, name)) name = src.name + " (copy " + (n++) + ")";
      const created = api.add_project(c.id, {
        name, contact: src.contact_id, deadline: src.deadline, estimate_amount: src.estimate_amount,
        estimate_from_tasks: !!src.estimate_from_tasks,
        status: (src.status === "completed" || src.status === "cancelled") ? "draft" : src.status,
        visibility: src.visibility,
      });
      for (const t of src.tasks || []) api.add_project_task(c.id, { project_id: created.id, name: t.name, charge_type: t.charge_type, rate: t.rate, estimated_hours: t.estimated_hours, fixed_amount: t.fixed_amount });
      for (const e of src.estimated_expenses || []) api.add_project_expense(c.id, { project_id: created.id, kind: "estimated", name: e.name, quantity: e.quantity, cost_unit: e.cost_unit, charge_type: e.charge_type, markup_pct: e.markup_pct, charge_amount: e.charge_amount });
      return api.get_project(c.id, created.id);
    },
    delete_project(clientRef, id) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const p = db.prepare("SELECT * FROM projects WHERE id=? AND client_id=?").get(Number(id), c.id);
      if (!p) fail("Project not found");
      const links = db.prepare("SELECT COUNT(*) AS n FROM project_documents WHERE project_id=? AND kind='invoice'").get(p.id).n;
      if (links > 0) fail("This project has linked invoices and cannot be deleted. Close it instead.");
      db.prepare("DELETE FROM projects WHERE id=?").run(p.id);
      return { ok: true, deleted_id: p.id };
    },
    list_time_entries(clientRef, { project_id, from, to, staff_name } = {}) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      let sql = "SELECT t.*, p.name AS project, p.id AS project_id, tk.name AS task_name FROM time_entries t JOIN projects p ON p.id = t.project_id LEFT JOIN project_tasks tk ON tk.id = t.task_id WHERE p.client_id=?";
      const args = [c.id];
      if (project_id) { sql += " AND t.project_id=?"; args.push(Number(project_id)); }
      if (from) { sql += " AND t.date >= ?"; args.push(from); }
      if (to) { sql += " AND t.date <= ?"; args.push(to); }
      if (staff_name) { sql += " AND t.staff_name = ?"; args.push(String(staff_name)); }
      sql += " ORDER BY t.date DESC, t.id DESC";
      return db.prepare(sql).all(...args);
    },
    add_time_entry(clientRef, { project_id, task_id, staff_name = "", date, hours, description = "", billable = true, start_time, end_time } = {}) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const p = db.prepare("SELECT * FROM projects WHERE id=? AND client_id=?").get(Number(project_id), c.id);
      if (!p) fail("Project not found");
      checkDate(date || today()); date = date || today();
      let h = Number(hours);
      if (!(h > 0) && start_time && end_time) {
        const [sh, sm] = String(start_time).split(":").map(Number);
        const [eh, em] = String(end_time).split(":").map(Number);
        h = ((eh * 60 + em) - (sh * 60 + sm)) / 60;
      }
      if (!(h > 0)) fail("Hours must be greater than zero");
      let tid = task_id ? Number(task_id) : null;
      let chargeRate = null;
      if (tid) {
        const tk = db.prepare("SELECT * FROM project_tasks WHERE id=? AND project_id=?").get(tid, p.id);
        if (!tk) fail("Task not found");
        chargeRate = tk.charge_type === "hourly" ? Number(tk.rate) || 0 : 0;
        if (tk.charge_type === "non_chargeable") billable = false;
      }
      const staff = String(staff_name || "");
      const costRow = db.prepare("SELECT hourly_cost FROM staff_cost_rates WHERE client_id=? AND staff_name=?").get(c.id, staff);
      const costRate = costRow ? Number(costRow.hourly_cost) || 0 : 0;
      const { lastInsertRowid } = db.prepare("INSERT INTO time_entries (project_id, task_id, staff_name, date, hours, description, billable, start_time, end_time, cost_rate, charge_rate) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
        .run(p.id, tid, staff, date, h, String(description || ""), billable ? 1 : 0, start_time || null, end_time || null, costRate, chargeRate);
      return db.prepare("SELECT * FROM time_entries WHERE id=?").get(Number(lastInsertRowid));
    },
    update_time_entry(clientRef, id, fields = {}) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const t = db.prepare("SELECT t.*, p.client_id FROM time_entries t JOIN projects p ON p.id=t.project_id WHERE t.id=? AND p.client_id=?").get(Number(id), c.id);
      if (!t) fail("Time entry not found");
      const date = fields.date !== undefined ? fields.date : t.date;
      if (date) checkDate(date);
      let hours = fields.hours !== undefined ? Number(fields.hours) : t.hours;
      if (fields.start_time && fields.end_time) {
        const [sh, sm] = String(fields.start_time).split(":").map(Number);
        const [eh, em] = String(fields.end_time).split(":").map(Number);
        hours = ((eh * 60 + em) - (sh * 60 + sm)) / 60;
      }
      if (!(hours > 0)) fail("Hours must be greater than zero");
      db.prepare("UPDATE time_entries SET task_id=?, staff_name=?, date=?, hours=?, description=?, billable=?, start_time=?, end_time=? WHERE id=?")
        .run(fields.task_id !== undefined ? (fields.task_id ? Number(fields.task_id) : null) : t.task_id,
          fields.staff_name !== undefined ? String(fields.staff_name || "") : t.staff_name,
          date, hours,
          fields.description !== undefined ? String(fields.description || "") : t.description,
          fields.billable !== undefined ? (fields.billable ? 1 : 0) : t.billable,
          fields.start_time !== undefined ? fields.start_time : t.start_time,
          fields.end_time !== undefined ? fields.end_time : t.end_time, t.id);
      return db.prepare("SELECT * FROM time_entries WHERE id=?").get(t.id);
    },
    delete_time_entry(clientRef, id) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const t = db.prepare("SELECT t.id FROM time_entries t JOIN projects p ON p.id=t.project_id WHERE t.id=? AND p.client_id=?").get(Number(id), c.id);
      if (!t) fail("Time entry not found");
      db.prepare("DELETE FROM time_entries WHERE id=?").run(t.id);
      return { ok: true };
    },
    mark_time_invoiced(clientRef, { project_id, task_id, time_entry_ids, document_id } = {}) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const p = db.prepare("SELECT * FROM projects WHERE id=? AND client_id=?").get(Number(project_id), c.id);
      if (!p) fail("Project not found");
      if (Array.isArray(time_entry_ids) && time_entry_ids.length) {
        for (const id of time_entry_ids) db.prepare("UPDATE time_entries SET invoiced_document_id=? WHERE id=? AND project_id=?").run(document_id || -1, Number(id), p.id);
      } else if (task_id) {
        db.prepare("UPDATE time_entries SET invoiced_document_id=? WHERE project_id=? AND task_id=?").run(document_id || -1, p.id, Number(task_id));
      }
      return { ok: true };
    },
    staff_time_overview(clientRef, { from, to } = {}) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const rows = db.prepare("SELECT t.staff_name, SUM(t.hours) AS hours, SUM(CASE WHEN t.billable=1 THEN t.hours ELSE 0 END) AS billable_hours, COUNT(DISTINCT t.project_id) AS project_count FROM time_entries t JOIN projects p ON p.id = t.project_id WHERE p.client_id=? AND (? IS NULL OR t.date >= ?) AND (? IS NULL OR t.date <= ?) GROUP BY t.staff_name ORDER BY hours DESC").all(c.id, from || null, from || null, to || null, to || null);
      const staff = rows.map((r) => {
        const total = Number(r.hours) || 0;
        const billable = Number(r.billable_hours) || 0;
        return { staff_name: r.staff_name || "(unassigned)", hours: total, billable_hours: billable, non_chargeable_hours: Math.round((total - billable) * 100) / 100, chargeable_pct: total > 0 ? Math.round((billable / total) * 10000) / 100 : 0, project_count: r.project_count };
      });
      const totals = staff.reduce((s, r) => ({ hours: s.hours + r.hours, billable_hours: s.billable_hours + r.billable_hours, non_chargeable_hours: s.non_chargeable_hours + r.non_chargeable_hours }), { hours: 0, billable_hours: 0, non_chargeable_hours: 0 });
      totals.chargeable_pct = totals.hours > 0 ? Math.round((totals.billable_hours / totals.hours) * 10000) / 100 : 0;
      return { client: c.name, from: from || null, to: to || null, totals, staff };
    },
    add_project_task(clientRef, { project_id, name, charge_type = "hourly", rate = 0, estimated_hours = 0, fixed_amount = 0 } = {}) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const p = db.prepare("SELECT * FROM projects WHERE id=? AND client_id=?").get(Number(project_id), c.id);
      if (!p) fail("Project not found");
      name = String(name || "").trim();
      if (!name) fail("Task name is required");
      let ct = String(charge_type || "hourly");
      if (!["hourly", "fixed", "non_chargeable"].includes(ct)) ct = "hourly";
      const mins = Math.round((Number(estimated_hours) || 0) * 60);
      const { lastInsertRowid } = db.prepare("INSERT INTO project_tasks (project_id, name, charge_type, rate, estimated_minutes, fixed_amount) VALUES (?,?,?,?,?,?)").run(p.id, name, ct, Number(rate) || 0, mins, Number(fixed_amount) || 0);
      return db.prepare("SELECT * FROM project_tasks WHERE id=?").get(Number(lastInsertRowid));
    },
    update_project_task(clientRef, id, fields = {}) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const t = db.prepare("SELECT tk.*, p.client_id FROM project_tasks tk JOIN projects p ON p.id=tk.project_id WHERE tk.id=? AND p.client_id=?").get(Number(id), c.id);
      if (!t) fail("Task not found");
      const name = fields.name != null ? String(fields.name).trim() : t.name;
      if (!name) fail("Task name is required");
      let ct = fields.charge_type != null ? String(fields.charge_type) : t.charge_type;
      if (!["hourly", "fixed", "non_chargeable"].includes(ct)) ct = t.charge_type;
      db.prepare("UPDATE project_tasks SET name=?, charge_type=?, rate=?, estimated_minutes=?, fixed_amount=? WHERE id=?")
        .run(name, ct, fields.rate != null ? Number(fields.rate) : t.rate, fields.estimated_hours != null ? Math.round(Number(fields.estimated_hours) * 60) : t.estimated_minutes, fields.fixed_amount != null ? Number(fields.fixed_amount) : t.fixed_amount, t.id);
      return db.prepare("SELECT * FROM project_tasks WHERE id=?").get(t.id);
    },
    delete_project_task(clientRef, id) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const t = db.prepare("SELECT tk.*, p.client_id FROM project_tasks tk JOIN projects p ON p.id=tk.project_id WHERE tk.id=? AND p.client_id=?").get(Number(id), c.id);
      if (!t) fail("Task not found");
      db.prepare("UPDATE time_entries SET task_id=NULL WHERE task_id=?").run(t.id);
      db.prepare("DELETE FROM project_tasks WHERE id=?").run(t.id);
      return { ok: true };
    },
    add_project_expense(clientRef, { project_id, name, kind = "expense", date, quantity = 1, cost_unit = 0, charge_type = "pass", markup_pct = 0, charge_amount, bill_line_id } = {}) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const p = db.prepare("SELECT * FROM projects WHERE id=? AND client_id=?").get(Number(project_id), c.id);
      if (!p) fail("Project not found");
      name = String(name || "").trim() || "Expense";
      const k = kind === "estimated" ? "estimated" : "expense";
      if (date) checkDate(date);
      const qty = Number(quantity) || 1;
      const unit = Number(cost_unit) || 0;
      const costTotal = Math.round(qty * unit * 100) / 100;
      let ct = String(charge_type || "pass");
      if (!["markup", "pass", "custom", "non_chargeable"].includes(ct)) ct = "pass";
      let charge = 0;
      if (ct === "pass") charge = costTotal;
      else if (ct === "markup") charge = Math.round(costTotal * (1 + (Number(markup_pct) || 0) / 100) * 100) / 100;
      else if (ct === "custom") charge = Number(charge_amount) || 0;
      const { lastInsertRowid } = db.prepare("INSERT INTO project_expenses (project_id, name, kind, date, quantity, cost_unit, cost_total, charge_type, markup_pct, charge_amount, bill_line_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
        .run(p.id, name, k, date || null, qty, unit, costTotal, ct, Number(markup_pct) || 0, charge, bill_line_id || null);
      return db.prepare("SELECT * FROM project_expenses WHERE id=?").get(Number(lastInsertRowid));
    },
    update_project_expense(clientRef, id, fields = {}) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const e = db.prepare("SELECT e.*, p.client_id FROM project_expenses e JOIN projects p ON p.id=e.project_id WHERE e.id=? AND p.client_id=?").get(Number(id), c.id);
      if (!e) fail("Expense not found");
      const merged = { ...e, ...fields };
      db.prepare("DELETE FROM project_expenses WHERE id=?").run(e.id);
      return api.add_project_expense(c.id, { project_id: e.project_id, name: merged.name, kind: e.kind, date: merged.date, quantity: merged.quantity, cost_unit: merged.cost_unit, charge_type: merged.charge_type, markup_pct: merged.markup_pct, charge_amount: merged.charge_amount });
    },
    delete_project_expense(clientRef, id) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const e = db.prepare("SELECT e.id FROM project_expenses e JOIN projects p ON p.id=e.project_id WHERE e.id=? AND p.client_id=?").get(Number(id), c.id);
      if (!e) fail("Expense not found");
      db.prepare("DELETE FROM project_expenses WHERE id=?").run(e.id);
      return { ok: true };
    },
    assign_project_staff(clientRef, { project_id, staff_names = [] } = {}) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const p = db.prepare("SELECT * FROM projects WHERE id=? AND client_id=?").get(Number(project_id), c.id);
      if (!p) fail("Project not found");
      db.prepare("DELETE FROM project_staff WHERE project_id=?").run(p.id);
      const ins = db.prepare("INSERT OR IGNORE INTO project_staff (project_id, staff_name) VALUES (?,?)");
      for (const n of staff_names) { const name = String(n || "").trim(); if (name) ins.run(p.id, name); }
      return db.prepare("SELECT * FROM project_staff WHERE project_id=? ORDER BY staff_name").all(p.id);
    },
    list_staff_cost_rates(clientRef) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const fromTime = db.prepare("SELECT DISTINCT t.staff_name FROM time_entries t JOIN projects p ON p.id=t.project_id WHERE p.client_id=? AND t.staff_name != ''").all(c.id).map((r) => r.staff_name);
      const fromAssign = db.prepare("SELECT DISTINCT s.staff_name FROM project_staff s JOIN projects p ON p.id=s.project_id WHERE p.client_id=?").all(c.id).map((r) => r.staff_name);
      const rates = db.prepare("SELECT * FROM staff_cost_rates WHERE client_id=?").all(c.id);
      const map = Object.fromEntries(rates.map((r) => [r.staff_name, r]));
      const names = [...new Set([...fromTime, ...fromAssign, ...rates.map((r) => r.staff_name)])].filter(Boolean).sort();
      return names.map((n) => ({ staff_name: n, hourly_cost: map[n] ? Number(map[n].hourly_cost) : 0, id: map[n] ? map[n].id : null }));
    },
    update_staff_cost_rate(clientRef, { staff_name, hourly_cost } = {}) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      staff_name = String(staff_name || "").trim();
      if (!staff_name) fail("Staff name is required");
      db.prepare("INSERT INTO staff_cost_rates (client_id, staff_name, hourly_cost) VALUES (?,?,?) ON CONFLICT(client_id, staff_name) DO UPDATE SET hourly_cost=excluded.hourly_cost").run(c.id, staff_name, Number(hourly_cost) || 0);
      return api.list_staff_cost_rates(c.id).find((r) => r.staff_name === staff_name);
    },
    invoice_project(clientRef, { project_id, mode = "tasks", amount, percent, memo } = {}) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const proj = api.get_project(c.id, project_id);
      if (!proj.contact_id) fail("Project needs a contact to invoice");
      const date = today();
      const lines = [];
      const timeIds = [];
      const expIds = [];
      if (mode === "deposit" || mode === "project_amount") {
        let amt = Number(amount) || 0;
        if (mode === "project_amount" && percent != null) amt = Math.round((Number(proj.estimate_amount) || 0) * (Number(percent) / 100) * 100) / 100;
        if (!(amt > 0)) fail("Amount must be greater than zero");
        lines.push({ description: (mode === "deposit" ? "Deposit — " : "Project amount — ") + proj.name, account: "4000", amount: amt });
      } else if (mode === "tasks") {
        for (const t of proj.time_entries || []) {
          if (t.invoiced_document_id) continue;
          const task = (proj.tasks || []).find((x) => x.id === t.task_id);
          if (task && task.charge_type === "non_chargeable") continue;
          if (task && task.charge_type === "fixed") continue;
          const rate = t.charge_rate != null ? Number(t.charge_rate) : (task && task.charge_type === "hourly" ? Number(task.rate) : 0);
          const lineAmt = Math.round(Number(t.hours) * rate * 100) / 100;
          if (lineAmt > 0) { lines.push({ description: (task ? task.name + ": " : "") + (t.description || "Time") + " (" + api._fmtHours(t.hours) + ")", account: "4000", amount: lineAmt }); timeIds.push(t.id); }
        }
        for (const task of proj.tasks || []) {
          if (task.charge_type !== "fixed") continue;
          const entries = (proj.time_entries || []).filter((t) => t.task_id === task.id);
          const allInv = entries.length > 0 && entries.every((t) => t.invoiced_document_id);
          if (allInv) continue;
          if (Number(task.fixed_amount) > 0) {
            lines.push({ description: task.name + " (fixed)", account: "4000", amount: Number(task.fixed_amount) });
            for (const e of entries) if (!e.invoiced_document_id) timeIds.push(e.id);
          }
        }
        for (const e of proj.expenses || []) {
          if (e.invoiced_document_id || e.charge_type === "non_chargeable") continue;
          if (Number(e.charge_amount) > 0) { lines.push({ description: e.name || "Expense", account: "4000", amount: Number(e.charge_amount) }); expIds.push(e.id); }
        }
        if (!lines.length) fail("Nothing to invoice on this project");
      } else if (mode === "quote") {
        fail("Use Quote on the project, then invoice from Quotes & invoices, or choose Tasks & expenses / Project amount.");
      } else fail("Unknown invoice mode");
      const draft = ledger.trade.createDraft(c.id, "invoice", { contact: proj.contact_id, date, due_date: null, memo: memo || ("Project: " + proj.name), lines });
      db.prepare("INSERT INTO project_documents (project_id, kind, document_id, number) VALUES (?,?,?,?)").run(proj.id, "invoice", null, draft.number);
      const doc = db.prepare("SELECT id FROM documents WHERE client_id=? AND kind='invoice' AND number=?").get(c.id, draft.number);
      if (doc) {
        db.prepare("UPDATE project_documents SET document_id=? WHERE project_id=? AND number=? AND kind='invoice'").run(doc.id, proj.id, draft.number);
        for (const tid of timeIds) db.prepare("UPDATE time_entries SET invoiced_document_id=? WHERE id=?").run(doc.id, tid);
        for (const eid of expIds) db.prepare("UPDATE project_expenses SET invoiced_document_id=? WHERE id=?").run(doc.id, eid);
      }
      return { invoice: draft, project_id: proj.id, mode, note: "Draft invoice created. Nothing posted to the books." };
    },
    quote_project(clientRef, { project_id, memo } = {}) {
      api._ensureProjectsTables();
      const c = clientRow(db, clientRef);
      const proj = api.get_project(c.id, project_id);
      if (!proj.contact_id) fail("Project needs a contact for a quote");
      const lines = [];
      for (const t of proj.tasks || []) {
        if (t.charge_type === "non_chargeable") continue;
        let amt = t.charge_type === "hourly" ? (Number(t.estimated_hours) || 0) * (Number(t.rate) || 0) : Number(t.fixed_amount) || 0;
        if (amt > 0) lines.push({ description: t.name, account: "4000", quantity: 1, unit_amount: amt, amount: amt });
      }
      for (const e of proj.estimated_expenses || []) {
        if (e.charge_type === "non_chargeable") continue;
        if (Number(e.charge_amount) > 0) lines.push({ description: e.name || "Estimated expense", account: "4000", quantity: 1, unit_amount: Number(e.charge_amount), amount: Number(e.charge_amount) });
      }
      if (!lines.length) fail("Add tasks or estimated expenses before creating a quote");
      const q = api.draft_quote(c.id, { contact: proj.contact_id, date: today(), memo: memo || ("Project: " + proj.name), lines });
      const qrow = db.prepare("SELECT id FROM quotes WHERE client_id=? AND number=?").get(c.id, q.number);
      if (qrow) db.prepare("INSERT INTO project_documents (project_id, kind, quote_id, number) VALUES (?,?,?,?)").run(proj.id, "quote", qrow.id, q.number);
      return { quote: q, project_id: proj.id, note: "Draft quote created and linked to the project." };
    },
    list_expenses(clientRef, { status } = {}) {
      const c = clientRow(db, clientRef);
      let rows = db.prepare("SELECT * FROM expenses WHERE client_id=? ORDER BY date DESC, id DESC").all(c.id);
      if (status) rows = rows.filter((r) => r.status === status);
      return rows;
    },
    add_expense(clientRef, exp = {}) {
      const c = clientRow(db, clientRef);
      checkDate(exp.date || today());
      const amount = Number(exp.amount);
      if (!(amount > 0)) fail("Expense amount must be greater than zero");
      const { lastInsertRowid } = db.prepare("INSERT INTO expenses (client_id, date, description, amount, account_code, contact_name, status) VALUES (?,?,?,?,?,?,?)").run(c.id, exp.date || today(), String(exp.description || ""), amount, exp.account_code || null, String(exp.contact_name || ""), exp.status || "to_review");
      return db.prepare("SELECT * FROM expenses WHERE id=?").get(Number(lastInsertRowid));
    },
    update_expense_status(clientRef, id, status) {
      const c = clientRow(db, clientRef);
      if (!["to_review","approved","reimbursed","void"].includes(status)) fail("Invalid expense status");
      const row = db.prepare("SELECT * FROM expenses WHERE id=? AND client_id=?").get(Number(id), c.id);
      if (!row) fail("Expense not found");
      db.prepare("UPDATE expenses SET status=? WHERE id=?").run(status, row.id);
      return db.prepare("SELECT * FROM expenses WHERE id=?").get(row.id);
    },
    list_repeating(clientRef, { kind } = {}) {
      const c = clientRow(db, clientRef);
      let rows = db.prepare("SELECT * FROM repeating_schedules WHERE client_id=? ORDER BY next_date, id").all(c.id);
      if (kind) rows = rows.filter((r) => r.kind === kind);
      return rows.map((r) => ({ ...r, payload: JSON.parse(r.payload) }));
    },
    add_repeating(clientRef, sched = {}) {
      const c = clientRow(db, clientRef);
      if (!["invoice","bill","journal"].includes(sched.kind)) fail("Repeating kind must be invoice, bill or journal");
      checkDate(sched.next_date);
      if (sched.end_date) checkDate(sched.end_date);
      const name = String(sched.name || "").trim() || ("Repeating " + sched.kind);
      const { lastInsertRowid } = db.prepare("INSERT INTO repeating_schedules (client_id, kind, name, every_n, unit, next_date, end_date, payload) VALUES (?,?,?,?,?,?,?,?)").run(c.id, sched.kind, name, Number(sched.every_n) || 1, sched.unit || "month", sched.next_date, sched.end_date || null, JSON.stringify(sched.payload || {}));
      return api.list_repeating(c.id).find((r) => r.id === Number(lastInsertRowid));
    },
    delete_repeating(clientRef, id) { const c = clientRow(db, clientRef); db.prepare("DELETE FROM repeating_schedules WHERE id=? AND client_id=?").run(Number(id), c.id); return { deleted: true }; },
    generate_repeating(clientRef, { as_of, limit = 50 } = {}) {
      const c = clientRow(db, clientRef);
      const asOf = as_of ? checkDate(as_of) : today();
      const rows = db.prepare("SELECT * FROM repeating_schedules WHERE client_id=? AND (end_date IS NULL OR end_date >= next_date) ORDER BY next_date, id").all(c.id);
      const created = [];
      return ledger.transaction(() => {
        for (const r of rows) {
          if (created.length >= Number(limit)) break;
          if (r.next_date > asOf) continue;
          let next = r.next_date;
          const payload = JSON.parse(r.payload || "{}");
          // generate one occurrence at next_date (may loop if far behind, up to limit)
          while (next <= asOf && created.length < Number(limit)) {
            if (r.end_date && next > r.end_date) break;
            if (r.kind === "journal") {
              const draft = ledger.createDraft(c.id, {
                date: next,
                memo: payload.memo || r.name,
                reference: payload.reference || r.name,
                lines: payload.lines || [],
                source_type: "manual",
              });
              if (payload.auto_post) ledger.postEntry(c.id, draft.entry_no);
              created.push({ kind: "journal", entry_no: draft.entry_no, date: next, schedule_id: r.id });
            } else if (r.kind === "invoice" || r.kind === "bill") {
              // Best-effort: draft only via trade-like payload shape
              created.push({ kind: r.kind, date: next, schedule_id: r.id, note: "Repeating invoice/bill generation stores the schedule; open Sales/Purchases to issue drafts from payload.", payload });
            }
            // bump next_date
            const d = new Date(next + "T00:00:00Z");
            const n = Number(r.every_n || 1);
            if (r.unit === "week") d.setUTCDate(d.getUTCDate() + 7 * n);
            else if (r.unit === "year") d.setUTCFullYear(d.getUTCFullYear() + n);
            else d.setUTCMonth(d.getUTCMonth() + n); // month default
            next = d.toISOString().slice(0, 10);
            db.prepare("UPDATE repeating_schedules SET next_date=? WHERE id=?").run(next, r.id);
            if (!payload.auto_post && r.kind === "journal") break; // one draft at a time unless auto
            if (r.kind !== "journal") break;
          }
        }
        return { as_of: asOf, created: created.length, items: created };
      });
    },

    get_homepage_widgets(clientRef, user_key = "default") {
      const c = clientRow(db, clientRef);
      const defaults = [["bank","Bank account",1,10],["invoices_owed","Invoices owed to you",1,20],["bills_to_pay","Bills to pay",1,30],["tasks","Tasks",1,40],["recent_payments","Recent invoice payments",1,50],["cash_in_out","Cash in and out",1,60],["profit_loss","Net profit or loss",1,70],["expenses_review","Expenses to review",1,80]];
      const existing = db.prepare("SELECT * FROM homepage_widgets WHERE client_id=? AND user_key=?").all(c.id, user_key);
      if (!existing.length) {
        const ins = db.prepare("INSERT INTO homepage_widgets (client_id, user_key, widget_id, visible, sort_order) VALUES (?,?,?,?,?)");
        for (const [id,,vis,ord] of defaults) ins.run(c.id, user_key, id, vis, ord);
      }
      const rows = db.prepare("SELECT * FROM homepage_widgets WHERE client_id=? AND user_key=? ORDER BY sort_order").all(c.id, user_key);
      const labels = Object.fromEntries(defaults.map(([id, label]) => [id, label]));
      return rows.map((r) => ({ ...r, label: labels[r.widget_id] || r.widget_id, visible: !!r.visible }));
    },
    set_homepage_widgets(clientRef, widgets = [], user_key = "default") {
      const c = clientRow(db, clientRef);
      const ups = db.prepare("INSERT INTO homepage_widgets (client_id, user_key, widget_id, visible, sort_order) VALUES (?,?,?,?,?) ON CONFLICT(client_id, user_key, widget_id) DO UPDATE SET visible=excluded.visible, sort_order=excluded.sort_order");
      widgets.forEach((w, i) => ups.run(c.id, user_key, w.widget_id, w.visible ? 1 : 0, w.sort_order != null ? w.sort_order : (i + 1) * 10));
      return api.get_homepage_widgets(c.id, user_key);
    },
    list_currencies(clientRef) {
      const c = clientRow(db, clientRef);
      const rows = db.prepare("SELECT * FROM currencies WHERE client_id=? ORDER BY code").all(c.id);
      if (!rows.find((r) => r.code === c.currency)) rows.unshift({ client_id: c.id, code: c.currency, rate: 1 });
      return rows;
    },
    add_currency(clientRef, { code, rate = 1 }) {
      const c = clientRow(db, clientRef);
      code = String(code || "").trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(code)) fail("Currency code must be 3 letters");
      const r = Number(rate);
      if (!Number.isFinite(r) || r <= 0) fail("Exchange rate must be greater than zero");
      db.prepare("INSERT INTO currencies (client_id, code, rate) VALUES (?,?,?) ON CONFLICT(client_id, code) DO UPDATE SET rate=excluded.rate").run(c.id, code, r);
      return api.list_currencies(c.id);
    },
    set_fx_rate(clientRef, { currency, date, rate }) {
      const c = clientRow(db, clientRef);
      const cur = String(currency || "").trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(cur)) fail("Currency code must be 3 letters");
      const d = checkDate(date || today());
      const r = Number(rate);
      if (!Number.isFinite(r) || r <= 0) fail("Exchange rate must be greater than zero");
      db.prepare("INSERT INTO fx_rates (client_id, currency, rate_date, rate) VALUES (?,?,?,?) ON CONFLICT(client_id, currency, rate_date) DO UPDATE SET rate=excluded.rate").run(c.id, cur, d, r);
      db.prepare("INSERT INTO currencies (client_id, code, rate) VALUES (?,?,?) ON CONFLICT(client_id, code) DO UPDATE SET rate=excluded.rate").run(c.id, cur, r);
      return { client: c.name, base_currency: c.currency, currency: cur, date: d, rate: r };
    },
    get_fx_rate(clientRef, { currency, date } = {}) {
      const c = clientRow(db, clientRef);
      const cur = String(currency || c.currency).trim().toUpperCase();
      const d = checkDate(date || today());
      if (cur === c.currency) return { currency: cur, date: d, rate: 1, source: "base" };
      const dated = db.prepare("SELECT rate, rate_date FROM fx_rates WHERE client_id=? AND currency=? AND rate_date<=? ORDER BY rate_date DESC LIMIT 1").get(c.id, cur, d);
      if (dated) return { currency: cur, date: dated.rate_date, rate: Number(dated.rate), source: "fx_rates" };
      const fallback = db.prepare("SELECT rate FROM currencies WHERE client_id=? AND code=?").get(c.id, cur);
      if (fallback) return { currency: cur, date: d, rate: Number(fallback.rate), source: "currencies" };
      fail(`No exchange rate found for ${cur} on or before ${d}`);
    },
    revalue_foreign_currency(clientRef, { as_of, rates = {}, post = false, auto_reverse_date, memo } = {}) {
      const c = clientRow(db, clientRef);
      const asOf = checkDate(as_of || today());
      if (post) ledger.checkLockDate(c.id, asOf, { action: "post FX revaluation" });
      if (auto_reverse_date) checkDate(auto_reverse_date);
      const docs = db.prepare(
        "SELECT d.*, ct.name AS contact_name, a.code AS control_code FROM documents d " +
        "JOIN contacts ct ON ct.id = d.contact_id JOIN accounts a ON a.id = d.control_account_id " +
        "WHERE d.client_id=? AND d.status='issued' AND d.currency IS NOT NULL AND d.currency!=? AND d.date<=? ORDER BY d.date, d.number"
      ).all(c.id, c.currency, asOf);
      const items = [];
      let totalUnrealizedCents = 0;
      const byControl = new Map();
      for (const d of docs) {
        const lineSum = db.prepare("SELECT COALESCE(SUM(amount + COALESCE(tax_amount,0)),0) AS t FROM document_lines WHERE document_id=?").get(d.id).t;
        const paidBase = db.prepare(
          "SELECT COALESCE(SUM(p.amount - COALESCE(o.amount,0)),0) AS paid FROM document_payments p " +
          "LEFT JOIN payment_overpayments o ON o.payment_id=p.id " +
          "WHERE p.document_id=? AND p.date<=? AND NOT EXISTS (SELECT 1 FROM journal_entries rev WHERE rev.reverses_id=p.journal_entry_id AND rev.status='posted' AND rev.date<=?)"
        ).get(d.id, asOf, asOf).paid;
        const credited = db.prepare(
          "SELECT (SELECT COALESCE(SUM(amount),0) FROM credit_allocations WHERE document_id=? AND allocation_date<=? AND (removal_date IS NULL OR removal_date>?)) + " +
          "(SELECT COALESCE(SUM(amount),0) FROM overpayment_allocations WHERE document_id=? AND allocation_date<=? AND (removal_date IS NULL OR removal_date>?)) + " +
          "(SELECT COALESCE(SUM(amount),0) FROM advance_allocations WHERE document_id=? AND allocation_date<=? AND (removal_date IS NULL OR removal_date>?)) AS c"
        ).get(d.id, asOf, asOf, d.id, asOf, asOf, d.id, asOf, asOf).c;
        const carryingBaseCents = lineSum - paidBase - credited;
        if (carryingBaseCents <= 0) continue;
        const docRate = Number(d.fx_rate || 1);
        const foreignTotal = Number(d.foreign_total_cents || Math.round(lineSum / docRate));
        const openRatio = lineSum > 0 ? carryingBaseCents / lineSum : 0;
        const foreignOpenCents = Math.round(foreignTotal * openRatio);
        const cur = String(d.currency).toUpperCase();
        const closingRate = rates && rates[cur] != null ? Number(rates[cur]) : api.get_fx_rate(c.id, { currency: cur, date: asOf }).rate;
        if (!Number.isFinite(closingRate) || closingRate <= 0) fail(`Invalid closing rate for ${cur}`);
        const revaluedBaseCents = Math.round(foreignOpenCents * closingRate);
        const unrealizedCents = d.kind === "invoice" ? (revaluedBaseCents - carryingBaseCents) : (carryingBaseCents - revaluedBaseCents);
        items.push({
          kind: d.kind, number: d.number, contact: d.contact_name, currency: cur,
          original_rate: docRate, closing_rate: closingRate,
          foreign_open: fromCents(foreignOpenCents),
          carrying_base: fromCents(carryingBaseCents),
          revalued_base: fromCents(revaluedBaseCents),
          unrealized_gain_loss: fromCents(unrealizedCents),
        });
        if (unrealizedCents !== 0) {
          totalUnrealizedCents += unrealizedCents;
          const ctlDelta = d.kind === "invoice" ? unrealizedCents : -unrealizedCents;
          byControl.set(d.control_code, (byControl.get(d.control_code) || 0) + ctlDelta);
        }
      }
      let journal_entry = null;
      if (post && totalUnrealizedCents !== 0) {
        if (!db.prepare("SELECT id FROM accounts WHERE client_id=? AND code='4910'").get(c.id)) {
          db.prepare("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)").run(c.id, "4910", "Foreign exchange gain", "income");
        }
        if (!db.prepare("SELECT id FROM accounts WHERE client_id=? AND code='5910'").get(c.id)) {
          db.prepare("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)").run(c.id, "5910", "Foreign exchange loss", "expense");
        }
        const jlines = [];
        for (const [code, delta] of byControl.entries()) {
          if (delta > 0) jlines.push({ account: code, debit: fromCents(delta), description: `FX revaluation as of ${asOf}` });
          else if (delta < 0) jlines.push({ account: code, credit: fromCents(-delta), description: `FX revaluation as of ${asOf}` });
        }
        if (totalUnrealizedCents > 0) {
          jlines.push({ account: "4910", credit: fromCents(totalUnrealizedCents), description: `Unrealized FX gain as of ${asOf}` });
        } else {
          jlines.push({ account: "5910", debit: fromCents(-totalUnrealizedCents), description: `Unrealized FX loss as of ${asOf}` });
        }
        journal_entry = ledger.transaction(() => {
          const draft = ledger.createDraft(c.id, {
            date: asOf,
            memo: memo || `Unrealized FX revaluation as of ${asOf}`,
            reference: `FX-${asOf}`,
            lines: jlines,
            auto_reverse_date: auto_reverse_date || undefined,
            source_type: "fx_revaluation",
          });
          return ledger.postEntry(c.id, draft.entry_no);
        });
      }
      return {
        client: c.name, base_currency: c.currency, as_of: asOf, posted: Boolean(journal_entry),
        items, total_unrealized_gain_loss: fromCents(totalUnrealizedCents),
        journal_entry: journal_entry || undefined,
      };
    },
    sales_tax_report(clientRef, opts = {}) { return api.sales_tax_summary(clientRef, opts); },
    get_tax_settings(clientRef) {
      api._ensureTaxTables();
      const c = clientRow(db, clientRef);
      const s = api.get_org_settings(c.id);
      return {
        client: c.name, currency: c.currency,
        tax_basis: s.tax_basis || "none",
        tax_id_number: s.tax_id_number || "",
        tax_id_display_name: s.tax_id_display_name || "Tax reg",
        tax_period: String(s.tax_period || "3"),
        sales_amounts_are: s.sales_amounts_are || "exclusive",
        purchase_amounts_are: s.purchase_amounts_are || "exclusive",
        sales_tax_account: s.sales_tax_account || "2310",
        financial_year_end: s.financial_year_end || "03-31",
        lock_date: s.lock_date || null,
        base_currency: s.base_currency || c.currency,
      };
    },
    update_tax_settings(clientRef, fields = {}) {
      api._ensureTaxTables();
      const c = clientRow(db, clientRef);
      const payload = {};
      for (const k of ["tax_basis","tax_id_number","tax_id_display_name","tax_period","sales_amounts_are","purchase_amounts_are","sales_tax_account"]) {
        if (fields[k] !== undefined) payload[k] = fields[k];
      }
      if (payload.tax_basis !== undefined) {
        const v = String(payload.tax_basis || "none").toLowerCase();
        if (!["none","accrual","cash"].includes(v)) fail("Tax basis must be none, accrual or cash");
        payload.tax_basis = v;
      }
      if (payload.tax_period !== undefined) {
        let v = String(payload.tax_period || "3");
        if (v === "annually") v = "12";
        if (!["1","2","3","6","12"].includes(v)) fail("Tax period must be 1, 2, 3, 6 or 12 months");
        payload.tax_period = v;
      }
      for (const key of ["sales_amounts_are","purchase_amounts_are"]) {
        if (payload[key] !== undefined) {
          let v = String(payload[key] || "exclusive").toLowerCase().replace(/\s+/g, "_");
          if (v === "based_on_last_sale" || v === "last_sale") v = "based_on_last_sale";
          if (v === "based_on_last_purchase" || v === "last_purchase") v = "based_on_last_purchase";
          const allowed = key === "sales_amounts_are"
            ? ["exclusive","inclusive","none","based_on_last_sale"]
            : ["exclusive","inclusive","none","based_on_last_purchase"];
          if (!allowed.includes(v)) fail(key + " must be exclusive, inclusive, none or based on last " + (key.startsWith("sales") ? "sale" : "purchase"));
          payload[key] = v;
        }
      }
      api.update_org_settings(c.id, payload);
      const code = (api.get_tax_settings(c.id).sales_tax_account || "2310").trim();
      if (!db.prepare("SELECT id FROM accounts WHERE client_id=? AND code=?").get(c.id, code)) {
        db.prepare("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)").run(c.id, code, "Sales tax / GST control", "liability");
      }
      if (!db.prepare("SELECT id FROM accounts WHERE client_id=? AND code=?").get(c.id, "5700")) {
        db.prepare("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)").run(c.id, "5700", "Profits tax expense", "expense");
      }
      return api.get_tax_settings(c.id);
    },
    _taxLineRows(clientId, { from, to, basis } = {}) {
      const settings = api.get_tax_settings(clientId);
      basis = basis || (settings.tax_basis === "cash" ? "cash" : "accrual");
      let sql = "SELECT d.id AS document_id, d.kind, d.number, d.date AS doc_date, d.status, d.tax_mode, " +
        "ct.name AS contact_name, dl.line_no, dl.description, dl.amount AS net_cents, COALESCE(dl.tax_amount,0) AS tax_cents, " +
        "dl.tax_rate_id, a.code AS account_code, a.name AS account_name, a.type AS account_type, " +
        "tr.name AS tax_rate_name, tr.rate AS tax_rate_pct " +
        "FROM document_lines dl " +
        "JOIN documents d ON d.id = dl.document_id " +
        "JOIN contacts ct ON ct.id = d.contact_id " +
        "JOIN accounts a ON a.id = dl.account_id " +
        "LEFT JOIN tax_rates tr ON tr.id = dl.tax_rate_id " +
        "WHERE d.client_id=? AND d.status='issued'";
      const params = [clientId];
      if (basis !== "cash") {
        if (from) { sql += " AND d.date>=?"; params.push(from); }
        if (to) { sql += " AND d.date<=?"; params.push(to); }
      }
      sql += " ORDER BY d.date, d.kind, d.number, dl.line_no";
      let rows = db.prepare(sql).all(...params);
      if (basis === "cash") {
        const docPaidRatio = new Map();
        for (const r of rows) {
          if (docPaidRatio.has(r.document_id)) continue;
          const gross = db.prepare("SELECT COALESCE(SUM(amount + COALESCE(tax_amount,0)),0) AS g FROM document_lines WHERE document_id=?").get(r.document_id).g;
          let pSql = "SELECT COALESCE(SUM(p.amount - COALESCE(o.amount,0)),0) AS paid FROM document_payments p " +
            "LEFT JOIN payment_overpayments o ON o.payment_id=p.id " +
            "WHERE p.document_id=? AND NOT EXISTS (SELECT 1 FROM journal_entries rev WHERE rev.reverses_id=p.journal_entry_id AND rev.status='posted')";
          const pArgs = [r.document_id];
          if (from) { pSql += " AND p.date>=?"; pArgs.push(from); }
          if (to) { pSql += " AND p.date<=?"; pArgs.push(to); }
          const paidInPeriod = db.prepare(pSql).get(...pArgs).paid;
          docPaidRatio.set(r.document_id, gross > 0 ? Math.min(1, paidInPeriod / gross) : 0);
        }
        rows = rows
          .filter((r) => (docPaidRatio.get(r.document_id) || 0) > 0)
          .map((r) => {
            const ratio = docPaidRatio.get(r.document_id);
            return {
              ...r,
              net_cents: Math.round((Number(r.net_cents) || 0) * ratio),
              tax_cents: Math.round((Number(r.tax_cents) || 0) * ratio),
            };
          });
      }
      // Include issued credit notes with opposite sign on sales/purchase tax
      let cnSql = "SELECT cn.id AS document_id, CASE WHEN cn.kind='sales' THEN 'invoice' ELSE 'bill' END AS kind, " +
        "cn.number, cn.date AS doc_date, cn.status, COALESCE(cn.tax_mode,'none') AS tax_mode, " +
        "ct.name AS contact_name, cl.line_no, cl.description, -cl.amount AS net_cents, -COALESCE(cl.tax_amount,0) AS tax_cents, " +
        "cl.tax_rate_id, a.code AS account_code, a.name AS account_name, a.type AS account_type, " +
        "tr.name AS tax_rate_name, tr.rate AS tax_rate_pct " +
        "FROM credit_note_lines cl " +
        "JOIN credit_notes cn ON cn.id = cl.credit_note_id " +
        "JOIN contacts ct ON ct.id = cn.contact_id " +
        "JOIN accounts a ON a.id = cl.account_id " +
        "LEFT JOIN tax_rates tr ON tr.id = cl.tax_rate_id " +
        "WHERE cn.client_id=? AND cn.status='issued'";
      const cnParams = [clientId];
      if (from) { cnSql += " AND cn.date>=?"; cnParams.push(from); }
      if (to) { cnSql += " AND cn.date<=?"; cnParams.push(to); }
      try {
        const cnRows = db.prepare(cnSql).all(...cnParams);
        rows = rows.concat(cnRows);
      } catch {}
      return { basis, settings, rows };
    },
    sales_tax_summary(clientRef, { from, to, group_by = "rate", basis } = {}) {
      api._ensureTaxTables();
      const c = clientRow(db, clientRef);
      const { basis: usedBasis, settings, rows } = api._taxLineRows(c.id, { from, to, basis });
      const rates = api.list_tax_rates(c.id);
      group_by = String(group_by || "rate");
      if (!["rate","component","account_type"].includes(group_by)) group_by = "rate";
      const groups = [];
      const push = (key, label, net, tax, meta = {}) => {
        let g = groups.find((x) => x.key === key);
        if (!g) { g = { key, label, net: 0, tax: 0, lines: 0, ...meta }; groups.push(g); }
        g.net += net; g.tax += tax; g.lines += 1;
      };
      for (const r of rows) {
        const net = (Number(r.net_cents) || 0) / 100;
        const tax = (Number(r.tax_cents) || 0) / 100;
        const sign = r.kind === "bill" ? -1 : 1;
        if (group_by === "account_type") {
          push(r.account_type || "other", (r.account_type || "other") + " accounts", net * sign, tax * sign, { account_type: r.account_type });
        } else if (group_by === "component") {
          const comps = r.tax_rate_id ? db.prepare("SELECT * FROM tax_components WHERE tax_rate_id=? ORDER BY sort_order,id").all(r.tax_rate_id) : [];
          if (!comps.length) {
            push("none", "No tax / " + (r.tax_rate_name || "None"), net * sign, tax * sign);
          } else {
            let running = 0;
            const parts = comps.map((comp) => {
              const rate = Number(comp.rate) || 0;
              let contrib = Number(comp.is_compound) ? rate * (1 + running / 100) : rate;
              running += contrib;
              return { comp, contrib };
            });
            const totalContrib = parts.reduce((s, p) => s + p.contrib, 0) || 1;
            for (const p of parts) {
              const share = tax * (p.contrib / totalContrib);
              push("c:" + p.comp.name + ":" + (r.tax_rate_id || 0), p.comp.name + " — " + (r.tax_rate_name || ""), net * sign * (p.contrib / totalContrib), share * sign, { component: p.comp.name, rate_name: r.tax_rate_name, rate_pct: p.comp.rate });
            }
          }
        } else {
          const label = r.tax_rate_name ? (r.tax_rate_name + " (" + (r.tax_rate_pct || 0) + "%)") : "No tax";
          push("r:" + (r.tax_rate_id || 0), label, net * sign, tax * sign, { tax_rate_id: r.tax_rate_id, rate_name: r.tax_rate_name, rate_pct: Number(r.tax_rate_pct) || 0 });
        }
      }
      const sales_tax = rows.filter((r) => r.kind === "invoice").reduce((s, r) => s + (Number(r.tax_cents) || 0), 0) / 100;
      const purchase_tax = rows.filter((r) => r.kind === "bill").reduce((s, r) => s + (Number(r.tax_cents) || 0), 0) / 100;
      const storedTaxWhileNone = settings.tax_basis === "none" && rows.some((r) => Number(r.tax_cents) !== 0);
      const note = settings.tax_basis === "none"
        ? (storedTaxWhileNone
          ? "Tax basis is None (typical for Hong Kong). Some issued lines still carry tax amounts saved earlier; those stored amounts are shown as recorded and are not changed. New lines save no tax while the basis is None."
          : "Tax basis is None (typical for Hong Kong). Sales tax on invoices and bills stays at 0 until you turn on Accrual or Cash basis under Tax settings.")
        : (rows.some((r) => Number(r.tax_cents) > 0)
          ? "Summary from issued document lines with tax amounts."
          : "Tax basis is on, but no line-level tax amounts are stored yet. Add tax rates to invoice/bill lines to populate this report.");
      return {
        client: c.name, currency: c.currency,
        period: { from: from || null, to: to || null },
        tax_reg: settings.tax_id_number || "",
        tax_id_display_name: settings.tax_id_display_name || "Tax reg",
        tax_basis: usedBasis,
        org_tax_basis: settings.tax_basis || "none",
        tax_period: settings.tax_period || "3",
        group_by,
        groups: groups.map((g) => ({ ...g, net: Math.round(g.net * 100) / 100, tax: Math.round(g.tax * 100) / 100 })),
        rates,
        sales_tax: Math.round(sales_tax * 100) / 100,
        purchase_tax: Math.round(purchase_tax * 100) / 100,
        net_tax: Math.round((sales_tax - purchase_tax) * 100) / 100,
        note,
      };
    },
    sales_tax_audit(clientRef, { from, to, basis, tax_rate_id } = {}) {
      api._ensureTaxTables();
      const c = clientRow(db, clientRef);
      const { basis: usedBasis, settings, rows } = api._taxLineRows(c.id, { from, to, basis });
      let lines = rows;
      if (tax_rate_id) lines = lines.filter((r) => Number(r.tax_rate_id) === Number(tax_rate_id));
      return {
        client: c.name, currency: c.currency,
        period: { from: from || null, to: to || null },
        tax_reg: settings.tax_id_number || "",
        tax_id_display_name: settings.tax_id_display_name || "Tax reg",
        tax_period: settings.tax_period || "3",
        tax_basis: usedBasis,
        org_tax_basis: settings.tax_basis || "none",
        lines: lines.map((r) => {
          const net = (Number(r.net_cents) || 0) / 100;
          const tax = (Number(r.tax_cents) || 0) / 100;
          const sign = r.kind === "bill" ? -1 : 1;
          return {
            date: r.doc_date, kind: r.kind, number: r.number, contact: r.contact_name,
            reference: r.number, details: r.description,
            description: r.description, account: (r.account_code || "") + " " + (r.account_name || ""),
            account_code: r.account_code, account_name: r.account_name,
            account_type: r.account_type, tax_rate: r.tax_rate_name || "No tax",
            tax_rate_pct: Number(r.tax_rate_pct) || 0,
            tax_rate_id: r.tax_rate_id, net, tax, gross: Math.round((net + tax) * 100) / 100,
            signed_net: net * sign, signed_tax: tax * sign, signed_gross: (net + tax) * sign,
          };
        }),
        prior_period_adjustments: [],
        note: settings.tax_basis === "none" ? (lines.some((r) => Number(r.tax_cents) !== 0) ? "Tax basis is None — audit lines show issued documents. Some lines still carry tax amounts saved earlier; those stored amounts are shown as recorded and are not changed." : "Tax basis is None — audit lines show issued documents; tax amounts are 0 until tax is turned on.") : "",
      };
    },
    list_tax_returns(clientRef) {
      api._ensureTaxTables();
      const c = clientRow(db, clientRef);
      return db.prepare("SELECT id, from_date, to_date, basis, status, group_by, note, published_at, created_at FROM tax_returns WHERE client_id=? ORDER BY to_date DESC, id DESC").all(c.id);
    },
    get_tax_return(clientRef, id) {
      api._ensureTaxTables();
      const c = clientRow(db, clientRef);
      const row = db.prepare("SELECT * FROM tax_returns WHERE id=? AND client_id=?").get(Number(id), c.id);
      if (!row) fail("Tax return not found");
      let snapshot = {};
      try { snapshot = JSON.parse(row.snapshot || "{}"); } catch {}
      return { ...row, snapshot };
    },
    save_tax_return_draft(clientRef, { from, to, basis, group_by = "rate", note = "", id } = {}) {
      api._ensureTaxTables();
      const c = clientRow(db, clientRef);
      if (!from || !to) fail("From and to dates are required");
      const summary = api.sales_tax_summary(c.id, { from, to, basis, group_by });
      const audit = api.sales_tax_audit(c.id, { from, to, basis });
      const snapshot = JSON.stringify({ summary, audit_count: (audit.lines || []).length });
      if (id) {
        const row = db.prepare("SELECT * FROM tax_returns WHERE id=? AND client_id=?").get(Number(id), c.id);
        if (!row) fail("Tax return not found");
        if (row.status === "published") fail("Published tax returns are snapshots and cannot be edited. Save a new draft instead.");
        db.prepare("UPDATE tax_returns SET from_date=?, to_date=?, basis=?, group_by=?, snapshot=?, note=? WHERE id=?").run(from, to, summary.tax_basis, group_by, snapshot, String(note || ""), row.id);
        return api.get_tax_return(c.id, row.id);
      }
      const { lastInsertRowid } = db.prepare("INSERT INTO tax_returns (client_id, from_date, to_date, basis, status, group_by, snapshot, note) VALUES (?,?,?,?,'draft',?,?,?)").run(c.id, from, to, summary.tax_basis, group_by, snapshot, String(note || ""));
      return api.get_tax_return(c.id, Number(lastInsertRowid));
    },
    publish_tax_return(clientRef, id) {
      api._ensureTaxTables();
      const c = clientRow(db, clientRef);
      const row = db.prepare("SELECT * FROM tax_returns WHERE id=? AND client_id=?").get(Number(id), c.id);
      if (!row) fail("Tax return not found");
      if (row.status === "published") fail("This tax return is already published");
      const summary = api.sales_tax_summary(c.id, { from: row.from_date, to: row.to_date, basis: row.basis, group_by: row.group_by });
      const audit = api.sales_tax_audit(c.id, { from: row.from_date, to: row.to_date, basis: row.basis });
      const snapshot = JSON.stringify({ summary, audit_count: (audit.lines || []).length, published_lines: audit.lines });
      db.prepare("UPDATE tax_returns SET status='published', snapshot=?, published_at=datetime('now') WHERE id=?").run(snapshot, row.id);
      try {
        const s = api.get_org_settings(c.id);
        if (!s.lock_date || s.lock_date < row.to_date) api.update_org_settings(c.id, { lock_date: row.to_date });
      } catch (e) {}
      return api.get_tax_return(c.id, row.id);
    },
    profits_tax_provision(clientRef, { year_end, amount, date, memo } = {}) {
      api._ensureTaxTables();
      const c = clientRow(db, clientRef);
      const settings = api.get_tax_settings(c.id);
      year_end = String(year_end || "").trim();
      if (!year_end) {
        const fye = settings.financial_year_end || "03-31";
        const now = new Date();
        let y = now.getFullYear();
        year_end = y + "-" + fye;
        if (year_end > today()) year_end = (y - 1) + "-" + fye;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(year_end)) fail("year_end must be YYYY-MM-DD");
      amount = Number(amount);
      if (!Number.isFinite(amount) || amount <= 0) fail("Profits tax amount must be a positive number");
      date = date || year_end;
      if (!db.prepare("SELECT id FROM accounts WHERE client_id=? AND code=?").get(c.id, "2300")) {
        db.prepare("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)").run(c.id, "2300", "Profits tax payable", "liability");
      }
      if (!db.prepare("SELECT id FROM accounts WHERE client_id=? AND code=?").get(c.id, "5700")) {
        db.prepare("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)").run(c.id, "5700", "Profits tax expense", "expense");
      }
      const m = String(memo || ("Profits tax provision for year ended " + year_end));
      const draft = ledger.createDraft(c.id, {
        date, memo: m, reference: "PTP-" + year_end,
        lines: [
          { account: "5700", debit: amount, description: "Profits tax expense" },
          { account: "2300", credit: amount, description: "Profits tax payable" },
        ],
      });
      const posted = ledger.postEntry(c.id, draft.entry_no);
      return { client: c.name, currency: c.currency, year_end, amount, journal_entry: posted, next_step: "Posted profits tax provision. Review journal entry #" + posted.entry_no + "." };
    },
    _ensureProjectsTables() {
      db.exec("CREATE TABLE IF NOT EXISTS project_tasks (" +
        "id INTEGER PRIMARY KEY," +
        "project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE," +
        "name TEXT NOT NULL," +
        "charge_type TEXT NOT NULL DEFAULT 'hourly' CHECK (charge_type IN ('hourly','fixed','non_chargeable'))," +
        "rate REAL NOT NULL DEFAULT 0," +
        "estimated_minutes INTEGER NOT NULL DEFAULT 0," +
        "fixed_amount REAL NOT NULL DEFAULT 0," +
        "sort_order INTEGER NOT NULL DEFAULT 0," +
        "created_at TEXT NOT NULL DEFAULT (datetime('now'))" +
      "); CREATE TABLE IF NOT EXISTS project_expenses (" +
        "id INTEGER PRIMARY KEY," +
        "project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE," +
        "name TEXT NOT NULL DEFAULT ''," +
        "kind TEXT NOT NULL DEFAULT 'expense' CHECK (kind IN ('expense','estimated'))," +
        "date TEXT," +
        "quantity REAL NOT NULL DEFAULT 1," +
        "cost_unit REAL NOT NULL DEFAULT 0," +
        "cost_total REAL NOT NULL DEFAULT 0," +
        "charge_type TEXT NOT NULL DEFAULT 'pass' CHECK (charge_type IN ('markup','pass','custom','non_chargeable'))," +
        "markup_pct REAL NOT NULL DEFAULT 0," +
        "charge_amount REAL NOT NULL DEFAULT 0," +
        "bill_line_id INTEGER," +
        "invoiced_document_id INTEGER," +
        "created_at TEXT NOT NULL DEFAULT (datetime('now'))" +
      "); CREATE TABLE IF NOT EXISTS project_staff (" +
        "id INTEGER PRIMARY KEY," +
        "project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE," +
        "staff_name TEXT NOT NULL," +
        "UNIQUE(project_id, staff_name)" +
      "); CREATE TABLE IF NOT EXISTS staff_cost_rates (" +
        "id INTEGER PRIMARY KEY," +
        "client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE," +
        "staff_name TEXT NOT NULL," +
        "hourly_cost REAL NOT NULL DEFAULT 0," +
        "UNIQUE(client_id, staff_name)" +
      "); CREATE TABLE IF NOT EXISTS project_documents (" +
        "id INTEGER PRIMARY KEY," +
        "project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE," +
        "kind TEXT NOT NULL CHECK (kind IN ('invoice','quote'))," +
        "document_id INTEGER," +
        "quote_id INTEGER," +
        "number TEXT NOT NULL DEFAULT ''," +
        "created_at TEXT NOT NULL DEFAULT (datetime('now'))" +
      ");");
      const addCol = (table, col, def) => {
        const cols = db.prepare("PRAGMA table_info(" + table + ")").all().map((c) => c.name);
        if (!cols.includes(col)) try { db.exec("ALTER TABLE " + table + " ADD COLUMN " + col + " " + def); } catch (e) {}
      };
      addCol("projects", "estimate_amount", "REAL");
      addCol("projects", "estimate_from_tasks", "INTEGER NOT NULL DEFAULT 0");
      addCol("projects", "visibility", "TEXT NOT NULL DEFAULT 'public'");
      addCol("projects", "assigned_to_me", "INTEGER NOT NULL DEFAULT 0");
      const sql = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='projects'").get()?.sql || "";
      if (sql && !sql.includes("'draft'") && sql.includes("CHECK")) {
        db.exec("BEGIN;" +
          "CREATE TABLE projects_new (" +
            "id INTEGER PRIMARY KEY," +
            "client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE," +
            "name TEXT NOT NULL," +
            "contact_id INTEGER REFERENCES contacts(id)," +
            "status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('draft','in_progress','completed','cancelled','closed'))," +
            "deadline TEXT," +
            "estimate_hours REAL," +
            "estimate_amount REAL," +
            "estimate_from_tasks INTEGER NOT NULL DEFAULT 0," +
            "visibility TEXT NOT NULL DEFAULT 'public'," +
            "assigned_to_me INTEGER NOT NULL DEFAULT 0," +
            "created_at TEXT NOT NULL DEFAULT (datetime('now'))," +
            "UNIQUE (client_id, name)" +
          ");" +
          "INSERT INTO projects_new (id, client_id, name, contact_id, status, deadline, estimate_hours, estimate_amount, estimate_from_tasks, visibility, assigned_to_me, created_at) " +
            "SELECT id, client_id, name, contact_id, status, deadline, estimate_hours, NULL, 0, 'public', 0, created_at FROM projects;" +
          "DROP TABLE projects;" +
          "ALTER TABLE projects_new RENAME TO projects;" +
        "COMMIT;");
      }
      addCol("time_entries", "task_id", "INTEGER");
      addCol("time_entries", "start_time", "TEXT");
      addCol("time_entries", "end_time", "TEXT");
      addCol("time_entries", "invoiced_document_id", "INTEGER");
      addCol("time_entries", "cost_rate", "REAL NOT NULL DEFAULT 0");
      addCol("time_entries", "charge_rate", "REAL");
    },
    _projectTabStatus(status) {
      if (status === "draft") return "draft";
      if (status === "completed" || status === "cancelled" || status === "closed") return "closed";
      return "in_progress";
    },
    _fmtHours(h) {
      const n = Number(h) || 0;
      const mins = Math.round(n * 60);
      const hh = Math.floor(mins / 60);
      const mm = mins % 60;
      return hh + "h " + mm + "m";
    },
    _fmtHoursColon(h) {
      const n = Number(h) || 0;
      const mins = Math.round(Math.abs(n) * 60);
      const hh = Math.floor(mins / 60);
      const mm = mins % 60;
      return hh + ":" + String(mm).padStart(2, "0");
    },
    _projectSpent(projectId) {
      const tasks = db.prepare("SELECT * FROM project_tasks WHERE project_id=?").all(projectId);
      const time = db.prepare("SELECT t.*, tk.charge_type, tk.rate, tk.fixed_amount FROM time_entries t LEFT JOIN project_tasks tk ON tk.id = t.task_id WHERE t.project_id=?").all(projectId);
      const expenses = db.prepare("SELECT * FROM project_expenses WHERE project_id=? AND kind='expense'").all(projectId);
      let timeValue = 0;
      for (const t of time) {
        const ct = t.charge_type || "hourly";
        if (ct === "non_chargeable" || ct === "fixed") continue;
        const rate = t.charge_rate != null ? Number(t.charge_rate) : Number(t.rate) || 0;
        timeValue += Number(t.hours) * rate;
      }
      for (const tk of tasks) { if (tk.charge_type === "fixed") timeValue += Number(tk.fixed_amount) || 0; }
      let expValue = 0, expCost = 0;
      for (const e of expenses) {
        expCost += Number(e.cost_total) || 0;
        if (e.charge_type !== "non_chargeable") expValue += Number(e.charge_amount) || 0;
      }
      let costToYou = 0;
      for (const t of time) costToYou += Number(t.hours) * (Number(t.cost_rate) || 0);
      costToYou += expCost;
      let uninvoiced = 0;
      for (const t of time) {
        if (t.invoiced_document_id) continue;
        const ct = t.charge_type || "hourly";
        if (ct === "non_chargeable" || ct === "fixed") continue;
        const rate = t.charge_rate != null ? Number(t.charge_rate) : Number(t.rate) || 0;
        uninvoiced += Number(t.hours) * rate;
      }
      for (const e of expenses) {
        if (!e.invoiced_document_id && e.charge_type !== "non_chargeable") uninvoiced += Number(e.charge_amount) || 0;
      }
      for (const tk of tasks) {
        if (tk.charge_type !== "fixed") continue;
        const entries = time.filter((t) => t.task_id === tk.id);
        const allInv = entries.length > 0 && entries.every((t) => t.invoiced_document_id);
        if (!allInv) uninvoiced += Number(tk.fixed_amount) || 0;
      }
      return {
        spent: Math.round((timeValue + expValue) * 100) / 100,
        cost_to_you: Math.round(costToYou * 100) / 100,
        uninvoiced: Math.round(uninvoiced * 100) / 100,
        hours_logged: time.reduce((s, t) => s + Number(t.hours), 0),
      };
    },
    _projectInvoiced(projectId) {
      const links = db.prepare("SELECT * FROM project_documents WHERE project_id=? AND kind='invoice'").all(projectId);
      let total = 0;
      const docs = [];
      for (const l of links) {
        if (!l.document_id) continue;
        const d = db.prepare("SELECT d.*, ct.name AS contact FROM documents d JOIN contacts ct ON ct.id=d.contact_id WHERE d.id=?").get(l.document_id);
        if (!d || d.status === "void") continue;
        const sum = db.prepare("SELECT COALESCE(SUM(amount),0) AS a FROM document_lines WHERE document_id=?").get(d.id).a;
        const amt = fromCents(sum);
        total += amt;
        docs.push({ id: d.id, number: d.number, status: d.status, date: d.date, total: amt, contact: d.contact, kind: "invoice" });
      }
      return { total: Math.round(total * 100) / 100, documents: docs };
    },
    _projectQuotes(projectId) {
      const links = db.prepare("SELECT * FROM project_documents WHERE project_id=? AND kind='quote'").all(projectId);
      const docs = [];
      for (const l of links) {
        if (!l.quote_id) continue;
        const q = db.prepare("SELECT q.*, ct.name AS contact FROM quotes q JOIN contacts ct ON ct.id=q.contact_id WHERE q.id=?").get(l.quote_id);
        if (!q) continue;
        const sum = db.prepare("SELECT COALESCE(SUM(amount + tax_amount),0) AS a FROM quote_lines WHERE quote_id=?").get(q.id).a;
        docs.push({ id: q.id, number: q.number, status: q.status, date: q.date, total: fromCents(sum), contact: q.contact, kind: "quote" });
      }
      return docs;
    },
    _enrichProject(p, c) {
      const spent = api._projectSpent(p.id);
      const inv = api._projectInvoiced(p.id);
      let estimate = p.estimate_amount != null ? Number(p.estimate_amount) : null;
      if (p.estimate_from_tasks) {
        const tasks = db.prepare("SELECT * FROM project_tasks WHERE project_id=?").all(p.id);
        const estExp = db.prepare("SELECT * FROM project_expenses WHERE project_id=? AND kind='estimated'").all(p.id);
        let e = 0;
        for (const t of tasks) {
          if (t.charge_type === "hourly") e += (Number(t.estimated_minutes) / 60) * (Number(t.rate) || 0);
          else if (t.charge_type === "fixed") e += Number(t.fixed_amount) || 0;
        }
        for (const x of estExp) e += Number(x.charge_amount) || 0;
        estimate = Math.round(e * 100) / 100;
      }
      const tab = api._projectTabStatus(p.status);
      const pct = estimate && estimate > 0 ? Math.round((spent.spent / estimate) * 10000) / 100 : 0;
      return {
        ...p, contact: p.contact || null, tab_status: tab, estimate_amount: estimate,
        hours_logged: spent.hours_logged, spent: spent.spent, time_expenses: spent.spent,
        invoiced: inv.total, to_be_invoiced: spent.uninvoiced, cost_to_you: spent.cost_to_you,
        percent_spent: pct, currency: c.currency, visibility: p.visibility || "public",
      };
    },

    _ensureTaxTables() {
      db.exec("CREATE TABLE IF NOT EXISTS tax_components (id INTEGER PRIMARY KEY, tax_rate_id INTEGER NOT NULL REFERENCES tax_rates(id) ON DELETE CASCADE, name TEXT NOT NULL, rate REAL NOT NULL DEFAULT 0, is_compound INTEGER NOT NULL DEFAULT 0, non_recoverable INTEGER NOT NULL DEFAULT 0, sort_order INTEGER NOT NULL DEFAULT 0); CREATE TABLE IF NOT EXISTS tax_returns (id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE, from_date TEXT NOT NULL, to_date TEXT NOT NULL, basis TEXT NOT NULL DEFAULT 'accrual', status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')), group_by TEXT NOT NULL DEFAULT 'rate', snapshot TEXT NOT NULL DEFAULT '{}', note TEXT NOT NULL DEFAULT '', published_at TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')));");
      const cols = db.prepare("PRAGMA table_info(org_settings)").all().map((c) => c.name);
      for (const [col, def] of [
        ["tax_basis", "TEXT NOT NULL DEFAULT 'none'"],
        ["tax_id_number", "TEXT NOT NULL DEFAULT ''"],
        ["tax_id_display_name", "TEXT NOT NULL DEFAULT 'Tax reg'"],
        ["tax_period", "TEXT NOT NULL DEFAULT '3'"],
        ["sales_amounts_are", "TEXT NOT NULL DEFAULT 'exclusive'"],
        ["purchase_amounts_are", "TEXT NOT NULL DEFAULT 'exclusive'"],
        ["sales_tax_account", "TEXT NOT NULL DEFAULT '2310'"],
      ]) {
        if (!cols.includes(col)) try { db.exec("ALTER TABLE org_settings ADD COLUMN " + col + " " + def); } catch (e) {}
      }
      try {
        const dcols = db.prepare("PRAGMA table_info(document_lines)").all().map((c) => c.name);
        if (!dcols.includes("tax_rate_id")) db.exec("ALTER TABLE document_lines ADD COLUMN tax_rate_id INTEGER");
        if (!dcols.includes("tax_amount")) db.exec("ALTER TABLE document_lines ADD COLUMN tax_amount INTEGER NOT NULL DEFAULT 0");
        if (!dcols.includes("quantity")) db.exec("ALTER TABLE document_lines ADD COLUMN quantity REAL NOT NULL DEFAULT 1");
        if (!dcols.includes("unit_amount")) db.exec("ALTER TABLE document_lines ADD COLUMN unit_amount REAL NOT NULL DEFAULT 0");
        db.exec("UPDATE document_lines SET unit_amount=amount/100.0 WHERE unit_amount=0 AND amount>0");
      } catch (e) {}
      try {
        const docs = db.prepare("PRAGMA table_info(documents)").all().map((c) => c.name);
        if (!docs.includes("tax_mode")) db.exec("ALTER TABLE documents ADD COLUMN tax_mode TEXT NOT NULL DEFAULT 'none'");
      } catch (e) {}
      try {
        const tcols = db.prepare("PRAGMA table_info(tax_components)").all().map((c) => c.name);
        if (!tcols.includes("non_recoverable")) db.exec("ALTER TABLE tax_components ADD COLUMN non_recoverable INTEGER NOT NULL DEFAULT 0");
      } catch (e) {}
      for (const r of db.prepare("SELECT id, name, rate FROM tax_rates").all()) {
        const n = db.prepare("SELECT COUNT(*) AS n FROM tax_components WHERE tax_rate_id=?").get(r.id).n;
        if (!n) db.prepare("INSERT INTO tax_components (tax_rate_id, name, rate, is_compound, non_recoverable, sort_order) VALUES (?,?,?,?,?,?)").run(r.id, r.name, Number(r.rate) || 0, 0, 0, 0);
      }
    },
    _effectiveRate(components) {
      let eff = 0, running = 0;
      for (const c of components || []) {
        const r = Number(c.rate) || 0;
        if (Number(c.is_compound)) { const add = r * (1 + running / 100); eff += add; running += add; }
        else { eff += r; running += r; }
      }
      return Math.round(eff * 10000) / 10000;
    },
    _rateUsage(clientId, rateId) {
      const onProducts = db.prepare("SELECT COUNT(*) AS n FROM products WHERE client_id=? AND tax_rate_id=?").get(clientId, rateId).n;
      let onLines = 0;
      try { onLines = db.prepare("SELECT COUNT(*) AS n FROM document_lines dl JOIN documents d ON d.id=dl.document_id WHERE d.client_id=? AND dl.tax_rate_id=?").get(clientId, rateId).n; } catch (e) { onLines = 0; }
      let onAccounts = 0;
      try {
        const cols = db.prepare("PRAGMA table_info(accounts)").all().map((c) => c.name);
        if (cols.includes("tax_rate_id")) onAccounts = db.prepare("SELECT COUNT(*) AS n FROM accounts WHERE client_id=? AND tax_rate_id=?").get(clientId, rateId).n;
      } catch (e) {}
      return { products: onProducts, document_lines: onLines, accounts: onAccounts, total: onProducts + onLines + onAccounts };
    },
    _formatTaxRate(row, clientId) {
      const components = db.prepare("SELECT id, name, rate, is_compound, non_recoverable, sort_order FROM tax_components WHERE tax_rate_id=? ORDER BY sort_order, id").all(row.id).map((c) => ({ ...c, is_compound: !!Number(c.is_compound), non_recoverable: !!Number(c.non_recoverable) }));
      const usage = api._rateUsage(clientId, row.id);
      const effective = components.length ? api._effectiveRate(components) : Number(row.rate) || 0;
      return { ...row, rate: effective, components, accounts_using: usage.total, usage, active: row.active !== 0 && row.active !== false };
    },
    business_snapshot(clientRef, { as_of, from } = {}) {
      const c = clientRow(db, clientRef);
      as_of = as_of || today();
      from = from || (as_of.slice(0, 4) + "-01-01");
      const pl = ledger.profitAndLoss(c.id, { from, to: as_of });
      const bs = ledger.balanceSheet(c.id, { as_of });
      return { client: c.name, currency: c.currency, as_of, from, income: pl.total_income, expenses: pl.total_expenses, net_profit: pl.net_profit, total_assets: bs.total_assets, total_liabilities: bs.total_liabilities, equity: bs.total_equity };
    },
    cash_summary(clientRef, { from, to } = {}) {
      const c = clientRow(db, clientRef);
      to = to || today();
      from = from || to.slice(0, 8) + "01";
      const banks = db.prepare("SELECT id, code, name FROM accounts WHERE client_id=? AND type='asset' AND (code LIKE '10%' OR lower(name) LIKE '%bank%' OR lower(name) LIKE '%cash%') AND active=1").all(c.id);
      const months = {};
      for (const b of banks) {
        const jlines = db.prepare("SELECT je.date, jl.debit, jl.credit FROM journal_lines jl JOIN journal_entries je ON je.id = jl.entry_id WHERE je.client_id=? AND je.status='posted' AND jl.account_id=? AND je.date>=? AND je.date<=?").all(c.id, b.id, from, to);
        for (const l of jlines) {
          const m = l.date.slice(0, 7);
          if (!months[m]) months[m] = { month: m, cash_in: 0, cash_out: 0 };
          months[m].cash_in += fromCents(l.debit || 0);
          months[m].cash_out += fromCents(l.credit || 0);
        }
      }
      const series = Object.values(months).sort((a, b) => a.month.localeCompare(b.month)).map((m) => ({ ...m, difference: m.cash_in - m.cash_out }));
      const totals = series.reduce((s, m) => ({ cash_in: s.cash_in + m.cash_in, cash_out: s.cash_out + m.cash_out }), { cash_in: 0, cash_out: 0 });
      return { client: c.name, currency: c.currency, from, to, series, totals: { ...totals, difference: totals.cash_in - totals.cash_out } };
    },
    short_term_cash_flow(clientRef, { as_of } = {}) {
      const c = clientRow(db, clientRef);
      as_of = as_of || today();
      const owing = db.prepare("SELECT d.number, d.date, d.due_date, ct.name AS contact, (SELECT COALESCE(SUM(amount),0) FROM document_lines WHERE document_id=d.id) - (SELECT COALESCE(SUM(amount),0) FROM document_payments WHERE document_id=d.id) AS outstanding FROM documents d JOIN contacts ct ON ct.id = d.contact_id WHERE d.client_id=? AND d.kind='invoice' AND d.status='issued'").all(c.id).filter((r) => r.outstanding > 0);
      const bills = db.prepare("SELECT d.number, d.date, d.due_date, ct.name AS contact, (SELECT COALESCE(SUM(amount),0) FROM document_lines WHERE document_id=d.id) - (SELECT COALESCE(SUM(amount),0) FROM document_payments WHERE document_id=d.id) AS outstanding FROM documents d JOIN contacts ct ON ct.id = d.contact_id WHERE d.client_id=? AND d.kind='bill' AND d.status='issued'").all(c.id).filter((r) => r.outstanding > 0);
      const bucket = (due) => {
        if (!due) return "later";
        if (due < as_of) return "overdue";
        const days = Math.round((Date.parse(due + "T00:00:00Z") - Date.parse(as_of + "T00:00:00Z")) / 86400000);
        if (days <= 7) return "this_week";
        if (days <= 14) return "next_week";
        if (days <= 28) return "in_2_weeks";
        return "later";
      };
      const group = (rows) => {
        const out = { overdue: 0, this_week: 0, next_week: 0, in_2_weeks: 0, later: 0 };
        for (const r of rows) out[bucket(r.due_date || r.date)] += fromCents(r.outstanding);
        return out;
      };
      return { client: c.name, currency: c.currency, as_of, money_in: group(owing), money_out: group(bills), invoices: owing.map((r) => ({ ...r, outstanding: fromCents(r.outstanding), bucket: bucket(r.due_date || r.date) })), bills: bills.map((r) => ({ ...r, outstanding: fromCents(r.outstanding), bucket: bucket(r.due_date || r.date) })) };
    },
    global_search(clientRef, { q } = {}) {
      const c = clientRow(db, clientRef);
      q = String(q || "").trim().toLowerCase();
      if (!q) return { contacts: [], invoices: [], bills: [], journals: [], quotes: [], purchase_orders: [] };
      const like = "%" + q + "%";
      return {
        contacts: db.prepare("SELECT id, name, type FROM contacts WHERE client_id=? AND lower(name) LIKE ? ORDER BY name LIMIT 20").all(c.id, like),
        invoices: db.prepare("SELECT d.number, d.date, d.status, ct.name AS contact FROM documents d JOIN contacts ct ON ct.id=d.contact_id WHERE d.client_id=? AND d.kind='invoice' AND (lower(d.number) LIKE ? OR lower(ct.name) LIKE ? OR lower(d.memo) LIKE ?) ORDER BY d.date DESC LIMIT 20").all(c.id, like, like, like),
        bills: db.prepare("SELECT d.number, d.date, d.status, ct.name AS contact FROM documents d JOIN contacts ct ON ct.id=d.contact_id WHERE d.client_id=? AND d.kind='bill' AND (lower(d.number) LIKE ? OR lower(ct.name) LIKE ? OR lower(d.memo) LIKE ?) ORDER BY d.date DESC LIMIT 20").all(c.id, like, like, like),
        journals: db.prepare("SELECT entry_no, date, memo, status FROM journal_entries WHERE client_id=? AND (lower(memo) LIKE ? OR lower(reference) LIKE ? OR cast(entry_no as text) LIKE ?) ORDER BY date DESC LIMIT 20").all(c.id, like, like, like),
        quotes: db.prepare("SELECT q.number, q.date, q.status, ct.name AS contact FROM quotes q JOIN contacts ct ON ct.id=q.contact_id WHERE q.client_id=? AND (lower(q.number) LIKE ? OR lower(ct.name) LIKE ?) ORDER BY q.date DESC LIMIT 20").all(c.id, like, like),
        purchase_orders: db.prepare("SELECT p.number, p.date, p.status, ct.name AS contact FROM purchase_orders p JOIN contacts ct ON ct.id=p.contact_id WHERE p.client_id=? AND (lower(p.number) LIKE ? OR lower(ct.name) LIKE ?) ORDER BY p.date DESC LIMIT 20").all(c.id, like, like),
      };
    },
    money_transfer(clientRef, { date, amount, from_account, to_account, memo = "" }) {
      const c = clientRow(db, clientRef);
      checkDate(date || today()); date = date || today();
      const amt = Number(amount); if (!(amt > 0)) fail("Amount must be greater than zero");
      const draft = ledger.createDraft(c.id, { date, memo: memo || ("Transfer " + from_account + " → " + to_account), reference: "TRANSFER", lines: [{ account: to_account, description: memo || "Transfer in", debit: amt }, { account: from_account, description: memo || "Transfer out", credit: amt }] });
      return ledger.postEntry(c.id, draft.entry_no);
    },
    spend_money(clientRef, { date, amount, bank_account, expense_account, contact, memo = "" }) {
      const c = clientRow(db, clientRef);
      checkDate(date || today()); date = date || today();
      const amt = Number(amount); if (!(amt > 0)) fail("Amount must be greater than zero");
      const draft = ledger.createDraft(c.id, { date, memo: memo || (contact ? ("Payment · " + contact) : "Spend money"), reference: contact || "", lines: [{ account: expense_account, description: memo || "Spend money", debit: amt }, { account: bank_account, description: memo || "Spend money", credit: amt }] });
      return ledger.postEntry(c.id, draft.entry_no);
    },
    receive_money(clientRef, { date, amount, bank_account, income_account, contact, memo = "" }) {
      const c = clientRow(db, clientRef);
      checkDate(date || today()); date = date || today();
      const amt = Number(amount); if (!(amt > 0)) fail("Amount must be greater than zero");
      const draft = ledger.createDraft(c.id, { date, memo: memo || (contact ? ("Receipt · " + contact) : "Receive money"), reference: contact || "", lines: [{ account: bank_account, description: memo || "Receive money", debit: amt }, { account: income_account, description: memo || "Receive money", credit: amt }] });
      return ledger.postEntry(c.id, draft.entry_no);
    },
    /** Classify expense account as cost of sales by name (chart has no dedicated COS type). */
    _isCostOfSales(name, code) {
      const n = String(name || "").toLowerCase();
      return /cost of (sales|goods)|cogs|cost of goods sold/.test(n);
    },
    /** Cash-basis P&L from invoice/bill payments in the period, allocated to document line accounts. */
    profit_and_loss_cash(clientRef, { from, to } = {}) {
      const c = clientRow(db, clientRef);
      to = to || today();
      from = from || (to.slice(0, 4) + "-01-01");
      checkDate(from); checkDate(to);
      const incomeMap = new Map(), expenseMap = new Map();
      const bump = (map, code, name, amount) => {
        if (!amount) return;
        const key = String(code);
        const cur = map.get(key) || { code, account: name, amount: 0 };
        cur.amount = Math.round((cur.amount + amount) * 100) / 100;
        map.set(key, cur);
      };
      const docs = db.prepare("SELECT d.id, d.kind, d.number, (SELECT COALESCE(SUM(amount),0) FROM document_lines WHERE document_id=d.id) AS total_cents FROM documents d WHERE d.client_id=? AND d.status IN ('issued','void')").all(c.id);
      for (const doc of docs) {
        const pays = db.prepare("SELECT p.date, p.amount FROM document_payments p JOIN journal_entries e ON e.id = p.journal_entry_id WHERE p.document_id=? AND e.status='posted' AND NOT EXISTS (SELECT 1 FROM journal_entries r WHERE r.reverses_id=e.id AND r.status='posted') AND p.date>=? AND p.date<=?").all(doc.id, from, to);
        if (!pays.length || !doc.total_cents) continue;
        const lines = db.prepare("SELECT a.code, a.name, a.type, dl.amount FROM document_lines dl JOIN accounts a ON a.id=dl.account_id WHERE dl.document_id=?").all(doc.id);
        const total = doc.total_cents;
        for (const p of pays) {
          const pay = fromCents(p.amount);
          for (const l of lines) {
            const share = total ? (pay * (l.amount / total)) : 0;
            if (doc.kind === "invoice" && l.type === "income") bump(incomeMap, l.code, l.name, share);
            if (doc.kind === "bill" && l.type === "expense") bump(expenseMap, l.code, l.name, share);
          }
        }
      }
      const banks = db.prepare("SELECT id FROM accounts WHERE client_id=? AND type='asset' AND (code LIKE '10%' OR lower(name) LIKE '%bank%' OR lower(name) LIKE '%cash%') AND active=1").all(c.id).map((b) => b.id);
      if (banks.length) {
        const placeholders = banks.map(() => "?").join(",");
        const rows = db.prepare("SELECT je.id AS entry_id, je.date, jl.account_id, jl.debit, jl.credit, a.code, a.name, a.type FROM journal_lines jl JOIN journal_entries je ON je.id=jl.entry_id JOIN accounts a ON a.id=jl.account_id WHERE je.client_id=? AND je.status='posted' AND je.date>=? AND je.date<=? AND je.id IN (SELECT jl2.entry_id FROM journal_lines jl2 WHERE jl2.account_id IN (" + placeholders + "))").all(c.id, from, to, ...banks);
        const byEntry = new Map();
        for (const r of rows) {
          if (!byEntry.has(r.entry_id)) byEntry.set(r.entry_id, []);
          byEntry.get(r.entry_id).push(r);
        }
        for (const lines of byEntry.values()) {
          const bankLine = lines.some((l) => banks.includes(l.account_id));
          if (!bankLine) continue;
          const hasControl = lines.some((l) => /accounts receivable|accounts payable/i.test(l.name) || l.code === "1100" || l.code === "2000");
          if (hasControl) continue;
          for (const l of lines) {
            if (banks.includes(l.account_id)) continue;
            if (l.type === "income") bump(incomeMap, l.code, l.name, fromCents(l.credit || 0) - fromCents(l.debit || 0));
            if (l.type === "expense") bump(expenseMap, l.code, l.name, fromCents(l.debit || 0) - fromCents(l.credit || 0));
          }
        }
      }
      const income = [...incomeMap.values()].filter((r) => Math.abs(r.amount) >= 0.005).sort((a, b) => String(a.code).localeCompare(String(b.code)));
      const expensesAll = [...expenseMap.values()].filter((r) => Math.abs(r.amount) >= 0.005).sort((a, b) => String(a.code).localeCompare(String(b.code)));
      const cost_of_sales = expensesAll.filter((r) => api._isCostOfSales(r.account, r.code));
      const expenses = expensesAll.filter((r) => !api._isCostOfSales(r.account, r.code));
      const round2 = (n) => Math.round(n * 100) / 100;
      const total_income = round2(income.reduce((s, r) => s + r.amount, 0));
      const total_cost_of_sales = round2(cost_of_sales.reduce((s, r) => s + r.amount, 0));
      const total_expenses = round2(expenses.reduce((s, r) => s + r.amount, 0));
      const gross_profit = round2(total_income - total_cost_of_sales);
      const net_profit = round2(gross_profit - total_expenses);
      return {
        client: c.name, currency: c.currency, basis: "cash",
        period: { from, to },
        income, total_income,
        cost_of_sales, total_cost_of_sales, gross_profit,
        expenses, total_expenses, total_operating_expenses: total_expenses,
        net_profit,
        note: "Cash basis: income and expenses are taken from invoice and bill payments dated in the period (allocated across each document's lines), plus direct bank receipts and payments to income or expense accounts. Accrued invoices and bills that are not yet paid are excluded.",
      };
    },
    /** Direct-method cash flow with Operating / Investing / Financing sections. */
    cash_flow_statement(clientRef, { from, to } = {}) {
      const c = clientRow(db, clientRef);
      to = to || today();
      from = from || (to.slice(0, 4) + "-01-01");
      checkDate(from); checkDate(to);
      const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
      const banks = db.prepare("SELECT id, code, name FROM accounts WHERE client_id=? AND type='asset' AND (code LIKE '10%' OR lower(name) LIKE '%bank%' OR lower(name) LIKE '%cash%') AND active=1").all(c.id);
      const bankIds = new Set(banks.map((b) => b.id));
      const isBankAcct = (code, name, type, id) => bankIds.has(id) || (type === "asset" && (String(code).startsWith("10") || /bank|cash/i.test(name)));
      const classify = (code, name, type) => {
        const n = String(name || "").toLowerCase();
        const cde = String(code || "");
        if (type === "equity" || /^3/.test(cde) || /loan|borrow|mortgage|drawings|dividend|share capital|retained/.test(n)) return "financing";
        if (/^15/.test(cde) || /equipment|vehicle|furniture|fixed asset|investment|accumulat/.test(n)) return "investing";
        return "operating";
      };
      const buckets = {
        operating: { receipts: 0, payments: 0, detail: [] },
        investing: { receipts: 0, payments: 0, detail: [] },
        financing: { receipts: 0, payments: 0, detail: [] },
        transfers: 0,
      };
      if (banks.length) {
        const ids = [...bankIds];
        const ph = ids.map(() => "?").join(",");
        const lines = db.prepare("SELECT je.id AS entry_id, je.date, je.memo, jl.account_id, jl.debit, jl.credit, a.code, a.name, a.type FROM journal_lines jl JOIN journal_entries je ON je.id = jl.entry_id JOIN accounts a ON a.id = jl.account_id WHERE je.client_id=? AND je.status='posted' AND je.date>=? AND je.date<=? AND je.id IN (SELECT entry_id FROM journal_lines WHERE account_id IN (" + ph + ")) ORDER BY je.date, je.id, jl.line_no").all(c.id, from, to, ...ids);
        const byEntry = new Map();
        for (const r of lines) {
          if (!byEntry.has(r.entry_id)) byEntry.set(r.entry_id, []);
          byEntry.get(r.entry_id).push(r);
        }
        for (const entryLines of byEntry.values()) {
          const bankLines = entryLines.filter((l) => bankIds.has(l.account_id));
          const other = entryLines.filter((l) => !bankIds.has(l.account_id));
          const bankIn = bankLines.reduce((s, l) => s + fromCents(l.debit || 0), 0);
          const bankOut = bankLines.reduce((s, l) => s + fromCents(l.credit || 0), 0);
          const netBank = round2(bankIn - bankOut);
          if (!other.length) continue;
          if (other.every((l) => isBankAcct(l.code, l.name, l.type, l.account_id))) {
            buckets.transfers = round2(buckets.transfers + netBank);
            continue;
          }
          const otherWeight = other.reduce((s, l) => s + fromCents(l.debit || 0) + fromCents(l.credit || 0), 0) || 1;
          for (const l of other) {
            if (isBankAcct(l.code, l.name, l.type, l.account_id)) continue;
            const w = (fromCents(l.debit || 0) + fromCents(l.credit || 0)) / otherWeight;
            const share = round2(netBank * w);
            if (Math.abs(share) < 0.005) continue;
            const sec = classify(l.code, l.name, l.type);
            const b = buckets[sec];
            if (share > 0) {
              b.receipts = round2(b.receipts + share);
              b.detail.push({ account: l.code + " " + l.name, amount: share, side: "receipt" });
            } else {
              b.payments = round2(b.payments + Math.abs(share));
              b.detail.push({ account: l.code + " " + l.name, amount: -Math.abs(share), side: "payment" });
            }
          }
        }
      }
      const openDate = (() => {
        const d = new Date(from + "T00:00:00Z");
        d.setUTCDate(d.getUTCDate() - 1);
        return d.toISOString().slice(0, 10);
      })();
      const cashAt = (asOf) => {
        let total = 0;
        for (const b of banks) {
          const row = db.prepare("SELECT COALESCE(SUM(jl.debit - jl.credit),0) AS bal FROM journal_lines jl JOIN journal_entries je ON je.id=jl.entry_id WHERE je.client_id=? AND je.status='posted' AND jl.account_id=? AND je.date<=?").get(c.id, b.id, asOf);
          total += fromCents(row.bal);
        }
        return round2(total);
      };
      const opening = cashAt(openDate);
      const closing = cashAt(to);
      const net_operating = round2(buckets.operating.receipts - buckets.operating.payments);
      const net_investing = round2(buckets.investing.receipts - buckets.investing.payments);
      const net_financing = round2(buckets.financing.receipts - buckets.financing.payments);
      const net_increase = round2(net_operating + net_investing + net_financing);
      const difference = round2(closing - (opening + net_increase));
      return {
        client: c.name, currency: c.currency, from, to, open_date: openDate,
        operating: { receipts: buckets.operating.receipts, payments: buckets.operating.payments, net: net_operating, detail: buckets.operating.detail },
        investing: { receipts: buckets.investing.receipts, payments: buckets.investing.payments, net: net_investing, detail: buckets.investing.detail },
        financing: { receipts: buckets.financing.receipts, payments: buckets.financing.payments, net: net_financing, detail: buckets.financing.detail },
        transfers_net: buckets.transfers,
        opening_cash: opening,
        net_increase,
        closing_cash: closing,
        difference,
        reconciled: Math.abs(difference) < 0.005,
      };
    },
    list_budgets(clientRef, { period } = {}) {
      const c = clientRow(db, clientRef);
      db.exec("CREATE TABLE IF NOT EXISTS budgets (id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE, account_code TEXT NOT NULL, period TEXT NOT NULL, amount REAL NOT NULL DEFAULT 0, UNIQUE (client_id, account_code, period))");
      let rows = db.prepare("SELECT * FROM budgets WHERE client_id=? ORDER BY period, account_code").all(c.id);
      if (period) rows = rows.filter((r) => r.period === period || String(r.period).startsWith(String(period)));
      return { client: c.name, currency: c.currency, budgets: rows };
    },
    upsert_budget(clientRef, { account_code, period, amount } = {}) {
      const c = clientRow(db, clientRef);
      db.exec("CREATE TABLE IF NOT EXISTS budgets (id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE, account_code TEXT NOT NULL, period TEXT NOT NULL, amount REAL NOT NULL DEFAULT 0, UNIQUE (client_id, account_code, period))");
      account_code = String(account_code || "").trim();
      period = String(period || "").trim();
      if (!account_code || !period) fail("account_code and period are required");
      if (!/^\d{4}(-\d{2})?$/.test(period)) fail("period must be YYYY or YYYY-MM");
      amount = Number(amount);
      if (!Number.isFinite(amount)) fail("amount must be a number");
      db.prepare("INSERT INTO budgets (client_id, account_code, period, amount) VALUES (?,?,?,?) ON CONFLICT(client_id, account_code, period) DO UPDATE SET amount=excluded.amount").run(c.id, account_code, period, amount);
      return api.list_budgets(c.id, { period });
    },
    delete_budget(clientRef, { account_code, period } = {}) {
      const c = clientRow(db, clientRef);
      db.exec("CREATE TABLE IF NOT EXISTS budgets (id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE, account_code TEXT NOT NULL, period TEXT NOT NULL, amount REAL NOT NULL DEFAULT 0, UNIQUE (client_id, account_code, period))");
      db.prepare("DELETE FROM budgets WHERE client_id=? AND account_code=? AND period=?").run(c.id, String(account_code || ""), String(period || ""));
      return { deleted: true };
    },
    list_saved_reports(clientRef, { status } = {}) {
      const c = clientRow(db, clientRef);
      db.exec("CREATE TABLE IF NOT EXISTS saved_reports (id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE, name TEXT NOT NULL, tab TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'custom', payload TEXT NOT NULL DEFAULT '{}', saved_at TEXT NOT NULL DEFAULT (datetime('now')))");
      let rows = db.prepare("SELECT * FROM saved_reports WHERE client_id=? ORDER BY id DESC").all(c.id);
      if (status) rows = rows.filter((r) => r.status === status);
      return rows.map((r) => {
        let payload = {};
        try { payload = JSON.parse(r.payload || "{}"); } catch {}
        return { id: r.id, name: r.name, tab: r.tab, status: r.status, saved_at: r.saved_at, ...payload };
      });
    },
    save_saved_report(clientRef, entry = {}) {
      const c = clientRow(db, clientRef);
      db.exec("CREATE TABLE IF NOT EXISTS saved_reports (id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE, name TEXT NOT NULL, tab TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'custom', payload TEXT NOT NULL DEFAULT '{}', saved_at TEXT NOT NULL DEFAULT (datetime('now')))");
      const name = String(entry.name || "").trim();
      const tab = String(entry.tab || "").trim();
      if (!name || !tab) fail("name and tab are required");
      let status = String(entry.status || "custom").toLowerCase();
      if (status === "draft") status = "drafts";
      if (!["custom", "drafts", "published", "archived"].includes(status)) status = "custom";
      const payload = JSON.stringify({ from: entry.from || null, to: entry.to || null, compare: entry.compare || "none", mode: entry.mode || "accrual", filter: entry.filter || "", account: entry.account || "" });
      const { lastInsertRowid } = db.prepare("INSERT INTO saved_reports (client_id, name, tab, status, payload, saved_at) VALUES (?,?,?,?,?,datetime('now'))").run(c.id, name, tab, status, payload);
      return api.list_saved_reports(c.id).find((r) => r.id === Number(lastInsertRowid));
    },
    delete_saved_report(clientRef, id) {
      const c = clientRow(db, clientRef);
      db.exec("CREATE TABLE IF NOT EXISTS saved_reports (id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE, name TEXT NOT NULL, tab TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'custom', payload TEXT NOT NULL DEFAULT '{}', saved_at TEXT NOT NULL DEFAULT (datetime('now')))");
      db.prepare("DELETE FROM saved_reports WHERE client_id=? AND id=?").run(c.id, Number(id));
      return { deleted: true };
    },

    journal_report(clientRef, { from, to } = {}) {
      const c = clientRow(db, clientRef);
      const entries = ledger.listEntries(c.id, { from, to, status: "posted", limit: 2000 });
      return { client: c.name, currency: c.currency, from: from || null, to: to || null, entries };
    },
    setup_guide_status(clientRef) {
      const c = clientRow(db, clientRef);
      const hasBankLines = !!db.prepare("SELECT 1 FROM bank_statement_lines WHERE client_id=? LIMIT 1").get(c.id);
      const hasInvoice = !!db.prepare("SELECT 1 FROM documents WHERE client_id=? AND kind='invoice' LIMIT 1").get(c.id);
      const hasIssuedInvoice = !!db.prepare("SELECT 1 FROM documents WHERE client_id=? AND kind='invoice' AND status='issued' LIMIT 1").get(c.id);
      const hasBill = !!db.prepare("SELECT 1 FROM documents WHERE client_id=? AND kind='bill' LIMIT 1").get(c.id);
      const hasContact = !!db.prepare("SELECT 1 FROM contacts WHERE client_id=? LIMIT 1").get(c.id);
      const hasJournal = !!db.prepare("SELECT 1 FROM journal_entries WHERE client_id=? AND status='posted' LIMIT 1").get(c.id);
      const steps = [
        { id: "welcome", title: "Welcome to JournalBot", done: true, detail: "Your books are ready for this client.", jump: "dashboard" },
        { id: "bank", title: "Connect your bank", done: hasBankLines, detail: "Paste statement lines to start reconciling.", jump: "bank" },
        { id: "invoice", title: "Send invoices", done: hasIssuedInvoice, detail: hasInvoice ? "Issue a draft invoice to post it to the books." : "Create your first sales invoice.", jump: "invoices" },
        { id: "bills", title: "Upload bills", done: hasBill, detail: "Add supplier bills to track payables.", jump: "bills" },
        { id: "contacts", title: "Add contacts", done: hasContact, detail: "Customers and suppliers for invoices and bills.", jump: "contacts_all" },
        { id: "journal", title: "Post a journal", done: hasJournal, detail: "Manual journals stay draft until you post them.", jump: "journal" },
        { id: "coa", title: "Review chart of accounts", done: true, detail: "A Hong Kong starter chart is already in place.", jump: "coa" },
        { id: "reports", title: "Run a report", done: hasJournal, detail: "Profit and loss and balance sheet use posted entries.", jump: "reports_home" },
      ];
      return { client: c.name, completed: steps.filter((s) => s.done).length, total: steps.length, steps };
    },
  };
  return api;
}

