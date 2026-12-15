// Draft HKSAR SME-FRS Statutory Financial Statements & IRD BIR51 Profits Tax Pack generator.
import PDFDocument from "pdfkit";
import { getOpsSetting, saveOpsSetting } from "./ops-scheduler.mjs";
import { payrollSettingKey } from "./payroll-ir56b.mjs";
import { resolveFyRange } from "./pbc-checker.mjs";

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const fmtNum = (n) => {
  const v = Number(n || 0);
  if (Math.abs(v) < 0.005) return "—";
  const abs = Math.abs(v).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return v < 0 ? `(${abs})` : abs;
};

export const DEFAULT_HK_STATPACK_META = {
  legal_name: "",
  cr_number: "",
  br_number: "",
  registered_office: "",
  principal_activities: "General trading and investment holding",
  directors: "",
  auditor_firm: "",
  tax_loss_bf: 0,
  non_deductible_expenses: 0,
  exempt_interest_income: 0,
  depreciation_allowance: 0,
  other_tax_adjustments: 0,
  two_tiered_tax: true,
  tax_reduction_cap: 0,
};

function shiftYear(isoDate, deltaYears) {
  const m = String(isoDate || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  const y = Number(m[1]) + deltaYears;
  let d = Number(m[3]);
  if (m[2] === "02" && d === 29 && !((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0)) d = 28;
  return `${y}-${m[2]}-${String(d).padStart(2, "0")}`;
}

function defaultHkFiscalRange() {
  const now = new Date();
  const y = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return { from: `${y}-04-01`, to: `${y + 1}-03-31` };
}

function mergeComparativeRows(currRows = [], priorRows = []) {
  const map = new Map();
  for (const r of currRows) {
    const code = String(r.code || "");
    const name = String(r.account || r.name || code || "");
    const key = code || name;
    map.set(key, { code, name, current: r2(r.amount ?? r.balance ?? 0), prior: 0 });
  }
  for (const r of priorRows) {
    const code = String(r.code || "");
    const name = String(r.account || r.name || code || "");
    const key = code || name;
    const existing = map.get(key);
    const val = r2(r.amount ?? r.balance ?? 0);
    if (existing) existing.prior = val;
    else map.set(key, { code, name, current: 0, prior: val });
  }
  return [...map.values()].sort((a, b) => {
    if (a.code && b.code) return a.code.localeCompare(b.code);
    if (a.code) return -1;
    if (b.code) return 1;
    return a.name.localeCompare(b.name);
  });
}

export async function getHkStatPackMeta(db, clientId) {
  const saved = await getOpsSetting(db, `hk_statpack_meta:${clientId}`, {});
  return { ...DEFAULT_HK_STATPACK_META, ...(saved || {}) };
}

export async function saveHkStatPackMeta(db, clientId, patch = {}) {
  const cur = await getHkStatPackMeta(db, clientId);
  const next = {
    legal_name: String(patch.legal_name ?? cur.legal_name).slice(0, 200),
    cr_number: String(patch.cr_number ?? cur.cr_number).slice(0, 60),
    br_number: String(patch.br_number ?? cur.br_number).slice(0, 60),
    registered_office: String(patch.registered_office ?? cur.registered_office).slice(0, 400),
    principal_activities: String(patch.principal_activities ?? cur.principal_activities).slice(0, 400),
    directors: String(patch.directors ?? cur.directors).slice(0, 400),
    auditor_firm: String(patch.auditor_firm ?? cur.auditor_firm).slice(0, 200),
    tax_loss_bf: Math.max(0, Number(patch.tax_loss_bf ?? cur.tax_loss_bf) || 0),
    non_deductible_expenses: Math.max(0, Number(patch.non_deductible_expenses ?? cur.non_deductible_expenses) || 0),
    exempt_interest_income: Math.max(0, Number(patch.exempt_interest_income ?? cur.exempt_interest_income) || 0),
    depreciation_allowance: Math.max(0, Number(patch.depreciation_allowance ?? cur.depreciation_allowance) || 0),
    other_tax_adjustments: Number(patch.other_tax_adjustments ?? cur.other_tax_adjustments) || 0,
    two_tiered_tax: patch.two_tiered_tax !== undefined ? Boolean(patch.two_tiered_tax) : cur.two_tiered_tax,
    tax_reduction_cap: Math.max(0, Number(patch.tax_reduction_cap ?? cur.tax_reduction_cap) || 0),
  };
  await saveOpsSetting(db, `hk_statpack_meta:${clientId}`, next);
  return next;
}

export async function computeHkStatPack(ledger, { client, from, to, prior_from, prior_to }) {
  const c = await ledger.getClient(client);
  const org = (await ledger.db.get("SELECT financial_year_end FROM org_settings WHERE client_id=?", c.id)) || {};
  const defFy = resolveFyRange("", org.financial_year_end || "03-31");
  const curFrom = from || defFy.fy_start;
  const curTo = to || defFy.fy_end;
  const pFrom = prior_from || shiftYear(curFrom, -1);
  const pTo = prior_to || shiftYear(curTo, -1);

  const [meta, pnlCurr, pnlPrior, bsCurr, bsPrior] = await Promise.all([
    getHkStatPackMeta(ledger.db, c.id),
    ledger.profitAndLoss(c.id, { from: curFrom, to: curTo }),
    ledger.profitAndLoss(c.id, { from: pFrom, to: pTo }),
    ledger.balanceSheet(c.id, { as_of: curTo }),
    ledger.balanceSheet(c.id, { as_of: pTo }),
  ]);

  const incomeRows = mergeComparativeRows(pnlCurr.income || [], pnlPrior.income || []);
  const expenseRows = mergeComparativeRows(pnlCurr.expenses || [], pnlPrior.expenses || []);
  const assetRows = mergeComparativeRows(bsCurr.assets || [], bsPrior.assets || []);
  const liabilityRows = mergeComparativeRows(bsCurr.liabilities || [], bsPrior.liabilities || []);
  const equityRows = mergeComparativeRows(bsCurr.equity || [], bsPrior.equity || []);

  const totalIncomeCurr = r2(pnlCurr.total_income ?? incomeRows.reduce((s, r) => s + r.current, 0));
  const totalIncomePrior = r2(pnlPrior.total_income ?? incomeRows.reduce((s, r) => s + r.prior, 0));
  const totalExpenseCurr = r2(pnlCurr.total_expenses ?? expenseRows.reduce((s, r) => s + r.current, 0));
  const totalExpensePrior = r2(pnlPrior.total_expenses ?? expenseRows.reduce((s, r) => s + r.prior, 0));
  const pbtCurr = r2(totalIncomeCurr - totalExpenseCurr);
  const pbtPrior = r2(totalIncomePrior - totalExpensePrior);

  // Auto-detect accounting depreciation & directors' remuneration from expense accounts
  const accountingDepreciation = r2(expenseRows
    .filter((r) => /depreciation|amortisation|amortization|折舊/i.test(r.name))
    .reduce((s, r) => s + r.current, 0));
  const glDirectorsRemuneration = r2(expenseRows
    .filter((r) => /director|董事/i.test(r.name))
    .reduce((s, r) => s + r.current, 0));
  const payrollCfg =
    (await getOpsSetting(ledger.db, payrollSettingKey(c.id, curTo), null)) ||
    (await getOpsSetting(ledger.db, payrollSettingKey(c.id), null));
  const ir56bDirectorTotal = r2(
    (Array.isArray(payrollCfg?.employees) ? payrollCfg.employees : [])
      .filter((e) => e && e.is_director)
      .reduce((s, e) => s + Number(e.ir56b_salary || 0), 0)
  );
  const directorsRemuneration = Math.max(glDirectorsRemuneration, ir56bDirectorTotal);

  // IRD BIR51 Profits Tax Computation
  const addDepreciation = Math.max(0, accountingDepreciation);
  const addNonDeductible = r2(meta.non_deductible_expenses);
  const lessExemptInterest = r2(meta.exempt_interest_income);
  const lessDepAllowance = r2(meta.depreciation_allowance);
  const otherAdj = r2(meta.other_tax_adjustments);

  const adjustedProfit = r2(pbtCurr + addDepreciation + addNonDeductible - lessExemptInterest - lessDepAllowance + otherAdj);
  const lossBf = r2(meta.tax_loss_bf);
  let lossUtilised = 0;
  let netAssessableProfit = 0;
  let lossCf = lossBf;

  if (adjustedProfit > 0) {
    lossUtilised = r2(Math.min(adjustedProfit, lossBf));
    netAssessableProfit = r2(adjustedProfit - lossUtilised);
    lossCf = r2(lossBf - lossUtilised);
  } else {
    lossCf = r2(lossBf + Math.abs(adjustedProfit));
  }

  let taxTier1 = 0;
  let taxTier2 = 0;
  let grossTax = 0;
  if (netAssessableProfit > 0) {
    if (meta.two_tiered_tax) {
      const tier1Base = Math.min(netAssessableProfit, 2000000);
      const tier2Base = Math.max(0, netAssessableProfit - 2000000);
      taxTier1 = r2(tier1Base * 0.0825);
      taxTier2 = r2(tier2Base * 0.165);
      grossTax = r2(taxTier1 + taxTier2);
    } else {
      taxTier2 = r2(netAssessableProfit * 0.165);
      grossTax = taxTier2;
    }
  }
  const taxReduction = meta.tax_reduction_cap > 0 ? r2(Math.min(grossTax, meta.tax_reduction_cap)) : 0;
  const taxPayable = r2(Math.max(0, grossTax - taxReduction));

  const legalName = meta.legal_name || c.name;
  const yearLabel = `${curFrom.slice(0, 4)}/${curTo.slice(2, 4)}`;
  const directorsList = String(meta.directors || "").split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);

  // Pre-FS Sanity Check: BS Bank Balance vs. Latest Scanned Statement Closing + Unreconciled Bank Lines + Draft JEs
  const bsBankBalance = r2(
    assetRows
      .filter((r) => /^10[1-9]\d$/.test(String(r.code || "")) || /bank|銀行/i.test(String(r.name || "")))
      .reduce((s, r) => s + Number(r.current || 0), 0)
  );
  let unreconciledBankLines = 0;
  let draftJournalsCount = 0;
  let statementClosingBalance = null;
  let statementClosingYm = "";
  try {
    const [unrecRow, draftRow, pbcRow] = await Promise.all([
      ledger.db.get(
        `SELECT COUNT(*) AS cnt FROM bank_statement_lines l
         WHERE l.client_id=? AND l.date <= ?
           AND NOT EXISTS(SELECT 1 FROM bank_matches m WHERE m.statement_line_id = l.id)
           AND NOT EXISTS(SELECT 1 FROM bank_match_allocations a WHERE a.statement_line_id = l.id)`,
        c.id, curTo
      ),
      ledger.db.get(
        "SELECT COUNT(*) AS cnt FROM journal_entries WHERE client_id=? AND status='draft' AND date >= ? AND date <= ?",
        c.id, curFrom, curTo
      ),
      ledger.db.get(
        "SELECT bank_scans_json FROM pbc_engagements WHERE client_id=? AND fy_end=?",
        c.id, curTo
      ),
    ]);
    unreconciledBankLines = Number(unrecRow?.cnt || 0);
    draftJournalsCount = Number(draftRow?.cnt || 0);
    const scans = (() => { try { const v = JSON.parse(pbcRow?.bank_scans_json || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } })();
    const curEndYm = curTo.slice(0, 7);
    const latestByAcct = new Map();
    for (const sc of scans) {
      if (!sc || !sc.ym || sc.closing_balance === null || sc.closing_balance === undefined) continue;
      if (sc.ym > curEndYm) continue;
      const key = sc.account_key || "Main";
      const prev = latestByAcct.get(key);
      if (!prev || sc.ym > prev.ym) latestByAcct.set(key, sc);
    }
    if (latestByAcct.size > 0) {
      statementClosingBalance = r2([...latestByAcct.values()].reduce((s, sc) => s + Number(sc.closing_balance || 0), 0));
      statementClosingYm = [...latestByAcct.values()].map((sc) => sc.ym).sort().pop() || "";
    }
  } catch {}
  const bankVariance = statementClosingBalance !== null ? r2(bsBankBalance - statementClosingBalance) : null;
  const bankTiedOut = bankVariance !== null ? Math.abs(bankVariance) < 0.01 : null;

  return {
    client_id: c.id,
    currency: c.currency || "HKD",
    period: { from: curFrom, to: curTo, prior_from: pFrom, prior_to: pTo, year_of_assessment: yearLabel },
    pre_fs_check: {
      bs_balanced: Boolean(bsCurr.balanced),
      bs_bank_balance: bsBankBalance,
      statement_closing_balance: statementClosingBalance,
      statement_closing_ym: statementClosingYm,
      bank_variance: bankVariance,
      bank_tied_out: bankTiedOut,
      unreconciled_bank_lines: unreconciledBankLines,
      draft_journals_count: draftJournalsCount,
      all_clear: Boolean(bsCurr.balanced) && (bankTiedOut !== false) && unreconciledBankLines === 0 && draftJournalsCount === 0,
    },
    company: {
      legal_name: legalName,
      cr_number: meta.cr_number,
      br_number: meta.br_number,
      registered_office: meta.registered_office,
      principal_activities: meta.principal_activities,
      directors: directorsList,
      auditor_firm: meta.auditor_firm,
    },
    meta,
    income_statement: {
      income: incomeRows,
      expenses: expenseRows,
      total_income: { current: totalIncomeCurr, prior: totalIncomePrior },
      total_expenses: { current: totalExpenseCurr, prior: totalExpensePrior },
      profit_before_tax: { current: pbtCurr, prior: pbtPrior },
      income_tax: { current: taxPayable, prior: 0 },
      net_profit: { current: r2(pbtCurr - taxPayable), prior: pbtPrior },
    },
    balance_sheet: {
      assets: assetRows,
      liabilities: liabilityRows,
      equity: equityRows,
      total_assets: { current: r2(bsCurr.total_assets), prior: r2(bsPrior.total_assets) },
      total_liabilities: { current: r2(bsCurr.total_liabilities), prior: r2(bsPrior.total_liabilities) },
      total_equity: { current: r2(bsCurr.total_equity), prior: r2(bsPrior.total_equity) },
      balanced: Boolean(bsCurr.balanced),
    },
    bir51_computation: {
      year_of_assessment: yearLabel,
      basis_period: `${curFrom} to ${curTo}`,
      profit_before_tax: pbtCurr,
      add_depreciation: addDepreciation,
      add_non_deductible: addNonDeductible,
      less_exempt_interest: lessExemptInterest,
      less_depreciation_allowance: lessDepAllowance,
      other_adjustments: otherAdj,
      adjusted_profit_or_loss: adjustedProfit,
      loss_brought_forward: lossBf,
      loss_utilised: lossUtilised,
      net_assessable_profit: netAssessableProfit,
      loss_carried_forward: lossCf,
      two_tiered_tax: meta.two_tiered_tax,
      tax_tier1_825: taxTier1,
      tax_tier2_165: taxTier2,
      gross_tax: grossTax,
      tax_reduction: taxReduction,
      tax_payable: taxPayable,
    },
    notes: [
      {
        no: 1,
        title: "General Information & Basis of Preparation",
        body: `${legalName} is a private company incorporated in Hong Kong with limited liability${meta.cr_number ? ` (CR No. ${meta.cr_number})` : ""}. The company qualifies for the reporting exemption as a small private company under section 359(1)(a) of the Hong Kong Companies Ordinance (Cap. 622) and has prepared these financial statements in accordance with the Small and Medium-sized Entity Financial Reporting Standard (SME-FRS) issued by the HKICPA.`,
      },
      {
        no: 2,
        title: "Significant Accounting Policies",
        body: "These financial statements are prepared under the historical cost convention. Revenue is recognised when services are rendered or control of goods passes to customers. Property, plant and equipment are stated at cost less accumulated depreciation. Foreign currency transactions are translated at rates ruling on the transaction dates.",
      },
      {
        no: 3,
        title: "Directors' Remuneration (Section 383 of Cap. 622)",
        body: `Directors' remuneration disclosed pursuant to section 383(1) of the Hong Kong Companies Ordinance for the period ${curFrom} to ${curTo} amounted to ${c.currency || "HKD"} ${fmtNum(directorsRemuneration)}.`,
      },
      {
        no: 4,
        title: "Income Tax Expense",
        body: `Hong Kong Profits Tax has been provided at ${meta.two_tiered_tax ? "8.25% on the first HK$2,000,000 of estimated assessable profits and 16.5% on the remainder" : "16.5% on estimated assessable profits"}. Estimated tax payable for the period is ${c.currency || "HKD"} ${fmtNum(taxPayable)} (Tax loss carried forward: ${c.currency || "HKD"} ${fmtNum(lossCf)}).`,
      },
    ],
  };
}

export async function buildHkStatPackPdf(pack) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50, bufferPages: true });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const cur = pack.currency || "HKD";
    const companyName = pack.company?.legal_name || "Hong Kong Company Limited";
    const p = pack.period || {};

    const drawDraftBanner = () => {
      doc.fontSize(8).fillColor("#b91c1c").font("Helvetica-Bold")
        .text("DRAFT — FOR HONG KONG CPA REVIEW ONLY (NOT FOR DIRECT FILING)", 50, 26, { align: "center", width: 495 });
    };

    const drawSectionHeading = (title) => {
      drawDraftBanner();
      doc.fontSize(15).fillColor("#111827").font("Helvetica-Bold").text(companyName, 50, 48);
      doc.fontSize(12).fillColor("#1f2937").font("Helvetica-Bold").text(title, 50, 68);
      doc.fontSize(9).fillColor("#6b7280").font("Helvetica").text(`Period: ${p.from} to ${p.to} (Currency: ${cur})`, 50, 84);
      doc.moveTo(50, 100).lineTo(545, 100).strokeColor("#d1d5db").lineWidth(1).stroke();
      doc.y = 112;
    };

    // Page 1: Cover Page
    drawDraftBanner();
    doc.moveDown(6);
    doc.fontSize(22).fillColor("#111827").font("Helvetica-Bold").text(companyName.toUpperCase(), { align: "center" });
    doc.moveDown(1);
    if (pack.company?.cr_number || pack.company?.br_number) {
      doc.fontSize(10).fillColor("#4b5563").font("Helvetica").text(
        [pack.company.cr_number ? `CR No.: ${pack.company.cr_number}` : "", pack.company.br_number ? `BR No.: ${pack.company.br_number}` : ""].filter(Boolean).join("   |   "),
        { align: "center" }
      );
    }
    doc.moveDown(2.5);
    doc.fontSize(15).fillColor("#1f2937").font("Helvetica-Bold").text("REPORTS AND FINANCIAL STATEMENTS", { align: "center" });
    doc.moveDown(0.5);
    doc.fontSize(11).fillColor("#374151").font("Helvetica").text(`FOR THE PERIOD FROM ${p.from} TO ${p.to}`, { align: "center" });
    doc.moveDown(0.5);
    doc.fontSize(10).fillColor("#6b7280").text("(Prepared in accordance with HKICPA SME-FRS)", { align: "center" });
    doc.moveDown(3);
    doc.fontSize(10).fillColor("#111827").font("Helvetica-Bold").text("CONTENTS", 120);
    doc.moveDown(0.5);
    doc.font("Helvetica").fontSize(10).fillColor("#374151");
    [
      "1. Report of the Directors",
      "2. Draft Independent Auditor's Report",
      "3. Statement of Profit or Loss (Comparative)",
      "4. Statement of Financial Position (Comparative)",
      "5. Notes to the Financial Statements (SME-FRS)",
      "6. Appendix: Hong Kong Profits Tax Computation (BIR51)",
    ].forEach((item) => doc.text(item, 130));

    // Page 2: Report of the Directors & Draft Auditor's Report
    doc.addPage();
    drawSectionHeading("REPORT OF THE DIRECTORS");
    doc.font("Helvetica").fontSize(9.5).fillColor("#111827");
    doc.text(`The directors submit herewith their annual report together with the draft financial statements of ${companyName} for the period from ${p.from} to ${p.to}.`);
    doc.moveDown(0.8);
    doc.font("Helvetica-Bold").text("Principal Activities");
    doc.font("Helvetica").text(pack.company?.principal_activities || "General trading and investment holding.");
    doc.moveDown(0.6);
    doc.font("Helvetica-Bold").text("Results and Appropriations");
    doc.font("Helvetica").text(`The profit/(loss) for the period ended ${p.to} is ${cur} ${fmtNum(pack.income_statement?.net_profit?.current)}. The directors do not recommend the payment of a final dividend.`);
    doc.moveDown(0.6);
    doc.font("Helvetica-Bold").text("Directors");
    doc.font("Helvetica").text(pack.company?.directors?.length ? pack.company.directors.join(", ") : "[To be inserted before signing]");
    doc.moveDown(0.6);
    doc.font("Helvetica-Bold").text("Auditors");
    doc.font("Helvetica").text(pack.company?.auditor_firm || "[Practising CPA Firm Name]");

    doc.moveDown(1.5);
    doc.fontSize(12).fillColor("#1f2937").font("Helvetica-Bold").text("DRAFT INDEPENDENT AUDITOR'S REPORT");
    doc.moveDown(0.5);
    doc.font("Helvetica").fontSize(9.5).fillColor("#111827");
    doc.text(`To the Members of ${companyName} (incorporated in Hong Kong with limited liability)`);
    doc.moveDown(0.5);
    doc.font("Helvetica-Bold").text("Opinion");
    doc.font("Helvetica").text(`We have audited the financial statements of ${companyName}, which comprise the statement of financial position as at ${p.to}, and the income statement for the period then ended, and notes to the financial statements. In our opinion, the financial statements are prepared, in all material respects, in accordance with the SME-FRS issued by the HKICPA and have been properly prepared in compliance with the Hong Kong Companies Ordinance (Cap. 622).`);
    doc.moveDown(1.2);
    doc.text(`${pack.company?.auditor_firm || "[Certified Public Accountants (Practising)]"}`);
    doc.text("Hong Kong");

    // Page 3: Comparative Income Statement
    const drawCompTable = (title, sections) => {
      doc.addPage();
      drawSectionHeading(title);
      let y = doc.y;
      doc.rect(50, y, 495, 20).fill("#f3f4f6");
      doc.fillColor("#374151").fontSize(9).font("Helvetica-Bold");
      doc.text("Account", 56, y + 5, { width: 265 });
      doc.text(`${p.to} (${cur})`, 325, y + 5, { width: 105, align: "right" });
      doc.text(`${p.prior_to} (${cur})`, 435, y + 5, { width: 104, align: "right" });
      y += 26;

      for (const sec of sections) {
        if (y > 720) { doc.addPage(); drawDraftBanner(); y = 50; }
        if (sec.heading) {
          doc.font("Helvetica-Bold").fontSize(9.5).fillColor("#111827").text(sec.heading, 56, y);
          y += 16;
        }
        doc.font("Helvetica").fontSize(9).fillColor("#1f2937");
        for (const r of sec.rows || []) {
          if (y > 730) { doc.addPage(); drawDraftBanner(); y = 50; }
          doc.text(`${r.code ? r.code + " " : ""}${r.name}`, 62, y, { width: 260 });
          doc.text(fmtNum(r.current), 325, y, { width: 105, align: "right" });
          doc.text(fmtNum(r.prior), 435, y, { width: 104, align: "right" });
          y += 15;
        }
        if (sec.totalLabel) {
          doc.moveTo(325, y).lineTo(539, y).strokeColor("#9ca3af").lineWidth(0.6).stroke();
          y += 4;
          doc.font("Helvetica-Bold").fontSize(9.5).fillColor("#111827");
          doc.text(sec.totalLabel, 56, y, { width: 265 });
          doc.text(fmtNum(sec.totalCurr), 325, y, { width: 105, align: "right" });
          doc.text(fmtNum(sec.totalPrior), 435, y, { width: 104, align: "right" });
          y += 20;
        }
      }
    };

    const is = pack.income_statement;
    drawCompTable("STATEMENT OF PROFIT OR LOSS (COMPARATIVE)", [
      { heading: "Revenue & Other Income", rows: is.income, totalLabel: "Total Income", totalCurr: is.total_income.current, totalPrior: is.total_income.prior },
      { heading: "Operating Expenses", rows: is.expenses, totalLabel: "Total Expenses", totalCurr: is.total_expenses.current, totalPrior: is.total_expenses.prior },
      { heading: "", rows: [{ code: "", name: "Profit / (Loss) Before Tax", current: is.profit_before_tax.current, prior: is.profit_before_tax.prior }, { code: "", name: "Less: Hong Kong Profits Tax (Note 4)", current: is.income_tax.current, prior: is.income_tax.prior }], totalLabel: "Net Profit / (Loss) for the Period", totalCurr: is.net_profit.current, totalPrior: is.net_profit.prior },
    ]);

    const bs = pack.balance_sheet;
    drawCompTable("STATEMENT OF FINANCIAL POSITION (COMPARATIVE)", [
      { heading: "Assets", rows: bs.assets, totalLabel: "Total Assets", totalCurr: bs.total_assets.current, totalPrior: bs.total_assets.prior },
      { heading: "Liabilities", rows: bs.liabilities, totalLabel: "Total Liabilities", totalCurr: bs.total_liabilities.current, totalPrior: bs.total_liabilities.prior },
      { heading: "Equity", rows: bs.equity, totalLabel: "Total Equity", totalCurr: bs.total_equity.current, totalPrior: bs.total_equity.prior },
    ]);

    // Page 5: Notes & BIR51 Profits Tax Computation
    doc.addPage();
    drawSectionHeading("NOTES TO THE FINANCIAL STATEMENTS (SME-FRS)");
    for (const n of pack.notes || []) {
      doc.font("Helvetica-Bold").fontSize(9.5).fillColor("#111827").text(`${n.no}. ${n.title}`);
      doc.font("Helvetica").fontSize(9).fillColor("#374151").text(n.body);
      doc.moveDown(0.7);
    }

    doc.addPage();
    const bir = pack.bir51_computation;
    drawSectionHeading(`HONG KONG PROFITS TAX COMPUTATION (BIR51) — Y/A ${bir.year_of_assessment}`);
    let y = doc.y;
    const taxLines = [
      ["Profit / (Loss) before tax per financial statements", bir.profit_before_tax, false],
      ["Add: Accounting depreciation", bir.add_depreciation, false],
      ["Add: Non-deductible expenses", bir.add_non_deductible, false],
      ["Less: Exempt HK bank interest income (s.87)", -bir.less_exempt_interest, false],
      ["Less: Depreciation allowances", -bir.less_depreciation_allowance, false],
      ["Other tax adjustments", bir.other_adjustments, false],
      ["Adjusted Assessable Profit / (Adjusted Loss)", bir.adjusted_profit_or_loss, true],
      ["Tax loss brought forward", bir.loss_brought_forward, false],
      ["Less: Tax loss utilised this year", -bir.loss_utilised, false],
      ["Net Assessable Profit", bir.net_assessable_profit, true],
      ["Tax loss carried forward", bir.loss_carried_forward, false],
      [bir.two_tiered_tax ? "Profits Tax @ 8.25% (first HK$2,000,000)" : "Profits Tax @ 8.25% (not elected)", bir.tax_tier1_825, false],
      ["Profits Tax @ 16.5%", bir.tax_tier2_165, false],
      ["Less: Budget tax reduction", -bir.tax_reduction, false],
      ["Estimated Hong Kong Profits Tax Payable", bir.tax_payable, true],
    ];
    for (const [label, val, bold] of taxLines) {
      if (bold) {
        doc.moveTo(50, y - 2).lineTo(545, y - 2).strokeColor("#d1d5db").lineWidth(0.7).stroke();
      }
      doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(9.5).fillColor("#111827");
      doc.text(label, 56, y + 2, { width: 350 });
      doc.text(`${cur} ${fmtNum(val)}`, 410, y + 2, { width: 130, align: "right" });
      y += bold ? 22 : 17;
    }

    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      doc.fontSize(8).fillColor("#6b7280").font("Helvetica").text(
        `Page ${i + 1} of ${range.count} · Draft Statutory Pack · Generated ${new Date().toISOString().slice(0, 10)}`,
        50,
        doc.page.height - 34,
        { align: "center", width: 495 }
      );
    }
    doc.end();
  });
}
