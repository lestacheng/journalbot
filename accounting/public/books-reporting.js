// JournalBot Reporting — JournalBot report catalogue with iOS / iPad styling (theme accent)
// Formal accounting statement layout + comparison / columns / filter / print.
// Loads after sales/purchases. Wraps booksHandleTab and renderTopnav.
(function injectReportingIosCss() {
  if (document.getElementById("jb-reporting-ios-style")) return;
  const s = document.createElement("style");
  s.id = "jb-reporting-ios-style";
  s.textContent = [
    ".ios-reporting{max-width:1180px;margin:0 auto;padding:12px 20px 48px;font-family:-apple-system,BlinkMacSystemFont,\"SF Pro Text\",\"SF Pro Display\",\"Segoe UI\",system-ui,sans-serif}",
    ".ios-reporting .rpt-tabs{display:flex;flex-wrap:wrap;gap:2px;align-items:center;padding:3px;background:color-mix(in srgb,var(--ink) 6%,var(--card));border-radius:12px;margin:0 0 16px}",
    ".ios-reporting .rpt-tabs button{border:0;background:transparent;color:var(--muted);font:inherit;font-size:13px;font-weight:600;padding:8px 12px;border-radius:10px;cursor:pointer}",
    ".ios-reporting .rpt-tabs button.on{background:var(--card);color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.08)}",
    ".ios-reporting .rpt-search-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:0 0 16px}",
    ".ios-reporting .rpt-search{position:relative;flex:1 1 240px;max-width:360px}",
    ".ios-reporting .rpt-search input{width:100%;min-height:40px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);font:inherit;padding:8px 12px 8px 36px}",
    ".ios-reporting .rpt-search svg{position:absolute;left:12px;top:50%;transform:translateY(-50%);width:16px;height:16px;color:var(--muted);pointer-events:none}",
    ".ios-reporting .rpt-toggle{display:inline-flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:var(--muted);margin-left:auto}",
    ".ios-reporting .rpt-fav-grid,.ios-reporting .rpt-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;margin:0 0 22px}",
    ".ios-reporting .rpt-card{appearance:none;text-align:left;border:1px solid color-mix(in srgb,var(--line) 85%,transparent);background:var(--card);border-radius:16px;padding:14px 14px 12px;box-shadow:0 1px 0 rgba(0,0,0,.04),0 8px 24px rgba(29,36,51,.04);cursor:pointer;font:inherit;color:inherit;display:flex;flex-direction:column;gap:6px;min-height:78px;position:relative}",
    ".ios-reporting .rpt-card:hover{border-color:color-mix(in srgb,var(--accent) 35%,var(--line))}",
    ".ios-reporting .rpt-card strong{font-size:15px;letter-spacing:-.01em;padding-right:28px}",
    ".ios-reporting .rpt-card span.desc{font-size:12px;color:var(--muted);line-height:1.35}",
    ".ios-reporting .rpt-card .star{position:absolute;top:10px;right:10px;border:0;background:transparent;cursor:pointer;font-size:18px;line-height:1;color:var(--muted);padding:4px}",
    ".ios-reporting .rpt-card .star.on{color:var(--accent)}",
    ".ios-reporting .rpt-group-title{margin:8px 0 10px;font-size:15px;font-weight:700}",
    ".ios-reporting .rpt-jump{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 14px}",
    ".ios-reporting .rpt-jump button{border:1px solid var(--line);background:var(--card);color:var(--ink);font:inherit;font-size:12px;font-weight:600;padding:7px 11px;border-radius:999px;cursor:pointer}",
    ".ios-reporting .rpt-jump button:hover{border-color:color-mix(in srgb,var(--accent) 40%,var(--line));color:var(--accent)}",
    ".ios-reporting .rpt-sec{margin:0 0 18px}",
    ".ios-reporting .rpt-sec > .rpt-sec-h{display:flex;align-items:center;gap:8px;width:100%;border:0;background:transparent;padding:4px 2px 8px;cursor:pointer;font:inherit;color:var(--ink)}",
    ".ios-reporting .rpt-sec > .rpt-sec-h strong{font-size:15px;font-weight:700;letter-spacing:-.01em}",
    ".ios-reporting .rpt-sec > .rpt-sec-h .chev{width:18px;height:18px;display:inline-flex;align-items:center;justify-content:center;color:var(--muted);transition:transform .15s ease}",
    ".ios-reporting .rpt-sec.collapsed > .rpt-sec-h .chev{transform:rotate(-90deg)}",
    ".ios-reporting .rpt-sec.collapsed .rpt-list-cols{display:none}",
    ".ios-reporting .rpt-list-cols{display:grid;grid-template-columns:1fr 1fr;gap:12px}",
    "@media (max-width:720px){.ios-reporting .rpt-list-cols{grid-template-columns:1fr;gap:0}.ios-reporting .rpt-list-cols .rpt-list-box + .rpt-list-box{border-top:0;border-top-left-radius:0;border-top-right-radius:0}.ios-reporting .rpt-list-cols .rpt-list-box:has(+ .rpt-list-box:not(.rpt-list-empty)){border-bottom-left-radius:0;border-bottom-right-radius:0}.ios-reporting .rpt-list-cols .rpt-list-box:has(+ .rpt-list-box:not(.rpt-list-empty)) .rpt-list-row:last-child{border-bottom:1px solid color-mix(in srgb,var(--line) 80%,transparent)}.ios-reporting .rpt-list-cols .rpt-list-empty{display:none}}",
    ".ios-reporting .rpt-list-box{border:1px solid var(--line);border-radius:12px;background:var(--card);overflow:hidden}",
    ".ios-reporting .rpt-list-row{display:flex;align-items:center;gap:10px;width:100%;border:0;border-bottom:1px solid color-mix(in srgb,var(--line) 80%,transparent);background:transparent;padding:10px 12px;text-align:left;font:inherit;color:inherit;cursor:pointer}",
    ".ios-reporting .rpt-list-box .rpt-list-row:last-child{border-bottom:0}",
    ".ios-reporting .rpt-list-row:hover{background:color-mix(in srgb,var(--accent) 6%,var(--card))}",
    ".ios-reporting .rpt-list-row .star{border:0;background:transparent;cursor:pointer;font-size:16px;line-height:1;color:var(--muted);padding:2px;flex:0 0 auto}",
    ".ios-reporting .rpt-list-row .star.on{color:var(--accent)}",
    ".ios-reporting .rpt-list-row .rpt-name{flex:1 1 auto;min-width:0;font-size:14px;font-weight:500}",
    ".ios-reporting .rpt-list-row .rpt-name .desc{display:block;font-size:11px;font-weight:400;color:var(--muted);margin-top:2px;line-height:1.3}",
    ".ios-reporting .rpt-list-row .trail{flex:0 0 auto;color:var(--muted);display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;border:0;background:transparent;cursor:pointer}",
    ".ios-reporting .rpt-list-row .trail:hover{background:color-mix(in srgb,var(--ink) 6%,transparent);color:var(--ink)}",
    ".ios-reporting .rpt-promo{margin:0 0 12px}",
    ".ios-reporting .rpt-section-h{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:18px 0 10px}",
    ".ios-reporting .rpt-section-h h2{margin:0;font-size:18px;letter-spacing:-.02em}",
    ".ios-reporting .rpt-promo{background:color-mix(in srgb,var(--accent) 10%,var(--card));border:1px solid color-mix(in srgb,var(--accent) 22%,var(--line));border-radius:18px;padding:16px 18px;margin:0 0 14px}",
    ".ios-reporting .rpt-promo strong{display:block;font-size:15px;margin:0 0 4px}",
    ".ios-reporting .rpt-promo p{margin:0 0 10px;color:var(--muted);font-size:13px}",
    ".ios-reporting .rpt-shell{display:grid;grid-template-columns:minmax(200px,240px) minmax(0,1fr);gap:14px;align-items:start}",
    ".ios-reporting .rpt-side{background:var(--card);border-radius:18px;box-shadow:0 1px 0 rgba(0,0,0,.04),0 8px 24px rgba(29,36,51,.04);padding:12px 10px 14px;position:sticky;top:12px}",
    ".ios-reporting .rpt-side h3{margin:0 8px 8px;font-size:13px;color:var(--muted);font-weight:700;text-transform:uppercase;letter-spacing:.04em}",
    ".ios-reporting .rpt-side button{display:block;width:100%;text-align:left;border:0;background:transparent;border-radius:10px;padding:9px 10px;font:inherit;font-size:13px;cursor:pointer;color:inherit}",
    ".ios-reporting .rpt-side button:hover{background:color-mix(in srgb,var(--ink) 4%,transparent)}",
    ".ios-reporting .rpt-side button.on{background:color-mix(in srgb,var(--accent) 12%,transparent);color:var(--accent);font-weight:600}",
    ".ios-reporting .rpt-main{background:var(--card);border-radius:18px;box-shadow:0 1px 0 rgba(0,0,0,.04),0 8px 24px rgba(29,36,51,.04);overflow:hidden}",
    ".ios-reporting .rpt-head{padding:16px 18px 10px;border-bottom:1px solid color-mix(in srgb,var(--line) 80%,transparent)}",
    ".ios-reporting .rpt-head h1{margin:0 0 4px;font-size:28px;letter-spacing:-.03em}",
    ".ios-reporting .rpt-sub{margin:0;color:var(--muted);font-size:13px}",
    ".ios-reporting .rpt-controls{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;padding:12px 18px;border-bottom:1px solid color-mix(in srgb,var(--line) 80%,transparent)}",
    ".ios-reporting .rpt-controls .ios-field{margin:0;min-width:120px}",
    ".ios-reporting .rpt-controls .ios-field>span{font-size:11px}",
    ".ios-reporting .rpt-controls input,.ios-reporting .rpt-controls select{min-height:36px;border-radius:10px;border:1px solid var(--line);padding:6px 10px;font:inherit;background:var(--card);color:var(--ink)}",
    ".ios-reporting .rpt-body{padding:8px 0 0;min-height:220px}",
    ".ios-reporting .rpt-body .ios-table-wrap{border-radius:0;box-shadow:none}",
    ".ios-reporting .rpt-body h3.rpt-block{margin:14px 18px 6px;font-size:14px}",
    ".ios-reporting .rpt-foot{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;padding:12px 18px;border-top:1px solid color-mix(in srgb,var(--line) 80%,transparent);background:color-mix(in srgb,var(--ink) 2%,var(--card))}",
    ".ios-reporting .rpt-foot #rptExportMenu{top:auto;bottom:calc(100% + 4px)}",
    ".ios-reporting .rpt-net{display:flex;justify-content:space-between;gap:12px;margin:8px 18px 16px;padding:12px 14px;border-radius:12px;background:color-mix(in srgb,var(--accent) 8%,var(--card));font-weight:700;font-variant-numeric:tabular-nums}",
    ".ios-reporting .rpt-empty{text-align:center;padding:48px 18px;color:var(--muted)}",
    ".ios-reporting .rpt-empty strong{display:block;color:var(--ink);font-size:16px;margin:0 0 6px}",
    ".ios-reporting .rpt-note-warn{margin:10px 18px;padding:10px 12px;border-radius:12px;background:color-mix(in srgb,#c47b1a 12%,var(--card));border:1px solid color-mix(in srgb,#c47b1a 28%,var(--line));color:var(--ink);font-size:13px}",
    ".ios-reporting .rpt-pop{position:relative}",
    ".ios-reporting .rpt-pop-menu{position:absolute;z-index:40;top:calc(100% + 6px);right:0;left:auto;min-width:220px;background:var(--card);border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.12);padding:10px;display:flex;flex-direction:column;gap:6px}",
    ".ios-reporting .rpt-pop-menu[hidden],.ios-reporting .ios-popover-menu[hidden]{display:none!important}",
    ".ios-reporting .rpt-pop-menu label{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500}",
    ".ios-reporting .rpt-pop-menu input[type=text],.ios-reporting .rpt-pop-menu input[type=search]{width:100%;min-height:34px;border-radius:8px;border:1px solid var(--line);padding:6px 8px;font:inherit;background:var(--card);color:var(--ink)}",
    /* Formal statement */
    ".ios-reporting .rpt-stmt{padding:8px 18px 20px;font-variant-numeric:tabular-nums}",
    ".ios-reporting .rpt-stmt-header{text-align:center;margin:4px 0 18px}",
    ".ios-reporting .rpt-stmt-header .co{font-size:15px;font-weight:700;letter-spacing:-.01em}",
    ".ios-reporting .rpt-stmt-header .title{font-size:20px;font-weight:700;margin:4px 0;letter-spacing:-.02em}",
    ".ios-reporting .rpt-stmt-header .period{font-size:13px;color:var(--muted)}",
    ".ios-reporting .rpt-stmt-header .basis{font-size:12px;color:var(--muted);margin-top:2px}",
    ".ios-reporting .rpt-stmt-table{width:100%;border-collapse:collapse;table-layout:fixed}",
    ".ios-reporting .rpt-stmt-table th{padding:8px 10px;border-top:1px solid #66716d;border-bottom:1px solid #66716d;background:transparent;color:#49534f;font-size:12px;font-weight:600;text-align:left}",
    ".ios-reporting .rpt-stmt-table th.num,.ios-reporting .rpt-stmt-table td.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}",
    ".ios-reporting .rpt-stmt-table td{padding:6px 10px;border-bottom:1px solid color-mix(in srgb,var(--line) 70%,transparent);vertical-align:middle;font-size:13px}",
    ".ios-reporting .rpt-stmt-table tr.rpt-sec td{border-bottom:1px solid #cbd2cf;padding-top:14px;font-weight:700;font-size:13px;background:color-mix(in srgb,var(--ink) 2%,transparent)}",
    ".ios-reporting .rpt-stmt-table tr.rpt-blank td{border:0;padding:6px;height:8px}",
    ".ios-reporting .rpt-stmt-table tr.rpt-subtotal td{border-top:1px solid #66716d;border-bottom:0;font-weight:600}",
    ".ios-reporting .rpt-stmt-table tr.rpt-subtotal td.num{border-bottom:1px solid #66716d}",
    ".ios-reporting .rpt-stmt-table tr.rpt-total td{border-top:1px solid #66716d;font-weight:700}",
    ".ios-reporting .rpt-stmt-table tr.rpt-total td.num{border-bottom:3px double #66716d}",
    ".ios-reporting .rpt-stmt-table .code{width:72px;color:var(--muted);font-size:12px}",
    ".ios-reporting .rpt-stmt-table .indent{padding-left:22px}",
    ".ios-reporting .rpt-chart{padding:12px 18px 18px}",
    ".ios-reporting .rpt-chart svg{width:100%;max-width:720px;height:220px;display:block;margin:0 auto}",
    ".ios-reporting .rpt-chart-legend{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;margin:10px 0 0;font-size:12px;color:var(--muted)}",
    ".ios-reporting .rpt-chart-legend span{display:inline-flex;align-items:center;gap:6px}",
    ".ios-reporting .rpt-chart-legend i{width:10px;height:10px;border-radius:3px;display:inline-block}",
    ".topnav-dd .dd-group{display:block;padding:8px 12px 4px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}",
    "@media (max-width:900px){.ios-reporting .rpt-pop-menu{right:auto;left:0}.ios-reporting .rpt-shell{grid-template-columns:1fr}.ios-reporting .rpt-side{position:static}}",
    "@media (max-width:720px){.ios-reporting{padding:10px 14px 40px}.ios-reporting .rpt-head h1{font-size:24px}}",
    "@media print{",
    "  .topbar,.topnav,.sidebar,.page-filters,.rpt-side,.rpt-controls,.rpt-foot,.rpt-tabs,.rpt-search-row,.ios-actions,button.btn,.star{display:none!important}",
    "  .ios-reporting,.rpt-main,.rpt-body{box-shadow:none!important;border:0!important;padding:0!important;margin:0!important;max-width:none!important}",
    "  .rpt-stmt-header .title{font-size:18pt}",
    "  .rpt-stmt-table td,.rpt-stmt-table th{font-size:10pt}",
    "  body{background:#fff!important;color:#000!important}",
    "}"
  ].join("\n");
  document.head.appendChild(s);
  document.body.classList.add("jb-sales-font");
})();

const JB_RPT_FAV_KEY = "journalbot-report-favourites";
const JB_RPT_CUSTOM_KEY = "journalbot-report-customs";
const JB_RPT_DESC_KEY = "journalbot-report-show-desc";
const JB_RPT_COLLAPSE_KEY = "journalbot-report-collapsed";
let __jbRptHomeTab = "home";
let __jbRptSearch = "";
let __jbRptShowDesc = (() => { try { return localStorage.getItem(JB_RPT_DESC_KEY) !== "0"; } catch { return true; } })();
let __jbRptCompact = true;
let __jbRptState = { from: "", to: "", compare: "none", account: "", mode: "accrual", filter: "", cols: null };
let __jbRptLastExport = null;
let __jbRptPrintTitle = "";

const JB_REPORT_GROUPS = [
  ["Analytics", [
    ["analytics_accounts", "Accounts graphs", "Charts of account balances over time.", "visual"],
    ["business_health", "Business health scorecard", "High-level health indicators for the business.", "visual"],
    ["cash_flow_manager", "Cash flow manager", "Today's cash and the next 30 days.", "computed"],
    ["analytics_cash", "Cash graphs", "Charts of cash in and cash out.", "visual"],
    ["analytics_kpi", "KPI graphs", "Key performance charts.", "visual"],
    ["analytics_dashboards", "Performance dashboards", "Saved analytics dashboards.", "visual"],
    ["analytics_profit", "Profitability graphs", "Charts of income, expenses and profit.", "visual"],
  ]],
  ["Financial performance", [
    ["budget_manager", "Budget Manager", "Enter and edit budgets by account.", "computed"],
    ["budget_summary", "Budget Summary", "Budget totals by period.", "computed"],
    ["budget_variance", "Budget Variance", "Actuals compared with budget.", "computed"],
    ["cash_summary", "Cash Summary", "Cash in and out by month from bank accounts.", "computed"],
    ["executive_summary", "Executive Summary", "Income, expenses, profit and balance sheet highlights.", "computed"],
    ["tracking_summary", "Tracking Summary", "Tracking categories set up for this client.", "computed"],
  ]],
  ["Financial statements", [
    ["bs", "Balance Sheet", "Assets, liabilities and equity as at a date.", "computed"],
    ["blank_report", "Blank Report", "Pick accounts and build a simple custom layout.", "computed"],
    ["depreciation_schedule", "Depreciation Schedule", "Estimated depreciation from the fixed asset register.", "computed"],
    ["disposal_schedule", "Disposal Schedule", "Fixed assets marked as disposed.", "computed"],
    ["fixed_asset_reconciliation", "Fixed Asset Reconciliation", "Fixed asset register compared with asset account balances.", "computed"],
    ["management_report", "Management Report", "Pack of common management reports.", "pack"],
    ["movements_in_equity", "Movements in Equity", "Opening equity, profit and closing equity.", "computed"],
    ["pl", "Profit and Loss", "Income and expenses for a period.", "computed"],
    ["cash_flow_direct", "Statement of Cash Flows - Direct Method", "Cash receipts and payments.", "computed"],
  ]],
  ["Payables and receivables", [
    ["ap_detail", "Aged Payables Detail", "What you owe, by bill, in age bands.", "computed"],
    ["ap", "Aged Payables Summary", "What you owe, by supplier, in age bands.", "computed"],
    ["ar_detail", "Aged Receivables Detail", "What customers owe, by invoice, in age bands.", "computed"],
    ["ar", "Aged Receivables Summary", "What customers owe, by customer, in age bands.", "computed"],
    ["billable_expenses", "Billable Expenses - Outstanding", "Expenses linked to a contact that are still open.", "computed"],
    ["contact_transactions", "Contact Transactions - Summary", "Invoice and bill totals by contact.", "computed"],
    ["customer_days_detail", "Customer Days to Pay Detail", "How long each invoice took to pay.", "computed"],
    ["customer_days_summary", "Customer Days to Pay Summary", "Average days to pay by customer.", "computed"],
    ["customer_invoice_activity", "Customer Invoice Activity", "Invoices raised and paid in the period.", "computed"],
    ["expense_claim_detail", "Expense Claim Detail", "Expense claims by person and status.", "computed"],
    ["income_expenses_contact", "Income and Expenses by Contact", "Income and expense totals by contact.", "computed"],
    ["payable_invoice_detail", "Payable Invoice Detail", "Bills in the period with status and amounts.", "computed"],
    ["payable_invoice_summary", "Payable Invoice Summary", "Bill totals by status.", "computed"],
    ["receivable_invoice_detail", "Receivable Invoice Detail", "Invoices in the period with status and amounts.", "computed"],
    ["receivable_invoice_summary", "Receivable Invoice Summary", "Invoice totals by status.", "computed"],
    ["supplier_bill_activity", "Supplier Bill Activity", "Bills received and paid in the period.", "computed"],
    ["supplier_days_detail", "Supplier Days to Pay Detail", "How long each bill took to pay.", "computed"],
    ["supplier_days_summary", "Supplier Days to Pay Summary", "Average days to pay by supplier.", "computed"],
  ]],
  ["Projects", [
    ["project_time", "Detailed Time", "Time entries by project and staff.", "computed"],
    ["project_details", "Project Details", "One project's time and estimate.", "computed"],
    ["project_financials", "Project Financials", "Time hours by project (invoice costing not linked yet).", "computed"],
    ["project_summary", "Project Summary", "List of projects and status.", "computed"],
  ]],
  ["Reconciliations", [
    ["account_summary", "Account Summary", "Balances for selected accounts.", "computed"],
    ["bank_rec_report", "Bank Reconciliation", "Books compared with statement lines.", "computed"],
    ["bank_summary", "Bank Summary", "Bank account activity and closing balances.", "computed"],
    ["cash_validation", "Cash Validation Customer Report", "Bank books compared with statement lines.", "computed"],
    ["inventory_item_list", "Inventory Item List", "Products and services on the product list.", "computed"],
    ["open_backorders", "Open Backorders", "Unfulfilled backorders.", "empty", "Backorders are not tracked."],
    ["reconciliation_reports", "Reconciliation Reports", "Pack of reconciliation reports.", "pack"],
    ["uncoded_statement_lines", "Uncoded Statement Lines", "Bank lines not yet matched.", "computed"],
  ]],
  ["Taxes and balances", [
    ["fx_gains_losses", "Foreign Currency Gains and Losses", "Currencies on file (revaluation not calculated).", "computed"],
    ["ledger", "General Ledger Detail", "Posted lines for one account with a running balance.", "computed"],
    ["ledger_exceptions", "General Ledger Exceptions", "Unusual or unbalanced ledger items.", "computed"],
    ["ledger_summary", "General Ledger Summary", "Opening, movement and closing by account.", "computed"],
    ["journal_report", "Journal Report", "Posted journal entries for a period.", "computed"],
    ["sales_tax", "Sales Tax Report", "Tax rates and sales tax for a period.", "computed"],
    ["tax_reconciliation", "Tax Reconciliation", "Tax rates and balances on the books (filed amounts not stored).", "computed"],
    ["tb", "Trial Balance", "Debits and credits as at a date.", "computed"],
    ["tb_range", "Trial Balance by Date Range", "Movements and closing balances for a date range.", "computed"],
  ]],
  ["Transactions", [
    ["account_transactions", "Account Transactions", "All posted lines across accounts for a period.", "computed"],
    ["backorder_history", "Backorder History", "Past backorders.", "empty", "Backorders are not tracked."],
    ["duplicate_statement_lines", "Duplicate Statement Lines", "Possible duplicate bank statement lines.", "computed"],
    ["inventory_item_details", "Inventory Item Details", "Product details from the product list.", "computed"],
    ["inventory_item_summary", "Inventory Item Summary", "Product list with sales and purchase prices.", "computed"],
    ["sales_by_item", "Sales By Item", "Sales totals by product or service.", "computed"],
  ]],
];
const JB_ANALYTICS_MENU = [
  ["analytics_dashboards", "Dashboards"],
  ["cash_flow_manager", "Cash flow manager"],
  ["analytics_profit", "Visualizations"],
  ["business_health", "Business health scorecard"],
];

