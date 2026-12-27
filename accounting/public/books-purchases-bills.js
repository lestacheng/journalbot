// JournalBot Purchases — JournalBot page layouts with iOS / iPad styling (theme accent)
// Mirrors Sales/Invoices patterns. Standard six Purchases menu items.
(function injectPurchasesIosCss() {
  if (document.getElementById("jb-purchases-ios-style")) return;
  const s = document.createElement("style");
  s.id = "jb-purchases-ios-style";
  s.textContent = [
    ".ios-purchases { max-width:1180px; margin:0 auto; padding:12px 20px 48px; font-family:-apple-system,BlinkMacSystemFont,\"SF Pro Text\",\"SF Pro Display\",\"Segoe UI\",system-ui,sans-serif; }",
    ".ios-purchases .ios-setup { background:var(--card); border-radius:18px; padding:28px 24px; box-shadow:0 1px 0 rgba(0,0,0,.04),0 8px 24px rgba(29,36,51,.04); }",
    ".ios-purchases .ios-setup h2 { margin:0 0 8px; font-size:22px; letter-spacing:-.02em; }",
    ".ios-purchases .ios-setup p { margin:0 0 12px; color:var(--muted); line-height:1.45; }",
    ".ios-purchases .ios-setup ul { margin:0 0 18px; padding-left:18px; color:var(--ink); }",
    ".ios-purchases .ios-setup li { margin:6px 0; }",
    ".ios-purchases .ios-settings-list { display:flex; flex-direction:column; gap:0; background:var(--card); border-radius:18px; overflow:hidden; box-shadow:0 1px 0 rgba(0,0,0,.04),0 8px 24px rgba(29,36,51,.04); }",
    ".ios-purchases .ios-settings-list button { display:flex; flex-direction:column; align-items:flex-start; gap:4px; width:100%; border:0; border-top:1px solid color-mix(in srgb, var(--line) 80%, transparent); background:transparent; padding:16px 18px; font:inherit; text-align:left; cursor:pointer; color:inherit; }",
    ".ios-purchases .ios-settings-list button:first-child { border-top:0; }",
    ".ios-purchases .ios-settings-list button:hover { background:color-mix(in srgb, var(--ink) 3%, transparent); }",
    ".ios-purchases .ios-settings-list strong { font-size:15px; color:var(--accent); }",
    ".ios-purchases .ios-settings-list span { font-size:13px; color:var(--muted); }",
    ".ios-purchases .ios-chart-placeholder { height:160px; border-radius:12px; background:linear-gradient(180deg, color-mix(in srgb, var(--accent) 6%, #fff), transparent); border:1px dashed color-mix(in srgb, var(--line) 90%, transparent); display:flex; align-items:center; justify-content:center; color:var(--muted); font-size:13px; margin:8px 0 12px; }",
    ".ios-purchases .ios-adv-filters { display:flex; flex-wrap:wrap; align-items:flex-end; gap:10px; margin:0 0 12px; padding:12px 14px; background:color-mix(in srgb, var(--ink) 3%, var(--card)); border-radius:14px; border:1px solid color-mix(in srgb, var(--line) 85%, transparent); }",
    ".ios-purchases .ios-adv-filters .ios-field { margin:0; }",
    ".ios-purchases .ios-adv-filters .ios-field > span { font-size:11px; }",
    ".ios-purchases .ios-adv-filters input[type=date], .ios-purchases .ios-adv-filters select { min-height:36px; }",
    ".ios-purchases .ios-filter-panel { position:absolute; top:calc(100% + 6px); left:0; z-index:40; min-width:260px; max-width:min(340px, calc(100vw - 28px)); background:var(--card); border:1px solid var(--line); border-radius:14px; box-shadow:0 16px 40px rgba(0,0,0,.16); padding:12px 14px; }",
    ".ios-purchases .ios-filter-panel label { display:flex; align-items:flex-start; gap:10px; margin:8px 0; font-size:13px; cursor:pointer; }",
    ".ios-purchases .ios-filter-panel label input { margin-top:2px; }",
    ".ios-purchases .ios-filter-panel .ios-note { margin-top:8px; }",
    ".ios-purchases .ios-cols-panel { position:absolute; top:calc(100% + 6px); right:0; z-index:40; min-width:200px; background:var(--card); border:1px solid var(--line); border-radius:14px; box-shadow:0 16px 40px rgba(0,0,0,.16); padding:8px; }",
    ".ios-purchases .ios-cols-panel label { display:flex; align-items:center; gap:10px; padding:8px 10px; border-radius:10px; font-size:13px; cursor:pointer; }",
    ".ios-purchases .ios-cols-panel label:hover { background:color-mix(in srgb, var(--ink) 5%, transparent); }",
    ".ios-purchases .ios-cols-panel label input:disabled { opacity:.5; }",
    ".ios-purchases .ios-tool-row { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:0 0 10px; }",
    ".ios-purchases .ios-history { margin-top:16px; background:var(--card); border-radius:18px; box-shadow:0 1px 0 rgba(0,0,0,.04),0 8px 24px rgba(29,36,51,.04); padding:16px 18px; }",
    ".ios-purchases .ios-history h3 { margin:0 0 10px; font-size:16px; }",
    ".ios-purchases .ios-history ul { margin:0; padding:0; list-style:none; }",
    ".ios-purchases .ios-history li { padding:10px 0; border-top:1px solid color-mix(in srgb, var(--line) 80%, transparent); font-size:13px; }",
    ".ios-purchases .ios-history li:first-child { border-top:0; }",
    ".ios-purchases .ios-history .when { color:var(--muted); font-size:12px; display:block; margin-bottom:2px; }",
    ".ios-purchases .ios-attach-box { margin:12px 0 0; padding:14px; border:1px dashed color-mix(in srgb, var(--line) 90%, transparent); border-radius:14px; background:color-mix(in srgb, var(--ink) 2%, var(--card)); }",
    ".ios-purchases .ios-attach-box strong { display:block; margin-bottom:6px; font-size:14px; }",
    ".ios-purchases .ios-dup-list { display:grid; gap:10px; }",
    ".ios-purchases .ios-dup-card { padding:12px 14px; border-radius:14px; background:color-mix(in srgb, var(--ink) 3%, var(--card)); border:1px solid color-mix(in srgb, var(--line) 85%, transparent); }",
    ".ios-purchases .ios-projection-bars { display:flex; align-items:flex-end; gap:4px; height:120px; margin:10px 0; padding:0 4px; }",
    ".ios-purchases .ios-projection-bars span { flex:1; min-width:6px; border-radius:4px 4px 0 0; background:color-mix(in srgb, var(--accent) 55%, #94a3b8); }",
    ".ios-purchases .ios-supplier-tabs { margin-bottom:14px; }",
    ".ios-purchases .ios-inv-table td { white-space:nowrap; }",
    "@media (min-width:721px) { .ios-purchases { max-width:1340px; } .ios-purchases .ios-inv-table td, .ios-purchases .ios-inv-table th, .ios-purchases .ios-inv-table .ios-sort-btn { padding-left:10px; padding-right:10px; } }",
    ".ios-purchases .ios-inv-table .ios-badge { white-space:nowrap; }",
    ".ios-purchases .ios-inv-table .row-actions { flex-wrap:nowrap; white-space:nowrap; }",
    "@media (max-width:720px) { .ios-purchases { padding:10px 14px 40px; } }"
  ].join("\n");
  document.head.appendChild(s);
})();

const PURCHASES_FORM_TABS = new Set([
  "new_bill","new_repeating_bill","new_purchase_credit_note","new_purchase_order",
  "import_bills","repeating_bills","credit_notes_purchase","purchases_settings",
  "expense_settings","network_connections"
]);
const PURCHASES_MENU_TABS = [
  ["bills","Bills"],
  ["purchase_orders","Purchase orders"],
  ["expenses","Expenses"],
  ["suppliers","Suppliers"],
  ["purchases_settings","Purchases settings"],
];

let __jbBillStatus = "all";
let __jbBillSearch = "";
let __jbBillSort = { key: "", dir: "asc" };
let __jbPoStatus = "all";
let __jbPoSearch = "";
let __jbPoSort = { key: "", dir: "asc" };

function purchaseDocumentTabs(active) {
  return '<nav class="hs-seg-tabs" aria-label="Bills pages">' + [
    ["bills", "Bills"], ["repeating_bills", "Repeating bills"], ["credit_notes_purchase", "Credit notes"],
  ].map(([tabId, label]) => '<button type="button" class="hs-seg-tab' + (active === tabId ? ' active' : '') + '" data-jump="' + tabId + '"' + (active === tabId ? ' aria-current="page"' : '') + '>' + label + '</button>').join('') + '</nav>';
}

