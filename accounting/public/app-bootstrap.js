const $ = (id) => document.getElementById(id);
let tab = "dashboard";
let fileFolder = null;
let activeSection = "home";
let expandedSection = null;
let clientList = [];
const documentFilters = { invoices:{status:"", payment:""}, bills:{status:"", payment:"", search:""} };
const sections = [
  { id:"home", label:"Home", directTab:"dashboard", tabs:[] },
  { id:"sales", label:"Sales", tabs:[
    ["invoices","Invoices"],["repeating_invoices","Repeating invoices"],
    ["credit_notes_sales","Credit notes"],["statements","Statements"],["quotes","Quotes"],
    ["products","Products and services"],["customers","Customers"]
  ]},
  { id:"purchases", label:"Purchases", tabs:[
    ["bills","Bills"],["repeating_bills","Repeating bills"],
    ["credit_notes_purchase","Credit notes"],["purchase_orders","Purchase orders"],["expenses","Expenses"],["suppliers","Suppliers"]
  ]},
  { id:"reporting", label:"Reporting", tabs:[
    ["reports_home","All reports"],["pl","Profit and Loss"],["bs","Balance Sheet"],["tb","Trial Balance"],
    ["ledger","General Ledger"],["journal_report","Journal Report"],["ar","Aged Receivables"],["ap","Aged Payables"],
    ["cash_summary","Cash Summary"],["business_snapshot","Business snapshot"],["short_cash","Short-term cash flow"],
    ["executive_summary","Executive Summary"],["sales_tax","Sales Tax Report"]
  ]},
  { id:"accounting", label:"Accounting", tabs:[
    ["bank_accounts","Bank accounts"],["bank_rules","Bank rules"],["bank","Bank reconciliation"],
    ["coa","Chart of accounts"],["fixed_assets","Fixed assets"],
    ["journal","Manual journals"],["currencies","Currencies & FX"],
    ["conversion_balances","Opening balances"],["year_end_close","Year-end close"],
    ["audit_log","Audit log"]
  ]},
  { id:"tax", label:"Tax", tabs:[["tax_rates","Tax rates"],["tax_settings","Tax settings"],["sales_tax","Sales tax summary"],["sales_tax_audit","Sales tax audit"],["tax_returns","Tax returns"],["profits_tax","Profits tax provision"]] },
  { id:"files", label:"Files", tabs:[["files","All files"],["document_register","Doc register"]] },
  { id:"audit_banking", label:"Banking", directTab:"audit_banking", tabs:[] },
  { id:"audit_prior_tax", label:"Prior Audit & Tax", directTab:"audit_prior_tax", tabs:[] },
  { id:"audit_personal", label:"Personal Docs", directTab:"audit_personal", tabs:[] },
  { id:"audit_loans", label:"Loans", directTab:"audit_loans", tabs:[] },
  { id:"audit_statutory", label:"Statutory Docs", directTab:"audit_statutory", tabs:[] },
  { id:"audit_report", label:"Generate report", directTab:"audit_report", tabs:[] },
  { id:"audit_bot_settings", label:"Bot Settings", directTab:"audit_bot_settings", tabs:[] },
  { id:"crm_overview", label:"Overview", directTab:"crm_overview", tabs:[] },
  { id:"crm_leads", label:"Leads", directTab:"crm_leads", tabs:[["crm_leads","All leads"],["crm_lead_detail","Lead details"]] },
  { id:"crm_deals", label:"Deals", directTab:"crm_deals", tabs:[["crm_deals","All deals"],["crm_deal_detail","Deal details"]] },
  { id:"crm_activities", label:"Activities", directTab:"crm_activities", tabs:[] },
  { id:"crm_companies", label:"Companies", directTab:"crm_companies", tabs:[] },
  { id:"contacts", label:"Contacts", directTab:"contacts_all", tabs:[
    ["contacts_all","All contacts"],["customers","Customers"],["suppliers","Suppliers"],
    ["contacts_archived","Archived"],["contact_groups","Groups"]
  ]},
  { id:"clients", label:"Clients", directTab:"clients", tabs:[["clients","Client list"]] },
  { id:"projects", label:"Projects", directTab:"projects", tabs:[["projects","All projects"],["time_entries","Time entries"],["staff_time","Staff time overview"]] },
  { id:"crm_settings", label:"CRM Settings", directTab:"crm_settings", tabs:[] },
  { id:"chat", label:"Chat", directTab:"chat", tabs:[] },
];
const api = async (tool, params = {}) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== "" && v !== null));
  const r = await fetch("/books/api/" + tool + "?" + q);
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || r.statusText);
  return d;
};
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmt = (n) => n === undefined || n === null ? "" : Number(n).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const range = () => ({ from: $("from").value, to: $("to").value });
let openPanel = null;
let adminTab = 'General';
let siteSettings = { name:'JournalBot', logo:'', theme:'light' };
const appearanceThemes = {
  Midnight:['#101112','#18191b','#292b30','#1685ff',1], Atelier:['#f8f4ee','#f1e9df','#ffffff','#a65e29',0], Foundry:['#17130f','#211b14','#30271c','#d89537',1], Lagoon:['#e3f0ef','#d2e7e5','#ffffff','#087f7c',0], Graphite:['#1b2025','#252b31','#303740','#5888bb',1], Linen:['#edf1f5','#e2e8ee','#ffffff','#436b97',0], Dusk:['#1d1821','#28202d','#362a3d','#9a70a7',1], Daylight:['#f5f5f5','#ffffff','#ffffff','#1685ff',0], Meadow:['#f4f7f5','#e2ebe5','#ffffff','#168351',0], Pop:['#fff4e8','#f2e3cf','#ffffff','#9855ff',0], Halloween:['#1e1726','#2b2035','#382b43','#ff8700',1], Diwali:['#181329','#27213d','#342b4c','#f8a817',1], Aurora:['#101714','#15231b','#23362b','#29bd6a',1]
};
let appearance = (() => { try { return JSON.parse(localStorage.getItem('journalbot-appearance')) || {}; } catch { return {}; } })();
let showAppearanceThemes = true;
function applyAppearance() {
  const theme = appearanceThemes[appearance.theme];
  const mode = appearance.mode || (theme ? (theme[4] ? 'dark' : 'light') : siteSettings.theme);
  const dark = mode === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : mode === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  if (theme) {
    const root = document.documentElement; root.dataset.appearance = appearance.theme;
    root.style.setProperty('--appearance-bg', dark === Boolean(theme[4]) ? theme[0] : (dark ? '#171b22' : '#f5f5f5')); root.style.setProperty('--appearance-side', dark === Boolean(theme[4]) ? theme[1] : (dark ? '#171b22' : '#f5f5f5')); root.style.setProperty('--appearance-card', dark === Boolean(theme[4]) ? theme[2] : (dark ? '#252b35' : '#ffffff')); root.style.setProperty('--accent', theme[3]);
  } else { delete document.documentElement.dataset.appearance; document.documentElement.style.removeProperty('--accent'); }
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyAppearance);
function applySiteSettings() {
  applyAppearance();
  const brandText = document.querySelector('.brand-text'); if (brandText) brandText.textContent = siteSettings.name;
  const logo = document.querySelector('.logo');
  logo.textContent = '';
  if (siteSettings.logo) { const img = document.createElement('img'); img.src = siteSettings.logo; img.alt = ''; logo.append(img); }
  else logo.textContent = siteSettings.name.slice(0,2).toUpperCase();
  document.title = siteSettings.name + ' Books';
}
fetch('/auth/site-settings').then(r => r.ok ? r.json() : null).then(settings => { if (settings) { siteSettings = settings; applySiteSettings(); } }).catch(() => {});
let clientEditing = null;
let contactType = 'supplier', contactRows = [], contactEditing = null, contactRequest = 0;
async function loadAdminContacts() {
  const request = ++contactRequest, client = clientId(), type = contactType;
  if (!client) { contactRows = []; if (openPanel === 'admin' && adminTab === 'Data') renderPanel('admin'); return; }
  try {
    const rows = await api('list_contacts', { client, type });
    if (request !== contactRequest || client !== clientId() || type !== contactType) return;
    contactRows = rows;
    if (openPanel === 'admin' && adminTab === 'Data') renderPanel('admin');
  } catch (e) { showNotice(e.message, false); }
}
let returnToAdmin = false;

