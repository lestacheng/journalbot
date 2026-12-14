// Server-side Hong Kong & generic Bank Statement PDF text parser with
// multi-sub-account section support (e.g. HSBC Business Direct Current + Savings)
// and per-section Opening + Total In - Total Out == Closing verification.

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

function detectStatementDate(text, filename = "") {
  const head = text.slice(0, 3500);
  // 1. Standalone statement date line (HSBC / Hang Seng / BOCHK: "9 February 2024" or "31 Mar 2025")
  const standalone = head.match(/^\s*(0?[1-9]|[12]\d|3[01])\s+(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(20\d{2})\s*$/im);
  if (standalone) {
    return { year: Number(standalone[3]), month: MONTHS[standalone[2].toLowerCase().slice(0, 3)] || 12 };
  }
  // 2. Explicit Statement Date / Period label
  const labeled = head.match(/(?:statement\s*(?:date|period)|結單日期|結單期間)[^\n]{0,40}\b(20\d{2})\b/i);
  if (labeled) return { year: Number(labeled[1]), month: 12 };
  // 3. Filename year (e.g. 2024-2.pdf, HSBC_202504.pdf)
  const fnYr = String(filename || "").match(/\b(20[1-3]\d)\b/);
  if (fnYr) {
    const fnMo = String(filename || "").match(/20[1-3]\d[-_](0?[1-9]|1[0-2])\b/);
    return { year: Number(fnYr[1]), month: fnMo ? Number(fnMo[1]) : 12 };
  }
  // 4. Period range "to DD MMM YYYY"
  const rangeTo = head.match(/(?:to|-|–)\s*(0?[1-9]|[12]\d|3[01])\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+(20\d{2})\b/i);
  if (rangeTo) return { year: Number(rangeTo[3]), month: MONTHS[rangeTo[2].toLowerCase().slice(0, 3)] || 12 };
  const iso = head.match(/\b(20\d{2})[-/](0[1-9]|1[0-2])[-/](0[1-9]|[12]\d|3[01])\b/);
  if (iso) return { year: Number(iso[1]), month: Number(iso[2]) };
  const anyYr = head.match(/\b(20[1-3]\d)\b/);
  return { year: anyYr ? Number(anyYr[1]) : new Date().getFullYear(), month: 12 };
}

function resolveYearForMonth(mon, stmtDate) {
  // Handle year rollover: e.g. statement date is 9 Jan 2024, transaction is in Dec -> 2023
  if (stmtDate.month <= 2 && mon >= 11) return stmtDate.year - 1;
  return stmtDate.year;
}

function parseLeadingDate(line, stmtDate) {
  const s = line.trimStart();
  // YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(20\d{2})[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])(?=\s|$)/);
  if (m) return { date: `${m[1]}-${pad2(m[2])}-${pad2(m[3])}`, rest: s.slice(m[0].length) };

  // DD/MM/YYYY or DD-MM-YYYY
  m = s.match(/^(0?[1-9]|[12]\d|3[01])[/-](0?[1-9]|1[0-2])[/-](20\d{2})(?=\s|$)/);
  if (m) return { date: `${m[3]}-${pad2(m[2])}-${pad2(m[1])}`, rest: s.slice(m[0].length) };

  // DD MMM YYYY (e.g. 02 Apr 2025)
  m = s.match(/^(0?[1-9]|[12]\d|3[01])[\s-]+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[\s,-]+(20\d{2})(?=\s|$)/i);
  if (m) {
    const mon = MONTHS[m[2].toLowerCase().slice(0, 3)];
    return { date: `${m[3]}-${pad2(mon)}-${pad2(m[1])}`, rest: s.slice(m[0].length) };
  }

  // DD MMM (HSBC HK / Hang Seng style: "15 Jan   CHEQUE 409130 ...")
  m = s.match(/^(0?[1-9]|[12]\d|3[01])[\s-]+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*(?=\s{2,}|\t|$)/i);
  if (m) {
    const mon = MONTHS[m[2].toLowerCase().slice(0, 3)];
    const yr = resolveYearForMonth(mon, stmtDate);
    return { date: `${yr}-${pad2(mon)}-${pad2(m[1])}`, rest: s.slice(m[0].length) };
  }

  // DD/MM (without year)
  m = s.match(/^(0?[1-9]|[12]\d|3[01])\/(0?[1-9]|1[0-2])(?=\s{2,})/);
  if (m) {
    const mon = Number(m[2]);
    const yr = resolveYearForMonth(mon, stmtDate);
    return { date: `${yr}-${pad2(mon)}-${pad2(m[1])}`, rest: s.slice(m[0].length) };
  }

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

  const acctMatch = sample.match(/(?:Account\s*(?:Number|No\.?)|Number|賬戶號碼|戶口號碼)[\s:]*([0-9]{3}-[0-9]{6}-[0-9]{3}|[0-9-]{8,22})/i);
  const account_number = acctMatch ? acctMatch[1] : "";

  const periodMatch = sample.match(/(\d{1,2}\s+[A-Za-z]{3,9}\s+20\d{2}\s*(?:to|-|–)\s*\d{1,2}\s+[A-Za-z]{3,9}\s+20\d{2}|20\d{2}[-/]\d{2}[-/]\d{2}\s*(?:to|-|–)\s*20\d{2}[-/]\d{2}[-/]\d{2})/i);
  const period = periodMatch ? periodMatch[1].replace(/\s+/g, " ").trim() : "";

  return { bank_name, currency, account_number, period };
}

function extractTrailingAmounts(rest) {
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

const CREDIT_HINT_RE = /\b(DEPOSIT|CREDIT|CR\b|RECEIPT|RECEIVED|FPS\s*IN|CHATS\s*IN|INWARD|INTEREST\s*PAID|CREDIT\s*INTEREST|REFUND|SETTLEMENT|SALES|PAYME\s*IN|存入|收款|利息)\b/i;
const DEBIT_HINT_RE = /\b(WITHDRAWAL|DEBIT|DR\b|PAYMENT|PAID|FPS\s*OUT|CHATS\s*OUT|OUTWARD|FEE|CHARGE|AUTOPAY|DIRECT\s*DEBIT|CHEQUE|CHQ|MPF|RENT|SALARY|PAYROLL|LOAN\s*REPAYMENT|提取|付款|手續費|自動轉賬)\b/i;
const BF_RE = /\b(B\/F(?:\s+BALANCE)?|BALANCE\s+BROUGHT\s+FORWARD|OPENING\s+BALANCE|PREVIOUS\s+BALANCE|承上結餘|上期結餘)\b/i;
const CF_RE = /\b(C\/F(?:\s+BALANCE)?|BALANCE\s+CARRIED\s+FORWARD|CLOSING\s+BALANCE|ENDING\s+BALANCE|結轉結餘|本期結餘)\b/i;
const STOP_SECTION_RE = /^(?:Total\s+No\.?\s+of|Total\s+Deposit|Total\s+Withdrawal|Special\s+Privileges|Important\s+Notice|The\s+Hongkong\s+and\s+Shanghai|Thank\s+you\s+for|Notes?:|Remarks?:|---\s*Page|Page\s+\d+|Statement\s+Date|Account\s+Summary|Portfolio\s+Summary)/i;

function makeSection(name, currency) {
  return {
    name: name || "Main Account",
    currency: currency || "HKD",
    opening_balance: null,
    closing_balance: null,
    runningBalance: null,
    debitCol: null,
    creditCol: null,
    lastDate: null,
    lines: [],
    warnings: [],
    closed: false,
  };
}

function finalizeSection(sec) {
  if (sec.closing_balance === null && sec.lines.length && sec.lines[sec.lines.length - 1].balance !== null) {
    sec.closing_balance = sec.lines[sec.lines.length - 1].balance;
  } else if (sec.closing_balance === null && sec.opening_balance !== null && !sec.lines.length) {
    sec.closing_balance = sec.opening_balance;
  }
  const total_in = round2(sec.lines.reduce((s, r) => s + (r.money_in || 0), 0));
  const total_out = round2(sec.lines.reduce((s, r) => s + (r.money_out || 0), 0));
  const computed_closing = sec.opening_balance !== null ? round2(sec.opening_balance + total_in - total_out) : null;
  const variance = (sec.opening_balance !== null && sec.closing_balance !== null)
    ? round2(sec.closing_balance - computed_closing)
    : null;
  const balanced = variance !== null ? Math.abs(variance) < 0.01 : null;
  return {
    name: sec.name,
    currency: sec.currency,
    opening_balance: sec.opening_balance,
    closing_balance: sec.closing_balance,
    total_in,
    total_out,
    computed_closing,
    variance,
    balanced,
    warnings: sec.warnings,
    lines: sec.lines,
  };
}

export function parseBankStatementText(text, filename = "") {
  const rawText = String(text || "");
  const stmtDate = detectStatementDate(rawText, filename);
  const meta = detectBankMetadata(rawText, filename);
  const rawLines = rawText.split(/\r?\n/);

  const sections = [];
  let current = null;
  let lastHeading = "";
  let pendingTxn = null; // Holds multi-line transaction whose date is on line 1 and amounts on line 2

  const ensureSection = () => {
    if (!current) {
      const curMatch = lastHeading.match(/\b(HKD|USD|CNY|RMB|GBP|EUR|AUD|SGD)\b/);
      const secCur = curMatch ? (curMatch[1] === "RMB" ? "CNY" : curMatch[1]) : meta.currency;
      current = makeSection(lastHeading || "Main Account", secCur);
      sections.push(current);
    }
    return current;
  };

  const emitTransaction = (sec, date, descRaw, amts, line, restOffset) => {
    let money_in = 0;
    let money_out = 0;
    let lineBalance = null;

    if (amts.length >= 2) {
      const candidateBal = amts[amts.length - 1].val;
      const txnAmt = amts[amts.length - 2];
      const absAmt = Math.abs(txnAmt.val);

      if (sec.runningBalance !== null) {
        const diffIn = Math.abs(round2(sec.runningBalance + absAmt - candidateBal));
        const diffOut = Math.abs(round2(sec.runningBalance - absAmt - candidateBal));
        if (diffIn < 0.02 && diffIn <= diffOut) {
          money_in = absAmt;
          lineBalance = candidateBal;
          sec.runningBalance = candidateBal;
        } else if (diffOut < 0.02) {
          money_out = absAmt;
          lineBalance = candidateBal;
          sec.runningBalance = candidateBal;
        }
      }

      if (!money_in && !money_out) {
        lineBalance = candidateBal;
        const absCol = restOffset + txnAmt.index + txnAmt.raw.length;
        if (sec.debitCol !== null && sec.creditCol !== null) {
          if (Math.abs(absCol - sec.creditCol) < Math.abs(absCol - sec.debitCol)) money_in = absAmt;
          else money_out = absAmt;
        } else if (txnAmt.val < 0 || DEBIT_HINT_RE.test(descRaw)) {
          money_out = absAmt;
        } else if (CREDIT_HINT_RE.test(descRaw)) {
          money_in = absAmt;
        } else {
          money_out = absAmt;
          sec.warnings.push(`Row ${date} "${descRaw.slice(0, 40)}": direction inferred as Money Out — please verify.`);
        }
        sec.runningBalance = candidateBal;
      }
    } else {
      const txnAmt = amts[0];
      const absAmt = Math.abs(txnAmt.val);
      const absCol = restOffset + txnAmt.index + txnAmt.raw.length;
      if (txnAmt.val < 0) {
        money_out = absAmt;
      } else if (sec.debitCol !== null && sec.creditCol !== null) {
        if (Math.abs(absCol - sec.creditCol) < Math.abs(absCol - sec.debitCol)) money_in = absAmt;
        else money_out = absAmt;
      } else if (CREDIT_HINT_RE.test(descRaw) && !DEBIT_HINT_RE.test(descRaw)) {
        money_in = absAmt;
      } else if (DEBIT_HINT_RE.test(descRaw)) {
        money_out = absAmt;
      } else {
        money_out = absAmt;
        sec.warnings.push(`Row ${date} "${descRaw.slice(0, 40)}": single amount direction inferred — please verify.`);
      }
      if (sec.runningBalance !== null) {
        sec.runningBalance = round2(sec.runningBalance + money_in - money_out);
      }
    }

    if (money_in === 0 && money_out === 0) return;

    const refMatch = descRaw.match(/\b(?:REF|CHQ|CHEQUE|FPS|TT|TXN)[:#\s-]*([A-Z0-9-]{4,20})\b/i);
    sec.lines.push({
      date,
      description: descRaw || "Bank transaction",
      reference: refMatch ? refMatch[1] : "",
      money_in: money_in ? round2(money_in) : 0,
      money_out: money_out ? round2(money_out) : 0,
      balance: lineBalance,
      sub_account: sec.name,
    });
  };

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      if (current && current.lines.length && !pendingTxn) {
        // Blank line ends continuation text for the last transaction
      }
      continue;
    }

    // Detect table header ("Date   Transaction Details   Deposit   Withdrawal   Balance") -> starts a new sub-account section!
    if (/(withdrawal|debit|paid out|money out|提取)/i.test(line) && /(deposit|credit|paid in|money in|存入)/i.test(line)) {
      pendingTxn = null;
      const curMatch = lastHeading.match(/\b(HKD|USD|CNY|RMB|GBP|EUR|AUD|SGD)\b/);
      const secCur = curMatch ? (curMatch[1] === "RMB" ? "CNY" : curMatch[1]) : meta.currency;
      const secName = lastHeading || `Account ${sections.length + 1}`;
      current = makeSection(secName, secCur);
      const dm = line.match(/(withdrawal|debit|paid out|money out|提取)/i);
      const cm = line.match(/(deposit|credit|paid in|money in|存入)/i);
      if (dm) current.debitCol = dm.index + dm[0].length;
      if (cm) current.creditCol = cm.index + cm[0].length;
      sections.push(current);
      continue;
    }

    // Detect section footer / disclaimer -> close current section so prose never leaks into last transaction
    if (STOP_SECTION_RE.test(trimmed)) {
      pendingTxn = null;
      if (current && (current.lines.length || current.opening_balance !== null)) {
        current.closed = true;
      }
      continue;
    }

    const amountsAll = extractTrailingAmounts(line);

    // Remember potential sub-account heading lines (e.g. "HSBC Business Direct HKD Current")
    if (!amountsAll.length && trimmed.length >= 4 && trimmed.length <= 70 && !parseLeadingDate(line, stmtDate)) {
      if (/(current|savings|checking|cheque|deposit|business|integrated|account|往來|儲蓄|戶口)/i.test(trimmed)) {
        lastHeading = trimmed;
      }
    }

    // Ignore lines after a section closed until a new header/date starts
    if (current && current.closed && !parseLeadingDate(line, stmtDate) && !BF_RE.test(trimmed) && !CF_RE.test(trimmed)) {
      continue;
    }

    // Standalone B/F or C/F lines
    if (BF_RE.test(trimmed) && amountsAll.length) {
      pendingTxn = null;
      const sec = (current && !current.closed && current.opening_balance === null && !current.lines.length)
        ? current
        : (() => {
            const curMatch = lastHeading.match(/\b(HKD|USD|CNY|RMB|GBP|EUR|AUD|SGD)\b/);
            const secCur = curMatch ? (curMatch[1] === "RMB" ? "CNY" : curMatch[1]) : meta.currency;
            current = makeSection(lastHeading || `Account ${sections.length + 1}`, secCur);
            sections.push(current);
            return current;
          })();
      sec.opening_balance = amountsAll[amountsAll.length - 1].val;
      sec.runningBalance = sec.opening_balance;
      continue;
    }
    if (CF_RE.test(trimmed) && amountsAll.length) {
      pendingTxn = null;
      const sec = ensureSection();
      sec.closing_balance = amountsAll[amountsAll.length - 1].val;
      sec.closed = true;
      continue;
    }

    const lead = parseLeadingDate(line, stmtDate);
    if (!lead) {
      // Case A: Continuation of a multi-line transaction whose date was on the previous line (HSBC style!)
      if (pendingTxn) {
        const sec = ensureSection();
        if (amountsAll.length) {
          const extraDesc = line.slice(0, amountsAll[0].index).replace(/\s+/g, " ").trim();
          const fullDesc = `${pendingTxn.description} ${extraDesc}`.replace(/\s+/g, " ").trim();
          emitTransaction(sec, pendingTxn.date, fullDesc, amountsAll, line, 0);
          pendingTxn = null;
        } else if (trimmed.length <= 100 && !/^[-=_*]{4,}$/.test(trimmed)) {
          pendingTxn.description = `${pendingTxn.description} ${trimmed}`.trim();
        }
        continue;
      }
      // Case B: Same-date additional transaction without repeated date prefix (HSBC Business Direct style!)
      if (current && !current.closed && current.lastDate && (current.opening_balance !== null || current.debitCol !== null || current.creditCol !== null)) {
        if (amountsAll.length) {
          const descSameDate = line.slice(0, amountsAll[0].index).replace(/\s+/g, " ").trim();
          if (descSameDate && !BF_RE.test(descSameDate) && !CF_RE.test(descSameDate) && !STOP_SECTION_RE.test(descSameDate)) {
            emitTransaction(current, current.lastDate, descSameDate, amountsAll, line, 0);
            continue;
          }
        } else if (trimmed.length <= 90 && !/^[-=_*]{4,}$/.test(trimmed) && !/(current|savings|account|special privileges)/i.test(trimmed)) {
          // Look ahead 1–2 lines: if an upcoming undated line has amounts before the next dated/stop line,
          // this line starts a NEW multi-line transaction on the SAME date (e.g. "004484301924165" -> "LOAN INTEREST 12,932.89")!
          let startsNewSameDateTxn = false;
          for (let j = i + 1; j <= Math.min(i + 2, rawLines.length - 1); j++) {
            const nxt = rawLines[j];
            const nxtTrim = nxt.trim();
            if (!nxtTrim) continue;
            if (STOP_SECTION_RE.test(nxtTrim) || parseLeadingDate(nxt, stmtDate)) break;
            if (extractTrailingAmounts(nxt).length) {
              startsNewSameDateTxn = true;
              break;
            }
          }
          if (startsNewSameDateTxn) {
            pendingTxn = { date: current.lastDate, description: trimmed };
            continue;
          }
          // Otherwise append as continuation memo for the previous completed transaction
          if (current.lines.length) {
            const prev = current.lines[current.lines.length - 1];
            if ((prev.description || "").length < 160) {
              prev.description = `${prev.description} ${trimmed}`.trim();
            }
          }
        }
      }
      continue;
    }

    // Dated line!
    pendingTxn = null;
    const sec = ensureSection();
    if (sec.closed) {
      // A new dated line after a closed section starts a new section
      const curMatch = lastHeading.match(/\b(HKD|USD|CNY|RMB|GBP|EUR|AUD|SGD)\b/);
      const secCur = curMatch ? (curMatch[1] === "RMB" ? "CNY" : curMatch[1]) : meta.currency;
      current = makeSection(lastHeading || `Account ${sections.length + 1}`, secCur);
      sections.push(current);
    }
    const activeSec = current;
    activeSec.lastDate = lead.date;

    const amts = extractTrailingAmounts(lead.rest);
    if (!amts.length) {
      // Multi-line transaction: date + first description line here, amounts on the next line!
      const descOnly = lead.rest.replace(/\s+/g, " ").trim();
      if (descOnly && !BF_RE.test(descOnly) && !CF_RE.test(descOnly)) {
        pendingTxn = { date: lead.date, description: descOnly };
      }
      continue;
    }

    const firstAmtIdx = amts[0].index;
    const descRaw = lead.rest.slice(0, firstAmtIdx).replace(/\s+/g, " ").trim();
    if (!descRaw && amts.length < 2) continue;

    if (BF_RE.test(descRaw)) {
      activeSec.opening_balance = amts[amts.length - 1].val;
      activeSec.runningBalance = activeSec.opening_balance;
      continue;
    }
    if (CF_RE.test(descRaw)) {
      activeSec.closing_balance = amts[amts.length - 1].val;
      activeSec.closed = true;
      continue;
    }

    const restOffset = line.length - lead.rest.length;
    emitTransaction(activeSec, lead.date, descRaw, amts, line, restOffset);
  }

  const finalSections = sections
    .filter((s) => s.lines.length > 0 || s.opening_balance !== null || s.closing_balance !== null)
    .map(finalizeSection);

  const allLines = finalSections.flatMap((s) => s.lines);
  const allWarnings = finalSections.flatMap((s) => s.warnings);

  const hasAllOpen = finalSections.length > 0 && finalSections.every((s) => s.opening_balance !== null);
  const hasAllClose = finalSections.length > 0 && finalSections.every((s) => s.closing_balance !== null);
  const opening_balance = hasAllOpen ? round2(finalSections.reduce((s, x) => s + x.opening_balance, 0)) : null;
  const closing_balance = hasAllClose ? round2(finalSections.reduce((s, x) => s + x.closing_balance, 0)) : null;
  const total_in = round2(allLines.reduce((s, r) => s + (r.money_in || 0), 0));
  const total_out = round2(allLines.reduce((s, r) => s + (r.money_out || 0), 0));
  const computed_closing = opening_balance !== null ? round2(opening_balance + total_in - total_out) : null;
  const variance = (opening_balance !== null && closing_balance !== null) ? round2(closing_balance - computed_closing) : null;
  const balanced = variance !== null ? Math.abs(variance) < 0.01 : null;

  if (opening_balance === null) allWarnings.push("Opening balance (B/F) not detected automatically; please cross-check totals.");
  if (balanced === false) allWarnings.push(`Balance check mismatch: Opening (${opening_balance}) + In (${total_in}) - Out (${total_out}) = ${computed_closing}, but Closing = ${closing_balance} (Variance ${variance}).`);
  if (!allLines.length) allWarnings.push("No dated transaction rows were detected in this PDF. Try AI Analysis or paste statement rows manually.");

  return {
    ...meta,
    opening_balance,
    closing_balance,
    total_in,
    total_out,
    computed_closing,
    variance,
    balanced,
    warnings: allWarnings,
    sections: finalSections,
    lines: allLines,
  };
}
