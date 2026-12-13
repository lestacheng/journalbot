import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DOC_CATEGORIES, DEFAULT_DOC_PROMPTS, DEFAULT_AUDIT_RULES, formatAuditRulesForPrompt, classifyDocument, extractXlsxText } from "./doc-prompts.mjs";

// 1. Every category has a non-empty default HK CPA prompt
assert.equal(DOC_CATEGORIES.length, 8);
for (const c of DOC_CATEGORIES) {
  assert.ok(DEFAULT_DOC_PROMPTS[c.id] && DEFAULT_DOC_PROMPTS[c.id].length > 50, `Missing prompt for ${c.id}`);
}

// 2. Deterministic auto-router on real HK SME / Grand Bridge filenames & folders
assert.equal(classifyDocument({ filename: "2026 GBP - IR56B.pdf" }).category, "05_PAYROLL");
assert.equal(classifyDocument({ filename: "Grand Bridge Tax computation FY26 v1.pdf" }).category, "07_PRIOR_YEAR");
assert.equal(classifyDocument({ filename: "Grand Bridge FS FY26 v2.pdf", folderName: "Audit report" }).category, "07_PRIOR_YEAR");
assert.equal(classifyDocument({ filename: "HSBC 百分百 2025-11.pdf", folderName: "百分百HSBC 貸款" }).category, "02_LOAN");
assert.equal(classifyDocument({ filename: "2025-12.pdf", folderName: "Bank Statement (HSBC)" }).category, "02_BANKING");
assert.equal(classifyDocument({ filename: "2025-12.pdf", folderName: "BANK STATEMENT - 454-365933-838" }).category, "02_BANKING");
assert.equal(classifyDocument({ filename: "GBA025001.pdf", folderName: "Revenue receipt" }).category, "03_REVENUE");
assert.equal(classifyDocument({ filename: "Business Registration Certificate.pdf" }).category, "01_STATUTORY");
assert.equal(classifyDocument({ filename: "MacBook Pro Invoice.pdf" }).category, "06_FIXED_ASSET");
assert.equal(classifyDocument({ filename: "CLP Power Bill 2026-02.pdf" }).category, "04_EXPENSE");

// 3. Pure-Node .xlsx extractor (stored ZIP entries, zero external dependencies)
function buildStoredZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, content] of entries) {
    const nBuf = Buffer.from(name, "utf8");
    const dBuf = Buffer.from(content, "utf8");
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt32LE(dBuf.length, 18);
    lh.writeUInt32LE(dBuf.length, 22);
    lh.writeUInt16LE(nBuf.length, 26);
    locals.push(lh, nBuf, dBuf);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt32LE(dBuf.length, 20);
    ch.writeUInt32LE(dBuf.length, 24);
    ch.writeUInt16LE(nBuf.length, 28);
    ch.writeUInt32LE(offset, 42);
    centrals.push(ch, nBuf);
    offset += lh.length + nBuf.length + dBuf.length;
  }
  const cdBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cdBuf, eocd]);
}

const tmp = mkdtempSync(join(tmpdir(), "jb-xlsx-test-"));
try {
  const xlsxPath = join(tmp, "sample.xlsx");
  writeFileSync(xlsxPath, buildStoredZip([
    ["xl/workbook.xml", '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheets><sheet name="TrialBalance" sheetId="1"/></sheets></workbook>'],
    ["xl/sharedStrings.xml", '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>Account</t></si><si><t>Cash at Bank</t></si></sst>'],
    ["xl/worksheets/sheet1.xml", '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1"><v>1000</v></c></row><row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2"><v>36856</v></c></row></sheetData></worksheet>'],
  ]));
  const out = extractXlsxText(xlsxPath);
  assert.equal(out.pages, 1);
  assert.ok(out.text.includes("TrialBalance"));
  assert.ok(out.text.includes("Cash at Bank\t36856"));
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

// 4. Client audit rules prompt formatter
const formattedRules = formatAuditRulesForPrompt({
  ...DEFAULT_AUDIT_RULES,
  capitalization_threshold: 3000,
  related_parties: ["TO MAN", "Grand Bridge Holdings Ltd"],
}, "HKD");
assert.ok(formattedRules.includes("HKD 3,000"));
assert.ok(formattedRules.includes("TO MAN"));
assert.ok(formattedRules.includes("CLP -> 5300"));

console.log("Specialist doc prompts, auto-router, audit rules, and pure-Node .xlsx extractor passed.");
