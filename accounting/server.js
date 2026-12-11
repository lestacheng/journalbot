// JournalBot accounting server: MCP endpoint for the bots (/books/mcp) and the Books web page (/books/).
import { createServer } from "node:http";
import { readFileSync, mkdirSync, writeFileSync, unlinkSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { openDb } from "./db.js";
import { Ledger } from "./ledger.js";
import { callTool, handleRpc } from "./tools.js";

const here = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.JOURNALBOT_ACCOUNTING_PORT || 8810);
const ledger = new Ledger(openDb());
const fileDir = process.env.JOURNALBOT_FILES_DIR || '/data/journalbot/client-files';
mkdirSync(fileDir, { recursive:true });
ledger.db.exec(`CREATE TABLE IF NOT EXISTS client_files (id TEXT PRIMARY KEY, client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL, name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, source TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))`);
ledger.db.exec(`CREATE TABLE IF NOT EXISTS whatsapp_contacts (id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS whatsapp_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, contact_id TEXT NOT NULL REFERENCES whatsapp_contacts(id), kind TEXT NOT NULL, description TEXT NOT NULL, status TEXT NOT NULL DEFAULT '收到', created_at TEXT NOT NULL DEFAULT (datetime('now')));`);
if (!ledger.db.prepare('PRAGMA table_info(client_files)').all().some(column => column.name === 'contact_id')) ledger.db.exec('ALTER TABLE client_files ADD COLUMN contact_id TEXT REFERENCES whatsapp_contacts(id)');

const readBody = (req) => new Promise((resolve, reject) => {
  let data = "";
  req.on("data", (c) => { data += c; if (data.length > 5_000_000) reject(new Error("Body too large")); });
  req.on("end", () => resolve(data));
  req.on("error", reject);
});
const json = (res, status, body) => { res.writeHead(status, { "content-type": "application/json; charset=utf-8" }); res.end(JSON.stringify(body)); };

// Read-only reports the Books page can fetch with GET.
const REPORTS = new Set(["trial_balance", "profit_and_loss", "balance_sheet", "general_ledger", "list_journal_entries", "get_journal_entry", "list_accounts", "list_clients",
  "list_contacts", "get_contact", "list_invoices", "get_invoice", "list_bills", "get_bill", "receivables_ageing", "payables_ageing",
  "list_bank_statement_lines", "bank_reconciliation", "list_bank_accounts",
  "get_homepage_widgets", "setup_guide_status", "get_org_settings", "global_search",
  "list_quotes", "list_purchase_orders", "list_products", "list_credit_notes", "list_archived_contacts", "list_contact_groups",
  "list_projects", "get_project", "list_time_entries", "staff_time_overview", "list_staff_cost_rates", "list_expenses", "list_bank_rules", "list_fixed_assets",
  "list_tax_rates", "get_tax_settings", "sales_tax_report", "sales_tax_summary", "sales_tax_audit", "list_tax_returns", "get_tax_return", "list_repeating", "list_currencies", "list_tracking_categories",
  "journal_report", "cash_summary", "business_snapshot", "short_term_cash_flow", "cash_flow_statement", "list_budgets", "list_saved_reports", "get_lock_date", "preview_bank_rules", "list_audit_notes", "list_asset_types", "preview_depreciation"]);

