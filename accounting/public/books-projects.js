(function () {
  const PRJ_TABS = new Set(["projects", "time_entries", "staff_time", "project_settings"]);
  let __prjStatus = "in_progress";
  let __prjFilter = "all";
  let __prjSearch = "";
  let __prjId = null;
  let __prjDetailTab = "tasks";
  let __prjView = "list";
  let __prjWeekStart = null;
  let __prjTimeDay = null;
  let __timer = { running: false, startedAt: null, elapsedMs: 0, tick: null };

  function ensurePrjStyle() {
    if (document.getElementById("jb-projects-ios-style")) return;
    const s = document.createElement("style");
    s.id = "jb-projects-ios-style";
    s.textContent = [
      ".ios-projects .prj-tabs{display:flex;gap:18px;border-bottom:1px solid var(--line);margin:0 0 14px}",
      ".ios-projects .prj-tabs button{border:0;background:transparent;padding:10px 2px;font:inherit;font-weight:600;color:var(--muted);cursor:pointer;border-bottom:2px solid transparent}",
      ".ios-projects .prj-tabs button.on{color:var(--accent);border-bottom-color:var(--accent)}",
      ".ios-projects .prj-row{display:flex;align-items:center;gap:14px;width:100%;text-align:left;border:0;border-bottom:1px solid color-mix(in srgb,var(--line) 80%,transparent);background:transparent;padding:14px 16px;cursor:pointer;font:inherit;color:inherit}",
      ".ios-projects .prj-row:hover{background:color-mix(in srgb,var(--ink) 3%,transparent)}",
      ".ios-projects .prj-avatar{width:40px;height:40px;border-radius:10px;display:grid;place-items:center;color:#fff;font-weight:700;font-size:13px;flex:0 0 auto}",
      ".ios-projects .prj-main{flex:1;min-width:0}",
      ".ios-projects .prj-main strong{display:block;font-size:15px}",
      ".ios-projects .prj-main .meta{color:var(--muted);font-size:13px;margin-top:2px}",
      ".ios-projects .prj-bar{height:4px;border-radius:99px;background:color-mix(in srgb,var(--ink) 10%,transparent);margin-top:8px;overflow:hidden;max-width:280px}",
      ".ios-projects .prj-bar>i{display:block;height:100%;background:var(--ink);border-radius:99px}",
      ".ios-projects .prj-amt{font-variant-numeric:tabular-nums;font-weight:600;min-width:72px;text-align:right}",
      ".ios-projects .prj-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin:0 0 16px}",
      ".ios-projects .prj-kpi{background:var(--card);border-radius:14px;padding:14px;box-shadow:0 1px 0 rgba(0,0,0,.04),0 8px 24px rgba(29,36,51,.04)}",
      ".ios-projects .prj-kpi .lbl{font-size:12px;color:var(--muted);font-weight:600}",
      ".ios-projects .prj-kpi strong{display:block;margin-top:6px;font-size:20px;letter-spacing:-.02em;font-variant-numeric:tabular-nums}",
      ".ios-projects .prj-kpi .note{font-size:12px;color:var(--muted);margin-top:4px}",
      ".ios-projects .prj-subtabs{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 14px}",
      ".ios-projects .prj-subtabs button{border:0;background:transparent;padding:8px 4px;font:inherit;font-weight:600;color:var(--muted);cursor:pointer;border-bottom:2px solid transparent}",
      ".ios-projects .prj-subtabs button.on{color:var(--accent);border-bottom-color:var(--accent)}",
      ".ios-projects .prj-task{display:grid;grid-template-columns:minmax(0,1fr) 100px 36px;gap:10px;align-items:center;padding:12px 0;border-bottom:1px solid color-mix(in srgb,var(--line) 75%,transparent)}",
      ".ios-projects .prj-task .rate{color:var(--muted);font-size:13px}",
      ".ios-projects .prj-week{display:flex;flex-direction:column;gap:4px;min-width:160px}",
      ".ios-projects .prj-week button{display:flex;justify-content:space-between;gap:10px;border:0;background:transparent;padding:10px 12px;border-radius:10px;font:inherit;cursor:pointer;color:inherit}",
      ".ios-projects .prj-week button.on{background:color-mix(in srgb,var(--accent) 12%,transparent);color:var(--accent);font-weight:600}",
      ".ios-projects .prj-timer{position:fixed;right:18px;bottom:18px;z-index:50;background:var(--card);border:1px solid var(--line);border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.16);padding:12px 14px;display:flex;align-items:center;gap:10px;min-width:260px}",
      ".ios-projects .prj-timer .time{font-variant-numeric:tabular-nums;font-weight:700;min-width:72px}",
      ".ios-projects .btn.primary:disabled,.ios-projects .btn.prj-primary:disabled{opacity:.45}",
      ".books-dialog:has(.prj-form) .btn.primary:disabled,.books-dialog:has(.prj-form) .btn.prj-primary:disabled{opacity:.45}",
      ".books-dialog:has(.prj-form) .form-grid label{display:flex;flex-direction:column;align-items:stretch;gap:6px;font-size:12px;color:var(--muted)}",
      ".books-dialog:has(.prj-form) .prj-lab{display:inline;font-size:12px;color:var(--muted);font-weight:600}",
      ".books-dialog:has(.prj-form) .prj-lab .req{color:#b91c1c;margin-left:2px;font-weight:700}",
      ".books-dialog:has(.prj-form) label.prj-check{display:flex;flex-direction:row;align-items:flex-start;gap:8px;font-size:14px;color:var(--ink)}",
      ".books-dialog:has(.prj-form) label.prj-check input[type=checkbox]{width:auto;margin:2px 0 0;flex:0 0 auto}",
      ".books-dialog:has(.prj-form) fieldset.prj-vis{border:0;padding:0;margin:4px 0 0;display:flex;flex-direction:column;align-items:flex-start;gap:8px}",
      ".books-dialog:has(.prj-form) fieldset.prj-vis legend{font-size:12px;color:var(--muted);font-weight:600;padding:0;margin:0 0 2px}",
      ".books-dialog:has(.prj-form) fieldset.prj-vis label{display:flex;flex-direction:row;align-items:center;justify-content:flex-start;gap:8px;font-size:14px;color:var(--ink);width:auto;margin:0}",
      ".books-dialog:has(.prj-form) fieldset.prj-vis input[type=radio]{width:auto;margin:0;flex:0 0 auto}",
      ".books-dialog:has(.prj-form) .prj-time-mode{display:flex;flex-direction:row;flex-wrap:wrap;gap:14px;align-items:center;margin:2px 0 4px}",
      ".books-dialog:has(.prj-form) .prj-time-mode label{display:flex;flex-direction:row;align-items:center;gap:8px;font-size:14px;color:var(--ink);width:auto}",
      ".books-dialog:has(.prj-form) .prj-time-mode input[type=radio]{width:auto;margin:0}",
      ".books-dialog:has(.prj-form) .prj-time-block[hidden]{display:none!important}",
      "@media (max-width:900px){.ios-projects .prj-kpis{grid-template-columns:1fr 1fr}.ios-projects .prj-task{grid-template-columns:minmax(0,1fr) 36px}}",
      "@media (max-width:720px){.ios-projects .prj-kpis{grid-template-columns:1fr}}"
    ].join("");
    document.head.appendChild(s);
  }

  function prEsc(s) { return String(s ?? "").replace(/[&<>"']/g, function (c) { return ({ "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;" })[c]; }); }
  function prFmt(n) { return n === undefined || n === null || n === "" ? "—" : Number(n).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function prClient() { return typeof clientId === "function" ? clientId() : ((document.getElementById("client") || {}).value || ""); }
  async function prApi(name, params) { if (typeof api === "function") return api(name, params); throw new Error("api() missing"); }
  async function prWrite(name, body) {
    if (typeof apiWrite === "function") return apiWrite(name, body);
    const r = await fetch("/books/api/" + name, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) });
    const d = await r.json().catch(function () { return {}; });
    if (!r.ok) throw new Error(d.error || r.statusText);
    return d;
  }
  function prNotice(msg, ok) { if (typeof showNotice === "function") showNotice(msg, ok !== false); }
  function prMain() { return document.getElementById("main"); }
  function prToday() {
    if (typeof todayHK === "function") return todayHK();
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0");
  }
  function prMonday(dstr) {
    const d = dstr ? new Date(dstr + "T00:00:00") : new Date();
    const day = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - day);
    return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0");
  }
  function prAddDays(dstr, n) {
    const d = new Date(dstr + "T00:00:00");
    d.setDate(d.getDate() + n);
    return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0");
  }
  function prDateLabel(dstr) {
    try { return new Date(dstr + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); } catch (e) { return dstr || ""; }
  }
  function prInitials(name) {
    const p = String(name || "?").trim().split(/\s+/).filter(Boolean);
    if (!p.length) return "?";
    if (p.length === 1) return p[0].slice(0, 2).toUpperCase();
    return (p[0][0] + p[p.length - 1][0]).toUpperCase();
  }
  function prAvatarColor(name) {
    const colors = ["#e879a9","#34b27b","#5b8def","#9b7bff","#f59e0b","#ef4444","#14b8a6"];
    let h = 0; const s = String(name || "");
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return colors[h % colors.length];
  }
  function prJoin(parts) { return parts.join(""); }
  function prBar(pct) { return '<div class=prj-bar><i style="width:' + Math.min(100, pct || 0) + '%"></i></div>'; }
  function prCrumb(parts) {
    return '<nav class=ios-crumb aria-label=Breadcrumb>' + parts.map(function (p, i) {
      const sep = i ? '<span class=sep>›</span>' : "";
      if (p.action) return sep + '<button type=button data-prj="' + prEsc(p.action) + '">' + prEsc(p.label) + '</button>';
      if (p.jump) return sep + '<button type=button data-jump="' + prEsc(p.jump) + '">' + prEsc(p.label) + '</button>';
      return sep + '<span>' + prEsc(p.label) + '</span>';
    }).join("") + "</nav>";
  }
  function prSectionTabs() {
    const cur = (typeof tab !== "undefined") ? tab : "projects";
    if (!["projects", "time_entries", "staff_time"].includes(cur)) return "";
    const items = [
      ["projects", "All projects"],
      ["time_entries", "Time entries"],
      ["staff_time", "Staff time overview"],
    ];
    return '<nav class="hs-seg-tabs" aria-label="Projects views">' +
      items.map(function (it) {
        const active = cur === it[0];
        return '<button type="button" class="hs-seg-tab' + (active ? ' active' : '') + '" data-jump="' + it[0] + '"' + (active ? ' aria-current="page"' : '') + '>' + prEsc(it[1]) + '</button>';
      }).join("") + '</nav>';
  }
  function prShell(title, body, actionsHtml, crumbParts) {
    ensurePrjStyle();
    const tabsHtml = prSectionTabs();
    const heading = tabsHtml ? "Projects" : title;
    if (window.jbPdShell) {
      return '<div class="ios-sales ios-projects">' + window.jbPdShell.render({
        parent: "CRM",
        parentJump: "crm_overview",
        title: heading,
        moreHtml: actionsHtml || "",
        condBarHtml: tabsHtml,
        bodyHtml: body + timerPanelHtml(),
      }) + '</div>';
    }
    const titleRow = '<div class="hs-head"><h1>' + prEsc(heading) + '</h1>' +
      (actionsHtml ? '<div class="hs-head-actions">' + actionsHtml + '</div>' : '') + '</div>';
    return '<div class="ios-sales ios-projects"><div class="hs-page">' + titleRow + tabsHtml + body + timerPanelHtml() + '</div></div>';
  }
  function prEmpty(title, detail, actionHtml) {
    return '<div class=ios-empty><strong>' + prEsc(title) + '</strong><p>' + prEsc(detail) + '</p>' + (actionHtml || '') + '</div>';
  }
  function openDialog(title, bodyHtml, wide) { if (typeof openCrudDialog === "function") return openCrudDialog(title, bodyHtml, wide); }
  function closeDialog() { if (typeof closeCrudDialog === "function") closeCrudDialog(); }
  function timerPanelHtml() {
    const t = __timer;
    const ms = t.running && t.startedAt ? (t.elapsedMs + (Date.now() - t.startedAt)) : t.elapsedMs;
    const sec = Math.floor(ms / 1000);
    const hh = String(Math.floor(sec / 3600)).padStart(2, "0");
    const mm = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
    const ss = String(sec % 60).padStart(2, "0");
    return prJoin([
      '<div class=prj-timer id=prjTimerPanel>',
      '<button type=button class=btn data-prj=timer-toggle>', t.running ? 'Pause' : 'Start', '</button>',
      '<span class=time>', hh, ':', mm, ':', ss, '</span>',
      '<button type=button class="btn primary" data-prj=timer-save>Save</button>',
      '<button type=button class=btn data-prj=timer-reset>Reset</button>',
      '</div>'
    ]);
  }
  function startTimerTick() {
    if (__timer.tick) clearInterval(__timer.tick);
    __timer.tick = setInterval(function () {
      const el = document.querySelector("#prjTimerPanel .time");
      if (!el) return;
      const ms = __timer.running && __timer.startedAt ? (__timer.elapsedMs + (Date.now() - __timer.startedAt)) : __timer.elapsedMs;
      const sec = Math.floor(ms / 1000);
      el.textContent = String(Math.floor(sec / 3600)).padStart(2, "0") + ":" + String(Math.floor((sec % 3600) / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0");
    }, 500);
  }

  async function renderProjectsList(client) {
    __prjView = "list";
    const data = await prApi("list_projects", { client }).catch(function () { return { projects: [], counts: { draft: 0, in_progress: 0, closed: 0 } }; });
    const allProjects = data.projects || [];
    const counts = data.counts || { draft: 0, in_progress: 0, closed: 0 };
    let rows = __prjStatus === "all"
      ? allProjects
      : allProjects.filter(function (p) { return p.tab_status === __prjStatus; });
    if (__prjFilter === "me") rows = rows.filter(function (p) { return Number(p.assigned_to_me) === 1; });
    const q = (__prjSearch || "").trim().toLowerCase();
    if (q) rows = rows.filter(function (p) { return [p.name, p.contact].join(" ").toLowerCase().indexOf(q) >= 0; });
    const moreHtml = prJoin([
      '<div class="ios-popover ios-inv-new">',
      '<button type="button" class="pd-outline-icon-btn" data-prj="kebab-list" aria-haspopup="menu" aria-label="More actions">⋯</button>',
      '<div class="ios-popover-menu" hidden data-prj-menu="list-kebab">',
      '<button type="button" data-prj="timer-open">Timer</button>',
      '<button type="button" data-jump="staff_time">Staff time overview</button>',
      '<button type="button" data-jump="time_entries">Time entries</button>',
      '<button type="button" data-prj="open-settings">Projects settings</button>',
      '</div></div>'
    ]);
    const statusFilterHtml = prJoin([
      '<label class="hs-status-wrap"><select id="prjStatusFilter" aria-label="Filter projects by status" style="height:34px;border-radius:6px;">',
      '<option value="all"' + (__prjStatus === "all" ? " selected" : "") + '>All (' + allProjects.length + ')</option>',
      '<option value="in_progress"' + (__prjStatus === "in_progress" ? " selected" : "") + '>In progress (' + (counts.in_progress || 0) + ')</option>',
      '<option value="draft"' + (__prjStatus === "draft" ? " selected" : "") + '>Draft (' + (counts.draft || 0) + ')</option>',
      '<option value="closed"' + (__prjStatus === "closed" ? " selected" : "") + '>Closed (' + (counts.closed || 0) + ')</option>',
      '</select></label>',
      '<label class="hs-status-wrap"><select data-prj="filter" aria-label="Filter projects by owner" style="height:34px;border-radius:6px;">',
      '<option value="all"' + (__prjFilter === "all" ? " selected" : "") + '>All owners</option>',
      '<option value="me"' + (__prjFilter === "me" ? " selected" : "") + '>Assigned to me</option>',
      '</select></label>'
    ]);
    let body;
    const __prjSel = window.__jbPrjSelected || (window.__jbPrjSelected = new Set());
    if (!rows.length) {
      const emptyTitle = __prjStatus === "draft" ? "No draft projects" : (__prjStatus === "closed" ? "No closed projects" : (__prjStatus === "all" ? "No projects yet" : "No projects in progress"));
      body = '<div class="crm-grid-wrap">' + prEmpty(emptyTitle, 'Create a project to track tasks, time and expenses for a customer.') + '</div>';
    } else {
      const visiblePrjIds = new Set(rows.map(function (p) { return Number(p.id); }));
      [...__prjSel].forEach(function (id) { if (!visiblePrjIds.has(id)) __prjSel.delete(id); });
      const selN = __prjSel.size;
      const selBar = prJoin([
        '<div class="crm-selection-bar' + (selN ? " is-open" : "") + '" id="prjSelBar" aria-hidden="' + (selN ? "false" : "true") + '">',
        '<span class="crm-sel-count" id="prjSelCount">' + selN + (selN === 1 ? " project selected" : " projects selected") + '</span>',
        '<button type="button" class="crm-sel-btn" id="prjSelEdit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg><span>Edit</span></button>',
        '<button type="button" class="crm-sel-btn" id="prjSelDel"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg><span>Delete</span></button>',
        '<button type="button" class="crm-sel-close" id="prjSelClose" title="Clear selection" aria-label="Clear selection"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>',
        '</div>'
      ]);
      const rowsHtml = rows.map(function (p) {
        const pct = Math.min(100, Number(p.percent_spent) || 0);
        return prJoin([
          '<tr>',
          '<td class="crm-chk-col"><input type="checkbox" data-prj-chk="' + p.id + '"' + (__prjSel.has(Number(p.id)) ? " checked" : "") + '></td>',
          '<td><button type="button" class="crm-cell-name" data-prj="open" data-id="' + p.id + '">' + prEsc(p.name) + '</button></td>',
          '<td>' + (p.contact ? prEsc(p.contact) : '<span class="crm-cell-empty">—</span>') + '</td>',
          '<td>' + (p.deadline ? prEsc(prDateLabel(p.deadline)) : '<span class="crm-cell-empty">—</span>') + '</td>',
          '<td class="num">' + (p.estimate_amount != null ? prFmt(p.estimate_amount) : '<span class="crm-cell-empty">—</span>') + '</td>',
          '<td class="num">' + prFmt(p.spent) + '</td>',
          '<td style="min-width:120px;">' + prBar(pct) + '</td>',
          '</tr>'
        ]);
      }).join("");
      body = selBar +
        '<div class="crm-grid-wrap"><table class="crm-grid-table"><thead><tr>' +
        '<th class="crm-chk-col"><input type="checkbox" id="prjCheckAll" aria-label="Select all"></th>' +
        '<th>Project</th><th>Customer</th><th>Deadline</th><th class="num">Estimate</th><th class="num">Spent</th><th>Progress</th>' +
        '</tr></thead><tbody>' + rowsHtml + '</tbody></table></div>';
    }
    ensurePrjStyle();
    const rendered = window.jbPdShell
      ? '<div class="ios-sales ios-projects">' + window.jbPdShell.render({
          parent: "CRM",
          parentJump: "crm_overview",
          title: "Projects",
          searchId: "prjTopSearch",
          searchPlaceholder: "Search Projects",
          searchValue: __prjSearch || "",
          splitBtn: {
            label: "+ Project",
            attrs: 'data-prj="new-project" data-status="in_progress"',
            menuItems: [
              { label: "New in progress project", attrs: 'data-prj="new-project" data-status="in_progress"' },
              { label: "New draft project", attrs: 'data-prj="new-project" data-status="draft"' },
            ],
          },
          countText: rows.length + (rows.length === 1 ? " project" : " projects"),
          refreshId: "prjRefreshBtn",
          filterHtml: statusFilterHtml,
          moreHtml,
          condBarHtml: prSectionTabs(),
          bodyHtml: body + timerPanelHtml(),
        }).replace('id="prjTopSearch"', 'id="prjTopSearch" data-prj="search"') + '</div>'
      : prShell("Projects", body, moreHtml, [{ jump: "projects", label: "Projects" }]);
    prMain().innerHTML = rendered;
    if (window.jbPdShell) window.jbPdShell.wire(function () { renderProjectsList(client); });
    document.getElementById("prjStatusFilter")?.addEventListener("change", function (ev) {
      __prjStatus = ev.target.value || "in_progress";
      renderProjectsList(client);
    });
    wireProjects();
    startTimerTick();

    const prjSelBar = document.getElementById("prjSelBar");
    const prjSelCountEl = document.getElementById("prjSelCount");
    const prjCheckAll = document.getElementById("prjCheckAll");
    function syncPrjSelUi() {
      const n = __prjSel.size;
      if (prjSelBar) {
        prjSelBar.classList.toggle("is-open", n > 0);
        prjSelBar.setAttribute("aria-hidden", String(n === 0));
      }
      if (prjSelCountEl && n > 0) prjSelCountEl.textContent = n + (n === 1 ? " project selected" : " projects selected");
      if (prjCheckAll) {
        prjCheckAll.checked = rows.length > 0 && n === rows.length;
        prjCheckAll.indeterminate = n > 0 && n < rows.length;
      }
    }
    syncPrjSelUi();
    prjCheckAll?.addEventListener("change", function (ev) {
      const on = ev.target.checked;
      __prjSel.clear();
      if (on) rows.forEach(function (p) { __prjSel.add(Number(p.id)); });
      document.querySelectorAll("[data-prj-chk]").forEach(function (c) { c.checked = on; });
      syncPrjSelUi();
    });
    document.querySelectorAll("[data-prj-chk]").forEach(function (c) {
      c.addEventListener("change", function () {
        const id = Number(c.getAttribute("data-prj-chk"));
        if (c.checked) __prjSel.add(id); else __prjSel.delete(id);
        syncPrjSelUi();
      });
    });
    document.getElementById("prjSelClose")?.addEventListener("click", function () {
      __prjSel.clear();
      document.querySelectorAll("[data-prj-chk]").forEach(function (c) { c.checked = false; });
      syncPrjSelUi();
    });
    document.getElementById("prjSelEdit")?.addEventListener("click", function () {
      const ids = [...__prjSel];
      if (!ids.length) return;
      const p = rows.find(function (x) { return Number(x.id) === ids[0]; });
      if (p) openProjectDialog(client, p);
    });
    document.getElementById("prjSelDel")?.addEventListener("click", async function () {
      const ids = [...__prjSel];
      if (!ids.length || !confirm("Delete " + ids.length + (ids.length === 1 ? " selected project?" : " selected projects?"))) return;
      try {
        for (const id of ids) await prWrite("delete_project", { client, id });
        __prjSel.clear();
        prNotice("Deleted " + ids.length + (ids.length === 1 ? " project." : " projects."), true);
        renderProjectsList(client);
      } catch (e) { prNotice(e.message || String(e), false); }
    });
  }

  async function contactOptions(client, selected) {
    const contacts = await prApi("list_contacts", { client }).catch(function () { return []; });
    return '<option value="">Select a contact</option>' + (contacts || []).map(function (c) {
      return '<option value="' + c.id + '"' + (String(selected) === String(c.id) || String(selected) === String(c.name) ? " selected" : "") + '>' + prEsc(c.name) + '</option>';
    }).join("");
  }

  async function openProjectDialog(client, statusOrEdit) {
    const edit = statusOrEdit && typeof statusOrEdit === "object" ? statusOrEdit : null;
    const status = edit ? edit.status : (statusOrEdit || "in_progress");
    const title = edit ? "Edit Project" : (status === "draft" ? "Creating New Draft Project" : "Creating New In Progress Project");
    const opts = await contactOptions(client, edit ? edit.contact_id : "");
    const useDrawer = Boolean(window.JBCrm && typeof window.JBCrm.openCrmDrawer === "function");
    const body = prJoin([
      '<form id=prjForm class="crm-drawer-form crm-vt-form prj-form">',
      '<div class="crm-vt-topbar">',
        '<h2>' + prEsc(title) + '</h2>',
        '<div class="crm-vt-top-actions">',
          '<button class="crm-vt-save" type=submit' + (edit ? '' : ' disabled') + ' id=prjCreateBtn>' + (edit ? 'Save' : 'Save') + '</button>',
          '<button type=button class="crm-vt-cancel" id=prjDrawerCancel data-crud-cancel=1>Cancel</button>',
        '</div>',
      '</div>',
      '<div class="crm-drawer-body crm-vt-body">',
        '<section class="crm-vt-sec">',
          '<div class="crm-vt-sec-h">Project Details</div>',
          '<table class="crm-vt-table"><tbody>',
            '<tr>',
              '<td class="crm-vt-lbl"><span class="crm-vt-req">*</span> Contact</td>',
              '<td class="crm-vt-val"><select name=contact required>' + opts + '</select></td>',
              '<td class="crm-vt-lbl"><span class="crm-vt-req">*</span> Project Name</td>',
              '<td class="crm-vt-val"><input name=name required value="' + prEsc(edit ? edit.name : '') + '" placeholder="e.g. FY26 Statutory Audit"></td>',
            '</tr>',
            '<tr>',
              '<td class="crm-vt-lbl">Deadline</td>',
              '<td class="crm-vt-val"><input type=date name=deadline value="' + prEsc(edit && edit.deadline ? edit.deadline : '') + '"></td>',
              '<td class="crm-vt-lbl">Estimate (excl. tax)</td>',
              '<td class="crm-vt-val"><input type=number step=0.01 name=estimate_amount value="' + prEsc(edit && edit.estimate_amount != null ? edit.estimate_amount : '0') + '"></td>',
            '</tr>',
            '<tr>',
              '<td class="crm-vt-lbl">Estimate Mode</td>',
              '<td class="crm-vt-val"><label style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;"><input type=checkbox class="crm-vt-chk" name=estimate_from_tasks' + (edit && edit.estimate_from_tasks ? ' checked' : '') + '><span>Calculate from tasks &amp; estimated expenses</span></label></td>',
              '<td class="crm-vt-lbl">Visibility</td>',
              '<td class="crm-vt-val"><div style="display:inline-flex;align-items:center;gap:16px;font-size:13px;">' +
                '<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input type=radio name=visibility value=public style="width:auto;min-height:0;"' + (!edit || edit.visibility !== 'private' ? ' checked' : '') + '> Public</label>' +
                '<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input type=radio name=visibility value=private style="width:auto;min-height:0;"' + (edit && edit.visibility === 'private' ? ' checked' : '') + '> Private</label>' +
              '</div></td>',
            '</tr>',
          '</tbody></table>',
        '</section>',
      '</div>',
      '<input type=hidden name=status value="' + prEsc(edit ? (edit.tab_status === 'closed' ? 'completed' : edit.status) : status) + '">',
      '</form>'
    ]);
    if (useDrawer) window.JBCrm.openCrmDrawer(title, body, { wide75: true, customHeader: true });
    else openDialog(title, body, true);
    const closeMe = () => { if (useDrawer && window.JBCrm?.closeCrmDrawer) window.JBCrm.closeCrmDrawer(); else closeDialog(); };
    document.getElementById("prjDrawerCancel")?.addEventListener("click", closeMe);
    const form = document.getElementById("prjForm");
    const btn = document.getElementById("prjCreateBtn");
    const sync = function () {
      if (edit) { btn.disabled = false; return; }
      const fd = new FormData(form);
      btn.disabled = !(String(fd.get("contact") || "").trim() && String(fd.get("name") || "").trim());
    };
    form.addEventListener("input", sync);
    form.addEventListener("change", sync);
    sync();
    form.onsubmit = async function (ev) {
      ev.preventDefault();
      const fd = new FormData(form);
      const payload = {
        client: client, name: fd.get("name"), contact: fd.get("contact"), deadline: fd.get("deadline") || undefined,
        estimate_amount: fd.get("estimate_amount"), estimate_from_tasks: !!fd.get("estimate_from_tasks"),
        status: fd.get("status"), visibility: fd.get("visibility")
      };
      try {
        if (edit) await prWrite("update_project", Object.assign({ id: edit.id }, payload));
        else await prWrite("add_project", payload);
        closeMe();
        prNotice(edit ? "Project saved." : "Project created.", true);
        if (typeof render === "function") render();
      } catch (e) { prNotice(e.message || String(e), false); }
    };
  }

  async function renderProjectDetail(client) {
    __prjView = "detail";
    const p = await prApi("get_project", { client: client, id: __prjId });
    const title = p.contact || p.name;
    const subtitle = p.contact ? p.name : "";
    const actions = prJoin([
      '<button type=button class=btn data-prj=timer-open>Timer</button>',
      '<div class=ios-popover><button type=button class=btn data-prj=add-menu>Add ▾</button>',
      '<div class=ios-popover-menu hidden data-prj-menu=add>',
      '<button type=button data-prj=add-task>Task</button>',
      '<button type=button data-prj=add-time>Time entry</button>',
      '<button type=button data-prj=add-est-exp>Estimated expense</button>',
      '<button type=button data-prj=add-exp>Expense</button>',
      '<button type=button disabled title="Link a bill line when available">Expense from bill (soon)</button>',
      '</div></div>',
      '<div class=ios-popover><button type=button class=btn data-prj=quote-menu>Quote ▾</button>',
      '<div class=ios-popover-menu hidden data-prj-menu=quote><button type=button data-prj=make-quote>Create draft quote</button></div></div>',
      '<div class=ios-popover><button type=button class="btn primary prj-primary" data-prj=inv-menu>Invoice ▾</button>',
      '<div class=ios-popover-menu hidden data-prj-menu=inv>',
      '<button type=button data-prj=inv data-mode=deposit>Deposit</button>',
      '<button type=button data-prj=inv data-mode=tasks>Tasks &amp; expenses</button>',
      '<button type=button data-prj=inv data-mode=quote>Quote</button>',
      '<button type=button data-prj=inv data-mode=project_amount>Project amount</button>',
      '</div></div>',
      '<div class=ios-popover><button type=button class=btn data-prj=detail-kebab>⋯</button>',
      '<div class=ios-popover-menu hidden data-prj-menu=detail-kebab>',
      '<button type=button data-prj=edit-project data-id="' + p.id + '">Edit</button>',
      '<button type=button data-prj=set-status data-id="' + p.id + '" data-status=draft>Mark draft</button>',
      '<button type=button data-prj=set-status data-id="' + p.id + '" data-status=in_progress>Mark in progress</button>',
      '<button type=button data-prj=set-status data-id="' + p.id + '" data-status=closed>Mark closed</button>',
      '</div></div>',
      '<button type=button class=btn data-prj=assign>Assign</button>'
    ]);
    const est = p.estimate_amount;
    const invPct = est > 0 ? Math.round((p.invoiced / est) * 10000) / 100 : 0;
    const tePct = est > 0 ? Math.round((p.time_expenses / est) * 10000) / 100 : 0;
    const days = p.days_to_go;
    const daysNote = days == null ? "" : (days >= 0 ? (days + " days to go") : (Math.abs(days) + " days overdue"));
    const kpis = prJoin([
      '<div class=prj-kpis>',
      '<div class=prj-kpi><div class=lbl>Project estimate</div><strong>' + prFmt(est) + '</strong></div>',
      '<div class=prj-kpi><div class=lbl>Invoiced</div><strong>' + prFmt(p.invoiced) + '</strong><div class=note>' + invPct + '% of project estimate</div></div>',
      '<div class=prj-kpi><div class=lbl>Time &amp; Expenses</div><strong>' + prFmt(p.time_expenses) + '</strong><div class=note>' + tePct + '% of project estimate</div>' + prBar(tePct) + '</div>',
      '<div class=prj-kpi><div class=lbl>To be invoiced</div><strong>' + prFmt(p.to_be_invoiced) + '</strong></div>',
      '<div class=prj-kpi><div class=lbl>Deadline</div><strong>' + prEsc(p.deadline ? prDateLabel(p.deadline) : '—') + '</strong><div class=note>' + prEsc(daysNote) + '</div></div>',
      '</div>'
    ]);
    const sub = '<div class=prj-subtabs>' + [
      ["tasks", "Tasks & expenses"], ["time", "Time"], ["docs", "Quotes & invoices"], ["profit", "Profitability"]
    ].map(function (x) { return '<button type=button class="' + (__prjDetailTab === x[0] ? "on" : "") + '" data-prj=detail-tab data-tab="' + x[0] + '">' + x[1] + '</button>'; }).join("") + '</div>';
    let panel = "";
    if (__prjDetailTab === "tasks") {
      const tasks = p.tasks || [];
      const taskHtml = tasks.length ? tasks.map(function (t) {
        const rate = t.charge_type === "non_chargeable" ? "Non-chargeable" : (t.charge_type === "fixed" ? ("Fixed " + prFmt(t.fixed_amount)) : (prFmt(t.rate) + " / hour"));
        return prJoin([
          '<div class=prj-task><div><strong>' + prEsc(t.name) + '</strong><div class=rate>' + prEsc(rate) + ' · ' + prEsc(t.estimated_label) + ' estimated</div>',
          prBar(t.progress_pct),
          '<div class=rate>' + prEsc(t.logged_label) + ' logged</div></div>',
          '<div class=prj-amt>' + prFmt(t.amount) + '</div>',
          '<div class=ios-popover><button type=button class=btn data-prj=task-menu data-id="' + t.id + '">⋯</button>',
          '<div class=ios-popover-menu hidden data-prj-menu="task-' + t.id + '">',
          '<button type=button data-prj=edit-task data-id="' + t.id + '">Edit</button>',
          '<button type=button data-prj=add-time data-task="' + t.id + '">Add time</button>',
          '<button type=button data-prj=mark-task-inv data-id="' + t.id + '">Mark all time as invoiced</button>',
          '<button type=button data-prj=del-task data-id="' + t.id + '">Delete</button>',
          '</div></div></div>'
        ]);
      }).join("") : prEmpty("No tasks yet", "Add tasks to estimate and track work on this project.", '<button type=button class="btn primary prj-primary" data-prj=add-task>Add task</button>');
      const exps = p.expenses || [];
      const expHtml = exps.length ? ('<table class=ios-inv-table style="width:100%"><thead><tr><th>Name</th><th>Date</th><th>Cost</th><th>Charge</th><th></th></tr></thead><tbody>' +
        exps.map(function (e) { return '<tr><td>' + prEsc(e.name) + '</td><td>' + prEsc(e.date ? prDateLabel(e.date) : '—') + '</td><td class=num>' + prFmt(e.cost_total) + '</td><td class=num>' + prFmt(e.charge_amount) + '</td><td><button type=button class=btn data-prj=del-exp data-id="' + e.id + '">Delete</button></td></tr>'; }).join('') +
        '</tbody></table>') : prEmpty('No expenses in this project', 'Add expenses to track profitability.', '<button type=button class="btn primary prj-primary" data-prj=add-exp>Add expense</button>');
      panel = '<div class=ios-card><div class=ios-card-h><h3>Tasks</h3></div><div class=ios-card-b>' + taskHtml + '</div></div>' +
        '<div class=ios-card style="margin-top:14px"><div class=ios-card-h><h3>Expenses</h3></div><div class=ios-card-b>' + expHtml + '</div></div>';
    } else if (__prjDetailTab === "time") {
      const entries = p.time_entries || [];
      const byWeek = {};
      for (let i = 0; i < entries.length; i++) { const t = entries[i]; const mon = prMonday(t.date); if (!byWeek[mon]) byWeek[mon] = []; byWeek[mon].push(t); }
      const weeks = Object.keys(byWeek).sort().reverse();
      panel = weeks.length ? weeks.map(function (mon) {
        const list = byWeek[mon];
        const total = list.reduce(function (s, t) { return s + Number(t.hours); }, 0);
        return prJoin([
          '<div class=ios-card style="margin-bottom:12px"><div class=ios-card-h style="display:flex;justify-content:space-between"><h3>Week of ' + prEsc(prDateLabel(mon)) + '</h3><span>' + prFmt(total) + ' h</span></div><div class=ios-card-b>',
          '<table class=ios-inv-table style="width:100%"><thead><tr><th>Date</th><th>Task</th><th>Staff</th><th>Hours</th><th>Description</th><th></th></tr></thead><tbody>',
          list.map(function (t) {
            return '<tr><td>' + prEsc(prDateLabel(t.date)) + '</td><td>' + prEsc(t.task_name || '—') + '</td><td>' + prEsc(t.staff_name || '—') + '</td><td class=num>' + prFmt(t.hours) + '</td><td>' + prEsc(t.description || '') + '</td>' +
              '<td><div class=ios-popover><button type=button class=btn data-prj=time-menu data-id="' + t.id + '">⋯</button>' +
              '<div class=ios-popover-menu hidden data-prj-menu="time-' + t.id + '">' +
              '<button type=button data-prj=edit-time data-id="' + t.id + '">Edit</button>' +
              '<button type=button data-prj=mark-time-inv data-id="' + t.id + '">Mark as invoiced</button>' +
              '<button type=button data-prj=del-time data-id="' + t.id + '">Delete</button></div></div></td></tr>';
          }).join(''),
          '</tbody></table></div></div>'
        ]);
      }).join("") : prEmpty("No time recorded", "Add time entries or start the timer.", '<button type=button class="btn primary prj-primary" data-prj=add-time>New time entry</button>');
    } else if (__prjDetailTab === "docs") {
      const quotes = p.quotes || [];
      const invoices = p.invoices || [];
      const qHtml = quotes.length ? ('<table class=ios-inv-table style="width:100%"><thead><tr><th>Quote</th><th>Date</th><th>Status</th><th>Total</th></tr></thead><tbody>' +
        quotes.map(function (q) { return '<tr><td>' + prEsc(q.number) + '</td><td>' + prEsc(prDateLabel(q.date)) + '</td><td>' + prEsc(q.status) + '</td><td class=num>' + prFmt(q.total) + '</td></tr>'; }).join('') + '</tbody></table>')
        : prEmpty('No quotes on this project', 'Create a draft quote from tasks and estimated expenses.', '<button type=button class=btn data-prj=make-quote>Create draft quote</button>');
      const iHtml = invoices.length ? ('<table class=ios-inv-table style="width:100%"><thead><tr><th>Invoice</th><th>Date</th><th>Status</th><th>Total</th></tr></thead><tbody>' +
        invoices.map(function (q) { return '<tr><td>' + prEsc(q.number) + '</td><td>' + prEsc(prDateLabel(q.date)) + '</td><td>' + prEsc(q.status) + '</td><td class=num>' + prFmt(q.total) + '</td></tr>'; }).join('') + '</tbody></table>')
        : prEmpty('No invoices on this project', 'Create a draft invoice from Deposit, Tasks & expenses, or Project amount. Nothing is issued automatically.');
      panel = '<div class=ios-grid-2><div class=ios-card><div class=ios-card-h><h3>Quotes</h3></div><div class=ios-card-b>' + qHtml + '</div></div><div class=ios-card><div class=ios-card-h><h3>Invoices</h3></div><div class=ios-card-b>' + iHtml + '</div></div></div>';
    } else {
      const pr = p.profitability || {};
      panel = prJoin([
        '<div class=ios-card><div class=ios-card-b style="padding-top:16px">',
        '<div style="display:flex;flex-wrap:wrap;gap:18px;align-items:baseline;margin-bottom:16px">',
        '<div><div class=lbl style="color:var(--muted);font-size:12px;font-weight:600">Profit</div><strong style="font-size:28px">' + prFmt(pr.profit) + '</strong></div>',
        '<div>=</div><div><div class=lbl style="color:var(--muted);font-size:12px;font-weight:600">Invoiced</div><strong>' + prFmt(pr.invoiced) + '</strong></div>',
        '<div>−</div><div><div class=lbl style="color:var(--muted);font-size:12px;font-weight:600">Cost to you</div><strong>' + prFmt(pr.cost_to_you) + '</strong></div></div>',
        '<div class=ios-grid-2>',
        '<div class=prj-kpi><div class=lbl>Profit margin</div><strong>' + (pr.profit_margin == null ? '—' : (pr.profit_margin + '%')) + '</strong></div>',
        '<div class=prj-kpi><div class=lbl>Estimate</div><strong>' + prFmt(pr.estimate) + '</strong><div class=note>Remaining ' + prFmt(pr.remaining) + '</div></div>',
        '<div class=prj-kpi><div class=lbl>Value of time, tasks &amp; expenses</div><strong>' + prFmt(pr.value_of_time_tasks_expenses) + '</strong><div class=note>Uninvoiced ' + prFmt(pr.uninvoiced) + '</div></div>',
        '<div class=prj-kpi><div class=lbl>Time recorded</div><strong>' + prEsc(pr.time_recorded || '0:00') + '</strong></div>',
        '</div>',
        (pr.largest_costs || []).length ? ('<h3 style="margin:18px 0 8px;font-size:15px">Largest costs</h3><table class=ios-inv-table style="width:100%"><thead><tr><th>Task</th><th>Cost</th><th>Price</th></tr></thead><tbody>' +
          pr.largest_costs.map(function (r) { return '<tr><td>' + prEsc(r.name) + '</td><td class=num>' + prFmt(r.cost) + '</td><td class=num>' + prFmt(r.price) + '</td></tr>'; }).join('') + '</tbody></table>') : '',
        '</div></div>'
      ]);
    }
    const headExtra = subtitle ? ('<div style="color:var(--muted);margin-top:-8px;margin-bottom:10px">' + prEsc(subtitle) + '</div>') : '';
    prMain().innerHTML = prShell(title, headExtra + kpis + sub + panel, actions, [{ action: "back-list", label: "All projects" }, { label: title }]);
    prMain().dataset.prjId = String(p.id);
    wireProjects();
    startTimerTick();
  }

  async function renderTimeEntries(client) {
    __prjView = "time";
    if (!__prjWeekStart) __prjWeekStart = prMonday(prToday());
    if (!__prjTimeDay) __prjTimeDay = prToday();
    const from = __prjWeekStart;
    const to = prAddDays(from, 6);
    const rows = await prApi("list_time_entries", { client: client, from: from, to: to }).catch(function () { return []; });
    const byDay = {};
    for (let i = 0; i < 7; i++) byDay[prAddDays(from, i)] = [];
    for (let i = 0; i < rows.length; i++) { const r = rows[i]; if (byDay[r.date]) byDay[r.date].push(r); }
    const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const weekNav = prJoin([
      '<div style="display:flex;gap:8px;align-items:center;margin-bottom:12px">',
      '<button type=button class=btn data-prj=week-prev>‹</button>',
      '<strong>' + prEsc(prDateLabel(from)) + ' – ' + prEsc(prDateLabel(to)) + '</strong>',
      '<button type=button class=btn data-prj=week-next>›</button></div>'
    ]);
    const side = '<div class=prj-week>' + dayNames.map(function (n, i) {
      const d = prAddDays(from, i);
      const hrs = (byDay[d] || []).reduce(function (s, t) { return s + Number(t.hours); }, 0);
      return '<button type=button class="' + (__prjTimeDay === d ? "on" : "") + '" data-prj=pick-day data-day="' + d + '"><span>' + n + " " + Number(d.slice(8)) + '</span><span>' + prFmt(hrs) + "</span></button>";
    }).join("") + "</div>";
    const dayRows = byDay[__prjTimeDay] || [];
    const dayLabel = new Date(__prjTimeDay + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const dayTotal = dayRows.reduce(function (s, t) { return s + Number(t.hours); }, 0);
    const main = dayRows.length ? ('<table class=ios-inv-table style="width:100%"><thead><tr><th>Project</th><th>Task</th><th>Hours</th><th>Description</th><th></th></tr></thead><tbody>' +
      dayRows.map(function (t) {
        return '<tr><td>' + prEsc(t.project) + '</td><td>' + prEsc(t.task_name || '—') + '</td><td class=num>' + prFmt(t.hours) + '</td><td>' + prEsc(t.description || '') + '</td>' +
          '<td><button type=button class=btn data-prj=edit-time data-id="' + t.id + '">Edit</button> <button type=button class=btn data-prj=del-time data-id="' + t.id + '">Delete</button></td></tr>';
      }).join('') + '</tbody></table>') : prEmpty('You have no time entries', 'Add a time entry from the New time entry button.');
    const body = weekNav + '<div class=ios-grid><div class=ios-card><div class=ios-card-b style="padding-top:12px">' + side + '</div></div><div class=ios-card><div class=ios-card-h style="display:flex;justify-content:space-between"><h3>' + prEsc(dayLabel) + '</h3><span>' + prFmt(dayTotal) + ' h</span></div><div class=ios-card-b>' + main + '</div></div></div>';
    const actions = '<button type=button class=btn data-prj=timer-open>Timer</button><button type=button class="btn primary prj-primary" data-prj=add-time>New time entry</button>';
    prMain().innerHTML = prShell("Time entries", body, actions);
    wireProjects();
    startTimerTick();
  }

  async function renderStaffTime(client) {
    __prjView = "staff";
    const from = (document.getElementById("from") || {}).value || prAddDays(prToday(), -30);
    const to = (document.getElementById("to") || {}).value || prToday();
    const data = await prApi("staff_time_overview", { client: client, from: from, to: to }).catch(function () { return { staff: [], totals: {} }; });
    const t = data.totals || {};
    const tiles = prJoin([
      '<div class=ios-tiles>',
      '<div class=ios-tile><div class=lbl>Total</div><strong>' + prFmt(t.hours) + ' h</strong></div>',
      '<div class=ios-tile><div class=lbl>Chargeable %</div><strong>' + prFmt(t.chargeable_pct) + '%</strong></div>',
      '<div class=ios-tile><div class=lbl>Chargeable</div><strong>' + prFmt(t.billable_hours) + ' h</strong></div>',
      '<div class=ios-tile><div class=lbl>Non-chargeable</div><strong>' + prFmt(t.non_chargeable_hours) + ' h</strong></div></div>'
    ]);
    const rows = data.staff || [];
    const table = rows.length ? ('<div class=ios-table-wrap><table class=ios-inv-table><thead><tr><th>Staff</th><th>Projects</th><th>Total</th><th>Chargeable %</th><th>Chargeable</th><th>Non-chargeable</th><th></th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td>' + prEsc(r.staff_name) + '</td><td class=num>' + (r.project_count || 0) + '</td><td class=num>' + prFmt(r.hours) + '</td><td class=num>' + prFmt(r.chargeable_pct) + '%</td><td class=num>' + prFmt(r.billable_hours) + '</td><td class=num>' + prFmt(r.non_chargeable_hours) + '</td>' +
          '<td><button type=button class=btn data-jump=time_entries>Time entries</button></td></tr>';
      }).join('') + '</tbody></table></div>') : prEmpty('No staff time in this range', 'Add time entries on projects to see utilisation here.');
    const range = '<div class=ios-inv-filters><label>From <input type=date id=prjStaffFrom value="' + prEsc(from) + '"></label><label>To <input type=date id=prjStaffTo value="' + prEsc(to) + '"></label><button type=button class="btn primary prj-primary" data-prj=staff-update>Update</button></div>';
    prMain().innerHTML = prShell("Staff time overview", range + tiles + table, "");
    wireProjects();
  }

  async function renderSettings(client) {
    __prjView = "settings";
    const rates = await prApi("list_staff_cost_rates", { client: client }).catch(function () { return []; });
    const table = prJoin([
      '<div class=ios-card><div class=ios-card-h><h3>Staff cost rates</h3></div><div class=ios-card-b>',
      rates.length ? ('<table class=ios-inv-table style="width:100%"><thead><tr><th>Staff</th><th>Cost / hour</th><th></th></tr></thead><tbody>' +
        rates.map(function (r) { return '<tr><td>' + prEsc(r.staff_name) + '</td><td class=num>' + prFmt(r.hourly_cost) + '</td><td><button type=button class=btn data-prj=edit-rate data-name="' + prEsc(r.staff_name) + '" data-rate="' + prEsc(r.hourly_cost) + '">Edit</button></td></tr>'; }).join('') +
        '</tbody></table>') : prEmpty('No staff yet', 'Staff appear here after you assign them to a project or log time.'),
      '<div style="margin-top:12px"><button type=button class=btn data-prj=add-rate>Add staff rate</button></div></div></div>',
      '<div class=ios-card style="margin-top:14px"><div class=ios-card-h><h3>Staff permissions</h3></div><div class=ios-card-b><p class=ios-note>JournalBot lists staff who work on projects. Full user-role administration is not managed here.</p></div></div>'
    ]);
    prMain().innerHTML = prShell("Projects settings", table, "", [{ action: "back-list", label: "All projects" }, { label: "Projects settings" }]);
    wireProjects();
  }

  async function openTaskDialog(client, projectId, edit) {
    const body = prJoin([
      '<form id=prjTaskForm class="form-grid prj-form">',
      '<label>Task name<input name=name required value="' + prEsc(edit ? edit.name : '') + '" placeholder="Name or choose task"></label>',
      '<label>Estimated hours<input name=estimated_hours type=number step=0.25 min=0 value="' + prEsc(edit ? (edit.estimated_hours || 0) : '0') + '"></label>',
      '<label>Charge<select name=charge_type>',
      '<option value=hourly' + (edit && edit.charge_type === "hourly" ? " selected" : "") + '>Hourly rate</option>',
      '<option value=fixed' + (edit && edit.charge_type === "fixed" ? " selected" : "") + '>Fixed price</option>',
      '<option value=non_chargeable' + (edit && edit.charge_type === "non_chargeable" ? " selected" : "") + '>Non-chargeable</option>',
      '</select></label>',
      '<label>Rate / Fixed amount<input name=rate type=number step=0.01 min=0 value="' + prEsc(edit ? (edit.charge_type === 'fixed' ? edit.fixed_amount : edit.rate) : '0') + '"></label>',
      '<div class=form-actions><button type=button class=btn data-crud-cancel=1>Cancel</button><button class="btn primary prj-primary" type=submit>Save</button></div></form>'
    ]);
    openDialog(edit ? "Edit task" : "New task", body);
    document.getElementById("prjTaskForm").onsubmit = async function (ev) {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const ct = fd.get("charge_type");
      const rate = Number(fd.get("rate") || 0);
      const payload = { client: client, project_id: projectId, name: fd.get("name"), charge_type: ct, estimated_hours: Number(fd.get("estimated_hours") || 0), rate: ct === "hourly" ? rate : 0, fixed_amount: ct === "fixed" ? rate : 0 };
      try {
        if (edit) await prWrite("update_project_task", Object.assign({ id: edit.id }, payload));
        else await prWrite("add_project_task", payload);
        closeDialog(); prNotice("Task saved.", true); renderProjectDetail(client);
      } catch (e) { prNotice(e.message || String(e), false); }
    };
  }

  async function openExpenseDialog(client, projectId, kind) {
    const isEst = kind === "estimated";
    const body = prJoin([
      '<form id=prjExpForm class="form-grid prj-form">',
      '<label>Name<input name=name required></label>',
      isEst ? '' : ('<label>Date<input type=date name=date value="' + prToday() + '"></label>'),
      '<label>Quantity<input type=number step=0.01 name=quantity value=1></label>',
      '<label>Cost unit price<input type=number step=0.01 name=cost_unit value=0></label>',
      '<label>Charge as<select name=charge_type><option value=markup>% markup</option><option value=pass selected>Pass cost on</option><option value=custom>Custom price</option><option value=non_chargeable>Non-chargeable</option></select></label>',
      '<label>Markup %<input type=number step=0.01 name=markup_pct value=0></label>',
      '<label>Custom charge<input type=number step=0.01 name=charge_amount value=0></label>',
      '<div class=form-actions><button type=button class=btn data-crud-cancel=1>Cancel</button><button class="btn primary prj-primary" type=submit>Save</button></div></form>'
    ]);
    openDialog(isEst ? "New estimated expense" : "New expense", body);
    document.getElementById("prjExpForm").onsubmit = async function (ev) {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      try {
        await prWrite("add_project_expense", {
          client: client, project_id: projectId, kind: isEst ? "estimated" : "expense", name: fd.get("name"), date: fd.get("date") || undefined,
          quantity: Number(fd.get("quantity") || 1), cost_unit: Number(fd.get("cost_unit") || 0),
          charge_type: fd.get("charge_type"), markup_pct: Number(fd.get("markup_pct") || 0), charge_amount: Number(fd.get("charge_amount") || 0)
        });
        closeDialog(); prNotice("Saved.", true); renderProjectDetail(client);
      } catch (e) { prNotice(e.message || String(e), false); }
    };
  }

  async function openTimeDialog(client, opts) {
    opts = opts || {};
    const projects = await prApi("list_projects", { client: client }).catch(function () { return { projects: [] }; });
    const list = projects.projects || [];
    const pid = opts.project_id || __prjId || (list[0] && list[0].id) || "";
    let tasks = [];
    if (pid) { try { const p = await prApi("get_project", { client: client, id: pid }); tasks = p.tasks || []; } catch (e) {} }
    const preferStartEnd = !!(opts.start_time || opts.end_time) && !(opts.hours > 0);
    const body = prJoin([
      '<form id=prjTimeForm class="form-grid prj-form">',
      '<label><span class=prj-lab>Project</span><select name=project_id required>' + list.map(function (p) { return '<option value="' + p.id + '"' + (String(p.id) === String(pid) ? ' selected' : '') + '>' + prEsc((p.contact ? p.contact + ' — ' : '') + p.name) + '</option>'; }).join('') + '</select></label>',
      '<label><span class=prj-lab>Task</span><select name=task_id><option value="">—</option>' + tasks.map(function (t) { return '<option value="' + t.id + '"' + (String(opts.task_id) === String(t.id) ? ' selected' : '') + '>' + prEsc(t.name) + '</option>'; }).join('') + '</select></label>',
      '<label><span class=prj-lab>Description</span><input name=description value="' + prEsc(opts.description || '') + '"></label>',
      '<label><span class=prj-lab>Date</span><input type=date name=date value="' + prEsc(opts.date || __prjTimeDay || prToday()) + '" required></label>',
      '<div class=prj-time-mode role=radiogroup aria-label="Time entry mode">',
      '<label><input type=radio name=time_mode value=duration' + (preferStartEnd ? '' : ' checked') + '> Duration</label>',
      '<label><input type=radio name=time_mode value=start_end' + (preferStartEnd ? ' checked' : '') + '> Start &amp; end</label>',
      '</div>',
      '<div class=prj-time-block data-prj-time=duration' + (preferStartEnd ? ' hidden' : '') + '>',
      '<label><span class=prj-lab>Duration (hours)</span><input type=number step=0.05 min=0 name=hours value="' + prEsc(opts.hours != null ? opts.hours : '1') + '"></label>',
      '<div class=ios-actions style="margin:4px 0 8px">',
      '<button type=button class=btn data-prj-add-hours=0.1667>+0:10</button>',
      '<button type=button class=btn data-prj-add-hours=0.25>+0:15</button>',
      '<button type=button class=btn data-prj-add-hours=0.5>+0:30</button>',
      '<button type=button class=btn data-prj-add-hours=1>+1:00</button></div></div>',
      '<div class=prj-time-block data-prj-time=start_end' + (preferStartEnd ? '' : ' hidden') + '>',
      '<label><span class=prj-lab>Start</span><input type=time name=start_time value="' + prEsc(opts.start_time || '') + '"></label>',
      '<label><span class=prj-lab>End</span><input type=time name=end_time value="' + prEsc(opts.end_time || '') + '"></label></div>',
      '<label><span class=prj-lab>Staff</span><input name=staff_name value="' + prEsc(opts.staff_name || '') + '" placeholder="Optional"></label>',
      '<div class=form-actions><button type=button class=btn data-crud-cancel=1>Cancel</button><button class="btn primary prj-primary" type=submit>Save</button></div></form>'
    ]);
    openDialog(opts.id ? "Edit time entry" : "New time entry", body, true);
    const form = document.getElementById("prjTimeForm");
    function syncTimeMode() {
      const mode = (form.querySelector('input[name=time_mode]:checked') || {}).value || "duration";
      form.querySelectorAll("[data-prj-time]").forEach(function (el) {
        el.hidden = el.getAttribute("data-prj-time") !== mode;
      });
    }
    form.querySelectorAll('input[name=time_mode]').forEach(function (r) { r.addEventListener("change", syncTimeMode); });
    syncTimeMode();
    form.querySelectorAll("[data-prj-add-hours]").forEach(function (b) {
      b.addEventListener("click", function () {
        const inp = form.elements.hours;
        inp.value = String(Math.round(((Number(inp.value) || 0) + Number(b.getAttribute("data-prj-add-hours"))) * 1000) / 1000);
      });
    });
    form.elements.project_id.addEventListener("change", async function () {
      const id = form.elements.project_id.value;
      try {
        const p = await prApi("get_project", { client: client, id: id });
        form.elements.task_id.innerHTML = '<option value="">—</option>' + (p.tasks || []).map(function (t) { return '<option value="' + t.id + '">' + prEsc(t.name) + '</option>'; }).join('');
      } catch (e) {}
    });
    form.onsubmit = async function (ev) {
      ev.preventDefault();
      const fd = new FormData(form);
      const mode = String(fd.get("time_mode") || "duration");
      let hours = Number(fd.get("hours") || 0);
      let start_time = fd.get("start_time") || undefined;
      let end_time = fd.get("end_time") || undefined;
      if (mode === "start_end") {
        hours = 0;
        if (start_time && end_time) {
          const [sh, sm] = String(start_time).split(":").map(Number);
          const [eh, em] = String(end_time).split(":").map(Number);
          let mins = (eh * 60 + em) - (sh * 60 + sm);
          if (mins < 0) mins += 24 * 60;
          hours = Math.round((mins / 60) * 1000) / 1000;
        }
      } else {
        start_time = undefined; end_time = undefined;
      }
      const payload = {
        client: client, project_id: Number(fd.get("project_id")), task_id: fd.get("task_id") ? Number(fd.get("task_id")) : undefined,
        description: fd.get("description"), date: fd.get("date"), hours: hours,
        start_time: start_time, end_time: end_time,
        staff_name: fd.get("staff_name") || ""
      };
      try {
        if (opts.id) await prWrite("update_time_entry", Object.assign({ id: opts.id }, payload));
        else await prWrite("add_time_entry", payload);
        closeDialog(); prNotice("Time entry saved.", true);
        if (__prjView === "detail") renderProjectDetail(client);
        else if (typeof render === "function") render();
      } catch (e) { prNotice(e.message || String(e), false); }
    };
  }

  function closeMenus() { document.querySelectorAll("[data-prj-menu]").forEach(function (m) { m.hidden = true; }); }

  function wireProjects() {
    const root = prMain();
    if (!root) return;
    root.onclick = async function (ev) {
      const t = ev.target.closest("[data-prj],[data-jump],[data-crud-cancel]");
      if (!t) return;
      if (t.hasAttribute("data-crud-cancel")) { closeDialog(); return; }
      if (t.hasAttribute("data-jump")) return;
      const act = t.getAttribute("data-prj");
      if (!act) return;
      const client = prClient();
      try {
        if (act === "status") { __prjStatus = t.getAttribute("data-status"); await renderProjectsList(client); return; }
        if (act === "new-menu" || act === "reports-menu" || act === "kebab-list" || act === "row-menu" || act === "add-menu" || act === "quote-menu" || act === "inv-menu" || act === "detail-kebab" || act === "task-menu" || act === "time-menu") {
          const menu = t.parentElement.querySelector("[data-prj-menu]");
          const open = menu && menu.hidden;
          closeMenus();
          if (menu) menu.hidden = !open;
          return;
        }
        if (act === "new-project") { closeMenus(); await openProjectDialog(client, t.getAttribute("data-status") || "in_progress"); return; }
        if (act === "open-settings") { closeMenus(); __prjView = "settings"; await renderSettings(client); return; }
        if (act === "back-list") { __prjId = null; __prjView = "list"; if (typeof selectTab === "function") selectTab("projects"); else await renderProjectsList(client); return; }
        if (act === "open") { __prjId = Number(t.getAttribute("data-id")); __prjDetailTab = "tasks"; await renderProjectDetail(client); return; }
        if (act === "set-status") {
          closeMenus();
          let st = t.getAttribute("data-status");
          if (st === "closed") st = "completed";
          await prWrite("update_project_status", { client: client, id: Number(t.getAttribute("data-id")), status: st });
          prNotice("Status updated.", true);
          if (__prjView === "detail") await renderProjectDetail(client); else await renderProjectsList(client);
          return;
        }
        if (act === "edit-project") { closeMenus(); const id = Number(t.getAttribute("data-id")); const p = await prApi("get_project", { client: client, id: id }); await openProjectDialog(client, p); return; }
        if (act === "dup-project") { closeMenus(); await prWrite("duplicate_project", { client: client, id: Number(t.getAttribute("data-id")) }); prNotice("Project duplicated.", true); await renderProjectsList(client); return; }
        if (act === "del-project") { closeMenus(); if (!confirm("Delete this project?")) return; await prWrite("delete_project", { client: client, id: Number(t.getAttribute("data-id")) }); prNotice("Project deleted.", true); await renderProjectsList(client); return; }
        if (act === "detail-tab") { __prjDetailTab = t.getAttribute("data-tab"); await renderProjectDetail(client); return; }
        if (act === "add-task") { closeMenus(); await openTaskDialog(client, __prjId); return; }
        if (act === "edit-task") { closeMenus(); const p = await prApi("get_project", { client: client, id: __prjId }); const task = (p.tasks || []).find(function (x) { return String(x.id) === t.getAttribute("data-id"); }); await openTaskDialog(client, __prjId, task); return; }
        if (act === "del-task") { closeMenus(); if (!confirm("Delete this task?")) return; await prWrite("delete_project_task", { client: client, id: Number(t.getAttribute("data-id")) }); await renderProjectDetail(client); return; }
        if (act === "mark-task-inv") { closeMenus(); await prWrite("mark_time_invoiced", { client: client, project_id: __prjId, task_id: Number(t.getAttribute("data-id")) }); prNotice("Marked as invoiced.", true); await renderProjectDetail(client); return; }
        if (act === "add-exp") { closeMenus(); await openExpenseDialog(client, __prjId, "expense"); return; }
        if (act === "add-est-exp") { closeMenus(); await openExpenseDialog(client, __prjId, "estimated"); return; }
        if (act === "del-exp") { await prWrite("delete_project_expense", { client: client, id: Number(t.getAttribute("data-id")) }); await renderProjectDetail(client); return; }
        if (act === "add-time") { closeMenus(); await openTimeDialog(client, { project_id: __prjId || undefined, task_id: t.getAttribute("data-task") || undefined }); return; }
        if (act === "edit-time") { closeMenus(); const id = Number(t.getAttribute("data-id")); const rows = await prApi("list_time_entries", { client: client, project_id: __prjId || undefined }); const row = (rows || []).find(function (x) { return x.id === id; }); await openTimeDialog(client, row || { id: id }); return; }
        if (act === "del-time") { closeMenus(); if (!confirm("Delete this time entry?")) return; await prWrite("delete_time_entry", { client: client, id: Number(t.getAttribute("data-id")) }); if (__prjView === "detail") await renderProjectDetail(client); else await renderTimeEntries(client); return; }
        if (act === "mark-time-inv") { closeMenus(); await prWrite("mark_time_invoiced", { client: client, project_id: __prjId, time_entry_ids: [Number(t.getAttribute("data-id"))] }); prNotice("Marked as invoiced.", true); await renderProjectDetail(client); return; }
        if (act === "make-quote") { closeMenus(); const res = await prWrite("quote_project", { client: client, project_id: __prjId }); prNotice((res && res.note) || "Draft quote created.", true); await renderProjectDetail(client); return; }
        if (act === "inv") {
          closeMenus();
          const mode = t.getAttribute("data-mode");
          if (mode === "quote") { prNotice("Create or open a quote first, then invoice from Sales if needed. Or use Tasks & expenses / Project amount.", false); return; }
          let amount, percent;
          if (mode === "deposit" || mode === "project_amount") {
            const v = prompt(mode === "deposit" ? "Deposit amount" : "Amount (or leave blank and enter % next)", "");
            if (v == null) return;
            if (mode === "project_amount" && !v) { const p = prompt("Percent of estimate", "100"); if (p == null) return; percent = Number(p); }
            else amount = Number(v);
          }
          const res = await prWrite("invoice_project", { client: client, project_id: __prjId, mode: mode, amount: amount, percent: percent });
          prNotice((res && res.note) || ("Draft invoice " + (res.invoice && res.invoice.number) + " created."), true);
          await renderProjectDetail(client);
          return;
        }
        if (act === "assign") {
          const cur = await prApi("get_project", { client: client, id: __prjId });
          const names = prompt("Assign staff (comma-separated names)", (cur.staff || []).map(function (s) { return s.staff_name; }).join(", "));
          if (names == null) return;
          await prWrite("assign_project_staff", { client: client, project_id: __prjId, staff_names: names.split(",").map(function (x) { return x.trim(); }).filter(Boolean) });
          prNotice("Staff assigned.", true);
          await renderProjectDetail(client);
          return;
        }
        if (act === "week-prev") { __prjWeekStart = prAddDays(__prjWeekStart, -7); __prjTimeDay = __prjWeekStart; await renderTimeEntries(client); return; }
        if (act === "week-next") { __prjWeekStart = prAddDays(__prjWeekStart, 7); __prjTimeDay = __prjWeekStart; await renderTimeEntries(client); return; }
        if (act === "pick-day") { __prjTimeDay = t.getAttribute("data-day"); await renderTimeEntries(client); return; }
        if (act === "staff-update") {
          const f = (document.getElementById("prjStaffFrom") || {}).value;
          const to = (document.getElementById("prjStaffTo") || {}).value;
          if (f && document.getElementById("from")) document.getElementById("from").value = f;
          if (to && document.getElementById("to")) document.getElementById("to").value = to;
          await renderStaffTime(client);
          return;
        }
        if (act === "edit-rate" || act === "add-rate") {
          const name = act === "add-rate" ? prompt("Staff name") : t.getAttribute("data-name");
          if (!name) return;
          const rate = prompt("Hourly cost rate", act === "edit-rate" ? t.getAttribute("data-rate") : "0");
          if (rate == null) return;
          await prWrite("update_staff_cost_rate", { client: client, staff_name: name, hourly_cost: Number(rate) });
          prNotice("Cost rate saved.", true);
          await renderSettings(client);
          return;
        }
        if (act === "timer-open" || act === "timer-toggle") {
          if (!__timer.running) { __timer.running = true; __timer.startedAt = Date.now(); startTimerTick(); }
          else { __timer.elapsedMs += Date.now() - __timer.startedAt; __timer.running = false; __timer.startedAt = null; }
          const panel = document.getElementById("prjTimerPanel");
          if (panel) panel.outerHTML = timerPanelHtml();
          return;
        }
        if (act === "timer-reset") { __timer.running = false; __timer.startedAt = null; __timer.elapsedMs = 0; const panel = document.getElementById("prjTimerPanel"); if (panel) panel.outerHTML = timerPanelHtml(); return; }
        if (act === "timer-save") {
          const ms = __timer.running && __timer.startedAt ? (__timer.elapsedMs + (Date.now() - __timer.startedAt)) : __timer.elapsedMs;
          const hours = Math.round((ms / 3600000) * 1000) / 1000;
          if (!(hours > 0)) { prNotice("Timer has no time to save.", false); return; }
          await openTimeDialog(client, { project_id: __prjId || undefined, hours: hours, date: prToday() });
          __timer.running = false; __timer.startedAt = null; __timer.elapsedMs = 0;
          return;
        }
      } catch (e) {
        console.error(e);
        prNotice(e.message || String(e), false);
      }
    };
    const search = root.querySelector('input[data-prj="search"]');
    if (search) search.addEventListener("input", function () {
      __prjSearch = search.value;
      clearTimeout(search._t);
      search._t = setTimeout(function () { renderProjectsList(prClient()); }, 200);
    });
    const filter = root.querySelector('select[data-prj="filter"]');
    if (filter) filter.addEventListener("change", function () { __prjFilter = filter.value; renderProjectsList(prClient()); });
  }

  async function jbHandleProjectsTab(client) {
    ensurePrjStyle();
    const cur = (typeof tab !== "undefined" ? tab : "");
    if (cur === "projects") {
      if (__prjView === "detail" && __prjId) { await renderProjectDetail(client); return true; }
      if (__prjView === "settings") { await renderSettings(client); return true; }
      await renderProjectsList(client); return true;
    }
    if (cur === "time_entries") { await renderTimeEntries(client); return true; }
    if (cur === "staff_time") { await renderStaffTime(client); return true; }
    if (cur === "project_settings") { await renderSettings(client); return true; }
    return false;
  }
  window.jbHandleProjectsTab = jbHandleProjectsTab;

  function installProjectsWrapper() {
    if (typeof booksHandleTab !== "function") return false;
    if (booksHandleTab.__jbProjectsWrapper) return true;
    const prev = booksHandleTab;
    const wrapped = async function booksHandleTabProjects(client) {
      try {
        const pageTitleEl = document.getElementById("pageTitle");
        if (pageTitleEl && PRJ_TABS.has(tab)) { pageTitleEl.hidden = true; pageTitleEl.textContent = ""; }
        const filters = document.querySelector(".page-filters");
        if (filters && PRJ_TABS.has(tab) && tab !== "staff_time") filters.style.display = "none";
        const handled = await jbHandleProjectsTab(client);
        if (handled) return true;
      } catch (e) {
        console.error(e);
        prNotice(e.message || String(e), false);
        return true;
      }
      return prev(client);
    };
    wrapped.__jbProjectsWrapper = true;
    if (prev.__jbTaxWrapper) wrapped.__jbTaxWrapper = true;
    if (prev.__jbContactsWrapper) wrapped.__jbContactsWrapper = true;
    booksHandleTab = wrapped;
    return true;
  }
  const _waitPrj = setInterval(function () { if (installProjectsWrapper()) clearInterval(_waitPrj); }, 30);
  setTimeout(function () { clearInterval(_waitPrj); }, 15000);
})();
