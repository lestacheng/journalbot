import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { openDb } from './db.js';
import { Ledger } from './ledger.js';
import { callTool } from './tools.js';

const root = process.env.JOURNALBOT_WALKTHROUGH_DIR || mkdtempSync(join(tmpdir(), 'journalbot-month-end-'));
const keep = !!process.env.JOURNALBOT_WALKTHROUGH_DIR;
const data = join(root, 'data'), backup = join(root, 'backup'), restored = join(root, 'restore');
mkdirSync(join(data, 'client-files'), { recursive: true });
const schema = `test_circlek_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
let db = await openDb({ schema });
let restoredDb = null;
const ledger = new Ledger(db), client = 'Circle K (fictional pilot)';
const call = (tool, args = {}) => callTool(ledger, tool, { client, ...args });
const end = { as_of: '2026-01-28' };
const reports = async () => ({
  ar: await call('receivables_ageing', end),
  ap: await call('payables_ageing', end),
  tb: await call('trial_balance', end),
  bs: await call('balance_sheet', end),
  pl: await call('profit_and_loss', { from: '2026-01-01', to: '2026-01-28' }),
  bank: await call('bank_reconciliation', { bank_account: '1010', ...end, statement_closing_balance: 10300 }),
});
try {
  const org = await call('create_client', { name: client, currency: 'HKD' });
  const fileId = randomUUID(), bytes = 'Month-end sample receipt';
  writeFileSync(join(data, 'client-files', fileId), bytes);
  await db.run('INSERT INTO client_files(id,client_id,name,mime,size,source) VALUES(?,?,?,?,?,?)', fileId, org.id, 'receipt.txt', 'text/plain', Buffer.byteLength(bytes), 'portal');
  await call('draft_invoice', { number: 'OPEN-INV', customer: 'Opening customer', date: '2025-12-30', lines: [{ account: '4000', description: 'Opening receivable', amount: 2000 }] });
  await call('issue_invoice', { number: 'OPEN-INV' });
  await call('draft_bill', { number: 'OPEN-BILL', supplier: 'Opening supplier', date: '2025-12-30', lines: [{ account: '5100', description: 'Opening payable', amount: 1000 }] });
  await call('issue_bill', { number: 'OPEN-BILL' });
  const entry = await call('draft_journal_entry', { date: '2025-12-31', memo: 'Opening conversion', lines: [{ account: '1010', debit: 10000 }, { account: '4000', debit: 2000 }, { account: '5100', credit: 1000 }, { account: '3000', credit: 11000 }] });
  await call('post_journal_entry', { entry_no: entry.entry_no });
  const opening = { as_of: '2026-01-01' };
  assert.equal((await call('trial_balance', opening)).balanced, true);
  assert.equal((await call('receivables_ageing', opening)).totals.total, 2000);
  assert.equal((await call('payables_ageing', opening)).totals.total, 1000);
  assert.equal((await call('balance_sheet', opening)).total_assets, 12000);
  await call('draft_invoice', { number: 'INV-MONTH', customer: 'Harbour Customer', date: '2026-01-01', lines: [{ account: '4000', description: 'Services', amount: 2000 }] });
  await call('issue_invoice', { number: 'INV-MONTH' });
  await call('draft_bill', { number: 'BILL-MONTH', supplier: 'Harbour Supplier', date: '2026-01-02', lines: [{ account: '5100', description: 'Rent', amount: 1000 }] });
  await call('issue_bill', { number: 'BILL-MONTH' });
  await call('record_invoice_payment', { number: 'INV-MONTH', date: '2026-01-10', amount: 600, bank_account: '1010' });
  await call('record_bill_payment', { number: 'BILL-MONTH', date: '2026-01-11', amount: 300, bank_account: '1010' });
  for (const [kind, contact, number, account, amount] of [['sales', 'Harbour Customer', 'CN-MONTH', '4000', 500], ['purchase', 'Harbour Supplier', 'PCN-MONTH', '5100', 200]]) {
    await call('draft_credit_note', { kind, contact, number, date: '2026-01-12', lines: [{ account, description: 'Adjustment', amount }] });
    await call('issue_credit_note', { kind, number });
  }
  const salesAllocation = await call('allocate_credit_note', { kind: 'sales', number: 'CN-MONTH', document: 'INV-MONTH', amount: 300, date: '2026-01-13' });
  await call('allocate_credit_note', { kind: 'purchase', number: 'PCN-MONTH', document: 'BILL-MONTH', amount: 150, date: '2026-01-13' });
  const pasted = 'Date,Description,Money in,Money out\n2026-01-01,Opening,10000,0\n2026-01-10,Customer,600,0\n2026-01-11,Supplier,0,300';
  assert.equal((await call('add_bank_statement_lines', { bank_account: '1010', pasted })).added, 3);
  assert.equal((await call('auto_match_bank_statement', { bank_account: '1010', ...end })).matched, 3);
  const before = await reports();
  assert.equal(before.ar.totals.total, 2900); assert.equal(before.ap.totals.total, 1500);
  assert.equal(before.ar.agrees_with_ledger, true); assert.equal(before.ap.agrees_with_ledger, true);
  assert.equal(before.bank.reconciles, true); assert.equal(before.bank.balance_per_books, 10300);
  assert.equal(before.tb.balanced, true); assert.equal(before.bs.balanced, true); assert.equal(before.bs.total_assets, 13200); assert.equal(before.pl.net_profit, 700);
  assert.equal((await call('get_invoice', { number: 'INV-MONTH' })).outstanding, 1100);
  assert.equal((await call('get_bill', { number: 'BILL-MONTH' })).outstanding, 550);
  await call('update_org_settings', { lock_date: '2026-01-28' });
  await assert.rejects(() => call('remove_credit_allocation', { id: salesAllocation.id, date: '2026-01-28' }), /locked/);
  await call('remove_credit_allocation', { id: salesAllocation.id, date: '2026-02-01' });
  const afterRemoval = await call('receivables_ageing', { as_of: '2026-02-01' });
  assert.equal(afterRemoval.totals.total, 2900); assert.equal(afterRemoval.agrees_with_ledger, true);
  assert.equal(afterRemoval.customers.find(c => c.documents.some(d => d.number === 'INV-MONTH')).documents.find(d => d.number === 'INV-MONTH').outstanding, 1400);
  assert.equal(afterRemoval.customers.find(c => c.documents.some(d => d.number === 'CN-MONTH')).documents.find(d => d.number === 'CN-MONTH').outstanding, -500);
  await call('void_credit_note', { kind: 'sales', number: 'CN-MONTH', date: '2026-02-02', reason: 'Correct next month' });
  assert.deepEqual(await reports(), before);
  assert.equal((await call('receivables_ageing', { as_of: '2026-02-02' })).totals.total, 3400);
  assert.equal((await call('receivables_ageing', { as_of: '2026-02-02' })).agrees_with_ledger, true);
  const expectedAllocationRows = await db.all('SELECT credit_note_id,document_id,amount,allocation_date,removal_date FROM credit_allocations ORDER BY id');
  await db.close();
  db = null;

  const backupScript = join(dirname(fileURLToPath(import.meta.url)), 'backup.mjs');
  execFileSync(process.execPath, [backupScript, 'create', data, backup, '--schema', schema], { stdio: 'pipe' });
  execFileSync(process.execPath, [backupScript, 'restore', backup, restored, '--schema', schema], { stdio: 'pipe' });
  restoredDb = await openDb({ schema });
  const restoredLedger = new Ledger(restoredDb);
  assert.deepEqual(await restoredDb.all('SELECT credit_note_id,document_id,amount,allocation_date,removal_date FROM credit_allocations ORDER BY id'), expectedAllocationRows);
  assert.deepEqual(await callTool(restoredLedger, 'receivables_ageing', { client, ...end }), before.ar);
  assert.deepEqual(await callTool(restoredLedger, 'payables_ageing', { client, ...end }), before.ap);
  assert.equal(readFileSync(join(restored, 'client-files', fileId), 'utf8'), bytes);
  console.log(JSON.stringify({ result: 'Month-end walkthrough passed', sample: keep ? data : undefined, bank: before.bank.balance_per_books, receivables: before.ar.totals.total, payables: before.ap.totals.total, net_profit: before.pl.net_profit }));
} finally {
  if (db) await db.close({ dropSchema: true }).catch(() => {});
  if (restoredDb) {
    await restoredDb.close({ dropSchema: true }).catch(() => {});
  } else {
    try {
      const cleanup = await openDb({ schema });
      await cleanup.close({ dropSchema: true });
    } catch {}
  }
  if (!keep) rmSync(root, { recursive: true, force: true });
}
