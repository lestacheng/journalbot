(() => {
  let settings = null, currentId = '', models = [], activeTab = 'provider';
  const tabs = () => {
    const isTc = typeof language !== 'undefined' && language === 'tc';
    return `<div class="ios-invoice-tabs" style="margin-top:20px">${[['provider',isTc?'供應商':'Provider'],['ocr',isTc?'OCR 識別引擎':'OCR Engine'],['accounting',isTc?'會計':'Accounting'],['crm','CRM'],['doc_prompts',isTc?'專屬文件指令':'Doc Prompts']].map(([id,label])=>`<button type="button" class="ios-invoice-tab ${activeTab===id?'active':''}" data-ai-section="${id}">${label}</button>`).join('')}</div>`;
  };
  const body = document.getElementById('booksDialogBody');
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  async function request(path, data) {
    const response = await fetch('/auth/ai-settings'+path, data ? {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)} : {});
    const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Request failed'); return result;
  }
  function display(preset) {
    const content = body.querySelector('.admin-content'); if (!content) return;
    const provider = preset?.provider || 'openai', base = preset?.baseUrl || settings.providers[provider], model = preset?.model || '';
    content.innerHTML = `<h3>AI</h3>${tabs()}<div class="admin-section-title">Provider settings</div><div class="admin-settings-group"><div class="admin-settings-row"><span class="admin-settings-label">Preset</span><select id="aiPreset"><option value="">New preset</option>${settings.presets.map(p=>`<option value="${escape(p.id)}" ${p.id===currentId?'selected':''}>${escape(p.name)}${p.isDefault?' (Default)':''}</option>`).join('')}</select></div><label class="admin-settings-row"><span class="admin-settings-label">Preset name</span><input id="aiName" value="${escape(preset?.name||'')}" placeholder="My AI preset"></label><label class="admin-settings-row"><span class="admin-settings-label">Provider</span><select id="aiProvider">${Object.keys(settings.providers).map(p=>`<option value="${escape(p)}" ${p===provider?'selected':''}>${escape(({openai:'OpenAI',anthropic:'Anthropic',gemini:'Google Gemini',openrouter:'OpenRouter',groq:'Groq',deepseek:'DeepSeek',mistral:'Mistral',xai:'xAI',xiaomi:'Xiaomi MiMo',openai_compatible:'OpenAI-compatible',anthropic_compatible:'Anthropic-compatible',qwen_cn:'Alibaba Qwen (China)',qwen_sg:'Alibaba Qwen (Singapore)',qwen_hk:'Alibaba Qwen (Hong Kong)',moonshot_cn:'Moonshot Kimi (China)',moonshot_global:'Moonshot Kimi (International)',zhipu_cn:'Zhipu GLM (China)',zhipu_global:'Z.ai GLM (International)',minimax_cn:'MiniMax (China)',minimax_global:'MiniMax (International)',siliconflow_cn:'SiliconFlow (China)',siliconflow_global:'SiliconFlow (International)',modelscope:'ModelScope',qianfan:'Baidu Qianfan',stepfun:'StepFun',longcat:'Meituan LongCat'})[p])}</option>`).join('')}</select></label><label class="admin-settings-row"><span class="admin-settings-label">API key<span class="admin-settings-help">${preset?'Leave blank to keep the saved key.':'Stored on the server.'}</span></span><input id="aiKey" type="password" autocomplete="new-password" placeholder="API key"></label><label class="admin-settings-row"><span class="admin-settings-label">Base URL</span><input id="aiBase" value="${escape(base)}" ${provider.endsWith('_compatible') ? '' : 'readonly'} placeholder="https://api.example.com/v1"></label><div class="admin-settings-row"><span class="admin-settings-label">Models<span class="admin-settings-help">Test the connection to load available models.</span></span><select id="aiModel"><option value="">Select a model</option>${[...new Set([model,...models].filter(Boolean))].map(m=>`<option value="${escape(m)}" ${m===model?'selected':''}>${escape(m)}</option>`).join('')}</select></div><label class="admin-settings-row"><span class="admin-settings-label">Use as default</span><input id="aiDefault" type="checkbox" ${preset?.isDefault?'checked':''}></label></div><div class="admin-settings-actions"><button class="btn" type="button" id="aiTest">Test connection</button><button class="btn primary" type="button" id="aiSave">Save preset</button></div><p class="admin-settings-help" id="aiResult" role="status"></p>`;
    content.querySelector('#aiPreset').onchange = e => {currentId=e.target.value;models=[];display(settings.presets.find(p=>p.id===currentId));};
    content.querySelector('#aiProvider').onchange = e => {content.querySelector('#aiBase').value=settings.providers[e.target.value];content.querySelector('#aiBase').readOnly=!e.target.value.endsWith('_compatible');content.querySelector('#aiModel').innerHTML='<option value="">Select a model</option>';};
    const values = () => ({id:currentId, name:content.querySelector('#aiName').value,provider:content.querySelector('#aiProvider').value,baseUrl:content.querySelector('#aiBase').value,apiKey:content.querySelector('#aiKey').value,model:content.querySelector('#aiModel').value,isDefault:content.querySelector('#aiDefault').checked});
    content.querySelector('#aiTest').onclick=async e=>{e.target.disabled=true;const status=content.querySelector('#aiResult');status.textContent='Connecting…';try{const result=await request('/test',values()); models=result.models;const select=content.querySelector('#aiModel'), old=select.value; select.innerHTML='<option value="">Select a model</option>'+models.map(m=>`<option value="${escape(m)}">${escape(m)}</option>`).join('');if(models.includes(old))select.value=old;status.textContent=`Connected. ${models.length} models available.`;}catch(err){status.textContent=err.message;}finally{e.target.disabled=false;}};
    content.querySelector('#aiSave').onclick=async e=>{e.target.disabled=true;const status=content.querySelector('#aiResult');try{const result=await request('/save',values());currentId=result.id;settings=await request('');display(settings.presets.find(p=>p.id===currentId));content.querySelector('#aiResult').textContent='Preset saved.';}catch(err){status.textContent=err.message;}finally{e.target.disabled=false;}};
  }
  async function displayPrompt() {
    const content=body.querySelector('.admin-content'); if(!content) return;
    content.innerHTML=`<h3>AI</h3>${tabs()}<div class="admin-section-title">${activeTab==='accounting'?'Accounting':'CRM'} instructions</div><div class="admin-settings-group" style="padding:16px"><label for="aiPrompt" class="admin-settings-label">System prompt</label><p class="admin-settings-help">Instructions sent with new analysis requests.</p><textarea id="aiPrompt" rows="10" style="width:100%;margin-top:12px;box-sizing:border-box"></textarea></div>${activeTab==='accounting'?'<div class="admin-settings-group" style="padding:16px;margin-top:16px"><label for="aiAuditPrompt" class="admin-settings-label">文件智能分類、數據抽取與審計對接 (Document-to-Audit Engine)</label><p class="admin-settings-help">Instructions used when analysing files or folders.</p><textarea id="aiAuditPrompt" rows="10" style="width:100%;margin-top:12px;box-sizing:border-box"></textarea></div>':''}<div class="admin-settings-actions"><button type="button" class="btn primary" id="aiPromptSave">Save</button></div><p id="aiPromptStatus" role="status" class="admin-settings-help"></p>`;
    const area=activeTab; try {const r=await fetch('/auth/ai-prompts');if(!r.ok)throw Error('Unable to load prompt');const prompts=await r.json(); if(activeTab===area && content.querySelector('#aiPrompt')) {content.querySelector('#aiPrompt').value=prompts[area]||'';if(area==='accounting') content.querySelector('#aiAuditPrompt').value=prompts.document_audit||'';}} catch(e){const status=content.querySelector('#aiPromptStatus');if(status)status.textContent=e.message;}
    const save=content.querySelector('#aiPromptSave');if(save) save.onclick=async()=>{save.disabled=true;try{const r=await fetch('/auth/ai-prompts',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({area,prompt:content.querySelector('#aiPrompt').value})});if(!r.ok)throw Error('Unable to save prompt');if(area==='accounting'){const audit=await fetch('/auth/ai-prompts',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({area:'document_audit',prompt:content.querySelector('#aiAuditPrompt').value})});if(!audit.ok)throw Error('Unable to save document instruction');}content.querySelector('#aiPromptStatus').textContent='Saved.';}catch(e){content.querySelector('#aiPromptStatus').textContent=e.message;}finally{save.disabled=false;}};
  }
  async function displayDocPrompts() {
    const content=body.querySelector('.admin-content'); if(!content) return;
    const isTc = typeof language !== 'undefined' && language === 'tc';
    const langParam = isTc ? 'tc' : 'en';
    content.innerHTML=`<h3>AI</h3>${tabs()}<div class="admin-section-title">${isTc?'各類文件專屬香港會計師指令':'Specialist document prompts'}</div><p class="admin-settings-help" style="margin:4px 0 12px">${isTc?'系統會自動辨識上載檔案的類別（銀行月結單、貸款、IR56B 薪酬、利得稅計算表、收入收據、開支帳單等），並自動套用對應的香港會計師專屬指令。':'JournalBot automatically detects each uploaded file\'s category (Bank Statement, Loan, IR56B Payroll, Tax Computation, Revenue Receipt, Expense Bill, etc.) and applies its specialist Hong Kong CPA prompt.'}</p><div id="aiDocPromptMount"><p class="hint">${isTc?'載入中…':'Loading specialist prompts…'}</p></div>`;
    const mount=content.querySelector('#aiDocPromptMount');
    try {
      const r=await fetch('/books/doc-prompts?lang='+langParam);
      const data=await r.json();
      if(!r.ok) throw Error(data.error||'Unable to load document prompts');
      let selected=data.categories[0]?.id||'07_PRIOR_YEAR';
      const draw=()=>{
        const isCustom=Boolean(data.custom && data.custom[selected]);
        mount.innerHTML=`<div class="admin-settings-group" style="padding:16px"><label class="admin-settings-label">${isTc?'文件類別':'Document category'}<select id="aiDocCat" style="margin-top:6px;width:100%">${data.categories.map(c=>`<option value="${escape(c.id)}" ${c.id===selected?'selected':''}>${escape(c.label)}${data.custom?.[c.id]?(isTc?'（自訂）':' (Custom)'):''}</option>`).join('')}</select></label><label for="aiDocPromptText" class="admin-settings-label" style="display:block;margin-top:12px">${isTc?'專屬指令':'Specialist prompt'} ${isCustom?`<span class="badge">${isTc?'自訂':'Custom'}</span>`:`<span class="badge">${isTc?'香港會計師預設':'HK CPA Default'}</span>`}</label><textarea id="aiDocPromptText" rows="10" style="width:100%;margin-top:8px;box-sizing:border-box">${escape(data.prompts[selected]||'')}</textarea></div><div class="admin-settings-actions" style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn primary" id="aiDocPromptSave">${isTc?'儲存指令':'Save prompt'}</button><button type="button" class="btn" id="aiDocPromptReset">${isTc?'重設為香港會計師預設值':'Reset to HK CPA default'}</button></div><p id="aiDocPromptStatus" role="status" class="admin-settings-help"></p>`;
        mount.querySelector('#aiDocCat').onchange=e=>{selected=e.target.value;draw();};
        const st=mount.querySelector('#aiDocPromptStatus');
        mount.querySelector('#aiDocPromptSave').onclick=async e=>{
          e.target.disabled=true;
          try {
            const promptVal=mount.querySelector('#aiDocPromptText').value;
            const res=await fetch('/books/doc-prompts',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({category:selected,prompt:promptVal,lang:langParam})});
            const d=await res.json(); if(!res.ok) throw Error(d.error||'Save failed');
            data.prompts[selected]=d.prompt; data.custom=data.custom||{}; data.custom[selected]=d.prompt;
            draw(); mount.querySelector('#aiDocPromptStatus').textContent=(isTc?'已儲存 ':'Saved specialist prompt for ')+selected+'.';
          } catch(err){ if(st) st.textContent=err.message; } finally { e.target.disabled=false; }
        };
        mount.querySelector('#aiDocPromptReset').onclick=async e=>{
          if(!confirm(isTc?('確定將 '+selected+' 重設為內置香港會計師預設指令？'):('Reset '+selected+' back to the built-in HK CPA default prompt?'))) return;
          e.target.disabled=true;
          try {
            const res=await fetch('/books/doc-prompts',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({category:selected,reset:true,lang:langParam})});
            const d=await res.json(); if(!res.ok) throw Error(d.error||'Reset failed');
            data.prompts[selected]=d.prompt; if(data.custom) delete data.custom[selected];
            draw(); mount.querySelector('#aiDocPromptStatus').textContent=(isTc?'已重設 ':'Reset ')+selected+(isTc?' 為香港會計師預設指令。':' to HK CPA default.');
          } catch(err){ if(st) st.textContent=err.message; } finally { e.target.disabled=false; }
        };
      };
      draw();
    } catch(e){ mount.innerHTML='<p class="bad">'+escape(e.message)+'</p>'; }
  }
  async function displayOcrSettings() {
    const content = body.querySelector('.admin-content'); if (!content) return;
    const isTc = typeof language !== 'undefined' && language === 'tc';
    const L = (tc, en) => (isTc ? tc : en);
    content.innerHTML = `<h3>AI</h3>${tabs()}<div class="admin-section-title">${L('三層混合文件識別與 Vision LLM OCR 設定', '3-Tier Hybrid Document Extraction & Vision LLM OCR')}</div><p class="admin-settings-help" style="margin:4px 0 12px">${L('非 .pdf / .xlsx / .docx 格式（如 WhatsApp 單據相片 JPG/PNG/WEBP）會優先使用 Vision LLM 精準識別；您亦可自由開關 Tier 1 原生提取，決定是否交由 LLM 處理全部 PDF。', 'All non-.pdf/.xlsx/.docx files (e.g. WhatsApp receipt photos JPG/PNG/WEBP) automatically use Vision LLM OCR. You can also toggle Tier 1 off if you want the Vision LLM to handle all PDFs too.')}</p><div id="aiOcrMount"><p class="hint">${L('載入中…', 'Loading…')}</p></div>`;
    const mount = content.querySelector('#aiOcrMount');
    try {
      const r = await fetch('/books/ocr-settings');
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Unable to load OCR settings');
      const s = d.settings || {};
      const presets = d.presets || [];
      mount.innerHTML = `
        <div class="admin-settings-group">
          <label class="admin-settings-row">
            <span class="admin-settings-label">${L('Tier 1 — 原生數碼文字提取（.pdf / .xlsx / .docx）', 'Tier 1 — Native Digital Extraction (.pdf / .xlsx / .docx)')}<span class="admin-settings-help">${L('開啟：數碼 PDF、Excel 及 Word 直接提取原生文字（100% 準確、免 Token）；關閉：所有 PDF 均轉為圖片交由 Vision LLM 識別。', 'On: clean digital PDFs, Excel & Word extract natively (100% exact, 0 tokens). Off: all PDFs are rendered and sent to Vision LLM OCR.')}</span></span>
            <input id="ocrTier1" type="checkbox" ${s.enable_tier1_native !== false ? 'checked' : ''}>
          </label>
          <label class="admin-settings-row">
            <span class="admin-settings-label">${L('Tier 2 — Vision LLM 智能 OCR（圖片及掃描 PDF）', 'Tier 2 — Vision LLM OCR (Images & Scanned PDFs)')}<span class="admin-settings-help">${L('所有非 .pdf / .xlsx / .docx 圖片格式（JPG/PNG/WEBP）及掃描 PDF 自動使用多模態 Vision LLM 辨識繁中、英文及表格。', 'All non-.pdf/.xlsx/.docx images (JPG/PNG/WEBP) and scanned PDFs use Vision LLM for high-accuracy Traditional Chinese, English & tables.')}</span></span>
            <input id="ocrVision" type="checkbox" ${s.enable_vision_llm !== false ? 'checked' : ''}>
          </label>
          <label class="admin-settings-row">
            <span class="admin-settings-label">${L('Tier 3 — 本地 Tesseract 備援 OCR', 'Tier 3 — Local Tesseract Fallback OCR')}<span class="admin-settings-help">${L('當 Vision LLM 未設定、關閉或連線逾時時自動備援，避免後台批量任務中斷。', 'Fallback when Vision LLM is disabled, unconfigured, or times out so background jobs never stall.')}</span></span>
            <input id="ocrTesseract" type="checkbox" ${s.enable_tesseract_fallback !== false ? 'checked' : ''}>
          </label>
          <label class="admin-settings-row">
            <span class="admin-settings-label">${L('Vision LLM 模型預設', 'Vision LLM Preset')}<span class="admin-settings-help">${L('留空則自動使用系統預設 AI 模型。', 'Leave default to use your active Default AI preset.')}</span></span>
            <select id="ocrPreset">
              <option value="">${L('跟隨系統預設 AI 模型', 'Use Default AI Preset')}</option>
              ${presets.map(p => `<option value="${escape(p.id)}" ${p.id === (s.preset_id || '') ? 'selected' : ''}>${escape(p.name)} (${escape(p.model)})${p.isDefault ? L(' · 預設', ' · Default') : ''}</option>`).join('')}
            </select>
          </label>
          <label class="admin-settings-row">
            <span class="admin-settings-label">${L('掃描 PDF 最多識別頁數', 'Max Scanned PDF Pages per File')}<span class="admin-settings-help">${L('每份掃描 PDF 最多轉交 Vision LLM 的頁數（1–20）。', 'Max pages per scanned PDF sent to Vision LLM (1–20).')}</span></span>
            <input id="ocrMaxPages" type="number" min="1" max="20" value="${Number(s.max_pdf_pages || 6)}" style="width:90px">
          </label>
        </div>
        <div class="admin-settings-actions"><button type="button" class="btn primary" id="ocrSaveBtn">${L('儲存 OCR 設定', 'Save OCR Settings')}</button></div>
        <p id="ocrStatus" role="status" class="admin-settings-help"></p>
      `;
      const saveBtn = mount.querySelector('#ocrSaveBtn');
      const st = mount.querySelector('#ocrStatus');
      saveBtn.onclick = async () => {
        saveBtn.disabled = true;
        try {
          const payload = {
            enable_tier1_native: mount.querySelector('#ocrTier1').checked,
            enable_vision_llm: mount.querySelector('#ocrVision').checked,
            enable_tesseract_fallback: mount.querySelector('#ocrTesseract').checked,
            preset_id: mount.querySelector('#ocrPreset').value,
            max_pdf_pages: Number(mount.querySelector('#ocrMaxPages').value) || 6,
          };
          const res = await fetch('/books/ocr-settings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
          const out = await res.json();
          if (!res.ok) throw new Error(out.error || 'Save failed');
          st.textContent = L('✅ 已儲存 OCR 引擎設定。', '✅ OCR settings saved.');
        } catch (err) {
          st.textContent = err.message || String(err);
        } finally {
          saveBtn.disabled = false;
        }
      };
    } catch (e) {
      mount.innerHTML = '<p class="bad">' + escape(e.message) + '</p>';
    }
  }
  body.addEventListener('click', e=>{const b=e.target.closest('[data-ai-section]');if(!b)return;activeTab=b.dataset.aiSection;if(activeTab==='provider') display(settings.presets.find(p=>p.id===currentId));else if(activeTab==='ocr') displayOcrSettings();else if(activeTab==='doc_prompts') displayDocPrompts();else displayPrompt();});
  body.addEventListener('click', async e => { if (!e.target.closest('[data-admin-tab="AI"]')) return; currentId=''; models=[]; activeTab='provider'; try {settings=await request(''); if(body.querySelector('[data-admin-tab="AI"][aria-selected="true"]')) display();}catch(err){const el=body.querySelector('.admin-content');if(el)el.insertAdjacentHTML('beforeend','<p class="bad">'+escape(err.message)+'</p>');} });
})();
