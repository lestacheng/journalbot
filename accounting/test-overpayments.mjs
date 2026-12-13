import assert from 'node:assert/strict';
import { openDb } from './db.js';
import { Ledger } from './ledger.js';
import { callTool } from './tools.js';

const db = await openDb(':memory:');
try {
  const ledger = new Ledger(db), client = 'Overpayment sample';
  const call = (name, args = {}) => callTool(ledger, name, { client, ...args });
  await call('create_client', { name: client, currency: 'HKD' });
  for (const [kind, party, account, report] of [['invoice', 'Buyer', '4000', 'receivables_ageing'], ['bill', 'Supplier', '5100', 'payables_ageing']]) {
    const partyKey = kind === 'invoice' ? 'customer' : 'supplier', doc = kind + '-one', next = kind + '-two';
    await call('draft_' + kind, { number: doc, [partyKey]: party, date: '2026-01-01', lines: [{ account, amount: 1000 }] });
    await call('issue_' + kind, { number: doc });
    await assert.rejects(() => call('record_' + kind + '_payment', { number: doc, date: '2026-01-10', amount: 1250, bank_account: '1010' }), /more than/);
    const paid = await call('record_' + kind + '_payment', { number: doc, date: '2026-01-10', amount: 1250, bank_account: '1010', allow_overpayment: true });
    assert.equal(paid.outstanding, 0); assert.equal(paid.payments[0].overpayment_amount, 250);
    const statement = 'Date,Description,Money in,Money out\n2026-01-10,' + kind + ',' + (kind === 'invoice' ? '1250,0' : '0,1250');
    await call('add_bank_statement_lines', { bank_account: '1010', pasted: statement });
    await call('match_bank_statement_line', { bank_account: '1010', statement_line: kind === 'invoice' ? 1 : 2, journal_entry: paid.payments[0].journal_entry });
    await assert.rejects(() => call('reverse_' + kind + '_payment', { number: doc, journal_entry: paid.payments[0].journal_entry, date: '2026-01-11' }), /Unmatch/);
    await call('unmatch_bank_statement_line', { bank_account: '1010', statement_line: kind === 'invoice' ? 1 : 2 });
    let age = await call(report, { as_of: '2026-01-31' }); assert.equal(age.totals.total, -250); assert.equal(age.agrees_with_ledger, true);
    const over = (await call('list_overpayments', { kind })).find(o => o.number === doc); assert.equal(over.available, 250);
    await call('draft_' + kind, { number: next, [partyKey]: party, date: '2026-02-01', lines: [{ account, amount: 500 }] });
    await call('issue_' + kind, { number: next });
    await assert.rejects(() => call('allocate_overpayment', { id: over.id, document: next, amount: 251, date: '2026-02-02' }), /available/);
    await call('update_org_settings', { lock_date: '2026-02-02' });
    await assert.rejects(() => call('allocate_overpayment', { id: over.id, document: next, amount: 200, date: '2026-02-02' }), /locked/);
    await call('update_org_settings', { lock_date: null });
    const allocation = await call('allocate_overpayment', { id: over.id, document: next, amount: 200, date: '2026-02-02' });
    assert.equal((await call('get_' + kind, { number: next })).outstanding, 300);
    assert.equal((await call('get_' + kind, { number: next })).overpayment_allocations[0].amount, 200);
    assert.equal((await call(report, { as_of: '2026-02-01' })).totals.total, 250);
    age = await call(report, { as_of: '2026-02-02' }); assert.equal(age.totals.total, 250); assert.equal(age.agrees_with_ledger, true);
    assert.equal((await call('list_overpayments', { kind })).find(o => o.id === over.id).available, 50);
    await assert.rejects(() => call('reverse_' + kind + '_payment', { number: doc, journal_entry: paid.payments[0].journal_entry, date: '2026-02-03' }), /Remove/);
    await call('remove_overpayment_allocation', { id: allocation.id, date: '2026-02-03' });
    assert.equal((await call('get_' + kind, { number: next })).outstanding, 500);
    await call('reverse_' + kind + '_payment', { number: doc, journal_entry: paid.payments[0].journal_entry, date: '2026-02-04' });
    assert.equal((await call('get_' + kind, { number: doc })).outstanding, 1000);
    assert.equal((await call(report, { as_of: '2026-02-02' })).totals.total, 250);
    age = await call(report, { as_of: '2026-02-04' }); assert.equal(age.totals.total, 1500); assert.equal(age.agrees_with_ledger, true);
  }
  await call('draft_invoice', { number: 'PAID-EXTRA', customer: 'Second buyer', date: '2026-01-01', lines: [{ account: '4000', amount: 100 }] });
  await call('issue_invoice', { number: 'PAID-EXTRA' });
  await call('record_invoice_payment', { number: 'PAID-EXTRA', date: '2026-01-02', amount: 100, bank_account: '1010' });
  const extra = await call('record_invoice_payment', { number: 'PAID-EXTRA', date: '2026-01-03', amount: 50, bank_account: '1010', allow_overpayment: true });
  assert.equal(extra.outstanding, 0); assert.equal(extra.payments[1].overpayment_amount, 50);
  await assert.rejects(() => call('allocate_overpayment', { id: extra.payments[1].overpayment_id, document: 'invoice-two', amount: 10, date: '2026-02-05' }), /same contact/);
  assert.equal((await call('trial_balance', { as_of: '2026-02-04' })).balanced, true);
  assert.equal((await call('profit_and_loss', { from: '2026-01-01', to: '2026-01-31' })).net_profit, 100);
  console.log('Overpayments, allocations and historical ageing passed.');
} finally {
  await db.close({ dropSchema: true });
}
