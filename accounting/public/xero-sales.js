// JournalBot Sales — Xero page layouts with iOS / iPad styling (theme accent)
(function injectSalesIosCss() {
  if (document.getElementById("jb-sales-ios-style")) return;
  const s = document.createElement("style");
  s.id = "jb-sales-ios-style";
  s.textContent = "/* JournalBot Sales — iOS / iPad feel, theme accent */\nbody.jb-sales-font, .ios-sales { font-family: -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro Display\", \"Segoe UI\", system-ui, sans-serif; }\n.ios-sales { max-width: 1180px; margin: 0 auto; padding: 12px 20px 48px; }\n.ios-crumb { display:flex; flex-wrap:wrap; gap:6px; align-items:center; margin: 4px 0 8px; color: var(--muted); font-size: 13px; }\n.ios-crumb button { border:0; background:transparent; color: var(--accent); font: inherit; font-size:13px; font-weight:600; cursor:pointer; padding:0; }\n.ios-crumb span.sep { opacity:.45; }\n.ios-title-row { display:flex; flex-wrap:wrap; align-items:flex-end; justify-content:space-between; gap:12px 16px; margin: 0 0 14px; }\n.ios-title-row h1 { margin:0; font-size:34px; letter-spacing:-.03em; font-weight:700; line-height:1.1; }\n.ios-title-meta { display:inline-flex; align-items:center; gap:8px; margin-left:10px; vertical-align:middle; }\n.ios-badge { display:inline-flex; align-items:center; padding:3px 10px; border-radius:999px; font-size:12px; font-weight:600; background: color-mix(in srgb, var(--accent) 14%, #fff); color: var(--accent); }\n.ios-badge.draft { background:#fef3c7; color:var(--warn); }\n.ios-badge.overdue { background:#fee2e2; color:#b91c1c; }\n.ios-actions { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }\n.ios-actions .btn, .ios-sales .btn { border-radius:999px; min-height:36px; padding:8px 14px; font-weight:600; box-shadow:none; }\n.ios-actions .btn.primary { background:var(--accent); border-color:var(--accent); color:#fff; }\n.ios-segment { display:flex; flex-wrap:wrap; gap:2px; padding:3px; background: color-mix(in srgb, var(--ink) 6%, var(--card)); border-radius:12px; margin: 0 0 16px; overflow:auto; }\n.ios-segment button { border:0; background:transparent; color:var(--muted); font:inherit; font-size:13px; font-weight:600; padding:8px 12px; border-radius:10px; cursor:pointer; white-space:nowrap; }\n.ios-segment button.on { background:var(--card); color:var(--ink); box-shadow:0 1px 3px rgba(0,0,0,.08); }\n.ios-tiles { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; margin:0 0 16px; }\n.ios-tile { appearance:none; text-align:left; border:0; background:var(--card); border-radius:16px; padding:16px 16px 14px; box-shadow:0 1px 0 rgba(0,0,0,.04), 0 8px 24px rgba(29,36,51,.04); cursor:pointer; font:inherit; color:inherit; }\n.ios-tile .lbl { font-size:13px; color:var(--muted); font-weight:600; }\n.ios-tile .cnt { opacity:.7; font-weight:500; }\n.ios-tile strong { display:block; margin-top:8px; font-size:22px; letter-spacing:-.02em; font-variant-numeric:tabular-nums; }\n.ios-tile.overdue .lbl, .ios-tile.overdue strong { color:#b91c1c; }\n.ios-grid { display:grid; grid-template-columns: minmax(220px,280px) minmax(0,1fr); gap:14px; align-items:start; }\n.ios-grid-2 { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; }\n.ios-card { background:var(--card); border-radius:18px; box-shadow:0 1px 0 rgba(0,0,0,.04), 0 8px 24px rgba(29,36,51,.04); overflow:hidden; }\n.ios-card > h3, .ios-card > .ios-card-h { margin:0; padding:14px 16px 10px; font-size:15px; font-weight:700; }\n.ios-card .ios-card-b { padding:0 16px 16px; }\n.ios-list-btn { display:flex; width:100%; align-items:center; justify-content:space-between; gap:10px; border:0; border-top:1px solid color-mix(in srgb, var(--line) 80%, transparent); background:transparent; padding:13px 16px; font:inherit; cursor:pointer; text-align:left; color:inherit; }\n.ios-list-btn:first-child { border-top:0; }\n.ios-list-btn:hover { background: color-mix(in srgb, var(--ink) 3%, transparent); }\n.ios-list-btn .chev { color:var(--muted); font-size:18px; line-height:1; }\n.ios-empty { text-align:center; padding:36px 18px; color:var(--muted); }\n.ios-empty strong { display:block; color:var(--ink); font-size:16px; margin:0 0 6px; }\n.ios-empty p { margin:0 auto 14px; max-width:360px; font-size:13px; }\n.ios-table-wrap { overflow:auto; border-radius:18px; background:var(--card); box-shadow:0 1px 0 rgba(0,0,0,.04), 0 8px 24px rgba(29,36,51,.04); }\n.ios-table-wrap table { width:100%; border-collapse:collapse; }\n.ios-table-wrap th { position:sticky; top:0; background: color-mix(in srgb, var(--ink) 3%, var(--card)); font-size:12px; text-transform:none; letter-spacing:0; color:var(--muted); font-weight:600; padding:12px 14px; border-bottom:1px solid var(--line); }\n.ios-table-wrap td { padding:12px 14px; border-bottom:1px solid color-mix(in srgb, var(--line) 70%, transparent); vertical-align:middle; }\n.ios-table-wrap tr:last-child td { border-bottom:0; }\n.ios-search { display:flex; gap:8px; align-items:center; margin:0 0 12px; }\n.ios-search input { flex:1; min-height:40px; border-radius:12px; border:1px solid var(--line); padding:8px 12px; background:var(--card); font:inherit; }\n.ios-form-card { background:var(--card); border-radius:20px; box-shadow:0 1px 0 rgba(0,0,0,.04), 0 10px 28px rgba(29,36,51,.06); padding:18px 18px 8px; }\n.ios-form-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:12px 14px; margin-bottom:14px; }\n.ios-field { display:grid; gap:6px; min-width:0; }\n.ios-field > span { font-size:12px; font-weight:600; color:var(--muted); }\n.ios-field input, .ios-field select, .ios-field textarea { min-height:40px; border-radius:12px; border:1px solid var(--line); padding:8px 12px; font:inherit; background:#fff; width:100%; }\nhtml[data-theme=\"dark\"] .ios-field input, html[data-theme=\"dark\"] .ios-field select, html[data-theme=\"dark\"] .ios-field textarea { background:#1c2129; color:var(--ink); }\n.ios-lines { overflow:auto; margin: 4px 0 8px; border:1px solid var(--line); border-radius:14px; }\n.ios-lines table { width:100%; min-width:920px; border-collapse:collapse; }\n.ios-lines th { font-size:11px; text-transform:uppercase; letter-spacing:.03em; color:var(--muted); background: color-mix(in srgb, var(--ink) 3%, var(--card)); padding:10px 8px; border-bottom:1px solid var(--line); text-align:left; white-space:nowrap; }\n.ios-lines td { padding:6px 6px; border-bottom:1px solid color-mix(in srgb, var(--line) 70%, transparent); }\n.ios-lines input, .ios-lines select { width:100%; min-height:34px; border:1px solid transparent; border-radius:8px; padding:6px 8px; font:inherit; background:transparent; }\n.ios-lines input:focus, .ios-lines select:focus { border-color:var(--accent); background:#fff; outline:none; }\n.ios-lines .num input { text-align:right; font-variant-numeric:tabular-nums; }\n.ios-line-tools { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:10px 0 4px; }\n.ios-totals { margin: 8px 0 16px auto; width:min(280px,100%); display:grid; gap:8px; }\n.ios-totals div { display:flex; justify-content:space-between; gap:12px; font-variant-numeric:tabular-nums; }\n.ios-totals .grand { font-size:18px; font-weight:700; padding-top:8px; border-top:1px solid var(--line); }\n.ios-note { margin:0; color:var(--muted); font-size:12px; }\n.ios-popover { position:relative; display:inline-flex; }\n.ios-popover-menu { position:absolute; top:calc(100% + 6px); right:0; z-index:30; min-width:200px; background:var(--card); border:1px solid var(--line); border-radius:14px; box-shadow:0 16px 40px rgba(0,0,0,.16); padding:6px; }\n.ios-popover-menu button { display:block; width:100%; text-align:left; border:0; background:transparent; border-radius:10px; padding:10px 12px; font:inherit; cursor:pointer; }\n.ios-popover-menu button:hover { background: color-mix(in srgb, var(--ink) 5%, transparent); }\n@media (max-width:1100px) {\n  .ios-tiles, .ios-grid, .ios-grid-2 { grid-template-columns:1fr 1fr; }\n}\n\n.ios-inv-new .btn { display:inline-flex; align-items:center; gap:6px; }\n.ios-inv-new .btn svg { width:14px; height:14px; transition:transform .15s; }\n.ios-inv-new .btn[aria-expanded=\"true\"] svg { transform:rotate(180deg); }\n.ios-popover-menu button:focus-visible { outline:2px solid var(--accent); outline-offset:-2px; }\n@media (max-width:720px) { .ios-inv-new .ios-popover-menu { min-width:190px; max-width:calc(100vw - 28px); } }\n.ios-inv-actions { margin: 0 0 14px; }\n.ios-inv-actions .btn { display:inline-flex; align-items:center; gap:6px; }\n.ios-inv-actions .btn svg { width:15px; height:15px; flex:0 0 auto; }\n.ios-inv-filters { display:flex; flex-wrap:wrap; align-items:center; gap:10px; margin:0 0 16px; }\n.ios-inv-select { position:relative; display:inline-flex; align-items:center; }\n.ios-inv-select select { appearance:none; -webkit-appearance:none; min-height:40px; border-radius:12px; border:1px solid var(--line); background:var(--card); color:var(--ink); font:inherit; font-size:14px; font-weight:600; padding:8px 38px 8px 14px; cursor:pointer; }\n.ios-inv-select select:focus-visible { outline:2px solid var(--accent); outline-offset:1px; }\n.ios-inv-select svg { position:absolute; right:12px; width:14px; height:14px; pointer-events:none; color:var(--muted); }\n.ios-inv-search { position:relative; display:flex; align-items:center; flex:1 1 240px; max-width:380px; min-width:0; }\n.ios-inv-search svg { position:absolute; left:12px; width:16px; height:16px; color:var(--muted); pointer-events:none; }\n.ios-inv-search input { width:100%; min-height:40px; border-radius:12px; border:1px solid var(--line); background:var(--card); color:var(--ink); font:inherit; font-size:14px; padding:8px 12px 8px 36px; }\n.ios-inv-search input:focus { outline:none; border-color:var(--accent); box-shadow:0 0 0 3px color-mix(in srgb, var(--accent) 18%, transparent); }\n.ios-inv-result { margin-left:auto; color:var(--muted); font-size:13px; white-space:nowrap; }\n@media (max-width:720px) { .ios-inv-actions { flex-wrap:nowrap; overflow-x:auto; -webkit-overflow-scrolling:touch; scrollbar-width:none; padding-bottom:4px; margin-left:-14px; margin-right:-14px; padding-left:14px; padding-right:14px; } .ios-inv-actions::-webkit-scrollbar { display:none; } .ios-inv-actions .btn { flex:0 0 auto; white-space:nowrap; } .ios-inv-select { flex:1 1 150px; } .ios-inv-select select { width:100%; } .ios-inv-search { flex:1 1 160px; max-width:none; } .ios-inv-result { margin-left:0; } }\n.ios-inv-title-actions .btn { display:inline-flex; align-items:center; gap:6px; }\n.ios-inv-search { flex:1 1 240px; max-width:none; }\n.ios-inv-result { margin-left:0; }\n.ios-inv-table th { text-align:left; }\n.ios-inv-table th.num { text-align:left; }\n.ios-inv-table th.ios-sortable { padding:0; }\n.ios-sort-btn { display:flex; align-items:center; justify-content:flex-start; gap:5px; width:100%; border:0; background:transparent; color:inherit; font:inherit; font-weight:600; text-align:left; padding:12px 14px; cursor:pointer; white-space:nowrap; }\n.ios-sort-btn:hover { color:var(--ink); }\n.ios-sort-btn:focus-visible { outline:2px solid var(--accent); outline-offset:-2px; }\n.ios-sort-ind { display:inline-block; min-width:10px; font-size:11px; line-height:1; opacity:.45; }\n@media (max-width:720px) { .ios-title-row > .ios-actions:has(.ios-inv-title-actions) { margin-left:auto; } }\n.ios-sort-btn.on { color:var(--accent); }\n.ios-sort-btn.on .ios-sort-ind { opacity:1; }\n@media (max-width:720px) { .ios-inv-title-actions { flex-wrap:wrap; justify-content:flex-end; } .ios-inv-search { flex:1 1 100%; } .ios-inv-select { flex:1 1 100%; } }\n@media (max-width:720px) {\n  .ios-sales { padding:10px 14px 40px; }\n  .ios-title-row h1 { font-size:28px; }\n  .ios-tiles, .ios-grid, .ios-grid-2 { grid-template-columns:1fr; }\n}";
  document.head.appendChild(s);
  document.body.classList.add("jb-sales-font");
})();

