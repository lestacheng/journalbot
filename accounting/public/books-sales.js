// JournalBot Sales — JournalBot page layouts with iOS / iPad styling (theme accent)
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
let __jbRepeatingSearch = "";
let __jbRepeatingStatus = "all";
let __jbCreditSearch = "";
let __jbCreditStatus = "all";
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
  const mainIds = ["home","sales","purchases","reporting","accounting","tax","files","contacts","projects","clients","chat"];
  nav.innerHTML = sections.filter((s) => mainIds.includes(s.id)).map((section) => {
    const on = activeSection === section.id ? " on" : "";
    // Sales dropdown standard menu: seven items only. Other sales pages stay registered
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

function invoiceSectionTabs(active) {
  return '<nav class="ios-invoice-tabs" aria-label="Invoice pages">' + [
    ["invoices", "Invoice"], ["repeating_invoices", "Repeating invoice"], ["credit_notes_sales", "Credit note"],
  ].map(([tabId, label]) => '<button type="button" class="ios-invoice-tab' + (active === tabId ? ' active' : '') + '" data-jump="' + tabId + '"' + (active === tabId ? ' aria-current="page"' : '') + '>' + label + '</button>').join('') + '</nav>';
}
function invoiceCommonActions() {
  return '<div class="ios-actions ios-inv-actions"><button type="button" class="btn" data-jump="statements">Send statements</button><button type="button" class="btn" data-jump="invoice_reminders">Invoice reminders</button><button type="button" class="btn" data-jump="online_payments">Online payments</button></div>';
}

function invoiceListingToolbar(active, importAction, exportAction, newAction, extraMenuActions = "") {
  return '<div class="invoice-tabs-actions-row">' + invoiceSectionTabs(active) +
    '<div class="ios-actions ios-inv-title-actions"><div class="ios-popover ios-inv-new">' +
    '<button type="button" class="btn" data-invoice-more aria-haspopup="menu" aria-expanded="false" aria-label="More actions">⋮</button>' +
    '<div class="ios-popover-menu" data-invoice-more-menu hidden>' + importAction + exportAction + extraMenuActions + '</div></div>' +
    '<button type="button" class="btn primary" ' + newAction + '>+ New</button></div></div>';
}

function wireInvoiceListingToolbar() {
  const moreButton = document.querySelector('[data-invoice-more]');
  moreButton?.addEventListener('click', event => {
    event.stopPropagation();
    const menu = document.querySelector('[data-invoice-more-menu]');
    if (!menu) return;
    menu.hidden = !menu.hidden;
    moreButton.setAttribute('aria-expanded', String(!menu.hidden));
  });
  document.querySelector('[data-invoice-more-menu]')?.addEventListener('click', () => {
    const menu = document.querySelector('[data-invoice-more-menu]');
    if (menu) menu.hidden = true;
    moreButton?.setAttribute('aria-expanded', 'false');
  });
  if (!window.__invoiceMoreOutsideClick) {
    window.__invoiceMoreOutsideClick = true;
    document.addEventListener('click', event => {
      const menu = document.querySelector('[data-invoice-more-menu]');
      const trigger = document.querySelector('[data-invoice-more]');
      if (!menu || menu.hidden || event.target.closest('[data-invoice-more-menu], [data-invoice-more]')) return;
      menu.hidden = true;
      trigger?.setAttribute('aria-expanded', 'false');
    });
  }
}

function invoiceFilterMarkup(id, searchId, status, statusOptions, query, placeholder) {
  return '<div class="ios-inv-filters"><label class="ios-inv-select"><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Status</span><select id="' + id + '" aria-label="Filter by status">' + statusOptions.map(o => '<option value="' + esc(o.id) + '"' + (o.id === status ? ' selected' : '') + '>' + esc(o.label) + ' (' + o.count + ')</option>').join('') + '</select><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></label><label class="ios-inv-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" id="' + searchId + '" aria-label="Search" placeholder="' + esc(placeholder) + '" autocomplete="off" value="' + esc(query) + '"></label></div>';
}

async function openRecordFiles(kind, record) {
  const client = clientId();
  const request = async (method, values) => {
    const params = { client, kind, record, ...values };
    const response = await fetch('/books/record-files' + (method === 'GET' ? '?' + new URLSearchParams(params) : ''), method === 'GET' ? {} : { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(params) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Unable to update supporting files');
    return data;
  };
  try {
    const data = await request('GET');
    const attachedIds = new Set(data.attached.map(f => f.id));
    const options = data.available.filter(f => !attachedIds.has(f.id));
    openCrudDialog('Supporting files', '<p class="dialog-sub">Files must first be uploaded to this client in Files.</p>' +
      (data.attached.length ? '<ul>' + data.attached.map(f => '<li><button type="button" class="btn" data-file-open="' + esc(f.id) + '" data-file-name="' + esc(f.name) + '" data-file-mime="' + esc(f.mime) + '">' + esc(f.name) + '</button> <button type="button" class="btn" data-unlink-record-file="' + esc(f.id) + '">Remove link</button></li>').join('') + '</ul>' : '<p>No supporting files linked.</p>') +
      (options.length ? '<label>Link a file <select id="recordFileSelect">' + options.map(f => '<option value="' + esc(f.id) + '">' + esc(f.name) + '</option>').join('') + '</select></label><button type="button" class="btn primary" id="recordFileLink">Link file</button>' : ''), false);
    const body = document.getElementById('booksDialogBody');
    body.querySelectorAll('[data-file-open]').forEach(button => button.addEventListener('click', () => openFilePreview(button)));
    body.querySelector('#recordFileLink')?.addEventListener('click', async () => {
      try { await request('POST', { file_id: body.querySelector('#recordFileSelect').value }); await openRecordFiles(kind, record); }
      catch (e) { showNotice(e.message, false); }
    });
    body.querySelectorAll('[data-unlink-record-file]').forEach(button => button.addEventListener('click', async () => {
      try { await request('DELETE', { file_id: button.dataset.unlinkRecordFile }); await openRecordFiles(kind, record); }
      catch (e) { showNotice(e.message, false); }
    }));
  } catch (e) { showNotice(e.message, false); }
}
document.addEventListener('click', event => {
  const button = event.target.closest('[data-record-files]');
  if (button) openRecordFiles(button.dataset.recordFiles, button.dataset.recordId);
});
async function openOverpaymentAllocations(kind, number, id, effectiveDate = todayHK()) {
  try {
    const client=clientId();
    const [overpayments, documents]=await Promise.all([api('list_overpayments',{client,kind}),api(kind==='invoice'?'list_invoices':'list_bills',{client})]);
    const over=overpayments.find(o=>o.id===Number(id));
    if (!over) throw new Error('Available overpayment not found.');
    const candidates=documents.filter(d=>d.status==='issued' && Number(d.outstanding)>0 && (kind==='invoice'?d.customer:d.supplier)===over.contact);
    const options=candidates.map(d=>'<option value="'+esc(d.number)+'">'+esc(d.number)+' · '+moneyText(d.currency,d.outstanding)+' outstanding</option>').join('');
    const history=over.allocations.length ? '<ul>'+over.allocations.map(a=>'<li>'+esc(a.document)+' · '+moneyText(over.currency,a.amount)+' · allocated '+esc(a.allocation_date)+(a.removal_date?' · removed '+esc(a.removal_date):' <button type="button" class="btn small" data-remove-overpayment="'+esc(a.id)+'">Remove</button>')+'</li>').join('')+'</ul>' : '<p>No allocations yet.</p>';
    const form=over.available>0 && candidates.length ? '<form id="overpaymentAllocationForm" class="form-grid">'+field(kind==='invoice'?'Invoice':'Bill','<select name="document">'+options+'</select>')+field('Amount',textInput('amount',over.available,'type="number" min="0.01" step="0.01" required'))+'<button type="submit" class="btn primary">Allocate overpayment</button></form>' : '<p>No eligible outstanding documents or no available overpayment.</p>';
    openCrudDialog('Overpayment · '+number,'<p>Available: '+moneyText(over.currency,over.available)+'</p>'+field('Effective date',dateInput('effective_date',effectiveDate))+'<p class="dialog-sub">The date applies to allocations and removals.</p>'+history+form,false);
    const body=document.getElementById('booksDialogBody');
    const execute=async(button,tool,values)=>{button.disabled=true; const date=body.querySelector('[name=effective_date]').value;try {await apiWrite(tool,{client,...values,date});await render();await openOverpaymentAllocations(kind,number,id,date);} catch(e){button.disabled=false;showNotice(e.message,false);}};
    body.querySelector('#overpaymentAllocationForm')?.addEventListener('submit',event=>{event.preventDefault();const fd=new FormData(event.currentTarget);execute(event.currentTarget.querySelector('[type=submit]'),'allocate_overpayment',{id,document:fd.get('document'),amount:Number(fd.get('amount'))});});
    body.querySelectorAll('[data-remove-overpayment]').forEach(button=>button.addEventListener('click',()=>execute(button,'remove_overpayment_allocation',{id:Number(button.dataset.removeOverpayment)})));
  } catch(e) {showNotice(e.message,false);}
}
async function openRecordHistory(kind, number) {
  try {
    const doc = await api(kind === 'invoice' ? 'get_invoice' : 'get_bill', { client: clientId(), number });
    const items = [];
    if (doc.journal_entry) items.push('Issued: journal #' + doc.journal_entry);
    for (const p of doc.payments || []) items.push('Payment ' + p.date + ': ' + (p.amount ?? 0) + ' ' + (doc.currency || '') + ' · journal #' + p.journal_entry + (p.reversed ? ' · reversed ' + (p.reversal_date || '') + (p.reversal_entry ? ' by journal #' + p.reversal_entry : '') : ''));
    for (const a of doc.credit_allocations || []) items.push('Credit ' + a.number + ': ' + a.amount + ' ' + (doc.currency || '') + ' allocated ' + a.allocation_date + (a.removal_date ? ' · removed ' + a.removal_date : ''));
    for (const a of doc.overpayment_allocations || []) items.push('Overpayment from ' + a.number + ': ' + a.amount + ' ' + (doc.currency || '') + ' allocated ' + a.allocation_date + (a.removal_date ? ' · removed ' + a.removal_date : ''));
    for (const a of doc.advance_allocations || []) items.push('Advance #' + a.advance_id + ': ' + a.amount + ' ' + (doc.currency || '') + ' allocated ' + a.allocation_date + (a.removal_date ? ' · removed ' + a.removal_date : ''));
    if (doc.void_date) items.push('Voided ' + doc.void_date + (doc.void_journal_entry ? ' · reversal journal #' + doc.void_journal_entry : ''));
    const response = await fetch('/books/document-history?' + new URLSearchParams({client:clientId(),kind,number}));
    if (!response.ok) throw new Error('Unable to load document history');
    const changes = await response.json();
    const history = changes.length ? '<h3>Recorded changes</h3><p class="dialog-sub">History begins when this feature was enabled. Times are UTC.</p><ul>' + changes.map(change => '<li>' + esc(change.created_at) + ' · ' + esc(change.actor_name || 'Unknown user') + ' · ' + esc(change.action.replaceAll('_', ' ')) + '<details><summary>View recorded values</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">' + esc(JSON.stringify({before:change.before_json ? JSON.parse(change.before_json) : null,after:JSON.parse(change.after_json)}, null, 2)) + '</pre></details></li>').join('') + '</ul>' : '<p>No recorded changes yet. Earlier activity may not have an attributed history.</p>';
    const reversible = doc.status === 'issued' ? (doc.payments || []).filter(p => !p.reversed) : [];
    const actions = reversible.length ? '<h3>Payments</h3>' + reversible.map(p => '<p>' + esc(p.date) + ' · ' + moneyText(doc.currency, p.amount) + (p.overpayment_id ? ' <button type="button" class="btn small" data-manage-overpayment="' + esc(p.overpayment_id) + '">Manage overpayment</button>' : '') + ' <button type="button" class="btn small" data-reverse-payment="' + esc(p.journal_entry) + '">Reverse payment</button></p>').join('') : '';
    openCrudDialog('History · ' + number, '<p>Status: ' + esc(doc.status) + '</p>' + (items.length ? '<ul>' + items.map(item => '<li>' + esc(item) + '</li>').join('') + '</ul>' : '<p>No posted activity yet.</p>') + actions + history, false);
    document.getElementById('booksDialogBody').querySelectorAll('[data-manage-overpayment]').forEach(button=>button.addEventListener('click',()=>openOverpaymentAllocations(kind,number,Number(button.dataset.manageOverpayment))));
    document.getElementById('booksDialogBody').querySelectorAll('[data-reverse-payment]').forEach(button => button.addEventListener('click', () => {
      const journalEntry = Number(button.dataset.reversePayment);
      openCrudDialog('Reverse payment · ' + number, '<p>Unmatch any linked bank statement before reversing this payment.</p><form id="reversePaymentForm" class="form-grid">' + field('Reversal date', dateInput('date', todayHK())) + field('Reason', textInput('reason', '', '')) + '<div class="form-actions"><button type="button" class="btn" data-crud-cancel="1">Cancel</button><button type="submit" class="btn primary">Reverse payment</button></div></form>');
      document.getElementById('reversePaymentForm').onsubmit = async event => {
        event.preventDefault(); const fd = new FormData(event.currentTarget); const submit = event.currentTarget.querySelector('[type=submit]'); submit.disabled = true;
        try { await apiWrite(kind === 'invoice' ? 'reverse_invoice_payment' : 'reverse_bill_payment', {client:clientId(), number, journal_entry:journalEntry, date:fd.get('date'), reason:fd.get('reason')}); await render(); await openRecordHistory(kind, number); showNotice('Payment reversed.', true); }
        catch (error) { submit.disabled = false; showNotice(error.message, false); }
      };
    }));
  } catch (e) { showNotice(e.message, false); }
}
document.addEventListener('click', event => {
  const button = event.target.closest('[data-record-history]');
  if (button) openRecordHistory(button.dataset.recordHistory, button.dataset.recordId);
});

let invoicePreviewVersion = 0;
let invoiceEditorVersion = 0;
async function openInvoiceEditor(number, editorKind = "invoice") {
  const isCreditNote = editorKind === "credit_note";
  const isRepeating = editorKind === "repeating_invoice";
  const isQuote = editorKind === "quote";
  const documentTitle = isCreditNote ? "Credit note" : isRepeating ? "Repeating invoice" : isQuote ? "Quote" : "Invoice";
  const client = clientId();
  const version = ++invoiceEditorVersion;
  const [settings, invoice, taxSettings] = await Promise.all([api('get_org_settings',{client}), number && isQuote ? api('list_quotes',{client}).then(items => { const q = items.find(item => item.number === number); if (!q) throw new Error('Quote not found'); return {...q, customer:q.contact}; }) : number && !isCreditNote && !isRepeating ? api('get_invoice',{client,number}) : Promise.resolve(null), api('get_tax_settings',{client}).catch(() => ({}))]);
  if (version !== invoiceEditorVersion) return;
  if (invoice && invoice.status !== 'draft') { showNotice('Only draft invoices can be edited.', false); return; }
  const taxRates = (!isCreditNote && (isQuote || taxSettings.tax_basis && taxSettings.tax_basis !== 'none' || invoice?.lines?.some(line => line.tax_rate_id || Number(line.tax_amount) > 0)) ? await api('list_tax_rates',{client}).catch(() => []) : []);
  if (version !== invoiceEditorVersion) return;
  const rates = (taxRates || []).filter(r => !r.kind || r.kind === 'both' || r.kind === 'sales' || r.kind === 'none');
  const rateOptions = (selected) => '<option value="0" data-rate="0">No tax</option>' + rates.map(r => '<option value="' + esc(r.id) + '" data-rate="' + esc(r.rate || 0) + '"' + (Number(selected) === Number(r.id) ? ' selected' : '') + (r.active === false && Number(selected) !== Number(r.id) ? ' disabled' : '') + '>' + esc(r.name) + (r.active === false ? ' (inactive)' : '') + ' (' + esc(r.rate || 0) + '%)</option>').join('');
  const saved = parseInvoiceTemplates(settings.invoice_templates);
  let template = saved.templates.find(t => t.id === saved.defaultId) || saved.templates[0] || {};
  let panel = document.getElementById('invoiceEditorPanel');
  if (!panel) {
    document.body.insertAdjacentHTML('beforeend','<div id="invoiceEditorOverlay" class="invoice-preview-overlay"></div><aside id="invoiceEditorPanel" class="invoice-preview-panel invoice-edit-panel" role="dialog" aria-label="Invoice editor" aria-hidden="true"><div class="invoice-preview-toolbar"></div><div class="invoice-preview-document"></div></aside>');
    panel = document.getElementById('invoiceEditorPanel');
  }
  panel.setAttribute('aria-label', documentTitle + ' editor');
  const toolbar = panel.querySelector('.invoice-preview-toolbar');
  const closeEditor = () => { invoiceEditorVersion++; panel.classList.remove('open'); panel.setAttribute('aria-hidden','true'); document.getElementById('invoiceEditorOverlay').classList.remove('open'); document.body.classList.remove('invoice-editor-open'); };
  toolbar.innerHTML = (saved.templates.length ? '<label class="invoice-template-picker"><span>Template</span><select id="invoiceTemplatePicker" aria-label="Apply invoice template">' + saved.templates.map(t => '<option value="' + esc(t.id) + '"' + (t.id === template.id ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('') + '</select></label>' : '<span></span>') + '<button type="button" class="invoice-preview-close" aria-label="Close invoice editor">×</button>';
  toolbar.querySelector('.invoice-preview-close').onclick = closeEditor;
  document.getElementById('invoiceEditorOverlay').onclick = closeEditor;
  const root = panel.querySelector('.invoice-preview-document');
  const row = (line = {}) => {
    const qty = Number(line.quantity) || 1, price = Number(line.unit_amount ?? line.amount ?? 0);
    const net = Number(line.amount ?? (qty * price));
    const taxCells = isCreditNote ? '' : '<td><select name="tax_rate" aria-label="Tax rate">' + rateOptions(line.tax_rate_id) + '</select></td><td><input name="tax_amount" type="number" min="0" step="0.01" aria-label="Tax amount" value="' + esc(line.tax_amount || 0) + '" readonly></td>';
    return '<tr><td><input name="description" required aria-label="Description" value="' + esc(line.description || '') + '"></td><td><input name="account" required aria-label="Account code" value="' + esc(String(line.account || line.account_code || '').split(' ')[0] || '4100') + '"></td><td><input name="quantity" type="number" min="0.001" step="0.001" required aria-label="Quantity" value="' + esc(qty) + '"></td><td><input name="unit_amount" type="number" min="0" step="0.01" required aria-label="Unit price" value="' + esc(price) + '"></td><td><input name="amount" type="number" min="0.01" step="0.01" required aria-label="Amount before tax" value="' + esc(net) + '" readonly></td>' + taxCells + '<td><button type="button" class="btn small" data-invoice-remove aria-label="Remove line">×</button></td></tr>';
  };
  root.classList.toggle('invoice-compact', template.layout === 'compact');
  const scheduleFields = isRepeating ? '<div class="ios-form-grid invoice-schedule-fields"><label class="ios-field"><span>Schedule name</span><input name="schedule_name" maxlength="120" placeholder="Monthly service invoice"></label><label class="ios-field"><span>Repeat every</span><input name="every_n" type="number" min="1" step="1" value="1" required></label><label class="ios-field"><span>Frequency</span><select name="repeat_unit"><option value="month">Month(s)</option><option value="week">Week(s)</option><option value="day">Day(s)</option><option value="year">Year(s)</option></select></label><label class="ios-field"><span>Next invoice date</span><input name="next_date" type="date" required value="' + esc(todayHK()) + '"></label><label class="ios-field"><span>End date</span><input name="end_date" type="date"></label><label class="ios-field"><span>Generated invoice mode</span><select name="repeat_mode"><option value="draft">Draft</option><option value="approve">Ready to approve</option></select></label></div>' : '';
  const dueField = isQuote ? '<label class="ios-field"><span>Expiry date</span><input type="date" name="expiry_date" value="' + esc(invoice?.expiry_date || '') + '"></label>' : !isCreditNote && !isRepeating ? '<label class="ios-field" data-invoice-due-field><span>Due date</span><input type="date" name="due_date" value="' + esc(invoice?.due_date || '') + '"></label>' : '';
  const numberField = isRepeating ? '' : '<label class="ios-field"><span>' + (isCreditNote ? 'Credit note number' : isQuote ? 'Quote number' : 'Invoice number') + '</span><input value="' + esc(number || 'Assigned when saved') + '" readonly></label>';
  const taxModeField = isCreditNote ? '' : '<label class="ios-field"><span>Tax mode</span><select name="tax_mode"><option value="exclusive">Tax exclusive</option><option value="inclusive">Tax inclusive</option><option value="none">No tax</option></select></label>';
  const lineHeaders = '<th>Description</th><th>Account</th><th>Qty</th><th>Unit price</th><th>Amount</th>' + (isCreditNote ? '' : '<th>Tax rate</th><th>Tax</th>') + '<th></th>';
  root.innerHTML = '<div class="invoice-editor-paper"><div class="invoice-editor-heading"><h2 data-invoice-title>' + esc(editorKind === 'invoice' ? (template.title || 'Invoice') : documentTitle) + '</h2><div class="invoice-editor-sender" style="text-align:right"><img data-invoice-logo alt="" style="max-width:130px;max-height:65px;object-fit:contain;display:' + (template.showLogo && siteSettings.logo ? 'inline-block' : 'none') + '" src="' + esc(siteSettings.logo || '') + '"><br><strong data-invoice-sender>' + esc(template.sender || settings.legal_name || siteSettings.name) + '</strong></div></div>' +
    '<form id="invoicePanelForm" class="form-grid">' + scheduleFields + '<div class="ios-form-grid"><label class="ios-field"><span>' + (isCreditNote ? 'Contact' : 'Bill to') + '</span><input name="customer" required value="' + esc(invoice?.customer || '') + '"></label><label class="ios-field"><span>Issue date</span><input type="date" name="date" required value="' + esc(invoice?.date || todayHK()) + '"></label>' + dueField + numberField + taxModeField + '</div>' +
    '<div style="overflow-x:auto"><table class="invoice-preview-table" data-invoice-lines-table style="border-top-color:' + esc(/^#[0-9a-f]{6}$/i.test(template.color || '') ? template.color : '#1677cf') + '"><thead><tr>' + lineHeaders + '</tr></thead><tbody id="invoicePanelLines">' + ((invoice?.lines?.length ? invoice.lines : [{}]).map(row).join('')) + '</tbody></table></div><div class="invoice-add-row"><button type="button" class="invoice-add-icon" data-invoice-add aria-label="Add line" title="Add line">+</button></div><div class="invoice-preview-totals"><div><span>Subtotal</span><span id="invoicePanelSubtotal"></span></div>' + (isCreditNote ? '' : '<div><span>Tax</span><span id="invoicePanelTax"></span></div>') + '<div class="due"><span>Total</span><span id="invoicePanelTotal"></span></div></div><label class="ios-field"><span>Memo</span><textarea name="memo" rows="2">' + esc(invoice?.memo || '') + '</textarea></label><p data-invoice-footer style="white-space:pre-wrap">' + esc(template.footer || '') + '</p><div class="form-actions"><button class="btn primary" type="submit">' + (isRepeating ? 'Save repeating invoice' : 'Save draft') + '</button></div></form></div>';
  const form = root.querySelector('form');
  const applyTemplate = (next) => {
    template = next || {};
    root.classList.toggle('invoice-compact', template.layout === 'compact');
    root.querySelector('[data-invoice-title]').textContent = editorKind === 'invoice' ? (template.title || 'Invoice') : documentTitle;
    root.querySelector('[data-invoice-sender]').textContent = template.sender || settings.legal_name || siteSettings.name || '';
    const logo = root.querySelector('[data-invoice-logo]');
    logo.src = siteSettings.logo || ''; logo.style.display = template.showLogo && siteSettings.logo ? 'inline-block' : 'none';
    root.querySelector('[data-invoice-lines-table]').style.borderTopColor = /^#[0-9a-f]{6}$/i.test(template.color || '') ? template.color : '#1677cf';
    const dueFieldEl = root.querySelector('[data-invoice-due-field]');
    if (dueFieldEl) dueFieldEl.hidden = template.showDue === false;
    const footer = root.querySelector('[data-invoice-footer]'); footer.textContent = template.footer || ''; footer.hidden = !template.footer;
  };
  toolbar.querySelector('#invoiceTemplatePicker')?.addEventListener('change', event => {
    const next = saved.templates.find(t => t.id === event.target.value);
    if (next) applyTemplate(next);
  });
  applyTemplate(template);
  let mode = isCreditNote ? 'none' : (invoice?.tax_mode || (taxSettings.tax_basis === 'none' ? 'none' : (taxSettings.sales_amounts_are || 'exclusive')));
  const taxModeSelect = form.querySelector('[name="tax_mode"]');
  if (taxModeSelect) taxModeSelect.value = mode;
  const currency = invoice?.currency || iosSalesCurrency(client);
  const recalc = () => {
    let subtotal = 0, tax = 0;
    form.querySelectorAll('#invoicePanelLines tr').forEach(tr => {
      const qty = Number(tr.querySelector('[name="quantity"]').value) || 0;
      const price = Number(tr.querySelector('[name="unit_amount"]').value) || 0;
      const amountEl = tr.querySelector('[name="amount"]');
      const amount = Math.round(qty * price * 100) / 100;
      if (document.activeElement !== amountEl) amountEl.value = amount ? String(amount) : '';
      const rate = Number(tr.querySelector('[name="tax_rate"]')?.selectedOptions[0]?.dataset.rate || 0);
      const lineTax = isCreditNote || mode === 'none' ? 0 : (mode === 'inclusive' ? Math.round(amount * rate / (100 + rate) * 100) / 100 : Math.round(amount * rate) / 100);
      const taxAmountInput = tr.querySelector('[name="tax_amount"]');
      if (taxAmountInput) taxAmountInput.value = String(lineTax);
      subtotal += (Number(amountEl.value) || 0) - (isQuote && mode === 'inclusive' ? lineTax : 0); tax += lineTax;
    });
    root.querySelector('#invoicePanelSubtotal').textContent = currency + ' ' + fmt(subtotal);
    const taxSummary = root.querySelector('#invoicePanelTax');
    if (taxSummary) taxSummary.textContent = currency + ' ' + fmt(tax);
    root.querySelector('#invoicePanelTotal').textContent = currency + ' ' + fmt(subtotal + tax);
  };
  recalc();
  form.addEventListener('input', recalc); form.addEventListener('change', event => { if (event.target.name === 'tax_mode') { mode = event.target.value; recalc(); } else recalc(); });
  form.addEventListener('click', event => { if (event.target.closest('[data-invoice-add]')) { root.querySelector('#invoicePanelLines').insertAdjacentHTML('beforeend', row()); recalc(); } const remove = event.target.closest('[data-invoice-remove]'); if (remove && form.querySelectorAll('#invoicePanelLines tr').length > 1) { remove.closest('tr').remove(); recalc(); } });
  form.onsubmit = async event => {
    event.preventDefault(); if (!form.reportValidity()) return;
    const values = new FormData(form);
    const lines = [...form.querySelectorAll('#invoicePanelLines tr')].map(tr => ({description:tr.querySelector('[name="description"]').value.trim(), account:tr.querySelector('[name="account"]').value.trim(), quantity:Number(tr.querySelector('[name="quantity"]').value), unit_amount:Number(tr.querySelector('[name="unit_amount"]').value), amount:Number(tr.querySelector('[name="amount"]').value), ...(isCreditNote ? {} : {tax_rate_id:Number(tr.querySelector('[name="tax_rate"]').value) || undefined, tax_amount:Number(tr.querySelector('[name="tax_amount"]').value) || 0})}));
    const payload = {client, customer:String(values.get('customer')).trim(), date:String(values.get('date')), due_date:String(values.get('due_date') || ''), memo:String(values.get('memo') || ''), tax_mode:String(values.get('tax_mode') || 'none'), lines};
    const saveButton = form.querySelector('[type="submit"]'); saveButton.disabled = true;
    try {
      if (isQuote) {
        await apiWrite('draft_quote', {client, contact:payload.customer, date:payload.date, expiry_date:String(values.get('expiry_date') || '') || undefined, memo:payload.memo, tax_mode:payload.tax_mode, edit_number:number || undefined, lines});
        closeEditor(); showNotice('Draft quote saved.', true); selectTab('quotes');
      } else if (isCreditNote) {
        await apiWrite('draft_credit_note', {client, kind:'sales', contact:payload.customer, date:payload.date, memo:payload.memo, lines:lines.map(({description, account, amount}) => ({description, account, amount}))});
        closeEditor(); showNotice('Draft credit note saved.', true); selectTab('credit_notes_sales');
      } else if (isRepeating) {
        const name = String(values.get('schedule_name') || (payload.customer + ' · Repeating invoice')).trim();
        await apiWrite('add_repeating', {client, kind:'invoice', name, every_n:Number(values.get('every_n') || 1), unit:String(values.get('repeat_unit') || 'month'), next_date:String(values.get('next_date')), end_date:String(values.get('end_date') || '') || undefined, payload:{contact:payload.customer, mode:String(values.get('repeat_mode') || 'draft'), lines}});
        closeEditor(); showNotice('Repeating invoice saved.', true); selectTab('repeating_invoices');
      } else {
        await apiWrite(number ? 'update_draft_invoice' : 'draft_invoice', {...payload, ...(number ? {number} : {})});
        closeEditor(); showNotice('Draft invoice saved.', true); await render();
      }
    }
    catch (error) { showNotice(error.message, false); } finally { saveButton.disabled = false; }
  };
  document.body.classList.add('invoice-editor-open');
  panel.classList.add('open'); panel.setAttribute('aria-hidden','false'); document.getElementById('invoiceEditorOverlay').classList.add('open');
}
document.addEventListener('click', event => {
  const createInvoice = event.target.closest('[data-jump="new_invoice"], [data-crud="new-invoice"]');
  const createCreditNote = event.target.closest('[data-jump="new_credit_note"]');
  const createRepeating = event.target.closest('[data-jump="new_repeating_invoice"]');
  const createQuote = event.target.closest('[data-jump="new_quote"], [data-crud="new-quote"]');
  const editQuote = event.target.closest('[data-edit-quote]');
  const edit = event.target.closest('[data-crud="edit-invoice"]');
  if (!createInvoice && !createCreditNote && !createRepeating && !createQuote && !edit && !editQuote) return;
  event.preventDefault(); event.stopImmediatePropagation();
  closeInvoiceMenu();
  const editorKind = createCreditNote ? 'credit_note' : createRepeating ? 'repeating_invoice' : createQuote || editQuote ? 'quote' : 'invoice';
  openInvoiceEditor(editQuote?.dataset.editQuote || edit?.dataset.no, editorKind).catch(error => showNotice(error.message, false));
}, true);
let invoiceMenuTrigger = null;
function closeInvoiceMenu() {
  document.getElementById('invoiceRowMenu')?.remove();
  invoiceMenuTrigger?.setAttribute('aria-expanded', 'false');
  invoiceMenuTrigger = null;
}
document.addEventListener('click', (event) => {
  const quoteTrigger = event.target.closest('[data-quote-menu]');
  if (quoteTrigger) {
    const wasOpen = invoiceMenuTrigger === quoteTrigger; closeInvoiceMenu(); if (wasOpen) return;
    const menu = document.createElement('div'); menu.id = 'invoiceRowMenu'; menu.className = 'invoice-row-menu'; menu.setAttribute('role','menu');
    const number = quoteTrigger.dataset.quoteMenu, status = quoteTrigger.dataset.status;
    [['Edit', 'edit', status === 'draft'], ['Mark sent', 'sent', status === 'draft'], ['Accept', 'accepted', status === 'draft' || status === 'sent'], ['Decline', 'declined', status === 'draft' || status === 'sent']].forEach(([label, action, enabled]) => {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = label; button.disabled = !enabled; button.setAttribute('role','menuitem');
      if (action === 'edit') button.dataset.editQuote = number; else { button.dataset.quoteStatus = number; button.dataset.status = action; }
      menu.appendChild(button);
    });
    document.body.appendChild(menu); const rect = quoteTrigger.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, rect.right - menu.offsetWidth)) + 'px';
    menu.style.top = (rect.bottom + menu.offsetHeight + 8 <= innerHeight ? rect.bottom + 4 : Math.max(8, rect.top - menu.offsetHeight - 4)) + 'px';
    invoiceMenuTrigger = quoteTrigger; quoteTrigger.setAttribute('aria-expanded','true');
    menu.addEventListener('click', ev => { if (ev.target.closest('button:not(:disabled)')) setTimeout(closeInvoiceMenu, 0); });
    return;
  }
  const trigger = event.target.closest('[data-invoice-menu]');
  if (!trigger) { if (!event.target.closest('#invoiceRowMenu')) closeInvoiceMenu(); return; }
  const wasOpen = invoiceMenuTrigger === trigger;
  closeInvoiceMenu();
  if (wasOpen) return;
  const { invoiceMenu:number, status, who, amt } = trigger.dataset;
  const menu = document.createElement('div'); menu.id = 'invoiceRowMenu'; menu.className = 'invoice-row-menu'; menu.setAttribute('role','menu');
  const items = [
    ['Edit','edit-invoice',status === 'draft'],
    [Number(amt) > 0 ? 'Pay' : 'Record overpayment','pay-invoice',status === 'issued'],
    ['Approve','issue-invoice',status === 'draft'],
    ['Void','void-invoice',status === 'draft' || status === 'issued']
  ];
  items.forEach(([label, action, enabled]) => {
    const button = document.createElement('button'); button.type = 'button'; button.textContent = label; button.disabled = !enabled;
    button.setAttribute('role','menuitem'); button.dataset.crud = action; button.dataset.no = number; button.dataset.who = who; button.dataset.amt = amt;
    if (label === 'Void') button.className = 'danger';
    menu.appendChild(button);
  });
  // Classic document actions are delegated from .content; keep the menu inside
  // that element so Edit, Pay, Approve and Void reach their handlers.
  (document.querySelector('.content') || document.body).appendChild(menu);
  const rect = trigger.getBoundingClientRect();
  menu.style.left = Math.max(8, Math.min(window.innerWidth - menu.offsetWidth - 8, rect.right - menu.offsetWidth)) + 'px';
  menu.style.top = (rect.bottom + menu.offsetHeight + 8 <= window.innerHeight ? rect.bottom + 4 : Math.max(8, rect.top - menu.offsetHeight - 4)) + 'px';
  invoiceMenuTrigger = trigger; trigger.setAttribute('aria-expanded','true');
  menu.addEventListener('click', (ev) => { if (ev.target.closest('button:not(:disabled)')) setTimeout(closeInvoiceMenu, 0); });
});
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeInvoiceMenu(); });
window.addEventListener('scroll', closeInvoiceMenu, true);
window.addEventListener('resize', closeInvoiceMenu);
function closeInvoicePreview() {
  invoicePreviewVersion++;
  document.getElementById('invoicePreviewPanel')?.classList.remove('open');
  document.getElementById('invoicePreviewOverlay')?.classList.remove('open');
  document.getElementById('invoicePreviewPanel')?.setAttribute('aria-hidden', 'true');
}
async function openInvoicePreview(number) {
  let panel = document.getElementById('invoicePreviewPanel');
  if (!panel) {
    document.body.insertAdjacentHTML('beforeend', '<div id="invoicePreviewOverlay" class="invoice-preview-overlay"></div><aside id="invoicePreviewPanel" class="invoice-preview-panel" role="dialog" aria-label="Invoice preview" aria-hidden="true"><div class="invoice-preview-toolbar" style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn small primary" data-invoice-pdf>Download PDF</button><button type="button" class="btn small" data-invoice-email>Email PDF</button><button type="button" class="btn small" data-invoice-print>Print</button></div><button type="button" class="invoice-preview-close" aria-label="Close invoice preview">×</button></div><div class="invoice-preview-document"></div></aside>');
    panel = document.getElementById('invoicePreviewPanel');
    document.getElementById('invoicePreviewOverlay').addEventListener('click', closeInvoicePreview);
    panel.querySelector('.invoice-preview-close').addEventListener('click', closeInvoicePreview);
    panel.querySelector('[data-invoice-pdf]')?.addEventListener('click', () => {
      const no = panel.dataset.invoiceNumber;
      const cid = clientId();
      if (!no || !cid) return;
      window.open('/books/pdf/invoice?client=' + encodeURIComponent(cid) + '&number=' + encodeURIComponent(no), '_blank');
    });
    panel.querySelector('[data-invoice-email]')?.addEventListener('click', () => {
      const no = panel.dataset.invoiceNumber;
      const cid = clientId();
      if (!no || !cid) return;
      openCrudDialog('Email Invoice ' + no, '<form id="crudForm" class="form-grid">' +
        field('Recipient email', textInput('to', '', 'type="email" required placeholder="customer@example.com"')) +
        field('Subject', textInput('subject', 'Invoice ' + no, 'required')) +
        '<label style="grid-column:1/-1"><span>Message</span><textarea name="message" rows="4" style="width:100%" placeholder="Optional message (PDF invoice is attached automatically)"></textarea></label>' +
        '<div class="form-actions"><button type="button" class="btn" data-crud-cancel="1">Cancel</button>' +
        '<button type="submit" class="btn primary">Send Invoice PDF</button></div></form>');
      $('crudForm').onsubmit = async (ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.target);
        try {
          const r = await fetch('/books/email/invoice', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ client: cid, number: no, to: fd.get('to'), subject: fd.get('subject'), message: fd.get('message') || undefined }),
          });
          const d = await r.json();
          if (!r.ok) throw new Error(d.error || r.statusText);
          closeCrudDialog();
          showNotice('Invoice ' + no + ' emailed to ' + fd.get('to') + '.', true);
        } catch (e) { showNotice(e.message || String(e), false); }
      };
    });
    panel.querySelector('[data-invoice-print]')?.addEventListener('click', () => {
      const html = panel.querySelector('.invoice-preview-document')?.innerHTML || '';
      const w = window.open('', '_blank', 'width=860,height=960');
      if (!w) { window.print(); return; }
      w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Invoice</title><style>body{font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;color:#0f172a;padding:32px;max-width:780px;margin:0 auto}table{width:100%;border-collapse:collapse;margin:18px 0;border-top:3px solid #1677cf}th,td{padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:left}th:last-child,td:last-child{text-align:right}.invoice-preview-meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;margin:16px 0;padding:12px;background:#f8fafc;border-radius:8px}.invoice-preview-meta span{display:block;font-size:11px;color:#64748b}.invoice-preview-totals{margin-left:auto;max-width:280px;display:grid;gap:6px}.invoice-preview-totals>div{display:flex;justify-content:space-between}.invoice-preview-totals .due{font-weight:700;font-size:16px;border-top:1px solid #cbd5e1;padding-top:6px}@media print{body{padding:0}}</style></head><body>' + html + '</body></html>');
      w.document.close();
      w.focus();
      w.print();
    });
  }
  const version = ++invoicePreviewVersion;
  panel.dataset.invoiceNumber = number;
  const documentView = panel.querySelector('.invoice-preview-document');
  panel.setAttribute('aria-label', 'Invoice preview');
  documentView.textContent = 'Loading invoice…';
  panel.classList.add('open'); panel.setAttribute('aria-hidden', 'false');
  document.getElementById('invoicePreviewOverlay').classList.add('open');
  try {
    const client = clientId();
    const [invoice, org] = await Promise.all([api('get_invoice', {client, number}), api('get_org_settings', {client}).catch(() => ({}))]);
    if (version !== invoicePreviewVersion) return;
    const currency = invoice.currency || iosSalesCurrency(client);
    const templateData = parseInvoiceTemplates(org.invoice_templates);
    const template = templateData.templates.find(item => item.id === templateData.defaultId) || {};
    const amount = (value) => moneyText(currency, Number(value || 0));
    const details = [['Amount due', invoice.status === 'draft' ? amount(invoice.total) : amount(invoice.outstanding)], ['Issue date', invoice.date || '—'], ...(template.showDue === false ? [] : [['Due date', invoice.due_date || '—']]), ['Invoice number', invoice.number], ...(template.showReference === false ? [] : [['Reference', invoice.reference || '—']])];
    documentView.classList.toggle('invoice-compact', template.layout === 'compact');
    documentView.innerHTML = '<div style="display:flex;justify-content:space-between;gap:24px;flex-wrap:wrap"><h2>' + esc(template.title || 'Invoice') + '</h2><div style="text-align:right">' + (template.showLogo && siteSettings.logo ? '<img alt="" style="max-width:130px;max-height:65px;object-fit:contain" src="' + esc(siteSettings.logo) + '"><br>' : '') + '<strong>' + esc(template.sender || org.legal_name || siteSettings.name || '') + '</strong></div></div>' +
      '<div><strong>Bill to</strong><p>' + esc(invoice.customer || '—') + '</p></div>' +
      '<div class="invoice-preview-meta">' + details.map(([label,value]) => '<div><span>' + esc(label) + '</span><strong>' + esc(value) + '</strong></div>').join('') + '</div>' +
      '<table class="invoice-preview-table" style="border-top-color:' + esc(/^#[0-9a-f]{6}$/i.test(template.color || '') ? template.color : '#1677cf') + '"><thead><tr><th>Description</th><th>Amount</th></tr></thead><tbody>' + (invoice.lines || []).map(line => '<tr><td>' + esc(line.description || line.account || '—') + '</td><td>' + amount(line.amount) + '</td></tr>').join('') + '</tbody></table>' +
      '<div class="invoice-preview-totals"><div><span>Subtotal</span><strong>' + amount(invoice.subtotal) + '</strong></div><div><span>Tax</span><strong>' + amount(invoice.tax_total) + '</strong></div><div><span>Total</span><strong>' + amount(invoice.total) + '</strong></div><div class="due"><span>Amount due</span><span>' + (invoice.status === 'draft' ? amount(invoice.total) : amount(invoice.outstanding)) + '</span></div></div>' + (invoice.memo ? '<p>' + esc(invoice.memo) + '</p>' : '') + (template.footer ? '<p style="white-space:pre-wrap;margin-top:30px">' + esc(template.footer) + '</p>' : '');
  } catch (error) { if (version === invoicePreviewVersion) documentView.textContent = 'Could not load invoice: ' + error.message; }
}
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-invoice-preview]');
  if (button) openInvoicePreview(button.dataset.invoicePreview);
  const stmtBtn = event.target.closest('[data-statement-pdf]');
  if (stmtBtn) {
    const cid = clientId();
    const asOf = document.getElementById('to')?.value || todayHK();
    if (cid) window.open('/books/pdf/statement?client=' + encodeURIComponent(cid) + '&as_of=' + encodeURIComponent(asOf), '_blank');
  }
});
async function openQuotePreview(number) {
  let panel = document.getElementById('invoicePreviewPanel');
  if (!panel) {
    document.body.insertAdjacentHTML('beforeend', '<div id="invoicePreviewOverlay" class="invoice-preview-overlay"></div><aside id="invoicePreviewPanel" class="invoice-preview-panel" role="dialog" aria-hidden="true"><div class="invoice-preview-toolbar"><button type="button" class="invoice-preview-close" aria-label="Close preview">×</button></div><div class="invoice-preview-document"></div></aside>');
    panel = document.getElementById('invoicePreviewPanel');
    document.getElementById('invoicePreviewOverlay').addEventListener('click', closeInvoicePreview);
    panel.querySelector('.invoice-preview-close').addEventListener('click', closeInvoicePreview);
  }
  const version = ++invoicePreviewVersion;
  const view = panel.querySelector('.invoice-preview-document');
  panel.setAttribute('aria-label', 'Quote preview');
  view.textContent = 'Loading quote…';
  panel.classList.add('open'); panel.setAttribute('aria-hidden', 'false');
  document.getElementById('invoicePreviewOverlay').classList.add('open');
  try {
    const client = clientId();
    const [quotes, org] = await Promise.all([api('list_quotes', {client}), api('get_org_settings', {client}).catch(() => ({}))]);
    if (version !== invoicePreviewVersion) return;
    const quote = quotes.find(item => item.number === number);
    if (!quote) throw new Error('Quote not found');
    const templates = parseInvoiceTemplates(org.invoice_templates);
    const template = templates.templates.find(item => item.id === templates.defaultId) || {};
    const amount = value => moneyText(quote.currency || iosSalesCurrency(client), Number(value || 0));
    view.classList.toggle('invoice-compact', template.layout === 'compact');
    view.innerHTML = '<div style="display:flex;justify-content:space-between;gap:24px;flex-wrap:wrap"><h2>Quote</h2><div style="text-align:right">' + (template.showLogo && siteSettings.logo ? '<img alt="" style="max-width:130px;max-height:65px;object-fit:contain" src="' + esc(siteSettings.logo) + '"><br>' : '') + '<strong>' + esc(template.sender || org.legal_name || siteSettings.name || '') + '</strong></div></div>' +
      '<div><strong>Contact</strong><p>' + esc(quote.contact || '—') + '</p></div><div class="invoice-preview-meta">' + [['Quote number', quote.number], ['Issue date', quote.date || '—'], ['Expiry date', quote.expiry_date || '—'], ['Status', quote.status]].map(([label,value]) => '<div><span>' + esc(label) + '</span><strong>' + esc(value) + '</strong></div>').join('') + '</div>' +
      '<table class="invoice-preview-table" style="border-top-color:' + esc(/^#[0-9a-f]{6}$/i.test(template.color || '') ? template.color : '#1677cf') + '"><thead><tr><th>Description</th><th>Quantity</th><th>Unit price</th><th>Amount</th></tr></thead><tbody>' + (quote.lines || []).map(line => '<tr><td>' + esc(line.description || '—') + '</td><td>' + esc(line.quantity) + '</td><td>' + amount(line.unit_amount) + '</td><td>' + amount(line.amount) + '</td></tr>').join('') + '</tbody></table><div class="invoice-preview-totals"><div><span>Subtotal</span><span>' + amount(quote.subtotal) + '</span></div><div><span>Tax</span><span>' + amount(quote.tax_total) + '</span></div><div class="due"><span>Total</span><span>' + amount(quote.total) + '</span></div></div>' + (quote.memo ? '<p>' + esc(quote.memo) + '</p>' : '') + (template.footer ? '<p style="white-space:pre-wrap;margin-top:30px">' + esc(template.footer) + '</p>' : '');
  } catch (error) { if (version === invoicePreviewVersion) view.textContent = 'Could not load quote: ' + error.message; }
}
document.addEventListener('click', event => { const button = event.target.closest('[data-quote-preview]'); if (button) openQuotePreview(button.dataset.quotePreview); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeInvoicePreview(); });

async function renderInvoicesSales(client) {
  const invoices = await api("list_invoices", { client }).catch(() => []);
  const currency = iosSalesCurrency(client);
  const status = __jbInvStatus || "all";
  const query = String(__jbInvSearch || "").trim();
  const today = todayHK();
  const draft = invoices.filter((d) => d.status === "draft");
  const awaitPay = awaitingPayment(invoices);
  const paid = invoices.filter((d) => d.status === "issued" && Number(d.outstanding || 0) <= 0);
  let rows = invoices;
  if (status === "draft") rows = draft;
  else if (status === "awaiting_approval") rows = [];
  else if (status === "awaiting_payment") rows = awaitPay;
  else if (status === "paid") rows = paid;
  else if (status === "overdue") rows = overdueOf(invoices);
  const statusTotal = rows.length;
  if (query) {
    rows = rows.filter((d) => iosInvMatchesSearch([d.number, d.customer, iosInvStatusLabel(d, today), d.status, d.date, d.due_date, d.reference], query));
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
  } else if (!rows.length) {
    body = '<div class="ios-card">' + iosEmpty(
      "There are no items to display",
      status === "all" ? "Create a new invoice to get paid for your work." : "Nothing in this status right now.",
      '<button type="button" class="btn primary" data-jump="new_invoice">+ New</button>'
    ) + "</div>";
  } else {
    body = '<div class="ios-table-wrap ios-inv-table"><table><thead><tr>' + iosInvSortHead() + '<th></th></tr></thead><tbody>' +
      rows.map((d) => {
        const overdue = d.status === "issued" && Number(d.outstanding) > 0 && d.due_date && d.due_date < today;
        const st = overdue ? "Overdue" : (d.status === "issued" && Number(d.outstanding) <= 0 ? "Paid" : d.status);
        const acts = '<button type="button" class="btn small" data-record-files="invoice" data-record-id="' + esc(d.number) + '">Files</button><button type="button" class="btn small" data-record-history="invoice" data-record-id="' + esc(d.number) + '">History</button><button type="button" class="invoice-action-icon invoice-menu-toggle" data-invoice-menu="' + esc(d.number) + '" data-status="' + esc(d.status) + '" data-who="' + esc(d.customer || '') + '" data-amt="' + esc(d.outstanding || 0) + '" aria-label="Actions for ' + esc(d.number) + '" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg></button>';
        return '<tr><td><button type="button" class="invoice-preview-link" data-invoice-preview="' + esc(d.number) + '">' + esc(d.number) + '</button></td><td>' + esc(d.customer || "—") + "</td><td>" + esc(d.date || "—") + "</td><td>" + esc(d.due_date || "—") + '</td><td><span class="ios-badge' + (overdue ? " overdue" : d.status === "draft" ? " draft" : "") + '">' + esc(st) + "</span></td>" +
          '<td class="num">' + moneyText(d.currency || currency, d.total) + '</td><td class="num">' + (d.status === "issued" ? moneyText(d.currency || currency, d.outstanding) : "—") + "</td><td>" + acts + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Sales overview", jump: "sales_overview" }, { label: "Invoices" }]) +
    iosTitle("Invoices", null, '') +
    invoiceListingToolbar("invoices", '<button type="button" data-jump="import_invoices">Import</button>', '<button type="button" data-ios-export="invoices">Export</button>', 'data-jump="new_invoice"', '<button type="button" data-advances="invoice">Customer advances</button><button type="button" data-jump="statements">Send statements</button><button type="button" data-jump="invoice_reminders">Invoice reminders</button><button type="button" data-jump="online_payments">Online payments</button>') +
    filters + body + "</div>";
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
  wireInvoiceListingToolbar();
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
    '<label class="ios-field"><span>Currency</span><input name="currency" maxlength="3" style="text-transform:uppercase" list="jbDocCurrencies" value="' + esc(currency) + '"></label>' +
    '<label class="ios-field"><span>FX rate</span><input name="fx_rate" type="number" step="0.000001" min="0.000001" placeholder="1.0" value="' + esc(opts.fx_rate || "") + '"></label>' +
    '<datalist id="jbDocCurrencies"><option value="HKD"></option><option value="USD"></option><option value="EUR"></option><option value="GBP"></option><option value="AUD"></option><option value="SGD"></option><option value="CNY"></option><option value="JPY"></option></datalist>' +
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
  const curInput = form.querySelector('[name="currency"]');
  const fxInput = form.querySelector('[name="fx_rate"]');
  const dateInput = form.querySelector('[name="date"]');
  const autoLookupFx = async () => {
    if (!curInput || !fxInput) return;
    const cur = String(curInput.value || "").trim().toUpperCase();
    const cId = typeof clientId === "function" ? clientId() : "";
    const baseCur = iosSalesCurrency(cId);
    if (!cur || cur === baseCur) { fxInput.value = ""; return; }
    if (cur.length !== 3 || !cId) return;
    try {
      const r = await api("get_fx_rate", { client: cId, currency: cur, date: dateInput?.value || todayHK() });
      if (r && r.rate) fxInput.value = String(r.rate);
    } catch (_) {}
  };
  curInput?.addEventListener("change", autoLookupFx);
  dateInput?.addEventListener("change", autoLookupFx);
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
    showNotice("File attachments on invoices are not available yet. Use Files in the navigation.", false);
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
    const docCur = String(fd.get("currency") || "").trim().toUpperCase();
    if (docCur && docCur !== currency) payload.currency = docCur;
    const fxVal = Number(fd.get("fx_rate") || 0);
    if (fxVal > 0 && (docCur && docCur !== currency)) payload.fx_rate = fxVal;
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
    body = '<div class="ios-table-wrap ios-inv-table"><table><thead><tr><th>Number</th><th>Contact</th><th>Date</th><th>Status</th><th class="num">Total</th><th></th></tr></thead><tbody>' +
      list.map(q => '<tr data-q-search="' + esc([q.number,q.contact,q.memo,q.total].join(' ').toLowerCase()) + '"><td><button type="button" class="invoice-preview-link" data-quote-preview="' + esc(q.number) + '">' + esc(q.number) + '</button></td><td>' + esc(q.contact || '') + '</td><td>' + esc(q.date || '') + '</td><td><span class="ios-badge' + (q.status === 'draft' ? ' draft' : '') + '">' + esc(q.status) + '</span></td><td class="num">' + moneyText(q.currency || currency,q.total) + '</td><td><button type="button" class="invoice-action-icon invoice-menu-toggle" data-quote-menu="' + esc(q.number) + '" data-status="' + esc(q.status) + '" aria-label="Actions for ' + esc(q.number) + '" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg></button></td></tr>').join('') + '</tbody></table></div>';
  }
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosTitle("Quotes", null, '') +
    '<div class="invoice-tabs-actions-row"><div class="quote-tab-row">' + seg + '</div><div class="ios-actions ios-inv-title-actions"><div class="ios-popover ios-inv-new"><button type="button" class="btn" data-invoice-more aria-haspopup="menu" aria-expanded="false" aria-label="More quote actions">⋮</button><div class="ios-popover-menu" data-invoice-more-menu hidden><button type="button" data-quote-import>Import</button><button type="button" data-quote-export>Export</button></div></div><button type="button" class="btn primary" data-jump="new_quote">+ New</button></div></div>' +
    '<div class="sales-search-row"><label class="ios-inv-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="quoteSearch" type="search" aria-label="Search quotes" placeholder="Search contact, amount, reference or quote number" autocomplete="off"></label></div>' + body + '</div>';
  wireInvoiceListingToolbar();
  document.querySelectorAll("[data-quote-seg]").forEach((btn) => {
    btn.addEventListener("click", () => { __jbQuoteStatus = btn.getAttribute("data-quote-seg"); render(); });
  });
  const search = document.getElementById("quoteSearch");
  search?.addEventListener("input", () => {
    const q = search.value.trim().toLowerCase();
    document.querySelectorAll("[data-q-search]").forEach((row) => { row.hidden = q && !row.getAttribute("data-q-search").includes(q); });
  });
}
// One CSV row per quote; lines are JSON so quantities and tax rates survive export.
function parseQuoteCsv(text) {
  const rows = []; let row = [], field = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (c === '"') quoted = false; else field += c; }
    else if (c === '"' && field === '') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(field); if (row.some(Boolean)) rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (quoted) throw new Error('Unclosed quoted field in CSV');
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}
document.addEventListener('click', async event => {
  if (event.target.closest('[data-quote-export]')) {
    try {
      const quotes = await api('list_quotes', {client:clientId()});
      const columns = ['number','contact','date','expiry_date','memo','tax_mode','lines'];
      const quoteCell = value => {
        let s = String(value ?? '');
        if (/^[=+@\t\r]|^-(?!\d+(\.\d+)?$)/.test(s)) s = "'" + s;
        return '"' + s.replaceAll('"','""') + '"';
      };
      const csv = [columns.join(','), ...quotes.map(q => columns.map(key => quoteCell(key === 'lines' ? JSON.stringify(q.lines) : q[key])).join(','))].join('\r\n');
      const url = URL.createObjectURL(new Blob(['\ufeff' + csv], {type:'text/csv;charset=utf-8'}));
      const link = document.createElement('a'); link.href = url; link.download = 'quotes.csv'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { showNotice(error.message, false); }
  }
  if (event.target.closest('[data-quote-import]')) {
    const input = document.createElement('input'); input.type = 'file'; input.accept = '.csv,text/csv';
    input.onchange = async () => {
      if (!input.files[0]) return;
      let imported = 0;
      try {
        const rows = parseQuoteCsv(await input.files[0].text());
        const headers = rows.shift()?.map(value => value.trim().toLowerCase()) || [];
        for (const required of ['contact','date','lines']) if (!headers.includes(required)) throw new Error('CSV requires contact, date and lines columns');
        for (const row of rows) {
          const record = Object.fromEntries(headers.map((key,index) => [key,row[index] || '']));
          let lines; try { lines = JSON.parse(record.lines); } catch { throw new Error('Invalid lines JSON on row ' + (imported + 2)); }
          await apiWrite('draft_quote', {client:clientId(), number:record.number || undefined, contact:record.contact, date:record.date, expiry_date:record.expiry_date || undefined, memo:record.memo, tax_mode:record.tax_mode || 'none', lines});
          imported++;
        }
        showNotice(imported + ' draft quote(s) imported.', true); await render();
      } catch (error) { showNotice('Imported ' + imported + ' quote(s). ' + error.message, false); await render(); }
    };
    input.click();
  }
});

async function renderProducts(client) {
  const rows = await api("list_products", { client }).catch(() => []);
  let body;
  if (!rows.length) {
    body = '<div class="ios-card">' + iosEmpty("Save time creating invoices", "Add products and services you buy and sell to your invoices, quotes and other documents.", '<button type="button" class="btn primary" data-crud="new-product">New item</button>') + "</div>";
  } else {
    body = '<div class="ios-table-wrap ios-inv-table"><table><thead><tr><th>Code</th><th>Name</th><th>Type</th><th class="num">Sales price</th><th class="num">Purchase price</th></tr></thead><tbody>' +
      rows.map((p) => '<tr data-p-search="' + esc([p.code, p.name].join(" ").toLowerCase()) + '"><td>' + esc(p.code) + '</td><td>' + esc(p.name) + '</td><td>' + esc(p.kind || "") + '</td><td class="num">' + fmt(p.sales_price) + '</td><td class="num">' + fmt(p.purchase_price) + '</td></tr>').join("") +
      "</tbody></table></div>";
  }
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Sales overview", jump: "sales_overview" }, { label: "Products and services" }]) +
    iosTitle("Products and services", null, "") +
    '<div class="invoice-tabs-actions-row"><span></span><div class="ios-actions ios-inv-title-actions"><div class="ios-popover ios-inv-new"><button type="button" class="btn" data-invoice-more aria-haspopup="menu" aria-expanded="false" aria-label="More product actions">⋮</button><div class="ios-popover-menu" data-invoice-more-menu hidden><button type="button" data-ios-noop="import-products">Import</button><button type="button" data-ios-noop="export-products">Export</button></div></div><button type="button" class="btn primary" data-crud="new-product">+ New</button></div></div>' +
    '<div class="sales-search-row"><label class="ios-inv-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="productSearch" type="search" aria-label="Search products and services" placeholder="Search products and services" autocomplete="off"></label></div>' + body + "</div>";
  wireInvoiceListingToolbar();
  document.getElementById("productSearch")?.addEventListener("input", (ev) => {
    const q = ev.target.value.trim().toLowerCase();
    document.querySelectorAll("[data-p-search]").forEach((row) => { row.hidden = q && !row.getAttribute("data-p-search").includes(q); });
  });
}

async function renderCreditNotes(client, kind) {
  const rows = await api("list_credit_notes", { client, kind }).catch(() => []);
  const currency = iosSalesCurrency(client);
  const title = kind === "sales" ? "Invoices" : "Bills";
  const actions = kind === "sales"
    ? '<button type="button" class="btn" data-ios-noop="import-credit-notes">Import</button><button type="button" class="btn" data-ios-export="credit_notes">Export</button><button type="button" class="btn primary" data-jump="new_credit_note">+ New</button>'
    : '<button type="button" class="btn primary" data-crud="new-credit-note" data-kind="purchase">+ New</button>';
  const status = kind === "sales" ? __jbCreditStatus : "all";
  const query = kind === "sales" ? __jbCreditSearch.trim() : "";
  const filtered = rows.filter(q => (!status || status === "all" || q.status === status) && (!query || iosInvMatchesSearch([q.number, q.contact, q.status, q.date, q.memo], query)));
  let body;
  if (!filtered.length) {
    body = '<div class="ios-card">' + iosEmpty(query ? "No credit notes match your search" : "No credit notes yet", query ? "Try another number, contact or status." : (kind === "sales" ? "Create a credit note when you need to refund or adjust a sale." : "Create a credit note when you need to adjust a supplier bill."), kind === "sales" ? '<button type="button" class="btn primary" data-jump="new_credit_note">+ New</button>' : actions) + "</div>";
  } else {
    body = '<div class="ios-table-wrap ios-inv-table"><table><thead><tr><th>Number</th><th>Contact</th><th>Date</th><th>Status</th><th>Total</th><th>Available</th><th></th></tr></thead><tbody>' +
      filtered.map((q) => "<tr><td><strong>" + esc(q.number) + "</strong></td><td>" + esc(q.contact || "—") + "</td><td>" + esc(q.date || "—") + '</td><td><span class="ios-badge' + (q.status === "draft" ? " draft" : "") + '">' + esc(q.status) + '</span></td><td class="num">' + moneyText(q.currency || currency, q.total) + '</td><td class="num">' + (q.status === 'issued' ? moneyText(q.currency || currency,q.available) : '—') + '</td><td>' +
        (q.status === "draft" ? '<button type="button" class="btn small primary" data-issue-cn="' + esc(q.number) + '" data-kind="' + kind + '">Issue</button>' : "") +
        (q.status === 'issued' ? '<button type="button" class="btn small" data-allocate-cn="' + esc(q.number) + '" data-kind="' + kind + '">Allocations</button>' : '') +
        (q.status !== "void" ? '<button type="button" class="btn small" data-void-cn="' + esc(q.number) + '" data-kind="' + kind + '" data-status="' + esc(q.status) + '">Void</button>' : '<span>Voided ' + esc(q.void_date || '') + (q.void_journal_entry ? ' · reversal #' + esc(q.void_journal_entry) : '') + (q.void_reason ? ' · ' + esc(q.void_reason) : '') + '</span>') +
        "</td></tr>").join("") + "</tbody></table></div>";
  }
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: kind === "sales" ? "Sales overview" : "Purchases overview", jump: kind === "sales" ? "sales_overview" : "purchases_overview" }, { label: kind === "sales" ? "Invoices" : title }]) +
    iosTitle(title, null, "") + (kind === "sales" ? invoiceListingToolbar("credit_notes_sales", '<button type="button" data-ios-noop="import-credit-notes">Import</button>', '<button type="button" data-ios-export="credit_notes">Export</button>', 'data-jump="new_credit_note"') + invoiceFilterMarkup("creditStatusFilter", "creditSearch", status, [{id:"all",label:"All",count:rows.length},{id:"draft",label:"Draft",count:rows.filter(r=>r.status==="draft").length},{id:"issued",label:"Issued",count:rows.filter(r=>r.status==="issued").length},{id:"void",label:"Void",count:rows.filter(r=>r.status==="void").length}], query, "Search number, contact or status") : '<div class="invoice-tabs-actions-row">' + purchaseDocumentTabs("credit_notes_purchase") + '<div class="ios-actions ios-inv-title-actions"><button type="button" class="btn primary" data-crud="new-credit-note" data-kind="purchase">+ New</button></div></div>') + body + "</div>";
  if (kind === "sales") {
    wireInvoiceListingToolbar();
    document.getElementById("creditStatusFilter")?.addEventListener("change", ev => { __jbCreditStatus = ev.target.value || "all"; render(); });
    const search = document.getElementById("creditSearch");
    search?.addEventListener("input", () => { __jbCreditSearch = search.value; clearTimeout(search._timer); search._timer = setTimeout(() => render(), 180); });
  }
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
    body = '<div class="ios-table-wrap ios-inv-table"><table><thead><tr><th>Name</th><th></th></tr></thead><tbody>' +
      rows.map((r) => '<tr data-c-search="' + esc(String(r.name || "").toLowerCase()) + '"><td><strong>' + esc(r.name) + '</strong></td><td>' +
        (type === "archived"
          ? '<button type="button" class="btn small" data-archive-contact="' + r.id + '" data-archived="0">Restore</button>'
          : '<button type="button" class="btn small" data-archive-contact="' + r.id + '" data-archived="1">Archive</button>') +
        "</td></tr>").join("") + "</tbody></table></div>";
  }
  const customerToolbar = type === "customer"
    ? '<div class="invoice-tabs-actions-row"><span></span><div class="ios-actions ios-inv-title-actions"><div class="ios-popover ios-inv-new"><button type="button" class="btn" data-invoice-more aria-haspopup="menu" aria-expanded="false" aria-label="More customer actions">⋮</button><div class="ios-popover-menu" data-invoice-more-menu hidden><button type="button" data-ios-noop="import-customers">Import</button><button type="button" data-ios-noop="export-customers">Export</button></div></div><button type="button" class="btn primary" data-crud="add-contact" data-type="customer">+ New</button></div></div>' +
      '<div class="sales-search-row"><label class="ios-inv-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="contactSearch" type="search" aria-label="Search customers" placeholder="Search customers" autocomplete="off"></label></div>'
    : (rows.length ? '<div class="ios-search"><input id="contactSearch" type="search" placeholder="Search for a contact"></div>' : "");
  document.getElementById("main").innerHTML = '<div class="ios-sales">' + crumb + iosTitle(title, null, type === "customer" ? "" : actions) + customerToolbar + body + "</div>";
  if (type === "customer") wireInvoiceListingToolbar();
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
    '<button type="button" class="btn primary" data-statement-pdf="1">Download Statement PDF</button>' +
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

