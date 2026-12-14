import assert from "node:assert/strict";
import { classifyBankLine } from "./bank-autopost.mjs";

const accountMap = new Map([
  ["4000", { code: "4000", name: "Service income", type: "income" }],
  ["4900", { code: "4900", name: "Other income", type: "income" }],
  ["5000", { code: "5000", name: "Salaries and wages", type: "expense" }],
  ["5010", { code: "5010", name: "MPF contributions", type: "expense" }],
  ["5200", { code: "5200", name: "Utilities", type: "expense" }],
  ["5300", { code: "5300", name: "Office expenses", type: "expense" }],
  ["5500", { code: "5500", name: "Bank charges", type: "expense" }],
]);

const common = {
  accountMap,
  vendorDictionary: [{ keyword: "CLP Power", account: "5200", label: "CLP Electricity" }],
  relatedParties: ["Chan Tai Man"],
  defaultInAccount: "4000",
  defaultOutAccount: "5300",
};

// 1. Bank Rule priority
const r1 = classifyBankLine(
  { id: 1, date: "2025-05-01", description: "MONTHLY SUBSCRIPTION", money_out: 300 },
  { ...common, ruleSuggestion: { rule_name: "SaaS Rule", lines: [{ account: "5300" }] } }
);
assert.equal(r1.source, "bank_rule");
assert.equal(r1.account, "5300");
assert.equal(r1.needs_verify, false);

// 2. Client Vendor Dictionary
const r2 = classifyBankLine(
  { id: 2, date: "2025-05-02", description: "AUTOPAY CLP POWER HK", money_out: 1450 },
  common
);
assert.equal(r2.source, "vendor_dict");
assert.equal(r2.account, "5200");
assert.equal(r2.needs_verify, false);

// 3. Built-in HK Heuristics: Credit Interest -> 4900 + [TAX_EXEMPT]
const r3 = classifyBankLine(
  { id: 3, date: "2025-05-31", description: "CREDIT INTEREST", money_in: 21.05 },
  common
);
assert.equal(r3.source, "hk_heuristic");
assert.equal(r3.account, "4900");
assert.ok(r3.memo.includes("[TAX_EXEMPT]"));
assert.equal(r3.needs_verify, false);

// 4. Built-in HK Heuristics: Bank Fee -> 5500
const r4 = classifyBankLine(
  { id: 4, date: "2025-05-31", description: "HSBC MONTHLY SERVICE FEE", money_out: 200 },
  common
);
assert.equal(r4.source, "hk_heuristic");
assert.equal(r4.account, "5500");

// 5. SOP Fallback: Unknown In -> Revenue [待核實]
const r5 = classifyBankLine(
  { id: 5, date: "2025-05-10", description: "FPS DEPOSIT REF 88219", money_in: 85000 },
  common
);
assert.equal(r5.source, "sop_fallback");
assert.equal(r5.account, "4000");
assert.equal(r5.needs_verify, true);
assert.ok(r5.memo.includes("[待核實]"));
assert.ok(r5.memo.includes("[大額未明]"));
assert.ok(r5.discuss_note.includes("[待核實]"));

// 6. SOP Fallback: Unknown Out + Related Party -> General Expense + [關聯方] + [待核實]
const r6 = classifyBankLine(
  { id: 6, date: "2025-05-12", description: "ATM TRANSFER TO CHAN TAI MAN", money_out: 12000 },
  common
);
assert.equal(r6.source, "sop_fallback");
assert.equal(r6.account, "5300");
assert.equal(r6.needs_verify, true);
assert.equal(r6.related_party, "Chan Tai Man");
assert.ok(r6.memo.includes("[關聯方: Chan Tai Man]"));
assert.ok(r6.discuss_note.includes("董事往來賬"));

console.log("ALL BANK AUTO-POST TESTS PASSED");
