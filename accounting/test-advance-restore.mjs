import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {openDb} from './db.js';
import {Ledger} from './ledger.js';
import {callTool} from './tools.js';
const root=mkdtempSync(join(tmpdir(),'advance-restore-')),data=join(root,'data'),backup=join(root,'backup'),restore=join(root,'restore');
mkdirSync(join(data,'client-files'),{recursive:true});
try {
 const db=openDb(join(data,'accounting.db')),ledger=new Ledger(db),client='Advance restore sample';
 db.exec("CREATE TABLE IF NOT EXISTS client_files (id TEXT PRIMARY KEY, client_id INTEGER REFERENCES clients(id), name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, source TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))");
 const call=(name,args={})=>callTool(ledger,name,{client,...args});call('create_client',{name:client,currency:'HKD'});
 const advance=call('record_advance',{kind:'invoice',contact:'Buyer',date:'2026-01-01',amount:500,bank_account:'1010'});
 call('draft_invoice',{number:'I1',customer:'Buyer',date:'2026-01-02',lines:[{account:'4000',amount:800}]});call('issue_invoice',{number:'I1'});
 call('allocate_advance',{id:advance.id,document:'I1',date:'2026-01-03',amount:200});const before=call('receivables_ageing',{as_of:'2026-01-03'});db.close();
 const script=join(dirname(fileURLToPath(import.meta.url)),'backup.mjs');execFileSync(process.execPath,[script,'create',data,backup],{stdio:'pipe'});execFileSync(process.execPath,[script,'restore',backup,restore],{stdio:'pipe'});
 const restored=openDb(join(restore,'accounting.db'));try {const l=new Ledger(restored);assert.deepEqual(callTool(l,'receivables_ageing',{client,as_of:'2026-01-03'}),before);assert.equal(callTool(l,'list_advances',{client,kind:'invoice'})[0].available,300);}finally{restored.close();}
 console.log('Advance backup and restore passed.');
}finally{rmSync(root,{recursive:true,force:true});}
