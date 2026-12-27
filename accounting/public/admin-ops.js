/* Admin Modal Panels: Backup & Jobs (Ops), SMTP Email, Staff Client Access (Security), and Audit Log (Log). */
(() => {
  const h = (s) => (typeof jbEsc === "function" ? jbEsc(s) : esc(s));
  const apiJson = async (url, opts = {}) => {
    const r = await fetch(url, { headers: { "content-type": "application/json", ...(opts.headers || {}) }, ...opts });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || r.statusText || "Request failed");
    return d;
  };

  /* ------------------------------------------------------------------
   * 5. ADMIN MODAL HOOKS: Security (Per-Client Staff Access) & Log Tab
   * ------------------------------------------------------------------ */
  async function mountAdminClientAccess(content) {
    let section = content.querySelector("#jbAdminClientAccess");
    if (!section) {
      section = document.createElement("div");
      section.id = "jbAdminClientAccess";
      section.style.marginTop = "20px";
      content.appendChild(section);
    }
    section.innerHTML = `
      <div class="admin-section-title">Staff Client Access</div>
      <p class="admin-settings-help" style="margin:4px 0 12px">Restrict non-admin staff members to specific clients. Leave all unchecked to allow access to all clients. Admins always have access to every client.</p>
      <div id="jbClientAccessBody"><p class="hint">Loading users…</p></div>
    `;
    const bodyEl = section.querySelector("#jbClientAccessBody");
    try {
      const res = await fetch("/auth/users-list");
      if (res.status === 403) {
        bodyEl.innerHTML = `<p class="hint">Only administrators can manage per-client staff access.</p>`;
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || res.statusText);
      const staff = (data.users || []).filter((u) => u.role !== "admin");
      const clients = typeof clientList !== "undefined" ? clientList : [];
      if (!staff.length) {
        bodyEl.innerHTML = `<p class="hint">No non-admin staff users found. Add staff users under the Users tab first.</p>`;
        return;
      }
      if (!clients.length) {
        bodyEl.innerHTML = `<p class="hint">No clients created yet.</p>`;
        return;
      }
      const assignments = await Promise.all(
        staff.map(async (u) => {
          const r = await fetch(`/auth/user-clients?userId=${encodeURIComponent(u.id)}`);
          const d = r.ok ? await r.json() : { clientIds: [] };
          return [u.id, new Set((d.clientIds || []).map(String))];
        })
      );
      const assignedMap = new Map(assignments);

      bodyEl.innerHTML = staff.map((u) => {
        const assigned = assignedMap.get(u.id) || new Set();
        return `
          <div class="admin-settings-group" style="padding:12px 14px;margin-bottom:10px" data-user-access="${h(u.id)}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <div><strong>${h(u.name || u.email)}</strong> <span class="hint">${h(u.email)} · ${h(u.role)}</span></div>
              <button type="button" class="btn small primary" data-save-user-clients="${h(u.id)}">Save access</button>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:10px 16px">
              ${clients.map((c) => `
                <label style="display:inline-flex;align-items:center;gap:6px;font-size:13px;cursor:pointer">
                  <input type="checkbox" value="${h(c.id)}" ${assigned.has(String(c.id)) ? "checked" : ""}>
                  <span>${h(c.name)}</span>
                </label>`).join("")}
            </div>
            <div class="hint" data-access-status="${h(u.id)}" style="margin-top:6px">${assigned.size ? `Restricted to ${assigned.size} client(s).` : "Unrestricted (access to all clients)."}</div>
          </div>`;
      }).join("");

      bodyEl.addEventListener("click", async (ev) => {
        const btn = ev.target.closest("[data-save-user-clients]");
        if (!btn) return;
        const uid = Number(btn.dataset.saveUserClients);
        const box = bodyEl.querySelector(`[data-user-access="${uid}"]`);
        const checked = [...box.querySelectorAll('input[type="checkbox"]:checked')].map((i) => Number(i.value));
        const status = box.querySelector(`[data-access-status="${uid}"]`);
        btn.disabled = true;
        try {
          const r = await fetch("/auth/user-clients", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ userId: uid, clientIds: checked }),
          });
          const d = await r.json();
          if (!r.ok) throw new Error(d.error || r.statusText);
          if (status) status.textContent = checked.length ? `Saved — restricted to ${checked.length} client(s).` : "Saved — unrestricted (all clients).";
          showNotice("Staff client access updated.", true);
        } catch (e) {
          if (status) status.textContent = e.message || String(e);
          showNotice(e.message || String(e), false);
        } finally {
          btn.disabled = false;
        }
      });
    } catch (e) {
      bodyEl.innerHTML = `<p class="bad">${h(e.message || String(e))}</p>`;
    }
  }

  /* ------------------------------------------------------------------
   * 6. ADMIN MODAL: Backup, Scheduled Automation & Email (SMTP) Panel
   * ------------------------------------------------------------------ */
  async function mountAdminOpsPanel(content) {
    let subTab = "backup";
    content.innerHTML = `<h3>Backup, Scheduled Jobs &amp; Email</h3><div id="jbAdminOpsMount"><p class="hint">Loading operations settings…</p></div>`;
    const mount = content.querySelector("#jbAdminOpsMount");

    const opsReq = async (path, body) => {
      const r = await fetch("/books/ops/" + path, body ? {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
      } : {});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || r.statusText);
      return d;
    };

    let state = null;
    const reload = async () => {
      state = await opsReq("config");
      renderOps();
    };

    const renderOps = () => {
      if (!state) return;
      const { config, backups, runs } = state;
      const b = config.backup || {};
      const a = config.automation || {};
      const s = config.smtp || {};
      const tabsHtml = `
        <div class="ios-invoice-tabs" style="margin:8px 0 16px">
          <button type="button" class="ios-invoice-tab ${subTab === "backup" ? "active" : ""}" data-ops-sub="backup">Backups &amp; Restore Drill</button>
          <button type="button" class="ios-invoice-tab ${subTab === "automation" ? "active" : ""}" data-ops-sub="automation">Scheduled Jobs</button>
          <button type="button" class="ios-invoice-tab ${subTab === "smtp" ? "active" : ""}" data-ops-sub="smtp">Email (SMTP)</button>
        </div>`;

      if (subTab === "backup") {
        mount.innerHTML = tabsHtml + `
          <form id="opsBackupForm">
            <div class="admin-settings-group">
              <label class="admin-settings-row">
                <span class="admin-settings-label">Enable automated backups<span class="admin-settings-help">Online PostgreSQL pg_dump + client files SHA-256 verification</span></span>
                <input type="checkbox" name="enabled" ${b.enabled ? "checked" : ""}>
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Frequency</span>
                <select name="frequency">
                  <option value="daily" ${b.frequency === "daily" ? "selected" : ""}>Daily</option>
                  <option value="weekly" ${b.frequency === "weekly" ? "selected" : ""}>Weekly</option>
                  <option value="manual" ${b.frequency === "manual" ? "selected" : ""}>Manual only</option>
                </select>
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Run time (HKT, 24h)</span>
                <input type="time" name="time_hm" value="${h(b.time_hm || "02:00")}">
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Retention (days)<span class="admin-settings-help">Older backups are pruned automatically</span></span>
                <input type="number" name="retention_days" min="1" max="365" value="${h(b.retention_days || 30)}">
              </label>
            </div>
            <div class="admin-settings-actions" style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="submit" class="btn primary">Save backup settings</button>
              <button type="button" class="btn" id="opsBackupNowBtn">Run backup now</button>
            </div>
          </form>
          ${b.last_run_at ? `<p class="hint" style="margin-top:8px">Last backup: <strong>${h(String(b.last_run_at).replace("T"," ").slice(0,19))}</strong> (${h(b.last_status || "")})${b.last_file ? ` · <code>${h(b.last_file)}</code>` : ""}${b.last_error ? ` · <span class="bad">${h(b.last_error)}</span>` : ""}</p>` : ""}
          <div class="admin-section-title" style="margin-top:16px">Stored Backups (${(backups || []).length})</div>
          <div id="opsDrillStatus" class="hint" style="margin-bottom:8px"></div>
          ${(backups || []).length ? `
            <div style="overflow-x:auto"><table>
              <thead><tr><th>Backup</th><th>Created</th><th class="num">Size</th><th class="num">Files</th><th></th></tr></thead>
              <tbody>
                ${backups.map((bk) => `<tr>
                  <td><code>${h(bk.name)}</code></td>
                  <td style="white-space:nowrap">${h(String(bk.created_at || "").replace("T"," ").slice(0,19))}</td>
                  <td class="num">${(Number(bk.total_size || 0) / 1024).toFixed(1)} KB</td>
                  <td class="num">${h(bk.files_count || 0)}</td>
                  <td><button type="button" class="btn small" data-restore-drill="${h(bk.name)}">Restore drill</button></td>
                </tr>`).join("")}
              </tbody>
            </table></div>` : `<p class="hint">No backups created yet. Click "Run backup now" to create your first verified snapshot.</p>`}
          <div class="admin-section-title" style="margin-top:22px;color:#b91c1c">🗑️ ${typeof language !== "undefined" && language === "en" ? "Danger Zone — Clear All Data" : "危險操作 — 清除全部資料"}</div>
          <div class="admin-settings-group" style="padding:14px 16px;border-color:#fecaca;background:#fef2f2">
            <p class="admin-settings-help" style="margin:0 0 12px;color:#7f1d1d">${typeof language !== "undefined" && language === "en" ? "Permanently delete all accounting clients, journals, invoices, bills, bank statements, PBC checklists, reports, and uploaded files so the app starts fresh. Login accounts, AI presets, and OCR settings are preserved." : "永久刪除全部會計客戶、日記賬、發票/帳單、銀行流水、審計清單、報表及已上載檔案，還原至全新空白狀態（保留登入帳號、AI 模型及 OCR 設定）。"}</p>
            <button type="button" class="btn danger" id="opsClearAllDataBtn">🗑️ ${typeof language !== "undefined" && language === "en" ? "Clear All Accounting Data" : "清除全部會計及報表資料"}</button>
          </div>
        `;
        mount.querySelector("#opsBackupForm").onsubmit = async (ev) => {
          ev.preventDefault();
          const fd = new FormData(ev.target);
          try {
            await opsReq("config", {
              section: "backup",
              values: {
                enabled: fd.has("enabled"),
                frequency: fd.get("frequency"),
                time_hm: fd.get("time_hm"),
                retention_days: Number(fd.get("retention_days") || 30),
              },
            });
            showNotice("Backup settings saved.", true);
            await reload();
          } catch (e) { showNotice(e.message, false); }
        };
        mount.querySelector("#opsBackupNowBtn").onclick = async (ev) => {
          ev.target.disabled = true;
          try {
            const res = await opsReq("backup-now", {});
            showNotice(res.summary || "Backup completed.", true);
            await reload();
          } catch (e) { showNotice(e.message, false); ev.target.disabled = false; }
        };
        mount.querySelector("#opsClearAllDataBtn").onclick = async (ev) => {
          const isEn = typeof language !== "undefined" && language === "en";
          const msg = isEn
            ? "Are you sure you want to permanently clear ALL clients, journals, reports, bank statements, and uploaded files? (Login accounts & AI/OCR settings will be kept.)"
            : "確定要永久清除全部客戶、日記賬、銀行流水、審計報表及已上載檔案嗎？（登入帳號、AI 模型及 OCR 設定會保留。）";
          if (!confirm(msg)) return;
          const btn = ev.target;
          btn.disabled = true;
          try {
            const r = await fetch("/books/admin/clear-all-data", { method: "POST" });
            const d = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(d.error || "Clear failed");
            showNotice(isEn ? `All data cleared (${d.files_removed || 0} files removed). Reloading…` : `已清除全部資料（已刪除 ${d.files_removed || 0} 個檔案），正在重新載入…`, true);
            setTimeout(() => location.reload(), 600);
          } catch (e) {
            showNotice(e.message || String(e), false);
            btn.disabled = false;
          }
        };
        mount.querySelectorAll("[data-restore-drill]").forEach((btn) => {
          btn.onclick = async () => {
            const name = btn.dataset.restoreDrill;
            const st = mount.querySelector("#opsDrillStatus");
            btn.disabled = true;
            if (st) st.textContent = `Running non-destructive restore drill on ${name}…`;
            try {
              const res = await opsReq("restore-drill", { name });
              if (st) st.innerHTML = `<span class="ok">${h(res.summary)}</span>`;
              showNotice("Restore drill passed!", true);
            } catch (e) {
              if (st) st.innerHTML = `<span class="bad">${h(e.message)}</span>`;
              showNotice(e.message, false);
            } finally { btn.disabled = false; }
          };
        });
      } else if (subTab === "automation") {
        mount.innerHTML = tabsHtml + `
          <form id="opsAutoForm">
            <div class="admin-settings-group">
              <label class="admin-settings-row">
                <span class="admin-settings-label">Enable scheduled automation<span class="admin-settings-help">Runs automatically every day at the configured time</span></span>
                <input type="checkbox" name="enabled" ${a.enabled ? "checked" : ""}>
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Generate due repeating invoices, bills &amp; journals</span>
                <input type="checkbox" name="repeating_enabled" ${a.repeating_enabled ? "checked" : ""}>
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Post due auto-reversing journals<span class="admin-settings-help">Automatically posts reversals (e.g. month-end FX revaluation reversals)</span></span>
                <input type="checkbox" name="auto_reverse_enabled" ${a.auto_reverse_enabled ? "checked" : ""}>
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Daily run time (HKT, 24h)</span>
                <input type="time" name="time_hm" value="${h(a.time_hm || "00:15")}">
              </label>
            </div>
            <div class="admin-settings-actions" style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="submit" class="btn primary">Save schedule</button>
              <button type="button" class="btn" id="opsRunAutoBtn">Run automation now</button>
            </div>
          </form>
          ${a.last_run_at ? `<p class="hint" style="margin-top:8px">Last run: <strong>${h(String(a.last_run_at).replace("T"," ").slice(0,19))}</strong> · ${h(a.last_summary || "")}</p>` : ""}
          <div class="admin-section-title" style="margin-top:16px">Recent Job Runs</div>
          ${(runs || []).length ? `
            <div style="overflow-x:auto"><table>
              <thead><tr><th>Time</th><th>Job</th><th>Status</th><th>Summary</th></tr></thead>
              <tbody>
                ${runs.slice(0, 25).map((r) => `<tr>
                  <td style="white-space:nowrap">${h(String(r.started_at || "").replace("T"," ").slice(0,19))}</td>
                  <td><code>${h(r.job_type)}</code></td>
                  <td><span class="badge">${h(r.status)}</span></td>
                  <td>${h(r.summary)}</td>
                </tr>`).join("")}
              </tbody>
            </table></div>` : `<p class="hint">No job runs recorded yet.</p>`}
        `;
        mount.querySelector("#opsAutoForm").onsubmit = async (ev) => {
          ev.preventDefault();
          const fd = new FormData(ev.target);
          try {
            await opsReq("config", {
              section: "automation",
              values: {
                enabled: fd.has("enabled"),
                repeating_enabled: fd.has("repeating_enabled"),
                auto_reverse_enabled: fd.has("auto_reverse_enabled"),
                time_hm: fd.get("time_hm"),
              },
            });
            showNotice("Automation schedule saved.", true);
            await reload();
          } catch (e) { showNotice(e.message, false); }
        };
        mount.querySelector("#opsRunAutoBtn").onclick = async (ev) => {
          ev.target.disabled = true;
          try {
            const res = await opsReq("run-automation", {});
            showNotice(res.summary || "Automation run completed.", true);
            await reload();
          } catch (e) { showNotice(e.message, false); ev.target.disabled = false; }
        };
      } else if (subTab === "smtp") {
        mount.innerHTML = tabsHtml + `
          <form id="opsSmtpForm">
            <div class="admin-settings-group">
              <label class="admin-settings-row">
                <span class="admin-settings-label">Enable outgoing email (SMTP)<span class="admin-settings-help">Required for emailing Invoice PDFs to clients</span></span>
                <input type="checkbox" name="enabled" ${s.enabled ? "checked" : ""}>
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">SMTP host</span>
                <input name="host" value="${h(s.host || "")}" placeholder="smtp.gmail.com">
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Port</span>
                <input name="port" type="number" min="1" max="65535" value="${h(s.port || 587)}">
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Use SSL/TLS (port 465)</span>
                <input type="checkbox" name="secure" ${s.secure ? "checked" : ""}>
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Username</span>
                <input name="user" value="${h(s.user || "")}" placeholder="billing@yourfirm.com">
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Password<span class="admin-settings-help">${s.has_password ? "Leave blank to keep saved password" : "Encrypted on server (AES-256-GCM)"}</span></span>
                <input name="password" type="password" autocomplete="new-password" placeholder="${s.has_password ? "••••••••" : "SMTP password / app password"}">
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">From name</span>
                <input name="from_name" value="${h(s.from_name || "JournalBot")}">
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">From email</span>
                <input name="from_email" type="email" value="${h(s.from_email || "")}" placeholder="billing@yourfirm.com">
              </label>
              <label class="admin-settings-row">
                <span class="admin-settings-label">Reply-To (optional)</span>
                <input name="reply_to" type="email" value="${h(s.reply_to || "")}" placeholder="accounts@yourfirm.com">
              </label>
            </div>
            <div class="admin-settings-actions"><button type="submit" class="btn primary">Save SMTP settings</button></div>
          </form>
          <div class="admin-section-title" style="margin-top:16px">Test Email Delivery</div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <input id="opsTestEmailTo" type="email" placeholder="recipient@example.com" style="flex:1;min-width:200px">
            <button type="button" class="btn" id="opsSendTestBtn">Send test email</button>
          </div>
          <p id="opsSmtpTestStatus" class="hint" style="margin-top:6px"></p>
        `;
        mount.querySelector("#opsSmtpForm").onsubmit = async (ev) => {
          ev.preventDefault();
          const fd = new FormData(ev.target);
          try {
            await opsReq("config", {
              section: "smtp",
              values: {
                enabled: fd.has("enabled"),
                host: fd.get("host"),
                port: Number(fd.get("port") || 587),
                secure: fd.has("secure"),
                user: fd.get("user"),
                password: fd.get("password") || undefined,
                from_name: fd.get("from_name"),
                from_email: fd.get("from_email"),
                reply_to: fd.get("reply_to"),
              },
            });
            showNotice("SMTP settings saved.", true);
            await reload();
          } catch (e) { showNotice(e.message, false); }
        };
        mount.querySelector("#opsSendTestBtn").onclick = async (ev) => {
          const to = String(mount.querySelector("#opsTestEmailTo")?.value || "").trim();
          const st = mount.querySelector("#opsSmtpTestStatus");
          if (!to) { if (st) st.textContent = "Enter a recipient email address."; return; }
          ev.target.disabled = true;
          if (st) st.textContent = "Sending test email…";
          try {
            await opsReq("smtp-test", { to });
            if (st) st.innerHTML = `<span class="ok">Test email sent to ${h(to)}.</span>`;
            showNotice("Test email sent!", true);
          } catch (e) {
            if (st) st.innerHTML = `<span class="bad">${h(e.message)}</span>`;
            showNotice(e.message, false);
          } finally { ev.target.disabled = false; }
        };
      }

      mount.querySelectorAll("[data-ops-sub]").forEach((btn) => {
        btn.onclick = () => { subTab = btn.dataset.opsSub; renderOps(); };
      });
    };

    try {
      await reload();
    } catch (e) {
      mount.innerHTML = `<p class="bad">${h(e.message || String(e))}</p>`;
    }
  }

  // ==================== Upgrade-safe OpenMausBot Chat UI Customizer ====================
  const DEFAULT_CHAT_UI = {
    hideConnectApps: false,
    hideInbox: false,
    hideSearch: false,
    hideNewBtn: false,
    hideProfile: false,
    hideSettings: false,
    hideLabels: "",
    customCss: "",
  };
  let chatUiSettings = { ...DEFAULT_CHAT_UI };
  let chatFrameObs = null;

  function applyChatUiToDoc(doc, cfg) {
    if (!doc || !doc.head || !doc.body) return;
    const s = { ...DEFAULT_CHAT_UI, ...(cfg || {}) };

    // 1. Inject / update style tag inside #chatFrame (zero edits to OpenMausBot source)
    let styleEl = doc.getElementById("jb-chat-ui-custom");
    if (!styleEl) {
      styleEl = doc.createElement("style");
      styleEl.id = "jb-chat-ui-custom";
      doc.head.appendChild(styleEl);
    }
    styleEl.textContent = `[data-jb-chat-hidden="1"]{display:none !important;}\n${s.customCss || ""}`;

    // 2. Match interactive elements by accessible label, title, text, or SVG icon heuristics
    const extraLabels = String(s.hideLabels || "")
      .split(/[\n,]/)
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean);

    const els = doc.querySelectorAll("button, a, [role='button']");
    els.forEach((el) => {
      const txt = (el.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
      const aria = (el.getAttribute("aria-label") || "").trim().toLowerCase();
      const title = (el.getAttribute("title") || "").trim().toLowerCase();
      const testid = (el.getAttribute("data-testid") || "").trim().toLowerCase();
      const hay = `${txt} ${aria} ${title} ${testid}`.trim();

      let hide = false;
      if (s.hideConnectApps && (hay.includes("connect apps") || hay.includes("integrations") || hay.includes("connectors"))) {
        hide = true;
      }
      if (s.hideInbox && (hay.includes("inbox") || hay.includes("notification") || hay.includes("unread") || hay.includes("updates"))) {
        hide = true;
      }
      if (s.hideSearch && (hay === "search" || aria.includes("search") || title.includes("search") || testid.includes("search"))) {
        hide = true;
      }
      if (s.hideNewBtn && (hay === "+" || aria.includes("new chat") || aria.includes("new bot") || aria.includes("create") || title.includes("new chat") || title.includes("new bot") || title.includes("add"))) {
        hide = true;
      }
      if (s.hideProfile && (aria.includes("profile") || aria.includes("account") || title.includes("profile") || title.includes("account") || testid.includes("profile"))) {
        hide = true;
      }
      if (s.hideSettings && (hay === "settings" || aria.includes("settings") || title.includes("settings") || testid.includes("settings"))) {
        hide = true;
      }
      if (!hide && extraLabels.length) {
        for (const kw of extraLabels) {
          if (txt === kw || aria === kw || title === kw || txt.includes(kw) || aria.includes(kw)) {
            hide = true;
            break;
          }
        }
      }
      if (hide) el.setAttribute("data-jb-chat-hidden", "1");
      else if (el.getAttribute("data-jb-chat-hidden") === "1") el.removeAttribute("data-jb-chat-hidden");
    });
  }

  function applyChatUiSettings(cfg) {
    if (cfg && typeof cfg === "object") chatUiSettings = { ...DEFAULT_CHAT_UI, ...cfg };
    const frame = document.getElementById("chatFrame");
    if (!frame) return;
    const run = () => {
      try {
        const doc = frame.contentDocument;
        if (!doc || !doc.body) return;
        applyChatUiToDoc(doc, chatUiSettings);
        if (chatFrameObs) { try { chatFrameObs.disconnect(); } catch {} }
        chatFrameObs = new MutationObserver(() => applyChatUiToDoc(doc, chatUiSettings));
        chatFrameObs.observe(doc.body, { childList: true, subtree: true });
      } catch {}
    };
    if (!frame.__jbChatUiWired) {
      frame.__jbChatUiWired = true;
      frame.addEventListener("load", run);
    }
    run();
  }
  window.jbApplyChatUiSettings = applyChatUiSettings;

  // Fetch saved Chat UI settings on startup and apply to #chatFrame
  fetch("/books/chat-ui-settings")
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => { if (d?.settings) applyChatUiSettings(d.settings); })
    .catch(() => {});

  async function mountAdminChatUiPanel(content) {
    const tc = typeof language !== "undefined" && language === "tc";
    content.innerHTML = `<h3>${tc ? "聊天介面自訂 (OpenMausBot)" : "Chat UI Customization (OpenMausBot)"}</h3><div id="jbAdminChatUiMount"><p class="hint">${tc ? "載入設定中…" : "Loading Chat UI settings…"}</p></div>`;
    const mount = content.querySelector("#jbAdminChatUiMount");
    try {
      const data = await apiJson("/books/chat-ui-settings");
      const s = { ...DEFAULT_CHAT_UI, ...(data.settings || {}) };
      chatUiSettings = s;
      const toggles = [
        ["hideConnectApps", tc ? "隱藏「Connect apps」按鈕" : 'Hide "Connect apps" button', tc ? "隱藏左下角整合連結列（Gmail / Slack 等）" : "Hide the bottom-left Connect apps bar"],
        ["hideInbox", tc ? "隱藏收件匣 / 通知圖示" : "Hide Inbox / Notifications icon", tc ? "隱藏聊天側欄頂部收件匣按鈕" : "Hide the Inbox / notifications icon in the sidebar header"],
        ["hideSearch", tc ? "隱藏搜尋圖示" : "Hide Search icon", tc ? "隱藏聊天側欄頂部搜尋按鈕" : "Hide the Search icon in the sidebar header"],
        ["hideNewBtn", tc ? "隱藏新增（+）按鈕" : "Hide New (+) button", tc ? "隱藏聊天側欄頂部「+」按鈕" : "Hide the + button in the sidebar header"],
        ["hideProfile", tc ? "隱藏個人帳號按鈕" : "Hide Profile / Account button", tc ? "隱藏左下角使用者頭像按鈕" : "Hide the bottom-left profile avatar button"],
        ["hideSettings", tc ? "隱藏設定按鈕" : "Hide Settings button", tc ? "隱藏 OpenMausBot 內部設定按鈕" : "Hide OpenMausBot internal Settings buttons"],
      ];
      mount.innerHTML = `
        <p class="admin-settings-help" style="margin:0 0 12px">${tc ? "以下設定透過外部樣式即時套用於聊天介面，不會修改 OpenMausBot 原始碼，確保日後可無痛升級。" : "Applied at runtime to the embedded Chat iframe without modifying OpenMausBot source code — 100% safe for future upgrades."}</p>
        <form id="jbChatUiForm">
          <div class="admin-settings-group">
            ${toggles.map(([key, label, help]) => `
              <label class="admin-settings-row">
                <span class="admin-settings-label">${h(label)}<span class="admin-settings-help">${h(help)}</span></span>
                <input type="checkbox" name="${key}" ${s[key] ? "checked" : ""}>
              </label>
            `).join("")}
            <label class="admin-settings-row" style="flex-direction:column;align-items:stretch;gap:6px">
              <span class="admin-settings-label">${tc ? "隱藏其他按鈕（按文字或 aria-label，以逗號分隔）" : "Hide additional buttons by text or aria-label (comma-separated)"}<span class="admin-settings-help">${tc ? "例如：Connect apps, Upgrade, Docs" : "e.g. Connect apps, Upgrade, Docs"}</span></span>
              <input type="text" name="hideLabels" value="${h(s.hideLabels || "")}" placeholder="e.g. Connect apps, Upgrade" style="width:100%">
            </label>
            <label class="admin-settings-row" style="flex-direction:column;align-items:stretch;gap:6px">
              <span class="admin-settings-label">${tc ? "自訂 CSS（選填）" : "Custom CSS (optional)"}<span class="admin-settings-help">${tc ? "直接注入至 OpenMausBot 聊天視窗內" : "Injected directly into the OpenMausBot chat iframe"}</span></span>
              <textarea name="customCss" rows="4" placeholder="/* Optional CSS overrides for OpenMausBot */" style="width:100%;font-family:ui-monospace,monospace;font-size:12px">${h(s.customCss || "")}</textarea>
            </label>
          </div>
          <div class="admin-settings-actions" style="display:flex;gap:8px;align-items:center">
            <button type="submit" class="btn primary">${tc ? "儲存並套用" : "Save & Apply"}</button>
            <button type="button" class="btn" id="jbChatUiResetBtn">${tc ? "重設全部" : "Reset All"}</button>
          </div>
        </form>
      `;
      const form = mount.querySelector("#jbChatUiForm");
      const readForm = () => ({
        hideConnectApps: Boolean(form.querySelector('[name="hideConnectApps"]')?.checked),
        hideInbox: Boolean(form.querySelector('[name="hideInbox"]')?.checked),
        hideSearch: Boolean(form.querySelector('[name="hideSearch"]')?.checked),
        hideNewBtn: Boolean(form.querySelector('[name="hideNewBtn"]')?.checked),
        hideProfile: Boolean(form.querySelector('[name="hideProfile"]')?.checked),
        hideSettings: Boolean(form.querySelector('[name="hideSettings"]')?.checked),
        hideLabels: form.querySelector('[name="hideLabels"]')?.value || "",
        customCss: form.querySelector('[name="customCss"]')?.value || "",
      });
      // Live preview when toggling checkboxes
      form.addEventListener("change", () => applyChatUiSettings(readForm()));
      form.onsubmit = async (ev) => {
        ev.preventDefault();
        try {
          const payload = readForm();
          const res = await apiJson("/books/chat-ui-settings", { method: "POST", body: JSON.stringify(payload) });
          applyChatUiSettings(res.settings || payload);
          if (typeof showNotice === "function") showNotice(tc ? "已儲存並套用聊天介面設定。" : "Chat UI settings saved & applied.", true);
        } catch (e) {
          if (typeof showNotice === "function") showNotice(e.message || String(e), false);
        }
      };
      mount.querySelector("#jbChatUiResetBtn").onclick = async () => {
        try {
          const res = await apiJson("/books/chat-ui-settings", { method: "POST", body: JSON.stringify(DEFAULT_CHAT_UI) });
          applyChatUiSettings(res.settings || DEFAULT_CHAT_UI);
          mountAdminChatUiPanel(content);
          if (typeof showNotice === "function") showNotice(tc ? "已重設聊天介面設定。" : "Chat UI settings reset.", true);
        } catch (e) {
          if (typeof showNotice === "function") showNotice(e.message || String(e), false);
        }
      };
    } catch (e) {
      mount.innerHTML = `<p class="bad">${h(e.message || String(e))}</p>`;
    }
  }

  // Hook into the Admin dialog whenever ChatUI, Ops, Security, or Log tab is rendered (tab click or modal reopen)
  const dialogBody = document.getElementById("booksDialogBody");
  if (dialogBody) {
    const syncAdminTab = () => {
      const content = dialogBody.querySelector(".admin-content");
      if (!content) return;
      if (dialogBody.querySelector('[data-admin-tab="ChatUI"][aria-selected="true"]') && !content.querySelector("#jbAdminChatUiMount")) {
        mountAdminChatUiPanel(content);
      } else if (dialogBody.querySelector('[data-admin-tab="Ops"][aria-selected="true"]') && !content.querySelector("#jbAdminOpsMount")) {
        mountAdminOpsPanel(content);
      } else if (dialogBody.querySelector('[data-admin-tab="Security"][aria-selected="true"]') && !content.querySelector("#jbAdminClientAccess")) {
        mountAdminClientAccess(content);
      } else if (dialogBody.querySelector('[data-admin-tab="Log"][aria-selected="true"]') && !content.querySelector("#jbAdminAuditMount")) {
        content.innerHTML = `<h3>Audit Log</h3><div id="jbAdminAuditMount"></div>`;
        const curClient = typeof clientId === "function" ? clientId() : "";
        window.jbMountAuditLogViewer(content.querySelector("#jbAdminAuditMount"), curClient, true);
      }
    };
    const obs = new MutationObserver(syncAdminTab);
    obs.observe(dialogBody, { childList: true });
    dialogBody.addEventListener("click", (ev) => {
      if (ev.target.closest("[data-admin-tab]")) setTimeout(syncAdminTab, 0);
    });
  }

})();
