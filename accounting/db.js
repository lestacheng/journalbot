// JournalBot accounting storage: PostgreSQL 16 (via pg-adapter.js).
// Money is stored in BIGINT cents so totals never drift.
import { openPgDb } from "./pg-adapter.js";

export const ACCOUNT_TYPES = ["asset", "liability", "equity", "income", "expense"];

/**
 * Open the PostgreSQL database for accounting.
 * Passing ":memory:" or { ephemeral: true } creates an isolated temporary PostgreSQL schema for tests.
 */
export async function openDb(arg = {}) {
  let opts = {};
  if (arg === ":memory:") {
    const schema = `test_acc_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
    opts = { connectionString: process.env.DATABASE_URL, schema };
  } else if (typeof arg === "string") {
    opts = {
      connectionString: arg.startsWith("postgres") ? arg : process.env.DATABASE_URL,
      schema: process.env.JOURNALBOT_PG_SCHEMA || null,
    };
  } else if (arg && typeof arg === "object") {
    opts = {
      connectionString: arg.connectionString || process.env.DATABASE_URL,
      schema: arg.schema || process.env.JOURNALBOT_PG_SCHEMA || null,
    };
  }
  return openPgDb(opts);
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
];
