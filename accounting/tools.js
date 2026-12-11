// The accounting tools the JournalBot bots can call (MCP), shared by the HTTP and stdio transports.
import { Trade } from "./trade.js";
import { BankRec } from "./bankrec.js";

// Invoices/bills/ageing and bank reconciliation are built on top of the journal ledger.
const extras = new WeakMap();
function mods(ledger) {
  if (!extras.has(ledger)) extras.set(ledger, { trade: new Trade(ledger), bank: new BankRec(ledger) });
  return extras.get(ledger);
}
const lineSchema = {
  type: "object",
  properties: {
    account: { type: "string", description: "Account code (e.g. \"1010\") or exact account name" },
    debit: { type: "number", description: "Debit amount, e.g. 1500.50" },
    credit: { type: "number", description: "Credit amount" },
    description: { type: "string" },
  },
  required: ["account"],
};
const client = { type: "string", description: "Client name (or id). Each client has its own books." };
const invoiceNo = { type: "string", description: "Invoice number, e.g. INV-0001" };
const billNo = { type: "string", description: "Bill number, e.g. BILL-0001" };
const bankAcct = { type: "string", description: "Bank account code or name, default 1010 Bank - current account" };
const docLine = (kind) => ({ type: "object", properties: { description: { type: "string" }, account: { type: "string", description: `${kind === "income" ? "Income" : "Expense"} account code or name` },
  amount: { type: "number" } }, required: ["account", "amount"] });
const date = (d) => ({ type: "string", description: `${d}, YYYY-MM-DD` });

