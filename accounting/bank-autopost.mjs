// Stage 2 (Track B): Bulk Bank-Statement Auto-Bookkeeping Engine
// Priority: 1. Client Bank Rules -> 2. Client HK Vendor Dictionary & Built-in HK Bank Heuristics ->
// 3. HK CPA SOP Practical Fallback (Unknown In -> Revenue [待核實], Unknown Out -> General Expense [待核實]).
import { fromCents } from "./ledger.js";

const BUILTIN_HK_PATTERNS = [
  { re: /\b(cr\s+to\s+\d{3}-\d{6}-\d{3}|from\s+\d{3}-\d{6}-\d{3}|internal\s*transfer|inter-?account\s*transfer)\b|內部轉賬/i, dir: "both", preferred: ["1010", "1020"], label: "Internal bank transfer" },
  { re: /\b(loan\s*repayment|principal\s*repayment)\b|償還貸款/i, dir: "out", preferred: ["2400", "2200", "2000"], label: "Bank loan repayment" },
  { re: /\b(bank\s*charge|service\s*fee|monthly\s*fee|account\s*fee|handling\s*fee|remittance\s*fee|autopay\s*fee|cheque\s*book|sc\s*fee|loan\s*interest|finance\s*charge|overdraft\s*interest)\b|手續費|月費|銀行收費|貸款利息/i, dir: "out", preferred: ["5500", "5300"], label: "Bank charges & loan interest" },
  { re: /\b(credit\s*interest|interest\s*paid|deposit\s*interest|savings\s*interest)\b|存款利息|銀行利息/i, dir: "in", preferred: ["4900", "4000"], label: "Bank interest [TAX_EXEMPT]", taxTag: "[TAX_EXEMPT]" },
  { re: /\b(mpf|aia\s*mpf|manulife\s*mpf|sun\s*life|bct\s*mpf|hsbc\s*mpf)\b|強積金/i, dir: "out", preferred: ["5010", "5000", "5300"], label: "MPF contributions" },
  { re: /\b(salary|salaries|payroll|wages|staff\s*pay)\b|薪金|工資|出糧/i, dir: "out", preferred: ["5000", "5300"], label: "Salaries & wages" },
  { re: /\b(rent|rental|management\s*fee|property\s*mgmt)\b|租金|管理費/i, dir: "out", preferred: ["5100", "5300"], label: "Rent & management fee" },
  { re: /\b(clp|hk\s*electric|towngas|water\s*supplies|hkt|pccw|hkbn|smartone|china\s*mobile|three\s*hk)\b|中電|港燈|煤氣|水務署/i, dir: "out", preferred: ["5200", "5300"], label: "Utilities & telecom" },
  { re: /\b(inland\s*revenue|ird|stamp\s*duty|business\s*reg)\b|稅務局|商業登記/i, dir: "out", preferred: ["2300", "5400", "5300"], label: "IRD / Statutory" },
  { re: /\b(companies\s*registry|audit\s*fee|accounting\s*fee|secretarial\s*fee|legal\s*fee)\b|公司註冊處|審計費|核數費/i, dir: "out", preferred: ["5400", "5300"], label: "Professional fees" },
];

function pickAccount(preferredCodes, accountMap, fallbackCode) {
  for (const code of preferredCodes || []) {
    if (code && accountMap.has(String(code))) return String(code);
  }
  return accountMap.has(String(fallbackCode)) ? String(fallbackCode) : [...accountMap.keys()][0] || fallbackCode;
}

/**
 * Pure classifier for a single unmatched bank statement line.
 */
