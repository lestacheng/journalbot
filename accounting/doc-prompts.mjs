// Specialist Hong Kong CPA document prompts, fast deterministic auto-router, and pure-Node .xlsx text extractor.
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";

export const DOC_CATEGORIES = [
  { id: "01_STATUTORY", label: "01_STATUTORY — Statutory (BR, CI, NAR1, M&A)", label_tc: "01_STATUTORY — 公司法定文件（商業登記、註冊證書、周年申報表、章程）" },
  { id: "02_BANKING", label: "02_BANKING — Bank Statements", label_tc: "02_BANKING — 銀行月結單" },
  { id: "02_LOAN", label: "02_LOAN — Bank Loans & 100% SME Financing", label_tc: "02_LOAN — 銀行貸款及百分百中小企融資擔保" },
  { id: "03_REVENUE", label: "03_REVENUE — Revenue Receipts & Sales Invoices", label_tc: "03_REVENUE — 收入證明、收據及銷售發票" },
  { id: "04_EXPENSE", label: "04_EXPENSE — Supplier Bills & Operating Expenses", label_tc: "04_EXPENSE — 採購帳單及營運開支單據" },
  { id: "05_PAYROLL", label: "05_PAYROLL — Payroll, IR56B & MPF", label_tc: "05_PAYROLL — 薪酬、IR56B 報稅表及強積金" },
  { id: "06_FIXED_ASSET", label: "06_FIXED_ASSET — Capital Expenditure & Fixed Assets", label_tc: "06_FIXED_ASSET — 資本性支出及固定資產單據" },
  { id: "07_PRIOR_YEAR", label: "07_PRIOR_YEAR — Prior-Year Audit, FS & Tax Computations", label_tc: "07_PRIOR_YEAR — 上年度審計報告、財務報表及利得稅計算表" },
  { id: "08_PERSONAL", label: "08_PERSONAL — Personal Docs (Director/Shareholder KYC & Confirmations)", label_tc: "08_PERSONAL — 董事/股東個人文件（身份證明、住址證明、確認書）" },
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

  "08_PERSONAL": [
    "You are a Hong Kong CPA audit senior reviewing a Personal Document (Director/Shareholder HKID, Passport, Proof of Residential Address, KYC/AML form, or Director's Confirmation).",
    "Extract: person full name (English & Chinese if shown), role (Director / Shareholder / Beneficial Owner), document type, issue/expiry date, and residential address (mask sensitive ID digits in summaries).",
    "Verify the person matches the company's Register of Directors/Shareholders and flag expired passports/address proofs (>3 months old) in exceptions.",
    "No accounting journal entry is needed; leave suggested_record.lines empty.",
  ].join("\n"),
};

