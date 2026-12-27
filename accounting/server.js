// JournalBot accounting server: MCP endpoint for the bots (/books/mcp) and the Books web page (/books/).
import { createServer } from "node:http";
import { readFileSync, mkdirSync, writeFileSync, unlinkSync, mkdtempSync, readdirSync, lstatSync, rmSync } from "node:fs";
import { randomUUID, createHash } from "node:crypto";
import { join, dirname, extname, basename } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync, execFile } from "node:child_process";
import { promisify } from "node:util";
const execFileAsync = promisify(execFile);
import { fileURLToPath } from "node:url";
import { openDb } from "./db.js";
import { initCrmSchema } from "./crm-schema.mjs";
import { renderPublicLeadFormHtml } from "./crm-public-form.mjs";
import { Ledger } from "./ledger.js";
import { callTool, handleRpc } from "./tools.js";
import {
  getAllOpsConfig, updateBackupConfig, updateAutomationConfig, updateSmtpConfig,
  listBackups, listJobRuns, runBackupNow, runRestoreDrill, runScheduledAutomation, startOpsScheduler,
  getOpsSetting, saveOpsSetting,
} from "./ops-scheduler.mjs";
import {
  DOC_CATEGORIES, VALID_DOC_CATEGORIES, DEFAULT_DOC_PROMPTS, DEFAULT_DOC_PROMPTS_TC, DEFAULT_AUDIT_RULES, classifyDocument, extractXlsxText,
} from "./doc-prompts.mjs";
import { buildInvoicePdf, buildStatementPdf, buildFinancialReportPdf } from "./pdf-generator.mjs";
import { parseBankStatementText } from "./bank-pdf-parser.mjs";
import { computeHkStatPack, saveHkStatPackMeta, buildHkStatPackPdf } from "./hk-statpack.mjs";
import { buildPlaceholderMap, buildDefaultAuditReportDocx, injectDocxTemplate, SUPPORTED_PLACEHOLDERS } from "./docx-template.mjs";
import { computePbcChecklist, updatePbcItem, resolveFyRange, checkFileFyScope } from "./pbc-checker.mjs";
import { BankRec } from "./bankrec.js";
import { BankRules } from "./bankrules.js";
import { Trade } from "./trade.js";
import { previewBulkBankAutoPost, executeBulkBankAutoPost } from "./bank-autopost.mjs";
import { buildClientQueryList, buildQueryListXlsx } from "./client-queries.mjs";
import { BatchQueue, extractQuickAuditSummary } from "./batch-queue.mjs";
import { getPayrollIr56b, savePayrollIr56b, parseEmployeesFromIr56bExtraction, IR56B_VISION_PROMPT, parseIr56bPageOutputs } from "./payroll-ir56b.mjs";
import { getStatutoryDocs, saveStatutoryDocs, parseStatutoryFromOcrTexts } from "./statutory-docs.mjs";
import { buildDraftAuditReportPdf, resolveDraftReportModel } from "./audit-report-pdf.mjs";
import { getOcrSettings, saveOcrSettings, extractDocumentTextSmart, callConnectedTextLlm } from "./vision-ocr.mjs";
import { sendEmail, sendTestEmail } from "./mailer.mjs";

async function runTesseractOcrAsync(imgPath) {
  for (const lang of ["eng+chi_tra", "eng"]) {
    try {
      const { stdout } = await execFileAsync("tesseract", [imgPath, "stdout", "-l", lang, "--psm", "6"], { encoding: "utf8", timeout: 25000, maxBuffer: 5 * 1024 * 1024 });
      return String(stdout || "").trim();
    } catch {}
  }
  return "";
}

async function extractPdfTextWithOcrAsync(diskPath, maxOcrPages = 6) {
  let pages = 0, text = "", isScanned = true, ocrUsed = false;
  try {
    const { stdout } = await execFileAsync("pdftotext", ["-layout", diskPath, "-"], { encoding: "utf8", timeout: 15000, maxBuffer: 5 * 1024 * 1024 });
    const p = String(stdout || "").split("\f").map((x) => x.trim()).filter(Boolean);
    pages = p.length;
    text = p.map((x, i) => `--- Page ${i + 1} ---\n${x}`).join("\n\n").slice(0, 80000);
    isScanned = text.replace(/\s+/g, "").length < 30;
  } catch { isScanned = true; }
  if (isScanned) {
    const workDir = mkdtempSync(join(tmpdir(), "jb-pdf-ocr-"));
    try {
      await execFileAsync("pdftoppm", ["-png", "-r", "300", "-gray", "-f", "1", "-l", String(maxOcrPages), diskPath, join(workDir, "p")], { timeout: 30000 });
      const imgs = readdirSync(workDir).filter((n) => n.endsWith(".png")).sort();
      const ocrPages = [];
      for (let i = 0; i < imgs.length; i++) {
        const t = await runTesseractOcrAsync(join(workDir, imgs[i]));
        if (t) ocrPages.push(`--- Page ${i + 1} (OCR 300 DPI) ---\n${t}`);
      }
      if (ocrPages.length) {
        text = ocrPages.join("\n\n").slice(0, 80000);
        pages = Math.max(pages, imgs.length);
        ocrUsed = true;
      }
    } catch {} finally { rmSync(workDir, { recursive: true, force: true }); }
  }
  return { pages, text, isScanned, ocrUsed };
}

function runTesseractOcr(imgPath) {
  for (const lang of ["eng+chi_tra", "eng"]) {
    try {
      return execFileSync("tesseract", [imgPath, "stdout", "-l", lang, "--psm", "6"], { encoding: "utf8", timeout: 25000, maxBuffer: 5 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] }).trim();
    } catch {}
  }
  return "";
}

function extractPdfTextWithOcr(diskPath, maxOcrPages = 6) {
  let pages = 0, text = "", isScanned = true, ocrUsed = false;
  try {
    const raw = execFileSync("pdftotext", ["-layout", diskPath, "-"], { encoding: "utf8", timeout: 15000, maxBuffer: 5 * 1024 * 1024 });
    const p = raw.split("\f").map((x) => x.trim()).filter(Boolean);
    pages = p.length;
    text = p.map((x, i) => `--- Page ${i + 1} ---\n${x}`).join("\n\n").slice(0, 80000);
    isScanned = text.replace(/\s+/g, "").length < 30;
  } catch { isScanned = true; }
  if (isScanned) {
    const workDir = mkdtempSync(join(tmpdir(), "jb-pdf-ocr-"));
    try {
      execFileSync("pdftoppm", ["-png", "-r", "300", "-gray", "-f", "1", "-l", String(maxOcrPages), diskPath, join(workDir, "p")], { timeout: 45000, stdio: "pipe" });
      const imgs = readdirSync(workDir).filter((n) => n.endsWith(".png")).sort();
      const ocrPages = [];
      for (let i = 0; i < imgs.length; i++) {
        const out = runTesseractOcr(join(workDir, imgs[i]));
        if (out) ocrPages.push(`--- Page ${i + 1} (OCR 300 DPI) ---\n${out}`);
      }
      if (ocrPages.length) {
        pages = imgs.length;
        text = ocrPages.join("\n\n").slice(0, 80000);
        ocrUsed = true;
      }
    } catch {} finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  }
  return { pages, text, isScanned, ocrUsed };
}

const here = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.JOURNALBOT_ACCOUNTING_PORT || 8810);
const ledger = new Ledger(await openDb());
await initCrmSchema(ledger.db);
const fileDir = process.env.JOURNALBOT_FILES_DIR || "/data/journalbot/client-files";
mkdirSync(fileDir, { recursive: true });
startOpsScheduler(ledger);
const batchQueue = new BatchQueue({
  ledger,
  extractFileText: async (f, opts = {}) => {
    const diskPath = join(fileDir, f.id);
    return extractDocumentTextSmart(ledger.db, {
      diskPath,
      filename: f.name,
      mime: f.mime,
      maxPages: opts.maxPages || 6,
      forceVision: Boolean(opts.forceVision),
      disableTesseract: Boolean(opts.disableTesseract),
    });
  },
});
batchQueue.recoverInterruptedJobs().catch((e) => console.error("[batchQueue] recover failed:", e?.message || e));

