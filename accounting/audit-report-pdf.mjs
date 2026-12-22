// Draft Hong Kong Statutory Audit Report PDF Generator (SME-FRS, Cap. 622)
// Styled and structured directly after "Grand Bridge FS FY26 v2.pdf":
//   - Classic serif typography (Times-Roman / Times-Bold / Times-Italic), crisp black ink on A4
//   - Bottom double horizontal rule on every page + right-aligned "- N -" numbering on pages 1-12
//   - 14 PDF pages: Cover, Contents, Director's Report (1-2), Independent Auditor's Report (3-5),
//     Income Statement (6), Statement of Financial Position (7), Notes 1-13 (8-11),
//     Detailed Income Statement for Management Purpose Only (12)
import PDFDocument from "pdfkit";

const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function formatLongDate(iso) {
  const s = String(iso || "").trim();
  const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return s || "31 March 2026";
  const day = Number(m[3]);
  const mon = MONTHS_LONG[Number(m[2]) - 1] || "March";
  return `${day} ${mon} ${m[1]}`;
}

function yearOf(iso, fallback = "2026") {
  const m = String(iso || "").match(/^(\d{4})/);
  return m ? m[1] : String(fallback);
}

function curSymbol(cur) {
  const c = String(cur || "HKD").toUpperCase();
  if (c === "HKD") return "HK$";
  if (c === "USD") return "US$";
  if (c === "CNY" || c === "RMB") return "RMB";
  return c;
}

function fmtAcct(n, { negate = false } = {}) {
  const raw = Number(n || 0);
  if (!Number.isFinite(raw) || Math.abs(raw) < 0.5) return "-";
  const val = Math.round(negate ? -Math.abs(raw) : raw);
  if (val === 0) return "-";
  const absStr = Math.abs(val).toLocaleString("en-US");
  return val < 0 ? `(${absStr})` : absStr;
}

function fmtInt(n) {
  const raw = Number(String(n ?? "").replace(/,/g, ""));
  if (!Number.isFinite(raw)) return String(n || "0");
  return Math.round(raw).toLocaleString("en-US");
}

function r0(n) {
  return Math.round(Number(n || 0));
}

function toTitleCaseCompany(name) {
  const s = String(name || "").trim();
  if (!s) return "Hong Kong Company Limited";
  if (s === s.toUpperCase()) {
    return s
      .toLowerCase()
      .replace(/\b([a-z])/g, (m) => m.toUpperCase())
      .replace(/\bCo\.\b/g, "Co.")
      .replace(/\bOf\b/g, "of")
      .replace(/\bAnd\b/g, "and")
      .replace(/\bThe\b/g, "the");
  }
  return s;
}

function sumMatching(rows, re) {
  const cur = (rows || []).filter((r) => re.test(String(r.name || ""))).reduce((s, r) => s + Number(r.current || 0), 0);
  const pri = (rows || []).filter((r) => re.test(String(r.name || ""))).reduce((s, r) => s + Number(r.prior || 0), 0);
  return { current: cur, prior: pri };
}

function numOr(overrideVal, fallback) {
  if (overrideVal === undefined || overrideVal === null || overrideVal === "") return Number(fallback || 0);
  const n = Number(String(overrideVal).replace(/,/g, ""));
  return Number.isFinite(n) ? n : Number(fallback || 0);
}

