import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from './db.js';
import { Ledger } from './ledger.js';
import { callTool } from './tools.js';
import { openWhatsappStore } from '../whatsapp/store.js';
import { routeInbound } from '../whatsapp/router.js';

const dir = mkdtempSync(join(tmpdir(), 'jb-quickwins-'));
const db = await openDb(':memory:');
try {
  // 1. PostgreSQL schema check: action_audit_log table exists in information_schema.tables
  const tbl = await db.get(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() AND table_name = 'action_audit_log'"
  );
  assert.equal(tbl?.table_name, 'action_audit_log', 'action_audit_log table should exist in PostgreSQL schema');

  const ledger = new Ledger(db);
  const client = 'QuickWin CPA Client';
  const call = (name, args = {}) => callTool(ledger, name, { client, ...args });
  await call('create_client', { name: client });

  // 2. Bills can post to asset and liability accounts (e.g., Fixed Assets 1500, Accrued 2100)
  await call('draft_bill', {
    number: 'BILL-FA-1',
    supplier: 'Apple HK',
    date: '2026-01-10',
    lines: [
      { account: '1500', description: 'MacBook Pro', amount: 15000 },
      { account: '2100', description: 'Accrued setup', amount: 500 },
    ],
  });
  const issuedBill = await call('issue_bill', { number: 'BILL-FA-1' });
  assert.equal(issuedBill.status, 'issued');
  assert.equal(issuedBill.total, 15500);

  // Bills still reject income/equity accounts
  await assert.rejects(() => call('draft_bill', {
    number: 'BILL-BAD',
    supplier: 'Apple HK',
    date: '2026-01-10',
    lines: [{ account: '4000', description: 'Invalid income on bill', amount: 100 }],
  }), /must use expense or asset or liability accounts/);

  // 3. Lock-date enforcement on bank reconciliation & depreciation rollback
  const draft = await call('draft_journal_entry', {
    date: '2026-01-01',
    lines: [{ account: '1010', debit: 20000 }, { account: '3000', credit: 20000 }],
  });
  await call('post_journal_entry', { entry_no: draft.entry_no });

  // 4. DB-level PostgreSQL immutability trigger rejects mutating a posted journal entry
  await assert.rejects(
    () => db.run("UPDATE journal_entries SET date = '2026-01-02' WHERE entry_no = ?", draft.entry_no),
    /immutable/
  );

  const stmtRes = await call('add_bank_statement_lines', {
    bank_account: '1010',
    lines: [{ date: '2026-01-01', amount: 20000, description: 'Capital' }],
  });
  const lineId = stmtRes.statement_lines[0].id;
  await call('match_bank_statement_line', { bank_account: '1010', statement_line: lineId, journal_entry: draft.entry_no });

  const asset = await call('add_fixed_asset', { name: 'Laptop', purchase_date: '2026-01-01', purchase_price: 1200, useful_life_years: 1 });
  await call('register_fixed_asset', { id: asset.id });
  const dep = await call('run_depreciation', { period_end: '2026-01-31' });

  // Lock January
  await call('update_org_settings', { lock_date: '2026-01-31' });

  // Bank rec & depreciation rollback must respect lock_date
  await assert.rejects(() => call('add_bank_statement_lines', {
    bank_account: '1010',
    lines: [{ date: '2026-01-15', amount: 100, description: 'Locked line' }],
  }), /locked/);
  await assert.rejects(() => call('unmatch_bank_statement_line', {
    bank_account: '1010',
    statement_line: lineId,
  }), /locked/);
  await assert.rejects(() => call('rollback_depreciation', { run_id: dep.run_id }), /locked/);

  // 5. Section 1 bug-fix regressions on a fresh client
  const c2 = 'Section 1 Regression Co';
  const call2 = (name, args = {}) => callTool(ledger, name, { client: c2, ...args });
  await call2('create_client', { name: c2 });

  // 5a. Bank rec fee deduction on money_in receipt (1000 receipt - 20 fee = 980 statement line)
  const cap = await call2('draft_journal_entry', {
    date: '2026-02-01',
    lines: [{ account: '1010', debit: 1000 }, { account: '3000', credit: 1000 }],
  });
  await call2('post_journal_entry', { entry_no: cap.entry_no });
  const stmt980 = (await call2('add_bank_statement_lines', {
    bank_account: '1010',
    lines: [{ date: '2026-02-01', amount: 980, description: 'Net receipt after 20 fee' }],
  })).statement_lines[0];
  const matchedFee = await call2('reconcile_find_and_match', {
    bank_account: '1010',
    statement_line: stmt980.id,
    matches: [{ journal_entry: cap.entry_no, amount: 1000 }],
    adjustments: [{ amount: 20, side: 'fee', account: '5500', description: 'Bank wire fee' }],
  });
  assert.equal(matchedFee.fully_reconciled, true);
  assert.equal(matchedFee.allocated, 980);

  // 5b. Bank rec opening_statement_balance
  const recWithOpening = await call2('bank_reconciliation', {
    bank_account: '1010',
    as_of: '2026-02-28',
    opening_statement_balance: 5000,
    statement_closing_balance: 5980,
  });
  assert.equal(recWithOpening.opening_statement_balance, 5000);
  assert.equal(recWithOpening.balance_per_bank_statement, 5980);
  assert.equal(recWithOpening.recorded_statement_lines_equal_closing_balance, true);

  // 5c. Archived account still allows reversing historical posted entries
  await call2('add_account', { code: '5990', name: 'Legacy Expense', type: 'expense' });
  const hist = await call2('draft_journal_entry', {
    date: '2026-02-05',
    lines: [{ account: '5990', debit: 100 }, { account: '1010', credit: 100 }],
  });
  await call2('post_journal_entry', { entry_no: hist.entry_no });
  await call2('archive_account', { code: '5990' });
  await assert.rejects(() => call2('draft_journal_entry', {
    date: '2026-02-06',
    lines: [{ account: '5990', debit: 50 }, { account: '1010', credit: 50 }],
  }), /inactive/);
  const revHist = await call2('reverse_journal_entry', { entry_no: hist.entry_no, date: '2026-02-06' });
  assert.equal(revHist.status, 'posted');

  // 5d. Declining-balance depreciation actually computes diminishing value
  const dbAsset = await call2('add_fixed_asset', {
    name: 'Server Rack',
    purchase_date: '2026-01-01',
    purchase_price: 12000,
    useful_life_years: 5,
    method: 'declining_balance',
  });
  await call2('register_fixed_asset', { id: dbAsset.id });
  const depPreview = await call2('preview_depreciation', { period_end: '2026-02-28' });
  const depLine = depPreview.lines.find((l) => l.asset_id === dbAsset.id);
  // Month 1: floor(1200000 * 0.2 / 12) = 20000 cents ($200.00)
  // Month 2: floor(1180000 * 0.2 / 12) = 19666 cents ($196.66) => total $396.66
  assert.equal(depLine.amount_cents, 39666);

  // 5e. Voiding an invoice whose payment is bank-matched must be blocked until unmatched
  await call2('draft_invoice', {
    number: 'INV-MATCH-1',
    customer: 'Client A',
    date: '2026-02-10',
    lines: [{ account: '4000', description: 'Advisory', amount: 500 }],
  });
  await call2('issue_invoice', { number: 'INV-MATCH-1' });
  const invPay = await call2('record_invoice_payment', {
    number: 'INV-MATCH-1',
    date: '2026-02-12',
    amount: 500,
    bank_account: '1010',
  });
  const stmt500 = (await call2('add_bank_statement_lines', {
    bank_account: '1010',
    lines: [{ date: '2026-02-12', amount: 500, description: 'INV-MATCH-1 receipt' }],
  })).statement_lines[0];
  await call2('match_bank_statement_line', {
    bank_account: '1010',
    statement_line: stmt500.id,
    journal_entry: invPay.payment_journal_entry.entry_no,
  });
  await assert.rejects(() => call2('void_invoice', { number: 'INV-MATCH-1', date: '2026-02-15' }), /Unmatch the bank statement/);

  // 6. WhatsApp allowlist enforcement & session revocation on removeAllowed
  const waStore = openWhatsappStore(join(dir, 'wa.json'));
  waStore.setAccessPassword('SuperSecretPass123');
  waStore.addAllowed('85291234567');
  assert.equal(waStore.verifyAccess('85291234567', 'SuperSecretPass123'), 'ok');
  assert.equal(waStore.isVerified('85291234567'), true);

  // Unknown phone MUST be ignored even though store.isVerified is a function
  const blocked = routeInbound(waStore, {
    key: { remoteJid: '85299998888@s.whatsapp.net', fromMe: false },
    message: { conversation: 'hello' },
  });
  assert.equal(blocked.action, 'ignore');
  assert.equal(blocked.reason, 'not-allowed');

  // Allowed phone passes through
  const allowed = routeInbound(waStore, {
    key: { remoteJid: '85291234567@s.whatsapp.net', fromMe: false },
    message: { conversation: 'hello' },
  });
  assert.equal(allowed.action, 'chat');

  // Removing phone revokes verified session and blocks subsequent messages
  waStore.removeAllowed('85291234567');
  assert.equal(waStore.isVerified('85291234567'), false);
  const afterRemove = routeInbound(waStore, {
    key: { remoteJid: '85291234567@s.whatsapp.net', fromMe: false },
    message: { conversation: 'hello again' },
  });
  assert.equal(afterRemove.action, 'ignore');

  console.log('Audit quick-wins regression tests passed.');
} finally {
  await db.close({ dropSchema: true });
  rmSync(dir, { recursive: true, force: true });
}
