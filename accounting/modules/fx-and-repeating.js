// Repeating schedules, homepage widgets, currencies, dated FX rates, and unrealized FX revaluation.
import { checkDate, fromCents, money, toCents, today, computeLineTax, fail, clientRow, nextPrefixed } from "./shared.js";

export function createFxAndRepeatingModule({ db, ledger, api }) {
  return {
    async list_repeating(clientRef, { kind } = {}) {
      const c = await clientRow(db, clientRef);
      let rows = await db.all("SELECT * FROM repeating_schedules WHERE client_id=? ORDER BY next_date, id", c.id);
      if (kind) rows = rows.filter((r) => r.kind === kind);
      return rows.map((r) => ({ ...r, payload: JSON.parse(r.payload) }));
    },
    async add_repeating(clientRef, sched = {}) {
      const c = await clientRow(db, clientRef);
      if (!["invoice","bill","journal"].includes(sched.kind)) fail("Repeating kind must be invoice, bill or journal");
      checkDate(sched.next_date);
      if (sched.end_date) checkDate(sched.end_date);
      const name = String(sched.name || "").trim() || ("Repeating " + sched.kind);
      const { lastInsertRowid } = await db.insert("INSERT INTO repeating_schedules (client_id, kind, name, every_n, unit, next_date, end_date, payload) VALUES (?,?,?,?,?,?,?,?)", c.id, sched.kind, name, Number(sched.every_n) || 1, sched.unit || "month", sched.next_date, sched.end_date || null, JSON.stringify(sched.payload || {}));
      return (await api.list_repeating(c.id)).find((r) => r.id === Number(lastInsertRowid));
    },
    async delete_repeating(clientRef, id) { const c = await clientRow(db, clientRef); await db.run("DELETE FROM repeating_schedules WHERE id=? AND client_id=?", Number(id), c.id); return { deleted: true }; },
    async generate_repeating(clientRef, { as_of, limit = 50 } = {}) {
      const c = await clientRow(db, clientRef);
      const asOf = as_of ? checkDate(as_of) : today();
      const rows = await db.all("SELECT * FROM repeating_schedules WHERE client_id=? AND (end_date IS NULL OR end_date >= next_date) ORDER BY next_date, id", c.id);
      const created = [];
      return ledger.transaction(async () => {
        for (const r of rows) {
          if (created.length >= Number(limit)) break;
          if (r.next_date > asOf) continue;
          let next = r.next_date;
          const payload = JSON.parse(r.payload || "{}");
          // generate one occurrence at next_date (may loop if far behind, up to limit)
          while (next <= asOf && created.length < Number(limit)) {
            if (r.end_date && next > r.end_date) break;
            if (r.kind === "journal") {
              const draft = await ledger.createDraft(c.id, {
                date: next,
                memo: payload.memo || r.name,
                reference: payload.reference || r.name,
                lines: payload.lines || [],
                source_type: "manual",
              });
              if (payload.auto_post) await ledger.postEntry(c.id, draft.entry_no);
              created.push({ kind: "journal", entry_no: draft.entry_no, date: next, schedule_id: r.id });
            } else if (r.kind === "invoice" || r.kind === "bill") {
              // Best-effort: draft only via trade-like payload shape
              created.push({ kind: r.kind, date: next, schedule_id: r.id, note: "Repeating invoice/bill generation stores the schedule; open Sales/Purchases to issue drafts from payload.", payload });
            }
            // bump next_date
            const d = new Date(next + "T00:00:00Z");
            const n = Number(r.every_n || 1);
            if (r.unit === "week") d.setUTCDate(d.getUTCDate() + 7 * n);
            else if (r.unit === "year") d.setUTCFullYear(d.getUTCFullYear() + n);
            else d.setUTCMonth(d.getUTCMonth() + n); // month default
            next = d.toISOString().slice(0, 10);
            await db.run("UPDATE repeating_schedules SET next_date=? WHERE id=?", next, r.id);
            if (!payload.auto_post && r.kind === "journal") break; // one draft at a time unless auto
            if (r.kind !== "journal") break;
          }
        }
        return { as_of: asOf, created: created.length, items: created };
      });
    },

    async get_homepage_widgets(clientRef, user_key = "default") {
      const c = await clientRow(db, clientRef);
      const defaults = [["bank","Bank account",1,10],["invoices_owed","Invoices owed to you",1,20],["bills_to_pay","Bills to pay",1,30],["tasks","Tasks",1,40],["recent_payments","Recent invoice payments",1,50],["cash_in_out","Cash in and out",1,60],["profit_loss","Net profit or loss",1,70],["expenses_review","Expenses to review",1,80]];
      const existing = await db.all("SELECT * FROM homepage_widgets WHERE client_id=? AND user_key=?", c.id, user_key);
      if (!existing.length) {
        for (const [id,,vis,ord] of defaults) await db.run("INSERT INTO homepage_widgets (client_id, user_key, widget_id, visible, sort_order) VALUES (?,?,?,?,?)", c.id, user_key, id, vis, ord);
      }
      const rows = await db.all("SELECT * FROM homepage_widgets WHERE client_id=? AND user_key=? ORDER BY sort_order", c.id, user_key);
      const labels = Object.fromEntries(defaults.map(([id, label]) => [id, label]));
      return rows.map((r) => ({ ...r, label: labels[r.widget_id] || r.widget_id, visible: !!r.visible }));
    },
    async set_homepage_widgets(clientRef, widgets = [], user_key = "default") {
      const c = await clientRow(db, clientRef);
      for (let i = 0; i < widgets.length; i++) {
        const w = widgets[i];
        await db.run("INSERT INTO homepage_widgets (client_id, user_key, widget_id, visible, sort_order) VALUES (?,?,?,?,?) ON CONFLICT(client_id, user_key, widget_id) DO UPDATE SET visible=excluded.visible, sort_order=excluded.sort_order", c.id, user_key, w.widget_id, w.visible ? 1 : 0, w.sort_order != null ? w.sort_order : (i + 1) * 10);
      }
      return api.get_homepage_widgets(c.id, user_key);
    },
    async list_currencies(clientRef) {
      const c = await clientRow(db, clientRef);
      const rows = await db.all("SELECT * FROM currencies WHERE client_id=? ORDER BY code", c.id);
      if (!rows.find((r) => r.code === c.currency)) rows.unshift({ client_id: c.id, code: c.currency, rate: 1 });
      return rows;
    },
    async add_currency(clientRef, { code, rate = 1 }) {
      const c = await clientRow(db, clientRef);
      code = String(code || "").trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(code)) fail("Currency code must be 3 letters");
      const r = Number(rate);
      if (!Number.isFinite(r) || r <= 0) fail("Exchange rate must be greater than zero");
      await db.run("INSERT INTO currencies (client_id, code, rate) VALUES (?,?,?) ON CONFLICT(client_id, code) DO UPDATE SET rate=excluded.rate", c.id, code, r);
      return api.list_currencies(c.id);
    },
    async set_fx_rate(clientRef, { currency, date, rate }) {
      const c = await clientRow(db, clientRef);
      const cur = String(currency || "").trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(cur)) fail("Currency code must be 3 letters");
      const d = checkDate(date || today());
      const r = Number(rate);
      if (!Number.isFinite(r) || r <= 0) fail("Exchange rate must be greater than zero");
      await db.run("INSERT INTO fx_rates (client_id, currency, rate_date, rate) VALUES (?,?,?,?) ON CONFLICT(client_id, currency, rate_date) DO UPDATE SET rate=excluded.rate", c.id, cur, d, r);
      await db.run("INSERT INTO currencies (client_id, code, rate) VALUES (?,?,?) ON CONFLICT(client_id, code) DO UPDATE SET rate=excluded.rate", c.id, cur, r);
      return { client: c.name, base_currency: c.currency, currency: cur, date: d, rate: r };
    },
    async get_fx_rate(clientRef, { currency, date } = {}) {
      const c = await clientRow(db, clientRef);
      const cur = String(currency || c.currency).trim().toUpperCase();
      const d = checkDate(date || today());
      if (cur === c.currency) return { currency: cur, date: d, rate: 1, source: "base" };
      const dated = await db.get("SELECT rate, rate_date FROM fx_rates WHERE client_id=? AND currency=? AND rate_date<=? ORDER BY rate_date DESC LIMIT 1", c.id, cur, d);
      if (dated) return { currency: cur, date: dated.rate_date, rate: Number(dated.rate), source: "fx_rates" };
      const fallback = await db.get("SELECT rate FROM currencies WHERE client_id=? AND code=?", c.id, cur);
      if (fallback) return { currency: cur, date: d, rate: Number(fallback.rate), source: "currencies" };
      fail(`No exchange rate found for ${cur} on or before ${d}`);
    },
    async revalue_foreign_currency(clientRef, { as_of, rates = {}, post = false, auto_reverse_date, memo } = {}) {
      const c = await clientRow(db, clientRef);
      const asOf = checkDate(as_of || today());
      if (post) await ledger.checkLockDate(c.id, asOf, { action: "post FX revaluation" });
      if (auto_reverse_date) checkDate(auto_reverse_date);
      const docs = await db.all(
        "SELECT d.*, ct.name AS contact_name, a.code AS control_code FROM documents d " +
        "JOIN contacts ct ON ct.id = d.contact_id JOIN accounts a ON a.id = d.control_account_id " +
        "WHERE d.client_id=? AND d.status='issued' AND d.currency IS NOT NULL AND d.currency!=? AND d.date<=? ORDER BY d.date, d.number",
        c.id, c.currency, asOf
      );
      const items = [];
      let totalUnrealizedCents = 0;
      const byControl = new Map();
      for (const d of docs) {
        const lineSum = (await db.get("SELECT COALESCE(SUM(amount + COALESCE(tax_amount,0)),0) AS t FROM document_lines WHERE document_id=?", d.id)).t;
        const paidBase = (await db.get(
          "SELECT COALESCE(SUM(p.amount - COALESCE(o.amount,0)),0) AS paid FROM document_payments p " +
          "LEFT JOIN payment_overpayments o ON o.payment_id=p.id " +
          "WHERE p.document_id=? AND p.date<=? AND NOT EXISTS (SELECT 1 FROM journal_entries rev WHERE rev.reverses_id=p.journal_entry_id AND rev.status='posted' AND rev.date<=?)",
          d.id, asOf, asOf
        )).paid;
        const credited = (await db.get(
          "SELECT (SELECT COALESCE(SUM(amount),0) FROM credit_allocations WHERE document_id=? AND allocation_date<=? AND (removal_date IS NULL OR removal_date>?)) + " +
          "(SELECT COALESCE(SUM(amount),0) FROM overpayment_allocations WHERE document_id=? AND allocation_date<=? AND (removal_date IS NULL OR removal_date>?)) + " +
          "(SELECT COALESCE(SUM(amount),0) FROM advance_allocations WHERE document_id=? AND allocation_date<=? AND (removal_date IS NULL OR removal_date>?)) AS c",
          d.id, asOf, asOf, d.id, asOf, asOf, d.id, asOf, asOf
        )).c;
        const carryingBaseCents = lineSum - paidBase - credited;
        if (carryingBaseCents <= 0) continue;
        const docRate = Number(d.fx_rate || 1);
        const foreignTotal = Number(d.foreign_total_cents || Math.round(lineSum / docRate));
        const openRatio = lineSum > 0 ? carryingBaseCents / lineSum : 0;
        const foreignOpenCents = Math.round(foreignTotal * openRatio);
        const cur = String(d.currency).toUpperCase();
        const closingRate = rates && rates[cur] != null ? Number(rates[cur]) : (await api.get_fx_rate(c.id, { currency: cur, date: asOf })).rate;
        if (!Number.isFinite(closingRate) || closingRate <= 0) fail(`Invalid closing rate for ${cur}`);
        const revaluedBaseCents = Math.round(foreignOpenCents * closingRate);
        const unrealizedCents = d.kind === "invoice" ? (revaluedBaseCents - carryingBaseCents) : (carryingBaseCents - revaluedBaseCents);
        items.push({
          kind: d.kind, number: d.number, contact: d.contact_name, currency: cur,
          original_rate: docRate, closing_rate: closingRate,
          foreign_open: fromCents(foreignOpenCents),
          carrying_base: fromCents(carryingBaseCents),
          revalued_base: fromCents(revaluedBaseCents),
          unrealized_gain_loss: fromCents(unrealizedCents),
        });
        if (unrealizedCents !== 0) {
          totalUnrealizedCents += unrealizedCents;
          const ctlDelta = d.kind === "invoice" ? unrealizedCents : -unrealizedCents;
          byControl.set(d.control_code, (byControl.get(d.control_code) || 0) + ctlDelta);
        }
      }
      let journal_entry = null;
      if (post && totalUnrealizedCents !== 0) {
        if (!(await db.get("SELECT id FROM accounts WHERE client_id=? AND code='4910'", c.id))) {
          await db.run("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)", c.id, "4910", "Foreign exchange gain", "income");
        }
        if (!(await db.get("SELECT id FROM accounts WHERE client_id=? AND code='5910'", c.id))) {
          await db.run("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)", c.id, "5910", "Foreign exchange loss", "expense");
        }
        const jlines = [];
        for (const [code, delta] of byControl.entries()) {
          if (delta > 0) jlines.push({ account: code, debit: fromCents(delta), description: `FX revaluation as of ${asOf}` });
          else if (delta < 0) jlines.push({ account: code, credit: fromCents(-delta), description: `FX revaluation as of ${asOf}` });
        }
        if (totalUnrealizedCents > 0) {
          jlines.push({ account: "4910", credit: fromCents(totalUnrealizedCents), description: `Unrealized FX gain as of ${asOf}` });
        } else {
          jlines.push({ account: "5910", debit: fromCents(-totalUnrealizedCents), description: `Unrealized FX loss as of ${asOf}` });
        }
        journal_entry = await ledger.transaction(async () => {
          const draft = await ledger.createDraft(c.id, {
            date: asOf,
            memo: memo || `Unrealized FX revaluation as of ${asOf}`,
            reference: `FX-${asOf}`,
            lines: jlines,
            auto_reverse_date: auto_reverse_date || undefined,
            source_type: "fx_revaluation",
          });
          return ledger.postEntry(c.id, draft.entry_no);
        });
      }
      return {
        client: c.name, base_currency: c.currency, as_of: asOf, posted: Boolean(journal_entry),
        items, total_unrealized_gain_loss: fromCents(totalUnrealizedCents),
        journal_entry: journal_entry || undefined,
      };
    },
  };
}