function parseInvoiceTemplates(raw) {
  try { const data = JSON.parse(raw || '{}'); return { templates:Array.isArray(data.templates) ? data.templates : [], defaultId:data.defaultId || '' }; }
  catch { return {templates:[], defaultId:''}; }
}
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-jump="invoice_settings"]');
  if (!button) return;
  event.preventDefault(); event.stopImmediatePropagation();
  openInvoiceSettings(clientId()).catch(error => showNotice(error.message, false));
}, true);
async function openInvoiceSettings(client) {
  const settings = await api('get_org_settings', {client});
  let data = parseInvoiceTemplates(settings.invoice_templates);
  let editing = null;
  let showEditor = false;
  let panel = document.getElementById('invoiceSettingsPanel');
  if (!panel) {
    document.body.insertAdjacentHTML('beforeend', '<div id="invoiceSettingsOverlay" class="invoice-preview-overlay"></div><aside id="invoiceSettingsPanel" class="invoice-preview-panel" role="dialog" aria-label="Invoice settings" aria-hidden="true"><div class="invoice-preview-toolbar"><button type="button" class="invoice-preview-close" aria-label="Close invoice settings">×</button></div><div class="invoice-preview-document"></div></aside>');
    panel = document.getElementById('invoiceSettingsPanel');
    const close = () => { panel.classList.remove('open'); panel.setAttribute('aria-hidden','true'); document.getElementById('invoiceSettingsOverlay').classList.remove('open'); };
    panel.querySelector('.invoice-preview-close').onclick = close; document.getElementById('invoiceSettingsOverlay').onclick = close;
  }
  const body = panel.querySelector('.invoice-preview-document');
  const save = async () => apiWrite('update_org_settings', {client, invoice_templates:JSON.stringify(data)});
  const draw = () => {
    const item = data.templates.find(t => t.id === editing) || {};
    body.innerHTML = '<h2>Invoice settings</h2><p class="ios-note">Manage reusable invoice preview templates for this client.</p><div style="display:flex;align-items:center;justify-content:space-between;gap:12px"><h3>Templates</h3><button type="button" class="btn" data-template-new>New template</button></div>' +
      (data.templates.length ? '<div style="overflow-x:auto"><table class="invoice-preview-table"><thead><tr><th>Template</th><th>Status</th><th>Actions</th></tr></thead><tbody>' + data.templates.map(t => '<tr><td><button type="button" class="invoice-preview-link" data-template-edit="' + esc(t.id) + '">' + esc(t.name) + '</button></td><td>' + (t.id === data.defaultId ? 'Default' : '—') + '</td><td><button type="button" class="btn small" data-template-default="' + esc(t.id) + '">Use</button> <button type="button" class="btn small" data-template-delete="' + esc(t.id) + '">Delete</button></td></tr>').join('') + '</tbody></table></div>' : '<p class="ios-note">No saved templates yet. Select New template to create one.</p>') +
      (showEditor ? '<h3 style="margin-top:28px">' + (editing ? 'Template details' : 'New template') + '</h3><div id="invoiceTemplateLivePreview" style="padding:24px;border:1px solid #e1e5e9;border-radius:12px;background:white;color:#203047;margin-bottom:20px"></div><form id="invoiceTemplateForm" class="form-grid">' +
      '<label>Template name<input name="name" required maxlength="80" value="' + esc(item.name || '') + '"></label>' +
      '<label>Invoice heading<input name="title" maxlength="100" value="' + esc(item.title || 'Invoice') + '"></label>' +
      '<label>Business name<input name="sender" maxlength="160" value="' + esc(item.sender || '') + '" placeholder="Use organisation name"></label>' +
      '<label>Accent colour<input type="color" name="color" value="' + esc(item.color || '#1677cf') + '"></label>' +
      '<label>Layout<select name="layout"><option value="standard" ' + (item.layout !== 'compact' ? 'selected' : '') + '>Standard</option><option value="compact" ' + (item.layout === 'compact' ? 'selected' : '') + '>Compact</option></select></label>' +
      '<label><input type="checkbox" name="showDue" ' + (item.showDue !== false ? 'checked' : '') + '> Show due date</label>' +
      '<label><input type="checkbox" name="showReference" ' + (item.showReference !== false ? 'checked' : '') + '> Show reference</label>' +
      '<label>Footer or payment instructions<textarea name="footer" maxlength="2000" rows="4">' + esc(item.footer || '') + '</textarea></label>' +
      '<label><input type="checkbox" name="showLogo" ' + (item.showLogo ? 'checked' : '') + '> Show site logo</label>' +
      (siteSettings.logo ? '<img src="' + esc(siteSettings.logo) + '" alt="Current site logo" style="max-width:140px;max-height:80px;object-fit:contain">' : '<p class="ios-note">No site logo uploaded.</p>') +
      '<label>Upload a new site logo<input type="file" name="siteLogo" accept="image/png,image/jpeg,image/webp"><span class="ios-note">PNG, JPEG or WebP, up to 500 KB. This changes the logo across the site and requires admin access.</span></label>' +
      '<div class="form-actions"><button type="submit" class="btn primary">Save template</button> <button type="button" class="btn" data-template-cancel>Cancel</button></div></form>' : '');
    const templateForm = body.querySelector('#invoiceTemplateForm');
    if (templateForm) {
      const refreshPreview = () => {
        const values = new FormData(templateForm); const color = values.get('color');
        const preview = body.querySelector('#invoiceTemplateLivePreview'); preview.classList.toggle('invoice-compact', values.get('layout') === 'compact');
        preview.innerHTML = '<div style="display:flex;justify-content:space-between;gap:15px"><h2 style="margin:0">' + esc(values.get('title') || 'Invoice') + '</h2><div style="text-align:right">' + (values.has('showLogo') && siteSettings.logo ? '<img src="' + esc(siteSettings.logo) + '" alt="" style="max-width:100px;max-height:48px;object-fit:contain"><br>' : '') + '<strong>' + esc(values.get('sender') || settings.legal_name || siteSettings.name) + '</strong></div></div><p><strong>Bill to</strong><br>Customer name</p><p>Invoice number · INV-0001' + (values.has('showDue') ? ' &nbsp; Due date · 31 Dec 2026' : '') + (values.has('showReference') ? ' &nbsp; Reference · —' : '') + '</p><table class="invoice-preview-table" style="border-top-color:' + esc(color) + '"><thead><tr><th>Description</th><th>Amount</th></tr></thead><tbody><tr><td>Example service</td><td>1,000.00</td></tr></tbody></table><p style="text-align:right"><strong>Total 1,000.00</strong></p><p style="white-space:pre-wrap">' + esc(values.get('footer') || '') + '</p>';
      };
      templateForm.addEventListener('input', refreshPreview); templateForm.addEventListener('change', refreshPreview); refreshPreview();
    }
    if (templateForm) templateForm.onsubmit = async (event) => {
      event.preventDefault(); const form = new FormData(event.currentTarget);
      const file = form.get('siteLogo');
      if (file && file.size) {
        if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 500 * 1024) { showNotice('Choose a PNG, JPEG or WebP image under 500 KB.', false); return; }
        try {
          const logo = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('Could not read the logo.')); reader.readAsDataURL(file); });
          const currentResponse = await fetch('/auth/site-settings'); if (!currentResponse.ok) throw new Error('Could not load site settings.');
          const current = await currentResponse.json();
          const response = await fetch('/auth/site-settings', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({...current, logo})});
          if (!response.ok) throw new Error('Could not update the site logo. Admin access is required.');
          siteSettings = {...current, logo}; applySiteSettings();
        } catch (error) { showNotice(error.message, false); return; }
      }
      const next = { id:editing || crypto.randomUUID(), name:String(form.get('name')).trim(), title:String(form.get('title')).trim(), sender:String(form.get('sender')).trim(), color:String(form.get('color')), footer:String(form.get('footer')).trim(), showLogo:form.has('showLogo'), layout:String(form.get('layout')), showDue:form.has('showDue'), showReference:form.has('showReference') };
      if (!next.name) return;
      const before = structuredClone(data); data.templates = data.templates.filter(t => t.id !== next.id).concat(next); if (!data.defaultId) data.defaultId = next.id;
      try { await save(); editing = null; showEditor = false; draw(); showNotice('Template saved.', true); } catch (error) { data = before; showNotice(error.message, false); }
    };
  };
  body.onclick = async (event) => {
    const edit = event.target.closest('[data-template-edit]'); if (edit) { editing = edit.dataset.templateEdit; showEditor = true; draw(); return; }
    if (event.target.closest('[data-template-new]')) { editing = null; showEditor = true; draw(); return; }
    if (event.target.closest('[data-template-cancel]')) { editing = null; showEditor = false; draw(); return; }
    const use = event.target.closest('[data-template-default]'), del = event.target.closest('[data-template-delete]');
    if (!use && !del) return;
    const before = structuredClone(data);
    if (use) data.defaultId = use.dataset.templateDefault;
    if (del) { const id = del.dataset.templateDelete; if (!confirm('Delete this invoice template?')) return; data.templates = data.templates.filter(t => t.id !== id); if (data.defaultId === id) data.defaultId = data.templates[0]?.id || ''; if (editing === id) editing = null; }
    try { await save(); draw(); showNotice('Invoice templates updated.', true); } catch (error) { data = before; showNotice(error.message, false); }
  };
  draw(); panel.classList.add('open'); panel.setAttribute('aria-hidden','false'); document.getElementById('invoiceSettingsOverlay').classList.add('open');
}
async function renderSalesPreferences(client) {
  const settings = await api('get_org_settings', { client });
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Settings", jump: "settings_hub" }, { label: "Sales settings" }]) +
    iosTitle("Sales settings", null, "") +
    '<div class="ios-card" style="padding:20px;margin-bottom:14px"><h2>Invoice settings</h2><p class="ios-note">Set the prefix and manage invoice templates.</p><p><button type="button" class="btn" id="openInvoiceSettings">Manage templates</button></p>' +
    '<form id="salesSettingsForm" class="form-grid"><label class="ios-field"><span>Invoice prefix</span><input name="invoice_prefix" maxlength="30" required value="' + esc(settings.invoice_prefix || 'INV-') + '"></label><div><button class="btn primary" type="submit">Save settings</button></div></form></div>' +
    '<div class="ios-card" style="padding:20px;margin-bottom:14px"><h2>Online payments</h2><p><span class="ios-badge draft">Not connected</span></p><p class="ios-note">Online payment providers are not connected yet. Record payments manually on issued invoices.</p></div>' +
    '<div class="ios-card" style="padding:20px"><h2>Invoice reminders</h2><p><span class="ios-badge draft">Unavailable</span></p><p class="ios-note">Automatic email reminders are not available yet.</p></div></div>';
  document.getElementById('openInvoiceSettings').addEventListener('click', () => openInvoiceSettings(client).catch(error => showNotice(error.message, false)));
  document.getElementById('salesSettingsForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const prefix = String(new FormData(event.currentTarget).get('invoice_prefix') || '').trim();
    if (!prefix) { showNotice('Enter an invoice prefix.', false); return; }
    try { await apiWrite('update_org_settings', { client, invoice_prefix:prefix }); showNotice('Sales settings saved.', true); }
    catch (error) { showNotice(error.message, false); }
  });
}

