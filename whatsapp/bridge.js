// Baileys WhatsApp session + message loop. Safe to start unlinked: waits for QR.
import { mkdirSync, rmSync } from "node:fs";
import { randomBytes } from "node:crypto";
import http from "node:http";
import { join } from "node:path";
import { routeInbound, unwrapMessage } from "./router.js";
import { formatPhoneDisplay, normalizePhone } from "./store.js";
import { createChatwootBridge } from "./chatwoot.js";

const WORKING_TEXT = "處理中，請稍候…";
function booksRequest(path, { method='GET', data=null, mime='application/octet-stream' } = {}) {
  return new Promise((resolve,reject) => {
    const req = http.request({hostname:'127.0.0.1',port:8810,path:'/books'+path,method,headers:data ? {'content-type':mime,'content-length':data.length} : {}}, res => {
      const chunks=[]; res.on('data',c=>chunks.push(c)); res.on('end',()=>{ try { const body=JSON.parse(Buffer.concat(chunks).toString()); if(res.statusCode>=400) reject(new Error(body.error || 'Books request failed')); else resolve(body); } catch(e) { reject(e); } });
    }); req.on('error',reject); if(data) req.write(data); req.end();
  });
}

/**
 * @param {object} opts
 * @param {ReturnType<import('./store.js').openWhatsappStore>} opts.store
 * @param {ReturnType<import('./omb-client.js').createOmbClient>} opts.omb
 * @param {string} opts.sessionDir
 * @param {(state: object) => void} [opts.onState]
 * @param {() => Promise<{ sock: any, saveCreds: Function }>} [opts.connectFactory] test seam
 */
