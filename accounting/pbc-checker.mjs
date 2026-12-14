// Stage 1: HK CPA Engagement PBC Completeness & 12-Month (+ Post-YE) Bank Continuity Checker.
import { parseBankStatementText } from "./bank-pdf-parser.mjs";

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function parseJson(raw, fallback) {
  try {
    const v = JSON.parse(raw || "");
    return v && typeof v === "object" ? v : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Resolve default FY end date (YYYY-MM-DD) from org_settings.financial_year_end ("MM-DD", default "03-31").
 */
export function resolveFyRange(fyEndParam, orgFye = "03-31") {
  let fyEnd = String(fyEndParam || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fyEnd)) {
    const mmdd = /^\d{2}-\d{2}$/.test(String(orgFye || "").trim()) ? String(orgFye).trim() : "03-31";
    const [mm, dd] = mmdd.split("-").map(Number);
    const now = new Date();
    const yr = now.getUTCFullYear();
    const cand = new Date(Date.UTC(yr, mm - 1, dd));
    // Pick the most recent or currently-closing financial year end (within 3 months ahead or most recent past)
    const threeMonthsAhead = new Date(now.getTime() + 95 * 86400_000);
    const targetYear = cand <= threeMonthsAhead ? yr : yr - 1;
    const lastDay = new Date(Date.UTC(targetYear, mm, 0)).getUTCDate();
    fyEnd = `${targetYear}-${pad2(mm)}-${pad2(Math.min(dd, lastDay))}`;
  }
  const [ey, em, ed] = fyEnd.split("-").map(Number);
  // fy_start = fy_end minus 1 year + 1 day
  const startDt = new Date(Date.UTC(ey - 1, em - 1, ed + 1));
  const fyStart = `${startDt.getUTCFullYear()}-${pad2(startDt.getUTCMonth() + 1)}-${pad2(startDt.getUTCDate())}`;
  return { fy_start: fyStart, fy_end: fyEnd };
}

/**
 * Build the 13 expected months: 12 months of [fy_start..fy_end] + 1st post-year-end month.
 */
export function buildExpectedMonths(fyStart, fyEnd) {
  const [sy, sm] = fyStart.split("-").map(Number);
  const months = [];
  for (let i = 0; i < 13; i++) {
    const dt = new Date(Date.UTC(sy, sm - 1 + i, 1));
    const ym = `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}`;
    months.push({
      ym,
      index: i + 1,
      is_post_ye: i === 12,
      label: ym,
    });
  }
  return months;
}

export const PBC_BUCKETS = [
  {
    key: "bank_cash",
    order: 1,
    title_tc: "1. 銀行及現金 (Bank & Cash)",
    title_en: "1. Bank & Cash",
    desc_tc: "全年 12 個月港幣/外幣銀行月結單、定期存款通知書，以及年結後第 1 個月月結單（作截止日及期後收款核對）。",
    desc_en: "12 months of HKD/FX bank statements, time deposit advices, plus 1st post-year-end month statement.",
    categories: ["02_BANKING", "02_LOAN"],
    required_docs_tc: ["12 個月銀行月結單", "年結後第 1 個月月結單", "定期存款 / 貸款結單（如適用）"],
    required_docs_en: ["12 months bank statements", "1st post-YE month statement", "Time deposit / loan statements (if any)"],
  },
  {
    key: "revenue",
    order: 2,
    title_tc: "2. 收入與應收 (Revenue & Receivables)",
    title_en: "2. Revenue & Receivables",
    desc_tc: "銷售發票 (Sales Invoices)、服務合約、收據或銷售總表，用於核對銀行入賬及確認應收賬款。",
    desc_en: "Sales invoices, customer contracts, receipts, or sales summaries for bank-in matching.",
    categories: ["03_REVENUE"],
    required_docs_tc: ["銷售發票 / 收據", "主要服務或銷售合約", "年結日應收賬款明細"],
    required_docs_en: ["Sales invoices / receipts", "Key contracts", "Year-end AR listing"],
  },
  {
    key: "expenses_payroll",
    order: 3,
    title_tc: "3. 費用、應付及薪酬 (Expenses & Payroll)",
    title_en: "3. Expenses, Payables & Payroll",
    desc_tc: "租金、水電煤、採購單據、IR56B / IR56M 僱主報稅表及強積金 (MPF) 供款紀錄。",
    desc_en: "Rent, utilities, vendor bills, IR56B/IR56M employer returns, and MPF contribution records.",
    categories: ["04_EXPENSE", "05_PAYROLL", "06_FIXED_ASSET"],
    required_docs_tc: ["主要開支及租金單據", "僱主報稅表 (IR56B / IR56M)", "強積金 (MPF) 供款紀錄"],
    required_docs_en: ["Key expense & rent bills", "Employer's Return (IR56B / IR56M)", "MPF contribution statements"],
  },
  {
    key: "prior_audit_tax",
    order: 4,
    title_tc: "4. 上年度審計及報稅資料 (Prior Audit & Tax)",
    title_en: "4. Prior Audit & Tax",
    desc_tc: "上年度經審計財務報表、詳細試算表 (Detailed TB)、利得稅報稅表 (BIR51) 及稅務計算表，以鎖定期初結餘及承前虧損。",
    desc_en: "Prior audited financial statements, detailed TB, BIR51, and tax computation to lock opening balances & tax losses B/F.",
    categories: ["07_PRIOR_YEAR"],
    required_docs_tc: ["上年度經審計財務報表", "利得稅計算表 / BIR51", "稅務局評稅通知書（如有）"],
    required_docs_en: ["Prior audited financial statements", "Profits Tax Computation / BIR51", "IRD Assessment Notice (if any)"],
  },
  {
    key: "statutory",
    order: 5,
    title_tc: "5. 法定公司文件 (Statutory Documents)",
    title_en: "5. Statutory Documents",
    desc_tc: "商業登記證 (BR)、公司註冊證書 (CI)、最新周年申報表 (NAR1) 及董事/股東名單，以建立關聯方監察名單。",
    desc_en: "Business Registration (BR), Certificate of Incorporation (CI), latest NAR1, and Directors/Shareholders register.",
    categories: ["01_STATUTORY"],
    required_docs_tc: ["有效商業登記證 (BR)", "周年申報表 (NAR1) / 註冊證書 (CI)", "董事及股東名單（關聯方核對）"],
    required_docs_en: ["Valid Business Registration (BR)", "Annual Return (NAR1) / CI", "Directors & Shareholders list"],
  },
];

const CAT_TO_BUCKET = {};
for (const b of PBC_BUCKETS) {
  for (const c of b.categories) CAT_TO_BUCKET[c] = b.key;
}

export function inferBucketFromFilename(name = "") {
  const s = String(name || "").toLowerCase();
  if (/(hsbc|hang\s*seng|bochk|scb|dbs|airwallex|bank|statement|月結單|對帳單|對賬單|結單|^\d{4}[-_](0?[1-9]|1[0-2])\b)/i.test(s)) {
    return "bank_cash";
  }
  if (/(bir51|tax\s*comp|audit\s*report|audited|prior|opening|試算表|審計報告|利得稅|評稅)/i.test(s)) {
    return "prior_audit_tax";
  }
  if (/((?:^|[^a-z0-9])(nar|nnc|nsc|nr)[\s_-]?[12](?:[^a-z0-9]|$)|(?:^|[^a-z0-9])nd[\s_-]?2[ab]?(?:[^a-z0-9]|$)|\bbr\b|business\s*reg|\bci\b|incorporation|annual\s*return|companies\s*registry|director|shareholder|statutory|商業登記|周年申報|週年申報|註冊證書|公司註冊處)/i.test(s)) {
    return "statutory";
  }
  if (/(ir56|mpf|payroll|salary|wages|rent|utility|clp|hkt|pccw|bill|receipt|expense|強積金|薪酬|租金|開支|發票報銷)/i.test(s)) {
    return "expenses_payroll";
  }
  if (/(sales|invoice|revenue|contract|客戶|銷售|收入)/i.test(s)) {
    return "revenue";
  }
  return null;
}

export function isLikelyBankStatementFile(file, review) {
  if (review && review.category === "02_BANKING") return true;
  const name = String(file?.name || "");
  if (!/\.pdf$/i.test(name) && String(file?.mime || "").toLowerCase() !== "application/pdf") return false;
  return inferBucketFromFilename(name) === "bank_cash";
}

/**
 * Infer statement YYYY-MM from parsed statement lines, period, or filename.
 */
export function inferStatementMonth(parsed, filename = "") {
  // 1. Filename patterns like 2024-2.pdf, 2025-01.pdf, HSBC_202504.pdf, 2025_03_stmt.pdf
  const fn = String(filename || "");
  let m = fn.match(/\b(20[1-3]\d)[-_](0?[1-9]|1[0-2])(?:\b|[-_.])/);
  if (m) return `${m[1]}-${pad2(m[2])}`;
  m = fn.match(/\b(20[1-3]\d)(0[1-9]|1[0-2])\b/);
  if (m) return `${m[1]}-${m[2]}`;

  // 2. Period end date or latest transaction date across sections
  const allDates = [];
  for (const sec of parsed?.sections || []) {
    for (const l of sec.lines || []) {
      if (l.date && /^\d{4}-\d{2}-\d{2}$/.test(l.date)) allDates.push(l.date);
    }
  }
  if (allDates.length) {
    allDates.sort();
    // Pick the modal YYYY-MM (most transactions) or latest date
    const counts = new Map();
    for (const d of allDates) {
      const ym = d.slice(0, 7);
      counts.set(ym, (counts.get(ym) || 0) + 1);
    }
    let bestYm = allDates[allDates.length - 1].slice(0, 7);
    let bestCnt = 0;
    for (const [ym, cnt] of counts.entries()) {
      if (cnt > bestCnt || (cnt === bestCnt && ym > bestYm)) {
        bestYm = ym;
        bestCnt = cnt;
      }
    }
    return bestYm;
  }

  // 3. Period text "to 31 Mar 2025"
  const period = String(parsed?.period || "");
  const monthsMap = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const pm = period.match(/(?:to|-|–)\s*\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(20\d{2})/i);
  if (pm) return `${pm[2]}-${pad2(monthsMap[pm[1].toLowerCase().slice(0, 3)])}`;
  const iso = period.match(/(20\d{2})[-/](0[1-9]|1[0-2])[-/]\d{2}/);
  if (iso) return `${iso[1]}-${iso[2]}`;

  return "";
}

/**
 * Fast zero-OCR month extractor from a filename (e.g. "2024-10.pdf", "2025-4.pdf", "2025-04-30.pdf", "202504_HSBC.pdf", "Oct 2024.pdf").
 * Returns "YYYY-MM" or "".
 */
export function inferMonthFromFilename(filename = "") {
  const fn = String(filename || "");
  // 1. YYYY-MM or YYYY_MM or YYYY-M (e.g. 2024-10.pdf, 2025-4.pdf, 2025-12-18.pdf)
  let m = fn.match(/(?:^|[^0-9])(20\d{2})[-_/](0?[1-9]|1[0-2])(?:[^0-9]|$)/);
  if (m) return `${m[1]}-${pad2(m[2])}`;
  // 2. Compact YYYYMM (e.g. 202410_statement.pdf)
  m = fn.match(/(?:^|[^0-9])(20\d{2})(0[1-9]|1[0-2])(?:[^0-9]|$)/);
  if (m) return `${m[1]}-${m[2]}`;
  // 3. Month name + Year (e.g. "Oct 2024.pdf", "2024-Mar.pdf")
  const monthsMap = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  m = fn.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s._-]*(20\d{2})\b/i);
  if (m) return `${m[2]}-${pad2(monthsMap[m[1].toLowerCase().slice(0, 3)])}`;
  m = fn.match(/\b(20\d{2})[\s._-]*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i);
  if (m) return `${m[1]}-${pad2(monthsMap[m[2].toLowerCase().slice(0, 3)])}`;
  return "";
}

