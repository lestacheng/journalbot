// SME CRM Extensions: Pipelines/Stages CRUD, Custom Fields, CSV Import, Task Reminders, Team Permissions, Web & WhatsApp Lead Capture.
import { ensureDefaultPipeline, ensureDefaultLeadForm, DEFAULT_LEAD_FORM_FIELDS } from "./crm-schema.mjs";

const fail = (msg, status = 400) => { const e = new Error(msg); e.status = status; throw e; };
const toCents = (val) => {
  if (val === undefined || val === null || val === "") return 0;
  const n = Number(String(val).replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
};
const fromCents = (c) => Math.round(Number(c || 0)) / 100;
const todayHK = () => new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
const addDaysYmd = (ymd, days) => {
  const d = new Date(ymd + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export function parseCustomFields(raw) {
  if (!raw) return {};
  if (typeof raw === "object" && !Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(String(raw));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function normalizeCustomFields(val) {
  const obj = parseCustomFields(val);
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = String(k || "").trim().slice(0, 80);
    if (!key) continue;
    if (v === undefined || v === null) continue;
    out[key] = typeof v === "boolean" || typeof v === "number" ? v : String(v).trim();
  }
  return out;
}

const VALID_ENTITY_TYPES = new Set(["lead", "company", "deal"]);
const VALID_FIELD_TYPES = new Set(["text", "number", "date", "select", "checkbox"]);
const VALID_ROLES = new Set(["admin", "manager", "rep"]);
const VALID_VISIBILITY = new Set(["all", "own_and_unassigned", "own_only"]);
const VALID_STAGE_FORECAST = new Set(["pipeline", "best_case", "commit", "closed_won", "closed_lost"]);

function slugifyKey(str, fallback = "field") {
  const s = String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  return s || fallback;
}

function slugifyUrl(str, fallback = "inquiry") {
  const s = String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return s || fallback;
}

// ---------- TEAM PERMISSIONS ----------

export async function resolveActorPermission(db, clientId, actor) {
  // No actor (MCP/CLI/internal) => full admin access
  if (!actor || (!actor.actorId && !actor.actorName)) {
    return {
      user_id: null,
      username: actor?.actorName || "Admin",
      crm_role: "admin",
      visibility: "all",
      can_export: true,
      can_delete: true,
    };
  }
  const uid = actor.actorId ? Number(actor.actorId) : null;
  let row = null;
  if (uid && Number.isFinite(uid)) {
    row = await db.get(
      "SELECT * FROM crm_user_permissions WHERE org_id=? AND user_id=?",
      clientId,
      uid
    );
  }
  if (row) {
    return {
      user_id: Number(row.user_id),
      username: actor.actorName || "",
      crm_role: row.crm_role,
      visibility: row.visibility,
      can_export: Boolean(row.can_export),
      can_delete: Boolean(row.can_delete),
    };
  }
  // Default: admin users get admin/all; existing staff without explicit row default to admin/all so nothing breaks
  const isAdmin = String(actor.actorRole || "").toLowerCase() === "admin";
  return {
    user_id: uid,
    username: actor.actorName || "",
    crm_role: isAdmin ? "admin" : "manager",
    visibility: "all",
    can_export: true,
    can_delete: true,
  };
}

export function filterByVisibility(rows, perm, ownerField = "owner_name") {
  if (!perm || perm.visibility === "all") return rows;
  const me = String(perm.username || "").trim().toLowerCase();
  if (!me) return rows;
  if (perm.visibility === "own_only") {
    return rows.filter((r) => String(r[ownerField] || "").trim().toLowerCase() === me);
  }
  if (perm.visibility === "own_and_unassigned") {
    return rows.filter((r) => {
      const o = String(r[ownerField] || "").trim().toLowerCase();
      return !o || o === me;
    });
  }
  return rows;
}

export function assertCanManageSettings(perm) {
  if (!perm) return;
  if (perm.crm_role !== "admin" && perm.crm_role !== "manager") {
    fail("Only CRM Admins and Managers can change CRM settings.", 403);
  }
}

export function assertCanDelete(perm) {
  if (perm && !perm.can_delete) {
    fail("You do not have permission to delete CRM records.", 403);
  }
}

export async function listPermissions(crm, clientRef, a = {}) {
  const c = await crm.ledger.getClient(clientRef);
  const current = await resolveActorPermission(crm.db, c.id, a._actor);
  let users = [];
  try {
    users = await crm.db.all("SELECT id, username, role, active FROM users ORDER BY id ASC");
  } catch {
    users = [];
  }
  const perms = await crm.db.all("SELECT * FROM crm_user_permissions WHERE org_id=?", c.id);
  const permMap = new Map(perms.map((p) => [Number(p.user_id), p]));
  const rows = users.map((u) => {
    const p = permMap.get(Number(u.id));
    const isAdmin = String(u.role || "").toLowerCase() === "admin";
    return {
      user_id: Number(u.id),
      username: u.username,
      system_role: u.role,
      active: Boolean(u.active),
      crm_role: p ? p.crm_role : (isAdmin ? "admin" : "manager"),
      visibility: p ? p.visibility : "all",
      can_export: p ? Boolean(p.can_export) : true,
      can_delete: p ? Boolean(p.can_delete) : true,
      customized: Boolean(p),
    };
  });
  return { current_user: current, users: rows };
}

export async function saveUserPermission(crm, clientRef, a = {}) {
  const c = await crm.ledger.getClient(clientRef);
  const perm = await resolveActorPermission(crm.db, c.id, a._actor);
  assertCanManageSettings(perm);
  const userId = Number(a.user_id);
  if (!Number.isSafeInteger(userId) || userId <= 0) fail("Valid user_id is required");
  const crmRole = VALID_ROLES.has(a.crm_role) ? a.crm_role : "rep";
  const visibility = VALID_VISIBILITY.has(a.visibility) ? a.visibility : "all";
  const canExport = a.can_export !== undefined ? Boolean(a.can_export) : true;
  const canDelete = a.can_delete !== undefined ? Boolean(a.can_delete) : (crmRole !== "rep");
  await crm.db.run(
    `INSERT INTO crm_user_permissions (org_id, user_id, crm_role, visibility, can_export, can_delete, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, NOW())
     ON CONFLICT (org_id, user_id) DO UPDATE SET
       crm_role = EXCLUDED.crm_role,
       visibility = EXCLUDED.visibility,
       can_export = EXCLUDED.can_export,
       can_delete = EXCLUDED.can_delete,
       updated_at = NOW()`,
    c.id, userId, crmRole, visibility, canExport, canDelete
  );
  return { ok: true, org_id: c.id, user_id: userId, crm_role: crmRole, visibility, can_export: canExport, can_delete: canDelete };
}

// ---------- CUSTOM PIPELINES & STAGES ----------

export async function savePipeline(crm, clientRef, a = {}) {
  const c = await crm.ledger.getClient(clientRef);
  const perm = await resolveActorPermission(crm.db, c.id, a._actor);
  assertCanManageSettings(perm);
  const name = String(a.name || "").trim();
  if (!name) fail("Pipeline name is required");
  const isDefault = Boolean(a.is_default);

  if (a.id) {
    const existing = await crm.db.get("SELECT * FROM crm_pipelines WHERE client_id=? AND id=?", c.id, Number(a.id));
    if (!existing) fail("Pipeline not found", 404);
    if (isDefault) {
      await crm.db.run("UPDATE crm_pipelines SET is_default=FALSE WHERE client_id=?", c.id);
    }
    await crm.db.run(
      "UPDATE crm_pipelines SET name=?, is_default=? WHERE client_id=? AND id=?",
      name, isDefault ? true : Boolean(existing.is_default), c.id, Number(a.id)
    );
    const pipelines = await crm.listPipelines(c.id);
    return pipelines.find((p) => p.id === Number(a.id));
  }

  if (isDefault) {
    await crm.db.run("UPDATE crm_pipelines SET is_default=FALSE WHERE client_id=?", c.id);
  }
  const { lastInsertRowid: pipelineId } = await crm.db.insert(
    "INSERT INTO crm_pipelines (client_id, name, is_default) VALUES (?, ?, ?)",
    c.id, name, isDefault
  );
  const starterStages = Array.isArray(a.stages) && a.stages.length ? a.stages : [
    { name: "Qualification", probability: 25, forecast_category: "pipeline", color: "#2563eb", is_won: false, is_lost: false },
    { name: "Proposal", probability: 60, forecast_category: "best_case", color: "#9333ea", is_won: false, is_lost: false },
    { name: "Closed Won", probability: 100, forecast_category: "closed_won", color: "#16a34a", is_won: true, is_lost: false },
    { name: "Closed Lost", probability: 0, forecast_category: "closed_lost", color: "#dc2626", is_won: false, is_lost: true },
  ];
  for (let i = 0; i < starterStages.length; i++) {
    const s = starterStages[i];
    const fc = VALID_STAGE_FORECAST.has(s.forecast_category) ? s.forecast_category : (s.is_won ? "closed_won" : s.is_lost ? "closed_lost" : "pipeline");
    await crm.db.run(
      "INSERT INTO crm_stages (pipeline_id, name, position, probability, forecast_category, color, guidance, is_won, is_lost) VALUES (?,?,?,?,?,?,?,?,?)",
      Number(pipelineId),
      String(s.name || `Stage ${i + 1}`).trim(),
      i + 1,
      Math.max(0, Math.min(100, Number(s.probability ?? 0))),
      fc,
      String(s.color || "#2563eb"),
      String(s.guidance || ""),
      Boolean(s.is_won || fc === "closed_won"),
      Boolean(s.is_lost || fc === "closed_lost")
    );
  }
  const pipelines = await crm.listPipelines(c.id);
  return pipelines.find((p) => p.id === Number(pipelineId));
}

export async function deletePipeline(crm, clientRef, a = {}) {
  const c = await crm.ledger.getClient(clientRef);
  const perm = await resolveActorPermission(crm.db, c.id, a._actor);
  assertCanManageSettings(perm);
  const id = Number(a.id);
  const allPipelines = await crm.db.all("SELECT * FROM crm_pipelines WHERE client_id=? ORDER BY id ASC", c.id);
  if (allPipelines.length <= 1) fail("Cannot delete the last remaining pipeline.");
  const target = allPipelines.find((p) => Number(p.id) === id);
  if (!target) fail("Pipeline not found", 404);

  const dealCountRow = await crm.db.get("SELECT COUNT(*)::int AS cnt FROM crm_deals WHERE client_id=? AND pipeline_id=?", c.id, id);
  const dealCount = Number(dealCountRow?.cnt || 0);
  if (dealCount > 0) {
    const reassignId = Number(a.reassign_pipeline_id);
    if (!reassignId || reassignId === id) {
      fail(`This pipeline still has ${dealCount} deal(s). Reassign them to another pipeline first.`);
    }
    const dest = allPipelines.find((p) => Number(p.id) === reassignId);
    if (!dest) fail("Target reassignment pipeline not found.");
    const firstStage = await crm.db.get("SELECT id FROM crm_stages WHERE pipeline_id=? ORDER BY position ASC, id ASC LIMIT 1", reassignId);
    if (!firstStage) fail("Target pipeline has no stages.");
    await crm.db.run(
      "UPDATE crm_deals SET pipeline_id=?, stage_id=?, updated_at=NOW() WHERE client_id=? AND pipeline_id=?",
      reassignId, Number(firstStage.id), c.id, id
    );
  }

  await crm.db.run("DELETE FROM crm_pipelines WHERE client_id=? AND id=?", c.id, id);
  if (target.is_default) {
    const next = await crm.db.get("SELECT id FROM crm_pipelines WHERE client_id=? ORDER BY id ASC LIMIT 1", c.id);
    if (next) await crm.db.run("UPDATE crm_pipelines SET is_default=TRUE WHERE id=?", Number(next.id));
  }
  return { deleted: true, id };
}

export async function saveStage(crm, clientRef, a = {}) {
  const c = await crm.ledger.getClient(clientRef);
  const perm = await resolveActorPermission(crm.db, c.id, a._actor);
  assertCanManageSettings(perm);
  const name = String(a.name || "").trim();
  if (!name) fail("Stage name is required");
  const prob = Math.max(0, Math.min(100, Number(a.probability ?? 0)));
  let isWon = Boolean(a.is_won);
  let isLost = Boolean(a.is_lost);
  let fc = VALID_STAGE_FORECAST.has(a.forecast_category) ? a.forecast_category : "pipeline";
  if (isWon) { fc = "closed_won"; isLost = false; }
  else if (isLost) { fc = "closed_lost"; isWon = false; }
  else if (fc === "closed_won") { isWon = true; isLost = false; }
  else if (fc === "closed_lost") { isLost = true; isWon = false; }
  const color = /^#[0-9a-f]{3,8}$/i.test(String(a.color || "")) ? String(a.color) : "#2563eb";
  const guidance = String(a.guidance || "").trim();

  if (a.id) {
    const existing = await crm.db.get(
      "SELECT s.* FROM crm_stages s JOIN crm_pipelines p ON p.id=s.pipeline_id WHERE p.client_id=? AND s.id=?",
      c.id, Number(a.id)
    );
    if (!existing) fail("Stage not found", 404);
    await crm.db.run(
      "UPDATE crm_stages SET name=?, probability=?, forecast_category=?, color=?, guidance=?, is_won=?, is_lost=? WHERE id=?",
      name, prob, fc, color, guidance, isWon, isLost, Number(a.id)
    );
    return crm.db.get("SELECT * FROM crm_stages WHERE id=?", Number(a.id));
  }

  const pipelineId = Number(a.pipeline_id);
  const pipeline = await crm.db.get("SELECT id FROM crm_pipelines WHERE client_id=? AND id=?", c.id, pipelineId);
  if (!pipeline) fail("Pipeline not found", 404);
  const maxPos = await crm.db.get("SELECT COALESCE(MAX(position), 0)::int AS m FROM crm_stages WHERE pipeline_id=?", pipelineId);
  const pos = a.position != null ? Number(a.position) : Number(maxPos?.m || 0) + 1;
  const { lastInsertRowid } = await crm.db.insert(
    "INSERT INTO crm_stages (pipeline_id, name, position, probability, forecast_category, color, guidance, is_won, is_lost) VALUES (?,?,?,?,?,?,?,?,?)",
    pipelineId, name, pos, prob, fc, color, guidance, isWon, isLost
  );
  return crm.db.get("SELECT * FROM crm_stages WHERE id=?", Number(lastInsertRowid));
}

export async function deleteStage(crm, clientRef, a = {}) {
  const c = await crm.ledger.getClient(clientRef);
  const perm = await resolveActorPermission(crm.db, c.id, a._actor);
  assertCanManageSettings(perm);
  const id = Number(a.id);
  const stage = await crm.db.get(
    "SELECT s.* FROM crm_stages s JOIN crm_pipelines p ON p.id=s.pipeline_id WHERE p.client_id=? AND s.id=?",
    c.id, id
  );
  if (!stage) fail("Stage not found", 404);
  const siblings = await crm.db.all("SELECT id FROM crm_stages WHERE pipeline_id=? ORDER BY position ASC, id ASC", Number(stage.pipeline_id));
  if (siblings.length <= 1) fail("Cannot delete the last stage in a pipeline.");

  const dealCntRow = await crm.db.get("SELECT COUNT(*)::int AS cnt FROM crm_deals WHERE client_id=? AND stage_id=?", c.id, id);
  const dealCnt = Number(dealCntRow?.cnt || 0);
  if (dealCnt > 0) {
    const reassignStageId = Number(a.reassign_stage_id);
    if (!reassignStageId || reassignStageId === id) {
      fail(`This stage has ${dealCnt} deal(s). Move or reassign them before deleting this stage.`);
    }
    const destStage = await crm.db.get(
      "SELECT s.id, s.pipeline_id FROM crm_stages s JOIN crm_pipelines p ON p.id=s.pipeline_id WHERE p.client_id=? AND s.id=?",
      c.id, reassignStageId
    );
    if (!destStage) fail("Reassignment stage not found.");
    await crm.db.run(
      "UPDATE crm_deals SET stage_id=?, pipeline_id=?, updated_at=NOW() WHERE client_id=? AND stage_id=?",
      Number(destStage.id), Number(destStage.pipeline_id), c.id, id
    );
  }
  await crm.db.run("DELETE FROM crm_stages WHERE id=?", id);
  return { deleted: true, id };
}

export async function reorderStages(crm, clientRef, a = {}) {
  const c = await crm.ledger.getClient(clientRef);
  const perm = await resolveActorPermission(crm.db, c.id, a._actor);
  assertCanManageSettings(perm);
  const pipelineId = Number(a.pipeline_id);
  const pipeline = await crm.db.get("SELECT id FROM crm_pipelines WHERE client_id=? AND id=?", c.id, pipelineId);
  if (!pipeline) fail("Pipeline not found", 404);
  const stageIds = Array.isArray(a.stage_ids) ? a.stage_ids.map(Number).filter((n) => Number.isFinite(n)) : [];
  if (!stageIds.length) fail("stage_ids array is required");
  for (let i = 0; i < stageIds.length; i++) {
    await crm.db.run("UPDATE crm_stages SET position=? WHERE pipeline_id=? AND id=?", i + 1, pipelineId, stageIds[i]);
  }
  const pipelines = await crm.listPipelines(c.id);
  return pipelines.find((p) => p.id === pipelineId);
}

// ---------- CUSTOM FIELDS ----------

export async function listCustomFields(crm, clientRef, a = {}) {
  const c = await crm.ledger.getClient(clientRef);
  const entityType = a.entity_type && VALID_ENTITY_TYPES.has(a.entity_type) ? a.entity_type : null;
  const rows = entityType
    ? await crm.db.all("SELECT * FROM crm_custom_fields WHERE org_id=? AND entity_type=? ORDER BY sort_order ASC, id ASC", c.id, entityType)
    : await crm.db.all("SELECT * FROM crm_custom_fields WHERE org_id=? ORDER BY entity_type ASC, sort_order ASC, id ASC", c.id);
  return rows.map((r) => ({
    ...r,
    id: Number(r.id),
    org_id: Number(r.org_id),
    required: Boolean(r.required),
    sort_order: Number(r.sort_order || 0),
    options: Array.isArray(r.options_json) ? r.options_json : (typeof r.options_json === "string" ? (() => { try { return JSON.parse(r.options_json); } catch { return []; } })() : []),
  }));
}

export async function saveCustomField(crm, clientRef, a = {}) {
  const c = await crm.ledger.getClient(clientRef);
  const perm = await resolveActorPermission(crm.db, c.id, a._actor);
  assertCanManageSettings(perm);
  const entityType = VALID_ENTITY_TYPES.has(a.entity_type) ? a.entity_type : fail("Invalid entity_type (use lead, company, or deal)");
  const label = String(a.label || "").trim();
  if (!label) fail("Field label is required");
  const fieldType = VALID_FIELD_TYPES.has(a.field_type) ? a.field_type : "text";
  const options = Array.isArray(a.options)
    ? a.options.map((x) => String(x || "").trim()).filter(Boolean)
    : typeof a.options === "string"
      ? a.options.split(/[,\n]/).map((x) => x.trim()).filter(Boolean)
      : [];
  const required = Boolean(a.required);
  const sortOrder = Number(a.sort_order || 0);

  if (a.id) {
    const existing = await crm.db.get("SELECT * FROM crm_custom_fields WHERE org_id=? AND id=?", c.id, Number(a.id));
    if (!existing) fail("Custom field not found", 404);
    await crm.db.run(
      "UPDATE crm_custom_fields SET label=?, field_type=?, options_json=?::jsonb, required=?, sort_order=? WHERE org_id=? AND id=?",
      label, fieldType, JSON.stringify(options), required, sortOrder, c.id, Number(a.id)
    );
    const list = await listCustomFields(crm, c.id, { entity_type: existing.entity_type });
    return list.find((f) => f.id === Number(a.id));
  }

  let fieldKey = slugifyKey(a.field_key || label, "custom_field");
  const dup = await crm.db.get("SELECT id FROM crm_custom_fields WHERE org_id=? AND entity_type=? AND field_key=?", c.id, entityType, fieldKey);
  if (dup) fieldKey = `${fieldKey}_${Date.now().toString(36).slice(-4)}`;

  const { lastInsertRowid } = await crm.db.insert(
    "INSERT INTO crm_custom_fields (org_id, entity_type, field_key, label, field_type, options_json, required, sort_order) VALUES (?,?,?,?,?,?::jsonb,?,?)",
    c.id, entityType, fieldKey, label, fieldType, JSON.stringify(options), required, sortOrder
  );
  const list = await listCustomFields(crm, c.id, { entity_type: entityType });
  return list.find((f) => f.id === Number(lastInsertRowid));
}

export async function deleteCustomField(crm, clientRef, a = {}) {
  const c = await crm.ledger.getClient(clientRef);
  const perm = await resolveActorPermission(crm.db, c.id, a._actor);
  assertCanManageSettings(perm);
  const id = Number(a.id);
  const res = await crm.db.run("DELETE FROM crm_custom_fields WHERE org_id=? AND id=?", c.id, id);
  if (!res.changes) fail("Custom field not found", 404);
  return { deleted: true, id };
}

// ---------- CSV BATCH IMPORTS ----------

export async function importLeads(crm, clientRef, a = {}) {
  const c = await crm.ledger.getClient(clientRef);
  const rows = Array.isArray(a.rows) ? a.rows : [];
  if (!rows.length) fail("No rows provided for import");
  const dupMode = a.duplicate_mode === "update" ? "update" : "skip";
  const existing = await crm.db.all("SELECT * FROM crm_leads WHERE client_id=?", c.id);
  const byEmail = new Map();
  const byNameCompany = new Map();
  for (const r of existing) {
    if (r.email) byEmail.set(String(r.email).trim().toLowerCase(), r);
    byNameCompany.set(`${String(r.name || "").trim().toLowerCase()}|${String(r.company_name || "").trim().toLowerCase()}`, r);
  }

  let imported = 0, updated = 0, skipped = 0;
  const errors = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] || {};
    const name = String(row.name || "").trim();
    if (!name) {
      errors.push({ row: i + 1, reason: "Missing required field: Name" });
      skipped++;
      continue;
    }
    const email = String(row.email || "").trim();
    const company = String(row.company_name || row.company || "").trim();
    const match = (email && byEmail.get(email.toLowerCase())) || byNameCompany.get(`${name.toLowerCase()}|${company.toLowerCase()}`);
    const customFields = normalizeCustomFields(row.custom_fields || {});

    try {
      if (match) {
        if (dupMode === "skip") {
          skipped++;
          continue;
        }
        const mergedCustom = { ...parseCustomFields(match.custom_fields_json), ...customFields };
        await crm.saveLead(c.id, {
          id: Number(match.id),
          name,
          company_name: company || match.company_name,
          job_title: String(row.job_title || match.job_title || "").trim(),
          email: email || match.email,
          phone: String(row.phone || match.phone || "").trim(),
          source: String(row.source || match.source || "").trim(),
          status: row.status || match.status,
          rating: row.rating || match.rating,
          owner_name: String(row.owner_name || row.owner || match.owner_name || "").trim(),
          estimated_value: row.estimated_value !== undefined && row.estimated_value !== "" ? row.estimated_value : fromCents(match.estimated_value_cents),
          notes: row.notes !== undefined ? String(row.notes) : match.notes,
          custom_fields: mergedCustom,
        });
        updated++;
      } else {
        const created = await crm.saveLead(c.id, {
          name,
          company_name: company,
          job_title: String(row.job_title || "").trim(),
          email,
          phone: String(row.phone || "").trim(),
          source: String(row.source || "CSV Import").trim(),
          status: row.status || "new",
          rating: row.rating || "warm",
          owner_name: String(row.owner_name || row.owner || a._actor?.actorName || "").trim(),
          estimated_value: row.estimated_value || 0,
          notes: String(row.notes || ""),
          custom_fields: customFields,
        });
        if (email) byEmail.set(email.toLowerCase(), created);
        byNameCompany.set(`${name.toLowerCase()}|${company.toLowerCase()}`, created);
        imported++;
      }
    } catch (err) {
      errors.push({ row: i + 1, reason: err.message || "Invalid row" });
      skipped++;
    }
  }
  return { imported, updated, skipped, total: rows.length, errors: errors.slice(0, 50) };
}

export async function importCompanies(crm, clientRef, a = {}) {
  const c = await crm.ledger.getClient(clientRef);
  const rows = Array.isArray(a.rows) ? a.rows : [];
  if (!rows.length) fail("No rows provided for import");
  const dupMode = a.duplicate_mode === "update" ? "update" : "skip";
  const existing = await crm.db.all("SELECT * FROM contacts WHERE client_id=?", c.id);
  const byEmail = new Map();
  const byName = new Map();
  for (const r of existing) {
    if (r.email) byEmail.set(String(r.email).trim().toLowerCase(), r);
    byName.set(String(r.name || "").trim().toLowerCase(), r);
  }

  let imported = 0, updated = 0, skipped = 0;
  const errors = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] || {};
    const name = String(row.name || row.company_name || "").trim();
    if (!name) {
      errors.push({ row: i + 1, reason: "Missing required field: Company Name" });
      skipped++;
      continue;
    }
    const email = String(row.email || "").trim();
    const match = (email && byEmail.get(email.toLowerCase())) || byName.get(name.toLowerCase());
    const customFields = normalizeCustomFields(row.custom_fields || {});

    try {
      if (match) {
        if (dupMode === "skip") { skipped++; continue; }
        const mergedCustom = { ...parseCustomFields(match.custom_fields_json), ...customFields };
        await crm.db.run(
          `UPDATE contacts SET email=?, phone=?, industry=?, source=?, website=?, lifecycle_stage=?, owner_user_id=?, custom_fields_json=?::jsonb WHERE client_id=? AND id=?`,
          email || match.email || "",
          String(row.phone || match.phone || "").trim(),
          String(row.industry || match.industry || "").trim(),
          String(row.source || match.source || "").trim(),
          String(row.website || match.website || "").trim(),
          String(row.lifecycle_stage || match.lifecycle_stage || "lead").trim(),
          String(row.owner_user_id || row.owner || match.owner_user_id || "").trim(),
          JSON.stringify(mergedCustom),
          c.id,
          Number(match.id)
        );
        updated++;
      } else {
        const added = await crm.trade.addContact(c.id, name, "customer", {
          email,
          phone: String(row.phone || "").trim(),
        });
        await crm.db.run(
          `UPDATE contacts SET industry=?, source=?, website=?, lifecycle_stage=?, owner_user_id=?, custom_fields_json=?::jsonb WHERE client_id=? AND id=?`,
          String(row.industry || "").trim(),
          String(row.source || "CSV Import").trim(),
          String(row.website || "").trim(),
          String(row.lifecycle_stage || "lead").trim(),
          String(row.owner_user_id || row.owner || a._actor?.actorName || "").trim(),
          JSON.stringify(customFields),
          c.id,
          Number(added.id)
        );
        const created = { id: Number(added.id), name, email, custom_fields_json: customFields };
        if (email) byEmail.set(email.toLowerCase(), created);
        byName.set(name.toLowerCase(), created);
        imported++;
      }
    } catch (err) {
      errors.push({ row: i + 1, reason: err.message || "Invalid row" });
      skipped++;
    }
  }
  return { imported, updated, skipped, total: rows.length, errors: errors.slice(0, 50) };
}

