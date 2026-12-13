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
  ["purchases_overview","Purchases overview"],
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
  return '<nav class="ios-invoice-tabs" aria-label="Bills pages">' + [
    ["bills", "Bills"], ["repeating_bills", "Repeating bills"], ["credit_notes_purchase", "Credit notes"],
  ].map(([tabId, label]) => '<button type="button" class="ios-invoice-tab' + (active === tabId ? ' active' : '') + '" data-jump="' + tabId + '"' + (active === tabId ? ' aria-current="page"' : '') + '>' + label + '</button>').join('') + '</nav>';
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
  const mainIds = ["home","sales","purchases","reporting","accounting","tax","files","contacts","projects","clients","chat"];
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
  const adv =
    '<div class="ios-adv-filters" id="billAdvFilters">' +
    '<label class="ios-field"><span>Start date</span><input type="date" lang="en-CA" id="billDateFrom" value="' + esc(__jbBillDateFrom || "") + '"></label>' +
    '<label class="ios-field"><span>End date</span><input type="date" lang="en-CA" id="billDateTo" value="' + esc(__jbBillDateTo || "") + '"></label>' +
    '<label class="ios-field"><span>Date type</span><select id="billDateType">' +
    dateTypeOpts.map(([v, l]) => '<option value="' + v + '"' + (__jbBillDateType === v ? " selected" : "") + ">" + l + "</option>").join("") +
    "</select></label>" +
    '<div class="ios-popover"><button type="button" class="btn" id="billFilterBtn" aria-haspopup="true" aria-expanded="false">Filter</button>' +
    '<div class="ios-filter-panel" id="billFilterPanel" hidden>' +
    '<label><input type="checkbox" id="billFiltVoided"' + (showVoided ? " checked" : "") + '><span>Deleted &amp; voided<br><span class="ios-note">Shows voided bills only while checked</span></span></label>' +
    '<label><input type="checkbox" id="billFiltOverdue"' + (__jbBillFilter.showOverdueOnly ? " checked" : "") + '><span>Show overdue bills</span></label>' +
    '<label><input type="checkbox" id="billFiltCredit"' + (__jbBillFilter.includeCreditNotes ? " checked" : "") + '><span>Include purchase credit notes<br><span class="ios-note">Opens the credit notes page when applied</span></span></label>' +
    '<div class="ios-actions" style="margin-top:10px"><button type="button" class="btn primary" id="billFilterApply">Apply</button></div>' +
    "</div></div>" +
    '<div class="ios-popover"><button type="button" class="btn" id="billColsBtn" aria-haspopup="true" aria-expanded="false">Columns</button>' +
    '<div class="ios-cols-panel" id="billColsPanel" hidden>' +
    IOS_BILL_COL_DEFS.map((c) => '<label><input type="checkbox" data-bill-col="' + c.id + '"' + (__jbBillCols[c.id] !== false ? " checked" : "") + (c.always ? " disabled" : "") + "><span>" + esc(c.label) + "</span></label>").join("") +
    "</div></div>" +
    "</div>";
  const filters =
    '<div class="ios-inv-filters">' +
    '<label class="ios-inv-select"><span class="sr-only" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Status</span>' +
    '<select id="billStatusFilter" aria-label="Filter bills by status">' +
    statusOptions.map((o) => '<option value="' + esc(o.id) + '"' + (o.id === status ? " selected" : "") + ">" + esc(o.label) + " (" + o.count + ")</option>").join("") +
    '</select><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></label>' +
    '<label class="ios-inv-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
    '<input type="search" id="billSearch" aria-label="Search bills" placeholder="Search contact, amount or reference" autocomplete="off" value="' + esc(__jbBillSearch || "") + '"></label>' +
    (query || __jbBillDateFrom || __jbBillDateTo || __jbBillFilter.showOverdueOnly ? '<span class="ios-inv-result">' + rows.length + " of " + statusTotal + " shown</span>" : "") +
    "</div>";
  if (status !== "repeating" && __jbBillSort.key) rows = iosBillSortRows(rows, __jbBillSort, today);
  __jbLastBillExportRows = status === "repeating" ? [] : rows.slice();
  const vis = iosBillVisibleCols();
  function billCell(d, id) {
    if (id === "number") return "<td><strong>" + esc(d.number) + "</strong></td>";
    if (id === "contact") return "<td>" + esc(d.supplier || d.contact || "—") + "</td>";
    if (id === "date") return "<td>" + esc(d.date || "—") + "</td>";
    if (id === "due") return "<td>" + esc(d.due_date || "—") + "</td>";
    if (id === "status") {
      const overdue = d.status === "issued" && Number(d.outstanding) > 0 && d.due_date && d.due_date < today;
      const st = iosBillStatusLabel(d, today);
      return '<td><span class="ios-badge' + (overdue ? " overdue" : d.status === "draft" ? " draft" : d.status === "void" ? "" : "") + '">' + esc(st) + "</span></td>";
    }
    if (id === "reference") return "<td>" + esc(iosBillReference(d) || "—") + "</td>";
    if (id === "total") return '<td class="num">' + moneyText(d.currency || currency, d.total) + "</td>";
    if (id === "owed") return '<td class="num">' + (d.status === "issued" ? moneyText(d.currency || currency, d.outstanding) : "—") + "</td>";
    return "<td>—</td>";
  }
  let body;
  if (query && !rows.length && statusTotal) {
    body = '<div class="ios-card">' + iosEmpty("No bills match your search", "Try a different contact, amount or reference, or clear the search.") + "</div>";
  } else if (status === "repeating") {
    const repActions = '<button type="button" class="btn primary" data-jump="new_repeating_bill">New repeating bill</button>' +
      ' <button type="button" class="btn" data-jump="repeating_bills">Open repeating bills</button>';
    body = repeating.length
      ? '<div class="ios-table-wrap"><table><thead><tr><th>Name</th><th>Every</th><th>Next</th></tr></thead><tbody>' +
        rows.map((r) => "<tr><td>" + esc(r.name) + "</td><td>" + esc(r.every_n + " " + r.unit) + "</td><td>" + esc(r.next_date) + "</td></tr>").join("") +
        '</tbody></table></div><p class="ios-actions" style="margin-top:12px">' + repActions + "</p>"
      : '<div class="ios-card">' + iosEmpty("No repeating bills yet", "Schedule bills that arrive on a cycle.", repActions) + "</div>";
  } else if (status === "awaiting_approval") {
    body = '<div class="ios-card">' + iosEmpty(
      "Awaiting approval is not used for bills",
      "JournalBot bills use draft → issued only (documents.status CHECK allows draft, issued, void). Purchase orders can use awaiting approval. Save & submit for approval on a new bill explains this."
    ) + "</div>";
  } else if (!rows.length) {
    body = '<div class="ios-card">' + iosEmpty(
      "There are no items to display",
      status === "all" ? "Create a bill to record what you owe suppliers." : "Nothing in this status right now.",
      '<button type="button" class="btn primary" data-jump="new_bill">New bill</button>'
    ) + "</div>";
  } else {
    body = '<div class="ios-table-wrap ios-inv-table"><table><thead><tr>' + iosBillSortHead() + '<th></th></tr></thead><tbody>' +
      rows.map((d) => {
        let acts = '<div class="row-actions">';
        if (d.status === "draft") {
          acts += '<button type="button" class="btn small" data-crud="edit-bill" data-no="' + esc(d.number) + '" data-who="' + esc(d.supplier || "") + '">Edit</button>';
          acts += '<button type="button" class="btn small primary" data-crud="issue-bill" data-no="' + esc(d.number) + '">Approve</button>';
          acts += '<button type="button" class="btn small danger" data-crud="void-bill" data-no="' + esc(d.number) + '">Void</button>';
        } else if (d.status === "issued") {
          acts += '<button type="button" class="btn small primary" data-crud="pay-bill" data-no="' + esc(d.number) + '" data-amt="' + esc(d.outstanding) + '">' + (Number(d.outstanding) > 0 ? 'Pay' : 'Record overpayment') + '</button>';
          acts += '<button type="button" class="btn small danger" data-crud="void-bill" data-no="' + esc(d.number) + '">Void</button>';
        }
        acts += '<button type="button" class="btn small" data-record-files="bill" data-record-id="' + esc(d.number) + '">Files</button><button type="button" class="btn small" data-record-history="bill" data-record-id="' + esc(d.number) + '">History</button></div>';
        return "<tr>" + vis.map((c) => billCell(d, c.id)).join("") + "<td>" + acts + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }
  document.getElementById("main").innerHTML = iosPurchasesShell(
    iosCrumb([{ label: "Purchases overview", jump: "purchases_overview" }, { label: "Bills" }]) +
    iosTitle("Bills", null, "") +
    '<div class="invoice-tabs-actions-row">' + purchaseDocumentTabs("bills") + '<div class="ios-actions ios-inv-title-actions"><div class="ios-popover ios-inv-new"><button type="button" class="btn" id="billMoreBtn" aria-label="More bill actions" aria-haspopup="menu" aria-expanded="false" aria-controls="billMoreMenu">⋮</button>' +
    '<div class="ios-popover-menu" id="billMoreMenu" role="menu" aria-labelledby="billMoreBtn" hidden>' +
    '<button type="button" role="menuitem" data-jump="import_bills">Import</button>' +
    '<button type="button" role="menuitem" data-ios-export="bills">Export</button>' +
    '<button type="button" role="menuitem" data-ios-review-dups="1">Review duplicates</button>' +
    '<button type="button" role="menuitem" data-advances="bill">Supplier advances</button>' +
    '</div></div><button type="button" class="btn primary" data-jump="new_bill">+ New</button></div></div>' +
    adv + filters + body
  );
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
  const applyBillDates = () => {
    __jbBillDateFrom = document.getElementById("billDateFrom")?.value || "";
    __jbBillDateTo = document.getElementById("billDateTo")?.value || "";
    __jbBillDateType = document.getElementById("billDateType")?.value || "any";
    render();
  };
  document.getElementById("billDateFrom")?.addEventListener("change", applyBillDates);
  document.getElementById("billDateTo")?.addEventListener("change", applyBillDates);
  document.getElementById("billDateType")?.addEventListener("change", applyBillDates);
  const filterBtn = document.getElementById("billFilterBtn");
  const filterPanel = document.getElementById("billFilterPanel");
  filterBtn?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const open = filterPanel.hidden;
    filterPanel.hidden = !open;
    filterBtn.setAttribute("aria-expanded", String(open));
    document.getElementById("billColsPanel").hidden = true;
  });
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
  const colsBtn = document.getElementById("billColsBtn");
  const colsPanel = document.getElementById("billColsPanel");
  colsBtn?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const open = colsPanel.hidden;
    colsPanel.hidden = !open;
    colsBtn.setAttribute("aria-expanded", String(open));
    if (filterPanel) filterPanel.hidden = true;
  });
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
    iosCrumb([{ label: "Purchases overview", jump: "purchases_overview" }, { label: "Bills", jump: "bills" }, { label: "New bill" }]) +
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

