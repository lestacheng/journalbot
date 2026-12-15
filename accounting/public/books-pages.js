// Modern pages and homepage for JournalBot Books
function moneyText(currency, n) { return esc(currency || '') + ' ' + fmt(n); }
function statusTiles(items) {
  return '<div class="status-tiles">' + items.map((it) =>
    '<button type="button" class="status-tile' + (it.overdue ? ' overdue' : '') + '" data-jump="' + (it.jump || '') + '">' +
    '<div class="n">' + esc(it.label) + ' (' + (it.count || 0) + ')</div><strong>' + moneyText(it.currency, it.total || 0) + '</strong></button>'
  ).join('') + '</div>';
}
function miniBars(values) {
  const max = Math.max(1, ...values.map((v) => Math.abs(v || 0)));
  return '<div class="mini-bars">' + values.map((v, i) =>
    '<i class="' + (i === values.length - 1 ? 'on' : '') + '" style="height:' + Math.max(4, Math.round(Math.abs(v || 0) / max * 72)) + 'px"></i>'
  ).join('') + '</div>';
}
function overdueOf(docs) {
  const today = new Date().toISOString().slice(0, 10);
  return docs.filter((d) => d.status === 'issued' && Number(d.outstanding) > 0 && d.due_date && d.due_date < today);
}
function awaitingPayment(docs) {
  return docs.filter((d) => d.status === 'issued' && Number(d.outstanding) > 0);
}
async function renderBusinessOverview(client) {
  const asOf = document.getElementById('to').value;
  const [pl, ar, ap, invoices, bills, banks, cash, expenses, widgets, guide] = await Promise.all([
    api('profit_and_loss', { client, ...range() }),
    api('receivables_ageing', { client, as_of: asOf }),
    api('payables_ageing', { client, as_of: asOf }),
    api('list_invoices', { client }).catch(() => []),
    api('list_bills', { client }).catch(() => []),
    loadBankBalances(client, asOf).catch(() => []),
    api('cash_summary', { client, ...range() }).catch(() => ({ series: [], totals: { cash_in: 0, cash_out: 0, difference: 0 } })),
    api('list_expenses', { client, status: 'to_review' }).catch(() => []),
    api('get_homepage_widgets', { client }).catch(() => []),
    api('setup_guide_status', { client }).catch(() => ({ completed: 0, total: 0, steps: [] })),
  ]);
  const currency = pl.currency;
  // Ageing provides historical outstanding amounts and unallocated credits as of the same date.
  const ageingDocs = (report, group) => (report[group] || []).flatMap((item) => item.documents || []);
  const invDocs = ageingDocs(ar, 'customers');
  const billDocs = ageingDocs(ap, 'suppliers');
  const outstandingDocs = (docs) => docs.filter((d) => d.type !== 'credit_note' && d.type !== 'overpayment' && d.type !== 'advance' && Number(d.outstanding) > 0);
  const overdueDocs = (docs) => docs.filter((d) => d.due_date && d.due_date < asOf);
  const credits = (docs) => docs.filter((d) => (d.type === 'credit_note' || d.type === 'overpayment' || d.type === 'advance')).reduce((sum, d) => sum - Number(d.outstanding || 0), 0);
  const invAwait = outstandingDocs(invDocs);
  const invOver = overdueDocs(invAwait);
  const billAwait = outstandingDocs(billDocs);
  const billOver = overdueDocs(billAwait);
  const invCredit = credits(invDocs);
  const billCredit = credits(billDocs);
  const creditNote = (amount) => amount > 0 ? '<p class="empty">Net balance deducts ' + moneyText(currency, amount) + ' in unallocated credits, overpayments or advances. Overdue amounts do not deduct them until allocated.</p>' : '';
  const paidRecent = invoices.filter((d) => d.status === 'issued' && Number(d.paid) > 0).slice(0, 8);
  const visible = new Set((widgets || []).filter((w) => w.visible).map((w) => w.widget_id));
  if (!widgets?.length) ['bank','invoices_owed','bills_to_pay','tasks','recent_payments','cash_in_out','profit_loss','expenses_review'].forEach((id) => visible.add(id));
  const setup = '';
  let bankHtml = '<p class="empty">No bank balances yet. Paste statement lines under Accounting → Bank reconciliation.</p><p class="page-actions"><button type="button" class="btn" data-jump="bank">Open bank reconciliation</button></p>';
  if (banks?.length) {
    bankHtml = banks.map((b) => '<div class="mini-row" style="display:flex;justify-content:space-between;gap:8px;margin:6px 0"><span>' + esc(b.code + ' ' + b.name) + '</span><strong>' + (b.recon ? moneyText(currency, b.recon.balance_per_books) : '—') + '</strong></div>').join('') +
      '<p class="page-actions" style="margin-top:12px"><button type="button" class="btn" data-jump="bank">Reconcile</button></p>';
  }
  const tasks = [];
  if (invOver.length) tasks.push('Chase ' + invOver.length + ' overdue invoice(s)');
  if (billAwait.length) tasks.push(billAwait.length + ' bill(s) awaiting payment');
  const draftJ = (await api('list_journal_entries', { client, status: 'draft', limit: 20 }).catch(() => [])).length;
  if (draftJ) tasks.push(draftJ + ' draft journal(s) to review');
  if (typeof window.jbRenderRichOverview === 'function') {
    window.jbRenderRichOverview({
      main: document.getElementById('main'),
      client, asOf, currency, pl, ar, ap, banks, cash,
      invAwait, invOver, billAwait, billOver, paidRecent, expenses, tasks, visible,
      onEditHomepage: () => openHomepageEditor(client, widgets),
    });
    return;
  }
  const widgetMap = {
    bank: '<article class="widget"><h3>Bank account</h3>' + bankHtml + '</article>',
    invoices_owed: '<article class="widget"><h3>Invoices owed to you</h3><p class="empty">As at ' + esc(asOf) + '</p><div class="widget-metrics"><div><strong>' + moneyText(currency, ar.totals.total) + '</strong><span>Net receivables · ' + invAwait.length + ' invoice(s)</span></div><div class="overdue"><strong>' + moneyText(currency, invOver.reduce((s,d)=>s+Number(d.outstanding||0),0)) + '</strong><span>Overdue invoices · ' + invOver.length + '</span></div></div>' + creditNote(invCredit) + miniBars(invAwait.slice(0,8).map(d=>Number(d.outstanding||0))) + '<p class="page-actions"><button type="button" class="btn" data-jump="invoices">Send invoices</button></p></article>',
    bills_to_pay: '<article class="widget"><h3>Bills to pay</h3><p class="empty">As at ' + esc(asOf) + '</p><div class="widget-metrics"><div><strong>' + moneyText(currency, ap.totals.total) + '</strong><span>Net payables · ' + billAwait.length + ' bill(s)</span></div><div class="overdue"><strong>' + moneyText(currency, billOver.reduce((s,d)=>s+Number(d.outstanding||0),0)) + '</strong><span>Overdue bills · ' + billOver.length + '</span></div></div>' + creditNote(billCredit) + miniBars(billAwait.slice(0,8).map(d=>Number(d.outstanding||0))) + '<p class="page-actions"><button type="button" class="btn" data-jump="bills">Add bills</button></p></article>',
    tasks: '<article class="widget"><h3>Tasks</h3>' + (tasks.length ? '<ul>' + tasks.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '<p class="empty">You are up to date.</p>') + '</article>',
    recent_payments: '<article class="widget"><h3>Recent invoice payments</h3>' + (paidRecent.length ? '<div class="mini-list">' + paidRecent.map((d) => '<div class="mini-row" style="display:flex;justify-content:space-between;gap:8px;margin:6px 0"><span>' + esc(d.number) + ' · ' + esc(d.customer || '') + '</span><strong>' + moneyText(currency, d.paid) + '</strong></div>').join('') + '</div>' : '<p class="empty">No payments recorded yet.</p>') + '</article>',
    cash_in_out: '<article class="widget"><h3>Cash in and out</h3><div class="widget-metrics"><div><strong>' + moneyText(currency, cash.totals?.cash_in || 0) + '</strong><span>Cash in</span></div><div><strong>' + moneyText(currency, cash.totals?.cash_out || 0) + '</strong><span>Cash out</span></div><div><strong>' + moneyText(currency, cash.totals?.difference || 0) + '</strong><span>Difference</span></div></div>' + miniBars((cash.series || []).map((m) => m.cash_in - m.cash_out)) + '</article>',
    profit_loss: '<article class="widget"><h3>Net profit or loss</h3><div class="widget-metrics"><div><strong>' + moneyText(currency, pl.total_income) + '</strong><span>Income</span></div><div><strong>' + moneyText(currency, pl.total_expenses) + '</strong><span>Expenses</span></div><div><strong>' + moneyText(currency, pl.net_profit) + '</strong><span>Net</span></div></div>' + miniBars([pl.total_income, pl.total_expenses, pl.net_profit]) + '</article>',
    expenses_review: '<article class="widget"><h3>Expenses to review</h3>' + (expenses.length ? '<div class="mini-list">' + expenses.slice(0,6).map((e) => '<div class="mini-row" style="display:flex;justify-content:space-between;gap:8px;margin:6px 0"><span>' + esc(e.description || e.date) + '</span><strong>' + moneyText(currency, e.amount) + '</strong></div>').join('') + '</div>' : '<p class="empty">No expenses to review.</p>') + '<p class="page-actions"><button type="button" class="btn" data-jump="expenses">Manage expenses</button></p></article>',
  };
  const order = (widgets?.length ? widgets : Object.keys(widgetMap).map((id) => ({ widget_id: id, visible: true }))).filter((w) => visible.has(w.widget_id));
  const grid = '<div class="widget-grid">' + order.map((w) => widgetMap[w.widget_id] || '').join('') + '</div>';
  document.getElementById('main').innerHTML = '<div class="books-home">' + setup +
    '<div class="bo-head"><h1>Business Overview</h1><button type="button" class="btn" id="editHomepageBtn">Edit homepage</button></div>' + grid + '</div>';
  document.getElementById('editHomepageBtn')?.addEventListener('click', () => openHomepageEditor(client, widgets));
}
async function openHomepageEditor(client, widgets) {
  const list = widgets?.length ? widgets : await api('get_homepage_widgets', { client });
  const chatMode = localStorage.getItem('jb_overview_chat_mode') === '1';
  const isTc = typeof language === 'undefined' || language !== 'en';
  openCrudDialog(isTc ? '自訂首頁小工具' : 'Show and hide widgets',
    '<form id="crudForm">' +
      '<label class="ov-chat-toggle-row">' +
        '<div><strong>' + esc(isTc ? '切換為對話主頁 (Convert to Chat)' : 'Convert to Chat') + '</strong>' +
        '<small>' + esc(isTc ? '隱藏概覽圖表，改為顯示 JournalBot 對話輸入主頁' : 'Hide overview widgets and show a JournalBot chat home screen') + '</small></div>' +
        '<span class="ov-switch"><input type="checkbox" id="jbConvertToChatToggle"' + (chatMode ? ' checked' : '') + '><span class="ov-switch-track"></span></span>' +
      '</label>' +
      '<div class="ov-widget-list" id="jbWidgetListWrap" style="' + (chatMode ? 'opacity:.45;pointer-events:none' : '') + '">' +
        list.map((w) => '<label class="ov-widget-row"><input type="checkbox" name="w" value="' + esc(w.widget_id) + '"' + (w.visible ? ' checked' : '') + '><span>' + esc(w.label || w.widget_id) + '</span></label>').join('') +
      '</div>' +
      '<div class="ios-actions" style="justify-content:flex-end"><button type="button" class="btn primary" data-crud-cancel="1">' + esc(isTc ? '完成' : 'Done') + '</button></div>' +
    '</form>');
  const form = document.getElementById('crudForm');
  const chatToggle = document.getElementById('jbConvertToChatToggle');
  const listWrap = document.getElementById('jbWidgetListWrap');
  chatToggle?.addEventListener('change', async () => {
    const on = Boolean(chatToggle.checked);
    localStorage.setItem('jb_overview_chat_mode', on ? '1' : '0');
    if (listWrap) {
      listWrap.style.opacity = on ? '.45' : '';
      listWrap.style.pointerEvents = on ? 'none' : '';
    }
    await renderBusinessOverview(client);
  });
  form.addEventListener('change', async (ev) => {
    if (ev.target === chatToggle) return;
    const checked = new Set([...form.querySelectorAll('input[name=w]:checked')].map((i) => i.value));
    const payload = list.map((w, i) => ({ widget_id: w.widget_id, visible: checked.has(w.widget_id), sort_order: (i + 1) * 10 }));
    try {
      await apiWrite('set_homepage_widgets', { client, widgets: payload });
      await renderBusinessOverview(client);
    } catch (e) { showNotice(e.message, false); }
  });
  form.onsubmit = (ev) => { ev.preventDefault(); closeCrudDialog(); };
}


