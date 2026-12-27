(function () {
  const TAX_TABS = new Set(["tax_rates","tax_settings","sales_tax","sales_tax_audit","tax_returns","profits_tax"]);
  let __txSearch = {};
  let __txSort = {};
  let __txGroupBy = "component";
  let __txReportFrom = "";
  let __txReportTo = "";
  let __txSelectedRates = new Set();
  let __txHideGettingStarted = false;
  try { __txHideGettingStarted = localStorage.getItem("jb_tax_gs_hidden") === "1"; } catch (e) {}
  let __txReturnId = null;
  const SEARCH_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20 20l-3.5-3.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const LOCK_ICON = '<svg class="tx-lock" viewBox="0 0 24 24" width="16" height="16" aria-label="In use"><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 11V8a4 4 0 018 0v3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';

  function txEsc(s) { return String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
  function txFmt(n) { return n === undefined || n === null || n === "" ? "" : Number(n).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function txPct(n) { const v = Number(n); if (!isFinite(v)) return "0%"; return (Math.round(v * 10000) / 10000) + "%"; }
  function txTotalRate(comps) { return Math.round((comps || []).reduce((sum, c) => sum + (Number(c.rate) || 0), 0) * 10000) / 10000; }
  function txClient() { return typeof clientId === "function" ? clientId() : (document.getElementById("client")?.value || ""); }
  async function txApi(name, params) {
    if (typeof api === "function") return api(name, params);
    throw new Error("api() missing");
  }
  async function txWrite(name, body) {
    if (typeof apiWrite === "function") return apiWrite(name, body);
    const r = await fetch("/books/api/" + name, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || r.statusText);
    return d;
  }
  function txNotice(msg, ok) { if (typeof showNotice === "function") showNotice(msg, ok !== false); }
  function txRange() {
    const from = document.getElementById("from")?.value || "";
    const to = document.getElementById("to")?.value || "";
    return { from, to };
  }
  function txCrumb(title) {
    return '<nav class="ios-crumb" aria-label="Breadcrumb"><button type="button" data-jump="tax_rates">Tax</button><span class="sep">›</span><span>' + txEsc(title) + "</span></nav>";
  }
  let __txPendingSearch = null;
  function txShell(title, body, actionsHtml) {
    const pendingSearch = __txPendingSearch;
    __txPendingSearch = null;
    if (window.jbPdShell) {
      let rendered = window.jbPdShell.render({
        parent: "Tax",
        parentJump: "tax_rates",
        title,
        searchId: pendingSearch ? ("txTopSearch_" + pendingSearch.page) : "",
        searchPlaceholder: pendingSearch ? pendingSearch.placeholder : ("Search " + title),
        searchValue: pendingSearch ? pendingSearch.value : "",
        bodyHtml: body,
      }).replace('<div class="pd-actionbar-left"></div>', '<div class="pd-actionbar-left">' + (actionsHtml || "") + "</div>");
      if (pendingSearch) {
        rendered = rendered.replace('id="txTopSearch_' + pendingSearch.page + '"', 'id="txTopSearch_' + pendingSearch.page + '" data-tx-search="' + txEsc(pendingSearch.page) + '"');
      }
      return '<div class="ios-sales ios-tax">' + rendered + "</div>";
    }
    const titleActions = actionsHtml
      ? (typeof iosTitle === "function"
          ? iosTitle(title, null, '<div class="ios-actions ios-inv-title-actions">' + actionsHtml + "</div>")
          : '<div class="ios-title-row"><div><h1>' + txEsc(title) + '</h1></div><div class="ios-actions ios-inv-title-actions">' + actionsHtml + "</div></div>")
      : (typeof iosTitle === "function" ? iosTitle(title, null, "") : '<div class="ios-title-row"><div><h1>' + txEsc(title) + "</h1></div></div>");
    return '<div class="ios-sales ios-tax">' + txCrumb(title) + titleActions + body + "</div>";
  }
  function txActionRow(html) { return html ? '<div class="ios-actions ios-inv-actions">' + html + "</div>" : ""; }
  function txFilters(page, selectsHtml, placeholder, shown, total) {
    const q = __txSearch[page] || "";
    if (placeholder && window.jbPdShell) {
      __txPendingSearch = { page, placeholder, value: q };
      if (!selectsHtml) return "";
      return '<div class="ios-inv-filters">' + selectsHtml + "</div>";
    }
    return '<div class="ios-inv-filters">' + (selectsHtml || "") +
      (placeholder ? '<label class="ios-inv-search">' + SEARCH_ICON +
        '<input type="search" data-tx-search="' + page + '" aria-label="' + txEsc(placeholder) + '" placeholder="' + txEsc(placeholder) + '" autocomplete="off" value="' + txEsc(q) + '"></label>' : "") +
      (q && shown != null ? '<span class="ios-inv-result">' + shown + " of " + total + " shown</span>" : "") +
      "</div>";
  }
  function txMatches(parts, q) {
    q = String(q || "").trim().toLowerCase();
    if (!q) return true;
    const hay = parts.filter((x) => x != null).map((x) => String(x)).join(" ").toLowerCase();
    return q.split(/\s+/).filter(Boolean).every((w) => hay.indexOf(w) > -1);
  }
  function txSortHead(page, cols) {
    const sort = __txSort[page] || { key: "", dir: "asc" };
    return cols.map(([key, label, num]) => {
      if (!key) return '<th class="' + (num ? "num" : "") + '">' + txEsc(label) + "</th>";
      const active = sort.key === key;
      const ind = active ? (sort.dir === "asc" ? "\u25B2" : "\u25BC") : "\u2195";
      const aria = active ? (sort.dir === "asc" ? "ascending" : "descending") : "none";
      return '<th class="ios-sortable' + (num ? " num" : "") + '" aria-sort="' + aria + '"><button type="button" class="ios-sort-btn' + (active ? " on" : "") + '" data-tx-sort="' + page + '" data-key="' + key + '" title="Sort by ' + txEsc(label) + '"><span>' + txEsc(label) + '</span><span class="ios-sort-ind" aria-hidden="true">' + ind + "</span></button></th>";
    }).join("");
  }
  function txSortRows(page, rows, valueOf) {
    const sort = __txSort[page];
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
  function txEmpty(title, detail, actionHtml) {
    if (typeof iosEmpty === "function") return '<div class="ios-card">' + iosEmpty(title, detail, actionHtml || "") + "</div>";
    return '<div class="ios-card"><div class="ios-empty"><strong>' + txEsc(title) + "</strong><p>" + txEsc(detail) + "</p>" + (actionHtml || "") + "</div></div>";
  }
  const TX_MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const TX_MONTHS_LONG = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  function txDateLong(v) { const s2 = String(v ?? "").trim(); const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s2); if (!m) return s2 || "—"; return Number(m[3]) + " " + (TX_MONTHS_LONG[Number(m[2]) - 1] || m[2]) + " " + m[1]; }
  function txReportRange() { const from = __txReportFrom || document.getElementById("from")?.value || ""; const to = __txReportTo || document.getElementById("to")?.value || ""; return { from, to }; }
  // "2026-01-10 09:00:00" (SQLite UTC) -> "10 Jan 2026" in Hong Kong time; plain dates keep their day.
  function txDate(v) {
    const s = String(v ?? "").trim();
    if (!s) return "—";
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
    if (!m) return s;
    let y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (m[4] !== undefined) {
      const dt = new Date(Date.UTC(y, mo - 1, d, Number(m[4]), Number(m[5]), Number(m[6] || 0)) + 8 * 3600 * 1000);
      y = dt.getUTCFullYear(); mo = dt.getUTCMonth() + 1; d = dt.getUTCDate();
    }
    return d + " " + (TX_MONTHS[mo - 1] || mo) + " " + y;
  }
  function txBadge(text, cls) { return '<span class="ios-badge' + (cls ? " " + cls : "") + '">' + txEsc(text) + "</span>"; }
  function txField(label, control) { return '<label class="ios-field"><span>' + txEsc(label) + "</span>" + control + "</label>"; }
  function txInput(name, value, attrs) { return '<input name="' + name + '" value="' + txEsc(value || "") + '" ' + (attrs || "") + ">"; }
  function txSelect(name, options, value) {
    return '<select name="' + name + '">' + options.map((o) => {
      const v = typeof o === "object" ? o.id : o;
      const lab = typeof o === "object" ? o.label : o;
      return '<option value="' + txEsc(v) + '"' + (String(v) === String(value) ? " selected" : "") + '>' + txEsc(lab) + "</option>";
    }).join("") + "</select>";
  }
  function txDialog(title, html, wide) {
    if (typeof openCrudDialog === "function") {
      openCrudDialog(title, html, wide);
      const d = document.getElementById("booksDialog");
      if (d) { d.classList.add("tx-dialog"); d.scrollTop = 0; }
    }
  }
  function txCloseDialog() { if (typeof closeCrudDialog === "function") closeCrudDialog(); }
  function txEnsureStyles() {
    if (document.getElementById("jbTaxStyles")) return;
    const st = document.createElement("style");
    st.id = "jbTaxStyles";
    st.textContent = [
      ".ios-tax .ios-inv-table{overflow:auto}",
      ".books-dialog.tx-dialog,.books-dialog:has(.tx-form){z-index:80}",
      ".books-overlay:has(+ .books-dialog.tx-dialog),.books-overlay:has(+ .books-dialog:has(.tx-form)){z-index:79}",
      ".books-dialog:has(.tx-form) .form-actions .btn,.books-dialog:has(.tx-form) .btn{border-radius:999px;font-weight:600}",
      ".books-dialog:has(.tx-form) .btn.primary,.ios-tax .btn.primary{background:var(--accent,#1a9d78);border-color:var(--accent,#1a9d78);color:#fff}",
      ".ios-tax .form-actions .btn{border-radius:999px;font-weight:600}",
      ".ios-tax .btn.primary:hover{filter:brightness(.95)}",
      ".tx-comps{display:grid;gap:10px;margin:8px 0}",
      ".tx-comp-row{display:grid;grid-template-columns:1fr 90px auto 36px;gap:8px;align-items:end}",
      ".tx-nr{display:flex;align-items:center;gap:6px;font-size:13px;padding-bottom:8px;white-space:nowrap}",
      ".tx-compound{display:flex;align-items:center;gap:6px;font-size:13px;grid-column:1/-1;padding:2px 0 8px}",
      ".tx-totals-line{display:flex;flex-wrap:wrap;gap:16px;margin:8px 0 0;font-size:13px;font-weight:600}",
      ".tx-gs{position:relative;margin:0 0 14px;padding:14px 40px 14px 16px;border-radius:16px;border:1px solid #cfe8df;background:#eaf6f1}",
      ".tx-gs h3{margin:0 0 6px;font-size:15px}",
      ".tx-gs p{margin:0;font-size:13px;color:#4b5563}",
      ".tx-gs-close{position:absolute;top:10px;right:10px;border:0;background:transparent;font-size:18px;cursor:pointer;color:#6b7280}",
      ".tx-rate-toolbar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:0 0 10px}",
      ".tx-rate-toolbar .tx-sel-count{color:#6b7280;font-size:13px}",
      ".tx-lock{vertical-align:middle;color:#9ca3af}",
      ".tx-name-link{background:none;border:0;padding:0;color:var(--accent,#1a9d78);font:inherit;font-weight:600;cursor:pointer;text-align:left}",
      ".tx-name-link:hover{text-decoration:underline}",
      ".tx-settings-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}",
      ".tx-report-tabs{display:flex;gap:0;margin:0 0 12px;border-bottom:1px solid var(--line,#e5e7eb)}",
      ".tx-report-tabs button{border:0;background:none;padding:10px 14px;font:inherit;color:#6b7280;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px}",
      ".tx-report-tabs button.on{color:var(--accent,#1a9d78);font-weight:600;border-bottom-color:var(--accent,#1a9d78)}",
      ".tx-report-filters{display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin:0 0 14px;padding:12px 14px;border:1px solid var(--line,#e5e7eb);border-radius:14px;background:var(--card,#fff)}",
      ".tx-report-filters label.tx-date{display:grid;gap:4px;font-size:12px;color:#6b7280}",
      ".tx-report-filters .tx-checks{display:flex;flex-wrap:wrap;gap:12px;align-items:center}",
      ".tx-report-filters .tx-checks label{display:flex;align-items:center;gap:6px;font-size:13px;color:#1d2433}",
      ".tx-report-head{text-align:center;margin:8px 0 16px}",
      ".tx-report-head h2{margin:0 0 4px;font-size:20px}",
      ".tx-report-head .sub{color:#6b7280;font-size:14px}",
      ".tx-meta-table{width:100%;max-width:520px;margin:0 auto 16px;border-collapse:collapse;font-size:13px}",
      ".tx-meta-table td{padding:4px 8px}",
      ".tx-meta-table td:last-child{text-align:right;font-weight:600}",
      ".tx-report-table{width:100%;border-collapse:collapse}",
      ".tx-report-table th,.tx-report-table td{padding:8px 10px;border-bottom:1px solid var(--line,#e5e7eb);text-align:left}",
      ".tx-report-table th.num,.tx-report-table td.num{text-align:right;font-variant-numeric:tabular-nums}",
      ".tx-report-table tr.group td,.tx-report-table tr.subtotal td{background:#f3f5f4;font-weight:600}",
      ".tx-report-table tr.total td{font-weight:700;border-top:2px solid #1d2433}",
      ".tx-report-foot{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 0;align-items:center}",
      ".tx-export-wrap{position:relative;display:inline-block}",
      ".tx-export-menu{position:absolute;left:0;bottom:110%;min-width:140px;background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.12);padding:6px;z-index:5}",
      ".tx-export-menu button{display:block;width:100%;text-align:left;border:0;background:none;padding:8px 10px;border-radius:8px;font:inherit;cursor:pointer}",
      ".tx-export-menu button:hover{background:#f3f5f4}",
      "@media(max-width:900px){.tx-settings-row{grid-template-columns:1fr 1fr}.tx-comp-row{grid-template-columns:1fr 1fr}}",
      "@media(max-width:560px){.tx-settings-row{grid-template-columns:1fr}}"
    ].join("");
    document.head.appendChild(st);
  }
  function txEffFromComps(comps) {
    let eff = 0, running = 0;
    for (const c of comps || []) {
      const r = Number(c.rate) || 0;
      if (c.is_compound) { const add = r * (1 + running / 100); eff += add; running += add; }
      else { eff += r; running += r; }
    }
    return Math.round(eff * 10000) / 10000;
  }
  function txCompRowsHtml(comps) {
    comps = comps && comps.length ? comps.slice() : [{ name: "", rate: 0, is_compound: false, non_recoverable: false }];
    const showCompound = comps.length > 1;
    return '<div class="tx-comps" data-tx-comps>' + comps.map((c, i) => {
      let html = '<div class="tx-comp-row" data-tx-comp>' +
        '<label class="ios-field"><span>Component</span><input name="comp_name" value="' + txEsc(c.name || "") + '" required maxlength="50"></label>' +
        '<label class="ios-field"><span>%</span><input name="comp_rate" type="number" step="0.0001" value="' + txEsc(c.rate ?? 0) + '"></label>' +
        '<label class="tx-nr"><input type="checkbox" name="comp_nr"' + (c.non_recoverable ? " checked" : "") + '> Non-recoverable</label>' +
        '<button type="button" class="btn small" data-tx-comp-del title="Remove">×</button>';
      if (showCompound) {
        html += '<label class="tx-compound"><input type="radio" name="comp_compound_pick" value="' + i + '"' + (c.is_compound ? " checked" : "") + '> Compound (apply to taxed subtotal)</label>';
      }
      return html + '</div>';
    }).join("") + '</div><button type="button" class="btn small" data-tx-comp-add>+ Add a Component</button><div class="tx-totals-line"><span data-tx-total>Total tax rate 0 %</span><span data-tx-eff hidden>Effective tax rate 0 %</span></div>';
  }
  function txReadComps(root) {
    const pick = root.querySelector('input[name="comp_compound_pick"]:checked');
    const compoundIdx = pick ? Number(pick.value) : -1;
    return [...root.querySelectorAll("[data-tx-comp]")].map((row, i) => ({
      name: row.querySelector('[name="comp_name"]')?.value || "",
      rate: Number(row.querySelector('[name="comp_rate"]')?.value || 0),
      non_recoverable: !!row.querySelector('[name="comp_nr"]')?.checked,
      is_compound: compoundIdx === i,
    })).filter((c) => String(c.name || "").trim());
  }
  function txReplaceCompSection(form, rows) {
    const html = txCompRowsHtml(rows);
    const tmp = document.createElement("div");
    tmp.innerHTML = html;
    form.querySelector("[data-tx-comps]").replaceWith(tmp.querySelector("[data-tx-comps]"));
    const oldAdd = form.querySelector("[data-tx-comp-add]");
    const newAdd = tmp.querySelector("[data-tx-comp-add]");
    if (oldAdd && newAdd) oldAdd.replaceWith(newAdd);
    const oldTot = form.querySelector(".tx-totals-line");
    const newTot = tmp.querySelector(".tx-totals-line");
    if (oldTot && newTot) oldTot.replaceWith(newTot);
    else if (newTot && newAdd) newAdd.insertAdjacentElement("afterend", newTot);
  }
  function txWireCompForm(form) {
    const refresh = () => {
      const comps = txReadComps(form);
      const total = txTotalRate(comps);
      const eff = txEffFromComps(comps);
      const totEl = form.querySelector("[data-tx-total]");
      const effEl = form.querySelector("[data-tx-eff]");
      if (totEl) totEl.textContent = "Total tax rate " + total + " %";
      if (effEl) {
        const hasCompound = comps.some((c) => c.is_compound);
        effEl.hidden = !hasCompound;
        effEl.textContent = "Effective tax rate " + eff + " %";
      }
    };
    const currentRows = () => [...form.querySelectorAll("[data-tx-comp]")].map((row, i) => ({
      name: row.querySelector('[name="comp_name"]')?.value || "",
      rate: Number(row.querySelector('[name="comp_rate"]')?.value || 0),
      non_recoverable: !!row.querySelector('[name="comp_nr"]')?.checked,
      is_compound: false,
    }));
    form.addEventListener("input", refresh);
    form.addEventListener("change", refresh);
    form.addEventListener("click", (ev) => {
      if (ev.target.closest("[data-tx-comp-add]")) {
        const rows = currentRows();
        const pick = form.querySelector('input[name="comp_compound_pick"]:checked');
        const idx = pick ? Number(pick.value) : -1;
        if (idx >= 0 && rows[idx]) rows[idx].is_compound = true;
        rows.push({ name: "", rate: 0, is_compound: false, non_recoverable: false });
        txReplaceCompSection(form, rows);
        refresh();
      }
      const del = ev.target.closest("[data-tx-comp-del]");
      if (del) {
        const wrap = form.querySelector("[data-tx-comps]");
        if (wrap && wrap.querySelectorAll("[data-tx-comp]").length > 1) {
          del.closest("[data-tx-comp]").remove();
          const rows = currentRows();
          txReplaceCompSection(form, rows);
          refresh();
        }
      }
    });
    refresh();
  }
  async function txOpenRate(edit) {
    const r = edit || { name: "", components: [{ name: "", rate: 0, is_compound: false, non_recoverable: false }], active: true };
    const html = '<form id="txRateForm" class="form-grid tx-form">' +
      txField("Tax Rate Display Name", txInput("name", r.name, 'required maxlength="50" placeholder="Name shown on invoices and reports"')) +
      '<div><strong>Tax Components</strong>' + txCompRowsHtml(r.components) + '</div>' +
      '<div class="form-actions"><button type="button" class="btn" data-crud-cancel="1">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>';
    txDialog(edit ? "Edit Tax Rate" : "Add New Tax Rate", html, true);
    const form = document.getElementById("txRateForm");
    if (!form) return;
    txWireCompForm(form);
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      const comps = txReadComps(form);
      if (!String(fd.get("name") || "").trim()) { txNotice("Enter a tax rate display name.", false); return; }
      if (!comps.length) { txNotice("Add at least one component.", false); return; }
      if (comps.filter((c) => c.is_compound).length > 1) { txNotice("Only one component can be compound.", false); return; }
      try {
        const payload = { client: txClient(), name: fd.get("name"), components: comps, kind: (edit && edit.kind) || "both" };
        if (edit) await txWrite("update_tax_rate", Object.assign({}, payload, { id: edit.id, active: edit.active !== false }));
        else await txWrite("add_tax_rate", payload);
        txCloseDialog(); txNotice("Tax rate saved.", true);
        if (typeof render === "function") render();
      } catch (e) { txNotice(e.message || String(e), false); }
    };
  }

  async function renderTaxRates(client) {
    txEnsureStyles();
    const rows = await txApi("list_tax_rates", { client }).catch(() => []);
    const list = txSortRows("tax_rates", rows || [], (r, k) => (k === "rate" || k === "accounts_using") ? Number(r[k]) || 0 : (r[k] || ""));
    const primary = '<button type="button" class="btn primary" data-tx-act="new-rate">New Tax Rate</button>';
    const locked = (r) => Number(r.accounts_using || 0) > 0 || !!r.system;
    const selectable = list.filter((r) => !locked(r));
    const selectedCount = [...__txSelectedRates].filter((id) => selectable.some((r) => String(r.id) === String(id))).length;
    let gs = "";
    if (!__txHideGettingStarted) {
      gs = '<div class="tx-gs"><button type="button" class="tx-gs-close" data-tx-act="hide-gs" aria-label="Dismiss">×</button><h3>Getting started with tax rates</h3><p>Tax rates can include one or more components. Use compound only when a component applies to the already-taxed subtotal. Rates in use show a padlock and cannot be deleted.</p></div>';
    }
    const toolbar = '<div class="tx-rate-toolbar"><button type="button" class="btn" data-tx-act="bulk-del-rates"' + (selectedCount ? "" : " disabled") + '>Delete</button><span class="tx-sel-count">' + (selectedCount ? (selectedCount + " selected") : "No items selected") + '</span></div>';
    let body;
    if (!list.length) {
      body = gs + txEmpty("No tax rates", "Add a tax rate when you need GST, VAT or sales tax. Hong Kong clients can leave tax basis as None.", primary);
    } else {
      const head = "<tr><th></th><th>Name</th><th>Tax Rate</th><th>Accounts using this Tax Rate</th></tr>";
      const rowsHtml = list.map((r) => {
        const isLocked = locked(r);
        const checked = __txSelectedRates.has(String(r.id));
        const box = isLocked ? LOCK_ICON : ('<input class="tx-check" type="checkbox" data-tx-rate-check="' + r.id + '"' + (checked ? " checked" : "") + ' aria-label="Select ' + txEsc(r.name) + '">');
        return '<tr><td>' + box + '</td><td><button type="button" class="tx-name-link" data-tx-act="edit-rate" data-id="' + r.id + '">' + txEsc(r.name) + '</button></td><td>' + txPct(r.rate) + '</td><td>' + txEsc(r.accounts_using ?? 0) + '</td></tr>';
      }).join("");
      body = gs + toolbar + '<div class="ios-table-wrap ios-inv-table"><table><thead>' + head + '</thead><tbody>' + rowsHtml + '</tbody></table></div>';
    }
    document.getElementById("main").innerHTML = txShell("Tax rates", body, primary);
    wireTaxCommon("tax_rates");
  }

  async function renderTaxSettings(client) {
    txEnsureStyles();
    const s = await txApi("get_tax_settings", { client }).catch(() => ({ tax_basis: "none" }));
    const primary = '<button type="submit" class="btn primary" form="txSettingsForm">Save</button>';
    const form = '<form id="txSettingsForm" class="ios-card form-grid tx-form" style="padding:18px;display:grid;gap:14px">' +
      '<p class="ios-note">Hong Kong organisations usually keep Tax basis as None. Turn on Accrual or Cash only if you charge GST/VAT/sales tax.</p>' +
      '<div><strong>Sales Tax</strong><div class="tx-settings-row" style="margin-top:8px">' +
        txField("Tax Basis", txSelect("tax_basis", [{ id: "none", label: "None" }, { id: "accrual", label: "Accrual Basis" }, { id: "cash", label: "Cash Basis" }], s.tax_basis || "none")) +
        txField("Tax ID Number", txInput("tax_id_number", s.tax_id_number || "")) +
        txField("Tax ID Display Name", txInput("tax_id_display_name", s.tax_id_display_name || "Tax reg")) +
        txField("Tax Period", txSelect("tax_period", [{ id: "1", label: "1 Monthly" }, { id: "2", label: "2 Monthly" }, { id: "3", label: "3 Monthly" }, { id: "6", label: "6 Monthly" }, { id: "12", label: "Annually" }], String(s.tax_period || "3"))) +
      '</div></div>' +
      '<div><strong>Tax Defaults</strong><div class="tx-settings-row" style="margin-top:8px;grid-template-columns:1fr 1fr">' +
        txField("For Sales", txSelect("sales_amounts_are", [{ id: "exclusive", label: "Tax exclusive" }, { id: "inclusive", label: "Tax inclusive" }, { id: "none", label: "No tax" }, { id: "based_on_last_sale", label: "Based on last sale" }], s.sales_amounts_are || "exclusive")) +
        txField("For Purchases", txSelect("purchase_amounts_are", [{ id: "exclusive", label: "Tax exclusive" }, { id: "inclusive", label: "Tax inclusive" }, { id: "none", label: "No tax" }, { id: "based_on_last_purchase", label: "Based on last purchase" }], s.purchase_amounts_are || "exclusive")) +
      '</div><p class="ios-note">Sales defaults apply to invoices, quotes and credit notes. Purchase defaults apply to bills and purchase orders.</p></div>' +
      txField("Sales tax control account", txInput("sales_tax_account", s.sales_tax_account || "2310")) +
      '<div class="form-actions"><button class="btn primary" type="submit">Save</button></div></form>';
    document.getElementById("main").innerHTML = txShell("Tax settings", form, primary);
    const f = document.getElementById("txSettingsForm");
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(f);
      const payload = { client: txClient() };
      ["tax_basis","tax_id_display_name","tax_id_number","tax_period","sales_amounts_are","purchase_amounts_are","sales_tax_account"].forEach((k) => payload[k] = fd.get(k));
      try { await txWrite("update_tax_settings", payload); txNotice("Tax settings saved.", true); renderTaxSettings(client); }
      catch (e) { txNotice(e.message || String(e), false); }
    };
    wireTaxCommon("tax_settings");
  }

  function txPeriodLabel(months) {
    const m = String(months || "3");
    if (m === "1") return "1 Monthly";
    if (m === "2") return "2 Monthly";
    if (m === "3") return "3 Monthly";
    if (m === "6") return "6 Monthly";
    if (m === "12") return "Annually";
    return m + " Monthly";
  }
  function txReportTabs(active) {
    return '<div class="tx-report-tabs">' +
      '<button type="button" class="' + (active === "summary" ? "on" : "") + '" data-jump="sales_tax">Sales Tax Summary</button>' +
      '<button type="button" class="' + (active === "audit" ? "on" : "") + '" data-jump="sales_tax_audit">Sales Tax Audit Report</button>' +
      '</div>';
  }
  function txReportFilters(showGroup) {
    const { from, to } = txReportRange();
    return '<div class="tx-report-filters">' +
      '<label class="tx-date">From<input type="date" lang="en-CA" data-tx-from value="' + txEsc(from) + '"></label>' +
      '<label class="tx-date">To<input type="date" lang="en-CA" data-tx-to value="' + txEsc(to) + '"></label>' +
      '<button type="button" class="btn" data-tx-act="update-report">Update</button>' +
      (showGroup ? ('<div class="tx-checks">' +
        '<label><input type="radio" name="tx_group" data-tx-group="rate"' + (__txGroupBy === "rate" ? " checked" : "") + '> Show by Tax Rate</label>' +
        '<label><input type="radio" name="tx_group" data-tx-group="component"' + (__txGroupBy === "component" ? " checked" : "") + '> Show by Tax Component</label>' +
        '<label><input type="radio" name="tx_group" data-tx-group="account_type"' + (__txGroupBy === "account_type" ? " checked" : "") + '> Show by Account Type</label>' +
      '</div>') : '') +
      '</div>';
  }
  function txReportHeader(title, data, from, to) {
    const basisLabel = (data.org_tax_basis === "none") ? "None" : ((data.tax_basis || data.org_tax_basis || "accrual") === "cash" ? "Cash Basis" : "Accrual Basis");
    return '<div class="tx-report-head"><h2>' + txEsc(title) + '</h2><div class="sub">' + txEsc(data.client || "") + '</div><div class="sub">For the period ' + txEsc(txDateLong(from)) + ' to ' + txEsc(txDateLong(to)) + '</div></div>' +
      '<table class="tx-meta-table"><tbody>' +
      '<tr><td>' + txEsc(data.tax_id_display_name || "Tax reg") + '</td><td>' + txEsc(data.tax_reg || "—") + '</td></tr>' +
      '<tr><td>Tax Basis</td><td>' + txEsc(basisLabel) + '</td></tr>' +
      '<tr><td>Tax Period covered</td><td>' + txEsc(txPeriodLabel(data.tax_period)) + '</td></tr>' +
      '<tr><td>From</td><td>' + txEsc(txDateLong(from)) + '</td></tr>' +
      '<tr><td>To</td><td>' + txEsc(txDateLong(to)) + '</td></tr>' +
      '</tbody></table>';
  }
  function txReportFooter() {
    return '<div class="tx-report-foot">' +
      '<button type="button" class="btn" data-tx-act="save-return">Save as Draft</button>' +
      '<button type="button" class="btn primary" data-tx-act="save-publish-return">Publish</button>' +
      '<button type="button" class="btn" data-tx-act="print-report">Print</button>' +
      '<div class="tx-export-wrap"><button type="button" class="btn" data-tx-act="toggle-export">Export</button>' +
      '<div class="tx-export-menu" hidden data-tx-export-menu>' +
      '<button type="button" data-tx-act="export-csv">CSV</button>' +
      '<button type="button" data-tx-act="export-pdf">PDF (print)</button>' +
      '</div></div></div>';
  }
  function txSummaryTable(data) {
    const groups = data.groups || [];
    if (!groups.length) return txEmpty("No tax to report", data.note || "No taxable lines in this period.", '<button type="button" class="btn" data-jump="tax_rates">Tax rates</button>');
    let body = "";
    if (data.group_by === "component") {
      const byComp = {};
      groups.forEach((g) => {
        const comp = g.component || (String(g.label || "").split(" — ")[0]) || "No Tax";
        if (!byComp[comp]) byComp[comp] = [];
        byComp[comp].push(g);
      });
      Object.keys(byComp).forEach((comp) => {
        body += '<tr class="group"><td colspan="4">' + txEsc(comp) + '</td></tr>';
        let net = 0, tax = 0;
        byComp[comp].forEach((g) => {
          net += Number(g.net) || 0; tax += Number(g.tax) || 0;
          const rateName = g.rate_name || g.label || "";
          body += '<tr><td>' + txEsc(rateName) + '</td><td class="num">' + txEsc(txPct(g.rate_pct != null ? g.rate_pct : "")) + '</td><td class="num">' + txFmt(g.net) + '</td><td class="num">' + txFmt(g.tax) + '</td></tr>';
        });
        body += '<tr class="subtotal"><td>Total ' + txEsc(comp) + '</td><td></td><td class="num">' + txFmt(net) + '</td><td class="num">' + txFmt(tax) + '</td></tr>';
      });
    } else {
      groups.forEach((g) => {
        const rate = g.rate_pct != null ? g.rate_pct : (String(g.label).match(/\(([0-9.]+)%\)/) || [])[1];
        body += '<tr><td>' + txEsc(g.label) + '</td><td class="num">' + txEsc(rate != null && rate !== "" ? txPct(rate) : "") + '</td><td class="num">' + txFmt(g.net) + '</td><td class="num">' + txFmt(g.tax) + '</td></tr>';
      });
    }
    const totNet = groups.reduce((s, g) => s + (Number(g.net) || 0), 0);
    const totTax = groups.reduce((s, g) => s + (Number(g.tax) || 0), 0);
    body += '<tr class="total"><td>Total</td><td></td><td class="num">' + txFmt(totNet) + '</td><td class="num">' + txFmt(totTax) + '</td></tr>';
    const title = data.group_by === "component" ? "Taxes by Tax Component" : (data.group_by === "account_type" ? "Taxes by Account Type" : "Taxes by Tax Rate");
    return '<h3 style="margin:8px 0">' + txEsc(title) + '</h3><div class="ios-table-wrap ios-inv-table"><table class="tx-report-table"><thead><tr><th>Tax</th><th class="num">Rate</th><th class="num">Net</th><th class="num">Tax</th></tr></thead><tbody>' + body + '</tbody></table></div>';
  }
  async function renderSalesTaxSummary(client) {
    txEnsureStyles();
    const { from, to } = txReportRange();
    if (!__txReportFrom && from) __txReportFrom = from;
    if (!__txReportTo && to) __txReportTo = to;
    const data = await txApi("sales_tax_summary", { client, from, to, group_by: __txGroupBy }).catch(async () => txApi("sales_tax_report", { client, from, to }));
    const primary = '<button type="button" class="btn primary" data-tx-act="save-return">Save as Draft</button>';
    const note = data.note ? ('<p class="ios-note">' + txEsc(data.note) + '</p>') : "";
    const body = txReportTabs("summary") + txReportFilters(true) + txReportHeader("Sales Tax Summary", data, from, to) + note + txSummaryTable(data) + txReportFooter();
    document.getElementById("main").innerHTML = txShell("Sales tax summary", body, primary);
    wireTaxCommon("sales_tax");
  }

  async function renderSalesTaxAudit(client) {
    txEnsureStyles();
    const { from, to } = txReportRange();
    const data = await txApi("sales_tax_audit", { client, from, to }).catch(() => ({ lines: [], note: "Audit API unavailable", client: "" }));
    const lines = data.lines || [];
    const byRate = {};
    lines.forEach((r) => {
      const key = r.tax_rate || "No tax";
      if (!byRate[key]) byRate[key] = { rate: key, pct: r.tax_rate_pct, rows: [], net: 0, tax: 0, gross: 0 };
      const g = byRate[key];
      g.rows.push(r);
      g.net += Number(r.signed_net != null ? r.signed_net : r.net) || 0;
      g.tax += Number(r.signed_tax != null ? r.signed_tax : r.tax) || 0;
      g.gross += Number(r.signed_gross != null ? r.signed_gross : (Number(r.net)||0)+(Number(r.tax)||0)) || 0;
    });
    let table;
    if (!lines.length) table = txEmpty("No audit lines", data.note || "No issued document lines in this period.");
    else {
      let body = "";
      Object.keys(byRate).forEach((key) => {
        const g = byRate[key];
        const label = g.pct != null ? (key + " (" + g.pct + "%)") : key;
        body += '<tr class="group"><td colspan="7">' + txEsc(label) + '</td></tr>';
        g.rows.forEach((r) => {
          body += '<tr><td>' + txEsc(r.date) + '</td><td>' + txEsc(r.account) + '</td><td>' + txEsc(r.reference || r.number || "") + '</td><td>' + txEsc(r.details || r.description || "") + '</td>' +
            '<td class="num">' + txFmt(r.gross != null ? r.gross : ((Number(r.net)||0)+(Number(r.tax)||0))) + '</td>' +
            '<td class="num">' + txFmt(r.tax) + '</td><td class="num">' + txFmt(r.net) + '</td></tr>';
        });
        body += '<tr class="subtotal"><td colspan="4">Total ' + txEsc(label) + '</td><td class="num">' + txFmt(g.gross) + '</td><td class="num">' + txFmt(g.tax) + '</td><td class="num">' + txFmt(g.net) + '</td></tr>';
      });
      table = '<div class="ios-table-wrap ios-inv-table"><table class="tx-report-table"><thead><tr><th>Date</th><th>Account</th><th>Reference</th><th>Details</th><th class="num">Gross</th><th class="num">Tax</th><th class="num">Net</th></tr></thead><tbody>' + body + '</tbody></table></div>';
    }
    const note = data.note ? ('<p class="ios-note">' + txEsc(data.note) + '</p>') : "";
    const body = txReportTabs("audit") + txReportFilters(false) + txReportHeader("Sales Tax Audit Report", data, from, to) + note + table + txReportFooter();
    document.getElementById("main").innerHTML = txShell("Sales tax audit", body, "");
    wireTaxCommon("sales_tax_audit");
  }

  async function renderTaxReturns(client) {
    txEnsureStyles();
    const rows = await txApi("list_tax_returns", { client }).catch(() => []);
    const primary = '<button type="button" class="btn primary" data-tx-act="save-return">New draft from period</button>';
    const second = txActionRow('<button type="button" class="btn" data-jump="sales_tax">Sales tax summary</button>');
    let table;
    if (!(rows || []).length) table = txEmpty("No tax returns", "Save a draft from the Sales tax summary for the selected period, then publish it as a snapshot.", primary);
    else {
      const head = "<tr><th>From</th><th>To</th><th>Basis</th><th>Status</th><th>Published</th><th></th></tr>";
      const body = rows.map((r) => "<tr><td>" + txEsc(txDate(r.from_date)) + "</td><td>" + txEsc(txDate(r.to_date)) + "</td><td>" + txEsc(r.basis) + "</td><td>" +
        (r.status === "published" ? txBadge("Published", "issued") : txBadge("Draft", "draft")) + "</td><td>" + txEsc(r.published_at ? txDate(r.published_at) : "—") +
        '</td><td class="row-actions">' +
        (r.status === "draft" ? '<button type="button" class="btn small" data-tx-act="publish-return" data-id="' + r.id + '">Publish</button> ' : "") +
        '<button type="button" class="btn small" data-tx-act="view-return" data-id="' + r.id + '">Open</button></td></tr>').join("");
      table = '<div class="ios-table-wrap ios-inv-table"><table><thead>' + head + "</thead><tbody>" + body + "</tbody></table></div>";
    }
    document.getElementById("main").innerHTML = txShell("Tax returns", second + table, primary);
    wireTaxCommon("tax_returns");
  }

  async function renderProfitsTax(client) {
    txEnsureStyles();
    const s = await txApi("get_tax_settings", { client }).catch(() => ({}));
    const primary = '<button type="submit" class="btn primary" form="txProfitsForm">Post provision</button>';
    const form = '<form id="txProfitsForm" class="ios-card form-grid tx-form" style="padding:18px;display:grid;gap:12px">' +
      '<p class="ios-note">Hong Kong has no GST/VAT. Use this to post a year-end profits tax provision: debit 5700 Profits tax expense, credit 2300 Profits tax payable. Posted journals are never deleted.</p>' +
      '<p class="ios-note">Prepare the profits tax computation separately using the profit and loss report, general ledger and fixed-asset schedule. Review accounting-to-tax adjustments, capital allowances and any available losses before entering the provision. This screen does not calculate assessable profits or file a return.</p>' +
      txField("Year end", txInput("year_end", "", 'type="date"')) +
      txField("Provision amount", txInput("amount", "", 'type="number" step="0.01" required')) +
      txField("Journal date", txInput("date", "", 'type="date"')) +
      txField("Memo", txInput("memo", "")) +
      '<div class="form-actions"><button class="btn primary" type="submit">Post provision</button></div></form>';
    document.getElementById("main").innerHTML = txShell("Profits tax provision", form, primary);
    const f = document.getElementById("txProfitsForm");
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(f);
      try {
        const res = await txWrite("profits_tax_provision", {
          client: txClient(),
          year_end: fd.get("year_end") || undefined,
          amount: Number(fd.get("amount")),
          date: fd.get("date") || undefined,
          memo: fd.get("memo") || undefined,
        });
        txNotice(res.next_step || "Provision posted.", true);
        if (typeof selectTab === "function") selectTab("journal");
        else if (typeof render === "function") render();
      } catch (e) { txNotice(e.message || String(e), false); }
    };
    wireTaxCommon("profits_tax");
  }
  function wireTaxCommon(page) {
    const main = document.getElementById("main");
    if (!main) return;
    main.querySelectorAll("[data-tx-search]").forEach((input) => {
      input.addEventListener("input", () => {
        __txSearch[input.getAttribute("data-tx-search")] = input.value;
        clearTimeout(input._txT);
        input._txT = setTimeout(() => jbHandleTaxTab(txClient()), 200);
      });
    });
    if (main.dataset.txBound === "1") return;
    main.dataset.txBound = "1";
    main.addEventListener("change", (ev) => {
      const box = ev.target.closest("[data-tx-rate-check]");
      if (!box) return;
      const rid = String(box.getAttribute("data-tx-rate-check") || "");
      if (box.checked) __txSelectedRates.add(rid); else __txSelectedRates.delete(rid);
      renderTaxRates(txClient());
    });
    main.addEventListener("click", async (ev) => {
      const group = ev.target.closest("[data-tx-group]");
      if (group) { __txGroupBy = group.getAttribute("data-tx-group") || "component"; return renderSalesTaxSummary(txClient()); }
      const sortBtn = ev.target.closest("[data-tx-sort]");
      if (sortBtn) {
        const p = sortBtn.getAttribute("data-tx-sort");
        const key = sortBtn.getAttribute("data-key");
        const cur = __txSort[p] || { key: "", dir: "asc" };
        __txSort[p] = { key, dir: cur.key === key && cur.dir === "asc" ? "desc" : "asc" };
        return jbHandleTaxTab(txClient());
      }
      const act = ev.target.closest("[data-tx-act]");
      if (!act) return;
      const kind = act.getAttribute("data-tx-act");
      const id = act.getAttribute("data-id");
      try {
        if (kind === "hide-gs") {
          __txHideGettingStarted = true;
          try { localStorage.setItem("jb_tax_gs_hidden", "1"); } catch {}
          return renderTaxRates(txClient());
        }
        if (kind === "bulk-del-rates") {
          const ids = [...__txSelectedRates];
          if (!ids.length) return;
          if (!confirm(`Delete ${ids.length} selected tax rate(s)? Rates in use cannot be deleted.`)) return;
          for (const rid of ids) await txWrite("delete_tax_rate", { client: txClient(), id: Number(rid) });
          __txSelectedRates.clear();
          txNotice(`Deleted ${ids.length} tax rate(s).`, true);
          return renderTaxRates(txClient());
        }
        if (kind === "update-report") {
          const fromIn = main.querySelector("[data-tx-from]");
          const toIn = main.querySelector("[data-tx-to]");
          if (fromIn) __txReportFrom = fromIn.value || "";
          if (toIn) __txReportTo = toIn.value || "";
          return jbHandleTaxTab(txClient());
        }
        if (kind === "toggle-export") {
          const menu = main.querySelector("[data-tx-export-menu]");
          if (menu) menu.hidden = !menu.hidden;
          return;
        }
        if (kind === "print-report" || kind === "export-pdf") {
          window.print();
          return;
        }
        if (kind === "export-csv") {
          const table = main.querySelector("table.tx-sum-table, .ios-table-wrap table");
          if (!table) { txNotice("No tax table to export.", false); return; }
          const rows = [...table.querySelectorAll("tr")].map((tr) => [...tr.querySelectorAll("th,td")].map((c) => c.textContent.trim()));
          if (!rows.length) { txNotice("No rows to export.", false); return; }
          const safeCell = (v) => {
            let s = String(v ?? "");
            if (/^[=+@\t\r]|^-(?!\d+(\.\d+)?$)/.test(s)) s = "'" + s;
            return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
          };
          const csv = rows.map((r) => r.map(safeCell).join(",")).join("\n");
          const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
          const a = document.createElement("a"); a.href = url; a.download = "sales-tax-report.csv"; a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1500);
          return;
        }
        if (kind === "new-rate") return txOpenRate(null);
        if (kind === "edit-rate") {
          const rates = await txApi("list_tax_rates", { client: txClient() });
          const row = (rates || []).find((r) => Number(r.id) === Number(id));
          if (!row) { txNotice("Tax rate not found", false); return; }
          return txOpenRate(row);
        }
        if (kind === "del-rate") {
          if (!confirm("Delete this tax rate? Rates in use cannot be deleted.")) return;
          await txWrite("delete_tax_rate", { client: txClient(), id: Number(id) });
          txNotice("Tax rate deleted.", true);
          return renderTaxRates(txClient());
        }
        if (kind === "save-return" || kind === "save-publish-return") {
          const { from, to } = txReportRange();
          if (!from || !to) { txNotice("Set the From and To dates first.", false); return; }
          if (kind === "save-publish-return" && !confirm("Save and publish this tax return as an immutable snapshot? The lock date may be set to the period end.")) return;
          const draft = await txWrite("save_tax_return_draft", { client: txClient(), from, to, group_by: __txGroupBy });
          if (kind === "save-publish-return") {
            await txWrite("publish_tax_return", { client: txClient(), id: Number(draft.id) });
            txNotice("Tax return published.", true);
          } else {
            txNotice("Draft tax return saved.", true);
          }
          if (typeof selectTab === "function") return selectTab("tax_returns");
          return renderTaxReturns(txClient());
        }
        if (kind === "publish-return") {
          if (!confirm("Publish this tax return as an immutable snapshot? This does not delete journals. The lock date may be set to the period end.")) return;
          await txWrite("publish_tax_return", { client: txClient(), id: Number(id) });
          txNotice("Tax return published.", true);
          return renderTaxReturns(txClient());
        }
        if (kind === "view-return") {
          const row = await txApi("get_tax_return", { client: txClient(), id: Number(id) });
          const snap = row.snapshot || {};
          const sum = snap.summary || {};
          const html = '<div class="tx-form"><p class="ios-note">' + txEsc(row.status) + " · " + txEsc(txDate(row.from_date)) + " → " + txEsc(txDate(row.to_date)) + " · " + txEsc(row.basis) + "</p>" +
            '<div class="tx-meta"><span><strong>Sales tax:</strong> ' + txFmt(sum.sales_tax) + "</span><span><strong>Purchase tax:</strong> " + txFmt(sum.purchase_tax) + "</span><span><strong>Net:</strong> " + txFmt(sum.net_tax) + "</span></div>" +
            (row.status === "draft" ? '<div class="form-actions"><button type="button" class="btn primary" data-tx-act="publish-return" data-id="' + row.id + '">Publish</button></div>' : "") +
            "</div>";
          txDialog("Tax return", html, true);
          document.querySelector("[data-tx-act=publish-return]")?.addEventListener("click", async () => {
            if (!confirm("Publish this tax return as an immutable snapshot?")) return;
            await txWrite("publish_tax_return", { client: txClient(), id: row.id });
            txCloseDialog(); txNotice("Published.", true); renderTaxReturns(txClient());
          });
        }
      } catch (e) { txNotice(e.message || String(e), false); }
    });
  }

  async function jbHandleTaxTab(client) {
    const cur = (typeof tab !== "undefined" ? tab : "");
    if (cur === "tax_rates") { await renderTaxRates(client); return true; }
    if (cur === "tax_settings") { await renderTaxSettings(client); return true; }
    if (cur === "sales_tax") { await renderSalesTaxSummary(client); return true; }
    if (cur === "sales_tax_audit") { await renderSalesTaxAudit(client); return true; }
    if (cur === "tax_returns") { await renderTaxReturns(client); return true; }
    if (cur === "profits_tax") { await renderProfitsTax(client); return true; }
    return false;
  }
  window.jbHandleTaxTab = jbHandleTaxTab;

  function installTaxWrapper() {
    if (typeof booksHandleTab !== "function") return false;
    if (booksHandleTab.__jbTaxWrapper) return true;
    const prev = booksHandleTab;
    const wrapped = async function booksHandleTabTax(client) {
      try {
        const pageTitleEl = document.getElementById("pageTitle");
        if (pageTitleEl && TAX_TABS.has(tab)) { pageTitleEl.hidden = true; pageTitleEl.textContent = ""; }
        const filters = document.querySelector(".page-filters");
        if (filters && TAX_TABS.has(tab)) filters.style.display = "none";
        const handled = await jbHandleTaxTab(client);
        if (handled) return true;
      } catch (e) {
        console.error(e);
        txNotice(e.message || String(e), false);
        return true;
      }
      return prev(client);
    };
    wrapped.__jbTaxWrapper = true;
    if (prev.__jbContactsWrapper) wrapped.__jbContactsWrapper = true;
    booksHandleTab = wrapped;
    return true;
  }
  const _waitTx = setInterval(() => { if (installTaxWrapper()) clearInterval(_waitTx); }, 30);
  setTimeout(() => clearInterval(_waitTx), 15000);
})();