const SALES_FORM_TABS = new Set(["new_invoice","new_credit_note","new_quote","new_repeating_invoice"]);
const SALES_MENU_TABS = [
  ["sales_overview","Sales overview"],
  ["invoices","Invoices"],
  ["online_payments","Online payments"],
  ["quotes","Quotes"],
  ["products","Products and services"],
  ["customers","Customers"],
  ["sales_preferences","Sales settings"],
];
let __jbInvStatus = "all";
let __jbInvSearch = "";
let __jbQuoteStatus = "all";

(function ensureSalesTabs() {
  const sales = (typeof sections !== "undefined") && sections.find((s) => s.id === "sales");
  if (!sales) return;
  const extra = [
    ["import_invoices","Import"],
    ["invoice_reminders","Invoice reminders"],
    ["sales_preferences","Sales preferences"],
    ["new_invoice","New invoice"],
    ["new_credit_note","New credit note"],
    ["new_quote","New quote"],
    ["new_repeating_invoice","New repeating invoice"],
  ];
  for (const row of extra) {
    if (!sales.tabs.some(([id]) => id === row[0])) sales.tabs.push(row);
  }
})();

renderTopnav = function renderTopnav() {
  const nav = document.getElementById("topnav");
  if (!nav || typeof sections === "undefined") return;
  const mainIds = ["home","sales","purchases","reporting","accounting","tax","contacts","projects","clients","chat"];
  nav.innerHTML = sections.filter((s) => mainIds.includes(s.id)).map((section) => {
    const on = activeSection === section.id ? " on" : "";
    // Sales dropdown mirrors Xero: seven items only. Other sales pages stay registered
    // in sections (so selectTab still works) and are reached from the Invoices page.
    const sourceTabs = section.id === "sales" ? SALES_MENU_TABS : (section.tabs || []).filter(([id]) => !SALES_FORM_TABS.has(id));
    const tabs = sourceTabs.map(([id, label]) => {
      const text = (typeof label === "string" && label.indexOf(".") > -1 && typeof t === "function") ? t(label) : label;
      const cls = tab === id ? "on" : "";
      return '<button type="button" data-tab="' + id + '" class="' + cls + '">' + esc(text) + "</button>";
    }).join("");
    const dd = section.directTab ? "" : '<div class="topnav-dd">' + tabs + "</div>";
    return '<div class="topnav-item" data-section="' + section.id + '"><button type="button" class="topnav-btn' + on + '" data-section-btn="' + section.id + '">' + esc(section.label || section.id) + "</button>" + dd + "</div>";
  }).join("");
};

function iosSalesCurrency(client) {
  return (clientList || []).find((c) => String(c.id) === String(client))?.currency || "HKD";
}
function iosSum(rows, field) {
  field = field || "total";
  return (rows || []).reduce((s, r) => s + Number(r[field] || r.outstanding || 0), 0);
}
function iosCrumb(parts) {
  return '<nav class="ios-crumb" aria-label="Breadcrumb">' + parts.map((p, i) => {
    if (i) {
      const sep = '<span class="sep">›</span>';
      if (p.jump) return sep + '<button type="button" data-jump="' + p.jump + '">' + esc(p.label) + "</button>";
      return sep + "<span>" + esc(p.label) + "</span>";
    }
    if (p.jump) return '<button type="button" data-jump="' + p.jump + '">' + esc(p.label) + "</button>";
    return "<span>" + esc(p.label) + "</span>";
  }).join("") + "</nav>";
}
function iosTitle(title, badge, actionsHtml) {
  return '<div class="ios-title-row"><div><h1>' + esc(title) + (badge ? '<span class="ios-title-meta"><span class="ios-badge ' + esc(badge.cls || "") + '">' + esc(badge.text) + "</span></span>" : "") + "</h1></div>" +
    (actionsHtml ? '<div class="ios-actions">' + actionsHtml + "</div>" : "") + "</div>";
}
function iosSegment(items, current, attr) {
  attr = attr || "data-ios-seg";
  return '<div class="ios-segment" role="tablist">' + items.map((it) =>
    '<button type="button" role="tab" ' + attr + '="' + esc(it.id) + '" class="' + (current === it.id ? "on" : "") + '" aria-selected="' + (current === it.id) + '">' +
    esc(it.label) + (it.count != null ? " (" + it.count + ")" : "") + "</button>"
  ).join("") + "</div>";
}
function iosTiles(items) {
  return '<div class="ios-tiles">' + items.map((it) =>
    '<button type="button" class="ios-tile' + (it.overdue ? " overdue" : "") + '" data-jump="' + esc(it.jump || "") + '"' + (it.filter ? ' data-inv-filter="' + esc(it.filter) + '"' : "") + ">" +
    '<div class="lbl">' + esc(it.label) + ' <span class="cnt">(' + (it.count || 0) + ")</span></div><strong>" + moneyText(it.currency, it.total || 0) + "</strong></button>"
  ).join("") + "</div>";
}
function iosEmpty(title, detail, actionHtml) {
  return '<div class="ios-empty"><strong>' + esc(title) + "</strong><p>" + esc(detail) + "</p>" + (actionHtml || "") + "</div>";
}
function iosCard(title, body, headExtra) {
  return '<article class="ios-card"><div class="ios-card-h" style="display:flex;justify-content:space-between;gap:8px;align-items:center"><h3 style="margin:0;font-size:15px">' + esc(title) + "</h3>" + (headExtra || "") + '</div><div class="ios-card-b">' + body + "</div></article>";
}