/**
 * Check whether a file falls inside the active Financial Year audit scope (FY 12 months + 1st post-YE cut-off month).
 * Prior-year audit/tax and statutory documents are always in-scope.
 */
export function checkFileFyScope({ filename = "", detectedYm = "", fyStart = "", fyEnd = "", bucketKey = "" }) {
  const ym = detectedYm || inferMonthFromFilename(filename);
  // Only bank statements are strictly filtered by FY month window (12+1 months).
  // Revenue/expense/prior-year/statutory uploads (e.g. Jan 2025 contracts/WhatsApp photos for FY25/26 payouts)
  // are explicitly chosen by the user and must always remain in-scope.
  if (bucketKey !== "bank_cash") {
    return { in_scope: true, detected_ym: ym, reason_tc: "", reason_en: "" };
  }
  if (!ym || !fyStart || !fyEnd) {
    return { in_scope: true, detected_ym: ym, reason_tc: "", reason_en: "" };
  }
  const expected = buildExpectedMonths(fyStart, fyEnd);
  const minYm = expected[0]?.ym || fyStart.slice(0, 7);
  const maxYm = expected[expected.length - 1]?.ym || fyEnd.slice(0, 7);
  if (ym < minYm || ym > maxYm) {
    return {
      in_scope: false,
      detected_ym: ym,
      reason_tc: `非本財政年度 (${ym}，審計期 ${minYm}–${maxYm})，已自動略過`,
      reason_en: `Outside active FY (${ym}; audit window ${minYm}–${maxYm}) — auto-skipped`,
    };
  }
  return { in_scope: true, detected_ym: ym, reason_tc: "", reason_en: "" };
}

