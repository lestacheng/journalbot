import assert from 'node:assert/strict';
import { openDb } from './db.js';
import { Ledger } from './ledger.js';
import { callTool } from './tools.js';

const db = await openDb(':memory:');
try {
  const ledger = new Ledger(db), client = 'Advance sample';
  const call = (name, args = {}) => callTool(ledger, name, { client, ...args });
  await call('create_client', { name: client, currency: 'HKD' });
  for (const [kind, party, account, report] of [['invoice', 'Buyer', '4000', 'receivables_ageing'], ['bill', 'Supplier', '5100', 'payables_ageing']]) {
    const advance = await call('record_advance', { kind, contact: party, date: '2026-01-10', amount: 500, bank_account: '1010' });
    assert.equal((await call('list_advances', { kind }))[0].available, 500);
    const row = kind === 'invoice' ? '2026-01-10,Receipt,500,0' : '2026-01-10,Payment,0,500';
    await call('add_bank_statement_lines', { bank_account: '1010', pasted: 'Date,Description,Money in,Money out\n' + row });
    await call('match_bank_statement_line', { bank_account: '1010', statement_line: kind === 'invoice' ? 1 : 2, journal_entry: advance.journal_entry });
    await assert.rejects(() => call('reverse_advance', { id: advance.id, date: '2026-01-11' }), /Unmatch/);
    await call('unmatch_bank_statement_line', { bank_account: '1010', statement_line: kind === 'invoice' ? 1 : 2 });
    let age = await call(report, { as_of: '2026-01-31' }); assert.equal(age.totals.total, -500); assert.equal(age.agrees_with_ledger, true);
    assert.equal(age[kind === 'invoice' ? 'customers' : 'suppliers'][0].documents[0].type, 'advance');
    const number = kind + '-A', key = kind === 'invoice' ? 'customer' : 'supplier';
    await call('draft_' + kind, { number, [key]: party, date: '2026-02-01', lines: [{ account, amount: 800 }] });
    await call('issue_' + kind, { number });
    await call('draft_' + kind, { number: number + '-other', [key]: 'Other ' + party, date: '2026-02-01', lines: [{ account, amount: 1 }] });
    await call('issue_' + kind, { number: number + '-other' });
    await assert.rejects(() => call('allocate_advance', { id: advance.id, document: number + '-other', date: '2026-02-02', amount: 1 }), /same contact/);
    await assert.rejects(() => call('allocate_advance', { id: advance.id, document: number, date: '2026-02-02', amount: 501 }), /available/);
    const allocation = await call('allocate_advance', { id: advance.id, document: number, date: '2026-02-02', amount: 300 });
    assert.equal((await call('get_' + kind, { number })).outstanding, 500);
    assert.equal((await call(report, { as_of: '2026-02-01' })).totals.total, 301);
    age = await call(report, { as_of: '2026-02-02' }); assert.equal(age.totals.total, 301); assert.equal(age.agrees_with_ledger, true);
    await assert.rejects(() => call('reverse_advance', { id: advance.id, date: '2026-02-03' }), /Remove/);
    await call('update_org_settings', { lock_date: '2026-02-02' });
    await assert.rejects(() => call('remove_advance_allocation', { id: allocation.id, date: '2026-02-02' }), /locked/);
    await call('remove_advance_allocation', { id: allocation.id, date: '2026-02-03' });
    await call('reverse_advance', { id: advance.id, date: '2026-02-04' });
    assert.equal((await call(report, { as_of: '2026-02-02' })).totals.total, 301);
    age = await call(report, { as_of: '2026-02-04' }); assert.equal(age.totals.total, 801); assert.equal(age.agrees_with_ledger, true);
    await call('update_org_settings', { lock_date: null });
  }
  assert.equal((await call('trial_balance', { as_of: '2026-02-04' })).balanced, true);
  assert.equal((await call('profit_and_loss', { from: '2026-01-01', to: '2026-01-31' })).net_profit, 0);
  console.log('Standalone advances and historical allocations passed.');
} finally {
  await db.close({ dropSchema: true });
}