export function classifyBankLine(line, {
  accountMap,
  ruleSuggestion = null,
  vendorDictionary = [],
  relatedParties = [],
  defaultInAccount = "4000",
  defaultOutAccount = "5300",
  largeThreshold = 50000,
}) {
  const isIn = Number(line.money_in || 0) > 0;
  const amount = isIn ? Number(line.money_in) : Number(line.money_out);
  const desc = String(line.description || line.payee || "").trim();
  const ref = String(line.reference || "").trim();
  const haystack = `${desc} ${ref}`.toLowerCase();

  // Check Related-Party Watchlist regardless of rule
  const matchedRelated = (relatedParties || []).find((rp) => rp && haystack.includes(String(rp).trim().toLowerCase()));

  // 1. Existing Bank Rule match
  if (ruleSuggestion && ruleSuggestion.lines && ruleSuggestion.lines.length) {
    const firstAcc = String(ruleSuggestion.lines[0].account || "");
    const account = accountMap.has(firstAcc) ? firstAcc : pickAccount([], accountMap, isIn ? defaultInAccount : defaultOutAccount);
    const needsVerify = Boolean(matchedRelated);
    return {
      statement_line: line.id,
      date: line.date,
      description: desc,
      reference: ref,
      direction: isIn ? "in" : "out",
      amount,
      account,
      account_name: accountMap.get(account)?.name || account,
      source: "bank_rule",
      source_label: ruleSuggestion.rule_name || "Bank rule",
      needs_verify: needsVerify,
      related_party: matchedRelated || "",
      tag: matchedRelated ? `[關聯方: ${matchedRelated}][待核實]` : "",
      memo: matchedRelated ? `[關聯方: ${matchedRelated}][待核實] ${desc}` : `${desc}`,
      discuss_note: matchedRelated ? `[關聯方: ${matchedRelated}][待核實] 請核實與關聯方交易性質` : "",
    };
  }

  // 2. Client Vendor Dictionary (from Audit Rules)
  for (const v of vendorDictionary || []) {
    const kw = String(v?.keyword || "").trim();
    if (!kw) continue;
    if (haystack.includes(kw.toLowerCase())) {
      const account = pickAccount([v.account], accountMap, isIn ? defaultInAccount : defaultOutAccount);
      const needsVerify = Boolean(matchedRelated);
      return {
        statement_line: line.id,
        date: line.date,
        description: desc,
        reference: ref,
        direction: isIn ? "in" : "out",
        amount,
        account,
        account_name: accountMap.get(account)?.name || account,
        source: "vendor_dict",
        source_label: v.label || kw,
        needs_verify: needsVerify,
        related_party: matchedRelated || "",
        tag: matchedRelated ? `[關聯方: ${matchedRelated}][待核實]` : "",
        memo: matchedRelated ? `[關聯方: ${matchedRelated}][待核實] ${desc}` : desc,
        discuss_note: matchedRelated ? `[關聯方: ${matchedRelated}][待核實] 請核實與關聯方交易性質` : "",
      };
    }
  }

  // 3. Built-in HK Bank Heuristics
  for (const pat of BUILTIN_HK_PATTERNS) {
    if (pat.dir !== "both" && (pat.dir === "in") !== isIn) continue;
    if (pat.re.test(haystack)) {
      const account = pickAccount(pat.preferred, accountMap, isIn ? defaultInAccount : defaultOutAccount);
      const tags = [];
      if (pat.taxTag) tags.push(pat.taxTag);
      if (matchedRelated) tags.push(`[關聯方: ${matchedRelated}][待核實]`);
      const prefix = tags.length ? `${tags.join("")} ` : "";
      return {
        statement_line: line.id,
        date: line.date,
        description: desc,
        reference: ref,
        direction: isIn ? "in" : "out",
        amount,
        account,
        account_name: accountMap.get(account)?.name || account,
        source: "hk_heuristic",
        source_label: pat.label,
        needs_verify: Boolean(matchedRelated),
        related_party: matchedRelated || "",
        tag: tags.join(""),
        memo: `${prefix}${desc}`,
        discuss_note: matchedRelated ? `[關聯方: ${matchedRelated}][待核實] 請核實與關聯方交易性質` : "",
      };
    }
  }

  // 4. HK CPA SOP Practical Fallback Rule:
  //    Unknown In -> Default Revenue [待核實]
  //    Unknown Out -> Default General Expense [待核實]
  const fallbackAcc = pickAccount([isIn ? defaultInAccount : defaultOutAccount], accountMap, isIn ? "4000" : "5300");
  const isLarge = amount >= Number(largeThreshold || 50000);
  const tags = ["[待核實]"];
  if (matchedRelated) tags.unshift(`[關聯方: ${matchedRelated}]`);
  if (isLarge) tags.push("[大額未明]");
  const tagStr = tags.join("");
  const noteParts = [tagStr];
  if (matchedRelated) noteParts.push(`涉及關聯方 ${matchedRelated}，請客戶確認是否屬董事往來賬 (DCA) 或公司業務`);
  else if (isIn) noteParts.push("系統按預設規則暫列收入，請客戶提供發票或說明款項性質（如屬股東注資/貸款請告知）");
  else noteParts.push("系統按預設規則暫列一般開支，請客戶補交單據或確認性質（如屬私人開支/押金請告知）");

  return {
    statement_line: line.id,
    date: line.date,
    description: desc,
    reference: ref,
    direction: isIn ? "in" : "out",
    amount,
    account: fallbackAcc,
    account_name: accountMap.get(fallbackAcc)?.name || fallbackAcc,
    source: "sop_fallback",
    source_label: isIn ? "預設收入 [待核實]" : "預設開支 [待核實]",
    needs_verify: true,
    is_large: isLarge,
    related_party: matchedRelated || "",
    tag: tagStr,
    memo: `${tagStr} ${desc || (isIn ? "Bank receipt" : "Bank payment")}`,
    discuss_note: noteParts.join(" "),
  };
}

