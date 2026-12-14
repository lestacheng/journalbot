/* Home Chat "AI Audit Concierge (AI 審計管家)" — Conversational Step-by-Step Guided Flow:
 * Natural AI dialogue bubbles:
 *   1. AI Greeting & live PBC status -> "📎 上載文件" (opens Two-Pane Smart Upload Modal)
 *   2. User uploads docs -> AI confirms receipt & offers "🚀 一鍵自動處理"
 *   3. User clicks "🚀 一鍵自動處理" -> live step-by-step AI processing -> AI presents results,
 *      "💬 在對話中確認查詢", and direct Draft Audit Report (.docx / .pdf) downloads!
 */
(() => {
  const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const isTc = () => typeof language === "undefined" || language !== "en";
  const L = (tc, en) => (isTc() ? tc : en);

  function ensureConciergeStyles() {
    if (document.getElementById("jb-concierge-styles")) return;
    const st = document.createElement("style");
    st.id = "jb-concierge-styles";
    st.textContent = `
      @keyframes jbFadeUp { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
      @keyframes jbDotPulse { 0%, 80%, 100% { opacity: .25; } 40% { opacity: 1; } }
      .jb-con-card { width: 100%; background: var(--card, #fff); border: 1px solid var(--line, #e5e7eb); border-radius: 22px; padding: 16px 18px 18px; box-shadow: 0 12px 36px rgba(15,23,42,.08); text-align: left; box-sizing: border-box; }
      .jb-con-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 1px solid color-mix(in srgb, var(--line, #e5e7eb) 70%, transparent); }
      .jb-con-title { font-size: 14px; font-weight: 700; display: flex; align-items: center; gap: 8px; }
      .jb-con-stepper { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 5px; margin-bottom: 14px; }
      @media (max-width: 680px) { .jb-con-stepper { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      .jb-con-step { padding: 5px 7px; border-radius: 999px; border: 1px solid var(--line, #e5e7eb); background: transparent; font-size: 11px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: 4px; color: var(--muted, #64748b); white-space: nowrap; }
      .jb-con-step.done { border-color: #bbf7d0; background: #f0fdf4; color: #15803d; }
      .jb-con-step.active { border-color: #bfdbfe; background: #eff6ff; color: #1d4ed8; }

      .jb-con-ts { text-align: center; font-size: 11.5px; color: var(--muted, #8b95a5); margin: 2px 0 6px; }
      .jb-con-feed { display: flex; flex-direction: column; gap: 10px; }
      .jb-con-turn { display: flex; align-items: flex-end; animation: jbFadeUp .2s ease; }
      .jb-con-turn.ai { justify-content: flex-start; }
      .jb-con-turn.user { justify-content: flex-end; }
      .jb-con-bubble { max-width: 84%; padding: 10px 15px; border-radius: 18px; font-size: 13.5px; line-height: 1.52; }
      .jb-con-turn.ai .jb-con-bubble { background: #f1f2f4; color: #1f2329; border-bottom-left-radius: 6px; }
      [data-theme="dark"] .jb-con-turn.ai .jb-con-bubble { background: #2a2d33; color: #eef1f5; }
      .jb-con-turn.user .jb-con-bubble { background: #636973; color: #ffffff; border-bottom-right-radius: 6px; }
      .jb-con-buckets { display: flex; flex-direction: column; gap: 6px; margin-top: 10px; }
      .jb-con-chip-row { display: flex; align-items: stretch; gap: 6px; }
      .jb-con-chip { flex: 1; min-width: 0; font-size: 12.5px; font-weight: 600; padding: 6px 11px; border-radius: 10px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .jb-con-ai-btn { flex-shrink: 0; border: 1px solid var(--border, #d1d5db); background: var(--card, #fff); color: var(--fg, #1f2937); border-radius: 10px; padding: 0 10px; font-size: 12px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; transition: border-color .15s, background .15s, color .15s; font-family: inherit; }
      .jb-con-ai-btn:hover:not(:disabled) { border-color: var(--accent, #2563eb); color: var(--accent, #2563eb); background: #eff6ff; }
      .jb-con-ai-btn:disabled { opacity: .42; cursor: not-allowed; }
      .jb-con-todo { margin-top: 10px; padding: 10px 12px; border-radius: 12px; background: var(--card, #fff); border: 1px solid var(--border, #e2e8f0); font-size: 12.5px; }
      .jb-con-todo-head { font-weight: 700; margin-bottom: 6px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .jb-con-todo-list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 4px; }
      .jb-con-todo-list li { display: flex; align-items: flex-start; gap: 6px; line-height: 1.45; }
      .jb-con-todo-next { margin-top: 8px; padding-top: 8px; border-top: 1px dashed var(--border, #e2e8f0); display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
      .jb-con-chip.ok { background: #dcfce7; color: #15803d; }
      .jb-con-chip.warn { background: #fef3c7; color: #b45309; }
      .jb-con-chip.bad { background: #fee2e2; color: #b91c1c; }
      .jb-con-acts { display: flex; flex-wrap: wrap; gap: 7px; align-items: center; margin-top: 10px; }
      .jb-con-prog-track { width: 100%; height: 7px; border-radius: 999px; background: rgba(15,23,42,.1); overflow: hidden; margin: 8px 0 6px; }
      .jb-con-prog-fill { height: 100%; border-radius: 999px; background: var(--accent, #168351); transition: width .25s ease; }
      .jb-con-dots span { display: inline-block; width: 6px; height: 6px; border-radius: 999px; background: currentColor; margin-right: 4px; animation: jbDotPulse 1.1s infinite; }
      .jb-con-dots span:nth-child(2) { animation-delay: .18s; }
      .jb-con-dots span:nth-child(3) { animation-delay: .36s; }
    `;
    document.head.appendChild(st);
  }

  async function safeFetchJson(url, retries = 2) {
    let lastErr;
    for (let i = 0; i <= retries; i++) {
      try {
        const r = await fetch(url);
        const txt = await r.text();
        let data;
        try { data = JSON.parse(txt); } catch {
          throw new Error(txt.slice(0, 140) || `HTTP ${r.status}`);
        }
        if (!r.ok) throw new Error(data?.error || `HTTP ${r.status}`);
        return data;
      } catch (e) {
        lastErr = e;
        if (i < retries) await new Promise((res) => setTimeout(res, 1000));
      }
    }
    throw lastErr;
  }

  async function fetchConciergeState(client) {
    const lang = isTc() ? "tc" : "en";
    const [pbc, queries, pack] = await Promise.all([
      safeFetchJson("/books/pbc-checklist?client=" + encodeURIComponent(client)),
      safeFetchJson("/books/client-queries?client=" + encodeURIComponent(client) + "&lang=" + lang),
      safeFetchJson("/books/hk-statpack?client=" + encodeURIComponent(client)),
    ]);
    return { pbc, queries, pack };
  }

  async function mountAuditConcierge({ container, client, onAskAi }) {
    if (!container || !client) return;
    ensureConciergeStyles();
    container.innerHTML = `<div class="jb-con-card"><div class="jb-con-turn ai"><div class="jb-con-bubble"><span class="jb-con-dots"><span></span><span></span><span></span></span> ${esc(L("正在為您檢查審計資料進度…", "Checking your audit progress…"))}</div></div></div>`;

    let state;
    try {
      state = await fetchConciergeState(client);
    } catch (e) {
      container.innerHTML = `<div class="jb-con-card"><div class="bad" style="font-size:13px">${esc(e.message || String(e))}</div></div>`;
      return;
    }

    const computeMetrics = ({ pbc, queries, pack }) => {
      const buckets = pbc.buckets || [];
      const missingBuckets = buckets.filter((b) => b.status === "missing" || b.status === "uploaded" || b.status === "partial");
      const unUploadedBuckets = buckets.filter((b) => b.status === "missing");
      const allRequiredUploaded = unUploadedBuckets.length === 0;
      const bcSum = pbc.bank_continuity?.summary || {};
      const missingMonths = (pbc.bank_continuity?.accounts?.[0]?.timeline || []).filter((m) => m.status === "missing").map((m) => m.ym);
      const openQueries = Number(queries.summary?.open_count || 0);
      const pfs = pack.pre_fs_check || {};
      const period = pack.period || { from: pbc.fy_start, to: pbc.fy_end };

      const stage1Done = missingBuckets.length === 0 && Boolean(bcSum.all_continuous);
      const stage2Done = Number(pfs.unreconciled_bank_lines || 0) === 0 && Number(pbc.bank_continuity?.accounts?.[0]?.received_count || 0) > 0;
      const stage3Done = stage2Done && openQueries === 0;
      const stage4Done = Boolean(pfs.all_clear);
      const stage5Ready = Boolean(pfs.bs_balanced);

      // Compute exact outstanding items & single recommended next action
      const outstanding = [];
      let recommended = null;
      const cleanName = (b) => (isTc() ? b.title_tc : b.title_en).replace(/\s*\([^)]*\)$/, "");

      if (unUploadedBuckets.length) {
        const names = unUploadedBuckets.map((b) => cleanName(b).replace(/^\d+\.\s*/, "")).join("、");
        outstanding.push({
          sev: "bad",
          text: L(`欠交 ${unUploadedBuckets.length} 大類必備文件：${names}`, `Missing ${unUploadedBuckets.length} required category(ies): ${names}`),
        });
        if (!recommended) recommended = { label: L("補交欠缺的必備文件", "Upload missing required documents"), btnHtml: `<button type="button" class="btn small primary" data-con-action="upload">${esc(L("📎 補交欠缺文件", "📎 Upload Missing Docs"))}</button>` };
      }
      if (missingMonths.length) {
        outstanding.push({
          sev: "warn",
          text: L(`銀行月結單尚欠 ${missingMonths.length} 個月（如 ${missingMonths.slice(0, 3).join("、")}${missingMonths.length > 3 ? " 等" : ""}）`, `${missingMonths.length} bank statement month(s) missing (e.g. ${missingMonths.slice(0, 3).join(", ")})`),
        });
        if (!recommended) recommended = { label: L("補交欠缺月份的銀行月結單", "Upload missing bank statement months"), btnHtml: `<button type="button" class="btn small primary" data-con-open-bucket="bank_cash">${esc(L("📎 補交銀行月結單", "📎 Upload Bank PDFs"))}</button>` };
      }

      const unanalysedBuckets = [];
      let pendingReviewCount = 0;
      for (const b of buckets) {
        const inFy = (b.files || []).filter((f) => !f.out_of_fy);
        const unan = inFy.filter((f) => !f.review_status || f.review_status === "unanalysed");
        const pend = inFy.filter((f) => f.review_status === "pending" || f.review_status === "reviewed");
        pendingReviewCount += pend.length;
        if (b.key !== "bank_cash" && unan.length > 0) {
          unanalysedBuckets.push({ bucket: b, count: unan.length, title: cleanName(b) });
        }
      }
      if (unanalysedBuckets.length) {
        const uNames = unanalysedBuckets.map((x) => `${x.title} (${x.count})`).join("、");
        outstanding.push({
          sev: "warn",
          text: L(`尚有 ${unanalysedBuckets.length} 個類別未完成 AI 分析：${uNames}`, `${unanalysedBuckets.length} category(ies) have unanalysed files: ${uNames}`),
        });
        const first = unanalysedBuckets[0];
        if (!recommended) recommended = { label: L(`對「${first.title}」執行 AI 分析`, `Run AI analysis for "${first.title}"`), btnHtml: `<button type="button" class="btn small primary" data-con-analyze-bucket="${esc(first.bucket.key)}" data-con-analyze-label="${esc(first.title)}">✨ ${esc(L(`AI 分析：${first.title.replace(/^\d+\.\s*/, "")}`, `Analyse ${first.title}`))}</button>` };
      }
      if (pendingReviewCount > 0) {
        outstanding.push({
          sev: "warn",
          text: L(`文件登記冊有 ${pendingReviewCount} 份已分析文件待人工覆核及批核`, `${pendingReviewCount} analysed file(s) pending approval in Doc Register`),
        });
        if (!recommended) recommended = { label: L("前往文件登記冊覆核並批核已分析文件", "Review & approve analysed files in Doc Register"), btnHtml: `<button type="button" class="btn small primary" data-con-jump="document_register">${esc(L("📋 前往文件登記冊批核", "📋 Review in Doc Register"))}</button>` };
      }

      const unreconciledBank = Number(pfs.unreconciled_bank_lines || 0);
      if (unreconciledBank > 0) {
        outstanding.push({
          sev: "warn",
          text: L(`尚有 ${unreconciledBank} 筆銀行流水未對賬入賬`, `${unreconciledBank} unreconciled bank line(s) to book`),
        });
        if (!recommended) recommended = { label: L("執行一鍵自動入賬及對賬", "Run one-click bank auto-bookkeeping"), btnHtml: `<button type="button" class="btn small primary" data-con-action="auto-run">${esc(L("🚀 一鍵自動處理", "🚀 One-Click Auto-Process"))}</button>` };
      }
      if (openQueries > 0) {
        outstanding.push({
          sev: "warn",
          text: L(`有 ${openQueries} 項客戶查詢 / [待核實] 項目待確認`, `${openQueries} open client query(ies) / [待核實] items to resolve`),
        });
        if (!recommended) recommended = { label: L("在對話中逐項確認客戶查詢", "Resolve open client queries in chat"), btnHtml: `<button type="button" class="btn small primary" data-con-action="ask-ai">${esc(L(`💬 確認查詢 (${openQueries})`, `💬 Resolve Queries (${openQueries})`))}</button>` };
      }
      const draftJournals = Number(pfs.draft_journals_count || 0);
      if (draftJournals > 0) {
        outstanding.push({
          sev: "warn",
          text: L(`尚有 ${draftJournals} 筆草稿日記賬未過賬`, `${draftJournals} draft journal(s) not yet posted`),
        });
        if (!recommended) recommended = { label: L("前往日記賬過賬草稿分錄", "Post draft journals"), btnHtml: `<button type="button" class="btn small primary" data-con-jump="journals">${esc(L("📒 檢視草稿日記賬", "📒 View Draft Journals"))}</button>` };
      }
      if (pfs.bs_balanced === false || pfs.bank_tied_out === false) {
        const issue = pfs.bs_balanced === false
          ? L("資產負債表尚未借貸平衡", "Balance Sheet is not yet balanced")
          : L(`銀行結餘與總賬尚有差異 (${pfs.bank_variance ?? ""})`, `Bank balance variance (${pfs.bank_variance ?? ""})`);
        outstanding.push({ sev: "bad", text: issue });
        if (!recommended) recommended = { label: L("檢視法定報表核對差異", "Check Statutory Pack tie-out"), btnHtml: `<button type="button" class="btn small primary" data-con-jump="hk_statpack">${esc(L("📊 檢視法定報表", "📊 Open StatPack"))}</button>` };
      }

      const steps = [
        { label: L("① 收集資料", "1. Collect PBC"), done: stage1Done },
        { label: L("② 自動入賬", "2. Auto-Book"), done: stage2Done },
        { label: L("③ 確認查詢", "3. Queries"), done: stage3Done },
        { label: L("④ 報表核對", "4. Tie-Out"), done: stage4Done },
        { label: L("⑤ 審計報告", "5. Audit Pack"), done: stage4Done && stage5Ready },
      ];
      const firstPendingIdx = steps.findIndex((s) => !s.done);
      const docxHref = "/books/hk-statpack/docx?" + new URLSearchParams({ client, from: period.from, to: period.to }).toString();
      const pdfHref = "/books/hk-statpack/pdf?" + new URLSearchParams({ client, from: period.from, to: period.to }).toString();
      const xlsxHref = "/books/client-queries/xlsx?" + new URLSearchParams({ client, lang: isTc() ? "tc" : "en" }).toString();
      return { buckets, missingBuckets, unUploadedBuckets, allRequiredUploaded, missingMonths, openQueries, pfs, period, stage1Done, stage2Done, stage4Done, steps, firstPendingIdx, docxHref, pdfHref, xlsxHref, outstanding, recommended };
    };

    const renderOutstandingBox = (m) => {
      if (!m.outstanding || !m.outstanding.length) {
        return `
          <div class="jb-con-todo" style="border-color:#bbf7d0;background:#f0fdf4;">
            <div class="jb-con-todo-head" style="color:#15803d;margin-bottom:0;">
              <span>🎉 ${esc(L("全部待辦項目已清零！可直接下載初版審計報告", "All pending audit items cleared! Ready to export Audit Report"))}</span>
            </div>
          </div>
        `;
      }
      return `
        <div class="jb-con-todo">
          <div class="jb-con-todo-head">
            <span>📌 ${esc(L(`目前待辦事項 (${m.outstanding.length})`, `Outstanding Items (${m.outstanding.length})`))}</span>
          </div>
          <ul class="jb-con-todo-list">
            ${m.outstanding.map((it) => `<li><span>${it.sev === "bad" ? "🔴" : "🟠"}</span><span>${esc(it.text)}</span></li>`).join("")}
          </ul>
          ${m.recommended ? `
            <div class="jb-con-todo-next">
              <span><strong>👉 ${esc(L("建議下一步：", "Next step: "))}</strong>${esc(m.recommended.label)}</span>
              ${m.recommended.btnHtml}
            </div>
          ` : ""}
        </div>
      `;
    };

    const renderChipsHtml = (buckets, missingMonths = []) => `<div class="jb-con-buckets">${buckets.map((b) => {
      const cnt = Number(b.file_count || 0);
      const isBankIncomplete = b.key === "bank_cash" && missingMonths.length > 0 && b.status !== "verified" && b.status !== "waived";
      const isOk = b.status === "verified" || b.status === "waived" || (cnt > 0 && !isBankIncomplete);
      const cls = isOk ? "ok" : cnt > 0 ? "warn" : "bad";
      const icon = cls === "ok" ? "✓" : cls === "warn" ? "!" : "×";
      const statusText = b.status === "verified" || b.status === "waived"
        ? L("已核實", "Verified")
        : isOk
          ? L(`已齊全 (${cnt})`, `Uploaded (${cnt})`)
          : isBankIncomplete
            ? L(`已上載 (${cnt}) · 欠 ${missingMonths.length} 個月`, `Uploaded (${cnt}) · ${missingMonths.length} mo missing`)
            : L("欠交", "Missing");
      const shortTitle = (isTc() ? b.title_tc : b.title_en).replace(/\s*\([^)]*\)$/, "");
      return `<button type="button" class="jb-con-chip ${cls}" data-con-open-bucket="${esc(b.key)}" style="border:0;width:100%;cursor:pointer;text-align:left;font-family:inherit;"><span>${icon} ${esc(shortTitle)}</span><span style="font-size:11.5px;opacity:.85">${esc(statusText)} ›</span></button>`;
    }).join("")}</div>`;

    const GUIDED_STEPS = [
      {
        key: "bank_cash",
        short_tc: "① 銀行月結單",
        short_en: "1. Bank Statements",
        title_tc: "1. 銀行及現金",
        title_en: "1. Bank & Cash",
        prompt_tc: (pbc) => `步驟 1 / 5 — 銀行月結單：請先上載 ${pbc.client_name} 本年度（${pbc.fy_start} 至 ${pbc.fy_end} 及結算日後首月）的銀行月結單。`,
        prompt_en: (pbc) => `Step 1 / 5 — Bank Statements: Please upload ${pbc.client_name}'s bank statements for ${pbc.fy_start}–${pbc.fy_end} (+ 1st post-YE month).`,
      },
      {
        key: "revenue",
        short_tc: "② 收入與應收",
        short_en: "2. Revenue",
        title_tc: "2. 收入與應收",
        title_en: "2. Revenue & Receivables",
        prompt_tc: () => "步驟 2 / 5 — 收入與應收：請上載本年度的銷售發票、收據或合約（支援拖入整個資料夾及 WhatsApp 相片）。",
        prompt_en: () => "Step 2 / 5 — Revenue & Receivables: Please upload this year's sales invoices, receipts, or contracts (folders & WhatsApp photos supported).",
      },
      {
        key: "expenses_payroll",
        short_tc: "③ 費用及薪酬",
        short_en: "3. Expenses & Payroll",
        title_tc: "3. 費用、應付及薪酬",
        title_en: "3. Expenses & Payroll",
        prompt_tc: () => "步驟 3 / 5 — 費用、應付及薪酬：請上載租金/水電單、營運開支單據、IR56B 僱主報稅表或 MPF 供款單。上載後我會自動識別並建立相應審計記錄！",
        prompt_en: () => "Step 3 / 5 — Expenses & Payroll: Upload rent/utility bills, expense receipts, IR56B, or MPF statements. I'll automatically extract and create the audit records!",
      },
      {
        key: "prior_audit_tax",
        short_tc: "④ 上年度審計/報稅",
        short_en: "4. Prior Audit & Tax",
        title_tc: "4. 上年度審計及報稅資料",
        title_en: "4. Prior Audit & Tax",
        prompt_tc: () => "步驟 4 / 5 — 上年度審計及報稅資料：請上載上年度審計報告、財務報表及利得稅計算表 (BIR51)。上載後我會自動提取期初結餘、承前稅務虧損 (Loss b/f) 及銀行豁免利息！",
        prompt_en: () => "Step 4 / 5 — Prior Audit & Tax: Upload prior-year audited FS and Profits Tax Computation (BIR51). I'll automatically extract opening balances, tax loss b/f, and exempt interest!",
      },
      {
        key: "statutory",
        short_tc: "⑤ 法定公司文件",
        short_en: "5. Statutory Docs",
        title_tc: "5. 法定公司文件",
        title_en: "5. Statutory Documents",
        prompt_tc: () => "步驟 5 / 5 — 法定公司文件：最後一步！請上載商業登記證 (BR)、公司註冊證書 (CI) 及最新周年申報表 (NAR1)。上載後我會自動更新公司註冊資料，並為您整理最終審計報告！",
        prompt_en: () => "Step 5 / 5 — Statutory Documents: Final step! Upload BR, CI, and latest NAR1. I'll update statutory metadata automatically and prepare your final Draft Audit Report!",
      },
    ];

    let activeGuidedIdx = 0;

    const paintHeaderAndStepper = () => {};

    const m0 = computeMetrics(state);
    const nowTime = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    container.innerHTML = `
      <div class="jb-con-card">
        <div class="jb-con-ts">${esc(L("今天 ", "Today ") + nowTime)}</div>
        <div class="jb-con-feed" id="jbConFeed"></div>
      </div>
    `;
    paintHeaderAndStepper(m0);
    const feed = container.querySelector("#jbConFeed");

    const appendTurn = (role, html) => {
      const el = document.createElement("div");
      el.className = `jb-con-turn ${role}`;
      el.innerHTML = `<div class="jb-con-bubble">${html}</div>`;
      feed.appendChild(el);
      return el;
    };

    const openUploadFlow = (initialMode = "auto", { autoAnalyzeBucket = "", nextStepAfter = null } = {}) => {
      if (typeof window.jbOpenSmartUploadModal !== "function") return;
      window.jbOpenSmartUploadModal({
        client,
        pbcData: state.pbc,
        initialMode,
        onDone: async (doneFiles = []) => {
          if (doneFiles.length) {
            const names = doneFiles.slice(0, 4).map((f) => f.name).join("、") + (doneFiles.length > 4 ? L(` 等 ${doneFiles.length} 份文件`, ` (+${doneFiles.length - 4} more)`) : "");
            appendTurn("user", esc(L(`我已上載了 ${doneFiles.length} 份文件：${names}`, `I uploaded ${doneFiles.length} file(s): ${names}`)));
          }
          // Step-by-step guided auto-processing: immediately start AI extraction & record creation for this step!
          if (autoAnalyzeBucket && doneFiles.length) {
            const gs = GUIDED_STEPS.find((x) => x.key === autoAnalyzeBucket);
            await runBucketAnalyzeFlow(autoAnalyzeBucket, gs ? L(gs.title_tc, gs.title_en) : autoAnalyzeBucket, { silentUserTurn: true, nextStepAfter });
            return;
          }
          const typingTurn = appendTurn("ai", `<span class="jb-con-dots"><span></span><span></span><span></span></span> ${esc(L("正在核對您的檔案並更新清單…", "Checking your files & updating checklist…"))}`);
          try {
            state = await fetchConciergeState(client);
            const m = computeMetrics(state);
            paintHeaderAndStepper(m);
            const unUpNames = m.unUploadedBuckets.map((b) => (isTc() ? b.title_tc.replace(/^\d+\.\s*/, "").replace(/\s*\([^)]*\)$/, "") : b.title_en.replace(/^\d+\.\s*/, ""))).join("、");
            if (!m.allRequiredUploaded) {
              typingTurn.querySelector(".jb-con-bubble").innerHTML = `
                <div>${esc(doneFiles.length
                  ? L(
                      `收到！已將這 ${doneFiles.length} 份文件自動分類存檔 ✅ 不過經核對，目前仍欠交以下必備類別：${unUpNames}。請先補齊全部必備文件後，再點擊「下一步 →」進行一鍵自動處理！`,
                      `Got them! Filed ${doneFiles.length} file(s) ✅ However, required categories are still missing: ${unUpNames}. Please upload all required documents first, then click "Next →" to proceed.`
                    )
                  : L(
                      `已為您更新文件清單。目前仍欠交以下必備類別：${unUpNames}，請補交後再點擊「下一步 →」。`,
                      `Checklist updated. Still missing required categories: ${unUpNames}. Please upload them before proceeding.`
                    ))}</div>
                ${renderChipsHtml(m.buckets, m.missingMonths)}
                <div class="jb-con-acts">
                  <button type="button" class="btn small primary" data-con-action="upload">${esc(L("📎 補交欠缺文件", "📎 Upload Missing Docs"))}</button>
                  <button type="button" class="btn small" data-con-action="next">${esc(L("下一步 →", "Next →"))}</button>
                </div>
              `;
            } else {
              typingTurn.querySelector(".jb-con-bubble").innerHTML = `
                <div>${esc(doneFiles.length
                  ? L(
                      `收到！已將這 ${doneFiles.length} 份文件自動分類存檔，全部 5 大必備審計文件類別已齊全 ✅ 接下來點擊下方「🚀 一鍵自動處理」，我就會幫您解析銀行月結單並自動完成對賬入數！`,
                      `Got them! Filed ${doneFiles.length} file(s) and all 5 required audit categories are now complete ✅ Click "🚀 One-Click Auto-Process" to import bank statements and book them automatically!`
                    )
                  : L(
                      "已為您更新審計清單，全部 5 大必備文件類別已齊全 ✅ 接下來可以點擊「🚀 一鍵自動處理」開始處理！",
                      "Checklist updated — all 5 required categories are complete ✅ Click \"🚀 One-Click Auto-Process\" when ready!"
                    ))}</div>
                ${renderChipsHtml(m.buckets, m.missingMonths)}
                <div class="jb-con-acts">
                  <button type="button" class="btn small primary" data-con-action="auto-run">${esc(L("🚀 一鍵自動處理", "🚀 One-Click Auto-Process"))}</button>
                  <button type="button" class="btn small" data-con-action="upload">${esc(L("📎 補充其他文件", "📎 Upload More"))}</button>
                </div>
              `;
            }
            wireFeedActions(typingTurn);
          } catch (e) {
            typingTurn.querySelector(".jb-con-bubble").innerHTML = `<span class="bad">${esc(e.message || String(e))}</span>`;
          }
        },
      });
    };

    const watchBatchJob = (job, aiTurn, { nextStepAfter = null } = {}) => {
      const bubble = aiTurn.querySelector(".jb-con-bubble");
      let cancelledByUnmount = false;

      const renderProgress = (j) => {
        const pct = Number(j.progress_pct || 0);
        const p = j.progress || {};
        const isDocBucket = j.kind === "bucket_analyze" && p.bucket_key && p.bucket_key !== "bank_cash";
        const skipTxt = p.skipped_out_of_fy_count
          ? L(` · 已自動略過 ${p.skipped_out_of_fy_count} 份非本年度檔案`, ` · Skipped ${p.skipped_out_of_fy_count} out-of-FY`)
          : "";
        const statsLine = isDocBucket
          ? L(`已分析 ${p.files_processed || 0}/${p.files_total || 0} 份檔案 · 建立/更新 ${p.reviews_created || 0} 份覆核報告${skipTxt}`, `Analysed ${p.files_processed || 0}/${p.files_total || 0} file(s) · ${p.reviews_created || 0} review(s)${skipTxt}`)
          : L(`已解析 ${p.bank_pdfs_processed || 0}/${p.bank_pdfs_total || 0} 份本年度月結單 · 新匯入 ${p.bank_lines_added || 0} 筆 · 已自動入賬 ${p.auto_posted_count || 0} 筆${skipTxt}`, `Parsed ${p.bank_pdfs_processed || 0}/${p.bank_pdfs_total || 0} in-FY PDFs · Imported ${p.bank_lines_added || 0} · Auto-booked ${p.auto_posted_count || 0}${skipTxt}`);
        const recentItems = Array.isArray(p.recent_items) ? p.recent_items : [];
        const streamHtml = recentItems.length
          ? `<div style="margin-top:8px;padding:7px 9px;border-radius:10px;background:#fff;border:1px solid rgba(148,163,184,.25);max-height:140px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;font-size:11.5px;">
              ${recentItems.map((it) => {
                const badge = it.status === "saved" ? "✅" : it.status === "existing" ? "⏭️" : "⚠️";
                const note = it.status === "saved"
                  ? L(`已即時寫入文件登記冊${it.amount ? ` · ${it.amount}` : ""}`, `Saved to Doc Register${it.amount ? ` · ${it.amount}` : ""}`)
                  : it.status === "existing"
                    ? L("已存在記錄（已略過重複）", "Already saved (skipped)")
                    : L(`識別失敗：${it.error || "已略過"}`, `Failed: ${it.error || "skipped"}`);
                return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${badge} <strong>${esc(it.name || "")}</strong></span><span style="color:var(--muted,#64748b);flex-shrink:0;">${esc(note)}</span></div>`;
              }).join("")}
            </div>`
          : "";
        bubble.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span><span class="jb-con-dots"><span></span><span></span><span></span></span> ${esc(j.current_label || L("後台排隊處理中…", "Processing in background…"))}</span>
            <strong style="font-size:12px;">${pct}% (${j.completed_steps}/${j.total_steps})</strong>
          </div>
          <div class="jb-con-prog-track"><div class="jb-con-prog-fill" style="width:${pct}%"></div></div>
          <div style="font-size:12px;color:var(--muted,#64748b);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span>${esc(statsLine)}</span>
            <div style="display:flex;gap:6px;align-items:center;">
              ${isDocBucket && (p.files_processed || 0) > 0 ? `<button type="button" class="btn small" data-con-jump="document_register">${esc(L("📋 即時檢視", "📋 View Live"))}</button>` : ""}
              <button type="button" class="btn small" id="jbConCancelJobBtn">${esc(L("暫停/取消", "Pause/Cancel"))}</button>
            </div>
          </div>
          ${streamHtml}
        `;
        bubble.querySelector("#jbConCancelJobBtn")?.addEventListener("click", async () => {
          await fetch("/books/batch-jobs/" + encodeURIComponent(j.id) + "/cancel", { method: "POST" }).catch(() => {});
        });
        wireFeedActions(aiTurn);
      };

      renderProgress(job);

      let transientRetries = 0;
      const poll = async () => {
        if (cancelledByUnmount || !document.body.contains(aiTurn)) return;
        try {
          const r = await fetch("/books/batch-jobs/" + encodeURIComponent(job.id));
          const rawTxt = await r.text();
          let d;
          try { d = JSON.parse(rawTxt); } catch {
            if (transientRetries < 5) {
              transientRetries++;
              setTimeout(poll, 1500);
              return;
            }
            throw new Error(rawTxt.slice(0, 140) || `HTTP ${r.status}`);
          }
          transientRetries = 0;
          if (!r.ok || !d.job) throw new Error(d.error || "Failed to check job status");
          const j = d.job;
          if (j.status === "queued" || j.status === "running") {
            renderProgress(j);
            setTimeout(poll, 900);
            return;
          }
          if (j.status === "cancelled" || j.status === "failed") {
            const p0 = j.progress || {};
            const isDocB = j.kind === "bucket_analyze" && p0.bucket_key && p0.bucket_key !== "bank_cash";
            const savedCount = Number(p0.files_processed || p0.bank_pdfs_processed || 0);
            const resumeAttr = isDocB
              ? `data-con-guided-analyze="${esc(p0.bucket_key)}" data-con-analyze-label="${esc(p0.title || p0.bucket_key)}" data-con-next-after="${nextStepAfter !== null ? nextStepAfter : ""}"`
              : `data-con-action="auto-run"`;
            const statusText = j.status === "cancelled"
              ? L(`⏹ 已暫停處理。目前已安全寫入資料庫 ${savedCount} 份文件，點擊下方可從斷點直接繼續（已完成的會自動略過，無需重頭處理）：`, `⏹ Paused. ${savedCount} file(s) already saved to database — click below to resume from where you left off:`)
              : L(`⚠️ 處理中斷：${j.error || "連線逾時"}。目前已安全寫入資料庫 ${savedCount} 份文件，點擊下方可從斷點繼續：`, `⚠️ Interrupted: ${j.error || "Timeout"}. ${savedCount} file(s) already saved — click below to resume:`);
            bubble.innerHTML = `
              <div class="${j.status === "failed" ? "bad" : ""}">${esc(statusText)}</div>
              <div class="jb-con-acts">
                <button type="button" class="btn small primary" ${resumeAttr}>${esc(L("▶️ 從斷點繼續處理", "▶️ Resume Remaining"))}</button>
                ${isDocB && savedCount > 0 ? `<button type="button" class="btn small" data-con-jump="document_register">${esc(L("📋 檢視已寫入記錄", "📋 View Saved"))}</button>` : ""}
              </div>`;
            wireFeedActions(aiTurn);
            return;
          }
          // Completed! Refresh concierge state & show results
          state = await fetchConciergeState(client);
          const m = computeMetrics(state);
          paintHeaderAndStepper(m);
          const p = j.progress || {};
          const isDocBucket = j.kind === "bucket_analyze" && p.bucket_key && p.bucket_key !== "bank_cash";
          const skipDoneNote = p.skipped_out_of_fy_count
            ? L(`（已自動識別並略過 ${p.skipped_out_of_fy_count} 份非本財政年度檔案，不納入本年度審計報告）`, ` (auto-skipped ${p.skipped_out_of_fy_count} out-of-FY file(s) from this audit report)`)
            : "";
          if (isDocBucket) {
            const doneMsg = L(
              `✅ 「${p.title || p.bucket_key}」完成！共分析 ${p.files_processed || 0} 份本年度文件，已生成/更新 ${p.reviews_created || 0} 份審計覆核摘要${skipDoneNote}。`,
              `✅ ${p.title || p.bucket_key} complete! Analysed ${p.files_processed || 0} in-FY file(s) and updated ${p.reviews_created || 0} audit review(s)${skipDoneNote}.`
            );
            const nextStepBtn = nextStepAfter !== null && nextStepAfter < GUIDED_STEPS.length
              ? `<button type="button" class="btn small primary" data-con-go-step="${nextStepAfter}">${esc(L(`繼續下一步：${GUIDED_STEPS[nextStepAfter].short_tc} →`, `Next: ${GUIDED_STEPS[nextStepAfter].short_en} →`))}</button>`
              : nextStepAfter === GUIDED_STEPS.length
                ? `<button type="button" class="btn small primary" data-con-action="show-summary">${esc(L("🎉 檢視最終審計報告 →", "🎉 View Final Audit Report →"))}</button>`
                : "";
            bubble.innerHTML = `
              <div>${esc(doneMsg)}</div>
              <div class="jb-con-acts">
                ${nextStepBtn}
                ${p.bucket_key === "expenses_payroll" ? `<button type="button" class="btn small" data-con-jump="payroll_ir56b">${esc(L("💼 薪酬及 IR56B 核對", "💼 Payroll & IR56B"))}</button>` : ""}
                ${p.bucket_key === "statutory" ? `<button type="button" class="btn small" data-con-jump="statutory_docs">${esc(L("🏛️ 法定公司文件", "🏛️ Statutory Docs"))}</button>` : ""}
                <button type="button" class="btn small" data-con-action="upload">${esc(L("📎 補交欠缺文件", "📎 Upload Missing Docs"))}</button>
                <button type="button" class="btn small" data-con-jump="document_register">${esc(L("📋 文件登記冊", "📋 Doc Register"))}</button>
              </div>
            `;
            wireFeedActions(aiTurn);
            if (typeof showNotice === "function") showNotice(doneMsg, true);
            return;
          }
          const docDoneNote = p.files_processed
            ? L(`，另分析了 ${p.files_processed} 份其他類別文件`, `, plus analysed ${p.files_processed} doc(s) from Categories 2–5`)
            : "";
          const linesAdded = Number(p.bank_lines_added || 0);
          const linesSkipped = Number(p.bank_lines_skipped || 0);
          const postedCnt = Number(p.auto_posted_count || 0);
          const summaryLine = (linesAdded === 0 && linesSkipped > 0 && postedCnt === 0)
            ? L(
                `✅ 後台自動處理完成！我已解析 ${p.bank_pdfs_processed || 0} 份本年度月結單（系統內已有 ${linesSkipped} 筆銀行流水並已完成入賬對賬，無需重複匯入）${docDoneNote}${skipDoneNote}。`,
                `✅ Background auto-processing complete! Parsed ${p.bank_pdfs_processed || 0} in-FY PDF(s) (${linesSkipped} bank line(s) already imported & reconciled — no duplicates added)${docDoneNote}${skipDoneNote}.`
              )
            : L(
                `✅ 後台自動處理完成！我已解析 ${p.bank_pdfs_processed || 0} 份本年度月結單、新匯入 ${linesAdded} 筆銀行流水${linesSkipped > 0 ? `（另略過 ${linesSkipped} 筆已存在流水）` : ""}、自動入賬及對賬了 ${postedCnt} 筆交易${p.flagged_count ? `（其中 ${p.flagged_count} 筆已標記 [待核實]）` : ""}${docDoneNote}${skipDoneNote}。`,
                `✅ Background auto-processing complete! Parsed ${p.bank_pdfs_processed || 0} in-FY PDF(s), imported ${linesAdded} bank line(s)${linesSkipped > 0 ? ` (${linesSkipped} existing skipped)` : ""}, and auto-booked ${postedCnt} transaction(s)${p.flagged_count ? ` (${p.flagged_count} flagged [待核實])` : ""}${docDoneNote}${skipDoneNote}.`
              );
          const bankStepComplete = m.missingMonths.length === 0;
          const nextLine = m.stage4Done
            ? L("🎉 資產負債表已借貸平衡且銀行結餘 0.00 差異！您可以直接下載初版審計報告：", "🎉 Balance Sheet is balanced & Bank tied out (0.00 variance)! Your Draft Audit Report is ready:")
            : nextStepAfter !== null && nextStepAfter < GUIDED_STEPS.length
              ? (bankStepComplete
                  ? L(`✅ 步驟 1（銀行月結單）已全部齊全！請點擊下方進入「${GUIDED_STEPS[nextStepAfter].short_tc}」：`, `✅ Step 1 (Bank Statements) complete! Continue to "${GUIDED_STEPS[nextStepAfter].short_en}" below:`)
                  : L(`銀行月結單尚欠 ${m.missingMonths.length} 個月（如 ${m.missingMonths.slice(0, 3).join("、")}${m.missingMonths.length > 3 ? " 等" : ""}），請先補齊後再進入下一步：`, `${m.missingMonths.length} bank month(s) still missing (e.g. ${m.missingMonths.slice(0, 3).join(", ")}) — please upload them before moving to Step 2:`))
              : m.openQueries > 0
                ? L(`目前還有 ${m.openQueries} 項待確認查詢，您可以點擊「💬 在對話中確認查詢」逐項回覆我，或先下載初版審計報告預覽：`, `There are ${m.openQueries} item(s) to clarify in chat, or you can preview the draft audit report below:`)
                : L("您可以繼續補交其餘檔案，或立即下載目前的初版審計報告：", "You can upload any remaining files or download the current draft audit report:");

          const bankNextBtn = nextStepAfter !== null && nextStepAfter < GUIDED_STEPS.length
            ? (bankStepComplete
                ? `<button type="button" class="btn small primary" data-con-go-step="${nextStepAfter}">${esc(L(`繼續下一步：${GUIDED_STEPS[nextStepAfter].short_tc} →`, `Next: ${GUIDED_STEPS[nextStepAfter].short_en} →`))}</button>`
                : `<button type="button" class="btn small primary" data-con-guided-upload="bank_cash" data-con-next-after="${nextStepAfter}">${esc(L("📎 補交欠缺月結單", "📎 Upload Missing Bank Months"))}</button>`)
            : "";

          bubble.innerHTML = `
            <div>${esc(summaryLine)}</div>
            <div style="margin-top:6px">${esc(nextLine)}</div>
            <div class="jb-con-acts">
              ${bankNextBtn}
              <button type="button" class="btn small" data-con-action="upload">${esc(L("📎 補交欠缺文件", "📎 Upload Missing Docs"))}</button>
              <button type="button" class="btn small" data-con-jump="document_register">${esc(L("📋 文件登記冊", "📋 Doc Register"))}</button>
              <a class="btn small ${bankNextBtn ? "" : "primary"}" href="${esc(m.docxHref)}" download>${esc(L("📄 下載初版審計報告 (.docx)", "📄 Draft Audit (.docx)"))}</a>
              <a class="btn small" href="${esc(m.pdfHref)}" target="_blank" rel="noopener">${esc(L("📑 法定報表 & BIR51 (.pdf)", "📑 StatPack (.pdf)"))}</a>
              ${m.openQueries > 0 ? `<button type="button" class="btn small" data-con-action="ask-ai">${esc(L(`💬 在對話中確認查詢 (${m.openQueries})`, `💬 Resolve Queries (${m.openQueries})`))}</button>` : ""}
              ${m.openQueries > 0 ? `<a class="btn small" href="${esc(m.xlsxHref)}" download>${esc(L("📊 查詢清單 (.xlsx)", "📊 Queries (.xlsx)"))}</a>` : ""}
            </div>
          `;
          wireFeedActions(aiTurn);
          if (typeof showNotice === "function") showNotice(summaryLine, true);
        } catch (e) {
          bubble.innerHTML = `<span class="bad">${esc(e.message || String(e))}</span>`;
        }
      };

      setTimeout(poll, 500);
    };

    const runAutoProcessFlow = async () => {
      appendTurn("user", esc(L("請幫我一鍵自動處理並生成報表", "Please run one-click auto-processing")));
      const aiTurn = appendTurn("ai", `<span class="jb-con-dots"><span></span><span></span><span></span></span> ${esc(L("好的！正在建立後台批量處理任務…", "Starting background batch job…"))}`);
      try {
        const r = await fetch("/books/batch-jobs", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ client, bank_account: "1010", section_filter: "current" }),
        });
        const rawTxt = await r.text();
        let d;
        try { d = JSON.parse(rawTxt); } catch {
          throw new Error(rawTxt.slice(0, 140) || `HTTP ${r.status}`);
        }
        if (!r.ok || !d.job) throw new Error(d.error || "Could not queue background job");
        window.dispatchEvent(new CustomEvent("jb-batch-job-started", { detail: { job: d.job } }));
        watchBatchJob(d.job, aiTurn);
      } catch (e) {
        aiTurn.querySelector(".jb-con-bubble").innerHTML = `<span class="bad">${esc(e.message || String(e))}</span>`;
      }
    };

    const runBucketAnalyzeFlow = async (bucketKey, bucketLabel, { silentUserTurn = false, nextStepAfter = null } = {}) => {
      if (!bucketKey) return;
      if (!silentUserTurn) {
        appendTurn("user", esc(L(`✨ 請單獨幫我 AI 分析「${bucketLabel}」`, `✨ Please run AI analysis for "${bucketLabel}"`)));
      }
      const aiTurn = appendTurn("ai", `<span class="jb-con-dots"><span></span><span></span><span></span></span> ${esc(L(`好的！正在自動識別及分析「${bucketLabel}」並建立系統記錄…`, `Extracting & analysing "${bucketLabel}" and creating records…`))}`);
      try {
        const r = await fetch("/books/batch-jobs", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ client, kind: "bucket_analyze", bucket_key: bucketKey, bank_account: "1010", section_filter: "current" }),
        });
        const rawTxt = await r.text();
        let d;
        try { d = JSON.parse(rawTxt); } catch {
          throw new Error(rawTxt.slice(0, 140) || `HTTP ${r.status}`);
        }
        if (!r.ok || !d.job) throw new Error(d.error || "Could not queue category analysis");
        window.dispatchEvent(new CustomEvent("jb-batch-job-started", { detail: { job: d.job } }));
        watchBatchJob(d.job, aiTurn, { nextStepAfter });
      } catch (e) {
        aiTurn.querySelector(".jb-con-bubble").innerHTML = `<span class="bad">${esc(e.message || String(e))}</span>`;
      }
    };

    const askAiFlow = () => {
      const m = computeMetrics(state);
      const pbc = state.pbc;
      const askPrompt = !m.stage1Done
        ? L(`請幫我檢查 ${pbc.client_name}（${pbc.fy_end} 年度）還欠哪些審計資料和銀行月結單，並逐項引導我補交。`, `Check missing PBC documents and bank months for ${pbc.client_name} (FY ${pbc.fy_end}) and guide me step-by-step.`)
        : m.openQueries > 0
          ? L(`請列出 ${pbc.client_name} 目前需要我確認的 ${m.openQueries} 項客戶查詢及待核實交易，我直接在此回覆您以便更新入賬。`, `List the ${m.openQueries} open client queries for ${pbc.client_name} so I can answer them right here.`)
          : L(`請為我總結 ${pbc.client_name}（${m.period.from} 至 ${m.period.to}）的財務報表重點、BIR51 應繳利得稅及審計報告下載連結。`, `Summarize ${pbc.client_name}'s financial statements, BIR51 profits tax, and draft audit report links.`);
      if (typeof onAskAi === "function") onAskAi(askPrompt);
    };

    const nextStepFlow = async () => {
      appendTurn("user", esc(L("下一步：請檢查文件是否齊全", "Next: Please check if all required docs are uploaded")));
      const reviewTurn = appendTurn("ai", `<span class="jb-con-dots"><span></span><span></span><span></span></span> ${esc(L("正在核對您已上載的 5 大類審計文件…", "Reviewing your uploaded audit documents…"))}`);
      try {
        state = await fetchConciergeState(client);
        const m = computeMetrics(state);
        paintHeaderAndStepper(m);
        if (!m.allRequiredUploaded) {
          const unUpNames = m.unUploadedBuckets.map((b) => (isTc() ? b.title_tc.replace(/^\d+\.\s*/, "").replace(/\s*\([^)]*\)$/, "") : b.title_en.replace(/^\d+\.\s*/, ""))).join("、");
          const moNote = m.missingMonths.length
            ? L(`（另提醒：銀行月結單尚欠 ${m.missingMonths.length} 個月，如 ${m.missingMonths.slice(0, 3).join("、")}${m.missingMonths.length > 3 ? " 等" : ""}）`, ` (Note: ${m.missingMonths.length} bank months still missing, e.g. ${m.missingMonths.slice(0, 3).join(", ")})`)
            : "";
          reviewTurn.querySelector(".jb-con-bubble").innerHTML = `
            <div>${esc(L(
              `經核對，目前尚欠以下必備文件類別：${unUpNames}${moNote}。請先補齊所有必備文件，齊全後再點擊「下一步 →」，即可進入「🚀 一鍵自動處理」！`,
              `After reviewing your folder, required categories are still missing: ${unUpNames}${moNote}. Please upload all required documents first, then click "Next →" to unlock "🚀 One-Click Auto-Process"!`
            ))}</div>
            ${renderChipsHtml(m.buckets, m.missingMonths)}
            <div class="jb-con-acts">
              <button type="button" class="btn small primary" data-con-action="upload">${esc(L("📎 補交欠缺文件", "📎 Upload Missing Docs"))}</button>
              <button type="button" class="btn small" data-con-action="next">${esc(L("🔄 重新檢查", "🔄 Re-check"))}</button>
            </div>
          `;
        } else {
          const moNote = m.missingMonths.length
            ? L(`（註：銀行月結單尚有 ${m.missingMonths.length} 個月未齊，處理後仍可隨時補交）`, ` (Note: ${m.missingMonths.length} bank months not yet detected — you can upload them anytime)`)
            : "";
          reviewTurn.querySelector(".jb-con-bubble").innerHTML = `
            <div>${esc(L(
              `✅ 核對完成！全部 5 大必備審計文件類別均已上載齊全${moNote}。請點擊下方「🚀 一鍵自動處理」，我就會幫您解析銀行月結單、自動對賬入數並分析各類文件！`,
              `✅ Review passed! All 5 required audit document categories have been uploaded${moNote}. Click "🚀 One-Click Auto-Process" below to parse bank statements, auto-book transactions, and analyse all uploaded documents!`
            ))}</div>
            ${renderChipsHtml(m.buckets, m.missingMonths)}
            ${renderOutstandingBox(m)}
            <div class="jb-con-acts">
              <button type="button" class="btn small primary" data-con-action="auto-run">${esc(L("🚀 一鍵自動處理", "🚀 One-Click Auto-Process"))}</button>
              <button type="button" class="btn small" data-con-action="upload">${esc(L("📎 補充其他文件", "📎 Upload More"))}</button>
            </div>
          `;
        }
        wireFeedActions(reviewTurn);
      } catch (e) {
        reviewTurn.querySelector(".jb-con-bubble").innerHTML = `<span class="bad">${esc(e.message || String(e))}</span>`;
      }
    };

    const promptGuidedStep = (idx, { isInitial = false } = {}) => {
      const m = computeMetrics(state);
      activeGuidedIdx = Math.max(0, Math.min(GUIDED_STEPS.length - 1, idx));
      paintHeaderAndStepper(m);
      const gs = GUIDED_STEPS[activeGuidedIdx];
      const b = (m.buckets || []).find((x) => x.key === gs.key) || { file_count: 0, status: "missing" };
      const cnt = Number(b.file_count || 0);
      const nextIdx = activeGuidedIdx + 1;
      const stepStatus = cnt > 0
        ? L(`目前已存檔 ${cnt} 份本年度文件${gs.key === "bank_cash" && m.missingMonths.length ? `（尚欠 ${m.missingMonths.length} 個月）` : " ✅"}`, `${cnt} in-FY file(s) uploaded${gs.key === "bank_cash" && m.missingMonths.length ? ` (${m.missingMonths.length} mo missing)` : " ✅"}`)
        : L("目前尚未上載此類別文件", "No files uploaded for this step yet");

      const introLine = isInitial
        ? `<div>${esc(L(`您好！我是您的 AI 審計管家 😊 我會一步一步帶您完成 ${state.pbc.client_name}（${state.pbc.fy_start} 至 ${state.pbc.fy_end}）的審計資料收集與入賬。`, `Hi! I'm your AI Audit Concierge 😊 I'll guide you step-by-step through ${state.pbc.client_name}'s (${state.pbc.fy_start}–${state.pbc.fy_end}) audit.`))}</div>`
        : "";

      const inFyBucketFiles = (b.files || []).filter((f) => !f.out_of_fy);
      const unanalysedCount = gs.key === "bank_cash"
        ? 0
        : inFyBucketFiles.filter((f) => !f.review_status || f.review_status === "unanalysed").length;
      const isStepDone = gs.key === "bank_cash"
        ? (cnt > 0 && m.missingMonths.length === 0)
        : (cnt > 0 && unanalysedCount === 0);

      const html = `
        <div>${esc(L(gs.prompt_tc(state.pbc), gs.prompt_en(state.pbc)))}</div>
        <div class="jb-con-acts">
          <button type="button" class="btn small primary" data-con-guided-upload="${esc(gs.key)}" data-con-next-after="${nextIdx}">${esc(L(`📎 上載${gs.title_tc.replace(/^\d+\.\s*/, "")}`, `📎 Upload ${gs.short_en.replace(/^\d+\.\s*/, "")}`))}</button>
          ${unanalysedCount > 0 ? `<button type="button" class="btn small" data-con-guided-analyze="${esc(gs.key)}" data-con-analyze-label="${esc(L(gs.title_tc, gs.title_en))}" data-con-next-after="${nextIdx}">${esc(L(`▶️ 繼續分析餘下 ${unanalysedCount} 份檔案`, `▶️ Resume ${unanalysedCount} Remaining`))}</button>` : ""}
          ${isStepDone ? (nextIdx < GUIDED_STEPS.length
            ? `<button type="button" class="btn small" data-con-go-step="${nextIdx}">${esc(L(`下一步 (${nextIdx + 1}/5) →`, `Next (${nextIdx + 1}/5) →`))}</button>`
            : `<button type="button" class="btn small" data-con-action="show-summary">${esc(L("完成並檢視報告 →", "Finish & View Report →"))}</button>`) : ""}
        </div>
      `;
      const turn = appendTurn("ai", html);
      wireFeedActions(turn);
    };

    const showFullOverviewTurn = () => {
      const m = computeMetrics(state);
      const html = `
        <div>${esc(L(`以下為 ${state.pbc.client_name}（${m.period.from} 至 ${m.period.to}）的全部 5 大類審計清單與待辦進度：`, `Here is the full 5-category audit checklist & status for ${state.pbc.client_name} (${m.period.from}–${m.period.to}):`))}</div>
        ${renderChipsHtml(m.buckets, m.missingMonths)}
        ${renderOutstandingBox(m)}
        <div class="jb-con-acts">
          ${m.allRequiredUploaded ? `<button type="button" class="btn small primary" data-con-action="auto-run">${esc(L("🚀 一鍵自動處理", "🚀 One-Click Auto-Process"))}</button>` : `<button type="button" class="btn small primary" data-con-action="upload">${esc(L("📎 上載文件", "📎 Upload Docs"))}</button>`}
          <a class="btn small" href="${esc(m.docxHref)}" download>${esc(L("📄 初版審計報告 (.docx)", "📄 Draft Audit (.docx)"))}</a>
          <a class="btn small" href="${esc(m.pdfHref)}" target="_blank" rel="noopener">${esc(L("📑 法定報表 & BIR51 (.pdf)", "📑 StatPack (.pdf)"))}</a>
        </div>
      `;
      const turn = appendTurn("ai", html);
      wireFeedActions(turn);
    };

    const wireFeedActions = (scope) => {
      scope.querySelectorAll('[data-con-action="upload"]').forEach((b) => { b.onclick = () => openUploadFlow("auto"); });
      scope.querySelectorAll('[data-con-action="next"]').forEach((b) => { b.onclick = nextStepFlow; });
      scope.querySelectorAll('[data-con-action="auto-run"]').forEach((b) => { b.onclick = runAutoProcessFlow; });
      scope.querySelectorAll('[data-con-action="ask-ai"]').forEach((b) => { b.onclick = askAiFlow; });
      scope.querySelectorAll('[data-con-action="show-overview"]').forEach((b) => { b.onclick = showFullOverviewTurn; });
      scope.querySelectorAll('[data-con-action="show-summary"]').forEach((b) => { b.onclick = showFullOverviewTurn; });
      scope.querySelectorAll('[data-con-go-step]').forEach((b) => { b.onclick = () => promptGuidedStep(Number(b.dataset.conGoStep)); });
      scope.querySelectorAll('[data-con-guided-upload]').forEach((b) => {
        b.onclick = () => openUploadFlow(b.dataset.conGuidedUpload, {
          autoAnalyzeBucket: b.dataset.conGuidedUpload,
          nextStepAfter: Number(b.dataset.conNextAfter),
        });
      });
      scope.querySelectorAll('[data-con-guided-analyze]').forEach((b) => {
        b.onclick = () => runBucketAnalyzeFlow(b.dataset.conGuidedAnalyze, b.dataset.conAnalyzeLabel || b.dataset.conGuidedAnalyze, {
          nextStepAfter: Number(b.dataset.conNextAfter),
        });
      });
      scope.querySelectorAll('[data-con-open-bucket]').forEach((b) => { b.onclick = () => openUploadFlow(b.dataset.conOpenBucket); });
      scope.querySelectorAll('[data-con-analyze-bucket]').forEach((b) => {
        b.onclick = () => runBucketAnalyzeFlow(b.dataset.conAnalyzeBucket, b.dataset.conAnalyzeLabel || b.dataset.conAnalyzeBucket);
      });
      scope.querySelectorAll('[data-con-jump]').forEach((b) => {
        b.onclick = () => { if (typeof selectTab === "function") selectTab(b.dataset.conJump); };
      });
    };

    // Initial turn: if Pre-FS is already all-clear, show Final Audit Report Ready; otherwise start Step-by-Step Guided Flow at first incomplete step!
    if (m0.stage4Done) {
      const firstTurnHtml = `
        <div>${esc(L(`您好！好消息 🎉 ${state.pbc.client_name}（${m0.period.from} 至 ${m0.period.to}）的所有必備資料、13 個月銀行連續性及報表核對已全部通過（0.00 差異）！`, `Hi! Great news 🎉 All required PBC docs, 13-month bank continuity, and Pre-FS checks for ${state.pbc.client_name} (${m0.period.from}–${m0.period.to}) have passed (0.00 variance)!`))}</div>
        <div style="margin-top:6px">${esc(L("您可以直接下載初版審計報告 (.docx / .pdf)，或點擊上方步驟按鈕補充任何類別的文件：", "You can download your Draft Audit Report (.docx / .pdf) directly below, or click any step above to add/re-analyse documents:"))}</div>
        ${renderChipsHtml(m0.buckets, m0.missingMonths)}
        ${renderOutstandingBox(m0)}
        <div class="jb-con-acts">
          <a class="btn small primary" href="${esc(m0.docxHref)}" download>${esc(L("📄 下載初版審計報告 (.docx)", "📄 Draft Audit (.docx)"))}</a>
          <a class="btn small" href="${esc(m0.pdfHref)}" target="_blank" rel="noopener">${esc(L("📑 法定報表 & BIR51 (.pdf)", "📑 StatPack (.pdf)"))}</a>
          ${m0.openQueries > 0 ? `<button type="button" class="btn small" data-con-action="ask-ai">${esc(L(`💬 在對話中確認查詢 (${m0.openQueries})`, `💬 Resolve Queries (${m0.openQueries})`))}</button>` : ""}
          <button type="button" class="btn small" data-con-go-step="0">${esc(L("🔁 逐步檢視 / 補交", "🔁 Step-by-Step Mode"))}</button>
        </div>
      `;
      const firstTurn = appendTurn("ai", firstTurnHtml);
      wireFeedActions(firstTurn);
    } else {
      // 1) Greeting as its own message bubble
      appendTurn("ai", `<div>${esc(L(`您好！我是您的 AI 審計管家 😊 我會一步一步帶您完成 ${state.pbc.client_name}（${state.pbc.fy_start} 至 ${state.pbc.fy_end}）的審計資料收集與入賬。`, `Hi! I'm your AI Audit Concierge 😊 I'll guide you step-by-step through ${state.pbc.client_name}'s (${state.pbc.fy_start}–${state.pbc.fy_end}) audit.`))}</div>`);

      const firstIncomplete = GUIDED_STEPS.findIndex((gs) => {
        const b = (m0.buckets || []).find((x) => x.key === gs.key);
        const cnt = Number(b?.file_count || 0);
        if (cnt === 0) return true;
        if (gs.key === "bank_cash" && m0.missingMonths.length > 0) return true;
        const inFy = (b?.files || []).filter((f) => !f.out_of_fy);
        if (gs.key !== "bank_cash" && inFy.some((f) => !f.review_status || f.review_status === "unanalysed")) return true;
        return false;
      });
      const targetIdx = firstIncomplete >= 0 ? firstIncomplete : GUIDED_STEPS.length - 1;

      // 2) Show each already-completed step as its own green-tick message bubble
      for (let i = 0; i < targetIdx; i++) {
        const gs = GUIDED_STEPS[i];
        const b = (m0.buckets || []).find((x) => x.key === gs.key) || {};
        const cnt = Number(b.file_count || 0);
        const stepTitle = isTc() ? gs.title_tc.replace(/^\d+\.\s*/, "") : gs.title_en.replace(/^\d+\.\s*/, "");
        const doneTurn = appendTurn("ai", `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <span style="color:#15803d;font-weight:600;">✅ ${esc(L(`步驟 ${i + 1} / 5 — ${stepTitle}（已完成 · ${cnt} 份本年度文件）`, `Step ${i + 1} / 5 — ${stepTitle} (Completed · ${cnt} in-FY file(s))`))}</span>
            <button type="button" class="btn small" data-con-open-bucket="${esc(gs.key)}">${esc(L("檢視 / 補交", "View / Add"))}</button>
          </div>
        `);
        wireFeedActions(doneTurn);
      }

      // 3) Show the current active step as its own new message bubble
      promptGuidedStep(targetIdx);
    }

    // Auto-resume any currently running background batch job for this client
    try {
      const jr = await fetch("/books/batch-jobs?client=" + encodeURIComponent(client) + "&limit=3").then((r) => r.json());
      const activeJob = (jr.jobs || []).find((j) => j.status === "queued" || j.status === "running");
      if (activeJob) {
        const resumeTurn = appendTurn("ai", "");
        watchBatchJob(activeJob, resumeTurn);
      }
    } catch {}
  }

  window.jbMountAuditConcierge = mountAuditConcierge;
})();