async function renderRepeatingInvoicesSales(client) {
  const rows = await api("list_repeating", { client, kind: "invoice" }).catch(() => []);
  const query = __jbRepeatingSearch.trim(), status = __jbRepeatingStatus, today = todayHK();
  let filtered = rows.filter(r => (status === "all" || (status === "active" ? Number(r.active) !== 0 && (!r.end_date || r.end_date >= today) : Number(r.active) === 0 || (r.end_date && r.end_date < today))) && (!query || iosInvMatchesSearch([r.name, r.payload?.contact, r.every_n, r.unit, r.next_date, r.end_date], query)));
  const body = filtered.length
    ? '<div class="ios-table-wrap ios-inv-table"><table><thead><tr><th>Name</th><th>Contact</th><th>Every</th><th>Next invoice</th><th>End date</th><th>Status</th><th></th></tr></thead><tbody>' +
      filtered.map((r) => '<tr><td><strong>' + esc(r.name) + '</strong></td><td>' + esc(r.payload?.contact || '—') + '</td><td>' + esc(r.every_n + ' ' + r.unit) + '</td><td>' + esc(r.next_date || '—') + '</td><td>' + esc(r.end_date || 'No end date') + '</td><td><span class="ios-badge">' + (Number(r.active) === 0 || (r.end_date && r.end_date < today) ? 'Ended' : 'Active') + '</span></td><td><button type="button" class="invoice-action-icon" data-delete-repeating="' + esc(r.id) + '" aria-label="Delete repeating invoice"><svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg></button></td></tr>').join('') +
      '</tbody></table></div>'
    : '<div class="ios-card">' + iosEmpty(query ? "No repeating invoices match" : "No repeating invoices", "Create a repeating schedule to prepare invoices on a regular cycle.", '<button type="button" class="btn primary" data-jump="new_repeating_invoice">+ New</button>') + "</div>";
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Sales overview", jump: "sales_overview" }, { label: "Repeating invoices" }]) +
    iosTitle("Invoices", null, "") + invoiceListingToolbar("repeating_invoices", '<button type="button" data-ios-noop="import-repeating-invoices">Import</button>', '<button type="button" data-ios-export="repeating_invoices">Export</button>', 'data-jump="new_repeating_invoice"') + invoiceFilterMarkup("repeatingStatusFilter", "repeatingSearch", status, [{id:"all",label:"All",count:rows.length},{id:"active",label:"Active",count:rows.filter(r=>Number(r.active)!==0&&(!r.end_date||r.end_date>=today)).length},{id:"ended",label:"Ended",count:rows.filter(r=>Number(r.active)===0||(r.end_date&&r.end_date<today)).length}], query, "Search name, contact or schedule") + body + "</div>";
  wireInvoiceListingToolbar();
  document.getElementById("repeatingStatusFilter")?.addEventListener("change", ev => { __jbRepeatingStatus = ev.target.value || "all"; render(); });
  const search = document.getElementById("repeatingSearch");
  search?.addEventListener("input", () => { __jbRepeatingSearch = search.value; clearTimeout(search._timer); search._timer = setTimeout(() => render(), 180); });
  document.querySelectorAll("[data-delete-repeating]").forEach(button => button.addEventListener("click", async () => {
    if (!confirm("Delete this repeating invoice schedule?")) return;
    try { await apiWrite("delete_repeating", {client, id:Number(button.dataset.deleteRepeating)}); showNotice("Repeating invoice deleted.", true); await render(); }
    catch (error) { showNotice(error.message || String(error), false); }
  }));
}