async function ensureSubfolderChain(db, clientId, rootFolderId, rawSubpath) {
  const parts = String(rawSubpath || "")
    .replace(/\\/g, "/")
    .split("/")
    .map((s) => s.replace(/[\x00-\x1f]/g, "").trim())
    .filter((s) => s && s !== "." && s !== "..")
    .slice(0, 8);
  let currentId = rootFolderId || null;
  let currentName = "";
  for (const seg of parts) {
    const clean = seg.slice(0, 120);
    const existing = await db.get(
      `SELECT id, name FROM file_folders
       WHERE client_id IS NOT DISTINCT FROM ? AND parent_id IS NOT DISTINCT FROM ? AND name=? LIMIT 1`,
      clientId ?? null, currentId, clean
    );
    if (existing) {
      currentId = existing.id;
      currentName = existing.name;
    } else {
      const nid = randomUUID();
      await db.run(
        "INSERT INTO file_folders(id, name, parent_id, client_id) VALUES(?, ?, ?, ?)",
        nid, clean, currentId, clientId ?? null
      );
      currentId = nid;
      currentName = clean;
    }
  }
  return { id: currentId, name: currentName, subpath: parts.join("/") };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on("data", (c) => { size += c.length; if (size > 5e6) { req.destroy(); reject(new Error("Request too large")); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}
function readBodyBuf(req, maxBytes = 15 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on("data", (c) => { size += c.length; if (size > maxBytes) { req.destroy(); reject(new Error("File too large")); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}
function json(res, status, data) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(data));
}

// Read-only reports the Books page can fetch with GET.
const REPORTS = new Set([
  "list_advances", "list_overpayments", "trial_balance", "profit_and_loss", "balance_sheet", "general_ledger", "list_journal_entries", "get_journal_entry", "list_accounts", "list_clients",
  "list_contacts", "get_contact", "list_invoices", "get_invoice", "list_bills", "get_bill", "receivables_ageing", "payables_ageing",
  "list_bank_statement_lines", "bank_reconciliation", "list_bank_accounts",
  "get_homepage_widgets", "setup_guide_status", "get_org_settings", "global_search",
  "list_quotes", "list_purchase_orders", "list_products", "list_credit_notes", "list_archived_contacts", "list_contact_groups",
  "list_projects", "get_project", "list_time_entries", "staff_time_overview", "list_staff_cost_rates", "list_expenses", "list_bank_rules", "list_fixed_assets",
  "list_tax_rates", "get_tax_settings", "sales_tax_report", "sales_tax_summary", "sales_tax_audit", "list_tax_returns", "get_tax_return", "list_repeating", "list_currencies", "get_fx_rate", "list_tracking_categories",
  "journal_report", "cash_summary", "business_snapshot", "short_term_cash_flow", "cash_flow_statement", "list_budgets", "list_saved_reports", "get_lock_date", "preview_bank_rules", "list_audit_notes", "list_asset_types", "preview_depreciation",
  "get_pbc_checklist", "get_client_queries", "get_audit_pack_summary",
  "crm_overview", "crm_list_leads", "crm_get_lead", "crm_list_pipelines", "crm_list_deals", "crm_get_deal", "crm_list_activities", "crm_get_timeline", "crm_list_saved_views", "crm_list_custom_fields", "crm_get_reminders", "crm_list_permissions", "crm_list_lead_forms", "crm_get_settings",
]);

// Writes restricted to admin users when called through the authenticated web gateway.
const ADMIN_ONLY_WRITES = new Set([
  "delete_client", "update_org_settings", "update_tax_settings",
  "publish_tax_return", "rollback_depreciation", "delete_tax_rate",
  "close_financial_year", "post_opening_balances",
]);

// MCP may read and prepare drafts by default. New write tools are denied unless explicitly allowed.
const MCP_DRAFT_WRITES = new Set([
  "draft_journal_entry", "update_draft_entry", "draft_invoice", "update_draft_invoice",
  "draft_bill", "update_draft_bill", "draft_quote", "draft_purchase_order", "draft_credit_note",
  "run_bank_autopost",
]);

function allowedClientsFromReq(req) {
  if (String(req.headers["x-journalbot-user-role"] || "") === "admin") return null;
  const raw = String(req.headers["x-journalbot-allowed-clients"] || "").trim();
  if (!raw) return null;
  const ids = raw.split(",").map(Number).filter((n) => Number.isSafeInteger(n) && n > 0);
  return ids.length ? new Set(ids) : null;
}

async function assertClientAllowed(req, clientRef) {
  const allowed = allowedClientsFromReq(req);
  if (!allowed) return;
  const c = await ledger.getClient(clientRef);
  if (!allowed.has(c.id)) {
    const err = new Error("Access to this client is not permitted for your account");
    err.status = 403;
    throw err;
  }
}

async function assertFileAllowed(req, file) {
  const allowed = allowedClientsFromReq(req);
  if (!allowed) return;
  if (!file || file.client_id == null || !allowed.has(Number(file.client_id))) {
    const err = new Error('Access to this file is not permitted for your account');
    err.status = 403;
    throw err;
  }
}
function assertGlobalFoldersAllowed(req) {
  if (allowedClientsFromReq(req)) {
    const err = new Error('Folder management is unavailable for restricted accounts');
    err.status = 403;
    throw err;
  }
}

function actorFromReq(req, source = "web") {
  const actorId = String(req.headers["x-journalbot-user-id"] || "").slice(0, 32) || null;
  let actorName = null;
  try { actorName = decodeURIComponent(String(req.headers["x-journalbot-username"] || "")).slice(0, 150) || null; } catch {}
  const actorRole = String(req.headers["x-journalbot-user-role"] || "").slice(0, 32) || null;
  return { actorId, actorName, actorRole, source };
}

async function logActionAudit(clientId, action, actor, summary = "") {
  try {
    await ledger.db.run(
      "INSERT INTO action_audit_log (client_id, action, actor_id, actor_name, actor_role, source, summary) VALUES (?,?,?,?,?,?,?)",
      clientId ?? null, String(action), actor.actorId, actor.actorName, actor.actorRole, actor.source, String(summary || "").slice(0, 500),
    );
  } catch {}
}

// Writes the signed-in Books page can POST. Same tools the bots use (balance checks stay in tools/ledger).
const WRITES = new Set([
  "create_client", "rename_client", "delete_client", "allocate_overpayment", "remove_overpayment_allocation", "record_advance", "allocate_advance", "remove_advance_allocation", "reverse_advance",
  "add_account",
  "draft_journal_entry", "update_draft_entry", "post_journal_entry", "discard_draft_entry", "reverse_journal_entry", "close_financial_year", "post_opening_balances",
  "add_contact", "update_contact", "merge_contacts", "add_contacts_to_group", "delete_contact",
  "draft_invoice", "update_draft_invoice", "issue_invoice", "record_invoice_payment", "reverse_invoice_payment", "void_invoice",
  "draft_bill", "update_draft_bill", "issue_bill", "record_bill_payment", "reverse_bill_payment", "void_bill",
  "add_bank_statement_lines", "match_bank_statement_line", "unmatch_bank_statement_line", "auto_match_bank_statement",
  "set_homepage_widgets", "update_org_settings",
  "draft_quote", "update_quote_status", "draft_purchase_order", "update_purchase_order_status",
  "draft_credit_note", "issue_credit_note", "void_credit_note", "allocate_credit_note", "remove_credit_allocation", "archive_contact", "add_contact_group",
  "add_product", "add_project", "update_project", "update_project_status", "duplicate_project", "delete_project", "add_time_entry", "update_time_entry", "delete_time_entry", "mark_time_invoiced", "add_project_task", "update_project_task", "delete_project_task", "add_project_expense", "update_project_expense", "delete_project_expense", "assign_project_staff", "update_staff_cost_rate", "invoice_project", "quote_project", "add_expense", "update_expense_status",
  "add_bank_rule", "delete_bank_rule", "add_fixed_asset", "add_tax_rate", "update_tax_rate", "delete_tax_rate", "update_tax_settings", "save_tax_return_draft", "publish_tax_return", "profits_tax_provision", "add_repeating", "delete_repeating",
  "add_currency", "set_fx_rate", "revalue_foreign_currency", "add_tracking_category", "spend_money", "receive_money", "money_transfer",
  "upsert_budget", "delete_budget", "save_saved_report", "delete_saved_report", "generate_repeating", "dispose_fixed_asset", "rollback_depreciation", "run_depreciation", "register_fixed_asset", "add_asset_type", "process_due_reversals", "add_audit_note", "restore_account", "archive_account", "update_account", "activate_bank_rule", "deactivate_bank_rule", "update_bank_rule", "apply_bank_rules", "preview_bank_rules", "set_bank_line_note", "transfer_bank_funds", "reconcile_create_transaction", "reconcile_find_and_match",

  "crm_save_lead", "crm_delete_lead", "crm_convert_lead", "crm_save_deal", "crm_move_deal_stage", "crm_delete_deal", "crm_deal_create_quote", "crm_save_activity", "crm_toggle_activity_done", "crm_delete_activity", "crm_update_contact_crm", "crm_save_view", "crm_delete_view", "crm_save_pipeline", "crm_delete_pipeline", "crm_save_stage", "crm_delete_stage", "crm_reorder_stages", "crm_save_custom_field", "crm_delete_custom_field", "crm_import_leads", "crm_import_companies", "crm_import_deals", "crm_save_user_permission", "crm_save_lead_form", "crm_delete_lead_form", "crm_save_settings", "crm_capture_whatsapp_lead",
]);

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  let path = url.pathname.replace(/^\/books(?=\/|$)/, "") || "/";
  try {
    if (path === "/health") return json(res, 200, { ok: true, service: "journalbot-accounting" });

    // --- Public CRM Web Lead Capture Forms (no login; honeypot + IP rate limit) ---
    const publicFormMatch = path.match(/^\/crm-form\/([a-z0-9-]+)$/i);
    if (publicFormMatch && req.method === "GET") {
      const form = await callTool(ledger, "crm_get_public_lead_form", { slug: publicFormMatch[1] }).catch(() => null);
      if (!form) {
        res.writeHead(404, { "content-type": "text/html; charset=utf-8" });
        return res.end("<!doctype html><html><body style='font-family:sans-serif;padding:40px;text-align:center'><h2>Form not found or inactive</h2></body></html>");
      }
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      return res.end(renderPublicLeadFormHtml(form));
    }
    const publicSubmitMatch = path.match(/^\/api\/public\/crm-form\/([a-z0-9-]+)$/i);
    if (publicSubmitMatch && req.method === "POST") {
      const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim();
      const now = Date.now();
      const bucket = (globalThis.__crmFormRateLimit ||= new Map());
      const hits = (bucket.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
      if (hits.length >= 15) return json(res, 429, { error: "Too many submissions. Please try again later." });
      hits.push(now);
      bucket.set(ip, hits);
      const body = JSON.parse((await readBody(req)) || "{}");
      const out = await callTool(ledger, "crm_submit_public_lead_form", { slug: publicSubmitMatch[1], body });
      return json(res, 200, out);
    }


    // --- Operations: Backups, Restore Drill, Scheduled Automation & SMTP (Admin-only) ---
    if (path.startsWith("/ops/")) {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole !== "admin") return json(res, 403, { error: "Admin access required" });
      if (path === "/ops/config" && req.method === "GET") {
        const config = await getAllOpsConfig(ledger.db);
        const backups = listBackups(config.backup.backup_dir);
        const runs = await listJobRuns(ledger.db, 50);
        return json(res, 200, { config, backups, runs });
      }
      if (path === "/ops/config" && req.method === "POST") {
        const body = JSON.parse(await readBody(req) || "{}");
        let saved;
        if (body.section === "backup") saved = await updateBackupConfig(ledger.db, body.values || body);
        else if (body.section === "automation") saved = await updateAutomationConfig(ledger.db, body.values || body);
        else if (body.section === "smtp") saved = await updateSmtpConfig(ledger.db, body.values || body);
        else return json(res, 400, { error: "Unknown ops settings section" });
        await logActionAudit(null, `ops_update_${body.section}`, actor, `Updated ${body.section} settings`);
        return json(res, 200, { ok: true, section: body.section, config: saved });
      }
      if (path === "/ops/backup-now" && req.method === "POST") {
        const out = await runBackupNow(ledger.db);
        await logActionAudit(null, "ops_backup_now", actor, out.summary || "Manual backup completed");
        return json(res, 200, out);
      }
      if (path === "/ops/restore-drill" && req.method === "POST") {
        const body = JSON.parse(await readBody(req) || "{}");
        const out = await runRestoreDrill(ledger.db, body.name);
        await logActionAudit(null, "ops_restore_drill", actor, out.summary || "Restore drill passed");
        return json(res, 200, out);
      }
      if (path === "/ops/run-automation" && req.method === "POST") {
        const body = JSON.parse(await readBody(req) || "{}");
        const out = await runScheduledAutomation(ledger, {
          ...(body.as_of ? { asOf: body.as_of } : {}),
          repeating: body.repeating !== false,
          autoReverse: body.autoReverse !== false,
        });
        await logActionAudit(null, "ops_run_automation", actor, out.summary || "Automation run completed");
        return json(res, 200, out);
      }
      if (path === "/ops/smtp-test" && req.method === "POST") {
        const body = JSON.parse(await readBody(req) || "{}");
        const out = await sendTestEmail(ledger.db, body.to);
        await logActionAudit(null, "ops_smtp_test", actor, `Sent test email to ${body.to}`);
        return json(res, 200, out);
      }
      return json(res, 404, { error: "Not found" });
    }

    // --- Client-Ready PDF Generation & Email Delivery ---
    if (path === "/pdf/invoice" && req.method === "GET") {
      const clientParam = url.searchParams.get("client");
      const number = String(url.searchParams.get("number") || "").trim();
      await assertClientAllowed(req, clientParam);
      const client = await ledger.getClient(clientParam);
      const [org, invoice] = await Promise.all([
        callTool(ledger, "get_org_settings", { client: client.id }).catch(() => ({})),
        callTool(ledger, "get_invoice", { client: client.id, number }),
      ]);
      const buf = await buildInvoicePdf({ org, client, invoice });
      const safeName = `Invoice-${number.replace(/[^a-zA-Z0-9._-]/g, "_")}.pdf`;
      res.writeHead(200, { "content-type": "application/pdf", "content-disposition": `inline; filename="${safeName}"`, "cache-control": "no-store" });
      return res.end(buf);
    }

    if (path === "/pdf/statement" && req.method === "GET") {
      const clientParam = url.searchParams.get("client");
      const customer = String(url.searchParams.get("customer") || "").trim();
      const asOf = String(url.searchParams.get("as_of") || new Date().toISOString().slice(0, 10));
      await assertClientAllowed(req, clientParam);
      const client = await ledger.getClient(clientParam);
      const [org, ageing] = await Promise.all([
        callTool(ledger, "get_org_settings", { client: client.id }).catch(() => ({})),
        callTool(ledger, "receivables_ageing", { client: client.id, as_of: asOf }),
      ]);
      const groups = (ageing.customers || []).filter(g => !customer || String(g.customer).toLowerCase() === customer.toLowerCase());
      const items = groups.flatMap(g => g.documents.map(d => ({ ...d, paid: d.outstanding > 0 ? Math.round((Number(d.total) - Number(d.outstanding)) * 100) / 100 : 0 })));
      const totalOutstanding = Math.round(groups.reduce((sum, g) => sum + Number(g.total || 0), 0) * 100) / 100;
      const buf = await buildStatementPdf({ org, client, customer: customer || "All Customers", asOf, items, totalOutstanding });
      const safeName = `Statement-${(customer || "all").replace(/[^a-zA-Z0-9._-]/g, "_")}.pdf`;
      res.writeHead(200, { "content-type": "application/pdf", "content-disposition": `inline; filename="${safeName}"`, "cache-control": "no-store" });
      return res.end(buf);
    }

    if (path === "/pdf/report" && req.method === "GET") {
      const clientParam = url.searchParams.get("client");
      const type = String(url.searchParams.get("type") || "pl");
      const from = url.searchParams.get("from") || undefined;
      const to = url.searchParams.get("to") || new Date().toISOString().slice(0, 10);
      await assertClientAllowed(req, clientParam);
      const client = await ledger.getClient(clientParam);
      const org = await callTool(ledger, "get_org_settings", { client: client.id }).catch(() => ({}));
      let buf, filename;
      if (type === "bs") {
        const bs = await callTool(ledger, "balance_sheet", { client: client.id, as_of: to });
        const sections = [
          { title: "Assets", rows: bs.assets || [], totalLabel: "Total Assets", totalValue: bs.total_assets ?? 0 },
          { title: "Liabilities", rows: bs.liabilities || [], totalLabel: "Total Liabilities", totalValue: bs.total_liabilities ?? 0 },
          { title: "Equity", rows: bs.equity || [], totalLabel: "Total Equity", totalValue: bs.total_equity ?? 0 },
        ];
        buf = await buildFinancialReportPdf({
          org, client,
          title: "BALANCE SHEET",
          subtitle: `As of ${to}`,
          sections,
          summaryRows: [
            { label: "Total Liabilities & Equity", value: bs.total_liabilities_and_equity ?? 0 },
          ],
        });
        filename = `Balance-Sheet-${to}.pdf`;
      } else {
        const pl = await callTool(ledger, "profit_and_loss", { client: client.id, from, to });
        const sections = [
          { title: "Income", rows: pl.income || [], totalLabel: "Total Income", totalValue: pl.total_income ?? 0 },
          { title: "Expenses", rows: [...(pl.cost_of_sales || []), ...(pl.expenses || [])], totalLabel: "Total Expenses", totalValue: (pl.total_cost_of_sales || 0) + (pl.total_expenses || 0) },
        ];
        buf = await buildFinancialReportPdf({
          org, client,
          title: "PROFIT & LOSS",
          subtitle: `${from || "Start"} to ${to}`,
          sections,
          summaryRows: [{ label: "Net Profit / (Loss)", value: pl.net_profit ?? 0 }],
        });
        filename = `Profit-and-Loss-${to}.pdf`;
      }
      res.writeHead(200, { "content-type": "application/pdf", "content-disposition": `inline; filename="${filename}"`, "cache-control": "no-store" });
      return res.end(buf);
    }

    if (path === "/email/invoice" && req.method === "POST") {
      const body = JSON.parse(await readBody(req) || "{}");
      await assertClientAllowed(req, body.client);
      const client = await ledger.getClient(body.client);
      const number = String(body.number || "").trim();
      const [org, invoice] = await Promise.all([
        callTool(ledger, "get_org_settings", { client: client.id }).catch(() => ({})),
        callTool(ledger, "get_invoice", { client: client.id, number }),
      ]);
      const buf = await buildInvoicePdf({ org, client, invoice });
      const safeName = `Invoice-${number.replace(/[^a-zA-Z0-9._-]/g, "_")}.pdf`;
      const companyName = org?.legal_name || org?.trading_name || client.name;
      const subject = body.subject || `Invoice ${number} from ${companyName}`;
      const text = body.message || `Dear ${invoice.contact || "Customer"},\n\nPlease find attached Invoice ${number} (${invoice.currency || client.currency} ${Number(invoice.total || 0).toFixed(2)}).\n\nRegards,\n${companyName}`;
      const out = await sendEmail(ledger.db, {
        to: body.to,
        subject,
        text,
        attachments: [{ filename: safeName, content: buf, contentType: "application/pdf" }],
      });
      await logActionAudit(client.id, "email_invoice", actorFromReq(req, "web"), `Emailed ${number} to ${body.to}`);
      return json(res, 200, out);
    }

    if (path === "/audit-log" && req.method === "GET") {
      const clientParam = url.searchParams.get("client");
      const limit = Math.min(500, Math.max(1, Number(url.searchParams.get("limit") || 100)));
      const allowed = allowedClientsFromReq(req);
      if (clientParam) {
        await assertClientAllowed(req, clientParam);
        const client = await ledger.getClient(clientParam);
        return json(res, 200, await ledger.db.all("SELECT id, client_id, action, actor_id, actor_name, actor_role, source, summary, created_at FROM action_audit_log WHERE client_id=? ORDER BY id DESC LIMIT ?", client.id, limit));
      }
      if (allowed) return json(res, 403, { error: "Specify an authorized client to view audit logs" });
      return json(res, 200, await ledger.db.all("SELECT id, client_id, action, actor_id, actor_name, actor_role, source, summary, created_at FROM action_audit_log ORDER BY id DESC LIMIT ?", limit));
    }

    if (path === "/document-history" && req.method === "GET") {
      await assertClientAllowed(req, url.searchParams.get("client"));
      const client = await ledger.getClient(url.searchParams.get("client"));
      const kind = url.searchParams.get("kind");
      if (!["invoice", "bill"].includes(kind)) return json(res, 400, { error: "Invalid document type" });
      const number = String(url.searchParams.get("number") || "");
      return json(res, 200, await ledger.db.all("SELECT id, action, actor_name, created_at, before_json, after_json FROM document_change_history WHERE client_id=? AND kind=? AND number=? ORDER BY id DESC", client.id, kind, number));
    }

    if (path === "/document-analysis" && req.method === "GET") {
      const client = await ledger.getClient(url.searchParams.get("client"));
      await assertClientAllowed(req, client.id);
      const rows = await ledger.db.all("SELECT a.*, f.name AS file_name FROM document_analysis_reviews a JOIN client_files f ON f.id=a.file_id WHERE a.client_id=? ORDER BY a.created_at DESC", client.id);
      return json(res, 200, rows);
    }
    if (path === "/document-analysis" && req.method === "POST") {
      const data = JSON.parse(await readBody(req));
      const client = await ledger.getClient(data.client);
      await assertClientAllowed(req, client.id);
      const file = await ledger.db.get("SELECT id FROM client_files WHERE id=? AND client_id=?", String(data.file_id || ""), client.id);
      if (!file) return json(res, 400, { error: "The source file must belong to the selected client." });
      const threadId = String(data.thread_id || "");
      if (!/^[A-Za-z0-9_-]{1,160}$/.test(threadId)) return json(res, 400, { error: "Invalid conversation" });
      const id = randomUUID();
      await ledger.db.run("INSERT INTO document_analysis_reviews(id,client_id,file_id,thread_id) VALUES(?,?,?,?)", id, client.id, file.id, threadId);
      return json(res, 201, { id });
    }
    const analysisMatch = path.match(/^\/document-analysis\/([a-f0-9-]{36})$/);
    if (analysisMatch && req.method === "PATCH") {
      const data = JSON.parse(await readBody(req));
      const item = await ledger.db.get("SELECT * FROM document_analysis_reviews WHERE id=?", analysisMatch[1]);
      if (!item) return json(res, 404, { error: "Analysis not found" });
      await assertClientAllowed(req, item.client_id);
      if (item.status === 'approved') return json(res, 409, { error: "Approved analysis cannot be changed" });
      const analysis = String(data.analysis || "").trim();
      if (!analysis || analysis.length > 100000) return json(res, 400, { error: "Enter the reviewed analysis (up to 100,000 characters)" });
      const cleanRows = (input, keys) => {
        if (!Array.isArray(input) || input.length > 100) throw Object.assign(new Error('Enter up to 100 entries in each section'), { status: 400 });
        return input.map(row => {
          if (!row || typeof row !== 'object' || Array.isArray(row)) throw Object.assign(new Error('Invalid structured entry'), { status: 400 });
          const result = {};
          for (const key of keys) {
            if (row[key] != null && typeof row[key] !== 'string') throw Object.assign(new Error('Structured fields must be text'), { status: 400 });
            result[key] = String(row[key] || '').trim();
            if (result[key].length > 2000) throw Object.assign(new Error('A structured field is too long'), { status: 400 });
          }
          return result;
        }).filter(row => Object.values(row).some(Boolean));
      };
      const figures = cleanRows(data.tax_figures ?? JSON.parse(item.tax_figures || '[]'), ['label','amount','currency','period','source']);
      const exceptions = cleanRows(data.exceptions ?? JSON.parse(item.exceptions || '[]'), ['description','source','resolution']);
      const taxFigures = JSON.stringify(figures), exceptionData = JSON.stringify(exceptions);
      const category = String(data.category ?? item.category ?? '').trim();
      if (!VALID_DOC_CATEGORIES.has(category)) return json(res, 400, { error: "Invalid document category" });
      const refId = String(data.ref_id ?? item.ref_id ?? '').trim().slice(0, 120);
      const needsReview = data.needs_review !== undefined ? (data.needs_review ? 1 : 0) : Number(item.needs_review || 0);
      const suggestedObj = data.suggested_record !== undefined
        ? (typeof data.suggested_record === 'string' ? JSON.parse(data.suggested_record || '{}') : (data.suggested_record || {}))
        : JSON.parse(item.suggested_record || '{}');
      const suggestedJson = JSON.stringify(suggestedObj && typeof suggestedObj === 'object' ? suggestedObj : {});
      const actor = actorFromReq(req);
      if (data.approve && data.create_record) {
        const draft = data.draft || {};
        const kind = String(draft.kind || data.kind || 'journal');
        if (!['journal', 'bill', 'invoice', 'asset'].includes(kind)) {
          return json(res, 400, { error: "Draft creation supports journal, bill, invoice, or asset" });
        }
        const docDate = String(draft.date || new Date().toISOString().slice(0, 10)).trim();
        const refTag = refId ? `[${refId}] ` : '';
        const memo = (refTag + String(draft.memo || `From ${item.file_id}`)).trim().slice(0, 500);
        const reference = String(draft.reference || refId || '').trim().slice(0, 120);
        let createdRecord = null;
        await ledger.transaction(async () => {
          let recordId = null;
          let recordRef = '';
          if (kind === 'journal') {
            const lines = (Array.isArray(draft.lines) ? draft.lines : [])
              .map(l => ({
                account: String(l.account || '').trim(),
                description: String(l.description || memo).trim(),
                debit: Number(l.debit || 0) || undefined,
                credit: Number(l.credit || 0) || undefined,
              }))
              .filter(l => l.account && (l.debit > 0 || l.credit > 0));
            if (lines.length < 2) throw Object.assign(new Error("Enter at least 2 journal lines with accounts and amounts"), { status: 400 });
            const je = await callTool(ledger, "draft_journal_entry", { client: item.client_id, date: docDate, memo, reference, lines });
            const row = await ledger.db.get("SELECT id FROM journal_entries WHERE client_id=? AND entry_no=?", item.client_id, je.entry_no);
            recordId = row.id;
            recordRef = String(je.entry_no);
          } else if (kind === 'bill' || kind === 'invoice') {
            const contactName = String(draft.contact || '').trim();
            if (!contactName) throw Object.assign(new Error(`Enter a ${kind === 'bill' ? 'supplier' : 'customer'} name`), { status: 400 });
            const existingContact = await ledger.db.get("SELECT id FROM contacts WHERE client_id=? AND lower(name)=lower(?)", item.client_id, contactName);
            if (!existingContact) {
              await callTool(ledger, "add_contact", { client: item.client_id, name: contactName, type: kind === 'bill' ? 'supplier' : 'customer' });
            }
            const lines = (Array.isArray(draft.lines) ? draft.lines : [])
              .map(l => ({
                account: String(l.account || (kind === 'bill' ? '5300' : '4000')).trim(),
                description: String(l.description || memo).trim(),
                amount: Number(l.amount || l.debit || l.credit || 0),
              }))
              .filter(l => l.account && l.amount > 0);
            if (!lines.length) throw Object.assign(new Error("Enter at least 1 line item with an amount > 0"), { status: 400 });
            const tool = kind === 'bill' ? 'draft_bill' : 'draft_invoice';
            const docPayload = {
              client: item.client_id,
              ...(kind === 'bill' ? { supplier: contactName } : { customer: contactName }),
              date: docDate,
              due_date: draft.due_date || undefined,
              currency: draft.currency || undefined,
              memo,
              lines,
            };
            const doc = await callTool(ledger, tool, docPayload);
            const row = await ledger.db.get("SELECT id FROM documents WHERE client_id=? AND kind=? AND number=?", item.client_id, kind, doc.number);
            recordId = row.id;
            recordRef = doc.number;
          } else if (kind === 'asset') {
            const assetName = String(draft.asset_name || draft.memo || '').trim();
            const price = Number(draft.purchase_price || 0);
            if (!assetName || price <= 0) throw Object.assign(new Error("Asset name and purchase price > 0 are required"), { status: 400 });
            const asset = await callTool(ledger, "add_fixed_asset", {
              client: item.client_id,
              name: assetName,
              code: draft.asset_code || refId || undefined,
              purchase_date: docDate,
              purchase_price: price,
              useful_life_months: Number(draft.useful_life_months || 36),
            });
            recordId = asset.id;
            recordRef = String(asset.id);
          }
          const updated = await ledger.db.run(
            "UPDATE document_analysis_reviews SET analysis=?,tax_figures=?,exceptions=?,category=?,ref_id=?,needs_review=?,suggested_record=?,status='approved',reviewed_by=?,record_kind=?,record_id=?,updated_at=NOW() WHERE id=? AND status<>'approved'",
            analysis, taxFigures, exceptionData, category, refId, needsReview, suggestedJson, actor.actorName, kind, recordId, item.id
          );
          if (!updated.changes) throw new Error('Analysis was already approved');
          await ledger.db.run("INSERT INTO record_file_links(client_id,record_kind,record_id,file_id) VALUES(?,?,?,?) ON CONFLICT DO NOTHING", item.client_id, kind, recordId, item.file_id);
          createdRecord = { kind, ref: recordRef, id: recordId };
        });
        await logActionAudit(item.client_id, "approve_and_create_record", actor, `Approved analysis ${item.id} and created draft ${createdRecord.kind} ${createdRecord.ref}`);
        return json(res, 200, { ok: true, created: createdRecord });
      } else if (data.approve && data.approve_only) {
        const updated = await ledger.db.run(
          "UPDATE document_analysis_reviews SET analysis=?,tax_figures=?,exceptions=?,category=?,ref_id=?,needs_review=?,suggested_record=?,status='approved',reviewed_by=?,updated_at=NOW() WHERE id=? AND status<>'approved'",
          analysis, taxFigures, exceptionData, category, refId, needsReview, suggestedJson, actor.actorName, item.id
        );
        if (!updated.changes) return json(res, 409, { error: "Analysis was already approved" });
        await logActionAudit(item.client_id, "approve_document_review", actor, `Approved & archived analysis ${item.id} (${category || "unclassified"}, no accounting entry required)`);
        return json(res, 200, { ok: true, approved_only: true });
      } else if (data.approve) {
        const kind = String(data.kind || ""), ref = String(data.record || "").trim();
        let record;
        if (["invoice", "bill"].includes(kind)) record = await ledger.db.get("SELECT id FROM documents WHERE client_id=? AND kind=? AND number=?", item.client_id, kind, ref);
        else if (kind === "credit_note") record = await ledger.db.get("SELECT id FROM credit_notes WHERE client_id=? AND number=?", item.client_id, ref);
        else if (kind === "journal" && /^\d+$/.test(ref)) record = await ledger.db.get("SELECT id FROM journal_entries WHERE client_id=? AND entry_no=?", item.client_id, Number(ref));
        else if (kind === "bank_line" && /^\d+$/.test(ref)) record = await ledger.db.get("SELECT id FROM bank_statement_lines WHERE client_id=? AND id=?", item.client_id, Number(ref));
        else if (kind === "asset" && /^\d+$/.test(ref)) record = await ledger.db.get("SELECT id FROM fixed_assets WHERE client_id=? AND id=?", item.client_id, Number(ref));
        if (!record) return json(res, 400, { error: "Accounting record not found for this client" });
        await ledger.transaction(async () => {
          const updated = await ledger.db.run(
            "UPDATE document_analysis_reviews SET analysis=?,tax_figures=?,exceptions=?,category=?,ref_id=?,needs_review=?,suggested_record=?,status='approved',reviewed_by=?,record_kind=?,record_id=?,updated_at=NOW() WHERE id=? AND status<>'approved'",
            analysis, taxFigures, exceptionData, category, refId, needsReview, suggestedJson, actor.actorName, kind, record.id, item.id
          );
          if (!updated.changes) throw new Error('Analysis was already approved');
          await ledger.db.run("INSERT INTO record_file_links(client_id,record_kind,record_id,file_id) VALUES(?,?,?,?) ON CONFLICT DO NOTHING", item.client_id, kind, record.id, item.file_id);
        });
        await logActionAudit(item.client_id, "approve_document_analysis", actor, `Approved analysis ${item.id} linked to ${kind} ${ref}`);
      } else {
        await ledger.db.run(
          "UPDATE document_analysis_reviews SET analysis=?,tax_figures=?,exceptions=?,category=?,ref_id=?,needs_review=?,suggested_record=?,status='reviewed',reviewed_by=?,updated_at=NOW() WHERE id=? AND status<>'approved'",
          analysis, taxFigures, exceptionData, category, refId, needsReview, suggestedJson, actor.actorName, item.id
        );
      }
      return json(res, 200, { ok: true });
    }
    if (path === "/record-files" && ["GET", "POST", "DELETE"].includes(req.method)) {
      const data = req.method === "GET" ? Object.fromEntries(url.searchParams) : JSON.parse(await readBody(req));
      await assertClientAllowed(req, data.client);
      const client = await ledger.getClient(data.client);
      const kind = String(data.kind || "");
      let record;
      if (kind === "invoice" || kind === "bill") record = await ledger.db.get("SELECT id FROM documents WHERE client_id=? AND kind=? AND number=?", client.id, kind, String(data.record || ""));
      else if (kind === "bank_line" && /^\d+$/.test(String(data.record || ""))) record = await ledger.db.get("SELECT id FROM bank_statement_lines WHERE client_id=? AND id=?", client.id, Number(data.record));
      else if (kind === "journal" && /^\d+$/.test(String(data.record || ""))) record = await ledger.db.get("SELECT id FROM journal_entries WHERE client_id=? AND entry_no=?", client.id, Number(data.record));
      else if (kind === "credit_note") record = await ledger.db.get("SELECT id FROM credit_notes WHERE client_id=? AND number=?", client.id, String(data.record || ""));
      else if (kind === "asset" && /^\d+$/.test(String(data.record || ""))) record = await ledger.db.get("SELECT id FROM fixed_assets WHERE client_id=? AND id=?", client.id, Number(data.record));
      else return json(res, 400, { error: "Invalid record type or identifier" });
      if (!record) return json(res, 404, { error: "Record not found" });
      if (req.method === "GET") {
        const attached = await ledger.db.all("SELECT f.id,f.name,f.mime,f.size, a.analysis AS approved_analysis, a.tax_figures AS approved_tax_figures, a.exceptions AS approved_exceptions FROM record_file_links l JOIN client_files f ON f.id=l.file_id LEFT JOIN LATERAL (SELECT analysis,tax_figures,exceptions FROM document_analysis_reviews a WHERE a.client_id=l.client_id AND a.file_id=l.file_id AND a.record_kind=l.record_kind AND a.record_id=l.record_id AND a.status='approved' ORDER BY a.updated_at DESC LIMIT 1) a ON true WHERE l.client_id=? AND l.record_kind=? AND l.record_id=? ORDER BY f.name", client.id, kind, record.id);
        const available = await ledger.db.all("SELECT id,name,mime,size FROM client_files WHERE client_id=? ORDER BY name", client.id);
        return json(res, 200, { attached, available });
      }
      const file = await ledger.db.get("SELECT id FROM client_files WHERE id=? AND client_id=?", String(data.file_id || ""), client.id);
      if (!file) return json(res, 404, { error: "File not found in this client" });
      if (req.method === "POST") await ledger.db.run("INSERT INTO record_file_links(client_id,record_kind,record_id,file_id) VALUES(?,?,?,?) ON CONFLICT DO NOTHING", client.id, kind, record.id, file.id);
      else await ledger.db.run("DELETE FROM record_file_links WHERE client_id=? AND record_kind=? AND record_id=? AND file_id=?", client.id, kind, record.id, file.id);
      return json(res, 200, { ok: true });
    }

    if (path === "/whatsapp-contacts" && req.method === "GET") return json(res, 200, await ledger.db.all("SELECT c.id,c.name,c.created_at,c.updated_at,(SELECT COUNT(*) FROM client_files f WHERE f.contact_id=c.id) AS file_count,(SELECT l.id FROM crm_leads l WHERE l.whatsapp_contact_id=c.id ORDER BY l.id DESC LIMIT 1) AS lead_id FROM whatsapp_contacts c ORDER BY c.updated_at DESC"));
    if (path === "/whatsapp-contacts" && req.method === "POST") {
      const input = JSON.parse(await readBody(req)), name = String(input.name || "").trim(), id = String(input.id || randomUUID());
      if (!/^[a-f0-9-]{36}$/.test(id) || !name || name.length > 100 || /[\x00-\x1f]/.test(name)) return json(res, 400, { error: "Invalid name" });
      await ledger.db.run("INSERT INTO whatsapp_contacts(id,name) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, updated_at=NOW()", id, name);
      return json(res, 200, { id, name });
    }
    if (path === "/whatsapp-requests" && req.method === "POST") {
      const input = JSON.parse(await readBody(req)), description = String(input.description || "").trim(), kind = String(input.kind || "");
      if (!["application", "enquiry"].includes(kind) || !description || description.length > 4000 || !(await ledger.db.get("SELECT id FROM whatsapp_contacts WHERE id=?", input.contactId))) return json(res, 400, { error: "Invalid request" });
      const result = await ledger.db.insert("INSERT INTO whatsapp_requests(contact_id,kind,description) VALUES(?,?,?)", input.contactId, kind, description);
      try {
        const enabledOrgs = await ledger.db.all("SELECT org_id FROM crm_settings WHERE setting_key='whatsapp_auto_capture' AND setting_value='true'");
        if (enabledOrgs.length) {
          const waContact = await ledger.db.get("SELECT id, name FROM whatsapp_contacts WHERE id=?", input.contactId);
          for (const row of enabledOrgs) {
            await callTool(ledger, "crm_capture_whatsapp_lead", { client: Number(row.org_id), whatsapp_contact_id: waContact.id, name: waContact.name, notes: description });
          }
        }
      } catch {}
      return json(res, 201, { id: Number(result.lastInsertRowid), status: "收到" });
    }
    if (path === "/whatsapp-requests" && req.method === "GET") {
      const id = url.searchParams.get("contact");
      if (!id) return json(res, 200, await ledger.db.all("SELECT r.id,r.kind,r.description,r.status,r.created_at,c.name AS contact_name FROM whatsapp_requests r JOIN whatsapp_contacts c ON c.id=r.contact_id ORDER BY r.id DESC LIMIT 200"));
      if (!/^[a-f0-9-]{36}$/.test(id || "")) return json(res, 400, { error: "Invalid contact" });
      return json(res, 200, await ledger.db.all("SELECT id,kind,description,status,created_at FROM whatsapp_requests WHERE contact_id=? ORDER BY id DESC LIMIT 20", id));
    }
    const requestMatch = path.match(/^\/whatsapp-requests\/(\d+)$/);
    if (requestMatch && req.method === "PATCH") {
      const input = JSON.parse(await readBody(req)), status = String(input.status || "");
      if (!["收到", "處理中", "已完成"].includes(status)) return json(res, 400, { error: "Invalid status" });
      const result = await ledger.db.run("UPDATE whatsapp_requests SET status=? WHERE id=?", status, Number(requestMatch[1]));
      return result.changes ? json(res, 200, { ok: true }) : json(res, 404, { error: "Request not found" });
    }

    if (path === "/file-folders" && req.method === "GET") {
      const allowed = allowedClientsFromReq(req);
      const folders = await ledger.db.all("SELECT * FROM file_folders ORDER BY name");
      if (!allowed) return json(res, 200, folders);
      const visible = await ledger.db.all("SELECT DISTINCT folder_id,client_id FROM client_files WHERE folder_id IS NOT NULL");
      const ids = new Set([...visible.filter(f => allowed.has(Number(f.client_id))).map(f => f.folder_id), ...folders.filter(f => f.client_id != null && allowed.has(Number(f.client_id))).map(f => f.id)]);
      for (const folder of folders) if (ids.has(folder.id)) { let parent = folder.parent_id; while (parent && !ids.has(parent)) { ids.add(parent); parent = folders.find(f => f.id === parent)?.parent_id; } }
      return json(res, 200, folders.filter(f => ids.has(f.id)));
    }
    if (path === "/file-folders" && req.method === "POST") {
      assertGlobalFoldersAllowed(req);
      const data = JSON.parse(await readBody(req)), name = String(data.name || "").trim().slice(0, 180);
      if (!name) return json(res, 400, { error: "Folder name is required" });
      const parentId = data.parent_id || null;
      const parent = parentId ? await ledger.db.get("SELECT id,client_id FROM file_folders WHERE id=?", parentId) : null;
      if (parentId && !parent) return json(res, 400, { error: "Parent folder not found" });
      const clientId = parent ? parent.client_id : (data.client_id ? Number(data.client_id) : null);
      if (clientId != null) { await assertClientAllowed(req, clientId); await ledger.getClient(clientId); }
      const id = randomUUID(); await ledger.db.run("INSERT INTO file_folders(id,name,parent_id,client_id) VALUES(?,?,?,?)", id, name, parentId, clientId); return json(res, 201, { id, name, parent_id: parentId, client_id: clientId });
    }
    const folderMatch = path.match(/^\/file-folders\/([a-f0-9-]{36})$/);
    if (folderMatch && req.method === "PATCH") {
      assertGlobalFoldersAllowed(req);
      const data = JSON.parse(await readBody(req)), name = String(data.name || "").trim().slice(0, 180);
      if (!name) return json(res, 400, { error: "Folder name is required" });
      const result = await ledger.db.run("UPDATE file_folders SET name=? WHERE id=?", name, folderMatch[1]);
      return result.changes ? json(res, 200, { ok: true }) : json(res, 404, { error: "Folder not found" });
    }
    if (folderMatch && req.method === "DELETE") {
      assertGlobalFoldersAllowed(req);
      const folderId = folderMatch[1];
      if (!(await ledger.db.get("SELECT id FROM file_folders WHERE id=?", folderId))) return json(res, 404, { error: "Folder not found" });
      await ledger.transaction(async () => {
        await ledger.db.run("UPDATE client_files SET folder_id=NULL WHERE folder_id=?", folderId);
        await ledger.db.run("DELETE FROM file_folders WHERE id=?", folderId);
      });
      return json(res, 200, { ok: true });
    }
    if (path === "/files" && req.method === "GET") {
      const client = url.searchParams.get("client");
      const folder = url.searchParams.get("folder");
      if (folder) {
        const rows = await ledger.db.all("SELECT f.*, c.name AS contact_name FROM client_files f LEFT JOIN whatsapp_contacts c ON c.id=f.contact_id WHERE f.folder_id=? ORDER BY f.created_at DESC", folder);
        const allowed = allowedClientsFromReq(req);
        return json(res, 200, allowed ? rows.filter(f => f.client_id != null && allowed.has(Number(f.client_id))) : rows);
      }
      if (client === 'unassigned') { if (allowedClientsFromReq(req)) { const e = new Error('Unassigned files are unavailable for restricted accounts'); e.status = 403; throw e; } }
      else await assertClientAllowed(req, client);
      const rows = client === "unassigned"
        ? await ledger.db.all("SELECT f.*, c.name AS contact_name FROM client_files f LEFT JOIN whatsapp_contacts c ON c.id=f.contact_id WHERE f.client_id IS NULL AND f.folder_id IS NULL ORDER BY f.created_at DESC")
        : await ledger.db.all("SELECT f.*, c.name AS contact_name FROM client_files f LEFT JOIN whatsapp_contacts c ON c.id=f.contact_id WHERE f.client_id = ? AND f.folder_id IS NULL ORDER BY f.created_at DESC", Number(client));
      return json(res, 200, rows);
    }
    if (path === "/files" && req.method === "POST") {
      const client = url.searchParams.get("client");
      const folderId = url.searchParams.get("folder") || null;
      const destination = folderId ? await ledger.db.get("SELECT id,client_id FROM file_folders WHERE id=?", folderId) : null;
      if (folderId && !destination) return json(res, 400, { error: "Unknown folder" });
      const clientId = destination?.client_id ?? (client && client !== "unassigned" ? Number(client) : null);
      if (clientId == null) { if (allowedClientsFromReq(req)) { const e = new Error('Unassigned files are unavailable for restricted accounts'); e.status = 403; throw e; } }
      else await assertClientAllowed(req, clientId);
      if (clientId !== null && (!Number.isSafeInteger(clientId) || !(await ledger.db.get("SELECT id FROM clients WHERE id=?", clientId)))) return json(res, 400, { error: "Unknown client" });
      const name = String(url.searchParams.get("name") || "file").replace(/[\\/\x00-\x1f]/g, "_").slice(0, 180);
      const chunks = []; let size = 0;
      for await (const chunk of req) { size += chunk.length; if (size > 20 * 1024 * 1024) return json(res, 413, { error: "File exceeds 20 MB" }); chunks.push(chunk); }
      if (!size) return json(res, 400, { error: "File is empty" });
      const buf = Buffer.concat(chunks);
      const sha256 = createHash("sha256").update(buf).digest("hex");
      if (clientId !== null) {
        const dup = await ledger.db.get("SELECT id, name, size, folder_id FROM client_files WHERE client_id=? AND sha256=? LIMIT 1", clientId, sha256);
        if (dup) return json(res, 200, { id: dup.id, name: dup.name, size: dup.size, client_id: clientId, source: "portal", duplicate: true });
      }
      const subpath = String(url.searchParams.get("subpath") || "").trim();
      let targetFolderId = folderId;
      if (subpath) {
        const leaf = await ensureSubfolderChain(ledger.db, clientId, folderId, subpath);
        targetFolderId = leaf.id;
      }
      const id = randomUUID(), mime = String(req.headers["content-type"] || "application/octet-stream").slice(0, 100), source = url.searchParams.get("source") === "whatsapp" ? "whatsapp" : "portal";
      const contactId = source === "whatsapp" ? url.searchParams.get("contact") : null;
      if (contactId && !(await ledger.db.get("SELECT id FROM whatsapp_contacts WHERE id=?", contactId))) return json(res, 400, { error: "Unknown contact" });
      writeFileSync(join(fileDir, id), buf, { mode: 0o600 });
      try { await ledger.db.run("INSERT INTO client_files(id,client_id,name,mime,size,source,contact_id,folder_id,sha256) VALUES(?,?,?,?,?,?,?,?,?)", id, clientId, name, mime, size, source, contactId || null, targetFolderId, sha256); }
      catch (error) { unlinkSync(join(fileDir, id)); throw error; }
      return json(res, 201, { id, name, size, client_id: clientId, folder_id: targetFolderId, subpath, source, sha256 });
    }
    if (path === "/files/smart-upload" && req.method === "POST") {
      const client = await ledger.getClient(url.searchParams.get("client"));
      await assertClientAllowed(req, client.id);
      const forcedBucket = String(url.searchParams.get("bucket") || "").trim();
      const subpath = String(url.searchParams.get("subpath") || "").trim();
      const name = String(url.searchParams.get("name") || "file").replace(/[\\/\x00-\x1f]/g, "_").slice(0, 180);
      const chunks = []; let size = 0;
      for await (const chunk of req) { size += chunk.length; if (size > 20 * 1024 * 1024) return json(res, 413, { error: "File exceeds 20 MB" }); chunks.push(chunk); }
      if (!size) return json(res, 400, { error: "File is empty" });
      const buf = Buffer.concat(chunks);
      const sha256 = createHash("sha256").update(buf).digest("hex");

      // SHA-256 Duplicate File Detection: skip duplicate disk/DB writes & duplicate OCR/LLM work
      const existingDup = await ledger.db.get(
        `SELECT f.id, f.name, f.size, f.folder_id, ff.name AS folder_name
         FROM client_files f LEFT JOIN file_folders ff ON ff.id = f.folder_id
         WHERE f.client_id=? AND f.sha256=? LIMIT 1`,
        client.id, sha256
      );
      if (existingDup) {
        const fn = String(existingDup.folder_name || "");
        const guessBucket = /法定|statutory/i.test(fn) ? "statutory" : /貸款|loan/i.test(fn) ? "loans" : /個人|personal/i.test(fn) ? "personal_docs" : /銀行|bank/i.test(fn) ? "bank_cash" : /收入|revenue/i.test(fn) ? "revenue" : /上年度|prior/i.test(fn) ? "prior_audit_tax" : "expenses_payroll";
        return json(res, 200, {
          ok: true,
          duplicate: true,
          id: existingDup.id,
          name: existingDup.name,
          size: existingDup.size,
          client_id: client.id,
          bucket_key: guessBucket,
          folder_id: existingDup.folder_id,
          folder_name: existingDup.folder_name || "",
          reason: "已存在相同檔案（自動略過重複）",
        });
      }

      const id = randomUUID();
      const mime = String(req.headers["content-type"] || "application/octet-stream").slice(0, 100);
      const diskPath = join(fileDir, id);
      writeFileSync(diskPath, buf, { mode: 0o600 });

      const BUCKET_FOLDERS = {
        bank_cash: { folder: "02_銀行及現金 (Bank & Cash)", doc_cat: "02_BANKING" },
        loans: { folder: "02b_銀行貸款 (Loans)", doc_cat: "02_LOAN" },
        revenue: { folder: "03_收入與應收 (Revenue)", doc_cat: "03_REVENUE" },
        expenses_payroll: { folder: "04_費用及薪酬 (Expenses & Payroll)", doc_cat: "04_EXPENSE" },
        prior_audit_tax: { folder: "05_上年度審計及報稅 (Prior Audit & Tax)", doc_cat: "07_PRIOR_YEAR" },
        personal_docs: { folder: "06_個人文件 (Personal Docs)", doc_cat: "08_PERSONAL" },
        statutory: { folder: "01_法定公司文件 (Statutory)", doc_cat: "01_STATUTORY" },
      };
      const DOC_TO_BUCKET = {
        "01_STATUTORY": "statutory",
        "02_BANKING": "bank_cash",
        "02_LOAN": "loans",
        "03_REVENUE": "revenue",
        "04_EXPENSE": "expenses_payroll",
        "05_PAYROLL": "expenses_payroll",
        "06_FIXED_ASSET": "expenses_payroll",
        "07_PRIOR_YEAR": "prior_audit_tax",
        "08_PERSONAL": "personal_docs",
      };

      let bucketKey = forcedBucket && BUCKET_FOLDERS[forcedBucket] ? forcedBucket : "";
      let docCategory = bucketKey ? BUCKET_FOLDERS[bucketKey].doc_cat : "";
      let reason = bucketKey ? "手動指定類別" : "";

      if (!bucketKey) {
        let extractedText = "";
        try {
          const ex = await extractDocumentTextSmart(ledger.db, { diskPath, filename: name, mime, maxPages: 2 });
          extractedText = (ex.text || "").slice(0, 8000);
        } catch {}

        const det = classifyDocument({ filename: name, text: extractedText });
        const detected = det?.category || "";
        if (detected && DOC_TO_BUCKET[detected]) {
          docCategory = detected;
          bucketKey = DOC_TO_BUCKET[detected];
          reason = extractedText.trim().length > 20 ? `AI 內容識別 (${detected})` : `檔名識別 (${detected})`;
        } else {
          bucketKey = "expenses_payroll";
          docCategory = "04_EXPENSE";
          reason = "預設歸類（可手動調整）";
        }
      }

      // Ensure client category folder (and any dropped subfolder chain) exists in file_folders
      const folderMeta = BUCKET_FOLDERS[bucketKey] || BUCKET_FOLDERS.expenses_payroll;
      let folderRow = await ledger.db.get("SELECT id, name FROM file_folders WHERE client_id=? AND parent_id IS NULL AND name=?", client.id, folderMeta.folder);
      if (!folderRow) {
        const fid = randomUUID();
        await ledger.db.run("INSERT INTO file_folders(id, name, parent_id, client_id) VALUES(?, ?, NULL, ?)", fid, folderMeta.folder, client.id);
        folderRow = { id: fid, name: folderMeta.folder };
      }
      let targetFolderId = folderRow.id;
      let cleanSubpath = "";
      if (subpath) {
        const leaf = await ensureSubfolderChain(ledger.db, client.id, folderRow.id, subpath);
        targetFolderId = leaf.id;
        cleanSubpath = leaf.subpath;
      }

      try {
        await ledger.db.run(
          "INSERT INTO client_files(id,client_id,name,mime,size,source,contact_id,folder_id,sha256) VALUES(?,?,?,?,?,'portal',NULL,?,?)",
          id, client.id, name, mime, size, targetFolderId, sha256
        );
      } catch (error) {
        unlinkSync(diskPath);
        throw error;
      }

      const orgRow = await ledger.db.get("SELECT financial_year_end FROM org_settings WHERE client_id=?", client.id);
      const { fy_start, fy_end } = resolveFyRange("", orgRow?.financial_year_end || "03-31");
      const fyScope = checkFileFyScope({ filename: cleanSubpath ? `${cleanSubpath}/${name}` : name, fyStart: fy_start, fyEnd: fy_end, bucketKey });

      return json(res, 201, {
        ok: true,
        id,
        name,
        size,
        client_id: client.id,
        bucket_key: bucketKey,
        doc_category: docCategory,
        folder_id: targetFolderId,
        folder_name: cleanSubpath ? `${folderRow.name}/${cleanSubpath}` : folderRow.name,
        subpath: cleanSubpath,
        reason,
        out_of_fy: !fyScope.in_scope,
        detected_ym: fyScope.detected_ym || "",
        fy_scope_reason: fyScope.in_scope ? "" : fyScope.reason_tc,
      });
    }
    if (path === "/files/recategorize" && req.method === "POST") {
      const body = JSON.parse(await readBody(req) || "{}");
      const fileId = String(body.file_id || "").trim();
      const bucketKey = String(body.bucket_key || "").trim();
      const BUCKET_FOLDERS = {
        bank_cash: "02_銀行及現金 (Bank & Cash)",
        revenue: "03_收入與應收 (Revenue)",
        expenses_payroll: "04_費用及薪酬 (Expenses & Payroll)",
        prior_audit_tax: "05_上年度審計及報稅 (Prior Audit & Tax)",
        statutory: "01_法定公司文件 (Statutory)",
      };
      if (!fileId || !BUCKET_FOLDERS[bucketKey]) return json(res, 400, { error: "Valid file_id and bucket_key required" });
      const f = await ledger.db.get("SELECT id, client_id, name FROM client_files WHERE id=?", fileId);
      if (!f) return json(res, 404, { error: "File not found" });
      await assertFileAllowed(req, f);
      let folderRow = await ledger.db.get("SELECT id, name FROM file_folders WHERE client_id=? AND name=?", f.client_id, BUCKET_FOLDERS[bucketKey]);
      if (!folderRow) {
        const fid = randomUUID();
        await ledger.db.run("INSERT INTO file_folders(id, name, parent_id, client_id) VALUES(?, ?, NULL, ?)", fid, BUCKET_FOLDERS[bucketKey], f.client_id);
        folderRow = { id: fid, name: BUCKET_FOLDERS[bucketKey] };
      }
      await ledger.db.run("UPDATE client_files SET folder_id=? WHERE id=?", folderRow.id, f.id);
      return json(res, 200, { ok: true, file_id: f.id, bucket_key: bucketKey, folder_id: folderRow.id, folder_name: folderRow.name });
    }
    if (path === "/files" && req.method === "DELETE") {
      const data = JSON.parse(await readBody(req) || "{}");
      const ids = [...new Set(Array.isArray(data.ids) ? data.ids.map(String) : [])];
      const unlinkRecords = Boolean(data.unlink_records);
      if (!ids.length || ids.length > 500 || ids.some(id => !/^[a-f0-9-]{36}$/.test(id))) return json(res, 400, { error: "Select between 1 and 500 valid files" });
      const files = [];
      let linkedCount = 0;
      for (const id of ids) {
        const file = await ledger.db.get("SELECT id,client_id,name FROM client_files WHERE id=?", id);
        if (!file) return json(res, 404, { error: "One or more files were not found. Nothing was deleted." });
        await assertFileAllowed(req, file);
        const hasLink = await ledger.db.get("SELECT 1 FROM record_file_links WHERE file_id=? LIMIT 1", id);
        if (hasLink) linkedCount++;
        files.push(file);
      }
      if (linkedCount > 0 && !unlinkRecords) {
        return json(res, 409, {
          error: "One or more files are linked to records. Remove those links before deleting.",
          requires_unlink: true,
          linked_count: linkedCount,
        });
      }
      await ledger.transaction(async () => {
        for (const file of files) {
          await ledger.db.run("DELETE FROM record_file_links WHERE file_id=?", file.id);
          await ledger.db.run("DELETE FROM document_analysis_reviews WHERE file_id=?", file.id);
          await ledger.db.run("DELETE FROM client_files WHERE id=?", file.id);
        }
      });
      for (const file of files) { try { unlinkSync(join(fileDir, file.id)); } catch (error) { if (error.code !== "ENOENT") throw error; } }
      await logActionAudit(files[0]?.client_id ?? null, "delete_files", actorFromReq(req, "web"), `Deleted ${files.length} file(s)${linkedCount ? ` (unlinked ${linkedCount} attached file(s); accounting records preserved)` : ""}`);
      return json(res, 200, { ok: true, deleted: files.length, unlinked: linkedCount });
    }
    if (path === "/file-archives" && req.method === "POST") {
      assertGlobalFoldersAllowed(req);
      const archiveName = String(url.searchParams.get("name") || "archive.zip").replace(/[\\/\x00-\x1f]/g, "_").slice(0, 180);
      if (extname(archiveName).toLowerCase() !== ".zip") return json(res, 400, { error: "Choose a ZIP file to extract" });
      const chunks = []; let size = 0;
      for await (const chunk of req) { size += chunk.length; if (size > 20 * 1024 * 1024) return json(res, 413, { error: "ZIP file exceeds 20 MB" }); chunks.push(chunk); }
      if (!size) return json(res, 400, { error: "ZIP file is empty" });
      const workDir = mkdtempSync(join(tmpdir(), "journalbot-zip-"));
      const zipPath = join(workDir, "archive.zip"), extractDir = join(workDir, "contents");
      mkdirSync(extractDir);
      const createdFiles = [];
      try {
        writeFileSync(zipPath, Buffer.concat(chunks), { mode: 0o600 });
        const extractScript = [
          "import json, os, pathlib, stat, sys, zipfile",
          "archive, destination = sys.argv[1], pathlib.Path(sys.argv[2]).resolve()",
          "with zipfile.ZipFile(archive) as z:",
          "  entries = [i for i in z.infolist() if not i.is_dir()]",
          "  if len(entries) > 1000: raise ValueError('ZIP contains more than 1000 files')",
          "  if sum(i.file_size for i in entries) > 100 * 1024 * 1024: raise ValueError('ZIP expands beyond 100 MB')",
          "  names = set()",
          "  for info in entries:",
          "    name = info.filename.replace('\\\\', '/')",
          "    parts = pathlib.PurePosixPath(name).parts",
          "    mode = (info.external_attr >> 16) & 0xffff",
          "    if not name or name.startswith('/') or any(p in ('', '.', '..') for p in parts) or ':' in parts[0]: raise ValueError('ZIP contains an unsafe file path')",
          "    if stat.S_ISLNK(mode): raise ValueError('ZIP links are not supported')",
          "    target = (destination / pathlib.Path(*parts)).resolve()",
          "    if destination not in target.parents: raise ValueError('ZIP contains an unsafe file path')",
          "    if target in names: raise ValueError('ZIP contains duplicate file paths')",
          "    names.add(target)",
          "  output = []",
          "  for info in entries:",
          "    parts = pathlib.PurePosixPath(info.filename.replace('\\\\', '/')).parts",
          "    target = destination / pathlib.Path(*parts)",
          "    target.parent.mkdir(parents=True, exist_ok=True)",
          "    with z.open(info) as src, target.open('xb') as dst:",
          "      while True:",
          "        block = src.read(1024 * 1024)",
          "        if not block: break",
          "        dst.write(block)",
          "    output.append(str(target))",
          "print(json.dumps(output))",
        ].join("\n");
        const extracted = JSON.parse(execFileSync("python3", ["-c", extractScript, zipPath, extractDir], { encoding: "utf8", timeout: 120000, maxBuffer: 2 * 1024 * 1024 }));
        if (!extracted.length) return json(res, 400, { error: "The ZIP contains no files" });
        const entries = extracted.map((filePath) => {
          const info = lstatSync(filePath);
          if (!info.isFile() || info.isSymbolicLink()) throw new Error("ZIP contains an unsupported file type");
          return { filePath, size: info.size, originalName: filePath.slice(extractDir.length + 1).split(/[\\/]/).pop() };
        });
        const usedNames = new Set();
        for (const entry of entries) {
          let safeName = entry.originalName.replace(/[\\/\x00-\x1f]/g, "_").slice(0, 180) || "file";
          if (usedNames.has(safeName)) { const ext = extname(safeName), stem = safeName.slice(0, safeName.length - ext.length); let n = 2; while (usedNames.has(`${stem} (${n})${ext}`)) n++; safeName = `${stem} (${n})${ext}`; }
          usedNames.add(safeName); entry.name = safeName;
        }
        const folderName = basename(archiveName, extname(archiveName)).trim().slice(0, 180) || "Extracted files";
        const folderId = randomUUID();
        await ledger.transaction(async () => {
          await ledger.db.run("INSERT INTO file_folders(id,name) VALUES(?,?)", folderId, folderName);
          for (const entry of entries) {
            const id = randomUUID(), data = readFileSync(entry.filePath), mime = "application/octet-stream";
            writeFileSync(join(fileDir, id), data, { mode: 0o600 }); createdFiles.push(id);
            await ledger.db.run("INSERT INTO client_files(id,client_id,name,mime,size,source,folder_id) VALUES(?,NULL,?,?,?,'portal',?)", id, entry.name, mime, entry.size, folderId);
          }
        });
        return json(res, 201, { folder: { id: folderId, name: folderName }, count: entries.length });
      } catch (error) {
        for (const id of createdFiles) { try { unlinkSync(join(fileDir, id)); } catch {} }
        if (error.status) throw error;
        return json(res, 400, { error: error.message?.includes("python3") ? "ZIP extraction is unavailable on this server" : error.stderr?.toString().trim() || error.message || "Could not extract ZIP" });
      } finally { rmSync(workDir, { recursive: true, force: true }); }
    }
    const fileMatch = path.match(/^\/files\/([a-f0-9-]{36})$/);
    if (fileMatch && req.method === "GET") {
      const file = await ledger.db.get("SELECT * FROM client_files WHERE id=?", fileMatch[1]);
      if (!file) return json(res, 404, { error: "File not found" });
      await assertFileAllowed(req, file);
      const inline = url.searchParams.get("inline") === "1";
      const safeMime = inline && /^(application\/pdf|image\/(png|jpeg|jpg|webp|gif)|text\/(plain|csv))$/i.test(String(file.mime || ""))
        ? String(file.mime)
        : (inline && /\.pdf$/i.test(file.name || "") ? "application/pdf" : inline && /\.(png|jpe?g|webp|gif)$/i.test(file.name || "") ? "image/png" : inline && /\.(txt|csv)$/i.test(file.name || "") ? "text/plain; charset=utf-8" : "application/octet-stream");
      const disp = inline ? "inline" : "attachment";
      res.writeHead(200, { "content-type": safeMime, "content-disposition": `${disp}; filename*=UTF-8''${encodeURIComponent(file.name)}`, "x-content-type-options": "nosniff", "cache-control": "no-store" });
      return res.end(readFileSync(join(fileDir, file.id)));
    }
    if (path === "/audit-rules" && req.method === "GET") {
      const client = await ledger.getClient(url.searchParams.get("client"));
      await assertClientAllowed(req, client.id);
      const rules = await getOpsSetting(ledger.db, `audit_rules:${client.id}`, DEFAULT_AUDIT_RULES);
      return json(res, 200, { client_id: client.id, currency: client.currency, rules });
    }
    if (path === "/audit-rules" && req.method === "POST") {
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      const cap = Math.max(0, Number(body.capitalization_threshold ?? DEFAULT_AUDIT_RULES.capitalization_threshold) || 0);
      const related_parties = (Array.isArray(body.related_parties) ? body.related_parties : [])
        .map((x) => String(x || "").trim()).filter(Boolean).slice(0, 100);
      const vendor_dictionary = (Array.isArray(body.vendor_dictionary) ? body.vendor_dictionary : [])
        .map((v) => ({
          keyword: String(v?.keyword || "").trim().slice(0, 80),
          account: String(v?.account || "5300").trim().slice(0, 20),
          category: VALID_DOC_CATEGORIES.has(String(v?.category || "")) ? String(v?.category || "") : "04_EXPENSE",
          label: String(v?.label || "").trim().slice(0, 80),
        }))
        .filter((v) => v.keyword)
        .slice(0, 200);
      const saved = await saveOpsSetting(ledger.db, `audit_rules:${client.id}`, {
        capitalization_threshold: cap,
        related_parties,
        vendor_dictionary,
      });
      await logActionAudit(client.id, "update_audit_rules", actorFromReq(req, "web"), `Updated audit rules (cap ${cap}, ${related_parties.length} related parties, ${vendor_dictionary.length} vendors)`);
      return json(res, 200, { ok: true, client_id: client.id, rules: saved });
    }
    if (path === "/document-register/bulk-approve" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      const ids = Array.isArray(body.ids) ? body.ids.map(String).filter(Boolean) : [];
      const cleanOnly = Boolean(body.clean_only);
      const reviewer = actor.actorName || "auditor";

      let rowsToApprove = [];
      if (ids.length) {
        const allPending = await ledger.db.all(
          "SELECT id FROM document_analysis_reviews WHERE client_id=? AND status IN ('pending','reviewed')",
          client.id
        );
        const idSet = new Set(ids);
        rowsToApprove = allPending.filter((r) => idSet.has(String(r.id)));
      } else if (cleanOnly) {
        const allPending = await ledger.db.all(
          "SELECT id, needs_review, exceptions FROM document_analysis_reviews WHERE client_id=? AND status IN ('pending','reviewed')",
          client.id
        );
        rowsToApprove = allPending.filter((r) => {
          if (Number(r.needs_review || 0) !== 0) return false;
          try {
            const ex = JSON.parse(r.exceptions || "[]");
            return !Array.isArray(ex) || ex.length === 0;
          } catch {
            return true;
          }
        });
      }

      for (const r of rowsToApprove) {
        await ledger.db.run(
          "UPDATE document_analysis_reviews SET status='approved', reviewed_by=?, updated_at=NOW() WHERE id=? AND client_id=?",
          reviewer, r.id, client.id
        );
      }
      if (rowsToApprove.length) {
        await logActionAudit(client.id, "bulk_approve_document_reviews", actor, `Bulk approved ${rowsToApprove.length} document review(s)${cleanOnly ? " (clean only)" : ""}`);
      }
      return json(res, 200, { ok: true, approved_count: rowsToApprove.length });
    }
    if (path === "/document-register/bulk-delete" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      const ids = Array.isArray(body.ids) ? body.ids.map(String).filter(Boolean) : [];
      if (!ids.length) return json(res, 400, { error: "No records selected" });
      let deleted = 0;
      for (const id of ids) {
        const r = await ledger.db.run(
          "DELETE FROM document_analysis_reviews WHERE id=? AND client_id=?",
          id, client.id
        );
        deleted += Number(r?.changes || 0);
      }
      if (deleted) {
        await logActionAudit(client.id, "bulk_delete_document_reviews", actor, `Deleted ${deleted} document review record(s)`);
      }
      return json(res, 200, { ok: true, deleted_count: deleted });
    }
    const reanalyzeMatch = path.match(/^\/document-register\/([^/]+)\/reanalyze$/);
    if (reanalyzeMatch && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const revId = decodeURIComponent(reanalyzeMatch[1]);
      const rev = await ledger.db.get(
        "SELECT a.*, f.name AS file_name, f.mime AS file_mime FROM document_analysis_reviews a JOIN client_files f ON f.id=a.file_id WHERE a.id=?",
        revId
      );
      if (!rev) return json(res, 404, { error: "Review record not found" });
      await assertClientAllowed(req, rev.client_id);
      const diskPath = join(fileDir, rev.file_id);
      const ex = await extractDocumentTextSmart(ledger.db, {
        diskPath,
        filename: rev.file_name,
        mime: rev.file_mime,
        maxPages: 6,
        forceVision: true,
        disableTesseract: true,
      });
      const rawText = typeof ex === "string" ? ex : String(ex?.text || "");
      const engine = typeof ex === "object" && ex?.engine ? String(ex.engine) : "";
      const structured = typeof ex === "object" && ex?.structured ? ex.structured : null;
      const catToBucket = {
        "01_STATUTORY": "statutory",
        "02_BANKING": "bank_cash",
        "03_REVENUE": "revenue",
        "04_EXPENSE": "expenses_payroll",
        "05_PAYROLL": "expenses_payroll",
        "07_PRIOR_YEAR": "prior_audit_tax",
      };
      const det = classifyDocument({ filename: rev.file_name, text: rawText });
      const cat = (det?.category === "05_PAYROLL" && (!rev.category || rev.category === "04_EXPENSE" || rev.category === "05_PAYROLL"))
        ? "05_PAYROLL"
        : (rev.category || det?.category || "03_REVENUE");
      const bucketKey = catToBucket[cat] || "revenue";
      const { analysis, needsReview, exceptions, taxFigures } = extractQuickAuditSummary(rev.file_name, rawText, cat, bucketKey, structured);
      await ledger.db.run(
        `UPDATE document_analysis_reviews
         SET analysis=?, category=?, needs_review=?, tax_figures=?, exceptions=?, updated_at=NOW()
         WHERE id=? AND client_id=?`,
        analysis, cat, needsReview, JSON.stringify(taxFigures), JSON.stringify(exceptions), rev.id, rev.client_id
      );
      const updated = await ledger.db.get(
        "SELECT a.*, f.name AS file_name, f.mime AS file_mime, f.size AS file_size FROM document_analysis_reviews a JOIN client_files f ON f.id=a.file_id WHERE a.id=?",
        rev.id
      );
      return json(res, 200, { ok: true, engine, review: updated });
    }
    if (path === "/payroll-ir56b" && req.method === "GET") {
      const client = await ledger.getClient(url.searchParams.get("client"));
      await assertClientAllowed(req, client.id);
      const fyEnd = url.searchParams.get("fy_end") || "";
      const data = await getPayrollIr56b(ledger, client.id, fyEnd);
      return json(res, 200, data);
    }
    if (path === "/payroll-ir56b" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      const saved = await savePayrollIr56b(ledger, client.id, body);
      await logActionAudit(client.id, "save_payroll_ir56b", actor, `Saved IR56B payroll schedule (${saved.employees.length} employee(s), total ${saved.summary.ir56b_total})`);
      return json(res, 200, { ok: true, data: saved });
    }
    if (path === "/payroll-ir56b/extract" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      const reqFyEnd = String(body.fy_end || "").trim();
      const cur = await getPayrollIr56b(ledger, client.id, reqFyEnd);
      let fileRow = null;
      if (body.file_id) {
        fileRow = await ledger.db.get("SELECT id, name, mime FROM client_files WHERE id=? AND client_id=?", String(body.file_id), client.id);
      } else if (cur.ir56b_files?.length) {
        fileRow = cur.ir56b_files[0];
      }
      if (!fileRow) return json(res, 404, { error: "未找到已上載的 IR56B / BIR56A 檔案，請先於步驟 3 上載。" });
      const diskPath = join(fileDir, fileRow.id);
      const ex = await extractDocumentTextSmart(ledger.db, {
        diskPath,
        filename: fileRow.name,
        mime: fileRow.mime,
        maxPages: 12,
        forceVision: true,
        disableTesseract: true,
        customPrompt: IR56B_VISION_PROMPT,
      });
      const rawText = typeof ex === "string" ? ex : String(ex?.text || "");
      const engine = typeof ex === "object" && ex?.engine ? String(ex.engine) : "";
      const structured = typeof ex === "object" && ex?.structured ? ex.structured : null;
      const pageOutputs = Array.isArray(ex?.pageOutputs) ? ex.pageOutputs : [];
      let parsed = parseIr56bPageOutputs(pageOutputs, cur.fy_start, cur.fy_end);
      if (!parsed.employees.length) {
        const fb = parseEmployeesFromIr56bExtraction({ rawText, structured, fyStart: cur.fy_start, fyEnd: cur.fy_end });
        parsed = { ...parsed, ...fb };
      }
      const saved = await savePayrollIr56b(ledger, client.id, {
        fy_end: cur.fy_end,
        employer_file_no: parsed.employerFileNo || cur.employer_file_no,
        employer_name: parsed.employerName || cur.employer_name,
        declarant_name: parsed.declarantName || cur.declarant_name,
        declaration_date: parsed.declarationDate || cur.declaration_date,
        num_ir56b_reported: parsed.numIr56bReported || parsed.employees.length || cur.num_ir56b_reported,
        source_file_id: fileRow.id,
        source_file_name: fileRow.name,
        employees: parsed.employees.length ? parsed.employees : cur.employees,
      });
      await logActionAudit(client.id, "extract_payroll_ir56b", actor, `Extracted ${parsed.employees.length} employee(s) from ${fileRow.name} (${engine})`);
      return json(res, 200, { ok: true, engine, extracted_count: parsed.employees.length, data: saved });
    }
    if (path === "/payroll-ir56b/post-journal" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      const reqFyEnd = String(body.fy_end || "").trim();
      const data = await getPayrollIr56b(ledger, client.id, reqFyEnd);
      const diff = Number(data.summary.variance || 0);
      if (diff <= 0.01) return json(res, 400, { error: "總賬薪酬金額已與 IR56B 核對無差異，無需補入分錄。" });

      const accts = await ledger.db.all("SELECT code, name, type FROM accounts WHERE client_id=? ORDER BY code", client.id);
      const findAcct = (re, fallbackType) =>
        accts.find((a) => re.test(a.name))?.code ||
        accts.find((a) => a.type === fallbackType)?.code;

      const salaryAcct = accts.find((a) => a.code === "5100")?.code || findAcct(/salary|salaries|wages|payroll|薪酬|人工/i, "expense");
      const dirAcct = findAcct(/director.*remuneration|director.*salary|董事酬金/i, "") || salaryAcct;
      const accruedAcct = findAcct(/accrued|payable|due to director|應付/i, "liability") || "2000";

      const lines = [];
      const dirAmt = Number(data.summary.director_total || 0);
      const staffAmt = Number(data.summary.staff_total || 0);
      const totalIr56b = dirAmt + staffAmt;
      if (totalIr56b > 0 && Math.abs(diff - totalIr56b) < 0.01) {
        if (dirAmt > 0) lines.push({ account: dirAcct, debit: dirAmt, description: `Director's Remuneration per IR56B (${data.fy_start}–${data.fy_end})` });
        if (staffAmt > 0) lines.push({ account: salaryAcct, debit: staffAmt, description: `Staff Salaries per IR56B (${data.fy_start}–${data.fy_end})` });
      } else {
        lines.push({ account: salaryAcct, debit: diff, description: `IR56B Payroll Accrual Adjustment (${data.fy_start}–${data.fy_end})` });
      }
      lines.push({ account: accruedAcct, credit: diff, description: `Accrued Salaries / Director Remuneration per IR56B` });

      const entry = await ledger.postJournal(client.id, {
        date: data.fy_end,
        memo: `Payroll & IR56B Accrual (${data.fy_start} to ${data.fy_end})${data.employer_file_no ? ` · ${data.employer_file_no}` : ""}`,
        lines,
        status: body.post_immediately ? "posted" : "draft",
      });
      await logActionAudit(client.id, "post_payroll_ir56b_journal", actor, `Created ${body.post_immediately ? "posted" : "draft"} IR56B payroll journal #${entry.number} (${diff})`);
      return json(res, 200, { ok: true, journal: entry, data: await getPayrollIr56b(ledger, client.id, data.fy_end) });
    }
    if (path === "/statutory-docs" && req.method === "GET") {
      const client = await ledger.getClient(url.searchParams.get("client"));
      await assertClientAllowed(req, client.id);
      const data = await getStatutoryDocs(ledger, client.id);
      return json(res, 200, data);
    }
    if (path === "/statutory-docs" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      const saved = await saveStatutoryDocs(ledger, client.id, body);
      await logActionAudit(client.id, "save_statutory_docs", actor, `Saved statutory company docs (CR: ${saved.cr_number || "-"}, BR: ${saved.br_number || "-"})`);
      return json(res, 200, { ok: true, data: saved });
    }
    if (path === "/statutory-docs/extract" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);

      let targetFiles = [];
      if (body.file_id) {
        const single = await ledger.db.get("SELECT id, name, mime FROM client_files WHERE id=? AND client_id=?", String(body.file_id), client.id);
        if (!single) return json(res, 404, { error: "Uploaded file not found" });
        targetFiles = [single];
      } else {
        const cur = await getStatutoryDocs(ledger, client.id);
        targetFiles = (cur.statutory_files || []).slice(0, 8);
      }
      if (!targetFiles.length) return json(res, 404, { error: "未找到已上載的 BR / CI / NAR1 法定公司文件，請先上載。" });

      const STATUTORY_VISION_PROMPT = [
        "You are a Hong Kong CPA Vision OCR extractor reading a Hong Kong statutory company document (Certificate of Incorporation CI, Business Registration Certificate BR, or Annual Return NAR1).",
        body.doc_kind ? `Expected document type: ${String(body.doc_kind).toUpperCase()}.` : "",
        "Carefully read ALL visible text in the image (both English and Traditional Chinese) and return STRICT JSON ONLY (no markdown fences, no commentary) with this exact schema (use empty string \"\" if not shown on this page, or empty array [] for directors/shareholders):",
        "{",
        '  "company_name_en": "",',
        '  "company_name_tc": "",',
        '  "cr_number": "",',
        '  "incorporation_date": "YYYY-MM-DD",',
        '  "br_number": "",',
        '  "br_branch_no": "",',
        '  "br_valid_from": "YYYY-MM-DD",',
        '  "br_valid_to": "YYYY-MM-DD",',
        '  "business_nature": "",',
        '  "registered_office": "",',
        '  "nar1_date": "YYYY-MM-DD",',
        '  "company_secretary": "",',
        '  "issued_shares": "",',
        '  "paid_up_capital": "",',
        '  "directors": [{ "name": "", "role": "Director", "appointed_date": "" }],',
        '  "shareholders": [{ "name": "", "shares": "", "share_class": "Ordinary", "amount": "" }]',
        "}",
        "Rules:",
        "- br_number must be the 8-digit BR number (without the -000 branch suffix); put the 3-digit branch suffix (e.g. 000) in br_branch_no.",
        "- Convert all dates to YYYY-MM-DD if clearly legible.",
        "- For CI: extract company_name_en, company_name_tc, cr_number (No. / 公司編號), incorporation_date.",
        "- For BR: extract company_name_en, company_name_tc, br_number, br_branch_no, br_valid_from (Date of Commencement), br_valid_to (Date of Expiry), business_nature, registered_office (Address).",
        "- For NAR1: extract nar1_date (Date of Return / Made up date), company_secretary, issued_shares, paid_up_capital, directors, shareholders, and registered_office if shown.",
      ].filter(Boolean).join("\n");

      const tryParseJson = (txt) => {
        if (!txt) return null;
        try {
          const cleaned = String(txt).replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
          const a = cleaned.indexOf("{");
          const b = cleaned.lastIndexOf("}");
          return JSON.parse(a >= 0 && b > a ? cleaned.slice(a, b + 1) : cleaned);
        } catch { return null; }
      };

      const extracted = [];
      const mergedVision = {};
      const allDirectors = [];
      const allShareholders = [];
      let usedEngine = "";
      const strKeys = ["company_name_en", "company_name_tc", "cr_number", "incorporation_date", "br_number", "br_branch_no", "br_valid_from", "br_valid_to", "business_nature", "registered_office", "nar1_date", "company_secretary", "issued_shares", "paid_up_capital"];

      for (const f of targetFiles) {
        const diskPath = join(fileDir, f.id);
        const ex = await extractDocumentTextSmart(ledger.db, {
          diskPath,
          filename: f.name,
          mime: f.mime,
          maxPages: 6,
          forceVision: true,
          disableTesseract: true,
          customPrompt: STATUTORY_VISION_PROMPT,
        });
        const text = typeof ex === "string" ? ex : String(ex?.text || "");
        if (ex?.engine) usedEngine = ex.engine;
        const candidates = [];
        if (Array.isArray(ex?.pageOutputs)) {
          for (const po of ex.pageOutputs) {
            const parsed = tryParseJson(typeof po === "string" ? po : po?.text);
            if (parsed) candidates.push(parsed);
          }
        }
        const wholeParsed = tryParseJson(text);
        if (wholeParsed) candidates.push(wholeParsed);
        if (ex?.structured && typeof ex.structured === "object") candidates.push(ex.structured);

        for (const obj of candidates) {
          for (const k of strKeys) {
            const val = String(obj?.[k] || "").trim();
            if (val && val !== "YYYY-MM-DD" && !mergedVision[k]) mergedVision[k] = val;
          }
          if (Array.isArray(obj?.directors)) {
            for (const d of obj.directors) {
              const name = String(d?.name || "").trim();
              if (name && !allDirectors.some((x) => x.name.toLowerCase() === name.toLowerCase())) {
                allDirectors.push({ name, role: String(d?.role || "Director").trim(), appointed_date: String(d?.appointed_date || "").trim() });
              }
            }
          }
          if (Array.isArray(obj?.shareholders)) {
            for (const s of obj.shareholders) {
              const name = String(s?.name || "").trim();
              if (name && !allShareholders.some((x) => x.name.toLowerCase() === name.toLowerCase())) {
                allShareholders.push({ name, shares: String(s?.shares || "").trim(), share_class: String(s?.share_class || "Ordinary").trim(), amount: String(s?.amount || "").trim() });
              }
            }
          }
        }

        extracted.push({ id: f.id, name: f.name, text });
      }

      // Regex fallback for any missing fields
      const regexPatch = parseStatutoryFromOcrTexts(extracted);
      const finalPatch = { ...regexPatch, ...mergedVision };
      if (allDirectors.length) finalPatch.directors = allDirectors;
      if (allShareholders.length) finalPatch.shareholders = allShareholders;

      const cur = await getStatutoryDocs(ledger, client.id);
      const existingSources = Array.isArray(cur.source_files) ? cur.source_files : [];
      const sourceMap = new Map(existingSources.map((s) => [s.id, s]));
      for (const f of targetFiles) sourceMap.set(f.id, { id: f.id, name: f.name });

      const saved = await saveStatutoryDocs(ledger, client.id, {
        ...finalPatch,
        source_files: [...sourceMap.values()],
      });
      await logActionAudit(client.id, "extract_statutory_docs", actor, `Vision-extracted statutory details from ${targetFiles.map((f) => f.name).join(", ")} (${usedEngine || "default"})`);
      return json(res, 200, { ok: true, files_processed: targetFiles.length, engine: usedEngine, extracted: finalPatch, data: saved });
    }
    if (path === "/document-register" && req.method === "GET") {
      const client = await ledger.getClient(url.searchParams.get("client"));
      await assertClientAllowed(req, client.id);
      const rows = await ledger.db.all(
        "SELECT a.*, f.name AS file_name, f.mime AS file_mime, f.size AS file_size FROM document_analysis_reviews a JOIN client_files f ON f.id=a.file_id WHERE a.client_id=? ORDER BY a.created_at DESC",
        client.id
      );
      const parseArr = (s) => { try { const v = JSON.parse(s || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
      const exceptions = [];
      const documents = rows.map((r) => {
        const figs = parseArr(r.tax_figures);
        const excs = parseArr(r.exceptions);
        for (const e of excs) {
          exceptions.push({
            review_id: r.id,
            file_id: r.file_id,
            file_name: r.file_name,
            ref_id: r.ref_id || "",
            category: r.category || "",
            status: r.status,
            description: e.description || "",
            source: e.source || "",
            resolution: e.resolution || "",
          });
        }
        return {
          id: r.id,
          file_id: r.file_id,
          file_name: r.file_name,
          category: r.category || "",
          ref_id: r.ref_id || "",
          status: r.status,
          needs_review: Boolean(r.needs_review),
          figures_count: figs.length,
          exceptions_count: excs.length,
          record_kind: r.record_kind || "",
          record_id: r.record_id || null,
          reviewed_by: r.reviewed_by || "",
          created_at: r.created_at,
          updated_at: r.updated_at,
        };
      });
      const analysedFileIds = new Set(rows.map((r) => r.file_id));
      const allFiles = await ledger.db.all("SELECT id, name, mime, size, created_at FROM client_files WHERE client_id=? ORDER BY created_at DESC", client.id);
      const unanalysed_files = allFiles.filter((f) => !analysedFileIds.has(f.id));
      return json(res, 200, { client_id: client.id, documents, exceptions, unanalysed_files });
    }
    if (path === "/pbc-checklist" && req.method === "GET") {
      const client = await ledger.getClient(url.searchParams.get("client"));
      await assertClientAllowed(req, client.id);
      const fyEndParam = url.searchParams.get("fy_end") || "";
      const forceRescan = url.searchParams.get("rescan") === "1";
      const extractFn = async (f) => {
        const diskPath = join(fileDir, f.id);
        const mime = String(f.mime || "").toLowerCase();
        if (mime === "application/pdf" || String(f.name || "").toLowerCase().endsWith(".pdf")) {
          return extractPdfTextWithOcrAsync(diskPath, 6);
        }
        return { text: readFileSync(diskPath, "utf8").slice(0, 80000) };
      };
      const data = await computePbcChecklist(ledger, { clientId: client.id, fyEndParam, forceRescan, extractTextFn: extractFn });
      return json(res, 200, data);
    }
    if (path === "/pbc-checklist/item" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      const itemKey = String(body.item_key || "").trim();
      if (!itemKey) return json(res, 400, { error: "item_key is required" });
      const org = (await ledger.db.get("SELECT financial_year_end FROM org_settings WHERE client_id=?", client.id)) || {};
      const { fy_start, fy_end } = resolveFyRange(body.fy_end, org.financial_year_end || "03-31");
      const status = body.status === undefined ? undefined : String(body.status || "").trim();
      const note = body.note === undefined ? undefined : String(body.note || "").trim().slice(0, 500);
      await updatePbcItem(ledger.db, { clientId: client.id, fyStart: fy_start, fyEnd: fy_end, itemKey, status, note });
      await logActionAudit(client.id, "update_pbc_item", actor, `Updated PBC item ${itemKey} (FY ${fy_end}) -> ${status || "auto"}`);
      return json(res, 200, { ok: true, fy_start, fy_end, item_key: itemKey });
    }
    if (path === "/batch-jobs" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      const { job, reused } = await batchQueue.enqueue({
        clientId: client.id,
        kind: String(body.kind || "audit_auto_process"),
        bucketKey: String(body.bucket_key || "").trim(),
        bankAccount: String(body.bank_account || "1010"),
        sectionFilter: String(body.section_filter || "current"),
        actorName: actor.actorName || "",
      });
      if (!reused) await logActionAudit(client.id, "enqueue_batch_job", actor, `Queued background batch job ${job.id} (${job.kind})`);
      return json(res, 202, { ok: true, reused, job });
    }
    if (path === "/batch-jobs" && req.method === "GET") {
      const client = await ledger.getClient(url.searchParams.get("client"));
      await assertClientAllowed(req, client.id);
      const jobs = await batchQueue.listJobs(client.id, url.searchParams.get("limit") || 10);
      return json(res, 200, { client_id: client.id, jobs });
    }
    const batchJobCancelMatch = path.match(/^\/batch-jobs\/([a-f0-9-]{36})\/cancel$/);
    if (batchJobCancelMatch && req.method === "POST") {
      const job = await batchQueue.getJob(batchJobCancelMatch[1]);
      if (!job) return json(res, 404, { error: "Batch job not found" });
      await assertClientAllowed(req, job.client_id);
      const updated = await batchQueue.cancelJob(job.id);
      return json(res, 200, { ok: true, job: updated });
    }
    const batchJobMatch = path.match(/^\/batch-jobs\/([a-f0-9-]{36})$/);
    if (batchJobMatch && req.method === "GET") {
      const job = await batchQueue.getJob(batchJobMatch[1]);
      if (!job) return json(res, 404, { error: "Batch job not found" });
      await assertClientAllowed(req, job.client_id);
      return json(res, 200, { ok: true, job });
    }
    if (path === "/client-queries" && req.method === "GET") {
      const client = await ledger.getClient(url.searchParams.get("client"));
      await assertClientAllowed(req, client.id);
      const lang = url.searchParams.get("lang") === "en" ? "en" : "tc";
      const data = await buildClientQueryList(ledger, { clientId: client.id, lang });
      return json(res, 200, data);
    }
    if (path === "/client-queries/xlsx" && req.method === "GET") {
      const client = await ledger.getClient(url.searchParams.get("client"));
      await assertClientAllowed(req, client.id);
      const lang = url.searchParams.get("lang") === "en" ? "en" : "tc";
      const data = await buildClientQueryList(ledger, { clientId: client.id, lang });
      const xlsxBuf = buildQueryListXlsx(data, { lang });
      const safeName = String(client.name || "client").replace(/[^a-zA-Z0-9._-]+/g, "_");
      const todayStr = new Date().toISOString().slice(0, 10);
      res.writeHead(200, {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="Query_Exception_List_${safeName}_${todayStr}.xlsx"`,
        "cache-control": "no-store",
      });
      return res.end(xlsxBuf);
    }
    if (path === "/hk-statpack" && req.method === "GET") {
      const client = await ledger.getClient(url.searchParams.get("client"));
      await assertClientAllowed(req, client.id);
      const pack = await computeHkStatPack(ledger, {
        client: client.id,
        from: url.searchParams.get("from") || undefined,
        to: url.searchParams.get("to") || undefined,
      });
      return json(res, 200, pack);
    }
    if (path === "/hk-statpack/meta" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      const meta = await saveHkStatPackMeta(ledger.db, client.id, body.meta || body);
      await logActionAudit(client.id, "update_hk_statpack_meta", actor, `Updated HKSAR statutory & BIR51 settings for ${client.name}`);
      return json(res, 200, { ok: true, meta });
    }
    if (path === "/hk-statpack/pdf" && req.method === "GET") {
      const client = await ledger.getClient(url.searchParams.get("client"));
      await assertClientAllowed(req, client.id);
      const pack = await computeHkStatPack(ledger, {
        client: client.id,
        from: url.searchParams.get("from") || undefined,
        to: url.searchParams.get("to") || undefined,
      });
      const pdf = await buildHkStatPackPdf(pack);
      const safeName = String(client.name || "client").replace(/[^a-zA-Z0-9._-]+/g, "_");
      res.writeHead(200, {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="Draft_HK_StatPack_${safeName}_${pack.period.to}.pdf"`,
        "cache-control": "no-store",
      });
      return res.end(pdf);
    }
    if (path === "/hk-statpack/docx-template/status" && req.method === "GET") {
      const tplMeta = await getOpsSetting(ledger.db, "hk_docx_template_meta", null);
      let exists = false;
      const tplPath = join(fileDir, "firm_audit_report_template.docx");
      try { exists = Boolean(tplMeta && readFileSync(tplPath).length > 0); } catch { exists = false; }
      return json(res, 200, {
        has_custom_template: exists,
        filename: exists ? (tplMeta?.filename || "firm_audit_report_template.docx") : "",
        uploaded_at: exists ? (tplMeta?.uploaded_at || "") : "",
        placeholders: SUPPORTED_PLACEHOLDERS,
      });
    }
    if (path === "/hk-statpack/docx-template" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const rawBuf = await readBodyBuf(req, 15 * 1024 * 1024);
      if (!rawBuf || rawBuf.length < 100) return json(res, 400, { error: "Uploaded .docx template is empty or invalid" });
      // Validate .docx integrity by running a dry placeholder injection
      injectDocxTemplate(rawBuf, {});
      const name = String(url.searchParams.get("name") || "firm_audit_report_template.docx").slice(0, 120);
      const tplPath = join(fileDir, "firm_audit_report_template.docx");
      writeFileSync(tplPath, rawBuf, { mode: 0o600 });
      const meta = { filename: name, size: rawBuf.length, uploaded_at: new Date().toISOString(), uploaded_by: actor.actorName || "" };
      await saveOpsSetting(ledger.db, "hk_docx_template_meta", meta);
      await logActionAudit(null, "upload_docx_template", actor, `Uploaded custom firm .docx audit report template: ${name}`);
      return json(res, 200, { ok: true, ...meta });
    }
    if (path === "/hk-statpack/docx-template" && req.method === "DELETE") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const tplPath = join(fileDir, "firm_audit_report_template.docx");
      try { unlinkSync(tplPath); } catch {}
      await saveOpsSetting(ledger.db, "hk_docx_template_meta", null);
      await logActionAudit(null, "delete_docx_template", actor, "Reset audit report .docx template to default HK SME-FRS template");
      return json(res, 200, { ok: true });
    }
    if (path === "/hk-statpack/docx-template/starter" && req.method === "GET") {
      const buf = buildDefaultAuditReportDocx(null);
      res.writeHead(200, {
        "content-type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "content-disposition": 'attachment; filename="HK_SME_FRS_Audit_Report_Template.docx"',
        "cache-control": "no-store",
      });
      return res.end(buf);
    }
    if (path === "/hk-statpack/docx" && req.method === "GET") {
      const client = await ledger.getClient(url.searchParams.get("client"));
      await assertClientAllowed(req, client.id);
      const pack = await computeHkStatPack(ledger, {
        client: client.id,
        from: url.searchParams.get("from") || undefined,
        to: url.searchParams.get("to") || undefined,
      });
      const placeholders = buildPlaceholderMap(pack);
      const tplPath = join(fileDir, "firm_audit_report_template.docx");
      let docxBuf;
      try {
        const customTpl = readFileSync(tplPath);
        docxBuf = injectDocxTemplate(customTpl, placeholders);
      } catch {
        docxBuf = buildDefaultAuditReportDocx(placeholders);
      }
      const safeName = String(client.name || "client").replace(/[^a-zA-Z0-9._-]+/g, "_");
      res.writeHead(200, {
        "content-type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "content-disposition": `attachment; filename="Draft_Audit_Report_${safeName}_${pack.period.to}.docx"`,
        "cache-control": "no-store",
      });
      return res.end(docxBuf);
    }
    if (path === "/bank-statement/parse" && req.method === "POST") {
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      let rawText = String(body.text || "");
      let filename = String(body.filename || "statement.pdf");
      let ocrUsed = false;
      let pages = 1;
      if (body.file_id) {
        const f = await ledger.db.get("SELECT id,client_id,name,mime FROM client_files WHERE id=?", body.file_id);
        if (!f) return json(res, 404, { error: "File not found" });
        await assertFileAllowed(req, f);
        if (Number(f.client_id) !== Number(client.id)) return json(res, 400, { error: "File belongs to a different client" });
        filename = f.name;
        const diskPath = join(fileDir, f.id);
        const mime = String(f.mime || "").toLowerCase();
        if (mime === "application/pdf" || filename.toLowerCase().endsWith(".pdf")) {
          const ex = await extractPdfTextWithOcrAsync(diskPath, 10);
          rawText = ex.text;
          ocrUsed = ex.ocrUsed;
          pages = ex.pages;
        } else {
          rawText = readFileSync(diskPath, "utf8").slice(0, 80000);
        }
      }
      const parsed = parseBankStatementText(rawText, filename);
      return json(res, 200, { ok: true, file_id: body.file_id || null, filename, pages, ocr_used: ocrUsed, ...parsed });
    }
    if (path === "/bank-statement/ai-analyze" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      if (!body.file_id) return json(res, 400, { error: "file_id is required" });

      const f = await ledger.db.get("SELECT id,client_id,name,mime FROM client_files WHERE id=?", body.file_id);
      if (!f) return json(res, 404, { error: "File not found" });
      await assertFileAllowed(req, f);
      if (Number(f.client_id) !== Number(client.id)) return json(res, 400, { error: "File belongs to a different client" });

      const filename = f.name;
      const diskPath = join(fileDir, f.id);
      const mime = String(f.mime || "").toLowerCase();
      let rawText = "";
      let ocrUsed = false;
      let pages = 1;
      if (mime === "application/pdf" || filename.toLowerCase().endsWith(".pdf")) {
        const ex = await extractPdfTextWithOcrAsync(diskPath, 10);
        rawText = ex.text;
        ocrUsed = ex.ocrUsed;
        pages = ex.pages;
      } else {
        rawText = readFileSync(diskPath, "utf8").slice(0, 80000);
      }

      const parsed = parseBankStatementText(rawText, filename);
      const accountKey = String(body.account_key || "").trim();
      const secs = Array.isArray(parsed.sections) ? parsed.sections : [];
      let chosenSection = parsed;
      if (secs.length) {
        const keyLow = accountKey.toLowerCase();
        chosenSection =
          secs.find((s) => s.name && (keyLow.includes(String(s.name).toLowerCase()) || String(s.name).toLowerCase().includes(keyLow))) ||
          (keyLow.includes("saving") ? secs.find((s) => /saving/i.test(String(s.name || ""))) : null) ||
          (keyLow.includes("current") ? secs.find((s) => /current/i.test(String(s.name || ""))) : null) ||
          secs[0];
      }

      const lines = Array.isArray(chosenSection.lines) ? chosenSection.lines : (parsed.lines || []);
      const txnTypes = Array.isArray(body.txn_types) && body.txn_types.length
        ? body.txn_types.map((t) => ({ id: String(t.id || ""), label: String(t.label || t.label_tc || t.id || "") })).filter((t) => t.id)
        : [
            { id: "bank_transfer", label: "Bank Transfer / FPS" },
            { id: "cheque", label: "Cheque" },
            { id: "cash", label: "Cash / ATM" },
            { id: "bank_charges", label: "Bank Charges / Fees" },
            { id: "bank_interest", label: "Bank Interest" },
            { id: "payroll_mpf", label: "Payroll / MPF" },
            { id: "rent_utilities", label: "Rent & Utilities" },
            { id: "loan_financing", label: "Loan / Financing" },
            { id: "tax_statutory", label: "Tax / Statutory" },
            { id: "director_rp", label: "Director / Related Party" },
            { id: "sales_receipt", label: "Sales / Receipt" },
            { id: "operating_expense", label: "Operating Expense" },
          ];
      const allowedTypeIds = new Set(txnTypes.map((t) => t.id));
      const relatedParties = Array.isArray(body.related_parties) ? body.related_parties.map((x) => String(x || "").trim()).filter(Boolean) : [];
      const lang = body.lang === "en" ? "en" : "tc";

      const compactRows = lines.slice(0, 120).map((l, idx) => ({
        i: idx,
        date: l.date || "",
        details: String(l.description || "").slice(0, 180),
        ref: l.reference || "",
        deposit: Number(l.money_in) || 0,
        withdrawal: Number(l.money_out) || 0,
        balance: l.balance ?? null,
      }));

      const prompt = [
        "You are a Hong Kong CPA audit senior analyzing ONE monthly bank statement for audit working papers.",
        `Client: ${client.name} (${client.currency || "HKD"})`,
        `Statement File: ${filename}`,
        accountKey ? `Account: ${accountKey}` : "",
        `Opening Balance: ${chosenSection.opening_balance ?? "N/A"}, Total Deposit: ${chosenSection.total_in ?? 0}, Total Withdrawal: ${chosenSection.total_out ?? 0}, Closing Balance: ${chosenSection.closing_balance ?? "N/A"}`,
        relatedParties.length ? `Directors / Related-Party Watchlist: ${relatedParties.join(", ")}` : "",
        "",
        "Allowed Transaction Type IDs (pick ONLY from these exact IDs):",
        JSON.stringify(txnTypes),
        "",
        "Transactions to analyze (index i = 0..N-1):",
        JSON.stringify(compactRows),
        "",
        "Return STRICT JSON ONLY (no markdown fences, no commentary outside JSON) with this exact schema:",
        "{",
        `  "summary": "1-2 sentence audit summary in ${lang === "tc" ? "Traditional Chinese (Hong Kong accounting terms)" : "English"}",`,
        '  "rows": [',
        "    {",
        '      "i": 0,',
        '      "type_id": "exact_id_from_allowed_list",',
        '      "attention": false,',
        '      "reason": "short reason ONLY if attention=true (e.g. round-sum transfer, related party, director transfer, unusual large amount, unclear counterparty)",',
        '      "is_income": false,',
        '      "is_expense": false',
        "    }",
        "  ]",
        "}",
        "Rules:",
        "- Include every index i from the transactions list.",
        "- Set is_income=true ONLY for deposits that appear to be operating/taxable revenue or interest (NOT inter-account transfers, director injections, or loans).",
        "- Set is_expense=true ONLY for withdrawals that appear to be operating expenses or bank charges (NOT inter-account transfers, director drawings, or loan principal repayments).",
        "- Set attention=true for director/related-party transfers, large round-sum transfers, cash withdrawals, unclear descriptions, or items requiring vouching.",
      ].filter(Boolean).join("\n");

      const llmRes = await callConnectedTextLlm(ledger.db, { prompt, timeoutMs: 120000 });
      const rawOut = String(llmRes.text || "").trim();
      let aiJson = null;
      try {
        const cleaned = rawOut.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
        const firstBrace = cleaned.indexOf("{");
        const lastBrace = cleaned.lastIndexOf("}");
        aiJson = JSON.parse(firstBrace >= 0 && lastBrace > firstBrace ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned);
      } catch (parseErr) {
        throw new Error("AI returned invalid JSON format. Please try again.");
      }

      const aiRows = (Array.isArray(aiJson?.rows) ? aiJson.rows : []).map((r) => ({
        i: Number(r.i),
        type_id: allowedTypeIds.has(String(r.type_id || "")) ? String(r.type_id) : "",
        attention: Boolean(r.attention),
        reason: String(r.reason || "").trim().slice(0, 240),
        is_income: Boolean(r.is_income),
        is_expense: Boolean(r.is_expense),
      })).filter((r) => Number.isInteger(r.i) && r.i >= 0 && r.i < lines.length);

      await logActionAudit(client.id, "ai_analyze_bank_statement", actor, `AI analyzed ${filename} (${lines.length} lines, model ${llmRes.model})`);
      return json(res, 200, {
        ok: true,
        file_id: f.id,
        filename,
        pages,
        ocr_used: ocrUsed,
        model: llmRes.model,
        provider: llmRes.provider,
        summary: String(aiJson?.summary || "").trim(),
        ai_rows: aiRows,
        opening_balance: chosenSection.opening_balance ?? null,
        closing_balance: chosenSection.closing_balance ?? null,
        total_in: chosenSection.total_in ?? 0,
        total_out: chosenSection.total_out ?? 0,
        lines,
        parsed,
      });
    }
    if (path === "/audit/loan-signals" && req.method === "GET") {
      const client = await ledger.getClient(url.searchParams.get("client"));
      await assertClientAllowed(req, client.id);
      const forceRescan = url.searchParams.get("rescan") === "1";

      const LOAN_RE = /\b(LOAN|REPAYMENT|INSTALMENT|INSTALLMENT|PRINCIPAL|MORTGAGE|SME|SFGS|100%\s*SME|FINANCING|HIRE\s*PURCHASE|HP\s*INST|FINANCE\s*LEASE|CREDIT\s*FACILITY|FACILITY\s*FEE|LOAN\s*INT(?:EREST)?|OVERDRAFT|TERM\s*LOAN|REVOLVING|DRAWDOWN|GUARANTEE\s*FEE|贷款|貸款|還款|按揭|融資|分期|本金|透支)\b/i;
      const classifyLoanItem = (desc, dep, wd) => {
        const d = String(desc || "");
        if (/loan\s*int|int(?:erest)?\s*(?:repay|paid|charge|debit)|利息/i.test(d)) {
          return { kind_en: "Loan Interest", kind_tc: "貸款利息", proof_en: "Loan interest advice & repayment schedule", proof_tc: "貸款利息通知書及還款時間表" };
        }
        if (/sme|sfgs|100%|guarantee\s*fee|中小企|百分百/i.test(d)) {
          return { kind_en: "SME Financing", kind_tc: "中小企融資擔保", proof_en: "SME 100% Guarantee Loan statement & facility letter", proof_tc: "百分百擔保特惠貸款月結單及授信函" };
        }
        if (/mortgage|hire\s*purchase|hp\s*inst|finance\s*lease|按揭|租購|租賃/i.test(d)) {
          return { kind_en: "Mortgage / Lease", kind_tc: "按揭 / 租賃", proof_en: "Mortgage / hire purchase agreement & schedule", proof_tc: "按揭 / 租購協議及還款表" };
        }
        if (dep > 0 || /drawdown|disbursement|放款|提取貸款/i.test(d)) {
          return { kind_en: "Loan Drawdown", kind_tc: "貸款提取 (入賬)", proof_en: "Loan facility letter & drawdown confirmation", proof_tc: "貸款授信函及放款確認書" };
        }
        if (/principal|repay|instalment|installment|還款|本金|分期/i.test(d)) {
          return { kind_en: "Loan Repayment", kind_tc: "貸款還款 / 本金", proof_en: "Loan repayment schedule (principal/interest split)", proof_tc: "貸款還款時間表（本金與利息分拆）" };
        }
        if (/facility\s*fee|credit\s*facility|overdraft|term\s*loan|revolving|透支/i.test(d)) {
          return { kind_en: "Facility / Overdraft", kind_tc: "授信 / 透支", proof_en: "Bank facility letter & year-end balance confirmation", proof_tc: "銀行授信函及年結日餘額確認書" };
        }
        return { kind_en: "Loan / Financing", kind_tc: "貸款 / 融資", proof_en: "Loan statement or repayment schedule", proof_tc: "貸款月結單或還款時間表" };
      };
      const extractLoanRef = (desc) => {
        const m = String(desc || "").match(/\b(\d{3}-\d{6}-\d{3}|\d{9,14})\b/);
        return m ? m[1] : "";
      };

      // Find all client bank statement PDFs
      const extractFn = async (f) => {
        const diskPath = join(fileDir, f.id);
        const mime = String(f.mime || "").toLowerCase();
        if (mime === "application/pdf" || String(f.name || "").toLowerCase().endsWith(".pdf")) {
          return extractPdfTextWithOcrAsync(diskPath, 6);
        }
        return { text: readFileSync(diskPath, "utf8").slice(0, 80000) };
      };
      const pbc = await computePbcChecklist(ledger, { clientId: client.id, extractTextFn: extractFn }).catch(() => ({ bank_continuity: { accounts: [] } }));
      const uniqueFiles = new Map();
      for (const acc of pbc.bank_continuity?.accounts || []) {
        for (const m of acc.timeline || []) {
          if (m.file_id && !uniqueFiles.has(m.file_id)) {
            uniqueFiles.set(m.file_id, { file_id: m.file_id, file_name: m.file_name || "", ym: m.ym || "" });
          }
        }
      }

      const fileIdsSig = [...uniqueFiles.keys()].sort().join(",");
      if (!globalThis.__jbLoanSignalsCache) globalThis.__jbLoanSignalsCache = new Map();
      const cacheEntry = globalThis.__jbLoanSignalsCache.get(String(client.id));
      if (!forceRescan && cacheEntry && cacheEntry.sig === fileIdsSig && Date.now() - cacheEntry.ts < 120_000) {
        return json(res, 200, cacheEntry.data);
      }

      const items = [];
      const seenKeys = new Set();
      const facilityRefs = new Set();

      // 1. Scan uploaded bank statement PDFs
      for (const meta of uniqueFiles.values()) {
        try {
          const f = await ledger.db.get("SELECT id,name,mime FROM client_files WHERE id=? AND client_id=?", meta.file_id, client.id);
          if (!f) continue;
          const ex = await extractFn(f);
          const parsed = parseBankStatementText(ex.text || "", f.name);
          const secs = Array.isArray(parsed.sections) && parsed.sections.length ? parsed.sections : [{ name: parsed.bank_name || "Bank Statement", lines: parsed.lines || [] }];
          for (const sec of secs) {
            for (const l of sec.lines || []) {
              const desc = String(l.description || "");
              const match = LOAN_RE.exec(desc);
              if (!match) continue;
              const dep = Number(l.money_in) || 0;
              const wd = Number(l.money_out) || 0;
              const dedupKey = `${l.date || ""}|${desc.toLowerCase().slice(0, 80)}|${dep.toFixed(2)}|${wd.toFixed(2)}`;
              if (seenKeys.has(dedupKey)) continue;
              seenKeys.add(dedupKey);
              const cls = classifyLoanItem(desc, dep, wd);
              const refNo = extractLoanRef(desc);
              if (refNo) facilityRefs.add(refNo);
              items.push({
                date: l.date || "",
                ym: meta.ym || (l.date ? String(l.date).slice(0, 7) : ""),
                account: sec.name || parsed.bank_name || "",
                file_id: f.id,
                file_name: f.name,
                description: desc,
                reference: l.reference || refNo || "",
                loan_ref: refNo,
                deposit: dep,
                withdrawal: wd,
                matched_keyword: match[0],
                source: "pdf",
                ...cls,
              });
            }
          }
        } catch {}
      }

      // 2. Also scan imported bank_statement_lines in PostgreSQL
      const dbLines = await ledger.db.all(
        `SELECT b.date, b.description, b.reference, b.money_in, b.money_out, a.name AS account_name, a.code AS account_code
         FROM bank_statement_lines b LEFT JOIN accounts a ON a.id = b.bank_account_id
         WHERE b.client_id = ? ORDER BY b.date DESC, b.id DESC LIMIT 2000`,
        client.id
      ).catch(() => []);
      for (const l of dbLines) {
        const desc = String(l.description || "");
        const match = LOAN_RE.exec(desc);
        if (!match) continue;
        const dep = Math.round((Number(l.money_in) || 0)) / 100;
        const wd = Math.round((Number(l.money_out) || 0)) / 100;
        const dedupKey = `${l.date || ""}|${desc.toLowerCase().slice(0, 80)}|${dep.toFixed(2)}|${wd.toFixed(2)}`;
        if (seenKeys.has(dedupKey)) continue;
        seenKeys.add(dedupKey);
        const cls = classifyLoanItem(desc, dep, wd);
        const refNo = extractLoanRef(desc);
        if (refNo) facilityRefs.add(refNo);
        items.push({
          date: l.date || "",
          ym: l.date ? String(l.date).slice(0, 7) : "",
          account: l.account_name ? `${l.account_code || ""} ${l.account_name}`.trim() : "Imported Bank Line",
          file_id: null,
          file_name: "",
          description: desc,
          reference: l.reference || refNo || "",
          loan_ref: refNo,
          deposit: dep,
          withdrawal: wd,
          matched_keyword: match[0],
          source: "imported",
          ...cls,
        });
      }

      items.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
      const totalDrawdown = Math.round(items.reduce((s, r) => s + (r.deposit || 0), 0) * 100) / 100;
      const totalRepayment = Math.round(items.reduce((s, r) => s + (r.withdrawal || 0), 0) * 100) / 100;
      const payload = {
        ok: true,
        scanned_files: uniqueFiles.size,
        facility_refs: [...facilityRefs],
        total_drawdown: totalDrawdown,
        total_repayment: totalRepayment,
        items,
      };
      globalThis.__jbLoanSignalsCache.set(String(client.id), { sig: fileIdsSig, ts: Date.now(), data: payload });
      return json(res, 200, payload);
    }
    const readAuditReports = async (clientId) => {
      const raw = await getOpsSetting(ledger.db, `audit_reports:${clientId}`, { items: [] });
      if (Array.isArray(raw)) return raw;
      if (Array.isArray(raw?.items)) return raw.items;
      // Recover if previously saved as a bare array (getOpsSetting spreads arrays into { "0": ..., "1": ... })
      const vals = Object.keys(raw || {}).filter((k) => /^\d+$/.test(k)).sort((a, b) => Number(a) - Number(b)).map((k) => raw[k]).filter((v) => v && v.id && v.file_id);
      return vals;
    };
    if (path === "/audit/reports" && req.method === "GET") {
      const client = await ledger.getClient(url.searchParams.get("client"));
      await assertClientAllowed(req, client.id);
      const list = await readAuditReports(client.id);
      return json(res, 200, { ok: true, reports: list });
    }
    if (path === "/audit/generate-report" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);

      const from = String(body.from || "").trim();
      const to = String(body.to || "").trim();
      const reportDate = String(body.report_date || new Date().toISOString().slice(0, 10)).trim();
      const auditorFirm = String(body.auditor_firm || "").trim();
      const auditorCert = String(body.auditor_cert || "").trim();
      const isDraft = body.is_draft !== false;

      const [pack, statutory] = await Promise.all([
        computeHkStatPack(ledger, { client: client.id, from: from || undefined, to: to || undefined }),
        getStatutoryDocs(ledger, client.id),
      ]);

      const list = await readAuditReports(client.id);
      const nextVer = list.reduce((mx, r) => Math.max(mx, Number(r.version) || 0), 0) + 1;

      const pdfBuf = await buildDraftAuditReportPdf({
        pack,
        statutory,
        options: { from, to, report_date: reportDate, auditor_firm: auditorFirm, auditor_cert: auditorCert, is_draft: isDraft },
      });

      const fyeYear = String((pack.period?.to || to || "2026")).slice(2, 4);
      const safeCo = String(statutory.company_name_en || client.name || "Company")
        .replace(/[^A-Za-z0-9\s-]/g, "")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 40) || "Company";
      const fileName = `${safeCo} FS FY${fyeYear} v${nextVer}${isDraft ? " (Draft)" : ""}.pdf`;

      // Ensure "07_審計報告 (Audit Reports)" folder exists
      const folderName = "07_審計報告 (Audit Reports)";
      let folder = await ledger.db.get("SELECT id FROM file_folders WHERE client_id=? AND name=? AND parent_id IS NULL LIMIT 1", client.id, folderName);
      if (!folder) {
        const fid = randomUUID();
        await ledger.db.run("INSERT INTO file_folders(id,client_id,name,parent_id) VALUES(?,?,?,NULL)", fid, client.id, folderName);
        folder = { id: fid };
      }

      const fileId = randomUUID();
      const sha256 = createHash("sha256").update(pdfBuf).digest("hex");
      writeFileSync(join(fileDir, fileId), pdfBuf, { mode: 0o600 });
      await ledger.db.run(
        "INSERT INTO client_files(id,client_id,name,mime,size,source,folder_id,sha256) VALUES(?,?,?,?,?,?,?,?)",
        fileId, client.id, fileName, "application/pdf", pdfBuf.length, "portal", folder.id, sha256
      );

      const record = {
        id: randomUUID(),
        version: nextVer,
        file_id: fileId,
        file_name: fileName,
        size: pdfBuf.length,
        period_from: pack.period?.from || from || "",
        period_to: pack.period?.to || to || "",
        report_date: reportDate,
        auditor_firm: auditorFirm || pack.company?.auditor_firm || "",
        auditor_cert: auditorCert,
        status: isDraft ? "draft" : "final",
        generated_by: actor.actorName || "user",
        generated_at: new Date().toISOString(),
      };
      const updated = [record, ...list];
      await saveOpsSetting(ledger.db, `audit_reports:${client.id}`, { items: updated });
      await logActionAudit(client.id, "generate_audit_report", actor, `Generated ${fileName} (FY ${record.period_from} to ${record.period_to})`);
      return json(res, 201, { ok: true, report: record, reports: updated });
    }
    if (path === "/audit/reports" && req.method === "DELETE") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      const reportId = String(body.id || "").trim();
      const list = await readAuditReports(client.id);
      const target = list.find((r) => r.id === reportId);
      const next = list.filter((r) => r.id !== reportId);
      await saveOpsSetting(ledger.db, `audit_reports:${client.id}`, { items: next });
      if (target?.file_id) {
        try { unlinkSync(join(fileDir, target.file_id)); } catch {}
        await ledger.db.run("DELETE FROM client_files WHERE id=? AND client_id=?", target.file_id, client.id).catch(() => {});
      }
      return json(res, 200, { ok: true, reports: next });
    }
    if (path === "/audit/report-data" && req.method === "GET") {
      const client = await ledger.getClient(url.searchParams.get("client"));
      await assertClientAllowed(req, client.id);
      const reportId = String(url.searchParams.get("id") || "").trim();
      const list = await readAuditReports(client.id);
      const report = list.find((r) => r.id === reportId);
      if (!report) return json(res, 404, { error: "Report not found" });
      const [pack, statutory] = await Promise.all([
        computeHkStatPack(ledger, { client: client.id, from: report.period_from || undefined, to: report.period_to || undefined }),
        getStatutoryDocs(ledger, client.id),
      ]);
      const model = resolveDraftReportModel({
        pack,
        statutory,
        options: {
          from: report.period_from,
          to: report.period_to,
          report_date: report.report_date,
          auditor_firm: report.auditor_firm,
          auditor_cert: report.auditor_cert,
          is_draft: report.status !== "final",
        },
        overrides: report.overrides || {},
      });
      return json(res, 200, { ok: true, report, model, currency: pack.currency || "HKD" });
    }
    if (path === "/audit/update-report" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      const reportId = String(body.id || "").trim();
      const overrides = body.overrides && typeof body.overrides === "object" ? body.overrides : {};
      const list = await readAuditReports(client.id);
      const idx = list.findIndex((r) => r.id === reportId);
      if (idx === -1) return json(res, 404, { error: "Report not found" });
      const target = list[idx];

      const [pack, statutory] = await Promise.all([
        computeHkStatPack(ledger, { client: client.id, from: target.period_from || undefined, to: overrides.period_to || target.period_to || undefined }),
        getStatutoryDocs(ledger, client.id),
      ]);

      const pdfBuf = await buildDraftAuditReportPdf({
        pack,
        statutory,
        options: {
          from: target.period_from,
          to: overrides.period_to || target.period_to,
          report_date: overrides.report_date || target.report_date,
          auditor_firm: overrides.auditor_firm || target.auditor_firm,
          auditor_cert: overrides.auditor_cert ?? target.auditor_cert,
          is_draft: overrides.is_draft !== undefined ? Boolean(overrides.is_draft) : target.status !== "final",
        },
        overrides,
      });

      const sha256 = createHash("sha256").update(pdfBuf).digest("hex");
      writeFileSync(join(fileDir, target.file_id), pdfBuf, { mode: 0o600 });
      await ledger.db.run("UPDATE client_files SET size=?, sha256=? WHERE id=? AND client_id=?", pdfBuf.length, sha256, target.file_id, client.id);

      const updatedRecord = {
        ...target,
        size: pdfBuf.length,
        period_to: overrides.period_to || target.period_to,
        report_date: overrides.report_date || target.report_date,
        auditor_firm: overrides.auditor_firm || target.auditor_firm,
        auditor_cert: overrides.auditor_cert ?? target.auditor_cert,
        status: overrides.is_draft === false ? "final" : "draft",
        overrides,
        updated_at: new Date().toISOString(),
      };
      const next = [...list];
      next[idx] = updatedRecord;
      await saveOpsSetting(ledger.db, `audit_reports:${client.id}`, { items: next });
      await logActionAudit(client.id, "update_audit_report", actor, `Updated & rebuilt ${updatedRecord.file_name}`);
      return json(res, 200, { ok: true, report: updatedRecord, reports: next });
    }
    if (path === "/bank-statement/import" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      const bankAccount = String(body.bank_account || "").trim();
      if (!bankAccount) return json(res, 400, { error: "bank_account is required" });
      const lines = Array.isArray(body.lines) ? body.lines : [];
      if (!lines.length) return json(res, 400, { error: "No statement lines selected for import" });
      const result = await callTool(ledger, "add_bank_statement_lines", {
        client: client.id,
        bank_account: bankAccount,
        lines: lines.map((l) => ({
          date: l.date,
          description: l.description || "",
          reference: l.reference || "",
          money_in: Number(l.money_in || 0) || undefined,
          money_out: Number(l.money_out || 0) || undefined,
        })),
        allow_duplicates: Boolean(body.allow_duplicates),
      });
      await logActionAudit(client.id, "import_bank_statement_pdf", actor, `Imported ${result.added} statement line(s) (${result.skipped_duplicates} skipped) into ${bankAccount}${body.filename ? ` from ${body.filename}` : ""}`);
      return json(res, 200, { ok: true, ...result });
    }
    if (path === "/bank-statement/batch-import" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      const bankAccount = String(body.bank_account || "").trim();
      if (!bankAccount) return json(res, 400, { error: "bank_account is required" });
      const fileIds = Array.isArray(body.file_ids) ? body.file_ids.map(String).filter(Boolean) : [];
      if (!fileIds.length) return json(res, 400, { error: "Select at least one PDF file" });
      const secFilter = String(body.section_filter || "all").toLowerCase();
      const results = [];
      let totalAdded = 0, totalSkipped = 0, totalLines = 0;

      for (const fid of fileIds) {
        const f = await ledger.db.get("SELECT id,client_id,name,mime FROM client_files WHERE id=?", fid);
        if (!f || Number(f.client_id) !== Number(client.id)) {
          results.push({ file_id: fid, file_name: f?.name || fid, error: "File not found for this client", added: 0, skipped_duplicates: 0, lines_found: 0 });
          continue;
        }
        try {
          await assertFileAllowed(req, f);
          const diskPath = join(fileDir, f.id);
          const ex = await extractPdfTextWithOcrAsync(diskPath, 10);
          const parsed = parseBankStatementText(ex.text, f.name);
          const secs = Array.isArray(parsed.sections) && parsed.sections.length ? parsed.sections : [{ name: "Main", lines: parsed.lines || [], balanced: parsed.balanced, variance: parsed.variance }];
          let chosenLines = [];
          for (const sec of secs) {
            const sname = String(sec.name || "").toLowerCase();
            if (secFilter === "current" && !/current|cheque|checking|往來/.test(sname) && secs.length > 1) continue;
            if (secFilter === "savings" && !/saving|儲蓄/.test(sname) && secs.length > 1) continue;
            chosenLines = chosenLines.concat(sec.lines || []);
          }
          totalLines += chosenLines.length;
          if (!chosenLines.length) {
            results.push({ file_id: fid, file_name: f.name, lines_found: 0, added: 0, skipped_duplicates: 0, balanced: parsed.balanced, note: "No matching transaction rows" });
            continue;
          }
          const imp = await callTool(ledger, "add_bank_statement_lines", {
            client: client.id,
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
          totalAdded += Number(imp.added || 0);
          totalSkipped += Number(imp.skipped_duplicates || 0);
          results.push({
            file_id: fid,
            file_name: f.name,
            lines_found: chosenLines.length,
            added: Number(imp.added || 0),
            skipped_duplicates: Number(imp.skipped_duplicates || 0),
            balanced: parsed.balanced,
          });
        } catch (e) {
          results.push({ file_id: fid, file_name: f.name, lines_found: 0, added: 0, skipped_duplicates: 0, error: e.message || String(e) });
        }
      }
      await logActionAudit(client.id, "batch_import_bank_pdf", actor, `Batch imported ${totalAdded} line(s) (${totalSkipped} duplicates skipped) from ${fileIds.length} PDF(s) into ${bankAccount}`);
      return json(res, 200, { ok: true, files_processed: results.length, total_lines: totalLines, total_added: totalAdded, total_skipped: totalSkipped, results });
    }
    if (path === "/bank-statement/auto-post/preview" && req.method === "POST") {
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      const bankrec = new BankRec(ledger);
      const rulesEngine = new BankRules(ledger, bankrec);
      const auditRules = await getOpsSetting(ledger.db, `audit_rules:${client.id}`, DEFAULT_AUDIT_RULES);
      const data = await previewBulkBankAutoPost(ledger, bankrec, rulesEngine, {
        clientId: client.id,
        bankAccount: String(body.bank_account || "1010"),
        from: String(body.from || ""),
        to: String(body.to || ""),
        defaultInAccount: String(body.default_in_account || "4000"),
        defaultOutAccount: String(body.default_out_account || "5300"),
        auditRules,
      });
      return json(res, 200, data);
    }
    if (path === "/bank-statement/auto-post/execute" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      const bankAccount = String(body.bank_account || "1010");
      const items = Array.isArray(body.items) ? body.items : [];
      if (!items.length) return json(res, 400, { error: "No statement lines selected to auto-post" });
      const bankrec = new BankRec(ledger);
      const result = await executeBulkBankAutoPost(ledger, bankrec, {
        clientId: client.id,
        bankAccount,
        items,
      });
      await logActionAudit(client.id, "bulk_bank_auto_post", actor, `Auto-posted ${result.posted_count} bank line(s) (${result.flagged_count} flagged [待核實], ${result.skipped_count} skipped) on ${bankAccount}`);
      return json(res, 200, result);
    }
    if (path === "/clients/auto-create-from-doc" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const name = String(url.searchParams.get("name") || "company-doc").replace(/[\\/\x00-\x1f]/g, "_").slice(0, 180);
      const chunks = []; let size = 0;
      for await (const chunk of req) { size += chunk.length; if (size > 20 * 1024 * 1024) return json(res, 413, { error: "File exceeds 20 MB" }); chunks.push(chunk); }
      if (!size) return json(res, 400, { error: "File is empty" });
      const buf = Buffer.concat(chunks);
      const sha256 = createHash("sha256").update(buf).digest("hex");
      const id = randomUUID();
      const mime = String(req.headers["content-type"] || "application/octet-stream").slice(0, 100);
      const diskPath = join(fileDir, id);
      writeFileSync(diskPath, buf, { mode: 0o600 });

      let rawText = "", engine = "";
      try {
        const ex = await extractDocumentTextSmart(ledger.db, { diskPath, filename: name, mime, maxPages: 2 });
        rawText = String(ex.text || "");
        engine = ex.engine || "";
      } catch {}

      // Extract HK legal company name from BR / CI / NAR1 / Audited FS text
      const extractCompanyName = (txt, fallbackFile) => {
        const lines = String(txt || "").split(/\r?\n/).map((l) => l.replace(/[*`#>|]/g, " ").replace(/\s+/g, " ").trim()).filter(Boolean);
        // 1. Look for explicit English HK company name ending in LIMITED / LTD
        for (const l of lines) {
          const m = l.match(/([A-Z][A-Za-z0-9&.,'\-\s]{2,90}?(?:CO\.?,?\s*)?(?:LIMITED|LTD\.?))\b/);
          if (m && !/^(THE|INDEPENDENT|HONG KONG|BANK OF CHINA|HONGKONG AND SHANGHAI|COMPANIES REGISTRY|INLAND REVENUE)/i.test(m[1].trim())) {
            const candidate = m[1].replace(/\s+/g, " ").trim();
            if (candidate.length >= 6 && candidate.length <= 100) return candidate;
          }
        }
        // 2. Look for Traditional Chinese company name ending in 有限公司
        for (const l of lines) {
          const m = l.match(/([\u4e00-\u9fffA-Za-z0-9（）()]{2,40}有限公司)/);
          if (m && !/香港上海滙豐銀行|中國銀行|恒生銀行|渣打銀行|星展銀行/.test(m[1])) {
            return m[1].trim();
          }
        }
        // 3. Fallback to cleaned filename
        return String(fallbackFile || "New Client").replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 80) || "New Client";
      };

      const companyName = extractCompanyName(rawText, name);
      const brMatch = rawText.match(/(?:Business Registration|商業登記)[^\n]{0,40}?(\d{8})/i);
      const crMatch = rawText.match(/(?:Company Number|No\.|公司編號|CR\s*No)[^\n]{0,25}?(\d{6,8})/i);

      // Reuse existing client if same name already exists, otherwise create new HKD client
      let clientRow = await ledger.db.get("SELECT id, name, currency FROM clients WHERE LOWER(name)=LOWER(?) LIMIT 1", companyName);
      let createdNew = false;
      if (!clientRow) {
        clientRow = await ledger.createClient(companyName, "HKD", true);
        createdNew = true;
      }

      // Ensure 01_法定公司文件 (Statutory) folder exists & save file into it
      const statFolderName = "01_法定公司文件 (Statutory)";
      let folderRow = await ledger.db.get("SELECT id, name FROM file_folders WHERE client_id=? AND parent_id IS NULL AND name=?", clientRow.id, statFolderName);
      if (!folderRow) {
        const fid = randomUUID();
        await ledger.db.run("INSERT INTO file_folders(id, name, parent_id, client_id) VALUES(?, ?, NULL, ?)", fid, statFolderName, clientRow.id);
        folderRow = { id: fid, name: statFolderName };
      }

      try {
        await ledger.db.run(
          "INSERT INTO client_files(id,client_id,name,mime,size,source,contact_id,folder_id,sha256) VALUES(?,?,?,?,?,'portal',NULL,?,?)",
          id, clientRow.id, name, mime, size, folderRow.id, sha256
        );
      } catch (error) {
        unlinkSync(diskPath);
        throw error;
      }

      const metaPatch = { legal_name: companyName };
      if (brMatch) metaPatch.br_number = brMatch[1];
      if (crMatch) metaPatch.cr_number = crMatch[1];
      await saveHkStatPackMeta(ledger.db, clientRow.id, metaPatch).catch(() => {});

      await logActionAudit(clientRow.id, "auto_create_client_from_doc", actor, `${createdNew ? "Created" : "Matched"} client "${companyName}" from ${name}`);
      return json(res, 201, {
        ok: true,
        created_new: createdNew,
        client: { id: clientRow.id, name: clientRow.name, currency: clientRow.currency || "HKD" },
        extracted: { company_name: companyName, br_number: brMatch?.[1] || "", cr_number: crMatch?.[1] || "" },
        file: { id, name, folder_name: folderRow.name },
        engine,
      });
    }
    if (path === "/bills/scan-receipt" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const clientParam = url.searchParams.get("client");
      if (!clientParam) return json(res, 400, { error: "client is required" });
      const client = await ledger.getClient(clientParam);
      await assertClientAllowed(req, client.id);
      const name = String(url.searchParams.get("name") || "receipt").replace(/[\\/\x00-\x1f]/g, "_").slice(0, 180);
      const chunks = []; let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 20 * 1024 * 1024) return json(res, 413, { error: "File exceeds 20 MB" });
        chunks.push(chunk);
      }
      if (!size) return json(res, 400, { error: "File is empty" });
      const buf = Buffer.concat(chunks);
      const sha256 = createHash("sha256").update(buf).digest("hex");
      const id = randomUUID();
      const mime = String(req.headers["content-type"] || "application/octet-stream").slice(0, 100);
      const diskPath = join(fileDir, id);
      writeFileSync(diskPath, buf, { mode: 0o600 });

      // Archive original receipt under 04_費用及薪酬 (Expenses & Payroll)
      const expFolderName = "04_費用及薪酬 (Expenses & Payroll)";
      let folderRow = await ledger.db.get(
        "SELECT id, name FROM file_folders WHERE client_id=? AND parent_id IS NULL AND (name=? OR name LIKE '04_%') LIMIT 1",
        client.id, expFolderName
      );
      if (!folderRow) {
        const fid = randomUUID();
        await ledger.db.run("INSERT INTO file_folders(id, name, parent_id, client_id) VALUES(?, ?, NULL, ?)", fid, expFolderName, client.id);
        folderRow = { id: fid, name: expFolderName };
      }
      try {
        await ledger.db.run(
          "INSERT INTO client_files(id,client_id,name,mime,size,source,contact_id,folder_id,sha256) VALUES(?,?,?,?,?,'Bills AI Scanner',NULL,?,?)",
          id, client.id, name, mime, size, folderRow.id, sha256
        );
      } catch (err) {
        try { unlinkSync(diskPath); } catch {}
        throw err;
      }

      const RECEIPT_VISION_PROMPT = [
        "You are an expert Hong Kong CPA expense receipt & supplier bill OCR engine.",
        "Read this receipt / invoice / bill image carefully (Traditional Chinese, Simplified Chinese, or English).",
        "Extract: merchant/supplier name, transaction date (YYYY-MM-DD), receipt or invoice number, concise item/purpose description (e.g. 'Business dinner', 'Office supplies', 'Taxi fare'), currency code (default HKD if HK$ or $ in Hong Kong), final total amount paid/payable (numeric only, after tax/service charge), and expense category hint.",
        'At the very end of your response, add ONE final line starting with AUDIT_JSON: followed by a valid single-line JSON object: {"doc_type":"Expense Receipt","counterparty":"Merchant Name","doc_no":"Receipt/Bill No","doc_date":"YYYY-MM-DD","description":"Short item summary","category_hint":"meals_entertainment|office_supplies|rent|utilities|travel|professional_fees|it_software|marketing|general_expense","currency":"HKD","total_amount":0,"figures":[{"label":"Total","amount":0,"currency":"HKD"}]} (use numeric values without commas).',
      ].join(" ");

      let ex = { text: "", engine: "", structured: null, warning: "" };
      try {
        ex = await extractDocumentTextSmart(ledger.db, {
          diskPath,
          filename: name,
          mime,
          maxPages: 4,
          forceVision: true,
          disableTesseract: true,
          customPrompt: RECEIPT_VISION_PROMPT,
        });
      } catch (err) {
        ex = { text: "", engine: "error", structured: null, warning: err?.message || String(err) };
      }

      const s = (ex && ex.structured && typeof ex.structured === "object") ? ex.structured : {};
      const quick = extractQuickAuditSummary(ex.text || "", name, s);
      const rawDate = String(s.doc_date || quick?.doc_date || "").trim().slice(0, 10);
      const validDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : new Date().toISOString().slice(0, 10);
      const supplier = String(s.counterparty || quick?.counterparty || "").trim() || name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 80);
      const billNo = String(s.doc_no || quick?.doc_no || "").trim().slice(0, 60);
      const description = String(s.description || s.doc_type || quick?.doc_type || "Expense receipt").trim().slice(0, 200);
      const currency = String(s.currency || quick?.currency || client.currency || "HKD").trim().toUpperCase().slice(0, 6) || "HKD";
      const totalAmount = Number(s.total_amount || quick?.total_amount || 0) || 0;
      const hint = String(s.category_hint || "").toLowerCase();

      // Auto-pick best matching expense account from client's Chart of Accounts
      const expAccounts = await ledger.db.all(
        "SELECT code, name FROM accounts WHERE client_id=? AND type='expense' ORDER BY code",
        client.id
      );
      const pickExpenseAccount = () => {
        const hay = `${hint} ${description} ${supplier}`.toLowerCase();
        const matchBy = (re) => expAccounts.find((a) => re.test(`${a.code} ${a.name}`));
        if (/meal|dinner|lunch|food|restaurant|cafe|coffee|entertain|餐|飲|食|飯|茶|酒/.test(hay)) {
          return matchBy(/entertain|meal|food|餐|應酬|交際/i)?.code;
        }
        if (/rent|lease|property|租|管理費/.test(hay)) return matchBy(/rent|lease|租/i)?.code;
        if (/electric|water|gas|power|internet|telecom|phone|broadband|水|電|煤|電話|寬頻/.test(hay)) return matchBy(/utilit|telecom|phone|水電|通訊/i)?.code;
        if (/taxi|uber|mtr|flight|hotel|travel|transport|parking|toll|交通|的士|車費|機票|酒店/.test(hay)) return matchBy(/travel|transport|motor|交通|差旅/i)?.code;
        if (/audit|legal|accounting|consult|professional|核數|律師|顧問|專業/.test(hay)) return matchBy(/professional|audit|legal|consult|專業|核數/i)?.code;
        if (/software|saas|cloud|server|domain|hosting|it|computer|軟件|雲端|電腦/.test(hay)) return matchBy(/software|it|computer|subscript|軟件|電腦/i)?.code;
        if (/advertis|market|meta|google ads|facebook|promo|廣告|推廣|市場/.test(hay)) return matchBy(/market|advertis|promo|廣告|市場/i)?.code;
        if (/stationery|office|print|paper|文具|辦公/.test(hay)) return matchBy(/office|stationery|print|辦公|文具/i)?.code;
        return null;
      };
      const suggestedAccount =
        pickExpenseAccount() ||
        expAccounts.find((a) => a.code === "5300")?.code ||
        expAccounts[0]?.code ||
        "5300";

      return json(res, 200, {
        ok: true,
        file_id: id,
        file_name: name,
        mime,
        engine: ex.engine || "",
        warning: ex.warning || "",
        extracted: {
          supplier,
          date: validDate,
          bill_no: billNo,
          description,
          currency,
          amount: Math.round(totalAmount * 100) / 100,
          account: suggestedAccount,
          raw_excerpt: String(ex.text || "").slice(0, 400),
        },
      });
    }
    if (path === "/bills/batch-create" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole === "viewer") return json(res, 403, { error: "Viewer accounts have read-only access" });
      const body = JSON.parse(await readBody(req) || "{}");
      const client = await ledger.getClient(body.client);
      await assertClientAllowed(req, client.id);
      const items = Array.isArray(body.items) ? body.items : [];
      if (!items.length) return json(res, 400, { error: "No bill items provided" });
      const trade = new Trade(ledger);
      const expAccounts = await ledger.db.all("SELECT code FROM accounts WHERE client_id=? AND type='expense' ORDER BY code", client.id);
      const defaultAcct = expAccounts.find((a) => a.code === "5300")?.code || expAccounts[0]?.code || "5300";
      const created = [];
      const errors = [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i] || {};
        const amount = Math.round((Number(it.amount) || 0) * 100) / 100;
        const supplier = String(it.supplier || "").trim() || "Unknown Supplier";
        const date = /^\d{4}-\d{2}-\d{2}$/.test(String(it.date || "")) ? String(it.date) : new Date().toISOString().slice(0, 10);
        const billNo = String(it.bill_no || "").trim().slice(0, 60);
        const description = String(it.description || "Expense receipt").trim().slice(0, 200);
        const account = String(it.account || defaultAcct).trim() || defaultAcct;
        const currency = String(it.currency || client.currency || "HKD").trim().toUpperCase().slice(0, 6) || (client.currency || "HKD");
        if (!Number.isFinite(amount) || amount <= 0) {
          errors.push({ index: i, file_id: it.file_id || null, error: "Amount must be greater than 0" });
          continue;
        }
        try {
          let draft;
          try {
            draft = await trade.createDraft(client.id, "bill", {
              contact: supplier.slice(0, 120),
              number: billNo || undefined,
              date,
              memo: billNo ? `Ref: ${billNo}` : "Imported via AI Receipt Scanner",
              currency,
              lines: [{ account, description, amount }],
            });
          } catch (dupErr) {
            if (/already used/i.test(String(dupErr?.message || ""))) {
              draft = await trade.createDraft(client.id, "bill", {
                contact: supplier.slice(0, 120),
                date,
                memo: billNo ? `Ref: ${billNo}` : "Imported via AI Receipt Scanner",
                currency,
                lines: [{ account, description, amount }],
              });
            } else {
              throw dupErr;
            }
          }
          if (draft?.id && it.file_id) {
            await ledger.db.run(
              "INSERT INTO record_file_links(client_id, record_kind, record_id, file_id) VALUES(?,?,?,?) ON CONFLICT DO NOTHING",
              client.id, "bill", draft.id, String(it.file_id)
            );
          }
          created.push({ index: i, file_id: it.file_id || null, id: draft.id, number: draft.number, supplier, amount, date });
        } catch (err) {
          errors.push({ index: i, file_id: it.file_id || null, error: err?.message || String(err) });
        }
      }
      if (created.length) {
        await logActionAudit(client.id, "bills_batch_create", actor, `Created ${created.length} draft bill(s) via AI Receipt Scanner`);
      }
      return json(res, 200, { ok: true, created_count: created.length, failed_count: errors.length, bills: created, errors });
    }
    if (path === "/admin/clear-all-data" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole !== "admin") return json(res, 403, { error: "Admin access required" });
      await ledger.db.exec(`
        TRUNCATE TABLE
          ai_batch_jobs,
          pbc_engagements,
          document_change_history,
          document_analysis_reviews,
          record_file_links,
          client_files,
          file_folders,
          whatsapp_requests,
          whatsapp_contacts,
          action_audit_log,
          audit_notes,
          saved_reports,
          budgets,
          homepage_widgets,
          repeating_schedules,
          expenses,
          project_documents,
          project_expenses,
          time_entries,
          project_tasks,
          project_staff,
          staff_cost_rates,
          projects,
          credit_allocations,
          credit_note_lines,
          credit_notes,
          purchase_order_lines,
          purchase_orders,
          quote_lines,
          quotes,
          products,
          tracking_options,
          tracking_categories,
          fx_rates,
          currencies,
          contact_archive,
          tax_returns,
          tax_components,
          tax_rates,
          org_settings,
          depreciation_run_lines,
          depreciation_runs,
          fixed_assets,
          asset_types,
          bank_rule_lines,
          bank_rule_conditions,
          bank_rules,
          bank_match_allocations,
          bank_matches,
          bank_statement_lines,
          overpayment_allocations,
          payment_overpayments,
          advance_allocations,
          contact_advances,
          document_payments,
          document_lines,
          documents,
          contact_group_members,
          contact_groups,
          contact_people,
          contacts,
          journal_lines,
          journal_entries,
          accounts,
          user_clients,
          clients
        RESTART IDENTITY CASCADE;
      `);
      await ledger.db.run("DELETE FROM ops_settings WHERE key LIKE 'hk_statpack:%' OR key LIKE 'audit_rules:%' OR key LIKE 'docx_template:%'");
      let filesRemoved = 0;
      try {
        for (const entry of readdirSync(fileDir)) {
          try {
            rmSync(join(fileDir, entry), { recursive: true, force: true });
            filesRemoved++;
          } catch {}
        }
      } catch {}
      return json(res, 200, { ok: true, files_removed: filesRemoved });
    }
    if (path === "/chat-ui-settings" && req.method === "GET") {
      const defaults = {
        hideConnectApps: false,
        hideInbox: false,
        hideSearch: false,
        hideNewBtn: false,
        hideProfile: false,
        hideSettings: false,
        hideLabels: "",
        customCss: "",
      };
      const saved = await getOpsSetting(ledger.db, "chat_ui_settings", {});
      return json(res, 200, { settings: { ...defaults, ...(saved && typeof saved === "object" ? saved : {}) } });
    }
    if (path === "/chat-ui-settings" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole !== "admin") return json(res, 403, { error: "Admin access required" });
      const body = JSON.parse(await readBody(req) || "{}");
      const clean = {
        hideConnectApps: Boolean(body.hideConnectApps),
        hideInbox: Boolean(body.hideInbox),
        hideSearch: Boolean(body.hideSearch),
        hideNewBtn: Boolean(body.hideNewBtn),
        hideProfile: Boolean(body.hideProfile),
        hideSettings: Boolean(body.hideSettings),
        hideLabels: String(body.hideLabels || "").slice(0, 2000),
        customCss: String(body.customCss || "").slice(0, 10000),
      };
      await saveOpsSetting(ledger.db, "chat_ui_settings", clean);
      await logActionAudit(null, "update_chat_ui_settings", actor, "Updated Chat UI customization settings");
      return json(res, 200, { ok: true, settings: clean });
    }
    if (path === "/ocr-settings" && req.method === "GET") {
      const settings = await getOcrSettings(ledger.db);
      const presets = await ledger.db.all(
        'SELECT id, name, provider, model, is_default AS "isDefault" FROM ai_presets ORDER BY is_default DESC, name ASC'
      );
      return json(res, 200, { settings, presets });
    }
    if (path === "/ocr-settings" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole !== "admin") return json(res, 403, { error: "Admin access required" });
      const body = JSON.parse(await readBody(req) || "{}");
      const settings = await saveOcrSettings(ledger.db, body);
      return json(res, 200, { ok: true, settings });
    }
    if (path === "/doc-prompts" && req.method === "GET") {
      const lang = url.searchParams.get("lang") === "en" ? "en" : "tc";
      const defaults = lang === "en" ? DEFAULT_DOC_PROMPTS : DEFAULT_DOC_PROMPTS_TC;
      const custom = await getOpsSetting(ledger.db, "doc_prompts", {});
      const prompts = { ...defaults, ...custom };
      const categories = DOC_CATEGORIES.map((c) => ({ id: c.id, label: lang === "en" ? c.label : (c.label_tc || c.label) }));
      return json(res, 200, { lang, categories, defaults, prompts, custom });
    }
    if (path === "/doc-prompts" && req.method === "POST") {
      const actor = actorFromReq(req, "web");
      if (actor.actorRole !== "admin") return json(res, 403, { error: "Admin access required" });
      const body = JSON.parse(await readBody(req) || "{}");
      const lang = body.lang === "en" ? "en" : "tc";
      const defaults = lang === "en" ? DEFAULT_DOC_PROMPTS : DEFAULT_DOC_PROMPTS_TC;
      const cat = String(body.category || "").trim();
      if (!cat || !(cat in DEFAULT_DOC_PROMPTS)) return json(res, 400, { error: "Unknown document category" });
      const custom = await getOpsSetting(ledger.db, "doc_prompts", {});
      if (body.reset) {
        delete custom[cat];
      } else {
        const prompt = String(body.prompt || "").trim();
        if (!prompt || prompt.length > 20000) return json(res, 400, { error: "Prompt must be 1 to 20,000 characters" });
        custom[cat] = prompt;
      }
      await saveOpsSetting(ledger.db, "doc_prompts", custom);
      await logActionAudit(null, "update_doc_prompt", actor, `${body.reset ? "Reset" : "Updated"} specialist prompt for ${cat}`);
      return json(res, 200, { ok: true, category: cat, prompt: custom[cat] || defaults[cat] });
    }
    const filePagesMatch = path.match(/^\/files\/([a-f0-9-]{36})\/pages$/);
    if (filePagesMatch && req.method === "GET") {
      const f = await ledger.db.get("SELECT id,client_id,name,mime FROM client_files WHERE id=?", filePagesMatch[1]);
      if (!f) return json(res, 404, { error: "File not found" });
      await assertFileAllowed(req, f);
      const diskPath = join(fileDir, f.id);
      const maxPages = Math.min(10, Math.max(1, Number(url.searchParams.get("max") || 6)));
      const workDir = mkdtempSync(join(tmpdir(), "jb-pdf-pages-"));
      try {
        execFileSync("pdftoppm", ["-jpeg", "-r", "160", "-gray", "-f", "1", "-l", String(maxPages), diskPath, join(workDir, "p")], { timeout: 30000, stdio: "pipe" });
        const imgs = readdirSync(workDir).filter((n) => n.endsWith(".jpg") || n.endsWith(".jpeg")).sort();
        const pages = imgs.map((img, i) => ({
          page: i + 1,
          mime: "image/jpeg",
          base64: readFileSync(join(workDir, img)).toString("base64"),
        }));
        return json(res, 200, { id: f.id, name: f.name, pages });
      } catch (e) {
        return json(res, 500, { error: "Could not render PDF pages: " + (e.message || String(e)) });
      } finally {
        rmSync(workDir, { recursive: true, force: true });
      }
    }
    const fileTextMatch = path.match(/^\/files\/([a-f0-9-]{36})\/text$/);
    if (fileTextMatch && req.method === "GET") {
      const f = await ledger.db.get("SELECT f.id,f.client_id,f.name,f.mime,ff.name AS folder_name FROM client_files f LEFT JOIN file_folders ff ON ff.id=f.folder_id WHERE f.id=?", fileTextMatch[1]);
      if (!f) return json(res, 404, { error: "File not found" });
      await assertFileAllowed(req, f);
      const diskPath = join(fileDir, f.id);
      const ex = await extractDocumentTextSmart(ledger.db, { diskPath, filename: f.name, mime: f.mime, maxPages: 6 });
      const pages = ex.pages || 0;
      const text = String(ex.text || "").slice(0, 40000);
      const isScanned = Boolean(ex.isScanned);
      const ocrUsed = Boolean(ex.ocrUsed);
      const cls = classifyDocument({ filename: f.name, folderName: f.folder_name || "", text });
      return json(res, 200, {
        id: f.id, name: f.name, pages, is_scanned: isScanned, ocr_used: ocrUsed, ocr_engine: ex.engine || "", text,
        detected_category: cls.category, detection_confidence: cls.confidence, detection_reason: cls.reason,
      });
    }
    if (fileMatch && req.method === "PATCH") {
      const existing = await ledger.db.get("SELECT client_id FROM client_files WHERE id=?", fileMatch[1]);
      if (!existing) return json(res, 404, { error: "File not found" });
      await assertFileAllowed(req, existing);
      const data = JSON.parse(await readBody(req));
      if (Object.prototype.hasOwnProperty.call(data, "name")) {
        const name = String(data.name || "").trim().replace(/[\\/\x00-\x1f]/g, "_").slice(0, 180);
        if (!name) return json(res, 400, { error: "File name is required" });
        const result = await ledger.db.run("UPDATE client_files SET name=? WHERE id=?", name, fileMatch[1]);
        return result.changes ? json(res, 200, { ok: true }) : json(res, 404, { error: "File not found" });
      }
      const folderId = data.folder || null;
      const destination = folderId ? await ledger.db.get("SELECT id,client_id FROM file_folders WHERE id=?", folderId) : null;
      if (folderId && !destination) return json(res, 400, { error: "Unknown folder" });
      const clientId = destination?.client_id ?? (data.client === null ? null : Number(data.client));
      if (clientId == null) { if (allowedClientsFromReq(req)) { const e = new Error('Unassigned files are unavailable for restricted accounts'); e.status = 403; throw e; } }
      else await assertClientAllowed(req, clientId);
      if (clientId !== null && (!Number.isSafeInteger(clientId) || !(await ledger.db.get("SELECT id FROM clients WHERE id=?", clientId)))) return json(res, 400, { error: "Unknown client" });
      if (await ledger.db.get("SELECT 1 FROM record_file_links WHERE file_id=? AND (client_id IS DISTINCT FROM ?) LIMIT 1", fileMatch[1], clientId)) return json(res, 409, { error: "Remove this file from linked records before moving it to another client." });
      const result = await ledger.db.run("UPDATE client_files SET client_id=?, folder_id=? WHERE id=?", clientId, folderId, fileMatch[1]);
      return result.changes ? json(res, 200, { ok: true }) : json(res, 404, { error: "File not found" });
    }
    if (fileMatch && req.method === "POST") {
      const f = await ledger.db.get("SELECT * FROM client_files WHERE id=?", fileMatch[1]);
      if (!f) return json(res, 404, { error: "File not found" });
      await assertFileAllowed(req, f);
      const id = randomUUID(); writeFileSync(join(fileDir, id), readFileSync(join(fileDir, f.id)), { mode: 0o600 });
      try { await ledger.db.run("INSERT INTO client_files(id,client_id,name,mime,size,source,contact_id,folder_id) VALUES(?,?,?,?,?,?,?,?)", id, f.client_id, "Copy of " + f.name, f.mime, f.size, f.source, f.contact_id, f.folder_id); } catch (e) { unlinkSync(join(fileDir, id)); throw e; }
      return json(res, 201, { id });
    }
    if (fileMatch && req.method === "DELETE") {
      const file = await ledger.db.get("SELECT id,client_id,name FROM client_files WHERE id=?", fileMatch[1]);
      if (!file) return json(res, 404, { error: "File not found" });
      await assertFileAllowed(req, file);
      const unlinkOk = url.searchParams.get("unlink") === "1";
      const hasLink = await ledger.db.get("SELECT 1 FROM record_file_links WHERE file_id=? LIMIT 1", fileMatch[1]);
      if (hasLink && !unlinkOk) return json(res, 409, { error: "Remove this file from linked records before deleting it.", requires_unlink: true });
      await ledger.transaction(async () => {
        await ledger.db.run("DELETE FROM record_file_links WHERE file_id=?", file.id);
        await ledger.db.run("DELETE FROM document_analysis_reviews WHERE file_id=?", file.id);
        await ledger.db.run("DELETE FROM client_files WHERE id=?", file.id);
      });
      try { unlinkSync(join(fileDir, file.id)); } catch (error) { if (error.code !== "ENOENT") throw error; }
      await logActionAudit(file.client_id ?? null, "delete_file", actorFromReq(req, "web"), `Deleted file ${file.name}${hasLink ? " (unlinked from records; accounting records preserved)" : ""}`);
      return json(res, 200, { ok: true });
    }

    if (path === "/mcp") {
      if (req.method !== "POST") { res.writeHead(405, { allow: "POST" }); return res.end(); }
      const msg = JSON.parse((await readBody(req)) || "null");
      const actor = actorFromReq(req, "mcp");
      const allowMcpPost = process.env.JOURNALBOT_MCP_ALLOW_POST === "1";
      const runOne = async (m) => {
        if (m && m.method === "tools/call" && m.params) {
          const tool = m.params.name;
          const args = m.params.arguments || {};
          const denied = message => ({jsonrpc:"2.0", id:m.id ?? null, result:{isError:true, content:[{type:"text", text:message}]}});
          if (!allowMcpPost && !REPORTS.has(tool) && !MCP_DRAFT_WRITES.has(tool)) {
            await logActionAudit(null, `mcp_blocked:${tool}`, actor, "Blocked by MCP write policy");
            return denied(`Blocked by accounting guardrail: ${tool} requires the web workflow.`);
          }
          if (ADMIN_ONLY_WRITES.has(tool) && actor.actorRole && actor.actorRole !== "admin") return denied("Admin access required.");
          const allowed = allowedClientsFromReq(req);
          if (allowed) {
            if (tool === "list_clients") {
              const clients = await callTool(ledger, tool, args);
              return {jsonrpc:"2.0",id:m.id ?? null,result:{content:[{type:"text",text:JSON.stringify(clients.filter(c => allowed.has(Number(c.id))),null,2)}]}};
            }
            if (args.client == null) return denied("Specify an authorized client.");
            try { await assertClientAllowed(req, args.client); } catch { return denied("Access to this client is not permitted."); }
          }
        }
        const r = await handleRpc(ledger, m);
        if (m && m.method === "tools/call" && m.params && WRITES.has(m.params.name) && !(r && r.result && r.result.isError)) {
          let cid = null;
          try { if (m.params.arguments?.client != null) cid = (await ledger.getClient(m.params.arguments.client)).id; } catch {}
          await logActionAudit(cid, m.params.name, actor, JSON.stringify(m.params.arguments || {}).slice(0, 300));
        }
        return r;
      };
      const out = Array.isArray(msg)
        ? (await Promise.all(msg.map(runOne))).filter(Boolean)
        : await runOne(msg);
      if (out === null || (Array.isArray(out) && out.length === 0)) { res.writeHead(202); return res.end(); }
      return json(res, 200, out);
    }

    // Read-only JSON for the Books page.
    if (path.startsWith("/api/") && req.method === "GET") {
      const tool = path.slice(5);
      if (!REPORTS.has(tool)) return json(res, 404, { error: "Unknown report" });
      const args = Object.fromEntries(url.searchParams);
      if (args.entry_no) args.entry_no = Number(args.entry_no);
      const allowed = allowedClientsFromReq(req);
      if (tool === "list_clients") {
        const list = await callTool(ledger, tool, args);
        return json(res, 200, allowed ? list.filter((c) => allowed.has(c.id)) : list);
      }
      if (args.client != null) await assertClientAllowed(req, args.client);
      if (tool.startsWith("crm_")) args._actor = actorFromReq(req, "web");
      return json(res, 200, await callTool(ledger, tool, args));
    }

    // Writes for the signed-in Books page (gateway already requires login before proxying /books).
    if (path.startsWith("/api/") && req.method === "POST") {
      const tool = path.slice(5);
      if (!WRITES.has(tool)) return json(res, 404, { error: "Unknown write action" });
      const actor = actorFromReq(req, "web");
      if (ADMIN_ONLY_WRITES.has(tool) && (actor.actorId || actor.actorRole) && actor.actorRole !== "admin") {
        return json(res, 403, { error: `Admin access required for ${tool}` });
      }
      const raw = await readBody(req);
      const args = raw ? JSON.parse(raw) : {};
      const allowed = allowedClientsFromReq(req);
      if (allowed) {
        if (tool === "create_client") return json(res, 403, { error: "Client creation is restricted for your account" });
        if (args && args.client != null) await assertClientAllowed(req, args.client);
      }
      if (args && typeof args === "object") {
        if (args.entry_no != null) args.entry_no = Number(args.entry_no);
        if (args.statement_line != null) args.statement_line = Number(args.statement_line);
        if (args.journal_entry != null) args.journal_entry = Number(args.journal_entry);
        if (args.journal_line != null) args.journal_line = Number(args.journal_line);
        if (args.amount != null) args.amount = Number(args.amount);
        if (args.days != null) args.days = Number(args.days);
      }
      if (tool.startsWith("crm_") && args && typeof args === "object") args._actor = actor;
      const documentAction = /^(draft|update_draft|issue|record|reverse|void)_(invoice|bill)(?:_payment)?$/.exec(tool);
      if (documentAction) {
        const kind = documentAction[2];
        const client = await ledger.getClient(args.client);
        const getter = kind === "invoice" ? "get_invoice" : "get_bill";
        const before = documentAction[1] !== "draft" && args.number ? await callTool(ledger, getter, { client: client.id, number: args.number }) : null;
        const result = await ledger.transaction(async () => {
          const out = await callTool(ledger, tool, args || {});
          const number = String(args.number || out.number || "");
          const after = await callTool(ledger, getter, { client: client.id, number });
          await ledger.db.run(
            "INSERT INTO document_change_history(client_id,kind,number,action,actor_id,actor_name,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)",
            client.id, kind, number, tool, actor.actorId, actor.actorName, before ? JSON.stringify(before) : null, JSON.stringify(after),
          );
          return out;
        });
        await logActionAudit(client.id, tool, actor, `${kind} ${args.number || result?.number || ""}`.trim());
        return json(res, 200, result);
      }
      const out = await callTool(ledger, tool, args || {});
      let cid = null;
      try { if (args && args.client != null && tool !== "delete_client") cid = (await ledger.getClient(args.client)).id; } catch {}
      await logActionAudit(cid, tool, actor, JSON.stringify(args || {}).slice(0, 300));
      return json(res, 200, out);
    }

    if (path === "/" || path === "/index.html") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      return res.end(readFileSync(join(here, "public", "index.html")));
    }
    const asset = path.match(/^\/([a-z0-9._-]+\.(?:js|css))$/i);
    if (asset && req.method === "GET") {
      const file = join(here, "public", asset[1]);
      try {
        const body = readFileSync(file);
        res.writeHead(200, {
          "content-type": asset[1].endsWith(".css") ? "text/css; charset=utf-8" : "text/javascript; charset=utf-8",
          "cache-control": "no-store",
        });
        return res.end(body);
      } catch {
        res.writeHead(404); return res.end("Not found");
      }
    }
    res.writeHead(404); res.end("Not found");
  } catch (e) {
    json(res, e.status || 400, { error: e.message });
  }
}).listen(PORT, "127.0.0.1", () => console.log(`JournalBot accounting on 127.0.0.1:${PORT} (PostgreSQL, Books /books/, MCP /books/mcp)`));
