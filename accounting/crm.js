// JournalBot CRM backend module: Leads, Deals, Pipelines, Activities, Unified Timeline, Overview Analytics & Saved Views.
import { ensureDefaultPipeline } from "./crm-schema.mjs";
import * as crmSme from "./crm-sme.mjs";

const fail = (msg) => { const e = new Error(msg); e.status = 400; throw e; };
const toCents = (val) => {
  if (val === undefined || val === null || val === "") return 0;
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
};
const fromCents = (c) => Math.round(Number(c || 0)) / 100;
const todayHK = () => new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);

const VALID_LEAD_STATUSES = new Set(["new", "contacted", "qualified", "unqualified", "converted"]);
const VALID_RATINGS = new Set(["hot", "warm", "cold"]);
const VALID_FORECAST = new Set(["pipeline", "best_case", "commit", "closed", "closed_won", "closed_lost"]);
const VALID_ACT_TYPES = new Set(["note", "call", "email", "meeting", "task"]);
const VALID_PRIORITIES = new Set(["low", "normal", "high"]);

export class Crm {
  constructor(ledger, trade, books) {
    this.ledger = ledger;
    this.db = ledger.db;
    this.trade = trade;
    this.books = books;
  }

  async #client(clientRef) {
    return this.ledger.getClient(clientRef);
  }

  #fmtLead(r) {
    if (!r) return null;
    return {
      ...r,
      id: Number(r.id),
      client_id: Number(r.client_id),
      estimated_value_cents: Number(r.estimated_value_cents || 0),
      estimated_value: fromCents(r.estimated_value_cents),
      converted_contact_id: r.converted_contact_id ? Number(r.converted_contact_id) : null,
      converted_deal_id: r.converted_deal_id ? Number(r.converted_deal_id) : null,
      custom_fields: crmSme.parseCustomFields(r.custom_fields_json),
    };
  }

  #fmtDeal(r, stageMap) {
    if (!r) return null;
    const st = stageMap ? stageMap.get(Number(r.stage_id)) : null;
    const prob = r.probability_override != null && r.probability_override !== ""
      ? Number(r.probability_override)
      : (st ? Number(st.probability) : 0);
    const amountCents = Number(r.amount_cents || 0);
    const weightedCents = Math.round(amountCents * (prob / 100));
    return {
      ...r,
      id: Number(r.id),
      client_id: Number(r.client_id),
      pipeline_id: Number(r.pipeline_id),
      stage_id: Number(r.stage_id),
      contact_id: r.contact_id ? Number(r.contact_id) : null,
      amount_cents: amountCents,
      amount: fromCents(amountCents),
      probability: prob,
      weighted_amount_cents: weightedCents,
      weighted_amount: fromCents(weightedCents),
      stage_name: st ? st.name : (r.stage_name || ""),
      stage_color: st ? st.color : (r.stage_color || "#2563eb"),
      stage_position: st ? Number(st.position) : Number(r.stage_position || 0),
      stage_is_won: st ? Boolean(st.is_won) : Boolean(r.stage_is_won),
      stage_is_lost: st ? Boolean(st.is_lost) : Boolean(r.stage_is_lost),
      stage_guidance: st ? st.guidance : (r.stage_guidance || ""),
      custom_fields: crmSme.parseCustomFields(r.custom_fields_json),
    };
  }

  #fmtActivity(r) {
    if (!r) return null;
    return {
      ...r,
      id: Number(r.id),
      client_id: Number(r.client_id),
      lead_id: r.lead_id ? Number(r.lead_id) : null,
      deal_id: r.deal_id ? Number(r.deal_id) : null,
      contact_id: r.contact_id ? Number(r.contact_id) : null,
      is_done: Boolean(r.completed_at),
    };
  }

  async #stageMap(clientId) {
    await ensureDefaultPipeline(this.db, clientId);
    const stages = await this.db.all(
      "SELECT s.* FROM crm_stages s JOIN crm_pipelines p ON p.id = s.pipeline_id WHERE p.client_id = ? ORDER BY s.position ASC, s.id ASC",
      clientId
    );
    const map = new Map();
    for (const s of stages) map.set(Number(s.id), { ...s, id: Number(s.id), pipeline_id: Number(s.pipeline_id), position: Number(s.position), probability: Number(s.probability) });
    return map;
  }

  async listPipelines(clientRef) {
    const c = await this.#client(clientRef);
    await ensureDefaultPipeline(this.db, c.id);
    const pipelines = await this.db.all(
      "SELECT * FROM crm_pipelines WHERE client_id=? ORDER BY is_default DESC, id ASC",
      c.id
    );
    const stages = await this.db.all(
      "SELECT s.* FROM crm_stages s JOIN crm_pipelines p ON p.id = s.pipeline_id WHERE p.client_id = ? ORDER BY s.position ASC, s.id ASC",
      c.id
    );
    return pipelines.map((p) => ({
      ...p,
      id: Number(p.id),
      client_id: Number(p.client_id),
      stages: stages
        .filter((s) => Number(s.pipeline_id) === Number(p.id))
        .map((s) => ({
          ...s,
          id: Number(s.id),
          pipeline_id: Number(s.pipeline_id),
          position: Number(s.position),
          probability: Number(s.probability),
          is_won: Boolean(s.is_won),
          is_lost: Boolean(s.is_lost),
        })),
    }));
  }

  async overview(clientRef, { date_range = "all", owner = "", _actor } = {}) {
    const c = await this.#client(clientRef);
    const pipelines = await this.listPipelines(c.id);
    const defaultPipeline = pipelines[0] || null;
    const stageMap = await this.#stageMap(c.id);
    const today = todayHK();

    let cutoffIso = null;
    if (date_range === "30d" || date_range === "last_30_days") {
      cutoffIso = new Date(Date.now() - 30 * 86400 * 1000).toISOString();
    } else if (date_range === "90d" || date_range === "last_90_days") {
      cutoffIso = new Date(Date.now() - 90 * 86400 * 1000).toISOString();
    } else if (date_range === "this_month") {
      cutoffIso = today.slice(0, 7) + "-01T00:00:00Z";
    } else if (date_range === "this_quarter") {
      const m = Number(today.slice(5, 7));
      const qStart = String(Math.floor((m - 1) / 3) * 3 + 1).padStart(2, "0");
      cutoffIso = today.slice(0, 4) + "-" + qStart + "-01T00:00:00Z";
    }

    let dealRows = await this.db.all("SELECT * FROM crm_deals WHERE client_id=? ORDER BY updated_at DESC, id DESC", c.id);
    let leadRows = await this.db.all("SELECT * FROM crm_leads WHERE client_id=? ORDER BY created_at DESC, id DESC", c.id);
    let actRows = await this.db.all("SELECT * FROM crm_activities WHERE client_id=? ORDER BY created_at DESC, id DESC LIMIT 200", c.id);
    const perm = await crmSme.resolveActorPermission(this.db, c.id, _actor);
    dealRows = crmSme.filterByVisibility(dealRows, perm, "owner_name");
    leadRows = crmSme.filterByVisibility(leadRows, perm, "owner_name");
    actRows = crmSme.filterByVisibility(actRows, perm, "owner_name");

    const ownerFilter = String(owner || "").trim().toLowerCase();
    const ownerSet = new Set();
    for (const r of [...dealRows, ...leadRows, ...actRows]) {
      if (r.owner_name && String(r.owner_name).trim()) ownerSet.add(String(r.owner_name).trim());
    }

    if (ownerFilter) {
      dealRows = dealRows.filter((d) => String(d.owner_name || "").trim().toLowerCase() === ownerFilter);
      leadRows = leadRows.filter((l) => String(l.owner_name || "").trim().toLowerCase() === ownerFilter);
      actRows = actRows.filter((a) => String(a.owner_name || "").trim().toLowerCase() === ownerFilter);
    }

    const deals = dealRows.map((d) => this.#fmtDeal(d, stageMap));
    const leads = leadRows.map((l) => this.#fmtLead(l));
    const acts = actRows.map((a) => this.#fmtActivity(a));

    const inPeriod = (ts) => !cutoffIso || !ts || String(ts) >= cutoffIso;

    const openDeals = deals.filter((d) => !d.stage_is_won && !d.stage_is_lost);
    const wonDealsAll = deals.filter((d) => d.stage_is_won);
    const lostDealsAll = deals.filter((d) => d.stage_is_lost);
    const wonPeriod = wonDealsAll.filter((d) => inPeriod(d.closed_at || d.updated_at));
    const lostPeriod = lostDealsAll.filter((d) => inPeriod(d.closed_at || d.updated_at));

    const openPipelineCents = openDeals.reduce((s, d) => s + d.amount_cents, 0);
    const weightedPipelineCents = openDeals.reduce((s, d) => s + d.weighted_amount_cents, 0);
    const wonRevenueCents = wonPeriod.reduce((s, d) => s + d.amount_cents, 0);
    const closedCount = wonPeriod.length + lostPeriod.length;
    const winRatePct = closedCount > 0 ? Math.round((wonPeriod.length / closedCount) * 1000) / 10 : 0;
    const avgDealCents = deals.length > 0 ? Math.round(deals.reduce((s, d) => s + d.amount_cents, 0) / deals.length) : 0;

    const periodLeads = leads.filter((l) => inPeriod(l.created_at));
    const activeLeads = leads.filter((l) => l.status !== "converted" && l.status !== "unqualified");
    const newLeadsCount = periodLeads.filter((l) => l.status === "new").length;

    const openTasks = acts.filter((a) => a.type === "task" && !a.is_done);
    const overdueTasks = openTasks.filter((a) => a.due_at && String(a.due_at).slice(0, 10) < today);
    const dueTodayTasks = openTasks.filter((a) => a.due_at && String(a.due_at).slice(0, 10) === today);

    const stagesList = defaultPipeline ? defaultPipeline.stages : Array.from(stageMap.values());
    const dealsByStage = stagesList.map((st) => {
      const items = deals.filter((d) => d.stage_id === st.id);
      return {
        stage_id: st.id,
        name: st.name,
        color: st.color,
        probability: st.probability,
        is_won: st.is_won,
        is_lost: st.is_lost,
        count: items.length,
        amount: fromCents(items.reduce((s, d) => s + d.amount_cents, 0)),
        weighted_amount: fromCents(items.reduce((s, d) => s + d.weighted_amount_cents, 0)),
      };
    });

    const forecastOrder = [
      { key: "pipeline", label: "Pipeline", color: "#2563eb" },
      { key: "best_case", label: "Best Case", color: "#9333ea" },
      { key: "commit", label: "Commit", color: "#d97706" },
      { key: "closed", label: "Closed", color: "#16a34a" },
    ];
    const forecastBreakdown = forecastOrder.map((fc) => {
      const items = deals.filter((d) => {
        if (fc.key === "closed") return d.stage_is_won || d.forecast_category === "closed";
        return !d.stage_is_won && !d.stage_is_lost && d.forecast_category === fc.key;
      });
      return {
        category: fc.key,
        label: fc.label,
        color: fc.color,
        count: items.length,
        amount: fromCents(items.reduce((s, d) => s + d.amount_cents, 0)),
        weighted_amount: fromCents(items.reduce((s, d) => s + d.weighted_amount_cents, 0)),
      };
    });

    const srcCounts = new Map();
    for (const l of periodLeads) {
      const src = String(l.source || "Direct / Other").trim() || "Direct / Other";
      srcCounts.set(src, (srcCounts.get(src) || 0) + 1);
    }
    const leadsBySource = Array.from(srcCounts.entries())
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count);

    const upcomingCloses = openDeals
      .slice()
      .sort((a, b) => String(a.expected_close_date || "9999-99-99").localeCompare(String(b.expected_close_date || "9999-99-99")))
      .slice(0, 8);

    const recentActivities = acts.slice(0, 10);

    return {
      currency: c.currency || "HKD",
      date_range,
      owner,
      owners: Array.from(ownerSet).sort(),
      kpis: {
        open_pipeline_total: fromCents(openPipelineCents),
        open_deals_count: openDeals.length,
        weighted_pipeline_total: fromCents(weightedPipelineCents),
        won_revenue_total: fromCents(wonRevenueCents),
        won_deals_count: wonPeriod.length,
        win_rate_pct: winRatePct,
        avg_deal_size: fromCents(avgDealCents),
        total_leads: leads.length,
        active_leads: activeLeads.length,
        new_leads: newLeadsCount,
        overdue_tasks: overdueTasks.length,
        due_today_tasks: dueTodayTasks.length,
      },
      deals_by_stage: dealsByStage,
      forecast_breakdown: forecastBreakdown,
      leads_by_source: leadsBySource,
      upcoming_closes: upcomingCloses,
      overdue_task_items: overdueTasks.slice(0, 8),
      recent_activities: recentActivities,
    };
  }

  async listLeads(clientRef, { status, source, rating, owner, search, _actor } = {}) {
    const c = await this.#client(clientRef);
    const perm = await crmSme.resolveActorPermission(this.db, c.id, _actor);
    let rows = await this.db.all("SELECT * FROM crm_leads WHERE client_id=? ORDER BY updated_at DESC, id DESC", c.id);
    rows = crmSme.filterByVisibility(rows, perm, "owner_name");
    if (status) rows = rows.filter((r) => r.status === status);
    if (source) rows = rows.filter((r) => String(r.source || "").toLowerCase() === String(source).toLowerCase());
    if (rating) rows = rows.filter((r) => r.rating === rating);
    if (owner) rows = rows.filter((r) => String(r.owner_name || "").toLowerCase() === String(owner).toLowerCase());
    if (search) {
      const q = String(search).toLowerCase().trim();
      rows = rows.filter((r) =>
        [r.name, r.company_name, r.job_title, r.email, r.phone, r.source, r.owner_name]
          .some((v) => String(v || "").toLowerCase().includes(q))
      );
    }
    return rows.map((r) => this.#fmtLead(r));
  }

  async getLead(clientRef, { id, _actor } = {}) {
    const c = await this.#client(clientRef);
    const perm = await crmSme.resolveActorPermission(this.db, c.id, _actor);
    const row = await this.db.get("SELECT * FROM crm_leads WHERE client_id=? AND id=?", c.id, Number(id));
    if (!row) fail("Lead not found");
    if (!crmSme.filterByVisibility([row], perm, "owner_name").length) { const e = new Error("You do not have access to this lead."); e.status = 403; throw e; }
    const lead = this.#fmtLead(row);
    const activities = (await this.db.all(
      "SELECT * FROM crm_activities WHERE client_id=? AND lead_id=? ORDER BY created_at DESC, id DESC",
      c.id,
      lead.id
    )).map((a) => this.#fmtActivity(a));
    let converted_contact = null;
    if (lead.converted_contact_id) {
      converted_contact = await this.db.get("SELECT id, name, email, phone, type FROM contacts WHERE client_id=? AND id=?", c.id, lead.converted_contact_id);
    }
    let converted_deal = null;
    if (lead.converted_deal_id) {
      const d = await this.db.get("SELECT * FROM crm_deals WHERE client_id=? AND id=?", c.id, lead.converted_deal_id);
      if (d) converted_deal = this.#fmtDeal(d, await this.#stageMap(c.id));
    }
    return { ...lead, activities, converted_contact, converted_deal };
  }

  async saveLead(clientRef, a = {}) {
    const c = await this.#client(clientRef);
    const name = String(a.name || "").trim();
    if (!name) fail("Lead name is required");
    const status = VALID_LEAD_STATUSES.has(a.status) ? a.status : "new";
    const rating = VALID_RATINGS.has(a.rating) ? a.rating : "warm";
    const estCents = a.estimated_value_cents != null ? Number(a.estimated_value_cents) : toCents(a.estimated_value);
    const currency = String(a.currency || c.currency || "HKD").trim().toUpperCase();

    if (a.id) {
      const existing = await this.db.get("SELECT * FROM crm_leads WHERE client_id=? AND id=?", c.id, Number(a.id));
      if (!existing) fail("Lead not found");
      const nextCf = a.custom_fields !== undefined ? crmSme.normalizeCustomFields(a.custom_fields) : crmSme.parseCustomFields(existing.custom_fields_json);
      await this.db.run(
        "UPDATE crm_leads SET name=?, company_name=?, job_title=?, email=?, phone=?, source=?, status=?, rating=?, owner_name=?, estimated_value_cents=?, currency=?, notes=?, custom_fields_json=?::jsonb, updated_at=NOW() WHERE client_id=? AND id=?",
        name,
        String(a.company_name ?? existing.company_name ?? "").trim(),
        String(a.job_title ?? existing.job_title ?? "").trim(),
        String(a.email ?? existing.email ?? "").trim(),
        String(a.phone ?? existing.phone ?? "").trim(),
        String(a.source ?? existing.source ?? "").trim(),
        status,
        rating,
        String(a.owner_name ?? existing.owner_name ?? "").trim(),
        estCents,
        currency,
        String(a.notes ?? existing.notes ?? ""),
        JSON.stringify(nextCf),
        c.id,
        Number(a.id)
      );
      return this.getLead(c.id, { id: Number(a.id) });
    }

    const cf = crmSme.normalizeCustomFields(a.custom_fields || {});
    const { lastInsertRowid } = await this.db.insert(
      "INSERT INTO crm_leads (client_id, name, company_name, job_title, email, phone, source, status, rating, owner_name, estimated_value_cents, currency, notes, custom_fields_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?::jsonb)",
      c.id,
      name,
      String(a.company_name || "").trim(),
      String(a.job_title || "").trim(),
      String(a.email || "").trim(),
      String(a.phone || "").trim(),
      String(a.source || "").trim(),
      status,
      rating,
      String(a.owner_name || a._actor?.actorName || "").trim(),
      estCents,
      currency,
      String(a.notes || ""),
      JSON.stringify(cf)
    );
    return this.getLead(c.id, { id: lastInsertRowid });
  }

  async deleteLead(clientRef, { id, _actor } = {}) {
    const c = await this.#client(clientRef);
    crmSme.assertCanDelete(await crmSme.resolveActorPermission(this.db, c.id, _actor));
    const res = await this.db.run("DELETE FROM crm_leads WHERE client_id=? AND id=?", c.id, Number(id));
    if (!res.changes) fail("Lead not found");
    return { deleted: true, id: Number(id) };
  }

  async convertLead(clientRef, a = {}) {
    const c = await this.#client(clientRef);
    const leadRow = await this.db.get("SELECT * FROM crm_leads WHERE client_id=? AND id=?", c.id, Number(a.id));
    if (!leadRow) fail("Lead not found");
    if (leadRow.status === "converted" && leadRow.converted_contact_id) {
      fail("Lead is already converted");
    }

    const pipelineId = await ensureDefaultPipeline(this.db, c.id);
    const stages = await this.db.all("SELECT * FROM crm_stages WHERE pipeline_id=? ORDER BY position ASC, id ASC", pipelineId);
    const defaultStageId = Number(a.stage_id || (stages[0] && stages[0].id));

    return this.ledger.transaction(async () => {
      let contactId = null;
      let contactName = "";

      if (a.contact_mode === "existing" && a.contact_id) {
        const ct = await this.db.get("SELECT * FROM contacts WHERE client_id=? AND id=?", c.id, Number(a.contact_id));
        if (!ct) fail("Selected existing contact not found");
        contactId = Number(ct.id);
        contactName = ct.name;
        await this.db.run(
          "UPDATE contacts SET lifecycle_stage=CASE WHEN lifecycle_stage='lead' OR lifecycle_stage='' THEN 'opportunity' ELSE lifecycle_stage END WHERE id=?",
          contactId
        );
      } else {
        const cname = String(a.company_name || leadRow.company_name || leadRow.name).trim();
        const existingByName = await this.db.get("SELECT * FROM contacts WHERE client_id=? AND lower(name)=lower(?)", c.id, cname);
        if (existingByName) {
          contactId = Number(existingByName.id);
          contactName = existingByName.name;
        } else {
          const parts = String(leadRow.name || "").trim().split(/\s+/);
          const first = parts[0] || "";
          const last = parts.slice(1).join(" ");
          const ctype = ["customer", "supplier", "both"].includes(a.contact_type) ? a.contact_type : "customer";
          const { lastInsertRowid } = await this.db.insert(
            "INSERT INTO contacts (client_id, name, type, email, phone, notes, first_name, last_name, lifecycle_stage, lead_status, owner_user_id, source) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            c.id,
            cname,
            ctype,
            leadRow.email || "",
            leadRow.phone || "",
            leadRow.notes || "",
            first,
            last,
            a.create_deal === false ? "salesqualifiedlead" : "opportunity",
            "converted",
            String(a.owner_name || leadRow.owner_name || ""),
            leadRow.source || ""
          );
          contactId = Number(lastInsertRowid);
          contactName = cname;
          if (leadRow.name && leadRow.name.toLowerCase() !== cname.toLowerCase()) {
            await this.db.run(
              "INSERT INTO contact_people (contact_id, first_name, last_name, email, include_in_emails, is_primary) VALUES (?,?,?,?,1,1)",
              contactId, first, last, leadRow.email || ""
            );
          }
        }
      }

      let dealId = null;
      if (a.create_deal !== false) {
        const dname = String(a.deal_name || (contactName + " - Opportunity")).trim();
        const amountCents = a.deal_amount != null && a.deal_amount !== ""
          ? toCents(a.deal_amount)
          : Number(leadRow.estimated_value_cents || 0);
        const closeDate = a.expected_close_date || new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10);
        const { lastInsertRowid } = await this.db.insert(
          "INSERT INTO crm_deals (client_id, name, pipeline_id, stage_id, contact_id, contact_name, amount_cents, currency, expected_close_date, forecast_category, owner_name, source, description) VALUES (?,?,?,?,?,?,?,?,?,'pipeline',?,?,?)",
          c.id,
          dname,
          pipelineId,
          defaultStageId,
          contactId,
          contactName,
          amountCents,
          leadRow.currency || c.currency || "HKD",
          closeDate,
          String(a.owner_name || leadRow.owner_name || ""),
          leadRow.source || "",
          leadRow.notes || ""
        );
        dealId = Number(lastInsertRowid);
        await this.db.run(
          "INSERT INTO crm_deal_stage_history (deal_id, from_stage_id, to_stage_id, changed_by) VALUES (?, NULL, ?, ?)",
          dealId,
          defaultStageId,
          String(a.owner_name || leadRow.owner_name || "System")
        );
      }

      await this.db.run(
        "UPDATE crm_activities SET contact_id = COALESCE(contact_id, ?), deal_id = COALESCE(deal_id, ?), updated_at = NOW() WHERE client_id = ? AND lead_id = ?",
        contactId,
        dealId,
        c.id,
        leadRow.id
      );

      await this.db.run(
        "UPDATE crm_leads SET status='converted', converted_contact_id=?, converted_deal_id=?, converted_at=NOW(), updated_at=NOW() WHERE client_id=? AND id=?",
        contactId,
        dealId,
        c.id,
        leadRow.id
      );

      return {
        converted: true,
        lead_id: Number(leadRow.id),
        contact_id: contactId,
        contact_name: contactName,
        deal_id: dealId,
      };
    });
  }

  async listDeals(clientRef, { pipeline_id, stage_id, owner, forecast_category, contact_id, status, search, _actor } = {}) {
    const c = await this.#client(clientRef);
    const perm = await crmSme.resolveActorPermission(this.db, c.id, _actor);
    const stageMap = await this.#stageMap(c.id);
    let rows = await this.db.all("SELECT * FROM crm_deals WHERE client_id=? ORDER BY updated_at DESC, id DESC", c.id);
    rows = crmSme.filterByVisibility(rows, perm, "owner_name");
    let deals = rows.map((r) => this.#fmtDeal(r, stageMap));

    if (pipeline_id) deals = deals.filter((d) => d.pipeline_id === Number(pipeline_id));
    if (stage_id) deals = deals.filter((d) => d.stage_id === Number(stage_id));
    if (contact_id) deals = deals.filter((d) => d.contact_id === Number(contact_id));
    if (owner) deals = deals.filter((d) => String(d.owner_name || "").toLowerCase() === String(owner).toLowerCase());
    if (forecast_category) deals = deals.filter((d) => d.forecast_category === forecast_category);
    if (status === "open") deals = deals.filter((d) => !d.stage_is_won && !d.stage_is_lost);
    else if (status === "won") deals = deals.filter((d) => d.stage_is_won);
    else if (status === "lost") deals = deals.filter((d) => d.stage_is_lost);
    else if (status === "closing_month") {
      const ym = todayHK().slice(0, 7);
      deals = deals.filter((d) => !d.stage_is_won && !d.stage_is_lost && String(d.expected_close_date || "").startsWith(ym));
    }
    if (search) {
      const q = String(search).toLowerCase().trim();
      deals = deals.filter((d) =>
        [d.name, d.contact_name, d.owner_name, d.source, d.stage_name, d.quote_number, d.invoice_number]
          .some((v) => String(v || "").toLowerCase().includes(q))
      );
    }
    return deals;
  }

  async getDeal(clientRef, { id, _actor } = {}) {
    const c = await this.#client(clientRef);
    const perm = await crmSme.resolveActorPermission(this.db, c.id, _actor);
    const stageMap = await this.#stageMap(c.id);
    const row = await this.db.get("SELECT * FROM crm_deals WHERE client_id=? AND id=?", c.id, Number(id));
    if (!row) fail("Deal not found");
    if (!crmSme.filterByVisibility([row], perm, "owner_name").length) { const e = new Error("You do not have access to this deal."); e.status = 403; throw e; }
    const deal = this.#fmtDeal(row, stageMap);
    const pipelines = await this.listPipelines(c.id);
    const pipeline = pipelines.find((p) => p.id === deal.pipeline_id) || pipelines[0];
    const history = (await this.db.all(
      "SELECT * FROM crm_deal_stage_history WHERE deal_id=? ORDER BY changed_at DESC, id DESC",
      deal.id
    )).map((h) => ({
      ...h,
      from_stage_name: h.from_stage_id && stageMap.get(Number(h.from_stage_id)) ? stageMap.get(Number(h.from_stage_id)).name : null,
      to_stage_name: stageMap.get(Number(h.to_stage_id)) ? stageMap.get(Number(h.to_stage_id)).name : "",
    }));
    const activities = (await this.db.all(
      "SELECT * FROM crm_activities WHERE client_id=? AND deal_id=? ORDER BY created_at DESC, id DESC",
      c.id,
      deal.id
    )).map((a) => this.#fmtActivity(a));

    let contact = null;
    let quotes = [];
    let invoices = [];
    let companyPeople = [];
    if (deal.contact_id) {
      contact = await this.db.get("SELECT id, name, email, phone, website, industry, lifecycle_stage FROM contacts WHERE client_id=? AND id=?", c.id, deal.contact_id);
      quotes = await this.db.all("SELECT id, number, date, expiry_date, status, memo FROM quotes WHERE client_id=? AND contact_id=? ORDER BY date DESC, id DESC LIMIT 20", c.id, deal.contact_id);
      invoices = await this.db.all("SELECT id, number, date, due_date, status, kind FROM documents WHERE client_id=? AND contact_id=? AND kind='invoice' ORDER BY date DESC, id DESC LIMIT 20", c.id, deal.contact_id);
      companyPeople = await this.db.all(
        "SELECT * FROM crm_company_people WHERE client_id=? AND contact_id=? ORDER BY is_primary DESC, id ASC",
        c.id,
        deal.contact_id
      );
    }

    const lineItemsRaw = await this.db.all(
      "SELECT * FROM crm_deal_line_items WHERE client_id=? AND deal_id=? ORDER BY sort_order ASC, id ASC",
      c.id,
      deal.id
    );
    const line_items = lineItemsRaw.map((li) => ({
      ...li,
      id: Number(li.id),
      deal_id: Number(li.deal_id),
      quantity: Number(li.quantity || 1),
      unit_price: fromCents(li.unit_price_cents),
      discount_pct: Number(li.discount_pct || 0),
      line_total: fromCents(li.line_total_cents),
    }));

    const dealPeople = await this.db.all(
      "SELECT p.*, dp.deal_role FROM crm_deal_people dp JOIN crm_company_people p ON p.id = dp.person_id WHERE dp.deal_id=? ORDER BY p.is_primary DESC, p.id ASC",
      deal.id
    );

    return {
      ...deal,
      stages: pipeline ? pipeline.stages : [],
      stage_history: history,
      activities,
      contact,
      quotes,
      invoices,
      line_items,
      people: dealPeople.map((p) => ({ ...p, id: Number(p.id), contact_id: Number(p.contact_id) })),
      company_people: companyPeople.map((p) => ({ ...p, id: Number(p.id), contact_id: Number(p.contact_id) })),
    };
  }

  async saveDeal(clientRef, a = {}) {
    const c = await this.#client(clientRef);
    const name = String(a.name || "").trim();
    if (!name) fail("Deal name is required");
    const defaultPipelineId = await ensureDefaultPipeline(this.db, c.id);
    const pipelineId = Number(a.pipeline_id || defaultPipelineId);
    const stages = await this.db.all("SELECT * FROM crm_stages WHERE pipeline_id=? ORDER BY position ASC, id ASC", pipelineId);
    if (!stages.length) fail("Pipeline has no stages");

    const stageId = Number(a.stage_id || stages[0].id);
    const targetStage = stages.find((s) => Number(s.id) === stageId);
    if (!targetStage) fail("Invalid stage");

    let contactId = a.contact_id ? Number(a.contact_id) : null;
    let contactName = String(a.contact_name || "").trim();
    if (contactId) {
      const ct = await this.db.get("SELECT id, name FROM contacts WHERE client_id=? AND id=?", c.id, contactId);
      if (ct) contactName = ct.name;
    }

    const amountCents = a.amount_cents != null ? Number(a.amount_cents) : toCents(a.amount);
    const currency = String(a.currency || c.currency || "HKD").trim().toUpperCase();
    const forecast = VALID_FORECAST.has(a.forecast_category)
      ? a.forecast_category
      : ((targetStage.is_won || targetStage.is_lost) ? "closed" : "pipeline");
    const probOverride = (a.probability_override === "" || a.probability_override === null || a.probability_override === undefined)
      ? null
      : Math.max(0, Math.min(100, Number(a.probability_override)));

    if (a.id) {
      const existing = await this.db.get("SELECT * FROM crm_deals WHERE client_id=? AND id=?", c.id, Number(a.id));
      if (!existing) fail("Deal not found");
      const stageChanged = Number(existing.stage_id) !== stageId;
      const isClosed = Boolean(targetStage.is_won || targetStage.is_lost);
      const nextCf = a.custom_fields !== undefined ? crmSme.normalizeCustomFields(a.custom_fields) : crmSme.parseCustomFields(existing.custom_fields_json);
      await this.db.run(
        "UPDATE crm_deals SET name=?, pipeline_id=?, stage_id=?, contact_id=?, contact_name=?, amount_cents=?, currency=?, expected_close_date=?, probability_override=?, forecast_category=?, owner_name=?, source=?, next_step=?, description=?, lost_reason=?, quote_number=?, invoice_number=?, custom_fields_json=?::jsonb, closed_at = CASE WHEN ? THEN COALESCE(closed_at, NOW()) ELSE NULL END, updated_at=NOW() WHERE client_id=? AND id=?",
        name,
        pipelineId,
        stageId,
        contactId,
        contactName,
        amountCents,
        currency,
        a.expected_close_date || null,
        probOverride,
        forecast,
        String(a.owner_name ?? existing.owner_name ?? "").trim(),
        String(a.source ?? existing.source ?? "").trim(),
        String(a.next_step ?? existing.next_step ?? "").trim(),
        String(a.description ?? existing.description ?? ""),
        String(a.lost_reason ?? existing.lost_reason ?? "").trim(),
        String(a.quote_number ?? existing.quote_number ?? "").trim(),
        String(a.invoice_number ?? existing.invoice_number ?? "").trim(),
        JSON.stringify(nextCf),
        isClosed,
        c.id,
        Number(a.id)
      );
      if (stageChanged) {
        await this.db.run(
          "INSERT INTO crm_deal_stage_history (deal_id, from_stage_id, to_stage_id, changed_by) VALUES (?,?,?,?)",
          Number(a.id),
          Number(existing.stage_id),
          stageId,
          String(a.owner_name || "User")
        );
      }
      return this.getDeal(c.id, { id: Number(a.id) });
    }

    const isClosed = Boolean(targetStage.is_won || targetStage.is_lost);
    const cf = crmSme.normalizeCustomFields(a.custom_fields || {});
    const { lastInsertRowid } = await this.db.insert(
      "INSERT INTO crm_deals (client_id, name, pipeline_id, stage_id, contact_id, contact_name, amount_cents, currency, expected_close_date, probability_override, forecast_category, owner_name, source, next_step, description, lost_reason, custom_fields_json, closed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?::jsonb, CASE WHEN ? THEN NOW() ELSE NULL END)",
      c.id,
      name,
      pipelineId,
      stageId,
      contactId,
      contactName,
      amountCents,
      currency,
      a.expected_close_date || null,
      probOverride,
      forecast,
      String(a.owner_name || a._actor?.actorName || "").trim(),
      String(a.source || "").trim(),
      String(a.next_step || "").trim(),
      String(a.description || ""),
      String(a.lost_reason || "").trim(),
      JSON.stringify(cf),
      isClosed
    );
    await this.db.run(
      "INSERT INTO crm_deal_stage_history (deal_id, from_stage_id, to_stage_id, changed_by) VALUES (?, NULL, ?, ?)",
      lastInsertRowid,
      stageId,
      String(a.owner_name || "User")
    );
    return this.getDeal(c.id, { id: lastInsertRowid });
  }

  async moveDealStage(clientRef, { id, stage_id, lost_reason = "", changed_by = "User" } = {}) {
    const c = await this.#client(clientRef);
    const deal = await this.db.get("SELECT * FROM crm_deals WHERE client_id=? AND id=?", c.id, Number(id));
    if (!deal) fail("Deal not found");
    const target = await this.db.get("SELECT * FROM crm_stages WHERE id=?", Number(stage_id));
    if (!target) fail("Stage not found");
    const isClosed = Boolean(target.is_won || target.is_lost);
    const forecast = isClosed ? "closed" : (deal.forecast_category === "closed" ? "pipeline" : deal.forecast_category);

    await this.db.run(
      "UPDATE crm_deals SET stage_id=?, forecast_category=?, lost_reason = CASE WHEN ? THEN ? ELSE lost_reason END, closed_at = CASE WHEN ? THEN COALESCE(closed_at, NOW()) ELSE NULL END, updated_at=NOW() WHERE client_id=? AND id=?",
      Number(stage_id),
      forecast,
      Boolean(target.is_lost),
      String(lost_reason || deal.lost_reason || "").trim(),
      isClosed,
      c.id,
      Number(id)
    );
    if (Number(deal.stage_id) !== Number(stage_id)) {
      await this.db.run(
        "INSERT INTO crm_deal_stage_history (deal_id, from_stage_id, to_stage_id, changed_by) VALUES (?,?,?,?)",
        Number(id),
        Number(deal.stage_id),
        Number(stage_id),
        String(changed_by || "User")
      );
    }
    if (target.is_won && deal.contact_id) {
      await this.db.run("UPDATE contacts SET lifecycle_stage='customer' WHERE id=?", deal.contact_id);
    }
    return this.getDeal(c.id, { id: Number(id) });
  }

  async deleteDeal(clientRef, { id, _actor } = {}) {
    const c = await this.#client(clientRef);
    crmSme.assertCanDelete(await crmSme.resolveActorPermission(this.db, c.id, _actor));
    const res = await this.db.run("DELETE FROM crm_deals WHERE client_id=? AND id=?", c.id, Number(id));
    if (!res.changes) fail("Deal not found");
    return { deleted: true, id: Number(id) };
  }

  async dealCreateQuote(clientRef, { id, description, account, expiry_date, memo } = {}) {
    const c = await this.#client(clientRef);
    const deal = await this.db.get("SELECT * FROM crm_deals WHERE client_id=? AND id=?", c.id, Number(id));
    if (!deal) fail("Deal not found");
    if (!deal.contact_id) fail("Link a Company / Contact to this deal before creating a quote.");
    let incomeAcct = account;
    if (!incomeAcct) {
      const acc = await this.db.get(
        "SELECT code FROM accounts WHERE client_id=? AND type='income' ORDER BY code ASC LIMIT 1",
        c.id
      );
      incomeAcct = acc ? acc.code : "4000";
    }

    const dealLines = await this.db.all(
      "SELECT * FROM crm_deal_line_items WHERE client_id=? AND deal_id=? ORDER BY sort_order ASC, id ASC",
      c.id,
      deal.id
    );
    let lines;
    let totalAmount;
    if (dealLines.length) {
      lines = dealLines.map((li) => ({
        description: li.description,
        account: li.account_code || incomeAcct,
        quantity: Number(li.quantity || 1),
        unit_amount: fromCents(li.unit_price_cents),
        amount: fromCents(li.line_total_cents),
      }));
      totalAmount = lines.reduce((s, l) => s + Number(l.amount || 0), 0);
    } else {
      totalAmount = fromCents(deal.amount_cents);
      if (!(totalAmount > 0)) fail("Deal amount must be greater than zero (or add line items) to create a quote.");
      lines = [{ description: description || deal.name, account: incomeAcct, amount: totalAmount }];
    }

    const q = await this.books.draft_quote(c.id, {
      contact: deal.contact_id,
      date: todayHK(),
      expiry_date: expiry_date || deal.expected_close_date || undefined,
      memo: memo || ("CRM Deal: " + deal.name),
      lines,
    });

    await this.db.run("UPDATE crm_deals SET quote_number=?, updated_at=NOW() WHERE id=?", q.number, deal.id);
    await this.db.run(
      "INSERT INTO crm_activities (client_id, type, subject, body, deal_id, contact_id, owner_name) VALUES (?, 'note', ?, ?, ?, ?, ?)",
      c.id,
      "Quote " + q.number + " created",
      "Draft quote " + q.number + " created from deal " + deal.name + " (" + lines.length + " line item" + (lines.length === 1 ? "" : "s") + ") for " + (deal.currency || c.currency || "HKD") + " " + totalAmount.toFixed(2),
      deal.id,
      deal.contact_id,
      deal.owner_name || ""
    );

    return { quote: q, deal_id: Number(deal.id), quote_number: q.number };
  }

  async #recalcDealAmountFromLines(clientId, dealId) {
    const row = await this.db.get(
      "SELECT COUNT(*)::int AS cnt, COALESCE(SUM(line_total_cents), 0)::bigint AS total_cents FROM crm_deal_line_items WHERE client_id=? AND deal_id=?",
      clientId,
      dealId
    );
    if (Number(row?.cnt || 0) > 0) {
      await this.db.run(
        "UPDATE crm_deals SET amount_cents=?, updated_at=NOW() WHERE client_id=? AND id=?",
        Number(row.total_cents || 0),
        clientId,
        dealId
      );
    }
    return fromCents(row?.total_cents || 0);
  }

  async saveDealLineItem(clientRef, a = {}) {
    const c = await this.#client(clientRef);
    const dealId = Number(a.deal_id || 0);
    if (!dealId) fail("deal_id is required");
    const deal = await this.db.get("SELECT id FROM crm_deals WHERE client_id=? AND id=?", c.id, dealId);
    if (!deal) fail("Deal not found");
    const description = String(a.description || "").trim();
    if (!description) fail("Line item description is required");
    const quantity = Math.max(0.0001, Number(a.quantity ?? 1) || 1);
    const unitPriceCents = toCents(a.unit_price);
    const discountPct = Math.max(0, Math.min(100, Number(a.discount_pct ?? 0) || 0));
    const lineTotalCents = Math.round(quantity * unitPriceCents * (1 - discountPct / 100));
    const productCode = String(a.product_code || "").trim();
    const accountCode = String(a.account_code || "").trim();

    if (a.id) {
      await this.db.run(
        "UPDATE crm_deal_line_items SET product_code=?, description=?, account_code=?, quantity=?, unit_price_cents=?, discount_pct=?, line_total_cents=? WHERE client_id=? AND deal_id=? AND id=?",
        productCode, description, accountCode, quantity, unitPriceCents, discountPct, lineTotalCents, c.id, dealId, Number(a.id)
      );
    } else {
      const maxRow = await this.db.get("SELECT COALESCE(MAX(sort_order), 0)::int AS m FROM crm_deal_line_items WHERE deal_id=?", dealId);
      await this.db.run(
        "INSERT INTO crm_deal_line_items (client_id, deal_id, product_code, description, account_code, quantity, unit_price_cents, discount_pct, line_total_cents, sort_order) VALUES (?,?,?,?,?,?,?,?,?,?)",
        c.id, dealId, productCode, description, accountCode, quantity, unitPriceCents, discountPct, lineTotalCents, Number(maxRow?.m || 0) + 1
      );
    }
    const dealTotal = await this.#recalcDealAmountFromLines(c.id, dealId);
    return { ok: true, deal_id: dealId, deal_total: dealTotal };
  }

  async deleteDealLineItem(clientRef, { deal_id, id } = {}) {
    const c = await this.#client(clientRef);
    const dealId = Number(deal_id || 0);
    await this.db.run("DELETE FROM crm_deal_line_items WHERE client_id=? AND deal_id=? AND id=?", c.id, dealId, Number(id));
    const dealTotal = await this.#recalcDealAmountFromLines(c.id, dealId);
    return { ok: true, deal_id: dealId, deal_total: dealTotal };
  }

  async dealCreateInvoice(clientRef, { id, description, account, due_date, memo } = {}) {
    const c = await this.#client(clientRef);
    const deal = await this.db.get("SELECT * FROM crm_deals WHERE client_id=? AND id=?", c.id, Number(id));
    if (!deal) fail("Deal not found");
    if (!deal.contact_id) fail("Link a Company / Contact to this deal before creating an invoice.");
    const contact = await this.db.get("SELECT id, name FROM contacts WHERE client_id=? AND id=?", c.id, deal.contact_id);
    if (!contact) fail("Linked company not found.");

    let incomeAcct = account;
    if (!incomeAcct) {
      const acc = await this.db.get(
        "SELECT code FROM accounts WHERE client_id=? AND type='income' ORDER BY code ASC LIMIT 1",
        c.id
      );
      incomeAcct = acc ? acc.code : "4000";
    }

    const dealLines = await this.db.all(
      "SELECT * FROM crm_deal_line_items WHERE client_id=? AND deal_id=? ORDER BY sort_order ASC, id ASC",
      c.id,
      deal.id
    );
    let lines;
    let totalAmount;
    if (dealLines.length) {
      lines = dealLines.map((li) => ({
        description: li.description,
        account: li.account_code || incomeAcct,
        amount: fromCents(li.line_total_cents),
      }));
      totalAmount = lines.reduce((s, l) => s + Number(l.amount || 0), 0);
    } else {
      totalAmount = fromCents(deal.amount_cents);
      if (!(totalAmount > 0)) fail("Deal amount must be greater than zero (or add line items) to create an invoice.");
      lines = [{ description: description || deal.name, account: incomeAcct, amount: totalAmount }];
    }

    const inv = await this.trade.createDraft(c.id, "invoice", {
      contact: contact.name,
      date: todayHK(),
      due_date: due_date || deal.expected_close_date || undefined,
      memo: memo || ("CRM Deal: " + deal.name),
      lines,
    });

    await this.db.run("UPDATE crm_deals SET invoice_number=?, updated_at=NOW() WHERE id=?", inv.number, deal.id);
    await this.db.run(
      "INSERT INTO crm_activities (client_id, type, subject, body, deal_id, contact_id, owner_name) VALUES (?, 'note', ?, ?, ?, ?, ?)",
      c.id,
      "Invoice " + inv.number + " created",
      "Draft invoice " + inv.number + " created from deal " + deal.name + " (" + lines.length + " line item" + (lines.length === 1 ? "" : "s") + ") for " + (deal.currency || c.currency || "HKD") + " " + totalAmount.toFixed(2),
      deal.id,
      deal.contact_id,
      deal.owner_name || ""
    );

    return { invoice: inv, deal_id: Number(deal.id), invoice_number: inv.number };
  }

  async listCompanyPeople(clientRef, { contact_id } = {}) {
    const c = await this.#client(clientRef);
    if (!contact_id) return [];
    const rows = await this.db.all(
      "SELECT * FROM crm_company_people WHERE client_id=? AND contact_id=? ORDER BY is_primary DESC, id ASC",
      c.id,
      Number(contact_id)
    );
    return rows.map((p) => ({ ...p, id: Number(p.id), contact_id: Number(p.contact_id) }));
  }

  async saveCompanyPerson(clientRef, a = {}) {
    const c = await this.#client(clientRef);
    const contactId = Number(a.contact_id || 0);
    if (!contactId) fail("contact_id is required");
    const first = String(a.first_name || "").trim();
    const last = String(a.last_name || "").trim();
    if (!first && !last) fail("First name or last name is required");
    const isPrimary = Boolean(a.is_primary);
    if (isPrimary) {
      await this.db.run("UPDATE crm_company_people SET is_primary=FALSE WHERE client_id=? AND contact_id=?", c.id, contactId);
    }
    let personId;
    if (a.id) {
      personId = Number(a.id);
      await this.db.run(
        "UPDATE crm_company_people SET first_name=?, last_name=?, job_title=?, role=?, email=?, phone=?, mobile=?, is_primary=?, notes=?, updated_at=NOW() WHERE client_id=? AND contact_id=? AND id=?",
        first, last, String(a.job_title || "").trim(), String(a.role || "").trim(),
        String(a.email || "").trim(), String(a.phone || "").trim(), String(a.mobile || "").trim(),
        isPrimary, String(a.notes || "").trim(), c.id, contactId, personId
      );
    } else {
      const { lastInsertRowid } = await this.db.insert(
        "INSERT INTO crm_company_people (client_id, contact_id, first_name, last_name, job_title, role, email, phone, mobile, is_primary, notes) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
        c.id, contactId, first, last, String(a.job_title || "").trim(), String(a.role || "").trim(),
        String(a.email || "").trim(), String(a.phone || "").trim(), String(a.mobile || "").trim(),
        isPrimary, String(a.notes || "").trim()
      );
      personId = Number(lastInsertRowid);
    }
    if (isPrimary) {
      await this.db.run(
        "UPDATE contacts SET first_name=?, last_name=?, email=COALESCE(NULLIF(?, ''), email), phone=COALESCE(NULLIF(?, ''), phone) WHERE client_id=? AND id=?",
        first, last, String(a.email || "").trim(), String(a.phone || a.mobile || "").trim(), c.id, contactId
      ).catch(() => {});
    }
    if (a.deal_id) {
      await this.db.run(
        "INSERT INTO crm_deal_people (deal_id, person_id, deal_role) VALUES (?,?,?) ON CONFLICT (deal_id, person_id) DO UPDATE SET deal_role=EXCLUDED.deal_role",
        Number(a.deal_id), personId, String(a.role || "").trim()
      ).catch(() => {});
    }
    const saved = await this.db.get("SELECT * FROM crm_company_people WHERE id=?", personId);
    return { ...saved, id: Number(saved.id), contact_id: Number(saved.contact_id) };
  }

  async deleteCompanyPerson(clientRef, { id } = {}) {
    const c = await this.#client(clientRef);
    await this.db.run("DELETE FROM crm_company_people WHERE client_id=? AND id=?", c.id, Number(id));
    return { ok: true };
  }

  async linkDealPerson(clientRef, { deal_id, person_id, deal_role } = {}) {
    const c = await this.#client(clientRef);
    const deal = await this.db.get("SELECT id FROM crm_deals WHERE client_id=? AND id=?", c.id, Number(deal_id));
    if (!deal) fail("Deal not found");
    await this.db.run(
      "INSERT INTO crm_deal_people (deal_id, person_id, deal_role) VALUES (?,?,?) ON CONFLICT (deal_id, person_id) DO UPDATE SET deal_role=EXCLUDED.deal_role",
      Number(deal_id), Number(person_id), String(deal_role || "").trim()
    );
    return { ok: true };
  }

  async unlinkDealPerson(clientRef, { deal_id, person_id } = {}) {
    const c = await this.#client(clientRef);
    const deal = await this.db.get("SELECT id FROM crm_deals WHERE client_id=? AND id=?", c.id, Number(deal_id));
    if (!deal) fail("Deal not found");
    await this.db.run("DELETE FROM crm_deal_people WHERE deal_id=? AND person_id=?", Number(deal_id), Number(person_id));
    return { ok: true };
  }

  async listActivities(clientRef, { type, priority, owner, status, lead_id, deal_id, contact_id, search, _actor } = {}) {
    const c = await this.#client(clientRef);
    const perm = await crmSme.resolveActorPermission(this.db, c.id, _actor);
    const rowsRaw = await this.db.all(
      "SELECT a.*, l.name AS lead_name, d.name AS deal_name, ct.name AS contact_name FROM crm_activities a LEFT JOIN crm_leads l ON l.id = a.lead_id LEFT JOIN crm_deals d ON d.id = a.deal_id LEFT JOIN contacts ct ON ct.id = a.contact_id WHERE a.client_id = ? ORDER BY COALESCE(a.due_at, '9999-99-99') ASC, a.created_at DESC, a.id DESC",
      c.id
    );
    const today = todayHK();
    const rows = crmSme.filterByVisibility(rowsRaw, perm, "owner_name");
    let list = rows.map((r) => this.#fmtActivity(r));

    if (type) list = list.filter((a) => a.type === type);
    if (priority) list = list.filter((a) => a.priority === priority);
    if (owner) list = list.filter((a) => String(a.owner_name || "").toLowerCase() === String(owner).toLowerCase());
    if (lead_id) list = list.filter((a) => a.lead_id === Number(lead_id));
    if (deal_id) list = list.filter((a) => a.deal_id === Number(deal_id));
    if (contact_id) list = list.filter((a) => a.contact_id === Number(contact_id));

    if (status === "overdue") list = list.filter((a) => !a.is_done && a.due_at && String(a.due_at).slice(0, 10) < today);
    else if (status === "due_today") list = list.filter((a) => !a.is_done && a.due_at && String(a.due_at).slice(0, 10) === today);
    else if (status === "upcoming") list = list.filter((a) => !a.is_done && (!a.due_at || String(a.due_at).slice(0, 10) > today));
    else if (status === "completed") list = list.filter((a) => a.is_done);
    else if (status === "open") list = list.filter((a) => !a.is_done);

    if (search) {
      const q = String(search).toLowerCase().trim();
      list = list.filter((a) =>
        [a.subject, a.body, a.outcome, a.owner_name, a.lead_name, a.deal_name, a.contact_name]
          .some((v) => String(v || "").toLowerCase().includes(q))
      );
    }
    return list;
  }

  async saveActivity(clientRef, a = {}) {
    const c = await this.#client(clientRef);
    const type = VALID_ACT_TYPES.has(a.type) ? a.type : "note";
    const priority = VALID_PRIORITIES.has(a.priority) ? a.priority : "normal";
    const subject = String(a.subject || "").trim() || (type.charAt(0).toUpperCase() + type.slice(1));
    const body = String(a.body || "");
    const dueAt = a.due_at ? String(a.due_at).trim() : null;
    const outcome = String(a.outcome || "").trim();
    const ownerName = String(a.owner_name || "").trim();
    const leadId = a.lead_id ? Number(a.lead_id) : null;
    const dealId = a.deal_id ? Number(a.deal_id) : null;
    const contactId = a.contact_id ? Number(a.contact_id) : null;

    if (a.id) {
      const existing = await this.db.get("SELECT * FROM crm_activities WHERE client_id=? AND id=?", c.id, Number(a.id));
      if (!existing) fail("Activity not found");
      await this.db.run(
        "UPDATE crm_activities SET type=?, subject=?, body=?, due_at=?, priority=?, outcome=?, owner_name=?, lead_id=?, deal_id=?, contact_id=?, updated_at=NOW() WHERE client_id=? AND id=?",
        type, subject, body, dueAt, priority, outcome, ownerName,
        leadId, dealId, contactId, c.id, Number(a.id)
      );
      const row = await this.db.get("SELECT * FROM crm_activities WHERE id=?", Number(a.id));
      return this.#fmtActivity(row);
    }

    const { lastInsertRowid } = await this.db.insert(
      "INSERT INTO crm_activities (client_id, type, subject, body, due_at, priority, outcome, owner_name, lead_id, deal_id, contact_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
      c.id, type, subject, body, dueAt, priority, outcome, ownerName, leadId, dealId, contactId
    );
    const row = await this.db.get("SELECT * FROM crm_activities WHERE id=?", lastInsertRowid);
    return this.#fmtActivity(row);
  }

  async toggleActivityDone(clientRef, { id, done } = {}) {
    const c = await this.#client(clientRef);
    const existing = await this.db.get("SELECT * FROM crm_activities WHERE client_id=? AND id=?", c.id, Number(id));
    if (!existing) fail("Activity not found");
    const nextDone = done === undefined ? !Boolean(existing.completed_at) : Boolean(done);
    await this.db.run(
      "UPDATE crm_activities SET completed_at = CASE WHEN ? THEN NOW() ELSE NULL END, updated_at=NOW() WHERE client_id=? AND id=?",
      nextDone, c.id, Number(id)
    );
    const row = await this.db.get("SELECT * FROM crm_activities WHERE id=?", Number(id));
    return this.#fmtActivity(row);
  }

  async deleteActivity(clientRef, { id, _actor } = {}) {
    const c = await this.#client(clientRef);
    crmSme.assertCanDelete(await crmSme.resolveActorPermission(this.db, c.id, _actor));
    const res = await this.db.run("DELETE FROM crm_activities WHERE client_id=? AND id=?", c.id, Number(id));
    if (!res.changes) fail("Activity not found");
    return { deleted: true, id: Number(id) };
  }

  async getTimeline(clientRef, { contact_id, deal_id, lead_id } = {}) {
    const c = await this.#client(clientRef);
    const items = [];

    const actConds = ["client_id=?"];
    const actParams = [c.id];
    if (deal_id) { actConds.push("deal_id=?"); actParams.push(Number(deal_id)); }
    else if (lead_id) { actConds.push("lead_id=?"); actParams.push(Number(lead_id)); }
    else if (contact_id) { actConds.push("contact_id=?"); actParams.push(Number(contact_id)); }
    else fail("Provide contact_id, deal_id, or lead_id");

    const acts = await this.db.all(
      "SELECT * FROM crm_activities WHERE " + actConds.join(" AND ") + " ORDER BY created_at DESC, id DESC LIMIT 100",
      ...actParams
    );
    for (const a of acts) {
      items.push({
        kind: "activity",
        subtype: a.type,
        id: Number(a.id),
        title: a.subject || a.type,
        body: a.body || "",
        outcome: a.outcome || "",
        priority: a.priority || "normal",
        owner_name: a.owner_name || "",
        due_at: a.due_at || null,
        completed_at: a.completed_at || null,
        is_done: Boolean(a.completed_at),
        timestamp: a.created_at,
      });
    }

    if (deal_id) {
      const stageMap = await this.#stageMap(c.id);
      const hist = await this.db.all(
        "SELECT * FROM crm_deal_stage_history WHERE deal_id=? ORDER BY changed_at DESC, id DESC LIMIT 50",
        Number(deal_id)
      );
      for (const h of hist) {
        const fromSt = h.from_stage_id ? stageMap.get(Number(h.from_stage_id)) : null;
        const toSt = stageMap.get(Number(h.to_stage_id));
        items.push({
          kind: "stage_change",
          subtype: "stage",
          id: "sh-" + h.id,
          title: fromSt ? ("Stage moved: " + fromSt.name + " -> " + (toSt ? toSt.name : "")) : ("Deal created in " + (toSt ? toSt.name : "")),
          body: h.changed_by ? ("By " + h.changed_by) : "",
          timestamp: h.changed_at,
        });
      }
    }

    let effectiveContactId = contact_id ? Number(contact_id) : null;
    if (!effectiveContactId && deal_id) {
      const d = await this.db.get("SELECT contact_id FROM crm_deals WHERE client_id=? AND id=?", c.id, Number(deal_id));
      if (d && d.contact_id) effectiveContactId = Number(d.contact_id);
    }

    if (effectiveContactId) {
      const quotes = await this.db.all(
        "SELECT id, number, date, status, memo, created_at FROM quotes WHERE client_id=? AND contact_id=? ORDER BY created_at DESC LIMIT 30",
        c.id, effectiveContactId
      );
      for (const q of quotes) {
        items.push({
          kind: "quote",
          subtype: "quote",
          id: "q-" + q.id,
          title: "Quote " + q.number + " (" + q.status + ")",
          body: q.memo || "",
          status: q.status,
          number: q.number,
          timestamp: q.created_at || q.date,
        });
      }
      const docs = await this.db.all(
        "SELECT id, kind, number, date, status, memo, created_at FROM documents WHERE client_id=? AND contact_id=? ORDER BY created_at DESC LIMIT 40",
        c.id, effectiveContactId
      );
      for (const d of docs) {
        items.push({
          kind: d.kind === "bill" ? "bill" : "invoice",
          subtype: d.kind,
          id: "doc-" + d.id,
          title: (d.kind === "bill" ? "Bill " : "Invoice ") + d.number + " (" + d.status + ")",
          body: d.memo || "",
          status: d.status,
          number: d.number,
          timestamp: d.created_at || d.date,
        });
      }
    }

    items.sort((a, b) => String(b.timestamp || "").localeCompare(String(a.timestamp || "")));
    return items;
  }

  async updateContactCrm(clientRef, a = {}) {
    const c = await this.#client(clientRef);
    const id = Number(a.id);
    const existing = await this.db.get("SELECT * FROM contacts WHERE client_id=? AND id=?", c.id, id);
    if (!existing) fail("Contact not found");
    const nextCf = a.custom_fields !== undefined ? crmSme.normalizeCustomFields(a.custom_fields) : crmSme.parseCustomFields(existing.custom_fields_json);
    await this.db.run(
      "UPDATE contacts SET lifecycle_stage=?, lead_status=?, owner_user_id=?, industry=?, source=?, website=?, custom_fields_json=?::jsonb WHERE client_id=? AND id=?",
      String(a.lifecycle_stage ?? existing.lifecycle_stage ?? "lead").trim(),
      String(a.lead_status ?? existing.lead_status ?? "").trim(),
      String(a.owner_user_id ?? existing.owner_user_id ?? "").trim(),
      String(a.industry ?? existing.industry ?? "").trim(),
      String(a.source ?? existing.source ?? "").trim(),
      String(a.website ?? existing.website ?? "").trim(),
      JSON.stringify(nextCf),
      c.id,
      id
    );
    return this.trade.getContact(c.id, id);
  }

  async listSavedViews(clientRef, { object_type } = {}) {
    const c = await this.#client(clientRef);
    const rows = object_type
      ? await this.db.all("SELECT * FROM crm_saved_views WHERE client_id=? AND object_type=? ORDER BY id ASC", c.id, object_type)
      : await this.db.all("SELECT * FROM crm_saved_views WHERE client_id=? ORDER BY id ASC", c.id);
    return rows.map((r) => ({ ...r, id: Number(r.id) }));
  }

  async saveView(clientRef, { id, object_type, name, filters_json = "{}", view_mode = "list" } = {}) {
    const c = await this.#client(clientRef);
    const nm = String(name || "").trim();
    if (!nm) fail("View name is required");
    const obj = String(object_type || "deals").trim();
    const fjson = typeof filters_json === "string" ? filters_json : JSON.stringify(filters_json || {});
    if (id) {
      await this.db.run(
        "UPDATE crm_saved_views SET name=?, filters_json=?, view_mode=? WHERE client_id=? AND id=?",
        nm, fjson, view_mode, c.id, Number(id)
      );
      return this.db.get("SELECT * FROM crm_saved_views WHERE id=?", Number(id));
    }
    const { lastInsertRowid } = await this.db.insert(
      "INSERT INTO crm_saved_views (client_id, object_type, name, filters_json, view_mode) VALUES (?,?,?,?,?)",
      c.id, obj, nm, fjson, view_mode
    );
    return this.db.get("SELECT * FROM crm_saved_views WHERE id=?", lastInsertRowid);
  }

  async deleteView(clientRef, { id } = {}) {
    const c = await this.#client(clientRef);
    await this.db.run("DELETE FROM crm_saved_views WHERE client_id=? AND id=?", c.id, Number(id));
    return { deleted: true, id: Number(id) };
  }

  // --- SME Upgrades ---
  async savePipeline(clientRef, a = {}) { return crmSme.savePipeline(this, clientRef, a); }
  async deletePipeline(clientRef, a = {}) { return crmSme.deletePipeline(this, clientRef, a); }
  async saveStage(clientRef, a = {}) { return crmSme.saveStage(this, clientRef, a); }
  async deleteStage(clientRef, a = {}) { return crmSme.deleteStage(this, clientRef, a); }
  async reorderStages(clientRef, a = {}) { return crmSme.reorderStages(this, clientRef, a); }
  async listCustomFields(clientRef, a = {}) { return crmSme.listCustomFields(this, clientRef, a); }
  async saveCustomField(clientRef, a = {}) { return crmSme.saveCustomField(this, clientRef, a); }
  async deleteCustomField(clientRef, a = {}) { return crmSme.deleteCustomField(this, clientRef, a); }
  async importLeads(clientRef, a = {}) { return crmSme.importLeads(this, clientRef, a); }
  async importCompanies(clientRef, a = {}) { return crmSme.importCompanies(this, clientRef, a); }
  async importDeals(clientRef, a = {}) { return crmSme.importDeals(this, clientRef, a); }
  async getReminders(clientRef, a = {}) { return crmSme.getReminders(this, clientRef, a); }
  async listPermissions(clientRef, a = {}) { return crmSme.listPermissions(this, clientRef, a); }
  async saveUserPermission(clientRef, a = {}) { return crmSme.saveUserPermission(this, clientRef, a); }
  async listLeadForms(clientRef, a = {}) { return crmSme.listLeadForms(this, clientRef, a); }
  async saveLeadForm(clientRef, a = {}) { return crmSme.saveLeadForm(this, clientRef, a); }
  async deleteLeadForm(clientRef, a = {}) { return crmSme.deleteLeadForm(this, clientRef, a); }
  async getPublicLeadForm(slug) { return crmSme.getPublicLeadForm(this, slug); }
  async submitPublicLeadForm(slug, body = {}) { return crmSme.submitPublicLeadForm(this, slug, body); }
  async getSettings(clientRef) { return crmSme.getSettings(this, clientRef); }
  async saveSettings(clientRef, a = {}) { return crmSme.saveSettings(this, clientRef, a); }
  async captureWhatsappLead(clientRef, a = {}) { return crmSme.captureWhatsappLead(this, clientRef, a); }
}
