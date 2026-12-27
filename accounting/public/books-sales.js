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
    iosCrumb([{ label: "Sales", jump: "invoices" }, { label: "Invoices", jump: "invoices" }, { label: "New invoice" }]) +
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
    iosCrumb([{ label: "Sales", jump: "invoices" }, { label: "Invoices", jump: "invoices" }, { label: "New credit note" }]) +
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
  const actions = '<button type="button" class="btn" data-jump="quotes">Cancel</button><button type="button" class="btn" data-ios-save="1">Save</button><button type="button" class="btn primary" data-ios-send="1">Send</button>';
  const main = document.getElementById("main");
  main.innerHTML = '<div class="ios-sales"><div class="hs-page">' +
    '<div class="hs-head"><div style="display:flex;align-items:center;gap:10px;"><h1>New quote</h1><span class="ios-badge draft">Draft</span></div><div class="hs-head-actions">' + actions + '</div></div>' +
    iosDocFormShell({ currency, numberLabel: "Quote number", kind: "quote", titleSummary: true, terms: "", note: "Save keeps a draft quote. Send marks it as sent in the books (email delivery is not connected)." }) +
    '</div></div>';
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
    iosCrumb([{ label: "Sales", jump: "invoices" }, { label: "Invoices", jump: "invoices" }, { label: "New repeating invoice" }]) +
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

let __jbQuoteSearch = "";

