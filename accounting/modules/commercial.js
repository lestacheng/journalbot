// Org settings, tax rates, tracking, products, contacts, quotes, POs, credit notes, bank rules, fixed assets.
import { checkDate, fromCents, money, toCents, today, computeLineTax, fail, clientRow, nextPrefixed } from "./shared.js";

export function createCommercialModule({ db, ledger, api }) {
  return {
    async get_org_settings(clientRef) {
      const c = await clientRow(db, clientRef);
      let row = await db.get("SELECT * FROM org_settings WHERE client_id=?", c.id);
      if (!row) {
        await db.run("INSERT INTO org_settings (client_id, legal_name, base_currency) VALUES (?,?,?)", c.id, c.name, c.currency);
        row = await db.get("SELECT * FROM org_settings WHERE client_id=?", c.id);
      }
      return { client: c.name, ...row };
    },
    async update_org_settings(clientRef, fields = {}) {
      const c = await clientRow(db, clientRef);
      await api.get_org_settings(c.id);
      const allowed = ["legal_name","trading_name","address","phone","email","financial_year_end","lock_date","base_currency","invoice_prefix","bill_prefix","quote_prefix","po_prefix","tax_basis","tax_id_number","tax_id_display_name","tax_period","sales_amounts_are","purchase_amounts_are","sales_tax_account","invoice_templates"];
      for (const key of allowed) {
        if (fields[key] === undefined) continue;
        let val = fields[key];
        if (key === 'invoice_templates') { if (typeof val !== 'string' || val.length > 100000) throw new Error('Invalid invoice templates'); try { JSON.parse(val); } catch { throw new Error('Invalid invoice templates'); } }
        if (key === "lock_date" && (val === "" || val === null)) val = null;
        if (key === "lock_date" && val) checkDate(val);
        await db.run("UPDATE org_settings SET " + key + "=? WHERE client_id=?", val, c.id);
      }
      return api.get_org_settings(c.id);
    },
    async list_tax_rates(clientRef) {
      await api._ensureTaxTables();
      const c = await clientRow(db, clientRef);
      const rows = await db.all("SELECT * FROM tax_rates WHERE client_id=? ORDER BY name", c.id);
      const out = [];
      for (const r of rows) out.push(await api._formatTaxRate(r, c.id));
      return out;
    },
    async get_tax_rate(clientRef, id) {
      await api._ensureTaxTables();
      const c = await clientRow(db, clientRef);
      const row = await db.get("SELECT * FROM tax_rates WHERE id=? AND client_id=?", Number(id), c.id);
      if (!row) fail("Tax rate not found");
      return api._formatTaxRate(row, c.id);
    },
    async add_tax_rate(clientRef, { name, rate = 0, kind = "both", components = [], active = true } = {}) {
      await api._ensureTaxTables();
      const c = await clientRow(db, clientRef);
      name = String(name || "").trim();
      if (!name) fail("Tax rate name is required");
      kind = String(kind || "both");
      if (!["sales","purchases","none","both"].includes(kind)) kind = "both";
      let comps = Array.isArray(components) ? components.filter((x) => x && String(x.name || "").trim()) : [];
      if (!comps.length) comps = [{ name: name, rate: Number(rate) || 0, is_compound: false, non_recoverable: false }];
      const eff = api._effectiveRate(comps.map((x, i) => ({ name: x.name, rate: Number(x.rate) || 0, is_compound: !!x.is_compound, sort_order: i })));
      const { lastInsertRowid } = await db.insert("INSERT INTO tax_rates (client_id, name, rate, kind, active) VALUES (?,?,?,?,?)", c.id, name, eff, kind, active === false ? 0 : 1);
      const id = Number(lastInsertRowid);
      for (let i = 0; i < comps.length; i++) {
        const x = comps[i];
        await db.run("INSERT INTO tax_components (tax_rate_id, name, rate, is_compound, non_recoverable, sort_order) VALUES (?,?,?,?,?,?)", id, String(x.name).trim(), Number(x.rate) || 0, x.is_compound ? 1 : 0, x.non_recoverable ? 1 : 0, i);
      }
      return api.get_tax_rate(c.id, id);
    },
    async update_tax_rate(clientRef, id, fields = {}) {
      await api._ensureTaxTables();
      const c = await clientRow(db, clientRef);
      const row = await db.get("SELECT * FROM tax_rates WHERE id=? AND client_id=?", Number(id), c.id);
      if (!row) fail("Tax rate not found");
      if (fields.name !== undefined) {
        const n = String(fields.name).trim();
        if (!n) fail("Tax rate name is required");
        await db.run("UPDATE tax_rates SET name=? WHERE id=?", n, row.id);
      }
      if (fields.kind !== undefined) {
        let kind = String(fields.kind || "both");
        if (!["sales","purchases","none","both"].includes(kind)) kind = "both";
        await db.run("UPDATE tax_rates SET kind=? WHERE id=?", kind, row.id);
      }
      if (fields.active !== undefined) await db.run("UPDATE tax_rates SET active=? WHERE id=?", fields.active ? 1 : 0, row.id);
      if (fields.components !== undefined) {
        const comps = Array.isArray(fields.components) ? fields.components.filter((x) => x && String(x.name || "").trim()) : [];
        if (!comps.length) fail("At least one tax component is required");
        await db.run("DELETE FROM tax_components WHERE tax_rate_id=?", row.id);
        for (let i = 0; i < comps.length; i++) {
          const x = comps[i];
          await db.run("INSERT INTO tax_components (tax_rate_id, name, rate, is_compound, non_recoverable, sort_order) VALUES (?,?,?,?,?,?)", row.id, String(x.name).trim(), Number(x.rate) || 0, x.is_compound ? 1 : 0, x.non_recoverable ? 1 : 0, i);
        }
        const eff = api._effectiveRate(comps.map((x, i) => ({ name: x.name, rate: Number(x.rate) || 0, is_compound: !!x.is_compound, sort_order: i })));
        await db.run("UPDATE tax_rates SET rate=? WHERE id=?", eff, row.id);
      } else if (fields.rate !== undefined) {
        const r = Number(fields.rate) || 0;
        await db.run("UPDATE tax_rates SET rate=? WHERE id=?", r, row.id);
        const comps = await db.all("SELECT id FROM tax_components WHERE tax_rate_id=?", row.id);
        if (comps.length === 1) await db.run("UPDATE tax_components SET rate=? WHERE id=?", r, comps[0].id);
        else if (!comps.length) await db.run("INSERT INTO tax_components (tax_rate_id, name, rate, is_compound, non_recoverable, sort_order) VALUES (?,?,?,?,?,?)", row.id, row.name, r, 0, 0, 0);
      }
      return api.get_tax_rate(c.id, row.id);
    },
    async delete_tax_rate(clientRef, id) {
      await api._ensureTaxTables();
      const c = await clientRow(db, clientRef);
      const row = await db.get("SELECT * FROM tax_rates WHERE id=? AND client_id=?", Number(id), c.id);
      if (!row) fail("Tax rate not found");
      const usage = await api._rateUsage(c.id, row.id);
      if (usage.total > 0) fail("This tax rate is used on " + usage.total + " account(s), product(s) or document line(s). Remove those uses before deleting, or archive the rate instead.");
      await db.run("DELETE FROM tax_components WHERE tax_rate_id=?", row.id);
      await db.run("DELETE FROM tax_rates WHERE id=?", row.id);
      return { deleted: true };
    },
    async list_tracking_categories(clientRef) {
      const c = await clientRow(db, clientRef);
      const cats = await db.all("SELECT * FROM tracking_categories WHERE client_id=? ORDER BY name", c.id);
      const out = [];
      for (const cat of cats) {
        const options = await db.all("SELECT * FROM tracking_options WHERE category_id=? ORDER BY name", cat.id);
        out.push({ ...cat, options });
      }
      return out;
    },
    async add_tracking_category(clientRef, { name, options = [] }) {
      const c = await clientRow(db, clientRef);
      name = String(name || "").trim();
      if (!name) fail("Category name is required");
      const { lastInsertRowid } = await db.insert("INSERT INTO tracking_categories (client_id, name) VALUES (?,?)", c.id, name);
      const id = Number(lastInsertRowid);
      for (const opt of options) { const n = String(opt || "").trim(); if (n) await db.run("INSERT INTO tracking_options (category_id, name) VALUES (?,?)", id, n); }
      return (await api.list_tracking_categories(c.id)).find((x) => x.id === id);
    },
    async list_products(clientRef) { const c = await clientRow(db, clientRef); return db.all("SELECT * FROM products WHERE client_id=? ORDER BY name", c.id); },
    async add_product(clientRef, p = {}) {
      const c = await clientRow(db, clientRef);
      const name = String(p.name || "").trim();
      if (!name) fail("Product name is required");
      const { lastInsertRowid } = await db.insert("INSERT INTO products (client_id, code, name, description, kind, sales_price, purchase_price, sales_account, purchase_account, tax_rate_id) VALUES (?,?,?,?,?,?,?,?,?,?)", c.id, String(p.code || ""), name, String(p.description || ""), p.kind === "product" ? "product" : "service", Number(p.sales_price) || 0, Number(p.purchase_price) || 0, p.sales_account || null, p.purchase_account || null, p.tax_rate_id || null);
      return db.get("SELECT * FROM products WHERE id=?", Number(lastInsertRowid));
    },
    async update_product(clientRef, id, fields = {}) {
      const c = await clientRow(db, clientRef);
      const row = await db.get("SELECT * FROM products WHERE id=? AND client_id=?", Number(id), c.id);
      if (!row) fail("Product not found");
      for (const key of ["code","name","description","kind","sales_price","purchase_price","sales_account","purchase_account","tax_rate_id","active"]) {
        if (fields[key] === undefined) continue;
        await db.run("UPDATE products SET " + key + "=? WHERE id=?", fields[key], row.id);
      }
      return db.get("SELECT * FROM products WHERE id=?", row.id);
    },
    async list_contact_groups(clientRef) {
      const c = await clientRow(db, clientRef);
      const groups = await db.all("SELECT * FROM contact_groups WHERE client_id=? ORDER BY name", c.id);
      const out = [];
      for (const g of groups) {
        const members = await db.all("SELECT ct.id, ct.name, ct.type FROM contact_group_members m JOIN contacts ct ON ct.id = m.contact_id WHERE m.group_id=? ORDER BY ct.name", g.id);
        out.push({ ...g, members });
      }
      return out;
    },
    async add_contact_group(clientRef, { name, contact_ids = [] }) {
      const c = await clientRow(db, clientRef);
      name = String(name || "").trim();
      if (!name) fail("Group name is required");
      const { lastInsertRowid } = await db.insert("INSERT INTO contact_groups (client_id, name) VALUES (?,?)", c.id, name);
      const id = Number(lastInsertRowid);
      for (const cid of contact_ids) await db.run("INSERT INTO contact_group_members (group_id, contact_id) VALUES (?,?) ON CONFLICT DO NOTHING", id, Number(cid));
      return (await api.list_contact_groups(c.id)).find((g) => g.id === id);
    },
    async add_contacts_to_group(clientRef, groupId, contactIds = []) {
      const c = await clientRow(db, clientRef);
      const g = await db.get("SELECT * FROM contact_groups WHERE client_id=? AND id=?", c.id, Number(groupId));
      if (!g) fail("Contact group not found");
      for (const cid of contactIds || []) {
        const ct = await db.get("SELECT id FROM contacts WHERE client_id=? AND id=?", c.id, Number(cid));
        if (ct) await db.run("INSERT INTO contact_group_members (group_id, contact_id) VALUES (?,?) ON CONFLICT DO NOTHING", g.id, ct.id);
      }
      return (await api.list_contact_groups(c.id)).find((x) => x.id === g.id);
    },

    async archive_contact(clientRef, contactId, archived = true) {
      const c = await clientRow(db, clientRef);
      const contact = await db.get("SELECT * FROM contacts WHERE id=? AND client_id=?", Number(contactId), c.id);
      if (!contact) fail("Contact not found");
      if (archived) await db.run("INSERT INTO contact_archive (contact_id) VALUES (?) ON CONFLICT DO NOTHING", contact.id);
      else await db.run("DELETE FROM contact_archive WHERE contact_id=?", contact.id);
      return { id: contact.id, name: contact.name, archived: !!archived };
    },
    async list_archived_contacts(clientRef) {
      const c = await clientRow(db, clientRef);
      return db.all("SELECT ct.id, ct.name, ct.type, a.archived_at FROM contact_archive a JOIN contacts ct ON ct.id = a.contact_id WHERE ct.client_id=? ORDER BY ct.name", c.id);
    },
    async list_quotes(clientRef, { status } = {}) {
      const c = await clientRow(db, clientRef);
      let rows = await db.all("SELECT q.*, ct.name AS contact FROM quotes q JOIN contacts ct ON ct.id = q.contact_id WHERE q.client_id=? ORDER BY q.date DESC, q.id DESC", c.id);
      if (status) rows = rows.filter((r) => r.status === status);
      const out = [];
      for (const q of rows) {
        const qlines = await db.all("SELECT * FROM quote_lines WHERE quote_id=? ORDER BY line_no", q.id);
        const subtotal = qlines.reduce((s, l) => s + l.amount, 0), tax = qlines.reduce((s,l) => s + l.tax_amount, 0);
        out.push({ ...q, currency: c.currency, subtotal:fromCents(subtotal), tax_total:fromCents(tax), total:fromCents(subtotal + tax), lines: qlines.map((l) => ({ ...l, amount: fromCents(l.amount), tax_amount:fromCents(l.tax_amount) })) });
      }
      return out;
    },
    async draft_quote(clientRef, { contact, number, date, expiry_date, memo = "", lines, tax_mode = 'none', edit_number }) {
      const c = await clientRow(db, clientRef);
      checkDate(date || today()); date = date || today();
      if (expiry_date) checkDate(expiry_date);
      const ct = await db.get("SELECT * FROM contacts WHERE client_id=? AND (id=? OR lower(name)=lower(?))", c.id, Number(contact) || -1, String(contact || "").trim());
      if (!ct) fail("Customer not found. Add the contact first.");
      number = String(number || "").trim() || await nextPrefixed(db, "quotes", c.id, (await api.get_org_settings(c.id)).quote_prefix || "QU-");
      const existing = await db.get("SELECT * FROM quotes WHERE client_id=? AND lower(number)=lower(?)", c.id, edit_number || number);
      if (edit_number && (!existing || existing.status !== 'draft')) fail('Only draft quotes can be edited');
      if (!edit_number && existing) fail("Quote number already used");
      if (!Array.isArray(lines) || !lines.length) fail("Add at least one line");
      if (!['none','exclusive','inclusive'].includes(tax_mode)) fail('Invalid tax mode');
      return ledger.transaction(async () => {
        const qid = edit_number ? existing.id : Number((await db.insert("INSERT INTO quotes (client_id, number, contact_id, date, expiry_date, memo, tax_mode) VALUES (?,?,?,?,?,?,?)", c.id, number, ct.id, date, expiry_date || null, String(memo || ''), tax_mode)).lastInsertRowid);
        if (edit_number) { number = existing.number; await db.run('UPDATE quotes SET contact_id=?, date=?, expiry_date=?, memo=?, tax_mode=? WHERE id=?', ct.id,date,expiry_date || null,String(memo || ''),tax_mode,qid); await db.run('DELETE FROM quote_lines WHERE quote_id=?', qid); }
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          const qty = Number(line.quantity ?? 1), unit = Number(line.unit_amount ?? line.amount);
          if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(unit) || unit < 0) fail('Invalid quote quantity or unit price');
          const rate = line.tax_rate_id ? await db.get('SELECT * FROM tax_rates WHERE id=? AND client_id=?', Number(line.tax_rate_id), c.id) : null;
          if (line.tax_rate_id && (!rate || !['sales','both','none'].includes(rate.kind))) fail('Invalid sales tax rate');
          const gross = Math.round(qty * unit * 100), percent = tax_mode === 'none' ? 0 : Number(rate?.rate || 0);
          const tax = tax_mode === 'inclusive' ? Math.round(gross * percent / (100 + percent)) : Math.round(gross * percent / 100);
          const net = tax_mode === 'inclusive' ? gross - tax : gross;
          await db.run("INSERT INTO quote_lines (quote_id, line_no, description, account_code, quantity, unit_amount, amount, tax_rate_id, tax_amount) VALUES (?,?,?,?,?,?,?,?,?)", qid, i + 1, String(line.description || ""), line.account || line.account_code || null, qty, unit, net, rate?.id || null, tax);
        }
        return (await api.list_quotes(c.id)).find((q) => q.number === number);
      });
    },
    async update_quote_status(clientRef, number, status) {
      const c = await clientRow(db, clientRef);
      const q = await db.get("SELECT * FROM quotes WHERE client_id=? AND lower(number)=lower(?)", c.id, String(number).trim());
      if (!q) fail("Quote not found");
      const allowed = ["draft","sent","accepted","declined","expired","invoiced"];
      if (!allowed.includes(status)) fail("Invalid quote status");
      await db.run("UPDATE quotes SET status=? WHERE id=?", status, q.id);
      return (await api.list_quotes(c.id)).find((x) => x.id === q.id);
    },
    async list_purchase_orders(clientRef, { status } = {}) {
      const c = await clientRow(db, clientRef);
      let rows = await db.all("SELECT p.*, ct.name AS contact FROM purchase_orders p JOIN contacts ct ON ct.id = p.contact_id WHERE p.client_id=? ORDER BY p.date DESC, p.id DESC", c.id);
      if (status) rows = rows.filter((r) => r.status === status);
      const out = [];
      for (const p of rows) {
        const plines = await db.all("SELECT * FROM purchase_order_lines WHERE po_id=? ORDER BY line_no", p.id);
        const total = plines.reduce((s, l) => s + l.amount, 0);
        out.push({ ...p, currency: c.currency, total: fromCents(total), lines: plines.map((l) => ({ ...l, amount: fromCents(l.amount) })) });
      }
      return out;
    },
    async draft_purchase_order(clientRef, { contact, number, date, delivery_date, memo = "", lines }) {
      const c = await clientRow(db, clientRef);
      checkDate(date || today()); date = date || today();
      if (delivery_date) checkDate(delivery_date);
      const ct = await db.get("SELECT * FROM contacts WHERE client_id=? AND (id=? OR lower(name)=lower(?))", c.id, Number(contact) || -1, String(contact || "").trim());
      if (!ct) fail("Supplier not found. Add the contact first.");
      number = String(number || "").trim() || await nextPrefixed(db, "purchase_orders", c.id, (await api.get_org_settings(c.id)).po_prefix || "PO-");
      if (await db.get("SELECT 1 FROM purchase_orders WHERE client_id=? AND lower(number)=lower(?)", c.id, number)) fail("PO number already used");
      if (!Array.isArray(lines) || !lines.length) fail("Add at least one line");
      const { lastInsertRowid } = await db.insert("INSERT INTO purchase_orders (client_id, number, contact_id, date, delivery_date, memo) VALUES (?,?,?,?,?,?)", c.id, number, ct.id, date, delivery_date || null, String(memo || ""));
      const pid = Number(lastInsertRowid);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const qty = Number(line.quantity) || 1;
        const unit = Number(line.unit_amount ?? line.amount) || 0;
        const amt = toCents(line.amount != null ? line.amount : qty * unit);
        await db.run("INSERT INTO purchase_order_lines (po_id, line_no, description, account_code, quantity, unit_amount, amount) VALUES (?,?,?,?,?,?,?)", pid, i + 1, String(line.description || ""), line.account || line.account_code || null, qty, unit, amt);
      }
      return (await api.list_purchase_orders(c.id)).find((p) => p.number === number);
    },
    async update_purchase_order_status(clientRef, number, status) {
      const c = await clientRow(db, clientRef);
      const p = await db.get("SELECT * FROM purchase_orders WHERE client_id=? AND lower(number)=lower(?)", c.id, String(number).trim());
      if (!p) fail("Purchase order not found");
      const allowed = ["draft","awaiting_approval","approved","billed","void"];
      if (!allowed.includes(status)) fail("Invalid purchase order status");
      await db.run("UPDATE purchase_orders SET status=? WHERE id=?", status, p.id);
      return (await api.list_purchase_orders(c.id)).find((x) => x.id === p.id);
    },
    async list_credit_notes(clientRef, { kind } = {}) {
      const c = await clientRow(db, clientRef);
      let rows = await db.all("SELECT cn.*, ct.name AS contact FROM credit_notes cn JOIN contacts ct ON ct.id = cn.contact_id WHERE cn.client_id=? ORDER BY cn.date DESC, cn.id DESC", c.id);
      if (kind) rows = rows.filter((r) => r.kind === kind);
      const out = [];
      for (const cn of rows) {
        const clines = await db.all("SELECT cl.line_no, cl.description, a.code AS account, cl.amount, cl.tax_rate_id, COALESCE(cl.tax_amount,0) AS tax_amount FROM credit_note_lines cl JOIN accounts a ON a.id = cl.account_id WHERE cl.credit_note_id=? ORDER BY cl.line_no", cn.id);
        const subtotal = clines.reduce((s, l) => s + l.amount, 0);
        const taxTotal = clines.reduce((s, l) => s + (Number(l.tax_amount) || 0), 0);
        const total = subtotal + taxTotal;
        const journal = cn.journal_entry_id ? (await db.get('SELECT entry_no FROM journal_entries WHERE id=?', cn.journal_entry_id))?.entry_no : null;
        const reversal = cn.void_entry_id ? (await db.get('SELECT entry_no FROM journal_entries WHERE id=?', cn.void_entry_id))?.entry_no : null;
        const allocations = (await db.all('SELECT a.id,a.allocation_date,a.removal_date,a.amount,d.number AS document FROM credit_allocations a JOIN documents d ON d.id=a.document_id WHERE a.credit_note_id=? ORDER BY a.id', cn.id)).map(a => ({...a,amount:fromCents(a.amount)}));
        const allocated = allocations.filter(a => !a.removal_date).reduce((sum,a)=>sum + Math.round(a.amount*100),0);
        out.push({ ...cn, journal_entry: journal, void_journal_entry: reversal, currency: c.currency, subtotal: fromCents(subtotal), tax_total: fromCents(taxTotal), total: fromCents(total), allocated:fromCents(allocated), available:cn.status === 'issued' ? fromCents(total-allocated) : 0, allocations, lines: clines.map((l) => ({ ...l, amount: fromCents(l.amount), tax_amount: fromCents(l.tax_amount || 0) })) });
      }
      return out;
    },
    async draft_credit_note(clientRef, { kind, contact, number, date, memo = "", tax_mode = "none", lines }) {
      const c = await clientRow(db, clientRef);
      if (!["sales","purchase"].includes(kind)) fail("Credit note kind must be sales or purchase");
      checkDate(date || today()); date = date || today();
      const ct = await db.get("SELECT * FROM contacts WHERE client_id=? AND (id=? OR lower(name)=lower(?))", c.id, Number(contact) || -1, String(contact || "").trim());
      if (!ct) fail("Contact not found");
      const prefix = kind === "sales" ? "CN-" : "PCN-";
      number = String(number || "").trim() || await nextPrefixed(db, "credit_notes", c.id, prefix);
      if (await db.get("SELECT 1 FROM credit_notes WHERE client_id=? AND kind=? AND lower(number)=lower(?)", c.id, kind, number)) fail("Credit note number already used");
      if (!Array.isArray(lines) || !lines.length) fail("Add at least one line");
      let taxMode = String(tax_mode || "none").toLowerCase();
      if (!["exclusive", "inclusive", "none"].includes(taxMode)) taxMode = "none";
      return ledger.transaction(async () => {
        const { lastInsertRowid } = await db.insert("INSERT INTO credit_notes (client_id, kind, number, contact_id, date, memo, tax_mode) VALUES (?,?,?,?,?,?,?)", c.id, kind, number, ct.id, date, String(memo || ""), taxMode);
        const id = Number(lastInsertRowid);
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          const acct = await db.get("SELECT id, type, active FROM accounts WHERE client_id=? AND (code=? OR lower(name)=lower(?))", c.id, String(line.account || ""), String(line.account || ""));
          if (!acct) fail("Line " + (i + 1) + ": account not found");
          if (!acct.active) fail("Line " + (i + 1) + ": account is inactive");
          const rawCents = toCents(line.amount);
          const taxRateId = line.tax_rate_id ? Number(line.tax_rate_id) : null;
          const explicitTaxCents = (line.tax_amount != null && line.tax_amount !== "") ? toCents(line.tax_amount) : null;
          const effMode = (taxMode === "none" && taxRateId) ? "exclusive" : taxMode;
          const calc = await computeLineTax(db, c.id, { amountCents: rawCents, taxRateId, taxMode: effMode, explicitTaxCents });
          await db.run("INSERT INTO credit_note_lines (credit_note_id, line_no, description, account_id, amount, tax_rate_id, tax_amount) VALUES (?,?,?,?,?,?,?)", id, i + 1, String(line.description || ""), acct.id, calc.netCents, taxRateId, calc.taxCents);
        }
        return (await api.list_credit_notes(c.id, { kind })).find((x) => x.number === number);
      });
    },
    async issue_credit_note(clientRef, number, kind) {
      const c = await clientRow(db, clientRef);
      const cn = await db.get("SELECT * FROM credit_notes WHERE client_id=? AND kind=? AND lower(number)=lower(?)", c.id, kind, String(number).trim());
      if (!cn) fail("Credit note not found");
      if (cn.status !== "draft") fail("Only draft credit notes can be issued");
      const clines = await db.all("SELECT cl.*, a.code FROM credit_note_lines cl JOIN accounts a ON a.id = cl.account_id WHERE cl.credit_note_id=? ORDER BY line_no", cn.id);
      const settings = await api.get_tax_settings(c.id);
      const taxAccount = settings.sales_tax_account || "2310";
      const taxTotal = settings.tax_basis === "none" ? 0 : clines.reduce((s, l) => s + (Number(l.tax_amount) || 0), 0);
      if (settings.tax_basis === "none") await db.run("UPDATE credit_note_lines SET tax_amount=0 WHERE credit_note_id=?", cn.id);
      const netTotal = clines.reduce((s, l) => s + l.amount, 0);
      const grossTotal = netTotal + taxTotal;
      if (taxTotal > 0 && !(await db.get("SELECT id FROM accounts WHERE client_id=? AND code=?", c.id, taxAccount))) {
        await db.run("INSERT INTO accounts (client_id, code, name, type) VALUES (?,?,?,?)", c.id, taxAccount, "Sales tax / GST control", "liability");
      }
      const contact = await db.get("SELECT name FROM contacts WHERE id=?", cn.contact_id);
      const journalLines = kind === "sales"
        ? [
            { account: "1100", description: "Credit note " + cn.number, credit: fromCents(grossTotal) },
            ...clines.map((l) => ({ account: l.code, description: l.description, debit: fromCents(l.amount) })),
            ...(taxTotal > 0 ? [{ account: taxAccount, description: "Sales tax reversal " + cn.number, debit: fromCents(taxTotal) }] : []),
          ]
        : [
            ...clines.map((l) => ({ account: l.code, description: l.description, credit: fromCents(l.amount) })),
            ...(taxTotal > 0 ? [{ account: taxAccount, description: "Purchase tax reversal " + cn.number, credit: fromCents(taxTotal) }] : []),
            { account: "2000", description: "Credit note " + cn.number, debit: fromCents(grossTotal) },
          ];
      return ledger.transaction(async () => {
        const draft = await ledger.createDraft(c.id, { date: cn.date, memo: "Credit note " + cn.number + " · " + contact.name, reference: cn.number, lines: journalLines });
        const posted = await ledger.postEntry(c.id, draft.entry_no);
        const jeRow = await db.get("SELECT id FROM journal_entries WHERE client_id=? AND entry_no=?", c.id, posted.entry_no);
        await db.run("UPDATE credit_notes SET status='issued', journal_entry_id=? WHERE id=?", jeRow.id, cn.id);
        return (await api.list_credit_notes(c.id, { kind })).find((x) => x.number === cn.number);
      });
    },
    async void_credit_note(clientRef, { number, kind, date, reason = '' } = {}) {
      const c = await clientRow(db, clientRef);
      if (!['sales','purchase'].includes(kind)) fail('Invalid credit note kind');
      const cn = await db.get('SELECT * FROM credit_notes WHERE client_id=? AND kind=? AND lower(number)=lower(?)', c.id,kind,String(number || '').trim());
      if (!cn) fail('Credit note not found');
      if (cn.status === 'void') fail('Credit note is already void');
      const voidDate = checkDate(date || today());
      if (voidDate < cn.date) fail('The void date cannot be before the credit note date');
      if (await db.get('SELECT 1 FROM credit_allocations WHERE credit_note_id=? AND (removal_date IS NULL OR removal_date>?) LIMIT 1', cn.id,voidDate)) fail('Remove all allocations on or before the void date before voiding this credit note.');
      if (cn.status === 'issued') await ledger.checkLockDate(c.id, voidDate, { action:'void credit note' });
      return ledger.transaction(async () => {
        let reversalId = null;
        if (cn.status === 'issued') {
          const original = await db.get('SELECT entry_no FROM journal_entries WHERE id=? AND client_id=? AND status=?', cn.journal_entry_id,c.id,'posted');
          if (!original) fail('The original posted journal could not be found');
          const reversed = await ledger.reverseEntry(c.id,original.entry_no,{date:voidDate,memo:'Void credit note ' + cn.number});
          reversalId = (await db.get('SELECT id FROM journal_entries WHERE client_id=? AND entry_no=?', c.id,reversed.entry_no)).id;
        }
        await db.run("UPDATE credit_notes SET status='void', void_entry_id=?, void_date=?, void_reason=? WHERE id=?", reversalId,voidDate,String(reason || '').trim().slice(0,1000),cn.id);
        return (await api.list_credit_notes(c.id,{kind})).find(x => x.id === cn.id);
      });
    },
    async list_bank_rules(clientRef) { const c = await clientRow(db, clientRef); return db.all("SELECT * FROM bank_rules WHERE client_id=? ORDER BY name", c.id); },
    async add_bank_rule(clientRef, rule = {}) {
      const c = await clientRow(db, clientRef);
      const name = String(rule.name || "").trim();
      if (!name) fail("Rule name is required");
      if (!rule.account_code) fail("Account code is required");
      const { lastInsertRowid } = await db.insert(
        "INSERT INTO bank_rules (client_id, name, match_field, match_type, match_value, direction, account_code, contact_name) VALUES (?,?,?,?,?,?,?,?)",
        c.id, name, rule.match_field || "description", rule.match_type || "contains", String(rule.match_value || ""), rule.direction || "any", String(rule.account_code), String(rule.contact_name || "")
      );
      return db.get("SELECT * FROM bank_rules WHERE id=?", Number(lastInsertRowid));
    },
    async delete_bank_rule(clientRef, id) { const c = await clientRow(db, clientRef); await db.run("DELETE FROM bank_rules WHERE id=? AND client_id=?", Number(id), c.id); return { deleted: true }; },
    async list_fixed_assets(clientRef) { const c = await clientRow(db, clientRef); return db.all("SELECT * FROM fixed_assets WHERE client_id=? ORDER BY name", c.id); },
    async add_fixed_asset(clientRef, asset = {}) {
      const c = await clientRow(db, clientRef);
      const name = String(asset.name || "").trim();
      if (!name) fail("Asset name is required");
      if (asset.purchase_date) checkDate(asset.purchase_date);
      const { lastInsertRowid } = await db.insert(
        "INSERT INTO fixed_assets (client_id, name, asset_number, purchase_date, purchase_price, asset_account, depreciation_account, accumulated_account, method, useful_life_years, residual_value) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
        c.id, name, String(asset.asset_number || ""), asset.purchase_date || null, Number(asset.purchase_price) || 0, asset.asset_account || "1500", asset.depreciation_account || "5600", asset.accumulated_account || "1510", asset.method || "straight_line", Number(asset.useful_life_years) || 5, Number(asset.residual_value) || 0
      );
      return db.get("SELECT * FROM fixed_assets WHERE id=?", Number(lastInsertRowid));
    },
  };
}