async function renderNewRepeatingBillPage(client) {
  const currency = iosSalesCurrency(client);
  const actions = '<button type="button" class="btn" data-jump="repeating_bills">Cancel</button><button type="button" class="btn primary" data-ios-save="1">Save</button>';
  const main = document.getElementById("main");
  main.innerHTML = iosPurchasesShell(
    iosCrumb([{ label: "Purchases overview", jump: "purchases_overview" }, { label: "Bills", jump: "bills" }, { label: "New repeating bill" }]) +
    iosTitle("New repeating bill", null, actions) +
    '<div class="ios-form-card" style="margin-bottom:14px"><div class="ios-form-grid">' +
    '<label class="ios-field"><span>Repeat every</span><input id="repEvery" type="number" min="1" value="1"></label>' +
    '<label class="ios-field"><span>Unit</span><select id="repUnit"><option value="month">Month(s)</option><option value="week">Week(s)</option><option value="day">Day(s)</option><option value="year">Year(s)</option></select></label>' +
    '<label class="ios-field"><span>Next bill date</span><input id="repNext" type="date" lang="en-CA" value="' + esc(todayHK()) + '"></label>' +
    '<label class="ios-field"><span>End date</span><input id="repEnd" type="date" lang="en-CA"></label>' +
    '<label class="ios-field"><span>Name</span><input id="repName" placeholder="Repeating bill name" required></label>' +
    '</div></div>' +
    iosBillDocFormShell({ currency, numberLabel: "Bill number", note: "Save schedules a repeating bill template. Due terms follow each bill date when the backend supports it." })
  );
  wireIosBillForm(main);
  main.querySelector("[data-ios-save]")?.addEventListener("click", async () => {
    const form = main.querySelector("#iosDocForm");
    const fd = new FormData(form);
    const lines = iosReadBillLines(form).map((l) => ({ description: l.description, account: l.account, amount: l.amount, tax_rate_id: l.tax_rate_id || undefined, tax_amount: l.tax_amount || 0 }));
    const name = String(document.getElementById("repName")?.value || "").trim();
    if (!name || !fd.get("contact") || !lines.length) { showNotice("Name, supplier and at least one line are required.", false); return; }
    try {
      await apiWrite("add_repeating", {
        client,
        kind: "bill",
        name,
        every_n: Number(document.getElementById("repEvery")?.value || 1),
        unit: document.getElementById("repUnit")?.value || "month",
        next_date: document.getElementById("repNext")?.value || todayHK(),
        payload: {
          contact: String(fd.get("contact")),
          end_date: document.getElementById("repEnd")?.value || null,
          lines,
        },
      });
      showNotice("Repeating bill saved.", true);
      __jbBillStatus = "repeating";
      selectTab("bills");
    } catch (e) { showNotice(e.message || String(e), false); }
  });
}

