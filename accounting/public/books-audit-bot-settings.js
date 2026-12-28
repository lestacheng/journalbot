// Audit -> Bot Settings: Split-pane WhatsApp CS Bot & Gateway configuration (horizontal setting-row card style)
(function () {
  let activeCat = "access";
  let cachedState = null;

  const CATS = [
    { id: "access", label: "Access", sub: "Password policy, expiry duration, and WhatsApp verification prompts" },
    { id: "greeting", label: "Greeting", sub: "Welcome message, name prompt, and onboarding text" },
    { id: "menu", label: "Menu", sub: "Client menu options, sub-menus, folder paths, and filename prefix" },
    { id: "pairing", label: "Pairing", sub: "WhatsApp number connection, QR code, link code, and allowed phones" },
    { id: "ai", label: "AI Provider", sub: "OpenMausBot provider, model selection, and AI bot persona" },
    { id: "chatwoot", label: "Chatwoot", sub: "Two-way Chatwoot inbox sync and human handoff controls" },
  ];

  const DEFAULT_UPLOAD_OPTS = [
    { label: "Statutory doc", folderPath: "01_STATUTORY" },
    { label: "Banking doc", folderPath: "02_BANKING" },
    { label: "Revenue doc", folderPath: "03_REVENUE" },
    { label: "Expense receipt", folderPath: "04_EXPENSES" },
    { label: "Payroll (IR56B/IR56M/MPF/Payroll receipt)", folderPath: "05_PAYROLL" },
    { label: "Fixed asset", folderPath: "06_FIXED_ASSETS" },
    { label: "Prior year audit report", folderPath: "07_PRIOR_AUDIT" },
  ];

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function notice(msg, ok = true) {
    if (typeof showNotice === "function") showNotice(msg, ok);
    else alert(msg);
  }

  async function waGetStatus() {
    const r = await fetch("/whatsapp/api/status", { credentials: "same-origin" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok && r.status === 403) throw new Error("Only admins can manage Bot Settings.");
    return j;
  }

  async function waPost(action, body = {}) {
    const r = await fetch("/whatsapp/api/" + action, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Failed to save settings.");
    return j;
  }

  function ensureStyles() {
    const existing = document.getElementById("jb-bot-settings-style");
    if (existing) existing.remove();
    const st = document.createElement("style");
    st.id = "jb-bot-settings-style";
    st.textContent = [
      ".bs-shell{display:grid;grid-template-columns:128px minmax(0,1fr);gap:12px;align-items:start}",
      ".bs-side{background:transparent;border:0;padding:2px 0;position:sticky;top:12px;display:flex;flex-direction:column;gap:2px}",
      ".bs-side button{display:block;width:100%;text-align:left;border:0;background:transparent;border-radius:8px;padding:8px 11px;font:inherit;font-size:13px;font-weight:500;cursor:pointer;color:#334155;line-height:1.3;transition:background-color .14s,color .14s}",
      ".bs-side button:hover{background:rgba(148,163,184,.16);color:#0f172a}",
      ".bs-side button.on{background:#dbeafe;color:#1d63dc;font-weight:600}",
      ".bs-main{background:#ffffff;border:1px solid rgba(148,163,184,.2);border-radius:18px;padding:24px 28px 30px;box-shadow:0 2px 12px rgba(15,23,42,.04);min-width:0}",
      ".bs-head{margin:0 0 18px}",
      ".bs-head h1{margin:0 0 4px;font-size:22px;font-weight:700;letter-spacing:-.02em;color:#0f172a}",
      ".bs-head p{margin:0;font-size:13px;color:#64748b}",
      ".bs-sec-title{margin:20px 0 8px;font-size:13.5px;font-weight:700;color:#1e293b}",
      ".bs-sec-title:first-of-type{margin-top:4px}",
      ".bs-group{background:#ffffff;border:1px solid #e5e7eb;border-radius:14px;overflow:hidden;margin-bottom:16px}",
      ".bs-group[hidden]{display:none}",
      ".bs-item{display:flex;align-items:center;justify-content:space-between;gap:24px;padding:15px 18px;border-bottom:1px solid #f1f5f9}",
      ".bs-item.is-top{align-items:flex-start}",
      ".bs-item:last-child{border-bottom:0}",
      ".bs-item[hidden]{display:none}",
      ".bs-item-info{flex:1 1 240px;min-width:0}",
      ".bs-item-lbl{font-size:13.5px;font-weight:600;color:#0f172a;line-height:1.35}",
      ".bs-item-sub{font-size:12.5px;color:#64748b;margin-top:3px;line-height:1.4}",
      ".bs-item-ctrl{flex:0 1 380px;width:380px;max-width:100%;display:flex;align-items:center;justify-content:flex-end;gap:8px}",
      ".bs-item-ctrl.is-wide{flex:0 1 460px;width:460px}",
      ".bs-item-ctrl input[type=text],.bs-item-ctrl input[type=number],.bs-item-ctrl input[type=url],.bs-item-ctrl input[type=password],.bs-item-ctrl select,.bs-item-ctrl textarea{width:100%;padding:8px 12px;border:1px solid #d1d5db;border-radius:9px;background:#fff;color:#0f172a;font:inherit;font-size:13px}",
      ".bs-item-ctrl input:focus,.bs-item-ctrl select:focus,.bs-item-ctrl textarea:focus{outline:none;border-color:#2563eb;box-shadow:0 0 0 3px rgba(37,99,235,.12)}",
      ".bs-item-ctrl textarea{resize:vertical;line-height:1.45}",
      ".bs-item-ctrl input[type=checkbox]{width:16px;height:16px;margin:0;cursor:pointer;accent-color:#1d63dc}",
      ".bs-item-foot{display:flex;justify-content:flex-end;align-items:center;gap:8px;padding:11px 18px;background:#fafbfc;border-top:1px solid #f1f5f9}",
      ".bs-tbl-wrap{padding:14px 18px}",
      ".bs-tbl{width:100%;border-collapse:collapse;background:#fff;border:1px solid #e5e7eb;border-radius:10px;overflow:hidden}",
      ".bs-tbl th{background:#f8fafc;color:#64748b;font-size:12px;font-weight:600;text-align:left;padding:9px 12px;border-bottom:1px solid #e5e7eb}",
      ".bs-tbl td{padding:8px 12px;border-bottom:1px solid #f1f5f9;vertical-align:middle;font-size:13px}",
      ".bs-tbl tr:last-child td{border-bottom:0}",
      ".bs-pill{display:inline-flex;align-items:center;padding:4px 12px;border-radius:999px;font-size:12px;font-weight:600;background:#f1f5f9;color:#475569}",
      ".bs-pill.ok{background:#dcfce7;color:#15803d}",
      ".bs-code{display:inline-block;padding:6px 14px;border-radius:9px;background:#0f172a;color:#fff;font-family:ui-monospace,monospace;font-size:16px;font-weight:700;letter-spacing:.08em}",
      ".bs-qr{max-width:200px;border:1px solid #e2e8f0;border-radius:12px;padding:8px;background:#fff;display:block}",
      ".bs-fp-bg{position:fixed;inset:0;z-index:1200;background:rgba(15,23,42,.38);display:flex;align-items:center;justify-content:center;padding:16px}",
      ".bs-fp-bg[hidden]{display:none}",
      ".bs-fp-box{width:min(560px,100%);max-height:82vh;background:#fff;border-radius:16px;box-shadow:0 20px 50px rgba(15,23,42,.22);display:flex;flex-direction:column;overflow:hidden;border:1px solid #e2e8f0}",
      ".bs-collapse{display:grid;grid-template-rows:1fr;opacity:1;transition:grid-template-rows .26s cubic-bezier(.22,1,.36,1),opacity .22s ease}",
      ".bs-collapse > .bs-collapse-inner{overflow:hidden;min-height:0}",
      ".bs-collapse.is-collapsed{grid-template-rows:0fr;opacity:0;pointer-events:none}",
      ".bs-collapse-item{display:grid;grid-template-rows:1fr;opacity:1;border-top:1px solid #f1f5f9;transition:grid-template-rows .26s cubic-bezier(.22,1,.36,1),opacity .22s ease,border-color .22s ease}",
      ".bs-collapse-item > .bs-collapse-inner{overflow:hidden;min-height:0}",
      ".bs-collapse-item > .bs-collapse-inner > .bs-item{border-bottom:0}",
      ".bs-collapse-item.is-collapsed{grid-template-rows:0fr;opacity:0;border-top-color:transparent;pointer-events:none}",
      "@media (max-width:900px){.bs-shell{grid-template-columns:1fr}.bs-side{position:static;flex-direction:row;overflow-x:auto;padding-bottom:6px}.bs-side button{width:auto;white-space:nowrap}.bs-item{flex-direction:column;align-items:stretch;gap:10px}.bs-item-ctrl,.bs-item-ctrl.is-wide{width:100%;flex:1 1 auto;justify-content:flex-start}}",
    ].join("");
    document.head.appendChild(st);
  }

  function genRandHex() {
    const a = new Uint8Array(18);
    crypto.getRandomValues(a);
    return Array.from(a, (x) => x.toString(16).padStart(2, "0")).join("");
  }

  function getRoleMenuPayload(st, overrides = {}) {
    const rm = st.roleMenu || {};
    const curOpts = Array.isArray(rm.clientOptions) && rm.clientOptions.length
      ? (rm.clientOptions.length === 4 ? [...rm.clientOptions, "Logout"] : rm.clientOptions)
      : ["上載文件", "新申請", "查詢進度", "其他查詢", "Logout"];
    const curUpOpts = Array.isArray(rm.uploadOptions) && rm.uploadOptions.length ? rm.uploadOptions : DEFAULT_UPLOAD_OPTS;
    return {
      prompt: rm.prompt || "請選擇登入身份：",
      admin: rm.admin || "管理員",
      client: rm.client || "客戶",
      greetingMessage: st.greeting?.message || "你好，歡迎使用 JournalBot！請問有咩可以幫到你？",
      namePrompt: rm.namePrompt || "請問點樣稱呼你？",
      clientPrompt: rm.clientPrompt || "請問你想辦理咩事？",
      clientOptions: curOpts,
      clientOptionsHidden: Array.isArray(rm.clientOptionsHidden) ? [...rm.clientOptionsHidden] : curOpts.map(() => false),
      clientOptionSubmenus: Array.isArray(rm.clientOptionSubmenus)
        ? rm.clientOptionSubmenus
        : curOpts.map((_, i) => (i === 0 ? curUpOpts : [])),
      uploadPrompt: rm.uploadPrompt || "請選擇要上載嘅文件類別：",
      uploadOptions: curUpOpts,
      uploadReply: rm.uploadReply || "已選擇「{category}」📁\n請直接傳送相片、PDF 或 DOCX 文件；完成後可輸入「0」轉選其他類別，或輸入「menu」返回主選單。",
      uploadFilePrefix: rm.uploadFilePrefix || "",
      ...overrides,
    };
  }

  function row(label, sub, ctrlHtml, opts = {}) {
    const cls = "bs-item" + (opts.top ? " is-top" : "");
    const ctrlCls = "bs-item-ctrl" + (opts.wide ? " is-wide" : "");
    const idAttr = opts.id ? ` id="${opts.id}"` : "";
    const hidAttr = opts.hidden ? " hidden" : "";
    return `<div class="${cls}"${idAttr}${hidAttr}>
      <div class="bs-item-info">
        <div class="bs-item-lbl">${label}</div>
        ${sub ? `<div class="bs-item-sub">${sub}</div>` : ""}
      </div>
      <div class="${ctrlCls}">${ctrlHtml}</div>
    </div>`;
  }

  function renderAccessPane(st) {
    const reqPw = st.requirePassword !== false;
    const reqCl = st.requireClientPassword !== false;
    const allowAd = Boolean(st.allowAdminInMenu);
    const expiryMin = Math.max(1, Math.round(Number(st.passwordExpiryMinutes) || 720));
    const expiryLbl = st.passwordExpiryLabel || (expiryMin < 60 ? `${expiryMin} 分鐘` : `${Math.round(expiryMin / 60)} 小時`);
    const presets = [
      [15, "15 minutes"], [30, "30 minutes"], [60, "1 hour"], [120, "2 hours"],
      [360, "6 hours"], [720, "12 hours"], [1440, "24 hours (1 day)"], [10080, "7 days"],
    ];
    const isPreset = presets.some(([m]) => m === expiryMin);
    const pm = st.passwordMessages || {};
    const verifiedVal = pm.verified === "驗證成功，有效期為 12 小時。" ? "驗證成功，有效期為 {expiry}。" : (pm.verified || "驗證成功，有效期為 {expiry}。");

    return `
      <div class="bs-sec-title">Password Policy</div>
      <div class="bs-group">
        ${row("Required password", "Require WhatsApp users to verify with a password before chatting", `<input type="checkbox" id="bsReqPw"${reqPw ? " checked" : ""} />`)}
        <div class="bs-collapse-item${reqPw ? "" : " is-collapsed"}" id="bsRowClientChk"><div class="bs-collapse-inner">
          ${row("Client password", "Require clients to enter the client access password", `<input type="checkbox" id="bsReqClientPw"${reqCl ? " checked" : ""} />`)}
        </div></div>
        <div class="bs-collapse-item${reqPw ? "" : " is-collapsed"}" id="bsRowAdminChk"><div class="bs-collapse-inner">
          ${row("Admin login in menu", "Show Admin login option in the initial WhatsApp menu", `<input type="checkbox" id="bsAllowAdmin"${allowAd ? " checked" : ""} />`)}
        </div></div>
      </div>

      <div class="bs-collapse${reqPw && (reqCl || allowAd) ? "" : " is-collapsed"}" id="bsPasswordsBlock"><div class="bs-collapse-inner">
        <div class="bs-sec-title">Passwords</div>
        <div class="bs-group">
          <div class="bs-collapse${reqPw && reqCl ? "" : " is-collapsed"}" id="bsClientPwWrap"><div class="bs-collapse-inner">
            <form id="bsClientPwForm">
              ${row(
                "Client access password",
                st.accessConfigured ? `Configured · Verification lasts ${esc(expiryLbl)}` : "12–128 characters, no spaces",
                `<input id="bsClientPwInput" name="password" type="text" autocomplete="off" minlength="12" maxlength="128" required placeholder="At least 12 characters" style="flex:1" /><button type="button" class="btn" id="bsGenClientPw">Generate</button><button type="submit" class="btn primary">Save</button>`,
                { wide: true }
              )}
            </form>
          </div></div>
          <div class="bs-collapse-item${reqPw && allowAd ? "" : " is-collapsed"}" id="bsAdminPwWrap"><div class="bs-collapse-inner">
            <form id="bsAdminPwForm">
              ${row(
                "Admin menu password",
                st.adminAccessConfigured ? "Configured · Must differ from client password" : "12–128 characters, no spaces",
                `<input id="bsAdminPwInput" name="password" type="text" autocomplete="off" minlength="12" maxlength="128" required placeholder="At least 12 characters" style="flex:1" /><button type="button" class="btn" id="bsGenAdminPw">Generate</button><button type="submit" class="btn primary">Save</button>`,
                { wide: true }
              )}
            </form>
          </div></div>
        </div>
      </div></div>

      <div class="bs-collapse${reqPw ? "" : " is-collapsed"}" id="bsPwMsgSec"><div class="bs-collapse-inner">
        <div class="bs-sec-title">Expiry &amp; WhatsApp Response Text</div>
        <form id="bsPwMsgForm" class="bs-group">
          ${row(
            "Password expiry period",
            `Currently valid for ${esc(expiryLbl)}`,
            `<select id="bsExpiryPreset" style="width:auto;min-width:170px">${presets.map(([m, l]) => `<option value="${m}"${expiryMin === m ? " selected" : ""}>${esc(l)}</option>`).join("")}<option value="custom"${!isPreset ? " selected" : ""}>Custom…</option></select><input id="bsExpiryMin" name="expiryMinutes" type="number" min="1" max="43200" required value="${expiryMin}" style="width:105px" /><span style="font-size:12px;color:#64748b">min</span>`,
            { wide: true }
          )}
          ${row("Ask for password", "Sent when an unverified user messages the bot", `<input name="prompt" type="text" maxlength="500" required value="${esc(pm.prompt || "你好！請輸入管理員提供嘅密碼以繼續。")}" />`, { wide: true })}
          ${row("Password verified", "Use <code>{expiry}</code> to insert the configured duration", `<input name="verified" type="text" maxlength="500" required value="${esc(verifiedVal)}" />`, { wide: true })}
          ${row("Ask for admin password", "Sent after selecting Admin in the role menu", `<input name="adminPrompt" type="text" maxlength="500" required value="${esc(pm.adminPrompt || "請輸入管理員密碼。")}" />`, { wide: true })}
          ${row("Incorrect admin password", "Sent when the admin password does not match", `<input name="adminInvalid" type="text" maxlength="500" required value="${esc(pm.adminInvalid || "管理員密碼不正確，請再試。")}" />`, { wide: true })}
          ${row("Too many failed attempts", "Sent when rate-limited for 15 minutes", `<input name="locked" type="text" maxlength="500" required value="${esc(pm.locked || "驗證次數過多，請 15 分鐘後再試。")}" />`, { wide: true })}
          <div class="bs-item-foot"><button type="submit" class="btn primary">Save changes</button></div>
        </form>
      </div></div>`;
  }

  function renderGreetingPane(st) {
    const p = getRoleMenuPayload(st);
    const showAdmin = st.requirePassword !== false && Boolean(st.allowAdminInMenu);
    return `
      <div class="bs-sec-title">Onboarding &amp; Greeting</div>
      <form id="bsGreetingForm" class="bs-group">
        ${row("歡迎訊息", "Shown on first message when password is not required", `<input name="greetingMessage" type="text" maxlength="300" value="${esc(p.greetingMessage)}" />`, { wide: true })}
        ${row("詢問姓名", "Prompt asking the client for their name", `<input name="namePrompt" type="text" maxlength="300" required value="${esc(p.namePrompt)}" />`, { wide: true })}
        ${row("客戶選單提示", "Header line shown above the numbered client options", `<input name="clientPrompt" type="text" maxlength="300" required value="${esc(p.clientPrompt)}" />`, { wide: true })}
        ${showAdmin ? row("身份選擇提示", "Prompt shown when both Admin & Client roles are enabled", `<input name="prompt" type="text" maxlength="300" required value="${esc(p.prompt)}" />`, { wide: true }) : ""}
        ${showAdmin ? row("管理員選項", "Label for option 1 (Admin)", `<input name="admin" type="text" maxlength="300" required value="${esc(p.admin)}" />`, { wide: true }) : ""}
        ${showAdmin ? row("客戶選項", "Label for option 2 (Client)", `<input name="client" type="text" maxlength="300" required value="${esc(p.client)}" />`, { wide: true }) : ""}
        <div class="bs-item-foot"><button type="submit" class="btn primary">Save changes</button></div>
      </form>`;
  }

  const EYE_ON_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-6.5 0-10-7-10-7a21.8 21.8 0 0 1 5.06-5.94"/><path d="M9.9 4.24A10.94 10.94 0 0 1 12 5c6.5 0 10 7 10 7a21.8 21.8 0 0 1-3.17 4.27"/><path d="M1 1l22 22"/></svg>';
  const SUBMENU_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h10M4 18h10M18 12v6M15 15h6"/></svg>';

  function renderSubRowHtml(item, idx) {
    const lbl = typeof item === "string" ? item : (item?.label || "");
    const fp = typeof item === "string" ? "" : (item?.folderPath || "");
    return `<tr class="bs-sub-row">
      <td style="width:32px;text-align:center;color:#64748b;font-weight:600">${idx + 1}</td>
      <td><input type="text" class="bs-sub-lbl" value="${esc(lbl)}" placeholder="e.g. Statutory doc" style="width:100%;padding:6px 10px;border:1px solid #d1d5db;border-radius:8px;font:inherit;font-size:12.5px" /></td>
      <td><div style="display:flex;gap:6px;align-items:center">
        <input type="text" class="bs-sub-path" value="${esc(fp)}" placeholder="Optional folder path (e.g. 01_STATUTORY)" style="flex:1;min-width:0;padding:6px 10px;border:1px solid #d1d5db;border-radius:8px;font-family:ui-monospace,monospace;font-size:12px" />
        <button type="button" class="btn" data-bs-sub-browse style="height:30px;min-height:30px;padding:0 9px;font-size:12px;white-space:nowrap">📁 Browse</button>
      </div></td>
      <td style="width:32px;text-align:center"><button type="button" class="btn" data-bs-del-sub title="Remove" style="height:26px;min-height:26px;width:26px;padding:0">✕</button></td>
    </tr>`;
  }

  function renderMenuOptRowHtml(opt, numLabel, hidden, subItems = []) {
    const subs = Array.isArray(subItems) ? subItems : [];
    const cnt = subs.length;
    return `<div class="bs-menu-opt-block" data-hidden="${hidden ? "1" : "0"}" style="margin-bottom:8px">
      <div class="bs-menu-opt-row" style="display:flex;align-items:center;gap:8px;${hidden ? "opacity:.52;" : ""}">
        <span class="bs-menu-opt-num" style="width:24px;height:24px;border-radius:50%;background:#f1f5f9;color:${hidden ? "#94a3b8" : "#475569"};font-size:12px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex:0 0 24px">${numLabel}</span>
        <input type="text" class="bs-menu-opt-inp" value="${esc(opt)}" maxlength="150" required placeholder="Option label…" style="flex:1;${hidden ? "text-decoration:line-through;color:#64748b;" : ""}" />
        <button type="button" class="btn" data-bs-sub-toggle title="Add / edit sub-menu" style="height:28px;min-height:28px;padding:0 10px;font-size:12px;gap:5px;flex:0 0 auto;display:inline-flex;align-items:center">${SUBMENU_SVG}<span>Sub-menu${cnt ? " (" + cnt + ")" : ""}</span></button>
        <button type="button" class="btn" data-bs-toggle-mopt title="${hidden ? "Hidden in WhatsApp — click to show" : "Visible in WhatsApp — click to hide"}" style="height:28px;min-height:28px;width:28px;padding:0;flex:0 0 28px;display:inline-flex;align-items:center;justify-content:center">${hidden ? EYE_OFF_SVG : EYE_ON_SVG}</button>
        <button type="button" class="btn" data-bs-del-mopt title="Remove" style="height:28px;min-height:28px;width:28px;padding:0;flex:0 0 28px">✕</button>
      </div>
      <div class="bs-collapse is-collapsed" data-bs-sub-panel><div class="bs-collapse-inner">
        <div style="margin:8px 0 6px 32px;padding:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px">
          <table class="bs-tbl" style="margin-bottom:8px">
            <thead><tr><th style="width:32px;text-align:center">#</th><th>子選單名稱（WhatsApp 顯示）</th><th>Files 儲存資料夾路徑（Folder Path）</th><th style="width:32px"></th></tr></thead>
            <tbody class="bs-sub-tbody">${subs.map((it, j) => renderSubRowHtml(it, j)).join("")}</tbody>
          </table>
          <button type="button" class="btn" data-bs-add-sub style="height:28px;min-height:28px;padding:0 10px;font-size:12px">+ Add sub-menu item</button>
        </div>
      </div></div>
    </div>`;
  }

  function renderMenuPane(st) {
    const p = getRoleMenuPayload(st);
    const hiddenFlags = Array.isArray(p.clientOptionsHidden) ? p.clientOptionsHidden : [];
    const allSubs = Array.isArray(p.clientOptionSubmenus) ? p.clientOptionSubmenus : [];
    let visNum = 0;
    const optRows = (p.clientOptions || []).map((opt, i) => {
      const isHidden = Boolean(hiddenFlags[i]);
      const lbl = isHidden ? "—" : String(++visNum);
      const subs = i === 0 ? (p.uploadOptions || []) : (Array.isArray(allSubs[i]) ? allSubs[i] : []);
      return renderMenuOptRowHtml(opt, lbl, isHidden, subs);
    }).join("");
    return `
      <div class="bs-sec-title">Client Menu &amp; Sub-menus</div>
      <form id="bsMenuForm" class="bs-group">
        <div class="bs-tbl-wrap">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
            <div>
              <div class="bs-item-lbl">客戶主選單選項</div>
              <div class="bs-item-sub">Click <strong>Sub-menu</strong> to configure nested options (e.g. 上載文件 categories &amp; folder paths), or click the eye icon to hide/show.</div>
            </div>
            <button type="button" class="btn" id="bsAddMenuOptBtn">+ Add</button>
          </div>
          <div id="bsMenuOptsList">${optRows}</div>
        </div>
        ${row("上載文件子選單提示", "Prompt shown after the client selects option 1 (Upload)", `<input name="uploadPrompt" type="text" maxlength="300" value="${esc(p.uploadPrompt)}" />`, { wide: true })}
        ${row("選擇類別後回覆訊息", "Use <code>{category}</code> for the selected category name", `<textarea name="uploadReply" rows="3" maxlength="500">${esc(p.uploadReply)}</textarea>`, { top: true, wide: true })}
        ${row("上載檔名前綴（File Prefix）", "Format: <code>&lt;PREFIX&gt;_YYYYMMDD_5645g54.jpg</code> · Leave blank to use the folder name", `<input name="uploadFilePrefix" type="text" maxlength="40" value="${esc(p.uploadFilePrefix || "")}" placeholder="Auto (folder name, e.g. 04_EXPENSES)" style="font-family:ui-monospace,monospace;font-size:12.5px" />`, { wide: true })}
        <div class="bs-item-foot"><button type="submit" class="btn primary">Save changes</button></div>
      </form>
      <div class="bs-fp-bg" id="bsFpBg" hidden>
        <div class="bs-fp-box">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid #e2e8f0">
            <strong style="font-size:15px">📁 Select Files Folder</strong>
            <button type="button" class="btn" id="bsFpClose" style="height:28px;min-height:28px;width:28px;padding:0">✕</button>
          </div>
          <div style="padding:10px 18px;border-bottom:1px solid #f1f5f9;display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:#f8fafc">
            <select id="bsFpClientSel" style="padding:6px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:12.5px"></select>
            <div id="bsFpCrumb" style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;font-size:12.5px"></div>
          </div>
          <div id="bsFpList" style="flex:1 1 auto;overflow-y:auto;padding:8px 14px;min-height:200px"></div>
          <div style="padding:10px 18px;border-top:1px solid #f1f5f9;background:#f8fafc;display:flex;gap:8px;align-items:center">
            <input type="text" id="bsFpNewName" placeholder="New folder name…" style="flex:1;padding:7px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:12.5px" />
            <button type="button" class="btn" id="bsFpCreateBtn">+ New Folder</button>
          </div>
          <div style="padding:12px 18px;border-top:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;gap:10px;background:#fff">
            <span id="bsFpCurPath" style="font-size:12px;color:#64748b;font-family:ui-monospace,monospace"></span>
            <div style="display:flex;gap:8px">
              <button type="button" class="btn" id="bsFpCancelBtn">Cancel</button>
              <button type="button" class="btn primary" id="bsFpConfirmBtn">Select Folder</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderFolderPane(st) {
    const p = getRoleMenuPayload(st);
    const rows = (p.uploadOptions || []).map((item, i) => {
      const lbl = typeof item === "string" ? item : (item.label || "");
      const fp = typeof item === "string" ? "" : (item.folderPath || "");
      return `<tr class="bs-cat-row">
        <td style="width:36px;text-align:center;color:#64748b;font-weight:600">${i + 1}</td>
        <td><input type="text" class="bs-cat-lbl" value="${esc(lbl)}" placeholder="e.g. Banking doc" style="width:100%;padding:7px 10px;border:1px solid #d1d5db;border-radius:8px;font:inherit;font-size:13px" /></td>
        <td><div style="display:flex;gap:6px;align-items:center">
          <input type="text" class="bs-cat-path" value="${esc(fp)}" placeholder="e.g. 02_BANKING" style="flex:1;min-width:0;padding:7px 10px;border:1px solid #d1d5db;border-radius:8px;font-family:ui-monospace,monospace;font-size:12px" />
          <button type="button" class="btn" data-bs-browse style="height:32px;min-height:32px;padding:0 10px;font-size:12px">📁 Browse</button>
        </div></td>
        <td style="width:36px;text-align:center"><button type="button" class="btn" data-bs-del-cat title="Remove" style="height:28px;min-height:28px;width:28px;padding:0">✕</button></td>
      </tr>`;
    }).join("");

    return `
      <div class="bs-sec-title">Upload Folder Mapping &amp; Filename Prefix</div>
      <form id="bsFolderForm" class="bs-group">
        ${row(
          "上載檔名前綴（File Prefix）",
          "Format: <code>&lt;PREFIX&gt;_YYYYMMDD_5645g54.jpg</code> · Leave blank to use the folder name",
          `<input name="uploadFilePrefix" type="text" maxlength="40" value="${esc(p.uploadFilePrefix || "")}" placeholder="Auto (folder name, e.g. 04_EXPENSES)" style="font-family:ui-monospace,monospace;font-size:12.5px" />`,
          { wide: true }
        )}
        <div class="bs-tbl-wrap">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
            <div>
              <div class="bs-item-lbl">文件類別及 Files 儲存資料夾路徑</div>
              <div class="bs-item-sub">New client uploads are saved under <code>Unassigned / &lt;Client Name&gt; / &lt;Folder Path&gt;</code></div>
            </div>
            <button type="button" class="btn" id="bsAddCatBtn">+ 新增類別</button>
          </div>
          <table class="bs-tbl">
            <thead><tr><th style="width:36px;text-align:center">#</th><th>文件類別名稱（WhatsApp 顯示）</th><th>Files 儲存資料夾路徑（Folder Path）</th><th style="width:36px"></th></tr></thead>
            <tbody id="bsCatTbody">${rows}</tbody>
          </table>
        </div>
        <div class="bs-item-foot"><button type="submit" class="btn primary">Save changes</button></div>
      </form>
      <div class="bs-fp-bg" id="bsFpBg" hidden>
        <div class="bs-fp-box">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid #e2e8f0">
            <strong style="font-size:15px">📁 Select Files Folder</strong>
            <button type="button" class="btn" id="bsFpClose" style="height:28px;min-height:28px;width:28px;padding:0">✕</button>
          </div>
          <div style="padding:10px 18px;border-bottom:1px solid #f1f5f9;display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:#f8fafc">
            <select id="bsFpClientSel" style="padding:6px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:12.5px"></select>
            <div id="bsFpCrumb" style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;font-size:12.5px"></div>
          </div>
          <div id="bsFpList" style="flex:1 1 auto;overflow-y:auto;padding:8px 14px;min-height:200px"></div>
          <div style="padding:10px 18px;border-top:1px solid #f1f5f9;background:#f8fafc;display:flex;gap:8px;align-items:center">
            <input type="text" id="bsFpNewName" placeholder="New folder name…" style="flex:1;padding:7px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:12.5px" />
            <button type="button" class="btn" id="bsFpCreateBtn">+ New Folder</button>
          </div>
          <div style="padding:12px 18px;border-top:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;gap:10px;background:#fff">
            <span id="bsFpCurPath" style="font-size:12px;color:#64748b;font-family:ui-monospace,monospace"></span>
            <div style="display:flex;gap:8px">
              <button type="button" class="btn" id="bsFpCancelBtn">Cancel</button>
              <button type="button" class="btn primary" id="bsFpConfirmBtn">Select Folder</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderPairingPane(st) {
    const statusMap = { linked: "Linked", waiting_for_qr: "Scan QR to link", connecting: "Connecting…", offline: "Bridge offline" };
    const statusLbl = statusMap[st.status] || st.status || "Unknown";
    const linked = st.linkedNumberDisplay || st.linkedNumber || "";
    const phones = Array.isArray(st.allowlist) ? st.allowlist : [];
    return `
      <div class="bs-sec-title">WhatsApp Connection</div>
      <div class="bs-group">
        ${row(
          "Connection status",
          linked ? `Linked spare number: ${esc(linked)}` : "Scan the QR code with WhatsApp → Linked Devices",
          `<span class="bs-pill${st.status === "linked" ? " ok" : ""}">${esc(statusLbl)}</span><button type="button" class="btn" id="bsRefreshStatusBtn">Refresh</button>${st.status === "linked" ? `<button type="button" class="btn danger" id="bsUnlinkBtn">Unlink</button>` : ""}`
        )}
        ${st.lastError ? row("Last error", "Connection diagnostic message", `<span style="color:#b91c1c;font-size:12.5px">${esc(st.lastError)}</span>`) : ""}
        ${st.qrDataUrl ? row("QR Code", "Open WhatsApp on your spare phone and scan", `<img class="bs-qr" src="${esc(st.qrDataUrl)}" alt="WhatsApp QR code" />`, { top: true }) : ""}
        ${row(
          "Link your own phone",
          "Send this pairing code from your phone to the linked spare WhatsApp number",
          `<span class="bs-code">${esc(st.pairingCode || "—")}</span><button type="button" class="btn" id="bsNewPairBtn">Refresh</button>`
        )}
      </div>

      <div class="bs-sec-title">Allowed Phones</div>
      <div class="bs-group">
        <div class="bs-tbl-wrap">
          <table class="bs-tbl">
            <thead><tr><th>Phone</th><th style="width:100px;text-align:right">Action</th></tr></thead>
            <tbody>
              ${phones.length
                ? phones.map((p) => `<tr><td>${esc(typeof p === "string" ? p : (p.display || p.phone))}</td><td style="text-align:right"><button type="button" class="btn" data-bs-rm-phone="${esc(typeof p === "string" ? p : p.phone)}" style="height:28px;min-height:28px;padding:0 10px;font-size:12px">Remove</button></td></tr>`).join("")
                : `<tr><td colspan="2" style="color:#64748b">No allowed phones yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  function renderAiPane(st) {
    const aiCfg = st.aiConfig || { botId: "", enableClientAi: false };
    const bots = Array.isArray(st.aiBots) ? st.aiBots : [];
    const instances = Array.isArray(st.aiInstances) ? st.aiInstances : [];
    const activeBot = bots.find((b) => b.id === aiCfg.botId) || bots[0] || null;
    const curInst = activeBot?.instanceId || instances.find((x) => x.state === "available")?.instanceId || instances[0]?.instanceId || "";
    const curModel = activeBot?.model || "";
    const instObj = instances.find((x) => x.instanceId === curInst) || instances[0] || null;
    const models = instObj?.models || [];
    const hasCurModel = models.some((m) => m.id === curModel);

    return `
      <div class="bs-sec-title">AI Provider &amp; Model</div>
      <form id="bsAiConfigForm" class="bs-group">
        ${row("Bot", "OpenMausBot bot handling WhatsApp replies", `<select name="botId" id="bsAiBotSel"><option value="">Auto (first available bot)</option>${bots.map((b) => `<option value="${esc(b.id)}"${aiCfg.botId === b.id ? " selected" : ""}>${esc(b.name)}${b.model ? " (" + esc(b.model) + ")" : ""}</option>`).join("")}</select>`)}
        ${row("Provider", "AI provider configured in OpenMausBot", `<select name="instanceId" id="bsAiInstSel">${instances.map((i) => `<option value="${esc(i.instanceId)}"${i.instanceId === curInst ? " selected" : ""}>${esc(i.displayName)}${i.state === "available" && i.authenticated ? " ✓" : ""}</option>`).join("")}</select>`)}
        ${row("Model", "Model used for replies", `<select name="model" id="bsAiModelSel">${curModel && !hasCurModel ? `<option value="${esc(curModel)}" selected>${esc(curModel)}</option>` : ""}${models.map((m) => `<option value="${esc(m.id)}"${m.id === curModel ? " selected" : ""}>${esc(m.label || m.id)}</option>`).join("")}</select>`)}
        ${row("Client AI auto-reply", "Let AI answer free-text client questions when not picking a menu option", `<input type="checkbox" name="enableClientAi"${aiCfg.enableClientAi ? " checked" : ""} />`)}
        <div class="bs-item-foot"><button type="submit" class="btn primary">Save AI settings</button></div>
      </form>

      <div class="bs-sec-title">AI Bot Profile</div>
      <form id="bsPersonaForm" class="bs-group">
        ${row("Persona / System prompt", "Defines the assistant's role, language, and tone on WhatsApp", `<textarea name="persona" rows="5" maxlength="8000" required>${esc(st.persona || "")}</textarea>`, { top: true, wide: true })}
        <div class="bs-item-foot"><button type="submit" class="btn primary">Save profile</button></div>
      </form>`;
  }

  function renderChatwootPane(st) {
    const cw = st.chatwoot || {};
    const handoffs = Array.isArray(st.humanHandoffPhones) ? st.humanHandoffPhones : [];
    const webhookUrl = `http://journalbot:8821/chatwoot/webhook?secret=${cw.webhookSecret || ""}`;
    return `
      <div class="bs-sec-title">Chatwoot Sync</div>
      <form id="bsChatwootForm" class="bs-group">
        ${row("Enable two-way sync", "Sync inbound and outbound WhatsApp messages with Chatwoot", `<input type="checkbox" name="enabled"${cw.enabled ? " checked" : ""} />`)}
        ${row("Pause AI on human reply", "Pause AI auto-reply when an agent replies in Chatwoot (type /ai to resume)", `<input type="checkbox" name="pauseAiOnHumanReply"${cw.pauseAiOnHumanReply !== false ? " checked" : ""} />`)}
        ${row("Chatwoot URL", "Internal or external Chatwoot base URL", `<input name="url" type="url" value="${esc(cw.url || "http://chatwoot:3000")}" />`)}
        ${row("Account ID", "Chatwoot account number (usually 1)", `<input name="accountId" type="text" value="${esc(cw.accountId || "1")}" />`)}
        ${row("Inbox ID", "API Inbox ID created in Chatwoot", `<input name="inboxId" type="text" value="${esc(cw.inboxId || "")}" />`)}
        ${row("API Access Token", cw.apiTokenConfigured ? "Configured — leave blank to keep existing token" : "Paste from Chatwoot Profile → Access Token", `<input name="apiToken" type="password" autocomplete="off" placeholder="${cw.apiTokenConfigured ? "•••••••• (unchanged)" : "Paste access token"}" />`)}
        ${row("Webhook URL", "Paste into Chatwoot → Settings → Inboxes → API Inbox → Webhook URL", `<input type="text" readonly value="${esc(webhookUrl)}" id="bsCwWebhookInput" style="flex:1;font-family:ui-monospace,monospace;font-size:12px" /><button type="button" class="btn" id="bsCopyWebhookBtn">Copy</button>`, { wide: true })}
        <div class="bs-item-foot"><button type="submit" class="btn primary">Save Chatwoot settings</button></div>
      </form>
      ${handoffs.length ? `
        <div class="bs-sec-title">Human Handoff Active (AI Paused)</div>
        <div class="bs-group"><div class="bs-tbl-wrap">
          <table class="bs-tbl">
            <thead><tr><th>Phone</th><th>Paused Since</th><th style="width:120px;text-align:right">Action</th></tr></thead>
            <tbody>
              ${handoffs.map((h) => `<tr><td>${esc(h.display || h.phone)}</td><td>${esc(h.since || "")}</td><td style="text-align:right"><button type="button" class="btn" data-bs-resume-ai="${esc(h.phone)}" style="height:28px;min-height:28px;padding:0 10px;font-size:12px">Resume AI</button></td></tr>`).join("")}
            </tbody>
          </table>
        </div></div>` : ""}`;
  }

  function wirePane(main, st, reload) {
    // 1. Access
    const syncPw = async () => {
      const req = Boolean(main.querySelector("#bsReqPw")?.checked);
      const cl = Boolean(main.querySelector("#bsReqClientPw")?.checked);
      const ad = Boolean(main.querySelector("#bsAllowAdmin")?.checked);
      main.querySelector("#bsRowClientChk")?.classList.toggle("is-collapsed", !req);
      main.querySelector("#bsRowAdminChk")?.classList.toggle("is-collapsed", !req);
      main.querySelector("#bsPasswordsBlock")?.classList.toggle("is-collapsed", !(req && (cl || ad)));
      main.querySelector("#bsClientPwWrap")?.classList.toggle("is-collapsed", !(req && cl));
      main.querySelector("#bsAdminPwWrap")?.classList.toggle("is-collapsed", !(req && ad));
      main.querySelector("#bsPwMsgSec")?.classList.toggle("is-collapsed", !req);
      try {
        await waPost("password-policy", { requirePassword: req, requireClientPassword: cl, allowAdminInMenu: ad });
        if (cachedState) {
          cachedState.requirePassword = req;
          cachedState.requireClientPassword = cl;
          cachedState.allowAdminInMenu = ad;
        }
        notice("Password policy saved.", true);
      } catch (e) { notice(e.message, false); await reload(); }
    };
    main.querySelector("#bsReqPw")?.addEventListener("change", syncPw);
    main.querySelector("#bsReqClientPw")?.addEventListener("change", syncPw);
    main.querySelector("#bsAllowAdmin")?.addEventListener("change", syncPw);
    main.querySelector("#bsGenClientPw")?.addEventListener("click", () => {
      const inp = main.querySelector("#bsClientPwInput"); if (inp) inp.value = genRandHex();
    });
    main.querySelector("#bsGenAdminPw")?.addEventListener("click", () => {
      const inp = main.querySelector("#bsAdminPwInput"); if (inp) inp.value = genRandHex();
    });
    main.querySelector("#bsClientPwForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      try {
        await waPost("access-password", { password: new FormData(ev.target).get("password") });
        notice("Client password saved.", true);
        await reload();
      } catch (e) { notice(e.message, false); }
    });
    main.querySelector("#bsAdminPwForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      try {
        await waPost("admin-password", { password: new FormData(ev.target).get("password") });
        notice("Admin password saved.", true);
        await reload();
      } catch (e) { notice(e.message, false); }
    });
    const expSel = main.querySelector("#bsExpiryPreset");
    const expInp = main.querySelector("#bsExpiryMin");
    expSel?.addEventListener("change", () => {
      if (expSel.value !== "custom" && expInp) expInp.value = expSel.value;
      else if (expInp) { expInp.focus(); expInp.select(); }
    });
    expInp?.addEventListener("input", () => {
      if (!expSel) return;
      const match = [...expSel.options].find((o) => o.value === expInp.value);
      expSel.value = match ? match.value : "custom";
    });
    main.querySelector("#bsPwMsgForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      try {
        await waPost("password-messages", {
          expiryMinutes: fd.get("expiryMinutes"),
          prompt: fd.get("prompt"),
          verified: fd.get("verified"),
          adminPrompt: fd.get("adminPrompt"),
          adminInvalid: fd.get("adminInvalid"),
          locked: fd.get("locked"),
        });
        notice("Expiry & response texts saved.", true);
        await reload();
      } catch (e) { notice(e.message, false); }
    });

    // 2. Greeting
    main.querySelector("#bsGreetingForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const payload = getRoleMenuPayload(st, {
        greetingMessage: String(fd.get("greetingMessage") || ""),
        namePrompt: String(fd.get("namePrompt") || ""),
        clientPrompt: String(fd.get("clientPrompt") || ""),
        ...(fd.has("prompt") ? { prompt: String(fd.get("prompt") || ""), admin: String(fd.get("admin") || ""), client: String(fd.get("client") || "") } : {}),
      });
      try {
        await waPost("role-menu", payload);
        notice("Greeting settings saved.", true);
        await reload();
      } catch (e) { notice(e.message, false); }
    });

    // 3. Menu
    const mList = main.querySelector("#bsMenuOptsList");
    const renumMenuOpts = () => {
      let visNum = 0;
      mList?.querySelectorAll(".bs-menu-opt-block").forEach((blk) => {
        const isHidden = blk.dataset.hidden === "1";
        const badge = blk.querySelector(".bs-menu-opt-num");
        if (badge) {
          badge.textContent = isHidden ? "—" : String(++visNum);
          badge.style.color = isHidden ? "#94a3b8" : "#475569";
        }
        const subCnt = blk.querySelectorAll(".bs-sub-row").length;
        const subSpan = blk.querySelector("[data-bs-sub-toggle] span");
        if (subSpan) subSpan.textContent = subCnt ? `Sub-menu (${subCnt})` : "Sub-menu";
      });
    };
    const renumSubRows = (tb) => {
      tb?.querySelectorAll(".bs-sub-row").forEach((tr, i) => {
        const td = tr.querySelector("td");
        if (td) td.textContent = String(i + 1);
      });
      renumMenuOpts();
    };
    main.querySelector("#bsAddMenuOptBtn")?.addEventListener("click", () => {
      if (!mList) return;
      mList.insertAdjacentHTML("beforeend", renderMenuOptRowHtml("", "", false, []));
      renumMenuOpts();
      mList.querySelector(".bs-menu-opt-block:last-child .bs-menu-opt-inp")?.focus();
    });
    mList?.addEventListener("click", (ev) => {
      const subTog = ev.target.closest("[data-bs-sub-toggle]");
      if (subTog) {
        const blk = subTog.closest(".bs-menu-opt-block");
        const panel = blk?.querySelector("[data-bs-sub-panel]");
        if (panel) panel.classList.toggle("is-collapsed");
        return;
      }
      const addSub = ev.target.closest("[data-bs-add-sub]");
      if (addSub) {
        const blk = addSub.closest(".bs-menu-opt-block");
        const tb = blk?.querySelector(".bs-sub-tbody");
        if (!tb) return;
        tb.insertAdjacentHTML("beforeend", renderSubRowHtml({ label: "", folderPath: "" }, tb.querySelectorAll(".bs-sub-row").length));
        renumSubRows(tb);
        tb.querySelector(".bs-sub-row:last-child .bs-sub-lbl")?.focus();
        return;
      }
      const delSub = ev.target.closest("[data-bs-del-sub]");
      if (delSub) {
        const tb = delSub.closest(".bs-sub-tbody");
        delSub.closest(".bs-sub-row")?.remove();
        renumSubRows(tb);
        return;
      }
      const subBrowse = ev.target.closest("[data-bs-sub-browse]");
      if (subBrowse) {
        const inp = subBrowse.closest("tr")?.querySelector(".bs-sub-path") || null;
        if (typeof openSharedFp === "function") openSharedFp(inp);
        return;
      }
      const tog = ev.target.closest("[data-bs-toggle-mopt]");
      if (tog) {
        const blk = tog.closest(".bs-menu-opt-block");
        if (!blk) return;
        const nowHidden = blk.dataset.hidden !== "1";
        blk.dataset.hidden = nowHidden ? "1" : "0";
        const rowEl = blk.querySelector(".bs-menu-opt-row");
        if (rowEl) rowEl.style.opacity = nowHidden ? "0.52" : "";
        const inp = blk.querySelector(".bs-menu-opt-inp");
        if (inp) {
          inp.style.textDecoration = nowHidden ? "line-through" : "";
          inp.style.color = nowHidden ? "#64748b" : "";
        }
        tog.innerHTML = nowHidden ? EYE_OFF_SVG : EYE_ON_SVG;
        tog.title = nowHidden ? "Hidden in WhatsApp — click to show" : "Visible in WhatsApp — click to hide";
        renumMenuOpts();
        return;
      }
      const del = ev.target.closest("[data-bs-del-mopt]");
      if (!del) return;
      if (mList.querySelectorAll(".bs-menu-opt-block").length <= 1) { notice("Keep at least one menu option.", false); return; }
      del.closest(".bs-menu-opt-block")?.remove();
      renumMenuOpts();
    });
    main.querySelector("#bsMenuForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const opts = [];
      const hiddenFlags = [];
      const submenus = [];
      mList?.querySelectorAll(".bs-menu-opt-block").forEach((blk) => {
        const val = String(blk.querySelector(".bs-menu-opt-inp")?.value || "").trim();
        if (val) {
          opts.push(val);
          hiddenFlags.push(blk.dataset.hidden === "1");
          const subs = [];
          blk.querySelectorAll(".bs-sub-row").forEach((tr) => {
            const sl = String(tr.querySelector(".bs-sub-lbl")?.value || "").trim();
            const sp = String(tr.querySelector(".bs-sub-path")?.value || "").trim();
            if (sl) subs.push({ label: sl, folderPath: sp });
          });
          submenus.push(subs);
        }
      });
      const payload = getRoleMenuPayload(st, {
        clientOptions: opts,
        clientOptionsHidden: hiddenFlags,
        clientOptionSubmenus: submenus,
        uploadOptions: submenus[0] || [],
        uploadPrompt: String(fd.get("uploadPrompt") || ""),
        uploadReply: String(fd.get("uploadReply") || ""),
        uploadFilePrefix: String(fd.get("uploadFilePrefix") || ""),
      });
      try {
        await waPost("role-menu", payload);
        notice("Menu settings saved.", true);
        await reload();
      } catch (e) { notice(e.message, false); }
    });

    // 4. Folder + Folder Picker
    const tbody = main.querySelector("#bsCatTbody");
    const renum = () => {
      tbody?.querySelectorAll(".bs-cat-row").forEach((tr, i) => {
        const td = tr.querySelector("td");
        if (td) td.textContent = String(i + 1);
      });
    };
    main.querySelector("#bsAddCatBtn")?.addEventListener("click", () => {
      if (!tbody) return;
      const tr = document.createElement("tr");
      tr.className = "bs-cat-row";
      tr.innerHTML = `<td style="width:36px;text-align:center;color:#64748b;font-weight:600"></td>
        <td><input type="text" class="bs-cat-lbl" value="" placeholder="e.g. Tax return" style="width:100%;padding:7px 10px;border:1px solid #d1d5db;border-radius:8px;font:inherit;font-size:13px" /></td>
        <td><div style="display:flex;gap:6px;align-items:center">
          <input type="text" class="bs-cat-path" value="" placeholder="e.g. 08_TAX" style="flex:1;min-width:0;padding:7px 10px;border:1px solid #d1d5db;border-radius:8px;font-family:ui-monospace,monospace;font-size:12px" />
          <button type="button" class="btn" data-bs-browse style="height:32px;min-height:32px;padding:0 10px;font-size:12px">📁 Browse</button>
        </div></td>
        <td style="width:36px;text-align:center"><button type="button" class="btn" data-bs-del-cat title="Remove" style="height:28px;min-height:28px;width:28px;padding:0">✕</button></td>`;
      tbody.appendChild(tr);
      renum();
      tr.querySelector(".bs-cat-lbl")?.focus();
    });
    let fpTarget = null, fpFolders = [], fpClients = [], fpClientId = "", fpStack = [];
    const fpBg = main.querySelector("#bsFpBg");
    const openSharedFp = (targetInput) => {
      fpTarget = targetInput || null;
      fpStack = [];
      if (fpBg) fpBg.hidden = false;
      fpLoad();
    };
    const fpClientSel = main.querySelector("#bsFpClientSel");
    const fpCrumb = main.querySelector("#bsFpCrumb");
    const fpList = main.querySelector("#bsFpList");
    const fpCurPath = main.querySelector("#bsFpCurPath");
    const fpNewName = main.querySelector("#bsFpNewName");
    const fpPathFor = (id) => {
      const parts = [];
      let cur = fpFolders.find((f) => f.id === id);
      let g = 0;
      while (cur && g++ < 20) {
        parts.unshift(cur.name);
        cur = cur.parent_id ? fpFolders.find((f) => f.id === cur.parent_id) : null;
      }
      return parts.join("/");
    };
    const fpRender = () => {
      if (fpCrumb) {
        fpCrumb.innerHTML = `<button type="button" class="btn" data-fp-depth="0" style="height:24px;min-height:24px;padding:0 8px;font-size:12px">Root</button>` +
          fpStack.map((s, idx) => `<span style="color:#94a3b8">/</span><button type="button" class="btn" data-fp-depth="${idx + 1}" style="height:24px;min-height:24px;padding:0 8px;font-size:12px">${esc(s.name)}</button>`).join("");
      }
      const pStr = fpStack.map((x) => x.name).join("/");
      if (fpCurPath) fpCurPath.textContent = pStr ? `Path: ${pStr}` : "Root (no subfolder)";
      const pid = fpStack.length ? fpStack[fpStack.length - 1].id : null;
      const cid = fpClientId ? Number(fpClientId) : null;
      const kids = fpFolders.filter((f) => (f.parent_id || null) === pid && (f.client_id == null ? null : Number(f.client_id)) === cid);
      if (!fpList) return;
      if (!kids.length) {
        fpList.innerHTML = `<p style="color:#64748b;font-size:12.5px;text-align:center;padding:24px 8px;margin:0">No folders here yet. Create one below.</p>`;
        return;
      }
      fpList.innerHTML = kids.map((f) => {
        const full = fpPathFor(f.id);
        return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 8px;border-bottom:1px solid #f1f5f9">
          <button type="button" data-fp-open="${esc(f.id)}" style="flex:1;text-align:left;border:0;background:transparent;color:#0f172a;font:inherit;font-size:13px;font-weight:500;cursor:pointer;display:flex;align-items:center;gap:8px"><span>📁</span><span>${esc(f.name)}</span></button>
          <button type="button" class="btn" data-fp-pick="${esc(full)}" style="height:26px;min-height:26px;padding:0 10px;font-size:12px">Select</button>
        </div>`;
      }).join("");
    };
    const fpLoad = async () => {
      if (fpList) fpList.innerHTML = `<p style="color:#64748b;font-size:12.5px;text-align:center;padding:20px">Loading folders…</p>`;
      const [folders, clients] = await Promise.all([
        fetch("/books/file-folders", { credentials: "same-origin" }).then((r) => r.ok ? r.json() : []).catch(() => []),
        fetch("/books/api/list_clients", { credentials: "same-origin" }).then((r) => r.ok ? r.json() : []).catch(() => []),
      ]);
      fpFolders = Array.isArray(folders) ? folders : [];
      fpClients = Array.isArray(clients) ? clients : [];
      if (fpClientSel) {
        fpClientSel.innerHTML = `<option value="">Unassigned / Global</option>` + fpClients.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
        if (!fpClientId && fpClients.length) fpClientId = String(fpClients[0].id);
        fpClientSel.value = fpClientId;
      }
      fpRender();
    };
    tbody?.addEventListener("click", (ev) => {
      const del = ev.target.closest("[data-bs-del-cat]");
      if (del) { del.closest("tr")?.remove(); renum(); return; }
      const br = ev.target.closest("[data-bs-browse]");
      if (br) {
        fpTarget = br.closest("tr")?.querySelector(".bs-cat-path") || null;
        fpStack = [];
        if (fpBg) fpBg.hidden = false;
        fpLoad();
      }
    });
    const fpClose = () => { if (fpBg) fpBg.hidden = true; fpTarget = null; };
    main.querySelector("#bsFpClose")?.addEventListener("click", fpClose);
    main.querySelector("#bsFpCancelBtn")?.addEventListener("click", fpClose);
    fpClientSel?.addEventListener("change", () => { fpClientId = fpClientSel.value; fpStack = []; fpRender(); });
    fpCrumb?.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-fp-depth]");
      if (!b) return;
      fpStack = fpStack.slice(0, Number(b.dataset.fpDepth));
      fpRender();
    });
    fpList?.addEventListener("click", (ev) => {
      const op = ev.target.closest("[data-fp-open]");
      if (op) {
        const f = fpFolders.find((x) => x.id === op.dataset.fpOpen);
        if (f) { fpStack.push({ id: f.id, name: f.name }); fpRender(); }
        return;
      }
      const pk = ev.target.closest("[data-fp-pick]");
      if (pk) {
        if (fpTarget) fpTarget.value = pk.dataset.fpPick;
        fpClose();
      }
    });
    main.querySelector("#bsFpConfirmBtn")?.addEventListener("click", () => {
      if (fpTarget) fpTarget.value = fpStack.map((x) => x.name).join("/");
      fpClose();
    });
    const fpCreate = async () => {
      const name = String(fpNewName?.value || "").trim();
      if (!name) { fpNewName?.focus(); return; }
      try {
        const r = await fetch("/books/file-folders", {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name,
            parent_id: fpStack.length ? fpStack[fpStack.length - 1].id : null,
            client_id: fpClientId ? Number(fpClientId) : null,
          }),
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Failed to create folder");
        if (fpNewName) fpNewName.value = "";
        fpFolders.push(d);
        fpFolders.sort((a, b) => String(a.name).localeCompare(String(b.name)));
        fpRender();
      } catch (e) { notice(e.message, false); }
    };
    main.querySelector("#bsFpCreateBtn")?.addEventListener("click", fpCreate);
    fpNewName?.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); fpCreate(); } });
    main.querySelector("#bsFolderForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const items = [];
      tbody?.querySelectorAll(".bs-cat-row").forEach((tr) => {
        const label = String(tr.querySelector(".bs-cat-lbl")?.value || "").trim();
        const folderPath = String(tr.querySelector(".bs-cat-path")?.value || "").trim();
        if (label) items.push({ label, folderPath });
      });
      const payload = getRoleMenuPayload(st, {
        uploadOptions: items,
        uploadFilePrefix: String(fd.get("uploadFilePrefix") || ""),
      });
      try {
        await waPost("role-menu", payload);
        notice("Folder settings saved.", true);
        await reload();
      } catch (e) { notice(e.message, false); }
    });

    // 5. Pairing
    main.querySelector("#bsRefreshStatusBtn")?.addEventListener("click", () => reload());
    main.querySelector("#bsUnlinkBtn")?.addEventListener("click", async () => {
      if (!confirm("Unlink this WhatsApp number? You will need to scan a new QR code to reconnect.")) return;
      try { await waPost("unlink"); notice("WhatsApp unlinked.", true); await reload(); } catch (e) { notice(e.message, false); }
    });
    main.querySelector("#bsNewPairBtn")?.addEventListener("click", async () => {
      try { await waPost("pairing/new"); notice("New link code generated.", true); await reload(); } catch (e) { notice(e.message, false); }
    });
    main.querySelectorAll("[data-bs-rm-phone]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try { await waPost("allowlist/remove", { phone: btn.dataset.bsRmPhone }); notice("Phone removed.", true); await reload(); } catch (e) { notice(e.message, false); }
      });
    });

    // 6. AI Provider
    const instSel = main.querySelector("#bsAiInstSel");
    const modelSel = main.querySelector("#bsAiModelSel");
    const instances = Array.isArray(st.aiInstances) ? st.aiInstances : [];
    instSel?.addEventListener("change", () => {
      const obj = instances.find((x) => x.instanceId === instSel.value);
      const list = obj?.models || [];
      if (modelSel) modelSel.innerHTML = list.map((m) => `<option value="${esc(m.id)}">${esc(m.label || m.id)}</option>`).join("");
    });
    main.querySelector("#bsAiConfigForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      try {
        await waPost("ai-config", {
          botId: String(fd.get("botId") || ""),
          instanceId: String(fd.get("instanceId") || ""),
          model: String(fd.get("model") || ""),
          enableClientAi: fd.get("enableClientAi") === "on",
        });
        notice("AI provider & model saved.", true);
        await reload();
      } catch (e) { notice(e.message, false); }
    });
    main.querySelector("#bsPersonaForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      try {
        await waPost("profile", { persona: String(fd.get("persona") || "") });
        notice("AI bot profile saved.", true);
        await reload();
      } catch (e) { notice(e.message, false); }
    });

    // 7. Chatwoot
    main.querySelector("#bsCopyWebhookBtn")?.addEventListener("click", () => {
      const inp = main.querySelector("#bsCwWebhookInput");
      if (inp) { navigator.clipboard?.writeText(inp.value); notice("Webhook URL copied.", true); }
    });
    main.querySelector("#bsChatwootForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      try {
        await waPost("chatwoot", {
          enabled: fd.get("enabled") === "on",
          pauseAiOnHumanReply: fd.get("pauseAiOnHumanReply") === "on",
          url: String(fd.get("url") || ""),
          accountId: String(fd.get("accountId") || ""),
          inboxId: String(fd.get("inboxId") || ""),
          apiToken: String(fd.get("apiToken") || ""),
        });
        notice("Chatwoot settings saved.", true);
        await reload();
      } catch (e) { notice(e.message, false); }
    });
    main.querySelectorAll("[data-bs-resume-ai]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try { await waPost("chatwoot/resume-ai", { phone: btn.dataset.bsResumeAi }); notice("AI resumed for this contact.", true); await reload(); } catch (e) { notice(e.message, false); }
      });
    });
  }

  async function renderAuditBotSettings() {
    ensureStyles();
    const main = document.getElementById("main");
    if (!main) return;

    const paint = (st, errMsg = "") => {
      const cat = CATS.find((c) => c.id === activeCat) || CATS[0];
      let paneHtml = "";
      if (errMsg) {
        paneHtml = `<div class="bs-group"><div class="bs-item"><span style="color:#b91c1c">${esc(errMsg)}</span></div></div>`;
      } else if (!st) {
        paneHtml = `<div class="bs-group"><div class="bs-item"><span style="color:#64748b">Loading Bot Settings…</span></div></div>`;
      } else {
        if (activeCat === "access") paneHtml = renderAccessPane(st);
        else if (activeCat === "greeting") paneHtml = renderGreetingPane(st);
        else if (activeCat === "menu") paneHtml = renderMenuPane(st);
        else if (activeCat === "pairing") paneHtml = renderPairingPane(st);
        else if (activeCat === "ai") paneHtml = renderAiPane(st);
        else if (activeCat === "chatwoot") paneHtml = renderChatwootPane(st);
      }

      const sideHtml = CATS.map((c) =>
        `<button type="button" data-bs-cat="${c.id}" class="${c.id === activeCat ? "on" : ""}">${esc(c.label)}</button>`
      ).join("");

      const bodyHtml =
        `<div class="bs-shell">` +
          `<aside class="bs-side">${sideHtml}</aside>` +
          `<section class="bs-main">` +
            `<div class="bs-head"><h1>${esc(cat.label)}</h1><p>${esc(cat.sub)}</p></div>` +
            paneHtml +
          `</section>` +
        `</div>`;

      main.innerHTML = `<div class="ios-sales">${
        window.jbPdShell
          ? window.jbPdShell.render({
              parent: "Audit",
              parentJump: "audit_banking",
              title: "Bot Settings",
              bodyHtml,
            })
          : bodyHtml
      }</div>`;
      if (window.jbPdShell) window.jbPdShell.wire(() => renderAuditBotSettings());
      main.querySelectorAll("[data-bs-cat]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeCat = btn.dataset.bsCat;
          paint(cachedState);
        });
      });
      if (st && !errMsg) wirePane(main, st, reload);
    };

    const reload = async () => {
      try {
        cachedState = await waGetStatus();
        paint(cachedState);
      } catch (e) {
        paint(null, e.message || "Could not load Bot Settings.");
      }
    };

    paint(cachedState);
    await reload();
  }

  window.renderAuditBotSettings = renderAuditBotSettings;
})();
