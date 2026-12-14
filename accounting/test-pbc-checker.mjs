import assert from "node:assert/strict";
import { resolveFyRange, buildExpectedMonths, evaluateBankContinuity, inferBucketFromFilename } from "./pbc-checker.mjs";

// 1. FY range & 13 expected months (12 FY + 1 post-YE)
const fy = resolveFyRange("2026-03-31", "03-31");
assert.equal(fy.fy_start, "2025-04-01");
assert.equal(fy.fy_end, "2026-03-31");

const months = buildExpectedMonths(fy.fy_start, fy.fy_end);
assert.equal(months.length, 13);
assert.equal(months[0].ym, "2025-04");
assert.equal(months[11].ym, "2026-03");
assert.equal(months[11].is_post_ye, false);
assert.equal(months[12].ym, "2026-04");
assert.equal(months[12].is_post_ye, true);

// 2. Bucket inference from filenames
assert.equal(inferBucketFromFilename("2025-04.pdf"), "bank_cash");
assert.equal(inferBucketFromFilename("HSBC_Statement_May2025.pdf"), "bank_cash");
assert.equal(inferBucketFromFilename("Grand Bridge Tax computation FY26 v1.pdf"), "prior_audit_tax");
assert.equal(inferBucketFromFilename("2026 GBP - IR56B.pdf"), "expenses_payroll");
assert.equal(inferBucketFromFilename("NAR1_2025.pdf"), "statutory");
assert.equal(inferBucketFromFilename("Sales_Invoice_001.pdf"), "revenue");

// 3. Bank Continuity: 13 continuous months (0.00 variance)
let bal = 100000;
const perfectScans = months.map((m) => {
  const opening = bal;
  const totalIn = 25000;
  const totalOut = 10000;
  const closing = opening + totalIn - totalOut;
  bal = closing;
  return {
    file_id: `f-${m.ym}`,
    file_name: `${m.ym}.pdf`,
    account_key: "HSBC HK · HKD Current (HKD)",
    ym: m.ym,
    opening_balance: opening,
    closing_balance: closing,
    total_in: totalIn,
    total_out: totalOut,
    internal_variance: 0,
    internal_balanced: true,
    line_count: 5,
  };
});

const perfect = evaluateBankContinuity(months, perfectScans);
assert.equal(perfect.summary.all_continuous, true);
assert.equal(perfect.summary.missing_months_count, 0);
assert.equal(perfect.summary.continuity_breaks_count, 0);
assert.equal(perfect.accounts[0].verified_count, 13);

// 4. Bank Continuity: missing month + continuity break
const brokenScans = perfectScans
  .filter((s) => s.ym !== "2025-07") // drop July 2025
  .map((s) => (s.ym === "2025-06" ? { ...s, opening_balance: s.opening_balance + 123.45 } : s));

const broken = evaluateBankContinuity(months, brokenScans);
assert.equal(broken.summary.all_continuous, false);
assert.equal(broken.summary.missing_months_count, 1);
assert.equal(broken.summary.continuity_breaks_count, 1);
const june = broken.accounts[0].timeline.find((t) => t.ym === "2025-06");
assert.equal(june.status, "mismatch");
assert.equal(june.continuity_ok, false);
assert.equal(june.continuity_variance, 123.45);
const july = broken.accounts[0].timeline.find((t) => t.ym === "2025-07");
assert.equal(july.status, "missing");

console.log("ALL PBC CHECKER TESTS PASSED");
