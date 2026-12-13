/* Enterprise accounting UI screens:
 *  - Year-End Close (close_financial_year)
 *  - Opening / Conversion Balances (post_opening_balances)
 *  - Currencies, Dated FX Rates & Month-End FX Revaluation (set_fx_rate / get_fx_rate / revalue_foreign_currency)
 *  - Audit Log (/books/audit-log) + Admin Modal Security (Per-Client Access) & Log tabs
 */
(() => {
  const h = (s) => (typeof jbEsc === "function" ? jbEsc(s) : esc(s));
  const money = (cur, val) => {
    const n = Number(val || 0);
    return `${h(cur || "")} ${fmt(n)}`.trim();
  };
  const baseCurrencyOf = (client) =>
    (typeof clientList !== "undefined" && (clientList || []).find((c) => String(c.id) === String(client))?.currency) || "HKD";

  function nextDay(isoDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoDate || ""))) return "";
    const d = new Date(isoDate + "T00:00:00Z");
    if (Number.isNaN(d.getTime())) return "";
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  }

  function fyStartFor(yearEnd, fyEndMonth = 12, fyEndDay = 31) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(yearEnd || ""))) return "";
    const d = new Date(yearEnd + "T00:00:00Z");
    if (Number.isNaN(d.getTime())) return "";
    d.setUTCFullYear(d.getUTCFullYear() - 1);
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  }

  /* ------------------------------------------------------------------
   * 1. YEAR-END CLOSE
   * ------------------------------------------------------------------ */
  async function renderYearEndClosePage(client) {
    const main = document.getElementById("main");
    if (!client) {
      main.innerHTML = `<div class="page-head"><div><h1>Year-end close</h1></div></div><p class="empty">Select a client first.</p>`;
      return;
    }
    const [org, accounts] = await Promise.all([
      api("get_org_settings", { client }).catch(() => ({})),
      api("list_accounts", { client }).catch(() => []),
    ]);
    const baseCur = baseCurrencyOf(client);
    const equityAccounts = (accounts || []).filter((a) => a.type === "equity");
    const defaultRetained = equityAccounts.find((a) => a.code === "3100")?.code || equityAccounts[0]?.code || "3100";
    const defaultYearEnd = document.getElementById("to")?.value || todayHK();

    main.innerHTML = `
      <div class="page-head">
        <div>
          <h1>Year-end close</h1>
          <p class="page-sub">Roll income and expense balances into Retained Earnings and optionally lock the financial year.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn" data-jump="bs">Balance Sheet</button>
          <button type="button" class="btn" data-jump="pl">Profit &amp; Loss</button>
        </div>
      </div>

      <div class="form-card" style="max-width:780px">
        <form id="yeCloseForm" class="form-grid" autocomplete="off">
          <label class="field">
            <span>Financial year-end date</span>
            <input name="year_end" type="date" lang="en-CA" required value="${h(defaultYearEnd)}">
          </label>
          <label class="field">
            <span>Retained earnings account</span>
            <select name="retained_earnings_account" required>
              ${equityAccounts.length
                ? equityAccounts.map((a) => `<option value="${h(a.code)}" ${a.code === defaultRetained ? "selected" : ""}>${h(a.code)} — ${h(a.name)}</option>`).join("")
                : `<option value="3100" selected>3100 — Retained earnings</option>`}
            </select>
          </label>
          <label class="field" style="grid-column:1/-1">
            <span>Closing journal memo</span>
            <input name="memo" value="Year-end closing entry" placeholder="Year-end closing entry">
          </label>
          <label style="grid-column:1/-1;display:flex;align-items:center;gap:8px;cursor:pointer">
            <input type="checkbox" name="lock_period" checked>
            <span>Lock period through year-end date after posting (prevents backdated edits)</span>
          </label>
          ${org?.lock_date ? `<p class="hint" style="grid-column:1/-1;margin:0">Current lock date: <strong>${h(org.lock_date)}</strong></p>` : ""}
          <div class="form-actions" style="grid-column:1/-1">
            <button type="button" class="btn" id="yePreviewBtn">Preview closing entry</button>
            <button type="submit" class="btn primary" id="yePostBtn">Run year-end close</button>
          </div>
        </form>
      </div>

      <div id="yePreviewArea" style="margin-top:16px"></div>
    `;

    const form = document.getElementById("yeCloseForm");
    const previewArea = document.getElementById("yePreviewArea");

    async function loadPreview() {
      const fd = new FormData(form);
      const yearEnd = String(fd.get("year_end") || "").trim();
      const retained = String(fd.get("retained_earnings_account") || "3100");
      if (!yearEnd) { showNotice("Choose a year-end date.", false); return; }
      const fromDate = fyStartFor(yearEnd, org?.fy_end_month, org?.fy_end_day);
      previewArea.innerHTML = `<p class="hint">Calculating income and expense balances through ${h(yearEnd)}…</p>`;
      try {
        const pl = await api("profit_and_loss", { client, from: fromDate, to: yearEnd });
        const inc = Number(pl?.totals?.income || 0);
        const exp = Number(pl?.totals?.expense || 0);
        const net = Number(pl?.totals?.net_profit ?? (inc - exp));
        const rows = [
          ...(pl?.income || []).filter((r) => Math.abs(Number(r.amount || 0)) > 0.004).map((r) => ({
            code: r.code, name: r.name,
            debit: Number(r.amount) > 0 ? Number(r.amount) : 0,
            credit: Number(r.amount) < 0 ? Math.abs(Number(r.amount)) : 0,
          })),
          ...(pl?.expense || []).filter((r) => Math.abs(Number(r.amount || 0)) > 0.004).map((r) => ({
            code: r.code, name: r.name,
            debit: Number(r.amount) < 0 ? Math.abs(Number(r.amount)) : 0,
            credit: Number(r.amount) > 0 ? Number(r.amount) : 0,
          })),
        ];
        if (Math.abs(net) > 0.004) {
          rows.push({
            code: retained,
            name: "Retained earnings (Net " + (net >= 0 ? "profit" : "loss") + ")",
            debit: net < 0 ? Math.abs(net) : 0,
            credit: net > 0 ? net : 0,
          });
        }
        previewArea.innerHTML = `
          <div class="form-card">
            <h3 style="margin-top:0">Closing Entry Preview (${h(fromDate)} to ${h(yearEnd)})</h3>
            <div class="kpis" style="margin-bottom:14px">
              <div class="kpi"><div class="label">Total Income</div><div class="val">${money(baseCur, inc)}</div></div>
              <div class="kpi"><div class="label">Total Expense</div><div class="val">${money(baseCur, exp)}</div></div>
              <div class="kpi"><div class="label">Net ${net >= 0 ? "Profit" : "Loss"} → ${h(retained)}</div><div class="val ${net >= 0 ? "ok" : "bad"}">${money(baseCur, net)}</div></div>
            </div>
            ${rows.length
              ? `<table><thead><tr><th>Account</th><th>Name</th><th class="num">Debit</th><th class="num">Credit</th></tr></thead><tbody>
                  ${rows.map((r) => `<tr><td>${h(r.code)}</td><td>${h(r.name)}</td><td class="num">${r.debit ? fmt(r.debit) : ""}</td><td class="num">${r.credit ? fmt(r.credit) : ""}</td></tr>`).join("")}
                </tbody></table>`
              : `<p class="empty">No open income or expense balances found in this period.</p>`}
          </div>`;
      } catch (e) {
        previewArea.innerHTML = `<p class="bad">${h(e.message || String(e))}</p>`;
      }
    }

    document.getElementById("yePreviewBtn").onclick = loadPreview;
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      const year_end = String(fd.get("year_end") || "").trim();
      const retained_earnings_account = String(fd.get("retained_earnings_account") || "3100").trim();
      const memo = String(fd.get("memo") || "").trim() || undefined;
      const lock_period = fd.has("lock_period");
      if (!confirm(`Close financial year ending ${year_end} into account ${retained_earnings_account}${lock_period ? " and lock the period" : ""}?`)) return;
      const btn = document.getElementById("yePostBtn");
      btn.disabled = true;
      try {
        const res = await apiWrite("close_financial_year", { client, year_end, retained_earnings_account, lock_period, memo });
        showNotice(`Year-end closed! Journal #${res.journal_entry || res.entry_no || "posted"}${res.locked ? ` · Period locked through ${year_end}` : ""}.`, true);
        previewArea.innerHTML = `
          <div class="form-card">
            <h3 style="margin-top:0">Year-End Close Completed</h3>
            <p><strong>Year-end date:</strong> ${h(year_end)}</p>
            <p><strong>Retained earnings account:</strong> ${h(retained_earnings_account)}</p>
            <p><strong>Net profit / (loss) rolled:</strong> ${money(baseCur, res.net_profit ?? 0)}</p>
            <p><strong>Journal entry:</strong> #${h(res.journal_entry ?? res.entry_no ?? "—")}</p>
            ${res.locked ? `<p><strong>Period lock date:</strong> ${h(year_end)}</p>` : ""}
          </div>`;
      } catch (e) {
        showNotice(e.message || String(e), false);
      } finally {
        btn.disabled = false;
      }
    };
  }

  /* ------------------------------------------------------------------
   * 2. OPENING / CONVERSION BALANCES
   * ------------------------------------------------------------------ */
  async function renderConversionBalancesPage(client) {
    const main = document.getElementById("main");
    if (!client) {
      main.innerHTML = `<div class="page-head"><div><h1>Opening balances</h1></div></div><p class="empty">Select a client first.</p>`;
      return;
    }
    const accounts = await api("list_accounts", { client }).catch(() => []);
    const baseCur = baseCurrencyOf(client);
    const defaultDate = document.getElementById("from")?.value || todayHK();

    const accountOptions = (selected = "") =>
      `<option value="">— Select account —</option>` +
      (accounts || []).map((a) => `<option value="${h(a.code)}" ${a.code === selected ? "selected" : ""}>${h(a.code)} — ${h(a.name)} (${h(a.type)})</option>`).join("");

    const makeRow = (code = "", debit = "", credit = "") => `
      <tr class="ob-row">
        <td><select name="account" required style="width:100%">${accountOptions(code)}</select></td>
        <td><input name="debit" type="number" step="0.01" min="0" placeholder="0.00" value="${h(debit)}" style="width:100%;text-align:right"></td>
        <td><input name="credit" type="number" step="0.01" min="0" placeholder="0.00" value="${h(credit)}" style="width:100%;text-align:right"></td>
        <td><button type="button" class="btn small danger" data-ob-rm="1" title="Remove">✕</button></td>
      </tr>`;

    main.innerHTML = `
      <div class="page-head">
        <div>
          <h1>Opening / conversion balances</h1>
          <p class="page-sub">Enter a balanced opening Trial Balance as of your conversion date. Debits must equal Credits.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn" data-jump="tb">Trial Balance</button>
          <button type="button" class="btn" data-jump="coa">Chart of accounts</button>
        </div>
      </div>

      <form id="obForm" class="form-card" autocomplete="off">
        <div class="form-grid" style="margin-bottom:14px">
          <label class="field"><span>Conversion date</span><input name="date" type="date" lang="en-CA" required value="${h(defaultDate)}"></label>
          <label class="field"><span>Reference</span><input name="reference" value="OPENING-BAL" placeholder="OPENING-BAL"></label>
          <label class="field" style="grid-column:1/-1"><span>Memo</span><input name="memo" value="Opening / conversion balances" placeholder="Opening balances"></label>
        </div>

        <table>
          <thead>
            <tr><th style="width:52%">Account</th><th class="num" style="width:20%">Debit (${h(baseCur)})</th><th class="num" style="width:20%">Credit (${h(baseCur)})</th><th style="width:8%"></th></tr>
          </thead>
          <tbody id="obRows">
            ${makeRow("1010", "", "")}
            ${makeRow("3000", "", "")}
          </tbody>
          <tfoot>
            <tr>
              <td><button type="button" class="btn small" id="obAddRow">+ Add account line</button></td>
              <td class="num"><strong id="obTotalDr">0.00</strong></td>
              <td class="num"><strong id="obTotalCr">0.00</strong></td>
              <td></td>
            </tr>
          </tfoot>
        </table>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;gap:12px;flex-wrap:wrap">
          <div id="obDiff" class="hint">Enter debit and credit balances to continue.</div>
          <button type="submit" class="btn primary" id="obSubmitBtn" disabled>Post opening balances</button>
        </div>
      </form>
      <div id="obResult" style="margin-top:14px"></div>
    `;

    const tbody = document.getElementById("obRows");
    const recalc = () => {
      let dr = 0, cr = 0;
      tbody.querySelectorAll(".ob-row").forEach((tr) => {
        dr += Number(tr.querySelector('[name="debit"]').value || 0);
        cr += Number(tr.querySelector('[name="credit"]').value || 0);
      });
      dr = Math.round(dr * 100) / 100;
      cr = Math.round(cr * 100) / 100;
      const diff = Math.round((dr - cr) * 100) / 100;
      document.getElementById("obTotalDr").textContent = fmt(dr);
      document.getElementById("obTotalCr").textContent = fmt(cr);
      const diffEl = document.getElementById("obDiff");
      const btn = document.getElementById("obSubmitBtn");
      if (dr === 0 && cr === 0) {
        diffEl.className = "hint";
        diffEl.textContent = "Enter debit and credit balances to continue.";
        btn.disabled = true;
      } else if (Math.abs(diff) < 0.005) {
        diffEl.className = "ok";
        diffEl.textContent = `Balanced (${baseCur} ${fmt(dr)}) — ready to post.`;
        btn.disabled = false;
      } else {
        diffEl.className = "bad";
        diffEl.textContent = `Out of balance by ${baseCur} ${fmt(Math.abs(diff))} (${diff > 0 ? "Debits exceed Credits" : "Credits exceed Debits"}).`;
        btn.disabled = true;
      }
    };

    document.getElementById("obAddRow").onclick = () => {
      tbody.insertAdjacentHTML("beforeend", makeRow());
      recalc();
    };
    tbody.addEventListener("input", (ev) => {
      const tr = ev.target.closest(".ob-row");
      if (tr) {
        if (ev.target.name === "debit" && Number(ev.target.value) > 0) tr.querySelector('[name="credit"]').value = "";
        if (ev.target.name === "credit" && Number(ev.target.value) > 0) tr.querySelector('[name="debit"]').value = "";
      }
      recalc();
    });
    tbody.addEventListener("click", (ev) => {
      const rm = ev.target.closest("[data-ob-rm]");
      if (!rm) return;
      if (tbody.querySelectorAll(".ob-row").length <= 2) return;
      rm.closest(".ob-row").remove();
      recalc();
    });

    document.getElementById("obForm").onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const date = String(fd.get("date") || "").trim();
      const reference = String(fd.get("reference") || "").trim() || undefined;
      const memo = String(fd.get("memo") || "").trim() || undefined;
      const balances = [];
      tbody.querySelectorAll(".ob-row").forEach((tr) => {
        const account = tr.querySelector('[name="account"]').value;
        const debit = Number(tr.querySelector('[name="debit"]').value || 0);
        const credit = Number(tr.querySelector('[name="credit"]').value || 0);
        if (account && (debit > 0 || credit > 0)) balances.push({ account, debit, credit });
      });
      if (balances.length < 2) { showNotice("Enter at least two account lines.", false); return; }
      if (!confirm(`Post opening balances on ${date} (${balances.length} lines)?`)) return;
      const btn = document.getElementById("obSubmitBtn");
      btn.disabled = true;
      try {
        const res = await apiWrite("post_opening_balances", { client, date, balances, memo, reference });
        showNotice(`Opening balances posted as journal #${res.entry_no || res.journal_entry || "posted"}.`, true);
        document.getElementById("obResult").innerHTML = `
          <div class="form-card">
            <h3 style="margin-top:0">Opening Balances Posted</h3>
            <p><strong>Date:</strong> ${h(date)} · <strong>Journal Entry:</strong> #${h(res.entry_no ?? res.journal_entry ?? "—")}</p>
            <p><button type="button" class="btn small" data-jump="tb">View Trial Balance</button></p>
          </div>`;
      } catch (e) {
        showNotice(e.message || String(e), false);
        btn.disabled = false;
      }
    };
  }

  /* ------------------------------------------------------------------
   * 3. CURRENCIES, DATED FX RATES & MONTH-END FX REVALUATION
   * ------------------------------------------------------------------ */
  async function renderCurrenciesPage(client) {
    const main = document.getElementById("main");
    if (!client) {
      main.innerHTML = `<div class="page-head"><div><h1>Currencies &amp; FX</h1></div></div><p class="empty">Select a client first.</p>`;
      return;
    }
    const baseCur = baseCurrencyOf(client);
    const list = await api("list_currencies", { client }).catch(() => []);
    const asOfDefault = document.getElementById("to")?.value || todayHK();
    const autoRevDefault = nextDay(asOfDefault);

    main.innerHTML = `
      <div class="page-head">
        <div>
          <h1>Currencies &amp; FX Revaluation</h1>
          <p class="page-sub">Base currency: <strong>${h(baseCur)}</strong>. Manage dated exchange rates and run month-end unrealized FX revaluation on open foreign AR/AP.</p>
        </div>
      </div>

      <div class="form-card" style="margin-bottom:16px">
        <h3 style="margin-top:0">Configured Currencies</h3>
        <table>
          <thead><tr><th>Currency</th><th class="num">Latest Rate (1 Foreign = X ${h(baseCur)})</th><th>Type</th></tr></thead>
          <tbody>
            ${(list || []).map((c) => `<tr>
              <td><strong>${h(c.code)}</strong></td>
              <td class="num">${Number(c.rate || 1).toFixed(6)}</td>
              <td>${c.code === baseCur ? '<span class="badge">Base</span>' : "Foreign"}</td>
            </tr>`).join("") || `<tr><td colspan="3">No currencies configured.</td></tr>`}
          </tbody>
        </table>

        <h4 style="margin:18px 0 8px">Set Dated Exchange Rate</h4>
        <form id="fxRateForm" class="form-grid" autocomplete="off">
          <label class="field">
            <span>Currency (3-letter ISO)</span>
            <input name="currency" maxlength="3" required placeholder="USD" style="text-transform:uppercase" list="jbCurrencyList">
          </label>
          <label class="field">
            <span>Effective date</span>
            <input name="date" type="date" lang="en-CA" required value="${h(asOfDefault)}">
          </label>
          <label class="field">
            <span>Rate (1 foreign = X ${h(baseCur)})</span>
            <input name="rate" type="number" step="0.000001" min="0.000001" required placeholder="7.800000">
          </label>
          <div class="form-actions" style="align-self:end">
            <button type="button" class="btn" id="fxLookupBtn">Look up rate</button>
            <button type="submit" class="btn primary">Save FX rate</button>
          </div>
        </form>
        <p id="fxLookupStatus" class="hint" style="margin:8px 0 0"></p>
      </div>

      <div class="form-card">
        <h3 style="margin-top:0">Month-End FX Revaluation</h3>
        <p class="page-sub" style="margin-top:-4px">Revalue open foreign-currency Invoices and Bills using closing rates as of the selected date. Unrealized gains post to <code>4910</code> and losses to <code>5910</code>.</p>
        <form id="fxRevalForm" class="form-grid" autocomplete="off">
          <label class="field">
            <span>Revaluation as-of date</span>
            <input name="as_of" type="date" lang="en-CA" required value="${h(asOfDefault)}">
          </label>
          <label class="field">
            <span>Auto-reverse date (optional)</span>
            <input name="auto_reverse_date" type="date" lang="en-CA" value="${h(autoRevDefault)}">
          </label>
          <label class="field" style="grid-column:1/-1">
            <span>Memo</span>
            <input name="memo" placeholder="Unrealized FX revaluation as of month-end">
          </label>
          <div class="form-actions" style="grid-column:1/-1">
            <button type="button" class="btn" id="fxRevalPreviewBtn">Preview revaluation</button>
            <button type="submit" class="btn primary" id="fxRevalPostBtn">Post FX revaluation</button>
          </div>
        </form>
        <div id="fxRevalPreview" style="margin-top:14px"></div>
      </div>

      <datalist id="jbCurrencyList">
        <option value="HKD"></option><option value="USD"></option><option value="EUR"></option>
        <option value="GBP"></option><option value="AUD"></option><option value="SGD"></option>
        <option value="CNY"></option><option value="JPY"></option><option value="CAD"></option>
        <option value="CHF"></option>
      </datalist>
    `;

    const rateForm = document.getElementById("fxRateForm");
    document.getElementById("fxLookupBtn").onclick = async () => {
      const fd = new FormData(rateForm);
      const currency = String(fd.get("currency") || "").trim().toUpperCase();
      const date = String(fd.get("date") || "").trim();
      const status = document.getElementById("fxLookupStatus");
      if (!currency) { status.textContent = "Enter a 3-letter currency code first."; return; }
      try {
        const res = await api("get_fx_rate", { client, currency, date });
        rateForm.querySelector('[name="rate"]').value = res.rate;
        status.textContent = `Effective rate for ${res.currency} on ${res.date}: ${res.rate} (${res.source}).`;
      } catch (e) {
        status.textContent = e.message || String(e);
      }
    };

    rateForm.onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(rateForm);
      const currency = String(fd.get("currency") || "").trim().toUpperCase();
      const date = String(fd.get("date") || "").trim();
      const rate = Number(fd.get("rate") || 0);
      try {
        await apiWrite("set_fx_rate", { client, currency, date, rate });
        showNotice(`Saved ${currency} rate ${rate} effective ${date}.`, true);
        renderCurrenciesPage(client);
      } catch (e) {
        showNotice(e.message || String(e), false);
      }
    };

    const revalForm = document.getElementById("fxRevalForm");
    const revalArea = document.getElementById("fxRevalPreview");

    function renderRevalTable(res) {
      const items = res.items || [];
      const total = Number(res.total_unrealized_gain_loss || 0);
      revalArea.innerHTML = `
        <div class="kpis" style="margin-bottom:12px">
          <div class="kpi"><div class="label">Open Foreign Documents</div><div class="val">${items.length}</div></div>
          <div class="kpi"><div class="label">Net Unrealized ${total >= 0 ? "Gain" : "Loss"}</div><div class="val ${total >= 0 ? "ok" : "bad"}">${money(baseCur, total)}</div></div>
          ${res.journal_entry ? `<div class="kpi"><div class="label">Posted Journal</div><div class="val">#${h(res.journal_entry.entry_no || res.journal_entry)}</div></div>` : ""}
        </div>
        ${items.length
          ? `<div style="overflow-x:auto"><table>
              <thead><tr>
                <th>Document</th><th>Type</th><th>Contact</th><th>Currency</th>
                <th class="num">Orig Rate</th><th class="num">Closing Rate</th>
                <th class="num">Foreign Open</th><th class="num">Carrying (${h(baseCur)})</th>
                <th class="num">Revalued (${h(baseCur)})</th><th class="num">Unrealized G/L</th>
              </tr></thead>
              <tbody>
                ${items.map((it) => `<tr>
                  <td><strong>${h(it.number)}</strong></td>
                  <td>${h(it.kind)}</td>
                  <td>${h(it.contact)}</td>
                  <td>${h(it.currency)}</td>
                  <td class="num">${Number(it.original_rate).toFixed(4)}</td>
                  <td class="num">${Number(it.closing_rate).toFixed(4)}</td>
                  <td class="num">${fmt(it.foreign_open)}</td>
                  <td class="num">${fmt(it.carrying_base)}</td>
                  <td class="num">${fmt(it.revalued_base)}</td>
                  <td class="num ${Number(it.unrealized_gain_loss) >= 0 ? "ok" : "bad"}">${fmt(it.unrealized_gain_loss)}</td>
                </tr>`).join("")}
              </tbody>
            </table></div>`
          : `<p class="empty">No open foreign-currency invoices or bills found as of ${h(res.as_of)}.</p>`}
      `;
    }

    document.getElementById("fxRevalPreviewBtn").onclick = async () => {
      const fd = new FormData(revalForm);
      const as_of = String(fd.get("as_of") || "").trim();
      revalArea.innerHTML = `<p class="hint">Previewing FX revaluation as of ${h(as_of)}…</p>`;
      try {
        const res = await apiWrite("revalue_foreign_currency", { client, as_of, post: false });
        renderRevalTable(res);
      } catch (e) {
        revalArea.innerHTML = `<p class="bad">${h(e.message || String(e))}</p>`;
      }
    };

    revalForm.onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(revalForm);
      const as_of = String(fd.get("as_of") || "").trim();
      const auto_reverse_date = String(fd.get("auto_reverse_date") || "").trim() || undefined;
      const memo = String(fd.get("memo") || "").trim() || undefined;
      if (!confirm(`Post unrealized FX revaluation as of ${as_of}${auto_reverse_date ? ` (auto-reversing on ${auto_reverse_date})` : ""}?`)) return;
      const btn = document.getElementById("fxRevalPostBtn");
      btn.disabled = true;
      try {
        const res = await apiWrite("revalue_foreign_currency", { client, as_of, auto_reverse_date, memo, post: true });
        renderRevalTable(res);
        showNotice(res.journal_entry ? `FX revaluation posted as journal #${res.journal_entry.entry_no || res.journal_entry}.` : "No unrealized gain/loss to post.", true);
      } catch (e) {
        showNotice(e.message || String(e), false);
      } finally {
        btn.disabled = false;
      }
    };
  }

  /* ------------------------------------------------------------------
   * 4. AUDIT LOG (Shared renderer for Accounting tab & Admin Log tab)
   * ------------------------------------------------------------------ */
  async function mountAuditLogViewer(container, defaultClientId, allowAllClients = false) {
    let scopeClient = defaultClientId || "";
    let allRows = [];

    container.innerHTML = `
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;align-items:center">
        ${allowAllClients ? `
          <select id="jbAuditClientFilter" style="min-width:160px">
            <option value="">All clients</option>
            ${(typeof clientList !== "undefined" ? clientList : []).map((c) => `<option value="${h(c.id)}" ${String(c.id) === String(scopeClient) ? "selected" : ""}>${h(c.name)}</option>`).join("")}
          </select>` : ""}
        <input id="jbAuditSearch" type="search" placeholder="Search actor, action, or summary…" style="flex:1;min-width:180px">
        <select id="jbAuditSourceFilter">
          <option value="">All sources</option>
          <option value="web">Web UI</option>
          <option value="mcp">AI / MCP</option>
        </select>
        <button type="button" class="btn small" id="jbAuditRefresh">Refresh</button>
      </div>
      <div id="jbAuditTableWrap"><p class="hint">Loading audit log…</p></div>
    `;

    const renderRows = () => {
      const q = String(container.querySelector("#jbAuditSearch")?.value || "").trim().toLowerCase();
      const src = String(container.querySelector("#jbAuditSourceFilter")?.value || "");
      const filtered = allRows.filter((r) => {
        if (src && String(r.source || "") !== src) return false;
        if (!q) return true;
        return [r.actor_name, r.actor_role, r.action, r.summary, r.source, r.created_at]
          .some((v) => String(v || "").toLowerCase().includes(q));
      });
      const wrap = container.querySelector("#jbAuditTableWrap");
      if (!wrap) return;
      if (!filtered.length) {
        wrap.innerHTML = `<p class="empty">No audit log entries match the current filter.</p>`;
        return;
      }
      wrap.innerHTML = `
        <div style="overflow-x:auto">
          <table>
            <thead><tr><th>Timestamp</th><th>Actor</th><th>Source</th><th>Action</th><th>Summary</th></tr></thead>
            <tbody>
              ${filtered.map((r) => `<tr>
                <td style="white-space:nowrap">${h(String(r.created_at || "").replace("T", " ").slice(0, 19))}</td>
                <td>${h(r.actor_name || "system")}${r.actor_role ? ` <span class="badge">${h(r.actor_role)}</span>` : ""}</td>
                <td><span class="badge">${h(r.source || "web")}</span></td>
                <td><code>${h(r.action || "")}</code></td>
                <td style="max-width:340px;word-break:break-word">${h(r.summary || "")}</td>
              </tr>`).join("")}
            </tbody>
          </table>
        </div>`;
    };

    const load = async () => {
      const wrap = container.querySelector("#jbAuditTableWrap");
      if (wrap) wrap.innerHTML = `<p class="hint">Loading audit log…</p>`;
      try {
        const qs = new URLSearchParams({ limit: "200" });
        if (scopeClient) qs.set("client", String(scopeClient));
        const res = await fetch("/books/audit-log?" + qs.toString());
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || res.statusText);
        allRows = Array.isArray(data) ? data : (data.entries || data.rows || []);
        renderRows();
      } catch (e) {
        if (wrap) wrap.innerHTML = `<p class="bad">${h(e.message || String(e))}</p>`;
      }
    };

    container.querySelector("#jbAuditSearch")?.addEventListener("input", renderRows);
    container.querySelector("#jbAuditSourceFilter")?.addEventListener("change", renderRows);
    container.querySelector("#jbAuditClientFilter")?.addEventListener("change", (ev) => {
      scopeClient = ev.target.value;
      load();
    });
    container.querySelector("#jbAuditRefresh")?.addEventListener("click", load);
    await load();
  }

  async function renderAuditLogPage(client) {
    const main = document.getElementById("main");
    main.innerHTML = `
      <div class="page-head">
        <div>
          <h1>Audit log</h1>
          <p class="page-sub">Immutable record of posting, voiding, locking, and administrative changes.</p>
        </div>
      </div>
      <div id="jbAuditPageBody" class="form-card"></div>
    `;
    await mountAuditLogViewer(document.getElementById("jbAuditPageBody"), client, true);
  }

  /* ------------------------------------------------------------------
   * 5. ADMIN MODAL HOOKS: Security (Per-Client Staff Access) & Log Tab
   * ------------------------------------------------------------------ */
  async function mountAdminClientAccess(content) {
    let section = content.querySelector("#jbAdminClientAccess");
    if (!section) {
      section = document.createElement("div");
      section.id = "jbAdminClientAccess";
      section.style.marginTop = "20px";
      content.appendChild(section);
    }
    section.innerHTML = `
      <div class="admin-section-title">Staff Client Access</div>
      <p class="admin-settings-help" style="margin:4px 0 12px">Restrict non-admin staff members to specific clients. Leave all unchecked to allow access to all clients. Admins always have access to every client.</p>
      <div id="jbClientAccessBody"><p class="hint">Loading users…</p></div>
    `;
    const bodyEl = section.querySelector("#jbClientAccessBody");
    try {
      const res = await fetch("/auth/users-list");
      if (res.status === 403) {
        bodyEl.innerHTML = `<p class="hint">Only administrators can manage per-client staff access.</p>`;
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || res.statusText);
      const staff = (data.users || []).filter((u) => u.role !== "admin");
      const clients = typeof clientList !== "undefined" ? clientList : [];
      if (!staff.length) {
        bodyEl.innerHTML = `<p class="hint">No non-admin staff users found. Add staff users under the Users tab first.</p>`;
        return;
      }
      if (!clients.length) {
        bodyEl.innerHTML = `<p class="hint">No clients created yet.</p>`;
        return;
      }
      const assignments = await Promise.all(
        staff.map(async (u) => {
          const r = await fetch(`/auth/user-clients?userId=${encodeURIComponent(u.id)}`);
          const d = r.ok ? await r.json() : { clientIds: [] };
          return [u.id, new Set((d.clientIds || []).map(String))];
        })
      );
      const assignedMap = new Map(assignments);

      bodyEl.innerHTML = staff.map((u) => {
        const assigned = assignedMap.get(u.id) || new Set();
        return `
          <div class="admin-settings-group" style="padding:12px 14px;margin-bottom:10px" data-user-access="${h(u.id)}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <div><strong>${h(u.name || u.email)}</strong> <span class="hint">${h(u.email)} · ${h(u.role)}</span></div>
              <button type="button" class="btn small primary" data-save-user-clients="${h(u.id)}">Save access</button>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:10px 16px">
              ${clients.map((c) => `
                <label style="display:inline-flex;align-items:center;gap:6px;font-size:13px;cursor:pointer">
                  <input type="checkbox" value="${h(c.id)}" ${assigned.has(String(c.id)) ? "checked" : ""}>
                  <span>${h(c.name)}</span>
                </label>`).join("")}
            </div>
            <div class="hint" data-access-status="${h(u.id)}" style="margin-top:6px">${assigned.size ? `Restricted to ${assigned.size} client(s).` : "Unrestricted (access to all clients)."}</div>
          </div>`;
      }).join("");

      bodyEl.addEventListener("click", async (ev) => {
        const btn = ev.target.closest("[data-save-user-clients]");
        if (!btn) return;
        const uid = Number(btn.dataset.saveUserClients);
        const box = bodyEl.querySelector(`[data-user-access="${uid}"]`);
        const checked = [...box.querySelectorAll('input[type="checkbox"]:checked')].map((i) => Number(i.value));
        const status = box.querySelector(`[data-access-status="${uid}"]`);
        btn.disabled = true;
        try {
          const r = await fetch("/auth/user-clients", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ userId: uid, clientIds: checked }),
          });
          const d = await r.json();
          if (!r.ok) throw new Error(d.error || r.statusText);
          if (status) status.textContent = checked.length ? `Saved — restricted to ${checked.length} client(s).` : "Saved — unrestricted (all clients).";
          showNotice("Staff client access updated.", true);
        } catch (e) {
          if (status) status.textContent = e.message || String(e);
          showNotice(e.message || String(e), false);
        } finally {
          btn.disabled = false;
        }
      });
    } catch (e) {
      bodyEl.innerHTML = `<p class="bad">${h(e.message || String(e))}</p>`;
    }
  }

  /* ------------------------------------------------------------------
   * 6. ADMIN MODAL: Backup, Scheduled Automation & Email (SMTP) Panel
   * ------------------------------------------------------------------ */
  async function mountAdminOpsPanel(content) {
    let subTab = "backup";
    content.innerHTML = `<h3>Backup, Scheduled Jobs &amp; Email</h3><div id="jbAdminOpsMount"><p class="hint">Loading operations settings…</p></div>`;
    const mount = content.querySelector("#jbAdminOpsMount");

    const opsReq = async (path, body) => {
      const r = await fetch("/books/ops/" + path, body ? {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
      } : {});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || r.statusText);
      return d;
    };

    let state = null;
    const reload = async () => {
      state = await opsReq("config");
      renderOps();
    };

    const renderOps = () => {
      if (!state) return;
      const { config, backups, runs } = state;
      const b = config.backup || {};
      const a = config.automation || {};
      const s = config.smtp || {};
      const tabsHtml = `
        <div class="ios-invoice-tabs" style="margin:8px 0 16px">
          <button type="button" class="ios-invoice-tab ${subTab === "backup" ? "active" : ""}" data-ops-sub="backup">Backups &amp; Restore Drill</button>
          <button type="button" class="ios-invoice-tab ${subTab === "automation" ? "active" : ""}" data-ops-sub="automation">Scheduled Jobs</button>
          <button type="button" class="ios-invoice-tab ${subTab === "smtp" ? "active" : ""}" data-ops-sub="smtp">Email (SMTP)</button>
        </div>`;

      if (subTab === "backup") {
        mount.innerHTML = tabsHtml + `
          <form id="opsBackupForm">
            <div class="admin-settings-group">
              <label class="admin-settings-row">
                <span class="admin-settings-label">Enable automated backups<span class="admin-settings-help">Online PostgreSQL pg_dump + client files SHA-256 verification</span></span>
                <input type="checkbox" name="enabled" ${b.enabled ? "checked" : ""}>
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Frequency</span>
                <select name="frequency">
                  <option value="daily" ${b.frequency === "daily" ? "selected" : ""}>Daily</option>
                  <option value="weekly" ${b.frequency === "weekly" ? "selected" : ""}>Weekly</option>
                  <option value="manual" ${b.frequency === "manual" ? "selected" : ""}>Manual only</option>
                </select>
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Run time (HKT, 24h)</span>
                <input type="time" name="time_hm" value="${h(b.time_hm || "02:00")}">
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Retention (days)<span class="admin-settings-help">Older backups are pruned automatically</span></span>
                <input type="number" name="retention_days" min="1" max="365" value="${h(b.retention_days || 30)}">
              </label>
            </div>
            <div class="admin-settings-actions" style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="submit" class="btn primary">Save backup settings</button>
              <button type="button" class="btn" id="opsBackupNowBtn">Run backup now</button>
            </div>
          </form>
          ${b.last_run_at ? `<p class="hint" style="margin-top:8px">Last backup: <strong>${h(String(b.last_run_at).replace("T"," ").slice(0,19))}</strong> (${h(b.last_status || "")})${b.last_file ? ` · <code>${h(b.last_file)}</code>` : ""}${b.last_error ? ` · <span class="bad">${h(b.last_error)}</span>` : ""}</p>` : ""}
          <div class="admin-section-title" style="margin-top:16px">Stored Backups (${(backups || []).length})</div>
          <div id="opsDrillStatus" class="hint" style="margin-bottom:8px"></div>
          ${(backups || []).length ? `
            <div style="overflow-x:auto"><table>
              <thead><tr><th>Backup</th><th>Created</th><th class="num">Size</th><th class="num">Files</th><th></th></tr></thead>
              <tbody>
                ${backups.map((bk) => `<tr>
                  <td><code>${h(bk.name)}</code></td>
                  <td style="white-space:nowrap">${h(String(bk.created_at || "").replace("T"," ").slice(0,19))}</td>
                  <td class="num">${(Number(bk.total_size || 0) / 1024).toFixed(1)} KB</td>
                  <td class="num">${h(bk.files_count || 0)}</td>
                  <td><button type="button" class="btn small" data-restore-drill="${h(bk.name)}">Restore drill</button></td>
                </tr>`).join("")}
              </tbody>
            </table></div>` : `<p class="hint">No backups created yet. Click "Run backup now" to create your first verified snapshot.</p>`}
        `;
        mount.querySelector("#opsBackupForm").onsubmit = async (ev) => {
          ev.preventDefault();
          const fd = new FormData(ev.target);
          try {
            await opsReq("config", {
              section: "backup",
              values: {
                enabled: fd.has("enabled"),
                frequency: fd.get("frequency"),
                time_hm: fd.get("time_hm"),
                retention_days: Number(fd.get("retention_days") || 30),
              },
            });
            showNotice("Backup settings saved.", true);
            await reload();
          } catch (e) { showNotice(e.message, false); }
        };
        mount.querySelector("#opsBackupNowBtn").onclick = async (ev) => {
          ev.target.disabled = true;
          try {
            const res = await opsReq("backup-now", {});
            showNotice(res.summary || "Backup completed.", true);
            await reload();
          } catch (e) { showNotice(e.message, false); ev.target.disabled = false; }
        };
        mount.querySelectorAll("[data-restore-drill]").forEach((btn) => {
          btn.onclick = async () => {
            const name = btn.dataset.restoreDrill;
            const st = mount.querySelector("#opsDrillStatus");
            btn.disabled = true;
            if (st) st.textContent = `Running non-destructive restore drill on ${name}…`;
            try {
              const res = await opsReq("restore-drill", { name });
              if (st) st.innerHTML = `<span class="ok">${h(res.summary)}</span>`;
              showNotice("Restore drill passed!", true);
            } catch (e) {
              if (st) st.innerHTML = `<span class="bad">${h(e.message)}</span>`;
              showNotice(e.message, false);
            } finally { btn.disabled = false; }
          };
        });
      } else if (subTab === "automation") {
        mount.innerHTML = tabsHtml + `
          <form id="opsAutoForm">
            <div class="admin-settings-group">
              <label class="admin-settings-row">
                <span class="admin-settings-label">Enable scheduled automation<span class="admin-settings-help">Runs automatically every day at the configured time</span></span>
                <input type="checkbox" name="enabled" ${a.enabled ? "checked" : ""}>
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Generate due repeating invoices, bills &amp; journals</span>
                <input type="checkbox" name="repeating_enabled" ${a.repeating_enabled ? "checked" : ""}>
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Post due auto-reversing journals<span class="admin-settings-help">Automatically posts reversals (e.g. month-end FX revaluation reversals)</span></span>
                <input type="checkbox" name="auto_reverse_enabled" ${a.auto_reverse_enabled ? "checked" : ""}>
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Daily run time (HKT, 24h)</span>
                <input type="time" name="time_hm" value="${h(a.time_hm || "00:15")}">
              </label>
            </div>
            <div class="admin-settings-actions" style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="submit" class="btn primary">Save schedule</button>
              <button type="button" class="btn" id="opsRunAutoBtn">Run automation now</button>
            </div>
          </form>
          ${a.last_run_at ? `<p class="hint" style="margin-top:8px">Last run: <strong>${h(String(a.last_run_at).replace("T"," ").slice(0,19))}</strong> · ${h(a.last_summary || "")}</p>` : ""}
          <div class="admin-section-title" style="margin-top:16px">Recent Job Runs</div>
          ${(runs || []).length ? `
            <div style="overflow-x:auto"><table>
              <thead><tr><th>Time</th><th>Job</th><th>Status</th><th>Summary</th></tr></thead>
              <tbody>
                ${runs.slice(0, 25).map((r) => `<tr>
                  <td style="white-space:nowrap">${h(String(r.started_at || "").replace("T"," ").slice(0,19))}</td>
                  <td><code>${h(r.job_type)}</code></td>
                  <td><span class="badge">${h(r.status)}</span></td>
                  <td>${h(r.summary)}</td>
                </tr>`).join("")}
              </tbody>
            </table></div>` : `<p class="hint">No job runs recorded yet.</p>`}
        `;
        mount.querySelector("#opsAutoForm").onsubmit = async (ev) => {
          ev.preventDefault();
          const fd = new FormData(ev.target);
          try {
            await opsReq("config", {
              section: "automation",
              values: {
                enabled: fd.has("enabled"),
                repeating_enabled: fd.has("repeating_enabled"),
                auto_reverse_enabled: fd.has("auto_reverse_enabled"),
                time_hm: fd.get("time_hm"),
              },
            });
            showNotice("Automation schedule saved.", true);
            await reload();
          } catch (e) { showNotice(e.message, false); }
        };
        mount.querySelector("#opsRunAutoBtn").onclick = async (ev) => {
          ev.target.disabled = true;
          try {
            const res = await opsReq("run-automation", {});
            showNotice(res.summary || "Automation run completed.", true);
            await reload();
          } catch (e) { showNotice(e.message, false); ev.target.disabled = false; }
        };
      } else if (subTab === "smtp") {
        mount.innerHTML = tabsHtml + `
          <form id="opsSmtpForm">
            <div class="admin-settings-group">
              <label class="admin-settings-row">
                <span class="admin-settings-label">Enable outgoing email (SMTP)<span class="admin-settings-help">Required for emailing Invoice PDFs to clients</span></span>
                <input type="checkbox" name="enabled" ${s.enabled ? "checked" : ""}>
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">SMTP host</span>
                <input name="host" value="${h(s.host || "")}" placeholder="smtp.gmail.com">
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Port</span>
                <input name="port" type="number" min="1" max="65535" value="${h(s.port || 587)}">
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Use SSL/TLS (port 465)</span>
                <input type="checkbox" name="secure" ${s.secure ? "checked" : ""}>
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Username</span>
                <input name="user" value="${h(s.user || "")}" placeholder="billing@yourfirm.com">
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Password<span class="admin-settings-help">${s.has_password ? "Leave blank to keep saved password" : "Encrypted on server (AES-256-GCM)"}</span></span>
                <input name="password" type="password" autocomplete="new-password" placeholder="${s.has_password ? "••••••••" : "SMTP password / app password"}">
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">From name</span>
                <input name="from_name" value="${h(s.from_name || "JournalBot")}">
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">From email</span>
                <input name="from_email" type="email" value="${h(s.from_email || "")}" placeholder="billing@yourfirm.com">
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Reply-To (optional)</span>
                <input name="reply_to" type="email" value="${h(s.reply_to || "")}" placeholder="accounts@yourfirm.com">
              </label>
            </div>
            <div class="admin-settings-actions"><button type="submit" class="btn primary">Save SMTP settings</button></div>
          </form>
          <div class="admin-section-title" style="margin-top:16px">Test Email Delivery</div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <input id="opsTestEmailTo" type="email" placeholder="recipient@example.com" style="flex:1;min-width:200px">
            <button type="button" class="btn" id="opsSendTestBtn">Send test email</button>
          </div>
          <p id="opsSmtpTestStatus" class="hint" style="margin-top:6px"></p>
        `;
        mount.querySelector("#opsSmtpForm").onsubmit = async (ev) => {
          ev.preventDefault();
          const fd = new FormData(ev.target);
          try {
            await opsReq("config", {
              section: "smtp",
              values: {
                enabled: fd.has("enabled"),
                host: fd.get("host"),
                port: Number(fd.get("port") || 587),
                secure: fd.has("secure"),
                user: fd.get("user"),
                password: fd.get("password") || undefined,
                from_name: fd.get("from_name"),
                from_email: fd.get("from_email"),
                reply_to: fd.get("reply_to"),
              },
            });
            showNotice("SMTP settings saved.", true);
            await reload();
          } catch (e) { showNotice(e.message, false); }
        };
        mount.querySelector("#opsSendTestBtn").onclick = async (ev) => {
          const to = String(mount.querySelector("#opsTestEmailTo")?.value || "").trim();
          const st = mount.querySelector("#opsSmtpTestStatus");
          if (!to) { if (st) st.textContent = "Enter a recipient email address."; return; }
          ev.target.disabled = true;
          if (st) st.textContent = "Sending test email…";
          try {
            await opsReq("smtp-test", { to });
            if (st) st.innerHTML = `<span class="ok">Test email sent to ${h(to)}.</span>`;
            showNotice("Test email sent!", true);
          } catch (e) {
            if (st) st.innerHTML = `<span class="bad">${h(e.message)}</span>`;
            showNotice(e.message, false);
          } finally { ev.target.disabled = false; }
        };
      }

      mount.querySelectorAll("[data-ops-sub]").forEach((btn) => {
        btn.onclick = () => { subTab = btn.dataset.opsSub; renderOps(); };
      });
    };

    try {
      await reload();
    } catch (e) {
      mount.innerHTML = `<p class="bad">${h(e.message || String(e))}</p>`;
    }
  }

  // Hook into the Admin dialog whenever Ops, Security, or Log tab is rendered (tab click or modal reopen)
  const dialogBody = document.getElementById("booksDialogBody");
  if (dialogBody) {
    const syncAdminTab = () => {
      const content = dialogBody.querySelector(".admin-content");
      if (!content) return;
      if (dialogBody.querySelector('[data-admin-tab="Ops"][aria-selected="true"]') && !content.querySelector("#jbAdminOpsMount")) {
        mountAdminOpsPanel(content);
      } else if (dialogBody.querySelector('[data-admin-tab="Security"][aria-selected="true"]') && !content.querySelector("#jbAdminClientAccess")) {
        mountAdminClientAccess(content);
      } else if (dialogBody.querySelector('[data-admin-tab="Log"][aria-selected="true"]') && !content.querySelector("#jbAdminAuditMount")) {
        content.innerHTML = `<h3>Audit Log</h3><div id="jbAdminAuditMount"></div>`;
        const curClient = typeof clientId === "function" ? clientId() : "";
        mountAuditLogViewer(content.querySelector("#jbAdminAuditMount"), curClient, true);
      }
    };
    const obs = new MutationObserver(syncAdminTab);
    obs.observe(dialogBody, { childList: true });
    dialogBody.addEventListener("click", (ev) => {
      if (ev.target.closest("[data-admin-tab]")) setTimeout(syncAdminTab, 0);
    });
  }

  // Export page renderers globally for books-pages.js
  window.renderYearEndClosePage = renderYearEndClosePage;
  window.renderConversionBalancesPage = renderConversionBalancesPage;
  window.renderCurrenciesPage = renderCurrenciesPage;
  window.renderAuditLogPage = renderAuditLogPage;
})();