export async function importDeals(crm, clientRef, a = {}) {
  const c = await crm.ledger.getClient(clientRef);
  const rows = Array.isArray(a.rows) ? a.rows : [];
  if (!rows.length) fail("No rows provided for import");
  const dupMode = a.duplicate_mode === "update" ? "update" : "skip";
  const pipelines = await crm.listPipelines(c.id);
  const pipeline = (a.pipeline_id ? pipelines.find((p) => p.id === Number(a.pipeline_id)) : pipelines[0]) || pipelines[0];
  if (!pipeline || !pipeline.stages.length) fail("No pipeline or stages available");

  const stageByName = new Map(pipeline.stages.map((s) => [s.name.toLowerCase(), s]));
  const defaultStage = pipeline.stages.find((s) => !s.is_won && !s.is_lost) || pipeline.stages[0];

  const existingDeals = await crm.db.all("SELECT * FROM crm_deals WHERE client_id=?", c.id);
  const byName = new Map(existingDeals.map((d) => [String(d.name || "").trim().toLowerCase(), d]));
  const contacts = await crm.db.all("SELECT id, name FROM contacts WHERE client_id=?", c.id);
  const contactByName = new Map(contacts.map((ct) => [String(ct.name || "").trim().toLowerCase(), Number(ct.id)]));

  let imported = 0, updated = 0, skipped = 0;
  const errors = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] || {};
    const name = String(row.name || "").trim();
    if (!name) {
      errors.push({ row: i + 1, reason: "Missing required field: Deal Name" });
      skipped++;
      continue;
    }
    const stageName = String(row.stage || row.stage_name || "").trim().toLowerCase();
    const stage = stageByName.get(stageName) || defaultStage;
    const contactName = String(row.contact_name || row.company_name || row.company || "").trim();
    const contactId = contactName ? (contactByName.get(contactName.toLowerCase()) || null) : null;
    const customFields = normalizeCustomFields(row.custom_fields || {});
    const match = byName.get(name.toLowerCase());

    try {
      if (match) {
        if (dupMode === "skip") { skipped++; continue; }
        const mergedCustom = { ...parseCustomFields(match.custom_fields_json), ...customFields };
        await crm.saveDeal(c.id, {
          id: Number(match.id),
          name,
          pipeline_id: pipeline.id,
          stage_id: stage.id,
          contact_id: contactId ?? match.contact_id,
          contact_name: contactName || match.contact_name,
          amount: row.amount !== undefined && row.amount !== "" ? toCents(row.amount) / 100 : fromCents(match.amount_cents),
          expected_close_date: row.expected_close_date || row.close_date || match.expected_close_date || "",
          owner_name: String(row.owner_name || row.owner || match.owner_name || "").trim(),
          source: String(row.source || match.source || "").trim(),
          next_step: String(row.next_step || match.next_step || "").trim(),
          description: String(row.description || match.description || ""),
          custom_fields: mergedCustom,
        });
        updated++;
      } else {
        const created = await crm.saveDeal(c.id, {
          name,
          pipeline_id: pipeline.id,
          stage_id: stage.id,
          contact_id: contactId,
          contact_name: contactName,
          amount: toCents(row.amount) / 100,
          expected_close_date: row.expected_close_date || row.close_date || "",
          owner_name: String(row.owner_name || row.owner || a._actor?.actorName || "").trim(),
          source: String(row.source || "CSV Import").trim(),
          next_step: String(row.next_step || "").trim(),
          description: String(row.description || ""),
          custom_fields: customFields,
        });
        byName.set(name.toLowerCase(), created);
        imported++;
      }
    } catch (err) {
      errors.push({ row: i + 1, reason: err.message || "Invalid row" });
      skipped++;
    }
  }
  return { imported, updated, skipped, total: rows.length, errors: errors.slice(0, 50) };
}

