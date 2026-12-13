import assert from 'node:assert/strict';
import {openDb} from './db.js';
import {Ledger} from './ledger.js';
import {callTool} from './tools.js';

const ledger = new Ledger(openDb(':memory:'));
const client = 'Circle K fictional correction cases';
const call = (name, args = {}) => callTool(ledger, name, {client, ...args});
call('create_client', {name:client, currency:'HKD'});
for (const [kind, doc, contact, account] of [['sales','INV-EDGE','Customer','4000'],['purchase','BILL-EDGE','Supplier','5100']]) {
  const invoice = kind === 'sales';
  call(invoice ? 'draft_invoice' : 'draft_bill',{number:doc,[invoice ? 'customer' : 'supplier']:contact,date:'2026-01-05',lines:[{account,amount:1000}]});
  call(invoice ? 'issue_invoice' : 'issue_bill',{number:doc});
  assert.throws(()=>call(invoice ? 'record_invoice_payment' : 'record_bill_payment',{number:doc,date:'2026-01-10',amount:1001,bank_account:'1010'}),/more than the outstanding/);
  call('draft_credit_note',{kind,number:invoice ? 'CN-EDGE' : 'PCN-EDGE',contact,date:'2026-01-15',lines:[{account,amount:250}]});
  call('issue_credit_note',{kind,number:invoice ? 'CN-EDGE' : 'PCN-EDGE'});
  const report=invoice?'receivables_ageing':'payables_ageing';
  for(const date of ['2026-01-31','2026-02-01']) {
    const ageing=call(report,{as_of:date});
    assert.equal(ageing.totals.total,750); assert.equal(ageing.agrees_with_ledger,true);
    assert.equal(ageing[invoice?'customers':'suppliers'][0].documents.find(d=>d.type==='credit_note').outstanding,-250);
  }
}
call('record_invoice_payment',{number:'INV-EDGE',date:'2026-01-20',amount:300,bank_account:'1010'});
const invoice=call('get_invoice',{number:'INV-EDGE'}), payment=invoice.payments[0];
call('add_bank_statement_lines',{bank_account:'1010',pasted:'Date,Description,Money in,Money out\n2026-01-20,Sample receipt,300,0'});
assert.equal(call('auto_match_bank_statement',{bank_account:'1010',as_of:'2026-01-31'}).matched,1);
assert.throws(()=>call('reverse_journal_entry',{entry_no:payment.journal_entry,date:'2026-02-01'}),/invoice or bill/);
const beforeUnmatch = call('receivables_ageing',{as_of:'2026-01-31'});
call('unmatch_bank_statement_line',{bank_account:'1010',statement_line:1});
assert.equal(call('receivables_ageing',{as_of:'2026-01-31'}).totals.total,beforeUnmatch.totals.total);
assert.throws(()=>call('reverse_journal_entry',{entry_no:payment.journal_entry,date:'2026-02-01'}),/invoice or bill/);
assert.equal(call('get_invoice',{number:'INV-EDGE'}).outstanding,700);
call('update_org_settings',{lock_date:'2026-01-31'});
assert.throws(()=>call('record_invoice_payment',{number:'INV-EDGE',date:'2026-01-31',amount:1,bank_account:'1010'}),/locked/);
const entry=call('draft_journal_entry',{date:'2026-02-01',memo:'Wrong account',lines:[{account:'5100',debit:75},{account:'3000',credit:75}]});
call('post_journal_entry',{entry_no:entry.entry_no});
call('reverse_journal_entry',{entry_no:entry.entry_no,date:'2026-02-02',memo:'Correct wrong account'});
assert.equal(call('profit_and_loss',{from:'2026-02-01',to:'2026-02-28'}).net_profit,0);
assert.equal(call('trial_balance',{as_of:'2026-02-28'}).balanced,true);
console.log('Correction edge cases passed; overpayments require explicit confirmation.');
