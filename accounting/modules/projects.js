// Projects, tasks, time entries, staff cost rates, project invoicing/quoting, and expenses.
import { checkDate, fromCents, money, toCents, today, computeLineTax, fail, clientRow, nextPrefixed } from "./shared.js";

export function createProjectsModule({ db, ledger, api }) {
  return {
    async list_projects(clientRef, { status, assigned } = {}) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const rawRows = await db.all("SELECT p.*, ct.name AS contact FROM projects p LEFT JOIN contacts ct ON ct.id = p.contact_id WHERE p.client_id=? ORDER BY p.name", c.id);
      let rows = [];
      for (const p of rawRows) rows.push(await api._enrichProject(p, c));
      if (status === "draft") rows = rows.filter((p) => p.tab_status === "draft");
      else if (status === "in_progress") rows = rows.filter((p) => p.tab_status === "in_progress");
      else if (status === "closed") rows = rows.filter((p) => p.tab_status === "closed");
      if (assigned === "me") rows = rows.filter((p) => Number(p.assigned_to_me) === 1);
      const counts = { draft: 0, in_progress: 0, closed: 0 };
      for (const p of await db.all("SELECT status FROM projects WHERE client_id=?", c.id)) counts[api._projectTabStatus(p.status)]++;
      return { client: c.name, currency: c.currency, counts, projects: rows };
    },
    async get_project(clientRef, id) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const p = await db.get("SELECT p.*, ct.name AS contact FROM projects p LEFT JOIN contacts ct ON ct.id = p.contact_id WHERE p.id=? AND p.client_id=?", Number(id), c.id);
      if (!p) fail("Project not found");
      const enriched = await api._enrichProject(p, c);
      const rawTasks = await db.all("SELECT * FROM project_tasks WHERE project_id=? ORDER BY sort_order, id", p.id);
      const tasks = [];
      for (const t of rawTasks) {
        const logged = (await db.get("SELECT COALESCE(SUM(hours),0) AS h FROM time_entries WHERE project_id=? AND task_id=?", p.id, t.id)).h;
        let amount = 0;
        if (t.charge_type === "hourly") amount = logged * (Number(t.rate) || 0);
        else if (t.charge_type === "fixed") amount = Number(t.fixed_amount) || 0;
        const estH = (Number(t.estimated_minutes) || 0) / 60;
        const pct = estH > 0 ? Math.min(100, Math.round((logged / estH) * 10000) / 100) : (logged > 0 ? 100 : 0);
        tasks.push({ ...t, estimated_hours: estH, logged_hours: logged, logged_label: api._fmtHours(logged), estimated_label: api._fmtHours(estH), amount: Math.round(amount * 100) / 100, progress_pct: pct });
      }
      const expenses = await db.all("SELECT * FROM project_expenses WHERE project_id=? ORDER BY kind, id", p.id);
      const time = await db.all("SELECT t.*, tk.name AS task_name FROM time_entries t LEFT JOIN project_tasks tk ON tk.id=t.task_id WHERE t.project_id=? ORDER BY t.date DESC, t.id DESC", p.id);
      const staff = await db.all("SELECT * FROM project_staff WHERE project_id=? ORDER BY staff_name", p.id);
      const quotes = await api._projectQuotes(p.id);
      const invoices = (await api._projectInvoiced(p.id)).documents;
      let days_to_go = null;
      if (p.deadline) {
        const todayD = new Date(); todayD.setHours(0,0,0,0);
        const dl = new Date(p.deadline + "T00:00:00");
        days_to_go = Math.round((dl - todayD) / 86400000);
      }
      const spent = await api._projectSpent(p.id);
      const invTotal = enriched.invoiced;
      const profit = Math.round((invTotal - spent.cost_to_you) * 100) / 100;
      const margin = invTotal > 0 ? Math.round((profit / invTotal) * 10000) / 100 : null;
      return {
        ...enriched, days_to_go, tasks,
        expenses: expenses.filter((e) => e.kind === "expense"),
        estimated_expenses: expenses.filter((e) => e.kind === "estimated"),
        time_entries: time, staff, quotes, invoices,
        profitability: {
          profit, profit_margin: margin, invoiced: invTotal, cost_to_you: spent.cost_to_you,
          estimate: enriched.estimate_amount,
          remaining: enriched.estimate_amount != null ? Math.round((enriched.estimate_amount - spent.spent) * 100) / 100 : null,
          value_of_time_tasks_expenses: spent.spent, uninvoiced: spent.uninvoiced,
          time_recorded: api._fmtHoursColon(spent.hours_logged),
          largest_costs: tasks.slice().sort((a, b) => b.amount - a.amount).slice(0, 5).map((t) => ({ name: t.name, cost: 0, price: t.amount })),
        },
      };
    },
    async add_project(clientRef, { name, contact, deadline, estimate_hours, estimate_amount, estimate_from_tasks, status, visibility } = {}) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      name = String(name || "").trim();
      if (!name) fail("Project name is required");
      if (!contact) fail("Contact is required");
      if (deadline) checkDate(deadline);
      const ct = await db.get("SELECT id FROM contacts WHERE client_id=? AND (id=? OR lower(name)=lower(?))", c.id, Number(contact) || -1, String(contact).trim());
      if (!ct) fail("Contact not found");
      let st = String(status || "in_progress");
      if (st === "closed") st = "completed";
      if (!["draft", "in_progress", "completed", "cancelled"].includes(st)) fail("Invalid project status");
      const vis = String(visibility || "public") === "private" ? "private" : "public";
      const fromTasks = estimate_from_tasks ? 1 : 0;
      const estAmt = estimate_amount != null && estimate_amount !== "" ? Number(estimate_amount) : null;
      const { lastInsertRowid } = await db.insert(
        "INSERT INTO projects (client_id, name, contact_id, status, deadline, estimate_hours, estimate_amount, estimate_from_tasks, visibility) VALUES (?,?,?,?,?,?,?,?,?)",
        c.id, name, ct.id, st, deadline || null, estimate_hours != null ? Number(estimate_hours) : null, estAmt, fromTasks, vis
      );
      return api.get_project(c.id, Number(lastInsertRowid));
    },
    async update_project(clientRef, id, fields = {}) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const p = await db.get("SELECT * FROM projects WHERE id=? AND client_id=?", Number(id), c.id);
      if (!p) fail("Project not found");
      let name = fields.name != null ? String(fields.name).trim() : p.name;
      if (!name) fail("Project name is required");
      let contactId = p.contact_id;
      if (fields.contact != null) {
        const ct = await db.get("SELECT id FROM contacts WHERE client_id=? AND (id=? OR lower(name)=lower(?))", c.id, Number(fields.contact) || -1, String(fields.contact).trim());
        if (!ct) fail("Contact not found");
        contactId = ct.id;
      }
      let deadline = fields.deadline !== undefined ? (fields.deadline || null) : p.deadline;
      if (deadline) checkDate(deadline);
      let status = fields.status != null ? String(fields.status) : p.status;
      if (status === "closed") status = "completed";
      if (!["draft", "in_progress", "completed", "cancelled"].includes(status)) fail("Invalid project status");
      const vis = fields.visibility != null ? (String(fields.visibility) === "private" ? "private" : "public") : (p.visibility || "public");
      const fromTasks = fields.estimate_from_tasks != null ? (fields.estimate_from_tasks ? 1 : 0) : (p.estimate_from_tasks || 0);
      const estAmt = fields.estimate_amount !== undefined ? (fields.estimate_amount != null && fields.estimate_amount !== "" ? Number(fields.estimate_amount) : null) : p.estimate_amount;
      await db.run(
        "UPDATE projects SET name=?, contact_id=?, status=?, deadline=?, estimate_amount=?, estimate_from_tasks=?, visibility=? WHERE id=?",
        name, contactId, status, deadline, estAmt, fromTasks, vis, p.id
      );
      return api.get_project(c.id, p.id);
    },
    async update_project_status(clientRef, id, status) { return api.update_project(clientRef, id, { status }); },
    async duplicate_project(clientRef, id) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const src = await api.get_project(c.id, id);
      let name = src.name + " (copy)";
      let n = 2;
      while (await db.get("SELECT 1 FROM projects WHERE client_id=? AND lower(name)=lower(?)", c.id, name)) name = src.name + " (copy " + (n++) + ")";
      const created = await api.add_project(c.id, {
        name, contact: src.contact_id, deadline: src.deadline, estimate_amount: src.estimate_amount,
        estimate_from_tasks: !!src.estimate_from_tasks,
        status: (src.status === "completed" || src.status === "cancelled") ? "draft" : src.status,
        visibility: src.visibility,
      });
      for (const t of src.tasks || []) await api.add_project_task(c.id, { project_id: created.id, name: t.name, charge_type: t.charge_type, rate: t.rate, estimated_hours: t.estimated_hours, fixed_amount: t.fixed_amount });
      for (const e of src.estimated_expenses || []) await api.add_project_expense(c.id, { project_id: created.id, kind: "estimated", name: e.name, quantity: e.quantity, cost_unit: e.cost_unit, charge_type: e.charge_type, markup_pct: e.markup_pct, charge_amount: e.charge_amount });
      return api.get_project(c.id, created.id);
    },
    async delete_project(clientRef, id) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const p = await db.get("SELECT * FROM projects WHERE id=? AND client_id=?", Number(id), c.id);
      if (!p) fail("Project not found");
      const links = (await db.get("SELECT COUNT(*) AS n FROM project_documents WHERE project_id=? AND kind='invoice'", p.id)).n;
      if (links > 0) fail("This project has linked invoices and cannot be deleted. Close it instead.");
      await db.run("DELETE FROM projects WHERE id=?", p.id);
      return { ok: true, deleted_id: p.id };
    },
    async list_time_entries(clientRef, { project_id, from, to, staff_name } = {}) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      let sql = "SELECT t.*, p.name AS project, p.id AS project_id, tk.name AS task_name FROM time_entries t JOIN projects p ON p.id = t.project_id LEFT JOIN project_tasks tk ON tk.id = t.task_id WHERE p.client_id=?";
      const args = [c.id];
      if (project_id) { sql += " AND t.project_id=?"; args.push(Number(project_id)); }
      if (from) { sql += " AND t.date >= ?"; args.push(from); }
      if (to) { sql += " AND t.date <= ?"; args.push(to); }
      if (staff_name) { sql += " AND t.staff_name = ?"; args.push(String(staff_name)); }
      sql += " ORDER BY t.date DESC, t.id DESC";
      return db.all(sql, ...args);
    },
    async add_time_entry(clientRef, { project_id, task_id, staff_name = "", date, hours, description = "", billable = true, start_time, end_time } = {}) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const p = await db.get("SELECT * FROM projects WHERE id=? AND client_id=?", Number(project_id), c.id);
      if (!p) fail("Project not found");
      checkDate(date || today()); date = date || today();
      let h = Number(hours);
      if (!(h > 0) && start_time && end_time) {
        const [sh, sm] = String(start_time).split(":").map(Number);
        const [eh, em] = String(end_time).split(":").map(Number);
        h = ((eh * 60 + em) - (sh * 60 + sm)) / 60;
      }
      if (!(h > 0)) fail("Hours must be greater than zero");
      let tid = task_id ? Number(task_id) : null;
      let chargeRate = null;
      if (tid) {
        const tk = await db.get("SELECT * FROM project_tasks WHERE id=? AND project_id=?", tid, p.id);
        if (!tk) fail("Task not found");
        chargeRate = tk.charge_type === "hourly" ? Number(tk.rate) || 0 : 0;
        if (tk.charge_type === "non_chargeable") billable = false;
      }
      const staff = String(staff_name || "");
      const costRow = await db.get("SELECT hourly_cost FROM staff_cost_rates WHERE client_id=? AND staff_name=?", c.id, staff);
      const costRate = costRow ? Number(costRow.hourly_cost) || 0 : 0;
      const { lastInsertRowid } = await db.insert(
        "INSERT INTO time_entries (project_id, task_id, staff_name, date, hours, description, billable, start_time, end_time, cost_rate, charge_rate) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
        p.id, tid, staff, date, h, String(description || ""), billable ? 1 : 0, start_time || null, end_time || null, costRate, chargeRate
      );
      return db.get("SELECT * FROM time_entries WHERE id=?", Number(lastInsertRowid));
    },
    async update_time_entry(clientRef, id, fields = {}) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const t = await db.get("SELECT t.*, p.client_id FROM time_entries t JOIN projects p ON p.id=t.project_id WHERE t.id=? AND p.client_id=?", Number(id), c.id);
      if (!t) fail("Time entry not found");
      const date = fields.date !== undefined ? fields.date : t.date;
      if (date) checkDate(date);
      let hours = fields.hours !== undefined ? Number(fields.hours) : t.hours;
      if (fields.start_time && fields.end_time) {
        const [sh, sm] = String(fields.start_time).split(":").map(Number);
        const [eh, em] = String(fields.end_time).split(":").map(Number);
        hours = ((eh * 60 + em) - (sh * 60 + sm)) / 60;
      }
      if (!(hours > 0)) fail("Hours must be greater than zero");
      await db.run(
        "UPDATE time_entries SET task_id=?, staff_name=?, date=?, hours=?, description=?, billable=?, start_time=?, end_time=? WHERE id=?",
        fields.task_id !== undefined ? (fields.task_id ? Number(fields.task_id) : null) : t.task_id,
        fields.staff_name !== undefined ? String(fields.staff_name || "") : t.staff_name,
        date, hours,
        fields.description !== undefined ? String(fields.description || "") : t.description,
        fields.billable !== undefined ? (fields.billable ? 1 : 0) : t.billable,
        fields.start_time !== undefined ? fields.start_time : t.start_time,
        fields.end_time !== undefined ? fields.end_time : t.end_time, t.id
      );
      return db.get("SELECT * FROM time_entries WHERE id=?", t.id);
    },
    async delete_time_entry(clientRef, id) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const t = await db.get("SELECT t.id FROM time_entries t JOIN projects p ON p.id=t.project_id WHERE t.id=? AND p.client_id=?", Number(id), c.id);
      if (!t) fail("Time entry not found");
      await db.run("DELETE FROM time_entries WHERE id=?", t.id);
      return { ok: true };
    },
    async mark_time_invoiced(clientRef, { project_id, task_id, time_entry_ids, document_id } = {}) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const p = await db.get("SELECT * FROM projects WHERE id=? AND client_id=?", Number(project_id), c.id);
      if (!p) fail("Project not found");
      if (Array.isArray(time_entry_ids) && time_entry_ids.length) {
        for (const id of time_entry_ids) await db.run("UPDATE time_entries SET invoiced_document_id=? WHERE id=? AND project_id=?", document_id || -1, Number(id), p.id);
      } else if (task_id) {
        await db.run("UPDATE time_entries SET invoiced_document_id=? WHERE project_id=? AND task_id=?", document_id || -1, p.id, Number(task_id));
      }
      return { ok: true };
    },
    async staff_time_overview(clientRef, { from, to } = {}) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      let sql = "SELECT t.staff_name, SUM(t.hours) AS hours, SUM(CASE WHEN t.billable=1 THEN t.hours ELSE 0 END) AS billable_hours, COUNT(DISTINCT t.project_id) AS project_count FROM time_entries t JOIN projects p ON p.id = t.project_id WHERE p.client_id=?";
      const args = [c.id];
      if (from) { sql += " AND t.date >= ?"; args.push(from); }
      if (to) { sql += " AND t.date <= ?"; args.push(to); }
      sql += " GROUP BY t.staff_name ORDER BY hours DESC";
      const rows = await db.all(sql, ...args);
      const staff = rows.map((r) => {
        const total = Number(r.hours) || 0;
        const billable = Number(r.billable_hours) || 0;
        return { staff_name: r.staff_name || "(unassigned)", hours: total, billable_hours: billable, non_chargeable_hours: Math.round((total - billable) * 100) / 100, chargeable_pct: total > 0 ? Math.round((billable / total) * 10000) / 100 : 0, project_count: r.project_count };
      });
      const totals = staff.reduce((s, r) => ({ hours: s.hours + r.hours, billable_hours: s.billable_hours + r.billable_hours, non_chargeable_hours: s.non_chargeable_hours + r.non_chargeable_hours }), { hours: 0, billable_hours: 0, non_chargeable_hours: 0 });
      totals.chargeable_pct = totals.hours > 0 ? Math.round((totals.billable_hours / totals.hours) * 10000) / 100 : 0;
      return { client: c.name, from: from || null, to: to || null, totals, staff };
    },
    async add_project_task(clientRef, { project_id, name, charge_type = "hourly", rate = 0, estimated_hours = 0, fixed_amount = 0 } = {}) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const p = await db.get("SELECT * FROM projects WHERE id=? AND client_id=?", Number(project_id), c.id);
      if (!p) fail("Project not found");
      name = String(name || "").trim();
      if (!name) fail("Task name is required");
      let ct = String(charge_type || "hourly");
      if (!["hourly", "fixed", "non_chargeable"].includes(ct)) ct = "hourly";
      const mins = Math.round((Number(estimated_hours) || 0) * 60);
      const { lastInsertRowid } = await db.insert("INSERT INTO project_tasks (project_id, name, charge_type, rate, estimated_minutes, fixed_amount) VALUES (?,?,?,?,?,?)", p.id, name, ct, Number(rate) || 0, mins, Number(fixed_amount) || 0);
      return db.get("SELECT * FROM project_tasks WHERE id=?", Number(lastInsertRowid));
    },
    async update_project_task(clientRef, id, fields = {}) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const t = await db.get("SELECT tk.*, p.client_id FROM project_tasks tk JOIN projects p ON p.id=tk.project_id WHERE tk.id=? AND p.client_id=?", Number(id), c.id);
      if (!t) fail("Task not found");
      const name = fields.name != null ? String(fields.name).trim() : t.name;
      if (!name) fail("Task name is required");
      let ct = fields.charge_type != null ? String(fields.charge_type) : t.charge_type;
      if (!["hourly", "fixed", "non_chargeable"].includes(ct)) ct = t.charge_type;
      await db.run(
        "UPDATE project_tasks SET name=?, charge_type=?, rate=?, estimated_minutes=?, fixed_amount=? WHERE id=?",
        name, ct, fields.rate != null ? Number(fields.rate) : t.rate, fields.estimated_hours != null ? Math.round(Number(fields.estimated_hours) * 60) : t.estimated_minutes, fields.fixed_amount != null ? Number(fields.fixed_amount) : t.fixed_amount, t.id
      );
      return db.get("SELECT * FROM project_tasks WHERE id=?", t.id);
    },
    async delete_project_task(clientRef, id) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const t = await db.get("SELECT tk.*, p.client_id FROM project_tasks tk JOIN projects p ON p.id=tk.project_id WHERE tk.id=? AND p.client_id=?", Number(id), c.id);
      if (!t) fail("Task not found");
      await db.run("UPDATE time_entries SET task_id=NULL WHERE task_id=?", t.id);
      await db.run("DELETE FROM project_tasks WHERE id=?", t.id);
      return { ok: true };
    },
    async add_project_expense(clientRef, { project_id, name, kind = "expense", date, quantity = 1, cost_unit = 0, charge_type = "pass", markup_pct = 0, charge_amount, bill_line_id } = {}) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const p = await db.get("SELECT * FROM projects WHERE id=? AND client_id=?", Number(project_id), c.id);
      if (!p) fail("Project not found");
      name = String(name || "").trim() || "Expense";
      const k = kind === "estimated" ? "estimated" : "expense";
      if (date) checkDate(date);
      const qty = Number(quantity) || 1;
      const unit = Number(cost_unit) || 0;
      const costTotal = Math.round(qty * unit * 100) / 100;
      let ct = String(charge_type || "pass");
      if (!["markup", "pass", "custom", "non_chargeable"].includes(ct)) ct = "pass";
      let charge = 0;
      if (ct === "pass") charge = costTotal;
      else if (ct === "markup") charge = Math.round(costTotal * (1 + (Number(markup_pct) || 0) / 100) * 100) / 100;
      else if (ct === "custom") charge = Number(charge_amount) || 0;
      const { lastInsertRowid } = await db.insert(
        "INSERT INTO project_expenses (project_id, name, kind, date, quantity, cost_unit, cost_total, charge_type, markup_pct, charge_amount, bill_line_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
        p.id, name, k, date || null, qty, unit, costTotal, ct, Number(markup_pct) || 0, charge, bill_line_id || null
      );
      return db.get("SELECT * FROM project_expenses WHERE id=?", Number(lastInsertRowid));
    },
    async update_project_expense(clientRef, id, fields = {}) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const e = await db.get("SELECT e.*, p.client_id FROM project_expenses e JOIN projects p ON p.id=e.project_id WHERE e.id=? AND p.client_id=?", Number(id), c.id);
      if (!e) fail("Expense not found");
      const merged = { ...e, ...fields };
      await db.run("DELETE FROM project_expenses WHERE id=?", e.id);
      return api.add_project_expense(c.id, { project_id: e.project_id, name: merged.name, kind: e.kind, date: merged.date, quantity: merged.quantity, cost_unit: merged.cost_unit, charge_type: merged.charge_type, markup_pct: merged.markup_pct, charge_amount: merged.charge_amount });
    },
    async delete_project_expense(clientRef, id) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const e = await db.get("SELECT e.id FROM project_expenses e JOIN projects p ON p.id=e.project_id WHERE e.id=? AND p.client_id=?", Number(id), c.id);
      if (!e) fail("Expense not found");
      await db.run("DELETE FROM project_expenses WHERE id=?", e.id);
      return { ok: true };
    },
    async assign_project_staff(clientRef, { project_id, staff_names = [] } = {}) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const p = await db.get("SELECT * FROM projects WHERE id=? AND client_id=?", Number(project_id), c.id);
      if (!p) fail("Project not found");
      await db.run("DELETE FROM project_staff WHERE project_id=?", p.id);
      for (const n of staff_names) { const name = String(n || "").trim(); if (name) await db.run("INSERT INTO project_staff (project_id, staff_name) VALUES (?,?) ON CONFLICT DO NOTHING", p.id, name); }
      return db.all("SELECT * FROM project_staff WHERE project_id=? ORDER BY staff_name", p.id);
    },
    async list_staff_cost_rates(clientRef) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const fromTime = (await db.all("SELECT DISTINCT t.staff_name FROM time_entries t JOIN projects p ON p.id=t.project_id WHERE p.client_id=? AND t.staff_name != ''", c.id)).map((r) => r.staff_name);
      const fromAssign = (await db.all("SELECT DISTINCT s.staff_name FROM project_staff s JOIN projects p ON p.id=s.project_id WHERE p.client_id=?", c.id)).map((r) => r.staff_name);
      const rates = await db.all("SELECT * FROM staff_cost_rates WHERE client_id=?", c.id);
      const map = Object.fromEntries(rates.map((r) => [r.staff_name, r]));
      const names = [...new Set([...fromTime, ...fromAssign, ...rates.map((r) => r.staff_name)])].filter(Boolean).sort();
      return names.map((n) => ({ staff_name: n, hourly_cost: map[n] ? Number(map[n].hourly_cost) : 0, id: map[n] ? map[n].id : null }));
    },
    async update_staff_cost_rate(clientRef, { staff_name, hourly_cost } = {}) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      staff_name = String(staff_name || "").trim();
      if (!staff_name) fail("Staff name is required");
      await db.run("INSERT INTO staff_cost_rates (client_id, staff_name, hourly_cost) VALUES (?,?,?) ON CONFLICT(client_id, staff_name) DO UPDATE SET hourly_cost=excluded.hourly_cost", c.id, staff_name, Number(hourly_cost) || 0);
      return (await api.list_staff_cost_rates(c.id)).find((r) => r.staff_name === staff_name);
    },
    async invoice_project(clientRef, { project_id, mode = "tasks", amount, percent, memo } = {}) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const proj = await api.get_project(c.id, project_id);
      if (!proj.contact_id) fail("Project needs a contact to invoice");
      const date = today();
      const lines = [];
      const timeIds = [];
      const expIds = [];
      if (mode === "deposit" || mode === "project_amount") {
        let amt = Number(amount) || 0;
        if (mode === "project_amount" && percent != null) amt = Math.round((Number(proj.estimate_amount) || 0) * (Number(percent) / 100) * 100) / 100;
        if (!(amt > 0)) fail("Amount must be greater than zero");
        lines.push({ description: (mode === "deposit" ? "Deposit — " : "Project amount — ") + proj.name, account: "4000", amount: amt });
      } else if (mode === "tasks") {
        for (const t of proj.time_entries || []) {
          if (t.invoiced_document_id) continue;
          const task = (proj.tasks || []).find((x) => x.id === t.task_id);
          if (task && task.charge_type === "non_chargeable") continue;
          if (task && task.charge_type === "fixed") continue;
          const rate = t.charge_rate != null ? Number(t.charge_rate) : (task && task.charge_type === "hourly" ? Number(task.rate) : 0);
          const lineAmt = Math.round(Number(t.hours) * rate * 100) / 100;
          if (lineAmt > 0) { lines.push({ description: (task ? task.name + ": " : "") + (t.description || "Time") + " (" + api._fmtHours(t.hours) + ")", account: "4000", amount: lineAmt }); timeIds.push(t.id); }
        }
        for (const task of proj.tasks || []) {
          if (task.charge_type !== "fixed") continue;
          const entries = (proj.time_entries || []).filter((t) => t.task_id === task.id);
          const allInv = entries.length > 0 && entries.every((t) => t.invoiced_document_id);
          if (allInv) continue;
          if (Number(task.fixed_amount) > 0) {
            lines.push({ description: task.name + " (fixed)", account: "4000", amount: Number(task.fixed_amount) });
            for (const e of entries) if (!e.invoiced_document_id) timeIds.push(e.id);
          }
        }
        for (const e of proj.expenses || []) {
          if (e.invoiced_document_id || e.charge_type === "non_chargeable") continue;
          if (Number(e.charge_amount) > 0) { lines.push({ description: e.name || "Expense", account: "4000", amount: Number(e.charge_amount) }); expIds.push(e.id); }
        }
        if (!lines.length) fail("Nothing to invoice on this project");
      } else if (mode === "quote") {
        fail("Use Quote on the project, then invoice from Quotes & invoices, or choose Tasks & expenses / Project amount.");
      } else fail("Unknown invoice mode");
      const draft = await ledger.trade.createDraft(c.id, "invoice", { contact: proj.contact_id, date, due_date: null, memo: memo || ("Project: " + proj.name), lines });
      await db.run("INSERT INTO project_documents (project_id, kind, document_id, number) VALUES (?,?,?,?)", proj.id, "invoice", null, draft.number);
      const doc = await db.get("SELECT id FROM documents WHERE client_id=? AND kind='invoice' AND number=?", c.id, draft.number);
      if (doc) {
        await db.run("UPDATE project_documents SET document_id=? WHERE project_id=? AND number=? AND kind='invoice'", doc.id, proj.id, draft.number);
        for (const tid of timeIds) await db.run("UPDATE time_entries SET invoiced_document_id=? WHERE id=?", doc.id, tid);
        for (const eid of expIds) await db.run("UPDATE project_expenses SET invoiced_document_id=? WHERE id=?", doc.id, eid);
      }
      return { invoice: draft, project_id: proj.id, mode, note: "Draft invoice created. Nothing posted to the books." };
    },
    async quote_project(clientRef, { project_id, memo } = {}) {
      await api._ensureProjectsTables();
      const c = await clientRow(db, clientRef);
      const proj = await api.get_project(c.id, project_id);
      if (!proj.contact_id) fail("Project needs a contact for a quote");
      const lines = [];
      for (const t of proj.tasks || []) {
        if (t.charge_type === "non_chargeable") continue;
        let amt = t.charge_type === "hourly" ? (Number(t.estimated_hours) || 0) * (Number(t.rate) || 0) : Number(t.fixed_amount) || 0;
        if (amt > 0) lines.push({ description: t.name, account: "4000", quantity: 1, unit_amount: amt, amount: amt });
      }
      for (const e of proj.estimated_expenses || []) {
        if (e.charge_type === "non_chargeable") continue;
        if (Number(e.charge_amount) > 0) lines.push({ description: e.name || "Estimated expense", account: "4000", quantity: 1, unit_amount: Number(e.charge_amount), amount: Number(e.charge_amount) });
      }
      if (!lines.length) fail("Add tasks or estimated expenses before creating a quote");
      const q = await api.draft_quote(c.id, { contact: proj.contact_id, date: today(), memo: memo || ("Project: " + proj.name), lines });
      const qrow = await db.get("SELECT id FROM quotes WHERE client_id=? AND number=?", c.id, q.number);
      if (qrow) await db.run("INSERT INTO project_documents (project_id, kind, quote_id, number) VALUES (?,?,?,?)", proj.id, "quote", qrow.id, q.number);
      return { quote: q, project_id: proj.id, note: "Draft quote created and linked to the project." };
    },
    async list_expenses(clientRef, { status } = {}) {
      const c = await clientRow(db, clientRef);
      let rows = await db.all("SELECT * FROM expenses WHERE client_id=? ORDER BY date DESC, id DESC", c.id);
      if (status) rows = rows.filter((r) => r.status === status);
      return rows;
    },
    async add_expense(clientRef, exp = {}) {
      const c = await clientRow(db, clientRef);
      checkDate(exp.date || today());
      const amount = Number(exp.amount);
      if (!(amount > 0)) fail("Expense amount must be greater than zero");
      const { lastInsertRowid } = await db.insert("INSERT INTO expenses (client_id, date, description, amount, account_code, contact_name, status) VALUES (?,?,?,?,?,?,?)", c.id, exp.date || today(), String(exp.description || ""), amount, exp.account_code || null, String(exp.contact_name || ""), exp.status || "to_review");
      return db.get("SELECT * FROM expenses WHERE id=?", Number(lastInsertRowid));
    },
    async update_expense_status(clientRef, id, status) {
      const c = await clientRow(db, clientRef);
      if (!["to_review","approved","reimbursed","void"].includes(status)) fail("Invalid expense status");
      const row = await db.get("SELECT * FROM expenses WHERE id=? AND client_id=?", Number(id), c.id);
      if (!row) fail("Expense not found");
      await db.run("UPDATE expenses SET status=? WHERE id=?", status, row.id);
      return db.get("SELECT * FROM expenses WHERE id=?", row.id);
    },
  };
}