// ---------- TASK REMINDERS ----------

export async function getReminders(crm, clientRef, a = {}) {
  const c = await crm.ledger.getClient(clientRef);
  const perm = await resolveActorPermission(crm.db, c.id, a._actor);
  const today = todayHK();
  const soon = addDaysYmd(today, 3);

  let rows = await crm.db.all(
    `SELECT a.*,
            l.name AS lead_name,
            d.name AS deal_name,
            ct.name AS contact_name
     FROM crm_activities a
     LEFT JOIN crm_leads l ON l.id = a.lead_id
     LEFT JOIN crm_deals d ON d.id = a.deal_id
     LEFT JOIN contacts ct ON ct.id = a.contact_id
     WHERE a.client_id = ?
       AND a.type = 'task'
       AND a.completed_at IS NULL
       AND a.due_at IS NOT NULL
       AND a.due_at != ''
     ORDER BY a.due_at ASC, a.id ASC`,
    c.id
  );
  rows = filterByVisibility(rows, perm, "owner_name");

  const overdue = [];
  const due_today = [];
  const upcoming = [];

  for (const r of rows) {
    const dueDate = String(r.due_at || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) continue;
    const item = {
      id: Number(r.id),
      subject: r.subject || "Follow-up task",
      body: r.body || "",
      due_at: dueDate,
      priority: r.priority || "normal",
      owner_name: r.owner_name || "",
      lead_id: r.lead_id ? Number(r.lead_id) : null,
      lead_name: r.lead_name || "",
      deal_id: r.deal_id ? Number(r.deal_id) : null,
      deal_name: r.deal_name || "",
      contact_id: r.contact_id ? Number(r.contact_id) : null,
      contact_name: r.contact_name || "",
    };
    if (dueDate < today) overdue.push(item);
    else if (dueDate === today) due_today.push(item);
    else if (dueDate <= soon) upcoming.push(item);
  }

  return {
    today,
    overdue,
    due_today,
    upcoming,
    counts: {
      overdue: overdue.length,
      due_today: due_today.length,
      upcoming: upcoming.length,
      urgent: overdue.length + due_today.length,
      total: overdue.length + due_today.length + upcoming.length,
    },
  };
}