export function resolveDraftReportModel({ pack = {}, statutory = {}, options = {}, overrides = {} } = {}) {
  const ov = overrides && typeof overrides === "object" ? overrides : {};
  const p = pack.period || {};
  const fyeIso = String(ov.period_to || p.to || options.to || "2026-03-31").trim();
  const priorFyeIso = p.prior_to || `${Number(yearOf(fyeIso)) - 1}${fyeIso.slice(4)}`;
  const rawCompanyName = String(ov.company_name_en || statutory.company_name_en || pack.company?.legal_name || "HONG KONG COMPANY LIMITED").trim();
  const regOffice = String(ov.registered_office || statutory.registered_office || pack.company?.registered_office || "Hong Kong").trim();
  const principalActivity = String(ov.principal_activities || statutory.business_nature || pack.company?.principal_activities || "general trading and service provision").trim();

  const dirList = Array.isArray(ov.directors) && ov.directors.filter(Boolean).length
    ? ov.directors.map((d) => String(d || "").trim()).filter(Boolean)
    : (Array.isArray(statutory.directors) && statutory.directors.length
        ? statutory.directors.map((d) => String(d.name || "").trim()).filter(Boolean)
        : (Array.isArray(pack.company?.directors) && pack.company.directors.length
            ? pack.company.directors.map((d) => String(d || "").trim()).filter(Boolean)
            : ["[Director Name]"]));

  const auditorFirm = String(ov.auditor_firm || options.auditor_firm || pack.company?.auditor_firm || "[Certified Public Accountants]").trim();
  const auditorCert = String(ov.auditor_cert ?? options.auditor_cert ?? "").trim();
  const reportDate = String(ov.report_date || options.report_date || new Date().toISOString().slice(0, 10)).trim();
  const isDraft = ov.is_draft !== undefined ? Boolean(ov.is_draft) : (options.is_draft !== false);

  const isData = pack.income_statement || {};
  const incomeRows = isData.income || [];
  const expenseRows = isData.expenses || [];
  const baseOtherIncome = incomeRows.filter((r) => /interest|other|sundry|dividend|refund|利息|其他/i.test(String(r.name || "")));
  const baseRevRows = incomeRows.filter((r) => !baseOtherIncome.includes(r));
  const baseFinanceRows = expenseRows.filter((r) => /finance|loan\s*int|bank\s*int.*exp|interest\s*exp|利息支出/i.test(String(r.name || "")));
  const baseAdminRows = expenseRows.filter((r) => !baseFinanceRows.includes(r));

  const detIncomeRows = Array.isArray(ov.det_income_rows) ? ov.det_income_rows : baseRevRows.map((r) => ({ name: r.name, current: r.current, prior: r.prior }));
  const detOtherRows = Array.isArray(ov.det_other_rows) ? ov.det_other_rows : baseOtherIncome.map((r) => ({ name: r.name, current: r.current, prior: r.prior }));
  const detFinanceRows = Array.isArray(ov.det_finance_rows) ? ov.det_finance_rows : baseFinanceRows.map((r) => ({ name: r.name, current: r.current, prior: r.prior }));
  const detAdminRows = Array.isArray(ov.det_admin_rows) ? ov.det_admin_rows : baseAdminRows.map((r) => ({ name: r.name, current: r.current, prior: r.prior }));

  const revenueCur = numOr(ov.is_revenue_cur, detIncomeRows.reduce((s, r) => s + Number(r.current || 0), 0));
  const revenuePri = numOr(ov.is_revenue_pri, detIncomeRows.reduce((s, r) => s + Number(r.prior || 0), 0));
  const otherIncCur = numOr(ov.is_other_cur, detOtherRows.reduce((s, r) => s + Number(r.current || 0), 0));
  const otherIncPri = numOr(ov.is_other_pri, detOtherRows.reduce((s, r) => s + Number(r.prior || 0), 0));
  const finCur = numOr(ov.is_fin_cur, detFinanceRows.reduce((s, r) => s + Number(r.current || 0), 0));
  const finPri = numOr(ov.is_fin_pri, detFinanceRows.reduce((s, r) => s + Number(r.prior || 0), 0));
  const adminCur = numOr(ov.is_admin_cur, detAdminRows.reduce((s, r) => s + Number(r.current || 0), 0));
  const adminPri = numOr(ov.is_admin_pri, detAdminRows.reduce((s, r) => s + Number(r.prior || 0), 0));
  const taxCur = numOr(ov.is_tax_cur, isData.income_tax?.current || 0);
  const taxPri = numOr(ov.is_tax_pri, isData.income_tax?.prior || 0);

  const auditFeeBase = sumMatching(expenseRows, /audit\s*fee|核數|審計費/i);
  const dirEmolBase = sumMatching(expenseRows, /director|董事/i);
  const staffSalBase = sumMatching(expenseRows, /salar|wage|payroll|mpf|staff|薪酬|工資/i);
  const bankIntBase = sumMatching(incomeRows, /bank\s*interest|interest\s*income|利息/i);

  const bsData = pack.balance_sheet || {};
  const assetRows = Array.isArray(ov.bs_assets) ? ov.bs_assets : (bsData.assets || []).map((r) => ({ name: r.name, current: r.current, prior: r.prior }));
  const liabRows = Array.isArray(ov.bs_liabilities) ? ov.bs_liabilities : (bsData.liabilities || []).map((r) => ({ name: r.name, current: r.current, prior: r.prior }));
  const eqRows = bsData.equity || [];
  const shareCapRow = eqRows.find((r) => /share\s*cap|股本|issued\s*cap/i.test(String(r.name || "")));
  const shareCapCur = numOr(ov.bs_share_cap_cur, shareCapRow ? Number(shareCapRow.current || 0) : (Number(String(statutory.paid_up_capital || "").replace(/,/g, "")) || 0));
  const shareCapPri = numOr(ov.bs_share_cap_pri, shareCapRow ? Number(shareCapRow.prior || 0) : shareCapCur);
  const issuedSharesText = String(ov.issued_shares_text || (statutory.issued_shares ? `${fmtInt(statutory.issued_shares)} Ordinary Shares` : `${fmtInt(shareCapCur || 1)} Ordinary Shares`)).trim();
  const bankBorrowBase = sumMatching(liabRows, /loan|borrow|mortgage|financing|sme|貸款|借款/i);

  return {
    fyeIso, priorFyeIso,
    company_name_en: rawCompanyName,
    registered_office: regOffice,
    principal_activities: principalActivity,
    directors: dirList,
    auditor_firm: auditorFirm,
    auditor_cert: auditorCert,
    report_date: reportDate,
    is_draft: isDraft,
    // Texts (empty string means use standard statutory default)
    dr_results_text: String(ov.dr_results_text || ""),
    dr_management_text: String(ov.dr_management_text || ""),
    dr_business_review_text: String(ov.dr_business_review_text || ""),
    aud_opinion_text: String(ov.aud_opinion_text || ""),
    aud_basis_text: String(ov.aud_basis_text || ""),
    aud_other_info_text: String(ov.aud_other_info_text || ""),
    note1_text: String(ov.note1_text || ""),
    note2_text: String(ov.note2_text || ""),
    note5_tax_text: String(ov.note5_tax_text || ""),
    note7_director_amt_text: String(ov.note7_director_amt_text || ""),
    note11_going_concern_text: String(ov.note11_going_concern_text || ""),
    note12_contingent_text: String(ov.note12_contingent_text || ""),
    note13_approval_text: String(ov.note13_approval_text || ""),
    // Figures
    is_revenue_cur: revenueCur, is_revenue_pri: revenuePri,
    is_other_cur: otherIncCur, is_other_pri: otherIncPri,
    is_fin_cur: finCur, is_fin_pri: finPri,
    is_admin_cur: adminCur, is_admin_pri: adminPri,
    is_tax_cur: taxCur, is_tax_pri: taxPri,
    bank_int_cur: numOr(ov.bank_int_cur, bankIntBase.current),
    bank_int_pri: numOr(ov.bank_int_pri, bankIntBase.prior),
    note4_audit_fee_cur: numOr(ov.note4_audit_fee_cur, auditFeeBase.current),
    note4_audit_fee_pri: numOr(ov.note4_audit_fee_pri, auditFeeBase.prior),
    note4_staff_cur: numOr(ov.note4_staff_cur, dirEmolBase.current + staffSalBase.current),
    note4_staff_pri: numOr(ov.note4_staff_pri, dirEmolBase.prior + staffSalBase.prior),
    note6_dir_fees_cur: numOr(ov.note6_dir_fees_cur, 0),
    note6_dir_fees_pri: numOr(ov.note6_dir_fees_pri, 0),
    note6_dir_other_cur: numOr(ov.note6_dir_other_cur, dirEmolBase.current),
    note6_dir_other_pri: numOr(ov.note6_dir_other_pri, dirEmolBase.prior),
    note9_borrowing_cur: numOr(ov.note9_borrowing_cur, bankBorrowBase.current),
    note9_borrowing_pri: numOr(ov.note9_borrowing_pri, bankBorrowBase.prior),
    bs_assets: assetRows,
    bs_liabilities: liabRows,
    bs_share_cap_cur: shareCapCur,
    bs_share_cap_pri: shareCapPri,
    issued_shares_text: issuedSharesText,
    det_income_rows: detIncomeRows,
    det_other_rows: detOtherRows,
    det_finance_rows: detFinanceRows,
    det_admin_rows: detAdminRows,
  };
}