async function renderSalesOverview(client) {
  const [invoices, quotes, ar] = await Promise.all([
    api("list_invoices", { client }).catch(() => []),
    api("list_quotes", { client }).catch(() => []),
    api("receivables_ageing", { client, as_of: document.getElementById("to")?.value || todayHK() }).catch(() => ({ customers: [], currency: iosSalesCurrency(client), totals: { total: 0 } })),
  ]);
  const currency = iosSalesCurrency(client);
  const draft = invoices.filter((d) => d.status === "draft");
  const awaitPay = awaitingPayment(invoices);
  const overdue = overdueOf(invoices);
  const today = todayHK();
  const dueThisWeek = awaitPay.filter((d) => d.due_date && d.due_date <= addDays(today, 7));
  const dueNextWeek = awaitPay.filter((d) => d.due_date && d.due_date > addDays(today, 7) && d.due_date <= addDays(today, 14));
  const qDraft = quotes.filter((q) => q.status === "draft");
  const qSent = quotes.filter((q) => q.status === "sent");
  const qAcc = quotes.filter((q) => q.status === "accepted");
  const qExp = quotes.filter((q) => q.status === "expired" || q.status === "declined");
  const topDebtors = (ar.customers || []).slice().sort((a, b) => Number(b.total || 0) - Number(a.total || 0)).slice(0, 5);
  const createMenu = '<div class="ios-popover"><button type="button" class="btn primary" id="salesCreateBtn">Create</button><div class="ios-popover-menu" id="salesCreateMenu" hidden>' +
    '<button type="button" data-jump="new_invoice">Invoice</button>' +
    '<button type="button" data-jump="new_repeating_invoice">Repeating invoice</button>' +
    '<button type="button" data-jump="new_credit_note">Credit note</button>' +
    '<button type="button" data-jump="new_quote">Quote</button></div></div>';
  const actions = createMenu +
    '<button type="button" class="btn" data-jump="invoice_settings" title="Invoice settings">Settings</button>';
  const quick = ['<button type="button" class="ios-list-btn" data-jump="new_invoice"><span>Create invoice</span><span class="chev">›</span></button>',
    '<button type="button" class="ios-list-btn" data-jump="new_repeating_invoice"><span>Create repeating invoice</span><span class="chev">›</span></button>',
    '<button type="button" class="ios-list-btn" data-jump="online_payments"><span>Online payments</span><span class="chev">›</span></button>',
    '<button type="button" class="ios-list-btn" data-jump="invoices"><span>View all invoices</span><span class="chev">›</span></button>'].join("");
  const moneyIn = '<div class="widget-metrics"><div><strong>' + moneyText(currency, iosSum(dueThisWeek, "outstanding")) + '</strong><span>Due this week</span></div><div><strong>' + moneyText(currency, iosSum(dueNextWeek, "outstanding")) + '</strong><span>Due next week</span></div></div>' +
    miniBars(awaitPay.slice(0, 8).map((d) => Number(d.outstanding || 0))) +
    '<p class="page-actions" style="margin-top:12px"><button type="button" class="btn" data-jump="invoices">View all invoices</button></p>';
  const debtors = topDebtors.length
    ? '<div class="mini-list">' + topDebtors.map((c) => '<div class="mini-row" style="display:flex;justify-content:space-between;gap:8px;margin:6px 0"><span>' + esc(c.name || c.customer || "") + '</span><strong>' + moneyText(currency, c.total) + '</strong></div>').join("") + "</div>"
    : iosEmpty("No contacts have an outstanding amount", "When customers owe you, the largest balances show up here.");
  const billable = iosEmpty("No billable expenses to invoice", "Expenses marked billable will appear here when that workflow is available.");
  const online = '<div class="widget-metrics"><div><strong>' + moneyText(currency, 0) + '</strong><span>Total balance</span></div><div><strong>' + moneyText(currency, 0) + '</strong><span>Available to pay out</span></div></div><p class="ios-note">No payment provider is connected. Record invoice payments manually against bank accounts.</p><p class="page-actions" style="margin-top:12px"><button type="button" class="btn" data-jump="online_payments">Online payments</button></p>';
  const quotesTiles = iosTiles([
    { label: "Draft", count: qDraft.length, total: iosSum(qDraft), currency, jump: "quotes" },
    { label: "Sent", count: qSent.length, total: iosSum(qSent), currency, jump: "quotes" },
    { label: "Accepted", count: qAcc.length, total: iosSum(qAcc), currency, jump: "quotes" },
    { label: "Expired", count: qExp.length, total: iosSum(qExp), currency, jump: "quotes" },
  ]);
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosTitle("Sales overview", null, actions) +
    '<p class="sub" style="margin:-6px 0 14px">Invoices and payments</p>' +
    iosTiles([
      { label: "Draft", count: draft.length, total: iosSum(draft), currency, jump: "invoices", filter: "draft" },
      { label: "Awaiting approval", count: 0, total: 0, currency, jump: "invoices", filter: "awaiting_approval" },
      { label: "Awaiting payment", count: awaitPay.length, total: iosSum(awaitPay, "outstanding"), currency, jump: "invoices", filter: "awaiting_payment" },
      { label: "Overdue", count: overdue.length, total: iosSum(overdue, "outstanding"), currency, jump: "invoices", filter: "overdue", overdue: true },
    ]) +
    '<div class="ios-grid"><div class="ios-card">' + quick + '</div><div class="ios-grid-2">' +
    iosCard("Money coming in", moneyIn) +
    iosCard("Customers owing the most", debtors) +
    iosCard("Billable expenses", billable) +
    iosCard("Online payments", online) +
    "</div></div>" +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin:22px 0 10px"><h2 style="margin:0;font-size:22px">Quotes</h2><button type="button" class="btn" data-jump="quotes">View all</button></div>' +
    quotesTiles +
    "</div>";
  document.getElementById("salesCreateBtn")?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const m = document.getElementById("salesCreateMenu");
    if (m) m.hidden = !m.hidden;
  });
}
function addDays(iso, n) {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function iosInvStatusLabel(d, today) {
  if (d.status === "issued" && Number(d.outstanding) > 0 && d.due_date && d.due_date < today) return "Overdue";
  if (d.status === "issued" && Number(d.outstanding || 0) <= 0) return "Paid";
  if (d.status === "issued") return "Awaiting payment";
  if (d.status === "draft") return "Draft";
  return String(d.status || "");
}
function iosInvMatchesSearch(parts, q) {
  if (!q) return true;
  const hay = parts.filter((x) => x != null).map((x) => String(x)).join(" ").toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.indexOf(w) > -1);
}

let __jbInvSort = { key: "", dir: "asc" };
const IOS_INV_SORT_COLS = [
  ["number", "Number", false],
  ["contact", "Contact", false],
  ["date", "Date", false],
  ["due", "Due", false],
  ["status", "Status", false],
  ["total", "Total", true],
  ["owed", "Owed", true],
];
function iosInvSortHead() {
  return IOS_INV_SORT_COLS.map(([key, label, num]) => {
    const active = __jbInvSort.key === key;
    const dir = active ? __jbInvSort.dir : "";
    const ind = active ? (dir === "asc" ? "\u25B2" : "\u25BC") : "\u2195";
    const aria = active ? (dir === "asc" ? "ascending" : "descending") : "none";
    return '<th class="ios-sortable' + (num ? " num" : "") + '" aria-sort="' + aria + '"><button type="button" class="ios-sort-btn' + (active ? " on" : "") + '" data-inv-sort="' + key + '" title="Sort by ' + label + '"><span>' + label + '</span><span class="ios-sort-ind" aria-hidden="true">' + ind + "</span></button></th>";
  }).join("");
}
function iosInvSortValue(d, key, today) {
  if (key === "number") return String(d.number || "");
  if (key === "contact") return String(d.customer || "");
  if (key === "date") return String(d.date || "");
  if (key === "due") return String(d.due_date || "");
  if (key === "status") {
    // Match the label shown in the Status column.
    const overdue = d.status === "issued" && Number(d.outstanding) > 0 && d.due_date && d.due_date < today;
    return String(overdue ? "Overdue" : (d.status === "issued" && Number(d.outstanding) <= 0 ? "Paid" : d.status) || "");
  }
  if (key === "total") return Number(d.total || 0);
  if (key === "owed") return d.status === "issued" ? Number(d.outstanding || 0) : -1;
  return "";
}
function iosInvSortRows(rows, sort, today) {
  const mult = sort.dir === "desc" ? -1 : 1;
  return rows.map((r, i) => [r, i]).sort((a, b) => {
    const va = iosInvSortValue(a[0], sort.key, today);
    const vb = iosInvSortValue(b[0], sort.key, today);
    let c;
    if (typeof va === "number" && typeof vb === "number") c = va - vb;
    else c = String(va).localeCompare(String(vb), undefined, { numeric: true, sensitivity: "base" });
    return c ? c * mult : a[1] - b[1];
  }).map((x) => x[0]);
}

