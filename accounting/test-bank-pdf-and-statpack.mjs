import assert from "node:assert/strict";
import { openDb } from "./db.js";
import { Ledger } from "./ledger.js";
import { parseBankStatementText } from "./bank-pdf-parser.mjs";
import { computeHkStatPack, saveHkStatPackMeta, buildHkStatPackPdf } from "./hk-statpack.mjs";

// 1. Test Bank Statement PDF parser (HSBC HK layout with running balance verification)
const sampleHsbc = `
HSBC Commercial Banking
Account Number: 808-123456-838   HKD Current Account
Statement Period: 01 Apr 2025 to 30 Apr 2025

Date        Description                               Withdrawal      Deposit         Balance
01 Apr      BALANCE BROUGHT FORWARD                                                  100,000.00
03 Apr      FPS IN CUSTOMER RECEIPT REF INV001                       25,000.00       125,000.00
10 Apr      AUTOPAY OFFICE RENT APR 2025              18,000.00                      107,000.00
15 Apr      MPF CONTRIBUTION MAR 2025                  3,000.00                      104,000.00
28 Apr      BANK INTEREST PAID                                           12.50       104,012.50
30 Apr      BALANCE CARRIED FORWARD                                                  104,012.50
`;

const parsed = parseBankStatementText(sampleHsbc, "HSBC_202504.pdf");
assert.equal(parsed.bank_name, "HSBC HK");
assert.equal(parsed.currency, "HKD");
assert.equal(parsed.account_number, "808-123456-838");
assert.equal(parsed.opening_balance, 100000);
assert.equal(parsed.closing_balance, 104012.5);
assert.equal(parsed.total_in, 25012.5);
assert.equal(parsed.total_out, 21000);
assert.equal(parsed.balanced, true);
assert.equal(parsed.variance, 0);
assert.equal(parsed.lines.length, 4);
assert.equal(parsed.lines[0].date, "2025-04-03");
assert.equal(parsed.lines[0].money_in, 25000);
assert.equal(parsed.lines[1].money_out, 18000);

// 1b. Real HSBC Business Direct multi-sub-account statement (HKD Current + HKD Savings + multi-line txn + 2023 notice)
const sampleHsbcMulti = `
HSBC Business Direct Statement
Number : 454-364209-838
Page 1 of 2
9 February 2024
From 11 December 2023, to standardise audit confirmation requests...

HSBC Business Direct HKD Current
Date          Transaction Details                                  Deposit      Withdrawal       Balance
11 Jan        B/F BALANCE                                                                     105,807.41
15 Jan        CHEQUE     409130                                                 100,000.00      5,807.41
8 Feb         GRAND B P A D CO LD
              N20890839866(08FEB24)                              31,765.70                     37,573.11

Total No. of Deposits: 1   Total No. of Withdrawals: 1

HSBC Business Direct HKD Savings
Date          Transaction Details                                  Deposit      Withdrawal       Balance
11 Jan        B/F BALANCE                                                                      29,299.30
27 Jan        CREDIT INTEREST                                        21.05                     29,320.35

Total No. of Deposits: 1   Total No. of Withdrawals: 0

Special Privileges
Thank you for maintaining your average Total Relationship Balance at $6,139,137.24 from 1 Nov 2023 to 31 Jan 2024.
`;
const parsedMulti = parseBankStatementText(sampleHsbcMulti, "2024-2.pdf");
assert.equal(parsedMulti.sections.length, 2);
assert.equal(parsedMulti.sections[0].name, "HSBC Business Direct HKD Current");
assert.equal(parsedMulti.sections[0].opening_balance, 105807.41);
assert.equal(parsedMulti.sections[0].total_in, 31765.7);
assert.equal(parsedMulti.sections[0].total_out, 100000);
assert.equal(parsedMulti.sections[0].closing_balance, 37573.11);
assert.equal(parsedMulti.sections[0].balanced, true);
assert.equal(parsedMulti.sections[0].lines.length, 2);
assert.equal(parsedMulti.sections[0].lines[0].date, "2024-01-15");
assert.equal(parsedMulti.sections[0].lines[1].date, "2024-02-08");
assert.equal(parsedMulti.sections[0].lines[1].money_in, 31765.7);
assert.equal(parsedMulti.sections[1].name, "HSBC Business Direct HKD Savings");
assert.equal(parsedMulti.sections[1].opening_balance, 29299.3);
assert.equal(parsedMulti.sections[1].total_in, 21.05);
assert.equal(parsedMulti.sections[1].closing_balance, 29320.35);
assert.equal(parsedMulti.sections[1].balanced, true);
assert.equal(parsedMulti.sections[1].lines[0].description, "CREDIT INTEREST");
assert.equal(parsedMulti.balanced, true);
assert.equal(parsedMulti.variance, 0);

