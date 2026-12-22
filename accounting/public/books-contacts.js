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
    if (section === "sales") root = '<button type="button" data-jump="sales_overview">Sales</button>';
    else if (section === "purchases") root = '<button type="button" data-jump="purchases_overview">Purchases overview</button>';
    return '<nav class="ios-crumb" aria-label="Breadcrumb">' + root + '<span class="sep">›</span><span>' + ctEsc(title) + "</span></nav>";
  }
  function ctShell(title, body, actionsHtml) {
    return '<div class="ios-sales ios-contacts"><div class="hs-page">' +
      '<div class="hs-head"><h1>' + ctEsc(title) + '</h1>' +
      (actionsHtml ? '<div class="hs-head-actions">' + actionsHtml + '</div>' : '') +
      '</div>' + body + '</div></div>';
  }
  function ctFilters(page, selectsHtml, placeholder, shown, total) {
    const q = __ctSearch[page] || "";
    const left = selectsHtml || (total != null ? '<span class="muted" style="font-size:13px;">' + total + ' items</span>' : '');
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
  function ctContactForm(c, defaultType) {
    c = c || {};
    const sd = c.sales_defaults || {};
    const pd = c.purchase_defaults || {};
    const bill = c.billing_address || {};
    const del = c.delivery_address || {};
    return '<form id="ctForm" class="form-grid ct-form">' +
      "<h3>Identity</h3>" +
      ctField("Contact name", ctInput("name", c.name || "", "required")) +
      ctField("Type", ctSelect("type", [{ id: "customer", label: "Customer" }, { id: "supplier", label: "Supplier" }, { id: "both", label: "Customer and supplier" }], c.type || defaultType || "customer")) +
      ctField("Account number", ctInput("account_number", c.account_number || "")) +
      ctField("Primary first name", ctInput("primary_first", c.primary_first || "")) +
      ctField("Primary last name", ctInput("primary_last", c.primary_last || "")) +
      ctField("Primary email", ctInput("primary_email", c.primary_email || "", 'type="email"')) +
      ctField("Email", ctInput("email", c.email || "", 'type="email"')) +
      ctField("Phone", ctInput("phone", c.phone || "")) +
      ctField("Mobile", ctInput("mobile", c.mobile || "")) +
      ctField("Website", ctInput("website", c.website || "")) +
      ctField("Business registration number", ctInput("business_reg_number", c.business_reg_number || "")) +
      ctField("Notes", ctTextarea("notes", c.notes || "")) +
      "<h3>Billing address</h3>" +
      ctField("Attention", ctInput("billing_attention", bill.attention || "")) +
      ctField("Street", ctInput("billing_street", bill.street || "")) +
      ctField("City", ctInput("billing_city", bill.city || "")) +
      ctField("State / region", ctInput("billing_state", bill.state || "")) +
      ctField("Postal", ctInput("billing_postal", bill.postal || "")) +
      ctField("Country", ctInput("billing_country", bill.country || "")) +
      "<h3>Delivery address</h3>" +
      ctField("Attention", ctInput("delivery_attention", del.attention || "")) +
      ctField("Street", ctInput("delivery_street", del.street || "")) +
      ctField("City", ctInput("delivery_city", del.city || "")) +
      ctField("State / region", ctInput("delivery_state", del.state || "")) +
      ctField("Postal", ctInput("delivery_postal", del.postal || "")) +
      ctField("Country", ctInput("delivery_country", del.country || "")) +
      "<h3>Financial details</h3>" +
      ctField("Bank account name", ctInput("bank_account_name", c.bank_account_name || "")) +
      ctField("Bank account number", ctInput("bank_account_number", c.bank_account_number || "")) +
      ctField("Bank details / payment ref", ctInput("bank_details", c.bank_details || "")) +
      ctField("Tax ID", ctInput("tax_id", c.tax_id || "")) +
      ctField("Currency", ctInput("currency", c.currency || "")) +
      "<h3>Sales defaults</h3>" +
      ctField("Sales account", ctInput("default_sales_account", sd.account || c.default_sales_account || "")) +
      ctField("Invoice due days", ctInput("sales_due_days", sd.due_days ?? "", 'type="number"')) +
      ctField("Amounts are", ctInput("sales_amounts_are", sd.amounts_are || "")) +
      ctField("Sales tax", ctInput("sales_tax", sd.tax || "")) +
      ctField("Discount %", ctInput("discount_pct", sd.discount_pct ?? "", 'type="number" step="0.01"')) +
      ctField("Credit limit", ctInput("credit_limit", sd.credit_limit ?? "", 'type="number" step="0.01"')) +
      '<label class="ios-field ct-check"><span>Block new invoices when credit limit is reached</span><input type="checkbox" name="block_on_credit_limit" value="1"' + (sd.block_on_credit_limit ? " checked" : "") + "></label>" +
      "<h3>Purchase defaults</h3>" +
      ctField("Purchase account", ctInput("default_purchase_account", pd.account || c.default_purchase_account || "")) +
      ctField("Bill due days", ctInput("purchase_due_days", pd.due_days ?? "", 'type="number"')) +
      ctField("Amounts are", ctInput("purchase_amounts_are", pd.amounts_are || "")) +
      ctField("Purchase tax", ctInput("purchase_tax", pd.tax || "")) +
      '<div class="form-actions"><button type="button" class="btn" data-crud-cancel="1">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>';
  }

  async function ctOpenNew(defaultType) {
    ctDialog("New contact", ctContactForm(null, defaultType), true);
    const form = document.getElementById("ctForm");
    if (!form) return;
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const payload = ctFormPayload(new FormData(form));
      if (!payload.name) { ctNotice("Enter a contact name.", false); return; }
      try {
        await ctWrite("add_contact", { client: ctClient(), ...payload });
        ctCloseDialog(); ctNotice("Contact saved.", true);
        if (typeof render === "function") render();
      } catch (e) { ctNotice(e.message || String(e), false); }
    };
  }
  async function ctOpenEdit(id) {
    let c;
    try { c = await ctApi("get_contact", { client: ctClient(), id: Number(id) }); }
    catch (e) { ctNotice(e.message || String(e), false); return; }
    ctDialog("Edit contact", ctContactForm(c, c.type), true);
    const form = document.getElementById("ctForm");
    if (!form) return;
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const payload = ctFormPayload(new FormData(form));
      try {
        await ctWrite("update_contact", { client: ctClient(), id: Number(id), ...payload });
        ctCloseDialog(); ctNotice("Contact updated.", true);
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
    const titleActs = mode === "archived" ? "" :
      '<div class="ios-popover ios-inv-new"><button type="button" class="hs-circle-btn" id="ctCustomerMoreBtn" aria-label="More contact actions" aria-haspopup="menu" aria-expanded="false">⋮</button>' +
      '<div class="ios-popover-menu" id="ctCustomerMoreMenu" role="menu" hidden>' +
      '<button type="button" role="menuitem" data-ct-act="add-to-group" ' + (__ctSelected.size ? "" : "disabled ") + '>Add to group</button>' +
      '<button type="button" role="menuitem" data-ct-act="merge-selected" ' + (__ctSelected.size === 1 ? "" : "disabled ") + '>Merge</button></div></div>' +
      '<button type="button" class="btn primary" data-ct-act="new" data-type="' + defaultType + '">+ New</button>';
    const filters = ctFilters(page, "", "Search name, email, phone or account number", list.length, total);
    let body;
    if (!total) {
      body = ctEmpty(
        mode === "customer" ? "No customers yet" : mode === "supplier" ? "No suppliers yet" : mode === "archived" ? "No archived contacts" : "No contacts yet",
        mode === "archived" ? "Archived contacts appear here and can be restored." : "Add a contact to use on invoices, bills and quotes.",
        mode === "archived" ? "" : '<button type="button" class="btn primary" data-ct-act="new" data-type="' + defaultType + '">+ New</button>'
      );
    } else if (q && !list.length) {
      body = ctEmpty("No contacts match your search", "Try a different name, email or phone, or clear the search.");
    } else {
      const allChecked = list.length > 0 && list.every((r) => __ctSelected.has(String(r.id)));
      const head = '<th class="hs-chk-col"><input type="checkbox" class="hs-chk" id="ctSelectAll" aria-label="Select all contacts"' + (allChecked ? ' checked' : '') + '></th>' +
        ctSortHead(page, [
          ["name", "Contact", false],
          ["you_owe", "You owe", true],
          ["they_owe", "They owe", true],
          ["", "", false],
        ]);
      const rowsHtml = list.map((r) => {
        const checked = __ctSelected.has(String(r.id)) ? " checked" : "";
        const overdue = Number(r.overdue || 0) > 0 ? '<div class="ct-overdue">' + ctBadge("Overdue " + ctMoneyText(r.overdue, client), "overdue") + "</div>" : "";
        let acts = '<div class="row-actions">';
        acts += '<button type="button" class="btn small" data-ct-act="open" data-id="' + r.id + '">Open</button>';
        if (mode === "archived") {
          acts += '<button type="button" class="btn small" data-ct-act="restore" data-id="' + r.id + '">Restore</button>';
        } else {
          acts += '<button type="button" class="btn small" data-ct-act="edit" data-id="' + r.id + '">Edit</button>';
          acts += '<button type="button" class="btn small" data-ct-act="archive" data-id="' + r.id + '">Archive</button>';
        }
        acts += "</div>";
        return '<tr><td class="hs-chk-col"><input type="checkbox" class="hs-chk" data-ct-check="' + r.id + '"' + checked + ' aria-label="Select ' + ctEsc(r.name) + '"></td>' +
          "<td>" + ctContactCell(r) + "</td>" +
          '<td class="num">' + (Number(r.you_owe || 0) ? ctMoneyText(r.you_owe, client) : "--") + "</td>" +
          '<td class="num">' + (Number(r.they_owe || 0) ? ctMoneyText(r.they_owe, client) : "--") + overdue + "</td>" +
          '<td class="hs-acts-col">' + acts + "</td></tr>";
      }).join("");
      body = '<div class="hs-table-wrap"><table><thead><tr>' + head + "</tr></thead><tbody>" + rowsHtml + "</tbody></table></div>";
    }
    document.getElementById("main").innerHTML = ctShell(title, filters + body, titleActs);
    wireContactsCommon(page);
    document.getElementById("ctSelectAll")?.addEventListener("change", (ev) => {
      const on = ev.target.checked;
      list.forEach((r) => { if (on) __ctSelected.add(String(r.id)); else __ctSelected.delete(String(r.id)); });
      document.querySelectorAll("#main [data-ct-check]").forEach((cb) => { cb.checked = on; });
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
      body = '<div class="hs-table-wrap"><table><thead><tr>' + head + "</tr></thead><tbody>" + rowsHtml + "</tbody></table></div>";
    }
    document.getElementById("main").innerHTML = ctShell("Groups", filters + body, titleActs);
    wireContactsCommon("contact_groups");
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
    const titleActs =
      '<button type="button" class="btn" data-ct-act="edit" data-id="' + c.id + '">Edit</button>' +
      (c.archived
        ? '<button type="button" class="btn" data-ct-act="restore" data-id="' + c.id + '">Restore</button>'
        : '<button type="button" class="btn" data-ct-act="archive" data-id="' + c.id + '">Archive</button>') +
      '<button type="button" class="btn" data-ct-act="merge" data-id="' + c.id + '">Merge</button>' +
      '<div class="ios-popover ios-inv-new"><button type="button" class="btn primary" id="ctNewBtn" aria-haspopup="menu" aria-expanded="false"><span>New</span>' + CHEVRON + "</button>" +
      '<div class="ios-popover-menu" id="ctNewMenu" role="menu" hidden>' +
      '<button type="button" role="menuitem" data-jump="new_invoice">Invoice</button>' +
      '<button type="button" role="menuitem" data-jump="new_bill">Bill</button>' +
      '<button type="button" role="menuitem" data-jump="new_quote">Quote</button>' +
      '<button type="button" role="menuitem" data-jump="new_po">Purchase order</button>' +
      "</div></div>";
    const person = c.primary_person || [c.primary_first, c.primary_last].filter(Boolean).join(" ");
    const headerBits = [
      person ? ctEsc(person) : null,
      c.email ? ctEsc(c.email) : null,
      (c.phone || c.mobile) ? ctEsc(c.phone || c.mobile) : null,
      c.archived ? ctBadge("Archived", "draft") : null,
    ].filter(Boolean).join(" · ");
    const bill = c.billing_address || {};
    const billLine = [bill.attention, bill.street, bill.city, bill.postal, bill.country].filter(Boolean).join(", ");
    const tabs = [
      ["activity", "Activity"],
      ["details", "Contact details"],
      ["financial", "Financial details"],
    ];
    const tabBar = '<div class="ios-actions ios-inv-actions ct-detail-tabs">' + tabs.map(([id2, label]) =>
      '<button type="button" class="btn' + (__ctDetailTab === id2 ? " primary" : "") + '" data-ct-detail-tab="' + id2 + '">' + label + "</button>"
    ).join("") + "</div>";
    const cards =
      '<div class="ct-balance-cards">' +
      '<article class="ios-card"><h3>They owe</h3><strong>' + ctMoneyText(c.they_owe, client) + "</strong>" +
      (Number(c.overdue || 0) > 0 ? "<p>" + ctBadge("Overdue " + ctMoneyText(c.overdue, client), "overdue") + "</p>" : "<p class=\"ios-note\">Invoices owed to you</p>") +
      "</article>" +
      '<article class="ios-card"><h3>You owe</h3><strong>' + ctMoneyText(c.you_owe, client) + "</strong><p class=\"ios-note\">Bills you need to pay</p></article>" +
      (c.sales_defaults && c.sales_defaults.credit_limit != null
        ? '<article class="ios-card"><h3>Credit limit</h3><strong>' + ctMoneyText(c.sales_defaults.credit_limit, client) + "</strong><p class=\"ios-note\">" +
          (c.sales_defaults.block_on_credit_limit ? "Blocking new invoices when reached" : "Warning only") + "</p></article>"
        : "") +
      "</div>";
    let panel = "";
    if (__ctDetailTab === "activity") {
      const act = c.activity || {};
      const docs = [];
      for (const d of act.invoices || []) docs.push({ ...d, label: d.kind === "bill" ? "Bill" : "Invoice" });
      for (const q of act.quotes || []) docs.push({ kind: "quote", label: "Quote", number: q.number, date: q.date, status: q.status, total: null, outstanding: null });
      for (const p of act.purchase_orders || []) docs.push({ kind: "po", label: "Purchase order", number: p.number, date: p.date, status: p.status, total: null, outstanding: null });
      for (const n of act.credit_notes || []) docs.push({ kind: "credit_note", label: "Credit note", number: n.number, date: n.date, status: n.status, total: null, outstanding: null });
      docs.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
      panel = cards + (docs.length
        ? '<div class="ios-table-wrap ios-inv-table"><table><thead><tr><th>Type</th><th>Number</th><th>Date</th><th>Status</th><th class="num">Total</th><th class="num">Outstanding</th></tr></thead><tbody>' +
          docs.map((d) => "<tr><td>" + ctEsc(d.label) + "</td><td><strong>" + ctEsc(d.number) + "</strong></td><td>" + ctEsc(d.date || "—") + "</td><td>" + ctBadge(d.status || "—", d.status === "draft" ? "draft" : "") + '</td><td class="num">' + (d.total != null ? ctMoneyText(d.total, client) : "—") + '</td><td class="num">' + (d.outstanding != null ? ctMoneyText(d.outstanding, client) : "—") + "</td></tr>").join("") +
          "</tbody></table></div>"
        : ctEmpty("No activity yet", "Invoices, bills, quotes and purchase orders for this contact show up here."));
    } else if (__ctDetailTab === "details") {
      const groups = (c.groups || []).map((g) => g.name).join(", ") || "—";
      panel = '<div class="ios-card"><div class="ios-card-b ct-detail-grid">' +
        "<div><h3>People</h3><p>" + ctEsc(person || "—") + "</p><p>" + ctEsc(c.primary_email || c.email || "—") + "</p><p>" + ctEsc(c.phone || c.mobile || "—") + "</p></div>" +
        "<div><h3>Addresses</h3><p><strong>Billing</strong><br>" + ctEsc(billLine || "—") + "</p></div>" +
        "<div><h3>Other</h3><p>Website: " + ctEsc(c.website || "—") + "</p><p>BRN: " + ctEsc(c.business_reg_number || "—") + "</p><p>Groups: " + ctEsc(groups) + "</p></div>" +
        "<div><h3>Notes</h3><p>" + ctEsc(c.notes || "—") + "</p></div>" +
        "</div></div>";
    } else {
      const sd = c.sales_defaults || {};
      const pd = c.purchase_defaults || {};
      panel = '<div class="ios-card"><div class="ios-card-b ct-detail-grid">' +
        "<div><h3>Bank</h3><p>" + ctEsc(c.bank_account_name || "—") + "</p><p>" + ctEsc(c.bank_account_number || "—") + "</p><p>" + ctEsc(c.bank_details || "") + "</p></div>" +
        "<div><h3>Tax and currency</h3><p>Tax ID: " + ctEsc(c.tax_id || "—") + "</p><p>Currency: " + ctEsc(c.currency || ctCurrency(client)) + "</p></div>" +
        "<div><h3>Sales defaults</h3><p>Account: " + ctEsc(sd.account || "—") + "</p><p>Due days: " + ctEsc(sd.due_days ?? "—") + "</p><p>Discount: " + ctEsc(sd.discount_pct ?? 0) + "%</p><p>Credit limit: " + (sd.credit_limit != null ? ctMoneyText(sd.credit_limit, client) : "—") + "</p></div>" +
        "<div><h3>Purchase defaults</h3><p>Account: " + ctEsc(pd.account || "—") + "</p><p>Due days: " + ctEsc(pd.due_days ?? "—") + "</p></div>" +
        "</div></div>";
    }
    const sub = '<p class="ios-note ct-detail-sub">' + headerBits + (billLine ? " · " + ctEsc(billLine) : "") + "</p>";
    document.getElementById("main").innerHTML = ctShell(c.name, sub + tabBar + panel, titleActs);
    wireContactsCommon("contact_detail");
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
