// PostgreSQL-backed Background Batch Processing Queue (Concurrency = 1)
// Handles large multi-file bank statement parsing, auto-bookkeeping, and PBC verification
// sequentially in the background so the browser never blocks and server resources stay bounded.
import { randomUUID } from "node:crypto";
import { parseBankStatementText } from "./bank-pdf-parser.mjs";
import { previewBulkBankAutoPost, executeBulkBankAutoPost } from "./bank-autopost.mjs";
import { computePbcChecklist, isLikelyBankStatementFile, resolveFyRange, buildExpectedMonths, checkFileFyScope, inferStatementMonth } from "./pbc-checker.mjs";
import { BankRec } from "./bankrec.js";
import { BankRules } from "./bankrules.js";
import { Trade } from "./trade.js";
import { getOpsSetting } from "./ops-scheduler.mjs";
import { DEFAULT_AUDIT_RULES, classifyDocument } from "./doc-prompts.mjs";
import { saveHkStatPackMeta } from "./hk-statpack.mjs";
import { savePayrollIr56b, parseEmployeesFromIr56bExtraction } from "./payroll-ir56b.mjs";
import { saveStatutoryDocs, parseStatutoryFromOcrTexts } from "./statutory-docs.mjs";

const BUCKET_META = {
  bank_cash: { label_tc: "1. 銀行及現金", label_en: "1. Bank & Cash", default_cat: "02_BANKING" },
  revenue: { label_tc: "2. 收入與應收", label_en: "2. Revenue & Receivables", default_cat: "03_REVENUE" },
  expenses_payroll: { label_tc: "3. 費用、應付及薪酬", label_en: "3. Expenses & Payroll", default_cat: "04_EXPENSE" },
  prior_audit_tax: { label_tc: "4. 上年度審計及報稅資料", label_en: "4. Prior Audit & Tax", default_cat: "07_PRIOR_YEAR" },
  statutory: { label_tc: "5. 法定公司文件", label_en: "5. Statutory Documents", default_cat: "01_STATUTORY" },
};

