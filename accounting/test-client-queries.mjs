import assert from "node:assert/strict";
import { writeFileSync, unlinkSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildQueryListXlsx } from "./client-queries.mjs";

const sample = {
  client_name: "Grand Bridge Ltd",
  currency: "HKD",
  generated_at: "2026-12-14T02:00:00Z",
  items: [
    {
      source_label: "銀行流水",
      date: "2024-01-15",
      category: "大額未明 · 待核實",
      ref_or_file: "1010 Bank - current account · Ref 409130",
      description: "CHEQUE 409130",
      amount: 100000,
      client_question: "您好，請問於 2024-01-15 支出的款項「CHEQUE 409130」（金額 HKD 100,000.00）之用途為何？",
      status: "pending_reply",
    },
    {
      source_label: "文件異常",
      date: "2026-03-31",
      category: "07_PRIOR_YEAR",
      ref_or_file: "Grand Bridge Tax computation FY26 v1.pdf",
      description: "Tax assessment notice not provided.",
      amount: null,
      client_question: "您好，有關文件「Grand Bridge Tax computation FY26 v1.pdf」：請提供稅務局評稅通知書。",
      status: "pending_reply",
    },
  ],
};

const buf = buildQueryListXlsx(sample, { lang: "tc" });
assert.equal(buf[0], 0x50); // 'P'
assert.equal(buf[1], 0x4b); // 'K'
assert.ok(buf.length > 500);

// Validate ZIP integrity & XML well-formedness via Python stdlib
const tmpPath = join(tmpdir(), `jb-query-test-${Date.now()}.xlsx`);
writeFileSync(tmpPath, buf);
try {
  const out = execFileSync("python3", ["-c", `
import zipfile, xml.etree.ElementTree as ET, sys
with zipfile.ZipFile(sys.argv[1], 'r') as z:
    assert z.testzip() is None, 'Bad ZIP CRC'
    names = set(z.namelist())
    assert 'xl/worksheets/sheet1.xml' in names
    assert 'xl/styles.xml' in names
    xml_text = z.read('xl/worksheets/sheet1.xml').decode('utf-8')
    ET.fromstring(xml_text)
    assert 'CHEQUE 409130' in xml_text
    assert '100000' in xml_text
    assert '客戶回覆（請填寫）' in xml_text
print('XLSX_OK')
`, tmpPath], { encoding: "utf8" });
  assert.ok(out.includes("XLSX_OK"));
} finally {
  try { unlinkSync(tmpPath); } catch {}
}

console.log("ALL CLIENT QUERIES & XLSX TESTS PASSED");
