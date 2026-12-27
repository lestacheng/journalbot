// macOS Finder Column View for JournalBot Files Module
(() => {
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const isTc = () => (typeof language === "undefined" ? true : language !== "en");
  const L = (tc, en) => (isTc() ? tc : en);

  const trunc20 = (s) => {
    const str = String(s || "");
    return str.length > 20 ? str.slice(0, 20) + "..." : str;
  };

  const FOLDER_SVG = `<svg class="jbf-ico-folder" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4DA3FF" d="M2.5 6.5A2.5 2.5 0 0 1 5 4h4.17a2.5 2.5 0 0 1 1.77.73l1.33 1.33c.28.28.66.44 1.06.44H19a2.5 2.5 0 0 1 2.5 2.5v8.5A2.5 2.5 0 0 1 19 20H5a2.5 2.5 0 0 1-2.5-2.5v-11z"/><path fill="#7AC0FF" d="M2.5 8.5h19v9A2.5 2.5 0 0 1 19 20H5a2.5 2.5 0 0 1-2.5-2.5v-9z"/></svg>`;
  function fileIconSvg(name = "", mime = "") {
    const ext = (String(name || "").toLowerCase().match(/\.([a-z0-9]{2,5})$/) || [])[1] || "";
    const m = String(mime || "").toLowerCase();
    let tag = ext.toUpperCase().slice(0, 4) || "FILE";
    let bg = "#64748b";
    if (ext === "pdf" || m === "application/pdf") { tag = "PDF"; bg = "#dc2626"; }
    else if (ext === "docx" || ext === "doc" || m.includes("word")) { tag = ext === "doc" ? "DOC" : "DOCX"; bg = "#2563eb"; }
    else if (ext === "xlsx" || ext === "xls" || ext === "csv" || m.includes("spreadsheet") || m.includes("excel")) { tag = ext ? ext.toUpperCase() : "XLS"; bg = "#16a34a"; }
    else if (ext === "jpg" || ext === "jpeg") { tag = "JPG"; bg = "#7c3aed"; }
    else if (ext === "png") { tag = "PNG"; bg = "#0891b2"; }
    else if (ext === "gif") { tag = "GIF"; bg = "#d97706"; }
    else if (ext === "webp" || m.startsWith("image/")) { tag = ext ? ext.toUpperCase().slice(0, 4) : "IMG"; bg = "#9333ea"; }
    else if (ext === "txt") { tag = "TXT"; bg = "#475569"; }
    const fs = tag.length >= 4 ? "6.2" : "7.2";
    return `<svg class="jbf-ico-file" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="M5 2.5h9l5 5V20a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 20V4A1.5 1.5 0 0 1 5 2.5z" fill="#fff" stroke="#cbd5e1" stroke-width="1.2"/>
      <path d="M14 2.5v5h5" fill="#e2e8f0"/>
      <rect x="2.5" y="11" width="19" height="8.5" rx="2.4" fill="${bg}"/>
      <text x="12" y="17.4" text-anchor="middle" font-size="${fs}" font-weight="700" font-family="-apple-system,BlinkMacSystemFont,sans-serif" fill="#fff">${tag}</text>
    </svg>`;
  }
  const CHEV_R = `<svg class="jbf-chev" viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 5.5 12 10l-4.5 4.5"/></svg>`;
  const BACK_SVG = `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.5 5 7.5 10l5 5"/></svg>`;
  const FWD_SVG = `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 5 12.5 10l-5 5"/></svg>`;

  function ensureFinderStyles() {
    if (document.getElementById("jb-finder-styles")) return;
    const st = document.createElement("style");
    st.id = "jb-finder-styles";
    st.textContent = `
      .jbf-nav-row { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin:0 0 12px; }
      .jbf-nav-left { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
      .jbf-hist-group { display:inline-flex; align-items:center; background:var(--card,#fff); border:1px solid var(--line,#e2e8f0); border-radius:10px; overflow:hidden; box-shadow:0 1px 2px rgba(15,23,42,.04); }
      .jbf-hist-btn { width:34px; height:32px; border:0; background:transparent; color:var(--ink,#0f172a); display:grid; place-items:center; cursor:pointer; transition:background .12s; }
      .jbf-hist-btn + .jbf-hist-btn { border-left:1px solid var(--line,#e2e8f0); }
      .jbf-hist-btn:hover:not(:disabled) { background:color-mix(in srgb,var(--ink,#0f172a) 6%,transparent); }
      .jbf-hist-btn:disabled { opacity:.35; cursor:default; }
      .jbf-path-bar { display:inline-flex; align-items:center; gap:5px; font-size:12.5px; color:var(--muted,#64748b); }
      .jbf-path-bar button { border:0; background:transparent; color:var(--muted,#64748b); font:inherit; cursor:pointer; padding:2px 4px; border-radius:6px; }
      .jbf-path-bar button:hover { color:var(--ink,#0f172a); background:color-mix(in srgb,var(--ink,#0f172a) 5%,transparent); }
      .jbf-path-bar .cur { color:var(--ink,#0f172a); font-weight:600; }

      .jbf-shell { background:var(--card,#fff); border:1px solid var(--line,#e2e8f0); border-radius:16px; box-shadow:0 1px 0 rgba(0,0,0,.04), 0 8px 24px rgba(29,36,51,.05); overflow:hidden; position:relative; }
      .jbf-columns { display:flex; align-items:stretch; overflow-x:auto; min-height:460px; max-height:calc(100vh - 260px); }
      .jbf-col { flex:0 0 250px; width:250px; border-right:1px solid var(--line,#e5e7eb); padding:8px; overflow-y:auto; display:flex; flex-direction:column; gap:2px; background:var(--card,#fff); }
      .jbf-col:last-child { border-right:0; }
      .jbf-row { display:flex; align-items:center; gap:8px; padding:7px 10px; border-radius:8px; cursor:pointer; font-size:13.5px; font-weight:500; color:var(--ink,#0f172a); border:0; background:transparent; width:100%; text-align:left; font-family:inherit; position:relative; transition:background .1s; }
      .jbf-row:hover { background:color-mix(in srgb,var(--ink,#0f172a) 5%,transparent); }
      .jbf-row.on { background:color-mix(in srgb,var(--accent,#0b72b9) 14%,transparent); color:var(--ink,#0f172a); font-weight:600; }
      .jbf-row.on-active { background:var(--accent,#0b72b9); color:#fff; font-weight:600; }
      .jbf-row.on-active .jbf-chev, .jbf-row.on-active .jbf-ico-file, .jbf-row.on-active .jbf-row-menu { color:#fff; }
      .jbf-row-name { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
      .jbf-ico-folder, .jbf-ico-file { flex:0 0 auto; }
      .jbf-ico-file { color:var(--muted,#64748b); }
      .jbf-chev { flex:0 0 auto; color:var(--muted,#94a3b8); opacity:.85; }
      .jbf-row-menu { opacity:0; border:0; background:transparent; color:var(--muted,#64748b); width:22px; height:22px; border-radius:6px; display:grid; place-items:center; cursor:pointer; flex:0 0 auto; font-size:14px; padding:0; }
      .jbf-row:hover .jbf-row-menu, .jbf-row.on-active .jbf-row-menu { opacity:1; }
      .jbf-row-menu:hover { background:rgba(0,0,0,.08); }
      .jbf-row.jbf-drop-over { outline:2px solid var(--accent,#0b72b9); background:color-mix(in srgb,var(--accent,#0b72b9) 18%,transparent) !important; }
      .jbf-col.jbf-drop-over { background:color-mix(in srgb,var(--accent,#0b72b9) 6%,var(--card,#fff)); box-shadow:inset 0 0 0 2px var(--accent,#0b72b9); }
      .jbf-empty-col { padding:24px 12px; text-align:center; color:var(--muted,#94a3b8); font-size:12.5px; }

      .jbf-preview-col { flex:1 0 280px; min-width:280px; padding:18px; overflow-y:auto; display:flex; flex-direction:column; align-items:center; gap:12px; background:color-mix(in srgb,var(--ink,#0f172a) 1.5%,var(--card,#fff)); }
      .jbf-preview-thumb { width:100%; max-height:220px; border-radius:12px; border:1px solid var(--line,#e2e8f0); background:#fff; display:flex; align-items:center; justify-content:center; overflow:hidden; }
      .jbf-preview-thumb img { max-width:100%; max-height:216px; object-fit:contain; display:block; }
      .jbf-preview-meta { width:100%; display:flex; flex-direction:column; gap:6px; font-size:12.5px; border-top:1px solid var(--line,#e2e8f0); padding-top:12px; }
      .jbf-preview-meta-row { display:flex; justify-content:space-between; gap:10px; }
      .jbf-preview-meta-row span:first-child { color:var(--muted,#64748b); }
      .jbf-preview-acts { display:flex; gap:8px; flex-wrap:wrap; width:100%; justify-content:center; margin-top:4px; }
      .jbf-footer { display:flex; justify-content:space-between; align-items:center; gap:10px; padding:8px 14px; border-top:1px solid var(--line,#e5e7eb); font-size:12px; color:var(--muted,#64748b); background:var(--card,#fff); }
    `;
    document.head.appendChild(st);
  }

  // Navigation history for Back / Forward buttons
  let navHistory = [];
  let navIndex = -1;
  let selectedFileId = null;
  let searchQuery = "";

  function recordNav(target) {
    const key = String(target || "");
    if (!key) return;
    if (navIndex >= 0 && navHistory[navIndex] === key) return;
    navHistory = navHistory.slice(0, navIndex + 1);
    navHistory.push(key);
    if (navHistory.length > 50) navHistory.shift();
    navIndex = navHistory.length - 1;
  }

  async function renderFilesFinder({ main, clientList = [], customFolders = [], currentFolder }) {
    ensureFinderStyles();
    recordNav(currentFolder);

    const rootItems = [
      { id: "unassigned", name: L("未分類", "Unassigned") },
      ...clientList.map((c) => ({ id: String(c.id), name: c.name })),
      ...customFolders.filter((f) => !f.parent_id && f.client_id == null).map((f) => ({ id: "folder:" + f.id, name: f.name, folderObj: f })),
    ];

    // Build column chain from Root -> Client -> Folder -> Subfolder ...
    const selectedCustom = String(currentFolder).startsWith("folder:")
      ? customFolders.find((f) => f.id === String(currentFolder).slice(7))
      : null;

    const folderChain = [];
    if (selectedCustom) {
      let cur = selectedCustom;
      while (cur) {
        folderChain.unshift(cur);
        cur = cur.parent_id ? customFolders.find((f) => f.id === cur.parent_id) : null;
      }
    }

    // Determine active root id in Column 0
    let activeRootId = String(currentFolder);
    if (selectedCustom) {
      const top = folderChain[0];
      activeRootId = top.client_id != null ? String(top.client_id) : ("folder:" + top.id);
    }

    // Build list of folder/client keys whose children (folders + files) should be rendered as columns 1..N
    const columnTargets = [];
    if (activeRootId === "unassigned") {
      columnTargets.push({ key: "unassigned", label: L("未分類", "Unassigned"), isClient: false, clientId: null, folderId: null });
    } else if (activeRootId.startsWith("folder:")) {
      for (const f of folderChain) {
        columnTargets.push({ key: "folder:" + f.id, label: f.name, isClient: false, clientId: null, folderId: f.id });
      }
    } else {
      const cl = clientList.find((c) => String(c.id) === activeRootId);
      columnTargets.push({ key: activeRootId, label: cl?.name || activeRootId, isClient: true, clientId: activeRootId, folderId: null });
      for (const f of folderChain) {
        columnTargets.push({ key: "folder:" + f.id, label: f.name, isClient: false, clientId: activeRootId, folderId: f.id });
      }
    }

    // Fetch files for every open column in parallel
    const colFilesList = await Promise.all(
      columnTargets.map((ct) => {
        const qs = ct.folderId
          ? "folder=" + encodeURIComponent(ct.folderId)
          : "client=" + encodeURIComponent(ct.key);
        return fetch("/books/files?" + qs).then((r) => (r.ok ? r.json() : [])).catch(() => []);
      })
    );

    // Find selected file object (if it exists in the rightmost column or any open column)
    let selectedFileObj = null;
    if (selectedFileId) {
      for (const list of colFilesList) {
        const hit = list.find((f) => String(f.id) === String(selectedFileId));
        if (hit) { selectedFileObj = hit; break; }
      }
      if (!selectedFileObj) selectedFileId = null;
    }

    const q = searchQuery.trim().toLowerCase();
    const matchesSearch = (name) => !q || String(name || "").toLowerCase().includes(q);

    // Column 0 HTML (Root)
    const col0Html = `<div class="jbf-col" data-jbf-col="0">
      ${rootItems.map((it) => {
        const isSel = String(it.id) === activeRootId;
        const isDeepest = isSel && columnTargets.length <= 1 && !selectedFileObj;
        const menuBtn = it.folderObj
          ? `<button type="button" class="jbf-row-menu" data-folder-menu="${esc(it.id)}" data-parent-folder="" data-name="${esc(it.name)}" aria-label="Folder actions">⋮</button>`
          : (it.id !== "unassigned"
            ? `<button type="button" class="jbf-row-menu" data-jbf-client-menu="${esc(it.id)}" data-name="${esc(it.name)}" aria-label="Client folder actions">⋮</button>`
            : "");
        return `<div class="jbf-row ${isDeepest ? "on-active" : isSel ? "on" : ""}" data-file-folder="${esc(it.id)}" data-jbf-drop-target="${esc(it.id)}" title="${esc(it.name)}">
          ${FOLDER_SVG}
          <span class="jbf-row-name">${esc(trunc20(it.name))}</span>
          ${menuBtn}
          ${CHEV_R}
        </div>`;
      }).join("")}
    </div>`;

    // Columns 1..N HTML
    const otherColsHtml = columnTargets.map((ct, idx) => {
      const childFolders = ct.folderId
        ? customFolders.filter((f) => f.parent_id === ct.folderId)
        : (ct.isClient ? customFolders.filter((f) => !f.parent_id && f.client_id != null && String(f.client_id) === String(ct.clientId)) : []);
      const colFiles = colFilesList[idx] || [];
      const nextTargetKey = columnTargets[idx + 1]?.key || null;

      const visFolders = childFolders.filter((f) => matchesSearch(f.name));
      const visFiles = colFiles.filter((f) => matchesSearch(f.name) || matchesSearch(f.contact_name));

      if (!visFolders.length && !visFiles.length) {
        return `<div class="jbf-col" data-jbf-col="${idx + 1}" data-jbf-drop-target="${esc(ct.key)}"><div class="jbf-empty-col">${esc(L("拖放檔案至此資料夾", "Drop files into this folder"))}</div></div>`;
      }

      const fRows = visFolders.map((f) => {
        const key = "folder:" + f.id;
        const isSel = key === nextTargetKey;
        const isDeepest = isSel && idx + 1 === columnTargets.length - 1 && !selectedFileObj;
        return `<div class="jbf-row ${isDeepest ? "on-active" : isSel ? "on" : ""}" data-file-folder="${esc(key)}" data-jbf-drop-target="${esc(key)}" title="${esc(f.name)}">
          ${FOLDER_SVG}
          <span class="jbf-row-name">${esc(trunc20(f.name))}</span>
          <button type="button" class="jbf-row-menu" data-folder-menu="${esc(key)}" data-parent-folder="${esc(f.parent_id || "")}" data-name="${esc(f.name)}" aria-label="Folder actions">⋮</button>
          ${CHEV_R}
        </div>`;
      }).join("");

      const fileRows = visFiles.map((f) => {
        const isSel = selectedFileObj && String(selectedFileObj.id) === String(f.id);
        return `<div class="jbf-row ${isSel ? "on-active" : ""}" data-jbf-select-file="${esc(f.id)}" title="${esc(f.name)}">
          ${fileIconSvg(f.name, f.mime)}
          <span class="jbf-row-name">${esc(trunc20(f.name))}</span>
          <button type="button" class="jbf-row-menu" data-file-menu="${esc(f.id)}" data-name="${esc(f.name)}" aria-label="File actions">⋮</button>
        </div>`;
      }).join("");

      return `<div class="jbf-col" data-jbf-col="${idx + 1}" data-jbf-drop-target="${esc(ct.key)}">${fRows}${fileRows}</div>`;
    }).join("");

    // Optional Rightmost File Preview Column
    let previewHtml = "";
    if (selectedFileObj) {
      const f = selectedFileObj;
      const lower = String(f.name || "").toLowerCase();
      const inlineUrl = `/books/files/${encodeURIComponent(f.id)}?inline=1`;
      const dlUrl = `/books/files/${encodeURIComponent(f.id)}`;
      const isImg = String(f.mime || "").startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(lower);
      const isPdf = String(f.mime || "") === "application/pdf" || lower.endsWith(".pdf");
      const thumb = isImg
        ? `<div class="jbf-preview-thumb"><img src="${esc(inlineUrl)}" alt="${esc(f.name)}"></div>`
        : isPdf
          ? `<div class="jbf-preview-thumb" style="height:200px;"><iframe src="${esc(inlineUrl)}" title="${esc(f.name)}" style="width:100%;height:100%;border:0;"></iframe></div>`
          : `<div class="jbf-preview-thumb" style="height:120px;color:var(--muted,#94a3b8);">${fileIconSvg(f.name, f.mime)}</div>`;

      previewHtml = `<div class="jbf-preview-col">
        ${thumb}
        <strong style="font-size:13.5px;text-align:center;word-break:break-word;" title="${esc(f.name)}">${esc(trunc20(f.name))}</strong>
        <div class="jbf-preview-meta">
          <div class="jbf-preview-meta-row"><span>${esc(L("大小", "Size"))}</span><span>${(Number(f.size || 0) / 1024).toFixed(1)} KB</span></div>
          <div class="jbf-preview-meta-row"><span>${esc(L("來源", "Source"))}</span><span>${esc(f.source || "web")}</span></div>
          ${f.contact_name ? `<div class="jbf-preview-meta-row"><span>${esc(L("上載者", "Uploaded by"))}</span><span>${esc(f.contact_name)}</span></div>` : ""}
        </div>
        <div class="jbf-preview-acts">
          <button type="button" class="btn small primary" data-file-open="${esc(f.id)}" data-file-name="${esc(f.name)}" data-file-mime="${esc(f.mime || "")}">${esc(L("開啟預覽", "Open"))}</button>
          <a class="btn small" href="${esc(dlUrl)}" download>${esc(L("下載", "Download"))}</a>
          <button type="button" class="btn small" data-file-menu="${esc(f.id)}" data-name="${esc(f.name)}">${esc(L("更多", "More"))}</button>
        </div>
      </div>`;
    }

    const lastColFiles = colFilesList[colFilesList.length - 1] || [];
    const lastColTarget = columnTargets[columnTargets.length - 1];
    const lastColFolders = lastColTarget?.folderId
      ? customFolders.filter((f) => f.parent_id === lastColTarget.folderId)
      : (lastColTarget?.isClient ? customFolders.filter((f) => !f.parent_id && f.client_id != null && String(f.client_id) === String(lastColTarget.clientId)) : []);

    const canBack = navIndex > 0;
    const canFwd = navIndex < navHistory.length - 1;
    const canSubfolder = Boolean(selectedCustom || (currentFolder !== "unassigned" && !String(currentFolder).startsWith("folder:")));

    const breadcrumbsHtml = columnTargets.map((ct, i) =>
      i === columnTargets.length - 1
        ? `<span class="cur" title="${esc(ct.label)}">${esc(trunc20(ct.label))}</span>`
        : `<button type="button" data-file-folder="${esc(ct.key)}" title="${esc(ct.label)}">${esc(trunc20(ct.label))}</button><span>›</span>`
    ).join("");

    const navBarHtml = `
      <div class="jbf-nav-row" style="margin:0;width:100%;">
        <div class="jbf-nav-left">
          <div class="jbf-hist-group" role="group" aria-label="Folder navigation">
            <button type="button" class="jbf-hist-btn" id="jbfBackBtn" ${canBack ? "" : "disabled"} title="${esc(L("上一頁", "Back"))}" aria-label="Back">${BACK_SVG}</button>
            <button type="button" class="jbf-hist-btn" id="jbfFwdBtn" ${canFwd ? "" : "disabled"} title="${esc(L("下一頁", "Forward"))}" aria-label="Forward">${FWD_SVG}</button>
          </div>
          <div class="jbf-path-bar">${breadcrumbsHtml}</div>
        </div>
      </div>`;

    const finderBodyHtml = `
      <div class="jbf-shell" data-drop-target style="border-radius:6px;border:1px solid #e2e8f0;box-shadow:none;">
        <div class="jbf-columns" id="jbfColumns">
          ${col0Html}
          ${otherColsHtml}
          ${previewHtml}
        </div>
        <div class="file-drop-overlay">${esc(L("拖放檔案至此處上載", "Drop files to upload here"))}</div>
        <div class="jbf-footer">
          <span>${lastColFiles.length} ${esc(L("個檔案", lastColFiles.length === 1 ? "item" : "items"))}${lastColFolders.length ? ` · ${lastColFolders.length} ${esc(L("個資料夾", lastColFolders.length === 1 ? "folder" : "folders"))}` : ""}</span>
        </div>
      </div>`;

    main.innerHTML = `<div class="ios-sales files-page">${
      window.jbPdShell
        ? window.jbPdShell.render({
            parent: L("檔案", "Files"),
            parentJump: "files",
            title: L("所有檔案", "All files"),
            searchId: "jbfSearchInput",
            searchPlaceholder: L("搜尋檔案…", "Search files…"),
            searchValue: searchQuery || "",
            condBarHtml: navBarHtml,
            bodyHtml: finderBodyHtml,
          })
        : navBarHtml + finderBodyHtml
    }</div>`;
    if (window.jbPdShell) window.jbPdShell.wire(() => renderFilesFinder({ main, clientList, customFolders, currentFolder }));

    // Scroll columns container smoothly to the rightmost column
    const colsEl = main.querySelector("#jbfColumns");
    if (colsEl) colsEl.scrollLeft = colsEl.scrollWidth;

    // Back / Forward buttons
    main.querySelector("#jbfBackBtn")?.addEventListener("click", () => {
      if (navIndex > 0) {
        navIndex--;
        selectedFileId = null;
        if (typeof fileFolder !== "undefined") fileFolder = navHistory[navIndex];
        if (typeof render === "function") render();
      }
    });
    main.querySelector("#jbfFwdBtn")?.addEventListener("click", () => {
      if (navIndex < navHistory.length - 1) {
        navIndex++;
        selectedFileId = null;
        if (typeof fileFolder !== "undefined") fileFolder = navHistory[navIndex];
        if (typeof render === "function") render();
      }
    });

    // Click file row -> select for preview column (or double-click to open full modal)
    main.querySelectorAll("[data-jbf-select-file]").forEach((row) => {
      row.addEventListener("click", (ev) => {
        if (ev.target.closest("[data-file-menu]")) return;
        selectedFileId = row.dataset.jbfSelectFile;
        renderFilesFinder({ main, clientList, customFolders, currentFolder });
      });
      row.addEventListener("dblclick", (ev) => {
        if (ev.target.closest("[data-file-menu]")) return;
        const openBtn = main.querySelector(`[data-file-open="${CSS.escape(row.dataset.jbfSelectFile)}"]`);
        if (openBtn) openBtn.click();
      });
    });

    // Client folder 3-dots menu in Column 0 (create subfolder / delete all files & subfolders)
    main.querySelectorAll("[data-jbf-client-menu]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        document.querySelector(".file-action-menu")?.remove();
        const cid = btn.dataset.jbfClientMenu;
        const cname = btn.dataset.name || cid;
        const menu = document.createElement("div");
        menu.className = "file-action-menu";
        const r = btn.getBoundingClientRect();
        menu.style.left = Math.max(8, Math.min(window.innerWidth - 220, r.right - 190)) + "px";
        menu.style.top = (r.bottom + 6) + "px";

        const addSub = document.createElement("button");
        addSub.type = "button";
        addSub.textContent = L("+ 新增資料夾", "+ Add folder");
        addSub.onclick = async () => {
          menu.remove();
          if (typeof createFileFolder === "function") await createFileFolder(null, cid);
        };
        menu.appendChild(addSub);

        const delAll = document.createElement("button");
        delAll.type = "button";
        delAll.className = "danger";
        delAll.textContent = L("刪除所有檔案及資料夾", "Delete all files & folders");
        delAll.onclick = async () => {
          menu.remove();
          if (!confirm(L(`確定刪除「${cname}」內的所有檔案及資料夾？（會計記錄會保留）`, `Delete all files and subfolders in "${cname}"? (Accounting records will be preserved)`))) return;
          try {
            const clientFolders = customFolders.filter((f) => String(f.client_id || "") === String(cid));
            const allFiles = [];
            const rootFiles = await fetch("/books/files?client=" + encodeURIComponent(cid)).then((x) => (x.ok ? x.json() : [])).catch(() => []);
            allFiles.push(...rootFiles);
            for (const cf of clientFolders) {
              const ff = await fetch("/books/files?folder=" + encodeURIComponent(cf.id)).then((x) => (x.ok ? x.json() : [])).catch(() => []);
              allFiles.push(...ff);
            }
            for (const f of allFiles) {
              await fetch("/books/files/" + encodeURIComponent(f.id) + "?unlink=1", { method: "DELETE" }).catch(() => {});
            }
            // Delete deepest folders first
            const sortedFolders = [...clientFolders].sort((a, b) => (b.parent_id ? 1 : 0) - (a.parent_id ? 1 : 0));
            for (const cf of sortedFolders) {
              await fetch("/books/file-folders/" + encodeURIComponent(cf.id), { method: "DELETE" }).catch(() => {});
            }
            if (typeof showNotice === "function") showNotice(L(`✅ 已清空「${cname}」的所有檔案與資料夾`, `✅ Cleared all files & folders in "${cname}"`), true);
            if (typeof fileFolder !== "undefined") fileFolder = cid;
            if (typeof render === "function") await render();
          } catch (e) {
            if (typeof showNotice === "function") showNotice(e.message || String(e), false);
          }
        };
        menu.appendChild(delAll);
        document.body.appendChild(menu);
        setTimeout(() => {
          const dismiss = (e) => {
            if (!menu.contains(e.target)) {
              menu.remove();
              document.removeEventListener("click", dismiss);
            }
          };
          document.addEventListener("click", dismiss);
        }, 0);
      });
    });

    // Per-folder AND per-column Drag & Drop upload (supports files AND macOS folders)
    const uploadFilesToTarget = async (targetKey, entries) => {
      if (!entries.length) return;
      let okCount = 0;
      let errMsg = "";
      for (const entry of entries) {
        const file = entry.file || entry;
        const subpath = entry.subpath || "";
        const params = new URLSearchParams({ name: file.name });
        if (String(targetKey).startsWith("folder:")) {
          params.set("folder", String(targetKey).slice(7));
        } else if (targetKey && targetKey !== "unassigned") {
          params.set("client", String(targetKey));
        } else {
          params.set("client", "unassigned");
        }
        if (subpath) params.set("subpath", subpath);
        try {
          const r = await fetch("/books/files?" + params.toString(), {
            method: "POST",
            headers: { "content-type": file.type || "application/octet-stream" },
            body: file,
          });
          if (!r.ok) {
            const d = await r.json().catch(() => ({}));
            errMsg = d.error || `HTTP ${r.status}`;
          } else {
            okCount++;
          }
        } catch (e) {
          errMsg = e.message || String(e);
        }
      }
      if (okCount > 0 && typeof showNotice === "function") {
        showNotice(L(`✅ 已成功上載 ${okCount} 份檔案`, `✅ Uploaded ${okCount} file(s)`), true);
      } else if (errMsg && typeof showNotice === "function") {
        showNotice(errMsg, false);
      }
      if (typeof fileFolder !== "undefined" && targetKey) fileFolder = targetKey;
      if (typeof render === "function") await render();
    };

    main.querySelectorAll("[data-jbf-drop-target]").forEach((el) => {
      el.addEventListener("dragover", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        main.querySelectorAll(".jbf-drop-over").forEach((x) => { if (x !== el) x.classList.remove("jbf-drop-over"); });
        el.classList.add("jbf-drop-over");
      });
      el.addEventListener("dragleave", (ev) => {
        if (!el.contains(ev.relatedTarget)) el.classList.remove("jbf-drop-over");
      });
      el.addEventListener("drop", async (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        main.querySelectorAll(".jbf-drop-over").forEach((x) => x.classList.remove("jbf-drop-over"));
        const targetKey = el.dataset.jbfDropTarget;
        let entries = [];
        if (typeof window.jbExtractDroppedFiles === "function" && ev.dataTransfer) {
          entries = await window.jbExtractDroppedFiles(ev.dataTransfer);
        } else if (ev.dataTransfer?.files?.length) {
          entries = [...ev.dataTransfer.files].map((file) => ({ file, subpath: "" }));
        }
        if (entries.length) await uploadFilesToTarget(targetKey, entries);
      });
    });

    // Live search filter
    const searchEl = main.querySelector("#jbfSearchInput");
    if (searchEl) {
      searchEl.addEventListener("input", () => {
        searchQuery = searchEl.value;
        renderFilesFinder({ main, clientList, customFolders, currentFolder }).then(() => {
          const nextSearch = main.querySelector("#jbfSearchInput");
          if (nextSearch) {
            nextSearch.focus();
            nextSearch.setSelectionRange(nextSearch.value.length, nextSearch.value.length);
          }
        });
      });
    }
  }

  window.jbRenderFilesFinder = renderFilesFinder;
})();
