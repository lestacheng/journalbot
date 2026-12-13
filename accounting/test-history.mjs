import assert from 'node:assert/strict';
import { openDb } from './db.js';
import { Ledger } from './ledger.js';
import { callTool } from './tools.js';

const db = await openDb(':memory:');
try {
  const ledger = new Ledger(db);
  const client = 'History Co';
  const call = (name, args = {}) => callTool(ledger, name, { client, ...args });
  await call('create_client', { name: client });
  await call('draft_invoice', { number: 'I1', customer: 'Buyer', date: '2026-01-01', lines: [{ account: '4000', description: 'Services', amount: 1000 }] });
  await call('issue_invoice', { number: 'I1' });
  await call('record_invoice_payment', { number: 'I1', date: '2026-01-10', amount: 400 });
  const issued = await call('get_invoice', { number: 'I1' });
  await assert.rejects(() => call('reverse_journal_entry', { entry_no: issued.journal_entry }), /invoice or bill/);
  await assert.rejects(() => call('reverse_journal_entry', { entry_no: issued.payments[0].journal_entry }), /invoice or bill/);
  await call('void_invoice', { number: 'I1', date: '2026-02-01' });
  const voided = await call('get_invoice', { number: 'I1' });
  assert.equal(voided.void_date, '2026-02-01');
  assert.ok(voided.void_journal_entry);
  assert.equal(voided.payments[0].reversal_date, '2026-02-01');
  assert.ok(voided.payments[0].reversal_entry);
  const january = await call('receivables_ageing', { as_of: '2026-01-31' });
  assert.equal(january.totals.days_1_30, 600);
  assert.equal(january.agrees_with_ledger, true);
  assert.equal((await call('list_contacts', { as_of: '2026-01-31' }))[0].they_owe, 600);
  const february = await call('receivables_ageing', { as_of: '2026-02-28' });
  assert.equal(february.agrees_with_ledger, true);
  assert.equal(february.customers.length, 0);
  assert.equal((await call('list_contacts', { as_of: '2026-02-28' }))[0].they_owe, 0);
  await call('draft_invoice', { number: 'T1', customer: 'Tax Buyer', date: '2026-02-10', tax_mode: 'exclusive', lines: [{ account: '4000', description: 'Taxed', amount: 100, tax_amount: 10 }] });
  await call('issue_invoice', { number: 'T1' });
  assert.equal((await call('list_contacts', { as_of: '2026-01-31' })).find(c => c.name === 'Tax Buyer').they_owe, 0);
  assert.equal((await call('list_contacts', { as_of: '2026-02-28' })).find(c => c.name === 'Tax Buyer').they_owe, 110);
  await call('draft_credit_note', { kind: 'sales', contact: 'Buyer', number: 'CN-TEST', date: '2026-03-01', lines: [{ account: '4000', description: 'Credit', amount: 20 }] });
  await call('issue_credit_note', { kind: 'sales', number: 'CN-TEST' });
  const creditEntry = (await ledger.db.get('SELECT e.entry_no FROM credit_notes c JOIN journal_entries e ON e.id=c.journal_entry_id WHERE c.number=?', 'CN-TEST')).entry_no;
  await assert.rejects(() => call('reverse_journal_entry', { entry_no: creditEntry }), /credit note/);
  console.log('Historical ageing and customer balances passed.');
} finally {
  await db.close({ dropSchema: true });
}