function jbRptAllReports() {
  const out = [];
  for (const [, items] of JB_REPORT_GROUPS) for (const row of items) out.push(row);
  return out;
}
function jbRptMeta(id) {
  return jbRptAllReports().find((r) => r[0] === id) || null;
}
function jbRptFavs() {
  try {
    const raw = JSON.parse(localStorage.getItem(JB_RPT_FAV_KEY) || "null");
    if (Array.isArray(raw) && raw.length) return raw;
  } catch {}
  return ["pl", "sales_tax"];
}
function jbRptSaveFavs(ids) {
  try { localStorage.setItem(JB_RPT_FAV_KEY, JSON.stringify(ids)); } catch {}
}
function jbRptIsFav(id) { return jbRptFavs().includes(id); }
function jbRptToggleFav(id) {
  const cur = jbRptFavs();
  const next = cur.includes(id) ? cur.filter((x) => x !== id) : cur.concat([id]);
  jbRptSaveFavs(next);
  if (typeof renderTopnav === "function") renderTopnav();
  return next;
}
function jbRptCustomKey(client) {
  const cid = client || (typeof clientId === "function" ? clientId() : "") || "default";
  return JB_RPT_CUSTOM_KEY + "_" + cid;
}
function jbRptCustoms(client) {
  try {
    const rows = JSON.parse(localStorage.getItem(jbRptCustomKey(client)) || "[]") || [];
    return Array.isArray(rows) ? rows : [];
  } catch { return []; }
}
function jbRptSaveCustoms(rows, client) {
  try { localStorage.setItem(jbRptCustomKey(client), JSON.stringify(rows.slice(0, 60))); } catch {}
}
function jbRptSaveCustom(entry, client) {
  const rows = jbRptCustoms(client);
  rows.unshift(entry);
  jbRptSaveCustoms(rows, client);
}
async function jbRptLoadCustomsFromServer(client) {
  if (!client || typeof api !== "function") return jbRptCustoms(client);
  try {
    const rows = await api("list_saved_reports", { client });
    if (Array.isArray(rows)) {
      jbRptSaveCustoms(rows.map((r) => ({
        id: r.id, name: r.name, tab: r.tab, status: r.status || "custom",
        from: r.from, to: r.to, compare: r.compare, mode: r.mode,
        saved_at: (r.saved_at || "").slice(0, 10),
      })), client);
    }
  } catch (e) { }
  return jbRptCustoms(client);
}
async function jbRptPersistCustom(client, entry) {
  jbRptSaveCustom(entry, client);
  if (!client || typeof apiWrite !== "function") return { localOnly: true };
  try {
    const saved = await apiWrite("save_saved_report", {
      client, name: entry.name, tab: entry.tab, status: entry.status || "custom",
      from: entry.from, to: entry.to, compare: entry.compare, mode: entry.mode,
    });
    await jbRptLoadCustomsFromServer(client);
    return { saved, localOnly: false };
  } catch (e) {
    return { localOnly: true, error: e.message || String(e) };
  }
}
function jbRptCurrency(client) {
  return (typeof iosSalesCurrency === "function")
    ? iosSalesCurrency(client)
    : ((clientList || []).find((c) => String(c.id) === String(client))?.currency || "HKD");
}
function jbRptClientName(client) {
  const row = (clientList || []).find((c) => String(c.id) === String(client));
  return row?.name || "";
}
function jbRptMoney(currency, n) {
  if (typeof moneyText === "function") return moneyText(currency, n);
  return esc(currency || "") + " " + jbRptAcctFmt(n, { force: true });
}
/** Accounting number: thousands separators, 2 decimals, negatives in parentheses. */
function jbRptAcctFmt(n, opts) {
  opts = opts || {};
  if (n === undefined || n === null || n === "") return opts.force ? "0.00" : "";
  const x = Number(n);
  if (!Number.isFinite(x)) return "";
  if (!opts.force && __jbRptCompact && Math.abs(x) < 0.005) return "";
  const abs = Math.abs(x).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return x < -0.005 ? "(" + abs + ")" : abs;
}
function jbRptToday() {
  return (typeof todayHK === "function") ? todayHK() : new Date().toISOString().slice(0, 10);
}
function jbRptStatusWords(status) {
  const t = String(status || "").replace(/_/g, " ").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "";
}
function jbRptPrettyDate(value) {
  if (!value) return "";
  const date = new Date(value + "T00:00:00");
  return Number.isNaN(date.valueOf()) ? value : new Intl.DateTimeFormat("en-HK", { day: "numeric", month: "short", year: "numeric" }).format(date);
}
function jbRptPeriodLabel(from, to, asOf) {
  if (asOf && !from) return "As at " + jbRptPrettyDate(asOf);
  if (from && to) return "For the period " + jbRptPrettyDate(from) + " to " + jbRptPrettyDate(to);
  if (to) return "As at " + jbRptPrettyDate(to);
  return "";
}
function jbRptParseDate(iso) {
  const d = new Date((iso || "") + "T00:00:00");
  return Number.isNaN(d.valueOf()) ? null : d;
}
function jbRptIso(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + day;
}
function jbRptAddMonths(iso, months) {
  const d = jbRptParseDate(iso);
  if (!d) return iso;
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return jbRptIso(d);
}
function jbRptAddDays(iso, days) {
  const d = jbRptParseDate(iso);
  if (!d) return iso;
  d.setDate(d.getDate() + days);
  return jbRptIso(d);
}
function jbRptDayCount(from, to) {
  const a = jbRptParseDate(from), b = jbRptParseDate(to);
  if (!a || !b) return 0;
  return Math.round((b - a) / 86400000) + 1;
}
/** Compare-with range or as-at date derived from current controls. */
function jbRptCompareSpec(kind) {
  const mode = __jbRptState.compare || "none";
  if (mode === "none") return null;
  const from = __jbRptState.from;
  const to = __jbRptState.to;
  if (kind === "asof" || kind === "asof_account") {
    if (mode === "prev_year") return { to: jbRptAddMonths(to, -12), label: "Previous year" };
    return { to: jbRptAddMonths(to, -1), label: "Previous period" };
  }
  // range
  if (mode === "prev_year") {
    return { from: jbRptAddMonths(from, -12), to: jbRptAddMonths(to, -12), label: "Previous year" };
  }
  const days = jbRptDayCount(from, to);
  const prevTo = jbRptAddDays(from, -1);
  const prevFrom = jbRptAddDays(prevTo, -(Math.max(days, 1) - 1));
  return { from: prevFrom, to: prevTo, label: "Previous period" };
}
function jbRptEnsureDates() {
  const fromEl = document.getElementById("from");
  const toEl = document.getElementById("to");
  if (!__jbRptState.to) __jbRptState.to = toEl?.value || jbRptToday();
  if (!__jbRptState.from) {
    const t = __jbRptState.to;
    __jbRptState.from = fromEl?.value || (t.slice(0, 8) + "01");
  }
  if (fromEl && !fromEl.value) fromEl.value = __jbRptState.from;
  if (toEl && !toEl.value) toEl.value = __jbRptState.to;
}
function jbRptSyncFromDom(root) {
  const from = root.querySelector("[data-rpt-from]")?.value;
  const to = root.querySelector("[data-rpt-to]")?.value;
  const compare = root.querySelector("[data-rpt-compare]")?.value;
  const account = root.querySelector("[data-rpt-account]")?.value;
  const mode = root.querySelector("[data-rpt-mode]")?.value;
  const filter = root.querySelector("[data-rpt-filter-input]")?.value;
  if (from) __jbRptState.from = from;
  if (to) __jbRptState.to = to;
  if (compare != null) __jbRptState.compare = compare;
  if (account != null) __jbRptState.account = account;
  if (mode) __jbRptState.mode = mode;
  if (filter != null) __jbRptState.filter = filter;
  const colBoxes = root.querySelectorAll("[data-rpt-col]");
  if (colBoxes.length) {
    if ((__jbRptState.compare || "none") !== "none") {
      colBoxes.forEach((el) => {
        const k = el.getAttribute("data-rpt-col");
        if (k === "compare" || k === "variance" || k === "compare_debit" || k === "compare_credit") el.checked = true;
      });
    }
    const cols = [];
    colBoxes.forEach((el) => { if (el.checked) cols.push(el.getAttribute("data-rpt-col")); });
    __jbRptState.cols = cols;
    __jbRptColsByKind[__jbRptColKind] = cols.slice();
  }
  const fromEl = document.getElementById("from");
  const toEl = document.getElementById("to");
  if (fromEl && __jbRptState.from) fromEl.value = __jbRptState.from;
  if (toEl && __jbRptState.to) toEl.value = __jbRptState.to;
}
function jbRptDownloadCsv(filename, headers, rows) {
  if (typeof iosDownloadCsv === "function") return iosDownloadCsv(filename, headers, rows);
  const escCell = (v) => {
    let s = String(v ?? "");
    if (/^[=+@\t\r]|^-(?!\d+(\.\d+)?$)/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const csv = [headers.map(escCell).join(",")].concat(rows.map((r) => r.map(escCell).join(","))).join("\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
function jbRptEmptyHtml(title, detail) {
  return '<div class="rpt-empty"><strong>' + esc(title || "Nothing to show here") + "</strong><p>" + esc(detail || "There is no data for this report yet.") + "</p></div>";
}
function jbRptCashBasisNote(opts) {
  opts = opts || {};
  if (__jbRptState.mode !== "cash") return "";
  if (opts.applied) {
    return '<div class="rpt-note-warn"><strong>Cash basis.</strong> ' + esc(String(opts.detail || "Income and expenses are taken from payments dated in this period, not from invoice or bill issue dates.").replace(/^Cash basis:\s*/i, "")) + "</div>";
  }
  return '<div class="rpt-note-warn"><strong>Cash basis not applied on this report.</strong> This view still uses accrual figures from posted journals. Choose Profit and Loss for cash-basis income and expenses.</div>';
}
function jbRptIsCosName(name) {
  return /cost of (sales|goods)|cogs|cost of goods sold/i.test(String(name || ""));
}
function jbRptCollapsed() {
  try { return JSON.parse(localStorage.getItem(JB_RPT_COLLAPSE_KEY) || "{}") || {}; } catch { return {}; }
}
function jbRptSetCollapsed(group, collapsed) {
  const m = jbRptCollapsed();
  if (collapsed) m[group] = 1; else delete m[group];
  try { localStorage.setItem(JB_RPT_COLLAPSE_KEY, JSON.stringify(m)); } catch {}
}
function jbRptTrailIcon(kind) {
  if (kind === "visual") {
    return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 15v-3"/><path d="M12 15V8"/><path d="M16 15v-5"/></svg>';
  }
  return '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>';
}
function jbRptListRowHtml(id, name, desc, kind) {
  const fav = jbRptIsFav(id);
  const descHtml = (__jbRptShowDesc && desc) ? '<span class="desc">' + esc(desc) + "</span>" : "";
  return '<div class="rpt-list-row" data-jump="' + id + '">' +
    '<button type="button" class="star' + (fav ? " on" : "") + '" data-rpt-fav="' + id + '" aria-label="Favourite">' + (fav ? "★" : "☆") + "</button>" +
    '<div class="rpt-name">' + esc(name) + descHtml + "</div>" +
    '<span class="trail" aria-hidden="true">' + jbRptTrailIcon(kind || "computed") + "</span></div>";
}
function jbRptListColsHtml(items, q) {
  const rows = items.filter(([, name, desc]) => !q || name.toLowerCase().includes(q) || (desc || "").toLowerCase().includes(q));
  if (!rows.length) return "";
  const mid = Math.ceil(rows.length / 2);
  const left = rows.slice(0, mid);
  const right = rows.slice(mid);
  const box = (arr) => '<div class="rpt-list-box">' + arr.map(([id, name, desc, kind]) => jbRptListRowHtml(id, name, desc, kind)).join("") + "</div>";
  return '<div class="rpt-list-cols">' + box(left) + (right.length ? box(right) : '<div class="rpt-list-box rpt-list-empty" style="border-style:dashed;opacity:.35"></div>') + "</div>";
}
function jbRptMatchFilter(text) {
  const q = (__jbRptState.filter || "").trim().toLowerCase();
  if (!q) return true;
  return String(text || "").toLowerCase().includes(q);
}
let __jbRptColKind = "statement";
const __jbRptColsByKind = {};
function jbRptColOn(key, defaults) {
  const cols = __jbRptColsByKind[__jbRptColKind] || null;
  if (!cols || !cols.length) return !defaults || defaults.includes(key);
  return cols.includes(key);
}
function jbRptVariance(cur, prev) {
  const c = Number(cur) || 0, p = Number(prev) || 0;
  return { amount: Math.round((c - p) * 100) / 100, pct: Math.abs(p) < 0.005 ? null : Math.round(((c - p) / Math.abs(p)) * 1000) / 10 };
}

function jbRptTable(headers, rows, opts) {
  opts = opts || {};
  const visible = headers.filter((h) => !h.key || jbRptColOn(h.key, opts.defaultCols || headers.map((x) => x.key).filter(Boolean)));
  if (!visible.length) return jbRptEmptyHtml("No columns selected", "Open Columns and choose at least one column.");
  const filtered = rows.filter((r) => {
    if (r._group) return true;
    if (!__jbRptState.filter) return true;
    const blob = Array.isArray(r) ? r.join(" ") : (opts.filterText ? opts.filterText(r) : Object.values(r).join(" "));
    return jbRptMatchFilter(blob);
  });
  if (!filtered.length) return jbRptEmptyHtml(opts.emptyTitle, opts.emptyDetail || "Nothing matched the current filter.");
  const head = visible.map((h) => '<th class="' + (h.num ? "num" : "") + '">' + esc(h.label) + "</th>").join("");
  const body = filtered.map((r) => {
    if (r._group) return '<tr class="rpt-group-row"><td colspan="' + visible.length + '"><strong>' + esc(r._group) + "</strong></td></tr>";
    return "<tr>" + visible.map((h) => {
      let val;
      if (typeof h.get === "function") val = h.get(r);
      else if (Array.isArray(r)) val = r[h.idx != null ? h.idx : headers.indexOf(h)];
      else val = r[h.key];
      if (h.num && typeof val === "number") val = jbRptAcctFmt(val, { force: !!h.zero });
      else if (h.num && val !== "" && val != null && !h.html) {
        const n = Number(val);
        if (Number.isFinite(n)) val = jbRptAcctFmt(n, { force: !!h.zero });
      }
      return '<td class="' + (h.num ? "num" : "") + '">' + (h.html ? (val ?? "") : esc(val ?? "")) + "</td>";
    }).join("") + "</tr>";
  }).join("");
  let foot = "";
  if (opts.totals) {
    foot = "<tfoot><tr>" + visible.map((h) => {
      const srcIdx = headers.indexOf(h);
      const v = Array.isArray(opts.totals) ? opts.totals[srcIdx] : (h.key ? opts.totals[h.key] : null);
      let shown = "";
      if (v != null && v !== "") shown = h.num ? jbRptAcctFmt(v, { force: true }) : esc(v);
      return '<td class="' + (h.num ? "num" : "") + '"><strong>' + shown + "</strong></td>";
    }).join("") + "</tr></tfoot>";
  }
  return '<div class="ios-table-wrap"><table class="' + (opts.stmt ? "rpt-stmt-table" : "") + '"><thead><tr>' + head + "</tr></thead><tbody>" + body + "</tbody>" + foot + "</table></div>";
}

/** Formal financial-statement table builder. rows: {kind, code, label, values[], indent?} */
function jbRptStmtHtml(company, title, period, currency, headers, rows, opts) {
  opts = opts || {};
  const basis = __jbRptState.mode === "cash"
    ? (opts.cashApplied ? "Cash basis" : "Accrual figures shown — cash basis not applied here")
    : "Accrual basis";
  const head = headers.map((h) => '<th class="' + (h.num ? "num" : "") + '">' + esc(h.label) + "</th>").join("");
  const body = rows.map((r) => {
    if (r.kind === "blank") return '<tr class="rpt-blank"><td colspan="' + headers.length + '"></td></tr>';
    if (r.kind === "section") return '<tr class="rpt-sec"><td colspan="' + headers.length + '">' + esc(r.label) + "</td></tr>";
    const cls = r.kind === "total" ? "rpt-total" : (r.kind === "subtotal" ? "rpt-subtotal" : "");
    const cells = headers.map((h, i) => {
      if (i === 0 && h.key === "code") return '<td class="code">' + esc(r.code || "") + "</td>";
      if (h.key === "account" || (!h.num && i === (headers[0].key === "code" ? 1 : 0))) {
        return '<td class="' + (r.indent ? "indent" : "") + '">' + esc(r.label || "") + "</td>";
      }
      if (h.num) {
        const raw = Array.isArray(r.values) ? r.values[h.vidx != null ? h.vidx : (i - (headers[0].key === "code" ? 2 : 1))] : r.values;
        const n = Array.isArray(raw) ? undefined : raw;
        const val = Array.isArray(r.values) ? r.values[h.vidx != null ? h.vidx : 0] : r.amount;
        const use = h.vidx != null ? r.values?.[h.vidx] : (r.values ? r.values[h.vIdx || 0] : r.amount);
        const num = h.vidx != null ? (r.values || [])[h.vidx] : (Array.isArray(r.values) ? r.values[headers.filter((x) => x.num).indexOf(h)] : r.amount);
        return '<td class="num">' + jbRptAcctFmt(num, { force: r.kind === "subtotal" || r.kind === "total" }) + "</td>";
      }
      return "<td></td>";
    }).join("");
    return '<tr class="' + cls + '">' + cells + "</tr>";
  }).join("");
  return '<div class="rpt-stmt">' +
    '<div class="rpt-stmt-header"><div class="co">' + esc(company || "") + '</div><div class="title">' + esc(title) + "</div>" +
    '<div class="period">' + esc(period || "") + "</div>" +
    '<div class="basis">' + esc((currency ? "All amounts in " + currency + " · " : "") + basis) + "</div></div>" +
    '<table class="rpt-stmt-table"><thead><tr>' + head + "</tr></thead><tbody>" + body + "</tbody></table>" +
    (opts.footerNote ? '<p class="ios-note" style="margin:12px 0 0">' + esc(opts.footerNote) + "</p>" : "") +
    "</div>";
}

/** Simpler formal statement writer used by PL / BS / TB — clearer than generic mapper. */
function jbRptFormalTable(company, title, period, currency, colLabels, sections, opts) {
  opts = opts || {};
  const showCode = jbRptColOn("code", ["code", "account", "amount"]);
  const compareOn = !!(opts.compareLabels && opts.compareLabels.length);
  const colDefaults = ["code", "account", "amount"].concat(compareOn ? ["compare", "variance"] : []);
  const showVar = compareOn && jbRptColOn("variance", colDefaults);
  const showCompare = compareOn && jbRptColOn("compare", colDefaults);
  const th = [];
  if (showCode) th.push('<th class="code">Code</th>');
  th.push("<th>Account</th>");
  th.push('<th class="num">' + esc(colLabels.current || "Amount") + "</th>");
  if (showCompare) th.push('<th class="num">' + esc(colLabels.compare || "Compare") + "</th>");
  if (showVar) th.push('<th class="num">Variance</th>');
  let body = "";
  const exportRows = [];
  for (const sec of sections) {
    if (sec.blank) { body += '<tr class="rpt-blank"><td colspan="' + th.length + '"></td></tr>'; continue; }
    if (sec.section) {
      body += '<tr class="rpt-sec"><td colspan="' + th.length + '">' + esc(sec.section) + "</td></tr>";
      continue;
    }
    const rows = (sec.rows || []).filter((r) => jbRptMatchFilter((r.code || "") + " " + (r.account || r.label || "")));
    for (const r of rows) {
      const cur = Number(r.amount) || 0;
      const prev = Number(r.compare) || 0;
      const varAmt = cur - prev;
      if (__jbRptCompact && !sec.keepZero && Math.abs(cur) < 0.005 && (!showCompare || Math.abs(prev) < 0.005)) continue;
      let cells = "";
      if (showCode) cells += '<td class="code">' + esc(r.code || "") + "</td>";
      cells += '<td class="' + (r.indent ? "indent" : "") + '">' + esc(r.account || r.label || "") + "</td>";
      cells += '<td class="num">' + jbRptAcctFmt(cur, { force: !!sec.keepZero }) + "</td>";
      if (showCompare) cells += '<td class="num">' + jbRptAcctFmt(prev, { force: !!sec.keepZero }) + "</td>";
      if (showVar) cells += '<td class="num">' + jbRptAcctFmt(varAmt, { force: !!sec.keepZero }) + "</td>";
      body += "<tr>" + cells + "</tr>";
      exportRows.push([sec.section || "", r.code || "", r.account || r.label || "", cur, showCompare ? prev : "", showVar ? varAmt : ""]);
    }
    if (sec.totalLabel != null) {
      const cur = Number(sec.total) || 0;
      const prev = Number(sec.compareTotal) || 0;
      const kind = sec.final ? "rpt-total" : "rpt-subtotal";
      let cells = "";
      if (showCode) cells += "<td></td>";
      cells += "<td>" + esc(sec.totalLabel) + "</td>";
      cells += '<td class="num">' + jbRptAcctFmt(cur, { force: true }) + "</td>";
      if (showCompare) cells += '<td class="num">' + jbRptAcctFmt(prev, { force: true }) + "</td>";
      if (showVar) cells += '<td class="num">' + jbRptAcctFmt(cur - prev, { force: true }) + "</td>";
      body += '<tr class="' + kind + '">' + cells + "</tr>";
      exportRows.push([sec.section || "", "", sec.totalLabel, cur, showCompare ? prev : "", showVar ? (cur - prev) : ""]);
    }
  }
  const basis = __jbRptState.mode === "cash"
    ? (opts.cashApplied ? "Cash basis" : "Accrual figures shown — cash basis not applied here")
    : "Accrual basis";
  const html = '<div class="rpt-stmt">' +
    '<div class="rpt-stmt-header"><div class="co">' + esc(company || "") + '</div><div class="title">' + esc(title) + "</div>" +
    '<div class="period">' + esc(period || "") + "</div>" +
    '<div class="basis">' + esc((currency ? "All amounts in " + currency + " · " : "") + basis) + "</div></div>" +
    (opts.cashApplied ? jbRptCashBasisNote({ applied: true, detail: opts.cashDetail }) : jbRptCashBasisNote()) +
    '<table class="rpt-stmt-table"><thead><tr>' + th.join("") + "</tr></thead><tbody>" + body + "</tbody></table>" +
    (opts.footerNote ? '<p class="ios-note" style="margin:12px 0 0">' + esc(opts.footerNote) + "</p>" : "") +
    "</div>";
  return { html, exportRows, colCount: th.length };
}

function jbRptBarChart(series, opts) {
  opts = opts || {};
  const w = 720, h = 220, padL = 40, padR = 16, padT = 16, padB = 36;
  const items = (series || []).filter((s) => s && s.label != null);
  if (!items.length) return '<div class="rpt-empty"><strong>No chart data</strong><p>There are no figures to chart for this period.</p></div>';
  const keys = opts.keys || ["value"];
  const colors = opts.colors || ["var(--accent)", "#5b8def", "#c47b1a", "#6aa84f"];
  let max = 0;
  for (const it of items) for (const k of keys) max = Math.max(max, Math.abs(Number(it[k]) || 0));
  if (max < 0.01) max = 1;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const groupW = innerW / items.length;
  const barW = Math.max(6, Math.min(28, (groupW - 8) / keys.length));
  let bars = "";
  items.forEach((it, i) => {
    keys.forEach((k, ki) => {
      const v = Number(it[k]) || 0;
      const bh = (Math.abs(v) / max) * (innerH * 0.9);
      const x = padL + i * groupW + groupW / 2 - (keys.length * barW) / 2 + ki * barW;
      const y = padT + innerH - bh;
      bars += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(bh, 1).toFixed(1) + '" rx="3" fill="' + colors[ki % colors.length] + '" opacity="0.9"></rect>';
    });
    const lx = padL + i * groupW + groupW / 2;
    bars += '<text x="' + lx.toFixed(1) + '" y="' + (h - 12) + '" text-anchor="middle" font-size="11" fill="currentColor">' + esc(String(it.label).slice(0, 10)) + "</text>";
  });
  const legend = (opts.legend || keys).map((lab, i) =>
    '<span><i style="background:' + colors[i % colors.length] + '"></i>' + esc(lab) + "</span>"
  ).join("");
  return '<div class="rpt-chart"><svg viewBox="0 0 ' + w + " " + h + '" role="img">' + bars + "</svg>" +
    (legend ? '<div class="rpt-chart-legend">' + legend + "</div>" : "") + "</div>";
}
(function ensureReportingTabs() {
  const reporting = (typeof sections !== "undefined") && sections.find((s) => s.id === "reporting");
  if (!reporting) return;
  const extras = [
    ["reports_home", "All reports"],
    ["reports_custom", "Custom"],
    ["reports_drafts", "Drafts"],
    ["reports_published", "Published"],
    ["reports_archived", "Archived"],
    ["short_cash", "Short-term cash flow"],
    ["business_snapshot", "Business snapshot"],
  ];
  for (const row of jbRptAllReports()) extras.push([row[0], row[1]]);
  for (const row of extras) {
    if (!reporting.tabs.some(([id]) => id === row[0])) reporting.tabs.push(row);
  }
})();

function jbRptReportingMenuHtml() {
  const favs = jbRptFavs().map((id) => {
    const m = jbRptMeta(id);
    return m ? [id, m[1]] : null;
  }).filter(Boolean);
  const parts = [];
  parts.push('<button type="button" data-tab="reports_home"' + (tab === "reports_home" ? ' class="on"' : "") + ">All reports</button>");
  parts.push('<span class="dd-group">Analytics</span>');
  for (const [id, label] of JB_ANALYTICS_MENU) {
    parts.push('<button type="button" data-tab="' + id + '"' + (tab === id ? ' class="on"' : "") + ">" + esc(label) + "</button>");
  }
  parts.push('<span class="dd-group">Favourite reports</span>');
  if (!favs.length) parts.push('<button type="button" disabled>No favourites yet</button>');
  for (const [id, label] of favs) {
    parts.push('<button type="button" data-tab="' + id + '"' + (tab === id ? ' class="on"' : "") + "><span class=\"dd-fav\">★</span>" + esc(label) + "</button>");
  }
  parts.push('<button type="button" data-tab="short_cash"' + (tab === "short_cash" ? ' class="on"' : "") + ">Short-term cash flow</button>");
  parts.push('<button type="button" data-tab="business_snapshot"' + (tab === "business_snapshot" ? ' class="on"' : "") + ">Business snapshot</button>");
  return parts.join("");
}

renderTopnav = function renderTopnav() {
  const nav = document.getElementById("topnav");
  if (!nav || typeof sections === "undefined") return;
  const mainIds = ["home", "sales", "purchases", "reporting", "accounting", "tax", "files", "contacts", "projects", "clients", "chat"];
  nav.innerHTML = sections.filter((s) => mainIds.includes(s.id)).map((section) => {
    const on = activeSection === section.id ? " on" : "";
    let ddInner;
    if (section.id === "reporting") {
      ddInner = jbRptReportingMenuHtml();
    } else {
      let sourceTabs;
      if (section.id === "sales" && typeof SALES_MENU_TABS !== "undefined") sourceTabs = SALES_MENU_TABS;
      else if (section.id === "purchases" && typeof PURCHASES_MENU_TABS !== "undefined") sourceTabs = PURCHASES_MENU_TABS;
      else {
        sourceTabs = (section.tabs || []).filter(([id]) =>
          !(typeof SALES_FORM_TABS !== "undefined" && SALES_FORM_TABS.has(id)) &&
          !(typeof PURCHASES_FORM_TABS !== "undefined" && PURCHASES_FORM_TABS.has(id))
        );
      }
      ddInner = sourceTabs.map(([id, label]) => {
        const text = (typeof label === "string" && label.indexOf(".") > -1 && typeof t === "function") ? t(label) : label;
        const cls = tab === id ? "on" : "";
        return '<button type="button" data-tab="' + id + '" class="' + cls + '">' + esc(text) + "</button>";
      }).join("");
    }
    const dd = section.directTab ? "" : '<div class="topnav-dd">' + ddInner + "</div>";
    return '<div class="topnav-item' + (expandedSection === section.id ? ' open' : '') + '" data-section="' + section.id + '"><button type="button" class="topnav-btn' + on + '" data-section-btn="' + section.id + '">' + esc(section.label || section.id) + "</button>" + dd + "</div>";
  }).join("");
  const paths = {
    home:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    sales:'<path d="M4 7h16l-1 13H5L4 7zM9 7V5a3 3 0 0 1 6 0v2"/>',
    purchases:'<path d="M3 4h2l2 11h10l3-8H6M8 20h.01M17 20h.01"/>',
    reporting:'<path d="M4 20V4M4 20h16M8 16l4-5 3 2 5-7"/>',
    accounting:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h5"/>',
    tax:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
    files:'<path d="M3 6h7l2 2h9v11H3z"/>',
    contacts:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 5"/>',
    projects:'<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M8 6V4h8v2M3 11h18M10 11v2h4v-2"/>',
    clients:'<circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/>',
    chat:'<path d="M4 5h16v12H9l-5 3zM8 9h8M8 13h5"/>',
    file:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/>',
    folder:'<path d="M3 6h7l2 2h9v11H3z"/>',
    money:'<circle cx="12" cy="12" r="9"/><path d="M12 7v10M15 9c-1-2-6-2-6 1s6 1 6 4-5 3-6 1"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    chart:'<path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6"/>',
    settings:'<circle cx="12" cy="12" r="3"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>'
  };
  const iconForTab = (id) => /contact|customer|supplier|client|staff/.test(id) ? 'contacts' : /file|document/.test(id) ? 'folder' : /bank|payment|money|bill|invoice|credit|tax/.test(id) ? 'money' : /time|repeating/.test(id) ? 'clock' : /report|ledger|balance|profit|cash|journal|snapshot/.test(id) ? 'chart' : /setting|rule/.test(id) ? 'settings' : /project/.test(id) ? 'projects' : 'file';
  nav.querySelectorAll('[data-section-btn]').forEach((button) => {
    const id = button.dataset.sectionBtn || button.dataset.tab || '';
    const key = button.dataset.sectionBtn ? id : iconForTab(id);
    const label = button.textContent.trim();
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.classList.add('nav-icon');
    svg.innerHTML = paths[key] || paths.file;
    const text = document.createElement('span'); text.className = 'nav-label'; text.textContent = label;
    button.replaceChildren(svg, text); button.title = label; button.setAttribute('aria-label', label);
  });
};

function jbRptShell(inner) {
  return '<div class="ios-sales ios-reporting">' + inner + "</div>";
}
function jbRptTitle(title, actionsHtml) {
  return '<div class="ios-title-row"><h1>' + esc(title) + "</h1>" +
    (actionsHtml ? '<div class="ios-actions">' + actionsHtml + "</div>" : "") + "</div>";
}
function jbRptCardHtml(id, name, desc) {
  const fav = jbRptIsFav(id);
  return '<div class="rpt-card" data-jump="' + id + '"><button type="button" class="star' + (fav ? " on" : "") + '" data-rpt-fav="' + id + '" aria-label="Favourite">' + (fav ? "★" : "☆") + "</button><strong>" + esc(name) + "</strong>" +
    (__jbRptShowDesc ? '<span class="desc">' + esc(desc || "") + "</span>" : "") + "</div>";
}

async function renderReportsHomeJb() {
  __jbRptHomeTab = __jbRptHomeTab || "home";
  const client = (typeof clientId === "function") ? clientId() : (($("client") && $("client").value) || "");
  if (__jbRptHomeTab !== "home") await jbRptLoadCustomsFromServer(client);
  const tabs = [["home", "Home"], ["custom", "Custom"], ["drafts", "Drafts"], ["published", "Published"], ["archived", "Archived"]];
  const tabBar = '<div class="rpt-tabs" role="tablist">' + tabs.map(([id, label]) =>
    '<button type="button" data-rpt-home-tab="' + id + '" class="' + (__jbRptHomeTab === id ? "on" : "") + '">' + esc(label) + "</button>"
  ).join("") + "</div>";
  const searchRow = '<div class="rpt-search-row"><div class="rpt-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="rptFind" type="search" placeholder="Find a report" value="' + esc(__jbRptSearch) + '" /></div>' +
    (__jbRptHomeTab === "home" ? '<label class="rpt-toggle"><input type="checkbox" id="rptShowDesc"' + (__jbRptShowDesc ? " checked" : "") + " /> Show descriptions</label>" : "") + "</div>";

  let body = "";
  if (__jbRptHomeTab === "home") {
    const q = (__jbRptSearch || "").trim().toLowerCase();
    const collapsed = jbRptCollapsed();
    const jumpTargets = [["Favourites", "Favourites"]].concat(JB_REPORT_GROUPS.map(([g]) => [g, g]));
    const jump = '<div class="rpt-jump" role="navigation" aria-label="Report sections">' + jumpTargets.map(([id, label]) =>
      '<button type="button" data-rpt-jump-sec="' + esc(id) + '">' + esc(label) + "</button>"
    ).join("") + "</div>";

    const favIds = jbRptFavs();
    const favItems = favIds.map((id) => jbRptMeta(id)).filter(Boolean)
      .filter((m) => !q || m[1].toLowerCase().includes(q) || (m[2] || "").toLowerCase().includes(q));
    const favCollapsed = !!collapsed["Favourites"];
    body += jump;
    body += '<div class="rpt-sec' + (favCollapsed ? " collapsed" : "") + '" id="rpt-sec-Favourites" data-rpt-sec="Favourites">' +
      '<button type="button" class="rpt-sec-h" data-rpt-collapse="Favourites"><span class="chev">▾</span><strong>Favourites</strong></button>';
    if (favItems.length) body += jbRptListColsHtml(favItems, "");
    else body += '<div class="rpt-list-box" style="padding:14px 12px"><strong style="font-size:13px">No favourites yet</strong><div style="color:var(--muted);font-size:12px;margin-top:4px">Tap the star on any report to pin it here.</div></div>';
    body += "</div>";

    for (const [group, items] of JB_REPORT_GROUPS) {
      const cols = jbRptListColsHtml(items, q);
      if (!cols && q) continue;
      const isCol = !!collapsed[group];
      const sid = "rpt-sec-" + group.replace(/[^a-zA-Z0-9]+/g, "-");
      body += '<div class="rpt-sec' + (isCol ? " collapsed" : "") + '" id="' + sid + '" data-rpt-sec="' + esc(group) + '">' +
        '<button type="button" class="rpt-sec-h" data-rpt-collapse="' + esc(group) + '"><span class="chev">▾</span><strong>' + esc(group) + "</strong></button>";
      if (group === "Analytics") {
        body += '<div class="rpt-promo"><button type="button" class="btn primary" data-jump="analytics_dashboards">Access dashboards</button></div>';
      }
      body += cols + "</div>";
    }
  } else {
    const status = __jbRptHomeTab;
    const all = jbRptCustoms();
    const rows = status === "custom"
      ? all.filter((r) => !r.status || r.status === "custom")
      : all.filter((r) => r.status === status);
    const emptyHelp = {
      custom: "Use Save as custom on a report to keep a named copy here.",
      drafts: "Mark a saved report as a draft from Save as custom (choose Draft).",
      published: "Mark a saved report as Published for your own list. JournalBot does not publish report packs to other users yet.",
      archived: "Archive a saved report to move it here.",
    };
    if (!rows.length) {
      body = jbRptEmptyHtml("No " + status + " reports", emptyHelp[status] || emptyHelp.custom);
    } else {
      body = '<p class="ios-note" style="margin:0 0 12px">Your saved reports are kept with the company books, so you can open them again from any browser.</p><div class="rpt-list-cols"><div class="rpt-list-box">' +
        rows.map((r, idx) => '<button type="button" class="rpt-list-row" data-rpt-open-saved="' + idx + '" data-jump="' + esc(r.tab) + '"><div class="rpt-name">' + esc(r.name) +
          '<span class="desc">' + esc(((r.status === "draft" || r.status === "drafts") ? "Draft" : r.status === "published" ? "Published" : r.status === "archived" ? "Archived" : "Saved report") + (r.saved_at ? " · saved " + jbRptPrettyDate(String(r.saved_at).slice(0, 10)) : "") + (r.from && r.to ? " · " + jbRptPrettyDate(r.from) + " to " + jbRptPrettyDate(r.to) : r.to ? " · as at " + jbRptPrettyDate(r.to) : "")) +
          "</span></div><span class=\"trail\">›</span></button>").join("") + "</div></div>";
      renderReportsHomeJb._savedRows = rows;
    }
  }

  document.getElementById("main").innerHTML = jbRptShell(
    jbRptTitle("Reports") + tabBar + searchRow + body
  );
  document.querySelectorAll("#main [data-rpt-open-saved]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const r = (renderReportsHomeJb._savedRows || [])[Number(btn.getAttribute("data-rpt-open-saved"))];
      if (!r) return;
      if (r.from) __jbRptState.from = r.from;
      if (r.to) __jbRptState.to = r.to;
      if (r.compare !== undefined) __jbRptState.compare = r.compare;
      if (r.mode) __jbRptState.mode = r.mode;
    }, true);
  });
  document.getElementById("rptFind")?.addEventListener("input", (ev) => {
    __jbRptSearch = ev.target.value || "";
    clearTimeout(renderReportsHomeJb._t);
    renderReportsHomeJb._t = setTimeout(() => renderReportsHomeJb(), 180);
  });
  document.getElementById("rptShowDesc")?.addEventListener("change", (ev) => {
    __jbRptShowDesc = !!ev.target.checked;
    try { localStorage.setItem(JB_RPT_DESC_KEY, __jbRptShowDesc ? "1" : "0"); } catch {}
    renderReportsHomeJb();
  });
  document.querySelectorAll("[data-rpt-collapse]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const g = btn.getAttribute("data-rpt-collapse");
      const sec = btn.closest(".rpt-sec");
      const next = !sec?.classList.contains("collapsed");
      sec?.classList.toggle("collapsed", next);
      jbRptSetCollapsed(g, next);
    });
  });
  document.querySelectorAll("[data-rpt-jump-sec]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const g = btn.getAttribute("data-rpt-jump-sec");
      const sec = document.querySelector('.rpt-sec[data-rpt-sec="' + g + '"]');
      if (!sec) return;
      sec.classList.remove("collapsed");
      jbRptSetCollapsed(g, false);
      sec.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}
