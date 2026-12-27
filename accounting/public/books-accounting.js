// JournalBot Accounting screens (JournalBot layout, JournalBot theme).
(function () {
  const ACCT_TABS = [
    ["bank_accounts", "Bank accounts"],
    ["bank_rules", "Bank rules"],
    ["bank", "Bank reconciliation"],
    ["coa", "Chart of accounts"],
    ["fixed_assets", "Fixed assets"],
    ["journal", "Manual journals"],
    ["repeating_journals", "Repeating journals"],
  ];
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function acctEsc(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function acctMoney(n) {
    const v = Number(n || 0);
    const neg = v < 0;
    const abs = Math.abs(v).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return neg ? "(" + abs + ")" : abs;
  }
  // 2026-01-31 -> 31 Jan 2026 (same formal style as the date range label / Reporting).
  function acctDate(v) {
    const s = String(v ?? "");
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (!m) return s;
    return Number(m[3]) + " " + (MONTHS[Number(m[2]) - 1] || m[2]) + " " + m[1];
  }
  function acctToday() {
    try { if (typeof todayHK === "function") return todayHK(); } catch (_) {}
    const d = new Date(Date.now() + 8 * 3600 * 1000);
    return d.toISOString().slice(0, 10);
  }
  function acctCents(n) { return Math.round(Number(n || 0) * 100); }
  function acctWords(s) {
    const t = String(s || "").replace(/[_-]+/g, " ").trim();
    return t ? t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() : "";
  }
  function acctClient() {
    return (typeof clientId === "function") ? clientId() : (document.getElementById("client")?.value || "");
  }
  async function acctApi(name, args) {
    if (typeof api === "function") return api(name, args);
    throw new Error("api() missing");
  }
  async function acctWrite(name, body) {
    if (typeof apiWrite === "function") return apiWrite(name, body);
    const r = await fetch("/books/api/" + name, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || r.statusText);
    return d;
  }
  function acctNotice(msg, ok) {
    if (typeof showNotice === "function") showNotice(msg, ok !== false);
  }
  function acctStmtId(s) { return s.id ?? s.statement_line; }
  function acctCurrentBank() { return sessionStorage.getItem("jb_acct_bank") || "1010"; }

  // ---------- shared Sales / Purchases (iOS) components ----------
  // Accounting pages reuse the classes that books-sales.js / books-purchases.js define:
  // .ios-sales, .ios-crumb, .ios-title-row, .ios-actions, .ios-inv-actions, .ios-inv-filters,
  // .ios-inv-select, .ios-inv-search, .ios-table-wrap, .ios-inv-table, .ios-sort-btn, .ios-badge,
  // .ios-card, .ios-empty, .row-actions.
  const ACCT_SEARCH_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  const ACCT_CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  const ACCT_SR = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)';
  const __acctSearch = {};
  const __acctSort = {};

  function acctCurrency(client) {
    try { return (clientList || []).find((c) => String(c.id) === String(client))?.currency || "HKD"; } catch (_) { return "HKD"; }
  }
  function acctMoneyText(n, client) {
    return acctEsc(acctCurrency(client || acctClient())) + " " + acctMoney(n);
  }
  function acctJump() {
    // Kept for compatibility; Accounting sections are reached from the Accounting menu in the top bar,
    // the same way Sales and Purchases pages are reached.
    return "";
  }
  function acctCrumb(title) {
    return '<nav class="ios-crumb" aria-label="Breadcrumb"><button type="button" data-acct-jump="bank_accounts">Accounting</button><span class="sep">›</span><span>' + acctEsc(title) + "</span></nav>";
  }
  function acctLockBadge(lock) {
    if (!lock || !lock.lock_date) return { text: "Books open", cls: "" };
    return { text: "Locked through " + acctDate(lock.lock_date), cls: "draft" };
  }
  // Same header as the Invoices / Bills list pages: breadcrumb, large title with a badge, actions on the right.
  let __acctPendingSearch = null;
  function acctShell(title, sub, body, actionsHtml, lock) {
    const badge = lock !== undefined ? acctLockBadge(lock) : null;
    const pendingSearch = __acctPendingSearch;
    __acctPendingSearch = null;
    if (window.jbPdShell) {
      const badgeHtml = badge ? '<span class="ios-badge ' + badge.cls + '">' + acctEsc(badge.text) + "</span>" : "";
      const leftHtml = actionsHtml || "";
      let rendered = window.jbPdShell.render({
        parent: "Accounting",
        parentJump: "bank_accounts",
        title,
        searchId: pendingSearch ? ("acctTopSearch_" + pendingSearch.page) : "",
        searchPlaceholder: pendingSearch ? pendingSearch.placeholder : ("Search " + title),
        searchValue: pendingSearch ? pendingSearch.value : "",
        bodyHtml: body,
        moreHtml: badgeHtml,
        condBarHtml: "",
      }).replace('<div class="pd-actionbar-left"></div>', '<div class="pd-actionbar-left">' + leftHtml + "</div>");
      if (pendingSearch) {
        rendered = rendered.replace('id="acctTopSearch_' + pendingSearch.page + '"', 'id="acctTopSearch_' + pendingSearch.page + '" data-acct-search="' + acctEsc(pendingSearch.page) + '"');
      }
      return '<div class="ios-sales ios-accounting">' + rendered + "</div>";
    }
    return '<div class="ios-sales ios-accounting">' +
      acctCrumb(title) +
      '<div class="ios-title-row"><div><h1>' + acctEsc(title) +
      (badge ? '<span class="ios-title-meta"><span class="ios-badge ' + badge.cls + '">' + acctEsc(badge.text) + "</span></span>" : "") +
      "</h1>" + "</div>" +
      (actionsHtml ? '<div class="ios-actions"><div class="ios-actions ios-inv-title-actions">' + actionsHtml + "</div></div>" : "") +
      "</div>" + body + "</div>";
  }
  function acctActionRow(html) {
    return html ? '<div class="ios-actions ios-inv-actions">' + html + "</div>" : "";
  }
  function acctSelect(id, label, options, current, attr) {
    return '<label class="ios-inv-select"><span style="' + ACCT_SR + '">' + acctEsc(label) + "</span>" +
      '<select id="' + id + '" aria-label="' + acctEsc(label) + '"' + (attr || "") + ">" +
      options.map((o) => '<option value="' + acctEsc(o.id) + '"' + (String(o.id) === String(current) ? " selected" : "") + ">" + acctEsc(o.label) + (o.count != null ? " (" + o.count + ")" : "") + "</option>").join("") +
      "</select>" + ACCT_CHEVRON + "</label>";
  }
  function acctFilters(page, selectsHtml, placeholder, shown, total) {
    const q = __acctSearch[page] || "";
    if (placeholder && window.jbPdShell) {
      __acctPendingSearch = { page, placeholder, value: q };
      if (!selectsHtml) return "";
      return '<div class="ios-inv-filters">' + selectsHtml + "</div>";
    }
    return '<div class="ios-inv-filters">' + (selectsHtml || "") +
      (placeholder ? '<label class="ios-inv-search">' + ACCT_SEARCH_ICON +
        '<input type="search" data-acct-search="' + page + '" aria-label="' + acctEsc(placeholder) + '" placeholder="' + acctEsc(placeholder) + '" autocomplete="off" value="' + acctEsc(q) + '"></label>' : "") +
      (q && shown != null ? '<span class="ios-inv-result">' + shown + " of " + total + " shown</span>" : "") +
      "</div>";
  }
  function acctMatches(parts, q) {
    q = String(q || "").trim().toLowerCase();
    if (!q) return true;
    const hay = parts.filter((x) => x != null).map((x) => String(x)).join(" ").toLowerCase();
    return q.split(/\s+/).filter(Boolean).every((w) => hay.indexOf(w) > -1);
  }
  // cols: [key, label, numeric]; key "" = not sortable.
  function acctSortHead(page, cols) {
    const sort = __acctSort[page] || { key: "", dir: "asc" };
    return cols.map(([key, label, num]) => {
      if (!key) return '<th class="' + (num ? "num" : "") + '">' + acctEsc(label) + "</th>";
      const active = sort.key === key;
      const ind = active ? (sort.dir === "asc" ? "\u25B2" : "\u25BC") : "\u2195";
      const aria = active ? (sort.dir === "asc" ? "ascending" : "descending") : "none";
      return '<th class="ios-sortable' + (num ? " num" : "") + '" aria-sort="' + aria + '"><button type="button" class="ios-sort-btn' + (active ? " on" : "") + '" data-acct-sort="' + page + '" data-key="' + key + '" title="Sort by ' + acctEsc(label) + '"><span>' + acctEsc(label) + '</span><span class="ios-sort-ind" aria-hidden="true">' + ind + "</span></button></th>";
    }).join("");
  }
  function acctSortRows(page, rows, valueOf) {
    const sort = __acctSort[page];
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
  function acctTable(headHtml, rowsHtml) {
    return '<div class="ios-table-wrap ios-inv-table acct-table"><table><thead><tr>' + headHtml + '</tr></thead><tbody>' + rowsHtml + "</tbody></table></div>";
  }
  function acctEmpty(title, detail, actionHtml) {
    return '<div class="ios-card"><div class="ios-empty"><strong>' + acctEsc(title) + "</strong><p>" + acctEsc(detail) + "</p>" + (actionHtml || "") + "</div></div>";
  }
  function acctBadge(text, cls) {
    return '<span class="ios-badge' + (cls ? " " + cls : "") + '">' + acctEsc(text) + "</span>";
  }
  function acctBankKind(b) {
    const st = String(b.subtype || "").toLowerCase();
    if (b.code === "2200" || st === "credit_card") return "Credit card";
    if (st === "bank" || st === "") return "Bank account";
    return acctWords(st);
  }
  function ensureAcctStyles() {
    if (document.getElementById("jb-acct-styles")) return;
    // Layout, buttons, tables, filters and badges come from the Sales / Purchases iOS styles.
    // Only a few Accounting-only details live here.
    const css = [
      ".ios-accounting .acct-sub{margin:6px 0 0;color:var(--muted);font-size:13px}",
      ".ios-accounting .acct-desc{display:block;font-size:12px;font-weight:400;color:var(--muted);margin-top:2px}",
      ".ios-accounting .acct-table td.num,.ios-accounting .acct-table th.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}",
      ".ios-accounting .acct-table td.num{font-variant-numeric:tabular-nums}",
      ".ios-accounting .acct-table td .row-actions{justify-content:flex-end;flex-wrap:nowrap}",
      ".ios-accounting .acct-table td.acct-acts{width:1%;white-space:nowrap}",
      ".ios-accounting .acct-open{border:0;background:none;padding:0;font:inherit;font-weight:700;color:var(--accent);cursor:pointer;text-align:left}",
      ".ios-accounting .acct-open:hover{text-decoration:underline}",
      ".ios-accounting .muted{color:var(--muted)}",
      ".ios-accounting .acct-note{margin:-6px 0 14px}",
      ".ios-accounting .acct-preview{margin:0 0 16px}",
      ".ios-accounting .acct-preview .ios-card-b{padding-top:4px}",
      ".ios-accounting tr.acct-archived td{color:var(--muted)}",
      ".ios-accounting .ios-tiles.cols-5{grid-template-columns:repeat(5,minmax(0,1fr))}",
      ".ios-accounting .ios-tiles.cols-3{grid-template-columns:repeat(3,minmax(0,1fr))}",
      "@media(max-width:960px){.ios-accounting .ios-tiles.cols-5,.ios-accounting .ios-tiles.cols-3{grid-template-columns:repeat(2,minmax(0,1fr))}}",
      "@media(max-width:600px){.ios-accounting .ios-tiles.cols-5,.ios-accounting .ios-tiles.cols-3{grid-template-columns:1fr}}",
      ".ios-accounting .ios-card .form-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}",
      ".ios-accounting .ios-card .field{display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:600;color:var(--muted)}",
      ".ios-accounting .ios-card .field input,.ios-accounting .ios-card .field select,.ios-accounting .ios-card .field textarea{width:100%;box-sizing:border-box;min-height:38px;padding:8px 12px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--ink);font:inherit;font-size:14px;font-weight:400}",
      ".ios-accounting .ios-card .field input:focus,.ios-accounting .ios-card .field select:focus,.ios-accounting .ios-card .field textarea:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 18%,transparent)}",
      ".ios-accounting .ios-card .form-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:4px}",
      ".ios-accounting .ios-tile.ok strong{color:#065f46}",
      ".ios-accounting .ios-tile.bad strong{color:#b91c1c}",
      ".ios-accounting .ios-badge{white-space:nowrap}",
      ".ios-accounting .acct-table th{white-space:nowrap;padding:11px 10px}",
      ".ios-accounting .acct-table td{padding:11px 10px}",
      ".ios-accounting .acct-table code{white-space:nowrap;font-size:12px}",
      ".ios-accounting .acct-spacer{height:16px}",
      ".acct-dlg .acct-dlg-stmt{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:0 0 12px;background:color-mix(in srgb,var(--accent) 5%,transparent)}",
      ".acct-dlg .acct-dlg-stmt strong{font-size:15px}",
      ".acct-dlg .acct-dlg-stmt .desc,.acct-dlg .desc{display:block;font-size:12px;color:var(--muted);margin-top:2px}",
      ".acct-dlg .acct-pick-list{border:1px solid var(--line);border-radius:12px;max-height:320px;overflow:auto;margin:0 0 10px}",
      ".acct-dlg .acct-pick{display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center;padding:9px 12px;border-bottom:1px solid color-mix(in srgb,var(--line) 80%,transparent);font-size:13px}",
      ".acct-dlg .acct-pick:last-child{border-bottom:0}",
      ".acct-dlg .acct-pick .desc{display:block;font-size:11px;color:var(--muted)}",
      ".acct-dlg .acct-pick input[type=number]{width:110px;text-align:right;font:inherit;padding:5px 8px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink)}",
      ".acct-dlg .acct-pick input[type=number]:disabled{opacity:.45}",
      ".acct-dlg .acct-totals{display:grid;grid-template-columns:1fr auto;gap:4px 12px;font-size:13px;margin:0 0 10px;font-variant-numeric:tabular-nums}",
      ".acct-dlg .acct-totals .num{text-align:right}",
      ".acct-dlg .acct-check{display:flex!important;flex-direction:row;align-items:center;gap:8px;font-size:13px!important;color:var(--ink)!important}",
      ".acct-dlg .acct-check input{width:auto!important}",
      ".acct-dlg .acct-lines{width:100%;border-collapse:collapse;font-size:13px;margin:6px 0 12px}",
      ".acct-dlg .acct-lines th,.acct-dlg .acct-lines td{padding:6px 8px;border-bottom:1px solid var(--line);text-align:left}",
      ".acct-dlg .acct-lines th{font-size:12px;color:var(--muted);font-weight:600;background:color-mix(in srgb,var(--ink) 3%,var(--card))}",
      ".acct-dlg .acct-lines .num{text-align:right;font-variant-numeric:tabular-nums}",
      ".acct-dlg .acct-dlg-error{color:#b33;font-size:13px;margin:6px 0 0;min-height:1em}",
      ".acct-dlg .acct-dlg-error:empty{display:none}",
      ".acct-dlg .acct-ro{font-size:14px;color:var(--ink)}",
      ".acct-dlg .form-actions .btn,.acct-dlg .btn{border-radius:999px;font-weight:600}",
      ".acct-dlg .form-actions .btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}",
      ".acct-dlg .btn.danger{background:#fff5f5;border-color:#fecaca;color:#b91c1c}",
      "@media (max-width:720px){.ios-accounting .acct-table td .row-actions{flex-wrap:wrap}.acct-dlg .acct-pick{grid-template-columns:auto 1fr}.acct-dlg .acct-pick input[type=number]{grid-column:2;width:100%}}",
    ].join("\n");
    const el = document.createElement("style");
    el.id = "jb-acct-styles";
    el.textContent = css;
    document.head.appendChild(el);
  }
  async function acctLock(client) {
    try { return await acctApi("get_lock_date", { client }); } catch { return { lock_date: null }; }
  }

  // ---------- in-page dialog (uses the app's books dialog; falls back to its own overlay) ----------
  function acctOpenDialog(title, html, wide) {
    ensureAcctStyles();
    if (typeof openCrudDialog === "function" && document.getElementById("booksDialogBody")) {
      openCrudDialog(title, '<div class="acct-dlg">' + html + "</div>", wide);
      return document.getElementById("booksDialogBody");
    }
    let ov = document.getElementById("acctDlgOverlay");
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "acctDlgOverlay";
      ov.innerHTML = '<div class="acct-dlg-box" role="dialog" aria-modal="true" style="position:fixed;z-index:40;left:50%;top:50%;transform:translate(-50%,-50%);width:min(720px,calc(100vw - 32px));max-height:calc(100vh - 40px);overflow:auto;padding:22px;border:1px solid var(--line);border-radius:24px;background:var(--card,#fff);color:var(--ink);box-shadow:0 24px 60px rgba(29,36,51,.22)"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><h2 id="acctDlgTitle" style="margin:0;font-size:18px"></h2><button type="button" class="btn" data-acct-dlg-close="1">×</button></div><div id="acctDlgBody" class="acct-dlg"></div></div>';
      ov.style.cssText = "position:fixed;inset:0;z-index:39;background:rgba(20,24,33,.35)";
      document.body.appendChild(ov);
      ov.addEventListener("click", (ev) => { if (ev.target === ov || ev.target.closest("[data-acct-dlg-close]")) acctCloseDialog(); });
    }
    ov.hidden = false;
    ov.querySelector("#acctDlgTitle").textContent = title;
    const body = ov.querySelector("#acctDlgBody");
    body.innerHTML = html;
    return body;
  }
  function acctCloseDialog() {
    const ov = document.getElementById("acctDlgOverlay");
    if (ov && !ov.hidden) { ov.hidden = true; return; }
    if (typeof closeCrudDialog === "function") closeCrudDialog();
  }
  function acctDialogError(body, msg) {
    const el = body.querySelector(".acct-dlg-error");
    if (el) el.textContent = msg || "";
  }
  function acctActions(primaryLabel, primaryId) {
    return '<div class="form-actions"><button type="button" class="btn" data-acct-dlg-cancel="1">Cancel</button>' +
      (primaryLabel ? '<button type="button" class="btn primary" id="' + primaryId + '">' + acctEsc(primaryLabel) + "</button>" : "") +
      '</div><p class="acct-dlg-error" role="alert"></p>';
  }
  function acctWireCancel(body) {
    body.querySelectorAll("[data-acct-dlg-cancel]").forEach((b) => { b.onclick = () => acctCloseDialog(); });
  }
  function acctField(label, inner) {
    return "<label><span>" + acctEsc(label) + "</span>" + inner + "</label>";
  }

  // ---------- Bank accounts ----------
  async function renderAcctBankAccounts(client) {
    const [banks, lock] = await Promise.all([acctApi("list_bank_accounts", { client }), acctLock(client)]);
    const q = __acctSearch.bank_accounts || "";
    let list = (banks || []).filter((b) => acctMatches([b.code, b.name, acctBankKind(b)], q));
    list = acctSortRows("bank_accounts", list, (b, k) => k === "code" ? String(b.code) : k === "name" ? String(b.name) : acctBankKind(b));
    const rows = list.map((b) =>
      "<tr><td><strong>" + acctEsc(b.code) + "</strong></td><td>" + acctEsc(b.name) + "</td><td>" + acctBadge(acctBankKind(b)) + "</td>" +
      '<td class="acct-acts"><div class="row-actions"><button type="button" class="btn small" data-jump="bank" data-bank="' + acctEsc(b.code) + '">Reconcile</button></div></td></tr>'
    ).join("");
    let body;
    if (!(banks || []).length) body = acctEmpty("No bank accounts yet", "Bank and credit card accounts used for payments and reconciliation appear here.");
    else if (!list.length) body = acctEmpty("No bank accounts match your search", "Try a different code or name, or clear the search.");
    else body = acctTable(acctSortHead("bank_accounts", [["code", "Code"], ["name", "Name"], ["type", "Type"], ["", ""]]), rows);
    document.getElementById("main").innerHTML = acctShell(
      "Bank accounts",
      "Bank and credit card accounts used for payments and reconciliation.",
      acctActionRow('<button type="button" class="btn" data-jump="bank">Bank reconciliation</button><button type="button" class="btn" data-jump="bank_rules">Bank rules</button>') +
      acctFilters("bank_accounts", "", "Search code or name", list.length, (banks || []).length) + body,
      "",
      lock
    );
    wireAcctCommon();
  }

  // ---------- Bank rules ----------
  let __acctRulesPreview = null;
  async function renderAcctBankRules(client) {
    const [rules, banks, lock] = await Promise.all([acctApi("list_bank_rules", { client }), acctApi("list_bank_accounts", { client }).catch(() => []), acctLock(client)]);
    const q = __acctSearch.bank_rules || "";
    const ruleType = (r) => acctWords(r.rule_type || r.direction || "");
    let list = (rules || []).filter((r) => acctMatches([r.name, ruleType(r), r.priority, r.match_value, r.active ? "on" : "turned off"], q));
    list = acctSortRows("bank_rules", list, (r, k) => k === "priority" ? Number(r.priority || 0) : k === "type" ? ruleType(r) : k === "status" ? (r.active ? "On" : "Off") : String(r.name || ""));
    const rows = list.map((r) =>
      '<tr' + (r.active ? "" : ' class="acct-archived"') + "><td><strong>" + acctEsc(r.name) + "</strong></td><td>" + acctEsc(ruleType(r)) + '</td><td class="num">' + acctEsc(r.priority ?? "") + "</td>" +
      "<td>" + (r.active ? acctBadge("On") : acctBadge("Turned off", "draft")) + "</td>" +
      '<td class="acct-acts"><div class="row-actions">' + (r.active
        ? '<button type="button" class="btn small" data-acct-act="deactivate-rule" data-id="' + r.id + '">Turn off</button>'
        : '<button type="button" class="btn small" data-acct-act="activate-rule" data-id="' + r.id + '">Turn on</button>') +
      "</div></td></tr>"
    ).join("");
    let panel = "";
    if (__acctRulesPreview) {
      const sug = __acctRulesPreview.suggestions || [];
      panel = '<div class="ios-card acct-preview"><div class="ios-card-h" style="display:flex;justify-content:space-between;gap:8px;align-items:center"><h3 style="margin:0;font-size:15px">Preview for ' + acctEsc(__acctRulesPreview.bank_label || "") + "</h3>" +
        '<button type="button" class="btn small" data-acct-act="close-rules-preview">Close preview</button></div>' +
        '<div class="ios-card-b"><p class="ios-note" style="margin:0 0 10px">' + sug.length + " statement line" + (sug.length === 1 ? "" : "s") + " would be coded by a rule. Nothing has been posted yet.</p>" +
        (sug.length ? '<div class="ios-table-wrap ios-inv-table"><table><thead><tr><th>Statement line</th><th>Date</th><th>Rule</th></tr></thead><tbody>' +
          sug.map((s) => "<tr><td>" + acctEsc(s.description || ("Statement line " + s.statement_line)) + "</td><td>" + acctEsc(s.date ? acctDate(s.date) : "—") + "</td><td>" + acctBadge("Rule: " + s.rule_name) + "</td></tr>").join("") +
          "</tbody></table></div>" : "") +
        "</div></div>";
    }
    let body;
    if (!(rules || []).length) body = acctEmpty("No bank rules yet", "Rules suggest coding for unmatched statement lines.");
    else if (!list.length) body = acctEmpty("No bank rules match your search", "Try a different name or type, or clear the search.");
    else body = acctTable(acctSortHead("bank_rules", [["name", "Name"], ["type", "Type"], ["priority", "Priority", true], ["status", "Status"], ["", ""]]), rows);
    const bankSel = (banks && banks.length) ? acctSelect("acctRulesBank", "Bank account", banks.map((b) => ({ id: b.code, label: b.code + " " + b.name })), acctCurrentBank()) : "";
    document.getElementById("main").innerHTML = acctShell(
      "Bank rules",
      "Rules suggest coding for unmatched statement lines. Preview first, then apply them from Bank reconciliation. Rules are turned off rather than deleted.",
      acctActionRow('<button type="button" class="btn" data-acct-act="preview-rules">Preview</button><button type="button" class="btn" data-jump="bank">Bank reconciliation</button>') +
      acctFilters("bank_rules", bankSel, "Search name or type", list.length, (rules || []).length) +
      panel + body,
      '<button type="button" class="btn primary" data-crud="new-bank-rule">Add rule</button>',
      lock
    );
    document.getElementById("acctRulesBank")?.addEventListener("change", (ev) => {
      sessionStorage.setItem("jb_acct_bank", ev.target.value);
      __acctRulesPreview = null;
    });
    wireAcctCommon();
  }

  // ---------- Bank reconciliation ----------
  function acctStmtStatus(s, sug) {
    const matched = !!(s.matched_to || s.match_method);
    if (matched) return "Reconciled";
    if (s.partly_matched) return "Partly matched";
    if (sug) return "Rule suggested";
    return "Unreconciled";
  }
  async function renderAcctBankRec(client) {
    const banks = await acctApi("list_bank_accounts", { client });
    const lock = await acctLock(client);
    let bankCode = acctCurrentBank() || (banks[0] && banks[0].code) || "1010";
    if (banks.length && !banks.some((b) => b.code === bankCode)) bankCode = banks[0].code;
    sessionStorage.setItem("jb_acct_bank", bankCode);
    const bankSel = acctSelect("acctBankSel", "Bank account", banks.map((b) => ({ id: b.code, label: b.code + " " + b.name })), bankCode);
    let lines = { statement_lines: [] };
    let preview = { suggestions: [] };
    try { lines = await acctApi("list_bank_statement_lines", { client, bank_account: bankCode }); } catch (e) { lines = { statement_lines: [], error: e.message }; }
    try { preview = await acctApi("preview_bank_rules", { client, bank_account: bankCode }); } catch { preview = { suggestions: [] }; }
    const sugBy = new Map((preview.suggestions || []).map((s) => [Number(s.statement_line), s]));
    const all = lines.statement_lines || [];
    const q = __acctSearch.bank || "";
    let list = all.filter((s) => acctMatches([acctDate(s.date), s.date, s.description, s.payee, s.reference, s.money_in, s.money_out, acctStmtStatus(s, sugBy.get(Number(acctStmtId(s))))], q));
    list = acctSortRows("bank", list, (s, k) => {
      if (k === "date") return String(s.date || "");
      if (k === "desc") return String(s.description || s.payee || "");
      if (k === "status") return acctStmtStatus(s, sugBy.get(Number(acctStmtId(s))));
      if (k === "in") return Number(s.money_in || 0);
      if (k === "out") return Number(s.money_out || 0);
      return "";
    });
    const rows = list.map((s) => {
      const id = acctStmtId(s);
      const sug = sugBy.get(Number(id));
      const matched = !!(s.matched_to || s.match_method);
      const partial = !!s.partly_matched;
      const inn = Number(s.money_in || 0), out = Number(s.money_out || 0);
      const detail = [];
      if (matched && s.matched_to) detail.push("Matched to journal #" + s.matched_to.journal_entry + (s.match_method === "auto" ? " (auto)" : ""));
      else if (partial) detail.push("Partly matched: " + acctMoney(s.allocated) + " of " + acctMoney(inn || out));
      if (s.reference) detail.push("Ref " + s.reference);
      const st = acctStmtStatus(s, sug);
      const badge = matched ? acctBadge("Reconciled") : partial ? acctBadge("Partly matched", "draft") : sug ? acctBadge("Rule: " + sug.rule_name) : acctBadge("Unreconciled", "draft");
      void st;
      let acts = '<div class="row-actions">';
      if (matched) acts += '<button type="button" class="btn small" data-acct-act="unmatch" data-id="' + acctEsc(id) + '">Unmatch</button>';
      else {
        if (partial) acts += '<button type="button" class="btn small" data-acct-act="unmatch" data-id="' + acctEsc(id) + '">Unmatch</button>';
        acts += '<button type="button" class="btn small primary" data-acct-act="match" data-id="' + acctEsc(id) + '">Match</button>';
        if (!partial) acts += '<button type="button" class="btn small" data-acct-act="create" data-id="' + acctEsc(id) + '">Create</button>' +
          '<button type="button" class="btn small" data-acct-act="transfer" data-id="' + acctEsc(id) + '">Transfer</button>';
      }
      acts += '<button type="button" class="btn small" data-acct-act="discuss" data-id="' + acctEsc(id) + '">Discuss</button><button type="button" class="btn small" data-record-files="bank_line" data-record-id="' + acctEsc(id) + '">Files</button></div>';
      return '<tr data-stmt="' + acctEsc(id) + '"><td style="white-space:nowrap">' + acctEsc(acctDate(s.date)) + "</td>" +
        "<td>" + acctEsc(s.description || s.payee || "") +
        (detail.length ? '<span class="acct-desc">' + acctEsc(detail.join(" · ")) + "</span>" : "") +
        (s.discuss_note ? '<span class="acct-desc">Discuss: ' + acctEsc(s.discuss_note) + "</span>" : "") + "</td>" +
        "<td>" + badge + "</td>" +
        '<td class="num">' + (inn ? acctMoneyText(inn, client) : "—") + '</td><td class="num">' + (out ? acctMoneyText(out, client) : "—") + "</td>" +
        '<td class="acct-acts">' + acts + "</td></tr>";
    }).join("");
    let body;
    if (!all.length) body = acctEmpty("No statement lines yet", "Add them from the bank statement.");
    else if (!list.length) body = acctEmpty("No statement lines match your search", "Try a different description, amount or status, or clear the search.");
    else body = acctTable(acctSortHead("bank", [["date", "Date"], ["desc", "Description"], ["status", "Status"], ["in", "Money in", true], ["out", "Money out", true], ["", ""]]), rows);

    document.getElementById("main").innerHTML = acctShell(
      "Bank reconciliation",
      "Match statement lines to the books, create spend or receive entries, record transfers, or leave a note to discuss. Credit cards are included.",
      acctActionRow('<button type="button" class="btn" data-acct-act="import-pdf-stmt">Import PDF statement</button><button type="button" class="btn" data-acct-act="auto-post-unmatched">Auto-post unmatched</button><button type="button" class="btn" data-acct-act="auto-match">Auto-match</button><button type="button" class="btn" data-acct-act="apply-rules">Apply rules</button><button type="button" class="btn" data-jump="bank_rules">Bank rules</button>') +
      acctFilters("bank", bankSel, "Search description, amount or status", list.length, all.length) +
      (lines.error ? '<p class="bad">' + acctEsc(lines.error) + "</p>" : "") + body,
      '<button type="button" class="btn primary" data-crud="add-bank-lines">Add statement lines</button>',
      lock
    );
    document.getElementById("acctBankSel")?.addEventListener("change", (ev) => {
      sessionStorage.setItem("jb_acct_bank", ev.target.value);
      renderAcctBankRec(client);
    });
    wireAcctCommon(bankCode);
  }
  async function acctStmtLine(client, bank, id) {
    const lines = await acctApi("list_bank_statement_lines", { client, bank_account: bank });
    return (lines.statement_lines || []).find((x) => String(acctStmtId(x)) === String(id));
  }
  function acctStmtSummary(s, bankLabel) {
    const inn = Number(s.money_in || 0), out = Number(s.money_out || 0);
    return '<div class="acct-dlg-stmt"><strong>' + acctEsc(acctDate(s.date)) + " · " + acctEsc(s.description || "Statement line") + "</strong>" +
      '<span class="desc">' + (inn ? "Money in " : "Money out ") + acctMoney(inn || out) + (bankLabel ? " · " + acctEsc(bankLabel) : "") +
      (s.partly_matched ? " · already matched " + acctMoney(s.allocated) : "") + "</span></div>";
  }

  // Match: pick one or more book lines, set amounts (partial allowed).
  async function acctOpenMatch(client, bank, id) {
    const s = await acctStmtLine(client, bank, id);
    if (!s) throw new Error("Statement line not found");
    const inn = Number(s.money_in || 0) > 0;
    const target = acctCents(s.money_in || s.money_out) - acctCents(s.partly_matched ? s.allocated : 0);
    let books = [];
    try {
      const rep = await acctApi("bank_reconciliation", { client, bank_account: bank });
      books = rep.unmatched_book_items || [];
    } catch (e) { books = []; }
    // Same direction only, and something still left to allocate.
    const cands = books.filter((b) => (inn ? Number(b.money_in || 0) > 0 : Number(b.money_out || 0) > 0))
      .map((b) => {
        const full = acctCents(b.money_in || b.money_out);
        const rem = b.remaining != null ? acctCents(b.remaining) : full;
        return { ...b, rem };
      }).filter((b) => b.rem > 0);
    cands.sort((a, b) => (Math.abs(a.rem - target) - Math.abs(b.rem - target)) || String(a.date).localeCompare(String(b.date)));
    const list = cands.length ? '<div class="acct-pick-list">' + cands.map((b, i) =>
      '<div class="acct-pick"><input type="checkbox" data-acct-pick="' + i + '" aria-label="Select journal #' + acctEsc(b.journal_entry) + '">' +
      '<div><strong>Journal #' + acctEsc(b.journal_entry) + "</strong> · " + acctEsc(b.description || "") +
      '<span class="desc">' + acctEsc(acctDate(b.date)) + (b.reference ? " · Ref " + acctEsc(b.reference) : "") +
      " · " + acctMoney(b.rem / 100) + " left to match" + (b.allocated ? " (of " + acctMoney(b.money_in || b.money_out) + ")" : "") + "</span></div>" +
      '<input type="number" step="0.01" min="0" data-acct-pick-amt="' + i + '" value="' + (Math.min(b.rem, target) / 100).toFixed(2) + '" disabled aria-label="Amount to match"></div>'
    ).join("") + "</div>"
      : '<div class="acct-pick-list"><div class="acct-pick"><span></span><div class="muted">No unmatched ' + (inn ? "money-in" : "money-out") + ' entries on this account. Use Create or Transfer instead.</div><span></span></div></div>';
    const body = acctOpenDialog("Match statement line",
      acctStmtSummary(s, "") +
      '<p class="dialog-sub">Tick one or more journal entries. Change an amount to match only part of an entry.</p>' + list +
      '<div class="acct-totals"><span>Statement amount to match</span><span class="num">' + acctMoney(target / 100) + "</span>" +
      "<span>Selected</span><span class=\"num\" id=\"acctMatchSel\">0.00</span>" +
      "<span>Difference</span><span class=\"num\" id=\"acctMatchDiff\">" + acctMoney(target / 100) + "</span></div>" +
      '<label class="acct-check"><input type="checkbox" id="acctMatchPartial"> Allow a partial match (leave the rest unmatched for now)</label>' +
      acctActions(cands.length ? "Match" : "", "acctMatchGo"), true);
    acctWireCancel(body);
    const sel = () => cands.map((b, i) => {
      const cb = body.querySelector('[data-acct-pick="' + i + '"]');
      const amt = body.querySelector('[data-acct-pick-amt="' + i + '"]');
      return { b, on: !!(cb && cb.checked), amt: acctCents(amt && amt.value) };
    }).filter((x) => x.on);
    const refresh = () => {
      const total = sel().reduce((t, x) => t + x.amt, 0);
      body.querySelector("#acctMatchSel").textContent = acctMoney(total / 100);
      const diff = target - total;
      body.querySelector("#acctMatchDiff").textContent = acctMoney(diff / 100);
      cands.forEach((_, i) => {
        const cb = body.querySelector('[data-acct-pick="' + i + '"]');
        const amt = body.querySelector('[data-acct-pick-amt="' + i + '"]');
        if (amt && cb) amt.disabled = !cb.checked;
      });
    };
    body.querySelectorAll("[data-acct-pick],[data-acct-pick-amt]").forEach((el) => { el.addEventListener("input", refresh); el.addEventListener("change", refresh); });
    refresh();
    const go = body.querySelector("#acctMatchGo");
    if (go) go.onclick = async () => {
      const picked = sel();
      try {
        if (!picked.length) throw new Error("Tick at least one journal entry.");
        for (const x of picked) {
          if (!(x.amt > 0)) throw new Error("Enter an amount above zero for journal #" + x.b.journal_entry + ".");
          if (x.amt > x.b.rem) throw new Error("Journal #" + x.b.journal_entry + " only has " + acctMoney(x.b.rem / 100) + " left to match.");
        }
        const total = picked.reduce((t, x) => t + x.amt, 0);
        const partial = !!body.querySelector("#acctMatchPartial")?.checked;
        if (total > target) throw new Error("The selected amounts add up to more than the statement line.");
        if (total < target && !partial) throw new Error("The selected amounts are " + acctMoney((target - total) / 100) + " short. Tick more entries or allow a partial match.");
        go.disabled = true;
        await acctWrite("reconcile_find_and_match", {
          client, bank_account: bank, statement_line: Number(id),
          matches: picked.map((x) => ({ journal_entry: Number(x.b.journal_entry), journal_line: Number(x.b.journal_line), amount: x.amt / 100 })),
          allow_partial: partial && total < target,
        });
        acctCloseDialog();
        acctNotice(total < target ? "Partly matched" : "Matched");
        await renderAcctBankRec(client);
      } catch (e) { go.disabled = false; acctDialogError(body, e.message || String(e)); }
    };
  }

  async function acctOpenCreate(client, bank, id) {
    const [s, accounts] = await Promise.all([acctStmtLine(client, bank, id), acctApi("list_accounts", { client })]);
    if (!s) throw new Error("Statement line not found");
    const out = Number(s.money_out || 0) > 0;
    const amount = Number(s.money_in || s.money_out || 0);
    const usable = (accounts || []).filter((a) => !(a.archived || a.archived_at) && a.active !== false && String(a.code) !== String(bank) && !["1100"].includes(String(a.code)) || false);
    const groups = {};
    usable.forEach((a) => { const k = acctWords(a.type || "other"); (groups[k] = groups[k] || []).push(a); });
    const opts = Object.keys(groups).map((g) => '<optgroup label="' + acctEsc(g) + '">' + groups[g].map((a) =>
      '<option value="' + acctEsc(a.code) + '">' + acctEsc(a.code + " · " + a.name) + "</option>").join("") + "</optgroup>").join("");
    const body = acctOpenDialog(out ? "Create spend money" : "Create receive money",
      acctStmtSummary(s, "") +
      '<form class="form-grid" id="acctCreateForm" onsubmit="return false">' +
      acctField(out ? "Who was paid (optional)" : "Who paid (optional)", '<input type="text" id="acctCreateWho">') +
      acctField(out ? "Expense or asset account" : "Income or other account", '<select id="acctCreateAcct" required><option value="">Choose an account…</option>' + opts + "</select>") +
      acctField("Description", '<input type="text" id="acctCreateDesc" value="' + acctEsc(s.description || "") + '">') +
      '<div class="acct-ro">Amount: <strong>' + acctMoney(amount) + "</strong> · Date: " + acctEsc(acctDate(s.date)) + "</div>" +
      acctActions(out ? "Create and reconcile" : "Create and reconcile", "acctCreateGo") + "</form>", false);
    acctWireCancel(body);
    body.querySelector("#acctCreateGo").onclick = async () => {
      const account = body.querySelector("#acctCreateAcct").value;
      try {
        if (!account) throw new Error("Choose an account.");
        await acctWrite("reconcile_create_transaction", {
          client, bank_account: bank, statement_line: Number(id),
          contact: body.querySelector("#acctCreateWho").value.trim(),
          memo: body.querySelector("#acctCreateDesc").value.trim(),
          lines: [{ account, amount, description: body.querySelector("#acctCreateDesc").value.trim() }],
        });
        acctCloseDialog();
        acctNotice("Created and reconciled");
        await renderAcctBankRec(client);
      } catch (e) { acctDialogError(body, e.message || String(e)); }
    };
  }

  async function acctOpenTransfer(client, bank, id) {
    const [s, banks] = await Promise.all([acctStmtLine(client, bank, id), acctApi("list_bank_accounts", { client })]);
    if (!s) throw new Error("Statement line not found");
    const out = Number(s.money_out || 0) > 0;
    const amount = Number(s.money_in || s.money_out || 0);
    const others = (banks || []).filter((b) => String(b.code) !== String(bank));
    const here = (banks || []).find((b) => String(b.code) === String(bank));
    const opts = others.map((b) => '<option value="' + acctEsc(b.code) + '">' + acctEsc(b.code + " · " + b.name + " (" + acctBankKind(b) + ")") + "</option>").join("");
    const body = acctOpenDialog("Record a transfer",
      acctStmtSummary(s, here ? here.name : "") +
      '<form class="form-grid" onsubmit="return false">' +
      acctField(out ? "Transferred to" : "Transferred from", '<select id="acctTransferOther"><option value="">Choose a bank or credit card…</option>' + opts + "</select>") +
      '<div class="acct-ro">Amount: <strong>' + acctMoney(amount) + "</strong> · Date: " + acctEsc(acctDate(s.date)) + "</div>" +
      '<p class="dialog-sub">' + (out ? "Money left this account." : "Money arrived in this account.") + " The other account's statement line can be matched to this transfer later.</p>" +
      acctActions("Record transfer", "acctTransferGo") + "</form>", false);
    acctWireCancel(body);
    body.querySelector("#acctTransferGo").onclick = async () => {
      const other = body.querySelector("#acctTransferOther").value;
      try {
        if (!other) throw new Error("Choose the other bank or credit card account.");
        await acctWrite("transfer_bank_funds", {
          client,
          from_bank_account: out ? bank : other,
          to_bank_account: out ? other : bank,
          date: s.date, amount, statement_line: Number(id),
        });
        acctCloseDialog();
        acctNotice("Transfer recorded");
        await renderAcctBankRec(client);
      } catch (e) { acctDialogError(body, e.message || String(e)); }
    };
  }

  async function acctOpenDiscuss(client, bank, id) {
    const s = await acctStmtLine(client, bank, id);
    if (!s) throw new Error("Statement line not found");
    const body = acctOpenDialog("Discuss statement line",
      acctStmtSummary(s, "") +
      '<form class="form-grid" onsubmit="return false">' +
      acctField("Note (for example, a question for the client)", '<textarea id="acctDiscussNote" rows="4">' + acctEsc(s.discuss_note || "") + "</textarea>") +
      acctActions("Save note", "acctDiscussGo") + "</form>", false);
    acctWireCancel(body);
    body.querySelector("#acctDiscussGo").onclick = async () => {
      try {
        await acctWrite("set_bank_line_note", { client, bank_account: bank, statement_line: Number(id), note: body.querySelector("#acctDiscussNote").value });
        acctCloseDialog();
        acctNotice("Note saved");
        await renderAcctBankRec(client);
      } catch (e) { acctDialogError(body, e.message || String(e)); }
    };
  }

  // ---------- Chart of accounts ----------
  let __acctCoaFilter = "all";
  async function renderAcctCoa(client) {
    const [acc, lock] = await Promise.all([
      acctApi("list_accounts", { client, includeInactive: true }).catch(() => acctApi("list_accounts", { client })),
      acctLock(client),
    ]);
    const all = acc || [];
    const isArchived = (a) => !!(a.archived || a.archived_at);
    const filter = __acctCoaFilter || "all";
    const q = __acctSearch.coa || "";
    let list = all.filter((a) => filter === "archived" ? isArchived(a) : filter === "active" ? !isArchived(a) : true);
    const statusTotal = list.length;
    list = list.filter((a) => acctMatches([a.code, a.name, acctWords(a.type), a.subtype ? acctWords(a.subtype) : "", a.description, isArchived(a) ? "archived" : "active"], q));
    list = acctSortRows("coa", list, (a, k) => k === "name" ? String(a.name) : k === "type" ? acctWords(a.type) : k === "subtype" ? acctWords(a.subtype || "") : k === "status" ? (isArchived(a) ? "Archived" : a.is_system ? "System" : "Active") : String(a.code));
    const rows = list.map((a) => {
      const archived = isArchived(a);
      return '<tr' + (archived ? ' class="acct-archived"' : "") + "><td><strong>" + acctEsc(a.code) + "</strong></td><td>" + acctEsc(a.name) +
        (a.description ? '<span class="acct-desc">' + acctEsc(a.description) + "</span>" : "") + "</td><td>" + acctEsc(acctWords(a.type)) + "</td><td>" + acctEsc(a.subtype ? acctWords(a.subtype) : "—") + "</td>" +
        "<td>" + (archived ? acctBadge("Archived", "draft") : a.is_system ? acctBadge("System") : acctBadge("Active")) + "</td>" +
        '<td class="acct-acts"><div class="row-actions">' + (archived
          ? '<button type="button" class="btn small" data-acct-act="restore-acct" data-code="' + acctEsc(a.code) + '">Restore</button>'
          : (a.is_system ? "" : '<button type="button" class="btn small" data-acct-act="archive-acct" data-code="' + acctEsc(a.code) + '">Archive</button>')) +
        "</div></td></tr>";
    }).join("");
    let body;
    if (!all.length) body = acctEmpty("No accounts yet", "Add accounts to build your chart of accounts.");
    else if (!list.length) body = acctEmpty("No accounts match", "Try a different code, name or type, or clear the search.");
    else body = acctTable(acctSortHead("coa", [["code", "Code"], ["name", "Name"], ["type", "Type"], ["subtype", "Sub-type"], ["status", "Status"], ["", ""]]), rows);
    const sel = acctSelect("acctCoaFilter", "Filter accounts by status", [
      { id: "all", label: "All", count: all.length },
      { id: "active", label: "Active", count: all.filter((a) => !isArchived(a)).length },
      { id: "archived", label: "Archived", count: all.filter(isArchived).length },
    ], filter);
    document.getElementById("main").innerHTML = acctShell(
      "Chart of accounts",
      "Each account shows its type, sub-type and description. System accounts cannot be archived.",
      acctFilters("coa", sel, "Search code, name or type", list.length, statusTotal) + body,
      '<button type="button" class="btn primary" data-crud="add-account">Add account</button>',
      lock
    );
    wireAcctCommon();
  }

  // ---------- Fixed assets ----------
  let __acctAssetFilter = "registered";
  async function renderAcctFixedAssets(client) {
    const lock = await acctLock(client);
    const all = (await acctApi("list_fixed_assets", { client }).catch(() => [])) || [];
    const filter = __acctAssetFilter || "registered";
    const q = __acctSearch.fixed_assets || "";
    let list = all.filter((a) => filter === "all" ? true : a.status === filter);
    const statusTotal = list.length;
    list = list.filter((a) => acctMatches([a.asset_number, a.name, acctWords(a.status), a.purchase_date, acctDate(a.purchase_date)], q));
    list = acctSortRows("fixed_assets", list, (a, k) => {
      if (k === "name") return String(a.name || "");
      if (k === "status") return String(a.status || "");
      if (k === "date") return String(a.purchase_date || "");
      if (k === "cost") return Number(a.purchase_price ?? a.cost ?? 0);
      if (k === "dep") return Number(a.accum_dep || 0);
      if (k === "book") return Number(a.book_value ?? a.purchase_price ?? a.cost ?? 0);
      return String(a.asset_number || "");
    });
    const rows = list.map((a) => {
      const st = String(a.status || "");
      return "<tr><td><strong>" + acctEsc(a.asset_number || "") + "</strong></td><td>" + acctEsc(a.name) +
        (a.disposal_date ? '<span class="acct-desc">Disposed ' + acctEsc(acctDate(a.disposal_date)) + "</span>" : "") + "</td>" +
        "<td>" + acctBadge(acctWords(st), st === "draft" ? "draft" : "") + "</td>" +
        '<td style="white-space:nowrap">' + acctEsc(a.purchase_date ? acctDate(a.purchase_date) : "—") + "</td>" +
        '<td class="num">' + acctMoneyText(a.purchase_price ?? a.cost ?? 0, client) + '</td><td class="num">' + acctMoneyText(a.accum_dep || 0, client) + '</td><td class="num">' + acctMoneyText(a.book_value ?? a.purchase_price ?? a.cost ?? 0, client) + "</td>" +
        '<td class="acct-acts"><div class="row-actions">' +
        (st === "draft" ? '<button type="button" class="btn small primary" data-acct-act="register-asset" data-id="' + a.id + '">Register</button>' : "") +
        (st === "registered" ? '<button type="button" class="btn small" data-acct-act="dispose-asset" data-id="' + a.id + '">Dispose</button>' : "") +
        "</div></td></tr>";
    }).join("");
    let body;
    if (!statusTotal) body = acctEmpty("There are no items to display", filter === "all" ? "Add an asset to start the register." : "Nothing in this status right now.");
    else if (!list.length) body = acctEmpty("No assets match your search", "Try a different number or name, or clear the search.");
    else body = acctTable(acctSortHead("fixed_assets", [["number", "Number"], ["name", "Name"], ["status", "Status"], ["date", "Purchase date"], ["cost", "Cost", true], ["dep", "Accum. depreciation", true], ["book", "Book value", true], ["", ""]]), rows);
    const assetTabs = '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">' + ["draft", "registered", "disposed", "all"].map((f) => {
      const label = f[0].toUpperCase() + f.slice(1);
      const count = f === "all" ? all.length : all.filter((a) => a.status === f).length;
      return '<button type="button" class="pd-outline-btn' + (filter === f ? ' active' : '') + '" data-acct-asset-tab="' + f + '"' + (filter === f ? ' aria-current="true"' : '') + '>' + label + ' (' + count + ')</button>';
    }).join('') + '</div>';
    document.getElementById("main").innerHTML = acctShell(
      "Fixed assets",
      "Add assets as drafts, register them, run depreciation after a preview, or dispose of them.",
      assetTabs + acctFilters("fixed_assets", "", "Search Fixed assets", list.length, statusTotal) + body,
      '<button type="button" class="btn primary" data-crud="new-asset">+ Asset</button><button type="button" class="btn" data-acct-act="dep">Depreciation…</button>',
      lock
    );
    wireAcctCommon();
    document.querySelectorAll("#main [data-acct-asset-tab]").forEach((button) => button.addEventListener("click", () => {
      __acctAssetFilter = button.getAttribute("data-acct-asset-tab") || "registered";
      renderAcctFixedAssets(client);
    }));
  }
  async function acctOpenDepreciation(client) {
    const body = acctOpenDialog("Depreciation",
      '<form class="form-grid" onsubmit="return false">' +
      acctField("Period end", '<input type="date" id="acctDepEnd" value="' + acctEsc(acctToday()) + '">') +
      '<p class="dialog-sub">Preview shows what would be posted. Nothing is posted until you choose Run depreciation.</p>' +
      '<div id="acctDepPreview"></div>' +
      '<div class="form-actions"><button type="button" class="btn" data-acct-dlg-cancel="1">Cancel</button>' +
      '<button type="button" class="btn" id="acctDepPreviewBtn">Preview</button>' +
      '<button type="button" class="btn primary" id="acctDepRunBtn">Run depreciation</button></div>' +
      '<p class="acct-dlg-error" role="alert"></p></form>', false);
    acctWireCancel(body);
    const showPreview = async () => {
      const end = body.querySelector("#acctDepEnd").value;
      if (!end) throw new Error("Choose a period end date.");
      const p = await acctApi("preview_depreciation", { client, period_end: end });
      const lines = p.lines || [];
      body.querySelector("#acctDepPreview").innerHTML = '<p class="acct-sub">Depreciation to ' + acctEsc(acctDate(end)) + ": <strong>" + acctMoney(p.total) + "</strong> across " + lines.length + " asset" + (lines.length === 1 ? "" : "s") + ".</p>" +
        (lines.length ? '<table class="acct-lines"><thead><tr><th>Asset</th><th class="num">Amount</th></tr></thead><tbody>' +
          lines.map((l) => "<tr><td>" + acctEsc((l.asset_number || "") + " · " + (l.name || "")) + '</td><td class="num">' + acctMoney(l.amount) + "</td></tr>").join("") + "</tbody></table>" : "");
      return p;
    };
    body.querySelector("#acctDepPreviewBtn").onclick = async () => { try { acctDialogError(body, ""); await showPreview(); } catch (e) { acctDialogError(body, e.message); } };
    body.querySelector("#acctDepRunBtn").onclick = async () => {
      try {
        acctDialogError(body, "");
        const end = body.querySelector("#acctDepEnd").value;
        const p = await showPreview();
        if (!(p.lines || []).length) throw new Error("No depreciation is due for this period.");
        const btn = body.querySelector("#acctDepRunBtn");
        if (btn.dataset.confirm !== "1") { btn.dataset.confirm = "1"; btn.textContent = "Confirm: post " + acctMoney(p.total); return; }
        const r = await acctWrite("run_depreciation", { client, period_end: end });
        acctCloseDialog();
        acctNotice(r.posted === false ? (r.note || "Nothing posted") : "Depreciation posted" + (r.journal_entry ? " as journal #" + r.journal_entry : ""));
        await renderAcctFixedAssets(client);
      } catch (e) { acctDialogError(body, e.message || String(e)); }
    };
    try { await showPreview(); } catch (_) {}
  }

  async function acctOpenDispose(client, id) {
    const [all, banks] = await Promise.all([acctApi("list_fixed_assets", { client }), acctApi("list_bank_accounts", { client }).catch(() => [])]);
    const a = (all || []).find((x) => String(x.id) === String(id));
    if (!a) throw new Error("Asset not found");
    const opts = (banks || []).map((b) => '<option value="' + acctEsc(b.code) + '">' + acctEsc(b.code + " · " + b.name) + "</option>").join("");
    const body = acctOpenDialog("Dispose of asset",
      '<div class="acct-dlg-stmt"><strong>' + acctEsc((a.asset_number || "") + " · " + a.name) + '</strong><span class="desc">Cost ' + acctMoney(a.purchase_price ?? a.cost) +
      " · book value " + acctMoney(a.book_value ?? a.purchase_price ?? a.cost) + "</span></div>" +
      '<form class="form-grid" onsubmit="return false">' +
      acctField("Disposal date", '<input type="date" id="acctDispDate" value="' + acctEsc(acctToday()) + '">') +
      acctField("Sale proceeds", '<input type="number" step="0.01" min="0" id="acctDispProceeds" value="0.00">') +
      (opts ? acctField("Proceeds received into", '<select id="acctDispBank">' + opts + "</select>") : "") +
      '<p class="dialog-sub">A disposal journal is posted. The asset stays in the register as disposed.</p>' +
      acctActions("Dispose", "acctDispGo") + "</form>", false);
    acctWireCancel(body);
    body.querySelector("#acctDispGo").onclick = async () => {
      try {
        const date = body.querySelector("#acctDispDate").value;
        if (!date) throw new Error("Choose a disposal date.");
        const proceeds = Number(body.querySelector("#acctDispProceeds").value || 0);
        if (proceeds < 0) throw new Error("Proceeds cannot be negative.");
        const payload = { client, id: Number(id), date, proceeds };
        const bk = body.querySelector("#acctDispBank");
        if (bk && bk.value) payload.bank_account = bk.value;
        const r = await acctWrite("dispose_fixed_asset", payload);
        acctCloseDialog();
        acctNotice("Asset disposed" + (r.journal_entry ? " (journal #" + r.journal_entry + ")" : ""));
        __acctAssetFilter = "disposed";
        await renderAcctFixedAssets(client);
      } catch (e) { acctDialogError(body, e.message || String(e)); }
    };
  }

  // ---------- Manual journals ----------
  function acctJournalInfo(e) {
    const bits = [acctDate(e.date)];
    if (e.reference) bits.push("Ref " + e.reference);
    if (e.auto_reverse_date) bits.push(e.auto_reversed_by ? "Auto-reversed by #" + e.auto_reversed_by : "Auto-reverses on " + acctDate(e.auto_reverse_date));
    if (e.reverses_entry) bits.push("Reverses #" + e.reverses_entry);
    if (e.reversed_by) bits.push("Reversed by #" + e.reversed_by);
    return bits.join(" · ");
  }
  function acctJournalExtra(e) {
    const bits = [];
    if (e.reference) bits.push("Ref " + e.reference);
    if (e.auto_reverse_date) bits.push(e.auto_reversed_by ? "Auto-reversed by #" + e.auto_reversed_by : "Auto-reverses on " + acctDate(e.auto_reverse_date));
    if (e.reverses_entry) bits.push("Reverses #" + e.reverses_entry);
    if (e.reversed_by) bits.push("Reversed by #" + e.reversed_by);
    return bits.join(" · ");
  }
  function acctJournalActions(e, small) {
    const st = String(e.status || "");
    const cls = "btn" + (small ? " small" : "");
    let h = "";
    if (st === "draft") {
      h += '<button type="button" class="' + cls + '" data-crud="edit-journal" data-no="' + acctEsc(e.entry_no) + '">Edit</button>';
      h += '<button type="button" class="' + cls + ' primary" data-crud="post-journal" data-no="' + acctEsc(e.entry_no) + '">Post</button>';
      h += '<button type="button" class="' + cls + ' danger" data-crud="discard-journal" data-no="' + acctEsc(e.entry_no) + '">Discard draft</button>';
    } else if (st === "posted" && !e.reversed_by && !e.manual_reversal_blocked) {
      h += '<button type="button" class="' + cls + '" data-crud="reverse-journal" data-no="' + acctEsc(e.entry_no) + '">Reverse</button>';
    } else if (st === "posted" && !e.reversed_by && e.manual_reversal_blocked) {
      h += '<span class="muted" title="' + acctEsc(e.manual_reversal_blocked) + '">Source workflow</span>';
    }
    h += '<button type="button" class="' + cls + '" data-record-files="journal" data-record-id="' + acctEsc(e.entry_no) + '" data-label="Journal #' + acctEsc(e.entry_no) + '">Files</button>';
    return h;
  }
  function acctJournalStatus(e) {
    const st = String(e.status || "");
    return st === "void" ? "Discarded" : acctWords(st);
  }
  function acctJournalSectionTabs(active) {
    return '<nav class="ios-invoice-tabs" aria-label="Journal pages">' + [
      ["journal", "Manual journals"], ["repeating_journals", "Repeating journals"],
    ].map(([id, label]) => '<button type="button" class="ios-invoice-tab' + (active === id ? ' active' : '') + '" data-jump="' + id + '"' + (active === id ? ' aria-current="page"' : '') + '>' + label + '</button>').join('') + '</nav>';
  }
  let __acctJournalFilter = "all";
  async function renderAcctJournals(client) {
    const lock = await acctLock(client);
    // Create any auto-reversals that have reached their reversal date (never early).
    try { await acctWrite("process_due_reversals", { client }); } catch (_) {}
    const entries = (await acctApi("list_journal_entries", { client, limit: 500 }).catch(() => [])) || [];
    const filter = __acctJournalFilter;
    const q = __acctSearch.journal || "";
    const sorted = entries.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)) || (b.entry_no - a.entry_no));
    let list = sorted.filter((e) => filter === "all" ? true : e.status === filter);
    const statusTotal = list.length;
    list = list.filter((e) => acctMatches([e.entry_no, "#" + e.entry_no, e.memo, e.reference, acctJournalStatus(e), e.date, acctDate(e.date), acctJournalExtra(e)], q));
    list = acctSortRows("journal", list, (e, k) => {
      if (k === "memo") return String(e.memo || "");
      if (k === "date") return String(e.date || "");
      if (k === "status") return acctJournalStatus(e);
      if (k === "amount") return Number(e.total_debit || 0);
      return Number(e.entry_no || 0);
    });
    const rows = list.map((e) => {
      const st = String(e.status || "");
      const extra = acctJournalExtra(e);
      return '<tr' + (st === "void" ? ' class="acct-archived"' : "") + "><td><strong>#" + acctEsc(e.entry_no) + "</strong></td>" +
        '<td><button type="button" class="acct-open" data-acct-act="open-journal" data-no="' + acctEsc(e.entry_no) + '">' + acctEsc(e.memo || "Journal") + "</button>" +
        (extra ? '<span class="acct-desc">' + acctEsc(extra) + "</span>" : "") + "</td>" +
        '<td style="white-space:nowrap">' + acctEsc(acctDate(e.date)) + "</td>" +
        "<td>" + acctBadge(acctJournalStatus(e), st === "draft" || st === "void" ? "draft" : "") + "</td>" +
        '<td class="num">' + acctMoneyText(e.total_debit ?? 0, client) + "</td>" +
        '<td class="acct-acts"><div class="row-actions">' + acctJournalActions(e, true) + "</div></td></tr>";
    }).join("");
    let body;
    if (!statusTotal) body = acctEmpty("There are no items to display", filter === "all" ? "Create a manual journal to adjust the books." : "Nothing in this status right now.");
    else if (!list.length) body = acctEmpty("No journals match your search", "Try a different number, narration or status, or clear the search.");
    else body = acctTable(acctSortHead("journal", [["no", "Number"], ["memo", "Narration"], ["date", "Date"], ["status", "Status"], ["amount", "Amount", true], ["", ""]]), rows);
    const sel = acctSelect("acctJournalFilter", "Filter journals by status", [["all", "All"], ["draft", "Draft"], ["posted", "Posted"], ["void", "Discarded"]].map(([f, l]) => ({
      id: f, label: l, count: f === "all" ? entries.length : entries.filter((e) => e.status === f).length,
    })), filter);
    document.getElementById("main").innerHTML = acctShell(
      "Manual journals",
      "Save drafts, then post them. Posted journals are never deleted; correct them with Reverse. Auto-reversals are created on their reversal date, not before.",
      acctFilters("journal", sel, "Search Manual journals", list.length, statusTotal) + body,
      '<button type="button" class="btn primary" data-crud="new-journal">+ Journal</button><button type="button" class="btn" data-jump="repeating_journals">Repeating journals</button>',
      lock
    );
    wireAcctCommon();
  }
  async function acctOpenJournal(client, no) {
    const e = await acctApi("get_journal_entry", { client, entry_no: Number(no) });
    const st = String(e.status || "");
    const lines = (e.lines || []).map((l) => "<tr><td>" + acctEsc(l.account) + "</td><td>" + acctEsc(l.description || "") + '</td><td class="num">' + (l.debit ? acctMoney(l.debit) : "") + '</td><td class="num">' + (l.credit ? acctMoney(l.credit) : "") + "</td></tr>").join("");
    const body = acctOpenDialog("Journal #" + e.entry_no,
      '<p class="dialog-sub">' + acctEsc(acctJournalInfo(e)) + " · " + acctEsc(st === "void" ? "Discarded" : acctWords(st)) + (e.memo ? " · " + acctEsc(e.memo) : "") + "</p>" +
      '<table class="acct-lines"><thead><tr><th>Account</th><th>Description</th><th class="num">Debit</th><th class="num">Credit</th></tr></thead><tbody>' + lines +
      '</tbody><tfoot><tr><td colspan="2"><strong>Total</strong>' + (e.balanced ? "" : ' <span style="color:#b33">Not balanced</span>') + '</td><td class="num"><strong>' + acctMoney(e.total_debit) + '</strong></td><td class="num"><strong>' + acctMoney(e.total_credit) + "</strong></td></tr></tfoot></table>" +
      (st === "posted" ? '<p class="dialog-sub">Posted journals are never deleted. Use Reverse to correct this one.</p>' : "") +
      '<div class="form-actions"><button type="button" class="btn" data-acct-dlg-cancel="1">Close</button>' + acctJournalActions(e, false) + "</div>", true);
    acctWireCancel(body);
    // The books dialog sits outside .content, so call the existing journal handlers from index.html directly.
    body.querySelectorAll("[data-crud]").forEach((b) => {
      b.onclick = async () => {
        const act = b.dataset.crud, n = b.dataset.no;
        acctCloseDialog();
        try {
          if (act === "edit-journal" && typeof crudJournal === "function") {
            const full = await acctApi("get_journal_entry", { client, entry_no: Number(n) });
            return crudJournal(full);
          }
          if (act === "post-journal" && typeof crudPostEntry === "function") return crudPostEntry(n);
          if (act === "discard-journal" && typeof crudDiscardEntry === "function") return crudDiscardEntry(n);
          if (act === "reverse-journal" && typeof crudReverseEntry === "function") return crudReverseEntry(n);
        } catch (e) { acctNotice(e.message || String(e), false); }
      };
    });
  }

  // ---------- Repeating journals ----------
  async function renderAcctRepeating(client) {
    const lock = await acctLock(client);
    const all = (await acctApi("list_repeating", { client, kind: "journal" }).catch(() => [])) || [];
    const q = __acctSearch.repeating_journals || "";
    const every = (r) => r.every_n + " " + r.unit + (Number(r.every_n) === 1 ? "" : "s");
    let list = all.filter((r) => acctMatches([r.name, every(r), r.next_date, acctDate(r.next_date)], q));
    list = acctSortRows("repeating_journals", list, (r, k) => k === "every" ? String(every(r)) : k === "next" ? String(r.next_date || "") : String(r.name || ""));
    const rows = list.map((r) =>
      "<tr><td><strong>" + acctEsc(r.name) + "</strong></td><td>" + acctEsc(every(r)) + '</td><td style="white-space:nowrap">' + acctEsc(acctDate(r.next_date)) + "</td></tr>"
    ).join("");
    let body;
    if (!all.length) body = acctEmpty("No repeating journals yet", "Schedule journals that are created on a cycle.");
    else if (!list.length) body = acctEmpty("No repeating journals match your search", "Try a different name, or clear the search.");
    else body = acctTable(acctSortHead("repeating_journals", [["name", "Name"], ["every", "Every"], ["next", "Next"]]), rows);
    document.getElementById("main").innerHTML = acctShell(
      "Repeating journals",
      "Schedules that create journal drafts when they are due.",
      '<div class="invoice-tabs-actions-row">' + acctJournalSectionTabs("repeating_journals") + '<div class="ios-actions ios-inv-title-actions"><button type="button" class="btn" data-acct-act="generate-repeating">Generate due</button><button type="button" class="btn primary" data-crud="new-repeating" data-kind="journal">+ New</button></div></div>' +
      acctFilters("repeating_journals", "", "Search name", list.length, all.length) + body,
      "",
      lock
    );
    wireAcctCommon();
  }
  const ACCT_PAGE_RENDER = {
    bank_accounts: (c) => renderAcctBankAccounts(c),
    bank_rules: (c) => renderAcctBankRules(c),
    bank: (c) => renderAcctBankRec(c),
    coa: (c) => renderAcctCoa(c),
    fixed_assets: (c) => renderAcctFixedAssets(c),
    journal: (c) => renderAcctJournals(c),
    repeating_journals: (c) => renderAcctRepeating(c),
  };
  function wireAcctCommon(bankCode) {
    ensureAcctStyles();
    const rerender = () => (ACCT_PAGE_RENDER[tab] || (() => {}))(acctClient());
    document.querySelectorAll("[data-acct-jump]").forEach((btn) => {
      btn.onclick = () => {
        const next = btn.getAttribute("data-acct-jump");
        if (next === "files") { if (typeof selectTab === "function") selectTab("files"); return; }
        if (typeof selectTab === "function") selectTab(next);
      };
    });
    document.querySelectorAll('.ios-accounting [data-jump="bank"][data-bank]').forEach((btn) => {
      btn.addEventListener("click", () => { sessionStorage.setItem("jb_acct_bank", btn.getAttribute("data-bank")); }, true);
    });
    const filterSel = (id, set) => document.getElementById(id)?.addEventListener("change", (ev) => { set(ev.target.value); rerender(); });
    filterSel("acctJournalFilter", (v) => { __acctJournalFilter = v || "all"; });
    filterSel("acctCoaFilter", (v) => { __acctCoaFilter = v || "all"; });
    document.querySelectorAll("#main [data-acct-sort]").forEach((b) => {
      b.addEventListener("click", async () => {
        const page = b.getAttribute("data-acct-sort"), key = b.getAttribute("data-key");
        const cur = __acctSort[page];
        if (cur && cur.key === key) __acctSort[page] = { key, dir: cur.dir === "asc" ? "desc" : "asc" };
        else __acctSort[page] = { key, dir: "asc" };
        await rerender();
        document.querySelector('#main [data-acct-sort="' + page + '"][data-key="' + key + '"]')?.focus();
      });
    });
    document.querySelectorAll("#main [data-acct-search]").forEach((el) => {
      const page = el.getAttribute("data-acct-search");
      let timer = null;
      el.addEventListener("input", () => {
        clearTimeout(timer);
        timer = setTimeout(async () => {
          __acctSearch[page] = el.value;
          const pos = el.selectionStart;
          await rerender();
          const again = document.querySelector('#main [data-acct-search="' + page + '"]');
          if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (e) { /* search inputs may not support it */ } }
        }, 180);
      });
      el.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape" && el.value) { el.value = ""; el.dispatchEvent(new Event("input")); }
      });
    });
    document.querySelectorAll("[data-acct-act]").forEach((btn) => {
      btn.onclick = () => acctAction(btn.getAttribute("data-acct-act"), btn, bankCode);
    });
  }

  async function acctAction(act, btn, bankCode) {
    const client = acctClient();
    const bank = bankCode || acctCurrentBank();
    try {
      if (act === "deactivate-rule") { await acctWrite("deactivate_bank_rule", { client, id: Number(btn.dataset.id) }); return renderAcctBankRules(client); }
      if (act === "activate-rule") { await acctWrite("activate_bank_rule", { client, id: Number(btn.dataset.id) }); return renderAcctBankRules(client); }
      if (act === "preview-rules") {
        const sel = document.getElementById("acctRulesBank");
        const b = (sel && sel.value) || bank;
        const p = await acctApi("preview_bank_rules", { client, bank_account: b });
        const banks = await acctApi("list_bank_accounts", { client }).catch(() => []);
        const found = (banks || []).find((x) => x.code === b);
        __acctRulesPreview = { ...(p || {}), bank_label: found ? found.code + " " + found.name : b };
        return renderAcctBankRules(client);
      }
      if (act === "close-rules-preview") { __acctRulesPreview = null; return renderAcctBankRules(client); }
      if (act === "apply-rules") { const r = await acctWrite("apply_bank_rules", { client, bank_account: bank }); acctNotice("Rules applied" + (r && r.applied != null ? ": " + r.applied : "")); return renderAcctBankRec(client); }
      if (act === "import-pdf-stmt") return typeof window.jbOpenBankPdfImport === "function" && window.jbOpenBankPdfImport(client, bank, () => renderAcctBankRec(client));
      if (act === "auto-post-unmatched") return typeof window.jbOpenBulkBankAutoPost === "function" && window.jbOpenBulkBankAutoPost(client, bank, () => renderAcctBankRec(client));
      if (act === "auto-match") { const r = await acctWrite("auto_match_bank_statement", { client, bank_account: bank }); acctNotice("Auto-matched " + ((r && r.matched) || 0)); return renderAcctBankRec(client); }
      if (act === "unmatch") { await acctWrite("unmatch_bank_statement_line", { client, bank_account: bank, statement_line: Number(btn.dataset.id) }); return renderAcctBankRec(client); }
      if (act === "discuss") return acctOpenDiscuss(client, bank, btn.dataset.id);
      if (act === "create") return acctOpenCreate(client, bank, btn.dataset.id);
      if (act === "transfer") return acctOpenTransfer(client, bank, btn.dataset.id);
      if (act === "match") return acctOpenMatch(client, bank, btn.dataset.id);
      if (act === "archive-acct") { await acctWrite("archive_account", { client, code: btn.dataset.code }); return renderAcctCoa(client); }
      if (act === "restore-acct") { await acctWrite("restore_account", { client, code: btn.dataset.code }); return renderAcctCoa(client); }
      if (act === "register-asset") { await acctWrite("register_fixed_asset", { client, id: Number(btn.dataset.id) }); return renderAcctFixedAssets(client); }
      if (act === "dispose-asset") return acctOpenDispose(client, btn.dataset.id);
      if (act === "dep" || act === "preview-dep" || act === "run-dep") return acctOpenDepreciation(client);
      if (act === "open-journal") return acctOpenJournal(client, btn.dataset.no);
      if (act === "generate-repeating") {
        const r = await acctWrite("generate_repeating", { client });
        acctNotice("Generated " + ((r && r.created) || 0) + " repeating items");
        return renderAcctRepeating(client);
      }
    } catch (e) {
      acctNotice(e.message || String(e), false);
    }
  }

  function acctHideChrome() {
    const pt = document.getElementById("pageTitle");
    if (pt) { pt.hidden = true; pt.textContent = ""; }
    const filters = document.querySelector(".page-filters");
    if (filters) filters.style.display = "none";
  }
  function acctRestoreChrome() {
    const filters = document.querySelector(".page-filters");
    if (filters && filters.style.display === "none") filters.style.display = "";
  }

  async function jbHandleAccountingTab(client) {
    ensureAcctStyles();
    const allAcctTabs = ["bank_accounts", "bank_rules", "bank", "coa", "fixed_assets", "journal", "repeating_journals", "document_register", "currencies", "conversion_balances", "year_end_close", "audit_log"];
    if (allAcctTabs.includes(tab)) acctHideChrome(); else acctRestoreChrome();
    if (tab === "bank_accounts") { await renderAcctBankAccounts(client); return true; }
    if (tab === "bank_rules") { await renderAcctBankRules(client); return true; }
    if (tab === "bank") { await renderAcctBankRec(client); return true; }
    if (tab === "coa") { await renderAcctCoa(client); return true; }
    if (tab === "fixed_assets") { await renderAcctFixedAssets(client); return true; }
    if (tab === "journal") { await renderAcctJournals(client); return true; }
    if (tab === "repeating_journals") { await renderAcctRepeating(client); return true; }
    return false;
  }

  window.jbHandleAccountingTab = jbHandleAccountingTab;
  window.jbAcctEnsureStyles = ensureAcctStyles;

  // Wrap the app's booksHandleTab (the outermost wrapper installed by reporting.js). Only mark as
  // patched once the real handler has been wrapped; never treat "page exists" as patched.
  function patchAccounting() {
    if (window.__jbAcctWrapped) return true;
    if (typeof booksHandleTab !== "function") return false;
    window.__jbAcctWrapped = true;
    window.__jbAcctPatched = true;
    const prev = booksHandleTab;
    const wrapped = async function booksHandleTabAccounting(client) {
      try {
        const handled = await jbHandleAccountingTab(client);
        if (handled) return true;
      } catch (e) {
        console.error(e);
        if (typeof showNotice === "function") showNotice(e.message || String(e), false);
        return true;
      }
      return prev(client);
    };
    wrapped.__jbAcctWrapper = true;
    booksHandleTab = wrapped;
    return true;
  }
  if (!patchAccounting()) {
    const _wait = setInterval(() => {
      if (!patchAccounting()) return;
      clearInterval(_wait);
    }, 30);
    // If some other script replaced booksHandleTab after us, wrap again.
  }
  window.addEventListener("load", () => {
    if (typeof booksHandleTab === "function" && !booksHandleTab.__jbAcctWrapper) {
      window.__jbAcctWrapped = false;
      patchAccounting();
      if (typeof render === "function" && typeof tab !== "undefined" && ACCT_TABS.some(([id]) => id === tab)) render();
    }
  });
})();
