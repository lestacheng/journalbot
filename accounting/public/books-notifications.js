/* Global Top-Nav Bell Notification for Background AI Processing Tasks
 * Stays alive across all modules so users can navigate freely while AI batch jobs run on the server.
 */
(() => {
  const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const isTc = () => typeof language === "undefined" || language !== "en";
  const L = (tc, en) => (isTc() ? tc : en);

  function ensureBellStyles() {
    if (document.getElementById("jb-bell-styles")) return;
    const st = document.createElement("style");
    st.id = "jb-bell-styles";
    st.textContent = `
      @keyframes jbBellPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.14); } }
      .jb-bell-wrap { position: relative; display: inline-flex; align-items: center; flex: 0 0 auto; }
      .jb-bell-btn { position: relative; width: 36px; height: 36px; display: grid; place-items: center; padding: 0; border: 1px solid var(--line, #cbd5e1); border-radius: 999px; background: var(--card, #fff); color: var(--ink, #0f172a); box-shadow: 0 2px 8px rgba(0,0,0,.08); cursor: pointer; transition: background .15s, border-color .15s, box-shadow .15s; }
      .jb-bell-btn:hover { background: var(--bg-subtle, #f1f5f9); border-color: rgba(148, 163, 184, 0.45); box-shadow: 0 3px 10px rgba(15, 23, 42, 0.1); }
      .jb-bell-btn svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
      .pd-topbar > .jb-bell-wrap { margin-left: -6px; }
      .pd-topbar:not(:has(.pd-topbar-center)) > .jb-bell-wrap { margin-left: auto; }
      .pd-topbar .jb-bell-btn { border: 1px solid rgba(148, 163, 184, 0.28); background: #ffffff; color: #334155; box-shadow: 0 2px 6px rgba(15, 23, 42, 0.06); }
      .pd-topbar .jb-bell-btn:hover { background: #ffffff; color: #0f172a; border-color: rgba(148, 163, 184, 0.48); }
      html[data-theme="dark"] .pd-topbar .jb-bell-btn { background: #1e293b; border-color: rgba(255, 255, 255, 0.14); color: #f8fafc; }
      html[data-theme="dark"] .pd-topbar .jb-bell-btn:hover { background: #334155; color: #ffffff; }
      .jb-bell-badge { position: absolute; top: -4px; right: -4px; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 999px; font-size: 10px; font-weight: 700; line-height: 16px; text-align: center; color: #fff; background: var(--accent, #2563eb); box-shadow: 0 0 0 2px var(--card, #fff); pointer-events: none; }
      .jb-bell-badge.running { background: #168351; animation: jbBellPulse 1.6s infinite; }
      .jb-bell-badge.done { background: #168351; min-width: 9px; height: 9px; padding: 0; top: 3px; right: 3px; }
      .jb-bell-badge.crm-urgent { background: #dc2626; }
      .jb-bell-sec-title { padding: 8px 14px 4px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--muted,#64748b); background: var(--bg,#f8fafc); border-bottom: 1px solid var(--line,#e2e8f0); }
      .jb-bell-badge[hidden] { display: none !important; }
      .jb-bell-panel { position: absolute; top: calc(100% + 8px); right: 0; width: min(370px, 92vw); max-height: 460px; background: var(--card, #fff); border: 1px solid var(--border, #e5e7eb); border-radius: 14px; box-shadow: 0 18px 48px rgba(15,23,42,.18); z-index: 1200; display: flex; flex-direction: column; overflow: hidden; }
      .jb-bell-panel[hidden] { display: none !important; }
      .jb-bell-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 11px 14px; border-bottom: 1px solid var(--border, #e5e7eb); font-size: 13px; font-weight: 700; }
      .jb-bell-list { overflow-y: auto; padding: 8px; display: flex; flex-direction: column; gap: 7px; max-height: 390px; }
      .jb-bell-item { border: 1px solid var(--border, #e5e7eb); border-radius: 10px; padding: 9px 11px; background: var(--bg-subtle, #f8fafc); display: flex; flex-direction: column; gap: 5px; }
      .jb-bell-item-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 12.5px; font-weight: 600; }
      .jb-bell-item-sub { font-size: 11.5px; color: var(--muted, #64748b); line-height: 1.4; }
      .jb-bell-track { width: 100%; height: 5px; border-radius: 999px; background: rgba(15,23,42,.08); overflow: hidden; }
      .jb-bell-fill { height: 100%; border-radius: 999px; background: var(--accent, #168351); transition: width .25s ease; }
      .jb-bell-pill { font-size: 10.5px; font-weight: 700; padding: 2px 7px; border-radius: 999px; white-space: nowrap; }
      .jb-bell-pill.running { background: #dcfce7; color: #15803d; }
      .jb-bell-pill.queued { background: #fef3c7; color: #b45309; }
      .jb-bell-pill.completed { background: #e0f2fe; color: #0369a1; }
      .jb-bell-pill.failed { background: #fee2e2; color: #b91c1c; }
      .jb-bell-pill.cancelled { background: #f1f5f9; color: #475569; }
      .jb-bell-acts { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: 2px; }
    `;
    document.head.appendChild(st);
  }

  let knownStatuses = new Map();
  let unreadDone = false;
  let pollTimer = null;
  let latestJobs = [];
  let latestCrmRem = { overdue: [], due_today: [], upcoming: [], counts: { overdue: 0, due_today: 0, upcoming: 0, urgent: 0 } };
  let panelOpen = false;
  let bellWrapEl = null;
  let bellBtnEl = null;
  let bellBadgeEl = null;
  let bellPanelEl = null;
  let bellHomeParent = null;
  let bellHomeNext = null;

  function syncBellMount() {
    if (!bellWrapEl) return;
    const pdTopbar = document.querySelector("#main .pd-topbar");
    if (pdTopbar) {
      if (bellWrapEl.parentNode !== pdTopbar) {
        const center = pdTopbar.querySelector(":scope > .pd-topbar-center");
        if (center) {
          center.insertAdjacentElement("afterend", bellWrapEl);
        } else {
          pdTopbar.appendChild(bellWrapEl);
        }
      }
      return;
    }
    if (bellHomeParent && bellWrapEl.parentNode !== bellHomeParent) {
      if (bellHomeNext && bellHomeNext.parentNode === bellHomeParent) {
        bellHomeParent.insertBefore(bellWrapEl, bellHomeNext);
      } else {
        bellHomeParent.appendChild(bellWrapEl);
      }
    }
  }

  const getActiveClient = () => document.getElementById("client")?.value || "";

  function jobTitle(j) {
    const p = j.progress || {};
    if (p.title) return p.title;
    if (j.kind === "bucket_analyze") return L("AI 分類文件分析", "AI Category Analysis");
    return L("一鍵自動處理", "One-Click Auto-Process");
  }

  function statusBadge(j) {
    if (j.status === "running") return `<span class="jb-bell-pill running">${esc(L(`處理中 ${j.progress_pct}%`, `Running ${j.progress_pct}%`))}</span>`;
    if (j.status === "queued") return `<span class="jb-bell-pill queued">${esc(L("排隊中", "Queued"))}</span>`;
    if (j.status === "completed") return `<span class="jb-bell-pill completed">${esc(L("已完成", "Completed"))}</span>`;
    if (j.status === "cancelled") return `<span class="jb-bell-pill cancelled">${esc(L("已取消", "Cancelled"))}</span>`;
    return `<span class="jb-bell-pill failed">${esc(L("失敗", "Failed"))}</span>`;
  }

  function renderBellUi() {
    const badge = bellBadgeEl || document.getElementById("aiJobsBellBadge");
    const panel = bellPanelEl || document.getElementById("aiJobsBellPanel");
    if (!badge || !panel) return;

    const activeCount = latestJobs.filter((j) => j.status === "queued" || j.status === "running").length;
    const crmUrgent = Number(latestCrmRem?.counts?.urgent || 0);
    if (crmUrgent > 0) {
      badge.hidden = false;
      badge.className = "jb-bell-badge crm-urgent";
      badge.textContent = String(crmUrgent + activeCount);
    } else if (activeCount > 0) {
      badge.hidden = false;
      badge.className = "jb-bell-badge running";
      badge.textContent = String(activeCount);
    } else if (unreadDone) {
      badge.hidden = false;
      badge.className = "jb-bell-badge done";
      badge.textContent = "";
    } else {
      badge.hidden = true;
    }

    if (!panelOpen) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    const crmUrgentItems = [
      ...(latestCrmRem.overdue || []).map((t) => ({ ...t, _tag: L("已逾期", "Overdue"), _color: "#dc2626" })),
      ...(latestCrmRem.due_today || []).map((t) => ({ ...t, _tag: L("今日到期", "Due Today"), _color: "#d97706" })),
    ];
    const crmRemHtml = crmUrgentItems.length ? (
      '<div class="jb-bell-sec-title">⏰ ' + esc(L("CRM 待辦任務提醒", "CRM Task Reminders")) + ' (' + crmUrgentItems.length + ')</div>' +
      crmUrgentItems.slice(0, 8).map((t) => {
        const linkAttr = t.deal_id ? 'data-bell-crm-open="deal:' + t.deal_id + '"' : t.lead_id ? 'data-bell-crm-open="lead:' + t.lead_id + '"' : t.contact_id ? 'data-bell-crm-open="contact:' + t.contact_id + '"' : '';
        const recLabel = t.deal_name || t.lead_name || t.contact_name || '';
        return '<div class="jb-bell-item"><div class="jb-bell-item-top"><span>' + esc(t.subject) + '</span><span style="font-size:11px;font-weight:700;color:' + t._color + '">' + esc(t._tag) + '</span></div>' +
          '<div class="jb-bell-item-sub">' + esc(t.due_at) + (recLabel ? ' · ' + esc(recLabel) : '') + '</div>' +
          '<div class="jb-bell-acts"><span style="font-size:11px;color:var(--muted,#64748b)">' + esc(t.owner_name || '') + '</span><div style="display:flex;gap:5px">' +
          '<button type="button" class="btn small" data-bell-crm-done="' + t.id + '">' + esc(L("標記完成", "Mark done")) + '</button>' +
          (linkAttr ? '<button type="button" class="btn small" ' + linkAttr + '>' + esc(L("查看記錄", "View")) + '</button>' : '') +
          '</div></div></div>';
      }).join('')
    ) : '';
    panel.innerHTML = `
      <div class="jb-bell-head">
        <span>🔔 ${esc(L("AI 後台處理任務", "AI Background Tasks"))}</span>
        <span style="font-size:11.5px;color:var(--muted,#64748b);font-weight:500;">${activeCount > 0 ? esc(L(`${activeCount} 項進行中`, `${activeCount} running`)) : esc(L("全部就緒", "All idle"))}</span>
      </div>
      <div class="jb-bell-list">
        ${crmRemHtml}
        ${crmRemHtml ? `<div class="jb-bell-sec-title">✨ ${esc(L("AI 後台任務", "AI Background Tasks"))}</div>` : ""}
        ${latestJobs.length
          ? latestJobs.map((j) => {
              const p = j.progress || {};
              const isActive = j.status === "queued" || j.status === "running";
              const stats = j.kind === "bucket_analyze" && p.bucket_key !== "bank_cash"
                ? L(`已分析 ${p.files_processed || 0}/${p.files_total || 0} 份檔案`, `Analysed ${p.files_processed || 0}/${p.files_total || 0} file(s)`)
                : L(`月結單 ${p.bank_pdfs_processed || 0}/${p.bank_pdfs_total || 0} · 匯入 ${p.bank_lines_added || 0} · 入賬 ${p.auto_posted_count || 0}`, `PDFs ${p.bank_pdfs_processed || 0}/${p.bank_pdfs_total || 0} · Imported ${p.bank_lines_added || 0} · Booked ${p.auto_posted_count || 0}`);
              const ts = j.created_at ? new Date(j.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "";
              return `
                <div class="jb-bell-item">
                  <div class="jb-bell-item-top">
                    <span>✨ ${esc(jobTitle(j))}</span>
                    ${statusBadge(j)}
                  </div>
                  <div class="jb-bell-item-sub">${esc(j.current_label || stats)}</div>
                  ${isActive ? `<div class="jb-bell-track"><div class="jb-bell-fill" style="width:${Number(j.progress_pct || 0)}%"></div></div>` : ""}
                  ${j.status === "failed" && j.error ? `<div class="jb-bell-item-sub bad">${esc(j.error)}</div>` : ""}
                  <div class="jb-bell-acts">
                    <span style="font-size:11px;color:var(--muted,#64748b)">${esc(ts)}${stats ? ` · ${esc(stats)}` : ""}</span>
                    <div style="display:flex;gap:5px">
                      ${isActive ? `<button type="button" class="btn small" data-bell-cancel="${esc(j.id)}">${esc(L("取消", "Cancel"))}</button>` : ""}
                      ${j.status === "completed" && j.kind === "bucket_analyze" && p.bucket_key !== "bank_cash" ? `<button type="button" class="btn small" data-bell-jump="document_register">${esc(L("文件登記冊", "Doc Register"))}</button>` : ""}
                    </div>
                  </div>
                </div>
              `;
            }).join("")
          : `<p class="muted" style="font-size:12.5px;text-align:center;margin:18px 8px;">${esc(L("目前未有 AI 後台處理記錄。切換至其他模組時，正在執行的 AI 分析仍會在後台持續運作。", "No AI background tasks yet. Active AI jobs keep running safely even when you switch modules."))}</p>`}
      </div>
    `;

    panel.querySelectorAll("[data-bell-cancel]").forEach((btn) => {
      btn.onclick = async () => {
        btn.disabled = true;
        await fetch("/books/batch-jobs/" + encodeURIComponent(btn.dataset.bellCancel) + "/cancel", { method: "POST" }).catch(() => {});
        pollNow();
      };
    });
    panel.querySelectorAll("[data-bell-crm-done]").forEach((btn) => {
      btn.onclick = async () => {
        btn.disabled = true;
        const cid = getActiveClient();
        await fetch("/books/api/crm_toggle_activity_done", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client: cid, id: Number(btn.dataset.bellCrmDone), done: true }) }).catch(() => {});
        pollNow();
        if (typeof render === "function") render();
      };
    });
    panel.querySelectorAll("[data-bell-crm-open]").forEach((btn) => {
      btn.onclick = () => {
        panelOpen = false;
        renderBellUi();
        const [kind, id] = String(btn.dataset.bellCrmOpen || "").split(":");
        if (kind === "deal" && typeof window.jbCrmOpenDeal === "function") window.jbCrmOpenDeal(Number(id));
        else if (kind === "lead" && typeof window.jbCrmOpenLead === "function") window.jbCrmOpenLead(Number(id));
        else if (kind === "contact" && typeof window.jbCrmOpenContact === "function") window.jbCrmOpenContact(Number(id));
      };
    });
    panel.querySelectorAll("[data-bell-jump]").forEach((btn) => {
      btn.onclick = () => {
        panelOpen = false;
        renderBellUi();
        if (typeof selectTab === "function") selectTab(btn.dataset.bellJump);
      };
    });
  }

  async function pollNow() {
    const client = getActiveClient();
    if (!client) return;
    try {
      const r = await fetch("/books/batch-jobs?client=" + encodeURIComponent(client) + "&limit=10");
      if (!r.ok) return;
      const d = await r.json();
      const jobs = Array.isArray(d.jobs) ? d.jobs : [];
      for (const j of jobs) {
        const prev = knownStatuses.get(j.id);
        if ((prev === "queued" || prev === "running") && j.status === "completed") {
          unreadDone = true;
          if (typeof showNotice === "function") {
            showNotice(L(`✅ ${jobTitle(j)}已完成！`, `✅ ${jobTitle(j)} completed!`), true);
          }
          window.dispatchEvent(new CustomEvent("jb-batch-job-finished", { detail: { job: j } }));
        } else if ((prev === "queued" || prev === "running") && j.status === "failed") {
          unreadDone = true;
          if (typeof showNotice === "function") {
            showNotice(L(`❌ ${jobTitle(j)}失敗：${j.error || ""}`, `❌ ${jobTitle(j)} failed: ${j.error || ""}`), false);
          }
        }
        knownStatuses.set(j.id, j.status);
      }
      latestJobs = jobs;
      try {
        const cr = await fetch("/books/api/crm_get_reminders?client=" + encodeURIComponent(client));
        if (cr.ok) latestCrmRem = await cr.json();
      } catch {}
      renderBellUi();

      const hasActive = jobs.some((j) => j.status === "queued" || j.status === "running");
      if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
      if (hasActive) {
        pollTimer = setTimeout(pollNow, 2000);
      }
    } catch {
      // Retry quietly on transient network hiccups
      if (pollTimer) clearTimeout(pollTimer);
      pollTimer = setTimeout(pollNow, 3500);
    }
  }

  function initBell() {
    ensureBellStyles();
    const btn = document.getElementById("aiJobsBellBtn");
    const wrap = document.getElementById("aiJobsBellWrap");
    if (!btn || !wrap) return;
    bellWrapEl = wrap;
    bellBtnEl = btn;
    bellBadgeEl = document.getElementById("aiJobsBellBadge");
    bellPanelEl = document.getElementById("aiJobsBellPanel");
    bellHomeParent = wrap.parentNode;
    bellHomeNext = wrap.nextSibling;

    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      panelOpen = !panelOpen;
      if (panelOpen) unreadDone = false;
      btn.setAttribute("aria-expanded", String(panelOpen));
      renderBellUi();
      if (panelOpen) pollNow();
    });

    document.addEventListener("click", (ev) => {
      if (panelOpen && !wrap.contains(ev.target)) {
        panelOpen = false;
        btn.setAttribute("aria-expanded", "false");
        renderBellUi();
      }
    });

    const mainEl = document.getElementById("main");
    if (mainEl && typeof MutationObserver !== "undefined") {
      const obs = new MutationObserver(() => syncBellMount());
      obs.observe(mainEl, { childList: true, subtree: true });
    }
    syncBellMount();

    window.addEventListener("jb-batch-job-started", (ev) => {
      const j = ev?.detail?.job;
      if (j?.id) knownStatuses.set(j.id, j.status || "queued");
      pollNow();
    });

    const clientSel = document.getElementById("client");
    clientSel?.addEventListener("change", () => {
      latestJobs = [];
      knownStatuses.clear();
      unreadDone = false;
      renderBellUi();
      setTimeout(pollNow, 300);
    });

    // Initial check once clients load
    window.jbNotificationsRefresh = pollNow;
    window.jbRefreshAiJobsBell = pollNow;
    window.jbSyncBellMount = syncBellMount;
    setTimeout(pollNow, 1200);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initBell);
  } else {
    initBell();
  }
})();
