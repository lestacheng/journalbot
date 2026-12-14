// PostgreSQL-backed Background Batch Processing Queue (Concurrency = 1)
// Handles large multi-file bank statement parsing, auto-bookkeeping, and PBC verification
// sequentially in the background so the browser never blocks and server resources stay bounded.
import { randomUUID } from "node:crypto";
import { parseBankStatementText } from "./bank-pdf-parser.mjs";
import { previewBulkBankAutoPost, executeBulkBankAutoPost } from "./bank-autopost.mjs";
import { computePbcChecklist, isLikelyBankStatementFile } from "./pbc-checker.mjs";
import { BankRec } from "./bankrec.js";
import { BankRules } from "./bankrules.js";
import { getOpsSetting } from "./ops-scheduler.mjs";
import { DEFAULT_AUDIT_RULES } from "./doc-prompts.mjs";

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

  async enqueue({ clientId, kind = "audit_auto_process", bankAccount = "1010", sectionFilter = "current", actorName = "" }) {
    // If an active queued/running job already exists for this client, return it instead of stacking duplicates
    const existing = await this.db.get(
      "SELECT * FROM ai_batch_jobs WHERE client_id=? AND status IN ('queued','running') ORDER BY created_at DESC LIMIT 1",
      clientId
    );
    if (existing) {
      this.#kick();
      return { job: formatJobRow(existing), reused: true };
    }

    const id = randomUUID();
    const initProgress = {
      bank_account: bankAccount,
      section_filter: sectionFilter,
      bank_pdfs_total: 0,
      bank_pdfs_processed: 0,
      bank_lines_added: 0,
      bank_lines_skipped: 0,
      auto_posted_count: 0,
      flagged_count: 0,
      errors: [],
    };
    await this.db.run(
      `INSERT INTO ai_batch_jobs (id, client_id, kind, status, total_steps, completed_steps, current_label, progress_json, created_by)
       VALUES (?, ?, ?, 'queued', 3, 0, '排隊等待處理…', ?, ?)`,
      id, clientId, kind, JSON.stringify(initProgress), String(actorName || "").slice(0, 120)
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
    const bankAccount = String(progress.bank_account || "1010");
    const secFilter = String(progress.section_filter || "current").toLowerCase();

    await this.db.run("UPDATE ai_batch_jobs SET status='running', started_at=NOW(), current_label='正在準備檔案清單…' WHERE id=?", id);

    try {
      const [files, reviews] = await Promise.all([
        this.db.all("SELECT id, name, mime, size FROM client_files WHERE client_id=? ORDER BY created_at ASC", clientId),
        this.db.all("SELECT file_id, category FROM document_analysis_reviews WHERE client_id=?", clientId),
      ]);
      const revByFile = new Map(reviews.map((r) => [r.file_id, r]));
      const bankPdfs = files.filter((f) => isLikelyBankStatementFile(f, revByFile.get(f.id)));
      progress.bank_pdfs_total = bankPdfs.length;

      const bankrec = new BankRec(this.ledger);
      const rulesEngine = new BankRules(this.ledger, bankrec);
      const totalSteps = bankPdfs.length + 2; // N bank PDFs + 1 auto-post phase + 1 PBC refresh phase
      let completedSteps = 0;

      await this.#update(id, { total_steps: totalSteps, completed_steps: 0, current_label: `找到 ${bankPdfs.length} 份銀行月結單 PDF…`, progress });

      // Phase 1: Parse & import each bank PDF sequentially (1 at a time)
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
          const ex = this.extractFileText(f);
          const rawText = typeof ex === "string" ? ex : String(ex?.text || "");
          const parsed = parseBankStatementText(rawText, f.name);
          const secs = Array.isArray(parsed.sections) && parsed.sections.length ? parsed.sections : [{ name: "Main", lines: parsed.lines || [] }];
          let chosenLines = [];
          for (const sec of secs) {
            const sname = String(sec.name || "").toLowerCase();
            if (secFilter === "current" && !/current|cheque|checking|往來/.test(sname) && secs.length > 1) continue;
            if (secFilter === "savings" && !/saving|儲蓄/.test(sname) && secs.length > 1) continue;
            chosenLines = chosenLines.concat(sec.lines || []);
          }
          if (chosenLines.length) {
            const imp = await bankrec.addStatementLines(clientId, {
              bank_account: bankAccount,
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
          progress.bank_pdfs_processed = (progress.bank_pdfs_processed || 0) + 1;
        } catch (e) {
          progress.errors = [...(progress.errors || []).slice(-19), `${f.name}: ${e.message || String(e)}`];
        }
        completedSteps++;
        await this.#update(id, { completed_steps: completedSteps, progress });
      }

      if (await this.#isCancelled(id)) return;

      // Phase 2: Chunked Bulk Auto-Bookkeeping (chunks of 20 lines so DB stays responsive)
      await this.#update(id, { completed_steps: completedSteps, current_label: "正在套用銀行規則及預設規則自動入賬…", progress });
      await yieldLoop();
      const auditRules = await getOpsSetting(this.db, `audit_rules:${clientId}`, DEFAULT_AUDIT_RULES);
      const prev = await previewBulkBankAutoPost(this.ledger, bankrec, rulesEngine, {
        clientId,
        bankAccount,
        auditRules,
      });
      const proposals = prev.proposals || [];
      const CHUNK = 20;
      for (let i = 0; i < proposals.length; i += CHUNK) {
        if (await this.#isCancelled(id)) return;
        const slice = proposals.slice(i, i + CHUNK);
        await this.#update(id, {
          current_label: `正在自動入賬及對賬 (${Math.min(i + slice.length, proposals.length)}/${proposals.length} 筆)…`,
          progress,
        });
        const ex = await executeBulkBankAutoPost(this.ledger, bankrec, { clientId, bankAccount, items: slice });
        progress.auto_posted_count = (progress.auto_posted_count || 0) + Number(ex.posted_count || 0);
        progress.flagged_count = (progress.flagged_count || 0) + Number(ex.flagged_count || 0);
        await yieldLoop();
      }
      completedSteps++;
      await this.#update(id, { completed_steps: completedSteps, progress });

      if (await this.#isCancelled(id)) return;

      // Phase 3: Refresh PBC checklist & continuity cache
      await this.#update(id, { completed_steps: completedSteps, current_label: "正在核對 12+1 個月銀行連續性及審計清單…", progress });
      await yieldLoop();
      const pbc = await computePbcChecklist(this.ledger, { clientId, forceRescan: false, extractTextFn: this.extractFileText });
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
}
