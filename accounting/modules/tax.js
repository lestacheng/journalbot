// Tax settings, sales tax summary/audit, tax returns, and profits tax provision.
import { checkDate, fromCents, money, toCents, today, computeLineTax, fail, clientRow, nextPrefixed } from "./shared.js";

export function createTaxModule({ db, ledger, api }) {
  return {
    async sales_tax_report(clientRef, opts = {}) { return api.sales_tax_summary(clientRef, opts); },
    async get_tax_settings(clientRef) {
      await api._ensureTaxTables();
      const c = await clientRow(db, clientRef);
      const s = await api.get_org_settings(c.id);
      return {
        client: c.name, currency: c.currency,
        tax_basis: s.tax_basis || "none",
        tax_id_number: s.tax_id_number || "",
        tax_id_display_name: s.tax_id_display_name || "Tax reg",
        tax_period: String(s.tax_period || "3"),
        sales_amounts_are: s.sales_amounts_are || "exclusive",
        purchase_amounts_are: s.purchase_amounts_are || "exclusive",
        sales_tax_account: s.sales_tax_account || "2310",
        financial_year_end: s.financial_year_end || "03-31",
        lock_date: s.lock_date || null,
        base_currency: s.base_currency || c.currency,
      };
    },
    async update_tax_settings(clientRef, fields = {}) {
      await api._ensureTaxTables();
      const c = await clientRow(db, clientRef);
      const payload = {};
      for (const k of ["tax_basis","tax_id_number","tax_id_display_name","tax_period","sales_amounts_are","purchase_amounts_are","sales_tax_account"]) {
        if (fields[k] !== undefined) payload[k] = fields[k];
      }
      if (payload.tax_basis !== undefined) {
        const v = String(payload.tax_basis || "none").toLowerCase();
        if (!["none","accrual","cash"].includes(v)) fail("Tax basis must be none, accrual or cash");
        payload.tax_basis = v;
      }
      if (payload.tax_period !== undefined) {
        let v = String(payload.tax_period || "3");
        if (v === "annually") v = "12";
        if (!["1","2","3","6","12"].includes(v)) fail("Tax period must be 1, 2, 3, 6 or 12 months");
        payload.tax_period = v;
      }
      for (const key of ["sales_amounts_are","purchase_amounts_are"]) {
        if (payload[key] !== undefined) {
          let v = String(payload[key] || "exclusive").toLowerCase().replace(/\s+/g, "_");
          if (v === "based_on_last_sale" || v === "last_sale") v = "based_on_last_sale";
          if (v === "based_on_last_purchase" || v === "last_purchase") v = "based_on_last_purchase";
          const allowed = key === "sales_amounts_are"
            ? ["exclusive","inclusive","none","based_on_last_sale"]
            : ["exclusive","inclusive","none","based_on_last_purchase"];
          if (!allowed.includes(v)) fail(key + " must be exclusive, inclusive, none or based on last " + (key.startsWith("sales") ? "sale" : "purchase"));
          payload[key] = v;
        }
      }
      await api.update_org_settings(c.id, payload);
      const code = ((await api.get_tax_settings(c.id)).sales_tax_account || "2310").trim();
      if (!(await db.get("SELECT id FROM accounts WHERE client_id=? AND code=?", c.id, code))) {
        await db.run("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)", c.id, code, "Sales tax / GST control", "liability");
      }
      if (!(await db.get("SELECT id FROM accounts WHERE client_id=? AND code=?", c.id, "5700"))) {
        await db.run("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)", c.id, "5700", "Profits tax expense", "expense");
      }
      return api.get_tax_settings(c.id);
    },
    async _taxLineRows(clientId, { from, to, basis } = {}) {
      const settings = await api.get_tax_settings(clientId);
      basis = basis || (settings.tax_basis === "cash" ? "cash" : "accrual");
      let sql = "SELECT d.id AS document_id, d.kind, d.number, d.date AS doc_date, d.status, d.tax_mode, " +
        "ct.name AS contact_name, dl.line_no, dl.description, dl.amount AS net_cents, COALESCE(dl.tax_amount,0) AS tax_cents, " +
        "dl.tax_rate_id, a.code AS account_code, a.name AS account_name, a.type AS account_type, " +
        "tr.name AS tax_rate_name, tr.rate AS tax_rate_pct " +
        "FROM document_lines dl " +
        "JOIN documents d ON d.id = dl.document_id " +
        "JOIN contacts ct ON ct.id = d.contact_id " +
        "JOIN accounts a ON a.id = dl.account_id " +
        "LEFT JOIN tax_rates tr ON tr.id = dl.tax_rate_id " +
        "WHERE d.client_id=? AND d.status='issued'";
      const params = [clientId];
      if (basis !== "cash") {
        if (from) { sql += " AND d.date>=?"; params.push(from); }
        if (to) { sql += " AND d.date<=?"; params.push(to); }
      }
      sql += " ORDER BY d.date, d.kind, d.number, dl.line_no";
      let rows = await db.all(sql, ...params);
      if (basis === "cash") {
        const docPaidRatio = new Map();
        for (const r of rows) {
          if (docPaidRatio.has(r.document_id)) continue;
          const gross = (await db.get("SELECT COALESCE(SUM(amount + COALESCE(tax_amount,0)),0) AS g FROM document_lines WHERE document_id=?", r.document_id)).g;
          let pSql = "SELECT COALESCE(SUM(p.amount - COALESCE(o.amount,0)),0) AS paid FROM document_payments p " +
            "LEFT JOIN payment_overpayments o ON o.payment_id=p.id " +
            "WHERE p.document_id=? AND NOT EXISTS (SELECT 1 FROM journal_entries rev WHERE rev.reverses_id=p.journal_entry_id AND rev.status='posted')";
          const pArgs = [r.document_id];
          if (from) { pSql += " AND p.date>=?"; pArgs.push(from); }
          if (to) { pSql += " AND p.date<=?"; pArgs.push(to); }
          const paidInPeriod = (await db.get(pSql, ...pArgs)).paid;
          docPaidRatio.set(r.document_id, gross > 0 ? Math.min(1, paidInPeriod / gross) : 0);
        }
        rows = rows
          .filter((r) => (docPaidRatio.get(r.document_id) || 0) > 0)
          .map((r) => {
            const ratio = docPaidRatio.get(r.document_id);
            return {
              ...r,
              net_cents: Math.round((Number(r.net_cents) || 0) * ratio),
              tax_cents: Math.round((Number(r.tax_cents) || 0) * ratio),
            };
          });
      }
      // Include issued credit notes with opposite sign on sales/purchase tax
      let cnSql = "SELECT cn.id AS document_id, CASE WHEN cn.kind='sales' THEN 'invoice' ELSE 'bill' END AS kind, " +
        "cn.number, cn.date AS doc_date, cn.status, COALESCE(cn.tax_mode,'none') AS tax_mode, " +
        "ct.name AS contact_name, cl.line_no, cl.description, -cl.amount AS net_cents, -COALESCE(cl.tax_amount,0) AS tax_cents, " +
        "cl.tax_rate_id, a.code AS account_code, a.name AS account_name, a.type AS account_type, " +
        "tr.name AS tax_rate_name, tr.rate AS tax_rate_pct " +
        "FROM credit_note_lines cl " +
        "JOIN credit_notes cn ON cn.id = cl.credit_note_id " +
        "JOIN contacts ct ON ct.id = cn.contact_id " +
        "JOIN accounts a ON a.id = cl.account_id " +
        "LEFT JOIN tax_rates tr ON tr.id = cl.tax_rate_id " +
        "WHERE cn.client_id=? AND cn.status='issued'";
      const cnParams = [clientId];
      if (from) { cnSql += " AND cn.date>=?"; cnParams.push(from); }
      if (to) { cnSql += " AND cn.date<=?"; cnParams.push(to); }
      try {
        const cnRows = await db.all(cnSql, ...cnParams);
        rows = rows.concat(cnRows);
      } catch {}
      return { basis, settings, rows };
    },
    async sales_tax_summary(clientRef, { from, to, group_by = "rate", basis } = {}) {
      await api._ensureTaxTables();
      const c = await clientRow(db, clientRef);
      const { basis: usedBasis, settings, rows } = await api._taxLineRows(c.id, { from, to, basis });
      const rates = await api.list_tax_rates(c.id);
      group_by = String(group_by || "rate");
      if (!["rate","component","account_type"].includes(group_by)) group_by = "rate";
      const groups = [];
      const push = (key, label, net, tax, meta = {}) => {
        let g = groups.find((x) => x.key === key);
        if (!g) { g = { key, label, net: 0, tax: 0, lines: 0, ...meta }; groups.push(g); }
        g.net += net; g.tax += tax; g.lines += 1;
      };
      for (const r of rows) {
        const net = (Number(r.net_cents) || 0) / 100;
        const tax = (Number(r.tax_cents) || 0) / 100;
        const sign = r.kind === "bill" ? -1 : 1;
        if (group_by === "account_type") {
          push(r.account_type || "other", (r.account_type || "other") + " accounts", net * sign, tax * sign, { account_type: r.account_type });
        } else if (group_by === "component") {
          const comps = r.tax_rate_id ? await db.all("SELECT * FROM tax_components WHERE tax_rate_id=? ORDER BY sort_order,id", r.tax_rate_id) : [];
          if (!comps.length) {
            push("none", "No tax / " + (r.tax_rate_name || "None"), net * sign, tax * sign);
          } else {
            let running = 0;
            const parts = comps.map((comp) => {
              const rate = Number(comp.rate) || 0;
              let contrib = Number(comp.is_compound) ? rate * (1 + running / 100) : rate;
              running += contrib;
              return { comp, contrib };
            });
            const totalContrib = parts.reduce((s, p) => s + p.contrib, 0) || 1;
            for (const p of parts) {
              const share = tax * (p.contrib / totalContrib);
              push("c:" + p.comp.name + ":" + (r.tax_rate_id || 0), p.comp.name + " — " + (r.tax_rate_name || ""), net * sign * (p.contrib / totalContrib), share * sign, { component: p.comp.name, rate_name: r.tax_rate_name, rate_pct: p.comp.rate });
            }
          }
        } else {
          const label = r.tax_rate_name ? (r.tax_rate_name + " (" + (r.tax_rate_pct || 0) + "%)") : "No tax";
          push("r:" + (r.tax_rate_id || 0), label, net * sign, tax * sign, { tax_rate_id: r.tax_rate_id, rate_name: r.tax_rate_name, rate_pct: Number(r.tax_rate_pct) || 0 });
        }
      }
      const sales_tax = rows.filter((r) => r.kind === "invoice").reduce((s, r) => s + (Number(r.tax_cents) || 0), 0) / 100;
      const purchase_tax = rows.filter((r) => r.kind === "bill").reduce((s, r) => s + (Number(r.tax_cents) || 0), 0) / 100;
      const storedTaxWhileNone = settings.tax_basis === "none" && rows.some((r) => Number(r.tax_cents) !== 0);
      const note = settings.tax_basis === "none"
        ? (storedTaxWhileNone
          ? "Tax basis is None (typical for Hong Kong). Some issued lines still carry tax amounts saved earlier; those stored amounts are shown as recorded and are not changed. New lines save no tax while the basis is None."
          : "Tax basis is None (typical for Hong Kong). Sales tax on invoices and bills stays at 0 until you turn on Accrual or Cash basis under Tax settings.")
        : (rows.some((r) => Number(r.tax_cents) > 0)
          ? "Summary from issued document lines with tax amounts."
          : "Tax basis is on, but no line-level tax amounts are stored yet. Add tax rates to invoice/bill lines to populate this report.");
      return {
        client: c.name, currency: c.currency,
        period: { from: from || null, to: to || null },
        tax_reg: settings.tax_id_number || "",
        tax_id_display_name: settings.tax_id_display_name || "Tax reg",
        tax_basis: usedBasis,
        org_tax_basis: settings.tax_basis || "none",
        tax_period: settings.tax_period || "3",
        group_by,
        groups: groups.map((g) => ({ ...g, net: Math.round(g.net * 100) / 100, tax: Math.round(g.tax * 100) / 100 })),
        rates,
        sales_tax: Math.round(sales_tax * 100) / 100,
        purchase_tax: Math.round(purchase_tax * 100) / 100,
        net_tax: Math.round((sales_tax - purchase_tax) * 100) / 100,
        note,
      };
    },
    async sales_tax_audit(clientRef, { from, to, basis, tax_rate_id } = {}) {
      await api._ensureTaxTables();
      const c = await clientRow(db, clientRef);
      const { basis: usedBasis, settings, rows } = await api._taxLineRows(c.id, { from, to, basis });
      let lines = rows;
      if (tax_rate_id) lines = lines.filter((r) => Number(r.tax_rate_id) === Number(tax_rate_id));
      return {
        client: c.name, currency: c.currency,
        period: { from: from || null, to: to || null },
        tax_reg: settings.tax_id_number || "",
        tax_id_display_name: settings.tax_id_display_name || "Tax reg",
        tax_period: settings.tax_period || "3",
        tax_basis: usedBasis,
        org_tax_basis: settings.tax_basis || "none",
        lines: lines.map((r) => {
          const net = (Number(r.net_cents) || 0) / 100;
          const tax = (Number(r.tax_cents) || 0) / 100;
          const sign = r.kind === "bill" ? -1 : 1;
          return {
            date: r.doc_date, kind: r.kind, number: r.number, contact: r.contact_name,
            reference: r.number, details: r.description,
            description: r.description, account: (r.account_code || "") + " " + (r.account_name || ""),
            account_code: r.account_code, account_name: r.account_name,
            account_type: r.account_type, tax_rate: r.tax_rate_name || "No tax",
            tax_rate_pct: Number(r.tax_rate_pct) || 0,
            tax_rate_id: r.tax_rate_id, net, tax, gross: Math.round((net + tax) * 100) / 100,
            signed_net: net * sign, signed_tax: tax * sign, signed_gross: (net + tax) * sign,
          };
        }),
        prior_period_adjustments: [],
        note: settings.tax_basis === "none" ? (lines.some((r) => Number(r.tax_cents) !== 0) ? "Tax basis is None — audit lines show issued documents. Some lines still carry tax amounts saved earlier; those stored amounts are shown as recorded and are not changed." : "Tax basis is None — audit lines show issued documents; tax amounts are 0 until tax is turned on.") : "",
      };
    },
    async list_tax_returns(clientRef) {
      await api._ensureTaxTables();
      const c = await clientRow(db, clientRef);
      return db.all("SELECT id, from_date, to_date, basis, status, group_by, note, published_at, created_at FROM tax_returns WHERE client_id=? ORDER BY to_date DESC, id DESC", c.id);
    },
    async get_tax_return(clientRef, id) {
      await api._ensureTaxTables();
      const c = await clientRow(db, clientRef);
      const row = await db.get("SELECT * FROM tax_returns WHERE id=? AND client_id=?", Number(id), c.id);
      if (!row) fail("Tax return not found");
      let snapshot = {};
      try { snapshot = JSON.parse(row.snapshot || "{}"); } catch {}
      return { ...row, snapshot };
    },
    async save_tax_return_draft(clientRef, { from, to, basis, group_by = "rate", note = "", id } = {}) {
      await api._ensureTaxTables();
      const c = await clientRow(db, clientRef);
      if (!from || !to) fail("From and to dates are required");
      const summary = await api.sales_tax_summary(c.id, { from, to, basis, group_by });
      const audit = await api.sales_tax_audit(c.id, { from, to, basis });
      const snapshot = JSON.stringify({ summary, audit_count: (audit.lines || []).length });
      if (id) {
        const row = await db.get("SELECT * FROM tax_returns WHERE id=? AND client_id=?", Number(id), c.id);
        if (!row) fail("Tax return not found");
        if (row.status === "published") fail("Published tax returns are snapshots and cannot be edited. Save a new draft instead.");
        await db.run("UPDATE tax_returns SET from_date=?, to_date=?, basis=?, group_by=?, snapshot=?, note=? WHERE id=?", from, to, summary.tax_basis, group_by, snapshot, String(note || ""), row.id);
        return api.get_tax_return(c.id, row.id);
      }
      const { lastInsertRowid } = await db.insert("INSERT INTO tax_returns (client_id, from_date, to_date, basis, status, group_by, snapshot, note) VALUES (?,?,?,?,'draft',?,?,?)", c.id, from, to, summary.tax_basis, group_by, snapshot, String(note || ""));
      return api.get_tax_return(c.id, Number(lastInsertRowid));
    },
    async publish_tax_return(clientRef, id) {
      await api._ensureTaxTables();
      const c = await clientRow(db, clientRef);
      const row = await db.get("SELECT * FROM tax_returns WHERE id=? AND client_id=?", Number(id), c.id);
      if (!row) fail("Tax return not found");
      if (row.status === "published") fail("This tax return is already published");
      const summary = await api.sales_tax_summary(c.id, { from: row.from_date, to: row.to_date, basis: row.basis, group_by: row.group_by });
      const audit = await api.sales_tax_audit(c.id, { from: row.from_date, to: row.to_date, basis: row.basis });
      const snapshot = JSON.stringify({ summary, audit_count: (audit.lines || []).length, published_lines: audit.lines });
      await db.run("UPDATE tax_returns SET status='published', snapshot=?, published_at=NOW() WHERE id=?", snapshot, row.id);
      try {
        const s = await api.get_org_settings(c.id);
        if (!s.lock_date || s.lock_date < row.to_date) await api.update_org_settings(c.id, { lock_date: row.to_date });
      } catch (e) {}
      return api.get_tax_return(c.id, row.id);
    },
    async profits_tax_provision(clientRef, { year_end, amount, date, memo } = {}) {
      await api._ensureTaxTables();
      const c = await clientRow(db, clientRef);
      const settings = await api.get_tax_settings(c.id);
      year_end = String(year_end || "").trim();
      if (!year_end) {
        const fye = settings.financial_year_end || "03-31";
        const now = new Date();
        let y = now.getFullYear();
        year_end = y + "-" + fye;
        if (year_end > today()) year_end = (y - 1) + "-" + fye;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(year_end)) fail("year_end must be YYYY-MM-DD");
      amount = Number(amount);
      if (!Number.isFinite(amount) || amount <= 0) fail("Profits tax amount must be a positive number");
      date = date || year_end;
      if (!(await db.get("SELECT id FROM accounts WHERE client_id=? AND code=?", c.id, "2300"))) {
        await db.run("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)", c.id, "2300", "Profits tax payable", "liability");
      }
      if (!(await db.get("SELECT id FROM accounts WHERE client_id=? AND code=?", c.id, "5700"))) {
        await db.run("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)", c.id, "5700", "Profits tax expense", "expense");
      }
      const m = String(memo || ("Profits tax provision for year ended " + year_end));
      const draft = await ledger.createDraft(c.id, {
        date, memo: m, reference: "PTP-" + year_end,
        lines: [
          { account: "5700", debit: amount, description: "Profits tax expense" },
          { account: "2300", credit: amount, description: "Profits tax payable" },
        ],
      });
      const posted = await ledger.postEntry(c.id, draft.entry_no);
      return { client: c.name, currency: c.currency, year_end, amount, journal_entry: posted, next_step: "Posted profits tax provision. Review journal entry #" + posted.entry_no + "." };
    },
    async _ensureProjectsTables() {
      // Schema is managed by PostgreSQL migrations (migrations/001_initial_schema.sql).
    },
    _projectTabStatus(status) {
      if (status === "draft") return "draft";
      if (status === "completed" || status === "cancelled" || status === "closed") return "closed";
      return "in_progress";
    },
    _fmtHours(h) {
      const n = Number(h) || 0;
      const mins = Math.round(n * 60);
      const hh = Math.floor(mins / 60);
      const mm = mins % 60;
      return hh + "h " + mm + "m";
    },
    _fmtHoursColon(h) {
      const n = Number(h) || 0;
      const mins = Math.round(Math.abs(n) * 60);
      const hh = Math.floor(mins / 60);
      const mm = mins % 60;
      return hh + ":" + String(mm).padStart(2, "0");
    },
    async _projectSpent(projectId) {
      const tasks = await db.all("SELECT * FROM project_tasks WHERE project_id=?", projectId);
      const time = await db.all("SELECT t.*, tk.charge_type, tk.rate, tk.fixed_amount FROM time_entries t LEFT JOIN project_tasks tk ON tk.id = t.task_id WHERE t.project_id=?", projectId);
      const expenses = await db.all("SELECT * FROM project_expenses WHERE project_id=? AND kind='expense'", projectId);
      let timeValue = 0;
      for (const t of time) {
        const ct = t.charge_type || "hourly";
        if (ct === "non_chargeable" || ct === "fixed") continue;
        const rate = t.charge_rate != null ? Number(t.charge_rate) : Number(t.rate) || 0;
        timeValue += Number(t.hours) * rate;
      }
      for (const tk of tasks) { if (tk.charge_type === "fixed") timeValue += Number(tk.fixed_amount) || 0; }
      let expValue = 0, expCost = 0;
      for (const e of expenses) {
        expCost += Number(e.cost_total) || 0;
        if (e.charge_type !== "non_chargeable") expValue += Number(e.charge_amount) || 0;
      }
      let costToYou = 0;
      for (const t of time) costToYou += Number(t.hours) * (Number(t.cost_rate) || 0);
      costToYou += expCost;
      let uninvoiced = 0;
      for (const t of time) {
        if (t.invoiced_document_id) continue;
        const ct = t.charge_type || "hourly";
        if (ct === "non_chargeable" || ct === "fixed") continue;
        const rate = t.charge_rate != null ? Number(t.charge_rate) : Number(t.rate) || 0;
        uninvoiced += Number(t.hours) * rate;
      }
      for (const e of expenses) {
        if (!e.invoiced_document_id && e.charge_type !== "non_chargeable") uninvoiced += Number(e.charge_amount) || 0;
      }
      for (const tk of tasks) {
        if (tk.charge_type !== "fixed") continue;
        const entries = time.filter((t) => t.task_id === tk.id);
        const allInv = entries.length > 0 && entries.every((t) => t.invoiced_document_id);
        if (!allInv) uninvoiced += Number(tk.fixed_amount) || 0;
      }
      return {
        spent: Math.round((timeValue + expValue) * 100) / 100,
        cost_to_you: Math.round(costToYou * 100) / 100,
        uninvoiced: Math.round(uninvoiced * 100) / 100,
        hours_logged: time.reduce((s, t) => s + Number(t.hours), 0),
      };
    },
    async _projectInvoiced(projectId) {
      const links = await db.all("SELECT * FROM project_documents WHERE project_id=? AND kind='invoice'", projectId);
      let total = 0;
      const docs = [];
      for (const l of links) {
        if (!l.document_id) continue;
        const d = await db.get("SELECT d.*, ct.name AS contact FROM documents d JOIN contacts ct ON ct.id=d.contact_id WHERE d.id=?", l.document_id);
        if (!d || d.status === "void") continue;
        const sum = (await db.get("SELECT COALESCE(SUM(amount),0) AS a FROM document_lines WHERE document_id=?", d.id)).a;
        const amt = fromCents(sum);
        total += amt;
        docs.push({ id: d.id, number: d.number, status: d.status, date: d.date, total: amt, contact: d.contact, kind: "invoice" });
      }
      return { total: Math.round(total * 100) / 100, documents: docs };
    },
    async _projectQuotes(projectId) {
      const links = await db.all("SELECT * FROM project_documents WHERE project_id=? AND kind='quote'", projectId);
      const docs = [];
      for (const l of links) {
        if (!l.quote_id) continue;
        const q = await db.get("SELECT q.*, ct.name AS contact FROM quotes q JOIN contacts ct ON ct.id=q.contact_id WHERE q.id=?", l.quote_id);
        if (!q) continue;
        const sum = (await db.get("SELECT COALESCE(SUM(amount + tax_amount),0) AS a FROM quote_lines WHERE quote_id=?", q.id)).a;
        docs.push({ id: q.id, number: q.number, status: q.status, date: q.date, total: fromCents(sum), contact: q.contact, kind: "quote" });
      }
      return docs;
    },
    async _enrichProject(p, c) {
      const spent = await api._projectSpent(p.id);
      const inv = await api._projectInvoiced(p.id);
      let estimate = p.estimate_amount != null ? Number(p.estimate_amount) : null;
      if (p.estimate_from_tasks) {
        const tasks = await db.all("SELECT * FROM project_tasks WHERE project_id=?", p.id);
        const estExp = await db.all("SELECT * FROM project_expenses WHERE project_id=? AND kind='estimated'", p.id);
        let e = 0;
        for (const t of tasks) {
          if (t.charge_type === "hourly") e += (Number(t.estimated_minutes) / 60) * (Number(t.rate) || 0);
          else if (t.charge_type === "fixed") e += Number(t.fixed_amount) || 0;
        }
        for (const x of estExp) e += Number(x.charge_amount) || 0;
        estimate = Math.round(e * 100) / 100;
      }
      const tab = api._projectTabStatus(p.status);
      const pct = estimate && estimate > 0 ? Math.round((spent.spent / estimate) * 10000) / 100 : 0;
      return {
        ...p, contact: p.contact || null, tab_status: tab, estimate_amount: estimate,
        hours_logged: spent.hours_logged, spent: spent.spent, time_expenses: spent.spent,
        invoiced: inv.total, to_be_invoiced: spent.uninvoiced, cost_to_you: spent.cost_to_you,
        percent_spent: pct, currency: c.currency, visibility: p.visibility || "public",
      };
    },

    async _ensureTaxTables() {
      // Schema is managed by PostgreSQL migrations (migrations/001_initial_schema.sql).
    },
    _effectiveRate(components) {
      let eff = 0, running = 0;
      for (const c of components || []) {
        const r = Number(c.rate) || 0;
        if (Number(c.is_compound)) { const add = r * (1 + running / 100); eff += add; running += add; }
        else { eff += r; running += r; }
      }
      return Math.round(eff * 10000) / 10000;
    },
    async _rateUsage(clientId, rateId) {
      let onProducts = 0;
      try { onProducts = (await db.get("SELECT COUNT(*) AS n FROM products WHERE client_id=? AND tax_rate_id=?", clientId, rateId)).n; } catch (e) { onProducts = 0; }
      let onLines = 0;
      try { onLines = (await db.get("SELECT COUNT(*) AS n FROM document_lines dl JOIN documents d ON d.id=dl.document_id WHERE d.client_id=? AND dl.tax_rate_id=?", clientId, rateId)).n; } catch (e) { onLines = 0; }
      let onAccounts = 0;
      try { onAccounts = (await db.get("SELECT COUNT(*) AS n FROM accounts WHERE client_id=? AND tax_rate_id=?", clientId, rateId)).n; } catch (e) { onAccounts = 0; }
      return { products: onProducts, document_lines: onLines, accounts: onAccounts, total: onProducts + onLines + onAccounts };
    },
    async _formatTaxRate(row, clientId) {
      const components = (await db.all("SELECT id, name, rate, is_compound, non_recoverable, sort_order FROM tax_components WHERE tax_rate_id=? ORDER BY sort_order, id", row.id)).map((c) => ({ ...c, is_compound: !!Number(c.is_compound), non_recoverable: !!Number(c.non_recoverable) }));
      const usage = await api._rateUsage(clientId, row.id);
      const effective = components.length ? api._effectiveRate(components) : Number(row.rate) || 0;
      return { ...row, rate: effective, components, accounts_using: usage.total, usage, active: row.active !== 0 && row.active !== false };
    },
  };
}
