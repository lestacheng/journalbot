// JournalBot accounting storage: one SQLite file (node:sqlite, built into Node 24+).
// Money is stored in cents (integers) so totals never drift.
// Schema changes are additive only (CREATE TABLE IF NOT EXISTS), so an existing accounting.db keeps working.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { ensureAccountingUpgrade } from "./accounting_upgrade.js";

export const ACCOUNT_TYPES = ["asset", "liability", "equity", "income", "expense"];

export function openDb(file = process.env.JOURNALBOT_DB || "/data/journalbot/accounting.db") {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  if (file !== ":memory:") db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      currency TEXT NOT NULL DEFAULT 'HKD',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('asset','liability','equity','income','expense')),
      active INTEGER NOT NULL DEFAULT 1,
      UNIQUE (client_id, code)
    );
    CREATE TABLE IF NOT EXISTS journal_entries (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      entry_no INTEGER NOT NULL,
      date TEXT NOT NULL,
      memo TEXT NOT NULL DEFAULT '',
      reference TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','posted','void')),
      reverses_id INTEGER REFERENCES journal_entries(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      posted_at TEXT,
      UNIQUE (client_id, entry_no)
    );
    CREATE TABLE IF NOT EXISTS journal_lines (
      id INTEGER PRIMARY KEY,
      entry_id INTEGER NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
      line_no INTEGER NOT NULL,
      account_id INTEGER NOT NULL REFERENCES accounts(id),
      description TEXT NOT NULL DEFAULT '',
      debit INTEGER NOT NULL DEFAULT 0 CHECK (debit >= 0),
      credit INTEGER NOT NULL DEFAULT 0 CHECK (credit >= 0),
      CHECK (NOT (debit > 0 AND credit > 0))
    );

    -- Customers and suppliers of each client.
    CREATE TABLE IF NOT EXISTS contacts (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('customer','supplier','both')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (client_id, name)
    );
    -- Sales invoices (kind 'invoice') and supplier bills (kind 'bill').
    -- status: draft -> issued -> void. Issuing posts journal_entry_id; voiding posts void_entry_id (a reversal).
    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK (kind IN ('invoice','bill')),
      number TEXT NOT NULL,
      contact_id INTEGER NOT NULL REFERENCES contacts(id),
      date TEXT NOT NULL,
      due_date TEXT,
      memo TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','void')),
      control_account_id INTEGER REFERENCES accounts(id),
      journal_entry_id INTEGER REFERENCES journal_entries(id),
      void_entry_id INTEGER REFERENCES journal_entries(id),
      void_date TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      issued_at TEXT,
      UNIQUE (client_id, kind, number)
    );
    CREATE TABLE IF NOT EXISTS document_lines (
      id INTEGER PRIMARY KEY,
      document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      line_no INTEGER NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      account_id INTEGER NOT NULL REFERENCES accounts(id),
      amount INTEGER NOT NULL CHECK (amount > 0),
      quantity REAL NOT NULL DEFAULT 1,
      unit_amount REAL NOT NULL DEFAULT 0
    );
    -- Money received from customers (invoice) or paid to suppliers (bill). Each payment posts a journal entry.
    CREATE TABLE IF NOT EXISTS document_payments (
      id INTEGER PRIMARY KEY,
      document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      amount INTEGER NOT NULL CHECK (amount > 0),
      bank_account_id INTEGER NOT NULL REFERENCES accounts(id),
      reference TEXT NOT NULL DEFAULT '',
      journal_entry_id INTEGER NOT NULL REFERENCES journal_entries(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    -- Lines copied from the bank's statement, for one bank account in the books.
    CREATE TABLE IF NOT EXISTS bank_statement_lines (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      bank_account_id INTEGER NOT NULL REFERENCES accounts(id),
      date TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      reference TEXT NOT NULL DEFAULT '',
      money_in INTEGER NOT NULL DEFAULT 0 CHECK (money_in >= 0),
      money_out INTEGER NOT NULL DEFAULT 0 CHECK (money_out >= 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK ((money_in > 0) <> (money_out > 0))
    );
    -- A statement line matched to a posted journal line on the same bank account (one-to-one).
    CREATE TABLE IF NOT EXISTS bank_matches (
      id INTEGER PRIMARY KEY,
      statement_line_id INTEGER NOT NULL UNIQUE REFERENCES bank_statement_lines(id) ON DELETE CASCADE,
      journal_line_id INTEGER NOT NULL UNIQUE REFERENCES journal_lines(id) ON DELETE CASCADE,
      method TEXT NOT NULL DEFAULT 'manual' CHECK (method IN ('manual','auto')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS standalone_advances (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id),
      contact_id INTEGER NOT NULL REFERENCES contacts(id),
      kind TEXT NOT NULL CHECK(kind IN ('invoice','bill')),
      date TEXT NOT NULL,
      amount INTEGER NOT NULL CHECK(amount > 0),
      journal_entry_id INTEGER NOT NULL REFERENCES journal_entries(id),
      reference TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS advance_allocations (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id),
      advance_id INTEGER NOT NULL REFERENCES standalone_advances(id),
      document_id INTEGER NOT NULL REFERENCES documents(id),
      amount INTEGER NOT NULL CHECK(amount > 0),
      allocation_date TEXT NOT NULL,
      removal_date TEXT
    );
    CREATE TABLE IF NOT EXISTS payment_overpayments (
      id INTEGER PRIMARY KEY,
      payment_id INTEGER NOT NULL UNIQUE REFERENCES document_payments(id),
      amount INTEGER NOT NULL CHECK(amount > 0)
    );
    CREATE TABLE IF NOT EXISTS overpayment_allocations (
      id INTEGER PRIMARY KEY,
      client_id INTEGER NOT NULL REFERENCES clients(id),
      overpayment_id INTEGER NOT NULL REFERENCES payment_overpayments(id),
      document_id INTEGER NOT NULL REFERENCES documents(id),
      amount INTEGER NOT NULL CHECK(amount > 0),
      allocation_date TEXT NOT NULL,
      removal_date TEXT
    );
  `);
  try { ensureAccountingUpgrade(db, { dbFile: file }); } catch (e) { console.error("accounting upgrade:", e.message); }
  return db;
}

// Default chart of accounts for a small Hong Kong business.
export const DEFAULT_CHART = [
  ["1000", "Cash on hand", "asset"],
  ["1010", "Bank - current account", "asset"],
  ["1020", "Bank - savings account", "asset"],
  ["1100", "Accounts receivable", "asset"],
  ["1200", "Prepayments", "asset"],
  ["1500", "Office equipment", "asset"],
  ["1510", "Accumulated depreciation", "asset"],
  ["2000", "Accounts payable", "liability"],
  ["2100", "Accrued expenses", "liability"],
  ["2200", "Credit card payable", "liability"],
  ["2300", "Profits tax payable", "liability"],
  ["2310", "Sales tax / GST control", "liability"],
  ["3000", "Share capital", "equity"],
  ["3100", "Retained earnings", "equity"],
  ["3200", "Drawings / dividends", "equity"],
  ["4000", "Service income", "income"],
  ["4100", "Sales income", "income"],
  ["4900", "Other income", "income"],
  ["5000", "Salaries and wages", "expense"],
  ["5010", "MPF contributions", "expense"],
  ["5100", "Rent", "expense"],
  ["5200", "Utilities", "expense"],
  ["5300", "Office expenses", "expense"],
  ["5400", "Professional fees", "expense"],
  ["5500", "Bank charges", "expense"],
  ["5600", "Depreciation", "expense"],
  ["5700", "Profits tax expense", "expense"],
  ["5900", "Sundry expenses", "expense"],
];