// ---------- Language (EN / 繁中), remembered in this browser ----------
const I18N = {
  en: {
    "menu.account": "Account", "menu.profile": "My Profile", "menu.settings": "Settings", "menu.notifications": "Notification", "menu.language": "Language", "menu.logout": "Log out",
    "account.openMenu": "Open profile menu", "rail.toggle": "Collapse or expand the menu", "common.close": "Close", "common.loading": "Loading…",
    "nav.files": "Files", "nav.chat": "Chat", "nav.dashboard": "Dashboard", "nav.clients": "Clients", "nav.sales": "Sales", "nav.purchases": "Purchases", "nav.banking": "Banking", "nav.accounting": "Accounting", "nav.reports": "Reports",
    "nav.clientList": "Client list", "nav.invoices": "Invoices", "nav.bills": "Bills", "nav.bank": "Bank reconciliation", "nav.journal": "Journal", "nav.ledger": "General ledger", "nav.coa": "Chart of accounts",
    "nav.pl": "Profit & loss", "nav.bs": "Balance sheet", "nav.tb": "Trial balance", "nav.ar": "Receivables ageing", "nav.ap": "Payables ageing",
    "top.client": "Client", "top.from": "From", "top.to": "To / as of", "top.account": "Account", "top.bank": "Bank account",
    "period.start": "start", "period.today": "today",
    "dash.morning": "Good morning", "dash.afternoon": "Good afternoon", "dash.evening": "Good evening",
    "dash.subtitle": "Here is where the books stand for {client}.",
    "dash.income": "Income", "dash.expenses": "Expenses", "dash.netProfit": "Net profit / (loss)", "dash.totalAssets": "Total assets",
    "dash.recordedInPeriod": "Recorded in this period", "dash.afterExpenses": "After recorded expenses", "dash.asOf": "As of {date}",
    "dash.recent": "Recent journal entries", "dash.viewJournal": "View journal", "dash.noEntries": "No journal entries in this period.",
    "dash.entryNo": "Entry #{no}", "dash.journalEntryNo": "Journal entry #{no}",
    "dash.openBalances": "Open balances", "dash.details": "Details", "dash.receivables": "Receivables", "dash.payables": "Payables", "dash.outstandingAsOf": "Outstanding as of {date}",
    "dash.bankBalance": "Bank balance", "dash.balancePerBooks": "Balance per books", "dash.noBank": "No bank account yet.", "dash.bankUnavailable": "Bank balance is not available right now.",
    "dash.unpaidTitle": "Unpaid invoices & bills", "dash.unpaidInvoices": "Unpaid invoices", "dash.unpaidBills": "Unpaid bills",
    "dash.countInvoices": "{n} invoice(s)", "dash.countBills": "{n} bill(s)", "dash.draftInvoices": "Plus {n} draft invoice(s), not issued yet", "dash.draftBills": "Plus {n} draft bill(s), not recorded yet",
    "dash.shortcuts": "Quick shortcuts",
    "status.posted": "posted", "status.draft": "draft", "status.void": "void", "status.issued": "issued", "status.paid": "paid", "status.partlypaid": "partly paid", "status.unpaid": "unpaid",
    "clients.kicker": "Your workspace", "clients.title": "Clients", "clients.subtitle": "Choose a client to view their books and reports.", "clients.books": "{currency} books", "clients.selected": "Selected", "clients.open": "Open",
    "col.client": "Client", "col.currency": "Currency",
    "clients.none": "No clients yet. Use New client to open a set of books.",
    "journal.title": "Journal", "journal.all": "All journal entries", "journal.ref": "Ref {ref}", "journal.balanced": "Balanced", "journal.notBalanced": "Not balanced", "journal.reverses": "reverses #{no}",
    "col.account": "Account", "col.description": "Description", "col.debit": "Debit", "col.credit": "Credit", "col.total": "Total", "col.date": "Date", "col.entry": "Entry", "col.memo": "Memo", "col.balance": "Balance",
    "col.code": "Code", "col.type": "Type", "col.amount": "Amount", "col.number": "Number", "col.customer": "Customer", "col.supplier": "Supplier", "col.dueDate": "Due date", "col.status": "Status", "col.payment": "Payment",
    "col.paid": "Paid", "col.stillOwed": "Still owed", "col.journalEntry": "Journal entry", "col.reference": "Reference", "col.moneyIn": "Money in", "col.moneyOut": "Money out", "col.line": "Line", "col.matchedTo": "Matched to", "col.statement": "Statement",
    "ledger.title": "General ledger", "ledger.closing": "Closing balance:", "ledger.none": "No posted lines for this account.",
    "tb.title": "Trial balance", "tb.asOf": "as of {date}", "tb.outOfBalance": "Out of balance",
    "pl.title": "Profit & loss", "pl.income": "Income", "pl.expenses": "Expenses", "pl.totalIncome": "Total income", "pl.totalExpenses": "Total expenses", "pl.net": "Net profit / (loss):",
    "bs.title": "Balance sheet", "bs.assets": "Assets", "bs.liabilities": "Liabilities", "bs.equity": "Equity", "bs.totalAssets": "Total assets", "bs.totalLiabilities": "Total liabilities", "bs.totalEquity": "Total equity",
    "bs.totalLE": "Total liabilities and equity:", "bs.equalsAssets": "= total assets", "bs.notEqualsAssets": "≠ total assets",
    "docs.invoicesTitle": "Sales invoices", "docs.billsTitle": "Supplier bills", "docs.countInvoices": "{n} invoice(s)", "docs.countBills": "{n} bill(s)",
    "docs.hintInvoices": "Create drafts here, then issue and record payments. Issued invoices are voided, not deleted.",
    "docs.hintBills": "Create drafts here, then issue and record payments. Issued bills are voided, not deleted.",
    "docs.noneInvoices": "No invoices in this period.", "docs.noneBills": "No bills in this period.", "docs.voidedBy": "(voided by #{no})",
    "docs.allStatuses": "Status: All", "docs.allPayments": "Payment: All", "docs.noMatches": "No invoices match these filters.",
    "age.arTitle": "Accounts receivable ageing", "age.apTitle": "Accounts payable ageing", "age.customerInvoice": "Customer / invoice", "age.supplierBill": "Supplier / bill",
    "age.notYetDue": "Not yet due", "age.d1": "1-30 days", "age.d2": "31-60 days", "age.d3": "61-90 days", "age.d4": "Over 90 days", "age.totalOwed": "Total owed", "age.total": "Total",
    "age.due": "due {date}", "age.overdue": "{n} days overdue", "age.none": "Nothing outstanding as of this date.",
    "age.agrees": "Agrees with {account} in the ledger ({amount})", "age.differs": "{account} in the ledger is {amount}; difference {diff}",
    "bank.title": "Bank reconciliation", "bank.books": "Balance per books", "bank.statement": "Balance per bank statement", "bank.difference": "Difference", "bank.result": "Result",
    "bank.reconciled": "Reconciled", "bank.notReconciled": "Not reconciled", "bank.matchedItems": "Matched items: {n}.",
    "bank.resultOk": "Reconciles: everything is matched.", "bank.resultNot": "Not fully reconciled: the difference is explained by the unmatched items listed below.",
    "bank.booksNotStatement": "In the books but not on the statement", "bank.statementNotBooks": "On the statement but not in the books", "bank.none": "None.",
    "bank.linesRecorded": "Statement lines recorded", "bank.noLines": "No bank statement lines recorded yet. Add them below, or paste rows from the bank statement.",
    "bank.entryNo": "Entry #{no}", "bank.lineNo": "Line {no}", "bank.auto": "auto", "bank.notMatched": "Not matched",
    "coa.title": "Chart of accounts", "coa.sub": "Accounts used in this client's books",
    "type.asset": "asset", "type.liability": "liability", "type.equity": "equity", "type.income": "income", "type.expense": "expense",
    "settings.title": "Settings", "settings.sub": "Settings for these books pages in this browser.",
    "settings.language": "Language", "settings.languageHelp": "Choose English or Traditional Chinese.",
    "settings.password": "Password", "settings.passwordHelp": "Change the password you use to sign in.", "settings.changePassword": "Change password",
    "notif.title": "Notifications", "notif.sub": "Things in these books that need your attention.", "notif.none": "Nothing needs attention right now.",
    "notif.loading": "Checking the books…", "notif.noClient": "Choose a client to see what needs attention.",
    "notif.receivables": "Unpaid invoices from customers: {amount}", "notif.receivablesDetail": "{n} invoice(s) outstanding as of {date}.",
    "notif.payables": "Unpaid bills from suppliers: {amount}", "notif.payablesDetail": "{n} bill(s) outstanding as of {date}.",
    "notif.arMismatch": "Receivables do not agree with the ledger", "notif.apMismatch": "Payables do not agree with the ledger",
    "notif.mismatchDetail": "Outstanding documents: {docs}. {account} in the ledger: {ledger}.",
    "notif.bankUnmatched": "{n} unmatched bank item(s): {account}", "notif.bankUnmatchedDetail": "Books: {books}. Statement lines recorded: {statement}. Difference: {diff}.",
    "act.add": "Add", "act.new": "New", "act.edit": "Edit", "act.save": "Save", "act.cancel": "Cancel", "act.delete": "Delete",
    "act.post": "Post", "act.discard": "Discard draft", "act.reverse": "Reverse", "act.issue": "Issue", "act.void": "Void",
    "act.pay": "Record payment", "act.rename": "Rename", "act.match": "Match", "act.unmatch": "Unmatch", "act.autoMatch": "Auto-match",
    "act.addLines": "Add statement lines", "act.addAccount": "Add account", "act.addContact": "Add contact",
    "act.newClient": "New client", "act.newInvoice": "New invoice", "act.newBill": "New bill", "act.newJournal": "New journal entry",
    "crud.clientName": "Client name", "crud.currency": "Currency", "crud.contactName": "Name", "crud.contactType": "Type",
    "crud.accountCode": "Code", "crud.accountName": "Account name", "crud.accountType": "Type",
    "crud.date": "Date", "crud.dueDate": "Due date", "crud.memo": "Memo", "crud.reference": "Reference",
    "crud.customer": "Customer", "crud.supplier": "Supplier", "crud.amount": "Amount", "crud.bankAccount": "Bank account",
    "crud.lines": "Lines", "crud.addLine": "Add line", "crud.description": "Description", "crud.debit": "Debit", "crud.credit": "Credit",
    "crud.incomeAccount": "Income account", "crud.expenseAccount": "Expense account", "crud.pasted": "Paste statement rows",
    "crud.moneyIn": "Money in", "crud.moneyOut": "Money out", "crud.journalEntry": "Journal entry #", "crud.statementLine": "Statement line #",
    "crud.confirmPost": "Post journal entry #{no}? Debits must equal credits. This will update the books.",
    "crud.confirmIssueInv": "Issue invoice {number}? This posts Accounts receivable and income.",
    "crud.confirmIssueBill": "Issue bill {number}? This posts the expense and Accounts payable.",
    "crud.confirmVoidInv": "Void invoice {number}? Issued invoices are voided, not deleted.",
    "crud.confirmVoidBill": "Void bill {number}? Issued bills are voided, not deleted.",
    "crud.confirmReverse": "Reverse journal entry #{no}? A reversing entry will be posted; the original stays.",
    "crud.confirmDiscard": "Discard draft journal entry #{no}? This cannot be undone.",
    "crud.confirmDeleteClient": "Delete client \"{name}\"? Only allowed when it has no journal entries, invoices, bills or bank lines.",
    "crud.deleteClientHelp": "Clients with records cannot be deleted.",
    "crud.saved": "Saved.", "crud.posted": "Posted.", "crud.issued": "Issued.", "crud.voided": "Voided.", "crud.deleted": "Deleted.",
    "crud.error": "Could not complete that action.", "crud.needClient": "Choose a client first.",
  },
  tc: {
    "menu.account": "帳戶", "menu.profile": "我的個人資料", "menu.settings": "設定", "menu.notifications": "通知", "menu.language": "語言", "menu.logout": "登出",
    "account.openMenu": "開啟帳戶選單", "rail.toggle": "收合或展開選單", "common.close": "關閉", "common.loading": "載入中…",
    "nav.files": "檔案", "nav.chat": "聊天", "nav.dashboard": "儀表板", "nav.clients": "客戶", "nav.sales": "銷售", "nav.purchases": "採購", "nav.banking": "銀行", "nav.accounting": "會計", "nav.reports": "報表",
    "nav.clientList": "客戶名單", "nav.invoices": "銷售發票", "nav.bills": "採購賬單", "nav.bank": "銀行對賬", "nav.journal": "日記賬", "nav.ledger": "總分類賬", "nav.coa": "會計科目表",
    "nav.pl": "損益表", "nav.bs": "資產負債表", "nav.tb": "試算表", "nav.ar": "應收賬齡分析", "nav.ap": "應付賬齡分析",
    "top.client": "客戶", "top.from": "由", "top.to": "至 / 截至", "top.account": "科目", "top.bank": "銀行賬戶",
    "period.start": "開始", "period.today": "今日",
    "dash.morning": "早晨", "dash.afternoon": "午安", "dash.evening": "晚安",
    "dash.subtitle": "以下是 {client} 的賬目概況。",
    "dash.income": "收入", "dash.expenses": "開支", "dash.netProfit": "淨溢利 /（虧損）", "dash.totalAssets": "資產總額",
    "dash.recordedInPeriod": "本期已入賬", "dash.afterExpenses": "扣除已入賬開支", "dash.asOf": "截至 {date}",
    "dash.recent": "最近日記賬分錄", "dash.viewJournal": "查看日記賬", "dash.noEntries": "本期沒有日記賬分錄。",
    "dash.entryNo": "分錄 #{no}", "dash.journalEntryNo": "日記賬分錄 #{no}",
    "dash.openBalances": "未結餘額", "dash.details": "詳情", "dash.receivables": "應收賬款", "dash.payables": "應付賬款", "dash.outstandingAsOf": "截至 {date} 的未清款項",
    "dash.bankBalance": "銀行結餘", "dash.balancePerBooks": "賬面結餘", "dash.noBank": "尚未設定銀行賬戶。", "dash.bankUnavailable": "暫時未能取得銀行結餘。",
    "dash.unpaidTitle": "未付發票及賬單", "dash.unpaidInvoices": "未付發票", "dash.unpaidBills": "未付賬單",
    "dash.countInvoices": "{n} 張發票", "dash.countBills": "{n} 張賬單", "dash.draftInvoices": "另有 {n} 張草稿發票，尚未發出", "dash.draftBills": "另有 {n} 張草稿賬單，尚未入賬",
    "dash.shortcuts": "捷徑",
    "status.posted": "已過賬", "status.draft": "草稿", "status.void": "已作廢", "status.issued": "已發出", "status.paid": "已付清", "status.partlypaid": "部分付款", "status.unpaid": "未付款",
    "clients.kicker": "你的工作區", "clients.title": "客戶", "clients.subtitle": "選擇客戶以查看其賬簿及報表。", "clients.books": "{currency} 賬簿", "clients.selected": "已選擇", "clients.open": "開啟",
    "col.client": "客戶", "col.currency": "貨幣",
    "clients.none": "尚未有客戶。請用「新客戶」開立賬簿。",
    "journal.title": "日記賬", "journal.all": "所有日記賬分錄", "journal.ref": "參考 {ref}", "journal.balanced": "平衡", "journal.notBalanced": "不平衡", "journal.reverses": "沖銷 #{no}",
    "col.account": "科目", "col.description": "說明", "col.debit": "借方", "col.credit": "貸方", "col.total": "合計", "col.date": "日期", "col.entry": "分錄", "col.memo": "摘要", "col.balance": "結餘",
    "col.code": "編號", "col.type": "類別", "col.amount": "金額", "col.number": "號碼", "col.customer": "客戶", "col.supplier": "供應商", "col.dueDate": "到期日", "col.status": "狀態", "col.payment": "付款",
    "col.paid": "已付", "col.stillOwed": "尚欠", "col.journalEntry": "日記賬分錄", "col.reference": "參考", "col.moneyIn": "存入", "col.moneyOut": "支出", "col.line": "項目", "col.matchedTo": "配對至", "col.statement": "月結單",
    "ledger.title": "總分類賬", "ledger.closing": "期末結餘：", "ledger.none": "此科目沒有已過賬的分錄。",
    "tb.title": "試算表", "tb.asOf": "截至 {date}", "tb.outOfBalance": "不平衡",
    "pl.title": "損益表", "pl.income": "收入", "pl.expenses": "開支", "pl.totalIncome": "收入總額", "pl.totalExpenses": "開支總額", "pl.net": "淨溢利 /（虧損）：",
    "bs.title": "資產負債表", "bs.assets": "資產", "bs.liabilities": "負債", "bs.equity": "權益", "bs.totalAssets": "資產總額", "bs.totalLiabilities": "負債總額", "bs.totalEquity": "權益總額",
    "bs.totalLE": "負債及權益總額：", "bs.equalsAssets": "= 資產總額", "bs.notEqualsAssets": "≠ 資產總額",
    "docs.invoicesTitle": "銷售發票", "docs.billsTitle": "採購賬單", "docs.countInvoices": "{n} 張發票", "docs.countBills": "{n} 張賬單",
    "docs.hintInvoices": "可在此建立草稿，然後發出並記錄付款。已發出的發票只可作廢，不會刪除。",
    "docs.hintBills": "可在此建立草稿，然後記錄並付款。已入賬的賬單只可作廢，不會刪除。",
    "docs.noneInvoices": "本期沒有發票。", "docs.noneBills": "本期沒有賬單。", "docs.voidedBy": "（已由 #{no} 作廢）",
    "docs.allStatuses": "狀態：全部", "docs.allPayments": "付款：全部", "docs.noMatches": "沒有符合篩選條件的發票。",
    "age.arTitle": "應收賬齡分析", "age.apTitle": "應付賬齡分析", "age.customerInvoice": "客戶 / 發票", "age.supplierBill": "供應商 / 賬單",
    "age.notYetDue": "未到期", "age.d1": "1-30 日", "age.d2": "31-60 日", "age.d3": "61-90 日", "age.d4": "90 日以上", "age.totalOwed": "尚欠總額", "age.total": "合計",
    "age.due": "到期 {date}", "age.overdue": "逾期 {n} 日", "age.none": "截至此日沒有未清款項。",
    "age.agrees": "與分類賬中的 {account} 相符（{amount}）", "age.differs": "分類賬中的 {account} 為 {amount}；差額 {diff}",
    "bank.title": "銀行對賬", "bank.books": "賬簿結餘", "bank.statement": "銀行月結單結餘", "bank.difference": "差額", "bank.result": "結果",
    "bank.reconciled": "已對賬", "bank.notReconciled": "未對賬", "bank.matchedItems": "已配對項目：{n}。",
    "bank.resultOk": "對賬相符：所有項目已配對。", "bank.resultNot": "未完全對賬：差額可由下列未配對項目解釋。",
    "bank.booksNotStatement": "已入賬但未見於月結單", "bank.statementNotBooks": "見於月結單但未入賬", "bank.none": "沒有。",
    "bank.linesRecorded": "已記錄的月結單項目", "bank.noLines": "尚未記錄銀行月結單項目。可在下方加入，或貼上銀行月結單列。",
    "bank.entryNo": "分錄 #{no}", "bank.lineNo": "項目 {no}", "bank.auto": "自動", "bank.notMatched": "未配對",
    "coa.title": "會計科目表", "coa.sub": "此客戶賬簿使用的科目",
    "type.asset": "資產", "type.liability": "負債", "type.equity": "權益", "type.income": "收入", "type.expense": "開支",
    "settings.title": "設定", "settings.sub": "此瀏覽器中賬簿頁面的設定。",
    "settings.language": "語言", "settings.languageHelp": "選擇英文或繁體中文。",
    "settings.password": "密碼", "settings.passwordHelp": "更改你登入時使用的密碼。", "settings.changePassword": "更改密碼",
    "notif.title": "通知", "notif.sub": "這些賬簿中需要你留意的事項。", "notif.none": "目前沒有需要留意的事項。",
    "notif.loading": "正在檢查賬簿…", "notif.noClient": "請選擇客戶以查看需要留意的事項。",
    "notif.receivables": "客戶未付發票：{amount}", "notif.receivablesDetail": "截至 {date}，共有 {n} 張發票未清。",
    "notif.payables": "未付供應商帳單：{amount}", "notif.payablesDetail": "截至 {date}，共有 {n} 張帳單未清。",
    "notif.arMismatch": "應收賬款與分類賬不符", "notif.apMismatch": "應付賬款與分類賬不符",
    "notif.mismatchDetail": "未清單據：{docs}。分類賬中的 {account}：{ledger}。",
    "notif.bankUnmatched": "{n} 項銀行項目未配對：{account}", "notif.bankUnmatchedDetail": "賬簿：{books}。已記錄的月結單項目：{statement}。差額：{diff}。",
    "act.add": "新增", "act.new": "新增", "act.edit": "編輯", "act.save": "儲存", "act.cancel": "取消", "act.delete": "刪除",
    "act.post": "過賬", "act.discard": "捨棄草稿", "act.reverse": "沖銷", "act.issue": "發出", "act.void": "作廢",
    "act.pay": "記錄付款", "act.rename": "重新命名", "act.match": "配對", "act.unmatch": "取消配對", "act.autoMatch": "自動配對",
    "act.addLines": "加入月結單項目", "act.addAccount": "新增科目", "act.addContact": "新增聯絡人",
    "act.newClient": "新客戶", "act.newInvoice": "新發票", "act.newBill": "新帳單", "act.newJournal": "新日記賬分錄",
    "crud.clientName": "客戶名稱", "crud.currency": "貨幣", "crud.contactName": "名稱", "crud.contactType": "類型",
    "crud.accountCode": "編號", "crud.accountName": "科目名稱", "crud.accountType": "類別",
    "crud.date": "日期", "crud.dueDate": "到期日", "crud.memo": "摘要", "crud.reference": "參考",
    "crud.customer": "客戶", "crud.supplier": "供應商", "crud.amount": "金額", "crud.bankAccount": "銀行帳戶",
    "crud.lines": "項目", "crud.addLine": "加一行", "crud.description": "說明", "crud.debit": "借方", "crud.credit": "貸方",
    "crud.incomeAccount": "收入科目", "crud.expenseAccount": "開支科目", "crud.pasted": "貼上月結單列",
    "crud.moneyIn": "存入", "crud.moneyOut": "支出", "crud.journalEntry": "日記賬分錄 #", "crud.statementLine": "月結單項目 #",
    "crud.confirmPost": "將日記賬分錄 #{no} 過賬？借貸必須相等。過賬後會更新賬簿。",
    "crud.confirmIssueInv": "發出發票 {number}？會過賬應收賬款及收入。",
    "crud.confirmIssueBill": "記錄帳單 {number}？會過賬開支及應付賬款。",
    "crud.confirmVoidInv": "作廢發票 {number}？已發出的發票會以沖銷分錄取消，不會刪除。",
    "crud.confirmVoidBill": "作廢帳單 {number}？已入賬的帳單會以沖銷分錄取消，不會刪除。",
    "crud.confirmReverse": "沖銷日記賬分錄 #{no}？會過賬一筆反向分錄；原分錄會保留。",
    "crud.confirmDiscard": "捨棄草稿日記賬分錄 #{no}？此操作無法復原。",
    "crud.confirmDeleteClient": "刪除客戶「{name}」？只限沒有日記賬、發票、帳單或銀行項目的客戶。",
    "crud.deleteClientHelp": "已有記錄的客戶不能刪除。",
    "crud.saved": "已儲存。", "crud.posted": "已過賬。", "crud.issued": "已發出。", "crud.voided": "已作廢。", "crud.deleted": "已刪除。",
    "crud.error": "未能完成此操作。", "crud.needClient": "請先選擇客戶。",
  },
};
let language = "tc";
try {
  const savedLang = localStorage.getItem("journalbot-books-language");
  if (savedLang === "en" || savedLang === "tc") language = savedLang;
  else if (document.cookie.includes("jb_lang=en")) language = "en";
} catch {}
try { document.cookie = "jb_lang=" + language + "; path=/; max-age=31536000; SameSite=Lax"; } catch {}
function t(key, vars) {
  let s = I18N[language][key] ?? I18N.en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split("{" + k + "}").join(String(v));
  return s;
}
const statusText = (s) => { const k = "status." + String(s || "").toLowerCase().replace(/\s+/g, ""); return I18N.en[k] ? t(k) : String(s ?? ""); };
const typeText = (s) => { const k = "type." + String(s || "").toLowerCase(); return I18N.en[k] ? t(k) : String(s ?? ""); };
const locale = () => (language === "tc" ? "zh-HK" : "en-HK");
function todayHK() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Hong_Kong", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
function hkHour() {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Hong_Kong", hour: "numeric", hourCycle: "h23" }).format(new Date()));
}
// Server labels such as "start", "today" or "today (all posted entries)".
function dateWord(v) {
  const s = String(v ?? "");
  if (s === "start") return t("period.start");
  if (s.startsWith("today")) return t("period.today") + s.slice(5);
  return s;
}
function periodText(from, to) {
  return language === "tc" ? dateWord(from) + " 至 " + dateWord(to) : dateWord(from) + " to " + dateWord(to);
}
function applyStaticLanguage() {
  document.documentElement.lang = language === "tc" ? "zh-Hant" : "en";
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-menu-label]").forEach((el) => { el.textContent = t("menu." + el.dataset.menuLabel); });
  document.querySelectorAll("[data-i18n-attr]").forEach((el) => {
    el.dataset.i18nAttr.split(";").forEach((pair) => { const [attr, key] = pair.split(":"); if (attr && key) el.setAttribute(attr, t(key)); });
  });
  document.querySelectorAll("[data-language]").forEach((el) => el.classList.toggle("active", el.dataset.language === language));
  // Native date fields follow the element's lang: en-CA shows YYYY-MM-DD, zh-HK shows YYYY/MM/DD.
  ["from", "to"].forEach((id) => $(id).setAttribute("lang", language === "tc" ? "zh-HK" : "en-CA"));
}
function setLanguage(next) {
  language = next === "en" ? "en" : "tc";
  try { localStorage.setItem("journalbot-books-language", language); } catch {}
  try { document.cookie = "jb_lang=" + language + "; path=/; max-age=31536000; SameSite=Lax"; } catch {}
  applyStaticLanguage();
  syncRailModuleTitle($('topbar').dataset.category || 'account');
  renderRailSubnav();
  if (openPanel) renderPanel(openPanel);
  render();
  if (typeof jbTranslateDom === "function" && language === "tc") setTimeout(() => jbTranslateDom(document.body), 20);
}