async function renderNewPurchaseCreditNotePage(client) {
  const currency = iosSalesCurrency(client);
  const saveMenu =
    '<div class="ios-popover"><button type="button" class="btn" id="cnSaveBtn" aria-haspopup="menu" aria-expanded="false">Save</button>' +
    '<div class="ios-popover-menu" id="cnSaveMenu" role="menu" hidden>' +
    '<button type="button" role="menuitem" data-cn-save="draft">Save as draft</button>' +
    "</div></div>";
  const approveMenu =
    '<div class="ios-popover"><button type="button" class="btn primary" id="cnApproveBtn" aria-haspopup="menu" aria-expanded="false">Approve</button>' +
    '<div class="ios-popover-menu" id="cnApproveMenu" role="menu" hidden>' +
    '<button type="button" role="menuitem" data-cn-approve="one">Approve</button>' +
    '<button type="button" role="menuitem" data-cn-approve="another">Approve &amp; add another</button>' +
    "</div></div>";
  const actions = '<button type="button" class="btn" data-jump="credit_notes_purchase">View credit notes</button>' + saveMenu + approveMenu;
  const main = document.getElementById("main");
  main.innerHTML = iosPurchasesShell(
    iosCrumb([{ label: "Purchases overview", jump: "purchases_overview" }, { label: "Bills", jump: "bills" }, { label: "New credit note" }]) +
    iosTitle("New credit note", { text: "Draft", cls: "draft" }, actions) +
    iosBillDocFormShell({ currency, numberLabel: "Credit note number", showDue: false, note: "Purchase credit notes have no due date. Save creates a draft; Approve issues it when ready. Credit note save has no Save & add another." }) +
    '<div class="ios-attach-box"><strong>Attachments</strong><p class="ios-note" style="margin:0 0 10px">File uploads are not stored yet.</p><button type="button" class="btn" id="cnAttachBtn">Add attachment</button></div>' +
    '<div class="ios-history"><h3>History &amp; Notes</h3><ul><li><span class="when">Now</span>New credit note — not saved yet</li></ul>' +
    '<label class="ios-field" style="margin-top:12px"><span>Add note</span><textarea id="cnHistoryNote" rows="3" placeholder="Stored in memo on save"></textarea></label></div>'
  );
  async function save(mode) {
    const form = main.querySelector("#iosDocForm");
    const fd = new FormData(form);
    const lines = iosReadBillLines(form).map((l) => ({ description: l.description, account: l.account, amount: l.amount, tax_rate_id: l.tax_rate_id || undefined, tax_amount: l.tax_amount || 0 }));
    if (!fd.get("contact") || !lines.length) { showNotice("Supplier and at least one line are required.", false); return; }
    if (mode === "submit") {
      showNotice("Purchase credit notes have no awaiting-approval status (draft, issued, void only).", false);
      return;
    }
    const note = String(document.getElementById("cnHistoryNote")?.value || "").trim();
    try {
      const saved = await apiWrite("draft_credit_note", {
        client, kind: "purchase", contact: String(fd.get("contact")), date: String(fd.get("date")), number: String(fd.get("number") || "").trim() || undefined,
        memo: [fd.get("reference"), fd.get("memo"), note].filter(Boolean).join(" · ") || undefined,
        lines,
      });
      const no = saved?.number;
      if (mode === "continue") {
        showNotice("Draft credit note saved. You can keep editing.", true);
        const numEl = form.querySelector('[name="number"]');
        if (numEl && no) numEl.value = no;
        return;
      }
      showNotice("Draft credit note saved.", true);
      selectTab("credit_notes_purchase");
    } catch (e) { showNotice(e.message || String(e), false); }
  }
  async function approve(mode) {
    const form = main.querySelector("#iosDocForm");
    const fd = new FormData(form);
    const lines = iosReadBillLines(form).map((l) => ({ description: l.description, account: l.account, amount: l.amount, tax_rate_id: l.tax_rate_id || undefined, tax_amount: l.tax_amount || 0 }));
    if (!fd.get("contact") || !lines.length) { showNotice("Supplier and at least one line are required.", false); return; }
    const note = String(document.getElementById("cnHistoryNote")?.value || "").trim();
    try {
      const saved = await apiWrite("draft_credit_note", {
        client, kind: "purchase", contact: String(fd.get("contact")), date: String(fd.get("date")), number: String(fd.get("number") || "").trim() || undefined,
        memo: [fd.get("reference"), fd.get("memo"), note].filter(Boolean).join(" · ") || undefined,
        lines,
      });
      const no = saved?.number;
      if (no) await apiWrite("issue_credit_note", { client, number: no, kind: "purchase" });
      showNotice("Credit note issued.", true);
      if (mode === "another") selectTab("new_purchase_credit_note");
      else selectTab("credit_notes_purchase");
    } catch (e) { showNotice(e.message || String(e), false); }
  }
  wireIosBillForm(main);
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
  wireMenu("cnSaveBtn", "cnSaveMenu");
  wireMenu("cnApproveBtn", "cnApproveMenu");
  main.querySelectorAll("[data-cn-save]").forEach((b) => b.addEventListener("click", () => save(b.getAttribute("data-cn-save"))));
  main.querySelectorAll("[data-cn-approve]").forEach((b) => b.addEventListener("click", () => approve(b.getAttribute("data-cn-approve"))));
  document.getElementById("cnAttachBtn")?.addEventListener("click", () => showNotice("Attachments are not stored yet. No file was uploaded.", false));
}

function iosPoVisibleCols() {
  return IOS_PO_COL_DEFS.filter((c) => __jbPoCols[c.id] !== false);
}
function iosPoSortHead() {
  return iosPoVisibleCols().map((c) => {
    const key = c.sort;
    const label = c.label;
    const num = !!c.num;
    const active = __jbPoSort.key === key;
    const dir = active ? __jbPoSort.dir : "";
    const ind = active ? (dir === "asc" ? "\u25B2" : "\u25BC") : "\u2195";
    const aria = active ? (dir === "asc" ? "ascending" : "descending") : "none";
    return '<th class="ios-sortable' + (num ? " num" : "") + '" aria-sort="' + aria + '"><button type="button" class="ios-sort-btn' + (active ? " on" : "") + '" data-po-sort="' + key + '" title="Sort by ' + label + '"><span>' + label + '</span><span class="ios-sort-ind" aria-hidden="true">' + ind + "</span></button></th>";
  }).join("");
}
function iosPoSortValue(d, key) {
  if (key === "number") return String(d.number || "");
  if (key === "contact") return String(d.contact || "");
  if (key === "date") return String(d.date || "");
  if (key === "delivery") return String(d.delivery_date || "");
  if (key === "reference") return iosPoReference(d);
  if (key === "status") return String(d.status || "");
  if (key === "sent") return iosPoSentLabel(d);
  if (key === "currency") return String(d.currency || "");
  if (key === "files") return 0;
  if (key === "total") return Number(d.total || 0);
  return "";
}
function iosPoSortRows(rows, sort) {
  const mult = sort.dir === "desc" ? -1 : 1;
  return rows.map((r, i) => [r, i]).sort((a, b) => {
    const va = iosPoSortValue(a[0], sort.key);
    const vb = iosPoSortValue(b[0], sort.key);
    let c;
    if (typeof va === "number" && typeof vb === "number") c = va - vb;
    else c = String(va).localeCompare(String(vb), undefined, { numeric: true, sensitivity: "base" });
    return c ? c * mult : a[1] - b[1];
  }).map((x) => x[0]);
}

