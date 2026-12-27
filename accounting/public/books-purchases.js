async function renderNewRepeatingBillPage(client) {
  const currency = iosSalesCurrency(client);
  const actions = '<button type="button" class="btn" data-jump="repeating_bills">Cancel</button><button type="button" class="btn primary" data-ios-save="1">Save</button>';
  const main = document.getElementById("main");
  main.innerHTML = iosPurchasesShell(
    iosCrumb([{ label: "Purchases", jump: "bills" }, { label: "Bills", jump: "bills" }, { label: "New repeating bill" }]) +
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
    iosCrumb([{ label: "Purchases", jump: "bills" }, { label: "Bills", jump: "bills" }, { label: "New credit note" }]) +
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
  const hasPoDateFilter = Boolean(__jbPoDateFrom || __jbPoDateTo || (__jbPoDateType && __jbPoDateType !== "any"));
  const poDateBtnLabel = (__jbPoDateFrom || __jbPoDateTo)
    ? ((__jbPoDateFrom || "…") + " → " + (__jbPoDateTo || "…"))
    : "Date";
  const poDatePopover =
    '<div class="ios-popover">' +
    '<button type="button" class="pd-cond-btn" id="poDateBtn" aria-haspopup="true" aria-expanded="false">' +
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="10" y1="18" x2="14" y2="18"/></svg>' +
    '<span>' + esc(hasPoDateFilter ? poDateBtnLabel : "Add condition") + '</span></button>' +
    '<div class="ios-filter-panel" id="poDatePanel" hidden style="min-width:250px;padding:12px">' +
    '<div style="display:flex;flex-direction:column;gap:10px">' +
    '<label class="ios-field" style="width:100%"><span>Start date</span><input type="date" lang="en-CA" id="poDateFrom" value="' + esc(__jbPoDateFrom || "") + '" style="width:100%"></label>' +
    '<label class="ios-field" style="width:100%"><span>End date</span><input type="date" lang="en-CA" id="poDateTo" value="' + esc(__jbPoDateTo || "") + '" style="width:100%"></label>' +
    '<label class="ios-field" style="width:100%"><span>Date type</span><select id="poDateType" style="width:100%">' +
    dateTypeOpts.map(([v, l]) => '<option value="' + v + '"' + (__jbPoDateType === v ? " selected" : "") + ">" + l + "</option>").join("") +
    '</select></label>' +
    '<div class="ios-actions" style="justify-content:flex-end;gap:8px;margin-top:2px">' +
    '<button type="button" class="btn small" id="poDateClear">Clear</button>' +
    '<button type="button" class="btn small primary" id="poDateApply">Apply</button>' +
    '</div></div></div></div>';
  const poFilterPopover =
    '<div class="ios-popover"><button type="button" class="pd-outline-btn" id="poFilterBtn" aria-haspopup="true" aria-expanded="false">' +
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="10" y1="18" x2="14" y2="18"/></svg>' +
    '<span>Filter</span><span style="font-size:10px;opacity:.7;">▾</span></button>' +
    '<div class="ios-filter-panel" id="poFilterPanel" hidden style="right:0;left:auto;">' +
    '<label style="display:block;margin-bottom:8px;"><span style="display:block;font-size:12px;color:#64748b;margin-bottom:4px;">Status</span>' +
    '<select id="poStatusFilter" aria-label="Filter purchase orders by status" style="width:100%;height:32px;border:1px solid #cbd5e1;border-radius:6px;padding:0 8px;">' +
    statusOptions.map((o) => '<option value="' + esc(o.id) + '"' + (o.id === status ? " selected" : "") + ">" + esc(o.label) + " (" + o.count + ")</option>").join("") +
    '</select></label>' +
    '<label><input type="checkbox" id="poFiltVoided"' + (showVoided ? " checked" : "") + '><span>Deleted &amp; voided</span></label>' +
    '<div class="ios-actions" style="margin-top:10px"><button type="button" class="btn primary" id="poFilterApply">Apply</button></div>' +
    "</div></div>";
  const poColsGearPopover =
    '<div class="ios-popover" style="display:inline-flex;"><button type="button" class="pd-gear-btn" id="poColsBtn" aria-haspopup="true" aria-expanded="false" title="Columns" aria-label="Columns">' +
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></button>' +
    '<div class="ios-cols-panel" id="poColsPanel" hidden style="right:0;left:auto;">' +
    IOS_PO_COL_DEFS.map((c) => '<label><input type="checkbox" data-po-col="' + c.id + '"' + (__jbPoCols[c.id] !== false ? " checked" : "") + (c.always ? " disabled" : "") + "><span>" + esc(c.label) + "</span></label>").join("") +
    "</div></div>";
  const vis = iosPoVisibleCols();
  function poCell(q, id) {
    if (id === "number") return '<td><strong style="color:#0b72b9;">' + esc(q.number) + "</strong></td>";
    if (id === "contact") return "<td>" + esc(q.contact || "--") + "</td>";
    if (id === "date") return "<td>" + esc(q.date || "--") + "</td>";
    if (id === "delivery") return "<td>" + esc(q.delivery_date || "--") + "</td>";
    if (id === "reference") return "<td>" + esc(iosPoReference(q) || "--") + "</td>";
    if (id === "status") return '<td><span class="ios-badge' + (q.status === "draft" ? " draft" : "") + '">' + esc(({ draft: "Draft", awaiting_approval: "Awaiting approval", approved: "Approved", billed: "Billed", void: "Void" }[q.status] || q.status)) + "</span></td>";
    if (id === "sent") return "<td>" + esc(iosPoSentLabel(q)) + "</td>";
    if (id === "currency") return "<td>" + esc(q.currency || currency) + "</td>";
    if (id === "files") return "<td>--</td>";
    if (id === "total") return '<td class="num">' + moneyText(q.currency || currency, q.total) + "</td>";
    return "<td>--</td>";
  }
  let body;
  if (query && !rows.length && statusTotal) {
    body = '<div class="hs-table-wrap">' + iosEmpty("No purchase orders match your search", "Try a different contact, number or reference.") + "</div>";
  } else if (!rows.length) {
    body = '<div class="hs-table-wrap">' + iosEmpty("There are no items to display", "Create a purchase order before the bill arrives.", '<button type="button" class="btn primary" data-jump="new_purchase_order">+ Purchase order</button>') + "</div>";
  } else {
    body = '<div class="hs-table-wrap"><table><thead><tr><th class="hs-chk-col"><input type="checkbox" class="hs-chk" id="poSelectAll" aria-label="Select all purchase orders"></th>' + iosPoSortHead() + '<th class="crm-act-col">' + poColsGearPopover + '</th></tr></thead><tbody>' +
      rows.map((q) => {
        return '<tr><td class="hs-chk-col"><input type="checkbox" class="hs-chk" data-po-chk="' + esc(q.number) + '"></td>' +
          vis.map((c) => poCell(q, c.id)).join("") +
          '<td class="crm-act-col"><button type="button" class="crm-row-dots-btn" data-po-row-menu="' + esc(q.number) + '" aria-haspopup="menu" aria-expanded="false" aria-label="Actions for ' + esc(q.number) + '">⋯</button></td></tr>';
      }).join("") + "</tbody></table></div>";
  }
  const poMoreHtml =
    '<div class="ios-popover ios-inv-new">' +
      '<button type="button" class="pd-outline-icon-btn" id="poMoreBtn" aria-label="More purchase order actions" aria-haspopup="menu" aria-expanded="false" aria-controls="poMoreMenu">⋯</button>' +
      '<div class="ios-popover-menu" id="poMoreMenu" role="menu" aria-labelledby="poMoreBtn" hidden>' +
        '<button type="button" role="menuitem" data-ios-export="purchase_orders">Export</button>' +
      '</div>' +
    '</div>';
  const poCondBar =
    poDatePopover +
    (status !== "all" ? '<span class="crm-pill blue">Status: ' + esc(statusOptions.find((o) => o.id === status)?.label || status) + '</span>' : "") +
    (showVoided ? '<span class="crm-pill gray">Voided</span>' : "");
  document.getElementById("main").innerHTML = iosPurchasesShell(
    window.jbPdShell.render({
      parent: "Purchases",
      parentJump: "bills",
      title: "Purchase orders",
      searchId: "poSearch",
      searchPlaceholder: "Search Purchase orders",
      searchValue: __jbPoSearch || "",
      splitBtn: {
        label: "+ Purchase order",
        attrs: 'data-jump="new_purchase_order"',
        menuItems: [
          { label: "New purchase order", attrs: 'data-jump="new_purchase_order"' },
          { label: "New bill", attrs: 'data-jump="new_bill"' },
          { label: "New repeating bill", attrs: 'data-jump="new_repeating_bill"' },
          { label: "New credit note", attrs: 'data-jump="new_purchase_credit_note"' },
        ],
      },
      countText: rows.length + (rows.length === 1 ? " purchase order" : " purchase orders"),
      refreshId: "poRefreshBtn",
      filterHtml: poFilterPopover,
      moreHtml: poMoreHtml,
      condBarHtml: poCondBar,
      bodyHtml: body,
    })
  );
  window.jbPdShell.wire(() => render());
  const poRowMap = new Map(rows.map((q) => [String(q.number), q]));
  let activePoRowMenu = null;
  let activePoRowBtn = null;
  const closePoRowMenu = () => {
    if (activePoRowMenu) { activePoRowMenu.remove(); activePoRowMenu = null; }
    if (activePoRowBtn) { activePoRowBtn.setAttribute("aria-expanded", "false"); activePoRowBtn = null; }
  };
  document.querySelectorAll("#main [data-po-row-menu]").forEach((btn) => {
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const no = btn.getAttribute("data-po-row-menu");
      const q = poRowMap.get(String(no));
      if (!q) return;
      const wasSame = activePoRowBtn === btn;
      closePoRowMenu();
      if (wasSame) return;
      activePoRowBtn = btn;
      btn.setAttribute("aria-expanded", "true");
      let items = "";
      if (q.status === "draft" || q.status === "awaiting_approval") {
        items += '<button type="button" role="menuitem" data-po-status="' + esc(q.number) + '" data-status="approved">Approve</button>';
      }
      if (q.status === "draft") {
        items += '<button type="button" role="menuitem" data-po-status="' + esc(q.number) + '" data-status="awaiting_approval">Submit</button>';
      }
      if (q.status === "approved") {
        items += '<button type="button" role="menuitem" data-po-status="' + esc(q.number) + '" data-status="billed">Mark billed</button>';
      }
      if (!items) items = '<button type="button" role="menuitem" disabled style="opacity:.5;">No actions available</button>';
      const menu = document.createElement("div");
      menu.className = "crm-row-action-menu";
      menu.setAttribute("role", "menu");
      menu.innerHTML = items;
      (document.querySelector(".content") || document.body).appendChild(menu);
      activePoRowMenu = menu;
      const rect = btn.getBoundingClientRect();
      const mw = menu.offsetWidth || 150;
      const mh = menu.offsetHeight || 90;
      menu.style.left = Math.min(Math.max(8, rect.right - mw), window.innerWidth - mw - 8) + "px";
      menu.style.top = ((window.innerHeight - rect.bottom) < mh + 12 ? Math.max(8, rect.top - mh - 4) : rect.bottom + 4) + "px";
      menu.addEventListener("click", () => setTimeout(closePoRowMenu, 0));
      setTimeout(() => {
        const onOut = (e) => {
          if (!activePoRowMenu) { document.removeEventListener("mousedown", onOut); return; }
          if (e.target.closest(".crm-row-action-menu") || e.target.closest("[data-po-row-menu]")) return;
          closePoRowMenu();
          document.removeEventListener("mousedown", onOut);
        };
        document.addEventListener("mousedown", onOut);
      }, 0);
    });
  });
  document.getElementById("poSelectAll")?.addEventListener("change", (ev) => {
    document.querySelectorAll("#main [data-po-chk]").forEach((cb) => { cb.checked = ev.target.checked; });
  });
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
  const poDateBtn = document.getElementById("poDateBtn");
  const poDatePanel = document.getElementById("poDatePanel");
  const poFilterBtn = document.getElementById("poFilterBtn");
  const poFilterPanel = document.getElementById("poFilterPanel");
  const poColsBtn = document.getElementById("poColsBtn");
  const poColsPanel = document.getElementById("poColsPanel");
  const closeAllPoPopovers = (except) => {
    if (except !== poDatePanel && poDatePanel) { poDatePanel.hidden = true; poDateBtn?.setAttribute("aria-expanded", "false"); }
    if (except !== poFilterPanel && poFilterPanel) { poFilterPanel.hidden = true; poFilterBtn?.setAttribute("aria-expanded", "false"); }
    if (except !== poColsPanel && poColsPanel) { poColsPanel.hidden = true; poColsBtn?.setAttribute("aria-expanded", "false"); }
  };
  poDateBtn?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const open = poDatePanel.hidden;
    closeAllPoPopovers(poDatePanel);
    poDatePanel.hidden = !open;
    poDateBtn.setAttribute("aria-expanded", String(open));
  });
  poDatePanel?.addEventListener("click", (ev) => ev.stopPropagation());
  const applyPoDates = () => {
    __jbPoDateFrom = document.getElementById("poDateFrom")?.value || "";
    __jbPoDateTo = document.getElementById("poDateTo")?.value || "";
    __jbPoDateType = document.getElementById("poDateType")?.value || "any";
    render();
  };
  document.getElementById("poDateApply")?.addEventListener("click", applyPoDates);
  document.getElementById("poDateClear")?.addEventListener("click", () => {
    __jbPoDateFrom = "";
    __jbPoDateTo = "";
    __jbPoDateType = "any";
    render();
  });
  poFilterBtn?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const open = poFilterPanel.hidden;
    closeAllPoPopovers(poFilterPanel);
    poFilterPanel.hidden = !open;
    poFilterBtn.setAttribute("aria-expanded", String(open));
  });
  poFilterPanel?.addEventListener("click", (ev) => ev.stopPropagation());
  document.getElementById("poFilterApply")?.addEventListener("click", () => {
    __jbPoFilter.showVoided = !!document.getElementById("poFiltVoided")?.checked;
    render();
  });
  poColsBtn?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const open = poColsPanel.hidden;
    closeAllPoPopovers(poColsPanel);
    poColsPanel.hidden = !open;
    poColsBtn.setAttribute("aria-expanded", String(open));
  });
  poColsPanel?.addEventListener("click", (ev) => ev.stopPropagation());
  if (window.__jbPoPopoverDocClick) {
    document.removeEventListener("click", window.__jbPoPopoverDocClick);
  }
  window.__jbPoPopoverDocClick = () => closeAllPoPopovers(null);
  document.addEventListener("click", window.__jbPoPopoverDocClick);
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
    iosCrumb([{ label: "Purchases", jump: "bills" }, { label: "Purchase orders", jump: "purchase_orders" }, { label: "New purchase order" }]) +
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
  const bodyHtml =
    '<div class="ios-setup" style="margin-top:8px;">' +
    "<h2>Stop chasing receipts and start reclaiming your time</h2>" +
    "<p>Expenses in JournalBot is a setup guide for now. Receipt capture and claim approval are not live yet.</p>" +
    "<ul>" +
    "<li>Ditch the paperwork and manage expenses from anywhere</li>" +
    "<li>Stay on top of spending with clearer cash-flow insights</li>" +
    "<li>Spend less time on admin, more time on your business</li>" +
    "</ul>" +
    '<p class="ios-note">When expense claims are available, they will appear here instead of this setup page. Use Expense settings for accounts and labels in the meantime.</p>' +
    '<div class="ios-actions"><button type="button" class="btn primary" data-ios-noop="setup-expenses">Set up Expenses</button><button type="button" class="btn" data-jump="expense_settings">Expense settings</button></div>' +
    "</div>";
  document.getElementById("main").innerHTML = iosPurchasesShell(
    window.jbPdShell.render({
      parent: "Purchases",
      parentJump: "bills",
      title: "Expenses",
      splitBtn: { label: "+ Expense", attrs: 'data-ios-noop="setup-expenses"' },
      navButtons: [{ label: "Expense settings", jump: "expense_settings" }],
      bodyHtml,
    })
  );
  window.jbPdShell.wire(() => render());
}

