// JournalBot accounting server: MCP endpoint for the bots (/books/mcp) and the Books web page (/books/).
import { createServer } from "node:http";
import { readFileSync, mkdirSync, writeFileSync, unlinkSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { openDb } from "./db.js";
import { Ledger } from "./ledger.js";
import { callTool, handleRpc } from "./tools.js";
import {
  getAllOpsConfig, updateBackupConfig, updateAutomationConfig, updateSmtpConfig,
  listBackups, listJobRuns, runBackupNow, runRestoreDrill, runScheduledAutomation, startOpsScheduler,
} from "./ops-scheduler.mjs";
import { buildInvoicePdf, buildStatementPdf, buildFinancialReportPdf } from "./pdf-generator.mjs";
import { sendEmail, sendTestEmail } from "./mailer.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.JOURNALBOT_ACCOUNTING_PORT || 8810);
const ledger = new Ledger(await openDb());
const fileDir = process.env.JOURNALBOT_FILES_DIR || "/data/journalbot/client-files";
mkdirSync(fileDir, { recursive: true });
startOpsScheduler(ledger);

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on("data", (c) => { size += c.length; if (size > 5e6) { req.destroy(); reject(new Error("Request too large")); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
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
]);

// Writes restricted to admin users when called through the authenticated web gateway.
const ADMIN_ONLY_WRITES = new Set([
  "delete_client", "update_org_settings", "update_tax_settings",
  "publish_tax_return", "rollback_depreciation", "delete_tax_rate",
  "close_financial_year", "post_opening_balances",
]);

// High-impact writes blocked over /books/mcp by default (AI agents may create drafts only).
// Set JOURNALBOT_MCP_ALLOW_POST=1 to override explicitly.
const MCP_BLOCKED_WRITES = new Set([
  "post_journal_entry", "issue_invoice", "issue_bill",
  "void_invoice", "void_bill", "void_credit_note",
  "reverse_journal_entry", "delete_client", "delete_contact",
  "update_org_settings", "update_tax_settings", "publish_tax_return",
  "rollback_depreciation", "dispose_fixed_asset",
  "close_financial_year", "post_opening_balances",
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
]);

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  let path = url.pathname.replace(/^\/books(?=\/|$)/, "") || "/";
  try {
    if (path === "/health") return json(res, 200, { ok: true, service: "journalbot-accounting" });

    // --- Operations: Backups, Restore Drill, Scheduled Automation & SMTP (Admin-only) ---
    if (path.startsWith("/ops/")) {
      const actor = actorFromReq(req, "web");
      if (actor.role !== "admin") return json(res, 403, { error: "Admin access required" });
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
      const [org, invoices] = await Promise.all([
        callTool(ledger, "get_org_settings", { client: client.id }).catch(() => ({})),
        callTool(ledger, "list_invoices", { client: client.id, customer, status: "issued" }),
      ]);
      const items = (invoices || []).filter((d) => Number(d.outstanding || 0) > 0 && (!d.date || d.date <= asOf));
      const totalOutstanding = items.reduce((s, d) => s + Number(d.outstanding || 0), 0);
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
          { title: "Assets", rows: bs.assets || [], totalLabel: "Total Assets", totalValue: bs.totals?.assets ?? 0 },
          { title: "Liabilities", rows: bs.liabilities || [], totalLabel: "Total Liabilities", totalValue: bs.totals?.liabilities ?? 0 },
          { title: "Equity", rows: bs.equity || [], totalLabel: "Total Equity", totalValue: bs.totals?.equity ?? 0 },
        ];
        buf = await buildFinancialReportPdf({
          org, client,
          title: "BALANCE SHEET",
          subtitle: `As of ${to}`,
          sections,
          summaryRows: [
            { label: "Total Liabilities & Equity", value: Number(bs.totals?.liabilities || 0) + Number(bs.totals?.equity || 0) },
          ],
        });
        filename = `Balance-Sheet-${to}.pdf`;
      } else {
        const pl = await callTool(ledger, "profit_and_loss", { client: client.id, from, to });
        const sections = [
          { title: "Income", rows: pl.income || [], totalLabel: "Total Income", totalValue: pl.totals?.income ?? 0 },
          { title: "Expenses", rows: pl.expense || [], totalLabel: "Total Expenses", totalValue: pl.totals?.expense ?? 0 },
        ];
        buf = await buildFinancialReportPdf({
          org, client,
          title: "PROFIT & LOSS",
          subtitle: `${from || "Start"} to ${to}`,
          sections,
          summaryRows: [{ label: "Net Profit / (Loss)", value: pl.totals?.net_profit ?? 0 }],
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
        const attached = await ledger.db.all("SELECT f.id,f.name,f.mime,f.size FROM record_file_links l JOIN client_files f ON f.id=l.file_id WHERE l.client_id=? AND l.record_kind=? AND l.record_id=? ORDER BY f.name", client.id, kind, record.id);
        const available = await ledger.db.all("SELECT id,name,mime,size FROM client_files WHERE client_id=? ORDER BY name", client.id);
        return json(res, 200, { attached, available });
      }
      const file = await ledger.db.get("SELECT id FROM client_files WHERE id=? AND client_id=?", String(data.file_id || ""), client.id);
      if (!file) return json(res, 404, { error: "File not found in this client" });
      if (req.method === "POST") await ledger.db.run("INSERT INTO record_file_links(client_id,record_kind,record_id,file_id) VALUES(?,?,?,?) ON CONFLICT DO NOTHING", client.id, kind, record.id, file.id);
      else await ledger.db.run("DELETE FROM record_file_links WHERE client_id=? AND record_kind=? AND record_id=? AND file_id=?", client.id, kind, record.id, file.id);
      return json(res, 200, { ok: true });
    }

    if (path === "/whatsapp-contacts" && req.method === "GET") return json(res, 200, await ledger.db.all("SELECT c.id,c.name,c.created_at,c.updated_at,(SELECT COUNT(*) FROM client_files f WHERE f.contact_id=c.id) AS file_count FROM whatsapp_contacts c ORDER BY c.updated_at DESC"));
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

    if (path === "/file-folders" && req.method === "GET") return json(res, 200, await ledger.db.all("SELECT * FROM file_folders ORDER BY name"));
    if (path === "/file-folders" && req.method === "POST") {
      const data = JSON.parse(await readBody(req)), name = String(data.name || "").trim().slice(0, 180);
      if (!name) return json(res, 400, { error: "Folder name is required" });
      const id = randomUUID(); await ledger.db.run("INSERT INTO file_folders(id,name) VALUES(?,?)", id, name); return json(res, 201, { id, name });
    }
    const folderMatch = path.match(/^\/file-folders\/([a-f0-9-]{36})$/);
    if (folderMatch && req.method === "PATCH") {
      const data = JSON.parse(await readBody(req)), name = String(data.name || "").trim().slice(0, 180);
      if (!name) return json(res, 400, { error: "Folder name is required" });
      const result = await ledger.db.run("UPDATE file_folders SET name=? WHERE id=?", name, folderMatch[1]);
      return result.changes ? json(res, 200, { ok: true }) : json(res, 404, { error: "Folder not found" });
    }
    if (folderMatch && req.method === "DELETE") {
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
      if (folder) return json(res, 200, await ledger.db.all("SELECT f.*, c.name AS contact_name FROM client_files f LEFT JOIN whatsapp_contacts c ON c.id=f.contact_id WHERE f.folder_id=? ORDER BY f.created_at DESC", folder));
      const rows = client === "unassigned"
        ? await ledger.db.all("SELECT f.*, c.name AS contact_name FROM client_files f LEFT JOIN whatsapp_contacts c ON c.id=f.contact_id WHERE f.client_id IS NULL AND f.folder_id IS NULL ORDER BY f.created_at DESC")
        : await ledger.db.all("SELECT f.*, c.name AS contact_name FROM client_files f LEFT JOIN whatsapp_contacts c ON c.id=f.contact_id WHERE f.client_id = ? AND f.folder_id IS NULL ORDER BY f.created_at DESC", Number(client));
      return json(res, 200, rows);
    }
    if (path === "/files" && req.method === "POST") {
      const client = url.searchParams.get("client");
      const folderId = url.searchParams.get("folder") || null;
      if (folderId && !(await ledger.db.get("SELECT id FROM file_folders WHERE id=?", folderId))) return json(res, 400, { error: "Unknown folder" });
      const clientId = client && client !== "unassigned" ? Number(client) : null;
      if (clientId !== null && (!Number.isSafeInteger(clientId) || !(await ledger.db.get("SELECT id FROM clients WHERE id=?", clientId)))) return json(res, 400, { error: "Unknown client" });
      const name = String(url.searchParams.get("name") || "file").replace(/[\\/\x00-\x1f]/g, "_").slice(0, 180);
      const chunks = []; let size = 0;
      for await (const chunk of req) { size += chunk.length; if (size > 20 * 1024 * 1024) return json(res, 413, { error: "File exceeds 20 MB" }); chunks.push(chunk); }
      if (!size) return json(res, 400, { error: "File is empty" });
      const id = randomUUID(), mime = String(req.headers["content-type"] || "application/octet-stream").slice(0, 100), source = url.searchParams.get("source") === "whatsapp" ? "whatsapp" : "portal";
      const contactId = source === "whatsapp" ? url.searchParams.get("contact") : null;
      if (contactId && !(await ledger.db.get("SELECT id FROM whatsapp_contacts WHERE id=?", contactId))) return json(res, 400, { error: "Unknown contact" });
      writeFileSync(join(fileDir, id), Buffer.concat(chunks), { mode: 0o600 });
      try { await ledger.db.run("INSERT INTO client_files(id,client_id,name,mime,size,source,contact_id,folder_id) VALUES(?,?,?,?,?,?,?,?)", id, clientId, name, mime, size, source, contactId || null, folderId); }
      catch (error) { unlinkSync(join(fileDir, id)); throw error; }
      return json(res, 201, { id, name, size, client_id: clientId, source });
    }
    const fileMatch = path.match(/^\/files\/([a-f0-9-]{36})$/);
    if (fileMatch && req.method === "GET") {
      const file = await ledger.db.get("SELECT * FROM client_files WHERE id=?", fileMatch[1]);
      if (!file) return json(res, 404, { error: "File not found" });
      res.writeHead(200, { "content-type": "application/octet-stream", "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`, "x-content-type-options": "nosniff", "cache-control": "no-store" });
      return res.end(readFileSync(join(fileDir, file.id)));
    }
    if (fileMatch && req.method === "PATCH") {
      const data = JSON.parse(await readBody(req));
      if (Object.prototype.hasOwnProperty.call(data, "name")) {
        const name = String(data.name || "").trim().replace(/[\\/\x00-\x1f]/g, "_").slice(0, 180);
        if (!name) return json(res, 400, { error: "File name is required" });
        const result = await ledger.db.run("UPDATE client_files SET name=? WHERE id=?", name, fileMatch[1]);
        return result.changes ? json(res, 200, { ok: true }) : json(res, 404, { error: "File not found" });
      }
      const folderId = data.folder || null;
      if (folderId && !(await ledger.db.get("SELECT id FROM file_folders WHERE id=?", folderId))) return json(res, 400, { error: "Unknown folder" });
      const clientId = data.client === null ? null : Number(data.client);
      if (clientId !== null && (!Number.isSafeInteger(clientId) || !(await ledger.db.get("SELECT id FROM clients WHERE id=?", clientId)))) return json(res, 400, { error: "Unknown client" });
      if (await ledger.db.get("SELECT 1 FROM record_file_links WHERE file_id=? AND (client_id IS DISTINCT FROM ?) LIMIT 1", fileMatch[1], clientId)) return json(res, 409, { error: "Remove this file from linked records before moving it to another client." });
      const result = await ledger.db.run("UPDATE client_files SET client_id=?, folder_id=? WHERE id=?", clientId, folderId, fileMatch[1]);
      return result.changes ? json(res, 200, { ok: true }) : json(res, 404, { error: "File not found" });
    }
    if (fileMatch && req.method === "POST") {
      const f = await ledger.db.get("SELECT * FROM client_files WHERE id=?", fileMatch[1]);
      if (!f) return json(res, 404, { error: "File not found" });
      const id = randomUUID(); writeFileSync(join(fileDir, id), readFileSync(join(fileDir, f.id)), { mode: 0o600 });
      try { await ledger.db.run("INSERT INTO client_files(id,client_id,name,mime,size,source,contact_id,folder_id) VALUES(?,?,?,?,?,?,?,?)", id, f.client_id, "Copy of " + f.name, f.mime, f.size, f.source, f.contact_id, f.folder_id); } catch (e) { unlinkSync(join(fileDir, id)); throw e; }
      return json(res, 201, { id });
    }
    if (fileMatch && req.method === "DELETE") {
      const file = await ledger.db.get("SELECT id FROM client_files WHERE id=?", fileMatch[1]);
      if (!file) return json(res, 404, { error: "File not found" });
      if (await ledger.db.get("SELECT 1 FROM record_file_links WHERE file_id=? LIMIT 1", fileMatch[1])) return json(res, 409, { error: "Remove this file from linked records before deleting it." });
      try { unlinkSync(join(fileDir, file.id)); } catch (error) { if (error.code !== "ENOENT") throw error; }
      await ledger.db.run("DELETE FROM client_files WHERE id=?", file.id);
      return json(res, 200, { ok: true });
    }

    if (path === "/mcp") {
      if (req.method !== "POST") { res.writeHead(405, { allow: "POST" }); return res.end(); }
      const msg = JSON.parse((await readBody(req)) || "null");
      const actor = actorFromReq(req, "mcp");
      const allowMcpPost = process.env.JOURNALBOT_MCP_ALLOW_POST === "1";
      const runOne = async (m) => {
        if (!allowMcpPost && m && m.method === "tools/call" && m.params && MCP_BLOCKED_WRITES.has(m.params.name)) {
          await logActionAudit(null, `mcp_blocked:${m.params.name}`, actor, JSON.stringify(m.params.arguments || {}).slice(0, 300));
          return {
            jsonrpc: "2.0",
            id: m.id ?? null,
            result: {
              isError: true,
              content: [{ type: "text", text: `Blocked by accounting guardrail: AI agents may create drafts only (${m.params.name} requires human approval in the web UI).` }],
            },
          };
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