// ---------- Period dates: fill blank From / To with the real period ----------
const earliestByClient = new Map();
async function ensurePeriodDates(client) {
  const fromEl = $("from"), toEl = $("to");
  if (!toEl.value) toEl.value = todayHK();
  if (fromEl.value || !client) return;
  if (!earliestByClient.has(client)) {
    const results = await Promise.allSettled([
      api("list_journal_entries", { client, limit: 5000 }),
      api("list_invoices", { client }),
      api("list_bills", { client }),
    ]);
    const dates = [];
    for (const res of results) {
      if (res.status !== "fulfilled" || !Array.isArray(res.value)) continue;
      for (const row of res.value) if (row && /^\d{4}-\d{2}-\d{2}/.test(String(row.date || ""))) dates.push(String(row.date).slice(0, 10));
    }
    dates.sort();
    earliestByClient.set(client, dates[0] || todayHK().slice(0, 4) + "-01-01");
  }
  if (!fromEl.value) fromEl.value = earliestByClient.get(client);
}
function renderRailSubnav() {
  document.querySelectorAll(".rail-subnav").forEach((nav) => nav.remove());
  document.querySelectorAll("#tabs [data-section]").forEach((button) => button.classList.toggle("on", button.dataset.section === activeSection));
  if (!expandedSection) return;
  const parent = document.querySelector(`#tabs [data-section="${expandedSection}"]`);
  const expanded = sections.find((item) => item.id === expandedSection);
  if (!parent || !expanded || expanded.directTab || !expanded.tabs.length) return;
  const nav = document.createElement("div");
  nav.className = "rail-subnav";
  nav.setAttribute("aria-label", expandedSection + " pages");
  nav.replaceChildren(...expanded.tabs.map(([id, label]) => {
    const button = document.createElement("button");
    button.type = "button"; button.dataset.tab = id; button.textContent = t(label);
    button.classList.toggle("on", id === tab);
    return button;
  }));
  parent.insertAdjacentElement("afterend", nav);
  requestAnimationFrame(() => nav.classList.add("open"));
}
function syncRailNav() {
  document.querySelectorAll("#tabs [data-section]").forEach((button) => button.classList.toggle("on", button.dataset.section === activeSection));
  document.querySelectorAll(".rail-subnav [data-tab]").forEach((button) => button.classList.toggle("on", button.dataset.tab === tab));
}
function sectionOwnsTab(section, id) {
  if (!section) return false;
  if (section.directTab === id || section.tabs.some(([tid]) => tid === id)) return true;
  if (section.id === 'accounting' && ['settings_hub','financial_settings','org_details','invoice_settings','currencies','tracking','conversion_balances','year_end_close','audit_log'].includes(id)) return true;
  // Contact detail is not a menu item; it belongs to whichever section opened the contact.
  return id === "contact_detail" && ["contacts", "sales", "purchases"].includes(section.id);
}
function syncRailModuleTitle(category) {
  const title = $("railModuleTitle");
  if (!title) return;
  const labels = language === "tc"
    ? { account: "會計", audit: "審計", crm: "CRM", chat: "聊天" }
    : { account: "Accounting", audit: "Audit", crm: "CRM", chat: "Chat" };
  title.textContent = labels[category] || labels.account;
}
function selectTab(nextTab, preferredSection) {
  if (nextTab === 'chat' || tab === 'chat') {
    document.body.classList.add('chat-category-switch');
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('chat-category-switch')));
  }
  // Several sections share tab ids (customers, suppliers, files). Prefer the section the
  // user clicked in, then the section already open, then the first section that lists the tab.
  let section = null;
  if (preferredSection) {
    const cand = sections.find((item) => item.id === preferredSection);
    if (sectionOwnsTab(cand, nextTab)) section = cand;
  }
  if (!section) {
    const current = sections.find((item) => item.id === activeSection);
    if (sectionOwnsTab(current, nextTab)) section = current;
  }
  if (!section && nextTab === "contact_detail") section = sections.find((item) => item.id === "contacts");
  if (!section && nextTab === "crm_lead_detail") section = sections.find((item) => item.id === "crm_leads");
  if (!section && nextTab === "crm_deal_detail") section = sections.find((item) => item.id === "crm_deals");
  if (!section) section = sections.find((item) => sectionOwnsTab(item, nextTab));
  if (!section) section = sections.find((item) => item.directTab === nextTab || item.tabs.some(([id]) => id === nextTab));
  if (!section) return;
  const sectionChanged = activeSection !== section.id;
  activeSection = section.id;
  const category = section.id === 'chat' ? 'chat' : ['audit_banking','audit_prior_tax','audit_personal','audit_loans','audit_statutory','audit_report','audit_bot_settings'].includes(section.id) ? 'audit' : ['crm_overview','crm_leads','crm_deals','crm_companies','contacts','crm_activities','crm_settings','projects','clients'].includes(section.id) ? 'crm' : 'account';
  $('topbar').dataset.category = category;
  syncRailModuleTitle(category);
  document.querySelectorAll('[data-app-category]').forEach((button) => button.classList.toggle('on', button.dataset.appCategory === category));
  tab = nextTab;
  syncBreadcrumb();
  if (section.directTab) expandedSection = null;
  else if (sectionChanged || expandedSection !== section.id) expandedSection = section.id;
  if (sectionChanged || section.directTab || !document.querySelector(`.rail-subnav[aria-label="${section.id} pages"]`)) renderRailSubnav();
  else syncRailNav();
  render();
}