async function renderInvoicesSales(client) {
  const invoices = await api("list_invoices", { client }).catch(() => []);
  const currency = iosSalesCurrency(client);
  const status = __jbInvStatus || "all";
  const query = String(__jbInvSearch || "").trim();
  const today = todayHK();
  const repeatingCount = (await api("list_repeating", { client, kind: "invoice" }).catch(() => [])).length;
  const draft = invoices.filter((d) => d.status === "draft");
  const awaitPay = awaitingPayment(invoices);
  const paid = invoices.filter((d) => d.status === "issued" && Number(d.outstanding || 0) <= 0);
  const repeating = status === "repeating" ? await api("list_repeating", { client, kind: "invoice" }).catch(() => []) : [];
  let rows = invoices;
  if (status === "draft") rows = draft;
  else if (status === "awaiting_approval") rows = [];
  else if (status === "awaiting_payment") rows = awaitPay;
  else if (status === "paid") rows = paid;
  else if (status === "repeating") rows = repeating;
  else if (status === "overdue") rows = overdueOf(invoices);
  const statusTotal = rows.length;
  if (query) {
    rows = status === "repeating"
      ? rows.filter((r) => iosInvMatchesSearch([r.name, r.every_n, r.unit, r.next_date], query))
      : rows.filter((d) => iosInvMatchesSearch([d.number, d.customer, iosInvStatusLabel(d, today), d.status, d.date, d.due_date, d.reference], query));
  }
  // Action row inside the Invoices page, above the filter row. Import and Export
  // moved to the title row, before the New button.
  const actions =
    '<button type="button" class="btn" data-jump="statements">Send statements</button>' +
    '<button type="button" class="btn" data-jump="invoice_reminders">Invoice reminders</button>' +
    '<button type="button" class="btn" data-jump="online_payments">Online payments</button>';
  const statusOptions = [
    { id: "all", label: "All", count: invoices.length },
    { id: "draft", label: "Draft", count: draft.length },
    { id: "awaiting_approval", label: "Awaiting approval", count: 0 },
    { id: "awaiting_payment", label: "Awaiting payment", count: awaitPay.length },
    { id: "paid", label: "Paid", count: paid.length },
    { id: "repeating", label: "Repeating", count: repeatingCount },
  ];
  if (status === "overdue") statusOptions.push({ id: "overdue", label: "Overdue", count: overdueOf(invoices).length });
  const filters =
    '<div class="ios-inv-filters">' +
    '<label class="ios-inv-select"><span class="sr-only" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Status</span>' +
    '<select id="invStatusFilter" aria-label="Filter invoices by status">' +
    statusOptions.map((o) => '<option value="' + esc(o.id) + '"' + (o.id === status ? " selected" : "") + ">" + esc(o.label) + " (" + o.count + ")</option>").join("") +
    '</select><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></label>' +
    '<label class="ios-inv-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
    '<input type="search" id="invSearch" aria-label="Search invoices" placeholder="Search number, contact or status" autocomplete="off" value="' + esc(__jbInvSearch || "") + '"></label>' +
    (query ? '<span class="ios-inv-result">' + rows.length + " of " + statusTotal + " shown</span>" : "") +
    "</div>";
  if (status !== "repeating" && __jbInvSort.key) rows = iosInvSortRows(rows, __jbInvSort, today);
  let body;
  if (query && !rows.length && statusTotal) {
    body = '<div class="ios-card">' + iosEmpty("No invoices match your search", "Try a different number, contact or status, or clear the search.") + "</div>";
  } else if (status === "repeating") {
    const repActions = '<button type="button" class="btn primary" data-jump="new_repeating_invoice">New repeating invoice</button>' +
      ' <button type="button" class="btn" data-jump="repeating_invoices">Open repeating invoices</button>';
    body = repeating.length
      ? '<div class="ios-table-wrap"><table><thead><tr><th>Name</th><th>Every</th><th>Next</th></tr></thead><tbody>' +
        rows.map((r) => "<tr><td>" + esc(r.name) + "</td><td>" + esc(r.every_n + " " + r.unit) + "</td><td>" + esc(r.next_date) + "</td></tr>").join("") +
        '</tbody></table></div><p class="ios-actions" style="margin-top:12px">' + repActions + "</p>"
      : '<div class="ios-card">' + iosEmpty("No repeating invoices yet", "Schedule invoices that go out on a cycle.", repActions) + "</div>";
  } else if (!rows.length) {
    body = '<div class="ios-card">' + iosEmpty(
      "There are no items to display",
      status === "all" ? "Create a new invoice to get paid for your work." : "Nothing in this status right now.",
      '<button type="button" class="btn primary" data-jump="new_invoice">New invoice</button>'
    ) + "</div>";
  } else {
    body = '<div class="ios-table-wrap ios-inv-table"><table><thead><tr>' + iosInvSortHead() + '<th></th></tr></thead><tbody>' +
      rows.map((d) => {
        const overdue = d.status === "issued" && Number(d.outstanding) > 0 && d.due_date && d.due_date < today;
        const st = overdue ? "Overdue" : (d.status === "issued" && Number(d.outstanding) <= 0 ? "Paid" : d.status);
        let acts = '<div class="row-actions">';
        if (d.status === "draft") {
          acts += '<button type="button" class="btn small" data-crud="edit-invoice" data-no="' + esc(d.number) + '" data-who="' + esc(d.customer || "") + '">Edit</button>';
          acts += '<button type="button" class="btn small primary" data-crud="issue-invoice" data-no="' + esc(d.number) + '">Approve</button>';
          acts += '<button type="button" class="btn small danger" data-crud="void-invoice" data-no="' + esc(d.number) + '">Void</button>';
        } else if (d.status === "issued") {
          if (Number(d.outstanding) > 0) acts += '<button type="button" class="btn small primary" data-crud="pay-invoice" data-no="' + esc(d.number) + '" data-amt="' + esc(d.outstanding) + '">Pay</button>';
          acts += '<button type="button" class="btn small danger" data-crud="void-invoice" data-no="' + esc(d.number) + '">Void</button>';
        }
        acts += "</div>";
        return "<tr><td><strong>" + esc(d.number) + "</strong></td><td>" + esc(d.customer || "—") + "</td><td>" + esc(d.date || "—") + "</td><td>" + esc(d.due_date || "—") + '</td><td><span class="ios-badge' + (overdue ? " overdue" : d.status === "draft" ? " draft" : "") + '">' + esc(st) + "</span></td>" +
          '<td class="num">' + moneyText(d.currency || currency, d.total) + '</td><td class="num">' + (d.status === "issued" ? moneyText(d.currency || currency, d.outstanding) : "—") + "</td><td>" + acts + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Sales overview", jump: "sales_overview" }, { label: "Invoices" }]) +
    iosTitle("Invoices", null, '<div class="ios-actions ios-inv-title-actions"><button type="button" class="btn" data-jump="import_invoices">Import</button><button type="button" class="btn" data-ios-export="invoices">Export</button><div class="ios-popover ios-inv-new"><button type="button" class="btn primary" id="invNewBtn" aria-haspopup="menu" aria-expanded="false" aria-controls="invNewMenu"><span>New</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>' +
    '<div class="ios-popover-menu" id="invNewMenu" role="menu" aria-labelledby="invNewBtn" hidden>' +
    '<button type="button" role="menuitem" data-jump="new_invoice">Invoice</button>' +
    '<button type="button" role="menuitem" data-jump="new_repeating_invoice">Repeating invoice</button>' +
    '<button type="button" role="menuitem" data-jump="new_credit_note">Credit note</button></div></div></div>') +
    '<div class="ios-actions ios-inv-actions">' + actions + "</div>" +
    filters + body + "</div>";
  const invNewBtn = document.getElementById("invNewBtn");
  const invNewMenu = document.getElementById("invNewMenu");
  const setInvNewOpen = (open, focusFirst) => {
    if (!invNewMenu || !invNewBtn) return;
    invNewMenu.hidden = !open;
    invNewBtn.setAttribute("aria-expanded", String(open));
    if (open && focusFirst) invNewMenu.querySelector('[role="menuitem"]')?.focus();
  };
  invNewBtn?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    setInvNewOpen(invNewMenu.hidden);
  });
  invNewBtn?.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown") { ev.preventDefault(); setInvNewOpen(true, true); }
  });
  invNewMenu?.addEventListener("keydown", (ev) => {
    const items = [...invNewMenu.querySelectorAll('[role="menuitem"]')];
    const i = items.indexOf(document.activeElement);
    if (ev.key === "ArrowDown") { ev.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (ev.key === "ArrowUp") { ev.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
  });
  document.querySelectorAll("#main [data-inv-sort]").forEach((b) => {
    b.addEventListener("click", () => {
      const key = b.getAttribute("data-inv-sort");
      if (__jbInvSort.key === key) __jbInvSort.dir = __jbInvSort.dir === "asc" ? "desc" : "asc";
      else __jbInvSort = { key, dir: "asc" };
      render().then(() => document.querySelector('#main [data-inv-sort="' + key + '"]')?.focus());
    });
  });
  document.getElementById("invStatusFilter")?.addEventListener("change", (ev) => {
    __jbInvStatus = ev.target.value || "all";
    render();
  });
  const searchEl = document.getElementById("invSearch");
  if (searchEl) {
    let timer = null;
    searchEl.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        __jbInvSearch = searchEl.value;
        const pos = searchEl.selectionStart;
        await render();
        const again = document.getElementById("invSearch");
        if (again) {
          again.focus();
          try { again.setSelectionRange(pos, pos); } catch (e) { /* search inputs may not support it */ }
        }
      }, 180);
    });
    searchEl.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && searchEl.value) { searchEl.value = ""; searchEl.dispatchEvent(new Event("input")); }
    });
  }
}