const IOS_BILL_COL_DEFS = [
  { id: "number", label: "Number", sort: "number", num: false, always: true },
  { id: "contact", label: "Contact", sort: "contact", num: false, always: true },
  { id: "date", label: "Date", sort: "date", num: false },
  { id: "due", label: "Due", sort: "due", num: false },
  { id: "status", label: "Status", sort: "status", num: false },
  { id: "reference", label: "Reference", sort: "reference", num: false },
  { id: "total", label: "Total", sort: "total", num: true },
  { id: "owed", label: "Owed", sort: "owed", num: true },
];
const IOS_PO_COL_DEFS = [
  { id: "number", label: "Number", sort: "number", num: false, always: true },
  { id: "contact", label: "Contact", sort: "contact", num: false, always: true },
  { id: "date", label: "Date", sort: "date", num: false },
  { id: "delivery", label: "Delivery", sort: "delivery", num: false },
  { id: "reference", label: "Reference", sort: "reference", num: false },
  { id: "status", label: "Status", sort: "status", num: false },
  { id: "sent", label: "Sent", sort: "sent", num: false },
  { id: "currency", label: "Currency", sort: "currency", num: false },
  { id: "files", label: "Files", sort: "files", num: false },
  { id: "total", label: "Total", sort: "total", num: true },
];

function iosDefaultCols(defs) {
  const o = {};
  for (const d of defs) o[d.id] = true;
  return o;
}

let __jbBillDateFrom = "";
let __jbBillDateTo = "";
let __jbBillDateType = "any"; // any | transaction | due | paid
let __jbBillFilter = { showVoided: false, showOverdueOnly: false, includeCreditNotes: false };
let __jbBillCols = iosDefaultCols(IOS_BILL_COL_DEFS);
let __jbBillAdvOpen = false;
let __jbPoDateFrom = "";
let __jbPoDateTo = "";
let __jbPoDateType = "any"; // any | order | delivery
let __jbPoFilter = { showVoided: false };
let __jbPoCols = iosDefaultCols(IOS_PO_COL_DEFS);
let __jbPoAdvOpen = false;
let __jbSupplierTab = "suppliers"; // all | customers | suppliers | archived | groups | smart
let __jbBillNotes = "";
let __jbLastBillExportRows = [];
let __jbLastPoExportRows = [];

function iosPurchasesExtraCss() {
  return [
    ".ios-purchases .ios-adv-filters { display:flex; flex-wrap:wrap; align-items:flex-end; gap:10px; margin:0 0 12px; padding:12px 14px; background:color-mix(in srgb, var(--ink) 3%, var(--card)); border-radius:14px; border:1px solid color-mix(in srgb, var(--line) 85%, transparent); }",
    ".ios-purchases .ios-adv-filters .ios-field { margin:0; }",
    ".ios-purchases .ios-adv-filters .ios-field > span { font-size:11px; }",
    ".ios-purchases .ios-adv-filters input[type=date], .ios-purchases .ios-adv-filters select { min-height:36px; }",
    ".ios-purchases .ios-filter-panel { position:absolute; top:calc(100% + 6px); left:0; z-index:40; min-width:260px; max-width:min(340px, calc(100vw - 28px)); background:var(--card); border:1px solid var(--line); border-radius:14px; box-shadow:0 16px 40px rgba(0,0,0,.16); padding:12px 14px; }",
    ".ios-purchases .ios-filter-panel label { display:flex; align-items:flex-start; gap:10px; margin:8px 0; font-size:13px; cursor:pointer; }",
    ".ios-purchases .ios-filter-panel label input { margin-top:2px; }",
    ".ios-purchases .ios-filter-panel .ios-note { margin-top:8px; }",
    ".ios-purchases .ios-cols-panel { position:absolute; top:calc(100% + 6px); right:0; z-index:40; min-width:200px; background:var(--card); border:1px solid var(--line); border-radius:14px; box-shadow:0 16px 40px rgba(0,0,0,.16); padding:8px; }",
    ".ios-purchases .ios-cols-panel label { display:flex; align-items:center; gap:10px; padding:8px 10px; border-radius:10px; font-size:13px; cursor:pointer; }",
    ".ios-purchases .ios-cols-panel label:hover { background:color-mix(in srgb, var(--ink) 5%, transparent); }",
    ".ios-purchases .ios-cols-panel label input:disabled { opacity:.5; }",
    ".ios-purchases .ios-tool-row { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:0 0 10px; }",
    ".ios-purchases .ios-history { margin-top:16px; background:var(--card); border-radius:18px; box-shadow:0 1px 0 rgba(0,0,0,.04),0 8px 24px rgba(29,36,51,.04); padding:16px 18px; }",
    ".ios-purchases .ios-history h3 { margin:0 0 10px; font-size:16px; }",
    ".ios-purchases .ios-history ul { margin:0; padding:0; list-style:none; }",
    ".ios-purchases .ios-history li { padding:10px 0; border-top:1px solid color-mix(in srgb, var(--line) 80%, transparent); font-size:13px; }",
    ".ios-purchases .ios-history li:first-child { border-top:0; }",
    ".ios-purchases .ios-history .when { color:var(--muted); font-size:12px; display:block; margin-bottom:2px; }",
    ".ios-purchases .ios-attach-box { margin:12px 0 0; padding:14px; border:1px dashed color-mix(in srgb, var(--line) 90%, transparent); border-radius:14px; background:color-mix(in srgb, var(--ink) 2%, var(--card)); }",
    ".ios-purchases .ios-attach-box strong { display:block; margin-bottom:6px; font-size:14px; }",
    ".ios-purchases .ios-dup-list { display:grid; gap:10px; }",
    ".ios-purchases .ios-dup-card { padding:12px 14px; border-radius:14px; background:color-mix(in srgb, var(--ink) 3%, var(--card)); border:1px solid color-mix(in srgb, var(--line) 85%, transparent); }",
    ".ios-purchases .ios-projection-bars { display:flex; align-items:flex-end; gap:4px; height:120px; margin:10px 0; padding:0 4px; }",
    ".ios-purchases .ios-projection-bars span { flex:1; min-width:6px; border-radius:4px 4px 0 0; background:color-mix(in srgb, var(--accent) 55%, #94a3b8); }",
    ".ios-purchases .ios-supplier-tabs { margin-bottom:14px; }",
  ].join("\n");
}

function iosBillReference(d) {
  if (d.reference) return String(d.reference);
  const memo = String(d.memo || "");
  if (!memo) return "";
  const parts = memo.split(" · ");
  return parts[0] || memo;
}
function iosBillPaidDate(d) {
  return d.paid_date || "";
}
function iosBillInDateRange(d, from, to, dateType) {
  if (!from && !to) return true;
  let value = "";
  if (dateType === "due") value = d.due_date || "";
  else if (dateType === "paid") value = iosBillPaidDate(d);
  else if (dateType === "transaction") value = d.date || "";
  else {
    // any: match if any of the dates fall in range
    const candidates = [d.date, d.due_date, iosBillPaidDate(d)].filter(Boolean);
    if (!candidates.length) return !(from || to);
    return candidates.some((v) => (!from || v >= from) && (!to || v <= to));
  }
  if (!value) return false;
  if (from && value < from) return false;
  if (to && value > to) return false;
  return true;
}
function iosPoInDateRange(d, from, to, dateType) {
  if (!from && !to) return true;
  let value = "";
  if (dateType === "delivery") value = d.delivery_date || "";
  else if (dateType === "order") value = d.date || "";
  else {
    const candidates = [d.date, d.delivery_date].filter(Boolean);
    if (!candidates.length) return !(from || to);
    return candidates.some((v) => (!from || v >= from) && (!to || v <= to));
  }
  if (!value) return false;
  if (from && value < from) return false;
  if (to && value > to) return false;
  return true;
}
function iosPoReference(d) {
  if (d.reference) return String(d.reference);
  return String(d.memo || "");
}
function iosPoSentLabel(d) {
  if (d.sent === true || d.sent === "yes" || d.sent_at) return "Sent";
  if (d.status === "draft" || d.status === "awaiting_approval") return "—";
  // No send-tracking field in JournalBot; approved/billed are not proof of email send.
  return "—";
}
function iosCsvEscape(v) {
  let s = String(v == null ? "" : v);
  if (/^[=+@\t\r]|^-(?!\d+(\.\d+)?$)/.test(s)) s = "'" + s;
  if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}