// ---------- WEB LEAD CAPTURE FORMS & SETTINGS ----------

export async function listLeadForms(crm, clientRef) {
  const c = await crm.ledger.getClient(clientRef);
  await ensureDefaultLeadForm(crm.db, c.id);
  const rows = await crm.db.all("SELECT * FROM crm_lead_forms WHERE org_id=? ORDER BY id ASC", c.id);
  return rows.map((r) => ({
    ...r,
    id: Number(r.id),
    org_id: Number(r.org_id),
    active: Boolean(r.active),
    submissions_count: Number(r.submissions_count || 0),
    fields: Array.isArray(r.fields_json) ? r.fields_json : (typeof r.fields_json === "string" ? (() => { try { return JSON.parse(r.fields_json); } catch { return DEFAULT_LEAD_FORM_FIELDS; } })() : DEFAULT_LEAD_FORM_FIELDS),
  }));
}

export async function saveLeadForm(crm, clientRef, a = {}) {
  const c = await crm.ledger.getClient(clientRef);
  const perm = await resolveActorPermission(crm.db, c.id, a._actor);
  assertCanManageSettings(perm);
  const name = String(a.name || "").trim();
  if (!name) fail("Form name is required");
  const title = String(a.title || name).trim();
  const subtitle = String(a.subtitle || "").trim();
  const defaultSource = String(a.default_source || "Web Form").trim();
  const defaultOwner = String(a.default_owner_user_id || "").trim();
  const thankYou = String(a.thank_you_message || "Thank you! We have received your inquiry.").trim();
  const active = a.active !== undefined ? Boolean(a.active) : true;
  const fields = Array.isArray(a.fields) && a.fields.length ? a.fields : DEFAULT_LEAD_FORM_FIELDS;

  if (a.id) {
    const existing = await crm.db.get("SELECT * FROM crm_lead_forms WHERE org_id=? AND id=?", c.id, Number(a.id));
    if (!existing) fail("Lead form not found", 404);
    let slug = existing.slug;
    if (a.slug && slugifyUrl(a.slug) !== existing.slug) {
      const candidate = slugifyUrl(a.slug);
      const clash = await crm.db.get("SELECT id FROM crm_lead_forms WHERE slug=? AND id != ?", candidate, Number(a.id));
      if (clash) fail("Form URL slug is already in use.");
      slug = candidate;
    }
    await crm.db.run(
      `UPDATE crm_lead_forms
       SET slug=?, name=?, title=?, subtitle=?, default_source=?, default_owner_user_id=?, fields_json=?::jsonb, thank_you_message=?, active=?
       WHERE org_id=? AND id=?`,
      slug, name, title, subtitle, defaultSource, defaultOwner, JSON.stringify(fields), thankYou, active, c.id, Number(a.id)
    );
    const forms = await listLeadForms(crm, c.id);
    return forms.find((f) => f.id === Number(a.id));
  }

  let slug = slugifyUrl(a.slug || name, "inquiry");
  const clash = await crm.db.get("SELECT id FROM crm_lead_forms WHERE slug=?", slug);
  if (clash) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;

  const { lastInsertRowid } = await crm.db.insert(
    `INSERT INTO crm_lead_forms (org_id, slug, name, title, subtitle, default_source, default_owner_user_id, fields_json, thank_you_message, active)
     VALUES (?,?,?,?,?,?,?,?::jsonb,?,?)`,
    c.id, slug, name, title, subtitle, defaultSource, defaultOwner, JSON.stringify(fields), thankYou, active
  );
  const forms = await listLeadForms(crm, c.id);
  return forms.find((f) => f.id === Number(lastInsertRowid));
}

