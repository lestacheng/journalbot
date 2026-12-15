/* Stage 1: HK CPA Engagement PBC Checklist & 12-Month (+ Post-YE) Bank Continuity UI.
 * Unified with JournalBot Sales / Invoices iOS design system.
 */
(() => {
  const h = (s) => (typeof jbEsc === "function" ? jbEsc(s) : esc(s));
  const isTc = () => typeof language === "undefined" || language !== "en";
  const L = (tc, en) => (isTc() ? tc : en);

  const TICK_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" width="14" height="14" aria-hidden="true"><path d="M4.5 10.5 8.2 14.2 15.8 6.2"/></svg>';
  const CROSS_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" width="14" height="14" aria-hidden="true"><path d="M6 6l8 8M14 6l-8 8"/></svg>';
  const WARN_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14" aria-hidden="true"><path d="M10 6v5M10 14.2h.01"/></svg>';

  let selectedFyEnd = "";
  let activeBankIdx = 0;
  let activePbcTab = "buckets";

  function ensurePbcStyles() {
    if (document.getElementById("jb-pbc-styles")) return;
    const st = document.createElement("style");
    st.id = "jb-pbc-styles";
    st.textContent = `
      .pbc-grid-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 16px; }
      @media (max-width: 960px) { .pbc-grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      .pbc-kpi { background: var(--card, #fff); border: 1px solid var(--border, #e5e7eb); border-radius: 14px; padding: 14px 16px; display: flex; flex-direction: column; gap: 6px; }
      .pbc-kpi-lbl { font-size: 12px; color: var(--muted, #64748b); font-weight: 500; }
      .pbc-kpi-val { font-size: 22px; font-weight: 700; display: flex; align-items: center; gap: 8px; }
      .pbc-kpi-sub { font-size: 12px; color: var(--muted, #64748b); }
      .pbc-bar { height: 7px; border-radius: 999px; background: var(--bg-subtle, #eef2f6); overflow: hidden; margin-top: 2px; }
      .pbc-bar > span { display: block; height: 100%; border-radius: 999px; background: #16a34a; transition: width .25s ease; }

      .pbc-icon { width: 26px; height: 26px; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .pbc-icon.ok { background: #dcfce7; color: #15803d; }
      .pbc-icon.warn { background: #fef3c7; color: #b45309; }
      .pbc-icon.bad { background: #fee2e2; color: #b91c1c; }
      .pbc-icon.na { background: #f1f5f9; color: #64748b; }

      .pbc-pill { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 600; padding: 3px 9px; border-radius: 999px; white-space: nowrap; }
      .pbc-pill.ok { background: #dcfce7; color: #15803d; }
      .pbc-pill.warn { background: #fef3c7; color: #b45309; }
      .pbc-pill.bad { background: #fee2e2; color: #b91c1c; }
      .pbc-pill.na { background: #f1f5f9; color: #64748b; }

      .pbc-section { margin-bottom: 18px; }
      .pbc-sec-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 18px; border-bottom: 1px solid var(--border, #e5e7eb); flex-wrap: wrap; }
      .pbc-sec-head h2 { margin: 0; font-size: 15px; font-weight: 700; }
      .pbc-sec-head p { margin: 2px 0 0; font-size: 12.5px; color: var(--muted, #64748b); }

      .pbc-bucket-list { display: flex; flex-direction: column; }
      .pbc-bucket-row { border-bottom: 1px solid var(--border, #e5e7eb); }
      .pbc-bucket-row:last-child { border-bottom: 0; }
      .pbc-bucket-head { display: grid; grid-template-columns: 20px 32px minmax(0, 1fr) auto; gap: 12px; padding: 14px 18px; align-items: center; cursor: pointer; transition: background 0.12s ease; }
      .pbc-bucket-head:hover { background: var(--bg-subtle, #f8fafc); }
      .pbc-acc-chev { width: 18px; height: 18px; display: inline-flex; align-items: center; justify-content: center; color: var(--muted, #64748b); transition: transform 0.16s ease; }
      .pbc-bucket-row.is-open .pbc-acc-chev { transform: rotate(90deg); color: var(--fg, #0f172a); }
      .pbc-bucket-body { display: none; padding: 0 18px 14px 74px; }
      .pbc-bucket-row.is-open .pbc-bucket-body { display: block; }
      .pbc-bucket-title { font-weight: 600; font-size: 14px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .pbc-bucket-desc { font-size: 12.5px; color: var(--muted, #64748b); margin: 4px 0 8px; }
      .pbc-req-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
      .pbc-req-chip { font-size: 11.5px; padding: 2px 8px; border-radius: 6px; background: var(--bg-subtle, #f3f6fa); color: var(--fg, #1e293b); border: 1px solid var(--border, #e5e7eb); }
      .pbc-file-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
      .pbc-file-chip { font-size: 11.5px; padding: 2px 8px; border-radius: 999px; background: #eff6ff; color: #1d4ed8; border: 1px solid #dbeafe; text-decoration: none; }
      .pbc-file-chip:hover { text-decoration: underline; }
      .pbc-file-chip.approved { background: #ecfdf5; color: #047857; border-color: #bbf7d0; }
      .pbc-note-box { margin-top: 6px; font-size: 12px; color: var(--muted, #475569); background: var(--bg-subtle, #f8fafc); padding: 6px 10px; border-radius: 8px; border-left: 3px solid #94a3b8; }
      .pbc-row-acts { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; justify-content: flex-end; }

      .pbc-months-grid { display: grid; grid-template-columns: repeat(13, minmax(64px, 1fr)); gap: 6px; padding: 14px 18px; overflow-x: auto; }
      @media (max-width: 1100px) { .pbc-months-grid { grid-template-columns: repeat(7, minmax(72px, 1fr)); } }
      .pbc-month-tile { border: 1px solid var(--border, #e5e7eb); border-radius: 10px; padding: 8px 6px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 4px; background: var(--card, #fff); }
      .pbc-month-tile.ok { border-color: #86efac; background: #f0fdf4; }
      .pbc-month-tile.bad { border-color: #fca5a5; background: #fef2f2; }
      .pbc-month-tile.warn { border-color: #fcd34d; background: #fffbeb; }
      .pbc-month-tile.missing { border-style: dashed; border-color: #cbd5e1; background: var(--bg-subtle, #f8fafc); }
      .pbc-month-tile.post-ye { box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.25); }
      .pbc-month-ym { font-size: 11.5px; font-weight: 700; color: var(--fg, #0f172a); }
      .pbc-month-tag { font-size: 10px; font-weight: 600; color: #2563eb; background: #dbeafe; padding: 1px 5px; border-radius: 4px; }
      .pbc-month-st { font-size: 10.5px; color: var(--muted, #64748b); }

      .pbc-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
      @media (max-width: 900px) { .pbc-grid-2 { grid-template-columns: 1fr; } }
      .pbc-check-line { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 18px; border-bottom: 1px solid var(--border, #e5e7eb); }
      .pbc-check-line:last-child { border-bottom: 0; }
      .pbc-fy-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .pbc-fy-bar input[type="date"] { height: 34px; border-radius: 999px; border: 1px solid var(--border, #d1d5db); padding: 0 12px; font-size: 13px; background: var(--card, #fff); color: var(--fg, #111827); }
    `;
    document.head.appendChild(st);
  }

  function fmtAmt(v) {
    if (v === null || v === undefined || Number.isNaN(Number(v))) return "—";
    return Number(v).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function statusVisual(st) {
    if (st === "verified") return { cls: "ok", icon: TICK_SVG, label: L("已收齊及核實", "Received & Verified") };
    if (st === "waived") return { cls: "na", icon: "—", label: L("不適用 / 豁免", "N/A (Waived)") };
    if (st === "uploaded" || st === "partial") return { cls: "warn", icon: WARN_SVG, label: L("已上載待核實", "Uploaded · Review") };
    return { cls: "bad", icon: CROSS_SVG, label: L("欠交", "Missing") };
  }

  function shell(title, fyBadge, actionsHtml, bodyHtml) {
    if (typeof window.jbAcctEnsureStyles === "function") window.jbAcctEnsureStyles();
    ensurePbcStyles();
    return `<div class="ios-sales ios-accounting">
      <nav class="ios-crumb" aria-label="Breadcrumb"><button type="button" data-jump="files">${h(L("檔案", "Files"))}</button><span class="sep">›</span><span>${h(title)}</span></nav>
      <div class="ios-title-row">
        <div><h1>${h(title)}${fyBadge ? `<span class="ios-title-meta"><span class="ios-badge">${h(fyBadge)}</span></span>` : ""}</h1></div>
        ${actionsHtml ? `<div class="ios-actions"><div class="ios-actions ios-inv-title-actions">${actionsHtml}</div></div>` : ""}
      </div>
      ${bodyHtml}
    </div>`;
  }

  async function renderPbcChecklistPage(client, opts = {}) {
    const main = document.getElementById("main");
    const pageTitle = L("審計資料清單 (PBC)", "PBC Checklist");
    if (!client) {
      main.innerHTML = shell(pageTitle, "", "", `<div class="ios-card"><div class="ios-empty"><strong>${h(L("請先選擇客戶", "Select a client first"))}</strong><p>${h(L("選擇會計客戶以檢視年度審計資料清單及銀行月結單連續性檢查。", "Choose an accounting client to view its annual PBC checklist and bank statement continuity."))}</p></div></div>`);
      return;
    }

    main.innerHTML = shell(pageTitle, "", "", `<p class="muted">${h(L("正在載入審計資料清單及核對銀行月結單…", "Loading PBC checklist and checking bank continuity…"))}</p>`);

    try {
      const qs = new URLSearchParams({ client: String(client) });
      if (selectedFyEnd) qs.set("fy_end", selectedFyEnd);
      if (opts.rescan) qs.set("rescan", "1");

      const data = await fetch("/books/pbc-checklist?" + qs.toString()).then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || r.statusText);
        return d;
      });
      selectedFyEnd = data.fy_end;

      const cur = data.currency || "HKD";
      const buckets = data.buckets || [];
      const bc = data.bank_continuity || { accounts: [], summary: {} };
      const ob = data.opening_balances || {};
      const un = data.unresolved || {};
      const verifiedBuckets = buckets.filter((b) => b.status === "verified" || b.status === "waived").length;

      const fyLabel = `FY ${data.fy_start} → ${data.fy_end}`;
      const actions = `<button type="button" class="btn primary" data-jump="files">${h(L("上載檔案", "Upload Files"))}</button>`;

      // Clamp active bank account tab
      const accounts = bc.accounts || [];
      if (activeBankIdx >= accounts.length) activeBankIdx = 0;
      const activeAcc = accounts[activeBankIdx] || { account_key: "Primary Bank Account", timeline: [], received_count: 0, verified_count: 0, missing_count: 13, continuity_breaks: 0, out_of_period_scans: [] };

      const bankKpiOk = bc.summary.all_continuous;
      const unKpiOk = (un.total_count || 0) === 0;

      const body = `
        <div class="pbc-grid-4">
          <div class="pbc-kpi">
            <span class="pbc-kpi-lbl">${h(L("整體準備度", "Engagement Readiness"))}</span>
            <div class="pbc-kpi-val">
              <span>${data.readiness_pct}%</span>
              <span class="pbc-icon ${data.readiness_pct === 100 ? "ok" : data.readiness_pct >= 50 ? "warn" : "bad"}">${data.readiness_pct === 100 ? TICK_SVG : WARN_SVG}</span>
            </div>
            <div class="pbc-bar"><span style="width:${data.readiness_pct}%"></span></div>
          </div>

          <div class="pbc-kpi">
            <span class="pbc-kpi-lbl">${h(L("必備文件類別 (5 大類)", "Required Document Buckets"))}</span>
            <div class="pbc-kpi-val">
              <span>${verifiedBuckets} / 5</span>
              <span class="pbc-icon ${verifiedBuckets === 5 ? "ok" : "warn"}">${verifiedBuckets === 5 ? TICK_SVG : WARN_SVG}</span>
            </div>
          </div>

          <div class="pbc-kpi">
            <span class="pbc-kpi-lbl">${h(L("銀行月結單連續性 (12+1 個月)", "Bank Continuity (12+1 Mo)"))}</span>
            <div class="pbc-kpi-val">
              <span>${activeAcc.verified_count} / 13</span>
              <span class="pbc-icon ${bankKpiOk ? "ok" : bc.summary.continuity_breaks_count > 0 ? "bad" : "warn"}">${bankKpiOk ? TICK_SVG : bc.summary.continuity_breaks_count > 0 ? CROSS_SVG : WARN_SVG}</span>
            </div>
          </div>

          <div class="pbc-kpi">
            <span class="pbc-kpi-lbl">${h(L("未解決事項", "Unresolved Items"))}</span>
            <div class="pbc-kpi-val">
              <span>${un.total_count || 0}</span>
              <span class="pbc-icon ${unKpiOk ? "ok" : "warn"}">${unKpiOk ? TICK_SVG : WARN_SVG}</span>
            </div>
          </div>
        </div>

        <div class="ios-actions ios-inv-actions" role="tablist" style="margin-bottom:14px;">
          <button type="button" role="tab" class="btn ${activePbcTab === "buckets" ? "primary" : ""}" aria-selected="${activePbcTab === "buckets"}" data-pbc-tab="buckets">${h(L("必備審計資料", "PBC Document Buckets"))}</button>
          <button type="button" role="tab" class="btn ${activePbcTab === "bank" ? "primary" : ""}" aria-selected="${activePbcTab === "bank"}" data-pbc-tab="bank">${h(L("銀行月結單核對", "Bank Statement Checker"))}</button>
          <button type="button" role="tab" class="btn ${activePbcTab === "opening" ? "primary" : ""}" aria-selected="${activePbcTab === "opening"}" data-pbc-tab="opening">${h(L("期初結餘核對", "Opening Balances Check"))}</button>
          <button type="button" role="tab" class="btn ${activePbcTab === "unresolved" ? "primary" : ""}" aria-selected="${activePbcTab === "unresolved"}" data-pbc-tab="unresolved">${h(L(`未解決事項 (${un.total_count || 0})`, `Unresolved Items (${un.total_count || 0})`))}</button>
        </div>

        <!-- Section 1: 5 Required Document Buckets -->
        ${activePbcTab === "buckets" ? `<div class="ios-card pbc-section">
          <div class="pbc-sec-head">
            <div>
              <h2>${h(L("必備審計資料清單（5 大類別）", "Required PBC Document Buckets (5 Categories)"))}</h2>
            </div>
          </div>
          <div class="pbc-bucket-list">
            ${buckets.map((b) => {
              const vis = statusVisual(b.status);
              const title = isTc() ? b.title_tc : b.title_en;
              const reqDocs = isTc() ? b.required_docs_tc : b.required_docs_en;
              const expandedSet = (window.__jbPbcExpandedBuckets = window.__jbPbcExpandedBuckets || new Set());
              const isOpen = expandedSet.has(b.key);
              return `<div class="pbc-bucket-row${isOpen ? " is-open" : ""}" data-pbc-bucket="${h(b.key)}">
                <div class="pbc-bucket-head" data-pbc-acc-toggle="${h(b.key)}" role="button" tabindex="0" aria-expanded="${isOpen ? "true" : "false"}">
                  <span class="pbc-acc-chev" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span>
                  <span class="pbc-icon ${vis.cls}" title="${h(vis.label)}">${vis.icon}</span>
                  <div class="pbc-bucket-title">
                    <span>${h(title)}</span>
                    <span class="pbc-pill ${vis.cls}">${vis.icon} ${h(vis.label)}</span>
                    ${b.file_count ? `<span class="ios-badge">${h(L(`${b.file_count} 份檔案（${b.approved_count} 已批核）`, `${b.file_count} file(s) (${b.approved_count} approved)`))}</span>` : ""}
                  </div>
                  <div class="pbc-row-acts">
                    ${b.status !== "verified"
                      ? `<button type="button" class="btn small" data-pbc-set="${h(b.key)}" data-pbc-status="verified">${h(L("✓ 標記核實", "✓ Verify"))}</button>`
                      : `<button type="button" class="btn small" data-pbc-set="${h(b.key)}" data-pbc-status="">${h(L("重設自動", "Auto"))}</button>`}
                    ${b.status !== "waived"
                      ? `<button type="button" class="btn small" data-pbc-set="${h(b.key)}" data-pbc-status="waived">${h(L("不適用", "N/A"))}</button>`
                      : ""}
                    <button type="button" class="btn small" data-pbc-note="${h(b.key)}" data-pbc-cur-note="${h(b.note || "")}">${h(L("備註", "Note"))}</button>
                  </div>
                </div>
                <div class="pbc-bucket-body">
                  <div class="pbc-req-chips">
                    ${reqDocs.map((d) => `<span class="pbc-req-chip">${h(d)}</span>`).join("")}
                  </div>
                  ${b.files.length ? `<div class="pbc-file-chips">
                    ${b.files.map((f) => f.id
                      ? `<a class="pbc-file-chip ${f.review_status === "approved" ? "approved" : ""}" href="/books/files/${encodeURIComponent(f.id)}?client=${encodeURIComponent(client)}" target="_blank" rel="noopener" title="${h(f.category || f.review_status)}">${f.review_status === "approved" ? "✓ " : ""}${h(f.name)}</a>`
                      : `<span class="pbc-file-chip ${f.review_status === "approved" ? "approved" : ""}" title="${h(f.category || f.review_status)}">${f.review_status === "approved" ? "✓ " : ""}${h(f.name)}</span>`).join("")}
                  </div>` : ""}
                  ${b.note ? `<div class="pbc-note-box">${h(L("備註：", "Note: "))}${h(b.note)}</div>` : ""}
                </div>
              </div>`;
            }).join("")}
          </div>
        </div>` : ""}

        <!-- Section 2: 12-Month + Post-YE Bank Continuity Checker -->
        ${activePbcTab === "bank" ? `<div class="ios-card pbc-section">
          <div class="pbc-sec-head">
            <div>
              <h2>${h(L("銀行月結單連續性檢查（12 個月 + 年結後第 1 個月）", "12-Month + Post-YE Bank Statement Continuity Checker"))}</h2>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn small" data-jump="bank">${h(L("前往銀行對賬", "Bank Reconciliation"))}</button>
            </div>
          </div>

          ${accounts.length > 1 ? `<div style="padding:10px 18px 0;display:flex;gap:8px;flex-wrap:wrap;">
            ${accounts.map((a, idx) => `<button type="button" class="btn small ${idx === activeBankIdx ? "primary" : ""}" data-pbc-bank-idx="${idx}">${h(a.account_key)} (${a.verified_count}/13)</button>`).join("")}
          </div>` : `<div style="padding:10px 18px 0;font-size:13px;font-weight:600;color:var(--fg,#0f172a);">${h(activeAcc.account_key)}</div>`}

          ${activeAcc.out_of_period_scans && activeAcc.out_of_period_scans.length ? `
            <div style="margin:10px 18px 0;padding:10px 12px;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;font-size:12.5px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
              <span>${h(L(
                `偵測到 ${activeAcc.out_of_period_scans.length} 份屬於其他財政年度的銀行月結單（如 ${activeAcc.out_of_period_scans.map((s) => s.ym).slice(0, 4).join("、")}）。`,
                `Detected ${activeAcc.out_of_period_scans.length} scanned bank statement(s) outside this FY (${activeAcc.out_of_period_scans.map((s) => s.ym).slice(0, 4).join(", ")}).`
              ))}</span>
              <button type="button" class="btn small" id="pbcJumpOtherFy" data-ym="${h(activeAcc.out_of_period_scans[0].ym)}">${h(L("切換至該財政年度", "Switch to that FY"))}</button>
            </div>
          ` : ""}

          <div class="pbc-months-grid">
            ${(activeAcc.timeline || []).map((m) => {
              const cls = m.status === "verified" ? "ok" : m.status === "mismatch" ? "bad" : (m.status === "partial" || m.status === "imported_only") ? "warn" : "missing";
              const icon = m.status === "verified" ? TICK_SVG : m.status === "mismatch" ? CROSS_SVG : (m.status === "partial" || m.status === "imported_only") ? WARN_SVG : "—";
              const stLabel = m.status === "verified" ? L("已核實", "OK")
                : m.status === "mismatch" ? L("結餘不符", "Break")
                : m.status === "imported_only" ? L(`${m.imported_lines}筆流水`, `${m.imported_lines} lines`)
                : m.status === "partial" ? L("缺結餘", "Partial")
                : L("缺漏", "Missing");
              return `<div class="pbc-month-tile ${cls} ${m.is_post_ye ? "post-ye" : ""}" title="${h(m.file_name || m.ym)}">
                <span class="pbc-month-ym">${h(m.ym)}</span>
                ${m.is_post_ye ? `<span class="pbc-month-tag">${h(L("期後", "Post-YE"))}</span>` : ""}
                <span class="pbc-icon ${cls === "missing" ? "na" : cls}" style="width:22px;height:22px;">${icon}</span>
                <span class="pbc-month-st">${h(stLabel)}</span>
              </div>`;
            }).join("")}
          </div>

          <div class="ios-table-wrap ios-inv-table acct-table" style="border-radius:0 0 14px 14px;border:0;border-top:1px solid var(--border,#e5e7eb);">
            <table>
              <thead><tr>
                <th>${h(L("月份", "Month"))}</th>
                <th>${h(L("來源月結單", "Statement File"))}</th>
                <th class="num">${h(L(`期初結餘 (${cur})`, `Opening (${cur})`))}</th>
                <th class="num">${h(L("存入", "In"))}</th>
                <th class="num">${h(L("提取", "Out"))}</th>
                <th class="num">${h(L(`期末結餘 (${cur})`, `Closing (${cur})`))}</th>
                <th>${h(L("內部核對", "Internal"))}</th>
                <th>${h(L("跨月連續性 (上月 C/F == 本月 B/F)", "Continuity (Prev C/F == B/F)"))}</th>
              </tr></thead>
              <tbody>
                ${(activeAcc.timeline || []).map((m) => {
                  const intBadge = m.internal_balanced === true
                    ? `<span class="pbc-pill ok">${TICK_SVG} 0.00</span>`
                    : m.internal_balanced === false
                      ? `<span class="pbc-pill bad">${CROSS_SVG} ${h(fmtAmt(m.internal_variance))}</span>`
                      : "—";
                  const contBadge = m.continuity_ok === true
                    ? `<span class="pbc-pill ok">${TICK_SVG} 0.00</span>`
                    : m.continuity_ok === false
                      ? `<span class="pbc-pill bad">${CROSS_SVG} ${h(L("差異 ", "Var "))}${h(fmtAmt(m.continuity_variance))}</span>`
                      : m.status === "missing"
                        ? `<span class="pbc-pill bad">${h(L("欠交月結單", "Missing"))}</span>`
                        : `<span class="muted" style="font-size:12px;">${h(m.prev_ym ? "—" : L("首月基準", "Baseline"))}</span>`;
                  return `<tr>
                    <td><strong>${h(m.ym)}</strong> ${m.is_post_ye ? `<span class="pbc-month-tag">${h(L("期後", "Post-YE"))}</span>` : ""}</td>
                    <td>${m.file_name ? h(m.file_name) : m.imported_lines ? `<span class="muted">${h(L(`已匯入 ${m.imported_lines} 筆流水（未附 PDF）`, `${m.imported_lines} imported lines (no PDF)`))}</span>` : `<span class="muted">—</span>`}</td>
                    <td class="num">${h(fmtAmt(m.opening_balance))}</td>
                    <td class="num">${m.status === "missing" ? "—" : h(fmtAmt(m.total_in))}</td>
                    <td class="num">${m.status === "missing" ? "—" : h(fmtAmt(m.total_out))}</td>
                    <td class="num">${h(fmtAmt(m.closing_balance))}</td>
                    <td>${intBadge}</td>
                    <td>${contBadge}</td>
                  </tr>`;
                }).join("")}
              </tbody>
            </table>
          </div>
        </div>` : ""}

        <!-- Section 3: Opening Balances -->
        ${activePbcTab === "opening" ? `<div class="ios-card pbc-section">
            <div class="pbc-sec-head">
              <div>
                <h2>${h(L("期初結餘核對", "Opening Balances Check"))}</h2>
                <p>${h(L("確保承前試算表、銀行結餘及保留盈餘已平衡入賬。", "Confirm prior-year TB, bank balance & retained earnings are posted and balanced."))}</p>
              </div>
              <button type="button" class="btn small" data-jump="conversion_balances">${h(L("期初結餘設定", "Opening Balances"))}</button>
            </div>
            <div style="padding:14px 18px;">
              ${(() => {
                const vis = statusVisual(ob.status);
                return `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;flex-wrap:wrap;">
                  <span class="pbc-pill ${vis.cls}">${vis.icon} ${h(vis.label)}</span>
                  <div style="display:flex;gap:6px;">
                    ${ob.status !== "verified"
                      ? `<button type="button" class="btn small" data-pbc-set="opening_balances" data-pbc-status="verified">${h(L("✓ 標記核實", "✓ Verify"))}</button>`
                      : `<button type="button" class="btn small" data-pbc-set="opening_balances" data-pbc-status="">${h(L("重設自動", "Auto"))}</button>`}
                    <button type="button" class="btn small" data-pbc-note="opening_balances" data-pbc-cur-note="${h(ob.note || "")}">${h(L("備註", "Note"))}</button>
                  </div>
                </div>`;
              })()}
              <p style="margin:0 0 8px;font-size:13px;">
                ${ob.entries_count
                  ? h(L(`已過賬 ${ob.entries_count} 筆期初/前期分錄，總額 ${cur} ${fmtAmt(ob.total_debit)}（借貸平衡）。`, `${ob.entries_count} posted opening/prior entry(ies), total ${cur} ${fmtAmt(ob.total_debit)} (balanced).`))
                  : h(L("尚未偵測到期初結餘分錄。請於「會計 → 期初結餘」輸入上年度審計後結餘。", "No opening balance entries found yet. Enter prior audited balances under Accounting → Opening balances."))}
              </p>
              ${ob.note ? `<div class="pbc-note-box">${h(L("備註：", "Note: "))}${h(ob.note)}</div>` : ""}
            </div>
          </div>` : ""}

        <!-- Section 4: Unresolved Items -->
        ${activePbcTab === "unresolved" ? `<div class="ios-card pbc-section">
            <div class="pbc-sec-head">
              <div>
                <h2>${h(L("未解決事項總覽", "Unresolved Items"))}</h2>
                <p>${h(L("結賬及編製審計報告前必須處理的所有待辦及異常項目。", "Open items that must be cleared before finalising TB & draft audit report."))}</p>
              </div>
              <span class="pbc-pill ${unKpiOk ? "ok" : "warn"}">${unKpiOk ? TICK_SVG : WARN_SVG} ${un.total_count || 0}</span>
            </div>
            <div>
              ${[
                { label: L("未進行 AI 分析的檔案", "Unanalysed uploaded files"), count: un.unanalysed_files_count || 0, jump: "document_register" },
                { label: L("待批核 / 標記 [NEEDS_REVIEW] 文件", "Pending / [NEEDS_REVIEW] documents"), count: un.pending_reviews_count || 0, jump: "document_register" },
                { label: L("未解決審計異常", "Open audit exceptions"), count: un.open_exceptions_count || 0, jump: "document_register" },
                { label: L("本年度未對賬銀行流水", "Unreconciled bank lines in FY"), count: un.unreconciled_bank_lines_count || 0, jump: "bank" },
                { label: L("本年度草稿日記賬（未過賬）", "Draft manual journals in FY"), count: un.draft_journals_count || 0, jump: "journal" },
              ].map((row) => `<div class="pbc-check-line">
                <div style="display:flex;align-items:center;gap:10px;">
                  <span class="pbc-icon ${row.count === 0 ? "ok" : "warn"}" style="width:22px;height:22px;">${row.count === 0 ? TICK_SVG : WARN_SVG}</span>
                  <span style="font-size:13.5px;">${h(row.label)}</span>
                </div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="pbc-pill ${row.count === 0 ? "ok" : "warn"}">${row.count}</span>
                  ${row.count > 0 ? `<button type="button" class="btn small" data-jump="${h(row.jump)}">${h(L("前往處理", "Resolve"))}</button>` : ""}
                </div>
              </div>`).join("")}
            </div>
          </div>` : ""}
      `;

      main.innerHTML = shell(pageTitle, fyLabel, actions, body);

      // Wire PBC section tabs
      main.querySelectorAll("[data-pbc-tab]").forEach((btn) => {
        btn.onclick = () => {
          activePbcTab = btn.dataset.pbcTab || "buckets";
          renderPbcChecklistPage(client);
        };
      });

      // Wire FY date picker
      const fyInput = main.querySelector("#pbcFyEndInput");
      if (fyInput) {
        fyInput.onchange = () => {
          selectedFyEnd = fyInput.value;
          activeBankIdx = 0;
          renderPbcChecklistPage(client);
        };
      }

      // Wire Rescan Bank PDFs
      const rescanBtn = main.querySelector("#pbcRescanBtn");
      if (rescanBtn) {
        rescanBtn.onclick = () => renderPbcChecklistPage(client, { rescan: true });
      }

      // Wire PBC bucket accordion toggle
      const expandedSet = (window.__jbPbcExpandedBuckets = window.__jbPbcExpandedBuckets || new Set());
      main.querySelectorAll("[data-pbc-acc-toggle]").forEach((head) => {
        const toggle = () => {
          const key = head.dataset.pbcAccToggle;
          const row = head.closest(".pbc-bucket-row");
          if (!row) return;
          const willOpen = !row.classList.contains("is-open");
          row.classList.toggle("is-open", willOpen);
          head.setAttribute("aria-expanded", String(willOpen));
          if (willOpen) expandedSet.add(key);
          else expandedSet.delete(key);
        };
        head.addEventListener("click", (ev) => {
          if (ev.target.closest("button, a, input")) return;
          toggle();
        });
        head.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            toggle();
          }
        });
      });

      // Wire Bank account sub-tabs
      main.querySelectorAll("[data-pbc-bank-idx]").forEach((btn) => {
        btn.onclick = () => {
          activeBankIdx = Number(btn.dataset.pbcBankIdx) || 0;
          renderPbcChecklistPage(client);
        };
      });

      // Wire Switch to other FY button
      const jumpFyBtn = main.querySelector("#pbcJumpOtherFy");
      if (jumpFyBtn) {
        jumpFyBtn.onclick = () => {
          const ym = jumpFyBtn.dataset.ym || "";
          const [y, m] = ym.split("-").map(Number);
          if (y && m) {
            const targetEndYear = m <= 3 ? y : y + 1;
            selectedFyEnd = `${targetEndYear}-03-31`;
            activeBankIdx = 0;
            renderPbcChecklistPage(client);
          }
        };
      }

      // Wire manual Verify / N/A / Auto buttons
      main.querySelectorAll("[data-pbc-set]").forEach((btn) => {
        btn.onclick = async () => {
          const itemKey = btn.dataset.pbcSet;
          const status = btn.dataset.pbcStatus;
          btn.disabled = true;
          try {
            const r = await fetch("/books/pbc-checklist/item", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ client, fy_end: data.fy_end, item_key: itemKey, status }),
            });
            const d = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(d.error || r.statusText);
            if (typeof showNotice === "function") showNotice(L("已更新審計資料狀態", "PBC item updated"), true);
            renderPbcChecklistPage(client);
          } catch (e) {
            if (typeof showNotice === "function") showNotice(e.message || String(e), false);
            btn.disabled = false;
          }
        };
      });

      // Wire Note buttons
      main.querySelectorAll("[data-pbc-note]").forEach((btn) => {
        btn.onclick = async () => {
          const itemKey = btn.dataset.pbcNote;
          const curNote = btn.dataset.pbcCurNote || "";
          const next = window.prompt(L("輸入審計資料備註（留空則清除）：", "Enter PBC note (leave blank to clear):"), curNote);
          if (next === null) return;
          try {
            const r = await fetch("/books/pbc-checklist/item", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ client, fy_end: data.fy_end, item_key: itemKey, note: next }),
            });
            const d = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(d.error || r.statusText);
            if (typeof showNotice === "function") showNotice(L("已儲存備註", "Note saved"), true);
            renderPbcChecklistPage(client);
          } catch (e) {
            if (typeof showNotice === "function") showNotice(e.message || String(e), false);
          }
        };
      });
    } catch (e) {
      main.innerHTML = shell(pageTitle, "", "", `<div class="ios-card"><div class="ios-card-b"><p class="bad">${h(e.message || String(e))}</p></div></div>`);
    }
  }

  window.renderPbcChecklistPage = renderPbcChecklistPage;
})();