export const DEFAULT_DOC_PROMPTS_TC = {
  "01_STATUTORY": [
    "你是一名香港執業會計師事務所的審計主任，現正審閱公司法定文件（商業登記證 BR、公司註冊證書 CI、周年申報表 NAR1、公司章程 M&A 或董事/股東名冊）。",
    "請抽取：公司全名、商業登記號碼 / 公司註冊編號、成立日期、註冊辦事處地址、已發行股本，以及完整董事與股東名單（用於建立關聯方監察名單）。",
    "每項資料必須註明來源檔名及頁碼。如發現商業登記證過期或欠缺法定申報，請列入異常清單。",
    "一般情況下無需作會計分錄（除非涉及新發行股本）；如無需入賬，suggested_record.lines 留空即可。",
  ].join("\n"),

  "02_BANKING": [
    "你是一名香港執業會計師事務所的審計主任，現正審閱銀行月結單。",
    "請抽取：銀行名稱、賬戶號碼、幣種、月結單期間、期初結餘、總存入/貸項、總提取/借項、期末結餘、銀行利息收入及銀行手續費。",
    "強制自我驗算：核對「期初結餘 + 總存入 − 總提取 == 期末結餘」。如相差即使 $0.01，必須於異常清單標記 [MATH_MISMATCH]。",
    "摘要列出主要收支，並標記整數轉賬、董事/關聯方往來或外幣交易，供銀行對賬（Bank Reconciliation）抽查核對。",
    "如月結單列有銀行利息或手續費，請在 suggested_record 建議草稿手工日記賬（例如銀行手續費 Dr 5300 / Cr 1010，或銀行利息 Dr 1010 / Cr 4000）。",
  ].join("\n"),

  "02_LOAN": [
    "你是一名香港執業會計師事務所的審計主任，現正審閱銀行貸款月結單或香港「百分百擔保特惠貸款」還款時間表。",
    "請抽取：貸款銀行、貸款賬戶編號、幣種、結單/還款日期、期初本金結餘、本期償還本金、本期支付利息、期末本金結餘、利率及到期日。",
    "強制自我驗算：核對「期初本金 − 償還本金 == 期末本金結餘」，如有差異必須列入異常清單。",
    "區分流動負債（12 個月內到期）及非流動負債（12 個月以上到期），以配合資產負債表附註披露。",
    "於 suggested_record 建議草稿日記賬，將每期還款分拆為「償還貸款本金 (Dr 貸款負債)」及「利息開支 (Dr 財務費用)」對沖「銀行 (Cr 1010)」。",
  ].join("\n"),

  "03_REVENUE": [
    "你是一名香港執業會計師事務所的審計主任，現正審閱收入收據、佣金單據、銷售發票或服務合約。",
    "請抽取：單據/發票編號、發出日期、客戶/物業/交易參考編號、幣種、總金額、淨金額及服務/完成期間。",
    "跨期截數檢查（Cut-off Test）：檢查服務期間或交易完成日是否跨越財政年度結算日（例如 3 月 31 日），如有跨期或遞延收入風險，請於異常清單標記。",
    "如遇模糊或手寫單據，必須設定 needs_review=true。",
    "於 suggested_record 建議草稿銷售發票（kind='invoice'），列明客戶名稱、日期、收入科目（如 4000）及金額。",
  ].join("\n"),

  "04_EXPENSE": [
    "你是一名香港執業會計師事務所的審計主任，現正審閱供應商帳單、開支收據、租約或水電煤單據。",
    "請抽取：供應商/商戶名稱、發票/收據編號、日期、幣種、金額、開支性質及覆蓋期間（如租期或保險期）。",
    "香港商戶關鍵字詞典：CLP/港燈 → 電費/水電煤；HKT/PCCW/CSL/SmarTone → 電話及上網費；MTR/Uber/的士 → 交通費；稅務局/公司註冊處 → 法定及申報費用。",
    "資本化門檻檢查：凡單項資本性支出（電腦、器材、裝修、車輛）達港幣 $5,000 或以上，須歸類為 06_FIXED_ASSET（固定資產），不可直接入開支。",
    "跨期預付/應計檢查：如覆蓋期間跨越年結日，請於異常清單標記預付/應計分攤；如屬手寫模糊單據或關聯方付款，必須設定 needs_review=true。",
    "於 suggested_record 建議草稿採購帳單（kind='bill'），列明供應商名稱、日期、合適開支科目及金額。",
  ].join("\n"),

  "05_PAYROLL": [
    "你是一名香港執業會計師事務所的審計主任，現正審閱香港薪酬及強積金文件（IR56B、IR56M、強積金供款單或糧單）。",
    "請抽取：課稅年度/期間、僱員及董事姓名、職位性質（必須明確分拆「董事酬金」與「員工薪金」，以符合《公司條例》第 622 章披露要求）、薪酬總額及僱主強積金供款。",
    "凡涉及董事酬金，須標記作財務報表附註披露，並提示核對總分類賬之人工開支科目。",
    "於 suggested_record 建議草稿日記賬（kind='journal'），記錄尚未入賬之董事酬金、員工薪金及僱主強積金供款。",
  ].join("\n"),

  "06_FIXED_ASSET": [
    "你是一名香港執業會計師事務所的審計主任，現正審閱固定資產/資本性支出單據（電腦、辦公設備、傢俬、裝修、車輛）。",
    "請抽取：資產名稱、供應商、購入日期、幣種、總成本，以及建議使用年期與香港利得稅折舊免稅額類別（例如 30%、20% 或 100% 訂明固定資產）。",
    "核實單價是否達港幣 $5,000 資本化門檻（否則改歸類為 04_EXPENSE 營運開支）。",
    "於 suggested_record 建議新增固定資產（kind='asset'），列明資產名稱、購入日期及購入金額。",
  ].join("\n"),

  "07_PRIOR_YEAR": [
    "你是一名香港執業會計師事務所的審計主任，現正審閱上年度審計報告、財務報表、試算表或香港利得稅計算表（BIR51）。",
    "請抽取：公司名稱、財政年度結算日/課稅年度、幣種、除稅前溢利/(虧損)、免稅項目（如銀行豁免利息）、不可扣稅開支、折舊免稅額、應評稅利潤/(經調整虧損)、承前稅務虧損（Loss b/f）、結轉稅務虧損（Loss c/f）、本年度利得稅，以及期末保留盈餘/資產淨值。",
    "強制自我驗算：核對「承前稅務虧損 + 應評稅利潤/(經調整虧損) == 結轉稅務虧損」，並檢查兩級制利得稅率（首 200 萬 8.25%）。",
    "每項數字必須註明來源檔名及頁碼。如欠缺稅務局評稅通知書、銀行豁免利息證明或字眼分歧，必須列入異常清單。",
    "如本年度應繳利得稅為 $0 / 無（例如由承前虧損全數抵銷），請明確註明無需入賬利得稅撥備（suggested_record.lines 可留空）。",
  ].join("\n"),

  "08_PERSONAL": [
    "你是一名香港執業會計師事務所的審計主任，現正審閱董事或股東個人文件（香港身份證、護照、住址證明、KYC/AML 表格或董事確認書）。",
    "請抽取：人士中英文全名、身份（董事 / 股東 / 實益擁有人）、文件類型、簽發/到期日及住址（摘要中請適當遮蓋敏感證件號碼）。",
    "核對該人士是否與公司董事/股東名冊一致，如護照已過期或住址證明超過 3 個月，請列入異常清單。",
    "一般無需作會計分錄；suggested_record.lines 留空即可。",
  ].join("\n"),
};