export async function deleteLeadForm(crm, clientRef, a = {}) {
  const c = await crm.ledger.getClient(clientRef);
  const perm = await resolveActorPermission(crm.db, c.id, a._actor);
  assertCanManageSettings(perm);
  const id = Number(a.id);
  const res = await crm.db.run("DELETE FROM crm_lead_forms WHERE org_id=? AND id=?", c.id, id);
  if (!res.changes) fail("Lead form not found", 404);
  return { deleted: true, id };
}

export async function getPublicLeadForm(crm, slug) {
  const cleanSlug = String(slug || "").trim().toLowerCase();
  if (!cleanSlug) return null;
  const form = await crm.db.get(
    `SELECT f.*, cl.name AS org_name
     FROM crm_lead_forms f
     JOIN clients cl ON cl.id = f.org_id
     WHERE LOWER(f.slug) = ?`,
    cleanSlug
  );
  if (!form || !form.active) return null;
  const customFields = await listCustomFields(crm, Number(form.org_id), { entity_type: "lead" });
  return {
    id: Number(form.id),
    org_id: Number(form.org_id),
    org_name: form.org_name || "JournalBot",
    slug: form.slug,
    name: form.name,
    title: form.title,
    subtitle: form.subtitle,
    default_source: form.default_source || "Web Form",
    default_owner_user_id: form.default_owner_user_id || "",
    thank_you_message: form.thank_you_message,
    fields: Array.isArray(form.fields_json) ? form.fields_json : DEFAULT_LEAD_FORM_FIELDS,
    custom_fields: customFields,
  };
}

