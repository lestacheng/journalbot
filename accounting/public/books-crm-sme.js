// JournalBot CRM SME Upgrades: CSV Import/Export, Custom Pipelines/Stages, Custom Fields, Task Reminders, Team Permissions, Web & WhatsApp Lead Capture.
(function () {
  "use strict";

  const esc = (v) =>
    typeof window.esc === "function"
      ? window.esc(v)
      : String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const notify = (msg, ok = true) => {
    if (typeof window.showNotice === "function") window.showNotice(msg, ok);
    else console.log(ok ? "[CRM]" : "[CRM ERR]", msg);
  };

  async function crmGet(tool, params = {}) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    }
    const r = await fetch("/books/api/" + tool + "?" + qs.toString());
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Request failed");
    return d;
  }

  async function crmPost(tool, payload = {}) {
    const r = await fetch("/books/api/" + tool, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Save failed");
    return d;
  }

  // ---------- PERMISSIONS CACHE ----------
  let permCache = { cid: null, data: null, ts: 0 };
  async function getCrmPermission(cid, force = false) {
    if (!force && permCache.cid === String(cid) && Date.now() - permCache.ts < 30000 && permCache.data) {
      return permCache.data;
    }
    try {
      const res = await crmGet("crm_list_permissions", { client: cid });
      permCache = { cid: String(cid), data: res.current_user || { crm_role: "admin", visibility: "all", can_export: true, can_delete: true }, ts: Date.now() };
      return permCache.data;
    } catch {
      return { crm_role: "admin", visibility: "all", can_export: true, can_delete: true };
    }
  }
  window.jbCrmGetPermission = getCrmPermission;

  // ---------- CUSTOM FIELDS HELPERS ----------
  async function loadCustomFields(cid, entityType) {
    try {
      return await crmGet("crm_list_custom_fields", { client: cid, entity_type: entityType });
    } catch {
      return [];
    }
  }
  window.jbCrmLoadCustomFields = loadCustomFields;

  function renderCustomFieldInputs(fields, values = {}) {
    if (!fields || !fields.length) return "";
    const vals = values && typeof values === "object" ? values : {};
    return `
      <div class="crm-cf-section">
        <div class="crm-cf-title">Custom Fields</div>
        <div class="crm-form-grid">
          ${fields.map((f) => {
            const val = vals[f.field_key] ?? "";
            const req = f.required ? "required" : "";
            const star = f.required ? " *" : "";
            if (f.field_type === "select") {
              const opts = (f.options || []).map((o) => `<option value="${esc(o)}" ${String(val) === String(o) ? "selected" : ""}>${esc(o)}</option>`).join("");
              return `<label>${esc(f.label)}${star}<select data-crm-cf="${esc(f.field_key)}" ${req}><option value="">— Select —</option>${opts}</select></label>`;
            }
            if (f.field_type === "checkbox") {
              const checked = val === true || val === "true" || val === "1" || val === "yes" ? "checked" : "";
              return `<label class="crm-cf-check"><input type="checkbox" data-crm-cf="${esc(f.field_key)}" ${checked}> <span>${esc(f.label)}${star}</span></label>`;
            }
            const t = f.field_type === "number" ? "number" : f.field_type === "date" ? "date" : "text";
            return `<label>${esc(f.label)}${star}<input type="${t}" data-crm-cf="${esc(f.field_key)}" value="${esc(val)}" ${req}></label>`;
          }).join("")}
        </div>
      </div>
    `;
  }
  window.jbCrmRenderCustomFieldInputs = renderCustomFieldInputs;

  function readCustomFieldInputs(container, fields) {
    const out = {};
    if (!container || !fields || !fields.length) return out;
    for (const f of fields) {
      const el = container.querySelector(`[data-crm-cf="${f.field_key}"]`);
      if (!el) continue;
      if (f.field_type === "checkbox") out[f.field_key] = Boolean(el.checked);
      else out[f.field_key] = el.value;
    }
    return out;
  }
  window.jbCrmReadCustomFieldInputs = readCustomFieldInputs;

  function renderCustomFieldProps(fields, values = {}) {
    if (!fields || !fields.length) return "";
    const vals = values && typeof values === "object" ? values : {};
    return fields.map((f) => {
      const raw = vals[f.field_key];
      const disp = f.field_type === "checkbox"
        ? (raw === true || raw === "true" ? "Yes" : "No")
        : (raw !== undefined && raw !== null && String(raw) !== "" ? String(raw) : "—");
      return `<div class="crm-prop-row"><span>${esc(f.label)}</span><strong>${esc(disp)}</strong></div>`;
    }).join("");
  }
  window.jbCrmRenderCustomFieldProps = renderCustomFieldProps;

  // ---------- RFC-4180 CSV EXPORT & PARSER ----------
  function exportCsvRfc4180(filename, headers, rows) {
    const cell = (v) => {
      const s = v === null || v === undefined ? "" : String(v);
      return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const lines = [headers.map(cell).join(","), ...rows.map((r) => r.map(cell).join(","))];
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  window.jbCrmExportCsv = exportCsvRfc4180;

  function parseCsvText(text) {
    const src = String(text || "").replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (inQuotes) {
        if (ch === '"') {
          if (src[i + 1] === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(field);
          field = "";
        } else if (ch === "\r" || ch === "\n") {
          if (ch === "\r" && src[i + 1] === "\n") i++;
          row.push(field);
          if (row.some((c) => c.trim() !== "")) rows.push(row);
          row = [];
          field = "";
        } else {
          field += ch;
        }
      }
    }
    row.push(field);
    if (row.some((c) => c.trim() !== "")) rows.push(row);
    if (!rows.length) return { headers: [], records: [] };
    const headers = rows[0].map((h) => h.trim());
    const records = rows.slice(1);
    return { headers, records };
  }

  const IMPORT_SPECS = {
    lead: {
      title: "Import Leads from CSV",
      tool: "crm_import_leads",
      sampleName: "crm-leads-template.csv",
      fields: [
        { key: "name", label: "Full Name *", aliases: ["name", "full name", "lead name", "contact", "姓名"] },
        { key: "company_name", label: "Company", aliases: ["company", "company name", "company_name", "organization", "公司"] },
        { key: "job_title", label: "Job Title", aliases: ["job title", "job_title", "title", "role", "職位"] },
        { key: "email", label: "Email", aliases: ["email", "email address", "e-mail", "電郵"] },
        { key: "phone", label: "Phone", aliases: ["phone", "mobile", "tel", "whatsapp", "電話"] },
        { key: "source", label: "Source", aliases: ["source", "lead source", "channel", "來源"] },
        { key: "status", label: "Status", aliases: ["status", "lead status", "狀態"] },
        { key: "rating", label: "Rating", aliases: ["rating", "priority", "評級"] },
        { key: "owner_name", label: "Owner", aliases: ["owner", "owner_name", "assignee", "負責人"] },
        { key: "estimated_value", label: "Est. Value", aliases: ["estimated_value", "est value", "value", "amount", "預計金額"] },
        { key: "notes", label: "Notes", aliases: ["notes", "description", "comments", "備註"] },
      ],
      sampleRows: [
        ["Alice Chan", "Pacific Tech Ltd", "Operations Director", "alice@pacifictech.hk", "+852 9123 4567", "Website", "new", "hot", "", "85000", "Interested in annual retainer"],
        ["David Wong", "Harbour Logistics", "CFO", "david@harbourlog.hk", "+852 9876 5432", "Referral", "qualified", "warm", "", "120000", "Requested quote next week"],
      ],
    },
    company: {
      title: "Import Companies from CSV",
      tool: "crm_import_companies",
      sampleName: "crm-companies-template.csv",
      fields: [
        { key: "name", label: "Company Name *", aliases: ["name", "company", "company name", "company_name", "公司名稱"] },
        { key: "email", label: "Email", aliases: ["email", "email address", "電郵"] },
        { key: "phone", label: "Phone", aliases: ["phone", "tel", "電話"] },
        { key: "industry", label: "Industry", aliases: ["industry", "sector", "行業"] },
        { key: "website", label: "Website", aliases: ["website", "url", "domain", "網站"] },
        { key: "source", label: "Source", aliases: ["source", "來源"] },
        { key: "lifecycle_stage", label: "Lifecycle Stage", aliases: ["lifecycle", "lifecycle_stage", "stage", "階段"] },
        { key: "owner_user_id", label: "Owner", aliases: ["owner", "owner_user_id", "負責人"] },
      ],
      sampleRows: [
        ["Pacific Tech Ltd", "info@pacifictech.hk", "+852 2123 4567", "Technology", "https://pacifictech.hk", "Website", "customer", ""],
        ["Harbour Logistics", "hello@harbourlog.hk", "+852 2876 5432", "Logistics", "https://harbourlog.hk", "Referral", "opportunity", ""],
      ],
    },
    deal: {
      title: "Import Deals from CSV",
      tool: "crm_import_deals",
      sampleName: "crm-deals-template.csv",
      fields: [
        { key: "name", label: "Deal Name *", aliases: ["name", "deal", "deal name", "opportunity", "商機名稱"] },
        { key: "contact_name", label: "Company / Contact", aliases: ["company", "contact", "contact_name", "company_name", "客戶"] },
        { key: "amount", label: "Amount", aliases: ["amount", "value", "deal value", "金額"] },
        { key: "stage", label: "Stage", aliases: ["stage", "stage_name", "pipeline stage", "階段"] },
        { key: "expected_close_date", label: "Close Date", aliases: ["close date", "expected_close_date", "close_date", "預計成交日"] },
        { key: "owner_name", label: "Owner", aliases: ["owner", "owner_name", "負責人"] },
        { key: "source", label: "Source", aliases: ["source", "來源"] },
        { key: "next_step", label: "Next Step", aliases: ["next step", "next_step", "下一步"] },
        { key: "description", label: "Description", aliases: ["description", "notes", "備註"] },
      ],
      sampleRows: [
        ["Pacific Tech Annual Audit", "Pacific Tech Ltd", "95000", "Proposal Sent", "2027-01-31", "", "Website", "Send revised proposal", "FY26 engagement"],
        ["Harbour Advisory Retainer", "Harbour Logistics", "150000", "Qualified To Buy", "2027-02-15", "", "Referral", "Discovery call", "Monthly advisory"],
      ],
    },
  };

  async function openCsvImportModal(entityType, cid, onDone) {
    const spec = IMPORT_SPECS[entityType];
    if (!spec) return;
    const [customFields, pipelines] = await Promise.all([
      loadCustomFields(cid, entityType),
      entityType === "deal" ? crmGet("crm_list_pipelines", { client: cid }).catch(() => []) : Promise.resolve([]),
    ]);

    const allTargetFields = [
      ...spec.fields,
      ...customFields.map((cf) => ({
        key: "cf:" + cf.field_key,
        label: cf.label + " (Custom)",
        aliases: [cf.field_key.toLowerCase(), cf.label.toLowerCase()],
      })),
    ];

    const overlay = document.createElement("div");
    overlay.className = "crm-modal-backdrop";
    overlay.innerHTML = `
      <div class="crm-modal crm-import-modal" role="dialog" aria-modal="true">
        <div class="crm-modal-head">
          <h3>${esc(spec.title)}</h3>
          <button type="button" class="crm-icon-btn" data-close aria-label="Close">✕</button>
        </div>
        <div class="crm-modal-body">
          <div class="crm-import-top">
            <div class="crm-import-picker">
              <label class="btn small primary" style="cursor:pointer">
                Choose CSV File
                <input type="file" accept=".csv,text/csv" id="crmCsvFileInput" style="display:none">
              </label>
              <span id="crmCsvFileName" class="muted" style="font-size:13px">No file chosen</span>
            </div>
            <button type="button" class="btn small ghost" id="crmCsvSampleBtn">Download Sample CSV</button>
          </div>
          <div class="crm-import-opts">
            <label>Duplicate handling
              <select id="crmCsvDupMode">
                <option value="skip">Skip duplicate rows</option>
                <option value="update">Update existing records</option>
              </select>
            </label>
            ${entityType === "deal" && pipelines.length ? `
              <label>Target Pipeline
                <select id="crmCsvPipelineId">
                  ${pipelines.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("")}
                </select>
              </label>
            ` : ""}
          </div>
          <div id="crmCsvPreviewArea" class="crm-import-preview">
            <p class="muted" style="text-align:center;padding:24px 12px">Select a .csv file to preview rows and map columns.</p>
          </div>
          <div id="crmCsvResultArea"></div>
        </div>
        <div class="crm-modal-foot">
          <button type="button" class="btn ghost" data-close>Cancel</button>
          <button type="button" class="btn primary" id="crmCsvRunBtn" disabled>Import Records</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    overlay.querySelectorAll("[data-close]").forEach((b) => (b.onclick = close));
    overlay.onclick = (e) => { if (e.target === overlay) close(); };

    let parsed = { headers: [], records: [] };

    overlay.querySelector("#crmCsvSampleBtn").onclick = () => {
      const hdrs = [...spec.fields.map((f) => f.key), ...customFields.map((cf) => cf.field_key)];
      const rows = spec.sampleRows.map((r) => [...r, ...customFields.map(() => "")]);
      exportCsvRfc4180(spec.sampleName, hdrs, rows);
    };

    const guessMapping = (header) => {
      const h = String(header || "").trim().toLowerCase();
      for (const f of allTargetFields) {
        if (f.key.toLowerCase() === h || f.aliases.some((a) => a.toLowerCase() === h)) return f.key;
      }
      return "";
    };

    overlay.querySelector("#crmCsvFileInput").onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      overlay.querySelector("#crmCsvFileName").textContent = file.name;
      const reader = new FileReader();
      reader.onload = () => {
        parsed = parseCsvText(reader.result);
        const area = overlay.querySelector("#crmCsvPreviewArea");
        overlay.querySelector("#crmCsvResultArea").innerHTML = "";
        if (!parsed.headers.length || !parsed.records.length) {
          area.innerHTML = '<p class="muted" style="color:#dc2626">Could not find any data rows in this CSV.</p>';
          overlay.querySelector("#crmCsvRunBtn").disabled = true;
          return;
        }
        const sample = parsed.records.slice(0, 5);
        area.innerHTML = `
          <div style="font-size:12.5px;color:#475569;margin-bottom:8px"><strong>${parsed.records.length}</strong> row(s) detected. Map CSV columns below (showing first ${sample.length} rows):</div>
          <div class="crm-csv-map-grid">
            ${parsed.headers.map((h, idx) => {
              const guessed = guessMapping(h);
              return `
                <div class="crm-csv-map-row">
                  <span class="crm-csv-col-name" title="${esc(h)}">${esc(h)}</span>
                  <span>→</span>
                  <select data-csv-col="${idx}">
                    <option value="">— Ignore column —</option>
                    ${allTargetFields.map((f) => `<option value="${esc(f.key)}" ${guessed === f.key ? "selected" : ""}>${esc(f.label)}</option>`).join("")}
                  </select>
                </div>
              `;
            }).join("")}
          </div>
          <div class="crm-csv-table-wrap">
            <table class="crm-mini-table">
              <thead><tr>${parsed.headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
              <tbody>
                ${sample.map((r) => `<tr>${parsed.headers.map((_, i) => `<td>${esc(r[i] ?? "")}</td>`).join("")}</tr>`).join("")}
              </tbody>
            </table>
          </div>
        `;
        overlay.querySelector("#crmCsvRunBtn").disabled = false;
      };
      reader.readAsText(file, "UTF-8");
    };

    overlay.querySelector("#crmCsvRunBtn").onclick = async () => {
      const btn = overlay.querySelector("#crmCsvRunBtn");
      const mapSelects = overlay.querySelectorAll("[data-csv-col]");
      const colMap = [];
      mapSelects.forEach((sel) => { colMap[Number(sel.dataset.csvCol)] = sel.value; });
      const rows = parsed.records.map((rec) => {
        const obj = { custom_fields: {} };
        for (let i = 0; i < colMap.length; i++) {
          const target = colMap[i];
          if (!target) continue;
          const val = rec[i] ?? "";
          if (target.startsWith("cf:")) obj.custom_fields[target.slice(3)] = val;
          else obj[target] = val;
        }
        return obj;
      });
      const payload = {
        client: cid,
        rows,
        duplicate_mode: overlay.querySelector("#crmCsvDupMode").value,
      };
      const pipeEl = overlay.querySelector("#crmCsvPipelineId");
      if (pipeEl) payload.pipeline_id = Number(pipeEl.value);

      btn.disabled = true;
      btn.textContent = "Importing…";
      try {
        const res = await crmPost(spec.tool, payload);
        const errsHtml = (res.errors && res.errors.length)
          ? `<ul class="crm-import-errors">${res.errors.map((er) => `<li>Row ${er.row}: ${esc(er.reason)}</li>`).join("")}</ul>`
          : "";
        overlay.querySelector("#crmCsvResultArea").innerHTML = `
          <div class="crm-import-summary">
            <strong>Import complete:</strong>
            <span class="crm-pill green">Imported: ${res.imported}</span>
            <span class="crm-pill blue">Updated: ${res.updated}</span>
            <span class="crm-pill gray">Skipped: ${res.skipped}</span>
            ${errsHtml}
          </div>
        `;
        notify(`CSV import finished: ${res.imported} imported, ${res.updated} updated, ${res.skipped} skipped.`);
        if (typeof onDone === "function") await onDone();
      } catch (err) {
        notify(err.message || "CSV import failed", false);
      } finally {
        btn.disabled = false;
        btn.textContent = "Import Records";
      }
    };
  }
  window.jbCrmOpenImportModal = openCsvImportModal;

  // ---------- TASK REMINDER STRIP ----------
  async function renderReminderStripHtml(cid) {
    try {
      const rem = await crmGet("crm_get_reminders", { client: cid });
      if (!rem || !rem.counts || rem.counts.urgent === 0) return "";
      const items = [...(rem.overdue || []).map((t) => ({ ...t, _tag: "Overdue", _tone: "red" })), ...(rem.due_today || []).map((t) => ({ ...t, _tag: "Due Today", _tone: "amber" }))].slice(0, 6);
      return `
        <div class="crm-reminder-strip" data-crm-reminder-strip>
          <div class="crm-reminder-strip-head">
            <span class="crm-reminder-title">⏰ Task Reminders: <strong>${rem.counts.overdue}</strong> overdue · <strong>${rem.counts.due_today}</strong> due today</span>
          </div>
          <div class="crm-reminder-list">
            ${items.map((t) => {
              const linkAttr = t.deal_id ? `data-rem-open="deal:${t.deal_id}"` : t.lead_id ? `data-rem-open="lead:${t.lead_id}"` : t.contact_id ? `data-rem-open="contact:${t.contact_id}"` : "";
              const recName = t.deal_name || t.lead_name || t.contact_name || "";
              return `
                <div class="crm-reminder-item">
                  <div class="crm-reminder-item-main">
                    <span class="crm-pill ${t._tone}">${esc(t._tag)}</span>
                    <strong>${esc(t.subject)}</strong>
                    <span class="muted">${esc(t.due_at)}${recName ? " · " + esc(recName) : ""}</span>
                  </div>
                  <div class="crm-reminder-item-acts">
                    <button type="button" class="btn small ghost" data-rem-done="${t.id}">Mark done</button>
                    ${linkAttr ? `<button type="button" class="btn small ghost" ${linkAttr}>View</button>` : ""}
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      `;
    } catch {
      return "";
    }
  }
  window.jbCrmRenderReminderStripHtml = renderReminderStripHtml;

  function bindReminderStripEvents(root, cid, onRefresh) {
    if (!root) return;
    root.querySelectorAll("[data-rem-done]").forEach((btn) => {
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          await crmPost("crm_toggle_activity_done", { client: cid, id: Number(btn.dataset.remDone), done: true });
          notify("Task marked done");
          if (typeof window.jbNotificationsRefresh === "function") window.jbNotificationsRefresh();
          if (typeof onRefresh === "function") await onRefresh();
        } catch (err) {
          notify(err.message, false);
          btn.disabled = false;
        }
      };
    });
    root.querySelectorAll("[data-rem-open]").forEach((btn) => {
      btn.onclick = () => {
        const [kind, id] = String(btn.dataset.remOpen || "").split(":");
        if (kind === "deal" && typeof window.jbCrmOpenDeal === "function") window.jbCrmOpenDeal(Number(id));
        else if (kind === "lead" && typeof window.jbCrmOpenLead === "function") window.jbCrmOpenLead(Number(id));
        else if (kind === "contact" && typeof window.jbCrmOpenContact === "function") window.jbCrmOpenContact(Number(id));
      };
    });
  }
  window.jbCrmBindReminderStripEvents = bindReminderStripEvents;

  // ---------- CRM SETTINGS PAGE ----------
  let activeSettingsTab = "pipelines";
  let activeCfEntity = "lead";

  async function renderCrmSettings(cid) {
    const main = document.getElementById("main");
    if (!main) return;
    main.innerHTML = '<div class="hs-page crm-page"><p class="muted" style="padding:24px">Loading CRM Settings…</p></div>';

    const perm = await getCrmPermission(cid, true);
    const canEdit = perm.crm_role === "admin" || perm.crm_role === "manager";

    const tabs = [
      { id: "pipelines", label: "Pipelines & Stages" },
      { id: "custom_fields", label: "Custom Fields" },
      { id: "permissions", label: "Team Permissions" },
      { id: "lead_capture", label: "Lead Capture" },
    ];

    let bodyHtml = "";
    let pipelines = [];
    let customFields = [];
    let permData = { users: [] };
    let forms = [];
    let crmSettings = { whatsapp_auto_capture: false };

    if (activeSettingsTab === "pipelines") {
      pipelines = await crmGet("crm_list_pipelines", { client: cid });
      bodyHtml = renderPipelinesTab(pipelines, canEdit);
    } else if (activeSettingsTab === "custom_fields") {
      customFields = await loadCustomFields(cid, activeCfEntity);
      bodyHtml = renderCustomFieldsTab(customFields, canEdit);
    } else if (activeSettingsTab === "permissions") {
      permData = await crmGet("crm_list_permissions", { client: cid });
      bodyHtml = renderPermissionsTab(permData, canEdit);
    } else if (activeSettingsTab === "lead_capture") {
      [forms, crmSettings] = await Promise.all([
        crmGet("crm_list_lead_forms", { client: cid }),
        crmGet("crm_get_settings", { client: cid }),
      ]);
      bodyHtml = renderLeadCaptureTab(forms, crmSettings, canEdit);
    }

    const splitBtn = canEdit
      ? (activeSettingsTab === "pipelines"
          ? { label: "+ Pipeline", attrs: 'id="crmAddPipelineBtn"' }
          : activeSettingsTab === "custom_fields"
            ? { label: "+ Custom Field", attrs: 'id="crmAddCfBtn"' }
            : activeSettingsTab === "lead_capture"
              ? { label: "+ Web Form", attrs: 'id="crmAddFormBtn"' }
              : null)
      : null;

    const settingsTabsHtml =
      '<div class="crm-views-bar" role="tablist" style="margin-bottom:0;">' +
      tabs.map((t) => `<button type="button" class="crm-view-tab${activeSettingsTab === t.id ? " on" : ""}" data-stab="${t.id}">${esc(t.label)}</button>`).join("") +
      "</div>";

    const settingsBodyWrap = `<div class="crm-settings-body" id="crmSettingsBody">${bodyHtml}</div>`;

    main.innerHTML = '<div class="ios-sales">' +
      window.jbPdShell.render({
        parent: "CRM",
        parentJump: "crm_overview",
        title: "CRM Settings",
        splitBtn,
        filterHtml: !canEdit ? '<span class="crm-pill amber">Read-only (Sales Rep)</span>' : "",
        refreshId: "crmSettingsRefresh",
        condBarHtml: settingsTabsHtml,
        bodyHtml: settingsBodyWrap,
      }) + "</div>";
    window.jbPdShell.wire(() => renderCrmSettings(cid));

    main.querySelectorAll("[data-stab]").forEach((b) => {
      b.onclick = () => {
        activeSettingsTab = b.dataset.stab;
        renderCrmSettings(cid);
      };
    });

    if (activeSettingsTab === "pipelines") bindPipelinesTab(main, cid, pipelines, canEdit);
    else if (activeSettingsTab === "custom_fields") bindCustomFieldsTab(main, cid, customFields, canEdit);
    else if (activeSettingsTab === "permissions") bindPermissionsTab(main, cid, permData, canEdit);
    else if (activeSettingsTab === "lead_capture") bindLeadCaptureTab(main, cid, forms, crmSettings, canEdit);
  }
  window.jbRenderCrmSettings = renderCrmSettings;

  // --- Tab 1: Pipelines & Stages ---
  function renderPipelinesTab(pipelines, canEdit) {
    return `
      <div class="crm-pipeline-list">
        ${pipelines.map((p) => `
          <div class="crm-card crm-pipe-card" data-pipe-id="${p.id}">
            <div class="crm-pipe-head">
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                <h4 style="margin:0">${esc(p.name)}</h4>
                ${p.is_default ? '<span class="crm-pill blue">Default</span>' : ""}
                <span class="muted" style="font-size:12.5px">${(p.stages || []).length} stages</span>
              </div>
              ${canEdit ? `
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  ${!p.is_default ? `<button type="button" class="btn small ghost" data-pipe-default="${p.id}">Set Default</button>` : ""}
                  <button type="button" class="btn small ghost" data-pipe-rename="${p.id}">Rename</button>
                  <button type="button" class="btn small primary" data-stage-add="${p.id}">+ Add Stage</button>
                  ${pipelines.length > 1 ? `<button type="button" class="btn small ghost" style="color:#dc2626" data-pipe-del="${p.id}">Delete</button>` : ""}
                </div>
              ` : ""}
            </div>
            <div class="crm-stage-list">
              ${(p.stages || []).map((st, idx) => `
                <div class="crm-stage-row">
                  <div class="crm-stage-info">
                    <span class="crm-stage-dot" style="background:${esc(st.color || "#2563eb")}"></span>
                    <strong>${esc(st.name)}</strong>
                    <span class="crm-pill gray">${st.probability}%</span>
                    <span class="crm-pill ${st.is_won ? "green" : st.is_lost ? "red" : "blue"}">${esc(st.forecast_category || (st.is_won ? "closed_won" : st.is_lost ? "closed_lost" : "pipeline"))}</span>
                  </div>
                  ${canEdit ? `
                    <div class="crm-stage-acts">
                      <button type="button" class="btn small ghost" data-stage-move="${p.id}:${st.id}:up" ${idx === 0 ? "disabled" : ""} title="Move up">▲</button>
                      <button type="button" class="btn small ghost" data-stage-move="${p.id}:${st.id}:down" ${idx === p.stages.length - 1 ? "disabled" : ""} title="Move down">▼</button>
                      <button type="button" class="btn small ghost" data-stage-edit="${p.id}:${st.id}">Edit</button>
                      <button type="button" class="btn small ghost" style="color:#dc2626" data-stage-del="${st.id}">Delete</button>
                    </div>
                  ` : ""}
                </div>
              `).join("")}
            </div>
          </div>
        `).join("")}
      </div>
    `;
  }

  function openStageModal(cid, pipelineId, stage, onSaved) {
    const fc = stage?.forecast_category || (stage?.is_won ? "closed_won" : stage?.is_lost ? "closed_lost" : "pipeline");
    const html = `
      <form class="crm-drawer-form" id="crmStageForm">
        <div class="crm-drawer-body">
          <div class="crm-drawer-card">
            <div class="crm-drawer-sec-h">Stage Details</div>
            <div class="crm-form-grid">
              <div class="crm-form-field full"><label>Stage Name *</label><input name="name" required value="${esc(stage?.name || "")}" placeholder="e.g. Discovery Call"></div>
              <div class="crm-form-field"><label>Win Probability (0–100%)</label><input name="probability" type="number" min="0" max="100" value="${esc(stage?.probability ?? 50)}"></div>
              <div class="crm-form-field"><label>Forecast Category</label>
                <select name="forecast_category">
                  <option value="pipeline" ${fc === "pipeline" ? "selected" : ""}>Pipeline</option>
                  <option value="best_case" ${fc === "best_case" ? "selected" : ""}>Best Case</option>
                  <option value="commit" ${fc === "commit" ? "selected" : ""}>Commit</option>
                  <option value="closed_won" ${fc === "closed_won" ? "selected" : ""}>Closed Won</option>
                  <option value="closed_lost" ${fc === "closed_lost" ? "selected" : ""}>Closed Lost</option>
                </select>
              </div>
              <div class="crm-form-field full"><label>Accent Color</label><input name="color" type="color" value="${esc(stage?.color || "#2563eb")}" style="height:38px;padding:3px"></div>
            </div>
          </div>
          <div class="crm-drawer-card">
            <div class="crm-drawer-sec-h">Sales Guidance</div>
            <div class="crm-form-grid">
              <div class="crm-form-field full"><label>Stage Guidance</label><textarea name="guidance" rows="3" placeholder="Tips and exit criteria for reps in this stage...">${esc(stage?.guidance || "")}</textarea></div>
            </div>
          </div>
        </div>
        <div class="crm-drawer-foot">
          <button type="button" class="btn" id="crmStageCancel">Cancel</button>
          <button type="submit" class="btn primary">Save Stage</button>
        </div>
      </form>
    `;
    const close = () => window.JBCrm?.closeCrmDrawer?.();
    window.JBCrm?.openCrmDrawer?.(stage ? "Edit Stage" : "Add Pipeline Stage", html);
    setTimeout(() => document.querySelector('#crmStageForm input[name="name"]')?.focus(), 120);
    document.getElementById("crmStageCancel")?.addEventListener("click", close);
    const form = document.getElementById("crmStageForm");
    if (form) form.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const fcVal = fd.get("forecast_category");
      try {
        await crmPost("crm_save_stage", {
          client: cid,
          id: stage?.id,
          pipeline_id: pipelineId,
          name: fd.get("name"),
          probability: Number(fd.get("probability") || 0),
          forecast_category: fcVal,
          is_won: fcVal === "closed_won",
          is_lost: fcVal === "closed_lost",
          color: fd.get("color"),
          guidance: fd.get("guidance"),
        });
        close();
        notify("Stage saved");
        await onSaved();
      } catch (err) {
        notify(err.message, false);
      }
    };
  }

  function bindPipelinesTab(main, cid, pipelines, canEdit) {
    if (!canEdit) return;
    const addBtn = main.querySelector("#crmAddPipelineBtn");
    if (addBtn) {
      addBtn.onclick = async () => {
        const name = prompt("New pipeline name (e.g. Renewals, Enterprise):");
        if (!name || !name.trim()) return;
        try {
          await crmPost("crm_save_pipeline", { client: cid, name: name.trim() });
          notify("Pipeline created");
          renderCrmSettings(cid);
        } catch (err) { notify(err.message, false); }
      };
    }
    main.querySelectorAll("[data-pipe-default]").forEach((b) => {
      b.onclick = async () => {
        const p = pipelines.find((x) => x.id === Number(b.dataset.pipeDefault));
        if (!p) return;
        try {
          await crmPost("crm_save_pipeline", { client: cid, id: p.id, name: p.name, is_default: true });
          notify("Default pipeline updated");
          renderCrmSettings(cid);
        } catch (err) { notify(err.message, false); }
      };
    });
    main.querySelectorAll("[data-pipe-rename]").forEach((b) => {
      b.onclick = async () => {
        const p = pipelines.find((x) => x.id === Number(b.dataset.pipeRename));
        if (!p) return;
        const name = prompt("Rename pipeline:", p.name);
        if (!name || !name.trim()) return;
        try {
          await crmPost("crm_save_pipeline", { client: cid, id: p.id, name: name.trim(), is_default: p.is_default });
          notify("Pipeline renamed");
          renderCrmSettings(cid);
        } catch (err) { notify(err.message, false); }
      };
    });
    main.querySelectorAll("[data-pipe-del]").forEach((b) => {
      b.onclick = async () => {
        const id = Number(b.dataset.pipeDel);
        if (!confirm("Delete this pipeline? Pipelines with active deals must have deals reassigned first.")) return;
        try {
          await crmPost("crm_delete_pipeline", { client: cid, id });
          notify("Pipeline deleted");
          renderCrmSettings(cid);
        } catch (err) { notify(err.message, false); }
      };
    });
    main.querySelectorAll("[data-stage-add]").forEach((b) => {
      b.onclick = () => openStageModal(cid, Number(b.dataset.stageAdd), null, () => renderCrmSettings(cid));
    });
    main.querySelectorAll("[data-stage-edit]").forEach((b) => {
      b.onclick = () => {
        const [pid, sid] = b.dataset.stageEdit.split(":").map(Number);
        const p = pipelines.find((x) => x.id === pid);
        const st = p?.stages?.find((s) => s.id === sid);
        if (st) openStageModal(cid, pid, st, () => renderCrmSettings(cid));
      };
    });
    main.querySelectorAll("[data-stage-del]").forEach((b) => {
      b.onclick = async () => {
        if (!confirm("Delete this stage?")) return;
        try {
          await crmPost("crm_delete_stage", { client: cid, id: Number(b.dataset.stageDel) });
          notify("Stage deleted");
          renderCrmSettings(cid);
        } catch (err) { notify(err.message, false); }
      };
    });
    main.querySelectorAll("[data-stage-move]").forEach((b) => {
      b.onclick = async () => {
        const [pidStr, sidStr, dir] = b.dataset.stageMove.split(":");
        const p = pipelines.find((x) => x.id === Number(pidStr));
        if (!p) return;
        const ids = p.stages.map((s) => s.id);
        const idx = ids.indexOf(Number(sidStr));
        const swap = dir === "up" ? idx - 1 : idx + 1;
        if (swap < 0 || swap >= ids.length) return;
        [ids[idx], ids[swap]] = [ids[swap], ids[idx]];
        try {
          await crmPost("crm_reorder_stages", { client: cid, pipeline_id: p.id, stage_ids: ids });
          renderCrmSettings(cid);
        } catch (err) { notify(err.message, false); }
      };
    });
  }

  // --- Tab 2: Custom Fields ---
  function renderCustomFieldsTab(fields, canEdit) {
    const entities = [
      { id: "lead", label: "Leads" },
      { id: "company", label: "Companies" },
      { id: "deal", label: "Deals" },
    ];
    return `
      <div class="crm-settings-bar">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <div class="crm-seg">
            ${entities.map((e) => `<button type="button" class="crm-seg-btn ${activeCfEntity === e.id ? "active" : ""}" data-cf-entity="${e.id}">${esc(e.label)}</button>`).join("")}
          </div>
        </div>
      </div>
      <div class="crm-grid-wrap">
        ${fields.length ? `
          <table class="crm-grid-table">
            <thead><tr><th>Label</th><th>Key</th><th>Type</th><th>Options</th><th>Required</th>${canEdit ? '<th style="text-align:right;">Actions</th>' : ""}</tr></thead>
            <tbody>
              ${fields.map((f) => `
                <tr>
                  <td><strong>${esc(f.label)}</strong></td>
                  <td><code>${esc(f.field_key)}</code></td>
                  <td><span class="crm-pill blue">${esc(f.field_type)}</span></td>
                  <td>${f.options && f.options.length ? esc(f.options.join(", ")) : '<span class="crm-cell-empty">—</span>'}</td>
                  <td>${f.required ? '<span class="crm-pill amber">Required</span>' : "Optional"}</td>
                  ${canEdit ? `<td style="text-align:right;white-space:nowrap;">
                    <button type="button" class="btn small ghost" data-cf-edit="${f.id}">Edit</button>
                    <button type="button" class="btn small ghost" style="color:#dc2626" data-cf-del="${f.id}">Delete</button>
                  </td>` : ""}
                </tr>
              `).join("")}
            </tbody>
          </table>
        ` : '<p class="muted" style="padding:20px;text-align:center;margin:0;">No custom fields for this object yet. Add one to capture extra business data on records and CSV imports.</p>'}
      </div>
    `;
  }

  function openCustomFieldModal(cid, entityType, field, onSaved) {
    const html = `
      <form class="crm-drawer-form" id="crmCfForm">
        <div class="crm-drawer-body">
          <div class="crm-drawer-card">
            <div class="crm-drawer-sec-h">Field Definition</div>
            <div class="crm-form-grid">
              <div class="crm-form-field full"><label>Field Label *</label><input name="label" required value="${esc(field?.label || "")}" placeholder="e.g. Budget Tier, Referral Partner"></div>
              <div class="crm-form-field full"><label>Field Type</label>
                <select name="field_type" id="crmCfTypeSel">
                  ${["text", "number", "date", "select", "checkbox"].map((t) => `<option value="${t}" ${(field?.field_type || "text") === t ? "selected" : ""}>${t}</option>`).join("")}
                </select>
              </div>
              <div class="crm-form-field full" id="crmCfOptsWrap"><label>Dropdown Options (comma-separated)</label>
                <input name="options" value="${esc((field?.options || []).join(", "))}" placeholder="e.g. Starter, Growth, Enterprise">
              </div>
            </div>
          </div>
          <div class="crm-drawer-card">
            <div class="crm-drawer-sec-h">Validation</div>
            <label class="crm-cf-check" style="display:flex;align-items:center;gap:8px;cursor:pointer;">
              <input type="checkbox" name="required" ${field?.required ? "checked" : ""} style="width:15px;height:15px;">
              <span>Required field</span>
            </label>
          </div>
        </div>
        <div class="crm-drawer-foot">
          <button type="button" class="btn" id="crmCfCancel">Cancel</button>
          <button type="submit" class="btn primary">Save Field</button>
        </div>
      </form>
    `;
    const close = () => window.JBCrm?.closeCrmDrawer?.();
    window.JBCrm?.openCrmDrawer?.(field ? "Edit Custom Field" : "New Custom Field", html);
    setTimeout(() => document.querySelector('#crmCfForm input[name="label"]')?.focus(), 120);
    document.getElementById("crmCfCancel")?.addEventListener("click", close);
    const typeSel = document.getElementById("crmCfTypeSel");
    const optsWrap = document.getElementById("crmCfOptsWrap");
    const syncOpts = () => { if (optsWrap && typeSel) optsWrap.style.display = typeSel.value === "select" ? "" : "none"; };
    if (typeSel) typeSel.onchange = syncOpts;
    syncOpts();
    const formEl = document.getElementById("crmCfForm");
    if (formEl) formEl.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await crmPost("crm_save_custom_field", {
          client: cid,
          id: field?.id,
          entity_type: entityType,
          label: fd.get("label"),
          field_type: fd.get("field_type"),
          options: fd.get("options"),
          required: Boolean(fd.get("required")),
        });
        close();
        notify("Custom field saved");
        await onSaved();
      } catch (err) { notify(err.message, false); }
    };
  }

  function bindCustomFieldsTab(main, cid, fields, canEdit) {
    main.querySelectorAll("[data-cf-entity]").forEach((b) => {
      b.onclick = () => {
        activeCfEntity = b.dataset.cfEntity;
        renderCrmSettings(cid);
      };
    });
    if (!canEdit) return;
    const addBtn = main.querySelector("#crmAddCfBtn");
    if (addBtn) addBtn.onclick = () => openCustomFieldModal(cid, activeCfEntity, null, () => renderCrmSettings(cid));
    main.querySelectorAll("[data-cf-edit]").forEach((b) => {
      b.onclick = () => {
        const f = fields.find((x) => x.id === Number(b.dataset.cfEdit));
        if (f) openCustomFieldModal(cid, activeCfEntity, f, () => renderCrmSettings(cid));
      };
    });
    main.querySelectorAll("[data-cf-del]").forEach((b) => {
      b.onclick = async () => {
        if (!confirm("Delete this custom field?")) return;
        try {
          await crmPost("crm_delete_custom_field", { client: cid, id: Number(b.dataset.cfDel) });
          notify("Custom field deleted");
          renderCrmSettings(cid);
        } catch (err) { notify(err.message, false); }
      };
    });
  }

  // --- Tab 3: Team Permissions ---
  function renderPermissionsTab(permData, canEdit) {
    const users = permData.users || [];
    return `
      <div class="crm-settings-bar">
        <div>
          <h3>Team Permissions &amp; Record Visibility</h3>
          <p class="muted">Control each team member's CRM role, which Leads/Deals/Activities they can view, and export/delete access.</p>
        </div>
      </div>
      <div class="crm-grid-wrap">
        <table class="crm-grid-table">
          <thead>
            <tr>
              <th>User</th>
              <th>CRM Role</th>
              <th>Record Visibility</th>
              <th class="crm-chk-col" style="width:90px;max-width:none;">Can Export</th>
              <th class="crm-chk-col" style="width:90px;max-width:none;">Can Delete</th>
              ${canEdit ? '<th style="text-align:right;">Action</th>' : ""}
            </tr>
          </thead>
          <tbody>
            ${users.map((u) => `
              <tr data-perm-row="${u.user_id}">
                <td><strong>${esc(u.username)}</strong> <span class="muted" style="font-size:12px">(${esc(u.system_role)})</span></td>
                <td>
                  <select class="crm-filter-pill" data-perm-role ${!canEdit ? "disabled" : ""}>
                    <option value="admin" ${u.crm_role === "admin" ? "selected" : ""}>Admin</option>
                    <option value="manager" ${u.crm_role === "manager" ? "selected" : ""}>Manager</option>
                    <option value="rep" ${u.crm_role === "rep" ? "selected" : ""}>Sales Rep</option>
                  </select>
                </td>
                <td>
                  <select class="crm-filter-pill" data-perm-vis ${!canEdit ? "disabled" : ""}>
                    <option value="all" ${u.visibility === "all" ? "selected" : ""}>All records</option>
                    <option value="own_and_unassigned" ${u.visibility === "own_and_unassigned" ? "selected" : ""}>Own &amp; unassigned</option>
                    <option value="own_only" ${u.visibility === "own_only" ? "selected" : ""}>Own only</option>
                  </select>
                </td>
                <td class="crm-chk-col"><input type="checkbox" data-perm-export ${u.can_export ? "checked" : ""} ${!canEdit ? "disabled" : ""}></td>
                <td class="crm-chk-col"><input type="checkbox" data-perm-delete ${u.can_delete ? "checked" : ""} ${!canEdit ? "disabled" : ""}></td>
                ${canEdit ? `<td style="text-align:right;"><button type="button" class="btn small primary" data-perm-save="${u.user_id}">Save</button></td>` : ""}
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function bindPermissionsTab(main, cid, permData, canEdit) {
    if (!canEdit) return;
    main.querySelectorAll("[data-perm-save]").forEach((btn) => {
      btn.onclick = async () => {
        const uid = Number(btn.dataset.permSave);
        const row = main.querySelector(`[data-perm-row="${uid}"]`);
        if (!row) return;
        btn.disabled = true;
        try {
          await crmPost("crm_save_user_permission", {
            client: cid,
            user_id: uid,
            crm_role: row.querySelector("[data-perm-role]").value,
            visibility: row.querySelector("[data-perm-vis]").value,
            can_export: row.querySelector("[data-perm-export]").checked,
            can_delete: row.querySelector("[data-perm-delete]").checked,
          });
          notify("Permissions updated");
        } catch (err) {
          notify(err.message, false);
        } finally {
          btn.disabled = false;
        }
      };
    });
  }

  // --- Tab 4: Lead Capture (Web Forms + Private WhatsApp) ---
  function renderLeadCaptureTab(forms, settings, canEdit) {
    const origin = window.location.origin;
    return `
      <div class="crm-form-cards">
        ${forms.map((f) => {
          const liveUrl = origin + "/crm-form/" + encodeURIComponent(f.slug);
          const embedCode = `<iframe src="${liveUrl}" width="100%" height="620" frameborder="0" style="border:0;border-radius:12px"></iframe>`;
          return `
            <div class="crm-card crm-lc-card">
              <div class="crm-pipe-head">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                  <h4 style="margin:0">${esc(f.name)}</h4>
                  <span class="crm-pill ${f.active ? "green" : "gray"}">${f.active ? "Active" : "Paused"}</span>
                  <span class="crm-pill blue">${f.submissions_count} submissions</span>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  <a class="btn small ghost" href="${esc(liveUrl)}" target="_blank" rel="noopener">Preview</a>
                  ${canEdit ? `<button type="button" class="btn small ghost" data-lf-edit="${f.id}">Edit</button>` : ""}
                  ${canEdit && forms.length > 1 ? `<button type="button" class="btn small ghost" style="color:#dc2626" data-lf-del="${f.id}">Delete</button>` : ""}
                </div>
              </div>
              <div class="crm-lc-copy-row">
                <label>Public Form URL</label>
                <div class="crm-copy-grp">
                  <input type="text" readonly value="${esc(liveUrl)}">
                  <button type="button" class="btn small ghost" data-copy-text="${esc(liveUrl)}">Copy URL</button>
                </div>
              </div>
              <div class="crm-lc-copy-row">
                <label>Embed Snippet (&lt;iframe&gt;)</label>
                <div class="crm-copy-grp">
                  <input type="text" readonly value="${esc(embedCode)}">
                  <button type="button" class="btn small ghost" data-copy-text="${esc(embedCode)}">Copy Embed</button>
                </div>
              </div>
            </div>
          `;
        }).join("")}
      </div>

      <div class="crm-card" style="margin-top:18px">
        <div class="crm-pipe-head">
          <div>
            <h4 style="margin:0 0 4px">Private WhatsApp Lead Capture</h4>
            <p class="muted" style="margin:0;font-size:13px">Uses JournalBot's private linked-device WhatsApp bridge (no public WhatsApp webhook exposed). You can also click "Create Lead" on any row in Clients → WhatsApp Clients.</p>
          </div>
          <label class="crm-toggle-label">
            <input type="checkbox" id="crmWaAutoToggle" ${settings.whatsapp_auto_capture ? "checked" : ""} ${!canEdit ? "disabled" : ""}>
            <span>Auto-capture incoming WhatsApp inquiries as Leads</span>
          </label>
        </div>
      </div>
    `;
  }

  function openLeadFormModal(cid, form, onSaved) {
    const html = `
      <form class="crm-drawer-form" id="crmLfModalForm">
        <div class="crm-drawer-body">
          <div class="crm-drawer-card">
            <div class="crm-drawer-sec-h">Form Identity</div>
            <div class="crm-form-grid">
              <div class="crm-form-field"><label>Form Name *</label><input name="name" required value="${esc(form?.name || "")}" placeholder="e.g. Website Inquiry"></div>
              <div class="crm-form-field"><label>URL Slug</label><input name="slug" value="${esc(form?.slug || "")}" placeholder="e.g. website-inquiry"></div>
              <div class="crm-form-field full"><label>Public Heading</label><input name="title" value="${esc(form?.title || "Get in Touch")}"></div>
              <div class="crm-form-field full"><label>Subtitle</label><input name="subtitle" value="${esc(form?.subtitle || "")}"></div>
            </div>
          </div>
          <div class="crm-drawer-card">
            <div class="crm-drawer-sec-h">Lead Routing</div>
            <div class="crm-form-grid">
              <div class="crm-form-field"><label>Default Lead Source</label><input name="default_source" value="${esc(form?.default_source || "Web Form")}"></div>
              <div class="crm-form-field"><label>Default Owner</label><input name="default_owner_user_id" value="${esc(form?.default_owner_user_id || "")}" placeholder="Username (optional)"></div>
            </div>
          </div>
          <div class="crm-drawer-card">
            <div class="crm-drawer-sec-h">Submission &amp; Status</div>
            <div class="crm-form-grid">
              <div class="crm-form-field full"><label>Thank-you Message</label><textarea name="thank_you_message" rows="2">${esc(form?.thank_you_message || "Thank you! We have received your inquiry.")}</textarea></div>
              <label class="crm-cf-check" style="grid-column:1/-1;display:flex;align-items:center;gap:8px;cursor:pointer;">
                <input type="checkbox" name="active" ${form ? (form.active ? "checked" : "") : "checked"} style="width:15px;height:15px;">
                <span>Form active (accepting submissions)</span>
              </label>
            </div>
          </div>
        </div>
        <div class="crm-drawer-foot">
          <button type="button" class="btn" id="crmLfCancel">Cancel</button>
          <button type="submit" class="btn primary">Save Form</button>
        </div>
      </form>
    `;
    const close = () => window.JBCrm?.closeCrmDrawer?.();
    window.JBCrm?.openCrmDrawer?.(form ? "Edit Web Lead Form" : "New Web Lead Form", html);
    setTimeout(() => document.querySelector('#crmLfModalForm input[name="name"]')?.focus(), 120);
    document.getElementById("crmLfCancel")?.addEventListener("click", close);
    const formEl = document.getElementById("crmLfModalForm");
    if (formEl) formEl.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await crmPost("crm_save_lead_form", {
          client: cid,
          id: form?.id,
          name: fd.get("name"),
          slug: fd.get("slug"),
          title: fd.get("title"),
          subtitle: fd.get("subtitle"),
          default_source: fd.get("default_source"),
          default_owner_user_id: fd.get("default_owner_user_id"),
          thank_you_message: fd.get("thank_you_message"),
          active: Boolean(fd.get("active")),
        });
        close();
        notify("Web lead form saved");
        await onSaved();
      } catch (err) { notify(err.message, false); }
    };
  }

  function bindLeadCaptureTab(main, cid, forms, settings, canEdit) {
    main.querySelectorAll("[data-copy-text]").forEach((b) => {
      b.onclick = async () => {
        try {
          await navigator.clipboard.writeText(b.dataset.copyText);
          notify("Copied to clipboard");
        } catch {
          notify("Copy failed — select text manually", false);
        }
      };
    });
    if (!canEdit) return;
    const addBtn = main.querySelector("#crmAddFormBtn");
    if (addBtn) addBtn.onclick = () => openLeadFormModal(cid, null, () => renderCrmSettings(cid));
    main.querySelectorAll("[data-lf-edit]").forEach((b) => {
      b.onclick = () => {
        const f = forms.find((x) => x.id === Number(b.dataset.lfEdit));
        if (f) openLeadFormModal(cid, f, () => renderCrmSettings(cid));
      };
    });
    main.querySelectorAll("[data-lf-del]").forEach((b) => {
      b.onclick = async () => {
        if (!confirm("Delete this lead capture form?")) return;
        try {
          await crmPost("crm_delete_lead_form", { client: cid, id: Number(b.dataset.lfDel) });
          notify("Form deleted");
          renderCrmSettings(cid);
        } catch (err) { notify(err.message, false); }
      };
    });
    const waToggle = main.querySelector("#crmWaAutoToggle");
    if (waToggle) {
      waToggle.onchange = async () => {
        try {
          await crmPost("crm_save_settings", { client: cid, whatsapp_auto_capture: waToggle.checked });
          notify(waToggle.checked ? "WhatsApp auto-capture enabled" : "WhatsApp auto-capture disabled");
        } catch (err) {
          notify(err.message, false);
          waToggle.checked = !waToggle.checked;
        }
      };
    }
  }
})();
