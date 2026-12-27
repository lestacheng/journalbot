function openCrudDialog(title, bodyHtml, wide) {
  const dialog = $('booksDialog'), overlay = $('booksOverlay'), body = $('booksDialogBody');
  returnToAdmin = openPanel === 'admin';
  dialog.classList.remove('admin-dialog');
  openPanel = 'crud';
  dialog.classList.toggle('wide', !!wide);
  $('booksDialogTitle').textContent = title;
  body.innerHTML = bodyHtml;
  dialog.hidden = false; overlay.hidden = false;
  $('booksDialogClose').focus();
}
function closeCrudDialog() {
  const dialog = $('booksDialog');
  if (returnToAdmin) { returnToAdmin = false; openPanel = 'admin'; dialog.classList.add('admin-dialog'); renderPanel('admin'); return; }
  openPanel = null; dialog.hidden = true; $('booksOverlay').hidden = true; dialog.classList.remove('wide');
}
const field = (label, input) => '<label>' + esc(label) + input + '</label>';
const textInput = (name, value, attrs) => '<input name="' + name + '" value="' + esc(value || '') + '" ' + (attrs || '') + ' />';
const dateInput = (name, value) => textInput(name, value || todayHK(), 'type="date" lang="en-CA" required');
function actionsBar(buttons) {
  return '<div class="page-actions">' + buttons.map((b) => '<button type="button" class="btn ' + (b.cls || '') + '" data-crud="' + esc(b.act) + '"' + (b.extra || '') + '>' + esc(b.label) + '</button>').join('') + '</div>';
}

async function crudNewClient() {
  openCrudDialog(t('act.newClient'), '<form id="crudForm" class="form-grid">' +
    field(t('crud.clientName'), textInput('name', '', 'required')) +
    field(t('crud.currency'), textInput('currency', 'HKD')) +
    '<div class="form-actions"><button type="button" class="btn" data-crud-cancel="1">' + esc(t('act.cancel')) + '</button>' +
    '<button type="submit" class="btn primary">' + esc(t('act.save')) + '</button></div></form>');
  $('crudForm').onsubmit = async (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    try {
      const created = await apiWrite('create_client', { name: fd.get('name'), currency: fd.get('currency') || 'HKD' });
      closeCrudDialog(); showNotice(t('crud.saved'), true);
      await loadClients(); $('client').value = String(created.id); rememberClient(created.id); selectTab('dashboard'); if (openPanel === 'admin') renderPanel('admin');
    } catch (e) { showNotice(e.message, false); }
  };
}
async function crudRenameClient() {
  const c = clientList.find((x) => String(x.id) === String(clientId()));
  if (!c) return showNotice(t('crud.needClient'), false);
  openCrudDialog(t('act.rename'), '<form id="crudForm" class="form-grid">' +
    field(t('crud.clientName'), textInput('name', c.name, 'required')) +
    '<div class="form-actions"><button type="button" class="btn" data-crud-cancel="1">' + esc(t('act.cancel')) + '</button>' +
    '<button type="submit" class="btn primary">' + esc(t('act.save')) + '</button></div></form>');
  $('crudForm').onsubmit = async (ev) => {
    ev.preventDefault();
    const name = new FormData(ev.target).get('name');
    try {
      await apiWrite('rename_client', { client: c.id, name });
      closeCrudDialog(); showNotice(t('crud.saved'), true); await loadClients(); render(); if (openPanel === 'admin') renderPanel('admin');
    } catch (e) { showNotice(e.message, false); }
  };
}
async function crudDeleteClient() {
  const c = clientList.find((x) => String(x.id) === String(clientId()));
  if (!c) return showNotice(t('crud.needClient'), false);
  if (!confirm(t('crud.confirmDeleteClient', { name: c.name }))) return;
  try {
    await apiWrite('delete_client', { client: c.id });
    showNotice(t('crud.deleted'), true); await loadClients(); selectTab('dashboard'); if (openPanel === 'admin') renderPanel('admin');
  } catch (e) { showNotice(e.message, false); }
}

