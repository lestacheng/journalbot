/* Stage 2 (Track B): Bulk Bank-Statement Auto-Bookkeeping Modal
 * Preview & one-click post for unmatched bank statement lines:
 *   1. Bank Rules -> 2. HK Vendor Dictionary & Heuristics ->
 *   3. HK CPA SOP Fallback (In -> Revenue [待核實], Out -> General Expense [待核實]).
 */
(() => {
  const h = (s) => (typeof jbEsc === "function" ? jbEsc(s) : String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
  const isTc = () => typeof language === "undefined" || language !== "en";
  const L = (tc, en) => (isTc() ? tc : en);

  function fmtAmt(v) {
    return Number(v || 0).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function sourceBadge(p) {
    const base = "white-space:nowrap;display:inline-block;";
    if (p.source === "bank_rule") return `<span class="ios-badge" style="${base}background:#dcfce7;color:#15803d;">${h(L("銀行規則", "Rule"))}: ${h(p.source_label)}</span>`;
    if (p.source === "vendor_dict") return `<span class="ios-badge" style="${base}background:#dbeafe;color:#1d4ed8;">${h(L("供應商詞典", "Vendor"))}: ${h(p.source_label)}</span>`;
    if (p.source === "hk_heuristic") return `<span class="ios-badge" style="${base}background:#e0f2fe;color:#0369a1;">${h(p.source_label)}</span>`;
    return `<span class="ios-badge draft" style="${base}background:#fef3c7;color:#b45309;">${h(p.source_label)}</span>`;
  }

  async function openBulkBankAutoPost(client, bankAccount, onDone) {
    const dlg = document.getElementById("booksDialog");
    const ov = document.getElementById("booksOverlay");
    const titleEl = document.getElementById("booksDialogTitle");
    const bodyEl = document.getElementById("booksDialogBody");
    if (!dlg || !bodyEl) return;

    dlg.style.maxWidth = "1060px";
    dlg.style.width = "92vw";
    titleEl.textContent = L("一鍵批量智能入賬（銀行月結單預設規則）", "Bulk Auto-Post Unmatched Bank Lines");
    bodyEl.innerHTML = `<p class="muted" style="padding:18px 0;">${h(L("正在分析未對賬銀行流水…", "Analysing unmatched bank statement lines…"))}</p>`;
    if (ov) ov.hidden = false;
    dlg.hidden = false;

    let defaultIn = "4000";
    let defaultOut = "5300";
    let currentData = null;

    const loadPreview = async () => {
      bodyEl.innerHTML = `<p class="muted" style="padding:18px 0;">${h(L("正在套用銀行規則、香港供應商詞典及預設分錄規則…", "Applying bank rules, HK vendor dictionary & SOP fallback rules…"))}</p>`;
      try {
        const r = await fetch("/books/bank-statement/auto-post/preview", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            client,
            bank_account: bankAccount,
            default_in_account: defaultIn,
            default_out_account: defaultOut,
          }),
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || r.statusText);
        currentData = d;
        defaultIn = d.default_in_account || defaultIn;
        defaultOut = d.default_out_account || defaultOut;
        paint(d);
      } catch (e) {
        bodyEl.innerHTML = `<p class="bad">${h(e.message || String(e))}</p>`;
      }
    };

    const paint = (d) => {
      const cur = d.currency || "HKD";
      const accounts = d.accounts || [];
      const proposals = d.proposals || [];
      const s = d.summary || {};

      const accOpts = (selectedCode) => accounts.map((a) =>
        `<option value="${h(a.code)}"${String(a.code) === String(selectedCode) ? " selected" : ""}>${h(a.code)} · ${h(a.name)}</option>`
      ).join("");

      const incomeOpts = accounts.filter((a) => a.type === "income" || a.type === "liability" || a.type === "equity").map((a) =>
        `<option value="${h(a.code)}"${String(a.code) === String(defaultIn) ? " selected" : ""}>${h(a.code)} · ${h(a.name)}</option>`
      ).join("") || accOpts(defaultIn);

      const expenseOpts = accounts.filter((a) => a.type === "expense" || a.type === "asset").map((a) =>
        `<option value="${h(a.code)}"${String(a.code) === String(defaultOut) ? " selected" : ""}>${h(a.code)} · ${h(a.name)}</option>`
      ).join("") || accOpts(defaultOut);

      if (!proposals.length) {
        bodyEl.innerHTML = `
          <div style="padding:20px 0;text-align:center;">
            <strong style="font-size:15px;">${h(L("此銀行賬戶沒有未對賬流水", "No unmatched statement lines on this bank account"))}</strong>
            <p class="muted" style="margin:6px 0 16px;">${h(L("請先匯入銀行月結單 PDF 或新增流水，即可使用一鍵批量智能入賬。", "Import a bank statement PDF or add statement lines first, then run bulk auto-post."))}</p>
            <button type="button" class="btn" id="bapCloseBtn">${h(L("關閉", "Close"))}</button>
          </div>`;
        bodyEl.querySelector("#bapCloseBtn").onclick = () => { dlg.hidden = true; if (ov) ov.hidden = true; };
        return;
      }

      bodyEl.innerHTML = `
        <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;margin-bottom:12px;padding:12px;border-radius:12px;background:var(--bg-subtle,#f8fafc);border:1px solid var(--border,#e5e7eb);">
          <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;min-width:210px;">
            <span class="muted">${h(L("未明入賬預設科目（存入 → 收入）", "Fallback In Account (Unknown Deposit)"))}</span>
            <select id="bapDefaultIn">${incomeOpts}</select>
          </label>
          <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;min-width:210px;">
            <span class="muted">${h(L("未明支出預設科目（提取 → 開支）", "Fallback Out Account (Unknown Withdrawal)"))}</span>
            <select id="bapDefaultOut">${expenseOpts}</select>
          </label>
          <button type="button" class="btn small" id="bapReapplyBtn">${h(L("重新套用預設科目", "Re-apply Defaults"))}</button>
          <div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <span class="ios-badge" style="background:#dcfce7;color:#15803d;">${h(L(`規則/供應商匹配: ${s.by_rule_or_vendor}`, `Rules/Vendor: ${s.by_rule_or_vendor}`))}</span>
            <span class="ios-badge draft" style="background:#fef3c7;color:#b45309;">${h(L(`預設入賬 [待核實]: ${s.by_sop_fallback}`, `Fallback [待核實]: ${s.by_sop_fallback}`))}</span>
            ${s.related_party_count ? `<span class="ios-badge draft" style="background:#fee2e2;color:#b91c1c;">${h(L(`關聯方提示: ${s.related_party_count}`, `Related Party: ${s.related_party_count}`))}</span>` : ""}
          </div>
        </div>

        <p style="font-size:12.5px;color:var(--muted,#64748b);margin:0 0 10px;">
          ${h(L("香港會計師樓實務原則：清晰供應商自動對應科目；未明轉賬／現金存入預設入收入，未明提取預設入一般開支，並自動標記「[待核實]」及寫入備註以供下階段客戶查詢清單跟進。您亦可直接修改下列任何一行的科目。",
               "HK CPA practical default rule: clear vendors map to COA; unknown inflows default to Revenue and unknown outflows to General Expense, tagged [待核實] with a query note for Stage 3 follow-up. You can override any account below before posting."))}
        </p>

        <div style="max-height:46vh;overflow:auto;border:1px solid var(--border,#e5e7eb);border-radius:12px;">
          <table style="width:100%;border-collapse:collapse;font-size:13px;">
            <thead>
              <tr style="background:var(--bg-subtle,#f8fafc);border-bottom:1px solid var(--border,#e5e7eb);position:sticky;top:0;z-index:1;">
                <th style="padding:8px 10px;width:30px;"><input type="checkbox" id="bapCheckAll" checked></th>
                <th style="padding:8px 10px;text-align:left;white-space:nowrap;">${h(L("日期", "Date"))}</th>
                <th style="padding:8px 10px;text-align:left;">${h(L("銀行流水摘要", "Description"))}</th>
                <th style="padding:8px 10px;text-align:right;white-space:nowrap;">${h(L(`存入 (${cur})`, `In (${cur})`))}</th>
                <th style="padding:8px 10px;text-align:right;white-space:nowrap;">${h(L(`提取 (${cur})`, `Out (${cur})`))}</th>
                <th style="padding:8px 10px;text-align:left;white-space:nowrap;">${h(L("匹配來源", "Match Source"))}</th>
                <th style="padding:8px 10px;text-align:left;width:210px;">${h(L("過賬科目", "Target Account"))}</th>
              </tr>
            </thead>
            <tbody>
              ${proposals.map((p, idx) => `
                <tr data-bap-row="${idx}" style="border-bottom:1px solid var(--border,#eef2f6);">
                  <td style="padding:7px 10px;"><input type="checkbox" class="bap-chk" data-idx="${idx}" checked></td>
                  <td style="padding:7px 10px;white-space:nowrap;">${h(p.date)}</td>
                  <td style="padding:7px 10px;">
                    <div>${h(p.description || "—")}</div>
                    ${p.tag ? `<div style="font-size:11px;color:#b45309;margin-top:2px;">${h(p.tag)}</div>` : ""}
                  </td>
                  <td style="padding:7px 10px;text-align:right;white-space:nowrap;">${p.direction === "in" ? h(fmtAmt(p.amount)) : "—"}</td>
                  <td style="padding:7px 10px;text-align:right;white-space:nowrap;">${p.direction === "out" ? h(fmtAmt(p.amount)) : "—"}</td>
                  <td style="padding:7px 10px;">${sourceBadge(p)}</td>
                  <td style="padding:7px 10px;">
                    <select class="bap-acc" data-idx="${idx}" style="width:100%;font-size:12.5px;">${accOpts(p.account)}</select>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>

        <div id="bapErr" class="bad" style="margin-top:8px;"></div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:14px;padding-top:12px;border-top:1px solid var(--border,#e5e7eb);flex-wrap:wrap;">
          <span class="muted" style="font-size:12.5px;" id="bapSelSummary">${h(L(`已選取 ${proposals.length} / ${proposals.length} 筆流水`, `${proposals.length} / ${proposals.length} selected`))}</span>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn" id="bapCancelBtn">${h(L("取消", "Cancel"))}</button>
            <button type="button" class="btn primary" id="bapPostBtn">${h(L(`批量入賬並對賬 (${proposals.length})`, `Post & Reconcile (${proposals.length})`))}</button>
          </div>
        </div>
      `;

      const updateCount = () => {
        const chks = [...bodyEl.querySelectorAll(".bap-chk")];
        const n = chks.filter((c) => c.checked).length;
        const postBtn = bodyEl.querySelector("#bapPostBtn");
        const sumEl = bodyEl.querySelector("#bapSelSummary");
        if (sumEl) sumEl.textContent = L(`已選取 ${n} / ${proposals.length} 筆流水`, `${n} / ${proposals.length} selected`);
        if (postBtn) {
          postBtn.textContent = L(`批量入賬並對賬 (${n})`, `Post & Reconcile (${n})`);
          postBtn.disabled = n === 0;
        }
      };

      bodyEl.querySelector("#bapCheckAll").onchange = (ev) => {
        bodyEl.querySelectorAll(".bap-chk").forEach((c) => { c.checked = ev.target.checked; });
        updateCount();
      };
      bodyEl.querySelectorAll(".bap-chk").forEach((c) => { c.onchange = updateCount; });

      bodyEl.querySelector("#bapReapplyBtn").onclick = () => {
        defaultIn = bodyEl.querySelector("#bapDefaultIn").value;
        defaultOut = bodyEl.querySelector("#bapDefaultOut").value;
        loadPreview();
      };
      bodyEl.querySelector("#bapCancelBtn").onclick = () => { dlg.hidden = true; if (ov) ov.hidden = true; };

      bodyEl.querySelector("#bapPostBtn").onclick = async () => {
        const postBtn = bodyEl.querySelector("#bapPostBtn");
        const errEl = bodyEl.querySelector("#bapErr");
        errEl.textContent = "";
        const selected = [];
        bodyEl.querySelectorAll(".bap-chk").forEach((c) => {
          if (!c.checked) return;
          const idx = Number(c.dataset.idx);
          const p = proposals[idx];
          const accSel = bodyEl.querySelector(`.bap-acc[data-idx="${idx}"]`);
          const chosenAccount = accSel ? accSel.value : p.account;
          selected.push({
            statement_line: p.statement_line,
            account: chosenAccount,
            amount: p.amount,
            memo: p.memo,
            description: p.description,
            source: p.source,
            needs_verify: p.needs_verify,
            discuss_note: p.discuss_note,
          });
        });
        if (!selected.length) return;
        postBtn.disabled = true;
        postBtn.textContent = L("正在批量過賬…", "Posting…");
        try {
          const r = await fetch("/books/bank-statement/auto-post/execute", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ client, bank_account: bankAccount, items: selected }),
          });
          const res = await r.json();
          if (!r.ok) throw new Error(res.error || r.statusText);
          dlg.hidden = true;
          if (ov) ov.hidden = true;
          if (typeof showNotice === "function") {
            showNotice(L(
              `已成功批量入賬及對賬 ${res.posted_count} 筆流水（其中 ${res.flagged_count} 筆標記 [待核實]）`,
              `Auto-posted & reconciled ${res.posted_count} line(s) (${res.flagged_count} flagged [待核實])`
            ), true);
          }
          if (typeof onDone === "function") onDone(res);
        } catch (e) {
          errEl.textContent = e.message || String(e);
          postBtn.disabled = false;
          updateCount();
        }
      };
    };

    loadPreview();
  }

  window.jbOpenBulkBankAutoPost = openBulkBankAutoPost;
})();
