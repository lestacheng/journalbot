// Isolated end-to-end bridge flow: fake WhatsApp transport, real accounting HTTP service and SQLite.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { openWhatsappStore } from './store.js';
import { createBridge } from './bridge.js';

const root=dirname(dirname(fileURLToPath(import.meta.url))), dir=mkdtempSync(join(tmpdir(),'jb-wa-flow-'));
const server=spawn(process.execPath,[join(root,'accounting/server.js')],{env:{...process.env,JOURNALBOT_DB:join(dir,'books.db'),JOURNALBOT_FILES_DIR:join(dir,'files'),JOURNALBOT_ACCOUNTING_PORT:'8810'},stdio:'ignore'});
const base='http://127.0.0.1:8810/books';
let bridge, open;
try {
  let ready=false; for(let i=0;i<80;i++){try{if((await fetch(base+'/health')).ok){ready=true;break}}catch{} await sleep(150)}
  assert.ok(ready,'isolated accounting service started');
  const store=openWhatsappStore(join(dir,'wa')); store.setAccessPassword('shared-password-123'); store.setAdminPassword('admin-password-456');
  const sent=[], botCalls=[];
  const sock={user:{id:'85200000000@s.whatsapp.net'},ev:{on(name,fn){if(name==='connection.update')open=fn},off(){}},async sendMessage(jid,content){sent.push({jid,text:content.text})},async sendPresenceUpdate(){},end(){}};
  bridge=createBridge({store,sessionDir:join(dir,'session'),omb:{async sendAndWait(s,text){botCalls.push(text);return {status:'replied',text:'已處理'}}},connectFactory:async()=>({sock,saveCreds:async()=>{},DisconnectReason:{loggedOut:401}}),downloadMedia:async function*(media){yield media.testBytes}});
  bridge.start(); for(let i=0;i<50&&!open;i++) await sleep(20); assert.ok(open); await open({connection:'open'});
  const send=(phone,message)=>bridge.handleTestMessage({key:{remoteJid:phone+'@s.whatsapp.net',fromMe:false},message});
  const text=(phone,value)=>send(phone,{conversation:value}); const admin='85211112222',client='85233334444';
  await text(admin,'你好'); assert.match(sent.at(-1).text,/密碼/); assert.equal(botCalls.length,0);
  await text(admin,'shared-password-123'); assert.match(sent.at(-1).text,/選擇登入身份/);
  await text(admin,'1'); assert.match(sent.at(-1).text,/管理員密碼/);
  await text(admin,'incorrect-password'); assert.match(sent.at(-1).text,/不正確/); assert.equal(botCalls.length,0);
  await text(admin,'admin-password-456'); assert.match(sent.at(-1).text,/銷售發票/);
  await text(admin,'1'); assert.equal(botCalls.length,1); assert.match(botCalls[0],/銷售發票/);
  await text(client,'shared-password-123'); await text(client,'2'); assert.match(sent.at(-1).text,/稱呼/);
  await text(client,'陳大文'); assert.match(sent.at(-1).text,/上載文件/);
  await text(client,'1'); assert.match(sent.at(-1).text,/PDF/);
  await send(client,{documentMessage:{mimetype:'application/pdf',fileName:'sample.pdf',fileLength:12,testBytes:Buffer.from('%PDF-1.4 test')}});
  assert.match(sent.at(-1).text,/已上載/); assert.equal(botCalls.length,1,'client documents must not be sent to AI');
  const files=await (await fetch(base+'/files?client=unassigned')).json(); assert.equal(files.length,1); assert.equal(files[0].contact_name,'陳大文');
  const downloaded=await (await fetch(base+'/files/'+files[0].id)).text(); assert.equal(downloaded,'%PDF-1.4 test');
  await send(client,{imageMessage:{mimetype:'image/png',fileLength:8,testBytes:Buffer.from([137,80,78,71,13,10,26,10])}}); assert.match(sent.at(-1).text,/已上載/);
  await send(client,{documentMessage:{mimetype:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',fileName:'sample.docx',testBytes:Buffer.concat([Buffer.from([80,75,3,4]),Buffer.from('[Content_Types].xml word/document.xml')])}}); assert.match(sent.at(-1).text,/已上載/);
  await send(client,{documentMessage:{mimetype:'application/pdf',fileName:'invalid.pdf',testBytes:Buffer.from('not pdf')}}); assert.match(sent.at(-1).text,/格式/);
  const verifiedFiles=await (await fetch(base+'/files?client=unassigned')).json(); assert.equal(verifiedFiles.length,3); assert.ok(verifiedFiles.every(f=>f.contact_name==='陳大文')); assert.equal(botCalls.length,1);
  await send(client,{videoMessage:{mimetype:'video/mp4'}}); assert.match(sent.at(-1).text,/唔支援影片/);
  await text(client,'2'); await text(client,'申請會計服務'); assert.match(sent.at(-1).text,/參考編號/);
  const requests=await (await fetch(base+'/whatsapp-requests')).json(); assert.equal(requests[0].contact_name,'陳大文');
  const updated=await fetch(base+'/whatsapp-requests/'+requests[0].id,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({status:'處理中'})}); assert.equal(updated.status,200);
  await text(client,'3'); assert.match(sent.at(-1).text,/處理中/);
  await text(client,'4'); await text(client,'想了解服務'); assert.match(sent.at(-1).text,/參考編號/); assert.equal(botCalls.length,1);
  console.log('PASS: admin verification and menu; client name, PDF/DOCX/photo uploads, invalid file and video rejection, application, status and enquiry');
} finally { if(bridge) bridge.stop(); if(open) await open({connection:'close',lastDisconnect:{error:{output:{statusCode:401}}}}); server.kill(); rmSync(dir,{recursive:true,force:true}); }