/** Fast deterministic auto-router (0 LLM cost) using folder name, filename, and extracted text keywords. */
export function classifyDocument({ filename = "", folderName = "", text = "" } = {}) {
  const name = String(filename || "").toLowerCase();
  const folder = String(folderName || "").toLowerCase();
  const head = String(text || "").slice(0, 3000).toLowerCase();
  const combined = `${folder} ${name}`;

  // 1. Bank Statements (check BEFORE payroll/loan so bank statements containing salary/MPF/loan lines stay 02_BANKING)
  if (/bank\s*statement|月結單|對帳單|對賬單|hsbc|hang\s*seng|bochk|standard\s*chartered|dbs|airwallex|\b\d{3}-\d{6}-\d{3}\b|^\s*20[1-3]\d[-_](0?[1-9]|1[0-2])(?:\b|[-_.])/i.test(combined) ||
      /statement of account|opening balance|closing balance|account summary|portfolio summary|balance brought forward|balance carried forward|b\/f\s*balance|c\/f\s*balance|total\s+no\.?\s+of\s+deposits|hsbc\s+business\s+direct|hongkong\s+and\s+shanghai\s+banking|hang\s+seng\s+bank|bank\s+of\s+china\s*\(hong\s+kong\)|standard\s+chartered\s+bank|dbs\s+bank|承上結餘|結轉結餘|\b\d{3}-\d{6}-\d{3}\b/i.test(head)) {
    return { category: "02_BANKING", confidence: "high", reason: "Matched Bank Statement pattern" };
  }

  // 2. Payroll / IR56B / MPF
  if (/\bir56[bmefg]?\b|mpf|强積金|強積金|payslip|payroll|糧單|salary|employer's return/i.test(combined) ||
      /\bir56b\b|employer's return of remuneration|mandatory provident fund/i.test(head)) {
    return { category: "05_PAYROLL", confidence: "high", reason: "Matched IR56B/MPF/Payroll pattern" };
  }

  // 3. Loan / 100% SME Financing
  if (/百分百|repayment\s*schedule|loan|mortgage|facility|貸款|按揭|融資/i.test(combined) ||
      /repayment schedule|sme financing guarantee|loan account|principal repaid/i.test(head)) {
    return { category: "02_LOAN", confidence: "high", reason: "Matched Loan/100% SME Financing pattern" };
  }

  // 4. Prior-Year Audit Report, Financial Statements, Tax Computation
  if (/tax\s*comp|bir51|audit\s*report|fs\s*fy\d|financial\s*statement|報稅表|利得稅計算|審計報告|核數報告|trial\s*balance/i.test(combined) ||
      /profits tax computation|independent auditor's report|statement of profit or loss|assessable profit|loss carried forward/i.test(head)) {
    return { category: "07_PRIOR_YEAR", confidence: "high", reason: "Matched Tax Computation / Audit / FS pattern" };
  }

  // 5. Statutory Documents (HK Companies Registry & IRD BR forms)
  if (/\b(br|ci|m&a)\b|(?:^|[^a-z0-9])(nar|nnc|nsc|nr)[\s_-]?[12](?:[^a-z0-9]|$)|(?:^|[^a-z0-9])nd[\s_-]?2[ab]?(?:[^a-z0-9]|$)|business\s*reg|certificate\s*of\s*incorporation|annual\s*return|companies\s*registry|商業登記|註冊證書|周年申報|週年申報|公司註冊處|章程/i.test(combined) ||
      /certificate of incorporation|business registration certificate|form\s+nar\s*1|form\s+nnc\s*1|annual return|companies registry|周年申報表|公司註冊處/i.test(head)) {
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
