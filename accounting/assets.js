// Fixed assets register: draft/registered/disposed, depreciation preview/run/rollback, disposal.
import { AccountingError, checkDate, fromCents, toCents, money } from "./ledger.js";

const fail = (msg) => { throw new AccountingError(msg); };

function monthsBetween(from, to) {
  // inclusive month count using YYYY-MM boundaries
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm) + 1;
}

export class FixedAssets {
  constructor(ledger) { this.ledger = ledger; this.db = ledger.db; }

  async #client(ref) { return this.ledger.getClient(ref); }

  async listTypes(clientRef) {
    const c = await this.#client(clientRef);
    return this.db.all('SELECT * FROM asset_types WHERE client_id=? ORDER BY name', c.id);
  }

  async addType(clientRef, t = {}) {
    const c = await this.#client(clientRef);
    const name = String(t.name || '').trim();
    if (!name) fail('Asset type name is required');
    const method = t.dep_method || 'straight_line';
    if (!['straight_line','declining_balance','full_at_purchase','none'].includes(method)) fail('Invalid depreciation method');
    const { lastInsertRowid } = await this.db.insert(
      'INSERT INTO asset_types (client_id, name, asset_account_code, accum_dep_account_code, dep_expense_account_code, dep_method, averaging_method, rate_bps, effective_life_months) VALUES (?,?,?,?,?,?,?,?,?)',
      c.id, name,
      t.asset_account_code || t.asset_account || '1500',
      t.accum_dep_account_code || t.accumulated_account || '1510',
      t.dep_expense_account_code || t.depreciation_account || '5600',
      method, t.averaging_method || 'full_month',
      t.rate_bps != null ? Number(t.rate_bps) : null,
      t.effective_life_months != null ? Number(t.effective_life_months) : (t.useful_life_years != null ? Math.round(Number(t.useful_life_years) * 12) : 60)
    );
    return this.db.get('SELECT * FROM asset_types WHERE id=?', Number(lastInsertRowid));
  }

  async list(clientRef, { status, as_of } = {}) {
    const c = await this.#client(clientRef);
    let rows = await this.db.all('SELECT * FROM fixed_assets WHERE client_id=? ORDER BY name', c.id);
    if (as_of) {
      const asOf = checkDate(as_of);
      const filtered = [];
      for (const r of rows) {
        if (r.purchase_date && r.purchase_date > asOf) continue;
        const depRow = await this.db.get(`SELECT COALESCE(SUM(l.amount_cents),0) AS total
          FROM depreciation_run_lines l JOIN depreciation_runs r ON r.id=l.run_id
          WHERE l.asset_id=? AND r.rolled_back=0 AND r.period_end<=?`, r.id, asOf);
        filtered.push({
          ...r,
          status: r.status === 'disposed' && r.disposal_date > asOf ? 'registered' : r.status,
          accum_dep_cents: depRow.total,
        });
      }
      rows = filtered;
    }
    if (status) rows = rows.filter((r) => r.status === status);
    return rows.map((r) => this.#fmt(r, c));
  }

  #fmt(r, c) {
    const cost = r.cost_cents || Math.round((r.purchase_price || 0) * 100);
    const accum = r.accum_dep_cents || 0;
    return {
      ...r,
      cost: fromCents(cost),
      purchase_price: fromCents(cost),
      accum_dep: fromCents(accum),
      book_value: fromCents(cost - accum),
      currency: c.currency,
    };
  }

