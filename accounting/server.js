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
ledger.db.exec(`CREATE TABLE IF NOT EXISTS file_folders (id TEXT PRIMARY KEY, name TEXT NOT NULL)`);
ledger.db.exec(`CREATE TABLE IF NOT EXISTS record_file_links (
  client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  record_kind TEXT NOT NULL CHECK(record_kind IN ('invoice','bill','bank_line','journal','credit_note','asset')),
  record_id INTEGER NOT NULL,
  file_id TEXT NOT NULL REFERENCES client_files(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY(client_id,record_kind,record_id,file_id)
)`);
try {
  const rflSql = ledger.db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='record_file_links'").get()?.sql || "";
  if (rflSql && !rflSql.includes("'journal'")) {
    ledger.transaction(() => {
      ledger.db.exec(`CREATE TABLE record_file_links_new (
        client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
        record_kind TEXT NOT NULL CHECK(record_kind IN ('invoice','bill','bank_line','journal','credit_note','asset')),
        record_id INTEGER NOT NULL,
        file_id TEXT NOT NULL REFERENCES client_files(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY(client_id,record_kind,record_id,file_id)
      );
      INSERT INTO record_file_links_new SELECT * FROM record_file_links;
      DROP TABLE record_file_links;
      ALTER TABLE record_file_links_new RENAME TO record_file_links;`);
    });
  }
} catch {}
ledger.db.exec(`CREATE TABLE IF NOT EXISTS document_change_history (
  id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL, kind TEXT NOT NULL,
  number TEXT NOT NULL, action TEXT NOT NULL, actor_id TEXT, actor_name TEXT,
  before_json TEXT, after_json TEXT, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS document_history_lookup ON document_change_history(client_id,kind,number,id);`);
if (!ledger.db.prepare('PRAGMA table_info(client_files)').all().some(column => column.name === 'folder_id')) ledger.db.exec('ALTER TABLE client_files ADD COLUMN folder_id TEXT REFERENCES file_folders(id) ON DELETE SET NULL');
if (!ledger.db.prepare('PRAGMA table_info(client_files)').all().some(column => column.name === 'contact_id')) ledger.db.exec('ALTER TABLE client_files ADD COLUMN contact_id TEXT REFERENCES whatsapp_contacts(id)');

const readBody = (req) => new Promise((resolve, reject) => {
  let data = "";
  req.on("data", (c) => { data += c; if (data.length > 5_000_000) reject(new Error("Body too large")); });
  req.on("end", () => resolve(data));
  req.on("error", reject);
});
const json = (res, status, body) => { res.writeHead(status, { "content-type": "application/json; charset=utf-8" }); res.end(JSON.stringify(body)); };

// Read-only reports the Books page can fetch with GET.
const REPORTS = new Set([
  "list_advances", "list_overpayments","trial_balance", "profit_and_loss", "balance_sheet", "general_ledger", "list_journal_entries", "get_journal_entry", "list_accounts", "list_clients",
  "list_contacts", "get_contact", "list_invoices", "get_invoice", "list_bills", "get_bill", "receivables_ageing", "payables_ageing",
  "list_bank_statement_lines", "bank_reconciliation", "list_bank_accounts",
  "get_homepage_widgets", "setup_guide_status", "get_org_settings", "global_search",
  "list_quotes", "list_purchase_orders", "list_products", "list_credit_notes", "list_archived_contacts", "list_contact_groups",
  "list_projects", "get_project", "list_time_entries", "staff_time_overview", "list_staff_cost_rates", "list_expenses", "list_bank_rules", "list_fixed_assets",
  "list_tax_rates", "get_tax_settings", "sales_tax_report", "sales_tax_summary", "sales_tax_audit", "list_tax_returns", "get_tax_return", "list_repeating", "list_currencies", "get_fx_rate", "list_tracking_categories",
  "journal_report", "cash_summary", "business_snapshot", "short_term_cash_flow", "cash_flow_statement", "list_budgets", "list_saved_reports", "get_lock_date", "preview_bank_rules", "list_audit_notes", "list_asset_types", "preview_depreciation"]);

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