/**
 * Scan a list of bank PDF files and return structured per-sub-account monthly scan records.
 * Skips OCR completely for files whose filename clearly falls outside the active FY window.
 */
export async function scanBankStatementFiles(files, extractTextFn, fyRange = null) {
  const scans = [];
  for (const f of files) {
    // Fast zero-OCR FY scope pre-check on filename
    if (fyRange?.fy_start && fyRange?.fy_end) {
      const preScope = checkFileFyScope({ filename: f.name, fyStart: fyRange.fy_start, fyEnd: fyRange.fy_end, bucketKey: "bank_cash" });
      if (!preScope.in_scope) {
        scans.push({
          file_id: f.id,
          file_name: f.name,
          ym: preScope.detected_ym,
          out_of_fy: true,
          skipped_reason: preScope.reason_tc,
          scanned_at: new Date().toISOString(),
        });
        continue;
      }
    }
    let pushedForFile = 0;
    try {
      const extracted = await extractTextFn(f);
      const rawText = typeof extracted === "string" ? extracted : String(extracted?.text || "");
      if (rawText.trim()) {
        const parsed = parseBankStatementText(rawText, f.name);
        const ym = inferStatementMonth(parsed, f.name);
        if (fyRange?.fy_start && fyRange?.fy_end && ym) {
          const postScope = checkFileFyScope({ filename: f.name, detectedYm: ym, fyStart: fyRange.fy_start, fyEnd: fyRange.fy_end, bucketKey: "bank_cash" });
          if (!postScope.in_scope) {
            scans.push({
              file_id: f.id,
              file_name: f.name,
              ym,
              out_of_fy: true,
              skipped_reason: postScope.reason_tc,
              scanned_at: new Date().toISOString(),
            });
            continue;
          }
        }
        const sections = (parsed.sections && parsed.sections.length)
          ? parsed.sections
          : [{
              name: parsed.currency ? `${parsed.currency} Account` : "Main Account",
              currency: parsed.currency || "HKD",
              opening_balance: parsed.opening_balance,
              closing_balance: parsed.closing_balance,
              total_in: parsed.total_in || 0,
              total_out: parsed.total_out || 0,
              variance: parsed.variance,
              balanced: parsed.balanced,
              lines: parsed.lines || [],
            }];

        for (const sec of sections) {
          // Skip completely empty sections with no opening, closing, or lines
          if (sec.opening_balance === null && sec.closing_balance === null && !(sec.lines || []).length) continue;
          const accountKey = `${parsed.bank_name || "Bank"} · ${sec.name || "Main"} (${sec.currency || "HKD"})`;
          scans.push({
            file_id: f.id,
            file_name: f.name,
            bank_name: parsed.bank_name || "",
            account_number: parsed.account_number || "",
            account_key: accountKey,
            section_name: sec.name || "Main",
            currency: sec.currency || parsed.currency || "HKD",
            ym,
            period: parsed.period || "",
            opening_balance: sec.opening_balance,
            closing_balance: sec.closing_balance,
            total_in: round2(sec.total_in || 0),
            total_out: round2(sec.total_out || 0),
            internal_variance: sec.variance !== null && sec.variance !== undefined ? round2(sec.variance) : null,
            internal_balanced: sec.balanced,
            line_count: (sec.lines || []).length,
            scanned_at: new Date().toISOString(),
          });
          pushedForFile++;
        }
      }
    } catch {
      // Ignore unparseable non-statement PDFs silently
    }
    if (!pushedForFile) {
      // Cache sentinel so unparseable/scanned PDFs aren't re-OCRed on every checklist load
      scans.push({ file_id: f.id, file_name: f.name, unparsed: true, scanned_at: new Date().toISOString() });
    }
  }
  return scans;
}