async function jbPopulateDocTax(root, kind) {
  try {
    const client = typeof clientId === "function" ? clientId() : (document.getElementById("client")?.value || "");
    const settings = await api("get_tax_settings", { client });
    const basis = (settings && settings.tax_basis) || "none";
    if (basis === "none") return settings;
    const rates = await api("list_tax_rates", { client }).catch(() => []);
    const def = kind === "bill" ? (settings.purchase_amounts_are || "exclusive") : (settings.sales_amounts_are || "exclusive");
    let mode = "Tax exclusive";
    if (def === "inclusive") mode = "Tax inclusive";
    else if (def === "none") mode = "No tax";
    const modeSel = root.querySelector('[name="tax_mode"]');
    if (modeSel) [...modeSel.options].forEach((o) => { o.selected = o.textContent.trim() === mode; });
    const want = kind === "bill" ? "purchases" : "sales";
    const filtered = (rates || []).filter((r) => r.active !== false && (!r.kind || r.kind === "both" || r.kind === want || r.kind === "none"));
    root.querySelectorAll('select[name="tax_rate"]').forEach((sel) => {
      const cur = sel.value;
      sel.innerHTML = '<option value="" data-rate="0">No tax</option>' + filtered.map((r) =>
        '<option value="' + r.id + '" data-rate="' + (r.rate || 0) + '">' + String(r.name).replace(/[<>]/g, "") + " (" + (r.rate || 0) + "%)</option>"
      ).join("");
      if (cur) sel.value = cur;
    });
    const form = root.querySelector("#iosDocForm") || root;
    if (typeof iosRecalcLines === "function") iosRecalcLines(form);
    return settings;
  } catch (e) { console.warn("jbPopulateDocTax", e); }
}
function iosLineRow(values) {
  const v = values || {};
  return '<tr class="ios-line-row">' +
    '<td><input name="item" placeholder="Item" value="' + esc(v.item || "") + '"></td>' +
    '<td><input name="description" placeholder="Description" value="' + esc(v.description || "") + '" required></td>' +
    '<td class="num"><input name="qty" type="number" step="0.01" min="0" value="' + esc(v.qty != null ? v.qty : "1") + '"></td>' +
    '<td class="num"><input name="price" type="number" step="0.01" min="0" value="' + esc(v.price != null ? v.price : "") + '"></td>' +
    '<td class="num"><input name="discount" type="number" step="0.01" min="0" max="100" value="' + esc(v.discount != null ? v.discount : "0") + '"></td>' +
    '<td><input name="account" placeholder="4000" value="' + esc(v.account || "4000") + '" required></td>' +
    '<td><select name="tax_rate"><option value="0">No tax</option><option value="0">Tax exempt</option></select></td>' +
    '<td class="num"><input name="tax_amount" type="number" step="0.01" value="0" readonly></td>' +
    '<td class="num"><input name="amount" type="number" step="0.01" min="0" value="' + esc(v.amount != null ? v.amount : "") + '" required></td>' +
    '<td><button type="button" class="btn small" data-remove-ios-line="1" aria-label="Remove line">×</button></td></tr>';
}
function iosReadLines(root) {
  return [...root.querySelectorAll(".ios-line-row")].map((row) => {
    const get = (n) => row.querySelector('[name="' + n + '"]')?.value;
    const qty = Number(get("qty") || 0);
    const price = Number(get("price") || 0);
    const discount = Number(get("discount") || 0);
    let amount = Number(get("amount") || 0);
    if ((!get("amount") || Number(get("amount")) === 0) && (qty || price)) {
      amount = Math.round(qty * price * (1 - discount / 100) * 100) / 100;
    }
    return {
      item: get("item"),
      description: get("description"),
      qty, price, discount,
      account: get("account"),
      tax_rate: Number(get("tax_rate") || 0),
      tax_rate_id: Number(get("tax_rate") || 0) || null,
      tax_amount: Number(get("tax_amount") || 0),
      amount,
    };
  }).filter((l) => l.description && l.account && l.amount > 0);
}
function iosRecalcLines(root) {
  let subtotal = 0;
  root.querySelectorAll(".ios-line-row").forEach((row) => {
    const qty = Number(row.querySelector('[name="qty"]')?.value || 0);
    const price = Number(row.querySelector('[name="price"]')?.value || 0);
    const discount = Number(row.querySelector('[name="discount"]')?.value || 0);
    const amountEl = row.querySelector('[name="amount"]');
    const taxEl = row.querySelector('[name="tax_amount"]');
    const amount = Math.round(qty * price * (1 - discount / 100) * 100) / 100;
    if (amountEl && document.activeElement !== amountEl) amountEl.value = amount ? String(amount) : "";
    if (taxEl) {
      const mode = String(root.querySelector('[name="tax_mode"]')?.value || "No tax").toLowerCase();
      const sel = row.querySelector('[name="tax_rate"]');
      const opt = sel && sel.selectedOptions && sel.selectedOptions[0];
      const pct = Number((opt && opt.getAttribute("data-rate")) || 0);
      let taxAmt = 0;
      const amt = Number(amountEl?.value || 0);
      if (mode.indexOf("no tax") === -1 && pct) {
        if (mode.indexOf("inclusive") >= 0) taxAmt = Math.round(amt * pct / (100 + pct) * 100) / 100;
        else taxAmt = Math.round(amt * pct / 100 * 100) / 100;
      }
      taxEl.value = String(taxAmt);
    }
    subtotal += Number(amountEl?.value || 0);
  });
  let tax = 0;
  root.querySelectorAll('[name="tax_amount"]').forEach((el) => { tax += Number(el.value || 0); });
  const subEl = root.querySelector("[data-ios-subtotal]");
  const taxTot = root.querySelector("[data-ios-tax]");
  const totEl = root.querySelector("[data-ios-total]");
  if (subEl) subEl.textContent = fmt(subtotal);
  if (taxTot) taxTot.textContent = fmt(tax);
  if (totEl) totEl.textContent = fmt(subtotal + tax);
}
function iosDocFormShell(opts) {
  const currency = opts.currency || "HKD";
  const today = opts.date || todayHK();
  return '<form id="iosDocForm" class="ios-form-card" autocomplete="off">' +
    '<div class="ios-form-grid">' +
    '<label class="ios-field"><span>Contact</span><input name="contact" required placeholder="Customer name" value="' + esc(opts.contact || "") + '"></label>' +
    '<label class="ios-field"><span>Issue date</span><input name="date" type="date" lang="en-CA" required value="' + esc(today) + '"></label>' +
    (opts.kind === "quote"
      ? '<label class="ios-field"><span>Expiration date</span><input name="expiry_date" type="date" lang="en-CA" value="' + esc(opts.expiry || "") + '"></label>'
      : '<label class="ios-field"><span>Due date</span><input name="due_date" type="date" lang="en-CA" value="' + esc(opts.due || "") + '"></label>') +
    '<label class="ios-field"><span>' + esc(opts.numberLabel || "Number") + '</span><input name="number" placeholder="Auto" value="' + esc(opts.number || "") + '"></label>' +
    '<label class="ios-field"><span>Reference</span><input name="reference" value="' + esc(opts.reference || "") + '"></label>' +
    '<label class="ios-field"><span>Currency</span><input name="currency" value="' + esc(currency) + '" readonly></label>' +
    '<label class="ios-field"><span>Tax</span><select name="tax_mode"><option>Tax exclusive</option><option>Tax inclusive</option><option>No tax</option></select></label>' +
    "</div>" +
    (opts.titleSummary
      ? '<label class="ios-field" style="margin-bottom:12px"><span>Title & summary</span><textarea name="memo" rows="2" placeholder="Add a title and summary">' + esc(opts.memo || "") + "</textarea></label>"
      : '<label class="ios-field" style="margin-bottom:12px"><span>Memo</span><input name="memo" value="' + esc(opts.memo || "") + '"></label>') +
    '<div class="ios-lines"><table><thead><tr><th>Item</th><th>Description</th><th>Qty</th><th>Price</th><th>Disc %</th><th>Account</th><th>Tax rate</th><th>Tax amount</th><th>Amount</th><th></th></tr></thead><tbody id="iosLineBody">' +
    (opts.lines && opts.lines.length ? opts.lines.map(iosLineRow).join("") : iosLineRow({})) +
    "</tbody></table></div>" +
    '<div class="ios-line-tools"><button type="button" class="btn" id="iosAddLine">Add row</button>' +
    '<button type="button" class="btn" id="iosColsBtn" title="Column info">Columns</button>' +
    '<button type="button" class="btn" id="iosFilesBtn">Files</button></div>' +
    '<div class="ios-totals"><div><span>Subtotal</span><strong data-ios-subtotal>0.00</strong></div>' +
    '<div><span>Total tax</span><strong data-ios-tax>0.00</strong></div>' +
    '<div class="grand"><span>Total</span><strong data-ios-total>0.00</strong></div></div>' +
    (opts.terms ? '<label class="ios-field" style="margin-bottom:16px"><span>Terms</span><textarea name="terms" rows="3" placeholder="Payment terms">' + esc(opts.terms || "") + "</textarea></label>" : "") +
    '<p class="ios-note">' + esc(opts.note || "Save creates a draft. Approve posts the journal when the backend supports it.") + "</p>" +
    "</form>";
}
function wireIosDocForm(root, handlers) {
  const form = root.querySelector("#iosDocForm");
  const body = root.querySelector("#iosLineBody");
  const recalc = () => iosRecalcLines(form);
  root.querySelector("#iosAddLine")?.addEventListener("click", () => {
    body.insertAdjacentHTML("beforeend", iosLineRow({}));
    recalc();
  });
  form.addEventListener("input", (ev) => {
    if (ev.target.closest(".ios-line-row")) recalc();
  });
  form.addEventListener("click", (ev) => {
    const rm = ev.target.closest("[data-remove-ios-line]");
    if (!rm) return;
    const rows = body.querySelectorAll(".ios-line-row");
    if (rows.length <= 1) return;
    rm.closest(".ios-line-row").remove();
    recalc();
  });
  root.querySelector("#iosColsBtn")?.addEventListener("click", () => {
    showNotice("Showing Item, Description, Qty, Price, Discount, Account, Tax rate, Tax amount, Amount.", true);
  });
  root.querySelector("#iosFilesBtn")?.addEventListener("click", () => {
    showNotice("File attachments on invoices are not available yet. Use Documents under Accounting.", false);
  });
  recalc();
  if (handlers?.onPreview) root.querySelector("[data-ios-preview]")?.addEventListener("click", handlers.onPreview);
  if (handlers?.onSave) root.querySelector("[data-ios-save]")?.addEventListener("click", handlers.onSave);
  if (handlers?.onApprove) root.querySelector("[data-ios-approve]")?.addEventListener("click", handlers.onApprove);
}