async function renderPurchasesSettings(client) {
  const bodyHtml =
    '<div class="ios-settings-list">' +
    '<button type="button" data-jump="network_connections"><strong>Network connections</strong><span>Connect with customers and suppliers who exchange invoices and bills directly</span></button>' +
    '<button type="button" data-jump="expense_settings"><strong>Expense settings</strong><span>Manage users, accounts for expense and mileage claims, and labels</span></button>' +
    '<button type="button" data-jump="import_bills"><strong>Import bills</strong><span>Bring bills in from a CSV file</span></button>' +
    '<button type="button" data-jump="financial_settings"><strong>Financial settings</strong><span>Year end, lock date and base currency</span></button>' +
    "</div>";
  document.getElementById("main").innerHTML = iosPurchasesShell(
    window.jbPdShell.render({
      parent: "Purchases",
      parentJump: "bills",
      title: "Purchases settings",
      bodyHtml,
    })
  );
}

async function renderImportBills(client) {
  const actions = '<button type="button" class="btn" data-jump="bills">Back to bills</button>';
  const main = document.getElementById("main");
  main.innerHTML = iosPurchasesShell(
    iosCrumb([{ label: "Purchases", jump: "bills" }, { label: "Bills", jump: "bills" }, { label: "Import" }]) +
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
  const actions = '<button type="button" class="btn primary" data-jump="new_repeating_bill">+ Repeating bill</button>';
  const body = rows.length
    ? '<div class="hs-table-wrap"><table><thead><tr><th class="hs-chk-col"><input type="checkbox" class="hs-chk" id="repBillSelAll" aria-label="Select all"></th><th>Name</th><th>Every</th><th>Next</th></tr></thead><tbody>' +
      rows.map((r) => '<tr data-rb-search="' + esc([r.name, r.every_n, r.unit, r.next_date].join(" ").toLowerCase()) + '"><td class="hs-chk-col"><input type="checkbox" class="hs-chk" data-rb-chk="' + esc(r.id) + '"></td><td><strong style="color:#0b72b9;">' + esc(r.name) + "</strong></td><td>" + esc(r.every_n + " " + r.unit) + "</td><td>" + esc(r.next_date || "--") + "</td></tr>").join("") +
      "</tbody></table></div>"
    : '<div class="hs-table-wrap">' + iosEmpty("No repeating bills", "Schedule bills that arrive on a cycle.", actions) + "</div>";
  document.getElementById("main").innerHTML = iosPurchasesShell(
    window.jbPdShell.render({
      parent: "Purchases",
      parentJump: "bills",
      title: "Repeating bills",
      searchId: "repBillSearch",
      searchPlaceholder: "Search Repeating bills",
      splitBtn: {
        label: "+ Repeating bill",
        attrs: 'data-jump="new_repeating_bill"',
        menuItems: [
          { label: "New repeating bill", attrs: 'data-jump="new_repeating_bill"' },
          { label: "New bill", attrs: 'data-jump="new_bill"' },
          { label: "New credit note", attrs: 'data-jump="new_purchase_credit_note"' },
          { label: "New purchase order", attrs: 'data-jump="new_purchase_order"' },
        ],
      },
      navButtons: [
        { label: "Bills", jump: "bills" },
        { label: "Repeating bills", jump: "repeating_bills", active: true },
        { label: "Credit notes", jump: "credit_notes_purchase" },
      ],
      countText: rows.length + (rows.length === 1 ? " repeating bill" : " repeating bills"),
      refreshId: "repBillRefreshBtn",
      bodyHtml: body,
    })
  );
  window.jbPdShell.wire(() => render());
  document.getElementById("repBillSelAll")?.addEventListener("change", (ev) => {
    document.querySelectorAll("#main [data-rb-chk]").forEach((cb) => { cb.checked = ev.target.checked; });
  });
  document.getElementById("repBillSearch")?.addEventListener("input", (ev) => {
    const q = ev.target.value.trim().toLowerCase();
    document.querySelectorAll("[data-rb-search]").forEach((row) => { row.hidden = q && !row.getAttribute("data-rb-search").includes(q); });
  });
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
  const tabIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/></svg>';
  const seg = '<nav class="hs-tabs-bar" aria-label="Supplier views">' + tabs.map(([id, label]) =>
    '<button type="button" data-supplier-tab="' + id + '" class="hs-tab' + (tab === id ? " active" : "") + '">' + tabIcon + '<span>' + label + "</span></button>"
  ).join("") + "</nav>";
  let body;
  if (tab === "groups") {
    body = rows.length
      ? '<div class="hs-table-wrap"><table><thead><tr><th class="hs-chk-col"><input type="checkbox" class="hs-chk" id="supSelectAll"></th><th>Group</th><th>Members</th></tr></thead><tbody>' +
        rows.map((g) => '<tr data-sup-search="' + esc([g.name, ...(g.members || []).map((m) => m.name)].join(" ").toLowerCase()) + '"><td class="hs-chk-col"><input type="checkbox" class="hs-chk" data-sup-chk="' + esc(g.id) + '"></td><td><strong style="color:#0b72b9;">' + esc(g.name) + "</strong></td><td>" + esc((g.members || []).map((m) => m.name).join(", ") || "--") + "</td></tr>").join("") +
        "</tbody></table></div>"
      : '<div class="hs-table-wrap">' + iosEmpty(emptyMsg[0], emptyMsg[1]) + "</div>";
  } else {
    body = rows.length
      ? '<div class="hs-table-wrap"><table><thead><tr><th class="hs-chk-col"><input type="checkbox" class="hs-chk" id="supSelectAll"></th><th>Name</th><th>Type</th><th class="num">You owe</th><th class="num">They owe</th><th></th></tr></thead><tbody>' +
        rows.map((r) => {
          const n = String(r.name || "").toLowerCase();
          const y = youOwe.get(n) || 0;
          const t = theyOwe.get(n) || 0;
          const act = tab === "archived"
            ? '<button type="button" class="btn small" data-archive-contact="' + r.id + '" data-archived="0">Restore</button>'
            : '<button type="button" class="btn small" data-archive-contact="' + r.id + '" data-archived="1">Archive</button>';
          return '<tr data-sup-search="' + esc([r.name, r.type].join(" ").toLowerCase()) + '"><td class="hs-chk-col"><input type="checkbox" class="hs-chk" data-sup-chk="' + esc(r.id) + '"></td><td><strong style="color:#0b72b9;">' + esc(r.name) + "</strong></td><td>" + esc(r.type || "--") + '</td><td class="num">' +
            (y ? moneyText(currency, y) : "--") + '</td><td class="num">' + (t ? moneyText(currency, t) : "--") + '</td><td class="hs-acts-col">' + act + "</td></tr>";
        }).join("") + "</tbody></table></div>"
      : '<div class="hs-table-wrap">' + iosEmpty(emptyMsg[0], emptyMsg[1], tab === "archived" || tab === "groups" || tab === "smart" ? "" : '<button type="button" class="btn primary" data-crud="add-contact" data-type="supplier">+ New</button>') + "</div>";
  }
  const supTabBtns = tabs.map(([id, label]) =>
    '<button type="button" data-supplier-tab="' + id + '" class="pd-outline-btn' + (tab === id ? " active" : "") + '">' + label + "</button>"
  ).join("");
  document.getElementById("main").innerHTML = iosPurchasesShell(
    window.jbPdShell.render({
      parent: "Purchases",
      parentJump: "bills",
      title: "Suppliers",
      searchId: "supSearch",
      searchPlaceholder: "Search Suppliers",
      splitBtn: (tab === "archived" || tab === "groups" || tab === "smart") ? null : { label: "+ Supplier", attrs: 'data-crud="add-contact" data-type="supplier"' },
      countText: rows.length + (rows.length === 1 ? " item" : " items"),
      refreshId: "supRefreshBtn",
      condBarHtml: supTabBtns,
      bodyHtml: body,
    })
  );
  window.jbPdShell.wire(() => render());
  document.getElementById("supSelectAll")?.addEventListener("change", (ev) => {
    document.querySelectorAll("#main [data-sup-chk]").forEach((cb) => { cb.checked = ev.target.checked; });
  });
  document.getElementById("supSearch")?.addEventListener("input", (ev) => {
    const q = ev.target.value.trim().toLowerCase();
    document.querySelectorAll("[data-sup-search]").forEach((row) => { row.hidden = q && !row.getAttribute("data-sup-search").includes(q); });
  });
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
    "bills","new_bill","new_repeating_bill","new_purchase_credit_note","new_purchase_order",
    "purchase_orders","expenses","suppliers","purchases_settings","import_bills","expense_settings","network_connections",
    "repeating_bills","credit_notes_purchase"
  ]);
  const filters = document.querySelector(".page-filters");
  if (filters && purchaseTabs.has(tab)) filters.style.display = "none";
  if (tab === "purchases_overview") { tab = "bills"; return renderBillsPurchases(client); }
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
  if (invFilt && activeSection === "purchases") {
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
        iosCrumb([{ label: "Purchases", jump: "bills" }, { label: "Bills", jump: "bills" }, { label: "Review duplicates" }]) +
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

