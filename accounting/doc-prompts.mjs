// Specialist Hong Kong CPA document prompts, fast deterministic auto-router, and pure-Node .xlsx text extractor.
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";

export const DOC_CATEGORIES = [
  { id: "01_STATUTORY", label: "01_STATUTORY — Statutory (BR, CI, NAR1, M&A)" },
  { id: "02_BANKING", label: "02_BANKING — Bank Statements" },
  { id: "02_LOAN", label: "02_LOAN — Bank Loans & 100% SME Financing" },
  { id: "03_REVENUE", label: "03_REVENUE — Revenue Receipts & Sales Invoices" },
  { id: "04_EXPENSE", label: "04_EXPENSE — Supplier Bills & Operating Expenses" },
  { id: "05_PAYROLL", label: "05_PAYROLL — Payroll, IR56B & MPF" },
  { id: "06_FIXED_ASSET", label: "06_FIXED_ASSET — Capital Expenditure & Fixed Assets" },
  { id: "07_PRIOR_YEAR", label: "07_PRIOR_YEAR — Prior-Year Audit, FS & Tax Computations" },
];

export const VALID_DOC_CATEGORIES = new Set(["", ...DOC_CATEGORIES.map((c) => c.id)]);

export const DEFAULT_AUDIT_RULES = {
  capitalization_threshold: 5000,
  related_parties: [],
  vendor_dictionary: [
    { keyword: "CLP", account: "5300", category: "04_EXPENSE", label: "Electricity / Utilities" },
    { keyword: "HK Electric", account: "5300", category: "04_EXPENSE", label: "Electricity / Utilities" },
    { keyword: "HKT", account: "5300", category: "04_EXPENSE", label: "Telephone & Internet" },
    { keyword: "PCCW", account: "5300", category: "04_EXPENSE", label: "Telephone & Internet" },
    { keyword: "MTR", account: "5300", category: "04_EXPENSE", label: "Travelling" },
    { keyword: "Uber", account: "5300", category: "04_EXPENSE", label: "Travelling" },
    { keyword: "Inland Revenue", account: "2200", category: "07_PRIOR_YEAR", label: "IRD Tax" },
    { keyword: "Companies Registry", account: "5300", category: "01_STATUTORY", label: "Statutory Filing Fee" },
  ],
};

export function formatAuditRulesForPrompt(rules = DEFAULT_AUDIT_RULES, currency = "HKD") {
  const r = { ...DEFAULT_AUDIT_RULES, ...(rules || {}) };
  const parts = [];
  if (Number(r.capitalization_threshold) > 0) {
    parts.push(`- Capitalization Threshold: ${currency} ${Number(r.capitalization_threshold).toLocaleString("en-HK")} (single capital items at or above this amount -> 06_FIXED_ASSET; below -> expense).`);
  }
  const rp = Array.isArray(r.related_parties) ? r.related_parties.map((x) => String(x || "").trim()).filter(Boolean) : [];
  if (rp.length) {
    parts.push(`- Directors & Related-Party Watchlist: ${rp.join(", ")}. If ANY counterparty or payee matches this list, you MUST flag it in exceptions and set needs_review=true.`);
  }
  const vd = Array.isArray(r.vendor_dictionary) ? r.vendor_dictionary.filter((v) => v && v.keyword) : [];
  if (vd.length) {
    parts.push(`- HK Vendor Dictionary: ${vd.slice(0, 40).map((v) => `${v.keyword} -> ${v.account} ${v.label || ""}`.trim()).join("; ")}.`);
  }
  return parts.length ? `\n\nClient Audit Rules:\n${parts.join("\n")}` : "";
}

