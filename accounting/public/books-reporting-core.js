// JournalBot Reporting — JournalBot report catalogue with iOS / iPad styling (theme accent)
// Formal accounting statement layout + comparison / columns / filter / print.
// Loads after sales/purchases. Wraps booksHandleTab and renderTopnav.
(function injectReportingIosCss() {
  if (document.getElementById("jb-reporting-ios-style")) return;
  const s = document.createElement("style");
  s.id = "jb-reporting-ios-style";
  s.textContent = [
    ".ios-reporting{max-width:1180px;margin:0 auto;padding:12px 20px 48px;font-family:-apple-system,BlinkMacSystemFont,\"SF Pro Text\",\"SF Pro Display\",\"Segoe UI\",system-ui,sans-serif}",
    ".ios-reporting .rpt-tabs{display:inline-flex;flex-wrap:nowrap;gap:4px;align-items:center;width:fit-content;max-width:100%;padding:4px;background:#f1f3f5;border-radius:12px;margin:0 0 14px;overflow-x:auto;scrollbar-width:none}",
    ".ios-reporting .rpt-tabs button{border:0;background:transparent;color:#6b7280;font:inherit;font-size:13.5px;font-weight:600;padding:8px 16px;border-radius:9px;cursor:pointer;white-space:nowrap}",
    ".ios-reporting .rpt-tabs button:hover{color:#1f2937}",
    ".ios-reporting .rpt-tabs button.on{background:#ffffff;color:#1f2937;box-shadow:0 1px 3px rgba(15,23,42,.08)}",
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
    ".ios-reporting .rpt-shell{display:grid;grid-template-columns:180px minmax(0,1fr);gap:14px;align-items:start}",
    ".ios-reporting .rpt-side{background:transparent;border:0;border-radius:0;box-shadow:none;padding:2px 0;position:sticky;top:12px}",
    ".ios-reporting .rpt-side .rpt-back-btn{display:inline-flex;align-items:center;gap:6px;width:100%;font-weight:600;color:var(--muted);margin-bottom:6px;padding:7px 8px}",
    ".ios-reporting .rpt-side .rpt-back-btn:hover{color:var(--ink)}",
    ".ios-reporting .rpt-side button{display:block;width:100%;text-align:left;border:0;background:transparent;border-radius:8px;padding:7px 9px;font:inherit;font-size:12.5px;cursor:pointer;color:inherit;line-height:1.3}",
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
let __jbRptShowDesc = true;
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
function jbRptGroupTabId(group) {
  return "reports_grp_" + String(group || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}
const JB_REPORT_GROUP_TABS = Object.fromEntries(JB_REPORT_GROUPS.map(([g]) => [jbRptGroupTabId(g), g]));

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
    ...JB_REPORT_GROUPS.map(([g]) => [jbRptGroupTabId(g), g]),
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
  return '<button type="button" data-tab="reports_home"' + (tab === "reports_home" ? ' class="on"' : "") + ">All reports</button>";
}

renderTopnav = function renderTopnav() {
  const nav = document.getElementById("topnav");
  if (!nav || typeof sections === "undefined") return;
  const mainIds = ["home", "sales", "purchases", "reporting", "accounting", "tax", "files", "audit_banking", "audit_prior_tax", "audit_personal", "audit_loans", "audit_statutory", "audit_report", "audit_bot_settings", "crm_overview", "crm_leads", "crm_deals", "crm_activities", "crm_companies", "contacts", "clients", "projects", "crm_settings", "chat"];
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
    const grpCls = section.directTab ? " is-direct" : " is-group";
    return '<div class="topnav-item' + (expandedSection === section.id ? ' open' : '') + '" data-section="' + section.id + '"><button type="button" class="topnav-btn' + grpCls + on + '" data-section-btn="' + section.id + '">' + esc(section.label || section.id) + "</button>" + dd + "</div>";
  }).join("");
  const paths = {
    home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1z"/>',
    sales:'<path d="M4 7h16l-1 13H5L4 7zM9 7V5a3 3 0 0 1 6 0v2"/>',
    purchases:'<path d="M3 4h2l2 11h10l3-8H6M8 20h.01M17 20h.01"/>',
    reporting:'<path d="M4 20V4M4 20h16M8 16l4-5 3 2 5-7"/>',
    accounting:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h5"/>',
    tax:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
    audit:'<path d="M12 3 4 6v5c0 5 3 8 8 10 5-2 8-5 8-10V6z"/><path d="m9 12 2 2 4-4"/>',
    audit_banking:'<path d="M3 10h18M5 10v8M9 10v8M15 10v8M19 10v8M2 18h20M12 3 2 8v2h20V8z"/>',
    audit_prior_tax:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
    audit_personal:'<circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/>',
    audit_loans:'<circle cx="12" cy="12" r="9"/><path d="M12 7v10M15 9c-1-2-6-2-6 1s6 1 6 4-5 3-6 1"/>',
    audit_statutory:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/>',
    audit_report:'<path d="M6 3h8l4 4v14H6zM14 3v5h4"/><path d="m9 14 2 2 4-4"/>',
    audit_bot_settings:'<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9 16h6"/>',
    files:'<path d="M3 6h7l2 2h9v11H3z"/>',
    crm_overview:'<rect x="3" y="3" width="7" height="8" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="15" width="7" height="6" rx="1.5"/>',
    crm_leads:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.8 3.1-6 7-6s7 2.2 7 6"/><path d="M18 4l1.2 2.4L22 7.5l-2 1.8.5 2.7L18 10.7 15.5 12l.5-2.7-2-1.8 2.8-1.1z"/>',
    crm_deals:'<rect x="3" y="4" width="5" height="16" rx="1.2"/><rect x="9.5" y="4" width="5" height="11" rx="1.2"/><rect x="16" y="4" width="5" height="14" rx="1.2"/>',
    crm_companies:'<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M2 21h20M16 10h4a1 1 0 0 1 1 1v10M8 7h2M8 11h2M8 15h2M12 7h2M12 11h2M12 15h2"/>',
    crm_activities:'<path d="M9 11l3 3L21 5"/><path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11"/>',
    crm_settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    contacts:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 5"/>',
    projects:'<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M8 6V4h8v2M3 11h18M10 11v2h4v-2"/>',
    clients:'<circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/>',
    chat:'<path d="M4 5h16v12H9l-5 3zM8 9h8M8 13h5"/>',
    file:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/>',
    folder:'<path d="M3 6h7l2 2h9v11H3z"/>',
    money:'<circle cx="12" cy="12" r="9"/><path d="M12 7v10M15 9c-1-2-6-2-6 1s6 1 6 4-5 3-6 1"/>',
    bank:'<path d="M3 10h18M5 10v8M9 10v8M15 10v8M19 10v8M2 18h20M12 3 2 8v2h20V8z"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    chart:'<path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6"/>',
    tag:'<path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.2"/>',
    doccheck:'<path d="M6 3h8l4 4v14H6zM14 3v5h4"/><path d="m9 14 2 2 4-4"/>',
    settings:'<circle cx="12" cy="12" r="3"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>'
  };
  const iconForTab = (id) =>
    /bank/.test(id) ? 'bank' :
    /audit_report|statpack|pbc|statutory/.test(id) ? 'doccheck' :
    /audit_personal|contact|customer|supplier|client|staff/.test(id) ? 'contacts' :
    /product|item|quote|purchase_order/.test(id) ? 'tag' :
    /file|document/.test(id) ? 'folder' :
    /loan|payment|money|bill|invoice|credit|tax|prior/.test(id) ? 'money' :
    /time|repeating/.test(id) ? 'clock' :
    /report|ledger|balance|profit|cash|journal|snapshot|overview|dashboard|trial/.test(id) ? 'chart' :
    /setting|rule/.test(id) ? 'settings' :
    /project/.test(id) ? 'projects' : 'file';
  const makeSvg = (cls, inner) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add(cls);
    svg.innerHTML = inner;
    return svg;
  };
  nav.querySelectorAll('[data-section-btn]').forEach((button) => {
    const id = button.dataset.sectionBtn || '';
    const label = button.textContent.trim();
    const iconSvg = makeSvg('nav-icon', paths[id] || paths.file);
    const text = document.createElement('span'); text.className = 'nav-label'; text.textContent = label;
    if (button.classList.contains('is-group')) {
      const chev = makeSvg('nav-chevron', '<path d="m6 9 6 6 6-6"/>');
      button.replaceChildren(chev, iconSvg, text);
    } else {
      button.replaceChildren(iconSvg, text);
    }
    button.title = label; button.setAttribute('aria-label', label);
  });
  nav.querySelectorAll('.topnav-dd [data-tab]').forEach((button) => {
    const id = button.dataset.tab || '';
    const label = button.textContent.trim();
    const iconSvg = makeSvg('nav-icon', paths[iconForTab(id)] || paths.file);
    const text = document.createElement('span'); text.className = 'nav-label'; text.textContent = label;
    button.replaceChildren(iconSvg, text);
    button.title = label;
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

async function renderReportsHomeJb(filterGroup) {
  const activeGroup = filterGroup || (typeof JB_REPORT_GROUP_TABS !== "undefined" && JB_REPORT_GROUP_TABS[tab]) || "";
  __jbRptHomeTab = __jbRptHomeTab || "home";
  const client = (typeof clientId === "function") ? clientId() : (($("client") && $("client").value) || "");
  if (__jbRptHomeTab !== "home") await jbRptLoadCustomsFromServer(client);
  __jbRptShowDesc = true;
  const chevSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
  const searchRow = '<div class="hs-toolbar"><span></span>' +
    '<div class="hs-toolbar-right"><label class="hs-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="rptFind" type="search" placeholder="Find a report" autocomplete="off" value="' + esc(__jbRptSearch) + '" /></label></div></div>';

  let body = "";
  if (__jbRptHomeTab === "home") {
    const q = (__jbRptSearch || "").trim().toLowerCase();
    const collapsed = jbRptCollapsed();
    const groupsToShow = activeGroup ? JB_REPORT_GROUPS.filter(([g]) => g === activeGroup) : JB_REPORT_GROUPS;

    for (const [group, items] of groupsToShow) {
      const cols = jbRptListColsHtml(items, q);
      if (!cols && q) continue;
      const isCol = !activeGroup && !!collapsed[group];
      const sid = "rpt-sec-" + group.replace(/[^a-zA-Z0-9]+/g, "-");
      body += '<div class="rpt-sec' + (isCol ? " collapsed" : "") + '" id="' + sid + '" data-rpt-sec="' + esc(group) + '">' +
        (activeGroup ? "" : '<button type="button" class="rpt-sec-h" data-rpt-collapse="' + esc(group) + '"><span class="chev">' + chevSvg + '</span><strong>' + esc(group) + "</strong></button>") +
        cols + "</div>";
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
    window.jbPdShell
      ? window.jbPdShell.render({
          parent: "Reporting",
          parentJump: "reports_home",
          title: activeGroup || "All reports",
          searchId: "rptFind",
          searchPlaceholder: "Find a report",
          searchValue: __jbRptSearch || "",
          bodyHtml: body,
        })
      : jbRptTitle(activeGroup || "All reports") + searchRow + body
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
  const backBtn = '<button type="button" class="rpt-back-btn" data-jump="reports_home">' +
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>' +
    '<span>Back to all reports</span></button>';
  const inner =
    '<div class="rpt-shell"><aside class="rpt-side">' + backBtn + related +
    '</aside><section class="rpt-main"><div class="rpt-head"><h1>' + esc(title) + '</h1><p class="rpt-sub">' + esc(subtitle || "") + "</p></div>" +
    controls + '<div class="rpt-body" id="rptBody">' + bodyHtml + "</div>" + jbRptFootHtml(id) + "</section></div>";
  return jbRptShell(
    window.jbPdShell
      ? window.jbPdShell.render({
          parent: "Reporting",
          parentJump: "reports_home",
          title,
          bodyHtml: inner,
        })
      : inner
  );
}
