/* Dedicated Audit Workspace & 5-Stage Audit Modules:
 *   Overview: audit_overview
 *   Stage 1:  audit_banking   — Banking Statements (02_BANKING)
 *   Stage 2:  audit_prior_tax — Prior Audit & Tax (07_PRIOR_YEAR)
 *   Stage 3:  audit_personal  — Personal Docs (08_PERSONAL)
 *   Stage 4:  audit_loans     — Loans (02_LOAN)
 *   Stage 5:  audit_statutory — Statutory Docs (01_STATUTORY, integrates renderStatutoryDocsPage)
 */
(() => {
  const h = (s) => (typeof jbEsc === "function" ? jbEsc(s) : String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
  const isTc = () => typeof language === "undefined" || language !== "en";
  const L = (tc, en) => (isTc() ? tc : en);

  function fmtDateTime(raw, short = false) {
    if (!raw) return "—";
    const s = String(raw).trim();
    if (!s) return "—";
    // Treat timezone-less DB timestamps ("YYYY-MM-DD HH:MM:SS" or "YYYY-MM-DDTHH:MM:SS") as UTC
    const normalized = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(s) && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(s)
      ? s.replace(" ", "T") + "Z"
      : s;
    const d = new Date(normalized);
    if (Number.isNaN(d.getTime())) return s.slice(short ? 5 : 0, 16).replace("T", " ");
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Hong_Kong",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).formatToParts(d);
      const get = (t) => parts.find((p) => p.type === t)?.value || "";
      const hh = get("hour") === "24" ? "00" : get("hour");
      return short
        ? `${get("month")}-${get("day")} ${hh}:${get("minute")}`
        : `${get("year")}-${get("month")}-${get("day")} ${hh}:${get("minute")}`;
    } catch {
      const pad = (n) => String(n).padStart(2, "0");
      const base = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
      return short ? base.slice(5) : base;
    }
  }

  const AUDIT_STAGES = [
    {
      num: 1,
      tab: "audit_banking",
      bucket: "bank_cash",
      category: "02_BANKING",
      folderMatch: /02_銀行|bank\s*&\s*cash|banking/i,
      title_en: "Banking",
      title_tc: "銀行月結單",
      short_en: "Banking",
      short_tc: "銀行月結單",
      desc_en: "Collect 12+1 months of HKD/FX bank statements, verify opening-to-closing balance continuity, and import statement lines.",
      desc_tc: "收集全年 12+1 個月港幣/外幣銀行月結單、核對期初期末結餘連貫性，並匯入銀行流水。",
      checklist_en: [
        "12 months of bank statements for all active bank accounts",
        "1st post-year-end month statement (cut-off & subsequent receipts check)",
        "Time deposit advices & year-end bank confirmation letters",
      ],
      checklist_tc: [
        "所有活躍銀行賬戶全年 12 個月月結單",
        "年結日後第 1 個月月結單（截止日及期後收款核對）",
        "定期存款通知書及年結日銀行確認信",
      ],
    },
    {
      num: 2,
      tab: "audit_prior_tax",
      bucket: "prior_audit_tax",
      category: "07_PRIOR_YEAR",
      folderMatch: /05_上年度|prior\s*audit|prior\s*year/i,
      title_en: "Prior Audit & Tax",
      title_tc: "上年度審計及報稅",
      short_en: "Prior Audit & Tax",
      short_tc: "上年度審計及報稅",
      desc_en: "Upload prior-year audited financial statements, detailed trial balance, BIR51 profits tax return, and tax computation to lock opening balances and tax losses b/f.",
      desc_tc: "上載上年度經審計財務報表、詳細試算表、BIR51 利得稅報稅表及稅務計算表，以鎖定期初結餘及承前稅務虧損。",
      checklist_en: [
        "Prior-year signed Audited Financial Statements",
        "Prior-year Detailed Trial Balance & Audit Adjustments",
        "Profits Tax Return (BIR51) & Tax Computation (Loss b/f & Depreciation Allowances)",
        "Latest IRD Notice of Assessment / Statement of Loss",
      ],
      checklist_tc: [
        "上年度已簽署經審計財務報表",
        "上年度詳細試算表及審計調整分錄",
        "利得稅報稅表 (BIR51) 及稅務計算表（承前虧損及折舊免稅額）",
        "最新稅務局評稅通知書 / 虧損計算表",
      ],
    },
    {
      num: 3,
      tab: "audit_personal",
      bucket: "personal_docs",
      category: "08_PERSONAL",
      folderMatch: /06_個人|personal\s*doc/i,
      title_en: "Personal Docs",
      title_tc: "個人文件",
      short_en: "Personal Docs",
      short_tc: "個人文件",
      desc_en: "Manage director & shareholder KYC / identity documents, proof of address, and related-party declarations for AML and Cap. 622 disclosures.",
      desc_tc: "管理董事及股東 KYC 身份證明、住址證明及關聯方聲明，以符合反洗錢 (AML) 及《公司條例》披露要求。",
      checklist_en: [
        "HKID / Passport copies of all Directors & Ultimate Beneficial Owners (UBOs)",
        "Proof of residential address (issued within 3 months)",
        "Signed Director's Representation & Related-Party Declaration",
      ],
      checklist_tc: [
        "所有董事及最終實益擁有人 (UBO) 之香港身份證 / 護照副本",
        "最近 3 個月內簽發之住址證明",
        "已簽署董事聲明書及關聯方利益申報",
      ],
    },
    {
      num: 4,
      tab: "audit_loans",
      bucket: "loans",
      category: "02_LOAN",
      folderMatch: /02b_銀行貸款|loans?/i,
      title_en: "Loans",
      title_tc: "貸款文件",
      short_en: "Loans",
      short_tc: "貸款文件",
      desc_en: "Track bank loan facilities, 100% SME Financing Guarantee Scheme statements, director/shareholder loans, and principal vs. interest split schedules.",
      desc_tc: "管理銀行貸款合約、百分百擔保特惠貸款月結單、董事/股東往來貸款及本金與利息分拆表。",
      checklist_en: [
        "Bank loan facility letters & repayment schedules (current vs. non-current split)",
        "HK SME 100% Guarantee Loan monthly statements",
        "Director / Shareholder loan agreements & year-end balance confirmations",
        "Hire purchase / finance lease agreements (if any)",
      ],
      checklist_tc: [
        "銀行貸款授信函及還款時間表（流動與非流動負債分拆）",
        "中小企融資擔保計劃（百分百擔保）月結單",
        "董事 / 股東貸款協議及年結日餘額確認書",
        "租購 / 融資租賃合約（如適用）",
      ],
    },
    {
      num: 5,
      tab: "audit_statutory",
      bucket: "statutory",
      category: "01_STATUTORY",
      folderMatch: /01_法定|statutory/i,
      title_en: "Statutory Docs",
      title_tc: "法定公司文件",
      short_en: "Statutory Docs",
      short_tc: "法定公司文件",
      desc_en: "Maintain Business Registration (BR), Certificate of Incorporation (CI), Annual Return (NAR1), and Directors/Shareholders registers synced to the Audit Report.",
      desc_tc: "集中管理商業登記證 (BR)、公司註冊證書 (CI)、周年申報表 (NAR1) 及董事/股東名冊，並同步至審計報告。",
      checklist_en: [
        "Valid Business Registration Certificate (BR)",
        "Certificate of Incorporation (CI) & Articles of Association",
        "Latest Annual Return (NAR1) / ND2A / NSC1 filings",
      ],
      checklist_tc: [
        "有效商業登記證 (BR)",
        "公司註冊證書 (CI) 及組織章程細則",
        "最新周年申報表 (NAR1) / ND2A / NSC1 申報文件",
      ],
    },
  ];

  function ensureAuditStyles() {
    if (document.getElementById("jb-audit-styles")) return;
    const st = document.createElement("style");
    st.id = "jb-audit-styles";
    st.textContent = `
      .aud-stepper { display: flex; align-items: stretch; gap: 8px; flex-wrap: wrap; margin: 0 0 18px; }
      .aud-step-btn { flex: 1 1 135px; display: flex; align-items: center; gap: 9px; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--border, #e5e7eb); background: var(--card, #fff); color: var(--fg, #0f172a); cursor: pointer; text-align: left; font-family: inherit; transition: border-color .15s, background .15s, box-shadow .15s; }
      .aud-step-btn:hover { border-color: var(--accent, #2563eb); background: color-mix(in srgb, var(--accent, #2563eb) 3%, var(--card, #fff)); }
      .aud-step-btn.on { border-color: var(--accent, #2563eb); background: color-mix(in srgb, var(--accent, #2563eb) 8%, var(--card, #fff)); box-shadow: 0 2px 10px rgba(37, 99, 235, .10); }
      .aud-step-num { width: 24px; height: 24px; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; background: var(--bg-subtle, #eef2f6); color: var(--muted, #475569); flex-shrink: 0; }
      .aud-step-btn.on .aud-step-num { background: var(--accent, #2563eb); color: #fff; }
      .aud-step-btn.has-files .aud-step-num { background: #dcfce7; color: #15803d; }
      .aud-step-btn.on.has-files .aud-step-num { background: var(--accent, #2563eb); color: #fff; }
      .aud-step-meta { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 2px; }
      .aud-step-title { font-size: 12.5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .aud-step-sub { font-size: 11px; color: var(--muted, #64748b); }

      .aud-kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 18px; }
      @media (max-width: 960px) { .aud-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      .aud-kpi { background: var(--card, #fff); border: 1px solid var(--border, #e5e7eb); border-radius: 14px; padding: 14px 16px; display: flex; flex-direction: column; gap: 5px; }
      .aud-kpi-lbl { font-size: 12px; color: var(--muted, #64748b); font-weight: 500; }
      .aud-kpi-val { font-size: 22px; font-weight: 700; color: var(--fg, #0f172a); }
      .aud-kpi-sub { font-size: 11.5px; color: var(--muted, #64748b); }

      .aud-stage-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 14px; margin-bottom: 20px; }
      .aud-stage-card { background: var(--card, #fff); border: 1px solid var(--border, #e5e7eb); border-radius: 14px; padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; transition: border-color .15s, box-shadow .15s; }
      .aud-stage-card:hover { border-color: var(--accent, #2563eb); box-shadow: 0 4px 16px rgba(15, 23, 42, .06); }
      .aud-stage-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .aud-stage-badge { font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 999px; background: #eff6ff; color: #1d4ed8; }
      .aud-stage-status { font-size: 11.5px; font-weight: 600; padding: 3px 9px; border-radius: 999px; }
      .aud-stage-status.ok { background: #dcfce7; color: #15803d; }
      .aud-stage-status.warn { background: #fef3c7; color: #b45309; }
      .aud-stage-status.empty { background: #f1f5f9; color: #64748b; }
      .aud-stage-card h3 { margin: 0; font-size: 15.5px; font-weight: 700; }
      .aud-stage-card p { margin: 0; font-size: 12.5px; color: var(--muted, #64748b); line-height: 1.5; flex: 1; }
      .aud-stage-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-top: 8px; border-top: 1px solid var(--border, #e5e7eb); }

      .aud-drop { border: 2px dashed var(--border, #cbd5e1); border-radius: 14px; padding: 24px 18px; text-align: center; background: var(--bg-subtle, #f8fafc); transition: border-color .15s, background .15s; cursor: pointer; margin-bottom: 16px; }
      .aud-drop.over { border-color: var(--accent, #2563eb); background: #eff6ff; }
      .aud-drop-title { font-size: 14.5px; font-weight: 700; margin-bottom: 4px; }
      .aud-drop-sub { font-size: 12.5px; color: var(--muted, #64748b); margin-bottom: 12px; }

      .aud-check-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
      .aud-check-list li { display: flex; align-items: flex-start; gap: 8px; font-size: 13px; color: var(--fg, #1e293b); }
      .aud-check-dot { width: 18px; height: 18px; border-radius: 999px; background: #eff6ff; color: #2563eb; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; flex-shrink: 0; margin-top: 1px; }

      .aud-months { display: grid; grid-template-columns: repeat(13, minmax(70px, 1fr)); gap: 8px; padding: 14px 18px 16px; overflow-x: auto; }
      @media (max-width: 1180px) { .aud-months { grid-template-columns: repeat(13, minmax(76px, 1fr)); } }
      .aud-doc-tiles { display: flex; gap: 10px; padding: 14px 18px 16px; overflow-x: auto; }
      .aud-doc-tiles .aud-month-tile { flex: 0 0 156px; padding: 10px 10px; }
      .aud-doc-tiles .aud-month-ym { max-width: 136px; overflow: hidden; text-overflow: ellipsis; }
      .aud-month-tile { position: relative; user-select: none; border: 1px solid var(--border, #e5e7eb); border-radius: 12px; padding: 10px 6px; text-align: center; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; background: var(--card, #fff); cursor: pointer; font-family: inherit; transition: border-color .15s, box-shadow .15s, transform .12s; }
      .aud-month-tile:hover { transform: translateY(-1px); box-shadow: 0 3px 10px rgba(15, 23, 42, .07); }
      .aud-month-tile.ok { border-color: #86efac; background: #f0fdf4; }
      .aud-month-tile.imported { border-color: #cbd5e1; background: #f1f5f9; }
      .aud-month-tile.bad { border-color: #fca5a5; background: #fef2f2; }
      .aud-month-tile.warn { border-color: #fcd34d; background: #fffbeb; }
      .aud-month-tile.missing { border-style: dashed; border-color: #cbd5e1; background: var(--bg-subtle, #f8fafc); }
      .aud-month-tile.post-ye { box-shadow: inset 0 0 0 1px rgba(37, 99, 235, .25); }
      .aud-month-tile.selected { border-color: var(--accent, #2563eb); border-style: solid; box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent, #2563eb) 28%, transparent); }
      .aud-month-tile.multi-selected { border-color: #2563eb; border-style: solid; background: #eff6ff; box-shadow: 0 0 0 2px rgba(37, 99, 235, .22); }
      .aud-month-tile.ok.multi-selected { background: #ecfdf5; border-color: #16a34a; box-shadow: 0 0 0 2px rgba(22, 163, 74, .22); }
      .aud-month-chk { position: absolute; top: 5px; right: 5px; width: 14px; height: 14px; margin: 0; accent-color: var(--accent, #2563eb); cursor: pointer; opacity: 0; transition: opacity .12s; }
      .aud-month-tile:hover .aud-month-chk,
      .aud-month-tile.multi-selected .aud-month-chk,
      .aud-months.has-multi .aud-month-chk,
      .aud-month-chk:checked,
      .aud-month-chk:focus-visible { opacity: 1; }
      .aud-month-bulk-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin: 0 18px 14px; padding: 8px 14px; border-radius: 12px; border: 1px solid #bfdbfe; background: #eff6ff; font-size: 12.5px; color: #1e3a8a; }
      .aud-month-bulk-bar .aud-bulk-info { display: inline-flex; align-items: center; gap: 8px; font-weight: 600; }
      .aud-month-bulk-bar .aud-bulk-actions { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .aud-month-bulk-bar .btn.sm { height: 28px; padding: 0 12px; font-size: 12px; border-radius: 999px; }
      .aud-month-ym { font-size: 12px; font-weight: 700; color: var(--fg, #0f172a); white-space: nowrap; }
      .aud-month-tag { font-size: 10px; font-weight: 700; color: #2563eb; background: #dbeafe; padding: 1px 6px; border-radius: 5px; }
      .aud-month-icon { width: 22px; height: 22px; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; }
      .aud-month-icon.ok { background: #dcfce7; color: #15803d; }
      .aud-month-icon.imported { background: #e2e8f0; color: #475569; }
      .aud-month-icon.warn { background: #fef3c7; color: #b45309; }
      .aud-month-icon.bad { background: #fee2e2; color: #b91c1c; }
      .aud-month-icon.missing { background: #f1f5f9; color: #64748b; }
      .aud-month-st { font-size: 11px; color: var(--muted, #64748b); font-weight: 500; }
      .aud-month-tile.ok .aud-month-st { color: #15803d; font-weight: 600; }
      .aud-month-attn { display: inline-flex; align-items: center; gap: 4px; font-size: 12.5px; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: #fef08a; color: #854d0e; line-height: 1.2; }
      .aud-month-attn[hidden] { display: none !important; }

      .aud-stmt-footer-actions { display: flex; align-items: center; justify-content: flex-end; gap: 10px; padding: 14px 18px; border-top: 1px solid var(--border, #e5e7eb); background: var(--card, #fff); }
      .aud-btn-verified { background: #16a34a !important; border-color: #16a34a !important; color: #fff !important; }
      .aud-btn-verified:hover { background: #15803d !important; border-color: #15803d !important; }

      .aud-bank-tabs { display: flex; gap: 8px; flex-wrap: wrap; padding: 16px 18px 2px; }
      .aud-bank-pill { border: 1px solid var(--border, #d1d5db); background: var(--card, #fff); color: var(--fg, #0f172a); border-radius: 999px; padding: 7px 14px; font-size: 12.5px; font-weight: 600; cursor: pointer; font-family: inherit; display: inline-flex; align-items: center; gap: 6px; transition: background .15s, border-color .15s, color .15s, box-shadow .15s; }
      .aud-bank-pill.pending { background: #fff7ed; border-color: #fdba74; color: #9a3412; }
      .aud-bank-pill.pending:hover { border-color: #f97316; background: #ffedd5; }
      .aud-bank-pill.pending.on { background: #f97316; border-color: #ea580c; color: #fff; box-shadow: 0 2px 8px rgba(249, 115, 22, .28); }
      .aud-bank-pill.done { background: #f0fdf4; border-color: #86efac; color: #15803d; }
      .aud-bank-pill.done:hover { border-color: #22c55e; background: #dcfce7; }
      .aud-bank-pill.done.on { background: #16a34a; border-color: #15803d; color: #fff; box-shadow: 0 2px 8px rgba(22, 163, 74, .28); }
      .aud-bank-cnt { display: inline-flex; align-items: center; padding: 1px 7px; border-radius: 999px; font-size: 12px; font-weight: 700; }
      .aud-bank-pill.pending .aud-bank-cnt { background: #fff; color: #475569; }
      .aud-bank-pill.pending .aud-cnt-num { color: #dc2626; }
      .aud-bank-pill.done .aud-bank-cnt { background: rgba(255, 255, 255, .22); color: inherit; }

      .aud-stmt-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 12px 18px; border-top: 1px solid var(--border, #e5e7eb); border-bottom: 1px solid var(--border, #e5e7eb); background: var(--bg-subtle, #f8fafc); }
      .aud-stmt-metrics { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; font-size: 12.5px; }
      .aud-stmt-metric { display: flex; flex-direction: column; gap: 1px; }
      .aud-stmt-metric span { font-size: 11px; color: var(--muted, #64748b); }
      .aud-stmt-metric strong { font-size: 13px; color: var(--fg, #0f172a); }
      .aud-pill { display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; font-weight: 700; padding: 3px 9px; border-radius: 999px; white-space: nowrap; }
      .aud-pill.ok { background: #dcfce7; color: #15803d; }
      .aud-pill.bad { background: #fee2e2; color: #b91c1c; }
      .aud-pill.na { background: #f1f5f9; color: #64748b; }

      .aud-type-select { height: 28px; padding: 0 26px 0 10px; border-radius: 6px; border: 1px solid #cbd5e1; background-color: var(--card, #ffffff); color: #334155; font-size: 12.5px; font-weight: 500; font-family: inherit; max-width: 175px; cursor: pointer; appearance: none; -webkit-appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-size: 13px 13px; background-position: right 8px center; box-shadow: none; transition: border-color .15s, box-shadow .15s; }
      .aud-type-select:hover { border-color: #94a3b8; color: #0f172a; }
      .aud-type-select:focus { outline: none; border-color: var(--accent, #2563eb); box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12); }
      .aud-row-bf td, .aud-row-cf td { background: var(--bg-subtle, #f8fafc); font-weight: 600; }
      .aud-row-audit-sum td { background: #eff6ff; border-top: 2px solid #93c5fd; font-weight: 700; }
      .aud-amt-chk { display: flex; align-items: center; justify-content: space-between; width: 100%; gap: 8px; cursor: pointer; user-select: none; font-variant-numeric: tabular-nums; }
      .aud-amt-chk input[type="checkbox"] { width: 15px; height: 15px; flex-shrink: 0; accent-color: var(--accent, #2563eb); cursor: pointer; margin: 0; }
      .aud-th-chk { display: flex; align-items: center; justify-content: space-between; width: 100%; gap: 8px; cursor: pointer; }
      .aud-th-chk input[type="checkbox"] { width: 15px; height: 15px; flex-shrink: 0; accent-color: var(--accent, #2563eb); cursor: pointer; margin: 0; }
      .aud-stmt-table thead th { background: color-mix(in srgb, var(--ink) 3%, var(--card)); text-transform: none; letter-spacing: 0; font-size: 12px; border-top: 2px solid #cbd5e1; border-bottom: 2px solid #cbd5e1; }
      .aud-attn-cell { text-align: center; }
      .aud-attn-chk { width: 15px; height: 15px; accent-color: #eab308; cursor: pointer; margin: 0; vertical-align: middle; }
      .aud-row-attn td { background: #fefce8 !important; }
      .aud-filter-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 0 0 16px; }
      .aud-filter-bar select, .aud-filter-bar input[type="search"] { min-height: 40px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--line, #e2e8f0) 85%, transparent); background-color: var(--card, #fff); color: var(--ink, var(--fg, #0f172a)); font-size: 13.5px; font-family: inherit; box-shadow: 0 1px 0 rgba(0, 0, 0, .03), 0 4px 14px rgba(29, 36, 51, .04); transition: border-color .15s, box-shadow .15s; }
      .aud-filter-bar select { appearance: none; -webkit-appearance: none; font-weight: 600; padding: 8px 36px 8px 16px; cursor: pointer; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-size: 14px 14px; background-position: right 13px center; }
      .aud-filter-bar input[type="search"] { flex: 1 1 240px; min-width: 180px; padding: 8px 14px 8px 38px; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='m20 20-3.5-3.5'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-size: 16px 16px; background-position: left 13px center; }
      .aud-filter-bar select:hover, .aud-filter-bar input[type="search"]:hover { border-color: color-mix(in srgb, var(--accent, #2563eb) 35%, var(--line, #cbd5e1)); }
      .aud-filter-bar select:focus, .aud-filter-bar input[type="search"]:focus { outline: none; border-color: var(--accent, #2563eb); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent, #2563eb) 16%, transparent); }
      .aud-ver-wrap { position: relative; display: inline-block; }
      .aud-ver-trigger { height: 28px; padding: 0 10px; border-radius: 999px; border: 1px solid var(--border, #d1d5db); background: var(--card, #fff); color: var(--fg, #0f172a); font-size: 12px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; font-family: inherit; }
      .aud-ver-trigger:hover { border-color: var(--accent, #2563eb); }
      .aud-ver-menu { position: absolute; top: calc(100% + 6px); left: 0; min-width: 280px; max-width: 360px; background: var(--card, #fff); border: 1px solid var(--border, #e5e7eb); border-radius: 12px; box-shadow: 0 12px 32px rgba(15, 23, 42, .16); z-index: 60; padding: 6px; display: flex; flex-direction: column; gap: 2px; }
      .aud-ver-menu[hidden] { display: none !important; }
      .aud-ver-item { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 6px 8px; border-radius: 8px; }
      .aud-ver-item:hover { background: var(--bg-subtle, #f1f5f9); }
      .aud-ver-item.on { background: #eff6ff; }
      .aud-ver-pick { flex: 1; min-width: 0; border: 0; background: transparent; text-align: left; cursor: pointer; padding: 0; font-family: inherit; color: var(--fg, #0f172a); display: flex; flex-direction: column; gap: 1px; }
      .aud-ver-pick strong { font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .aud-ver-pick span { font-size: 11px; color: var(--muted, #64748b); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .aud-ver-del { border: 0; background: transparent; color: var(--muted, #64748b); width: 24px; height: 24px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; font-size: 13px; }
      .aud-ver-del:hover { background: #fee2e2; color: #dc2626; }
      .aud-ai-summary-bar { padding: 8px 18px; font-size: 12.5px; background: #f8fafc; border-bottom: 1px solid var(--border, #e5e7eb); color: var(--fg, #334155); display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .aud-row-menu-wrap { position: relative; display: inline-block; }
      .aud-row-menu-btn { width: 30px; height: 30px; border-radius: 999px; border: 1px solid transparent; background: transparent; color: var(--muted, #475569); font-size: 16px; line-height: 1; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
      .aud-row-menu-btn:hover { background: var(--bg-subtle, #f1f5f9); border-color: var(--border, #e2e8f0); color: var(--fg, #0f172a); }
      .aud-row-menu { position: fixed; min-width: 130px; background: var(--card, #fff); border: 1px solid var(--border, #e5e7eb); border-radius: 10px; box-shadow: 0 10px 26px rgba(15, 23, 42, .16); z-index: 1200; padding: 4px; display: flex; flex-direction: column; gap: 2px; }
      .aud-row-menu[hidden] { display: none !important; }
      .aud-row-menu button { width: 100%; border: 0; background: transparent; text-align: left; padding: 7px 10px; border-radius: 7px; font-size: 12.5px; font-weight: 600; color: var(--fg, #0f172a); cursor: pointer; font-family: inherit; }
      .aud-row-menu button:hover { background: var(--bg-subtle, #f1f5f9); }
      .aud-row-menu button.danger { color: #dc2626; }
      .aud-row-menu button.danger:hover { background: #fef2f2; }

      .aud-rep-split { display: flex; flex-direction: column; gap: 16px; }
      .aud-rep-top.is-editing { max-height: 28vh; min-height: 112px; overflow-y: auto; }
      .pd-page:has(.aud-rep-split.is-split) { height: 100vh; max-height: 100vh; overflow: hidden; }
      .pd-table-area:has(.aud-rep-split.is-split) { padding: 0 !important; display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; overflow: hidden; }
      .aud-rep-split.is-split { flex: 1 1 auto; min-height: 0; gap: 0; overflow: hidden; }
      .aud-rep-split.is-split .aud-rep-top { flex: 0 0 auto; border-radius: 0 !important; border-left: 0 !important; border-right: 0 !important; border-bottom: 0 !important; margin: 0 !important; }
      .aud-rep-split.is-split .aud-book-card { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; border-radius: 0 !important; border: 0 !important; border-top: 3px solid #cbd5e1 !important; box-shadow: none !important; margin: 0 !important; overflow: hidden; }
      .aud-rep-split.is-split .aud-book-head { flex: 0 0 auto; border-radius: 0; }
      .aud-rep-split.is-split .aud-book-body { flex: 1 1 auto; min-height: 0; overflow: hidden; }
      .aud-rep-split.is-split .aud-book-index { overflow-y: auto; height: 100%; }
      .aud-rep-split.is-split .aud-book-page { overflow-y: auto; height: 100%; }
      .aud-rep-row-active td { background: #eff6ff !important; }
      .aud-book-card { background: var(--card, #fff); border-radius: 18px; box-shadow: 0 1px 0 rgba(0, 0, 0, .04), 0 8px 24px rgba(29, 36, 51, .06); overflow: hidden; border: 1px solid var(--border, #e5e7eb); }
      .aud-book-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 12px 18px; border-bottom: 1px solid var(--border, #e5e7eb); background: var(--bg-subtle, #f8fafc); }
      .aud-book-body { display: grid; grid-template-columns: 248px minmax(0, 1fr); min-height: 480px; }
      .aud-book-body.has-compare { grid-template-columns: 205px minmax(0, 1.15fr) minmax(0, 1fr); }
      @media (max-width: 1080px) { .aud-book-body.has-compare { grid-template-columns: 180px minmax(0, 1fr) minmax(0, 1fr); } }
      @media (max-width: 820px) { .aud-book-body, .aud-book-body.has-compare { grid-template-columns: 1fr; } }
      .aud-book-prior { display: flex; flex-direction: column; min-width: 0; height: 100%; border-left: 2px solid #cbd5e1; background: #f8fafc; overflow: hidden; }
      .aud-book-prior-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 12px; border-bottom: 1px solid #e2e8f0; background: #ffffff; flex: 0 0 auto; }
      .aud-book-prior-head strong { font-size: 12.5px; color: #0f172a; white-space: nowrap; }
      .aud-book-prior-head select { max-width: 210px; height: 28px; font-size: 12px; border: 1px solid #cbd5e1; border-radius: 6px; padding: 0 8px; background: #fff; color: #1e293b; }
      .aud-book-prior-frame { flex: 1 1 auto; width: 100%; height: 100%; min-height: 420px; border: 0; background: #525659; display: block; }
      .aud-book-prior-empty { flex: 1 1 auto; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 28px 20px; text-align: center; color: #64748b; }
      .aud-book-index { border-right: 1px solid var(--border, #e5e7eb); background: color-mix(in srgb, var(--ink) 2%, var(--card)); padding: 12px 10px; display: flex; flex-direction: column; gap: 4px; }
      @media (max-width: 820px) { .aud-book-index { border-right: 0; border-bottom: 1px solid var(--border, #e5e7eb); } }
      .aud-book-idx-title { font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--muted, #64748b); padding: 4px 10px 8px; }
      .aud-book-idx-btn { width: 100%; border: 0; background: transparent; border-radius: 10px; padding: 9px 10px; text-align: left; cursor: pointer; display: flex; align-items: center; justify-content: space-between; gap: 8px; font-family: inherit; color: var(--fg, #1e293b); transition: background .15s, color .15s; }
      .aud-book-idx-btn:hover { background: color-mix(in srgb, var(--accent, #2563eb) 7%, transparent); }
      .aud-book-idx-btn.on { background: #e7effa; color: #1d4ed8; font-weight: 700; }
      .aud-book-idx-pg { font-size: 11px; color: var(--muted, #64748b); white-space: nowrap; font-variant-numeric: tabular-nums; }
      .aud-book-idx-btn.on .aud-book-idx-pg { color: #1d4ed8; }
      .aud-book-page { padding: 24px 20px; display: flex; flex-direction: column; align-items: center; gap: 22px; background: #dfe3e8; min-width: 0; }
      .aud-rpt-page-wrap { width: 100%; max-width: 794px; display: flex; justify-content: center; scroll-margin-top: 16px; }
      .aud-rpt-sheet { background: #ffffff; color: #000000; font-family: "Times New Roman", Times, serif; border: 1px solid #cbd5e1; border-radius: 1px; box-shadow: 0 3px 14px rgba(15, 23, 42, .14); padding: 60px 64px 48px; width: 100%; max-width: 794px; min-height: 1060px; margin: 0 auto; box-sizing: border-box; display: flex; flex-direction: column; gap: 6px; font-size: 12px; line-height: 1.38; }
      @media (max-width: 720px) { .aud-rpt-sheet { padding: 24px 18px; min-height: auto; } }
      .aud-rpt-co-row { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 10px; }
      .aud-rpt-co { font-weight: 700; font-size: 12px; letter-spacing: .01em; text-transform: uppercase; color: #000; }
      .aud-rpt-draft { font-size: 10px; font-weight: 700; letter-spacing: .08em; color: #94a3b8; }
      .aud-rpt-title { font-weight: 700; font-size: 12px; text-transform: uppercase; color: #000; line-height: 1.3; border-bottom: 1px solid #000; padding-bottom: 2px; margin-bottom: 14px; }
      .aud-rpt-title-plain { font-weight: 700; font-size: 12px; text-transform: uppercase; text-decoration: underline; color: #000; margin-bottom: 12px; }
      .aud-rpt-bottom-note { margin-top: 44px; padding-top: 8px; border-top: 1px solid #9ca3af; font-size: 11.5px; line-height: 1.45; color: #000; font-style: normal; }
      .aud-rpt-double-foot { margin-top: auto; padding-top: 16px; text-align: right; font-size: 11px; color: #334155; }
      .aud-book-page.is-preview .aud-rpt-input,
      .aud-book-page.is-preview .aud-rpt-textarea { background: transparent !important; border: 0 !important; padding: 0 !important; pointer-events: none; resize: none; color: #000000; box-shadow: none !important; }
      .aud-book-page.is-preview [data-bk-del-row],
      .aud-book-page.is-preview .aud-rpt-add-row,
      .aud-book-page.is-preview #audBkAddAsset,
      .aud-book-page.is-preview #audBkAddLiab,
      .aud-book-page.is-preview #audBkAddDetInc,
      .aud-book-page.is-preview #audBkAddDetOth,
      .aud-book-page.is-preview #audBkAddDetFin,
      .aud-book-page.is-preview #audBkAddDetAdm { display: none !important; }
      .aud-rpt-toc-tbl { width: 100%; border-collapse: collapse; margin-top: 14px; font-family: "Times New Roman", Times, serif; font-size: 12.5px; color: #000; }
      .aud-rpt-toc-tbl th { font-weight: 700; text-align: right; padding: 6px 0 10px; border-bottom: 1px solid #000; font-size: 12px; text-transform: none !important; }
      .aud-rpt-toc-tbl td { padding: 9px 0; border-bottom: 1px dotted #cbd5e1; vertical-align: bottom; }
      .aud-rpt-toc-tbl td.pg { text-align: right; white-space: nowrap; width: 72px; font-variant-numeric: tabular-nums; }
      .aud-rpt-toc-link { border: 0; background: transparent; padding: 0; font: inherit; color: #000; cursor: pointer; text-align: left; }
      .aud-rpt-toc-link:hover { color: #1d4ed8; text-decoration: underline; }
      .aud-rpt-sub { font-weight: 700; font-size: 12px; color: #000; margin: 10px 0 3px; }
      .aud-rpt-cover { text-align: center; padding: 64px 20px 76px; display: flex; flex-direction: column; align-items: center; gap: 18px; }
      .aud-rpt-input { font-family: "Times New Roman", Times, serif; font-size: 12px; color: #000; background: rgba(248, 250, 252, .65); border: 0; border-bottom: 1px dashed #94a3b8; border-radius: 2px; padding: 2px 4px; width: 100%; box-sizing: border-box; transition: background .15s, border-color .15s; }
      .aud-rpt-input:hover { background: #f8fafc; border-bottom-color: #2563eb; }
      .aud-rpt-input:focus { outline: none; background: #eff6ff; border-bottom: 1.5px solid #2563eb; }
      .aud-rpt-input.bold { font-weight: 700; }
      .aud-rpt-input.center { text-align: center; }
      .aud-rpt-input.num { text-align: right; font-variant-numeric: tabular-nums; }
      .aud-rpt-textarea { font-family: "Times New Roman", Times, serif; font-size: 12px; line-height: 1.5; color: #111; background: rgba(248, 250, 252, .65); border: 1px dashed #cbd5e1; border-radius: 4px; padding: 7px 10px; width: 100%; min-height: 68px; box-sizing: border-box; resize: vertical; transition: background .15s, border-color .15s; }
      .aud-rpt-textarea:hover { background: #f8fafc; border-color: #2563eb; }
      .aud-rpt-textarea:focus { outline: none; background: #eff6ff; border: 1px solid #2563eb; }
      .aud-rpt-tbl { width: calc(100% + 32px); margin-left: -16px; margin-right: -16px; border-collapse: separate; border-spacing: 16px 0; font-family: "Times New Roman", Times, serif; font-size: 12px; line-height: 1.32; color: #000; }
      .aud-rpt-tbl th { font-weight: 700; text-align: left; padding: 0 0 6px; border: 0; background: transparent; color: #000; font-size: 12px; line-height: 1.18; text-transform: none !important; letter-spacing: 0 !important; vertical-align: bottom; }
      .aud-rpt-tbl th.num { text-align: center; font-variant-numeric: tabular-nums; }
      .aud-rpt-tbl td.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
      .aud-rpt-tbl td { padding: 1.5px 0; border: 0; vertical-align: bottom; }
      .aud-rpt-tbl td.rule-b { border-bottom: 1px solid #000; padding-bottom: 2px; }
      .aud-rpt-tbl td.rule-double { border-bottom: 3px double #000; padding-bottom: 2px; font-weight: 400; }
      .aud-rpt-tbl td.rule-total { border-top: 1px solid #000; border-bottom: 3px double #000; padding-top: 3px; padding-bottom: 2px; font-weight: 400; }
      .aud-rpt-tbl tr.subtotal td.num { border-top: 1px solid #000; padding-top: 3px; }
      .aud-rpt-tbl tr.total td { font-weight: 700; padding-top: 6px; }
      .aud-rpt-tbl tr.total td.num { border-top: 1px solid #000; border-bottom: 3px double #000; padding-bottom: 2px; font-weight: 400; }
      .aud-rpt-note-row { display: grid; grid-template-columns: 36px minmax(0, 1fr); gap: 8px; align-items: start; margin-top: 8px; }
      .aud-rpt-note-num { font-weight: 700; color: #000; padding-top: 2px; }
      .aud-rpt-meta-inline { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; font-size: 12.5px; color: #334155; }
      .aud-rpt-meta-inline label { display: inline-flex; align-items: center; gap: 6px; }
      .aud-book-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding-top: 6px; max-width: 780px; width: 100%; margin: 0 auto; }
      .aud-modal-bg { position: fixed; inset: 0; background: rgba(15, 23, 42, .42); z-index: 1300; display: flex; align-items: stretch; justify-content: flex-end; padding: 0; }
      .aud-modal { width: min(560px, 95vw); height: 100vh; max-height: 100vh; background: var(--card, #fff); border-radius: 0; border-left: 1px solid var(--border, #e5e7eb); box-shadow: -12px 0 40px rgba(15, 23, 42, .18); display: flex; flex-direction: column; overflow: hidden; animation: audSlideInRight .18s ease-out; }
      @keyframes audSlideInRight { from { transform: translateX(100%); } to { transform: translateX(0); } }
      .aud-modal-h { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid var(--border, #e5e7eb); flex-shrink: 0; }
      .aud-modal-h h3 { margin: 0; font-size: 16px; font-weight: 700; }
      .aud-modal-b { flex: 1 1 auto; padding: 18px 20px; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; }
      .aud-modal-f { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 14px 20px; border-top: 1px solid var(--border, #e5e7eb); background: var(--bg-subtle, #f8fafc); flex-shrink: 0; }
      .aud-tt-row { display: grid; grid-template-columns: 180px minmax(0, 1fr) auto; gap: 8px; align-items: center; }
      @media (max-width: 600px) { .aud-tt-row { grid-template-columns: 1fr; } }
      .aud-tt-row input { height: 34px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--border, #d1d5db); background: var(--card, #fff); color: var(--fg, #0f172a); font-size: 13px; }

      .aud-pdf-link-btn { border: 0; background: transparent; padding: 0; font: inherit; font-size: 13px; font-weight: 600; color: var(--accent, #2563eb); cursor: pointer; display: inline-flex; align-items: center; gap: 5px; }
      .aud-pdf-link-btn:hover { text-decoration: underline; }

      .content.aud-pdf-panel-open { padding-right: var(--aud-pdf-width, 46vw) !important; box-sizing: border-box; overflow-x: auto !important; transition: padding-right .2s ease; }
      .content.aud-pdf-panel-open .pd-page { min-width: 0; overflow-x: auto; }
      .content.aud-pdf-panel-open .pd-table-area,
      .content.aud-pdf-panel-open .ios-table-wrap,
      .content.aud-pdf-panel-open .ios-card { min-width: 0; overflow-x: auto !important; }
      .content.aud-pdf-resizing { transition: none; }
      .content.aud-pdf-resizing iframe { pointer-events: none; }
      .aud-pdf-drawer { position: fixed; top: 0; right: 0; bottom: 0; width: var(--aud-pdf-width, 46vw); z-index: 45; background: var(--card, #fff); border-left: 1px solid var(--border, #e5e7eb); box-shadow: -8px 0 28px rgba(15, 23, 42, .10); display: flex; flex-direction: column; }
      .aud-pdf-drawer-h { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 16px; border-bottom: 1px solid var(--border, #e5e7eb); background: var(--card, #fff); font-size: 13px; flex-shrink: 0; }
      .aud-pdf-drawer iframe { flex: 1; width: 100%; height: 100%; border: 0; background: #fff; }
      .aud-pdf-resize { position: absolute; top: 0; bottom: 0; left: -5px; width: 10px; cursor: col-resize; z-index: 2; }
      .aud-pdf-resize:hover { background: var(--accent, #2563eb); opacity: .35; }
      @media (max-width: 900px) {
        .content.aud-pdf-panel-open { padding-right: 0; }
        .aud-pdf-drawer { width: min(560px, 94vw); }
      }

      .aud-rp-tags { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 12px; }
      .aud-rp-tag { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; background: #eff6ff; color: #1d4ed8; font-size: 12.5px; font-weight: 600; }
      .aud-rp-tag button { border: 0; background: transparent; color: inherit; cursor: pointer; font-size: 14px; line-height: 1; padding: 0 2px; }
    `;
    document.head.appendChild(st);
  }

  function fmtSize(bytes) {
    const n = Number(bytes || 0);
    if (!n) return "—";
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
    return (n / (1024 * 1024)).toFixed(2) + " MB";
  }

  async function fetchJson(url) {
    const r = await fetch(url);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || r.statusText);
    return d;
  }

  async function loadAuditContext(client) {
    const [folders, regRes, pbcRes, rulesRes] = await Promise.all([
      fetchJson("/books/file-folders").catch(() => []),
      fetchJson("/books/document-register?client=" + encodeURIComponent(client)).catch(() => ({ documents: [], exceptions: [], unanalysed_files: [] })),
      fetchJson("/books/pbc-checklist?client=" + encodeURIComponent(client)).catch(() => null),
      fetchJson("/books/audit-rules?client=" + encodeURIComponent(client)).catch(() => ({ rules: { related_parties: [] } })),
    ]);

    const clientFolders = (Array.isArray(folders) ? folders : []).filter((f) => String(f.client_id) === String(client));
    const folderMap = new Map(clientFolders.map((f) => [f.id, f]));

    // Fetch files in all matching stage folders in parallel
    const stageFolderIds = new Map();
    for (const s of AUDIT_STAGES) {
      const matched = clientFolders.filter((f) => s.folderMatch.test(String(f.name || "")));
      // Include child folders of matched stage folders
      const ids = new Set(matched.map((f) => f.id));
      let grew = true;
      while (grew) {
        grew = false;
        for (const f of clientFolders) {
          if (f.parent_id && ids.has(f.parent_id) && !ids.has(f.id)) {
            ids.add(f.id);
            grew = true;
          }
        }
      }
      stageFolderIds.set(s.tab, [...ids]);
    }

    const generatedReportFolderIds = new Set(
      clientFolders.filter((f) => /07_審計報告|audit\s*reports?/i.test(String(f.name || ""))).map((f) => f.id)
    );
    const allFolderIdsToFetch = [...new Set([...stageFolderIds.values()].flat().concat([...generatedReportFolderIds]))];
    const folderFilesEntries = await Promise.all(
      allFolderIdsToFetch.map(async (fid) => [fid, await fetchJson("/books/files?folder=" + encodeURIComponent(fid)).catch(() => [])])
    );
    const filesByFolder = new Map(folderFilesEntries);
    const generatedReportFileIds = new Set();
    for (const fid of generatedReportFolderIds) {
      for (const f of filesByFolder.get(fid) || []) generatedReportFileIds.add(f.id);
    }

    const reviewByFileId = new Map((regRes.documents || []).map((d) => [d.file_id, d]));

    const stageFiles = {};
    for (const s of AUDIT_STAGES) {
      const seen = new Map();
      for (const fid of stageFolderIds.get(s.tab) || []) {
        for (const f of filesByFolder.get(fid) || []) {
          seen.set(f.id, { ...f, folder_name: folderMap.get(fid)?.name || "", review: reviewByFileId.get(f.id) || null });
        }
      }
      // Also include any analysed documents matching this stage's doc category even if stored in another folder,
      // but never pull generated current-year draft audit reports from 07_審計報告 (Audit Reports) into Prior Audit & Tax.
      for (const d of regRes.documents || []) {
        if (s.tab === "audit_prior_tax" && generatedReportFileIds.has(d.file_id)) continue;
        if (d.category === s.category && !seen.has(d.file_id)) {
          seen.set(d.file_id, {
            id: d.file_id,
            name: d.file_name,
            size: d.file_size,
            created_at: d.created_at,
            folder_name: "",
            review: d,
          });
        }
      }
      stageFiles[s.tab] = [...seen.values()].sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
    }

    return {
      reg: regRes,
      pbc: pbcRes,
      rules: rulesRes.rules || { related_parties: [] },
      stageFiles,
    };
  }

  function renderStepperHtml(activeTab, stageFiles = {}) {
    const stageBtns = AUDIT_STAGES.map((s) => {
      const count = (stageFiles[s.tab] || []).length;
      const on = activeTab === s.tab ? " on" : "";
      const has = count > 0 ? " has-files" : "";
      return `
        <button type="button" class="aud-step-btn${on}${has}" data-aud-jump="${h(s.tab)}">
          <span class="aud-step-num">${s.num}</span>
          <span class="aud-step-meta">
            <span class="aud-step-title">${h(L(s.short_tc, s.short_en))}</span>
            <span class="aud-step-sub">${h(count ? L(`${count} 份文件`, `${count} file(s)`) : L("未上載", "No files"))}</span>
          </span>
        </button>`;
    }).join("");
    return `<div class="aud-stepper" role="navigation" aria-label="${h(L("審計階段", "Audit stages"))}">${stageBtns}</div>`;
  }

  function wireStepper(root) {
    root.querySelectorAll("[data-aud-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (typeof selectTab === "function") selectTab(btn.dataset.audJump, "audit");
      });
    });
  }

  async function uploadFilesToBucket(client, bucket, files, statusEl, onComplete) {
    const list = [...(files || [])].filter(Boolean);
    if (!list.length) return;
    let uploaded = 0;
    let duplicates = 0;
    let failed = 0;
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      if (statusEl) {
        statusEl.textContent = L(`正在上載 (${i + 1}/${list.length})：${f.name}…`, `Uploading (${i + 1}/${list.length}): ${f.name}…`);
      }
      try {
        const qs = new URLSearchParams({ client: String(client), bucket, name: f.name });
        const r = await fetch("/books/files/smart-upload?" + qs.toString(), {
          method: "POST",
          headers: { "content-type": f.type || "application/octet-stream" },
          body: f,
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || r.statusText);
        if (d.duplicate) duplicates++;
        else uploaded++;
      } catch (e) {
        failed++;
        if (typeof showNotice === "function") showNotice(`${f.name}: ${e.message}`, false);
      }
    }
    const summary = L(
      `完成：新增 ${uploaded} 份` + (duplicates ? `，略過重複 ${duplicates} 份` : "") + (failed ? `，失敗 ${failed} 份` : ""),
      `Done: uploaded ${uploaded}` + (duplicates ? `, skipped ${duplicates} duplicate(s)` : "") + (failed ? `, ${failed} failed` : "")
    );
    if (statusEl) statusEl.textContent = summary;
    if (typeof showNotice === "function") showNotice(summary, failed === 0);
    if (typeof onComplete === "function") await onComplete();
  }

  function renderFilesTableHtml(files) {
    if (!files.length) {
      return `<div class="ios-empty"><strong>${h(L("尚未上載任何文件", "No documents uploaded yet"))}</strong><p>${h(L("將 PDF、相片或 Excel 檔案拖放到上方區域，即可歸檔到此審計階段。", "Drag & drop PDFs, images, or spreadsheets into the upload area above to file them under this audit stage."))}</p></div>`;
    }
    return `
      <div style="overflow-x:auto;">
        <table>
          <thead>
            <tr>
              <th>${h(L("檔案名稱", "File name"))}</th>
              <th>${h(L("AI 審計狀態", "AI audit status"))}</th>
              <th>${h(L("異常數", "Exceptions"))}</th>
              <th>${h(L("大小", "Size"))}</th>
              <th>${h(L("上載時間", "Uploaded"))}</th>
              <th class="num">${h(L("操作", "Actions"))}</th>
            </tr>
          </thead>
          <tbody>
            ${files.map((f) => {
              const rev = f.review;
              let badgeHtml = `<span class="ios-badge draft">${h(L("待 AI 分析", "Not analysed"))}</span>`;
              if (rev) {
                const st = String(rev.status || "pending").toLowerCase();
                if (st === "approved") badgeHtml = `<span class="ios-badge">${h(L("已批核", "Approved"))}</span>`;
                else if (rev.needs_review) badgeHtml = `<span class="ios-badge draft">${h(L("需覆核", "Needs review"))}</span>`;
                else if (st === "reviewed") badgeHtml = `<span class="ios-badge">${h(L("已覆核", "Reviewed"))}</span>`;
                else badgeHtml = `<span class="ios-badge draft">${h(L("待覆核", "Pending review"))}</span>`;
              }
              const exCount = rev ? Number(rev.exceptions_count || 0) : 0;
              const dateStr = fmtDateTime(f.created_at);
              return `
                <tr>
                  <td>
                    <a href="/books/files/${encodeURIComponent(f.id)}?inline=1" target="_blank" rel="noopener" style="font-weight:600;text-decoration:none;color:var(--accent,#2563eb);">📄 ${h(f.name)}</a>
                    ${f.folder_name ? `<div class="muted" style="font-size:11.5px;">${h(f.folder_name)}</div>` : ""}
                  </td>
                  <td>${badgeHtml}</td>
                  <td>${exCount > 0 ? `<span style="color:#b91c1c;font-weight:700;">${exCount}</span>` : "0"}</td>
                  <td>${h(fmtSize(f.size))}</td>
                  <td>${h(dateStr)}</td>
                  <td class="num" style="white-space:nowrap;">
                    <a class="btn small" href="/books/files/${encodeURIComponent(f.id)}?inline=1" target="_blank" rel="noopener">${h(L("檢視", "View"))}</a>
                    <button type="button" class="btn small" data-aud-del="${h(f.id)}" data-aud-name="${h(f.name)}">${h(L("刪除", "Delete"))}</button>
                  </td>
                </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>`;
  }

  function wireFileDeletes(root, onDeleted) {
    root.querySelectorAll("[data-aud-del]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.audDel;
        const name = btn.dataset.audName || "";
        if (!confirm(L(`確定刪除「${name}」？`, `Delete "${name}"?`))) return;
        btn.disabled = true;
        try {
          const r = await fetch("/books/files", {
            method: "DELETE",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ ids: [id], unlink_records: true }),
          });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(d.error || r.statusText);
          if (typeof showNotice === "function") showNotice(L("已刪除檔案。", "File deleted."), true);
          if (typeof onDeleted === "function") await onDeleted();
        } catch (e) {
          btn.disabled = false;
          if (typeof showNotice === "function") showNotice(e.message || String(e), false);
        }
      });
    });
  }

  async function triggerBatchAnalyze(client, bucketKey, btn) {
    if (btn) btn.disabled = true;
    try {
      const r = await fetch("/books/batch-jobs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ client, kind: "bucket_analyze", bucket_key: bucketKey }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || r.statusText);
      if (typeof showNotice === "function") {
        showNotice(L("已加入 AI 後台分析隊列，請留意右上角鈴鐺進度。", "Queued for background AI analysis. Check the bell icon for progress."), true);
      }
      if (typeof window.jbRefreshAiJobsBell === "function") window.jbRefreshAiJobsBell();
    } catch (e) {
      if (typeof showNotice === "function") showNotice(e.message || String(e), false);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function hideChromeTitle() {
    const pt = document.getElementById("pageTitle");
    if (pt) { pt.hidden = true; pt.textContent = ""; }
  }

  // ---------- Audit Overview (Hub Page) ----------
  async function renderAuditOverviewPage(client) {
    hideChromeTitle();
    ensureAuditStyles();
    if (typeof window.jbAcctEnsureStyles === "function") window.jbAcctEnsureStyles();
    const main = document.getElementById("main");
    if (!main) return;
    if (!client) {
      main.innerHTML = `<div class="ios-sales ios-accounting"><div class="ios-card"><div class="ios-empty"><strong>${h(L("請先選擇客戶", "Select a client first"))}</strong><p>${h(L("選擇會計客戶以開始 5 階段審計工作流程。", "Choose a client to start the 5-stage audit workflow."))}</p></div></div></div>`;
      return;
    }
    main.innerHTML = `<div class="ios-sales ios-accounting"><p class="muted">${h(L("正在載入審計工作台…", "Loading Audit workspace…"))}</p></div>`;

    try {
      const ctx = await loadAuditContext(client);
      const totalStageFiles = AUDIT_STAGES.reduce((sum, s) => sum + (ctx.stageFiles[s.tab] || []).length, 0);
      const stagesWithFiles = AUDIT_STAGES.filter((s) => (ctx.stageFiles[s.tab] || []).length > 0).length;
      const pendingReviews = (ctx.reg.documents || []).filter((d) => d.status !== "approved").length;
      const openExceptions = (ctx.reg.exceptions || []).length;

      main.innerHTML = `
        <div class="ios-sales ios-accounting">
          <div class="ios-title-row">
            <div>
              <h1>${h(L("審計工作台 (Audit)", "Audit Workspace"))}</h1>
              <p class="muted" style="margin:4px 0 0;">${h(L("獨立管理完整香港審計流程，分為 5 個專責階段模組，與日常記賬系統清晰分離。", "Dedicated Hong Kong audit workspace organized into 5 focused stage modules, separated from day-to-day bookkeeping."))}</p>
            </div>
            <div class="ios-actions">
              <button type="button" class="btn" data-jump="pbc_checklist">${h(L("PBC 清單", "PBC Checklist"))}</button>
              <button type="button" class="btn" data-jump="document_register">${h(L("文件登記冊", "Doc Register"))}</button>
            </div>
          </div>

          ${renderStepperHtml("audit_overview", ctx.stageFiles)}

          <div class="aud-kpi-grid">
            <div class="aud-kpi">
              <span class="aud-kpi-lbl">${h(L("已啟動階段", "Active Stages"))}</span>
              <span class="aud-kpi-val">${stagesWithFiles} / 5</span>
              <span class="aud-kpi-sub">${h(L("已上載文件的審計階段", "Stages with uploaded documents"))}</span>
            </div>
            <div class="aud-kpi">
              <span class="aud-kpi-lbl">${h(L("審計文件總數", "Audit Documents"))}</span>
              <span class="aud-kpi-val">${totalStageFiles}</span>
              <span class="aud-kpi-sub">${h(L("涵蓋全部 5 個審計階段", "Across all 5 audit stages"))}</span>
            </div>
            <div class="aud-kpi">
              <span class="aud-kpi-lbl">${h(L("待覆核 AI 分析", "Pending AI Reviews"))}</span>
              <span class="aud-kpi-val">${pendingReviews}</span>
              <span class="aud-kpi-sub">${h(L("於文件登記冊覆核並批核", "Review & approve in Doc Register"))}</span>
            </div>
            <div class="aud-kpi">
              <span class="aud-kpi-lbl">${h(L("待解決異常項目", "Open Exceptions"))}</span>
              <span class="aud-kpi-val" style="${openExceptions ? "color:#b91c1c;" : ""}">${openExceptions}</span>
              <span class="aud-kpi-sub">${h(L("AI 標記之審計查詢與異常", "Audit queries flagged by AI"))}</span>
            </div>
          </div>

          <div class="aud-stage-grid">
            ${AUDIT_STAGES.map((s) => {
              const files = ctx.stageFiles[s.tab] || [];
              const reviewed = files.filter((f) => f.review && f.review.status === "approved").length;
              const statusCls = files.length ? (reviewed === files.length ? "ok" : "warn") : "empty";
              const statusText = files.length
                ? L(`已上載 ${files.length} 份`, `${files.length} file(s)`)
                : L("待上載", "Pending");
              return `
                <article class="aud-stage-card">
                  <div class="aud-stage-head">
                    <span class="aud-stage-badge">${h(L(`階段 ${s.num}`, `Stage ${s.num}`))}</span>
                    <span class="aud-stage-status ${statusCls}">${h(statusText)}</span>
                  </div>
                  <h3>${h(L(s.title_tc, s.title_en))}</h3>
                  <p>${h(L(s.desc_tc, s.desc_en))}</p>
                  <div class="aud-stage-foot">
                    <span class="muted" style="font-size:12px;">${h(s.category)}</span>
                    <button type="button" class="btn small primary" data-aud-jump="${h(s.tab)}">${h(L("進入模組 →", "Open module →"))}</button>
                  </div>
                </article>`;
            }).join("")}
          </div>

          <div class="ios-card">
            <div class="ios-card-h">
              <h2>${h(L("審計延伸工具", "Audit Supporting Tools"))}</h2>
            </div>
            <div class="ios-card-b" style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn" data-jump="pbc_checklist">${h(L("審計資料清單 (PBC)", "PBC Checklist"))}</button>
              <button type="button" class="btn" data-jump="document_register">${h(L("文件登記冊 & 查詢清單", "Doc Register & Query List"))}</button>
              <button type="button" class="btn" data-jump="conversion_balances">${h(L("期初結餘", "Opening Balances"))}</button>
              <button type="button" class="btn" data-jump="year_end_close">${h(L("年結處理", "Year-End Close"))}</button>
              <button type="button" class="btn" data-jump="audit_log">${h(L("審計日誌", "Audit Log"))}</button>
            </div>
          </div>
        </div>
      `;
      wireStepper(main);
    } catch (e) {
      main.innerHTML = `<div class="ios-sales ios-accounting"><div class="ios-card"><div class="ios-card-b"><p class="bad">${h(e.message || String(e))}</p></div></div></div>`;
    }
  }

  const TICK_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" width="13" height="13" aria-hidden="true"><path d="M4.5 10.5 8.2 14.2 15.8 6.2"/></svg>';
  const CROSS_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" width="13" height="13" aria-hidden="true"><path d="M6 6l8 8M14 6l-8 8"/></svg>';
  const WARN_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="13" height="13" aria-hidden="true"><path d="M10 6v5M10 14.2h.01"/></svg>';

  const bankParseCache = new Map();
  let bankingActiveAccIdx = 0;
  let bankingSelectedYm = "";
  let bankingMultiSelectedYms = new Set();
  let bankingLastClickedYm = "";
  let bankingMultiClientKey = "";
  let bankingPdfOpen = false;
  let bankingPdfWidthPx = null;
  let bankingSelectedVersionId = "";
  const bankingFilters = { type: "", attention: "", deposit: "", withdrawal: "", search: "" };

  function closeAuditPdfDrawer() {
    document.getElementById("audPdfDrawer")?.remove();
    const content = document.querySelector(".content");
    if (content) {
      content.classList.remove("aud-pdf-panel-open", "aud-pdf-resizing");
      content.style.removeProperty("--aud-pdf-width");
    }
  }

  function syncAuditPdfDrawer(fileId, fileName, onClosed) {
    if (!bankingPdfOpen || !fileId) {
      closeAuditPdfDrawer();
      return;
    }
    const content = document.querySelector(".content");
    const widthVal = bankingPdfWidthPx ? `${bankingPdfWidthPx}px` : "46vw";
    if (content) {
      content.style.setProperty("--aud-pdf-width", widthVal);
      content.classList.add("aud-pdf-panel-open");
    }
    const pdfUrl = `/books/files/${encodeURIComponent(fileId)}?inline=1#navpanes=0&pagemode=none&toolbar=1&view=FitH`;
    let drawer = document.getElementById("audPdfDrawer");
    if (!drawer) {
      drawer = document.createElement("aside");
      drawer.id = "audPdfDrawer";
      drawer.className = "aud-pdf-drawer";
      drawer.setAttribute("aria-label", L("PDF 月結單預覽", "PDF Statement Preview"));
      drawer.innerHTML = `
        <div class="aud-pdf-resize" id="audPdfResize" role="separator" aria-orientation="vertical" title="${h(L("拖曳調整寬度", "Drag to resize"))}"></div>
        <div class="aud-pdf-drawer-h">
          <strong id="audPdfDrawerTitle" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></strong>
          <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
            <a class="btn small" id="audPdfDrawerExt" target="_blank" rel="noopener">${h(L("新分頁開啟", "New tab ↗"))}</a>
            <button type="button" class="btn small" id="audPdfDrawerClose" aria-label="${h(L("關閉預覽", "Close preview"))}">&times;</button>
          </div>
        </div>
        <iframe id="audPdfDrawerFrame"></iframe>
      `;
      document.body.appendChild(drawer);

      const handle = drawer.querySelector("#audPdfResize");
      handle.addEventListener("pointerdown", (ev) => {
        ev.preventDefault();
        handle.setPointerCapture(ev.pointerId);
        if (content) content.classList.add("aud-pdf-resizing");
        const onMove = (e) => {
          const w = Math.max(320, Math.min(window.innerWidth - 360, window.innerWidth - e.clientX));
          bankingPdfWidthPx = Math.round(w);
          const wStr = `${bankingPdfWidthPx}px`;
          drawer.style.setProperty("--aud-pdf-width", wStr);
          if (content) content.style.setProperty("--aud-pdf-width", wStr);
        };
        const onUp = () => {
          if (content) content.classList.remove("aud-pdf-resizing");
          handle.removeEventListener("pointermove", onMove);
          handle.removeEventListener("pointerup", onUp);
          handle.removeEventListener("pointercancel", onUp);
        };
        handle.addEventListener("pointermove", onMove);
        handle.addEventListener("pointerup", onUp);
        handle.addEventListener("pointercancel", onUp);
      });
    }
    drawer.style.setProperty("--aud-pdf-width", widthVal);
    const titleEl = drawer.querySelector("#audPdfDrawerTitle");
    if (titleEl) titleEl.textContent = "📄 " + (fileName || "statement.pdf");
    const extEl = drawer.querySelector("#audPdfDrawerExt");
    if (extEl) extEl.href = pdfUrl;
    const frame = drawer.querySelector("#audPdfDrawerFrame");
    if (frame && frame.dataset.fileId !== String(fileId)) {
      frame.dataset.fileId = String(fileId);
      frame.src = pdfUrl;
      frame.title = fileName || "PDF";
    }
    const closeBtn = drawer.querySelector("#audPdfDrawerClose");
    if (closeBtn) {
      closeBtn.onclick = () => {
        bankingPdfOpen = false;
        closeAuditPdfDrawer();
        if (typeof onClosed === "function") onClosed();
      };
    }
  }

  // Auto-close the whole-page PDF drawer if user switches away from Audit PDF-enabled stages
  if (!window.__jbAuditPdfTabWatcher) {
    window.__jbAuditPdfTabWatcher = true;
    const _checkTab = setInterval(() => {
      if (typeof selectTab !== "function") return;
      clearInterval(_checkTab);
      const origSelectTab = selectTab;
      selectTab = function (...args) {
        if (!["audit_banking", "audit_prior_tax", "audit_personal", "audit_loans", "audit_statutory", "audit_report"].includes(args[0])) {
          bankingPdfOpen = false;
          closeAuditPdfDrawer();
        }
        return origSelectTab.apply(this, args);
      };
    }, 50);
  }

  const DEFAULT_TXN_TYPES = [
    { id: "bank_transfer", label: "Bank Transfer / FPS", label_tc: "銀行轉賬 / FPS", keywords: "FPS,FASTER PAYMENT,CHATS,TT,TRANSFER,TRF,E-BANKING,IBANKING" },
    { id: "cheque", label: "Cheque", label_tc: "支票", keywords: "CHQ,CHEQUE" },
    { id: "cash", label: "Cash / ATM", label_tc: "現金 / ATM", keywords: "CASH,ATM,CDM" },
    { id: "bank_charges", label: "Bank Charges / Fees", label_tc: "銀行手續費", keywords: "CHARGE,FEE,COMMISSION,HANDLING,SERVICE FEE,MONTHLY FEE" },
    { id: "bank_interest", label: "Bank Interest", label_tc: "銀行利息", keywords: "INTEREST,INT PAID,CREDIT INTEREST,利息" },
    { id: "payroll_mpf", label: "Payroll / MPF", label_tc: "薪酬 / 強積金", keywords: "SALARY,PAYROLL,MPF,WAGES,AUTOPAY,MANULIFE,AIA,HSBC MPF,SUN LIFE" },
    { id: "rent_utilities", label: "Rent & Utilities", label_tc: "租金及水電", keywords: "RENT,CLP,HK ELECTRIC,TOWNGAS,WATER,HKT,PCCW,MANAGEMENT FEE" },
    { id: "loan_financing", label: "Loan / Financing", label_tc: "貸款 / 融資", keywords: "LOAN,REPAYMENT,INSTALLMENT,PRINCIPAL,MORTGAGE,SME,FINANCING" },
    { id: "tax_statutory", label: "Tax / Statutory", label_tc: "稅項 / 法定費用", keywords: "IRD,INLAND REVENUE,COMPANIES REGISTRY,BUSINESS REG,TAX" },
    { id: "director_rp", label: "Director / Related Party", label_tc: "董事 / 關聯方往來", keywords: "DIRECTOR,SHAREHOLDER,RELATED PARTY" },
    { id: "sales_receipt", label: "Sales / Receipt", label_tc: "銷售 / 客戶收款", keywords: "SALES,INVOICE,SETTLEMENT,PAYME,STRIPE,OCTOPUS,MERCHANT" },
    { id: "operating_expense", label: "Operating Expense", label_tc: "營運開支", keywords: "" },
  ];

  function loadTxnTypes(client) {
    try {
      const raw = localStorage.getItem(`jb_audit_txn_types_${client}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch {}
    return DEFAULT_TXN_TYPES.map((t) => ({ ...t }));
  }

  function saveTxnTypes(client, types) {
    try { localStorage.setItem(`jb_audit_txn_types_${client}`, JSON.stringify(types)); } catch {}
  }

  function loadTxnOverrides(client, fileId) {
    try {
      const raw = localStorage.getItem(`jb_audit_txn_ov_${client}_${fileId}`);
      if (raw) return JSON.parse(raw) || {};
    } catch {}
    return {};
  }

  function saveTxnOverrides(client, fileId, map) {
    try { localStorage.setItem(`jb_audit_txn_ov_${client}_${fileId}`, JSON.stringify(map)); } catch {}
  }

  function loadAuditChecks(client, fileId) {
    try {
      const raw = localStorage.getItem(`jb_audit_stmt_chk_${client}_${fileId}`);
      if (raw) return JSON.parse(raw) || {};
    } catch {}
    return {};
  }

  function saveAuditChecks(client, fileId, map) {
    try { localStorage.setItem(`jb_audit_stmt_chk_${client}_${fileId}`, JSON.stringify(map)); } catch {}
  }

  function countAttentionForMonth(client, fileId, accIdx) {
    if (!fileId) return 0;
    const checks = loadAuditChecks(client, fileId);
    const prefix = `attn:${accIdx}:`;
    return Object.keys(checks).filter((k) => k.startsWith(prefix) && checks[k]).length;
  }

  function loadVerifiedMonths(client) {
    try {
      const raw = localStorage.getItem(`jb_audit_stmt_verified_${client}`);
      if (raw) return JSON.parse(raw) || {};
    } catch {}
    return {};
  }

  function saveVerifiedMonths(client, map) {
    try { localStorage.setItem(`jb_audit_stmt_verified_${client}`, JSON.stringify(map)); } catch {}
  }

  function verifiedMonthKey(accountKey, ym) {
    return `${String(accountKey || "")}::${String(ym || "")}`;
  }

  function loadStmtVersions(client, accountKey, fileId) {
    if (!fileId) return [];
    try {
      const raw = localStorage.getItem(`jb_audit_stmt_vers_${client}_${fileId}`);
      if (raw) {
        const all = JSON.parse(raw) || {};
        const arr = all[String(accountKey || "default")];
        if (Array.isArray(arr)) return arr;
      }
    } catch {}
    return [];
  }

  function saveStmtVersions(client, accountKey, fileId, list) {
    if (!fileId) return;
    try {
      const storageKey = `jb_audit_stmt_vers_${client}_${fileId}`;
      let all = {};
      try { all = JSON.parse(localStorage.getItem(storageKey) || "{}") || {}; } catch {}
      all[String(accountKey || "default")] = list;
      localStorage.setItem(storageKey, JSON.stringify(all));
    } catch {}
  }

  function openBankAiAnalysisModal({ client, activeAcc, timeline, selectedMonth, relatedParties, onCreated }) {
    const uploadedMonths = (timeline || []).filter((m) => m.file_id);
    if (!uploadedMonths.length) {
      if (typeof showNotice === "function") {
        showNotice(L("此銀行賬戶尚未上載任何月結單檔案。", "No uploaded bank statements found for this account."), false);
      }
      return;
    }
    const defaultYm = selectedMonth?.file_id ? selectedMonth.ym : uploadedMonths[0].ym;
    const bg = document.createElement("div");
    bg.className = "aud-modal-bg";

    bg.innerHTML = `
      <div class="aud-modal" style="width:min(500px,95vw);" role="dialog" aria-modal="true" aria-label="${h(L("執行 AI 分析", "Run AI Analysis"))}">
        <div class="aud-modal-h">
          <h3>${h(L("AI 分析 — 選擇銀行月結單", "AI Analysis — Select Statement"))}</h3>
          <button type="button" class="btn small" id="audAiClose">&times;</button>
        </div>
        <div class="aud-modal-b">
          <p class="muted" style="margin:0;font-size:12.5px;">${h(L("選擇要進行 AI 分析的月份月結單。每次執行均會建立一個新版本（v1、v2…）並保留過往版本以供對照。", "Choose which bank statement to run AI Analysis on. Each run saves a new version (v1, v2…) while keeping previous versions."))}</p>
          <label style="display:flex;flex-direction:column;gap:5px;font-size:12.5px;font-weight:600;">
            <span>${h(L("目標月結單", "Target Statement"))}</span>
            <select id="audAiStmtSel" style="height:38px;padding:0 12px;border-radius:10px;border:1px solid var(--border,#d1d5db);background:var(--card,#fff);color:var(--fg,#0f172a);font-size:13px;">
              ${uploadedMonths.map((m) => {
                const vers = loadStmtVersions(client, activeAcc.account_key, m.file_id);
                const verTag = vers.length ? ` · ${vers.length} ver(s)` : "";
                return `<option value="${h(m.ym)}"${m.ym === defaultYm ? " selected" : ""}>${h(m.ym)} — ${h(m.file_name || "statement.pdf")}${h(verTag)}</option>`;
              }).join("")}
            </select>
          </label>
          <label style="display:flex;flex-direction:column;gap:5px;font-size:12.5px;font-weight:600;">
            <span>${h(L("版本備註（選填）", "Version Note (optional)"))}</span>
            <input type="text" id="audAiVerNote" placeholder="${h(L("例如：首次 AI 分析 / 覆核後重跑", "e.g. Initial AI run / Re-run after review"))}" style="height:36px;padding:0 12px;border-radius:10px;border:1px solid var(--border,#d1d5db);background:var(--card,#fff);color:var(--fg,#0f172a);font-size:13px;" />
          </label>
          <p id="audAiRunStatus" class="muted" style="margin:0;font-size:12.5px;"></p>
        </div>
        <div class="aud-modal-f">
          <button type="button" class="btn small" id="audAiCancel">${h(L("取消", "Cancel"))}</button>
          <button type="button" class="btn small primary" id="audAiRunBtn">${h(L("執行 AI 分析並建立新版本", "Run AI Analysis & Create Version"))}</button>
        </div>
      </div>`;

    const close = () => bg.remove();
    bg.querySelector("#audAiClose").onclick = close;
    bg.querySelector("#audAiCancel").onclick = close;
    bg.onclick = (ev) => { if (ev.target === bg) close(); };

    bg.querySelector("#audAiRunBtn").onclick = async () => {
      const targetYm = bg.querySelector("#audAiStmtSel")?.value || defaultYm;
      const note = String(bg.querySelector("#audAiVerNote")?.value || "").trim();
      const targetMonth = uploadedMonths.find((m) => m.ym === targetYm);
      if (!targetMonth || !targetMonth.file_id) return;

      const runBtn = bg.querySelector("#audAiRunBtn");
      const statusEl = bg.querySelector("#audAiRunStatus");
      runBtn.disabled = true;
      runBtn.textContent = L("AI 分析中…", "Analysing…");
      if (statusEl) statusEl.textContent = L(`正在使用 OpenMausBot LLM 分析 ${targetMonth.ym}（需時約 10–30 秒，請稍候）…`, `Running OpenMausBot LLM on ${targetMonth.ym} (may take 10–30s)…`);

      try {
        const txnTypes = loadTxnTypes(client);
        const r = await fetch("/books/bank-statement/ai-analyze", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            client,
            file_id: targetMonth.file_id,
            account_key: activeAcc.account_key,
            txn_types: txnTypes,
            related_parties: relatedParties,
            lang: isTc() ? "tc" : "en",
          }),
        });
        const aiRes = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(aiRes.error || r.statusText);

        if (aiRes.parsed) bankParseCache.set(`${client}:${targetMonth.file_id}`, aiRes.parsed);
        const lines = Array.isArray(aiRes.lines) ? aiRes.lines : [];
        const aiRowMap = new Map((Array.isArray(aiRes.ai_rows) ? aiRes.ai_rows : []).map((row) => [row.i, row]));

        const typesSnapshot = {};
        const checksSnapshot = {};
        const reasonsSnapshot = {};
        lines.forEach((l, idx) => {
          const rk = `${bankingActiveAccIdx}:${idx}`;
          const aiRow = aiRowMap.get(idx);
          typesSnapshot[rk] = (aiRow && aiRow.type_id) ? aiRow.type_id : classifyTxnType(l, txnTypes, relatedParties);
          if (aiRow?.attention) checksSnapshot[`attn:${rk}`] = true;
          if (aiRow?.is_income && Number(l.money_in) > 0) checksSnapshot[`in:${rk}`] = true;
          if (aiRow?.is_expense && Number(l.money_out) > 0) checksSnapshot[`out:${rk}`] = true;
          if (aiRow?.reason) reasonsSnapshot[rk] = aiRow.reason;
        });

        // Also update live overrides & checks for this file so the month tile Attention badge updates immediately
        const mergedOverrides = { ...loadTxnOverrides(client, targetMonth.file_id), ...typesSnapshot };
        saveTxnOverrides(client, targetMonth.file_id, mergedOverrides);
        const liveChecks = loadAuditChecks(client, targetMonth.file_id);
        // Replace keys for this account index with the new AI run's flags
        for (const k of Object.keys(liveChecks)) {
          if (k.startsWith(`attn:${bankingActiveAccIdx}:`) || k.startsWith(`in:${bankingActiveAccIdx}:`) || k.startsWith(`out:${bankingActiveAccIdx}:`)) {
            delete liveChecks[k];
          }
        }
        Object.assign(liveChecks, checksSnapshot);
        saveAuditChecks(client, targetMonth.file_id, liveChecks);

        const existing = loadStmtVersions(client, activeAcc.account_key, targetMonth.file_id);
        const nextVerNum = existing.reduce((mx, v) => Math.max(mx, Number(v.version) || 0), 0) + 1;
        const newVer = {
          id: `v${nextVerNum}_${Date.now()}`,
          version: nextVerNum,
          created_at: new Date().toISOString(),
          note,
          model: aiRes.model || "",
          provider: aiRes.provider || "",
          summary: aiRes.summary || "",
          file_id: targetMonth.file_id,
          file_name: targetMonth.file_name || "",
          opening_balance: aiRes.opening_balance ?? targetMonth.opening_balance ?? null,
          closing_balance: aiRes.closing_balance ?? targetMonth.closing_balance ?? null,
          total_in: aiRes.total_in ?? targetMonth.total_in ?? 0,
          total_out: aiRes.total_out ?? targetMonth.total_out ?? 0,
          lines,
          types: typesSnapshot,
          checks: checksSnapshot,
          reasons: reasonsSnapshot,
        };
        const updatedList = [newVer, ...existing];
        saveStmtVersions(client, activeAcc.account_key, targetMonth.file_id, updatedList);

        close();
        if (typeof showNotice === "function") {
          showNotice(L(`已完成 AI 分析並建立 ${targetMonth.ym} 版本 v${nextVerNum}（${aiRes.model || "OpenMausBot"}）。`, `AI Analysis completed — created v${nextVerNum} for ${targetMonth.ym} (${aiRes.model || "OpenMausBot"}).`), true);
        }
        if (typeof onCreated === "function") onCreated(targetMonth.ym, newVer.id);
      } catch (e) {
        if (statusEl) statusEl.textContent = e.message || String(e);
        runBtn.disabled = false;
        runBtn.textContent = L("執行 AI 分析並建立新版本", "Run AI Analysis & Create Version");
      }
    };

    document.body.appendChild(bg);
  }

  function classifyTxnType(line, types, relatedParties = []) {
    const desc = String(line?.description || "").toUpperCase();
    // 1. Check client related parties first
    if (relatedParties.length) {
      for (const rp of relatedParties) {
        const rpu = String(rp || "").trim().toUpperCase();
        if (rpu && rpu.length >= 2 && desc.includes(rpu)) {
          const rpType = types.find((t) => t.id === "director_rp");
          if (rpType) return rpType.id;
        }
      }
    }
    // 2. Match configured keywords
    for (const t of types) {
      const kws = String(t.keywords || "").split(",").map((k) => k.trim().toUpperCase()).filter(Boolean);
      if (kws.some((kw) => desc.includes(kw))) return t.id;
    }
    // 3. Fallback by direction (Deposit vs Withdrawal)
    if (Number(line?.money_in) > 0) {
      return (types.find((t) => t.id === "sales_receipt") || types[0])?.id || "";
    }
    return (types.find((t) => t.id === "operating_expense") || types[types.length - 1] || types[0])?.id || "";
  }

  function openTxnTypeManagerModal(client, onSaved) {
    let types = loadTxnTypes(client);
    const bg = document.createElement("div");
    bg.className = "aud-modal-bg";

    const renderModal = () => {
      bg.innerHTML = `
        <div class="aud-modal" role="dialog" aria-modal="true" aria-label="${h(L("交易類型設定", "Transaction Types"))}">
          <div class="aud-modal-h">
            <h3>${h(L("交易類型設定 (Transaction Types)", "Transaction Types"))}</h3>
            <button type="button" class="btn small" id="audTtClose">&times;</button>
          </div>
          <div class="aud-modal-b">
            <p class="muted" style="margin:0;font-size:12.5px;">${h(L("管理銀行月結單的審計交易類型及自動分類關鍵字（以逗號分隔）。修改後將即時套用至表格。", "Manage audit transaction types and auto-classification keywords (comma-separated). Changes apply immediately to the statement table."))}</p>
            <div class="aud-tt-row" style="font-size:11.5px;font-weight:700;color:var(--muted,#64748b);">
              <span>${h(L("類型名稱", "Type Name"))}</span>
              <span>${h(L("自動匹配關鍵字（逗號分隔）", "Auto-match Keywords (comma-separated)"))}</span>
              <span></span>
            </div>
            <div id="audTtList" style="display:flex;flex-direction:column;gap:8px;">
              ${types.map((t, idx) => `
                <div class="aud-tt-row" data-tt-idx="${idx}">
                  <input type="text" data-tt-f="label" value="${h(isTc() ? (t.label_tc || t.label) : t.label)}" placeholder="${h(L("例如：銀行手續費", "e.g. Bank Charges"))}" />
                  <input type="text" data-tt-f="keywords" value="${h(t.keywords || "")}" placeholder="FPS, CHATS, TRANSFER" />
                  <button type="button" class="btn small" data-tt-del="${idx}" aria-label="Delete">${h(L("刪除", "Remove"))}</button>
                </div>`).join("")}
            </div>
            <div>
              <button type="button" class="btn small" id="audTtAdd">+ ${h(L("新增交易類型", "Add Transaction Type"))}</button>
            </div>
          </div>
          <div class="aud-modal-f">
            <button type="button" class="btn small" id="audTtReset">${h(L("重設為預設值", "Reset to Defaults"))}</button>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn small" id="audTtCancel">${h(L("取消", "Cancel"))}</button>
              <button type="button" class="btn small primary" id="audTtSave">${h(L("儲存並套用", "Save & Apply"))}</button>
            </div>
          </div>
        </div>
      `;

      const syncDom = () => {
        bg.querySelectorAll("[data-tt-idx]").forEach((row) => {
          const i = Number(row.dataset.ttIdx);
          if (!types[i]) return;
          const lbl = row.querySelector('[data-tt-f="label"]')?.value.trim() || "";
          const kws = row.querySelector('[data-tt-f="keywords"]')?.value.trim() || "";
          if (isTc()) {
            types[i].label_tc = lbl;
            if (!types[i].label) types[i].label = lbl;
          } else {
            types[i].label = lbl;
            if (!types[i].label_tc) types[i].label_tc = lbl;
          }
          types[i].keywords = kws;
        });
      };

      const close = () => bg.remove();
      bg.querySelector("#audTtClose").onclick = close;
      bg.querySelector("#audTtCancel").onclick = close;
      bg.onclick = (ev) => { if (ev.target === bg) close(); };

      bg.querySelector("#audTtAdd").onclick = () => {
        syncDom();
        types.push({ id: "custom_" + Date.now(), label: "", label_tc: "", keywords: "" });
        renderModal();
      };

      bg.querySelectorAll("[data-tt-del]").forEach((btn) => {
        btn.onclick = () => {
          syncDom();
          const idx = Number(btn.dataset.ttDel);
          types = types.filter((_, i) => i !== idx);
          renderModal();
        };
      });

      bg.querySelector("#audTtReset").onclick = () => {
        types = DEFAULT_TXN_TYPES.map((t) => ({ ...t }));
        renderModal();
      };

      bg.querySelector("#audTtSave").onclick = () => {
        syncDom();
        const cleaned = types.filter((t) => (t.label || t.label_tc || "").trim());
        if (!cleaned.length) {
          if (typeof showNotice === "function") showNotice(L("請保留至少一個交易類型。", "Keep at least one transaction type."), false);
          return;
        }
        saveTxnTypes(client, cleaned);
        close();
        if (typeof showNotice === "function") showNotice(L("已儲存交易類型設定。", "Transaction types saved."), true);
        if (typeof onSaved === "function") onSaved();
      };
    };

    renderModal();
    document.body.appendChild(bg);
  }

  function fmtAmt(v) {
    if (v === null || v === undefined || Number.isNaN(Number(v))) return "—";
    return Number(v).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function pickParsedSection(parsed, accountKey) {
    const secs = Array.isArray(parsed?.sections) ? parsed.sections : [];
    if (!secs.length) return parsed;
    const keyLow = String(accountKey || "").toLowerCase();
    const matched = secs.find((s) => {
      const nameLow = String(s.name || "").toLowerCase();
      return nameLow && (keyLow.includes(nameLow) || nameLow.includes(keyLow));
    });
    if (matched) return matched;
    // Try matching savings vs current keyword
    if (keyLow.includes("saving")) {
      const sav = secs.find((s) => /saving/i.test(String(s.name || "")));
      if (sav) return sav;
    }
    if (keyLow.includes("current")) {
      const cur = secs.find((s) => /current/i.test(String(s.name || "")));
      if (cur) return cur;
    }
    return secs[0];
  }

  async function renderAuditBankingPage(client) {
    hideChromeTitle();
    ensureAuditStyles();
    if (typeof window.jbAcctEnsureStyles === "function") window.jbAcctEnsureStyles();
    const main = document.getElementById("main");
    if (!main) return;
    if (!client) {
      main.innerHTML = `<div class="ios-sales ios-accounting"><div class="ios-card"><div class="ios-empty"><strong>${h(L("請先選擇客戶", "Select a client first"))}</strong></div></div></div>`;
      return;
    }
    main.innerHTML = `<div class="ios-sales ios-accounting"><p class="muted">${h(L("正在載入銀行月結單…", "Loading Banking Statements…"))}</p></div>`;

    try {
      const [pbc, rulesRes] = await Promise.all([
        fetchJson("/books/pbc-checklist?client=" + encodeURIComponent(client)),
        fetchJson("/books/audit-rules?client=" + encodeURIComponent(client)).catch(() => ({ rules: { related_parties: [] } })),
      ]);
      const relatedParties = Array.isArray(rulesRes?.rules?.related_parties) ? rulesRes.rules.related_parties : [];
      const cur = pbc.currency || "HKD";
      const accounts = pbc.bank_continuity?.accounts || [];
      if (bankingActiveAccIdx >= accounts.length) bankingActiveAccIdx = 0;

      const draw = () => {
        const activeAcc = accounts[bankingActiveAccIdx] || { account_key: L("主要銀行賬戶", "Primary Bank Account"), timeline: [], verified_count: 0 };
        const timeline = activeAcc.timeline || [];

        if (!bankingSelectedYm || !timeline.some((m) => m.ym === bankingSelectedYm)) {
          const firstWithData = timeline.find((m) => m.file_id || m.status !== "missing");
          bankingSelectedYm = firstWithData ? firstWithData.ym : (timeline[0]?.ym || "");
        }
        const selectedMonth = timeline.find((m) => m.ym === bankingSelectedYm) || null;

        const verifiedMap = loadVerifiedMonths(client);
        const accountPillsHtml = accounts.length
          ? `<div class="aud-bank-tabs">
              ${accounts.map((a, idx) => {
                const tl = a.timeline || [];
                const totalCnt = tl.length || 13;
                const verCnt = tl.filter((m) => Boolean(verifiedMap[verifiedMonthKey(a.account_key, m.ym)])).length;
                const allVer = totalCnt > 0 && verCnt >= totalCnt;
                const stateCls = allVer ? "done" : "pending";
                return `
                  <button type="button" class="aud-bank-pill ${stateCls}${idx === bankingActiveAccIdx ? " on" : ""}" data-aud-bank-idx="${idx}">
                    <span>${h(a.account_key)}</span>
                    <span class="aud-bank-cnt">(<span class="aud-cnt-num">${verCnt}</span>/${totalCnt})</span>
                  </button>`;
              }).join("")}
            </div>`
          : `<div class="aud-bank-tabs"><span class="muted" style="font-size:13px;">${h(L("尚未偵測到銀行月結單，請先匯入 PDF 月結單。", "No bank statements detected yet. Import a PDF statement to get started."))}</span></div>`;

        if (bankingMultiClientKey !== client) {
          bankingMultiClientKey = client;
          bankingMultiSelectedYms.clear();
          bankingLastClickedYm = "";
        }
        const validTimelineYms = new Set(timeline.map((m) => m.ym));
        for (const ym of Array.from(bankingMultiSelectedYms)) {
          if (!validTimelineYms.has(ym)) bankingMultiSelectedYms.delete(ym);
        }
        const multiCnt = bankingMultiSelectedYms.size;
        const monthsGridHtml = timeline.length
          ? `<div class="aud-months${multiCnt > 0 ? " has-multi" : ""}">
              ${timeline.map((m) => {
                const isAudVerified = Boolean(verifiedMap[verifiedMonthKey(activeAcc.account_key, m.ym)]);
                const cls = isAudVerified ? "ok"
                  : m.status === "verified" ? "imported"
                  : m.status === "mismatch" ? "bad"
                  : (m.status === "partial" || m.status === "imported_only") ? "warn"
                  : "missing";
                const icon = isAudVerified ? TICK_SVG
                  : m.status === "verified" ? TICK_SVG
                  : m.status === "mismatch" ? CROSS_SVG
                  : (m.status === "partial" || m.status === "imported_only") ? WARN_SVG
                  : "—";
                const stLabel = isAudVerified ? L("已核對", "Checked")
                  : m.status === "verified" ? L("已匯入", "Imported")
                  : m.status === "mismatch" ? L("結餘不符", "Break")
                  : m.status === "imported_only" ? L("缺漏", "Missing")
                  : m.status === "partial" ? L("缺結餘", "Partial")
                  : L("缺漏", "Missing");
                const isSel = selectedMonth && m.ym === selectedMonth.ym;
                const isMulti = bankingMultiSelectedYms.has(m.ym);
                const attnCnt = countAttentionForMonth(client, m.file_id, bankingActiveAccIdx);
                return `
                  <div role="button" tabindex="0" class="aud-month-tile ${cls}${m.is_post_ye ? " post-ye" : ""}${isSel ? " selected" : ""}${isMulti ? " multi-selected" : ""}" data-aud-month="${h(m.ym)}" title="${h(m.file_name || m.ym)}">
                    <input type="checkbox" class="aud-month-chk" data-aud-month-chk="${h(m.ym)}"${isMulti ? " checked" : ""} aria-label="${h(L(`選擇 ${m.ym}`, `Select ${m.ym}`))}" />
                    <span class="aud-month-ym">${h(m.ym)}</span>
                    ${m.is_post_ye ? `<span class="aud-month-tag">${h(L("期後", "Post-YE"))}</span>` : ""}
                    <span class="aud-month-icon ${cls}">${icon}</span>
                    <span class="aud-month-st">${h(stLabel)}</span>
                    <span class="aud-month-attn" data-aud-month-attn="${h(m.ym)}"${attnCnt > 0 ? "" : " hidden"}>⚠ ${attnCnt}</span>
                  </div>`;
              }).join("")}
            </div>
            ${multiCnt > 0
              ? `<div class="aud-month-bulk-bar" id="audMonthBulkBar">
                  <div class="aud-bulk-info">
                    <span>${h(L(`已選擇 ${multiCnt} 個月份`, `${multiCnt} ${multiCnt === 1 ? "month" : "months"} selected`))}</span>
                  </div>
                  <div class="aud-bulk-actions">
                    <button type="button" class="btn sm aud-btn-verified" id="audBulkCheckBtn">${TICK_SVG} ${h(L("標記已核對", "Check"))}</button>
                    <button type="button" class="btn sm" id="audBulkUncheckBtn">${h(L("取消核對", "Uncheck"))}</button>
                    <button type="button" class="btn sm" id="audBulkSelectAllBtn">${h(L("全選", "Select all"))}</button>
                    <button type="button" class="btn sm" id="audBulkClearBtn">${h(L("清除", "Clear"))}</button>
                  </div>
                </div>`
              : ""}`
          : "";

        let selectedSummaryHtml = "";
        const selectedVersions = selectedMonth?.file_id ? loadStmtVersions(client, activeAcc.account_key, selectedMonth.file_id) : [];
        if (bankingSelectedVersionId && !selectedVersions.some((v) => v.id === bankingSelectedVersionId)) {
          bankingSelectedVersionId = selectedVersions[0]?.id || "";
        }
        if (!bankingSelectedVersionId && selectedVersions.length) {
          bankingSelectedVersionId = selectedVersions[0].id;
        }
        const activeVersion = selectedVersions.find((v) => v.id === bankingSelectedVersionId) || null;

        if (selectedMonth) {
          const intBadge = selectedMonth.internal_balanced === true
            ? `<span class="aud-pill ok">${TICK_SVG} 0.00</span>`
            : selectedMonth.internal_balanced === false
              ? `<span class="aud-pill bad">${CROSS_SVG} ${h(fmtAmt(selectedMonth.internal_variance))}</span>`
              : `<span class="aud-pill na">—</span>`;
          const contBadge = selectedMonth.continuity_ok === true
            ? `<span class="aud-pill ok">${TICK_SVG} 0.00</span>`
            : selectedMonth.continuity_ok === false
              ? `<span class="aud-pill bad">${CROSS_SVG} ${h(fmtAmt(selectedMonth.continuity_variance))}</span>`
              : selectedMonth.status === "missing"
                ? `<span class="aud-pill bad">${h(L("欠交", "Missing"))}</span>`
                : `<span class="aud-pill na">${h(selectedMonth.prev_ym ? "—" : L("首月基準", "Baseline"))}</span>`;

          const activeVerLabel = activeVersion && bankingSelectedVersionId !== "__live__"
            ? `v${activeVersion.version} (${fmtDateTime(activeVersion.created_at, true)})`
            : L("即時解析 (Live)", "Live Parsed");

          const verPickerHtml = selectedVersions.length
            ? `<div class="aud-ver-wrap">
                <button type="button" class="aud-ver-trigger" id="audVerTriggerBtn" aria-haspopup="menu" aria-expanded="false" title="${h(L("切換或刪除 AI 分析版本", "Switch or delete AI Analysis versions"))}">
                  <span>${h(activeVerLabel)}</span>
                  <span style="font-size:10px;opacity:.75;">▾</span>
                </button>
                <div class="aud-ver-menu" id="audVerMenu" hidden>
                  ${selectedVersions.map((v) => {
                    const ts = v.created_at ? fmtDateTime(v.created_at, true) : "";
                    const metaBits = [ts, v.model || "", v.note || ""].filter(Boolean).join(" · ");
                    const isOn = v.id === bankingSelectedVersionId;
                    return `
                      <div class="aud-ver-item${isOn ? " on" : ""}">
                        <button type="button" class="aud-ver-pick" data-aud-ver-pick="${h(v.id)}">
                          <strong>v${h(v.version)}${isOn ? " ✓" : ""}</strong>
                          <span>${h(metaBits)}</span>
                        </button>
                        <button type="button" class="aud-ver-del" data-aud-ver-del="${h(v.id)}" title="${h(L(`刪除 v${v.version}`, `Delete v${v.version}`))}" aria-label="${h(L(`刪除 v${v.version}`, `Delete v${v.version}`))}">✕</button>
                      </div>`;
                  }).join("")}
                  <div style="border-top:1px solid var(--border,#e5e7eb);margin:4px 0;"></div>
                  <div class="aud-ver-item${bankingSelectedVersionId === "__live__" ? " on" : ""}">
                    <button type="button" class="aud-ver-pick" data-aud-ver-pick="__live__">
                      <strong>${h(L("即時解析 (Live)", "Live Parsed"))}${bankingSelectedVersionId === "__live__" ? " ✓" : ""}</strong>
                      <span>${h(L("原始 PDF 解析結果", "Raw parsed PDF lines"))}</span>
                    </button>
                  </div>
                </div>
              </div>`
            : "";

          const aiSummaryHtml = activeVersion && bankingSelectedVersionId !== "__live__" && activeVersion.summary
            ? `<div class="aud-ai-summary-bar">
                <span class="ios-badge">v${h(activeVersion.version)}${activeVersion.model ? ` · ${h(activeVersion.model)}` : ""}</span>
                <span>${h(activeVersion.summary)}</span>
              </div>`
            : "";

          selectedSummaryHtml = `
            <div class="aud-stmt-bar">
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                <strong style="font-size:15px;">${h(selectedMonth.ym)}</strong>
                ${selectedMonth.is_post_ye ? `<span class="aud-month-tag">${h(L("期後", "Post-YE"))}</span>` : ""}
                ${selectedMonth.file_id && selectedMonth.file_name
                  ? `<button type="button" class="aud-pdf-link-btn" id="audTogglePdfBtn" title="${h(L("點擊於右側預覽 PDF 月結單", "Click to preview PDF statement in right panel"))}">📄 ${h(selectedMonth.file_name)} <span style="font-size:11px;font-weight:500;opacity:.8;">${h(bankingPdfOpen ? L("(隱藏預覽)", "(Hide preview)") : L("(右側檢視)", "(Side preview)"))}</span></button>`
                  : `<span class="muted" style="font-size:12.5px;">${h(L("未附月結單檔案", "No statement file"))}</span>`}
                <button type="button" class="btn small" id="audReplaceStmtBtn" style="height:28px;min-height:28px;padding:0 12px;font-size:12px;" title="${h(L("匯入新月結單並覆蓋現有檔案", "Import a new statement file to overwrite the current one"))}">${h(L("匯入", "Import"))}</button>
                <input type="file" id="audReplaceStmtInput" accept=".pdf,.png,.jpg,.jpeg,.webp" hidden />
                ${verPickerHtml}
              </div>
            </div>
            ${aiSummaryHtml}`;
        }

        const filterTypeOptions = loadTxnTypes(client).map((t) => {
          const lbl = isTc() ? (t.label_tc || t.label) : (t.label || t.label_tc);
          return `<option value="${h(t.id)}"${bankingFilters.type === t.id ? " selected" : ""}>${h(lbl)}</option>`;
        }).join("");

        const topFilterBarHtml = `
          <div class="aud-filter-bar">
            <select id="audFltType" aria-label="${h(L("篩選類型", "Filter by Type"))}">
              <option value="">${h(L("類型：全部", "Type: All"))}</option>
              ${filterTypeOptions}
            </select>
            <select id="audFltAttn" aria-label="${h(L("篩選需跟進", "Filter by Attention"))}">
              <option value=""${bankingFilters.attention === "" ? " selected" : ""}>${h(L("需跟進：全部", "Attention: All"))}</option>
              <option value="flagged"${bankingFilters.attention === "flagged" ? " selected" : ""}>${h(L("需跟進：已標記", "Attention: Flagged"))}</option>
              <option value="unflagged"${bankingFilters.attention === "unflagged" ? " selected" : ""}>${h(L("需跟進：未標記", "Attention: Unflagged"))}</option>
            </select>
            <select id="audFltDep" aria-label="${h(L("篩選存入", "Filter by Deposit"))}">
              <option value=""${bankingFilters.deposit === "" ? " selected" : ""}>${h(L("存入：全部", "Deposit: All"))}</option>
              <option value="has"${bankingFilters.deposit === "has" ? " selected" : ""}>${h(L("存入：有金額", "Deposit: Has amount"))}</option>
              <option value="checked"${bankingFilters.deposit === "checked" ? " selected" : ""}>${h(L("存入：已勾選收入", "Deposit: Checked"))}</option>
              <option value="unchecked"${bankingFilters.deposit === "unchecked" ? " selected" : ""}>${h(L("存入：未勾選", "Deposit: Unchecked"))}</option>
            </select>
            <select id="audFltWd" aria-label="${h(L("篩選提取", "Filter by Withdrawal"))}">
              <option value=""${bankingFilters.withdrawal === "" ? " selected" : ""}>${h(L("提取：全部", "Withdrawal: All"))}</option>
              <option value="has"${bankingFilters.withdrawal === "has" ? " selected" : ""}>${h(L("提取：有金額", "Withdrawal: Has amount"))}</option>
              <option value="checked"${bankingFilters.withdrawal === "checked" ? " selected" : ""}>${h(L("提取：已勾選開支", "Withdrawal: Checked"))}</option>
              <option value="unchecked"${bankingFilters.withdrawal === "unchecked" ? " selected" : ""}>${h(L("提取：未勾選", "Withdrawal: Unchecked"))}</option>
            </select>
            <input type="search" id="audFltSearch" value="${h(bankingFilters.search)}" placeholder="${h(L("搜尋日期、交易詳情、金額…", "Search date, details, amount…"))}" aria-label="${h(L("搜尋交易", "Search transactions"))}" />
            <button type="button" class="btn small" id="audFltClear" hidden>${h(L("清除", "Clear"))}</button>
          </div>`;

        main.innerHTML = `
          <div class="ios-sales ios-accounting">
            <div class="ios-title-row">
              <div>
                <h1>${h(L("銀行月結單", "Banking"))}</h1>
              </div>
              <div class="ios-actions ios-inv-title-actions">
                <div class="ios-popover ios-inv-new">
                  <button type="button" class="btn" id="audBankMoreBtn" data-invoice-more aria-haspopup="menu" aria-expanded="false" aria-label="${h(L("更多操作", "More actions"))}">⋮</button>
                  <div class="ios-popover-menu" id="audBankMoreMenu" hidden>
                    <button type="button" id="audImportBankPdfBtn">${h(L("匯入 PDF 月結單", "Import PDF Statement"))}</button>
                    <button type="button" data-jump="bank">${h(L("銀行對賬", "Bank Reconciliation"))}</button>
                    <button type="button" id="audTxnTypeBtn">${h(L("交易類型", "Transaction Type"))}</button>
                  </div>
                </div>
                <button type="button" class="btn primary" id="audAnalyzeBtn">${h(L("AI 分析", "AI Analysis"))}</button>
              </div>
            </div>

            ${topFilterBarHtml}

            <div class="ios-card">
              ${accountPillsHtml}
              ${monthsGridHtml}
              ${selectedSummaryHtml}
              <div id="audBankStmtBody" style="padding:0;"></div>
            </div>
          </div>
        `;

        main.querySelectorAll("[data-aud-bank-idx]").forEach((btn) => {
          btn.addEventListener("click", () => {
            bankingActiveAccIdx = Number(btn.dataset.audBankIdx) || 0;
            bankingSelectedVersionId = "";
            bankingMultiSelectedYms.clear();
            bankingLastClickedYm = "";
            draw();
          });
        });

        main.querySelectorAll("[data-aud-month-chk]").forEach((chk) => {
          chk.addEventListener("click", (ev) => {
            ev.stopPropagation();
            const ym = chk.dataset.audMonthChk || "";
            if (!ym) return;
            if (ev.shiftKey && bankingLastClickedYm && timeline.length) {
              const yms = timeline.map((m) => m.ym);
              const i1 = yms.indexOf(bankingLastClickedYm);
              const i2 = yms.indexOf(ym);
              if (i1 !== -1 && i2 !== -1) {
                const [lo, hi] = i1 <= i2 ? [i1, i2] : [i2, i1];
                for (let k = lo; k <= hi; k += 1) bankingMultiSelectedYms.add(yms[k]);
              }
            } else if (chk.checked) {
              bankingMultiSelectedYms.add(ym);
            } else {
              bankingMultiSelectedYms.delete(ym);
            }
            bankingLastClickedYm = ym;
            draw();
          });
        });

        main.querySelectorAll("[data-aud-month]").forEach((tile) => {
          const handleTileActivate = (ev) => {
            if (ev.target && ev.target.closest("[data-aud-month-chk]")) return;
            const ym = tile.dataset.audMonth || "";
            if (!ym) return;
            if (ev.shiftKey && timeline.length) {
              const anchor = bankingLastClickedYm || bankingSelectedYm || ym;
              const yms = timeline.map((m) => m.ym);
              const i1 = yms.indexOf(anchor);
              const i2 = yms.indexOf(ym);
              if (i1 !== -1 && i2 !== -1) {
                const [lo, hi] = i1 <= i2 ? [i1, i2] : [i2, i1];
                for (let k = lo; k <= hi; k += 1) bankingMultiSelectedYms.add(yms[k]);
              } else {
                bankingMultiSelectedYms.add(ym);
              }
              bankingLastClickedYm = ym;
              draw();
              return;
            }
            if (ev.metaKey || ev.ctrlKey) {
              if (bankingMultiSelectedYms.has(ym)) bankingMultiSelectedYms.delete(ym);
              else bankingMultiSelectedYms.add(ym);
              bankingLastClickedYm = ym;
              draw();
              return;
            }
            bankingSelectedYm = ym;
            bankingLastClickedYm = ym;
            bankingSelectedVersionId = "";
            draw();
          };
          tile.addEventListener("click", handleTileActivate);
          tile.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter" || ev.key === " ") {
              ev.preventDefault();
              handleTileActivate(ev);
            }
          });
        });

        main.querySelector("#audBulkCheckBtn")?.addEventListener("click", () => {
          if (!activeAcc || !bankingMultiSelectedYms.size) return;
          const nowIso = new Date().toISOString();
          const count = bankingMultiSelectedYms.size;
          for (const ym of bankingMultiSelectedYms) {
            verifiedMap[verifiedMonthKey(activeAcc.account_key, ym)] = nowIso;
          }
          saveVerifiedMonths(client, verifiedMap);
          bankingMultiSelectedYms.clear();
          if (typeof showNotice === "function") {
            showNotice(L(`已標記 ${count} 個月份為已核對。`, `Marked ${count} ${count === 1 ? "month" : "months"} as Checked.`), true);
          }
          draw();
        });

        main.querySelector("#audBulkUncheckBtn")?.addEventListener("click", () => {
          if (!activeAcc || !bankingMultiSelectedYms.size) return;
          const count = bankingMultiSelectedYms.size;
          for (const ym of bankingMultiSelectedYms) {
            delete verifiedMap[verifiedMonthKey(activeAcc.account_key, ym)];
          }
          saveVerifiedMonths(client, verifiedMap);
          bankingMultiSelectedYms.clear();
          if (typeof showNotice === "function") {
            showNotice(L(`已取消 ${count} 個月份的核對狀態。`, `Unchecked ${count} ${count === 1 ? "month" : "months"}.`), true);
          }
          draw();
        });

        main.querySelector("#audBulkSelectAllBtn")?.addEventListener("click", () => {
          timeline.forEach((m) => bankingMultiSelectedYms.add(m.ym));
          draw();
        });

        main.querySelector("#audBulkClearBtn")?.addEventListener("click", () => {
          bankingMultiSelectedYms.clear();
          draw();
        });

        const verBtn = main.querySelector("#audVerTriggerBtn");
        const verMenu = main.querySelector("#audVerMenu");
        verBtn?.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (!verMenu) return;
          verMenu.hidden = !verMenu.hidden;
          verBtn.setAttribute("aria-expanded", String(!verMenu.hidden));
        });
        if (!window.__jbAuditVerMenuOutside) {
          window.__jbAuditVerMenuOutside = true;
          document.addEventListener("click", (ev) => {
            const m = document.getElementById("audVerMenu");
            const b = document.getElementById("audVerTriggerBtn");
            if (!m || m.hidden || ev.target.closest("#audVerMenu, #audVerTriggerBtn")) return;
            m.hidden = true;
            b?.setAttribute("aria-expanded", "false");
          });
        }
        main.querySelectorAll("[data-aud-ver-pick]").forEach((btn) => {
          btn.addEventListener("click", () => {
            bankingSelectedVersionId = btn.dataset.audVerPick || "";
            draw();
          });
        });
        main.querySelectorAll("[data-aud-ver-del]").forEach((btn) => {
          btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            if (!selectedMonth?.file_id) return;
            const delId = btn.dataset.audVerDel;
            const curList = loadStmtVersions(client, activeAcc.account_key, selectedMonth.file_id);
            const nextList = curList.filter((v) => v.id !== delId);
            saveStmtVersions(client, activeAcc.account_key, selectedMonth.file_id, nextList);
            if (bankingSelectedVersionId === delId) {
              bankingSelectedVersionId = nextList[0]?.id || "__live__";
            }
            if (typeof showNotice === "function") showNotice(L("已刪除所選版本。", "Version deleted."), true);
            draw();
          });
        });

        syncAuditPdfDrawer(selectedMonth?.file_id, selectedMonth?.file_name, () => draw());

        main.querySelector("#audTogglePdfBtn")?.addEventListener("click", () => {
          bankingPdfOpen = !bankingPdfOpen;
          draw();
        });

        const moreBtn = main.querySelector("#audBankMoreBtn");
        const moreMenu = main.querySelector("#audBankMoreMenu");
        moreBtn?.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (!moreMenu) return;
          moreMenu.hidden = !moreMenu.hidden;
          moreBtn.setAttribute("aria-expanded", String(!moreMenu.hidden));
        });
        moreMenu?.addEventListener("click", () => {
          moreMenu.hidden = true;
          moreBtn?.setAttribute("aria-expanded", "false");
        });
        if (!window.__jbAuditBankMoreOutside) {
          window.__jbAuditBankMoreOutside = true;
          document.addEventListener("click", (ev) => {
            const m = document.getElementById("audBankMoreMenu");
            const b = document.getElementById("audBankMoreBtn");
            if (!m || m.hidden || ev.target.closest("#audBankMoreMenu, #audBankMoreBtn")) return;
            m.hidden = true;
            b?.setAttribute("aria-expanded", "false");
          });
        }

        main.querySelector("#audTxnTypeBtn")?.addEventListener("click", () => {
          openTxnTypeManagerModal(client, () => draw());
        });

        main.querySelector("#audAnalyzeBtn")?.addEventListener("click", () => {
          openBankAiAnalysisModal({
            client,
            activeAcc,
            timeline,
            selectedMonth,
            relatedParties,
            onCreated: (ym, verId) => {
              bankingSelectedYm = ym;
              bankingSelectedVersionId = verId;
              draw();
            },
          });
        });

        main.querySelector("#audImportBankPdfBtn")?.addEventListener("click", () => {
          if (typeof window.jbOpenBankPdfImport === "function") {
            window.jbOpenBankPdfImport(client, "", () => renderAuditBankingPage(client));
          } else if (typeof selectTab === "function") {
            selectTab("bank");
          }
        });

        const replaceBtn = main.querySelector("#audReplaceStmtBtn");
        const replaceInput = main.querySelector("#audReplaceStmtInput");

        const extractYmFromParsed = (parsed, fname) => {
          const yms = new Set();
          const addDate = (d) => {
            const m = String(d || "").match(/\b(20\d{2})[-/](\d{1,2})\b/);
            if (m) yms.add(`${m[1]}-${String(Number(m[2])).padStart(2, "0")}`);
          };
          addDate(parsed?.statement_date);
          addDate(parsed?.period_end);
          addDate(parsed?.period_start);
          const allLines = [
            ...(Array.isArray(parsed?.lines) ? parsed.lines : []),
            ...((Array.isArray(parsed?.sections) ? parsed.sections : []).flatMap((s) => Array.isArray(s.lines) ? s.lines : [])),
          ];
          for (const l of allLines) addDate(l?.date);
          if (!yms.size && fname) {
            const fm = String(fname).match(/(20\d{2})[-_.]?(\d{1,2})(?!\d)/);
            if (fm && Number(fm[2]) >= 1 && Number(fm[2]) <= 12) {
              yms.add(`${fm[1]}-${String(Number(fm[2])).padStart(2, "0")}`);
            }
          }
          return [...yms];
        };

        const validateUploadedStatement = async (newFileId, newFileName, isNewUpload) => {
          const targetYm = selectedMonth?.ym || "";
          const pr = await fetch("/books/bank-statement/parse", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ client: String(client), file_id: newFileId }),
          });
          const parsed = pr.ok ? await pr.json().catch(() => null) : null;
          const allLines = [
            ...(Array.isArray(parsed?.lines) ? parsed.lines : []),
            ...((Array.isArray(parsed?.sections) ? parsed.sections : []).flatMap((s) => Array.isArray(s.lines) ? s.lines : [])),
          ];
          const looksLikeStmt = Boolean(
            parsed && (
              allLines.length > 0 ||
              parsed.opening_balance != null ||
              parsed.closing_balance != null ||
              (Array.isArray(parsed.sections) && parsed.sections.some((s) => s.opening_balance != null || s.closing_balance != null))
            )
          );
          const detectedYms = extractYmFromParsed(parsed, newFileName);
          const ymMatches = !targetYm || detectedYms.includes(targetYm);
          if (!looksLikeStmt || !ymMatches) {
            if (isNewUpload && newFileId) {
              await fetch("/books/files", {
                method: "DELETE",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ ids: [newFileId], unlink_records: true }),
              }).catch(() => {});
            }
            const detectedNote = detectedYms.length
              ? L(`（偵測到月份：${detectedYms.join(", ")}）`, ` (detected: ${detectedYms.join(", ")})`)
              : "";
            throw new Error(
              L(
                `上載的銀行月結單不正確${detectedNote}，請上載 ${targetYm} 的銀行月結單。`,
                `Incorrect bank statement uploaded${detectedNote}. Please upload the ${targetYm} bank statement.`
              )
            );
          }
        };

        const openOverwriteConfirm = ({ newFileName, onConfirm }) => {
          if (!selectedMonth) return;
          const oldName = selectedMonth.file_name || selectedMonth.ym;
          const hasOld = Boolean(selectedMonth.file_id);
          const bg = document.createElement("div");
          bg.className = "aud-modal-bg";
          bg.style.cssText = "align-items:center;justify-content:center;padding:16px;";
          bg.innerHTML = `
            <div style="width:min(440px,100%);background:#fff;border-radius:16px;border:1px solid #e2e8f0;box-shadow:0 20px 50px rgba(15,23,42,.22);overflow:hidden;">
              <div style="padding:16px 20px;border-bottom:1px solid #f1f5f9;display:flex;align-items:center;justify-content:space-between;">
                <strong style="font-size:15px;color:#0f172a;">${h(L("確認覆蓋月結單", "Confirm Overwrite"))}</strong>
                <button type="button" class="btn small" data-cancel style="height:26px;min-height:26px;width:26px;padding:0;">&times;</button>
              </div>
              <div style="padding:16px 20px;font-size:13.5px;color:#334155;line-height:1.5;">
                ${hasOld
                  ? h(L(`確定要以「${newFileName}」覆蓋「${oldName}」（${selectedMonth.ym}）嗎？原有的月結單檔案將會被取代。`, `Overwrite "${oldName}" (${selectedMonth.ym}) with "${newFileName}"? The existing statement file will be replaced.`))
                  : h(L(`確定要匯入「${newFileName}」至 ${selectedMonth.ym} 嗎？`, `Import "${newFileName}" for ${selectedMonth.ym}?`))}
                <div data-err style="display:none;margin-top:12px;padding:10px 12px;border-radius:10px;background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;font-size:13px;font-weight:500;"></div>
              </div>
              <div style="padding:12px 20px;border-top:1px solid #f1f5f9;background:#fafbfc;display:flex;justify-content:flex-end;gap:8px;">
                <button type="button" class="btn small" data-cancel>${h(L("取消", "Cancel"))}</button>
                <button type="button" class="btn small primary" data-confirm>${h(L("確認覆蓋", "Overwrite"))}</button>
              </div>
            </div>`;
          document.body.appendChild(bg);
          const closeConfirm = () => bg.remove();
          bg.querySelectorAll("[data-cancel]").forEach((b) => b.addEventListener("click", closeConfirm));
          bg.addEventListener("click", (ev) => { if (ev.target === bg) closeConfirm(); });
          bg.querySelector("[data-confirm]")?.addEventListener("click", async (ev) => {
            const btn = ev.currentTarget;
            const errBox = bg.querySelector("[data-err]");
            if (errBox) { errBox.style.display = "none"; errBox.textContent = ""; }
            btn.disabled = true;
            btn.textContent = L("驗證並匯入中…", "Validating…");
            try {
              await onConfirm();
              closeConfirm();
              if (typeof showNotice === "function") {
                showNotice(L(`已成功覆蓋並匯入「${newFileName}」。`, `Statement replaced with "${newFileName}".`), true);
              }
              closeAuditPdfDrawer();
              bankingPdfOpen = false;
              await renderAuditBankingPage(client);
            } catch (err) {
              btn.disabled = false;
              btn.textContent = L("確認覆蓋", "Overwrite");
              const msg = err.message || String(err);
              if (errBox) { errBox.textContent = msg; errBox.style.display = "block"; }
              if (typeof showNotice === "function") showNotice(msg, false);
            }
          });
        };

        const openFilesPickerModal = async () => {
          const bg = document.createElement("div");
          bg.className = "aud-modal-bg";
          bg.style.cssText = "align-items:center;justify-content:center;padding:16px;";
          bg.innerHTML = `
            <div style="width:min(580px,100%);max-height:82vh;background:#fff;border-radius:16px;border:1px solid #e2e8f0;box-shadow:0 20px 50px rgba(15,23,42,.22);display:flex;flex-direction:column;overflow:hidden;">
              <div style="padding:14px 18px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;">
                <strong style="font-size:15px;color:#0f172a;">📁 ${h(L("從 Files 模組選擇月結單", "Import from Files"))}</strong>
                <button type="button" class="btn small" data-close style="height:26px;min-height:26px;width:26px;padding:0;">&times;</button>
              </div>
              <div style="padding:10px 18px;border-bottom:1px solid #f1f5f9;background:#f8fafc;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <select id="audImpClientSel" style="padding:6px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:12.5px;"></select>
                <div id="audImpCrumb" style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;font-size:12.5px;"></div>
              </div>
              <div id="audImpList" style="flex:1 1 auto;overflow-y:auto;padding:8px 14px;min-height:240px;">
                <p class="muted" style="text-align:center;padding:24px;">${h(L("載入檔案中…", "Loading files…"))}</p>
              </div>
              <div style="padding:10px 18px;border-top:1px solid #f1f5f9;background:#fafbfc;display:flex;justify-content:flex-end;">
                <button type="button" class="btn small" data-close>${h(L("取消", "Cancel"))}</button>
              </div>
            </div>`;
          document.body.appendChild(bg);
          const closeMe = () => bg.remove();
          bg.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", closeMe));
          bg.addEventListener("click", (ev) => { if (ev.target === bg) closeMe(); });

          const [folders, clients] = await Promise.all([
            fetch("/books/file-folders").then((r) => r.ok ? r.json() : []).catch(() => []),
            fetch("/books/api/list_clients").then((r) => r.ok ? r.json() : []).catch(() => []),
          ]);
          const allFolders = Array.isArray(folders) ? folders : [];
          const allClients = Array.isArray(clients) ? clients : [];
          let curClientVal = String(client || "unassigned");
          let stack = [];

          const selEl = bg.querySelector("#audImpClientSel");
          const crumbEl = bg.querySelector("#audImpCrumb");
          const listEl = bg.querySelector("#audImpList");
          if (selEl) {
            selEl.innerHTML = `<option value="unassigned">${h(L("未分類 (Unassigned)", "Unassigned"))}</option>` +
              allClients.map((c) => `<option value="${c.id}">${h(c.name)}</option>`).join("");
            selEl.value = allClients.some((c) => String(c.id) === curClientVal) ? curClientVal : "unassigned";
            curClientVal = selEl.value;
          }

          const renderDir = async () => {
            if (crumbEl) {
              crumbEl.innerHTML = `<button type="button" class="btn small" data-depth="0" style="height:24px;min-height:24px;padding:0 8px;font-size:12px;">Root</button>` +
                stack.map((s, idx) => `<span style="color:#94a3b8;">/</span><button type="button" class="btn small" data-depth="${idx + 1}" style="height:24px;min-height:24px;padding:0 8px;font-size:12px;">${h(s.name)}</button>`).join("");
            }
            const curFolderId = stack.length ? stack[stack.length - 1].id : null;
            const cidNum = curClientVal === "unassigned" ? null : Number(curClientVal);
            const subFolders = allFolders.filter((f) => (f.parent_id || null) === curFolderId && (f.client_id == null ? null : Number(f.client_id)) === cidNum);
            const qs = curFolderId ? ("folder=" + encodeURIComponent(curFolderId)) : ("client=" + encodeURIComponent(curClientVal));
            const files = await fetch("/books/files?" + qs).then((r) => r.ok ? r.json() : []).catch(() => []);
            const fileList = Array.isArray(files) ? files : [];

            if (!subFolders.length && !fileList.length) {
              listEl.innerHTML = `<p class="muted" style="text-align:center;padding:24px;">${h(L("此資料夾暫無檔案或子資料夾。", "No files or folders here."))}</p>`;
              return;
            }
            const fHtml = subFolders.map((f) => `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-bottom:1px solid #f1f5f9;">
                <button type="button" data-open-folder="${h(f.id)}" style="flex:1;text-align:left;border:0;background:transparent;font:inherit;font-size:13px;font-weight:500;color:#0f172a;cursor:pointer;display:flex;align-items:center;gap:8px;"><span>📁</span><span>${h(f.name)}</span></button>
                <span class="muted" style="font-size:12px;">›</span>
              </div>`).join("");
            const docHtml = fileList.map((f) => `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-bottom:1px solid #f1f5f9;">
                <span style="flex:1;font-size:13px;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">📄 ${h(f.name)}</span>
                <button type="button" class="btn small primary" data-pick-file="${h(f.id)}" data-pick-name="${h(f.name)}" data-pick-mime="${h(f.mime || "application/pdf")}" style="height:26px;min-height:26px;padding:0 12px;font-size:12px;">${h(L("選擇", "Select"))}</button>
              </div>`).join("");
            listEl.innerHTML = fHtml + docHtml;
          };

          selEl?.addEventListener("change", () => { curClientVal = selEl.value; stack = []; renderDir(); });
          crumbEl?.addEventListener("click", (ev) => {
            const b = ev.target.closest("[data-depth]");
            if (!b) return;
            stack = stack.slice(0, Number(b.dataset.depth));
            renderDir();
          });
          listEl?.addEventListener("click", (ev) => {
            const fo = ev.target.closest("[data-open-folder]");
            if (fo) {
              const hit = allFolders.find((x) => x.id === fo.dataset.openFolder);
              if (hit) { stack.push({ id: hit.id, name: hit.name }); renderDir(); }
              return;
            }
            const pk = ev.target.closest("[data-pick-file]");
            if (pk) {
              const pickedId = pk.dataset.pickFile;
              const pickedName = pk.dataset.pickName || "statement.pdf";
              const pickedMime = pk.dataset.pickMime || "application/pdf";
              closeMe();
              openOverwriteConfirm({
                newFileName: pickedName,
                onConfirm: async () => {
                  const fileResp = await fetch("/books/files/" + encodeURIComponent(pickedId) + "?inline=1");
                  if (!fileResp.ok) throw new Error("Failed to read selected file from Files");
                  const blob = await fileResp.blob();
                  const qs = new URLSearchParams({ client: String(client), bucket: "02_BANKING", name: pickedName });
                  const ur = await fetch("/books/files/smart-upload?" + qs.toString(), {
                    method: "POST",
                    headers: { "content-type": pickedMime },
                    body: blob,
                  });
                  const uj = await ur.json().catch(() => ({}));
                  if (!ur.ok) throw new Error(uj.error || "Import failed");
                  await validateUploadedStatement(uj.id, pickedName, !uj.duplicate);
                  if (uj.duplicate && uj.id) {
                    await fetch("/books/files/recategorize", {
                      method: "POST",
                      headers: { "content-type": "application/json" },
                      body: JSON.stringify({ file_id: uj.id, bucket_key: "02_BANKING" }),
                    }).catch(() => {});
                  }
                  if (selectedMonth.file_id && String(selectedMonth.file_id) !== String(uj.id)) {
                    await fetch("/books/files", {
                      method: "DELETE",
                      headers: { "content-type": "application/json" },
                      body: JSON.stringify({ ids: [selectedMonth.file_id], unlink_records: true }),
                    }).catch(() => {});
                  }
                },
              });
            }
          });
          renderDir();
        };

        replaceBtn?.addEventListener("click", () => {
          const bg = document.createElement("div");
          bg.className = "aud-modal-bg";
          bg.style.cssText = "align-items:center;justify-content:center;padding:16px;";
          bg.innerHTML = `
            <div style="width:min(420px,100%);background:#fff;border-radius:16px;border:1px solid #e2e8f0;box-shadow:0 20px 50px rgba(15,23,42,.22);overflow:hidden;">
              <div style="padding:16px 20px;border-bottom:1px solid #f1f5f9;display:flex;align-items:center;justify-content:space-between;">
                <strong style="font-size:15px;color:#0f172a;">${h(L("選擇匯入來源", "Import Statement From"))}</strong>
                <button type="button" class="btn small" data-cancel style="height:26px;min-height:26px;width:26px;padding:0;">&times;</button>
              </div>
              <div style="padding:18px 20px;display:flex;flex-direction:column;gap:10px;">
                <button type="button" class="btn" data-src="files" style="justify-content:flex-start;height:44px;padding:0 16px;gap:10px;font-size:13.5px;">
                  <span>📁</span><span>${h(L("從 Files 模組匯入", "Import from Files"))}</span>
                </button>
                <button type="button" class="btn" data-src="local" style="justify-content:flex-start;height:44px;padding:0 16px;gap:10px;font-size:13.5px;">
                  <span>💻</span><span>${h(L("從本機電腦上載", "Import from Local Computer"))}</span>
                </button>
              </div>
              <div style="padding:10px 20px;border-top:1px solid #f1f5f9;background:#fafbfc;display:flex;justify-content:flex-end;">
                <button type="button" class="btn small" data-cancel>${h(L("取消", "Cancel"))}</button>
              </div>
            </div>`;
          document.body.appendChild(bg);
          const closeSrc = () => bg.remove();
          bg.querySelectorAll("[data-cancel]").forEach((b) => b.addEventListener("click", closeSrc));
          bg.addEventListener("click", (ev) => { if (ev.target === bg) closeSrc(); });
          bg.querySelector('[data-src="files"]')?.addEventListener("click", () => { closeSrc(); openFilesPickerModal(); });
          bg.querySelector('[data-src="local"]')?.addEventListener("click", () => {
            closeSrc();
            if (replaceInput) { replaceInput.value = ""; replaceInput.click(); }
          });
        });

        replaceInput?.addEventListener("change", () => {
          const file = replaceInput.files && replaceInput.files[0];
          if (!file || !selectedMonth) return;
          openOverwriteConfirm({
            newFileName: file.name,
            onConfirm: async () => {
              const qs = new URLSearchParams({ client: String(client), bucket: "02_BANKING", name: file.name });
              const ur = await fetch("/books/files/smart-upload?" + qs.toString(), {
                method: "POST",
                headers: { "content-type": file.type || "application/pdf" },
                body: file,
              });
              const uj = await ur.json().catch(() => ({}));
              if (!ur.ok) throw new Error(uj.error || "Upload failed");
              await validateUploadedStatement(uj.id, file.name, !uj.duplicate);
              if (uj.duplicate && uj.id) {
                await fetch("/books/files/recategorize", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ file_id: uj.id, bucket_key: "02_BANKING" }),
                }).catch(() => {});
              }
              if (selectedMonth.file_id && String(selectedMonth.file_id) !== String(uj.id)) {
                await fetch("/books/files", {
                  method: "DELETE",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ ids: [selectedMonth.file_id], unlink_records: true }),
                }).catch(() => {});
              }
            },
          });
        });

        // Load selected month's statement transactions as a table list
        const stmtBody = main.querySelector("#audBankStmtBody");
        if (!selectedMonth) {
          stmtBody.innerHTML = `<div class="ios-empty"><strong>${h(L("請選擇月份", "Select a month"))}</strong></div>`;
          return;
        }
        if (!selectedMonth.file_id) {
          stmtBody.innerHTML = `<div class="ios-empty"><strong>${h(L(`${selectedMonth.ym} 尚未上載銀行月結單`, `No bank statement uploaded for ${selectedMonth.ym}`))}</strong><p>${h(L("點擊上方「匯入 PDF 月結單」上載此月份的月結單檔案。", "Click \"Import PDF Statement\" above to upload the statement for this month."))}</p></div>`;
          return;
        }

        const cacheKey = `${client}:${selectedMonth.file_id}`;
        const renderLinesTable = (parsed, verSnapshot = null) => {
          const section = verSnapshot ? verSnapshot : pickParsedSection(parsed, activeAcc.account_key);
          const lines = section?.lines || parsed?.lines || [];
          const txnTypes = loadTxnTypes(client);
          const overrides = verSnapshot ? { ...(verSnapshot.types || {}), ...loadTxnOverrides(client, selectedMonth.file_id) } : loadTxnOverrides(client, selectedMonth.file_id);
          const auditChecks = verSnapshot ? { ...(verSnapshot.checks || {}), ...loadAuditChecks(client, selectedMonth.file_id) } : loadAuditChecks(client, selectedMonth.file_id);
          const aiReasons = verSnapshot?.reasons || {};
          const openingBal = section?.opening_balance ?? selectedMonth.opening_balance;
          const closingBal = section?.closing_balance ?? selectedMonth.closing_balance;

          if (!lines.length && openingBal == null) {
            stmtBody.innerHTML = `<div class="ios-empty"><strong>${h(L("此月結單沒有交易明細", "No transaction lines found in this statement"))}</strong><p>${h(L("該月份可能沒有交易記錄，或可點擊上方檔名檢視原始 PDF。", "This period may have zero transactions, or click the statement filename above to inspect the original PDF."))}</p></div>`;
            return;
          }

          let runningBal = openingBal != null && !Number.isNaN(Number(openingBal)) ? Number(openingBal) : null;
          let sumDeposit = 0;
          let sumWithdrawal = 0;
          let incomeRowCount = 0;
          let expenseRowCount = 0;

          const bodyRowsHtml = lines.map((l, idx) => {
            const dep = Number(l.money_in) || 0;
            const wd = Number(l.money_out) || 0;
            sumDeposit += dep;
            sumWithdrawal += wd;
            if (dep > 0) incomeRowCount++;
            if (wd > 0) expenseRowCount++;
            let rowBal = l.balance !== null && l.balance !== undefined ? Number(l.balance) : null;
            if (rowBal !== null && !Number.isNaN(rowBal)) {
              runningBal = rowBal;
            } else if (runningBal !== null) {
              runningBal = Math.round((runningBal + dep - wd) * 100) / 100;
              rowBal = runningBal;
            }

            const rowKey = `${bankingActiveAccIdx}:${idx}`;
            const incChkKey = `in:${rowKey}`;
            const expChkKey = `out:${rowKey}`;
            const attnChkKey = `attn:${rowKey}`;
            const incChecked = auditChecks[incChkKey] !== false;
            const expChecked = auditChecks[expChkKey] !== false;
            const attnChecked = Boolean(auditChecks[attnChkKey]);

            const selectedTypeId = overrides[rowKey] || classifyTxnType(l, txnTypes, relatedParties);
            const typeOptions = txnTypes.map((t) => {
              const lbl = isTc() ? (t.label_tc || t.label) : (t.label || t.label_tc);
              return `<option value="${h(t.id)}"${t.id === selectedTypeId ? " selected" : ""}>${h(lbl)}</option>`;
            }).join("");

            const depCellHtml = dep > 0
              ? `<label class="aud-amt-chk" title="${h(L("勾選計入審計收入 (Income)", "Check to include in Audit Income"))}"><input type="checkbox" data-aud-chk="in" data-aud-chk-key="${h(incChkKey)}" data-aud-chk-amt="${dep}"${incChecked ? " checked" : ""} /><span>${h(fmtAmt(dep))}</span></label>`
              : "—";
            const wdCellHtml = wd > 0
              ? `<label class="aud-amt-chk" title="${h(L("勾選計入審計開支 (Expenses)", "Check to include in Audit Expenses"))}"><input type="checkbox" data-aud-chk="out" data-aud-chk-key="${h(expChkKey)}" data-aud-chk-amt="${wd}"${expChecked ? " checked" : ""} /><span>${h(fmtAmt(wd))}</span></label>`
              : "—";

            return `
              <tr class="${attnChecked ? "aud-row-attn" : ""}" data-aud-txn-row="1" data-aud-type="${h(selectedTypeId)}" data-aud-has-dep="${dep > 0 ? "1" : "0"}" data-aud-has-wd="${wd > 0 ? "1" : "0"}" data-aud-search="${h(`${l.date || ""} ${l.description || ""} ${l.reference || ""} ${dep || ""} ${wd || ""} ${rowBal ?? ""}`.toLowerCase())}">
                <td style="white-space:nowrap;">${h(l.date || "—")}</td>
                <td>${h(l.description || "—")}${l.reference ? ` <span class="muted" style="font-size:11.5px;">(${h(l.reference)})</span>` : ""}</td>
                <td>
                  <select class="aud-type-select" data-aud-row-type="${h(rowKey)}" aria-label="${h(L("交易類型", "Transaction Type"))}">
                    ${typeOptions}
                  </select>
                </td>
                <td class="aud-attn-cell">
                  <input type="checkbox" class="aud-attn-chk" data-aud-attn-key="${h(attnChkKey)}" title="${h(aiReasons[rowKey] ? `AI: ${aiReasons[rowKey]}` : L("標記需進一步跟進檢查", "Flag for further checking"))}" aria-label="${h(L("需跟進", "Attention"))}"${attnChecked ? " checked" : ""} />
                </td>
                <td class="num" style="${dep > 0 ? "color:#15803d;font-weight:600;" : ""}">${depCellHtml}</td>
                <td class="num" style="${wd > 0 ? "color:#b91c1c;font-weight:600;" : ""}">${wdCellHtml}</td>
                <td class="num" style="font-weight:600;">${rowBal !== null ? h(fmtAmt(rowBal)) : "—"}</td>
              </tr>`;
          }).join("");

          const bfRowHtml = openingBal != null
            ? `<tr class="aud-row-bf">
                <td style="white-space:nowrap;">${h(selectedMonth.ym)}</td>
                <td>${h(L("承上結餘 (B/F Balance)", "B/F Balance"))}</td>
                <td><span class="muted" style="font-size:12px;">—</span></td>
                <td class="aud-attn-cell"><span class="muted" style="font-size:12px;">—</span></td>
                <td class="num">—</td>
                <td class="num">—</td>
                <td class="num">${h(fmtAmt(openingBal))}</td>
              </tr>`
            : "";

          const cfRowHtml = `<tr class="aud-row-cf">
              <td style="white-space:nowrap;">${h(selectedMonth.ym)}</td>
              <td>${h(L(`結轉結餘 (C/F Balance · 共 ${lines.length} 筆交易)`, `C/F Balance (${lines.length} transactions)`))}</td>
              <td><span class="muted" style="font-size:12px;">—</span></td>
              <td class="aud-attn-cell"><span class="muted" style="font-size:12px;">—</span></td>
              <td class="num" style="color:#15803d;">${h(fmtAmt(sumDeposit))}</td>
              <td class="num" style="color:#b91c1c;">${h(fmtAmt(sumWithdrawal))}</td>
              <td class="num">${closingBal != null ? h(fmtAmt(closingBal)) : (runningBal !== null ? h(fmtAmt(runningBal)) : "—")}</td>
            </tr>`;

          const auditSumRowHtml = `<tr class="aud-row-audit-sum" id="audSelectedSumRow">
              <td style="white-space:nowrap;">${h(L("審計合計", "Audit Total"))}</td>
              <td colspan="2">${h(L("合計（收入 / 開支）", "Total (Income / Expenses)"))}</td>
              <td class="aud-attn-cell" id="audSumAttnCell"></td>
              <td class="num" id="audSumIncomeCell" style="color:#15803d;"></td>
              <td class="num" id="audSumExpenseCell" style="color:#b91c1c;"></td>
              <td class="num" id="audSumNetCell"></td>
            </tr>`;

          const isCurrentVerified = Boolean(loadVerifiedMonths(client)[verifiedMonthKey(activeAcc.account_key, selectedMonth.ym)]);

          stmtBody.innerHTML = `
            <div class="ios-table-wrap ios-inv-table" style="border-radius:0;box-shadow:none;">
              <table class="aud-stmt-table">
                <thead>
                  <tr>
                    <th style="width:108px;">${h(L("日期", "Date"))}</th>
                    <th>${h(L("交易詳情", "Transaction Details"))}</th>
                    <th style="width:185px;">${h(L("類型", "Type"))}</th>
                    <th class="aud-attn-cell" style="width:92px;">${h(L("需跟進", "Attention"))}</th>
                    <th class="num" style="width:140px;">
                      <label class="aud-th-chk">${incomeRowCount > 0 ? `<input type="checkbox" id="audChkAllIn" title="${h(L("全選存入（收入）", "Select all Deposits (Income)"))}" />` : ""}<span>${h(L("存入", "Deposit"))}</span></label>
                    </th>
                    <th class="num" style="width:140px;">
                      <label class="aud-th-chk">${expenseRowCount > 0 ? `<input type="checkbox" id="audChkAllOut" title="${h(L("全選提取（開支）", "Select all Withdrawals (Expenses)"))}" />` : ""}<span>${h(L("提取", "Withdrawal"))}</span></label>
                    </th>
                    <th class="num" style="width:130px;">${h(L("結餘", "Balance"))}</th>
                  </tr>
                </thead>
                <tbody>
                  ${bfRowHtml}
                  ${bodyRowsHtml}
                  ${cfRowHtml}
                  ${auditSumRowHtml}
                </tbody>
              </table>
            </div>
            <div class="aud-stmt-footer-actions">
              <button type="button" class="btn ${isCurrentVerified ? "" : "primary"}" id="audVerifyToggleBtn" title="${h(isCurrentVerified ? L("點擊取消核對", "Click to uncheck") : L("點擊核對此月份月結單", "Click to check this statement"))}">${h(isCurrentVerified ? L("取消核對", "Uncheck") : L("核對", "Check"))}</button>
            </div>`;

          const updateAuditSums = () => {
            let incTotal = 0;
            let expTotal = 0;
            let incCnt = 0;
            let expCnt = 0;
            const inBoxes = [...stmtBody.querySelectorAll('input[data-aud-chk="in"]')];
            const outBoxes = [...stmtBody.querySelectorAll('input[data-aud-chk="out"]')];
            for (const cb of inBoxes) {
              if (cb.checked) { incTotal += Number(cb.dataset.audChkAmt) || 0; incCnt++; }
            }
            for (const cb of outBoxes) {
              if (cb.checked) { expTotal += Number(cb.dataset.audChkAmt) || 0; expCnt++; }
            }
            const netTotal = Math.round((incTotal - expTotal) * 100) / 100;
            const incCell = stmtBody.querySelector("#audSumIncomeCell");
            const expCell = stmtBody.querySelector("#audSumExpenseCell");
            const netCell = stmtBody.querySelector("#audSumNetCell");
            if (incCell) {
              incCell.innerHTML = `<div>${h(fmtAmt(incTotal))}</div><div style="font-size:11px;font-weight:500;opacity:.85;">${h(L(`收入 (${incCnt})`, `Income (${incCnt})`))}</div>`;
            }
            if (expCell) {
              expCell.innerHTML = `<div>${h(fmtAmt(expTotal))}</div><div style="font-size:11px;font-weight:500;opacity:.85;">${h(L(`開支 (${expCnt})`, `Expenses (${expCnt})`))}</div>`;
            }
            if (netCell) {
              netCell.innerHTML = `<div style="color:${netTotal >= 0 ? "#15803d" : "#b91c1c"};">${h(fmtAmt(netTotal))}</div><div style="font-size:11px;font-weight:500;color:var(--muted,#64748b);">${h(L("淨額", "Net"))}</div>`;
            }
            const attnBoxes = [...stmtBody.querySelectorAll("input[data-aud-attn-key]")];
            const attnCnt = attnBoxes.filter((cb) => cb.checked).length;
            const attnCell = stmtBody.querySelector("#audSumAttnCell");
            if (attnCell) {
              attnCell.innerHTML = attnCnt > 0
                ? `<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;background:#fef08a;color:#854d0e;font-size:11.5px;font-weight:700;">⚠ ${attnCnt}</span>`
                : `<span class="muted" style="font-size:12px;">0</span>`;
            }
            const monthAttnEl = main.querySelector(`[data-aud-month-attn="${CSS.escape(selectedMonth.ym)}"]`);
            if (monthAttnEl) {
              monthAttnEl.hidden = attnCnt <= 0;
              monthAttnEl.textContent = `⚠ ${attnCnt}`;
            }
            const allIn = stmtBody.querySelector("#audChkAllIn");
            if (allIn && inBoxes.length) {
              allIn.checked = incCnt === inBoxes.length;
              allIn.indeterminate = incCnt > 0 && incCnt < inBoxes.length;
            }
            const allOut = stmtBody.querySelector("#audChkAllOut");
            if (allOut && outBoxes.length) {
              allOut.checked = expCnt === outBoxes.length;
              allOut.indeterminate = expCnt > 0 && expCnt < outBoxes.length;
            }
          };

          const applyBankFilters = () => {
            const q = String(bankingFilters.search || "").trim().toLowerCase();
            const hasAny = Boolean(bankingFilters.type || bankingFilters.attention || bankingFilters.deposit || bankingFilters.withdrawal || q);
            const clearBtn = main.querySelector("#audFltClear");
            if (clearBtn) clearBtn.hidden = !hasAny;

            stmtBody.querySelectorAll('tr[data-aud-txn-row="1"]').forEach((tr) => {
              const typeVal = tr.querySelector("[data-aud-row-type]")?.value || tr.dataset.audType || "";
              const attnOn = Boolean(tr.querySelector("input[data-aud-attn-key]")?.checked);
              const hasDep = tr.dataset.audHasDep === "1";
              const depCb = tr.querySelector('input[data-aud-chk="in"]');
              const depOn = Boolean(depCb?.checked);
              const hasWd = tr.dataset.audHasWd === "1";
              const wdCb = tr.querySelector('input[data-aud-chk="out"]');
              const wdOn = Boolean(wdCb?.checked);

              let show = true;
              if (bankingFilters.type && typeVal !== bankingFilters.type) show = false;
              if (show && bankingFilters.attention === "flagged" && !attnOn) show = false;
              if (show && bankingFilters.attention === "unflagged" && attnOn) show = false;
              if (show && bankingFilters.deposit === "has" && !hasDep) show = false;
              if (show && bankingFilters.deposit === "checked" && (!hasDep || !depOn)) show = false;
              if (show && bankingFilters.deposit === "unchecked" && (!hasDep || depOn)) show = false;
              if (show && bankingFilters.withdrawal === "has" && !hasWd) show = false;
              if (show && bankingFilters.withdrawal === "checked" && (!hasWd || !wdOn)) show = false;
              if (show && bankingFilters.withdrawal === "unchecked" && (!hasWd || wdOn)) show = false;
              if (show && q) {
                const hay = (tr.dataset.audSearch || "") + " " + (tr.querySelector("[data-aud-row-type]")?.selectedOptions?.[0]?.textContent || "").toLowerCase();
                if (!hay.includes(q)) show = false;
              }
              tr.hidden = !show;
            });
          };

          updateAuditSums();
          applyBankFilters();

          const fltType = main.querySelector("#audFltType");
          const fltAttn = main.querySelector("#audFltAttn");
          const fltDep = main.querySelector("#audFltDep");
          const fltWd = main.querySelector("#audFltWd");
          const fltSearch = main.querySelector("#audFltSearch");
          const fltClear = main.querySelector("#audFltClear");
          if (fltType) fltType.onchange = (ev) => { bankingFilters.type = ev.currentTarget.value; applyBankFilters(); };
          if (fltAttn) fltAttn.onchange = (ev) => { bankingFilters.attention = ev.currentTarget.value; applyBankFilters(); };
          if (fltDep) fltDep.onchange = (ev) => { bankingFilters.deposit = ev.currentTarget.value; applyBankFilters(); };
          if (fltWd) fltWd.onchange = (ev) => { bankingFilters.withdrawal = ev.currentTarget.value; applyBankFilters(); };
          if (fltSearch) fltSearch.oninput = (ev) => { bankingFilters.search = ev.currentTarget.value; applyBankFilters(); };
          if (fltClear) fltClear.onclick = () => {
            bankingFilters.type = "";
            bankingFilters.attention = "";
            bankingFilters.deposit = "";
            bankingFilters.withdrawal = "";
            bankingFilters.search = "";
            if (fltType) fltType.value = "";
            if (fltAttn) fltAttn.value = "";
            if (fltDep) fltDep.value = "";
            if (fltWd) fltWd.value = "";
            if (fltSearch) fltSearch.value = "";
            applyBankFilters();
          };

          stmtBody.querySelectorAll("input[data-aud-attn-key]").forEach((cb) => {
            cb.addEventListener("change", () => {
              const next = loadAuditChecks(client, selectedMonth.file_id);
              const key = cb.dataset.audAttnKey;
              if (cb.checked) next[key] = true;
              else delete next[key];
              saveAuditChecks(client, selectedMonth.file_id, next);
              cb.closest("tr")?.classList.toggle("aud-row-attn", cb.checked);
              updateAuditSums();
              applyBankFilters();
            });
          });

          stmtBody.querySelectorAll("input[data-aud-chk]").forEach((cb) => {
            cb.addEventListener("change", () => {
              const next = loadAuditChecks(client, selectedMonth.file_id);
              const key = cb.dataset.audChkKey;
              next[key] = Boolean(cb.checked);
              saveAuditChecks(client, selectedMonth.file_id, next);
              updateAuditSums();
              applyBankFilters();
            });
          });

          stmtBody.querySelector("#audChkAllIn")?.addEventListener("change", (ev) => {
            const on = ev.currentTarget.checked;
            const next = loadAuditChecks(client, selectedMonth.file_id);
            stmtBody.querySelectorAll('input[data-aud-chk="in"]').forEach((cb) => {
              cb.checked = on;
              next[cb.dataset.audChkKey] = Boolean(on);
            });
            saveAuditChecks(client, selectedMonth.file_id, next);
            updateAuditSums();
          });

          stmtBody.querySelector("#audChkAllOut")?.addEventListener("change", (ev) => {
            const on = ev.currentTarget.checked;
            const next = loadAuditChecks(client, selectedMonth.file_id);
            stmtBody.querySelectorAll('input[data-aud-chk="out"]').forEach((cb) => {
              cb.checked = on;
              next[cb.dataset.audChkKey] = Boolean(on);
            });
            saveAuditChecks(client, selectedMonth.file_id, next);
            updateAuditSums();
          });

          stmtBody.querySelectorAll("[data-aud-row-type]").forEach((sel) => {
            sel.addEventListener("change", () => {
              const key = sel.dataset.audRowType;
              const next = loadTxnOverrides(client, selectedMonth.file_id);
              next[key] = sel.value;
              saveTxnOverrides(client, selectedMonth.file_id, next);
              applyBankFilters();
            });
          });

          stmtBody.querySelector("#audVerifyToggleBtn")?.addEventListener("click", () => {
            const next = loadVerifiedMonths(client);
            const vKey = verifiedMonthKey(activeAcc.account_key, selectedMonth.ym);
            const currentlyVerified = Boolean(next[vKey]);
            if (currentlyVerified) {
              delete next[vKey];
              saveVerifiedMonths(client, next);
              if (typeof showNotice === "function") {
                showNotice(L(`${selectedMonth.ym} 已取消核對。`, `${selectedMonth.ym} unchecked.`), true);
              }
            } else {
              next[vKey] = {
                verified_at: new Date().toISOString(),
                file_id: selectedMonth.file_id,
              };
              saveVerifiedMonths(client, next);
              if (typeof showNotice === "function") {
                showNotice(L(`${selectedMonth.ym} 已標記為「已核對」。`, `${selectedMonth.ym} checked.`), true);
              }
            }
            draw();
          });
        };

        if (activeVersion && bankingSelectedVersionId !== "__live__") {
          renderLinesTable(null, activeVersion);
        } else if (bankParseCache.has(cacheKey)) {
          renderLinesTable(bankParseCache.get(cacheKey));
        } else {
          stmtBody.innerHTML = `<div style="padding:20px 18px;" class="muted">${h(L(`正在讀取 ${selectedMonth.file_name || selectedMonth.ym} 的月結單內容…`, `Loading statement lines for ${selectedMonth.file_name || selectedMonth.ym}…`))}</div>`;
          const targetYm = selectedMonth.ym;
          const targetAccIdx = bankingActiveAccIdx;
          fetch("/books/bank-statement/parse", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ client, file_id: selectedMonth.file_id }),
          })
            .then(async (r) => {
              const d = await r.json().catch(() => ({}));
              if (!r.ok) throw new Error(d.error || r.statusText);
              return d;
            })
            .then((parsed) => {
              bankParseCache.set(cacheKey, parsed);
              if (bankingSelectedYm === targetYm && bankingActiveAccIdx === targetAccIdx && main.contains(stmtBody)) {
                renderLinesTable(parsed);
              }
            })
            .catch((err) => {
              if (bankingSelectedYm === targetYm && bankingActiveAccIdx === targetAccIdx && main.contains(stmtBody)) {
                stmtBody.innerHTML = `<div style="padding:18px;" class="bad">${h(err.message || String(err))}</div>`;
              }
            });
        }
      };

      draw();
    } catch (e) {
      main.innerHTML = `<div class="ios-sales ios-accounting"><div class="ios-card"><div class="ios-card-b"><p class="bad">${h(e.message || String(e))}</p></div></div></div>`;
    }
  }

  if (!window.__jbStRowMenuOutside) {
    window.__jbStRowMenuOutside = true;
    document.addEventListener("click", (ev) => {
      if (ev.target.closest(".aud-row-menu-wrap")) return;
      document.querySelectorAll(".aud-row-menu").forEach((m) => { m.hidden = true; });
      document.querySelectorAll(".aud-row-menu-btn").forEach((b) => { b.setAttribute("aria-expanded", "false"); });
    });
  }

  function wireMoreMenu(root, btnId, menuId) {
    const btn = root.querySelector("#" + btnId);
    const menu = root.querySelector("#" + menuId);
    btn?.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (!menu) return;
      menu.hidden = !menu.hidden;
      btn.setAttribute("aria-expanded", String(!menu.hidden));
    });
    menu?.addEventListener("click", () => {
      menu.hidden = true;
      btn?.setAttribute("aria-expanded", "false");
    });
    if (!window.__jbAuditMoreMenusOutside) {
      window.__jbAuditMoreMenusOutside = true;
      document.addEventListener("click", (ev) => {
        document.querySelectorAll('[data-aud-more-menu]').forEach((m) => {
          if (m.hidden) return;
          const wrap = m.closest(".ios-popover");
          if (wrap && ev.target.closest(".ios-popover") === wrap) return;
          m.hidden = true;
          wrap?.querySelector("[data-invoice-more]")?.setAttribute("aria-expanded", "false");
        });
      });
    }
  }

  // ---------- Prior Audit & Tax (matches Bank Statements layout & table style) ----------
  let priorSelectedFileId = "";
  const priorFilters = { category: "", attention: "", search: "" };

  async function renderAuditPriorTaxPage(client) {
    hideChromeTitle();
    ensureAuditStyles();
    if (typeof window.jbAcctEnsureStyles === "function") window.jbAcctEnsureStyles();
    const main = document.getElementById("main");
    if (!main) return;
    if (!client) {
      main.innerHTML = `<div class="ios-sales ios-accounting"><div class="ios-card"><div class="ios-empty"><strong>${h(L("請先選擇客戶", "Select a client first"))}</strong></div></div></div>`;
      return;
    }
    main.innerHTML = `<div class="ios-sales ios-accounting"><p class="muted">${h(L("正在載入上年度審計及報稅資料…", "Loading Prior Audit & Tax…"))}</p></div>`;

    try {
      const [ctx, analyses] = await Promise.all([
        loadAuditContext(client),
        fetchJson("/books/document-analysis?client=" + encodeURIComponent(client)).catch(() => []),
      ]);
      const files = ctx.stageFiles.audit_prior_tax || [];
      const analysisByFile = new Map();
      for (const a of Array.isArray(analyses) ? analyses : []) {
        if (!analysisByFile.has(a.file_id)) analysisByFile.set(a.file_id, a);
      }

      const parseArr = (raw) => {
        if (Array.isArray(raw)) return raw;
        try { const v = JSON.parse(raw || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
      };

      const draw = () => {
        const verifiedMap = loadVerifiedMonths(client);
        const priorFilterBarHtml = `
          <div class="aud-filter-bar">
            <select id="audPriorFltCat" aria-label="${h(L("篩選核對狀態", "Filter by Status"))}">
              <option value=""${priorFilters.category === "" ? " selected" : ""}>${h(L("狀態：全部", "Status: All"))}</option>
              <option value="checked"${priorFilters.category === "checked" ? " selected" : ""}>${h(L("已核對", "Checked"))}</option>
              <option value="imported"${priorFilters.category === "imported" ? " selected" : ""}>${h(L("已匯入", "Imported"))}</option>
            </select>
            <select id="audPriorFltAttn" aria-label="${h(L("篩選 AI 狀態", "Filter by AI Status"))}">
              <option value=""${priorFilters.attention === "" ? " selected" : ""}>${h(L("AI 狀態：全部", "AI Status: All"))}</option>
              <option value="analysed"${priorFilters.attention === "analysed" ? " selected" : ""}>${h(L("已分析", "Analysed"))}</option>
              <option value="not_analysed"${priorFilters.attention === "not_analysed" ? " selected" : ""}>${h(L("待 AI 分析", "Not Analysed"))}</option>
            </select>
            <input type="search" id="audPriorFltSearch" value="${h(priorFilters.search)}" placeholder="${h(L("搜尋檔案名稱、資料夾、狀態…", "Search filename, folder, status…"))}" aria-label="${h(L("搜尋", "Search"))}" />
            <button type="button" class="btn small" id="audPriorFltClear" hidden>${h(L("清除", "Clear"))}</button>
          </div>`;

        main.innerHTML = `
          <div class="ios-sales ios-accounting">
            <div class="ios-title-row">
              <div>
                <h1>${h(L("上年度審計及報稅", "Prior Audit & Tax"))}</h1>
              </div>
              <input type="file" id="audPriorUploadInput" multiple hidden />
              <div class="ios-actions ios-inv-title-actions">
                <div class="ios-popover ios-inv-new">
                  <button type="button" class="btn" id="audPriorMoreBtn" data-invoice-more aria-haspopup="menu" aria-expanded="false" aria-label="${h(L("更多操作", "More actions"))}">⋮</button>
                  <div class="ios-popover-menu" id="audPriorMoreMenu" data-aud-more-menu hidden>
                    <button type="button" id="audPriorUploadBtn">${h(L("上載檔案", "Upload Files"))}</button>
                    <button type="button" data-jump="conversion_balances">${h(L("期初結餘", "Opening Balances"))}</button>
                    <button type="button" data-jump="profits_tax">${h(L("利得稅撥備", "Profits Tax Provision"))}</button>
                  </div>
                </div>
                <button type="button" class="btn primary" id="audPriorAnalyzeBtn">${h(L("AI 分析", "AI Analysis"))}</button>
              </div>
            </div>

            ${priorFilterBarHtml}

            <div class="ios-table-wrap ios-inv-table">
              <table>
                <thead>
                    <tr>
                      <th>${h(L("檔案名稱", "Document Name"))}</th>
                      <th style="width:120px;">${h(L("抽取數字", "Figures"))}</th>
                      <th style="width:100px;">${h(L("審計異常", "Exceptions"))}</th>
                      <th style="width:125px;">${h(L("AI 狀態", "AI Status"))}</th>
                      <th style="width:105px;">${h(L("狀態", "Status"))}</th>
                      <th class="num" style="width:95px;">${h(L("大小", "Size"))}</th>
                      <th style="width:140px;">${h(L("上載時間", "Uploaded"))}</th>
                      <th style="width:52px;"></th>
                    </tr>
                  </thead>
                  <tbody>
                    ${files.length ? files.map((f) => {
                      const analysis = analysisByFile.get(f.id) || null;
                      const figs = analysis ? parseArr(analysis.tax_figures) : [];
                      const excs = analysis ? parseArr(analysis.exceptions) : [];
                      const isChecked = Boolean(verifiedMap[verifiedMonthKey("prior_audit_tax", f.id)]);
                      const revStatus = analysis?.status || f.review?.status || "";
                      const aiPill = revStatus === "approved"
                        ? `<span class="aud-pill ok">${TICK_SVG} ${h(L("已批核", "Approved"))}</span>`
                        : revStatus === "reviewed"
                          ? `<span class="aud-pill ok">${h(L("已覆核", "Reviewed"))}</span>`
                          : analysis
                            ? `<span class="aud-pill na">${h(L("待覆核", "Pending"))}</span>`
                            : `<span class="aud-pill na">${h(L("待 AI 分析", "Not Analysed"))}</span>`;
                      const stPill = isChecked
                        ? `<span class="aud-pill ok">${TICK_SVG} ${h(L("已核對", "Checked"))}</span>`
                        : `<span class="aud-pill na">${h(L("已匯入", "Imported"))}</span>`;
                      const dateStr = fmtDateTime(f.created_at);
                      return `
                        <tr data-aud-prior-row="1" data-aud-status="${isChecked ? "checked" : "imported"}" data-aud-ai="${analysis ? "analysed" : "not_analysed"}" data-aud-search="${h(`${f.name || ""} ${f.folder_name || ""} ${isChecked ? "checked" : "imported"} ${revStatus}`.toLowerCase())}">
                          <td>
                            <button type="button" class="aud-pdf-link-btn" data-prior-open-pdf="${h(f.id)}" data-prior-open-name="${h(f.name)}" style="font-size:13px;">📄 ${h(f.name)}</button>
                            ${f.folder_name ? `<div class="muted" style="font-size:11px;">${h(f.folder_name)}</div>` : ""}
                          </td>
                          <td>${figs.length}</td>
                          <td>${excs.length > 0 ? `<span style="color:#b91c1c;font-weight:700;">${excs.length}</span>` : "0"}</td>
                          <td>${aiPill}</td>
                          <td>${stPill}</td>
                          <td class="num muted" style="font-size:12px;">${h(fmtSize(f.size))}</td>
                          <td class="muted" style="white-space:nowrap;font-size:12px;">${h(dateStr)}</td>
                          <td class="num">
                            <div class="aud-row-menu-wrap">
                              <button type="button" class="aud-row-menu-btn" data-st-rm-btn="prior:${h(f.id)}" aria-haspopup="menu" aria-expanded="false" aria-label="${h(L("操作", "Actions"))}">⋮</button>
                              <div class="aud-row-menu" data-st-rm-menu="prior:${h(f.id)}" hidden>
                                <button type="button" data-prior-open-pdf="${h(f.id)}" data-prior-open-name="${h(f.name)}">${h(L("預覽 PDF", "Preview"))}</button>
                                <button type="button" data-prior-toggle-chk="${h(f.id)}" data-prior-name="${h(f.name)}">${h(isChecked ? L("取消核對", "Uncheck") : L("核對", "Check"))}</button>
                                <button type="button" data-prior-dl="${h(f.id)}">${h(L("下載", "Download"))}</button>
                                <button type="button" class="danger" data-prior-del="${h(f.id)}" data-prior-name="${h(f.name)}">${h(L("刪除", "Delete"))}</button>
                              </div>
                            </div>
                          </td>
                        </tr>`;
                    }).join("") : `<tr><td colspan="8" style="text-align:center;color:var(--muted,#64748b);padding:36px 16px;"><strong>${h(L("尚未上載上年度審計或報稅文件", "No Prior Audit & Tax documents uploaded yet"))}</strong><div style="margin-top:6px;font-size:12.5px;">${h(L("點擊右上角「⋮ → 上載檔案」上載上年度審計報告、BIR51 或稅務計算表。", "Click \"⋮ → Upload Files\" above to upload prior audited FS, BIR51, or tax computations."))}</div></td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        `;

        wireMoreMenu(main, "audPriorMoreBtn", "audPriorMoreMenu");

        const upInput = main.querySelector("#audPriorUploadInput");
        main.querySelector("#audPriorUploadBtn")?.addEventListener("click", () => upInput?.click());
        upInput?.addEventListener("change", () => {
          if (upInput.files?.length) {
            uploadFilesToBucket(client, "prior_audit_tax", upInput.files, null, () => renderAuditPriorTaxPage(client));
          }
        });
        main.querySelector("#audPriorAnalyzeBtn")?.addEventListener("click", (ev) => {
          triggerBatchAnalyze(client, "prior_audit_tax", ev.currentTarget);
        });

        const applyPriorFilters = () => {
          const q = String(priorFilters.search || "").trim().toLowerCase();
          const hasAny = Boolean(priorFilters.category || priorFilters.attention || q);
          const clr = main.querySelector("#audPriorFltClear");
          if (clr) clr.hidden = !hasAny;
          main.querySelectorAll('tr[data-aud-prior-row="1"]').forEach((tr) => {
            let show = true;
            if (priorFilters.category && tr.dataset.audStatus !== priorFilters.category) show = false;
            if (show && priorFilters.attention && tr.dataset.audAi !== priorFilters.attention) show = false;
            if (show && q && !(tr.dataset.audSearch || "").includes(q)) show = false;
            tr.hidden = !show;
          });
        };
        applyPriorFilters();
        const pfCat = main.querySelector("#audPriorFltCat");
        const pfAttn = main.querySelector("#audPriorFltAttn");
        const pfSearch = main.querySelector("#audPriorFltSearch");
        const pfClear = main.querySelector("#audPriorFltClear");
        if (pfCat) pfCat.onchange = (ev) => { priorFilters.category = ev.currentTarget.value; applyPriorFilters(); };
        if (pfAttn) pfAttn.onchange = (ev) => { priorFilters.attention = ev.currentTarget.value; applyPriorFilters(); };
        if (pfSearch) pfSearch.oninput = (ev) => { priorFilters.search = ev.currentTarget.value; applyPriorFilters(); };
        if (pfClear) pfClear.onclick = () => {
          priorFilters.category = ""; priorFilters.attention = ""; priorFilters.search = "";
          if (pfCat) pfCat.value = ""; if (pfAttn) pfAttn.value = ""; if (pfSearch) pfSearch.value = "";
          applyPriorFilters();
        };

        const closeAllMenus = () => {
          main.querySelectorAll(".aud-row-menu").forEach((m) => { m.hidden = true; });
          main.querySelectorAll(".aud-row-menu-btn").forEach((b) => { b.setAttribute("aria-expanded", "false"); });
        };
        main.querySelectorAll("[data-st-rm-btn]").forEach((btn) => {
          btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            const id = btn.dataset.stRmBtn;
            const menu = main.querySelector(`[data-st-rm-menu="${CSS.escape(id)}"]`);
            const wasHidden = menu ? menu.hidden : true;
            closeAllMenus();
            if (menu && wasHidden) {
              const rect = btn.getBoundingClientRect();
              menu.style.top = `${Math.round(rect.bottom + 4)}px`;
              menu.style.right = `${Math.max(8, Math.round(window.innerWidth - rect.right))}px`;
              menu.hidden = false;
              btn.setAttribute("aria-expanded", "true");
            }
          });
        });

        main.querySelectorAll("[data-prior-open-pdf]").forEach((btn) => {
          btn.addEventListener("click", () => {
            closeAllMenus();
            bankingPdfOpen = true;
            syncAuditPdfDrawer(btn.dataset.priorOpenPdf, btn.dataset.priorOpenName, () => { bankingPdfOpen = false; });
          });
        });
        main.querySelectorAll("[data-prior-toggle-chk]").forEach((btn) => {
          btn.addEventListener("click", () => {
            closeAllMenus();
            const fid = btn.dataset.priorToggleChk;
            const fname = btn.dataset.priorName || "";
            const next = loadVerifiedMonths(client);
            const vKey = verifiedMonthKey("prior_audit_tax", fid);
            if (next[vKey]) {
              delete next[vKey];
              if (typeof showNotice === "function") showNotice(L(`${fname} 已取消核對。`, `${fname} unchecked.`), true);
            } else {
              next[vKey] = { verified_at: new Date().toISOString(), file_id: fid };
              if (typeof showNotice === "function") showNotice(L(`${fname} 已標記為「已核對」。`, `${fname} checked.`), true);
            }
            saveVerifiedMonths(client, next);
            draw();
          });
        });
        main.querySelectorAll("[data-prior-dl]").forEach((btn) => {
          btn.addEventListener("click", () => {
            closeAllMenus();
            window.open(`/books/files/${encodeURIComponent(btn.dataset.priorDl)}`, "_blank", "noopener");
          });
        });
        main.querySelectorAll("[data-prior-del]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            closeAllMenus();
            const fid = btn.dataset.priorDel;
            try {
              const r = await fetch("/books/files", {
                method: "DELETE",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ ids: [fid], unlink_records: true }),
              });
              const d = await r.json().catch(() => ({}));
              if (!r.ok) throw new Error(d.error || r.statusText);
              if (typeof showNotice === "function") showNotice(L("已刪除檔案。", "File deleted."), true);
              await renderAuditPriorTaxPage(client);
            } catch (e) {
              if (typeof showNotice === "function") showNotice(e.message || String(e), false);
            }
          });
        });
      };

      draw();
    } catch (e) {
      main.innerHTML = `<div class="ios-sales ios-accounting"><div class="ios-card"><div class="ios-card-b"><p class="bad">${h(e.message || String(e))}</p></div></div></div>`;
    }
  }

  // ---------- Personal Docs (matches Bank Statements layout & table style) ----------
  let personalSelectedFileId = "";
  const personalFilters = { category: "", attention: "", search: "" };

  function openRelatedPartyModal(client, rules, onSaved) {
    let rpList = Array.isArray(rules?.related_parties) ? [...rules.related_parties] : [];
    const bg = document.createElement("div");
    bg.className = "aud-modal-bg";

    const renderModal = () => {
      bg.innerHTML = `
        <div class="aud-modal" role="dialog" aria-modal="true" aria-label="${h(L("董事及關聯方監察名單", "Directors & Related-Party Watchlist"))}">
          <div class="aud-modal-h">
            <h3>${h(L("董事及關聯方監察名單 (Related-Party Watchlist)", "Directors & Related-Party Watchlist"))}</h3>
            <button type="button" class="btn small" id="audRpClose">&times;</button>
          </div>
          <div class="aud-modal-b">
            <p class="muted" style="margin:0;font-size:12.5px;">${h(L("AI 審閱銀行月結單及單據時將自動標記與此名單相關之交易。", "AI automatically flags transactions matching these names across statements and documents."))}</p>
            <div class="aud-rp-tags">
              ${rpList.length
                ? rpList.map((name, idx) => `<span class="aud-rp-tag">${h(name)}<button type="button" data-rp-del="${idx}" aria-label="Remove">&times;</button></span>`).join("")
                : `<span class="muted">${h(L("尚未加入任何董事或關聯方名稱。", "No directors or related parties added yet."))}</span>`}
            </div>
            <form id="audRpModalForm" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <input type="text" id="audRpModalInput" placeholder="${h(L("輸入董事、股東或關聯公司名稱…", "Add director, shareholder, or related company name…"))}" style="flex:1 1 240px;height:36px;padding:0 12px;border-radius:10px;border:1px solid var(--border,#e2e8f0);background:var(--card,#fff);color:var(--fg,#0f172a);" />
              <button type="submit" class="btn primary small">${h(L("加入名單", "Add"))}</button>
            </form>
          </div>
          <div class="aud-modal-f">
            <span></span>
            <button type="button" class="btn small primary" id="audRpDone">${h(L("完成", "Done"))}</button>
          </div>
        </div>`;

      const close = () => bg.remove();
      bg.querySelector("#audRpClose").onclick = close;
      bg.querySelector("#audRpDone").onclick = close;
      bg.onclick = (ev) => { if (ev.target === bg) close(); };

      const persist = async (nextList) => {
        const r = await fetch("/books/audit-rules", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            client,
            capitalization_threshold: rules?.capitalization_threshold ?? 5000,
            related_parties: nextList,
            vendor_dictionary: rules?.vendor_dictionary || [],
          }),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || r.statusText);
        rpList = nextList;
        if (rules) rules.related_parties = [...nextList];
        if (typeof showNotice === "function") showNotice(L("已更新關聯方監察名單。", "Related-party watchlist updated."), true);
        renderModal();
        if (typeof onSaved === "function") onSaved(nextList);
      };

      bg.querySelector("#audRpModalForm")?.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const val = String(bg.querySelector("#audRpModalInput")?.value || "").trim();
        if (!val) return;
        const next = rpList.includes(val) ? rpList : [...rpList, val];
        try { await persist(next); } catch (e) { if (typeof showNotice === "function") showNotice(e.message, false); }
      });

      bg.querySelectorAll("[data-rp-del]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const idx = Number(btn.dataset.rpDel);
          const next = rpList.filter((_, i) => i !== idx);
          try { await persist(next); } catch (e) { if (typeof showNotice === "function") showNotice(e.message, false); }
        });
      });
    };

    renderModal();
    document.body.appendChild(bg);
  }

  async function renderAuditPersonalPage(client) {
    hideChromeTitle();
    ensureAuditStyles();
    if (typeof window.jbAcctEnsureStyles === "function") window.jbAcctEnsureStyles();
    const main = document.getElementById("main");
    if (!main) return;
    if (!client) {
      main.innerHTML = `<div class="ios-sales ios-accounting"><div class="ios-card"><div class="ios-empty"><strong>${h(L("請先選擇客戶", "Select a client first"))}</strong></div></div></div>`;
      return;
    }
    main.innerHTML = `<div class="ios-sales ios-accounting"><p class="muted">${h(L("正在載入個人文件…", "Loading Personal Docs…"))}</p></div>`;

    try {
      const [ctx, analyses] = await Promise.all([
        loadAuditContext(client),
        fetchJson("/books/document-analysis?client=" + encodeURIComponent(client)).catch(() => []),
      ]);
      const files = ctx.stageFiles.audit_personal || [];
      const analysisByFile = new Map();
      for (const a of Array.isArray(analyses) ? analyses : []) {
        if (!analysisByFile.has(a.file_id)) analysisByFile.set(a.file_id, a);
      }

      const parseArr = (raw) => {
        if (Array.isArray(raw)) return raw;
        try { const v = JSON.parse(raw || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
      };

      const draw = () => {
        const verifiedMap = loadVerifiedMonths(client);
        const rpCount = Array.isArray(ctx.rules?.related_parties) ? ctx.rules.related_parties.length : 0;
        const personalFilterBarHtml = `
          <div class="aud-filter-bar">
            <select id="audPersonalFltCat" aria-label="${h(L("篩選核對狀態", "Filter by Status"))}">
              <option value=""${personalFilters.category === "" ? " selected" : ""}>${h(L("狀態：全部", "Status: All"))}</option>
              <option value="checked"${personalFilters.category === "checked" ? " selected" : ""}>${h(L("已核對", "Checked"))}</option>
              <option value="imported"${personalFilters.category === "imported" ? " selected" : ""}>${h(L("已匯入", "Imported"))}</option>
            </select>
            <select id="audPersonalFltAttn" aria-label="${h(L("篩選 AI 狀態", "Filter by AI Status"))}">
              <option value=""${personalFilters.attention === "" ? " selected" : ""}>${h(L("AI 狀態：全部", "AI Status: All"))}</option>
              <option value="analysed"${personalFilters.attention === "analysed" ? " selected" : ""}>${h(L("已分析", "Analysed"))}</option>
              <option value="not_analysed"${personalFilters.attention === "not_analysed" ? " selected" : ""}>${h(L("待 AI 分析", "Not Analysed"))}</option>
            </select>
            <input type="search" id="audPersonalFltSearch" value="${h(personalFilters.search)}" placeholder="${h(L("搜尋檔案名稱、資料夾、狀態…", "Search filename, folder, status…"))}" aria-label="${h(L("搜尋", "Search"))}" />
            <button type="button" class="btn small" id="audPersonalFltClear" hidden>${h(L("清除", "Clear"))}</button>
          </div>`;

        main.innerHTML = `
          <div class="ios-sales ios-accounting">
            <div class="ios-title-row">
              <div>
                <h1>${h(L("個人文件", "Personal Docs"))}</h1>
              </div>
              <input type="file" id="audPersonalUploadInput" multiple hidden />
              <div class="ios-actions ios-inv-title-actions">
                <div class="ios-popover ios-inv-new">
                  <button type="button" class="btn" id="audPersonalMoreBtn" data-invoice-more aria-haspopup="menu" aria-expanded="false" aria-label="${h(L("更多操作", "More actions"))}">⋮</button>
                  <div class="ios-popover-menu" id="audPersonalMoreMenu" data-aud-more-menu hidden>
                    <button type="button" id="audPersonalUploadBtn">${h(L("上載檔案", "Upload Files"))}</button>
                    <button type="button" id="audPersonalRpBtn">${h(L(`關聯方名單 (${rpCount})`, `Watchlist (${rpCount})`))}</button>
                  </div>
                </div>
                <button type="button" class="btn primary" id="audPersonalAnalyzeBtn">${h(L("AI 分析", "AI Analysis"))}</button>
              </div>
            </div>

            ${personalFilterBarHtml}

            <div class="ios-table-wrap ios-inv-table">
              <table>
                <thead>
                  <tr>
                    <th>${h(L("檔案名稱", "Document Name"))}</th>
                    <th style="width:120px;">${h(L("抽取資料", "Items"))}</th>
                    <th style="width:100px;">${h(L("審計異常", "Exceptions"))}</th>
                    <th style="width:125px;">${h(L("AI 狀態", "AI Status"))}</th>
                    <th style="width:105px;">${h(L("狀態", "Status"))}</th>
                    <th class="num" style="width:95px;">${h(L("大小", "Size"))}</th>
                    <th style="width:140px;">${h(L("上載時間", "Uploaded"))}</th>
                    <th style="width:52px;"></th>
                  </tr>
                </thead>
                <tbody>
                  ${files.length ? files.map((f) => {
                    const analysis = analysisByFile.get(f.id) || null;
                    const figs = analysis ? parseArr(analysis.tax_figures) : [];
                    const excs = analysis ? parseArr(analysis.exceptions) : [];
                    const isChecked = Boolean(verifiedMap[verifiedMonthKey("personal_docs", f.id)]);
                    const revStatus = analysis?.status || f.review?.status || "";
                    const aiPill = revStatus === "approved"
                      ? `<span class="aud-pill ok">${TICK_SVG} ${h(L("已批核", "Approved"))}</span>`
                      : revStatus === "reviewed"
                        ? `<span class="aud-pill ok">${h(L("已覆核", "Reviewed"))}</span>`
                        : analysis
                          ? `<span class="aud-pill na">${h(L("待覆核", "Pending"))}</span>`
                          : `<span class="aud-pill na">${h(L("待 AI 分析", "Not Analysed"))}</span>`;
                    const stPill = isChecked
                      ? `<span class="aud-pill ok">${TICK_SVG} ${h(L("已核對", "Checked"))}</span>`
                      : `<span class="aud-pill na">${h(L("已匯入", "Imported"))}</span>`;
                    const dateStr = fmtDateTime(f.created_at);
                    return `
                      <tr data-aud-personal-row="1" data-aud-status="${isChecked ? "checked" : "imported"}" data-aud-ai="${analysis ? "analysed" : "not_analysed"}" data-aud-search="${h(`${f.name || ""} ${f.folder_name || ""} ${isChecked ? "checked" : "imported"} ${revStatus}`.toLowerCase())}">
                        <td>
                          <button type="button" class="aud-pdf-link-btn" data-personal-open-pdf="${h(f.id)}" data-personal-open-name="${h(f.name)}" style="font-size:13px;">📄 ${h(f.name)}</button>
                          ${f.folder_name ? `<div class="muted" style="font-size:11px;">${h(f.folder_name)}</div>` : ""}
                        </td>
                        <td>${figs.length}</td>
                        <td>${excs.length > 0 ? `<span style="color:#b91c1c;font-weight:700;">${excs.length}</span>` : "0"}</td>
                        <td>${aiPill}</td>
                        <td>${stPill}</td>
                        <td class="num muted" style="font-size:12px;">${h(fmtSize(f.size))}</td>
                        <td class="muted" style="white-space:nowrap;font-size:12px;">${h(dateStr)}</td>
                        <td class="num">
                          <div class="aud-row-menu-wrap">
                            <button type="button" class="aud-row-menu-btn" data-st-rm-btn="personal:${h(f.id)}" aria-haspopup="menu" aria-expanded="false" aria-label="${h(L("操作", "Actions"))}">⋮</button>
                            <div class="aud-row-menu" data-st-rm-menu="personal:${h(f.id)}" hidden>
                              <button type="button" data-personal-open-pdf="${h(f.id)}" data-personal-open-name="${h(f.name)}">${h(L("預覽 PDF", "Preview"))}</button>
                              <button type="button" data-personal-toggle-chk="${h(f.id)}" data-personal-name="${h(f.name)}">${h(isChecked ? L("取消核對", "Uncheck") : L("核對", "Check"))}</button>
                              <button type="button" data-personal-dl="${h(f.id)}">${h(L("下載", "Download"))}</button>
                              <button type="button" class="danger" data-personal-del="${h(f.id)}" data-personal-name="${h(f.name)}">${h(L("刪除", "Delete"))}</button>
                            </div>
                          </div>
                        </td>
                      </tr>`;
                  }).join("") : `<tr><td colspan="8" style="text-align:center;color:var(--muted,#64748b);padding:36px 16px;"><strong>${h(L("尚未上載個人文件", "No Personal Docs uploaded yet"))}</strong><div style="margin-top:6px;font-size:12.5px;">${h(L("點擊右上角「⋮ → 上載檔案」上載董事/股東身份證、護照、住址證明或確認書。", "Click \"⋮ → Upload Files\" above to upload HKID, Passport, Proof of Address, or confirmations."))}</div></td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        `;

        wireMoreMenu(main, "audPersonalMoreBtn", "audPersonalMoreMenu");

        main.querySelector("#audPersonalRpBtn")?.addEventListener("click", () => {
          openRelatedPartyModal(client, ctx.rules, () => draw());
        });

        const upInput = main.querySelector("#audPersonalUploadInput");
        main.querySelector("#audPersonalUploadBtn")?.addEventListener("click", () => upInput?.click());
        upInput?.addEventListener("change", () => {
          if (upInput.files?.length) {
            uploadFilesToBucket(client, "personal_docs", upInput.files, null, () => renderAuditPersonalPage(client));
          }
        });
        main.querySelector("#audPersonalAnalyzeBtn")?.addEventListener("click", (ev) => {
          triggerBatchAnalyze(client, "personal_docs", ev.currentTarget);
        });

        const applyPersonalFilters = () => {
          const q = String(personalFilters.search || "").trim().toLowerCase();
          const hasAny = Boolean(personalFilters.category || personalFilters.attention || q);
          const clr = main.querySelector("#audPersonalFltClear");
          if (clr) clr.hidden = !hasAny;
          main.querySelectorAll('tr[data-aud-personal-row="1"]').forEach((tr) => {
            let show = true;
            if (personalFilters.category && tr.dataset.audStatus !== personalFilters.category) show = false;
            if (show && personalFilters.attention && tr.dataset.audAi !== personalFilters.attention) show = false;
            if (show && q && !(tr.dataset.audSearch || "").includes(q)) show = false;
            tr.hidden = !show;
          });
        };
        applyPersonalFilters();
        const psCat = main.querySelector("#audPersonalFltCat");
        const psAttn = main.querySelector("#audPersonalFltAttn");
        const psSearch = main.querySelector("#audPersonalFltSearch");
        const psClear = main.querySelector("#audPersonalFltClear");
        if (psCat) psCat.onchange = (ev) => { personalFilters.category = ev.currentTarget.value; applyPersonalFilters(); };
        if (psAttn) psAttn.onchange = (ev) => { personalFilters.attention = ev.currentTarget.value; applyPersonalFilters(); };
        if (psSearch) psSearch.oninput = (ev) => { personalFilters.search = ev.currentTarget.value; applyPersonalFilters(); };
        if (psClear) psClear.onclick = () => {
          personalFilters.category = ""; personalFilters.attention = ""; personalFilters.search = "";
          if (psCat) psCat.value = ""; if (psAttn) psAttn.value = ""; if (psSearch) psSearch.value = "";
          applyPersonalFilters();
        };

        const closeAllMenus = () => {
          main.querySelectorAll(".aud-row-menu").forEach((m) => { m.hidden = true; });
          main.querySelectorAll(".aud-row-menu-btn").forEach((b) => { b.setAttribute("aria-expanded", "false"); });
        };
        main.querySelectorAll("[data-st-rm-btn]").forEach((btn) => {
          btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            const id = btn.dataset.stRmBtn;
            const menu = main.querySelector(`[data-st-rm-menu="${CSS.escape(id)}"]`);
            const wasHidden = menu ? menu.hidden : true;
            closeAllMenus();
            if (menu && wasHidden) {
              const rect = btn.getBoundingClientRect();
              menu.style.top = `${Math.round(rect.bottom + 4)}px`;
              menu.style.right = `${Math.max(8, Math.round(window.innerWidth - rect.right))}px`;
              menu.hidden = false;
              btn.setAttribute("aria-expanded", "true");
            }
          });
        });

        main.querySelectorAll("[data-personal-open-pdf]").forEach((btn) => {
          btn.addEventListener("click", () => {
            closeAllMenus();
            bankingPdfOpen = true;
            syncAuditPdfDrawer(btn.dataset.personalOpenPdf, btn.dataset.personalOpenName, () => { bankingPdfOpen = false; });
          });
        });
        main.querySelectorAll("[data-personal-toggle-chk]").forEach((btn) => {
          btn.addEventListener("click", () => {
            closeAllMenus();
            const fid = btn.dataset.personalToggleChk;
            const fname = btn.dataset.personalName || "";
            const next = loadVerifiedMonths(client);
            const vKey = verifiedMonthKey("personal_docs", fid);
            if (next[vKey]) {
              delete next[vKey];
              if (typeof showNotice === "function") showNotice(L(`${fname} 已取消核對。`, `${fname} unchecked.`), true);
            } else {
              next[vKey] = { verified_at: new Date().toISOString(), file_id: fid };
              if (typeof showNotice === "function") showNotice(L(`${fname} 已標記為「已核對」。`, `${fname} checked.`), true);
            }
            saveVerifiedMonths(client, next);
            draw();
          });
        });
        main.querySelectorAll("[data-personal-dl]").forEach((btn) => {
          btn.addEventListener("click", () => {
            closeAllMenus();
            window.open(`/books/files/${encodeURIComponent(btn.dataset.personalDl)}`, "_blank", "noopener");
          });
        });
        main.querySelectorAll("[data-personal-del]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            closeAllMenus();
            const fid = btn.dataset.personalDel;
            try {
              const r = await fetch("/books/files", {
                method: "DELETE",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ ids: [fid], unlink_records: true }),
              });
              const d = await r.json().catch(() => ({}));
              if (!r.ok) throw new Error(d.error || r.statusText);
              if (typeof showNotice === "function") showNotice(L("已刪除檔案。", "File deleted."), true);
              await renderAuditPersonalPage(client);
            } catch (e) {
              if (typeof showNotice === "function") showNotice(e.message || String(e), false);
            }
          });
        });
      };

      draw();
    } catch (e) {
      main.innerHTML = `<div class="ios-sales ios-accounting"><div class="ios-card"><div class="ios-card-b"><p class="bad">${h(e.message || String(e))}</p></div></div></div>`;
    }
  }

  // ---------- Loans (matches Bank Statements layout & table style) ----------
  let loansSelectedFileId = "";
  const loansFilters = { category: "", attention: "", search: "" };

  async function renderAuditLoansPage(client) {
    hideChromeTitle();
    ensureAuditStyles();
    if (typeof window.jbAcctEnsureStyles === "function") window.jbAcctEnsureStyles();
    const main = document.getElementById("main");
    if (!main) return;
    if (!client) {
      main.innerHTML = `<div class="ios-sales ios-accounting"><div class="ios-card"><div class="ios-empty"><strong>${h(L("請先選擇客戶", "Select a client first"))}</strong></div></div></div>`;
      return;
    }
    main.innerHTML = `<div class="ios-sales ios-accounting"><p class="muted">${h(L("正在載入貸款文件…", "Loading Loans…"))}</p></div>`;

    try {
      const [ctx, analyses] = await Promise.all([
        loadAuditContext(client),
        fetchJson("/books/document-analysis?client=" + encodeURIComponent(client)).catch(() => []),
      ]);
      const files = ctx.stageFiles.audit_loans || [];
      const analysisByFile = new Map();
      for (const a of Array.isArray(analyses) ? analyses : []) {
        if (!analysisByFile.has(a.file_id)) analysisByFile.set(a.file_id, a);
      }

      const parseArr = (raw) => {
        if (Array.isArray(raw)) return raw;
        try { const v = JSON.parse(raw || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
      };

      const draw = () => {
        const verifiedMap = loadVerifiedMonths(client);
        const loansFilterBarHtml = `
          <div class="aud-filter-bar">
            <select id="audLoansFltCat" aria-label="${h(L("篩選核對狀態", "Filter by Status"))}">
              <option value=""${loansFilters.category === "" ? " selected" : ""}>${h(L("狀態：全部", "Status: All"))}</option>
              <option value="checked"${loansFilters.category === "checked" ? " selected" : ""}>${h(L("已核對", "Checked"))}</option>
              <option value="imported"${loansFilters.category === "imported" ? " selected" : ""}>${h(L("已匯入", "Imported"))}</option>
            </select>
            <select id="audLoansFltAttn" aria-label="${h(L("篩選 AI 狀態", "Filter by AI Status"))}">
              <option value=""${loansFilters.attention === "" ? " selected" : ""}>${h(L("AI 狀態：全部", "AI Status: All"))}</option>
              <option value="analysed"${loansFilters.attention === "analysed" ? " selected" : ""}>${h(L("已分析", "Analysed"))}</option>
              <option value="not_analysed"${loansFilters.attention === "not_analysed" ? " selected" : ""}>${h(L("待 AI 分析", "Not Analysed"))}</option>
            </select>
            <input type="search" id="audLoansFltSearch" value="${h(loansFilters.search)}" placeholder="${h(L("搜尋貸款文件、銀行偵測項目、編號…", "Search loan docs, detected bank items, ref…"))}" aria-label="${h(L("搜尋", "Search"))}" />
            <button type="button" class="btn small" id="audLoansFltClear" hidden>${h(L("清除", "Clear"))}</button>
          </div>`;

        main.innerHTML = `
          <div class="ios-sales ios-accounting">
            <div class="ios-title-row">
              <div>
                <h1>${h(L("貸款文件", "Loans"))}</h1>
              </div>
              <input type="file" id="audLoansUploadInput" multiple hidden />
              <div class="ios-actions ios-inv-title-actions">
                <div class="ios-popover ios-inv-new">
                  <button type="button" class="btn" id="audLoansMoreBtn" data-invoice-more aria-haspopup="menu" aria-expanded="false" aria-label="${h(L("更多操作", "More actions"))}">⋮</button>
                  <div class="ios-popover-menu" id="audLoansMoreMenu" data-aud-more-menu hidden>
                    <button type="button" id="audLoansUploadBtn">${h(L("上載檔案", "Upload Files"))}</button>
                    <button type="button" data-jump="journal">${h(L("手工日記賬", "Manual Journals"))}</button>
                    <button type="button" data-jump="document_register">${h(L("文件登記冊", "Doc Register"))}</button>
                  </div>
                </div>
                <button type="button" class="btn primary" id="audLoansAnalyzeBtn">${h(L("AI 分析", "AI Analysis"))}</button>
              </div>
            </div>

            ${loansFilterBarHtml}

            <div class="ios-table-wrap ios-inv-table" style="margin-bottom:16px;">
              <table>
                <thead>
                  <tr>
                    <th>${h(L("檔案名稱", "Document Name"))}</th>
                    <th style="width:110px;">${h(L("抽取數字", "Figures"))}</th>
                    <th style="width:100px;">${h(L("審計異常", "Exceptions"))}</th>
                    <th style="width:125px;">${h(L("AI 狀態", "AI Status"))}</th>
                    <th style="width:105px;">${h(L("狀態", "Status"))}</th>
                    <th class="num" style="width:95px;">${h(L("大小", "Size"))}</th>
                    <th style="width:140px;">${h(L("上載時間", "Uploaded"))}</th>
                    <th style="width:52px;"></th>
                  </tr>
                </thead>
                <tbody>
                  ${files.length ? files.map((f) => {
                    const analysis = analysisByFile.get(f.id) || null;
                    const figs = analysis ? parseArr(analysis.tax_figures) : [];
                    const excs = analysis ? parseArr(analysis.exceptions) : [];
                    const isChecked = Boolean(verifiedMap[verifiedMonthKey("loans", f.id)]);
                    const revStatus = analysis?.status || f.review?.status || "";
                    const aiPill = revStatus === "approved"
                      ? `<span class="aud-pill ok">${TICK_SVG} ${h(L("已批核", "Approved"))}</span>`
                      : revStatus === "reviewed"
                        ? `<span class="aud-pill ok">${h(L("已覆核", "Reviewed"))}</span>`
                        : analysis
                          ? `<span class="aud-pill na">${h(L("待覆核", "Pending"))}</span>`
                          : `<span class="aud-pill na">${h(L("待 AI 分析", "Not Analysed"))}</span>`;
                    const stPill = isChecked
                      ? `<span class="aud-pill ok">${TICK_SVG} ${h(L("已核對", "Checked"))}</span>`
                      : `<span class="aud-pill na">${h(L("已匯入", "Imported"))}</span>`;
                    const dateStr = fmtDateTime(f.created_at);
                    return `
                      <tr data-aud-loans-row="1" data-aud-status="${isChecked ? "checked" : "imported"}" data-aud-ai="${analysis ? "analysed" : "not_analysed"}" data-aud-search="${h(`${f.name || ""} ${f.folder_name || ""} ${isChecked ? "checked" : "imported"} ${revStatus}`.toLowerCase())}">
                        <td>
                          <button type="button" class="aud-pdf-link-btn" data-loans-open-pdf="${h(f.id)}" data-loans-open-name="${h(f.name)}" style="font-size:13px;">📄 ${h(f.name)}</button>
                          ${f.folder_name ? `<div class="muted" style="font-size:11px;">${h(f.folder_name)}</div>` : ""}
                        </td>
                        <td>${figs.length}</td>
                        <td>${excs.length > 0 ? `<span style="color:#b91c1c;font-weight:700;">${excs.length}</span>` : "0"}</td>
                        <td>${aiPill}</td>
                        <td>${stPill}</td>
                        <td class="num muted" style="font-size:12px;">${h(fmtSize(f.size))}</td>
                        <td class="muted" style="white-space:nowrap;font-size:12px;">${h(dateStr)}</td>
                        <td class="num">
                          <div class="aud-row-menu-wrap">
                            <button type="button" class="aud-row-menu-btn" data-st-rm-btn="loans:${h(f.id)}" aria-haspopup="menu" aria-expanded="false" aria-label="${h(L("操作", "Actions"))}">⋮</button>
                            <div class="aud-row-menu" data-st-rm-menu="loans:${h(f.id)}" hidden>
                              <button type="button" data-loans-open-pdf="${h(f.id)}" data-loans-open-name="${h(f.name)}">${h(L("預覽 PDF", "Preview"))}</button>
                              <button type="button" data-loans-toggle-chk="${h(f.id)}" data-loans-name="${h(f.name)}">${h(isChecked ? L("取消核對", "Uncheck") : L("核對", "Check"))}</button>
                              <button type="button" data-loans-dl="${h(f.id)}">${h(L("下載", "Download"))}</button>
                              <button type="button" class="danger" data-loans-del="${h(f.id)}" data-loans-name="${h(f.name)}">${h(L("刪除", "Delete"))}</button>
                            </div>
                          </div>
                        </td>
                      </tr>`;
                  }).join("") : `<tr><td colspan="8" style="text-align:center;color:var(--muted,#64748b);padding:32px 16px;"><strong>${h(L("尚未上載貸款文件", "No Loan documents uploaded yet"))}</strong><div style="margin-top:6px;font-size:12.5px;">${h(L("點擊右上角「⋮ → 上載檔案」上載銀行貸款、百分百擔保貸款或董事貸款文件。", "Click \"⋮ → Upload Files\" above to upload loan statements or facility letters."))}</div></td></tr>`}
                </tbody>
              </table>
            </div>

            <div class="ios-card" id="audLoanSignalsCard">
              <div class="ios-card-h" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:14px 18px;border-bottom:1px solid var(--border,#e5e7eb);">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <h2 style="margin:0;font-size:15px;">${h(L("銀行月結單偵測到的貸款相關項目", "Detected Loan Items from Bank Statements"))}</h2>
                  <span class="ios-badge draft" id="audLoanSigBadge">${h(L("掃描中…", "Scanning…"))}</span>
                </div>
                <button type="button" class="btn small" id="audLoanSigRescanBtn">${h(L("重新掃描", "Rescan"))}</button>
              </div>
              <div id="audLoanSignalsBody" style="padding:16px 18px;" class="muted">${h(L("正在掃描銀行月結單中的貸款、還款、利息及按揭項目…", "Scanning bank statements for loan, repayment, interest & financing items…"))}</div>
            </div>
          </div>
        `;

        wireMoreMenu(main, "audLoansMoreBtn", "audLoansMoreMenu");

        const upInput = main.querySelector("#audLoansUploadInput");
        main.querySelector("#audLoansUploadBtn")?.addEventListener("click", () => upInput?.click());
        upInput?.addEventListener("change", () => {
          if (upInput.files?.length) {
            uploadFilesToBucket(client, "loans", upInput.files, null, () => renderAuditLoansPage(client));
          }
        });
        main.querySelector("#audLoansAnalyzeBtn")?.addEventListener("click", (ev) => {
          triggerBatchAnalyze(client, "loans", ev.currentTarget);
        });

        function applyLoansFilters() {
          const q = String(loansFilters.search || "").trim().toLowerCase();
          const hasAny = Boolean(loansFilters.category || loansFilters.attention || q);
          const clr = main.querySelector("#audLoansFltClear");
          if (clr) clr.hidden = !hasAny;
          main.querySelectorAll('tr[data-aud-loans-row="1"]').forEach((tr) => {
            let show = true;
            if (loansFilters.category && tr.dataset.audStatus !== loansFilters.category) show = false;
            if (show && loansFilters.attention && tr.dataset.audAi !== loansFilters.attention) show = false;
            if (show && q && !(tr.dataset.audSearch || "").includes(q)) show = false;
            tr.hidden = !show;
          });
          main.querySelectorAll('tr[data-aud-loan-sig-row="1"]').forEach((tr) => {
            tr.hidden = Boolean(q && !(tr.dataset.audSearch || "").includes(q));
          });
        }
        applyLoansFilters();
        const lfCat = main.querySelector("#audLoansFltCat");
        const lfAttn = main.querySelector("#audLoansFltAttn");
        const lfSearch = main.querySelector("#audLoansFltSearch");
        const lfClear = main.querySelector("#audLoansFltClear");
        if (lfCat) lfCat.onchange = (ev) => { loansFilters.category = ev.currentTarget.value; applyLoansFilters(); };
        if (lfAttn) lfAttn.onchange = (ev) => { loansFilters.attention = ev.currentTarget.value; applyLoansFilters(); };
        if (lfSearch) lfSearch.oninput = (ev) => { loansFilters.search = ev.currentTarget.value; applyLoansFilters(); };
        if (lfClear) lfClear.onclick = () => {
          loansFilters.category = ""; loansFilters.attention = ""; loansFilters.search = "";
          if (lfCat) lfCat.value = ""; if (lfAttn) lfAttn.value = ""; if (lfSearch) lfSearch.value = "";
          applyLoansFilters();
        };

        const closeAllMenus = () => {
          main.querySelectorAll(".aud-row-menu").forEach((m) => { m.hidden = true; });
          main.querySelectorAll(".aud-row-menu-btn").forEach((b) => { b.setAttribute("aria-expanded", "false"); });
        };
        main.querySelectorAll("[data-st-rm-btn]").forEach((btn) => {
          btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            const id = btn.dataset.stRmBtn;
            const menu = main.querySelector(`[data-st-rm-menu="${CSS.escape(id)}"]`);
            const wasHidden = menu ? menu.hidden : true;
            closeAllMenus();
            if (menu && wasHidden) {
              const rect = btn.getBoundingClientRect();
              menu.style.top = `${Math.round(rect.bottom + 4)}px`;
              menu.style.right = `${Math.max(8, Math.round(window.innerWidth - rect.right))}px`;
              menu.hidden = false;
              btn.setAttribute("aria-expanded", "true");
            }
          });
        });

        main.querySelectorAll("[data-loans-open-pdf]").forEach((btn) => {
          btn.addEventListener("click", () => {
            closeAllMenus();
            bankingPdfOpen = true;
            syncAuditPdfDrawer(btn.dataset.loansOpenPdf, btn.dataset.loansOpenName, () => { bankingPdfOpen = false; });
          });
        });
        main.querySelectorAll("[data-loans-toggle-chk]").forEach((btn) => {
          btn.addEventListener("click", () => {
            closeAllMenus();
            const fid = btn.dataset.loansToggleChk;
            const fname = btn.dataset.loansName || "";
            const next = loadVerifiedMonths(client);
            const vKey = verifiedMonthKey("loans", fid);
            if (next[vKey]) {
              delete next[vKey];
              if (typeof showNotice === "function") showNotice(L(`${fname} 已取消核對。`, `${fname} unchecked.`), true);
            } else {
              next[vKey] = { verified_at: new Date().toISOString(), file_id: fid };
              if (typeof showNotice === "function") showNotice(L(`${fname} 已標記為「已核對」。`, `${fname} checked.`), true);
            }
            saveVerifiedMonths(client, next);
            draw();
          });
        });
        main.querySelectorAll("[data-loans-dl]").forEach((btn) => {
          btn.addEventListener("click", () => {
            closeAllMenus();
            window.open(`/books/files/${encodeURIComponent(btn.dataset.loansDl)}`, "_blank", "noopener");
          });
        });
        main.querySelectorAll("[data-loans-del]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            closeAllMenus();
            const fid = btn.dataset.loansDel;
            try {
              const r = await fetch("/books/files", {
                method: "DELETE",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ ids: [fid], unlink_records: true }),
              });
              const d = await r.json().catch(() => ({}));
              if (!r.ok) throw new Error(d.error || r.statusText);
              if (typeof showNotice === "function") showNotice(L("已刪除檔案。", "File deleted."), true);
              await renderAuditLoansPage(client);
            } catch (e) {
              if (typeof showNotice === "function") showNotice(e.message || String(e), false);
            }
          });
        });

        async function loadLoanSignals(rescan = false) {
          const sigBody = main.querySelector("#audLoanSignalsBody");
          const sigBadge = main.querySelector("#audLoanSigBadge");
          const rescanBtn = main.querySelector("#audLoanSigRescanBtn");
          if (!sigBody) return;
          if (rescanBtn) rescanBtn.disabled = true;
          if (sigBadge) sigBadge.textContent = L("掃描中…", "Scanning…");
          sigBody.style.padding = "16px 18px";
          sigBody.innerHTML = `<span class="muted">${h(L("正在掃描銀行月結單中的貸款、還款、利息及按揭項目…", "Scanning bank statements for loan, repayment, interest & financing items…"))}</span>`;
          try {
            const qs = new URLSearchParams({ client: String(client) });
            if (rescan) qs.set("rescan", "1");
            const sig = await fetchJson("/books/audit/loan-signals?" + qs.toString());
            if (!main.contains(sigBody)) return;
            const items = Array.isArray(sig.items) ? sig.items : [];
            if (sigBadge) {
              sigBadge.textContent = L(`${items.length} 項`, `${items.length} item(s)`);
              sigBadge.className = items.length ? "ios-badge draft" : "ios-badge";
            }
            if (!items.length) {
              sigBody.innerHTML = `<div class="ios-empty" style="padding:20px 0;"><strong>${h(L("銀行月結單中未偵測到貸款相關項目", "No loan-related items detected in bank statements"))}</strong><p>${h(L(`已掃描 ${sig.scanned_files || 0} 份銀行月結單 PDF 及已匯入流水。`, `Scanned ${sig.scanned_files || 0} bank statement PDF(s) and imported bank lines.`))}</p></div>`;
              if (rescanBtn) rescanBtn.disabled = false;
              return;
            }
            const missingProofBanner = files.length === 0
              ? `<div style="margin:12px 18px;padding:10px 14px;border-radius:10px;background:#fffbeb;border:1px solid #fcd34d;color:#92400e;font-size:12.5px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                  <span>⚠️ <strong>${h(L("尚未上載貸款證明文件：", "Missing Loan Proof Documents:"))}</strong> ${h(L("系統在銀行月結單中發現貸款相關交易，請上載貸款授信函、還款時間表或利息通知書作為審計憑證。", "Loan-related transactions were found in your bank statements. Upload the loan facility letter, repayment schedule, or interest advice as audit proof."))}</span>
                  <button type="button" class="btn small primary" id="audLoanSigUploadNowBtn">${h(L("立即上載證明", "Upload Proof"))}</button>
                </div>`
              : "";
            const refsHtml = (sig.facility_refs || []).length
              ? `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span class="muted" style="font-size:12px;">${h(L("偵測到貸款編號：", "Detected Loan Ref:"))}</span>
                  ${sig.facility_refs.map((ref) => `<span class="ios-badge">${h(ref)}</span>`).join("")}
                </div>`
              : "";
            const summaryStrip = `
              <div class="aud-stmt-bar" style="border-top:0;">
                ${refsHtml || `<span class="muted" style="font-size:12.5px;">${h(L(`已掃描 ${sig.scanned_files || 0} 份銀行月結單`, `Scanned ${sig.scanned_files || 0} bank statement(s)`))}</span>`}
                <div class="aud-stmt-metrics">
                  <div class="aud-stmt-metric"><span>${h(L("總提取 / 放款", "Total Drawdowns"))}</span><strong style="color:#15803d;">${h(fmtAmt(sig.total_drawdown))}</strong></div>
                  <div class="aud-stmt-metric"><span>${h(L("總還款 / 利息", "Total Repayments / Int."))}</span><strong style="color:#b91c1c;">${h(fmtAmt(sig.total_repayment))}</strong></div>
                </div>
              </div>`;
            sigBody.style.padding = "0";
            sigBody.innerHTML = `
              ${summaryStrip}
              ${missingProofBanner}
              <div class="ios-table-wrap ios-inv-table" style="border-radius:0 0 18px 18px;box-shadow:none;">
                <table>
                  <thead>
                    <tr>
                      <th style="width:105px;">${h(L("日期", "Date"))}</th>
                      <th style="width:155px;">${h(L("來源月結單", "Bank Statement"))}</th>
                      <th>${h(L("交易詳情", "Transaction Details"))}</th>
                      <th style="width:135px;">${h(L("貸款類別", "Category"))}</th>
                      <th style="width:210px;">${h(L("建議補充證明文件", "Required Proof"))}</th>
                      <th class="num" style="width:115px;">${h(L("存入", "Deposit"))}</th>
                      <th class="num" style="width:115px;">${h(L("提取", "Withdrawal"))}</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${items.map((it) => {
                      const kindLbl = isTc() ? (it.kind_tc || it.kind_en) : (it.kind_en || it.kind_tc);
                      const proofLbl = isTc() ? (it.proof_tc || it.proof_en) : (it.proof_en || it.proof_tc);
                      const stmtCell = it.file_id && it.file_name
                        ? `<button type="button" class="aud-pdf-link-btn" data-aud-loan-open-pdf="${h(it.file_id)}" data-aud-loan-open-name="${h(it.file_name)}" style="font-size:12.5px;">📄 ${h(it.file_name)}</button>${it.account ? `<div class="muted" style="font-size:11px;">${h(it.account)}</div>` : ""}`
                        : `<span class="muted" style="font-size:12px;">${h(it.account || L("已匯入流水", "Imported"))}</span>`;
                      return `
                        <tr data-aud-loan-sig-row="1" data-aud-search="${h(`${it.date || ""} ${it.file_name || ""} ${it.description || ""} ${kindLbl} ${proofLbl} ${it.loan_ref || ""} ${it.deposit || ""} ${it.withdrawal || ""}`.toLowerCase())}">
                          <td style="white-space:nowrap;">${h(it.date || "—")}</td>
                          <td>${stmtCell}</td>
                          <td>${h(it.description || "—")}${it.loan_ref ? ` <span class="muted" style="font-size:11px;">(${h(it.loan_ref)})</span>` : ""}</td>
                          <td><span class="ios-badge draft">${h(kindLbl)}</span></td>
                          <td class="muted" style="font-size:12px;">${h(proofLbl)}</td>
                          <td class="num" style="${it.deposit > 0 ? "color:#15803d;font-weight:600;" : ""}">${it.deposit > 0 ? h(fmtAmt(it.deposit)) : "—"}</td>
                          <td class="num" style="${it.withdrawal > 0 ? "color:#b91c1c;font-weight:600;" : ""}">${it.withdrawal > 0 ? h(fmtAmt(it.withdrawal)) : "—"}</td>
                        </tr>`;
                    }).join("")}
                  </tbody>
                </table>
              </div>`;
            sigBody.querySelector("#audLoanSigUploadNowBtn")?.addEventListener("click", () => upInput?.click());
            sigBody.querySelectorAll("[data-aud-loan-open-pdf]").forEach((btn) => {
              btn.addEventListener("click", () => {
                bankingPdfOpen = true;
                syncAuditPdfDrawer(btn.dataset.audLoanOpenPdf, btn.dataset.audLoanOpenName, () => { bankingPdfOpen = false; });
              });
            });
            applyLoansFilters();
          } catch (err) {
            if (sigBadge) sigBadge.textContent = L("掃描失敗", "Error");
            if (main.contains(sigBody)) sigBody.innerHTML = `<span class="bad">${h(err.message || String(err))}</span>`;
          } finally {
            if (rescanBtn) rescanBtn.disabled = false;
          }
        }
        main.querySelector("#audLoanSigRescanBtn")?.addEventListener("click", () => loadLoanSignals(true));
        loadLoanSignals(false);
      };

      draw();
    } catch (e) {
      main.innerHTML = `<div class="ios-sales ios-accounting"><div class="ios-card"><div class="ios-card-b"><p class="bad">${h(e.message || String(e))}</p></div></div></div>`;
    }
  }

  // ---------- Statutory Docs (matches Bank Statements layout + structured BR/CI/NAR1) ----------
  let statutorySelectedFileId = "";
  let statutoryActiveSection = "ci";
  let statutorySearch = "";

  function loadStatutoryList(client, kind) {
    try {
      const raw = localStorage.getItem(`jb_audit_st_${kind}_${client}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return null;
  }

  function saveStatutoryList(client, kind, rows) {
    try { localStorage.setItem(`jb_audit_st_${kind}_${client}`, JSON.stringify(rows)); } catch {}
  }

  async function renderAuditStatutoryPage(client) {
    hideChromeTitle();
    ensureAuditStyles();
    if (typeof window.jbAcctEnsureStyles === "function") window.jbAcctEnsureStyles();
    const main = document.getElementById("main");
    if (!main) return;
    if (!client) {
      main.innerHTML = `<div class="ios-sales ios-accounting"><div class="ios-card"><div class="ios-empty"><strong>${h(L("請先選擇客戶", "Select a client first"))}</strong></div></div></div>`;
      return;
    }
    main.innerHTML = `<div class="ios-sales ios-accounting"><p class="muted">${h(L("正在載入法定公司文件…", "Loading Statutory Docs…"))}</p></div>`;

    try {
      const data = await fetchJson("/books/statutory-docs?client=" + encodeURIComponent(client));

      let directors = (data.directors || []).map((d) => ({ ...d }));
      let shareholders = (data.shareholders || []).map((s) => ({ ...s }));
      const shareCurrency = data.share_currency || "HKD";

      let ciRecords = loadStatutoryList(client, "ci");
      if (!ciRecords) {
        ciRecords = (data.company_name_en || data.company_name_tc || data.cr_number || data.incorporation_date)
          ? [{
              company_name_en: data.company_name_en || "",
              company_name_tc: data.company_name_tc || "",
              cr_number: data.cr_number || "",
              incorporation_date: data.incorporation_date || "",
              file_id: "",
              file_name: "",
            }]
          : [];
      }

      let brRecords = loadStatutoryList(client, "br");
      if (!brRecords) {
        brRecords = (data.br_number || data.br_valid_from || data.br_valid_to || data.business_nature || data.registered_office)
          ? [{
              br_number: data.br_number || "",
              br_branch_no: data.br_branch_no || "000",
              br_valid_from: data.br_valid_from || "",
              br_valid_to: data.br_valid_to || "",
              business_nature: data.business_nature || "",
              registered_office: data.registered_office || "",
              file_id: "",
              file_name: "",
            }]
          : [];
      }

      let nar1Records = loadStatutoryList(client, "nar1");
      if (!nar1Records) {
        nar1Records = (data.nar1_date || data.company_secretary || data.issued_shares || data.paid_up_capital)
          ? [{
              nar1_date: data.nar1_date || "",
              company_secretary: data.company_secretary || "",
              issued_shares: data.issued_shares || "",
              paid_up_capital: data.paid_up_capital || "",
              file_id: "",
              file_name: "",
            }]
          : [];
      }

      const syncDirectorsShareholdersFromDom = () => {
        main.querySelectorAll("tr[data-st-dir]").forEach((tr) => {
          const i = Number(tr.dataset.stDir);
          if (!directors[i]) return;
          directors[i].name = tr.querySelector('[data-f="name"]')?.value.trim() || "";
          directors[i].role = tr.querySelector('[data-f="role"]')?.value.trim() || "Director";
          directors[i].appointed_date = tr.querySelector('[data-f="appointed_date"]')?.value.trim() || "";
        });
        main.querySelectorAll("tr[data-st-sh]").forEach((tr) => {
          const i = Number(tr.dataset.stSh);
          if (!shareholders[i]) return;
          shareholders[i].name = tr.querySelector('[data-f="name"]')?.value.trim() || "";
          shareholders[i].shares = tr.querySelector('[data-f="shares"]')?.value.trim() || "";
          shareholders[i].share_class = tr.querySelector('[data-f="share_class"]')?.value.trim() || "Ordinary";
          shareholders[i].amount = tr.querySelector('[data-f="amount"]')?.value.trim() || "";
        });
      };

      const persistAllToBackend = async (silent = false) => {
        syncDirectorsShareholdersFromDom();
        saveStatutoryList(client, "ci", ciRecords);
        saveStatutoryList(client, "br", brRecords);
        saveStatutoryList(client, "nar1", nar1Records);
        const latestCi = ciRecords[0] || {};
        const latestBr = brRecords[0] || {};
        const latestNar = nar1Records[0] || {};
        const payload = {
          client,
          company_name_en: latestCi.company_name_en || "",
          company_name_tc: latestCi.company_name_tc || "",
          cr_number: latestCi.cr_number || "",
          incorporation_date: latestCi.incorporation_date || "",
          br_number: latestBr.br_number || "",
          br_branch_no: latestBr.br_branch_no || "000",
          br_valid_from: latestBr.br_valid_from || "",
          br_valid_to: latestBr.br_valid_to || "",
          business_nature: latestBr.business_nature || "",
          registered_office: latestBr.registered_office || "",
          nar1_date: latestNar.nar1_date || "",
          company_secretary: latestNar.company_secretary || "",
          issued_shares: latestNar.issued_shares || "",
          paid_up_capital: latestNar.paid_up_capital || "",
          share_currency: shareCurrency,
          directors,
          shareholders,
        };
        const r = await fetch("/books/statutory-docs", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || "Save failed");
        if (!silent && typeof showNotice === "function") {
          showNotice(L("已儲存法定公司文件資料。", "Statutory Docs saved."), true);
        }
      };

      const openEditModal = (kind, idx) => {
        const list = kind === "ci" ? ciRecords : kind === "br" ? brRecords : nar1Records;
        const isNew = idx === -1 || !list[idx];
        const rec = isNew
          ? (kind === "ci"
              ? { company_name_en: "", company_name_tc: "", cr_number: "", incorporation_date: "", file_id: "", file_name: "" }
              : kind === "br"
                ? { br_number: "", br_branch_no: "000", br_valid_from: "", br_valid_to: "", business_nature: "", registered_office: "", file_id: "", file_name: "" }
                : { nar1_date: "", company_secretary: "", issued_shares: "", paid_up_capital: "", file_id: "", file_name: "" })
          : { ...list[idx] };

        const titleMap = {
          ci: isNew ? L("新增公司註冊證書 (CI)", "Add CI Record") : L("編輯公司註冊證書 (CI)", "Edit CI Record"),
          br: isNew ? L("新增商業登記證 (BR)", "Add BR Record") : L("編輯商業登記證 (BR)", "Edit BR Record"),
          nar1: isNew ? L("新增周年申報表 (NAR1)", "Add NAR1 Record") : L("編輯周年申報表 (NAR1)", "Edit NAR1 Record"),
        };

        const fieldsDef = kind === "ci"
          ? [
              ["company_name_en", L("公司英文全稱", "Company Name (English)"), "e.g. GRAND BRIDGE PROPERTY AGENCY DEVELOPMENT CO., LIMITED"],
              ["company_name_tc", L("公司中文全稱", "Company Name (Chinese)"), "例如：泓昶地產代理發展有限公司"],
              ["cr_number", L("公司註冊編號 (CR No.)", "CR Number"), "e.g. 2456789"],
              ["incorporation_date", L("公司成立日期", "Date of Incorporation"), "YYYY-MM-DD"],
            ]
          : kind === "br"
            ? [
                ["br_number", L("商業登記號碼 (8 位數字)", "BR Number (8 digits)"), "e.g. 67123456"],
                ["br_branch_no", L("分行編號", "Branch No."), "000"],
                ["br_valid_from", L("生效日期", "Valid From"), "YYYY-MM-DD"],
                ["br_valid_to", L("屆滿日期", "Expiry Date"), "YYYY-MM-DD"],
                ["business_nature", L("業務性質", "Nature of Business"), "e.g. Property Agency & Referral"],
                ["registered_office", L("註冊辦事處 / 業務地址", "Registered Office / Address"), "Flat 17, Block B, 10/F..."],
              ]
            : [
                ["nar1_date", L("周年申報表日期", "NAR1 Return Date"), "YYYY-MM-DD"],
                ["company_secretary", L("公司秘書", "Company Secretary"), "e.g. Aberdeen Business Solution Limited"],
                ["issued_shares", L("已發行股份總數", "Total Issued Shares"), "e.g. 10,000"],
                ["paid_up_capital", L("已發行及繳足股本", "Issued & Paid-up Capital"), "e.g. 10,000.00"],
              ];

        const bg = document.createElement("div");
        bg.className = "aud-modal-bg";

        const renderModal = () => {
          bg.innerHTML = `
            <div class="aud-modal" role="dialog" aria-modal="true" aria-label="${h(titleMap[kind])}">
              <div class="aud-modal-h">
                <h3>${h(titleMap[kind])}</h3>
                <button type="button" class="btn small" id="audStEdClose">&times;</button>
              </div>
              <div class="aud-modal-b">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:10px;background:var(--bg-subtle,#f8fafc);border:1px solid var(--border,#e5e7eb);">
                  <div style="min-width:0;flex:1;">
                    <div style="font-size:12px;font-weight:700;">${h(L("相關文件", "Related Document"))}</div>
                    <div id="audStEdFileLabel" style="font-size:12px;color:var(--muted,#64748b);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                      ${rec.file_name ? `📄 ${h(rec.file_name)}` : h(L("尚未連結文件", "No document attached yet"))}
                    </div>
                  </div>
                  <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                    <input type="file" id="audStEdFileInput" accept=".pdf,.png,.jpg,.jpeg,.webp" hidden />
                    <button type="button" class="btn small" id="audStEdUploadBtn">📎 ${h(L("上載文件", "Upload File"))}</button>
                  </div>
                </div>
                <p id="audStEdStatus" class="muted" style="margin:0;font-size:12px;"></p>

                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;">
                  ${fieldsDef.map(([k, lbl, ph]) => `
                    <label style="display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:var(--muted,#64748b);">
                      <span>${h(lbl)}</span>
                      <input type="text" data-ed-f="${h(k)}" value="${h(rec[k] || "")}" placeholder="${h(ph)}" style="height:36px;padding:0 10px;border-radius:10px;border:1px solid var(--border,#d1d5db);font-size:13px;color:var(--fg,#0f172a);background:var(--card,#fff);" />
                    </label>`).join("")}
                </div>
              </div>
              <div class="aud-modal-f">
                <button type="button" class="btn small" id="audStEdCancel">${h(L("取消", "Cancel"))}</button>
                <button type="button" class="btn small primary" id="audStEdSave">${h(L("確定", "Save"))}</button>
              </div>
            </div>`;

          const close = () => bg.remove();
          bg.querySelector("#audStEdClose").onclick = close;
          bg.querySelector("#audStEdCancel").onclick = close;
          bg.onclick = (ev) => { if (ev.target === bg) close(); };

          const syncModalFields = () => {
            for (const [k] of fieldsDef) {
              const el = bg.querySelector(`[data-ed-f="${k}"]`);
              if (el) rec[k] = el.value.trim();
            }
          };

          const fInput = bg.querySelector("#audStEdFileInput");
          const upBtn = bg.querySelector("#audStEdUploadBtn");
          const stEl = bg.querySelector("#audStEdStatus");
          upBtn.onclick = () => fInput?.click();
          fInput.onchange = async () => {
            const f = fInput.files?.[0];
            if (!f) return;
            syncModalFields();
            upBtn.disabled = true;
            if (stEl) {
              stEl.style.color = "";
              stEl.textContent = L(`正在上載 ${f.name}…`, `Uploading ${f.name}…`);
            }
            try {
              const qs = new URLSearchParams({ client: String(client), bucket: "statutory", name: f.name });
              const ur = await fetch("/books/files/smart-upload?" + qs.toString(), {
                method: "POST",
                headers: { "content-type": f.type || "application/octet-stream" },
                body: f,
              });
              const ud = await ur.json().catch(() => ({}));
              if (!ur.ok) throw new Error(ud.error || ur.statusText);
              rec.file_id = ud.id || rec.file_id;
              rec.file_name = ud.name || f.name;
              renderModal();
              const st2 = bg.querySelector("#audStEdStatus");
              if (st2) {
                st2.style.color = "#15803d";
                st2.textContent = L(`✅ 已上載「${rec.file_name}」，請填寫以下欄位後按「確定」。`, `✅ Uploaded "${rec.file_name}". Enter the details below and click Save.`);
              }
            } catch (err) {
              upBtn.disabled = false;
              if (stEl) {
                stEl.style.color = "#b91c1c";
                stEl.textContent = err.message || String(err);
              }
            }
          };

          bg.querySelector("#audStEdSave").onclick = async () => {
            syncModalFields();
            if (isNew) list.unshift(rec);
            else list[idx] = rec;
            saveStatutoryList(client, "ci", ciRecords);
            saveStatutoryList(client, "br", brRecords);
            saveStatutoryList(client, "nar1", nar1Records);
            close();
            try { await persistAllToBackend(false); } catch (e) { if (typeof showNotice === "function") showNotice(e.message, false); }
            draw();
          };
        };

        renderModal();
        document.body.appendChild(bg);
      };

      const rowMenuHtml = (kind, idx) => `
        <div class="aud-row-menu-wrap">
          <button type="button" class="aud-row-menu-btn" data-st-rm-btn="${kind}:${idx}" aria-haspopup="menu" aria-expanded="false" aria-label="${h(L("操作", "Actions"))}">⋮</button>
          <div class="aud-row-menu" data-st-rm-menu="${kind}:${idx}" hidden>
            <button type="button" data-st-rm-edit="${kind}:${idx}">${h(L("編輯 / 上載文件", "Edit"))}</button>
            <button type="button" class="danger" data-st-rm-del="${kind}:${idx}">${h(L("刪除", "Delete"))}</button>
          </div>
        </div>`;

      const docCellHtml = (r) => r.file_id && r.file_name
        ? `<button type="button" class="aud-pdf-link-btn" data-st-open-pdf="${h(r.file_id)}" data-st-open-name="${h(r.file_name)}" style="font-size:12.5px;">📄 ${h(r.file_name)}</button>`
        : `<span class="muted">—</span>`;

      const draw = () => {
        const stFilterBarHtml = `
          <div class="aud-filter-bar">
            <input type="search" id="audStFltSearch" value="${h(statutorySearch)}" placeholder="${h(L("搜尋公司名稱、商業登記號、地址、公司秘書、董事、股東…", "Search company name, BR no., address, secretary, directors, shareholders…"))}" aria-label="${h(L("搜尋", "Search"))}" />
          </div>`;

        main.innerHTML = `
          <div class="ios-sales ios-accounting">
            <div class="ios-title-row">
              <div>
                <h1>${h(L("法定公司文件", "Statutory Docs"))}</h1>
              </div>
              <div class="ios-actions ios-inv-title-actions">
                <div class="ios-popover ios-inv-new">
                  <button type="button" class="btn" id="audStMoreBtn" data-invoice-more aria-haspopup="menu" aria-expanded="false" aria-label="${h(L("更多操作", "More actions"))}">⋮</button>
                  <div class="ios-popover-menu" id="audStMoreMenu" data-aud-more-menu hidden>
                    <button type="button" id="audStUploadTopBtn">${h(L("上載", "Upload"))}</button>
                  </div>
                </div>
                <button type="button" class="btn primary" id="audStNewTopBtn">${h(L("+ 新增", "+ New"))}</button>
              </div>
            </div>

            ${stFilterBarHtml}

            <nav class="hs-seg-tabs" role="tablist" aria-label="${h(L("法定文件類別", "Statutory document categories"))}" style="margin:0 0 12px;">
              <button type="button" role="tab" aria-selected="${statutoryActiveSection === "ci"}" class="hs-seg-tab${statutoryActiveSection === "ci" ? " active" : ""}" data-aud-st-sec="ci">${h(L("公司註冊證書 (CI)", "Certificate of Incorporation (CI)"))}</button>
              <button type="button" role="tab" aria-selected="${statutoryActiveSection === "br"}" class="hs-seg-tab${statutoryActiveSection === "br" ? " active" : ""}" data-aud-st-sec="br">${h(L("商業登記證 (BR)", "Business Registration (BR)"))}</button>
              <button type="button" role="tab" aria-selected="${statutoryActiveSection === "nar1"}" class="hs-seg-tab${statutoryActiveSection === "nar1" ? " active" : ""}" data-aud-st-sec="nar1">${h(L("周年申報表 (NAR1)", "Annual Return (NAR1)"))}</button>
            </nav>

            ${statutoryActiveSection === "ci" ? `
            <div class="ios-table-wrap ios-inv-table" style="margin-bottom:14px;">
              <table>
                <thead>
                    <tr>
                      <th>${h(L("公司英文全稱", "Company Name (English)"))}</th>
                      <th>${h(L("公司中文全稱", "Company Name (Chinese)"))}</th>
                      <th style="width:130px;">${h(L("公司註冊編號", "CR Number"))}</th>
                      <th style="width:130px;">${h(L("成立日期", "Incorporation Date"))}</th>
                      <th style="width:160px;">${h(L("相關文件", "Document"))}</th>
                      <th style="width:52px;"></th>
                    </tr>
                  </thead>
                  <tbody>
                    ${ciRecords.length ? ciRecords.map((r, idx) => `
                      <tr data-st-row="ci" data-st-search="${h(`${r.company_name_en || ""} ${r.company_name_tc || ""} ${r.cr_number || ""} ${r.incorporation_date || ""} ${r.file_name || ""}`.toLowerCase())}">
                        <td style="font-weight:600;">${h(r.company_name_en || "—")}</td>
                        <td>${h(r.company_name_tc || "—")}</td>
                        <td>${h(r.cr_number || "—")}</td>
                        <td style="white-space:nowrap;">${h(r.incorporation_date || "—")}</td>
                        <td>${docCellHtml(r)}</td>
                        <td class="num">${rowMenuHtml("ci", idx)}</td>
                      </tr>
                    `).join("") : `<tr><td colspan="6" style="text-align:center;color:var(--muted,#64748b);padding:28px;">${h(L("尚未有 CI 記錄，點擊右上角「上載」加入。", "No CI records yet. Click \"Upload\" above to add."))}</td></tr>`}
                </tbody>
              </table>
            </div>` : ""}

            ${statutoryActiveSection === "br" ? `
            <div class="ios-table-wrap ios-inv-table" style="margin-bottom:14px;">
              <table>
                <thead>
                    <tr>
                      <th style="width:120px;">${h(L("商業登記號碼", "BR Number"))}</th>
                      <th style="width:76px;">${h(L("分行", "Branch"))}</th>
                      <th style="width:115px;">${h(L("生效日期", "Valid From"))}</th>
                      <th style="width:115px;">${h(L("屆滿日期", "Expiry Date"))}</th>
                      <th style="width:170px;">${h(L("業務性質", "Nature of Business"))}</th>
                      <th>${h(L("註冊辦事處 / 業務地址", "Registered Office"))}</th>
                      <th style="width:150px;">${h(L("相關文件", "Document"))}</th>
                      <th style="width:52px;"></th>
                    </tr>
                  </thead>
                  <tbody>
                    ${brRecords.length ? brRecords.map((r, idx) => `
                      <tr data-st-row="br" data-st-search="${h(`${r.br_number || ""} ${r.br_branch_no || ""} ${r.br_valid_from || ""} ${r.br_valid_to || ""} ${r.business_nature || ""} ${r.registered_office || ""} ${r.file_name || ""}`.toLowerCase())}">
                        <td style="font-weight:600;">${h(r.br_number || "—")}</td>
                        <td>${h(r.br_branch_no || "000")}</td>
                        <td style="white-space:nowrap;">${h(r.br_valid_from || "—")}</td>
                        <td style="white-space:nowrap;">${h(r.br_valid_to || "—")}</td>
                        <td>${h(r.business_nature || "—")}</td>
                        <td>${h(r.registered_office || "—")}</td>
                        <td>${docCellHtml(r)}</td>
                        <td class="num">${rowMenuHtml("br", idx)}</td>
                      </tr>
                    `).join("") : `<tr><td colspan="8" style="text-align:center;color:var(--muted,#64748b);padding:28px;">${h(L("尚未有 BR 記錄，點擊右上角「上載」加入。", "No BR records yet. Click \"Upload\" above to add."))}</td></tr>`}
                </tbody>
              </table>
            </div>` : ""}

            ${statutoryActiveSection === "nar1" ? `
            <div class="ios-table-wrap ios-inv-table" style="margin-bottom:14px;">
              <table>
                <thead>
                    <tr>
                      <th style="width:125px;">${h(L("申報表日期", "Return Date"))}</th>
                      <th>${h(L("公司秘書", "Company Secretary"))}</th>
                      <th style="width:130px;">${h(L("已發行股份", "Issued Shares"))}</th>
                      <th style="width:135px;">${h(L("已繳足股本", "Paid-up Capital"))}</th>
                      <th style="width:155px;">${h(L("相關文件", "Document"))}</th>
                      <th style="width:52px;"></th>
                    </tr>
                  </thead>
                  <tbody>
                    ${nar1Records.length ? nar1Records.map((r, idx) => `
                      <tr data-st-row="nar1" data-st-search="${h(`${r.nar1_date || ""} ${r.company_secretary || ""} ${r.issued_shares || ""} ${r.paid_up_capital || ""} ${r.file_name || ""}`.toLowerCase())}">
                        <td style="font-weight:600;white-space:nowrap;">${h(r.nar1_date || "—")}</td>
                        <td>${h(r.company_secretary || "—")}</td>
                        <td>${h(r.issued_shares || "—")}</td>
                        <td>${h(r.paid_up_capital || "—")}</td>
                        <td>${docCellHtml(r)}</td>
                        <td class="num">${rowMenuHtml("nar1", idx)}</td>
                      </tr>
                    `).join("") : `<tr><td colspan="6" style="text-align:center;color:var(--muted,#64748b);padding:28px;">${h(L("尚未有 NAR1 記錄，點擊右上角「上載」加入。", "No NAR1 records yet. Click \"Upload\" above to add."))}</td></tr>`}
                </tbody>
              </table>
            </div>

            <div class="ios-card" style="padding:16px;margin-bottom:14px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <strong style="font-size:13.5px;">${h(L("董事名單（Directors）", "Directors"))}</strong>
                <button type="button" class="btn small" id="audStAddDirBtn">+ ${h(L("新增董事", "Add Director"))}</button>
              </div>
              <div class="ios-table-wrap ios-inv-table" style="margin-bottom:16px;box-shadow:none;border:1px solid var(--border,#e5e7eb);">
                <table>
                  <thead><tr><th>${h(L("董事姓名", "Director Name"))}</th><th>${h(L("職銜", "Role"))}</th><th>${h(L("委任日期", "Appointed Date"))}</th><th style="width:54px;"></th></tr></thead>
                  <tbody>
                    ${directors.length ? directors.map((d, idx) => `
                      <tr data-st-dir="${idx}">
                        <td><input type="text" data-f="name" value="${h(d.name)}" placeholder="e.g. LAM TO MAN" style="width:100%;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);"></td>
                        <td><input type="text" data-f="role" value="${h(d.role || "Director")}" style="width:100%;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);"></td>
                        <td><input type="text" data-f="appointed_date" value="${h(d.appointed_date || "")}" placeholder="YYYY-MM-DD" style="width:100%;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);"></td>
                        <td><button type="button" class="btn small" data-st-del-dir="${idx}" style="color:#dc2626;">✕</button></td>
                      </tr>
                    `).join("") : `<tr><td colspan="4" style="text-align:center;color:var(--muted,#64748b);padding:14px;">${h(L("尚未新增董事記錄", "No directors listed yet"))}</td></tr>`}
                  </tbody>
                </table>
              </div>

              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <strong style="font-size:13.5px;">${h(L("股東名單（Shareholders）", "Shareholders"))}</strong>
                <button type="button" class="btn small" id="audStAddShBtn">+ ${h(L("新增股東", "Add Shareholder"))}</button>
              </div>
              <div class="ios-table-wrap ios-inv-table" style="border-radius:0 0 18px 18px;box-shadow:none;">
                <table>
                  <thead><tr><th>${h(L("股東姓名 / 公司", "Shareholder Name"))}</th><th>${h(L("持股數目", "Shares"))}</th><th>${h(L("股份類別", "Class"))}</th><th>${h(L("認繳金額", "Amount"))}</th><th style="width:54px;"></th></tr></thead>
                  <tbody>
                    ${shareholders.length ? shareholders.map((s, idx) => `
                      <tr data-st-sh="${idx}">
                        <td><input type="text" data-f="name" value="${h(s.name)}" placeholder="e.g. LAM TO MAN" style="width:100%;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);"></td>
                        <td><input type="text" data-f="shares" value="${h(s.shares || "")}" placeholder="10,000" style="width:100%;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);"></td>
                        <td><input type="text" data-f="share_class" value="${h(s.share_class || "Ordinary")}" style="width:100%;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);"></td>
                        <td><input type="text" data-f="amount" value="${h(s.amount || "")}" placeholder="10,000.00" style="width:100%;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--border,#e2e8f0);"></td>
                        <td><button type="button" class="btn small" data-st-del-sh="${idx}" style="color:#dc2626;">✕</button></td>
                      </tr>
                    `).join("") : `<tr><td colspan="5" style="text-align:center;color:var(--muted,#64748b);padding:14px;">${h(L("尚未新增股東記錄", "No shareholders listed yet"))}</td></tr>`}
                  </tbody>
                </table>
              </div>
            </div>` : ""}
          </div>
        `;

        const applyStatutorySearch = () => {
          const q = String(statutorySearch || "").trim().toLowerCase();
          const clr = main.querySelector("#audStFltClear");
          if (clr) clr.hidden = !q;
          main.querySelectorAll("tr[data-st-row]").forEach((tr) => {
            tr.hidden = Boolean(q && !(tr.dataset.stSearch || "").includes(q));
          });
          main.querySelectorAll("tr[data-st-dir], tr[data-st-sh]").forEach((tr) => {
            if (!q) { tr.hidden = false; return; }
            const txt = [...tr.querySelectorAll("input")].map((i) => i.value || "").join(" ").toLowerCase();
            tr.hidden = !txt.includes(q);
          });
        };
        applyStatutorySearch();

        const stFltSec = main.querySelector("#audStFltSec");
        const stFltSearch = main.querySelector("#audStFltSearch");
        const stFltClear = main.querySelector("#audStFltClear");
        if (stFltSec) stFltSec.onchange = (ev) => { syncDirectorsShareholdersFromDom(); statutoryActiveSection = ev.currentTarget.value || "ci"; draw(); };
        if (stFltSearch) stFltSearch.oninput = (ev) => { statutorySearch = ev.currentTarget.value; applyStatutorySearch(); };
        if (stFltClear) stFltClear.onclick = () => { statutorySearch = ""; if (stFltSearch) stFltSearch.value = ""; applyStatutorySearch(); };

        main.querySelectorAll("[data-aud-st-sec]").forEach((btn) => {
          btn.addEventListener("click", () => {
            syncDirectorsShareholdersFromDom();
            statutoryActiveSection = btn.dataset.audStSec || "ci";
            draw();
          });
        });

        // Row 3-dots menus
        const closeAllRowMenus = () => {
          main.querySelectorAll(".aud-row-menu").forEach((m) => { m.hidden = true; });
          main.querySelectorAll(".aud-row-menu-btn").forEach((b) => { b.setAttribute("aria-expanded", "false"); });
        };
        main.querySelectorAll("[data-st-rm-btn]").forEach((btn) => {
          btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            const id = btn.dataset.stRmBtn;
            const menu = main.querySelector(`[data-st-rm-menu="${CSS.escape(id)}"]`);
            const wasHidden = menu ? menu.hidden : true;
            closeAllRowMenus();
            if (menu && wasHidden) {
              const rect = btn.getBoundingClientRect();
              menu.style.top = `${Math.round(rect.bottom + 4)}px`;
              menu.style.right = `${Math.max(8, Math.round(window.innerWidth - rect.right))}px`;
              menu.hidden = false;
              btn.setAttribute("aria-expanded", "true");
            }
          });
        });
        if (!window.__jbStRowMenuOutside) {
          window.__jbStRowMenuOutside = true;
          document.addEventListener("click", (ev) => {
            if (ev.target.closest(".aud-row-menu-wrap")) return;
            document.querySelectorAll(".aud-row-menu").forEach((m) => { m.hidden = true; });
            document.querySelectorAll(".aud-row-menu-btn").forEach((b) => { b.setAttribute("aria-expanded", "false"); });
          });
        }
        main.querySelectorAll("[data-st-rm-edit]").forEach((btn) => {
          btn.addEventListener("click", () => {
            closeAllRowMenus();
            syncDirectorsShareholdersFromDom();
            const [kind, idxStr] = btn.dataset.stRmEdit.split(":");
            openEditModal(kind, Number(idxStr));
          });
        });
        main.querySelectorAll("[data-st-rm-del]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            closeAllRowMenus();
            const [kind, idxStr] = btn.dataset.stRmDel.split(":");
            const idx = Number(idxStr);
            if (kind === "ci") ciRecords.splice(idx, 1);
            else if (kind === "br") brRecords.splice(idx, 1);
            else nar1Records.splice(idx, 1);
            saveStatutoryList(client, "ci", ciRecords);
            saveStatutoryList(client, "br", brRecords);
            saveStatutoryList(client, "nar1", nar1Records);
            try { await persistAllToBackend(true); } catch {}
            draw();
          });
        });

        main.querySelectorAll("[data-st-open-pdf]").forEach((btn) => {
          btn.addEventListener("click", () => {
            bankingPdfOpen = true;
            syncAuditPdfDrawer(btn.dataset.stOpenPdf, btn.dataset.stOpenName, () => { bankingPdfOpen = false; });
          });
        });

        wireMoreMenu(main, "audStMoreBtn", "audStMoreMenu");

        main.querySelector("#audStNewTopBtn")?.addEventListener("click", () => {
          syncDirectorsShareholdersFromDom();
          openEditModal(statutoryActiveSection || "ci", -1);
        });

        main.querySelector("#audStUploadTopBtn")?.addEventListener("click", () => {
          syncDirectorsShareholdersFromDom();
          openEditModal(statutoryActiveSection || "ci", -1);
          setTimeout(() => document.getElementById("audStEdFileInput")?.click(), 60);
        });

        main.querySelector("#audStAddDirBtn")?.addEventListener("click", async () => {
          syncDirectorsShareholdersFromDom();
          directors.push({ name: "", role: "Director", appointed_date: "" });
          draw();
        });
        main.querySelector("#audStAddShBtn")?.addEventListener("click", async () => {
          syncDirectorsShareholdersFromDom();
          shareholders.push({ name: "", shares: "", share_class: "Ordinary", amount: "" });
          draw();
        });
        main.querySelectorAll("[data-st-del-dir]").forEach((b) => {
          b.onclick = async () => { syncDirectorsShareholdersFromDom(); directors.splice(Number(b.dataset.stDelDir), 1); try { await persistAllToBackend(true); } catch {} draw(); };
        });
        main.querySelectorAll("[data-st-del-sh]").forEach((b) => {
          b.onclick = async () => { syncDirectorsShareholdersFromDom(); shareholders.splice(Number(b.dataset.stDelSh), 1); try { await persistAllToBackend(true); } catch {} draw(); };
        });
        main.querySelectorAll("tr[data-st-dir] input, tr[data-st-sh] input").forEach((inp) => {
          inp.addEventListener("change", () => { persistAllToBackend(true).catch(() => {}); });
        });
      };

      draw();
    } catch (e) {
      main.innerHTML = `<div class="ios-sales ios-accounting"><div class="ios-card"><div class="ios-card-b"><p class="bad">${h(e.message || String(e))}</p></div></div></div>`;
    }
  }

  // ---------- Generate Report (Draft Audit Report List & Book-Style Split Editor) ----------
  const reportFilters = { status: "", search: "" };
  let editingReportId = "";
  let editingReportData = null; // { report, model, currency }
  let editingBookSection = "cover";
  let bookEditMode = false;

  const BOOK_SECTIONS = [
    { id: "cover", title_en: "Cover Page", title_tc: "封面", pages: "Cover" },
    { id: "contents", title_en: "Contents", title_tc: "目錄", pages: "TOC" },
    { id: "director", title_en: "Director's Report", title_tc: "董事報告", pages: "pp. 1–2" },
    { id: "auditor", title_en: "Independent Auditor's Report", title_tc: "獨立核數師報告", pages: "pp. 3–5" },
    { id: "income", title_en: "Income Statement", title_tc: "損益表", pages: "p. 6" },
    { id: "bs", title_en: "Statement of Financial Position", title_tc: "財務狀況表", pages: "p. 7" },
    { id: "notes12", title_en: "Notes 1–2: General & Policies", title_tc: "附註 1–2：一般資料及政策", pages: "pp. 8–9" },
    { id: "notes37", title_en: "Notes 3–7: Income, Tax & Director", title_tc: "附註 3–7：收入、稅項及董事", pages: "p. 10" },
    { id: "notes813", title_en: "Notes 8–13: Equity, Loans & Approval", title_tc: "附註 8–13：股本、貸款及批准", pages: "p. 11" },
    { id: "detailed", title_en: "Detailed Income Statement", title_tc: "詳細損益表（管理層）", pages: "p. 12" },
  ];

  async function renderAuditReportPage(client) {
    hideChromeTitle();
    ensureAuditStyles();
    if (typeof window.jbAcctEnsureStyles === "function") window.jbAcctEnsureStyles();
    const main = document.getElementById("main");
    if (!main) return;
    if (!client) {
      main.innerHTML = `<div class="ios-sales ios-accounting"><div class="ios-card"><div class="ios-empty"><strong>${h(L("請先選擇客戶", "Select a client first"))}</strong></div></div></div>`;
      return;
    }
    main.innerHTML = `<div class="ios-sales ios-accounting"><p class="muted">${h(L("正在載入審計報告清單…", "Loading reports…"))}</p></div>`;

    try {
      const [repRes, packMeta, auditCtx] = await Promise.all([
        fetchJson("/books/audit/reports?client=" + encodeURIComponent(client)).catch(() => ({ reports: [] })),
        fetchJson("/books/hk-statpack?client=" + encodeURIComponent(client)).catch(() => null),
        loadAuditContext(client).catch(() => ({ stageFiles: {} })),
      ]);
      let reports = Array.isArray(repRes.reports) ? repRes.reports : [];
      const priorAuditFiles = (auditCtx?.stageFiles?.audit_prior_tax || []).filter((f) => /\.pdf$/i.test(String(f.name || "")));
      let selectedPriorFileId = priorAuditFiles[0]?.id || "";
      let showPriorCompare = true;
      if (editingReportId && !reports.some((r) => r.id === editingReportId)) {
        editingReportId = "";
        editingReportData = null;
      }

      const openGenerateModal = () => {
        const lastRep = reports[0] || {};
        const defaultFrom = packMeta?.period?.from || document.getElementById("from")?.value || "";
        const defaultTo = packMeta?.period?.to || document.getElementById("to")?.value || "";
        const defaultDate = new Date().toISOString().slice(0, 10);
        const defaultAuditor = lastRep.auditor_firm || packMeta?.company?.auditor_firm || "";
        const defaultCert = lastRep.auditor_cert || "";

        const bg = document.createElement("div");
        bg.className = "aud-modal-bg";
        bg.innerHTML = `
          <div class="aud-modal" style="width:min(540px,95vw);" role="dialog" aria-modal="true" aria-label="${h(L("生成草稿審計報告", "Generate Draft Audit Report"))}">
            <div class="aud-modal-h">
              <h3>${h(L("生成草稿審計報告 (SME-FRS)", "Generate Draft Audit Report"))}</h3>
              <button type="button" class="btn small" id="audRepGenClose">&times;</button>
            </div>
            <div class="aud-modal-b">
              <p class="muted" style="margin:0;font-size:12.5px;">${h(L("按照香港 SME-FRS 標準格式生成完整 14 頁財務報表及審計報告草稿（封面、目錄、董事報告、核數師報告、損益表、財務狀況表、附註 1–13 及詳細損益表）。", "Generates a complete 14-page HK SME-FRS Reports & Financial Statements PDF (Cover, Contents, Director's Report, Auditor's Report, Income Statement, Balance Sheet, Notes 1–13, and Detailed Income Statement)."))}</p>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                <label style="display:flex;flex-direction:column;gap:4px;font-size:12.5px;font-weight:600;">
                  <span>${h(L("財政年度開始", "Period From"))}</span>
                  <input type="date" id="audRepFrom" value="${h(defaultFrom)}" style="height:36px;padding:0 10px;border-radius:10px;border:1px solid var(--border,#d1d5db);" />
                </label>
                <label style="display:flex;flex-direction:column;gap:4px;font-size:12.5px;font-weight:600;">
                  <span>${h(L("財政年度結算日 (FYE)", "Period To (FYE)"))}</span>
                  <input type="date" id="audRepTo" value="${h(defaultTo)}" style="height:36px;padding:0 10px;border-radius:10px;border:1px solid var(--border,#d1d5db);" />
                </label>
              </div>
              <label style="display:flex;flex-direction:column;gap:4px;font-size:12.5px;font-weight:600;">
                <span>${h(L("報告日期", "Report Date"))}</span>
                <input type="date" id="audRepDate" value="${h(defaultDate)}" style="height:36px;padding:0 10px;border-radius:10px;border:1px solid var(--border,#d1d5db);" />
              </label>
              <div style="display:grid;grid-template-columns:1.4fr 1fr;gap:12px;">
                <label style="display:flex;flex-direction:column;gap:4px;font-size:12.5px;font-weight:600;">
                  <span>${h(L("核數師事務所名稱", "Auditor Firm Name"))}</span>
                  <input type="text" id="audRepAuditor" value="${h(defaultAuditor)}" placeholder="e.g. Yeung Chi Fai" style="height:36px;padding:0 10px;border-radius:10px;border:1px solid var(--border,#d1d5db);" />
                </label>
                <label style="display:flex;flex-direction:column;gap:4px;font-size:12.5px;font-weight:600;">
                  <span>${h(L("執業證書編號", "Practising Cert. No."))}</span>
                  <input type="text" id="audRepCert" value="${h(defaultCert)}" placeholder="e.g. P06718" style="height:36px;padding:0 10px;border-radius:10px;border:1px solid var(--border,#d1d5db);" />
                </label>
              </div>
              <label style="display:inline-flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;">
                <input type="checkbox" id="audRepDraft" checked style="width:15px;height:15px;accent-color:var(--accent,#2563eb);" />
                <span>${h(L("標記為草稿 (DRAFT)", "Mark as Draft (DRAFT)"))}</span>
              </label>
              <p id="audRepGenStatus" class="muted" style="margin:0;font-size:12px;"></p>
            </div>
            <div class="aud-modal-f">
              <button type="button" class="btn small" id="audRepGenCancel">${h(L("取消", "Cancel"))}</button>
              <button type="button" class="btn small primary" id="audRepGenSubmit">${h(L("生成報告", "Generate"))}</button>
            </div>
          </div>`;

        const close = () => bg.remove();
        bg.querySelector("#audRepGenClose").onclick = close;
        bg.querySelector("#audRepGenCancel").onclick = close;
        bg.onclick = (ev) => { if (ev.target === bg) close(); };

        bg.querySelector("#audRepGenSubmit").onclick = async () => {
          const btn = bg.querySelector("#audRepGenSubmit");
          const st = bg.querySelector("#audRepGenStatus");
          btn.disabled = true;
          btn.textContent = L("生成中…", "Generating…");
          if (st) st.textContent = L("正在彙總賬目及法定文件資料並編製 PDF…", "Compiling financial statements & statutory notes into PDF…");
          try {
            const r = await fetch("/books/audit/generate-report", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                client,
                from: bg.querySelector("#audRepFrom")?.value || "",
                to: bg.querySelector("#audRepTo")?.value || "",
                report_date: bg.querySelector("#audRepDate")?.value || "",
                auditor_firm: bg.querySelector("#audRepAuditor")?.value.trim() || "",
                auditor_cert: bg.querySelector("#audRepCert")?.value.trim() || "",
                is_draft: Boolean(bg.querySelector("#audRepDraft")?.checked),
              }),
            });
            const d = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(d.error || r.statusText);
            reports = Array.isArray(d.reports) ? d.reports : [d.report, ...reports];
            close();
            if (typeof showNotice === "function") {
              showNotice(L(`已生成草稿審計報告：${d.report?.file_name || ""}`, `Generated report: ${d.report?.file_name || ""}`), true);
            }
            draw();
          } catch (err) {
            btn.disabled = false;
            btn.textContent = L("生成報告", "Generate");
            if (st) { st.style.color = "#b91c1c"; st.textContent = err.message || String(err); }
          }
        };
        document.body.appendChild(bg);
      };

      const syncBookPageToModel = () => {
        if (!editingReportData?.model) return;
        const m = editingReportData.model;
        main.querySelectorAll("[data-bk-f]").forEach((el) => {
          const key = el.dataset.bkF;
          if (el.type === "checkbox") m[key] = Boolean(el.checked);
          else if (key === "directors_csv") {
            m.directors = el.value.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean);
          } else if (el.type === "number") {
            m[key] = el.value === "" ? 0 : Number(el.value);
          } else {
            m[key] = el.value;
          }
        });
        const syncArr = (attr, arrKey) => {
          const rows = main.querySelectorAll(`tr[${attr}]`);
          if (!rows.length) return;
          const next = [];
          rows.forEach((tr) => {
            const name = tr.querySelector('[data-rf="name"]')?.value.trim() || "";
            const current = Number(tr.querySelector('[data-rf="current"]')?.value || 0) || 0;
            const prior = Number(tr.querySelector('[data-rf="prior"]')?.value || 0) || 0;
            if (name || current || prior) next.push({ name, current, prior });
          });
          m[arrKey] = next;
        };
        syncArr("data-bk-bs-asset", "bs_assets");
        syncArr("data-bk-bs-liab", "bs_liabilities");
        syncArr("data-bk-det-inc", "det_income_rows");
        syncArr("data-bk-det-oth", "det_other_rows");
        syncArr("data-bk-det-fin", "det_finance_rows");
        syncArr("data-bk-det-adm", "det_admin_rows");
      };

      const renderBookSectionFields = (secId) => {
        if (!editingReportData?.model) return "";
        const activeSec = secId || editingBookSection;
        const m = editingReportData.model;
        const curYr = String(m.fyeIso || m.period_to || "2026").slice(0, 4);
        const priYr = String(m.priorFyeIso || (Number(curYr) - 1)).slice(0, 4);
        const coName = m.company_name_en || "COMPANY LIMITED";
        const fmtLongDate = (raw) => {
          const s = String(raw || "").trim();
          if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
            const d = new Date(s + "T00:00:00Z");
            if (!Number.isNaN(d.valueOf())) {
              const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
              return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
            }
          }
          return s;
        };
        const fyeLong = fmtLongDate(m.fyeLong || m.fyeIso || m.period_to || "");
        const fmtAcct = (v) => {
          const n = Math.round(Number(v || 0));
          if (n === 0) return "-";
          const s = Math.abs(n).toLocaleString("en-US");
          return n < 0 ? `(${s})` : s;
        };
        const sheetHeader = (titleLines, underlined = false) => `
          <div class="aud-rpt-co-row">
            <div class="aud-rpt-co">${h(coName)}</div>
            ${m.is_draft && bookEditMode ? `<div class="aud-rpt-draft">DRAFT</div>` : ""}
          </div>
          ${underlined
            ? `<div class="aud-rpt-title-plain">${titleLines.map((l) => h(l)).join("<br/>")}</div>`
            : `<div class="aud-rpt-title">${titleLines.map((l) => h(l)).join("<br/>")}</div>`}`;
        const sheetFooter = (pgLabel) => pgLabel
          ? `<div class="aud-rpt-double-foot"><span>${h(pgLabel)}</span></div>`
          : "";
        const inlineIn = (key, val, cls = "", type = "text", ph = "", extraStyle = "") =>
          `<input type="${type}" class="aud-rpt-input ${cls}" data-bk-f="${h(key)}" value="${h(val ?? "")}" placeholder="${h(ph)}" ${type === "number" ? 'step="1"' : ""} ${extraStyle ? `style="${extraStyle}"` : ""} />`;
        const inlineNum = (key, val, negateInPreview = false) => {
          const n = Math.round(Number(val || 0));
          if (!bookEditMode) {
            const disp = negateInPreview && n > 0 ? -n : n;
            return `<span>${h(fmtAcct(disp))}</span>`;
          }
          return inlineIn(key, n, "num", "number");
        };
        const inlineArea = (key, val, ph = "", rows = 3) =>
          `<textarea class="aud-rpt-textarea" rows="${rows}" data-bk-f="${h(key)}" placeholder="${h(ph)}">${h(val ?? "")}</textarea>`;
        const acctRowsHtml = (attr, rows, opts = {}) => {
          const { withNotes = false, ruleLast = false } = opts;
          const colCount = (withNotes ? 4 : 3) + (bookEditMode ? 1 : 0);
          return (rows || []).length
            ? rows.map((r, i) => {
                const isLast = ruleLast && i === rows.length - 1;
                const numCls = isLast ? "num rule-b" : "num";
                return `
                  <tr ${attr}="${i}">
                    <td>${bookEditMode ? `<input type="text" class="aud-rpt-input" data-rf="name" value="${h(r.name || "")}" placeholder="Account / description" />` : `<span>${h(r.name || "")}</span>`}</td>
                    ${withNotes ? `<td style="text-align:center;">${h(r.note || "")}</td>` : ""}
                    <td class="${numCls}">${bookEditMode ? `<input type="number" step="1" class="aud-rpt-input num" data-rf="current" value="${h(Math.round(Number(r.current || 0)))}" />` : `<span>${h(fmtAcct(r.current))}</span>`}</td>
                    <td class="${numCls}">${bookEditMode ? `<input type="number" step="1" class="aud-rpt-input num" data-rf="prior" value="${h(Math.round(Number(r.prior || 0)))}" />` : `<span>${h(fmtAcct(r.prior))}</span>`}</td>
                    ${bookEditMode ? `<td style="width:24px;text-align:center;"><button type="button" data-bk-del-row="${attr}:${i}" title="Remove row" style="border:0;background:transparent;color:#94a3b8;cursor:pointer;font-size:13px;padding:2px 4px;">✕</button></td>` : ""}
                  </tr>`;
              }).join("")
            : `<tr><td colspan="${colCount}" style="color:#64748b;font-style:italic;padding:4px 0;">—</td></tr>`;
        };

        if (activeSec === "contents") {
          const tocItems = [
            { sec: "director", label: "Director's Report", pg: "1 – 2" },
            { sec: "auditor", label: "Independent Auditor's Report", pg: "3 – 5" },
            { sec: "income", label: "Income Statement", pg: "6" },
            { sec: "bs", label: "Statement of Financial Position", pg: "7" },
            { sec: "notes12", label: "Notes to the Financial Statements", pg: "8 – 11" },
            { sec: "detailed", label: "Detailed Income Statement (For Management Purpose Only)", pg: "12" },
          ];
          return `
            <div class="aud-rpt-sheet">
              ${sheetHeader(["CONTENTS"])}
              <table class="aud-rpt-toc-tbl">
                <thead><tr><th style="text-align:left;"></th><th>Pages</th></tr></thead>
                <tbody>
                  ${tocItems.map((it) => `
                    <tr>
                      <td><button type="button" class="aud-rpt-toc-link" data-bk-sec="${h(it.sec)}">${h(it.label)}</button></td>
                      <td class="pg">${h(it.pg)}</td>
                    </tr>`).join("")}
                </tbody>
              </table>
              ${sheetFooter("")}
            </div>`;
        }

        if (activeSec === "cover") {
          return `
            <div class="aud-rpt-sheet">
              <div class="aud-rpt-co-row" style="justify-content:flex-end;">
                ${m.is_draft ? `<div class="aud-rpt-draft">DRAFT</div>` : `<span></span>`}
              </div>
              <div class="aud-rpt-cover">
                <div style="width:100%;max-width:520px;">
                  ${inlineIn("company_name_en", m.company_name_en, "bold center", "text", "COMPANY NAME LIMITED", "font-size:18px;letter-spacing:.03em;text-transform:uppercase;padding:6px 8px;")}
                </div>
                <div style="font-size:16px;font-weight:700;margin-top:8px;">Reports and Financial Statements</div>
                <div style="display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;font-size:14px;">
                  <span>For the year ended</span>
                  ${inlineIn("period_to", m.fyeIso || m.period_to || "", "center", "date", "", "width:155px;")}
                </div>
              </div>
              <div class="aud-rpt-meta-inline" style="border-top:1px solid #e2e8f0;padding-top:12px;justify-content:space-between;">
                <label>
                  <span>${h(L("報告日期：", "Report Date:"))}</span>
                  ${inlineIn("report_date", m.report_date || "", "", "date", "", "width:150px;")}
                </label>
                <label style="cursor:pointer;">
                  <input type="checkbox" data-bk-f="is_draft" ${m.is_draft ? "checked" : ""} style="width:14px;height:14px;accent-color:#111;" />
                  <span>${h(L("顯示 DRAFT 草稿印記", "Show DRAFT stamp"))}</span>
                </label>
              </div>
            </div>`;
        }

        if (activeSec === "director") {
          return `
            <div class="aud-rpt-sheet">
              ${sheetHeader(["DIRECTOR'S REPORT"], true)}
              <p style="margin:2px 0 6px;">The director submits the report together with the audited financial statements for the year ended <strong>${h(fyeLong)}</strong>.</p>
              <div class="aud-rpt-sub">Principal activities</div>
              <div style="display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;">
                <span>The principal activity of the Company is</span>
                <span style="flex:1;min-width:220px;">${inlineIn("principal_activities", m.principal_activities, "", "text", "trading / investment holding / consultancy")}</span>
              </div>
              <div class="aud-rpt-sub">Results and appropriations</div>
              ${inlineArea("dr_results_text", m.dr_results_text, "The results of the Company for the year ended ... are set out in the income statement on page 6. The director does not recommend the payment of a dividend.", 3)}
              <div class="aud-rpt-sub">Directors</div>
              <div style="font-size:12.5px;color:#475569;margin-bottom:2px;">The director(s) of the Company during the year and up to the date of this report (comma-separated):</div>
              ${inlineIn("directors_csv", (m.directors || []).join(", "), "bold", "text", "Director full name(s)")}
              <div class="aud-rpt-sub">Management contracts</div>
              ${inlineArea("dr_management_text", m.dr_management_text, "No contracts concerning the management and administration of the whole or any substantial part of the business of the Company were entered into or existed during the year.", 2)}
              <div class="aud-rpt-sub">Business review</div>
              ${inlineArea("dr_business_review_text", m.dr_business_review_text, "The Company falls within reporting exemption for the financial year. Accordingly, the Company is exempted from preparing a business review.", 2)}
              <div class="aud-rpt-sub">Auditor</div>
              <div style="display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;">
                <span>The financial statements have been audited by</span>
                <span style="flex:1;min-width:200px;">${inlineIn("auditor_firm", m.auditor_firm, "bold", "text", "Auditor Firm Name")}</span>
                <span>who retire and, being eligible, offer themselves for re-appointment.</span>
              </div>
              <div style="margin-top:18px;display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;">
                <div>
                  <div>On behalf of the Board</div>
                  <div style="margin-top:26px;border-top:1px solid #000;padding-top:3px;min-width:180px;"><strong>${h((m.directors || [])[0] || "Director")}</strong><br/><span style="font-size:12px;">Director</span></div>
                </div>
                <div class="aud-rpt-meta-inline">
                  <span>Hong Kong,</span>
                  ${inlineIn("report_date", m.report_date || "", "", "date", "", "width:150px;")}
                </div>
              </div>
              ${sheetFooter("- 1 -")}
            </div>`;
        }

        if (activeSec === "auditor") {
          return `
            <div class="aud-rpt-sheet">
              <div class="aud-rpt-co-row">
                <div style="flex:1;">
                  ${inlineIn("auditor_firm", m.auditor_firm, "bold", "text", "AUDITOR FIRM NAME", "font-size:15px;text-transform:uppercase;max-width:420px;")}
                  <div style="font-style:italic;font-size:12.5px;color:#334155;margin-top:2px;">Certified Public Accountant (Practising)</div>
                </div>
                ${m.is_draft ? `<div class="aud-rpt-draft">DRAFT</div>` : ""}
              </div>
              <div class="aud-rpt-title-plain" style="margin-top:10px;">INDEPENDENT AUDITOR'S REPORT</div>
              <div style="font-weight:700;text-transform:uppercase;font-size:12.5px;margin-bottom:4px;">TO THE MEMBER OF ${h(coName)}<br/><span style="font-weight:400;font-style:italic;text-transform:none;">(incorporated in Hong Kong with limited liability)</span></div>
              <div class="aud-rpt-sub">Opinion</div>
              ${inlineArea("aud_opinion_text", m.aud_opinion_text, "We have audited the financial statements of the Company set out on pages 6 to 11, which comprise the statement of financial position as at ..., and the income statement for the year then ended, and notes to the financial statements... (leave blank for standard HK SME-FRS wording)", 4)}
              <div class="aud-rpt-sub">Basis for Opinion</div>
              ${inlineArea("aud_basis_text", m.aud_basis_text, "We conducted our audit in accordance with Hong Kong Standards on Auditing (HKSAs) and with reference to Practice Note 900 (Revised) issued by the HKICPA... (leave blank for standard wording)", 3)}
              <div class="aud-rpt-sub">Other Information</div>
              ${inlineArea("aud_other_info_text", m.aud_other_info_text, "The director is responsible for the other information... (leave blank for standard wording)", 3)}
              <div style="margin-top:18px;display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;">
                <div style="min-width:240px;">
                  <div style="font-weight:700;">${h(m.auditor_firm || "Auditor Firm")}</div>
                  <div style="font-size:12.5px;">Certified Public Accountant (Practising)</div>
                  <div style="display:flex;align-items:center;gap:6px;margin-top:4px;font-size:12.5px;">
                    <span>Practising Certificate Number:</span>
                    ${inlineIn("auditor_cert", m.auditor_cert || "", "bold", "text", "e.g. P06718", "width:120px;")}
                  </div>
                </div>
                <div class="aud-rpt-meta-inline">
                  <span>Hong Kong,</span>
                  ${inlineIn("report_date", m.report_date || "", "", "date", "", "width:150px;")}
                </div>
              </div>
              ${sheetFooter("- 3 -")}
            </div>`;
        }

        if (activeSec === "income") {
          const revCur = Number(m.is_revenue_cur || 0), revPri = Number(m.is_revenue_pri || 0);
          const othCur = Number(m.is_other_cur || 0), othPri = Number(m.is_other_pri || 0);
          const finCur = Number(m.is_fin_cur || 0), finPri = Number(m.is_fin_pri || 0);
          const admCur = Number(m.is_admin_cur || 0), admPri = Number(m.is_admin_pri || 0);
          const totOpCur = finCur + admCur, totOpPri = finPri + admPri;
          const taxCur = Number(m.is_tax_cur || 0), taxPri = Number(m.is_tax_pri || 0);
          const pbtCur = (revCur + othCur) - totOpCur;
          const pbtPri = (revPri + othPri) - totOpPri;
          const patCur = pbtCur - taxCur;
          const patPri = pbtPri - taxPri;
          return `
            <div class="aud-rpt-sheet">
              ${sheetHeader(["INCOME STATEMENT", `FOR THE YEAR ENDED ${fyeLong.toUpperCase()}`])}
              <table class="aud-rpt-tbl" style="margin-top:4px;">
                <thead>
                  <tr>
                    <th></th>
                    <th style="width:56px;text-align:center;">Notes</th>
                    <th class="num" style="width:104px;">${h(curYr)}<br/>HK$</th>
                    <th class="num" style="width:104px;">${h(priYr)}<br/>HK$</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style="padding-top:12px;">Revenue</td>
                    <td style="text-align:center;padding-top:12px;">3</td>
                    <td class="num" style="padding-top:12px;">${inlineNum("is_revenue_cur", revCur, false)}</td>
                    <td class="num" style="padding-top:12px;">${inlineNum("is_revenue_pri", revPri, false)}</td>
                  </tr>
                  <tr>
                    <td style="padding-top:8px;">Other income</td>
                    <td style="text-align:center;padding-top:8px;">3</td>
                    <td class="num" style="padding-top:8px;">${inlineNum("is_other_cur", othCur, false)}</td>
                    <td class="num" style="padding-top:8px;">${inlineNum("is_other_pri", othPri, false)}</td>
                  </tr>
                  <tr><td colspan="4" style="height:14px;"></td></tr>
                  <tr>
                    <td>Finance cost</td>
                    <td style="text-align:center;"></td>
                    <td class="num">${inlineNum("is_fin_cur", finCur, true)}</td>
                    <td class="num">${inlineNum("is_fin_pri", finPri, true)}</td>
                  </tr>
                  <tr>
                    <td>Administrative expenses</td>
                    <td style="text-align:center;"></td>
                    <td class="num rule-b">${inlineNum("is_admin_cur", admCur, true)}</td>
                    <td class="num rule-b">${inlineNum("is_admin_pri", admPri, true)}</td>
                  </tr>
                  <tr>
                    <td style="padding-top:2px;"><strong>Total other operating expenses</strong></td>
                    <td></td>
                    <td class="num" style="padding-top:2px;" data-rpt-calc="tot_op_cur">${h(fmtAcct(totOpCur > 0 ? -totOpCur : totOpCur))}</td>
                    <td class="num" style="padding-top:2px;" data-rpt-calc="tot_op_pri">${h(fmtAcct(totOpPri > 0 ? -totOpPri : totOpPri))}</td>
                  </tr>
                  <tr><td colspan="4" style="height:10px;"></td></tr>
                  <tr>
                    <td><strong>Profit/(loss) from operations before taxation</strong></td>
                    <td style="text-align:center;">4</td>
                    <td class="num" data-rpt-calc="pbt_cur">${h(fmtAcct(pbtCur))}</td>
                    <td class="num" data-rpt-calc="pbt_pri">${h(fmtAcct(pbtPri))}</td>
                  </tr>
                  <tr>
                    <td style="padding-top:8px;">Taxation</td>
                    <td style="text-align:center;padding-top:8px;">5</td>
                    <td class="num rule-b" style="padding-top:8px;">${inlineNum("is_tax_cur", taxCur, true)}</td>
                    <td class="num rule-b" style="padding-top:8px;">${inlineNum("is_tax_pri", taxPri, true)}</td>
                  </tr>
                  <tr>
                    <td style="padding-top:8px;"><strong>Profit/(loss) for the year</strong></td>
                    <td></td>
                    <td class="num rule-double" style="padding-top:8px;" data-rpt-calc="pat_cur">${h(fmtAcct(patCur))}</td>
                    <td class="num rule-double" style="padding-top:8px;" data-rpt-calc="pat_pri">${h(fmtAcct(patPri))}</td>
                  </tr>
                </tbody>
              </table>
              <div class="aud-rpt-bottom-note">The accompanying accounting policies and explanatory notes form an integral part of, and should be read in conjunction with, these financial statements.</div>
            </div>`;
        }

        if (activeSec === "bs") {
          const sumArr = (arr, k) => (arr || []).reduce((s, r) => s + (Number(r?.[k] || 0) || 0), 0);
          const totACur = sumArr(m.bs_assets, "current"), totAPri = sumArr(m.bs_assets, "prior");
          const totLCur = sumArr(m.bs_liabilities, "current"), totLPri = sumArr(m.bs_liabilities, "prior");
          const netCur = totACur - totLCur, netPri = totAPri - totLPri;
          const scCur = Number(m.bs_share_cap_cur || 0), scPri = Number(m.bs_share_cap_pri || 0);
          const reCur = netCur - scCur, rePri = netPri - scPri;
          const bsCols = bookEditMode ? 5 : 4;
          const netCurLbl = netCur < 0 ? "NET CURRENT LIABILITIES" : "NET CURRENT ASSETS/(LIABILITIES)";
          const netLbl = netCur < 0 ? "NET LIABILITIES" : "NET ASSETS/(LIABILITIES)";
          return `
            <div class="aud-rpt-sheet">
              ${sheetHeader(["STATEMENT OF FINANCIAL POSITION", `AT ${fyeLong.toUpperCase()}`])}
              <table class="aud-rpt-tbl" style="margin-top:4px;">
                <thead>
                  <tr>
                    <th></th>
                    <th style="width:56px;text-align:center;">Notes</th>
                    <th class="num" style="width:104px;">${h(curYr)}<br/>HK$</th>
                    <th class="num" style="width:104px;">${h(priYr)}<br/>HK$</th>
                    ${bookEditMode ? `<th style="width:24px;"></th>` : ""}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colspan="${bookEditMode ? 4 : 4}" style="font-weight:700;padding-top:10px;">CURRENT ASSETS</td>
                    ${bookEditMode ? `<td style="text-align:right;padding-top:10px;"><button type="button" class="btn small" id="audBkAddAsset" style="font-family:sans-serif;font-size:11px;padding:2px 7px;">+ Row</button></td>` : ""}
                  </tr>
                  ${acctRowsHtml("data-bk-bs-asset", m.bs_assets, { withNotes: true, ruleLast: true })}
                  <tr>
                    <td></td>
                    <td></td>
                    <td class="num" style="padding-top:2px;" data-rpt-calc="bs_ta_cur">${h(fmtAcct(totACur))}</td>
                    <td class="num" style="padding-top:2px;" data-rpt-calc="bs_ta_pri">${h(fmtAcct(totAPri))}</td>
                    ${bookEditMode ? `<td></td>` : ""}
                  </tr>
                  <tr><td colspan="${bsCols}" style="height:10px;"></td></tr>
                  <tr>
                    <td><strong>TOTAL ASSETS</strong></td>
                    <td></td>
                    <td class="num" data-rpt-calc="bs_ta_cur">${h(fmtAcct(totACur))}</td>
                    <td class="num" data-rpt-calc="bs_ta_pri">${h(fmtAcct(totAPri))}</td>
                    ${bookEditMode ? `<td></td>` : ""}
                  </tr>
                  <tr><td colspan="${bsCols}" style="height:10px;"></td></tr>
                  <tr>
                    <td colspan="${bookEditMode ? 4 : 4}" style="font-weight:700;">CURRENT LIABILITIES</td>
                    ${bookEditMode ? `<td style="text-align:right;"><button type="button" class="btn small" id="audBkAddLiab" style="font-family:sans-serif;font-size:11px;padding:2px 7px;">+ Row</button></td>` : ""}
                  </tr>
                  ${acctRowsHtml("data-bk-bs-liab", m.bs_liabilities, { withNotes: true, ruleLast: true })}
                  <tr>
                    <td></td>
                    <td></td>
                    <td class="num" style="padding-top:2px;" data-rpt-calc="bs_tl_cur">${h(fmtAcct(totLCur))}</td>
                    <td class="num" style="padding-top:2px;" data-rpt-calc="bs_tl_pri">${h(fmtAcct(totLPri))}</td>
                    ${bookEditMode ? `<td></td>` : ""}
                  </tr>
                  <tr><td colspan="${bsCols}" style="height:10px;"></td></tr>
                  <tr>
                    <td><strong>${h(netCurLbl)}</strong></td>
                    <td></td>
                    <td class="num" data-rpt-calc="bs_na_cur">${h(fmtAcct(netCur))}</td>
                    <td class="num" data-rpt-calc="bs_na_pri">${h(fmtAcct(netPri))}</td>
                    ${bookEditMode ? `<td></td>` : ""}
                  </tr>
                  <tr><td colspan="${bsCols}" style="height:10px;"></td></tr>
                  <tr>
                    <td><strong>${h(netLbl)}</strong></td>
                    <td></td>
                    <td class="num" data-rpt-calc="bs_na_cur">${h(fmtAcct(netCur))}</td>
                    <td class="num" data-rpt-calc="bs_na_pri">${h(fmtAcct(netPri))}</td>
                    ${bookEditMode ? `<td></td>` : ""}
                  </tr>
                  <tr><td colspan="${bsCols}" style="height:10px;"></td></tr>
                  <tr><td colspan="${bsCols}" style="font-weight:700;">EQUITY</td></tr>
                  <tr>
                    <td>Share Capital</td>
                    <td style="text-align:center;">8</td>
                    <td class="num">${inlineNum("bs_share_cap_cur", scCur, false)}</td>
                    <td class="num">${inlineNum("bs_share_cap_pri", scPri, false)}</td>
                    ${bookEditMode ? `<td></td>` : ""}
                  </tr>
                  <tr>
                    <td>Retained earnings</td>
                    <td style="text-align:center;">10</td>
                    <td class="num rule-b" data-rpt-calc="bs_re_cur">${h(fmtAcct(reCur))}</td>
                    <td class="num rule-b" data-rpt-calc="bs_re_pri">${h(fmtAcct(rePri))}</td>
                    ${bookEditMode ? `<td></td>` : ""}
                  </tr>
                  <tr>
                    <td style="padding-top:8px;"><strong>TOTAL EQUITY</strong></td>
                    <td></td>
                    <td class="num rule-double" style="padding-top:8px;" data-rpt-calc="bs_te_cur">${h(fmtAcct(netCur))}</td>
                    <td class="num rule-double" style="padding-top:8px;" data-rpt-calc="bs_te_pri">${h(fmtAcct(netPri))}</td>
                    ${bookEditMode ? `<td></td>` : ""}
                  </tr>
                </tbody>
              </table>
              <div class="aud-rpt-bottom-note" style="margin-top:30px;">The accompanying accounting policies and explanatory notes form an integral part of, and should be read in conjunction with, these financial statements.</div>
              <div style="margin-top:18px;font-size:12px;">Approved by director of the Company:</div>
              <div style="margin-top:58px;border-top:1px solid #000;width:210px;padding-top:4px;font-size:12px;">${h((m.directors || [])[0] || "Director")}</div>
              <div style="margin-top:14px;font-size:12px;">Date: ${h(fmtLongDate(m.report_date || fyeLong))}</div>
            </div>`;
        }

        if (activeSec === "notes12") {
          return `
            <div class="aud-rpt-sheet">
              ${sheetHeader(["ACCOUNTING POLICIES AND EXPLANATORY NOTES TO THE FINANCIAL STATEMENTS", `FOR THE YEAR ENDED ${fyeLong.toUpperCase()}`])}
              <div class="aud-rpt-note-row">
                <div class="aud-rpt-note-num">1.</div>
                <div>
                  <div style="font-weight:700;margin-bottom:4px;">Reporting entity / General</div>
                  <div style="display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
                    <span>Registered office:</span>
                    <span style="flex:1;min-width:240px;">${inlineIn("registered_office", m.registered_office, "", "text", "Registered office address in Hong Kong")}</span>
                  </div>
                  ${inlineArea("note1_text", m.note1_text, "Leave blank for standard Note 1 wording (incorporated in Hong Kong with limited liability; principal activity...).", 3)}
                </div>
              </div>
              <div class="aud-rpt-note-row">
                <div class="aud-rpt-note-num">2.</div>
                <div>
                  <div style="font-weight:700;margin-bottom:4px;">Basis of preparation and accounting policies</div>
                  ${inlineArea("note2_text", m.note2_text, "Leave blank for standard HK SME-FRS (Small and Medium-sized Entity Financial Reporting Standard) basis of preparation & significant accounting policies.", 5)}
                </div>
              </div>
              ${sheetFooter("- 8 -")}
            </div>`;
        }

        if (activeSec === "notes37") {
          return `
            <div class="aud-rpt-sheet">
              ${sheetHeader(["ACCOUNTING POLICIES AND EXPLANATORY NOTES TO THE FINANCIAL STATEMENTS", `FOR THE YEAR ENDED ${fyeLong.toUpperCase()}`])}
              <div class="aud-rpt-note-row">
                <div class="aud-rpt-note-num">3.</div>
                <div>
                  <div style="font-weight:700;margin-bottom:4px;">Revenue and other income</div>
                  <table class="aud-rpt-tbl">
                    <thead><tr><th></th><th class="num" style="width:130px;">${h(curYr)} HK$</th><th class="num" style="width:130px;">${h(priYr)} HK$</th></tr></thead>
                    <tbody>
                      <tr><td>Bank interest income</td><td class="num">${inlineIn("bank_int_cur", Math.round(m.bank_int_cur || 0), "num", "number")}</td><td class="num">${inlineIn("bank_int_pri", Math.round(m.bank_int_pri || 0), "num", "number")}</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div class="aud-rpt-note-row">
                <div class="aud-rpt-note-num">4.</div>
                <div>
                  <div style="font-weight:700;margin-bottom:4px;">Profit/(loss) before tax</div>
                  <table class="aud-rpt-tbl">
                    <thead><tr><th>Profit/(loss) before tax is arrived at after charging:</th><th class="num" style="width:130px;">${h(curYr)} HK$</th><th class="num" style="width:130px;">${h(priYr)} HK$</th></tr></thead>
                    <tbody>
                      <tr><td>Auditor's remuneration</td><td class="num">${inlineIn("note4_audit_fee_cur", Math.round(m.note4_audit_fee_cur || 0), "num", "number")}</td><td class="num">${inlineIn("note4_audit_fee_pri", Math.round(m.note4_audit_fee_pri || 0), "num", "number")}</td></tr>
                      <tr><td>Total staff costs</td><td class="num">${inlineIn("note4_staff_cur", Math.round(m.note4_staff_cur || 0), "num", "number")}</td><td class="num">${inlineIn("note4_staff_pri", Math.round(m.note4_staff_pri || 0), "num", "number")}</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div class="aud-rpt-note-row">
                <div class="aud-rpt-note-num">5.</div>
                <div>
                  <div style="font-weight:700;margin-bottom:4px;">Income tax expenses</div>
                  ${inlineArea("note5_tax_text", m.note5_tax_text, "Leave blank for standard Hong Kong Profits Tax two-tiered rates wording.", 2)}
                </div>
              </div>
              <div class="aud-rpt-note-row">
                <div class="aud-rpt-note-num">6.</div>
                <div>
                  <div style="font-weight:700;margin-bottom:4px;">Director's remuneration</div>
                  <table class="aud-rpt-tbl">
                    <thead><tr><th></th><th class="num" style="width:130px;">${h(curYr)} HK$</th><th class="num" style="width:130px;">${h(priYr)} HK$</th></tr></thead>
                    <tbody>
                      <tr><td>Fees</td><td class="num">${inlineIn("note6_dir_fees_cur", Math.round(m.note6_dir_fees_cur || 0), "num", "number")}</td><td class="num">${inlineIn("note6_dir_fees_pri", Math.round(m.note6_dir_fees_pri || 0), "num", "number")}</td></tr>
                      <tr><td>Other emoluments</td><td class="num">${inlineIn("note6_dir_other_cur", Math.round(m.note6_dir_other_cur || 0), "num", "number")}</td><td class="num">${inlineIn("note6_dir_other_pri", Math.round(m.note6_dir_other_pri || 0), "num", "number")}</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div class="aud-rpt-note-row">
                <div class="aud-rpt-note-num">7.</div>
                <div>
                  <div style="font-weight:700;margin-bottom:4px;">Amount due from / (to) a director</div>
                  ${inlineArea("note7_director_amt_text", m.note7_director_amt_text, "Leave blank for standard Cap. 622 s.383 disclosure wording.", 2)}
                </div>
              </div>
              ${sheetFooter("- 9 -")}
            </div>`;
        }

        if (activeSec === "notes813") {
          return `
            <div class="aud-rpt-sheet">
              ${sheetHeader(["ACCOUNTING POLICIES AND EXPLANATORY NOTES TO THE FINANCIAL STATEMENTS", `FOR THE YEAR ENDED ${fyeLong.toUpperCase()}`])}
              <div class="aud-rpt-note-row">
                <div class="aud-rpt-note-num">8.</div>
                <div>
                  <div style="font-weight:700;margin-bottom:4px;">Share capital</div>
                  <div style="display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;">
                    <span>Issued and fully paid:</span>
                    <span style="flex:1;min-width:220px;">${inlineIn("issued_shares_text", m.issued_shares_text, "", "text", "e.g. 10,000 ordinary shares")}</span>
                  </div>
                </div>
              </div>
              <div class="aud-rpt-note-row">
                <div class="aud-rpt-note-num">9.</div>
                <div>
                  <div style="font-weight:700;margin-bottom:4px;">Bank borrowing</div>
                  <table class="aud-rpt-tbl">
                    <thead><tr><th></th><th class="num" style="width:130px;">${h(curYr)} HK$</th><th class="num" style="width:130px;">${h(priYr)} HK$</th></tr></thead>
                    <tbody>
                      <tr><td>Bank loan / facility</td><td class="num">${inlineIn("note9_borrowing_cur", Math.round(m.note9_borrowing_cur || 0), "num", "number")}</td><td class="num">${inlineIn("note9_borrowing_pri", Math.round(m.note9_borrowing_pri || 0), "num", "number")}</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div class="aud-rpt-note-row">
                <div class="aud-rpt-note-num">11.</div>
                <div>
                  <div style="font-weight:700;margin-bottom:4px;">Going concern</div>
                  ${inlineArea("note11_going_concern_text", m.note11_going_concern_text, "Leave blank for standard going concern disclosure.", 2)}
                </div>
              </div>
              <div class="aud-rpt-note-row">
                <div class="aud-rpt-note-num">12.</div>
                <div>
                  <div style="font-weight:700;margin-bottom:4px;">Contingent liabilities</div>
                  ${inlineArea("note12_contingent_text", m.note12_contingent_text, "Leave blank for standard contingent liability disclosure.", 2)}
                </div>
              </div>
              <div class="aud-rpt-note-row">
                <div class="aud-rpt-note-num">13.</div>
                <div>
                  <div style="font-weight:700;margin-bottom:4px;">Approval of financial statements</div>
                  ${inlineArea("note13_approval_text", m.note13_approval_text, "Leave blank for standard approval wording.", 2)}
                </div>
              </div>
              ${sheetFooter("- 10 -")}
            </div>`;
        }

        if (editingBookSection === "detailed") {
          const sumArr = (arr, k) => (arr || []).reduce((s, r) => s + (Number(r?.[k] || 0) || 0), 0);
          const incCur = sumArr(m.det_income_rows, "current"), incPri = sumArr(m.det_income_rows, "prior");
          const othCur = sumArr(m.det_other_rows, "current"), othPri = sumArr(m.det_other_rows, "prior");
          const finCur = sumArr(m.det_finance_rows, "current"), finPri = sumArr(m.det_finance_rows, "prior");
          const admCur = sumArr(m.det_admin_rows, "current"), admPri = sumArr(m.det_admin_rows, "prior");
          const netCur = (incCur + othCur) - (finCur + admCur);
          const netPri = (incPri + othPri) - (finPri + admPri);
          return `
            <div class="aud-rpt-sheet">
              ${sheetHeader(["DETAILED INCOME STATEMENT", `FOR THE YEAR ENDED ${fyeLong.toUpperCase()}`, "(FOR MANAGEMENT PURPOSE ONLY)"])}
              <table class="aud-rpt-tbl" style="margin-top:6px;">
                <thead>
                  <tr>
                    <th></th>
                    <th class="num" style="width:136px;">${h(curYr)}<br/><span style="font-weight:400;">HK$</span></th>
                    <th class="num" style="width:136px;">${h(priYr)}<br/><span style="font-weight:400;">HK$</span></th>
                    <th style="width:28px;"></th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colspan="3" style="font-weight:700;padding-top:8px;">Revenue</td>
                    <td style="text-align:right;"><button type="button" class="btn small" id="audBkAddDetInc" style="font-family:sans-serif;font-size:11px;padding:2px 7px;">+ Row</button></td>
                  </tr>
                  ${acctRowsHtml("data-bk-det-inc", m.det_income_rows)}
                  <tr>
                    <td colspan="3" style="font-weight:700;padding-top:12px;">Add: Other income</td>
                    <td style="text-align:right;"><button type="button" class="btn small" id="audBkAddDetOth" style="font-family:sans-serif;font-size:11px;padding:2px 7px;">+ Row</button></td>
                  </tr>
                  ${acctRowsHtml("data-bk-det-oth", m.det_other_rows)}
                  <tr>
                    <td colspan="3" style="font-weight:700;padding-top:12px;">Less: Finance cost</td>
                    <td style="text-align:right;"><button type="button" class="btn small" id="audBkAddDetFin" style="font-family:sans-serif;font-size:11px;padding:2px 7px;">+ Row</button></td>
                  </tr>
                  ${acctRowsHtml("data-bk-det-fin", m.det_finance_rows)}
                  <tr>
                    <td colspan="3" style="font-weight:700;padding-top:12px;">Less: Operating expenses</td>
                    <td style="text-align:right;"><button type="button" class="btn small" id="audBkAddDetAdm" style="font-family:sans-serif;font-size:11px;padding:2px 7px;">+ Row</button></td>
                  </tr>
                  ${acctRowsHtml("data-bk-det-adm", m.det_admin_rows)}
                  <tr class="total">
                    <td>Profit/(loss) before taxation</td>
                    <td class="num" data-rpt-calc="det_net_cur">${h(fmtAcct(netCur))}</td>
                    <td class="num" data-rpt-calc="det_net_pri">${h(fmtAcct(netPri))}</td>
                    <td></td>
                  </tr>
                </tbody>
              </table>
              ${sheetFooter("- 12 -")}
            </div>`;
        }
        return "";
      };

      const openBookEditor = async (reportId) => {
        editingReportId = reportId;
        editingReportData = { loading: true, report: reports.find((r) => r.id === reportId) };
        editingBookSection = "cover";
        draw();
        try {
          const res = await fetchJson(`/books/audit/report-data?client=${encodeURIComponent(client)}&id=${encodeURIComponent(reportId)}`);
          if (editingReportId !== reportId) return;
          editingReportData = res;
          draw();
        } catch (err) {
          editingReportId = "";
          editingReportData = null;
          if (typeof showNotice === "function") showNotice(err.message || String(err), false);
          draw();
        }
      };

      const draw = () => {
        const isEditing = Boolean(editingReportId);
        const filterBarHtml = `
          <div class="aud-filter-bar">
            <select id="audRepFltStatus" aria-label="${h(L("篩選狀態", "Filter by Status"))}">
              <option value=""${reportFilters.status === "" ? " selected" : ""}>${h(L("狀態：全部", "Status: All"))}</option>
              <option value="draft"${reportFilters.status === "draft" ? " selected" : ""}>${h(L("草稿", "Draft"))}</option>
              <option value="final"${reportFilters.status === "final" ? " selected" : ""}>${h(L("定稿", "Final"))}</option>
            </select>
            <input type="search" id="audRepFltSearch" value="${h(reportFilters.search)}" placeholder="${h(L("搜尋報告名稱、年度、版本…", "Search report name, period, version…"))}" aria-label="${h(L("搜尋", "Search"))}" />
            <button type="button" class="btn small" id="audRepFltClear" hidden>${h(L("清除", "Clear"))}</button>
          </div>`;

        const curSecIdx = Math.max(0, BOOK_SECTIONS.findIndex((s) => s.id === editingBookSection));
        const curSec = BOOK_SECTIONS[curSecIdx] || BOOK_SECTIONS[0];

        const activePriorFile = priorAuditFiles.find((f) => String(f.id) === String(selectedPriorFileId)) || priorAuditFiles[0] || null;
        const priorCompareHtml = showPriorCompare
          ? `<aside class="aud-book-prior" aria-label="${h(L("上年度審計報告對照", "Prior Audit Report Comparison"))}">
              <div class="aud-book-prior-head">
                <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                  <strong>📄 ${h(L("上年度報告", "Prior Audit Report"))}</strong>
                  ${priorAuditFiles.length > 1
                    ? `<select id="audBkPriorSel" aria-label="${h(L("選擇上年度報告", "Select prior report"))}">
                        ${priorAuditFiles.map((f) => `<option value="${h(f.id)}"${String(f.id) === String(activePriorFile?.id) ? " selected" : ""}>${h(f.name)}</option>`).join("")}
                      </select>`
                    : (activePriorFile ? `<span class="muted" style="font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${h(activePriorFile.name)}</span>` : "")}
                </div>
                ${activePriorFile
                  ? `<a class="btn small" href="/books/files/${encodeURIComponent(activePriorFile.id)}?inline=1#navpanes=0&pagemode=none&view=FitH" target="_blank" rel="noopener" style="text-decoration:none;height:26px;padding:0 8px;font-size:11.5px;display:inline-flex;align-items:center;">${h(L("新分頁開啟 ↗", "Open ↗"))}</a>`
                  : ""}
              </div>
              ${activePriorFile
                ? `<iframe class="aud-book-prior-frame" src="/books/files/${encodeURIComponent(activePriorFile.id)}?inline=1#navpanes=0&pagemode=none&toolbar=1&view=FitH" title="${h(activePriorFile.name)}"></iframe>`
                : `<div class="aud-book-prior-empty">
                    <strong style="color:#334155;">${h(L("尚未上載上年度審計報告", "No prior audit report uploaded"))}</strong>
                    <span style="font-size:12.5px;">${h(L("於「上年度審計及報稅」上載 PDF 後，即可在此並排對照。", "Upload last year's audit PDF in Prior Audit & Tax to compare side by side here."))}</span>
                    <button type="button" class="btn small" data-jump="audit_prior_tax">${h(L("前往上載", "Go to Prior Audit & Tax"))}</button>
                  </div>`}
            </aside>`
          : "";

        const lowerEditorHtml = isEditing
          ? `<div class="aud-book-card">
              <div class="aud-book-head">
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                  <strong>📖 ${h(editingReportData?.report?.file_name || L("預覽審計報告", "Preview Audit Report"))}</strong>
                  <span class="ios-badge">${h(curSec.pages)}</span>
                  ${bookEditMode ? `<span class="ios-badge draft">${h(L("編輯模式", "Editing"))}</span>` : ""}
                </div>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn small ${bookEditMode ? "" : "primary"}" id="audBkEditToggleBtn">${h(bookEditMode ? L("完成編輯 (預覽)", "Preview") : L("編輯", "Edit"))}</button>
                  <button type="button" class="btn small" id="audBkTogglePriorBtn">${h(showPriorCompare ? L("隱藏上年度報告", "Hide Prior Report") : L("並排對照上年度報告", "Compare Prior Report"))}</button>
                  <button type="button" class="btn small" id="audBkCloseBtn">${h(L("關閉", "Close"))}</button>
                  ${bookEditMode ? `<button type="button" class="btn small primary" id="audBkSaveBtn">${h(L("儲存並重新生成 PDF", "Save & Rebuild PDF"))}</button>` : ""}
                </div>
              </div>
              ${editingReportData?.loading
                ? `<div style="padding:36px;text-align:center;" class="muted">${h(L("正在載入報告內容…", "Loading report contents…"))}</div>`
                : `<div class="aud-book-body${showPriorCompare ? " has-compare" : ""}">
                    <aside class="aud-book-index" aria-label="${h(L("報告目錄", "Report Index"))}">
                      <div class="aud-book-idx-title">${h(L("報告目錄 (CONTENTS)", "REPORT INDEX"))}</div>
                      ${BOOK_SECTIONS.map((s) => `
                        <button type="button" class="aud-book-idx-btn ${s.id === editingBookSection ? "on" : ""}" data-bk-sec="${h(s.id)}">
                          <span>${h(L(s.title_tc, s.title_en))}</span>
                          <span class="aud-book-idx-pg">${h(s.pages)}</span>
                        </button>`).join("")}
                    </aside>
                    <section class="aud-book-page${bookEditMode ? "" : " is-preview"}" id="audBookScrollPane">
                      ${BOOK_SECTIONS.map((s) => `<div class="aud-rpt-page-wrap" data-bk-page="${h(s.id)}">${renderBookSectionFields(s.id)}</div>`).join("")}
                    </section>
                    ${priorCompareHtml}
                  </div>`}
            </div>`
          : "";

        main.innerHTML = `
          <div class="ios-sales ios-accounting">
            <div class="ios-title-row">
              <div>
                <h1>${h(L("生成報告", "Generate report"))}</h1>
              </div>
              <div class="ios-actions">
                <button type="button" class="btn primary" id="audRepGenerateBtn">${h(L("生成", "Generate"))}</button>
              </div>
            </div>

            ${filterBarHtml}

            <div class="aud-rep-split${isEditing ? " is-split" : ""}">
              <div class="ios-table-wrap ios-inv-table aud-rep-top${isEditing ? " is-editing" : ""}">
                <table>
                  <thead>
                    <tr>
                      <th style="width:76px;">${h(L("版本", "Version"))}</th>
                      <th>${h(L("報告名稱", "Report Name"))}</th>
                      <th style="width:190px;">${h(L("財政年度", "Period"))}</th>
                      <th style="width:115px;">${h(L("報告日期", "Report Date"))}</th>
                      <th style="width:92px;">${h(L("狀態", "Status"))}</th>
                      <th style="width:145px;">${h(L("生成時間", "Generated At"))}</th>
                      <th class="num" style="width:90px;">${h(L("大小", "Size"))}</th>
                      <th style="width:52px;"></th>
                    </tr>
                  </thead>
                  <tbody>
                    ${reports.length ? reports.map((r) => {
                      const stCls = r.status === "final" ? "" : "draft";
                      const stLbl = r.status === "final" ? L("定稿", "Final") : L("草稿", "Draft");
                      const genAt = fmtDateTime(r.generated_at);
                      const periodStr = r.period_from && r.period_to ? `${r.period_from} – ${r.period_to}` : (r.period_to || "—");
                      const isRowActive = r.id === editingReportId;
                      return `
                        <tr class="${isRowActive ? "aud-rep-row-active" : ""}" data-aud-rep-row="1" data-aud-rep-status="${h(r.status || "draft")}" data-aud-rep-search="${h(`v${r.version} ${r.file_name} ${periodStr} ${r.auditor_firm || ""} ${stLbl}`.toLowerCase())}">
                          <td><strong>v${h(r.version)}</strong></td>
                          <td>
                            <button type="button" class="aud-pdf-link-btn" data-rep-open-pdf="${h(r.file_id)}" data-rep-open-name="${h(r.file_name)}" style="font-size:13px;">📄 ${h(r.file_name)}</button>
                            ${r.auditor_firm ? `<div class="muted" style="font-size:11px;">${h(r.auditor_firm)}</div>` : ""}
                          </td>
                          <td style="white-space:nowrap;">${h(periodStr)}</td>
                          <td style="white-space:nowrap;">${h(r.report_date || "—")}</td>
                          <td><span class="ios-badge ${stCls}">${h(stLbl)}</span></td>
                          <td class="muted" style="white-space:nowrap;font-size:12px;">${h(genAt)}</td>
                          <td class="num muted" style="font-size:12px;">${h(fmtSize(r.size))}</td>
                          <td class="num">
                            <div class="aud-row-menu-wrap">
                              <button type="button" class="aud-row-menu-btn" data-st-rm-btn="rep:${h(r.id)}" aria-haspopup="menu" aria-expanded="false" aria-label="${h(L("操作", "Actions"))}">⋮</button>
                              <div class="aud-row-menu" data-st-rm-menu="rep:${h(r.id)}" hidden>
                                <button type="button" data-rep-edit="${h(r.id)}">${h(L("預覽", "Preview"))}</button>
                                <button type="button" data-rep-dl-pdf="${h(r.file_id)}">${h(L("下載 PDF", "Download"))}</button>
                                <button type="button" class="danger" data-rep-del="${h(r.id)}">${h(L("刪除", "Delete"))}</button>
                              </div>
                            </div>
                          </td>
                        </tr>`;
                    }).join("") : `<tr><td colspan="8" style="text-align:center;color:var(--muted,#64748b);padding:36px 16px;"><strong>${h(L("尚未生成任何草稿審計報告", "No draft audit reports generated yet"))}</strong><div style="margin-top:6px;font-size:12.5px;">${h(L("點擊右上角「生成」按鈕即可編製完整香港 SME-FRS 財務報表及審計報告 PDF。", "Click the \"Generate\" button above to create a full HK SME-FRS Draft Audit Report PDF."))}</div></td></tr>`}
                  </tbody>
                </table>
              </div>
              ${lowerEditorHtml}
            </div>
          </div>
        `;

        const applyRepFilters = () => {
          const q = String(reportFilters.search || "").trim().toLowerCase();
          const hasAny = Boolean(reportFilters.status || q);
          const clr = main.querySelector("#audRepFltClear");
          if (clr) clr.hidden = !hasAny;
          main.querySelectorAll('tr[data-aud-rep-row="1"]').forEach((tr) => {
            let show = true;
            if (reportFilters.status && tr.dataset.audRepStatus !== reportFilters.status) show = false;
            if (show && q && !(tr.dataset.audRepSearch || "").includes(q)) show = false;
            tr.hidden = !show;
          });
        };
        applyRepFilters();

        const fs = main.querySelector("#audRepFltStatus");
        const fq = main.querySelector("#audRepFltSearch");
        const fc = main.querySelector("#audRepFltClear");
        if (fs) fs.onchange = (ev) => { reportFilters.status = ev.currentTarget.value; applyRepFilters(); };
        if (fq) fq.oninput = (ev) => { reportFilters.search = ev.currentTarget.value; applyRepFilters(); };
        if (fc) fc.onclick = () => { reportFilters.status = ""; reportFilters.search = ""; if (fs) fs.value = ""; if (fq) fq.value = ""; applyRepFilters(); };

        main.querySelector("#audRepGenerateBtn")?.addEventListener("click", openGenerateModal);

        const closeAllMenus = () => {
          main.querySelectorAll(".aud-row-menu").forEach((m) => { m.hidden = true; });
          main.querySelectorAll(".aud-row-menu-btn").forEach((b) => { b.setAttribute("aria-expanded", "false"); });
        };
        main.querySelectorAll("[data-st-rm-btn]").forEach((btn) => {
          btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            const id = btn.dataset.stRmBtn;
            const menu = main.querySelector(`[data-st-rm-menu="${CSS.escape(id)}"]`);
            const wasHidden = menu ? menu.hidden : true;
            closeAllMenus();
            if (menu && wasHidden) {
              const rect = btn.getBoundingClientRect();
              menu.style.top = `${Math.round(rect.bottom + 4)}px`;
              menu.style.right = `${Math.max(8, Math.round(window.innerWidth - rect.right))}px`;
              menu.hidden = false;
              btn.setAttribute("aria-expanded", "true");
            }
          });
        });

        main.querySelectorAll("[data-rep-edit]").forEach((btn) => {
          btn.addEventListener("click", () => {
            closeAllMenus();
            bookEditMode = false;
            openBookEditor(btn.dataset.repEdit);
          });
        });
        main.querySelectorAll("[data-rep-open-pdf]").forEach((btn) => {
          btn.addEventListener("click", () => {
            closeAllMenus();
            bankingPdfOpen = true;
            syncAuditPdfDrawer(btn.dataset.repOpenPdf, btn.dataset.repOpenName, () => { bankingPdfOpen = false; });
          });
        });
        main.querySelectorAll("[data-rep-dl-pdf]").forEach((btn) => {
          btn.addEventListener("click", () => {
            closeAllMenus();
            window.open(`/books/files/${encodeURIComponent(btn.dataset.repDlPdf)}`, "_blank", "noopener");
          });
        });
        main.querySelectorAll("[data-rep-del]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            closeAllMenus();
            const id = btn.dataset.repDel;
            try {
              const r = await fetch("/books/audit/reports", {
                method: "DELETE",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ client, id }),
              });
              const d = await r.json().catch(() => ({}));
              if (!r.ok) throw new Error(d.error || r.statusText);
              reports = Array.isArray(d.reports) ? d.reports : reports.filter((x) => x.id !== id);
              if (editingReportId === id) { editingReportId = ""; editingReportData = null; }
              if (typeof showNotice === "function") showNotice(L("已刪除報告。", "Report deleted."), true);
              draw();
            } catch (err) {
              if (typeof showNotice === "function") showNotice(err.message || String(err), false);
            }
          });
        });

        // Book Editor / Continuous Scroll Preview wiring
        const scrollPane = main.querySelector("#audBookScrollPane");
        main.querySelectorAll("[data-bk-sec]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const sec = btn.dataset.bkSec;
            editingBookSection = sec;
            main.querySelectorAll(".aud-book-idx-btn").forEach((b) => b.classList.toggle("on", b.dataset.bkSec === sec));
            const target = main.querySelector(`.aud-rpt-page-wrap[data-bk-page="${CSS.escape(sec)}"]`);
            if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
          });
        });
        if (scrollPane) {
          let scrollTick = null;
          scrollPane.addEventListener("scroll", () => {
            if (scrollTick) return;
            scrollTick = requestAnimationFrame(() => {
              scrollTick = null;
              const paneTop = scrollPane.getBoundingClientRect().top + 80;
              let currentId = editingBookSection;
              scrollPane.querySelectorAll(".aud-rpt-page-wrap[data-bk-page]").forEach((el) => {
                if (el.getBoundingClientRect().top <= paneTop) currentId = el.dataset.bkPage;
              });
              if (currentId !== editingBookSection) {
                editingBookSection = currentId;
                main.querySelectorAll(".aud-book-idx-btn").forEach((b) => b.classList.toggle("on", b.dataset.bkSec === currentId));
              }
            });
          });
        }
        main.querySelector("#audBkEditToggleBtn")?.addEventListener("click", () => {
          if (bookEditMode) syncBookPageToModel();
          bookEditMode = !bookEditMode;
          draw();
        });
        main.querySelector("#audBkTogglePriorBtn")?.addEventListener("click", () => {
          if (bookEditMode) syncBookPageToModel();
          showPriorCompare = !showPriorCompare;
          draw();
        });
        main.querySelector("#audBkPriorSel")?.addEventListener("change", (ev) => {
          syncBookPageToModel();
          selectedPriorFileId = ev.currentTarget.value;
          draw();
        });
        main.querySelector("#audBkCloseBtn")?.addEventListener("click", () => {
          editingReportId = "";
          editingReportData = null;
          draw();
        });

        const wireAddRow = (btnId, arrKey) => {
          main.querySelector("#" + btnId)?.addEventListener("click", () => {
            syncBookPageToModel();
            if (!Array.isArray(editingReportData.model[arrKey])) editingReportData.model[arrKey] = [];
            editingReportData.model[arrKey].push({ name: "", current: 0, prior: 0 });
            draw();
          });
        };
        wireAddRow("audBkAddAsset", "bs_assets");
        wireAddRow("audBkAddLiab", "bs_liabilities");
        wireAddRow("audBkAddDetInc", "det_income_rows");
        wireAddRow("audBkAddDetOth", "det_other_rows");
        wireAddRow("audBkAddDetFin", "det_finance_rows");
        wireAddRow("audBkAddDetAdm", "det_admin_rows");

        main.querySelectorAll("[data-bk-del-row]").forEach((btn) => {
          btn.addEventListener("click", () => {
            syncBookPageToModel();
            const [attr, idxStr] = btn.dataset.bkDelRow.split(":");
            const map = { "data-bk-bs-asset": "bs_assets", "data-bk-bs-liab": "bs_liabilities", "data-bk-det-inc": "det_income_rows", "data-bk-det-oth": "det_other_rows", "data-bk-det-fin": "det_finance_rows", "data-bk-det-adm": "det_admin_rows" };
            const arrKey = map[attr];
            if (arrKey && Array.isArray(editingReportData.model[arrKey])) {
              editingReportData.model[arrKey].splice(Number(idxStr), 1);
              draw();
            }
          });
        });

        const sheetEl = main.querySelector(".aud-rpt-sheet");
        if (sheetEl) {
          const fmtLive = (v) => {
            const n = Math.round(Number(v || 0));
            if (n === 0) return "-";
            const s = Math.abs(n).toLocaleString("en-US");
            return n < 0 ? `(${s})` : s;
          };
          const setCalc = (k, v) => {
            sheetEl.querySelectorAll(`[data-rpt-calc="${k}"]`).forEach((el) => {
              el.textContent = fmtLive(v);
            });
          };
          sheetEl.addEventListener("input", () => {
            syncBookPageToModel();
            const m = editingReportData?.model;
            if (!m) return;
            const totOpC = Number(m.is_fin_cur || 0) + Number(m.is_admin_cur || 0);
            const totOpP = Number(m.is_fin_pri || 0) + Number(m.is_admin_pri || 0);
            const pbtC = (Number(m.is_revenue_cur || 0) + Number(m.is_other_cur || 0)) - totOpC;
            const pbtP = (Number(m.is_revenue_pri || 0) + Number(m.is_other_pri || 0)) - totOpP;
            setCalc("tot_op_cur", totOpC > 0 ? -totOpC : totOpC); setCalc("tot_op_pri", totOpP > 0 ? -totOpP : totOpP);
            setCalc("pbt_cur", pbtC); setCalc("pbt_pri", pbtP);
            setCalc("pat_cur", pbtC - Number(m.is_tax_cur || 0)); setCalc("pat_pri", pbtP - Number(m.is_tax_pri || 0));

            const sumA = (arr, k) => (arr || []).reduce((s, r) => s + (Number(r?.[k] || 0) || 0), 0);
            const taC = sumA(m.bs_assets, "current"), taP = sumA(m.bs_assets, "prior");
            const tlC = sumA(m.bs_liabilities, "current"), tlP = sumA(m.bs_liabilities, "prior");
            const naC = taC - tlC, naP = taP - tlP;
            setCalc("bs_ta_cur", taC); setCalc("bs_ta_pri", taP);
            setCalc("bs_tl_cur", tlC); setCalc("bs_tl_pri", tlP);
            setCalc("bs_na_cur", naC); setCalc("bs_na_pri", naP);
            setCalc("bs_re_cur", naC - Number(m.bs_share_cap_cur || 0)); setCalc("bs_re_pri", naP - Number(m.bs_share_cap_pri || 0));
            setCalc("bs_te_cur", naC); setCalc("bs_te_pri", naP);

            const netC = (sumA(m.det_income_rows, "current") + sumA(m.det_other_rows, "current")) - (sumA(m.det_finance_rows, "current") + sumA(m.det_admin_rows, "current"));
            const netP = (sumA(m.det_income_rows, "prior") + sumA(m.det_other_rows, "prior")) - (sumA(m.det_finance_rows, "prior") + sumA(m.det_admin_rows, "prior"));
            setCalc("det_net_cur", netC); setCalc("det_net_pri", netP);
          });
        }

        main.querySelector("#audBkSaveBtn")?.addEventListener("click", async (ev) => {
          syncBookPageToModel();
          const btn = ev.currentTarget;
          btn.disabled = true;
          btn.textContent = L("儲存中…", "Saving…");
          try {
            const m = editingReportData.model;
            const overrides = { ...m, period_to: m.period_to || m.fyeIso };
            const r = await fetch("/books/audit/update-report", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ client, id: editingReportId, overrides }),
            });
            const d = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(d.error || r.statusText);
            reports = Array.isArray(d.reports) ? d.reports : reports;
            editingReportData.report = d.report || editingReportData.report;
            if (typeof showNotice === "function") {
              showNotice(L("✅ 已儲存修改並重新生成 PDF 報告。", "✅ Saved amendments & rebuilt PDF report."), true);
            }
            // Refresh right-side PDF drawer if currently open on this file
            const frame = document.getElementById("audPdfDrawerFrame");
            if (frame && d.report?.file_id && frame.dataset.fileId === String(d.report.file_id)) {
              frame.src = `/books/files/${encodeURIComponent(d.report.file_id)}?inline=1&t=${Date.now()}`;
            }
            draw();
          } catch (err) {
            btn.disabled = false;
            btn.textContent = L("儲存並重新生成 PDF", "Save & Rebuild PDF");
            if (typeof showNotice === "function") showNotice(err.message || String(err), false);
          }
        });
      };

      draw();
    } catch (e) {
      main.innerHTML = `<div class="ios-sales ios-accounting"><div class="ios-card"><div class="ios-card-b"><p class="bad">${h(e.message || String(e))}</p></div></div></div>`;
    }
  }

  // ---------- Stage 1–5 Dedicated Module Renderer ----------
  async function renderAuditStagePage(client, stageTab) {
    if (stageTab === "audit_banking") return renderAuditBankingPage(client);
    if (stageTab === "audit_prior_tax") return renderAuditPriorTaxPage(client);
    if (stageTab === "audit_personal") return renderAuditPersonalPage(client);
    if (stageTab === "audit_loans") return renderAuditLoansPage(client);
    if (stageTab === "audit_statutory") return renderAuditStatutoryPage(client);
    if (stageTab === "audit_report") return renderAuditReportPage(client);
    hideChromeTitle();
    ensureAuditStyles();
    if (typeof window.jbAcctEnsureStyles === "function") window.jbAcctEnsureStyles();
    const stage = AUDIT_STAGES.find((s) => s.tab === stageTab);
    const main = document.getElementById("main");
    if (!main || !stage) return;

    if (!client) {
      main.innerHTML = `<div class="ios-sales ios-accounting"><div class="ios-card"><div class="ios-empty"><strong>${h(L("請先選擇客戶", "Select a client first"))}</strong></div></div></div>`;
      return;
    }

    // Stage 5: Statutory Docs reuses the full dedicated Statutory Docs page + prepends our 5-stage Audit Stepper
    if (stageTab === "audit_statutory") {
      if (typeof window.renderStatutoryDocsPage === "function") {
        await window.renderStatutoryDocsPage(client);
        const ctx = await loadAuditContext(client).catch(() => ({ stageFiles: {} }));
        const host = main.querySelector(".books-home") || main;
        const wrap = document.createElement("div");
        wrap.innerHTML = renderStepperHtml("audit_statutory", ctx.stageFiles);
        host.prepend(wrap.firstElementChild);
        wireStepper(main);
        return;
      }
    }

    main.innerHTML = `<div class="ios-sales ios-accounting"><p class="muted">${h(L("正在載入…", "Loading…"))}</p></div>`;

    try {
      const ctx = await loadAuditContext(client);
      const files = ctx.stageFiles[stageTab] || [];

      let extraActionsHtml = "";
      if (stageTab === "audit_banking") {
        extraActionsHtml = `
          <button type="button" class="btn" id="audImportBankPdfBtn">${h(L("匯入 PDF 月結單", "Import PDF Statement"))}</button>
          <button type="button" class="btn" data-jump="bank">${h(L("銀行對賬", "Bank Reconciliation"))}</button>
        `;
      } else if (stageTab === "audit_prior_tax") {
        extraActionsHtml = `
          <button type="button" class="btn" data-jump="conversion_balances">${h(L("期初結餘", "Opening Balances"))}</button>
          <button type="button" class="btn" data-jump="profits_tax">${h(L("利得稅撥備", "Profits Tax Provision"))}</button>
        `;
      } else if (stageTab === "audit_loans") {
        extraActionsHtml = `
          <button type="button" class="btn" data-jump="journal">${h(L("手工日記賬", "Manual Journals"))}</button>
          <button type="button" class="btn" data-jump="document_register">${h(L("文件登記冊", "Doc Register"))}</button>
        `;
      }

      // Stage-specific top panel
      let stageSpecificHtml = "";
      if (stageTab === "audit_banking" && ctx.pbc && Array.isArray(ctx.pbc.bank_continuity) && ctx.pbc.bank_continuity.length) {
        const banks = ctx.pbc.bank_continuity;
        stageSpecificHtml = `
          <div class="ios-card" style="margin-bottom:16px;">
            <div class="ios-card-h">
              <h2>${h(L("12+1 個月銀行月結單連貫性檢查", "12+1 Month Bank Statement Continuity"))} (${h(ctx.pbc.fy_start || "")} – ${h(ctx.pbc.fy_end || "")})</h2>
            </div>
            ${banks.map((b) => {
              const months = b.months || [];
              return `
                <div style="padding:10px 16px 0;font-size:13px;font-weight:600;">${h(b.bank_label || b.account_no || L("銀行賬戶", "Bank Account"))}</div>
                <div class="aud-months">
                  ${months.map((m) => {
                    const cls = m.status === "ok" ? "ok" : m.status === "gap" || m.status === "mismatch" ? "warn" : "missing";
                    const mark = m.status === "ok" ? "✓" : m.status === "missing" ? "—" : "!";
                    return `<div class="aud-month ${cls}"><strong>${h(m.ym || m.label || "")}</strong><span>${mark}</span></div>`;
                  }).join("")}
                </div>`;
            }).join("")}
          </div>`;
      }

      if (stageTab === "audit_personal") {
        const rp = Array.isArray(ctx.rules?.related_parties) ? ctx.rules.related_parties : [];
        stageSpecificHtml = `
          <div class="ios-card" style="margin-bottom:16px;">
            <div class="ios-card-h">
              <h2>${h(L("董事及關聯方監察名單 (Related-Party Watchlist)", "Directors & Related-Party Watchlist"))}</h2>
              <span class="muted" style="font-size:12px;">${h(L("AI 審閱單據時將自動標記與此名單相關之交易", "AI automatically flags transactions matching these names"))}</span>
            </div>
            <div class="ios-card-b">
              <div class="aud-rp-tags" id="audRpTags">
                ${rp.length ? rp.map((name, idx) => `<span class="aud-rp-tag">${h(name)}<button type="button" data-rp-del="${idx}" aria-label="Remove">&times;</button></span>`).join("") : `<span class="muted">${h(L("尚未加入任何董事或關聯方名稱。", "No directors or related parties added yet."))}</span>`}
              </div>
              <form id="audRpForm" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                <input type="text" id="audRpInput" placeholder="${h(L("輸入董事、股東或關聯公司名稱…", "Add director, shareholder, or related company name…"))}" style="flex:1 1 240px;height:36px;padding:0 12px;border-radius:10px;border:1px solid var(--border,#e2e8f0);background:var(--card,#fff);color:var(--fg,#0f172a);" />
                <button type="submit" class="btn primary small">${h(L("加入名單", "Add to Watchlist"))}</button>
              </form>
            </div>
          </div>`;
      }

      const checklist = isTc() ? stage.checklist_tc : stage.checklist_en;

      main.innerHTML = `
        <div class="ios-sales ios-accounting">
          <div class="ios-title-row">
            <div>
              <h1>${h(L(`階段 ${stage.num}：${stage.title_tc}`, `Stage ${stage.num}: ${stage.title_en}`))}</h1>
              <p class="muted" style="margin:4px 0 0;">${h(L(stage.desc_tc, stage.desc_en))}</p>
            </div>
            <div class="ios-actions">
              ${extraActionsHtml}
              <button type="button" class="btn primary" id="audAnalyzeBtn">${h(L("✨ AI 批量分析此階段", "✨ AI Analyse Stage"))}</button>
            </div>
          </div>

          ${renderStepperHtml(stageTab, ctx.stageFiles)}

          ${stageSpecificHtml}

          <div class="aud-drop" id="audDropZone" role="button" tabindex="0">
            <div class="aud-drop-title">📎 ${h(L(`拖放或點擊上載「${stage.title_tc}」文件`, `Drop or click to upload ${stage.title_en}`))}</div>
            <div class="aud-drop-sub">${h(L("支援 PDF、PNG/JPG 相片、CSV / Excel（單檔上限 20 MB，自動去重歸檔）", "Supports PDF, PNG/JPG images, CSV / Excel (up to 20 MB per file, SHA-256 deduplicated)"))}</div>
            <input type="file" id="audFileInput" multiple hidden />
            <button type="button" class="btn small primary" id="audPickFilesBtn">${h(L("選擇檔案上載", "Choose files"))}</button>
            <p id="audUploadStatus" class="muted" style="margin:10px 0 0;font-size:12.5px;"></p>
          </div>

          <div class="ios-card" style="margin-bottom:16px;">
            <div class="ios-card-h">
              <h2>${h(L("已存檔文件", "Uploaded Documents"))} (${files.length})</h2>
              <button type="button" class="btn small" data-jump="document_register">${h(L("前往文件登記冊覆核", "Review in Doc Register"))}</button>
            </div>
            <div class="ios-card-b" style="padding:0;">
              ${renderFilesTableHtml(files)}
            </div>
          </div>

          <div class="ios-card">
            <div class="ios-card-h">
              <h2>${h(L("本階段所需審計文件清單", "Stage Required Documents Checklist"))}</h2>
            </div>
            <div class="ios-card-b">
              <ul class="aud-check-list">
                ${checklist.map((item, i) => `<li><span class="aud-check-dot">${i + 1}</span><span>${h(item)}</span></li>`).join("")}
              </ul>
            </div>
          </div>
        </div>
      `;

      wireStepper(main);
      wireFileDeletes(main, () => renderAuditStagePage(client, stageTab));

      // Upload handlers
      const dropZone = main.querySelector("#audDropZone");
      const fileInput = main.querySelector("#audFileInput");
      const pickBtn = main.querySelector("#audPickFilesBtn");
      const statusEl = main.querySelector("#audUploadStatus");

      const handleFiles = (fileList) => uploadFilesToBucket(client, stage.bucket, fileList, statusEl, () => renderAuditStagePage(client, stageTab));

      pickBtn?.addEventListener("click", (ev) => { ev.stopPropagation(); fileInput?.click(); });
      dropZone?.addEventListener("click", () => fileInput?.click());
      dropZone?.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); fileInput?.click(); } });
      fileInput?.addEventListener("change", () => { if (fileInput.files?.length) handleFiles(fileInput.files); });
      dropZone?.addEventListener("dragover", (ev) => { ev.preventDefault(); dropZone.classList.add("over"); });
      dropZone?.addEventListener("dragleave", () => dropZone.classList.remove("over"));
      dropZone?.addEventListener("drop", (ev) => {
        ev.preventDefault();
        dropZone.classList.remove("over");
        if (ev.dataTransfer?.files?.length) handleFiles(ev.dataTransfer.files);
      });

      main.querySelector("#audAnalyzeBtn")?.addEventListener("click", (ev) => {
        triggerBatchAnalyze(client, stage.bucket, ev.currentTarget);
      });

      main.querySelector("#audImportBankPdfBtn")?.addEventListener("click", () => {
        if (typeof window.jbOpenBankPdfImport === "function") {
          window.jbOpenBankPdfImport(client, "", () => renderAuditStagePage(client, stageTab));
        } else if (typeof selectTab === "function") {
          selectTab("bank");
        }
      });

      // Stage 3: Related-Party Watchlist save/remove
      if (stageTab === "audit_personal") {
        let rpList = [...(ctx.rules?.related_parties || [])];
        const saveRp = async (nextList) => {
          const r = await fetch("/books/audit-rules", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              client,
              capitalization_threshold: ctx.rules?.capitalization_threshold ?? 5000,
              related_parties: nextList,
              vendor_dictionary: ctx.rules?.vendor_dictionary || [],
            }),
          });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(d.error || r.statusText);
          if (typeof showNotice === "function") showNotice(L("已更新關聯方監察名單。", "Related-party watchlist updated."), true);
          await renderAuditStagePage(client, stageTab);
        };
        main.querySelector("#audRpForm")?.addEventListener("submit", async (ev) => {
          ev.preventDefault();
          const inp = main.querySelector("#audRpInput");
          const val = String(inp?.value || "").trim();
          if (!val) return;
          if (!rpList.includes(val)) rpList.push(val);
          try { await saveRp(rpList); } catch (e) { if (typeof showNotice === "function") showNotice(e.message, false); }
        });
        main.querySelectorAll("[data-rp-del]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const idx = Number(btn.dataset.rpDel);
            rpList = rpList.filter((_, i) => i !== idx);
            try { await saveRp(rpList); } catch (e) { if (typeof showNotice === "function") showNotice(e.message, false); }
          });
        });
      }
    } catch (e) {
      main.innerHTML = `<div class="ios-sales ios-accounting"><div class="ios-card"><div class="ios-card-b"><p class="bad">${h(e.message || String(e))}</p></div></div></div>`;
    }
  }

  // Automatically upgrade all Audit pages to the shared Pipedrive-style .pd-page shell (matching Invoices)
  // Moves live DOM nodes so every event listener, file input, filter, and modal stays 100% wired.
  function applyAuditPdShell(main) {
    if (!main || !window.jbPdShell) return;
    if (typeof tab !== "undefined" && !String(tab || "").startsWith("audit_")) return;
    const root = main.querySelector(":scope > .ios-sales.ios-accounting");
    if (!root || root.querySelector(":scope > .pd-page")) return;
    const titleRow = root.querySelector(":scope > .ios-title-row");
    if (!titleRow) return;

    const h1 = titleRow.querySelector("h1");
    const pageTitle = (h1?.textContent || "Audit").trim();
    const isCollapsed = !!document.getElementById("topbar")?.classList.contains("rail-collapsed");
    const railSvg =
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (isCollapsed ? '<path d="M9 18l6-6-6-6"/>' : '<path d="M15 18l-6-6 6-6"/>') +
      "</svg>";

    const pdPage = document.createElement("div");
    pdPage.className = "pd-page";

    // 1. Top Nav Bar
    const topNav = document.createElement("div");
    topNav.className = "pd-topbar";
    const crumb = document.createElement("div");
    crumb.className = "pd-crumb";
    crumb.innerHTML =
      '<button type="button" class="pd-rail-toggle" data-pd-rail-toggle aria-label="' + (isCollapsed ? "Expand navigation" : "Collapse navigation") + '" title="' + (isCollapsed ? "Expand navigation" : "Collapse navigation") + '">' + railSvg + "</button>" +
      '<button type="button" class="pd-crumb-parent" data-jump="audit_banking">Audit</button><span class="pd-crumb-sep">/</span>' +
      '<span class="pd-crumb-cur">' + h(pageTitle) + "</span>";
    topNav.appendChild(crumb);

    // Move search input from .aud-filter-bar into right side of .pd-topbar
    const filterBar = root.querySelector(":scope > .aud-filter-bar");
    const searchInput = filterBar?.querySelector('input[type="search"]');
    if (searchInput) {
      const center = document.createElement("div");
      center.className = "pd-topbar-center";
      const lbl = document.createElement("label");
      lbl.className = "pd-global-search";
      lbl.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
      lbl.appendChild(searchInput);
      center.appendChild(lbl);
      topNav.appendChild(center);
    }
    pdPage.appendChild(topNav);

    // 2. Action Bar
    const actionBar = document.createElement("div");
    actionBar.className = "pd-actionbar";
    const leftActs = document.createElement("div");
    leftActs.className = "pd-actionbar-left";
    const rightActs = document.createElement("div");
    rightActs.className = "pd-actionbar-right";

    // Keep any hidden file inputs inside pdPage
    titleRow.querySelectorAll('input[type="file"]').forEach((fi) => pdPage.appendChild(fi));

    // Move buttons from .ios-title-row .ios-actions: primary/normal buttons -> left, 3-dots popover -> right
    const actsContainer = titleRow.querySelector(".ios-actions");
    if (actsContainer) {
      [...actsContainer.children].forEach((child) => {
        if (child.classList.contains("ios-popover")) {
          const trig = child.querySelector("button");
          if (trig) {
            trig.className = "pd-outline-icon-btn";
            if (trig.textContent.trim() === "⋮") trig.textContent = "⋯";
          }
          rightActs.appendChild(child);
        } else {
          leftActs.appendChild(child);
        }
      });
    }

    // Move remaining filter selects & Clear button from .aud-filter-bar -> right (before the 3-dots popover)
    if (filterBar) {
      const firstPopover = rightActs.querySelector(".ios-popover");
      [...filterBar.children].forEach((child) => {
        if (child.tagName === "SELECT") {
          child.classList.add("crm-filter-pill");
          child.style.height = "34px";
          child.style.borderRadius = "6px";
        } else if (child.tagName === "BUTTON") {
          child.className = "pd-outline-btn";
        }
        if (firstPopover) rightActs.insertBefore(child, firstPopover);
        else rightActs.appendChild(child);
      });
      filterBar.remove();
    }

    titleRow.remove();
    if (leftActs.children.length || rightActs.children.length) {
      actionBar.appendChild(leftActs);
      actionBar.appendChild(rightActs);
      pdPage.appendChild(actionBar);
    }

    // 3. Table / Body Area
    const tableArea = document.createElement("div");
    tableArea.className = "pd-table-area";
    while (root.firstChild) {
      tableArea.appendChild(root.firstChild);
    }
    pdPage.appendChild(tableArea);
    root.appendChild(pdPage);
  }

  if (!window.__jbAuditPdObserver) {
    window.__jbAuditPdObserver = true;
    const attach = () => {
      const mainEl = document.getElementById("main");
      if (!mainEl) return;
      const obs = new MutationObserver(() => applyAuditPdShell(mainEl));
      obs.observe(mainEl, { childList: true });
      applyAuditPdShell(mainEl);
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", attach);
    else attach();
  }

  window.renderAuditOverviewPage = renderAuditOverviewPage;
  window.renderAuditStagePage = renderAuditStagePage;
})();