function lineEditor(kind, rows) {
  // kind: journal | invoice | bill
  const head = kind === 'journal'
    ? '<div class="form-row"><span>' + esc(t('col.account')) + '</span><span>' + esc(t('crud.description')) + '</span><span>' + esc(t('crud.debit')) + '</span><span>' + esc(t('crud.credit')) + '</span><span></span></div>'
    : '<div class="form-row"><span>' + esc(t('crud.description')) + '</span><span>' + esc(kind === 'invoice' ? t('crud.incomeAccount') : t('crud.expenseAccount')) + '</span><span>' + esc(t('crud.amount')) + '</span><span></span><span></span></div>';
  const rowHtml = (row) => kind === 'journal'
    ? '<div class="form-row line-row">' +
        textInput('account', row.account || '', 'required placeholder="1010"') +
        textInput('description', row.description || '') +
        textInput('debit', row.debit || '', 'type="number" step="0.01" min="0"') +
        textInput('credit', row.credit || '', 'type="number" step="0.01" min="0"') +
        '<button type="button" class="btn small" data-remove-line="1">×</button></div>'
    : '<div class="form-row line-row">' +
        textInput('description', row.description || '') +
        textInput('account', row.account || '', 'required placeholder="' + (kind === 'invoice' ? '4000' : '5000') + '"') +
        textInput('amount', row.amount || '', 'type="number" step="0.01" min="0" required') +
        '<span></span><button type="button" class="btn small" data-remove-line="1">×</button></div>';
  return '<div id="lineBox">' + head + (rows || [{}, {}]).map(rowHtml).join('') + '</div>' +
    '<button type="button" class="btn small" id="addLineBtn" style="margin-top:8px">' + esc(t('crud.addLine')) + '</button>';
}
function wireLineEditor(kind) {
  const box = $('lineBox');
  $('addLineBtn').onclick = () => {
    const wrap = document.createElement('div');
    wrap.innerHTML = lineEditor(kind, [{}]).match(/<div class="form-row line-row">[\s\S]*?<\/div>/)[0];
    box.appendChild(wrap.firstChild);
  };
  box.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-remove-line]'); if (!b) return;
    const rows = box.querySelectorAll('.line-row');
    if (rows.length <= 1) return; b.closest('.line-row').remove();
  });
}
function readJournalLines(form) {
  return [...form.querySelectorAll('.line-row')].map((row) => {
    const [account, description, debit, credit] = [...row.querySelectorAll('input')].map((i) => i.value);
    const o = { account, description };
    if (debit) o.debit = Number(debit);
    if (credit) o.credit = Number(credit);
    return o;
  });
}
function readDocLines(form) {
  return [...form.querySelectorAll('.line-row')].map((row) => {
    const [description, account, amount] = [...row.querySelectorAll('input')].map((i) => i.value);
    return { description, account, amount: Number(amount) };
  });
}

async function crudJournal(entry) {
  const editing = entry && entry.status === 'draft';
  const title = editing ? t('act.edit') + ' #' + entry.entry_no : t('act.newJournal');
  const lines = editing ? entry.lines.map((l) => ({ account: String(l.account).split(' ')[0], description: l.description || '', debit: l.debit || '', credit: l.credit || '' })) : [{}, {}];
  openCrudDialog(title, '<form id="crudForm" class="form-grid">' +
    field(t('crud.date'), dateInput('date', editing ? entry.date : '')) +
    field(t('crud.memo'), textInput('memo', editing ? entry.memo : '')) +
    field(t('crud.reference'), textInput('reference', editing ? entry.reference : '')) +
    '<div><div style="font-size:12px;color:var(--muted);margin-bottom:4px">' + esc(t('crud.lines')) + '</div>' + lineEditor('journal', lines) + '</div>' +
    '<div class="form-actions"><button type="button" class="btn" data-crud-cancel="1">' + esc(t('act.cancel')) + '</button>' +
    '<button type="submit" class="btn primary">' + esc(t('act.save')) + '</button></div></form>', true);
  wireLineEditor('journal');
  $('crudForm').onsubmit = async (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const payload = { client: clientId(), date: fd.get('date'), memo: fd.get('memo'), reference: fd.get('reference'), lines: readJournalLines(ev.target) };
    try {
      if (editing) await apiWrite('update_draft_entry', { ...payload, entry_no: entry.entry_no });
      else await apiWrite('draft_journal_entry', payload);
      closeCrudDialog(); showNotice(t('crud.saved'), true); render();
    } catch (e) { showNotice(e.message, false); }
  };
}
async function crudPostEntry(no) {
  if (!confirm(t('crud.confirmPost', { no }))) return;
  try { await apiWrite('post_journal_entry', { client: clientId(), entry_no: Number(no) }); showNotice(t('crud.posted'), true); render(); }
  catch (e) { showNotice(e.message, false); }
}
async function crudDiscardEntry(no) {
  if (!confirm(t('crud.confirmDiscard', { no }))) return;
  try { await apiWrite('discard_draft_entry', { client: clientId(), entry_no: Number(no) }); showNotice(t('crud.deleted'), true); render(); }
  catch (e) { showNotice(e.message, false); }
}
async function crudReverseEntry(no) {
  if (!confirm(t('crud.confirmReverse', { no }))) return;
  try { await apiWrite('reverse_journal_entry', { client: clientId(), entry_no: Number(no), date: todayHK() }); showNotice(t('crud.posted'), true); render(); }
  catch (e) { showNotice(e.message, false); }
}

