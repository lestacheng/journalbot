import assert from "node:assert/strict";
import { writeFileSync, unlinkSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { maskPii } from "./pii-masker.mjs";
import { buildPlaceholderMap, buildDefaultAuditReportDocx, injectDocxTemplate } from "./docx-template.mjs";

// 1. PII Masking tests
assert.equal(maskPii("Director HKID A123456(7) paid HKD 100,000.00 on 2025-04-01"), "Director HKID A12****(*) paid HKD 100,000.00 on 2025-04-01");
assert.equal(maskPii("HSBC Account 004-123456-838"), "HSBC Account ***-******-838");
assert.equal(maskPii("LOAN 004484301924166 REPAYMENT"), "LOAN ********4166 REPAYMENT");

// 2. Placeholder mapping + Starter .docx + Custom Template Injection
const fakePack = {
  currency: "HKD",
  period: { from: "2025-04-01", to: "2026-03-31", prior_from: "2024-04-01", prior_to: "2025-03-31" },
  company: {
    legal_name: "Grand Bridge Ltd",
    cr_number: "1234567",
    br_number: "98765432",
    directors: ["Chan Tai Man"],
    auditor_firm: "ABC & Co. CPA (Practising)",
  },
  income_statement: {
    total_income: { current: 500000, prior: 420000 },
    total_expenses: { current: 350000, prior: 310000 },
    profit_before_tax: { current: 150000, prior: 110000 },
    income_tax: { current: 12375, prior: 0 },
    net_profit: { current: 137625, prior: 110000 },
  },
  balance_sheet: {
    assets: [{ code: "1010", name: "Bank - current account", current: 280000, prior: 150000 }],
    total_assets: { current: 280000, prior: 150000 },
    total_liabilities: { current: 20000, prior: 10000 },
    total_equity: { current: 260000, prior: 140000 },
  },
  bir51_computation: {
    year_of_assessment: "2025/26",
    adjusted_profit_or_loss: 150000,
    loss_brought_forward: 0,
    loss_utilised: 0,
    net_assessable_profit: 150000,
    loss_carried_forward: 0,
    tax_payable: 12375,
  },
};

const map = buildPlaceholderMap(fakePack);
assert.equal(map.COMPANY_NAME, "Grand Bridge Ltd");
assert.equal(map.REVENUE_CY, "500,000.00");
assert.equal(map.BANK_BALANCE_CY, "280,000.00");
assert.equal(map.PROFITS_TAX_PAYABLE, "12,375.00");

const starterBuf = buildDefaultAuditReportDocx(null);
const populatedBuf = injectDocxTemplate(starterBuf, map);
assert.equal(populatedBuf[0], 0x50);
assert.equal(populatedBuf[1], 0x4b);

const tmpPath = join(tmpdir(), `jb-docx-test-${Date.now()}.docx`);
writeFileSync(tmpPath, populatedBuf);
try {
  const out = execFileSync("python3", ["-c", `
import zipfile, xml.etree.ElementTree as ET, sys
with zipfile.ZipFile(sys.argv[1], 'r') as z:
    assert z.testzip() is None, 'Bad ZIP CRC'
    xml_text = z.read('word/document.xml').decode('utf-8')
    ET.fromstring(xml_text)
    assert 'Grand Bridge Ltd' in xml_text
    assert '500,000.00' in xml_text
    assert '280,000.00' in xml_text
    assert '12,375.00' in xml_text
    assert '{{REVENUE_CY}}' not in xml_text
print('DOCX_OK')
`, tmpPath], { encoding: "utf8" });
  assert.ok(out.includes("DOCX_OK"));
} finally {
  try { unlinkSync(tmpPath); } catch {}
}

console.log("ALL STAGE 5 DOCX & PII MASKING TESTS PASSED");