/**
 * Preview bulk auto-bookkeeping proposals for all unmatched lines of a bank account.
 */
export async function previewBulkBankAutoPost(ledger, bankrec, rulesEngine, {
  clientId,
  bankAccount = "1010",
  from = "",
  to = "",
  defaultInAccount = "4000",
  defaultOutAccount = "5300",
  auditRules = {},
}) {
  const client = await ledger.getClient(clientId);
  const accounts = await ledger.listAccounts(client.id);
  const activeAccounts = accounts.filter((a) => a.active && !a.archived_at);
  const accountMap = new Map(activeAccounts.map((a) => [String(a.code), a]));

  const listed = await bankrec.listStatementLines(client.id, {
    bank_account: bankAccount,
    from: from || undefined,
    to: to || undefined,
    unmatched_only: true,
  });
  const unmatched = (listed.statement_lines || []).filter((s) => !s.matched_to && !s.partly_matched);

  let ruleSuggestions = new Map();
  try {
    const prev = await rulesEngine.preview(client.id, { bank_account: bankAccount });
    for (const s of prev?.suggestions || []) {
      ruleSuggestions.set(Number(s.statement_line), s);
    }
  } catch {}

  const proposals = unmatched.map((line) => classifyBankLine(line, {
    accountMap,
    ruleSuggestion: ruleSuggestions.get(Number(line.id)) || null,
    vendorDictionary: auditRules.vendor_dictionary || [],
    relatedParties: auditRules.related_parties || [],
    defaultInAccount,
    defaultOutAccount,
  }));

  const summary = {
    total_unmatched: proposals.length,
    by_rule_or_vendor: proposals.filter((p) => p.source !== "sop_fallback").length,
    by_sop_fallback: proposals.filter((p) => p.source === "sop_fallback").length,
    needs_verify_count: proposals.filter((p) => p.needs_verify).length,
    related_party_count: proposals.filter((p) => Boolean(p.related_party)).length,
    total_in: Math.round(proposals.filter((p) => p.direction === "in").reduce((s, p) => s + p.amount, 0) * 100) / 100,
    total_out: Math.round(proposals.filter((p) => p.direction === "out").reduce((s, p) => s + p.amount, 0) * 100) / 100,
  };

  return {
    client_id: client.id,
    client_name: client.name,
    currency: client.currency || "HKD",
    bank_account: bankAccount,
    default_in_account: pickAccount([defaultInAccount], accountMap, "4000"),
    default_out_account: pickAccount([defaultOutAccount], accountMap, "5300"),
    accounts: activeAccounts.map((a) => ({ code: a.code, name: a.name, type: a.type })),
    summary,
    proposals,
  };
}

/**
 * Execute bulk auto-bookkeeping for selected statement lines (creates & posts journals,
 * reconciles them 1:1 with the bank lines, and stamps discuss_note on [待核實] lines).
 */
export async function executeBulkBankAutoPost(ledger, bankrec, {
  clientId,
  bankAccount = "1010",
  items = [],
}) {
  const client = await ledger.getClient(clientId);
  const posted = [];
  const skipped = [];

  for (const item of items) {
    const stmtId = Number(item.statement_line);
    const account = String(item.account || "").trim();
    const amount = Number(item.amount || 0);
    if (!stmtId || !account || !(amount > 0)) {
      skipped.push({ statement_line: stmtId, reason: "Missing statement_line, account, or amount" });
      continue;
    }
    try {
      const res = await bankrec.createAndReconcile(client.id, {
        bank_account: bankAccount,
        statement_line: stmtId,
        memo: String(item.memo || item.description || "Bank auto-post").slice(0, 240),
        lines: [{ account, amount, description: String(item.memo || item.description || "").slice(0, 200) }],
        method: item.source === "bank_rule" ? "rule" : "create",
      });
      if (item.discuss_note) {
        await bankrec.setDiscussNote(client.id, {
          bank_account: bankAccount,
          statement_line: stmtId,
          note: String(item.discuss_note).slice(0, 500),
        });
      }
      posted.push({
        statement_line: stmtId,
        journal_entry: res.journal_entry,
        account,
        amount,
        needs_verify: Boolean(item.needs_verify),
      });
    } catch (e) {
      skipped.push({ statement_line: stmtId, reason: e.message || String(e) });
    }
  }

  return {
    ok: true,
    client_id: client.id,
    bank_account: bankAccount,
    posted_count: posted.length,
    flagged_count: posted.filter((p) => p.needs_verify).length,
    skipped_count: skipped.length,
    posted,
    skipped,
  };
}