// Writes the signed-in Books page can POST. Same tools the bots use (balance checks stay in tools/ledger).
const WRITES = new Set([
  "create_client", "rename_client", "delete_client",
  "add_account",
  "draft_journal_entry", "update_draft_entry", "post_journal_entry", "discard_draft_entry", "reverse_journal_entry",
  "add_contact", "update_contact", "merge_contacts", "add_contacts_to_group", "delete_contact",
  "draft_invoice", "update_draft_invoice", "issue_invoice", "record_invoice_payment", "void_invoice",
  "draft_bill", "update_draft_bill", "issue_bill", "record_bill_payment", "void_bill",
  "add_bank_statement_lines", "match_bank_statement_line", "unmatch_bank_statement_line", "auto_match_bank_statement",
  "set_homepage_widgets", "update_org_settings",
  "draft_quote", "update_quote_status", "draft_purchase_order", "update_purchase_order_status",
  "draft_credit_note", "issue_credit_note", "archive_contact", "add_contact_group",
  "add_product", "add_project", "update_project", "update_project_status", "duplicate_project", "delete_project", "add_time_entry", "update_time_entry", "delete_time_entry", "mark_time_invoiced", "add_project_task", "update_project_task", "delete_project_task", "add_project_expense", "update_project_expense", "delete_project_expense", "assign_project_staff", "update_staff_cost_rate", "invoice_project", "quote_project", "add_expense", "update_expense_status",
  "add_bank_rule", "delete_bank_rule", "add_fixed_asset", "add_tax_rate", "update_tax_rate", "delete_tax_rate", "update_tax_settings", "save_tax_return_draft", "publish_tax_return", "profits_tax_provision", "add_repeating", "delete_repeating",
  "add_currency", "add_tracking_category", "spend_money", "receive_money", "money_transfer",
  "upsert_budget", "delete_budget", "save_saved_report", "delete_saved_report", "generate_repeating", "dispose_fixed_asset", "rollback_depreciation", "run_depreciation", "register_fixed_asset", "add_asset_type", "process_due_reversals", "add_audit_note", "restore_account", "archive_account", "update_account", "activate_bank_rule", "deactivate_bank_rule", "update_bank_rule", "apply_bank_rules", "preview_bank_rules", "set_bank_line_note", "transfer_bank_funds", "reconcile_create_transaction", "reconcile_find_and_match",
]);

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  let path = url.pathname.replace(/^\/books(?=\/|$)/, "") || "/";
  try {
    if (path === "/health") return json(res, 200, { ok: true, service: "journalbot-accounting" });

    if (path === '/whatsapp-contacts' && req.method === 'GET') return json(res,200,ledger.db.prepare('SELECT c.id,c.name,c.created_at,c.updated_at,(SELECT COUNT(*) FROM client_files f WHERE f.contact_id=c.id) AS file_count FROM whatsapp_contacts c ORDER BY c.updated_at DESC').all());
    if (path === '/whatsapp-contacts' && req.method === 'POST') {
      const input=JSON.parse(await readBody(req)), name=String(input.name || '').trim(), id=String(input.id || randomUUID());
      if (!/^[a-f0-9-]{36}$/.test(id) || !name || name.length>100 || /[\x00-\x1f]/.test(name)) return json(res,400,{error:'Invalid name'});
      ledger.db.prepare("INSERT INTO whatsapp_contacts(id,name) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, updated_at=datetime('now')").run(id,name);
      return json(res,200,{id,name});
    }
    if (path === '/whatsapp-requests' && req.method === 'POST') {
      const input=JSON.parse(await readBody(req)), description=String(input.description || '').trim(), kind=String(input.kind || '');
      if (!['application','enquiry'].includes(kind) || !description || description.length>4000 || !ledger.db.prepare('SELECT id FROM whatsapp_contacts WHERE id=?').get(input.contactId)) return json(res,400,{error:'Invalid request'});
      const result=ledger.db.prepare('INSERT INTO whatsapp_requests(contact_id,kind,description) VALUES(?,?,?)').run(input.contactId,kind,description);
      return json(res,201,{id:Number(result.lastInsertRowid),status:'收到'});
    }
    if (path === '/whatsapp-requests' && req.method === 'GET') {
      const id=url.searchParams.get('contact');
      if (!id) return json(res,200,ledger.db.prepare('SELECT r.id,r.kind,r.description,r.status,r.created_at,c.name AS contact_name FROM whatsapp_requests r JOIN whatsapp_contacts c ON c.id=r.contact_id ORDER BY r.id DESC LIMIT 200').all());
      if (!/^[a-f0-9-]{36}$/.test(id || '')) return json(res,400,{error:'Invalid contact'});
      return json(res,200,ledger.db.prepare('SELECT id,kind,description,status,created_at FROM whatsapp_requests WHERE contact_id=? ORDER BY id DESC LIMIT 20').all(id));
    }
    const requestMatch=path.match(/^\/whatsapp-requests\/(\d+)$/);
    if (requestMatch && req.method === 'PATCH') {
      const input=JSON.parse(await readBody(req)), status=String(input.status || '');
      if (!['收到','處理中','已完成'].includes(status)) return json(res,400,{error:'Invalid status'});
      const result=ledger.db.prepare('UPDATE whatsapp_requests SET status=? WHERE id=?').run(status,Number(requestMatch[1]));
      return result.changes ? json(res,200,{ok:true}) : json(res,404,{error:'Request not found'});
    }

    if (path === '/files' && req.method === 'GET') {
      const client = url.searchParams.get('client');
      const rows = client === 'unassigned' ? ledger.db.prepare('SELECT f.*, c.name AS contact_name FROM client_files f LEFT JOIN whatsapp_contacts c ON c.id=f.contact_id WHERE f.client_id IS NULL ORDER BY f.created_at DESC').all() : ledger.db.prepare('SELECT f.*, c.name AS contact_name FROM client_files f LEFT JOIN whatsapp_contacts c ON c.id=f.contact_id WHERE f.client_id = ? ORDER BY f.created_at DESC').all(Number(client));
      return json(res, 200, rows);
    }
    if (path === '/files' && req.method === 'POST') {
      const client = url.searchParams.get('client');
      const clientId = client && client !== 'unassigned' ? Number(client) : null;
      if (clientId !== null && (!Number.isSafeInteger(clientId) || !ledger.db.prepare('SELECT id FROM clients WHERE id=?').get(clientId))) return json(res,400,{error:'Unknown client'});
      const name = String(url.searchParams.get('name') || 'file').replace(/[\\/\x00-\x1f]/g,'_').slice(0,180);
      const chunks = []; let size = 0;
      for await (const chunk of req) { size += chunk.length; if (size > 20*1024*1024) return json(res,413,{error:'File exceeds 20 MB'}); chunks.push(chunk); }
      if (!size) return json(res,400,{error:'File is empty'});
      const id = randomUUID(), mime = String(req.headers['content-type'] || 'application/octet-stream').slice(0,100), source = url.searchParams.get('source') === 'whatsapp' ? 'whatsapp' : 'portal';
      const contactId = source === 'whatsapp' ? url.searchParams.get('contact') : null;
      if (contactId && !ledger.db.prepare('SELECT id FROM whatsapp_contacts WHERE id=?').get(contactId)) return json(res,400,{error:'Unknown contact'});
      writeFileSync(join(fileDir,id), Buffer.concat(chunks), { mode:0o600 });
      try { ledger.db.prepare('INSERT INTO client_files(id,client_id,name,mime,size,source,contact_id) VALUES(?,?,?,?,?,?,?)').run(id,clientId,name,mime,size,source,contactId || null); }
      catch (error) { unlinkSync(join(fileDir,id)); throw error; }
      return json(res,201,{id,name,size,client_id:clientId,source});
    }
    const fileMatch = path.match(/^\/files\/([a-f0-9-]{36})$/);
    if (fileMatch && req.method === 'GET') {
      const file = ledger.db.prepare('SELECT * FROM client_files WHERE id=?').get(fileMatch[1]);
      if (!file) return json(res,404,{error:'File not found'});
      res.writeHead(200,{'content-type':'application/octet-stream','content-disposition':`attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,'x-content-type-options':'nosniff','cache-control':'no-store'});
      return res.end(readFileSync(join(fileDir,file.id)));
    }
    if (fileMatch && req.method === 'PATCH') {
      const data = JSON.parse(await readBody(req));
      const clientId = data.client === null ? null : Number(data.client);
      if (clientId !== null && (!Number.isSafeInteger(clientId) || !ledger.db.prepare('SELECT id FROM clients WHERE id=?').get(clientId))) return json(res,400,{error:'Unknown client'});
      const result = ledger.db.prepare('UPDATE client_files SET client_id=? WHERE id=?').run(clientId,fileMatch[1]);
      return result.changes ? json(res,200,{ok:true}) : json(res,404,{error:'File not found'});
    }

    if (path === "/mcp") {
      if (req.method !== "POST") { res.writeHead(405, { allow: "POST" }); return res.end(); }
      const msg = JSON.parse((await readBody(req)) || "null");
      const out = Array.isArray(msg) ? msg.map((m) => handleRpc(ledger, m)).filter(Boolean) : handleRpc(ledger, msg);
      if (out === null || (Array.isArray(out) && out.length === 0)) { res.writeHead(202); return res.end(); }
      return json(res, 200, out);
    }

    // Read-only JSON for the Books page.
    if (path.startsWith("/api/") && req.method === "GET") {
      const tool = path.slice(5);
      if (!REPORTS.has(tool)) return json(res, 404, { error: "Unknown report" });
      const args = Object.fromEntries(url.searchParams);
      if (args.entry_no) args.entry_no = Number(args.entry_no);
      return json(res, 200, callTool(ledger, tool, args));
    }

    // Writes for the signed-in Books page (gateway already requires login before proxying /books).
    if (path.startsWith("/api/") && req.method === "POST") {
      const tool = path.slice(5);
      if (!WRITES.has(tool)) return json(res, 404, { error: "Unknown write action" });
      const raw = await readBody(req);
      const args = raw ? JSON.parse(raw) : {};
      if (args && typeof args === "object") {
        if (args.entry_no != null) args.entry_no = Number(args.entry_no);
        if (args.statement_line != null) args.statement_line = Number(args.statement_line);
        if (args.journal_entry != null) args.journal_entry = Number(args.journal_entry);
        if (args.journal_line != null) args.journal_line = Number(args.journal_line);
        if (args.amount != null) args.amount = Number(args.amount);
        if (args.days != null) args.days = Number(args.days);
      }
      return json(res, 200, callTool(ledger, tool, args || {}));
    }

    if (path === "/" || path === "/index.html") {
      res.writeHead(200, {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
      });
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
    json(res, 400, { error: e.message });
  }
}).listen(PORT, "0.0.0.0", () => console.log(`JournalBot accounting on :${PORT} (Books page /books/, MCP /books/mcp)`));