function table(cols, rows, totals = []) {
  const head = cols.map((c) => `<th class="${c.num ? "num" : ""}">${esc(c.label)}</th>`).join("");
  const body = rows.map((r) => `<tr>${cols.map((c) => `<td class="${c.num ? "num" : ""}">${c.html ? c.html(r) : esc(c.get(r))}</td>`).join("")}</tr>`).join("");
  const foot = totals.map((t) => `<tr class="total">${cols.map((c, i) => `<td class="${c.num ? "num" : ""}">${i === 0 ? esc(t.label) : c.total ? fmt(t[c.total]) : ""}</td>`).join("")}</tr>`).join("");
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}${foot}</tbody></table>`;
}
const card = (title, sub, inner) => `<section class="card"><h2>${esc(title)}</h2><p class="sub">${esc(sub)}</p>${inner}</section>`;

async function loadClients() {

  const clients = await api("list_clients");

  clientList = clients;

  const sel = $("client");

  const prev = sel.value || recalledClient();

  sel.innerHTML = clients.map((c) => `<option value="${c.id}">${esc(c.name)} (${esc(c.currency)})</option>`).join("");

  if (prev && clients.some((c) => String(c.id) === String(prev))) sel.value = prev;
  sel.title = sel.selectedOptions[0]?.textContent || 'Client';

  if (sel.value) rememberClient(sel.value);

  if (!clients.length) { await ensurePeriodDates(""); $("main").innerHTML = `<p class="empty">${esc(t("clients.none"))}</p>` + actionsBar([{act:"new-client", label:t("act.newClient"), cls:"primary"}]); return false; }

  return true;

}

// ---------- Shared book checks: bank balances and items needing attention ----------
async function loadBankBalances(client, asOf) {
  const banks = await api("list_bank_accounts", { client });
  return Promise.all(banks.map(async (b) => {
    try { return { ...b, recon: await api("bank_reconciliation", { client, bank_account: b.code, as_of: asOf }) }; }
    catch { return { ...b, recon: null }; }
  }));
}
const countAgeingDocs = (groups) => (groups || []).reduce((n, g) => n + ((g.documents || []).length), 0);
function attentionItems({ ar, ap, banks }) {
  const items = [];
  const money = (cur, n) => `${cur} ${fmt(n)}`;
  if (Number(ar.totals.total) > 0) items.push({ jump: "ar", title: t("notif.receivables", { amount: money(ar.currency, ar.totals.total) }), detail: t("notif.receivablesDetail", { n: countAgeingDocs(ar.customers), date: dateWord(ar.as_of) }) });
  if (ar.agrees_with_ledger === false) items.push({ jump: "ar", title: t("notif.arMismatch"), detail: t("notif.mismatchDetail", { docs: money(ar.currency, ar.totals.total), account: ar.control_account, ledger: money(ar.currency, ar.control_account_balance_in_ledger) }) });
  if (Number(ap.totals.total) > 0) items.push({ jump: "ap", title: t("notif.payables", { amount: money(ap.currency, ap.totals.total) }), detail: t("notif.payablesDetail", { n: countAgeingDocs(ap.suppliers), date: dateWord(ap.as_of) }) });
  if (ap.agrees_with_ledger === false) items.push({ jump: "ap", title: t("notif.apMismatch"), detail: t("notif.mismatchDetail", { docs: money(ap.currency, ap.totals.total), account: ap.control_account, ledger: money(ap.currency, ap.control_account_balance_in_ledger) }) });
  for (const b of banks || []) {
    const r = b.recon; if (!r) continue;
    const n = (r.unmatched_book_items || []).length + (r.unmatched_statement_items || []).length;
    if (n > 0) items.push({ jump: "bank", bank: b.code, title: t("notif.bankUnmatched", { n, account: r.bank_account }), detail: t("notif.bankUnmatchedDetail", { books: money(r.currency, r.balance_per_books), statement: money(r.currency, r.balance_per_bank_statement), diff: money(r.currency, r.difference_books_minus_statement) }) });
  }
  return items;
}

const CHECK_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const PENCIL_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>`;
const CROSS_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>`;
function statusDot(status) {
  const st = String(status || "").toLowerCase();
  const icon = st === "posted" ? CHECK_ICON : st === "void" ? CROSS_ICON : PENCIL_ICON;
  return `<div class="activity-dot ${esc(st)}" aria-hidden="true">${icon}</div>`;
}
const SHORTCUT_ICONS = {
  invoices: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6"/><path d="M9 12h6"/></svg>`,
  bills: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6.5 12h.01"/><path d="M17.5 12h.01"/></svg>`,
  journal: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/><path d="M9 8h6"/></svg>`,
  bank: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10l9-6 9 6"/><path d="M5 10v8"/><path d="M9.5 10v8"/><path d="M14.5 10v8"/><path d="M19 10v8"/><path d="M3 21h18"/></svg>`,
};