export function extractQuickAuditSummary(fileName, rawText, category, bucketKey, structured = null) {
  const text = String(rawText || "");
  const s = structured && typeof structured === "object" ? structured : null;
  const defaultCur = String(s?.currency || (/USD/i.test(text) ? "USD" : "HKD")).toUpperCase();

  const dates = [];
  if (s?.doc_date && /^\d{4}-\d{2}-\d{2}$/.test(String(s.doc_date))) dates.push(String(s.doc_date));
  for (const m of text.matchAll(/\b(20\d{2}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+20\d{2})\b/gi)) {
    if (!dates.includes(m[1])) dates.push(m[1]);
    if (dates.length >= 5) break;
  }

  // 1) Collect structured figures from Vision LLM AUDIT_JSON first (highest accuracy)
  const taxFigures = [];
  const seenAmtKey = new Set();
  const addFigure = (label, rawAmt, currency = defaultCur) => {
    const num = Number(String(rawAmt || "").replace(/[^0-9.-]/g, ""));
    if (!Number.isFinite(num) || num <= 0) return;
    const fmt = num.toFixed(2);
    const dedupKey = `${label}|${fmt}`;
    if (seenAmtKey.has(dedupKey)) return;
    seenAmtKey.add(dedupKey);
    taxFigures.push({
      label: String(label || "").trim() || (bucketKey === "revenue" ? "Revenue Amount" : bucketKey === "expenses_payroll" ? "Expense Amount" : "Detected Amount"),
      amount: fmt,
      currency: String(currency || defaultCur).toUpperCase(),
      period: dates[0] || "",
      source: fileName,
    });
  };

  if (s) {
    if (Number(s.total_amount) > 0) {
      const totalLabel = s.doc_type
        ? `${s.doc_type} Total${s.counterparty ? ` (${s.counterparty})` : ""}`
        : (bucketKey === "revenue" ? "Revenue Total" : bucketKey === "expenses_payroll" ? "Expense Total" : "Document Total");
      addFigure(totalLabel, s.total_amount, s.currency || defaultCur);
    }
    if (Array.isArray(s.figures)) {
      for (const fg of s.figures) {
        if (taxFigures.length >= 6) break;
        if (Number(fg?.amount) > 0) addFigure(fg.label || "Line Amount", fg.amount, fg.currency || s.currency || defaultCur);
      }
    }
  }

  // 2) Regex fallback (works with OR without $ sign, including labelled totals & Markdown tables)
  if (!taxFigures.length) {
    const labelledTotals = [...text.matchAll(/(?:grand\s*total|net\s*total|credit\s*total|invoice\s*total|total\s*amount|sub\s*total|total|amount|總計|合計|實收|應付金額|支票金額|金額)[^\n0-9]{0,24}(?:HK\$|HKD|USD|RMB|CNY|\$)?\s*([0-9]{1,3}(?:,[0-9]{3})*\.\d{2})\b/gi)];
    for (const m of labelledTotals) {
      if (taxFigures.length >= 4) break;
      addFigure(bucketKey === "revenue" ? "Revenue Total" : bucketKey === "expenses_payroll" ? "Expense Total" : "Total Amount", m[1], defaultCur);
    }
  }
  if (!taxFigures.length) {
    const curMatches = [...text.matchAll(/(?:HK\$|HKD|USD|RMB|CNY|\$)\s*([0-9]{1,3}(?:,[0-9]{3})*\.\d{2}|[0-9]{1,3}(?:,[0-9]{3})+)\b/gi)];
    for (const m of curMatches) {
      if (taxFigures.length >= 4) break;
      const cur = /USD/i.test(m[0]) ? "USD" : /RMB|CNY/i.test(m[0]) ? "CNY" : "HKD";
      addFigure(taxFigures.length === 0 ? (bucketKey === "revenue" ? "Revenue Amount" : bucketKey === "expenses_payroll" ? "Expense Amount" : "Detected Amount") : `Amount ${taxFigures.length + 1}`, m[1], cur);
    }
  }
  if (!taxFigures.length) {
    // Markdown table cells with decimal amounts (e.g., "| 8,478.75 |")
    const tblMatches = [...text.matchAll(/\|\s*([0-9]{1,3}(?:,[0-9]{3})*\.\d{2})\s*\|/g)];
    for (const m of tblMatches) {
      if (taxFigures.length >= 4) break;
      addFigure(taxFigures.length === 0 ? (bucketKey === "revenue" ? "Revenue Amount" : bucketKey === "expenses_payroll" ? "Expense Amount" : "Table Amount") : `Amount ${taxFigures.length + 1}`, m[1], defaultCur);
    }
  }

  const amounts = taxFigures.map((f) => `${f.currency} ${Number(f.amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  const brMatch = bucketKey === "statutory" ? text.match(/(?:Business Registration|商業登記)[^\n]{0,40}?(\d{8})/i) : null;
  const crMatch = bucketKey === "statutory" ? text.match(/(?:Company\s*Number|CR\s*No\.?|公司註冊編號|公司編號)[^\n]{0,20}?(\d{6,8})/i) : null;
  const lossBfMatch = text.match(/(?:loss\s*brought\s*forward|prior\s*year\s*tax\s*loss|承前稅務虧損)[^\n0-9]{0,35}\(?([0-9]{1,3}(?:,[0-9]{3})*(?:\.\d{2})?)\)?/i);
  const exemptIntMatch = text.match(/(?:interest\s*income\s*exempted|bank\s*interest\s*income|銀行豁免利息)[^\n0-9]{0,35}\(?([0-9]{1,3}(?:,[0-9]{3})*(?:\.\d{2})?)\)?/i);

  const lines = [
    `### 自動文件分析摘要：${fileName}`,
    `- **分類**：\`${category}\`（${BUCKET_META[bucketKey]?.label_tc || bucketKey}）`,
    `- **提取字數**：${text.replace(/\s+/g, "").length} 字`,
  ];
  if (s?.doc_type) lines.push(`- **文件類型**：${s.doc_type}`);
  if (s?.counterparty) lines.push(`- **交易對象**：${s.counterparty}`);
  if (s?.doc_no) lines.push(`- **單據編號**：${s.doc_no}`);
  if (dates.length) lines.push(`- **偵測日期**：${dates.join("、")}`);
  if (amounts.length) lines.push(`- **偵測金額**：${amounts.join("、")}`);
  if (brMatch) lines.push(`- **商業登記號碼 (BR)**：${brMatch[1]}`);
  if (crMatch) lines.push(`- **公司註冊編號 (CR)**：${crMatch[1]}`);
  if (lossBfMatch) lines.push(`- **承前稅務虧損 (Loss b/f)**：HK$${lossBfMatch[1]}`);
  if (exemptIntMatch) lines.push(`- **銀行豁免利息**：HK$${exemptIntMatch[1]}`);
  const snippet = text.replace(/\s+/g, " ").trim().slice(0, 320);
  if (snippet) lines.push(`\n**內容摘錄**：\n> ${snippet}${text.length > 320 ? "…" : ""}`);
  else lines.push(`\n> ⚠️ 此檔案未能提取文字（Vision LLM 暫未能識別），建議重試或人工核對。`);

  const needsReview = text.replace(/\s+/g, "").length < 15 ? 1 : 0;
  const exceptions = needsReview
    ? [{ description: "未能提取足夠文字，請重試 Vision LLM 或人工核對原檔", source: fileName, resolution: "開啟原檔確認內容" }]
    : [];
  const statMetaPatch = {};
  if (bucketKey === "statutory") {
    if (brMatch) statMetaPatch.br_number = brMatch[1];
    if (crMatch) statMetaPatch.cr_number = crMatch[1];
  }
  if (bucketKey === "prior_audit_tax") {
    if (lossBfMatch) {
      const n = Number(lossBfMatch[1].replace(/,/g, ""));
      if (Number.isFinite(n) && n > 0) statMetaPatch.tax_loss_bf = n;
    }
    if (exemptIntMatch) {
      const n = Number(exemptIntMatch[1].replace(/,/g, ""));
      if (Number.isFinite(n) && n > 0) statMetaPatch.exempt_interest = n;
    }
  }
  return { analysis: lines.join("\n"), needsReview, exceptions, taxFigures, statMetaPatch };
}

const yieldLoop = () => new Promise((r) => setImmediate(r));

function parseJsonSafe(raw, fallback = {}) {
  try {
    const v = JSON.parse(raw || "");
    return v && typeof v === "object" ? v : fallback;
  } catch {
    return fallback;
  }
}

export function formatJobRow(row) {
  if (!row) return null;
  const total = Number(row.total_steps || 0);
  const done = Number(row.completed_steps || 0);
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : (row.status === "completed" ? 100 : 0);
  return {
    id: row.id,
    client_id: Number(row.client_id),
    kind: row.kind,
    status: row.status,
    total_steps: total,
    completed_steps: done,
    progress_pct: pct,
    current_label: row.current_label || "",
    progress: parseJsonSafe(row.progress_json, {}),
    error: row.error || "",
    created_by: row.created_by || "",
    created_at: row.created_at,
    started_at: row.started_at,
    finished_at: row.finished_at,
  };
}