async function crudDocument(kind, doc) {
  const isInv = kind === 'invoice';
  const editing = doc && doc.status === 'draft';
  const title = editing ? t('act.edit') + ' ' + doc.number : (isInv ? t('act.newInvoice') : t('act.newBill'));
  const who = isInv ? (editing ? doc.customer : '') : (editing ? doc.supplier : '');
  const lines = editing ? (doc.lines || []).map((l) => ({ description: l.description || '', account: String(l.account || '').split(' ')[0], amount: l.amount || '' })) : [{}];
  // need lines on get - list may not include lines; fetch if editing
  let full = doc;
  if (editing) {
    try { full = await api(isInv ? 'get_invoice' : 'get_bill', { client: clientId(), number: doc.number }); }
    catch {}
  }
  const useLines = (full && full.lines && full.lines.length) ? full.lines.map((l) => ({ description: l.description || '', account: String(l.account || l.account_code || '').split(' ')[0], amount: l.amount || '' })) : lines;
  openCrudDialog(title, '<form id="crudForm" class="form-grid">' +
    field(isInv ? t('crud.customer') : t('crud.supplier'), textInput(isInv ? 'customer' : 'supplier', who, 'required')) +
    field(t('crud.date'), dateInput('date', editing ? full.date : '')) +
    field(t('crud.dueDate'), textInput('due_date', editing ? (full.due_date || '') : '', 'type="date" lang="en-CA"')) +
    field(t('crud.memo'), textInput('memo', editing ? (full.memo || '') : '')) +
    '<div><div style="font-size:12px;color:var(--muted);margin-bottom:4px">' + esc(t('crud.lines')) + '</div>' + lineEditor(isInv ? 'invoice' : 'bill', useLines) + '</div>' +
    '<div class="form-actions"><button type="button" class="btn" data-crud-cancel="1">' + esc(t('act.cancel')) + '</button>' +
    '<button type="submit" class="btn primary">' + esc(t('act.save')) + '</button></div></form>', true);
  wireLineEditor(isInv ? 'invoice' : 'bill');
  $('crudForm').onsubmit = async (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const payload = { client: clientId(), date: fd.get('date'), due_date: fd.get('due_date') || undefined, memo: fd.get('memo'), lines: readDocLines(ev.target) };
    if (isInv) payload.customer = fd.get('customer'); else payload.supplier = fd.get('supplier');
    try {
      if (editing) await apiWrite(isInv ? 'update_draft_invoice' : 'update_draft_bill', { ...payload, number: doc.number });
      else await apiWrite(isInv ? 'draft_invoice' : 'draft_bill', payload);
      closeCrudDialog(); showNotice(t('crud.saved'), true); render();
    } catch (e) { showNotice(e.message, false); }
  };
}
async function crudIssueDoc(kind, number) {
  const isInv = kind === 'invoice';
  if (!confirm(t(isInv ? 'crud.confirmIssueInv' : 'crud.confirmIssueBill', { number }))) return;
  try { await apiWrite(isInv ? 'issue_invoice' : 'issue_bill', { client: clientId(), number }); showNotice(t('crud.issued'), true); render(); }
  catch (e) { showNotice(e.message, false); }
}
async function crudVoidDoc(kind, number) {
  const isInv = kind === 'invoice';
  if (!confirm(t(isInv ? 'crud.confirmVoidInv' : 'crud.confirmVoidBill', { number }))) return;
  try { await apiWrite(isInv ? 'void_invoice' : 'void_bill', { client: clientId(), number, date: todayHK() }); showNotice(t('crud.voided'), true); render(); }
  catch (e) { showNotice(e.message, false); }
}
async function crudPayDoc(kind, number, outstanding) {
  const isInv = kind === 'invoice';
  openCrudDialog(t('act.pay') + ' ' + number, '<form id="crudForm" class="form-grid">' +
    field(t('crud.date'), dateInput('date', '')) +
    field(t('crud.amount'), textInput('amount', outstanding || '', 'type="number" step="0.01" min="0.01" required')) +
    field(t('crud.bankAccount'), textInput('bank_account', '1010')) +
    field('FX rate (if foreign currency)', textInput('fx_rate', '', 'type="number" step="0.000001" min="0.000001" placeholder="Optional — 1 foreign = X base"')) +
    field(t('crud.reference'), textInput('reference', '')) +
    '<label><input type="checkbox" name="allow_overpayment"> Save any excess as an unallocated overpayment</label>' +
    '<div class="form-actions"><button type="button" class="btn" data-crud-cancel="1">' + esc(t('act.cancel')) + '</button>' +
    '<button type="submit" class="btn primary">' + esc(t('act.save')) + '</button></div></form>');
  $('crudForm').onsubmit = async (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const fxRaw = String(fd.get('fx_rate') || '').trim();
    const payPayload = {
      client: clientId(), number, date: fd.get('date'), amount: Number(fd.get('amount')),
      bank_account: fd.get('bank_account') || undefined, reference: fd.get('reference') || undefined, allow_overpayment: fd.has('allow_overpayment')
    };
    if (fxRaw && Number(fxRaw) > 0) payPayload.fx_rate = Number(fxRaw);
    try {
      await apiWrite(isInv ? 'record_invoice_payment' : 'record_bill_payment', payPayload);
      closeCrudDialog(); showNotice(t('crud.saved'), true); render();
    } catch (e) { showNotice(e.message, false); }
  };
}