export const DEFAULT_DOC_PROMPTS = {
  "01_STATUTORY": [
    "You are a Hong Kong CPA audit senior reviewing a Statutory Document (BR, CI, NAR1, M&A, or Register of Directors/Members).",
    "Extract: exact legal company name, BR/CR number, incorporation date, registered office, issued share capital, and full list of Directors & Shareholders (for the Related-Party Watchlist).",
    "Cite source filename and page for every item. Flag any expired BR or missing statutory filing in exceptions.",
    "Normally no journal entry is needed unless share capital was newly issued; leave suggested_record.lines empty if no posting is required.",
  ].join("\n"),

  "02_BANKING": [
    "You are a Hong Kong CPA audit senior reviewing a Bank Statement.",
    "Extract: bank name, account number, currency, statement period, Opening Balance, Total Deposits/Credits, Total Withdrawals/Debits, Closing Balance, bank interest earned, and bank charges.",
    "MANDATORY SELF-CHECK: Verify Opening Balance + Total Deposits - Total Withdrawals == Closing Balance. If there is any discrepancy (even $0.01), flag [MATH_MISMATCH] in exceptions.",
    "Summarize major receipts/payments and flag any round-sum transfers, director/related-party transfers, or FX transactions for vouching in Bank Reconciliation.",
    "For bank interest or bank charges shown on the statement, suggest a Draft Journal in suggested_record (e.g. bank charges Dr 5300 / Cr 1010, or bank interest Dr 1010 / Cr 4000).",
  ].join("\n"),

  "02_LOAN": [
    "You are a Hong Kong CPA audit senior reviewing a Bank Loan Statement or HK SME 100% Guarantee Loan repayment schedule.",
    "Extract: lender name, loan facility/account number, currency, statement/repayment date, Opening Principal, Principal Repaid, Interest Paid, Closing Principal Balance, interest rate, and maturity date.",
    "MANDATORY SELF-CHECK: Verify Opening Principal - Principal Repaid == Closing Principal Balance; flag any discrepancy in exceptions.",
    "Check current (due within 12 months) vs non-current (>12 months) loan split for Balance Sheet disclosure.",
    "In suggested_record, propose a Draft Journal splitting Principal Repayment (Dr Loan Liability) and Interest Expense (Dr Finance Cost) against Bank (Cr 1010).",
  ].join("\n"),

  "03_REVENUE": [
    "You are a Hong Kong CPA audit senior reviewing a Revenue Receipt, Commission Note, Sales Invoice, or Service Contract.",
    "Extract: document/receipt number, issue date, customer/property/deal reference, currency, gross amount, net amount, and service/completion period.",
    "CUT-OFF CHECK: Check whether the service period or completion date crosses the financial year-end (e.g. 31 March) and flag any cut-off / deferred revenue risk in exceptions.",
    "Flag blurry or handwritten receipts with needs_review=true.",
    "In suggested_record, propose a Draft Invoice (kind='invoice') with customer name, date, revenue account (e.g. 4000), and amount.",
  ].join("\n"),

  "04_EXPENSE": [
    "You are a Hong Kong CPA audit senior reviewing a Supplier Bill, Receipt, Rent/Utility Invoice, or Expense Claim.",
    "Extract: supplier/vendor name, invoice/receipt number, date, currency, amount, expense nature, and coverage period (e.g. rent or insurance period).",
    "HK VENDOR DICTIONARY: CLP/HK Electric -> Electricity/Utilities; HKT/PCCW/CSL/SmarTone -> Telephone & Internet; MTR/Uber/Taxi -> Travelling; IRD/Companies Registry -> Statutory/Filing Fees.",
    "CAPITALIZATION THRESHOLD: If a single capital item (computer, equipment, renovation, vehicle) is >= HK$5,000, classify as 06_FIXED_ASSET instead of expense.",
    "ACCRUAL/PREPAYMENT CHECK: If the coverage period crosses year-end, note the prepayment/accrual split in exceptions. Flag handwritten/blurry receipts or related-party payments with needs_review=true.",
    "In suggested_record, propose a Draft Bill (kind='bill') with supplier name, date, appropriate expense account from the Chart of Accounts, and amount.",
  ].join("\n"),

  "05_PAYROLL": [
    "You are a Hong Kong CPA audit senior reviewing a Hong Kong Payroll Record (IR56B, IR56M, MPF Remittance Statement, or Payslip).",
    "Extract: Year of Assessment / period, employee/director names, capacity (explicitly split Directors' Remuneration vs Staff Salaries for Cap. 622 disclosure), total remuneration, and employer MPF contributions.",
    "Flag any director remuneration for statutory disclosure in Notes to the Financial Statements, and note reconciliation required against General Ledger Staff Costs.",
    "In suggested_record, propose a Draft Journal (kind='journal') recording staff/director salaries and employer MPF if not yet booked.",
  ].join("\n"),

  "06_FIXED_ASSET": [
    "You are a Hong Kong CPA audit senior reviewing a Fixed Asset / Capital Expenditure Invoice (computer, equipment, furniture, vehicle, renovation).",
    "Extract: asset description, supplier, purchase date, currency, total cost, and estimated useful life / HK Profits Tax Depreciation Allowance pool (e.g. 30% / 20% / 100% prescribed fixed asset).",
    "Verify item exceeds the HK$5,000 capitalization threshold (otherwise reclassify to 04_EXPENSE).",
    "In suggested_record, propose a Fixed Asset (kind='asset') with asset_name, date, and purchase_price.",
  ].join("\n"),

  "07_PRIOR_YEAR": [
    "You are a Hong Kong CPA audit senior reviewing a Prior-Year Audited Financial Statement, Trial Balance, or Hong Kong Profits Tax Computation (BIR51).",
    "Extract: company name, financial year-end / Year of Assessment, currency, Profit/(Loss) before taxation, non-taxable items (e.g. exempt bank interest), non-deductible expenses, depreciation allowances, Assessable Profit/(Adjusted Loss), Tax Loss Brought Forward, Tax Loss Carried Forward, Taxation for the year, and Closing Retained Earnings / Net Assets.",
    "MANDATORY SELF-CHECK: Verify Loss Brought Forward + Assessable Profit/(Adjusted Loss) == Loss Carried Forward (and Profits Tax at 8.25% two-tiered rate when assessable profit > 0 after loss relief).",
    "Cite exact source filename and page for every figure. Flag missing prior-year IRD assessment notices, unverified exempt interest certificates, or wording discrepancies in exceptions.",
    "If Taxation for the year is $0 / nil (e.g. covered by tax losses), explicitly state that no tax provision journal is required (suggested_record.lines can be empty).",
  ].join("\n"),
};

