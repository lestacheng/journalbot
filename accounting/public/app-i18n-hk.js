/* Hong Kong Traditional Chinese (zh-HK, 香港會計用語) full-app i18n dictionary & safe DOM translator.
 * Automatically translates UI chrome (headings, buttons, tabs, table headers, labels, placeholders,
 * status pills, dialogs) when language === "tc" without touching client data, numbers, or code blocks.
 */
(() => {
  const HK_PHRASES = {
    // --- Main Categories & Navigation ---
    "Overview": "概覽",
    "Account": "會計",
    "Accounting": "會計",
    "Sales": "銷售",
    "Purchases": "採購",
    "Reporting": "報表",
    "Reports": "報表",
    "Tax": "稅務",
    "Files": "檔案",
    "Contacts": "聯絡人",
    "Projects": "項目",
    "Chat": "對話",
    "Clients": "客戶",
    "CRM": "客戶關係",
    "Admin": "系統管理",
    "Settings": "設定",
    "Organisation settings": "公司設定",
    "My Profile": "個人資料",
    "Notification": "通知",
    "Language": "語言",
    "Log out": "登出",

    // --- Sales Sub-tabs ---
    "Sales overview": "銷售概覽",
    "Invoices": "銷售發票",
    "New invoice": "新增發票",
    "Repeating invoices": "定期發票",
    "Credit notes": "貸項通知單",
    "Statements": "客戶結單",
    "Quotes": "報價單",
    "Products and services": "產品與服務",
    "Customers": "客戶",
    "Online payments": "網上收款",
    "Sales settings": "銷售設定",
    "Purchases settings": "採購設定",
    "Purchase settings": "採購設定",
    "Expense settings": "開支設定",

    // --- Purchases Sub-tabs ---
    "Purchases overview": "採購概覽",
    "Bills": "採購帳單",
    "New bill": "新增帳單",
    "Repeating bills": "定期帳單",
    "Purchase orders": "採購單",
    "Expenses": "開支報銷",
    "Suppliers": "供應商",

    // --- Reporting Sub-tabs ---
    "All reports": "所有報表",
    "Profit and Loss": "損益表",
    "Profit & Loss": "損益表",
    "Balance Sheet": "資產負債表",
    "Trial Balance": "試算表",
    "General Ledger": "總分類賬",
    "Journal Report": "日記賬報表",
    "Aged Receivables": "應收賬齡分析",
    "Aged Payables": "應付賬齡分析",
    "Cash Summary": "現金摘要",
    "Business snapshot": "業務概況",
    "Short-term cash flow": "短期現金流",
    "Executive Summary": "管理層摘要",
    "Sales Tax Report": "銷售稅報表",

    // --- Accounting & Enterprise Sub-tabs ---
    "Bank accounts": "銀行賬戶",
    "Import PDF statement": "匯入 PDF 對帳單",
    "HKSAR Statutory & BIR51 Pack": "香港法定報表 & BIR51 稅表",
    "Bank rules": "銀行規則",
    "Bank reconciliation": "銀行對賬",
    "Chart of accounts": "會計科目表",
    "Fixed assets": "固定資產",
    "Manual journals": "手工日記賬",
    "Document register": "文件登記冊",
    "Document register & Audit workbench": "文件登記冊及審計工作台",
    "Currencies & FX": "貨幣與外幣重估",
    "Currencies & FX Revaluation": "貨幣與外幣重估",
    "Opening balances": "期初結餘",
    "Opening / conversion balances": "期初 / 轉換結餘",
    "Year-end close": "年結處理",
    "Audit log": "審計日誌",
    "Audit Log": "審計日誌",

    // --- Tax, Contacts, Projects, Clients ---
    "Tax rates": "稅率設定",
    "Tax settings": "稅務設定",
    "Sales tax summary": "銷售稅摘要",
    "Sales tax audit": "銷售稅審計",
    "Tax returns": "報稅表",
    "Profits tax provision": "利得稅撥備",
    "All contacts": "所有聯絡人",
    "Archived": "已封存",
    "Groups": "群組",
    "All projects": "所有項目",
    "Time entries": "工時記錄",
    "Staff time overview": "員工工時概覽",
    "Client list": "客戶名單",

    // --- Audit Workbench & Document Reviews ---
    "Document Register": "文件登記冊",
    "Exception List": "異常與缺漏清單",
    "Batch AI Queue": "批量 AI 分析隊列",
    "Batch AI Analysis Queue": "批量 AI 分析隊列",
    "Audit Rules": "審計規則",
    "Client Audit Rules": "客戶審計規則",
    "Analysis reviews": "AI 分析覆核",
    "Document analysis reviews": "AI 文件分析覆核",
    "Analysed Documents": "已分析文件",
    "Approved & Linked": "已批核及關聯",
    "Pending / Needs Review": "待處理 / 需覆核",
    "Exceptions Logged": "異常項目",
    "Unanalysed Files": "未分析檔案",
    "1. Classification & Audit Reference": "1. 文件分類及審計追蹤編號",
    "2. Extracted Tax & Audit Figures": "2. 抽取之稅務及審計數字",
    "3. Exceptions & Follow-ups": "3. 異常及跟進事項",
    "4. Accounting Record Action": "4. 會計入賬操作",
    "Reviewed analysis": "分析報告內容",
    "Approved AI Analysis": "已批核之 AI 分析",
    "Tax & Audit Figures": "稅務及審計數字",
    "Exceptions & Follow-ups": "異常及跟進事項",
    "Create new draft record": "建立新草稿會計記錄",
    "Link to existing record": "關聯至現有會計記錄",
    "Draft Manual Journal": "草稿手工日記賬",
    "Draft Bill (AP)": "草稿採購帳單 (應付賬)",
    "Draft Invoice (AR)": "草稿銷售發票 (應收賬)",
    "Fixed Asset": "固定資產",
    "Approve & Create Draft": "批核並建立草稿",
    "Approve & Link": "批核並關聯",
    "Save review": "儲存覆核",
    "Edit text": "編輯原文",
    "Preview formatted": "預覽排版",
    "Flag [NEEDS_REVIEW]": "標記「需人手覆核」",
    "Queue Selected Files": "批量加入分析隊列",
    "Select first 5": "選取首 5 個",
    "Save audit rules": "儲存審計規則",
    "HK Vendor Dictionary": "香港商戶關鍵字詞典",
    "Open Files": "開啟檔案庫",
    "Supporting files": "佐證檔案",
    "No supporting files linked.": "尚未關聯任何佐證檔案。",
    "Link file": "關聯檔案",
    "Remove link": "移除關聯",

    // --- Year-End, Opening Balances, FX Revaluation ---
    "Financial year-end date": "財政年度結算日",
    "Retained earnings account": "保留盈餘科目",
    "Closing journal memo": "年結分錄摘要",
    "Preview closing entry": "預覽年結分錄",
    "Run year-end close": "執行年結",
    "Total Income": "總收入",
    "Total Expense": "總開支",
    "Conversion date": "轉換日期",
    "Post opening balances": "過賬期初結餘",
    "Configured Currencies": "已設定貨幣",
    "Set Dated Exchange Rate": "設定指定日期匯率",
    "Effective date": "生效日期",
    "Look up rate": "查詢匯率",
    "Save FX rate": "儲存匯率",
    "Month-End FX Revaluation": "月底外幣重估",
    "Revaluation as-of date": "重估截止日期",
    "Auto-reverse date (optional)": "自動沖銷日期（選填）",
    "Preview revaluation": "預覽外幣重估",
    "Post FX revaluation": "過賬外幣重估",
    "Open Foreign Documents": "未結算外幣單據",
    "Base": "本位幣",
    "Foreign": "外幣",

    // --- Admin Modal & Backup/Jobs/SMTP/AI ---
    "Backup & Jobs": "備份與排程",
    "Backup, Scheduled Jobs & Email": "備份、排程任務及電郵設定",
    "Backups & Restore Drill": "資料庫備份與還原演練",
    "Scheduled Jobs": "排程自動化任務",
    "Email (SMTP)": "電郵設定 (SMTP)",
    "Enable automated backups": "啟用自動備份",
    "Frequency": "備份頻率",
    "Daily": "每日",
    "Weekly": "每週",
    "Manual only": "僅手動",
    "Run time (HKT, 24h)": "執行時間（香港時間 24小時制）",
    "Retention (days)": "保留天數",
    "Save backup settings": "儲存備份設定",
    "Run backup now": "立即備份",
    "Restore drill": "還原演練驗證",
    "Enable scheduled automation": "啟用排程自動化",
    "Generate due repeating invoices, bills & journals": "自動產生到期定期發票、帳單及日記賬",
    "Post due auto-reversing journals": "自動過賬到期反向沖銷分錄",
    "Daily run time (HKT, 24h)": "每日執行時間（香港時間）",
    "Save schedule": "儲存排程",
    "Run automation now": "立即執行自動化",
    "Recent Job Runs": "最近任務執行記錄",
    "Enable outgoing email (SMTP)": "啟用電郵發送 (SMTP)",
    "Save SMTP settings": "儲存 SMTP 設定",
    "Test Email Delivery": "測試電郵發送",
    "Send test email": "發送測試電郵",
    "Staff Client Access": "員工客戶權限設定",
    "Save access": "儲存權限",
    "Provider": "供應商",
    "Doc Prompts": "文件專屬指令",
    "Specialist document prompts": "各類文件專屬香港會計師指令",
    "Document category": "文件類別",
    "Save prompt": "儲存指令",
    "Reset to HK CPA default": "重設為香港會計師預設值",
    "HK CPA Default": "香港會計師預設",
    "Custom": "自訂",
    "Provider settings": "供應商設定",
    "Preset": "預設配置",
    "New preset": "新增預設配置",
    "Preset name": "配置名稱",
    "API key": "API 金鑰",
    "Base URL": "API 網址",
    "Models": "模型",
    "Select a model": "選擇模型",
    "Use as default": "設為預設",
    "Test connection": "測試連線",
    "Save preset": "儲存配置",
    "Accounting instructions": "會計系統指令",
    "CRM instructions": "客戶關係 (CRM) 指令",
    "System prompt": "系統提示詞",
    "Instructions sent with new analysis requests.": "發送新分析請求時附帶的系統指令。",
    "Instructions used when analysing files or folders.": "分析檔案或資料夾時使用的附加指示。",
    "Track AI-classified documents, review audit exceptions, run batch analysis, and manage client audit rules.": "追蹤 AI 分類文件、覆核審計異常、執行批量分析及管理客戶審計規則。",
    "These rules are automatically injected into every AI document analysis for this client.": "這些規則會自動套用至此客戶的每一次 AI 文件分析。",
    "Queue multiple unanalysed files one-by-one so each document uses its own specialist HK CPA prompt without overflowing Chat context.": "逐一將未分析檔案加入隊列，每個檔案自動套用對應的香港會計師專屬指令，避免超出對話容量。",
    "Vendor Keyword": "商戶關鍵字",
    "No audit exceptions recorded for this client.": "此客戶目前沒有審計異常記錄。",
    "No analysed documents match this filter.": "沒有符合篩選條件的已分析文件。",
    "Roll income and expense balances into Retained Earnings and optionally lock the financial year.": "將收入及開支結餘結轉至保留盈餘，並可選擇鎖定財政年度。",
    "Enter a balanced opening Trial Balance as of your conversion date. Debits must equal Credits.": "於轉換日期輸入平衡的期初試算表（借方總額必須等於貸方總額）。",
    "Immutable record of posting, voiding, locking, and administrative changes.": "不可竄改的過賬、作廢、鎖定及系統管理操作記錄。",
    "Restrict non-admin staff members to specific clients. Leave all unchecked to allow access to all clients. Admins always have access to every client.": "限制非管理員職員只可存取指定客戶。如全部不勾選，則可存取所有客戶；系統管理員永遠擁有所有客戶權限。",
    "Stored Backups": "已儲存備份",
    "SMTP host": "SMTP 伺服器",
    "Port": "連接埠",
    "Use SSL/TLS (port 465)": "使用 SSL/TLS（連接埠 465）",
    "Username": "使用者名稱",
    "Password": "密碼",
    "From name": "寄件人名稱",
    "From email": "寄件人電郵",
    "Reply-To (optional)": "回覆電郵（選填）",
    "Tax exclusive": "未含稅",
    "Tax inclusive": "已含稅",
    "No tax": "無稅項",
    "Amounts are": "金額計算方式",
    "From": "由",
    "To / as of": "至 / 截止",
    "Bank account": "銀行賬戶",
    "This server": "此伺服器",
    "Unassigned": "未分類",

    // --- Common Table Headers, Buttons, Statuses ---
    "Name": "名稱",
    "File Name": "檔案名稱",
    "File": "檔案",
    "Folder": "資料夾",
    "Uploaded by": "上載者",
    "Source": "來源",
    "Size": "大小",
    "Move to": "移至",
    "Date": "日期",
    "Due Date": "到期日",
    "Due date": "到期日",
    "Issue date": "發出日期",
    "Status": "狀態",
    "Type": "類型",
    "Category": "類別",
    "Account": "科目",
    "Description": "描述",
    "Reference": "參考編號",
    "Memo": "備註",
    "Currency": "幣種",
    "FX rate": "匯率",
    "Amount": "金額",
    "Subtotal": "小計",
    "Total": "總計",
    "Total tax": "總稅額",
    "Tax": "稅項",
    "Paid": "已付",
    "Owed": "尚欠",
    "Balance": "結餘",
    "Debit": "借方",
    "Credit": "貸方",
    "Quantity": "數量",
    "Qty": "數量",
    "Price": "單價",
    "Unit price": "單價",
    "Contact": "聯絡人",
    "Customer": "客戶",
    "Supplier": "供應商",
    "Number": "編號",
    "Document": "單據",
    "Timestamp": "時間",
    "Actor": "操作人員",
    "Action": "操作",
    "Summary": "摘要",
    "Period": "期間",
    "Resolution": "跟進 / 解決方案",
    "Resolution / Follow-up": "跟進 / 解決方案",
    "Exception": "異常項目",
    "Linked Record": "關聯記錄",
    "Figures": "數字項",
    "Exceptions": "異常項",
    "Item": "項目",

    // --- Common Buttons & Actions ---
    "Save": "儲存",
    "Cancel": "取消",
    "Close": "關閉",
    "Delete": "刪除",
    "Edit": "編輯",
    "Add": "新增",
    "New": "新增",
    "New client": "新增客戶",
    "Create": "建立",
    "Update": "更新",
    "Refresh": "重新整理",
    "Approve": "批核",
    "Post": "過賬",
    "Void": "作廢",
    "Reverse": "沖銷",
    "Discard draft": "捨棄草稿",
    "Review": "覆核",
    "Preview": "預覽",
    "Print": "列印",
    "Export": "匯出",
    "Export CSV": "匯出 CSV",
    "Export Exceptions CSV": "匯出異常清單 CSV",
    "Download CSV": "下載 CSV",
    "Download PDF": "下載 PDF",
    "Download Statement PDF": "下載結單 PDF",
    "Email PDF": "電郵 PDF",
    "Send Invoice PDF": "發送發票 PDF",
    "History": "歷史記錄",
    "Remove": "移除",
    "Done": "完成",
    "Apply": "套用",
    "Clear": "清除",
    "Match": "配對",
    "Unmatch": "取消配對",
    "Transfer": "轉賬",
    "Discuss": "備註討論",
    "Auto-match": "自動配對",
    "Compact view": "精簡檢視",
    "Save as custom": "儲存為自訂報表",
    "Print / Save as PDF…": "列印 / 另存為 PDF…",
    "+ Folder": "+ 新增資料夾",
    "+ Subfolder": "+ 新增子資料夾",
    "+ Add line": "+ 新增分錄行",
    "+ Add figure": "+ 新增數字",
    "+ Add exception": "+ 新增異常",
    "+ Add account line": "+ 新增科目行",
    "+ Add vendor mapping": "+ 新增商戶映射",
    "Add row": "新增行",
    "Add a new line": "新增一行",

    // --- Statuses ---
    "Draft": "草稿",
    "draft": "草稿",
    "Posted": "已過賬",
    "posted": "已過賬",
    "Issued": "已發出",
    "issued": "已發出",
    "Paid": "已付清",
    "paid": "已付清",
    "Overdue": "已逾期",
    "overdue": "已逾期",
    "Void": "已作廢",
    "void": "已作廢",
    "Pending": "待處理",
    "pending": "待處理",
    "Reviewed": "已覆核",
    "reviewed": "已覆核",
    "Approved": "已批核",
    "approved": "已批核",
    "Awaiting payment": "待付款",
    "Awaiting approval": "待批核",
    "All": "全部",
    "All categories": "所有類別",
    "All statuses": "所有狀態",
    "All sources": "所有來源",
    "All clients": "所有客戶",
    "Status: All": "狀態：全部",
    "Select date range": "選擇日期範圍",
    "Search": "搜尋",
    "Search contacts and transactions": "搜尋聯絡人及交易記錄",
    "Search files": "搜尋檔案",
    "Search actor, action, or summary…": "搜尋操作人員、動作或摘要…",
    "Search Ref ID, filename, category…": "搜尋追蹤編號、檔名或類別…",
    "Search exceptions, files, resolutions…": "搜尋異常項目、檔案或解決方案…",
    "No analyses for this client yet.": "此客戶尚未有 AI 分析記錄。",
    "Select a client first.": "請先選擇客戶。",
    "Loading…": "載入中…",
  };

  function jbT(text) {
    if (typeof language === "undefined" || language !== "tc") return text;
    const raw = String(text ?? "");
    const trimmed = raw.trim();
    if (!trimmed) return raw;
    if (Object.prototype.hasOwnProperty.call(HK_PHRASES, trimmed)) {
      return raw.replace(trimmed, HK_PHRASES[trimmed]);
    }
    return raw;
  }

  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "CODE", "PRE", "TEXTAREA", "SVG", "NOSCRIPT"]);

  function jbTranslateDom(root) {
    if (typeof language === "undefined" || language !== "tc" || !root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || SKIP_TAGS.has(parent.tagName) || parent.closest("[data-no-i18n], code, pre, textarea")) continue;
      const val = node.nodeValue;
      if (!val || !val.trim()) continue;
      const trimmed = val.trim();
      if (Object.prototype.hasOwnProperty.call(HK_PHRASES, trimmed)) {
        const next = val.replace(trimmed, HK_PHRASES[trimmed]);
        if (next !== val) node.nodeValue = next;
      }
    }
    if (root.querySelectorAll) {
      root.querySelectorAll("[placeholder], [title], [aria-label]").forEach((el) => {
        if (el.closest("[data-no-i18n]")) return;
        for (const attr of ["placeholder", "title", "aria-label"]) {
          const cur = el.getAttribute(attr);
          if (cur && Object.prototype.hasOwnProperty.call(HK_PHRASES, cur.trim())) {
            el.setAttribute(attr, HK_PHRASES[cur.trim()]);
          }
        }
      });
    }
  }

  let scheduled = false;
  const scheduleTranslate = () => {
    if (scheduled || typeof language === "undefined" || language !== "tc") return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      jbTranslateDom(document.body);
    });
  };

  window.HK_PHRASES = HK_PHRASES;
  window.jbT = jbT;
  window.jbTranslateDom = jbTranslateDom;

  window.addEventListener("DOMContentLoaded", () => {
    if (language === "tc") jbTranslateDom(document.body);
    const obs = new MutationObserver(() => scheduleTranslate());
    obs.observe(document.body, { childList: true, subtree: true });
  });
})();
