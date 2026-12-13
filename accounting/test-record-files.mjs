import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';
import { openDb } from './db.js';

const listener = createServer();
await new Promise((resolve, reject) => listener.once('error', reject).listen(0, '127.0.0.1', resolve));
const port = listener.address().port;
await new Promise(resolve => listener.close(resolve));
const dir = mkdtempSync(join(tmpdir(), 'journalbot-record-files-'));
const schema = `test_recfiles_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
const server = spawn(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'server.js')], {
  env: { ...process.env, JOURNALBOT_PG_SCHEMA: schema, JOURNALBOT_FILES_DIR: join(dir, 'client-files'), JOURNALBOT_ACCOUNTING_PORT: String(port) },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const root = `http://127.0.0.1:${port}/books/`;
async function request(path, body, method = 'POST') {
  const response = await fetch(root + path, { method, headers: { 'content-type': 'application/json', 'x-journalbot-user-id': '42', 'x-journalbot-username': 'tester' }, body: JSON.stringify(body) });
  return { status: response.status, body: await response.json() };
}
try {
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) {
    if (server.exitCode !== null) throw new Error('Isolated server exited during startup');
    try { ready = (await fetch(root + 'health')).ok; } catch { await new Promise(resolve => setTimeout(resolve, 50)); }
  }
  if (!ready) throw new Error('Isolated server did not start');
  const a = (await request('api/create_client', { name: 'Link test A' })).body.id;
  const b = (await request('api/create_client', { name: 'Link test B' })).body.id;
  await request('api/draft_invoice', { client: a, customer: 'Buyer', number: 'I1', date: '2026-01-01', lines: [{ account: '4000', description: 'Sale', amount: 100 }] });
  const history = await (await fetch(root + 'document-history?' + new URLSearchParams({ client: a, kind: 'invoice', number: 'I1' }))).json();
  assert.equal(history.length, 1);
  assert.equal(history[0].actor_name, 'tester');
  assert.equal(JSON.parse(history[0].after_json).number, 'I1');
  assert.equal(history[0].before_json, null);
  assert.equal((await request('api/update_draft_invoice', { client: a, number: 'I1', memo: 'Updated' })).status, 200);
  const updated = await (await fetch(root + 'document-history?' + new URLSearchParams({ client: a, kind: 'invoice', number: 'I1' }))).json();
  assert.equal(updated.length, 2);
  assert.equal(JSON.parse(updated[0].before_json).memo || '', '');
  assert.equal(JSON.parse(updated[0].after_json).memo, 'Updated');
  assert.equal((await request('api/update_draft_invoice', { client: a, number: 'I1', date: 'bad' })).status, 400);
  assert.equal((await (await fetch(root + 'document-history?' + new URLSearchParams({ client: a, kind: 'invoice', number: 'I1' }))).json()).length, 2);
  await request('api/draft_bill', { client: a, supplier: 'Seller', number: 'B1', date: '2026-01-01', lines: [{ account: '5100', description: 'Rent', amount: 25 }] });
  assert.equal((await request('api/issue_invoice',{client:a,number:'I1'})).status,200);
  assert.equal((await request('api/issue_bill',{client:a,number:'B1'})).status,200);
  const pdfText=async path=>{
    const response=await fetch(root+path);assert.equal(response.status,200);
    return execFileSync('pdftotext',['-layout','-','-'],{input:Buffer.from(await response.arrayBuffer())}).toString();
  };
  const pl=await pdfText('pdf/report?'+new URLSearchParams({client:a,type:'pl',from:'2026-01-01',to:'2026-01-31'}));
  assert.match(pl,/Service income/);assert.match(pl,/Rent/);assert.match(pl,/Total Income\s+100\.00/);assert.match(pl,/Total Expenses\s+25\.00/);assert.match(pl,/Net Profit \/ \(Loss\)\s+HKD 75\.00/);
  const bs=await pdfText('pdf/report?'+new URLSearchParams({client:a,type:'bs',to:'2026-01-31'}));
  assert.match(bs,/Accounts receivable/);assert.match(bs,/Total Assets\s+100\.00/);assert.match(bs,/Total Liabilities\s+25\.00/);assert.match(bs,/Total Liabilities & Equity\s+HKD 100\.00/);
  assert.equal((await request('api/record_invoice_payment',{client:a,number:'I1',date:'2026-02-01',amount:40,bank_account:'1010'})).status,200);
  assert.equal((await request('api/draft_credit_note',{client:a,kind:'sales',number:'CN1',contact:'Buyer',date:'2026-02-05',lines:[{account:'4000',amount:20}]})).status,200);
  assert.equal((await request('api/issue_credit_note',{client:a,kind:'sales',number:'CN1'})).status,200);
  assert.equal((await request('api/record_advance',{client:a,kind:'invoice',contact:'Buyer',date:'2026-02-06',amount:10,bank_account:'1010'})).status,200);
  assert.equal((await request('api/allocate_credit_note',{client:a,kind:'sales',number:'CN1',document:'I1',date:'2026-02-07',amount:20})).status,200);
  const invoicePdf=await pdfText('pdf/invoice?'+new URLSearchParams({client:a,number:'I1'}));
  assert.match(invoicePdf,/Less Credits\s+HKD 20\.00/);assert.match(invoicePdf,/Balance Due\s+HKD 40\.00/);
  assert.equal((await request('api/draft_invoice',{client:a,number:'VOID-LATER',customer:'Buyer',date:'2026-01-03',lines:[{account:'4000',amount:20}]})).status,200);
  assert.equal((await request('api/issue_invoice',{client:a,number:'VOID-LATER'})).status,200);
  assert.equal((await request('api/void_invoice',{client:a,number:'VOID-LATER',date:'2026-03-01'})).status,200);
  const janStatement=await pdfText('pdf/statement?'+new URLSearchParams({client:a,customer:'Buyer',as_of:'2026-01-31'}));
  const febStatement=await pdfText('pdf/statement?'+new URLSearchParams({client:a,customer:'Buyer',as_of:'2026-02-28'}));
  assert.match(janStatement,/Total Balance Due\s+HKD 120\.00/);assert.match(janStatement,/VOID-LATER/);assert.match(febStatement,/Total Balance Due\s+HKD 50\.00/);assert.doesNotMatch(febStatement,/CN1/);assert.match(febStatement,/Advance/);
  const line = (await request('api/add_bank_statement_lines', { client: a, lines: [{ date: '2026-01-02', amount: 10 }] })).body.statement_lines[0];
  const file = await (await fetch(root + 'files?client=' + a + '&name=evidence.txt', { method: 'POST', body: 'evidence', headers: { 'content-type': 'text/plain' } })).json();
  const restricted = {'x-journalbot-user-role':'staff','x-journalbot-user-id':'42','x-journalbot-allowed-clients':String(b)};
  assert.equal((await fetch(root+'files?client='+a,{headers:restricted})).status,403);
  assert.equal((await fetch(root+'files/'+file.id,{headers:restricted})).status,403);
  for (const method of ['PATCH','DELETE','POST']) {
    const opts={method,headers:{...restricted,'content-type':'application/json'},...(method==='PATCH'?{body:JSON.stringify({name:'forbidden'})}:{})};
    assert.equal((await fetch(root+'files/'+file.id,opts)).status,403);
  }
  assert.equal((await fetch(root+'files?client='+a+'&name=no.txt',{method:'POST',headers:restricted,body:'no'})).status,403);
  assert.equal((await fetch(root+'files?client=unassigned',{headers:restricted})).status,403);
  const folder=(await request('file-folders',{name:'Mixed'})).body;
  assert.equal((await request('files/'+file.id,{client:a,folder:folder.id},'PATCH')).status,200);
  const bFile=await (await fetch(root+'files?client='+b+'&folder='+folder.id+'&name=allowed.txt',{method:'POST',body:'ok'})).json();
  assert.equal((await fetch(root+'files/'+bFile.id,{headers:restricted})).status,200);
  assert.equal((await fetch(root+'files/'+bFile.id,{method:'PATCH',headers:{...restricted,'content-type':'application/json'},body:JSON.stringify({client:a})})).status,403);
  const filtered=await (await fetch(root+'files?folder='+folder.id,{headers:restricted})).json();
  assert.deepEqual(filtered.map(f=>f.id),[bFile.id]);
  assert.equal((await fetch(root+'file-folders/'+folder.id,{method:'DELETE',headers:restricted})).status,403);
  assert.equal((await fetch(root+'ops/config',{headers:{'x-journalbot-user-role':'staff'}})).status,403);
  assert.equal((await fetch(root+'ops/config',{headers:{'x-journalbot-user-role':'admin'}})).status,200);
  const rpc=async(name,args,headers=restricted)=> (await (await fetch(root+'mcp',{method:'POST',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}})})).json()).result;
  assert.deepEqual(JSON.parse((await rpc('list_clients',{})).content[0].text).map(c=>c.id),[b]);
  assert.equal((await rpc('list_invoices',{client:a})).isError,true);
  assert.equal((await rpc('record_advance',{client:b,kind:'invoice',contact:'Buyer',date:'2026-01-01',amount:10})).isError,true);
  assert.equal((await rpc('record_invoice_payment',{client:b,number:'I1',date:'2026-01-01',amount:10})).isError,true);
  for (const [kind, record] of [['invoice', 'I1'], ['bill', 'B1'], ['bank_line', line.id]]) {
    const payload = { client: a, kind, record, file_id: file.id };
    assert.equal((await request('record-files', payload)).status, 200);
    const result = await (await fetch(root + 'record-files?' + new URLSearchParams({ client: a, kind, record }))).json();
    assert.equal(result.attached[0].id, file.id);
  }
  assert.equal((await request('record-files', { client: b, kind: 'invoice', record: 'I1', file_id: file.id })).status, 404);
  assert.equal((await fetch(root + 'files/' + file.id, { method: 'DELETE' })).status, 409);
  assert.equal((await request('files/' + file.id, { client: b }, 'PATCH')).status, 409);
  assert.equal((await request('record-files', { client: a, kind: 'invoice', record: 'I1', file_id: file.id }, 'DELETE')).status, 200);
  await new Promise(resolve => { server.once('exit', resolve); server.kill('SIGTERM'); });
  const backup = dir + '-backup', restored = dir + '-restored';
  try {
    const script = join(dirname(fileURLToPath(import.meta.url)), 'backup.mjs');
    execFileSync(process.execPath, [script, 'create', dir, backup, '--schema', schema]);
    execFileSync(process.execPath, [script, 'restore', backup, restored, '--schema', schema]);
    const restoredDb = await openDb({ schema });
    try {
      assert.equal((await restoredDb.get('SELECT memo FROM documents WHERE client_id=? AND number=?', a, 'I1')).memo, 'Updated');
      assert.equal((await restoredDb.get('SELECT COUNT(*) AS n FROM document_change_history WHERE client_id=? AND number=?', a, 'I1')).n, 4);
      assert.equal((await restoredDb.get('SELECT COUNT(*) AS n FROM record_file_links WHERE client_id=? AND file_id=?', a, file.id)).n, 2);
      assert.equal(readFileSync(join(restored, 'client-files', file.id), 'utf8'), 'evidence');
    } finally { await restoredDb.close(); }
    writeFileSync(join(backup, 'client-files', file.id), 'damaged');
    const damagedRestore = dir + '-damaged-restore';
    assert.throws(() => execFileSync(process.execPath, [script, 'restore', backup, damagedRestore, '--schema', schema], { stdio: 'pipe' }));
    assert.equal(existsSync(damagedRestore), false);
  } finally { rmSync(backup, { recursive: true, force: true }); rmSync(restored, { recursive: true, force: true }); }
  console.log('Supporting-file links passed.');
} finally {
  if (server.exitCode === null && server.signalCode === null) {
    const stopped = new Promise(resolve => server.once('exit', resolve));
    server.kill('SIGTERM');
    await stopped;
  }
  try {
    const cleanup = await openDb({ schema });
    await cleanup.close({ dropSchema: true });
  } catch {}
  rmSync(dir, { recursive: true, force: true });
}