  async #nextAssetNo(clientId) {
    const row = await this.db.get("SELECT asset_number FROM fixed_assets WHERE client_id=? AND asset_number LIKE 'FA-%' ORDER BY id DESC LIMIT 1", clientId);
    let n = 1;
    if (row && /^FA-(\d+)$/.test(row.asset_number)) n = Number(RegExp.$1) + 1;
    return 'FA-' + String(n).padStart(4, '0');
  }

  async add(clientRef, asset = {}) {
    const c = await this.#client(clientRef);
    const name = String(asset.name || '').trim();
    if (!name) fail('Asset name is required');
    if (asset.purchase_date) checkDate(asset.purchase_date);
    if (asset.dep_start_date) checkDate(asset.dep_start_date);
    const status = asset.status || 'draft';
    if (!['draft','registered','disposed'].includes(status)) fail('status must be draft, registered or disposed');
    const cost = asset.cost_cents != null ? Number(asset.cost_cents) : toCents(asset.purchase_price || asset.cost || 0);
    const openingAccum = asset.accum_dep_cents != null ? Number(asset.accum_dep_cents) : toCents(asset.opening_accum_dep || asset.accum_dep || 0);
    if (openingAccum > cost) fail('Opening accumulated depreciation cannot exceed asset cost');
    const asset_number = String(asset.asset_number || asset.asset_no || '').trim() || (await this.#nextAssetNo(c.id));
    const { lastInsertRowid } = await this.db.insert(
      'INSERT INTO fixed_assets (client_id, name, asset_number, purchase_date, purchase_price, asset_account, depreciation_account, accumulated_account, method, useful_life_years, residual_value, status, asset_type_id, cost_cents, accum_dep_cents, dep_start_date, serial_number, notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      c.id, name, asset_number, asset.purchase_date || null, cost / 100,
      asset.asset_account || '1500', asset.depreciation_account || '5600', asset.accumulated_account || '1510',
      asset.method || 'straight_line', Number(asset.useful_life_years || 5), Number(asset.residual_value || 0),
      status, asset.asset_type_id || null, cost, openingAccum,
      asset.dep_start_date || asset.purchase_date || null,
      asset.serial_number || '', asset.notes || ''
    );
    const row = await this.db.get('SELECT * FROM fixed_assets WHERE id=?', Number(lastInsertRowid));
    await this.ledger.addAuditNote(c.id, { entity_type: 'asset', entity_id: row.id, kind: 'system', body: 'Created asset ' + asset_number + ' (' + status + ')' });
    return this.#fmt(row, c);
  }

  async register(clientRef, id) {
    const c = await this.#client(clientRef);
    const row = await this.db.get('SELECT * FROM fixed_assets WHERE id=? AND client_id=?', Number(id), c.id);
    if (!row) fail('Asset not found');
    if (row.status === 'disposed') fail('Disposed assets cannot be registered');
    await this.db.run("UPDATE fixed_assets SET status='registered' WHERE id=?", row.id);
    await this.ledger.addAuditNote(c.id, { entity_type: 'asset', entity_id: row.id, kind: 'system', body: 'Registered asset ' + row.asset_number });
    return this.#fmt(await this.db.get('SELECT * FROM fixed_assets WHERE id=?', row.id), c);
  }

  async previewDepreciation(clientRef, { period_end } = {}) {
    const c = await this.#client(clientRef);
    const end = checkDate(period_end);
    const assets = await this.db.all("SELECT * FROM fixed_assets WHERE client_id=? AND status='registered'", c.id);
    const lines = [];
    let total = 0;
    for (const a of assets) {
      const start = a.dep_start_date || a.purchase_date;
      if (!start || start > end) continue;
      const later = await this.db.get(`SELECT 1 FROM depreciation_run_lines l
        JOIN depreciation_runs r ON r.id=l.run_id
        WHERE l.asset_id=? AND r.rolled_back=0 AND r.period_end>? LIMIT 1`, a.id, end);
      if (later) fail('A later depreciation run exists for ' + a.asset_number + '. Roll it back before running an earlier period.');
      const cost = a.cost_cents || Math.round((a.purchase_price || 0) * 100);
      const residual = Math.round(Number(a.residual_value || 0) * 100);
      const accum = a.accum_dep_cents || 0;
      const depreciable = Math.max(0, cost - residual);
      const assetType = a.asset_type_id ? await this.db.get('SELECT * FROM asset_types WHERE id=? AND client_id=?', a.asset_type_id, c.id) : null;
      const method = a.method || assetType?.method || 'straight_line';
      const averaging = a.averaging_method || assetType?.averaging_method || 'full_month';
      const rateBps = Number(a.rate_bps || assetType?.rate_bps || 0);
      const lifeYears = Number(a.useful_life_years || (rateBps > 0 ? 10000 / rateBps : 5));
      const lifeMonths = Math.round(lifeYears * 12);
      const months = (Number(end.slice(0, 4)) - Number(start.slice(0, 4))) * 12 + Number(end.slice(5, 7)) - Number(start.slice(5, 7)) + 1;
      let target = 0;
      if (method === 'full_at_purchase') {
        target = depreciable;
      } else if (method === 'none') {
        target = 0;
      } else if (method === 'declining_balance') {
        const annualRate = rateBps > 0 ? rateBps / 10000 : (lifeYears > 0 ? 1 / lifeYears : 0);
        if (annualRate > 0) {
          let nbv = cost;
          const clampedMonths = Math.max(0, months);
          for (let m = 0; m < clampedMonths; m++) {
            const step = Math.floor(nbv * annualRate / 12);
            nbv = Math.max(residual, nbv - step);
          }
          target = Math.min(depreciable, cost - nbv);
        }
      } else if (averaging === 'actual_days') {
        const startMs = Date.parse(start + 'T00:00:00Z');
        const endMs = Date.parse(end + 'T00:00:00Z');
        const elapsedDays = Math.max(0, Math.floor((endMs - startMs) / 86400000) + 1);
        const lifeDays = Math.max(1, Math.round(lifeYears * 365));
        target = Math.floor(depreciable * Math.min(elapsedDays, lifeDays) / lifeDays);
      } else {
        target = lifeMonths > 0 ? Math.floor(depreciable * Math.min(months, lifeMonths) / lifeMonths) : 0;
      }
      const amount = Math.max(0, target - accum);
      if (amount <= 0) continue;
      lines.push({ asset_id: a.id, asset_number: a.asset_number, name: a.name, amount_cents: amount, amount: fromCents(amount) });
      total += amount;
    }
    return { client: c.name, period_end: end, total: fromCents(total), total_cents: total, lines };
  }

  async runDepreciation(clientRef, { period_end } = {}) {
    const c = await this.#client(clientRef);
    const end = checkDate(period_end);
    await this.ledger.checkLockDate(c.id, end, { action: 'run depreciation' });
    const preview = await this.previewDepreciation(c.id, { period_end: end });
    if (!preview.lines.length) return { ...preview, posted: false, note: 'No depreciation due for this period' };
    return this.ledger.transaction(async () => {
      // Group by accounts — use first asset's accounts as default; per-asset if they differ
      const byKey = new Map();
      for (const line of preview.lines) {
        const a = await this.db.get('SELECT * FROM fixed_assets WHERE id=?', line.asset_id);
        const key = a.depreciation_account + '|' + a.accumulated_account;
        if (!byKey.has(key)) byKey.set(key, { dep: a.depreciation_account, accum: a.accumulated_account, cents: 0, assets: [] });
        const g = byKey.get(key);
        g.cents += line.amount_cents;
        g.assets.push(line);
      }
      const jl = [];
      for (const g of byKey.values()) {
        jl.push({ account: g.dep, debit: fromCents(g.cents), description: 'Depreciation ' + end });
        jl.push({ account: g.accum, credit: fromCents(g.cents), description: 'Accumulated depreciation ' + end });
      }
      const draft = await this.ledger.createDraft(c.id, {
        date: end,
        memo: 'Depreciation for period ending ' + end,
        reference: 'DEP-' + end,
        lines: jl,
        source_type: 'depreciation',
      });
      const posted = await this.ledger.postEntry(c.id, draft.entry_no);
      const entryId = (await this.db.get('SELECT id FROM journal_entries WHERE client_id=? AND entry_no=?', c.id, posted.entry_no)).id;
      const { lastInsertRowid } = await this.db.insert(
        'INSERT INTO depreciation_runs (client_id, period_end, journal_entry_id, total_cents) VALUES (?,?,?,?)',
        c.id, end, entryId, preview.total_cents
      );
      const runId = Number(lastInsertRowid);
      for (const line of preview.lines) {
        await this.db.run('INSERT INTO depreciation_run_lines (run_id, asset_id, amount_cents) VALUES (?,?,?)', runId, line.asset_id, line.amount_cents);
        await this.db.run('UPDATE fixed_assets SET accum_dep_cents = accum_dep_cents + ? WHERE id=?', line.amount_cents, line.asset_id);
      }
      await this.ledger.addAuditNote(c.id, { entity_type: 'client', entity_id: c.id, kind: 'system', body: 'Ran depreciation for ' + end + ' (entry #' + posted.entry_no + ')' });
      return { ...preview, posted: true, journal_entry: posted.entry_no, run_id: runId };
    });
  }

  async rollbackDepreciation(clientRef, runId) {
    const c = await this.#client(clientRef);
    const run = await this.db.get('SELECT * FROM depreciation_runs WHERE id=? AND client_id=?', Number(runId), c.id);
    if (!run) fail('Depreciation run not found');
    if (run.rolled_back) fail('This depreciation run was already rolled back');
    const entry = await this.db.get('SELECT entry_no, date FROM journal_entries WHERE id=?', run.journal_entry_id);
    await this.ledger.checkLockDate(c.id, entry.date, { action: 'roll back depreciation' });
    return this.ledger.transaction(async () => {
      const rev = await this.ledger.reverseEntry(c.id, entry.entry_no, { date: entry.date, memo: 'Rollback depreciation run #' + run.id });
      const lines = await this.db.all('SELECT * FROM depreciation_run_lines WHERE run_id=?', run.id);
      for (const line of lines) {
        await this.db.run('UPDATE fixed_assets SET accum_dep_cents = GREATEST(0, accum_dep_cents - ?) WHERE id=?', line.amount_cents, line.asset_id);
      }
      await this.db.run('UPDATE depreciation_runs SET rolled_back=1 WHERE id=?', run.id);
      await this.ledger.addAuditNote(c.id, { entity_type: 'client', entity_id: c.id, kind: 'system', body: 'Rolled back depreciation run #' + run.id + ' via entry #' + rev.entry_no });
      return { rolled_back: true, run_id: run.id, reversal_entry: rev.entry_no };
    });
  }

  async dispose(clientRef, id, { date, proceeds = 0, bank_account = '1010', memo = '' } = {}) {
    const c = await this.#client(clientRef);
    const row = await this.db.get('SELECT * FROM fixed_assets WHERE id=? AND client_id=?', Number(id), c.id);
    if (!row) fail('Asset not found');
    if (row.status === 'disposed') fail('Asset already disposed');
    if (row.status === 'draft') fail('Register the asset before disposing it');
    const dispDate = checkDate(date);
    await this.ledger.checkLockDate(c.id, dispDate, { action: 'dispose asset' });
    const cost = row.cost_cents || Math.round((row.purchase_price || 0) * 100);
    const accum = row.accum_dep_cents || 0;
    const book = cost - accum;
    const proc = toCents(proceeds);
    const gain = proc - book; // positive = gain
    return this.ledger.transaction(async () => {
      const lines = [];
      // Dr Accum dep, Dr Bank (proceeds), Cr Asset cost, and gain/loss
      if (accum > 0) lines.push({ account: row.accumulated_account, debit: fromCents(accum), description: 'Clear accum dep' });
      if (proc > 0) lines.push({ account: bank_account, debit: fromCents(proc), description: 'Disposal proceeds' });
      lines.push({ account: row.asset_account, credit: fromCents(cost), description: 'Dispose ' + row.name });
      if (gain > 0) {
        if (!(await this.db.get("SELECT id FROM accounts WHERE client_id=? AND code='4900'", c.id))) {
          await this.db.run("INSERT INTO accounts (client_id, code, name, type) VALUES (?,'4900','Other income','income')", c.id);
        }
        lines.push({ account: '4900', credit: fromCents(gain), description: 'Gain on disposal' });
      }
      if (gain < 0) {
        if (!(await this.db.get("SELECT id FROM accounts WHERE client_id=? AND code='5900'", c.id))) {
          await this.db.run("INSERT INTO accounts (client_id, code, name, type) VALUES (?,'5900','Loss on disposal of assets','expense')", c.id);
        }
        lines.push({ account: '5900', debit: fromCents(-gain), description: 'Loss on disposal' });
      }
      // If proceeds 0 and book 0, still need balanced lines — already balanced when accum==cost
      const draft = await this.ledger.createDraft(c.id, {
        date: dispDate,
        memo: memo || ('Disposal of ' + row.asset_number + ' ' + row.name),
        reference: row.asset_number,
        lines,
        source_type: 'disposal',
      });
      const posted = await this.ledger.postEntry(c.id, draft.entry_no);
      const entryId = (await this.db.get('SELECT id FROM journal_entries WHERE client_id=? AND entry_no=?', c.id, posted.entry_no)).id;
      await this.db.run("UPDATE fixed_assets SET status='disposed', disposal_date=?, disposal_proceeds_cents=?, disposal_entry_id=? WHERE id=?",
        dispDate, proc, entryId, row.id);
      await this.ledger.addAuditNote(c.id, { entity_type: 'asset', entity_id: row.id, kind: 'system', body: 'Disposed on ' + dispDate + ' proceeds ' + fromCents(proc).toFixed(2) });
      return { disposed: true, asset_id: row.id, journal_entry: posted.entry_no, gain_or_loss: fromCents(gain) };
    });
  }

  /** Create a draft asset when a bill/spend hits a fixed_asset subtype account. */
  async maybeDraftFromPurchase(clientRef, { name, purchase_date, amount, asset_account, memo }) {
    const c = await this.#client(clientRef);
    try {
      const acct = await this.ledger.getAccount(c.id, asset_account);
      if (acct.subtype !== 'fixed_asset' && !/^15/.test(acct.code)) return null;
      return await this.add(c.id, {
        name: name || memo || ('Asset from ' + asset_account),
        purchase_date,
        purchase_price: amount,
        asset_account: acct.code,
        status: 'draft',
      });
    } catch (_) { return null; }
  }
}