export function createBridge({ store, omb, sessionDir, onState, connectFactory, books = booksRequest, downloadMedia = null }) {
  let sock = null;
  let status = "starting"; // starting | waiting-qr | linked | reconnecting | logged-out | error
  let lastError = null;
  let qrString = null;
  let qrDataUrl = null;
  let stopping = false;
  let busyPhones = new Set(); // one in-flight chat per phone
  const seenMessageIds = new Set();
  const phoneToJid = new Map();
  let bridgeApi = null;
  const chatwoot = createChatwootBridge({ store, getBridge: () => bridgeApi });

  function emit() {
    const snap = store.get();
    onState?.({
      status,
      lastError,
      qrString,
      qrDataUrl,
      linkedNumber: snap.linkedNumber,
      allowlist: snap.allowlist,
      pairingCode: snap.pairingCode,
      pairingCreatedAt: snap.pairingCreatedAt,
      botId: snap.botId,
      threadId: snap.threadId,
    });
  }

  async function makeQrDataUrl(qr) {
    try {
      const QRCode = (await import("qrcode")).default;
      return await QRCode.toDataURL(qr, { margin: 1, width: 280 });
    } catch {
      return null;
    }
  }

  async function defaultConnect() {
    const baileys = await import("@whiskeysockets/baileys");
    const makeWASocket = baileys.default || baileys.makeWASocket;
    const { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = baileys;
    mkdirSync(sessionDir, { recursive: true });
    const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
    let version;
    try {
      const latest = await fetchLatestBaileysVersion();
      version = latest.version;
    } catch {
      version = undefined;
    }
    const socket = makeWASocket({
      auth: state,
      printQRInTerminal: false,
      syncFullHistory: false,
      markOnlineOnConnect: false,
      ...(version ? { version } : {}),
    });
    return { sock: socket, saveCreds, DisconnectReason };
  }

  async function replyText(jid, text, { mirror = true } = {}) {
    if (!sock || !text) return;
    await sock.sendMessage(jid, { text: String(text).slice(0, 4000) });
    if (mirror) {
      const phone = normalizePhone(jid);
      if (phone) chatwoot.mirrorAiReply(phone, text).catch(() => {});
    }
  }

  async function sendExternalText(phone, text) {
    const digits = normalizePhone(phone);
    if (!digits || !text) throw new Error("Missing phone or text");
    if (!sock) throw new Error("WhatsApp is not linked");
    const jid = phoneToJid.get(digits) || `${digits}@s.whatsapp.net`;
    await sock.sendMessage(jid, { text: String(text).slice(0, 4000) });
  }

  async function handleUpsert(upsert) {
    const messages = upsert?.messages || [];
    for (const msg of messages) {
      try {
        await handleOne(msg);
      } catch (e) {
        console.error("JournalBot WhatsApp: message handler error:", e?.message || e);
      }
    }
  }

  async function handleOne(msg) {
    const messageId = msg?.key?.id;
    if (messageId) {
      if (seenMessageIds.has(messageId)) return;
      seenMessageIds.add(messageId);
      if (seenMessageIds.size > 500) {
        const first = seenMessageIds.values().next().value;
        seenMessageIds.delete(first);
      }
    }
    const decision = routeInbound(store, msg);
    const jid = msg?.key?.remoteJid;
    if (decision.action === "ignore") return;

    if (decision.action === "pair") {
      await replyText(jid, decision.reply);
      emit();
      return;
    }

    if (decision.action === "chat") {
      if (decision.phone && jid) phoneToJid.set(normalizePhone(decision.phone), jid);
      const inboundMirrorText = decision.text || (decision.image ? "[Image]" : decision.document ? `[Document: ${decision.document.fileName || "file"}]` : "");
      if (inboundMirrorText) {
        chatwoot.mirrorInbound(decision.phone, inboundMirrorText, msg?.pushName || "").catch(() => {});
      }
      // If a human agent took over this conversation in Chatwoot, keep AI silent until resumed/resolved
      if (store.isHumanHandoff(decision.phone)) {
        return;
      }
      const pm = store.getPasswordMessages();
      if (store.isVerified(decision.phone) && store.matchesAccess(decision.text)) { await replyText(jid, '你已經通過驗證。'); return; }
      if (!store.isVerified(decision.phone)) {
        if (decision.image || decision.document || decision.video || !store.accessConfigured()) { await replyText(jid, store.accessConfigured() ? pm.prompt : '你好！WhatsApp 驗證尚未設定，請聯絡管理員。'); return; }
        const result = store.verifyAccess(decision.phone, decision.text);
        if (result === 'ok') { await replyText(jid, store.formatPasswordVerifiedText() + '\n\n' + store.roleMenuText()); }
        else if (result === 'locked') await replyText(jid, pm.locked);
        else if (result === 'not-configured') await replyText(jid, 'WhatsApp 驗證尚未設定，請聯絡管理員。');
        else await replyText(jid, pm.prompt);
        return;
      }
      if (decision.video) { await replyText(jid, '暫時唔支援影片。請上載相片、PDF 或 DOCX。'); return; }
      let session = store.roleSession(decision.phone);
      const plain = !decision.image && !decision.document;
      const text = decision.text.trim();
      if (plain && session.stage !== 'admin-password' && store.matchesAdminPassword(text)) { await replyText(jid,'請勿在對話中傳送管理員密碼。'); return; }
      if (plain && /^(身份|role)$/i.test(text)) {
        const allowAdmin = store.isAdminMenuEnabled();
        store.setRoleSession(decision.phone, { stage: allowAdmin ? 'role' : 'client-name' });
        await replyText(jid, allowAdmin ? store.roleMenuText() : store.get().roleMenu.namePrompt);
        return;
      }
      if (session.stage === 'role') {
        const allowAdmin = store.isAdminMenuEnabled();
        if (allowAdmin) {
          if (plain && text === '1') { store.setRoleSession(decision.phone,{stage:'admin-password'}); await replyText(jid, store.get().adminAccessConfigured ? pm.adminPrompt : '管理員密碼尚未設定，請聯絡管理員。'); }
          else if (plain && text === '2') { store.setRoleSession(decision.phone,{stage:'client-name'}); await replyText(jid,store.get().roleMenu.namePrompt); }
          else await replyText(jid,store.roleMenuText());
          return;
        }
        store.setRoleSession(decision.phone, { stage: 'client-name' });
        session = { stage: 'client-name' };
      }
      if (session.stage === 'admin-password') {
        if (!plain) { await replyText(jid, pm.adminPrompt); return; }
        const result=store.verifyAdmin(decision.phone,text);
        if (result === 'ok') await replyText(jid,store.welcome(decision.phone));
        else if (result === 'locked') await replyText(jid, pm.locked);
        else await replyText(jid,result === 'not-configured' ? '管理員密碼尚未設定，請聯絡管理員。' : pm.adminInvalid);
        return;
      }
      if (session.stage === 'client-welcome') {
        store.setRoleSession(decision.phone, { stage: 'client-name' });
        const st = store.get();
        const greetMsg = String(st.greeting?.message || '').trim();
        const namePrompt = String(st.roleMenu?.namePrompt || '請問點樣稱呼你？').trim();
        const intro = greetMsg ? `${greetMsg}\n\n${namePrompt}` : namePrompt;
        await replyText(jid, intro);
        return;
      }
      if (session.stage === 'client-name') {
        if (!plain || !text || text.length > 100 || /[\x00-\x1f]/.test(text)) { await replyText(jid,'請輸入你的姓名（最多 100 字）。'); return; }
        const id=store.contactId(decision.phone);
        try { await books('/whatsapp-contacts',{method:'POST',mime:'application/json',data:Buffer.from(JSON.stringify({id,name:text}))}); }
        catch { await replyText(jid,'暫時未能儲存姓名，請稍後再試。'); return; }
        session={stage:'client',contactId:id,name:text}; store.setRoleSession(decision.phone,session);
        await replyText(jid,`你好，${text}！\n\n${store.clientMenuText()}`); return;
      }
      if (session.stage !== 'admin' && session.stage !== 'client' && session.stage !== 'client-request' && session.stage !== 'client-upload-cat' && session.stage !== 'client-upload-file' && session.stage !== 'client-submenu') { store.setRoleSession(decision.phone,{stage:'role'}); await replyText(jid,store.roleMenuText()); return; }
      if ((session.stage === 'client' || session.stage === 'client-request' || session.stage === 'client-upload-cat' || session.stage === 'client-upload-file' || session.stage === 'client-submenu') && plain) {
        if (session.stage === 'client-submenu') {
          if (text === '0' || /^(取消|cancel|menu|選單)$/i.test(text)) {
            store.setRoleSession(decision.phone, { stage: 'client', contactId: session.contactId, name: session.name });
            await replyText(jid, store.clientMenuText());
            return;
          }
          const subItems = Array.isArray(session.subItems) ? session.subItems : [];
          const sIdx = /^\d+$/.test(text) ? Number(text) - 1 : -1;
          if (sIdx >= 0 && sIdx < subItems.length) {
            const sub = subItems[sIdx];
            const subLbl = typeof sub === 'string' ? sub : (sub.label || '');
            const subPath = typeof sub === 'string' ? '' : (sub.folderPath || '');
            if (subPath) {
              store.setRoleSession(decision.phone, { stage: 'client-upload-file', contactId: session.contactId, name: session.name, uploadCategory: subLbl, uploadFolderPath: subPath });
              await replyText(jid, store.uploadSelectedText(subLbl));
            } else {
              store.setRoleSession(decision.phone, { stage: 'client-request', contactId: session.contactId, name: session.name, kind: session.parentKind || 'enquiry', subLabel: subLbl });
              await replyText(jid, `你已選擇「${subLbl}」，請輸入你嘅資料或問題（輸入「取消」返回主選單）。`);
            }
            return;
          }
          await replyText(jid, [`請選擇「${session.parentLabel || ''}」子項目：`, ...subItems.map((x, i) => `${i + 1}. ${typeof x === 'string' ? x : x.label}`), '0. 返回主選單'].join('\n'));
          return;
        }
        if (session.stage === 'client-upload-cat') {
          if (text === '0' || /^(取消|cancel|menu|選單)$/i.test(text)) {
            store.setRoleSession(decision.phone, { stage: 'client', contactId: session.contactId, name: session.name });
            await replyText(jid, store.clientMenuText());
            return;
          }
          const upOpts = store.get().roleMenu?.uploadOptions || [];
          const idx = /^\d+$/.test(text) ? Number(text) - 1 : -1;
          if (idx >= 0 && idx < upOpts.length) {
            const item = upOpts[idx];
            const cat = typeof item === 'string' ? item : item.label;
            const folderPath = typeof item === 'string' ? '' : (item.folderPath || '');
            const filePrefix = typeof item === 'string' ? '' : (item.filePrefix || '');
            store.setRoleSession(decision.phone, { stage: 'client-upload-file', contactId: session.contactId, name: session.name, uploadCategory: cat, uploadFolderPath: folderPath, uploadFilePrefix: filePrefix });
            await replyText(jid, store.uploadSelectedText(cat));
            return;
          }
          await replyText(jid, store.uploadMenuText());
          return;
        }
        if (session.stage === 'client-upload-file') {
          if (text === '0' || /^(類別|category)$/i.test(text)) {
            store.setRoleSession(decision.phone, { stage: 'client-upload-cat', contactId: session.contactId, name: session.name });
            await replyText(jid, store.uploadMenuText());
            return;
          }
          if (/^(取消|cancel|menu|選單)$/i.test(text)) {
            store.setRoleSession(decision.phone, { stage: 'client', contactId: session.contactId, name: session.name });
            await replyText(jid, store.clientMenuText());
            return;
          }
          await replyText(jid, store.uploadSelectedText(session.uploadCategory || '文件'));
          return;
        }
        if (session.stage === 'client-request') {
          if (/^(取消|cancel)$/i.test(text)) { store.setRoleSession(decision.phone,{stage:'client',contactId:session.contactId,name:session.name}); await replyText(jid,'已取消。\n\n'+store.clientMenuText()); return; }
          if (!text || text.length>4000) { await replyText(jid,'請輸入內容（最多 4000 字）。'); return; }
          try { const result=await books('/whatsapp-requests',{method:'POST',mime:'application/json',data:Buffer.from(JSON.stringify({contactId:session.contactId,kind:session.kind,description:text}))}); store.setRoleSession(decision.phone,{stage:'client',contactId:session.contactId,name:session.name}); await replyText(jid,`已收到，參考編號：${result.id}。\n\n${store.clientMenuText()}`); }
          catch { await replyText(jid,'暫時未能儲存，請稍後再試。'); }
          return;
        }
        const visOpts = store.visibleClientOptions();
        const pickedIdx = /^\d+$/.test(text) ? Number(text) - 1 : -1;
        const picked = pickedIdx >= 0 && pickedIdx < visOpts.length ? visOpts[pickedIdx] : null;
        const pickedLabel = picked ? String(picked.label || '').trim() : '';
        if (/^(logout|登出)$/i.test(text) || (pickedLabel && /^(logout|登出)$/i.test(pickedLabel))) {
          store.logoutPhone(decision.phone);
          await replyText(jid, store.isClientPasswordRequired() ? '你已成功登出。下次使用請重新輸入密碼。' : '你已成功登出。下次發送訊息即可重新開始。');
          return;
        }
        if (picked && picked.origIndex === 0) {
          const upOpts = store.get().roleMenu?.uploadOptions || [];
          if (upOpts.length) {
            store.setRoleSession(decision.phone, { stage: 'client-upload-cat', contactId: session.contactId, name: session.name });
            await replyText(jid, store.uploadMenuText());
          } else {
            await replyText(jid,'請直接上載相片、PDF 或 DOCX；暫不支援影片。');
          }
          return;
        }
        if (picked && picked.origIndex !== 0) {
          const allSubs = store.get().roleMenu?.clientOptionSubmenus || [];
          const customSubs = Array.isArray(allSubs[picked.origIndex]) ? allSubs[picked.origIndex] : [];
          if (customSubs.length) {
            store.setRoleSession(decision.phone, {
              stage: 'client-submenu',
              contactId: session.contactId,
              name: session.name,
              parentLabel: pickedLabel,
              parentKind: picked.origIndex === 1 ? 'application' : 'enquiry',
              subItems: customSubs,
            });
            await replyText(jid, [`請選擇「${pickedLabel}」子項目：`, ...customSubs.map((x, i) => `${i + 1}. ${typeof x === 'string' ? x : x.label}`), '0. 返回主選單'].join('\n'));
            return;
          }
        }
        if (picked && (picked.origIndex === 1 || picked.origIndex === 3)) {
          store.setRoleSession(decision.phone,{...session,stage:'client-request',kind:picked.origIndex === 1 ? 'application' : 'enquiry'});
          await replyText(jid,picked.origIndex === 1 ? '請輸入新申請嘅資料。' : '請輸入你嘅問題。');
          return;
        }
        if (picked && picked.origIndex === 2) {
          try { const rows=await books('/whatsapp-requests?contact='+encodeURIComponent(session.contactId)); await replyText(jid,rows.length ? '你最近嘅記錄：\n'+rows.map(r=>`#${r.id} · ${r.kind === 'application' ? '申請' : '查詢'} · ${r.status}`).join('\n') : '暫時冇你嘅申請或查詢記錄。'); } catch { await replyText(jid,'暫時未能查詢，請稍後再試。'); }
          return;
        }
        if (picked && pickedLabel) {
          store.setRoleSession(decision.phone, { ...session, stage: 'client-request', kind: 'enquiry' });
          await replyText(jid, `你已選擇「${pickedLabel}」，請輸入你嘅資料或問題。`);
          return;
        }
        if (!store.getAiConfig().enableClientAi || /^(menu|選單)$/i.test(text)) {
          await replyText(jid, store.clientMenuText());
          return;
        }
      }
      if (busyPhones.has(decision.phone)) {
        await replyText(jid, "上一個要求仍在處理中，請稍候。");
        return;
      }
      busyPhones.add(decision.phone);
      const typing = () => Promise.resolve(sock?.sendPresenceUpdate?.('composing', jid)).catch(() => {});
      void typing();
      const typingTimer = setInterval(typing, 8000);
      try {
        const command = decision.text.trim();
        if (!decision.image && !decision.document && /^client(?:\s+\d+)?$/i.test(command)) {
          const clients = await books('/api/list_clients');
          const id = command.match(/\d+$/)?.[0];
          if (id) {
            const client = clients.find(c => String(c.id) === id);
            if (!client) { await replyText(jid, '找不到客戶，請輸入 client 查看清單。'); return; }
            store.setSelectedClient(decision.phone, {id:client.id,name:client.name});
            await replyText(jid, `已選擇客戶：${client.name}。`); return;
          }
          await replyText(jid, clients.length ? `請輸入 client 加上客戶編號選擇客戶：\n${clients.map(c => `${c.id}. ${c.name}`).join('\n')}` : '暫時沒有客戶。'); return;
        }
        if (!decision.image && !decision.document && /^help$/i.test(command)) { await replyText(jid, '指令：menu（選單）、client（客戶）、client 加編號（選擇客戶）、status（狀態）、cancel（取消）、help（說明）。'); return; }
        let selected = session.stage === 'admin' ? store.selectedClient(decision.phone) : null;
        if (selected) {
          const clients = await books('/api/list_clients');
          const current = clients.find(c => String(c.id) === String(selected.id));
          if (current) selected = {id:current.id,name:current.name};
          else { store.setSelectedClient(decision.phone, null); selected = null; }
        }
        if (!decision.image && !decision.document && /^status$/i.test(command)) { await replyText(jid, selected ? `已選擇客戶：${selected.name}。` : '尚未選擇客戶，請輸入 client 選擇。'); return; }
        if (!decision.image && !decision.document && /^cancel$/i.test(command)) { store.clearMenu(decision.phone); await replyText(jid, '已清除選項，請輸入 menu 重新開始。'); return; }
        const greeting = session.stage === 'admin' ? store.greetingFor(decision.phone, decision.text) : {};
        if (greeting.reply) await replyText(jid, greeting.reply);
        if (greeting.consume && !decision.image && !decision.document) return;
        let image = null;
        if (decision.image) {
          const media = unwrapMessage(msg.message).imageMessage;
          const mime = String(media.mimetype || '').split(';')[0].toLowerCase();
          if (!['image/jpeg','image/png','image/webp'].includes(mime)) { await replyText(jid, '請上載 JPEG、PNG 或 WebP 相片。'); return; }
          const limit = 10 * 1024 * 1024;
          if (Number(media.fileLength || 0) > limit) { await replyText(jid, '相片太大，請上載 10 MB 以下嘅相片。'); return; }
          const download = downloadMedia || (await import('@whiskeysockets/baileys')).downloadContentFromMessage;
          const stream = await download(media, 'image');
          const chunks = []; let size = 0;
          for await (const chunk of stream) { size += chunk.length; if (size > limit) throw new Error('Image exceeds 10 MB'); chunks.push(chunk); }
          image = { data:Buffer.concat(chunks), mime };
        }
        let document = null;
        if (decision.document) {
          const media = unwrapMessage(msg.message).documentMessage;
          const mime = String(media.mimetype || '').split(';')[0].toLowerCase();
          const supported = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
          if (!supported.includes(mime)) { await replyText(jid, '請上載 PDF 或 DOCX 文件。'); return; }
          const limit = 20 * 1024 * 1024;
          if (Number(media.fileLength || 0) > limit) { await replyText(jid, '文件太大，請上載 20 MB 以下嘅檔案。'); return; }
          const download = downloadMedia || (await import('@whiskeysockets/baileys')).downloadContentFromMessage;
          const stream = await download(media, 'document');
          const chunks = []; let size = 0;
          for await (const chunk of stream) { size += chunk.length; if (size > limit) throw new Error('Document exceeds 20 MB'); chunks.push(chunk); }
          document = { data:Buffer.concat(chunks), mime, name:String(media.fileName || (mime === 'application/pdf' ? 'document.pdf' : 'document.docx')).replace(/[\\/\x00-\x1f]/g, '_').slice(0, 180) };
        }
        const attachment = document || image;
        if (attachment) {
          const data = attachment.data;
          const valid = image ? (image.mime === 'image/jpeg' ? data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff : image.mime === 'image/png' ? data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : data.toString('ascii',0,4) === 'RIFF' && data.toString('ascii',8,12) === 'WEBP') : (document.mime === 'application/pdf' ? data.subarray(0,5).toString() === '%PDF-' : data[0] === 0x50 && data[1] === 0x4b && data[2] === 0x03 && data[3] === 0x04 && data.includes(Buffer.from('[Content_Types].xml')) && data.includes(Buffer.from('word/')));
          if (!valid) { await replyText(jid, '檔案格式唔符合標示，請重新上載有效嘅相片、PDF 或 DOCX。'); return; }
          const rawName = document?.name || `whatsapp-photo.${image.mime === 'image/png' ? 'png' : image.mime === 'image/webp' ? 'webp' : 'jpg'}`;
          const upCat = session.uploadCategory ? String(session.uploadCategory).trim() : '';
          const upPath = session.uploadFolderPath ? String(session.uploadFolderPath).trim().replace(/^\/+|\/+$/g, '') : '';
          const extMatch = rawName.match(/(\.[a-zA-Z0-9]{1,8})$/);
          const ext = extMatch ? extMatch[1].toLowerCase() : (image ? (image.mime === 'image/png' ? '.png' : image.mime === 'image/webp' ? '.webp' : '.jpg') : '.pdf');
          const globalPrefix = String(store.get().roleMenu?.uploadFilePrefix || '').trim();
          const prefixSrc = globalPrefix || (upPath ? upPath.split('/').pop() : '') || upCat || 'UPLOAD';
          const filePrefix = prefixSrc.toUpperCase().replace(/[^A-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'UPLOAD';
          const hkDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Hong_Kong', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).replace(/-/g, '');
          const shortId = randomBytes(5).toString('base64url').replace(/[^a-zA-Z0-9]/g, '').toLowerCase().slice(0, 7) || String(Date.now()).slice(-7);
          const name = `${filePrefix}_${hkDate}_${shortId}${ext}`;
          const clientFolder = !selected && session.name
            ? String(session.name).trim().replace(/[\\/\x00-\x1f]/g, '_').slice(0, 80)
            : '';
          const effectiveSubpath = [clientFolder, upPath].filter(Boolean).join('/');
          const params = new URLSearchParams({
            client: String(selected?.id || 'unassigned'),
            name,
            source: 'whatsapp',
            ...(session.contactId ? { contact: session.contactId } : {}),
            ...(effectiveSubpath ? { subpath: effectiveSubpath } : {}),
          });
          await books('/files?' + params, {method:'POST',data:attachment.data,mime:attachment.mime});
          if (upCat) {
            const locLabel = selected ? `${selected.name}${upPath ? ' / ' + upPath : ''}` : `Unassigned${effectiveSubpath ? ' / ' + effectiveSubpath.replace(/\//g, ' / ') : ''}`;
            await replyText(jid, `已收到「${upCat}」文件：${name} ✅\n儲存路徑：${locLabel}\n可繼續傳送同類文件，或輸入「0」轉選其他類別、「menu」返回主選單。`);
          } else {
            const locLabel = selected ? selected.name : (clientFolder ? `Unassigned / ${clientFolder}` : '未分類');
            await replyText(jid, `檔案已上載：${name}\n儲存路徑：${locLabel}`);
          }
          return;
        }
        const result = await omb.sendAndWait(store, greeting.text || decision.text, {
          image,
          document,
          phone:decision.phone,
          client:selected,
          persona:store.get().persona,
          onWorking: async () => {
            await replyText(jid, WORKING_TEXT);
          },
        });
        if (greeting.selected && result.status !== 'failed') store.clearMenu(decision.phone);
        await replyText(jid, result.text);
        emit();
      } catch (e) {
        console.error("JournalBot WhatsApp: JournalBot call failed:", e?.message || e);
        await replyText(
          jid,
          "抱歉，暫時未能處理你嘅訊息。請稍後再試，或到網頁版查看。",
        );
      } finally {
        clearInterval(typingTimer);
        await Promise.resolve(sock?.sendPresenceUpdate?.('paused', jid)).catch(() => {});
        busyPhones.delete(decision.phone);
      }
    }
  }

  async function connectLoop() {
    while (!stopping) {
      try {
        status = status === "linked" ? "reconnecting" : "starting";
        qrString = null;
        qrDataUrl = null;
        lastError = null;
        emit();

        const connected = connectFactory
          ? await connectFactory()
          : await defaultConnect();
        sock = connected.sock;
        const saveCreds = connected.saveCreds;
        const DisconnectReason = connected.DisconnectReason || {};

        sock.ev.on("creds.update", saveCreds);
        sock.ev.on("messages.upsert", (u) => {
          if (u?.type !== "notify" && u?.type !== "append") return;
          handleUpsert(u);
        });

        await new Promise((resolve) => {
          const onUpdate = async (update) => {
            const { connection, lastDisconnect, qr } = update || {};
            if (qr) {
              status = "waiting-qr";
              qrString = qr;
              qrDataUrl = await makeQrDataUrl(qr);
              emit();
            }
            if (connection === "open") {
              status = "linked";
              qrString = null;
              qrDataUrl = null;
              try {
                const me = sock.user?.id || sock.authState?.creds?.me?.id;
                if (me) store.setLinkedNumber(me);
              } catch { /* ignore */ }
              emit();
            }
            if (connection === "close") {
              const code = lastDisconnect?.error?.output?.statusCode
                ?? lastDisconnect?.error?.statusCode;
              const loggedOut = code === DisconnectReason.loggedOut || code === 401;
              lastError = loggedOut
                ? "WhatsApp was unlinked. Scan a new QR code."
                : (lastDisconnect?.error?.message || "connection closed");
              status = loggedOut ? "logged-out" : "reconnecting";
              qrString = null;
              qrDataUrl = null;
              emit();
              sock.ev.off("connection.update", onUpdate);
              resolve({ loggedOut, code });
            }
          };
          sock.ev.on("connection.update", onUpdate);
        }).then(async (result) => {
          try { sock?.end?.(); } catch { /* ignore */ }
          sock = null;
          if (stopping) return;
          if (result?.loggedOut) {
            // Stay idle until admin refreshes / user scans again — clear session folder? leave files; Baileys will re-QR.
            status = "logged-out";
            emit();
            await sleep(3000);
          } else {
            await sleep(2000);
          }
        });
      } catch (e) {
        lastError = e?.message || String(e);
        status = "error";
        console.error("JournalBot WhatsApp: bridge error (chat and books still work):", lastError);
        emit();
        await sleep(5000);
      }
    }
  }

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function getState() {
    const snap = store.get();
    return {
      status,
      lastError,
      qrString,
      qrDataUrl,
      linkedNumber: snap.linkedNumber,
      linkedNumberDisplay: snap.linkedNumber ? formatPhoneDisplay(snap.linkedNumber) : null,
      allowlist: snap.allowlist.map((p) => ({ phone: p, display: formatPhoneDisplay(p) })),
      pairingCode: snap.pairingCode,
      pairingCreatedAt: snap.pairingCreatedAt,
      botId: snap.botId,
      threadId: snap.threadId,
    };
  }

  bridgeApi = {
    start() {
      stopping = false;
      // Never throw out of start — JournalBot must keep running.
      connectLoop().catch((e) => {
        console.error("JournalBot WhatsApp: unexpected stop:", e?.message || e);
        status = "error";
        lastError = e?.message || String(e);
        emit();
      });
    },
    stop() {
      stopping = true;
      try { sock?.end?.(); } catch { /* ignore */ }
    },
    async unlink() {
      try { await sock?.logout?.(); } catch { /* ignore */ }
      try { sock?.end?.(); } catch { /* ignore */ }
      sock = null;
      try { rmSync(sessionDir, { recursive: true, force: true }); } catch { /* ignore */ }
      try { store.setLinkedNumber(null); } catch { /* ignore */ }
      qrString = null;
      qrDataUrl = null;
      lastError = null;
      status = "logged-out";
      emit();
      return getState();
    },
    getState,
    sendExternalText,
    chatwoot,
    omb,
    /** Test helper: feed a fake inbound message through the same path. */
    async handleTestMessage(msg) {
      return handleOne(msg);
    },
  };
  return bridgeApi;
}

export { WORKING_TEXT };
