// JournalBot Contacts screens — same Sales / Purchases iOS layout.
(function () {
  const CT_TABS = new Set(["contacts_all","customers","suppliers","contacts_archived","contact_groups","contact_detail"]);
  const SEARCH_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  const CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  const SR = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)';
  const __ctSearch = {};
  const __ctSort = {};
  let __ctDetailId = null;
  let __ctDetailTab = "activity";
  let __ctSelected = new Set();

  function ctEsc(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function ctClient() {
    return (typeof clientId === "function") ? clientId() : (document.getElementById("client")?.value || "");
  }
  function ctCurrency(client) {
    try {
      if (typeof iosSalesCurrency === "function") return iosSalesCurrency(client);
      return (clientList || []).find((c) => String(c.id) === String(client))?.currency || "HKD";
    } catch (_) { return "HKD"; }
  }
  function ctMoney(n) {
    const v = Number(n || 0);
    const neg = v < 0;
    const abs = Math.abs(v).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return neg ? "(" + abs + ")" : abs;
  }
  function ctMoneyText(n, client) {
    return ctEsc(ctCurrency(client || ctClient())) + " " + ctMoney(n);
  }
  function ctToday() {
    try { if (typeof todayHK === "function") return todayHK(); } catch (_) {}
    return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  }
  async function ctApi(name, args) {
    if (typeof api === "function") return api(name, args);
    throw new Error("api() missing");
  }
  async function ctWrite(name, body) {
    if (typeof apiWrite === "function") return apiWrite(name, body);
    const r = await fetch("/books/api/" + name, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || r.statusText);
    return d;
  }
  function ctNotice(msg, ok) {
    if (typeof showNotice === "function") showNotice(msg, ok !== false);
  }
  function ctActiveSection() {
    try { return typeof activeSection !== "undefined" ? activeSection : ""; } catch (_) { return ""; }
  }
  function ctCrumb(title) {
    const section = ctActiveSection();
    let root = '<button type="button" data-jump="contacts_all">Contacts</button>';
    if (section === "sales") root = '<button type="button" data-jump="invoices">Sales</button>';
    else if (section === "purchases") root = '<button type="button" data-jump="bills">Purchases</button>';
    return '<nav class="ios-crumb" aria-label="Breadcrumb">' + root + '<span class="sep">›</span><span>' + ctEsc(title) + "</span></nav>";
  }
  function ctSectionTabs(activeTab) {
    const sec = ctActiveSection();
    if (sec === "sales" || sec === "purchases") return "";
    const items = [
      ["contacts_all", "All contacts"],
      ["customers", "Customers"],
      ["suppliers", "Suppliers"],
      ["contacts_archived", "Archived"],
      ["contact_groups", "Groups"],
    ];
    return '<nav class="hs-seg-tabs" aria-label="Contacts views">' +
      items.map(([id, label]) =>
        '<button type="button" class="hs-seg-tab' + (activeTab === id ? ' active' : '') + '" data-ct-nav-tab="' + id + '"' + (activeTab === id ? ' aria-current="page"' : '') + '>' + ctEsc(label) + '</button>'
      ).join('') + '</nav>';
  }
  function ctShell(title, body, actionsHtml) {
    if (window.jbPdShell) {
      return '<div class="ios-sales ios-contacts">' + window.jbPdShell.render({
        parent: ctActiveSection() === "sales" ? "Sales" : ctActiveSection() === "purchases" ? "Purchases" : "CRM",
        title,
        moreHtml: actionsHtml || "",
        bodyHtml: body,
      }) + '</div>';
    }
    return '<div class="ios-sales ios-contacts"><div class="hs-page">' +
      '<div class="hs-head"><h1>' + ctEsc(title) + '</h1>' +
      (actionsHtml ? '<div class="hs-head-actions">' + actionsHtml + '</div>' : '') +
      '</div>' + body + '</div></div>';
  }
  function ctFilters(page, selectsHtml, placeholder, shown, total) {
    const q = __ctSearch[page] || "";
    const left = selectsHtml || '';
    return '<div class="hs-toolbar">' + left +
      '<div class="hs-toolbar-right">' +
        (q && shown != null ? '<span class="muted" style="font-size:12.5px;">' + shown + " of " + total + " shown</span>" : "") +
        (placeholder ? '<label class="hs-search">' + SEARCH_ICON +
          '<input type="search" data-ct-search="' + page + '" aria-label="' + ctEsc(placeholder) + '" placeholder="Search ( / )" autocomplete="off" value="' + ctEsc(q) + '"></label>' : "") +
      '</div></div>';
  }
  function ctMatches(parts, q) {
    q = String(q || "").trim().toLowerCase();
    if (!q) return true;
    const hay = parts.filter((x) => x != null).map((x) => String(x)).join(" ").toLowerCase();
    return q.split(/\s+/).filter(Boolean).every((w) => hay.indexOf(w) > -1);
  }
  function ctSortHead(page, cols) {
    const sort = __ctSort[page] || { key: "", dir: "asc" };
    return cols.map(([key, label, num]) => {
      if (!key) return '<th class="' + (num ? "num" : "") + '">' + ctEsc(label) + "</th>";
      const active = sort.key === key;
      const ind = active ? (sort.dir === "asc" ? "\u25B2" : "\u25BC") : "\u2195";
      const aria = active ? (sort.dir === "asc" ? "ascending" : "descending") : "none";
      return '<th class="ios-sortable' + (num ? " num" : "") + '" aria-sort="' + aria + '"><button type="button" class="ios-sort-btn' + (active ? " on" : "") + '" data-ct-sort="' + page + '" data-key="' + key + '" title="Sort by ' + ctEsc(label) + '"><span>' + ctEsc(label) + '</span><span class="ios-sort-ind" aria-hidden="true">' + ind + "</span></button></th>";
    }).join("");
  }
  function ctSortRows(page, rows, valueOf) {
    const sort = __ctSort[page];
    if (!sort || !sort.key) return rows;
    const mult = sort.dir === "desc" ? -1 : 1;
    return rows.map((r, i) => [r, i]).sort((a, b) => {
      const va = valueOf(a[0], sort.key), vb = valueOf(b[0], sort.key);
      let c;
      if (typeof va === "number" && typeof vb === "number") c = va - vb;
      else c = String(va ?? "").localeCompare(String(vb ?? ""), undefined, { numeric: true, sensitivity: "base" });
      return c ? c * mult : a[1] - b[1];
    }).map((x) => x[0]);
  }
  function ctEmpty(title, detail, actionHtml) {
    if (typeof iosEmpty === "function") return '<div class="hs-table-wrap">' + iosEmpty(title, detail, actionHtml || "") + "</div>";
    return '<div class="hs-table-wrap"><div class="ios-empty"><strong>' + ctEsc(title) + "</strong><p>" + ctEsc(detail) + "</p>" + (actionHtml || "") + "</div></div>";
  }
  function ctBadge(text, cls) {
    return '<span class="ios-badge' + (cls ? " " + cls : "") + '">' + ctEsc(text) + "</span>";
  }
  function ctInitials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  function ctContactCell(r) {
    const lines = [];
    if (r.email) lines.push(ctEsc(r.email));
    if (r.phone || r.mobile) lines.push(ctEsc(r.phone || r.mobile));
    const addr = r.billing_address || {};
    const cityLine = [addr.street, addr.city, addr.country].filter(Boolean).join(", ");
    if (cityLine) lines.push(ctEsc(cityLine));
    const roles = (r.roles || []).map((x) => ctBadge(x === "customer" ? "Customer" : "Supplier", x === "customer" ? "" : "draft")).join(" ");
    return '<div class="ct-contact-cell"><span class="ct-avatar" aria-hidden="true">' + ctEsc(ctInitials(r.name)) + "</span><div><strong>" + ctEsc(r.name) + "</strong>" +
      (roles ? '<div class="ct-roles">' + roles + "</div>" : "") +
      (lines.length ? '<div class="ct-meta">' + lines.join(" · ") + "</div>" : "") +
      "</div></div>";
  }
  function ctDialog(title, html, wide) {
    if (typeof openCrudDialog === "function") {
      const r = openCrudDialog(title, html, wide);
      const d = document.getElementById("booksDialog");
      if (d) { d.classList.add("ct-dialog"); d.scrollTop = 0; }
      return r;
    }
    ctNotice("Dialog helper missing", false);
  }
  function ctCloseDialog() {
    if (typeof closeCrudDialog === "function") closeCrudDialog();
  }

  function ctField(label, control) {
    return '<label class="ios-field"><span>' + ctEsc(label) + "</span>" + control + "</label>";
  }
  function ctInput(name, value, attrs) {
    return '<input name="' + ctEsc(name) + '" value="' + ctEsc(value ?? "") + '"' + (attrs ? " " + attrs : "") + ">";
  }
  function ctTextarea(name, value) {
    return '<textarea name="' + ctEsc(name) + '" rows="3">' + ctEsc(value ?? "") + "</textarea>";
  }
  function ctSelect(name, options, current) {
    return '<select name="' + ctEsc(name) + '">' + options.map((o) => '<option value="' + ctEsc(o.id) + '"' + (String(o.id) === String(current) ? " selected" : "") + ">" + ctEsc(o.label) + "</option>").join("") + "</select>";
  }
  function ctFormPayload(fd) {
    const g = (k) => String(fd.get(k) || "").trim();
    const n = (k) => { const v = g(k); return v === "" ? undefined : Number(v); };
    return {
      name: g("name"),
      type: g("type") || "customer",
      account_number: g("account_number"),
      email: g("email"),
      phone: g("phone"),
      mobile: g("mobile"),
      website: g("website"),
      business_reg_number: g("business_reg_number"),
      notes: g("notes"),
      primary_first: g("primary_first"),
      primary_last: g("primary_last"),
      primary_email: g("primary_email"),
      billing_attention: g("billing_attention"),
      billing_street: g("billing_street"),
      billing_city: g("billing_city"),
      billing_state: g("billing_state"),
      billing_postal: g("billing_postal"),
      billing_country: g("billing_country"),
      delivery_attention: g("delivery_attention"),
      delivery_street: g("delivery_street"),
      delivery_city: g("delivery_city"),
      delivery_state: g("delivery_state"),
      delivery_postal: g("delivery_postal"),
      delivery_country: g("delivery_country"),
      bank_account_name: g("bank_account_name"),
      bank_account_number: g("bank_account_number"),
      bank_details: g("bank_details"),
      tax_id: g("tax_id"),
      currency: g("currency"),
      default_sales_account: g("default_sales_account"),
      sales_due_days: n("sales_due_days"),
      sales_amounts_are: g("sales_amounts_are"),
      sales_tax: g("sales_tax"),
      discount_pct: n("discount_pct"),
      credit_limit: g("credit_limit") === "" ? null : n("credit_limit"),
      block_on_credit_limit: fd.get("block_on_credit_limit") === "on" || fd.get("block_on_credit_limit") === "1",
      default_purchase_account: g("default_purchase_account"),
      purchase_due_days: n("purchase_due_days"),
      purchase_amounts_are: g("purchase_amounts_are"),
      purchase_tax: g("purchase_tax"),
    };
  }
  function ctCloseDrawer() {
    if (window.JBCrm?.closeCrmDrawer) return window.JBCrm.closeCrmDrawer();
    const drawer = document.getElementById("crmRightDrawer");
    const overlay = document.getElementById("crmRightDrawerOverlay");
    drawer?.classList.remove("open");
    drawer?.setAttribute("aria-hidden", "true");
    overlay?.classList.remove("open");
  }
  function ctOpenDrawer(title, contentHtml, opts) {
    if (window.JBCrm?.openCrmDrawer) return window.JBCrm.openCrmDrawer(title, contentHtml, opts || {});
    let overlay = document.getElementById("crmRightDrawerOverlay");
    let drawer = document.getElementById("crmRightDrawer");
    if (!drawer) {
      document.body.insertAdjacentHTML(
        "beforeend",
        '<div id="crmRightDrawerOverlay" class="crm-drawer-overlay"></div>' +
        '<aside id="crmRightDrawer" class="crm-drawer" role="dialog" aria-modal="true" aria-hidden="true">' +
          '<div class="crm-drawer-head"><h2 id="crmRightDrawerTitle"></h2><button type="button" class="crm-drawer-close" id="crmRightDrawerClose" aria-label="Close">×</button></div>' +
          '<div id="crmRightDrawerContent" style="flex:1 1 auto;min-height:0;display:flex;flex-direction:column;"></div>' +
        '</aside>'
      );
      overlay = document.getElementById("crmRightDrawerOverlay");
      drawer = document.getElementById("crmRightDrawer");
      overlay?.addEventListener("click", ctCloseDrawer);
      document.getElementById("crmRightDrawerClose")?.addEventListener("click", ctCloseDrawer);
      document.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape" && drawer?.classList.contains("open")) ctCloseDrawer();
      });
    }
    drawer.classList.toggle("is-wide-75", Boolean(opts && opts.wide75));
    drawer.classList.toggle("has-custom-head", Boolean(opts && opts.customHeader));
    const titleEl = document.getElementById("crmRightDrawerTitle");
    const contentEl = document.getElementById("crmRightDrawerContent");
    if (titleEl) titleEl.textContent = title;
    if (contentEl) contentEl.innerHTML = contentHtml;
    drawer.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      overlay?.classList.add("open");
      drawer?.classList.add("open");
    });
    return drawer;
  }

  function ctContactForm(c, defaultType, headingTitle) {
    c = c || {};
    const sd = c.sales_defaults || {};
    const pd = c.purchase_defaults || {};
    const bill = c.billing_address || {};
    const del = c.delivery_address || {};
    const row = (l1, v1, l2, v2) =>
      '<tr><td class="crm-vt-lbl">' + l1 + '</td><td class="crm-vt-val">' + v1 + '</td><td class="crm-vt-lbl">' + l2 + '</td><td class="crm-vt-val">' + v2 + "</td></tr>";
    return '<form id="ctForm" class="crm-drawer-form crm-vt-form">' +
      '<div class="crm-vt-topbar">' +
        '<h2>' + ctEsc(headingTitle || (c.id ? "Edit Contact" : "Creating New Contact")) + "</h2>" +
        '<div class="crm-vt-top-actions">' +
          '<button type="submit" class="crm-vt-save">Save</button>' +
          '<button type="button" class="crm-vt-cancel" id="ctDrawerCancel">Cancel</button>' +
        "</div>" +
      "</div>" +
      '<div class="crm-drawer-body crm-vt-body">' +
        '<section class="crm-vt-sec"><div class="crm-vt-sec-h">Contact Details</div><table class="crm-vt-table"><tbody>' +
          row('<span class="crm-vt-req">*</span> Contact Name', ctInput("name", c.name || "", "required"), "Type", ctSelect("type", [{ id: "customer", label: "Customer" }, { id: "supplier", label: "Supplier" }, { id: "both", label: "Customer and supplier" }], c.type || defaultType || "customer")) +
          row("Primary First Name", ctInput("primary_first", c.primary_first || ""), "Primary Last Name", ctInput("primary_last", c.primary_last || "")) +
          row("Primary Email", ctInput("primary_email", c.primary_email || "", 'type="email"'), "Email", ctInput("email", c.email || "", 'type="email"')) +
          row("Phone", ctInput("phone", c.phone || ""), "Mobile", ctInput("mobile", c.mobile || "")) +
          row("Account Number", ctInput("account_number", c.account_number || ""), "Business Reg. No.", ctInput("business_reg_number", c.business_reg_number || "")) +
          row("Website", ctInput("website", c.website || ""), "Currency", ctInput("currency", c.currency || "")) +
        "</tbody></table></section>" +
        '<section class="crm-vt-sec"><div class="crm-vt-sec-h">Address Details</div><table class="crm-vt-table"><tbody>' +
          row("Billing Attention", ctInput("billing_attention", bill.attention || ""), "Delivery Attention", ctInput("delivery_attention", del.attention || "")) +
          row("Billing Street", ctInput("billing_street", bill.street || ""), "Delivery Street", ctInput("delivery_street", del.street || "")) +
          row("Billing City", ctInput("billing_city", bill.city || ""), "Delivery City", ctInput("delivery_city", del.city || "")) +
          row("Billing State", ctInput("billing_state", bill.state || ""), "Delivery State", ctInput("delivery_state", del.state || "")) +
          row("Billing Postal", ctInput("billing_postal", bill.postal || ""), "Delivery Postal", ctInput("delivery_postal", del.postal || "")) +
          row("Billing Country", ctInput("billing_country", bill.country || ""), "Delivery Country", ctInput("delivery_country", del.country || "")) +
        "</tbody></table></section>" +
        '<section class="crm-vt-sec"><div class="crm-vt-sec-h">Financial &amp; Defaults</div><table class="crm-vt-table"><tbody>' +
          row("Bank Account Name", ctInput("bank_account_name", c.bank_account_name || ""), "Bank Account No.", ctInput("bank_account_number", c.bank_account_number || "")) +
          row("Bank Details / Ref", ctInput("bank_details", c.bank_details || ""), "Tax ID", ctInput("tax_id", c.tax_id || "")) +
          row("Sales Account", ctInput("default_sales_account", sd.account || c.default_sales_account || ""), "Purchase Account", ctInput("default_purchase_account", pd.account || c.default_purchase_account || "")) +
          row("Invoice Due Days", ctInput("sales_due_days", sd.due_days ?? "", 'type="number"'), "Bill Due Days", ctInput("purchase_due_days", pd.due_days ?? "", 'type="number"')) +
          row("Sales Amounts Are", ctInput("sales_amounts_are", sd.amounts_are || ""), "Purchase Amounts Are", ctInput("purchase_amounts_are", pd.amounts_are || "")) +
          row("Sales Tax", ctInput("sales_tax", sd.tax || ""), "Purchase Tax", ctInput("purchase_tax", pd.tax || "")) +
          row("Discount %", ctInput("discount_pct", sd.discount_pct ?? "", 'type="number" step="0.01"'), "Credit Limit", ctInput("credit_limit", sd.credit_limit ?? "", 'type="number" step="0.01"')) +
          '<tr><td class="crm-vt-lbl">Credit Limit Rule</td><td class="crm-vt-val" colspan="3"><label style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;"><input type="checkbox" name="block_on_credit_limit" value="1" class="crm-vt-chk"' + (sd.block_on_credit_limit ? " checked" : "") + '><span>Block new invoices when credit limit is reached</span></label></td></tr>' +
        "</tbody></table></section>" +
        '<section class="crm-vt-sec"><div class="crm-vt-sec-h">Description Details</div><table class="crm-vt-table"><tbody>' +
          '<tr><td class="crm-vt-lbl">Notes</td><td class="crm-vt-val" colspan="3">' + ctTextarea("notes", c.notes || "") + "</td></tr>" +
        "</tbody></table></section>" +
      "</div></form>";
  }

  async function ctOpenNew(defaultType) {
    ctOpenDrawer("Creating New Contact", ctContactForm(null, defaultType, "Creating New Contact"), { wide75: true, customHeader: true });
    setTimeout(() => document.querySelector('#ctForm input[name="name"]')?.focus(), 120);
    document.getElementById("ctDrawerCancel")?.addEventListener("click", ctCloseDrawer);
    const form = document.getElementById("ctForm");
    if (!form) return;
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const payload = ctFormPayload(new FormData(form));
      if (!payload.name) { ctNotice("Enter a contact name.", false); return; }
      try {
        await ctWrite("add_contact", { client: ctClient(), ...payload });
        ctCloseDrawer(); ctNotice("Contact saved.", true);
        if (typeof render === "function") render();
      } catch (e) { ctNotice(e.message || String(e), false); }
    };
  }
  window.jbOpenContactDrawer = ctOpenNew;
  async function ctOpenEdit(id) {
    let c;
    try { c = await ctApi("get_contact", { client: ctClient(), id: Number(id) }); }
    catch (e) { ctNotice(e.message || String(e), false); return; }
    ctOpenDrawer("Edit Contact", ctContactForm(c, c.type, "Edit Contact"), { wide75: true, customHeader: true });
    setTimeout(() => document.querySelector('#ctForm input[name="name"]')?.focus(), 120);
    document.getElementById("ctDrawerCancel")?.addEventListener("click", ctCloseDrawer);
    const form = document.getElementById("ctForm");
    if (!form) return;
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const payload = ctFormPayload(new FormData(form));
      try {
        await ctWrite("update_contact", { client: ctClient(), id: Number(id), ...payload });
        ctCloseDrawer(); ctNotice("Contact updated.", true);
        if (typeof render === "function") render();
      } catch (e) { ctNotice(e.message || String(e), false); }
    };
  }
  async function ctOpenMerge(fromId) {
    const list = await ctApi("list_contacts", { client: ctClient() }).catch(() => []);
    const others = (list || []).filter((r) => Number(r.id) !== Number(fromId));
    if (!others.length) { ctNotice("Add another contact before merging.", false); return; }
    const html = '<form id="ctMergeForm" class="form-grid ct-form">' +
      ctField("Keep this contact", ctSelect("into_id", others.map((r) => ({ id: r.id, label: r.name + " (" + r.type + ")" })), others[0].id)) +
      '<p class="ios-note">Invoices, bills, quotes and groups on the duplicate move to the contact you keep. The duplicate is then removed.</p>' +
      '<div class="form-actions"><button type="button" class="btn" data-crud-cancel="1">Cancel</button><button class="btn primary" type="submit">Merge</button></div></form>';
    ctDialog("Merge contact", html, false);
    document.getElementById("ctMergeForm").onsubmit = async (ev) => {
      ev.preventDefault();
      const into = Number(new FormData(ev.target).get("into_id"));
      try {
        await ctWrite("merge_contacts", { client: ctClient(), from_id: Number(fromId), into_id: into });
        ctCloseDialog(); ctNotice("Contacts merged.", true);
        __ctDetailId = into;
        if (typeof selectTab === "function") selectTab("contact_detail");
        else if (typeof render === "function") render();
      } catch (e) { ctNotice(e.message || String(e), false); }
    };
  }
  async function ctOpenAddToGroup(ids) {
    const groups = await ctApi("list_contact_groups", { client: ctClient() }).catch(() => []);
    if (!groups.length) { ctNotice("Create a group first.", false); return; }
    const html = '<form id="ctGroupForm" class="form-grid ct-form">' +
      ctField("Group", ctSelect("group_id", groups.map((g) => ({ id: g.id, label: g.name })), groups[0].id)) +
      '<div class="form-actions"><button type="button" class="btn" data-crud-cancel="1">Cancel</button><button class="btn primary" type="submit">Add to group</button></div></form>';
    ctDialog("Add to group", html, false);
    document.getElementById("ctGroupForm").onsubmit = async (ev) => {
      ev.preventDefault();
      const group_id = Number(new FormData(ev.target).get("group_id"));
      try {
        await ctWrite("add_contacts_to_group", { client: ctClient(), group_id, contact_ids: ids.map(Number) });
        ctCloseDialog(); ctNotice("Added to group.", true);
        __ctSelected = new Set();
        if (typeof render === "function") render();
      } catch (e) { ctNotice(e.message || String(e), false); }
    };
  }

  async function renderContactsDirectory(client, mode) {
    const page = "contacts_" + mode;
    const title = mode === "customer" ? "Customers" : mode === "supplier" ? "Suppliers" : mode === "archived" ? "Archived contacts" : "All contacts";
    const args = { client, balances: true, as_of: ctToday() };
    if (mode === "customer") args.role = "customer";
    else if (mode === "supplier") args.role = "supplier";
    else if (mode === "archived") { args.role = "archived"; args.include_archived = true; }
    let rows = [];
    try {
      rows = await ctApi("list_contacts", args);
    } catch (e) {
      // Fallback for older API without role/balances
      rows = await ctApi("list_contacts", { client, ...(mode === "customer" || mode === "supplier" ? { type: mode } : {}) }).catch(() => []);
      if (mode === "archived") rows = await ctApi("list_archived_contacts", { client }).catch(() => []);
      else {
        const archived = new Set((await ctApi("list_archived_contacts", { client }).catch(() => [])).map((r) => r.id));
        rows = (rows || []).filter((r) => !archived.has(r.id));
      }
    }
    rows = rows || [];
    const q = __ctSearch[page] || "";
    const total = rows.length;
    let list = rows.filter((r) => ctMatches([r.name, r.email, r.phone, r.mobile, r.account_number, r.type, (r.roles || []).join(" ")], q));
    list = ctSortRows(page, list, (r, k) => {
      if (k === "you_owe") return Number(r.you_owe || 0);
      if (k === "they_owe") return Number(r.they_owe || 0);
      if (k === "overdue") return Number(r.overdue || 0);
      return String(r.name || "");
    });
    const defaultType = mode === "supplier" ? "supplier" : "customer";
    const moreHtml = mode === "archived" ? "" :
      '<div class="ios-popover ios-inv-new"><button type="button" class="pd-outline-icon-btn" id="ctCustomerMoreBtn" aria-label="More contact actions" aria-haspopup="menu" aria-expanded="false">⋯</button>' +
      '<div class="ios-popover-menu" id="ctCustomerMoreMenu" role="menu" hidden>' +
      '<button type="button" role="menuitem" data-ct-act="add-to-group" ' + (__ctSelected.size ? "" : "disabled ") + '>Add to group</button>' +
      '<button type="button" role="menuitem" data-ct-act="merge-selected" ' + (__ctSelected.size === 1 ? "" : "disabled ") + '>Merge</button></div></div>';
    const splitBtn = mode === "archived" ? null : {
      label: "+ " + (mode === "customer" ? "Customer" : mode === "supplier" ? "Supplier" : "Contact"),
      attrs: 'data-ct-act="new" data-type="' + defaultType + '"',
    };
    let body;
    let selBarHtml = "";
    if (!total) {
      body = ctEmpty(
        mode === "customer" ? "No customers yet" : mode === "supplier" ? "No suppliers yet" : mode === "archived" ? "No archived contacts" : "No contacts yet",
        mode === "archived" ? "Archived contacts appear here and can be restored." : "Add a contact to use on invoices, bills and quotes.",
        mode === "archived" ? "" : '<button type="button" class="btn primary" data-ct-act="new" data-type="' + defaultType + '">+ New</button>'
      );
    } else if (q && !list.length) {
      body = ctEmpty("No contacts match your search", "Try a different name, email or phone, or clear the search.");
    } else {
      const selCount = __ctSelected.size;
      selBarHtml =
        '<div class="crm-selection-bar' + (selCount ? " is-open" : "") + '" id="ctSelBar" aria-hidden="' + (selCount ? "false" : "true") + '">' +
        '<span class="crm-sel-count" id="ctSelCount">' + selCount + (selCount === 1 ? " contact selected" : " contacts selected") + "</span>" +
        (mode !== "archived"
          ? '<button type="button" class="crm-sel-btn" id="ctSelEdit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg><span>Edit</span></button>' +
            '<button type="button" class="crm-sel-btn" id="ctSelArchive"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/></svg><span>Archive</span></button>' +
            '<button type="button" class="crm-sel-btn" data-ct-act="add-to-group"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg><span>Add to group</span></button>'
          : '<button type="button" class="crm-sel-btn" id="ctSelRestore"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg><span>Restore</span></button>') +
        '<button type="button" class="crm-sel-close" id="ctSelClose" title="Clear selection" aria-label="Clear selection"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>' +
        "</div>";
      const allChecked = list.length > 0 && list.every((r) => __ctSelected.has(String(r.id)));
      const head = '<th class="crm-chk-col"><input type="checkbox" id="ctSelectAll" aria-label="Select all contacts"' + (allChecked ? " checked" : "") + "></th>" +
        ctSortHead(page, [
          ["name", "Contact", false],
          ["", "Email", false],
          ["", "Phone", false],
          ["", "Role", false],
          ["you_owe", "You owe", true],
          ["they_owe", "They owe", true],
        ]);
      const rowsHtml = list.map((r) => {
        const checked = __ctSelected.has(String(r.id)) ? " checked" : "";
        const pencilBtn = (field, label) =>
          mode === "archived" ? "" :
          '<button type="button" class="crm-inline-edit-btn" data-ct-inline-id="' + r.id + '" data-ct-inline-field="' + field + '" data-ct-inline-label="' + ctEsc(label) + '" title="Edit ' + ctEsc(label.toLowerCase()) + '" aria-label="Edit ' + ctEsc(label.toLowerCase()) + '">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg></button>';
        const emailHtml = r.email ? '<a class="crm-chip-email" href="mailto:' + ctEsc(r.email) + '">' + ctEsc(r.email) + "</a>" : '<span class="crm-cell-empty">—</span>';
        const phVal = r.phone || r.mobile || "";
        const phoneHtml = phVal ? '<a class="crm-cell-phone" href="tel:' + ctEsc(phVal) + '">' + ctEsc(phVal) + "</a>" : '<span class="crm-cell-empty">—</span>';
        const roles = (r.roles || []).map((x) => ctBadge(x === "customer" ? "Customer" : "Supplier", x === "customer" ? "" : "draft")).join(" ") || '<span class="crm-cell-empty">—</span>';
        const overdue = Number(r.overdue || 0) > 0 ? ' <span style="color:#dc2626;font-size:11.5px;font-weight:600;">(Overdue ' + ctMoneyText(r.overdue, client) + ")</span>" : "";
        return '<tr><td class="crm-chk-col"><input type="checkbox" data-ct-check="' + r.id + '"' + checked + ' aria-label="Select ' + ctEsc(r.name) + '"></td>' +
          '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val"><button type="button" class="crm-cell-name" data-ct-act="open" data-id="' + r.id + '">' + ctEsc(r.name) + "</button></span>" + pencilBtn("name", "Contact name") + "</div></td>" +
          '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val">' + emailHtml + "</span>" + pencilBtn("email", "Email") + "</div></td>" +
          '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val">' + phoneHtml + "</span>" + pencilBtn("phone", "Phone") + "</div></td>" +
          "<td>" + roles + "</td>" +
          '<td class="num">' + (Number(r.you_owe || 0) ? ctMoneyText(r.you_owe, client) : '<span class="crm-cell-empty">—</span>') + "</td>" +
          '<td class="num">' + (Number(r.they_owe || 0) ? ctMoneyText(r.they_owe, client) : '<span class="crm-cell-empty">—</span>') + overdue + "</td></tr>";
      }).join("");
      body = selBarHtml + '<div class="crm-grid-wrap"><table class="crm-grid-table"><thead><tr>' + head + "</tr></thead><tbody>" + rowsHtml + "</tbody></table></div>";
    }
    const activeTabId = mode === "customer" ? "customers" : mode === "supplier" ? "suppliers" : mode === "archived" ? "contacts_archived" : "contacts_all";
    const headingTitle = ctActiveSection() === "contacts" ? "Contacts" : title;
    const sec = ctActiveSection();
    const parentLabel = sec === "sales" ? "Sales" : sec === "purchases" ? "Purchases" : "CRM";
    const parentJump = sec === "sales" ? "invoices" : sec === "purchases" ? "bills" : "crm_overview";
    const countWord = mode === "customer" ? (list.length === 1 ? "customer" : "customers") : mode === "supplier" ? (list.length === 1 ? "supplier" : "suppliers") : (list.length === 1 ? "contact" : "contacts");
    let rendered = window.jbPdShell.render({
      parent: parentLabel,
      parentJump,
      title: headingTitle,
      searchId: "ctTopSearch_" + page,
      searchPlaceholder: "Search " + headingTitle,
      searchValue: q,
      splitBtn,
      countText: list.length + " " + countWord,
      refreshId: "ctDirRefresh",
      moreHtml,
      condBarHtml: ctSectionTabs(activeTabId),
      bodyHtml: body,
    });
    rendered = rendered.replace('id="ctTopSearch_' + page + '"', 'id="ctTopSearch_' + page + '" data-ct-search="' + ctEsc(page) + '"');
    document.getElementById("main").innerHTML = '<div class="ios-sales ios-contacts">' + rendered + '</div>';
    window.jbPdShell.wire(() => render());
    wireContactsCommon(page);
    document.querySelectorAll("#main [data-ct-nav-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (typeof selectTab === "function") selectTab(btn.dataset.ctNavTab, "contacts");
      });
    });
    const ctMap = new Map(list.map((r) => [String(r.id), r]));
    const ctSelBar = document.getElementById("ctSelBar");
    const ctSelCountEl = document.getElementById("ctSelCount");
    const ctCheckAll = document.getElementById("ctSelectAll");
    const ctVisible = new Set(list.map((r) => String(r.id)));
    [...__ctSelected].forEach((id) => { if (!ctVisible.has(String(id))) __ctSelected.delete(String(id)); });
    function syncCtSelectionUi() {
      const n = __ctSelected.size;
      if (ctSelBar) {
        ctSelBar.classList.toggle("is-open", n > 0);
        ctSelBar.setAttribute("aria-hidden", String(n === 0));
      }
      if (ctSelCountEl && n > 0) ctSelCountEl.textContent = n + (n === 1 ? " contact selected" : " contacts selected");
      if (ctCheckAll) {
        ctCheckAll.checked = list.length > 0 && n === list.length;
        ctCheckAll.indeterminate = n > 0 && n < list.length;
      }
      const addGrpBtn = document.querySelector('#ctCustomerMoreMenu [data-ct-act="add-to-group"]');
      const mergeBtn = document.querySelector('#ctCustomerMoreMenu [data-ct-act="merge-selected"]');
      if (addGrpBtn) addGrpBtn.disabled = n === 0;
      if (mergeBtn) mergeBtn.disabled = n !== 1;
    }
    syncCtSelectionUi();
    ctCheckAll?.addEventListener("change", (ev) => {
      const on = ev.target.checked;
      __ctSelected.clear();
      if (on) list.forEach((r) => __ctSelected.add(String(r.id)));
      document.querySelectorAll("#main [data-ct-check]").forEach((cb) => { cb.checked = on; });
      syncCtSelectionUi();
    });
    document.querySelectorAll("#main [data-ct-check]").forEach((cb) => {
      cb.addEventListener("change", () => {
        const id = String(cb.getAttribute("data-ct-check"));
        if (cb.checked) __ctSelected.add(id); else __ctSelected.delete(id);
        syncCtSelectionUi();
      });
    });
    document.getElementById("ctSelClose")?.addEventListener("click", () => {
      __ctSelected.clear();
      document.querySelectorAll("#main [data-ct-check]").forEach((cb) => { cb.checked = false; });
      syncCtSelectionUi();
    });
    document.getElementById("ctSelEdit")?.addEventListener("click", () => {
      const ids = [...__ctSelected];
      if (!ids.length) return;
      ctOpenEdit(Number(ids[0]));
    });
    document.getElementById("ctSelArchive")?.addEventListener("click", async () => {
      const ids = [...__ctSelected];
      if (!ids.length || !confirm("Archive " + ids.length + (ids.length === 1 ? " selected contact?" : " selected contacts?"))) return;
      try {
        for (const id of ids) await ctWrite("archive_contact", { client, id: Number(id) });
        __ctSelected.clear();
        ctNotice("Archived " + ids.length + (ids.length === 1 ? " contact." : " contacts."), true);
        if (typeof render === "function") render();
      } catch (e) { ctNotice(e.message || String(e), false); }
    });
    document.getElementById("ctSelRestore")?.addEventListener("click", async () => {
      const ids = [...__ctSelected];
      if (!ids.length) return;
      try {
        for (const id of ids) await ctWrite("restore_contact", { client, id: Number(id) });
        __ctSelected.clear();
        ctNotice("Restored " + ids.length + (ids.length === 1 ? " contact." : " contacts."), true);
        if (typeof render === "function") render();
      } catch (e) { ctNotice(e.message || String(e), false); }
    });
    let ctActivePop = null;
    let ctActiveCell = null;
    function closeCtInline() {
      if (ctActivePop) { ctActivePop.remove(); ctActivePop = null; }
      if (ctActiveCell) { ctActiveCell.classList.remove("is-editing"); ctActiveCell = null; }
    }
    document.querySelectorAll("[data-ct-inline-id]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        closeCtInline();
        const id = String(btn.getAttribute("data-ct-inline-id"));
        const field = btn.getAttribute("data-ct-inline-field");
        const label = btn.getAttribute("data-ct-inline-label") || field;
        const r = ctMap.get(id);
        const td = btn.closest("td.crm-inline-cell");
        if (!r || !td) return;
        ctActiveCell = td;
        td.classList.add("is-editing");
        const curVal = field === "phone" ? (r.phone || r.mobile || "") : (r[field] || "");
        const pop = document.createElement("div");
        pop.className = "crm-inline-popover";
        pop.innerHTML =
          '<div class="crm-inline-pop-body">' +
          '<label class="crm-inline-pop-label" for="ctInlineInput">Edit ' + ctEsc(label.toLowerCase()) + "</label>" +
          '<input class="crm-inline-pop-input" id="ctInlineInput" type="' + (field === "email" ? "email" : "text") + '" value="' + ctEsc(curVal) + '">' +
          "</div>" +
          '<div class="crm-inline-pop-foot">' +
          '<button type="button" class="crm-inline-pop-cancel" id="ctInlineCancel">Cancel</button>' +
          '<button type="button" class="crm-inline-pop-save" id="ctInlineSave">Save</button>' +
          "</div>";
        document.body.appendChild(pop);
        ctActivePop = pop;
        const rect = td.getBoundingClientRect();
        pop.style.left = Math.min(Math.max(8, rect.left), window.innerWidth - 310) + "px";
        pop.style.top = ((window.innerHeight - rect.bottom) < 150 ? Math.max(8, rect.top - pop.offsetHeight - 4) : rect.bottom + 2) + "px";
        const inp = pop.querySelector("#ctInlineInput");
        if (inp) { inp.focus(); inp.select(); }
        const saveBtn = pop.querySelector("#ctInlineSave");
        async function commitCt() {
          const val = String(inp?.value || "").trim();
          if (field === "name" && !val) { ctNotice("Contact name is required.", false); inp?.focus(); return; }
          saveBtn.disabled = true;
          try {
            await ctWrite("update_contact", { client, id: Number(id), [field]: val });
            closeCtInline();
            ctNotice(label + " updated.", true);
            if (typeof render === "function") render();
          } catch (e) { saveBtn.disabled = false; ctNotice(e.message || String(e), false); }
        }
        pop.querySelector("#ctInlineCancel")?.addEventListener("click", closeCtInline);
        saveBtn?.addEventListener("click", commitCt);
        inp?.addEventListener("keydown", (e) => {
          if (e.key === "Enter") { e.preventDefault(); commitCt(); }
          else if (e.key === "Escape") { e.preventDefault(); closeCtInline(); }
        });
        setTimeout(() => {
          function onOut(e) {
            if (!ctActivePop) { document.removeEventListener("mousedown", onOut); return; }
            if (e.target.closest(".crm-inline-popover") || e.target.closest("[data-ct-inline-id]")) return;
            closeCtInline();
            document.removeEventListener("mousedown", onOut);
          }
          document.addEventListener("mousedown", onOut);
        }, 0);
      });
    });
    const customerMoreBtn = document.getElementById("ctCustomerMoreBtn");
    customerMoreBtn?.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const menu = document.getElementById("ctCustomerMoreMenu");
      if (!menu) return;
      menu.hidden = !menu.hidden;
      customerMoreBtn.setAttribute("aria-expanded", String(!menu.hidden));
    });
  }

  async function renderContactGroups(client) {
    const groups = await ctApi("list_contact_groups", { client }).catch(() => []);
    const q = __ctSearch.contact_groups || "";
    let list = (groups || []).filter((g) => ctMatches([g.name, ...(g.members || []).map((m) => m.name)], q));
    list = ctSortRows("contact_groups", list, (g, k) => k === "members" ? (g.members || []).length : String(g.name || ""));
    const titleActs = '<button type="button" class="btn primary" data-crud="new-group">+ New</button>';
    const filters = ctFilters("contact_groups", "", "Search groups or members", list.length, (groups || []).length);
    let body;
    if (!(groups || []).length) {
      body = ctEmpty("No groups yet", "Groups help you email or report on a set of contacts.", titleActs);
    } else {
      const head = ctSortHead("contact_groups", [["name", "Group", false], ["members", "Members", false], ["", "", false]]);
      const rowsHtml = list.map((g) => {
        const members = (g.members || []).map((m) => m.name).join(", ") || "--";
        return "<tr><td><strong style=\"color:#0b72b9;\">" + ctEsc(g.name) + "</strong></td><td>" + ctEsc(members) + '</td><td class="num">' + (g.members || []).length + "</td></tr>";
      }).join("");
      body = '<div class="crm-grid-wrap"><table class="crm-grid-table"><thead><tr>' + head + "</tr></thead><tbody>" + rowsHtml + "</tbody></table></div>";
    }
    const headingTitle = ctActiveSection() === "contacts" ? "Contacts" : "Groups";
    let grpRendered = window.jbPdShell.render({
      parent: "CRM",
      parentJump: "crm_overview",
      title: headingTitle,
      searchId: "ctTopSearch_contact_groups",
      searchPlaceholder: "Search Groups",
      searchValue: q,
      splitBtn: { label: "+ Group", attrs: 'data-crud="new-group"' },
      countText: list.length + (list.length === 1 ? " group" : " groups"),
      refreshId: "ctGrpRefresh",
      condBarHtml: ctSectionTabs("contact_groups"),
      bodyHtml: body,
    });
    grpRendered = grpRendered.replace('id="ctTopSearch_contact_groups"', 'id="ctTopSearch_contact_groups" data-ct-search="contact_groups"');
    document.getElementById("main").innerHTML = '<div class="ios-sales ios-contacts">' + grpRendered + '</div>';
    window.jbPdShell.wire(() => render());
    wireContactsCommon("contact_groups");
    document.querySelectorAll("#main [data-ct-nav-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (typeof selectTab === "function") selectTab(btn.dataset.ctNavTab, "contacts");
      });
    });
  }

  async function renderContactDetail(client) {
    const id = __ctDetailId || Number(sessionStorage.getItem("jb_ct_detail") || 0);
    if (!id) {
      document.getElementById("main").innerHTML = ctShell("Contact", ctEmpty("Choose a contact", "Open a contact from the directory."), "");
      return;
    }
    sessionStorage.setItem("jb_ct_detail", String(id));
    __ctDetailId = id;
    let c;
    try { c = await ctApi("get_contact", { client, id, as_of: ctToday() }); }
    catch (e) {
      document.getElementById("main").innerHTML = ctShell("Contact", ctEmpty("Could not open contact", e.message || String(e)), "");
      return;
    }

    const C = window.JBCrm;
    let crmTimeline = [];
    let crmDeals = [];
    let projects = [];
    let companyPeople = [];
    if (C) {
      try {
        [crmTimeline, crmDeals, projects, companyPeople] = await Promise.all([
          C.api("crm_get_timeline", { client, contact_id: c.id }).catch(() => []),
          C.api("crm_list_deals", { client, contact_id: c.id }).catch(() => []),
          ctApi("list_projects", { client }).then((arr) => (arr || []).filter((p) => Number(p.contact_id) === Number(c.id))).catch(() => []),
          C.api("crm_list_company_people", { client, contact_id: c.id }).catch(() => []),
        ]);
      } catch {}
    }

    if (!["overview", "activity", "details", "financial"].includes(__ctDetailTab)) __ctDetailTab = "overview";

    const person = c.primary_person || [c.primary_first, c.primary_last].filter(Boolean).join(" ");
    const bill = c.billing_address || {};
    const billLine = [bill.attention, bill.street, bill.city, bill.postal, bill.country].filter(Boolean).join(", ");
    const act = c.activity || {};
    const docs = [];
    for (const d of act.invoices || []) docs.push({ ...d, label: d.kind === "bill" ? "Bill" : "Invoice" });
    for (const q of act.quotes || []) docs.push({ kind: "quote", label: "Quote", number: q.number, date: q.date, status: q.status, total: null, outstanding: null });
    for (const p of act.purchase_orders || []) docs.push({ kind: "po", label: "Purchase order", number: p.number, date: p.date, status: p.status, total: null, outstanding: null });
    for (const n of act.credit_notes || []) docs.push({ kind: "credit_note", label: "Credit note", number: n.number, date: n.date, status: n.status, total: null, outstanding: null });
    docs.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));

    const openTasks = crmTimeline.filter((t) => t.kind === "activity" && t.subtype === "task" && !t.is_done);
    const rolesHtml = (c.roles || [c.type]).filter(Boolean).map((r) => ctBadge(r, r === "customer" ? "paid" : "draft")).join(" ");
    const lcHtml = C ? C.lifecycleBadge(c.lifecycle_stage || "lead") : "";

    const balanceCards =
      '<div class="ct-balance-cards" style="margin-bottom:14px;">' +
      '<article class="ios-card"><h3>They owe</h3><strong>' + ctMoneyText(c.they_owe, client) + "</strong>" +
      (Number(c.overdue || 0) > 0 ? "<p>" + ctBadge("Overdue " + ctMoneyText(c.overdue, client), "overdue") + "</p>" : '<p class="ios-note">Invoices owed to you</p>') +
      "</article>" +
      '<article class="ios-card"><h3>You owe</h3><strong>' + ctMoneyText(c.you_owe, client) + '</strong><p class="ios-note">Bills you need to pay</p></article>' +
      (c.sales_defaults && c.sales_defaults.credit_limit != null
        ? '<article class="ios-card"><h3>Credit limit</h3><strong>' + ctMoneyText(c.sales_defaults.credit_limit, client) + '</strong><p class="ios-note">' +
          (c.sales_defaults.block_on_credit_limit ? "Blocking new invoices when reached" : "Warning only") + "</p></article>"
        : "") +
      "</div>";

    let centerBody = "";
    if (__ctDetailTab === "overview") {
      centerBody =
        balanceCards +
        (C ? C.renderActivityComposer({ contact_id: c.id }, "note") : "") +
        '<h3 style="margin:6px 0 10px;font-size:14px;font-weight:700;">Recent Interactions</h3>' +
        (C ? C.renderTimeline(crmTimeline.slice(0, 6), "all") : "");
    } else if (__ctDetailTab === "activity") {
      centerBody =
        (C ? C.renderActivityComposer({ contact_id: c.id }, "note") : "") +
        (C ? C.renderTimeline(crmTimeline, "all") : "") +
        (docs.length
          ? '<h3 style="margin:16px 0 10px;font-size:14px;font-weight:700;">Accounting Documents</h3>' +
            '<div class="ios-table-wrap ios-inv-table"><table><thead><tr><th>Type</th><th>Number</th><th>Date</th><th>Status</th><th class="num">Total</th><th class="num">Outstanding</th></tr></thead><tbody>' +
            docs.map((d) => "<tr><td>" + ctEsc(d.label) + "</td><td><strong>" + ctEsc(d.number) + "</strong></td><td>" + ctEsc(d.date || "—") + "</td><td>" + ctBadge(d.status || "—", d.status === "draft" ? "draft" : "") + '</td><td class="num">' + (d.total != null ? ctMoneyText(d.total, client) : "—") + '</td><td class="num">' + (d.outstanding != null ? ctMoneyText(d.outstanding, client) : "—") + "</td></tr>").join("") +
            "</tbody></table></div>"
          : "");
    } else if (__ctDetailTab === "details") {
      const groups = (c.groups || []).map((g) => g.name).join(", ") || "—";
      centerBody = '<div class="ios-card"><div class="ios-card-b ct-detail-grid">' +
        "<div><h3>People</h3><p>" + ctEsc(person || "—") + "</p><p>" + ctEsc(c.primary_email || c.email || "—") + "</p><p>" + ctEsc(c.phone || c.mobile || "—") + "</p></div>" +
        "<div><h3>Addresses</h3><p><strong>Billing</strong><br>" + ctEsc(billLine || "—") + "</p></div>" +
        "<div><h3>Other</h3><p>Website: " + ctEsc(c.website || "—") + "</p><p>BRN: " + ctEsc(c.business_reg_number || "—") + "</p><p>Groups: " + ctEsc(groups) + "</p></div>" +
        "<div><h3>Notes</h3><p>" + ctEsc(c.notes || "—") + "</p></div>" +
        "</div></div>";
    } else {
      const sd = c.sales_defaults || {};
      const pd = c.purchase_defaults || {};
      centerBody = '<div class="ios-card"><div class="ios-card-b ct-detail-grid">' +
        "<div><h3>Bank</h3><p>" + ctEsc(c.bank_account_name || "—") + "</p><p>" + ctEsc(c.bank_account_number || "—") + "</p><p>" + ctEsc(c.bank_details || "") + "</p></div>" +
        "<div><h3>Tax and currency</h3><p>Tax ID: " + ctEsc(c.tax_id || "—") + "</p><p>Currency: " + ctEsc(c.currency || ctCurrency(client)) + "</p></div>" +
        "<div><h3>Sales defaults</h3><p>Account: " + ctEsc(sd.account || "—") + "</p><p>Due days: " + ctEsc(sd.due_days ?? "—") + "</p><p>Discount: " + ctEsc(sd.discount_pct ?? 0) + "%</p><p>Credit limit: " + (sd.credit_limit != null ? ctMoneyText(sd.credit_limit, client) : "—") + "</p></div>" +
        "<div><h3>Purchase defaults</h3><p>Account: " + ctEsc(pd.account || "—") + "</p><p>Due days: " + ctEsc(pd.due_days ?? "—") + "</p></div>" +
        "</div></div>";
    }

    const people = c.people || [];
    const html =
      '<div class="crm-rec-grid">' +
      '<div class="crm-rec-col">' +
      '<div class="crm-rec-card">' +
      '<div class="crm-rec-back-row">' +
      '<button type="button" class="crm-back-link" id="ctBackToList">&lsaquo; Companies</button>' +
      '<div class="ios-popover"><button type="button" class="btn" style="padding:4px 10px;font-size:12px;" id="ctNewBtn" aria-haspopup="menu" aria-expanded="false">Actions ▾</button>' +
      '<div class="ios-popover-menu" id="ctNewMenu" role="menu" hidden>' +
      '<button type="button" role="menuitem" data-ct-act="edit" data-id="' + c.id + '">Edit contact</button>' +
      (c.archived
        ? '<button type="button" role="menuitem" data-ct-act="restore" data-id="' + c.id + '">Restore</button>'
        : '<button type="button" role="menuitem" data-ct-act="archive" data-id="' + c.id + '">Archive</button>') +
      '<button type="button" role="menuitem" data-ct-act="merge" data-id="' + c.id + '">Merge</button>' +
      '<button type="button" role="menuitem" data-jump="new_invoice">New Invoice</button>' +
      '<button type="button" role="menuitem" data-jump="new_bill">New Bill</button>' +
      '<button type="button" role="menuitem" data-jump="new_quote">New Quote</button>' +
      '<button type="button" role="menuitem" data-jump="new_po">New Purchase order</button>' +
      "</div></div></div>" +

      '<div class="crm-rec-identity"><span class="crm-avatar lg">' + ctEsc(C ? C.initials(c.name) : String(c.name || "?").slice(0, 2).toUpperCase()) + "</span><div>" +
      "<h1>" + ctEsc(c.name) + "</h1>" +
      '<div class="crm-rec-identity-sub">' + ctEsc(person || c.email || c.phone || "Company / Contact") + "</div>" +
      '<div style="margin-top:6px;display:flex;gap:5px;flex-wrap:wrap;">' + lcHtml + " " + rolesHtml + (c.archived ? " " + ctBadge("Archived", "draft") : "") + "</div>" +
      "</div></div>" +

      (C ? C.renderQuickActions({ contact_id: c.id }) : "") +
      "</div>" +

      '<div class="crm-rec-card">' +
      '<div class="crm-acc-head"><h3>Key CRM Information</h3></div>' +
      '<form class="crm-kv-form" id="ctCrmKeyForm">' +
      '<div class="crm-kv-field"><label>Lifecycle stage</label><select name="lifecycle_stage">' +
      Object.entries(C ? C.LIFECYCLE_META : { lead: { label: "Lead" }, opportunity: { label: "Opportunity" }, customer: { label: "Customer" } }).map(([k, v]) =>
        '<option value="' + k + '"' + ((c.lifecycle_stage || "lead") === k ? " selected" : "") + ">" + ctEsc(v.label) + "</option>"
      ).join("") + "</select></div>" +
      '<div class="crm-kv-field"><label>Lead status</label><input name="lead_status" value="' + ctEsc(c.lead_status || "") + '" placeholder="e.g. Active, Nurture"></div>' +
      '<div class="crm-kv-field"><label>Industry</label><input name="industry" value="' + ctEsc(c.industry || "") + '" placeholder="e.g. Logistics, Finance"></div>' +
      '<div class="crm-kv-field"><label>Source</label><input name="source" value="' + ctEsc(c.source || "") + '" placeholder="e.g. Referral, Website"></div>' +
      '<div class="crm-kv-field"><label>Owner</label><input name="owner_user_id" value="' + ctEsc(c.owner_user_id || "") + '" placeholder="e.g. Edwin"></div>' +
      '<div class="crm-kv-field"><label>Website</label><input name="website" value="' + ctEsc(c.website || "") + '" placeholder="https://..."></div>' +
      '<div class="crm-kv-field"><label>Email</label><input value="' + ctEsc(c.email || "—") + '" disabled></div>' +
      '<div class="crm-kv-field"><label>Phone</label><input value="' + ctEsc(c.phone || c.mobile || "—") + '" disabled></div>' +
      '<button type="submit" class="btn primary" style="margin-top:4px;">Save CRM info</button>' +
      "</form></div></div>" +

      '<div class="crm-rec-col">' +
      '<div class="crm-rec-card">' +
      '<div class="crm-rec-tabs">' +
      [["overview", "Overview"], ["activity", "Activities"], ["details", "Contact details"], ["financial", "Financial details"]].map(([id2, label]) =>
        '<button type="button" class="crm-rec-tab' + (__ctDetailTab === id2 ? " on" : "") + '" data-ct-detail-tab="' + id2 + '">' + ctEsc(label) + "</button>"
      ).join("") +
      "</div>" +
      centerBody +
      "</div></div>" +

      '<div class="crm-rec-col">' +
      '<div class="crm-assoc-card"><div class="crm-assoc-head"><h3>Deals (' + crmDeals.length + ')</h3><button type="button" class="crm-assoc-add" id="ctAddDealBtn">+ Add deal</button></div>' +
      (crmDeals.length
        ? crmDeals.map((d) =>
            '<div class="crm-assoc-item"><button type="button" class="crm-link" data-crm-open-deal="' + d.id + '">' + ctEsc(d.name) + "</button>" +
            '<div style="font-size:12px;color:#4b5563;margin-top:3px;">' + (C ? C.money(d.amount, d.currency) : d.amount) + " · " + ctEsc(d.stage_name) + "</div></div>"
          ).join("")
        : '<div class="crm-assoc-empty">No deals linked yet.</div>') +
      "</div>" +

      '<div class="crm-assoc-card"><div class="crm-assoc-head"><h3>People (' + companyPeople.length + ')</h3><button type="button" class="crm-assoc-add" id="ctAddPersonBtn">+ Add person</button></div>' +
      (companyPeople.length
        ? companyPeople.map((p) => {
            const fullName = [p.first_name, p.last_name].filter(Boolean).join(" ") || "Contact person";
            return '<div class="crm-assoc-item">' +
              '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">' +
                '<div><strong>' + ctEsc(fullName) + '</strong>' +
                  (p.is_primary ? ' ' + ctBadge("Primary", "") : '') +
                  (p.role ? ' ' + (C ? C.pill(p.role, "blue") : ctBadge(p.role, "draft")) : '') +
                  (p.job_title ? '<div style="font-size:11.5px;color:#4b5563;">' + ctEsc(p.job_title) + '</div>' : '') +
                  '<div style="font-size:11.5px;color:#6b7280;margin-top:2px;">' + ctEsc([p.email, p.phone || p.mobile].filter(Boolean).join(" · ") || "--") + '</div>' +
                '</div>' +
                '<div style="display:flex;gap:4px;flex-shrink:0;">' +
                  '<button type="button" class="btn small" data-ct-edit-person="' + p.id + '" style="padding:2px 7px;font-size:11px;">Edit</button>' +
                  '<button type="button" data-ct-del-person="' + p.id + '" title="Remove" style="border:0;background:transparent;color:#dc2626;cursor:pointer;font-size:13px;padding:2px 4px;">✕</button>' +
                '</div>' +
              '</div></div>';
          }).join("")
        : '<div class="crm-assoc-empty">No individual contacts yet. Click <strong>+ Add person</strong> to add decision makers, finance, or billing contacts.</div>') +
      "</div>" +

      '<div class="crm-assoc-card"><div class="crm-assoc-head"><h3>Quotes &amp; Invoices (' + docs.length + ')</h3><button type="button" class="crm-assoc-add" data-jump="new_quote">+ Quote</button></div>' +
      (docs.length
        ? docs.slice(0, 5).map((d) =>
            '<div class="crm-assoc-item"><div style="display:flex;justify-content:space-between;align-items:center;"><strong>' + ctEsc(d.number) + "</strong>" + ctBadge(d.status || "—", d.status === "draft" ? "draft" : "") + '</div><div style="font-size:11.5px;color:#6b7280;">' + ctEsc(d.label) + " · " + ctEsc(d.date || "—") + "</div></div>"
          ).join("")
        : '<div class="crm-assoc-empty">No quotes or invoices yet.</div>') +
      "</div>" +

      '<div class="crm-assoc-card"><div class="crm-assoc-head"><h3>Projects (' + projects.length + ')</h3></div>' +
      (projects.length
        ? projects.map((pr) =>
            '<div class="crm-assoc-item"><strong>' + ctEsc(pr.name) + '</strong><div style="font-size:11.5px;color:#6b7280;">' + ctEsc(pr.status || "in_progress") + "</div></div>"
          ).join("")
        : '<div class="crm-assoc-empty">No linked projects.</div>') +
      "</div>" +

      '<div class="crm-assoc-card"><div class="crm-assoc-head"><h3>Upcoming Tasks (' + openTasks.length + ')</h3><button type="button" class="crm-assoc-add" data-crm-qa="task" data-contact-id="' + c.id + '">+ Add</button></div>' +
      (openTasks.length
        ? openTasks.map((t) =>
            '<div class="crm-assoc-item"><label style="display:flex;align-items:flex-start;gap:7px;cursor:pointer;"><input type="checkbox" data-crm-act-toggle="' + t.id + '" style="margin-top:2px;"><div><strong>' + ctEsc(t.title) + '</strong><div style="font-size:11.5px;color:#6b7280;">Due ' + ctEsc(C ? C.fmtDate(t.due_at) : (t.due_at || "—")) + "</div></div></label></div>"
          ).join("")
        : '<div class="crm-assoc-empty">No open tasks.</div>') +
      "</div></div></div>";

    document.getElementById("main").innerHTML = html;
    wireContactsCommon("contact_detail");

    document.getElementById("ctBackToList")?.addEventListener("click", () => {
      if (typeof selectTab === "function") selectTab("crm_companies", "crm_companies");
    });
    document.getElementById("ctAddDealBtn")?.addEventListener("click", () => {
      if (C) C.openDealModal(null, { contact_id: c.id });
    });
    const openPersonDrawer = (personObj = null) => {
      const isEdit = Boolean(personObj && personObj.id);
      const pHtml =
        '<form id="ctCompanyPersonForm" class="crm-drawer-form"><div class="crm-drawer-body">' +
        '<div class="crm-drawer-card"><div class="crm-drawer-sec-h">Person Details</div><div class="crm-form-grid">' +
          '<div class="crm-form-field"><label>First Name *</label><input name="first_name" required value="' + ctEsc(personObj?.first_name || "") + '" placeholder="e.g. Emily"></div>' +
          '<div class="crm-form-field"><label>Last Name</label><input name="last_name" value="' + ctEsc(personObj?.last_name || "") + '" placeholder="e.g. Chan"></div>' +
          '<div class="crm-form-field"><label>Job Title</label><input name="job_title" value="' + ctEsc(personObj?.job_title || "") + '" placeholder="e.g. Finance Director"></div>' +
          '<div class="crm-form-field"><label>Role</label><select name="role">' +
          ["", "Decision Maker", "Champion", "Finance / Billing", "Technical", "Stakeholder", "General"].map((r) =>
            '<option value="' + ctEsc(r) + '"' + ((personObj?.role || "") === r ? ' selected' : '') + '>' + (r || "— Select role —") + '</option>'
          ).join('') + '</select></div>' +
          '<label class="crm-cf-check" style="grid-column:1/-1;display:flex;align-items:center;gap:8px;cursor:pointer;">' +
            '<input type="checkbox" name="is_primary" value="1"' + (personObj?.is_primary ? ' checked' : '') + ' style="width:15px;height:15px;">' +
            '<span>Set as Primary Contact for ' + ctEsc(c.name) + '</span>' +
          '</label>' +
        '</div></div>' +
        '<div class="crm-drawer-card"><div class="crm-drawer-sec-h">Contact Info</div><div class="crm-form-grid">' +
          '<div class="crm-form-field full"><label>Email</label><input name="email" type="email" value="' + ctEsc(personObj?.email || "") + '" placeholder="emily@company.hk"></div>' +
          '<div class="crm-form-field"><label>Phone</label><input name="phone" value="' + ctEsc(personObj?.phone || "") + '" placeholder="+852 2123 4567"></div>' +
          '<div class="crm-form-field"><label>Mobile / WhatsApp</label><input name="mobile" value="' + ctEsc(personObj?.mobile || "") + '" placeholder="+852 9123 4567"></div>' +
        '</div></div>' +
        '<div class="crm-drawer-card"><div class="crm-drawer-sec-h">Notes</div><div class="crm-form-grid">' +
          '<div class="crm-form-field full"><label>Notes</label><textarea name="notes" rows="3" placeholder="Preferences, background...">' + ctEsc(personObj?.notes || "") + '</textarea></div>' +
        '</div></div></div>' +
        '<div class="crm-drawer-foot"><button type="button" class="btn" id="ctPersonCancel">Cancel</button><button type="submit" class="btn primary">' + (isEdit ? "Save Person" : "Add Person") + '</button></div></form>';
      ctOpenDrawer(isEdit ? "Edit Person" : "Add Person to " + c.name, pHtml);
      setTimeout(() => document.querySelector('#ctCompanyPersonForm input[name="first_name"]')?.focus(), 120);
      document.getElementById("ctPersonCancel")?.addEventListener("click", ctCloseDrawer);
      document.getElementById("ctCompanyPersonForm")?.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.target);
        try {
          await ctWrite("crm_save_company_person", {
            client,
            contact_id: c.id,
            id: isEdit ? personObj.id : undefined,
            first_name: fd.get("first_name"),
            last_name: fd.get("last_name"),
            job_title: fd.get("job_title"),
            role: fd.get("role"),
            email: fd.get("email"),
            phone: fd.get("phone"),
            mobile: fd.get("mobile"),
            is_primary: Boolean(fd.get("is_primary")),
            notes: fd.get("notes"),
          });
          ctCloseDrawer();
          ctNotice(isEdit ? "Person updated." : "Person added.", true);
          if (typeof render === "function") render();
        } catch (e) { ctNotice(e.message || String(e), false); }
      });
    };
    document.getElementById("ctAddPersonBtn")?.addEventListener("click", () => openPersonDrawer(null));
    document.querySelectorAll("[data-ct-edit-person]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = companyPeople.find((x) => String(x.id) === String(btn.dataset.ctEditPerson));
        if (p) openPersonDrawer(p);
      });
    });
    document.querySelectorAll("[data-ct-del-person]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!confirm("Remove this person from " + c.name + "?")) return;
        try {
          await ctWrite("crm_delete_company_person", { client, id: Number(btn.dataset.ctDelPerson) });
          ctNotice("Person removed.", true);
          if (typeof render === "function") render();
        } catch (e) { ctNotice(e.message || String(e), false); }
      });
    });
    document.getElementById("ctCrmKeyForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (!C) return;
      const fd = new FormData(ev.target);
      try {
        await C.write("crm_update_contact_crm", {
          client,
          id: c.id,
          lifecycle_stage: fd.get("lifecycle_stage"),
          lead_status: fd.get("lead_status"),
          industry: fd.get("industry"),
          source: fd.get("source"),
          owner_user_id: fd.get("owner_user_id"),
          website: fd.get("website"),
        });
        ctNotice("CRM details saved.", true);
        if (typeof render === "function") render();
      } catch (e) { ctNotice(e.message || String(e), false); }
    });

    const btn = document.getElementById("ctNewBtn");
    const menu = document.getElementById("ctNewMenu");
    btn?.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (!menu) return;
      menu.hidden = !menu.hidden;
      btn.setAttribute("aria-expanded", String(!menu.hidden));
    });
  }

  function wireContactsCommon(page) {
    document.querySelectorAll("#main [data-ct-sort]").forEach((b) => {
      b.addEventListener("click", () => {
        const key = b.getAttribute("data-key");
        const p = b.getAttribute("data-ct-sort");
        if (__ctSort[p]?.key === key) __ctSort[p].dir = __ctSort[p].dir === "asc" ? "desc" : "asc";
        else __ctSort[p] = { key, dir: "asc" };
        if (typeof render === "function") render().then(() => document.querySelector('#main [data-ct-sort][data-key="' + key + '"]')?.focus());
      });
    });
    document.querySelectorAll("#main [data-ct-search]").forEach((inp) => {
      inp.addEventListener("input", () => {
        __ctSearch[inp.getAttribute("data-ct-search")] = inp.value || "";
        if (typeof render === "function") render();
      });
    });
    document.querySelectorAll("#main [data-ct-check]").forEach((box) => {
      box.addEventListener("change", () => {
        const id = String(box.getAttribute("data-ct-check"));
        if (box.checked) __ctSelected.add(id); else __ctSelected.delete(id);
        if (typeof render === "function") render();
      });
    });
    document.querySelectorAll("#main [data-ct-detail-tab]").forEach((b) => {
      b.addEventListener("click", () => {
        __ctDetailTab = b.getAttribute("data-ct-detail-tab") || "activity";
        if (typeof render === "function") render();
      });
    });
  }

  document.addEventListener("click", async (ev) => {
    const act = ev.target.closest("[data-ct-act]");
    if (!act) {
      if (!ev.target.closest("#ctNewMenu") && !ev.target.closest("#ctNewBtn") && !ev.target.closest("#ctCustomerMoreMenu") && !ev.target.closest("#ctCustomerMoreBtn")) {
        const m = document.getElementById("ctNewMenu");
        if (m && !m.hidden) {
          m.hidden = true;
          document.getElementById("ctNewBtn")?.setAttribute("aria-expanded", "false");
        }
        const customerMenu = document.getElementById("ctCustomerMoreMenu");
        if (customerMenu && !customerMenu.hidden) {
          customerMenu.hidden = true;
          document.getElementById("ctCustomerMoreBtn")?.setAttribute("aria-expanded", "false");
        }
      }
      return;
    }
    const customerMenu = document.getElementById("ctCustomerMoreMenu");
    if (customerMenu && act.closest("#ctCustomerMoreMenu")) {
      customerMenu.hidden = true;
      document.getElementById("ctCustomerMoreBtn")?.setAttribute("aria-expanded", "false");
    }
    const kind = act.getAttribute("data-ct-act");
    const id = act.getAttribute("data-id");
    try {
      if (kind === "new") return ctOpenNew(act.getAttribute("data-type") || "customer");
      if (kind === "edit") return ctOpenEdit(id);
      if (kind === "open") {
        __ctDetailId = Number(id);
        __ctDetailTab = "activity";
        sessionStorage.setItem("jb_ct_detail", String(id));
        if (typeof selectTab === "function") return selectTab("contact_detail");
        tab = "contact_detail";
        if (typeof render === "function") return render();
      }
      if (kind === "archive") {
        await ctWrite("archive_contact", { client: ctClient(), id: Number(id), archived: true });
        ctNotice("Contact archived.", true);
        if (typeof render === "function") render();
        return;
      }
      if (kind === "restore") {
        await ctWrite("archive_contact", { client: ctClient(), id: Number(id), archived: false });
        ctNotice("Contact restored.", true);
        if (typeof render === "function") render();
        return;
      }
      if (kind === "merge") return ctOpenMerge(id);
      if (kind === "merge-selected") {
        const ids = [...__ctSelected];
        if (ids.length !== 1) { ctNotice("Select exactly one duplicate to merge into another contact.", false); return; }
        return ctOpenMerge(ids[0]);
      }
      if (kind === "add-to-group") {
        const ids = [...__ctSelected];
        if (!ids.length) { ctNotice("Select at least one contact.", false); return; }
        return ctOpenAddToGroup(ids);
      }
    } catch (e) { ctNotice(e.message || String(e), false); }
  });

  // Lightweight styles for contact cells (reuse Sales theme colours)
  if (!document.getElementById("jb-contacts-style")) {
    const st = document.createElement("style");
    st.id = "jb-contacts-style";
    st.textContent = [
      ".ios-contacts .ct-contact-cell{display:flex;gap:10px;align-items:flex-start}",
      ".ios-contacts .ct-avatar{flex:0 0 36px;width:36px;height:36px;border-radius:50%;background:#e7f5f3;color:#0f766e;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700}",
      ".ios-contacts .ct-meta{color:var(--muted,#6b7280);font-size:12px;margin-top:2px}",
      ".ios-contacts .ct-roles{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}",
      ".ios-contacts .ct-overdue{margin-top:4px}",
      ".ios-contacts .ct-balance-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin:12px 0}",
      ".ios-contacts .ct-balance-cards .ios-card{padding:14px}",
      ".ios-contacts .ct-balance-cards h3{margin:0 0 6px;font-size:13px;color:var(--muted,#6b7280);font-weight:600}",
      ".ios-contacts .ct-balance-cards strong{font-size:22px}",
      ".ios-contacts .ct-detail-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px}",
      ".ios-contacts .ct-detail-grid h3{margin:0 0 8px;font-size:14px}",
      ".ios-contacts .ct-detail-sub{margin:0 0 8px}",
      ".ios-contacts .ct-form h3{grid-column:1/-1;margin:12px 0 0;font-size:14px}",
      ".ios-contacts .ct-check{flex-direction:row;align-items:center;gap:8px}",
      ".ios-contacts .ct-check input{width:auto}",
      ".books-dialog:has(.ct-form) .form-actions .btn,.books-dialog:has(.ct-form) .btn{border-radius:999px;font-weight:600}",
      ".books-dialog:has(.ct-form) .btn.primary{background:var(--accent,#1f6f5c);border-color:var(--accent,#1f6f5c);color:#fff}",
      ".books-dialog:has(.ct-form) .ct-check input[type=checkbox]{width:18px;height:18px;min-height:0;flex:0 0 auto;accent-color:var(--accent,#1f6f5c)}",
    ].join("");
    document.head.appendChild(st);
  }

  async function jbHandleContactsTab(client) {
    const cur = (typeof tab !== "undefined" ? tab : "");
    const section = ctActiveSection();
    // Purchases > Suppliers and Sales > Customers use the same Contacts directory.
    // Sales overview "Customers" still uses Contacts UI (shared tab id) — aligned on purpose.
    if (cur === "contacts_all") { await renderContactsDirectory(client, "all"); return true; }
    if (cur === "customers") { await renderContactsDirectory(client, "customer"); return true; }
    if (cur === "suppliers") { await renderContactsDirectory(client, "supplier"); return true; }
    if (cur === "contacts_archived") { await renderContactsDirectory(client, "archived"); return true; }
    if (cur === "contact_groups") { await renderContactGroups(client); return true; }
    if (cur === "contact_detail") { await renderContactDetail(client); return true; }
    return false;
  }
  window.jbHandleContactsTab = jbHandleContactsTab;

  function installContactsWrapper() {
    if (typeof booksHandleTab !== "function") return false;
    if (booksHandleTab.__jbContactsWrapper) return true;
    const prev = booksHandleTab;
    const wrapped = async function booksHandleTabContacts(client) {
      try {
        const pageTitleEl = document.getElementById("pageTitle");
        if (pageTitleEl && CT_TABS.has(tab)) { pageTitleEl.hidden = true; pageTitleEl.textContent = ""; }
        const filters = document.querySelector(".page-filters");
        if (filters && CT_TABS.has(tab)) filters.style.display = "none";
        const handled = await jbHandleContactsTab(client);
        if (handled) return true;
      } catch (e) {
        console.error(e);
        ctNotice(e.message || String(e), false);
        return true;
      }
      return prev(client);
    };
    wrapped.__jbContactsWrapper = true;
    booksHandleTab = wrapped;
    return true;
  }
  const _waitCt = setInterval(() => {
    if (installContactsWrapper()) clearInterval(_waitCt);
  }, 30);
  setTimeout(() => clearInterval(_waitCt), 15000);

  // Override legacy global renderContactsPage so sales.js / pages.js use the new UI if they call it directly.
  window.renderContactsPage = async function renderContactsPage(client, type) {
    const mode = type === "customer" ? "customer" : type === "supplier" ? "supplier" : type === "archived" ? "archived" : "all";
    await renderContactsDirectory(client, mode);
  };
})();