async function crudAddAccount() {
  openCrudDialog(t('act.addAccount'), '<form id="crudForm" class="form-grid">' +
    field(t('crud.accountCode'), textInput('code', '', 'required')) +
    field(t('crud.accountName'), textInput('name', '', 'required')) +
    field(t('crud.accountType'), '<select name="type" required><option value="asset">asset</option><option value="liability">liability</option><option value="equity">equity</option><option value="income">income</option><option value="expense">expense</option></select>') +
    '<div class="form-actions"><button type="button" class="btn" data-crud-cancel="1">' + esc(t('act.cancel')) + '</button>' +
    '<button type="submit" class="btn primary">' + esc(t('act.save')) + '</button></div></form>');
  $('crudForm').onsubmit = async (ev) => {
    ev.preventDefault(); const fd = new FormData(ev.target);
    try { await apiWrite('add_account', { client: clientId(), code: fd.get('code'), name: fd.get('name'), type: fd.get('type') }); closeCrudDialog(); showNotice(t('crud.saved'), true); render(); }
    catch (e) { showNotice(e.message, false); }
  };
}
async function crudAddContact(defaultType) {
  if (typeof window.jbOpenContactDrawer === "function") return window.jbOpenContactDrawer(defaultType);
  openCrudDialog(t('act.addContact'), '<form id="crudForm" class="form-grid">' +
    field(t('crud.contactName'), textInput('name', '', 'required')) +
    field(t('crud.contactType'), '<select name="type"><option value="customer"' + (defaultType==='customer'?' selected':'') + '>customer</option><option value="supplier"' + (defaultType==='supplier'?' selected':'') + '>supplier</option><option value="both">both</option></select>') +
    '<div class="form-actions"><button type="button" class="btn" data-crud-cancel="1">' + esc(t('act.cancel')) + '</button>' +
    '<button type="submit" class="btn primary">' + esc(t('act.save')) + '</button></div></form>');
  $('crudForm').onsubmit = async (ev) => {
    ev.preventDefault(); const fd = new FormData(ev.target);
    try { await apiWrite('add_contact', { client: clientId(), name: fd.get('name'), type: fd.get('type') }); closeCrudDialog(); showNotice(t('crud.saved'), true); }
    catch (e) { showNotice(e.message, false); }
  };
}

