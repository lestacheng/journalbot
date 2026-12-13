import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import {sendEmail, sendTestEmail} from './mailer.mjs';

const messages=[];
const server=createServer(socket=>{
  socket.setEncoding('utf8');socket.write('220 localhost test SMTP\r\n');
  let buffer='',dataMode=false,message='',from='',to='';
  socket.on('data',chunk=>{
    buffer+=chunk;
    while(buffer.includes('\r\n')) {
      const index=buffer.indexOf('\r\n'),line=buffer.slice(0,index);buffer=buffer.slice(index+2);
      if(dataMode) {
        if(line==='.') {messages.push({from,to,body:message});message='';dataMode=false;socket.write('250 queued\r\n');}
        else message+=line+'\n';
      } else if(/^EHLO |^HELO /i.test(line)) socket.write('250-localhost\r\n250 SIZE 5000000\r\n');
      else if(/^MAIL FROM:/i.test(line)) {from=line;socket.write('250 ok\r\n');}
      else if(/^RCPT TO:/i.test(line)) {to=line;socket.write('250 ok\r\n');}
      else if(/^DATA$/i.test(line)) {dataMode=true;socket.write('354 End with dot\r\n');}
      else if(/^QUIT$/i.test(line)) {socket.write('221 bye\r\n');socket.end();}
      else socket.write('250 ok\r\n');
    }
  });
});
await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
const db={get:async()=>({value_json:JSON.stringify({enabled:true,host:'127.0.0.1',port:server.address().port,secure:false,from_email:'firm@example.test',from_name:'Sample Firm',reply_to:'reply@example.test'})})};
try {
 const out=await sendEmail(db,{to:'buyer@example.test',subject:'Invoice test',text:'Sample invoice',attachments:[{filename:'invoice.txt',content:Buffer.from('fixture content')}]});
 assert.equal(out.ok,true);assert.deepEqual(out.accepted,['buyer@example.test']);
 assert.match(messages[0].from,/firm@example\.test/i);assert.match(messages[0].to,/buyer@example\.test/i);
 assert.match(messages[0].body,/Subject: Invoice test/);assert.match(messages[0].body,/Reply-To: reply@example\.test/i);assert.match(messages[0].body,/invoice\.txt/);assert.match(messages[0].body,/Zml4dHVyZSBjb250ZW50/);
 assert.equal((await sendTestEmail(db,'buyer@example.test')).ok,true);assert.match(messages[1].body,/JournalBot SMTP Test Email/);
 await assert.rejects(()=>sendEmail(db,{to:'invalid'}),/valid recipient/);
 console.log('Local SMTP delivery and attachment passed.');
} finally {await new Promise(resolve=>server.close(resolve));}
