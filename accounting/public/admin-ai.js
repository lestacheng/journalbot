(() => {
  let settings = null, currentId = '', models = [], activeTab = 'provider';
  const tabs = () => `<div class="ios-invoice-tabs" style="margin-top:20px">${[['provider','Provider'],['accounting','Accounting'],['crm','CRM'],['doc_prompts','Doc Prompts']].map(([id,label])=>`<button type="button" class="ios-invoice-tab ${activeTab===id?'active':''}" data-ai-section="${id}">${label}</button>`).join('')}</div>`;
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
  body.addEventListener('click', e=>{const b=e.target.closest('[data-ai-section]');if(!b)return;activeTab=b.dataset.aiSection;if(activeTab==='provider') display(settings.presets.find(p=>p.id===currentId));else if(activeTab==='doc_prompts') displayDocPrompts();else displayPrompt();});
  body.addEventListener('click', async e => { if (!e.target.closest('[data-admin-tab="AI"]')) return; currentId=''; models=[]; activeTab='provider'; try {settings=await request(''); if(body.querySelector('[data-admin-tab="AI"][aria-selected="true"]')) display();}catch(err){const el=body.querySelector('.admin-content');if(el)el.insertAdjacentHTML('beforeend','<p class="bad">'+escape(err.message)+'</p>');} });
})();