function jbRptRelated(id) {
  for (const [, items] of JB_REPORT_GROUPS) {
    if (items.some((r) => r[0] === id)) return items.slice(0, 12);
  }
  return jbRptAllReports().slice(0, 8);
}

function jbRptColumnsMenu(kind) {
  const presets = {
    statement: [["code", "Code"], ["account", "Account"], ["amount", "Amount"], ["compare", "Compare"], ["variance", "Variance"]],
    tb: [["code", "Code"], ["account", "Account"], ["type", "Type"], ["debit", "Debit"], ["credit", "Credit"], ["compare_debit", "Compare debit"], ["compare_credit", "Compare credit"]],
    aged: [["name", "Name"], ["not_yet_due", "Not yet due"], ["days_1_30", "1–30"], ["days_31_60", "31–60"], ["days_61_90", "61–90"], ["over_90", "Older"], ["total", "Total"]],
    ledger: [["date", "Date"], ["entry", "Entry"], ["memo", "Memo"], ["debit", "Debit"], ["credit", "Credit"], ["balance", "Balance"]],
    plain: [["col1", "Column 1"], ["col2", "Column 2"], ["col3", "Column 3"]],
  };
  const cols = presets[kind] || presets.statement;
  const defaults = cols.map((c) => c[0]).filter((k) => k !== "compare" && k !== "variance" && k !== "compare_debit" && k !== "compare_credit");
  if ((__jbRptState.compare || "none") !== "none") {
    for (const k of ["compare", "variance", "compare_debit", "compare_credit"]) {
      if (cols.some((c) => c[0] === k) && !defaults.includes(k)) defaults.push(k);
    }
  }
  __jbRptColKind = kind || "statement";
  const storedCols = __jbRptColsByKind[__jbRptColKind];
  let active = storedCols && storedCols.length ? storedCols.slice() : defaults.slice();
  if ((__jbRptState.compare || "none") !== "none") {
    for (const k of ["compare", "variance", "compare_debit", "compare_credit"]) {
      if (cols.some((c) => c[0] === k) && !active.includes(k)) active.push(k);
    }
  }
  return '<div class="rpt-pop"><button type="button" class="btn" data-rpt-cols-toggle="1">Columns</button>' +
    '<div class="rpt-pop-menu" id="rptColsMenu" hidden>' +
    cols.map(([k, lab]) => '<label><input type="checkbox" data-rpt-col="' + k + '"' + (active.includes(k) ? " checked" : "") + " /> " + esc(lab) + "</label>").join("") +
    '<button type="button" class="btn primary" data-rpt-cols-apply="1" style="margin-top:6px">Apply</button></div></div>';
}

function jbRptFilterMenu() {
  return '<div class="rpt-pop"><button type="button" class="btn" data-rpt-filter-toggle="1">Filter</button>' +
    '<div class="rpt-pop-menu" id="rptFilterMenu" hidden>' +
    '<label style="flex-direction:column;align-items:stretch;gap:4px"><span>Contains</span>' +
    '<input type="search" data-rpt-filter-input placeholder="Account, code, name…" value="' + esc(__jbRptState.filter || "") + '" /></label>' +
    '<button type="button" class="btn primary" data-rpt-filter-apply="1">Apply filter</button>' +
    '<button type="button" class="btn" data-rpt-filter-clear="1">Clear</button></div></div>';
}

function jbRptControlsHtml(kind, extraFields, opts) {
  opts = opts || {};
  jbRptEnsureDates();
  const from = __jbRptState.from;
  const to = __jbRptState.to;
  let fields = "";
  if (kind === "range" || kind === "range_account") {
    fields += '<label class="ios-field"><span>From</span><input type="date" data-rpt-from value="' + esc(from) + '" /></label>';
    fields += '<label class="ios-field"><span>To</span><input type="date" data-rpt-to value="' + esc(to) + '" /></label>';
  } else {
    fields += '<label class="ios-field"><span>As at</span><input type="date" data-rpt-to value="' + esc(to) + '" /></label>';
  }
  fields += '<label class="ios-field"><span>Compare with</span><select data-rpt-compare>' +
    '<option value="none"' + (__jbRptState.compare === "none" ? " selected" : "") + '>None</option>' +
    '<option value="prev_period"' + (__jbRptState.compare === "prev_period" ? " selected" : "") + '>Previous period</option>' +
    '<option value="prev_year"' + (__jbRptState.compare === "prev_year" ? " selected" : "") + '>Previous year</option></select></label>';
  fields += '<label class="ios-field"><span>More</span><select data-rpt-mode>' +
    '<option value="accrual"' + (__jbRptState.mode !== "cash" ? " selected" : "") + '>Accrual basis</option>' +
    '<option value="cash"' + (__jbRptState.mode === "cash" ? " selected" : "") + '>Cash basis</option></select></label>';
  if (opts.columns !== false) fields += jbRptColumnsMenu(opts.columnKind || "statement");
  if (opts.filter !== false) fields += jbRptFilterMenu();
  if (extraFields) fields += extraFields;
  fields += '<button type="button" class="btn primary" data-rpt-update="1">Update</button>';
  return '<div class="rpt-controls">' + fields + "</div>";
}