export async function submitPublicLeadForm(crm, slug, body = {}) {
  const form = await getPublicLeadForm(crm, slug);
  if (!form) fail("Form not found or inactive", 404);

  // Honeypot anti-spam check: silently succeed without creating a lead
  if (body._hp_website && String(body._hp_website).trim() !== "") {
    return { ok: true, thank_you_message: form.thank_you_message, spam_ignored: true };
  }

  const name = String(body.name || "").trim().slice(0, 160);
  if (!name) fail("Full Name is required");
  const email = String(body.email || "").trim().slice(0, 180);
  const phone = String(body.phone || "").trim().slice(0, 60);
  const company = String(body.company_name || body.company || "").trim().slice(0, 180);
  const notes = String(body.notes || body.message || "").trim().slice(0, 4000);
  const customFields = normalizeCustomFields(body.custom_fields || {});

  const lead = await crm.saveLead(form.org_id, {
    name,
    email,
    phone,
    company_name: company,
    source: form.default_source || "Web Form",
    status: "new",
    rating: "warm",
    owner_name: form.default_owner_user_id || "",
    notes,
    custom_fields: customFields,
  });

  await crm.saveActivity(form.org_id, {
    type: "note",
    subject: `Submitted web form: ${form.name}`,
    body: [
      email ? `Email: ${email}` : "",
      phone ? `Phone: ${phone}` : "",
      company ? `Company: ${company}` : "",
      notes ? `Message: ${notes}` : "",
    ].filter(Boolean).join("\n"),
    lead_id: lead.id,
    owner_name: form.default_owner_user_id || "Web Form",
  });

  await crm.db.run(
    "UPDATE crm_lead_forms SET submissions_count = submissions_count + 1 WHERE id=?",
    form.id
  );

  return { ok: true, lead_id: lead.id, thank_you_message: form.thank_you_message };
}

