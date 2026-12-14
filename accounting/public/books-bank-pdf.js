// Bank Statement PDF -> Bank Reconciliation Importer modal (bilingual zh-HK / EN)
(function () {
  const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const isTc = () => typeof language === "undefined" || language !== "en";
  const L = (tc, en) => (isTc() ? tc : en);
  const fmtNum = (n) => (n === null || n === undefined || Number.isNaN(Number(n))) ? "—" : Number(n).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  async function openBankPdfImportDialog(client, bankCode, onImported) {
    let overlay = document.getElementById("jbBankPdfOverlay");
    if (overlay) overlay.remove();
    overlay = document.createElement("div");
    overlay.id = "jbBankPdfOverlay";
    overlay.className = "acct-dlg-bg";
    overlay.style.cssText = "position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:1200;display:flex;align-items:center;justify-content:center;padding:20px;";
    overlay.innerHTML =
      '<div class="acct-dlg" style="width:min(960px,96vw);max-height:90vh;overflow:auto;background:var(--card,#fff);border-radius:14px;padding:20px 22px;box-shadow:0 20px 60px rgba(0,0,0,.22)">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px">' +
          '<div><h3 style="margin:0;font-size:18px">' + esc(L("匯入銀行 PDF 對帳單", "Import Bank Statement PDF")) + '</h3>' +
          '<p class="muted" style="margin:3px 0 0;font-size:13px">' + esc(L("自動抽取香港銀行月結單交易並核對「期初 + 存入 − 提取 = 期末」結餘。", "Extracts HK bank statement rows and verifies Opening + In − Out = Closing before importing.")) + '</p></div>' +
          '<button type="button" class="btn small" data-close-pdf-dlg>' + esc(L("關閉", "Close")) + '</button>' +
        '</div>' +
        '<div style="display:flex;gap:8px;margin-bottom:12px;">' +
          '<button type="button" class="btn small primary" id="jbBankPdfTabSingle">' + esc(L("單份解析 (Single PDF)", "Single PDF")) + '</button>' +
          '<button type="button" class="btn small" id="jbBankPdfTabBatch">' + esc(L("批量匯入多份 PDF (12 個月)", "Batch Import Multiple PDFs")) + '</button>' +
        '</div>' +
        '<div id="jbBankPdfSinglePane">' +
          '<div style="display:grid;grid-template-columns:1fr auto 1fr;gap:12px;align-items:end;padding:12px;border:1px solid var(--line);border-radius:10px;background:color-mix(in srgb,var(--ink) 1.5%,var(--card))">' +
            '<label style="font-size:12px;color:var(--muted)">' + esc(L("選擇已上載的 PDF 檔案", "Choose uploaded PDF file")) +
              '<select id="jbBankPdfFileSel" style="display:block;width:100%;margin-top:4px;height:36px"><option value="">' + esc(L("載入中…", "Loading…")) + '</option></select>' +
            '</label>' +
            '<button type="button" class="btn primary" id="jbBankPdfParseBtn">' + esc(L("解析對帳單", "Parse PDF")) + '</button>' +
            '<label style="font-size:12px;color:var(--muted)">' + esc(L("或直接上載新 PDF（自動存檔至客戶檔案）", "Or upload a new PDF directly")) +
              '<input type="file" id="jbBankPdfUpload" accept=".pdf,application/pdf" style="display:block;width:100%;margin-top:4px">' +
            '</label>' +
          '</div>' +
          '<div id="jbBankPdfResult" style="margin-top:14px"></div>' +
        '</div>' +
        '<div id="jbBankPdfBatchPane" hidden>' +
          '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:end;padding:12px;border:1px solid var(--line);border-radius:10px;background:color-mix(in srgb,var(--ink) 1.5%,var(--card));margin-bottom:10px">' +
            '<label style="font-size:12px;color:var(--muted);min-width:190px;">' + esc(L("子賬戶篩選（多賬戶結單適用）", "Sub-account filter")) +
              '<select id="jbBankBatchSec" style="display:block;width:100%;margin-top:4px;height:34px">' +
                '<option value="all">' + esc(L("全部子賬戶", "All sub-accounts")) + '</option>' +
                '<option value="current"' + (String(bankCode) === "1010" ? " selected" : "") + '>' + esc(L("僅往來賬戶 (Current)", "Current account only")) + '</option>' +
                '<option value="savings"' + (String(bankCode) === "1020" ? " selected" : "") + '>' + esc(L("僅儲蓄賬戶 (Savings)", "Savings account only")) + '</option>' +
              '</select>' +
            '</label>' +
            '<label style="font-size:12px;color:var(--muted);flex:1;min-width:220px;">' + esc(L("一次上載多份月結單 PDF（可選取全部 12 個月）", "Upload multiple PDFs at once (e.g. all 12 months)")) +
              '<input type="file" id="jbBankBatchUpload" accept=".pdf,application/pdf" multiple style="display:block;width:100%;margin-top:4px">' +
            '</label>' +
            '<button type="button" class="btn primary" id="jbBankBatchRunBtn">' + esc(L("批量解析並匯入已選 PDF", "Batch Parse & Import")) + '</button>' +
          '</div>' +
          '<div id="jbBankBatchList" style="max-height:240px;overflow:auto;border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin-bottom:10px"></div>' +
          '<div id="jbBankBatchResult"></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);

    const close = () => overlay.remove();
    overlay.addEventListener("click", (e) => { if (e.target === overlay || e.target.closest("[data-close-pdf-dlg]")) close(); });

    const sel = overlay.querySelector("#jbBankPdfFileSel");
    const resBox = overlay.querySelector("#jbBankPdfResult");
    const batchListEl = overlay.querySelector("#jbBankBatchList");
    const batchResEl = overlay.querySelector("#jbBankBatchResult");
    let currentParsed = null;
    let activeSectionIdx = null;
    let clientPdfsCache = [];

    const tabSingle = overlay.querySelector("#jbBankPdfTabSingle");
    const tabBatch = overlay.querySelector("#jbBankPdfTabBatch");
    const singlePane = overlay.querySelector("#jbBankPdfSinglePane");
    const batchPane = overlay.querySelector("#jbBankPdfBatchPane");
    const setMode = (mode) => {
      const isBatch = mode === "batch";
      singlePane.hidden = isBatch;
      batchPane.hidden = !isBatch;
      tabSingle.classList.toggle("primary", !isBatch);
      tabBatch.classList.toggle("primary", isBatch);
    };
    tabSingle.addEventListener("click", () => setMode("single"));
    tabBatch.addEventListener("click", () => setMode("batch"));

    function looksLikeBankPdf(name) {
      return /(hsbc|hang\s*seng|bochk|scb|dbs|airwallex|bank|statement|月結單|對帳單|^\d{4}[-_](0?[1-9]|1[0-2])\b)/i.test(String(name || ""));
    }

    function renderBatchList() {
      if (!batchListEl) return;
      if (!clientPdfsCache.length) {
        batchListEl.innerHTML = '<p class="muted" style="margin:8px 0">' + esc(L("尚未上載任何 PDF 檔案。請於上方一次選取多份月結單 PDF 上載。", "No PDFs uploaded yet. Upload multiple bank statement PDFs above.")) + '</p>';
        return;
      }
      batchListEl.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;padding-bottom:6px;border-bottom:1px solid var(--line)">' +
          '<label style="font-size:12.5px;font-weight:600;display:inline-flex;align-items:center;gap:6px"><input type="checkbox" id="jbBatchAllCb"> ' + esc(L("全選 / 取消全選", "Select all / none")) + '</label>' +
          '<span class="muted" style="font-size:12px">' + esc(L("系統已自動勾選疑似銀行月結單 PDF", "Likely bank statements are pre-checked")) + '</span>' +
        '</div>' +
        clientPdfsCache.map((f) => {
          const checked = looksLikeBankPdf(f.name) ? " checked" : "";
          return '<label style="display:flex;align-items:center;gap:8px;padding:5px 2px;font-size:13px;cursor:pointer;">' +
            '<input type="checkbox" class="jb-batch-fid" value="' + esc(f.id) + '"' + checked + '>' +
            '<span>' + esc(f.name) + '</span>' +
          '</label>';
        }).join("");
      const allCb = batchListEl.querySelector("#jbBatchAllCb");
      allCb?.addEventListener("change", () => {
        batchListEl.querySelectorAll(".jb-batch-fid").forEach((c) => { c.checked = allCb.checked; });
      });
    }

    async function loadClientPdfs(selectId) {
      try {
        const r = await fetch("/books/files?client=" + encodeURIComponent(client));
        const d = await r.json();
        const rawFiles = Array.isArray(d) ? d : (d.files || []);
        const pdfs = rawFiles.filter((f) => String(f.mime || "").toLowerCase() === "application/pdf" || String(f.name || "").toLowerCase().endsWith(".pdf"));
        clientPdfsCache = pdfs;
        if (!pdfs.length) {
          sel.innerHTML = '<option value="">' + esc(L("此客戶尚未上載 PDF — 請於右側直接上載", "No PDFs uploaded yet — upload on the right")) + '</option>';
        } else {
          sel.innerHTML = '<option value="">' + esc(L("— 請選擇 PDF —", "— Select a PDF —")) + '</option>' +
            pdfs.map((f) => '<option value="' + esc(f.id) + '">' + esc(f.name) + '</option>').join("");
          if (selectId) sel.value = selectId;
        }
        renderBatchList();
      } catch (e) {
        sel.innerHTML = '<option value="">' + esc(e.message || "Error") + '</option>';
      }
    }

    function renderParsed(data) {
      currentParsed = data;
      const secs = Array.isArray(data.sections) ? data.sections : [];
      if (secs.length > 1 && activeSectionIdx === null) activeSectionIdx = 0;
      const view = (secs.length > 1 && activeSectionIdx >= 0 && secs[activeSectionIdx]) ? secs[activeSectionIdx] : data;

      const secTabs = secs.length > 1
        ? '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 6px">' +
            secs.map((s, idx) =>
              '<button type="button" class="btn small' + (activeSectionIdx === idx ? ' primary' : '') + '" data-pdf-sec="' + idx + '">' +
                esc(s.name) + ' (' + (s.lines || []).length + (s.balanced === true ? ' ✓' : '') + ')' +
              '</button>'
            ).join("") +
            '<button type="button" class="btn small' + (activeSectionIdx === -1 ? ' primary' : '') + '" data-pdf-sec="-1">' +
              esc(L("全部子賬戶", "All sub-accounts")) + ' (' + (data.lines || []).length + ')' +
            '</button>' +
          '</div>'
        : "";

      const badge = view.balanced === true
        ? '<span class="review-status-pill approved">' + esc(L("結餘核對一致 ✓", "Balanced ✓")) + '</span>'
        : view.balanced === false
          ? '<span class="review-status-pill pending">' + esc(L("結餘差異: ", "Variance: ")) + esc(fmtNum(view.variance)) + '</span>'
          : '<span class="review-status-pill reviewed">' + esc(L("未檢出期初/期末結餘", "Opening/Closing not detected")) + '</span>';

      const kpis =
        '<div class="kpis" style="margin:10px 0">' +
          '<div class="kpi"><div class="label">' + esc(L("銀行 / 幣種", "Bank / Currency")) + '</div><div class="val" style="font-size:15px">' + esc((data.bank_name || L("一般銀行", "Bank")) + " (" + (view.currency || data.currency || "HKD") + ")") + '</div></div>' +
          '<div class="kpi"><div class="label">' + esc(L("期初結餘 (B/F)", "Opening (B/F)")) + '</div><div class="val" style="font-size:16px">' + esc(fmtNum(view.opening_balance)) + '</div></div>' +
          '<div class="kpi"><div class="label">' + esc(L("存入總額", "Total In")) + '</div><div class="val ok" style="font-size:16px">+' + esc(fmtNum(view.total_in)) + '</div></div>' +
          '<div class="kpi"><div class="label">' + esc(L("提取總額", "Total Out")) + '</div><div class="val bad" style="font-size:16px">-' + esc(fmtNum(view.total_out)) + '</div></div>' +
          '<div class="kpi"><div class="label">' + esc(L("期末結餘 (C/F)", "Closing (C/F)")) + '</div><div class="val" style="font-size:16px">' + esc(fmtNum(view.closing_balance)) + '</div></div>' +
        '</div>';

      const warns = (view.warnings || []).length
        ? '<div style="margin:8px 0;padding:8px 12px;border-radius:8px;background:#fef3c7;color:#92400e;font-size:12px">' +
            view.warnings.map((w) => '<div>• ' + esc(w) + '</div>').join("") + '</div>'
        : "";

      const rows = (view.lines || []).map((l, idx) =>
        '<tr>' +
          '<td><input type="checkbox" data-pdf-row="' + idx + '" checked></td>' +
          '<td><input type="date" data-f="date" data-i="' + idx + '" value="' + esc(l.date) + '" style="width:130px;padding:4px 6px"></td>' +
          '<td><input type="text" data-f="description" data-i="' + idx + '" value="' + esc(l.description) + '" style="width:100%;min-width:200px;padding:4px 6px"></td>' +
          '<td><input type="text" data-f="reference" data-i="' + idx + '" value="' + esc(l.reference || "") + '" style="width:95px;padding:4px 6px"></td>' +
          '<td class="num"><input type="number" step="0.01" data-f="money_in" data-i="' + idx + '" value="' + (l.money_in ? esc(l.money_in) : "") + '" style="width:95px;text-align:right;padding:4px 6px"></td>' +
          '<td class="num"><input type="number" step="0.01" data-f="money_out" data-i="' + idx + '" value="' + (l.money_out ? esc(l.money_out) : "") + '" style="width:95px;text-align:right;padding:4px 6px"></td>' +
        '</tr>'
      ).join("");

      resBox.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
            '<strong>' + esc(data.filename || "") + '</strong>' +
            badge +
            (data.ocr_used ? '<span class="review-status-pill reviewed">OCR 300 DPI</span>' : '') +
            (data.period ? '<span class="muted" style="font-size:12px">' + esc(data.period) + '</span>' : '') +
          '</div>' +
          ((view.lines || []).length
            ? '<button type="button" class="btn primary" id="jbBankPdfImportBtn">' + esc(L("匯入已選交易至銀行對帳 (", "Import selected lines (")) + view.lines.length + ')</button>'
            : '') +
        '</div>' +
        secTabs + kpis + warns +
        ((view.lines || []).length
          ? '<div class="ios-table-wrap" style="max-height:360px;overflow:auto;margin-top:8px"><table><thead><tr>' +
              '<th><input type="checkbox" id="jbBankPdfAll" checked></th>' +
              '<th>' + esc(L("日期", "Date")) + '</th>' +
              '<th>' + esc(L("摘要", "Description")) + '</th>' +
              '<th>' + esc(L("參考編號", "Ref")) + '</th>' +
              '<th class="num">' + esc(L("存入", "Money in")) + '</th>' +
              '<th class="num">' + esc(L("提取", "Money out")) + '</th>' +
            '</tr></thead><tbody>' + rows + '</tbody></table></div>'
          : '<p class="muted">' + esc(L("未能從此 PDF 抽取交易行。", "No transaction rows extracted from this PDF.")) + '</p>');

      resBox.querySelectorAll("[data-pdf-sec]").forEach((b) => {
        b.addEventListener("click", () => {
          activeSectionIdx = Number(b.dataset.pdfSec);
          renderParsed(currentParsed);
        });
      });

      const allCb = resBox.querySelector("#jbBankPdfAll");
      if (allCb) {
        allCb.addEventListener("change", () => {
          resBox.querySelectorAll("[data-pdf-row]").forEach((cb) => { cb.checked = allCb.checked; });
        });
      }
      const impBtn = resBox.querySelector("#jbBankPdfImportBtn");
      if (impBtn) {
        impBtn.addEventListener("click", async () => {
          const selected = [];
          resBox.querySelectorAll("[data-pdf-row]").forEach((cb) => {
            if (!cb.checked) return;
            const i = cb.dataset.pdfRow;
            const get = (f) => resBox.querySelector('[data-f="' + f + '"][data-i="' + i + '"]')?.value || "";
            const mi = Number(get("money_in") || 0);
            const mo = Number(get("money_out") || 0);
            if (!get("date") || (!mi && !mo)) return;
            selected.push({ date: get("date"), description: get("description"), reference: get("reference"), money_in: mi || undefined, money_out: mo || undefined });
          });
          if (!selected.length) { if (typeof showNotice === "function") showNotice(L("請至少勾選一筆有效交易", "Select at least one valid line"), false); return; }
          impBtn.disabled = true;
          try {
            const r = await fetch("/books/bank-statement/import", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ client, bank_account: bankCode, lines: selected, file_id: currentParsed?.file_id, filename: currentParsed?.filename }),
            });
            const d = await r.json();
            if (!r.ok) throw Error(d.error || "Import failed");
            if (typeof showNotice === "function") {
              showNotice(L("已匯入 " + d.added + " 筆銀行交易（跳過重複 " + (d.skipped_duplicates || 0) + " 筆）", "Imported " + d.added + " statement line(s) (" + (d.skipped_duplicates || 0) + " duplicates skipped)"), true);
            }
            close();
            if (typeof onImported === "function") onImported();
          } catch (e) {
            if (typeof showNotice === "function") showNotice(e.message || String(e), false);
            impBtn.disabled = false;
          }
        });
      }
    }

    async function parseFileId(fileId) {
      if (!fileId) return;
      activeSectionIdx = null;
      resBox.innerHTML = '<p class="muted">' + esc(L("正在解析 PDF 並核對期初／期末結餘（掃描件會自動啟用 300-DPI OCR）…", "Parsing PDF & verifying Opening/Closing balance (auto 300-DPI OCR for scans)…")) + '</p>';
      try {
        const r = await fetch("/books/bank-statement/parse", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ client, file_id: fileId }),
        });
        const d = await r.json();
        if (!r.ok) throw Error(d.error || "Parse failed");
        renderParsed(d);
      } catch (e) {
        resBox.innerHTML = '<p class="bad">' + esc(e.message || String(e)) + '</p>';
      }
    }

    overlay.querySelector("#jbBankPdfParseBtn").addEventListener("click", () => parseFileId(sel.value));
    overlay.querySelector("#jbBankPdfUpload").addEventListener("change", async (ev) => {
      const f = ev.target.files?.[0];
      if (!f) return;
      resBox.innerHTML = '<p class="muted">' + esc(L("正在上載並解析 ", "Uploading & parsing ")) + esc(f.name) + '…</p>';
      try {
        const ur = await fetch("/books/files?client=" + encodeURIComponent(client) + "&name=" + encodeURIComponent(f.name), {
          method: "POST",
          headers: { "content-type": f.type || "application/pdf" },
          body: f,
        });
        const ud = await ur.json();
        if (!ur.ok) throw Error(ud.error || "Upload failed");
        await loadClientPdfs(ud.id);
        await parseFileId(ud.id);
      } catch (e) {
        resBox.innerHTML = '<p class="bad">' + esc(e.message || String(e)) + '</p>';
      }
    });

    overlay.querySelector("#jbBankBatchUpload")?.addEventListener("change", async (ev) => {
      const files = [...(ev.target.files || [])];
      if (!files.length) return;
      batchResEl.innerHTML = '<p class="muted">' + esc(L(`正在上載 ${files.length} 份 PDF…`, `Uploading ${files.length} PDF(s)…`)) + '</p>';
      try {
        for (const f of files) {
          const ur = await fetch("/books/files?client=" + encodeURIComponent(client) + "&name=" + encodeURIComponent(f.name), {
            method: "POST",
            headers: { "content-type": f.type || "application/pdf" },
            body: f,
          });
          const ud = await ur.json();
          if (!ur.ok) throw Error(ud.error || `Upload failed: ${f.name}`);
        }
        await loadClientPdfs();
        batchResEl.innerHTML = '<p style="color:#15803d;font-size:13px">' + esc(L(`已上載 ${files.length} 份 PDF，請點擊「批量解析並匯入已選 PDF」。`, `Uploaded ${files.length} PDF(s). Click "Batch Parse & Import" to import.`)) + '</p>';
      } catch (e) {
        batchResEl.innerHTML = '<p class="bad">' + esc(e.message || String(e)) + '</p>';
      }
    });

    overlay.querySelector("#jbBankBatchRunBtn")?.addEventListener("click", async () => {
      const ids = [...batchListEl.querySelectorAll(".jb-batch-fid:checked")].map((c) => c.value);
      if (!ids.length) {
        batchResEl.innerHTML = '<p class="bad">' + esc(L("請至少勾選一份 PDF 檔案。", "Select at least one PDF file.")) + '</p>';
        return;
      }
      const secFilter = overlay.querySelector("#jbBankBatchSec")?.value || "all";
      const runBtn = overlay.querySelector("#jbBankBatchRunBtn");
      runBtn.disabled = true;
      batchResEl.innerHTML = '<p class="muted">' + esc(L(`正在批量解析並匯入 ${ids.length} 份 PDF（自動跳過重複交易）…`, `Batch parsing & importing ${ids.length} PDF(s) (skipping duplicates)…`)) + '</p>';
      try {
        const r = await fetch("/books/bank-statement/batch-import", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ client, bank_account: bankCode, file_ids: ids, section_filter: secFilter }),
        });
        const d = await r.json();
        if (!r.ok) throw Error(d.error || "Batch import failed");
        const rows = (d.results || []).map((x) =>
          '<tr><td>' + esc(x.file_name) + '</td><td class="num">' + (x.lines_found || 0) + '</td><td class="num" style="color:#15803d;font-weight:600">' + (x.added || 0) + '</td><td class="num">' + (x.skipped_duplicates || 0) + '</td><td>' +
          (x.error ? '<span class="bad">' + esc(x.error) + '</span>' : x.note ? '<span class="muted">' + esc(x.note) + '</span>' : '<span style="color:#15803d">✓</span>') + '</td></tr>'
        ).join("");
        batchResEl.innerHTML =
          '<div style="margin-bottom:8px;font-weight:600;color:#15803d">' + esc(L(`批量完成：已匯入 ${d.total_added} 筆新交易（跳過重複 ${d.total_skipped} 筆，共處理 ${d.files_processed} 份 PDF）`, `Done: imported ${d.total_added} new line(s) (${d.total_skipped} duplicates skipped across ${d.files_processed} PDF(s))`)) + '</div>' +
          '<div class="ios-table-wrap" style="max-height:200px;overflow:auto"><table><thead><tr><th>' + esc(L("檔案", "File")) + '</th><th class="num">' + esc(L("抽取筆數", "Parsed")) + '</th><th class="num">' + esc(L("新匯入", "Added")) + '</th><th class="num">' + esc(L("跳過重複", "Dupes")) + '</th><th>' + esc(L("狀態", "Status")) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
        if (typeof showNotice === "function") {
          showNotice(L(`已批量匯入 ${d.total_added} 筆銀行交易（跳過重複 ${d.total_skipped} 筆）`, `Batch imported ${d.total_added} line(s) (${d.total_skipped} skipped)`), true);
        }
        if (typeof onImported === "function") onImported();
      } catch (e) {
        batchResEl.innerHTML = '<p class="bad">' + esc(e.message || String(e)) + '</p>';
      } finally {
        runBtn.disabled = false;
      }
    });

    await loadClientPdfs();
  }

  window.jbOpenBankPdfImport = openBankPdfImportDialog;
})();