/** Fast deterministic auto-router (0 LLM cost) using folder name, filename, and extracted text keywords. */
export function classifyDocument({ filename = "", folderName = "", text = "" } = {}) {
  const name = String(filename || "").toLowerCase();
  const folder = String(folderName || "").toLowerCase();
  const head = String(text || "").slice(0, 3000).toLowerCase();
  const combined = `${folder} ${name}`;

  // 1. Payroll / IR56B / MPF
  if (/\bir56[bmefg]?\b|mpf|强積金|強積金|payslip|payroll|糧單|salary|employer's return/i.test(combined) ||
      /\bir56b\b|employer's return of remuneration|mandatory provident fund/i.test(head)) {
    return { category: "05_PAYROLL", confidence: "high", reason: "Matched IR56B/MPF/Payroll pattern" };
  }

  // 2. Loan / 100% SME Financing
  if (/百分百|repayment\s*schedule|loan|mortgage|facility|貸款|按揭|融資/i.test(combined) ||
      /repayment schedule|sme financing guarantee|loan account|principal repaid/i.test(head)) {
    return { category: "02_LOAN", confidence: "high", reason: "Matched Loan/100% SME Financing pattern" };
  }

  // 3. Prior-Year Audit Report, Financial Statements, Tax Computation
  if (/tax\s*comp|bir51|audit\s*report|fs\s*fy\d|financial\s*statement|報稅表|利得稅計算|審計報告|核數報告|trial\s*balance/i.test(combined) ||
      /profits tax computation|independent auditor's report|statement of profit or loss|assessable profit|loss carried forward/i.test(head)) {
    return { category: "07_PRIOR_YEAR", confidence: "high", reason: "Matched Tax Computation / Audit / FS pattern" };
  }

  // 4. Bank Statements
  if (/bank\s*statement|月結單|hsbc|hang\s*seng|bochk|standard\s*chartered|dbs|\b\d{3}-\d{6}-\d{3}\b/i.test(combined) ||
      /statement of account|opening balance|closing balance|account summary|balance brought forward/i.test(head)) {
    return { category: "02_BANKING", confidence: "high", reason: "Matched Bank Statement pattern" };
  }

  // 5. Statutory Documents
  if (/\b(br|ci|nar1|nnc1|m&a)\b|business\s*reg|certificate\s*of\s*incorporation|annual\s*return|商業登記|註冊證書|章程/i.test(combined) ||
      /certificate of incorporation|business registration certificate|annual return \(nar1\)/i.test(head)) {
    return { category: "01_STATUTORY", confidence: "high", reason: "Matched Statutory Document pattern" };
  }

  // 6. Revenue Receipts / Sales Invoices
  if (/revenue|receipt|sales\s*inv|commission|收入|收據|\bgba\d+/i.test(combined) ||
      /official receipt|sales invoice|commission statement|agency fee/i.test(head)) {
    return { category: "03_REVENUE", confidence: "medium", reason: "Matched Revenue / Receipt pattern" };
  }

  // 7. Fixed Assets
  if (/fixed\s*asset|macbook|computer|renovation|vehicle|裝修|電腦|固定資產/i.test(combined)) {
    return { category: "06_FIXED_ASSET", confidence: "medium", reason: "Matched Fixed Asset pattern" };
  }

  // Default fallback: Expense
  return { category: "04_EXPENSE", confidence: "low", reason: "Defaulted to Operating Expense (verify category)" };
}

