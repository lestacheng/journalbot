// JournalBot CRM Deals Frontend: Deals Board (Kanban drag-and-drop), Deals List, and Deal 3-Column Record (with Sales Path & Create Quote).
// Loads after books-crm.js. Wraps booksHandleTab cleanly.
(() => {
  const DEAL_TABS = new Set(["crm_deals", "crm_deal_detail"]);

  const state = {
    viewMode: "board", // "board" | "list"
    tab: "all",        // "all" | "open" | "closing_month" | "won"
    savedViewId: null,
    pipelineId: null,
    search: "",
    stageId: "",
    owner: "",
    forecast: "",
    sortKey: "expected_close_date",
    sortDir: "asc",
    selected: new Set(),
    detail: { id: 0, subTab: "overview", tlFilter: "all", keyOpen: true, composerType: "note" },
  };

  const C = () => window.JBCrm;

  function openLostReasonModal(dealId, stageId, dealName) {
    const html =
      '<form id="crmLostForm">' +
      '<p style="margin:0 0 10px;font-size:13px;color:#4b5563;">Moving <strong>' + C().esc(dealName || "Deal") + '</strong> to Closed Lost. Please record the primary reason:</p>' +
      '<div class="crm-form-grid">' +
      '<div class="crm-form-field full"><label>Lost reason</label><select name="reason_preset" id="crmLostPreset">' +
      ["Price / Budget", "Competitor selected", "Timing / Deferred", "No decision / Unresponsive", "Scope mismatch", "Other"].map((r) =>
        '<option value="' + C().esc(r) + '">' + C().esc(r) + "</option>"
      ).join("") + "</select></div>" +
      '<div class="crm-form-field full"><label>Additional notes (optional)</label><input name="reason_note" placeholder="Extra context for future follow-up..."></div>' +
      "</div>" +
      '<div class="crm-form-actions">' +
      '<button type="button" class="btn" id="crmModalCancel">Cancel</button>' +
      '<button type="submit" class="btn primary" style="background:#dc2626;border-color:#dc2626;">Mark Closed Lost</button>' +
      "</div></form>";
    openCrudDialog("Closed Lost Reason", html);
    document.getElementById("crmModalCancel")?.addEventListener("click", () => closeCrudDialog());
    document.getElementById("crmLostForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const reason = [fd.get("reason_preset"), fd.get("reason_note")].filter(Boolean).join(" — ");
      try {
        await C().write("crm_move_deal_stage", { client: C().client(), id: dealId, stage_id: stageId, lost_reason: reason });
        closeCrudDialog();
        C().notice("Deal marked Closed Lost.", true);
        if (typeof render === "function") render();
      } catch (e) { C().notice(e.message || String(e), false); }
    });
  }

  // ==================== 1. DEALS INDEX (BOARD + LIST) ====================
  async function renderDealsIndex(cid) {
    const [pipelines, allDeals, savedViews] = await Promise.all([
      C().api("crm_list_pipelines", { client: cid }),
      C().api("crm_list_deals", { client: cid }),
      C().api("crm_list_saved_views", { client: cid, object_type: "deals" }).catch(() => []),
    ]);

    const pipeline = pipelines.find((p) => p.id === state.pipelineId) || pipelines[0] || { id: 0, name: "Sales Pipeline", stages: [] };
    state.pipelineId = pipeline.id;
    const stages = pipeline.stages || [];
    const owners = [...new Set(allDeals.map((d) => d.owner_name).filter(Boolean))].sort();
    const cur = C().currency(cid);
    const td = C().today();
    const ym = td.slice(0, 7);

    let rows = allDeals.filter((d) => !pipeline.id || d.pipeline_id === pipeline.id);
    if (state.tab === "open") rows = rows.filter((d) => !d.stage_is_won && !d.stage_is_lost);
    else if (state.tab === "closing_month") rows = rows.filter((d) => !d.stage_is_won && !d.stage_is_lost && String(d.expected_close_date || "").startsWith(ym));
    else if (state.tab === "won") rows = rows.filter((d) => d.stage_is_won);

    if (state.stageId) rows = rows.filter((d) => String(d.stage_id) === String(state.stageId));
    if (state.owner) rows = rows.filter((d) => d.owner_name === state.owner);
    if (state.forecast) rows = rows.filter((d) => d.forecast_category === state.forecast);
    if (state.search) {
      const q = state.search.toLowerCase().trim();
      rows = rows.filter((d) => [d.name, d.contact_name, d.owner_name, d.stage_name, d.quote_number, d.invoice_number].some((v) => String(v || "").toLowerCase().includes(q)));
    }

    const totalAmt = rows.reduce((s, d) => s + Number(d.amount || 0), 0);
    const weightedAmt = rows.reduce((s, d) => s + Number(d.weighted_amount || 0), 0);
    const hasFilters = Boolean(state.search || state.stageId || state.owner || state.forecast);

    // Header + View Switcher + Pipeline Selector
    let bodyHtml = "";
    if (state.viewMode === "board") {
      bodyHtml = '<div class="crm-board" id="crmDealsBoard">' +
        stages.map((st) => {
          const laneDeals = rows.filter((d) => d.stage_id === st.id);
          const laneTotal = laneDeals.reduce((s, d) => s + Number(d.amount || 0), 0);
          const laneWeighted = laneDeals.reduce((s, d) => s + Number(d.weighted_amount || 0), 0);
          return '<div class="crm-lane" data-crm-lane-stage="' + st.id + '" data-is-lost="' + (st.is_lost ? "1" : "0") + '">' +
            '<div class="crm-lane-head">' +
            '<div class="crm-lane-title-row">' +
            '<span class="crm-stage-pill" style="background:' + C().esc(st.color) + ';">' + C().esc(st.name) + "</span>" +
            '<span class="crm-lane-cnt">' + laneDeals.length + "</span>" +
            "</div>" +
            '<div class="crm-lane-totals"><span>Total <strong>' + C().money(laneTotal, cur) + '</strong></span><span>Wtd ' + C().money(laneWeighted, cur) + "</span></div>" +
            "</div>" +
            '<div class="crm-lane-body">' +
            (laneDeals.length
              ? laneDeals.map((d) => {
                  const isOver = !d.stage_is_won && !d.stage_is_lost && d.expected_close_date && String(d.expected_close_date).slice(0, 10) < td;
                  return '<div class="crm-deal-card" draggable="true" data-crm-drag-deal="' + d.id + '" data-deal-name="' + C().esc(d.name) + '">' +
                    '<button type="button" class="crm-deal-card-title" data-crm-open-deal="' + d.id + '">' + C().esc(d.name) + "</button>" +
                    '<div class="crm-deal-card-co">' + C().esc(d.contact_name || "No company linked") + "</div>" +
                    '<div class="crm-deal-card-amt">' + C().money(d.amount, d.currency || cur) + "</div>" +
                    '<div class="crm-deal-card-meta">' +
                    '<span class="' + (isOver ? "crm-overdue" : "") + '">Close: ' + C().esc(C().fmtDate(d.expected_close_date)) + "</span>" +
                    C().forecastBadge(d.forecast_category) +
                    "</div>" +
                    '<div class="crm-deal-card-foot">' +
                    '<span>' + C().esc(d.owner_name || "Unassigned") + (d.quote_number ? " · " + C().esc(d.quote_number) : "") + "</span>" +
                    '<button type="button" class="crm-link" style="font-size:11.5px;" data-crm-open-deal="' + d.id + '">View</button>' +
                    "</div></div>";
                }).join("")
              : '<div class="crm-lane-empty">Drop deals here</div>') +
            "</div></div>";
        }).join("") +
        "</div>";
    } else {
      const sk = state.sortKey;
      const sdir = state.sortDir === "asc" ? 1 : -1;
      rows.sort((a, b) => {
        if (sk === "amount" || sk === "weighted_amount") return (Number(a[sk] || 0) - Number(b[sk] || 0)) * sdir;
        return String(a[sk] || "").localeCompare(String(b[sk] || "")) * sdir;
      });
      const sortTh = (key, label, num = false) =>
        '<th class="' + (num ? "num" : "") + '"><button type="button" class="crm-link" style="color:inherit;font-weight:700;" data-crm-deal-sort="' + key + '">' +
        C().esc(label) + (sk === key ? (sdir === 1 ? " ↑" : " ↓") : "") + "</button></th>";

      const selCount = state.selected.size;
      bodyHtml =
        '<div class="crm-selection-bar' + (selCount ? " is-open" : "") + '" id="crmDealsSelBar" aria-hidden="' + (selCount ? "false" : "true") + '">' +
        '<span class="crm-sel-count" id="crmDealsSelCount">' + selCount + (selCount === 1 ? " deal selected" : " deals selected") + "</span>" +
        '<button type="button" class="crm-sel-btn" id="crmDealsSelAssign">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>' +
        "<span>Assign</span></button>" +
        '<button type="button" class="crm-sel-btn" id="crmDealsSelEdit">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>' +
        "<span>Edit</span></button>" +
        '<button type="button" class="crm-sel-btn" id="crmDealsSelDelete">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>' +
        "<span>Delete</span></button>" +
        '<button type="button" class="crm-sel-btn" id="crmDealsSelTasks">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>' +
        "<span>Create tasks</span></button>" +
        '<button type="button" class="crm-sel-btn" id="crmDealsSelMore" aria-haspopup="menu" aria-expanded="false">' +
        "<span>More</span>" +
        '<svg viewBox="0 0 24 24" fill="currentColor" style="width:12px;height:12px;"><path d="M7 10l5 5 5-5z"/></svg></button>' +
        '<button type="button" class="crm-sel-close" id="crmDealsSelClose" title="Clear selection" aria-label="Clear selection">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>' +
        "</div>" +
        '<div class="crm-grid-wrap"><table class="crm-grid-table"><thead><tr>' +
        '<th class="crm-chk-col"><input type="checkbox" id="crmDealsCheckAll" aria-label="Select all"' + (rows.length && rows.every((r) => state.selected.has(r.id)) ? " checked" : "") + "></th>" +
        sortTh("name", "Deal") +
        sortTh("contact_name", "Company") +
        sortTh("stage_name", "Stage") +
        sortTh("amount", "Amount", true) +
        sortTh("weighted_amount", "Weighted", true) +
        sortTh("expected_close_date", "Close Date") +
        sortTh("forecast_category", "Forecast") +
        sortTh("owner_name", "Owner") +
        "<th>Quote / Invoice</th>" +
        "</tr></thead><tbody>" +
        (rows.length
          ? rows.map((d) => {
              const isOver = !d.stage_is_won && !d.stage_is_lost && d.expected_close_date && String(d.expected_close_date).slice(0, 10) < td;
              const pencilBtn = (field, label) =>
                '<button type="button" class="crm-inline-edit-btn" data-deal-edit-id="' + d.id + '" data-deal-edit-field="' + field + '" data-deal-edit-label="' + C().esc(label) + '" title="Edit ' + C().esc(label.toLowerCase()) + '" aria-label="Edit ' + C().esc(label.toLowerCase()) + '">' +
                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg></button>';
              return "<tr>" +
                '<td class="crm-chk-col"><input type="checkbox" data-crm-deal-chk="' + d.id + '"' + (state.selected.has(d.id) ? " checked" : "") + "></td>" +
                '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val"><button type="button" class="crm-cell-name" data-crm-open-deal="' + d.id + '">' + C().esc(d.name) + "</button></span>" + pencilBtn("name", "Deal name") + "</div></td>" +
                "<td>" + (d.contact_id ? '<button type="button" class="crm-cell-name" data-crm-open-contact="' + d.contact_id + '">' + C().esc(d.contact_name) + "</button>" : '<span class="crm-cell-empty">—</span>') + "</td>" +
                '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val"><span class="crm-stage-pill" style="background:' + C().esc(d.stage_color) + ';font-size:11px;padding:2px 8px;">' + C().esc(d.stage_name) + "</span></span>" + pencilBtn("stage_id", "Stage") + "</div></td>" +
                '<td class="crm-inline-cell num"><div class="crm-inline-cell-inner"><span class="crm-inline-val" style="margin-left:auto;">' + C().money(d.amount, d.currency || cur) + "</span>" + pencilBtn("amount", "Amount") + "</div></td>" +
                '<td class="num">' + C().money(d.weighted_amount, d.currency || cur) + "</td>" +
                '<td class="crm-inline-cell' + (isOver ? " crm-overdue" : "") + '"><div class="crm-inline-cell-inner"><span class="crm-inline-val">' + C().esc(C().fmtDate(d.expected_close_date)) + "</span>" + pencilBtn("expected_close_date", "Close date") + "</div></td>" +
                '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val">' + C().forecastBadge(d.forecast_category) + "</span>" + pencilBtn("forecast_category", "Forecast") + "</div></td>" +
                '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val">' + (d.owner_name ? C().esc(d.owner_name) : '<span class="crm-cell-empty">—</span>') + "</span>" + pencilBtn("owner_name", "Owner") + "</div></td>" +
                "<td>" + (d.quote_number ? C().pill(d.quote_number, "blue") : "") + (d.invoice_number ? " " + C().pill(d.invoice_number, "green") : "") + (!d.quote_number && !d.invoice_number ? '<span class="crm-cell-empty">—</span>' : "") + "</td>" +
                "</tr>";
            }).join("")
          : '<tr><td colspan="10" style="text-align:center;padding:34px 16px;color:#6b7280;">No deals match your filters.</td></tr>') +
        "</tbody></table></div>";
    }

    const dealsMoreHtml =
      '<div class="ios-popover ios-inv-new">' +
      '<button type="button" class="pd-outline-icon-btn" id="crmDealsMoreBtn" aria-haspopup="menu" aria-expanded="false" aria-label="More actions">⋯</button>' +
      '<div class="ios-popover-menu" id="crmDealsMoreMenu" hidden>' +
      '<button type="button" id="crmDealsImport">Import CSV</button>' +
      '<button type="button" id="crmDealsCsv">Export CSV</button>' +
      "</div></div>";
    const dealsFiltersHtml =
      '<select class="crm-filter-pill" id="crmDealsPipeline">' +
      pipelines.map((p) => '<option value="' + p.id + '"' + (p.id === pipeline.id ? " selected" : "") + ">" + C().esc(p.name) + "</option>").join("") +
      "</select>" +
      '<select class="crm-filter-pill' + (state.stageId ? " active" : "") + '" id="crmDealsFStage"><option value="">Stage</option>' +
      stages.map((st) => '<option value="' + st.id + '"' + (String(state.stageId) === String(st.id) ? " selected" : "") + ">" + C().esc(st.name) + "</option>").join("") + "</select>" +
      '<select class="crm-filter-pill' + (state.owner ? " active" : "") + '" id="crmDealsFOwner"><option value="">Owner</option>' +
      owners.map((o) => '<option value="' + C().esc(o) + '"' + (state.owner === o ? " selected" : "") + ">" + C().esc(o) + "</option>").join("") + "</select>" +
      '<select class="crm-filter-pill' + (state.forecast ? " active" : "") + '" id="crmDealsFForecast"><option value="">Forecast</option>' +
      [["pipeline", "Pipeline"], ["best_case", "Best Case"], ["commit", "Commit"], ["closed", "Closed"]].map(([k, l]) =>
        '<option value="' + k + '"' + (state.forecast === k ? " selected" : "") + ">" + C().esc(l) + "</option>"
      ).join("") + "</select>" +
      (hasFilters ? '<button type="button" class="pd-outline-btn" id="crmDealsClear">Clear</button>' : "");
    const dealsViewsHtml =
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;width:100%;">' +
      '<div class="crm-views-bar" style="margin-bottom:0;">' +
      [["all", "All deals"], ["open", "Open deals"], ["closing_month", "Closing this month"], ["won", "Closed won"]].map(([k, lbl]) =>
        '<button type="button" class="crm-view-tab' + (!state.savedViewId && state.tab === k ? " on" : "") + '" data-crm-deal-tab="' + k + '">' + C().esc(lbl) + "</button>"
      ).join("") +
      savedViews.map((v) =>
        '<button type="button" class="crm-view-tab' + (state.savedViewId === v.id ? " on" : "") + '" data-crm-deal-sv="' + v.id + '">' + C().esc(v.name) +
        '<span class="crm-view-del" data-crm-del-dsv="' + v.id + '" title="Delete view">&times;</span></button>'
      ).join("") +
      '<button type="button" class="crm-view-add" id="crmDealsSaveView">+ Save view</button>' +
      "</div>" +
      '<div class="crm-view-switch">' +
      '<button type="button" id="crmDealsModeBoard" class="' + (state.viewMode === "board" ? "on" : "") + '">Board</button>' +
      '<button type="button" id="crmDealsModeList" class="' + (state.viewMode === "list" ? "on" : "") + '">List</button>' +
      "</div></div>";

    document.getElementById("main").innerHTML = '<div class="ios-sales">' + window.jbPdShell.render({
      parent: "CRM",
      parentJump: "crm_overview",
      title: "Deals",
      searchId: "crmDealsSearch",
      searchPlaceholder: "Search Deals",
      searchValue: state.search || "",
      splitBtn: {
        label: "+ Deal",
        attrs: 'id="crmDealsNew"',
        menuItems: [
          { label: "New deal", attrs: 'id="crmDealsNewMenu"' },
          { label: "Import CSV", attrs: 'id="crmDealsImportMenu"' },
          { label: "Export CSV", attrs: 'id="crmDealsCsvMenu"' },
        ],
      },
      countText: rows.length + (rows.length === 1 ? " deal" : " deals"),
      refreshId: "crmDealsRefresh",
      filterHtml: dealsFiltersHtml,
      moreHtml: dealsMoreHtml,
      condBarHtml: dealsViewsHtml,
      bodyHtml,
    }) + "</div>";
    window.jbPdShell.wire(() => render());
    document.getElementById("crmDealsNewMenu")?.addEventListener("click", () => document.getElementById("crmDealsNew")?.click());
    document.getElementById("crmDealsImportMenu")?.addEventListener("click", () => document.getElementById("crmDealsImport")?.click());
    document.getElementById("crmDealsCsvMenu")?.addEventListener("click", () => document.getElementById("crmDealsCsv")?.click());

    // Wire events
    const moreBtn = document.getElementById("crmDealsMoreBtn");
    const moreMenu = document.getElementById("crmDealsMoreMenu");
    moreBtn?.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (!moreMenu) return;
      moreMenu.hidden = !moreMenu.hidden;
      moreBtn.setAttribute("aria-expanded", String(!moreMenu.hidden));
    });
    moreMenu?.addEventListener("click", () => {
      moreMenu.hidden = true;
      moreBtn?.setAttribute("aria-expanded", "false");
    });
    if (!window.__crmDealsMoreOutsideClick) {
      window.__crmDealsMoreOutsideClick = true;
      document.addEventListener("click", (ev) => {
        const m = document.getElementById("crmDealsMoreMenu");
        const t = document.getElementById("crmDealsMoreBtn");
        if (!m || m.hidden || ev.target.closest("#crmDealsMoreMenu, #crmDealsMoreBtn")) return;
        m.hidden = true;
        t?.setAttribute("aria-expanded", "false");
      });
    }
    document.getElementById("crmDealsNew")?.addEventListener("click", () => C().openDealModal());
    document.getElementById("crmDealsModeBoard")?.addEventListener("click", () => { state.viewMode = "board"; render(); });
    document.getElementById("crmDealsModeList")?.addEventListener("click", () => { state.viewMode = "list"; render(); });
    document.getElementById("crmDealsPipeline")?.addEventListener("change", (ev) => { state.pipelineId = Number(ev.target.value); render(); });
    document.getElementById("crmDealsSearch")?.addEventListener("input", (ev) => { state.search = ev.target.value; render(); });
    document.getElementById("crmDealsFStage")?.addEventListener("change", (ev) => { state.stageId = ev.target.value; render(); });
    document.getElementById("crmDealsFOwner")?.addEventListener("change", (ev) => { state.owner = ev.target.value; render(); });
    document.getElementById("crmDealsFForecast")?.addEventListener("change", (ev) => { state.forecast = ev.target.value; render(); });
    document.getElementById("crmDealsClear")?.addEventListener("click", () => {
      state.search = ""; state.stageId = ""; state.owner = ""; state.forecast = ""; state.savedViewId = null; render();
    });
    document.getElementById("crmDealsSaveView")?.addEventListener("click", () => {
      C().openSaveViewModal("deals", { tab: state.tab, stageId: state.stageId, owner: state.owner, forecast: state.forecast }, state.viewMode);
    });
    document.getElementById("crmDealsImport")?.addEventListener("click", () => window.jbCrmOpenImportModal && window.jbCrmOpenImportModal("deal", cid, () => renderDealsIndex(cid)));
    document.getElementById("crmDealsCsv")?.addEventListener("click", () => {
      C().exportCsv("crm-deals.csv",
        ["Deal", "Company", "Stage", "Amount", "Weighted", "Currency", "Close Date", "Forecast", "Owner", "Quote", "Invoice"],
        rows.map((d) => [d.name, d.contact_name, d.stage_name, d.amount, d.weighted_amount, d.currency, d.expected_close_date, d.forecast_category, d.owner_name, d.quote_number, d.invoice_number])
      );
    });
    document.querySelectorAll("[data-crm-deal-tab]").forEach((b) => {
      b.addEventListener("click", () => { state.tab = b.getAttribute("data-crm-deal-tab"); state.savedViewId = null; render(); });
    });
    document.querySelectorAll("[data-crm-deal-sv]").forEach((b) => {
      b.addEventListener("click", (ev) => {
        if (ev.target.closest("[data-crm-del-dsv]")) return;
        const vid = Number(b.getAttribute("data-crm-deal-sv"));
        const v = savedViews.find((x) => x.id === vid);
        if (!v) return;
        try {
          const f = JSON.parse(v.filters_json || "{}");
          state.tab = f.tab || "all";
          state.stageId = f.stageId || "";
          state.owner = f.owner || "";
          state.forecast = f.forecast || "";
          state.viewMode = v.view_mode || state.viewMode;
          state.savedViewId = vid;
          render();
        } catch {}
      });
    });
    document.querySelectorAll("[data-crm-del-dsv]").forEach((b) => {
      b.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        await C().write("crm_delete_view", { client: cid, id: Number(b.getAttribute("data-crm-del-dsv")) });
        state.savedViewId = null;
        render();
      });
    });

    // Drag & Drop for Kanban Board
    let draggedDealId = null;
    let draggedDealName = "";
    document.querySelectorAll("[data-crm-drag-deal]").forEach((card) => {
      card.addEventListener("dragstart", (ev) => {
        draggedDealId = Number(card.getAttribute("data-crm-drag-deal"));
        draggedDealName = card.getAttribute("data-deal-name") || "";
        card.classList.add("dragging");
        ev.dataTransfer.effectAllowed = "move";
        ev.dataTransfer.setData("text/plain", String(draggedDealId));
      });
      card.addEventListener("dragend", () => {
        card.classList.remove("dragging");
        document.querySelectorAll(".crm-lane.drag-over").forEach((l) => l.classList.remove("drag-over"));
      });
    });
    document.querySelectorAll("[data-crm-lane-stage]").forEach((lane) => {
      lane.addEventListener("dragover", (ev) => { ev.preventDefault(); lane.classList.add("drag-over"); });
      lane.addEventListener("dragleave", () => lane.classList.remove("drag-over"));
      lane.addEventListener("drop", async (ev) => {
        ev.preventDefault();
        lane.classList.remove("drag-over");
        const dealId = draggedDealId || Number(ev.dataTransfer.getData("text/plain"));
        const targetStageId = Number(lane.getAttribute("data-crm-lane-stage"));
        const isLost = lane.getAttribute("data-is-lost") === "1";
        if (!dealId || !targetStageId) return;
        if (isLost) {
          return openLostReasonModal(dealId, targetStageId, draggedDealName);
        }
        try {
          await C().write("crm_move_deal_stage", { client: cid, id: dealId, stage_id: targetStageId });
          C().notice("Deal stage updated.", true);
          render();
        } catch (e) { C().notice(e.message || String(e), false); }
      });
    });

    // List view sort, inline edit & sliding bulk selection bar
    const dealMap = new Map(allDeals.map((d) => [d.id, d]));
    let activeDealPop = null;
    let activeDealCell = null;
    let activeDealMenu = null;
    let activeDealMenuBtn = null;
    function closeDealInline() {
      if (activeDealPop) { activeDealPop.remove(); activeDealPop = null; }
      if (activeDealCell) { activeDealCell.classList.remove("is-editing"); activeDealCell = null; }
    }
    function closeDealMenu() {
      if (activeDealMenu) { activeDealMenu.remove(); activeDealMenu = null; }
      if (activeDealMenuBtn) { activeDealMenuBtn.setAttribute("aria-expanded", "false"); activeDealMenuBtn = null; }
    }
    function buildDealPayload(d, overrides) {
      return {
        client: cid,
        id: d.id,
        name: d.name,
        pipeline_id: d.pipeline_id,
        stage_id: d.stage_id,
        contact_id: d.contact_id || null,
        amount: Number(d.amount || 0),
        currency: d.currency || cur,
        expected_close_date: d.expected_close_date ? String(d.expected_close_date).slice(0, 10) : "",
        forecast_category: d.forecast_category || "pipeline",
        owner_name: d.owner_name || "",
        notes: d.notes || "",
        ...overrides,
      };
    }
    function openDealInlineEditor(btn) {
      closeDealInline();
      closeDealMenu();
      const id = Number(btn.getAttribute("data-deal-edit-id"));
      const field = btn.getAttribute("data-deal-edit-field");
      const label = btn.getAttribute("data-deal-edit-label") || field;
      const d = dealMap.get(id);
      if (!d) return;
      const tdEl = btn.closest("td.crm-inline-cell");
      if (!tdEl) return;
      activeDealCell = tdEl;
      tdEl.classList.add("is-editing");

      let inputHtml;
      if (field === "stage_id") {
        inputHtml = '<select class="crm-inline-pop-input" id="crmDealInlineInput">' +
          stages.map((st) => '<option value="' + st.id + '"' + (Number(d.stage_id) === Number(st.id) ? " selected" : "") + ">" + C().esc(st.name) + "</option>").join("") + "</select>";
      } else if (field === "forecast_category") {
        inputHtml = '<select class="crm-inline-pop-input" id="crmDealInlineInput">' +
          [["pipeline", "Pipeline"], ["best_case", "Best Case"], ["commit", "Commit"], ["closed", "Closed"]].map(([k, l]) =>
            '<option value="' + k + '"' + ((d.forecast_category || "pipeline") === k ? " selected" : "") + ">" + C().esc(l) + "</option>"
          ).join("") + "</select>";
      } else if (field === "expected_close_date") {
        inputHtml = '<input class="crm-inline-pop-input" id="crmDealInlineInput" type="date" value="' + C().esc(d.expected_close_date ? String(d.expected_close_date).slice(0, 10) : "") + '">';
      } else if (field === "amount") {
        inputHtml = '<input class="crm-inline-pop-input" id="crmDealInlineInput" type="number" step="0.01" value="' + C().esc(String(Number(d.amount || 0))) + '">';
      } else {
        inputHtml = '<input class="crm-inline-pop-input" id="crmDealInlineInput" type="text" value="' + C().esc(d[field] || "") + '">';
      }

      const pop = document.createElement("div");
      pop.className = "crm-inline-popover";
      pop.innerHTML =
        '<div class="crm-inline-pop-body">' +
        '<label class="crm-inline-pop-label" for="crmDealInlineInput">Edit ' + C().esc(label.toLowerCase()) + "</label>" +
        inputHtml +
        "</div>" +
        '<div class="crm-inline-pop-foot">' +
        '<button type="button" class="crm-inline-pop-cancel" id="crmDealInlineCancel">Cancel</button>' +
        '<button type="button" class="crm-inline-pop-save" id="crmDealInlineSave">Save</button>' +
        "</div>";
      document.body.appendChild(pop);
      activeDealPop = pop;

      const rect = tdEl.getBoundingClientRect();
      const popW = pop.offsetWidth || 300;
      pop.style.left = Math.min(Math.max(8, rect.left), window.innerWidth - popW - 8) + "px";
      pop.style.top = ((window.innerHeight - rect.bottom) < 150 ? Math.max(8, rect.top - pop.offsetHeight - 4) : rect.bottom + 2) + "px";

      const inp = pop.querySelector("#crmDealInlineInput");
      if (inp) { inp.focus(); if (inp.select) inp.select(); }
      const saveBtn = pop.querySelector("#crmDealInlineSave");
      async function commitDealSave() {
        const raw = String(inp?.value || "").trim();
        if (field === "name" && !raw) { C().notice("Deal name is required.", false); inp?.focus(); return; }
        saveBtn.disabled = true;
        try {
          if (field === "stage_id") {
            await C().write("crm_move_deal_stage", { client: cid, id: d.id, stage_id: Number(raw) });
          } else {
            const val = field === "amount" ? (Number(raw) || 0) : raw;
            await C().write("crm_save_deal", buildDealPayload(d, { [field]: val }));
          }
          closeDealInline();
          C().notice(label + " updated.", true);
          render();
        } catch (e) {
          saveBtn.disabled = false;
          C().notice(e.message || String(e), false);
        }
      }
      pop.querySelector("#crmDealInlineCancel")?.addEventListener("click", closeDealInline);
      saveBtn?.addEventListener("click", commitDealSave);
      inp?.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") { ev.preventDefault(); commitDealSave(); }
        else if (ev.key === "Escape") { ev.preventDefault(); closeDealInline(); }
      });
      setTimeout(() => {
        function onDoc(ev) {
          if (!activeDealPop) { document.removeEventListener("mousedown", onDoc); return; }
          if (ev.target.closest(".crm-inline-popover") || ev.target.closest("[data-deal-edit-id]")) return;
          closeDealInline();
          document.removeEventListener("mousedown", onDoc);
        }
        document.addEventListener("mousedown", onDoc);
      }, 0);
    }
    document.querySelectorAll("[data-deal-edit-id]").forEach((btn) => {
      btn.addEventListener("click", (ev) => { ev.stopPropagation(); openDealInlineEditor(btn); });
    });

    document.querySelectorAll("[data-crm-deal-sort]").forEach((b) => {
      b.addEventListener("click", () => {
        const k = b.getAttribute("data-crm-deal-sort");
        if (state.sortKey === k) state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
        else { state.sortKey = k; state.sortDir = "asc"; }
        render();
      });
    });

    const dealSelBar = document.getElementById("crmDealsSelBar");
    const dealSelCountEl = document.getElementById("crmDealsSelCount");
    const dealCheckAllEl = document.getElementById("crmDealsCheckAll");
    const visibleDealIds = new Set(rows.map((r) => r.id));
    [...state.selected].forEach((id) => { if (!visibleDealIds.has(id)) state.selected.delete(id); });
    function syncDealSelectionUi() {
      const n = state.selected.size;
      if (dealSelBar) {
        dealSelBar.classList.toggle("is-open", n > 0);
        dealSelBar.setAttribute("aria-hidden", String(n === 0));
      }
      if (dealSelCountEl && n > 0) dealSelCountEl.textContent = n + (n === 1 ? " deal selected" : " deals selected");
      if (dealCheckAllEl) {
        dealCheckAllEl.checked = rows.length > 0 && n === rows.length;
        dealCheckAllEl.indeterminate = n > 0 && n < rows.length;
      }
    }
    syncDealSelectionUi();

    dealCheckAllEl?.addEventListener("change", (ev) => {
      const checked = ev.target.checked;
      state.selected.clear();
      if (checked) rows.forEach((r) => state.selected.add(r.id));
      document.querySelectorAll("[data-crm-deal-chk]").forEach((c) => { c.checked = checked; });
      syncDealSelectionUi();
    });
    document.querySelectorAll("[data-crm-deal-chk]").forEach((box) => {
      box.addEventListener("change", () => {
        const id = Number(box.getAttribute("data-crm-deal-chk"));
        if (box.checked) state.selected.add(id); else state.selected.delete(id);
        syncDealSelectionUi();
      });
    });
    document.getElementById("crmDealsSelClose")?.addEventListener("click", () => {
      state.selected.clear();
      document.querySelectorAll("[data-crm-deal-chk]").forEach((c) => { c.checked = false; });
      syncDealSelectionUi();
    });

    function openDealBulkPopover(anchorBtn, label, mode) {
      closeDealInline();
      closeDealMenu();
      const ids = [...state.selected];
      if (!ids.length) return;
      const pop = document.createElement("div");
      pop.className = "crm-inline-popover";
      let inputHtml;
      if (mode === "stage") {
        inputHtml = '<select class="crm-inline-pop-input" id="crmDealBulkInput">' +
          stages.map((st) => '<option value="' + st.id + '">' + C().esc(st.name) + "</option>").join("") + "</select>";
      } else if (mode === "forecast") {
        inputHtml = '<select class="crm-inline-pop-input" id="crmDealBulkInput">' +
          [["pipeline", "Pipeline"], ["best_case", "Best Case"], ["commit", "Commit"], ["closed", "Closed"]].map(([k, l]) => '<option value="' + k + '">' + C().esc(l) + "</option>").join("") + "</select>";
      } else {
        inputHtml = '<input class="crm-inline-pop-input" id="crmDealBulkInput" type="text" placeholder="Enter ' + C().esc(label.toLowerCase()) + '...">';
      }
      pop.innerHTML =
        '<div class="crm-inline-pop-body">' +
        '<label class="crm-inline-pop-label" for="crmDealBulkInput">' + C().esc(label) + " (" + ids.length + " selected)</label>" +
        inputHtml +
        "</div>" +
        '<div class="crm-inline-pop-foot">' +
        '<button type="button" class="crm-inline-pop-cancel" id="crmDealBulkCancel">Cancel</button>' +
        '<button type="button" class="crm-inline-pop-save" id="crmDealBulkSave">Save</button>' +
        "</div>";
      document.body.appendChild(pop);
      activeDealPop = pop;
      const rect = anchorBtn.getBoundingClientRect();
      pop.style.left = Math.min(Math.max(8, rect.left), window.innerWidth - 310) + "px";
      pop.style.top = (rect.bottom + 6) + "px";
      const inp = pop.querySelector("#crmDealBulkInput");
      inp?.focus();

      const saveBtn = pop.querySelector("#crmDealBulkSave");
      async function commitDealBulk() {
        const val = String(inp?.value || "").trim();
        saveBtn.disabled = true;
        try {
          for (const id of ids) {
            if (mode === "stage") {
              await C().write("crm_move_deal_stage", { client: cid, id, stage_id: Number(val) });
            } else {
              const d = dealMap.get(id);
              const f = mode === "forecast" ? "forecast_category" : "owner_name";
              if (d) await C().write("crm_save_deal", buildDealPayload(d, { [f]: val }));
            }
          }
          closeDealInline();
          C().notice("Updated " + ids.length + (ids.length === 1 ? " deal." : " deals."), true);
          render();
        } catch (e) {
          saveBtn.disabled = false;
          C().notice(e.message || String(e), false);
        }
      }
      pop.querySelector("#crmDealBulkCancel")?.addEventListener("click", closeDealInline);
      saveBtn?.addEventListener("click", commitDealBulk);
      inp?.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") { ev.preventDefault(); commitDealBulk(); }
        else if (ev.key === "Escape") { ev.preventDefault(); closeDealInline(); }
      });
      setTimeout(() => {
        function onDoc(ev) {
          if (!activeDealPop) { document.removeEventListener("mousedown", onDoc); return; }
          if (ev.target.closest(".crm-inline-popover")) return;
          closeDealInline();
          document.removeEventListener("mousedown", onDoc);
        }
        document.addEventListener("mousedown", onDoc);
      }, 0);
    }

    document.getElementById("crmDealsSelAssign")?.addEventListener("click", (ev) => {
      openDealBulkPopover(ev.currentTarget, "Assign owner", "owner");
    });
    document.getElementById("crmDealsSelEdit")?.addEventListener("click", (ev) => {
      const ids = [...state.selected];
      if (!ids.length) return;
      if (ids.length === 1) {
        const d = dealMap.get(ids[0]);
        if (d) C().openDealModal(d);
      } else {
        openDealBulkPopover(ev.currentTarget, "Move to stage", "stage");
      }
    });
    document.getElementById("crmDealsSelDelete")?.addEventListener("click", () => {
      const ids = [...state.selected];
      if (!ids.length) return;
      C().confirmModal("Delete selected deals", "Delete " + ids.length + (ids.length === 1 ? " selected deal?" : " selected deals?"), async () => {
        for (const id of ids) await C().write("crm_delete_deal", { client: cid, id });
        state.selected.clear();
        C().notice("Selected deals deleted.", true);
        render();
      });
    });
    document.getElementById("crmDealsSelTasks")?.addEventListener("click", () => {
      const ids = [...state.selected];
      if (!ids.length) return;
      C().openActivityModal({ type: "task", deal_id: ids[0] });
    });
    document.getElementById("crmDealsSelMore")?.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const btn = ev.currentTarget;
      closeDealInline();
      closeDealMenu();
      const menu = document.createElement("div");
      menu.className = "crm-row-action-menu";
      menu.innerHTML =
        '<button type="button" data-dbulk="stage"><span>Move to stage</span></button>' +
        '<button type="button" data-dbulk="forecast"><span>Set forecast</span></button>' +
        '<button type="button" data-dbulk="export"><span>Export selected CSV</span></button>';
      document.body.appendChild(menu);
      activeDealMenu = menu;
      activeDealMenuBtn = btn;
      btn.setAttribute("aria-expanded", "true");
      const rect = btn.getBoundingClientRect();
      menu.style.left = Math.min(Math.max(8, rect.left), window.innerWidth - 190) + "px";
      menu.style.top = (rect.bottom + 4) + "px";
      menu.querySelector('[data-dbulk="stage"]')?.addEventListener("click", () => { closeDealMenu(); openDealBulkPopover(btn, "Move to stage", "stage"); });
      menu.querySelector('[data-dbulk="forecast"]')?.addEventListener("click", () => { closeDealMenu(); openDealBulkPopover(btn, "Set forecast", "forecast"); });
      menu.querySelector('[data-dbulk="export"]')?.addEventListener("click", () => {
        closeDealMenu();
        const selRows = rows.filter((r) => state.selected.has(r.id));
        C().exportCsv("crm-deals-selected.csv",
          ["Deal", "Company", "Stage", "Amount", "Weighted", "Currency", "Close Date", "Forecast", "Owner", "Quote", "Invoice"],
          selRows.map((d) => [d.name, d.contact_name, d.stage_name, d.amount, d.weighted_amount, d.currency, d.expected_close_date, d.forecast_category, d.owner_name, d.quote_number, d.invoice_number])
        );
      });
      setTimeout(() => {
        function onOut(e) {
          if (!activeDealMenu) { document.removeEventListener("mousedown", onOut); return; }
          if (e.target.closest(".crm-row-action-menu") || e.target.closest("#crmDealsSelMore")) return;
          closeDealMenu();
          document.removeEventListener("mousedown", onOut);
        }
        document.addEventListener("mousedown", onOut);
      }, 0);
    });
  }

  // ==================== 2. DEAL 3-COLUMN RECORD ====================
  async function renderDealDetail(cid) {
    const dealCfDefs = typeof window.jbCrmLoadCustomFields === "function" ? await window.jbCrmLoadCustomFields(cid, "deal") : [];
    const id = state.detail.id || Number(sessionStorage.getItem("jb_crm_deal_id") || 0);
    if (!id) { selectTab("crm_deals", "crm_deals"); return; }
    state.detail.id = id;

    const [deal, timeline] = await Promise.all([
      C().api("crm_get_deal", { client: cid, id }),
      C().api("crm_get_timeline", { client: cid, deal_id: id }),
    ]);

    const stages = deal.stages || [];
    const curStageIdx = stages.findIndex((s) => s.id === deal.stage_id);
    const curStage = stages[curStageIdx] || {};
    const wonStage = stages.find((s) => s.is_won);
    const lostStage = stages.find((s) => s.is_lost);
    const nextOpenStage = (!curStage.is_won && !curStage.is_lost && curStageIdx >= 0 && curStageIdx + 1 < stages.length)
      ? stages[curStageIdx + 1]
      : null;
    const openTasks = (deal.activities || []).filter((a) => a.type === "task" && !a.is_done);
    const cur = deal.currency || C().currency(cid);

    const html =
      '<div class="crm-rec-grid">' +
      // LEFT COLUMN
      '<div class="crm-rec-col">' +
      '<div class="crm-rec-card">' +
      '<div class="crm-rec-back-row">' +
      '<button type="button" class="crm-back-link" id="crmDealBack">&lsaquo; Deals</button>' +
      '<div class="ios-popover"><button type="button" class="btn" style="padding:4px 10px;font-size:12px;" id="crmDealActBtn">Actions ▾</button>' +
      '<div class="ios-popover-menu" id="crmDealActMenu" hidden>' +
      '<button type="button" id="crmDealEditBtn">Edit deal</button>' +
      (wonStage ? '<button type="button" id="crmDealMarkWon">Mark Closed Won</button>' : "") +
      (lostStage ? '<button type="button" id="crmDealMarkLost">Mark Closed Lost</button>' : "") +
      '<button type="button" id="crmDealDelBtn" style="color:#dc2626;">Delete deal</button>' +
      "</div></div></div>" +

      '<div class="crm-rec-identity"><div>' +
      "<h1>" + C().esc(deal.name) + "</h1>" +
      '<div style="font-size:19px;font-weight:800;color:#1f6f5c;margin:4px 0;">' + C().money(deal.amount, cur) + "</div>" +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' +
      '<span class="crm-stage-pill" style="background:' + C().esc(deal.stage_color) + ';font-size:11.5px;">' + C().esc(deal.stage_name) + " (" + deal.probability + "%)</span>" +
      C().forecastBadge(deal.forecast_category) +
      "</div></div></div>" +

      C().renderQuickActions({ deal_id: deal.id, contact_id: deal.contact_id }) +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px;">' +
        '<button type="button" class="btn primary" id="crmDealCreateQuote" style="justify-content:center;padding:8px 10px;font-size:13px;">Create Quote</button>' +
        '<button type="button" class="btn" id="crmDealCreateInvoice" style="justify-content:center;padding:8px 10px;font-size:13px;">Create Invoice</button>' +
      '</div>' +
      (deal.quote_number ? '<div style="margin-top:8px;font-size:12px;color:#4b5563;text-align:center;">Linked Quote: <strong>' + C().esc(deal.quote_number) + "</strong></div>" : "") +
      (deal.invoice_number ? '<div style="margin-top:4px;font-size:12px;color:#4b5563;text-align:center;">Linked Invoice: <strong>' + C().esc(deal.invoice_number) + "</strong></div>" : "") +
      "</div>" +

      // Key Information Inline Editable Card
      '<div class="crm-rec-card">' +
      '<div class="crm-acc-head" id="crmDealKeyToggle"><h3>Key Information</h3><span>' + (state.detail.keyOpen ? "▾" : "▸") + "</span></div>" +
      (state.detail.keyOpen
        ? '<form class="crm-kv-form" id="crmDealKeyForm">' +
          '<div class="crm-kv-field"><label>Amount (' + C().esc(cur) + ')</label><input name="amount" type="number" step="0.01" value="' + C().esc(deal.amount) + '"></div>' +
          '<div class="crm-kv-field"><label>Expected close date</label><input name="expected_close_date" type="date" value="' + C().esc(deal.expected_close_date || "") + '"></div>' +
          '<div class="crm-kv-field"><label>Forecast category</label><select name="forecast_category">' +
          [["pipeline", "Pipeline"], ["best_case", "Best Case"], ["commit", "Commit"], ["closed", "Closed"]].map(([k, l]) =>
            '<option value="' + k + '"' + (deal.forecast_category === k ? " selected" : "") + ">" + C().esc(l) + "</option>"
          ).join("") + "</select></div>" +
          '<div class="crm-kv-field"><label>Owner</label><input name="owner_name" value="' + C().esc(deal.owner_name) + '"></div>' +
          '<div class="crm-kv-field"><label>Next step</label><input name="next_step" value="' + C().esc(deal.next_step) + '"></div>' +
          '<div class="crm-kv-field"><label>Source</label><input name="source" value="' + C().esc(deal.source) + '"></div>' +
          (deal.stage_is_lost ? '<div class="crm-kv-field"><label>Lost reason</label><input name="lost_reason" value="' + C().esc(deal.lost_reason) + '"></div>' : "") +
          (typeof window.jbCrmRenderCustomFieldInputs === "function" ? window.jbCrmRenderCustomFieldInputs(dealCfDefs, deal.custom_fields || {}) : "") + '<div class="crm-kv-field"><label>Description</label><textarea name="description" rows="3">' + C().esc(deal.description) + "</textarea></div>" +
          '<button type="submit" class="btn primary" style="margin-top:4px;">Save details</button>' +
          "</form>"
        : "") +
      "</div></div>" +

      // CENTER COLUMN
      '<div class="crm-rec-col">' +
      // Salesforce Sales Path
      '<div class="crm-path-card">' +
      '<div class="crm-path-steps">' +
      stages.map((st, idx) => {
        let cls = "";
        if (st.id === deal.stage_id) cls = st.is_lost ? "is-lost" : "is-current";
        else if (!curStage.is_lost && curStageIdx > idx && !st.is_lost) cls = "is-done";
        return '<button type="button" class="crm-path-step ' + cls + '" data-crm-deal-path="' + st.id + '" data-is-lost="' + (st.is_lost ? "1" : "0") + '">' + C().esc(st.name) + "</button>";
      }).join("") +
      "</div>" +
      '<div class="crm-path-guidance">' +
      '<div><strong>Guidance for Success:</strong> ' + C().esc(deal.stage_guidance || "Advance the opportunity through each milestone.") + "</div>" +
      (nextOpenStage && !nextOpenStage.is_lost
        ? '<button type="button" class="btn primary" style="padding:5px 12px;font-size:12px;" id="crmDealMarkComplete">Mark Stage as Complete</button>'
        : "") +
      "</div></div>" +

      // Deal Line Items Card
      (() => {
        const items = deal.line_items || [];
        const lineSum = items.reduce((s, li) => s + Number(li.line_total || 0), 0);
        return '<div class="crm-rec-card" style="margin-bottom:14px;">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">' +
            '<h3 style="margin:0;font-size:14.5px;font-weight:700;">Line Items (' + items.length + ')</h3>' +
            '<button type="button" class="btn small primary" id="crmDealAddLineBtn">+ Add Line Item</button>' +
          '</div>' +
          (items.length
            ? '<div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:13px;"><thead><tr>' +
                '<th style="text-align:left;padding:6px 8px;border-bottom:1px solid #e5e7eb;color:#6b7280;font-size:12px;">Product / Description</th>' +
                '<th style="text-align:right;padding:6px 8px;border-bottom:1px solid #e5e7eb;color:#6b7280;font-size:12px;width:64px;">Qty</th>' +
                '<th style="text-align:right;padding:6px 8px;border-bottom:1px solid #e5e7eb;color:#6b7280;font-size:12px;width:105px;">Unit Price</th>' +
                '<th style="text-align:right;padding:6px 8px;border-bottom:1px solid #e5e7eb;color:#6b7280;font-size:12px;width:68px;">Disc %</th>' +
                '<th style="text-align:right;padding:6px 8px;border-bottom:1px solid #e5e7eb;color:#6b7280;font-size:12px;width:110px;">Total</th>' +
                '<th style="width:62px;border-bottom:1px solid #e5e7eb;"></th>' +
              '</tr></thead><tbody>' +
              items.map((li) =>
                '<tr>' +
                  '<td style="padding:8px;border-bottom:1px solid #f1f5f9;"><strong>' + C().esc(li.description) + '</strong>' + (li.product_code ? '<div style="font-size:11px;color:#6b7280;">SKU: ' + C().esc(li.product_code) + '</div>' : '') + '</td>' +
                  '<td style="padding:8px;border-bottom:1px solid #f1f5f9;text-align:right;font-variant-numeric:tabular-nums;">' + C().esc(li.quantity) + '</td>' +
                  '<td style="padding:8px;border-bottom:1px solid #f1f5f9;text-align:right;font-variant-numeric:tabular-nums;">' + C().money(li.unit_price, cur) + '</td>' +
                  '<td style="padding:8px;border-bottom:1px solid #f1f5f9;text-align:right;font-variant-numeric:tabular-nums;">' + (Number(li.discount_pct || 0) ? C().esc(li.discount_pct) + '%' : '--') + '</td>' +
                  '<td style="padding:8px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:600;font-variant-numeric:tabular-nums;">' + C().money(li.line_total, cur) + '</td>' +
                  '<td style="padding:8px;border-bottom:1px solid #f1f5f9;text-align:right;white-space:nowrap;">' +
                    '<button type="button" class="btn small" data-crm-edit-li="' + li.id + '" style="padding:2px 7px;font-size:11.5px;">Edit</button> ' +
                    '<button type="button" data-crm-del-li="' + li.id + '" title="Remove" style="border:0;background:transparent;color:#dc2626;cursor:pointer;font-size:13px;padding:2px 4px;">✕</button>' +
                  '</td>' +
                '</tr>'
              ).join('') +
              '</tbody><tfoot><tr><td colspan="4" style="padding:9px 8px;text-align:right;font-weight:700;">Total (synced to Deal Amount)</td><td style="padding:9px 8px;text-align:right;font-weight:800;color:#1f6f5c;font-variant-numeric:tabular-nums;">' + C().money(lineSum, cur) + '</td><td></td></tr></tfoot></table></div>'
            : '<div style="font-size:12.5px;color:#6b7280;padding:8px 0;">No line items yet. Add products or services to auto-calculate the deal total and populate 1-click Quotes &amp; Invoices.</div>') +
          '</div>';
      })() +

      // Overview / Activities Tabs
      '<div class="crm-rec-card">' +
      '<div class="crm-rec-tabs">' +
      '<button type="button" class="crm-rec-tab' + (state.detail.subTab === "overview" ? " on" : "") + '" data-crm-dd-tab="overview">Overview</button>' +
      '<button type="button" class="crm-rec-tab' + (state.detail.subTab === "activities" ? " on" : "") + '" data-crm-dd-tab="activities">Activities (' + timeline.length + ")</button>" +
      "</div>" +
      (state.detail.subTab === "overview"
        ? '<div class="crm-dash-grid" style="margin-bottom:14px;">' +
          '<div class="crm-kpi-card"><span class="crm-kpi-label">Weighted Value</span><strong class="crm-kpi-value">' + C().money(deal.weighted_amount, cur) + '</strong><span class="crm-kpi-sub">' + deal.probability + "% win probability</span></div>" +
          '<div class="crm-kpi-card"><span class="crm-kpi-label">Expected Close</span><strong class="crm-kpi-value">' + C().esc(C().fmtDate(deal.expected_close_date)) + '</strong><span class="crm-kpi-sub">Next: ' + C().esc(deal.next_step || "Set next step") + "</span></div>" +
          "</div>" +
          C().renderActivityComposer({ deal_id: deal.id, contact_id: deal.contact_id }, state.detail.composerType) +
          C().renderTimeline(timeline.slice(0, 8), "all")
        : C().renderActivityComposer({ deal_id: deal.id, contact_id: deal.contact_id }, state.detail.composerType) +
          '<div style="display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap;">' +
          [["all", "All"], ["note", "Notes"], ["call", "Calls"], ["email", "Emails"], ["meeting", "Meetings"], ["task", "Tasks"], ["docs", "Quotes & Invoices"]].map(([k, l]) =>
            '<button type="button" class="crm-composer-type' + (state.detail.tlFilter === k ? " on" : "") + '" data-crm-dd-tl="' + k + '">' + C().esc(l) + "</button>"
          ).join("") +
          "</div>" +
          C().renderTimeline(timeline, state.detail.tlFilter)) +
      "</div></div>" +

      // RIGHT COLUMN: Association Cards
      '<div class="crm-rec-col">' +
      '<div class="crm-assoc-card"><div class="crm-assoc-head"><h3>Company</h3><button type="button" class="crm-assoc-add" id="crmDealLinkCo">Edit</button></div>' +
      (deal.contact
        ? '<div class="crm-assoc-item"><button type="button" class="crm-link" data-crm-open-contact="' + deal.contact.id + '">' + C().esc(deal.contact.name) + "</button>" +
          '<div style="font-size:12px;color:#6b7280;margin-top:3px;">' + C().esc(deal.contact.email || deal.contact.phone || deal.contact.industry || "Linked contact") + "</div>" +
          '<div style="margin-top:5px;">' + C().lifecycleBadge(deal.contact.lifecycle_stage) + "</div></div>"
        : '<div class="crm-assoc-empty">No company linked yet.</div>') +
      "</div>" +

      '<div class="crm-assoc-card"><div class="crm-assoc-head"><h3>Contacts (' + (deal.people || []).length + ')</h3><button type="button" class="crm-assoc-add" id="crmDealAddPersonBtn">+ Add</button></div>' +
      ((deal.people || []).length
        ? deal.people.map((p) => {
            const fullName = [p.first_name, p.last_name].filter(Boolean).join(" ") || "Contact";
            return '<div class="crm-assoc-item"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;"><div><strong>' + C().esc(fullName) + '</strong>' +
              (p.deal_role || p.role ? ' ' + C().pill(p.deal_role || p.role, "blue") : '') +
              (p.job_title ? '<div style="font-size:11.5px;color:#4b5563;">' + C().esc(p.job_title) + '</div>' : '') +
              '<div style="font-size:11.5px;color:#6b7280;margin-top:2px;">' + C().esc(p.email || p.phone || p.mobile || "--") + '</div></div>' +
              '<button type="button" data-crm-unlink-person="' + p.id + '" title="Unlink" style="border:0;background:transparent;color:#94a3b8;cursor:pointer;font-size:13px;padding:2px;">✕</button></div></div>';
          }).join("")
        : '<div class="crm-assoc-empty">No individual contacts linked to this deal yet.</div>') +
      "</div>" +

      '<div class="crm-assoc-card"><div class="crm-assoc-head"><h3>Quotes (' + (deal.quotes || []).length + ')</h3><button type="button" class="crm-assoc-add" id="crmDealAssocQuote">+ Create Quote</button></div>' +
      ((deal.quotes || []).length
        ? deal.quotes.map((q) =>
            '<div class="crm-assoc-item"><div style="display:flex;justify-content:space-between;align-items:center;"><strong>' + C().esc(q.number) + "</strong>" + C().pill(q.status, q.status === "accepted" ? "green" : "blue") + '</div><div style="font-size:11.5px;color:#6b7280;margin-top:2px;">' + C().esc(C().fmtDate(q.date)) + "</div></div>"
          ).join("")
        : '<div class="crm-assoc-empty">No quotes yet. Click <strong>+ Create Quote</strong> to generate a draft quote in Sales.</div>') +
      "</div>" +

      '<div class="crm-assoc-card"><div class="crm-assoc-head"><h3>Invoices (' + (deal.invoices || []).length + ')</h3><button type="button" class="crm-assoc-add" id="crmDealAssocInvoice">+ Create Invoice</button></div>' +
      ((deal.invoices || []).length
        ? deal.invoices.map((inv) =>
            '<div class="crm-assoc-item"><div style="display:flex;justify-content:space-between;align-items:center;"><strong>' + C().esc(inv.number) + "</strong>" + C().pill(inv.status, inv.status === "paid" ? "green" : "amber") + '</div><div style="font-size:11.5px;color:#6b7280;margin-top:2px;">' + C().esc(C().fmtDate(inv.date)) + "</div></div>"
          ).join("")
        : '<div class="crm-assoc-empty">No invoices for this company yet.</div>') +
      "</div>" +

      '<div class="crm-assoc-card"><div class="crm-assoc-head"><h3>Tasks (' + openTasks.length + ')</h3><button type="button" class="crm-assoc-add" data-crm-qa="task" data-deal-id="' + deal.id + '"' + (deal.contact_id ? ' data-contact-id="' + deal.contact_id + '"' : "") + '>+ Add</button></div>' +
      (openTasks.length
        ? openTasks.map((t) =>
            '<div class="crm-assoc-item"><label style="display:flex;align-items:flex-start;gap:7px;cursor:pointer;"><input type="checkbox" data-crm-act-toggle="' + t.id + '" style="margin-top:2px;"><div><strong>' + C().esc(t.subject) + '</strong><div style="font-size:11.5px;color:#6b7280;">Due ' + C().esc(C().fmtDate(t.due_at)) + "</div></div></label></div>"
          ).join("")
        : '<div class="crm-assoc-empty">No open tasks.</div>') +
      "</div></div></div>";

    document.getElementById("main").innerHTML = '<div class="ios-sales">' +
      window.jbPdShell.render({
        parent: "Deals",
        parentJump: "crm_deals",
        title: deal.name || "Deal",
        refreshId: "crmDealDetailRefresh",
        bodyHtml: html,
      }) + "</div>";
    window.jbPdShell.wire(() => render());

    // Wire events
    document.getElementById("crmDealBack")?.addEventListener("click", () => selectTab("crm_deals", "crm_deals"));
    const actBtn = document.getElementById("crmDealActBtn");
    const actMenu = document.getElementById("crmDealActMenu");
    actBtn?.addEventListener("click", (ev) => { ev.stopPropagation(); actMenu.hidden = !actMenu.hidden; });
    document.addEventListener("click", () => { if (actMenu) actMenu.hidden = true; }, { once: true });

    document.getElementById("crmDealEditBtn")?.addEventListener("click", () => C().openDealModal(deal));
    document.getElementById("crmDealLinkCo")?.addEventListener("click", () => C().openDealModal(deal));
    document.getElementById("crmDealMarkWon")?.addEventListener("click", async () => {
      if (!wonStage) return;
      await C().write("crm_move_deal_stage", { client: cid, id: deal.id, stage_id: wonStage.id });
      C().notice("Deal marked Closed Won!", true);
      render();
    });
    document.getElementById("crmDealMarkLost")?.addEventListener("click", () => {
      if (lostStage) openLostReasonModal(deal.id, lostStage.id, deal.name);
    });
    document.getElementById("crmDealDelBtn")?.addEventListener("click", () => {
      C().confirmModal("Delete deal", 'Delete deal "' + deal.name + '"?', async () => {
        await C().write("crm_delete_deal", { client: cid, id: deal.id });
        C().notice("Deal deleted.", true);
        selectTab("crm_deals", "crm_deals");
      });
    });

    const handleCreateQuote = async () => {
      try {
        const res = await C().write("crm_deal_create_quote", { client: cid, id: deal.id });
        C().notice("Draft Quote " + res.quote_number + " created and linked!", true);
        render();
      } catch (e) { C().notice(e.message || String(e), false); }
    };
    const handleCreateInvoice = async () => {
      try {
        const res = await C().write("crm_deal_create_invoice", { client: cid, id: deal.id });
        C().notice("Draft Invoice " + res.invoice_number + " created and linked!", true);
        render();
      } catch (e) { C().notice(e.message || String(e), false); }
    };
    document.getElementById("crmDealCreateQuote")?.addEventListener("click", handleCreateQuote);
    document.getElementById("crmDealAssocQuote")?.addEventListener("click", handleCreateQuote);
    document.getElementById("crmDealCreateInvoice")?.addEventListener("click", handleCreateInvoice);
    document.getElementById("crmDealAssocInvoice")?.addEventListener("click", handleCreateInvoice);

    const openLineItemDrawer = async (item = null) => {
      let products = [];
      try { products = await C().api("list_products", { client: cid }); } catch {}
      const isEdit = Boolean(item && item.id);
      const liHtml =
        '<form id="crmLineItemForm" class="crm-drawer-form"><div class="crm-drawer-body">' +
        '<div class="crm-drawer-card"><div class="crm-drawer-sec-h">Product / Service</div><div class="crm-form-grid">' +
        '<div class="crm-form-field full"><label>Pick from Products &amp; Services (optional)</label><select id="crmLiProdSel"><option value="">— Custom line item —</option>' +
        (products || []).map((p) => '<option value="' + C().esc(p.code) + '" data-name="' + C().esc(p.name) + '" data-price="' + Number(p.sales_price || 0) + '"' + (item?.product_code === p.code ? ' selected' : '') + '>' + C().esc(p.code + " · " + p.name) + ' (' + C().money(p.sales_price || 0, cur) + ')</option>').join('') +
        '</select></div>' +
        '<div class="crm-form-field full"><label>Description *</label><input name="description" required value="' + C().esc(item?.description || "") + '" placeholder="e.g. Monthly Retainer / Product SKU"></div>' +
        '<div class="crm-form-field"><label>Product Code / SKU</label><input name="product_code" value="' + C().esc(item?.product_code || "") + '" placeholder="Optional"></div>' +
        '<div class="crm-form-field"><label>Income Account</label><input name="account_code" value="' + C().esc(item?.account_code || "") + '" placeholder="e.g. 4000 (auto)"></div>' +
        '</div></div>' +
        '<div class="crm-drawer-card"><div class="crm-drawer-sec-h">Pricing</div><div class="crm-form-grid">' +
        '<div class="crm-form-field"><label>Quantity *</label><input name="quantity" type="number" step="0.01" min="0.01" required value="' + C().esc(item?.quantity ?? 1) + '"></div>' +
        '<div class="crm-form-field"><label>Unit Price (' + C().esc(cur) + ') *</label><input name="unit_price" type="number" step="0.01" min="0" required value="' + C().esc(item?.unit_price ?? "") + '" placeholder="0.00"></div>' +
        '<div class="crm-form-field"><label>Discount %</label><input name="discount_pct" type="number" step="0.01" min="0" max="100" value="' + C().esc(item?.discount_pct ?? 0) + '"></div>' +
        '<div class="crm-form-field"><label>Line Total</label><input id="crmLiTotalPreview" disabled value="' + C().money(item?.line_total || 0, cur) + '" style="font-weight:700;color:#1f6f5c;"></div>' +
        '</div></div></div>' +
        '<div class="crm-drawer-foot"><button type="button" class="btn" id="crmLiCancel">Cancel</button><button type="submit" class="btn primary">' + (isEdit ? "Save Line Item" : "Add Line Item") + '</button></div></form>';
      C().openCrmDrawer(isEdit ? "Edit Line Item" : "Add Line Item", liHtml);
      const form = document.getElementById("crmLineItemForm");
      const updatePreview = () => {
        if (!form) return;
        const q = Number(form.querySelector('[name="quantity"]')?.value || 0);
        const up = Number(form.querySelector('[name="unit_price"]')?.value || 0);
        const dp = Number(form.querySelector('[name="discount_pct"]')?.value || 0);
        const tot = Math.max(0, q * up * (1 - dp / 100));
        const prev = document.getElementById("crmLiTotalPreview");
        if (prev) prev.value = C().money(tot, cur);
      };
      document.getElementById("crmLiProdSel")?.addEventListener("change", (ev) => {
        const opt = ev.target.selectedOptions?.[0];
        if (!opt || !opt.value) return;
        form.querySelector('[name="product_code"]').value = opt.value;
        form.querySelector('[name="description"]').value = opt.dataset.name || opt.value;
        form.querySelector('[name="unit_price"]').value = opt.dataset.price || "0";
        updatePreview();
      });
      form?.addEventListener("input", updatePreview);
      document.getElementById("crmLiCancel")?.addEventListener("click", () => C().closeCrmDrawer());
      form?.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const fd = new FormData(form);
        try {
          await C().write("crm_save_deal_line_item", {
            client: cid,
            deal_id: deal.id,
            id: isEdit ? item.id : undefined,
            product_code: fd.get("product_code"),
            description: fd.get("description"),
            account_code: fd.get("account_code"),
            quantity: Number(fd.get("quantity") || 1),
            unit_price: Number(fd.get("unit_price") || 0),
            discount_pct: Number(fd.get("discount_pct") || 0),
          });
          C().closeCrmDrawer();
          C().notice(isEdit ? "Line item updated." : "Line item added.", true);
          render();
        } catch (e) { C().notice(e.message || String(e), false); }
      });
    };

    document.getElementById("crmDealAddLineBtn")?.addEventListener("click", () => openLineItemDrawer(null));
    document.querySelectorAll("[data-crm-edit-li]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const li = (deal.line_items || []).find((x) => String(x.id) === String(btn.dataset.crmEditLi));
        if (li) openLineItemDrawer(li);
      });
    });
    document.querySelectorAll("[data-crm-del-li]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await C().write("crm_delete_deal_line_item", { client: cid, deal_id: deal.id, id: Number(btn.dataset.crmDelLi) });
          C().notice("Line item removed.", true);
          render();
        } catch (e) { C().notice(e.message || String(e), false); }
      });
    });

    document.getElementById("crmDealAddPersonBtn")?.addEventListener("click", () => {
      if (!deal.contact_id) { C().notice("Link a Company to this deal first.", false); return; }
      const linkedIds = new Set((deal.people || []).map((p) => Number(p.id)));
      const available = (deal.company_people || []).filter((p) => !linkedIds.has(Number(p.id)));
      const pHtml =
        '<div class="crm-drawer-form"><div class="crm-drawer-body">' +
        (available.length
          ? '<form id="crmLinkExistingPersonForm" class="crm-drawer-card"><div class="crm-drawer-sec-h">Link Existing Company Person</div><div class="crm-form-grid">' +
              '<div class="crm-form-field full"><label>Person</label><select name="person_id" required>' +
              available.map((p) => '<option value="' + p.id + '">' + C().esc([p.first_name, p.last_name].filter(Boolean).join(" ")) + (p.job_title ? " — " + C().esc(p.job_title) : "") + '</option>').join('') +
              '</select></div>' +
              '<div class="crm-form-field full"><label>Role on this Deal</label><select name="deal_role">' +
              ["Decision Maker", "Champion", "Finance / Billing", "Technical", "Stakeholder"].map((r) => '<option value="' + r + '">' + r + '</option>').join('') +
              '</select></div>' +
              '<div class="crm-form-field full"><button type="submit" class="btn primary" style="width:100%;justify-content:center;">Link to Deal</button></div>' +
            '</div></form>'
          : '') +
        '<form id="crmCreateDealPersonForm" class="crm-drawer-card"><div class="crm-drawer-sec-h">Or Add New Person to ' + C().esc(deal.contact?.name || "Company") + '</div><div class="crm-form-grid">' +
          '<div class="crm-form-field"><label>First Name *</label><input name="first_name" required placeholder="e.g. Emily"></div>' +
          '<div class="crm-form-field"><label>Last Name</label><input name="last_name" placeholder="e.g. Chan"></div>' +
          '<div class="crm-form-field"><label>Job Title</label><input name="job_title" placeholder="e.g. CFO"></div>' +
          '<div class="crm-form-field"><label>Role</label><select name="role">' +
          ["Decision Maker", "Champion", "Finance / Billing", "Technical", "Stakeholder"].map((r) => '<option value="' + r + '">' + r + '</option>').join('') +
          '</select></div>' +
          '<div class="crm-form-field"><label>Email</label><input name="email" type="email" placeholder="emily@company.hk"></div>' +
          '<div class="crm-form-field"><label>Phone</label><input name="phone" placeholder="+852 9123 4567"></div>' +
          '<div class="crm-form-field full"><button type="submit" class="btn primary" style="width:100%;justify-content:center;">Create &amp; Link to Deal</button></div>' +
        '</div></form>' +
        '</div><div class="crm-drawer-foot"><button type="button" class="btn" id="crmDealPersonCancel">Close</button></div></div>';
      C().openCrmDrawer("Add Contact to Deal", pHtml);
      document.getElementById("crmDealPersonCancel")?.addEventListener("click", () => C().closeCrmDrawer());
      document.getElementById("crmLinkExistingPersonForm")?.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.target);
        try {
          await C().write("crm_link_deal_person", { client: cid, deal_id: deal.id, person_id: Number(fd.get("person_id")), deal_role: fd.get("deal_role") });
          C().closeCrmDrawer();
          C().notice("Contact linked to deal.", true);
          render();
        } catch (e) { C().notice(e.message || String(e), false); }
      });
      document.getElementById("crmCreateDealPersonForm")?.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.target);
        try {
          await C().write("crm_save_company_person", {
            client: cid, contact_id: deal.contact_id, deal_id: deal.id,
            first_name: fd.get("first_name"), last_name: fd.get("last_name"),
            job_title: fd.get("job_title"), role: fd.get("role"),
            email: fd.get("email"), phone: fd.get("phone"),
          });
          C().closeCrmDrawer();
          C().notice("Person added and linked to deal.", true);
          render();
        } catch (e) { C().notice(e.message || String(e), false); }
      });
    });

    document.querySelectorAll("[data-crm-unlink-person]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await C().write("crm_unlink_deal_person", { client: cid, deal_id: deal.id, person_id: Number(btn.dataset.crmUnlinkPerson) });
          C().notice("Contact unlinked from deal.", true);
          render();
        } catch (e) { C().notice(e.message || String(e), false); }
      });
    });

    document.getElementById("crmDealKeyToggle")?.addEventListener("click", () => { state.detail.keyOpen = !state.detail.keyOpen; render(); });
    document.getElementById("crmDealKeyForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      try {
        await C().write("crm_save_deal", {
          client: cid, id: deal.id, name: deal.name, pipeline_id: deal.pipeline_id, stage_id: deal.stage_id,
          contact_id: deal.contact_id, amount: Number(fd.get("amount") || 0),
          expected_close_date: fd.get("expected_close_date") || null,
          forecast_category: fd.get("forecast_category"), owner_name: fd.get("owner_name"),
          next_step: fd.get("next_step"), source: fd.get("source"),
          lost_reason: fd.get("lost_reason") ?? deal.lost_reason, description: fd.get("description"), custom_fields: typeof window.jbCrmReadCustomFieldInputs === "function" ? window.jbCrmReadCustomFieldInputs(ev.target, dealCfDefs) : {},
        });
        C().notice("Deal details saved.", true);
        render();
      } catch (e) { C().notice(e.message || String(e), false); }
    });

    document.querySelectorAll("[data-crm-deal-path]").forEach((b) => {
      b.addEventListener("click", async () => {
        const sid = Number(b.getAttribute("data-crm-deal-path"));
        if (sid === deal.stage_id) return;
        if (b.getAttribute("data-is-lost") === "1") return openLostReasonModal(deal.id, sid, deal.name);
        await C().write("crm_move_deal_stage", { client: cid, id: deal.id, stage_id: sid });
        C().notice("Stage updated.", true);
        render();
      });
    });
    document.getElementById("crmDealMarkComplete")?.addEventListener("click", async () => {
      if (!nextOpenStage) return;
      await C().write("crm_move_deal_stage", { client: cid, id: deal.id, stage_id: nextOpenStage.id });
      C().notice("Advanced to " + nextOpenStage.name + ".", true);
      render();
    });
    document.querySelectorAll("[data-crm-dd-tab]").forEach((b) => {
      b.addEventListener("click", () => { state.detail.subTab = b.getAttribute("data-crm-dd-tab"); render(); });
    });
    document.querySelectorAll("[data-crm-dd-tl]").forEach((b) => {
      b.addEventListener("click", () => { state.detail.tlFilter = b.getAttribute("data-crm-dd-tl"); render(); });
    });
  }

  window.JBCrmDeals = {
    setDetailId(id) { state.detail.id = Number(id); state.detail.subTab = "overview"; },
    setViewMode(m) { state.viewMode = m; },
  };

  async function jbHandleCrmDealsTab(cid) {
    if (tab === "crm_deals") { await renderDealsIndex(cid); return true; }
    if (tab === "crm_deal_detail") { await renderDealDetail(cid); return true; }
    return false;
  }

  function installDealsWrapper() {
    if (typeof booksHandleTab !== "function") return false;
    if (booksHandleTab.__jbCrmDealsWrapper) return true;
    const prev = booksHandleTab;
    const wrapped = async function booksHandleTabCrmDeals(cid) {
      if (DEAL_TABS.has(tab)) {
        const pageTitleEl = document.getElementById("pageTitle");
        if (pageTitleEl) { pageTitleEl.hidden = true; pageTitleEl.textContent = ""; }
        const filters = document.querySelector(".page-filters");
        if (filters) filters.style.display = "none";
        try {
          const handled = await jbHandleCrmDealsTab(cid);
          if (handled) return true;
        } catch (e) {
          console.error(e);
          C().notice(e.message || String(e), false);
          return true;
        }
      }
      return prev(cid);
    };
    wrapped.__jbCrmDealsWrapper = true;
    booksHandleTab = wrapped;
    return true;
  }
  const _waitDeals = setInterval(() => { if (installDealsWrapper()) clearInterval(_waitDeals); }, 30);
  setTimeout(() => clearInterval(_waitDeals), 15000);
})();
