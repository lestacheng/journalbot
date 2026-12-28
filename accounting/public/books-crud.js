
// Extra create-menu and list actions for JournalBot Books pages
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
  const allocateCn = ev.target.closest('[data-allocate-cn]');
  if (allocateCn) { await openCreditAllocations(allocateCn.dataset.kind, allocateCn.dataset.allocateCn); return; }
  const voidCn = ev.target.closest('[data-void-cn]');
  if (voidCn) {
    const { voidCn:number, kind, status } = voidCn.dataset;
    openCrudDialog('Void credit note ' + number, '<form id="voidCreditForm" class="form-grid"><p>' + (status === 'issued' ? 'A reversing journal will be posted. The original credit note and journal remain in the books.' : 'The draft will be marked void; no journal will be posted.') + '</p>' + field('Void date', dateInput('date', todayHK())) + field('Reason (optional)', textInput('reason', '', 'maxlength="1000"')) + '<div class="form-actions"><button type="button" class="btn" data-crud-cancel="1">Cancel</button><button type="submit" class="btn primary">Void credit note</button></div></form>', false);
    document.getElementById('voidCreditForm').onsubmit = async event => {
      event.preventDefault();
      const form = event.currentTarget, data = new FormData(form), button = form.querySelector('[type=submit]');
      button.disabled = true;
      try { await apiWrite('void_credit_note', {client:clientId(),number,kind,date:data.get('date'),reason:data.get('reason')}); closeCrudDialog(); showNotice('Credit note voided.',true); render(); }
      catch (error) { button.disabled = false; showNotice(error.message,false); }
    };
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

async function openCreditAllocations(kind, number, effectiveDate = todayHK()) {
  try {
    const client = clientId();
    const [notes, documents] = await Promise.all([
      api('list_credit_notes',{client,kind}),
      api(kind === 'sales' ? 'list_invoices' : 'list_bills',{client})
    ]);
    const note = notes.find(n => n.number === number);
    if (!note || note.status !== 'issued') throw new Error('Issued credit note not found.');
    const candidates = documents.filter(d => d.status === 'issued' && Number(d.outstanding) > 0 && (kind === 'sales' ? d.customer : d.supplier) === note.contact);
    const active = (note.allocations || []).filter(a => !a.removal_date);
    const removed = (note.allocations || []).filter(a => a.removal_date);
    const history = active.length || removed.length ? '<ul>' + [...active,...removed].map(a => '<li>' + esc(a.document) + ' · ' + esc(moneyText(note.currency,a.amount)) + ' · allocated ' + esc(a.allocation_date) + (a.removal_date ? ' · removed ' + esc(a.removal_date) : ' <button type="button" class="btn small" data-remove-credit="' + esc(a.id) + '">Remove</button>') + '</li>').join('') + '</ul>' : '<p>No allocations yet.</p>';
    const options = candidates.map(d => '<option value="' + esc(d.number) + '">' + esc(d.number) + ' · ' + esc(moneyText(note.currency,d.outstanding)) + ' outstanding</option>').join('');
    const form = candidates.length && note.available > 0 ? '<form id="creditAllocationForm" class="form-grid">' + field(kind === 'sales' ? 'Invoice' : 'Bill','<select name="document">' + options + '</select>') + field('Amount',textInput('amount',note.available,'type="number" min="0.01" step="0.01" required')) + '<button type="submit" class="btn primary">Allocate credit</button></form>' : '<p>No eligible outstanding ' + (kind === 'sales' ? 'invoices' : 'bills') + ' or no available credit.</p>';
    openCrudDialog('Allocations · ' + number, '<p>Available credit: ' + esc(moneyText(note.currency,note.available)) + '</p>' + field('Effective date',dateInput('effective_date',effectiveDate)) + '<p class="dialog-sub">The date applies to new allocations and removals.</p>' + history + form, false);
    const body = document.getElementById('booksDialogBody');
    const execute = async (button, action, payload) => {
      button.disabled = true;
      try { const date = body.querySelector('[name=effective_date]').value; await apiWrite(action,{client,...payload,date}); await openCreditAllocations(kind,number,date); render(); }
      catch (error) { button.disabled = false; showNotice(error.message,false); }
    };
    body.querySelector('#creditAllocationForm')?.addEventListener('submit', event => {
      event.preventDefault(); const fd = new FormData(event.currentTarget);
      execute(event.currentTarget.querySelector('[type=submit]'),'allocate_credit_note',{kind,number,document:fd.get('document'),amount:Number(fd.get('amount'))});
    });
    body.querySelectorAll('[data-remove-credit]').forEach(button => button.addEventListener('click',() => execute(button,'remove_credit_allocation',{id:Number(button.dataset.removeCredit)})));
  } catch (error) { showNotice(error.message,false); }
}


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
      openCrudDialog("Add product or service", "<form id=\"crudForm\" class=\"form-grid\">" + field("Name", textInput("name", "", "required")) + field("Code", textInput("code", "")) + field("Type", "<select name=\"kind\"><option value=\"service\">Service</option><option value=\"product\">Product</option></select>") + field("Sales price", textInput("sales_price", "0", "type=\"number\" step=\"0.01\"")) + field("Purchase price", textInput("purchase_price", "0", "type=\"number\" step=\"0.01\"")) + "<div class=\"form-actions\"><button type=\"button\" class=\"btn\" data-crud-cancel=\"1\">Cancel</button><button class=\"btn primary\" type=\"submit\">Save</button></div></form>");
      document.getElementById("crudForm").onsubmit = async (ev2) => { ev2.preventDefault(); const fd = new FormData(ev2.target); try { await apiWrite("add_product", { client: clientId(), name: fd.get("name"), code: fd.get("code"), kind: fd.get("kind") || "service", sales_price: Number(fd.get("sales_price") || 0), purchase_price: Number(fd.get("purchase_price") || 0) }); closeCrudDialog(); showNotice(t("crud.saved"), true); render(); } catch (e) { showNotice(e.message, false); } };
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
      openCrudDialog("Add fixed asset", "<form id=\"crudForm\" class=\"form-grid\"><p class=\"dialog-sub\">Adding an asset records it in the asset register. Record the purchase separately in the books, and check that it has not already been posted.</p>" + field("Name", textInput("name", "", "required")) + field("Purchase date", textInput("purchase_date", "", "type=\"date\"")) + field("Purchase price", textInput("purchase_price", "0", "type=\"number\" step=\"0.01\"")) + "<div class=\"form-actions\"><button type=\"button\" class=\"btn\" data-crud-cancel=\"1\">Cancel</button><button class=\"btn primary\" type=\"submit\">Save</button></div></form>");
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

document.addEventListener('click', event => {
  const button=event.target.closest('[data-advances]');
  if (button) openAdvances(button.dataset.advances);
});
async function openAdvances(kind) {
  try {
    const rows=await api('list_advances',{client:clientId(),kind});
    const title=kind==='invoice'?'Customer advances':'Supplier advances';
    const list=rows.length?'<ul>'+rows.map(a=>'<li>#'+esc(a.id)+' · '+esc(a.contact)+' · '+esc(a.date)+' · '+moneyText(a.currency,a.amount)+' · '+(a.reversed?'Reversed '+esc(a.reversal_date):'Available '+moneyText(a.currency,a.available)+' <button class="btn small" type="button" data-manage-advance="'+esc(a.id)+'">Manage</button>')+'</li>').join('')+'</ul>':'<p>No advances yet.</p>';
    openCrudDialog(title,list+'<button type="button" class="btn primary" id="newAdvance">Record advance</button>',false);
    const body=document.getElementById('booksDialogBody');
    body.querySelector('#newAdvance').addEventListener('click',()=>openNewAdvance(kind));
    body.querySelectorAll('[data-manage-advance]').forEach(b=>b.addEventListener('click',()=>openAdvanceDetail(kind,Number(b.dataset.manageAdvance))));
  } catch(e){showNotice(e.message,false);}
}
function openNewAdvance(kind) {
  openCrudDialog('Record '+(kind==='invoice'?'customer':'supplier')+' advance','<form id="advanceForm" class="form-grid">'+field(kind==='invoice'?'Customer':'Supplier',textInput('contact','','required'))+field('Date',dateInput('date',todayHK()))+field('Amount',textInput('amount','','type="number" min="0.01" step="0.01" required'))+field('Bank account',textInput('bank_account','1010','required'))+field('Reference',textInput('reference','',''))+'<p>The payment is unallocated until applied to a later invoice or bill.</p><div class="form-actions"><button type="button" class="btn" data-crud-cancel="1">Cancel</button><button type="submit" class="btn primary">Record advance</button></div></form>');
  document.getElementById('advanceForm').onsubmit=async event=>{event.preventDefault();const form=event.currentTarget,fd=new FormData(form),button=form.querySelector('[type=submit]');button.disabled=true;try{await apiWrite('record_advance',{client:clientId(),kind,contact:fd.get('contact'),date:fd.get('date'),amount:Number(fd.get('amount')),bank_account:fd.get('bank_account'),reference:fd.get('reference')});await render();await openAdvances(kind);showNotice('Advance recorded.',true);}catch(e){button.disabled=false;showNotice(e.message,false);}};
}
async function openAdvanceDetail(kind,id,effectiveDate=todayHK()) {
  try {
    const client=clientId(),[advances,documents]=await Promise.all([api('list_advances',{client,kind}),api(kind==='invoice'?'list_invoices':'list_bills',{client})]);
    const a=advances.find(row=>row.id===id);if(!a||a.reversed) throw new Error('Advance not found or already reversed.');
    const options=documents.filter(d=>d.status==='issued'&&Number(d.outstanding)>0&&(kind==='invoice'?d.customer:d.supplier)===a.contact).map(d=>'<option value="'+esc(d.number)+'">'+esc(d.number)+' · '+moneyText(a.currency,d.outstanding)+' outstanding</option>').join('');
    const history=a.allocations.length?'<ul>'+a.allocations.map(x=>'<li>'+esc(x.document)+' · '+moneyText(a.currency,x.amount)+' · allocated '+esc(x.allocation_date)+(x.removal_date?' · removed '+esc(x.removal_date):' <button type="button" class="btn small" data-remove-advance="'+esc(x.id)+'">Remove</button>')+'</li>').join('')+'</ul>':'<p>No allocations yet.</p>';
    const form=a.available>0&&options?'<form id="advanceAllocationForm" class="form-grid">'+field(kind==='invoice'?'Invoice':'Bill','<select name="document">'+options+'</select>')+field('Amount',textInput('amount',a.available,'type="number" min="0.01" step="0.01" required'))+'<button type="submit" class="btn primary">Allocate advance</button></form>':'<p>No eligible outstanding documents or no available advance.</p>';
    openCrudDialog('Advance #'+id,'<p>'+esc(a.contact)+' · '+esc(a.date)+' · Available '+moneyText(a.currency,a.available)+'</p>'+field('Effective date',dateInput('effective_date',effectiveDate))+'<p class="dialog-sub">The date applies to allocations, removals and reversals.</p>'+history+form+'<p><button type="button" class="btn" id="reverseAdvance">Reverse advance</button></p><p class="dialog-sub">Remove allocations and unmatch the bank statement before reversal.</p>',false);
    const body=document.getElementById('booksDialogBody');
    const exec=async(button,tool,values)=>{button.disabled=true;const date=body.querySelector('[name=effective_date]').value;try{await apiWrite(tool,{client,...values,date});await render();if(tool==='reverse_advance') await openAdvances(kind);else await openAdvanceDetail(kind,id,date);showNotice('Saved.',true);}catch(e){button.disabled=false;showNotice(e.message,false);}};
    body.querySelector('#advanceAllocationForm')?.addEventListener('submit',event=>{event.preventDefault();const fd=new FormData(event.currentTarget);exec(event.currentTarget.querySelector('[type=submit]'),'allocate_advance',{id,document:fd.get('document'),amount:Number(fd.get('amount'))});});
    body.querySelectorAll('[data-remove-advance]').forEach(b=>b.addEventListener('click',()=>exec(b,'remove_advance_allocation',{id:Number(b.dataset.removeAdvance)})));
    body.querySelector('#reverseAdvance').addEventListener('click',event=>{if(confirm('Reverse this advance? A reversing journal will be posted.')) exec(event.currentTarget,'reverse_advance',{id});});
  } catch(e){showNotice(e.message,false);}
}
