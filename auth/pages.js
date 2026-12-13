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
    "<title>" + escapeHtml(title) + "</title><style>" + STYLE + "</style></head>" +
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
  const err = error ? "<div class=\"error\" role=\"alert\">" + escapeHtml(error) + "</div>" : "";
  const good = ok ? "<div class=\"ok\">" + escapeHtml(ok) + "</div>" : "";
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
  const err = error ? "<div class=\"error\" role=\"alert\">" + escapeHtml(error) + "</div>" : "";
  const good = ok ? "<div class=\"ok\">" + escapeHtml(ok) + "</div>" : "";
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
  const err = error ? "<div class=\"error\" role=\"alert\">" + escapeHtml(error) + "</div>" : "";
  const good = ok ? "<div class=\"ok\">" + escapeHtml(ok) + "</div>" : "";
  const st = state || {};
  const roleMenu = st.roleMenu || {prompt:'請選擇登入身份：',admin:'管理員',client:'客戶',namePrompt:'請問點樣稱呼你？',clientPrompt:'請問你想辦理咩事？',clientOptions:['上載文件','新申請','查詢進度','其他查詢']};
  const roleFields = [['prompt','身份選擇提示'],['admin','管理員選項'],['client','客戶選項'],['namePrompt','詢問姓名'],['clientPrompt','客戶選單提示']].map(([name,label]) => '<label for="role-'+name+'">'+label+'</label><input id="role-'+name+'" name="'+name+'" maxlength="300" required value="'+escapeHtml(roleMenu[name])+'"/>').join('');
  const roleForm = '<div class="card" style="margin-top:16px"><h2 style="font-size:16px;margin:16px 0">身份及客戶選單</h2><form method="post" action="/whatsapp/role-menu">'+roleFields+'<label for="clientOptions">客戶選項（每行一項，依次為上載、新申請、查詢進度、其他查詢）</label><textarea id="clientOptions" name="clientOptions" rows="4" required style="width:100%;font:inherit;border:1px solid var(--line);border-radius:10px;padding:10px;margin-bottom:14px">'+escapeHtml((roleMenu.clientOptions || []).join('\n'))+'</textarea><button type="submit" style="margin-bottom:16px">儲存選單</button></form></div>';
  const adminPasswordForm = '<div class="card" style="margin-top:16px"><h2 style="font-size:16px;margin:16px 0">管理員選單密碼</h2><p class="hint">'+(st.adminAccessConfigured ? '已設定。修改後所有人需要重新選擇身份。' : '請設定與 Gateway 密碼不同的管理員密碼。')+'</p><form method="post" action="/whatsapp/admin-password"><label for="adminMenuPassword">管理員密碼</label><input id="adminMenuPassword" name="password" type="text" autocomplete="off" minlength="12" maxlength="128" required/><button type="button" class="secondary" onclick="const a=new Uint8Array(18);crypto.getRandomValues(a);document.getElementById(&quot;adminMenuPassword&quot;).value=Array.from(a,x=>x.toString(16).padStart(2,&quot;0&quot;)).join(&quot;&quot;)">產生密碼</button> <button type="submit">儲存密碼</button><p class="hint">請私下分享，並在儲存前複製密碼。</p></form></div>';
  const accessForm = '<div class="card" style="margin-top:16px"><h2 style="font-size:16px;margin:16px 0">WhatsApp access</h2><p class="hint">' + (st.accessConfigured ? 'A password is configured. Changing it requires all phones to verify again.' : 'Set a password before anyone can use the WhatsApp bot.') + '</p><form method="post" action="/whatsapp/access-password"><label for="gatewayPassword">Access password</label><input id="gatewayPassword" name="password" type="text" autocomplete="off" minlength="12" maxlength="128" required placeholder="At least 12 characters" /><button type="button" class="secondary" onclick="const a=new Uint8Array(18);crypto.getRandomValues(a);document.getElementById(&quot;gatewayPassword&quot;).value=Array.from(a,x=>x.toString(16).padStart(2,&quot;0&quot;)).join(&quot;&quot;)">Generate</button> <button type="submit">Save password</button><p class="hint">Share this separate password privately. Do not use a portal sign-in password. Verification lasts 12 hours.</p></form></div>';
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

  const pairBlock = st.pairingCode
    ? "<div class=\"card\" style=\"margin-top:16px;background:#f8faf9\">" +
      "<h2 style=\"margin:0 0 8px;font-size:16px\">Link your own phone</h2>" +
      "<p>From <strong>your</strong> phone (not the spare), send this one-time code as a WhatsApp message to the spare number:</p>" +
      "<p style=\"font-size:28px;letter-spacing:0.08em;font-weight:700;margin:12px 0;color:var(--accent)\">" + escapeHtml(st.pairingCode) + "</p>" +
      "<p class=\"hint\">The first phone that sends that exact code is allowed to talk to JournalBot. Everyone else is ignored.</p>" +
      "</div>"
    : "<div class=\"card\" style=\"margin-top:16px\"><p class=\"hint\">A phone is already allowed. Generate a new code only if you want to add another phone.</p></div>";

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

  const body =
    "<div class=\"top\"><div><h1 style=\"margin:0\">WhatsApp</h1>" +
    "<p class=\"sub\" style=\"margin:4px 0 0\">Link a spare WhatsApp number so you can message JournalBot from your phone. JournalBot stays private — nothing is opened to the public internet.</p></div>" +
    "<nav><a class=\"btn secondary\" href=\"/\">Open chat</a>" +
    "<a class=\"btn secondary\" href=\"/books/\">Open books</a>" +
    "<a class=\"btn secondary\" href=\"/users\">People</a>" +
    "<a class=\"btn secondary\" href=\"/logout\">Sign out</a></nav></div>" +
    err + good +
    "<div class=\"card\">" +
    "<p><span class=\"pill" + (st.status === "linked" ? " admin" : "") + "\">" + escapeHtml(statusLabel) + "</span></p>" +
    linkedLine +
    (st.lastError ? "<p class=\"error\" style=\"margin-top:12px\">" + escapeHtml(st.lastError) + "</p>" : "") +
    qrBlock +
    "</div>" +
    pairBlock + accessForm + adminPasswordForm + profileForm + roleForm + greetingForm +
    "<div class=\"card\" style=\"margin-top:16px\">" +
    "<div class=\"top\" style=\"margin-bottom:8px\"><h2 style=\"margin:0;font-size:16px\">Allowed phones</h2>" +
    "<form method=\"post\" action=\"/whatsapp/pairing/new\"><button type=\"submit\" class=\"secondary\">New link code</button></form></div>" +
    "<table><thead><tr><th>Phone</th><th></th></tr></thead><tbody>" +
    (rows || "<tr><td colspan=2 class=\"hint\">None yet. Send the link code from your phone to the spare number.</td></tr>") +
    "</tbody></table>" +
    "<p class=\"hint\" style=\"margin-top:12px\">Groups are ignored. Direct messages require the Gateway access password. Approvals still need the JournalBot web page.</p>" +
    "</div>";

  // Inject refresh into layout by rebuilding with meta — layout() doesn't take head extras, so patch title path.
  const html = layout({ title: "WhatsApp · JournalBot", body, wide: true });
  if (!refresh) return html;
  return html.replace("</title>", "</title>" + refresh);
}

export { escapeHtml };