export async function getSettings(crm, clientRef) {
  const c = await crm.ledger.getClient(clientRef);
  const rows = await crm.db.all("SELECT setting_key, setting_value FROM crm_settings WHERE org_id=?", c.id);
  const out = { whatsapp_auto_capture: false };
  for (const r of rows) {
    if (r.setting_key === "whatsapp_auto_capture") out.whatsapp_auto_capture = r.setting_value === "true" || r.setting_value === "1";
    else out[r.setting_key] = r.setting_value;
  }
  return out;
}

export async function saveSettings(crm, clientRef, a = {}) {
  const c = await crm.ledger.getClient(clientRef);
  const perm = await resolveActorPermission(crm.db, c.id, a._actor);
  assertCanManageSettings(perm);
  if (a.whatsapp_auto_capture !== undefined) {
    const val = a.whatsapp_auto_capture ? "true" : "false";
    await crm.db.run(
      `INSERT INTO crm_settings (org_id, setting_key, setting_value, updated_at)
       VALUES (?, 'whatsapp_auto_capture', ?, NOW())
       ON CONFLICT (org_id, setting_key) DO UPDATE SET setting_value=EXCLUDED.setting_value, updated_at=NOW()`,
      c.id, val
    );
  }
  return getSettings(crm, c.id);
}