function iosDownloadCsv(filename, headers, rows) {
  const lines = [headers.map(iosCsvEscape).join(",")].concat(rows.map((r) => r.map(iosCsvEscape).join(",")));
  const blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function iosParseCsv(text) {
  const rows = [];
  let row = [];
  let cur = "";
  let inQ = false;
  const src = String(text || "").replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQ) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cur += '"'; i++; }
        else inQ = false;
      } else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ",") { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cur); cur = "";
      if (row.some((c) => String(c).trim() !== "")) rows.push(row);
      row = [];
    } else cur += ch;
  }
  row.push(cur);
  if (row.some((c) => String(c).trim() !== "")) rows.push(row);
  return rows;
}
function iosFindDuplicates(bills) {
  const groups = new Map();
  for (const d of bills) {
    if (d.status === "void") continue;
    const key = [String(d.supplier || d.contact || "").toLowerCase(), String(d.date || ""), Number(d.total || 0).toFixed(2)].join("|");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(d);
  }
  return [...groups.values()].filter((g) => g.length > 1);
}


(function ensurePurchasesTabs() {
  const purchases = (typeof sections !== "undefined") && sections.find((s) => s.id === "purchases");
  if (!purchases) return;
  // Trim visible menu sources later; keep form/list tabs registered for selectTab.
  const extra = [
    ["purchases_settings","Purchases settings"],
    ["import_bills","Import bills"],
    ["expense_settings","Expense settings"],
    ["network_connections","Network connections"],
    ["new_bill","New bill"],
    ["new_repeating_bill","New repeating bill"],
    ["new_purchase_credit_note","New credit note"],
    ["new_purchase_order","New purchase order"],
    ["repeating_bills","Repeating bills"],
    ["credit_notes_purchase","Credit notes"],
  ];
  for (const row of extra) {
    if (!purchases.tabs.some(([id]) => id === row[0])) purchases.tabs.push(row);
  }
})();

const _renderTopnavPurchases = typeof renderTopnav === "function" ? renderTopnav : null;
renderTopnav = function renderTopnav() {
  const nav = document.getElementById("topnav");
  if (!nav || typeof sections === "undefined") return;
  const mainIds = ["home","sales","purchases","reporting","accounting","tax","audit","files","contacts","projects","clients","chat"];
  nav.innerHTML = sections.filter((s) => mainIds.includes(s.id)).map((section) => {
    const on = activeSection === section.id ? " on" : "";
    let sourceTabs;
    if (section.id === "sales" && typeof SALES_MENU_TABS !== "undefined") sourceTabs = SALES_MENU_TABS;
    else if (section.id === "purchases") sourceTabs = PURCHASES_MENU_TABS;
    else sourceTabs = (section.tabs || []).filter(([id]) => !(typeof SALES_FORM_TABS !== "undefined" && SALES_FORM_TABS.has(id)) && !PURCHASES_FORM_TABS.has(id));
    const tabs = sourceTabs.map(([id, label]) => {
      const text = (typeof label === "string" && label.indexOf(".") > -1 && typeof t === "function") ? t(label) : label;
      const cls = tab === id ? "on" : "";
      return '<button type="button" data-tab="' + id + '" class="' + cls + '">' + esc(text) + "</button>";
    }).join("");
    const dd = section.directTab ? "" : '<div class="topnav-dd">' + tabs + "</div>";
    return '<div class="topnav-item" data-section="' + section.id + '"><button type="button" class="topnav-btn' + on + '" data-section-btn="' + section.id + '">' + esc(section.label || section.id) + "</button>" + dd + "</div>";
  }).join("");
};

function iosPurchasesShell(inner) {
  return '<div class="ios-sales ios-purchases">' + inner + "</div>";
}

async function renderPurchasesOverviewIos(client) {
  const [bills, pos, ap] = await Promise.all([
    api("list_bills", { client }).catch(() => []),
    api("list_purchase_orders", { client }).catch(() => []),
    api("payables_ageing", { client, as_of: document.getElementById("to")?.value || todayHK() }).catch(() => ({ suppliers: [], currency: iosSalesCurrency(client), totals: { total: 0 } })),
  ]);
  const currency = iosSalesCurrency(client);
  const draft = bills.filter((d) => d.status === "draft");
  const awaitPay = awaitingPayment(bills);
  const overdue = overdueOf(bills);
  const paid = bills.filter((d) => d.status === "issued" && Number(d.outstanding || 0) <= 0);
  const today = todayHK();
  const dueThisWeek = awaitPay.filter((d) => d.due_date && d.due_date <= addDays(today, 7));
  const dueNextWeek = awaitPay.filter((d) => d.due_date && d.due_date > addDays(today, 7) && d.due_date <= addDays(today, 14));
  const poDraft = pos.filter((p) => p.status === "draft");
  const poAwait = pos.filter((p) => p.status === "awaiting_approval");
  const poApproved = pos.filter((p) => p.status === "approved");
  const createMenu = '<div class="ios-popover"><button type="button" class="btn primary" id="purchasesCreateBtn">Create</button><div class="ios-popover-menu" id="purchasesCreateMenu" hidden>' +
    '<button type="button" data-jump="import_bills">Upload bills</button>' +
    '<button type="button" data-jump="new_bill">New bill</button>' +
    '<button type="button" data-jump="new_repeating_bill">New repeating bill</button>' +
    '<button type="button" data-jump="new_purchase_credit_note">New credit note</button>' +
    '<button type="button" data-jump="new_purchase_order">New purchase order</button></div></div>';
  const actions = createMenu + '<button type="button" class="btn" data-jump="purchases_settings" title="Purchases settings">Settings</button>';
  const quick = [
    '<button type="button" class="ios-list-btn" data-jump="bills"><span>View all bills</span><span class="chev">›</span></button>',
    '<button type="button" class="ios-list-btn" data-jump="import_bills"><span>Upload bills</span><span class="chev">›</span></button>',
    '<button type="button" class="ios-list-btn" data-jump="new_bill"><span>Create bill</span><span class="chev">›</span></button>',
    '<button type="button" class="ios-list-btn" data-jump="bills" data-bill-filter="paid"><span>View paid bills</span><span class="chev">›</span></button>',
    '<button type="button" class="ios-list-btn" data-jump="bills" data-bill-filter="repeating"><span>View repeating bills</span><span class="chev">›</span></button>',
  ].join("");
  const moneyOut = '<div class="widget-metrics"><div><strong>' + moneyText(currency, iosSum(dueThisWeek, "outstanding")) + '</strong><span>Due this week</span></div><div><strong>' + moneyText(currency, iosSum(dueNextWeek, "outstanding")) + '</strong><span>Due next week</span></div></div>' +
    miniBars(awaitPay.slice(0, 8).map((d) => Number(d.outstanding || 0))) +
    '<p class="page-actions" style="margin-top:12px"><button type="button" class="btn" data-jump="bills">View all bills</button></p>';
  const byDue = {};
  for (const d of awaitPay) {
    const key = d.due_date || d.date || today;
    byDue[key] = (byDue[key] || 0) + Number(d.outstanding || 0);
  }
  const dueKeys = Object.keys(byDue).sort().slice(0, 12);
  const maxDue = Math.max(1, ...dueKeys.map((k) => byDue[k]));
  const bars = dueKeys.length
    ? '<div class="ios-projection-bars" title="Outstanding bills by due date">' + dueKeys.map((k) => '<span style="height:' + Math.max(8, Math.round(100 * byDue[k] / maxDue)) + '%" title="' + esc(k) + ': ' + moneyText(currency, byDue[k]) + '"></span>').join("") + "</div>"
    : '<div class="ios-chart-placeholder">No outstanding bills by due date</div>';
  const projection = '<div class="widget-metrics"><div><strong>' + moneyText(currency, iosSum(awaitPay, "outstanding")) + '</strong><span>Bills outstanding</span></div><div><strong>' + moneyText(currency, iosSum(dueThisWeek, "outstanding")) + '</strong><span>Due this week</span></div><div><strong>' + String(dueKeys.length) + '</strong><span>Due dates ahead</span></div></div>' +
    bars +
    '<p class="ios-note">Shows outstanding bills grouped by due date. A live bank balance projection is not connected yet.</p>';
  document.getElementById("main").innerHTML = iosPurchasesShell(
    iosTitle("Purchases overview", null, actions) +
    '<p class="sub" style="margin:-6px 0 14px">Bills and payments</p>' +
    iosTiles([
      { label: "Draft", count: draft.length, total: iosSum(draft), currency, jump: "bills", filter: "draft" },
      { label: "Awaiting approval", count: 0, total: 0, currency, jump: "bills", filter: "awaiting_approval" },
      { label: "Awaiting payment", count: awaitPay.length, total: iosSum(awaitPay, "outstanding"), currency, jump: "bills", filter: "awaiting_payment" },
      { label: "Overdue", count: overdue.length, total: iosSum(overdue, "outstanding"), currency, jump: "bills", filter: "overdue", overdue: true },
    ]) +
    '<div class="ios-grid"><div class="ios-card">' + quick + '</div><div class="ios-grid-2">' +
    iosCard("Projected bank balance · Bills", projection) +
    iosCard("Money going out", moneyOut) +
    "</div></div>" +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin:22px 0 10px"><h2 style="margin:0;font-size:22px">Purchase orders</h2><button type="button" class="btn" data-jump="purchase_orders">View all</button></div>' +
    iosTiles([
      { label: "Draft", count: poDraft.length, total: iosSum(poDraft), currency, jump: "purchase_orders", filter: "draft" },
      { label: "Awaiting approval", count: poAwait.length, total: iosSum(poAwait), currency, jump: "purchase_orders", filter: "awaiting_approval" },
      { label: "Approved", count: poApproved.length, total: iosSum(poApproved), currency, jump: "purchase_orders", filter: "approved" },
    ])
  );
  // Overview tiles reuse data-inv-filter attribute from iosTiles; map to bill filter on click below.
  document.getElementById("purchasesCreateBtn")?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const m = document.getElementById("purchasesCreateMenu");
    if (m) m.hidden = !m.hidden;
  });
}

