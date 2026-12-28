// JournalBot CRM Core Frontend: Overview, Leads, Lead 3-Column Record, Companies, Activities, Shared Helpers & Modals.
// Loads after books-contacts.js. Wraps booksHandleTab cleanly.
(() => {
  const CRM_TABS = new Set(["crm_overview", "crm_leads", "crm_lead_detail", "crm_companies", "crm_activities", "crm_settings"]);

  const state = {
    overview: { date_range: "all", owner: "" },
    leads: { tab: "all", savedViewId: null, search: "", status: "", source: "", rating: "", owner: "", sortKey: "created_at", sortDir: "desc", selected: new Set() },
    leadDetail: { id: 0, subTab: "overview", tlFilter: "all", composerType: "note", keyOpen: true },
    companies: { search: "", lifecycle: "", industry: "", source: "", sortKey: "name", sortDir: "asc", selected: new Set() },
    activities: { tab: "all", type: "", priority: "", owner: "", search: "", selected: new Set() },
  };

  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const client = () => (typeof clientId === "function" ? clientId() : document.getElementById("client")?.value || "");
  const currency = (cid) => {
    const id = cid || client();
    const row = (clientList || []).find((c) => String(c.id) === String(id));
    return row?.currency || "HKD";
  };
  const money = (amount, curr) => {
    const cur = curr || currency();
    const n = Number(amount || 0);
    return esc(cur) + " " + n.toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  const today = () => new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  const fmtDate = (iso) => {
    if (!iso) return "—";
    const s = String(iso).slice(0, 10);
    const d = new Date(s + "T00:00:00");
    if (Number.isNaN(d.valueOf())) return s;
    return new Intl.DateTimeFormat("en-HK", { day: "numeric", month: "short", year: "numeric" }).format(d);
  };
  const fmtDateTime = (iso) => {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.valueOf())) return String(iso).slice(0, 16);
    return new Intl.DateTimeFormat("en-HK", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);
  };
  const initials = (name) => {
    const parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] || "") + (parts[1]?.[0] || parts[0]?.[1] || "")).toUpperCase() || "?";
  };
  const notice = (msg, ok = true) => {
    if (typeof showNotice === "function") return showNotice(msg, ok);
    console.log(ok ? "[CRM]" : "[CRM ERR]", msg);
  };

  async function crmApi(tool, params = {}) {
    if (typeof api === "function") return api(tool, params);
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== "" && v !== null));
    const r = await fetch("/books/api/" + tool + "?" + q);
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || r.statusText);
    return d;
  }

  async function crmWrite(tool, payload = {}) {
    if (typeof apiWrite === "function") return apiWrite(tool, payload);
    const r = await fetch("/books/api/" + tool, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || r.statusText);
    return d;
  }

  function exportCsv(filename, headers, rows) {
    if (typeof window.jbCrmExportCsv === "function") return window.jbCrmExportCsv(filename, headers, rows);
    const csvCell = (v) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const lines = [headers.map(csvCell).join(",")].concat(rows.map((r) => r.map(csvCell).join(",")));
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 300);
  }

  function pill(text, tone = "gray") {
    return '<span class="crm-pill crm-pill-' + tone + '">' + esc(text) + "</span>";
  }

  const LEAD_STATUS_META = {
    new: { label: "New", tone: "blue", guidance: "Review inbound inquiry details and reach out within 24 hours to establish initial contact." },
    contacted: { label: "Contacted", tone: "amber", guidance: "Follow up across email/call/WhatsApp and schedule a discovery call to assess fit." },
    qualified: { label: "Qualified", tone: "purple", guidance: "Confirm budget, timeline, and decision-maker, then click Convert Lead to create a Company and Deal." },
    unqualified: { label: "Unqualified", tone: "gray", guidance: "Document the disqualification reason and archive or nurture for future outreach." },
    converted: { label: "Converted", tone: "green", guidance: "This lead has been converted into a Company/Contact and Deal." },
  };
  const RATING_META = {
    hot: { label: "Hot", tone: "red" },
    warm: { label: "Warm", tone: "amber" },
    cold: { label: "Cold", tone: "blue" },
  };
  const LIFECYCLE_META = {
    subscriber: { label: "Subscriber", tone: "gray" },
    lead: { label: "Lead", tone: "blue" },
    marketingqualifiedlead: { label: "MQL", tone: "purple" },
    salesqualifiedlead: { label: "SQL", tone: "teal" },
    opportunity: { label: "Opportunity", tone: "amber" },
    customer: { label: "Customer", tone: "green" },
    evangelist: { label: "Evangelist", tone: "green" },
  };
  const FORECAST_META = {
    pipeline: { label: "Pipeline", tone: "blue" },
    best_case: { label: "Best Case", tone: "purple" },
    commit: { label: "Commit", tone: "amber" },
    closed: { label: "Closed", tone: "green" },
  };
  const ACT_META = {
    note: { label: "Note", short: "N", tone: "amber" },
    call: { label: "Call", short: "C", tone: "blue" },
    email: { label: "Email", short: "E", tone: "purple" },
    meeting: { label: "Meeting", short: "M", tone: "teal" },
    task: { label: "Task", short: "T", tone: "green" },
  };

  function statusBadge(st) {
    const m = LEAD_STATUS_META[st] || { label: st || "—", tone: "gray" };
    return pill(m.label, m.tone);
  }
  function ratingBadge(r) {
    const m = RATING_META[r] || { label: r || "—", tone: "gray" };
    return pill(m.label, m.tone);
  }
  function lifecycleBadge(lc) {
    const m = LIFECYCLE_META[lc] || { label: lc || "Lead", tone: "blue" };
    return pill(m.label, m.tone);
  }
  function forecastBadge(fc) {
    const m = FORECAST_META[fc] || { label: fc || "Pipeline", tone: "gray" };
    return pill(m.label, m.tone);
  }

  function openLeadDetail(id) {
    state.leadDetail.id = Number(id);
    state.leadDetail.subTab = "overview";
    sessionStorage.setItem("jb_crm_lead_id", String(id));
    if (typeof selectTab === "function") return selectTab("crm_lead_detail", "crm_leads");
    tab = "crm_lead_detail";
    if (typeof render === "function") render();
  }
  function openDealDetail(id) {
    sessionStorage.setItem("jb_crm_deal_id", String(id));
    if (window.JBCrmDeals) window.JBCrmDeals.setDetailId(Number(id));
    if (typeof selectTab === "function") return selectTab("crm_deal_detail", "crm_deals");
    tab = "crm_deal_detail";
    if (typeof render === "function") render();
  }
  function openContactDetail(id) {
    sessionStorage.setItem("jb_ct_detail", String(id));
    const btn = document.createElement("button");
    btn.setAttribute("data-ct-act", "open");
    btn.setAttribute("data-id", String(id));
    btn.style.display = "none";
    document.body.appendChild(btn);
    btn.click();
    btn.remove();
  }

  // -------------------- Modals (via #booksDialog / openCrudDialog) --------------------
  function confirmModal(title, message, onConfirm, confirmLabel = "Delete") {
    const html =
      '<p style="margin:0 0 14px;font-size:13.5px;line-height:1.5;">' + esc(message) + "</p>" +
      '<div class="crm-form-actions">' +
      '<button type="button" class="btn" id="crmConfirmCancel">Cancel</button>' +
      '<button type="button" class="btn primary" id="crmConfirmOk" style="background:#dc2626;border-color:#dc2626;">' + esc(confirmLabel) + "</button>" +
      "</div>";
    openCrudDialog(title, html);
    document.getElementById("crmConfirmCancel")?.addEventListener("click", () => closeCrudDialog());
    document.getElementById("crmConfirmOk")?.addEventListener("click", async () => {
      try {
        await onConfirm();
        closeCrudDialog();
      } catch (e) {
        notice(e.message || String(e), false);
      }
    });
  }

  async function openLeadModal(lead = null) {
    const cfDefs = typeof window.jbCrmLoadCustomFields === "function" ? await window.jbCrmLoadCustomFields(client(), "lead") : [];
    const existingCf = (lead && lead.custom_fields && typeof lead.custom_fields === "object") ? lead.custom_fields : {};
    const cfHtml = typeof window.jbCrmRenderCustomFieldInputs === "function" ? window.jbCrmRenderCustomFieldInputs(cfDefs, existingCf) : "";
    const isEdit = Boolean(lead && lead.id);
    const cur = (lead && lead.currency) || currency();

    // Split existing lead.name into first / last if not already stored in custom_fields
    let initFirst = existingCf.first_name || "";
    let initLast = existingCf.last_name || "";
    if (!initFirst && !initLast && lead?.name) {
      const parts = String(lead.name).trim().split(/\s+/);
      if (parts.length > 1) {
        initFirst = parts.slice(0, -1).join(" ");
        initLast = parts[parts.length - 1];
      } else {
        initLast = parts[0] || "";
      }
    }
    const salOpts = ["", "Mr.", "Ms.", "Mrs.", "Dr.", "Prof."];
    const sourceOpts = ["", "Cold Call", "Website", "Referral", "WhatsApp", "LinkedIn", "Cold Outreach", "Event", "Partner"];
    const industryOpts = ["", "Accounting & Finance", "Shipping", "Logistics", "Retail", "Technology", "SaaS", "Manufacturing", "Real Estate", "Healthcare", "Consulting", "Other"];

    const html =
      '<form id="crmLeadForm" class="crm-drawer-form crm-vt-form">' +
      '<div class="crm-vt-topbar">' +
        '<h2>' + (isEdit ? "Edit Lead" : "Creating New Lead") + "</h2>" +
        '<div class="crm-vt-top-actions">' +
          '<button type="submit" class="crm-vt-save">Save</button>' +
          '<button type="button" class="crm-vt-cancel" id="crmModalCancel">Cancel</button>' +
        "</div>" +
      "</div>" +
      '<div class="crm-drawer-body crm-vt-body">' +
        // Section 1: Lead Details
        '<section class="crm-vt-sec">' +
          '<div class="crm-vt-sec-h">Lead Details</div>' +
          '<table class="crm-vt-table"><tbody>' +
            '<tr>' +
              '<td class="crm-vt-lbl">First Name</td>' +
              '<td class="crm-vt-val"><div class="crm-vt-name-pair">' +
                '<select name="salutation" class="crm-vt-sal">' +
                  salOpts.map((s) => '<option value="' + esc(s) + '"' + ((existingCf.salutation || "") === s ? " selected" : "") + ">" + (s || "—") + "</option>").join("") +
                "</select>" +
                '<input name="first_name" value="' + esc(initFirst) + '" placeholder="Daniel">' +
              "</div></td>" +
              '<td class="crm-vt-lbl"><span class="crm-vt-req">*</span> Last Name</td>' +
              '<td class="crm-vt-val"><input name="last_name" required value="' + esc(initLast) + '" placeholder="Smith"></td>' +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Primary Phone</td>' +
              '<td class="crm-vt-val"><input name="phone" value="' + esc(lead?.phone || "") + '" placeholder="+852 2123 4567"></td>' +
              '<td class="crm-vt-lbl">Company</td>' +
              '<td class="crm-vt-val"><input name="company_name" value="' + esc(lead?.company_name || "") + '" placeholder="Harbour Logistics Ltd"></td>' +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Mobile Phone</td>' +
              '<td class="crm-vt-val"><input name="mobile_phone" value="' + esc(existingCf.mobile_phone || "") + '" placeholder="+852 9123 4567"></td>' +
              '<td class="crm-vt-lbl">Designation</td>' +
              '<td class="crm-vt-val"><input name="job_title" value="' + esc(lead?.job_title || "") + '" placeholder="Finance Director"></td>' +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Fax</td>' +
              '<td class="crm-vt-val"><input name="fax" value="' + esc(existingCf.fax || "") + '"></td>' +
              '<td class="crm-vt-lbl">Lead Source</td>' +
              '<td class="crm-vt-val"><select name="source">' +
                sourceOpts.map((s) => '<option value="' + esc(s) + '"' + ((lead?.source || "") === s ? " selected" : "") + ">" + (s || "— Select —") + "</option>").join("") +
              "</select></td>" +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Primary Email</td>' +
              '<td class="crm-vt-val"><input name="email" type="email" value="' + esc(lead?.email || "") + '" placeholder="name@company.hk"></td>' +
              '<td class="crm-vt-lbl">Industry</td>' +
              '<td class="crm-vt-val"><select name="industry">' +
                industryOpts.map((ind) => '<option value="' + esc(ind) + '"' + ((existingCf.industry || "") === ind ? " selected" : "") + ">" + (ind || "— Select —") + "</option>").join("") +
              "</select></td>" +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Website</td>' +
              '<td class="crm-vt-val"><input name="website" value="' + esc(existingCf.website || "") + '" placeholder="https://"></td>' +
              '<td class="crm-vt-lbl">Annual Revenue</td>' +
              '<td class="crm-vt-val"><div class="crm-vt-money-pair">' +
                '<span class="crm-vt-cur">' + esc(cur === "HKD" ? "HK$" : cur) + "</span>" +
                '<input name="estimated_value" type="number" step="0.01" min="0" value="' + esc(lead?.estimated_value ?? "") + '">' +
              "</div></td>" +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Lead Status</td>' +
              '<td class="crm-vt-val"><select name="status">' +
                ["new", "contacted", "qualified", "unqualified"].map((s) =>
                  '<option value="' + s + '"' + ((lead?.status || "new") === s ? " selected" : "") + ">" + esc(LEAD_STATUS_META[s].label) + "</option>"
                ).join("") +
              "</select></td>" +
              '<td class="crm-vt-lbl">Number of Employees</td>' +
              '<td class="crm-vt-val"><input name="employees" type="number" min="0" value="' + esc(existingCf.employees ?? "") + '"></td>' +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Rating</td>' +
              '<td class="crm-vt-val"><select name="rating">' +
                ["hot", "warm", "cold"].map((r) =>
                  '<option value="' + r + '"' + ((lead?.rating || "warm") === r ? " selected" : "") + ">" + esc(RATING_META[r].label) + "</option>"
                ).join("") +
              "</select></td>" +
              '<td class="crm-vt-lbl">Secondary Email</td>' +
              '<td class="crm-vt-val"><input name="secondary_email" type="email" value="' + esc(existingCf.secondary_email || "") + '"></td>' +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl"><span class="crm-vt-req">*</span> Assigned To</td>' +
              '<td class="crm-vt-val"><input name="owner_name" value="' + esc(lead?.owner_name || "") + '" placeholder="e.g. Edwin"></td>' +
              '<td class="crm-vt-lbl">Email Opt Out</td>' +
              '<td class="crm-vt-val"><input type="checkbox" name="email_opt_out" class="crm-vt-chk"' + (existingCf.email_opt_out ? " checked" : "") + "></td>" +
            "</tr>" +
          "</tbody></table>" +
        "</section>" +

        // Section 2: Address Details
        '<section class="crm-vt-sec">' +
          '<div class="crm-vt-sec-h">Address Details</div>' +
          '<table class="crm-vt-table"><tbody>' +
            '<tr>' +
              '<td class="crm-vt-lbl">Street</td>' +
              '<td class="crm-vt-val"><textarea name="street" rows="2">' + esc(existingCf.street || "") + "</textarea></td>" +
              '<td class="crm-vt-lbl">PO Box</td>' +
              '<td class="crm-vt-val"><input name="po_box" value="' + esc(existingCf.po_box || "") + '"></td>' +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Postal Code</td>' +
              '<td class="crm-vt-val"><input name="postal_code" value="' + esc(existingCf.postal_code || "") + '"></td>' +
              '<td class="crm-vt-lbl">City</td>' +
              '<td class="crm-vt-val"><input name="city" value="' + esc(existingCf.city || "") + '"></td>' +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Country</td>' +
              '<td class="crm-vt-val"><input name="country" value="' + esc(existingCf.country || "") + '"></td>' +
              '<td class="crm-vt-lbl">State</td>' +
              '<td class="crm-vt-val"><input name="state" value="' + esc(existingCf.state || "") + '"></td>' +
            "</tr>" +
          "</tbody></table>" +
        "</section>" +

        // Section 3: Description Details
        '<section class="crm-vt-sec">' +
          '<div class="crm-vt-sec-h">Description Details</div>' +
          '<table class="crm-vt-table crm-vt-desc-table"><tbody>' +
            '<tr>' +
              '<td class="crm-vt-lbl">Description</td>' +
              '<td class="crm-vt-val" colspan="3"><textarea name="notes" rows="3" placeholder="Key context, needs, timeline...">' + esc(lead?.notes || "") + "</textarea></td>" +
            "</tr>" +
          "</tbody></table>" +
          (cfHtml ? '<div class="crm-vt-cf-wrap"><div class="crm-form-grid">' + cfHtml + "</div></div>" : "") +
        "</section>" +
      "</div></form>";

    openCrmDrawer(isEdit ? "Edit Lead" : "Creating New Lead", html, { wide75: true, customHeader: true });
    setTimeout(() => document.querySelector('#crmLeadForm input[name="first_name"]')?.focus(), 120);
    document.getElementById("crmModalCancel")?.addEventListener("click", closeCrmDrawer);
    document.getElementById("crmLeadForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const firstName = String(fd.get("first_name") || "").trim();
      const lastName = String(fd.get("last_name") || "").trim();
      const fullName = [firstName, lastName].filter(Boolean).join(" ");
      const cfOut = Object.assign(
        {},
        existingCf,
        typeof window.jbCrmReadCustomFieldInputs === "function" ? window.jbCrmReadCustomFieldInputs(ev.target, cfDefs) : {},
        {
          salutation: String(fd.get("salutation") || "").trim(),
          first_name: firstName,
          last_name: lastName,
          mobile_phone: String(fd.get("mobile_phone") || "").trim(),
          fax: String(fd.get("fax") || "").trim(),
          industry: String(fd.get("industry") || "").trim(),
          website: String(fd.get("website") || "").trim(),
          employees: fd.get("employees") ? Number(fd.get("employees")) : "",
          secondary_email: String(fd.get("secondary_email") || "").trim(),
          email_opt_out: fd.get("email_opt_out") === "on",
          street: String(fd.get("street") || "").trim(),
          po_box: String(fd.get("po_box") || "").trim(),
          postal_code: String(fd.get("postal_code") || "").trim(),
          city: String(fd.get("city") || "").trim(),
          country: String(fd.get("country") || "").trim(),
          state: String(fd.get("state") || "").trim(),
        }
      );
      try {
        await crmWrite("crm_save_lead", {
          client: client(),
          id: isEdit ? lead.id : undefined,
          name: fullName,
          company_name: fd.get("company_name"),
          job_title: fd.get("job_title"),
          email: fd.get("email"),
          phone: fd.get("phone"),
          source: fd.get("source"),
          status: fd.get("status"),
          rating: fd.get("rating"),
          estimated_value: fd.get("estimated_value") ? Number(fd.get("estimated_value")) : 0,
          currency: cur,
          owner_name: fd.get("owner_name"),
          notes: fd.get("notes"),
          custom_fields: cfOut,
        });
        closeCrmDrawer();
        notice(isEdit ? "Lead updated." : "Lead created.", true);
        if (typeof render === "function") render();
      } catch (e) { notice(e.message || String(e), false); }
    });
  }

  async function openConvertLeadModal(lead) {
    let contacts = [];
    let pipelines = [];
    try {
      [contacts, pipelines] = await Promise.all([
        crmApi("list_contacts", { client: client(), balances: false }),
        crmApi("crm_list_pipelines", { client: client() }),
      ]);
    } catch {}
    const stages = (pipelines[0]?.stages || []).filter((s) => !s.is_won && !s.is_lost);
    const defaultClose = new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10);
    const html =
      '<form id="crmConvertForm">' +
      '<p style="margin:0 0 12px;font-size:13px;color:#4b5563;">Convert <strong>' + esc(lead.name) + '</strong> into a Company/Contact and optionally create an Opportunity Deal. All lead activities will carry over automatically.</p>' +
      '<div class="crm-form-grid">' +
      '<div class="crm-form-field full"><label>Company / Contact</label><select name="contact_mode" id="crmConvMode">' +
      '<option value="new">Create new Company / Contact</option>' +
      '<option value="existing">Link to existing Company / Contact</option>' +
      "</select></div>" +
      '<div class="crm-form-field full" id="crmConvNewWrap"><label>New Company / Contact name *</label><input name="company_name" value="' + esc(lead.company_name || lead.name) + '"></div>' +
      '<div class="crm-form-field full" id="crmConvExistWrap" style="display:none;"><label>Select existing Company / Contact</label><select name="contact_id">' +
      contacts.map((ct) => '<option value="' + ct.id + '">' + esc(ct.name) + "</option>").join("") +
      "</select></div>" +
      '<div class="crm-form-field full"><label style="display:flex;align-items:center;gap:8px;cursor:pointer;"><input type="checkbox" name="create_deal" id="crmConvCreateDeal" checked style="width:auto;"> Also create a Deal in Sales Pipeline</label></div>' +
      '<div class="crm-form-field" id="crmConvDealNameWrap"><label>Deal name</label><input name="deal_name" value="' + esc((lead.company_name || lead.name) + " - Retainer") + '"></div>' +
      '<div class="crm-form-field" id="crmConvDealAmtWrap"><label>Deal amount (' + esc(lead.currency || currency()) + ')</label><input name="deal_amount" type="number" step="0.01" min="0" value="' + esc(lead.estimated_value || 0) + '"></div>' +
      '<div class="crm-form-field" id="crmConvStageWrap"><label>Initial stage</label><select name="stage_id">' +
      stages.map((st) => '<option value="' + st.id + '">' + esc(st.name) + " (" + st.probability + "%)</option>").join("") +
      "</select></div>" +
      '<div class="crm-form-field" id="crmConvCloseWrap"><label>Expected close date</label><input name="expected_close_date" type="date" value="' + defaultClose + '"></div>' +
      "</div>" +
      '<div class="crm-form-actions">' +
      '<button type="button" class="btn" id="crmModalCancel">Cancel</button>' +
      '<button type="submit" class="btn primary">Convert Lead</button>' +
      "</div></form>";
    openCrudDialog("Convert Lead", html, true);
    document.getElementById("crmModalCancel")?.addEventListener("click", () => closeCrudDialog());
    document.getElementById("crmConvMode")?.addEventListener("change", (ev) => {
      const isExist = ev.target.value === "existing";
      document.getElementById("crmConvNewWrap").style.display = isExist ? "none" : "";
      document.getElementById("crmConvExistWrap").style.display = isExist ? "" : "none";
    });
    document.getElementById("crmConvCreateDeal")?.addEventListener("change", (ev) => {
      const show = ev.target.checked;
      for (const id of ["crmConvDealNameWrap", "crmConvDealAmtWrap", "crmConvStageWrap", "crmConvCloseWrap"]) {
        document.getElementById(id).style.display = show ? "" : "none";
      }
    });
    document.getElementById("crmConvertForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      try {
        const res = await crmWrite("crm_convert_lead", {
          client: client(),
          id: lead.id,
          contact_mode: fd.get("contact_mode"),
          contact_id: fd.get("contact_id") ? Number(fd.get("contact_id")) : undefined,
          company_name: fd.get("company_name"),
          create_deal: fd.get("create_deal") === "on",
          deal_name: fd.get("deal_name"),
          deal_amount: fd.get("deal_amount") ? Number(fd.get("deal_amount")) : 0,
          stage_id: fd.get("stage_id") ? Number(fd.get("stage_id")) : undefined,
          expected_close_date: fd.get("expected_close_date") || undefined,
          owner_name: lead.owner_name || "",
        });
        closeCrudDialog();
        notice("Lead converted successfully!", true);
        if (res.deal_id) openDealDetail(res.deal_id);
        else if (typeof render === "function") render();
      } catch (e) { notice(e.message || String(e), false); }
    });
  }

  function closeCrmDrawer() {
    const drawer = document.getElementById("crmRightDrawer");
    const overlay = document.getElementById("crmRightDrawerOverlay");
    drawer?.classList.remove("open");
    drawer?.setAttribute("aria-hidden", "true");
    overlay?.classList.remove("open");
  }
  function openCrmDrawer(title, contentHtml, opts = {}) {
    let overlay = document.getElementById("crmRightDrawerOverlay");
    let drawer = document.getElementById("crmRightDrawer");
    if (!drawer) {
      document.body.insertAdjacentHTML(
        "beforeend",
        '<div id="crmRightDrawerOverlay" class="crm-drawer-overlay"></div>' +
        '<aside id="crmRightDrawer" class="crm-drawer" role="dialog" aria-modal="true" aria-hidden="true">' +
          '<div class="crm-drawer-head"><h2 id="crmRightDrawerTitle"></h2><button type="button" class="crm-drawer-close" id="crmRightDrawerClose" aria-label="Close">×</button></div>' +
          '<div id="crmRightDrawerContent" style="flex:1 1 auto;min-height:0;display:flex;flex-direction:column;"></div>' +
        '</aside>'
      );
      overlay = document.getElementById("crmRightDrawerOverlay");
      drawer = document.getElementById("crmRightDrawer");
      overlay?.addEventListener("click", closeCrmDrawer);
      document.getElementById("crmRightDrawerClose")?.addEventListener("click", closeCrmDrawer);
      document.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape" && drawer?.classList.contains("open")) closeCrmDrawer();
      });
    }
    drawer.classList.toggle("is-wide-75", Boolean(opts.wide75));
    drawer.classList.toggle("has-custom-head", Boolean(opts.customHeader));
    const titleEl = document.getElementById("crmRightDrawerTitle");
    const contentEl = document.getElementById("crmRightDrawerContent");
    if (titleEl) titleEl.textContent = title;
    if (contentEl) contentEl.innerHTML = contentHtml;
    drawer.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      overlay?.classList.add("open");
      drawer?.classList.add("open");
    });
    return drawer;
  }

  async function openDealModal(deal = null, opts = {}) {
    const cfDefs = typeof window.jbCrmLoadCustomFields === "function" ? await window.jbCrmLoadCustomFields(client(), "deal") : [];
    const cfHtml = typeof window.jbCrmRenderCustomFieldInputs === "function" ? window.jbCrmRenderCustomFieldInputs(cfDefs, deal?.custom_fields || {}) : "";
    const isEdit = Boolean(deal && deal.id);
    let contacts = [];
    let pipelines = [];
    let products = [];
    try {
      [contacts, pipelines, products] = await Promise.all([
        crmApi("list_contacts", { client: client(), balances: false }),
        crmApi("crm_list_pipelines", { client: client() }),
        crmApi("list_products", { client: client() }).catch(() => []),
      ]);
    } catch {}
    if (!Array.isArray(products)) products = [];
    const pipeline = pipelines[0];
    const stages = pipeline?.stages || [];
    const cur = (deal && deal.currency) || currency();
    const defaultContactId = deal?.contact_id || opts.contact_id || "";
    const defaultProductId = deal?.custom_fields?.product_id || opts.product_id || "";
    const defaultClose = deal?.expected_close_date || new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10);

    const html =
      '<form id="crmDealForm" class="crm-drawer-form crm-vt-form">' +
      '<div class="crm-vt-topbar">' +
        '<h2>' + (isEdit ? "Edit Deal" : "Creating New Deal") + "</h2>" +
        '<div class="crm-vt-top-actions">' +
          '<button type="submit" class="crm-vt-save">Save</button>' +
          '<button type="button" class="crm-vt-cancel" id="crmModalCancel">Cancel</button>' +
        "</div>" +
      "</div>" +
      '<div class="crm-drawer-body crm-vt-body">' +
        '<section class="crm-vt-sec">' +
          '<div class="crm-vt-sec-h">Deal Details</div>' +
          '<table class="crm-vt-table"><tbody>' +
            '<tr>' +
              '<td class="crm-vt-lbl"><span class="crm-vt-req">*</span> Deal Name</td>' +
              '<td class="crm-vt-val"><input name="name" required value="' + esc(deal?.name || "") + '" placeholder="e.g. Annual Audit &amp; Tax Advisory 2026"></td>' +
              '<td class="crm-vt-lbl">Product / Service</td>' +
              '<td class="crm-vt-val"><select name="product_id" id="crmDealProductSel"><option value="">— None —</option>' +
                products.map((p) => {
                  const kindLbl = p.kind === "product" ? "Product" : "Service";
                  const priceLbl = p.sales_price != null ? (" · " + cur + " " + Number(p.sales_price).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })) : "";
                  return '<option value="' + p.id + '"' + (String(defaultProductId) === String(p.id) ? " selected" : "") + ">" + esc(p.name) + (p.code ? " [" + esc(p.code) + "]" : "") + " (" + kindLbl + priceLbl + ")</option>";
                }).join("") +
              "</select></td>" +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Company / Contact</td>' +
              '<td class="crm-vt-val"><select name="contact_id"><option value="">— None —</option>' +
                contacts.map((ct) => '<option value="' + ct.id + '"' + (String(defaultContactId) === String(ct.id) ? " selected" : "") + ">" + esc(ct.name) + "</option>").join("") +
              "</select></td>" +
              '<td class="crm-vt-lbl">Stage</td>' +
              '<td class="crm-vt-val"><select name="stage_id">' +
                stages.map((st) => '<option value="' + st.id + '"' + (String(deal?.stage_id || opts.stage_id || stages[0]?.id) === String(st.id) ? " selected" : "") + ">" + esc(st.name) + " (" + st.probability + "%)</option>").join("") +
              "</select></td>" +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Amount</td>' +
              '<td class="crm-vt-val"><div class="crm-vt-money-pair">' +
                '<span class="crm-vt-cur">' + esc(cur === "HKD" ? "HK$" : cur) + "</span>" +
                '<input name="amount" type="number" step="0.01" min="0" value="' + esc(deal?.amount ?? "") + '" placeholder="120000">' +
              "</div></td>" +
              '<td class="crm-vt-lbl">Expected Close Date</td>' +
              '<td class="crm-vt-val"><input name="expected_close_date" type="date" value="' + esc(defaultClose) + '"></td>' +
            "</tr>" +
          "</tbody></table>" +
        "</section>" +
        '<section class="crm-vt-sec">' +
          '<div class="crm-vt-sec-h">Pipeline &amp; Ownership</div>' +
          '<table class="crm-vt-table"><tbody>' +
            '<tr>' +
              '<td class="crm-vt-lbl">Forecast Category</td>' +
              '<td class="crm-vt-val"><select name="forecast_category">' +
                [["pipeline", "Pipeline"], ["best_case", "Best Case"], ["commit", "Commit"], ["closed", "Closed"]].map(([k, lbl]) =>
                  '<option value="' + k + '"' + ((deal?.forecast_category || "pipeline") === k ? " selected" : "") + ">" + esc(lbl) + "</option>"
                ).join("") +
              "</select></td>" +
              '<td class="crm-vt-lbl">Assigned To</td>' +
              '<td class="crm-vt-val"><input name="owner_name" value="' + esc(deal?.owner_name || "") + '" placeholder="e.g. Edwin"></td>' +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Source</td>' +
              '<td class="crm-vt-val"><select name="source">' +
                ["", "Website", "Referral", "WhatsApp", "LinkedIn", "Existing Client", "Partner"].map((s) =>
                  '<option value="' + esc(s) + '"' + ((deal?.source || "") === s ? " selected" : "") + ">" + (s || "— Select source —") + "</option>"
                ).join("") +
              "</select></td>" +
              '<td class="crm-vt-lbl">Next Step</td>' +
              '<td class="crm-vt-val"><input name="next_step" value="' + esc(deal?.next_step || "") + '" placeholder="e.g. Send revised proposal"></td>' +
            "</tr>" +
          "</tbody></table>" +
        "</section>" +
        '<section class="crm-vt-sec">' +
          '<div class="crm-vt-sec-h">Description Details</div>' +
          '<table class="crm-vt-table"><tbody>' +
            '<tr>' +
              '<td class="crm-vt-lbl">Description</td>' +
              '<td class="crm-vt-val" colspan="3"><textarea name="description" rows="3" placeholder="Scope, deliverables, key stakeholders...">' + esc(deal?.description || "") + "</textarea></td>" +
            "</tr>" +
          "</tbody></table>" +
          (cfHtml ? '<div class="crm-vt-cf-wrap"><div class="crm-form-grid">' + cfHtml + "</div></div>" : "") +
        "</section>" +
      "</div></form>";
    openCrmDrawer(isEdit ? "Edit Deal" : "Creating New Deal", html, { wide75: true, customHeader: true });
    setTimeout(() => document.querySelector('#crmDealForm input[name="name"]')?.focus(), 120);
    document.getElementById("crmModalCancel")?.addEventListener("click", closeCrmDrawer);
    let lastAutoProductName = "";
    document.getElementById("crmDealProductSel")?.addEventListener("change", (ev) => {
      const pid = ev.target.value;
      const p = products.find((x) => String(x.id) === String(pid));
      if (!p) return;
      const formEl = document.getElementById("crmDealForm");
      const nameInput = formEl?.querySelector('input[name="name"]');
      const amtInput = formEl?.querySelector('input[name="amount"]');
      if (amtInput && p.sales_price != null) amtInput.value = Number(p.sales_price);
      if (nameInput && (!nameInput.value.trim() || nameInput.value.trim() === lastAutoProductName)) {
        nameInput.value = p.name;
        lastAutoProductName = p.name;
      }
    });
    document.getElementById("crmDealForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const cfValues = typeof window.jbCrmReadCustomFieldInputs === "function" ? window.jbCrmReadCustomFieldInputs(ev.target, cfDefs) : {};
      const selProdId = fd.get("product_id");
      const selProd = selProdId ? products.find((x) => String(x.id) === String(selProdId)) : null;
      if (selProd) {
        cfValues.product_id = selProd.id;
        cfValues.product_name = selProd.name;
      } else {
        delete cfValues.product_id;
        delete cfValues.product_name;
      }
      try {
        await crmWrite("crm_save_deal", {
          client: client(),
          id: isEdit ? deal.id : undefined,
          pipeline_id: pipeline?.id,
          name: fd.get("name"),
          contact_id: fd.get("contact_id") ? Number(fd.get("contact_id")) : null,
          stage_id: Number(fd.get("stage_id")),
          amount: fd.get("amount") ? Number(fd.get("amount")) : 0,
          currency: cur,
          expected_close_date: fd.get("expected_close_date") || null,
          forecast_category: fd.get("forecast_category"),
          owner_name: fd.get("owner_name"),
          source: fd.get("source"),
          next_step: fd.get("next_step"),
          description: fd.get("description"),
          custom_fields: cfValues,
        });
        closeCrmDrawer();
        notice(isEdit ? "Deal updated." : "Deal created.", true);
        if (typeof render === "function") render();
      } catch (e) { notice(e.message || String(e), false); }
    });
  }

  async function openCompanyModal(company = null) {
    const cfDefs = typeof window.jbCrmLoadCustomFields === "function" ? await window.jbCrmLoadCustomFields(client(), "company") : [];
    const cfHtml = typeof window.jbCrmRenderCustomFieldInputs === "function" ? window.jbCrmRenderCustomFieldInputs(cfDefs, company?.custom_fields || {}) : "";
    const isEdit = Boolean(company && company.id);
    const bill = company?.billing_address || {};
    const html =
      '<form id="crmCompanyForm" class="crm-drawer-form crm-vt-form">' +
      '<div class="crm-vt-topbar">' +
        '<h2>' + (isEdit ? "Edit Company" : "Creating New Company") + "</h2>" +
        '<div class="crm-vt-top-actions">' +
          '<button type="submit" class="crm-vt-save">Save</button>' +
          '<button type="button" class="crm-vt-cancel" id="crmModalCancel">Cancel</button>' +
        "</div>" +
      "</div>" +
      '<div class="crm-drawer-body crm-vt-body">' +
        '<section class="crm-vt-sec">' +
          '<div class="crm-vt-sec-h">Company Profile</div>' +
          '<table class="crm-vt-table"><tbody>' +
            '<tr>' +
              '<td class="crm-vt-lbl"><span class="crm-vt-req">*</span> Company Name</td>' +
              '<td class="crm-vt-val"><input name="name" required value="' + esc(company?.name || "") + '" placeholder="e.g. Harbour Logistics Ltd"></td>' +
              '<td class="crm-vt-lbl">Relationship Type</td>' +
              '<td class="crm-vt-val"><select name="type">' +
                [["customer", "Customer"], ["supplier", "Supplier"], ["both", "Customer & Supplier"]].map(([k, lbl]) =>
                  '<option value="' + k + '"' + ((company?.type || "customer") === k ? " selected" : "") + ">" + esc(lbl) + "</option>"
                ).join("") +
              "</select></td>" +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Lifecycle Stage</td>' +
              '<td class="crm-vt-val"><select name="lifecycle_stage">' +
                Object.entries(LIFECYCLE_META).map(([k, v]) =>
                  '<option value="' + k + '"' + ((company?.lifecycle_stage || "lead") === k ? " selected" : "") + ">" + esc(v.label) + "</option>"
                ).join("") +
              "</select></td>" +
              '<td class="crm-vt-lbl">Industry</td>' +
              '<td class="crm-vt-val"><input name="industry" value="' + esc(company?.industry || "") + '" placeholder="e.g. Logistics, Retail, SaaS"></td>' +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Assigned To</td>' +
              '<td class="crm-vt-val"><input name="owner_user_id" value="' + esc(company?.owner_user_id || "") + '" placeholder="e.g. Edwin"></td>' +
              '<td class="crm-vt-lbl">Source</td>' +
              '<td class="crm-vt-val"><select name="source">' +
                ["", "Website", "Referral", "WhatsApp", "LinkedIn", "Cold Outreach", "Event", "Partner"].map((s) =>
                  '<option value="' + esc(s) + '"' + ((company?.source || "") === s ? " selected" : "") + ">" + (s || "— Select source —") + "</option>"
                ).join("") +
              "</select></td>" +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Website</td>' +
              '<td class="crm-vt-val"><input name="website" value="' + esc(company?.website || "") + '" placeholder="https://company.hk"></td>' +
              '<td class="crm-vt-lbl">Business Reg. No.</td>' +
              '<td class="crm-vt-val"><input name="business_reg_number" value="' + esc(company?.business_reg_number || "") + '" placeholder="e.g. 12345678"></td>' +
            "</tr>" +
          "</tbody></table>" +
        "</section>" +
        '<section class="crm-vt-sec">' +
          '<div class="crm-vt-sec-h">Primary Contact</div>' +
          '<table class="crm-vt-table"><tbody>' +
            '<tr>' +
              '<td class="crm-vt-lbl">First Name</td>' +
              '<td class="crm-vt-val"><input name="primary_first" value="' + esc(company?.primary_first || "") + '" placeholder="e.g. Emily"></td>' +
              '<td class="crm-vt-lbl">Last Name</td>' +
              '<td class="crm-vt-val"><input name="primary_last" value="' + esc(company?.primary_last || "") + '" placeholder="e.g. Chan"></td>' +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Email</td>' +
              '<td class="crm-vt-val"><input name="email" type="email" value="' + esc(company?.email || "") + '" placeholder="contact@company.hk"></td>' +
              '<td class="crm-vt-lbl">Phone</td>' +
              '<td class="crm-vt-val"><input name="phone" value="' + esc(company?.phone || "") + '" placeholder="+852 2123 4567"></td>' +
            "</tr>" +
          "</tbody></table>" +
        "</section>" +
        '<section class="crm-vt-sec">' +
          '<div class="crm-vt-sec-h">Address Details</div>' +
          '<table class="crm-vt-table"><tbody>' +
            '<tr>' +
              '<td class="crm-vt-lbl">Street Address</td>' +
              '<td class="crm-vt-val" colspan="3"><input name="billing_street" value="' + esc(bill.street || "") + '" placeholder="Suite 1201, Central Plaza, Wan Chai"></td>' +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">City / District</td>' +
              '<td class="crm-vt-val"><input name="billing_city" value="' + esc(bill.city || "") + '" placeholder="Hong Kong"></td>' +
              '<td class="crm-vt-lbl">Country / Region</td>' +
              '<td class="crm-vt-val"><input name="billing_country" value="' + esc(bill.country || "Hong Kong") + '" placeholder="Hong Kong"></td>' +
            "</tr>" +
          "</tbody></table>" +
        "</section>" +
        '<section class="crm-vt-sec">' +
          '<div class="crm-vt-sec-h">Description Details</div>' +
          '<table class="crm-vt-table"><tbody>' +
            '<tr>' +
              '<td class="crm-vt-lbl">Notes</td>' +
              '<td class="crm-vt-val" colspan="3"><textarea name="notes" rows="3" placeholder="Account background, key contacts, billing preferences...">' + esc(company?.notes || "") + "</textarea></td>" +
            "</tr>" +
          "</tbody></table>" +
          (cfHtml ? '<div class="crm-vt-cf-wrap"><div class="crm-form-grid">' + cfHtml + "</div></div>" : "") +
        "</section>" +
      "</div></form>";

    openCrmDrawer(isEdit ? "Edit Company" : "Creating New Company", html, { wide75: true, customHeader: true });
    setTimeout(() => document.querySelector('#crmCompanyForm input[name="name"]')?.focus(), 120);
    document.getElementById("crmModalCancel")?.addEventListener("click", closeCrmDrawer);
    document.getElementById("crmCompanyForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const name = String(fd.get("name") || "").trim();
      if (!name) { notice("Company name is required.", false); return; }
      try {
        const basePayload = {
          client: client(),
          name,
          type: String(fd.get("type") || "customer"),
          email: String(fd.get("email") || "").trim(),
          phone: String(fd.get("phone") || "").trim(),
          website: String(fd.get("website") || "").trim(),
          business_reg_number: String(fd.get("business_reg_number") || "").trim(),
          primary_first: String(fd.get("primary_first") || "").trim(),
          primary_last: String(fd.get("primary_last") || "").trim(),
          billing_street: String(fd.get("billing_street") || "").trim(),
          billing_city: String(fd.get("billing_city") || "").trim(),
          billing_country: String(fd.get("billing_country") || "").trim(),
          notes: String(fd.get("notes") || "").trim(),
        };
        const saved = isEdit
          ? await crmWrite("update_contact", { ...basePayload, id: company.id })
          : await crmWrite("add_contact", basePayload);
        const contactId = isEdit ? company.id : (saved?.id || saved?.contact?.id);
        if (contactId) {
          await crmWrite("crm_update_contact_crm", {
            client: client(),
            id: Number(contactId),
            lifecycle_stage: String(fd.get("lifecycle_stage") || "lead"),
            industry: String(fd.get("industry") || "").trim(),
            owner_user_id: String(fd.get("owner_user_id") || "").trim(),
            source: String(fd.get("source") || "").trim(),
            website: String(fd.get("website") || "").trim(),
            custom_fields: typeof window.jbCrmReadCustomFieldInputs === "function" ? window.jbCrmReadCustomFieldInputs(ev.target, cfDefs) : {},
          }).catch(() => {});
        }
        closeCrmDrawer();
        notice(isEdit ? "Company updated." : "Company created.", true);
        if (typeof render === "function") render();
      } catch (e) { notice(e.message || String(e), false); }
    });
  }

  async function openActivityModal(opts = {}) {
    const type = opts.type || "task";
    const isTask = type === "task";
    let contacts = [];
    let deals = [];
    let leads = [];
    if (!opts.lead_id && !opts.deal_id && !opts.contact_id) {
      try {
        [contacts, deals, leads] = await Promise.all([
          crmApi("list_contacts", { client: client(), balances: false }),
          crmApi("crm_list_deals", { client: client() }),
          crmApi("crm_list_leads", { client: client() }),
        ]);
      } catch {}
    }
    const actTitle = "Log " + (ACT_META[type]?.label || "Activity");
    const assocSec = (!opts.lead_id && !opts.deal_id && !opts.contact_id)
      ? '<section class="crm-vt-sec">' +
          '<div class="crm-vt-sec-h">Associations</div>' +
          '<table class="crm-vt-table"><tbody>' +
            '<tr>' +
              '<td class="crm-vt-lbl">Company / Contact</td>' +
              '<td class="crm-vt-val"><select name="contact_id"><option value="">— None —</option>' +
                contacts.map((ct) => '<option value="' + ct.id + '">' + esc(ct.name) + "</option>").join("") + "</select></td>" +
              '<td class="crm-vt-lbl">Deal</td>' +
              '<td class="crm-vt-val"><select name="deal_id"><option value="">— None —</option>' +
                deals.map((d) => '<option value="' + d.id + '">' + esc(d.name) + "</option>").join("") + "</select></td>" +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Lead</td>' +
              '<td class="crm-vt-val" colspan="3"><select name="lead_id"><option value="">— None —</option>' +
                leads.map((l) => '<option value="' + l.id + '">' + esc(l.name) + (l.company_name ? " (" + esc(l.company_name) + ")" : "") + "</option>").join("") + "</select></td>" +
            "</tr>" +
          "</tbody></table>" +
        "</section>"
      : "";
    const html =
      '<form id="crmActForm" class="crm-drawer-form crm-vt-form">' +
      '<div class="crm-vt-topbar">' +
        '<h2>' + esc(actTitle) + "</h2>" +
        '<div class="crm-vt-top-actions">' +
          '<button type="submit" class="crm-vt-save">Save</button>' +
          '<button type="button" class="crm-vt-cancel" id="crmModalCancel">Cancel</button>' +
        "</div>" +
      "</div>" +
      '<div class="crm-drawer-body crm-vt-body">' +
        '<section class="crm-vt-sec">' +
          '<div class="crm-vt-sec-h">Activity Details</div>' +
          '<table class="crm-vt-table"><tbody>' +
            '<tr>' +
              '<td class="crm-vt-lbl">Activity Type</td>' +
              '<td class="crm-vt-val"><select name="type">' +
                [["task", "Task"], ["note", "Note"], ["call", "Call"], ["email", "Email"], ["meeting", "Meeting"]].map(([k, lbl]) =>
                  '<option value="' + k + '"' + (type === k ? " selected" : "") + ">" + esc(lbl) + "</option>"
                ).join("") +
              "</select></td>" +
              '<td class="crm-vt-lbl">Priority</td>' +
              '<td class="crm-vt-val"><select name="priority">' +
                [["low", "Low"], ["normal", "Normal"], ["high", "High"]].map(([k, lbl]) =>
                  '<option value="' + k + '"' + ((opts.priority || "normal") === k ? " selected" : "") + ">" + esc(lbl) + "</option>"
                ).join("") +
              "</select></td>" +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl"><span class="crm-vt-req">*</span> Subject</td>' +
              '<td class="crm-vt-val" colspan="3"><input name="subject" required value="' + esc(opts.subject || "") + '" placeholder="e.g. Follow up on Q4 audit proposal"></td>' +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Due Date</td>' +
              '<td class="crm-vt-val"><input name="due_at" type="date" value="' + esc(opts.due_at || (isTask ? today() : "")) + '"></td>' +
              '<td class="crm-vt-lbl">Assigned To</td>' +
              '<td class="crm-vt-val"><input name="owner_name" value="' + esc(opts.owner_name || "") + '" placeholder="e.g. Edwin"></td>' +
            "</tr>" +
            '<tr>' +
              '<td class="crm-vt-lbl">Outcome</td>' +
              '<td class="crm-vt-val" colspan="3"><input name="outcome" value="' + esc(opts.outcome || "") + '" placeholder="e.g. Connected — requested quote"></td>' +
            "</tr>" +
          "</tbody></table>" +
        "</section>" +
        assocSec +
        '<section class="crm-vt-sec">' +
          '<div class="crm-vt-sec-h">Description Details</div>' +
          '<table class="crm-vt-table"><tbody>' +
            '<tr>' +
              '<td class="crm-vt-lbl">Details</td>' +
              '<td class="crm-vt-val" colspan="3"><textarea name="body" rows="4" placeholder="Notes, agenda, summary...">' + esc(opts.body || "") + "</textarea></td>" +
            "</tr>" +
          "</tbody></table>" +
        "</section>" +
      "</div></form>";
    openCrmDrawer(actTitle, html, { wide75: true, customHeader: true });
    setTimeout(() => document.querySelector('#crmActForm input[name="subject"]')?.focus(), 120);
    document.getElementById("crmModalCancel")?.addEventListener("click", closeCrmDrawer);
    document.getElementById("crmActForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      try {
        await crmWrite("crm_save_activity", {
          client: client(),
          type: fd.get("type"),
          subject: fd.get("subject"),
          body: fd.get("body"),
          due_at: fd.get("due_at") || null,
          priority: fd.get("priority"),
          outcome: fd.get("outcome"),
          owner_name: fd.get("owner_name"),
          lead_id: opts.lead_id || (fd.get("lead_id") ? Number(fd.get("lead_id")) : null),
          deal_id: opts.deal_id || (fd.get("deal_id") ? Number(fd.get("deal_id")) : null),
          contact_id: opts.contact_id || (fd.get("contact_id") ? Number(fd.get("contact_id")) : null),
        });
        closeCrmDrawer();
        notice("Activity logged.", true);
        if (typeof render === "function") render();
      } catch (e) { notice(e.message || String(e), false); }
    });
  }

  function openSaveViewModal(objectType, filtersObj, viewMode = "list") {
    const html =
      '<form id="crmSaveViewForm"><div class="crm-form-grid">' +
      '<div class="crm-form-field full"><label>View name *</label><input name="name" required placeholder="e.g. Hot HK Leads"></div>' +
      "</div>" +
      '<div class="crm-form-actions">' +
      '<button type="button" class="btn" id="crmModalCancel">Cancel</button>' +
      '<button type="submit" class="btn primary">Save view</button>' +
      "</div></form>";
    openCrudDialog("Save custom view", html);
    document.getElementById("crmModalCancel")?.addEventListener("click", () => closeCrudDialog());
    document.getElementById("crmSaveViewForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      try {
        await crmWrite("crm_save_view", {
          client: client(),
          object_type: objectType,
          name: fd.get("name"),
          filters_json: JSON.stringify(filtersObj || {}),
          view_mode: viewMode,
        });
        closeCrudDialog();
        notice("View saved.", true);
        if (typeof render === "function") render();
      } catch (e) { notice(e.message || String(e), false); }
    });
  }

  // -------------------- Shared Record Sub-Components --------------------
  const QA_ICONS = {
    note: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/></svg>',
    email: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 7L2 7"/></svg>',
    call: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
    task: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
    meeting: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  };

  function renderQuickActions(ctx) {
    const attrs = (t) =>
      'data-crm-qa="' + t + '"' +
      (ctx.lead_id ? ' data-lead-id="' + ctx.lead_id + '"' : "") +
      (ctx.deal_id ? ' data-deal-id="' + ctx.deal_id + '"' : "") +
      (ctx.contact_id ? ' data-contact-id="' + ctx.contact_id + '"' : "");
    return '<div class="crm-quick-actions">' +
      [["note", "Note"], ["email", "Email"], ["call", "Call"], ["task", "Task"], ["meeting", "Meeting"]].map(([k, lbl]) =>
        '<button type="button" class="crm-qa-btn" ' + attrs(k) + '><span class="crm-qa-circle">' + QA_ICONS[k] + "</span><span>" + esc(lbl) + "</span></button>"
      ).join("") +
      "</div>";
  }

  function renderActivityComposer(ctx, activeType = "note") {
    return '<form class="crm-composer" data-crm-composer="1"' +
      (ctx.lead_id ? ' data-lead-id="' + ctx.lead_id + '"' : "") +
      (ctx.deal_id ? ' data-deal-id="' + ctx.deal_id + '"' : "") +
      (ctx.contact_id ? ' data-contact-id="' + ctx.contact_id + '"' : "") + ">" +
      '<div class="crm-composer-types">' +
      [["note", "Note"], ["call", "Call"], ["email", "Email"], ["meeting", "Meeting"], ["task", "Task"]].map(([k, lbl]) =>
        '<button type="button" class="crm-composer-type' + (activeType === k ? " on" : "") + '" data-crm-comp-type="' + k + '">' + esc(lbl) + "</button>"
      ).join("") +
      '<input type="hidden" name="type" value="' + esc(activeType) + '">' +
      "</div>" +
      '<div class="crm-composer-grid">' +
      '<input name="subject" placeholder="Subject (e.g. Discovery call notes)" required>' +
      '<input name="due_at" type="date" title="Due date (optional)" value="' + (activeType === "task" ? today() : "") + '">' +
      "</div>" +
      '<textarea name="body" placeholder="Write a note, call summary, or task details..."></textarea>' +
      '<div style="display:flex;justify-content:flex-end;margin-top:8px;">' +
      '<button type="submit" class="btn primary">Log activity</button>' +
      "</div></form>";
  }

  function renderTimeline(items, filter = "all") {
    const filtered = (items || []).filter((it) => {
      if (filter === "all") return true;
      if (filter === "docs") return ["quote", "invoice", "bill"].includes(it.kind);
      return it.subtype === filter || it.kind === filter;
    });
    if (!filtered.length) {
      return '<div class="crm-assoc-empty" style="padding:18px 8px;text-align:center;">No timeline items yet. Log a note, call, email, meeting, or task above.</div>';
    }
    return '<div class="crm-timeline">' + filtered.map((it) => {
      const iconCls = it.subtype || it.kind || "note";
      const iconText = (ACT_META[iconCls]?.short) || (it.kind === "quote" ? "Q" : it.kind === "invoice" ? "I" : it.kind === "bill" ? "B" : "S");
      const isTask = it.kind === "activity" && it.subtype === "task";
      return '<div class="crm-tl-item">' +
        '<span class="crm-tl-icon ' + esc(iconCls) + '">' + esc(iconText) + "</span>" +
        '<div class="crm-tl-body">' +
        '<div class="crm-tl-head">' +
        '<span class="crm-tl-title">' +
        (isTask ? '<input type="checkbox" data-crm-act-toggle="' + it.id + '"' + (it.is_done ? " checked" : "") + ' style="margin-right:6px;cursor:pointer;">' : "") +
        '<span style="' + (it.is_done ? "text-decoration:line-through;opacity:.65;" : "") + '">' + esc(it.title) + "</span></span>" +
        '<span class="crm-tl-time">' + esc(fmtDateTime(it.timestamp)) + "</span>" +
        "</div>" +
        (it.body ? '<div class="crm-tl-text">' + esc(it.body) + "</div>" : "") +
        '<div class="crm-tl-meta">' +
        (it.subtype ? pill(ACT_META[it.subtype]?.label || it.subtype, ACT_META[it.subtype]?.tone || "gray") : "") +
        (it.due_at ? '<span class="' + (!it.is_done && String(it.due_at).slice(0, 10) < today() ? "crm-overdue" : "") + '">Due ' + esc(fmtDate(it.due_at)) + "</span>" : "") +
        (it.outcome ? "<span>Outcome: " + esc(it.outcome) + "</span>" : "") +
        (it.owner_name ? "<span>Owner: " + esc(it.owner_name) + "</span>" : "") +
        (it.kind === "activity" ? '<button type="button" class="crm-link" style="font-size:11.5px;color:#dc2626;" data-crm-act-del="' + it.id + '">Delete</button>' : "") +
        "</div></div></div>";
    }).join("") + "</div>";
  }

  // ==================== 1. CRM OVERVIEW ====================
  async function renderCrmOverview(cid) {
    const remStripHtml = typeof window.jbCrmRenderReminderStripHtml === "function" ? await window.jbCrmRenderReminderStripHtml(cid) : "";
    const data = await crmApi("crm_overview", {
      client: cid,
      date_range: state.overview.date_range,
      owner: state.overview.owner,
    });
    const k = data.kpis || {};
    const cur = data.currency || currency(cid);
    const maxStageAmt = Math.max(1, ...(data.deals_by_stage || []).map((s) => Number(s.amount || 0)));
    const maxFcAmt = Math.max(1, ...(data.forecast_breakdown || []).map((f) => Number(f.amount || 0)));
    const maxSrcCnt = Math.max(1, ...(data.leads_by_source || []).map((s) => Number(s.count || 0)));

    const hr = new Date().getHours();
    const rawUser = (document.querySelector("#profileToggle .profile-name")?.textContent || "").trim();
    const userName = rawUser && !/^(account|帳戶)$/i.test(rawUser) ? rawUser : "";
    const greetWord = hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
    const greetingTitle = userName ? (greetWord + ", " + userName) : greetWord;
    const fmtCrmStatMoney = (val) => {
      const n = Number(val || 0);
      const abs = Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const sign = n < 0 ? "-" : "";
      return '<span class="ov-stat-cur">' + esc(cur || "HKD") + "</span>" + sign + abs;
    };

    const ovBodyHtml =
      // Task Reminders Strip
      remStripHtml +
      // Editorial Hero Header: Greeting (left) + 4 Inline KPIs (right)
      '<div class="ov-hero-header">' +
      '<div class="ov-hero-greet"><h1>' + esc(greetingTitle) + "</h1></div>" +
      '<div class="ov-hero-stats">' +
      '<button type="button" class="ov-hero-stat" data-jump="crm_deals"><span class="ov-hero-stat-val">' + fmtCrmStatMoney(k.open_pipeline_total) + '</span><span class="ov-hero-stat-lbl">Open Pipeline</span></button>' +
      '<button type="button" class="ov-hero-stat" data-jump="crm_deals"><span class="ov-hero-stat-val">' + fmtCrmStatMoney(k.weighted_pipeline_total) + '</span><span class="ov-hero-stat-lbl">Weighted Pipeline</span></button>' +
      '<button type="button" class="ov-hero-stat" data-jump="crm_leads"><span class="ov-hero-stat-val">' + Number(k.active_leads || 0).toLocaleString() + '</span><span class="ov-hero-stat-lbl">Active Leads</span></button>' +
      '<button type="button" class="ov-hero-stat' + ((k.overdue_tasks || 0) > 0 ? " is-neg" : "") + '" data-jump="crm_activities"><span class="ov-hero-stat-val">' + Number(k.overdue_tasks || 0).toLocaleString() + '</span><span class="ov-hero-stat-lbl">Overdue Tasks</span></button>' +
      "</div></div>" +

      // Row 1: Deals by Stage Funnel + Forecast Breakdown
      '<div class="crm-dash-grid">' +
      '<section class="crm-card"><div class="crm-card-head"><h2>Deals by Stage</h2><button type="button" class="crm-link" id="crmOvGotoDeals">View pipeline</button></div>' +
      '<div class="crm-bar-list">' +
      (data.deals_by_stage || []).map((st) => {
        const pct = Math.round((Number(st.amount || 0) / maxStageAmt) * 100);
        return '<div class="crm-bar-row">' +
          '<div class="crm-bar-meta"><span class="crm-bar-name"><span class="crm-bar-dot" style="background:' + esc(st.color) + '"></span>' + esc(st.name) + " (" + st.count + ')</span><span class="crm-bar-val">' + money(st.amount, cur) + "</span></div>" +
          '<div class="crm-bar-track"><div class="crm-bar-fill" style="width:' + pct + '%;background:' + esc(st.color) + '"></div></div>' +
          "</div>";
      }).join("") +
      "</div></section>" +

      '<section class="crm-card"><div class="crm-card-head"><h2>Forecast Breakdown</h2><span class="crm-card-sub">By forecast category</span></div>' +
      '<div class="crm-bar-list">' +
      (data.forecast_breakdown || []).map((fc) => {
        const pct = Math.round((Number(fc.amount || 0) / maxFcAmt) * 100);
        return '<div class="crm-bar-row">' +
          '<div class="crm-bar-meta"><span class="crm-bar-name"><span class="crm-bar-dot" style="background:' + esc(fc.color) + '"></span>' + esc(fc.label) + " (" + fc.count + ')</span><span class="crm-bar-val">' + money(fc.amount, cur) + "</span></div>" +
          '<div class="crm-bar-track"><div class="crm-bar-fill" style="width:' + pct + '%;background:' + esc(fc.color) + '"></div></div>' +
          "</div>";
      }).join("") +
      "</div></section>" +
      "</div>" +

      // Row 2: Leads by Source + Upcoming Closes + Overdue Tasks
      '<div class="crm-dash-grid-3">' +
      '<section class="crm-card"><div class="crm-card-head"><h3>Leads by Source</h3><button type="button" class="crm-link" id="crmOvGotoLeads">All leads</button></div>' +
      ((data.leads_by_source || []).length
        ? '<div class="crm-bar-list">' + data.leads_by_source.map((s) => {
            const pct = Math.round((Number(s.count || 0) / maxSrcCnt) * 100);
            return '<div class="crm-bar-row">' +
              '<div class="crm-bar-meta"><span class="crm-bar-name">' + esc(s.source) + '</span><span class="crm-bar-val">' + s.count + "</span></div>" +
              '<div class="crm-bar-track"><div class="crm-bar-fill" style="width:' + pct + '%;background:#1f6f5c"></div></div></div>';
          }).join("") + "</div>"
        : '<div class="crm-assoc-empty">No leads recorded yet.</div>') +
      "</section>" +

      '<section class="crm-card"><div class="crm-card-head"><h3>Upcoming Closes</h3><span class="crm-card-sub">Next open deals</span></div>' +
      ((data.upcoming_closes || []).length
        ? '<div class="crm-mini-list">' + data.upcoming_closes.map((d) => {
            const isOver = d.expected_close_date && String(d.expected_close_date).slice(0, 10) < today();
            return '<div class="crm-mini-row"><div class="crm-mini-main">' +
              '<button type="button" class="crm-mini-title" data-crm-open-deal="' + d.id + '">' + esc(d.name) + "</button>" +
              '<div class="crm-mini-sub">' + esc(d.contact_name || "No company") + " · " + esc(d.stage_name) + "</div>" +
              '</div><div class="crm-mini-right">' + money(d.amount, d.currency || cur) +
              '<div class="crm-mini-sub ' + (isOver ? "crm-overdue" : "") + '">' + esc(fmtDate(d.expected_close_date)) + "</div></div></div>";
          }).join("") + "</div>"
        : '<div class="crm-assoc-empty">No upcoming open deals.</div>') +
      "</section>" +

      '<section class="crm-card"><div class="crm-card-head"><h3>Overdue Tasks</h3><button type="button" class="crm-link" id="crmOvGotoActs">All activities</button></div>' +
      ((data.overdue_task_items || []).length
        ? '<div class="crm-mini-list">' + data.overdue_task_items.map((t) =>
            '<div class="crm-mini-row"><div class="crm-mini-main">' +
            '<label style="display:flex;align-items:center;gap:7px;cursor:pointer;font-weight:600;"><input type="checkbox" data-crm-act-toggle="' + t.id + '"><span>' + esc(t.subject) + "</span></label>" +
            '<div class="crm-mini-sub">' + esc(t.owner_name || "Unassigned") + "</div>" +
            '</div><div class="crm-mini-right crm-overdue">' + esc(fmtDate(t.due_at)) + "</div></div>"
          ).join("") + "</div>"
        : '<div class="crm-assoc-empty">All caught up! No overdue tasks.</div>') +
      "</section>" +
      "</div>";

    document.getElementById("main").innerHTML = '<div class="ios-sales ios-accounting">' +
      (window.jbPdShell
        ? window.jbPdShell.render({
            parent: "CRM",
            title: "Overview",
            bodyHtml: ovBodyHtml,
          })
        : '<div class="ios-title-row"><div><h1>CRM Overview</h1></div></div>' + ovBodyHtml) +
      "</div>";
    if (window.jbPdShell) window.jbPdShell.wire(() => render());
    if (typeof window.jbCrmBindReminderStripEvents === "function") window.jbCrmBindReminderStripEvents(document.getElementById("main"), cid, () => renderCrmOverview(cid));
    document.getElementById("crmOvNewLead")?.addEventListener("click", () => openLeadModal());
    document.getElementById("crmOvNewDeal")?.addEventListener("click", () => openDealModal());
    document.getElementById("crmOvGotoDeals")?.addEventListener("click", () => selectTab("crm_deals", "crm_deals"));
    document.getElementById("crmOvGotoLeads")?.addEventListener("click", () => selectTab("crm_leads", "crm_leads"));
    document.getElementById("crmOvGotoActs")?.addEventListener("click", () => selectTab("crm_activities", "crm_activities"));
  }

  // ==================== 2. LEADS INDEX ====================
  async function renderLeadsIndex(cid) {
    const [allLeads, savedViews] = await Promise.all([
      crmApi("crm_list_leads", { client: cid }),
      crmApi("crm_list_saved_views", { client: cid, object_type: "leads" }).catch(() => []),
    ]);

    const sources = [...new Set(allLeads.map((l) => l.source).filter(Boolean))].sort();
    const owners = [...new Set(allLeads.map((l) => l.owner_name).filter(Boolean))].sort();

    let rows = allLeads.slice();
    if (state.leads.tab !== "all") rows = rows.filter((l) => l.status === state.leads.tab);
    if (state.leads.status) rows = rows.filter((l) => l.status === state.leads.status);
    if (state.leads.source) rows = rows.filter((l) => l.source === state.leads.source);
    if (state.leads.rating) rows = rows.filter((l) => l.rating === state.leads.rating);
    if (state.leads.owner) rows = rows.filter((l) => l.owner_name === state.leads.owner);
    if (state.leads.search) {
      const q = state.leads.search.toLowerCase().trim();
      rows = rows.filter((l) => [l.name, l.company_name, l.email, l.phone, l.source, l.owner_name].some((v) => String(v || "").toLowerCase().includes(q)));
    }

    const sk = state.leads.sortKey;
    const sdir = state.leads.sortDir === "asc" ? 1 : -1;
    rows.sort((a, b) => {
      if (sk === "estimated_value") return (Number(a.estimated_value || 0) - Number(b.estimated_value || 0)) * sdir;
      return String(a[sk] || "").localeCompare(String(b[sk] || "")) * sdir;
    });

    const sortTh = (key, label, num = false) =>
      '<th class="' + (num ? "num" : "") + '"><button type="button" class="crm-link" style="color:inherit;font-weight:700;" data-crm-lead-sort="' + key + '">' +
      esc(label) + (sk === key ? (sdir === 1 ? " ↑" : " ↓") : "") + "</button></th>";

    const hasFilters = Boolean(state.leads.search || state.leads.status || state.leads.source || state.leads.rating || state.leads.owner);
    const selCount = state.leads.selected.size;

    const leadViewsHtml =
      '<div class="crm-views-bar" style="margin-bottom:0;">' +
      [["all", "All leads"], ["new", "New"], ["contacted", "Contacted"], ["qualified", "Qualified"], ["converted", "Converted"]].map(([k, lbl]) =>
        '<button type="button" class="crm-view-tab' + (!state.leads.savedViewId && state.leads.tab === k ? " on" : "") + '" data-crm-lead-tab="' + k + '">' + esc(lbl) + "</button>"
      ).join("") +
      savedViews.map((v) =>
        '<button type="button" class="crm-view-tab' + (state.leads.savedViewId === v.id ? " on" : "") + '" data-crm-lead-sv="' + v.id + '">' + esc(v.name) +
        '<span class="crm-view-del" data-crm-del-sv="' + v.id + '" title="Delete view">&times;</span></button>'
      ).join("") +
      '<button type="button" class="crm-view-add" id="crmLeadsSaveView">+ Save view</button>' +
      "</div>";
    const leadFiltersHtml =
      '<select class="crm-filter-pill' + (state.leads.status ? " active" : "") + '" id="crmLeadsFStatus"><option value="">Status</option>' +
      ["new", "contacted", "qualified", "unqualified", "converted"].map((s) => '<option value="' + s + '"' + (state.leads.status === s ? " selected" : "") + ">" + esc(LEAD_STATUS_META[s].label) + "</option>").join("") + "</select>" +
      '<select class="crm-filter-pill' + (state.leads.rating ? " active" : "") + '" id="crmLeadsFRating"><option value="">Rating</option>' +
      ["hot", "warm", "cold"].map((r) => '<option value="' + r + '"' + (state.leads.rating === r ? " selected" : "") + ">" + esc(RATING_META[r].label) + "</option>").join("") + "</select>" +
      '<select class="crm-filter-pill' + (state.leads.source ? " active" : "") + '" id="crmLeadsFSource"><option value="">Source</option>' +
      sources.map((s) => '<option value="' + esc(s) + '"' + (state.leads.source === s ? " selected" : "") + ">" + esc(s) + "</option>").join("") + "</select>" +
      '<select class="crm-filter-pill' + (state.leads.owner ? " active" : "") + '" id="crmLeadsFOwner"><option value="">Owner</option>' +
      owners.map((o) => '<option value="' + esc(o) + '"' + (state.leads.owner === o ? " selected" : "") + ">" + esc(o) + "</option>").join("") + "</select>" +
      (hasFilters ? '<button type="button" class="pd-outline-btn" id="crmLeadsClear">Clear</button>' : "");
    const leadMoreHtml =
      '<div class="ios-popover ios-inv-new">' +
      '<button type="button" class="pd-outline-icon-btn" id="crmLeadsMoreBtn" aria-haspopup="menu" aria-expanded="false" aria-label="More actions">⋯</button>' +
      '<div class="ios-popover-menu" id="crmLeadsMoreMenu" hidden>' +
      '<button type="button" id="crmLeadsImport">Import CSV</button>' +
      '<button type="button" id="crmLeadsCsv">Export CSV</button>' +
      "</div></div>";
    const leadBodyHtml =
      // Sliding Bulk Selection Bar
      '<div class="crm-selection-bar' + (selCount ? " is-open" : "") + '" id="crmLeadsSelBar" aria-hidden="' + (selCount ? "false" : "true") + '">' +
      '<span class="crm-sel-count" id="crmLeadsSelCount">' + selCount + (selCount === 1 ? " lead selected" : " leads selected") + "</span>" +
      '<button type="button" class="crm-sel-btn" id="crmLeadsSelAssign">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>' +
      "<span>Assign</span></button>" +
      '<button type="button" class="crm-sel-btn" id="crmLeadsSelEdit">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>' +
      "<span>Edit</span></button>" +
      '<button type="button" class="crm-sel-btn" id="crmLeadsSelDelete">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>' +
      "<span>Delete</span></button>" +
      '<button type="button" class="crm-sel-btn" id="crmLeadsSelTasks">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>' +
      "<span>Create tasks</span></button>" +
      '<button type="button" class="crm-sel-btn" id="crmLeadsSelMore" aria-haspopup="menu" aria-expanded="false">' +
      "<span>More</span>" +
      '<svg viewBox="0 0 24 24" fill="currentColor" style="width:12px;height:12px;"><path d="M7 10l5 5 5-5z"/></svg></button>' +
      '<button type="button" class="crm-sel-close" id="crmLeadsSelClose" title="Clear selection" aria-label="Clear selection">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>' +
      "</div>" +

      // Spreadsheet Grid Table
      '<div class="crm-grid-wrap"><table class="crm-grid-table"><thead><tr>' +
      '<th class="crm-chk-col"><input type="checkbox" id="crmLeadsCheckAll" aria-label="Select all"' + (rows.length && rows.every((r) => state.leads.selected.has(r.id)) ? " checked" : "") + "></th>" +
      sortTh("name", "Lead") +
      sortTh("company_name", "Company") +
      "<th>Email</th><th>Phone</th>" +
      sortTh("status", "Status") +
      sortTh("rating", "Rating") +
      sortTh("source", "Source") +
      sortTh("estimated_value", "Est. Value", true) +
      sortTh("owner_name", "Owner") +
      sortTh("created_at", "Created") +
      "</tr></thead><tbody>" +
      (rows.length
        ? rows.map((l) => {
            const pencilBtn = (field, label) =>
              '<button type="button" class="crm-inline-edit-btn" data-lead-edit-id="' + l.id + '" data-lead-edit-field="' + field + '" data-lead-edit-label="' + esc(label) + '" title="Edit ' + esc(label.toLowerCase()) + '" aria-label="Edit ' + esc(label.toLowerCase()) + '">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg></button>';
            const emailHtml = l.email
              ? '<a class="crm-chip-email" href="mailto:' + esc(l.email) + '">' + esc(l.email) + "</a>"
              : '<span class="crm-cell-empty">—</span>';
            const phoneHtml = l.phone
              ? '<a class="crm-cell-phone" href="tel:' + esc(l.phone) + '">' + esc(l.phone) + "</a>"
              : '<span class="crm-cell-empty">—</span>';
            return "<tr>" +
              '<td class="crm-chk-col"><input type="checkbox" data-crm-lead-chk="' + l.id + '"' + (state.leads.selected.has(l.id) ? " checked" : "") + "></td>" +
              '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val"><button type="button" class="crm-cell-name" data-crm-open-lead="' + l.id + '">' + esc(l.name) + "</button></span>" + pencilBtn("name", "Lead name") + "</div></td>" +
              '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val">' + (l.company_name ? esc(l.company_name) : '<span class="crm-cell-empty">—</span>') + "</span>" + pencilBtn("company_name", "Company") + "</div></td>" +
              '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val">' + emailHtml + "</span>" + pencilBtn("email", "Email") + "</div></td>" +
              '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val">' + phoneHtml + "</span>" + pencilBtn("phone", "Phone") + "</div></td>" +
              '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val">' + statusBadge(l.status) + "</span>" + pencilBtn("status", "Status") + "</div></td>" +
              '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val">' + ratingBadge(l.rating) + "</span>" + pencilBtn("rating", "Rating") + "</div></td>" +
              '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val">' + (l.source ? esc(l.source) : '<span class="crm-cell-empty">—</span>') + "</span>" + pencilBtn("source", "Source") + "</div></td>" +
              '<td class="crm-inline-cell num"><div class="crm-inline-cell-inner"><span class="crm-inline-val" style="margin-left:auto;">' + money(l.estimated_value, l.currency || currency(cid)) + "</span>" + pencilBtn("estimated_value", "Est. Value") + "</div></td>" +
              '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val">' + (l.owner_name ? esc(l.owner_name) : '<span class="crm-cell-empty">—</span>') + "</span>" + pencilBtn("owner_name", "Owner") + "</div></td>" +
              "<td>" + esc(fmtDate(l.created_at)) + "</td>" +
              "</tr>";
          }).join("")
        : '<tr><td colspan="11" style="text-align:center;padding:34px 16px;color:#6b7280;">No leads match your filters. Click <strong>+ Lead</strong> to capture your first prospect.</td></tr>') +
      "</tbody></table></div>";

    document.getElementById("main").innerHTML = '<div class="ios-sales">' + window.jbPdShell.render({
      parent: "CRM",
      parentJump: "crm_overview",
      title: "Leads",
      searchId: "crmLeadsSearch",
      searchPlaceholder: "Search Leads",
      searchValue: state.leads.search || "",
      splitBtn: {
        label: "+ Lead",
        attrs: 'id="crmLeadsNew"',
        menuItems: [
          { label: "New lead", attrs: 'id="crmLeadsNewMenu"' },
          { label: "Import CSV", attrs: 'id="crmLeadsImportMenu"' },
          { label: "Export CSV", attrs: 'id="crmLeadsCsvMenu"' },
        ],
      },
      countText: rows.length + (rows.length === 1 ? " lead" : " leads"),
      refreshId: "crmLeadsRefresh",
      filterHtml: leadFiltersHtml,
      moreHtml: leadMoreHtml,
      condBarHtml: leadViewsHtml,
      bodyHtml: leadBodyHtml,
    }) + "</div>";
    window.jbPdShell.wire(() => render());
    document.getElementById("crmLeadsNewMenu")?.addEventListener("click", () => document.getElementById("crmLeadsNew")?.click());
    document.getElementById("crmLeadsImportMenu")?.addEventListener("click", () => document.getElementById("crmLeadsImport")?.click());
    document.getElementById("crmLeadsCsvMenu")?.addEventListener("click", () => document.getElementById("crmLeadsCsv")?.click());

    const leadMap = new Map(allLeads.map((l) => [l.id, l]));
    let activeLeadPop = null;
    let activeLeadCell = null;
    let activeLeadMenu = null;
    let activeLeadMenuBtn = null;
    function closeLeadInline() {
      if (activeLeadPop) { activeLeadPop.remove(); activeLeadPop = null; }
      if (activeLeadCell) { activeLeadCell.classList.remove("is-editing"); activeLeadCell = null; }
    }
    function closeLeadMenu() {
      if (activeLeadMenu) { activeLeadMenu.remove(); activeLeadMenu = null; }
      if (activeLeadMenuBtn) { activeLeadMenuBtn.setAttribute("aria-expanded", "false"); activeLeadMenuBtn = null; }
    }
    function buildLeadPayload(l, overrides) {
      return {
        client: cid,
        id: l.id,
        name: l.name,
        company_name: l.company_name || "",
        job_title: l.job_title || "",
        email: l.email || "",
        phone: l.phone || "",
        source: l.source || "",
        status: l.status || "new",
        rating: l.rating || "warm",
        owner_name: l.owner_name || "",
        estimated_value: Number(l.estimated_value || 0),
        currency: l.currency || currency(cid),
        notes: l.notes || "",
        ...overrides,
      };
    }
    function openLeadInlineEditor(btn) {
      closeLeadInline();
      closeLeadMenu();
      const id = Number(btn.getAttribute("data-lead-edit-id"));
      const field = btn.getAttribute("data-lead-edit-field");
      const label = btn.getAttribute("data-lead-edit-label") || field;
      const l = leadMap.get(id);
      if (!l) return;
      const td = btn.closest("td.crm-inline-cell");
      if (!td) return;
      activeLeadCell = td;
      td.classList.add("is-editing");

      const currentVal = field === "estimated_value" ? String(Number(l.estimated_value || 0)) : (l[field] ?? "");
      let inputHtml;
      if (field === "status") {
        inputHtml = '<select class="crm-inline-pop-input" id="crmLeadInlineInput">' +
          ["new", "contacted", "qualified", "unqualified", "converted"].map((s) =>
            '<option value="' + s + '"' + (currentVal === s ? " selected" : "") + ">" + esc(LEAD_STATUS_META[s].label) + "</option>"
          ).join("") + "</select>";
      } else if (field === "rating") {
        inputHtml = '<select class="crm-inline-pop-input" id="crmLeadInlineInput">' +
          ["hot", "warm", "cold"].map((r) =>
            '<option value="' + r + '"' + (currentVal === r ? " selected" : "") + ">" + esc(RATING_META[r].label) + "</option>"
          ).join("") + "</select>";
      } else {
        const itype = field === "email" ? "email" : (field === "estimated_value" ? "number" : "text");
        inputHtml = '<input class="crm-inline-pop-input" id="crmLeadInlineInput" type="' + itype + '"' + (itype === "number" ? ' step="0.01"' : "") + ' value="' + esc(currentVal) + '">';
      }

      const pop = document.createElement("div");
      pop.className = "crm-inline-popover";
      pop.innerHTML =
        '<div class="crm-inline-pop-body">' +
        '<label class="crm-inline-pop-label" for="crmLeadInlineInput">Edit ' + esc(label.toLowerCase()) + "</label>" +
        inputHtml +
        "</div>" +
        '<div class="crm-inline-pop-foot">' +
        '<button type="button" class="crm-inline-pop-cancel" id="crmLeadInlineCancel">Cancel</button>' +
        '<button type="button" class="crm-inline-pop-save" id="crmLeadInlineSave">Save</button>' +
        "</div>";
      document.body.appendChild(pop);
      activeLeadPop = pop;

      const rect = td.getBoundingClientRect();
      const popW = pop.offsetWidth || 300;
      const left = Math.min(Math.max(8, rect.left), window.innerWidth - popW - 8);
      const top = (window.innerHeight - rect.bottom) < 150 ? Math.max(8, rect.top - pop.offsetHeight - 4) : rect.bottom + 2;
      pop.style.left = left + "px";
      pop.style.top = top + "px";

      const inp = pop.querySelector("#crmLeadInlineInput");
      if (inp) { inp.focus(); if (inp.select) inp.select(); }

      const saveBtn = pop.querySelector("#crmLeadInlineSave");
      async function commitLeadSave() {
        const raw = String(inp?.value || "").trim();
        if (field === "name" && !raw) {
          notice("Lead name is required.", false);
          inp?.focus();
          return;
        }
        const val = field === "estimated_value" ? (Number(raw) || 0) : raw;
        saveBtn.disabled = true;
        try {
          await crmWrite("crm_save_lead", buildLeadPayload(l, { [field]: val }));
          closeLeadInline();
          notice(label + " updated.", true);
          render();
        } catch (e) {
          saveBtn.disabled = false;
          notice(e.message || String(e), false);
        }
      }
      pop.querySelector("#crmLeadInlineCancel")?.addEventListener("click", closeLeadInline);
      saveBtn?.addEventListener("click", commitLeadSave);
      inp?.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") { ev.preventDefault(); commitLeadSave(); }
        else if (ev.key === "Escape") { ev.preventDefault(); closeLeadInline(); }
      });
      setTimeout(() => {
        function onDoc(ev) {
          if (!activeLeadPop) { document.removeEventListener("mousedown", onDoc); return; }
          if (ev.target.closest(".crm-inline-popover") || ev.target.closest("[data-lead-edit-id]")) return;
          closeLeadInline();
          document.removeEventListener("mousedown", onDoc);
        }
        document.addEventListener("mousedown", onDoc);
      }, 0);
    }
    document.querySelectorAll("[data-lead-edit-id]").forEach((btn) => {
      btn.addEventListener("click", (ev) => { ev.stopPropagation(); openLeadInlineEditor(btn); });
    });

    const moreBtn = document.getElementById("crmLeadsMoreBtn");
    const moreMenu = document.getElementById("crmLeadsMoreMenu");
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
    if (!window.__crmLeadsMoreOutsideClick) {
      window.__crmLeadsMoreOutsideClick = true;
      document.addEventListener("click", (ev) => {
        const m = document.getElementById("crmLeadsMoreMenu");
        const t = document.getElementById("crmLeadsMoreBtn");
        if (!m || m.hidden || ev.target.closest("#crmLeadsMoreMenu, #crmLeadsMoreBtn")) return;
        m.hidden = true;
        t?.setAttribute("aria-expanded", "false");
      });
    }
    document.getElementById("crmLeadsNew")?.addEventListener("click", () => openLeadModal());
    document.getElementById("crmLeadsImport")?.addEventListener("click", () => window.jbCrmOpenImportModal && window.jbCrmOpenImportModal("lead", cid, () => renderLeadsIndex(cid)));
    document.getElementById("crmLeadsCsv")?.addEventListener("click", () => {
      exportCsv("crm-leads.csv",
        ["Name", "Company", "Title", "Email", "Phone", "Status", "Rating", "Source", "Estimated Value", "Currency", "Owner", "Created"],
        rows.map((l) => [l.name, l.company_name, l.job_title, l.email, l.phone, l.status, l.rating, l.source, l.estimated_value, l.currency, l.owner_name, fmtDate(l.created_at)])
      );
    });
    document.getElementById("crmLeadsSaveView")?.addEventListener("click", () => {
      openSaveViewModal("leads", { tab: state.leads.tab, status: state.leads.status, rating: state.leads.rating, source: state.leads.source, owner: state.leads.owner }, "list");
    });
    document.getElementById("crmLeadsSearch")?.addEventListener("input", (ev) => { state.leads.search = ev.target.value; render(); });
    document.getElementById("crmLeadsFStatus")?.addEventListener("change", (ev) => { state.leads.status = ev.target.value; render(); });
    document.getElementById("crmLeadsFRating")?.addEventListener("change", (ev) => { state.leads.rating = ev.target.value; render(); });
    document.getElementById("crmLeadsFSource")?.addEventListener("change", (ev) => { state.leads.source = ev.target.value; render(); });
    document.getElementById("crmLeadsFOwner")?.addEventListener("change", (ev) => { state.leads.owner = ev.target.value; render(); });
    document.getElementById("crmLeadsClear")?.addEventListener("click", () => {
      state.leads.search = ""; state.leads.status = ""; state.leads.rating = ""; state.leads.source = ""; state.leads.owner = ""; state.leads.savedViewId = null;
      render();
    });
    document.querySelectorAll("[data-crm-lead-tab]").forEach((b) => {
      b.addEventListener("click", () => { state.leads.tab = b.getAttribute("data-crm-lead-tab"); state.leads.savedViewId = null; render(); });
    });
    document.querySelectorAll("[data-crm-lead-sv]").forEach((b) => {
      b.addEventListener("click", (ev) => {
        if (ev.target.closest("[data-crm-del-sv]")) return;
        const vid = Number(b.getAttribute("data-crm-lead-sv"));
        const v = savedViews.find((x) => x.id === vid);
        if (!v) return;
        try {
          const f = JSON.parse(v.filters_json || "{}");
          state.leads.tab = f.tab || "all";
          state.leads.status = f.status || "";
          state.leads.rating = f.rating || "";
          state.leads.source = f.source || "";
          state.leads.owner = f.owner || "";
          state.leads.savedViewId = vid;
          render();
        } catch {}
      });
    });
    document.querySelectorAll("[data-crm-del-sv]").forEach((b) => {
      b.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        await crmWrite("crm_delete_view", { client: cid, id: Number(b.getAttribute("data-crm-del-sv")) });
        state.leads.savedViewId = null;
        render();
      });
    });
    document.querySelectorAll("[data-crm-lead-sort]").forEach((b) => {
      b.addEventListener("click", () => {
        const k = b.getAttribute("data-crm-lead-sort");
        if (state.leads.sortKey === k) state.leads.sortDir = state.leads.sortDir === "asc" ? "desc" : "asc";
        else { state.leads.sortKey = k; state.leads.sortDir = "asc"; }
        render();
      });
    });

    const leadSelBar = document.getElementById("crmLeadsSelBar");
    const leadSelCountEl = document.getElementById("crmLeadsSelCount");
    const leadCheckAllEl = document.getElementById("crmLeadsCheckAll");
    const visibleLeadIds = new Set(rows.map((r) => r.id));
    [...state.leads.selected].forEach((id) => { if (!visibleLeadIds.has(id)) state.leads.selected.delete(id); });

    function syncLeadSelectionUi() {
      const n = state.leads.selected.size;
      if (leadSelBar) {
        leadSelBar.classList.toggle("is-open", n > 0);
        leadSelBar.setAttribute("aria-hidden", String(n === 0));
      }
      if (leadSelCountEl && n > 0) leadSelCountEl.textContent = n + (n === 1 ? " lead selected" : " leads selected");
      if (leadCheckAllEl) {
        leadCheckAllEl.checked = rows.length > 0 && n === rows.length;
        leadCheckAllEl.indeterminate = n > 0 && n < rows.length;
      }
    }
    syncLeadSelectionUi();

    leadCheckAllEl?.addEventListener("change", (ev) => {
      const checked = ev.target.checked;
      state.leads.selected.clear();
      if (checked) rows.forEach((r) => state.leads.selected.add(r.id));
      document.querySelectorAll("[data-crm-lead-chk]").forEach((c) => { c.checked = checked; });
      syncLeadSelectionUi();
    });
    document.querySelectorAll("[data-crm-lead-chk]").forEach((box) => {
      box.addEventListener("change", () => {
        const id = Number(box.getAttribute("data-crm-lead-chk"));
        if (box.checked) state.leads.selected.add(id); else state.leads.selected.delete(id);
        syncLeadSelectionUi();
      });
    });
    document.getElementById("crmLeadsSelClose")?.addEventListener("click", () => {
      state.leads.selected.clear();
      document.querySelectorAll("[data-crm-lead-chk]").forEach((c) => { c.checked = false; });
      syncLeadSelectionUi();
    });

    function openLeadBulkPopover(anchorBtn, label, field, mode) {
      closeLeadInline();
      closeLeadMenu();
      const ids = [...state.leads.selected];
      if (!ids.length) return;
      const pop = document.createElement("div");
      pop.className = "crm-inline-popover";
      let inputHtml;
      if (mode === "status") {
        inputHtml = '<select class="crm-inline-pop-input" id="crmLeadBulkInput">' +
          ["new", "contacted", "qualified", "unqualified"].map((s) => '<option value="' + s + '">' + esc(LEAD_STATUS_META[s].label) + "</option>").join("") + "</select>";
      } else if (mode === "rating") {
        inputHtml = '<select class="crm-inline-pop-input" id="crmLeadBulkInput">' +
          ["hot", "warm", "cold"].map((r) => '<option value="' + r + '">' + esc(RATING_META[r].label) + "</option>").join("") + "</select>";
      } else {
        inputHtml = '<input class="crm-inline-pop-input" id="crmLeadBulkInput" type="text" placeholder="Enter ' + esc(label.toLowerCase()) + '...">';
      }
      pop.innerHTML =
        '<div class="crm-inline-pop-body">' +
        '<label class="crm-inline-pop-label" for="crmLeadBulkInput">' + esc(label) + " (" + ids.length + " selected)</label>" +
        inputHtml +
        "</div>" +
        '<div class="crm-inline-pop-foot">' +
        '<button type="button" class="crm-inline-pop-cancel" id="crmLeadBulkCancel">Cancel</button>' +
        '<button type="button" class="crm-inline-pop-save" id="crmLeadBulkSave">Save</button>' +
        "</div>";
      document.body.appendChild(pop);
      activeLeadPop = pop;
      const rect = anchorBtn.getBoundingClientRect();
      pop.style.left = Math.min(Math.max(8, rect.left), window.innerWidth - 310) + "px";
      pop.style.top = (rect.bottom + 6) + "px";
      const inp = pop.querySelector("#crmLeadBulkInput");
      inp?.focus();

      const saveBtn = pop.querySelector("#crmLeadBulkSave");
      async function commitLeadBulk() {
        const val = String(inp?.value || "").trim();
        saveBtn.disabled = true;
        try {
          for (const id of ids) {
            const l = leadMap.get(id);
            if (l) await crmWrite("crm_save_lead", buildLeadPayload(l, { [field]: val }));
          }
          closeLeadInline();
          notice("Updated " + ids.length + (ids.length === 1 ? " lead." : " leads."), true);
          render();
        } catch (e) {
          saveBtn.disabled = false;
          notice(e.message || String(e), false);
        }
      }
      pop.querySelector("#crmLeadBulkCancel")?.addEventListener("click", closeLeadInline);
      saveBtn?.addEventListener("click", commitLeadBulk);
      inp?.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") { ev.preventDefault(); commitLeadBulk(); }
        else if (ev.key === "Escape") { ev.preventDefault(); closeLeadInline(); }
      });
      setTimeout(() => {
        function onDoc(ev) {
          if (!activeLeadPop) { document.removeEventListener("mousedown", onDoc); return; }
          if (ev.target.closest(".crm-inline-popover")) return;
          closeLeadInline();
          document.removeEventListener("mousedown", onDoc);
        }
        document.addEventListener("mousedown", onDoc);
      }, 0);
    }

    document.getElementById("crmLeadsSelAssign")?.addEventListener("click", (ev) => {
      openLeadBulkPopover(ev.currentTarget, "Assign owner", "owner_name", "text");
    });
    document.getElementById("crmLeadsSelEdit")?.addEventListener("click", (ev) => {
      const ids = [...state.leads.selected];
      if (!ids.length) return;
      if (ids.length === 1) {
        const l = leadMap.get(ids[0]);
        if (l) openLeadModal(l);
      } else {
        openLeadBulkPopover(ev.currentTarget, "Set status", "status", "status");
      }
    });
    document.getElementById("crmLeadsSelDelete")?.addEventListener("click", () => {
      const ids = [...state.leads.selected];
      if (!ids.length) return;
      confirmModal("Delete selected leads", "Delete " + ids.length + (ids.length === 1 ? " selected lead" : " selected leads") + " and linked activities?", async () => {
        for (const id of ids) await crmWrite("crm_delete_lead", { client: cid, id });
        state.leads.selected.clear();
        notice("Selected leads deleted.", true);
        render();
      });
    });
    document.getElementById("crmLeadsSelTasks")?.addEventListener("click", () => {
      const ids = [...state.leads.selected];
      if (!ids.length) return;
      openActivityModal({ type: "task", lead_id: ids[0] });
    });
    document.getElementById("crmLeadsSelMore")?.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const btn = ev.currentTarget;
      closeLeadInline();
      closeLeadMenu();
      const ids = [...state.leads.selected];
      const single = ids.length === 1 ? leadMap.get(ids[0]) : null;
      const menu = document.createElement("div");
      menu.className = "crm-row-action-menu";
      menu.innerHTML =
        (single && single.status !== "converted" ? '<button type="button" data-lbulk="convert"><span>Convert to Deal</span></button>' : "") +
        '<button type="button" data-lbulk="status"><span>Set status</span></button>' +
        '<button type="button" data-lbulk="rating"><span>Set rating</span></button>' +
        '<button type="button" data-lbulk="export"><span>Export selected CSV</span></button>';
      document.body.appendChild(menu);
      activeLeadMenu = menu;
      activeLeadMenuBtn = btn;
      btn.setAttribute("aria-expanded", "true");
      const rect = btn.getBoundingClientRect();
      menu.style.left = Math.min(Math.max(8, rect.left), window.innerWidth - 190) + "px";
      menu.style.top = (rect.bottom + 4) + "px";

      menu.querySelector('[data-lbulk="convert"]')?.addEventListener("click", () => {
        closeLeadMenu();
        if (single) openConvertLeadModal(single);
      });
      menu.querySelector('[data-lbulk="status"]')?.addEventListener("click", () => {
        closeLeadMenu();
        openLeadBulkPopover(btn, "Set status", "status", "status");
      });
      menu.querySelector('[data-lbulk="rating"]')?.addEventListener("click", () => {
        closeLeadMenu();
        openLeadBulkPopover(btn, "Set rating", "rating", "rating");
      });
      menu.querySelector('[data-lbulk="export"]')?.addEventListener("click", () => {
        closeLeadMenu();
        const selRows = rows.filter((r) => state.leads.selected.has(r.id));
        exportCsv("crm-leads-selected.csv",
          ["Name", "Company", "Title", "Email", "Phone", "Status", "Rating", "Source", "Estimated Value", "Currency", "Owner", "Created"],
          selRows.map((l) => [l.name, l.company_name, l.job_title, l.email, l.phone, l.status, l.rating, l.source, l.estimated_value, l.currency, l.owner_name, fmtDate(l.created_at)])
        );
      });
      setTimeout(() => {
        function onOut(e) {
          if (!activeLeadMenu) { document.removeEventListener("mousedown", onOut); return; }
          if (e.target.closest(".crm-row-action-menu") || e.target.closest("#crmLeadsSelMore")) return;
          closeLeadMenu();
          document.removeEventListener("mousedown", onOut);
        }
        document.addEventListener("mousedown", onOut);
      }, 0);
    });
  }

  // ==================== 3. LEAD 3-COLUMN RECORD ====================
  async function renderLeadDetail(cid) {
    const leadCfDefs = typeof window.jbCrmLoadCustomFields === "function" ? await window.jbCrmLoadCustomFields(cid, "lead") : [];
    const id = state.leadDetail.id || Number(sessionStorage.getItem("jb_crm_lead_id") || 0);
    if (!id) { selectTab("crm_leads", "crm_leads"); return; }
    state.leadDetail.id = id;
    const [lead, timeline] = await Promise.all([
      crmApi("crm_get_lead", { client: cid, id }),
      crmApi("crm_get_timeline", { client: cid, lead_id: id }),
    ]);

    const pathSteps = ["new", "contacted", "qualified", "converted"];
    const curIdx = pathSteps.indexOf(lead.status);
    const nextStep = curIdx >= 0 && curIdx < pathSteps.length - 1 ? pathSteps[curIdx + 1] : null;
    const guidance = LEAD_STATUS_META[lead.status]?.guidance || "";
    const openTasks = (lead.activities || []).filter((a) => a.type === "task" && !a.is_done);

    const html =
      '<div class="crm-rec-grid">' +
      // LEFT COLUMN
      '<div class="crm-rec-col">' +
      '<div class="crm-rec-card">' +
      '<div class="crm-rec-back-row">' +
      '<button type="button" class="crm-back-link" id="crmLeadBack">&lsaquo; Leads</button>' +
      '<button type="button" class="btn" style="padding:4px 9px;font-size:12px;color:#dc2626;" id="crmLeadDelBtn">Delete</button>' +
      "</div>" +
      '<div class="crm-rec-identity"><span class="crm-avatar lg">' + esc(initials(lead.name)) + "</span><div>" +
      "<h1>" + esc(lead.name) + "</h1>" +
      '<div class="crm-rec-identity-sub">' + esc([lead.job_title, lead.company_name].filter(Boolean).join(" at ") || "Lead") + "</div>" +
      '<div style="margin-top:6px;display:flex;gap:5px;flex-wrap:wrap;">' + statusBadge(lead.status) + ratingBadge(lead.rating) + "</div>" +
      "</div></div>" +
      renderQuickActions({ lead_id: lead.id }) +
      (lead.status !== "converted"
        ? '<button type="button" class="btn primary" id="crmLeadConvertBtn" style="width:100%;justify-content:center;">Convert Lead</button>'
        : '<div class="crm-pill crm-pill-green" style="width:100%;justify-content:center;padding:7px 10px;box-sizing:border-box;">Converted on ' + esc(fmtDate(lead.converted_at)) + "</div>") +
      "</div>" +

      // Key Information Card
      '<div class="crm-rec-card">' +
      '<div class="crm-acc-head" id="crmLeadKeyToggle"><h3>Key Information</h3><span>' + (state.leadDetail.keyOpen ? "▾" : "▸") + "</span></div>" +
      (state.leadDetail.keyOpen
        ? '<form class="crm-kv-form" id="crmLeadKeyForm">' +
          '<div class="crm-kv-field"><label>Company</label><input name="company_name" value="' + esc(lead.company_name) + '"></div>' +
          '<div class="crm-kv-field"><label>Job title</label><input name="job_title" value="' + esc(lead.job_title) + '"></div>' +
          '<div class="crm-kv-field"><label>Email</label><input name="email" value="' + esc(lead.email) + '"></div>' +
          '<div class="crm-kv-field"><label>Phone</label><input name="phone" value="' + esc(lead.phone) + '"></div>' +
          '<div class="crm-kv-field"><label>Rating</label><select name="rating">' +
          ["hot", "warm", "cold"].map((r) => '<option value="' + r + '"' + (lead.rating === r ? " selected" : "") + ">" + esc(RATING_META[r].label) + "</option>").join("") + "</select></div>" +
          '<div class="crm-kv-field"><label>Source</label><input name="source" value="' + esc(lead.source) + '"></div>' +
          '<div class="crm-kv-field"><label>Est. Value (' + esc(lead.currency || currency(cid)) + ')</label><input name="estimated_value" type="number" step="0.01" value="' + esc(lead.estimated_value) + '"></div>' +
          '<div class="crm-kv-field"><label>Owner</label><input name="owner_name" value="' + esc(lead.owner_name) + '"></div>' +
          (typeof window.jbCrmRenderCustomFieldInputs === "function" ? window.jbCrmRenderCustomFieldInputs(leadCfDefs, lead.custom_fields || {}) : "") + '<div class="crm-kv-field"><label>Notes</label><textarea name="notes" rows="3">' + esc(lead.notes) + "</textarea></div>" +
          '<button type="submit" class="btn primary" style="margin-top:4px;">Save details</button>' +
          "</form>"
        : "") +
      "</div></div>" +

      // CENTER COLUMN
      '<div class="crm-rec-col">' +
      // Salesforce Lead Path
      '<div class="crm-path-card">' +
      '<div class="crm-path-steps">' +
      pathSteps.map((st, idx) => {
        const cls = st === lead.status ? "is-current" : (curIdx > idx ? "is-done" : "");
        return '<button type="button" class="crm-path-step ' + cls + '" data-crm-lead-path="' + st + '">' + esc(LEAD_STATUS_META[st].label) + "</button>";
      }).join("") +
      "</div>" +
      '<div class="crm-path-guidance"><div><strong>Guidance:</strong> ' + esc(guidance) + "</div>" +
      (nextStep
        ? '<button type="button" class="btn primary" style="padding:5px 12px;font-size:12px;" id="crmLeadMarkComplete">' +
          (nextStep === "converted" ? "Convert Lead" : "Mark Stage as Complete") + "</button>"
        : "") +
      "</div></div>" +

      // Overview / Activities Card
      '<div class="crm-rec-card">' +
      '<div class="crm-rec-tabs">' +
      '<button type="button" class="crm-rec-tab' + (state.leadDetail.subTab === "overview" ? " on" : "") + '" data-crm-ld-tab="overview">Overview</button>' +
      '<button type="button" class="crm-rec-tab' + (state.leadDetail.subTab === "activities" ? " on" : "") + '" data-crm-ld-tab="activities">Activities (' + timeline.length + ")</button>" +
      "</div>" +
      (state.leadDetail.subTab === "overview"
        ? '<div class="crm-dash-grid" style="margin-bottom:14px;">' +
          '<div class="crm-kpi-card"><span class="crm-kpi-label">Estimated Value</span><strong class="crm-kpi-value">' + money(lead.estimated_value, lead.currency || currency(cid)) + '</strong><span class="crm-kpi-sub">Source: ' + esc(lead.source || "Direct") + "</span></div>" +
          '<div class="crm-kpi-card"><span class="crm-kpi-label">Activities Logged</span><strong class="crm-kpi-value">' + timeline.length + '</strong><span class="crm-kpi-sub">' + openTasks.length + " open tasks</span></div>" +
          "</div>" +
          renderActivityComposer({ lead_id: lead.id }, state.leadDetail.composerType) +
          renderTimeline(timeline.slice(0, 8), "all")
        : renderActivityComposer({ lead_id: lead.id }, state.leadDetail.composerType) +
          '<div style="display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap;">' +
          [["all", "All"], ["note", "Notes"], ["call", "Calls"], ["email", "Emails"], ["meeting", "Meetings"], ["task", "Tasks"]].map(([k, lbl]) =>
            '<button type="button" class="crm-composer-type' + (state.leadDetail.tlFilter === k ? " on" : "") + '" data-crm-ld-tl="' + k + '">' + esc(lbl) + "</button>"
          ).join("") +
          "</div>" +
          renderTimeline(timeline, state.leadDetail.tlFilter)) +
      "</div></div>" +

      // RIGHT COLUMN
      '<div class="crm-rec-col">' +
      '<div class="crm-assoc-card"><div class="crm-assoc-head"><h3>Conversion &amp; Associations</h3></div>' +
      (lead.converted_contact
        ? '<div class="crm-assoc-item"><div style="font-size:11px;color:#6b7280;margin-bottom:2px;">Company / Contact</div>' +
          '<button type="button" class="crm-link" data-crm-open-contact="' + lead.converted_contact.id + '">' + esc(lead.converted_contact.name) + "</button></div>"
        : '<div class="crm-assoc-empty">Not converted yet. Click <strong>Convert Lead</strong> to create a Company and Deal.</div>') +
      (lead.converted_deal
        ? '<div class="crm-assoc-item" style="margin-top:8px;"><div style="font-size:11px;color:#6b7280;margin-bottom:2px;">Converted Deal</div>' +
          '<button type="button" class="crm-link" data-crm-open-deal="' + lead.converted_deal.id + '">' + esc(lead.converted_deal.name) + "</button>" +
          '<div style="font-size:12px;color:#4b5563;margin-top:3px;">' + money(lead.converted_deal.amount, lead.converted_deal.currency) + " · " + esc(lead.converted_deal.stage_name) + "</div></div>"
        : "") +
      "</div>" +

      '<div class="crm-assoc-card"><div class="crm-assoc-head"><h3>Upcoming Tasks (' + openTasks.length + ')</h3><button type="button" class="crm-assoc-add" data-crm-qa="task" data-lead-id="' + lead.id + '">+ Add</button></div>' +
      (openTasks.length
        ? openTasks.map((t) =>
            '<div class="crm-assoc-item"><label style="display:flex;align-items:flex-start;gap:7px;cursor:pointer;"><input type="checkbox" data-crm-act-toggle="' + t.id + '" style="margin-top:2px;"><div><strong>' + esc(t.subject) + '</strong><div style="font-size:11.5px;color:#6b7280;">Due ' + esc(fmtDate(t.due_at)) + "</div></div></label></div>"
          ).join("")
        : '<div class="crm-assoc-empty">No open tasks for this lead.</div>') +
      "</div></div></div>";

    document.getElementById("main").innerHTML = '<div class="ios-sales">' +
      window.jbPdShell.render({
        parent: "Leads",
        parentJump: "crm_leads",
        title: lead.name || "Lead",
        refreshId: "crmLeadDetailRefresh",
        bodyHtml: html,
      }) + "</div>";
    window.jbPdShell.wire(() => render());
    document.getElementById("crmLeadBack")?.addEventListener("click", () => selectTab("crm_leads", "crm_leads"));
    document.getElementById("crmLeadConvertBtn")?.addEventListener("click", () => openConvertLeadModal(lead));
    document.getElementById("crmLeadDelBtn")?.addEventListener("click", () => {
      confirmModal("Delete lead", 'Delete lead "' + lead.name + '"?', async () => {
        await crmWrite("crm_delete_lead", { client: cid, id: lead.id });
        notice("Lead deleted.", true);
        selectTab("crm_leads", "crm_leads");
      });
    });
    document.getElementById("crmLeadKeyToggle")?.addEventListener("click", () => { state.leadDetail.keyOpen = !state.leadDetail.keyOpen; render(); });
    document.getElementById("crmLeadKeyForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      try {
        await crmWrite("crm_save_lead", {
          client: cid, id: lead.id, name: lead.name, status: lead.status,
          company_name: fd.get("company_name"), job_title: fd.get("job_title"),
          email: fd.get("email"), phone: fd.get("phone"), rating: fd.get("rating"),
          source: fd.get("source"), estimated_value: Number(fd.get("estimated_value") || 0),
          owner_name: fd.get("owner_name"), notes: fd.get("notes"), custom_fields: typeof window.jbCrmReadCustomFieldInputs === "function" ? window.jbCrmReadCustomFieldInputs(ev.target, leadCfDefs) : {},
        });
        notice("Lead details saved.", true);
        render();
      } catch (e) { notice(e.message || String(e), false); }
    });
    document.querySelectorAll("[data-crm-lead-path]").forEach((b) => {
      b.addEventListener("click", async () => {
        const nextSt = b.getAttribute("data-crm-lead-path");
        if (nextSt === "converted") return openConvertLeadModal(lead);
        await crmWrite("crm_save_lead", { client: cid, id: lead.id, name: lead.name, status: nextSt });
        notice("Lead stage updated to " + LEAD_STATUS_META[nextSt].label + ".", true);
        render();
      });
    });
    document.getElementById("crmLeadMarkComplete")?.addEventListener("click", async () => {
      if (nextStep === "converted") return openConvertLeadModal(lead);
      await crmWrite("crm_save_lead", { client: cid, id: lead.id, name: lead.name, status: nextStep });
      notice("Advanced to " + LEAD_STATUS_META[nextStep].label + ".", true);
      render();
    });
    document.querySelectorAll("[data-crm-ld-tab]").forEach((b) => {
      b.addEventListener("click", () => { state.leadDetail.subTab = b.getAttribute("data-crm-ld-tab"); render(); });
    });
    document.querySelectorAll("[data-crm-ld-tl]").forEach((b) => {
      b.addEventListener("click", () => { state.leadDetail.tlFilter = b.getAttribute("data-crm-ld-tl"); render(); });
    });
  }

  // ==================== 4. COMPANIES INDEX ====================
  async function renderCompaniesIndex(cid) {
    const [contacts, deals] = await Promise.all([
      crmApi("list_contacts", { client: cid }),
      crmApi("crm_list_deals", { client: cid }),
    ]);

    const openDealsByContact = new Map();
    for (const d of deals) {
      if (!d.contact_id || d.stage_is_won || d.stage_is_lost) continue;
      const prev = openDealsByContact.get(d.contact_id) || { count: 0, amount: 0 };
      prev.count += 1;
      prev.amount += Number(d.amount || 0);
      openDealsByContact.set(d.contact_id, prev);
    }

    const industries = [...new Set(contacts.map((c) => c.industry).filter(Boolean))].sort();
    const sources = [...new Set(contacts.map((c) => c.source).filter(Boolean))].sort();

    let rows = contacts.slice();
    if (state.companies.lifecycle) rows = rows.filter((c) => (c.lifecycle_stage || "lead") === state.companies.lifecycle);
    if (state.companies.industry) rows = rows.filter((c) => c.industry === state.companies.industry);
    if (state.companies.source) rows = rows.filter((c) => c.source === state.companies.source);
    if (state.companies.search) {
      const q = state.companies.search.toLowerCase().trim();
      rows = rows.filter((c) => [c.name, c.email, c.phone, c.industry, c.owner_user_id, c.website].some((v) => String(v || "").toLowerCase().includes(q)));
    }

    const cur = currency(cid);
    const hasFilters = Boolean(state.companies.search || state.companies.lifecycle || state.companies.industry || state.companies.source);

    const coFiltersHtml =
      '<select class="crm-filter-pill' + (state.companies.lifecycle ? " active" : "") + '" id="crmCoFLc"><option value="">Lifecycle stage</option>' +
      Object.entries(LIFECYCLE_META).map(([k, v]) => '<option value="' + k + '"' + (state.companies.lifecycle === k ? " selected" : "") + ">" + esc(v.label) + "</option>").join("") + "</select>" +
      '<select class="crm-filter-pill' + (state.companies.industry ? " active" : "") + '" id="crmCoFInd"><option value="">Industry</option>' +
      industries.map((x) => '<option value="' + esc(x) + '"' + (state.companies.industry === x ? " selected" : "") + ">" + esc(x) + "</option>").join("") + "</select>" +
      '<select class="crm-filter-pill' + (state.companies.source ? " active" : "") + '" id="crmCoFSrc"><option value="">Source</option>' +
      sources.map((x) => '<option value="' + esc(x) + '"' + (state.companies.source === x ? " selected" : "") + ">" + esc(x) + "</option>").join("") + "</select>" +
      (hasFilters ? '<button type="button" class="pd-outline-btn" id="crmCoClear">Clear</button>' : "");
    const coMoreHtml =
      '<div class="ios-popover ios-inv-new">' +
      '<button type="button" class="pd-outline-icon-btn" id="crmCoMoreBtn" aria-haspopup="menu" aria-expanded="false" aria-label="More actions">⋯</button>' +
      '<div class="ios-popover-menu" id="crmCoMoreMenu" hidden>' +
      '<button type="button" id="crmCoImport">Import CSV</button>' +
      '<button type="button" id="crmCoCsv">Export CSV</button>' +
      "</div></div>";
    const coBodyHtml =
      '<div class="crm-selection-bar' + (state.companies.selected.size ? " is-open" : "") + '" id="crmCoSelBar" aria-hidden="' + (state.companies.selected.size ? "false" : "true") + '">' +
      '<span class="crm-sel-count" id="crmCoSelCount">' + state.companies.selected.size + (state.companies.selected.size === 1 ? " company selected" : " companies selected") + "</span>" +
      '<button type="button" class="crm-sel-btn" id="crmCoSelAssign">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>' +
      "<span>Assign</span></button>" +
      '<button type="button" class="crm-sel-btn" id="crmCoSelEdit">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>' +
      "<span>Edit</span></button>" +
      '<button type="button" class="crm-sel-btn" id="crmCoSelDelete">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>' +
      "<span>Delete</span></button>" +
      '<button type="button" class="crm-sel-btn" id="crmCoSelTasks">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>' +
      "<span>Create tasks</span></button>" +
      '<button type="button" class="crm-sel-btn" id="crmCoSelMore" aria-haspopup="menu" aria-expanded="false">' +
      "<span>More</span>" +
      '<svg viewBox="0 0 24 24" fill="currentColor" style="width:12px;height:12px;"><path d="M7 10l5 5 5-5z"/></svg></button>' +
      '<button type="button" class="crm-sel-close" id="crmCoSelClose" title="Clear selection" aria-label="Clear selection">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>' +
      "</div>" +

      '<div class="crm-grid-wrap"><table class="crm-grid-table"><thead><tr>' +
      '<th class="crm-chk-col"><input type="checkbox" id="crmCoCheckAll" aria-label="Select all"></th>' +
      "<th>Company</th><th>Email</th><th>Phone</th><th>Lifecycle Stage</th><th>Industry</th><th>Owner</th><th class=\"num\">Open Deals</th><th class=\"num\">They Owe</th><th class=\"num\">You Owe</th>" +
      "</tr></thead><tbody>" +
      (rows.length
        ? rows.map((ct) => {
            const od = openDealsByContact.get(ct.id) || { count: 0, amount: 0 };
            const pencilBtn = (field, label) =>
              '<button type="button" class="crm-inline-edit-btn" data-co-edit-id="' + ct.id + '" data-co-edit-field="' + field + '" data-co-edit-label="' + esc(label) + '" title="Edit ' + esc(label.toLowerCase()) + '" aria-label="Edit ' + esc(label.toLowerCase()) + '">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg></button>';
            const emailHtml = ct.email
              ? '<a class="crm-chip-email" href="mailto:' + esc(ct.email) + '">' + esc(ct.email) + "</a>"
              : '<span class="crm-cell-empty">—</span>';
            const phoneHtml = ct.phone
              ? '<a class="crm-cell-phone" href="tel:' + esc(ct.phone) + '">' + esc(ct.phone) + "</a>"
              : '<span class="crm-cell-empty">—</span>';
            return "<tr>" +
              '<td class="crm-chk-col"><input type="checkbox" data-crm-co-chk="' + ct.id + '"' + (state.companies.selected.has(ct.id) ? " checked" : "") + "></td>" +
              '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val"><button type="button" class="crm-cell-name" data-crm-open-contact="' + ct.id + '">' + esc(ct.name) + "</button></span>" + pencilBtn("name", "Company name") + "</div></td>" +
              '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val">' + emailHtml + "</span>" + pencilBtn("email", "Email") + "</div></td>" +
              '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val">' + phoneHtml + "</span>" + pencilBtn("phone", "Phone") + "</div></td>" +
              '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val">' + lifecycleBadge(ct.lifecycle_stage || "lead") + "</span>" + pencilBtn("lifecycle_stage", "Lifecycle stage") + "</div></td>" +
              '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val">' + (ct.industry ? esc(ct.industry) : '<span class="crm-cell-empty">—</span>') + "</span>" + pencilBtn("industry", "Industry") + "</div></td>" +
              '<td class="crm-inline-cell"><div class="crm-inline-cell-inner"><span class="crm-inline-val">' + (ct.owner_user_id ? esc(ct.owner_user_id) : '<span class="crm-cell-empty">—</span>') + "</span>" + pencilBtn("owner_user_id", "Owner") + "</div></td>" +
              '<td class="num">' + (od.count ? od.count + " (" + money(od.amount, cur) + ")" : "0") + "</td>" +
              '<td class="num">' + money(ct.they_owe || 0, cur) + "</td>" +
              '<td class="num">' + money(ct.you_owe || 0, cur) + "</td>" +
              "</tr>";
          }).join("")
        : '<tr><td colspan="10" style="text-align:center;padding:34px 16px;color:#6b7280;">No companies found.</td></tr>') +
      "</tbody></table></div>";

    document.getElementById("main").innerHTML = '<div class="ios-sales">' + window.jbPdShell.render({
      parent: "CRM",
      parentJump: "crm_overview",
      title: "Companies",
      searchId: "crmCoSearch",
      searchPlaceholder: "Search Companies",
      searchValue: state.companies.search || "",
      splitBtn: {
        label: "+ Company",
        attrs: 'id="crmCoNewBtn"',
        menuItems: [
          { label: "New company", attrs: 'id="crmCoNewMenu"' },
          { label: "Import CSV", attrs: 'id="crmCoImportMenu"' },
          { label: "Export CSV", attrs: 'id="crmCoCsvMenu"' },
        ],
      },
      countText: rows.length + (rows.length === 1 ? " company" : " companies"),
      refreshId: "crmCoRefresh",
      filterHtml: coFiltersHtml,
      moreHtml: coMoreHtml,
      bodyHtml: coBodyHtml,
    }) + "</div>";
    window.jbPdShell.wire(() => render());
    document.getElementById("crmCoNewMenu")?.addEventListener("click", () => document.getElementById("crmCoNewBtn")?.click());
    document.getElementById("crmCoImportMenu")?.addEventListener("click", () => document.getElementById("crmCoImport")?.click());
    document.getElementById("crmCoCsvMenu")?.addEventListener("click", () => document.getElementById("crmCoCsv")?.click());
    const coMap = new Map(rows.map((ct) => [ct.id, ct]));
    let activePop = null;
    let activeCell = null;
    function closeInlineEditor() {
      if (activePop) { activePop.remove(); activePop = null; }
      if (activeCell) { activeCell.classList.remove("is-editing"); activeCell = null; }
    }
    function openCompanyInlineEditor(btn) {
      closeInlineEditor();
      const id = Number(btn.getAttribute("data-co-edit-id"));
      const field = btn.getAttribute("data-co-edit-field");
      const label = btn.getAttribute("data-co-edit-label") || field;
      const ct = coMap.get(id);
      if (!ct) return;
      const td = btn.closest("td.crm-inline-cell");
      if (!td) return;
      activeCell = td;
      td.classList.add("is-editing");

      const currentVal = field === "lifecycle_stage" ? (ct.lifecycle_stage || "lead") : (ct[field] || "");
      const inputHtml = field === "lifecycle_stage"
        ? '<select class="crm-inline-pop-input" id="crmInlineInput">' +
          Object.entries(LIFECYCLE_META).map(([k, v]) => '<option value="' + k + '"' + (currentVal === k ? " selected" : "") + ">" + esc(v.label) + "</option>").join("") +
          "</select>"
        : '<input class="crm-inline-pop-input" id="crmInlineInput" type="' + (field === "email" ? "email" : "text") + '" value="' + esc(currentVal) + '">';

      const pop = document.createElement("div");
      pop.className = "crm-inline-popover";
      pop.innerHTML =
        '<div class="crm-inline-pop-body">' +
        '<label class="crm-inline-pop-label" for="crmInlineInput">Edit ' + esc(label.toLowerCase()) + "</label>" +
        inputHtml +
        "</div>" +
        '<div class="crm-inline-pop-foot">' +
        '<button type="button" class="crm-inline-pop-cancel" id="crmInlineCancel">Cancel</button>' +
        '<button type="button" class="crm-inline-pop-save" id="crmInlineSave">Save</button>' +
        "</div>";
      document.body.appendChild(pop);
      activePop = pop;

      const rect = td.getBoundingClientRect();
      const popW = pop.offsetWidth || 300;
      const left = Math.min(Math.max(8, rect.left), window.innerWidth - popW - 8);
      const spaceBelow = window.innerHeight - rect.bottom;
      const top = spaceBelow < 150 ? Math.max(8, rect.top - pop.offsetHeight - 4) : rect.bottom + 2;
      pop.style.left = left + "px";
      pop.style.top = top + "px";

      const inp = pop.querySelector("#crmInlineInput");
      if (inp) {
        inp.focus();
        if (inp.select) inp.select();
      }

      const saveBtn = pop.querySelector("#crmInlineSave");
      async function commitSave() {
        const val = String(inp?.value || "").trim();
        if (field === "name" && !val) {
          notice("Company name is required.", false);
          inp?.focus();
          return;
        }
        saveBtn.disabled = true;
        try {
          if (field === "name" || field === "email" || field === "phone") {
            await crmWrite("update_contact", { client: cid, id: ct.id, [field]: val });
          } else {
            await crmWrite("crm_update_contact_crm", { client: cid, id: ct.id, [field]: val });
          }
          closeInlineEditor();
          notice(label + " updated.", true);
          render();
        } catch (e) {
          saveBtn.disabled = false;
          notice(e.message || String(e), false);
        }
      }

      pop.querySelector("#crmInlineCancel")?.addEventListener("click", closeInlineEditor);
      saveBtn?.addEventListener("click", commitSave);
      inp?.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") { ev.preventDefault(); commitSave(); }
        else if (ev.key === "Escape") { ev.preventDefault(); closeInlineEditor(); }
      });

      setTimeout(() => {
        function onDocClick(ev) {
          if (!activePop) { document.removeEventListener("mousedown", onDocClick); return; }
          if (ev.target.closest(".crm-inline-popover") || ev.target.closest("[data-co-edit-id]")) return;
          closeInlineEditor();
          document.removeEventListener("mousedown", onDocClick);
        }
        document.addEventListener("mousedown", onDocClick);
      }, 0);
    }
    document.querySelectorAll("[data-co-edit-id]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        openCompanyInlineEditor(btn);
      });
    });
    const selBar = document.getElementById("crmCoSelBar");
    const selCountEl = document.getElementById("crmCoSelCount");
    const checkAllEl = document.getElementById("crmCoCheckAll");
    const visibleIds = new Set(rows.map((r) => r.id));
    [...state.companies.selected].forEach((id) => { if (!visibleIds.has(id)) state.companies.selected.delete(id); });

    function syncCoSelectionUi() {
      const n = state.companies.selected.size;
      if (selBar) {
        selBar.classList.toggle("is-open", n > 0);
        selBar.setAttribute("aria-hidden", String(n === 0));
      }
      if (selCountEl && n > 0) selCountEl.textContent = n + (n === 1 ? " company selected" : " companies selected");
      if (checkAllEl) {
        checkAllEl.checked = rows.length > 0 && n === rows.length;
        checkAllEl.indeterminate = n > 0 && n < rows.length;
      }
    }
    syncCoSelectionUi();

    checkAllEl?.addEventListener("change", (ev) => {
      const checked = ev.target.checked;
      state.companies.selected.clear();
      if (checked) rows.forEach((r) => state.companies.selected.add(r.id));
      document.querySelectorAll("[data-crm-co-chk]").forEach((c) => { c.checked = checked; });
      syncCoSelectionUi();
    });
    document.querySelectorAll("[data-crm-co-chk]").forEach((c) => {
      c.addEventListener("change", () => {
        const id = Number(c.getAttribute("data-crm-co-chk"));
        if (c.checked) state.companies.selected.add(id);
        else state.companies.selected.delete(id);
        syncCoSelectionUi();
      });
    });
    document.getElementById("crmCoSelClose")?.addEventListener("click", () => {
      state.companies.selected.clear();
      document.querySelectorAll("[data-crm-co-chk]").forEach((c) => { c.checked = false; });
      syncCoSelectionUi();
    });

    function openBulkFieldPopover(anchorBtn, label, field, isSelect) {
      closeInlineEditor();
      closeRowMenu();
      const ids = [...state.companies.selected];
      if (!ids.length) return;
      const pop = document.createElement("div");
      pop.className = "crm-inline-popover";
      const inputHtml = isSelect
        ? '<select class="crm-inline-pop-input" id="crmBulkInput">' +
          Object.entries(LIFECYCLE_META).map(([k, v]) => '<option value="' + k + '">' + esc(v.label) + "</option>").join("") +
          "</select>"
        : '<input class="crm-inline-pop-input" id="crmBulkInput" type="text" placeholder="Enter ' + esc(label.toLowerCase()) + '...">';
      pop.innerHTML =
        '<div class="crm-inline-pop-body">' +
        '<label class="crm-inline-pop-label" for="crmBulkInput">' + esc(label) + " (" + ids.length + " selected)</label>" +
        inputHtml +
        "</div>" +
        '<div class="crm-inline-pop-foot">' +
        '<button type="button" class="crm-inline-pop-cancel" id="crmBulkCancel">Cancel</button>' +
        '<button type="button" class="crm-inline-pop-save" id="crmBulkSave">Save</button>' +
        "</div>";
      document.body.appendChild(pop);
      activePop = pop;
      const rect = anchorBtn.getBoundingClientRect();
      pop.style.left = Math.min(Math.max(8, rect.left), window.innerWidth - 310) + "px";
      pop.style.top = (rect.bottom + 6) + "px";
      const inp = pop.querySelector("#crmBulkInput");
      inp?.focus();

      const saveBtn = pop.querySelector("#crmBulkSave");
      async function commitBulk() {
        const val = String(inp?.value || "").trim();
        saveBtn.disabled = true;
        try {
          for (const id of ids) {
            await crmWrite("crm_update_contact_crm", { client: cid, id, [field]: val });
          }
          closeInlineEditor();
          notice("Updated " + ids.length + (ids.length === 1 ? " company." : " companies."), true);
          render();
        } catch (e) {
          saveBtn.disabled = false;
          notice(e.message || String(e), false);
        }
      }
      pop.querySelector("#crmBulkCancel")?.addEventListener("click", closeInlineEditor);
      saveBtn?.addEventListener("click", commitBulk);
      inp?.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") { ev.preventDefault(); commitBulk(); }
        else if (ev.key === "Escape") { ev.preventDefault(); closeInlineEditor(); }
      });
      setTimeout(() => {
        function onDoc(ev) {
          if (!activePop) { document.removeEventListener("mousedown", onDoc); return; }
          if (ev.target.closest(".crm-inline-popover")) return;
          closeInlineEditor();
          document.removeEventListener("mousedown", onDoc);
        }
        document.addEventListener("mousedown", onDoc);
      }, 0);
    }

    document.getElementById("crmCoSelAssign")?.addEventListener("click", (ev) => {
      openBulkFieldPopover(ev.currentTarget, "Assign owner", "owner_user_id", false);
    });
    document.getElementById("crmCoSelEdit")?.addEventListener("click", (ev) => {
      const ids = [...state.companies.selected];
      if (!ids.length) return;
      if (ids.length === 1) {
        const ct = coMap.get(ids[0]);
        if (ct) openCompanyModal(ct);
      } else {
        openBulkFieldPopover(ev.currentTarget, "Set lifecycle stage", "lifecycle_stage", true);
      }
    });
    document.getElementById("crmCoSelDelete")?.addEventListener("click", async () => {
      const ids = [...state.companies.selected];
      if (!ids.length) return;
      if (!confirm("Delete " + ids.length + (ids.length === 1 ? " selected company?" : " selected companies?"))) return;
      try {
        for (const id of ids) {
          const ct = coMap.get(id);
          await crmWrite("delete_contact", { client: cid, id, type: ct?.type || "customer" });
        }
        state.companies.selected.clear();
        notice("Deleted " + ids.length + (ids.length === 1 ? " company." : " companies."), true);
        render();
      } catch (e) { notice(e.message || String(e), false); }
    });
    document.getElementById("crmCoSelTasks")?.addEventListener("click", () => {
      const ids = [...state.companies.selected];
      if (!ids.length) return;
      openActivityModal({ type: "task", contact_id: ids[0] });
    });
    document.getElementById("crmCoSelMore")?.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const btn = ev.currentTarget;
      closeInlineEditor();
      closeRowMenu();
      const menu = document.createElement("div");
      menu.className = "crm-row-action-menu";
      menu.innerHTML =
        '<button type="button" data-bulk-more="lifecycle"><span>Set lifecycle stage</span></button>' +
        '<button type="button" data-bulk-more="industry"><span>Set industry</span></button>' +
        '<button type="button" data-bulk-more="export"><span>Export selected CSV</span></button>';
      document.body.appendChild(menu);
      activeRowMenu = menu;
      activeRowBtn = btn;
      btn.setAttribute("aria-expanded", "true");
      const rect = btn.getBoundingClientRect();
      menu.style.left = Math.min(Math.max(8, rect.left), window.innerWidth - 190) + "px";
      menu.style.top = (rect.bottom + 4) + "px";

      menu.querySelector('[data-bulk-more="lifecycle"]')?.addEventListener("click", () => {
        closeRowMenu();
        openBulkFieldPopover(btn, "Set lifecycle stage", "lifecycle_stage", true);
      });
      menu.querySelector('[data-bulk-more="industry"]')?.addEventListener("click", () => {
        closeRowMenu();
        openBulkFieldPopover(btn, "Set industry", "industry", false);
      });
      menu.querySelector('[data-bulk-more="export"]')?.addEventListener("click", () => {
        closeRowMenu();
        const selRows = rows.filter((r) => state.companies.selected.has(r.id));
        exportCsv("crm-companies-selected.csv",
          ["Company", "Lifecycle Stage", "Industry", "Owner", "Email", "Phone", "Website", "They Owe", "You Owe"],
          selRows.map((ct) => [ct.name, ct.lifecycle_stage || "lead", ct.industry, ct.owner_user_id, ct.email, ct.phone, ct.website, ct.they_owe || 0, ct.you_owe || 0])
        );
      });
      setTimeout(() => {
        function onOut(e) {
          if (!activeRowMenu) { document.removeEventListener("mousedown", onOut); return; }
          if (e.target.closest(".crm-row-action-menu") || e.target.closest("#crmCoSelMore")) return;
          closeRowMenu();
          document.removeEventListener("mousedown", onOut);
        }
        document.addEventListener("mousedown", onOut);
      }, 0);
    });

    let activeRowMenu = null;
    let activeRowBtn = null;
    function closeRowMenu() {
      if (activeRowMenu) { activeRowMenu.remove(); activeRowMenu = null; }
      if (activeRowBtn) { activeRowBtn.setAttribute("aria-expanded", "false"); activeRowBtn = null; }
    }
    const moreBtn = document.getElementById("crmCoMoreBtn");
    const moreMenu = document.getElementById("crmCoMoreMenu");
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
    if (!window.__crmCoMoreOutsideClick) {
      window.__crmCoMoreOutsideClick = true;
      document.addEventListener("click", (ev) => {
        const m = document.getElementById("crmCoMoreMenu");
        const t = document.getElementById("crmCoMoreBtn");
        if (!m || m.hidden || ev.target.closest("#crmCoMoreMenu, #crmCoMoreBtn")) return;
        m.hidden = true;
        t?.setAttribute("aria-expanded", "false");
      });
    }
    document.getElementById("crmCoSearch")?.addEventListener("input", (ev) => { state.companies.search = ev.target.value; render(); });
    document.getElementById("crmCoFLc")?.addEventListener("change", (ev) => { state.companies.lifecycle = ev.target.value; render(); });
    document.getElementById("crmCoFInd")?.addEventListener("change", (ev) => { state.companies.industry = ev.target.value; render(); });
    document.getElementById("crmCoFSrc")?.addEventListener("change", (ev) => { state.companies.source = ev.target.value; render(); });
    document.getElementById("crmCoClear")?.addEventListener("click", () => {
      state.companies.search = ""; state.companies.lifecycle = ""; state.companies.industry = ""; state.companies.source = "";
      render();
    });
    document.getElementById("crmCoNewBtn")?.addEventListener("click", () => openCompanyModal());
    document.getElementById("crmCoImport")?.addEventListener("click", () => window.jbCrmOpenImportModal && window.jbCrmOpenImportModal("company", cid, () => renderCompaniesIndex(cid)));
    document.getElementById("crmCoCsv")?.addEventListener("click", () => {
      exportCsv("crm-companies.csv",
        ["Company", "Lifecycle Stage", "Industry", "Owner", "Email", "Phone", "Website", "They Owe", "You Owe"],
        rows.map((ct) => [ct.name, ct.lifecycle_stage || "lead", ct.industry, ct.owner_user_id, ct.email, ct.phone, ct.website, ct.they_owe || 0, ct.you_owe || 0])
      );
    });
  }

  // ==================== 5. ACTIVITIES & TASKS INDEX ====================
  async function renderActivitiesIndex(cid) {
    const actRemStrip = typeof window.jbCrmRenderReminderStripHtml === "function" ? await window.jbCrmRenderReminderStripHtml(cid) : "";
    const allActs = await crmApi("crm_list_activities", { client: cid });
    const owners = [...new Set(allActs.map((a) => a.owner_name).filter(Boolean))].sort();
    const td = today();

    let rows = allActs.slice();
    if (state.activities.tab === "due_today") rows = rows.filter((a) => !a.is_done && a.due_at && String(a.due_at).slice(0, 10) === td);
    else if (state.activities.tab === "overdue") rows = rows.filter((a) => !a.is_done && a.due_at && String(a.due_at).slice(0, 10) < td);
    else if (state.activities.tab === "upcoming") rows = rows.filter((a) => !a.is_done && (!a.due_at || String(a.due_at).slice(0, 10) > td));
    else if (state.activities.tab === "completed") rows = rows.filter((a) => a.is_done);

    if (state.activities.type) rows = rows.filter((a) => a.type === state.activities.type);
    if (state.activities.priority) rows = rows.filter((a) => a.priority === state.activities.priority);
    if (state.activities.owner) rows = rows.filter((a) => a.owner_name === state.activities.owner);
    if (state.activities.search) {
      const q = state.activities.search.toLowerCase().trim();
      rows = rows.filter((a) => [a.subject, a.body, a.owner_name, a.lead_name, a.deal_name, a.contact_name].some((v) => String(v || "").toLowerCase().includes(q)));
    }

    const actSelCount = state.activities.selected.size;
    const actTabsHtml =
      '<div class="crm-views-bar" style="margin-bottom:0;">' +
      [["all", "All"], ["due_today", "Due today"], ["overdue", "Overdue"], ["upcoming", "Upcoming"], ["completed", "Completed"]].map(([k, lbl]) =>
        '<button type="button" class="crm-view-tab' + (state.activities.tab === k ? " on" : "") + '" data-crm-act-tab="' + k + '">' + esc(lbl) + "</button>"
      ).join("") +
      "</div>";
    const actFiltersHtml =
      '<select class="crm-filter-pill' + (state.activities.type ? " active" : "") + '" id="crmActFType"><option value="">Type</option>' +
      [["task", "Task"], ["call", "Call"], ["email", "Email"], ["meeting", "Meeting"], ["note", "Note"]].map(([k, l]) =>
        '<option value="' + k + '"' + (state.activities.type === k ? " selected" : "") + ">" + esc(l) + "</option>"
      ).join("") + "</select>" +
      '<select class="crm-filter-pill' + (state.activities.priority ? " active" : "") + '" id="crmActFPri"><option value="">Priority</option>' +
      [["high", "High"], ["normal", "Normal"], ["low", "Low"]].map(([k, l]) =>
        '<option value="' + k + '"' + (state.activities.priority === k ? " selected" : "") + ">" + esc(l) + "</option>"
      ).join("") + "</select>" +
      '<select class="crm-filter-pill' + (state.activities.owner ? " active" : "") + '" id="crmActFOwner"><option value="">Owner</option>' +
      owners.map((o) => '<option value="' + esc(o) + '"' + (state.activities.owner === o ? " selected" : "") + ">" + esc(o) + "</option>").join("") + "</select>";
    const actBodyHtml =
      actRemStrip +
      '<div class="crm-selection-bar' + (actSelCount ? " is-open" : "") + '" id="crmActSelBar" aria-hidden="' + (actSelCount ? "false" : "true") + '">' +
      '<span class="crm-sel-count" id="crmActSelCount">' + actSelCount + (actSelCount === 1 ? " activity selected" : " activities selected") + "</span>" +
      '<button type="button" class="crm-sel-btn" id="crmActSelDone">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>' +
      "<span>Mark done</span></button>" +
      '<button type="button" class="crm-sel-btn" id="crmActSelDelete">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>' +
      "<span>Delete</span></button>" +
      '<button type="button" class="crm-sel-close" id="crmActSelClose" title="Clear selection" aria-label="Clear selection">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>' +
      "</div>" +

      '<div class="crm-grid-wrap"><table class="crm-grid-table"><thead><tr>' +
      '<th class="crm-chk-col"><input type="checkbox" id="crmActCheckAll" aria-label="Select all"></th>' +
      '<th class="crm-chk-col" title="Completed">Done</th><th>Activity</th><th>Type</th><th>Linked To</th><th>Priority</th><th>Due Date</th><th>Owner</th>' +
      "</tr></thead><tbody>" +
      (rows.length
        ? rows.map((a) => {
            const isOver = !a.is_done && a.due_at && String(a.due_at).slice(0, 10) < td;
            const chips = [];
            if (a.contact_id) chips.push('<button type="button" class="crm-cell-name" style="font-size:12.5px;" data-crm-open-contact="' + a.contact_id + '">' + esc(a.contact_name || "Company #" + a.contact_id) + "</button>");
            if (a.deal_id) chips.push('<button type="button" class="crm-cell-name" style="font-size:12.5px;" data-crm-open-deal="' + a.deal_id + '">' + esc(a.deal_name || "Deal #" + a.deal_id) + "</button>");
            if (a.lead_id) chips.push('<button type="button" class="crm-cell-name" style="font-size:12.5px;" data-crm-open-lead="' + a.lead_id + '">' + esc(a.lead_name || "Lead #" + a.lead_id) + "</button>");
            const priTone = a.priority === "high" ? "red" : a.priority === "low" ? "gray" : "blue";
            return "<tr>" +
              '<td class="crm-chk-col"><input type="checkbox" data-crm-act-chk="' + a.id + '"' + (state.activities.selected.has(a.id) ? " checked" : "") + "></td>" +
              '<td class="crm-chk-col"><input type="checkbox" data-crm-act-toggle="' + a.id + '"' + (a.is_done ? " checked" : "") + ' title="Toggle completed"></td>' +
              '<td><strong style="' + (a.is_done ? "text-decoration:line-through;opacity:.6;" : "") + '">' + esc(a.subject) + "</strong></td>" +
              "<td>" + pill(ACT_META[a.type]?.label || a.type, ACT_META[a.type]?.tone || "gray") + "</td>" +
              "<td>" + (chips.length ? chips.join(" · ") : '<span class="crm-cell-empty">—</span>') + "</td>" +
              "<td>" + pill(a.priority || "normal", priTone) + "</td>" +
              '<td class="' + (isOver ? "crm-overdue" : "") + '">' + esc(fmtDate(a.due_at)) + "</td>" +
              "<td>" + (a.owner_name ? esc(a.owner_name) : '<span class="crm-cell-empty">—</span>') + "</td>" +
              "</tr>";
          }).join("")
        : '<tr><td colspan="8" style="text-align:center;padding:34px 16px;color:#6b7280;">No activities match this view.</td></tr>') +
      "</tbody></table></div>";

    document.getElementById("main").innerHTML = '<div class="ios-sales">' + window.jbPdShell.render({
      parent: "CRM",
      parentJump: "crm_overview",
      title: "Activities & Tasks",
      searchId: "crmActSearch",
      searchPlaceholder: "Search Activities & Tasks",
      searchValue: state.activities.search || "",
      splitBtn: {
        label: "+ Activity",
        attrs: 'id="crmActNew"',
        menuItems: [
          { label: "Log task", attrs: 'data-crm-act-new-type="task"' },
          { label: "Log call", attrs: 'data-crm-act-new-type="call"' },
          { label: "Log meeting", attrs: 'data-crm-act-new-type="meeting"' },
          { label: "Log email", attrs: 'data-crm-act-new-type="email"' },
          { label: "Log note", attrs: 'data-crm-act-new-type="note"' },
        ],
      },
      countText: rows.length + (rows.length === 1 ? " activity" : " activities"),
      refreshId: "crmActRefresh",
      filterHtml: actFiltersHtml,
      condBarHtml: actTabsHtml,
      bodyHtml: actBodyHtml,
    }) + "</div>";
    window.jbPdShell.wire(() => render());
    document.getElementById("crmActNew")?.addEventListener("click", () => openActivityModal({ type: "task" }));
    document.querySelectorAll("[data-crm-act-new-type]").forEach((b) => {
      b.addEventListener("click", () => openActivityModal({ type: b.getAttribute("data-crm-act-new-type") || "task" }));
    });
    if (typeof window.jbCrmBindReminderStripEvents === "function") window.jbCrmBindReminderStripEvents(document.getElementById("main"), cid, () => renderActivitiesIndex(cid));
    document.getElementById("crmActSearch")?.addEventListener("input", (ev) => { state.activities.search = ev.target.value; render(); });
    document.getElementById("crmActFType")?.addEventListener("change", (ev) => { state.activities.type = ev.target.value; render(); });
    document.getElementById("crmActFPri")?.addEventListener("change", (ev) => { state.activities.priority = ev.target.value; render(); });
    document.getElementById("crmActFOwner")?.addEventListener("change", (ev) => { state.activities.owner = ev.target.value; render(); });
    document.querySelectorAll("[data-crm-act-tab]").forEach((b) => {
      b.addEventListener("click", () => { state.activities.tab = b.getAttribute("data-crm-act-tab"); render(); });
    });

    const actSelBar = document.getElementById("crmActSelBar");
    const actSelCountEl = document.getElementById("crmActSelCount");
    const actCheckAllEl = document.getElementById("crmActCheckAll");
    const visibleActIds = new Set(rows.map((r) => r.id));
    [...state.activities.selected].forEach((id) => { if (!visibleActIds.has(id)) state.activities.selected.delete(id); });
    function syncActSelectionUi() {
      const n = state.activities.selected.size;
      if (actSelBar) {
        actSelBar.classList.toggle("is-open", n > 0);
        actSelBar.setAttribute("aria-hidden", String(n === 0));
      }
      if (actSelCountEl && n > 0) actSelCountEl.textContent = n + (n === 1 ? " activity selected" : " activities selected");
      if (actCheckAllEl) {
        actCheckAllEl.checked = rows.length > 0 && n === rows.length;
        actCheckAllEl.indeterminate = n > 0 && n < rows.length;
      }
    }
    syncActSelectionUi();
    actCheckAllEl?.addEventListener("change", (ev) => {
      const checked = ev.target.checked;
      state.activities.selected.clear();
      if (checked) rows.forEach((r) => state.activities.selected.add(r.id));
      document.querySelectorAll("[data-crm-act-chk]").forEach((c) => { c.checked = checked; });
      syncActSelectionUi();
    });
    document.querySelectorAll("[data-crm-act-chk]").forEach((box) => {
      box.addEventListener("change", () => {
        const id = Number(box.getAttribute("data-crm-act-chk"));
        if (box.checked) state.activities.selected.add(id); else state.activities.selected.delete(id);
        syncActSelectionUi();
      });
    });
    document.getElementById("crmActSelClose")?.addEventListener("click", () => {
      state.activities.selected.clear();
      document.querySelectorAll("[data-crm-act-chk]").forEach((c) => { c.checked = false; });
      syncActSelectionUi();
    });
    document.getElementById("crmActSelDone")?.addEventListener("click", async () => {
      const ids = [...state.activities.selected];
      if (!ids.length) return;
      for (const id of ids) await crmWrite("crm_toggle_activity_done", { client: cid, id, is_done: true });
      state.activities.selected.clear();
      notice("Marked " + ids.length + " done.", true);
      render();
    });
    document.getElementById("crmActSelDelete")?.addEventListener("click", () => {
      const ids = [...state.activities.selected];
      if (!ids.length) return;
      confirmModal("Delete selected activities", "Delete " + ids.length + (ids.length === 1 ? " selected activity?" : " selected activities?"), async () => {
        for (const id of ids) await crmWrite("crm_delete_activity", { client: cid, id });
        state.activities.selected.clear();
        notice("Selected activities deleted.", true);
        render();
      });
    });
  }

  // -------------------- Global Delegated Handlers --------------------
  document.addEventListener("click", async (ev) => {
    const openLead = ev.target.closest("[data-crm-open-lead]");
    if (openLead) return openLeadDetail(openLead.getAttribute("data-crm-open-lead"));

    const openDeal = ev.target.closest("[data-crm-open-deal]");
    if (openDeal) return openDealDetail(openDeal.getAttribute("data-crm-open-deal"));

    const openCt = ev.target.closest("[data-crm-open-contact]");
    if (openCt) return openContactDetail(openCt.getAttribute("data-crm-open-contact"));

    const qa = ev.target.closest("[data-crm-qa]");
    if (qa) {
      return openActivityModal({
        type: qa.getAttribute("data-crm-qa"),
        lead_id: qa.getAttribute("data-lead-id") ? Number(qa.getAttribute("data-lead-id")) : null,
        deal_id: qa.getAttribute("data-deal-id") ? Number(qa.getAttribute("data-deal-id")) : null,
        contact_id: qa.getAttribute("data-contact-id") ? Number(qa.getAttribute("data-contact-id")) : null,
      });
    }

    const compType = ev.target.closest("[data-crm-comp-type]");
    if (compType) {
      const form = compType.closest("form");
      const t = compType.getAttribute("data-crm-comp-type");
      form.querySelectorAll("[data-crm-comp-type]").forEach((b) => b.classList.toggle("on", b === compType));
      const inp = form.querySelector('input[name="type"]');
      if (inp) inp.value = t;
      state.leadDetail.composerType = t;
      return;
    }

    const delAct = ev.target.closest("[data-crm-act-del]");
    if (delAct) {
      const id = Number(delAct.getAttribute("data-crm-act-del"));
      confirmModal("Delete activity", "Delete this activity from the timeline?", async () => {
        await crmWrite("crm_delete_activity", { client: client(), id });
        notice("Activity deleted.", true);
        if (typeof render === "function") render();
      });
    }
  });

  document.addEventListener("change", async (ev) => {
    const toggle = ev.target.closest("[data-crm-act-toggle]");
    if (toggle) {
      try {
        await crmWrite("crm_toggle_activity_done", {
          client: client(),
          id: Number(toggle.getAttribute("data-crm-act-toggle")),
          done: toggle.checked,
        });
        if (typeof render === "function") render();
      } catch (e) { notice(e.message || String(e), false); }
    }
  });

  document.addEventListener("submit", async (ev) => {
    const comp = ev.target.closest("[data-crm-composer]");
    if (!comp) return;
    ev.preventDefault();
    const fd = new FormData(comp);
    try {
      await crmWrite("crm_save_activity", {
        client: client(),
        type: fd.get("type") || "note",
        subject: fd.get("subject"),
        body: fd.get("body"),
        due_at: fd.get("due_at") || null,
        lead_id: comp.getAttribute("data-lead-id") ? Number(comp.getAttribute("data-lead-id")) : null,
        deal_id: comp.getAttribute("data-deal-id") ? Number(comp.getAttribute("data-deal-id")) : null,
        contact_id: comp.getAttribute("data-contact-id") ? Number(comp.getAttribute("data-contact-id")) : null,
      });
      notice("Activity logged.", true);
      if (typeof render === "function") render();
    } catch (e) { notice(e.message || String(e), false); }
  });

  // Keyboard shortcut "/" focuses CRM search bar
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "/" && !ev.ctrlKey && !ev.metaKey && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "")) {
      const s = document.querySelector("#main .crm-search");
      if (s) { ev.preventDefault(); s.focus(); }
    }
  });

  // Export shared helpers for books-crm-deals.js and books-contacts.js
  window.jbCrmOpenLead = openLeadDetail;
  window.jbCrmOpenDeal = openDealDetail;
  window.jbCrmOpenContact = openContactDetail;
  window.JBCrm = {
    api: crmApi, write: crmWrite, client, currency, money, esc, today, fmtDate, fmtDateTime,
    initials, notice, exportCsv, pill, statusBadge, ratingBadge, lifecycleBadge, forecastBadge,
    LIFECYCLE_META, FORECAST_META, ACT_META,
    openLeadModal, openConvertLeadModal, openDealModal, openCompanyModal, openActivityModal, openSaveViewModal, confirmModal, openCrmDrawer, closeCrmDrawer,
    renderQuickActions, renderActivityComposer, renderTimeline,
    openLeadDetail, openDealDetail, openContactDetail,
  };

  async function jbHandleCrmTab(cid) {
    const cur = tab;
    if (cur === "crm_overview") { await renderCrmOverview(cid); return true; }
    if (cur === "crm_leads") { await renderLeadsIndex(cid); return true; }
    if (cur === "crm_lead_detail") { await renderLeadDetail(cid); return true; }
    if (cur === "crm_companies") { await renderCompaniesIndex(cid); return true; }
    if (cur === "crm_activities") { await renderActivitiesIndex(cid); return true; }
    if (cur === "crm_settings" && typeof window.jbRenderCrmSettings === "function") { await window.jbRenderCrmSettings(cid); return true; }
    return false;
  }

  function installCrmWrapper() {
    if (typeof booksHandleTab !== "function") return false;
    if (booksHandleTab.__jbCrmWrapper) return true;
    const prev = booksHandleTab;
    const wrapped = async function booksHandleTabCrm(cid) {
      if (CRM_TABS.has(tab)) {
        const pageTitleEl = document.getElementById("pageTitle");
        if (pageTitleEl) { pageTitleEl.hidden = true; pageTitleEl.textContent = ""; }
        const filters = document.querySelector(".page-filters");
        if (filters) filters.style.display = "none";
        try {
          const handled = await jbHandleCrmTab(cid);
          if (handled) return true;
        } catch (e) {
          console.error(e);
          notice(e.message || String(e), false);
          return true;
        }
      }
      return prev(cid);
    };
    wrapped.__jbCrmWrapper = true;
    booksHandleTab = wrapped;
    return true;
  }
  const _waitCrm = setInterval(() => { if (installCrmWrapper()) clearInterval(_waitCrm); }, 30);
  setTimeout(() => clearInterval(_waitCrm), 15000);
})();