// ---------- PRIVATE WHATSAPP LEAD CAPTURE (NO PUBLIC WEBHOOK) ----------

function normalizePhone(p) {
  return String(p || "").replace(/[^0-9+]/g, "").trim();
}

export async function captureWhatsappLead(crm, clientRef, a = {}) {
  const c = await crm.ledger.getClient(clientRef);
  const waId = String(a.whatsapp_contact_id || "").trim();
  const name = String(a.name || "").trim();
  const phone = String(a.phone || "").trim();
  const notes = String(a.notes || "").trim();
  if (!name && !phone) fail("Name or phone is required to capture WhatsApp lead");

  // Idempotent lookup by whatsapp_contact_id, normalized phone, or exact WhatsApp lead name
  let existing = null;
  if (waId) {
    existing = await crm.db.get("SELECT * FROM crm_leads WHERE client_id=? AND whatsapp_contact_id=? LIMIT 1", c.id, waId);
  }
  if (!existing && phone) {
    const norm = normalizePhone(phone);
    if (norm) {
      const candidates = await crm.db.all("SELECT * FROM crm_leads WHERE client_id=? AND phone != ''", c.id);
      existing = candidates.find((r) => normalizePhone(r.phone) === norm) || null;
    }
  }
  if (!existing && name && !phone) {
    existing = await crm.db.get(
      "SELECT * FROM crm_leads WHERE client_id=? AND LOWER(name)=LOWER(?) AND LOWER(source)='whatsapp' LIMIT 1",
      c.id, name
    );
  }

  if (existing) {
    if (notes) {
      await crm.saveActivity(c.id, {
        type: "note",
        subject: "WhatsApp inquiry",
        body: notes,
        lead_id: Number(existing.id),
        owner_name: a._actor?.actorName || existing.owner_name || "WhatsApp",
      });
    }
    return { lead: await crm.getLead(c.id, { id: Number(existing.id) }), already_exists: true };
  }

  const lead = await crm.saveLead(c.id, {
    name: name || phone,
    phone,
    source: "WhatsApp",
    status: "new",
    rating: "warm",
    owner_name: a._actor?.actorName || "",
    notes,
  });
  if (waId) {
    await crm.db.run("UPDATE crm_leads SET whatsapp_contact_id=? WHERE id=?", waId, lead.id);
  }
  await crm.saveActivity(c.id, {
    type: "note",
    subject: "Captured from private WhatsApp bridge",
    body: notes || `WhatsApp contact ${name || phone} captured as CRM Lead.`,
    lead_id: lead.id,
    owner_name: a._actor?.actorName || "WhatsApp",
  });
  return { lead: await crm.getLead(c.id, { id: lead.id }), already_exists: false };
}
