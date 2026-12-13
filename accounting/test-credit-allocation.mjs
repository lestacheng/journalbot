import assert from 'node:assert/strict';
import { openDb } from './db.js';
import { Ledger } from './ledger.js';
import { callTool } from './tools.js';

const db = await openDb(':memory:');
try {
  const ledger = new Ledger(db);
  const client = 'Credit allocation sample';
  const call = (tool, args = {}) => callTool(ledger, tool, { client, ...args });
  await call('create_client', { name: client, currency: 'HKD' });
  for (const [kind, party, docTool, issueTool, docKind, creditKind, account, report] of [
    ['sales', 'Buyer', 'draft_invoice', 'issue_invoice', 'invoice', 'sales', '4000', 'receivables_ageing'],
    ['purchase', 'Seller', 'draft_bill', 'issue_bill', 'bill', 'purchase', '5100', 'payables_ageing']
  ]) {
    const doc = kind === 'sales' ? 'INV-X' : 'BILL-X', cn = kind === 'sales' ? 'CN-X' : 'PCN-X';
    await call(docTool, { number: doc, [kind === 'sales' ? 'customer' : 'supplier']: party, date: '2026-02-01', lines: [{ account, description: 'Work', amount: 1000 }] });
    await call(issueTool, { number: doc });
    await call('draft_credit_note', { kind: creditKind, contact: party, number: cn, date: '2026-02-02', lines: [{ account, description: 'Credit', amount: 400 }] });
    await call('issue_credit_note', { kind: creditKind, number: cn });
    let aged = await call(report, { as_of: '2026-02-02' });
    assert.equal(aged.totals.total, 600); assert.equal(aged.agrees_with_ledger, true);
    assert.equal(aged[kind === 'sales' ? 'customers' : 'suppliers'][0].documents.find(d => d.type === 'credit_note').outstanding, -400);
    await assert.rejects(() => call('allocate_credit_note', { kind, number: cn, document: doc, amount: 401, date: '2026-02-03' }), /available/);
    await call('update_org_settings', { lock_date: '2026-02-03' });
    await assert.rejects(() => call('allocate_credit_note', { kind, number: cn, document: doc, amount: 250, date: '2026-02-03' }), /locked/);
    await call('update_org_settings', { lock_date: null });
    const a = await call('allocate_credit_note', { kind, number: cn, document: doc, amount: 250, date: '2026-02-03' });
    assert.equal((await call(kind === 'sales' ? 'get_invoice' : 'get_bill', { number: doc })).outstanding, 750);
    const contact = (await call('list_contacts')).find(c => c.name === party);
    assert.equal((await call('get_contact', { id: contact.id })).activity.invoices.find(d => d.number === doc).outstanding, 750);
    assert.equal((await call('list_credit_notes', { kind }))[0].available, 150);
    aged = await call(report, { as_of: '2026-02-03' }); assert.equal(aged.totals.total, 600); assert.equal(aged.agrees_with_ledger, true);
    assert.equal(aged[kind === 'sales' ? 'customers' : 'suppliers'][0].documents.find(d => d.type === 'credit_note').outstanding, -150);
    assert.equal((await call(report, { as_of: '2026-02-02' })).totals.total, 600);
    await assert.rejects(() => call('void_credit_note', { kind, number: cn, date: '2026-02-04' }), /Remove all allocations/);
    await assert.rejects(() => call(kind === 'sales' ? 'void_invoice' : 'void_bill', { number: doc, date: '2026-02-04' }), /Remove all credit allocations/);
    await assert.rejects(() => call(kind === 'sales' ? 'record_invoice_payment' : 'record_bill_payment', { number: doc, amount: 800, date: '2026-02-04' }), /more than/);
    await assert.rejects(() => call(kind === 'sales' ? 'record_invoice_payment' : 'record_bill_payment', { number: doc, amount: 10, date: '2026-02-02' }), /before a credit allocation/);
    await call('update_org_settings', { lock_date: '2026-02-04' });
    await assert.rejects(() => call('remove_credit_allocation', { id: a.id, date: '2026-02-04' }), /locked/);
    await call('update_org_settings', { lock_date: null });
    await assert.rejects(() => call('remove_credit_allocation', { id: a.id, date: '2026-02-02' }), /before/);
    await call('remove_credit_allocation', { id: a.id, date: '2026-02-05' });
    assert.equal((await call(kind === 'sales' ? 'get_invoice' : 'get_bill', { number: doc })).outstanding, 1000);
    assert.equal((await call('list_credit_notes', { kind }))[0].available, 400);
    assert.equal((await call(report, { as_of: '2026-02-03' }))[kind === 'sales' ? 'customers' : 'suppliers'][0].documents.find(d => d.type === 'credit_note').outstanding, -150);
    assert.equal((await call(report, { as_of: '2026-02-05' }))[kind === 'sales' ? 'customers' : 'suppliers'][0].documents.find(d => d.type === 'credit_note').outstanding, -400);
    await call('void_credit_note', { kind, number: cn, date: '2026-02-06' });
    assert.equal((await call(report, { as_of: '2026-02-05' })).totals.total, 600);
    aged = await call(report, { as_of: '2026-02-06' }); assert.equal(aged.totals.total, 1000); assert.equal(aged.agrees_with_ledger, true);
  }
  await call('draft_invoice', { number: 'OTHER', customer: 'Other Buyer', date: '2026-02-01', lines: [{ account: '4000', amount: 100 }] });
  await call('issue_invoice', { number: 'OTHER' });
  await call('draft_credit_note', { kind: 'sales', number: 'UNALLOCATED', contact: 'Buyer', date: '2026-02-01', lines: [{ account: '4000', amount: 150 }] });
  await call('issue_credit_note', { kind: 'sales', number: 'UNALLOCATED' });
  await assert.rejects(() => call('allocate_credit_note', { kind: 'sales', number: 'UNALLOCATED', document: 'OTHER', amount: 20, date: '2026-02-02' }), /same contact/);
  const creditOnly = await call('receivables_ageing', { as_of: '2026-02-02' });
  assert.equal(creditOnly.customers.find(c => c.customer === 'Buyer').documents.find(d => d.number === 'UNALLOCATED').outstanding, -150);
  assert.equal(creditOnly.agrees_with_ledger, true);
  await call('draft_invoice', { number: 'SECOND', customer: 'Buyer', date: '2026-02-01', lines: [{ account: '4000', amount: 100 }] });
  await call('issue_invoice', { number: 'SECOND' });
  await call('allocate_credit_note', { kind: 'sales', number: 'UNALLOCATED', document: 'INV-X', amount: 80, date: '2026-02-07' });
  await call('allocate_credit_note', { kind: 'sales', number: 'UNALLOCATED', document: 'SECOND', amount: 70, date: '2026-02-07' });
  assert.equal((await call('list_credit_notes', { kind: 'sales' })).find(n => n.number === 'UNALLOCATED').available, 0);
  assert.equal((await call('get_invoice', { number: 'SECOND' })).outstanding, 30);
  assert.equal((await call('receivables_ageing', { as_of: '2026-02-07' })).agrees_with_ledger, true);
  await call('record_invoice_payment', { number: 'SECOND', amount: 20, date: '2026-02-08', bank_account: '1010' });
  assert.equal((await call('get_invoice', { number: 'SECOND' })).outstanding, 10);
  assert.equal((await call('receivables_ageing', { as_of: '2026-02-08' })).agrees_with_ledger, true);
  console.log('Credit allocations and ageing passed.');
} finally {
  await db.close({ dropSchema: true });
}
