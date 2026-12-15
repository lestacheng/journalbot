// HKSAR Payroll & IR56B Reconciliation Page (方案 B)
// Dedicated page for Step 3 (Expenses & Payroll): extracts Directors' Remuneration (Cap. 622 s.383)
// & Staff Salaries from uploaded IR56B/BIR56A PDFs via OpenMausBot Vision LLM, reconciles vs GL,
// and creates balanced payroll accrual journals.
(() => {
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const isTc = () => (typeof language === "undefined" ? true : language !== "en");
  const L = (tc, en) => (isTc() ? tc : en);
  const fmtMoney = (n) => Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  let activePayrollFyEnd = "";

  async function renderPayrollIr56bPage(client, fyEndOverride = "", { expandSchedule = false } = {}) {
    const view = document.getElementById("main");
    if (!view) return;
    if (!client) {
      view.innerHTML = `<div class="books-home"><div class="ios-card"><div class="ios-empty"><strong>${esc(L("請先選擇客戶", "Select a client first"))}</strong></div></div></div>`;
      return;
    }

    if (fyEndOverride) activePayrollFyEnd = fyEndOverride;
    let showSchedule = Boolean(expandSchedule);

    view.innerHTML = `<div class="books-home"><div class="ios-card"><p class="hint">${esc(L("正在載入薪酬及 IR56B 核對表…", "Loading Payroll & IR56B schedule…"))}</p></div></div>`;

    let data;
    try {
      const qs = new URLSearchParams({ client });
      if (activePayrollFyEnd) qs.set("fy_end", activePayrollFyEnd);
      const r = await fetch("/books/payroll-ir56b?" + qs.toString());
      data = await r.json();
      if (!r.ok) throw new Error(data.error || "Failed to load Payroll & IR56B");
      activePayrollFyEnd = data.fy_end || activePayrollFyEnd;
    } catch (e) {
      view.innerHTML = `<div class="books-home"><div class="ios-card"><p class="bad">${esc(e.message || String(e))}</p></div></div>`;
      return;
    }

    let employees = (data.employees || []).map((e) => ({ ...e }));
    let employerFileNo = data.employer_file_no || "";
    const sum = data.summary || {};
    const files = data.ir56b_files || [];
    const fyOptions = data.fy_options || [];
    const savedYears = data.saved_years || [];

    const recalcLocal = () => {
      const dir = employees.filter((e) => e.is_director).reduce((s, e) => s + (Number(e.ir56b_salary) || 0), 0);
      const staff = employees.filter((e) => !e.is_director).reduce((s, e) => s + (Number(e.ir56b_salary) || 0), 0);
      const mpf = employees.reduce((s, e) => s + (Number(e.mpf_employer) || 0), 0);
      const tot = dir + staff;
      const gl = Number(sum.gl_salary_total || 0);
      const variance = Math.round((tot - gl) * 100) / 100;
      return { dir, staff, mpf, tot, gl, variance };
    };

    const paint = () => {
      const s = recalcLocal();
      const varBadge = s.tot > 0 && Math.abs(s.variance) < 0.01
        ? `<span class="ios-badge" style="background:#dcfce7;color:#15803d;">✓ ${esc(L("0.00 已核對", "0.00 Reconciled"))}</span>`
        : s.variance > 0
          ? `<span class="ios-badge draft">${esc(L(`待入賬 / 應計 HK$${fmtMoney(s.variance)}`, `Unbooked HK$${fmtMoney(s.variance)}`))}</span>`
          : `<span class="ios-badge">${esc(L(`差異 HK$${fmtMoney(s.variance)}`, `Diff HK$${fmtMoney(s.variance)}`))}</span>`;

      view.innerHTML = `<div class="books-home">
        <div class="ios-page-head" style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:16px;">
          <div>
            <h1 style="margin:0">${esc(L("薪酬及 IR56B 核對", "Payroll & IR56B Reconciliation"))}</h1>
            <p class="hint" style="margin:4px 0 0">${esc(L(`財政年度：${data.fy_start} 至 ${data.fy_end}`, `FY: ${data.fy_start} to ${data.fy_end}`))}</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${fyOptions.length ? `
              <select id="jbPrFySel" aria-label="${esc(L("選擇財政年度", "Select Financial Year"))}" style="height:34px;border-radius:10px;border:1px solid var(--border,#e2e8f0);padding:0 10px;font-size:12.5px;font-weight:600;background:#fff;">
                ${fyOptions.map((o) => `<option value="${esc(o.fy_end)}"${o.fy_end === data.fy_end ? " selected" : ""}>${esc(o.label)}</option>`).join("")}
              </select>
            ` : ""}
            ${files.length ? `
              <select id="jbPrFileSel" style="height:34px;border-radius:10px;border:1px solid var(--border,#e2e8f0);padding:0 10px;font-size:12.5px;background:#fff;">
                ${files.map((f) => `<option value="${esc(f.id)}"${f.id === data.source_file_id ? " selected" : ""}>${esc(f.name)}</option>`).join("")}
              </select>
              <button type="button" class="btn primary small" id="jbPrExtractBtn">✨ ${esc(L("從 IR56B 自動抽取", "Auto-Extract from IR56B"))}</button>
            ` : `<button type="button" class="btn primary small" id="jbPrUploadBtn">📎 ${esc(L("上載 IR56B / BIR56A", "Upload IR56B / BIR56A"))}</button>`}
            <button type="button" class="btn small" id="jbPrAddRowBtn">+ ${esc(L("新增董事 / 員工", "Add Director / Staff"))}</button>
            ${s.variance > 0.01 ? `<button type="button" class="btn small" id="jbPrPostJournalBtn">📝 ${esc(L(`補入應計薪酬分錄 (HK$${fmtMoney(s.variance)})`, `Post Accrual Journal (HK$${fmtMoney(s.variance)})`))}</button>` : ""}
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:16px;">
          <div class="ios-card" style="padding:14px 16px;">
            <div style="font-size:12px;color:var(--muted,#64748b);margin-bottom:4px;">${esc(L("董事酬金（Cap. 622 附註）", "Directors' Remuneration (Cap. 622)"))}</div>
            <div style="font-size:22px;font-weight:700;">HK$${fmtMoney(s.dir)}</div>
          </div>
          <div class="ios-card" style="padding:14px 16px;">
            <div style="font-size:12px;color:var(--muted,#64748b);margin-bottom:4px;">${esc(L("一般員工薪酬", "Staff Salaries"))}</div>
            <div style="font-size:22px;font-weight:700;">HK$${fmtMoney(s.staff)}</div>
          </div>
          <div class="ios-card" style="padding:14px 16px;">
            <div style="font-size:12px;color:var(--muted,#64748b);margin-bottom:4px;">${esc(L("IR56B 總額 vs 總賬已入賬", "IR56B Total vs GL Posted"))}</div>
            <div style="font-size:20px;font-weight:700;">HK$${fmtMoney(s.tot)} <span style="font-size:13px;font-weight:500;color:var(--muted,#64748b)">/ GL HK$${fmtMoney(s.gl)}</span></div>
          </div>
          <div class="ios-card" style="padding:14px 16px;">
            <div style="font-size:12px;color:var(--muted,#64748b);margin-bottom:6px;">${esc(L("核對狀態 / 應計差額", "Reconciliation Status"))}</div>
            <div>${varBadge}</div>
          </div>
        </div>

        ${showSchedule ? `<div class="ios-card" style="padding:16px;margin-bottom:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
            <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
              <strong>${esc(L("IR56B 員工及董事薪酬明細表", "IR56B Director & Employee Remuneration Schedule"))}</strong>
              <label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:var(--muted,#64748b);">
                ${esc(L("僱主檔案號碼：", "Employer File No.:"))}
                <input id="jbPrEmpFileNo" value="${esc(employerFileNo)}" placeholder="6E1-53047007" style="height:30px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);font-size:12.5px;width:140px;">
              </label>
              ${data.num_ir56b_reported ? `<span class="ios-badge">${esc(L(`BIR56A 申報：${data.num_ir56b_reported} 份`, `BIR56A Reported: ${data.num_ir56b_reported}`))}</span>` : ""}
              ${data.declarant_name ? `<span style="font-size:12px;color:var(--muted,#64748b);">${esc(L("簽署人：", "Declarant: "))}${esc(data.declarant_name)}${data.declaration_date ? ` (${esc(data.declaration_date)})` : ""}</span>` : ""}
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              <button type="button" class="btn small" id="jbPrHideScheduleBtn">${esc(L("收合明細", "Hide"))}</button>
              <button type="button" class="btn primary small" id="jbPrSaveBtn">💾 ${esc(L("儲存核對表", "Save Schedule"))}</button>
            </div>
          </div>

          <div class="ios-table-wrap ios-inv-table acct-table">
            <table>
              <thead>
                <tr>
                  <th style="width:46px;">#</th>
                  <th style="min-width:165px;">${esc(L("姓名（英文全名）", "Employee / Director Name"))}</th>
                  <th style="width:62px;">${esc(L("性別", "Sex"))}</th>
                  <th style="min-width:145px;">${esc(L("職位", "Role"))}</th>
                  <th style="width:64px;text-align:center;">${esc(L("董事", "Dir."))}</th>
                  <th style="width:130px;">${esc(L("薪金/工資", "Salary"))}</th>
                  <th style="width:120px;">${esc(L("袍金/花紅", "Fee/Bonus"))}</th>
                  <th style="width:135px;">${esc(L("IR56B 總額", "IR56B Total"))}</th>
                  <th style="width:115px;">${esc(L("僱主 MPF", "Emp. MPF"))}</th>
                  <th style="width:170px;">${esc(L("受僱期間", "Period"))}</th>
                  <th style="width:52px;"></th>
                </tr>
              </thead>
              <tbody>
                ${employees.length ? employees.map((e, idx) => `
                  <tr data-pr-row="${idx}">
                    <td><input type="text" data-pr-f="sheet_no" value="${esc(e.sheet_no || idx + 1)}" style="width:38px;height:32px;padding:0 6px;border-radius:8px;border:1px solid var(--border,#e2e8f0);text-align:center;"></td>
                    <td><input type="text" data-pr-f="name" value="${esc(e.name)}" placeholder="e.g. LAM TO MAN" style="width:100%;min-width:155px;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);font-weight:600;"></td>
                    <td><input type="text" data-pr-f="sex" value="${esc(e.sex || "")}" placeholder="M/F" style="width:48px;height:32px;padding:0 6px;border-radius:8px;border:1px solid var(--border,#e2e8f0);text-align:center;"></td>
                    <td><input type="text" data-pr-f="role" value="${esc(e.role)}" placeholder="DIRECTOR / ADMIN" style="width:100%;min-width:135px;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);"></td>
                    <td style="text-align:center;"><input type="checkbox" data-pr-f="is_director" ${e.is_director ? "checked" : ""} style="width:16px;height:16px;cursor:pointer;"></td>
                    <td><input type="number" step="0.01" data-pr-f="salary" value="${esc(e.salary ?? e.ir56b_salary)}" style="width:100%;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);text-align:right;"></td>
                    <td><input type="number" step="0.01" data-pr-f="commission_bonus" value="${esc((Number(e.directors_fee || 0) + Number(e.commission_bonus || 0)) || 0)}" style="width:100%;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);text-align:right;"></td>
                    <td><input type="number" step="0.01" data-pr-f="ir56b_salary" value="${esc(e.ir56b_salary)}" style="width:100%;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);text-align:right;font-weight:700;"></td>
                    <td><input type="number" step="0.01" data-pr-f="mpf_employer" value="${esc(e.mpf_employer)}" style="width:100%;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);text-align:right;"></td>
                    <td style="font-size:12px;color:var(--muted,#64748b);white-space:nowrap;">${esc(e.period_from || data.fy_start)} – ${esc(e.period_to || data.fy_end)}</td>
                    <td><button type="button" class="btn small" data-pr-del="${idx}" style="color:#dc2626;">✕</button></td>
                  </tr>
                `).join("") : `
                  <tr><td colspan="11" style="text-align:center;padding:24px;color:var(--muted,#64748b);">
                    ${esc(L("尚未建立 IR56B 薪酬明細。點擊上方「✨ 從 IR56B 自動抽取」或「+ 新增董事 / 員工」開始。", "No IR56B payroll rows yet. Click '✨ Auto-Extract from IR56B' or '+ Add Director / Staff' above."))}
                  </td></tr>
                `}
              </tbody>
            </table>
          </div>
          <p id="jbPrStatusMsg" class="hint" style="margin:10px 0 0;"></p>
        </div>` : `<p id="jbPrStatusMsg" class="hint" style="margin:0 0 12px;"></p>`}

        ${(sum.gl_breakdown || []).length ? `
          <div class="ios-card" style="padding:16px;">
            <strong style="display:block;margin-bottom:8px;">${esc(L("總賬已入賬薪酬科目明細（本年度）", "General Ledger Payroll Accounts (Current FY)"))}</strong>
            <div class="ios-table-wrap ios-inv-table acct-table">
              <table>
                <thead><tr><th>${esc(L("科目編號", "Code"))}</th><th>${esc(L("科目名稱", "Account"))}</th><th class="num">${esc(L("本年度入賬金額 (HKD)", "Posted Amount (HKD)"))}</th></tr></thead>
                <tbody>
                  ${sum.gl_breakdown.map((g) => `<tr><td><code>${esc(g.code)}</code></td><td>${esc(g.name)}</td><td class="num">HK$${fmtMoney(g.amount)}</td></tr>`).join("")}
                </tbody>
              </table>
            </div>
          </div>
        ` : ""}
        ${savedYears.length ? `
          <div class="ios-card" style="padding:16px;margin-top:16px;">
            <strong style="display:block;margin-bottom:8px;">🗂️ ${esc(L("歷年薪酬及 IR56B 存檔記錄（多年度追蹤）", "Historical Payroll & IR56B Records (Multi-Year Archive)"))}</strong>
            <div class="ios-table-wrap ios-inv-table acct-table">
              <table>
                <thead>
                  <tr>
                    <th>${esc(L("財政年度", "Financial Year"))}</th>
                    <th class="num">${esc(L("員工人數", "Headcount"))}</th>
                    <th class="num">${esc(L("董事酬金 (HKD)", "Directors' Rem."))}</th>
                    <th class="num">${esc(L("員工薪酬 (HKD)", "Staff Salaries"))}</th>
                    <th class="num">${esc(L("IR56B 總額 (HKD)", "IR56B Total"))}</th>
                    <th>${esc(L("來源檔案", "Source File"))}</th>
                    <th style="width:90px;"></th>
                  </tr>
                </thead>
                <tbody>
                  ${savedYears.map((y) => `
                    <tr style="${y.fy_end === data.fy_end ? "background:rgba(37,99,235,.04);" : ""}">
                      <td><strong>${esc(y.label)}</strong>${y.fy_end === data.fy_end ? ` <span class="ios-badge" style="background:#dbeafe;color:#1d4ed8;">${esc(L("目前檢視", "Viewing"))}</span>` : ""}</td>
                      <td class="num">${y.employee_count}</td>
                      <td class="num">HK$${fmtMoney(y.director_total)}</td>
                      <td class="num">HK$${fmtMoney(y.staff_total)}</td>
                      <td class="num"><strong>HK$${fmtMoney(y.ir56b_total)}</strong></td>
                      <td style="font-size:12px;color:var(--muted,#64748b);">${esc(y.source_file_name || "—")}</td>
                      <td><button type="button" class="btn small" data-pr-open-fy="${esc(y.fy_end)}">${esc(L("檢視", "Open"))}</button></td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          </div>
        ` : ""}
      </div>`;

      const fySel = view.querySelector("#jbPrFySel");
      if (fySel) {
        fySel.onchange = () => renderPayrollIr56bPage(client, fySel.value, { expandSchedule: showSchedule });
      }
      view.querySelectorAll("[data-pr-open-fy]").forEach((btn) => {
        btn.onclick = () => renderPayrollIr56bPage(client, btn.dataset.prOpenFy, { expandSchedule: true });
      });
      const hideBtn = view.querySelector("#jbPrHideScheduleBtn");
      if (hideBtn) {
        hideBtn.onclick = () => {
          syncFromInputs();
          showSchedule = false;
          paint();
        };
      }

      const syncFromInputs = () => {
        const empNoEl = view.querySelector("#jbPrEmpFileNo");
        if (empNoEl) employerFileNo = empNoEl.value.trim();
        view.querySelectorAll("tr[data-pr-row]").forEach((tr) => {
          const i = Number(tr.dataset.prRow);
          if (!employees[i]) return;
          employees[i].sheet_no = tr.querySelector('[data-pr-f="sheet_no"]')?.value.trim() || String(i + 1);
          employees[i].name = tr.querySelector('[data-pr-f="name"]')?.value.trim() || "";
          employees[i].sex = tr.querySelector('[data-pr-f="sex"]')?.value.trim() || "";
          employees[i].role = tr.querySelector('[data-pr-f="role"]')?.value.trim() || "";
          employees[i].is_director = Boolean(tr.querySelector('[data-pr-f="is_director"]')?.checked);
          employees[i].salary = Number(tr.querySelector('[data-pr-f="salary"]')?.value || 0);
          employees[i].commission_bonus = Number(tr.querySelector('[data-pr-f="commission_bonus"]')?.value || 0);
          employees[i].ir56b_salary = Number(tr.querySelector('[data-pr-f="ir56b_salary"]')?.value || 0);
          employees[i].mpf_employer = Number(tr.querySelector('[data-pr-f="mpf_employer"]')?.value || 0);
        });
      };

      view.querySelectorAll("[data-pr-del]").forEach((btn) => {
        btn.onclick = () => {
          syncFromInputs();
          employees.splice(Number(btn.dataset.prDel), 1);
          paint();
        };
      });

      const addBtn = view.querySelector("#jbPrAddRowBtn");
      if (addBtn) {
        addBtn.onclick = () => {
          syncFromInputs();
          showSchedule = true;
          employees.push({
            id: "",
            name: "",
            role: employees.length === 0 ? "Director" : "Staff",
            is_director: employees.length === 0,
            ir56b_salary: 0,
            mpf_employer: 0,
            period_from: data.fy_start,
            period_to: data.fy_end,
            notes: "",
          });
          paint();
        };
      }

      const saveBtn = view.querySelector("#jbPrSaveBtn");
      if (saveBtn) {
        saveBtn.onclick = async () => {
          syncFromInputs();
          saveBtn.disabled = true;
          const msg = view.querySelector("#jbPrStatusMsg");
          try {
            const r = await fetch("/books/payroll-ir56b", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ client, fy_end: data.fy_end, employer_file_no: employerFileNo, employees }),
            });
            const d = await r.json();
            if (!r.ok) throw new Error(d.error || "Save failed");
            if (typeof showNotice === "function") showNotice(L("✅ 已儲存薪酬及 IR56B 核對表（已同步至審計報告董事酬金附註）", "✅ Payroll & IR56B schedule saved"), true);
            await renderPayrollIr56bPage(client, data.fy_end, { expandSchedule: true });
          } catch (e) {
            if (msg) msg.textContent = e.message || String(e);
            saveBtn.disabled = false;
          }
        };
      }

      const extractBtn = view.querySelector("#jbPrExtractBtn");
      if (extractBtn) {
        extractBtn.onclick = async () => {
          const fid = view.querySelector("#jbPrFileSel")?.value || "";
          extractBtn.disabled = true;
          const orig = extractBtn.textContent;
          extractBtn.textContent = L("⏳ Vision LLM 識別 IR56B 中…", "⏳ Extracting IR56B…");
          const msg = view.querySelector("#jbPrStatusMsg");
          if (msg) msg.textContent = L("正在使用 OpenMausBot Vision LLM 讀取 IR56B 每位董事與員工薪酬…", "Running OpenMausBot Vision LLM on IR56B…");
          try {
            const r = await fetch("/books/payroll-ir56b/extract", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ client, fy_end: data.fy_end, file_id: fid }),
            });
            const d = await r.json();
            if (!r.ok) throw new Error(d.error || "Extract failed");
            if (typeof showNotice === "function") {
              showNotice(L(`✅ 已從 IR56B 自動抽取 ${d.extracted_count || 0} 位員工／董事薪酬（${d.engine || "Vision LLM"}）`, `✅ Extracted ${d.extracted_count || 0} employee(s) from IR56B`), true);
            }
            await renderPayrollIr56bPage(client, data.fy_end, { expandSchedule: true });
          } catch (e) {
            if (msg) msg.textContent = e.message || String(e);
            extractBtn.disabled = false;
            extractBtn.textContent = orig;
          }
        };
      }

      const postBtn = view.querySelector("#jbPrPostJournalBtn");
      if (postBtn) {
        postBtn.onclick = async () => {
          syncFromInputs();
          if (!confirm(L("確定為未入賬的 IR56B 薪酬差額建立一張應計薪酬分錄（Dr 董事酬金/員工薪酬，Cr 應付薪酬）？", "Post an accrual journal entry for the unbooked IR56B payroll variance?"))) return;
          postBtn.disabled = true;
          try {
            // Save any unsaved edits first
            await fetch("/books/payroll-ir56b", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ client, fy_end: data.fy_end, employer_file_no: employerFileNo, employees }),
            });
            const r = await fetch("/books/payroll-ir56b/post-journal", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ client, fy_end: data.fy_end, post_immediately: true }),
            });
            const d = await r.json();
            if (!r.ok) throw new Error(d.error || "Failed to post payroll journal");
            if (typeof showNotice === "function") {
              showNotice(L(`✅ 已建立並過賬應計薪酬分錄 #${d.journal?.number || ""}！總賬與 IR56B 現已 0.00 對平`, `✅ Posted Payroll Journal #${d.journal?.number || ""}!`), true);
            }
            await renderPayrollIr56bPage(client, data.fy_end, { expandSchedule: true });
          } catch (e) {
            if (typeof showNotice === "function") showNotice(e.message || String(e), false);
            postBtn.disabled = false;
          }
        };
      }

      const upBtn = view.querySelector("#jbPrUploadBtn");
      if (upBtn) {
        upBtn.onclick = () => {
          if (typeof window.jbOpenSmartUpload === "function") {
            window.jbOpenSmartUpload({ client, initialMode: "expenses_payroll", onDone: () => renderPayrollIr56bPage(client) });
          }
        };
      }
    };

    paint();
  }

  window.renderPayrollIr56bPage = renderPayrollIr56bPage;
})();
