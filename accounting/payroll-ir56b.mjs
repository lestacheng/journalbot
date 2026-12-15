// HKSAR Payroll & IR56B Reconciliation Engine
// Stores per-client FY IR56B director/staff remuneration, reconciles against GL & Bank,
// feeds Section 383 (Cap. 622) Directors' Remuneration into Statutory Financial Statements,
// and creates balanced payroll accrual journals.
import { randomUUID } from "node:crypto";
import { getOpsSetting, saveOpsSetting } from "./ops-scheduler.mjs";
import { resolveFyRange } from "./pbc-checker.mjs";

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export function payrollSettingKey(clientId, fyEnd = "") {
  return fyEnd ? `payroll_ir56b:${clientId}:${fyEnd}` : `payroll_ir56b:${clientId}`;
}

export async function listPayrollIr56bYears(ledger, clientId) {
  const prefix = `payroll_ir56b:${clientId}:`;
  const rows = await ledger.db.all(
    "SELECT key, value_json FROM ops_settings WHERE key LIKE ? ORDER BY key DESC",
    `${prefix}%`
  );
  const years = [];
  for (const row of rows) {
    const fyEnd = String(row.key || "").slice(prefix.length);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fyEnd)) continue;
    let obj = {};
    try { obj = JSON.parse(row.value_json || "{}"); } catch {}
    const emps = Array.isArray(obj.employees) ? obj.employees : [];
    const dir = r2(emps.filter((e) => e?.is_director).reduce((s, e) => s + (Number(e.ir56b_salary) || 0), 0));
    const staff = r2(emps.filter((e) => !e?.is_director).reduce((s, e) => s + (Number(e.ir56b_salary) || 0), 0));
    const { fy_start } = resolveFyRange(fyEnd, fyEnd.slice(5));
    years.push({
      fy_end: fyEnd,
      fy_start,
      label: `FY ${fy_start.slice(0, 4)}/${fyEnd.slice(2, 4)} (${fyEnd})`,
      employee_count: emps.length,
      director_total: dir,
      staff_total: staff,
      ir56b_total: r2(dir + staff),
      source_file_name: String(obj.source_file_name || ""),
      updated_at: obj.updated_at || null,
    });
  }
  return years;
}

