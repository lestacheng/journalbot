// Xero-style top navigation helpers for JournalBot Books
function renderTopnav() {
  const nav = document.getElementById('topnav');
  if (!nav || typeof sections === 'undefined') return;
  const mainIds = ['home','sales','purchases','reporting','accounting','tax','contacts','projects','clients','chat'];
  nav.innerHTML = sections.filter(s => mainIds.includes(s.id)).map((section) => {
    const on = activeSection === section.id ? ' on' : '';
    const tabs = (section.tabs || []).map(([id, label]) => {
      const text = (typeof label === 'string' && label.indexOf('.') > -1 && typeof t === 'function') ? t(label) : label;
      const cls = tab === id ? 'on' : '';
      return '<button type="button" data-tab="' + id + '" class="' + cls + '">' + esc(text) + '</button>';
    }).join('');
    const dd = section.directTab ? '' : '<div class="topnav-dd">' + tabs + '</div>';
    return '<div class="topnav-item" data-section="' + section.id + '"><button type="button" class="topnav-btn' + on + '" data-section-btn="' + section.id + '">' + esc(section.label || section.id) + '</button>' + dd + '</div>';
  }).join('');
}
function closeTopMenus() {
  document.querySelectorAll('.topnav-item.open').forEach((el) => el.classList.remove('open'));
  const create = document.getElementById('createMenu');
  const search = document.getElementById('searchPanel');
  if (create) { create.hidden = true; document.getElementById('createToggle')?.setAttribute('aria-expanded','false'); }
  if (search) { search.hidden = true; document.getElementById('searchToggle')?.setAttribute('aria-expanded','false'); }
  document.getElementById('topnav')?.classList.remove('mobile-open');
  document.getElementById('mobileMenuBtn')?.setAttribute('aria-expanded','false');
}
function fillCreateMenu() {
  const menu = document.getElementById('createMenu');
  if (!menu) return;
  const items = [
    ['new-invoice','Invoice',''],
    ['new-bill','Bill',''],
    ['add-contact','Contact','customer'],
    ['new-quote','Quote',''],
    ['new-po','Purchase order',''],
    ['new-journal','Manual journal',''],
    ['spend-money','Spend money',''],
    ['receive-money','Receive money',''],
    ['transfer-money','Transfer money',''],
  ];
  menu.innerHTML = items.map(([act, label, type]) =>
    '<button type="button" data-crud="' + act + '"' + (type ? ' data-type="' + type + '"' : '') + '>' + label + '</button>'
  ).join('');
}
function wireTopbarOnce() {
  if (window.__jbTopbarWired) return;
  window.__jbTopbarWired = true;
  fillCreateMenu();
  const topnav = document.getElementById('topnav');
  topnav?.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-section-btn]');
    if (btn) {
      const section = sections.find((s) => s.id === btn.dataset.sectionBtn);
      if (!section) return;
      if (section.directTab) { closeTopMenus(); selectTab(section.directTab); return; }
      const item = btn.closest('.topnav-item');
      const open = item.classList.contains('open');
      document.querySelectorAll('.topnav-item.open').forEach((el) => el.classList.remove('open'));
      if (!open) item.classList.add('open');
      return;
    }
    const tabBtn = ev.target.closest('.topnav-dd [data-tab]');
    if (tabBtn) { closeTopMenus(); selectTab(tabBtn.dataset.tab, tabBtn.closest('.topnav-item')?.dataset.section); }
  });
  document.getElementById('createToggle')?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const menu = document.getElementById('createMenu');
    const search = document.getElementById('searchPanel');
    if (search) search.hidden = true;
    menu.hidden = !menu.hidden;
    document.getElementById('createToggle').setAttribute('aria-expanded', String(!menu.hidden));
  });
  document.getElementById('searchToggle')?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const panel = document.getElementById('searchPanel');
    const create = document.getElementById('createMenu');
    if (create) create.hidden = true;
    panel.hidden = !panel.hidden;
    document.getElementById('searchToggle').setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden) document.getElementById('globalSearchInput')?.focus();
  });
  document.getElementById('mobileMenuBtn')?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const nav = document.getElementById('topnav');
    const open = !nav.classList.contains('mobile-open');
    nav.classList.toggle('mobile-open', open);
    document.getElementById('mobileMenuBtn').setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', (ev) => {
    if (!ev.target.closest('.topbar')) closeTopMenus();
  });
  let searchTimer = null;
  document.getElementById('globalSearchInput')?.addEventListener('input', (ev) => {
    clearTimeout(searchTimer);
    const q = ev.target.value.trim();
    searchTimer = setTimeout(async () => {
      const box = document.getElementById('searchResults');
      if (!q) { box.innerHTML = ''; return; }
      const client = document.getElementById('client')?.value;
      if (!client) { box.innerHTML = '<p class="muted">Select a client first.</p>'; return; }
      try {
        const data = await api('global_search', { client, q });
        const blocks = [];
        const push = (title, rows, jump, labelFn) => {
          if (!rows?.length) return;
          blocks.push('<p class="muted">' + title + '</p>' + rows.map((r) =>
            '<button type="button" data-jump="' + jump + '">' + esc(labelFn(r)) + '</button>'
          ).join(''));
        };
        push('Contacts', data.contacts, 'contacts_all', (r) => r.name + ' · ' + r.type);
        push('Invoices', data.invoices, 'invoices', (r) => r.number + ' · ' + r.contact);
        push('Bills', data.bills, 'bills', (r) => r.number + ' · ' + r.contact);
        push('Journals', data.journals, 'journal', (r) => '#' + r.entry_no + ' · ' + (r.memo || r.date));
        push('Quotes', data.quotes, 'quotes', (r) => r.number + ' · ' + r.contact);
        push('Purchase orders', data.purchase_orders, 'purchase_orders', (r) => r.number + ' · ' + r.contact);
        box.innerHTML = blocks.join('') || '<p class="muted">No matches.</p>';
      } catch (e) { box.innerHTML = '<p class="muted">' + esc(e.message) + '</p>'; }
    }, 250);
  });
  document.getElementById('searchResults')?.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-jump]');
    if (!b) return;
    closeTopMenus();
    selectTab(b.dataset.jump);
  });
}

// Patch renderRailSubnav after books script defines it
const _waitNav = setInterval(() => {
  if (typeof renderRailSubnav !== 'function' || typeof sections === 'undefined') return;
  clearInterval(_waitNav);
  const original = renderRailSubnav;
  renderRailSubnav = function() { renderTopnav(); };
  wireTopbarOnce();
  renderTopnav();
}, 30);