function jbRptFootHtml(id) {
  return '<div class="rpt-foot"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">' +
    '<label class="rpt-toggle" style="margin:0"><input type="checkbox" data-rpt-compact' + (__jbRptCompact ? " checked" : "") + " /> Compact view</label>" +
    '<button type="button" class="btn" data-rpt-save-custom="' + id + '">Save as custom</button></div>' +
    '<div class="ios-popover"><button type="button" class="btn" data-rpt-export-toggle="1">Export</button><div class="ios-popover-menu" id="rptExportMenu" hidden>' +
    '<button type="button" data-rpt-export="csv">Download CSV</button>' +
    ((id === "pl" || id === "bs") ? '<button type="button" data-rpt-export="pdf">Download PDF</button>' : '') +
    '<button type="button" data-rpt-export="print">Print / Save as PDF…</button></div></div></div>';
}
function jbRptLayout(id, title, subtitle, controls, bodyHtml) {
  __jbRptPrintTitle = title;
  const related = jbRptRelated(id).map(([rid, name]) =>
    '<button type="button" data-jump="' + rid + '" class="' + (rid === id ? "on" : "") + '">' + esc(name) + "</button>"
  ).join("");
  return jbRptShell(
    '<div class="rpt-shell"><aside class="rpt-side"><h3>Reports</h3><button type="button" data-jump="reports_home">All reports</button>' + related +
    '</aside><section class="rpt-main"><div class="rpt-head"><h1>' + esc(title) + '</h1><p class="rpt-sub">' + esc(subtitle || "") + "</p></div>" +
    controls + '<div class="rpt-body" id="rptBody">' + bodyHtml + "</div>" + jbRptFootHtml(id) + "</section></div>"
  );
}
function jbRptWireCommon(id) {
  const root = document.getElementById("main");
  const refresh = () => { jbRptSyncFromDom(root); selectTab(id); };
  root.querySelector("[data-rpt-update]")?.addEventListener("click", refresh);
  root.querySelector("[data-rpt-compact]")?.addEventListener("change", (ev) => {
    __jbRptCompact = !!ev.target.checked;
    refresh();
  });
  root.querySelector("[data-rpt-cols-toggle]")?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const m = document.getElementById("rptColsMenu");
    const f = document.getElementById("rptFilterMenu");
    if (f) f.hidden = true;
    if (m) m.hidden = !m.hidden;
  });
  root.querySelector("[data-rpt-cols-apply]")?.addEventListener("click", refresh);
  root.querySelector("[data-rpt-filter-toggle]")?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const m = document.getElementById("rptFilterMenu");
    const c = document.getElementById("rptColsMenu");
    if (c) c.hidden = true;
    if (m) m.hidden = !m.hidden;
  });
  root.querySelector("[data-rpt-filter-apply]")?.addEventListener("click", refresh);
  root.querySelector("[data-rpt-filter-clear]")?.addEventListener("click", () => {
    __jbRptState.filter = "";
    const inp = root.querySelector("[data-rpt-filter-input]");
    if (inp) inp.value = "";
    refresh();
  });
  root.querySelector("[data-rpt-save-custom]")?.addEventListener("click", () => {
    const meta = jbRptMeta(id);
    const name = prompt("Name for this custom report", (meta && meta[1]) || id);
    if (!name) return;
    const status = prompt("Save as: custom, draft, published, or archived", "custom") || "custom";
    const allowed = ["custom", "drafts", "published", "archived", "draft"];
    let st = String(status).toLowerCase().trim();
    if (st === "draft") st = "drafts";
    if (!allowed.includes(st)) st = "custom";
    if (st === "custom") { /* ok */ }
    const entry = {
      name, tab: id, from: __jbRptState.from, to: __jbRptState.to,
      compare: __jbRptState.compare, mode: __jbRptState.mode,
      status: st === "custom" ? "custom" : st,
      saved_at: jbRptToday(),
    };
    const client = (typeof clientId === "function") ? clientId() : "";
    jbRptPersistCustom(client, entry).then((res) => {
      if (res && res.localOnly) showNotice("Saved “" + name + "” under " + (st === "custom" ? "Custom" : st) + " in this browser" + (res.error ? " only — it could not be saved with the company books (" + res.error + ")" : " only") + ".", !res.error);
      else showNotice("Saved “" + name + "” under " + (st === "custom" ? "Custom" : st) + " with the company books.", true);
    });
  });
  root.querySelector("[data-rpt-export-toggle]")?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const m = document.getElementById("rptExportMenu");
    if (m) m.hidden = !m.hidden;
  });
  root.querySelector('[data-rpt-export="csv"]')?.addEventListener("click", () => {
    const m = document.getElementById("rptExportMenu");
    if (m) m.hidden = true;
    if (!__jbRptLastExport || !__jbRptLastExport.rows?.length) {
      showNotice("Nothing to export for this view.", false);
      return;
    }
    jbRptDownloadCsv(__jbRptLastExport.filename || (id + ".csv"), __jbRptLastExport.headers, __jbRptLastExport.rows);
    showNotice("Downloaded " + (__jbRptLastExport.filename || "report.csv") + ".", true);
  });
  root.querySelector('[data-rpt-export="pdf"]')?.addEventListener("click", () => {
    const m = document.getElementById("rptExportMenu");
    if (m) m.hidden = true;
    const cid = typeof clientId === "function" ? clientId() : "";
    if (!cid) return;
    const qs = new URLSearchParams({ client: cid, type: id, to: __jbRptState.to || jbRptToday() });
    if (id === "pl" && __jbRptState.from) qs.set("from", __jbRptState.from);
    window.open("/books/pdf/report?" + qs.toString(), "_blank");
  });
  root.querySelector('[data-rpt-export="print"]')?.addEventListener("click", () => {
    const m = document.getElementById("rptExportMenu");
    if (m) m.hidden = true;
    document.body.setAttribute("data-rpt-printing", "1");
    window.print();
    setTimeout(() => document.body.removeAttribute("data-rpt-printing"), 500);
  });
}

function jbRptMapByCode(rows) {
  const m = new Map();
  for (const r of rows || []) m.set(String(r.code || ""), r);
  return m;
}

async function renderReportPl(client) {
  jbRptEnsureDates();
  const from = __jbRptState.from, to = __jbRptState.to;
  const cmp = jbRptCompareSpec("range");
  const cash = __jbRptState.mode === "cash";
  const fetchPl = (args) => cash
    ? api("profit_and_loss", { ...args, basis: "cash" })
    : api("profit_and_loss", args);
  const [pl, pl2, coa] = await Promise.all([
    fetchPl({ client, from, to }),
    cmp ? fetchPl({ client, from: cmp.from, to: cmp.to }).catch(() => null) : Promise.resolve(null),
    api("list_accounts", { client }).catch(() => null),
  ]);
  const currency = pl.currency || jbRptCurrency(client);
  const company = pl.client || jbRptClientName(client);
  const split = (src) => {
    const income = src?.income || [];
    let cos = src?.cost_of_sales || null;
    let opex = src?.expenses || [];
    if (!cos) {
      cos = opex.filter((r) => jbRptIsCosName(r.account));
      opex = opex.filter((r) => !jbRptIsCosName(r.account));
    }
    const ti = src?.total_income != null ? Number(src.total_income) : income.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const tc = src?.total_cost_of_sales != null ? Number(src.total_cost_of_sales) : cos.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const te = src?.total_operating_expenses != null ? Number(src.total_operating_expenses)
      : (src?.total_expenses != null && cos === (src?.cost_of_sales || [])) ? Number(src.total_expenses)
      : opex.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    // If server already split, total_expenses is operating only; if we split client-side from expenses, recompute.
    const teUse = (src?.cost_of_sales) ? (src.total_operating_expenses != null ? Number(src.total_operating_expenses) : Number(src.total_expenses) || te)
      : opex.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const gp = src?.gross_profit != null ? Number(src.gross_profit) : Math.round((ti - tc) * 100) / 100;
    const np = src?.net_profit != null ? Number(src.net_profit) : Math.round((gp - teUse) * 100) / 100;
    return { income, cos, opex, ti, tc, te: teUse, gp, np, hasCos: !!(src?.has_cost_of_sales_accounts || (cos && cos.length)) };
  };
  const cur = split(pl);
  const prev = pl2 ? split(pl2) : null;
  const mapPrev = (rows) => jbRptMapByCode(rows);
  const merge = (rows, prevRows) => {
    const pm = mapPrev(prevRows || []);
    const out = (rows || []).map((r) => ({ code: r.code, account: r.account, amount: r.amount, compare: pm.get(String(r.code))?.amount || 0 }));
    for (const [code, r] of pm) {
      if (!out.some((x) => String(x.code) === String(code))) out.push({ code: r.code, account: r.account, amount: 0, compare: r.amount });
    }
    return out;
  };
  const incomeRows = merge(cur.income, prev?.income);
  const cosRows = merge(cur.cos, prev?.cos);
  const expRows = merge(cur.opex, prev?.opex);
  const sections = [
    { section: "Income" },
    { rows: incomeRows, totalLabel: "Total income", total: cur.ti, compareTotal: prev?.ti || 0 },
    { blank: true },
    { section: "Cost of sales" },
    { rows: cosRows, totalLabel: "Total cost of sales", total: cur.tc, compareTotal: prev?.tc || 0, keepZero: true },
    { blank: true },
    { rows: [], totalLabel: "Gross profit", total: cur.gp, compareTotal: prev?.gp || 0, keepZero: true },
    { blank: true },
    { section: "Less: Operating expenses" },
    { rows: expRows, totalLabel: "Total operating expenses", total: cur.te, compareTotal: prev?.te || 0 },
    { blank: true },
    { rows: [], totalLabel: "Net profit / (loss)", total: cur.np, compareTotal: prev?.np || 0, final: true, keepZero: true },
  ];
  const period = jbRptPeriodLabel(from, to) + (cmp ? "  ·  compared with " + cmp.label + " (" + jbRptPrettyDate(cmp.from) + " – " + jbRptPrettyDate(cmp.to) + ")" : "");
  const cosInChart = Array.isArray(coa)
    ? coa.some((a) => a.type === "expense" && jbRptIsCosName(a.name))
    : (cur.hasCos || !!(prev && prev.hasCos) || (cur.cos && cur.cos.length > 0));
  const footerNote = cosInChart
    ? (cash && Math.abs(cur.tc) < 0.005 ? "Cost of sales is zero on a cash basis because no cost of sales was paid in this period." : null)
    : "This chart of accounts has no cost of sales account (an expense account whose name includes cost of sales or COGS). Cost of sales is shown as zero and gross profit equals total income.";
  const built = jbRptFormalTable(company, "Profit and Loss", period, currency, {
    current: jbRptPrettyDate(to),
    compare: cmp ? cmp.label : "",
  }, sections, { compareLabels: cmp ? [cmp.label] : null, footerNote, cashApplied: cash, cashDetail: pl.note || "Taken from payments in the period." });
  __jbRptLastExport = {
    filename: "profit-and-loss.csv",
    headers: ["Section", "Code", "Account", "Amount", "Compare", "Variance"],
    rows: built.exportRows,
  };
  document.getElementById("main").innerHTML = jbRptLayout(
    "pl", "Profit and Loss",
    company + " · " + jbRptPeriodLabel(from, to) + " · " + currency + (cash ? " · Cash" : ""),
    jbRptControlsHtml("range", null, { columnKind: "statement" }),
    built.html
  );
  jbRptWireCommon("pl");
}
async function renderReportBs(client) {
  jbRptEnsureDates();
  const to = __jbRptState.to;
  const cmp = jbRptCompareSpec("asof");
  const [bs, bs2] = await Promise.all([
    api("balance_sheet", { client, as_of: to }),
    cmp ? api("balance_sheet", { client, as_of: cmp.to }).catch(() => null) : Promise.resolve(null),
  ]);
  const currency = bs.currency || jbRptCurrency(client);
  const company = bs.client || jbRptClientName(client);
  const mapPrev = (rows) => jbRptMapByCode(rows);
  const merge = (cur, prevMap) => {
    const out = (cur || []).map((r) => ({ code: r.code, account: r.account, amount: r.amount, compare: prevMap.get(String(r.code))?.amount || 0 }));
    for (const [code, r] of prevMap) {
      if (!out.some((x) => String(x.code) === String(code))) out.push({ code: r.code, account: r.account, amount: 0, compare: r.amount });
    }
    return out;
  };
  const assets = merge(bs.assets, mapPrev(bs2?.assets));
  const liabilities = merge(bs.liabilities, mapPrev(bs2?.liabilities));
  const equity = merge(bs.equity, mapPrev(bs2?.equity));
  const netAssets = bs.net_assets != null ? bs.net_assets : Math.round(((bs.total_assets || 0) - (bs.total_liabilities || 0)) * 100) / 100;
  const netAssets2 = bs2 ? (bs2.net_assets != null ? bs2.net_assets : Math.round(((bs2.total_assets || 0) - (bs2.total_liabilities || 0)) * 100) / 100) : 0;
  const sections = [
    { section: "Assets" },
    { rows: assets, totalLabel: "Total assets", total: bs.total_assets, compareTotal: bs2?.total_assets || 0 },
    { blank: true },
    { section: "Liabilities" },
    { rows: liabilities, totalLabel: "Total liabilities", total: bs.total_liabilities, compareTotal: bs2?.total_liabilities || 0 },
    { blank: true },
    { section: "Equity" },
    { rows: equity, totalLabel: "Total equity", total: bs.total_equity, compareTotal: bs2?.total_equity || 0 },
    { blank: true },
    { rows: [], totalLabel: "Net assets", total: netAssets, compareTotal: netAssets2, final: true, keepZero: true },
  ];
  const period = jbRptPeriodLabel(null, null, to) + (cmp ? "  ·  compared with " + cmp.label + " (" + jbRptPrettyDate(cmp.to) + ")" : "");
  const built = jbRptFormalTable(company, "Balance Sheet", period, currency, {
    current: jbRptPrettyDate(to),
    compare: cmp ? jbRptPrettyDate(cmp.to) : "",
  }, sections, {
    compareLabels: cmp ? [cmp.label] : null,
    footerNote: bs.balanced ? "Balance sheet balances (assets = liabilities + equity)." : "Balance sheet is out of balance.",
  });
  __jbRptLastExport = {
    filename: "balance-sheet.csv",
    headers: ["Section", "Code", "Account", "Amount", "Compare", "Variance"],
    rows: built.exportRows,
  };
  document.getElementById("main").innerHTML = jbRptLayout(
    "bs", "Balance Sheet",
    company + " · " + jbRptPeriodLabel(null, null, to) + " · " + currency,
    jbRptControlsHtml("asof", null, { columnKind: "statement" }),
    built.html
  );
  jbRptWireCommon("bs");
}

async function renderReportTb(client) {
  jbRptEnsureDates();
  const to = __jbRptState.to;
  const cmp = jbRptCompareSpec("asof");
  const [tb, tb2] = await Promise.all([
    api("trial_balance", { client, as_of: to }),
    cmp ? api("trial_balance", { client, as_of: cmp.to }).catch(() => null) : Promise.resolve(null),
  ]);
  const company = tb.client || jbRptClientName(client);
  const currency = tb.currency || jbRptCurrency(client);
  const prev = jbRptMapByCode(tb2?.rows);
  const showCode = jbRptColOn("code", ["code", "account", "type", "debit", "credit"]);
  const showType = jbRptColOn("type", ["code", "account", "type", "debit", "credit"]);
  const showDebit = jbRptColOn("debit", ["code", "account", "type", "debit", "credit"]);
  const showCredit = jbRptColOn("credit", ["code", "account", "type", "debit", "credit"]);
  const tbDefaults = ["code", "account", "type", "debit", "credit"].concat(cmp ? ["compare_debit", "compare_credit"] : []);
  const showCmpD = cmp && jbRptColOn("compare_debit", tbDefaults);
  const showCmpC = cmp && jbRptColOn("compare_credit", tbDefaults);
  const th = [];
  if (showCode) th.push('<th class="code">Code</th>');
  th.push("<th>Account</th>");
  if (showType) th.push("<th>Type</th>");
  if (showDebit) th.push('<th class="num">' + esc(jbRptPrettyDate(to) + " Debit") + "</th>");
  if (showCredit) th.push('<th class="num">' + esc(jbRptPrettyDate(to) + " Credit") + "</th>");
  if (showCmpD) th.push('<th class="num">Compare debit</th>');
  if (showCmpC) th.push('<th class="num">Compare credit</th>');
  let body = "";
  const exportRows = [];
  for (const r of tb.rows || []) {
    if (!jbRptMatchFilter((r.code || "") + " " + (r.account || "") + " " + (r.type || ""))) continue;
    const p = prev.get(String(r.code)) || {};
    if (__jbRptCompact && !(Number(r.debit) || Number(r.credit) || Number(p.debit) || Number(p.credit))) continue;
    let cells = "";
    if (showCode) cells += '<td class="code">' + esc(r.code || "") + "</td>";
    cells += "<td>" + esc(r.account || "") + "</td>";
    if (showType) cells += "<td>" + esc(r.type || "") + "</td>";
    if (showDebit) cells += '<td class="num">' + jbRptAcctFmt(r.debit || 0) + "</td>";
    if (showCredit) cells += '<td class="num">' + jbRptAcctFmt(r.credit || 0) + "</td>";
    if (showCmpD) cells += '<td class="num">' + jbRptAcctFmt(p.debit || 0) + "</td>";
    if (showCmpC) cells += '<td class="num">' + jbRptAcctFmt(p.credit || 0) + "</td>";
    body += "<tr>" + cells + "</tr>";
    exportRows.push([r.code, r.account, r.type, r.debit || 0, r.credit || 0, p.debit || 0, p.credit || 0]);
  }
  // totals
  {
    let cells = "";
    if (showCode) cells += "<td></td>";
    cells += "<td><strong>Total</strong></td>";
    if (showType) cells += "<td></td>";
    if (showDebit) cells += '<td class="num">' + jbRptAcctFmt(tb.total_debit, { force: true }) + "</td>";
    if (showCredit) cells += '<td class="num">' + jbRptAcctFmt(tb.total_credit, { force: true }) + "</td>";
    if (showCmpD) cells += '<td class="num">' + jbRptAcctFmt(tb2?.total_debit, { force: true }) + "</td>";
    if (showCmpC) cells += '<td class="num">' + jbRptAcctFmt(tb2?.total_credit, { force: true }) + "</td>";
    body += '<tr class="rpt-total">' + cells + "</tr>";
    exportRows.push(['','Total','',tb.total_debit || 0,tb.total_credit || 0,tb2?.total_debit || 0,tb2?.total_credit || 0]);
  }
  const period = jbRptPeriodLabel(null, null, to) + (cmp ? "  ·  compared with " + jbRptPrettyDate(cmp.to) : "");
  const html = '<div class="rpt-stmt">' +
    '<div class="rpt-stmt-header"><div class="co">' + esc(company) + '</div><div class="title">Trial Balance</div>' +
    '<div class="period">' + esc(period) + '</div>' +
    '<div class="basis">' + esc("All amounts in " + currency + " · Accrual basis") + "</div></div>" +
    jbRptCashBasisNote() +
    '<table class="rpt-stmt-table"><thead><tr>' + th.join("") + "</tr></thead><tbody>" + body + "</tbody></table>" +
    '<p class="ios-note" style="margin:12px 0 0">' + (tb.balanced ? "Trial balance is balanced." : "Trial balance is out of balance.") + "</p></div>";
  __jbRptLastExport = { filename: "trial-balance.csv", headers: ["Code", "Account", "Type", "Debit", "Credit", "Compare debit", "Compare credit"], rows: exportRows };
  document.getElementById("main").innerHTML = jbRptLayout(
    "tb", "Trial Balance", company + " · " + jbRptPeriodLabel(null, null, to),
    jbRptControlsHtml("asof", null, { columnKind: "tb" }), html
  );
  jbRptWireCommon("tb");
}
async function renderReportTbRange(client) {
  jbRptEnsureDates();
  const from = __jbRptState.from, to = __jbRptState.to;
  const [openTb, closeTb] = await Promise.all([
    api("trial_balance", { client, as_of: jbRptAddDays(from, -1) }),
    api("trial_balance", { client, as_of: to }),
  ]);
  const map = new Map();
  for (const r of (openTb.rows || [])) map.set(r.code, { code: r.code, account: r.account, type: r.type, open_d: r.debit || 0, open_c: r.credit || 0, close_d: 0, close_c: 0 });
  for (const r of (closeTb.rows || [])) {
    const cur = map.get(r.code) || { code: r.code, account: r.account, type: r.type, open_d: 0, open_c: 0, close_d: 0, close_c: 0 };
    cur.close_d = r.debit || 0; cur.close_c = r.credit || 0; cur.account = r.account; cur.type = r.type;
    map.set(r.code, cur);
  }
  const rows = [...map.values()].map((r) => [r.code, r.account, r.type, r.open_d || "", r.open_c || "", r.close_d || "", r.close_c || ""]);
  __jbRptLastExport = { filename: "trial-balance-range.csv", headers: ["Code", "Account", "Type", "Open debit", "Open credit", "Close debit", "Close credit"], rows: [...map.values()].map((r) => [r.code, r.account, r.type, r.open_d, r.open_c, r.close_d, r.close_c]) };
  const body = jbRptTable(
    [{ label: "Code" }, { label: "Account" }, { label: "Type" }, { label: "Open Dr", num: true }, { label: "Open Cr", num: true }, { label: "Close Dr", num: true }, { label: "Close Cr", num: true }],
    rows, { emptyTitle: "Nothing to show here", emptyDetail: "No account balances in this range." }
  );
  document.getElementById("main").innerHTML = jbRptLayout("tb_range", "Trial Balance by Date Range", jbRptPeriodLabel(from, to), jbRptControlsHtml("range"), body);
  jbRptWireCommon("tb_range");
}

function jbRptAgeHeaders() {
  return [
    { label: "Name" },
    { label: "Not yet due", num: true },
    { label: "1–30 days", num: true },
    { label: "31–60 days", num: true },
    { label: "61–90 days", num: true },
    { label: "Over 90", num: true },
    { label: "Total", num: true },
  ];
}
function jbRptAgeRow(name, g) {
  return [name, g.not_yet_due || 0, g.days_1_30 || 0, g.days_31_60 || 0, g.days_61_90 || 0, g.over_90 || 0, g.total || 0];
}

async function renderReportAged(client, kind) {
  // kind: ar | ar_detail | ap | ap_detail
  jbRptEnsureDates();
  const to = __jbRptState.to;
  const isAR = kind.startsWith("ar");
  const detail = kind.endsWith("detail");
  const data = await api(isAR ? "receivables_ageing" : "payables_ageing", { client, as_of: to });
  const groups = isAR ? (data.customers || []) : (data.suppliers || []);
  const who = isAR ? "customer" : "supplier";
  const title = detail
    ? (isAR ? "Aged Receivables Detail" : "Aged Payables Detail")
    : (isAR ? "Aged Receivables Summary" : "Aged Payables Summary");
  const rows = [];
  const exportRows = [];
  for (const g of groups) {
    const name = g[who] || g.name || "—";
    if (!detail) {
      rows.push(jbRptAgeRow(name, g));
      exportRows.push([name, g.not_yet_due || 0, g.days_1_30 || 0, g.days_31_60 || 0, g.days_61_90 || 0, g.over_90 || 0, g.total || 0]);
    } else {
      rows.push({ _group: name + " · " + jbRptMoney(data.currency, g.total || 0) });
      for (const d of (g.documents || [])) {
        const label = (d.type === 'credit_note' ? 'Unallocated credit ' : '') + (d.number || "") + " · " + (d.date || "") + (d.due_date ? " · due " + d.due_date : "");
        const bucket = {
          not_yet_due: 0, days_1_30: 0, days_31_60: 0, days_61_90: 0, over_90: 0, total: d.outstanding || 0,
        };
        const key = d.bucket || d.age_bucket;
        if (key && bucket[key] !== undefined) bucket[key] = d.outstanding || 0;
        else if ((d.days_overdue || 0) <= 0) bucket.not_yet_due = d.outstanding || 0;
        else if (d.days_overdue <= 30) bucket.days_1_30 = d.outstanding || 0;
        else if (d.days_overdue <= 60) bucket.days_31_60 = d.outstanding || 0;
        else if (d.days_overdue <= 90) bucket.days_61_90 = d.outstanding || 0;
        else bucket.over_90 = d.outstanding || 0;
        rows.push(jbRptAgeRow(label, bucket));
        exportRows.push([name, label, bucket.not_yet_due, bucket.days_1_30, bucket.days_31_60, bucket.days_61_90, bucket.over_90, bucket.total]);
      }
    }
  }
  const totals = data.totals || {};
  if (!detail && rows.length) exportRows.push(['Total',totals.not_yet_due || 0,totals.days_1_30 || 0,totals.days_31_60 || 0,totals.days_61_90 || 0,totals.over_90 || 0,totals.total || 0]);
  __jbRptLastExport = {
    filename: kind + ".csv",
    headers: detail ? ["Contact", "Document", "Not yet due", "1-30", "31-60", "61-90", "Over 90", "Total"] : ["Name", "Not yet due", "1-30", "31-60", "61-90", "Over 90", "Total"],
    rows: exportRows,
  };
  const body = jbRptTable(jbRptAgeHeaders(), rows, {
    emptyTitle: "Nothing to show here",
    emptyDetail: isAR ? "No outstanding customer invoices as at this date." : "No outstanding supplier bills as at this date.",
    totals: !detail && rows.length ? ["Total", totals.not_yet_due || 0, totals.days_1_30 || 0, totals.days_31_60 || 0, totals.days_61_90 || 0, totals.over_90 || 0, totals.total || 0] : null,
  });
  document.getElementById("main").innerHTML = jbRptLayout(kind, title, (data.client || client) + " · As at " + jbRptPrettyDate(to) + " · Ageing by due date", jbRptControlsHtml("asof"), body);
  jbRptWireCommon(kind);
}