export class BatchQueue {
  constructor({ ledger, extractFileText }) {
    this.ledger = ledger;
    this.db = ledger.db;
    this.extractFileText = extractFileText;
    this.running = false;
    this.cancelledIds = new Set();
  }

  async enqueue({ clientId, kind = "audit_auto_process", bucketKey = "", bankAccount = "1010", sectionFilter = "current", actorName = "" }) {
    const cleanBucket = bucketKey && BUCKET_META[bucketKey] ? bucketKey : "";
    const effectiveKind = cleanBucket ? "bucket_analyze" : kind;

    // Deduplicate only against an active job of the same kind + bucket_key so users can queue separate categories sequentially
    const activeRows = await this.db.all(
      "SELECT * FROM ai_batch_jobs WHERE client_id=? AND kind=? AND status IN ('queued','running') ORDER BY created_at DESC",
      clientId, effectiveKind
    );
    const existing = activeRows.find((r) => {
      if (effectiveKind !== "bucket_analyze") return true;
      const p = parseJsonSafe(r.progress_json, {});
      return p.bucket_key === cleanBucket;
    });
    if (existing) {
      this.#kick();
      return { job: formatJobRow(existing), reused: true };
    }

    const id = randomUUID();
    const bMeta = cleanBucket ? BUCKET_META[cleanBucket] : null;
    const jobTitle = bMeta ? `AI 分析：${bMeta.label_tc}` : "一鍵自動處理";
    const initProgress = {
      title: jobTitle,
      bucket_key: cleanBucket,
      bank_account: bankAccount,
      section_filter: sectionFilter,
      bank_pdfs_total: 0,
      bank_pdfs_processed: 0,
      bank_lines_added: 0,
      bank_lines_skipped: 0,
      auto_posted_count: 0,
      flagged_count: 0,
      files_total: 0,
      files_processed: 0,
      reviews_created: 0,
      errors: [],
    };
    await this.db.run(
      `INSERT INTO ai_batch_jobs (id, client_id, kind, status, total_steps, completed_steps, current_label, progress_json, created_by)
       VALUES (?, ?, ?, 'queued', 3, 0, ?, ?, ?)`,
      id, clientId, effectiveKind, `排隊等待：${jobTitle}…`, JSON.stringify(initProgress), String(actorName || "").slice(0, 120)
    );
    const row = await this.db.get("SELECT * FROM ai_batch_jobs WHERE id=?", id);
    this.#kick();
    return { job: formatJobRow(row), reused: false };
  }

  async getJob(id) {
    const row = await this.db.get("SELECT * FROM ai_batch_jobs WHERE id=?", id);
    return formatJobRow(row);
  }

  async listJobs(clientId, limit = 10) {
    const rows = await this.db.all(
      "SELECT * FROM ai_batch_jobs WHERE client_id=? ORDER BY created_at DESC LIMIT ?",
      clientId, Math.min(50, Math.max(1, Number(limit) || 10))
    );
    return rows.map(formatJobRow);
  }

  async cancelJob(id) {
    this.cancelledIds.add(id);
    await this.db.run(
      "UPDATE ai_batch_jobs SET status='cancelled', current_label='已由用戶取消', finished_at=NOW() WHERE id=? AND status IN ('queued','running')",
      id
    );
    return this.getJob(id);
  }

  async recoverInterruptedJobs() {
    const res = await this.db.run(
      "UPDATE ai_batch_jobs SET status='queued', current_label='系統重啟後自動從斷點續傳…' WHERE status='running'"
    );
    const pending = await this.db.get("SELECT id FROM ai_batch_jobs WHERE status='queued' LIMIT 1");
    if (pending) this.#kick();
    return Number(res?.changes || 0);
  }

  #kick() {
    if (this.running) return;
    this.running = true;
    setImmediate(() => this.#drain().finally(() => { this.running = false; }));
  }

