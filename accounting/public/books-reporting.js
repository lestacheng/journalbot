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
  ...(typeof JB_REPORT_GROUP_TABS !== "undefined" ? Object.keys(JB_REPORT_GROUP_TABS) : []),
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
  if (typeof JB_REPORT_GROUP_TABS !== "undefined" && JB_REPORT_GROUP_TABS[id]) {
    if (!window.__jbRptKeepHomeTab) __jbRptHomeTab = "home";
    window.__jbRptKeepHomeTab = false;
    return renderReportsHomeJb(JB_REPORT_GROUP_TABS[id]);
  }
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