async function renderReportLedger(client) {
  jbRptEnsureDates();
  const from = __jbRptState.from, to = __jbRptState.to;
  const accounts = await api("list_accounts", { client });
  if (!__jbRptState.account && accounts[0]) __jbRptState.account = accounts[0].code;
  const account = __jbRptState.account || (accounts[0] && accounts[0].code) || "";
  const extra = '<label class="ios-field"><span>Account</span><select data-rpt-account>' +
    accounts.map((a) => '<option value="' + esc(a.code) + '"' + (a.code === account ? " selected" : "") + ">" + esc(a.code + " " + a.name) + "</option>").join("") +
    "</select></label>";
  let body = jbRptEmptyHtml("Choose an account", "Select an account and press Update.");
  if (account) {
    const gl = await api("general_ledger", { client, account, from, to });
    const rows = [["", "", "Opening balance", "", "", gl.opening_balance || 0], ...(gl.rows || []).map((r) => [r.date, "#" + r.entry_no, r.memo || r.description || "", r.debit || "", r.credit || "", r.balance])];
    __jbRptLastExport = { filename: "general-ledger-" + account + ".csv", headers: ["Date", "Entry", "Memo", "Debit", "Credit", "Balance"], rows: [["", "", "Opening balance", "", "", gl.opening_balance || 0], ...(gl.rows || []).map((r) => [r.date, r.entry_no, r.memo || "", r.debit || 0, r.credit || 0, r.balance])] };
    body = jbRptTable(
      [{ label: "Date" }, { label: "Entry" }, { label: "Memo" }, { label: "Debit", num: true }, { label: "Credit", num: true }, { label: "Balance", num: true }],
      rows, { emptyTitle: "No movements", emptyDetail: "No posted lines on this account in the period." }
    );
    document.getElementById("main").innerHTML = jbRptLayout("ledger", "General Ledger Detail", (gl.account || account) + " · " + jbRptPeriodLabel(from, to), jbRptControlsHtml("range_account", extra), body);
  } else {
    document.getElementById("main").innerHTML = jbRptLayout("ledger", "General Ledger Detail", jbRptPeriodLabel(from, to), jbRptControlsHtml("range_account", extra), body);
  }
  jbRptWireCommon("ledger");
}

async function renderReportLedgerSummary(client) {
  jbRptEnsureDates();
  const from = __jbRptState.from, to = __jbRptState.to;
  const [openTb, closeTb] = await Promise.all([
    api("trial_balance", { client, as_of: jbRptAddDays(from, -1) }),
    api("trial_balance", { client, as_of: to }),
  ]);
  const openMap = new Map((openTb.rows || []).map((r) => [r.code, (r.debit || 0) - (r.credit || 0)]));
  const accounts = new Map([...(openTb.rows || []), ...(closeTb.rows || [])].map(r => [r.code, r]));
  const closeMap = new Map((closeTb.rows || []).map(r => [r.code, (r.debit || 0) - (r.credit || 0)]));
  const rows = [...accounts.values()].map((r) => {
    const close = closeMap.get(r.code) || 0;
    const open = openMap.get(r.code) || 0;
    return [r.code, r.account, r.type, open, Math.round((close - open) * 100) / 100, close];
  });
  __jbRptLastExport = { filename: "general-ledger-summary.csv", headers: ["Code", "Account", "Type", "Opening", "Movement", "Closing"], rows };
  const body = jbRptTable(
    [{ label: "Code" }, { label: "Account" }, { label: "Type" }, { label: "Opening", num: true }, { label: "Movement", num: true }, { label: "Closing", num: true }],
    rows, { emptyTitle: "Nothing to show here", emptyDetail: "No account balances for this range." }
  );
  document.getElementById("main").innerHTML = jbRptLayout("ledger_summary", "General Ledger Summary", jbRptPeriodLabel(from, to), jbRptControlsHtml("range"), body);
  jbRptWireCommon("ledger_summary");
}

async function renderReportLedgerExceptions(client) {
  jbRptEnsureDates();
  const to = __jbRptState.to;
  const tb = await api("trial_balance", { client, as_of: to });
  const rows = [];
  if (!tb.balanced) rows.push(["Trial balance", "Debits and credits do not match", tb.total_debit, tb.total_credit]);
  const zeroish = (tb.rows || []).filter((r) => Math.abs((r.debit || 0) - (r.credit || 0)) < 0.005);
  // show accounts with both debit and credit populated oddly — keep simple: unbalanced message or empty
  __jbRptLastExport = { filename: "ledger-exceptions.csv", headers: ["Item", "Detail", "Debit", "Credit"], rows };
  const body = rows.length
    ? jbRptTable([{ label: "Item" }, { label: "Detail" }, { label: "Debit", num: true }, { label: "Credit", num: true }], rows)
    : jbRptEmptyHtml("No exceptions", "The trial balance is balanced and no ledger exceptions were flagged.");
  document.getElementById("main").innerHTML = jbRptLayout("ledger_exceptions", "General Ledger Exceptions", jbRptPeriodLabel(null, null, to), jbRptControlsHtml("asof"), body);
  jbRptWireCommon("ledger_exceptions");
}

async function renderReportJournal(client) {
  jbRptEnsureDates();
  const from = __jbRptState.from, to = __jbRptState.to;
  const data = await api("journal_report", { client, from, to });
  const rows = [];
  const exportRows = [];
  for (const e of (data.entries || [])) {
    rows.push({ _group: "#" + e.entry_no + " · " + (e.date || "") + " · " + (e.memo || "") });
    for (const l of (e.lines || [])) {
      rows.push([l.account_code || l.code || "", l.account_name || l.account || "", l.description || "", l.debit || "", l.credit || ""]);
      exportRows.push([e.entry_no, e.date, e.memo || "", l.account_code || l.code || "", l.account_name || "", l.debit || 0, l.credit || 0]);
    }
    if (!(e.lines || []).length) {
      rows.push(["", "", "(no lines in list)", e.total_debit || "", e.total_credit || ""]);
      exportRows.push([e.entry_no, e.date, e.memo || "", "", "", e.total_debit || 0, e.total_credit || 0]);
    }
  }
  __jbRptLastExport = { filename: "journal-report.csv", headers: ["Entry", "Date", "Memo", "Account", "Name", "Debit", "Credit"], rows: exportRows };
  const body = jbRptTable(
    [{ label: "Account" }, { label: "Name" }, { label: "Description" }, { label: "Debit", num: true }, { label: "Credit", num: true }],
    rows, { emptyTitle: "No journals", emptyDetail: "No posted journal entries in this period." }
  );
  document.getElementById("main").innerHTML = jbRptLayout("journal_report", "Journal Report", jbRptPeriodLabel(from, to), jbRptControlsHtml("range", null, { columnKind: "ledger" }), body);
  jbRptWireCommon("journal_report");
}

async function renderReportAccountTransactions(client) {
  jbRptEnsureDates();
  const from = __jbRptState.from, to = __jbRptState.to;
  const accounts = await api("list_accounts", { client });
  const active = accounts.filter((a) => a.active !== 0 && a.active !== false).slice(0, 40);
  const chunks = [];
  for (let i = 0; i < active.length; i += 6) {
    const slice = active.slice(i, i + 6);
    const part = await Promise.all(slice.map((a) => api("general_ledger", { client, account: a.code, from, to }).catch(() => ({ account: a.code + " " + a.name, rows: [] }))));
    chunks.push(...part.map((gl, idx) => ({ code: slice[idx].code, name: slice[idx].name, gl })));
  }
  const rows = [];
  const exportRows = [];
  for (const { code, name, gl } of chunks) {
    const lines = gl.rows || [];
    if (!lines.length) continue;
    rows.push({ _group: code + " · " + name });
    for (const r of lines) {
      rows.push([r.date, "#" + r.entry_no, r.memo || "", r.debit || "", r.credit || "", r.balance]);
      exportRows.push([code, name, r.date, r.entry_no, r.memo || "", r.debit || 0, r.credit || 0, r.balance]);
    }
  }
  __jbRptLastExport = { filename: "account-transactions.csv", headers: ["Code", "Account", "Date", "Entry", "Memo", "Debit", "Credit", "Balance"], rows: exportRows };
  const body = jbRptTable(
    [{ label: "Date" }, { label: "Entry" }, { label: "Memo" }, { label: "Debit", num: true }, { label: "Credit", num: true }, { label: "Balance", num: true }],
    rows, { emptyTitle: "No transactions", emptyDetail: "No posted lines in this period." }
  );
  document.getElementById("main").innerHTML = jbRptLayout("account_transactions", "Account Transactions", jbRptPeriodLabel(from, to) + " · up to 40 accounts", jbRptControlsHtml("range"), body);
  jbRptWireCommon("account_transactions");
}

async function renderReportCashSummary(client) {
  jbRptEnsureDates();
  const from = __jbRptState.from, to = __jbRptState.to;
  const data = await api("cash_summary", { client, from, to });
  const rows = (data.series || []).map((m) => [m.month, m.cash_in, m.cash_out, m.difference]);
  __jbRptLastExport = { filename: "cash-summary.csv", headers: ["Month", "Cash in", "Cash out", "Difference"], rows };
  const body = jbRptTable(
    [{ label: "Month" }, { label: "Cash in", num: true }, { label: "Cash out", num: true }, { label: "Difference", num: true }],
    rows, {
      emptyTitle: "No cash movement",
      emptyDetail: "Bank and cash account journals in this period will show here.",
      totals: rows.length ? ["Total", data.totals?.cash_in || 0, data.totals?.cash_out || 0, data.totals?.difference || 0] : null,
    }
  );
  document.getElementById("main").innerHTML = jbRptLayout("cash_summary", "Cash Summary", jbRptPeriodLabel(from, to), jbRptControlsHtml("range"), body);
  jbRptWireCommon("cash_summary");
}

async function renderReportBankSummary(client) {
  jbRptEnsureDates();
  const to = __jbRptState.to;
  const banks = await api("list_bank_accounts", { client }).catch(() => []);
  const rows = [];
  const exportRows = [];
  for (const b of banks) {
    const recon = await api("bank_reconciliation", { client, bank_account: b.code, as_of: to }).catch(() => null);
    const bal = recon?.balance_per_books ?? recon?.books_balance ?? null;
    const stmt = recon?.balance_per_bank_statement ?? recon?.balance_per_bank ?? recon?.statement_balance ?? null;
    rows.push([b.code, b.name, bal ?? "", stmt ?? "", recon?.reconciles ? "Yes" : (recon ? "No" : "—")]);
    exportRows.push([b.code, b.name, bal ?? "", stmt ?? "", recon?.reconciles ? "Yes" : ""]);
  }
  __jbRptLastExport = { filename: "bank-summary.csv", headers: ["Code", "Account", "Books", "Statement", "Reconciled"], rows: exportRows };
  const body = jbRptTable(
    [{ label: "Code" }, { label: "Account" }, { label: "Books balance", num: true }, { label: "Statement", num: true }, { label: "Reconciled" }],
    rows, { emptyTitle: "No bank accounts", emptyDetail: "Add a bank account under Accounting first." }
  );
  document.getElementById("main").innerHTML = jbRptLayout("bank_summary", "Bank Summary", jbRptPeriodLabel(null, null, to), jbRptControlsHtml("asof"), body);
  jbRptWireCommon("bank_summary");
}

async function renderReportBankRec(client) {
  jbRptEnsureDates();
  __jbRptLastExport = null;
  const to = __jbRptState.to;
  const banks = await api("list_bank_accounts", { client }).catch(() => []);
  if (!banks.some(b => String(b.code) === String(__jbRptState.account))) __jbRptState.account = banks[0]?.code || '';
  const account = __jbRptState.account || "";
  const extra = '<label class="ios-field"><span>Bank account</span><select data-rpt-account>' +
    banks.map((a) => '<option value="' + esc(a.code) + '"' + (a.code === account ? " selected" : "") + ">" + esc(a.code + " " + a.name) + "</option>").join("") +
    "</select></label>";
  let body = jbRptEmptyHtml("Choose a bank account", "Select a bank account and press Update.");
  if (account) {
    const recon = await api("bank_reconciliation", { client, bank_account: account, as_of: to });
    const currency = jbRptCurrency(client);
    const cards = [
      ["Balance per books", recon.balance_per_books ?? recon.books_balance],
      ["Balance per statement", recon.balance_per_bank_statement ?? recon.balance_per_bank ?? recon.statement_balance],
      ["Difference", recon.difference_books_minus_statement ?? recon.difference],
    ];
    body = '<div class="ios-tiles" style="padding:12px 18px;grid-template-columns:repeat(3,minmax(0,1fr))">' +
      cards.map(([l, v]) => '<div class="ios-tile"><div class="lbl">' + esc(l) + "</div><strong>" + jbRptMoney(currency, v || 0) + "</strong></div>").join("") +
      "</div>";
    const unmatchedBooks = recon.unmatched_books || recon.unmatched_book_items || [];
    const unmatchedStmt = recon.unmatched_statement || recon.unmatched_statement_items || [];
    const unmatchedAmount = r => r.remaining != null ? (r.money_out ? -r.remaining : r.remaining) : (r.amount ?? ((r.money_in || 0) - (r.money_out || 0)));
    body += '<p class="ios-note" style="margin:8px 18px">' + esc(recon.result || (recon.reconciles ? 'Reconciled.' : 'Not reconciled.')) + '</p>' + (recon.note ? '<p class="ios-note" style="margin:8px 18px">' + esc(recon.note) + '</p>' : '');
    body += '<h3 class="rpt-block">Unmatched book items</h3>' + jbRptTable(
      [{ label: "Date" }, { label: "Memo" }, { label: "Amount", num: true }],
      unmatchedBooks.map((r) => [r.date, r.memo || r.description || "", unmatchedAmount(r)]),
      { emptyTitle: "None", emptyDetail: "All book lines are matched." }
    );
    body += '<h3 class="rpt-block">Unmatched statement lines</h3>' + jbRptTable(
      [{ label: "Date" }, { label: "Description" }, { label: "Amount", num: true }],
      unmatchedStmt.map((r) => [r.date, r.description || "", unmatchedAmount(r)]),
      { emptyTitle: "None", emptyDetail: "All statement lines are matched." }
    );
    __jbRptLastExport = { filename: "bank-reconciliation.csv", headers: ["Kind", "Date", "Detail", "Amount"], rows: [
      ['summary',to,'Client',recon.client || client],
      ['summary',to,'Bank account',recon.bank_account || account],
      ...cards.map(([label,value]) => ['summary',to,label,value ?? '']),
      ['summary',to,'Status',recon.reconciles ? 'Reconciled' : 'Not reconciled'],
      ...(recon.note ? [['summary',to,'Note',recon.note]] : []),
      ...unmatchedBooks.map(r => ['book',r.date,r.memo || r.description || '',unmatchedAmount(r)]),
      ...unmatchedStmt.map(r => ['statement',r.date,r.description || '',unmatchedAmount(r)])
    ] };
  }
  document.getElementById("main").innerHTML = jbRptLayout("bank_rec_report", "Bank Reconciliation", account + " · " + jbRptPeriodLabel(null, null, to), jbRptControlsHtml("asof", extra), body);
  jbRptWireCommon("bank_rec_report");
}

async function renderReportUncoded(client) {
  jbRptEnsureDates();
  const to = __jbRptState.to;
  const lines = await api("list_bank_statement_lines", { client, matched: "0" }).catch(() =>
    api("list_bank_statement_lines", { client }).catch(() => [])
  );
  const rows = (Array.isArray(lines) ? lines : (lines.rows || lines.lines || []))
    .filter((r) => !r.matched && !r.entry_id && r.status !== "matched")
    .map((r) => [r.date, r.description || "", r.money_in || "", r.money_out || "", r.reference || ""]);
  __jbRptLastExport = { filename: "uncoded-statement-lines.csv", headers: ["Date", "Description", "Money in", "Money out", "Reference"], rows };
  const body = jbRptTable(
    [{ label: "Date" }, { label: "Description" }, { label: "Money in", num: true }, { label: "Money out", num: true }, { label: "Reference" }],
    rows, { emptyTitle: "No uncoded lines", emptyDetail: "Unmatched bank statement lines will show here." }
  );
  document.getElementById("main").innerHTML = jbRptLayout("uncoded_statement_lines", "Uncoded Statement Lines", jbRptPeriodLabel(null, null, to), jbRptControlsHtml("asof"), body);
  jbRptWireCommon("uncoded_statement_lines");
}

async function renderReportDuplicateStatement(client) {
  const lines = await api("list_bank_statement_lines", { client }).catch(() => []);
  const list = Array.isArray(lines) ? lines : (lines.rows || lines.lines || []);
  const key = (r) => [r.date, r.description || "", Number(r.money_in || 0).toFixed(2), Number(r.money_out || 0).toFixed(2)].join("|");
  const map = new Map();
  for (const r of list) {
    const k = key(r);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(r);
  }
  const rows = [];
  for (const [, group] of map) {
    if (group.length < 2) continue;
    for (const r of group) rows.push([r.date, r.description || "", r.money_in || "", r.money_out || "", group.length + " copies"]);
  }
  __jbRptLastExport = { filename: "duplicate-statement-lines.csv", headers: ["Date", "Description", "Money in", "Money out", "Note"], rows };
  const body = jbRptTable(
    [{ label: "Date" }, { label: "Description" }, { label: "Money in", num: true }, { label: "Money out", num: true }, { label: "Note" }],
    rows, { emptyTitle: "No duplicates found", emptyDetail: "No statement lines share the same date, description and amount." }
  );
  document.getElementById("main").innerHTML = jbRptLayout("duplicate_statement_lines", "Duplicate Statement Lines", "", jbRptControlsHtml("asof"), body);
  jbRptWireCommon("duplicate_statement_lines");
}

async function renderReportExecutive(client) {
  jbRptEnsureDates();
  const from = __jbRptState.from, to = __jbRptState.to;
  const [pl, bs, cash, ar, ap] = await Promise.all([
    api("profit_and_loss", { client, from, to }),
    api("balance_sheet", { client, as_of: to }),
    api("cash_summary", { client, from, to }).catch(() => ({ totals: {} })),
    api("receivables_ageing", { client, as_of: to }).catch(() => ({ totals: { total: 0 } })),
    api("payables_ageing", { client, as_of: to }).catch(() => ({ totals: { total: 0 } })),
  ]);
  const currency = pl.currency || jbRptCurrency(client);
  const items = [
    ["Income", pl.total_income],
    ["Expenses", pl.total_expenses],
    ["Net profit", pl.net_profit],
    ["Total assets", bs.total_assets],
    ["Total liabilities", bs.total_liabilities],
    ["Equity", bs.total_equity],
    ["Cash in", cash.totals?.cash_in || 0],
    ["Cash out", cash.totals?.cash_out || 0],
    ["Receivables", ar.totals?.total || 0],
    ["Payables", ap.totals?.total || 0],
  ];
  __jbRptLastExport = { filename: "executive-summary.csv", headers: ["Metric", "Amount"], rows: items };
  const body = '<div class="ios-tiles" style="padding:12px 18px">' + items.map(([l, v]) =>
    '<div class="ios-tile"><div class="lbl">' + esc(l) + "</div><strong>" + jbRptMoney(currency, v) + "</strong></div>"
  ).join("") + "</div>";
  document.getElementById("main").innerHTML = jbRptLayout("executive_summary", "Executive Summary", jbRptPeriodLabel(from, to), jbRptControlsHtml("range"), body);
  jbRptWireCommon("executive_summary");
}

async function renderReportSnapshot(client) {
  jbRptEnsureDates();
  const to = __jbRptState.to;
  const from = __jbRptState.from;
  const data = await api("business_snapshot", { client, as_of: to, from });
  const currency = data.currency || jbRptCurrency(client);
  const items = [
    ["Income", data.income],
    ["Expenses", data.expenses],
    ["Net profit", data.net_profit],
    ["Total assets", data.total_assets],
    ["Total liabilities", data.total_liabilities],
    ["Equity", data.equity],
  ];
  __jbRptLastExport = { filename: "business-snapshot.csv", headers: ["Metric", "Amount"], rows: items };
  const body = '<div class="ios-tiles" style="padding:12px 18px">' + items.map(([l, v]) =>
    '<div class="ios-tile"><div class="lbl">' + esc(l) + "</div><strong>" + jbRptMoney(currency, v) + "</strong></div>"
  ).join("") + "</div>";
  document.getElementById("main").innerHTML = jbRptLayout("business_snapshot", "Business snapshot", jbRptPeriodLabel(from, to), jbRptControlsHtml("range"), body);
  jbRptWireCommon("business_snapshot");
}

async function renderReportShortCash(client) {
  jbRptEnsureDates();
  const to = __jbRptState.to;
  const data = await api("short_term_cash_flow", { client, as_of: to }).catch(() => null);
  if (!data) {
    document.getElementById("main").innerHTML = jbRptLayout("short_cash", "Short-term cash flow", "", jbRptControlsHtml("asof"), jbRptEmptyHtml("Unavailable", "Short-term cash flow could not be loaded."));
    jbRptWireCommon("short_cash");
    return;
  }
  const currency = data.currency || jbRptCurrency(client);
  const buckets = ["overdue", "this_week", "next_week", "later"];
  const labels = { overdue: "Overdue", this_week: "This week", next_week: "Next week", later: "Later" };
  let body = '<h3 class="rpt-block">Money in (invoices)</h3>' + jbRptTable(
    [{ label: "When" }, { label: "Amount", num: true }],
    buckets.map((b) => [labels[b], (data.money_in && data.money_in[b]) || 0]),
    { emptyTitle: "No receivables", emptyDetail: "Outstanding invoices will show here." }
  );
  body += '<h3 class="rpt-block">Money out (bills)</h3>' + jbRptTable(
    [{ label: "When" }, { label: "Amount", num: true }],
    buckets.map((b) => [labels[b], (data.money_out && data.money_out[b]) || 0])
  );
  if (data.invoices?.length) {
    body += '<h3 class="rpt-block">Open invoices</h3>' + jbRptTable(
      [{ label: "Number" }, { label: "Contact" }, { label: "Due" }, { label: "Outstanding", num: true }],
      data.invoices.map((r) => [r.number, r.contact, r.due_date || r.date, r.outstanding])
    );
  }
  if (data.bills?.length) {
    body += '<h3 class="rpt-block">Open bills</h3>' + jbRptTable(
      [{ label: "Number" }, { label: "Contact" }, { label: "Due" }, { label: "Outstanding", num: true }],
      data.bills.map((r) => [r.number, r.contact, r.due_date || r.date, r.outstanding])
    );
  }
  __jbRptLastExport = { filename: "short-term-cash-flow.csv", headers: ["Direction", "Bucket", "Amount"], rows: buckets.flatMap((b) => [["in", b, (data.money_in || {})[b] || 0], ["out", b, (data.money_out || {})[b] || 0]]) };
  document.getElementById("main").innerHTML = jbRptLayout("short_cash", "Short-term cash flow", "As at " + jbRptPrettyDate(to) + " · " + currency, jbRptControlsHtml("asof"), body);
  jbRptWireCommon("short_cash");
}

