// HKSAR Payroll & IR56B Reconciliation Engine
// Stores per-client FY IR56B director/staff remuneration, reconciles against GL & Bank,
// feeds Section 383 (Cap. 622) Directors' Remuneration into Statutory Financial Statements,
// and creates balanced payroll accrual journals.
import { randomUUID } from "node:crypto";
import { getOpsSetting, saveOpsSetting } from "./ops-scheduler.mjs";
import { resolveFyRange } from "./pbc-checker.mjs";

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export function payrollSettingKey(clientId) {
  return `payroll_ir56b:${clientId}`;
}

export async function getPayrollIr56b(ledger, clientId) {
  const org = await ledger.db.get("SELECT financial_year_end FROM org_settings WHERE client_id=?", clientId);
  const { fy_start, fy_end } = resolveFyRange("", org?.financial_year_end || "03-31");
  const saved = await getOpsSetting(ledger.db, payrollSettingKey(clientId), null);
  const base = saved && typeof saved === "object" ? saved : {};
  const employees = Array.isArray(base.employees) ? base.employees.map((e) => ({
    id: String(e.id || randomUUID()),
    name: String(e.name || "").trim(),
    role: String(e.role || "").trim(),
    is_director: Boolean(e.is_director),
    ir56b_salary: r2(e.ir56b_salary),
    mpf_employer: r2(e.mpf_employer),
    period_from: String(e.period_from || fy_start),
    period_to: String(e.period_to || fy_end),
    notes: String(e.notes || ""),
  })) : [];

  const directorTotal = r2(employees.filter((e) => e.is_director).reduce((s, e) => s + e.ir56b_salary, 0));
  const staffTotal = r2(employees.filter((e) => !e.is_director).reduce((s, e) => s + e.ir56b_salary, 0));
  const mpfTotal = r2(employees.reduce((s, e) => s + e.mpf_employer, 0));
  const ir56bTotal = r2(directorTotal + staffTotal);

  // Reconcile against posted General Ledger payroll/salary/director expense lines in the active FY
  const glRows = await ledger.db.all(
    `SELECT a.code, a.name,
            COALESCE(SUM(jl.debit - jl.credit), 0) AS net_cents
     FROM journal_lines jl
     JOIN journal_entries je ON je.id = jl.journal_id
     JOIN accounts a ON a.id = jl.account_id
     WHERE je.client_id = ?
       AND je.status = 'posted'
       AND je.date >= ? AND je.date <= ?
       AND (
         a.code IN ('5100', '5110', '5120', '5130')
         OR LOWER(a.name) ~ '(salary|salaries|wages|payroll|director|remuneration|mpf|staff|薪酬|人工|董事|強積金)'
       )
     GROUP BY a.code, a.name
     ORDER BY a.code`,
    clientId, fy_start, fy_end
  );
  const glBreakdown = glRows.map((row) => ({
    code: row.code,
    name: row.name,
    amount: r2(Number(row.net_cents || 0) / 100),
  })).filter((x) => Math.abs(x.amount) > 0.001);

  const glSalaryTotal = r2(glBreakdown
    .filter((x) => !/mpf|強積金/i.test(x.name))
    .reduce((s, x) => s + x.amount, 0));
  const glMpfTotal = r2(glBreakdown
    .filter((x) => /mpf|強積金/i.test(x.name))
    .reduce((s, x) => s + x.amount, 0));

  const variance = r2(ir56bTotal - glSalaryTotal);

  // Also list any uploaded IR56B / BIR56A / payroll files in client_files
  const ir56bFiles = await ledger.db.all(
    `SELECT id, name, mime, created_at FROM client_files
     WHERE client_id = ?
       AND (LOWER(name) ~ '(ir56|bir56|payroll|salary|salaries|mpf|薪酬|強積金)' OR id IN (
         SELECT file_id FROM document_analysis_reviews WHERE client_id = ? AND category = '05_PAYROLL'
       ))
     ORDER BY created_at DESC`,
    clientId, clientId
  );

  return {
    client_id: clientId,
    fy_start,
    fy_end,
    employer_file_no: String(base.employer_file_no || ""),
    source_file_id: String(base.source_file_id || ""),
    source_file_name: String(base.source_file_name || ""),
    updated_at: base.updated_at || null,
    employees,
    ir56b_files: ir56bFiles,
    summary: {
      employee_count: employees.length,
      director_count: employees.filter((e) => e.is_director).length,
      director_total: directorTotal,
      staff_total: staffTotal,
      ir56b_total: ir56bTotal,
      mpf_total: mpfTotal,
      gl_salary_total: glSalaryTotal,
      gl_mpf_total: glMpfTotal,
      variance,
      reconciled: ir56bTotal > 0 && Math.abs(variance) < 0.01,
      gl_breakdown: glBreakdown,
    },
  };
}