/** Minimal pure-Node ZIP entry reader (supports Stored=0 and Deflate=8 entries, zero dependencies). */
function readZipEntries(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("Invalid .xlsx archive");
  const cdCount = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  const files = new Map();
  for (let n = 0; n < cdCount && off + 46 <= buf.length; n++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) break;
    const method = buf.readUInt16LE(off + 10);
    const compSize = buf.readUInt32LE(off + 20);
    const nameLen = buf.readUInt16LE(off + 28);
    const extraLen = buf.readUInt16LE(off + 30);
    const commentLen = buf.readUInt16LE(off + 32);
    const localOff = buf.readUInt32LE(off + 42);
    const name = buf.subarray(off + 46, off + 46 + nameLen).toString("utf8");
    off += 46 + nameLen + extraLen + commentLen;
    if (buf.readUInt32LE(localOff) !== 0x04034b50) continue;
    const lNameLen = buf.readUInt16LE(localOff + 26);
    const lExtraLen = buf.readUInt16LE(localOff + 28);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const slice = buf.subarray(dataStart, dataStart + compSize);
    if (method === 0) files.set(name, slice);
    else if (method === 8) files.set(name, inflateRawSync(slice));
  }
  return files;
}

const xmlUnescape = (s) =>
  String(s || "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");

/** Parse xl/styles.xml to find which cell style indices (s="N") use Excel date number formats. */
function detectDateStyleIndices(files) {
  const dateStyles = new Set();
  const stylesXml = files.get("xl/styles.xml")?.toString("utf8") || "";
  if (!stylesXml) return dateStyles;
  const customDateFmts = new Set();
  for (const m of stylesXml.matchAll(/<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]+)"/g)) {
    const id = Number(m[1]), code = m[2].toLowerCase().replace(/"[^"]*"/g, "");
    if (/[ymd]/.test(code) && !/^[#0.,%\s$-]+$/.test(code)) customDateFmts.add(id);
  }
  const xfsMatch = stylesXml.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/);
  if (!xfsMatch) return dateStyles;
  let idx = 0;
  for (const m of xfsMatch[1].matchAll(/<xf\b([^>]*)\/?>/g)) {
    const fmtId = Number((m[1].match(/\bnumFmtId="(\d+)"/) || [])[1] || 0);
    if ((fmtId >= 14 && fmtId <= 22) || (fmtId >= 45 && fmtId <= 47) || customDateFmts.has(fmtId)) {
      dateStyles.add(idx);
    }
    idx++;
  }
  return dateStyles;
}

function excelSerialToIso(serial) {
  const n = Number(serial);
  if (!Number.isFinite(n) || n < 25569 || n > 60000) return null;
  const d = new Date(Math.round((n - 25569) * 86400 * 1000));
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

/** Extract text from an .xlsx workbook in pure Node.js (zero external dependencies). */
export function extractXlsxText(diskPath, maxChars = 40000) {
  const files = readZipEntries(readFileSync(diskPath));
  const dateStyles = detectDateStyleIndices(files);
  const shared = [];
  if (files.has("xl/sharedStrings.xml")) {
    const ssXml = files.get("xl/sharedStrings.xml").toString("utf8");
    for (const m of ssXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
      const text = [...m[1].matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((t) => xmlUnescape(t[1])).join("");
      shared.push(text);
    }
  }
  const wbXml = files.get("xl/workbook.xml")?.toString("utf8") || "";
  const sheetNames = [...wbXml.matchAll(/<sheet\b[^>]*name="([^"]+)"/g)].map((m) => xmlUnescape(m[1]));
  const out = [];
  for (let i = 0; i < sheetNames.length; i++) {
    const sp = `xl/worksheets/sheet${i + 1}.xml`;
    if (!files.has(sp)) continue;
    const sXml = files.get(sp).toString("utf8");
    const rows = [];
    for (const rm of sXml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const vals = [];
      for (const cm of rm[1].matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
        const attrs = cm[1];
        const body = cm[2];
        const type = (attrs.match(/\bt="([^"]+)"/) || [])[1] || "";
        const styleIdx = Number((attrs.match(/\bs="(\d+)"/) || [])[1] ?? -1);
        const vMatch = body.match(/<v>([\s\S]*?)<\/v>/);
        let val = "";
        if (vMatch) {
          if (type === "s") {
            val = shared[Number(vMatch[1])] ?? vMatch[1];
          } else if (!type && dateStyles.has(styleIdx)) {
            val = excelSerialToIso(vMatch[1]) || xmlUnescape(vMatch[1]);
          } else {
            val = xmlUnescape(vMatch[1]);
          }
        } else {
          const isMatch = body.match(/<is>([\s\S]*?)<\/is>/);
          if (isMatch) val = [...isMatch[1].matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((t) => xmlUnescape(t[1])).join("");
        }
        vals.push(String(val).trim());
      }
      if (vals.some(Boolean)) rows.push(vals.join("\t"));
      if (rows.length >= 300) break;
    }
    if (rows.length) out.push(`--- Sheet: ${sheetNames[i]} ---\n${rows.join("\n")}`);
  }
  return {
    pages: sheetNames.length,
    text: out.join("\n\n").slice(0, maxChars),
  };
}
