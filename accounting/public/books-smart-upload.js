/* Two-Pane Smart Document Upload Modal (Left: 5 HK CPA Document Categories, Right: Drag & Drop + AI Auto-Classify)
 * Stores files in the exact same client_files & file_folders hierarchy as the Files module.
 */
(() => {
  const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const isTc = () => typeof language === "undefined" || language !== "en";
  const L = (tc, en) => (isTc() ? tc : en);

  const BUCKETS = [
    { key: "bank_cash", tc: "銀行及現金", en: "Bank & Cash", sub_tc: "12+1 個月銀行月結單、定期/貸款", sub_en: "12+1 mo bank statements, loans" },
    { key: "revenue", tc: "收入與應收", en: "Revenue & Receivables", sub_tc: "銷售發票、合約、收據", sub_en: "Sales invoices, contracts, receipts" },
    { key: "expenses_payroll", tc: "費用、應付及薪酬", en: "Expenses & Payroll", sub_tc: "租金/水電單、IR56B、MPF", sub_en: "Rent/utilities, IR56B, MPF" },
    { key: "prior_audit_tax", tc: "上年度審計及報稅", en: "Prior Audit & Tax", sub_tc: "上年度審計報告、BIR51、稅務計算表", sub_en: "Prior audited FS, BIR51, tax comp" },
    { key: "statutory", tc: "法定公司文件", en: "Statutory Documents", sub_tc: "BR、CI、NAR1、董事股東名單", sub_en: "BR, CI, NAR1, directors list" },
  ];

  const IGNORED_OS_FILES = new Set([".ds_store", "thumbs.db", "desktop.ini"]);
  function isIgnoredOsFile(name) {
    const lower = String(name || "").toLowerCase();
    return !lower || IGNORED_OS_FILES.has(lower) || lower.startsWith("._") || lower === "__macosx";
  }

  function readAllDirEntries(dirReader) {
    return new Promise((resolve) => {
      const all = [];
      const readBatch = () => {
        dirReader.readEntries(
          (batch) => {
            if (!batch || !batch.length) return resolve(all);
            all.push(...batch);
            readBatch();
          },
          () => resolve(all)
        );
      };
      readBatch();
    });
  }

  async function traverseEntry(entry, prefixPath, out) {
    if (!entry || isIgnoredOsFile(entry.name)) return;
    if (entry.isFile) {
      const file = await new Promise((resolve) => entry.file(resolve, () => resolve(null)));
      if (file && !isIgnoredOsFile(file.name)) {
        out.push({ file, subpath: prefixPath });
      }
      return;
    }
    if (entry.isDirectory) {
      const nextPrefix = prefixPath ? `${prefixPath}/${entry.name}` : entry.name;
      const children = await readAllDirEntries(entry.createReader());
      for (const child of children) {
        await traverseEntry(child, nextPrefix, out);
      }
    }
  }

  async function extractDroppedFiles(dataTransfer) {
    const out = [];
    const items = dataTransfer?.items ? [...dataTransfer.items] : [];
    const entries = items
      .map((it) => (typeof it.webkitGetAsEntry === "function" ? it.webkitGetAsEntry() : null))
      .filter(Boolean);
    if (entries.length) {
      for (const entry of entries) {
        await traverseEntry(entry, "", out);
      }
      return out;
    }
    const rawFiles = dataTransfer?.files ? [...dataTransfer.files] : [];
    for (const f of rawFiles) {
      if (isIgnoredOsFile(f.name)) continue;
      // Skip 0-byte directory stubs if browser didn't expose webkitGetAsEntry
      if (f.size === 0 && !f.type && !/\.[a-z0-9]{1,6}$/i.test(f.name)) continue;
      const rel = String(f.webkitRelativePath || "");
      const parts = rel ? rel.split("/").slice(0, -1).filter(Boolean) : [];
      out.push({ file: f, subpath: parts.join("/") });
    }
    return out;
  }

  window.jbExtractDroppedFiles = extractDroppedFiles;

  function ensureSmartUploadStyles() {
    if (document.getElementById("jb-su-styles")) return;
    const st = document.createElement("style");
    st.id = "jb-su-styles";
    st.textContent = `
      .jb-su-bg { position: fixed; inset: 0; background: rgba(15,23,42,.48); z-index: 1250; display: flex; align-items: center; justify-content: center; padding: 18px; overscroll-behavior: contain; }
      .jb-su-dlg { width: min(960px, 95vw); height: min(760px, 88vh); max-height: 88vh; background: var(--card, #fff); border-radius: 16px; box-shadow: 0 24px 64px rgba(15,23,42,.24); display: flex; flex-direction: column; overflow: hidden; }
      .jb-su-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 20px; border-bottom: 1px solid var(--border, #e5e7eb); flex-shrink: 0; }
      .jb-su-head h3 { margin: 0; font-size: 16.5px; font-weight: 700; }
      .jb-su-head p { margin: 2px 0 0; font-size: 12.5px; color: var(--muted, #64748b); }
      .jb-su-body { flex: 1; min-height: 0; display: grid; grid-template-columns: 270px minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); overflow: hidden; }
      @media (max-width: 720px) { .jb-su-body { grid-template-columns: 1fr; grid-template-rows: auto minmax(0, 1fr); overflow-y: auto; } }
      .jb-su-left { border-right: 1px solid var(--border, #e5e7eb); background: var(--bg-subtle, #f8fafc); padding: 12px; min-height: 0; height: 100%; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 6px; box-sizing: border-box; }
      .jb-su-cat { width: 100%; text-align: left; border: 1px solid transparent; background: transparent; border-radius: 11px; padding: 10px 11px; cursor: pointer; display: flex; flex-direction: column; gap: 3px; transition: background .15s, border-color .15s; color: var(--fg, #0f172a); }
      .jb-su-cat:hover { background: var(--card, #fff); border-color: var(--border, #e2e8f0); }
      .jb-su-cat.on { background: var(--card, #fff); border-color: var(--accent, #2563eb); box-shadow: 0 2px 8px rgba(37,99,235,.08); }
      .jb-su-cat-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 13px; font-weight: 600; }
      .jb-su-cat-sub { font-size: 11.5px; color: var(--muted, #64748b); line-height: 1.35; }
      .jb-su-cnt { font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 999px; background: #e2e8f0; color: #334155; }
      .jb-su-cnt.ok { background: #dcfce7; color: #15803d; }
      .jb-su-cnt.warn { background: #fef3c7; color: #b45309; }

      .jb-su-right { padding: 16px 18px; min-height: 0; height: 100%; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 12px; box-sizing: border-box; }
      .jb-su-drop { border: 2px dashed var(--border, #cbd5e1); border-radius: 14px; padding: 26px 18px; text-align: center; background: var(--bg-subtle, #f8fafc); transition: border-color .15s, background .15s; cursor: pointer; }
      .jb-su-drop.over { border-color: var(--accent, #2563eb); background: #eff6ff; }
      .jb-su-drop-title { font-size: 14.5px; font-weight: 700; color: var(--fg, #0f172a); margin-bottom: 4px; }
      .jb-su-drop-sub { font-size: 12.5px; color: var(--muted, #64748b); margin-bottom: 12px; }

      .jb-su-list { display: flex; flex-direction: column; gap: 8px; }
      .jb-su-item { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; border: 1px solid var(--border, #e5e7eb); border-radius: 10px; background: var(--card, #fff); flex-wrap: wrap; transition: border-color .15s, background .15s; }
      .jb-su-item.clickable:hover { border-color: var(--accent, #2563eb); background: color-mix(in srgb, var(--accent, #2563eb) 3%, var(--card, #fff)); }
      .jb-su-item-info { min-width: 0; flex: 1; }
      .jb-su-item-actions { display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; }
      .jb-su-del-btn { width: 30px; height: 30px; border-radius: 8px; border: 1px solid var(--border, #e2e8f0); background: transparent; color: var(--muted, #64748b); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: background .15s, color .15s, border-color .15s; padding: 0; }
      .jb-su-del-btn:hover { background: #fef2f2; color: #dc2626; border-color: #fecaca; }
      .jb-su-del-btn:disabled { opacity: .45; cursor: wait; }
      .jb-su-item-name { font-size: 13px; font-weight: 600; word-break: break-all; }
      .jb-su-file-btn { background: none; border: 0; padding: 0; margin: 0; font: inherit; font-size: 13px; font-weight: 600; color: var(--fg, #0f172a); cursor: pointer; text-align: left; word-break: break-all; }
      .jb-su-file-btn:hover { color: var(--accent, #2563eb); text-decoration: underline; }
      .jb-su-preview-bg { position: fixed; inset: 0; background: rgba(15,23,42,.62); z-index: 1350; display: flex; align-items: center; justify-content: center; padding: 18px; }
      .jb-su-preview-dlg { width: min(920px, 94vw); height: min(84vh, 780px); background: var(--card, #fff); border-radius: 16px; box-shadow: 0 24px 64px rgba(0,0,0,.3); display: flex; flex-direction: column; overflow: hidden; }
      .jb-su-preview-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 16px; border-bottom: 1px solid var(--border, #e5e7eb); }
      .jb-su-preview-body { flex: 1; overflow: auto; background: var(--bg-subtle, #f8fafc); display: flex; align-items: center; justify-content: center; }
      .jb-su-item-meta { font-size: 11.5px; color: var(--muted, #64748b); margin-top: 2px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .jb-su-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 20px; border-top: 1px solid var(--border, #e5e7eb); background: var(--card, #fff); }
    `;
    document.head.appendChild(st);
  }

  function openFilePreviewModal(fileId, fileName) {
    if (!fileId) return;
    document.getElementById("jbSuPreviewOverlay")?.remove();
    const pv = document.createElement("div");
    pv.id = "jbSuPreviewOverlay";
    pv.className = "jb-su-preview-bg";
    const lower = String(fileName || "").toLowerCase();
    const inlineUrl = `/books/files/${encodeURIComponent(fileId)}?inline=1`;
    const dlUrl = `/books/files/${encodeURIComponent(fileId)}`;

    let bodyHtml = "";
    if (lower.endsWith(".pdf")) {
      bodyHtml = `<iframe src="${esc(inlineUrl)}" title="${esc(fileName)}" style="width:100%;height:100%;border:0;background:#fff"></iframe>`;
    } else if (/\.(png|jpe?g|webp|gif)$/i.test(lower)) {
      bodyHtml = `<img src="${esc(inlineUrl)}" alt="${esc(fileName)}" style="max-width:100%;max-height:100%;object-fit:contain;padding:12px">`;
    } else if (/\.(txt|csv)$/i.test(lower)) {
      bodyHtml = `<pre id="jbSuPreviewText" style="width:100%;height:100%;margin:0;padding:16px;overflow:auto;font-size:12.5px;line-height:1.55;white-space:pre-wrap;background:#fff;color:#111827;box-sizing:border-box">${esc(L("正在載入檔案內容…", "Loading file content…"))}</pre>`;
    } else {
      bodyHtml = `<div style="text-align:center;padding:24px"><p class="muted">${esc(L("此檔案格式暫不支援直接預覽，請點擊下方按鈕下載檢視。", "Direct preview is not available for this file type. Download it below."))}</p><a class="btn primary small" href="${esc(dlUrl)}" download>${esc(L("下載檔案", "Download File"))}</a></div>`;
    }

    pv.innerHTML = `
      <div class="jb-su-preview-dlg" role="dialog" aria-modal="true">
        <div class="jb-su-preview-head">
          <strong style="font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(fileName)}</strong>
          <div style="display:flex;gap:8px;flex-shrink:0">
            <a class="btn small" href="${esc(dlUrl)}" download>${esc(L("下載原檔", "Download"))}</a>
            <button type="button" class="btn small" id="jbSuPreviewClose">${esc(L("關閉", "Close"))}</button>
          </div>
        </div>
        <div class="jb-su-preview-body">${bodyHtml}</div>
      </div>
    `;
    pv.addEventListener("click", (ev) => { if (ev.target === pv || ev.target.closest("#jbSuPreviewClose")) pv.remove(); });
    document.body.appendChild(pv);

    if (/\.(txt|csv)$/i.test(lower)) {
      fetch(inlineUrl).then((r) => r.text()).then((txt) => {
        const pre = pv.querySelector("#jbSuPreviewText");
        if (pre) pre.textContent = txt.slice(0, 60000);
      }).catch(() => {});
    }
  }

  async function openSmartUploadModal({ client, pbcData = null, initialMode = "auto", onDone = null }) {
    ensureSmartUploadStyles();
    document.getElementById("jbSmartUploadOverlay")?.remove();

    const overlay = document.createElement("div");
    overlay.id = "jbSmartUploadOverlay";
    overlay.className = "jb-su-bg";

    let selectedMode = initialMode || "auto"; // "auto" or one of BUCKETS[].key
    let uploadedItems = [];
    let didMutate = false;
    let bucketCounts = {};
    let bucketStatuses = {};
    let bucketFiles = {};

    const syncCountsFromPbc = (pbc) => {
      for (const b of pbc?.buckets || []) {
        bucketCounts[b.key] = b.file_count || 0;
        bucketStatuses[b.key] = b.status || "missing";
        bucketFiles[b.key] = Array.isArray(b.files) ? b.files.map((f) => ({ ...f })) : [];
      }
    };
    const refreshPbcFromServer = async () => {
      try {
        const r = await fetch("/books/pbc-checklist?client=" + encodeURIComponent(client));
        if (r.ok) syncCountsFromPbc(await r.json());
      } catch {}
    };
    if (pbcData) syncCountsFromPbc(pbcData);
    else await refreshPbcFromServer();

    const bucketLabel = (key) => {
      const b = BUCKETS.find((x) => x.key === key);
      return b ? (isTc() ? b.tc : b.en) : key;
    };

    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const close = (shouldRefresh) => {
      const doneFiles = uploadedItems.filter((x) => x.state === "done");
      document.body.style.overflow = prevBodyOverflow;
      overlay.remove();
      if ((shouldRefresh || didMutate) && typeof onDone === "function") onDone(doneFiles);
    };

    const render = () => {
      const modeTitle = selectedMode === "auto"
        ? L("✨ AI 自動識別並歸類文件（拖入全部檔案即可）", "✨ AI Auto-Classify (Drop all mixed files here)")
        : L(`直接上載至：${bucketLabel(selectedMode)}`, `Upload directly to: ${bucketLabel(selectedMode)}`);

      overlay.innerHTML = `
        <div class="jb-su-dlg" role="dialog" aria-modal="true">
          <div class="jb-su-head">
            <h3>${esc(L("智能上載及自動分類審計文件", "Smart Document Upload & Auto-Classification"))}</h3>
            <button type="button" class="btn small" id="jbSuCloseTop">${esc(L("關閉", "Close"))}</button>
          </div>

          <div class="jb-su-body">
            <aside class="jb-su-left">
              <button type="button" class="jb-su-cat ${selectedMode === "auto" ? "on" : ""}" data-su-mode="auto">
                <div class="jb-su-cat-top">
                  <span>✨ ${esc(L("AI 自動識別分類", "AI Auto-Classify"))}</span>
                  <span class="jb-su-cnt ok">${esc(L("推薦", "Smart"))}</span>
                </div>
                <div class="jb-su-cat-sub">${esc(L("拖入任何單據、月結單或稅表，自動讀取內容分類", "Drop any mix of statements, bills, or tax docs"))}</div>
              </button>
              <div style="height:1px;background:var(--border,#e2e8f0);margin:4px 0"></div>
              ${BUCKETS.map((b) => {
                const cnt = bucketCounts[b.key] || 0;
                const st = bucketStatuses[b.key] || "missing";
                const bankMissing = Number(pbcData?.bank_continuity?.summary?.missing_months_count || 0);
                const isReady = st === "verified" || st === "waived" || (cnt > 0 && (b.key !== "bank_cash" || bankMissing === 0));
                const cntCls = isReady ? "ok" : cnt > 0 ? "warn" : "";
                const icon = isReady ? "✓ " : "";
                return `<button type="button" class="jb-su-cat ${selectedMode === b.key ? "on" : ""}" data-su-mode="${esc(b.key)}">
                  <div class="jb-su-cat-top">
                    <span>${icon}${esc(isTc() ? b.tc : b.en)}</span>
                    <span class="jb-su-cnt ${cntCls}">${cnt}</span>
                  </div>
                  <div class="jb-su-cat-sub">${esc(isTc() ? b.sub_tc : b.sub_en)}</div>
                </button>`;
              }).join("")}
            </aside>

            <section class="jb-su-right">
              <div class="jb-su-drop" id="jbSuDropZone">
                <div style="font-size:26px;margin-bottom:6px">📂</div>
                <div class="jb-su-drop-title">${esc(modeTitle)}</div>
                <div class="jb-su-drop-sub">${esc(L("支援拖放多個檔案或整個資料夾（保留原資料夾結構，單檔上限 20 MB）", "Drag & drop files or entire folders (preserves subfolder structure, max 20 MB per file)"))}</div>
                <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
                  <label class="btn primary small" style="cursor:pointer;margin:0">
                    ${esc(L("選擇檔案上載", "Browse Files"))}
                    <input type="file" id="jbSuFileInput" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.csv,.txt" hidden>
                  </label>
                  <label class="btn small" style="cursor:pointer;margin:0">
                    ${esc(L("📁 選擇資料夾", "📁 Upload Folder"))}
                    <input type="file" id="jbSuFolderInput" webkitdirectory multiple hidden>
                  </label>
                </div>
              </div>

              <div>
                ${selectedMode !== "auto" ? (() => {
                  const existingList = bucketFiles[selectedMode] || [];
                  const inFyCnt = existingList.filter((f) => !f.out_of_fy).length;
                  const outFyCnt = existingList.length - inFyCnt;
                  const countDesc = outFyCnt > 0
                    ? L(`${existingList.length} 份 · 本年度 ${inFyCnt} 份 · 非本年度略過 ${outFyCnt} 份`, `${existingList.length} total · ${inFyCnt} in FY · ${outFyCnt} out-of-FY skipped`)
                    : `${existingList.length}`;
                  return `
                    <div style="margin-bottom:14px;">
                      <div style="font-size:12.5px;font-weight:700;color:var(--fg,#0f172a);margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;">
                        <span>📁 ${esc(bucketLabel(selectedMode))} — ${esc(L("已存檔文件", "Files in this category"))} (${esc(countDesc)})</span>
                      </div>
                      <div class="jb-su-list">
                        ${existingList.length
                          ? existingList.map((f) => `
                              <div class="jb-su-item clickable" style="${f.out_of_fy ? "opacity:.72;background:var(--bg-subtle,#f8fafc);" : ""}">
                                <div class="jb-su-item-info">
                                  <button type="button" class="jb-su-file-btn" data-su-preview-id="${esc(f.file_id)}" data-su-preview-name="${esc(f.name)}">${f.out_of_fy ? "⏭ " : f.review_status === "approved" ? "✅ " : "📄 "}${esc(f.name)}</button>
                                  <div class="jb-su-item-meta">
                                    ${f.out_of_fy
                                      ? `<span class="ios-badge" style="background:#f1f5f9;color:#475569;">${esc(L(`非本年度${f.detected_ym ? ` (${f.detected_ym})` : ""} · 不納入審計`, `Out of FY${f.detected_ym ? ` (${f.detected_ym})` : ""} · Skipped`))}</span>`
                                      : `<span class="ios-badge" style="${f.review_status === "approved" ? "background:#dcfce7;color:#15803d;" : ""}">${esc(f.review_status === "approved" ? L("已批核", "Approved") : f.review_status === "reviewed" ? L("已覆核", "Reviewed") : L("已上載", "Uploaded"))}</span>`}
                                    ${f.subpath ? `<span class="ios-badge" style="background:#eff6ff;color:#1d4ed8;">📁 ${esc(f.subpath)}</span>` : ""}
                                    ${f.category ? `<span>${esc(f.category)}</span>` : ""}
                                    <button type="button" class="jb-su-file-btn" style="font-size:11.5px;font-weight:500;color:var(--accent,#2563eb)" data-su-preview-id="${esc(f.file_id)}" data-su-preview-name="${esc(f.name)}">${esc(L("檢視檔案", "View"))}</button>
                                  </div>
                                </div>
                                <div class="jb-su-item-actions">
                                  <select class="jb-su-existing-recat" data-fid="${esc(f.file_id)}" data-old-bucket="${esc(selectedMode)}" style="font-size:12px;height:30px;border-radius:8px;padding:0 8px">
                                    ${BUCKETS.map((b) => `<option value="${esc(b.key)}"${b.key === selectedMode ? " selected" : ""}>${esc(isTc() ? b.tc : b.en)}</option>`).join("")}
                                  </select>
                                  <button type="button" class="jb-su-del-btn" data-su-del-id="${esc(f.file_id)}" data-su-del-bucket="${esc(selectedMode)}" title="${esc(L("刪除檔案", "Delete file"))}" aria-label="${esc(L("刪除檔案", "Delete file"))}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg></button>
                                </div>
                              </div>
                            `).join("")
                          : `<p class="muted" style="font-size:12.5px;margin:4px 0">${esc(L("此類別目前尚未有檔案。您可以直接拖放檔案到上方區域上載。", "No files in this category yet. Drag & drop files above to upload."))}</p>`}
                      </div>
                    </div>
                  `;
                })() : ""}
                <div style="font-size:12.5px;font-weight:700;color:var(--muted,#64748b);margin-bottom:8px;display:flex;justify-content:space-between;">
                  <span>${esc(L("本次智能上載及分類結果", "Uploaded & Auto-Classified Files"))} (${uploadedItems.length})</span>
                  ${uploadedItems.length ? `<span style="color:#15803d">${esc(L("已自動存檔至客戶檔案庫資料夾", "Saved to client Files folders"))}</span>` : ""}
                </div>
                <div class="jb-su-list" id="jbSuList">
                  ${uploadedItems.length
                    ? uploadedItems.map((it, idx) => `
                        <div class="jb-su-item ${it.state === "done" ? "clickable" : ""}">
                          <div class="jb-su-item-info">
                            ${it.state === "done"
                              ? `<button type="button" class="jb-su-file-btn" data-su-preview-id="${esc(it.id)}" data-su-preview-name="${esc(it.name)}">${it.duplicate ? "♻️ " : "✅ "}${esc(it.name)}</button>`
                              : `<div class="jb-su-item-name">${it.state === "uploading" ? "⏳ " : "❌ "}${esc(it.name)}</div>`}
                            <div class="jb-su-item-meta">
                              ${it.state === "uploading"
                                ? `<span>${esc(L("AI 正在讀取內容並識別文件類型…", "AI reading content & classifying…"))}</span>`
                                : it.state === "error"
                                  ? `<span class="bad">${esc(it.error)}</span>`
                                  : `<span class="ios-badge" style="${it.out_of_fy ? "background:#f1f5f9;color:#475569;" : it.duplicate ? "background:#fef3c7;color:#b45309;" : "background:#dcfce7;color:#15803d;"}">${esc(it.out_of_fy ? L(`非本年度 (${it.detected_ym}) · 不納入審計`, `Out of FY (${it.detected_ym}) · Skipped`) : (it.reason || L("已分類", "Classified")))}</span><span>→ ${esc(it.folder_name || bucketLabel(it.bucket_key))}</span>`}
                            </div>
                          </div>
                          ${it.state === "done" ? `
                            <div class="jb-su-item-actions">
                              <select class="jb-su-recat" data-idx="${idx}" style="font-size:12px;height:30px;border-radius:8px;padding:0 8px">
                                ${BUCKETS.map((b) => `<option value="${esc(b.key)}"${b.key === it.bucket_key ? " selected" : ""}>${esc(isTc() ? b.tc : b.en)}</option>`).join("")}
                              </select>
                              <button type="button" class="jb-su-del-btn" data-su-del-id="${esc(it.id)}" data-su-del-bucket="${esc(it.bucket_key)}" title="${esc(L("刪除檔案", "Delete file"))}" aria-label="${esc(L("刪除檔案", "Delete file"))}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg></button>
                            </div>
                          ` : ""}
                        </div>
                      `).join("")
                    : `<p class="muted" style="font-size:12.5px;margin:4px 0">${esc(L("尚未拖入檔案。您可以一次將銀行月結單、發票、IR56B、商業登記證及稅表全部拖入上方區域，系統會自動分門別類。", "No files dropped yet. Drop bank statements, invoices, IR56B, BR/NAR1, or tax comps together — AI will sort each into the right category."))}</p>`}
                </div>
              </div>
            </section>
          </div>

          <div class="jb-su-foot">
            <span class="muted" style="font-size:12.5px">${esc(L(`已成功上載 ${uploadedItems.filter((x) => x.state === "done").length} 份文件`, `${uploadedItems.filter((x) => x.state === "done").length} file(s) uploaded`))}</span>
            <div style="display:flex;gap:8px">
              <button type="button" class="btn" id="jbSuOpenFilesBtn">${esc(L("前往檔案庫檢視", "Open Files Module"))}</button>
              <button type="button" class="btn primary" id="jbSuDoneBtn">${esc(L("完成並更新進度", "Done & Refresh"))}</button>
            </div>
          </div>
        </div>
      `;

      overlay.querySelector("#jbSuCloseTop").onclick = () => close(uploadedItems.some((x) => x.state === "done"));
      overlay.querySelector("#jbSuDoneBtn").onclick = () => {
        const hasDone = uploadedItems.some((x) => x.state === "done");
        close(hasDone || didMutate);
      };
      overlay.querySelector("#jbSuOpenFilesBtn").onclick = () => {
        close(false);
        if (typeof selectTab === "function") selectTab("files");
      };

      overlay.querySelectorAll("[data-su-mode]").forEach((btn) => {
        btn.onclick = () => {
          selectedMode = btn.dataset.suMode;
          render();
        };
      });
      overlay.querySelectorAll("[data-su-preview-id]").forEach((btn) => {
        btn.onclick = () => openFilePreviewModal(btn.dataset.suPreviewId, btn.dataset.suPreviewName);
      });

      overlay.querySelectorAll("[data-su-del-id]").forEach((btn) => {
        btn.onclick = async () => {
          const fid = btn.dataset.suDelId;
          const bKey = btn.dataset.suDelBucket || "";
          if (!fid) return;
          btn.disabled = true;
          try {
            const r = await fetch("/books/files/" + encodeURIComponent(fid) + "?unlink=1", { method: "DELETE" });
            const d = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(d.error || "Delete failed");
            // Remove from local bucket list & uploadedItems immediately
            for (const k of Object.keys(bucketFiles)) {
              const before = (bucketFiles[k] || []).length;
              bucketFiles[k] = (bucketFiles[k] || []).filter((f) => String(f.file_id) !== String(fid));
              if (bucketFiles[k].length !== before) {
                bucketCounts[k] = bucketFiles[k].filter((f) => !f.out_of_fy).length;
                if (bucketCounts[k] === 0 && bucketStatuses[k] !== "verified" && bucketStatuses[k] !== "waived") {
                  bucketStatuses[k] = "missing";
                }
              }
            }
            if (bKey && bucketFiles[bKey]) {
              bucketCounts[bKey] = bucketFiles[bKey].filter((f) => !f.out_of_fy).length;
            }
            for (let i = uploadedItems.length - 1; i >= 0; i--) {
              if (String(uploadedItems[i].id) === String(fid)) uploadedItems.splice(i, 1);
            }
            didMutate = true;
            if (typeof showNotice === "function") showNotice(L("已刪除檔案", "File deleted"), true);
            render();
          } catch (e) {
            btn.disabled = false;
            if (typeof showNotice === "function") showNotice(e.message || String(e), false);
          }
        };
      });

      const handleFiles = async (inputList) => {
        const normalized = [];
        for (const item of [...(inputList || [])]) {
          if (item && item.file instanceof File) {
            if (!isIgnoredOsFile(item.file.name)) normalized.push({ file: item.file, subpath: String(item.subpath || "") });
          } else if (item instanceof File) {
            if (isIgnoredOsFile(item.name)) continue;
            const rel = String(item.webkitRelativePath || "");
            const parts = rel ? rel.split("/").slice(0, -1).filter(Boolean) : [];
            normalized.push({ file: item, subpath: parts.join("/") });
          }
        }
        if (!normalized.length) return;
        const startIdx = uploadedItems.length;
        for (const { file: f, subpath } of normalized) {
          uploadedItems.push({ name: subpath ? `${subpath}/${f.name}` : f.name, state: "uploading", bucket_key: "", reason: "", folder_name: "", id: "" });
        }
        render();

        for (let i = 0; i < normalized.length; i++) {
          const { file: f, subpath } = normalized[i];
          const slot = uploadedItems[startIdx + i];
          try {
            const qs = new URLSearchParams({ client: String(client), name: f.name });
            if (selectedMode !== "auto") qs.set("bucket", selectedMode);
            if (subpath) qs.set("subpath", subpath);
            const r = await fetch("/books/files/smart-upload?" + qs.toString(), {
              method: "POST",
              headers: { "content-type": f.type || "application/octet-stream" },
              body: f,
            });
            const d = await r.json();
            if (!r.ok) throw new Error(d.error || "Upload failed");
            slot.state = "done";
            slot.duplicate = Boolean(d.duplicate);
            slot.out_of_fy = Boolean(d.out_of_fy);
            slot.detected_ym = d.detected_ym || "";
            slot.id = d.id;
            slot.bucket_key = d.bucket_key;
            slot.reason = d.reason;
            slot.folder_name = d.folder_name;
            if (!d.duplicate) {
              if (!d.out_of_fy) {
                bucketCounts[d.bucket_key] = (bucketCounts[d.bucket_key] || 0) + 1;
              }
              if (!bucketFiles[d.bucket_key]) bucketFiles[d.bucket_key] = [];
              bucketFiles[d.bucket_key].unshift({
                file_id: d.id,
                name: d.name,
                subpath: d.subpath || subpath || "",
                category: d.doc_category || "",
                review_status: "unanalysed",
                out_of_fy: Boolean(d.out_of_fy),
                detected_ym: d.detected_ym || "",
              });
              if (!d.out_of_fy && (!bucketStatuses[d.bucket_key] || bucketStatuses[d.bucket_key] === "missing")) {
                bucketStatuses[d.bucket_key] = "uploaded";
              }
            }
          } catch (e) {
            slot.state = "error";
            slot.error = e.message || String(e);
          }
          render();
        }
      };

      const dz = overlay.querySelector("#jbSuDropZone");
      const fi = overlay.querySelector("#jbSuFileInput");
      const fdi = overlay.querySelector("#jbSuFolderInput");
      fi?.addEventListener("change", (ev) => handleFiles(ev.target.files));
      fdi?.addEventListener("change", (ev) => handleFiles(ev.target.files));
      dz?.addEventListener("dragover", (ev) => { ev.preventDefault(); dz.classList.add("over"); });
      dz?.addEventListener("dragleave", () => dz.classList.remove("over"));
      dz?.addEventListener("drop", async (ev) => {
        ev.preventDefault();
        dz.classList.remove("over");
        const dropped = await extractDroppedFiles(ev.dataTransfer);
        handleFiles(dropped);
      });

      overlay.querySelectorAll(".jb-su-recat").forEach((sel) => {
        sel.onchange = async () => {
          const idx = Number(sel.dataset.idx);
          const item = uploadedItems[idx];
          const oldBucket = item.bucket_key;
          const nextBucket = sel.value;
          try {
            const r = await fetch("/books/files/recategorize", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ file_id: item.id, bucket_key: nextBucket }),
            });
            const d = await r.json();
            if (!r.ok) throw new Error(d.error || "Failed to move file");
            item.bucket_key = nextBucket;
            item.folder_name = d.folder_name;
            item.reason = L("已手動調整類別", "Moved manually");
            didMutate = true;
            await refreshPbcFromServer();
            if (typeof showNotice === "function") showNotice(L(`已移至「${bucketLabel(nextBucket)}」`, `Moved to ${bucketLabel(nextBucket)}`), true);
            render();
          } catch (e) {
            if (typeof showNotice === "function") showNotice(e.message || String(e), false);
          }
        };
      });

      overlay.querySelectorAll(".jb-su-existing-recat").forEach((sel) => {
        sel.onchange = async () => {
          const fid = sel.dataset.fid;
          const nextBucket = sel.value;
          try {
            const r = await fetch("/books/files/recategorize", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ file_id: fid, bucket_key: nextBucket }),
            });
            const d = await r.json();
            if (!r.ok) throw new Error(d.error || "Failed to move file");
            didMutate = true;
            await refreshPbcFromServer();
            if (typeof showNotice === "function") showNotice(L(`已移至「${bucketLabel(nextBucket)}」`, `Moved to ${bucketLabel(nextBucket)}`), true);
            render();
          } catch (e) {
            if (typeof showNotice === "function") showNotice(e.message || String(e), false);
          }
        };
      });
    };

    overlay.addEventListener("click", (ev) => {
      if (ev.target === overlay) close(uploadedItems.some((x) => x.state === "done"));
    });

    document.body.appendChild(overlay);
    render();
  }

  window.jbOpenSmartUploadModal = openSmartUploadModal;
})();