async function renderReportSalesTax(client) {
  jbRptEnsureDates();
  const from = __jbRptState.from, to = __jbRptState.to;
  const data = await api("sales_tax_report", { client, from, to });
  const rates = data.rates || [];
  const body = '<p class="ios-note" style="margin:12px 18px">' + esc(data.note || "Sales tax summary from stored tax rates.") + "</p>" +
    jbRptTable(
      [{ label: "Name" }, { label: "Rate %" }, { label: "Kind" }],
      rates.map((r) => [r.name, r.rate, r.kind || ""]),
      { emptyTitle: "No tax rates", emptyDetail: "Add tax rates under Tax first." }
    ) +
    '<div class="rpt-net"><span>Sales tax (calculated)</span><span>' + jbRptMoney(data.currency, data.sales_tax || 0) + '</span></div>' +
    '<div class="rpt-net"><span>Purchase tax (calculated)</span><span>' + jbRptMoney(data.currency, data.purchase_tax || 0) + "</span></div>";
  __jbRptLastExport = { filename: "sales-tax-report.csv", headers: ["Name", "Rate", "Kind"], rows: rates.map((r) => [r.name, r.rate, r.kind || ""]) };
  document.getElementById("main").innerHTML = jbRptLayout("sales_tax", "Sales Tax Report", jbRptPeriodLabel(from, to), jbRptControlsHtml("range"), body);
  jbRptWireCommon("sales_tax");
}

async function renderReportDocActivity(client, kind) {
  // receivable_invoice_summary/detail, payable_invoice_summary/detail, customer_invoice_activity, supplier_bill_activity
  jbRptEnsureDates();
  const from = __jbRptState.from, to = __jbRptState.to;
  const isSales = kind.includes("receivable") || kind.includes("customer");
  const docs = await api(isSales ? "list_invoices" : "list_bills", { client });
  const inRange = (docs || []).filter((d) => (!from || d.date >= from) && (!to || d.date <= to));
  const currency = jbRptCurrency(client);
  const titleMap = {
    receivable_invoice_summary: "Receivable Invoice Summary",
    receivable_invoice_detail: "Receivable Invoice Detail",
    payable_invoice_summary: "Payable Invoice Summary",
    payable_invoice_detail: "Payable Invoice Detail",
    customer_invoice_activity: "Customer Invoice Activity",
    supplier_bill_activity: "Supplier Bill Activity",
  };
  if (kind.endsWith("summary")) {
    const byStatus = {};
    for (const d of inRange) {
      const s = d.status || "unknown";
      if (!byStatus[s]) byStatus[s] = { status: s, count: 0, total: 0, outstanding: 0 };
      byStatus[s].count += 1;
      byStatus[s].total += Number(d.total || 0);
      byStatus[s].outstanding += Number(d.outstanding || 0);
    }
    const rows = Object.values(byStatus).map((r) => [r.status, r.count, r.total, r.outstanding]);
    __jbRptLastExport = { filename: kind + ".csv", headers: ["Status", "Count", "Total", "Outstanding"], rows };
    const body = jbRptTable(
      [{ label: "Status" }, { label: "Count", num: true }, { label: "Total", num: true }, { label: "Outstanding", num: true }],
      rows, { emptyTitle: "No documents", emptyDetail: "Nothing in this date range." }
    );
    document.getElementById("main").innerHTML = jbRptLayout(kind, titleMap[kind], jbRptPeriodLabel(from, to) + " · " + currency, jbRptControlsHtml("range"), body);
  } else {
    const who = (d) => d.customer || d.supplier || d.contact || "";
    const rows = inRange.map((d) => [d.number, who(d), d.date, d.due_date || "", d.status, d.total, d.outstanding ?? ""]);
    __jbRptLastExport = { filename: kind + ".csv", headers: ["Number", "Contact", "Date", "Due", "Status", "Total", "Outstanding"], rows };
    const body = jbRptTable(
      [{ label: "Number" }, { label: "Contact" }, { label: "Date" }, { label: "Due" }, { label: "Status" }, { label: "Total", num: true }, { label: "Outstanding", num: true }],
      rows, { emptyTitle: "No documents", emptyDetail: "Nothing in this date range." }
    );
    document.getElementById("main").innerHTML = jbRptLayout(kind, titleMap[kind], jbRptPeriodLabel(from, to) + " · " + currency, jbRptControlsHtml("range"), body);
  }
  jbRptWireCommon(kind);
}

function jbRptDaysBetween(a, b) {
  if (!a || !b) return null;
  const d1 = new Date(a + "T00:00:00"), d2 = new Date(b + "T00:00:00");
  if (Number.isNaN(d1.valueOf()) || Number.isNaN(d2.valueOf())) return null;
  return Math.round((d2 - d1) / 86400000);
}

async function renderReportDaysToPay(client, kind) {
  jbRptEnsureDates();
  const isCustomer = kind.startsWith("customer");
  const docs = await api(isCustomer ? "list_invoices" : "list_bills", { client });
  const paid = (docs || []).filter((d) => d.status === "issued" && Number(d.outstanding || 0) <= 0.005 && Number(d.total || 0) > 0);
  // Without payment dates, use due_date vs date as a stand-in note when fully paid — honest about limitation
  const detail = kind.includes("detail");
  if (detail) {
    const rows = paid.map((d) => {
      const who = d.customer || d.supplier || d.contact || "";
      const days = jbRptDaysBetween(d.date, d.due_date);
      return [d.number, who, d.date, d.due_date || "", days ?? "—", d.total];
    });
    __jbRptLastExport = { filename: kind + ".csv", headers: ["Number", "Contact", "Date", "Due", "Days (date to due)", "Total"], rows };
    const body = '<p class="ios-note" style="margin:12px 18px">Payment dates are not listed separately yet, so days shown are invoice/bill date to due date for paid documents. This is not exact days-to-pay.</p>' +
      jbRptTable(
        [{ label: "Number" }, { label: "Contact" }, { label: "Date" }, { label: "Due" }, { label: "Days", num: true }, { label: "Total", num: true }],
        rows, { emptyTitle: "No paid documents", emptyDetail: "Fully paid invoices or bills will show here." }
      );
    document.getElementById("main").innerHTML = jbRptLayout(kind, isCustomer ? "Customer Days to Pay Detail" : "Supplier Days to Pay Detail", "", jbRptControlsHtml("range"), body);
  } else {
    const by = new Map();
    for (const d of paid) {
      const who = d.customer || d.supplier || d.contact || "—";
      const days = jbRptDaysBetween(d.date, d.due_date);
      if (!by.has(who)) by.set(who, { name: who, n: 0, days: 0 });
      const g = by.get(who); g.n += 1; if (days != null) g.days += days;
    }
    const rows = [...by.values()].map((g) => [g.name, g.n, g.n ? Math.round(g.days / g.n) : ""]);
    __jbRptLastExport = { filename: kind + ".csv", headers: ["Contact", "Paid count", "Avg days (date to due)"], rows };
    const body = '<p class="ios-note" style="margin:12px 18px">Average uses date to due date on paid documents. Exact payment-date days-to-pay is not available yet.</p>' +
      jbRptTable(
        [{ label: "Contact" }, { label: "Paid count", num: true }, { label: "Avg days", num: true }],
        rows, { emptyTitle: "No paid documents", emptyDetail: "Fully paid invoices or bills will show here." }
      );
    document.getElementById("main").innerHTML = jbRptLayout(kind, isCustomer ? "Customer Days to Pay Summary" : "Supplier Days to Pay Summary", "", jbRptControlsHtml("range"), body);
  }
  jbRptWireCommon(kind);
}

async function renderReportContactTx(client) {
  jbRptEnsureDates();
  const from = __jbRptState.from, to = __jbRptState.to;
  const [invoices, bills] = await Promise.all([api("list_invoices", { client }), api("list_bills", { client })]);
  const map = new Map();
  const bump = (name, field, amount) => {
    if (!map.has(name)) map.set(name, { name, invoices: 0, bills: 0 });
    map.get(name)[field] += Number(amount || 0);
  };
  for (const d of invoices || []) {
    if (from && d.date < from) continue; if (to && d.date > to) continue;
    bump(d.customer || d.contact || "—", "invoices", d.total);
  }
  for (const d of bills || []) {
    if (from && d.date < from) continue; if (to && d.date > to) continue;
    bump(d.supplier || d.contact || "—", "bills", d.total);
  }
  const rows = [...map.values()].map((r) => [r.name, r.invoices, r.bills, r.invoices - r.bills]);
  __jbRptLastExport = { filename: "contact-transactions.csv", headers: ["Contact", "Invoices", "Bills", "Net"], rows };
  const body = jbRptTable(
    [{ label: "Contact" }, { label: "Invoice total", num: true }, { label: "Bill total", num: true }, { label: "Net", num: true }],
    rows, { emptyTitle: "No contact activity", emptyDetail: "Invoices and bills in this period will show here." }
  );
  document.getElementById("main").innerHTML = jbRptLayout("contact_transactions", "Contact Transactions - Summary", jbRptPeriodLabel(from, to), jbRptControlsHtml("range"), body);
  jbRptWireCommon("contact_transactions");
}

async function renderReportIncomeExpensesContact(client) {
  await renderReportContactTx(client);
  const h = document.querySelector("#main .rpt-head h1");
  if (h) h.textContent = "Income and Expenses by Contact";
  // Keep contact_transactions wiring; jump id stays for export naming
}

async function renderReportExpenseClaims(client) {
  jbRptEnsureDates();
  const from = __jbRptState.from, to = __jbRptState.to;
  const rows = await api("list_expenses", { client }).catch(() => []);
  const filtered = (rows || []).filter((e) => (!from || !e.date || e.date >= from) && (!to || !e.date || e.date <= to));
  __jbRptLastExport = { filename: "expense-claim-detail.csv", headers: ["Date", "Description", "Amount", "Account", "Status"], rows: filtered.map((e) => [e.date, e.description || "", e.amount, e.account_code || "", e.status || ""]) };
  const body = jbRptTable(
    [{ label: "Date" }, { label: "Description" }, { label: "Amount", num: true }, { label: "Account" }, { label: "Status" }],
    filtered.map((e) => [e.date, e.description || "", e.amount, e.account_code || "", e.status || ""]),
    { emptyTitle: "No expense claims", emptyDetail: "Expenses recorded in Purchases will show here." }
  );
  document.getElementById("main").innerHTML = jbRptLayout("expense_claim_detail", "Expense Claim Detail", jbRptPeriodLabel(from, to), jbRptControlsHtml("range"), body);
  jbRptWireCommon("expense_claim_detail");
}

async function renderReportSalesByItem(client) {
  jbRptEnsureDates();
  const from = __jbRptState.from, to = __jbRptState.to;
  const [products, invoices] = await Promise.all([
    api("list_products", { client }).catch(() => []),
    api("list_invoices", { client }),
  ]);
  // Without line-level product codes on list_invoices, show product list with sales prices and note
  const issued = (invoices || []).filter((d) => d.status === "issued" && (!from || d.date >= from) && (!to || d.date <= to));
  const body = '<p class="ios-note" style="margin:12px 18px">Line-level item sales are not summarised from invoice lines yet. Showing products and services, plus issued invoice count for the period (' + issued.length + ").</p>" +
    jbRptTable(
      [{ label: "Code" }, { label: "Name" }, { label: "Sales price", num: true }],
      (products || []).map((p) => [p.code || "", p.name, p.sales_price || 0]),
      { emptyTitle: "No products", emptyDetail: "Add products under Sales first." }
    );
  __jbRptLastExport = { filename: "sales-by-item.csv", headers: ["Code", "Name", "Sales price"], rows: (products || []).map((p) => [p.code || "", p.name, p.sales_price || 0]) };
  document.getElementById("main").innerHTML = jbRptLayout("sales_by_item", "Sales By Item", jbRptPeriodLabel(from, to), jbRptControlsHtml("range"), body);
  jbRptWireCommon("sales_by_item");
}

async function renderReportAccountSummary(client) {
  jbRptEnsureDates();
  const to = __jbRptState.to;
  const tb = await api("trial_balance", { client, as_of: to });
  const rows = (tb.rows || []).map((r) => [r.code, r.account, r.type, (r.debit || 0) - (r.credit || 0)]);
  __jbRptLastExport = { filename: "account-summary.csv", headers: ["Code", "Account", "Type", "Balance"], rows };
  const body = jbRptTable(
    [{ label: "Code" }, { label: "Account" }, { label: "Type" }, { label: "Balance", num: true }],
    rows, { emptyTitle: "Nothing to show here", emptyDetail: "Account balances as at this date will show here." }
  );
  document.getElementById("main").innerHTML = jbRptLayout("account_summary", "Account Summary", jbRptPeriodLabel(null, null, to), jbRptControlsHtml("asof"), body);
  jbRptWireCommon("account_summary");
}
async function renderReportMovementsEquity(client) {
  jbRptEnsureDates();
  const from = __jbRptState.from, to = __jbRptState.to;
  const [openBs, closeBs, pl] = await Promise.all([
    api("balance_sheet", { client, as_of: from }),
    api("balance_sheet", { client, as_of: to }),
    api("profit_and_loss", { client, from, to }),
  ]);
  const currency = closeBs.currency || jbRptCurrency(client);
  const company = closeBs.client || jbRptClientName(client);
  const openEq = openBs.total_equity || 0;
  const profit = pl.net_profit || 0;
  const closeEq = closeBs.total_equity || 0;
  const sections = [
    { section: "Equity" },
    { rows: [
      { account: "Opening equity", amount: openEq },
      { account: "Net profit / (loss) for the period", amount: profit },
    ], totalLabel: "Closing equity", total: closeEq, final: true, keepZero: true },
  ];
  const built = jbRptFormalTable(company, "Movements in Equity", jbRptPeriodLabel(from, to), currency, { current: "Amount" }, sections, {
    footerNote: "Opening equity is as at the From date. Profit is for the period. Closing equity is as at the To date.",
  });
  __jbRptLastExport = { filename: "movements-in-equity.csv", headers: ["Section", "Code", "Account", "Amount", "Compare", "Variance"], rows: built.exportRows };
  document.getElementById("main").innerHTML = jbRptLayout("movements_in_equity", "Movements in Equity", company + " · " + jbRptPeriodLabel(from, to), jbRptControlsHtml("range", null, { columnKind: "statement" }), built.html);
  jbRptWireCommon("movements_in_equity");
}

function jbRptCashFromTb(tb) {
  // Same bank/cash rule as the server's cash_summary: asset accounts whose code starts with 10 or whose name mentions bank or cash.
  return Math.round((tb.rows || [])
    .filter((r) => r.type === "asset" && (String(r.code || "").startsWith("10") || /bank|cash/i.test(r.account || "")))
    .reduce((s, r) => s + (Number(r.debit) || 0) - (Number(r.credit) || 0), 0) * 100) / 100;
}

async function renderReportCashFlowDirect(client) {
  jbRptEnsureDates();
  const from = __jbRptState.from, to = __jbRptState.to;
  const cmp = jbRptCompareSpec("range");
  const [cf, cf2, cash, cash2] = await Promise.all([
    api("cash_flow_statement", { client, from, to }).catch(() => null),
    cmp ? api("cash_flow_statement", { client, from: cmp.from, to: cmp.to }).catch(() => null) : Promise.resolve(null),
    api("cash_summary", { client, from, to }).catch(() => ({ series: [], totals: {} })),
    cmp ? api("cash_summary", { client, from: cmp.from, to: cmp.to }).catch(() => null) : Promise.resolve(null),
  ]);
  const currency = (cf && cf.currency) || cash.currency || jbRptCurrency(client);
  const company = (cf && cf.client) || jbRptClientName(client);
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

  // Fallback simplified path if server API not rebuilt yet
  if (!cf) {
    const openDate = jbRptAddDays(from, -1);
    const [tbClose, tbOpen] = await Promise.all([
      api("trial_balance", { client, as_of: to }),
      api("trial_balance", { client, as_of: openDate }),
    ]);
    const opening = jbRptCashFromTb(tbOpen);
    const closing = jbRptCashFromTb(tbClose);
    const cin = r2(cash.totals?.cash_in);
    const cout = r2(cash.totals?.cash_out);
    const net = r2(cin - cout);
    const diff = r2(closing - (opening + net));
    const sections = [
      { section: "Cash flows from operating activities" },
      { rows: [
        { account: "Cash receipts", amount: cin, indent: true },
        { account: "Cash payments", amount: -Math.abs(cout), indent: true },
      ], totalLabel: "Net cash from operating activities", total: net },
      { blank: true },
      { section: "Cash flows from investing activities" },
      { rows: [{ account: "Investing split not available", amount: 0, indent: true }], totalLabel: "Net cash from investing activities", total: 0, keepZero: true },
      { blank: true },
      { section: "Cash flows from financing activities" },
      { rows: [{ account: "Financing split not available", amount: 0, indent: true }], totalLabel: "Net cash from financing activities", total: 0, keepZero: true },
      { blank: true },
      { rows: [
        { account: "Net increase / (decrease) in cash", amount: net },
        { account: "Opening cash and bank (as at " + jbRptPrettyDate(openDate) + ")", amount: opening },
        ...(Math.abs(diff) >= 0.005 ? [{ account: "Difference (not reconciled)", amount: diff }] : []),
      ], totalLabel: "Closing cash and bank (as at " + jbRptPrettyDate(to) + ")", total: closing, final: true, keepZero: true },
    ];
    const footerNote = (Math.abs(diff) < 0.005 ? "Reconciled. " : ("Not reconciled: difference " + jbRptAcctFmt(diff, { force: true }) + ". ")) +
      "The split into investing and financing is not available right now, so all bank movements are shown under operating activities.";
    const built = jbRptFormalTable(company, "Statement of Cash Flows — Direct Method", jbRptPeriodLabel(from, to), currency, {
      current: jbRptPrettyDate(to), compare: "",
    }, sections, { footerNote });
    __jbRptLastExport = { filename: "cash-flow-direct.csv", headers: ["Section", "Code", "Account", "Amount", "Compare", "Variance"], rows: built.exportRows };
    document.getElementById("main").innerHTML = jbRptLayout("cash_flow_direct", "Statement of Cash Flows - Direct Method", company + " · " + jbRptPeriodLabel(from, to), jbRptControlsHtml("range", null, { columnKind: "statement" }), built.html);
    jbRptWireCommon("cash_flow_direct");
    return;
  }

  const secBlock = (title, curSec, prevSec) => {
    const receipts = r2(curSec?.receipts);
    const payments = r2(curSec?.payments);
    const net = r2(curSec?.net != null ? curSec.net : (receipts - payments));
    const receipts2 = r2(prevSec?.receipts);
    const payments2 = r2(prevSec?.payments);
    const net2 = r2(prevSec?.net != null ? prevSec.net : (receipts2 - payments2));
    return [
      { section: title },
      { rows: [
        { account: "Cash receipts", amount: receipts, compare: receipts2, indent: true },
        { account: "Cash payments", amount: -Math.abs(payments), compare: -Math.abs(payments2), indent: true },
      ], keepZero: true, totalLabel: "Net cash from " + title.replace(/^Cash flows from /i, ""), total: net, compareTotal: net2 },
      { blank: true },
    ];
  };
  const opening = r2(cf.opening_cash);
  const closing = r2(cf.closing_cash);
  const netInc = r2(cf.net_increase);
  const diff = r2(cf.difference);
  const opening2 = r2(cf2?.opening_cash);
  const closing2 = r2(cf2?.closing_cash);
  const netInc2 = r2(cf2?.net_increase);
  const diff2 = r2(cf2?.difference);
  const closingRows = [
    { account: "Net increase / (decrease) in cash", amount: netInc, compare: netInc2 },
    { account: "Opening cash and bank (as at " + jbRptPrettyDate(cf.open_date || jbRptAddDays(from, -1)) + ")", amount: opening, compare: opening2 },
  ];
  if (!cf.reconciled) closingRows.push({ account: "Difference (not reconciled)", amount: diff, compare: diff2 });
  const sections = []
    .concat(secBlock("Cash flows from operating activities", cf.operating, cf2?.operating))
    .concat(secBlock("Cash flows from investing activities", cf.investing, cf2?.investing))
    .concat(secBlock("Cash flows from financing activities", cf.financing, cf2?.financing))
    .concat([{ rows: closingRows, totalLabel: "Closing cash and bank (as at " + jbRptPrettyDate(to) + ")", total: closing, compareTotal: closing2, final: true, keepZero: true }]);
  const footerNote = (cf.reconciled
    ? "Reconciled: opening cash and bank plus the net movement equals closing cash and bank. "
    : ("Not reconciled: opening cash and bank plus the net movement differs from closing cash and bank by " + jbRptAcctFmt(diff, { force: true }) + ". ")) +
    "Direct method. Movements are classified by the other account in each bank journal (operating, investing or financing). Transfers between bank accounts are excluded from the three sections.";
  const built = jbRptFormalTable(company, "Statement of Cash Flows — Direct Method", jbRptPeriodLabel(from, to) + (cmp ? " · vs " + cmp.label : ""), currency, {
    current: jbRptPrettyDate(to), compare: cmp ? cmp.label : "",
  }, sections, { compareLabels: cmp ? [cmp.label] : null, footerNote });
  const series = cash.series || [];
  const monthTable = series.length ? ('<h3 class="rpt-block">By month</h3>' + jbRptTable(
    [{ label: "Month" }, { label: "Cash in", num: true }, { label: "Cash out", num: true }, { label: "Net", num: true }],
    series.map((r) => [r.month, r.cash_in || 0, r.cash_out || 0, r.difference != null ? r.difference : ((r.cash_in || 0) - (r.cash_out || 0))]),
    { emptyTitle: "No monthly cash", emptyDetail: "" }
  )) : "";
  __jbRptLastExport = { filename: "cash-flow-direct.csv", headers: ["Section", "Code", "Account", "Amount", "Compare", "Variance"], rows: built.exportRows };
  document.getElementById("main").innerHTML = jbRptLayout("cash_flow_direct", "Statement of Cash Flows - Direct Method", company + " · " + jbRptPeriodLabel(from, to), jbRptControlsHtml("range", null, { columnKind: "statement" }), built.html + monthTable);
  jbRptWireCommon("cash_flow_direct");
}
async function renderReportVisual(client, id) {
  jbRptEnsureDates();
  const from = __jbRptState.from, to = __jbRptState.to;
  const meta = jbRptMeta(id) || [id, id, "", "visual"];
  const currency = jbRptCurrency(client);
  let body = "";
  let exportRows = [];
  try {
    if (id === "analytics_profit" || id === "analytics_dashboards" || id === "analytics_kpi") {
      const pl = await api("profit_and_loss", { client, from, to });
      const series = [
        { label: "Income", value: pl.total_income || 0 },
        { label: "Expenses", value: pl.total_expenses || 0 },
        { label: "Net profit", value: pl.net_profit || 0 },
      ];
      body += jbRptBarChart(series, { keys: ["value"], legend: ["Amount"], colors: ["var(--accent)", "#c47b1a", "#6aa84f"] });
      body += '<div class="ios-tiles" style="padding:12px 18px">' + series.map((s) =>
        '<div class="ios-tile"><div class="lbl">' + esc(s.label) + "</div><strong>" + jbRptMoney(currency, s.value) + "</strong></div>"
      ).join("") + "</div>";
      // income vs expense accounts (top)
      const topInc = (pl.income || []).slice().sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).slice(0, 6)
        .map((r) => ({ label: r.account, income: r.amount, expense: 0 }));
      const topExp = (pl.expenses || []).slice().sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).slice(0, 6)
        .map((r) => ({ label: r.account, income: 0, expense: r.amount }));
      if (id === "analytics_profit" || id === "analytics_dashboards") {
        body += '<h3 class="rpt-block">Income by account</h3>' + jbRptBarChart(topInc, { keys: ["income"], legend: ["Income"] });
        body += '<h3 class="rpt-block">Expenses by account</h3>' + jbRptBarChart(topExp, { keys: ["expense"], legend: ["Expenses"], colors: ["#c47b1a"] });
      }
      exportRows = series.map((s) => [s.label, s.value]);
    } else if (id === "analytics_cash") {
      const cash = await api("cash_summary", { client, from, to }).catch(() => ({ series: [], totals: {} }));
      const series = (cash.series || []).map((r) => ({ label: r.month, cash_in: r.cash_in || 0, cash_out: r.cash_out || 0 }));
      body += jbRptBarChart(series, { keys: ["cash_in", "cash_out"], legend: ["Cash in", "Cash out"], colors: ["#6aa84f", "#c47b1a"] });
      body += '<div class="ios-tiles" style="padding:12px 18px">' +
        [["Cash in", cash.totals?.cash_in || 0], ["Cash out", cash.totals?.cash_out || 0], ["Net", cash.totals?.difference != null ? cash.totals.difference : ((cash.totals?.cash_in || 0) - (cash.totals?.cash_out || 0))]]
          .map(([l, v]) => '<div class="ios-tile"><div class="lbl">' + esc(l) + "</div><strong>" + jbRptMoney(currency, v) + "</strong></div>").join("") + "</div>";
      exportRows = series.map((s) => [s.label, s.cash_in, s.cash_out]);
    } else if (id === "analytics_accounts") {
      const bs = await api("balance_sheet", { client, as_of: to });
      const series = []
        .concat((bs.assets || []).slice(0, 8).map((r) => ({ label: r.account, value: r.amount })))
        .concat((bs.liabilities || []).slice(0, 4).map((r) => ({ label: r.account, value: r.amount })));
      body += jbRptBarChart(series, { keys: ["value"], legend: ["Balance"] });
      body += '<p class="ios-note" style="margin:0 18px 12px">Account balances as at ' + jbRptPrettyDate(to) + ". Assets and liabilities from the Balance Sheet.</p>";
      exportRows = series.map((s) => [s.label, s.value]);
    } else if (id === "business_health") {
      const [pl, bs, ar, ap, cash] = await Promise.all([
        api("profit_and_loss", { client, from, to }),
        api("balance_sheet", { client, as_of: to }),
        api("receivables_ageing", { client, as_of: to }).catch(() => ({ totals: {} })),
        api("payables_ageing", { client, as_of: to }).catch(() => ({ totals: {} })),
        api("cash_summary", { client, from, to }).catch(() => ({ totals: {} })),
      ]);
      const items = [
        ["Net profit", pl.net_profit],
        ["Net assets", bs.net_assets != null ? bs.net_assets : ((bs.total_assets || 0) - (bs.total_liabilities || 0))],
        ["Receivables", ar.totals?.total || 0],
        ["Payables", ap.totals?.total || 0],
        ["Cash in", cash.totals?.cash_in || 0],
        ["Cash out", cash.totals?.cash_out || 0],
      ];
      body += jbRptBarChart(items.map(([label, value]) => ({ label, value })), { keys: ["value"], legend: ["Amount"] });
      body += '<div class="ios-tiles" style="padding:12px 18px">' + items.map(([l, v]) =>
        '<div class="ios-tile"><div class="lbl">' + esc(l) + "</div><strong>" + jbRptMoney(currency, v) + "</strong></div>"
      ).join("") + "</div>";
      body += '<p class="ios-note" style="margin:0 18px 12px">Simple health indicators from your books. Not a scored risk model.</p>';
      exportRows = items;
    }
  } catch (e) {
    body = jbRptEmptyHtml(meta[1], "Could not load chart figures: " + (e.message || e));
  }
  if (!body) body = jbRptEmptyHtml(meta[1], "No figures available to chart for this period.");
  __jbRptLastExport = { filename: id + ".csv", headers: ["Label", "Amount"], rows: exportRows };
  document.getElementById("main").innerHTML = jbRptLayout(id, meta[1], jbRptPeriodLabel(from, to), jbRptControlsHtml("range", null, { columns: false }), body);
  jbRptWireCommon(id);
}