async function renderPurchaseOrdersIos(client) {
  const rowsAllRaw = await api("list_purchase_orders", { client }).catch(() => []);
  const currency = iosSalesCurrency(client);
  const status = __jbPoStatus || "all";
  const query = String(__jbPoSearch || "").trim();
  const showVoided = !!__jbPoFilter.showVoided;
  const rowsAll = showVoided ? rowsAllRaw.filter((p) => p.status === "void") : rowsAllRaw.filter((p) => p.status !== "void");
  const draft = rowsAll.filter((p) => p.status === "draft");
  const awaitAppr = rowsAll.filter((p) => p.status === "awaiting_approval");
  const approved = rowsAll.filter((p) => p.status === "approved");
  const billed = rowsAll.filter((p) => p.status === "billed");
  let rows = rowsAll;
  if (status === "draft") rows = draft;
  else if (status === "awaiting_approval") rows = awaitAppr;
  else if (status === "approved") rows = approved;
  else if (status === "billed") rows = billed;
  rows = rows.filter((d) => iosPoInDateRange(d, __jbPoDateFrom, __jbPoDateTo, __jbPoDateType));
  const statusTotal = rows.length;
  if (query) rows = rows.filter((d) => iosInvMatchesSearch([d.number, d.contact, d.status, d.date, d.delivery_date, iosPoReference(d), d.currency, d.total], query));
  if (__jbPoSort.key) rows = iosPoSortRows(rows, __jbPoSort);
  __jbLastPoExportRows = rows.slice();
  const statusOptions = [
    { id: "all", label: "All", count: rowsAll.length },
    { id: "draft", label: "Draft", count: draft.length },
    { id: "awaiting_approval", label: "Awaiting approval", count: awaitAppr.length },
    { id: "approved", label: "Approved", count: approved.length },
    { id: "billed", label: "Billed", count: billed.length },
  ];
  const dateTypeOpts = [["any", "Any date"], ["order", "Order date"], ["delivery", "Delivery date"]];
  const adv =
    '<div class="ios-adv-filters">' +
    '<label class="ios-field"><span>Start date</span><input type="date" lang="en-CA" id="poDateFrom" value="' + esc(__jbPoDateFrom || "") + '"></label>' +
    '<label class="ios-field"><span>End date</span><input type="date" lang="en-CA" id="poDateTo" value="' + esc(__jbPoDateTo || "") + '"></label>' +
    '<label class="ios-field"><span>Date type</span><select id="poDateType">' +
    dateTypeOpts.map(([v, l]) => '<option value="' + v + '"' + (__jbPoDateType === v ? " selected" : "") + ">" + l + "</option>").join("") +
    "</select></label>" +
    '<div class="ios-popover"><button type="button" class="btn" id="poFilterBtn">Filter</button>' +
    '<div class="ios-filter-panel" id="poFilterPanel" hidden>' +
    '<label><input type="checkbox" id="poFiltVoided"' + (showVoided ? " checked" : "") + '><span>Deleted &amp; voided</span></label>' +
    '<div class="ios-actions" style="margin-top:10px"><button type="button" class="btn primary" id="poFilterApply">Apply</button></div>' +
    "</div></div>" +
    '<div class="ios-popover"><button type="button" class="btn" id="poColsBtn">Columns</button>' +
    '<div class="ios-cols-panel" id="poColsPanel" hidden>' +
    IOS_PO_COL_DEFS.map((c) => '<label><input type="checkbox" data-po-col="' + c.id + '"' + (__jbPoCols[c.id] !== false ? " checked" : "") + (c.always ? " disabled" : "") + "><span>" + esc(c.label) + "</span></label>").join("") +
    "</div></div></div>";
  const filters =
    '<div class="ios-inv-filters">' +
    '<label class="ios-inv-select"><span class="sr-only" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Status</span>' +
    '<select id="poStatusFilter" aria-label="Filter purchase orders by status">' +
    statusOptions.map((o) => '<option value="' + esc(o.id) + '"' + (o.id === status ? " selected" : "") + ">" + esc(o.label) + " (" + o.count + ")</option>").join("") +
    '</select><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></label>' +
    '<label class="ios-inv-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
    '<input type="search" id="poSearch" aria-label="Search purchase orders" placeholder="Search contact, number or reference" autocomplete="off" value="' + esc(__jbPoSearch || "") + '"></label>' +
    (query || __jbPoDateFrom || __jbPoDateTo ? '<span class="ios-inv-result">' + rows.length + " of " + statusTotal + " shown</span>" : "") +
    "</div>";
  const vis = iosPoVisibleCols();
  function poCell(q, id) {
    if (id === "number") return "<td><strong>" + esc(q.number) + "</strong></td>";
    if (id === "contact") return "<td>" + esc(q.contact || "—") + "</td>";
    if (id === "date") return "<td>" + esc(q.date || "—") + "</td>";
    if (id === "delivery") return "<td>" + esc(q.delivery_date || "—") + "</td>";
    if (id === "reference") return "<td>" + esc(iosPoReference(q) || "—") + "</td>";
    if (id === "status") return '<td><span class="ios-badge' + (q.status === "draft" ? " draft" : "") + '">' + esc(({ draft: "Draft", awaiting_approval: "Awaiting approval", approved: "Approved", billed: "Billed", void: "Void" }[q.status] || q.status)) + "</span></td>";
    if (id === "sent") return "<td>" + esc(iosPoSentLabel(q)) + "</td>";
    if (id === "currency") return "<td>" + esc(q.currency || currency) + "</td>";
    if (id === "files") return "<td>—</td>";
    if (id === "total") return '<td class="num">' + moneyText(q.currency || currency, q.total) + "</td>";
    return "<td>—</td>";
  }
  let body;
  if (query && !rows.length && statusTotal) {
    body = '<div class="ios-card">' + iosEmpty("No purchase orders match your search", "Try a different contact, number or reference.") + "</div>";
  } else if (!rows.length) {
    body = '<div class="ios-card">' + iosEmpty("There are no items to display", "Create a purchase order before the bill arrives.", '<button type="button" class="btn primary" data-jump="new_purchase_order">New purchase order</button>') + "</div>";
  } else {
    body = '<div class="ios-table-wrap ios-inv-table"><table><thead><tr>' + iosPoSortHead() + '<th></th></tr></thead><tbody>' +
      rows.map((q) => {
        let acts = '<div class="row-actions">';
        if (q.status === "draft" || q.status === "awaiting_approval") {
          acts += '<button type="button" class="btn small primary" data-po-status="' + esc(q.number) + '" data-status="approved">Approve</button>';
        }
        if (q.status === "draft") {
          acts += '<button type="button" class="btn small" data-po-status="' + esc(q.number) + '" data-status="awaiting_approval">Submit</button>';
        }
        if (q.status === "approved") {
          acts += '<button type="button" class="btn small" data-po-status="' + esc(q.number) + '" data-status="billed">Mark billed</button>';
        }
        acts += "</div>";
        return "<tr>" + vis.map((c) => poCell(q, c.id)).join("") + "<td>" + acts + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }
  document.getElementById("main").innerHTML = iosPurchasesShell(
    iosCrumb([{ label: "Purchases overview", jump: "purchases_overview" }, { label: "Purchase orders" }]) +
    iosTitle("Purchase orders", null, "") +
    '<div class="invoice-tabs-actions-row"><span></span><div class="ios-actions ios-inv-title-actions"><div class="ios-popover ios-inv-new"><button type="button" class="btn" id="poMoreBtn" aria-label="More purchase order actions" aria-haspopup="menu" aria-expanded="false" aria-controls="poMoreMenu">⋮</button><div class="ios-popover-menu" id="poMoreMenu" role="menu" aria-labelledby="poMoreBtn" hidden><button type="button" role="menuitem" data-ios-export="purchase_orders">Export</button></div></div><button type="button" class="btn primary" data-jump="new_purchase_order">+ New</button></div></div>' +
    adv + filters + body
  );
  const poMoreBtn = document.getElementById("poMoreBtn");
  const poMoreMenu = document.getElementById("poMoreMenu");
  poMoreBtn?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (!poMoreMenu) return;
    poMoreMenu.hidden = !poMoreMenu.hidden;
    poMoreBtn.setAttribute("aria-expanded", String(!poMoreMenu.hidden));
  });
  poMoreMenu?.addEventListener("click", () => {
    poMoreMenu.hidden = true;
    poMoreBtn?.setAttribute("aria-expanded", "false");
  });
  const applyPoDates = () => {
    __jbPoDateFrom = document.getElementById("poDateFrom")?.value || "";
    __jbPoDateTo = document.getElementById("poDateTo")?.value || "";
    __jbPoDateType = document.getElementById("poDateType")?.value || "any";
    render();
  };
  document.getElementById("poDateFrom")?.addEventListener("change", applyPoDates);
  document.getElementById("poDateTo")?.addEventListener("change", applyPoDates);
  document.getElementById("poDateType")?.addEventListener("change", applyPoDates);
  document.getElementById("poFilterBtn")?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const p = document.getElementById("poFilterPanel");
    const c = document.getElementById("poColsPanel");
    if (p) p.hidden = !p.hidden;
    if (c) c.hidden = true;
  });
  document.getElementById("poFilterApply")?.addEventListener("click", () => {
    __jbPoFilter.showVoided = !!document.getElementById("poFiltVoided")?.checked;
    render();
  });
  document.getElementById("poColsBtn")?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const c = document.getElementById("poColsPanel");
    const p = document.getElementById("poFilterPanel");
    if (c) c.hidden = !c.hidden;
    if (p) p.hidden = true;
  });
  document.getElementById("poColsPanel")?.addEventListener("change", (ev) => {
    const t = ev.target.closest("[data-po-col]");
    if (!t) return;
    const id = t.getAttribute("data-po-col");
    const def = IOS_PO_COL_DEFS.find((c) => c.id === id);
    if (!def || def.always) return;
    __jbPoCols[id] = !!t.checked;
    render().then(() => {
      const again = document.getElementById("poColsPanel");
      if (again) again.hidden = false;
    });
  });
  document.querySelectorAll("#main [data-po-sort]").forEach((b) => {
    b.addEventListener("click", () => {
      const key = b.getAttribute("data-po-sort");
      if (__jbPoSort.key === key) __jbPoSort.dir = __jbPoSort.dir === "asc" ? "desc" : "asc";
      else __jbPoSort = { key, dir: "asc" };
      render().then(() => document.querySelector('#main [data-po-sort="' + key + '"]')?.focus());
    });
  });
  document.getElementById("poStatusFilter")?.addEventListener("change", (ev) => {
    __jbPoStatus = ev.target.value || "all";
    render();
  });
  const searchEl = document.getElementById("poSearch");
  if (searchEl) {
    let timer = null;
    searchEl.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        __jbPoSearch = searchEl.value;
        const pos = searchEl.selectionStart;
        await render();
        const again = document.getElementById("poSearch");
        if (again) {
          again.focus();
          try { again.setSelectionRange(pos, pos); } catch (e) {}
        }
      }, 180);
    });
  }
  document.querySelectorAll("#main [data-po-status]").forEach((b) => {
    b.addEventListener("click", async () => {
      try {
        await apiWrite("update_purchase_order_status", { client, number: b.getAttribute("data-po-status"), status: b.getAttribute("data-status") });
        showNotice("Purchase order updated.", true);
        render();
      } catch (e) { showNotice(e.message || String(e), false); }
    });
  });
}

