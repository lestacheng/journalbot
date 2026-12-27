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
  ["invoices","Invoices"],
  ["quotes","Quotes"],
  ["products","Products and services"],
  ["customers","Customers"],
  ["sales_preferences","Sales settings"],
];
let __jbInvStatus = "all";
let __jbInvSearch = "";
const __jbInvSelected = new Set();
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
  const mainIds = ["home","sales","purchases","reporting","accounting","tax","audit","files","contacts","projects","clients","chat"];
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
  if (typeof window.jbRenderSalesOverview === "function") {
    window.jbRenderSalesOverview({
      main: document.getElementById("main"),
      client,
      currency,
      invoices,
      quotes,
      ar,
    });
    return;
  }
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
    '<button type="button" class="ios-list-btn" data-jump="invoices"><span>View all invoices</span><span class="chev">›</span></button>'].join("");
  const moneyIn = '<div class="widget-metrics"><div><strong>' + moneyText(currency, iosSum(dueThisWeek, "outstanding")) + '</strong><span>Due this week</span></div><div><strong>' + moneyText(currency, iosSum(dueNextWeek, "outstanding")) + '</strong><span>Due next week</span></div></div>' +
    miniBars(awaitPay.slice(0, 8).map((d) => Number(d.outstanding || 0))) +
    '<p class="page-actions" style="margin-top:12px"><button type="button" class="btn" data-jump="invoices">View all invoices</button></p>';
  const debtors = topDebtors.length
    ? '<div class="mini-list">' + topDebtors.map((c) => '<div class="mini-row" style="display:flex;justify-content:space-between;gap:8px;margin:6px 0"><span>' + esc(c.name || c.customer || "") + '</span><strong>' + moneyText(currency, c.total) + '</strong></div>').join("") + "</div>"
    : iosEmpty("No contacts have an outstanding amount", "When customers owe you, the largest balances show up here.");
  const billable = iosEmpty("No billable expenses to invoice", "Expenses marked billable will appear here when that workflow is available.");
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
  return '<nav class="hs-seg-tabs" aria-label="Invoice pages">' + [
    ["invoices", "Invoice"], ["repeating_invoices", "Repeating invoice"], ["credit_notes_sales", "Credit note"],
  ].map(([tabId, label]) => '<button type="button" class="hs-seg-tab' + (active === tabId ? ' active' : '') + '" data-jump="' + tabId + '"' + (active === tabId ? ' aria-current="page"' : '') + '>' + label + '</button>').join('') + '</nav>';
}
function invoiceCommonActions() {
  return '<div class="ios-actions ios-inv-actions"><button type="button" class="btn" data-jump="statements">Send statements</button><button type="button" class="btn" data-jump="invoice_reminders">Invoice reminders</button></div>';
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
    const structured = f => {
      const read=value=>{try{const rows=JSON.parse(value || '[]');return Array.isArray(rows)?rows:[];}catch{return [];}};
      const figures=read(f.approved_tax_figures), exceptions=read(f.approved_exceptions);
      const figHtml = figures.length
        ? '<strong>Tax &amp; Audit Figures</strong><table class="approved-struct-table"><thead><tr><th>Item</th><th>Amount</th><th>Period</th><th>Source</th></tr></thead><tbody>' +
          figures.map(r => '<tr><td>'+esc(r.label||'')+'</td><td>'+esc([r.currency,r.amount].filter(Boolean).join(' '))+'</td><td>'+esc(r.period||'')+'</td><td>'+esc(r.source||'')+'</td></tr>').join('') +
          '</tbody></table>'
        : '';
      const excHtml = exceptions.length
        ? '<strong>Exceptions &amp; Follow-ups</strong><table class="approved-struct-table"><thead><tr><th>Exception</th><th>Resolution</th></tr></thead><tbody>' +
          exceptions.map(r => '<tr><td>'+esc(r.description||'')+(r.source?' <span class="hint">('+esc(r.source)+')</span>':'')+'</td><td>'+esc(r.resolution||'')+'</td></tr>').join('') +
          '</tbody></table>'
        : '';
      return figHtml + excHtml;
    };
    const renderAnalysis = (txt) => typeof jbRenderMarkdown === 'function' ? jbRenderMarkdown(txt, { stripJson: true }) : esc(String(txt || '').replace(/```(?:json)?[\s\S]*?```/gi, '').trim());
    openCrudDialog('Supporting files', '<p class="dialog-sub">Files must first be uploaded to this client in Files.</p>' +
      (data.attached.length ? '<ul style="list-style:none;padding:0;margin:0">' + data.attached.map(f => '<li style="padding:10px 0;border-bottom:1px solid var(--line)"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button type="button" class="btn small" data-file-open="' + esc(f.id) + '" data-file-name="' + esc(f.name) + '" data-file-mime="' + esc(f.mime) + '">📄 ' + esc(f.name) + '</button> <button type="button" class="btn small danger" data-unlink-record-file="' + esc(f.id) + '">Remove link</button></div>' + (f.approved_analysis ? '<details open style="margin-top:10px"><summary style="cursor:pointer;font-weight:600;font-size:13px">Approved AI Analysis</summary><div class="approved-analysis-box">' + renderAnalysis(f.approved_analysis) + '</div>'+structured(f)+'</details>' : '') + '</li>').join('') + '</ul>' : '<p>No supporting files linked.</p>') +
      (options.length ? '<div style="margin-top:12px;display:flex;gap:8px;align-items:end;flex-wrap:wrap"><label style="flex:1">Link a file <select id="recordFileSelect">' + options.map(f => '<option value="' + esc(f.id) + '">' + esc(f.name) + '</option>').join('') + '</select></label><button type="button" class="btn primary small" id="recordFileLink">Link file</button></div>' : ''), true);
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
  if (button) openRecordFiles(button.dataset.recordFiles, button.dataset.recordId || button.dataset.record);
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
  const overdueList = overdueOf(invoices);
  let rows = invoices;
  if (status === "draft") rows = draft;
  else if (status === "awaiting_approval") rows = [];
  else if (status === "awaiting_payment") rows = awaitPay;
  else if (status === "paid") rows = paid;
  else if (status === "overdue") rows = overdueList;
  if (query) {
    rows = rows.filter((d) => iosInvMatchesSearch([d.number, d.customer, iosInvStatusLabel(d, today), d.status, d.date, d.due_date, d.reference], query));
  }
  const statusOptions = [
    { id: "all", label: "All (" + invoices.length + ")" },
    { id: "draft", label: "Draft (" + draft.length + ")" },
    { id: "awaiting_approval", label: "Awaiting approval (0)" },
    { id: "awaiting_payment", label: "Awaiting payment (" + awaitPay.length + ")" },
    { id: "paid", label: "Paid (" + paid.length + ")" },
    { id: "overdue", label: "Overdue (" + overdueList.length + ")" },
  ];
  const hasActiveFilter = status !== "all" || Boolean(query);
  const filterHtml =
    '<label class="hs-status-wrap"><select id="invStatusFilter" aria-label="Filter invoices by status" style="height:34px;border-radius:6px;">' +
      statusOptions.map((o) => '<option value="' + esc(o.id) + '"' + (o.id === status ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') +
    '</select></label>' +
    (hasActiveFilter ? '<button type="button" class="pd-outline-btn" id="invClearFilters">Clear</button>' : '');
  const moreHtml =
    '<div class="ios-popover ios-inv-new">' +
      '<button type="button" class="pd-outline-icon-btn" data-invoice-more aria-haspopup="menu" aria-expanded="false" aria-label="More actions">⋯</button>' +
      '<div class="ios-popover-menu" data-invoice-more-menu hidden>' +
        '<button type="button" data-jump="import_invoices">Import</button>' +
        '<button type="button" data-ios-export="invoices">Export</button>' +
        '<button type="button" data-advances="invoice">Customer advances</button>' +
        '<button type="button" data-jump="statements">Send statements</button>' +
        '<button type="button" data-jump="invoice_reminders">Invoice reminders</button>' +
      '</div>' +
    '</div>';

  if (status !== "repeating" && __jbInvSort.key) rows = iosInvSortRows(rows, __jbInvSort, today);
  const allChecked = rows.length > 0 && rows.every((d) => __jbInvSelected.has(d.number));
  let body;
  if (hasActiveFilter && !rows.length && invoices.length) {
    body = '<div class="hs-table-wrap">' + iosEmpty("No invoices match your filters", "Try adjusting your status, customer, date range, or search query.", '<button type="button" class="btn" id="invClearEmpty">Clear filters</button>') + '</div>';
  } else if (!rows.length) {
    body = '<div class="hs-table-wrap">' + iosEmpty(
      "There are no items to display",
      status === "all" ? "Create a new invoice to get paid for your work." : "Nothing in this status right now.",
      '<button type="button" class="btn primary" data-jump="new_invoice">+ Invoice</button>'
    ) + '</div>';
  } else {
    body = '<div class="hs-table-wrap"><table><thead><tr>' +
      '<th class="hs-chk-col"><input type="checkbox" class="hs-chk" id="invSelectAll" aria-label="Select all invoices"' + (allChecked ? ' checked' : '') + '></th>' +
      iosInvSortHead() + '<th class="crm-act-col"></th></tr></thead><tbody>' +
      rows.map((d) => {
        const overdue = d.status === "issued" && Number(d.outstanding) > 0 && d.due_date && d.due_date < today;
        const st = overdue ? "Overdue" : (d.status === "issued" && Number(d.outstanding) <= 0 ? "Paid" : d.status);
        const checked = __jbInvSelected.has(d.number);
        const acts = '<button type="button" class="btn small" data-record-files="invoice" data-record-id="' + esc(d.number) + '">Files</button> <button type="button" class="btn small" data-record-history="invoice" data-record-id="' + esc(d.number) + '">History</button> <button type="button" class="invoice-action-icon invoice-menu-toggle" data-invoice-menu="' + esc(d.number) + '" data-status="' + esc(d.status) + '" data-who="' + esc(d.customer || '') + '" data-amt="' + esc(d.outstanding || 0) + '" aria-label="Actions for ' + esc(d.number) + '" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg></button>';
        return '<tr>' +
          '<td class="hs-chk-col"><input type="checkbox" class="hs-chk" data-inv-chk="' + esc(d.number) + '" aria-label="Select ' + esc(d.number) + '"' + (checked ? ' checked' : '') + '></td>' +
          '<td><button type="button" class="invoice-preview-link" data-invoice-preview="' + esc(d.number) + '">' + esc(d.number) + '</button></td>' +
          '<td>' + esc(d.customer || "--") + '</td>' +
          '<td>' + esc(d.date || "--") + '</td>' +
          '<td>' + esc(d.due_date || "--") + '</td>' +
          '<td><span class="ios-badge' + (overdue ? " overdue" : d.status === "draft" ? " draft" : "") + '">' + esc(st) + '</span></td>' +
          '<td class="num">' + moneyText(d.currency || currency, d.total) + '</td>' +
          '<td class="num">' + (d.status === "issued" ? moneyText(d.currency || currency, d.outstanding) : "--") + '</td>' +
          '<td class="hs-acts-col">' + acts + '</td></tr>';
      }).join("") + '</tbody></table></div>';
  }

  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    window.jbPdShell.render({
      parent: "Sales",
      parentJump: "invoices",
      title: "Invoices",
      searchId: "invSearch",
      searchPlaceholder: "Search Invoices",
      searchValue: __jbInvSearch || "",
      splitBtn: {
        label: "+ Invoice",
        attrs: 'data-jump="new_invoice"',
        menuItems: [
          { label: "New invoice", attrs: 'data-jump="new_invoice"' },
          { label: "New repeating invoice", attrs: 'data-jump="new_repeating_invoice"' },
          { label: "New credit note", attrs: 'data-jump="new_credit_note"' },
          { label: "New quote", attrs: 'data-jump="new_quote"' },
        ],
      },
      navButtons: [
        { label: "Invoices", jump: "invoices", active: true },
        { label: "Repeating invoices", jump: "repeating_invoices" },
        { label: "Credit notes", jump: "credit_notes_sales" },
      ],
      countText: rows.length + (rows.length === 1 ? " invoice" : " invoices"),
      refreshId: "invRefreshBtn",
      filterHtml,
      moreHtml,
      bodyHtml: body,
    }) + '</div>';
  window.jbPdShell.wire(() => render());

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
  const clearAll = () => {
    __jbInvStatus = "all";
    __jbInvSearch = "";
    render();
  };
  document.getElementById("invClearFilters")?.addEventListener("click", clearAll);
  document.getElementById("invClearEmpty")?.addEventListener("click", clearAll);
  document.getElementById("invSelectAll")?.addEventListener("change", (ev) => {
    const on = ev.target.checked;
    rows.forEach((d) => { if (on) __jbInvSelected.add(d.number); else __jbInvSelected.delete(d.number); });
    document.querySelectorAll("#main [data-inv-chk]").forEach((cb) => { cb.checked = on; });
  });
  document.querySelectorAll("#main [data-inv-chk]").forEach((cb) => {
    cb.addEventListener("change", () => {
      const num = cb.getAttribute("data-inv-chk");
      if (cb.checked) __jbInvSelected.add(num); else __jbInvSelected.delete(num);
      const selAll = document.getElementById("invSelectAll");
      if (selAll) selAll.checked = rows.length > 0 && rows.every((d) => __jbInvSelected.has(d.number));
    });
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

// Global sliding bulk selection bar for all Accounting .hs-table-wrap checkbox tables
(function initAccountingTableSelectionBar() {
  if (window.__jbAccSelBarInit) return;
  window.__jbAccSelBarInit = true;

  function syncWrapSelection(wrap) {
    if (!wrap) return;
    const headChk = wrap.querySelector("thead .hs-chk");
    const rowChks = [...wrap.querySelectorAll("tbody .hs-chk")];
    const checked = rowChks.filter((c) => c.checked);
    const n = checked.length;
    if (headChk) {
      headChk.checked = rowChks.length > 0 && n === rowChks.length;
      headChk.indeterminate = n > 0 && n < rowChks.length;
    }
    let bar = wrap.previousElementSibling;
    if (!bar || !bar.classList.contains("jb-acc-sel-bar")) {
      if (n === 0) return;
      bar = document.createElement("div");
      bar.className = "crm-selection-bar jb-acc-sel-bar";
      bar.setAttribute("aria-hidden", "true");
      bar.innerHTML =
        '<span class="crm-sel-count" data-acc-sel-count></span>' +
        '<button type="button" class="crm-sel-btn" data-acc-sel-export>' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>' +
        "<span>Export selected CSV</span></button>" +
        '<button type="button" class="crm-sel-close" data-acc-sel-clear title="Clear selection" aria-label="Clear selection">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>';
      wrap.parentNode?.insertBefore(bar, wrap);
      bar.querySelector("[data-acc-sel-clear]")?.addEventListener("click", () => {
        wrap.querySelectorAll(".hs-chk").forEach((c) => {
          if (c.checked) {
            c.checked = false;
            c.dispatchEvent(new Event("change", { bubbles: true }));
          }
        });
        syncWrapSelection(wrap);
      });
      bar.querySelector("[data-acc-sel-export]")?.addEventListener("click", () => {
        const table = wrap.querySelector("table");
        if (!table) return;
        const headers = [...table.querySelectorAll("thead th")].slice(1).map((th) => th.textContent.replace(/[▲▼↕]/g, "").trim()).filter((h, i, arr) => i < arr.length - 1 || h);
        const selRows = [...table.querySelectorAll("tbody tr")].filter((tr) => tr.querySelector(".hs-chk")?.checked);
        const csvCell = (v) => {
          const s = String(v ?? "").replace(/\s+/g, " ").trim();
          return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
        };
        const lines = [headers.map(csvCell).join(",")].concat(
          selRows.map((tr) => [...tr.querySelectorAll("td")].slice(1, 1 + headers.length).map((td) => csvCell(td.textContent)).join(","))
        );
        const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "selected-records.csv";
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 300);
      });
      requestAnimationFrame(() => {
        bar.classList.add("is-open");
        bar.setAttribute("aria-hidden", "false");
      });
    } else {
      bar.classList.toggle("is-open", n > 0);
      bar.setAttribute("aria-hidden", String(n === 0));
    }
    const cnt = bar.querySelector("[data-acc-sel-count]");
    if (cnt && n > 0) cnt.textContent = n + (n === 1 ? " item selected" : " items selected");
  }

  document.addEventListener("change", (ev) => {
    const chk = ev.target.closest(".hs-table-wrap .hs-chk");
    if (!chk) return;
    const wrap = chk.closest(".hs-table-wrap");
    if (!wrap) return;
    if (chk.closest("thead")) {
      const on = chk.checked;
      wrap.querySelectorAll("tbody .hs-chk").forEach((c) => { c.checked = on; });
    }
    setTimeout(() => syncWrapSelection(wrap), 0);
  });
})();

// Shared Pipedrive-style Page Shell Component (Top Nav + Action Bar + Condition Bar + Table Area)
window.jbPdShell = (function () {
  const escHtml = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function render(opts = {}) {
    const {
      parent = "",
      parentJump = "",
      title = "",
      searchId = "",
      searchPlaceholder = "Search",
      searchValue = "",
      splitBtn = null, // { label, attrs, menuItems: [{ label, attrs }] }
      navButtons = [], // [{ label, jump, active }]
      countText = "",
      refreshId = "",
      filterHtml = "",
      moreHtml = "",
      condBarHtml = "",
      bodyHtml = "",
    } = opts;

    const isRailCollapsed = () => !!document.getElementById("topbar")?.classList.contains("rail-collapsed");
    const railToggleSvg = (collapsed) =>
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (collapsed ? '<path d="M4 8l4 4-4 4"/>' : '<path d="M8 8l-4 4 4 4"/>') +
      '<line x1="11" y1="6" x2="21" y2="6"/><line x1="13" y1="12" x2="21" y2="12"/><line x1="11" y1="18" x2="21" y2="18"/>' +
      "</svg>";
    const collapsed = isRailCollapsed();

    const topNav =
      '<div class="pd-topbar">' +
        '<div class="pd-crumb">' +
          '<button type="button" class="pd-rail-toggle" data-pd-rail-toggle aria-label="' + (collapsed ? "Expand navigation" : "Collapse navigation") + '" title="' + (collapsed ? "Expand navigation" : "Collapse navigation") + '">' + railToggleSvg(collapsed) + "</button>" +
          (parent
            ? (parentJump
                ? '<button type="button" class="pd-crumb-parent" data-jump="' + escHtml(parentJump) + '">' + escHtml(parent) + "</button>"
                : '<span class="pd-crumb-parent">' + escHtml(parent) + "</span>") +
              '<span class="pd-crumb-sep">/</span>'
            : "") +
          '<span class="pd-crumb-cur">' + escHtml(title) + "</span>" +
        "</div>" +
        (searchId
          ? '<div class="pd-topbar-center"><label class="pd-global-search">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
            '<input type="search" id="' + escHtml(searchId) + '" aria-label="' + escHtml(searchPlaceholder) + '" placeholder="' + escHtml(searchPlaceholder) + '" autocomplete="off" value="' + escHtml(searchValue) + '">' +
            "</label></div>"
          : "") +
      "</div>";

    let splitHtml = "";
    if (splitBtn) {
      const hasMenu = Array.isArray(splitBtn.menuItems) && splitBtn.menuItems.length > 0;
      splitHtml =
        '<div class="ios-popover pd-split-btn">' +
          '<button type="button" class="pd-split-main"' + (hasMenu ? "" : ' style="border-radius:6px;"') + " " + (splitBtn.attrs || "") + ">" + escHtml(splitBtn.label) + "</button>" +
          (hasMenu
            ? '<button type="button" class="pd-split-caret" data-pd-split-caret aria-haspopup="menu" aria-expanded="false" aria-label="More create options">▾</button>' +
              '<div class="ios-popover-menu" data-pd-split-menu role="menu" hidden style="left:0;right:auto;top:calc(100% + 4px);">' +
              splitBtn.menuItems.map((m) => '<button type="button" role="menuitem" ' + (m.attrs || "") + ">" + escHtml(m.label) + "</button>").join("") +
              "</div>"
            : "") +
        "</div>";
    }

    const useTabRow = navButtons.length >= 2;
    const navHtml = !useTabRow
      ? navButtons.map((b) =>
          '<button type="button" class="pd-outline-btn' + (b.active ? " active" : "") + '" data-jump="' + escHtml(b.jump) + '"' + (b.active ? ' aria-current="page"' : "") + ">" + escHtml(b.label) + "</button>"
        ).join("")
      : "";
    const navTabRowHtml = useTabRow
      ? '<nav class="hs-seg-tabs" aria-label="Section tabs">' +
        navButtons.map((b) =>
          '<button type="button" class="hs-seg-tab' + (b.active ? " active" : "") + '" data-jump="' + escHtml(b.jump) + '"' + (b.active ? ' aria-current="page"' : "") + ">" + escHtml(b.label) + "</button>"
        ).join("") +
        "</nav>"
      : "";

    const countHtml = countText
      ? '<span class="pd-count-chip">' +
        (refreshId
          ? '<button type="button" class="pd-refresh-btn" id="' + escHtml(refreshId) + '" data-pd-refresh title="Refresh" aria-label="Refresh">' +
            '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg></button>'
          : "") +
        "<span>" + escHtml(countText) + "</span></span>"
      : "";

    const hasActionBar = Boolean(splitHtml || navHtml || countHtml || filterHtml || moreHtml);
    const actionBar = hasActionBar
      ? '<div class="pd-actionbar">' +
          '<div class="pd-actionbar-left">' + splitHtml + navHtml + "</div>" +
          '<div class="pd-actionbar-right">' + countHtml + filterHtml + moreHtml + "</div>" +
        "</div>"
      : "";

    const condInner = [navTabRowHtml, condBarHtml].filter(Boolean).join("");
    const condBar = condInner ? '<div class="pd-condbar">' + condInner + "</div>" : "";

    return '<div class="pd-page">' + topNav + actionBar + condBar + '<div class="pd-table-area">' + bodyHtml + "</div></div>";
  }

  function wire(onRefresh) {
    document.querySelectorAll("#main [data-pd-split-caret]").forEach((caret) => {
      const menu = caret.parentElement?.querySelector("[data-pd-split-menu]");
      caret.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (!menu) return;
        menu.hidden = !menu.hidden;
        caret.setAttribute("aria-expanded", String(!menu.hidden));
      });
      menu?.addEventListener("click", () => {
        menu.hidden = true;
        caret.setAttribute("aria-expanded", "false");
      });
    });
    if (typeof onRefresh === "function") {
      document.querySelectorAll("#main [data-pd-refresh]").forEach((btn) => {
        btn.addEventListener("click", () => onRefresh());
      });
    }
    if (!window.__jbPdSplitOutside) {
      window.__jbPdSplitOutside = true;
      document.addEventListener("click", (ev) => {
        if (ev.target.closest("[data-pd-split-menu], [data-pd-split-caret]")) return;
        document.querySelectorAll("[data-pd-split-menu]").forEach((m) => { m.hidden = true; });
        document.querySelectorAll("[data-pd-split-caret]").forEach((b) => { b.setAttribute("aria-expanded", "false"); });
      });
    }
  }

  if (!window.__jbPdRailToggleBound) {
    window.__jbPdRailToggleBound = true;
    document.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-pd-rail-toggle]");
      if (!btn) return;
      document.getElementById("railWidthToggle")?.click();
      const nowCollapsed = !!document.getElementById("topbar")?.classList.contains("rail-collapsed");
      document.querySelectorAll("[data-pd-rail-toggle]").forEach((b) => {
        b.setAttribute("aria-label", nowCollapsed ? "Expand navigation" : "Collapse navigation");
        b.setAttribute("title", nowCollapsed ? "Expand navigation" : "Collapse navigation");
        b.innerHTML =
          '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          (nowCollapsed ? '<path d="M4 8l4 4-4 4"/>' : '<path d="M8 8l-4 4 4 4"/>') +
          '<line x1="11" y1="6" x2="21" y2="6"/><line x1="13" y1="12" x2="21" y2="12"/><line x1="11" y1="18" x2="21" y2="18"/>' +
          "</svg>";
      });
    });
  }

  return { render, wire };
})();