async function renderNewInvoicePage(client) {
  const currency = iosSalesCurrency(client);
  const actions =
    '<button type="button" class="btn" data-ios-preview="1">Preview</button>' +
    '<button type="button" class="btn" data-ios-save="1">Save</button>' +
    '<button type="button" class="btn primary" data-ios-approve="1">Approve</button>';
  const main = document.getElementById("main");
  main.innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Sales overview", jump: "sales_overview" }, { label: "Invoices", jump: "invoices" }, { label: "New invoice" }]) +
    iosTitle("New invoice", { text: "Draft", cls: "draft" }, actions) +
    iosDocFormShell({ currency, numberLabel: "Invoice number", note: "Save keeps a draft. Approve issues the invoice and posts Accounts receivable." }) +
    "</div>";
  const root = main;
  async function saveDraft(thenIssue) {
    const form = root.querySelector("#iosDocForm");
    const fd = new FormData(form);
    const lines = iosReadLines(form).map((l) => ({ description: l.description, account: l.account, amount: l.amount, tax_rate_id: l.tax_rate_id || undefined, tax_amount: l.tax_amount || 0 }));
    if (!fd.get("contact")) { showNotice("Choose a contact.", false); return; }
    if (!lines.length) { showNotice("Add at least one line with description, account and amount.", false); return; }
    const payload = {
      client,
      customer: String(fd.get("contact")),
      date: String(fd.get("date")),
      due_date: String(fd.get("due_date") || "") || undefined,
      memo: [fd.get("reference"), fd.get("memo")].filter(Boolean).join(" · ") || undefined,
      tax_mode: String(fd.get("tax_mode") || "none"),
      lines,
    };
    const number = String(fd.get("number") || "").trim();
    if (number) payload.number = number;
    try {
      const saved = await apiWrite("draft_invoice", payload);
      const no = saved?.number || number;
      if (thenIssue) {
        if (!confirm("Approve and issue " + no + "? This posts the journal entry.")) return;
        await apiWrite("issue_invoice", { client, number: no });
        showNotice("Invoice " + no + " issued.", true);
      } else {
        showNotice("Draft invoice " + (no || "") + " saved.", true);
      }
      __jbInvStatus = thenIssue ? "awaiting_payment" : "draft";
      selectTab("invoices");
    } catch (e) { showNotice(e.message || String(e), false); }
  }
  wireIosDocForm(root, {});
  jbPopulateDocTax(root, "invoice");
  root.querySelector("[data-ios-preview]")?.addEventListener("click", () => {
    const form = root.querySelector("#iosDocForm");
    const lines = iosReadLines(form);
    const total = lines.reduce((s, l) => s + l.amount, 0);
    showNotice("Preview total " + moneyText(currency, total) + " · PDF preview is not available yet.", true);
  });
  root.querySelector("[data-ios-save]")?.addEventListener("click", () => saveDraft(false));
  root.querySelector("[data-ios-approve]")?.addEventListener("click", () => saveDraft(true));
}

async function renderNewCreditNotePage(client) {
  const currency = iosSalesCurrency(client);
  const actions = '<button type="button" class="btn" data-jump="credit_notes_sales">View credit notes</button><button type="button" class="btn" data-ios-save="1">Save</button><button type="button" class="btn primary" data-ios-approve="1">Approve</button>';
  const main = document.getElementById("main");
  main.innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Sales overview", jump: "sales_overview" }, { label: "Invoices", jump: "invoices" }, { label: "New credit note" }]) +
    iosTitle("New credit note", { text: "Draft", cls: "draft" }, actions) +
    iosDocFormShell({ currency, numberLabel: "Credit note number", due: "", note: "Save creates a draft credit note. Approve issues it when ready." }) +
    "</div>";
  async function save(issue) {
    const form = main.querySelector("#iosDocForm");
    const fd = new FormData(form);
    const lines = iosReadLines(form).map((l) => ({ description: l.description, account: l.account, amount: l.amount }));
    if (!fd.get("contact") || !lines.length) { showNotice("Contact and at least one line are required.", false); return; }
    try {
      const saved = await apiWrite("draft_credit_note", { client, kind: "sales", contact: String(fd.get("contact")), date: String(fd.get("date")), lines });
      const no = saved?.number;
      if (issue && no) {
        await apiWrite("issue_credit_note", { client, number: no, kind: "sales" });
        showNotice("Credit note issued.", true);
      } else showNotice("Draft credit note saved.", true);
      selectTab("credit_notes_sales");
    } catch (e) { showNotice(e.message || String(e), false); }
  }
  wireIosDocForm(main, {});
  main.querySelector("[data-ios-save]")?.addEventListener("click", () => save(false));
  main.querySelector("[data-ios-approve]")?.addEventListener("click", () => save(true));
}

async function renderNewQuotePage(client) {
  const currency = iosSalesCurrency(client);
  const actions = '<button type="button" class="btn" data-ios-save="1">Save</button><button type="button" class="btn primary" data-ios-send="1">Send</button>';
  const main = document.getElementById("main");
  main.innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Sales overview", jump: "sales_overview" }, { label: "Quotes", jump: "quotes" }, { label: "New quote" }]) +
    iosTitle("New quote", { text: "Draft", cls: "draft" }, actions) +
    iosDocFormShell({ currency, numberLabel: "Quote number", kind: "quote", titleSummary: true, terms: "", note: "Save keeps a draft quote. Send marks it as sent in the books (email delivery is not connected)." }) +
    "</div>";
  async function save(send) {
    const form = main.querySelector("#iosDocForm");
    const fd = new FormData(form);
    const lines = iosReadLines(form).map((l) => ({ description: l.description, account: l.account || "4000", amount: l.amount }));
    if (!fd.get("contact") || !lines.length) { showNotice("Contact and at least one line are required.", false); return; }
    try {
      const saved = await apiWrite("draft_quote", {
        client,
        contact: String(fd.get("contact")),
        date: String(fd.get("date")),
        expiry_date: String(fd.get("expiry_date") || "") || undefined,
        memo: String(fd.get("memo") || fd.get("reference") || ""),
        lines,
      });
      const no = saved?.number;
      if (send && no) {
        await apiWrite("update_quote_status", { client, number: no, status: "sent" });
        showNotice("Quote marked as sent. Email delivery is not connected.", true);
      } else showNotice("Draft quote saved.", true);
      selectTab("quotes");
    } catch (e) { showNotice(e.message || String(e), false); }
  }
  wireIosDocForm(main, {});
  main.querySelector("[data-ios-save]")?.addEventListener("click", () => save(false));
  main.querySelector("[data-ios-send]")?.addEventListener("click", () => save(true));
}

async function renderNewRepeatingInvoicePage(client) {
  const currency = iosSalesCurrency(client);
  const actions = '<button type="button" class="btn" data-jump="repeating_invoices">Cancel</button><button type="button" class="btn primary" data-ios-save="1">Save</button>';
  const main = document.getElementById("main");
  main.innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Sales overview", jump: "sales_overview" }, { label: "Invoices", jump: "invoices" }, { label: "New repeating invoice" }]) +
    iosTitle("New repeating invoice", null, actions) +
    '<div class="ios-form-card" style="margin-bottom:14px"><div class="ios-form-grid">' +
    '<label class="ios-field"><span>Repeat every</span><input id="repEvery" type="number" min="1" value="1"></label>' +
    '<label class="ios-field"><span>Unit</span><select id="repUnit"><option value="month">Month(s)</option><option value="week">Week(s)</option><option value="day">Day(s)</option><option value="year">Year(s)</option></select></label>' +
    '<label class="ios-field"><span>Next invoice date</span><input id="repNext" type="date" lang="en-CA" value="' + esc(todayHK()) + '"></label>' +
    '<label class="ios-field"><span>End date (optional)</span><input id="repEnd" type="date" lang="en-CA"></label>' +
    '<label class="ios-field"><span>Save mode</span><select id="repMode"><option value="draft">Save as draft</option><option value="approve">Approve for sending</option></select></label>' +
    '</div><p class="ios-note">Schedules are stored in JournalBot. Automatic email sending is not connected.</p></div>' +
    iosDocFormShell({ currency, numberLabel: "Reference name", note: "The schedule stores contact and totals for the next run." }) +
    "</div>";
  wireIosDocForm(main, {});
  main.querySelector("[data-ios-save]")?.addEventListener("click", async () => {
    const form = main.querySelector("#iosDocForm");
    const fd = new FormData(form);
    const lines = iosReadLines(form);
    const name = String(fd.get("number") || fd.get("contact") || "Repeating invoice").trim();
    try {
      await apiWrite("add_repeating", {
        client,
        kind: "invoice",
        name,
        every_n: Number(document.getElementById("repEvery").value || 1),
        unit: document.getElementById("repUnit").value,
        next_date: document.getElementById("repNext").value,
        payload: {
          contact: fd.get("contact"),
          end_date: document.getElementById("repEnd").value || null,
          mode: document.getElementById("repMode").value,
          lines,
        },
      });
      showNotice("Repeating invoice schedule saved.", true);
      selectTab("repeating_invoices");
    } catch (e) { showNotice(e.message || String(e), false); }
  });
}

async function renderQuotes(client) {
  const rows = await api("list_quotes", { client }).catch(() => []);
  const currency = iosSalesCurrency(client);
  const status = __jbQuoteStatus || "all";
  const counts = {
    all: rows.length,
    draft: rows.filter((q) => q.status === "draft").length,
    sent: rows.filter((q) => q.status === "sent").length,
    declined: rows.filter((q) => q.status === "declined").length,
    accepted: rows.filter((q) => q.status === "accepted").length,
    invoiced: rows.filter((q) => q.status === "invoiced").length,
  };
  let list = rows;
  if (status !== "all") list = rows.filter((q) => q.status === status);
  const seg = iosSegment([
    { id: "all", label: "All", count: counts.all },
    { id: "draft", label: "Draft", count: counts.draft },
    { id: "sent", label: "Sent", count: counts.sent },
    { id: "declined", label: "Declined", count: counts.declined },
    { id: "accepted", label: "Accepted", count: counts.accepted },
    { id: "invoiced", label: "Invoiced", count: counts.invoiced },
  ], status, "data-quote-seg");
  let body;
  if (!list.length) {
    body = '<div class="ios-card">' + iosEmpty("Start creating quotes", "Select New quote to outline estimated costs for your customers.", '<button type="button" class="btn primary" data-jump="new_quote">New quote</button>') + "</div>";
  } else {
    body = '<div class="ios-search"><input id="quoteSearch" type="search" placeholder="Enter a contact, amount, reference or quote number"></div>' +
      '<div class="ios-table-wrap"><table><thead><tr><th>Number</th><th>Contact</th><th>Date</th><th>Status</th><th class="num">Total</th><th></th></tr></thead><tbody>' +
      list.map((q) => '<tr data-q-search="' + esc([q.number, q.contact, q.memo, q.total].join(" ").toLowerCase()) + '"><td><strong>' + esc(q.number) + '</strong></td><td>' + esc(q.contact || "") + '</td><td>' + esc(q.date || "") + '</td><td><span class="ios-badge' + (q.status === "draft" ? " draft" : "") + '">' + esc(q.status) + '</span></td><td class="num">' + moneyText(q.currency || currency, q.total) + '</td><td><div class="row-actions">' +
      (q.status === "draft" ? '<button type="button" class="btn small" data-quote-status="' + esc(q.number) + '" data-status="sent">Mark sent</button>' : "") +
      (q.status === "sent" || q.status === "draft" ? '<button type="button" class="btn small primary" data-quote-status="' + esc(q.number) + '" data-status="accepted">Accept</button>' : "") +
      "</div></td></tr>").join("") + "</tbody></table></div>";
  }
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Sales overview", jump: "sales_overview" }, { label: "Quotes" }]) +
    iosTitle("Quotes", null, '<button type="button" class="btn primary" data-jump="new_quote">New quote</button>') +
    seg + body + "</div>";
  document.querySelectorAll("[data-quote-seg]").forEach((btn) => {
    btn.addEventListener("click", () => { __jbQuoteStatus = btn.getAttribute("data-quote-seg"); render(); });
  });
  const search = document.getElementById("quoteSearch");
  search?.addEventListener("input", () => {
    const q = search.value.trim().toLowerCase();
    document.querySelectorAll("[data-q-search]").forEach((row) => { row.hidden = q && !row.getAttribute("data-q-search").includes(q); });
  });
}

