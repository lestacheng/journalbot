import assert from 'node:assert/strict';
import { openDb } from './db.js';
import { Ledger } from './ledger.js';
import { callTool } from './tools.js';

const db = await openDb(':memory:');
try {
  const ledger = new Ledger(db);
  const client = 'Payment reversal sample';
  const call = (name, args = {}) => callTool(ledger, name, { client, ...args });
  await call('create_client', { name: client, currency: 'HKD' });
  for (const [kind, number, contact, account] of [['invoice', 'I1', 'Buyer', '4000'], ['bill', 'B1', 'Supplier', '5100']]) {
    await call('draft_' + kind, { number, [kind === 'invoice' ? 'customer' : 'supplier']: contact, date: '2026-01-01', lines: [{ account, amount: 1000 }] });
    await call('issue_' + kind, { number });
    await call('record_' + kind + '_payment', { number, date: '2026-01-10', amount: 300, bank_account: '1010' });
    const payment = (await call('get_' + kind, { number })).payments[0];
    const line = kind === 'invoice' ? '2026-01-10,Receipt,300,0' : '2026-01-10,Payment,0,300';
    await call('add_bank_statement_lines', { bank_account: '1010', pasted: 'Date,Description,Money in,Money out\n' + line });
    await call('auto_match_bank_statement', { bank_account: '1010', as_of: '2026-01-31' });
    await assert.rejects(() => call('reverse_' + kind + '_payment', { number, journal_entry: payment.journal_entry, date: '2026-02-01' }), /Unmatch/);
    await call('unmatch_bank_statement_line', { bank_account: '1010', statement_line: kind === 'invoice' ? 1 : 2 });
    await assert.rejects(() => call('reverse_' + kind + '_payment', { number, journal_entry: payment.journal_entry, date: '2026-01-09' }), /before/);
    await call('update_org_settings', { lock_date: '2026-01-31' });
    await assert.rejects(() => call('reverse_' + kind + '_payment', { number, journal_entry: payment.journal_entry, date: '2026-01-31' }), /locked/);
    const reversed = await call('reverse_' + kind + '_payment', { number, journal_entry: payment.journal_entry, date: '2026-02-01', reason: 'Incorrect amount' });
    assert.equal(reversed.outstanding, 1000);
    assert.equal(reversed.payments[0].reversal_date, '2026-02-01');
    await assert.rejects(() => call('reverse_' + kind + '_payment', { number, journal_entry: payment.journal_entry, date: '2026-02-02' }), /already/);
    const report = kind === 'invoice' ? 'receivables_ageing' : 'payables_ageing';
    assert.equal((await call(report, { as_of: '2026-01-31' })).totals.total, 700);
    assert.equal((await call(report, { as_of: '2026-02-01' })).totals.total, 1000);
    await call('update_org_settings', { lock_date: null });
  }
  assert.equal((await call('trial_balance', { as_of: '2026-02-01' })).balanced, true);
  console.log('Individual payment reversal passed.');
} finally {
  await db.close({ dropSchema: true });
}