const _booksHandleTabSales = typeof booksHandleTab === "function" ? booksHandleTab : null;
booksHandleTab = async function booksHandleTab(client) {
  const pageTitleEl = document.getElementById("pageTitle");
  if (pageTitleEl) { pageTitleEl.hidden = true; pageTitleEl.textContent = ""; }
  const salesTabs = new Set(["sales_overview","invoices","new_invoice","new_credit_note","new_quote","new_repeating_invoice","quotes","products","credit_notes_sales","customers","statements","online_payments","import_invoices","invoice_reminders","sales_preferences","repeating_invoices"]);
  const filters = document.querySelector(".page-filters");
  if (filters) filters.style.display = salesTabs.has(tab) ? "none" : "";
  if (tab === "sales_overview") return renderSalesOverview(client);
  if (tab === "invoices") return renderInvoicesSales(client);
  if (tab === "new_invoice") return renderNewInvoicePage(client);
  if (tab === "new_credit_note") return openInvoiceEditor(null, "credit_note");
  if (tab === "new_quote") return renderNewQuotePage(client);
  if (tab === "new_repeating_invoice") return openInvoiceEditor(null, "repeating_invoice");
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
  if (_booksHandleTabSales) return _booksHandleTabSales(client);
  return false;
};

document.addEventListener("click", (ev) => {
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
      "import-customers": "Customer import is not available yet.",
      "export-customers": "Customer export is not available yet.",
      "import-credit-notes": "Credit note import is not available yet.",
      "import-repeating-invoices": "Repeating invoice import is not available yet.",
    };
    showNotice(messages[kind] || "This action is not available yet.", false);
    return;
  }
  const exp = ev.target.closest('[data-ios-export]');
  if (exp) {
    const kind = exp.getAttribute('data-ios-export') || '';
    if (['invoices', 'credit-notes', 'repeating-invoices', 'sales'].includes(kind) || !kind) {
      ev.preventDefault();
      showNotice("Export downloads are not available yet.", false);
    }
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
