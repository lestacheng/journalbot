import assert from 'node:assert/strict';
import { openDb } from './db.js';
import { Ledger } from './ledger.js';
import { callTool } from './tools.js';

const db = await openDb(':memory:');
try {
  const ledger = new Ledger(db);

  // ============================================================
  // PART A: Server-Side GST/VAT Engine (UK/AU/SG/EU + Cash Basis)
  // ============================================================
  const taxClient = 'UK & AU Tax Co';
  const tcall = (name, args = {}) => callTool(ledger, name, { client: taxClient, ...args });
  await tcall('create_client', { name: taxClient, currency: 'GBP' });
  await tcall('update_tax_settings', { tax_basis: 'accrual', sales_amounts_are: 'exclusive', purchase_amounts_are: 'exclusive' });

  const vat20 = await tcall('add_tax_rate', {
    name: 'UK Standard VAT 20%',
    components: [{ name: 'VAT', rate: 20, is_compound: false, non_recoverable: false }],
  });
  const gst10 = await tcall('add_tax_rate', {
    name: 'AU GST 10%',
    components: [{ name: 'GST', rate: 10, is_compound: false, non_recoverable: false }],
  });
  const nonRecov20 = await tcall('add_tax_rate', {
    name: 'Non-Recoverable VAT 20%',
    components: [{ name: 'VAT (Non-Recov)', rate: 20, is_compound: false, non_recoverable: true }],
  });

  // 1. Server-side exclusive tax calculation (1000 + 20% = 1200)
  const invExcl = await tcall('draft_invoice', {
    number: 'INV-VAT-1',
    customer: 'London Buyer',
    date: '2025-12-15',
    tax_mode: 'exclusive',
    lines: [{ account: '4000', description: 'Consulting', amount: 1000, tax_rate_id: vat20.id }],
  });
  assert.equal(invExcl.subtotal, 1000);
  assert.equal(invExcl.tax_total, 200);
  assert.equal(invExcl.total, 1200);
  await tcall('issue_invoice', { number: 'INV-VAT-1' });

  // 2. Server-side inclusive tax calculation (1100 incl 10% => 1000 net + 100 tax)
  const invIncl = await tcall('draft_invoice', {
    number: 'INV-GST-1',
    customer: 'Sydney Buyer',
    date: '2026-01-10',
    tax_mode: 'inclusive',
    lines: [{ account: '4000', description: 'Advisory', amount: 1100, tax_rate_id: gst10.id }],
  });
  assert.equal(invIncl.subtotal, 1000);
  assert.equal(invIncl.tax_total, 100);
  assert.equal(invIncl.total, 1100);
  await tcall('issue_invoice', { number: 'INV-GST-1' });

  // 3. Non-recoverable input tax on bill (500 + 100 non-recoverable => Dr 5300 Expense 600, 0 to 2310!)
  const billNonRecov = await tcall('draft_bill', {
    number: 'BILL-NR-1',
    supplier: 'Client Entertainment Venue',
    date: '2026-01-12',
    tax_mode: 'exclusive',
    lines: [{ account: '5300', description: 'Client dinner', amount: 500, tax_rate_id: nonRecov20.id }],
  });
  assert.equal(billNonRecov.subtotal, 500);
  assert.equal(billNonRecov.tax_total, 100);
  assert.equal(billNonRecov.total, 600);
  const issuedBillNR = await tcall('issue_bill', { number: 'BILL-NR-1' });
  const nrExpLine = issuedBillNR.journal_entry_detail.lines.find((l) => l.account.startsWith('5300'));
  const nrTaxLine = issuedBillNR.journal_entry_detail.lines.find((l) => l.account.startsWith('2310'));
  assert.equal(nrExpLine.debit, 600, 'Non-recoverable input tax must be expensed to 5300');
  assert.equal(nrTaxLine, undefined, 'Non-recoverable input tax must not debit 2310');

  // 4. Credit note with tax reduces sales tax in GL and sales_tax_summary
  const cnTax = await tcall('draft_credit_note', {
    kind: 'sales',
    contact: 'London Buyer',
    number: 'CN-VAT-1',
    date: '2026-01-15',
    tax_mode: 'exclusive',
    lines: [{ account: '4000', description: 'Partial credit', amount: 500, tax_rate_id: vat20.id }],
  });
  assert.equal(cnTax.subtotal, 500);
  assert.equal(cnTax.tax_total, 100);
  assert.equal(cnTax.total, 600);
  await tcall('issue_credit_note', { kind: 'sales', number: 'CN-VAT-1' });

  const janAccrual = await tcall('sales_tax_summary', { from: '2026-01-01', to: '2026-01-31', basis: 'accrual' });
  // Jan accrual: INV-GST-1 (+100) + CN-VAT-1 (-100) => sales_tax = 0
  assert.equal(janAccrual.sales_tax, 0);

  // 5. Cash-basis GST/VAT: Dec 2025 invoice (1200 gross, 200 VAT) paid 50% in Jan 2026 and 50% in Feb 2026
  await tcall('record_invoice_payment', { number: 'INV-VAT-1', date: '2026-01-20', amount: 600, bank_account: '1010' });
  const payFeb = await tcall('record_invoice_payment', { number: 'INV-VAT-1', date: '2026-02-15', amount: 600, bank_account: '1010' });

  // Cash basis for Jan 2026: 50% of Dec invoice (+100 VAT) + Jan credit note (-100 VAT) => net sales_tax = 0
  const janCash = await tcall('sales_tax_summary', { from: '2026-01-01', to: '2026-01-31', basis: 'cash' });
  assert.equal(janCash.sales_tax, 0);

  // Cash basis for Feb 2026: 50% of Dec invoice (+100 VAT)
  const febCashBeforeRev = await tcall('sales_tax_summary', { from: '2026-02-01', to: '2026-02-28', basis: 'cash' });
  assert.equal(febCashBeforeRev.sales_tax, 100);

  // Reversing Feb payment removes it from Feb cash-basis VAT
  await tcall('reverse_invoice_payment', {
    number: 'INV-VAT-1',
    journal_entry: payFeb.payment_journal_entry.entry_no,
    date: '2026-02-16',
    reason: 'Bounced cheque',
  });
  const febCashAfterRev = await tcall('sales_tax_summary', { from: '2026-02-01', to: '2026-02-28', basis: 'cash' });
  assert.equal(febCashAfterRev.sales_tax, 0);

  assert.equal((await tcall('trial_balance', { as_of: '2026-02-28' })).balanced, true);
  assert.equal((await tcall('balance_sheet', { as_of: '2026-02-28' })).balanced, true);

  // ============================================================
  // PART B: Multi-Currency / FX Engine + Realized & Unrealized FX
  // ============================================================
  const fxClient = 'Global FX Trading HK Ltd';
  const fcall = (name, args = {}) => callTool(ledger, name, { client: fxClient, ...args });
  await fcall('create_client', { name: fxClient, currency: 'HKD' });

  // Seed opening cash
  const seed = await fcall('draft_journal_entry', {
    date: '2026-01-01',
    lines: [{ account: '1010', debit: 50000 }, { account: '3000', credit: 50000 }],
  });
  await fcall('post_journal_entry', { entry_no: seed.entry_no });

  // 1. Dated FX rates
  await fcall('set_fx_rate', { currency: 'USD', date: '2026-01-01', rate: 7.80 });
  await fcall('set_fx_rate', { currency: 'USD', date: '2026-01-20', rate: 7.85 });
  assert.equal((await fcall('get_fx_rate', { currency: 'USD', date: '2026-01-10' })).rate, 7.80);
  assert.equal((await fcall('get_fx_rate', { currency: 'USD', date: '2026-01-25' })).rate, 7.85);

  // 2. Foreign-currency Invoice (USD 1,000 @ 7.80 = HKD 7,800) settled @ 7.85 (HKD 7,850) => +50 FX gain
  const fxInv = await fcall('draft_invoice', {
    number: 'INV-USD-1',
    customer: 'US Client Inc',
    date: '2026-01-10',
    currency: 'USD',
    lines: [{ account: '4000', description: 'Export consulting', amount: 1000 }],
  });
  assert.equal(fxInv.document_currency, 'USD');
  assert.equal(fxInv.fx_rate, 7.80);
  assert.equal(fxInv.foreign_total, 1000);
  assert.equal(fxInv.total, 7800);
  await fcall('issue_invoice', { number: 'INV-USD-1' });

  const fxPay = await fcall('record_invoice_payment', {
    number: 'INV-USD-1',
    date: '2026-01-20',
    foreign_amount: 1000,
    bank_account: '1010',
  });
  assert.equal(fxPay.outstanding, 0);
  assert.equal(fxPay.realized_fx_gain_loss, 50);

  // 3. Foreign-currency Bill (USD 500 @ 7.80 = HKD 3,900) settled @ 7.85 (HKD 3,925) => -25 FX loss
  await fcall('draft_bill', {
    number: 'BILL-USD-1',
    supplier: 'US Cloud Vendor',
    date: '2026-01-10',
    currency: 'USD',
    lines: [{ account: '5300', description: 'Cloud hosting', amount: 500 }],
  });
  await fcall('issue_bill', { number: 'BILL-USD-1' });
  const fxBillPay = await fcall('record_bill_payment', {
    number: 'BILL-USD-1',
    date: '2026-01-20',
    foreign_amount: 500,
    bank_account: '1010',
  });
  assert.equal(fxBillPay.outstanding, 0);
  assert.equal(fxBillPay.realized_fx_gain_loss, -25);

  // 4. Period-End Unrealized FX Revaluation on open USD 2,000 invoice (@ 7.80 -> closing @ 7.90 = +200 unrealized gain)
  await fcall('draft_invoice', {
    number: 'INV-USD-2',
    customer: 'US Client Inc',
    date: '2026-01-15',
    currency: 'USD',
    lines: [{ account: '4000', description: 'Retainer', amount: 2000 }],
  });
  await fcall('issue_invoice', { number: 'INV-USD-2' });

  const preview = await fcall('revalue_foreign_currency', { as_of: '2026-01-31', rates: { USD: 7.90 }, post: false });
  assert.equal(preview.posted, false);
  assert.equal(preview.items.length, 1);
  assert.equal(preview.total_unrealized_gain_loss, 200);

  const reval = await fcall('revalue_foreign_currency', {
    as_of: '2026-01-31',
    rates: { USD: 7.90 },
    post: true,
    auto_reverse_date: '2026-02-01',
  });
  assert.equal(reval.posted, true);
  assert.equal(reval.total_unrealized_gain_loss, 200);
  assert.equal(reval.journal_entry.status, 'posted');

  // Final integrity check
  assert.equal((await fcall('trial_balance', { as_of: '2026-01-31' })).balanced, true);
  assert.equal((await fcall('balance_sheet', { as_of: '2026-01-31' })).balanced, true);
  const plFx = await fcall('profit_and_loss', { from: '2026-01-01', to: '2026-01-31' });
  // Realized gain (50) + Unrealized gain (200) = 250 in 4910; Realized loss (25) in 5910
  assert.equal(plFx.income.find((r) => r.code === '4910')?.amount, 250);
  assert.equal(plFx.expenses.find((r) => r.code === '5910')?.amount, 25);

  console.log('Multi-currency FX and server-side GST/VAT tests passed.');
} finally {
  await db.close({ dropSchema: true });
}
