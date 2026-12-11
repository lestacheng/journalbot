
// Extra create-menu and list actions for Xero-parity pages
document.addEventListener("click", async (ev) => {
  const quoteStatus = ev.target.closest("[data-quote-status]");
  if (quoteStatus) {
    try {
      await apiWrite("update_quote_status", { client: clientId(), number: quoteStatus.dataset.quoteStatus, status: quoteStatus.dataset.status });
      showNotice(t("crud.saved"), true); render();
    } catch (e) { showNotice(e.message, false); }
    return;
  }
  const poStatus = ev.target.closest("[data-po-status]");
  if (poStatus) {
    try {
      await apiWrite("update_purchase_order_status", { client: clientId(), number: poStatus.dataset.poStatus, status: poStatus.dataset.status });
      showNotice(t("crud.saved"), true); render();
    } catch (e) { showNotice(e.message, false); }
    return;
  }
  const issueCn = ev.target.closest("[data-issue-cn]");
  if (issueCn) {
    try {
      await apiWrite("issue_credit_note", { client: clientId(), number: issueCn.dataset.issueCn, kind: issueCn.dataset.kind });
      showNotice(t("crud.saved"), true); render();
    } catch (e) { showNotice(e.message, false); }
    return;
  }
  const arch = ev.target.closest("[data-archive-contact]");
  if (arch) {
    try {
      await apiWrite("archive_contact", { client: clientId(), id: Number(arch.dataset.archiveContact), archived: arch.dataset.archived === "1" });
      showNotice(t("crud.saved"), true); render();
    } catch (e) { showNotice(e.message, false); }
  }
});


async function crudNewQuote() {
  openCrudDialog("New quote", "<form id=\"crudForm\" class=\"form-grid\">" +
    field("Customer", textInput("contact", "", "required")) +
    field("Date", textInput("date", document.getElementById("to").value, "type=\"date\" required")) +
    field("Expiry", textInput("expiry_date", "", "type=\"date\"")) +
    field("Memo", textInput("memo", "")) +
    field("Line description", textInput("line_desc", "", "required")) +
    field("Amount", textInput("amount", "", "type=\"number\" step=\"0.01\" required")) +
    field("Account", textInput("account", "4000")) +
    "<div class=\"form-actions\"><button type=\"button\" class=\"btn\" data-crud-cancel=\"1\">Cancel</button><button class=\"btn primary\" type=\"submit\">Save</button></div></form>");
  document.getElementById("crudForm").onsubmit = async (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    try {
      await apiWrite("draft_quote", {
        client: clientId(), contact: fd.get("contact"), date: fd.get("date"), expiry_date: fd.get("expiry_date") || undefined, memo: fd.get("memo"),
        lines: [{ description: fd.get("line_desc"), amount: Number(fd.get("amount")), account: fd.get("account") }]
      });
      closeCrudDialog(); showNotice(t("crud.saved"), true); selectTab("quotes");
    } catch (e) { showNotice(e.message, false); }
  };
}
async function crudNewPo() {
  openCrudDialog("New purchase order", "<form id=\"crudForm\" class=\"form-grid\">" +
    field("Supplier", textInput("contact", "", "required")) +
    field("Date", textInput("date", document.getElementById("to").value, "type=\"date\" required")) +
    field("Memo", textInput("memo", "")) +
    field("Line description", textInput("line_desc", "", "required")) +
    field("Amount", textInput("amount", "", "type=\"number\" step=\"0.01\" required")) +
    field("Account", textInput("account", "5300")) +
    "<div class=\"form-actions\"><button type=\"button\" class=\"btn\" data-crud-cancel=\"1\">Cancel</button><button class=\"btn primary\" type=\"submit\">Save</button></div></form>");
  document.getElementById("crudForm").onsubmit = async (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    try {
      await apiWrite("draft_purchase_order", {
        client: clientId(), contact: fd.get("contact"), date: fd.get("date"), memo: fd.get("memo"),
        lines: [{ description: fd.get("line_desc"), amount: Number(fd.get("amount")), account: fd.get("account") }]
      });
      closeCrudDialog(); showNotice(t("crud.saved"), true); selectTab("purchase_orders");
    } catch (e) { showNotice(e.message, false); }
  };
}
async function crudMoney(kind) {
  const title = kind === "spend" ? "Spend money" : kind === "receive" ? "Receive money" : "Transfer money";
  openCrudDialog(title, "<form id=\"crudForm\" class=\"form-grid\">" +
    field("Date", textInput("date", document.getElementById("to").value, "type=\"date\" required")) +
    field("Amount", textInput("amount", "", "type=\"number\" step=\"0.01\" required")) +
    (kind === "transfer"
      ? field("From account", textInput("from_account", "1010", "required")) + field("To account", textInput("to_account", "1020", "required"))
      : field("Bank account", textInput("bank_account", "1010", "required")) + field(kind === "spend" ? "Expense account" : "Income account", textInput(kind === "spend" ? "expense_account" : "income_account", kind === "spend" ? "5300" : "4000", "required"))) +
    field("Memo", textInput("memo", "")) +
    "<div class=\"form-actions\"><button type=\"button\" class=\"btn\" data-crud-cancel=\"1\">Cancel</button><button class=\"btn primary\" type=\"submit\">Post</button></div></form>");
  document.getElementById("crudForm").onsubmit = async (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const payload = { client: clientId(), date: fd.get("date"), amount: Number(fd.get("amount")), memo: fd.get("memo") };
    try {
      if (kind === "transfer") { payload.from_account = fd.get("from_account"); payload.to_account = fd.get("to_account"); await apiWrite("money_transfer", payload); }
      else if (kind === "spend") { payload.bank_account = fd.get("bank_account"); payload.expense_account = fd.get("expense_account"); await apiWrite("spend_money", payload); }
      else { payload.bank_account = fd.get("bank_account"); payload.income_account = fd.get("income_account"); await apiWrite("receive_money", payload); }
      closeCrudDialog(); showNotice(t("crud.saved"), true); selectTab("journal");
    } catch (e) { showNotice(e.message, false); }
  };
}


