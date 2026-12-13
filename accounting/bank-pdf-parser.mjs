// Server-side Hong Kong & generic Bank Statement PDF text parser with
// Opening + Total In - Total Out == Closing balance self-verification.

const MONTHS = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3,
  apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
  aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function parseMoney(raw) {
  if (raw === null || raw === undefined) return null;
  let s = String(raw).trim();
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (/\bDR\b/i.test(s) || s.endsWith("-")) { neg = true; s = s.replace(/\bDR\b/ig, "").replace(/-$/, ""); }
  if (/\bCR\b/i.test(s)) { s = s.replace(/\bCR\b/ig, ""); }
  s = s.replace(/^(HK\$|HKD|US\$|USD|RMB|CNY|GBP|EUR|AUD|SGD|\$)\s*/i, "").replace(/,/g, "").trim();
  if (s.startsWith("-")) { neg = true; s = s.slice(1); }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const v = Number(s);
  return Number.isFinite(v) ? (neg ? -v : v) : null;
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function detectDefaultYear(text, filename = "") {
  const src = `${filename}\n${text.slice(0, 3000)}`;
  const periodMatch = src.match(/(?:statement\s*(?:date|period)|from|to|結單日期|結單期間)[^\n]{0,40}\b(20\d{2})\b/i);
  if (periodMatch) return Number(periodMatch[1]);
  const iso = src.match(/\b(20\d{2})[-/](0[1-9]|1[0-2])[-/](0[1-9]|[12]\d|3[01])\b/);
  if (iso) return Number(iso[1]);
  const dmy = src.match(/\b(0?[1-9]|[12]\d|3[01])\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[\s,]+(20\d{2})\b/i);
  if (dmy) return Number(dmy[3]);
  const anyYr = src.match(/\b(20[1-3]\d)\b/);
  return anyYr ? Number(anyYr[1]) : new Date().getFullYear();
}

function parseLeadingDate(line, defaultYear) {
  const s = line.trimStart();
  // YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(20\d{2})[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])(?=\s|$)/);
  if (m) return { date: `${m[1]}-${pad2(m[2])}-${pad2(m[3])}`, rest: s.slice(m[0].length) };

  // DD/MM/YYYY or DD-MM-YYYY
  m = s.match(/^(0?[1-9]|[12]\d|3[01])[/-](0?[1-9]|1[0-2])[/-](20\d{2})(?=\s|$)/);
  if (m) return { date: `${m[3]}-${pad2(m[2])}-${pad2(m[1])}`, rest: s.slice(m[0].length) };

  // DD MMM YYYY (e.g. 02 Apr 2025 or 2 APR 2025)
  m = s.match(/^(0?[1-9]|[12]\d|3[01])[\s-]+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[\s,-]+(20\d{2})(?=\s|$)/i);
  if (m) {
    const mon = MONTHS[m[2].toLowerCase().slice(0, 3)];
    return { date: `${m[3]}-${pad2(mon)}-${pad2(m[1])}`, rest: s.slice(m[0].length) };
  }

  // DD MMM (HSBC HK / Hang Seng style: "02 Apr   TRANSFER ...")
  m = s.match(/^(0?[1-9]|[12]\d|3[01])[\s-]+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*(?=\s|$)/i);
  if (m) {
    const mon = MONTHS[m[2].toLowerCase().slice(0, 3)];
    return { date: `${defaultYear}-${pad2(mon)}-${pad2(m[1])}`, rest: s.slice(m[0].length) };
  }

  // DD/MM (without year)
  m = s.match(/^(0?[1-9]|[12]\d|3[01])\/(0?[1-9]|1[0-2])(?=\s{2,})/);
  if (m) return { date: `${defaultYear}-${pad2(m[2])}-${pad2(m[1])}`, rest: s.slice(m[0].length) };

  return null;
}

function detectBankMetadata(text, filename = "") {
  const sample = `${filename}\n${text.slice(0, 4000)}`;
  let bank_name = "";
  if (/HSBC|Hongkong and Shanghai Banking|滙豐/i.test(sample)) bank_name = "HSBC HK";
  else if (/Hang Seng|恒生/i.test(sample)) bank_name = "Hang Seng Bank";
  else if (/Bank of China|BOCHK|中銀香港/i.test(sample)) bank_name = "Bank of China (HK)";
  else if (/Standard Chartered|渣打/i.test(sample)) bank_name = "Standard Chartered HK";
  else if (/DBS Bank|星展/i.test(sample)) bank_name = "DBS HK";
  else if (/Bank of East Asia|BEA|東亞銀行/i.test(sample)) bank_name = "BEA";
  else if (/Airwallex/i.test(sample)) bank_name = "Airwallex";

  let currency = "HKD";
  const curMatch = sample.match(/\b(HKD|USD|CNY|RMB|GBP|EUR|AUD|SGD)\b/);
  if (curMatch) currency = curMatch[1] === "RMB" ? "CNY" : curMatch[1];

  const acctMatch = sample.match(/(?:Account\s*(?:Number|No\.?)|賬戶號碼|戶口號碼)[\s:]*([0-9]{3}-[0-9]{6}-[0-9]{3}|[0-9-]{8,22})/i);
  const account_number = acctMatch ? acctMatch[1] : "";

  const periodMatch = sample.match(/(\d{1,2}\s+[A-Za-z]{3,9}\s+20\d{2}\s*(?:to|-|–)\s*\d{1,2}\s+[A-Za-z]{3,9}\s+20\d{2}|20\d{2}[-/]\d{2}[-/]\d{2}\s*(?:to|-|–)\s*20\d{2}[-/]\d{2}[-/]\d{2})/i);
  const period = periodMatch ? periodMatch[1].replace(/\s+/g, " ").trim() : "";

  return { bank_name, currency, account_number, period };
}

// Extract trailing money tokens with their column index from a line
function extractTrailingAmounts(rest) {
  // Match amounts with decimal point (e.g. 1,234.56 or (1,234.56) or 1,234.56CR / 1,234.56-)
  const re = /(?:\([\d,]+\.\d{2}\)|-?[\d,]+\.\d{2}(?:\s?(?:CR|DR|-))?)/gi;
  const matches = [];
  let m;
  while ((m = re.exec(rest)) !== null) {
    const val = parseMoney(m[0]);
    if (val !== null) {
      matches.push({ raw: m[0], val, index: m.index, end: m.index + m[0].length });
    }
  }
  return matches;
}

const CREDIT_HINT_RE = /\b(DEPOSIT|CREDIT|CR\b|RECEIPT|RECEIVED|FPS\s*IN|CHATS\s*IN|INWARD|INTEREST\s*PAID|REFUND|SETTLEMENT|SALES|PAYME\s*IN|存入|收款|利息)\b/i;
const DEBIT_HINT_RE = /\b(WITHDRAWAL|DEBIT|DR\b|PAYMENT|PAID|FPS\s*OUT|CHATS\s*OUT|OUTWARD|FEE|CHARGE|AUTOPAY|DIRECT\s*DEBIT|CHEQUE|CHQ|MPF|RENT|SALARY|PAYROLL|LOAN\s*REPAYMENT|提取|付款|手續費|自動轉賬)\b/i;
const BF_RE = /\b(B\/F|BALANCE\s+BROUGHT\s+FORWARD|OPENING\s+BALANCE|PREVIOUS\s+BALANCE|承上結餘|上期結餘)\b/i;
const CF_RE = /\b(C\/F|BALANCE\s+CARRIED\s+FORWARD|CLOSING\s+BALANCE|ENDING\s+BALANCE|結轉結餘|本期結餘)\b/i;
const SKIP_LINE_RE = /^(?:---\s*Page|Page\s+\d+|Statement\s+Date|Account\s+Summary|Date\s+Description|日期\s+摘要|Total\s+Deposits|Total\s+Withdrawals)/i;

export function parseBankStatementText(text, filename = "") {
  const rawText = String(text || "");
  const defaultYear = detectDefaultYear(rawText, filename);
  const meta = detectBankMetadata(rawText, filename);
  const rawLines = rawText.split(/\r?\n/);

  let opening_balance = null;
  let closing_balance = null;
  let runningBalance = null;
  const parsed = [];
  const warnings = [];

  // Track column positions of Deposit/Credit vs Withdrawal/Debit headers when present
  let debitCol = null;
  let creditCol = null;

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Detect table header column positions
    if (/(withdrawal|debit|paid out|money out|提取)/i.test(line) && /(deposit|credit|paid in|money in|存入)/i.test(line)) {
      const dm = line.match(/(withdrawal|debit|paid out|money out|提取)/i);
      const cm = line.match(/(deposit|credit|paid in|money in|存入)/i);
      if (dm) debitCol = dm.index;
      if (cm) creditCol = cm.index;
      continue;
    }

    if (SKIP_LINE_RE.test(trimmed)) continue;

    // Check Opening / Closing balance markers
    const amountsAll = extractTrailingAmounts(line);
    if (BF_RE.test(trimmed) && amountsAll.length) {
      opening_balance = amountsAll[amountsAll.length - 1].val;
      runningBalance = opening_balance;
      continue;
    }
    if (CF_RE.test(trimmed) && amountsAll.length) {
      closing_balance = amountsAll[amountsAll.length - 1].val;
      continue;
    }

    const lead = parseLeadingDate(line, defaultYear);
    if (!lead) {
      // Append continuation description to previous transaction if it has no amounts and looks like memo text
      if (parsed.length && !amountsAll.length && trimmed.length <= 120 && !/^[-=_*]{4,}$/.test(trimmed)) {
        const prev = parsed[parsed.length - 1];
        if ((prev.description || "").length < 180) {
          prev.description = `${prev.description} ${trimmed}`.trim();
        }
      }
      continue;
    }

    const amts = extractTrailingAmounts(lead.rest);
    if (!amts.length) continue;

    // Description is the text before the first trailing amount token
    const firstAmtIdx = amts[0].index;
    const descRaw = lead.rest.slice(0, firstAmtIdx).replace(/\s+/g, " ").trim();
    if (!descRaw && amts.length < 2) continue;

    // Check if the dated line itself is B/F or C/F
    if (BF_RE.test(descRaw)) {
      opening_balance = amts[amts.length - 1].val;
      runningBalance = opening_balance;
      continue;
    }
    if (CF_RE.test(descRaw)) {
      closing_balance = amts[amts.length - 1].val;
      continue;
    }

    let money_in = 0;
    let money_out = 0;
    let lineBalance = null;

    if (amts.length >= 2) {
      // Last token is usually running balance; token before it is the transaction amount
      const candidateBal = amts[amts.length - 1].val;
      const txnAmt = amts[amts.length - 2];
      const absAmt = Math.abs(txnAmt.val);

      if (runningBalance !== null) {
        const diffIn = Math.abs(round2(runningBalance + absAmt - candidateBal));
        const diffOut = Math.abs(round2(runningBalance - absAmt - candidateBal));
        if (diffIn < 0.02 && diffIn <= diffOut) {
          money_in = absAmt;
          lineBalance = candidateBal;
          runningBalance = candidateBal;
        } else if (diffOut < 0.02) {
          money_out = absAmt;
          lineBalance = candidateBal;
          runningBalance = candidateBal;
        }
      }

      if (!money_in && !money_out) {
        lineBalance = candidateBal;
        const absCol = line.length - lead.rest.length + txnAmt.index;
        if (debitCol !== null && creditCol !== null) {
          if (Math.abs(absCol - creditCol) < Math.abs(absCol - debitCol)) money_in = absAmt;
          else money_out = absAmt;
        } else if (txnAmt.val < 0 || DEBIT_HINT_RE.test(descRaw)) {
          money_out = absAmt;
        } else if (CREDIT_HINT_RE.test(descRaw)) {
          money_in = absAmt;
        } else {
          // Default to money_out when ambiguous and flag warning
          money_out = absAmt;
          warnings.push(`Row ${lead.date} "${descRaw.slice(0, 40)}": direction inferred as Money Out — please verify.`);
        }
        runningBalance = candidateBal;
      }
    } else {
      // Single amount on the line (no running balance column)
      const txnAmt = amts[0];
      const absAmt = Math.abs(txnAmt.val);
      const absCol = line.length - lead.rest.length + txnAmt.index;
      if (txnAmt.val < 0) {
        money_out = absAmt;
      } else if (debitCol !== null && creditCol !== null) {
        if (Math.abs(absCol - creditCol) < Math.abs(absCol - debitCol)) money_in = absAmt;
        else money_out = absAmt;
      } else if (CREDIT_HINT_RE.test(descRaw) && !DEBIT_HINT_RE.test(descRaw)) {
        money_in = absAmt;
      } else if (DEBIT_HINT_RE.test(descRaw)) {
        money_out = absAmt;
      } else {
        money_out = absAmt;
        warnings.push(`Row ${lead.date} "${descRaw.slice(0, 40)}": single amount direction inferred — please verify.`);
      }
      if (runningBalance !== null) {
        runningBalance = round2(runningBalance + money_in - money_out);
      }
    }

    if (money_in === 0 && money_out === 0) continue;

    // Extract optional reference (e.g. CHQ 123456, REF ABC123, FPS12345)
    const refMatch = descRaw.match(/\b(?:REF|CHQ|CHEQUE|FPS|TT|TXN)[:#\s-]*([A-Z0-9-]{4,20})\b/i);
    parsed.push({
      date: lead.date,
      description: descRaw || "Bank transaction",
      reference: refMatch ? refMatch[1] : "",
      money_in: money_in ? round2(money_in) : 0,
      money_out: money_out ? round2(money_out) : 0,
      balance: lineBalance,
    });
  }

  // If closing balance wasn't explicitly labeled C/F, use the last line's running balance if available
  if (closing_balance === null && parsed.length && parsed[parsed.length - 1].balance !== null) {
    closing_balance = parsed[parsed.length - 1].balance;
  }

  const total_in = round2(parsed.reduce((s, r) => s + (r.money_in || 0), 0));
  const total_out = round2(parsed.reduce((s, r) => s + (r.money_out || 0), 0));
  const computed_closing = opening_balance !== null ? round2(opening_balance + total_in - total_out) : null;
  const variance = (opening_balance !== null && closing_balance !== null)
    ? round2(closing_balance - computed_closing)
    : null;
  const balanced = variance !== null ? Math.abs(variance) < 0.01 : null;

  if (opening_balance === null) warnings.push("Opening balance (B/F) not detected automatically; please cross-check totals.");
  if (balanced === false) warnings.push(`Balance check mismatch: Opening (${opening_balance}) + In (${total_in}) - Out (${total_out}) = ${computed_closing}, but Closing = ${closing_balance} (Variance ${variance}).`);
  if (!parsed.length) warnings.push("No dated transaction rows were detected in this PDF. Try AI Analysis or paste statement rows manually.");

  return {
    ...meta,
    opening_balance,
    closing_balance,
    total_in,
    total_out,
    computed_closing,
    variance,
    balanced,
    warnings,
    lines: parsed,
  };
}
