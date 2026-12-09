// JournalBot accounting server: MCP endpoint for the bots (/books/mcp) and the Books web page (/books/).
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { openDb } from "./db.js";
import { Ledger } from "./ledger.js";
import { callTool, handleRpc } from "./tools.js";

const here = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.JOURNALBOT_ACCOUNTING_PORT || 8810);
const ledger = new Ledger(openDb());

const readBody = (req) => new Promise((resolve, reject) => {
  let data = "";
  req.on("data", (c) => { data += c; if (data.length > 5_000_000) reject(new Error("Body too large")); });
  req.on("end", () => resolve(data));
  req.on("error", reject);
});
const json = (res, status, body) => { res.writeHead(status, { "content-type": "application/json; charset=utf-8" }); res.end(JSON.stringify(body)); };

// Read-only reports the Books page can fetch with GET.
const REPORTS = new Set(["trial_balance", "profit_and_loss", "balance_sheet", "general_ledger", "list_journal_entries", "get_journal_entry", "list_accounts", "list_clients",
  "list_contacts", "list_invoices", "get_invoice", "list_bills", "get_bill", "receivables_ageing", "payables_ageing",
  "list_bank_statement_lines", "bank_reconciliation", "list_bank_accounts"]);

// Writes the signed-in Books page can POST. Same tools the bots use (balance checks stay in tools/ledger).
const WRITES = new Set([
  "create_client", "rename_client", "delete_client",
  "add_account",
  "draft_journal_entry", "update_draft_entry", "post_journal_entry", "discard_draft_entry", "reverse_journal_entry",
  "add_contact",
  "draft_invoice", "update_draft_invoice", "issue_invoice", "record_invoice_payment", "void_invoice",
  "draft_bill", "update_draft_bill", "issue_bill", "record_bill_payment", "void_bill",
  "add_bank_statement_lines", "match_bank_statement_line", "unmatch_bank_statement_line", "auto_match_bank_statement",
]);

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  let path = url.pathname.replace(/^\/books(?=\/|$)/, "") || "/";
  try {
    if (path === "/health") return json(res, 200, { ok: true, service: "journalbot-accounting" });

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
    res.writeHead(404); res.end("Not found");
  } catch (e) {
    json(res, 400, { error: e.message });
  }
}).listen(PORT, "0.0.0.0", () => console.log(`JournalBot accounting on :${PORT} (Books page /books/, MCP /books/mcp)`));