export const TOOLS = [
  { name: "list_clients", description: "List the clients (separate sets of books) in JournalBot.", inputSchema: { type: "object", properties: {} } },
  { name: "create_client", description: "Open a new set of books for a client, with a standard Hong Kong chart of accounts (cash, bank, receivables, payables, capital, income, expenses).",
    inputSchema: { type: "object", properties: { name: { type: "string" }, currency: { type: "string", description: "Default HKD" } }, required: ["name"] } },
  { name: "rename_client", description: "Rename a client. The books stay the same; only the display name changes.",
    inputSchema: { type: "object", properties: { client, name: { type: "string", description: "New client name" } }, required: ["client", "name"] } },
  { name: "delete_client", description: "Delete a client that has no journal entries, invoices, bills or bank statement lines. Refused if the client already has records.",
    inputSchema: { type: "object", properties: { client }, required: ["client"] } },
  { name: "list_accounts", description: "Show a client's chart of accounts.", inputSchema: { type: "object", properties: { client }, required: ["client"] } },
  { name: "add_account", description: "Add an account to a client's chart of accounts.",
    inputSchema: { type: "object", properties: { client, code: { type: "string" }, name: { type: "string" },
      type: { type: "string", enum: ["asset", "liability", "equity", "income", "expense"] } }, required: ["client", "code", "name", "type"] } },
  { name: "draft_journal_entry", description: "Prepare a DRAFT double-entry journal entry. Nothing reaches the books until it is posted. Show the draft to the person and get their OK before posting.",
    inputSchema: { type: "object", properties: { client, date: date("Entry date"), memo: { type: "string" }, reference: { type: "string", description: "Invoice or receipt number" },
      lines: { type: "array", items: lineSchema } }, required: ["client", "date", "lines"] } },
  { name: "update_draft_entry", description: "Change a draft journal entry (date, memo, reference or lines). Posted entries cannot be edited.",
    inputSchema: { type: "object", properties: { client, entry_no: { type: "integer" }, date: date("New date"), memo: { type: "string" }, reference: { type: "string" },
      lines: { type: "array", items: lineSchema } }, required: ["client", "entry_no"] } },
  { name: "post_journal_entry", description: "Post a draft journal entry to the books. Refused if debits do not equal credits. Only post after the person approved the draft.",
    inputSchema: { type: "object", properties: { client, entry_no: { type: "integer" } }, required: ["client", "entry_no"] } },
  { name: "discard_draft_entry", description: "Discard a draft journal entry that is not wanted.",
    inputSchema: { type: "object", properties: { client, entry_no: { type: "integer" } }, required: ["client", "entry_no"] } },
  { name: "reverse_journal_entry", description: "Correct a posted entry by posting a reversing entry (debits and credits swapped). Posted entries are never deleted.",
    inputSchema: { type: "object", properties: { client, entry_no: { type: "integer" }, date: date("Reversal date, default the original date"), memo: { type: "string" } }, required: ["client", "entry_no"] } },
  { name: "get_journal_entry", description: "Show one journal entry with its lines.",
    inputSchema: { type: "object", properties: { client, entry_no: { type: "integer" } }, required: ["client", "entry_no"] } },
  { name: "list_journal_entries", description: "List journal entries, optionally by status (draft, posted, void) and date range.",
    inputSchema: { type: "object", properties: { client, status: { type: "string", enum: ["draft", "posted", "void"] }, from: date("From"), to: date("To"), limit: { type: "integer" } }, required: ["client"] } },
  { name: "general_ledger", description: "General ledger for one account: every posted line with a running balance.",
    inputSchema: { type: "object", properties: { client, account: { type: "string", description: "Account code or name" }, from: date("From"), to: date("To") }, required: ["client", "account"] } },
  { name: "trial_balance", description: "Trial balance as of a date (posted entries only), with debit and credit totals.",
    inputSchema: { type: "object", properties: { client, as_of: date("As of") }, required: ["client"] } },
  { name: "profit_and_loss", description: "Profit and loss (income statement) for a period.",
    inputSchema: { type: "object", properties: { client, from: date("From"), to: date("To") }, required: ["client"] } },
  { name: "balance_sheet", description: "Balance sheet (statement of financial position) as of a date.",
    inputSchema: { type: "object", properties: { client, as_of: date("As of") }, required: ["client"] } },
  // ---------- contacts ----------
  { name: "add_contact", description: "Add a customer or supplier to a client's books, so invoices and bills can belong to them. Type: customer, supplier, or both.",
    inputSchema: { type: "object", properties: { client, name: { type: "string" }, type: { type: "string", enum: ["customer", "supplier", "both"] } }, required: ["client", "name", "type"] } },
  { name: "list_contacts", description: "List a client's customers and suppliers.",
    inputSchema: { type: "object", properties: { client, type: { type: "string", enum: ["customer", "supplier", "both"] } }, required: ["client"] } },
  { name: "update_contact", description: "Rename a contact that has no invoices or bills.", inputSchema: { type: "object", properties: { client, id: { type: "integer" }, name: { type: "string" } }, required: ["client", "id", "name"] } },
  { name: "delete_contact", description: "Remove a customer or supplier with no related documents.", inputSchema: { type: "object", properties: { client, id: { type: "integer" }, type: { type: "string", enum: ["customer", "supplier"] } }, required: ["client", "id", "type"] } },

  // ---------- sales invoices ----------
  { name: "draft_invoice", description: "Prepare a DRAFT sales invoice to a customer (number is automatic if not given). Nothing goes into the books yet. Show the draft to the person and get their OK before issuing it. If the customer is new, they are added automatically.",
    inputSchema: { type: "object", properties: { client, customer: { type: "string", description: "Customer name" }, number: { type: "string", description: "Invoice number, e.g. INV-0001. Leave empty for the next number." },
      date: date("Invoice date"), due_date: date("Payment due date (optional)"), memo: { type: "string" }, lines: { type: "array", items: docLine("income") },
      control_account: { type: "string", description: "Receivables account, default 1100 Accounts receivable" } }, required: ["client", "customer", "date", "lines"] } },
  { name: "update_draft_invoice", description: "Change a draft invoice (customer, dates, memo or lines). Issued invoices cannot be edited; void and redo instead.",
    inputSchema: { type: "object", properties: { client, number: invoiceNo, customer: { type: "string" }, date: date("New invoice date"), due_date: date("New due date"), memo: { type: "string" },
      lines: { type: "array", items: docLine("income") } }, required: ["client", "number"] } },
  { name: "issue_invoice", description: "Issue a draft invoice: posts the journal entry (debit Accounts receivable 1100, credit the income account). Only issue after the person approved the draft.",
    inputSchema: { type: "object", properties: { client, number: invoiceNo }, required: ["client", "number"] } },
  { name: "record_invoice_payment", description: "Record money received from a customer for an issued invoice (part payments allowed). Posts: debit Bank, credit Accounts receivable, and lowers the amount still owed. Confirm the details with the person first.",
    inputSchema: { type: "object", properties: { client, number: invoiceNo, date: date("Payment date"), amount: { type: "number" }, bank_account: bankAcct, reference: { type: "string" } }, required: ["client", "number", "date", "amount"] } },
  { name: "void_invoice", description: "Cancel an invoice. A draft is just marked void. An issued invoice is cancelled by posting reversing journal entries (for the invoice and any payments); nothing is deleted. Ask the person before voiding.",
    inputSchema: { type: "object", properties: { client, number: invoiceNo, date: date("Void date, default today") }, required: ["client", "number"] } },
  { name: "get_invoice", description: "Show one invoice: lines, payments, amount paid and still owed, and its journal entries.",
    inputSchema: { type: "object", properties: { client, number: invoiceNo }, required: ["client", "number"] } },
  { name: "list_invoices", description: "List sales invoices, optionally by status (draft, issued, void), customer, date range, or only those still owed.",
    inputSchema: { type: "object", properties: { client, status: { type: "string", enum: ["draft", "issued", "void"] }, customer: { type: "string" }, from: date("From"), to: date("To"),
      outstanding_only: { type: "boolean" } }, required: ["client"] } },

  // ---------- supplier bills ----------
  { name: "draft_bill", description: "Prepare a DRAFT supplier bill (number is automatic if not given). Nothing goes into the books yet. Show the draft to the person and get their OK before issuing it. If the supplier is new, they are added automatically.",
    inputSchema: { type: "object", properties: { client, supplier: { type: "string", description: "Supplier name" }, number: { type: "string", description: "Bill number (e.g. the supplier's invoice number). Leave empty for the next number." },
      date: date("Bill date"), due_date: date("Payment due date (optional)"), memo: { type: "string" }, lines: { type: "array", items: docLine("expense") },
      control_account: { type: "string", description: "Payables account, default 2000 Accounts payable" } }, required: ["client", "supplier", "date", "lines"] } },
  { name: "update_draft_bill", description: "Change a draft bill (supplier, dates, memo or lines). Issued bills cannot be edited; void and redo instead.",
    inputSchema: { type: "object", properties: { client, number: billNo, supplier: { type: "string" }, date: date("New bill date"), due_date: date("New due date"), memo: { type: "string" },
      lines: { type: "array", items: docLine("expense") } }, required: ["client", "number"] } },
  { name: "issue_bill", description: "Issue a draft bill: posts the journal entry (debit the expense account, credit Accounts payable 2000). Only issue after the person approved the draft.",
    inputSchema: { type: "object", properties: { client, number: billNo }, required: ["client", "number"] } },
  { name: "record_bill_payment", description: "Record money paid to a supplier for an issued bill (part payments allowed). Posts: debit Accounts payable, credit Bank, and lowers the amount still owed. Confirm the details with the person first.",
    inputSchema: { type: "object", properties: { client, number: billNo, date: date("Payment date"), amount: { type: "number" }, bank_account: bankAcct, reference: { type: "string" } }, required: ["client", "number", "date", "amount"] } },
  { name: "void_bill", description: "Cancel a bill. A draft is just marked void. An issued bill is cancelled by posting reversing journal entries (for the bill and any payments); nothing is deleted. Ask the person before voiding.",
    inputSchema: { type: "object", properties: { client, number: billNo, date: date("Void date, default today") }, required: ["client", "number"] } },
  { name: "get_bill", description: "Show one bill: lines, payments, amount paid and still owed, and its journal entries.",
    inputSchema: { type: "object", properties: { client, number: billNo }, required: ["client", "number"] } },
  { name: "list_bills", description: "List supplier bills, optionally by status (draft, issued, void), supplier, date range, or only those still owed.",
    inputSchema: { type: "object", properties: { client, status: { type: "string", enum: ["draft", "issued", "void"] }, supplier: { type: "string" }, from: date("From"), to: date("To"),
      outstanding_only: { type: "boolean" } }, required: ["client"] } },

  // ---------- ageing ----------
  { name: "receivables_ageing", description: "Accounts receivable ageing as of a date: what each customer still owes, split into not yet due, 1-30, 31-60, 61-90 and over 90 days (counted from the due date, or the invoice date if there is no due date).",
    inputSchema: { type: "object", properties: { client, as_of: date("As of") }, required: ["client"] } },
  { name: "payables_ageing", description: "Accounts payable ageing as of a date: what is still owed to each supplier, split into not yet due, 1-30, 31-60, 61-90 and over 90 days (counted from the due date, or the bill date if there is no due date).",
    inputSchema: { type: "object", properties: { client, as_of: date("As of") }, required: ["client"] } },

  // ---------- bank reconciliation ----------
  { name: "add_bank_statement_lines", description: "Copy lines from the bank statement into JournalBot for one bank account. Give them as a list, or paste the statement rows as text (columns: date, description, money in, money out, reference; tab or comma separated). Lines already recorded are skipped.",
    inputSchema: { type: "object", properties: { client, bank_account: bankAcct, lines: { type: "array", items: { type: "object", properties: {
      date: date("Statement date"), description: { type: "string" }, money_in: { type: "number" }, money_out: { type: "number" },
      amount: { type: "number", description: "Use instead of money in/out: positive = money in, negative = money out" }, reference: { type: "string" } }, required: ["date"] } },
      pasted: { type: "string", description: "Statement rows pasted as text" }, allow_duplicates: { type: "boolean", description: "Record a line again even if it looks identical to one already recorded" } }, required: ["client"] } },
  { name: "list_bank_statement_lines", description: "Show the bank statement lines recorded in JournalBot and what each is matched to.",
    inputSchema: { type: "object", properties: { client, bank_account: bankAcct, from: date("From"), to: date("To"), unmatched_only: { type: "boolean" } }, required: ["client"] } },
  { name: "match_bank_statement_line", description: "Match one bank statement line to one posted journal entry on the same bank account. The amount and direction (money in or money out) must be the same.",
    inputSchema: { type: "object", properties: { client, bank_account: bankAcct, statement_line: { type: "integer", description: "Statement line number shown by list_bank_statement_lines" },
      journal_entry: { type: "integer", description: "Journal entry number of the book line" }, journal_line: { type: "integer", description: "Only needed if the entry has more than one line on this bank account" } },
      required: ["client", "statement_line", "journal_entry"] } },
  { name: "unmatch_bank_statement_line", description: "Remove a wrong match between a bank statement line and a book line. Nothing else changes.",
    inputSchema: { type: "object", properties: { client, bank_account: bankAcct, statement_line: { type: "integer" } }, required: ["client", "statement_line"] } },
  { name: "auto_match_bank_statement", description: "Try to match unmatched bank statement lines to posted book lines automatically. Only matches the same amount and direction, with dates the same or within a few days (default 3), and only when there is exactly one possible match. Anything unclear is left for a manual match.",
    inputSchema: { type: "object", properties: { client, bank_account: bankAcct, days: { type: "integer", description: "How many days apart the dates may be, default 3" }, as_of: date("Only look at items up to this date") }, required: ["client"] } },
  { name: "bank_reconciliation", description: "Bank reconciliation as of a date: balance per books, balance per bank statement (from the statement lines recorded), unmatched book items, unmatched statement items, and whether it reconciles.",
    inputSchema: { type: "object", properties: { client, bank_account: bankAcct, as_of: date("As of"),
      statement_closing_balance: { type: "number", description: "Optional: the closing balance printed on the bank statement, to check that all statement lines were recorded" } }, required: ["client"] } },
];