const IOS_BILL_SORT_COLS = [
  ["number", "Number", false],
  ["contact", "Contact", false],
  ["date", "Date", false],
  ["due", "Due", false],
  ["status", "Status", false],
  ["total", "Total", true],
  ["owed", "Owed", true],
];
function iosBillStatusLabel(d, today) {
  if (d.status === "issued" && Number(d.outstanding) > 0 && d.due_date && d.due_date < today) return "Overdue";
  if (d.status === "issued" && Number(d.outstanding || 0) <= 0) return "Paid";
  if (d.status === "issued") return "Awaiting payment";
  if (d.status === "draft") return "Draft";
  return String(d.status || "");
}
function iosBillVisibleCols() {
  return IOS_BILL_COL_DEFS.filter((c) => __jbBillCols[c.id] !== false);
}
function iosBillSortHead() {
  return iosBillVisibleCols().map((c) => {
    const key = c.sort;
    const label = c.label;
    const num = !!c.num;
    const active = __jbBillSort.key === key;
    const dir = active ? __jbBillSort.dir : "";
    const ind = active ? (dir === "asc" ? "\u25B2" : "\u25BC") : "\u2195";
    const aria = active ? (dir === "asc" ? "ascending" : "descending") : "none";
    return '<th class="ios-sortable' + (num ? " num" : "") + '" aria-sort="' + aria + '"><button type="button" class="ios-sort-btn' + (active ? " on" : "") + '" data-bill-sort="' + key + '" title="Sort by ' + label + '"><span>' + label + '</span><span class="ios-sort-ind" aria-hidden="true">' + ind + "</span></button></th>";
  }).join("");
}

function iosBillSortValue(d, key, today) {
  if (key === "number") return String(d.number || "");
  if (key === "contact") return String(d.supplier || d.contact || "");
  if (key === "date") return String(d.date || "");
  if (key === "due") return String(d.due_date || "");
  if (key === "status") return iosBillStatusLabel(d, today);
  if (key === "reference") return iosBillReference(d);
  if (key === "total") return Number(d.total || 0);
  if (key === "owed") return d.status === "issued" ? Number(d.outstanding || 0) : -1;
  return "";
}
function iosBillSortRows(rows, sort, today) {
  const mult = sort.dir === "desc" ? -1 : 1;
  return rows.map((r, i) => [r, i]).sort((a, b) => {
    const va = iosBillSortValue(a[0], sort.key, today);
    const vb = iosBillSortValue(b[0], sort.key, today);
    let c;
    if (typeof va === "number" && typeof vb === "number") c = va - vb;
    else c = String(va).localeCompare(String(vb), undefined, { numeric: true, sensitivity: "base" });
    return c ? c * mult : a[1] - b[1];
  }).map((x) => x[0]);
}

