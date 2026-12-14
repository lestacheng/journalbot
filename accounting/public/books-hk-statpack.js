// Draft HKSAR SME-FRS Statutory Financial Statements & IRD BIR51 Profits Tax Pack UI
(function () {
  const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const isTc = () => typeof language === "undefined" || language !== "en";
  const L = (tc, en) => (isTc() ? tc : en);
  const fmt = (n) => {
    const v = Number(n || 0);
    if (Math.abs(v) < 0.005) return "—";
    const abs = Math.abs(v).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return v < 0 ? `(${abs})` : abs;
  };

  let activeSubTab = "bir51";
  let showMetaForm = false;
  let lastClient = "";
  let statFrom = "";
  let statTo = "";

  async function renderHkStatPackPage(client) {
    const main = document.getElementById("main");
    if (!main) return;
    if (String(client) !== lastClient) {
      lastClient = String(client);
      statFrom = "";
      statTo = "";
    }
    const qs = new URLSearchParams({ client });
    if (statFrom) qs.set("from", statFrom);
    if (statTo) qs.set("to", statTo);

    main.innerHTML = '<div class="books-home"><p class="muted">' + esc(L("正在載入香港法定財務報表與 BIR51 利得稅計算表…", "Loading HKSAR Statutory Financial Statements & BIR51 Tax Pack…")) + '</p></div>';
    let pack, tplStatus = { has_custom_template: false, placeholders: [] };
    try {
      const [r, tr] = await Promise.all([
        fetch("/books/hk-statpack?" + qs.toString()),
        fetch("/books/hk-statpack/docx-template/status"),
      ]);
      pack = await r.json();
      if (!r.ok) throw Error(pack.error || "Failed to load statutory pack");
      tplStatus = await tr.json().catch(() => ({ has_custom_template: false, placeholders: [] }));
    } catch (e) {
      main.innerHTML = '<div class="books-home"><p class="bad">' + esc(e.message || String(e)) + '</p></div>';
      return;
    }

    const cur = pack.currency || "HKD";
    const p = pack.period || {};
    const m = pack.meta || {};
    const bir = pack.bir51_computation || {};
    const is = pack.income_statement || {};
    const bs = pack.balance_sheet || {};
    const pfs = pack.pre_fs_check || {};
    const pdfHref = "/books/hk-statpack/pdf?" + new URLSearchParams({ client, from: p.from, to: p.to }).toString();
    const docxHref = "/books/hk-statpack/docx?" + new URLSearchParams({ client, from: p.from, to: p.to }).toString();

    const preFsBanner = (() => {
      const ok = pfs.all_clear;
      const bg = ok ? "#f0fdf4" : "#fffbeb";
      const bd = ok ? "#86efac" : "#fcd34d";
      const fg = ok ? "#15803d" : "#92400e";
      const bankNote = pfs.statement_closing_balance !== null && pfs.statement_closing_balance !== undefined
        ? (pfs.bank_tied_out
            ? L(`✓ 銀行結餘吻合（BS ${cur} ${fmt(pfs.bs_bank_balance)} == 月結單 ${pfs.statement_closing_ym}，差異 0.00）`, `✓ Bank tied out (BS ${cur} ${fmt(pfs.bs_bank_balance)} == Stmt ${pfs.statement_closing_ym}, 0.00 var)`)
            : L(`⚠ 銀行結餘差異 ${cur} ${fmt(pfs.bank_variance)}（BS ${fmt(pfs.bs_bank_balance)} vs 月結單 ${fmt(pfs.statement_closing_balance)}）`, `⚠ Bank variance ${cur} ${fmt(pfs.bank_variance)} (BS ${fmt(pfs.bs_bank_balance)} vs Stmt ${fmt(pfs.statement_closing_balance)})`))
        : L(`BS 銀行結餘 ${cur} ${fmt(pfs.bs_bank_balance)}（可於 PBC 掃描月結單作自動核對）`, `BS Bank ${cur} ${fmt(pfs.bs_bank_balance)} (scan bank PDFs in PBC to auto-verify)`);
      return '<div style="margin:12px 0;padding:12px 16px;border-radius:12px;background:' + bg + ';border:1px solid ' + bd + ';color:' + fg + ';display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:13px">' +
        '<div><strong>' + esc(ok ? L("✓ 編製報表前檢查全部通過（Pre-FS Sanity Check）", "✓ Pre-FS Sanity Check Passed") : L("⚠ 編製報表前檢查提示（Pre-FS Sanity Check）", "⚠ Pre-FS Sanity Check")) + '</strong>' +
          '<div style="margin-top:4px;display:flex;gap:14px;flex-wrap:wrap">' +
            '<span>' + esc(pfs.bs_balanced ? L("✓ 資產負債表借貸平衡", "✓ Balance Sheet balanced") : L("✗ 資產負債表未平衡", "✗ Balance Sheet out of balance")) + '</span>' +
            '<span>' + esc(bankNote) + '</span>' +
            '<span>' + esc(L(`未對賬銀行流水：${pfs.unreconciled_bank_lines || 0}`, `Unreconciled bank lines: ${pfs.unreconciled_bank_lines || 0}`)) + '</span>' +
            '<span>' + esc(L(`草稿日記賬：${pfs.draft_journals_count || 0}`, `Draft journals: ${pfs.draft_journals_count || 0}`)) + '</span>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
          '<button type="button" class="btn small" data-jump="bank">' + esc(L("銀行對賬", "Bank Rec")) + '</button>' +
          '<button type="button" class="btn small" data-jump="pbc_checklist">' + esc(L("審計資料清單", "PBC Checklist")) + '</button>' +
        '</div>' +
      '</div>';
    })();

    const kpis =
      '<div class="kpis" style="margin:12px 0">' +
        '<div class="kpi"><div class="label">' + esc(L("課稅年度 (Y/A)", "Year of Assessment")) + '</div><div class="val" style="font-size:17px">' + esc(bir.year_of_assessment || "") + '</div></div>' +
        '<div class="kpi"><div class="label">' + esc(L("稅前利潤 / (虧損)", "Profit / (Loss) Before Tax")) + '</div><div class="val" style="font-size:17px">' + esc(cur + " " + fmt(bir.profit_before_tax)) + '</div></div>' +
        '<div class="kpi"><div class="label">' + esc(L("經調整應課稅利潤/(虧損)", "Adjusted Profit / (Loss)")) + '</div><div class="val" style="font-size:17px">' + esc(cur + " " + fmt(bir.adjusted_profit_or_loss)) + '</div></div>' +
        '<div class="kpi"><div class="label">' + esc(L("結轉稅務虧損 (Loss C/F)", "Tax Loss C/F")) + '</div><div class="val" style="font-size:17px">' + esc(cur + " " + fmt(bir.loss_carried_forward)) + '</div></div>' +
        '<div class="kpi"><div class="label">' + esc(L("預計應繳利得稅", "Est. Profits Tax Payable")) + '</div><div class="val ' + (bir.tax_payable > 0 ? "bad" : "ok") + '" style="font-size:17px">' + esc(cur + " " + fmt(bir.tax_payable)) + '</div></div>' +
      '</div>';

    const metaCard = showMetaForm
      ? '<form id="jbHkStatMetaForm" class="review-section" style="margin:12px 0">' +
          '<h3>' + esc(L("公司法定資料及 BIR51 稅務調整參數", "Company Statutory Details & BIR51 Tax Adjustments")) + '</h3>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">' +
            '<label>' + esc(L("公司註冊法定名稱", "Legal Company Name")) + '<input name="legal_name" value="' + esc(m.legal_name || pack.company?.legal_name || "") + '"></label>' +
            '<label>' + esc(L("公司註冊編號 (CR No.)", "CR Number")) + '<input name="cr_number" value="' + esc(m.cr_number || "") + '"></label>' +
            '<label>' + esc(L("商業登記證號碼 (BR No.)", "BR Number")) + '<input name="br_number" value="' + esc(m.br_number || "") + '"></label>' +
            '<label>' + esc(L("執業核數師事務所", "Auditor Firm (CPA)")) + '<input name="auditor_firm" value="' + esc(m.auditor_firm || "") + '"></label>' +
            '<label>' + esc(L("董事姓名（逗號分隔）", "Directors (comma separated)")) + '<input name="directors" value="' + esc(m.directors || "") + '"></label>' +
            '<label>' + esc(L("主要業務", "Principal Activities")) + '<input name="principal_activities" value="' + esc(m.principal_activities || "") + '"></label>' +
            '<label>' + esc(L("承前稅務虧損 (Loss B/F)", "Tax Loss B/F")) + '<input type="number" step="0.01" name="tax_loss_bf" value="' + esc(m.tax_loss_bf || 0) + '"></label>' +
            '<label>' + esc(L("加回：不可扣稅開支", "Add: Non-deductible Expenses")) + '<input type="number" step="0.01" name="non_deductible_expenses" value="' + esc(m.non_deductible_expenses || 0) + '"></label>' +
            '<label>' + esc(L("扣除：香港銀行免稅利息 (s.87)", "Less: Exempt HK Bank Interest")) + '<input type="number" step="0.01" name="exempt_interest_income" value="' + esc(m.exempt_interest_income || 0) + '"></label>' +
            '<label>' + esc(L("扣除：稅務折舊免稅額", "Less: Depreciation Allowance")) + '<input type="number" step="0.01" name="depreciation_allowance" value="' + esc(m.depreciation_allowance || 0) + '"></label>' +
            '<label>' + esc(L("其他稅務調整 (+/-)", "Other Tax Adjustments (+/-)")) + '<input type="number" step="0.01" name="other_tax_adjustments" value="' + esc(m.other_tax_adjustments || 0) + '"></label>' +
            '<label>' + esc(L("財政預算案稅務寬減上限", "Budget Tax Reduction Cap")) + '<input type="number" step="0.01" name="tax_reduction_cap" value="' + esc(m.tax_reduction_cap || 0) + '"></label>' +
          '</div>' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;flex-wrap:wrap;gap:10px">' +
            '<label style="display:inline-flex;align-items:center;gap:8px;cursor:pointer"><input type="checkbox" name="two_tiered_tax"' + (m.two_tiered_tax ? " checked" : "") + ' style="width:auto;margin:0"> ' + esc(L("採用香港利得稅兩級制（首 HK$2,000,000 按 8.25%，餘額按 16.5%）", "Elect HK Two-Tiered Profits Tax (8.25% on first HK$2M, 16.5% thereafter)")) + '</label>' +
            '<button type="submit" class="btn primary">' + esc(L("儲存設定並重新計算", "Save & Recalculate")) + '</button>' +
          '</div>' +
        '</form>'
      : "";

    const subTabs = [
      ["bir51", L("BIR51 利得稅計算表", "BIR51 Profits Tax")],
      ["pnl", L("損益表對比", "Comparative P&L")],
      ["bs", L("財務狀況表對比", "Comparative BS")],
      ["reports", L("董事會 & 核數師報告草稿", "Directors & Auditor Draft")],
      ["notes", L("SME-FRS 附註", "SME-FRS Notes")],
      ["docx_template", L("Word 審計報告套模 (.docx)", "Word Template (.docx)")],
    ];

    let tabBody = "";
    if (activeSubTab === "bir51") {
      const taxRows = [
        [L("財務報表稅前利潤 / (虧損)", "Profit / (Loss) before tax per FS"), bir.profit_before_tax, false],
        [L("加：會計折舊", "Add: Accounting depreciation"), bir.add_depreciation, false],
        [L("加：不可扣稅開支", "Add: Non-deductible expenses"), bir.add_non_deductible, false],
        [L("減：香港銀行免稅利息收入 (s.87)", "Less: Exempt HK bank interest (s.87)"), -bir.less_exempt_interest, false],
        [L("減：稅務折舊免稅額", "Less: Depreciation allowances"), -bir.less_depreciation_allowance, false],
        [L("其他稅務調整", "Other tax adjustments"), bir.other_adjustments, false],
        [L("本年度經調整應課稅利潤 / (經調整虧損)", "Adjusted Assessable Profit / (Adjusted Loss)"), bir.adjusted_profit_or_loss, true],
        [L("承前稅務虧損 (Loss B/F)", "Tax loss brought forward"), bir.loss_brought_forward, false],
        [L("減：本年度抵銷虧損", "Less: Tax loss utilised"), -bir.loss_utilised, false],
        [L("應課稅利潤淨額 (Net Assessable Profit)", "Net Assessable Profit"), bir.net_assessable_profit, true],
        [L("結轉下年度稅務虧損 (Loss C/F)", "Tax loss carried forward"), bir.loss_carried_forward, false],
        [bir.two_tiered_tax ? L("利得稅 @ 8.25%（首 HK$2,000,000）", "Profits Tax @ 8.25% (first HK$2M)") : L("利得稅 @ 8.25%（未選用）", "Profits Tax @ 8.25% (not elected)"), bir.tax_tier1_825, false],
        [L("利得稅 @ 16.5%", "Profits Tax @ 16.5%"), bir.tax_tier2_165, false],
        [L("減：預算案稅務寬減", "Less: Budget tax reduction"), -bir.tax_reduction, false],
        [L("預計應繳香港利得稅", "Estimated HK Profits Tax Payable"), bir.tax_payable, true],
      ];
      tabBody = '<div class="ios-table-wrap"><table><thead><tr><th>' + esc(L("利得稅計算項目 (BIR51)", "Profits Tax Computation Item (BIR51)")) + '</th><th class="num">' + esc(cur) + '</th></tr></thead><tbody>' +
        taxRows.map(([lbl, val, bold]) => '<tr' + (bold ? ' style="font-weight:700;background:color-mix(in srgb,var(--ink) 3%,var(--card))"' : '') + '><td>' + esc(lbl) + '</td><td class="num">' + esc(fmt(val)) + '</td></tr>').join("") +
        '</tbody></table></div>';
    } else if (activeSubTab === "pnl") {
      const renderRows = (rows) => rows.length ? rows.map((r) => '<tr><td>' + esc((r.code ? r.code + " " : "") + r.name) + '</td><td class="num">' + esc(fmt(r.current)) + '</td><td class="num">' + esc(fmt(r.prior)) + '</td></tr>').join("") : '<tr><td colspan="3" class="muted">' + esc(L("本期間未有入賬記錄", "No posted entries in this period")) + '</td></tr>';
      tabBody = '<div class="ios-table-wrap"><table><thead><tr><th>' + esc(L("科目 (SME-FRS 損益表)", "Account (SME-FRS Income Statement)")) + '</th><th class="num">' + esc(p.to + " (" + cur + ")") + '</th><th class="num">' + esc(p.prior_to + " (" + cur + ")") + '</th></tr></thead><tbody>' +
        '<tr style="font-weight:700"><td colspan="3">' + esc(L("收入及其他收益", "Revenue & Other Income")) + '</td></tr>' + renderRows(is.income || []) +
        '<tr style="font-weight:700"><td>' + esc(L("總收入", "Total Income")) + '</td><td class="num">' + esc(fmt(is.total_income?.current)) + '</td><td class="num">' + esc(fmt(is.total_income?.prior)) + '</td></tr>' +
        '<tr style="font-weight:700"><td colspan="3">' + esc(L("營運開支", "Operating Expenses")) + '</td></tr>' + renderRows(is.expenses || []) +
        '<tr style="font-weight:700"><td>' + esc(L("總開支", "Total Expenses")) + '</td><td class="num">' + esc(fmt(is.total_expenses?.current)) + '</td><td class="num">' + esc(fmt(is.total_expenses?.prior)) + '</td></tr>' +
        '<tr style="font-weight:700;background:color-mix(in srgb,var(--ink) 3%,var(--card))"><td>' + esc(L("稅前利潤 / (虧損)", "Profit / (Loss) Before Tax")) + '</td><td class="num">' + esc(fmt(is.profit_before_tax?.current)) + '</td><td class="num">' + esc(fmt(is.profit_before_tax?.prior)) + '</td></tr>' +
        '<tr><td>' + esc(L("減：香港利得稅撥備", "Less: Hong Kong Profits Tax")) + '</td><td class="num">' + esc(fmt(is.income_tax?.current)) + '</td><td class="num">' + esc(fmt(is.income_tax?.prior)) + '</td></tr>' +
        '<tr style="font-weight:700;background:color-mix(in srgb,var(--ink) 5%,var(--card))"><td>' + esc(L("本期間純利 / (淨虧損)", "Net Profit / (Loss) for the Period")) + '</td><td class="num">' + esc(fmt(is.net_profit?.current)) + '</td><td class="num">' + esc(fmt(is.net_profit?.prior)) + '</td></tr>' +
        '</tbody></table></div>';
    } else if (activeSubTab === "bs") {
      const renderRows = (rows) => rows.length ? rows.map((r) => '<tr><td>' + esc((r.code ? r.code + " " : "") + r.name) + '</td><td class="num">' + esc(fmt(r.current)) + '</td><td class="num">' + esc(fmt(r.prior)) + '</td></tr>').join("") : '<tr><td colspan="3" class="muted">—</td></tr>';
      tabBody = '<div class="ios-table-wrap"><table><thead><tr><th>' + esc(L("科目 (SME-FRS 財務狀況表)", "Account (SME-FRS Balance Sheet)")) + '</th><th class="num">' + esc(p.to + " (" + cur + ")") + '</th><th class="num">' + esc(p.prior_to + " (" + cur + ")") + '</th></tr></thead><tbody>' +
        '<tr style="font-weight:700"><td colspan="3">' + esc(L("資產 (Assets)", "Assets")) + '</td></tr>' + renderRows(bs.assets || []) +
        '<tr style="font-weight:700"><td>' + esc(L("總資產", "Total Assets")) + '</td><td class="num">' + esc(fmt(bs.total_assets?.current)) + '</td><td class="num">' + esc(fmt(bs.total_assets?.prior)) + '</td></tr>' +
        '<tr style="font-weight:700"><td colspan="3">' + esc(L("負債 (Liabilities)", "Liabilities")) + '</td></tr>' + renderRows(bs.liabilities || []) +
        '<tr style="font-weight:700"><td>' + esc(L("總負債", "Total Liabilities")) + '</td><td class="num">' + esc(fmt(bs.total_liabilities?.current)) + '</td><td class="num">' + esc(fmt(bs.total_liabilities?.prior)) + '</td></tr>' +
        '<tr style="font-weight:700"><td colspan="3">' + esc(L("權益 (Equity)", "Equity")) + '</td></tr>' + renderRows(bs.equity || []) +
        '<tr style="font-weight:700;background:color-mix(in srgb,var(--ink) 4%,var(--card))"><td>' + esc(L("總權益", "Total Equity")) + '</td><td class="num">' + esc(fmt(bs.total_equity?.current)) + '</td><td class="num">' + esc(fmt(bs.total_equity?.prior)) + '</td></tr>' +
        '</tbody></table></div>';
    } else if (activeSubTab === "reports") {
      tabBody =
        '<div class="review-section"><h3>' + esc(L("董事會報告草稿（香港《公司條例》第622章）", "Draft Report of the Directors (Cap. 622)")) + '</h3>' +
          '<p><strong>' + esc(L("公司名稱：", "Company: ")) + '</strong>' + esc(pack.company?.legal_name || "") + (pack.company?.cr_number ? " (CR: " + esc(pack.company.cr_number) + ")" : "") + '</p>' +
          '<p><strong>' + esc(L("主要業務：", "Principal Activities: ")) + '</strong>' + esc(pack.company?.principal_activities || "") + '</p>' +
          '<p><strong>' + esc(L("業績及股息：", "Results: ")) + '</strong>' + esc(L("截至 " + p.to + " 止期間純利/(淨虧損)為 " + cur + " " + fmt(is.net_profit?.current) + "。董事會不建議派發末期股息。", "Net profit/(loss) for the period ended " + p.to + " is " + cur + " " + fmt(is.net_profit?.current) + ". No final dividend is recommended.")) + '</p>' +
          '<p><strong>' + esc(L("董事：", "Directors: ")) + '</strong>' + esc((pack.company?.directors || []).join(", ") || L("（請於設定中填寫）", "[Configure in statutory settings]")) + '</p>' +
        '</div>' +
        '<div class="review-section"><h3>' + esc(L("獨立核數師報告草稿（僅供執業會計師覆核）", "Draft Independent Auditor's Report (CPA Review Only)")) + '</h3>' +
          '<p class="muted" style="color:#b91c1c;font-weight:600">' + esc(L("⚠ 草稿範本 — 須由香港執業會計師 (CPA (Practising)) 審閱及簽署後方可提交稅務局。", "⚠ DRAFT TEMPLATE — Must be reviewed and signed by a Hong Kong CPA (Practising) before filing.")) + '</p>' +
          '<p>' + esc(L("致 " + (pack.company?.legal_name || "") + " 股東：我們已審核隨附截至 " + p.to + " 止期間按香港會計師公會頒佈之《中小企財務報告準則》(SME-FRS) 及香港《公司條例》(第622章) 編製的財務報表。", "To the Members of " + (pack.company?.legal_name || "") + ": We have audited the accompanying financial statements for the period ended " + p.to + " prepared in accordance with HKICPA SME-FRS and the Hong Kong Companies Ordinance (Cap. 622).")) + '</p>' +
          '<p><strong>' + esc(L("核數師事務所：", "Auditor Firm: ")) + '</strong>' + esc(pack.company?.auditor_firm || "[Certified Public Accountants (Practising)]") + '</p>' +
        '</div>';
    } else if (activeSubTab === "docx_template") {
      const tags = (tplStatus.placeholders || []).map((k) => '<code style="display:inline-block;padding:3px 7px;margin:3px;border-radius:6px;background:var(--bg-subtle,#f1f5f9);font-size:12px">{{' + esc(k) + '}}</code>').join("");
      tabBody =
        '<div class="review-section">' +
          '<h3>' + esc(L("事務所自訂 Word 審計報告範本 (.docx)", "Custom Firm Word Audit Report Template (.docx)")) + '</h3>' +
          '<p class="muted" style="margin-top:0">' + esc(L("上載貴會計師事務所的標準 Word (.docx) 審計報告範本並加入 {{PLACEHOLDER}} 標籤，系統會自動把核實後的本年度及上年度財務數字套入並輸出可編輯的初版審計報告 (.docx)。", "Upload your firm\'s standard Word (.docx) audit report template with {{PLACEHOLDER}} tags to auto-inject verified CY/PY figures into an editable Draft Audit Report.")) + '</p>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px;border-radius:10px;border:1px solid var(--line);background:var(--bg-subtle,#f8fafc);margin:10px 0">' +
            '<div>' +
              '<strong>' + esc(L("目前使用範本：", "Active template: ")) + '</strong>' +
              (tplStatus.has_custom_template
                ? '<span style="color:#15803d;font-weight:600">✓ ' + esc(tplStatus.filename) + '</span> <span class="muted" style="font-size:12px">(' + esc(String(tplStatus.uploaded_at || "").slice(0, 10)) + ')</span>'
                : '<span>' + esc(L("系統預設香港 SME-FRS 標準範本", "Built-in HK SME-FRS Standard Template")) + '</span>') +
            '</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
              '<a class="btn small" href="/books/hk-statpack/docx-template/starter" download>' + esc(L("下載標準範本 (.docx)", "Download Starter .docx")) + '</a>' +
              '<label class="btn small primary" style="cursor:pointer;margin:0">' + esc(L("上載事務所範本 (.docx)", "Upload Firm .docx")) + '<input type="file" id="jbDocxTplUpload" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden></label>' +
              (tplStatus.has_custom_template ? '<button type="button" class="btn small" id="jbDocxTplReset">' + esc(L("重設為預設", "Reset Default")) + '</button>' : '') +
            '</div>' +
          '</div>' +
          '<div style="margin-top:12px"><div style="font-size:12.5px;font-weight:600;margin-bottom:6px">' + esc(L("支援的自動套數標籤（可複製貼上至 Word 範本）：", "Supported auto-fill placeholders (copy into your Word template):")) + '</div><div>' + tags + '</div></div>' +
        '</div>';
    } else {
      tabBody = (pack.notes || []).map((n) =>
        '<div class="review-section"><h3>' + esc(n.no + ". " + n.title) + '</h3><p style="margin:0;line-height:1.6">' + esc(n.body) + '</p></div>'
      ).join("");
    }

    main.innerHTML =
      '<div class="books-home">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px">' +
          '<div>' +
            '<h2 style="margin:0">' + esc(L("香港法定財務報表與 BIR51 利得稅套件（草稿）", "HKSAR Statutory Financial Statements & BIR51 Tax Pack (Draft)")) + '</h2>' +
            '<p class="muted" style="margin:4px 0 0">' + esc(pack.company?.legal_name || "") + ' · ' + esc(p.from + " → " + p.to) + ' (' + esc(L("對比上年度：", "Prior: ")) + esc(p.prior_from + " → " + p.prior_to) + ')</p>' +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
            '<label style="font-size:12px;color:var(--muted);display:inline-flex;align-items:center;gap:4px"><span>' + esc(L("由", "From")) + '</span><input type="date" id="jbHkFromDate" value="' + esc(p.from || "") + '" lang="en-CA" style="height:34px;border-radius:999px;padding:0 10px;border:1px solid var(--line)"></label>' +
            '<label style="font-size:12px;color:var(--muted);display:inline-flex;align-items:center;gap:4px"><span>' + esc(L("至", "To")) + '</span><input type="date" id="jbHkToDate" value="' + esc(p.to || "") + '" lang="en-CA" style="height:34px;border-radius:999px;padding:0 10px;border:1px solid var(--line)"></label>' +
            '<button type="button" class="btn" id="jbHkToggleMetaBtn">' + esc(showMetaForm ? L("收起法定與稅務設定", "Hide Statutory Settings") : L("編輯法定資料及稅務調整", "Edit Statutory & Tax Inputs")) + '</button>' +
            '<a class="btn" href="' + esc(docxHref) + '" download>' + esc(L("下載初版審計報告 (.docx)", "Download Draft Word (.docx)")) + '</a>' +
            '<a class="btn primary" href="' + esc(pdfHref) + '" target="_blank" rel="noopener">' + esc(L("下載法定報表及 BIR51 草稿 PDF", "Download Draft PDF Pack")) + '</a>' +
          '</div>' +
        '</div>' +
        preFsBanner + kpis + metaCard +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:14px 0 10px">' +
          subTabs.map(([id, lbl]) => '<button type="button" class="btn small' + (activeSubTab === id ? " primary" : "") + '" data-hk-subtab="' + id + '">' + esc(lbl) + '</button>').join("") +
        '</div>' +
        tabBody +
      '</div>';

    const reloadDates = () => {
      statFrom = main.querySelector("#jbHkFromDate")?.value || "";
      statTo = main.querySelector("#jbHkToDate")?.value || "";
      renderHkStatPackPage(client);
    };
    main.querySelector("#jbHkFromDate")?.addEventListener("change", reloadDates);
    main.querySelector("#jbHkToDate")?.addEventListener("change", reloadDates);
    main.querySelector("#jbHkToggleMetaBtn")?.addEventListener("click", () => {
      showMetaForm = !showMetaForm;
      renderHkStatPackPage(client);
    });
    main.querySelector("#jbDocxTplUpload")?.addEventListener("change", async (ev) => {
      const f = ev.target.files?.[0];
      if (!f) return;
      try {
        const r = await fetch("/books/hk-statpack/docx-template?name=" + encodeURIComponent(f.name), {
          method: "POST",
          headers: { "content-type": f.type || "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
          body: f,
        });
        const d = await r.json();
        if (!r.ok) throw Error(d.error || "Upload failed");
        if (typeof showNotice === "function") showNotice(L("已上載事務所 Word 範本：" + f.name, "Uploaded firm Word template: " + f.name), true);
        renderHkStatPackPage(client);
      } catch (e) {
        if (typeof showNotice === "function") showNotice(e.message || String(e), false);
      }
    });
    main.querySelector("#jbDocxTplReset")?.addEventListener("click", async () => {
      try {
        const r = await fetch("/books/hk-statpack/docx-template", { method: "DELETE" });
        const d = await r.json();
        if (!r.ok) throw Error(d.error || "Reset failed");
        if (typeof showNotice === "function") showNotice(L("已重設為系統預設範本", "Reset to built-in template"), true);
        renderHkStatPackPage(client);
      } catch (e) {
        if (typeof showNotice === "function") showNotice(e.message || String(e), false);
      }
    });
    main.querySelectorAll("[data-hk-subtab]").forEach((b) => {
      b.addEventListener("click", () => {
        activeSubTab = b.dataset.hkSubtab;
        renderHkStatPackPage(client);
      });
    });
    main.querySelector("#jbHkStatMetaForm")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.currentTarget);
      const meta = {
        legal_name: fd.get("legal_name"),
        cr_number: fd.get("cr_number"),
        br_number: fd.get("br_number"),
        auditor_firm: fd.get("auditor_firm"),
        directors: fd.get("directors"),
        principal_activities: fd.get("principal_activities"),
        tax_loss_bf: Number(fd.get("tax_loss_bf") || 0),
        non_deductible_expenses: Number(fd.get("non_deductible_expenses") || 0),
        exempt_interest_income: Number(fd.get("exempt_interest_income") || 0),
        depreciation_allowance: Number(fd.get("depreciation_allowance") || 0),
        other_tax_adjustments: Number(fd.get("other_tax_adjustments") || 0),
        tax_reduction_cap: Number(fd.get("tax_reduction_cap") || 0),
        two_tiered_tax: fd.get("two_tiered_tax") === "on",
      };
      try {
        const r = await fetch("/books/hk-statpack/meta", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ client, meta }),
        });
        const d = await r.json();
        if (!r.ok) throw Error(d.error || "Save failed");
        if (typeof showNotice === "function") showNotice(L("已儲存法定資料並重新計算 BIR51 稅表。", "Statutory & BIR51 settings saved."), true);
        showMetaForm = false;
        renderHkStatPackPage(client);
      } catch (e) {
        if (typeof showNotice === "function") showNotice(e.message || String(e), false);
      }
    });
  }

  window.renderHkStatPackPage = renderHkStatPackPage;
})();