export function callTool(ledger, name, a = {}) {
  switch (name) {
    case "list_clients": return ledger.listClients();
    case "create_client": return ledger.createClient(a.name, a.currency);
    case "rename_client": return ledger.renameClient(a.client, a.name);
    case "delete_client": return ledger.deleteClient(a.client);
    case "list_accounts": return ledger.listAccounts(a.client);
    case "add_account": return ledger.addAccount(a.client, a.code, a.name, a.type);
    case "draft_journal_entry": return ledger.createDraft(a.client, a);
    case "update_draft_entry": return ledger.updateDraft(a.client, a.entry_no, a);
    case "post_journal_entry": return ledger.postEntry(a.client, a.entry_no);
    case "discard_draft_entry": return ledger.discardDraft(a.client, a.entry_no);
    case "reverse_journal_entry": return ledger.reverseEntry(a.client, a.entry_no, a);
    case "get_journal_entry": return ledger.getEntry(a.client, a.entry_no);
    case "list_journal_entries": return ledger.listEntries(a.client, a);
    case "general_ledger": return ledger.generalLedger(a.client, a.account, a);
    case "trial_balance": return ledger.trialBalance(a.client, a);
    case "profit_and_loss": return ledger.profitAndLoss(a.client, a);
    case "balance_sheet": return ledger.balanceSheet(a.client, a);
    // contacts
    case "add_contact": return mods(ledger).trade.addContact(a.client, a.name, a.type);
    case "list_contacts": return mods(ledger).trade.listContacts(a.client, a);
    case "update_contact": return mods(ledger).trade.updateContact(a.client, a.id, a.name);
    case "delete_contact": return mods(ledger).trade.deleteContact(a.client, a.id, a.type);
    // invoices
    case "draft_invoice": return mods(ledger).trade.createDraft(a.client, "invoice", { ...a, contact: a.customer });
    case "update_draft_invoice": return mods(ledger).trade.updateDraft(a.client, "invoice", a.number, { ...a, contact: a.customer });
    case "issue_invoice": return mods(ledger).trade.issue(a.client, "invoice", a.number);
    case "record_invoice_payment": return mods(ledger).trade.recordPayment(a.client, "invoice", a.number, a);
    case "void_invoice": return mods(ledger).trade.voidDocument(a.client, "invoice", a.number, a);
    case "get_invoice": return mods(ledger).trade.getDocument(a.client, "invoice", a.number);
    case "list_invoices": return mods(ledger).trade.listDocuments(a.client, "invoice", { ...a, contact: a.customer });
    // bills
    case "draft_bill": return mods(ledger).trade.createDraft(a.client, "bill", { ...a, contact: a.supplier });
    case "update_draft_bill": return mods(ledger).trade.updateDraft(a.client, "bill", a.number, { ...a, contact: a.supplier });
    case "issue_bill": return mods(ledger).trade.issue(a.client, "bill", a.number);
    case "record_bill_payment": return mods(ledger).trade.recordPayment(a.client, "bill", a.number, a);
    case "void_bill": return mods(ledger).trade.voidDocument(a.client, "bill", a.number, a);
    case "get_bill": return mods(ledger).trade.getDocument(a.client, "bill", a.number);
    case "list_bills": return mods(ledger).trade.listDocuments(a.client, "bill", { ...a, contact: a.supplier });
    // ageing
    case "receivables_ageing": return mods(ledger).trade.ageing(a.client, "invoice", a);
    case "payables_ageing": return mods(ledger).trade.ageing(a.client, "bill", a);
    // bank reconciliation
    case "add_bank_statement_lines": return mods(ledger).bank.addStatementLines(a.client, a);
    case "list_bank_statement_lines": return mods(ledger).bank.listStatementLines(a.client, a);
    case "match_bank_statement_line": return mods(ledger).bank.match(a.client, a);
    case "unmatch_bank_statement_line": return mods(ledger).bank.unmatch(a.client, a);
    case "auto_match_bank_statement": return mods(ledger).bank.autoMatch(a.client, a);
    case "bank_reconciliation": return mods(ledger).bank.report(a.client, a);
    case "list_bank_accounts": return mods(ledger).bank.bankAccounts(a.client);
    default: throw new Error(`Unknown tool ${name}`);
  }
}