function assertClientAllowed(req, clientRef) {
  const allowed = allowedClientsFromReq(req);
  if (!allowed) return;
  const c = ledger.getClient(clientRef);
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

function logActionAudit(clientId, action, actor, summary = "") {
  try {
    ledger.db.prepare(
      "INSERT INTO action_audit_log (client_id, action, actor_id, actor_name, actor_role, source, summary) VALUES (?,?,?,?,?,?,?)"
    ).run(clientId ?? null, String(action), actor.actorId, actor.actorName, actor.actorRole, actor.source, String(summary || "").slice(0, 500));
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

    if (path === '/audit-log' && req.method === 'GET') {
      const clientParam = url.searchParams.get('client');
      const limit = Math.min(500, Math.max(1, Number(url.searchParams.get('limit') || 100)));
      const allowed = allowedClientsFromReq(req);
      if (clientParam) {
        assertClientAllowed(req, clientParam);
        const client = ledger.getClient(clientParam);
        return json(res, 200, ledger.db.prepare('SELECT id, client_id, action, actor_id, actor_name, actor_role, source, summary, created_at FROM action_audit_log WHERE client_id=? ORDER BY id DESC LIMIT ?').all(client.id, limit));
      }
      if (allowed) return json(res, 403, { error: 'Specify an authorized client to view audit logs' });
      return json(res, 200, ledger.db.prepare('SELECT id, client_id, action, actor_id, actor_name, actor_role, source, summary, created_at FROM action_audit_log ORDER BY id DESC LIMIT ?').all(limit));
    }

    if (path === '/document-history' && req.method === 'GET') {
      assertClientAllowed(req, url.searchParams.get('client'));
      const client = ledger.getClient(url.searchParams.get('client'));
      const kind = url.searchParams.get('kind');
      if (!['invoice','bill'].includes(kind)) return json(res,400,{error:'Invalid document type'});
      const number = String(url.searchParams.get('number') || '');
      return json(res,200,ledger.db.prepare('SELECT id, action, actor_name, created_at, before_json, after_json FROM document_change_history WHERE client_id=? AND kind=? AND number=? ORDER BY id DESC').all(client.id,kind,number));
    }

    if (path === '/record-files' && ['GET','POST','DELETE'].includes(req.method)) {
      const data = req.method === 'GET' ? Object.fromEntries(url.searchParams) : JSON.parse(await readBody(req));
      assertClientAllowed(req, data.client);
      const client = ledger.getClient(data.client);
      const kind = String(data.kind || '');
      let record;
      if (kind === 'invoice' || kind === 'bill') record = ledger.db.prepare('SELECT id FROM documents WHERE client_id=? AND kind=? AND number=?').get(client.id,kind,String(data.record || ''));
      else if (kind === 'bank_line' && /^\d+$/.test(String(data.record || ''))) record = ledger.db.prepare('SELECT id FROM bank_statement_lines WHERE client_id=? AND id=?').get(client.id,Number(data.record));
      else if (kind === 'journal' && /^\d+$/.test(String(data.record || ''))) record = ledger.db.prepare('SELECT id FROM journal_entries WHERE client_id=? AND entry_no=?').get(client.id,Number(data.record));
      else if (kind === 'credit_note') record = ledger.db.prepare('SELECT id FROM credit_notes WHERE client_id=? AND number=?').get(client.id,String(data.record || ''));
      else if (kind === 'asset' && /^\d+$/.test(String(data.record || ''))) record = ledger.db.prepare('SELECT id FROM fixed_assets WHERE client_id=? AND id=?').get(client.id,Number(data.record));
      else return json(res,400,{error:'Invalid record type or identifier'});
      if (!record) return json(res,404,{error:'Record not found'});
      if (req.method === 'GET') {
        const attached = ledger.db.prepare('SELECT f.id,f.name,f.mime,f.size FROM record_file_links l JOIN client_files f ON f.id=l.file_id WHERE l.client_id=? AND l.record_kind=? AND l.record_id=? ORDER BY f.name').all(client.id,kind,record.id);
        const available = ledger.db.prepare('SELECT id,name,mime,size FROM client_files WHERE client_id=? ORDER BY name').all(client.id);
        return json(res,200,{attached,available});
      }
      const file = ledger.db.prepare('SELECT id FROM client_files WHERE id=? AND client_id=?').get(String(data.file_id || ''),client.id);
      if (!file) return json(res,404,{error:'File not found in this client'});
      if (req.method === 'POST') ledger.db.prepare('INSERT OR IGNORE INTO record_file_links(client_id,record_kind,record_id,file_id) VALUES(?,?,?,?)').run(client.id,kind,record.id,file.id);
      else ledger.db.prepare('DELETE FROM record_file_links WHERE client_id=? AND record_kind=? AND record_id=? AND file_id=?').run(client.id,kind,record.id,file.id);
      return json(res,200,{ok:true});
    }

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

    if (path === '/file-folders' && req.method === 'GET') return json(res,200,ledger.db.prepare('SELECT * FROM file_folders ORDER BY name').all());
    if (path === '/file-folders' && req.method === 'POST') {
      const data=JSON.parse(await readBody(req)), name=String(data.name||'').trim().slice(0,180);
      if (!name) return json(res,400,{error:'Folder name is required'});
      const id=randomUUID(); ledger.db.prepare('INSERT INTO file_folders(id,name) VALUES(?,?)').run(id,name); return json(res,201,{id,name});
    }
    const folderMatch=path.match(/^\/file-folders\/([a-f0-9-]{36})$/);
    if (folderMatch && req.method === 'PATCH') { const data=JSON.parse(await readBody(req)), name=String(data.name||'').trim().slice(0,180); if(!name) return json(res,400,{error:'Folder name is required'}); const result=ledger.db.prepare('UPDATE file_folders SET name=? WHERE id=?').run(name,folderMatch[1]); return result.changes?json(res,200,{ok:true}):json(res,404,{error:'Folder not found'}); }
    if (folderMatch && req.method === 'DELETE') { const folderId=folderMatch[1]; if(!ledger.db.prepare('SELECT id FROM file_folders WHERE id=?').get(folderId)) return json(res,404,{error:'Folder not found'}); ledger.transaction(()=>{ ledger.db.prepare('UPDATE client_files SET folder_id=NULL WHERE folder_id=?').run(folderId); ledger.db.prepare('DELETE FROM file_folders WHERE id=?').run(folderId); }); return json(res,200,{ok:true}); }
    if (path === '/files' && req.method === 'GET') {
      const client = url.searchParams.get('client');
      const folder = url.searchParams.get('folder');
      if (folder) return json(res,200,ledger.db.prepare('SELECT f.*, c.name AS contact_name FROM client_files f LEFT JOIN whatsapp_contacts c ON c.id=f.contact_id WHERE f.folder_id=? ORDER BY f.created_at DESC').all(folder));
      const rows = client === 'unassigned' ? ledger.db.prepare('SELECT f.*, c.name AS contact_name FROM client_files f LEFT JOIN whatsapp_contacts c ON c.id=f.contact_id WHERE f.client_id IS NULL AND f.folder_id IS NULL ORDER BY f.created_at DESC').all() : ledger.db.prepare('SELECT f.*, c.name AS contact_name FROM client_files f LEFT JOIN whatsapp_contacts c ON c.id=f.contact_id WHERE f.client_id = ? AND f.folder_id IS NULL ORDER BY f.created_at DESC').all(Number(client));
      return json(res, 200, rows);
    }
    if (path === '/files' && req.method === 'POST') {
      const client = url.searchParams.get('client');
      const folderId = url.searchParams.get('folder') || null;
      if (folderId && !ledger.db.prepare('SELECT id FROM file_folders WHERE id=?').get(folderId)) return json(res,400,{error:'Unknown folder'});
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
      try { ledger.db.prepare('INSERT INTO client_files(id,client_id,name,mime,size,source,contact_id,folder_id) VALUES(?,?,?,?,?,?,?,?)').run(id,clientId,name,mime,size,source,contactId || null,folderId); }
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
      if (Object.prototype.hasOwnProperty.call(data, 'name')) {
        const name = String(data.name || '').trim().replace(/[\\/\x00-\x1f]/g,'_').slice(0,180);
        if (!name) return json(res,400,{error:'File name is required'});
        const result = ledger.db.prepare('UPDATE client_files SET name=? WHERE id=?').run(name,fileMatch[1]);
        return result.changes ? json(res,200,{ok:true}) : json(res,404,{error:'File not found'});
      }
      const folderId = data.folder || null;
      if (folderId && !ledger.db.prepare('SELECT id FROM file_folders WHERE id=?').get(folderId)) return json(res,400,{error:'Unknown folder'});
      const clientId = data.client === null ? null : Number(data.client);
      if (clientId !== null && (!Number.isSafeInteger(clientId) || !ledger.db.prepare('SELECT id FROM clients WHERE id=?').get(clientId))) return json(res,400,{error:'Unknown client'});
      if (ledger.db.prepare('SELECT 1 FROM record_file_links WHERE file_id=? AND (client_id IS NOT ?) LIMIT 1').get(fileMatch[1],clientId)) return json(res,409,{error:'Remove this file from linked records before moving it to another client.'});
      const result = ledger.db.prepare('UPDATE client_files SET client_id=?, folder_id=? WHERE id=?').run(clientId,folderId,fileMatch[1]);
      return result.changes ? json(res,200,{ok:true}) : json(res,404,{error:'File not found'});
    }
    if (fileMatch && req.method === 'POST') {
      const f=ledger.db.prepare('SELECT * FROM client_files WHERE id=?').get(fileMatch[1]); if(!f) return json(res,404,{error:'File not found'});
      const id=randomUUID(); writeFileSync(join(fileDir,id),readFileSync(join(fileDir,f.id)),{mode:0o600});
      try { ledger.db.prepare('INSERT INTO client_files(id,client_id,name,mime,size,source,contact_id,folder_id) VALUES(?,?,?,?,?,?,?,?)').run(id,f.client_id,'Copy of '+f.name,f.mime,f.size,f.source,f.contact_id,f.folder_id); } catch(e) { unlinkSync(join(fileDir,id)); throw e; } return json(res,201,{id});
    }
    if (fileMatch && req.method === 'DELETE') {
      const file = ledger.db.prepare('SELECT id FROM client_files WHERE id=?').get(fileMatch[1]);
      if (!file) return json(res,404,{error:'File not found'});
      if (ledger.db.prepare('SELECT 1 FROM record_file_links WHERE file_id=? LIMIT 1').get(fileMatch[1])) return json(res,409,{error:'Remove this file from linked records before deleting it.'});
      try { unlinkSync(join(fileDir,file.id)); } catch (error) { if (error.code !== 'ENOENT') throw error; }
      ledger.db.prepare('DELETE FROM client_files WHERE id=?').run(file.id);
      return json(res,200,{ok:true});
    }

    if (path === "/mcp") {
      if (req.method !== "POST") { res.writeHead(405, { allow: "POST" }); return res.end(); }
      const msg = JSON.parse((await readBody(req)) || "null");
      const actor = actorFromReq(req, "mcp");
      const allowMcpPost = process.env.JOURNALBOT_MCP_ALLOW_POST === "1";
      const runOne = (m) => {
        if (!allowMcpPost && m && m.method === "tools/call" && m.params && MCP_BLOCKED_WRITES.has(m.params.name)) {
          logActionAudit(null, `mcp_blocked:${m.params.name}`, actor, JSON.stringify(m.params.arguments || {}).slice(0, 300));
          return {
            jsonrpc: "2.0",
            id: m.id ?? null,
            result: {
              isError: true,
              content: [{ type: "text", text: `Blocked by accounting guardrail: AI agents may create drafts only (${m.params.name} requires human approval in the web UI).` }],
            },
          };
        }
        const r = handleRpc(ledger, m);
        if (m && m.method === "tools/call" && m.params && WRITES.has(m.params.name) && !(r && r.result && r.result.isError)) {
          let cid = null;
          try { if (m.params.arguments?.client != null) cid = ledger.getClient(m.params.arguments.client).id; } catch {}
          logActionAudit(cid, m.params.name, actor, JSON.stringify(m.params.arguments || {}).slice(0, 300));
        }
        return r;
      };
      const out = Array.isArray(msg) ? msg.map(runOne).filter(Boolean) : runOne(msg);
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
        const list = callTool(ledger, tool, args);
        return json(res, 200, allowed ? list.filter((c) => allowed.has(c.id)) : list);
      }
      if (args.client != null) assertClientAllowed(req, args.client);
      return json(res, 200, callTool(ledger, tool, args));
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
        if (args && args.client != null) assertClientAllowed(req, args.client);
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
        const client = ledger.getClient(args.client);
        const getter = kind === 'invoice' ? 'get_invoice' : 'get_bill';
        const before = documentAction[1] !== 'draft' && args.number ? callTool(ledger, getter, {client:client.id, number:args.number}) : null;
        const result = ledger.transaction(() => {
          const out = callTool(ledger, tool, args || {});
          const number = String(args.number || out.number || '');
          const after = callTool(ledger, getter, {client:client.id, number});
          ledger.db.prepare('INSERT INTO document_change_history(client_id,kind,number,action,actor_id,actor_name,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)').run(client.id,kind,number,tool,actor.actorId,actor.actorName,before ? JSON.stringify(before) : null,JSON.stringify(after));
          return out;
        });
        logActionAudit(client.id, tool, actor, `${kind} ${args.number || result?.number || ""}`.trim());
        return json(res, 200, result);
      }
      const out = callTool(ledger, tool, args || {});
      let cid = null;
      try { if (args && args.client != null && tool !== "delete_client") cid = ledger.getClient(args.client).id; } catch {}
      logActionAudit(cid, tool, actor, JSON.stringify(args || {}).slice(0, 300));
      return json(res, 200, out);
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
    json(res, e.status || 400, { error: e.message });
  }
}).listen(PORT, "127.0.0.1", () => console.log(`JournalBot accounting on 127.0.0.1:${PORT} (Books page /books/, MCP /books/mcp)`));
