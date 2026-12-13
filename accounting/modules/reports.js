// Business snapshot, cash summary, short-term cash flow, global search, money transfers, budgets, saved reports, journal report.
import { checkDate, fromCents, money, toCents, today, computeLineTax, fail, clientRow, nextPrefixed } from "./shared.js";

export function createReportsModule({ db, ledger, api }) {
  return {
    async business_snapshot(clientRef, { as_of, from } = {}) {
      const c = await clientRow(db, clientRef);
      as_of = as_of || today();
      from = from || (as_of.slice(0, 4) + "-01-01");
      const pl = await ledger.profitAndLoss(c.id, { from, to: as_of });
      const bs = await ledger.balanceSheet(c.id, { as_of });
      return { client: c.name, currency: c.currency, as_of, from, income: pl.total_income, expenses: pl.total_expenses, net_profit: pl.net_profit, total_assets: bs.total_assets, total_liabilities: bs.total_liabilities, equity: bs.total_equity };
    },
    async cash_summary(clientRef, { from, to } = {}) {
      const c = await clientRow(db, clientRef);
      to = to || today();
      from = from || to.slice(0, 8) + "01";
      const banks = await db.all("SELECT id, code, name FROM accounts WHERE client_id=? AND type='asset' AND (code LIKE '10%' OR lower(name) LIKE '%bank%' OR lower(name) LIKE '%cash%') AND active=1", c.id);
      const months = {};
      for (const b of banks) {
        const jlines = await db.all("SELECT je.date, jl.debit, jl.credit FROM journal_lines jl JOIN journal_entries je ON je.id = jl.entry_id WHERE je.client_id=? AND je.status='posted' AND jl.account_id=? AND je.date>=? AND je.date<=?", c.id, b.id, from, to);
        for (const l of jlines) {
          const m = l.date.slice(0, 7);
          if (!months[m]) months[m] = { month: m, cash_in: 0, cash_out: 0 };
          months[m].cash_in += fromCents(l.debit || 0);
          months[m].cash_out += fromCents(l.credit || 0);
        }
      }
      const series = Object.values(months).sort((a, b) => a.month.localeCompare(b.month)).map((m) => ({ ...m, difference: m.cash_in - m.cash_out }));
      const totals = series.reduce((s, m) => ({ cash_in: s.cash_in + m.cash_in, cash_out: s.cash_out + m.cash_out }), { cash_in: 0, cash_out: 0 });
      return { client: c.name, currency: c.currency, from, to, series, totals: { ...totals, difference: totals.cash_in - totals.cash_out } };
    },
    async short_term_cash_flow(clientRef, { as_of } = {}) {
      const c = await clientRow(db, clientRef);
      as_of = as_of || today();
      const owing = (await db.all("SELECT d.number, d.date, d.due_date, ct.name AS contact, (SELECT COALESCE(SUM(amount),0) FROM document_lines WHERE document_id=d.id) - (SELECT COALESCE(SUM(amount),0) FROM document_payments WHERE document_id=d.id) AS outstanding FROM documents d JOIN contacts ct ON ct.id = d.contact_id WHERE d.client_id=? AND d.kind='invoice' AND d.status='issued'", c.id)).filter((r) => r.outstanding > 0);
      const bills = (await db.all("SELECT d.number, d.date, d.due_date, ct.name AS contact, (SELECT COALESCE(SUM(amount),0) FROM document_lines WHERE document_id=d.id) - (SELECT COALESCE(SUM(amount),0) FROM document_payments WHERE document_id=d.id) AS outstanding FROM documents d JOIN contacts ct ON ct.id = d.contact_id WHERE d.client_id=? AND d.kind='bill' AND d.status='issued'", c.id)).filter((r) => r.outstanding > 0);
      const bucket = (due) => {
        if (!due) return "later";
        if (due < as_of) return "overdue";
        const days = Math.round((Date.parse(due + "T00:00:00Z") - Date.parse(as_of + "T00:00:00Z")) / 86400000);
        if (days <= 7) return "this_week";
        if (days <= 14) return "next_week";
        if (days <= 28) return "in_2_weeks";
        return "later";
      };
      const group = (rows) => {
        const out = { overdue: 0, this_week: 0, next_week: 0, in_2_weeks: 0, later: 0 };
        for (const r of rows) out[bucket(r.due_date || r.date)] += fromCents(r.outstanding);
        return out;
      };
      return { client: c.name, currency: c.currency, as_of, money_in: group(owing), money_out: group(bills), invoices: owing.map((r) => ({ ...r, outstanding: fromCents(r.outstanding), bucket: bucket(r.due_date || r.date) })), bills: bills.map((r) => ({ ...r, outstanding: fromCents(r.outstanding), bucket: bucket(r.due_date || r.date) })) };
    },
    async global_search(clientRef, { q } = {}) {
      const c = await clientRow(db, clientRef);
      q = String(q || "").trim().toLowerCase();
      if (!q) return { contacts: [], invoices: [], bills: [], journals: [], quotes: [], purchase_orders: [] };
      const like = "%" + q + "%";
      return {
        contacts: await db.all("SELECT id, name, type FROM contacts WHERE client_id=? AND lower(name) LIKE ? ORDER BY name LIMIT 20", c.id, like),
        invoices: await db.all("SELECT d.number, d.date, d.status, ct.name AS contact FROM documents d JOIN contacts ct ON ct.id=d.contact_id WHERE d.client_id=? AND d.kind='invoice' AND (lower(d.number) LIKE ? OR lower(ct.name) LIKE ? OR lower(d.memo) LIKE ?) ORDER BY d.date DESC LIMIT 20", c.id, like, like, like),
        bills: await db.all("SELECT d.number, d.date, d.status, ct.name AS contact FROM documents d JOIN contacts ct ON ct.id=d.contact_id WHERE d.client_id=? AND d.kind='bill' AND (lower(d.number) LIKE ? OR lower(ct.name) LIKE ? OR lower(d.memo) LIKE ?) ORDER BY d.date DESC LIMIT 20", c.id, like, like, like),
        journals: await db.all("SELECT entry_no, date, memo, status FROM journal_entries WHERE client_id=? AND (lower(memo) LIKE ? OR lower(reference) LIKE ? OR cast(entry_no as text) LIKE ?) ORDER BY date DESC LIMIT 20", c.id, like, like, like),
        quotes: await db.all("SELECT q.number, q.date, q.status, ct.name AS contact FROM quotes q JOIN contacts ct ON ct.id=q.contact_id WHERE q.client_id=? AND (lower(q.number) LIKE ? OR lower(ct.name) LIKE ?) ORDER BY q.date DESC LIMIT 20", c.id, like, like),
        purchase_orders: await db.all("SELECT p.number, p.date, p.status, ct.name AS contact FROM purchase_orders p JOIN contacts ct ON ct.id=p.contact_id WHERE p.client_id=? AND (lower(p.number) LIKE ? OR lower(ct.name) LIKE ?) ORDER BY p.date DESC LIMIT 20", c.id, like, like),
      };
    },
    async money_transfer(clientRef, { date, amount, from_account, to_account, memo = "" }) {
      const c = await clientRow(db, clientRef);
      checkDate(date || today()); date = date || today();
      const amt = Number(amount); if (!(amt > 0)) fail("Amount must be greater than zero");
      const draft = await ledger.createDraft(c.id, { date, memo: memo || ("Transfer " + from_account + " → " + to_account), reference: "TRANSFER", lines: [{ account: to_account, description: memo || "Transfer in", debit: amt }, { account: from_account, description: memo || "Transfer out", credit: amt }] });
      return ledger.postEntry(c.id, draft.entry_no);
    },
    async spend_money(clientRef, { date, amount, bank_account, expense_account, contact, memo = "" }) {
      const c = await clientRow(db, clientRef);
      checkDate(date || today()); date = date || today();
      const amt = Number(amount); if (!(amt > 0)) fail("Amount must be greater than zero");
      const draft = await ledger.createDraft(c.id, { date, memo: memo || (contact ? ("Payment · " + contact) : "Spend money"), reference: contact || "", lines: [{ account: expense_account, description: memo || "Spend money", debit: amt }, { account: bank_account, description: memo || "Spend money", credit: amt }] });
      return ledger.postEntry(c.id, draft.entry_no);
    },
    async receive_money(clientRef, { date, amount, bank_account, income_account, contact, memo = "" }) {
      const c = await clientRow(db, clientRef);
      checkDate(date || today()); date = date || today();
      const amt = Number(amount); if (!(amt > 0)) fail("Amount must be greater than zero");
      const draft = await ledger.createDraft(c.id, { date, memo: memo || (contact ? ("Receipt · " + contact) : "Receive money"), reference: contact || "", lines: [{ account: bank_account, description: memo || "Receive money", debit: amt }, { account: income_account, description: memo || "Receive money", credit: amt }] });
      return ledger.postEntry(c.id, draft.entry_no);
    },
    /** Classify expense account as cost of sales by name (chart has no dedicated COS type). */
    _isCostOfSales(name, code) {
      const n = String(name || "").toLowerCase();
      return /cost of (sales|goods)|cogs|cost of goods sold/.test(n);
    },
    /** Cash-basis P&L from invoice/bill payments in the period, allocated to document line accounts. */
    async profit_and_loss_cash(clientRef, { from, to } = {}) {
      const c = await clientRow(db, clientRef);
      to = to || today();
      from = from || (to.slice(0, 4) + "-01-01");
      checkDate(from); checkDate(to);
      const incomeMap = new Map(), expenseMap = new Map();
      const bump = (map, code, name, amount) => {
        if (!amount) return;
        const key = String(code);
        const cur = map.get(key) || { code, account: name, amount: 0 };
        cur.amount = Math.round((cur.amount + amount) * 100) / 100;
        map.set(key, cur);
      };
      const docs = await db.all("SELECT d.id, d.kind, d.number, (SELECT COALESCE(SUM(amount),0) FROM document_lines WHERE document_id=d.id) AS total_cents FROM documents d WHERE d.client_id=? AND d.status IN ('issued','void')", c.id);
      for (const doc of docs) {
        const pays = await db.all("SELECT p.date, p.amount FROM document_payments p JOIN journal_entries e ON e.id = p.journal_entry_id WHERE p.document_id=? AND e.status='posted' AND NOT EXISTS (SELECT 1 FROM journal_entries r WHERE r.reverses_id=e.id AND r.status='posted') AND p.date>=? AND p.date<=?", doc.id, from, to);
        if (!pays.length || !doc.total_cents) continue;
        const lines = await db.all("SELECT a.code, a.name, a.type, dl.amount FROM document_lines dl JOIN accounts a ON a.id=dl.account_id WHERE dl.document_id=?", doc.id);
        const total = doc.total_cents;
        for (const p of pays) {
          const pay = fromCents(p.amount);
          for (const l of lines) {
            const share = total ? (pay * (l.amount / total)) : 0;
            if (doc.kind === "invoice" && l.type === "income") bump(incomeMap, l.code, l.name, share);
            if (doc.kind === "bill" && l.type === "expense") bump(expenseMap, l.code, l.name, share);
          }
        }
      }
      const banks = (await db.all("SELECT id FROM accounts WHERE client_id=? AND type='asset' AND (code LIKE '10%' OR lower(name) LIKE '%bank%' OR lower(name) LIKE '%cash%') AND active=1", c.id)).map((b) => b.id);
      if (banks.length) {
        const placeholders = banks.map(() => "?").join(",");
        const rows = await db.all("SELECT je.id AS entry_id, je.date, jl.account_id, jl.debit, jl.credit, a.code, a.name, a.type FROM journal_lines jl JOIN journal_entries je ON je.id=jl.entry_id JOIN accounts a ON a.id=jl.account_id WHERE je.client_id=? AND je.status='posted' AND je.date>=? AND je.date<=? AND je.id IN (SELECT jl2.entry_id FROM journal_lines jl2 WHERE jl2.account_id IN (" + placeholders + "))", c.id, from, to, ...banks);
        const byEntry = new Map();
        for (const r of rows) {
          if (!byEntry.has(r.entry_id)) byEntry.set(r.entry_id, []);
          byEntry.get(r.entry_id).push(r);
        }
        for (const lines of byEntry.values()) {
          const bankLine = lines.some((l) => banks.includes(l.account_id));
          if (!bankLine) continue;
          const hasControl = lines.some((l) => /accounts receivable|accounts payable/i.test(l.name) || l.code === "1100" || l.code === "2000");
          if (hasControl) continue;
          for (const l of lines) {
            if (banks.includes(l.account_id)) continue;
            if (l.type === "income") bump(incomeMap, l.code, l.name, fromCents(l.credit || 0) - fromCents(l.debit || 0));
            if (l.type === "expense") bump(expenseMap, l.code, l.name, fromCents(l.debit || 0) - fromCents(l.credit || 0));
          }
        }
      }
      const income = [...incomeMap.values()].filter((r) => Math.abs(r.amount) >= 0.005).sort((a, b) => String(a.code).localeCompare(String(b.code)));
      const expensesAll = [...expenseMap.values()].filter((r) => Math.abs(r.amount) >= 0.005).sort((a, b) => String(a.code).localeCompare(String(b.code)));
      const cost_of_sales = expensesAll.filter((r) => api._isCostOfSales(r.account, r.code));
      const expenses = expensesAll.filter((r) => !api._isCostOfSales(r.account, r.code));
      const round2 = (n) => Math.round(n * 100) / 100;
      const total_income = round2(income.reduce((s, r) => s + r.amount, 0));
      const total_cost_of_sales = round2(cost_of_sales.reduce((s, r) => s + r.amount, 0));
      const total_expenses = round2(expenses.reduce((s, r) => s + r.amount, 0));
      const gross_profit = round2(total_income - total_cost_of_sales);
      const net_profit = round2(gross_profit - total_expenses);
      return {
        client: c.name, currency: c.currency, basis: "cash",
        period: { from, to },
        income, total_income,
        cost_of_sales, total_cost_of_sales, gross_profit,
        expenses, total_expenses, total_operating_expenses: total_expenses,
        net_profit,
        note: "Cash basis: income and expenses are taken from invoice and bill payments dated in the period (allocated across each document's lines), plus direct bank receipts and payments to income or expense accounts. Accrued invoices and bills that are not yet paid are excluded.",
      };
    },
    /** Direct-method cash flow with Operating / Investing / Financing sections. */
    async cash_flow_statement(clientRef, { from, to } = {}) {
      const c = await clientRow(db, clientRef);
      to = to || today();
      from = from || (to.slice(0, 4) + "-01-01");
      checkDate(from); checkDate(to);
      const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
      const banks = await db.all("SELECT id, code, name FROM accounts WHERE client_id=? AND type='asset' AND (code LIKE '10%' OR lower(name) LIKE '%bank%' OR lower(name) LIKE '%cash%') AND active=1", c.id);
      const bankIds = new Set(banks.map((b) => b.id));
      const isBankAcct = (code, name, type, id) => bankIds.has(id) || (type === "asset" && (String(code).startsWith("10") || /bank|cash/i.test(name)));
      const classify = (code, name, type) => {
        const n = String(name || "").toLowerCase();
        const cde = String(code || "");
        if (type === "equity" || /^3/.test(cde) || /loan|borrow|mortgage|drawings|dividend|share capital|retained/.test(n)) return "financing";
        if (/^15/.test(cde) || /equipment|vehicle|furniture|fixed asset|investment|accumulat/.test(n)) return "investing";
        return "operating";
      };
      const buckets = {
        operating: { receipts: 0, payments: 0, detail: [] },
        investing: { receipts: 0, payments: 0, detail: [] },
        financing: { receipts: 0, payments: 0, detail: [] },
        transfers: 0,
      };
      if (banks.length) {
        const ids = [...bankIds];
        const ph = ids.map(() => "?").join(",");
        const lines = await db.all("SELECT je.id AS entry_id, je.date, je.memo, jl.account_id, jl.debit, jl.credit, a.code, a.name, a.type FROM journal_lines jl JOIN journal_entries je ON je.id = jl.entry_id JOIN accounts a ON a.id = jl.account_id WHERE je.client_id=? AND je.status='posted' AND je.date>=? AND je.date<=? AND je.id IN (SELECT entry_id FROM journal_lines WHERE account_id IN (" + ph + ")) ORDER BY je.date, je.id, jl.line_no", c.id, from, to, ...ids);
        const byEntry = new Map();
        for (const r of lines) {
          if (!byEntry.has(r.entry_id)) byEntry.set(r.entry_id, []);
          byEntry.get(r.entry_id).push(r);
        }
        for (const entryLines of byEntry.values()) {
          const bankLines = entryLines.filter((l) => bankIds.has(l.account_id));
          const other = entryLines.filter((l) => !bankIds.has(l.account_id));
          const bankIn = bankLines.reduce((s, l) => s + fromCents(l.debit || 0), 0);
          const bankOut = bankLines.reduce((s, l) => s + fromCents(l.credit || 0), 0);
          const netBank = round2(bankIn - bankOut);
          if (!other.length) continue;
          if (other.every((l) => isBankAcct(l.code, l.name, l.type, l.account_id))) {
            buckets.transfers = round2(buckets.transfers + netBank);
            continue;
          }
          const otherWeight = other.reduce((s, l) => s + fromCents(l.debit || 0) + fromCents(l.credit || 0), 0) || 1;
          for (const l of other) {
            if (isBankAcct(l.code, l.name, l.type, l.account_id)) continue;
            const w = (fromCents(l.debit || 0) + fromCents(l.credit || 0)) / otherWeight;
            const share = round2(netBank * w);
            if (Math.abs(share) < 0.005) continue;
            const sec = classify(l.code, l.name, l.type);
            const b = buckets[sec];
            if (share > 0) {
              b.receipts = round2(b.receipts + share);
              b.detail.push({ account: l.code + " " + l.name, amount: share, side: "receipt" });
            } else {
              b.payments = round2(b.payments + Math.abs(share));
              b.detail.push({ account: l.code + " " + l.name, amount: -Math.abs(share), side: "payment" });
            }
          }
        }
      }
      const openDate = (() => {
        const d = new Date(from + "T00:00:00Z");
        d.setUTCDate(d.getUTCDate() - 1);
        return d.toISOString().slice(0, 10);
      })();
      const cashAt = async (asOf) => {
        let total = 0;
        for (const b of banks) {
          const row = await db.get("SELECT COALESCE(SUM(jl.debit - jl.credit),0) AS bal FROM journal_lines jl JOIN journal_entries je ON je.id=jl.entry_id WHERE je.client_id=? AND je.status='posted' AND jl.account_id=? AND je.date<=?", c.id, b.id, asOf);
          total += fromCents(row.bal);
        }
        return round2(total);
      };
      const opening = await cashAt(openDate);
      const closing = await cashAt(to);
      const net_operating = round2(buckets.operating.receipts - buckets.operating.payments);
      const net_investing = round2(buckets.investing.receipts - buckets.investing.payments);
      const net_financing = round2(buckets.financing.receipts - buckets.financing.payments);
      const net_increase = round2(net_operating + net_investing + net_financing);
      const difference = round2(closing - (opening + net_increase));
      return {
        client: c.name, currency: c.currency, from, to, open_date: openDate,
        operating: { receipts: buckets.operating.receipts, payments: buckets.operating.payments, net: net_operating, detail: buckets.operating.detail },
        investing: { receipts: buckets.investing.receipts, payments: buckets.investing.payments, net: net_investing, detail: buckets.investing.detail },
        financing: { receipts: buckets.financing.receipts, payments: buckets.financing.payments, net: net_financing, detail: buckets.financing.detail },
        transfers_net: buckets.transfers,
        opening_cash: opening,
        net_increase,
        closing_cash: closing,
        difference,
        reconciled: Math.abs(difference) < 0.005,
      };
    },
    async list_budgets(clientRef, { period } = {}) {
      const c = await clientRow(db, clientRef);
      let rows = await db.all("SELECT * FROM budgets WHERE client_id=? ORDER BY period, account_code", c.id);
      if (period) rows = rows.filter((r) => r.period === period || String(r.period).startsWith(String(period)));
      return { client: c.name, currency: c.currency, budgets: rows };
    },
    async upsert_budget(clientRef, { account_code, period, amount } = {}) {
      const c = await clientRow(db, clientRef);
      account_code = String(account_code || "").trim();
      period = String(period || "").trim();
      if (!account_code || !period) fail("account_code and period are required");
      if (!/^\d{4}(-\d{2})?$/.test(period)) fail("period must be YYYY or YYYY-MM");
      amount = Number(amount);
      if (!Number.isFinite(amount)) fail("amount must be a number");
      await db.run("INSERT INTO budgets (client_id, account_code, period, amount) VALUES (?,?,?,?) ON CONFLICT(client_id, account_code, period) DO UPDATE SET amount=excluded.amount", c.id, account_code, period, amount);
      return api.list_budgets(c.id, { period });
    },
    async delete_budget(clientRef, { account_code, period } = {}) {
      const c = await clientRow(db, clientRef);
      await db.run("DELETE FROM budgets WHERE client_id=? AND account_code=? AND period=?", c.id, String(account_code || ""), String(period || ""));
      return { deleted: true };
    },
    async list_saved_reports(clientRef, { status } = {}) {
      const c = await clientRow(db, clientRef);
      let rows = await db.all("SELECT * FROM saved_reports WHERE client_id=? ORDER BY id DESC", c.id);
      if (status) rows = rows.filter((r) => r.status === status);
      return rows.map((r) => {
        let payload = {};
        try { payload = JSON.parse(r.payload || "{}"); } catch {}
        return { id: r.id, name: r.name, tab: r.tab, status: r.status, saved_at: r.saved_at, ...payload };
      });
    },
    async save_saved_report(clientRef, entry = {}) {
      const c = await clientRow(db, clientRef);
      const name = String(entry.name || "").trim();
      const tab = String(entry.tab || "").trim();
      if (!name || !tab) fail("name and tab are required");
      let status = String(entry.status || "custom").toLowerCase();
      if (status === "draft") status = "drafts";
      if (!["custom", "drafts", "published", "archived"].includes(status)) status = "custom";
      const payload = JSON.stringify({ from: entry.from || null, to: entry.to || null, compare: entry.compare || "none", mode: entry.mode || "accrual", filter: entry.filter || "", account: entry.account || "" });
      const { lastInsertRowid } = await db.insert("INSERT INTO saved_reports (client_id, name, tab, status, payload, saved_at) VALUES (?,?,?,?,?,NOW())", c.id, name, tab, status, payload);
      return (await api.list_saved_reports(c.id)).find((r) => r.id === Number(lastInsertRowid));
    },
    async delete_saved_report(clientRef, id) {
      const c = await clientRow(db, clientRef);
      await db.run("DELETE FROM saved_reports WHERE client_id=? AND id=?", c.id, Number(id));
      return { deleted: true };
    },

    async journal_report(clientRef, { from, to } = {}) {
      const c = await clientRow(db, clientRef);
      const entries = await ledger.listEntries(c.id, { from, to, status: "posted", limit: 2000 });
      return { client: c.name, currency: c.currency, from: from || null, to: to || null, entries };
    },
    async setup_guide_status(clientRef) {
      const c = await clientRow(db, clientRef);
      const hasBankLines = !!(await db.get("SELECT 1 FROM bank_statement_lines WHERE client_id=? LIMIT 1", c.id));
      const hasInvoice = !!(await db.get("SELECT 1 FROM documents WHERE client_id=? AND kind='invoice' LIMIT 1", c.id));
      const hasIssuedInvoice = !!(await db.get("SELECT 1 FROM documents WHERE client_id=? AND kind='invoice' AND status='issued' LIMIT 1", c.id));
      const hasBill = !!(await db.get("SELECT 1 FROM documents WHERE client_id=? AND kind='bill' LIMIT 1", c.id));
      const hasContact = !!(await db.get("SELECT 1 FROM contacts WHERE client_id=? LIMIT 1", c.id));
      const hasJournal = !!(await db.get("SELECT 1 FROM journal_entries WHERE client_id=? AND status='posted' LIMIT 1", c.id));
      const steps = [
        { id: "welcome", title: "Welcome to JournalBot", done: true, detail: "Your books are ready for this client.", jump: "dashboard" },
        { id: "bank", title: "Connect your bank", done: hasBankLines, detail: "Paste statement lines to start reconciling.", jump: "bank" },
        { id: "invoice", title: "Send invoices", done: hasIssuedInvoice, detail: hasInvoice ? "Issue a draft invoice to post it to the books." : "Create your first sales invoice.", jump: "invoices" },
        { id: "bills", title: "Upload bills", done: hasBill, detail: "Add supplier bills to track payables.", jump: "bills" },
        { id: "contacts", title: "Add contacts", done: hasContact, detail: "Customers and suppliers for invoices and bills.", jump: "contacts_all" },
        { id: "journal", title: "Post a journal", done: hasJournal, detail: "Manual journals stay draft until you post them.", jump: "journal" },
        { id: "coa", title: "Review chart of accounts", done: true, detail: "A Hong Kong starter chart is already in place.", jump: "coa" },
        { id: "reports", title: "Run a report", done: hasJournal, detail: "Profit and loss and balance sheet use posted entries.", jump: "reports_home" },
      ];
      return { client: c.name, completed: steps.filter((s) => s.done).length, total: steps.length, steps };
    },
  };
}