// ---------- Books page writes (reuse accounting tools via POST /books/api/<tool>) ----------
const apiWrite = async (tool, body = {}) => {
  const r = await fetch('/books/api/' + tool, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || r.statusText || t('crud.error'));
  return d;
};
const clientId = () => $('client').value;
const rememberClient = (id) => { try { if (id) localStorage.setItem('journalbot-books-client', String(id)); } catch {} };
const recalledClient = () => { try { return localStorage.getItem('journalbot-books-client') || ''; } catch { return ''; } };
function syncPageChrome() {
  syncBreadcrumb();
  const dates = new Set(['dashboard','journal','ledger','pl','invoices','bills','bank']);
  const asOfOnly = new Set(['tb','bs','ar','ap']);
  const showFrom = dates.has(tab);
  const showTo = dates.has(tab) || asOfOnly.has(tab);
  if ($('fromWrap')) $('fromWrap').hidden = !showFrom;
  if ($('toWrap')) $('toWrap').hidden = !showTo;
  if ($('datePickers')) $('datePickers').style.display = tab !== 'dashboard' && (showFrom || showTo || tab === 'ledger' || tab === 'bank') ? '' : 'none';
  // account/bank wraps still toggled in render()
  if (tab === 'clients') { if ($('datePickers')) $('datePickers').style.display = 'none'; }
}
function syncBreadcrumb() {
  const breadcrumb = $('pageBreadcrumb');
  if (!breadcrumb) return;
  const section = sections.find(item => item.id === activeSection);
  if (!section || section.id === 'chat') { breadcrumb.hidden = true; return; }
  const item = section.tabs.find(([id]) => id === tab);
  const label = item ? (item[1].includes('.') ? t(item[1]) : item[1]) : section.label;
  breadcrumb.hidden = false;
  const isAudit = ['audit_banking','audit_prior_tax','audit_personal','audit_loans','audit_statutory','audit_report','audit_bot_settings'].includes(section.id);
  const isCrm = ['crm_overview','crm_leads','crm_deals','crm_companies','contacts','crm_activities','crm_settings','projects','clients'].includes(section.id);
  const accountLink = isAudit ? '<button type="button" data-breadcrumb="audit_banking">Audit</button>' : isCrm ? '<button type="button" data-breadcrumb="crm_overview">CRM</button>' : '<button type="button" data-breadcrumb="home">Accounting</button>';
  const sectionLink = '<button type="button" data-breadcrumb="' + esc(section.id) + '">' + esc(section.label) + '</button>';
  breadcrumb.innerHTML = section.id === 'home' ? accountLink + ' / <span>Home</span>' : accountLink + ' / ' + (label !== section.label ? sectionLink + ' / <span>' + esc(label) + '</span>' : '<span>' + esc(section.label) + '</span>');
}
document.getElementById('pageBreadcrumb').addEventListener('click', (event) => {
  const button = event.target.closest('[data-breadcrumb]');
  if (!button) return;
  const section = sections.find(item => item.id === button.dataset.breadcrumb);
  if (section) selectTab(section.directTab || section.tabs[0]?.[0], section.id);
});
function syncDateRangeLabel() {
  const pretty = (value) => {
    if (!value) return '';
    const date = new Date(value + 'T00:00:00');
    return Number.isNaN(date.valueOf()) ? value : new Intl.DateTimeFormat('en-HK', { day:'numeric', month:'short', year:'numeric' }).format(date);
  };
  const from = pretty($('from').value), to = pretty($('to').value);
  $('dateRangeLabel').textContent = $('fromWrap').hidden ? (to ? `As of ${to}` : 'Select date') : (from && to ? `${from} – ${to}` : to || from || 'Select date range');
}
function showNotice(msg, ok) {
  const el = $('profileNotice'); if (!el) return;
  el.hidden = false; el.textContent = msg; el.style.background = ok === false ? '#7f1d1d' : '#20252c';
  clearTimeout(showNotice._t); showNotice._t = setTimeout(() => { el.hidden = true; }, 3200);
}
