// The accounting tools the JournalBot bots can call (MCP), shared by the HTTP and stdio transports.
import { Trade } from "./trade.js";
import { Crm } from "./crm.js";
import { BankRec } from "./bankrec.js";
import { createBooksModules } from "./books-modules.js";
import { BankRules } from "./bankrules.js";
import { FixedAssets } from "./assets.js";
import { computePbcChecklist } from "./pbc-checker.mjs";
import { previewBulkBankAutoPost, executeBulkBankAutoPost } from "./bank-autopost.mjs";
import { buildClientQueryList } from "./client-queries.mjs";
import { computeHkStatPack } from "./hk-statpack.mjs";
import { getOpsSetting } from "./ops-scheduler.mjs";
import { DEFAULT_AUDIT_RULES } from "./doc-prompts.mjs";

// Invoices/bills/ageing and bank reconciliation are built on top of the journal ledger.
const extras = new WeakMap();
function mods(ledger) {
  if (!extras.has(ledger)) {
    const trade = new Trade(ledger);
    const bank = new BankRec(ledger);
    bank.setTradeModule({ Trade });
    const assets = new FixedAssets(ledger);
    bank._assets = assets;
    const rules = new BankRules(ledger, bank);
    const books = createBooksModules(ledger);
    const crm = new Crm(ledger, trade, books);
    extras.set(ledger, { trade, bank, books, rules, assets, crm });
  }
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
  { name: "update_contact", description: "Update a contact's name, type, addresses, bank details, defaults or credit limit.", inputSchema: { type: "object", properties: { client, id: { type: "integer" }, name: { type: "string" }, type: { type: "string", enum: ["customer", "supplier", "both"] } }, required: ["client", "id"] } },
  { name: "get_contact", description: "Show one contact with balances, groups and recent activity.", inputSchema: { type: "object", properties: { client, id: { type: "integer" }, as_of: { type: "string" } }, required: ["client", "id"] } },
  { name: "merge_contacts", description: "Merge a duplicate contact into another. Re-points invoices, bills, quotes, POs and groups; keeps the destination contact.", inputSchema: { type: "object", properties: { client, from_id: { type: "integer" }, into_id: { type: "integer" } }, required: ["client", "from_id", "into_id"] } },
  { name: "add_contacts_to_group", description: "Add contacts to a contact group.", inputSchema: { type: "object", properties: { client, group_id: { type: "integer" }, contact_ids: { type: "array", items: { type: "integer" } } }, required: ["client", "group_id", "contact_ids"] } },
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
    inputSchema: { type: "object", properties: { client, number: invoiceNo, date: date("Payment date"), amount: { type: "number" }, bank_account: bankAcct, reference: { type: "string" }, allow_overpayment: { type: "boolean" } }, required: ["client", "number", "date", "amount"] } },
  { name: "record_advance", description: "Record an unallocated customer receipt or supplier payment before an invoice or bill exists.", inputSchema:{type:"object",properties:{client,kind:{type:"string",enum:["invoice","bill"]},contact:{type:"string"},date:date("Payment date"),amount:{type:"number"},bank_account:bankAcct,reference:{type:"string"}},required:["client","kind","contact","date","amount"]} },
  { name: "list_advances", description: "List customer or supplier advances and their allocations.", inputSchema:{type:"object",properties:{client,kind:{type:"string",enum:["invoice","bill"]}},required:["client"]} },
  { name: "allocate_advance", description: "Allocate an advance to a document for the same contact.", inputSchema:{type:"object",properties:{client,id:{type:"integer"},document:{type:"string"},amount:{type:"number"},date:date("Allocation date")},required:["client","id","document","amount","date"]} },
  { name: "remove_advance_allocation", description: "Remove an advance allocation.", inputSchema:{type:"object",properties:{client,id:{type:"integer"},date:date("Removal date")},required:["client","id","date"]} },
  { name: "reverse_advance", description: "Reverse an advance after removing allocations and unmatching the bank statement.", inputSchema:{type:"object",properties:{client,id:{type:"integer"},date:date("Reversal date"),reason:{type:"string"}},required:["client","id","date"]} },
  { name: "list_overpayments", description: "List available customer or supplier overpayments.", inputSchema: { type: "object", properties: { client, kind: {type:"string",enum:["invoice","bill"]} }, required:["client"] } },
  { name: "allocate_overpayment", description: "Allocate an available overpayment to an issued invoice or bill for the same contact.", inputSchema: { type:"object", properties:{client,id:{type:"integer"},document:{type:"string"},amount:{type:"number"},date:date("Allocation date")},required:["client","id","document","amount","date"] } },
  { name: "remove_overpayment_allocation", description: "Remove an overpayment allocation with an effective date.", inputSchema: {type:"object",properties:{client,id:{type:"integer"},date:date("Removal date")},required:["client","id","date"]} },
  { name: "reverse_invoice_payment", description: "Reverse one invoice payment after unmatching its bank statement line.",
    inputSchema: { type: "object", properties: { client, number: invoiceNo, journal_entry: { type: "integer" }, date: date("Reversal date"), reason: { type: "string" } }, required: ["client", "number", "journal_entry", "date"] } },
  { name: "reverse_bill_payment", description: "Reverse one bill payment after unmatching its bank statement line.",
    inputSchema: { type: "object", properties: { client, number: billNo, journal_entry: { type: "integer" }, date: date("Reversal date"), reason: { type: "string" } }, required: ["client", "number", "journal_entry", "date"] } },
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
    inputSchema: { type: "object", properties: { client, number: billNo, date: date("Payment date"), amount: { type: "number" }, bank_account: bankAcct, reference: { type: "string" }, allow_overpayment: { type: "boolean" } }, required: ["client", "number", "date", "amount"] } },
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
  { name: "get_org_settings", description: "Organisation details and financial settings.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" } }, required: ["client"] } },
  { name: "update_org_settings", description: "Update organisation or financial settings.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" } }, required: ["client"] } },
  { name: "list_tax_rates", description: "List tax rates.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" } }, required: ["client"] } },
  { name: "add_tax_rate", description: "Add a tax rate with optional components.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, name: { type: "string" }, rate: { type: "number" }, kind: { type: "string" }, components: { type: "array" }, active: { type: "boolean" } }, required: ["client", "name"] } },
  { name: "update_tax_rate", description: "Update a tax rate or its components.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" }, name: { type: "string" }, rate: { type: "number" }, kind: { type: "string" }, components: { type: "array" }, active: { type: "boolean" } }, required: ["client", "id"] } },
  { name: "delete_tax_rate", description: "Delete a tax rate not in use.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" } }, required: ["client", "id"] } },
  { name: "get_tax_settings", description: "Tax basis, IDs, period and defaults.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" } }, required: ["client"] } },
  { name: "update_tax_settings", description: "Update tax financial settings.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" } }, required: ["client"] } },
  { name: "sales_tax_summary", description: "Sales tax summary by rate, component or account type.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, from: { type: "string" }, to: { type: "string" }, group_by: { type: "string" }, basis: { type: "string" } }, required: ["client"] } },
  { name: "sales_tax_audit", description: "Sales tax audit line drilldown.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, from: { type: "string" }, to: { type: "string" }, basis: { type: "string" }, tax_rate_id: { type: "integer" } }, required: ["client"] } },
  { name: "list_tax_returns", description: "List draft and published tax return snapshots.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" } }, required: ["client"] } },
  { name: "get_tax_return", description: "Get a tax return snapshot.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" } }, required: ["client", "id"] } },
  { name: "save_tax_return_draft", description: "Save a draft tax return snapshot for a period.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, from: { type: "string" }, to: { type: "string" }, basis: { type: "string" }, group_by: { type: "string" }, note: { type: "string" }, id: { type: "integer" } }, required: ["client", "from", "to"] } },
  { name: "publish_tax_return", description: "Publish a draft tax return as an immutable snapshot.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" } }, required: ["client", "id"] } },
  { name: "profits_tax_provision", description: "Post Hong Kong profits tax provision journal to 5700/2300.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, year_end: { type: "string" }, amount: { type: "number" }, date: { type: "string" }, memo: { type: "string" } }, required: ["client", "amount"] } },
  { name: "list_tracking_categories", description: "List tracking categories.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" } }, required: ["client"] } },
  { name: "add_tracking_category", description: "Add a tracking category.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, name: { type: "string" }, options: { type: "array", items: { type: "string" } } }, required: ["client", "name"] } },
  { name: "list_products", description: "List products and services.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" } }, required: ["client"] } },
  { name: "add_product", description: "Add a product or service.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, name: { type: "string" }, code: { type: "string" }, kind: { type: "string" }, sales_price: { type: "number" }, purchase_price: { type: "number" } }, required: ["client", "name"] } },
  { name: "list_contact_groups", description: "List contact groups.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" } }, required: ["client"] } },
  { name: "add_contact_group", description: "Add a contact group.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, name: { type: "string" }, contact_ids: { type: "array", items: { type: "integer" } } }, required: ["client", "name"] } },
  { name: "archive_contact", description: "Archive or restore a contact.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" }, archived: { type: "boolean" } }, required: ["client", "id"] } },
  { name: "list_archived_contacts", description: "List archived contacts.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" } }, required: ["client"] } },
  { name: "list_quotes", description: "List sales quotes.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, status: { type: "string" } }, required: ["client"] } },
  { name: "draft_quote", description: "Create a draft quote.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, contact: {}, number: { type: "string" }, date: { type: "string" }, expiry_date: { type: "string" }, memo: { type: "string" }, lines: { type: "array" } }, required: ["client", "contact", "lines"] } },
  { name: "update_quote_status", description: "Update quote status.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, number: { type: "string" }, status: { type: "string" } }, required: ["client", "number", "status"] } },
  { name: "list_purchase_orders", description: "List purchase orders.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, status: { type: "string" } }, required: ["client"] } },
  { name: "draft_purchase_order", description: "Create a draft purchase order.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, contact: {}, number: { type: "string" }, date: { type: "string" }, delivery_date: { type: "string" }, memo: { type: "string" }, lines: { type: "array" } }, required: ["client", "contact", "lines"] } },
  { name: "update_purchase_order_status", description: "Update purchase order status.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, number: { type: "string" }, status: { type: "string" } }, required: ["client", "number", "status"] } },
  { name: "list_credit_notes", description: "List credit notes.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, kind: { type: "string" } }, required: ["client"] } },
  { name: "draft_credit_note", description: "Create a draft credit note.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, kind: { type: "string" }, contact: {}, number: { type: "string" }, date: { type: "string" }, memo: { type: "string" }, lines: { type: "array" } }, required: ["client", "kind", "contact", "lines"] } },
  { name: "issue_credit_note", description: "Issue a draft credit note.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, number: { type: "string" }, kind: { type: "string" } }, required: ["client", "number", "kind"] } },
  { name: "void_credit_note", description: "Void a draft or reverse an issued credit note, preserving its journal history.", inputSchema: { type: "object", properties: { client: { type: "string" }, number: { type: "string" }, kind: { type: "string", enum: ["sales", "purchase"] }, date: { type: "string" }, reason: { type: "string" } }, required: ["client", "number", "kind"] } },
  { name: "allocate_credit_note", description: "Apply an issued credit note to an invoice or bill belonging to the same contact.", inputSchema: { type: "object", properties: { client: { type: "string" }, kind: { type: "string", enum: ["sales", "purchase"] }, number: { type: "string" }, document: { type: "string" }, amount: { type: "number" }, date: { type: "string" } }, required: ["client", "number", "kind", "document", "amount", "date"] } },
  { name: "remove_credit_allocation", description: "Remove a credit allocation with an effective date, retaining its history.", inputSchema: { type: "object", properties: { client: { type: "string" }, id: { type: "integer" }, date: { type: "string" } }, required: ["client", "id", "date"] } },
  { name: "list_bank_rules", description: "List bank rules.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" } }, required: ["client"] } },
  { name: "add_bank_rule", description: "Add a bank rule.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, name: { type: "string" }, match_value: { type: "string" }, account_code: { type: "string" }, match_field: { type: "string" }, match_type: { type: "string" }, direction: { type: "string" }, contact_name: { type: "string" } }, required: ["client", "name", "account_code"] } },
  { name: "delete_bank_rule", description: "Delete a bank rule.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" } }, required: ["client", "id"] } },
  { name: "list_fixed_assets", description: "List fixed assets, optionally showing posted depreciation as of a date.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, as_of: date("As of") }, required: ["client"] } },
  { name: "add_fixed_asset", description: "Register a fixed asset.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, name: { type: "string" }, purchase_date: { type: "string" }, purchase_price: { type: "number" }, useful_life_years: { type: "number" } }, required: ["client", "name"] } },
  { name: "list_projects", description: "List projects with optional status filter (draft, in_progress, closed).", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, status: { type: "string" }, assigned: { type: "string" } }, required: ["client"] } },
  { name: "get_project", description: "Get one project with tasks, expenses, time, profitability.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" } }, required: ["client", "id"] } },
  { name: "add_project", description: "Add a project linked to a contact.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, name: { type: "string" }, contact: {}, deadline: { type: "string" }, estimate_hours: { type: "number" }, estimate_amount: { type: "number" }, estimate_from_tasks: { type: "boolean" }, status: { type: "string" }, visibility: { type: "string" } }, required: ["client", "name", "contact"] } },
  { name: "update_project", description: "Update project fields.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" }, name: { type: "string" }, contact: {}, deadline: { type: "string" }, estimate_amount: { type: "number" }, estimate_from_tasks: { type: "boolean" }, status: { type: "string" }, visibility: { type: "string" } }, required: ["client", "id"] } },
  { name: "update_project_status", description: "Update project status.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" }, status: { type: "string" } }, required: ["client", "id", "status"] } },
  { name: "duplicate_project", description: "Duplicate a project.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" } }, required: ["client", "id"] } },
  { name: "delete_project", description: "Delete a project if it has no linked invoices.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" } }, required: ["client", "id"] } },
  { name: "list_time_entries", description: "List time entries.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, project_id: { type: "integer" }, from: { type: "string" }, to: { type: "string" }, staff_name: { type: "string" } }, required: ["client"] } },
  { name: "add_time_entry", description: "Add a time entry.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, project_id: { type: "integer" }, task_id: { type: "integer" }, staff_name: { type: "string" }, date: { type: "string" }, hours: { type: "number" }, description: { type: "string" }, billable: { type: "boolean" }, start_time: { type: "string" }, end_time: { type: "string" } }, required: ["client", "project_id"] } },
  { name: "update_time_entry", description: "Update a time entry.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" }, task_id: { type: "integer" }, staff_name: { type: "string" }, date: { type: "string" }, hours: { type: "number" }, description: { type: "string" }, billable: { type: "boolean" }, start_time: { type: "string" }, end_time: { type: "string" } }, required: ["client", "id"] } },
  { name: "delete_time_entry", description: "Delete a time entry.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" } }, required: ["client", "id"] } },
  { name: "mark_time_invoiced", description: "Mark time entries as invoiced.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, project_id: { type: "integer" }, task_id: { type: "integer" }, time_entry_ids: { type: "array", items: { type: "integer" } }, document_id: { type: "integer" } }, required: ["client", "project_id"] } },
  { name: "staff_time_overview", description: "Staff time overview.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, from: { type: "string" }, to: { type: "string" } }, required: ["client"] } },
  { name: "add_project_task", description: "Add a task to a project.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, project_id: { type: "integer" }, name: { type: "string" }, charge_type: { type: "string" }, rate: { type: "number" }, estimated_hours: { type: "number" }, fixed_amount: { type: "number" } }, required: ["client", "project_id", "name"] } },
  { name: "update_project_task", description: "Update a project task.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" }, name: { type: "string" }, charge_type: { type: "string" }, rate: { type: "number" }, estimated_hours: { type: "number" }, fixed_amount: { type: "number" } }, required: ["client", "id"] } },
  { name: "delete_project_task", description: "Delete a project task.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" } }, required: ["client", "id"] } },
  { name: "add_project_expense", description: "Add a project expense or estimated expense.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, project_id: { type: "integer" }, name: { type: "string" }, kind: { type: "string" }, date: { type: "string" }, quantity: { type: "number" }, cost_unit: { type: "number" }, charge_type: { type: "string" }, markup_pct: { type: "number" }, charge_amount: { type: "number" } }, required: ["client", "project_id"] } },
  { name: "update_project_expense", description: "Update a project expense.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" }, name: { type: "string" }, date: { type: "string" }, quantity: { type: "number" }, cost_unit: { type: "number" }, charge_type: { type: "string" }, markup_pct: { type: "number" }, charge_amount: { type: "number" } }, required: ["client", "id"] } },
  { name: "delete_project_expense", description: "Delete a project expense.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" } }, required: ["client", "id"] } },
  { name: "assign_project_staff", description: "Assign staff names to a project.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, project_id: { type: "integer" }, staff_names: { type: "array", items: { type: "string" } } }, required: ["client", "project_id"] } },
  { name: "list_staff_cost_rates", description: "List staff cost rates.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" } }, required: ["client"] } },
  { name: "update_staff_cost_rate", description: "Set a staff hourly cost rate.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, staff_name: { type: "string" }, hourly_cost: { type: "number" } }, required: ["client", "staff_name"] } },
  { name: "invoice_project", description: "Create a DRAFT sales invoice linked to a project. Does not issue.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, project_id: { type: "integer" }, mode: { type: "string" }, amount: { type: "number" }, percent: { type: "number" }, memo: { type: "string" } }, required: ["client", "project_id"] } },
  { name: "quote_project", description: "Create a DRAFT quote linked to a project.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, project_id: { type: "integer" }, memo: { type: "string" } }, required: ["client", "project_id"] } },
  { name: "list_expenses", description: "List expenses.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, status: { type: "string" } }, required: ["client"] } },
  { name: "add_expense", description: "Add an expense.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, date: { type: "string" }, description: { type: "string" }, amount: { type: "number" }, account_code: { type: "string" } }, required: ["client", "amount"] } },
  { name: "update_expense_status", description: "Update expense status.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" }, status: { type: "string" } }, required: ["client", "id", "status"] } },
  { name: "list_repeating", description: "List repeating schedules.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, kind: { type: "string" } }, required: ["client"] } },
  { name: "add_repeating", description: "Add a repeating schedule.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, kind: { type: "string" }, name: { type: "string" }, every_n: { type: "integer" }, unit: { type: "string" }, next_date: { type: "string" }, end_date: { type: "string" }, payload: { type: "object" } }, required: ["client", "kind", "next_date"] } },
  { name: "delete_repeating", description: "Delete a repeating schedule.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" } }, required: ["client", "id"] } },
  { name: "get_homepage_widgets", description: "Homepage widget settings.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" } }, required: ["client"] } },
  { name: "set_homepage_widgets", description: "Show or hide homepage widgets.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, widgets: { type: "array" } }, required: ["client", "widgets"] } },
  { name: "list_currencies", description: "List currencies.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" } }, required: ["client"] } },
  { name: "add_currency", description: "Add or update a currency.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, code: { type: "string" }, rate: { type: "number" } }, required: ["client", "code"] } },
  { name: "sales_tax_report", description: "Sales tax report.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, from: { type: "string" }, to: { type: "string" } }, required: ["client"] } },
  { name: "business_snapshot", description: "Business snapshot.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, as_of: { type: "string" }, from: { type: "string" } }, required: ["client"] } },
  { name: "cash_summary", description: "Cash summary.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, from: { type: "string" }, to: { type: "string" } }, required: ["client"] } },
  { name: "short_term_cash_flow", description: "Short-term cash flow.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, as_of: { type: "string" } }, required: ["client"] } },
  { name: "global_search", description: "Search contacts and transactions.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, q: { type: "string" } }, required: ["client", "q"] } },
  { name: "money_transfer", description: "Transfer between bank accounts.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, date: { type: "string" }, amount: { type: "number" }, from_account: { type: "string" }, to_account: { type: "string" }, memo: { type: "string" } }, required: ["client", "amount", "from_account", "to_account"] } },
  { name: "spend_money", description: "Spend money from bank.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, date: { type: "string" }, amount: { type: "number" }, bank_account: { type: "string" }, expense_account: { type: "string" }, contact: { type: "string" }, memo: { type: "string" } }, required: ["client", "amount", "bank_account", "expense_account"] } },
  { name: "receive_money", description: "Receive money into bank.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, date: { type: "string" }, amount: { type: "number" }, bank_account: { type: "string" }, income_account: { type: "string" }, contact: { type: "string" }, memo: { type: "string" } }, required: ["client", "amount", "bank_account", "income_account"] } },
  { name: "journal_report", description: "Journal report.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, from: { type: "string" }, to: { type: "string" } }, required: ["client"] } },
  { name: "cash_flow_statement", description: "Statement of cash flows (direct method) with operating, investing and financing.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, from: { type: "string" }, to: { type: "string" } }, required: ["client"] } },
  { name: "list_budgets", description: "List budgets by account and period.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, period: { type: "string" } }, required: ["client"] } },
  { name: "upsert_budget", description: "Create or update a budget amount for an account and period (YYYY or YYYY-MM).", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, account_code: { type: "string" }, period: { type: "string" }, amount: { type: "number" } }, required: ["client", "account_code", "period", "amount"] } },
  { name: "delete_budget", description: "Delete a budget row.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, account_code: { type: "string" }, period: { type: "string" } }, required: ["client", "account_code", "period"] } },
  { name: "list_saved_reports", description: "List saved custom reports for a client.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, status: { type: "string" } }, required: ["client"] } },
  { name: "save_saved_report", description: "Save a custom report definition on the server.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, name: { type: "string" }, tab: { type: "string" }, status: { type: "string" }, from: { type: "string" }, to: { type: "string" }, compare: { type: "string" }, mode: { type: "string" } }, required: ["client", "name", "tab"] } },
  { name: "delete_saved_report", description: "Delete a saved custom report.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, id: { type: "integer" } }, required: ["client", "id"] } },
  { name: "setup_guide_status", description: "Setup guide progress.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" } }, required: ["client"] } },
  { name: "close_financial_year", description: "Close a financial year by rolling income and expense balances into Retained Earnings.", inputSchema: { type: "object", properties: { client: { type: "string" }, year_end: { type: "string", description: "YYYY-MM-DD" }, retained_earnings_account: { type: "string" }, lock_period: { type: "boolean" }, memo: { type: "string" } }, required: ["client", "year_end"] } },
  { name: "post_opening_balances", description: "Post balanced opening / conversion balances on a conversion date.", inputSchema: { type: "object", properties: { client: { type: "string" }, date: { type: "string", description: "YYYY-MM-DD" }, balances: { type: "array" }, memo: { type: "string" }, reference: { type: "string" } }, required: ["client", "date", "balances"] } },
  { name: "set_fx_rate", description: "Set a dated exchange rate (1 foreign unit = rate base units).", inputSchema: { type: "object", properties: { client: { type: "string" }, currency: { type: "string" }, date: { type: "string" }, rate: { type: "number" } }, required: ["client", "currency", "rate"] } },
  { name: "get_fx_rate", description: "Look up the effective exchange rate for a currency as of a date.", inputSchema: { type: "object", properties: { client: { type: "string" }, currency: { type: "string" }, date: { type: "string" } }, required: ["client", "currency"] } },
  { name: "revalue_foreign_currency", description: "Preview or post period-end unrealized FX revaluation for open foreign-currency AR/AP.", inputSchema: { type: "object", properties: { client: { type: "string" }, as_of: { type: "string" }, rates: { type: "object" }, post: { type: "boolean" }, auto_reverse_date: { type: "string" }, memo: { type: "string" } }, required: ["client", "as_of"] } },
  { name: "get_pbc_checklist", description: "Check Stage 1 PBC document completeness (5 HK CPA buckets), 12+1 month bank statement continuity, opening balances, and unresolved items for a client and financial year.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, fy_end: { type: "string", description: "Optional FY end YYYY-MM-DD (defaults to client FYE)" } }, required: ["client"] } },
  { name: "run_bank_autopost", description: "Stage 2 Track B: Preview (post=false) or execute (post=true) bulk auto-bookkeeping for unmatched bank statement lines using bank rules, HK vendor dictionary, and SOP [待核實] fallback.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, bank_account: { type: "string", description: "Bank account code, default 1010" }, default_in_account: { type: "string", description: "Default revenue account for unknown inflows, default 4000" }, default_out_account: { type: "string", description: "Default expense account for unknown outflows, default 5300" }, post: { type: "boolean", description: "false to preview only, true to post & reconcile" } }, required: ["client"] } },
  { name: "get_client_queries", description: "Stage 3: Get unified Client Query & Exception List merging [待核實]/unreconciled bank lines and document audit exceptions with PII-masked polite client questions and .xlsx download link.", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, lang: { type: "string", enum: ["tc", "en"], description: "Language for client questions, default tc" } }, required: ["client"] } },
  { name: "get_audit_pack_summary", description: "Stage 4 & 5: Run Pre-FS bank tie-out sanity check, comparative P&L/BS summary, BIR51 two-tiered HK Profits Tax computation, and return direct download links for Draft Audit Report (.docx & .pdf).", inputSchema: { type: "object", properties: { client: { type: "string", description: "Client id or name" }, from: { type: "string", description: "Optional FY start YYYY-MM-DD" }, to: { type: "string", description: "Optional FY end YYYY-MM-DD" } }, required: ["client"] } },
  // CRM module
  { name: "crm_overview", description: "CRM dashboard KPIs, pipeline funnel, forecast breakdown, leads by source, upcoming closes, and recent activities.", inputSchema: { type: "object", properties: { client, date_range: { type: "string" }, owner: { type: "string" } }, required: ["client"] } },
  { name: "crm_list_leads", description: "List CRM leads.", inputSchema: { type: "object", properties: { client, status: { type: "string" }, source: { type: "string" }, rating: { type: "string" }, owner: { type: "string" }, search: { type: "string" } }, required: ["client"] } },
  { name: "crm_get_lead", description: "Get a single CRM lead with activities and conversion links.", inputSchema: { type: "object", properties: { client, id: { type: "number" } }, required: ["client", "id"] } },
  { name: "crm_save_lead", description: "Create or update a CRM lead.", inputSchema: { type: "object", properties: { client, id: { type: "number" }, name: { type: "string" }, company_name: { type: "string" }, job_title: { type: "string" }, email: { type: "string" }, phone: { type: "string" }, source: { type: "string" }, status: { type: "string" }, rating: { type: "string" }, owner_name: { type: "string" }, estimated_value: { type: "number" }, currency: { type: "string" }, notes: { type: "string" } }, required: ["client", "name"] } },
  { name: "crm_delete_lead", description: "Delete a CRM lead.", inputSchema: { type: "object", properties: { client, id: { type: "number" } }, required: ["client", "id"] } },
  { name: "crm_convert_lead", description: "Convert a CRM lead into a Contact/Company and optionally a Deal.", inputSchema: { type: "object", properties: { client, id: { type: "number" }, contact_mode: { type: "string" }, contact_id: { type: "number" }, company_name: { type: "string" }, contact_type: { type: "string" }, create_deal: { type: "boolean" }, deal_name: { type: "string" }, deal_amount: { type: "number" }, stage_id: { type: "number" }, expected_close_date: { type: "string" }, owner_name: { type: "string" } }, required: ["client", "id"] } },
  { name: "crm_list_pipelines", description: "List CRM pipelines and stages.", inputSchema: { type: "object", properties: { client }, required: ["client"] } },
  { name: "crm_list_deals", description: "List CRM deals.", inputSchema: { type: "object", properties: { client, pipeline_id: { type: "number" }, stage_id: { type: "number" }, owner: { type: "string" }, forecast_category: { type: "string" }, contact_id: { type: "number" }, status: { type: "string" }, search: { type: "string" } }, required: ["client"] } },
  { name: "crm_get_deal", description: "Get a single CRM deal with stages, history, activities, and linked quotes/invoices.", inputSchema: { type: "object", properties: { client, id: { type: "number" } }, required: ["client", "id"] } },
  { name: "crm_save_deal", description: "Create or update a CRM deal.", inputSchema: { type: "object", properties: { client, id: { type: "number" }, name: { type: "string" }, pipeline_id: { type: "number" }, stage_id: { type: "number" }, contact_id: { type: "number" }, contact_name: { type: "string" }, amount: { type: "number" }, currency: { type: "string" }, expected_close_date: { type: "string" }, probability_override: { type: "number" }, forecast_category: { type: "string" }, owner_name: { type: "string" }, source: { type: "string" }, next_step: { type: "string" }, description: { type: "string" }, lost_reason: { type: "string" } }, required: ["client", "name"] } },
  { name: "crm_move_deal_stage", description: "Move a CRM deal to another pipeline stage.", inputSchema: { type: "object", properties: { client, id: { type: "number" }, stage_id: { type: "number" }, lost_reason: { type: "string" }, changed_by: { type: "string" } }, required: ["client", "id", "stage_id"] } },
  { name: "crm_delete_deal", description: "Delete a CRM deal.", inputSchema: { type: "object", properties: { client, id: { type: "number" } }, required: ["client", "id"] } },
  { name: "crm_deal_create_quote", description: "Create a draft Quote from a CRM deal and link it.", inputSchema: { type: "object", properties: { client, id: { type: "number" }, description: { type: "string" }, account: { type: "string" }, expiry_date: { type: "string" }, memo: { type: "string" } }, required: ["client", "id"] } },
  { name: "crm_deal_create_invoice", description: "Create a draft Invoice from a CRM deal and its line items and link it.", inputSchema: { type: "object", properties: { client, id: { type: "number" }, description: { type: "string" }, account: { type: "string" }, due_date: { type: "string" }, memo: { type: "string" } }, required: ["client", "id"] } },
  { name: "crm_save_deal_line_item", description: "Add or update a product/service line item on a CRM deal.", inputSchema: { type: "object", properties: { client, deal_id: { type: "number" }, id: { type: "number" }, product_code: { type: "string" }, description: { type: "string" }, account_code: { type: "string" }, quantity: { type: "number" }, unit_price: { type: "number" }, discount_pct: { type: "number" } }, required: ["client", "deal_id", "description"] } },
  { name: "crm_delete_deal_line_item", description: "Delete a line item from a CRM deal.", inputSchema: { type: "object", properties: { client, deal_id: { type: "number" }, id: { type: "number" } }, required: ["client", "deal_id", "id"] } },
  { name: "crm_list_company_people", description: "List individual people associated with a company.", inputSchema: { type: "object", properties: { client, contact_id: { type: "number" } }, required: ["client", "contact_id"] } },
  { name: "crm_save_company_person", description: "Create or update a person associated with a company.", inputSchema: { type: "object", properties: { client, contact_id: { type: "number" }, id: { type: "number" }, first_name: { type: "string" }, last_name: { type: "string" }, job_title: { type: "string" }, role: { type: "string" }, email: { type: "string" }, phone: { type: "string" }, mobile: { type: "string" }, is_primary: { type: "boolean" }, notes: { type: "string" }, deal_id: { type: "number" } }, required: ["client", "contact_id"] } },
  { name: "crm_delete_company_person", description: "Delete a person from a company.", inputSchema: { type: "object", properties: { client, id: { type: "number" } }, required: ["client", "id"] } },
  { name: "crm_link_deal_person", description: "Associate a company person with a CRM deal.", inputSchema: { type: "object", properties: { client, deal_id: { type: "number" }, person_id: { type: "number" }, deal_role: { type: "string" } }, required: ["client", "deal_id", "person_id"] } },
  { name: "crm_unlink_deal_person", description: "Remove a person association from a CRM deal.", inputSchema: { type: "object", properties: { client, deal_id: { type: "number" }, person_id: { type: "number" } }, required: ["client", "deal_id", "person_id"] } },
  { name: "crm_list_activities", description: "List CRM activities and tasks.", inputSchema: { type: "object", properties: { client, type: { type: "string" }, priority: { type: "string" }, owner: { type: "string" }, status: { type: "string" }, lead_id: { type: "number" }, deal_id: { type: "number" }, contact_id: { type: "number" }, search: { type: "string" } }, required: ["client"] } },
  { name: "crm_save_activity", description: "Create or update a CRM activity or task.", inputSchema: { type: "object", properties: { client, id: { type: "number" }, type: { type: "string" }, subject: { type: "string" }, body: { type: "string" }, due_at: { type: "string" }, priority: { type: "string" }, outcome: { type: "string" }, owner_name: { type: "string" }, lead_id: { type: "number" }, deal_id: { type: "number" }, contact_id: { type: "number" } }, required: ["client"] } },
  { name: "crm_toggle_activity_done", description: "Toggle completed state of a CRM activity/task.", inputSchema: { type: "object", properties: { client, id: { type: "number" }, done: { type: "boolean" } }, required: ["client", "id"] } },
  { name: "crm_delete_activity", description: "Delete a CRM activity/task.", inputSchema: { type: "object", properties: { client, id: { type: "number" } }, required: ["client", "id"] } },
  { name: "crm_get_timeline", description: "Get unified timeline for a contact, deal, or lead.", inputSchema: { type: "object", properties: { client, contact_id: { type: "number" }, deal_id: { type: "number" }, lead_id: { type: "number" } }, required: ["client"] } },
  { name: "crm_update_contact_crm", description: "Update CRM fields on a contact/company.", inputSchema: { type: "object", properties: { client, id: { type: "number" }, lifecycle_stage: { type: "string" }, lead_status: { type: "string" }, owner_user_id: { type: "string" }, industry: { type: "string" }, source: { type: "string" }, website: { type: "string" } }, required: ["client", "id"] } },
  { name: "crm_list_saved_views", description: "List saved CRM views.", inputSchema: { type: "object", properties: { client, object_type: { type: "string" } }, required: ["client"] } },
  { name: "crm_save_view", description: "Save a custom CRM view.", inputSchema: { type: "object", properties: { client, id: { type: "number" }, object_type: { type: "string" }, name: { type: "string" }, filters_json: { type: "string" }, view_mode: { type: "string" } }, required: ["client", "name"] } },
  { name: "crm_delete_view", description: "Delete a saved CRM view.", inputSchema: { type: "object", properties: { client, id: { type: "number" } }, required: ["client", "id"] } },
];

export async function callTool(ledger, name, a = {}) {
  switch (name) {
    case "list_clients": return ledger.listClients();
    case "create_client": return ledger.createClient(a.name, a.currency);
    case "rename_client": return ledger.renameClient(a.client, a.name);
    case "delete_client": return ledger.deleteClient(a.client);
    case "list_accounts": return ledger.listAccounts(a.client, a.includeInactive || a.include_archived);
    case "add_account": return ledger.addAccount(a.client, a.code, a.name, a.type);
    case "draft_journal_entry": return ledger.createDraft(a.client, a);
    case "update_draft_entry": return ledger.updateDraft(a.client, a.entry_no, a);
    case "post_journal_entry": return ledger.postEntry(a.client, a.entry_no);
    case "discard_draft_entry": return ledger.discardDraft(a.client, a.entry_no);
    case "reverse_journal_entry": return ledger.reverseManualEntry(a.client, a.entry_no, { date: a.date, memo: a.memo });
    case "get_journal_entry": return ledger.getEntry(a.client, a.entry_no);
    case "list_journal_entries": return ledger.listEntries(a.client, a);
    case "general_ledger": return ledger.generalLedger(a.client, a.account, a);
    case "trial_balance": return ledger.trialBalance(a.client, a);
    case "profit_and_loss": return (a && String(a.basis || "").toLowerCase() === "cash") ? await mods(ledger).books.profit_and_loss_cash(a.client, a) : await ledger.profitAndLoss(a.client, a);
    case "balance_sheet": return ledger.balanceSheet(a.client, a);
    case "close_financial_year": return ledger.closeFinancialYear(a.client, a);
    case "post_opening_balances": return ledger.postOpeningBalances(a.client, a);
    // contacts
    case "add_contact": return mods(ledger).trade.addContact(a.client, a.name, a.type, a);
    case "list_contacts": return mods(ledger).trade.listContacts(a.client, a);
    case "update_contact": return mods(ledger).trade.updateContact(a.client, a.id, a);
    case "get_contact": return mods(ledger).trade.getContact(a.client, a.id, a);
    case "merge_contacts": return mods(ledger).trade.mergeContacts(a.client, a.from_id, a.into_id);
    case "add_contacts_to_group": return mods(ledger).books.add_contacts_to_group(a.client, a.group_id, a.contact_ids || []);
    case "delete_contact": return mods(ledger).trade.deleteContact(a.client, a.id, a.type);
    // invoices
    case "draft_invoice": return mods(ledger).trade.createDraft(a.client, "invoice", { ...a, contact: a.customer });
    case "update_draft_invoice": return mods(ledger).trade.updateDraft(a.client, "invoice", a.number, { ...a, contact: a.customer });
    case "issue_invoice": return mods(ledger).trade.issue(a.client, "invoice", a.number);
    case "record_advance": return mods(ledger).trade.recordAdvance(a.client,a);
    case "list_advances": return mods(ledger).trade.listAdvances(a.client,a);
    case "allocate_advance": return mods(ledger).trade.allocateAdvance(a.client,a);
    case "remove_advance_allocation": return mods(ledger).trade.removeAdvanceAllocation(a.client,a);
    case "reverse_advance": return mods(ledger).trade.reverseAdvance(a.client,a);
    case "list_overpayments": return mods(ledger).trade.listOverpayments(a.client,a);
    case "allocate_overpayment": return mods(ledger).trade.allocateOverpayment(a.client,a);
    case "remove_overpayment_allocation": return mods(ledger).trade.removeOverpaymentAllocation(a.client,a);
    case "reverse_invoice_payment": return mods(ledger).trade.reversePayment(a.client, "invoice", a.number, a);
    case "reverse_bill_payment": return mods(ledger).trade.reversePayment(a.client, "bill", a.number, a);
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
    case "reconcile_find_and_match": return mods(ledger).bank.findAndMatch(a.client, a);
    case "reconcile_create_transaction": return mods(ledger).bank.createAndReconcile(a.client, a);
    case "transfer_bank_funds": return mods(ledger).bank.transferFunds(a.client, a);
    case "set_bank_line_note": return mods(ledger).bank.setDiscussNote(a.client, a);
    case "preview_bank_rules": return mods(ledger).rules.preview(a.client, a);
    case "apply_bank_rules": return mods(ledger).rules.apply(a.client, a);
    case "update_bank_rule": return mods(ledger).rules.update(a.client, a.id, a);
    case "deactivate_bank_rule": return mods(ledger).rules.deactivate(a.client, a.id);
    case "activate_bank_rule": return mods(ledger).rules.activate(a.client, a.id);
    case "update_account": return ledger.updateAccount(a.client, a.code, a);
    case "archive_account": return ledger.archiveAccount(a.client, a.code);
    case "restore_account": return ledger.restoreAccount(a.client, a.code);
    case "add_audit_note": return ledger.addAuditNote(a.client, a);
    case "list_audit_notes": return ledger.listAuditNotes(a.client, a);
    case "process_due_reversals": return ledger.processDueReversals(a.client, a);
    case "get_lock_date": return { client: a.client, lock_date: await ledger.getLockDate(a.client), first_open_date: await ledger.firstOpenDate(a.client) };
    case "list_asset_types": return mods(ledger).assets.listTypes(a.client);
    case "add_asset_type": return mods(ledger).assets.addType(a.client, a);
    case "register_fixed_asset": return mods(ledger).assets.register(a.client, a.id);
    case "preview_depreciation": return mods(ledger).assets.previewDepreciation(a.client, a);
    case "run_depreciation": return mods(ledger).assets.runDepreciation(a.client, a);
    case "rollback_depreciation": return mods(ledger).assets.rollbackDepreciation(a.client, a.run_id || a.id);
    case "dispose_fixed_asset": return mods(ledger).assets.dispose(a.client, a.id, a);
    case "generate_repeating": return mods(ledger).books.generate_repeating(a.client, a);
    case "get_org_settings": return mods(ledger).books.get_org_settings(a.client);
    case "update_org_settings": return mods(ledger).books.update_org_settings(a.client, a);
    case "list_tax_rates": return mods(ledger).books.list_tax_rates(a.client);
    case "add_tax_rate": return mods(ledger).books.add_tax_rate(a.client, a);
    case "update_tax_rate": return mods(ledger).books.update_tax_rate(a.client, a.id, a);
    case "delete_tax_rate": return mods(ledger).books.delete_tax_rate(a.client, a.id);
    case "get_tax_settings": return mods(ledger).books.get_tax_settings(a.client);
    case "update_tax_settings": return mods(ledger).books.update_tax_settings(a.client, a);
    case "sales_tax_summary": return mods(ledger).books.sales_tax_summary(a.client, a);
    case "sales_tax_audit": return mods(ledger).books.sales_tax_audit(a.client, a);
    case "list_tax_returns": return mods(ledger).books.list_tax_returns(a.client);
    case "get_tax_return": return mods(ledger).books.get_tax_return(a.client, a.id);
    case "save_tax_return_draft": return mods(ledger).books.save_tax_return_draft(a.client, a);
    case "publish_tax_return": return mods(ledger).books.publish_tax_return(a.client, a.id);
    case "profits_tax_provision": return mods(ledger).books.profits_tax_provision(a.client, a);
    case "list_tracking_categories": return mods(ledger).books.list_tracking_categories(a.client);
    case "add_tracking_category": return mods(ledger).books.add_tracking_category(a.client, a);
    case "list_products": return mods(ledger).books.list_products(a.client);
    case "add_product": return mods(ledger).books.add_product(a.client, a);
    case "list_contact_groups": return mods(ledger).books.list_contact_groups(a.client);
    case "add_contact_group": return mods(ledger).books.add_contact_group(a.client, a);
    case "archive_contact": return mods(ledger).books.archive_contact(a.client, a.id, a.archived !== false);
    case "list_archived_contacts": return mods(ledger).books.list_archived_contacts(a.client);
    case "list_quotes": return mods(ledger).books.list_quotes(a.client, a);
    case "draft_quote": return mods(ledger).books.draft_quote(a.client, a);
    case "update_quote_status": return mods(ledger).books.update_quote_status(a.client, a.number, a.status);
    case "list_purchase_orders": return mods(ledger).books.list_purchase_orders(a.client, a);
    case "draft_purchase_order": return mods(ledger).books.draft_purchase_order(a.client, a);
    case "update_purchase_order_status": return mods(ledger).books.update_purchase_order_status(a.client, a.number, a.status);
    case "list_credit_notes": return mods(ledger).books.list_credit_notes(a.client, a);
    case "draft_credit_note": return mods(ledger).books.draft_credit_note(a.client, a);
    case "issue_credit_note": return mods(ledger).books.issue_credit_note(a.client, a.number, a.kind);
    case "void_credit_note": return mods(ledger).books.void_credit_note(a.client, a);
    case "allocate_credit_note": return mods(ledger).trade.allocateCredit(a.client, a);
    case "remove_credit_allocation": return mods(ledger).trade.removeCreditAllocation(a.client, a);
    case "list_bank_rules": return mods(ledger).rules.list(a.client, a);
    case "add_bank_rule": return mods(ledger).rules.create(a.client, a);
    case "delete_bank_rule": return mods(ledger).rules.deactivate(a.client, a.id);
    case "list_fixed_assets": return mods(ledger).assets.list(a.client, a);
    case "add_fixed_asset": return mods(ledger).assets.add(a.client, a);
    case "list_projects": return mods(ledger).books.list_projects(a.client, a);
    case "get_project": return mods(ledger).books.get_project(a.client, a.id);
    case "add_project": return mods(ledger).books.add_project(a.client, a);
    case "update_project": return mods(ledger).books.update_project(a.client, a.id, a);
    case "update_project_status": return mods(ledger).books.update_project_status(a.client, a.id, a.status);
    case "duplicate_project": return mods(ledger).books.duplicate_project(a.client, a.id);
    case "delete_project": return mods(ledger).books.delete_project(a.client, a.id);
    case "list_time_entries": return mods(ledger).books.list_time_entries(a.client, a);
    case "add_time_entry": return mods(ledger).books.add_time_entry(a.client, a);
    case "update_time_entry": return mods(ledger).books.update_time_entry(a.client, a.id, a);
    case "delete_time_entry": return mods(ledger).books.delete_time_entry(a.client, a.id);
    case "mark_time_invoiced": return mods(ledger).books.mark_time_invoiced(a.client, a);
    case "staff_time_overview": return mods(ledger).books.staff_time_overview(a.client, a);
    case "add_project_task": return mods(ledger).books.add_project_task(a.client, a);
    case "update_project_task": return mods(ledger).books.update_project_task(a.client, a.id, a);
    case "delete_project_task": return mods(ledger).books.delete_project_task(a.client, a.id);
    case "add_project_expense": return mods(ledger).books.add_project_expense(a.client, a);
    case "update_project_expense": return mods(ledger).books.update_project_expense(a.client, a.id, a);
    case "delete_project_expense": return mods(ledger).books.delete_project_expense(a.client, a.id);
    case "assign_project_staff": return mods(ledger).books.assign_project_staff(a.client, a);
    case "list_staff_cost_rates": return mods(ledger).books.list_staff_cost_rates(a.client);
    case "update_staff_cost_rate": return mods(ledger).books.update_staff_cost_rate(a.client, a);
    case "invoice_project": return mods(ledger).books.invoice_project(a.client, a);
    case "quote_project": return mods(ledger).books.quote_project(a.client, a);
    case "list_expenses": return mods(ledger).books.list_expenses(a.client, a);
    case "add_expense": return mods(ledger).books.add_expense(a.client, a);
    case "update_expense_status": return mods(ledger).books.update_expense_status(a.client, a.id, a.status);
    case "list_repeating": return mods(ledger).books.list_repeating(a.client, a);
    case "add_repeating": return mods(ledger).books.add_repeating(a.client, a);
    case "delete_repeating": return mods(ledger).books.delete_repeating(a.client, a.id);
    case "get_homepage_widgets": return mods(ledger).books.get_homepage_widgets(a.client);
    case "set_homepage_widgets": return mods(ledger).books.set_homepage_widgets(a.client, a.widgets || []);
    case "list_currencies": return mods(ledger).books.list_currencies(a.client);
    case "add_currency": return mods(ledger).books.add_currency(a.client, a);
    case "set_fx_rate": return mods(ledger).books.set_fx_rate(a.client, a);
    case "get_fx_rate": return mods(ledger).books.get_fx_rate(a.client, a);
    case "revalue_foreign_currency": return mods(ledger).books.revalue_foreign_currency(a.client, a);
    case "sales_tax_report": return mods(ledger).books.sales_tax_report(a.client, a);
    case "business_snapshot": return mods(ledger).books.business_snapshot(a.client, a);
    case "cash_summary": return mods(ledger).books.cash_summary(a.client, a);
    case "short_term_cash_flow": return mods(ledger).books.short_term_cash_flow(a.client, a);
    case "global_search": return mods(ledger).books.global_search(a.client, a);
    case "money_transfer": return mods(ledger).books.money_transfer(a.client, a);
    case "spend_money": return mods(ledger).books.spend_money(a.client, a);
    case "receive_money": return mods(ledger).books.receive_money(a.client, a);
    case "journal_report": return mods(ledger).books.journal_report(a.client, a);
    case "cash_flow_statement": return mods(ledger).books.cash_flow_statement(a.client, a);
    case "list_budgets": return mods(ledger).books.list_budgets(a.client, a);
    case "upsert_budget": return mods(ledger).books.upsert_budget(a.client, a);
    case "delete_budget": return mods(ledger).books.delete_budget(a.client, a);
    case "list_saved_reports": return mods(ledger).books.list_saved_reports(a.client, a);
    case "save_saved_report": return mods(ledger).books.save_saved_report(a.client, a);
    case "delete_saved_report": return mods(ledger).books.delete_saved_report(a.client, a.id);
    case "get_pbc_checklist": {
      const c = await ledger.getClient(a.client);
      const data = await computePbcChecklist(ledger, { clientId: c.id, fyEndParam: a.fy_end || "" });
      const missingBuckets = data.buckets.filter((b) => b.status === "missing" || b.status === "uploaded" || b.status === "partial").map((b) => ({ key: b.key, title: b.title_tc, status: b.status, file_count: b.file_count }));
      const missingMonths = (data.bank_continuity?.accounts?.[0]?.timeline || []).filter((m) => m.status === "missing").map((m) => m.ym);
      return {
        client: data.client_name,
        client_id: data.client_id,
        fy_start: data.fy_start,
        fy_end: data.fy_end,
        readiness_pct: data.readiness_pct,
        passed_checks: data.passed_checks,
        total_checks: data.total_checks,
        missing_or_pending_buckets: missingBuckets,
        bank_continuity_summary: data.bank_continuity.summary,
        missing_bank_months: missingMonths,
        opening_balances_status: data.opening_balances.status,
        unresolved: data.unresolved,
      };
    }
    case "run_bank_autopost": {
      const c = await ledger.getClient(a.client);
      const m = mods(ledger);
      const auditRules = await getOpsSetting(ledger.db, `audit_rules:${c.id}`, DEFAULT_AUDIT_RULES);
      const prev = await previewBulkBankAutoPost(ledger, m.bank, m.rules, {
        clientId: c.id,
        bankAccount: String(a.bank_account || "1010"),
        defaultInAccount: String(a.default_in_account || "4000"),
        defaultOutAccount: String(a.default_out_account || "5300"),
        auditRules,
      });
      if (!a.post) {
        return { mode: "preview", client: c.name, bank_account: prev.bank_account, summary: prev.summary, sample_proposals: prev.proposals.slice(0, 20) };
      }
      const exec = await executeBulkBankAutoPost(ledger, m.bank, { clientId: c.id, bankAccount: prev.bank_account, items: prev.proposals });
      return { mode: "posted", client: c.name, ...exec };
    }
    case "get_client_queries": {
      const c = await ledger.getClient(a.client);
      const lang = a.lang === "en" ? "en" : "tc";
      const q = await buildClientQueryList(ledger, { clientId: c.id, lang });
      return {
        client: q.client_name,
        summary: q.summary,
        xlsx_download_url: `/books/client-queries/xlsx?client=${c.id}&lang=${lang}`,
        client_message: q.client_message,
        items: q.items.slice(0, 25),
      };
    }
    case "get_audit_pack_summary": {
      const c = await ledger.getClient(a.client);
      const pack = await computeHkStatPack(ledger, { client: c.id, from: a.from || undefined, to: a.to || undefined });
      const qs = `client=${c.id}&from=${encodeURIComponent(pack.period.from)}&to=${encodeURIComponent(pack.period.to)}`;
      return {
        client: pack.company.legal_name,
        currency: pack.currency,
        period: pack.period,
        pre_fs_check: pack.pre_fs_check,
        income_statement_totals: {
          revenue_cy: pack.income_statement.total_income.current,
          expenses_cy: pack.income_statement.total_expenses.current,
          profit_before_tax_cy: pack.income_statement.profit_before_tax.current,
          net_profit_cy: pack.income_statement.net_profit.current,
        },
        balance_sheet_totals: {
          total_assets_cy: pack.balance_sheet.total_assets.current,
          total_liabilities_cy: pack.balance_sheet.total_liabilities.current,
          total_equity_cy: pack.balance_sheet.total_equity.current,
        },
        bir51_tax: pack.bir51_computation,
        download_links: {
          draft_audit_report_docx: `/books/hk-statpack/docx?${qs}`,
          draft_statpack_bir51_pdf: `/books/hk-statpack/pdf?${qs}`,
          client_queries_xlsx: `/books/client-queries/xlsx?client=${c.id}&lang=tc`,
        },
      };
    }
    case "setup_guide_status": return mods(ledger).books.setup_guide_status(a.client);
    // CRM module
    case "crm_overview": return mods(ledger).crm.overview(a.client, a);
    case "crm_list_leads": return mods(ledger).crm.listLeads(a.client, a);
    case "crm_get_lead": return mods(ledger).crm.getLead(a.client, a);
    case "crm_save_lead": return mods(ledger).crm.saveLead(a.client, a);
    case "crm_delete_lead": return mods(ledger).crm.deleteLead(a.client, a);
    case "crm_convert_lead": return mods(ledger).crm.convertLead(a.client, a);
    case "crm_list_pipelines": return mods(ledger).crm.listPipelines(a.client);
    case "crm_list_deals": return mods(ledger).crm.listDeals(a.client, a);
    case "crm_get_deal": return mods(ledger).crm.getDeal(a.client, a);
    case "crm_save_deal": return mods(ledger).crm.saveDeal(a.client, a);
    case "crm_move_deal_stage": return mods(ledger).crm.moveDealStage(a.client, a);
    case "crm_delete_deal": return mods(ledger).crm.deleteDeal(a.client, a);
    case "crm_deal_create_quote": return mods(ledger).crm.dealCreateQuote(a.client, a);
    case "crm_deal_create_invoice": return mods(ledger).crm.dealCreateInvoice(a.client, a);
    case "crm_save_deal_line_item": return mods(ledger).crm.saveDealLineItem(a.client, a);
    case "crm_delete_deal_line_item": return mods(ledger).crm.deleteDealLineItem(a.client, a);
    case "crm_list_company_people": return mods(ledger).crm.listCompanyPeople(a.client, a);
    case "crm_save_company_person": return mods(ledger).crm.saveCompanyPerson(a.client, a);
    case "crm_delete_company_person": return mods(ledger).crm.deleteCompanyPerson(a.client, a);
    case "crm_link_deal_person": return mods(ledger).crm.linkDealPerson(a.client, a);
    case "crm_unlink_deal_person": return mods(ledger).crm.unlinkDealPerson(a.client, a);
    case "crm_list_activities": return mods(ledger).crm.listActivities(a.client, a);
    case "crm_save_activity": return mods(ledger).crm.saveActivity(a.client, a);
    case "crm_toggle_activity_done": return mods(ledger).crm.toggleActivityDone(a.client, a);
    case "crm_delete_activity": return mods(ledger).crm.deleteActivity(a.client, a);
    case "crm_get_timeline": return mods(ledger).crm.getTimeline(a.client, a);
    case "crm_update_contact_crm": return mods(ledger).crm.updateContactCrm(a.client, a);
    case "crm_list_saved_views": return mods(ledger).crm.listSavedViews(a.client, a);
    case "crm_save_view": return mods(ledger).crm.saveView(a.client, a);
    case "crm_delete_view": return mods(ledger).crm.deleteView(a.client, a);
    case "crm_save_pipeline": return mods(ledger).crm.savePipeline(a.client, a);
    case "crm_delete_pipeline": return mods(ledger).crm.deletePipeline(a.client, a);
    case "crm_save_stage": return mods(ledger).crm.saveStage(a.client, a);
    case "crm_delete_stage": return mods(ledger).crm.deleteStage(a.client, a);
    case "crm_reorder_stages": return mods(ledger).crm.reorderStages(a.client, a);
    case "crm_list_custom_fields": return mods(ledger).crm.listCustomFields(a.client, a);
    case "crm_save_custom_field": return mods(ledger).crm.saveCustomField(a.client, a);
    case "crm_delete_custom_field": return mods(ledger).crm.deleteCustomField(a.client, a);
    case "crm_import_leads": return mods(ledger).crm.importLeads(a.client, a);
    case "crm_import_companies": return mods(ledger).crm.importCompanies(a.client, a);
    case "crm_import_deals": return mods(ledger).crm.importDeals(a.client, a);
    case "crm_get_reminders": return mods(ledger).crm.getReminders(a.client, a);
    case "crm_list_permissions": return mods(ledger).crm.listPermissions(a.client, a);
    case "crm_save_user_permission": return mods(ledger).crm.saveUserPermission(a.client, a);
    case "crm_list_lead_forms": return mods(ledger).crm.listLeadForms(a.client, a);
    case "crm_save_lead_form": return mods(ledger).crm.saveLeadForm(a.client, a);
    case "crm_delete_lead_form": return mods(ledger).crm.deleteLeadForm(a.client, a);
    case "crm_get_settings": return mods(ledger).crm.getSettings(a.client);
    case "crm_save_settings": return mods(ledger).crm.saveSettings(a.client, a);
    case "crm_capture_whatsapp_lead": return mods(ledger).crm.captureWhatsappLead(a.client, a);
    case "crm_get_public_lead_form": return mods(ledger).crm.getPublicLeadForm(a.slug);
    case "crm_submit_public_lead_form": return mods(ledger).crm.submitPublicLeadForm(a.slug, a.body);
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
export async function handleRpc(ledger, msg) {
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
        const result = await callTool(ledger, params?.name, params?.arguments || {});
        return reply({ content: [{ type: "text", text: JSON.stringify(result, null, 2) }] });
      } catch (e) {
        return reply({ content: [{ type: "text", text: `Error: ${e.message}` }], isError: true });
      }
    }
    default: return error(-32601, `Method not found: ${method}`);
  }
}