document.getElementById("createMenu")?.addEventListener("click", async (ev) => {
  const b = ev.target.closest("[data-crud]");
  if (!b) return;
  closeTopMenus?.();
  const act = b.dataset.crud;
  if (act === "new-invoice") return crudDocument("invoice", null);
  if (act === "new-bill") return crudDocument("bill", null);
  if (act === "add-contact") return crudAddContact(b.dataset.type || "customer");
  if (act === "new-journal") return crudJournal(null);
});

const _waitCrud = setInterval(() => {
  if (typeof document === "undefined" || !document.querySelector) return;
  clearInterval(_waitCrud);
  document.addEventListener("click", async (ev) => {
    if (!ev.target.closest("[data-crud]")) return;
    // Let the original Books content handler own classic acts when the click is inside content and not our new acts.
    const act0 = ev.target.closest("[data-crud]")?.dataset?.crud;
    const ours = new Set(["new-quote","new-po","spend-money","receive-money","transfer-money","new-product","new-project","new-expense","new-tax-rate","new-bank-rule","new-asset","new-time","new-repeating","new-currency","new-tracking","new-group","new-credit-note"]);
    if (!ours.has(act0)) return;

    const b = ev.target.closest("[data-crud]");
    if (!b) return;
    const act = b.dataset.crud;
    if (act === "new-quote") return crudNewQuote();
    if (act === "new-po") return crudNewPo();
    if (act === "spend-money") return crudMoney("spend");
    if (act === "receive-money") return crudMoney("receive");
    if (act === "transfer-money") return crudMoney("transfer");
    if (act === "new-product") {
      openCrudDialog("Add product or service", "<form id=\"crudForm\" class=\"form-grid\">" + field("Name", textInput("name", "", "required")) + field("Code", textInput("code", "")) + field("Sales price", textInput("sales_price", "0", "type=\"number\" step=\"0.01\"")) + "<div class=\"form-actions\"><button type=\"button\" class=\"btn\" data-crud-cancel=\"1\">Cancel</button><button class=\"btn primary\" type=\"submit\">Save</button></div></form>");
      document.getElementById("crudForm").onsubmit = async (ev2) => { ev2.preventDefault(); const fd = new FormData(ev2.target); try { await apiWrite("add_product", { client: clientId(), name: fd.get("name"), code: fd.get("code"), sales_price: Number(fd.get("sales_price")) }); closeCrudDialog(); showNotice(t("crud.saved"), true); render(); } catch (e) { showNotice(e.message, false); } };
    }
    if (act === "new-project") {
      openCrudDialog("Add project", "<form id=\"crudForm\" class=\"form-grid\">" + field("Name", textInput("name", "", "required")) + field("Contact", textInput("contact", "")) + "<div class=\"form-actions\"><button type=\"button\" class=\"btn\" data-crud-cancel=\"1\">Cancel</button><button class=\"btn primary\" type=\"submit\">Save</button></div></form>");
      document.getElementById("crudForm").onsubmit = async (ev2) => { ev2.preventDefault(); const fd = new FormData(ev2.target); try { await apiWrite("add_project", { client: clientId(), name: fd.get("name"), contact: fd.get("contact") || undefined }); closeCrudDialog(); showNotice(t("crud.saved"), true); render(); } catch (e) { showNotice(e.message, false); } };
    }
    if (act === "new-expense") {
      openCrudDialog("Add expense", "<form id=\"crudForm\" class=\"form-grid\">" + field("Date", textInput("date", document.getElementById("to").value, "type=\"date\" required")) + field("Description", textInput("description", "")) + field("Amount", textInput("amount", "", "type=\"number\" step=\"0.01\" required")) + "<div class=\"form-actions\"><button type=\"button\" class=\"btn\" data-crud-cancel=\"1\">Cancel</button><button class=\"btn primary\" type=\"submit\">Save</button></div></form>");
      document.getElementById("crudForm").onsubmit = async (ev2) => { ev2.preventDefault(); const fd = new FormData(ev2.target); try { await apiWrite("add_expense", { client: clientId(), date: fd.get("date"), description: fd.get("description"), amount: Number(fd.get("amount")) }); closeCrudDialog(); showNotice(t("crud.saved"), true); render(); } catch (e) { showNotice(e.message, false); } };
    }
    if (act === "new-tax-rate") {
      if (typeof selectTab === "function") { selectTab("tax_rates"); setTimeout(() => document.querySelector('[data-tx-act="new-rate"]')?.click(), 200); return; }
      openCrudDialog("Add tax rate", "<form id=\"crudForm\" class=\"form-grid\">" + field("Name", textInput("name", "", "required")) + field("Rate %", textInput("rate", "0", "type=\"number\" step=\"0.01\"")) + "<div class=\"form-actions\"><button type=\"button\" class=\"btn\" data-crud-cancel=\"1\">Cancel</button><button class=\"btn primary\" type=\"submit\">Save</button></div></form>");
      document.getElementById("crudForm").onsubmit = async (ev2) => { ev2.preventDefault(); const fd = new FormData(ev2.target); try { await apiWrite("add_tax_rate", { client: clientId(), name: fd.get("name"), rate: Number(fd.get("rate")) }); closeCrudDialog(); showNotice(t("crud.saved"), true); render(); } catch (e) { showNotice(e.message, false); } };
    }
    if (act === "new-bank-rule") {
      openCrudDialog("Add bank rule", "<form id=\"crudForm\" class=\"form-grid\">" + field("Name", textInput("name", "", "required")) + field("Match value", textInput("match_value", "", "required")) + field("Account code", textInput("account_code", "5300", "required")) + "<div class=\"form-actions\"><button type=\"button\" class=\"btn\" data-crud-cancel=\"1\">Cancel</button><button class=\"btn primary\" type=\"submit\">Save</button></div></form>");
      document.getElementById("crudForm").onsubmit = async (ev2) => { ev2.preventDefault(); const fd = new FormData(ev2.target); try { await apiWrite("add_bank_rule", { client: clientId(), name: fd.get("name"), match_value: fd.get("match_value"), account_code: fd.get("account_code") }); closeCrudDialog(); showNotice(t("crud.saved"), true); render(); } catch (e) { showNotice(e.message, false); } };
    }
    if (act === "new-asset") {
      openCrudDialog("Add fixed asset", "<form id=\"crudForm\" class=\"form-grid\">" + field("Name", textInput("name", "", "required")) + field("Purchase date", textInput("purchase_date", "", "type=\"date\"")) + field("Purchase price", textInput("purchase_price", "0", "type=\"number\" step=\"0.01\"")) + "<div class=\"form-actions\"><button type=\"button\" class=\"btn\" data-crud-cancel=\"1\">Cancel</button><button class=\"btn primary\" type=\"submit\">Save</button></div></form>");
      document.getElementById("crudForm").onsubmit = async (ev2) => { ev2.preventDefault(); const fd = new FormData(ev2.target); try { await apiWrite("add_fixed_asset", { client: clientId(), name: fd.get("name"), purchase_date: fd.get("purchase_date") || undefined, purchase_price: Number(fd.get("purchase_price")) }); closeCrudDialog(); showNotice(t("crud.saved"), true); render(); } catch (e) { showNotice(e.message, false); } };
    }
    if (act === "new-time") {
      openCrudDialog("Add time entry", "<form id=\"crudForm\" class=\"form-grid\">" + field("Project id", textInput("project_id", "", "type=\"number\" required")) + field("Staff", textInput("staff_name", "")) + field("Date", textInput("date", document.getElementById("to").value, "type=\"date\" required")) + field("Hours", textInput("hours", "1", "type=\"number\" step=\"0.25\" required")) + field("Description", textInput("description", "")) + "<div class=\"form-actions\"><button type=\"button\" class=\"btn\" data-crud-cancel=\"1\">Cancel</button><button class=\"btn primary\" type=\"submit\">Save</button></div></form>");
      document.getElementById("crudForm").onsubmit = async (ev2) => { ev2.preventDefault(); const fd = new FormData(ev2.target); try { await apiWrite("add_time_entry", { client: clientId(), project_id: Number(fd.get("project_id")), staff_name: fd.get("staff_name"), date: fd.get("date"), hours: Number(fd.get("hours")), description: fd.get("description") }); closeCrudDialog(); showNotice(t("crud.saved"), true); render(); } catch (e) { showNotice(e.message, false); } };
    }
    if (act === "new-repeating") {
      const kind = b.dataset.kind || "invoice";
      openCrudDialog("Add repeating " + kind, "<form id=\"crudForm\" class=\"form-grid\">" + field("Name", textInput("name", "", "required")) + field("Every N", textInput("every_n", "1", "type=\"number\" required")) + field("Unit", "<select name=\"unit\"><option>month</option><option>week</option><option>day</option><option>year</option></select>") + field("Next date", textInput("next_date", document.getElementById("to").value, "type=\"date\" required")) + "<div class=\"form-actions\"><button type=\"button\" class=\"btn\" data-crud-cancel=\"1\">Cancel</button><button class=\"btn primary\" type=\"submit\">Save</button></div></form>");
      document.getElementById("crudForm").onsubmit = async (ev2) => { ev2.preventDefault(); const fd = new FormData(ev2.target); try { await apiWrite("add_repeating", { client: clientId(), kind, name: fd.get("name"), every_n: Number(fd.get("every_n")), unit: fd.get("unit"), next_date: fd.get("next_date"), payload: {} }); closeCrudDialog(); showNotice(t("crud.saved"), true); render(); } catch (e) { showNotice(e.message, false); } };
    }
    if (act === "new-currency") {
      openCrudDialog("Add currency", "<form id=\"crudForm\" class=\"form-grid\">" + field("Code", textInput("code", "", "required maxlength=\"3\"")) + field("Rate", textInput("rate", "1", "type=\"number\" step=\"0.0001\"")) + "<div class=\"form-actions\"><button type=\"button\" class=\"btn\" data-crud-cancel=\"1\">Cancel</button><button class=\"btn primary\" type=\"submit\">Save</button></div></form>");
      document.getElementById("crudForm").onsubmit = async (ev2) => { ev2.preventDefault(); const fd = new FormData(ev2.target); try { await apiWrite("add_currency", { client: clientId(), code: fd.get("code"), rate: Number(fd.get("rate")) }); closeCrudDialog(); showNotice(t("crud.saved"), true); render(); } catch (e) { showNotice(e.message, false); } };
    }
    if (act === "new-tracking") {
      openCrudDialog("Add tracking category", "<form id=\"crudForm\" class=\"form-grid\">" + field("Name", textInput("name", "", "required")) + field("Options (comma separated)", textInput("options", "")) + "<div class=\"form-actions\"><button type=\"button\" class=\"btn\" data-crud-cancel=\"1\">Cancel</button><button class=\"btn primary\" type=\"submit\">Save</button></div></form>");
      document.getElementById("crudForm").onsubmit = async (ev2) => { ev2.preventDefault(); const fd = new FormData(ev2.target); try { await apiWrite("add_tracking_category", { client: clientId(), name: fd.get("name"), options: String(fd.get("options") || "").split(",").map(s => s.trim()).filter(Boolean) }); closeCrudDialog(); showNotice(t("crud.saved"), true); render(); } catch (e) { showNotice(e.message, false); } };
    }
    if (act === "new-group") {
      openCrudDialog("Add contact group", "<form id=\"crudForm\" class=\"form-grid\">" + field("Name", textInput("name", "", "required")) + "<div class=\"form-actions\"><button type=\"button\" class=\"btn\" data-crud-cancel=\"1\">Cancel</button><button class=\"btn primary\" type=\"submit\">Save</button></div></form>");
      document.getElementById("crudForm").onsubmit = async (ev2) => { ev2.preventDefault(); const fd = new FormData(ev2.target); try { await apiWrite("add_contact_group", { client: clientId(), name: fd.get("name") }); closeCrudDialog(); showNotice(t("crud.saved"), true); render(); } catch (e) { showNotice(e.message, false); } };
    }
    if (act === "new-credit-note") {
      const kind = b.dataset.kind || "sales";
      openCrudDialog("New credit note", "<form id=\"crudForm\" class=\"form-grid\">" + field("Contact", textInput("contact", "", "required")) + field("Date", textInput("date", document.getElementById("to").value, "type=\"date\" required")) + field("Line description", textInput("line_desc", "", "required")) + field("Account", textInput("account", kind === "sales" ? "4000" : "5300", "required")) + field("Amount", textInput("amount", "", "type=\"number\" step=\"0.01\" required")) + "<div class=\"form-actions\"><button type=\"button\" class=\"btn\" data-crud-cancel=\"1\">Cancel</button><button class=\"btn primary\" type=\"submit\">Save</button></div></form>");
      document.getElementById("crudForm").onsubmit = async (ev2) => { ev2.preventDefault(); const fd = new FormData(ev2.target); try { await apiWrite("draft_credit_note", { client: clientId(), kind, contact: fd.get("contact"), date: fd.get("date"), lines: [{ description: fd.get("line_desc"), account: fd.get("account"), amount: Number(fd.get("amount")) }] }); closeCrudDialog(); showNotice(t("crud.saved"), true); render(); } catch (e) { showNotice(e.message, false); } };
    }
  });
  // Ensure create menu buttons also work when menu is outside .content
  }, 50);
