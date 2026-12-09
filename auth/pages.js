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
@media (max-width:640px) { .grid2 { grid-template-columns:1fr; } }
`;

function layout({ title, body, wide }) {
  return "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"/>" +
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"/>" +
    "<title>" + escapeHtml(title) + "</title><style>" + STYLE + "</style></head>" +
    "<body><div class=\"wrap" + (wide ? " wide" : "") + "\">" + body + "</div></body></html>";
}

export function loginPage({ error, next } = {}) {
  const err = error ? "<div class=\"error\" role=\"alert\">" + escapeHtml(error) + "</div>" : "";
  const nextField = next ? "<input type=\"hidden\" name=\"next\" value=\"" + escapeHtml(next) + "\"/>" : "";
  const body =
    "<div class=\"card\"><h1>JournalBot</h1>" +
    "<p class=\"sub\">Sign in with your username and password to open the chat and the books.</p>" +
    err +
    "<form method=\"post\" action=\"/login\" autocomplete=\"on\">" + nextField +
    "<label for=\"username\">Username</label>" +
    "<input id=\"username\" name=\"username\" autocomplete=\"username\" required autofocus />" +
    "<label for=\"password\">Password</label>" +
    "<input id=\"password\" name=\"password\" type=\"password\" autocomplete=\"current-password\" required />" +
    "<button type=\"submit\">Sign in</button>" +
    "</form></div>";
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
    "<p class=\"sub\" style=\"margin:4px 0 0\">Add or remove people who can sign in to JournalBot.</p></div>" +
    "<nav><a class=\"btn secondary\" href=\"/\">Open chat</a>" +
    "<a class=\"btn secondary\" href=\"/books/\">Open books</a>" +
    "<a class=\"btn secondary\" href=\"/whatsapp\">WhatsApp</a>" +
    "<a class=\"btn secondary\" href=\"/change-password\">My password</a>" +
    "<a class=\"btn secondary\" href=\"/logout\">Sign out</a></nav></div>" +
    err + good +
    "<div class=\"card\" style=\"margin-bottom:16px\"><h2 style=\"margin:0 0 12px;font-size:16px\">Add a person</h2>" +
    "<form method=\"post\" action=\"/users/add\">" +
    "<div class=\"grid2\">" +
    "<div><label for=\"username\">Username</label><input id=\"username\" name=\"username\" required /></div>" +
    "<div><label for=\"displayName\">Display name</label><input id=\"displayName\" name=\"displayName\" /></div>" +
    "</div><div class=\"grid2\">" +
    "<div><label for=\"password\">Password</label><input id=\"password\" name=\"password\" type=\"password\" required minlength=\"8\" /></div>" +
    "<div><label for=\"role\">Role</label><select id=\"role\" name=\"role\">" +
    "<option value=\"staff\">Staff (chat and books)</option>" +
    "<option value=\"admin\">Admin (can also manage people)</option></select></div></div>" +
    "<button type=\"submit\">Add person</button>" +
    "<p class=\"hint\" style=\"margin:12px 0 0\">Admins can manage people. Staff can use the chat and books, but not this page.</p>" +
    "</form></div>" +
    "<div class=\"card\"><table><thead><tr>" +
    "<th>Person</th><th>Role</th><th>Status</th><th>Last sign-in</th><th>Actions</th>" +
    "</tr></thead><tbody>" + (rows || "<tr><td colspan=5 class=\"hint\">No people yet.</td></tr>") +
    "</tbody></table></div>";

  return layout({ title: "People · JournalBot", body, wide: true });
}


export function whatsappPage({ user, state, error, ok } = {}) {
  const err = error ? "<div class=\"error\" role=\"alert\">" + escapeHtml(error) + "</div>" : "";
  const good = ok ? "<div class=\"ok\">" + escapeHtml(ok) + "</div>" : "";
  const st = state || {};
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
    pairBlock +
    "<div class=\"card\" style=\"margin-top:16px\">" +
    "<div class=\"top\" style=\"margin-bottom:8px\"><h2 style=\"margin:0;font-size:16px\">Allowed phones</h2>" +
    "<form method=\"post\" action=\"/whatsapp/pairing/new\"><button type=\"submit\" class=\"secondary\">New link code</button></form></div>" +
    "<table><thead><tr><th>Phone</th><th></th></tr></thead><tbody>" +
    (rows || "<tr><td colspan=2 class=\"hint\">None yet. Send the link code from your phone to the spare number.</td></tr>") +
    "</tbody></table>" +
    "<p class=\"hint\" style=\"margin-top:12px\">Groups and unknown numbers are ignored. Approvals still need the JournalBot web page.</p>" +
    "</div>";

  // Inject refresh into layout by rebuilding with meta — layout() doesn't take head extras, so patch title path.
  const html = layout({ title: "WhatsApp · JournalBot", body, wide: true });
  if (!refresh) return html;
  return html.replace("</title>", "</title>" + refresh);
}

export { escapeHtml };