/**
 * Evaluate 13-month continuity across scanned bank PDFs and imported bank_statement_lines.
 */
export function evaluateBankContinuity(expectedMonths, scans = [], importedMonthCounts = new Map()) {
  const expectedSet = new Set(expectedMonths.map((m) => m.ym));
  // Group scans by account_key (ignore out-of-FY and unparsed sentinel records)
  const byAccount = new Map();
  for (const s of scans) {
    if (!s.ym || s.out_of_fy || s.unparsed) continue;
    const key = s.account_key || "Main Bank Account";
    if (!byAccount.has(key)) byAccount.set(key, new Map());
    const map = byAccount.get(key);
    // Keep the scan with more lines or fresher scan if duplicate month
    const existing = map.get(s.ym);
    if (!existing || (s.line_count || 0) >= (existing.line_count || 0)) {
      map.set(s.ym, s);
    }
  }

  // If no PDFs scanned yet, still show a primary account timeline backed by imported bank_statement_lines
  if (byAccount.size === 0) {
    byAccount.set("Primary Bank Account (HKD)", new Map());
  }

  const accounts = [];
  let totalMissingMonths = 0;
  let totalContinuityBreaks = 0;
  let totalInternalBreaks = 0;

  for (const [accountKey, monthMap] of byAccount.entries()) {
    const timeline = [];
    let prevClosing = null;
    let prevYm = null;
    let receivedCount = 0;
    let verifiedCount = 0;
    let missingCount = 0;
    let continuityBreaks = 0;

    for (const em of expectedMonths) {
      const scan = monthMap.get(em.ym) || null;
      const importedLines = importedMonthCounts.get(em.ym) || 0;

      if (!scan && importedLines === 0) {
        missingCount++;
        timeline.push({
          ym: em.ym,
          is_post_ye: em.is_post_ye,
          status: "missing",
          file_id: null,
          file_name: "",
          opening_balance: null,
          total_in: 0,
          total_out: 0,
          closing_balance: null,
          internal_variance: null,
          internal_balanced: null,
          prev_closing: prevClosing,
          prev_ym: prevYm,
          continuity_variance: null,
          continuity_ok: null,
          imported_lines: 0,
        });
        prevClosing = null;
        prevYm = null;
        continue;
      }

      receivedCount++;
      if (!scan && importedLines > 0) {
        timeline.push({
          ym: em.ym,
          is_post_ye: em.is_post_ye,
          status: "imported_only",
          file_id: null,
          file_name: "",
          opening_balance: null,
          total_in: 0,
          total_out: 0,
          closing_balance: null,
          internal_variance: null,
          internal_balanced: null,
          prev_closing: prevClosing,
          prev_ym: prevYm,
          continuity_variance: null,
          continuity_ok: null,
          imported_lines: importedLines,
        });
        prevClosing = null;
        prevYm = null;
        continue;
      }

      let continuityVariance = null;
      let continuityOk = null;
      if (prevClosing !== null && scan.opening_balance !== null) {
        continuityVariance = round2(scan.opening_balance - prevClosing);
        continuityOk = Math.abs(continuityVariance) < 0.01;
        if (!continuityOk) continuityBreaks++;
      }

      const internalOk = scan.internal_balanced !== false;
      if (scan.internal_balanced === false) totalInternalBreaks++;

      let status = "verified";
      if (continuityOk === false || !internalOk) status = "mismatch";
      else if (scan.opening_balance === null || scan.closing_balance === null) status = "partial";
      else verifiedCount++;

      timeline.push({
        ym: em.ym,
        is_post_ye: em.is_post_ye,
        status,
        file_id: scan.file_id,
        file_name: scan.file_name,
        opening_balance: scan.opening_balance,
        total_in: scan.total_in,
        total_out: scan.total_out,
        closing_balance: scan.closing_balance,
        internal_variance: scan.internal_variance,
        internal_balanced: scan.internal_balanced,
        prev_closing: prevClosing,
        prev_ym: prevYm,
        continuity_variance: continuityVariance,
        continuity_ok: continuityOk,
        imported_lines: importedLines,
        line_count: scan.line_count || 0,
      });

      prevClosing = scan.closing_balance;
      prevYm = em.ym;
    }

    totalMissingMonths += missingCount;
    totalContinuityBreaks += continuityBreaks;

    // Also report any scanned bank PDFs outside this FY so user knows if they uploaded a different year's statement
    const outOfPeriodScans = [];
    for (const [ym, s] of monthMap.entries()) {
      if (!expectedSet.has(ym)) {
        outOfPeriodScans.push({ ym, file_name: s.file_name, opening_balance: s.opening_balance, closing_balance: s.closing_balance });
      }
    }
    outOfPeriodScans.sort((a, b) => a.ym.localeCompare(b.ym));

    accounts.push({
      account_key: accountKey,
      received_count: receivedCount,
      verified_count: verifiedCount,
      missing_count: missingCount,
      continuity_breaks: continuityBreaks,
      timeline,
      out_of_period_scans: outOfPeriodScans,
    });
  }

  return {
    expected_months: expectedMonths,
    accounts,
    summary: {
      accounts_count: accounts.length,
      expected_months_count: expectedMonths.length,
      missing_months_count: totalMissingMonths,
      continuity_breaks_count: totalContinuityBreaks,
      internal_breaks_count: totalInternalBreaks,
      all_continuous: totalMissingMonths === 0 && totalContinuityBreaks === 0 && totalInternalBreaks === 0,
    },
  };
}

