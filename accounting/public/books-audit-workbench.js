/* Audit Workbench UI (unified with JournalBot Sales / Invoices iOS design system):
 *  - Document Register (Output A) + Batch AI Queue
 *  - Aggregated Exception List (Output B) + CSV Export
 *  - Client Audit Rules (Capitalization Threshold, Related-Party Watchlist, HK Vendor Dictionary)
 */
(() => {
  const h = (s) => (typeof jbEsc === "function" ? jbEsc(s) : esc(s));
  const isTc = () => typeof language === "undefined" || language !== "en";
  const L = (tc, en) => (isTc() ? tc : en);
  const SEARCH_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  const CHEVRON_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  let activeSubTab = "register";

  function statusBadge(st) {
    const s = String(st || "pending").toLowerCase();
    const cls = s === "approved" ? "" : s === "reviewed" ? "" : "draft";
    const lbl = s === "approved" ? L("已批核", "Approved") : s === "reviewed" ? L("已覆核", "Reviewed") : L("待處理", "Pending");
    return `<span class="ios-badge ${cls}">${h(lbl)}</span>`;
  }

  function shell(title, actionsHtml, bodyHtml) {
    if (typeof window.jbAcctEnsureStyles === "function") window.jbAcctEnsureStyles();
    if (window.jbPdShell) {
      return `<div class="ios-sales ios-accounting">${window.jbPdShell.render({
        parent: L("檔案", "Files"),
        parentJump: "files",
        title,
        filterHtml: actionsHtml || "",
        bodyHtml,
      })}</div>`;
    }
    return `<div class="ios-sales ios-accounting">
      <nav class="ios-crumb" aria-label="Breadcrumb"><button type="button" data-jump="files">${h(L("檔案", "Files"))}</button><span class="sep">›</span><span>${h(title)}</span></nav>
      <div class="ios-title-row">
        <div><h1>${h(title)}</h1></div>
        ${actionsHtml ? `<div class="ios-actions"><div class="ios-actions ios-inv-title-actions">${actionsHtml}</div></div>` : ""}
      </div>
      ${bodyHtml}
    </div>`;
  }

  function truncRef(val, maxLen = 38) {
    const s = String(val || "").trim();
    if (!s) return "—";
    return s.length > maxLen ? s.slice(0, maxLen) + "..." : s;
  }

  async function renderDocumentRegisterPage(client) {
    const main = document.getElementById("main");
    const pageTitle = L("文件登記冊", "Doc register");
    if (!client) {
      main.innerHTML = shell(pageTitle, "", `<div class="ios-card"><div class="ios-empty"><strong>${h(L("請先選擇客戶", "Select a client first"))}</strong><p>${h(L("選擇會計客戶以檢視文件登記冊及審計異常。", "Choose an accounting client to view its document register and audit exceptions."))}</p></div></div>`);
      return;
    }
    main.innerHTML = shell(pageTitle, "", `<p class="muted">${h(L("正在載入…", "Loading…"))}</p>`);

    try {
      const langParam = isTc() ? "tc" : "en";
      const [regRes, rulesRes, queryRes] = await Promise.all([
        fetch("/books/document-register?client=" + encodeURIComponent(client)).then(async (r) => {
          const d = await r.json(); if (!r.ok) throw new Error(d.error || r.statusText); return d;
        }),
        fetch("/books/audit-rules?client=" + encodeURIComponent(client)).then(async (r) => {
          const d = await r.json(); if (!r.ok) throw new Error(d.error || r.statusText); return d;
        }),
        fetch("/books/client-queries?client=" + encodeURIComponent(client) + "&lang=" + langParam).then(async (r) => {
          const d = await r.json(); if (!r.ok) throw new Error(d.error || r.statusText); return d;
        }),
      ]);

      const docs = regRes.documents || [];
      const queryItems = queryRes.items || [];
      const unanalysed = regRes.unanalysed_files || [];
      const rules = rulesRes.rules || {};
      const cur = rulesRes.currency || "HKD";

      const draw = () => {
        const body = `
          <nav class="hs-seg-tabs" role="tablist" style="margin:0 0 12px;">
            <button type="button" class="hs-seg-tab${activeSubTab === "register" ? " active" : ""}" data-aw-tab="register">${h(L("文件登記冊", "Doc register"))} (${docs.length})</button>
            <button type="button" class="hs-seg-tab${activeSubTab === "exceptions" ? " active" : ""}" data-aw-tab="exceptions">${h(L("客戶查詢及異常清單", "Client Query List"))} (${queryItems.length})</button>
            <button type="button" class="hs-seg-tab${activeSubTab === "batch" ? " active" : ""}" data-aw-tab="batch">${h(L("批量 AI 佇列", "Batch AI Queue"))} (${unanalysed.length})</button>
            <button type="button" class="hs-seg-tab${activeSubTab === "rules" ? " active" : ""}" data-aw-tab="rules">${h(L("審計規則", "Audit Rules"))}</button>
          </nav>

          <div id="awBody"></div>
        `;
        main.innerHTML = shell(pageTitle, "", body);

        main.querySelectorAll("[data-aw-tab]").forEach((btn) => {
          btn.onclick = () => { activeSubTab = btn.dataset.awTab; draw(); };
        });

        const bodyEl = main.querySelector("#awBody");
        if (activeSubTab === "register") renderRegisterTab(bodyEl, docs, client);
        else if (activeSubTab === "exceptions") renderExceptionsTab(bodyEl, queryRes, client);
        else if (activeSubTab === "batch") renderBatchTab(bodyEl, unanalysed, client);
        else if (activeSubTab === "rules") renderRulesTab(bodyEl, client, cur, rules);
      };

      draw();
    } catch (e) {
      main.innerHTML = shell(pageTitle, "", `<div class="ios-card"><div class="ios-card-b"><p class="bad">${h(e.message || String(e))}</p></div></div>`);
    }
  }

  function renderRegisterTab(container, docs, client) {
    const cleanPendingCount = docs.filter((d) => (d.status === "pending" || d.status === "reviewed") && !d.needs_review && Number(d.exceptions_count || 0) === 0).length;
    const selectedIds = new Set();

    container.innerHTML = `
      <div class="ios-inv-filters">
        <label class="ios-inv-select">
          <select id="awRegCat" aria-label="${h(L("文件類別", "Category"))}">
            <option value="">${h(L("全部類別", "All categories"))}</option>
            <option value="01_STATUTORY">01_STATUTORY</option>
            <option value="02_BANKING">02_BANKING</option>
            <option value="02_LOAN">02_LOAN</option>
            <option value="03_REVENUE">03_REVENUE</option>
            <option value="04_EXPENSE">04_EXPENSE</option>
            <option value="05_PAYROLL">05_PAYROLL</option>
            <option value="06_FIXED_ASSET">06_FIXED_ASSET</option>
            <option value="07_PRIOR_YEAR">07_PRIOR_YEAR</option>
            <option value="08_PERSONAL">08_PERSONAL</option>
          </select>
          ${CHEVRON_ICON}
        </label>
        <label class="ios-inv-select">
          <select id="awRegStatus" aria-label="${h(L("狀態", "Status"))}">
            <option value="">${h(L("全部狀態", "All statuses"))}</option>
            <option value="pending">${h(L("待處理", "Pending"))}</option>
            <option value="reviewed">${h(L("已覆核", "Reviewed"))}</option>
            <option value="approved">${h(L("已批核", "Approved"))}</option>
            <option value="needs_review">${h(L("標記需人手覆核", "Flagged [NEEDS_REVIEW]"))}</option>
          </select>
          ${CHEVRON_ICON}
        </label>
        <label class="ios-inv-search">
          ${SEARCH_ICON}
          <input id="awRegSearch" type="search" placeholder="${h(L("搜尋 Ref ID、檔名或類別…", "Search Ref ID, filename, category…"))}" autocomplete="off">
        </label>
        <button type="button" class="btn primary" id="awRegBulkApproveSelected" hidden></button>
        <button type="button" class="btn" id="awRegBulkDeleteSelected" style="color:#dc2626;border-color:#fecaca;" hidden></button>
        ${cleanPendingCount > 0 ? `<button type="button" class="btn primary" id="awRegBulkApproveClean">✅ ${h(L(`一鍵批量批核無異常 (${cleanPendingCount})`, `Approve All Clean (${cleanPendingCount})`))}</button>` : ""}
        <button type="button" class="btn" id="awRegExportCsv">${h(L("匯出 CSV", "Export CSV"))}</button>
      </div>
      <div id="awRegTableWrap"></div>
    `;

    const docById = new Map(docs.map((d) => [d.id, d]));
    const syncSelectedBtn = () => {
      const approveBtn = container.querySelector("#awRegBulkApproveSelected");
      const delBtn = container.querySelector("#awRegBulkDeleteSelected");
      const pendingSelected = [...selectedIds].filter((id) => docById.get(id)?.status !== "approved");
      if (approveBtn) {
        if (pendingSelected.length > 0) {
          approveBtn.hidden = false;
          approveBtn.textContent = `✅ ${L(`批核所選 (${pendingSelected.length})`, `Approve Selected (${pendingSelected.length})`)}`;
        } else {
          approveBtn.hidden = true;
        }
      }
      if (delBtn) {
        if (selectedIds.size > 0) {
          delBtn.hidden = false;
          delBtn.textContent = `🗑️ ${L(`刪除所選 (${selectedIds.size})`, `Delete Selected (${selectedIds.size})`)}`;
        } else {
          delBtn.hidden = true;
        }
      }
    };

    const runBulkDelete = async (ids, triggerBtn) => {
      if (!ids.length) return;
      if (!confirm(L(`確定刪除已選取的 ${ids.length} 項分析覆核記錄？（原始檔案會保留在檔案庫中）`, `Delete ${ids.length} selected review record(s)? (Original files remain in Files)`))) return;
      if (triggerBtn) triggerBtn.disabled = true;
      try {
        const r = await fetch("/books/document-register/bulk-delete", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ client, ids }),
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Bulk delete failed");
        selectedIds.clear();
        if (typeof showNotice === "function") {
          showNotice(L(`🗑️ 已刪除 ${d.deleted_count || 0} 項分析記錄`, `🗑️ Deleted ${d.deleted_count || 0} review record(s)`), true);
        }
        if (typeof render === "function") await render();
      } catch (e) {
        if (triggerBtn) triggerBtn.disabled = false;
        if (typeof showNotice === "function") showNotice(e.message || String(e), false);
      }
    };

    const runBulkApprove = async (payload, triggerBtn) => {
      if (triggerBtn) triggerBtn.disabled = true;
      try {
        const r = await fetch("/books/document-register/bulk-approve", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ client, ...payload }),
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Bulk approve failed");
        if (typeof showNotice === "function") {
          showNotice(L(`✅ 已批量批核 ${d.approved_count || 0} 份文件！`, `✅ Bulk approved ${d.approved_count || 0} document(s)!`), true);
        }
        if (typeof render === "function") await render();
      } catch (e) {
        if (triggerBtn) triggerBtn.disabled = false;
        if (typeof showNotice === "function") showNotice(e.message || String(e), false);
      }
    };

    const cleanBtn = container.querySelector("#awRegBulkApproveClean");
    if (cleanBtn) {
      cleanBtn.onclick = () => runBulkApprove({ clean_only: true }, cleanBtn);
    }
    const selBtn = container.querySelector("#awRegBulkApproveSelected");
    if (selBtn) {
      selBtn.onclick = () => runBulkApprove({ ids: [...selectedIds] }, selBtn);
    }
    const delSelBtn = container.querySelector("#awRegBulkDeleteSelected");
    if (delSelBtn) {
      delSelBtn.onclick = () => runBulkDelete([...selectedIds], delSelBtn);
    }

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
        wrap.innerHTML = `<div class="ios-card"><div class="ios-empty"><strong>${h(L("未找到符合條件的分析文件", "No analysed documents match this filter"))}</strong><p>${h(L("請在檔案庫上載並執行 AI 分析，或清除篩選條件。", "Upload files and run AI analysis in Files, or clear your filters."))}</p></div></div>`;
        return;
      }
      const selectableFiltered = filtered;
      const allChecked = selectableFiltered.length > 0 && selectableFiltered.every((d) => selectedIds.has(d.id));
      wrap.innerHTML = `
        <div class="ios-table-wrap ios-inv-table acct-table">
          <table>
            <thead><tr>
              <th style="width:34px"><input type="checkbox" id="awRegSelectAll" aria-label="${h(L("全選", "Select all"))}" ${allChecked ? "checked" : ""} ${selectableFiltered.length ? "" : "disabled"}></th>
              <th>Ref ID</th>
              <th>${h(L("類別", "Category"))}</th>
              <th>${h(L("需覆核", "Needs review"))}</th>
              <th>${h(L("狀態", "Status"))}</th>
              <th class="num">${h(L("提取數字", "Figures"))}</th>
              <th class="num">${h(L("異常", "Exceptions"))}</th>
              <th>${h(L("關聯記錄", "Linked Record"))}</th>
              <th></th>
            </tr></thead>
            <tbody>
              ${filtered.map((d) => `<tr>
                <td><input type="checkbox" class="aw-reg-cb" data-aw-cb="${h(d.id)}" ${selectedIds.has(d.id) ? "checked" : ""}></td>
                <td>
                  <code title="${h(d.ref_id || "")}">${h(truncRef(d.ref_id, 38))}</code>
                  <span class="acct-desc"><strong>${h(d.file_name)}</strong></span>
                </td>
                <td><span class="ios-badge">${h(d.category || "—")}</span></td>
                <td>${d.needs_review ? `<span class="ios-badge draft">${h(L("需覆核", "NEEDS_REVIEW"))}</span>` : "—"}</td>
                <td>${statusBadge(d.status)}</td>
                <td class="num">${d.figures_count}</td>
                <td class="num ${d.exceptions_count ? "bad" : ""}">${d.exceptions_count}</td>
                <td>${d.record_kind ? `${h(d.record_kind)} #${h(d.record_id)}` : "—"}</td>
                <td class="acct-acts"><div class="row-actions"><button type="button" class="btn small" data-aw-review="${h(d.id)}">${h(L("覆核", "Review"))}</button></div></td>
              </tr>`).join("")}
            </tbody>
          </table>
        </div>
      `;
      const selectAllEl = wrap.querySelector("#awRegSelectAll");
      if (selectAllEl) {
        selectAllEl.onchange = () => {
          for (const d of selectableFiltered) {
            if (selectAllEl.checked) selectedIds.add(d.id);
            else selectedIds.delete(d.id);
          }
          wrap.querySelectorAll(".aw-reg-cb").forEach((cb) => { cb.checked = selectAllEl.checked; });
          syncSelectedBtn();
        };
      }
      wrap.querySelectorAll(".aw-reg-cb").forEach((cb) => {
        cb.onchange = () => {
          if (cb.checked) selectedIds.add(cb.dataset.awCb);
          else selectedIds.delete(cb.dataset.awCb);
          syncSelectedBtn();
        };
      });
      wrap.querySelectorAll("[data-aw-review]").forEach((b) => {
        b.onclick = () => {
          if (typeof openDocumentReviews === "function") {
            openDocumentReviews("", { reviewId: b.dataset.awReview, singleOnly: true });
          }
        };
      });
      syncSelectedBtn();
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

  function renderExceptionsTab(container, queryRes, client) {
    const items = queryRes?.items || [];
    const cur = queryRes?.currency || "HKD";
    const langParam = isTc() ? "tc" : "en";
    const fmtAmt = (v) => (v === null || v === undefined ? "" : `${cur} ${Number(v).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);

    container.innerHTML = `
      <div class="ios-inv-filters" style="flex-wrap:wrap;">
        <label class="ios-inv-select">
          <select id="awExcSource" aria-label="${h(L("查詢來源", "Source"))}">
            <option value="">${h(L("全部來源", "All sources"))} (${items.length})</option>
            <option value="bank_line">${h(L("銀行流水 [待核實]", "Bank Lines [待核實]"))} (${items.filter((x) => x.source_type === "bank_line").length})</option>
            <option value="doc">${h(L("文件異常 / 需覆核", "Doc Exceptions / Review"))} (${items.filter((x) => x.source_type !== "bank_line").length})</option>
          </select>
          ${CHEVRON_ICON}
        </label>
        <label class="ios-inv-search">
          ${SEARCH_ICON}
          <input id="awExcSearch" type="search" placeholder="${h(L("搜尋摘要、檔案、標記或查詢問題…", "Search description, file, tag or query…"))}" autocomplete="off">
        </label>
        <button type="button" class="btn" id="awExcCopyMsg">${h(L("複製客戶查詢訊息", "Copy Client Message"))}</button>
        <a class="btn primary" id="awExcExportXlsx" href="/books/client-queries/xlsx?client=${encodeURIComponent(client)}&lang=${langParam}" download style="text-decoration:none;display:inline-flex;align-items:center;">${h(L("匯出 Excel (.xlsx)", "Export Excel (.xlsx)"))}</a>
        <button type="button" class="btn" id="awExcExportCsv">${h(L("匯出 CSV", "Export CSV"))}</button>
      </div>
      <div id="awExcTableWrap"></div>
    `;
    let filtered = items;
    const paint = () => {
      const q = String(container.querySelector("#awExcSearch").value || "").trim().toLowerCase();
      const src = container.querySelector("#awExcSource").value;
      filtered = items.filter((e) => {
        if (src === "bank_line" && e.source_type !== "bank_line") return false;
        if (src === "doc" && e.source_type === "bank_line") return false;
        if (!q) return true;
        return [e.source_label, e.date, e.category, e.ref_or_file, e.description, e.client_question, e.internal_note].some((v) => String(v || "").toLowerCase().includes(q));
      });
      const wrap = container.querySelector("#awExcTableWrap");
      if (!filtered.length) {
        wrap.innerHTML = `<div class="ios-card"><div class="ios-empty"><strong>${h(L("沒有待跟進的客戶查詢或審計異常", "No open client queries or audit exceptions"))}</strong><p>${h(L("當銀行月結單自動入賬標記 [待核實] 或 AI 分析發現單據異常時，會自動集中列於此清單並生成客戶查詢問題。", "[待核實] bank lines and AI document exceptions automatically appear here with ready-to-send client queries."))}</p></div></div>`;
        return;
      }
      wrap.innerHTML = `
        <div class="ios-table-wrap ios-inv-table acct-table">
          <table>
            <thead><tr>
              <th style="white-space:nowrap;">${h(L("來源 / 日期", "Source / Date"))}</th>
              <th>${h(L("參考 / 檔案 & 標記", "Ref / File & Tag"))}</th>
              <th>${h(L("摘要 & 金額", "Description & Amount"))}</th>
              <th>${h(L("給客戶的查詢問題（可直接發送）", "Client-Facing Query Question"))}</th>
              <th>${h(L("狀態", "Status"))}</th>
              <th></th>
            </tr></thead>
            <tbody>
              ${filtered.map((e) => {
                const isBank = e.source_type === "bank_line";
                const stLbl = e.status === "resolved" ? L("已解決", "Resolved") : e.status === "unreconciled" ? L("未對賬", "Unreconciled") : L("待回覆", "Pending");
                const stCls = e.status === "resolved" ? "" : "draft";
                return `<tr>
                  <td style="white-space:nowrap;">
                    <span class="ios-badge" style="${isBank ? "background:#fef3c7;color:#b45309;" : "background:#dbeafe;color:#1d4ed8;"}">${h(e.source_label)}</span>
                    <span class="acct-desc">${h(e.date || "—")}</span>
                  </td>
                  <td>
                    <strong>${h(e.ref_or_file || "—")}</strong>
                    <span class="acct-desc"><span class="ios-badge draft">${h(e.category || "—")}</span></span>
                  </td>
                  <td>
                    <div>${h(e.description || "—")}</div>
                    ${e.amount !== null && e.amount !== undefined ? `<span class="acct-desc" style="font-weight:600;color:var(--fg,#0f172a);">${h(e.direction === "in" ? "+" : "-")}${h(fmtAmt(e.amount))}</span>` : ""}
                  </td>
                  <td style="max-width:360px;line-height:1.45;">${h(e.client_question)}</td>
                  <td><span class="ios-badge ${stCls}">${h(stLbl)}</span></td>
                  <td class="acct-acts">
                    <div class="row-actions">
                      ${isBank
                        ? `<button type="button" class="btn small" data-jump="bank">${h(L("銀行對賬", "Bank Rec"))}</button>`
                        : e.review_id
                          ? `<button type="button" class="btn small" data-aw-q-review="${h(e.review_id)}">${h(L("覆核", "Review"))}</button>`
                          : ""}
                    </div>
                  </td>
                </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      `;
      wrap.querySelectorAll("[data-aw-q-review]").forEach((b) => {
        b.onclick = () => {
          if (typeof openDocumentReviews === "function") {
            openDocumentReviews("", { reviewId: b.dataset.awQReview, singleOnly: true });
          }
        };
      });
    };
    container.querySelector("#awExcSearch").oninput = paint;
    container.querySelector("#awExcSource").onchange = paint;
    container.querySelector("#awExcCopyMsg").onclick = async () => {
      const msg = queryRes?.client_message || "";
      if (!msg) return;
      try {
        await navigator.clipboard.writeText(msg);
        if (typeof showNotice === "function") showNotice(L("已複製客戶查詢訊息（可直接貼上至 WhatsApp 或電郵）", "Copied client query message to clipboard"), true);
      } catch {
        window.prompt(L("請複製以下客戶查詢訊息：", "Copy client query message:"), msg);
      }
    };
    container.querySelector("#awExcExportCsv").onclick = () => {
      if (typeof jbDownloadCsv !== "function") return;
      jbDownloadCsv(
        "client-query-exception-list.csv",
        ["Source", "Date", "Category", "Ref / File", "Description", "Amount", "Client Query Question", "Client Reply", "Status"],
        filtered.map((e) => [e.source_label, e.date, e.category, e.ref_or_file, e.description, e.amount ?? "", e.client_question, "", e.status])
      );
    };
    paint();
  }

  function renderBatchTab(container, unanalysed, client) {
    if (!unanalysed.length) {
      container.innerHTML = `<div class="ios-card"><div class="ios-empty"><strong>${h(L("所有檔案均已完成分析", "All uploaded files are already analysed"))}</strong><p>${h(L("請先在檔案庫上載更多單據或報表，即可在此逐一排隊進行專家 AI 分析。", "Upload more files in Files to queue them here one-by-one with specialist HK CPA prompts."))}</p></div></div>`;
      return;
    }
    container.innerHTML = `
      <div class="ios-actions ios-inv-actions">
        <button type="button" class="btn primary" id="awRunBatchBtn">${h(L("開始批量 AI 分析", "Queue Selected Files"))}</button>
        <button type="button" class="btn" id="awSelect5Btn">${h(L("選取前 5 個", "Select first 5"))}</button>
        <button type="button" class="btn" id="awSelectAllBtn">${h(L("全選", "Select all"))} (${unanalysed.length})</button>
        <span id="awBatchStatus" class="muted" role="status" style="font-size:13px"></span>
      </div>
      <div class="ios-table-wrap ios-inv-table acct-table">
        <table>
          <thead><tr><th style="width:40px"></th><th>${h(L("檔案名稱", "File Name"))}</th><th>${h(L("格式", "Type"))}</th><th class="num">${h(L("大小", "Size"))}</th></tr></thead>
          <tbody>
            ${unanalysed.map((f, idx) => `<tr>
              <td><input type="checkbox" class="aw-batch-chk" value="${h(f.id)}" ${idx < 3 ? "checked" : ""}></td>
              <td><strong>${h(f.name)}</strong></td>
              <td><span class="ios-badge">${h(f.mime || "file")}</span></td>
              <td class="num">${(Number(f.size || 0) / 1024).toFixed(1)} KB</td>
            </tr>`).join("")}
          </tbody>
        </table>
      </div>
    `;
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
      if (!ids.length) { showNotice(L("請至少勾選一個檔案。", "Select at least one file to queue."), false); return; }
      const st = container.querySelector("#awBatchStatus");
      btn.disabled = true;
      let ok = 0;
      for (let i = 0; i < ids.length; i++) {
        const f = byId.get(ids[i]);
        if (!f) continue;
        st.textContent = L(`正在排隊 (${i + 1}/${ids.length})：${f.name}…`, `Queuing ${i + 1} of ${ids.length}: ${f.name}…`);
        try {
          await startDocumentAudit([f], f.name, btn, null, { stayInPage: true });
          ok++;
        } catch (e) {
          showNotice(`Failed on ${f.name}: ${e.message}`, false);
        }
      }
      st.textContent = L(`已排隊 ${ok}/${ids.length} 個檔案！完成後請返回文件登記冊檢視。`, `Queued ${ok} of ${ids.length} files!`);
      showNotice(L(`已排隊 ${ok} 個檔案進行專家 AI 分析。`, `Batch queued ${ok} file(s) for specialist AI analysis.`), true);
      setTimeout(() => renderDocumentRegisterPage(client), 800);
    };
  }

  function renderRulesTab(container, client, cur, rules) {
    const cap = Number(rules.capitalization_threshold ?? 5000);
    const rpText = (rules.related_parties || []).join("\n");
    const vendors = Array.isArray(rules.vendor_dictionary) ? rules.vendor_dictionary : [];

    const vendorRow = (v = {}) => `
      <tr class="aw-vendor-row">
        <td><input name="keyword" value="${h(v.keyword || "")}" placeholder="e.g. CLP" style="width:100%;min-height:34px;padding:6px 10px;border:1px solid var(--line);border-radius:8px;box-sizing:border-box"></td>
        <td><input name="account" value="${h(v.account || "5300")}" placeholder="5300" style="width:90px;min-height:34px;padding:6px 10px;border:1px solid var(--line);border-radius:8px;box-sizing:border-box"></td>
        <td>
          <select name="category" style="min-height:34px;padding:6px 10px;border:1px solid var(--line);border-radius:8px;background:var(--card)">
            ${["04_EXPENSE", "06_FIXED_ASSET", "01_STATUTORY", "02_BANKING", "02_LOAN", "03_REVENUE", "05_PAYROLL", "07_PRIOR_YEAR"].map((c) => `<option value="${c}" ${v.category === c ? "selected" : ""}>${c}</option>`).join("")}
          </select>
        </td>
        <td><input name="label" value="${h(v.label || "")}" placeholder="Electricity / Utilities" style="width:100%;min-height:34px;padding:6px 10px;border:1px solid var(--line);border-radius:8px;box-sizing:border-box"></td>
        <td class="acct-acts"><button type="button" class="btn small danger" data-aw-rm-vendor="1">✕</button></td>
      </tr>
    `;

    container.innerHTML = `
      <form id="awRulesForm" autocomplete="off">
        <div class="ios-card">
          <div class="ios-card-h"><h3>${h(L("客戶審計規則", "Client Audit Rules"))}</h3></div>
          <div class="ios-card-b">
            <p class="acct-sub" style="margin:0 0 14px">${h(L("以下規則會於每次 AI 分析此客戶檔案時自動注入提示詞。", "These rules are automatically injected into every AI document analysis for this client."))}</p>
            <div class="form-grid">
              <label class="field">
                <span>${h(L(`資本化門檻 (${cur})`, `Capitalization Threshold (${cur})`))}</span>
                <input name="capitalization_threshold" type="number" min="0" step="100" value="${h(cap)}">
              </label>
              <label class="field" style="grid-column:1/-1">
                <span>${h(L("董事及關聯方監察名單（每行一個名稱）", "Directors & Related-Party Watchlist (one name per line)"))}</span>
                <textarea name="related_parties" rows="3" placeholder="e.g.&#10;LAM TO MAN&#10;Grand Bridge Holdings Ltd">${h(rpText)}</textarea>
              </label>
            </div>
          </div>
        </div>

        <div class="acct-spacer"></div>

        <div class="ios-table-wrap ios-inv-table acct-table">
          <table>
            <thead><tr>
              <th>${h(L("香港供應商關鍵字", "HK Vendor Keyword"))}</th>
              <th>${h(L("會計科目", "Account"))}</th>
              <th>${h(L("文件類別", "Category"))}</th>
              <th>${h(L("費用說明", "Description"))}</th>
              <th></th>
            </tr></thead>
            <tbody id="awVendorBody">${vendors.map(vendorRow).join("")}</tbody>
          </table>
        </div>

        <div class="ios-actions" style="justify-content:space-between;margin-top:14px">
          <button type="button" class="btn" id="awAddVendorBtn">${h(L("+ 新增供應商對應", "+ Add vendor mapping"))}</button>
          <button type="submit" class="btn primary">${h(L("儲存審計規則", "Save audit rules"))}</button>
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
        showNotice(L("已儲存客戶審計規則。", "Client audit rules saved."), true);
        renderDocumentRegisterPage(client);
      } catch (e) {
        showNotice(e.message || String(e), false);
      }
    };
  }

  window.renderDocumentRegisterPage = renderDocumentRegisterPage;
})();