  async #isCancelled(id) {
    if (this.cancelledIds.has(id)) return true;
    const row = await this.db.get("SELECT status FROM ai_batch_jobs WHERE id=?", id);
    return !row || row.status === "cancelled";
  }

  async #update(id, { total_steps, completed_steps, current_label, progress }) {
    const parts = [];
    const args = [];
    if (total_steps !== undefined) { parts.push("total_steps=?"); args.push(total_steps); }
    if (completed_steps !== undefined) { parts.push("completed_steps=?"); args.push(completed_steps); }
    if (current_label !== undefined) { parts.push("current_label=?"); args.push(String(current_label).slice(0, 240)); }
    if (progress !== undefined) { parts.push("progress_json=?"); args.push(JSON.stringify(progress)); }
    if (!parts.length) return;
    args.push(id);
    await this.db.run(`UPDATE ai_batch_jobs SET ${parts.join(", ")} WHERE id=? AND status='running'`, ...args);
  }

  async #drain() {
    while (true) {
      const next = await this.db.get("SELECT * FROM ai_batch_jobs WHERE status='queued' ORDER BY created_at ASC LIMIT 1");
      if (!next) break;
      await this.#runOne(next);
      await yieldLoop();
    }
  }

  async #runOne(jobRow) {
    const id = jobRow.id;
    const clientId = Number(jobRow.client_id);
    const progress = parseJsonSafe(jobRow.progress_json, {});
    const bucketKey = String(progress.bucket_key || "");
    const bankAccount = String(progress.bank_account || "1010");
    const secFilter = String(progress.section_filter || "current").toLowerCase();

    if (jobRow.kind === "bucket_analyze" && bucketKey && bucketKey !== "bank_cash") {
      return this.#runBucketDocAnalysis(jobRow, clientId, bucketKey, progress);
    }

    await this.db.run("UPDATE ai_batch_jobs SET status='running', started_at=NOW(), current_label='正在準備檔案清單…' WHERE id=?", id);

    try {
      const [files, org, pbcInit] = await Promise.all([
        this.db.all("SELECT id, name, mime, size FROM client_files WHERE client_id=? ORDER BY created_at ASC", clientId),
        this.db.get("SELECT financial_year_end FROM org_settings WHERE client_id=?", clientId),
        computePbcChecklist(this.ledger, { clientId, forceRescan: false }),
      ]);
      const { fy_start, fy_end } = resolveFyRange("", org?.financial_year_end || "03-31");
      const expectedMonths = buildExpectedMonths(fy_start, fy_end);
      const maxYm = expectedMonths[expectedMonths.length - 1]?.ym || fy_end.slice(0, 7);
      const postYeEnd = `${maxYm}-31`;

      const fileById = new Map(files.map((f) => [f.id, f]));
      const bankBucket = (pbcInit.buckets || []).find((b) => b.key === "bank_cash");
      const bankPdfs = [];
      const skippedOutOfFy = [];
      for (const bf of (bankBucket?.files || [])) {
        const f = fileById.get(bf.file_id);
        if (!f) continue;
        const lower = String(f.name || "").toLowerCase();
        const mime = String(f.mime || "").toLowerCase();
        const isImg = mime.startsWith("image/") || /\.(jpe?g|png|webp|bmp|tiff?)$/i.test(lower);
        if (!(mime === "application/pdf" || lower.endsWith(".pdf") || lower.endsWith(".csv") || lower.endsWith(".txt") || isImg)) continue;
        if (bf.out_of_fy) {
          skippedOutOfFy.push({ name: f.name, ym: bf.detected_ym || "" });
        } else {
          bankPdfs.push(f);
        }
      }

      // For full 一鍵自動處理, also queue any unanalysed in-FY files from Categories 2–5
      const unanalysedDocs = [];
      if (jobRow.kind === "audit_auto_process") {
        for (const b of (pbcInit.buckets || [])) {
          if (b.key === "bank_cash") continue;
          for (const bf of (b.files || [])) {
            if (bf.out_of_fy) {
              skippedOutOfFy.push({ name: bf.name, ym: bf.detected_ym || "" });
              continue;
            }
            if (!bf.review_status || bf.review_status === "unanalysed") {
              const f = fileById.get(bf.file_id);
              if (f) unanalysedDocs.push({ file: f, bucketKey: b.key });
            }
          }
        }
      }

      progress.fy_start = fy_start;
      progress.fy_end = fy_end;
      progress.bank_pdfs_total = bankPdfs.length;
      progress.files_total = unanalysedDocs.length;
      progress.files_processed = 0;
      progress.reviews_created = 0;
      progress.skipped_out_of_fy_count = skippedOutOfFy.length;
      progress.skipped_out_of_fy_names = skippedOutOfFy.slice(0, 10).map((x) => x.name);

      const bankrec = new BankRec(this.ledger);
      const rulesEngine = new BankRules(this.ledger, bankrec);
      const totalSteps = bankPdfs.length + 1 + unanalysedDocs.length + 1; // Bank PDFs + Auto-post + Unanalysed docs (Cat 2-5) + PBC refresh
      let completedSteps = 0;

      const skipNote = skippedOutOfFy.length ? `（已自動略過 ${skippedOutOfFy.length} 份非本財政年度檔案）` : "";
      const docNote = unanalysedDocs.length ? `及 ${unanalysedDocs.length} 份待分析文件` : "";
      await this.#update(id, { total_steps: totalSteps, completed_steps: 0, current_label: `找到 ${bankPdfs.length} 份本年度銀行月結單${docNote}${skipNote}…`, progress });

      // Phase 1: Parse & import each in-FY bank PDF sequentially (1 at a time)
      for (let i = 0; i < bankPdfs.length; i++) {
        if (await this.#isCancelled(id)) return;
        const f = bankPdfs[i];
        await this.#update(id, {
          completed_steps: completedSteps,
          current_label: `正在解析銀行月結單 (${i + 1}/${bankPdfs.length})：${f.name}`,
          progress,
        });
        await yieldLoop();
        try {
          const ex = await this.extractFileText(f);
          const rawText = typeof ex === "string" ? ex : String(ex?.text || "");
          const parsed = parseBankStatementText(rawText, f.name);
          const detectedYm = inferStatementMonth(parsed, f.name);
          if (detectedYm) {
            const postScope = checkFileFyScope({ filename: f.name, detectedYm, fyStart: fy_start, fyEnd: fy_end, bucketKey: "bank_cash" });
            if (!postScope.in_scope) {
              progress.skipped_out_of_fy_count = (progress.skipped_out_of_fy_count || 0) + 1;
              if ((progress.skipped_out_of_fy_names || []).length < 10) {
                progress.skipped_out_of_fy_names = [...(progress.skipped_out_of_fy_names || []), f.name];
              }
              completedSteps++;
              await this.#update(id, { completed_steps: completedSteps, progress });
              continue;
            }
          }
          const secs = Array.isArray(parsed.sections) && parsed.sections.length ? parsed.sections : [{ name: "Main", lines: parsed.lines || [] }];
          const hasSavingsAcct = Boolean(await this.db.get("SELECT id FROM accounts WHERE client_id=? AND code='1020'", clientId));
          const byTargetAcct = new Map();
          for (const sec of secs) {
            const sname = String(sec.name || "").toLowerCase();
            const isSavings = /saving|儲蓄/.test(sname);
            if (secFilter === "current" && isSavings && secs.length > 1 && !hasSavingsAcct) continue;
            if (secFilter === "savings" && !isSavings && secs.length > 1) continue;
            const targetAcct = (isSavings && hasSavingsAcct) ? "1020" : bankAccount;
            const filteredLines = (sec.lines || []).filter((l) => {
              const d = String(l.date || "").slice(0, 10);
              return !d || (d >= fy_start && d <= postYeEnd);
            });
            if (filteredLines.length) {
              byTargetAcct.set(targetAcct, (byTargetAcct.get(targetAcct) || []).concat(filteredLines));
            }
          }
          for (const [targetAcct, chosenLines] of byTargetAcct.entries()) {
            const imp = await bankrec.addStatementLines(clientId, {
              bank_account: targetAcct,
              lines: chosenLines.map((l) => ({
                date: l.date,
                description: l.description || "",
                reference: l.reference || "",
                money_in: Number(l.money_in || 0) || undefined,
                money_out: Number(l.money_out || 0) || undefined,
              })),
              allow_duplicates: false,
            });
            progress.bank_lines_added = (progress.bank_lines_added || 0) + Number(imp.added || 0);
            progress.bank_lines_skipped = (progress.bank_lines_skipped || 0) + Number(imp.skipped_duplicates || 0);
          }
          // If a bank photo/non-PDF yielded no tabular bank lines, still save a Vision LLM audit review so nothing is lost
          if (byTargetAcct.size === 0 && rawText.trim().length > 10) {
            const existingRev = await this.db.get("SELECT id FROM document_analysis_reviews WHERE client_id=? AND file_id=? LIMIT 1", clientId, f.id);
            if (!existingRev) {
              const { analysis, needsReview, exceptions, taxFigures } = extractQuickAuditSummary(f.name, rawText, "02_BANKING", "bank_cash");
              await this.db.run(
                `INSERT INTO document_analysis_reviews
                 (id, client_id, file_id, thread_id, status, analysis, category, ref_id, needs_review, tax_figures, exceptions, updated_at)
                 VALUES (?, ?, ?, 'batch-ai', 'pending', ?, '02_BANKING', ?, ?, ?, ?, NOW())`,
                randomUUID(), clientId, f.id, analysis, f.name.slice(0, 120), needsReview, JSON.stringify(taxFigures), JSON.stringify(exceptions)
              );
              progress.reviews_created = (progress.reviews_created || 0) + 1;
            }
          }
          progress.bank_pdfs_processed = (progress.bank_pdfs_processed || 0) + 1;
        } catch (e) {
          progress.errors = [...(progress.errors || []).slice(-19), `${f.name}: ${e.message || String(e)}`];
        }
        completedSteps++;
        await this.#update(id, { completed_steps: completedSteps, progress });
      }

      if (await this.#isCancelled(id)) return;

      // Phase 2: Chunked Bulk Auto-Bookkeeping across both Current (1010) and Savings (1020)
      await this.#update(id, { completed_steps: completedSteps, current_label: "正在套用銀行規則及預設規則自動入賬…", progress });
      await yieldLoop();
      const auditRules = await getOpsSetting(this.db, `audit_rules:${clientId}`, DEFAULT_AUDIT_RULES);
      const bankAcctsToPost = [bankAccount];
      if (bankAccount !== "1020" && (await this.db.get("SELECT id FROM accounts WHERE client_id=? AND code='1020'", clientId))) {
        bankAcctsToPost.push("1020");
      }
      for (const acctCode of bankAcctsToPost) {
        if (await this.#isCancelled(id)) return;
        const prev = await previewBulkBankAutoPost(this.ledger, bankrec, rulesEngine, {
          clientId,
          bankAccount: acctCode,
          auditRules,
        });
        const proposals = (prev.proposals || []).filter((p) => {
          const d = String(p.date || "").slice(0, 10);
          return !d || (d >= fy_start && d <= fy_end);
        });
        const CHUNK = 20;
        for (let i = 0; i < proposals.length; i += CHUNK) {
          if (await this.#isCancelled(id)) return;
          const slice = proposals.slice(i, i + CHUNK);
          await this.#update(id, {
            current_label: `正在自動入賬及對賬 [${acctCode}] (${Math.min(i + slice.length, proposals.length)}/${proposals.length} 筆)…`,
            progress,
          });
          const ex = await executeBulkBankAutoPost(this.ledger, bankrec, { clientId, bankAccount: acctCode, items: slice });
          progress.auto_posted_count = (progress.auto_posted_count || 0) + Number(ex.posted_count || 0);
          progress.flagged_count = (progress.flagged_count || 0) + Number(ex.flagged_count || 0);
          await yieldLoop();
        }
      }
      completedSteps++;
      await this.#update(id, { completed_steps: completedSteps, progress });

      if (await this.#isCancelled(id)) return;

      // Phase 3: Auto-analyse any unanalysed in-FY files across Categories 2–5
      for (let i = 0; i < unanalysedDocs.length; i++) {
        if (await this.#isCancelled(id)) return;
        const { file: f, bucketKey: bk } = unanalysedDocs[i];
        const bMeta = BUCKET_META[bk] || { label_tc: bk, default_cat: "04_EXPENSE" };
        await this.#update(id, {
          completed_steps: completedSteps,
          current_label: `正在分析「${bMeta.label_tc}」(${i + 1}/${unanalysedDocs.length})：${f.name}`,
          progress,
        });
        await yieldLoop();
        try {
          const ex = await this.extractFileText(f);
          const rawText = typeof ex === "string" ? ex : String(ex?.text || "");
          const det = classifyDocument({ filename: f.name, text: rawText });
          const cat = det?.category || bMeta.default_cat;
          const { analysis, needsReview, exceptions } = extractQuickAuditSummary(f.name, rawText, cat, bk);
          const existingRev = await this.db.get(
            "SELECT id, status FROM document_analysis_reviews WHERE client_id=? AND file_id=? ORDER BY created_at DESC LIMIT 1",
            clientId, f.id
          );
          if (!existingRev) {
            await this.db.run(
              `INSERT INTO document_analysis_reviews
               (id, client_id, file_id, thread_id, status, analysis, category, ref_id, needs_review, exceptions, updated_at)
               VALUES (?, ?, ?, 'batch-ai', 'pending', ?, ?, ?, ?, ?, NOW())`,
              randomUUID(), clientId, f.id, analysis, cat, f.name.slice(0, 120), needsReview, JSON.stringify(exceptions)
            );
            progress.reviews_created = (progress.reviews_created || 0) + 1;
          }
          progress.files_processed = (progress.files_processed || 0) + 1;
        } catch (e) {
          progress.errors = [...(progress.errors || []).slice(-19), `${f.name}: ${e.message || String(e)}`];
        }
        completedSteps++;
        await this.#update(id, { completed_steps: completedSteps, progress });
      }

      if (await this.#isCancelled(id)) return;

      // Phase 4: Refresh PBC checklist & continuity cache
      await this.#update(id, { completed_steps: completedSteps, current_label: "正在核對 12+1 個月銀行連續性及審計清單…", progress });
      await yieldLoop();
      const pbc = await computePbcChecklist(this.ledger, { clientId, forceRescan: false });
      progress.pbc_readiness_pct = pbc.readiness_pct;
      completedSteps = totalSteps;

      await this.db.run(
        "UPDATE ai_batch_jobs SET status='completed', completed_steps=?, total_steps=?, current_label='全部處理完成', progress_json=?, finished_at=NOW() WHERE id=? AND status='running'",
        completedSteps, totalSteps, JSON.stringify(progress), id
      );
    } catch (e) {
      await this.db.run(
        "UPDATE ai_batch_jobs SET status='failed', error=?, current_label='處理失敗', progress_json=?, finished_at=NOW() WHERE id=?",
        String(e.message || e).slice(0, 500), JSON.stringify(progress), id
      );
    } finally {
      this.cancelledIds.delete(id);
    }
  }

  async #runBucketDocAnalysis(jobRow, clientId, bucketKey, progress) {
    const id = jobRow.id;
    const bMeta = BUCKET_META[bucketKey] || { label_tc: bucketKey, default_cat: "04_EXPENSE" };
    await this.db.run(
      "UPDATE ai_batch_jobs SET status='running', started_at=NOW(), current_label=? WHERE id=?",
      `正在讀取「${bMeta.label_tc}」檔案清單…`, id
    );
    try {
      const pbcInit = await computePbcChecklist(this.ledger, { clientId, forceRescan: false });
      const bucket = (pbcInit.buckets || []).find((b) => b.key === bucketKey);
      const allBucketFiles = bucket?.files || [];
      const inFyFiles = allBucketFiles.filter((f) => !f.out_of_fy);
      const skippedOutOfFy = allBucketFiles.length - inFyFiles.length;

      progress.files_total = inFyFiles.length;
      progress.files_processed = 0;
      progress.files_skipped_existing = 0;
      progress.reviews_created = 0;
      progress.skipped_out_of_fy_count = skippedOutOfFy;
      progress.recent_items = [];

      const totalSteps = Math.max(1, inFyFiles.length + 1);
      let completedSteps = 0;
      const pushRecent = (item) => {
        progress.recent_items = [item, ...(progress.recent_items || [])].slice(0, 8);
      };
      await this.#update(id, {
        total_steps: totalSteps,
        completed_steps: 0,
        current_label: inFyFiles.length
          ? `準備分析 ${inFyFiles.length} 份「${bMeta.label_tc}」文件（逐份即時寫入資料庫）…`
          : `「${bMeta.label_tc}」目前未有可分析的本年度文件`,
        progress,
      });

      // Stream-process files with concurrency = 2:
      // 1) Skip files already saved in document_analysis_reviews (instant checkpoint resume)
      // 2) Immediately commit each file to PostgreSQL as soon as that single file completes
      // 3) Isolate per-file errors so 1 bad/slow image never blocks the rest
      let nextIdx = 0;
      const CONCURRENCY = 2;
      const processOneFile = async (bf, fileNum) => {
        if (await this.#isCancelled(id)) return;
        try {
          const existingRev = await this.db.get(
            "SELECT id, status, category, analysis, tax_figures FROM document_analysis_reviews WHERE client_id=? AND file_id=? ORDER BY created_at DESC LIMIT 1",
            clientId, bf.file_id
          );
          const needsRevenueUpgrade = Boolean(
            existingRev &&
            existingRev.status !== "approved" &&
            bucketKey === "revenue" &&
            (
              String(existingRev.analysis || "").includes("Tesseract OCR") ||
              String(existingRev.tax_figures || "[]").trim() === "[]" ||
              existingRev.category !== "03_REVENUE"
            )
          );
          if (existingRev && !needsRevenueUpgrade) {
            progress.files_skipped_existing = (progress.files_skipped_existing || 0) + 1;
            progress.files_processed = (progress.files_processed || 0) + 1;
            pushRecent({ file_id: bf.file_id, name: bf.name, category: existingRev.category || bMeta.default_cat, status: "existing", at: new Date().toISOString() });
            completedSteps++;
            await this.#update(id, {
              completed_steps: completedSteps,
              current_label: `已完成 (${fileNum}/${inFyFiles.length})：${bf.name}（已存檔，略過重複）`,
              progress,
            });
            return;
          }

          await this.#update(id, {
            completed_steps: completedSteps,
            current_label: `正在即時識別並寫入 (${fileNum}/${inFyFiles.length})：${bf.name}`,
            progress,
          });
          await yieldLoop();

          const fileRow = await this.db.get("SELECT id, name, mime, size FROM client_files WHERE id=?", bf.file_id);
          if (!fileRow) {
            completedSteps++;
            await this.#update(id, { completed_steps: completedSteps, progress });
            return;
          }
          // Revenue bucket always uses Vision LLM (never Tesseract fallback)
          const extractOpts = bucketKey === "revenue" ? { forceVision: true, disableTesseract: true } : {};
          const ex = await this.extractFileText(fileRow, extractOpts);
          if (await this.#isCancelled(id)) return;
          const rawText = typeof ex === "string" ? ex : String(ex?.text || "");
          const engine = typeof ex === "object" && ex?.engine ? String(ex.engine) : "";
          const structured = typeof ex === "object" && ex?.structured ? ex.structured : null;
          // Respect the explicit bucket category so date-named invoices in Revenue aren't misclassified as 02_BANKING,
          // while allowing 05_PAYROLL (IR56B / MPF / Payroll) inside the expenses_payroll bucket.
          const det = classifyDocument({ filename: fileRow.name, text: rawText });
          const cat = (bucketKey === "expenses_payroll" && det?.category === "05_PAYROLL")
            ? "05_PAYROLL"
            : (bMeta.default_cat || det?.category || "04_EXPENSE");
          const { analysis, needsReview, exceptions, taxFigures, statMetaPatch } = extractQuickAuditSummary(fileRow.name, rawText, cat, bucketKey, structured);
          if (statMetaPatch && Object.keys(statMetaPatch).length) {
            await saveHkStatPackMeta(this.db, clientId, statMetaPatch).catch(() => {});
          }

          // Commit this single file immediately to PostgreSQL so it appears live in Doc Register
          let revId = existingRev?.id || randomUUID();
          if (existingRev) {
            await this.db.run(
              `UPDATE document_analysis_reviews
               SET analysis=?, category=?, needs_review=?, tax_figures=?, exceptions=?, updated_at=NOW()
               WHERE id=?`,
              analysis, cat, needsReview, JSON.stringify(taxFigures), JSON.stringify(exceptions), existingRev.id
            );
          } else {
            await this.db.run(
              `INSERT INTO document_analysis_reviews
               (id, client_id, file_id, thread_id, status, analysis, category, ref_id, needs_review, tax_figures, exceptions, updated_at)
               VALUES (?, ?, ?, 'batch-ai', 'pending', ?, ?, ?, ?, ?, ?, NOW())`,
              revId, clientId, fileRow.id, analysis, cat, fileRow.name.slice(0, 120), needsReview, JSON.stringify(taxFigures), JSON.stringify(exceptions)
            );
          }

          // Stream-create linked module record immediately (Draft Invoice for Revenue, Draft Bill / Payroll for Expenses, Statutory store for Statutory)
          let linkedNote = "";
          try {
            const linked = await this.#syncFileToAccountingModule({
              clientId,
              fileRow,
              bucketKey,
              cat,
              rawText,
              structured,
              taxFigures,
              revId,
              fyStart: pbcInit.fy_start,
              fyEnd: pbcInit.fy_end,
            });
            if (linked?.note) linkedNote = linked.note;
          } catch (syncErr) {
            console.warn(`[batchQueue] module sync skipped for ${fileRow.name}:`, syncErr?.message || syncErr);
          }

          progress.reviews_created = (progress.reviews_created || 0) + 1;
          progress.files_processed = (progress.files_processed || 0) + 1;
          const firstAmt = taxFigures[0]?.amount ? `${taxFigures[0].currency || "HKD"} ${taxFigures[0].amount}` : "";
          pushRecent({
            file_id: fileRow.id,
            review_id: revId,
            name: fileRow.name,
            category: cat,
            amount: linkedNote ? `${firstAmt ? `${firstAmt} · ` : ""}${linkedNote}` : firstAmt,
            engine,
            status: "saved",
            at: new Date().toISOString(),
          });
        } catch (e) {
          const errMsg = e.message || String(e);
          progress.errors = [...(progress.errors || []).slice(-19), `${bf.name}: ${errMsg}`];
          pushRecent({ file_id: bf.file_id, name: bf.name, status: "error", error: errMsg.slice(0, 80), at: new Date().toISOString() });
        }
        completedSteps++;
        await this.#update(id, {
          completed_steps: completedSteps,
          current_label: `已即時寫入資料庫 (${completedSteps}/${inFyFiles.length})：${bf.name}`,
          progress,
        });
      };

      const workers = Array.from({ length: Math.min(CONCURRENCY, Math.max(1, inFyFiles.length)) }, async () => {
        while (true) {
          if (await this.#isCancelled(id)) return;
          const idx = nextIdx++;
          if (idx >= inFyFiles.length) return;
          await processOneFile(inFyFiles[idx], idx + 1);
          await yieldLoop();
        }
      });
      await Promise.all(workers);

      if (await this.#isCancelled(id)) return;
      await this.#update(id, { completed_steps: completedSteps, current_label: `正在更新「${bMeta.label_tc}」審計清單…`, progress });
      await yieldLoop();
      const pbcFinal = await computePbcChecklist(this.ledger, { clientId, forceRescan: false });
      progress.pbc_readiness_pct = pbcFinal.readiness_pct;
      completedSteps = totalSteps;

      await this.db.run(
        "UPDATE ai_batch_jobs SET status='completed', completed_steps=?, total_steps=?, current_label=?, progress_json=?, finished_at=NOW() WHERE id=? AND status='running'",
        completedSteps, totalSteps, `${bMeta.label_tc} AI 分析完成（已處理 ${progress.files_processed} 份）`, JSON.stringify(progress), id
      );
    } catch (e) {
      await this.db.run(
        "UPDATE ai_batch_jobs SET status='failed', error=?, current_label='分析失敗', progress_json=?, finished_at=NOW() WHERE id=?",
        String(e.message || e).slice(0, 500), JSON.stringify(progress), id
      );
    } finally {
      this.cancelledIds.delete(id);
    }
  }

  async #syncFileToAccountingModule({ clientId, fileRow, bucketKey, cat, rawText, structured, taxFigures, revId, fyStart, fyEnd }) {
    const s = structured && typeof structured === "object" ? structured : {};

    // Step 5: Statutory Company Docs -> sync directly into Statutory Docs store (BR / CI / NAR1)
    if (bucketKey === "statutory" || cat === "01_STATUTORY") {
      const patch = parseStatutoryFromOcrTexts([{ id: fileRow.id, name: fileRow.name, text: rawText, structured: s }]);
      if (Object.keys(patch).length) {
        await saveStatutoryDocs(this.ledger, clientId, patch);
        return { note: "已同步至法定公司文件" };
      }
      return null;
    }

    // Step 3 (Payroll / IR56B) -> sync directly into Payroll & IR56B multi-year store
    if (cat === "05_PAYROLL" && /ir56|bir56/i.test(`${fileRow.name} ${rawText.slice(0, 400)}`)) {
      const parsed = parseEmployeesFromIr56bExtraction({ rawText, structured: s, fyStart, fyEnd });
      if (parsed.employees.length) {
        await savePayrollIr56b(this.ledger, clientId, {
          fy_end: fyEnd,
          employer_file_no: parsed.employerFileNo || undefined,
          source_file_id: fileRow.id,
          source_file_name: fileRow.name,
          employees: parsed.employees,
        });
        return { note: `已同步至薪酬及 IR56B (${parsed.employees.length}人)` };
      }
      return null;
    }

    // Step 2 (Revenue) -> Draft Sales Invoice; Step 3 (General Expense) -> Draft Purchase Bill
    const isRevenue = bucketKey === "revenue" || cat === "03_REVENUE";
    const isExpense = (bucketKey === "expenses_payroll" || cat === "04_EXPENSE") && cat !== "05_PAYROLL";
    if (!isRevenue && !isExpense) return null;

    const kind = isRevenue ? "invoice" : "bill";
    const existingLink = await this.db.get(
      "SELECT record_id FROM record_file_links WHERE client_id=? AND file_id=? AND record_kind=? LIMIT 1",
      clientId, fileRow.id, kind
    );
    if (existingLink) return { note: isRevenue ? `已關聯發票 #${existingLink.record_id}` : `已關聯賬單 #${existingLink.record_id}` };

    const primaryAmt = Number(s.total_amount || 0) || Number(taxFigures?.[0]?.amount || 0);
    if (!Number.isFinite(primaryAmt) || primaryAmt <= 0) return null;

    const rawDate = String(s.doc_date || taxFigures?.[0]?.period || "").slice(0, 10);
    const docDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : (fyEnd || new Date().toISOString().slice(0, 10));
    const contactName = String(s.counterparty || "").trim() || (isRevenue ? "Sales Customer (AI)" : "Supplier (AI)");
    const docNo = String(s.doc_no || "").trim();
    const memo = `AI: ${fileRow.name}${docNo ? ` (${docNo})` : ""}`;

    const accts = await this.db.all("SELECT code, name, type FROM accounts WHERE client_id=? ORDER BY code", clientId);
    const lineAcct = isRevenue
      ? (accts.find((a) => a.code === "4000")?.code || accts.find((a) => a.type === "income")?.code || "4000")
      : (accts.find((a) => a.code === "5300")?.code || accts.find((a) => a.type === "expense")?.code || "5300");

    const trade = new Trade(this.ledger);
    const draft = await trade.createDraft(clientId, kind, {
      contact: contactName.slice(0, 120),
      date: docDate,
      memo: memo.slice(0, 240),
      lines: [{
        account: lineAcct,
        description: `${s.doc_type ? `${s.doc_type} · ` : ""}${fileRow.name}`.slice(0, 200),
        amount: Math.round(primaryAmt * 100) / 100,
      }],
    });
    if (draft?.id) {
      await this.db.run(
        "INSERT INTO record_file_links(client_id, record_kind, record_id, file_id) VALUES(?,?,?,?) ON CONFLICT DO NOTHING",
        clientId, kind, draft.id, fileRow.id
      );
      await this.db.run(
        "UPDATE document_analysis_reviews SET record_kind=?, record_id=?, updated_at=NOW() WHERE id=?",
        kind, draft.id, revId
      );
      return { note: isRevenue ? `已建銷售發票草稿 ${draft.number}` : `已建採購賬單草稿 ${draft.number}` };
    }
    return null;
  }
}