/**
 * Compute full Stage 1 PBC Engagement Checklist for a client & financial year.
 */
export async function computePbcChecklist(ledger, { clientId, fyEndParam, forceRescan = false, extractTextFn = null }) {
  const db = ledger.db;
  const client = await ledger.getClient(clientId);
  const org = (await db.get("SELECT financial_year_end, base_currency FROM org_settings WHERE client_id=?", client.id)) || {};
  const { fy_start, fy_end } = resolveFyRange(fyEndParam, org.financial_year_end || "03-31");
  const expectedMonths = buildExpectedMonths(fy_start, fy_end);

  // Load or initialize persisted engagement record
  let eng = await db.get("SELECT * FROM pbc_engagements WHERE client_id=? AND fy_end=?", client.id, fy_end);
  const manualItems = parseJson(eng?.items_json, {});
  let cachedScans = parseJson(eng?.bank_scans_json, []);
  if (!Array.isArray(cachedScans)) cachedScans = [];

  // Load client files, folders & document analysis reviews
  const [files, folders, reviews, bankLines, draftJournals, openingEntries, invoicesCountRow, billsCountRow] = await Promise.all([
    db.all(
      `SELECT f.id, f.name, f.mime, f.size, f.source, f.folder_id, ff.name AS folder_name, f.created_at
       FROM client_files f
       LEFT JOIN file_folders ff ON ff.id = f.folder_id
       WHERE f.client_id=? ORDER BY f.created_at DESC`,
      client.id
    ),
    db.all("SELECT id, name, parent_id FROM file_folders WHERE client_id=?", client.id),
    db.all("SELECT * FROM document_analysis_reviews WHERE client_id=? ORDER BY created_at DESC", client.id),
    db.all(
      `SELECT l.id, l.date, l.money_in, l.money_out, l.description,
              (EXISTS(SELECT 1 FROM bank_matches m WHERE m.statement_line_id = l.id)
               OR EXISTS(SELECT 1 FROM bank_match_allocations a WHERE a.statement_line_id = l.id)) AS matched
       FROM bank_statement_lines l
       WHERE l.client_id=? AND l.date >= ? AND l.date <= ?`,
      client.id, fy_start, `${expectedMonths[12].ym}-31`
    ),
    db.all("SELECT id, entry_no, date, memo FROM journal_entries WHERE client_id=? AND status='draft' AND date >= ? AND date <= ? ORDER BY date DESC", client.id, fy_start, fy_end),
    db.all(
      `SELECT je.id, je.entry_no, je.date, je.memo, je.source_type, je.status,
              COALESCE(SUM(jl.debit), 0) AS total_debit,
              COALESCE(SUM(jl.credit), 0) AS total_credit
       FROM journal_entries je
       LEFT JOIN journal_lines jl ON jl.entry_id = je.id
       WHERE je.client_id=? AND je.status='posted'
         AND (je.source_type IN ('opening','conversion') OR LOWER(je.memo) LIKE '%opening%' OR LOWER(je.memo) LIKE '%conversion%' OR je.date < ?)
       GROUP BY je.id
       ORDER BY je.date ASC`,
      client.id, fy_start
    ),
    db.get("SELECT COUNT(*) AS cnt FROM documents WHERE client_id=? AND kind='invoice' AND status='issued' AND date >= ? AND date <= ?", client.id, fy_start, fy_end),
    db.get("SELECT COUNT(*) AS cnt FROM documents WHERE client_id=? AND kind='bill' AND status='issued' AND date >= ? AND date <= ?", client.id, fy_start, fy_end),
  ]);

  const folderById = new Map(folders.map((fo) => [fo.id, fo]));
  const resolveFolderChain = (folderId) => {
    const names = [];
    let cur = folderId ? folderById.get(folderId) : null;
    let guard = 0;
    while (cur && guard++ < 12) {
      names.unshift(cur.name);
      cur = cur.parent_id ? folderById.get(cur.parent_id) : null;
    }
    return { rootName: names[0] || "", subpath: names.length > 1 ? names.slice(1).join("/") : "", fullPath: names.join("/") };
  };

  const reviewByFile = new Map();
  for (const r of reviews) {
    if (!reviewByFile.has(r.file_id)) reviewByFile.set(r.file_id, r);
  }

  // Scan any unscanned bank PDFs (or rescan all if requested)
  const fileIds = new Set(files.map((f) => f.id));
  cachedScans = cachedScans.filter((s) => fileIds.has(s.file_id));
  const scannedIds = new Set(cachedScans.map((s) => s.file_id));
  const bankPdfCandidates = files.filter((f) => isLikelyBankStatementFile(f, reviewByFile.get(f.id)));
  const toScan = forceRescan ? bankPdfCandidates : bankPdfCandidates.filter((f) => !scannedIds.has(f.id));

  if (extractTextFn && toScan.length) {
    const fresh = await scanBankStatementFiles(toScan, extractTextFn, { fy_start, fy_end });
    const keepOld = forceRescan ? [] : cachedScans.filter((s) => !toScan.some((f) => f.id === s.file_id));
    cachedScans = [...keepOld, ...fresh];
    await db.run(
      `INSERT INTO pbc_engagements (client_id, fy_end, fy_start, items_json, bank_scans_json, updated_at)
       VALUES (?, ?, ?, ?, ?, NOW())
       ON CONFLICT (client_id, fy_end) DO UPDATE SET bank_scans_json=EXCLUDED.bank_scans_json, updated_at=NOW()`,
      client.id, fy_end, fy_start, JSON.stringify(manualItems), JSON.stringify(cachedScans)
    );
  }

  // Map imported bank_statement_lines per YYYY-MM
  const importedMonthCounts = new Map();
  let unreconciledBankCount = 0;
  for (const l of bankLines) {
    const ym = String(l.date || "").slice(0, 7);
    if (ym) importedMonthCounts.set(ym, (importedMonthCounts.get(ym) || 0) + 1);
    if (!l.matched && l.date >= fy_start && l.date <= fy_end) unreconciledBankCount++;
  }

  const bankContinuity = evaluateBankContinuity(expectedMonths, cachedScans, importedMonthCounts);

  const scanByFile = new Map();
  for (const s of cachedScans) {
    if (!scanByFile.has(s.file_id) || s.ym) scanByFile.set(s.file_id, s);
  }

  // Build 5 Document Buckets (tagging each file with in-FY vs out-of-FY scope)
  const buckets = PBC_BUCKETS.map((b) => {
    const matchedFiles = [];
    for (const f of files) {
      const rev = reviewByFile.get(f.id);
      const revBucket = rev?.category ? CAT_TO_BUCKET[rev.category] : null;
      const chain = resolveFolderChain(f.folder_id);
      const folderBucket = chain.rootName ? inferBucketFromFilename(chain.rootName) : (f.folder_name ? inferBucketFromFilename(f.folder_name) : null);
      const inferred = revBucket || folderBucket || inferBucketFromFilename(f.name);
      if (inferred === b.key) {
        const sc = scanByFile.get(f.id);
        const scope = checkFileFyScope({
          filename: chain.subpath ? `${chain.subpath}/${f.name}` : f.name,
          detectedYm: sc?.ym || "",
          fyStart: fy_start,
          fyEnd: fy_end,
          bucketKey: b.key,
        });
        const outOfFy = Boolean(sc?.out_of_fy) || !scope.in_scope;
        matchedFiles.push({
          file_id: f.id,
          name: f.name,
          subpath: chain.subpath,
          category: rev?.category || "",
          review_id: rev?.id || null,
          review_status: rev?.status || "unanalysed",
          needs_review: Boolean(rev?.needs_review),
          created_at: f.created_at,
          detected_ym: sc?.ym || scope.detected_ym || "",
          out_of_fy: outOfFy,
          fy_scope_reason: outOfFy ? (sc?.skipped_reason || scope.reason_tc) : "",
        });
      }
    }

    // Sort in-FY files first, out-of-FY files after
    matchedFiles.sort((a, bFile) => Number(a.out_of_fy) - Number(bFile.out_of_fy));
    const inFyFiles = matchedFiles.filter((f) => !f.out_of_fy);
    const outOfFyCount = matchedFiles.length - inFyFiles.length;

    const manual = manualItems[b.key] || {};
    const approvedFiles = inFyFiles.filter((f) => f.review_status === "approved" || f.review_status === "reviewed");
    const hasLedgerData =
      (b.key === "revenue" && Number(invoicesCountRow?.cnt || 0) > 0) ||
      (b.key === "expenses_payroll" && Number(billsCountRow?.cnt || 0) > 0) ||
      (b.key === "bank_cash" && bankLines.length > 0);

    // Determine auto status (based strictly on in-FY files)
    let autoStatus = "missing";
    if (b.key === "bank_cash") {
      if (bankContinuity.summary.all_continuous) autoStatus = "verified";
      else if (inFyFiles.length > 0 || bankLines.length > 0) autoStatus = "partial";
    } else if (approvedFiles.length > 0) {
      autoStatus = "verified";
    } else if (inFyFiles.length > 0 || hasLedgerData) {
      autoStatus = "uploaded";
    }

    const effectiveStatus = manual.status && ["verified", "waived", "missing", "uploaded"].includes(manual.status)
      ? manual.status
      : autoStatus;

    return {
      key: b.key,
      order: b.order,
      title_tc: b.title_tc,
      title_en: b.title_en,
      desc_tc: b.desc_tc,
      desc_en: b.desc_en,
      required_docs_tc: b.required_docs_tc,
      required_docs_en: b.required_docs_en,
      auto_status: autoStatus,
      manual_status: manual.status || "",
      status: effectiveStatus,
      note: manual.note || "",
      file_count: inFyFiles.length,
      total_file_count: matchedFiles.length,
      out_of_fy_count: outOfFyCount,
      approved_count: approvedFiles.length,
      files: matchedFiles.slice(0, 100),
    };
  });

  // Opening Balances Check
  const hasOpening = openingEntries.length > 0;
  const openingBalanced = hasOpening && openingEntries.every((e) => Number(e.total_debit) === Number(e.total_credit) && Number(e.total_debit) > 0);
  const openingTotalDebit = round2(openingEntries.reduce((s, e) => s + Number(e.total_debit || 0), 0) / 100);
  const openingManual = manualItems.opening_balances || {};
  const openingStatus = openingManual.status || (openingBalanced ? "verified" : hasOpening ? "partial" : "missing");

  const openingBalances = {
    status: openingStatus,
    auto_status: openingBalanced ? "verified" : hasOpening ? "partial" : "missing",
    manual_status: openingManual.status || "",
    note: openingManual.note || "",
    entries_count: openingEntries.length,
    balanced: openingBalanced,
    total_debit: openingTotalDebit,
    entries: openingEntries.slice(0, 10).map((e) => ({
      id: e.id,
      entry_no: e.entry_no,
      date: e.date,
      memo: e.memo,
      source_type: e.source_type,
      amount: round2(Number(e.total_debit || 0) / 100),
    })),
  };

  // Unresolved Items Aggregation
  const unanalysedFiles = files.filter((f) => !reviewByFile.has(f.id));
  const pendingReviews = reviews.filter((r) => r.status !== "approved" || r.needs_review);
  const openExceptions = [];
  for (const r of reviews) {
    const excs = parseJson(r.exceptions, []);
    if (Array.isArray(excs)) {
      for (const ex of excs) {
        if (r.status !== "approved") {
          openExceptions.push({
            review_id: r.id,
            file_id: r.file_id,
            category: r.category || "",
            description: ex.description || "",
            resolution: ex.resolution || "",
          });
        }
      }
    }
  }

  const unresolved = {
    unanalysed_files_count: unanalysedFiles.length,
    pending_reviews_count: pendingReviews.length,
    open_exceptions_count: openExceptions.length,
    unreconciled_bank_lines_count: unreconciledBankCount,
    draft_journals_count: draftJournals.length,
    total_count: unanalysedFiles.length + pendingReviews.length + openExceptions.length + unreconciledBankCount + draftJournals.length,
    open_exceptions: openExceptions.slice(0, 15),
    draft_journals: draftJournals.slice(0, 10),
  };

  // Overall Engagement Progress
  const checks = [
    ...buckets.map((b) => b.status === "verified" || b.status === "waived"),
    bankContinuity.summary.all_continuous,
    openingBalances.status === "verified" || openingBalances.status === "waived",
    unresolved.total_count === 0,
  ];
  const passedChecks = checks.filter(Boolean).length;
  const readinessPct = Math.round((passedChecks / checks.length) * 100);

  return {
    client_id: client.id,
    client_name: client.name,
    currency: client.currency || org.base_currency || "HKD",
    fy_start,
    fy_end,
    readiness_pct: readinessPct,
    passed_checks: passedChecks,
    total_checks: checks.length,
    buckets,
    bank_continuity: bankContinuity,
    opening_balances: openingBalances,
    unresolved,
    updated_at: eng?.updated_at || null,
  };
}

/**
 * Save manual verification / waiver / note for a PBC item.
 */
export async function updatePbcItem(db, { clientId, fyStart, fyEnd, itemKey, status, note }) {
  const existing = await db.get("SELECT items_json, bank_scans_json FROM pbc_engagements WHERE client_id=? AND fy_end=?", clientId, fyEnd);
  const items = parseJson(existing?.items_json, {});
  const scansJson = existing?.bank_scans_json || "[]";
  if (!status && !note) {
    delete items[itemKey];
  } else {
    items[itemKey] = {
      ...(items[itemKey] || {}),
      ...(status !== undefined ? { status } : {}),
      ...(note !== undefined ? { note } : {}),
      updated_at: new Date().toISOString(),
    };
  }
  await db.run(
    `INSERT INTO pbc_engagements (client_id, fy_end, fy_start, items_json, bank_scans_json, updated_at)
     VALUES (?, ?, ?, ?, ?, NOW())
     ON CONFLICT (client_id, fy_end) DO UPDATE SET items_json=EXCLUDED.items_json, updated_at=NOW()`,
    clientId, fyEnd, fyStart, JSON.stringify(items), scansJson
  );
  return items;
}
