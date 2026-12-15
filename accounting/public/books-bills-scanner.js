/* AI Vision Receipt & Bill Scanner (Multi-file Drag & Drop + Editable OCR Table) */
(function () {
  const __scanStore = (window.__jbBillScanStore = window.__jbBillScanStore || {});
  const __acctCache = {};

  function getRows(client) {
    const k = String(client || "");
    if (!__scanStore[k]) __scanStore[k] = [];
    return __scanStore[k];
  }

  function ensureBillScannerStyles() {
    if (document.getElementById("jbBillScannerStyles")) return;
    const st = document.createElement("style");
    st.id = "jbBillScannerStyles";
    st.textContent = `
      .jb-bill-dz {
        border: 2px dashed rgba(15, 23, 42, 0.16);
        border-radius: 16px;
        background: linear-gradient(180deg, rgba(248, 250, 252, 0.9), rgba(241, 245, 249, 0.65));
        padding: 36px 24px;
        text-align: center;
        transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
        cursor: pointer;
      }
      .jb-bill-dz.compact {
        padding: 14px 18px;
        margin-bottom: 14px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        text-align: left;
      }
      .jb-bill-dz.dragover {
        border-color: #0284c7;
        background: rgba(224, 242, 254, 0.55);
        box-shadow: 0 0 0 4px rgba(2, 132, 199, 0.12);
      }
      .jb-bill-dz-icon {
        width: 46px;
        height: 46px;
        margin: 0 auto 12px;
        border-radius: 12px;
        background: #e0f2fe;
        color: #0369a1;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .jb-bill-dz.compact .jb-bill-dz-icon {
        width: 36px;
        height: 36px;
        margin: 0;
      }
      .jb-bill-dz-title {
        font-size: 16px;
        font-weight: 700;
        color: #0f172a;
        margin: 0 0 6px;
      }
      .jb-bill-dz.compact .jb-bill-dz-title {
        font-size: 14px;
        margin: 0 0 2px;
      }
      .jb-bill-dz-sub {
        font-size: 13px;
        color: #64748b;
        margin: 0 auto 16px;
        max-width: 560px;
        line-height: 1.5;
      }
      .jb-bill-dz.compact .jb-bill-dz-sub {
        font-size: 12px;
        margin: 0;
      }
      .jb-bill-dz-actions {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        justify-content: center;
      }
      .jb-bill-scan-card {
        margin: 14px 0 18px;
        background: #fff;
        border: 1px solid rgba(15, 23, 42, 0.1);
        border-radius: 14px;
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
        overflow: hidden;
      }
      .jb-bill-scan-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        padding: 12px 16px;
        border-bottom: 1px solid rgba(15, 23, 42, 0.08);
        background: #f8fafc;
      }
      .jb-bill-scan-head h3 {
        margin: 0;
        font-size: 14px;
        font-weight: 700;
        color: #0f172a;
      }
      .jb-bill-scan-meta {
        font-size: 12px;
        color: #64748b;
        margin-left: 8px;
        font-weight: 500;
      }
      .jb-bill-scan-tbl-wrap {
        overflow-x: auto;
      }
      .jb-bill-scan-tbl {
        width: 100%;
        border-collapse: collapse;
        font-size: 13px;
      }
      .jb-bill-scan-tbl th {
        text-align: left;
        padding: 9px 10px;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        color: #64748b;
        background: #fff;
        border-bottom: 1px solid rgba(15, 23, 42, 0.08);
        white-space: nowrap;
      }
      .jb-bill-scan-tbl td {
        padding: 8px 8px;
        border-bottom: 1px solid rgba(15, 23, 42, 0.06);
        vertical-align: middle;
      }
      .jb-bill-scan-tbl tr:last-child td {
        border-bottom: none;
      }
      .jb-bill-scan-tbl input[type="text"],
      .jb-bill-scan-tbl input[type="date"],
      .jb-bill-scan-tbl input[type="number"],
      .jb-bill-scan-tbl select {
        width: 100%;
        min-width: 90px;
        padding: 6px 8px;
        font-size: 12.5px;
        border: 1px solid rgba(15, 23, 42, 0.14);
        border-radius: 7px;
        background: #fff;
        color: #0f172a;
        box-sizing: border-box;
      }
      .jb-bill-scan-tbl input:focus,
      .jb-bill-scan-tbl select:focus {
        outline: none;
        border-color: #0284c7;
        box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.15);
      }
      .jb-bill-scan-file {
        display: flex;
        flex-direction: column;
        gap: 3px;
        max-width: 165px;
      }
      .jb-bill-scan-fname {
        font-weight: 600;
        color: #0369a1;
        text-decoration: none;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        display: block;
      }
      .jb-bill-scan-fname:hover {
        text-decoration: underline;
      }
      .jb-bill-scan-st {
        font-size: 11px;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .jb-bill-scan-st.scanning { color: #0369a1; }
      .jb-bill-scan-st.ready { color: #15803d; }
      .jb-bill-scan-st.warn { color: #b45309; }
      .jb-bill-scan-st.error { color: #b91c1c; }
      .jb-bill-scan-st.saved { color: #15803d; }
      .jb-bill-amt-wrap {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .jb-bill-amt-cur {
        font-size: 11px;
        font-weight: 700;
        color: #64748b;
      }
      .jb-bill-scan-tbl input[type="number"] {
        text-align: right;
        min-width: 84px;
        font-variant-numeric: tabular-nums;
      }
      .jb-bill-scan-acts {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        white-space: nowrap;
      }
      @keyframes jbBillSpin {
        to { transform: rotate(360deg); }
      }
      .jb-bill-dz-loading {
        display: none;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 10px;
        padding: 10px 0;
      }
      .jb-bill-dz.compact .jb-bill-dz-loading {
        flex-direction: row;
        padding: 0;
        width: 100%;
        justify-content: flex-start;
      }
      .jb-bill-dz.is-scanning .jb-bill-dz-idle {
        display: none !important;
      }
      .jb-bill-dz.is-scanning .jb-bill-dz-loading {
        display: flex;
      }
      .jb-bill-spinner {
        width: 34px;
        height: 34px;
        border: 3px solid rgba(2, 132, 199, 0.18);
        border-top-color: #0284c7;
        border-radius: 50%;
        animation: jbBillSpin 0.8s linear infinite;
        flex-shrink: 0;
      }
      .jb-bill-dz.compact .jb-bill-spinner {
        width: 22px;
        height: 22px;
        border-width: 2.5px;
      }
      .jb-bill-loading-text {
        font-size: 14px;
        font-weight: 600;
        color: #0369a1;
      }
      .jb-bill-loading-sub {
        font-size: 12px;
        color: #64748b;
      }
    `;
    document.head.appendChild(st);
  }

  async function loadExpenseAccounts(client) {
    const k = String(client || "");
    if (__acctCache[k]) return __acctCache[k];
    try {
      const data = await api("list_accounts", { client });
      const all = Array.isArray(data?.accounts) ? data.accounts : (Array.isArray(data) ? data : []);
      const exp = all.filter((a) => String(a.type || "").toLowerCase() === "expense");
      __acctCache[k] = exp.length ? exp : all;
    } catch {
      __acctCache[k] = [{ code: "5300", name: "General Expenses" }];
    }
    return __acctCache[k];
  }

  function renderDropZoneHtml(compact, client) {
    const rows = getRows(client);
    const scanningCount = rows.filter((r) => r.status === "scanning").length;
    const doneCount = rows.length - scanningCount;
    const scanningClass = scanningCount > 0 ? " is-scanning" : "";
    const loadingText = "AI 正在識別收據…";
    const loadingSub = scanningCount > 0 ? ("已完成 " + doneCount + " / " + rows.length + " 份") : "";
    const iconSvg =
      '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>' +
      '<polyline points="17 8 12 3 7 8"/>' +
      '<line x1="12" y1="3" x2="12" y2="15"/></svg>';
    if (compact) {
      return (
        '<div class="jb-bill-dz compact' + scanningClass + '" id="jbBillDropZone" role="button" tabindex="0">' +
        '<div class="jb-bill-dz-idle" style="display:flex;align-items:center;justify-content:space-between;gap:14px;width:100%">' +
        '<div style="display:flex;align-items:center;gap:12px;min-width:0">' +
        '<div class="jb-bill-dz-icon">' + iconSvg + '</div>' +
        '<div style="min-width:0">' +
        '<div class="jb-bill-dz-title">AI 收據識別 — 拖放一張或多張收據 / 賬單圖片至此</div>' +
        '</div></div>' +
        '<div class="jb-bill-dz-actions">' +
        '<button type="button" class="btn primary small" id="jbBillPickFilesBtn">選擇收據檔案</button>' +
        '</div></div>' +
        '<div class="jb-bill-dz-loading" id="jbBillLoadingState">' +
        '<div class="jb-bill-spinner" aria-hidden="true"></div>' +
        '<div><div class="jb-bill-loading-text">' + loadingText + '</div><div class="jb-bill-loading-sub" id="jbBillLoadingSub">' + esc(loadingSub) + '</div></div>' +
        '</div>' +
        '<input type="file" id="jbBillFileInput" multiple accept="image/*,.pdf" hidden>' +
        '</div>'
      );
    }
    return (
      '<div class="ios-card" style="padding:18px">' +
      '<div class="jb-bill-dz' + scanningClass + '" id="jbBillDropZone" role="button" tabindex="0">' +
      '<div class="jb-bill-dz-idle">' +
      '<div class="jb-bill-dz-icon">' + iconSvg + '</div>' +
      '<h3 class="jb-bill-dz-title" style="margin-bottom:14px">拖放收據或供應商賬單至此進行 AI 識別</h3>' +
      '<div class="jb-bill-dz-actions">' +
      '<button type="button" class="btn primary" id="jbBillPickFilesBtn">選擇收據檔案（可多選）</button>' +
      '<button type="button" class="btn" data-jump="new_bill">手動新增賬單 (New bill)</button>' +
      '</div></div>' +
      '<div class="jb-bill-dz-loading" id="jbBillLoadingState">' +
      '<div class="jb-bill-spinner" aria-hidden="true"></div>' +
      '<div class="jb-bill-loading-text">' + loadingText + '</div>' +
      '<div class="jb-bill-loading-sub" id="jbBillLoadingSub">' + esc(loadingSub) + '</div>' +
      '</div>' +
      '<input type="file" id="jbBillFileInput" multiple accept="image/*,.pdf" hidden>' +
      '</div></div>'
    );
  }

  function renderScanTableHtml(client, accounts) {
    const rows = getRows(client);
    if (!rows.length) return "";
    const scanningCount = rows.filter((r) => r.status === "scanning").length;
    if (scanningCount > 0) return "";
    const readyRows = rows.filter((r) => r.status !== "scanning" && r.status !== "saved");
    const acctOpts = (selected) => {
      const list = Array.isArray(accounts) && accounts.length ? accounts : [{ code: "5300", name: "General Expenses" }];
      const hasSel = list.some((a) => String(a.code) === String(selected));
      let html = hasSel ? "" : '<option value="' + esc(selected || "5300") + '" selected>' + esc(selected || "5300") + '</option>';
      html += list.map((a) =>
        '<option value="' + esc(a.code) + '"' + (String(a.code) === String(selected) ? " selected" : "") + '>' +
        esc(a.code + " · " + a.name) + '</option>'
      ).join("");
      return html;
    };
    const statusBadge = (r) => {
      if (r.status === "scanning") return '<span class="jb-bill-scan-st scanning">⏳ AI Vision 識別中…</span>';
      if (r.status === "saved") return '<span class="jb-bill-scan-st saved">✓ 已建立 ' + esc(r.created_number || "") + '</span>';
      if (r.status === "error") return '<span class="jb-bill-scan-st error" title="' + esc(r.error || "") + '">⚠️ 識別失敗' + (r.error ? "：" + esc(String(r.error).slice(0, 60)) : "（可手動填寫）") + '</span>';
      if (!Number(r.amount) || Number(r.amount) <= 0) return '<span class="jb-bill-scan-st warn">⚠️ 請確認金額</span>';
      return '<span class="jb-bill-scan-st ready">✓ 已識別' + (r.engine ? " · " + esc(r.engine.replace(/^openmausbot_codex:/, "")) : "") + '</span>';
    };
    return (
      '<div class="jb-bill-scan-card" id="jbBillScanCard">' +
      '<div class="jb-bill-scan-head">' +
      '<div><h3>AI 收據識別清單（可直接編輯）<span class="jb-bill-scan-meta">共 ' + rows.length + ' 份' +
      (scanningCount ? ' · 識別中 ' + scanningCount + ' 份' : '') + '</span></h3></div>' +
      '<div class="jb-bill-dz-actions">' +
      '<button type="button" class="btn primary small" id="jbBillSaveAllBtn"' + (readyRows.length ? '' : ' disabled') + '>一鍵建立全部草稿賬單 (' + readyRows.length + ')</button>' +
      '<button type="button" class="btn small" id="jbBillClearScanBtn">清空清單</button>' +
      '</div></div>' +
      '<div class="jb-bill-scan-tbl-wrap"><table class="jb-bill-scan-tbl">' +
      '<thead><tr>' +
      '<th>檔案 / 狀態</th>' +
      '<th>供應商 (Supplier)</th>' +
      '<th>日期 (Date)</th>' +
      '<th>單號 (Ref)</th>' +
      '<th>說明 (Description)</th>' +
      '<th>費用科目 (Account)</th>' +
      '<th>金額 (Amount)</th>' +
      '<th>操作</th>' +
      '</tr></thead><tbody>' +
      rows.map((r) => {
        const disabled = r.status === "scanning" || r.status === "saved" ? " disabled" : "";
        const fileLink = r.file_id
          ? '<a class="jb-bill-scan-fname" href="/books/files/' + encodeURIComponent(r.file_id) + '?client=' + encodeURIComponent(client) + '" target="_blank" rel="noopener" title="' + esc(r.file_name) + '">' + esc(r.file_name) + '</a>'
          : '<span class="jb-bill-scan-fname" title="' + esc(r.file_name) + '">' + esc(r.file_name) + '</span>';
        return (
          '<tr data-scan-row="' + esc(r.uid) + '">' +
          '<td><div class="jb-bill-scan-file">' + fileLink + statusBadge(r) + '</div></td>' +
          '<td><input type="text" data-scan-field="supplier" value="' + esc(r.supplier || "") + '" placeholder="供應商 / 商戶名稱"' + disabled + '></td>' +
          '<td><input type="date" lang="en-CA" data-scan-field="date" value="' + esc(r.date || "") + '"' + disabled + '></td>' +
          '<td><input type="text" data-scan-field="bill_no" value="' + esc(r.bill_no || "") + '" placeholder="收據/單號"' + disabled + '></td>' +
          '<td><input type="text" data-scan-field="description" value="' + esc(r.description || "") + '" placeholder="費用項目說明"' + disabled + '></td>' +
          '<td><select data-scan-field="account"' + disabled + '>' + acctOpts(r.account) + '</select></td>' +
          '<td><div class="jb-bill-amt-wrap"><span class="jb-bill-amt-cur">' + esc(r.currency || "HKD") + '</span>' +
          '<input type="number" step="0.01" min="0" data-scan-field="amount" value="' + esc(r.amount != null && r.amount !== "" ? r.amount : "") + '" placeholder="0.00"' + disabled + '></div></td>' +
          '<td><div class="jb-bill-scan-acts">' +
          (r.status === "saved"
            ? '<span style="font-size:12px;color:#15803d;font-weight:600">已入草稿</span>'
            : '<button type="button" class="btn small primary" data-scan-save="' + esc(r.uid) + '"' + (r.status === "scanning" ? " disabled" : "") + '>建立草稿</button>') +
          '<button type="button" class="btn small" data-scan-remove="' + esc(r.uid) + '" title="移除此列">✕</button>' +
          '</div></td></tr>'
        );
      }).join("") +
      '</tbody></table></div></div>'
    );
  }

  window.jbRenderBillsScannerSection = function (client, hasExistingBills) {
    ensureBillScannerStyles();
    const accounts = __acctCache[String(client || "")] || [{ code: "5300", name: "General Expenses" }];
    return (
      renderDropZoneHtml(Boolean(hasExistingBills), client) +
      '<div id="jbBillScanSlot">' + renderScanTableHtml(client, accounts) + '</div>'
    );
  };

  window.jbMountBillsScanner = function (client, onBillsCreated) {
    ensureBillScannerStyles();
    const dz = document.getElementById("jbBillDropZone");
    const fileInput = document.getElementById("jbBillFileInput");
    const pickBtn = document.getElementById("jbBillPickFilesBtn");
    const slot = document.getElementById("jbBillScanSlot");
    if (!dz || !slot) return;

    let accounts = __acctCache[String(client || "")] || null;
    const syncDropZoneSpinner = () => {
      const liveDz = document.getElementById("jbBillDropZone");
      if (!liveDz) return;
      const rows = getRows(client);
      const scanningCount = rows.filter((r) => r.status === "scanning").length;
      const doneCount = rows.length - scanningCount;
      liveDz.classList.toggle("is-scanning", scanningCount > 0);
      const subEl = document.getElementById("jbBillLoadingSub");
      if (subEl) {
        subEl.textContent = scanningCount > 0 ? ("已完成 " + doneCount + " / " + rows.length + " 份") : "";
      }
    };
    const refreshSlot = () => {
      syncDropZoneSpinner();
      const liveSlot = document.getElementById("jbBillScanSlot");
      if (!liveSlot) return;
      liveSlot.innerHTML = renderScanTableHtml(client, accounts || [{ code: "5300", name: "General Expenses" }]);
      bindSlotEvents(liveSlot);
    };

    loadExpenseAccounts(client).then((list) => {
      accounts = list;
      if (getRows(client).length) refreshSlot();
    });

    async function enqueueFiles(fileList) {
      const files = Array.from(fileList || []).filter((f) => f && f.size > 0);
      if (!files.length) return;
      const rows = getRows(client);
      const today = new Date().toISOString().slice(0, 10);
      const queue = [];
      for (const file of files) {
        const uid = "scan_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
        const row = {
          uid,
          file,
          file_id: "",
          file_name: file.name || "receipt",
          status: "scanning",
          supplier: "",
          date: today,
          bill_no: "",
          description: "",
          account: accounts?.[0]?.code || "5300",
          currency: "HKD",
          amount: "",
          engine: "",
          error: "",
        };
        rows.push(row);
        queue.push(row);
      }
      refreshSlot();

      // Stream files through Vision LLM with concurrency = 2
      let idx = 0;
      const worker = async () => {
        while (idx < queue.length) {
          const row = queue[idx++];
          try {
            const resp = await fetch(
              "/books/bills/scan-receipt?client=" + encodeURIComponent(client) + "&name=" + encodeURIComponent(row.file_name),
              {
                method: "POST",
                headers: { "Content-Type": row.file.type || "application/octet-stream" },
                body: row.file,
              }
            );
            const data = await resp.json().catch(() => ({}));
            if (!resp.ok || !data.ok) {
              throw new Error(data.error || ("HTTP " + resp.status));
            }
            const ex = data.extracted || {};
            row.file_id = data.file_id || "";
            row.engine = data.engine || "";
            row.supplier = ex.supplier || row.supplier;
            row.date = ex.date || row.date;
            row.bill_no = ex.bill_no || "";
            row.description = ex.description || "";
            row.account = ex.account || row.account;
            row.currency = ex.currency || "HKD";
            row.amount = ex.amount != null ? ex.amount : "";
            row.status = "ready";
            row.error = data.warning || "";
          } catch (err) {
            row.status = "error";
            row.error = err?.message || String(err);
          }
          refreshSlot();
        }
      };
      await Promise.all([worker(), worker()]);
    }

    async function saveRows(targetRows) {
      const valid = targetRows.filter((r) => r && r.status !== "scanning" && r.status !== "saved");
      if (!valid.length) return;
      const bad = valid.find((r) => !Number(r.amount) || Number(r.amount) <= 0);
      if (bad) {
        if (typeof toast === "function") toast("請為「" + bad.file_name + "」輸入大於 0 的金額", "error");
        return;
      }
      try {
        const resp = await fetch("/books/bills/batch-create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            client,
            items: valid.map((r) => ({
              file_id: r.file_id || null,
              supplier: r.supplier,
              date: r.date,
              bill_no: r.bill_no,
              description: r.description,
              account: r.account,
              currency: r.currency,
              amount: Number(r.amount),
            })),
          }),
        });
        const res = await resp.json().catch(() => ({}));
        if (!resp.ok || !res.ok) throw new Error(res.error || ("HTTP " + resp.status));
        const created = Array.isArray(res?.bills) ? res.bills : [];
        const createdByIdx = new Map(created.map((b) => [b.index, b]));
        const allRows = getRows(client);
        valid.forEach((r, i) => {
          const hit = createdByIdx.get(i);
          if (hit) {
            r.status = "saved";
            r.created_number = hit.number;
            const pos = allRows.indexOf(r);
            if (pos >= 0) allRows.splice(pos, 1);
          }
        });
        if (typeof toast === "function") {
          toast("已建立 " + (res?.created_count || created.length) + " 張草稿賬單並附上原始收據");
        }
        refreshSlot();
        if (typeof onBillsCreated === "function") onBillsCreated();
      } catch (err) {
        if (typeof toast === "function") toast(err?.message || "建立賬單失敗", "error");
      }
    }

    function bindSlotEvents(container) {
      container.querySelectorAll("tr[data-scan-row]").forEach((tr) => {
        const uid = tr.getAttribute("data-scan-row");
        const row = getRows(client).find((r) => r.uid === uid);
        if (!row) return;
        tr.querySelectorAll("[data-scan-field]").forEach((el) => {
          const field = el.getAttribute("data-scan-field");
          const handler = () => {
            row[field] = el.value;
          };
          el.addEventListener("input", handler);
          el.addEventListener("change", handler);
        });
        tr.querySelector("[data-scan-save]")?.addEventListener("click", () => saveRows([row]));
        tr.querySelector("[data-scan-remove]")?.addEventListener("click", () => {
          const list = getRows(client);
          const pos = list.findIndex((r) => r.uid === uid);
          if (pos >= 0) list.splice(pos, 1);
          refreshSlot();
        });
      });
      container.querySelector("#jbBillSaveAllBtn")?.addEventListener("click", () => {
        saveRows(getRows(client).slice());
      });
      container.querySelector("#jbBillClearScanBtn")?.addEventListener("click", () => {
        const list = getRows(client);
        list.length = 0;
        refreshSlot();
      });
    }

    bindSlotEvents(slot);

    pickBtn?.addEventListener("click", (ev) => {
      ev.stopPropagation();
      fileInput?.click();
    });
    dz.addEventListener("click", (ev) => {
      if (ev.target.closest("button, a, input")) return;
      fileInput?.click();
    });
    dz.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        fileInput?.click();
      }
    });
    fileInput?.addEventListener("change", () => {
      if (fileInput.files?.length) enqueueFiles(fileInput.files);
      fileInput.value = "";
    });
    dz.addEventListener("dragover", (ev) => {
      ev.preventDefault();
      dz.classList.add("dragover");
    });
    dz.addEventListener("dragleave", (ev) => {
      if (!dz.contains(ev.relatedTarget)) dz.classList.remove("dragover");
    });
    dz.addEventListener("drop", (ev) => {
      ev.preventDefault();
      dz.classList.remove("dragover");
      if (ev.dataTransfer?.files?.length) {
        enqueueFiles(ev.dataTransfer.files);
      }
    });
  };
})();