async function renderNewPurchaseOrderPage(client) {
  const currency = iosSalesCurrency(client);
  const actions =
    '<button type="button" class="btn" data-jump="purchase_orders">Cancel</button>' +
    '<button type="button" class="btn" data-ios-save="1">Save</button>' +
    '<button type="button" class="btn primary" data-ios-approve="1">Approve</button>';
  const main = document.getElementById("main");
  main.innerHTML = iosPurchasesShell(
    iosCrumb([{ label: "Purchases overview", jump: "purchases_overview" }, { label: "Purchase orders", jump: "purchase_orders" }, { label: "New purchase order" }]) +
    iosTitle("New purchase order", { text: "Draft", cls: "draft" }, actions) +
    '<form id="iosDocForm" class="ios-form-card" autocomplete="off">' +
    '<div class="ios-form-grid">' +
    '<label class="ios-field"><span>Contact</span><input name="contact" required placeholder="Supplier name"></label>' +
    '<label class="ios-field"><span>Date raised</span><input name="date" type="date" lang="en-CA" required value="' + esc(todayHK()) + '"></label>' +
    '<label class="ios-field"><span>Delivery date</span><input name="delivery_date" type="date" lang="en-CA"></label>' +
    '<label class="ios-field"><span>Order number</span><input name="number" placeholder="Auto"></label>' +
    '<label class="ios-field"><span>Reference</span><input name="reference"></label>' +
    '<label class="ios-field"><span>Currency</span><input name="currency" maxlength="3" style="text-transform:uppercase" list="jbBillCurrencies" value="' + esc(currency) + '"></label>' +
    '<label class="ios-field"><span>FX rate</span><input name="fx_rate" type="number" step="0.000001" min="0.000001" placeholder="1.0" value="' + esc(opts.fx_rate || "") + '"></label>' +
    '<datalist id="jbBillCurrencies"><option value="HKD"></option><option value="USD"></option><option value="EUR"></option><option value="GBP"></option><option value="AUD"></option><option value="SGD"></option><option value="CNY"></option><option value="JPY"></option></datalist>' +
    '<label class="ios-field"><span>Tax</span><select name="tax_mode"><option>Tax exclusive</option><option>Tax inclusive</option><option>No tax</option></select></label>' +
    "</div>" +
    '<div class="ios-lines"><table><thead><tr><th>Item</th><th>Description</th><th>Qty</th><th>Unit price</th><th>Account</th><th>Tax rate</th><th>Amount</th><th></th></tr></thead><tbody id="iosLineBody">' +
    iosBillLineRow({}) +
    "</tbody></table></div>" +
    '<div class="ios-line-tools"><button type="button" class="btn" id="iosAddLine">Add row</button></div>' +
    '<div class="ios-form-grid" style="margin-top:14px">' +
    '<label class="ios-field"><span>Delivery address</span><input name="delivery_address" placeholder="Street, city"></label>' +
    '<label class="ios-field"><span>Attention</span><input name="attention"></label>' +
    '<label class="ios-field"><span>Telephone</span><input name="telephone"></label>' +
    '</div>' +
    '<label class="ios-field" style="margin:12px 0"><span>Delivery instructions</span><textarea name="delivery_instructions" rows="3" maxlength="500" placeholder="Optional notes for the supplier"></textarea></label>' +
    '<div class="ios-totals"><div><span>Subtotal</span><strong data-ios-subtotal>0.00</strong></div><div><span>Total tax</span><strong data-ios-tax>0.00</strong></div><div class="grand"><span>Total</span><strong data-ios-total>0.00</strong></div></div>' +
    '<p class="ios-note">Save keeps a draft purchase order. Approve marks it approved when the backend supports status updates.</p>' +
    "</form>"
  );
  wireIosBillForm(main);
  async function save(approve) {
    const form = main.querySelector("#iosDocForm");
    const fd = new FormData(form);
    const lines = iosReadBillLines(form).map((l) => ({ description: l.description, account: l.account || "5300", amount: l.amount }));
    if (!fd.get("contact") || !lines.length) { showNotice("Contact and at least one line are required.", false); return; }
    const memoParts = [fd.get("reference"), fd.get("delivery_address"), fd.get("attention"), fd.get("telephone"), fd.get("delivery_instructions")].filter(Boolean);
    try {
      const saved = await apiWrite("draft_purchase_order", {
        client,
        contact: String(fd.get("contact")),
        date: String(fd.get("date")),
        memo: memoParts.join(" · ") || undefined,
        lines,
      });
      const no = saved?.number || String(fd.get("number") || "");
      if (approve && no) {
        await apiWrite("update_purchase_order_status", { client, number: no, status: "approved" });
        showNotice("Purchase order " + no + " approved.", true);
      } else showNotice("Draft purchase order " + (no || "") + " saved.", true);
      selectTab("purchase_orders");
    } catch (e) { showNotice(e.message || String(e), false); }
  }
  main.querySelector("[data-ios-save]")?.addEventListener("click", () => save(false));
  main.querySelector("[data-ios-approve]")?.addEventListener("click", () => save(true));
}

async function renderExpensesSetup(client) {
  const actions = '<button type="button" class="btn" data-jump="expense_settings">Expense settings</button><button type="button" class="btn primary" data-ios-noop="setup-expenses">Get started</button>';
  document.getElementById("main").innerHTML = iosPurchasesShell(
    iosCrumb([{ label: "Purchases overview", jump: "purchases_overview" }, { label: "Expenses" }]) +
    iosTitle("Expenses", null, actions) +
    '<div class="ios-setup">' +
    "<h2>Stop chasing receipts and start reclaiming your time</h2>" +
    "<p>Expenses in JournalBot is a setup guide for now. Receipt capture and claim approval are not live yet.</p>" +
    "<ul>" +
    "<li>Ditch the paperwork and manage expenses from anywhere</li>" +
    "<li>Stay on top of spending with clearer cash-flow insights</li>" +
    "<li>Spend less time on admin, more time on your business</li>" +
    "</ul>" +
    '<p class="ios-note">When expense claims are available, they will appear here instead of this setup page. Use Expense settings for accounts and labels in the meantime.</p>' +
    '<div class="ios-actions"><button type="button" class="btn primary" data-ios-noop="setup-expenses">Set up Expenses</button><button type="button" class="btn" data-jump="expense_settings">Expense settings</button></div>' +
    "</div>"
  );
}

