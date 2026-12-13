/* Audit Workbench UI:
 *  - Document Register (Output A) + Batch AI Queue
 *  - Aggregated Exception List (Output B) + CSV Export
 *  - Client Audit Rules (Capitalization Threshold, Related-Party Watchlist, HK Vendor Dictionary)
 */
(() => {
  const h = (s) => (typeof jbEsc === "function" ? jbEsc(s) : esc(s));
  let activeSubTab = "register";

  async function renderDocumentRegisterPage(client) {
    const main = document.getElementById("main");
    if (!client) {
      main.innerHTML = `<div class="page-head"><div><h1>Document register &amp; Audit workbench</h1></div></div><p class="empty">Select a client first.</p>`;
      return;
    }
    main.innerHTML = `<div class="page-head"><div><h1>Document register &amp; Audit workbench</h1><p class="page-sub">Loading document register, exception list, and client audit rules…</p></div></div>`;

    try {
      const [regRes, rulesRes] = await Promise.all([
        fetch("/books/document-register?client=" + encodeURIComponent(client)).then(async (r) => {
          const d = await r.json(); if (!r.ok) throw new Error(d.error || r.statusText); return d;
        }),
        fetch("/books/audit-rules?client=" + encodeURIComponent(client)).then(async (r) => {
          const d = await r.json(); if (!r.ok) throw new Error(d.error || r.statusText); return d;
        }),
      ]);

      const docs = regRes.documents || [];
      const excs = regRes.exceptions || [];
      const unanalysed = regRes.unanalysed_files || [];
      const rules = rulesRes.rules || {};
      const cur = rulesRes.currency || "HKD";

      const approvedCount = docs.filter((d) => d.status === "approved").length;
      const needsReviewCount = docs.filter((d) => d.needs_review || d.status !== "approved").length;

      const isTc = typeof language !== "undefined" && language === "tc";
      const draw = () => {
        main.innerHTML = `
          <div class="page-head">
            <div>
              <h1>${isTc ? "文件登記冊及審計工作台" : "Document register &amp; Audit workbench"}</h1>
              <p class="page-sub">${isTc ? "追蹤 AI 分類文件、覆核審計異常、執行批量分析及管理客戶審計規則。" : "Track AI-classified documents, review audit exceptions, run batch analysis, and manage client audit rules."}</p>
            </div>
            <div class="page-actions">
              <button type="button" class="btn" id="awOpenReviewsBtn">${isTc ? "AI 分析覆核" : "Analysis reviews"}</button>
              <button type="button" class="btn" data-jump="files">${isTc ? "開啟檔案庫" : "Open Files"}</button>
            </div>
          </div>

          <div class="kpis" style="margin-bottom:14px">
            <div class="kpi"><div class="label">${isTc ? "已分析文件" : "Analysed Documents"}</div><div class="val">${docs.length}</div></div>
            <div class="kpi"><div class="label">${isTc ? "已批核及關聯" : "Approved &amp; Linked"}</div><div class="val ok">${approvedCount}</div></div>
            <div class="kpi"><div class="label">${isTc ? "待處理 / 需覆核" : "Pending / Needs Review"}</div><div class="val">${needsReviewCount}</div></div>
            <div class="kpi"><div class="label">${isTc ? "異常項目" : "Exceptions Logged"}</div><div class="val ${excs.length ? "bad" : ""}">${excs.length}</div></div>
            <div class="kpi"><div class="label">${isTc ? "未分析檔案" : "Unanalysed Files"}</div><div class="val">${unanalysed.length}</div></div>
          </div>

          <div class="ios-invoice-tabs" style="margin-bottom:14px">
            <button type="button" class="ios-invoice-tab ${activeSubTab === "register" ? "active" : ""}" data-aw-tab="register">${isTc ? "文件登記冊" : "Document Register"} (${docs.length})</button>
            <button type="button" class="ios-invoice-tab ${activeSubTab === "exceptions" ? "active" : ""}" data-aw-tab="exceptions">${isTc ? "異常與缺漏清單" : "Exception List"} (${excs.length})</button>
            <button type="button" class="ios-invoice-tab ${activeSubTab === "batch" ? "active" : ""}" data-aw-tab="batch">${isTc ? "批量 AI 分析隊列" : "Batch AI Queue"} (${unanalysed.length})</button>
            <button type="button" class="ios-invoice-tab ${activeSubTab === "rules" ? "active" : ""}" data-aw-tab="rules">${isTc ? "審計規則" : "Audit Rules"}</button>
          </div>

          <div id="awBody"></div>
        `;

        main.querySelector("#awOpenReviewsBtn").onclick = () => {
          if (typeof openDocumentReviews === "function") openDocumentReviews();
        };
        main.querySelectorAll("[data-aw-tab]").forEach((btn) => {
          btn.onclick = () => { activeSubTab = btn.dataset.awTab; draw(); };
        });

        const body = main.querySelector("#awBody");
        if (activeSubTab === "register") renderRegisterTab(body, docs);
        else if (activeSubTab === "exceptions") renderExceptionsTab(body, excs);
        else if (activeSubTab === "batch") renderBatchTab(body, unanalysed, client);
        else if (activeSubTab === "rules") renderRulesTab(body, client, cur, rules);
      };

      draw();
    } catch (e) {
      main.innerHTML = `<div class="page-head"><div><h1>Document register &amp; Audit workbench</h1></div></div><p class="bad">${h(e.message || String(e))}</p>`;
    }
  }

  function renderRegisterTab(container, docs) {
    container.innerHTML = `
      <div class="form-card">
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;align-items:center">
          <input id="awRegSearch" type="search" placeholder="Search Ref ID, filename, category…" style="flex:1;min-width:180px">
          <select id="awRegCat">
            <option value="">All categories</option>
            <option value="01_STATUTORY">01_STATUTORY</option>
            <option value="02_BANKING">02_BANKING</option>
            <option value="02_LOAN">02_LOAN</option>
            <option value="03_REVENUE">03_REVENUE</option>
            <option value="04_EXPENSE">04_EXPENSE</option>
            <option value="05_PAYROLL">05_PAYROLL</option>
            <option value="06_FIXED_ASSET">06_FIXED_ASSET</option>
            <option value="07_PRIOR_YEAR">07_PRIOR_YEAR</option>
          </select>
          <select id="awRegStatus">
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="reviewed">Reviewed</option>
            <option value="approved">Approved</option>
            <option value="needs_review">Flagged [NEEDS_REVIEW]</option>
          </select>
          <button type="button" class="btn small" id="awRegExportCsv">Export CSV</button>
        </div>
        <div id="awRegTableWrap"></div>
      </div>
    `;

    let filtered = docs;
    const paint = () => {
      const q = String(container.querySelector("#awRegSearch").value || "").trim().toLowerCase();
      const cat = container.querySelector("#awRegCat").value;
      const st = container.querySelector("#awRegStatus").value;
      filtered = docs.filter((d) => {
        if (cat && d.category !== cat) return false;
        if (st === "needs_review" && !d.needs_review) return false;
        if (st && st !== "needs_review" && d.status !== st) return false;
        if (!q) return true;
        return [d.ref_id, d.file_name, d.category, d.status, d.record_kind].some((v) => String(v || "").toLowerCase().includes(q));
      });
      const wrap = container.querySelector("#awRegTableWrap");
      if (!filtered.length) {
        wrap.innerHTML = `<p class="empty">No analysed documents match this filter.</p>`;
        return;
      }
      wrap.innerHTML = `
        <div style="overflow-x:auto">
          <table>
            <thead><tr><th>Ref ID</th><th>Category</th><th>File</th><th>Status</th><th class="num">Figures</th><th class="num">Exceptions</th><th>Linked Record</th><th></th></tr></thead>
            <tbody>
              ${filtered.map((d) => `<tr>
                <td><code>${h(d.ref_id || "—")}</code>${d.needs_review ? ' <span class="review-status-pill pending">NEEDS_REVIEW</span>' : ""}</td>
                <td>${h(d.category || "—")}</td>
                <td>${h(d.file_name)}</td>
                <td><span class="review-status-pill ${h(d.status)}">${h(d.status)}</span></td>
                <td class="num">${d.figures_count}</td>
                <td class="num ${d.exceptions_count ? "bad" : ""}">${d.exceptions_count}</td>
                <td>${d.record_kind ? `${h(d.record_kind)} #${h(d.record_id)}` : "—"}</td>
                <td><button type="button" class="btn small" data-aw-review="1">Review</button></td>
              </tr>`).join("")}
            </tbody>
          </table>
        </div>
      `;
      wrap.querySelectorAll("[data-aw-review]").forEach((b) => {
        b.onclick = () => { if (typeof openDocumentReviews === "function") openDocumentReviews(); };
      });
    };

    container.querySelector("#awRegSearch").oninput = paint;
    container.querySelector("#awRegCat").onchange = paint;
    container.querySelector("#awRegStatus").onchange = paint;
    container.querySelector("#awRegExportCsv").onclick = () => {
      if (typeof jbDownloadCsv !== "function") return;
      jbDownloadCsv(
        "document-register.csv",
        ["Ref ID", "Category", "File", "Status", "Needs Review", "Figures", "Exceptions", "Linked Record", "Reviewed By", "Updated At"],
        filtered.map((d) => [d.ref_id, d.category, d.file_name, d.status, d.needs_review ? "YES" : "NO", d.figures_count, d.exceptions_count, d.record_kind ? `${d.record_kind} #${d.record_id}` : "", d.reviewed_by, d.updated_at])
      );
    };
    paint();
  }

  function renderExceptionsTab(container, excs) {
    container.innerHTML = `
      <div class="form-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px">
          <input id="awExcSearch" type="search" placeholder="Search exceptions, files, resolutions…" style="flex:1;min-width:200px">
          <button type="button" class="btn small" id="awExcExportCsv">Export Exceptions CSV</button>
        </div>
        <div id="awExcTableWrap"></div>
      </div>
    `;
    let filtered = excs;
    const paint = () => {
      const q = String(container.querySelector("#awExcSearch").value || "").trim().toLowerCase();
      filtered = excs.filter((e) => !q || [e.ref_id, e.category, e.file_name, e.description, e.source, e.resolution].some((v) => String(v || "").toLowerCase().includes(q)));
      const wrap = container.querySelector("#awExcTableWrap");
      if (!filtered.length) {
        wrap.innerHTML = `<p class="empty">No audit exceptions recorded for this client.</p>`;
        return;
      }
      wrap.innerHTML = `
        <div style="overflow-x:auto">
          <table>
            <thead><tr><th>Ref ID / File</th><th>Category</th><th>Exception</th><th>Resolution / Follow-up</th><th>Status</th></tr></thead>
            <tbody>
              ${filtered.map((e) => `<tr>
                <td><strong>${h(e.file_name)}</strong>${e.ref_id ? `<br><code>${h(e.ref_id)}</code>` : ""}${e.source ? `<br><span class="hint">${h(e.source)}</span>` : ""}</td>
                <td>${h(e.category || "—")}</td>
                <td>${h(e.description)}</td>
                <td>${h(e.resolution || "—")}</td>
                <td><span class="review-status-pill ${h(e.status)}">${h(e.status)}</span></td>
              </tr>`).join("")}
            </tbody>
          </table>
        </div>
      `;
    };
    container.querySelector("#awExcSearch").oninput = paint;
    container.querySelector("#awExcExportCsv").onclick = () => {
      if (typeof jbDownloadCsv !== "function") return;
      jbDownloadCsv(
        "audit-exceptions.csv",
        ["Ref ID", "Category", "File", "Source Page", "Exception", "Resolution", "Status"],
        filtered.map((e) => [e.ref_id, e.category, e.file_name, e.source, e.description, e.resolution, e.status])
      );
    };
    paint();
  }

  function renderBatchTab(container, unanalysed, client) {
    container.innerHTML = `
      <div class="form-card">
        <h3 style="margin-top:0">Batch AI Analysis Queue</h3>
        <p class="page-sub" style="margin-top:-4px">Queue multiple unanalysed files one-by-one so each document uses its own specialist HK CPA prompt without overflowing Chat context.</p>
        ${unanalysed.length ? `
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;align-items:center">
            <button type="button" class="btn primary" id="awRunBatchBtn">Queue Selected Files</button>
            <button type="button" class="btn small" id="awSelect5Btn">Select first 5</button>
            <button type="button" class="btn small" id="awSelectAllBtn">Select all (${unanalysed.length})</button>
            <span id="awBatchStatus" class="hint" role="status"></span>
          </div>
          <div style="overflow-x:auto">
            <table>
              <thead><tr><th style="width:32px"></th><th>File Name</th><th>Type</th><th class="num">Size</th></tr></thead>
              <tbody>
                ${unanalysed.map((f, idx) => `<tr>
                  <td><input type="checkbox" class="aw-batch-chk" value="${h(f.id)}" ${idx < 3 ? "checked" : ""}></td>
                  <td>${h(f.name)}</td>
                  <td>${h(f.mime || "file")}</td>
                  <td class="num">${(Number(f.size || 0) / 1024).toFixed(1)} KB</td>
                </tr>`).join("")}
              </tbody>
            </table>
          </div>
        ` : `<p class="empty">All uploaded files for this client already have an analysis review! Upload more files in Files to batch-queue them.</p>`}
      </div>
    `;
    if (!unanalysed.length) return;
    const byId = new Map(unanalysed.map((f) => [f.id, f]));
    container.querySelector("#awSelect5Btn").onclick = () => {
      container.querySelectorAll(".aw-batch-chk").forEach((c, i) => { c.checked = i < 5; });
    };
    container.querySelector("#awSelectAllBtn").onclick = () => {
      container.querySelectorAll(".aw-batch-chk").forEach((c) => { c.checked = true; });
    };
    container.querySelector("#awRunBatchBtn").onclick = async (ev) => {
      const btn = ev.target;
      const ids = [...container.querySelectorAll(".aw-batch-chk:checked")].map((c) => c.value);
      if (!ids.length) { showNotice("Select at least one file to queue.", false); return; }
      const st = container.querySelector("#awBatchStatus");
      btn.disabled = true;
      let ok = 0;
      for (let i = 0; i < ids.length; i++) {
        const f = byId.get(ids[i]);
        if (!f) continue;
        st.textContent = `Queuing ${i + 1} of ${ids.length}: ${f.name}…`;
        try {
          await startDocumentAudit([f], f.name, btn, null, { stayInPage: true });
          ok++;
        } catch (e) {
          showNotice(`Failed on ${f.name}: ${e.message}`, false);
        }
      }
      st.textContent = `Queued ${ok} of ${ids.length} files! Open Chat or return to Document Register once they finish.`;
      showNotice(`Batch queued ${ok} file(s) for specialist AI analysis.`, true);
      setTimeout(() => renderDocumentRegisterPage(client), 800);
    };
  }

  function renderRulesTab(container, client, cur, rules) {
    const cap = Number(rules.capitalization_threshold ?? 5000);
    const rpText = (rules.related_parties || []).join("\n");
    const vendors = Array.isArray(rules.vendor_dictionary) ? rules.vendor_dictionary : [];

    const vendorRow = (v = {}) => `
      <tr class="aw-vendor-row">
        <td><input name="keyword" value="${h(v.keyword || "")}" placeholder="e.g. CLP"></td>
        <td><input name="account" value="${h(v.account || "5300")}" placeholder="5300" style="width:90px"></td>
        <td>
          <select name="category">
            ${["04_EXPENSE", "06_FIXED_ASSET", "01_STATUTORY", "02_BANKING", "02_LOAN", "03_REVENUE", "05_PAYROLL", "07_PRIOR_YEAR"].map((c) => `<option value="${c}" ${v.category === c ? "selected" : ""}>${c}</option>`).join("")}
          </select>
        </td>
        <td><input name="label" value="${h(v.label || "")}" placeholder="Electricity / Utilities"></td>
        <td><button type="button" class="btn small danger" data-aw-rm-vendor="1">✕</button></td>
      </tr>
    `;

    container.innerHTML = `
      <form id="awRulesForm" class="form-card" autocomplete="off">
        <h3 style="margin-top:0">Client Audit Rules</h3>
        <p class="page-sub" style="margin-top:-4px">These rules are automatically injected into every AI document analysis for this client.</p>
        <div class="form-grid" style="margin-bottom:14px">
          <label class="field">
            <span>${(typeof language !== "undefined" && language === "tc") ? `資本化門檻 (${h(cur)})` : `Capitalization Threshold (${h(cur)})`}</span>
            <input name="capitalization_threshold" type="number" min="0" step="100" value="${h(cap)}">
          </label>
          <label class="field" style="grid-column:1/-1">
            <span>${(typeof language !== "undefined" && language === "tc") ? "董事及關聯方監察名單（每行一個名稱）" : "Directors &amp; Related-Party Watchlist (one name per line)"}</span>
            <textarea name="related_parties" rows="3" placeholder="e.g.&#10;TO MAN&#10;Grand Bridge Holdings Ltd">${h(rpText)}</textarea>
          </label>
        </div>

        <h4 style="margin:14px 0 8px">HK Vendor Dictionary</h4>
        <div style="overflow-x:auto">
          <table>
            <thead><tr><th>Vendor Keyword</th><th>Account</th><th>Category</th><th>Description</th><th></th></tr></thead>
            <tbody id="awVendorBody">${vendors.map(vendorRow).join("")}</tbody>
          </table>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn small" id="awAddVendorBtn">+ Add vendor mapping</button>
          <button type="submit" class="btn primary">Save audit rules</button>
        </div>
      </form>
    `;

    const tbody = container.querySelector("#awVendorBody");
    container.querySelector("#awAddVendorBtn").onclick = () => tbody.insertAdjacentHTML("beforeend", vendorRow({}));
    tbody.addEventListener("click", (ev) => {
      const rm = ev.target.closest("[data-aw-rm-vendor]");
      if (rm) rm.closest(".aw-vendor-row").remove();
    });

    container.querySelector("#awRulesForm").onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const related_parties = String(fd.get("related_parties") || "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
      const vendor_dictionary = [...tbody.querySelectorAll(".aw-vendor-row")].map((tr) => ({
        keyword: tr.querySelector('[name="keyword"]').value.trim(),
        account: tr.querySelector('[name="account"]').value.trim() || "5300",
        category: tr.querySelector('[name="category"]').value,
        label: tr.querySelector('[name="label"]').value.trim(),
      })).filter((v) => v.keyword);
      try {
        const r = await fetch("/books/audit-rules", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            client,
            capitalization_threshold: Number(fd.get("capitalization_threshold") || 0),
            related_parties,
            vendor_dictionary,
          }),
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || r.statusText);
        showNotice("Client audit rules saved.", true);
        renderDocumentRegisterPage(client);
      } catch (e) {
        showNotice(e.message || String(e), false);
      }
    };
  }

  window.renderDocumentRegisterPage = renderDocumentRegisterPage;
})();