async function renderSalesOverview(client) {
  const invoices = await api('list_invoices', { client }).catch(() => []);
  const quotes = await api('list_quotes', { client }).catch(() => []);
  const currency = clientList.find((c) => String(c.id) === String(client))?.currency || 'HKD';
  const draft = invoices.filter((d) => d.status === 'draft');
  const awaitPay = awaitingPayment(invoices);
  const overdue = overdueOf(invoices);
  const qDraft = quotes.filter((q) => q.status === 'draft');
  const qSent = quotes.filter((q) => q.status === 'sent');
  const qAcc = quotes.filter((q) => q.status === 'accepted');
  const qExp = quotes.filter((q) => q.status === 'expired');
  const sum = (rows, field='total') => rows.reduce((s, r) => s + Number(r[field] || r.outstanding || 0), 0);
  document.getElementById('main').innerHTML = '<div class="books-home"><h1 class="page-title" style="padding-left:0">Sales overview</h1>' +
    statusTiles([
      { label:'Draft', count:draft.length, total:sum(draft), currency, jump:'invoices' },
      { label:'Awaiting approval', count:0, total:0, currency, jump:'invoices' },
      { label:'Awaiting payment', count:awaitPay.length, total:sum(awaitPay,'outstanding'), currency, jump:'invoices' },
      { label:'Overdue', count:overdue.length, total:sum(overdue,'outstanding'), currency, jump:'invoices', overdue:true },
    ]) +
    '<div class="overview-layout"><div class="quick-links">' +
    '<button type="button" data-crud="new-invoice">Create invoice</button>' +
    '<button type="button" data-jump="repeating_invoices">Create repeating invoice</button>' +
    '<button type="button" data-jump="online_payments">Online payments</button>' +
    '<button type="button" data-jump="invoices">View all invoices</button></div>' +
    '<div class="widget-grid" style="grid-template-columns:1fr">' +
    '<article class="widget"><h3>Money coming in</h3><div class="widget-metrics"><div><strong>' + moneyText(currency, sum(awaitPay,'outstanding')) + '</strong><span>Outstanding</span></div></div><button type="button" class="btn" data-jump="invoices">View all invoices</button></article>' +
    '<article class="widget"><h3>Quotes</h3>' + statusTiles([
      { label:'Draft', count:qDraft.length, total:sum(qDraft), currency, jump:'quotes' },
      { label:'Sent', count:qSent.length, total:sum(qSent), currency, jump:'quotes' },
      { label:'Accepted', count:qAcc.length, total:sum(qAcc), currency, jump:'quotes' },
      { label:'Expired', count:qExp.length, total:sum(qExp), currency, jump:'quotes' },
    ]) + '</article></div></div></div>';
}
async function renderPurchasesOverview(client) {
  const bills = await api('list_bills', { client }).catch(() => []);
  const pos = await api('list_purchase_orders', { client }).catch(() => []);
  const currency = clientList.find((c) => String(c.id) === String(client))?.currency || 'HKD';
  const draft = bills.filter((d) => d.status === 'draft');
  const awaitPay = awaitingPayment(bills);
  const overdue = overdueOf(bills);
  const sum = (rows, field='total') => rows.reduce((s, r) => s + Number(r[field] || r.outstanding || 0), 0);
  document.getElementById('main').innerHTML = '<div class="books-home"><h1 class="page-title" style="padding-left:0">Purchases overview</h1>' +
    statusTiles([
      { label:'Draft', count:draft.length, total:sum(draft), currency, jump:'bills' },
      { label:'Awaiting approval', count:0, total:0, currency, jump:'bills' },
      { label:'Awaiting payment', count:awaitPay.length, total:sum(awaitPay,'outstanding'), currency, jump:'bills' },
      { label:'Overdue', count:overdue.length, total:sum(overdue,'outstanding'), currency, jump:'bills', overdue:true },
    ]) +
    '<div class="overview-layout"><div class="quick-links">' +
    '<button type="button" data-jump="bills">View all bills</button>' +
    '<button type="button" data-crud="new-bill">Create bill</button>' +
    '<button type="button" data-jump="repeating_bills">View repeating bills</button>' +
    '<button type="button" data-jump="purchase_orders">Purchase orders</button></div>' +
    '<div class="widget-grid" style="grid-template-columns:1fr">' +
    '<article class="widget"><h3>Money going out</h3><div class="widget-metrics"><div><strong>' + moneyText(currency, sum(awaitPay,'outstanding')) + '</strong><span>Outstanding bills</span></div></div><button type="button" class="btn" data-jump="bills">View all bills</button></article>' +
    '<article class="widget"><h3>Purchase orders</h3>' + statusTiles([
      { label:'Draft', count:pos.filter(p=>p.status==='draft').length, total:sum(pos.filter(p=>p.status==='draft')), currency, jump:'purchase_orders' },
      { label:'Awaiting approval', count:pos.filter(p=>p.status==='awaiting_approval').length, total:sum(pos.filter(p=>p.status==='awaiting_approval')), currency, jump:'purchase_orders' },
      { label:'Approved', count:pos.filter(p=>p.status==='approved').length, total:sum(pos.filter(p=>p.status==='approved')), currency, jump:'purchase_orders' },
      { label:'Billed', count:pos.filter(p=>p.status==='billed').length, total:sum(pos.filter(p=>p.status==='billed')), currency, jump:'purchase_orders' },
    ]) + '</article></div></div></div>';
}
function simpleTablePage(title, columns, rows, actionsHtml='') {
  const head = columns.map((c) => '<th>' + esc(c) + '</th>').join('');
  const body = rows.length ? rows.map((r) => '<tr>' + r.map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('') : '<tr><td colspan="' + columns.length + '"><p class="empty">There are no items to display.</p></td></tr>';
  return '<div class="books-home"><div class="bo-head"><h1>' + esc(title) + '</h1>' + actionsHtml + '</div><div class="card"><table><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div></div>';
}
async function renderQuotes(client) {
  const rows = await api('list_quotes', { client });
  document.getElementById('main').innerHTML = simpleTablePage('Quotes', ['Number','Contact','Date','Status','Total',''],
    rows.map((q) => [esc(q.number), esc(q.contact), esc(q.date), '<span class="pill">' + esc(q.status) + '</span>', moneyText(q.currency, q.total),
      '<div class="row-actions"><button type="button" class="btn small" data-quote-status="' + esc(q.number) + '" data-status="sent">Mark sent</button><button type="button" class="btn small" data-quote-status="' + esc(q.number) + '" data-status="accepted">Accept</button></div>']),
    '<button type="button" class="btn primary" data-crud="new-quote">New quote</button>');
}
async function renderPurchaseOrders(client) {
  const rows = await api('list_purchase_orders', { client });
  document.getElementById('main').innerHTML = simpleTablePage('Purchase orders', ['Number','Contact','Date','Status','Total',''],
    rows.map((q) => [esc(q.number), esc(q.contact), esc(q.date), '<span class="pill">' + esc(q.status) + '</span>', moneyText(q.currency, q.total),
      '<div class="row-actions"><button type="button" class="btn small" data-po-status="' + esc(q.number) + '" data-status="approved">Approve</button></div>']),
    '<button type="button" class="btn primary" data-crud="new-po">New purchase order</button>');
}
async function renderProducts(client) {
  const rows = await api('list_products', { client });
  document.getElementById('main').innerHTML = simpleTablePage('Products and services', ['Code','Name','Type','Sales price','Purchase price'],
    rows.map((p) => [esc(p.code), esc(p.name), esc(p.kind), fmt(p.sales_price), fmt(p.purchase_price)]),
    '<button type="button" class="btn primary" data-crud="new-product">Add item</button>');
}
async function renderCreditNotes(client, kind) {
  const rows = await api('list_credit_notes', { client, kind });
  document.getElementById('main').innerHTML = simpleTablePage((kind === 'sales' ? 'Sales' : 'Purchase') + ' credit notes', ['Number','Contact','Date','Status','Total',''],
    rows.map((q) => [esc(q.number), esc(q.contact), esc(q.date), '<span class="pill">' + esc(q.status) + '</span>', moneyText(q.currency, q.total),
      q.status === 'draft' ? '<button type="button" class="btn small primary" data-issue-cn="' + esc(q.number) + '" data-kind="' + kind + '">Issue</button>' : '']),
    '<button type="button" class="btn primary" data-crud="new-credit-note" data-kind="' + kind + '">New credit note</button>');
}
async function renderContactsPage(client, type) {
  let rows;
  if (type === 'archived') rows = await api('list_archived_contacts', { client });
  else {
    rows = await api('list_contacts', { client, ...(type && type !== 'all' ? { type } : {}) });
    const archived = new Set((await api('list_archived_contacts', { client }).catch(() => [])).map((r) => r.id));
    rows = rows.filter((r) => !archived.has(r.id));
  }
  const title = type === 'customer' ? 'Customers' : type === 'supplier' ? 'Suppliers' : type === 'archived' ? 'Archived contacts' : 'All contacts';
  document.getElementById('main').innerHTML = simpleTablePage(title, ['Name','Type',''],
    rows.map((r) => [esc(r.name), esc(r.type), type === 'archived'
      ? '<button type="button" class="btn small" data-archive-contact="' + r.id + '" data-archived="0">Restore</button>'
      : '<button type="button" class="btn small" data-archive-contact="' + r.id + '" data-archived="1">Archive</button>']),
    type === 'archived' ? '' : '<button type="button" class="btn primary" data-crud="add-contact" data-type="' + (type === 'supplier' ? 'supplier' : 'customer') + '">Add contact</button>');
}
async function renderReportsHome() {
  const groups = [
    ['Financial', [['pl','Profit and Loss','Income and expenses for a period'],['bs','Balance Sheet','Assets, liabilities and equity'],['tb','Trial Balance','Debits and credits as of a date'],['journal_report','Journal Report','Posted journal entries'],['ledger','General Ledger','Movements on one account']]],
    ['Receivables and payables', [['ar','Aged Receivables','What customers still owe'],['ap','Aged Payables','What you still owe suppliers']]],
    ['Cash and insights', [['cash_summary','Cash Summary','Cash in and out by month'],['business_snapshot','Business snapshot','High-level totals'],['short_cash','Short-term cash flow','Due this week and beyond'],['sales_tax','Sales tax report','Tax rates and sales tax']]],
  ];
  document.getElementById('main').innerHTML = '<div class="books-home"><h1>Reports</h1>' + groups.map(([title, items]) =>
    '<h2 style="margin:18px 0 10px;font-size:16px">' + title + '</h2><div class="reports-catalogue">' +
    items.map(([id, name, desc]) => '<button type="button" class="report-card" data-jump="' + id + '"><strong>' + esc(name) + '</strong><span>' + esc(desc) + '</span></button>').join('') +
    '</div>').join('') + '</div>';
}
async function renderSettingsHub() {
  document.getElementById('main').innerHTML = '<div class="settings-hub"><h1>Settings</h1>' +
    '<section class="settings-group"><h2>General</h2>' +
    '<button type="button" data-jump="org_details"><strong>Organisation details</strong><span>Name, address and contact information</span></button>' +
    '<a class="setting-row-link" href="/users"><strong>Users</strong><span>Invite and manage people</span></a>' +
    '<button type="button" data-books-panel="settings"><strong>Preferences</strong><span>Language and password</span></button></section>' +
    '<section class="settings-group"><h2>Sales</h2>' +
    '<button type="button" data-jump="invoice_settings"><strong>Invoice settings</strong><span>Number prefixes and defaults</span></button>' +
    '<button type="button" data-jump="online_payments"><strong>Online payments</strong><span>Payment options status</span></button></section>' +
    '<section class="settings-group"><h2>Accounting</h2>' +
    '<button type="button" data-jump="financial_settings"><strong>Financial settings</strong><span>Year end, lock date and base currency</span></button>' +
    '<button type="button" data-jump="currencies"><strong>Currencies</strong><span>Rates used in the books</span></button>' +
    '<button type="button" data-jump="tracking"><strong>Tracking categories</strong><span>Extra dimensions for reporting</span></button>' +
    '<button type="button" data-jump="conversion_balances"><strong>Conversion balances</strong><span>Opening balances when you start</span></button></section></div>';
}


async function renderGenericList(client, tab) {
  const main = document.getElementById("main");
  async function table(title, cols, rows, actions) {
    main.innerHTML = simpleTablePage(title, cols, rows, actions || "");
  }
  if (tab === "bank_accounts") {
    const rows = await api("list_bank_accounts", { client });
    return table("Bank accounts", ["Code","Name"], rows.map(r => [esc(r.code), esc(r.name)]),
      "<button type=\"button\" class=\"btn\" data-jump=\"bank\">Open reconciliation</button>");
  }
  if (tab === "bank_rules") {
    const rows = await api("list_bank_rules", { client });
    return table("Bank rules", ["Name","Match","Account"], rows.map(r => [esc(r.name), esc(r.match_value), esc(r.account_code)]),
      "<button type=\"button\" class=\"btn primary\" data-crud=\"new-bank-rule\">Add rule</button>");
  }
  if (tab === "fixed_assets") {
    const rows = await api("list_fixed_assets", { client });
    return table("Fixed assets", ["Name","Purchase date","Price"], rows.map(r => [esc(r.name), esc(r.purchase_date || ""), fmt(r.purchase_price)]),
      "<button type=\"button\" class=\"btn primary\" data-crud=\"new-asset\">Add asset</button>");
  }
  if (tab === "projects") {
    const rows = await api("list_projects", { client });
    return table("Projects", ["Name","Contact","Status","Hours"], rows.map(r => [esc(r.name), esc(r.contact || ""), esc(r.status), fmt(r.hours_logged || 0)]),
      "<button type=\"button\" class=\"btn primary\" data-crud=\"new-project\">Add project</button>");
  }
  if (tab === "time_entries") {
    const rows = await api("list_time_entries", { client });
    return table("Time entries", ["Date","Project","Staff","Hours"], rows.map(r => [esc(r.date), esc(r.project), esc(r.staff_name), fmt(r.hours)]),
      "<button type=\"button\" class=\"btn primary\" data-crud=\"new-time\">Add time</button>");
  }
  if (tab === "staff_time") {
    const data = await api("staff_time_overview", { client, ...range() });
    return table("Staff time overview", ["Staff","Hours","Billable"], (data.staff || []).map(r => [esc(r.staff_name || "(unspecified)"), fmt(r.hours), fmt(r.billable_hours)]));
  }
  if (tab === "expenses") {
    const rows = await api("list_expenses", { client });
    return table("Expenses", ["Date","Description","Amount","Status"], rows.map(r => [esc(r.date), esc(r.description), fmt(r.amount), esc(r.status)]),
      "<button type=\"button\" class=\"btn primary\" data-crud=\"new-expense\">Add expense</button>");
  }
  if (tab === "tax_rates") {
    const rows = await api("list_tax_rates", { client });
    return table("Tax rates", ["Name","Rate %","Kind"], rows.map(r => [esc(r.name), fmt(r.rate), esc(r.kind)]),
      "<button type=\"button\" class=\"btn primary\" data-crud=\"new-tax-rate\">Add tax rate</button>");
  }
  if (tab === "sales_tax") {
    const data = await api("sales_tax_report", { client, ...range() });
    main.innerHTML = "<div class=\"books-home\"><h1>Sales tax report</h1><p class=\"hint\">" + esc(data.note) + "</p></div>";
    return;
  }
  if (tab === "online_payments") {
    main.innerHTML = "<div class=\"books-home\"><h1>Online payments</h1><div class=\"widget\"><p>No payment provider is connected. Invoice payments are recorded manually against bank accounts.</p></div></div>";
    return;
  }
  if (tab === "statements") {
    const ar = await api("receivables_ageing", { client, as_of: document.getElementById("to").value });
    return table("Statements", ["Customer","Outstanding"], (ar.customers || []).map(cust => [esc(cust.name || cust.customer), moneyText(ar.currency, cust.total)]));
  }
  if (tab === "contact_groups") {
    const rows = await api("list_contact_groups", { client });
    return table("Contact groups", ["Name","Members"], rows.map(r => [esc(r.name), esc((r.members || []).map(m => m.name).join(", "))]),
      "<button type=\"button\" class=\"btn primary\" data-crud=\"new-group\">Add group</button>");
  }
  if (tab === "business_snapshot") {
    const data = await api("business_snapshot", { client, as_of: document.getElementById("to").value, from: document.getElementById("from").value });
    const cards = [["Income", data.income],["Expenses", data.expenses],["Net profit", data.net_profit],["Assets", data.total_assets],["Liabilities", data.total_liabilities],["Equity", data.equity]];
    main.innerHTML = "<div class=\"books-home\"><h1>Business snapshot</h1><div class=\"widget-grid\">" + cards.map(([l,v]) => "<article class=\"widget\"><h3>" + l + "</h3><strong style=\"font-size:24px\">" + moneyText(data.currency, v) + "</strong></article>").join("") + "</div></div>";
    return;
  }
  if (tab === "cash_summary") {
    const data = await api("cash_summary", { client, ...range() });
    return table("Cash summary", ["Month","Cash in","Cash out","Difference"], (data.series || []).map(m => [esc(m.month), moneyText(data.currency, m.cash_in), moneyText(data.currency, m.cash_out), moneyText(data.currency, m.difference)]));
  }
  if (tab === "short_cash") {
    const data = await api("short_term_cash_flow", { client, as_of: document.getElementById("to").value });
    const buckets = ["overdue","this_week","next_week","in_2_weeks","later"];
    main.innerHTML = "<div class=\"books-home\"><h1>Short-term cash flow</h1><div class=\"widget-grid\"><article class=\"widget\"><h3>Money in</h3>" +
      buckets.map(b => "<div style=\"display:flex;justify-content:space-between;margin:6px 0\"><span>" + b + "</span><strong>" + moneyText(data.currency, data.money_in[b] || 0) + "</strong></div>").join("") +
      "</article><article class=\"widget\"><h3>Money out</h3>" +
      buckets.map(b => "<div style=\"display:flex;justify-content:space-between;margin:6px 0\"><span>" + b + "</span><strong>" + moneyText(data.currency, data.money_out[b] || 0) + "</strong></div>").join("") +
      "</article></div></div>";
    return;
  }
  if (tab === "journal_report") {
    const data = await api("journal_report", { client, ...range() });
    return table("Journal report", ["Entry","Date","Memo","Debit"], (data.entries || []).map(e => ["#" + e.entry_no, esc(e.date), esc(e.memo || ""), moneyText(data.currency, e.total_debit)]));
  }
  if (tab === "repeating_invoices" || tab === "repeating_bills" || tab === "repeating_journals") {
    const kind = tab === "repeating_invoices" ? "invoice" : tab === "repeating_bills" ? "bill" : "journal";
    const rows = await api("list_repeating", { client, kind });
    return table("Repeating " + kind + "s", ["Name","Every","Next"], rows.map(r => [esc(r.name), esc(r.every_n + " " + r.unit), esc(r.next_date)]),
      "<button type=\"button\" class=\"btn primary\" data-crud=\"new-repeating\" data-kind=\"" + kind + "\">Add schedule</button>");
  }
  if (tab === "org_details") return renderOrgForm(client, "org");
  if (tab === "financial_settings") return renderOrgForm(client, "financial");
  if (tab === "invoice_settings") return renderOrgForm(client, "invoice");
  if (tab === "currencies") return renderCurrenciesPage(client);
  if (tab === "tracking") {
    const rows = await api("list_tracking_categories", { client });
    return table("Tracking categories", ["Name","Options"], rows.map(r => [esc(r.name), esc((r.options || []).map(o => o.name).join(", "))]),
      "<button type=\"button\" class=\"btn primary\" data-crud=\"new-tracking\">Add category</button>");
  }
  if (tab === "conversion_balances") return renderConversionBalancesPage(client);
  if (tab === "year_end_close") return renderYearEndClosePage(client);
  if (tab === "audit_log") return renderAuditLogPage(client);
  if (tab === "document_register") return renderDocumentRegisterPage(client);
  if (tab === "pbc_checklist") return renderPbcChecklistPage(client);
  if (tab === "payroll_ir56b") return typeof window.renderPayrollIr56bPage === "function" ? window.renderPayrollIr56bPage(client) : null;
  if (tab === "statutory_docs") return typeof window.renderStatutoryDocsPage === "function" ? window.renderStatutoryDocsPage(client) : null;
  if (tab === "hk_statpack") return renderHkStatPackPage(client);
  main.innerHTML = "<div class=\"books-home\"><p class=\"empty\">This page is not available yet.</p></div>";
}
async function renderOrgForm(client, kind) {
  const s = await api("get_org_settings", { client });
  const fields = kind === "org"
    ? [["legal_name","Legal name"],["trading_name","Trading name"],["address","Address"],["phone","Phone"],["email","Email"]]
    : kind === "invoice"
    ? [["invoice_prefix","Invoice prefix"],["bill_prefix","Bill prefix"],["quote_prefix","Quote prefix"],["po_prefix","PO prefix"]]
    : [["financial_year_end","Financial year end (MM-DD)"],["lock_date","Lock date"],["base_currency","Base currency"]];
  const title = kind === "org" ? "Organisation details" : kind === "invoice" ? "Invoice settings" : "Financial settings";
  document.getElementById("main").innerHTML = "<div class=\"books-home\"><h1>" + title + "</h1><form id=\"orgSettingsForm\" class=\"card form-grid\" style=\"padding:18px\">" +
    fields.map(([k,l]) => "<label>" + l + "<input name=\"" + k + "\" value=\"" + esc(s[k] || "") + "\"></label>").join("") +
    "<div class=\"form-actions\"><button class=\"btn primary\" type=\"submit\">Save</button></div></form></div>";
  document.getElementById("orgSettingsForm").onsubmit = async (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const payload = { client };
    for (const [k] of fields) payload[k] = fd.get(k);
    try { await apiWrite("update_org_settings", payload); showNotice(t("crud.saved"), true); render(); }
    catch (e) { showNotice(e.message, false); }
  };
}
async function booksHandleTab(client) {
  if (tab === "dashboard") return renderBusinessOverview(client);
  if (tab === "sales_overview") return renderSalesOverview(client);
  if (tab === "purchases_overview") return renderPurchasesOverview(client);
  if (tab === "quotes") return renderQuotes(client);
  if (tab === "purchase_orders") return renderPurchaseOrders(client);
  if (tab === "products") return renderProducts(client);
  if (tab === "credit_notes_sales") return renderCreditNotes(client, "sales");
  if (tab === "credit_notes_purchase") return renderCreditNotes(client, "purchase");
  if (tab === "customers") return renderContactsPage(client, "customer");
  if (tab === "suppliers") return renderContactsPage(client, "supplier");
  if (tab === "contacts_all") return renderContactsPage(client, "all");
  if (tab === "contacts_archived") return renderContactsPage(client, "archived");
  if (tab === "reports_home") return renderReportsHome();
  if (tab === "settings_hub") return renderSettingsHub();
  const extras = new Set(["bank_accounts","bank_rules","fixed_assets","projects","time_entries","staff_time","project_settings","expenses","tax_rates","tax_settings","sales_tax","sales_tax_audit","tax_returns","profits_tax","repeating_invoices","repeating_bills","repeating_journals","online_payments","statements","contact_groups","business_snapshot","cash_summary","short_cash","journal_report","org_details","financial_settings","invoice_settings","currencies","tracking","conversion_balances","year_end_close","audit_log","document_register","pbc_checklist","payroll_ir56b","statutory_docs","hk_statpack"]);
  if (extras.has(tab)) return renderGenericList(client, tab);
  return false;
}
function patchRenderForBooks() {
  if (window.__jbRenderPatched || typeof render !== "function") return false;
  window.__jbRenderPatched = true;
  const original = render;
  render = async function() {
    try {
      const topEditBtn = document.getElementById("topEditHomepageBtn");
      if (topEditBtn && tab !== "dashboard") topEditBtn.hidden = true;
      const showingChat = tab === "chat";
      if (typeof syncChatPanel === "function") syncChatPanel();
      const picker = document.getElementById("dateRangePicker");
      const slot = document.getElementById("datePickers");
      if (picker && slot && picker.parentElement !== slot) slot.prepend(picker);
      if (showingChat) return original();
      const client = document.getElementById("client")?.value;
      if (client && typeof ensurePeriodDates === "function") await ensurePeriodDates(client);
      if (typeof syncDateRangeLabel === "function") syncDateRangeLabel();
      if (typeof syncPageChrome === "function") syncPageChrome();
      if (client) {
        const handled = await booksHandleTab(client);
        if (handled !== false) {
          document.getElementById("main").hidden = false;
          if (typeof renderTopnav === "function") renderTopnav();
          return;
        }
      }
      return original();
    } catch (e) {
      console.error(e);
      showNotice(e.message || String(e), false);
    }
  };
  return true;
}
const _waitRender = setInterval(() => {
  if (!patchRenderForBooks()) return;
  clearInterval(_waitRender);
  if (typeof render === "function") render();
}, 30);
