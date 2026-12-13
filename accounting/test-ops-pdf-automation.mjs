import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "./db.js";
import { Ledger } from "./ledger.js";
import { Trade } from "./trade.js";
import { createBooksModules } from "./books-modules.js";
import {
  getAllOpsConfig, updateBackupConfig, updateAutomationConfig, updateSmtpConfig,
  runBackupNow, listBackups, runRestoreDrill, runScheduledAutomation, listJobRuns,
} from "./ops-scheduler.mjs";
import { buildInvoicePdf, buildStatementPdf, buildFinancialReportPdf } from "./pdf-generator.mjs";

const tmp = mkdtempSync(join(tmpdir(), "jb-ops-test-"));
const db = await openDb(":memory:");

try {
  const ledger = new Ledger(db);
  const trade = new Trade(ledger);
  const books = createBooksModules(ledger);
  const client = await ledger.createClient("Ops Test Co", { currency: "HKD" });

  // 1. Ops config persistence & SMTP password masking
  await updateBackupConfig(db, { enabled: true, frequency: "daily", time_hm: "03:30", retention_days: 14, backup_dir: join(tmp, "backups") });
  await updateAutomationConfig(db, { enabled: true, repeating_enabled: true, auto_reverse_enabled: true, time_hm: "00:30" });
  await updateSmtpConfig(db, { enabled: true, host: "smtp.example.com", port: 587, user: "bot@example.com", password: "super-secret-password", from_email: "billing@example.com" });

  const cfg = await getAllOpsConfig(db);
  assert.equal(cfg.backup.retention_days, 14);
  assert.equal(cfg.automation.time_hm, "00:30");
  assert.equal(cfg.smtp.has_password, true);
  assert.equal("pass_enc" in cfg.smtp, false, "Encrypted SMTP password must not leak in config response");

  // 2. Online PostgreSQL Backup + Restore Drill
  const bk = await runBackupNow(db, { dataDir: tmp, schema: db.schema });
  assert.equal(bk.status, "ok");
  const listed = listBackups(join(tmp, "backups"));
  assert.equal(listed.length, 1);
  assert.equal(listed[0].name, bk.name);

  const drill = await runRestoreDrill(db, bk.name);
  assert.equal(drill.verified, true);
  assert.ok(drill.toc_entries > 0, "pg_restore --list should find PostgreSQL objects");

  // 3. Scheduled Automation Runner: Auto-Reversal + Repeating Invoice (and idempotency)
  const je = await ledger.createDraft(client.id, {
    date: "2027-03-31",
    memo: "Month-end accrual",
    auto_reverse_date: "2027-04-01",
    lines: [
      { account: "5300", debit: 1000, description: "Accrued expense" },
      { account: "2000", credit: 1000, description: "Accrued payable" },
    ],
  });
  await ledger.postEntry(client.id, je.entry_no);

  await trade.addContact(client.id, { name: "Acme Client", type: "customer" });
  await books.add_repeating(client.id, {
    kind: "invoice",
    name: "Monthly Retainer",
    every_n: 1,
    unit: "month",
    next_date: "2027-04-01",
    payload: {
      customer: "Acme Client",
      memo: "Monthly retainer fee",
      lines: [{ description: "Retainer", account: "4000", amount: 5000 }],
    },
  });

  const run1 = await runScheduledAutomation(ledger, { asOf: "2027-04-01", repeating: true, autoReverse: true });
  assert.equal(run1.reversed.length, 1, "Should auto-reverse 1 due journal");
  assert.equal(run1.generated.length, 1, "Should generate 1 due repeating invoice");

  // Second run on same date must be idempotent
  const run2 = await runScheduledAutomation(ledger, { asOf: "2027-04-01", repeating: true, autoReverse: true });
  assert.equal(run2.reversed.length, 0, "Must not double-reverse");
  assert.equal(run2.generated.length, 0, "Must not double-generate repeating invoice");

  const runs = await listJobRuns(db, 10);
  assert.ok(runs.length >= 4, "Should record backup, restore drill, and automation runs");

  // 4. Client-Ready PDF Generation (Invoice, Statement, Financial Report)
  const invPdf = await buildInvoicePdf({
    org: { legal_name: "Ops Test Co Ltd", address: "Central, HK" },
    client,
    invoice: {
      number: "INV-0001", status: "issued", date: "2026-04-01", due_date: "2026-04-30",
      contact: "Acme Client", currency: "HKD", total: 5000, outstanding: 5000,
      lines: [{ description: "Monthly Retainer", account: "4000", amount: 5000, tax_amount: 0 }],
    },
  });
  assert.equal(invPdf.subarray(0, 5).toString("utf8"), "%PDF-");
  assert.ok(invPdf.length > 800);

  const stmtPdf = await buildStatementPdf({
    org: { legal_name: "Ops Test Co Ltd" },
    client,
    customer: "Acme Client",
    asOf: "2026-04-15",
    items: [{ number: "INV-0001", date: "2026-04-01", due_date: "2026-04-30", total: 5000, paid: 0, outstanding: 5000 }],
    totalOutstanding: 5000,
  });
  assert.equal(stmtPdf.subarray(0, 5).toString("utf8"), "%PDF-");

  const plPdf = await buildFinancialReportPdf({
    org: { legal_name: "Ops Test Co Ltd" },
    client,
    title: "PROFIT & LOSS",
    subtitle: "2026-01-01 to 2026-04-30",
    sections: [
      { title: "Income", rows: [{ code: "4000", name: "Sales", amount: 5000 }], totalLabel: "Total Income", totalValue: 5000 },
      { title: "Expenses", rows: [{ code: "5300", name: "Office", amount: 1000 }], totalLabel: "Total Expenses", totalValue: 1000 },
    ],
    summaryRows: [{ label: "Net Profit / (Loss)", value: 4000 }],
  });
  assert.equal(plPdf.subarray(0, 5).toString("utf8"), "%PDF-");

  console.log("Ops backup, restore drill, scheduled automation, and PDF tests passed.");
} finally {
  await db.close({ dropSchema: true });
  rmSync(tmp, { recursive: true, force: true });
}