export const SERVER_INFO = { name: "journalbot-accounting", version: "0.2.0" };
export const INSTRUCTIONS =
  "JournalBot accounting. Every client has separate double-entry books. Workflow: prepare a draft (journal entry, sales invoice or supplier bill), " +
  "show the draft to the person, and only post the journal entry or issue the invoice/bill after they approve. Debits must equal credits. " +
  "Never edit or delete posted entries or issued invoices/bills; correct them with a reversing entry or by voiding. " +
  "Also: customer and supplier payments against invoices/bills, receivables and payables ageing, and bank reconciliation.";

/** Handle one JSON-RPC message. Returns a response object, or null for notifications. */
export function handleRpc(ledger, msg) {
  const { id, method, params } = msg || {};
  const reply = (result) => ({ jsonrpc: "2.0", id, result });
  const error = (code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });
  if (id === undefined || id === null) return null;
  switch (method) {
    case "initialize":
      return reply({ protocolVersion: params?.protocolVersion || "2025-03-26", capabilities: { tools: {} }, serverInfo: SERVER_INFO, instructions: INSTRUCTIONS });
    case "ping": return reply({});
    case "tools/list": return reply({ tools: TOOLS });
    case "tools/call": {
      try {
        const result = callTool(ledger, params?.name, params?.arguments || {});
        return reply({ content: [{ type: "text", text: JSON.stringify(result, null, 2) }] });
      } catch (e) {
        return reply({ content: [{ type: "text", text: `Error: ${e.message}` }], isError: true });
      }
    }
    default: return error(-32601, `Method not found: ${method}`);
  }
}
