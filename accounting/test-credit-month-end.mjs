import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {openDb} from './db.js';
import {Ledger} from './ledger.js';
import {callTool} from './tools.js';

const root = process.env.JOURNALBOT_WALKTHROUGH_DIR || mkdtempSync(join(tmpdir(),'journalbot-month-end-'));
const keep = !!process.env.JOURNALBOT_WALKTHROUGH_DIR;
const data = join(root,'data'), backup = join(root,'backup'), restored = join(root,'restore');
mkdirSync(join(data,'client-files'),{recursive:true});
const db = openDb(join(data,'accounting.db'));
const ledger = new Ledger(db), client = 'Sample HK Month End';
const call = (tool,args={}) => callTool(ledger,tool,{client,...args});
const end = {as_of:'2026-02-28'};
const reports = () => ({ar:call('receivables_ageing',end),ap:call('payables_ageing',end),tb:call('trial_balance',end),bs:call('balance_sheet',end),pl:call('profit_and_loss',{from:'2026-02-01',to:'2026-02-28'}),bank:call('bank_reconciliation',{bank_account:'1010',...end,statement_closing_balance:10300})});
try {
  const org = call('create_client',{name:client,currency:'HKD'});
  db.exec("CREATE TABLE IF NOT EXISTS client_files (id TEXT PRIMARY KEY, client_id INTEGER REFERENCES clients(id), name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, source TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))");
  const fileId=randomUUID(), bytes='Month-end sample receipt';
  writeFileSync(join(data,'client-files',fileId),bytes);
  db.prepare('INSERT INTO client_files(id,client_id,name,mime,size,source) VALUES(?,?,?,?,?,?)').run(fileId,org.id,'receipt.txt','text/plain',Buffer.byteLength(bytes),'portal');
  const entry=call('draft_journal_entry',{date:'2026-01-31',memo:'Opening balance',lines:[{account:'1010',debit:10000},{account:'3000',credit:10000}]});
  call('post_journal_entry',{entry_no:entry.entry_no});
  call('draft_invoice',{number:'INV-MONTH',customer:'Harbour Customer',date:'2026-02-01',lines:[{account:'4000',description:'Services',amount:2000}]});
  call('issue_invoice',{number:'INV-MONTH'});
  call('draft_bill',{number:'BILL-MONTH',supplier:'Harbour Supplier',date:'2026-02-02',lines:[{account:'5100',description:'Rent',amount:1000}]});
  call('issue_bill',{number:'BILL-MONTH'});
  call('record_invoice_payment',{number:'INV-MONTH',date:'2026-02-10',amount:600,bank_account:'1010'});
  call('record_bill_payment',{number:'BILL-MONTH',date:'2026-02-11',amount:300,bank_account:'1010'});
  for (const [kind,contact,number,account,amount] of [['sales','Harbour Customer','CN-MONTH','4000',500],['purchase','Harbour Supplier','PCN-MONTH','5100',200]]) {
    call('draft_credit_note',{kind,contact,number,date:'2026-02-12',lines:[{account,description:'Adjustment',amount}]});
    call('issue_credit_note',{kind,number});
  }
  const salesAllocation=call('allocate_credit_note',{kind:'sales',number:'CN-MONTH',document:'INV-MONTH',amount:300,date:'2026-02-13'});
  call('allocate_credit_note',{kind:'purchase',number:'PCN-MONTH',document:'BILL-MONTH',amount:150,date:'2026-02-13'});
  const pasted='Date,Description,Money in,Money out\n2026-01-31,Opening,10000,0\n2026-02-10,Customer,600,0\n2026-02-11,Supplier,0,300';
  assert.equal(call('add_bank_statement_lines',{bank_account:'1010',pasted}).added,3);
  assert.equal(call('auto_match_bank_statement',{bank_account:'1010',...end}).matched,3);
  const before=reports();
  assert.equal(before.ar.totals.total,900); assert.equal(before.ap.totals.total,500);
  assert.equal(before.ar.agrees_with_ledger,true); assert.equal(before.ap.agrees_with_ledger,true);
  assert.equal(before.bank.reconciles,true); assert.equal(before.bank.balance_per_books,10300);
  assert.equal(before.tb.balanced,true); assert.equal(before.bs.balanced,true); assert.equal(before.bs.total_assets,11200); assert.equal(before.pl.net_profit,700);
  assert.equal(call('get_invoice',{number:'INV-MONTH'}).outstanding,1100);
  assert.equal(call('get_bill',{number:'BILL-MONTH'}).outstanding,550);
  call('update_org_settings',{lock_date:'2026-02-28'});
  assert.throws(()=>call('remove_credit_allocation',{id:salesAllocation.id,date:'2026-02-28'}),/locked/);
  call('remove_credit_allocation',{id:salesAllocation.id,date:'2026-03-01'});
  const afterRemoval=call('receivables_ageing',{as_of:'2026-03-01'});
  assert.equal(afterRemoval.totals.total,900); assert.equal(afterRemoval.agrees_with_ledger,true);
  assert.equal(afterRemoval.customers[0].documents.find(d=>d.number==='INV-MONTH').outstanding,1400);
  assert.equal(afterRemoval.customers[0].documents.find(d=>d.number==='CN-MONTH').outstanding,-500);
  call('void_credit_note',{kind:'sales',number:'CN-MONTH',date:'2026-03-02',reason:'Correct next month'});
  assert.deepEqual(reports(),before);
  assert.equal(call('receivables_ageing',{as_of:'2026-03-02'}).totals.total,1400);
  assert.equal(call('receivables_ageing',{as_of:'2026-03-02'}).agrees_with_ledger,true);
  const expectedAllocationRows=db.prepare('SELECT credit_note_id,document_id,amount,allocation_date,removal_date FROM credit_allocations ORDER BY id').all();
  db.close();
  const backupScript=join(dirname(fileURLToPath(import.meta.url)),'backup.mjs');
  execFileSync(process.execPath,[backupScript,'create',data,backup],{stdio:'pipe'});
  execFileSync(process.execPath,[backupScript,'restore',backup,restored],{stdio:'pipe'});
  const restoredDb=openDb(join(restored,'accounting.db')), restoredLedger=new Ledger(restoredDb);
  try {
    assert.deepEqual(restoredDb.prepare('SELECT credit_note_id,document_id,amount,allocation_date,removal_date FROM credit_allocations ORDER BY id').all(),expectedAllocationRows);
    assert.deepEqual(callTool(restoredLedger,'receivables_ageing',{client,...end}),before.ar);
    assert.deepEqual(callTool(restoredLedger,'payables_ageing',{client,...end}),before.ap);
    assert.equal(readFileSync(join(restored,'client-files',fileId),'utf8'),bytes);
  } finally {restoredDb.close();}
  console.log(JSON.stringify({result:'Month-end walkthrough passed',sample:keep ? data : undefined,bank:before.bank.balance_per_books,receivables:before.ar.totals.total,payables:before.ap.totals.total,net_profit:before.pl.net_profit}));
} finally {
  try {db.close();} catch {}
  if (!keep) rmSync(root,{recursive:true,force:true});
}