async function renderQuotes(client) {
  const rows = await api("list_quotes", { client }).catch(() => []);
  const currency = iosSalesCurrency(client);
  const status = __jbQuoteStatus || "all";
  const query = String(__jbQuoteSearch || "").trim();
  const counts = {
    all: rows.length,
    draft: rows.filter((q) => q.status === "draft").length,
    sent: rows.filter((q) => q.status === "sent").length,
    accepted: rows.filter((q) => q.status === "accepted").length,
    declined: rows.filter((q) => q.status === "declined").length,
    invoiced: rows.filter((q) => q.status === "invoiced").length,
  };
  let list = status === "all" ? rows : rows.filter((q) => q.status === status);
  if (query) {
    list = list.filter((q) => iosInvMatchesSearch([q.number, q.contact, q.date, q.expiry_date, q.status, q.memo, q.total], query));
  }
  const statusOpts = [
    { id: "all", label: "All (" + counts.all + ")", tabLabel: "All quotes" },
    { id: "draft", label: "Draft (" + counts.draft + ")", tabLabel: "Draft" },
    { id: "sent", label: "Sent (" + counts.sent + ")", tabLabel: "Sent" },
    { id: "accepted", label: "Accepted (" + counts.accepted + ")", tabLabel: "Accepted" },
    { id: "declined", label: "Declined (" + counts.declined + ")", tabLabel: "Declined" },
    { id: "invoiced", label: "Invoiced (" + counts.invoiced + ")", tabLabel: "Invoiced" },
  ];
  const tabsHtml =
    '<nav class="hs-seg-tabs" aria-label="Quote views">' +
      statusOpts.map((o) =>
        '<button type="button" class="hs-seg-tab' + (o.id === status ? ' active' : '') + '" data-quote-tab="' + esc(o.id) + '"' + (o.id === status ? ' aria-current="page"' : '') + '>' + esc(o.tabLabel) + '</button>'
      ).join('') +
    '</nav>';
  const hasActiveFilter = status !== "all" || Boolean(query);
  let body;
  if (!list.length) {
    body = '<div class="hs-table-wrap">' + iosEmpty(
      hasActiveFilter ? "No quotes match your filter" : "Start creating quotes",
      hasActiveFilter ? "Try switching status or clearing your search query." : "Select + New to outline estimated costs for your customers.",
      hasActiveFilter ? '<button type="button" class="btn" id="quoteClearEmpty">Clear</button>' : '<button type="button" class="btn primary" data-jump="new_quote">+ New</button>'
    ) + "</div>";
  } else {
    body = '<div class="hs-table-wrap"><table><thead><tr><th class="hs-chk-col"><input type="checkbox" class="hs-chk" id="quoteSelectAll" aria-label="Select all quotes"></th><th>Number</th><th>Contact</th><th>Date</th><th>Expiry date</th><th>Status</th><th class="num">Total</th><th></th></tr></thead><tbody>' +
      list.map(q => '<tr><td class="hs-chk-col"><input type="checkbox" class="hs-chk" data-q-chk="' + esc(q.number) + '" aria-label="Select ' + esc(q.number) + '"></td><td><button type="button" class="invoice-preview-link" data-quote-preview="' + esc(q.number) + '">' + esc(q.number) + '</button></td><td>' + esc(q.contact || '--') + '</td><td>' + esc(q.date || '--') + '</td><td>' + esc(q.expiry_date || '--') + '</td><td><span class="ios-badge' + (q.status === 'draft' ? ' draft' : '') + '">' + esc(q.status) + '</span></td><td class="num">' + moneyText(q.currency || currency,q.total) + '</td><td class="hs-acts-col"><button type="button" class="invoice-action-icon invoice-menu-toggle" data-quote-menu="' + esc(q.number) + '" data-status="' + esc(q.status) + '" aria-label="Actions for ' + esc(q.number) + '" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg></button></td></tr>').join('') + '</tbody></table></div>';
  }
  const qMoreHtml =
    '<div class="ios-popover ios-inv-new">' +
      '<button type="button" class="pd-outline-icon-btn" data-invoice-more aria-haspopup="menu" aria-expanded="false" aria-label="More quote actions">⋯</button>' +
      '<div class="ios-popover-menu" data-invoice-more-menu hidden>' +
        '<button type="button" data-quote-import>Import</button>' +
        '<button type="button" data-quote-export>Export</button>' +
      '</div>' +
    '</div>';
  const qFilterHtml =
    '<label class="hs-status-wrap"><select id="quoteStatusFilter" aria-label="Filter quotes by status" style="height:34px;border-radius:6px;">' +
      statusOpts.map((o) => '<option value="' + esc(o.id) + '"' + (o.id === status ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') +
    '</select></label>' +
    (hasActiveFilter ? '<button type="button" class="pd-outline-btn" id="quoteClearFilters">Clear</button>' : '');
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    window.jbPdShell.render({
      parent: "Sales",
      parentJump: "invoices",
      title: "Quotes",
      searchId: "quoteSearch",
      searchPlaceholder: "Search Quotes",
      searchValue: __jbQuoteSearch || "",
      splitBtn: {
        label: "+ Quote",
        attrs: 'data-jump="new_quote"',
        menuItems: [
          { label: "New quote", attrs: 'data-jump="new_quote"' },
          { label: "New invoice", attrs: 'data-jump="new_invoice"' },
          { label: "New credit note", attrs: 'data-jump="new_credit_note"' },
        ],
      },
      countText: list.length + (list.length === 1 ? " quote" : " quotes"),
      refreshId: "quoteRefreshBtn",
      filterHtml: qFilterHtml,
      moreHtml: qMoreHtml,
      bodyHtml: body,
    }) + '</div>';
  window.jbPdShell.wire(() => render());
  wireInvoiceListingToolbar();
  document.querySelectorAll("#main [data-quote-tab]").forEach((btn) => {
    btn.addEventListener("click", () => { __jbQuoteStatus = btn.getAttribute("data-quote-tab") || "all"; render(); });
  });
  document.getElementById("quoteStatusFilter")?.addEventListener("change", (ev) => { __jbQuoteStatus = ev.target.value || "all"; render(); });
  const clearQuotes = () => { __jbQuoteStatus = "all"; __jbQuoteSearch = ""; render(); };
  document.getElementById("quoteClearFilters")?.addEventListener("click", clearQuotes);
  document.getElementById("quoteClearEmpty")?.addEventListener("click", clearQuotes);
  document.getElementById("quoteSelectAll")?.addEventListener("change", (ev) => {
    document.querySelectorAll("#main [data-q-chk]").forEach((cb) => { cb.checked = ev.target.checked; });
  });
  const search = document.getElementById("quoteSearch");
  search?.addEventListener("input", () => {
    __jbQuoteSearch = search.value;
    clearTimeout(search._timer);
    search._timer = setTimeout(async () => {
      const pos = search.selectionStart;
      await render();
      const again = document.getElementById("quoteSearch");
      if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch {} }
    }, 180);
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
    body = '<div class="hs-table-wrap">' + iosEmpty("Save time creating invoices", "Add products and services you buy and sell to your invoices, quotes and other documents.", '<button type="button" class="btn primary" data-crud="new-product">+ New</button>') + "</div>";
  } else {
    body = '<div class="hs-table-wrap"><table><thead><tr><th class="hs-chk-col"><input type="checkbox" class="hs-chk" id="prodSelectAll" aria-label="Select all items"></th><th>Code</th><th>Name</th><th>Type</th><th class="num">Sales price</th><th class="num">Purchase price</th></tr></thead><tbody>' +
      rows.map((p) => '<tr data-p-search="' + esc([p.code, p.name, p.kind].join(" ").toLowerCase()) + '" data-p-kind="' + esc(String(p.kind || "").toLowerCase()) + '"><td class="hs-chk-col"><input type="checkbox" class="hs-chk" data-p-chk="' + esc(p.code) + '"></td><td><strong style="color:#0b72b9;">' + esc(p.code) + '</strong></td><td>' + esc(p.name || '--') + '</td><td>' + esc(p.kind || '--') + '</td><td class="num">' + fmt(p.sales_price) + '</td><td class="num">' + fmt(p.purchase_price) + '</td></tr>').join("") +
      "</tbody></table></div>";
  }
  const prodMoreHtml =
    '<div class="ios-popover ios-inv-new">' +
      '<button type="button" class="pd-outline-icon-btn" data-invoice-more aria-haspopup="menu" aria-expanded="false" aria-label="More product actions">⋯</button>' +
      '<div class="ios-popover-menu" data-invoice-more-menu hidden>' +
        '<button type="button" data-ios-noop="import-products">Import</button>' +
        '<button type="button" data-ios-noop="export-products">Export</button>' +
      '</div>' +
    '</div>';
  const prodFilterHtml =
    '<label class="hs-status-wrap"><select id="prodTypeFilter" aria-label="Filter products by type" style="height:34px;border-radius:6px;">' +
      '<option value="all">All (' + rows.length + ')</option>' +
      '<option value="service">Service</option>' +
      '<option value="product">Product</option>' +
    '</select></label>';
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    window.jbPdShell.render({
      parent: "Sales",
      parentJump: "invoices",
      title: "Products and services",
      searchId: "productSearch",
      searchPlaceholder: "Search Products and services",
      splitBtn: { label: "+ Product", attrs: 'data-crud="new-product"' },
      countText: rows.length + (rows.length === 1 ? " item" : " items"),
      refreshId: "prodRefreshBtn",
      filterHtml: prodFilterHtml,
      moreHtml: prodMoreHtml,
      bodyHtml: body,
    }) + "</div>";
  window.jbPdShell.wire(() => render());
  wireInvoiceListingToolbar();
  const applyProdFilter = () => {
    const q = (document.getElementById("productSearch")?.value || "").trim().toLowerCase();
    const k = (document.getElementById("prodTypeFilter")?.value || "all").toLowerCase();
    document.querySelectorAll("[data-p-search]").forEach((row) => {
      const okQ = !q || row.getAttribute("data-p-search").includes(q);
      const okK = k === "all" || row.getAttribute("data-p-kind") === k;
      row.hidden = !(okQ && okK);
    });
  };
  document.getElementById("productSearch")?.addEventListener("input", applyProdFilter);
  document.getElementById("prodTypeFilter")?.addEventListener("change", applyProdFilter);
  document.getElementById("prodSelectAll")?.addEventListener("change", (ev) => {
    document.querySelectorAll("#main [data-p-chk]").forEach((cb) => { cb.checked = ev.target.checked; });
  });
}

const __jbCreditSelected = new Set();

async function renderCreditNotes(client, kind) {
  const rows = await api("list_credit_notes", { client, kind }).catch(() => []);
  const currency = iosSalesCurrency(client);
  const title = kind === "sales" ? "Invoices" : "Bills";
  if (kind !== "sales") {
    const actions = '<button type="button" class="btn primary" data-crud="new-credit-note" data-kind="purchase">+ Credit note</button>';
    let body;
    if (!rows.length) {
      body = '<div class="hs-table-wrap">' + iosEmpty("No credit notes yet", "Create a credit note when you need to adjust a supplier bill.", actions) + "</div>";
    } else {
      body = '<div class="hs-table-wrap"><table><thead><tr><th class="hs-chk-col"><input type="checkbox" class="hs-chk" id="pcnSelectAll" aria-label="Select all"></th><th>Number</th><th>Contact</th><th>Date</th><th>Status</th><th class="num">Total</th><th class="num">Available</th><th class="crm-act-col"></th></tr></thead><tbody>' +
        rows.map((q) => '<tr data-pcn-search="' + esc([q.number, q.contact, q.status, q.date].join(" ").toLowerCase()) + '" data-pcn-status="' + esc(q.status) + '"><td class="hs-chk-col"><input type="checkbox" class="hs-chk" data-pcn-chk="' + esc(q.number) + '"></td><td><strong style="color:#0b72b9;">' + esc(q.number) + "</strong></td><td>" + esc(q.contact || "--") + "</td><td>" + esc(q.date || "--") + '</td><td><span class="ios-badge' + (q.status === "draft" ? " draft" : "") + '">' + esc(q.status) + '</span></td><td class="num">' + moneyText(q.currency || currency, q.total) + '</td><td class="num">' + (q.status === 'issued' ? moneyText(q.currency || currency, q.available) : '--') + '</td><td class="hs-acts-col">' +
          (q.status === "draft" ? '<button type="button" class="btn small primary" data-issue-cn="' + esc(q.number) + '" data-kind="' + kind + '">Issue</button> ' : "") +
          (q.status === 'issued' ? '<button type="button" class="btn small" data-allocate-cn="' + esc(q.number) + '" data-kind="' + kind + '">Allocations</button> ' : '') +
          (q.status !== "void" ? '<button type="button" class="btn small" data-void-cn="' + esc(q.number) + '" data-kind="' + kind + '" data-status="' + esc(q.status) + '">Void</button>' : '<span class="muted" style="font-size:12px;">Voided ' + esc(q.void_date || '') + '</span>') +
          "</td></tr>").join("") + "</tbody></table></div>";
    }
    const pcnFilterHtml =
      '<label class="hs-status-wrap"><select id="pcnStatusFilter" aria-label="Filter by status" style="height:34px;border-radius:6px;">' +
        '<option value="all">All (' + rows.length + ')</option>' +
        '<option value="draft">Draft (' + rows.filter((r) => r.status === "draft").length + ')</option>' +
        '<option value="issued">Issued (' + rows.filter((r) => r.status === "issued").length + ')</option>' +
        '<option value="void">Void (' + rows.filter((r) => r.status === "void").length + ')</option>' +
      '</select></label>';
    document.getElementById("main").innerHTML = '<div class="ios-sales">' +
      window.jbPdShell.render({
        parent: "Purchases",
        parentJump: "bills",
        title: "Credit notes",
        searchId: "pcnSearch",
        searchPlaceholder: "Search Credit notes",
        splitBtn: {
          label: "+ Credit note",
          attrs: 'data-crud="new-credit-note" data-kind="purchase"',
          menuItems: [
            { label: "New credit note", attrs: 'data-crud="new-credit-note" data-kind="purchase"' },
            { label: "New bill", attrs: 'data-jump="new_bill"' },
            { label: "New repeating bill", attrs: 'data-jump="new_repeating_bill"' },
            { label: "New purchase order", attrs: 'data-jump="new_purchase_order"' },
          ],
        },
        navButtons: [
          { label: "Bills", jump: "bills" },
          { label: "Repeating bills", jump: "repeating_bills" },
          { label: "Credit notes", jump: "credit_notes_purchase", active: true },
        ],
        countText: rows.length + (rows.length === 1 ? " credit note" : " credit notes"),
        refreshId: "pcnRefreshBtn",
        filterHtml: pcnFilterHtml,
        bodyHtml: body,
      }) + "</div>";
    window.jbPdShell.wire(() => render());
    const applyPcn = () => {
      const q = (document.getElementById("pcnSearch")?.value || "").trim().toLowerCase();
      const s = document.getElementById("pcnStatusFilter")?.value || "all";
      document.querySelectorAll("[data-pcn-search]").forEach((row) => {
        row.hidden = !((!q || row.getAttribute("data-pcn-search").includes(q)) && (s === "all" || row.getAttribute("data-pcn-status") === s));
      });
    };
    document.getElementById("pcnSearch")?.addEventListener("input", applyPcn);
    document.getElementById("pcnStatusFilter")?.addEventListener("change", applyPcn);
    document.getElementById("pcnSelectAll")?.addEventListener("change", (ev) => {
      document.querySelectorAll("#main [data-pcn-chk]").forEach((cb) => { cb.checked = ev.target.checked; });
    });
    return;
  }

  const status = __jbCreditStatus || "all";
  const query = String(__jbCreditSearch || "").trim();
  const filtered = rows.filter((q) =>
    (status === "all" || q.status === status) &&
    (!query || iosInvMatchesSearch([q.number, q.contact, q.status, q.date, q.memo], query))
  );
  const hasActiveFilter = status !== "all" || Boolean(query);
  const allChecked = filtered.length > 0 && filtered.every((q) => __jbCreditSelected.has(q.number));
  const statusOpts = [
    { id: "all", label: "All (" + rows.length + ")" },
    { id: "draft", label: "Draft (" + rows.filter((r) => r.status === "draft").length + ")" },
    { id: "issued", label: "Issued (" + rows.filter((r) => r.status === "issued").length + ")" },
    { id: "void", label: "Void (" + rows.filter((r) => r.status === "void").length + ")" },
  ];
  const cnMoreHtml =
    '<div class="ios-popover ios-inv-new">' +
      '<button type="button" class="pd-outline-icon-btn" data-invoice-more aria-haspopup="menu" aria-expanded="false" aria-label="More actions">⋯</button>' +
      '<div class="ios-popover-menu" data-invoice-more-menu hidden>' +
        '<button type="button" data-ios-noop="import-credit-notes">Import</button>' +
        '<button type="button" data-ios-export="credit_notes">Export</button>' +
      '</div>' +
    '</div>';
  const cnFilterHtml =
    '<label class="hs-status-wrap"><select id="creditStatusFilter" aria-label="Filter credit notes by status" style="height:34px;border-radius:6px;">' +
      statusOpts.map((o) => '<option value="' + esc(o.id) + '"' + (o.id === status ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') +
    '</select></label>' +
    (hasActiveFilter ? '<button type="button" class="pd-outline-btn" id="creditClearFilters">Clear</button>' : '');
  let body;
  if (!filtered.length) {
    body = '<div class="hs-table-wrap">' + iosEmpty(
      hasActiveFilter ? "No credit notes match your filters" : "No credit notes yet",
      hasActiveFilter ? "Try adjusting your status, contact, or search query." : "Create a credit note when you need to refund or adjust a sale.",
      hasActiveFilter ? '<button type="button" class="btn" id="creditClearEmpty">Clear filters</button>' : '<button type="button" class="btn primary" data-jump="new_credit_note">+ Credit note</button>'
    ) + '</div>';
  } else {
    body = '<div class="hs-table-wrap"><table><thead><tr>' +
      '<th class="hs-chk-col"><input type="checkbox" class="hs-chk" id="creditSelectAll" aria-label="Select all credit notes"' + (allChecked ? ' checked' : '') + '></th>' +
      '<th>Number</th><th>Contact</th><th>Date</th><th>Status</th><th class="num">Total</th><th class="num">Available</th><th></th></tr></thead><tbody>' +
      filtered.map((q) => {
        const checked = __jbCreditSelected.has(q.number);
        return '<tr>' +
          '<td class="hs-chk-col"><input type="checkbox" class="hs-chk" data-cn-chk="' + esc(q.number) + '" aria-label="Select ' + esc(q.number) + '"' + (checked ? ' checked' : '') + '></td>' +
          '<td><strong style="color:#0b72b9;">' + esc(q.number) + '</strong></td>' +
          '<td>' + esc(q.contact || "--") + '</td>' +
          '<td>' + esc(q.date || "--") + '</td>' +
          '<td><span class="ios-badge' + (q.status === "draft" ? " draft" : "") + '">' + esc(q.status) + '</span></td>' +
          '<td class="num">' + moneyText(q.currency || currency, q.total) + '</td>' +
          '<td class="num">' + (q.status === 'issued' ? moneyText(q.currency || currency, q.available) : '--') + '</td>' +
          '<td class="hs-acts-col">' +
            (q.status === "draft" ? '<button type="button" class="btn small primary" data-issue-cn="' + esc(q.number) + '" data-kind="sales">Issue</button> ' : "") +
            (q.status === 'issued' ? '<button type="button" class="btn small" data-allocate-cn="' + esc(q.number) + '" data-kind="sales">Allocations</button> ' : '') +
            (q.status !== "void" ? '<button type="button" class="btn small" data-void-cn="' + esc(q.number) + '" data-kind="sales" data-status="' + esc(q.status) + '">Void</button>' : '<span class="muted" style="font-size:12px;">Voided ' + esc(q.void_date || '') + (q.void_journal_entry ? ' · #' + esc(q.void_journal_entry) : '') + '</span>') +
          '</td></tr>';
      }).join("") + '</tbody></table></div>';
  }
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    window.jbPdShell.render({
      parent: "Sales",
      parentJump: "invoices",
      title: "Credit notes",
      searchId: "creditSearch",
      searchPlaceholder: "Search Credit notes",
      searchValue: __jbCreditSearch || "",
      splitBtn: {
        label: "+ Credit note",
        attrs: 'data-jump="new_credit_note"',
        menuItems: [
          { label: "New credit note", attrs: 'data-jump="new_credit_note"' },
          { label: "New invoice", attrs: 'data-jump="new_invoice"' },
          { label: "New repeating invoice", attrs: 'data-jump="new_repeating_invoice"' },
          { label: "New quote", attrs: 'data-jump="new_quote"' },
        ],
      },
      navButtons: [
        { label: "Invoices", jump: "invoices" },
        { label: "Repeating invoices", jump: "repeating_invoices" },
        { label: "Credit notes", jump: "credit_notes_sales", active: true },
      ],
      countText: filtered.length + (filtered.length === 1 ? " credit note" : " credit notes"),
      refreshId: "cnRefreshBtn",
      filterHtml: cnFilterHtml,
      moreHtml: cnMoreHtml,
      bodyHtml: body,
    }) + '</div>';
  window.jbPdShell.wire(() => render());
  wireInvoiceListingToolbar();
  document.getElementById("creditStatusFilter")?.addEventListener("change", (ev) => { __jbCreditStatus = ev.target.value || "all"; render(); });
  const clearCn = () => { __jbCreditStatus = "all"; __jbCreditSearch = ""; render(); };
  document.getElementById("creditClearFilters")?.addEventListener("click", clearCn);
  document.getElementById("creditClearEmpty")?.addEventListener("click", clearCn);
  document.getElementById("creditSelectAll")?.addEventListener("change", (ev) => {
    const on = ev.target.checked;
    filtered.forEach((q) => { if (on) __jbCreditSelected.add(q.number); else __jbCreditSelected.delete(q.number); });
    document.querySelectorAll("#main [data-cn-chk]").forEach((cb) => { cb.checked = on; });
  });
  document.querySelectorAll("#main [data-cn-chk]").forEach((cb) => {
    cb.addEventListener("change", () => {
      const num = cb.getAttribute("data-cn-chk");
      if (cb.checked) __jbCreditSelected.add(num); else __jbCreditSelected.delete(num);
      const selAll = document.getElementById("creditSelectAll");
      if (selAll) selAll.checked = filtered.length > 0 && filtered.every((q) => __jbCreditSelected.has(q.number));
    });
  });
  const search = document.getElementById("creditSearch");
  search?.addEventListener("input", () => {
    __jbCreditSearch = search.value;
    clearTimeout(search._timer);
    search._timer = setTimeout(async () => {
      const pos = search.selectionStart;
      await render();
      const again = document.getElementById("creditSearch");
      if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch {} }
    }, 180);
  });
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
  const newBtn = type === "archived" ? "" : '<button type="button" class="btn primary" data-crud="add-contact" data-type="' + (type === "supplier" ? "supplier" : "customer") + '">+ New</button>';
  let body;
  if (!rows.length) {
    body = '<div class="hs-table-wrap">' + iosEmpty(type === "customer" ? "No customers yet" : type === "supplier" ? "No suppliers yet" : "No contacts yet", "Add a contact to use on invoices, bills and quotes.", newBtn) + "</div>";
  } else {
    body = '<div class="hs-table-wrap"><table><thead><tr><th class="hs-chk-col"><input type="checkbox" class="hs-chk" id="contactSelectAll" aria-label="Select all contacts"></th><th>Name</th><th>Type</th><th></th></tr></thead><tbody>' +
      rows.map((r) => '<tr data-c-search="' + esc([r.name, r.type].join(" ").toLowerCase()) + '"><td class="hs-chk-col"><input type="checkbox" class="hs-chk" data-c-chk="' + esc(r.id) + '"></td><td><strong style="color:#0b72b9;">' + esc(r.name) + '</strong></td><td>' + esc(r.type || type || '--') + '</td><td class="hs-acts-col">' +
        (type === "archived"
          ? '<button type="button" class="btn small" data-archive-contact="' + r.id + '" data-archived="0">Restore</button>'
          : '<button type="button" class="btn small" data-archive-contact="' + r.id + '" data-archived="1">Archive</button>') +
        "</td></tr>").join("") + "</tbody></table></div>";
  }
  const moreMenu = type === "customer"
    ? '<div class="ios-popover ios-inv-new"><button type="button" class="pd-outline-icon-btn" data-invoice-more aria-haspopup="menu" aria-expanded="false" aria-label="More customer actions">⋯</button><div class="ios-popover-menu" data-invoice-more-menu hidden><button type="button" data-ios-noop="import-customers">Import</button><button type="button" data-ios-noop="export-customers">Export</button></div></div>'
    : "";
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    window.jbPdShell.render({
      parent: type === "supplier" ? "Purchases" : "Sales",
      parentJump: type === "supplier" ? "bills" : "invoices",
      title,
      searchId: "contactSearch",
      searchPlaceholder: "Search " + title,
      splitBtn: type === "archived" ? null : { label: "+ " + (type === "supplier" ? "Supplier" : "Customer"), attrs: 'data-crud="add-contact" data-type="' + (type === "supplier" ? "supplier" : "customer") + '"' },
      countText: rows.length + " " + title.toLowerCase(),
      refreshId: "ctPageRefreshBtn",
      moreHtml: moreMenu,
      bodyHtml: body,
    }) + "</div>";
  window.jbPdShell.wire(() => render());
  if (type === "customer") wireInvoiceListingToolbar();
  document.getElementById("contactSelectAll")?.addEventListener("change", (ev) => {
    document.querySelectorAll("#main [data-c-chk]").forEach((cb) => { cb.checked = ev.target.checked; });
  });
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
    iosCrumb([{ label: "Sales", jump: "invoices" }, { label: "Statements" }]) +
    iosTitle("Statements", null, "") + filter + body + "</div>";
  document.getElementById("stmtUpdate")?.addEventListener("click", () => render());
}

async function renderImportInvoices(client) {
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Sales", jump: "invoices" }, { label: "Invoices", jump: "invoices" }, { label: "Import" }]) +
    iosTitle("Import invoices", null, "") +
    '<div class="ios-card"><div class="ios-card-b" style="padding-top:16px">' +
    iosEmpty("Import is not connected yet", "You will be able to upload a CSV of draft invoices here. Nothing has been imported.") +
    '<div class="ios-actions" style="justify-content:center"><button type="button" class="btn" data-ios-noop="choose-csv">Choose CSV</button><button type="button" class="btn" data-jump="invoices">Back to invoices</button></div>' +
    "</div></div></div>";
}

async function renderInvoiceReminders(client) {
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    iosCrumb([{ label: "Sales", jump: "invoices" }, { label: "Invoices", jump: "invoices" }, { label: "Invoice reminders" }]) +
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
  const bodyHtml =
    '<div class="ios-card" style="padding:20px;margin-bottom:14px;border:1px solid #e2e8f0;border-radius:8px;box-shadow:none;">' +
      '<h2 style="margin:0 0 6px;font-size:16px;">Invoice settings</h2>' +
      '<p class="ios-note" style="margin:0 0 14px;">Set the prefix and manage invoice templates.</p>' +
      '<form id="salesSettingsForm" class="form-grid" style="max-width:420px;">' +
        '<label class="ios-field"><span>Invoice prefix</span><input name="invoice_prefix" maxlength="30" required value="' + esc(settings.invoice_prefix || 'INV-') + '" style="border-radius:6px;"></label>' +
        '<div style="display:flex;gap:8px;align-items:center;margin-top:8px;">' +
          '<button class="pd-split-main" style="border-radius:6px;" type="submit">Save settings</button>' +
          '<button type="button" class="pd-outline-btn" id="openInvoiceSettings">Manage templates</button>' +
        '</div>' +
      '</form>' +
    '</div>' +
    '<div class="ios-card" style="padding:20px;border:1px solid #e2e8f0;border-radius:8px;box-shadow:none;">' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;"><h2 style="margin:0;font-size:16px;">Invoice reminders</h2><span class="ios-badge draft">Unavailable</span></div>' +
      '<p class="ios-note" style="margin:0;">Automatic email reminders are not available yet.</p>' +
    '</div>';
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    window.jbPdShell.render({
      parent: "Sales",
      parentJump: "invoices",
      title: "Sales settings",
      bodyHtml,
    }) + '</div>';
  document.getElementById('openInvoiceSettings').addEventListener('click', () => openInvoiceSettings(client).catch(error => showNotice(error.message, false)));
  document.getElementById('salesSettingsForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const prefix = String(new FormData(event.currentTarget).get('invoice_prefix') || '').trim();
    if (!prefix) { showNotice('Enter an invoice prefix.', false); return; }
    try { await apiWrite('update_org_settings', { client, invoice_prefix:prefix }); showNotice('Sales settings saved.', true); }
    catch (error) { showNotice(error.message, false); }
  });
}

const __jbRepeatingSelected = new Set();

async function renderRepeatingInvoicesSales(client) {
  const rows = await api("list_repeating", { client, kind: "invoice" }).catch(() => []);
  const query = String(__jbRepeatingSearch || "").trim();
  const status = __jbRepeatingStatus || "all";
  const today = todayHK();
  const isEnded = (r) => Number(r.active) === 0 || (r.end_date && r.end_date < today);
  const filtered = rows.filter((r) =>
    (status === "all" || (status === "active" ? !isEnded(r) : isEnded(r))) &&
    (!query || iosInvMatchesSearch([r.name, r.payload?.contact, r.every_n, r.unit, r.next_date, r.end_date], query))
  );
  const hasActiveFilter = status !== "all" || Boolean(query);
  const allChecked = filtered.length > 0 && filtered.every((r) => __jbRepeatingSelected.has(String(r.id)));
  const statusOpts = [
    { id: "all", label: "All (" + rows.length + ")" },
    { id: "active", label: "Active (" + rows.filter((r) => !isEnded(r)).length + ")" },
    { id: "ended", label: "Ended (" + rows.filter((r) => isEnded(r)).length + ")" },
  ];
  const repMoreHtml =
    '<div class="ios-popover ios-inv-new">' +
      '<button type="button" class="pd-outline-icon-btn" data-invoice-more aria-haspopup="menu" aria-expanded="false" aria-label="More actions">⋯</button>' +
      '<div class="ios-popover-menu" data-invoice-more-menu hidden>' +
        '<button type="button" data-ios-noop="import-repeating-invoices">Import</button>' +
        '<button type="button" data-ios-export="repeating_invoices">Export</button>' +
      '</div>' +
    '</div>';
  const repFilterHtml =
    '<label class="hs-status-wrap"><select id="repeatingStatusFilter" aria-label="Filter repeating invoices by status" style="height:34px;border-radius:6px;">' +
      statusOpts.map((o) => '<option value="' + esc(o.id) + '"' + (o.id === status ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') +
    '</select></label>' +
    (hasActiveFilter ? '<button type="button" class="pd-outline-btn" id="repClearFilters">Clear</button>' : '');
  const body = filtered.length
    ? '<div class="hs-table-wrap"><table><thead><tr>' +
        '<th class="hs-chk-col"><input type="checkbox" class="hs-chk" id="repSelectAll" aria-label="Select all repeating invoices"' + (allChecked ? ' checked' : '') + '></th>' +
        '<th>Name</th><th>Contact</th><th>Every</th><th>Next invoice</th><th>End date</th><th>Status</th><th></th></tr></thead><tbody>' +
        filtered.map((r) => {
          const checked = __jbRepeatingSelected.has(String(r.id));
          return '<tr>' +
            '<td class="hs-chk-col"><input type="checkbox" class="hs-chk" data-rep-chk="' + esc(r.id) + '" aria-label="Select ' + esc(r.name) + '"' + (checked ? ' checked' : '') + '></td>' +
            '<td><strong style="color:#0b72b9;">' + esc(r.name) + '</strong></td>' +
            '<td>' + esc(r.payload?.contact || "--") + '</td>' +
            '<td>' + esc(r.every_n + ' ' + r.unit) + '</td>' +
            '<td>' + esc(r.next_date || "--") + '</td>' +
            '<td>' + esc(r.end_date || "No end date") + '</td>' +
            '<td><span class="ios-badge' + (isEnded(r) ? ' draft' : '') + '">' + (isEnded(r) ? 'Ended' : 'Active') + '</span></td>' +
            '<td class="hs-acts-col"><button type="button" class="invoice-action-icon" data-delete-repeating="' + esc(r.id) + '" aria-label="Delete repeating invoice"><svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg></button></td></tr>';
        }).join('') +
      '</tbody></table></div>'
    : '<div class="hs-table-wrap">' + iosEmpty(
        hasActiveFilter ? "No repeating invoices match" : "No repeating invoices",
        hasActiveFilter ? "Try adjusting your status, contact, or search query." : "Create a repeating schedule to prepare invoices on a regular cycle.",
        hasActiveFilter ? '<button type="button" class="btn" id="repClearEmpty">Clear filters</button>' : '<button type="button" class="btn primary" data-jump="new_repeating_invoice">+ Repeating invoice</button>'
      ) + '</div>';
  document.getElementById("main").innerHTML = '<div class="ios-sales">' +
    window.jbPdShell.render({
      parent: "Sales",
      parentJump: "invoices",
      title: "Repeating invoices",
      searchId: "repeatingSearch",
      searchPlaceholder: "Search Repeating invoices",
      searchValue: __jbRepeatingSearch || "",
      splitBtn: {
        label: "+ Repeating invoice",
        attrs: 'data-jump="new_repeating_invoice"',
        menuItems: [
          { label: "New repeating invoice", attrs: 'data-jump="new_repeating_invoice"' },
          { label: "New invoice", attrs: 'data-jump="new_invoice"' },
          { label: "New credit note", attrs: 'data-jump="new_credit_note"' },
          { label: "New quote", attrs: 'data-jump="new_quote"' },
        ],
      },
      navButtons: [
        { label: "Invoices", jump: "invoices" },
        { label: "Repeating invoices", jump: "repeating_invoices", active: true },
        { label: "Credit notes", jump: "credit_notes_sales" },
      ],
      countText: filtered.length + (filtered.length === 1 ? " repeating invoice" : " repeating invoices"),
      refreshId: "repRefreshBtn",
      filterHtml: repFilterHtml,
      moreHtml: repMoreHtml,
      bodyHtml: body,
    }) + '</div>';
  window.jbPdShell.wire(() => render());
  wireInvoiceListingToolbar();
  document.getElementById("repeatingStatusFilter")?.addEventListener("change", (ev) => { __jbRepeatingStatus = ev.target.value || "all"; render(); });
  const clearRep = () => { __jbRepeatingStatus = "all"; __jbRepeatingSearch = ""; render(); };
  document.getElementById("repClearFilters")?.addEventListener("click", clearRep);
  document.getElementById("repClearEmpty")?.addEventListener("click", clearRep);
  document.getElementById("repSelectAll")?.addEventListener("change", (ev) => {
    const on = ev.target.checked;
    filtered.forEach((r) => { if (on) __jbRepeatingSelected.add(String(r.id)); else __jbRepeatingSelected.delete(String(r.id)); });
    document.querySelectorAll("#main [data-rep-chk]").forEach((cb) => { cb.checked = on; });
  });
  document.querySelectorAll("#main [data-rep-chk]").forEach((cb) => {
    cb.addEventListener("change", () => {
      const id = cb.getAttribute("data-rep-chk");
      if (cb.checked) __jbRepeatingSelected.add(id); else __jbRepeatingSelected.delete(id);
      const selAll = document.getElementById("repSelectAll");
      if (selAll) selAll.checked = filtered.length > 0 && filtered.every((r) => __jbRepeatingSelected.has(String(r.id)));
    });
  });
  const search = document.getElementById("repeatingSearch");
  search?.addEventListener("input", () => {
    __jbRepeatingSearch = search.value;
    clearTimeout(search._timer);
    search._timer = setTimeout(async () => {
      const pos = search.selectionStart;
      await render();
      const again = document.getElementById("repeatingSearch");
      if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch {} }
    }, 180);
  });
  document.querySelectorAll("[data-delete-repeating]").forEach((button) => button.addEventListener("click", async () => {
    if (!confirm("Delete this repeating invoice schedule?")) return;
    try { await apiWrite("delete_repeating", { client, id: Number(button.dataset.deleteRepeating) }); showNotice("Repeating invoice deleted.", true); await render(); }
    catch (error) { showNotice(error.message || String(error), false); }
  }));
}

const _booksHandleTabSales = typeof booksHandleTab === "function" ? booksHandleTab : null;
booksHandleTab = async function booksHandleTab(client) {
  const pageTitleEl = document.getElementById("pageTitle");
  if (pageTitleEl) { pageTitleEl.hidden = true; pageTitleEl.textContent = ""; }
  const salesTabs = new Set(["invoices","new_invoice","new_credit_note","new_quote","new_repeating_invoice","quotes","products","credit_notes_sales","customers","statements","import_invoices","invoice_reminders","sales_preferences","repeating_invoices"]);
  const filters = document.querySelector(".page-filters");
  if (filters) filters.style.display = salesTabs.has(tab) ? "none" : "";
  if (tab === "sales_overview") { tab = "invoices"; return renderInvoicesSales(client); }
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