async function renderReportTracking(client) {
  jbRptEnsureDates();
  const rows = await api("list_tracking_categories", { client }).catch(() => []);
  const list = Array.isArray(rows) ? rows : [];
  __jbRptLastExport = { filename: "tracking-summary.csv", headers: ["Name", "Options"], rows: list.map((r) => [r.name, (r.options || r.values || []).map((o) => o.name || o).join("; ")]) };
  const body = (list.length
    ? jbRptTable(
      [{ label: "Category" }, { label: "Options" }],
      list.map((r) => [r.name, (r.options || r.values || []).map((o) => o.name || o).join(", ") || "—"]),
      { emptyTitle: "No tracking categories", emptyDetail: "" }
    )
    : jbRptEmptyHtml("No tracking categories", "Add tracking categories under Accounting settings first.")) +
    '<p class="ios-note" style="margin:12px 18px">This lists categories that exist. Totals by tracking option on invoices and bills are not available yet because documents do not store tracking selections.</p>';
  document.getElementById("main").innerHTML = jbRptLayout("tracking_summary", "Tracking Summary", "", jbRptControlsHtml("asof", null, { columnKind: "plain" }), body);
  jbRptWireCommon("tracking_summary");
}

async function renderReportInventory(client, kind) {
  jbRptEnsureDates();
  const products = await api("list_products", { client }).catch(() => []);
  const list = Array.isArray(products) ? products : [];
  const inventoriable = list.filter((p) => p.kind === "product" || p.tracked || p.is_inventory);
  const use = kind === "inventory_item_list" ? (inventoriable.length ? inventoriable : list) : list;
  const note = inventoriable.length
    ? "Showing products from the product list. Quantity on hand is not tracked in JournalBot, so this is a catalogue — not stock valuation."
    : "JournalBot stores products and services but does not track inventory quantities or stock movements. Showing the product list instead.";
  if (kind === "inventory_item_details") {
    const code = __jbRptState.account || use[0]?.code || use[0]?.name || "";
    const p = use.find((x) => String(x.code) === String(code) || String(x.name) === String(code) || String(x.id) === String(code)) || use[0];
    if (!p) {
      document.getElementById("main").innerHTML = jbRptLayout(kind, "Inventory Item Details", "", jbRptControlsHtml("asof"), jbRptEmptyHtml("No products", "Add products under Sales → Products and services first."));
      jbRptWireCommon(kind);
      return;
    }
    const rows = [
      ["Code", p.code || ""],
      ["Name", p.name || ""],
      ["Kind", p.kind || ""],
      ["Sales price", p.sales_price || 0],
      ["Purchase price", p.purchase_price || 0],
      ["Sales account", p.sales_account || ""],
      ["Purchase account", p.purchase_account || ""],
    ];
    __jbRptLastExport = { filename: "inventory-item-details.csv", headers: ["Field", "Value"], rows };
    const extra = '<label class="ios-field"><span>Product</span><select data-rpt-account>' +
      use.map((x) => '<option value="' + esc(x.code || x.name) + '"' + ((String(x.code || x.name) === String(code)) ? " selected" : "") + ">" + esc((x.code ? x.code + " — " : "") + x.name) + "</option>").join("") +
      "</select></label>";
    const body = jbRptTable([{ label: "Field" }, { label: "Value" }], rows.map((r) => [r[0], typeof r[1] === "number" ? jbRptAcctFmt(r[1], { force: true }) : r[1]]), { emptyTitle: "None", emptyDetail: "" }) +
      '<p class="ios-note" style="margin:12px 18px">' + esc(note) + "</p>";
    document.getElementById("main").innerHTML = jbRptLayout(kind, "Inventory Item Details", p.name || "", jbRptControlsHtml("asof", extra, { columns: false }), body);
    jbRptWireCommon(kind);
    return;
  }
  const headers = [{ label: "Code" }, { label: "Name" }, { label: "Kind" }, { label: "Sales price", num: true }, { label: "Purchase price", num: true }];
  const rows = use.map((p) => [p.code || "", p.name || "", p.kind || "", p.sales_price || 0, p.purchase_price || 0]);
  __jbRptLastExport = { filename: kind + ".csv", headers: ["Code", "Name", "Kind", "Sales price", "Purchase price"], rows };
  const title = kind === "inventory_item_summary" ? "Inventory Item Summary" : "Inventory Item List";
  const body = jbRptTable(headers, rows, { emptyTitle: "No products", emptyDetail: "Add products under Sales → Products and services first." }) +
    '<p class="ios-note" style="margin:12px 18px">' + esc(note) + "</p>";
  document.getElementById("main").innerHTML = jbRptLayout(kind, title, "", jbRptControlsHtml("asof", null, { columns: false }), body);
  jbRptWireCommon(kind);
}

function jbRptEstimateDepreciation(asset, asOf) {
  const cost = Number(asset.purchase_price) || 0;
  const residual = Number(asset.residual_value) || 0;
  const life = Number(asset.useful_life_years) || 0;
  if (life <= 0 || cost <= residual) return { annual: 0, accumulated: 0, nbv: cost };
  const annual = (cost - residual) / life;
  const start = asset.purchase_date ? jbRptParseDate(asset.purchase_date) : null;
  const end = jbRptParseDate(asOf) || new Date();
  let years = 0;
  if (start && end > start) years = (end - start) / (365.25 * 86400000);
  years = Math.max(0, Math.min(life, years));
  const accumulated = Math.min(cost - residual, annual * years);
  return {
    annual: Math.round(annual * 100) / 100,
    accumulated: Math.round(accumulated * 100) / 100,
    nbv: Math.round((cost - accumulated) * 100) / 100,
  };
}

async function renderReportFixedAssets(client, kind) {
  jbRptEnsureDates();
  const to = __jbRptState.to;
  const assets = await api("list_fixed_assets", { client, as_of: to });
  const list = Array.isArray(assets) ? assets : [];
  if (kind === "disposal_schedule") {
    const disposed = list.filter((a) => a.status === "disposed" && a.disposal_date && a.disposal_date <= to);
    __jbRptLastExport = { filename: "disposal-schedule.csv", headers: ["Name", "Number", "Purchase date", "Purchase price", "Status"], rows: disposed.map((a) => [a.name, a.asset_number || "", a.purchase_date || "", a.purchase_price || 0, a.status]) };
    const body = jbRptTable(
      [{ label: "Name" }, { label: "Number" }, { label: "Purchase date" }, { label: "Purchase price", num: true }, { label: "Status" }],
      disposed.map((a) => [a.name, a.asset_number || "", a.purchase_date || "", a.purchase_price || 0, a.status]),
      { emptyTitle: "No disposals", emptyDetail: "No fixed assets are marked as disposed." }
    );
    document.getElementById("main").innerHTML = jbRptLayout(kind, "Disposal Schedule", jbRptPeriodLabel(null, null, to), jbRptControlsHtml("asof", null, { columns: false }), body);
    jbRptWireCommon(kind);
    return;
  }
  if (kind === "depreciation_schedule") {
    const active = list.filter((a) => a.status === "registered");
    const rows = active.map((a) => {
      const d = jbRptEstimateDepreciation(a, to);
      return [a.name, a.asset_number || "", a.purchase_date || "", a.purchase_price || 0, a.useful_life_years || "", d.annual, a.accum_dep || 0, a.book_value ?? a.purchase_price ?? 0];
    });
    __jbRptLastExport = { filename: "depreciation-schedule.csv", headers: ["Name", "Number", "Purchase date", "Cost", "Life (years)", "Annual estimate", "Posted accumulated depreciation", "Net book value"], rows };
    const body = jbRptTable(
      [{ label: "Name" }, { label: "Number" }, { label: "Purchase date" }, { label: "Cost", num: true }, { label: "Life (yrs)", num: true }, { label: "Annual (est.)", num: true }, { label: "Posted depreciation", num: true }, { label: "Net book value", num: true }],
      rows,
      { emptyTitle: "No fixed assets", emptyDetail: "Register fixed assets under Accounting first." }
    ) + '<p class="ios-note" style="margin:12px 18px">Accumulated depreciation includes posted asset runs through the report date. The annual amount is an estimate.</p>';
    document.getElementById("main").innerHTML = jbRptLayout(kind, "Depreciation Schedule", "As at " + jbRptPrettyDate(to), jbRptControlsHtml("asof", null, { columns: false }), body);
    jbRptWireCommon(kind);
    return;
  }
  // fixed_asset_reconciliation
  const tb = await api("trial_balance", { client, as_of: to }).catch(() => ({ rows: [] }));
  const byCode = jbRptMapByCode(tb.rows || []);
  const registered = list.filter((a) => a.status === "registered");
  const regCost = registered.reduce((s, a) => s + (Number(a.purchase_price) || 0), 0);
  const assetAccounts = [...new Set(list.map((a) => a.asset_account || "1500"))];
  const bookCost = assetAccounts.reduce((s, code) => {
    const r = byCode.get(String(code));
    return s + (r ? (Number(r.debit) || 0) - (Number(r.credit) || 0) : 0);
  }, 0);
  const rows = registered.map((a) => [a.name, a.asset_number || "", a.asset_account || "", a.purchase_price || 0, a.accum_dep || 0, a.book_value ?? a.purchase_price ?? 0, a.status || ""]);
  __jbRptLastExport = { filename: "fixed-asset-reconciliation.csv", headers: ["Name", "Number", "Asset account", "Cost", "Posted accumulated depreciation", "Net book value", "Status"], rows };
  const summary = '<div class="ios-tiles" style="padding:12px 18px">' +
    [["Register cost", regCost], ["Book asset accounts", bookCost], ["Difference", Math.round((regCost - bookCost) * 100) / 100]]
      .map(([l, v]) => '<div class="ios-tile"><div class="lbl">' + esc(l) + "</div><strong>" + jbRptMoney(jbRptCurrency(client), v) + "</strong></div>").join("") + "</div>";
  const body = summary + jbRptTable(
    [{ label: "Name" }, { label: "Number" }, { label: "Asset account" }, { label: "Cost", num: true }, { label: "Posted depreciation", num: true }, { label: "Net book value", num: true }, { label: "Status" }],
    rows,
    { emptyTitle: "No fixed assets", emptyDetail: "Register fixed assets under Accounting first." }
  ) + '<p class="ios-note" style="margin:12px 18px">Compares registered asset costs with the asset accounts. Posted depreciation is shown separately; review any differences with the general ledger.</p>';
  document.getElementById("main").innerHTML = jbRptLayout(kind, "Fixed Asset Reconciliation", "As at " + jbRptPrettyDate(to), jbRptControlsHtml("asof", null, { columns: false }), body);
  jbRptWireCommon(kind);
}
async function renderReportProjects(client, kind) {
  jbRptEnsureDates();
  if (kind === "project_summary") {
    const rows = await api("list_projects", { client }).catch(() => []);
    __jbRptLastExport = { filename: "project-summary.csv", headers: ["Name", "Status", "Deadline", "Estimate hours"], rows: (rows || []).map((p) => [p.name, p.status || "", p.deadline || "", p.estimate_hours || ""]) };
    const body = jbRptTable(
      [{ label: "Name" }, { label: "Status" }, { label: "Deadline" }, { label: "Estimate hours", num: true }],
      (rows || []).map((p) => [p.name, p.status || "", p.deadline || "", p.estimate_hours || ""]),
      { emptyTitle: "No projects", emptyDetail: "Add projects under Projects first." }
    );
    document.getElementById("main").innerHTML = jbRptLayout(kind, "Project Summary", "", jbRptControlsHtml("asof"), body);
  } else if (kind === "project_time") {
    const rows = await api("list_time_entries", { client }).catch(() => []);
    __jbRptLastExport = { filename: "detailed-time.csv", headers: ["Date", "Staff", "Project", "Hours", "Description"], rows: (rows || []).map((r) => [r.date, r.staff_name || "", r.project_name || r.project_id || "", r.hours, r.description || ""]) };
    const body = jbRptTable(
      [{ label: "Date" }, { label: "Staff" }, { label: "Project" }, { label: "Hours", num: true }, { label: "Description" }],
      (rows || []).map((r) => [r.date, r.staff_name || "", r.project_name || r.project_id || "", r.hours, r.description || ""]),
      { emptyTitle: "No time entries", emptyDetail: "Time entries will show here once recorded." }
    );
    document.getElementById("main").innerHTML = jbRptLayout(kind, "Detailed Time", "", jbRptControlsHtml("range"), body);
  }
  jbRptWireCommon(kind);
}

async function renderReportCashFlowManager(client) {
  jbRptEnsureDates();
  const to = __jbRptState.to;
  const [short, cash] = await Promise.all([
    api("short_term_cash_flow", { client, as_of: to }).catch(() => ({ money_in: {}, money_out: {} })),
    api("cash_summary", { client, from: to.slice(0, 8) + "01", to }).catch(() => ({ totals: {} })),
  ]);
  const currency = jbRptCurrency(client);
  const body = '<div class="ios-tiles" style="padding:12px 18px">' +
    [['Cash in (month)', cash.totals?.cash_in || 0], ['Cash out (month)', cash.totals?.cash_out || 0], ['Receivables overdue', (short.money_in || {}).overdue || 0], ['Payables overdue', (short.money_out || {}).overdue || 0]]
      .map(([l, v]) => '<div class="ios-tile"><div class="lbl">' + esc(l) + "</div><strong>" + jbRptMoney(currency, v) + "</strong></div>").join("") +
    "</div><p class=\"ios-note\" style=\"margin:0 18px 16px\">This is a simple cash board from JournalBot books. Use the full Cash Flow Statement report for detailed period cash flows.</p>";
  document.getElementById("main").innerHTML = jbRptLayout("cash_flow_manager", "Cash flow manager", "As at " + jbRptPrettyDate(to), jbRptControlsHtml("asof"), body);
  jbRptWireCommon("cash_flow_manager");
}
async function renderReportPack(client, id) {
  const packs = {
    management_report: [["pl", "Profit and Loss"], ["bs", "Balance Sheet"], ["tb", "Trial Balance"], ["executive_summary", "Executive Summary"], ["cash_summary", "Cash Summary"], ["ar", "Aged Receivables"]],
    reconciliation_reports: [["bank_rec_report", "Bank Reconciliation"], ["bank_summary", "Bank Summary"], ["uncoded_statement_lines", "Uncoded Statement Lines"], ["account_summary", "Account Summary"], ["tb", "Trial Balance"], ["ledger_exceptions", "General Ledger Exceptions"]],
  };
  const items = packs[id] || [];
  const body = '<div class="rpt-grid" style="padding:12px 18px">' + items.map(([rid, name]) =>
    '<button type="button" class="rpt-card" data-jump="' + rid + '"><strong>' + esc(name) + "</strong><span class=\"desc\">Open this report</span></button>"
  ).join("") + "</div>";
  const title = id === "management_report" ? "Management Report" : "Reconciliation Reports";
  document.getElementById("main").innerHTML = jbRptLayout(id, title, "Report pack — open each report below", jbRptControlsHtml("range"), body);
  jbRptWireCommon(id);
}
async function renderReportBudgets(client, kind) {
  jbRptEnsureDates();
  const period = (__jbRptState.to || jbRptToday()).slice(0, 7);
  const [bud, accounts, pl] = await Promise.all([
    api("list_budgets", { client, period }).catch(() => ({ budgets: [] })),
    api("list_accounts", { client }).catch(() => []),
    api("profit_and_loss", { client, from: period + "-01", to: __jbRptState.to }).catch(() => ({ income: [], expenses: [], cost_of_sales: [] })),
  ]);
  const budgets = bud.budgets || [];
  const byCode = new Map(budgets.map((b) => [String(b.account_code), b]));
  const actualMap = new Map();
  for (const r of [].concat(pl.income || [], pl.cost_of_sales || [], pl.expenses || [])) {
    actualMap.set(String(r.code), (actualMap.get(String(r.code)) || 0) + (Number(r.amount) || 0));
  }
  if (kind === "budget_manager") {
    const rows = (accounts || []).filter((a) => a.type === "income" || a.type === "expense").map((a) => {
      const b = byCode.get(String(a.code));
      return [a.code, a.name, a.type, b ? b.amount : "", period];
    });
    const body = jbRptTable(
      [{ label: "Code" }, { label: "Account" }, { label: "Type" }, { label: "Budget " + period, num: true }, { label: "Period" }],
      rows,
      { emptyTitle: "No income or expense accounts", emptyDetail: "Add accounts first." }
    ) + '<div style="padding:12px 18px;display:flex;flex-wrap:wrap;gap:8px;align-items:end">' +
      '<label class="ios-field"><span>Account code</span><input id="jbBudCode" list="jbBudCodes" /></label>' +
      '<datalist id="jbBudCodes">' + (accounts || []).filter((a) => a.type === "income" || a.type === "expense").map((a) => '<option value="' + esc(a.code) + '">' + esc(a.name) + "</option>").join("") + "</datalist>" +
      '<label class="ios-field"><span>Period (YYYY-MM)</span><input id="jbBudPeriod" value="' + esc(period) + '" /></label>' +
      '<label class="ios-field"><span>Amount</span><input id="jbBudAmt" type="number" step="0.01" /></label>' +
      '<button type="button" class="btn primary" id="jbBudSave">Save budget</button></div>' +
      '<p class="ios-note" style="margin:0 18px 16px">Budgets are saved with the company books. Enter a monthly amount (YYYY-MM), then open Budget Summary or Budget Variance.</p>';
    __jbRptLastExport = { filename: "budget-manager.csv", headers: ["Code", "Account", "Type", "Budget", "Period"], rows };
    document.getElementById("main").innerHTML = jbRptLayout(kind, "Budget Manager", "Period " + period, jbRptControlsHtml("asof", null, { columns: false, filter: false }), body);
    jbRptWireCommon(kind);
    document.getElementById("jbBudSave")?.addEventListener("click", async () => {
      const account_code = document.getElementById("jbBudCode")?.value?.trim();
      const per = document.getElementById("jbBudPeriod")?.value?.trim() || period;
      const amount = Number(document.getElementById("jbBudAmt")?.value);
      if (!account_code || !Number.isFinite(amount)) { showNotice("Enter an account code and amount.", false); return; }
      try {
        await apiWrite("upsert_budget", { client, account_code, period: per, amount });
        showNotice("Budget saved for " + account_code + " · " + per + ".", true);
        selectTab("budget_manager");
      } catch (e) { showNotice(e.message || String(e), false); }
    });
    return;
  }
  if (kind === "budget_summary") {
    const rows = budgets.map((b) => {
      const acct = (accounts || []).find((a) => String(a.code) === String(b.account_code));
      return [b.period, b.account_code, acct?.name || "", b.amount];
    });
    __jbRptLastExport = { filename: "budget-summary.csv", headers: ["Period", "Code", "Account", "Budget"], rows };
    const body = rows.length ? jbRptTable(
      [{ label: "Period" }, { label: "Code" }, { label: "Account" }, { label: "Budget", num: true }],
      rows, { emptyTitle: "No budgets", emptyDetail: "" }
    ) : jbRptEmptyHtml("No budgets yet", "Open Budget Manager to enter amounts by account and month. Budgets are saved with the company books.");
    document.getElementById("main").innerHTML = jbRptLayout(kind, "Budget Summary", "", jbRptControlsHtml("asof"), body);
    jbRptWireCommon(kind);
    return;
  }
  // variance
  const codes = new Set([...(budgets.map((b) => String(b.account_code))), ...actualMap.keys()]);
  const rows = [...codes].sort().map((code) => {
    const b = byCode.get(code);
    const acct = (accounts || []).find((a) => String(a.code) === String(code));
    const budget = b ? Number(b.amount) || 0 : 0;
    const actual = actualMap.get(code) || 0;
    return [code, acct?.name || "", budget, actual, actual - budget];
  }).filter((r) => Math.abs(r[2]) >= 0.005 || Math.abs(r[3]) >= 0.005);
  __jbRptLastExport = { filename: "budget-variance.csv", headers: ["Code", "Account", "Budget", "Actual", "Variance"], rows };
  const body = rows.length ? jbRptTable(
    [{ label: "Code" }, { label: "Account" }, { label: "Budget", num: true }, { label: "Actual", num: true }, { label: "Variance", num: true }],
    rows, { emptyTitle: "No budget or actuals", emptyDetail: "" }
  ) : jbRptEmptyHtml("Nothing to compare", "Enter budgets in Budget Manager, then update. Actuals come from the Profit and Loss for the month of the As at date.");
  document.getElementById("main").innerHTML = jbRptLayout(kind, "Budget Variance", "Month of " + period, jbRptControlsHtml("asof"), body);
  jbRptWireCommon(kind);
}