async function renderPurchasesSettings(client) {
  document.getElementById("main").innerHTML = iosPurchasesShell(
    iosCrumb([{ label: "Purchases overview", jump: "purchases_overview" }, { label: "Purchases settings" }]) +
    iosTitle("Purchases settings", null, "") +
    '<div class="ios-settings-list">' +
    '<button type="button" data-jump="network_connections"><strong>Network connections</strong><span>Connect with customers and suppliers who exchange invoices and bills directly</span></button>' +
    '<button type="button" data-jump="expense_settings"><strong>Expense settings</strong><span>Manage users, accounts for expense and mileage claims, and labels</span></button>' +
    '<button type="button" data-jump="import_bills"><strong>Import bills</strong><span>Bring bills in from a CSV file</span></button>' +
    '<button type="button" data-jump="financial_settings"><strong>Financial settings</strong><span>Year end, lock date and base currency</span></button>' +
    "</div>"
  );
}

async function renderImportBills(client) {
  const actions = '<button type="button" class="btn" data-jump="bills">Back to bills</button>';
  const main = document.getElementById("main");
  main.innerHTML = iosPurchasesShell(
    iosCrumb([{ label: "Purchases overview", jump: "purchases_overview" }, { label: "Bills", jump: "bills" }, { label: "Import" }]) +
    iosTitle("Import bills", null, actions) +
    '<div class="ios-card" style="padding:20px 18px">' +
    "<p>Upload a CSV to create <strong>draft</strong> bills. Required columns: <code>supplier</code>, <code>date</code>, <code>description</code>, <code>account</code>, <code>amount</code>. Optional: <code>due_date</code>, <code>reference</code>, <code>memo</code>, <code>number</code>.</p>" +
    '<div class="ios-actions" style="margin-top:12px">' +
    '<label class="btn primary" style="cursor:pointer">Choose CSV<input type="file" id="billCsvInput" accept=".csv,text/csv" hidden></label>' +
    '</div>' +
    '<p class="ios-note" style="margin-top:14px">Only drafts are created. Nothing is issued or posted. Forwarding email for automatic draft bills is not connected.</p>' +
    '<div id="billImportResult" style="margin-top:14px"></div>' +
    "</div>"
  );
  document.getElementById("billCsvInput")?.addEventListener("change", async (ev) => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    const text = await file.text();
    const table = iosParseCsv(text);
    if (table.length < 2) { showNotice("CSV needs a header row and at least one data row.", false); return; }
    const headers = table[0].map((h) => String(h || "").trim().toLowerCase());
    const need = ["supplier", "date", "description", "account", "amount"];
    for (const n of need) {
      if (!headers.includes(n)) { showNotice("Missing column: " + n, false); return; }
    }
    const idx = Object.fromEntries(headers.map((h, i) => [h, i]));
    let ok = 0, fail = 0;
    const errors = [];
    for (let r = 1; r < table.length; r++) {
      const row = table[r];
      const get = (k) => String(row[idx[k]] || "").trim();
      const amount = Number(get("amount"));
      if (!get("supplier") || !get("date") || !get("description") || !get("account") || !(amount > 0)) {
        fail++; errors.push("Row " + (r + 1) + ": incomplete"); continue;
      }
      const payload = {
        client,
        supplier: get("supplier"),
        date: get("date"),
        due_date: get("due_date") || undefined,
        memo: [get("reference"), get("memo")].filter(Boolean).join(" · ") || undefined,
        lines: [{ description: get("description"), account: get("account"), amount }],
      };
      if (get("number")) payload.number = get("number");
      try {
        await apiWrite("draft_bill", payload);
        ok++;
      } catch (e) {
        fail++;
        errors.push("Row " + (r + 1) + ": " + (e.message || String(e)));
      }
    }
    const box = document.getElementById("billImportResult");
    if (box) {
      box.innerHTML = "<p><strong>" + ok + "</strong> draft bill(s) created." + (fail ? " <strong>" + fail + "</strong> row(s) failed." : "") + "</p>" +
        (errors.length ? '<ul class="ios-note">' + errors.slice(0, 8).map((e) => "<li>" + esc(e) + "</li>").join("") + "</ul>" : "");
    }
    showNotice(ok ? ("Imported " + ok + " draft bill(s).") : "No drafts created.", !!ok);
    ev.target.value = "";
  });
}

async function renderExpenseSettings(client) {
  document.getElementById("main").innerHTML = iosPurchasesShell(
    iosCrumb([{ label: "Purchases settings", jump: "purchases_settings" }, { label: "Expense settings" }]) +
    iosTitle("Expense settings", null, "") +
    '<div class="ios-card" style="padding:18px">' +
    "<p>Choose default accounts and labels for expense and mileage claims when Expenses goes live.</p>" +
    '<div class="ios-form-grid" style="margin-top:12px">' +
    '<label class="ios-field"><span>Default expense account</span><input value="5300" readonly></label>' +
    '<label class="ios-field"><span>Default mileage account</span><input value="5300" readonly></label>' +
    "</div>" +
    '<p class="ios-note" style="margin-top:12px">These fields are placeholders until expense claims are stored in the books.</p>' +
    "</div>"
  );
}

async function renderNetworkConnections(client) {
  document.getElementById("main").innerHTML = iosPurchasesShell(
    iosCrumb([{ label: "Purchases settings", jump: "purchases_settings" }, { label: "Network connections" }]) +
    iosTitle("Network connections", null, "") +
    '<div class="ios-card" style="padding:18px">' +
    "<p>Connect with customers and suppliers who exchange invoices and bills directly.</p>" +
    '<p class="ios-note" style="margin-top:12px">No network key or third-party connection is shown or stored here.</p>' +
    '<div class="ios-actions" style="margin-top:12px"><button type="button" class="btn" data-ios-noop="network-connect">Learn more</button></div>' +
    "</div>"
  );
}

async function renderRepeatingBillsPurchases(client) {
  const rows = await api("list_repeating", { client, kind: "bill" }).catch(() => []);
  const actions = '<button type="button" class="btn primary" data-jump="new_repeating_bill">New repeating bill</button>';
  const body = rows.length
    ? '<div class="ios-table-wrap"><table><thead><tr><th>Name</th><th>Every</th><th>Next</th></tr></thead><tbody>' +
      rows.map((r) => "<tr><td>" + esc(r.name) + "</td><td>" + esc(r.every_n + " " + r.unit) + "</td><td>" + esc(r.next_date) + "</td></tr>").join("") +
      "</tbody></table></div>"
    : '<div class="ios-card">' + iosEmpty("No repeating bills", "Schedule bills that arrive on a cycle.", actions) + "</div>";
  document.getElementById("main").innerHTML = iosPurchasesShell(
    iosCrumb([{ label: "Purchases overview", jump: "purchases_overview" }, { label: "Bills", jump: "bills" }, { label: "Repeating bills" }]) +
    iosTitle("Bills", null, "") +
    '<div class="invoice-tabs-actions-row">' + purchaseDocumentTabs("repeating_bills") + '<div class="ios-actions ios-inv-title-actions"><button type="button" class="btn primary" data-jump="new_repeating_bill">+ New</button></div></div>' + body
  );
}