export function buildDraftAuditReportPdf({ pack = {}, statutory = {}, options = {}, overrides = {} } = {}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 44, bottom: 36, left: 70, right: 62 },
      bufferPages: true,
      autoFirstPage: true,
    });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const PAGE_W = doc.page.width; // 595.28
    const L = 70;
    const R = PAGE_W - 62; // 533.28
    const W = R - L; // 463.28

    // Column anchors for financial statements (Notes | Current Year | Prior Year)
    const COL_NOTE_X = 335;
    const COL_NOTE_W = 44;
    const COL_CUR_X = 384;
    const COL_CUR_W = 68;
    const COL_PRI_X = 464;
    const COL_PRI_W = 68;

    const F_REG = "Times-Roman";
    const F_BOLD = "Times-Bold";
    const F_ITAL = "Times-Italic";

    const M = resolveDraftReportModel({ pack, statutory, options, overrides });
    const fyeIso = M.fyeIso;
    const priorFyeIso = M.priorFyeIso;
    const fyeLong = formatLongDate(fyeIso);
    const fyeUpper = fyeLong.toUpperCase();
    const priorFyeLong = formatLongDate(priorFyeIso);
    const curYr = yearOf(fyeIso, "2026");
    const priYr = yearOf(priorFyeIso, String(Number(curYr) - 1));
    const sym = curSymbol(pack.currency || statutory.share_currency || "HKD");

    const rawCompanyName = M.company_name_en;
    const companyUpper = rawCompanyName.toUpperCase();
    const companyTitle = toTitleCaseCompany(rawCompanyName);
    const regOffice = M.registered_office;
    const principalActivity = M.principal_activities;

    const dirList = M.directors;
    const isPluralDir = dirList.length > 1;
    const dirWord = isPluralDir ? "directors" : "director";
    const DirWord = isPluralDir ? "Directors" : "Director";
    const dirPoss = isPluralDir ? "Directors'" : "Director's";
    const DIR_POSS = isPluralDir ? "DIRECTORS' REPORT" : "DIRECTOR'S REPORT";
    const leadDirector = dirList[0] || "[Director Name]";

    const auditorFirm = M.auditor_firm;
    const auditorCert = M.auditor_cert;
    const reportDateLong = formatLongDate(M.report_date);
    const isDraft = M.is_draft;

    // Resolved comparative P&L data
    const revRows = M.det_income_rows;
    const otherIncomeRows = M.det_other_rows;
    const financeRows = M.det_finance_rows;
    const adminRows = M.det_admin_rows;
    const revenueCur = M.is_revenue_cur;
    const revenuePri = M.is_revenue_pri;
    const otherIncCur = M.is_other_cur;
    const otherIncPri = M.is_other_pri;
    const bankInt = { current: M.bank_int_cur, prior: M.bank_int_pri };
    const finCur = M.is_fin_cur;
    const finPri = M.is_fin_pri;
    const adminCur = M.is_admin_cur;
    const adminPri = M.is_admin_pri;
    const totExpCur = finCur + adminCur;
    const totExpPri = finPri + adminPri;
    const pbtCur = (revenueCur + otherIncCur) - totExpCur;
    const pbtPri = (revenuePri + otherIncPri) - totExpPri;
    const taxCur = M.is_tax_cur;
    const taxPri = M.is_tax_pri;
    const netProfitCur = pbtCur - taxCur;
    const netProfitPri = pbtPri - taxPri;

    const auditFee = { current: M.note4_audit_fee_cur, prior: M.note4_audit_fee_pri };
    const dirEmol = { current: M.note6_dir_other_cur, prior: M.note6_dir_other_pri };
    const dirFees = { current: M.note6_dir_fees_cur, prior: M.note6_dir_fees_pri };
    const totalStaffCur = M.note4_staff_cur;
    const totalStaffPri = M.note4_staff_pri;

    // Resolved comparative Balance Sheet data
    const assetRows = M.bs_assets;
    const liabRows = M.bs_liabilities;
    const totAssetsCur = assetRows.reduce((s, r) => s + Number(r.current || 0), 0);
    const totAssetsPri = assetRows.reduce((s, r) => s + Number(r.prior || 0), 0);
    const totLiabCur = liabRows.reduce((s, r) => s + Number(r.current || 0), 0);
    const totLiabPri = liabRows.reduce((s, r) => s + Number(r.prior || 0), 0);
    const netAssetsCur = totAssetsCur - totLiabCur;
    const netAssetsPri = totAssetsPri - totLiabPri;
    const shareCapCur = M.bs_share_cap_cur;
    const shareCapPri = M.bs_share_cap_pri;
    const issuedSharesText = M.issued_shares_text;
    const retEarnCur = netAssetsCur - shareCapCur;
    const retEarnPri = netAssetsPri - shareCapPri;
    const bankBorrow = { current: M.note9_borrowing_cur, prior: M.note9_borrowing_pri };

    // Helpers for crisp accounting rules & page headers
    const drawCompanyHeader = (subLine1, subLine2, { underlineAll = false, fullRule = false } = {}) => {
      doc.fillColor("#000000").font(F_BOLD).fontSize(9.5).text(companyUpper, L, 44, { width: W });
      if (isDraft) {
        doc.font(F_BOLD).fontSize(7.5).fillColor("#666666").text("DRAFT", R - 50, 44, { width: 50, align: "right" });
        doc.fillColor("#000000");
      }
      if (subLine1) {
        doc.font(F_BOLD).fontSize(9.5).text(subLine1, L, 68, { underline: underlineAll && !subLine2 });
      }
      if (subLine2) {
        doc.font(F_BOLD).fontSize(9.5).text(subLine2, L, 80, { underline: underlineAll });
      }
      if (fullRule) {
        const ry = subLine2 ? 91.5 : 80;
        doc.moveTo(L, ry).lineTo(R, ry).strokeColor("#000000").lineWidth(0.7).stroke();
      }
    };

    const drawRule = (x, y, w, { double = false } = {}) => {
      doc.strokeColor("#000000").lineWidth(0.6).moveTo(x, y).lineTo(x + w, y).stroke();
      if (double) {
        doc.lineWidth(0.6).moveTo(x, y + 2.2).lineTo(x + w, y + 2.2).stroke();
      }
    };

    const drawStmtColsHeader = (y, { showNotes = true } = {}) => {
      doc.font(F_BOLD).fontSize(9.5).fillColor("#000000");
      doc.text(curYr, COL_CUR_X, y, { width: COL_CUR_W, align: "right" });
      doc.text(priYr, COL_PRI_X, y, { width: COL_PRI_W, align: "right" });
      if (showNotes) doc.text("Notes", COL_NOTE_X, y + 11, { width: COL_NOTE_W, align: "center" });
      doc.text(sym, COL_CUR_X, y + 11, { width: COL_CUR_W, align: "right" });
      doc.text(sym, COL_PRI_X, y + 11, { width: COL_PRI_W, align: "right" });
      return y + 32;
    };

    const drawStmtRow = (y, label, curVal, priVal, { note = "", bold = false, indent = 0, topRule = false, bottomRule = false, doubleBottom = false, negate = false } = {}) => {
      if (topRule) {
        drawRule(COL_CUR_X + 4, y - 3, COL_CUR_W - 4);
        drawRule(COL_PRI_X + 4, y - 3, COL_PRI_W - 4);
      }
      doc.font(bold ? F_BOLD : F_REG).fontSize(9.5).fillColor("#000000");
      if (label) doc.text(label, L + indent, y, { width: COL_NOTE_X - L - indent - 6 });
      if (note !== "" && note !== null && note !== undefined) {
        doc.font(F_REG).text(String(note), COL_NOTE_X, y, { width: COL_NOTE_W, align: "center" });
      }
      doc.font(bold ? F_BOLD : F_REG);
      if (curVal !== null) doc.text(fmtAcct(curVal, { negate }), COL_CUR_X, y, { width: COL_CUR_W, align: "right" });
      if (priVal !== null) doc.text(fmtAcct(priVal, { negate }), COL_PRI_X, y, { width: COL_PRI_W, align: "right" });
      if (bottomRule || doubleBottom) {
        drawRule(COL_CUR_X + 4, y + 12, COL_CUR_W - 4, { double: doubleBottom });
        drawRule(COL_PRI_X + 4, y + 12, COL_PRI_W - 4, { double: doubleBottom });
      }
      return y + (doubleBottom ? 19 : 14.5);
    };

    // =========================================================================
    // PDF PAGE 1: COVER PAGE (unnumbered)
    // =========================================================================
    if (isDraft) {
      doc.font(F_BOLD).fontSize(8).fillColor("#666666").text("DRAFT", L, 44, { width: W, align: "right" });
    }
    doc.fillColor("#000000").font(F_BOLD).fontSize(11)
      .text(companyUpper, L, 222, { width: W, align: "center" });
    doc.font(F_BOLD).fontSize(10.5)
      .text("Reports and Financial Statements", L, 266, { width: W, align: "center" });
    doc.font(F_BOLD).fontSize(10.5)
      .text(`For the year ended ${fyeLong}`, L, 289, { width: W, align: "center" });

    // =========================================================================
    // PDF PAGE 2: CONTENTS (unnumbered)
    // =========================================================================
    doc.addPage();
    doc.fillColor("#000000").font(F_BOLD).fontSize(9.5).text(companyUpper, L, 44, { width: W });
    doc.font(F_BOLD).fontSize(9.5).text("REPORTS AND FINANCIAL STATEMENTS", L, 82);
    doc.font(F_BOLD).fontSize(9.5).text(`FOR THE YEAR ENDED ${fyeUpper}`, L, 93, { underline: true });

    let cy = 160;
    doc.font(F_REG).fontSize(9.5).text("CONTENTS", L, cy, { underline: true });
    doc.text("PAGE(S)", R - 60, cy, { width: 60, align: "center", underline: true });
    cy += 46;
    const contentsItems = [
      [DIR_POSS, "1 - 2"],
      ["INDEPENDENT AUDITOR'S REPORT", "3 - 5"],
      ["INCOME STATEMENT", "6"],
      ["STATEMENT OF FINANCIAL POSITION", "7"],
      ["NOTES TO THE FINANCIAL STATEMENTS", "8 - 11"],
    ];
    for (const [title, pgs] of contentsItems) {
      doc.font(F_REG).fontSize(9.5).text(title, L, cy);
      doc.text(pgs, R - 60, cy, { width: 60, align: "center" });
      cy += 34;
    }

    // =========================================================================
    // PAGE 1 (PDF p.3): DIRECTOR'S REPORT
    // =========================================================================
    doc.addPage();
    drawCompanyHeader(DIR_POSS, null, { underlineAll: true });
    let y = 112;
    const para = (txt, { spaceAfter = 10, indent = 0, width = W - indent, bold = false, lineGap = 1.8 } = {}) => {
      doc.font(bold ? F_BOLD : F_REG).fontSize(9.5).fillColor("#000000")
        .text(txt, L + indent, y, { width, align: "justify", lineGap });
      y = doc.y + spaceAfter;
    };
    const subHead = (txt, spaceBefore = 8, spaceAfter = 6) => {
      y += spaceBefore;
      doc.font(F_BOLD).fontSize(9.5).fillColor("#000000").text(txt, L, y, { width: W });
      y = doc.y + spaceAfter;
    };

    para(`The ${dirWord} ${isPluralDir ? "present" : "presents"} ${isPluralDir ? "their" : "the"} report and the ${isDraft ? "draft " : "audited "}financial statements of ${companyTitle} (the "Company") for the year ended ${fyeLong}.`, { spaceAfter: 12 });

    subHead("Principal activities");
    para(`The principal activity of the Company was ${principalActivity.toLowerCase().startsWith("to ") ? principalActivity : `to engage in ${principalActivity.toLowerCase()}`} during the year.`);

    subHead("Results and appropriations");
    para(M.dr_results_text || `The results of the Company for the year ended ${fyeLong} are set out in the income statement on page 6. The state of affairs of the Company as at ${fyeLong} are set out in the statement of financial position on page 7.`);

    subHead("Reserves");
    para("Movements in the reserves during the year are set out in note 10 to the financial statements.");

    subHead("Share Capital");
    para("Details of the movements in share capital are set out in note 8 to the financial statements.");

    subHead(DirWord);
    para(`The ${dirWord} of the Company during the year and up to the date of this report ${isPluralDir ? "were" : "was"}:`, { spaceAfter: 6 });
    for (const d of dirList) {
      doc.font(F_REG).fontSize(9.5).text(d, L, y);
      y = doc.y + 3;
    }
    y += 6;
    para(`There being no provision to the contrary in the Company's Articles of Association for the retirement of the ${dirWord}, ${isPluralDir ? "they" : "the director"} shall continue to hold office in the ensuing year.`);

    subHead(`${dirPoss} interests in transactions, arrangements and contracts that are significant in relation to the Company's business`);
    para(`Other than as disclosed in note 7 to the financial statements, no contracts of significance in relation to the Company's business, to which the Company was a party and in which a ${dirWord} of the Company had a material interest, whether directly or indirectly, subsisted at the end of the year or at any time during the year.`);

    subHead(`${dirPoss} interests in the shares, and debentures of the Company or any specified undertaking of the Company`);
    para(`At no time during the year was the Company a party to any arrangements to enable the ${dirWord} of the Company to acquire benefits by means of the acquisition of shares in, or debentures of, the Company or any other body corporate.`);

    // =========================================================================
    // PAGE 2 (PDF p.4): DIRECTOR'S REPORT – continued
    // =========================================================================
    doc.addPage();
    drawCompanyHeader(`${DIR_POSS} – continued`, null, { underlineAll: true });
    y = 104;

    subHead("Management contracts", 0);
    para(M.dr_management_text || "There were no contracts concerning the management and administration of the whole or any substantial part of the business of the Company entered into or existed during the year.");

    subHead(`${dirPoss} responsibilities`);
    para(`The Companies Ordinance requires ${isPluralDir ? "the directors" : "the director"} to prepare financial statements for each financial year which give a true and fair view of the state of affairs of the Company and of the profit or loss of the Company for the year. In preparing those financial statements, ${isPluralDir ? "we" : "the director"}:`, { spaceAfter: 6 });
    for (const b of [
      "select suitable accounting policies and then apply them consistently;",
      "make judgments and estimates that are prudent and reasonable;",
      "state the reasons for any significant departure from applicable accounting standards in Hong Kong;",
      "prepare the financial statements on the going concern basis unless it is inappropriate to presume that the Company will continue in business.",
    ]) {
      doc.font(F_REG).fontSize(9.5).text("-", L, y);
      doc.text(b, L + 18, y, { width: W - 18, lineGap: 1.5 });
      y = doc.y + 5;
    }
    y += 4;
    para(`The ${dirWord} ${isPluralDir ? "are" : "is"} responsible for keeping proper accounting records which disclose with reasonable accuracy at any time the financial position of the Company and enable ${isPluralDir ? "them" : "the director"} to ensure that the financial statements comply with the Companies Ordinance. The ${dirWord} ${isPluralDir ? "are" : "is"} also responsible for safeguarding the assets of the Company and hence for taking reasonable steps for the prevention and detection of fraud and other irregularities.`);

    subHead("Business review");
    para(M.dr_business_review_text || 'The Company is eligible for the reporting exemption. Therefore, according to section 388(3)(a) of the Hong Kong Companies Ordinance ("CO"), it was exempted to prepare a business review as required by Schedule 5 of the CO (Cap. 622) for the financial year.');

    subHead("Auditor");
    para(`A resolution will be proposed at the forthcoming annual general meeting of the Company to reappoint ${auditorFirm}, as auditor of the Company.`);

    y += 18;
    doc.font(F_REG).fontSize(9.5).text(`On behalf of the Board of ${DirWord}s`, L, y);
    y += 70;
    drawRule(L, y, 165);
    y += 5;
    doc.font(F_REG).fontSize(9.5).text(leadDirector, L, y);
    doc.text("On behalf of the board", L, y + 12);
    doc.text(`Date: ${reportDateLong}`, L, y + 32);

    // =========================================================================
    // PAGE 3 (PDF p.5): INDEPENDENT AUDITOR'S REPORT
    // =========================================================================
    doc.addPage();
    y = 60;
    doc.font(F_BOLD).fontSize(13).fillColor("#000000").text(auditorFirm.toUpperCase(), L, y, { width: W });
    doc.font(F_ITAL).fontSize(9.5).text("Certified Public Accountant (Practising)", L, y + 16);
    if (isDraft) {
      doc.font(F_BOLD).fontSize(7.5).fillColor("#666666").text("DRAFT", R - 50, 44, { width: 50, align: "right" });
      doc.fillColor("#000000");
    }

    y = 118;
    doc.font(F_BOLD).fontSize(9.5).text(isDraft ? "DRAFT INDEPENDENT AUDITOR'S REPORT" : "INDEPENDENT AUDITOR'S REPORT", L, y, { underline: true });
    y += 22;
    doc.font(F_BOLD).fontSize(9.5).text(`TO THE ${isPluralDir ? "MEMBERS" : "MEMBER"} OF ${companyUpper}`, L, y, { underline: true });
    doc.font(F_REG).fontSize(9.5).text("(incorporated in Hong Kong with limited liability)", L, y + 11);

    y = 186;
    subHead("Opinion", 0);
    if (M.aud_opinion_text) {
      para(M.aud_opinion_text);
    } else {
      para(`We have audited the financial statements of ${companyTitle} (the "Company") set out on pages 6 to 11, which comprise the statement of financial position as at ${fyeLong}, and the income statement for the year then ended, and a summary of significant accounting policies and other explanatory notes.`);
      para(`In our opinion, the financial statements of the Company for the year ended ${fyeLong} are prepared, in all material respects, in accordance with the Hong Kong Small and Medium-sized Entity Financial Reporting Standard ("SME-FRS") issued by the Hong Kong Institute of Certified Public Accountants ("HKICPA") and have been properly prepared in compliance with the Hong Kong Companies Ordinance.`);
    }

    subHead("Basis for Opinion");
    para(M.aud_basis_text || 'We conducted our audit in accordance with Hong Kong Standards on Auditing ("HKSAs") and with reference to Practice Note 900 (Revised), "Audit of Financial Statements Prepared in Accordance with the SME-FRS" issued by the HKICPA. Our responsibilities under those standards are further described in the Auditor\'s Responsibilities for the Audit of the Financial Statements section of our report. We are independent of the Company in accordance with the HKICPA\'s Code of Ethics for Professional Accountants ("the Code"), and we have fulfilled our other ethical responsibilities in accordance with the Code. We believe that the audit evidence we have obtained is sufficient and appropriate to provide a basis for our opinion.');

    subHead("Other Information");
    if (M.aud_other_info_text) {
      para(M.aud_other_info_text);
    } else {
      para(`The ${dirWord} ${isPluralDir ? "are" : "is"} responsible for the other information. The other information obtained at the date of auditor's report is the information included in the annual report but does not include the financial statements and our auditor's report thereon.`);
      para("Our opinion on the financial statements does not cover the other information and we do not express any form of assurance conclusion thereon.");
      para("In connection with our audit of the financial statements, our responsibility is to read the other information and, in doing so, consider whether the other information is materially inconsistent with the financial statements or our knowledge obtained in the audit or otherwise appears to be materially misstated.");
      para("If, based on the work we have performed on the other information that we obtained prior to the date of this auditor's report, we conclude that there is a material misstatement of this other information, we are required to report that fact. We have nothing to report in this regard.");
    }

    // =========================================================================
    // PAGE 4 (PDF p.6): INDEPENDENT AUDITOR'S REPORT - continued
    // =========================================================================
    doc.addPage();
    if (isDraft) {
      doc.font(F_BOLD).fontSize(7.5).fillColor("#666666").text("DRAFT", R - 50, 44, { width: 50, align: "right" });
      doc.fillColor("#000000");
    }
    doc.font(F_BOLD).fontSize(9.5).text(isDraft ? "DRAFT INDEPENDENT AUDITOR'S REPORT" : "INDEPENDENT AUDITOR'S REPORT", L, 56, { underline: true, continued: true })
      .text(" - continued", { underline: false });
    doc.font(F_BOLD).fontSize(9.5).text(`TO THE ${isPluralDir ? "MEMBERS" : "MEMBER"} OF ${companyUpper}`, L, 80, { underline: true });
    doc.font(F_REG).fontSize(9.5).text("(incorporated in Hong Kong with limited liability)", L, 91);

    y = 124;
    subHead(`Responsibility of ${DirWord} for the Financial Statements`, 0);
    para(`The ${dirWord} ${isPluralDir ? "are" : "is"} responsible for the preparation of the financial statements in accordance with the SME-FRS issued by the HKICPA and the Hong Kong Companies Ordinance, and for such internal control as the ${dirWord} ${isPluralDir ? "determine" : "determines"} is necessary to enable the preparation of financial statements that are free from material misstatement, whether due to fraud or error.`);
    para(`In preparing the financial statements, the ${dirWord} ${isPluralDir ? "are" : "is"} responsible for assessing the Company's ability to continue as a going concern, disclosing, as applicable, matters related to going concern and using the going concern basis of accounting unless the ${dirWord} either ${isPluralDir ? "intend" : "intends"} to liquidate the Company or to cease operations, or ${isPluralDir ? "have" : "has"} no realistic alternative but to do so.`);
    para(`The ${dirWord} ${isPluralDir ? "are" : "is"} responsible for overseeing the Company's financial reporting process.`);

    subHead("Auditor's Responsibilities for the Audit of the Financial Statements");
    para("Our objectives are to obtain reasonable assurance about whether the financial statements as a whole are free from material misstatement, whether due to fraud or error, and to issue an auditor's report that includes our opinion. This report is made solely to you, as a body, in accordance with section 405 of the Hong Kong Companies Ordinance, and for no other purpose. We do not assume responsibility towards or accept liability to any other person for the contents of the report.");
    para("Reasonable assurance is a high level of assurance, but is not a guarantee that an audit conducted in accordance with HKSAs will always detect a material misstatement when it exists. Misstatements can arise from fraud or error and are considered material if, individually or in the aggregate, they could reasonably be expected to influence the economic decisions of users taken on the basis of these financial statements.");
    para("As part of an audit in accordance with HKSAs, we exercise professional judgment and maintain professional skepticism throughout the audit. We also:", { spaceAfter: 6 });

    for (const b of [
      "Identify and assess the risks of material misstatement of the financial statements, whether due to fraud or error, design and perform audit procedures responsive to those risks, and obtain audit evidence that is sufficient and appropriate to provide a basis for our opinion. The risk of not detecting a material misstatement resulting from fraud is higher than for one resulting from error, as fraud may involve collusion, forgery, intentional omissions, misrepresentations, or the override of internal control.",
      "Obtain an understanding of internal control relevant to the audit in order to design audit procedures that are appropriate in the circumstances, but not for the purpose of expressing an opinion on the effectiveness of the Company's internal control.",
      "Evaluate the appropriateness of accounting policies used and the reasonableness of accounting estimates and related disclosures made by the director of the Company.",
    ]) {
      doc.font(F_BOLD).fontSize(9.5).text("•", L + 16, y);
      doc.font(F_REG).fontSize(9.5).text(b, L + 34, y, { width: W - 34, align: "justify", lineGap: 1.5 });
      y = doc.y + 8;
    }

    // =========================================================================
    // PAGE 5 (PDF p.7): INDEPENDENT AUDITOR'S REPORT - continued (Signature)
    // =========================================================================
    doc.addPage();
    if (isDraft) {
      doc.font(F_BOLD).fontSize(7.5).fillColor("#666666").text("DRAFT", R - 50, 44, { width: 50, align: "right" });
      doc.fillColor("#000000");
    }
    doc.font(F_BOLD).fontSize(9.5).text(isDraft ? "DRAFT INDEPENDENT AUDITOR'S REPORT" : "INDEPENDENT AUDITOR'S REPORT", L, 56, { underline: true, continued: true })
      .text(" - continued", { underline: false });
    doc.font(F_BOLD).fontSize(9.5).text(`TO THE ${isPluralDir ? "MEMBERS" : "MEMBER"} OF ${companyUpper}`, L, 80, { underline: true });
    doc.font(F_REG).fontSize(9.5).text("(incorporated in Hong Kong with limited liability)", L, 91);

    y = 114;
    subHead("Auditor's Responsibilities for the Audit of the Financial Statements – continued", 0, 8);
    doc.font(F_BOLD).fontSize(9.5).text("•", L + 16, y);
    doc.font(F_REG).fontSize(9.5).text("Conclude on the appropriateness of the director's use of the going concern basis of accounting and, based on the audit evidence obtained, whether a material uncertainty exists related to events or conditions that may cast significant doubt on the Company's ability to continue as a going concern. If we conclude that a material uncertainty exists, we are required to draw attention in our auditor's report to the related disclosures in the financial statements or, if such disclosures are inadequate, to modify our opinion. Our conclusions are based on the audit evidence obtained up to the date of our auditor's report. However, future events or conditions may cause the Company to cease to continue as a going concern.", L + 34, y, { width: W - 34, align: "justify", lineGap: 1.5 });
    y = doc.y + 12;
    para(`We communicate with the ${dirWord} regarding, among other matters, the planned scope and timing of the audit and significant audit findings, including any significant deficiencies in internal control that we identify during our audit.`);

    y = 330;
    doc.font(F_BOLD).fontSize(9.5).text(auditorFirm, L, y);
    doc.font(F_REG).fontSize(9.5).text("Certified Public Accountants", L, y + 12);
    doc.text("Hong Kong", L, y + 24);
    doc.text(`Date: ${reportDateLong}`, L, y + 36);
    if (auditorCert) {
      doc.text(`Practising Certificate Number ${auditorCert}`, L, y + 58);
    }

    // =========================================================================
    // PAGE 6 (PDF p.8): INCOME STATEMENT
    // =========================================================================
    doc.addPage();
    drawCompanyHeader("INCOME STATEMENT", `FOR THE YEAR ENDED ${fyeUpper}`, { fullRule: true });
    y = drawStmtColsHeader(112, { showNotes: true });

    y = drawStmtRow(y, "Revenue", revenueCur, revenuePri, { note: "3" });
    y += 4;
    y = drawStmtRow(y, "Other income", otherIncCur, otherIncPri, { note: "3" });
    y += 14;
    if (Math.abs(finCur) >= 0.5 || Math.abs(finPri) >= 0.5) {
      y = drawStmtRow(y, "Finance cost", finCur, finPri, { negate: true });
    }
    y = drawStmtRow(y, "Administrative expenses", adminCur, adminPri, { negate: true, bottomRule: true });
    y = drawStmtRow(y, "Total other operating expenses", totExpCur, totExpPri, { bold: true, negate: true });
    y += 6;
    y = drawStmtRow(y, "Profit/(loss) from operations before taxation", pbtCur, pbtPri, { note: "4", bold: true });
    y += 4;
    y = drawStmtRow(y, "Taxation", taxCur, taxPri, { note: "5", negate: true, bottomRule: true });
    y += 6;
    y = drawStmtRow(y, "Profit/(loss) for the year", netProfitCur, netProfitPri, { bold: true, doubleBottom: true });

    y += 38;
    drawRule(L, y, W);
    y += 10;
    doc.font(F_REG).fontSize(9.5).text("The accompanying accounting policies and explanatory notes form an integral part of, and should be read in conjunction with, these financial statements.", L, y, { width: W });

    // =========================================================================
    // PAGE 7 (PDF p.9): STATEMENT OF FINANCIAL POSITION
    // =========================================================================
    doc.addPage();
    drawCompanyHeader("STATEMENT OF FINANCIAL POSITION", `AT ${fyeUpper}`, { fullRule: true });
    y = drawStmtColsHeader(112, { showNotes: true });

    doc.font(F_BOLD).fontSize(9.5).text("CURRENT ASSETS", L + 4, y);
    y += 14;
    if (assetRows.length) {
      assetRows.forEach((a, i) => {
        const isLast = i === assetRows.length - 1;
        const noteRef = /director|董事/i.test(String(a.name || "")) ? "7" : "";
        y = drawStmtRow(y, a.name, a.current, a.prior, { indent: 4, note: noteRef, bottomRule: isLast });
      });
    } else {
      y = drawStmtRow(y, "Cash and cash equivalents", 0, 0, { indent: 4, bottomRule: true });
    }
    y = drawStmtRow(y, "", totAssetsCur, totAssetsPri);
    y += 4;
    y = drawStmtRow(y, "TOTAL ASSETS", totAssetsCur, totAssetsPri, { bold: true, indent: 4 });
    y += 10;

    doc.font(F_BOLD).fontSize(9.5).text("CURRENT LIABILITIES", L + 4, y);
    y += 14;
    if (liabRows.length) {
      liabRows.forEach((l, i) => {
        const isLast = i === liabRows.length - 1;
        const noteRef = /loan|borrow|mortgage|financing|sme|貸款|借款/i.test(String(l.name || "")) ? "9" : "";
        y = drawStmtRow(y, l.name, l.current, l.prior, { indent: 4, note: noteRef, bottomRule: isLast });
      });
    } else {
      y = drawStmtRow(y, "Other payables and accrual expenses", 0, 0, { indent: 4, bottomRule: true });
    }
    y = drawStmtRow(y, "", totLiabCur, totLiabPri);
    y += 4;
    const netLabel = netAssetsCur < 0 ? "NET CURRENT LIABILITIES" : "NET CURRENT ASSETS";
    y = drawStmtRow(y, netLabel, netAssetsCur, netAssetsPri, { bold: true, indent: 4 });
    y += 6;
    y = drawStmtRow(y, netAssetsCur < 0 ? "NET LIABILITIES" : "NET ASSETS", netAssetsCur, netAssetsPri, { bold: true, indent: 4 });
    y += 10;

    doc.font(F_BOLD).fontSize(9.5).text("EQUITY", L + 4, y);
    y += 14;
    y = drawStmtRow(y, "Share Capital", shareCapCur, shareCapPri, { indent: 4, note: "8" });
    y = drawStmtRow(y, "Retained earnings", retEarnCur, retEarnPri, { indent: 4, note: "10", bottomRule: true });
    y += 4;
    y = drawStmtRow(y, "TOTAL EQUITY", netAssetsCur, netAssetsPri, { bold: true, indent: 4, doubleBottom: true });

    y += 32;
    drawRule(L, y, W);
    y += 10;
    doc.font(F_REG).fontSize(9.5).text("The accompanying accounting policies and explanatory notes form an integral part of, and should be read in conjunction with, these financial statements.", L, y, { width: W });
    y += 34;
    doc.text(`Approved by ${dirWord} of the Company:`, L, y);
    y += 72;
    drawRule(L, y, 165);
    y += 5;
    doc.text(leadDirector, L, y);
    doc.text(`Date: ${reportDateLong}`, L, y + 20);

    // =========================================================================
    // PAGE 8 (PDF p.10): NOTES TO THE FINANCIAL STATEMENTS (Notes 1 & 2.1-2.3)
    // =========================================================================
    doc.addPage();
    drawCompanyHeader("ACCOUNTING POLICIES AND EXPLANATORY NOTES TO THE FINANCIAL STATEMENTS", `FOR THE YEAR ENDED ${fyeUpper}`, { fullRule: true });
    y = 112;

    const noteHead = (num, title) => {
      doc.font(F_BOLD).fontSize(9.5).fillColor("#000000").text(String(num), L, y);
      doc.text(title, L + 34, y, { width: W - 34 });
      y = doc.y + 6;
    };

    noteHead("1.", "General");
    para(M.note1_text || `${companyTitle} (the "Company") is a private limited liability company incorporated in Hong Kong under the Hong Kong Companies Ordinance with registered office at ${regOffice}. The Company was engaged in ${principalActivity.toLowerCase()} during the year.`, { indent: 34 });
    para(`The financial statements are presented in ${pack.currency || "Hong Kong dollars"} ("${sym}"), unless otherwise stated.`, { indent: 34, spaceAfter: 12 });

    noteHead("2", "Basis of preparation and accounting policies");
    para(M.note2_text || 'The Company qualifies for the reporting exemption as a small private company under section 359(1)(a) of the Hong Kong Companies Ordinance (Cap. 622) and is therefore entitled to prepare and present its financial statements in accordance with the Small and Medium-sized Entity Financial Reporting Standard ("SME-FRS") issued by the Hong Kong Institute of Certified Public Accountants ("HKICPA").', { indent: 34 });
    para("These financial statements comply with the SME-FRS and have been prepared under the accrual basis of accounting and on the basis that the Company is a going concern.", { indent: 34 });
    para("The measurement base adopted is the historical cost convention.", { indent: 34 });
    para("The following are the specific accounting policies that are necessary for a proper understanding of the financial statements:", { indent: 34, spaceAfter: 10 });

    noteHead("2.1", "Revenue");
    para("Revenue is recognised when it is probable that the economic benefits will flow to the Company and when the revenue can be measured reliably, on the following bases:", { indent: 34, spaceAfter: 4 });
    para("(i) Services income is recognised when the services are rendered to the customers; and", { indent: 46, spaceAfter: 3 });
    para("(ii) Interest income is recognised on a time proportion basis, taking into account the principal outstanding and the effective interest rate applicable.", { indent: 46, spaceAfter: 10 });

    noteHead("2.2", "Impairment of assets");
    para("An assessment is made at the end of each reporting period to determine whether there is any indication of impairment or reversal of previous impairment, including items of plant and equipment. In the event that an asset's carrying amount exceeds its recoverable amount, the carrying amount is reduced to recoverable amount and an impairment loss is recognised in the income statement. A previously recognised impairment loss is reversed only if there has been a change in the estimates used to determine the recoverable amount, however not to an amount higher than the carrying amount that would have been determined (net of amortization or depreciation), had no impairment losses been recognised for the asset in prior years.", { indent: 34, spaceAfter: 10 });

    noteHead("2.3", "Current tax");
    para("Income tax expense represents the sum of current tax payable and deferred tax.", { indent: 34, spaceAfter: 6 });
    para("The tax currently payable is based on taxable profit for the year. Taxable profit differs from profit as reported in the income statement because it excludes items of income or expense that are taxable or deductible in other years, and it further excludes items that are never taxable or deductible. The Company's liability for current tax is calculated using tax rates that have been enacted or substantively enacted by the end of the reporting period.", { indent: 34 });

    // =========================================================================
    // PAGE 9 (PDF p.11): NOTES – continued (2.4-2.6)
    // =========================================================================
    doc.addPage();
    drawCompanyHeader("ACCOUNTING POLICIES AND EXPLANATORY NOTES TO THE FINANCIAL STATEMENTS", `FOR THE YEAR ENDED ${fyeUpper}`, { fullRule: true });
    y = 112;

    noteHead("2", "Basis of preparation and accounting policies – continued");
    y += 4;
    noteHead("2.4", "Other payables and accrued expenses");
    para("Other payables are presented as current liabilities unless payment is not due within 12 months after the reporting period. They are recognised initially at their fair value and subsequently measured at amortised cost using the effective interest method.", { indent: 34 });
    para("Accrued expenses are initially recognized at fair value and thereafter stated at amortised cost unless the effect of discounting would be immaterial, in which case they are stated at cost.", { indent: 34, spaceAfter: 10 });

    noteHead("2.5", "Share capital");
    para("Ordinary shares are classified as equity.", { indent: 34, spaceAfter: 10 });

    noteHead("2.6", "Related parties");
    para("(a) A person or a close member of that person's family is related to a reporting entity if that person:", { indent: 34, spaceAfter: 4 });
    para("(i) has control or joint control over the reporting entity;", { indent: 50, spaceAfter: 3 });
    para("(ii) has significant influence over the reporting entity; or", { indent: 50, spaceAfter: 3 });
    para("(iii) is a member of the key management personnel of the reporting entity or of a parent of the reporting entity.", { indent: 50, spaceAfter: 8 });
    para("(b) An entity is related to a reporting entity if any of the following conditions applies:", { indent: 34, spaceAfter: 4 });
    for (const item of [
      "(i) the entity and the reporting entity are members of the same group (which means that each parent, subsidiary and fellow subsidiary is related to the others).",
      "(ii) one entity is an associate or joint venture of the other entity (or an associate or joint venture of a member of a group of which the other entity is a member).",
      "(iii) both entities are joint ventures of the same third party.",
      "(iv) one entity is a joint venture of a third entity and the other entity is an associate of the third entity.",
      "(v) the entity is a post-employment benefit plan for the benefit of employees of either the reporting entity or an entity related to the reporting entity.",
      "(vi) the entity is controlled or jointly controlled by a person identified in (a).",
      "(vii) a person identified in (a)(i) has significant influence over the entity or is a member of the key management personnel of the entity (or of a parent of the entity).",
    ]) {
      para(item, { indent: 50, spaceAfter: 4 });
    }

    // =========================================================================
    // PAGE 10 (PDF p.12): NOTES 3-7
    // =========================================================================
    doc.addPage();
    drawCompanyHeader("ACCOUNTING POLICIES AND EXPLANATORY NOTES TO THE FINANCIAL STATEMENTS", `FOR THE YEAR ENDED ${fyeUpper}`, { fullRule: true });
    y = 112;

    noteHead("3", "Revenue and other income");
    y = drawStmtColsHeader(y + 4, { showNotes: false });
    y = drawStmtRow(y, "Service income", revenueCur, revenuePri, { indent: 34 });
    y += 10;
    y = drawStmtRow(y, "Bank interest income", bankInt.current, bankInt.prior, { indent: 34, bottomRule: true });
    y = drawStmtRow(y, "Total other income", otherIncCur, otherIncPri, { indent: 34 });
    y += 6;
    y = drawStmtRow(y, "Total revenue and other income", revenueCur + otherIncCur, revenuePri + otherIncPri, { indent: 34, bold: true, doubleBottom: true });
    y += 12;

    noteHead("4", "Profit/(loss) from operations before taxation");
    y = drawStmtColsHeader(y + 2, { showNotes: false });
    doc.font(F_REG).fontSize(9.5).text("Profit/(loss) from operations before taxation is arrived at after charging:", L + 34, y - 6, { width: 280 });
    y += 22;
    y = drawStmtRow(y, "-   Audit fee", auditFee.current, auditFee.prior, { indent: 52 });
    y = drawStmtRow(y, "-   Total staff cost (Note)", totalStaffCur, totalStaffPri, { indent: 52 });
    y += 4;
    doc.font(F_REG).fontSize(9).text(`Note: Details of ${dirPoss.toLowerCase()} emoluments are disclosed in Note 6.`, L + 34, y);
    y += 18;

    noteHead("5", "Income tax expenses");
    const taxNote = M.note5_tax_text || (taxCur > 0
      ? `Hong Kong profits tax has been provided at the rate of 8.25% on estimated assessable profits up to HK$2,000,000 and 16.5% on any part of estimated assessable profits over HK$2,000,000 arising in Hong Kong during the year ended ${fyeLong} and ${priYr}. Estimated profits tax provision for the year is ${sym}${fmtAcct(taxCur)}.`
      : `Hong Kong profits tax has been provided at the rate of 8.25% on estimated assessable profits up to HK$2,000,000 and 16.5% on any part of estimated assessable profits over HK$2,000,000 arising in Hong Kong during the year ended ${fyeLong} and ${priYr}. However, no Hong Kong Profits Tax has been provided as the Company has no assessable profit during the year.`);
    para(taxNote, { indent: 34, spaceAfter: 12 });

    noteHead("6", `${dirPoss} emoluments`);
    para(`Emoluments of the Company's ${dirWord} disclosed pursuant to section 383 of the Companies Ordinance are as follows:-`, { indent: 34, spaceAfter: 4 });
    y = drawStmtColsHeader(y, { showNotes: false });
    y = drawStmtRow(y, "Fees", dirFees.current, dirFees.prior, { indent: 34 });
    y = drawStmtRow(y, "Other emoluments", dirEmol.current, dirEmol.prior, { indent: 34, bottomRule: true });
    y = drawStmtRow(y, "", dirFees.current + dirEmol.current, dirFees.prior + dirEmol.prior, { indent: 34, doubleBottom: true });
    y += 10;

    noteHead("7", `Amount due from a ${dirWord}`);
    para(M.note7_director_amt_text || `The amount due from a ${dirWord} is unsecured, interest-free and has no fixed terms of repayment.`, { indent: 34 });

    // =========================================================================
    // PAGE 11 (PDF p.13): NOTES 8-13
    // =========================================================================
    doc.addPage();
    drawCompanyHeader("ACCOUNTING POLICIES AND EXPLANATORY NOTES TO THE FINANCIAL STATEMENTS", `FOR THE YEAR ENDED ${fyeUpper}`, { fullRule: true });
    y = 112;

    noteHead("8", "Share capital");
    y = drawStmtColsHeader(y + 4, { showNotes: false });
    doc.font(F_BOLD).fontSize(9.5).text("Issued and Fully Paid", L + 34, y);
    y += 18;
    y = drawStmtRow(y, issuedSharesText, shareCapCur, shareCapPri, { indent: 46, bottomRule: true });
    y += 12;

    noteHead("9", "Bank borrowing");
    y = drawStmtColsHeader(y + 2, { showNotes: false });
    y = drawStmtRow(y, "Bank borrowing", bankBorrow.current, bankBorrow.prior, { indent: 34 });
    y += 12;

    noteHead("10", "Changes in equity");
    const E1 = 300, E2 = 382, E3 = 464, EW = 68;
    doc.font(F_BOLD).fontSize(9.5);
    doc.text("Share\nCapital", E1, y + 6, { width: EW, align: "center" });
    doc.text("Accumulated\nLosses", E2, y + 6, { width: EW, align: "center" });
    doc.text("Total", E3, y + 17, { width: EW, align: "center" });
    doc.text(sym, E1, y + 29, { width: EW, align: "center" });
    doc.text(sym, E2, y + 29, { width: EW, align: "center" });
    doc.text(sym, E3, y + 29, { width: EW, align: "center" });
    y += 48;

    doc.font(F_BOLD).text(`Balance as at ${priorFyeLong}`, L + 34, y);
    doc.font(F_REG);
    doc.text(fmtAcct(shareCapPri), E1, y, { width: EW, align: "right" });
    doc.text(fmtAcct(retEarnPri), E2, y, { width: EW, align: "right" });
    doc.text(fmtAcct(shareCapPri + retEarnPri), E3, y, { width: EW, align: "right" });
    y += 22;

    const pLbl = netProfitCur >= 0 ? "Profit for the year" : "Loss for the year";
    doc.font(F_REG).text(pLbl, L + 34, y);
    doc.text(fmtAcct(shareCapCur - shareCapPri), E1, y, { width: EW, align: "right" });
    doc.text(fmtAcct(netProfitCur), E2, y, { width: EW, align: "right" });
    doc.text(fmtAcct((shareCapCur - shareCapPri) + netProfitCur), E3, y, { width: EW, align: "right" });
    drawRule(E1 + 4, y + 12, EW - 4);
    drawRule(E2 + 4, y + 12, EW - 4);
    drawRule(E3 + 4, y + 12, EW - 4);
    y += 18;

    doc.font(F_BOLD).text(`Balance as at ${fyeLong}`, L + 34, y);
    doc.font(F_REG);
    doc.text(fmtAcct(shareCapCur), E1, y, { width: EW, align: "right" });
    doc.text(fmtAcct(retEarnCur), E2, y, { width: EW, align: "right" });
    doc.text(fmtAcct(shareCapCur + retEarnCur), E3, y, { width: EW, align: "right" });
    drawRule(E1 + 4, y + 12, EW - 4, { double: true });
    drawRule(E2 + 4, y + 12, EW - 4, { double: true });
    drawRule(E3 + 4, y + 12, EW - 4, { double: true });
    y += 30;

    noteHead("11", "Going concern");
    para(M.note11_going_concern_text || "The financial statements have been prepared on a going concern basis which assumes that the Company will continue in operational existence in the foreseeable future. The members of the Company have agreed in writing that they will provide continuing financial support to the Company when it is required. Break up value would be appropriate in the event of winding up of the Company.", { indent: 34, spaceAfter: 12 });

    noteHead("12", "Contingent liability");
    para(M.note12_contingent_text || `There is no contingent liability as at ${fyeLong}.`, { indent: 34, spaceAfter: 12 });

    noteHead("13", "Approval of financial statements");
    para(M.note13_approval_text || `The financial statements were approved for issue by the Board of ${DirWord}s on ${reportDateLong}.`, { indent: 34, spaceAfter: 14 });
    drawRule(L, y, W);

    // =========================================================================
    // PAGE 12 (PDF p.14): DETAILED INCOME STATEMENT (MANAGEMENT PURPOSE ONLY)
    // =========================================================================
    doc.addPage();
    doc.fillColor("#000000").font(F_BOLD).fontSize(9.5).text(companyUpper, L, 44, { width: W });
    if (isDraft) {
      doc.font(F_BOLD).fontSize(7.5).fillColor("#666666").text("DRAFT", R - 50, 44, { width: 50, align: "right" });
      doc.fillColor("#000000");
    }
    doc.font(F_BOLD).fontSize(9.5).text("DETAILED INCOME STATEMENT", L, 68);
    doc.text(`FOR THE YEAR ENDED ${fyeUpper}`, L, 79);
    doc.text("(FOR MANAGEMENT PURPOSE ONLY)", L, 90);

    y = drawStmtColsHeader(124, { showNotes: false });
    if (revRows.length) {
      for (const r of revRows) y = drawStmtRow(y, r.name, r.current, r.prior);
    } else {
      y = drawStmtRow(y, "Service income", revenueCur, revenuePri);
    }
    y += 14;
    if (otherIncomeRows.length) {
      otherIncomeRows.forEach((r, i) => {
        y = drawStmtRow(y, r.name, r.current, r.prior, { bottomRule: i === otherIncomeRows.length - 1 });
      });
    } else {
      y = drawStmtRow(y, "Bank interest income", 0, 0, { bottomRule: true });
    }
    y = drawStmtRow(y, "Total other income", otherIncCur, otherIncPri, { bold: true });
    y += 14;

    if (financeRows.length) {
      for (const r of financeRows) y = drawStmtRow(y, r.name, r.current, r.prior, { negate: true });
      y += 8;
    }

    if (adminRows.length) {
      adminRows.forEach((r, i) => {
        if (y > 740) { doc.addPage(); y = 68; }
        y = drawStmtRow(y, r.name, r.current, r.prior, { negate: true, bottomRule: i === adminRows.length - 1 });
      });
    } else {
      y = drawStmtRow(y, "Administrative expenses", 0, 0, { negate: true, bottomRule: true });
    }
    y = drawStmtRow(y, "Total operating expenses", adminCur, adminPri, { bold: true, negate: true });
    y += 10;
    y = drawStmtRow(y, "Profit/(loss) from operations before tax", pbtCur, pbtPri, { bold: true, doubleBottom: true });

    // =========================================================================
    // STAMP BOTTOM DOUBLE RULE & RIGHT-ALIGNED "- N -" PAGE NUMBERS
    // =========================================================================
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(range.start + i);
      const prevBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      // Double bottom rule spanning nearly full page width (matching Grand Bridge FS FY26 v2.pdf)
      const footY = 816;
      doc.strokeColor("#000000").lineWidth(0.7).moveTo(24, footY).lineTo(PAGE_W - 24, footY).stroke();
      doc.strokeColor("#000000").lineWidth(0.7).moveTo(24, footY + 2).lineTo(PAGE_W - 24, footY + 2).stroke();
      // Page numbers start at page index 2 (Director's Report = - 1 -)
      if (i >= 2) {
        const displayNo = i - 1;
        doc.font(F_REG).fontSize(9.5).fillColor("#000000")
          .text(`- ${displayNo} -`, R - 50, footY - 18, { width: 50, align: "right", lineBreak: false });
      }
      doc.page.margins.bottom = prevBottom;
    }

    doc.end();
  });
}