async function renderReportBlank(client) {
  const accounts = await api("list_accounts", { client }).catch(() => []);
  const selected = (__jbRptState.filter || "").split(",").map((x) => x.trim()).filter(Boolean);
  const picks = (accounts || []).filter((a) => selected.includes(String(a.code)));
  const body = '<div style="padding:12px 18px">' +
    '<p class="ios-note">Blank Report builds a simple account list you choose. Type account codes in Filter, separated by commas (for example 1000,4000,5100), then Update. Use Save as custom to keep the selection.</p>' +
    (picks.length ? jbRptTable(
      [{ label: "Code" }, { label: "Account" }, { label: "Type" }],
      picks.map((a) => [a.code, a.name, a.type]),
      { emptyTitle: "No accounts selected", emptyDetail: "" }
    ) : jbRptEmptyHtml("No accounts selected", "Enter codes in Filter, then click Update.")) + "</div>";
  __jbRptLastExport = { filename: "blank-report.csv", headers: ["Code", "Account", "Type"], rows: picks.map((a) => [a.code, a.name, a.type]) };
  document.getElementById("main").innerHTML = jbRptLayout("blank_report", "Blank Report", "Custom account list", jbRptControlsHtml("asof", null, { columnKind: "plain" }), body);
  jbRptWireCommon("blank_report");
}

async function renderReportBillableExpenses(client) {
  jbRptEnsureDates();
  const from = __jbRptState.from, to = __jbRptState.to;
  const rows = await api("list_expenses", { client }).catch(() => []);
  const open = (rows || []).filter((e) => {
    if (!e.contact_name) return false;
    if (e.status === "void" || e.status === "reimbursed") return false;
    if (from && e.date && e.date < from) return false;
    if (to && e.date && e.date > to) return false;
    return true;
  });
  __jbRptLastExport = { filename: "billable-expenses.csv", headers: ["Date", "Contact", "Description", "Amount", "Account", "Status"], rows: open.map((e) => [e.date, e.contact_name, e.description || "", e.amount, e.account_code || "", e.status || ""]) };
  const note = '<p class="ios-note" style="margin:12px 18px">JournalBot does not yet mark expenses as billable. This list shows expenses that name a customer and have not been reimbursed or voided, which may be amounts you still want to bill on.</p>';
  const body = note + jbRptTable(
    [{ label: "Date" }, { label: "Contact" }, { label: "Description" }, { label: "Amount", num: true, zero: true }, { label: "Account" }, { label: "Status" }],
    open.map((e) => [jbRptPrettyDate(e.date), e.contact_name, e.description || "", e.amount, e.account_code || "", jbRptStatusWords(e.status)]),
    { emptyTitle: "No open expenses with a contact", emptyDetail: "Add an expense with a contact name under Purchases, or leave this empty when there is nothing outstanding to bill." }
  );
  document.getElementById("main").innerHTML = jbRptLayout("billable_expenses", "Billable Expenses - Outstanding", jbRptPeriodLabel(from, to), jbRptControlsHtml("range"), body);
  jbRptWireCommon("billable_expenses");
}

async function renderReportProjectExtra(client, kind) {
  jbRptEnsureDates();
  const [projects, time] = await Promise.all([
    api("list_projects", { client }).catch(() => []),
    api("list_time_entries", { client }).catch(() => []),
  ]);
  if (kind === "project_details") {
    const name = (__jbRptState.filter || "").trim().toLowerCase();
    const p = (projects || []).find((x) => !name || String(x.name || "").toLowerCase().includes(name)) || (projects || [])[0];
    if (!p) {
      document.getElementById("main").innerHTML = jbRptLayout(kind, "Project Details", "", jbRptControlsHtml("asof"), jbRptEmptyHtml("No projects", "Open Projects to add a project first."));
      jbRptWireCommon(kind); return;
    }
    const entries = (time || []).filter((t) => Number(t.project_id) === Number(p.id) || String(t.project || "") === String(p.name));
    const hours = entries.reduce((s, t) => s + (Number(t.hours) || 0), 0);
    const billable = entries.filter((t) => t.billable).reduce((s, t) => s + (Number(t.hours) || 0), 0);
    const body = '<div class="ios-tiles" style="padding:12px 18px">' +
      [["Project", p.name], ["Status", p.status || ""], ["Deadline", p.deadline || "—"], ["Estimate hours", p.estimate_hours || 0], ["Hours logged", hours], ["Billable hours", billable]]
        .map(([l, v]) => '<div class="ios-tile"><div class="lbl">' + esc(l) + "</div><strong>" + esc(v) + "</strong></div>").join("") +
      "</div>" + jbRptTable(
        [{ label: "Date" }, { label: "Staff" }, { label: "Hours", num: true }, { label: "Billable" }, { label: "Description" }],
        entries.map((t) => [t.date, t.staff_name || "", t.hours, t.billable ? "Yes" : "No", t.description || ""]),
        { emptyTitle: "No time on this project", emptyDetail: "" }
      ) + '<p class="ios-note" style="margin:12px 18px">Invoice and cost figures are not linked to projects yet. Use Filter to match a project name when you have more than one.</p>';
    __jbRptLastExport = { filename: "project-details.csv", headers: ["Date", "Staff", "Hours", "Billable", "Description"], rows: entries.map((t) => [t.date, t.staff_name || "", t.hours, t.billable ? 1 : 0, t.description || ""]) };
    document.getElementById("main").innerHTML = jbRptLayout(kind, "Project Details", p.name, jbRptControlsHtml("asof"), body);
    jbRptWireCommon(kind); return;
  }
  // financials: hours by project — honest about missing $ costing
  const map = new Map();
  for (const p of projects || []) map.set(Number(p.id), { name: p.name, status: p.status || "", estimate: Number(p.estimate_hours) || 0, hours: 0, billable: 0 });
  for (const t of time || []) {
    const id = Number(t.project_id);
    if (!map.has(id)) map.set(id, { name: t.project || ("#" + id), status: "", estimate: 0, hours: 0, billable: 0 });
    const row = map.get(id);
    row.hours += Number(t.hours) || 0;
    if (t.billable) row.billable += Number(t.hours) || 0;
  }
  const rows = [...map.values()].map((r) => [r.name, r.status, r.estimate, r.hours, r.billable]);
  __jbRptLastExport = { filename: "project-financials.csv", headers: ["Project", "Status", "Estimate hours", "Hours", "Billable hours"], rows };
  const body = jbRptTable(
    [{ label: "Project" }, { label: "Status" }, { label: "Estimate hours", num: true }, { label: "Hours", num: true }, { label: "Billable hours", num: true }],
    rows,
    { emptyTitle: "No projects", emptyDetail: "Add projects and time entries first." }
  ) + '<p class="ios-note" style="margin:12px 18px">Money in and out by project is not available yet because invoices and bills are not linked to projects. This report shows time only.</p>';
  document.getElementById("main").innerHTML = jbRptLayout(kind, "Project Financials", "", jbRptControlsHtml("asof"), body);
  jbRptWireCommon(kind);
}

async function renderReportCashValidation(client) {
  jbRptEnsureDates();
  const to = __jbRptState.to;
  const banks = await api("list_bank_accounts", { client }).catch(() => []);
  const list = Array.isArray(banks) ? banks : (banks?.accounts || banks?.rows || []);
  const chunks = [];
  for (const b of list.slice(0, 8)) {
    const code = b.code || b.account || b.name;
    const rep = await api("bank_reconciliation", { client, bank_account: code, as_of: to }).catch(() => null);
    chunks.push({ code, name: b.name || code, rep });
  }
  if (!chunks.length) {
    document.getElementById("main").innerHTML = jbRptLayout("cash_validation", "Cash Validation Customer Report", "As at " + jbRptPrettyDate(to), jbRptControlsHtml("asof"), jbRptEmptyHtml("No bank accounts", "Add a bank account and statement lines to validate cash."));
    jbRptWireCommon("cash_validation"); return;
  }
  const num = (v) => (v === undefined || v === null || v === "" || !Number.isFinite(Number(v))) ? null : Number(v);
  const rows = chunks.map(({ code, name, rep }) => {
    rep = rep || {};
    const books = num(rep.balance_per_books ?? rep.books_balance ?? rep.ledger_balance);
    const statement = num(rep.balance_per_bank_statement ?? rep.balance_per_bank ?? rep.statement_balance);
    let diff = num(rep.difference_books_minus_statement ?? rep.difference);
    if (diff === null && books !== null && statement !== null) diff = Math.round((books - statement) * 100) / 100;
    const ub = rep.unmatched_book_items || rep.unmatched_books;
    const us = rep.unmatched_statement_items || rep.unmatched_statement;
    let unmatched = num(rep.unmatched_count);
    if (Array.isArray(ub) || Array.isArray(us)) unmatched = (Array.isArray(ub) ? ub.length : 0) + (Array.isArray(us) ? us.length : 0);
    return [code, name, books === null ? "" : books, statement === null ? "" : statement, diff === null ? "" : diff, unmatched === null ? "" : unmatched];
  });
  __jbRptLastExport = { filename: "cash-validation.csv", headers: ["Code", "Account", "Books", "Statement", "Difference", "Unmatched lines"], rows };
  const body = jbRptTable(
    [{ label: "Code" }, { label: "Bank account" }, { label: "Balance per books", num: true, zero: true }, { label: "Balance per statement", num: true, zero: true }, { label: "Difference", num: true, zero: true }, { label: "Unmatched items" }],
    rows,
    { emptyTitle: "No reconciliation data", emptyDetail: "Paste bank statement lines and open Bank Reconciliation first." }
  ) + '<p class="ios-note" style="margin:12px 18px">For each bank account, this compares the balance in the books with the balance on the bank statement, and counts the items not yet matched. Open Bank Reconciliation to match items.</p>';
  document.getElementById("main").innerHTML = jbRptLayout("cash_validation", "Cash Validation Customer Report", "As at " + jbRptPrettyDate(to), jbRptControlsHtml("asof"), body);
  jbRptWireCommon("cash_validation");
}

async function renderReportFx(client) {
  const rows = await api("list_currencies", { client }).catch(() => []);
  const base = jbRptCurrency(client);
  const list = (rows || []).map((r) => [r.code, r.rate, r.code === base ? "Base" : ""]);
  __jbRptLastExport = { filename: "fx-gains-losses.csv", headers: ["Currency", "Rate", "Note"], rows: list };
  const body = jbRptTable(
    [{ label: "Currency" }, { label: "Rate", num: true }, { label: "Role" }],
    list,
    { emptyTitle: "No currencies", emptyDetail: "Only the client base currency is in use." }
  ) + '<p class="ios-note" style="margin:12px 18px">Foreign currency revaluation and realised gains or losses are not calculated yet. JournalBot stores currency codes and rates only — so this report lists them honestly instead of inventing FX amounts.</p>';
  document.getElementById("main").innerHTML = jbRptLayout("fx_gains_losses", "Foreign Currency Gains and Losses", "Base " + base, jbRptControlsHtml("asof", null, { columns: false }), body);
  jbRptWireCommon("fx_gains_losses");
}

async function renderReportTaxRecon(client) {
  jbRptEnsureDates();
  const from = __jbRptState.from, to = __jbRptState.to;
  const [tax, rates, tb] = await Promise.all([
    api("sales_tax_report", { client, from, to }).catch(() => ({ rates: [], sales_tax: 0, purchase_tax: 0 })),
    api("list_tax_rates", { client }).catch(() => []),
    api("trial_balance", { client, as_of: to }).catch(() => ({ rows: [] })),
  ]);
  const taxPayable = (tb.rows || []).filter((r) => /tax/i.test(r.account || r.name || "") || String(r.code || "").startsWith("23"));
  const rateRows = (rates || tax.rates || []).map((r) => [r.name, r.rate == null || r.rate === "" ? 0 : Number(r.rate), r.kind || "", (r.active === 0 || r.active === false) ? "No" : "Yes"]);
  const body = '<h3 class="rpt-block" style="padding:0 18px">Tax rates</h3>' + jbRptTable(
    [{ label: "Name" }, { label: "Rate %", num: true, zero: true }, { label: "Kind" }, { label: "Active" }],
    rateRows,
    { emptyTitle: "No tax rates", emptyDetail: "Add tax rates under Tax." }
  ) + '<h3 class="rpt-block" style="padding:0 18px">Sales tax report figures</h3>' + jbRptTable(
    [{ label: "Item" }, { label: "Amount", num: true, zero: true }],
    [["Sales tax (on books)", Number(tax.sales_tax) || 0], ["Purchase tax (on books)", Number(tax.purchase_tax) || 0]],
    { emptyTitle: "", emptyDetail: "" }
  ) + '<h3 class="rpt-block" style="padding:0 18px">Tax balances on the trial balance</h3>' + jbRptTable(
    [{ label: "Code" }, { label: "Account" }, { label: "Debit", num: true, zero: true }, { label: "Credit", num: true, zero: true }],
    taxPayable.map((r) => [r.code, r.account || r.name, Number(r.debit) || 0, Number(r.credit) || 0]),
    { emptyTitle: "No tax balances", emptyDetail: "No trial balance accounts with tax in the name or code 23xx." }
  ) + '<p class="ios-note" style="margin:12px 18px">Filed tax return amounts are not stored in JournalBot, so this reconciliation shows the books side only. ' + esc(tax.note || "") + "</p>";
  __jbRptLastExport = { filename: "tax-reconciliation.csv", headers: ["Section", "Name", "Amount"], rows: rateRows.map((r) => ["rate", r[0], r[1]]) };
  document.getElementById("main").innerHTML = jbRptLayout("tax_reconciliation", "Tax Reconciliation", jbRptPeriodLabel(from, to), jbRptControlsHtml("range"), body);
  jbRptWireCommon("tax_reconciliation");
}

async function renderReportEmpty(client, id) {
  const meta = jbRptMeta(id) || [id, id, "", "empty", "Not available yet."];
  const body = jbRptEmptyHtml(meta[1], meta[4] || meta[2] || "This report is listed for completeness. JournalBot does not have the data for it yet.");
  document.getElementById("main").innerHTML = jbRptLayout(id, meta[1], "", jbRptControlsHtml("range", null, { columns: false, filter: false }), body);
  __jbRptLastExport = { filename: id + ".csv", headers: ["Note"], rows: [[meta[4] || "No data"]] };
  jbRptWireCommon(id);
}

const JB_REPORTING_TABS = new Set([
  "reports_home","reports_custom","reports_drafts","reports_published","reports_archived",
  "short_cash","business_snapshot","pl","bs","tb","tb_range","ar","ar_detail","ap","ap_detail",
  "ledger","ledger_summary","ledger_exceptions","journal_report","account_transactions",
  "cash_summary","bank_summary","bank_rec_report","executive_summary","sales_tax",
  "receivable_invoice_summary","receivable_invoice_detail","payable_invoice_summary","payable_invoice_detail",
  "customer_invoice_activity","supplier_bill_activity","customer_days_detail","customer_days_summary",
  "supplier_days_detail","supplier_days_summary","contact_transactions","income_expenses_contact",
  "expense_claim_detail","sales_by_item","account_summary","movements_in_equity","cash_flow_direct",
  "project_summary","project_time","project_details","project_financials",
  "cash_flow_manager","uncoded_statement_lines","duplicate_statement_lines",
  "analytics_accounts","business_health","analytics_cash","analytics_kpi","analytics_dashboards","analytics_profit",
  "budget_manager","budget_summary","budget_variance","tracking_summary","blank_report",
  "depreciation_schedule","disposal_schedule","fixed_asset_reconciliation","management_report",
  "billable_expenses","cash_validation","inventory_item_list","open_backorders","reconciliation_reports",
  "fx_gains_losses","tax_reconciliation","backorder_history","inventory_item_details","inventory_item_summary",
]);

function jbRptColKindFor(id) {
  if (id === "tb" || id === "tb_range") return "tb";
  if (["ar", "ar_detail", "ap", "ap_detail", "expense_claim_detail"].includes(id)) return "aged";
  if (["ledger", "ledger_summary", "journal_report", "account_transactions"].includes(id)) return "ledger";
  return "statement";
}

async function jbRptDispatch(client, id) {
  __jbRptColKind = jbRptColKindFor(id);
  switch (id) {
    case "reports_home":
    case "reports_custom":
    case "reports_drafts":
    case "reports_published":
    case "reports_archived":
      if (id !== "reports_home") __jbRptHomeTab = id.replace("reports_", "");
      else if (__jbRptHomeTab !== "home" && !["custom","drafts","published","archived"].includes(__jbRptHomeTab)) __jbRptHomeTab = "home";
      if (id === "reports_home" && !window.__jbRptKeepHomeTab) __jbRptHomeTab = "home";
      window.__jbRptKeepHomeTab = false;
      return renderReportsHomeJb();
    case "pl": return renderReportPl(client);
    case "bs": return renderReportBs(client);
    case "tb": return renderReportTb(client);
    case "tb_range": return renderReportTbRange(client);
    case "ar":
    case "ar_detail":
    case "ap":
    case "ap_detail": return renderReportAged(client, id);
    case "ledger": return renderReportLedger(client);
    case "ledger_summary": return renderReportLedgerSummary(client);
    case "ledger_exceptions": return renderReportLedgerExceptions(client);
    case "journal_report": return renderReportJournal(client);
    case "account_transactions": return renderReportAccountTransactions(client);
    case "cash_summary": return renderReportCashSummary(client);
    case "bank_summary": return renderReportBankSummary(client);
    case "bank_rec_report": return renderReportBankRec(client);
    case "uncoded_statement_lines": return renderReportUncoded(client);
    case "duplicate_statement_lines": return renderReportDuplicateStatement(client);
    case "executive_summary": return renderReportExecutive(client);
    case "business_snapshot": return renderReportSnapshot(client);
    case "short_cash": return renderReportShortCash(client);
    case "sales_tax": return renderReportSalesTax(client);
    case "receivable_invoice_summary":
    case "receivable_invoice_detail":
    case "payable_invoice_summary":
    case "payable_invoice_detail":
    case "customer_invoice_activity":
    case "supplier_bill_activity": return renderReportDocActivity(client, id);
    case "customer_days_detail":
    case "customer_days_summary":
    case "supplier_days_detail":
    case "supplier_days_summary": return renderReportDaysToPay(client, id);
    case "contact_transactions": return renderReportContactTx(client);
    case "income_expenses_contact": return renderReportIncomeExpensesContact(client);
    case "expense_claim_detail": return renderReportExpenseClaims(client);
    case "sales_by_item": return renderReportSalesByItem(client);
    case "account_summary": return renderReportAccountSummary(client);
    case "movements_in_equity": return renderReportMovementsEquity(client);
    case "cash_flow_direct": return renderReportCashFlowDirect(client);
    case "project_summary":
    case "project_time": return renderReportProjects(client, id);
    case "project_details":
    case "project_financials": return renderReportProjectExtra(client, id);
    case "budget_manager":
    case "budget_summary":
    case "budget_variance": return renderReportBudgets(client, id);
    case "blank_report": return renderReportBlank(client);
    case "billable_expenses": return renderReportBillableExpenses(client);
    case "cash_validation": return renderReportCashValidation(client);
    case "fx_gains_losses": return renderReportFx(client);
    case "tax_reconciliation": return renderReportTaxRecon(client);
    case "cash_flow_manager": return renderReportCashFlowManager(client);
    case "management_report":
    case "reconciliation_reports": return renderReportPack(client, id);
    case "analytics_accounts":
    case "business_health":
    case "analytics_cash":
    case "analytics_kpi":
    case "analytics_dashboards":
    case "analytics_profit": return renderReportVisual(client, id);
    case "tracking_summary": return renderReportTracking(client);
    case "inventory_item_list":
    case "inventory_item_summary":
    case "inventory_item_details": return renderReportInventory(client, id);
    case "depreciation_schedule":
    case "disposal_schedule":
    case "fixed_asset_reconciliation": return renderReportFixedAssets(client, id);
    default: {
      const meta = jbRptMeta(id);
      if (meta && meta[3] === "empty") return renderReportEmpty(client, id);
      if (meta && meta[3] === "visual") return renderReportVisual(client, id);
      if (meta && meta[3] === "pack") return renderReportPack(client, id);
      if (meta) return renderReportEmpty(client, id);
      return false;
    }
  }
}

const _booksHandleTabReporting = typeof booksHandleTab === "function" ? booksHandleTab : null;
booksHandleTab = async function booksHandleTab(client) {
  const pageTitleEl = document.getElementById("pageTitle");
  if (pageTitleEl) { pageTitleEl.hidden = true; pageTitleEl.textContent = ""; }
  const filters = document.querySelector(".page-filters");
  if (filters && JB_REPORTING_TABS.has(tab)) filters.style.display = "none";
  if (JB_REPORTING_TABS.has(tab)) {
    const handled = await jbRptDispatch(client, tab);
    if (handled !== false) return true;
  }
  if (_booksHandleTabReporting) return _booksHandleTabReporting(client);
  return false;
};

document.addEventListener("click", (ev) => {
  const homeTab = ev.target.closest("[data-rpt-home-tab]");
  if (homeTab) {
    ev.preventDefault();
    __jbRptHomeTab = homeTab.getAttribute("data-rpt-home-tab") || "home";
    window.__jbRptKeepHomeTab = true;
    if (tab === "reports_home") renderReportsHomeJb();
    else selectTab("reports_home");
    return;
  }
  const fav = ev.target.closest("[data-rpt-fav]");
  if (fav) {
    ev.preventDefault();
    ev.stopPropagation();
    const id = fav.getAttribute("data-rpt-fav");
    jbRptToggleFav(id);
    if (tab === "reports_home") renderReportsHomeJb();
    else fav.classList.toggle("on", jbRptIsFav(id));
    fav.textContent = jbRptIsFav(id) ? "★" : "☆";
    return;
  }
  if (!ev.target.closest("#rptExportMenu") && !ev.target.closest("[data-rpt-export-toggle]") &&
      !ev.target.closest("#rptColsMenu") && !ev.target.closest("[data-rpt-cols-toggle]") &&
      !ev.target.closest("#rptFilterMenu") && !ev.target.closest("[data-rpt-filter-toggle]")) {
    const m = document.getElementById("rptExportMenu");
    if (m) m.hidden = true;
    const c = document.getElementById("rptColsMenu");
    if (c) c.hidden = true;
    const f = document.getElementById("rptFilterMenu");
    if (f) f.hidden = true;
  }
}, true);

const _syncPageChromeRpt = typeof syncPageChrome === "function" ? syncPageChrome : null;
if (_syncPageChromeRpt) {
  syncPageChrome = function syncPageChrome() {
    _syncPageChromeRpt();
    if (JB_REPORTING_TABS.has(tab)) {
      const dp = document.getElementById("datePickers");
      if (dp) dp.style.display = "none";
    }
  };
}