export async function getPayrollIr56b(ledger, clientId, requestedFyEnd = "") {
  const org = await ledger.db.get("SELECT financial_year_end FROM org_settings WHERE client_id=?", clientId);
  const fyEndMmDd = org?.financial_year_end || "03-31";
  const activeRange = resolveFyRange("", fyEndMmDd);
  const targetRange = resolveFyRange(requestedFyEnd || activeRange.fy_end, fyEndMmDd);
  const { fy_start, fy_end } = targetRange;

  // Migrate legacy single-year key into its FY-scoped key once if present
  let saved = await getOpsSetting(ledger.db, payrollSettingKey(clientId, fy_end), null);
  if (!saved && fy_end === activeRange.fy_end) {
    const legacy = await getOpsSetting(ledger.db, payrollSettingKey(clientId), null);
    if (legacy && typeof legacy === "object" && Array.isArray(legacy.employees) && legacy.employees.length) {
      await saveOpsSetting(ledger.db, payrollSettingKey(clientId, fy_end), legacy);
      saved = legacy;
    }
  }
  const base = saved && typeof saved === "object" ? saved : {};
  const employees = Array.isArray(base.employees) ? base.employees.map((e, idx) => ({
    id: String(e.id || randomUUID()),
    sheet_no: String(e.sheet_no || idx + 1),
    name: String(e.name || "").trim(),
    role: String(e.role || "").trim(),
    sex: String(e.sex || "").trim(),
    is_director: Boolean(e.is_director),
    salary: r2(e.salary ?? e.ir56b_salary),
    directors_fee: r2(e.directors_fee),
    commission_bonus: r2(e.commission_bonus),
    other_allowances: r2(e.other_allowances),
    ir56b_salary: r2(e.ir56b_salary || (r2(e.salary) + r2(e.directors_fee) + r2(e.commission_bonus) + r2(e.other_allowances))),
    mpf_employer: r2(e.mpf_employer),
    period_from: String(e.period_from || fy_start),
    period_to: String(e.period_to || fy_end),
    quarters_provided: Boolean(e.quarters_provided),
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
     JOIN journal_entries je ON je.id = jl.entry_id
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

  const savedYears = await listPayrollIr56bYears(ledger, clientId);
  const activeYearNum = Number(activeRange.fy_end.slice(0, 4));
  const fyOptionSet = new Set(savedYears.map((y) => y.fy_end));
  for (let delta = 0; delta <= 3; delta++) {
    fyOptionSet.add(`${activeYearNum - delta}-${fyEndMmDd}`);
  }
  fyOptionSet.add(fy_end);
  const fyOptions = [...fyOptionSet].sort((a, b) => b.localeCompare(a)).map((fe) => {
    const { fy_start: fs } = resolveFyRange(fe, fyEndMmDd);
    return { fy_end: fe, fy_start: fs, label: `FY ${fs.slice(0, 4)}/${fe.slice(2, 4)} (${fe})` };
  });

  return {
    client_id: clientId,
    fy_start,
    fy_end,
    saved_years: savedYears,
    fy_options: fyOptions,
    employer_file_no: String(base.employer_file_no || ""),
    employer_name: String(base.employer_name || ""),
    declarant_name: String(base.declarant_name || ""),
    declaration_date: String(base.declaration_date || ""),
    num_ir56b_reported: Number(base.num_ir56b_reported || employees.length || 0),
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
  const targetFyEnd = String(payload.fy_end || "").trim();
  const cur = await getPayrollIr56b(ledger, clientId, targetFyEnd);
  const rawEmps = Array.isArray(payload.employees) ? payload.employees : cur.employees;
  const employees = rawEmps
    .filter((e) => e && (String(e.name || "").trim() || Number(e.ir56b_salary || 0) > 0))
    .map((e, idx) => {
      const salary = r2(e.salary ?? e.ir56b_salary);
      const directorsFee = r2(e.directors_fee);
      const commBonus = r2(e.commission_bonus);
      const otherAllow = r2(e.other_allowances);
      const sumParts = r2(salary + directorsFee + commBonus + otherAllow);
      const total = r2(e.ir56b_salary) > 0 ? r2(e.ir56b_salary) : sumParts;
      return {
        id: String(e.id || randomUUID()),
        sheet_no: String(e.sheet_no || idx + 1),
        name: String(e.name || "").trim() || "Employee",
        role: String(e.role || "").trim(),
        sex: String(e.sex || "").trim().toUpperCase().slice(0, 1),
        is_director: Boolean(e.is_director || /director|董事/i.test(String(e.role || ""))),
        salary: salary > 0 ? salary : total,
        directors_fee: directorsFee,
        commission_bonus: commBonus,
        other_allowances: otherAllow,
        ir56b_salary: total,
        mpf_employer: r2(e.mpf_employer),
        period_from: String(e.period_from || cur.fy_start),
        period_to: String(e.period_to || cur.fy_end),
        quarters_provided: Boolean(e.quarters_provided),
        notes: String(e.notes || "").slice(0, 300),
      };
    });

  const toSave = {
    employer_file_no: payload.employer_file_no !== undefined ? String(payload.employer_file_no || "").trim() : cur.employer_file_no,
    employer_name: payload.employer_name !== undefined ? String(payload.employer_name || "").trim() : cur.employer_name,
    declarant_name: payload.declarant_name !== undefined ? String(payload.declarant_name || "").trim() : cur.declarant_name,
    declaration_date: payload.declaration_date !== undefined ? String(payload.declaration_date || "").trim() : cur.declaration_date,
    num_ir56b_reported: payload.num_ir56b_reported !== undefined ? Number(payload.num_ir56b_reported || 0) : (cur.num_ir56b_reported || employees.length),
    source_file_id: payload.source_file_id !== undefined ? String(payload.source_file_id || "") : cur.source_file_id,
    source_file_name: payload.source_file_name !== undefined ? String(payload.source_file_name || "") : cur.source_file_name,
    employees,
    updated_at: new Date().toISOString(),
  };
  await saveOpsSetting(ledger.db, payrollSettingKey(clientId, cur.fy_end), toSave);
  return getPayrollIr56b(ledger, clientId, cur.fy_end);
}

export const IR56B_VISION_PROMPT = [
  "You are an expert Hong Kong CPA reading a single page of a Hong Kong IRD Form BIR56A (Employer's Return cover) or Form IR56B (Individual Employee Remuneration Sheet).",
  "CRITICAL RULE 1 (SECTION 2 EMPLOYEE NAME): On IR56B Section 2 (僱員姓名), Row 1 (姓 / Surname) has individual boxed capital letters separated by vertical lines (e.g. |L|A|M| or |C|H|E|N|) — carefully read EVERY letter inside those boxes as 'surname'. Row 2 (名 / Given Name) is written on the line below (e.g. 'TO MAN' or 'NGA FAN'). Never omit the boxed surname!",
  "CRITICAL RULE 2 (SECTION 11 AMOUNT BOXES): Section 11 (款額(港元) 不計「角、分」) has 9 dollar digit boxes on the left separated by thin vertical lines '|', followed by 2 crossed-out cents boxes ('0|0' with an X drawn over them) on the far right.",
  "Count ONLY the digits to the LEFT of the 2 crossed-out cents boxes. NEVER read a vertical box line '|' as the digit '1', and NEVER include the 2 crossed-out cents boxes. For example, boxes [ ][ ][ ][1][2][0][0][0][0] followed by crossed-out [0][0] is 120000 (HK$120,000), NOT 1200000 and NOT 1210010.",
  "Return ONLY a single valid JSON object (no markdown fences, no commentary):",
  'If this page is BIR56A (cover sheet): {"page_type":"BIR56A","employer_file_no":"","employer_name":"","tax_year_from":"YYYY-MM-DD","tax_year_to":"YYYY-MM-DD","num_ir56b_reported":0,"declarant_name":"","declaration_date":""}',
  'If this page is IR56B (individual employee sheet): {"page_type":"IR56B","sheet_no":1,"employer_file_no":"","surname":"","given_name":"","sex":"M","role":"","is_director":false,"period_from":"YYYY-MM-DD","period_to":"YYYY-MM-DD","salary":0,"directors_fee":0,"commission_bonus":0,"other_allowances":0,"total_income":0,"quarters_provided":false}',
].join(" ");

export function parseIr56bPageOutputs(pageOutputs = [], fyStart = "", fyEnd = "") {
  let employerFileNo = "";
  let employerName = "";
  let declarantName = "";
  let declarationDate = "";
  let numIr56bReported = 0;
  const employees = [];
  const seenNames = new Set();

  for (const raw of pageOutputs) {
    const s = String(raw || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
    const m = s.match(/\{[\s\S]*\}/);
    if (!m) continue;
    let obj;
    try { obj = JSON.parse(m[0]); } catch { continue; }
    if (!obj || typeof obj !== "object") continue;

    if (obj.employer_file_no && !employerFileNo) employerFileNo = String(obj.employer_file_no).replace(/\s+/g, "").trim();
    if (obj.employer_name && !employerName) employerName = String(obj.employer_name).trim();

    if (String(obj.page_type || "").toUpperCase() === "BIR56A") {
      if (obj.declarant_name) declarantName = String(obj.declarant_name).trim();
      if (obj.declaration_date) declarationDate = String(obj.declaration_date).trim();
      if (Number(obj.num_ir56b_reported) > 0) numIr56bReported = Number(obj.num_ir56b_reported);
      continue;
    }

    const fullName = `${String(obj.surname || "").trim()} ${String(obj.given_name || "").trim()}`.trim().toUpperCase()
      || String(obj.name || "").trim().toUpperCase();
    if (!fullName || seenNames.has(fullName)) continue;
    seenNames.add(fullName);

    const role = String(obj.role || "").trim();
    const isDir = Boolean(obj.is_director || /director|董事/i.test(role));
    const salary = r2(obj.salary);
    const directorsFee = r2(obj.directors_fee);
    const commBonus = r2(obj.commission_bonus);
    const otherAllow = r2(obj.other_allowances);
    const total = r2(obj.total_income) || r2(salary + directorsFee + commBonus + otherAllow);

    employees.push({
      id: randomUUID(),
      sheet_no: String(obj.sheet_no || employees.length + 1),
      name: fullName,
      role: role || (isDir ? "DIRECTOR" : "STAFF"),
      sex: String(obj.sex || "").trim().toUpperCase().slice(0, 1),
      is_director: isDir,
      salary: salary || total,
      directors_fee: directorsFee,
      commission_bonus: commBonus,
      other_allowances: otherAllow,
      ir56b_salary: total,
      mpf_employer: 0,
      period_from: String(obj.period_from || fyStart),
      period_to: String(obj.period_to || fyEnd),
      quarters_provided: Boolean(obj.quarters_provided),
      notes: "OpenMausBot Vision 自動抽取",
    });
  }

  return {
    employerFileNo,
    employerName,
    declarantName,
    declarationDate,
    numIr56bReported: numIr56bReported || employees.length,
    employees,
  };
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