async function renderSuppliersPurchases(client) {
  const tab = __jbSupplierTab || "suppliers";
  const currency = iosSalesCurrency(client);
  const [ap, ar, groups] = await Promise.all([
    api("payables_ageing", { client, as_of: document.getElementById("to")?.value || todayHK() }).catch(() => ({ suppliers: [], currency, totals: { total: 0 } })),
    api("receivables_ageing", { client, as_of: document.getElementById("to")?.value || todayHK() }).catch(() => ({ customers: [], currency, totals: { total: 0 } })),
    api("list_contact_groups", { client }).catch(() => []),
  ]);
  const youOwe = new Map((ap.suppliers || []).map((s) => [String(s.supplier || s.name || "").toLowerCase(), Number(s.total || 0)]));
  const theyOwe = new Map((ar.customers || []).map((s) => [String(s.customer || s.name || "").toLowerCase(), Number(s.total || 0)]));
  let rows = [];
  let emptyMsg = ["No contacts", "Add suppliers and customers to use on bills and invoices."];
  if (tab === "archived") {
    rows = await api("list_archived_contacts", { client }).catch(() => []);
    emptyMsg = ["No archived contacts", "Archived contacts appear here."];
  } else if (tab === "groups") {
    rows = groups || [];
    emptyMsg = ["No contact groups", "Groups are not invented here. Create them from Contacts when you need them."];
  } else if (tab === "smart") {
    const contacts = await api("list_contacts", { client }).catch(() => []);
    const archived = new Set((await api("list_archived_contacts", { client }).catch(() => [])).map((r) => r.id));
    rows = contacts.filter((r) => !archived.has(r.id)).filter((r) => {
      const n = String(r.name || "").toLowerCase();
      return (youOwe.get(n) || 0) > 0 || (theyOwe.get(n) || 0) > 0;
    });
    emptyMsg = ["No balances to show", "Smart list shows contacts with an outstanding payable or receivable."];
  } else if (tab === "customers") {
    const contacts = await api("list_contacts", { client, type: "customer" }).catch(() => []);
    const archived = new Set((await api("list_archived_contacts", { client }).catch(() => [])).map((r) => r.id));
    rows = contacts.filter((r) => !archived.has(r.id) && (r.type === "customer" || r.type === "both"));
  } else if (tab === "suppliers") {
    const contacts = await api("list_contacts", { client, type: "supplier" }).catch(() => []);
    const archived = new Set((await api("list_archived_contacts", { client }).catch(() => [])).map((r) => r.id));
    rows = contacts.filter((r) => !archived.has(r.id) && (r.type === "supplier" || r.type === "both"));
    emptyMsg = ["No suppliers yet", "Add suppliers to use on bills and purchase orders."];
  } else {
    // all
    const contacts = await api("list_contacts", { client }).catch(() => []);
    const archived = new Set((await api("list_archived_contacts", { client }).catch(() => [])).map((r) => r.id));
    rows = contacts.filter((r) => !archived.has(r.id));
  }
  const tabs = [
    ["all", "All"],
    ["customers", "Customers"],
    ["suppliers", "Suppliers"],
    ["archived", "Archived"],
    ["groups", "Groups"],
    ["smart", "Smart lists"],
  ];
  const seg = '<div class="ios-segment ios-supplier-tabs">' + tabs.map(([id, label]) =>
    '<button type="button" data-supplier-tab="' + id + '" class="' + (tab === id ? "on" : "") + '">' + label + "</button>"
  ).join("") + "</div>";
  let body;
  if (tab === "groups") {
    body = rows.length
      ? '<div class="ios-table-wrap ios-inv-table"><table><thead><tr><th>Group</th><th>Members</th></tr></thead><tbody>' +
        rows.map((g) => "<tr><td><strong>" + esc(g.name) + "</strong></td><td>" + esc((g.members || []).map((m) => m.name).join(", ") || "—") + "</td></tr>").join("") +
        "</tbody></table></div>"
      : '<div class="ios-card">' + iosEmpty(emptyMsg[0], emptyMsg[1]) + "</div>";
  } else {
    body = rows.length
      ? '<div class="ios-table-wrap ios-inv-table"><table><thead><tr><th>Name</th><th>Type</th><th class="num">You owe</th><th class="num">They owe</th><th></th></tr></thead><tbody>' +
        rows.map((r) => {
          const n = String(r.name || "").toLowerCase();
          const y = youOwe.get(n) || 0;
          const t = theyOwe.get(n) || 0;
          const act = tab === "archived"
            ? '<button type="button" class="btn small" data-archive-contact="' + r.id + '" data-archived="0">Restore</button>'
            : '<button type="button" class="btn small" data-archive-contact="' + r.id + '" data-archived="1">Archive</button>';
          return "<tr><td><strong>" + esc(r.name) + "</strong></td><td>" + esc(r.type || "—") + '</td><td class="num">' +
            (y ? moneyText(currency, y) : "—") + '</td><td class="num">' + (t ? moneyText(currency, t) : "—") + "</td><td>" + act + "</td></tr>";
        }).join("") + "</tbody></table></div>"
      : '<div class="ios-card">' + iosEmpty(emptyMsg[0], emptyMsg[1], tab === "archived" || tab === "groups" || tab === "smart" ? "" : '<button type="button" class="btn primary" data-crud="add-contact" data-type="supplier">Add contact</button>') + "</div>";
  }
  document.getElementById("main").innerHTML = iosPurchasesShell(
    iosCrumb([{ label: "Purchases overview", jump: "purchases_overview" }, { label: "Suppliers" }]) +
    iosTitle("Suppliers", null, tab === "archived" || tab === "groups" || tab === "smart" ? "" : '<button type="button" class="btn primary" data-crud="add-contact" data-type="supplier">Add contact</button>') +
    seg + body
  );
  document.querySelectorAll("#main [data-supplier-tab]").forEach((b) => {
    b.addEventListener("click", () => {
      __jbSupplierTab = b.getAttribute("data-supplier-tab") || "suppliers";
      render();
    });
  });
}

const _booksHandleTabPurchases = typeof booksHandleTab === "function" ? booksHandleTab : null;
booksHandleTab = async function booksHandleTab(client) {
  const pageTitleEl = document.getElementById("pageTitle");
  if (pageTitleEl) { pageTitleEl.hidden = true; pageTitleEl.textContent = ""; }
  const purchaseTabs = new Set([
    "purchases_overview","bills","new_bill","new_repeating_bill","new_purchase_credit_note","new_purchase_order",
    "purchase_orders","expenses","suppliers","purchases_settings","import_bills","expense_settings","network_connections",
    "repeating_bills","credit_notes_purchase"
  ]);
  const filters = document.querySelector(".page-filters");
  if (filters && purchaseTabs.has(tab)) filters.style.display = "none";
  if (tab === "purchases_overview") return renderPurchasesOverviewIos(client);
  if (tab === "bills") return renderBillsPurchases(client);
  if (tab === "new_bill") return renderNewBillPage(client);
  if (tab === "new_repeating_bill") return renderNewRepeatingBillPage(client);
  if (tab === "new_purchase_credit_note") return renderNewPurchaseCreditNotePage(client);
  if (tab === "new_purchase_order") return renderNewPurchaseOrderPage(client);
  if (tab === "purchase_orders") return renderPurchaseOrdersIos(client);
  if (tab === "expenses") return renderExpensesSetup(client);
  if (tab === "purchases_settings") return renderPurchasesSettings(client);
  if (tab === "import_bills") return renderImportBills(client);
  if (tab === "expense_settings") return renderExpenseSettings(client);
  if (tab === "network_connections") return renderNetworkConnections(client);
  if (tab === "repeating_bills") return renderRepeatingBillsPurchases(client);
  if (tab === "suppliers" && activeSection === "purchases") return renderSuppliersPurchases(client);
  if (_booksHandleTabPurchases) return _booksHandleTabPurchases(client);
  return false;
};

