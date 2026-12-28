// HTML pages for JournalBot sign-in and user management (plain language).

function escapeHtml(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const STYLE = `
:root { --ink:#1d2433; --muted:#6b7280; --line:#e5e7eb; --accent:#1f6f5c; --bg:#f7f8f6; --card:#fff; --warn:#b45309; --bad:#b91c1c; }
* { box-sizing:border-box; }
body { margin:0; font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif; color:var(--ink); background:var(--bg); min-height:100vh; }
a { color:var(--accent); }
.wrap { max-width:420px; margin:48px auto; padding:0 16px; }
.wrap.wide { max-width:920px; }
.card { background:var(--card); border:1px solid var(--line); border-radius:14px; padding:28px 26px; box-shadow:0 8px 24px rgba(29,36,51,.04); }
h1 { margin:0 0 6px; font-size:22px; color:var(--accent); }
.sub { color:var(--muted); margin:0 0 22px; }
label { display:block; font-size:13px; font-weight:600; margin:0 0 6px; }
input, select { width:100%; font:inherit; padding:10px 12px; border:1px solid var(--line); border-radius:10px; background:#fff; margin-bottom:14px; }
button, .btn { font:inherit; border:none; background:var(--accent); color:#fff; padding:10px 16px; border-radius:10px; cursor:pointer; font-weight:600; text-decoration:none; display:inline-block; }
button.secondary, .btn.secondary { background:#eef0f3; color:var(--ink); }
button.danger { background:#fee2e2; color:var(--bad); }
button:disabled { opacity:.6; cursor:not-allowed; }
.error { background:#fef2f2; color:var(--bad); border:1px solid #fecaca; padding:10px 12px; border-radius:10px; margin:0 0 14px; }
.ok { background:#e6f1ed; color:var(--accent); border:1px solid #c5e0d6; padding:10px 12px; border-radius:10px; margin:0 0 14px; }
.top { display:flex; flex-wrap:wrap; gap:10px; align-items:center; justify-content:space-between; margin-bottom:18px; }
.top nav { display:flex; gap:8px; flex-wrap:wrap; }
table { width:100%; border-collapse:collapse; }
th, td { padding:10px 8px; border-bottom:1px solid var(--line); text-align:left; vertical-align:top; }
th { font-size:12px; text-transform:uppercase; letter-spacing:.03em; color:var(--muted); }
.pill { display:inline-block; padding:2px 8px; border-radius:999px; font-size:12px; background:#eef0f3; }
.pill.admin { background:#e6f1ed; color:var(--accent); }
.pill.off { background:#f3f4f6; color:#9ca3af; }
.actions { display:flex; flex-wrap:wrap; gap:6px; }
.actions form { display:inline; }
.hint { color:var(--muted); font-size:13px; }
.grid2 { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
@media (max-width:640px) {
  .grid2 { grid-template-columns:1fr; }
  .wrap { margin:24px auto; padding:0 14px; }
  .wrap.wide { max-width:100%; }
  .card { padding:18px 14px; border-radius:12px; }
  .top { gap:12px; align-items:stretch; }
  .top nav { width:100%; }
  .top nav .btn, .top nav a.btn { flex:1 1 auto; text-align:center; min-height:44px; display:inline-flex; align-items:center; justify-content:center; }
  button, .btn { min-height:44px; padding:12px 16px; }
  input, select { min-height:44px; font-size:16px; }
  table { display:block; overflow-x:auto; -webkit-overflow-scrolling:touch; }
  th, td { white-space:nowrap; }
  .actions { flex-direction:column; align-items:stretch; }
  .actions form { display:flex; flex-wrap:wrap; gap:8px; }
  .actions input[type=password] { width:100% !important; min-width:0; }
  .inline-user-form { display:grid; gap:10px; }
  .inline-user-form input, .inline-user-form select { margin:0; width:100%; }
  .users-actions { margin-bottom:12px; }
}
@media (max-width:430px) {
  h1 { font-size:20px; }
  .wrap { margin:16px auto; }
}
/* People table: stack each person so actions are not cut off on a phone. */
@media (max-width:720px) {
  .wrap.wide .card:has(> table) { overflow-x:visible; }
  .wrap.wide table { display:block; width:100%; min-width:0 !important; overflow:visible; }
  .wrap.wide thead { display:none; }
  .wrap.wide tbody { display:block; width:100%; }
  .wrap.wide tbody tr { display:flex; flex-direction:column; align-items:stretch; gap:8px; width:100%; padding:14px 2px; border-bottom:1px solid var(--line); }
  .wrap.wide tbody tr[hidden] { display:none !important; }
  .wrap.wide tbody tr:last-child { border-bottom:0; }
  .wrap.wide tbody td { display:block; width:100%; white-space:normal; border-bottom:0; padding:0; }
  .wrap.wide .actions { display:flex; flex-direction:column; align-items:stretch; gap:8px; width:100%; }
  .wrap.wide .actions form { display:flex; flex-wrap:wrap; gap:8px; width:100%; }
  .wrap.wide .actions input[type=password] { width:100% !important; min-width:0; margin:0; }
  .wrap.wide .actions button { width:100%; }
  .inline-user-form { display:grid; gap:10px; width:100%; }
  .inline-user-form input, .inline-user-form select, .inline-user-form button { width:100%; margin:0; }
}
`;

const AUTH_HK_SCRIPT = `<script>(function(){
var lang='tc';
try{var s=localStorage.getItem('journalbot-books-language');if(s==='en'||s==='tc')lang=s;else if(document.cookie.includes('jb_lang=en'))lang='en';}catch(e){}
if(lang!=='tc')return;
document.documentElement.lang='zh-Hant';
var map={
  'Sign in':'登入','Sign in to continue':'請登入以繼續','Username':'使用者名稱','Password':'密碼',
  'Change password':'更改密碼','Current password':'目前密碼','New password':'新密碼','Confirm new password':'確認新密碼',
  'Update password':'更新密碼','Back to JournalBot':'返回 JournalBot',
  'Users':'使用者管理','Add user':'新增使用者','Add person':'新增人員','Role':'角色','Status':'狀態','Actions':'操作',
  'Admin':'系統管理員','Staff':'職員','Active':'啟用','Disabled':'停用','Disable':'停用','Enable':'啟用',
  'Delete':'刪除','Reset password':'重設密碼','Log out':'登出','Books':'會計系統','Chat':'對話',
  'WhatsApp':'WhatsApp 網關','WhatsApp gateway':'WhatsApp 網關','Connect':'連線','Disconnect':'中斷連線',
  'Password updated. You can keep using JournalBot.':'密碼已更新，你可以繼續使用 JournalBot。'
};
var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),n;
while((n=w.nextNode())){var p=n.parentElement;if(!p||p.tagName==='SCRIPT'||p.tagName==='STYLE')continue;var t=n.nodeValue.trim();if(map[t])n.nodeValue=n.nodeValue.replace(t,map[t]);}
document.querySelectorAll('[placeholder]').forEach(function(el){var v=el.getAttribute('placeholder');if(v&&map[v.trim()])el.setAttribute('placeholder',map[v.trim()]);});
})();</script>`;

function layout({ title, body, wide }) {
  return "<!doctype html>\n<html lang=\"zh-Hant\"><head><meta charset=\"utf-8\"/>" +
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"/>" +
    "<title>" + escapeHtml(title) + "</title><style>" + STYLE +
    ".gw-banner{display:flex;align-items:center;justify-content:space-between;gap:12px}" +
    ".gw-banner-close{border:0!important;background:transparent!important;color:inherit!important;padding:2px 6px!important;min-height:0!important;font-size:14px;line-height:1;opacity:.65;cursor:pointer;border-radius:6px!important;flex:0 0 auto}" +
    ".gw-banner-close:hover{opacity:1;background:rgba(0,0,0,.06)!important}" +
    "</style></head>" +
    "<body><div class=\"wrap" + (wide ? " wide" : "") + "\">" + body + "</div>" + AUTH_HK_SCRIPT + "</body></html>";
}

export function loginPage({ error, next, site = {} } = {}) {
  const err = error ? "<div class=\"login-error\" role=\"alert\">" + escapeHtml(error) + "</div>" : "";
  const nextField = next ? "<input type=\"hidden\" name=\"next\" value=\"" + escapeHtml(next) + "\"/>" : "";
  const name = escapeHtml(site.name || "JournalBot");
  const body =
    `<style>
      body:has(.login-shell) { background:#050505; color:#f5f5f7; overflow-x:hidden; }
      .wrap:has(.login-shell) { max-width:none; margin:0; padding:0; }
      .login-shell {
        --login-wordmark-size:clamp(44px, 12vw, 72px);
        height:100vh;
        height:100dvh;
        display:flex;
        flex-direction:column;
        align-items:center;
        justify-content:center;
        background:#050505;
        color:#f5f5f7;
        padding: 0 24px;
        box-sizing:border-box;
        overflow-y:auto;
      }
      .login-column {
        width:min(100%, 380px);
        flex:0 0 auto;
        display:flex;
        flex-direction:column;
        align-items:center;
        margin-top:auto;
        margin-bottom:auto;
      }
      .login-wordmark {
        margin:0;
        color:#fff;
        font-size:var(--login-wordmark-size, clamp(44px, 12vw, 72px));
        line-height:1;
        font-weight:650;
        letter-spacing:-.055em;
        text-align:center;
      }
      .login-sub {
        margin:16px 0 0;
        color:#a1a1a6;
        font-size:17px;
        line-height:1.4;
        text-align:center;
      }
      .login-form {
        width:100%;
        margin-top:clamp(48px, 12vh, 120px);
        display:flex;
        flex-direction:column;
        gap:16px;
      }
      .login-form label.sr-only {
        position:absolute;
        width:1px;
        height:1px;
        padding:0;
        margin:-1px;
        overflow:hidden;
        clip:rect(0,0,0,0);
        white-space:nowrap;
        border:0;
      }
      .login-form input:not([type=hidden]),
      .login-form button {
        width:100%;
        height:56px;
        margin:0;
        border:0;
        border-radius:999px;
        background:#1c1c1e;
        color:#f5f5f7;
        font:inherit;
        font-size:17px;
        font-weight:560;
        text-align:center;
        padding:0 22px;
        box-sizing:border-box;
      }
      .login-form input:not([type=hidden])::placeholder { color:#8e8e93; opacity:1; }
      .login-form input:not([type=hidden]):focus-visible,
      .login-form button:focus-visible {
        outline:2px solid rgba(245,245,247,.45);
        outline-offset:3px;
      }
      .login-form button { cursor:pointer; background:#2c2c2e; }
      .login-form button:hover { background:#3a3a3c; }
      .login-error {
        width:100%;
        margin:0;
        padding:12px 16px;
        border-radius:16px;
        background:#2a1515;
        color:#ffb4b4;
        text-align:center;
        font-size:14px;
      }
      @media (max-width:430px) {
        .login-shell { --login-wordmark-size:48px; padding: 0 20px; }
        .login-sub { font-size:16px; }
        .login-form { margin-top:56px; gap:14px; }
        .login-form input:not([type=hidden]),
        .login-form button { height:54px; font-size:16px; }
      }
    </style>
    <div class="login-shell">
      <div class="login-column">
        <h1 class="login-wordmark">${name}</h1>
        <p class="login-sub">Sign in to your workspace</p>
        <form class="login-form" method="post" action="/login" autocomplete="on">
          ${err}
          ${nextField}
          <label class="sr-only" for="username">Username</label>
          <input id="username" name="username" autocomplete="username" placeholder="Username" required />
          <label class="sr-only" for="password">Password</label>
          <input id="password" name="password" type="password" autocomplete="current-password" placeholder="Password" required />
          <button type="submit">Sign in</button>
        </form>
      </div>
    </div>`;
  return layout({ title: "Sign in · JournalBot", body });
}

export function changePasswordPage({ error, ok, forced } = {}) {
  const closeBannerBtn = "<button type=\"button\" class=\"gw-banner-close\" aria-label=\"Dismiss\" onclick=\"this.parentElement.remove()\">✕</button>";
  const err = error ? "<div class=\"error gw-banner\" role=\"alert\"><span>" + escapeHtml(error) + "</span>" + closeBannerBtn + "</div>" : "";
  const good = ok ? "<div class=\"ok gw-banner\"><span>" + escapeHtml(ok) + "</span>" + closeBannerBtn + "</div>" : "";
  const note = forced
    ? "<p class=\"sub\">Please choose a new password before you continue. This keeps the account safer.</p>"
    : "<p class=\"sub\">Change the password for your JournalBot account.</p>";
  const body =
    "<div class=\"card\"><h1>Change password</h1>" + note + err + good +
    "<form method=\"post\" action=\"/change-password\">" +
    "<label for=\"current\">Current password</label>" +
    "<input id=\"current\" name=\"current\" type=\"password\" autocomplete=\"current-password\" required />" +
    "<label for=\"password\">New password</label>" +
    "<input id=\"password\" name=\"password\" type=\"password\" autocomplete=\"new-password\" required minlength=\"8\" />" +
    "<label for=\"password2\">New password again</label>" +
    "<input id=\"password2\" name=\"password2\" type=\"password\" autocomplete=\"new-password\" required minlength=\"8\" />" +
    "<button type=\"submit\">Save new password</button>" +
    (forced ? "" : " <a class=\"btn secondary\" href=\"/\">Cancel</a>") +
    "</form></div>";
  return layout({ title: "Change password · JournalBot", body });
}

function fmtWhen(iso) {
  if (!iso) return "Never";
  try {
    return new Date(iso).toLocaleString("en-HK", { timeZone: "Asia/Hong_Kong", dateStyle: "medium", timeStyle: "short" }) + " HKT";
  } catch {
    return iso;
  }
}

export function usersPage({ user, users, error, ok } = {}) {
  const closeBannerBtn = "<button type=\"button\" class=\"gw-banner-close\" aria-label=\"Dismiss\" onclick=\"this.parentElement.remove()\">✕</button>";
  const err = error ? "<div class=\"error gw-banner\" role=\"alert\"><span>" + escapeHtml(error) + "</span>" + closeBannerBtn + "</div>" : "";
  const good = ok ? "<div class=\"ok gw-banner\"><span>" + escapeHtml(ok) + "</span>" + closeBannerBtn + "</div>" : "";
  const rows = (users || []).map((u) => {
    const rolePill = u.role === "admin" ? "admin" : "";
    const status = u.active
      ? "<span class=\"pill\">Active</span>"
      : "<span class=\"pill off\">Turned off</span>";
    const isSelf = u.id === user.id;
    const toggleLabel = u.active ? "Turn off" : "Turn on";
    const actions =
      "<div class=\"actions\">" +
      "<form method=\"post\" action=\"/users/" + u.id + "/reset-password\" onsubmit=\"return confirm('Reset password for " + escapeHtml(u.username) + "? They will need the new password you set.');\">" +
      "<input name=\"password\" type=\"password\" placeholder=\"New password\" minlength=\"8\" required style=\"width:140px;margin:0\" /> " +
      "<button type=\"submit\" class=\"secondary\">Reset password</button></form>" +
      (isSelf ? "" :
        "<form method=\"post\" action=\"/users/" + u.id + "/toggle\">" +
        "<button type=\"submit\" class=\"secondary\">" + toggleLabel + "</button></form>" +
        "<form method=\"post\" action=\"/users/" + u.id + "/delete\" onsubmit=\"return confirm('Delete " + escapeHtml(u.username) + "? This cannot be undone.');\">" +
        "<button type=\"submit\" class=\"danger\">Delete</button></form>") +
      "</div>";
    return "<tr><td><strong>" + escapeHtml(u.username) + "</strong><div class=\"hint\">" + escapeHtml(u.displayName) +
      (isSelf ? " (you)" : "") + "</div></td>" +
      "<td><span class=\"pill " + rolePill + "\">" + escapeHtml(u.role) + "</span></td>" +
      "<td>" + status + "</td>" +
      "<td class=\"hint\">" + escapeHtml(fmtWhen(u.lastSignIn)) + "</td>" +
      "<td>" + actions + "</td></tr>";
  }).join("");

  const body =
    "<div class=\"top\"><div><h1 style=\"margin:0\">People</h1>" +
    "</div>" +
    "<nav><a class=\"btn secondary\" href=\"/\">Open chat</a>" +
    "<a class=\"btn secondary\" href=\"/books/\">Open books</a>" +
    "<a class=\"btn secondary\" href=\"/whatsapp\">WhatsApp</a>" +
    "<a class=\"btn secondary\" href=\"/change-password\">My password</a>" +
    "<a class=\"btn secondary\" href=\"/logout\">Sign out</a></nav></div>" +
    err + good +
    "<div class=\"users-actions\"><button type=\"button\" class=\"secondary\" id=\"showAddPerson\" onclick=\"document.getElementById('addPersonRow').hidden=false;this.hidden=true\">+ Add person</button></div>" +
    "<div class=\"card\"><table><thead><tr>" +
    "<th>Person</th><th>Role</th><th>Status</th><th>Last sign-in</th><th>Actions</th>" +
    "</tr></thead><tbody><tr id=\"addPersonRow\" hidden><td colspan=5><form method=\"post\" action=\"/users/add\" class=\"inline-user-form\">" +
    "<input name=\"username\" placeholder=\"Username\" required /><input name=\"displayName\" placeholder=\"Display name\" />" +
    "<input name=\"password\" type=\"password\" placeholder=\"Password\" required minlength=\"8\" />" +
    "<select name=\"role\"><option value=\"staff\">Staff</option><option value=\"admin\">Admin</option></select>" +
    "<button type=\"submit\">Save</button><button type=\"button\" class=\"secondary\" onclick=\"document.getElementById('addPersonRow').hidden=true;document.getElementById('showAddPerson').hidden=false\">Cancel</button></form></td></tr>" + (rows || "<tr><td colspan=5 class=\"hint\">No people yet.</td></tr>") +
    "</tbody></table></div>";

  return layout({ title: "People · JournalBot", body, wide: true });
}


export function whatsappPage({ user, state, error, ok } = {}) {
  const closeBannerBtn = "<button type=\"button\" class=\"gw-banner-close\" aria-label=\"Dismiss\" onclick=\"this.parentElement.remove()\">✕</button>";
  const err = error ? "<div class=\"error gw-banner\" role=\"alert\"><span>" + escapeHtml(error) + "</span>" + closeBannerBtn + "</div>" : "";
  const good = ok ? "<div class=\"ok gw-banner\"><span>" + escapeHtml(ok) + "</span>" + closeBannerBtn + "</div>" : "";
  const st = state || {};
  const roleMenu = st.roleMenu || {prompt:'請選擇登入身份：',admin:'管理員',client:'客戶',namePrompt:'請問點樣稱呼你？',clientPrompt:'請問你想辦理咩事？',clientOptions:['上載文件','新申請','查詢進度','其他查詢','Logout']};
  const requirePassword = st.requirePassword !== false;
  const requireClientPassword = st.requireClientPassword !== false;
  const allowAdminInMenu = Boolean(st.allowAdminInMenu);
  const adminMenuEffective = requirePassword && allowAdminInMenu;
  const greetingMsgVal = (st.greeting && st.greeting.message) || '你好，歡迎使用 JournalBot！請問有咩可以幫到你？';
  const roleFieldDefs = adminMenuEffective
    ? [['prompt','身份選擇提示'],['admin','管理員選項'],['client','客戶選項'],['greetingMessage','歡迎訊息（免密碼首次對話時顯示）'],['namePrompt','詢問姓名'],['clientPrompt','客戶選單提示']]
    : [['greetingMessage','歡迎訊息（免密碼首次對話時顯示）'],['namePrompt','詢問姓名'],['clientPrompt','客戶選單提示']];
  const roleFields = roleFieldDefs.map(([name,label]) => {
    const val = name === 'greetingMessage' ? greetingMsgVal : roleMenu[name];
    const req = name === 'greetingMessage' ? '' : ' required';
    return '<label for="role-'+name+'">'+label+'</label><input id="role-'+name+'" name="'+name+'" maxlength="300"'+req+' value="'+escapeHtml(val)+'"/>';
  }).join('');
  const roleFormTitle = adminMenuEffective ? '身份及客戶選單' : '客戶選單';
  const roleClientOpts = Array.isArray(roleMenu.clientOptions) ? (roleMenu.clientOptions.length === 4 ? [...roleMenu.clientOptions, 'Logout'] : roleMenu.clientOptions) : ['上載文件','新申請','查詢進度','其他查詢','Logout'];
  const defaultUploadOpts = [
    { label: 'Statutory doc', filePrefix: '01_STATUTORY', folderPath: '01_STATUTORY' },
    { label: 'Banking doc', filePrefix: '02_BANKING', folderPath: '02_BANKING' },
    { label: 'Revenue doc', filePrefix: '03_REVENUE', folderPath: '03_REVENUE' },
    { label: 'Expense receipt', filePrefix: '04_EXPENSE', folderPath: '04_EXPENSES' },
    { label: 'Payroll (IR56B/IR56M/MPF/Payroll receipt)', filePrefix: '05_PAYROLL', folderPath: '05_PAYROLL' },
    { label: 'Fixed asset', filePrefix: '06_FIXED_ASSET', folderPath: '06_FIXED_ASSETS' },
    { label: 'Prior year audit report', filePrefix: '07_PRIOR_AUDIT', folderPath: '07_PRIOR_AUDIT' },
  ];
  const uploadPromptVal = roleMenu.uploadPrompt || '請選擇要上載嘅文件類別：';
  const rawUpOpts = Array.isArray(roleMenu.uploadOptions) && roleMenu.uploadOptions.length ? roleMenu.uploadOptions : defaultUploadOpts;
  const uploadOptsVal = rawUpOpts.map((o) => typeof o === 'string'
    ? { label: o, filePrefix: '', folderPath: '' }
    : { label: String(o?.label || ''), filePrefix: String(o?.filePrefix || ''), folderPath: String(o?.folderPath || '') }
  ).filter((o) => o.label);
  const uploadReplyVal = roleMenu.uploadReply || '已選擇「{category}」📁\n請直接傳送相片、PDF 或 DOCX 文件；完成後可輸入「0」轉選其他類別，或輸入「menu」返回主選單。';
  const uploadFilePrefixVal = roleMenu.uploadFilePrefix || '';
  const uploadRowsHtml = uploadOptsVal.map((item, i) =>
    '<tr class="up-cat-row">' +
      '<td style="width:32px;color:#64748b;font-weight:600;text-align:center">' + (i + 1) + '</td>' +
      '<td><input type="text" class="up-cat-label" value="' + escapeHtml(item.label) + '" placeholder="e.g. Expense receipt" style="margin:0;width:100%" /></td>' +
      '<td><div style="display:flex;gap:6px;align-items:center">' +
        '<input type="text" class="up-cat-path" value="' + escapeHtml(item.folderPath) + '" placeholder="e.g. 04_EXPENSES" style="margin:0;flex:1;min-width:0;font-family:ui-monospace,monospace;font-size:12px" />' +
        '<button type="button" class="secondary" style="flex:0 0 auto;padding:6px 10px;font-size:12px;white-space:nowrap" onclick="jbOpenFolderPicker(this)">📁 Browse</button>' +
      '</div></td>' +
      '<td style="width:36px;text-align:center"><button type="button" class="gw-banner-close" title="Remove" onclick="jbUpCatDel(this)">✕</button></td>' +
    '</tr>'
  ).join('');
  const folderPickerModal =
    '<div id="jbFolderPickerBg" style="display:none;position:fixed;inset:0;z-index:999;background:rgba(15,23,42,.38);align-items:center;justify-content:center;padding:16px">' +
      '<div style="width:min(560px,100%);max-height:82vh;background:#fff;border-radius:16px;box-shadow:0 20px 50px rgba(15,23,42,.22);display:flex;flex-direction:column;overflow:hidden;border:1px solid #e2e8f0">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid #e2e8f0">' +
          '<strong style="font-size:15px;color:#0f172a">📁 Select Files Folder</strong>' +
          '<button type="button" class="gw-banner-close" onclick="jbCloseFolderPicker()" aria-label="Close">✕</button>' +
        '</div>' +
        '<div style="padding:12px 18px;border-bottom:1px solid #f1f5f9;display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:#f8fafc">' +
          '<select id="jbFpClientSel" style="margin:0;width:auto;min-width:170px;font-size:12.5px" onchange="jbFpSwitchClient(this.value)"></select>' +
          '<div id="jbFpCrumb" style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;font-size:12.5px;color:#475569"></div>' +
        '</div>' +
        '<div id="jbFpList" style="flex:1 1 auto;overflow-y:auto;padding:8px 12px;min-height:200px"></div>' +
        '<div style="padding:10px 18px;border-top:1px solid #f1f5f9;background:#f8fafc;display:flex;gap:8px;align-items:center">' +
          '<input type="text" id="jbFpNewName" placeholder="New folder name…" style="margin:0;flex:1;font-size:12.5px" onkeydown="if(event.key===\'Enter\'){event.preventDefault();jbFpCreateFolder();}" />' +
          '<button type="button" class="secondary" style="white-space:nowrap;font-size:12.5px" onclick="jbFpCreateFolder()">+ New Folder</button>' +
        '</div>' +
        '<div style="padding:12px 18px;border-top:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;gap:10px;background:#fff">' +
          '<span id="jbFpCurPath" style="font-size:12px;color:#64748b;font-family:ui-monospace,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></span>' +
          '<div style="display:flex;gap:8px;flex-shrink:0">' +
            '<button type="button" class="secondary" onclick="jbCloseFolderPicker()">Cancel</button>' +
            '<button type="button" onclick="jbFpConfirmCurrent()">Select Folder</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  const roleForm =
    '<div class="card" style="margin-top:16px">' +
      '<h2 style="font-size:16px;margin:16px 0">' + roleFormTitle + '</h2>' +
      '<form method="post" action="/whatsapp/role-menu" id="roleMenuForm" onsubmit="jbUpCatSerialize()">' +
        roleFields +
        '<label for="clientOptions">客戶選項（每行一項，依次為上載、新申請、查詢進度、其他查詢、Logout）</label>' +
        '<textarea id="clientOptions" name="clientOptions" rows="5" required style="width:100%;font:inherit;border:1px solid var(--line);border-radius:10px;padding:10px;margin-bottom:14px">' + escapeHtml(roleClientOpts.join('\n')) + '</textarea>' +
        '<div style="margin:12px 0 14px;padding:14px 16px;border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc">' +
          '<h3 style="margin:0 0 8px;font-size:14px;color:#0f172a">選項 1：上載文件子選單（Upload Sub-menu &amp; Files Folder Path）</h3>' +
          '<p class="hint" style="margin:0 0 12px">客戶揀「1. 上載文件」後，Bot 會先顯示以下子選單；每個類別可點擊 <strong>📁 Browse</strong> 瀏覽或建立 <strong>Files 模組資料夾</strong>（亦支援直接輸入路徑，例如 <code>02_BANKING/2026</code>）。</p>' +
          '<label for="uploadPrompt">子選單提示</label>' +
          '<input id="uploadPrompt" name="uploadPrompt" type="text" maxlength="300" value="' + escapeHtml(uploadPromptVal) + '" />' +
          '<label style="margin-bottom:6px">文件類別選項及 Files 儲存路徑</label>' +
          '<input type="hidden" name="uploadOptionsJson" id="uploadOptionsJson" value="" />' +
          '<table style="width:100%;border-collapse:collapse;background:#fff;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;margin-bottom:10px">' +
            '<thead><tr style="background:#f1f5f9"><th style="width:32px;text-align:center;padding:6px">#</th><th style="text-align:left;padding:6px 8px">文件類別名稱（WhatsApp 顯示）</th><th style="text-align:left;padding:6px 8px">Files 儲存資料夾路徑（Folder Path）</th><th style="width:36px"></th></tr></thead>' +
            '<tbody id="upCatTbody">' + uploadRowsHtml + '</tbody>' +
          '</table>' +
          '<div style="margin-bottom:12px"><button type="button" class="secondary" onclick="jbUpCatAdd()">+ 新增類別</button></div>' +
          '<label for="uploadFilePrefix">上載檔名前綴（File Prefix） <span class="hint" style="font-weight:400">(格式：<code>&lt;PREFIX&gt;_YYYYMMDD_5645g54.jpg</code>；留空則自動以資料夾名稱作前綴)</span></label>' +
          '<input id="uploadFilePrefix" name="uploadFilePrefix" type="text" maxlength="40" value="' + escapeHtml(uploadFilePrefixVal) + '" placeholder="留空＝自動使用資料夾名稱（例如 04_EXPENSES）" style="font-family:ui-monospace,monospace;font-size:12.5px" />' +
          '<label for="uploadReply">選擇類別後回覆訊息 <span class="hint" style="font-weight:400">(可用 <code>{category}</code> 代表已選類別)</span></label>' +
          '<textarea id="uploadReply" name="uploadReply" rows="2" maxlength="500" style="width:100%;font:inherit;border:1px solid var(--line);border-radius:10px;padding:10px;margin-bottom:4px">' + escapeHtml(uploadReplyVal) + '</textarea>' +
        '</div>' +
        '<button type="submit" style="margin-bottom:16px">儲存選單</button>' +
      '</form>' +
      folderPickerModal +
      '<script>' +
        'function jbUpCatRenumber(){document.querySelectorAll("#upCatTbody .up-cat-row").forEach(function(tr,i){var td=tr.querySelector("td");if(td)td.textContent=String(i+1);});}' +
        'function jbUpCatDel(btn){var tr=btn.closest("tr");if(tr)tr.remove();jbUpCatRenumber();}' +
        'function jbUpCatAdd(){var tb=document.getElementById("upCatTbody");if(!tb)return;var tr=document.createElement("tr");tr.className="up-cat-row";tr.innerHTML=\'<td style="width:32px;color:#64748b;font-weight:600;text-align:center"></td><td><input type="text" class="up-cat-label" value="" placeholder="e.g. Tax return" style="margin:0;width:100%" /></td><td><div style="display:flex;gap:6px;align-items:center"><input type="text" class="up-cat-path" value="" placeholder="e.g. 08_TAX" style="margin:0;flex:1;min-width:0;font-family:ui-monospace,monospace;font-size:12px" /><button type="button" class="secondary" style="flex:0 0 auto;padding:6px 10px;font-size:12px;white-space:nowrap" onclick="jbOpenFolderPicker(this)">📁 Browse</button></div></td><td style="width:36px;text-align:center"><button type="button" class="gw-banner-close" title="Remove" onclick="jbUpCatDel(this)">✕</button></td>\';tb.appendChild(tr);jbUpCatRenumber();tr.querySelector(".up-cat-label")?.focus();}' +
        'function jbUpCatSerialize(){var items=[];document.querySelectorAll("#upCatTbody .up-cat-row").forEach(function(tr){var lbl=(tr.querySelector(".up-cat-label")?.value||"").trim();var fp=(tr.querySelector(".up-cat-path")?.value||"").trim();if(lbl)items.push({label:lbl,folderPath:fp});});var h=document.getElementById("uploadOptionsJson");if(h)h.value=JSON.stringify(items);}' +
        'var _fpTarget=null,_fpFolders=[],_fpClients=[],_fpClientId="",_fpStack=[];' +
        'function jbCloseFolderPicker(){var bg=document.getElementById("jbFolderPickerBg");if(bg)bg.style.display="none";_fpTarget=null;}' +
        'function jbFpEsc(s){return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}' +
        'function jbFpPathFor(id){var parts=[];var cur=_fpFolders.find(function(f){return f.id===id;});var guard=0;while(cur&&guard++<20){parts.unshift(cur.name);cur=cur.parent_id?_fpFolders.find(function(f){return f.id===cur.parent_id;}):null;}return parts.join("/");}' +
        'function jbFpCurParentId(){return _fpStack.length?_fpStack[_fpStack.length-1].id:null;}' +
        'function jbFpCurPathStr(){return _fpStack.map(function(x){return x.name;}).join("/");}' +
        'function jbFpRender(){' +
          'var crumb=document.getElementById("jbFpCrumb");var list=document.getElementById("jbFpList");var curLbl=document.getElementById("jbFpCurPath");' +
          'if(crumb){var h=\'<button type="button" class="gw-cmd-link" style="padding:2px 4px!important" onclick="jbFpGoDepth(0)">Root</button>\';_fpStack.forEach(function(s,idx){h+=\'<span style="color:#94a3b8">/</span><button type="button" class="gw-cmd-link" style="padding:2px 4px!important" onclick="jbFpGoDepth(\'+(idx+1)+\')">\'+jbFpEsc(s.name)+\'</button>\';});crumb.innerHTML=h;}' +
          'if(curLbl){var p=jbFpCurPathStr();curLbl.textContent=p?("Path: "+p):"Root (no subfolder)";}' +
          'var pid=jbFpCurParentId();' +
          'var cid=_fpClientId?Number(_fpClientId):null;' +
          'var kids=_fpFolders.filter(function(f){var fCid=f.client_id==null?null:Number(f.client_id);return (f.parent_id||null)===pid && fCid===cid;});' +
          'if(!list)return;' +
          'if(!kids.length){list.innerHTML=\'<p class="hint" style="padding:24px 8px;text-align:center;margin:0">No folders here yet. Create one below.</p>\';return;}' +
          'list.innerHTML=kids.map(function(f){' +
            'var full=jbFpPathFor(f.id);' +
            'return \'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-bottom:1px solid #f1f5f9">\'+' +
              '\'<button type="button" style="flex:1;text-align:left;border:0;background:transparent;color:#0f172a;font:inherit;font-size:13px;font-weight:500;cursor:pointer;padding:2px 4px;display:flex;align-items:center;gap:8px" onclick="jbFpOpen(\\\'\'+jbFpEsc(f.id)+\'\\\')"><span>📁</span><span>\'+jbFpEsc(f.name)+\'</span></button>\'+' +
              '\'<button type="button" class="secondary" style="padding:4px 10px;font-size:12px" onclick="jbFpPick(\\\'\'+jbFpEsc(full)+\'\\\')">Select</button>\'+' +
            '\'</div>\';' +
          '}).join("");' +
        '}' +
        'function jbFpGoDepth(d){_fpStack=_fpStack.slice(0,d);jbFpRender();}' +
        'function jbFpOpen(id){var f=_fpFolders.find(function(x){return x.id===id;});if(!f)return;_fpStack.push({id:f.id,name:f.name});jbFpRender();}' +
        'function jbFpPick(pathStr){if(_fpTarget)_fpTarget.value=pathStr;jbCloseFolderPicker();}' +
        'function jbFpConfirmCurrent(){jbFpPick(jbFpCurPathStr());}' +
        'function jbFpSwitchClient(val){_fpClientId=val;_fpStack=[];jbFpRender();}' +
        'async function jbFpLoad(){' +
          'var list=document.getElementById("jbFpList");if(list)list.innerHTML=\'<p class="hint" style="padding:20px;text-align:center">Loading folders…</p>\';' +
          'try{' +
            'var res=await Promise.all([fetch("/books/file-folders",{credentials:"same-origin"}).then(function(r){return r.ok?r.json():[];}),fetch("/books/api/list_clients",{credentials:"same-origin"}).then(function(r){return r.ok?r.json():[];})]);' +
            '_fpFolders=Array.isArray(res[0])?res[0]:[];_fpClients=Array.isArray(res[1])?res[1]:[];' +
            'var sel=document.getElementById("jbFpClientSel");' +
            'if(sel){var opts=\'<option value="">Global (All Clients)</option>\'+_fpClients.map(function(c){return \'<option value="\'+c.id+\'">\'+jbFpEsc(c.name)+\'</option>\';}).join("");sel.innerHTML=opts;if(!_fpClientId&&_fpClients.length){_fpClientId=String(_fpClients[0].id);}sel.value=_fpClientId;}' +
            'jbFpRender();' +
          '}catch(e){if(list)list.innerHTML=\'<p class="error">Failed to load folders.</p>\';}' +
        '}' +
        'async function jbFpCreateFolder(){' +
          'var inp=document.getElementById("jbFpNewName");var name=(inp?.value||"").trim();if(!name){inp?.focus();return;}' +
          'try{' +
            'var r=await fetch("/books/file-folders",{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json"},body:JSON.stringify({name:name,parent_id:jbFpCurParentId(),client_id:_fpClientId?Number(_fpClientId):null})});' +
            'var d=await r.json();if(!r.ok)throw new Error(d.error||"Failed to create folder");' +
            'if(inp)inp.value="";_fpFolders.push(d);_fpFolders.sort(function(a,b){return String(a.name).localeCompare(String(b.name));});jbFpRender();' +
          '}catch(e){alert(e.message||String(e));}' +
        '}' +
        'function jbOpenFolderPicker(btn){' +
          'var tr=btn.closest("tr");_fpTarget=tr?tr.querySelector(".up-cat-path"):null;_fpStack=[];' +
          'var bg=document.getElementById("jbFolderPickerBg");if(bg)bg.style.display="flex";' +
          'jbFpLoad();' +
        '}' +
      '</script>' +
    '</div>';
  const passwordPolicyCard =
    '<div class="card" style="margin-top:16px">' +
      '<form method="post" action="/whatsapp/password-policy" id="pwPolicyForm">' +
        '<label style="display:flex;align-items:center;gap:8px;margin:0;cursor:pointer;font-weight:600">' +
          '<input type="checkbox" id="reqPwChk" name="requirePassword" value="1" style="width:auto"' + (requirePassword ? ' checked' : '') + ' onchange="jbSyncPwPolicy(this.form)" />' +
          '<span>Required password</span>' +
        '</label>' +
        '<div id="pwRolesWrap" style="margin:10px 0 0 24px;display:flex;flex-direction:column;gap:8px"' + (requirePassword ? '' : ' hidden') + '>' +
          '<label style="display:flex;align-items:center;gap:8px;margin:0;cursor:pointer">' +
            '<input type="checkbox" id="reqClientPwChk" name="requireClientPassword" value="1" style="width:auto"' + (requireClientPassword ? ' checked' : '') + ' onchange="jbSyncPwPolicy(this.form)" />' +
            '<span>Client</span>' +
          '</label>' +
          '<label style="display:flex;align-items:center;gap:8px;margin:0;cursor:pointer">' +
            '<input type="checkbox" id="reqAdminPwChk" name="allowAdminInMenu" value="1" style="width:auto"' + (allowAdminInMenu ? ' checked' : '') + ' onchange="jbSyncPwPolicy(this.form)" />' +
            '<span>Admin</span>' +
          '</label>' +
        '</div>' +
      '</form>' +
      '<script>function jbSyncPwPolicy(f){var req=document.getElementById("reqPwChk").checked;var cl=document.getElementById("reqClientPwChk").checked;var ad=document.getElementById("reqAdminPwChk").checked;var rw=document.getElementById("pwRolesWrap");if(rw)rw.hidden=!req;var cc=document.getElementById("clientPasswordCard");if(cc)cc.hidden=!(req&&cl);var ac=document.getElementById("adminPasswordCard");if(ac)ac.hidden=!(req&&ad);var mc=document.getElementById("pwMessagesCard");if(mc)mc.hidden=!req;f.submit();}</script>' +
    '</div>';
  const pwExpiryMin = Math.max(1, Math.round(Number(st.passwordExpiryMinutes) || 720));
  const pwExpiryLbl = st.passwordExpiryLabel || (pwExpiryMin < 60 ? `${pwExpiryMin} 分鐘` : (pwExpiryMin % 60 === 0 ? `${pwExpiryMin / 60} 小時` : `${Math.floor(pwExpiryMin / 60)} 小時 ${pwExpiryMin % 60} 分鐘`));
  const pwExpiryPresets = [
    [15, "15 minutes"],
    [30, "30 minutes"],
    [60, "1 hour"],
    [120, "2 hours"],
    [360, "6 hours"],
    [720, "12 hours"],
    [1440, "24 hours (1 day)"],
    [10080, "7 days"],
  ];
  const isPreset = pwExpiryPresets.some(([m]) => m === pwExpiryMin);
  const pwMsg = st.passwordMessages || {
    prompt: "你好！請輸入管理員提供嘅密碼以繼續。",
    verified: "驗證成功，有效期為 {expiry}。",
    adminPrompt: "請輸入管理員密碼。",
    adminInvalid: "管理員密碼不正確，請再試。",
    locked: "驗證次數過多，請 15 分鐘後再試。",
  };
  const verifiedVal = pwMsg.verified === "驗證成功，有效期為 12 小時。" ? "驗證成功，有效期為 {expiry}。" : (pwMsg.verified || "");
  const passwordMessagesCard =
    '<div class="card" id="pwMessagesCard" style="margin-top:16px"' + (requirePassword ? '' : ' hidden') + '>' +
      '<h2 style="font-size:16px;margin:16px 0">Password expiry &amp; WhatsApp response text</h2>' +
      '<p class="hint">Set how long verification stays valid and customize the WhatsApp messages sent to users.</p>' +
      '<form method="post" action="/whatsapp/password-messages">' +
        '<label for="pwExpiryPreset">Password expiry period</label>' +
        '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:14px">' +
          '<select id="pwExpiryPreset" style="width:auto;min-width:190px;margin:0" onchange="var inp=document.getElementById(\'pwExpiryMin\');if(this.value!==\'custom\'){inp.value=this.value;}else{inp.focus();inp.select();}">' +
            pwExpiryPresets.map(([m, lbl]) => '<option value="' + m + '"' + (pwExpiryMin === m ? ' selected' : '') + '>' + lbl + '</option>').join('') +
            '<option value="custom"' + (!isPreset ? ' selected' : '') + '>Custom (minutes)…</option>' +
          '</select>' +
          '<input id="pwExpiryMin" name="expiryMinutes" type="number" min="1" max="43200" required value="' + pwExpiryMin + '" style="width:120px;margin:0" oninput="var s=document.getElementById(\'pwExpiryPreset\');var opt=[...s.options].find(function(o){return o.value===this.value;}.bind(this));s.value=opt?opt.value:\'custom\';" />' +
          '<span class="hint" style="margin:0">minutes (currently: <strong>' + escapeHtml(pwExpiryLbl) + '</strong>)</span>' +
        '</div>' +
        '<label for="pwMsgPrompt">Ask for password</label>' +
        '<input id="pwMsgPrompt" name="prompt" type="text" maxlength="500" required value="' + escapeHtml(pwMsg.prompt || "") + '" />' +
        '<label for="pwMsgVerified">Password verified <span class="hint" style="font-weight:400">(use <code>{expiry}</code> for dynamic expiry, e.g. ' + escapeHtml(pwExpiryLbl) + ')</span></label>' +
        '<input id="pwMsgVerified" name="verified" type="text" maxlength="500" required value="' + escapeHtml(verifiedVal) + '" />' +
        '<label for="pwMsgAdminPrompt">Ask for admin password</label>' +
        '<input id="pwMsgAdminPrompt" name="adminPrompt" type="text" maxlength="500" required value="' + escapeHtml(pwMsg.adminPrompt || "") + '" />' +
        '<label for="pwMsgAdminInvalid">Incorrect admin password</label>' +
        '<input id="pwMsgAdminInvalid" name="adminInvalid" type="text" maxlength="500" required value="' + escapeHtml(pwMsg.adminInvalid || "") + '" />' +
        '<label for="pwMsgLocked">Too many failed attempts</label>' +
        '<input id="pwMsgLocked" name="locked" type="text" maxlength="500" required value="' + escapeHtml(pwMsg.locked || "") + '" />' +
        '<button type="submit" style="margin-bottom:16px">Save expiry &amp; response text</button>' +
      '</form>' +
    '</div>';
  const adminPasswordForm = '<div class="card" id="adminPasswordCard" style="margin-top:16px"' + (adminMenuEffective ? '' : ' hidden') + '><h2 style="font-size:16px;margin:16px 0">管理員選單密碼</h2><p class="hint">'+(st.adminAccessConfigured ? '已設定。修改後所有人需要重新選擇身份。' : '請設定與客戶密碼不同的管理員密碼。')+'</p><form method="post" action="/whatsapp/admin-password"><label for="adminMenuPassword">管理員密碼</label><input id="adminMenuPassword" name="password" type="text" autocomplete="off" minlength="12" maxlength="128" required/><button type="button" class="secondary" onclick="const a=new Uint8Array(18);crypto.getRandomValues(a);document.getElementById(&quot;adminMenuPassword&quot;).value=Array.from(a,x=>x.toString(16).padStart(2,&quot;0&quot;)).join(&quot;&quot;)">產生密碼</button> <button type="submit">儲存密碼</button><p class="hint">請私下分享，並在儲存前複製密碼。</p></form></div>';
  const accessForm = '<div class="card" id="clientPasswordCard" style="margin-top:16px"' + (requirePassword && requireClientPassword ? '' : ' hidden') + '><h2 style="font-size:16px;margin:16px 0">Client access password</h2><p class="hint">' + (st.accessConfigured ? 'A client password is configured. Changing it requires all client phones to verify again.' : 'Set a password before clients can use the WhatsApp bot.') + '</p><form method="post" action="/whatsapp/access-password"><label for="gatewayPassword">Client password</label><input id="gatewayPassword" name="password" type="text" autocomplete="off" minlength="12" maxlength="128" required placeholder="At least 12 characters" /><button type="button" class="secondary" onclick="const a=new Uint8Array(18);crypto.getRandomValues(a);document.getElementById(&quot;gatewayPassword&quot;).value=Array.from(a,x=>x.toString(16).padStart(2,&quot;0&quot;)).join(&quot;&quot;)">Generate</button> <button type="submit">Save password</button><p class="hint">Share this client password privately. Do not use a portal sign-in password. Verification lasts ' + escapeHtml(pwExpiryLbl) + '.</p></form></div>';
  const aiCfg = st.aiConfig || { botId: "", enableClientAi: false };
  const aiBots = Array.isArray(st.aiBots) ? st.aiBots : [];
  const aiInstances = Array.isArray(st.aiInstances) ? st.aiInstances : [];
  const activeBot = aiBots.find((b) => b.id === aiCfg.botId) || aiBots[0] || null;
  const curInstanceId = activeBot?.instanceId || aiInstances.find((x) => x.state === "available")?.instanceId || aiInstances[0]?.instanceId || "";
  const curModelId = activeBot?.model || "";
  const botOptionsHtml =
    '<option value="">Auto (first available bot)</option>' +
    aiBots.map((b) => {
      const meta = [b.instanceId, b.model].filter(Boolean).join(" · ");
      const lbl = meta ? `${b.name} (${meta})` : b.name;
      return '<option value="' + escapeHtml(b.id) + '"' + (aiCfg.botId === b.id ? ' selected' : '') + '>' + escapeHtml(lbl) + '</option>';
    }).join('');
  const sortedInstances = [...aiInstances].sort((a, b) => {
    const score = (x) => (x.state === "available" && x.authenticated ? 3 : x.state === "available" ? 2 : 1);
    return score(b) - score(a);
  });
  const providerOptionsHtml = sortedInstances.map((inst) => {
    const tag = inst.state === "available"
      ? (inst.authenticated ? " ✓" : " (sign-in needed)")
      : " (unavailable)";
    return '<option value="' + escapeHtml(inst.instanceId) + '"' + (inst.instanceId === curInstanceId ? ' selected' : '') + '>' + escapeHtml(inst.displayName + tag) + '</option>';
  }).join('');
  const curInstObj = sortedInstances.find((x) => x.instanceId === curInstanceId) || sortedInstances[0] || null;
  const curModels = curInstObj?.models || [];
  const hasCurModel = curModels.some((m) => m.id === curModelId);
  const modelOptionsHtml =
    (curModelId && !hasCurModel ? '<option value="' + escapeHtml(curModelId) + '" selected>' + escapeHtml(curModelId) + '</option>' : '') +
    curModels.map((m) => '<option value="' + escapeHtml(m.id) + '"' + (m.id === curModelId ? ' selected' : '') + '>' + escapeHtml(m.label || m.id) + '</option>').join('');
  const instancesJson = JSON.stringify(
    Object.fromEntries(sortedInstances.map((x) => [x.instanceId, x.models || []]))
  ).replace(/</g, "\\u003c");
  const botsJson = JSON.stringify(
    Object.fromEntries(aiBots.map((b) => [b.id, { instanceId: b.instanceId || "", model: b.model || "" }]))
  ).replace(/</g, "\\u003c");
  const activeBotSummary = activeBot
    ? '<p class="hint" style="margin:0 0 12px">Active: <strong>' + escapeHtml(activeBot.name) + '</strong>' +
      (activeBot.instanceId ? ' · Provider: <strong>' + escapeHtml(activeBot.instanceId) + '</strong>' : '') +
      (activeBot.model ? ' · Model: <strong>' + escapeHtml(activeBot.model) + '</strong>' : '') + '</p>'
    : '<p class="hint" style="margin:0 0 12px">No OpenMausBot bots detected yet. Open the Chat tab once to initialize a bot.</p>';
  const aiProviderCard =
    '<div class="card" style="margin-top:16px">' +
      '<h2 style="font-size:16px;margin:16px 0 8px">AI Provider &amp; Model</h2>' +
      activeBotSummary +
      '<form method="post" action="/whatsapp/ai-config">' +
        '<label for="waAiBot">WhatsApp AI Bot</label>' +
        '<select id="waAiBot" name="botId">' + botOptionsHtml + '</select>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:4px">' +
          '<div><label for="waAiProvider">AI Provider</label><select id="waAiProvider" name="instanceId">' + providerOptionsHtml + '</select></div>' +
          '<div><label for="waAiModel">AI Model</label><select id="waAiModel" name="model">' + modelOptionsHtml + '</select></div>' +
        '</div>' +
        '<label style="display:flex;align-items:center;gap:8px;margin:12px 0 14px;cursor:pointer">' +
          '<input type="checkbox" name="enableClientAi" value="1" style="width:auto"' + (aiCfg.enableClientAi ? ' checked' : '') + ' />' +
          '<span>Enable AI replies for Clients (answer free-form questions outside menu 1–5)</span>' +
        '</label>' +
        '<button type="submit" style="margin-bottom:12px">Save AI settings</button>' +
      '</form>' +
      '<script>(function(){' +
        'var instMap=' + instancesJson + ';var botMap=' + botsJson + ';' +
        'var botSel=document.getElementById("waAiBot"),provSel=document.getElementById("waAiProvider"),modSel=document.getElementById("waAiModel");' +
        'function fillModels(instId,pick){' +
          'if(!modSel)return;var list=instMap[instId]||[];modSel.innerHTML="";' +
          'var seen=false;' +
          'list.forEach(function(m){var o=document.createElement("option");o.value=m.id;o.textContent=m.label||m.id;if(m.id===pick){o.selected=true;seen=true;}modSel.appendChild(o);});' +
          'if(pick&&!seen){var o=document.createElement("option");o.value=pick;o.textContent=pick;o.selected=true;modSel.insertBefore(o,modSel.firstChild);}' +
        '}' +
        'if(provSel)provSel.addEventListener("change",function(){fillModels(provSel.value,"");});' +
        'if(botSel)botSel.addEventListener("change",function(){var b=botMap[botSel.value];if(b&&b.instanceId&&provSel){provSel.value=b.instanceId;fillModels(b.instanceId,b.model||"");}});' +
      '})();</script>' +
    '</div>';
  const profileForm = '<div class="card" style="margin-top:16px"><h2 style="font-size:16px;margin:16px 0">AI bot profile</h2><form method="post" action="/whatsapp/profile"><label for="botPersona">Persona and instructions</label><textarea id="botPersona" name="persona" rows="5" maxlength="8000" style="width:100%;font:inherit;border:1px solid var(--line);border-radius:10px;padding:10px;margin-bottom:14px">' + escapeHtml(st.persona || '') + '</textarea><button type="submit" style="margin-bottom:16px">Save profile</button></form></div>';
  const greeting = st.greeting || {trigger:'off', message:'Welcome to JournalBot! How can I help?', options:['Sales invoices','Bills and expenses','Financial reports','Ask another question']};
  const greetingForm = '<div class="card" style="margin-top:16px"><h2 style="font-size:16px;margin:16px 0">Welcome and menu</h2><form method="post" action="/whatsapp/greeting">' +
    '<label for="greetingTrigger">Show greeting</label><select id="greetingTrigger" name="trigger">' +
    [['off','Off'],['first','First message from each linked phone'],['menu','When someone types menu'],['both','First message and menu command']].map(([value, label]) => '<option value="' + value + '"' + (greeting.trigger === value ? ' selected' : '') + '>' + label + '</option>').join('') + '</select>' +
    '<label for="greetingMessage">Welcome message</label><textarea id="greetingMessage" name="message" maxlength="1500" rows="3" style="width:100%;font:inherit;border:1px solid var(--line);border-radius:10px;padding:10px;margin-bottom:14px">' + escapeHtml(greeting.message) + '</textarea>' +
    '<label for="greetingOptions">Menu options <span class="hint">(one per line, up to 10)</span></label><textarea id="greetingOptions" name="options" rows="5" style="width:100%;font:inherit;border:1px solid var(--line);border-radius:10px;padding:10px;margin-bottom:14px">' + escapeHtml((greeting.options || []).join('\n')) + '</textarea>' +
    '<button type="submit" style="margin-bottom:16px">Save settings</button></form></div>';
  const statusLabel = ({
    starting: "Starting…",
    "waiting-qr": "Waiting for QR scan",
    linked: "Linked",
    reconnecting: "Reconnecting…",
    "logged-out": "Unlinked — scan a new QR code",
    error: "Having trouble",
  })[st.status] || (st.status || "Unknown");

  const linkedLine = st.linkedNumberDisplay
    ? "<p>Spare WhatsApp number: <strong>" + escapeHtml(st.linkedNumberDisplay) + "</strong></p>"
    : (st.status === "linked"
      ? "<p>Spare WhatsApp is linked (number not shown yet).</p>"
      : "<p class=\"hint\">No spare phone is linked yet.</p>");

  const qrBlock = st.qrDataUrl
    ? "<div style=\"text-align:center;margin:16px 0\">" +
      "<img alt=\"WhatsApp QR code\" src=\"" + escapeHtml(st.qrDataUrl) + "\" width=\"280\" height=\"280\" style=\"border:1px solid var(--line);border-radius:12px;background:#fff\" />" +
      "<p class=\"hint\">On the <strong>spare</strong> phone: open WhatsApp → Linked devices → Link a device, then scan this code.</p>" +
      "</div>"
    : (st.status === "waiting-qr" || st.status === "starting" || st.status === "logged-out"
      ? "<p class=\"hint\">QR code will appear here when WhatsApp is ready. This page refreshes every few seconds.</p>"
      : "");

  const unlinkBtn = (st.status === "linked" || st.linkedNumberDisplay)
    ? "<form method=\"post\" action=\"/whatsapp/unlink\" onsubmit=\"return confirm('Unlink this WhatsApp number? You will need to scan a new QR code to reconnect.');\"><button type=\"submit\" class=\"danger\">Unlink</button></form>"
    : "";

  const pairRefreshForm = "<form method=\"post\" action=\"/whatsapp/pairing/new\"><button type=\"submit\" class=\"secondary\">Refresh</button></form>";

  const pairBlock = st.pairingCode
    ? "<div class=\"card\" style=\"margin-top:16px;background:#f8faf9\">" +
      "<div class=\"top\" style=\"margin-bottom:8px\"><h2 style=\"margin:0;font-size:16px\">Link your own phone</h2>" + pairRefreshForm + "</div>" +
      "<p>From <strong>your</strong> phone (not the spare), send this one-time code as a WhatsApp message to the spare number:</p>" +
      "<p style=\"font-size:28px;letter-spacing:0.08em;font-weight:700;margin:12px 0;color:var(--accent)\">" + escapeHtml(st.pairingCode) + "</p>" +
      "<p class=\"hint\">The first phone that sends that exact code is allowed to talk to JournalBot. Everyone else is ignored.</p>" +
      "</div>"
    : "<div class=\"card\" style=\"margin-top:16px\">" +
      "<div class=\"top\" style=\"margin-bottom:8px\"><h2 style=\"margin:0;font-size:16px\">Link your own phone</h2>" + pairRefreshForm + "</div>" +
      "<p class=\"hint\">A phone is already allowed. Click Refresh only if you want a new code to add another phone.</p></div>";

  const rows = (st.allowlist || []).map((a) => {
    const phone = typeof a === "string" ? a : a.phone;
    const display = typeof a === "string" ? ("+" + a) : (a.display || ("+" + a.phone));
    return "<tr><td><strong>" + escapeHtml(display) + "</strong></td><td>" +
      "<form method=\"post\" action=\"/whatsapp/allowlist/remove\" onsubmit=\"return confirm('Remove " + escapeHtml(display) + "? They will no longer reach JournalBot on WhatsApp.');\">" +
      "<input type=\"hidden\" name=\"phone\" value=\"" + escapeHtml(phone) + "\" />" +
      "<button type=\"submit\" class=\"danger\">Remove</button></form></td></tr>";
  }).join("");

  const refresh = (st.status === "waiting-qr" || st.status === "starting" || st.status === "reconnecting")
    ? "<meta http-equiv=\"refresh\" content=\"4\" />"
    : "";

  const cw = st.chatwoot || {};
  const cwWebhookUrl = "http://journalbot/chatwoot-webhook?secret=" + encodeURIComponent(cw.webhookSecret || "");
  const handoffRows = (st.humanHandoffPhones || []).map((item) =>
    "<tr><td>" + escapeHtml(item.display || item.phone) + "</td>" +
    "<td style=\"text-align:right\"><form method=\"post\" action=\"/whatsapp/chatwoot/resume-ai\">" +
    "<input type=\"hidden\" name=\"phone\" value=\"" + escapeHtml(item.phone) + "\" />" +
    "<button type=\"submit\" class=\"secondary\">Resume AI</button></form></td></tr>"
  ).join("");
  const chatwootCard =
    "<div class=\"card\" style=\"margin-top:16px\">" +
    "<div class=\"top\" style=\"margin-bottom:8px\"><h2 style=\"margin:0;font-size:16px\">Chatwoot Inbox (WhatsApp Bridge)</h2>" +
    "<a class=\"btn secondary\" href=\"http://localhost:3000\" target=\"_blank\" rel=\"noopener\">Open Chatwoot ↗</a></div>" +
    "<p class=\"hint\">Syncs your Baileys WhatsApp bridge two-way with Chatwoot API Channel (no Meta Business Account needed). When an agent replies in Chatwoot, AI pauses automatically until the conversation is resolved or you click Resume AI.</p>" +
    "<form method=\"post\" action=\"/whatsapp/chatwoot\">" +
    "<label style=\"display:flex;align-items:center;gap:8px;margin-bottom:12px\"><input type=\"checkbox\" name=\"enabled\" value=\"1\" style=\"width:auto\"" + (cw.enabled ? " checked" : "") + " /> Enable Chatwoot two-way sync</label>" +
    "<label for=\"cwUrl\">Chatwoot internal URL</label>" +
    "<input id=\"cwUrl\" name=\"url\" type=\"text\" value=\"" + escapeHtml(cw.url || "http://chatwoot:3000") + "\" placeholder=\"http://chatwoot:3000\" />" +
    "<div style=\"display:grid;grid-template-columns:1fr 1fr;gap:10px\">" +
    "<div><label for=\"cwAccount\">Account ID</label><input id=\"cwAccount\" name=\"accountId\" type=\"text\" value=\"" + escapeHtml(cw.accountId || "1") + "\" /></div>" +
    "<div><label for=\"cwInbox\">API Inbox ID</label><input id=\"cwInbox\" name=\"inboxId\" type=\"text\" value=\"" + escapeHtml(cw.inboxId || "") + "\" placeholder=\"e.g. 1\" /></div>" +
    "</div>" +
    "<label for=\"cwToken\">API Access Token" + (cw.apiTokenConfigured ? " (configured — leave blank to keep)" : "") + "</label>" +
    "<input id=\"cwToken\" name=\"apiToken\" type=\"password\" autocomplete=\"off\" placeholder=\"" + (cw.apiTokenConfigured ? "••••••••" : "Paste from Chatwoot Profile → Access Token") + "\" />" +
    "<label style=\"display:flex;align-items:center;gap:8px;margin:10px 0 14px\"><input type=\"checkbox\" name=\"pauseAiOnHumanReply\" value=\"1\" style=\"width:auto\"" + (cw.pauseAiOnHumanReply !== false ? " checked" : "") + " /> Pause AI when a human agent replies in Chatwoot</label>" +
    "<button type=\"submit\" style=\"margin-bottom:12px\">Save Chatwoot settings</button>" +
    "</form>" +
    "<div style=\"margin-top:8px\"><label>Chatwoot API Inbox Webhook URL (paste into Chatwoot → Settings → Inboxes → API Inbox → Webhook URL)</label>" +
    "<div style=\"display:flex;gap:8px;align-items:center\"><input type=\"text\" readonly value=\"" + escapeHtml(cwWebhookUrl) + "\" style=\"flex:1;font-family:ui-monospace,monospace;font-size:12px\" onclick=\"this.select()\" />" +
    "<button type=\"button\" class=\"secondary\" onclick=\"navigator.clipboard?.writeText('" + escapeHtml(cwWebhookUrl) + "')\">Copy</button></div></div>" +
    (handoffRows ? "<div style=\"margin-top:12px\"><strong>Human Handoff Active (AI Paused)</strong><table><tbody>" + handoffRows + "</tbody></table></div>" : "") +
    "</div>";

  const gwTabsStyle =
    "<style>" +
    ".gw-seg-tabs{display:inline-flex;align-items:center;gap:4px;width:fit-content;max-width:100%;padding:4px;margin:0 0 14px;border-radius:12px;background:rgba(148,163,184,.16);overflow-x:auto;scrollbar-width:none}" +
    ".gw-seg-tabs::-webkit-scrollbar{display:none}" +
    ".gw-seg-tab{position:relative;flex:0 0 auto;border:0;background:transparent;padding:6px 14px;border-radius:8px;font:inherit;font-size:13px;font-weight:600;color:#475569;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:6px;transition:background-color .15s,color .15s,box-shadow .15s}" +
    ".gw-seg-tab:hover{color:#0f172a}" +
    ".gw-seg-tab.active{background:#ffffff;color:#0f172a;box-shadow:0 1px 3px rgba(15,23,42,.08)}" +
    ".gw-pane[hidden]{display:none}" +
    ".gw-tabbar-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 0 14px}" +
    ".gw-tabbar-row .gw-seg-tabs{margin:0}" +
    ".gw-mod-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 12px}" +
    ".gw-mod-row form{margin:0;display:inline-flex}" +
    ".gw-mod-hint{font-size:12px;color:#64748b}" +
    ".gw-cmd-link{border:0!important;background:transparent!important;color:#0b72b9!important;font:inherit;font-size:13px;font-weight:600;padding:4px 6px!important;cursor:pointer;text-decoration:none;border-radius:6px!important}" +
    ".gw-cmd-link:hover{text-decoration:underline;background:rgba(11,114,185,.08)!important}" +
    ".gw-cmd-card{margin:0 0 14px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px}" +
    ".gw-cmd-card[hidden]{display:none}" +
    ".gw-cmd-card code{background:#f1f5f9;padding:2px 6px;border-radius:5px;font-size:12px;font-family:ui-monospace,monospace;color:#0f172a}" +
    ".gw-cmd-card table{width:100%;border-collapse:collapse;margin-top:8px}" +
    ".gw-cmd-card th,.gw-cmd-card td{text-align:left;padding:6px 8px;border-bottom:1px solid #f1f5f9;font-size:12.5px}" +
    ".gw-cmd-card th{color:#64748b;font-weight:600;font-size:11.5px;text-transform:uppercase;letter-spacing:.04em}" +
    "</style>";

  const gwCmdListCard =
    "<div class=\"gw-cmd-card\" id=\"gwCmdListCard\" hidden>" +
      "<div style=\"display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px\">" +
        "<strong style=\"font-size:14px\">WhatsApp Command List</strong>" +
        "<button type=\"button\" class=\"gw-banner-close\" aria-label=\"Close command list\" onclick=\"document.getElementById('gwCmdListCard').hidden=true\">✕</button>" +
      "</div>" +
      "<table><thead><tr><th style=\"width:170px\">Command</th><th style=\"width:110px\">Scope</th><th>Description</th></tr></thead><tbody>" +
        "<tr><td><code>JB-XXXXXX</code></td><td>Pairing</td><td>Link a new phone to the allowed phones list</td></tr>" +
        "<tr><td><code>menu</code> / <code>選單</code></td><td>All</td><td>Show the main menu</td></tr>" +
        "<tr><td><code>role</code> / <code>身份</code></td><td>All</td><td>Switch role (Admin / Client) or restart onboarding</td></tr>" +
        "<tr><td><code>logout</code> / <code>登出</code></td><td>Client</td><td>Log out and clear current session</td></tr>" +
        "<tr><td><code>cancel</code> / <code>取消</code></td><td>All</td><td>Cancel current input or menu selection</td></tr>" +
        "<tr><td><code>1</code> – <code>5</code></td><td>Client</td><td>1: Upload doc · 2: New application · 3: Check status · 4: Enquiry · 5: Logout</td></tr>" +
        "<tr><td><code>client</code></td><td>Admin</td><td>List available accounting clients</td></tr>" +
        "<tr><td><code>client 1</code></td><td>Admin</td><td>Select accounting client by ID</td></tr>" +
        "<tr><td><code>status</code></td><td>Admin</td><td>Show currently selected accounting client</td></tr>" +
        "<tr><td><code>help</code></td><td>Admin</td><td>Show quick command help</td></tr>" +
        "<tr><td><code>/ai</code></td><td>Chatwoot</td><td>Send in Chatwoot (or private note) to resume AI auto-reply</td></tr>" +
      "</tbody></table>" +
    "</div>";

  const activeMod = st.activeModule === "crm" ? "crm" : "accounting";
  const gwModuleRow =
    "<div class=\"gw-mod-row\">" +
      "<form method=\"POST\" action=\"/whatsapp/module\" role=\"tablist\" aria-label=\"WhatsApp module\" class=\"gw-seg-tabs\">" +
        "<button type=\"submit\" name=\"module\" value=\"accounting\" role=\"tab\" class=\"gw-seg-tab" + (activeMod === "accounting" ? " active" : "") + "\" aria-selected=\"" + (activeMod === "accounting" ? "true" : "false") + "\">Accounting</button>" +
        "<button type=\"submit\" name=\"module\" value=\"crm\" role=\"tab\" class=\"gw-seg-tab" + (activeMod === "crm" ? " active" : "") + "\" aria-selected=\"" + (activeMod === "crm" ? "true" : "false") + "\">CRM</button>" +
      "</form>" +
      "<span class=\"gw-mod-hint\">WhatsApp settings below apply to <strong>" + (activeMod === "crm" ? "CRM" : "Accounting") + "</strong>.</span>" +
    "</div>";

  const gwTabRow =
    gwModuleRow +
    "<div class=\"gw-tabbar-row\">" +
      "<nav class=\"gw-seg-tabs\" role=\"tablist\" aria-label=\"Gateway sections\">" +
        "<button type=\"button\" role=\"tab\" class=\"gw-seg-tab active\" data-gw-tab=\"connection\" aria-selected=\"true\">Connection</button>" +
        "<button type=\"button\" role=\"tab\" class=\"gw-seg-tab\" data-gw-tab=\"ai\" aria-selected=\"false\">AI Provider</button>" +
        "<button type=\"button\" role=\"tab\" class=\"gw-seg-tab\" data-gw-tab=\"chatwoot\" aria-selected=\"false\">Chatwoot</button>" +
        "<button type=\"button\" role=\"tab\" class=\"gw-seg-tab\" data-gw-tab=\"access\" aria-selected=\"false\">Access &amp; Passwords</button>" +
        "<button type=\"button\" role=\"tab\" class=\"gw-seg-tab\" data-gw-tab=\"csbot\" aria-selected=\"false\">CS bot</button>" +
      "</nav>" +
      "<button type=\"button\" class=\"gw-cmd-link\" id=\"gwCmdListBtn\" onclick=\"var c=document.getElementById('gwCmdListCard');if(c)c.hidden=!c.hidden;\">Command list</button>" +
    "</div>" +
    gwCmdListCard;

  const allowedCard =
    "<div class=\"card\" style=\"margin-top:16px\">" +
    "<div class=\"top\" style=\"margin-bottom:8px\"><h2 style=\"margin:0;font-size:16px\">Allowed phones</h2></div>" +
    "<table><thead><tr><th>Phone</th><th></th></tr></thead><tbody>" +
    (rows || "<tr><td colspan=2 class=\"hint\">None yet. Send the link code from your phone to the spare number.</td></tr>") +
    "</tbody></table>" +
    "<p class=\"hint\" style=\"margin-top:12px\">Groups are ignored. Direct messages require the Gateway access password. Approvals still need the JournalBot web page.</p>" +
    "</div>";

  const gwScript =
    "<script>(function(){" +
    "var tabs=document.querySelectorAll('[data-gw-tab]');" +
    "var panes=document.querySelectorAll('[data-gw-pane]');" +
    "function activate(id){" +
      "var ok=false;" +
      "tabs.forEach(function(b){var on=b.getAttribute('data-gw-tab')===id;if(on)ok=true;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));});" +
      "if(!ok&&tabs[0]){id=tabs[0].getAttribute('data-gw-tab');tabs[0].classList.add('active');tabs[0].setAttribute('aria-selected','true');}" +
      "panes.forEach(function(p){p.hidden=p.getAttribute('data-gw-pane')!==id;});" +
      "try{sessionStorage.setItem('jb_gw_tab',id);}catch(e){}" +
    "}" +
    "tabs.forEach(function(b){b.addEventListener('click',function(){activate(b.getAttribute('data-gw-tab'));});});" +
    "var saved='connection';try{saved=sessionStorage.getItem('jb_gw_tab')||'connection';}catch(e){}" +
    "activate(saved);" +
    "})();</script>";

  const body =
    gwTabsStyle +
    "<div class=\"top\"><div><h1 style=\"margin:0\">WhatsApp</h1>" +
    "<p class=\"sub\" style=\"margin:4px 0 0\">Link a spare WhatsApp number so you can message JournalBot from your phone. JournalBot stays private — nothing is opened to the public internet.</p></div>" +
    "<nav><a class=\"btn secondary\" href=\"/\">Open chat</a>" +
    "<a class=\"btn secondary\" href=\"/books/\">Open books</a>" +
    "<a class=\"btn secondary\" href=\"/users\">People</a>" +
    "<a class=\"btn secondary\" href=\"/logout\">Sign out</a></nav></div>" +
    err + good +
    gwTabRow +
    "<div class=\"gw-pane\" data-gw-pane=\"connection\">" +
      "<div class=\"card\">" +
      "<div class=\"top\" style=\"margin-bottom:8px\"><span class=\"pill" + (st.status === "linked" ? " admin" : "") + "\">" + escapeHtml(statusLabel) + "</span>" + unlinkBtn + "</div>" +
      linkedLine +
      (st.lastError ? "<p class=\"error\" style=\"margin-top:12px\">" + escapeHtml(st.lastError) + "</p>" : "") +
      qrBlock +
      "</div>" +
      pairBlock + allowedCard +
    "</div>" +
    "<div class=\"gw-pane\" data-gw-pane=\"ai\" hidden>" + aiProviderCard + profileForm + "</div>" +
    "<div class=\"gw-pane\" data-gw-pane=\"chatwoot\" hidden>" + chatwootCard + "</div>" +
    "<div class=\"gw-pane\" data-gw-pane=\"access\" hidden>" + passwordPolicyCard + accessForm + adminPasswordForm + passwordMessagesCard + "</div>" +
    "<div class=\"gw-pane\" data-gw-pane=\"csbot\" hidden>" + roleForm + "</div>" +
    gwScript;

  // Inject refresh into layout by rebuilding with meta — layout() doesn't take head extras, so patch title path.
  const html = layout({ title: "WhatsApp · JournalBot", body, wide: true });
  if (!refresh) return html;
  return html.replace("</title>", "</title>" + refresh);
}

export { escapeHtml };
