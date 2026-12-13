#!/usr/bin/env node
// One-time data migration script: SQLite (accounting.db + users.db) -> PostgreSQL 16.
// Usage: DATABASE_URL=postgres://... node scripts/migrate-sqlite-to-pg.mjs [accounting.db] [users.db]
import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { openPgDb } from "../accounting/pg-adapter.js";

const ACCOUNTING_DB = process.argv[2] || process.env.JOURNALBOT_DB || "/data/journalbot/accounting.db";
const USERS_DB = process.argv[3] || process.env.JOURNALBOT_USERS_DB || "/data/journalbot/users.db";

const AUTH_TABLES = ["users", "sessions", "login_attempts", "user_clients", "ai_presets", "ai_prompts", "site_settings"];
const ACCOUNTING_TABLES = [
  "clients", "accounts", "journal_entries", "journal_lines",
  "contacts", "contact_people", "contact_groups", "contact_group_members", "contact_archive",
  "documents", "document_lines", "document_payments",
  "contact_advances", "advance_allocations", "payment_overpayments", "overpayment_allocations",
  "bank_statement_lines", "bank_matches", "bank_match_allocations",
  "bank_rules", "bank_rule_conditions", "bank_rule_lines",
  "asset_types", "fixed_assets", "depreciation_runs", "depreciation_run_lines",
  "org_settings", "tax_rates", "tax_components", "tax_returns",
  "currencies", "fx_rates", "tracking_categories", "tracking_options", "products",
  "quotes", "quote_lines", "purchase_orders", "purchase_order_lines",
  "credit_notes", "credit_note_lines", "credit_allocations",
  "projects", "project_tasks", "time_entries", "project_expenses", "project_documents", "project_staff", "staff_cost_rates",
  "expenses", "repeating_schedules", "homepage_widgets", "budgets", "saved_reports",
  "audit_notes", "action_audit_log", "whatsapp_contacts", "whatsapp_requests",
  "file_folders", "client_files", "record_file_links", "document_change_history",
];

async function copyTable(sqlite, pgDb, table) {
  const exists = sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table);
  if (!exists) return 0;
  const rows = sqlite.prepare(`SELECT * FROM "${table}"`).all();
  if (!rows.length) return 0;
  const pgCols = new Set((await pgDb.all(
    "SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = ?",
    table,
  )).map((r) => r.column_name));
  const cols = Object.keys(rows[0]).filter((c) => pgCols.has(c));
  if (!cols.length) return 0;
  const placeholders = cols.map(() => "?").join(",");
  const sql = `INSERT INTO "${table}" (${cols.map((c) => `"${c}"`).join(",")}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`;
  for (const row of rows) {
    await pgDb.run(sql, ...cols.map((c) => row[c]));
  }
  if (pgCols.has("id")) {
    const seq = (await pgDb.get("SELECT pg_get_serial_sequence(?, 'id') AS s", table))?.s;
    if (seq) {
      await pgDb.exec(`SELECT setval('${seq}', COALESCE((SELECT MAX(id) FROM "${table}"), 1))`);
    }
  }
  return rows.length;
}

async function main() {
  const pgDb = await openPgDb();
  try {
    await pgDb.tx(async () => {
      if (existsSync(USERS_DB)) {
        const udb = new DatabaseSync(USERS_DB, { readOnly: true });
        for (const t of AUTH_TABLES) {
          const n = await copyTable(udb, pgDb, t);
          if (n) console.log(`  migrated ${t}: ${n} row(s)`);
        }
        udb.close();
      }
      if (existsSync(ACCOUNTING_DB)) {
        const adb = new DatabaseSync(ACCOUNTING_DB, { readOnly: true });
        for (const t of ACCOUNTING_TABLES) {
          const n = await copyTable(adb, pgDb, t);
          if (n) console.log(`  migrated ${t}: ${n} row(s)`);
        }
        adb.close();
      }
    });
    console.log("SQLite -> PostgreSQL migration completed successfully.");
  } finally {
    await pgDb.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
