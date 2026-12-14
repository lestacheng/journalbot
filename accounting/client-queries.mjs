// Stage 3: Unified Client Query & Exception List + Zero-Dependency OOXML (.xlsx) Generator.
// Merges: (1) [待核實]/[關聯方]/[大額未明] & unreconciled bank lines, (2) Doc Register exceptions,
// and (3) [NEEDS_REVIEW] blurry/incomplete documents, with polite client-facing query questions.
import { deflateRawSync } from "node:zlib";
import { fromCents } from "./ledger.js";
import { maskPii } from "./pii-masker.mjs";

function parseArr(raw) {
  try {
    const v = JSON.parse(raw || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function toIsoDate(val) {
  if (!val) return "";
  if (val instanceof Date && !Number.isNaN(val.getTime())) return val.toISOString().slice(0, 10);
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s.slice(0, 10) : d.toISOString().slice(0, 10);
}

function fmtMoney(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "";
  return Number(n).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function draftBankClientQuestion({ date, description, amount, direction, currency, discussNote, lang = "tc" }) {
  const note = String(discussNote || "");
  const isRelated = /關聯方|related/i.test(note);
  const amtStr = `${currency} ${fmtMoney(amount)}`;
  const desc = description || (lang === "en" ? "bank transaction" : "銀行交易");

  if (lang === "en") {
    if (isRelated) {
      return `Could you please confirm the nature of the ${direction === "in" ? "receipt" : "payment"} on ${date} ("${desc}", ${amtStr}) involving a related party (e.g., Director's Current Account or business expense) and provide supporting documents?`;
    }
    if (direction === "in") {
      return `Could you please confirm the nature of the deposit on ${date} ("${desc}", ${amtStr})? We have provisionally recorded it as revenue — please share the invoice/contract, or let us know if it is a shareholder loan, capital injection, or deposit.`;
    }
    return `Could you please provide the receipt/invoice and confirm the business purpose of the payment on ${date} ("${desc}", ${amtStr})? If this is a personal expense or refundable deposit, please let us know so we can reclassify it.`;
  }

  if (isRelated) {
    return `您好，請問於 ${date} 的銀行${direction === "in" ? "收款" : "支出"}「${desc}」（金額 ${amtStr}）涉及關聯方，是否屬董事往來賬 (DCA) 或公司業務性質？請協助確認並提供相關證明文件，謝謝！`;
  }
  if (direction === "in") {
    return `您好，請問於 ${date} 存入的款項「${desc}」（金額 ${amtStr}）之性質為何？我們暫列作營業收入，請協助提供相應發票或合約；如屬股東注資、貸款或按金，請告知以便更正，謝謝！`;
  }
  return `您好，請問於 ${date} 支出的款項「${desc}」（金額 ${amtStr}）之用途為何？請協助補交單據或發票；如屬董事個人開支或可退還按金，請告知以便正確分類，謝謝！`;
}

function draftDocExceptionQuestion({ fileName, description, resolution, lang = "tc" }) {
  const desc = String(description || "").trim();
  const res = String(resolution || "").trim();
  if (lang === "en") {
    return `Regarding "${fileName}": ${desc}${res ? ` — ${res}` : " Please provide the supporting document or clarification."}`;
  }
  return `您好，有關文件「${fileName}」：${desc}${res ? `（跟進建議：${res}）` : ""}，煩請協助提供相關資料或補充說明，謝謝！`;
}

function draftNeedsReviewQuestion({ fileName, category, lang = "tc" }) {
  if (lang === "en") {
    return `Regarding "${fileName}" (${category || "Document"}): Parts of this scanned document or handwriting are unclear. Could you please send a clearer copy or confirm the exact figures?`;
  }
  return `您好，有關文件「${fileName}」（${category || "單據"}）：部分掃描影像或字跡較模糊未能清晰辨認，煩請重發較清晰版本或協助確認表上金額，謝謝！`;
}

/**
 * Build unified Stage 3 Client Query & Exception List for a client.
 */
export async function buildClientQueryList(ledger, { clientId, lang = "tc" } = {}) {
  const db = ledger.db;
  const client = await ledger.getClient(clientId);
  const currency = client.currency || "HKD";

  const [reviews, bankLines] = await Promise.all([
    db.all(
      `SELECT a.*, f.name AS file_name
       FROM document_analysis_reviews a
       JOIN client_files f ON f.id = a.file_id
       WHERE a.client_id = ?
       ORDER BY a.created_at DESC`,
      client.id
    ),
    db.all(
      `SELECT l.id, l.date, l.description, l.reference, l.money_in, l.money_out, l.discuss_note,
              acc.code AS bank_code, acc.name AS bank_name,
              (EXISTS(SELECT 1 FROM bank_matches m WHERE m.statement_line_id = l.id)
               OR EXISTS(SELECT 1 FROM bank_match_allocations a WHERE a.statement_line_id = l.id)) AS matched
       FROM bank_statement_lines l
       JOIN accounts acc ON acc.id = l.bank_account_id
       WHERE l.client_id = ?
       ORDER BY l.date DESC, l.id DESC`,
      client.id
    ),
  ]);

  const items = [];

  // 1. Bank lines with [待核實] / [關聯方] / [大額未明] / discuss_note OR unreconciled
  for (const b of bankLines) {
    const note = String(b.discuss_note || "").trim();
    const isFlagged = /\[待核實\]|\[關聯方|\[大額未明\]/.test(note) || note.length > 0;
    const isUnreconciled = !b.matched;
    if (!isFlagged && !isUnreconciled) continue;

    const isIn = Number(b.money_in || 0) > 0;
    const amount = fromCents(isIn ? Number(b.money_in) : Number(b.money_out));
    const tags = [];
    if (/\[關聯方/.test(note)) tags.push("關聯方");
    if (/\[大額未明\]/.test(note) || amount >= 50000) tags.push("大額未明");
    if (/\[待核實\]/.test(note)) tags.push("待核實");
    if (isUnreconciled) tags.push("未對賬");
    if (!tags.length) tags.push("銀行備註");

    items.push({
      id: `bank-${b.id}`,
      source_type: "bank_line",
      source_label: lang === "en" ? "Bank Statement" : "銀行流水",
      date: b.date || "",
      category: tags.join(" · "),
      ref_or_file: `${b.bank_code} ${b.bank_name}${b.reference ? ` · Ref ${b.reference}` : ""}`,
      description: maskPii(b.description || ""),
      direction: isIn ? "in" : "out",
      amount,
      currency,
      internal_note: maskPii(note),
      client_question: maskPii(draftBankClientQuestion({
        date: b.date,
        description: b.description,
        amount,
        direction: isIn ? "in" : "out",
        currency,
        discussNote: note,
        lang,
      })),
      status: isUnreconciled ? "unreconciled" : "pending_reply",
      record_id: b.id,
      jump_tab: "bank",
    });
  }

  // 2. Document Register exceptions & [NEEDS_REVIEW] documents
  for (const r of reviews) {
    const excs = parseArr(r.exceptions);
    for (let idx = 0; idx < excs.length; idx++) {
      const e = excs[idx];
      if (!e || !e.description) continue;
      items.push({
        id: `doc-exc-${r.id}-${idx}`,
        source_type: "doc_exception",
        source_label: lang === "en" ? "Doc Exception" : "文件異常",
        date: toIsoDate(r.created_at),
        category: r.category || "DOC",
        ref_or_file: r.file_name || r.ref_id || "",
        description: maskPii(e.description || ""),
        direction: "",
        amount: null,
        currency,
        internal_note: e.resolution || e.source || "",
        client_question: maskPii(draftDocExceptionQuestion({
          fileName: r.file_name,
          description: e.description,
          resolution: e.resolution,
          lang,
        })),
        status: r.status === "approved" ? "resolved" : "pending_reply",
        review_id: r.id,
        jump_tab: "document_register",
      });
    }

    if (r.needs_review && r.status !== "approved" && excs.length === 0) {
      items.push({
        id: `doc-nr-${r.id}`,
        source_type: "needs_review",
        source_label: lang === "en" ? "Blurry / Needs Review" : "需覆核單據",
        date: toIsoDate(r.created_at),
        category: `${r.category || "DOC"} · [NEEDS_REVIEW]`,
        ref_or_file: r.file_name || r.ref_id || "",
        description: lang === "en" ? "Flagged [NEEDS_REVIEW] — unclear scan or incomplete details" : "標記 [NEEDS_REVIEW] — 掃描模糊或資料不全",
        direction: "",
        amount: null,
        currency,
        internal_note: r.ref_id || "",
        client_question: draftNeedsReviewQuestion({ fileName: r.file_name, category: r.category, lang }),
        status: "pending_reply",
        review_id: r.id,
        jump_tab: "document_register",
      });
    }
  }

  const summary = {
    total: items.length,
    open_count: items.filter((x) => x.status !== "resolved").length,
    bank_queries_count: items.filter((x) => x.source_type === "bank_line").length,
    doc_exceptions_count: items.filter((x) => x.source_type === "doc_exception" || x.source_type === "needs_review").length,
    related_party_count: items.filter((x) => /關聯方/.test(x.category)).length,
  };

  // Ready-to-paste polite WhatsApp / Email message for the client
  const openItems = items.filter((x) => x.status !== "resolved");
  const clientMessage = lang === "en"
    ? `Dear ${client.name} team,\n\nDuring our bookkeeping & audit preparation, we have ${openItems.length} item(s) that require your clarification or supporting documents:\n\n` +
      openItems.map((it, i) => `${i + 1}. [${it.date || "N/A"}] ${it.client_question}`).join("\n\n") +
      `\n\nThank you very much for your assistance!`
    : `${client.name} 您好：\n\n我們現正為貴公司處理會計入賬及審計準備工作，以下有 ${openItems.length} 項交易／文件需要煩請協助確認或補充單據：\n\n` +
      openItems.map((it, i) => `${i + 1}. [${it.date || "—"}] ${it.client_question}`).join("\n\n") +
      `\n\n感謝您的配合與協助！如有任何疑問，歡迎隨時與我們聯絡。`;

  return {
    client_id: client.id,
    client_name: client.name,
    currency,
    generated_at: new Date().toISOString(),
    summary,
    items,
    client_message: clientMessage,
  };
}

// ============================================================
// Minimal Zero-Dependency OOXML (.xlsx) Workbook Generator
// ============================================================
function xmlEsc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function colLetter(idx) {
  let n = idx + 1;
  let s = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

// Standard CRC32 table for ZIP archive headers
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function buildZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, content } of entries) {
    const nameBuf = Buffer.from(name, "utf8");
    const rawBuf = Buffer.isBuffer(content) ? content : Buffer.from(String(content), "utf8");
    const compBuf = deflateRawSync(rawBuf);
    const crc = crc32(rawBuf);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 flag
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compBuf.length, 18);
    local.writeUInt32LE(rawBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compBuf.length, 20);
    central.writeUInt32LE(rawBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    localParts.push(local, compBuf);
    centralParts.push(central);
    offset += local.length + compBuf.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

/**
 * Generate a formatted .xlsx Buffer for the Client Query & Exception List.
 */
export function buildQueryListXlsx(queryData, { lang = "tc" } = {}) {
  const isEn = lang === "en";
  const cur = queryData.currency || "HKD";
  const headers = isEn
    ? ["#", "Source", "Date", "Category / Tag", "Ref / File", "Description", `Amount (${cur})`, "Client Query Question", "Client Reply (Please Fill)", "Status"]
    : ["編號", "來源", "日期", "類別 / 標記", "參考 / 檔案", "交易或異常摘要", `金額 (${cur})`, "給客戶的查詢問題", "客戶回覆（請填寫）", "狀態"];
  const colWidths = [6, 15, 13, 20, 26, 32, 16, 54, 34, 14];

  const rowsXml = [];
  // Row 1: Title banner
  const titleText = isEn
    ? `${queryData.client_name} — Client Query & Exception List (${String(queryData.generated_at || "").slice(0, 10)})`
    : `${queryData.client_name} — 客戶查詢及異常清單 (${String(queryData.generated_at || "").slice(0, 10)})`;
  rowsXml.push(`<row r="1" ht="26" customHeight="1"><c r="A1" t="inlineStr" s="3"><is><t>${xmlEsc(titleText)}</t></is></c></row>`);

  // Row 2: Column Headers (style s="1": navy bg, bold white text)
  const hCells = headers.map((hText, i) => `<c r="${colLetter(i)}2" t="inlineStr" s="1"><is><t>${xmlEsc(hText)}</t></is></c>`).join("");
  rowsXml.push(`<row r="2" ht="24" customHeight="1">${hCells}</row>`);

  // Data rows (starting at row 3)
  (queryData.items || []).forEach((it, idx) => {
    const rNum = idx + 3;
    const statusText = it.status === "resolved"
      ? (isEn ? "Resolved" : "已解決")
      : it.status === "unreconciled"
        ? (isEn ? "Unreconciled" : "未對賬")
        : (isEn ? "Pending Reply" : "待客戶回覆");
    const vals = [
      { type: "n", v: idx + 1 },
      { type: "s", v: it.source_label || "" },
      { type: "s", v: it.date || "" },
      { type: "s", v: it.category || "" },
      { type: "s", v: it.ref_or_file || "" },
      { type: "s", v: it.description || "" },
      it.amount !== null && it.amount !== undefined ? { type: "num", v: Number(it.amount) } : { type: "s", v: "" },
      { type: "s", v: it.client_question || "" },
      { type: "s", v: "" }, // Client Reply column left blank for client
      { type: "s", v: statusText },
    ];
    const cells = vals.map((cell, ci) => {
      const ref = `${colLetter(ci)}${rNum}`;
      if (cell.type === "n") return `<c r="${ref}" s="2"><v>${cell.v}</v></c>`;
      if (cell.type === "num") return `<c r="${ref}" s="4"><v>${cell.v}</v></c>`;
      return `<c r="${ref}" t="inlineStr" s="2"><is><t>${xmlEsc(cell.v)}</t></is></c>`;
    }).join("");
    rowsXml.push(`<row r="${rNum}">${cells}</row>`);
  });

  const lastRow = Math.max(2, (queryData.items || []).length + 2);
  const colsXml = colWidths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");

  const sheet1Xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
  <cols>${colsXml}</cols>
  <sheetData>${rowsXml.join("")}</sheetData>
  <autoFilter ref="A2:J${lastRow}"/>
</worksheet>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts>
  <fonts count="3">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FF1E3A5F"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E3A5F"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left style="thin"><color rgb="FFD1D5DB"/></left><right style="thin"><color rgb="FFD1D5DB"/></right><top style="thin"><color rgb="FFD1D5DB"/></top><bottom style="thin"><color rgb="FFD1D5DB"/></bottom></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="5">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="top"/></xf>
  </cellXfs>
</styleSheet>`;

  const sheetName = isEn ? "Client Query List" : "客戶查詢清單";
  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="${xmlEsc(sheetName)}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  return buildZip([
    { name: "[Content_Types].xml", content: contentTypes },
    { name: "_rels/.rels", content: rootRels },
    { name: "xl/workbook.xml", content: workbookXml },
    { name: "xl/_rels/workbook.xml.rels", content: workbookRels },
    { name: "xl/styles.xml", content: stylesXml },
    { name: "xl/worksheets/sheet1.xml", content: sheet1Xml },
  ]);
}