async function crudAddBankLines() {
  openCrudDialog(t('act.addLines'), '<form id="crudForm" class="form-grid">' +
    field(t('crud.bankAccount'), textInput('bank_account', document.getElementById('acctBankSel')?.value || $('bank').value || '1010')) +
    field(t('crud.pasted'), '<textarea name="pasted" placeholder="2026-12-01\tSalary\t\t5000\tREF1"></textarea>') +
    '<p class="hint">Use date, description, money in, money out and reference, separated by tabs or commas. In comma-separated rows, put fields containing commas in quotes, for example &quot;1,500.00&quot;.</p>' +
    '<div class="form-actions"><button type="button" class="btn" data-crud-cancel="1">' + esc(t('act.cancel')) + '</button>' +
    '<button type="submit" class="btn primary">' + esc(t('act.save')) + '</button></div></form>', true);
  $('crudForm').onsubmit = async (ev) => {
    ev.preventDefault(); const fd = new FormData(ev.target);
    try { await apiWrite('add_bank_statement_lines', { client: clientId(), bank_account: fd.get('bank_account'), pasted: fd.get('pasted') }); closeCrudDialog(); showNotice(t('crud.saved'), true); render(); }
    catch (e) { showNotice(e.message, false); }
  };
}
async function crudMatchLine(statementLine) {
  openCrudDialog(t('act.match'), '<form id="crudForm" class="form-grid">' +
    field(t('crud.statementLine'), textInput('statement_line', statementLine || '', 'type="number" required')) +
    field(t('crud.journalEntry'), textInput('journal_entry', '', 'type="number" required')) +
    '<div class="form-actions"><button type="button" class="btn" data-crud-cancel="1">' + esc(t('act.cancel')) + '</button>' +
    '<button type="submit" class="btn primary">' + esc(t('act.match')) + '</button></div></form>');
  $('crudForm').onsubmit = async (ev) => {
    ev.preventDefault(); const fd = new FormData(ev.target);
    try { await apiWrite('match_bank_statement_line', { client: clientId(), bank_account: $('bank').value, statement_line: Number(fd.get('statement_line')), journal_entry: Number(fd.get('journal_entry')) }); closeCrudDialog(); showNotice(t('crud.saved'), true); render(); }
    catch (e) { showNotice(e.message, false); }
  };
}
async function crudUnmatchLine(statementLine) {
  try { await apiWrite('unmatch_bank_statement_line', { client: clientId(), bank_account: $('bank').value, statement_line: Number(statementLine) }); showNotice(t('crud.saved'), true); render(); }
  catch (e) { showNotice(e.message, false); }
}
async function crudAutoMatch() {
  try { const r = await apiWrite('auto_match_bank_statement', { client: clientId(), bank_account: $('bank').value, as_of: $('to').value }); showNotice(t('crud.saved') + ' ' + JSON.stringify(r.matched || r).slice(0, 80), true); render(); }
  catch (e) { showNotice(e.message, false); }
}

document.getElementById('booksDialogBody').addEventListener('click', (ev) => {
  if (ev.target.closest('[data-crud-cancel]')) { closeCrudDialog(); }
});
document.querySelector('.content').addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-crud]'); if (!b) return;
  const act = b.dataset.crud;
  if (act === 'new-client') return crudNewClient();
  if (act === 'rename-client') return crudRenameClient();
  if (act === 'delete-client') return crudDeleteClient();
  if (act === 'new-journal') return crudJournal(null);
  if (act === 'edit-journal') {
    try { const e = await api('get_journal_entry', { client: clientId(), entry_no: Number(b.dataset.no) }); return crudJournal(e); }
    catch (e) { return showNotice(e.message, false); }
  }
  if (act === 'post-journal') return crudPostEntry(b.dataset.no);
  if (act === 'discard-journal') return crudDiscardEntry(b.dataset.no);
  if (act === 'reverse-journal') return crudReverseEntry(b.dataset.no);
  if (act === 'new-invoice') return crudDocument('invoice', null);
  if (act === 'new-bill') return crudDocument('bill', null);
  if (act === 'edit-invoice' || act === 'edit-bill') return crudDocument(act === 'edit-invoice' ? 'invoice' : 'bill', { number: b.dataset.no, status: 'draft', customer: b.dataset.who, supplier: b.dataset.who });
  if (act === 'issue-invoice') return crudIssueDoc('invoice', b.dataset.no);
  if (act === 'issue-bill') return crudIssueDoc('bill', b.dataset.no);
  if (act === 'void-invoice') return crudVoidDoc('invoice', b.dataset.no);
  if (act === 'void-bill') return crudVoidDoc('bill', b.dataset.no);
  if (act === 'pay-invoice') return crudPayDoc('invoice', b.dataset.no, b.dataset.amt);
  if (act === 'pay-bill') return crudPayDoc('bill', b.dataset.no, b.dataset.amt);
  if (act === 'add-account') return crudAddAccount();
  if (act === 'add-contact') return crudAddContact(b.dataset.type || 'customer');
  if (act === 'add-bank-lines') return crudAddBankLines();
  if (act === 'match-line') return crudMatchLine(b.dataset.line);
  if (act === 'unmatch-line') return crudUnmatchLine(b.dataset.line);
  if (act === 'auto-match') return crudAutoMatch();
});


let invoiceChatOpen = false;