async function renderProducts(client) {
  const rows = await api("list_products", { client }).catch(() => []);
  const actions = '<button type="button" class="btn" data-ios-noop="import-products">Import</button><button type="button" class="btn" data-ios-noop="export-products">Export</button><button type="button" class="btn primary" data-crud="new-product">New item</button>';
  let body;
  if (!rows.length) {
    body = '<div class="ios-card">' + iosEmpty("Save time creating invoices", "Add products and services you buy and sell to your invoices, quotes and other documents.", '<button type="button" class="btn primary" data-crud="new-product">New item</button>') + "</div>";
  } else {
    body = '<div class="ios-search"><input id="productSearch" type="search" placeholder="Search"></div><div class="ios-table-wrap"><table><thead><tr><th>Code</th><th>Name</th><th>Type</th><th class="num">Sales price</th><th class="num">Purchase price</th></tr></thead><tbody>' +
      rows.map((p) => '<tr data-p-search="' + esc([p.code, p.name].join(" ").toLowerCase()) + '"><td>' + esc(p.code) + '</td><td>' + esc(p.name) + '</td><td>' + esc(p.kind || "") + '</td><td class="num">' + fmt(p.sales_price) + '</td><td class="num">' + fmt(p.purchase_price) + '</td></tr>').join("") +
      "</tbody></table></div>";
  }
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Sales overview", jump: "sales_overview" }, { label: "Products and services" }]) +
    iosTitle("Products and services", null, actions) + body + "</div>";
  document.getElementById("productSearch")?.addEventListener("input", (ev) => {
    const q = ev.target.value.trim().toLowerCase();
    document.querySelectorAll("[data-p-search]").forEach((row) => { row.hidden = q && !row.getAttribute("data-p-search").includes(q); });
  });
}

async function renderCreditNotes(client, kind) {
  const rows = await api("list_credit_notes", { client, kind }).catch(() => []);
  const currency = iosSalesCurrency(client);
  const title = kind === "sales" ? "Credit notes" : "Purchase credit notes";
  const actions = kind === "sales"
    ? '<button type="button" class="btn primary" data-jump="new_credit_note">New credit note</button>'
    : '<button type="button" class="btn primary" data-crud="new-credit-note" data-kind="purchase">New credit note</button>';
  let body;
  if (!rows.length) {
    body = '<div class="ios-card">' + iosEmpty("No credit notes yet", "Create a credit note when you need to refund or adjust a sale.", actions) + "</div>";
  } else {
    body = '<div class="ios-table-wrap"><table><thead><tr><th>Number</th><th>Contact</th><th>Date</th><th>Status</th><th class="num">Total</th><th></th></tr></thead><tbody>' +
      rows.map((q) => "<tr><td><strong>" + esc(q.number) + "</strong></td><td>" + esc(q.contact || "") + "</td><td>" + esc(q.date || "") + '</td><td><span class="ios-badge' + (q.status === "draft" ? " draft" : "") + '">' + esc(q.status) + '</span></td><td class="num">' + moneyText(q.currency || currency, q.total) + "</td><td>" +
        (q.status === "draft" ? '<button type="button" class="btn small primary" data-issue-cn="' + esc(q.number) + '" data-kind="' + kind + '">Issue</button>' : "") +
        "</td></tr>").join("") + "</tbody></table></div>";
  }
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: kind === "sales" ? "Sales overview" : "Purchases overview", jump: kind === "sales" ? "sales_overview" : "purchases_overview" }, { label: title }]) +
    iosTitle(title, null, actions) + body + "</div>";
}

async function renderContactsPage(client, type) {
  let rows;
  if (type === "archived") rows = await api("list_archived_contacts", { client }).catch(() => []);
  else {
    rows = await api("list_contacts", { client, ...(type && type !== "all" ? { type } : {}) }).catch(() => []);
    const archived = new Set((await api("list_archived_contacts", { client }).catch(() => [])).map((r) => r.id));
    rows = rows.filter((r) => !archived.has(r.id));
  }
  const title = type === "customer" ? "Customers" : type === "supplier" ? "Suppliers" : type === "archived" ? "Archived contacts" : "All contacts";
  const actions = type === "archived" ? "" : '<button type="button" class="btn primary" data-crud="add-contact" data-type="' + (type === "supplier" ? "supplier" : "customer") + '">New contact</button>';
  const crumb = type === "customer"
    ? iosCrumb([{ label: "Sales overview", jump: "sales_overview" }, { label: "Customers" }])
    : "";
  let body;
  if (!rows.length) {
    body = '<div class="ios-card">' + iosEmpty(type === "customer" ? "No customers yet" : "No contacts yet", "Add a contact to use on invoices, bills and quotes.", actions) + "</div>";
  } else {
    body = '<div class="ios-search"><input id="contactSearch" type="search" placeholder="Search for a contact"></div><div class="ios-table-wrap"><table><thead><tr><th>Name</th><th>Type</th><th></th></tr></thead><tbody>' +
      rows.map((r) => '<tr data-c-search="' + esc(String(r.name || "").toLowerCase()) + '"><td><strong>' + esc(r.name) + '</strong></td><td>' + esc(r.type) + '</td><td>' +
        (type === "archived"
          ? '<button type="button" class="btn small" data-archive-contact="' + r.id + '" data-archived="0">Restore</button>'
          : '<button type="button" class="btn small" data-archive-contact="' + r.id + '" data-archived="1">Archive</button>') +
        "</td></tr>").join("") + "</tbody></table></div>";
  }
  document.getElementById("main").innerHTML = '<div class="ios-sales">' + crumb + iosTitle(title, null, actions) + body + "</div>";
  document.getElementById("contactSearch")?.addEventListener("input", (ev) => {
    const q = ev.target.value.trim().toLowerCase();
    document.querySelectorAll("[data-c-search]").forEach((row) => { row.hidden = q && !row.getAttribute("data-c-search").includes(q); });
  });
}

async function renderSalesStatements(client) {
  const ar = await api("receivables_ageing", { client, as_of: document.getElementById("to")?.value || todayHK() }).catch(() => ({ customers: [], currency: iosSalesCurrency(client) }));
  const currency = ar.currency || iosSalesCurrency(client);
  const rows = ar.customers || [];
  const filter = '<div class="ios-card" style="padding:14px 16px;margin-bottom:14px"><div class="ios-form-grid">' +
    '<label class="ios-field"><span>Statement type</span><select id="stmtType"><option>Activity</option><option>Outstanding</option></select></label>' +
    '<label class="ios-field"><span>From</span><input id="stmtFrom" type="date" lang="en-CA" value="' + esc(document.getElementById("from")?.value || "") + '"></label>' +
    '<label class="ios-field"><span>To</span><input id="stmtTo" type="date" lang="en-CA" value="' + esc(document.getElementById("to")?.value || todayHK()) + '"></label>' +
    '<label class="ios-field"><span>Filter by</span><input id="stmtFilter" placeholder="Contact, email or address"></label></div>' +
    '<div class="ios-actions" style="margin-top:10px"><button type="button" class="btn primary" id="stmtUpdate">Update</button>' +
    '<button type="button" class="btn" data-ios-noop="print-statements">Print</button>' +
    '<button type="button" class="btn" data-ios-noop="email-statements">Email</button></div>' +
    '<p class="ios-note" style="margin-top:10px">Email and print send from your device later. Balances below come from aged receivables.</p></div>';
  const body = rows.length
    ? '<div class="ios-table-wrap"><table><thead><tr><th>Name</th><th class="num">Outstanding</th><th class="num">Overdue</th></tr></thead><tbody>' +
      rows.map((c) => "<tr><td>" + esc(c.name || c.customer || "") + '</td><td class="num">' + moneyText(currency, c.total) + '</td><td class="num">' + moneyText(currency, c.over_90 || c.overdue || 0) + "</td></tr>").join("") +
      "</tbody></table></div>"
    : '<div class="ios-card">' + iosEmpty("No statement rows", "Customers with outstanding invoices will appear here.") + "</div>";
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Sales overview", jump: "sales_overview" }, { label: "Statements" }]) +
    iosTitle("Statements", null, "") + filter + body + "</div>";
  document.getElementById("stmtUpdate")?.addEventListener("click", () => render());
}

async function renderOnlinePaymentsSales(client) {
  const currency = iosSalesCurrency(client);
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Sales overview", jump: "sales_overview" }, { label: "Online payments" }]) +
    iosTitle("Online payments", null, "") +
    '<div class="ios-grid-2">' +
    iosCard("Status", '<div class="widget-metrics"><div><strong>' + moneyText(currency, 0) + '</strong><span>Total balance</span></div><div><strong>' + moneyText(currency, 0) + '</strong><span>Available to pay out</span></div></div><p class="ios-note">No Stripe (or other) provider is connected. Customers cannot pay invoices online yet. Record payments manually from an issued invoice.</p><p class="page-actions"><button type="button" class="btn" data-ios-noop="stripe">Start with Stripe</button></p>') +
    iosCard("Supported methods", '<p class="ios-note">When a provider is connected, card brands and wallets will show here. JournalBot will not pretend a payout succeeded.</p>') +
    "</div></div>";
}