// 2. Test HKSAR Statutory FS & BIR51 Profits Tax Pack against PostgreSQL
const db = await openDb();
const ledger = new Ledger(db);
const tag = `StatPackTest_${Date.now()}`;
const client = await ledger.createClient({ name: tag, currency: "HKD" });

try {
  // Post revenue & expenses for FY 2025/26 (2025-04-01 to 2026-03-31)
  const je1 = await ledger.createDraft(client.id, {
    date: "2025-09-15",
    memo: "FY26 service revenue",
    lines: [
      { account: "1010", debit: 500000 },
      { account: "4000", credit: 500000 },
    ],
  });
  await ledger.postEntry(client.id, je1.entry_no);
  const je2 = await ledger.createDraft(client.id, {
    date: "2026-02-20",
    memo: "FY26 rent expense",
    lines: [
      { account: "5100", debit: 200000 },
      { account: "1010", credit: 200000 },
    ],
  });
  await ledger.postEntry(client.id, je2.entry_no);

  // Save statutory metadata: Loss B/F = 100,000, Exempt Interest = 0, Two-Tiered = true
  // PBT = 300,000 -> Adjusted = 300,000 -> Less Loss B/F 100,000 -> Net Assessable = 200,000
  // Tax @ 8.25% = 16,500
  await saveHkStatPackMeta(db, client.id, {
    legal_name: "Grand Bridge Statutory Test Limited",
    cr_number: "1234567",
    br_number: "76543210-000",
    directors: "LAM TO MAN",
    auditor_firm: "ABC & Co. CPA (Practising)",
    tax_loss_bf: 100000,
    two_tiered_tax: true,
  });

  const pack = await computeHkStatPack(ledger, { client: client.id, from: "2025-04-01", to: "2026-03-31" });
  assert.equal(pack.bir51_computation.profit_before_tax, 300000);
  assert.equal(pack.bir51_computation.loss_brought_forward, 100000);
  assert.equal(pack.bir51_computation.loss_utilised, 100000);
  assert.equal(pack.bir51_computation.net_assessable_profit, 200000);
  assert.equal(pack.bir51_computation.loss_carried_forward, 0);
  assert.equal(pack.bir51_computation.tax_tier1_825, 16500);
  assert.equal(pack.bir51_computation.tax_payable, 16500);
  assert.equal(pack.balance_sheet.balanced, true);

  const pdf = await buildHkStatPackPdf(pack);
  assert.ok(Buffer.isBuffer(pdf) && pdf.length > 1500, "PDF buffer should be non-trivial");
  assert.equal(pdf.subarray(0, 5).toString("ascii"), "%PDF-");

  console.log("test-bank-pdf-and-statpack.mjs: ALL PASSED");
} finally {
  // Clean up test client safely
  await db.exec(`SET session_replication_role = 'replica'`);
  await db.run("DELETE FROM ops_settings WHERE key=?", `hk_statpack_meta:${client.id}`);
  await db.run("DELETE FROM journal_lines WHERE entry_id IN (SELECT id FROM journal_entries WHERE client_id=?)", client.id);
  await db.run("DELETE FROM journal_entries WHERE client_id=?", client.id);
  await db.run("DELETE FROM accounts WHERE client_id=?", client.id);
  await db.run("DELETE FROM clients WHERE id=?", client.id);
  await db.exec(`SET session_replication_role = 'origin'`);
  await db.close();
}