document.addEventListener("keydown", (ev) => {
  if (ev.key !== "Escape") return;
  const nm = document.getElementById("billMoreMenu");
  if (nm && !nm.hidden) {
    nm.hidden = true;
    const nb = document.getElementById("billMoreBtn");
    nb?.setAttribute("aria-expanded", "false");
    nb?.focus();
  }
  const poMenu = document.getElementById("poMoreMenu");
  if (poMenu && !poMenu.hidden) {
    poMenu.hidden = true;
    const poBtn = document.getElementById("poMoreBtn");
    poBtn?.setAttribute("aria-expanded", "false");
    poBtn?.focus();
  }
  const cm = document.getElementById("purchasesCreateMenu");
  if (cm) cm.hidden = true;
});

document.addEventListener("click", (ev) => {
  if (!ev.target.closest("#billMoreMenu") && !ev.target.closest("#billMoreBtn")) {
    const nm = document.getElementById("billMoreMenu");
    if (nm && !nm.hidden) { nm.hidden = true; document.getElementById("billMoreBtn")?.setAttribute("aria-expanded", "false"); }
  }
  if (!ev.target.closest("#poMoreMenu") && !ev.target.closest("#poMoreBtn")) {
    const poMenu = document.getElementById("poMoreMenu");
    if (poMenu && !poMenu.hidden) { poMenu.hidden = true; document.getElementById("poMoreBtn")?.setAttribute("aria-expanded", "false"); }
  }
  if (!ev.target.closest("#purchasesCreateMenu") && !ev.target.closest("#purchasesCreateBtn")) {
    const m = document.getElementById("purchasesCreateMenu");
    if (m) m.hidden = true;
  }
  const billFilt = ev.target.closest("[data-bill-filter]");
  if (billFilt) {
    __jbBillStatus = billFilt.getAttribute("data-bill-filter") || "all";
  }
  // Overview tiles use data-inv-filter from shared iosTiles helper.
  const invFilt = ev.target.closest("[data-inv-filter]");
  if (invFilt && (tab === "purchases_overview" || activeSection === "purchases")) {
    const f = invFilt.getAttribute("data-inv-filter") || "all";
    const jump = invFilt.getAttribute("data-jump") || "";
    if (jump === "bills" || jump === "") __jbBillStatus = f;
    if (jump === "purchase_orders") __jbPoStatus = f;
  }
  const exp = ev.target.closest('[data-ios-export="bills"], [data-ios-export="purchase_orders"]');
  if (exp) {
    ev.preventDefault();
    const kind = exp.getAttribute("data-ios-export");
    if (kind === "bills") {
      const rows = __jbLastBillExportRows || [];
      if (!rows.length) { showNotice("Nothing to export in the current Bills view.", false); return; }
      const headers = ["Number", "Contact", "Date", "Due", "Status", "Reference", "Total", "Owed", "Currency"];
      const today = todayHK();
      iosDownloadCsv("bills-export.csv", headers, rows.map((d) => [
        d.number, d.supplier || d.contact || "", d.date || "", d.due_date || "",
        iosBillStatusLabel(d, today), iosBillReference(d), d.total, d.status === "issued" ? d.outstanding : "", d.currency || ""
      ]));
      showNotice("Downloaded bills-export.csv (" + rows.length + " row(s)).", true);
      return;
    }
    if (kind === "purchase_orders") {
      const rows = __jbLastPoExportRows || [];
      if (!rows.length) { showNotice("Nothing to export in the current Purchase orders view.", false); return; }
      const headers = ["Number", "Contact", "Date", "Delivery", "Reference", "Status", "Sent", "Currency", "Files", "Total"];
      iosDownloadCsv("purchase-orders-export.csv", headers, rows.map((d) => [
        d.number, d.contact || "", d.date || "", d.delivery_date || "", iosPoReference(d), d.status || "",
        iosPoSentLabel(d), d.currency || "", "", d.total
      ]));
      showNotice("Downloaded purchase-orders-export.csv (" + rows.length + " row(s)).", true);
      return;
    }
  }
  const dups = ev.target.closest("[data-ios-review-dups]");
  if (dups) {
    ev.preventDefault();
    (async () => {
      const name = (typeof $ === "function" ? $("client")?.value : null) || document.getElementById("client")?.value;
      if (!name) { showNotice("Choose a client first.", false); return; }
      const bills = await api("list_bills", { client: name }).catch(() => []);
      const groups = iosFindDuplicates(bills);
      const currency = iosSalesCurrency(name);
      const main = document.getElementById("main");
      const body = groups.length
        ? '<div class="ios-dup-list">' + groups.map((g) =>
            '<div class="ios-dup-card"><strong>' + esc((g[0].supplier || g[0].contact || "—") + " · " + (g[0].date || "") + " · " + moneyText(currency, g[0].total)) + "</strong>" +
            '<p class="ios-note" style="margin:6px 0 0">' + g.map((d) => esc(d.number + ' (' + d.status + ')')).join(', ') + '</p></div>'
          ).join("") + "</div>"
        : '<div class="ios-card">' + iosEmpty("No duplicates found", "No bills share the same supplier, date and total.") + "</div>";
      main.innerHTML = iosPurchasesShell(
        iosCrumb([{ label: "Purchases overview", jump: "purchases_overview" }, { label: "Bills", jump: "bills" }, { label: "Review duplicates" }]) +
        iosTitle("Review duplicates", null, '<button type="button" class="btn" data-jump="bills">Back to bills</button>') +
        '<p class="ios-note" style="margin:0 0 12px">Groups bills with the same supplier, date and total. This does not void or merge anything.</p>' + body
      );
    })().catch((e) => showNotice(e.message || String(e), false));
    return;
  }
  const noop = ev.target.closest("[data-ios-noop]");
  if (noop && ["setup-expenses","network-connect"].includes(noop.getAttribute("data-ios-noop") || "")) {
    ev.preventDefault();
    const kind = noop.getAttribute("data-ios-noop");
    const messages = {
      "setup-expenses": "Expenses setup is not connected yet. No plan was started.",
      "network-connect": "Network connections are not linked in JournalBot.",
    };
    showNotice(messages[kind] || "This action is not available yet.", false);
  }
  // Close filter/column panels when clicking outside
  if (!ev.target.closest("#billFilterPanel") && !ev.target.closest("#billFilterBtn")) {
    const p = document.getElementById("billFilterPanel"); if (p) p.hidden = true;
  }
  if (!ev.target.closest("#billColsPanel") && !ev.target.closest("#billColsBtn")) {
    const p = document.getElementById("billColsPanel"); if (p) p.hidden = true;
  }
  if (!ev.target.closest("#poFilterPanel") && !ev.target.closest("#poFilterBtn")) {
    const p = document.getElementById("poFilterPanel"); if (p) p.hidden = true;
  }
  if (!ev.target.closest("#poColsPanel") && !ev.target.closest("#poColsBtn")) {
    const p = document.getElementById("poColsPanel"); if (p) p.hidden = true;
  }
  if (!ev.target.closest("#billSaveMenu") && !ev.target.closest("#billSaveBtn")) {
    const p = document.getElementById("billSaveMenu"); if (p) p.hidden = true;
  }
  if (!ev.target.closest("#billApproveMenu") && !ev.target.closest("#billApproveBtn")) {
    const p = document.getElementById("billApproveMenu"); if (p) p.hidden = true;
  }
}, true);

document.addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-crud]");
  if (!b) return;
  const act = b.dataset.crud;
  if (act === "new-bill") {
    ev.preventDefault();
    ev.stopImmediatePropagation();
    selectTab("new_bill");
    return;
  }
  if (act === "new-po") {
    ev.preventDefault();
    ev.stopImmediatePropagation();
    selectTab("new_purchase_order");
    return;
  }
  if (act === "new-credit-note" && (b.dataset.kind || "") === "purchase") {
    ev.preventDefault();
    ev.stopImmediatePropagation();
    selectTab("new_purchase_credit_note");
    return;
  }
  if (act === "new-repeating" && (b.dataset.kind || "") === "bill") {
    ev.preventDefault();
    ev.stopImmediatePropagation();
    selectTab("new_repeating_bill");
  }
}, true);
