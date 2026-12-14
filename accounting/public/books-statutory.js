// HKSAR Statutory Company Documents Page (BR, CI, NAR1)
// Dedicated structured form for Step 5 (Statutory Documents): extracts BR, CI, NAR1 details
// via OpenMausBot Vision LLM and syncs directly to Audit Report cover/notes (hk_statpack_meta).
(() => {
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const isTc = () => (typeof language === "undefined" ? true : language !== "en");
  const L = (tc, en) => (isTc() ? tc : en);

  async function renderStatutoryDocsPage(client) {
    const view = document.getElementById("main");
    if (!view) return;
    if (!client) {
      view.innerHTML = `<div class="books-home"><div class="ios-card"><div class="ios-empty"><strong>${esc(L("請先選擇客戶", "Select a client first"))}</strong></div></div></div>`;
      return;
    }

    view.innerHTML = `<div class="books-home"><div class="ios-card"><p class="hint">${esc(L("正在載入法定公司文件資料…", "Loading Statutory Company Documents…"))}</p></div></div>`;

    let data;
    try {
      const r = await fetch("/books/statutory-docs?client=" + encodeURIComponent(client));
      data = await r.json();
      if (!r.ok) throw new Error(data.error || "Failed to load Statutory Docs");
    } catch (e) {
      view.innerHTML = `<div class="books-home"><div class="ios-card"><p class="bad">${esc(e.message || String(e))}</p></div></div>`;
      return;
    }

    let directors = (data.directors || []).map((d) => ({ ...d }));
    let shareholders = (data.shareholders || []).map((s) => ({ ...s }));
    const files = data.statutory_files || [];
    const formState = {
      company_name_en: data.company_name_en || "",
      company_name_tc: data.company_name_tc || "",
      cr_number: data.cr_number || "",
      incorporation_date: data.incorporation_date || "",
      br_number: data.br_number || "",
      br_branch_no: data.br_branch_no || "000",
      br_valid_from: data.br_valid_from || "",
      br_valid_to: data.br_valid_to || "",
      business_nature: data.business_nature || "",
      registered_office: data.registered_office || "",
      company_secretary: data.company_secretary || "",
      nar1_date: data.nar1_date || "",
      issued_shares: data.issued_shares || "",
      paid_up_capital: data.paid_up_capital || "",
      share_currency: data.share_currency || "HKD",
    };

    const syncFromDom = () => {
      for (const k of Object.keys(formState)) {
        const el = view.querySelector(`[data-st-f="${k}"]`);
        if (el) formState[k] = el.value.trim();
      }
      view.querySelectorAll("tr[data-st-dir]").forEach((tr) => {
        const i = Number(tr.dataset.stDir);
        if (!directors[i]) return;
        directors[i].name = tr.querySelector('[data-f="name"]')?.value.trim() || "";
        directors[i].role = tr.querySelector('[data-f="role"]')?.value.trim() || "Director";
        directors[i].appointed_date = tr.querySelector('[data-f="appointed_date"]')?.value.trim() || "";
      });
      view.querySelectorAll("tr[data-st-sh]").forEach((tr) => {
        const i = Number(tr.dataset.stSh);
        if (!shareholders[i]) return;
        shareholders[i].name = tr.querySelector('[data-f="name"]')?.value.trim() || "";
        shareholders[i].shares = tr.querySelector('[data-f="shares"]')?.value.trim() || "";
        shareholders[i].share_class = tr.querySelector('[data-f="share_class"]')?.value.trim() || "Ordinary";
        shareholders[i].amount = tr.querySelector('[data-f="amount"]')?.value.trim() || "";
      });
    };

    const inp = (key, label, placeholder = "") => `
      <label style="display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:var(--muted,#64748b);">
        <span>${esc(label)}</span>
        <input type="text" data-st-f="${esc(key)}" value="${esc(formState[key])}" placeholder="${esc(placeholder)}" style="height:34px;padding:0 10px;border-radius:10px;border:1px solid var(--border,#e2e8f0);font-size:13px;color:var(--ink,#0f172a);background:#fff;">
      </label>`;

    const paint = () => {
      view.innerHTML = `<div class="books-home">
        <div class="ios-page-head" style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:16px;">
          <div>
            <h1 style="margin:0">${esc(L("法定公司文件（BR / CI / NAR1）", "Statutory Company Documents (BR / CI / NAR1)"))}</h1>
            <p class="hint" style="margin:4px 0 0">${esc(L("統一儲存公司註冊證書、商業登記證及周年申報表資料，儲存後自動同步至審計報告封面、董事報告及附註", "Structured store for CI, BR, and NAR1 — automatically synced to Draft Audit Report cover, Directors' Report & Notes"))}</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${files.length ? `<button type="button" class="btn primary small" id="jbStExtractBtn">✨ ${esc(L(`從已上載法定文件自動抽取 (${files.length})`, `Auto-Extract from Files (${files.length})`))}</button>` : ""}
            <button type="button" class="btn small" id="jbStUploadBtn">📎 ${esc(L("上載 BR / CI / NAR1", "Upload BR / CI / NAR1"))}</button>
            <button type="button" class="btn primary small" id="jbStSaveBtn">💾 ${esc(L("儲存並同步至審計報告", "Save & Sync to Audit Report"))}</button>
          </div>
        </div>

        ${files.length ? `
          <div class="ios-card" style="padding:12px 16px;margin-bottom:14px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-size:12.5px;font-weight:600;color:var(--muted,#64748b);">📁 ${esc(L("已存檔法定文件：", "Uploaded Statutory Files:"))}</span>
            ${files.map((f) => `<a class="ios-badge" href="/books/files/${encodeURIComponent(f.id)}?inline=1" target="_blank" rel="noopener" style="text-decoration:none;cursor:pointer;">📄 ${esc(f.name)}</a>`).join("")}
          </div>
        ` : ""}

        <p id="jbStStatusMsg" class="hint" style="margin:0 0 12px;"></p>

        <div class="ios-card" style="padding:16px;margin-bottom:14px;">
          <strong style="display:block;margin-bottom:12px;">🏛️ ${esc(L("1. 公司註冊證書（CI — Certificate of Incorporation）", "1. Certificate of Incorporation (CI)"))}</strong>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;">
            ${inp("company_name_en", L("公司英文全稱", "Company Name (English)"), "e.g. GRAND BRIDGE PROPERTY AGENCY DEVELOPMENT CO., LIMITED")}
            ${inp("company_name_tc", L("公司中文全稱", "Company Name (Chinese)"), "例如：泓昶地產代理發展有限公司")}
            ${inp("cr_number", L("公司註冊編號 (CR No.)", "CR Number"), "e.g. 2456789")}
            ${inp("incorporation_date", L("公司成立日期", "Date of Incorporation"), "YYYY-MM-DD")}
          </div>
        </div>

        <div class="ios-card" style="padding:16px;margin-bottom:14px;">
          <strong style="display:block;margin-bottom:12px;">🧾 ${esc(L("2. 商業登記證（BR — Business Registration Certificate）", "2. Business Registration Certificate (BR)"))}</strong>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;">
            ${inp("br_number", L("商業登記號碼 (8 位數字)", "BR Number (8 digits)"), "e.g. 67123456")}
            ${inp("br_branch_no", L("分行編號", "Branch No."), "000")}
            ${inp("br_valid_from", L("生效日期", "Valid From"), "YYYY-MM-DD")}
            ${inp("br_valid_to", L("屆滿日期", "Expiry Date"), "YYYY-MM-DD")}
            ${inp("business_nature", L("業務性質", "Nature of Business"), "e.g. Property Agency & Referral")}
            ${inp("registered_office", L("註冊辦事處 / 業務地址", "Registered Office / Address"), "Flat 17, Block B, 10/F, New Mandarin Plaza...")}
          </div>
        </div>

        <div class="ios-card" style="padding:16px;margin-bottom:14px;">
          <strong style="display:block;margin-bottom:12px;">📑 ${esc(L("3. 周年申報表（NAR1 — Annual Return）", "3. Annual Return (NAR1)"))}</strong>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:16px;">
            ${inp("nar1_date", L("周年申報表日期", "NAR1 Return Date"), "YYYY-MM-DD")}
            ${inp("company_secretary", L("公司秘書", "Company Secretary"), "e.g. Aberdeen Business Solution Limited")}
            ${inp("issued_shares", L("已發行股份總數", "Total Issued Shares"), "e.g. 10,000")}
            ${inp("paid_up_capital", L("已發行及繳足股本", "Issued & Paid-up Capital"), "e.g. 10,000.00")}
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin:12px 0 8px;">
            <strong style="font-size:13px;">👤 ${esc(L("董事名單（Directors）", "Directors"))}</strong>
            <button type="button" class="btn small" id="jbStAddDirBtn">+ ${esc(L("新增董事", "Add Director"))}</button>
          </div>
          <div class="ios-table-wrap ios-inv-table acct-table" style="margin-bottom:16px;">
            <table>
              <thead><tr><th>${esc(L("董事姓名", "Director Name"))}</th><th>${esc(L("職銜", "Role"))}</th><th>${esc(L("委任日期", "Appointed Date"))}</th><th style="width:54px;"></th></tr></thead>
              <tbody>
                ${directors.length ? directors.map((d, idx) => `
                  <tr data-st-dir="${idx}">
                    <td><input type="text" data-f="name" value="${esc(d.name)}" placeholder="e.g. LAM TO MAN" style="width:100%;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);"></td>
                    <td><input type="text" data-f="role" value="${esc(d.role || "Director")}" style="width:100%;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);"></td>
                    <td><input type="text" data-f="appointed_date" value="${esc(d.appointed_date || "")}" placeholder="YYYY-MM-DD" style="width:100%;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);"></td>
                    <td><button type="button" class="btn small" data-st-del-dir="${idx}" style="color:#dc2626;">✕</button></td>
                  </tr>
                `).join("") : `<tr><td colspan="4" style="text-align:center;color:var(--muted,#64748b);padding:14px;">${esc(L("尚未新增董事記錄", "No directors listed yet"))}</td></tr>`}
              </tbody>
            </table>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin:12px 0 8px;">
            <strong style="font-size:13px;">🏦 ${esc(L("股東名單（Shareholders）", "Shareholders"))}</strong>
            <button type="button" class="btn small" id="jbStAddShBtn">+ ${esc(L("新增股東", "Add Shareholder"))}</button>
          </div>
          <div class="ios-table-wrap ios-inv-table acct-table">
            <table>
              <thead><tr><th>${esc(L("股東姓名 / 公司", "Shareholder Name"))}</th><th>${esc(L("持股數目", "Shares"))}</th><th>${esc(L("股份類別", "Class"))}</th><th>${esc(L("認繳金額 (HKD)", "Amount (HKD)"))}</th><th style="width:54px;"></th></tr></thead>
              <tbody>
                ${shareholders.length ? shareholders.map((s, idx) => `
                  <tr data-st-sh="${idx}">
                    <td><input type="text" data-f="name" value="${esc(s.name)}" placeholder="e.g. LAM TO MAN" style="width:100%;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);"></td>
                    <td><input type="text" data-f="shares" value="${esc(s.shares || "")}" placeholder="10,000" style="width:100%;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);"></td>
                    <td><input type="text" data-f="share_class" value="${esc(s.share_class || "Ordinary")}" style="width:100%;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);"></td>
                    <td><input type="text" data-f="amount" value="${esc(s.amount || "")}" placeholder="10,000.00" style="width:100%;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);"></td>
                    <td><button type="button" class="btn small" data-st-del-sh="${idx}" style="color:#dc2626;">✕</button></td>
                  </tr>
                `).join("") : `<tr><td colspan="5" style="text-align:center;color:var(--muted,#64748b);padding:14px;">${esc(L("尚未新增股東記錄", "No shareholders listed yet"))}</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;

      view.querySelector("#jbStAddDirBtn")?.addEventListener("click", () => {
        syncFromDom();
        directors.push({ name: "", role: "Director", appointed_date: "" });
        paint();
      });
      view.querySelector("#jbStAddShBtn")?.addEventListener("click", () => {
        syncFromDom();
        shareholders.push({ name: "", shares: "", share_class: "Ordinary", amount: "" });
        paint();
      });
      view.querySelectorAll("[data-st-del-dir]").forEach((b) => {
        b.onclick = () => { syncFromDom(); directors.splice(Number(b.dataset.stDelDir), 1); paint(); };
      });
      view.querySelectorAll("[data-st-del-sh]").forEach((b) => {
        b.onclick = () => { syncFromDom(); shareholders.splice(Number(b.dataset.stDelSh), 1); paint(); };
      });

      view.querySelector("#jbStUploadBtn")?.addEventListener("click", () => {
        if (typeof window.jbOpenSmartUpload === "function") {
          window.jbOpenSmartUpload({ client, initialMode: "statutory", onDone: () => renderStatutoryDocsPage(client) });
        }
      });

      const saveBtn = view.querySelector("#jbStSaveBtn");
      if (saveBtn) {
        saveBtn.onclick = async () => {
          syncFromDom();
          saveBtn.disabled = true;
          try {
            const r = await fetch("/books/statutory-docs", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ client, ...formState, directors, shareholders }),
            });
            const d = await r.json();
            if (!r.ok) throw new Error(d.error || "Save failed");
            if (typeof showNotice === "function") showNotice(L("✅ 已儲存法定公司文件資料，並已自動同步至審計報告封面與附註", "✅ Statutory company details saved & synced to Audit Report"), true);
            await renderStatutoryDocsPage(client);
          } catch (e) {
            const msg = view.querySelector("#jbStStatusMsg");
            if (msg) msg.textContent = e.message || String(e);
            saveBtn.disabled = false;
          }
        };
      }

      const exBtn = view.querySelector("#jbStExtractBtn");
      if (exBtn) {
        exBtn.onclick = async () => {
          exBtn.disabled = true;
          const orig = exBtn.textContent;
          exBtn.textContent = L("⏳ Vision LLM 抽取 BR / CI / NAR1 中…", "⏳ Extracting BR / CI / NAR1…");
          const msg = view.querySelector("#jbStStatusMsg");
          if (msg) msg.textContent = L("正在使用 OpenMausBot Vision LLM 讀取已上載的 BR、CI 及 NAR1 文件…", "Running OpenMausBot Vision LLM on uploaded BR / CI / NAR1 files…");
          try {
            const r = await fetch("/books/statutory-docs/extract", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ client }),
            });
            const d = await r.json();
            if (!r.ok) throw new Error(d.error || "Extraction failed");
            if (typeof showNotice === "function") {
              showNotice(L(`✅ 已從 ${d.files_processed || 0} 份法定文件自動抽取並更新資料！`, `✅ Auto-extracted from ${d.files_processed || 0} statutory file(s)!`), true);
            }
            await renderStatutoryDocsPage(client);
          } catch (e) {
            if (msg) msg.textContent = e.message || String(e);
            exBtn.disabled = false;
            exBtn.textContent = orig;
          }
        };
      }
    };

    paint();
  }

  window.renderStatutoryDocsPage = renderStatutoryDocsPage;
})();