async function renderImportInvoices(client) {
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Sales overview", jump: "sales_overview" }, { label: "Invoices", jump: "invoices" }, { label: "Import" }]) +
    iosTitle("Import invoices", null, "") +
    '<div class="ios-card"><div class="ios-card-b" style="padding-top:16px">' +
    iosEmpty("Import is not connected yet", "You will be able to upload a CSV of draft invoices here. Nothing has been imported.") +
    '<div class="ios-actions" style="justify-content:center"><button type="button" class="btn" data-ios-noop="choose-csv">Choose CSV</button><button type="button" class="btn" data-jump="invoices">Back to invoices</button></div>' +
    "</div></div></div>";
}

async function renderInvoiceReminders(client) {
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Sales overview", jump: "sales_overview" }, { label: "Invoices", jump: "invoices" }, { label: "Invoice reminders" }]) +
    iosTitle("Invoice reminders", { text: "Off", cls: "draft" }, '<button type="button" class="btn primary" data-ios-noop="enable-reminders">Turn on</button>') +
    '<div class="ios-card"><div class="ios-list-btn" style="border-top:0"><span><strong>Automatic reminders</strong><br><span class="ios-note">Email reminders are not sent from JournalBot yet.</span></span><span class="ios-badge draft">Off</span></div>' +
    '<div class="ios-list-btn"><span><strong>First reminder</strong><br><span class="ios-note">7 days after due date</span></span><span class="chev">›</span></div>' +
    '<div class="ios-list-btn"><span><strong>Second reminder</strong><br><span class="ios-note">14 days after due date</span></span><span class="chev">›</span></div>' +
    '<div class="ios-list-btn"><span><strong>Final reminder</strong><br><span class="ios-note">21 days after due date</span></span><span class="chev">›</span></div>' +
    "</div></div>";
}

async function renderSalesPreferences(client) {
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Settings", jump: "settings_hub" }, { label: "Sales settings" }]) +
    iosTitle("Sales settings", null, "") +
    '<div class="ios-card">' +
    '<button type="button" class="ios-list-btn" data-jump="invoice_settings" style="border-top:0"><span><strong>Invoice settings</strong><br><span class="ios-note">Number prefixes and defaults</span></span><span class="chev">›</span></button>' +
    '<button type="button" class="ios-list-btn" data-jump="online_payments"><span><strong>Online payments</strong><br><span class="ios-note">Payment options status</span></span><span class="chev">›</span></button>' +
    '<button type="button" class="ios-list-btn" data-jump="invoice_reminders"><span><strong>Invoice reminders</strong><br><span class="ios-note">Automatic reminder schedule</span></span><span class="chev">›</span></button>' +
    "</div></div>";
}

async function renderRepeatingInvoicesSales(client) {
  const rows = await api("list_repeating", { client, kind: "invoice" }).catch(() => []);
  const actions = '<button type="button" class="btn primary" data-jump="new_repeating_invoice">New repeating invoice</button>';
  const body = rows.length
    ? '<div class="ios-table-wrap"><table><thead><tr><th>Name</th><th>Every</th><th>Next</th></tr></thead><tbody>' +
      rows.map((r) => "<tr><td>" + esc(r.name) + "</td><td>" + esc(r.every_n + " " + r.unit) + "</td><td>" + esc(r.next_date) + "</td></tr>").join("") +
      "</tbody></table></div>"
    : '<div class="ios-card">' + iosEmpty("No repeating invoices", "Schedule invoices that go out on a cycle.", actions) + "</div>";
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Sales overview", jump: "sales_overview" }, { label: "Repeating invoices" }]) +
    iosTitle("Repeating invoices", null, actions) + body + "</div>";
}

const _xeroHandleTabSales = typeof xeroHandleTab === "function" ? xeroHandleTab : null;
xeroHandleTab = async function xeroHandleTab(client) {
  const pageTitleEl = document.getElementById("pageTitle");
  if (pageTitleEl) { pageTitleEl.hidden = true; pageTitleEl.textContent = ""; }
  const salesTabs = new Set(["sales_overview","invoices","new_invoice","new_credit_note","new_quote","new_repeating_invoice","quotes","products","credit_notes_sales","customers","statements","online_payments","import_invoices","invoice_reminders","sales_preferences","repeating_invoices"]);
  const filters = document.querySelector(".page-filters");
  if (filters) filters.style.display = salesTabs.has(tab) ? "none" : "";
  if (tab === "sales_overview") return renderSalesOverview(client);
  if (tab === "invoices") return renderInvoicesSales(client);
  if (tab === "new_invoice") return renderNewInvoicePage(client);
  if (tab === "new_credit_note") return renderNewCreditNotePage(client);
  if (tab === "new_quote") return renderNewQuotePage(client);
  if (tab === "new_repeating_invoice") return renderNewRepeatingInvoicePage(client);
  if (tab === "quotes") return renderQuotes(client);
  if (tab === "products") return renderProducts(client);
  if (tab === "credit_notes_sales") return renderCreditNotes(client, "sales");
  if (tab === "credit_notes_purchase") return renderCreditNotes(client, "purchase");
  if (tab === "customers") return renderContactsPage(client, "customer");
  if (tab === "suppliers") return renderContactsPage(client, "supplier");
  if (tab === "contacts_all") return renderContactsPage(client, "all");
  if (tab === "contacts_archived") return renderContactsPage(client, "archived");
  if (tab === "statements") return renderSalesStatements(client);
  if (tab === "online_payments") return renderOnlinePaymentsSales(client);
  if (tab === "import_invoices") return renderImportInvoices(client);
  if (tab === "invoice_reminders") return renderInvoiceReminders(client);
  if (tab === "sales_preferences") return renderSalesPreferences(client);
  if (tab === "repeating_invoices") return renderRepeatingInvoicesSales(client);
  if (_xeroHandleTabSales) return _xeroHandleTabSales(client);
  return false;
};

document.addEventListener("keydown", (ev) => {
  if (ev.key !== "Escape") return;
  const nm = document.getElementById("invNewMenu");
  if (nm && !nm.hidden) {
    nm.hidden = true;
    const nb = document.getElementById("invNewBtn");
    nb?.setAttribute("aria-expanded", "false");
    nb?.focus();
  }
});
document.addEventListener("click", (ev) => {
  const invNew = ev.target.closest("#invNewMenu");
  if (!invNew && !ev.target.closest("#invNewBtn")) {
    const nm = document.getElementById("invNewMenu");
    if (nm && !nm.hidden) { nm.hidden = true; document.getElementById("invNewBtn")?.setAttribute("aria-expanded", "false"); }
  }
  const create = ev.target.closest("#salesCreateMenu");
  if (!create && !ev.target.closest("#salesCreateBtn")) {
    const m = document.getElementById("salesCreateMenu");
    if (m) m.hidden = true;
  }
  const filt = ev.target.closest("[data-inv-filter]");
  if (filt) {
    __jbInvStatus = filt.getAttribute("data-inv-filter") || "all";
  }
  const noop = ev.target.closest("[data-ios-noop]");
  if (noop) {
    ev.preventDefault();
    const kind = noop.getAttribute("data-ios-noop");
    const messages = {
      "stripe": "Stripe is not connected. Online payments stay off until a provider is added.",
      "choose-csv": "CSV import is not available yet. No file was uploaded.",
      "enable-reminders": "Automatic email reminders are not sent from JournalBot yet.",
      "print-statements": "Print is not hooked up yet. You can screenshot or export later.",
      "email-statements": "Email sending is not connected. No statement was emailed.",
      "import-products": "Product import is not available yet.",
      "export-products": "Product export is not available yet.",
    };
    showNotice(messages[kind] || "This action is not available yet.", false);
    return;
  }
  const exp = ev.target.closest('[data-ios-export="invoices"]');
  if (exp) {
    ev.preventDefault();
    showNotice("Export downloads are not available yet.", false);
  }
}, true);

document.addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-crud]");
  if (!b) return;
  const act = b.dataset.crud;
  if (act === "new-invoice") {
    ev.preventDefault();
    ev.stopImmediatePropagation();
    selectTab("new_invoice");
    return;
  }
  if (act === "new-quote") {
    ev.preventDefault();
    ev.stopImmediatePropagation();
    selectTab("new_quote");
    return;
  }
  if (act === "new-credit-note" && (b.dataset.kind || "sales") === "sales") {
    ev.preventDefault();
    ev.stopImmediatePropagation();
    selectTab("new_credit_note");
    return;
  }
  if (act === "new-repeating" && (b.dataset.kind || "invoice") === "invoice") {
    ev.preventDefault();
    ev.stopImmediatePropagation();
    selectTab("new_repeating_invoice");
  }
}, true);

// Enhance settings hub Sales section when it renders
const _renderSettingsHub = typeof renderSettingsHub === "function" ? renderSettingsHub : null;
if (_renderSettingsHub) {
  renderSettingsHub = async function renderSettingsHub() {
    await _renderSettingsHub();
    const salesGroup = document.querySelector(".settings-group h2");
    // append sales preferences link if missing
    const hub = document.querySelector(".settings-hub");
    if (!hub || hub.querySelector('[data-jump="sales_preferences"]')) return;
    const groups = [...hub.querySelectorAll(".settings-group")];
    const sales = groups.find((g) => /Sales/i.test(g.querySelector("h2")?.textContent || ""));
    if (sales) {
      sales.insertAdjacentHTML("beforeend",
        '<button type="button" data-jump="invoice_reminders"><strong>Invoice reminders</strong><span>Automatic reminder schedule</span></button>' +
        '<button type="button" data-jump="sales_preferences"><strong>Sales preferences</strong><span>Shortcuts for sales setup</span></button>');
    }
  };
}
