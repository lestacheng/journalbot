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

