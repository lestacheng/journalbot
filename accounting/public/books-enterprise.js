/* Enterprise accounting UI screens (unified with JournalBot Sales / Invoices iOS design system):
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

  const SEARCH_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  const CHEVRON_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

  function entShell(title, sub, actionsHtml, bodyHtml) {
    if (typeof window.jbAcctEnsureStyles === "function") window.jbAcctEnsureStyles();
    if (window.jbPdShell) {
      const rendered = window.jbPdShell.render({
        parent: "Accounting",
        parentJump: "bank_accounts",
        title,
        bodyHtml,
      }).replace('<div class="pd-actionbar-left"></div>', '<div class="pd-actionbar-left">' + (actionsHtml || "") + "</div>");
      return `<div class="ios-sales ios-accounting">${rendered}</div>`;
    }
    return `<div class="ios-sales ios-accounting">
      <nav class="ios-crumb" aria-label="Breadcrumb"><button type="button" data-jump="bank_accounts">Accounting</button><span class="sep">›</span><span>${h(title)}</span></nav>
      <div class="ios-title-row">
        <div><h1>${h(title)}</h1>${sub ? `<p class="acct-sub">${sub}</p>` : ""}</div>
        ${actionsHtml ? `<div class="ios-actions"><div class="ios-actions ios-inv-title-actions">${actionsHtml}</div></div>` : ""}
      </div>
      ${bodyHtml}
    </div>`;
  }

  function entEmpty(title, detail) {
    return `<div class="ios-card"><div class="ios-empty"><strong>${h(title)}</strong><p>${h(detail)}</p></div></div>`;
  }

  function nextDay(isoDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoDate || ""))) return "";
    const d = new Date(isoDate + "T00:00:00Z");
    if (Number.isNaN(d.getTime())) return "";
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  }

  function fyStartFor(yearEnd) {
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
      main.innerHTML = entShell("Year-end close", "", "", entEmpty("Select a client first", "Choose a client to preview and run year-end close."));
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

    const body = `
      <div class="ios-card" style="max-width:860px">
        <div class="ios-card-h"><h3>Closing Entry Settings</h3></div>
        <div class="ios-card-b">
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
            <label style="grid-column:1/-1;display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px">
              <input type="checkbox" name="lock_period" checked style="width:auto;min-height:0">
              <span>Lock period through year-end date after posting (prevents backdated edits)</span>
            </label>
            ${org?.lock_date ? `<p class="muted" style="grid-column:1/-1;margin:0;font-size:13px">Current lock date: <strong>${h(org.lock_date)}</strong></p>` : ""}
            <div class="form-actions" style="grid-column:1/-1">
              <button type="button" class="btn" id="yePreviewBtn">Preview closing entry</button>
              <button type="submit" class="btn primary" id="yePostBtn">Run year-end close</button>
            </div>
          </form>
        </div>
      </div>
      <div id="yePreviewArea" style="margin-top:16px"></div>
    `;

    main.innerHTML = entShell(
      "Year-end close",
      "Roll income and expense balances into Retained Earnings and optionally lock the financial year.",
      `<button type="button" class="btn" data-jump="bs">Balance Sheet</button><button type="button" class="btn" data-jump="pl">Profit &amp; Loss</button>`,
      body
    );

    const form = document.getElementById("yeCloseForm");
    const previewArea = document.getElementById("yePreviewArea");

    async function loadPreview() {
      const fd = new FormData(form);
      const yearEnd = String(fd.get("year_end") || "").trim();
      const retained = String(fd.get("retained_earnings_account") || "3100");
      if (!yearEnd) { showNotice("Choose a year-end date.", false); return; }
      const fromDate = fyStartFor(yearEnd);
      previewArea.innerHTML = `<p class="muted">Calculating income and expense balances through ${h(yearEnd)}…</p>`;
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
          <div class="ios-tiles cols-3">
            <div class="ios-tile"><div class="lbl">Total Income</div><strong>${money(baseCur, inc)}</strong></div>
            <div class="ios-tile"><div class="lbl">Total Expense</div><strong>${money(baseCur, exp)}</strong></div>
            <div class="ios-tile ${net >= 0 ? "ok" : "overdue"}"><div class="lbl">Net ${net >= 0 ? "Profit" : "Loss"} → ${h(retained)}</div><strong>${money(baseCur, net)}</strong></div>
          </div>
          ${rows.length
            ? `<div class="ios-table-wrap ios-inv-table acct-table"><table>
                <thead><tr><th>Account</th><th>Name</th><th class="num">Debit</th><th class="num">Credit</th></tr></thead>
                <tbody>
                  ${rows.map((r) => `<tr><td><strong>${h(r.code)}</strong></td><td>${h(r.name)}</td><td class="num">${r.debit ? fmt(r.debit) : "—"}</td><td class="num">${r.credit ? fmt(r.credit) : "—"}</td></tr>`).join("")}
                </tbody>
              </table></div>`
            : entEmpty("No open balances found", `No open income or expense balances found between ${fromDate} and ${yearEnd}.`)}
        `;
      } catch (e) {
        previewArea.innerHTML = `<div class="ios-card"><div class="ios-card-b"><p class="bad">${h(e.message || String(e))}</p></div></div>`;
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
          <div class="ios-card"><div class="ios-card-h"><h3>Year-End Close Completed</h3></div><div class="ios-card-b">
            <p><strong>Year-end date:</strong> ${h(year_end)}</p>
            <p><strong>Retained earnings account:</strong> ${h(retained_earnings_account)}</p>
            <p><strong>Net profit / (loss) rolled:</strong> ${money(baseCur, res.net_profit ?? 0)}</p>
            <p><strong>Journal entry:</strong> #${h(res.journal_entry ?? res.entry_no ?? "—")}</p>
            ${res.locked ? `<p><strong>Period lock date:</strong> ${h(year_end)}</p>` : ""}
          </div></div>`;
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
      main.innerHTML = entShell("Opening balances", "", "", entEmpty("Select a client first", "Choose a client to enter opening trial balances."));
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
        <td><select name="account" required style="width:100%;min-height:36px;padding:6px 10px;border:1px solid var(--line);border-radius:10px;background:var(--card)">${accountOptions(code)}</select></td>
        <td><input name="debit" type="number" step="0.01" min="0" placeholder="0.00" value="${h(debit)}" style="width:100%;min-height:36px;padding:6px 10px;border:1px solid var(--line);border-radius:10px;text-align:right;box-sizing:border-box"></td>
        <td><input name="credit" type="number" step="0.01" min="0" placeholder="0.00" value="${h(credit)}" style="width:100%;min-height:36px;padding:6px 10px;border:1px solid var(--line);border-radius:10px;text-align:right;box-sizing:border-box"></td>
        <td class="acct-acts"><button type="button" class="btn small danger" data-ob-rm="1" title="Remove">✕</button></td>
      </tr>`;

    const body = `
      <form id="obForm" autocomplete="off">
        <div class="ios-card">
          <div class="ios-card-h"><h3>Conversion Details</h3></div>
          <div class="ios-card-b">
            <div class="form-grid">
              <label class="field"><span>Conversion date</span><input name="date" type="date" lang="en-CA" required value="${h(defaultDate)}"></label>
              <label class="field"><span>Reference</span><input name="reference" value="OPENING-BAL" placeholder="OPENING-BAL"></label>
              <label class="field" style="grid-column:1/-1"><span>Memo</span><input name="memo" value="Opening / conversion balances" placeholder="Opening balances"></label>
            </div>
          </div>
        </div>

        <div class="acct-spacer"></div>

        <div class="ios-table-wrap ios-inv-table acct-table">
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
        </div>

        <div class="ios-actions" style="justify-content:space-between;margin-top:14px">
          <div id="obDiff" class="muted" style="font-size:13px">Enter debit and credit balances to continue.</div>
          <button type="submit" class="btn primary" id="obSubmitBtn" disabled>Post opening balances</button>
        </div>
      </form>
      <div id="obResult" style="margin-top:14px"></div>
    `;

    main.innerHTML = entShell(
      "Opening balances",
      "Enter a balanced opening Trial Balance as of your conversion date. Debits must equal Credits.",
      `<button type="button" class="btn" data-jump="tb">Trial Balance</button><button type="button" class="btn" data-jump="coa">Chart of accounts</button>`,
      body
    );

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
        diffEl.className = "muted";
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
          <div class="ios-card"><div class="ios-card-h"><h3>Opening Balances Posted</h3></div><div class="ios-card-b">
            <p><strong>Date:</strong> ${h(date)} · <strong>Journal Entry:</strong> #${h(res.entry_no ?? res.journal_entry ?? "—")}</p>
            <p><button type="button" class="btn small" data-jump="tb">View Trial Balance</button></p>
          </div></div>`;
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
      main.innerHTML = entShell("Currencies & FX", "", "", entEmpty("Select a client first", "Choose a client to manage exchange rates and FX revaluation."));
      return;
    }
    const baseCur = baseCurrencyOf(client);
    const list = await api("list_currencies", { client }).catch(() => []);
    const asOfDefault = document.getElementById("to")?.value || todayHK();
    const autoRevDefault = nextDay(asOfDefault);

    const body = `
      <div class="ios-table-wrap ios-inv-table acct-table">
        <table>
          <thead><tr><th>Currency</th><th class="num">Latest Rate (1 Foreign = X ${h(baseCur)})</th><th>Type</th></tr></thead>
          <tbody>
            ${(list || []).map((c) => `<tr>
              <td><strong>${h(c.code)}</strong></td>
              <td class="num">${Number(c.rate || 1).toFixed(6)}</td>
              <td>${c.code === baseCur ? '<span class="ios-badge">Base</span>' : '<span class="ios-badge draft">Foreign</span>'}</td>
            </tr>`).join("") || `<tr><td colspan="3" class="muted">No currencies configured.</td></tr>`}
          </tbody>
        </table>
      </div>

      <div class="acct-spacer"></div>

      <div class="ios-card">
        <div class="ios-card-h"><h3>Set Dated Exchange Rate</h3></div>
        <div class="ios-card-b">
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
          <p id="fxLookupStatus" class="muted" style="margin:8px 0 0;font-size:13px"></p>
        </div>
      </div>

      <div class="acct-spacer"></div>

      <div class="ios-card">
        <div class="ios-card-h"><h3>Month-End FX Revaluation</h3></div>
        <div class="ios-card-b">
          <p class="acct-sub" style="margin:0 0 12px">Revalue open foreign-currency Invoices and Bills using closing rates as of the selected date. Unrealized gains post to <code>4910</code> and losses to <code>5910</code>.</p>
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
      </div>

      <datalist id="jbCurrencyList">
        <option value="HKD"></option><option value="USD"></option><option value="EUR"></option>
        <option value="GBP"></option><option value="AUD"></option><option value="SGD"></option>
        <option value="CNY"></option><option value="JPY"></option><option value="CAD"></option>
        <option value="CHF"></option>
      </datalist>
    `;

    main.innerHTML = entShell(
      "Currencies & FX",
      `Base currency: <strong>${h(baseCur)}</strong>. Manage dated exchange rates and run month-end unrealized FX revaluation on open foreign AR/AP.`,
      "",
      body
    );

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
        <div class="ios-tiles cols-3">
          <div class="ios-tile"><div class="lbl">Open Foreign Documents</div><strong>${items.length}</strong></div>
          <div class="ios-tile ${total >= 0 ? "ok" : "overdue"}"><div class="lbl">Net Unrealized ${total >= 0 ? "Gain" : "Loss"}</div><strong>${money(baseCur, total)}</strong></div>
          ${res.journal_entry ? `<div class="ios-tile"><div class="lbl">Posted Journal</div><strong>#${h(res.journal_entry.entry_no || res.journal_entry)}</strong></div>` : ""}
        </div>
        ${items.length
          ? `<div class="ios-table-wrap ios-inv-table acct-table"><table>
              <thead><tr>
                <th>Document</th><th>Type</th><th>Contact</th><th>Currency</th>
                <th class="num">Orig Rate</th><th class="num">Closing Rate</th>
                <th class="num">Foreign Open</th><th class="num">Carrying (${h(baseCur)})</th>
                <th class="num">Revalued (${h(baseCur)})</th><th class="num">Unrealized G/L</th>
              </tr></thead>
              <tbody>
                ${items.map((it) => `<tr>
                  <td><strong>${h(it.number)}</strong></td>
                  <td><span class="ios-badge">${h(it.kind)}</span></td>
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
          : entEmpty("No open foreign documents", `No open foreign-currency invoices or bills found as of ${res.as_of}.`)}
      `;
    }

    document.getElementById("fxRevalPreviewBtn").onclick = async () => {
      const fd = new FormData(revalForm);
      const as_of = String(fd.get("as_of") || "").trim();
      revalArea.innerHTML = `<p class="muted">Previewing FX revaluation as of ${h(as_of)}…</p>`;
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
      <div class="ios-inv-filters">
        ${allowAllClients ? `
          <label class="ios-inv-select">
            <select id="jbAuditClientFilter" aria-label="Client">
              <option value="">All clients</option>
              ${(typeof clientList !== "undefined" ? clientList : []).map((c) => `<option value="${h(c.id)}" ${String(c.id) === String(scopeClient) ? "selected" : ""}>${h(c.name)}</option>`).join("")}
            </select>
            ${CHEVRON_ICON}
          </label>` : ""}
        <label class="ios-inv-select">
          <select id="jbAuditSourceFilter" aria-label="Source">
            <option value="">All sources</option>
            <option value="web">Web UI</option>
            <option value="mcp">AI / MCP</option>
          </select>
          ${CHEVRON_ICON}
        </label>
        <label class="ios-inv-search">
          ${SEARCH_ICON}
          <input id="jbAuditSearch" type="search" placeholder="Search actor, action, or summary…" autocomplete="off">
        </label>
        <button type="button" class="btn" id="jbAuditRefresh">Refresh</button>
      </div>
      <div id="jbAuditTableWrap"><p class="muted">Loading audit log…</p></div>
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
        wrap.innerHTML = entEmpty("No audit log entries match", "Try clearing your search or switching client/source filters.");
        return;
      }
      wrap.innerHTML = `
        <div class="ios-table-wrap ios-inv-table acct-table">
          <table>
            <thead><tr><th>Timestamp</th><th>Actor</th><th>Source</th><th>Action</th><th>Summary</th></tr></thead>
            <tbody>
              ${filtered.map((r) => `<tr>
                <td style="white-space:nowrap">${h(String(r.created_at || "").replace("T", " ").slice(0, 19))}</td>
                <td><strong>${h(r.actor_name || "system")}</strong>${r.actor_role ? ` <span class="ios-badge">${h(r.actor_role)}</span>` : ""}</td>
                <td><span class="ios-badge draft">${h(r.source || "web")}</span></td>
                <td><code>${h(r.action || "")}</code></td>
                <td style="max-width:340px;word-break:break-word">${h(r.summary || "")}</td>
              </tr>`).join("")}
            </tbody>
          </table>
        </div>`;
    };

    const load = async () => {
      const wrap = container.querySelector("#jbAuditTableWrap");
      if (wrap) wrap.innerHTML = `<p class="muted">Loading audit log…</p>`;
      try {
        const qs = new URLSearchParams({ limit: "200" });
        if (scopeClient) qs.set("client", String(scopeClient));
        const res = await fetch("/books/audit-log?" + qs.toString());
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || res.statusText);
        allRows = Array.isArray(data) ? data : (data.entries || data.rows || []);
        renderRows();
      } catch (e) {
        if (wrap) wrap.innerHTML = `<div class="ios-card"><div class="ios-card-b"><p class="bad">${h(e.message || String(e))}</p></div></div>`;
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
    main.innerHTML = entShell(
      "Audit log",
      "Immutable record of posting, voiding, locking, and administrative changes.",
      "",
      `<div id="jbAuditPageBody"></div>`
    );
    await mountAuditLogViewer(document.getElementById("jbAuditPageBody"), client, true);
  }

  window.jbMountAuditLogViewer = mountAuditLogViewer;
  window.renderYearEndClosePage = renderYearEndClosePage;
  window.renderConversionBalancesPage = renderConversionBalancesPage;
  window.renderCurrenciesPage = renderCurrenciesPage;
  window.renderAuditLogPage = renderAuditLogPage;
})();