async function renderBillsPurchases(client) {
  const billsAll = await api("list_bills", { client }).catch(() => []);
  const currency = iosSalesCurrency(client);
  const status = __jbBillStatus || "all";
  const query = String(__jbBillSearch || "").trim();
  const today = todayHK();
  const repeatingCount = (await api("list_repeating", { client, kind: "bill" }).catch(() => [])).length;
  const showVoided = !!__jbBillFilter.showVoided;
  const bills = showVoided ? billsAll.filter((d) => d.status === "void") : billsAll.filter((d) => d.status !== "void");
  const draft = bills.filter((d) => d.status === "draft");
  const awaitPay = awaitingPayment(bills);
  const paid = bills.filter((d) => d.status === "issued" && Number(d.outstanding || 0) <= 0);
  const repeating = status === "repeating" ? await api("list_repeating", { client, kind: "bill" }).catch(() => []) : [];
  let rows = bills;
  if (status === "draft") rows = draft;
  else if (status === "awaiting_approval") rows = [];
  else if (status === "awaiting_payment") rows = awaitPay;
  else if (status === "paid") rows = paid;
  else if (status === "repeating") rows = repeating;
  else if (status === "overdue") rows = overdueOf(bills);
  if (status !== "repeating") {
    if (__jbBillFilter.showOverdueOnly) rows = overdueOf(rows);
    rows = rows.filter((d) => iosBillInDateRange(d, __jbBillDateFrom, __jbBillDateTo, __jbBillDateType));
  }
  const statusTotal = rows.length;
  if (query) {
    rows = status === "repeating"
      ? rows.filter((r) => iosInvMatchesSearch([r.name, r.every_n, r.unit, r.next_date], query))
      : rows.filter((d) => iosInvMatchesSearch([d.number, d.supplier, d.contact, iosBillStatusLabel(d, today), d.status, d.date, d.due_date, iosBillReference(d), d.memo, d.total, d.outstanding], query));
  }
  const statusOptions = [
    { id: "all", label: "All", count: bills.length },
    { id: "draft", label: "Draft", count: draft.length },
    { id: "awaiting_approval", label: "Awaiting approval", count: 0 },
    { id: "awaiting_payment", label: "Awaiting payment", count: awaitPay.length },
    { id: "paid", label: "Paid", count: paid.length },
    { id: "repeating", label: "Repeating", count: repeatingCount },
  ];
  if (status === "overdue") statusOptions.push({ id: "overdue", label: "Overdue", count: overdueOf(bills).length });
  const dateTypeOpts = [
    ["any", "Any date"],
    ["transaction", "Transaction date"],
    ["due", "Due date"],
    ["paid", "Paid date"],
  ];
  const hasDateFilter = Boolean(__jbBillDateFrom || __jbBillDateTo || (__jbBillDateType && __jbBillDateType !== "any"));
  const dateBtnLabel = (__jbBillDateFrom || __jbBillDateTo)
    ? ((__jbBillDateFrom || "…") + " → " + (__jbBillDateTo || "…"))
    : "Date";
  const datePickerPopover =
    '<div class="ios-popover">' +
    '<button type="button" class="pd-cond-btn" id="billDateBtn" aria-haspopup="true" aria-expanded="false">' +
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="10" y1="18" x2="14" y2="18"/></svg>' +
    '<span>' + esc(hasDateFilter ? dateBtnLabel : "Add condition") + '</span></button>' +
    '<div class="ios-filter-panel" id="billDatePanel" hidden style="min-width:250px;padding:12px">' +
    '<div style="display:flex;flex-direction:column;gap:10px">' +
    '<label class="ios-field" style="width:100%"><span>Start date</span><input type="date" lang="en-CA" id="billDateFrom" value="' + esc(__jbBillDateFrom || "") + '" style="width:100%"></label>' +
    '<label class="ios-field" style="width:100%"><span>End date</span><input type="date" lang="en-CA" id="billDateTo" value="' + esc(__jbBillDateTo || "") + '" style="width:100%"></label>' +
    '<label class="ios-field" style="width:100%"><span>Date type</span><select id="billDateType" style="width:100%">' +
    dateTypeOpts.map(([v, l]) => '<option value="' + v + '"' + (__jbBillDateType === v ? " selected" : "") + ">" + l + "</option>").join("") +
    '</select></label>' +
    '<div class="ios-actions" style="justify-content:flex-end;gap:8px;margin-top:2px">' +
    '<button type="button" class="btn small" id="billDateClear">Clear</button>' +
    '<button type="button" class="btn small primary" id="billDateApply">Apply</button>' +
    '</div></div></div></div>';
  const filterPopover =
    '<div class="ios-popover"><button type="button" class="pd-outline-btn" id="billFilterBtn" aria-haspopup="true" aria-expanded="false">' +
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="10" y1="18" x2="14" y2="18"/></svg>' +
    '<span>Filter</span><span style="font-size:10px;opacity:.7;">▾</span></button>' +
    '<div class="ios-filter-panel" id="billFilterPanel" hidden style="right:0;left:auto;">' +
    '<label style="display:block;margin-bottom:8px;"><span style="display:block;font-size:12px;color:#64748b;margin-bottom:4px;">Status</span>' +
    '<select id="billStatusFilter" aria-label="Filter bills by status" style="width:100%;height:32px;border:1px solid #cbd5e1;border-radius:6px;padding:0 8px;">' +
    statusOptions.map((o) => '<option value="' + esc(o.id) + '"' + (o.id === status ? " selected" : "") + ">" + esc(o.label) + " (" + o.count + ")</option>").join("") +
    '</select></label>' +
    '<label><input type="checkbox" id="billFiltVoided"' + (showVoided ? " checked" : "") + '><span>Deleted &amp; voided<br><span class="ios-note">Shows voided bills only while checked</span></span></label>' +
    '<label><input type="checkbox" id="billFiltOverdue"' + (__jbBillFilter.showOverdueOnly ? " checked" : "") + '><span>Show overdue bills</span></label>' +
    '<label><input type="checkbox" id="billFiltCredit"' + (__jbBillFilter.includeCreditNotes ? " checked" : "") + '><span>Include purchase credit notes<br><span class="ios-note">Opens the credit notes page when applied</span></span></label>' +
    '<div class="ios-actions" style="margin-top:10px"><button type="button" class="btn primary" id="billFilterApply">Apply</button></div>' +
    "</div></div>";
  const colsGearPopover =
    '<div class="ios-popover" style="display:inline-flex;"><button type="button" class="pd-gear-btn" id="billColsBtn" aria-haspopup="true" aria-expanded="false" title="Columns" aria-label="Columns">' +
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></button>' +
    '<div class="ios-cols-panel" id="billColsPanel" hidden style="right:0;left:auto;">' +
    IOS_BILL_COL_DEFS.map((c) => '<label><input type="checkbox" data-bill-col="' + c.id + '"' + (__jbBillCols[c.id] !== false ? " checked" : "") + (c.always ? " disabled" : "") + "><span>" + esc(c.label) + "</span></label>").join("") +
    "</div></div>";
  if (status !== "repeating" && __jbBillSort.key) rows = iosBillSortRows(rows, __jbBillSort, today);
  __jbLastBillExportRows = status === "repeating" ? [] : rows.slice();
  const vis = iosBillVisibleCols();
  function billCell(d, id) {
    if (id === "number") return '<td><strong style="color:#0b72b9;">' + esc(d.number) + "</strong></td>";
    if (id === "contact") return "<td>" + esc(d.supplier || d.contact || "--") + "</td>";
    if (id === "date") return "<td>" + esc(d.date || "--") + "</td>";
    if (id === "due") return "<td>" + esc(d.due_date || "--") + "</td>";
    if (id === "status") {
      const overdue = d.status === "issued" && Number(d.outstanding) > 0 && d.due_date && d.due_date < today;
      const st = iosBillStatusLabel(d, today);
      return '<td><span class="ios-badge' + (overdue ? " overdue" : d.status === "draft" ? " draft" : d.status === "void" ? "" : "") + '">' + esc(st) + "</span></td>";
    }
    if (id === "reference") return "<td>" + esc(iosBillReference(d) || "--") + "</td>";
    if (id === "total") return '<td class="num">' + moneyText(d.currency || currency, d.total) + "</td>";
    if (id === "owed") return '<td class="num">' + (d.status === "issued" ? moneyText(d.currency || currency, d.outstanding) : "--") + "</td>";
    return "<td>--</td>";
  }
  let body;
  if (query && !rows.length && statusTotal) {
    body = '<div class="hs-table-wrap">' + iosEmpty("No bills match your search", "Try a different contact, amount or reference, or clear the search.") + "</div>";
  } else if (status === "repeating") {
    const repActions = '<button type="button" class="btn primary" data-jump="new_repeating_bill">New repeating bill</button>' +
      ' <button type="button" class="btn" data-jump="repeating_bills">Open repeating bills</button>';
    body = repeating.length
      ? '<div class="hs-table-wrap"><table><thead><tr><th>Name</th><th>Every</th><th>Next</th></tr></thead><tbody>' +
        rows.map((r) => "<tr><td>" + esc(r.name) + "</td><td>" + esc(r.every_n + " " + r.unit) + "</td><td>" + esc(r.next_date) + "</td></tr>").join("") +
        '</tbody></table></div><p class="ios-actions" style="margin-top:12px">' + repActions + "</p>"
      : '<div class="hs-table-wrap">' + iosEmpty("No repeating bills yet", "Schedule bills that arrive on a cycle.", repActions) + "</div>";
  } else if (status === "awaiting_approval") {
    body = '<div class="hs-table-wrap">' + iosEmpty(
      "Awaiting approval is not used for bills",
      "JournalBot bills use draft → issued only (documents.status CHECK allows draft, issued, void). Purchase orders can use awaiting approval."
    ) + "</div>";
  } else if (!rows.length) {
    body = typeof window.jbRenderBillsScannerSection === "function"
      ? window.jbRenderBillsScannerSection(client, false)
      : '<div class="hs-table-wrap">' + iosEmpty(
          "There are no items to display",
          status === "all" ? "Create a bill to record what you owe suppliers." : "Nothing in this status right now.",
          '<button type="button" class="btn primary" data-jump="new_bill">+ Bill</button>'
        ) + "</div>";
  } else {
    const scannerBar = typeof window.jbRenderBillsScannerSection === "function"
      ? window.jbRenderBillsScannerSection(client, true)
      : "";
    body = scannerBar + '<div class="hs-table-wrap"><table><thead><tr><th class="hs-chk-col"><input type="checkbox" class="hs-chk" id="billSelectAll" aria-label="Select all bills"></th>' + iosBillSortHead() + '<th class="crm-act-col">' + colsGearPopover + '</th></tr></thead><tbody>' +
      rows.map((d) => {
        return '<tr><td class="hs-chk-col"><input type="checkbox" class="hs-chk" data-bill-chk="' + esc(d.number) + '"></td>' +
          vis.map((c) => billCell(d, c.id)).join("") +
          '<td class="crm-act-col"><button type="button" class="crm-row-dots-btn" data-bill-row-menu="' + esc(d.number) + '" aria-haspopup="menu" aria-expanded="false" aria-label="Actions for ' + esc(d.number) + '">⋯</button></td></tr>';
      }).join("") + "</tbody></table></div>";
  }
  const moreHtml =
    '<div class="ios-popover ios-inv-new">' +
      '<button type="button" class="pd-outline-icon-btn" id="billMoreBtn" aria-label="More bill actions" aria-haspopup="menu" aria-expanded="false" aria-controls="billMoreMenu">⋯</button>' +
      '<div class="ios-popover-menu" id="billMoreMenu" role="menu" aria-labelledby="billMoreBtn" hidden>' +
        '<button type="button" role="menuitem" data-jump="import_bills">Import</button>' +
        '<button type="button" role="menuitem" data-ios-export="bills">Export</button>' +
        '<button type="button" role="menuitem" data-ios-review-dups="1">Review duplicates</button>' +
        '<button type="button" role="menuitem" data-advances="bill">Supplier advances</button>' +
      '</div>' +
    '</div>';
  const condBarHtml =
    datePickerPopover +
    (status !== "all" ? '<span class="crm-pill blue">Status: ' + esc(statusOptions.find((o) => o.id === status)?.label || status) + '</span>' : "") +
    (__jbBillFilter.showOverdueOnly ? '<span class="crm-pill red">Overdue only</span>' : "") +
    (showVoided ? '<span class="crm-pill gray">Voided</span>' : "");
  document.getElementById("main").innerHTML = iosPurchasesShell(
    window.jbPdShell.render({
      parent: "Purchases",
      parentJump: "bills",
      title: "Bills",
      searchId: "billSearch",
      searchPlaceholder: "Search Bills",
      searchValue: __jbBillSearch || "",
      splitBtn: {
        label: "+ Bill",
        attrs: 'data-jump="new_bill"',
        menuItems: [
          { label: "New bill", attrs: 'data-jump="new_bill"' },
          { label: "New repeating bill", attrs: 'data-jump="new_repeating_bill"' },
          { label: "New credit note", attrs: 'data-jump="new_purchase_credit_note"' },
          { label: "New purchase order", attrs: 'data-jump="new_purchase_order"' },
        ],
      },
      navButtons: [
        { label: "Bills", jump: "bills", active: true },
        { label: "Repeating bills", jump: "repeating_bills" },
        { label: "Credit notes", jump: "credit_notes_purchase" },
      ],
      countText: rows.length + (rows.length === 1 ? " bill" : " bills"),
      refreshId: "billRefreshBtn",
      filterHtml: filterPopover,
      moreHtml,
      condBarHtml,
      bodyHtml: body,
    })
  );
  window.jbPdShell.wire(() => render());
  const billRowMap = new Map(rows.map((d) => [String(d.number), d]));
  let activeBillRowMenu = null;
  let activeBillRowBtn = null;
  const closeBillRowMenu = () => {
    if (activeBillRowMenu) { activeBillRowMenu.remove(); activeBillRowMenu = null; }
    if (activeBillRowBtn) { activeBillRowBtn.setAttribute("aria-expanded", "false"); activeBillRowBtn = null; }
  };
  document.querySelectorAll("#main [data-bill-row-menu]").forEach((btn) => {
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const no = btn.getAttribute("data-bill-row-menu");
      const d = billRowMap.get(String(no));
      if (!d) return;
      const wasSame = activeBillRowBtn === btn;
      closeBillRowMenu();
      if (wasSame) return;
      activeBillRowBtn = btn;
      btn.setAttribute("aria-expanded", "true");
      let items = "";
      if (d.status === "draft") {
        items += '<button type="button" role="menuitem" data-crud="edit-bill" data-no="' + esc(d.number) + '" data-who="' + esc(d.supplier || "") + '">Edit</button>';
        items += '<button type="button" role="menuitem" data-crud="issue-bill" data-no="' + esc(d.number) + '">Approve</button>';
        items += '<button type="button" role="menuitem" class="danger" data-crud="void-bill" data-no="' + esc(d.number) + '">Void</button>';
      } else if (d.status === "issued") {
        items += '<button type="button" role="menuitem" data-crud="pay-bill" data-no="' + esc(d.number) + '" data-amt="' + esc(d.outstanding) + '">' + (Number(d.outstanding) > 0 ? "Pay" : "Record overpayment") + "</button>";
        items += '<button type="button" role="menuitem" class="danger" data-crud="void-bill" data-no="' + esc(d.number) + '">Void</button>';
      }
      items += '<button type="button" role="menuitem" data-record-files="bill" data-record-id="' + esc(d.number) + '">Files</button>';
      items += '<button type="button" role="menuitem" data-record-history="bill" data-record-id="' + esc(d.number) + '">History</button>';
      const menu = document.createElement("div");
      menu.className = "crm-row-action-menu";
      menu.setAttribute("role", "menu");
      menu.innerHTML = items;
      (document.querySelector(".content") || document.body).appendChild(menu);
      activeBillRowMenu = menu;
      const rect = btn.getBoundingClientRect();
      const mw = menu.offsetWidth || 160;
      const mh = menu.offsetHeight || 140;
      menu.style.left = Math.min(Math.max(8, rect.right - mw), window.innerWidth - mw - 8) + "px";
      menu.style.top = ((window.innerHeight - rect.bottom) < mh + 12 ? Math.max(8, rect.top - mh - 4) : rect.bottom + 4) + "px";
      menu.addEventListener("click", () => setTimeout(closeBillRowMenu, 0));
      setTimeout(() => {
        const onOut = (e) => {
          if (!activeBillRowMenu) { document.removeEventListener("mousedown", onOut); return; }
          if (e.target.closest(".crm-row-action-menu") || e.target.closest("[data-bill-row-menu]")) return;
          closeBillRowMenu();
          document.removeEventListener("mousedown", onOut);
        };
        document.addEventListener("mousedown", onOut);
      }, 0);
    });
  });
  document.getElementById("billSelectAll")?.addEventListener("change", (ev) => {
    document.querySelectorAll("#main [data-bill-chk]").forEach((cb) => { cb.checked = ev.target.checked; });
  });
  if (typeof window.jbMountBillsScanner === "function") {
    window.jbMountBillsScanner(client, () => render());
  }
  const billMoreBtn = document.getElementById("billMoreBtn");
  const billMoreMenu = document.getElementById("billMoreMenu");
  const setBillMoreOpen = (open, focusFirst) => {
    if (!billMoreMenu || !billMoreBtn) return;
    billMoreMenu.hidden = !open;
    billMoreBtn.setAttribute("aria-expanded", String(open));
    if (open && focusFirst) billMoreMenu.querySelector('[role="menuitem"]')?.focus();
  };
  billMoreBtn?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    setBillMoreOpen(billMoreMenu.hidden);
  });
  billMoreBtn?.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown") { ev.preventDefault(); setBillMoreOpen(true, true); }
  });
  billMoreMenu?.addEventListener("click", () => setBillMoreOpen(false));
  billMoreMenu?.addEventListener("keydown", (ev) => {
    const items = [...billMoreMenu.querySelectorAll('[role="menuitem"]')];
    const i = items.indexOf(document.activeElement);
    if (ev.key === "ArrowDown") { ev.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (ev.key === "ArrowUp") { ev.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
  });
  const dateBtn = document.getElementById("billDateBtn");
  const datePanel = document.getElementById("billDatePanel");
  const filterBtn = document.getElementById("billFilterBtn");
  const filterPanel = document.getElementById("billFilterPanel");
  const colsBtn = document.getElementById("billColsBtn");
  const colsPanel = document.getElementById("billColsPanel");
  const closeAllBillPopovers = (except) => {
    if (except !== datePanel && datePanel) { datePanel.hidden = true; dateBtn?.setAttribute("aria-expanded", "false"); }
    if (except !== filterPanel && filterPanel) { filterPanel.hidden = true; filterBtn?.setAttribute("aria-expanded", "false"); }
    if (except !== colsPanel && colsPanel) { colsPanel.hidden = true; colsBtn?.setAttribute("aria-expanded", "false"); }
  };
  dateBtn?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const open = datePanel.hidden;
    closeAllBillPopovers(datePanel);
    datePanel.hidden = !open;
    dateBtn.setAttribute("aria-expanded", String(open));
  });
  datePanel?.addEventListener("click", (ev) => ev.stopPropagation());
  const applyBillDates = () => {
    __jbBillDateFrom = document.getElementById("billDateFrom")?.value || "";
    __jbBillDateTo = document.getElementById("billDateTo")?.value || "";
    __jbBillDateType = document.getElementById("billDateType")?.value || "any";
    render();
  };
  document.getElementById("billDateApply")?.addEventListener("click", applyBillDates);
  document.getElementById("billDateClear")?.addEventListener("click", () => {
    __jbBillDateFrom = "";
    __jbBillDateTo = "";
    __jbBillDateType = "any";
    render();
  });
  filterBtn?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const open = filterPanel.hidden;
    closeAllBillPopovers(filterPanel);
    filterPanel.hidden = !open;
    filterBtn.setAttribute("aria-expanded", String(open));
  });
  filterPanel?.addEventListener("click", (ev) => ev.stopPropagation());
  document.getElementById("billFilterApply")?.addEventListener("click", () => {
    __jbBillFilter.showVoided = !!document.getElementById("billFiltVoided")?.checked;
    __jbBillFilter.showOverdueOnly = !!document.getElementById("billFiltOverdue")?.checked;
    __jbBillFilter.includeCreditNotes = !!document.getElementById("billFiltCredit")?.checked;
    if (__jbBillFilter.includeCreditNotes) {
      __jbBillFilter.includeCreditNotes = false;
      selectTab("credit_notes_purchase");
      return;
    }
    render();
  });
  colsBtn?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const open = colsPanel.hidden;
    closeAllBillPopovers(colsPanel);
    colsPanel.hidden = !open;
    colsBtn.setAttribute("aria-expanded", String(open));
  });
  colsPanel?.addEventListener("click", (ev) => ev.stopPropagation());
  if (window.__jbBillsPopoverDocClick) {
    document.removeEventListener("click", window.__jbBillsPopoverDocClick);
  }
  window.__jbBillsPopoverDocClick = () => closeAllBillPopovers(null);
  document.addEventListener("click", window.__jbBillsPopoverDocClick);
  colsPanel?.addEventListener("change", (ev) => {
    const t = ev.target.closest("[data-bill-col]");
    if (!t) return;
    const id = t.getAttribute("data-bill-col");
    const def = IOS_BILL_COL_DEFS.find((c) => c.id === id);
    if (!def || def.always) return;
    __jbBillCols[id] = !!t.checked;
    render().then(() => {
      const again = document.getElementById("billColsPanel");
      const btn = document.getElementById("billColsBtn");
      if (again && btn) { again.hidden = false; btn.setAttribute("aria-expanded", "true"); }
    });
  });
  document.querySelectorAll("#main [data-bill-sort]").forEach((b) => {
    b.addEventListener("click", () => {
      const key = b.getAttribute("data-bill-sort");
      if (__jbBillSort.key === key) __jbBillSort.dir = __jbBillSort.dir === "asc" ? "desc" : "asc";
      else __jbBillSort = { key, dir: "asc" };
      render().then(() => document.querySelector('#main [data-bill-sort="' + key + '"]')?.focus());
    });
  });
  document.getElementById("billStatusFilter")?.addEventListener("change", (ev) => {
    __jbBillStatus = ev.target.value || "all";
    render();
  });
  const searchEl = document.getElementById("billSearch");
  if (searchEl) {
    let timer = null;
    searchEl.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        __jbBillSearch = searchEl.value;
        const pos = searchEl.selectionStart;
        await render();
        const again = document.getElementById("billSearch");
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

function iosBillLineRow(values) {
  const v = values || {};
  return '<tr class="ios-line-row">' +
    '<td><input name="item" placeholder="Item" value="' + esc(v.item || "") + '"></td>' +
    '<td><input name="description" placeholder="Description" value="' + esc(v.description || "") + '" required></td>' +
    '<td class="num"><input name="qty" type="number" step="0.01" min="0" value="' + esc(v.qty != null ? v.qty : "1") + '"></td>' +
    '<td class="num"><input name="price" type="number" step="0.01" min="0" value="' + esc(v.price != null ? v.price : "") + '"></td>' +
    '<td><input name="account" placeholder="5300" value="' + esc(v.account || "5300") + '" required></td>' +
    '<td><select name="tax_rate"><option value="" data-rate="0">No tax</option></select></td>' +
    '<td class="num"><input name="tax_amount" type="number" step="0.01" value="0" readonly></td>' +
    '<td class="num"><input name="amount" type="number" step="0.01" min="0" value="' + esc(v.amount != null ? v.amount : "") + '" required></td>' +
    '<td><button type="button" class="btn small" data-remove-ios-line="1" aria-label="Remove line">×</button></td></tr>';
}
function iosBillDocFormShell(opts) {
  const currency = opts.currency || "HKD";
  const today = opts.date || todayHK();
  const showDue = opts.showDue !== false;
  return '<form id="iosDocForm" class="ios-form-card" autocomplete="off">' +
    '<div class="ios-form-grid">' +
    '<label class="ios-field"><span>From</span><input name="contact" required placeholder="Supplier name" value="' + esc(opts.contact || "") + '"></label>' +
    '<label class="ios-field"><span>Date</span><input name="date" type="date" lang="en-CA" required value="' + esc(today) + '"></label>' +
    (showDue ? '<label class="ios-field"><span>Due date</span><input name="due_date" type="date" lang="en-CA" value="' + esc(opts.due || "") + '"></label>' : "") +
    '<label class="ios-field"><span>' + esc(opts.numberLabel || "Reference") + '</span><input name="number" placeholder="Auto" value="' + esc(opts.number || "") + '"></label>' +
    '<label class="ios-field"><span>Reference</span><input name="reference" value="' + esc(opts.reference || "") + '"></label>' +
    '<label class="ios-field"><span>Currency</span><input name="currency" maxlength="3" style="text-transform:uppercase" list="jbBillCurrencies" value="' + esc(currency) + '"></label>' +
    '<label class="ios-field"><span>FX rate</span><input name="fx_rate" type="number" step="0.000001" min="0.000001" placeholder="1.0" value="' + esc(opts.fx_rate || "") + '"></label>' +
    '<datalist id="jbBillCurrencies"><option value="HKD"></option><option value="USD"></option><option value="EUR"></option><option value="GBP"></option><option value="AUD"></option><option value="SGD"></option><option value="CNY"></option><option value="JPY"></option></datalist>' +
    '<label class="ios-field"><span>Amounts are</span><select name="tax_mode"><option>Tax exclusive</option><option>Tax inclusive</option><option>No tax</option></select></label>' +
    "</div>" +
    '<label class="ios-field" style="margin-bottom:12px"><span>Memo</span><input name="memo" value="' + esc(opts.memo || "") + '"></label>' +
    '<div class="ios-lines"><table><thead><tr><th>Item</th><th>Description</th><th>Qty</th><th>Unit price</th><th>Account</th><th>Tax rate</th><th>Tax amount</th><th>Amount</th><th></th></tr></thead><tbody id="iosLineBody">' +
    (opts.lines && opts.lines.length ? opts.lines.map(iosBillLineRow).join("") : iosBillLineRow({})) +
    "</tbody></table></div>" +
    '<div class="ios-line-tools"><button type="button" class="btn" id="iosAddLine">Add a new line</button></div>' +
    '<div class="ios-totals"><div><span>Subtotal</span><strong data-ios-subtotal>0.00</strong></div>' +
    '<div><span>Total tax</span><strong data-ios-tax>0.00</strong></div>' +
    '<div class="grand"><span>Total</span><strong data-ios-total>0.00</strong></div></div>' +
    '<p class="ios-note">' + esc(opts.note || "Save creates a draft. Approve posts the journal when the backend supports it.") + "</p>" +
    "</form>";
}
function wireIosBillForm(root) {
  const form = root.querySelector("#iosDocForm");
  const body = root.querySelector("#iosLineBody");
  const recalc = () => {
    let subtotal = 0; let tax = 0;
    const mode = String(form.querySelector('[name="tax_mode"]')?.value || "No tax").toLowerCase();
    form.querySelectorAll(".ios-line-row").forEach((row) => {
      const qty = Number(row.querySelector('[name="qty"]')?.value || 0);
      const price = Number(row.querySelector('[name="price"]')?.value || 0);
      const amountEl = row.querySelector('[name="amount"]');
      const taxEl = row.querySelector('[name="tax_amount"]');
      const amount = Math.round(qty * price * 100) / 100;
      if (amountEl && document.activeElement !== amountEl) amountEl.value = amount ? String(amount) : "";
      const amt = Number(amountEl?.value || 0);
      let taxAmt = 0;
      const sel = row.querySelector('[name="tax_rate"]');
      const opt = sel && sel.selectedOptions && sel.selectedOptions[0];
      const pct = Number((opt && opt.getAttribute("data-rate")) || 0);
      if (mode.indexOf("no tax") === -1 && pct) {
        if (mode.indexOf("inclusive") >= 0) taxAmt = Math.round(amt * pct / (100 + pct) * 100) / 100;
        else taxAmt = Math.round(amt * pct / 100 * 100) / 100;
      }
      if (taxEl) taxEl.value = String(taxAmt);
      tax += taxAmt;
      subtotal += amt;
    });
    const subEl = form.querySelector("[data-ios-subtotal]");
    const taxTot = form.querySelector("[data-ios-tax]");
    const totEl = form.querySelector("[data-ios-total]");
    if (subEl) subEl.textContent = fmt(subtotal);
    if (taxTot) taxTot.textContent = fmt(tax);
    if (totEl) totEl.textContent = fmt(mode.indexOf("inclusive") >= 0 ? subtotal : (subtotal + tax));
  };
  root.querySelector("#iosAddLine")?.addEventListener("click", () => {
    body.insertAdjacentHTML("beforeend", iosBillLineRow({}));
    const firstSel = form.querySelector(".ios-line-row select[name=\"tax_rate\"]");
    const newSel = body.querySelector(".ios-line-row:last-child select[name=\"tax_rate\"]");
    if (firstSel && newSel && firstSel.options.length) newSel.innerHTML = firstSel.innerHTML;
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
    rm.closest(".ios-line-row")?.remove();
    recalc();
  });
  recalc();
}
function iosReadBillLines(root) {
  return [...root.querySelectorAll(".ios-line-row")].map((row) => {
    const get = (n) => row.querySelector('[name="' + n + '"]')?.value;
    const qty = Number(get("qty") || 0);
    const price = Number(get("price") || 0);
    let amount = Number(get("amount") || 0);
    if ((!get("amount") || Number(get("amount")) === 0) && (qty || price)) {
      amount = Math.round(qty * price * 100) / 100;
    }
    return {
      item: get("item"),
      description: get("description"),
      qty, price,
      account: get("account") || "5300",
      tax_rate_id: Number(get("tax_rate") || 0) || null,
      tax_amount: Number(get("tax_amount") || 0),
      amount,
    };
  }).filter((l) => l.description && l.account && l.amount > 0);
}

async function renderNewBillPage(client) {
  const currency = iosSalesCurrency(client);
  let savedDraftNumber = null;
  const saveMenu =
    '<div class="ios-popover"><button type="button" class="btn" id="billSaveBtn" aria-haspopup="menu" aria-expanded="false">Save</button>' +
    '<div class="ios-popover-menu" id="billSaveMenu" role="menu" hidden>' +
    '<button type="button" role="menuitem" data-bill-save="draft">Save as draft</button>' +
    '<button type="button" role="menuitem" data-bill-save="continue">Save (continue editing)</button>' +
    '<button type="button" role="menuitem" data-bill-save="submit">Save &amp; submit for approval</button>' +
    '<button type="button" role="menuitem" data-bill-save="another">Save &amp; add another</button>' +
    "</div></div>";
  const approveMenu =
    '<div class="ios-popover"><button type="button" class="btn primary" id="billApproveBtn" aria-haspopup="menu" aria-expanded="false">Approve</button>' +
    '<div class="ios-popover-menu" id="billApproveMenu" role="menu" hidden>' +
    '<button type="button" role="menuitem" data-bill-approve="one">Approve</button>' +
    '<button type="button" role="menuitem" data-bill-approve="another">Approve &amp; add another</button>' +
    "</div></div>";
  const actions =
    '<button type="button" class="btn" data-jump="bills">Cancel</button>' + saveMenu + approveMenu;
  const main = document.getElementById("main");
  const historyBlock =
    '<div class="ios-history" id="billHistory">' +
    "<h3>History &amp; Notes</h3>" +
    '<ul id="billHistoryList"><li><span class="when">Now</span>New bill — not saved yet</li></ul>' +
    '<label class="ios-field" style="margin-top:12px"><span>Add note</span><textarea name="history_note" id="billHistoryNote" rows="3" placeholder="Notes are stored in the bill memo when you save">' + esc(__jbBillNotes || "") + "</textarea></label>" +
    "</div>";
  const attachBlock =
    '<div class="ios-attach-box" id="billAttachBox">' +
    "<strong>Attachments</strong>" +
    '<p class="ios-note" style="margin:0 0 10px">After saving, upload the supporting file to this client in Files, then use the bill’s Files button to link it.</p>' +
    "</div>";
  main.innerHTML = iosPurchasesShell(
    iosCrumb([{ label: "Purchases", jump: "bills" }, { label: "Bills", jump: "bills" }, { label: "New bill" }]) +
    iosTitle("New bill", { text: "Draft", cls: "draft" }, actions) +
    iosBillDocFormShell({ currency, numberLabel: "Bill number", note: "Save keeps a draft. Approve issues the bill and posts Accounts payable. Bills have no awaiting-approval status in the database." }) +
    attachBlock + historyBlock
  );
  async function saveDraft(mode) {
    const form = main.querySelector("#iosDocForm");
    const fd = new FormData(form);
    const lines = iosReadBillLines(form).map((l) => ({ description: l.description, account: l.account, amount: l.amount, tax_rate_id: l.tax_rate_id || undefined, tax_amount: l.tax_amount || 0 }));
    if (!fd.get("contact")) { showNotice("Choose a supplier.", false); return null; }
    if (!lines.length) { showNotice("Add at least one line with description, account and amount.", false); return null; }
    const note = String(document.getElementById("billHistoryNote")?.value || "").trim();
    __jbBillNotes = note;
    const memoParts = [fd.get("reference"), fd.get("memo"), note].filter((x) => String(x || "").trim());
    const payload = {
      client,
      supplier: String(fd.get("contact")),
      date: String(fd.get("date")),
      due_date: String(fd.get("due_date") || "") || undefined,
      memo: memoParts.join(" · ") || undefined,
      tax_mode: String(fd.get("tax_mode") || "none"),
      lines,
    };
    const docCur = String(fd.get("currency") || "").trim().toUpperCase();
    if (docCur && docCur !== currency) payload.currency = docCur;
    const fxVal = Number(fd.get("fx_rate") || 0);
    if (fxVal > 0 && (docCur && docCur !== currency)) payload.fx_rate = fxVal;
    const number = String(fd.get("number") || "").trim();
    if (number) payload.number = number;
    if (mode === "submit") {
      showNotice("JournalBot bills cannot be submitted for approval. The books only store draft, issued and void (see documents.status). Save as draft, then Approve to issue and post.", false);
      return null;
    }
    try {
      const saved = await apiWrite(savedDraftNumber ? "update_draft_bill" : "draft_bill", savedDraftNumber ? { ...payload, number: savedDraftNumber } : payload);
      const no = saved?.number || number;
      savedDraftNumber = no;
      if (mode === "continue") {
        showNotice("Draft bill " + (no || "") + " saved. You can keep editing.", true);
        const numEl = form.querySelector('[name="number"]');
        if (numEl && no) numEl.value = no;
        const list = document.getElementById("billHistoryList");
        if (list) list.insertAdjacentHTML("afterbegin", "<li><span class=\"when\">Just now</span>Saved draft " + esc(no || "") + "</li>");
        return saved;
      }
      if (mode === "another") {
        showNotice("Draft bill " + (no || "") + " saved.", true);
        __jbBillNotes = "";
        selectTab("new_bill");
        return saved;
      }
      showNotice("Draft bill " + (no || "") + " saved.", true);
      __jbBillStatus = "draft";
      __jbBillNotes = "";
      selectTab("bills");
      return saved;
    } catch (e) { showNotice(e.message || String(e), false); return null; }
  }
  async function approveBill(mode) {
    const form = main.querySelector("#iosDocForm");
    const fd = new FormData(form);
    const lines = iosReadBillLines(form).map((l) => ({ description: l.description, account: l.account, amount: l.amount, tax_rate_id: l.tax_rate_id || undefined, tax_amount: l.tax_amount || 0 }));
    if (!fd.get("contact")) { showNotice("Choose a supplier.", false); return; }
    if (!lines.length) { showNotice("Add at least one line with description, account and amount.", false); return; }
    const note = String(document.getElementById("billHistoryNote")?.value || "").trim();
    const memoParts = [fd.get("reference"), fd.get("memo"), note].filter((x) => String(x || "").trim());
    const payload = {
      client,
      supplier: String(fd.get("contact")),
      date: String(fd.get("date")),
      due_date: String(fd.get("due_date") || "") || undefined,
      memo: memoParts.join(" · ") || undefined,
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
      const saved = await apiWrite(savedDraftNumber ? "update_draft_bill" : "draft_bill", savedDraftNumber ? { ...payload, number: savedDraftNumber } : payload);
      const no = saved?.number || number;
      savedDraftNumber = no;
      const numEl = form.querySelector('[name="number"]');
      if (numEl && no) numEl.value = no;
      if (!confirm("Approve and issue " + no + "? This posts the journal entry.")) return;
      await apiWrite("issue_bill", { client, number: no });
      showNotice("Bill " + no + " issued.", true);
      __jbBillNotes = "";
      __jbBillStatus = "awaiting_payment";
      if (mode === "another") selectTab("new_bill");
      else selectTab("bills");
    } catch (e) { showNotice(e.message || String(e), false); }
  }
  wireIosBillForm(main);
  if (typeof jbPopulateDocTax === "function") jbPopulateDocTax(main, "bill");
  const wireMenu = (btnId, menuId) => {
    const btn = document.getElementById(btnId);
    const menu = document.getElementById(menuId);
    btn?.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const open = menu.hidden;
      document.querySelectorAll("#main .ios-popover-menu").forEach((m) => { m.hidden = true; });
      menu.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
    });
  };
  wireMenu("billSaveBtn", "billSaveMenu");
  wireMenu("billApproveBtn", "billApproveMenu");
  main.querySelectorAll("[data-bill-save]").forEach((b) => b.addEventListener("click", () => {
    document.getElementById("billSaveMenu").hidden = true;
    document.getElementById("billSaveBtn").setAttribute("aria-expanded", "false");
    saveDraft(b.getAttribute("data-bill-save"));
  }));
  main.querySelectorAll("[data-bill-approve]").forEach((b) => b.addEventListener("click", () => {
    document.getElementById("billApproveMenu").hidden = true;
    document.getElementById("billApproveBtn").setAttribute("aria-expanded", "false");
    approveBill(b.getAttribute("data-bill-approve"));
  }));
}