export async function savePayrollIr56b(ledger, clientId, payload = {}) {
  const cur = await getPayrollIr56b(ledger, clientId);
  const rawEmps = Array.isArray(payload.employees) ? payload.employees : cur.employees;
  const employees = rawEmps
    .filter((e) => e && (String(e.name || "").trim() || Number(e.ir56b_salary || 0) > 0))
    .map((e) => ({
      id: String(e.id || randomUUID()),
      name: String(e.name || "").trim() || "Employee",
      role: String(e.role || "").trim(),
      is_director: Boolean(e.is_director || /director|董事/i.test(String(e.role || ""))),
      ir56b_salary: r2(e.ir56b_salary),
      mpf_employer: r2(e.mpf_employer),
      period_from: String(e.period_from || cur.fy_start),
      period_to: String(e.period_to || cur.fy_end),
      notes: String(e.notes || "").slice(0, 300),
    }));

  const toSave = {
    employer_file_no: payload.employer_file_no !== undefined ? String(payload.employer_file_no || "").trim() : cur.employer_file_no,
    source_file_id: payload.source_file_id !== undefined ? String(payload.source_file_id || "") : cur.source_file_id,
    source_file_name: payload.source_file_name !== undefined ? String(payload.source_file_name || "") : cur.source_file_name,
    employees,
    updated_at: new Date().toISOString(),
  };
  await saveOpsSetting(ledger.db, payrollSettingKey(clientId), toSave);
  return getPayrollIr56b(ledger, clientId);
}

/**
 * Parse employee remuneration rows from Vision LLM structured output + OCR text of a Hong Kong BIR56A / IR56B PDF.
 */
export function parseEmployeesFromIr56bExtraction({ rawText = "", structured = null, fyStart = "", fyEnd = "" }) {
  const text = String(rawText || "");
  const fileNoMatch = text.match(/\b(6E\d[\s-]*\d{8})\b/i);
  const employerFileNo = fileNoMatch ? fileNoMatch[1].replace(/\s+/g, "") : (structured?.doc_no || "");

  const employees = [];
  const seenNames = new Set();

  // 1) Prefer Vision LLM structured figures when employee names are present
  if (structured && Array.isArray(structured.figures)) {
    for (const fg of structured.figures) {
      const lbl = String(fg?.label || "").trim();
      const amt = r2(fg?.amount);
      if (!lbl || amt <= 0) continue;
      if (/no\.?\s*of\s*form|count|份數/i.test(lbl)) continue;
      // Extract name after "-" or ":" e.g. "Director Salary - LAM TO MAN"
      const mName = lbl.match(/[-–—:]\s*([A-Z][A-Za-z\s]{2,40})$/);
      if (mName) {
        const nm = mName[1].trim().toUpperCase();
        if (seenNames.has(nm)) continue;
        seenNames.add(nm);
        const isDir = /director|董事/i.test(lbl);
        employees.push({
          id: randomUUID(),
          name: nm,
          role: isDir ? "Director" : "Staff",
          is_director: isDir,
          ir56b_salary: amt,
          mpf_employer: 0,
          period_from: fyStart,
          period_to: fyEnd,
          notes: "AI Vision 自動抽取",
        });
      }
    }
  }

  // 2) Fallback: parse page-by-page from IR56B OCR text ("--- Page 2", "--- Page 3", ...)
  if (!employees.length) {
    const pages = text.split(/---\s*Page\s+\d+[^-]*---/i).slice(1);
    for (const pg of pages) {
      if (!/IR56B|僱員|受僱職位|薪金/i.test(pg)) continue;
      const surnameM = pg.match(/(?:姓|Surname)[^\nA-Za-z]{0,20}([A-Z]{2,20})/);
      const givenM = pg.match(/(?:名|Given\s*Name)[^\nA-Za-z]{0,20}([A-Z][A-Za-z\s]{1,30})/);
      const name = surnameM && givenM ? `${surnameM[1].trim()} ${givenM[1].trim().replace(/\s+/g, " ")}`.toUpperCase() : "";
      if (!name || seenNames.has(name)) continue;
      const roleM = pg.match(/(?:受僱職位|Capacity\s*in\s*which\s*employed)[^\nA-Za-z]{0,20}([A-Za-z][A-Za-z\s/-]{1,30})/i);
      const role = roleM ? roleM[1].trim() : "";
      const isDir = /director|董事/i.test(role);
      const amtM = pg.match(/(?:總額|Total|薪金\s*\/\s*工資)[^\n0-9]{0,40}([0-9]{1,3}(?:,[0-9]{3})+(?:\.\d{2})?|[0-9]{5,7})/);
      const amt = amtM ? r2(amtM[1].replace(/,/g, "")) : 0;
      if (amt > 0) {
        seenNames.add(name);
        employees.push({
          id: randomUUID(),
          name,
          role: role || (isDir ? "Director" : "Staff"),
          is_director: isDir,
          ir56b_salary: amt,
          mpf_employer: 0,
          period_from: fyStart,
          period_to: fyEnd,
          notes: "AI Vision 自動抽取",
        });
      }
    }
  }

  return { employerFileNo, employees };
}
