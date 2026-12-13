import assert from 'node:assert/strict';
import { openDb } from './db.js';
import { Ledger } from './ledger.js';
import { callTool } from './tools.js';

const db = await openDb(':memory:');
try {
  const ledger = new Ledger(db);
  const client = 'Credit correction test';
  const call = (name, args = {}) => callTool(ledger, name, { client, ...args });
  await call('create_client', { name: client, currency: 'HKD' });
  await call('add_contact', { name: 'Customer', type: 'customer' });
  await call('add_contact', { name: 'Supplier', type: 'supplier' });
  for (const [kind, contact, account, number] of [['sales', 'Customer', '4000', 'CN-1'], ['purchase', 'Supplier', '5100', 'PCN-1']]) {
    await call('draft_credit_note', { kind, contact, number, date: '2026-01-10', lines: [{ account, description: 'Adjustment', amount: 100 }] });
    const issued = await call('issue_credit_note', { kind, number });
    const before = await call('trial_balance', { as_of: '2026-01-31' });
    assert.ok(issued.journal_entry);
    await assert.rejects(() => call('reverse_journal_entry', { entry_no: issued.journal_entry }), /credit note/);
    await assert.rejects(() => call('void_credit_note', { kind, number, date: '2026-01-09' }), /before/);
    await call('update_org_settings', { lock_date: '2026-01-31' });
    await assert.rejects(() => call('void_credit_note', { kind, number, date: '2026-01-31' }), /locked/);
    assert.equal((await call('list_credit_notes', { kind })).find(c => c.number === number).status, 'issued');
    const result = await call('void_credit_note', { kind, number, date: '2026-02-01', reason: 'Incorrect amount' });
    assert.equal(result.status, 'void'); assert.equal(result.void_date, '2026-02-01'); assert.equal(result.void_reason, 'Incorrect amount');
    assert.ok(result.void_journal_entry); assert.equal((await call('get_journal_entry', { entry_no: result.void_journal_entry })).reverses_entry, issued.journal_entry);
    assert.deepEqual(await call('trial_balance', { as_of: '2026-01-31' }), before);
    await assert.rejects(() => call('void_credit_note', { kind, number, date: '2026-02-01' }), /already void/);
    await call('update_org_settings', { lock_date: null });
  }
  assert.equal((await call('trial_balance', { as_of: '2026-02-01' })).rows.length, 0);
  await call('draft_credit_note', { kind: 'sales', contact: 'Customer', number: 'CN-DRAFT', date: '2026-02-01', lines: [{ account: '4000', amount: 20 }] });
  const draft = await call('void_credit_note', { kind: 'sales', number: 'CN-DRAFT', date: '2026-02-01' });
  assert.equal(draft.status, 'void'); assert.equal(draft.void_journal_entry, null);
  console.log('Credit note corrections passed.');
} finally {
  await db.close({ dropSchema: true });
}
