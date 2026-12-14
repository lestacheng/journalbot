/* Home Chat "AI Audit Concierge (AI 審計管家)" widget:
 * Lets a boss or SME client upload missing PBC docs, trigger one-click bank import & auto-bookkeeping,
 * chat with JournalBot to resolve [待核實] queries, and download the Draft Audit Report (.docx / .pdf)
 * all from the single Home Chat screen without hunting across modules.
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
      .jb-con-card { width: 100%; margin-top: 16px; background: var(--card, #fff); border: 1px solid var(--border, #e5e7eb); border-radius: 16px; padding: 16px 18px; box-shadow: 0 4px 18px rgba(15,23,42,.04); text-align: left; }
      .jb-con-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
      .jb-con-title { font-size: 14.5px; font-weight: 700; display: flex; align-items: center; gap: 8px; }
      .jb-con-stepper { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; margin-bottom: 12px; }
      @media (max-width: 680px) { .jb-con-stepper { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      .jb-con-step { padding: 7px 8px; border-radius: 10px; border: 1px solid var(--border, #e5e7eb); background: var(--bg-subtle, #f8fafc); font-size: 11.5px; font-weight: 600; display: flex; align-items: center; gap: 6px; color: var(--muted, #64748b); }
      .jb-con-step.done { border-color: #86efac; background: #f0fdf4; color: #15803d; }
      .jb-con-step.active { border-color: #93c5fd; background: #eff6ff; color: #1d4ed8; }
      .jb-con-msg { padding: 11px 14px; border-radius: 12px; background: var(--bg-subtle, #f8fafc); border-left: 3px solid var(--accent, #2563eb); font-size: 13px; line-height: 1.55; margin-bottom: 12px; color: var(--fg, #0f172a); }
      .jb-con-buckets { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
      .jb-con-chip { font-size: 11.5px; font-weight: 600; padding: 3px 9px; border-radius: 999px; display: inline-flex; align-items: center; gap: 4px; }
      .jb-con-chip.ok { background: #dcfce7; color: #15803d; }
      .jb-con-chip.warn { background: #fef3c7; color: #b45309; }
      .jb-con-chip.bad { background: #fee2e2; color: #b91c1c; }
      .jb-con-acts { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
      .jb-con-status { font-size: 12px; color: var(--muted, #64748b); margin-top: 8px; }
    `;
    document.head.appendChild(st);
  }

  async function mountAuditConcierge({ container, client, onAskAi }) {
    if (!container || !client) return;
    ensureConciergeStyles();
    container.innerHTML = `<div class="jb-con-card"><div class="jb-con-status">${esc(L("正在為您檢查審計資料進度…", "Checking audit readiness…"))}</div></div>`;

    let pbc, queries, pack;
    try {
      const lang = isTc() ? "tc" : "en";
      const [r1, r2, r3] = await Promise.all([
        fetch("/books/pbc-checklist?client=" + encodeURIComponent(client)).then((r) => r.json()),
        fetch("/books/client-queries?client=" + encodeURIComponent(client) + "&lang=" + lang).then((r) => r.json()),
        fetch("/books/hk-statpack?client=" + encodeURIComponent(client)).then((r) => r.json()),
      ]);
      pbc = r1;
      queries = r2;
      pack = r3;
    } catch (e) {
      container.innerHTML = `<div class="jb-con-card"><div class="bad" style="font-size:13px">${esc(e.message || String(e))}</div></div>`;
      return;
    }

    const buckets = pbc.buckets || [];
    const missingBuckets = buckets.filter((b) => b.status === "missing" || b.status === "uploaded" || b.status === "partial");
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

    const steps = [
      { label: L("① 收集資料", "1. Collect PBC"), done: stage1Done },
      { label: L("② 自動入賬", "2. Auto-Book"), done: stage2Done },
      { label: L("③ 確認查詢", "3. Queries"), done: stage3Done },
      { label: L("④ 報表核對", "4. Tie-Out"), done: stage4Done },
      { label: L("⑤ 審計報告", "5. Audit Pack"), done: stage4Done && stage5Ready },
    ];
    const firstPendingIdx = steps.findIndex((s) => !s.done);

    // Friendly customer-service message telling the boss exactly what is needed next
    let assistantMsg = "";
    if (!stage1Done) {
      const missNames = missingBuckets.map((b) => (isTc() ? b.title_tc.replace(/^\d+\.\s*/, "") : b.title_en.replace(/^\d+\.\s*/, ""))).join("、");
      const moText = missingMonths.length
        ? L(`（尚欠 ${missingMonths.length} 個月銀行月結單，如 ${missingMonths.slice(0, 3).join("、")}${missingMonths.length > 3 ? " 等" : ""}）`, ` (${missingMonths.length} missing bank months, e.g. ${missingMonths.slice(0, 3).join(", ")})`)
        : "";
      assistantMsg = L(
        `您好！我是您的 AI 審計管家，現正為 ${pbc.client_name} 準備 ${pbc.fy_start} 至 ${pbc.fy_end} 審計報告。目前尚欠／待核實：${missNames || "部分銀行月結單"}${moText}。請直接點擊「上載文件」交給我，完成後點擊「一鍵自動處理」即可！`,
        `Hello! I'm preparing the ${pbc.fy_start}–${pbc.fy_end} audit pack for ${pbc.client_name}. Still needed: ${missNames || "bank statements"}${moText}. Upload your files right here and click "Auto-Process" when ready!`
      );
    } else if (!stage2Done) {
      assistantMsg = L(
        `太好了！${pbc.client_name} 的必備資料及 13 個月銀行月結單已收齊。請點擊「一鍵自動匯入及入賬」，我會自動為您完成銀行對賬及預設入數。`,
        `Great! All required PBC documents and 13 months of bank statements for ${pbc.client_name} are ready. Click "One-Click Auto-Import & Book" to book them automatically.`
      );
    } else if (openQueries > 0 && !stage4Done) {
      assistantMsg = L(
        `資料及銀行入賬已就緒！目前有 ${openQueries} 項交易／單據需要與您確認（例如未明款項或異常提示）。您可以直接點擊「在對話中確認查詢」逐項回覆我，或下載初版審計報告預覽。`,
        `Documents and bank bookkeeping are in place! There are ${openQueries} item(s) to clarify. Click "Resolve Queries in Chat" to answer them conversationally, or preview the draft audit report.`
      );
    } else {
      assistantMsg = L(
        `🎉 全部核心核對已通過（資產負債表平衡、銀行結餘吻合 0.00 差異）！${pbc.client_name} 的初版審計報告 (.docx) 及 BIR51 利得稅套件 (.pdf) 已準備好，點擊下方按鈕即可直接下載。`,
        `🎉 All core checks passed (Balance Sheet balanced & Bank tied out with 0.00 variance)! Your Draft Audit Report (.docx) and BIR51 Tax Pack (.pdf) for ${pbc.client_name} are ready to download below.`
      );
    }

    const docxHref = "/books/hk-statpack/docx?" + new URLSearchParams({ client, from: period.from, to: period.to }).toString();
    const pdfHref = "/books/hk-statpack/pdf?" + new URLSearchParams({ client, from: period.from, to: period.to }).toString();
    const xlsxHref = "/books/client-queries/xlsx?" + new URLSearchParams({ client, lang: isTc() ? "tc" : "en" }).toString();

    const askPrompt = !stage1Done
      ? L(`請幫我檢查 ${pbc.client_name}（${pbc.fy_end} 年度）還欠哪些審計資料和銀行月結單，並逐項引導我補交。`, `Check missing PBC documents and bank months for ${pbc.client_name} (FY ${pbc.fy_end}) and guide me step-by-step.`)
      : openQueries > 0
        ? L(`請列出 ${pbc.client_name} 目前需要我確認的 ${openQueries} 項客戶查詢及待核實交易，我直接在此回覆您以便更新入賬。`, `List the ${openQueries} open client queries for ${pbc.client_name} so I can answer them right here.`)
        : L(`請為我總結 ${pbc.client_name}（${period.from} 至 ${period.to}）的財務報表重點、BIR51 應繳利得稅及審計報告下載連結。`, `Summarize ${pbc.client_name}'s financial statements, BIR51 profits tax, and draft audit report links.`);

    container.innerHTML = `
      <div class="jb-con-card">
        <div class="jb-con-head">
          <div class="jb-con-title">
            <span>🤖 ${esc(L("AI 審計管家", "AI Audit Concierge"))}</span>
            <span class="ios-badge">${esc(pbc.client_name)} · FY ${esc(pbc.fy_end)}</span>
          </div>
          <span class="jb-con-chip ${pbc.readiness_pct === 100 ? "ok" : "warn"}">${esc(L(`完成度 ${pbc.readiness_pct}%`, `${pbc.readiness_pct}% Ready`))}</span>
        </div>

        <div class="jb-con-stepper">
          ${steps.map((s, i) => `<div class="jb-con-step ${s.done ? "done" : i === firstPendingIdx ? "active" : ""}">${s.done ? "✓" : "•"} ${esc(s.label)}</div>`).join("")}
        </div>

        <div class="jb-con-msg">${esc(assistantMsg)}</div>

        <div class="jb-con-buckets">
          ${buckets.map((b) => {
            const cls = b.status === "verified" || b.status === "waived" ? "ok" : (b.status === "uploaded" || b.status === "partial") ? "warn" : "bad";
            const icon = cls === "ok" ? "✓" : cls === "warn" ? "!" : "×";
            const shortTitle = (isTc() ? b.title_tc : b.title_en).replace(/^\d+\.\s*/, "").replace(/\s*\([^)]*\)$/, "");
            return `<span class="jb-con-chip ${cls}">${icon} ${esc(shortTitle)}</span>`;
          }).join("")}
        </div>

        <div class="jb-con-acts">
          <label class="btn small primary" style="cursor:pointer;margin:0">
            ${esc(L("📎 上載文件 (PDF/圖片)", "📎 Upload Docs"))}
            <input type="file" id="jbConUploadInput" multiple accept=".pdf,.png,.jpg,.jpeg,.xlsx,.csv" hidden>
          </label>
          <button type="button" class="btn small" id="jbConAutoRunBtn">${esc(L("🚀 一鍵自動匯入及入賬", "🚀 Auto-Import & Book"))}</button>
          <button type="button" class="btn small" id="jbConAskAiBtn">${esc(openQueries > 0 ? L(`💬 在對話中確認查詢 (${openQueries})`, `💬 Resolve Queries (${openQueries})`) : L("💬 讓 AI 逐步引導我", "💬 Guide Me in Chat"))}</button>
          <a class="btn small" href="${esc(docxHref)}" download>${esc(L("📄 初版審計報告 (.docx)", "📄 Draft Audit (.docx)"))}</a>
          <a class="btn small" href="${esc(pdfHref)}" target="_blank" rel="noopener">${esc(L("📑 法定報表 & BIR51 (.pdf)", "📑 StatPack (.pdf)"))}</a>
          ${openQueries > 0 ? `<a class="btn small" href="${esc(xlsxHref)}" download>${esc(L("📊 查詢清單 (.xlsx)", "📊 Queries (.xlsx)"))}</a>` : ""}
        </div>
        <div class="jb-con-status" id="jbConStatus"></div>
      </div>
    `;

    const statusEl = container.querySelector("#jbConStatus");

    // 1. Direct Multi-File Upload straight from Home Chat
    container.querySelector("#jbConUploadInput")?.addEventListener("change", async (ev) => {
      const files = [...(ev.target.files || [])];
      if (!files.length) return;
      statusEl.textContent = L(`正在上載 ${files.length} 份檔案並自動核對 PBC 清單…`, `Uploading ${files.length} file(s) and updating PBC checklist…`);
      try {
        for (const f of files) {
          const r = await fetch("/books/files?client=" + encodeURIComponent(client) + "&name=" + encodeURIComponent(f.name), {
            method: "POST",
            headers: { "content-type": f.type || "application/octet-stream" },
            body: f,
          });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(d.error || `Upload failed: ${f.name}`);
        }
        await fetch("/books/pbc-checklist?client=" + encodeURIComponent(client) + "&rescan=1");
        if (typeof showNotice === "function") showNotice(L(`已成功上載 ${files.length} 份檔案並更新審計清單！`, `Uploaded ${files.length} file(s) and updated PBC checklist!`), true);
        mountAuditConcierge({ container, client, onAskAi });
      } catch (e) {
        statusEl.textContent = e.message || String(e);
      }
    });

    // 2. One-Click Pipeline: Batch Import Bank PDFs + Bulk Auto-Bookkeeping
    container.querySelector("#jbConAutoRunBtn")?.addEventListener("click", async () => {
      const btn = container.querySelector("#jbConAutoRunBtn");
      btn.disabled = true;
      statusEl.textContent = L("步驟 1/3：正在掃描並批量匯入銀行月結單 PDF…", "Step 1/3: Batch-importing bank statement PDFs…");
      try {
        const filesRes = await fetch("/books/files?client=" + encodeURIComponent(client)).then((r) => r.json());
        const allFiles = Array.isArray(filesRes) ? filesRes : (filesRes.files || []);
        const bankPdfs = allFiles.filter((f) => /\.pdf$/i.test(f.name || "") && /(hsbc|hang\s*seng|bochk|scb|dbs|airwallex|bank|statement|月結單|對帳單|^\d{4}[-_](0?[1-9]|1[0-2])\b)/i.test(f.name || ""));
        let addedLines = 0;
        if (bankPdfs.length) {
          const imp = await fetch("/books/bank-statement/batch-import", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ client, bank_account: "1010", file_ids: bankPdfs.map((f) => f.id), section_filter: "current" }),
          }).then((r) => r.json());
          addedLines = Number(imp.total_added || 0);
        }
        statusEl.textContent = L("步驟 2/3：正在套用銀行規則及預設規則自動入賬…", "Step 2/3: Running bulk auto-bookkeeping…");
        const prev = await fetch("/books/bank-statement/auto-post/preview", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ client, bank_account: "1010" }),
        }).then((r) => r.json());
        let postedCount = 0;
        if (prev.proposals && prev.proposals.length) {
          const ex = await fetch("/books/bank-statement/auto-post/execute", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ client, bank_account: "1010", items: prev.proposals }),
          }).then((r) => r.json());
          postedCount = Number(ex.posted_count || 0);
        }
        statusEl.textContent = L("步驟 3/3：正在更新審計進度與客戶查詢清單…", "Step 3/3: Refreshing audit progress…");
        if (typeof showNotice === "function") {
          showNotice(L(`自動處理完成：新匯入 ${addedLines} 筆銀行流水、自動入賬及對賬 ${postedCount} 筆！`, `Auto-processed: imported ${addedLines} line(s), auto-posted ${postedCount} line(s)!`), true);
        }
        mountAuditConcierge({ container, client, onAskAi });
      } catch (e) {
        statusEl.textContent = e.message || String(e);
        btn.disabled = false;
      }
    });

    // 3. Conversational AI Guidance (sends directly to JournalBot in a new thread!)
    container.querySelector("#jbConAskAiBtn")?.addEventListener("click", () => {
      if (typeof onAskAi === "function") onAskAi(askPrompt);
    });
  }

  window.jbMountAuditConcierge = mountAuditConcierge;
})();
