// Stage 5: Zero-Dependency Custom Firm Word (.docx) Audit Report Template Engine
// Supports:
//   1. Generating a ready-to-use HK SME-FRS Starter .docx Template with {{PLACEHOLDER}} tokens
//   2. Uploading the firm's own custom .docx template and injecting verified CY/PY figures
//      (handles Word's split <w:r><w:t> XML runs reliably)
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { maskPii } from "./pii-masker.mjs";

function xmlEsc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function fmtMoney(n) {
  const v = Number(n || 0);
  if (Math.abs(v) < 0.005) return "0.00";
  const abs = Math.abs(v).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return v < 0 ? `(${abs})` : abs;
}

/**
 * Map a computed HK StatPack object into all supported {{PLACEHOLDER}} values.
 */
export function buildPlaceholderMap(pack) {
  const c = pack.company || {};
  const p = pack.period || {};
  const is = pack.income_statement || {};
  const bs = pack.balance_sheet || {};
  const bir = pack.bir51_computation || {};

  const bankAssetRows = (bs.assets || []).filter((r) => /^10\d\d$/.test(String(r.code || "")) || /bank|cash|銀行|現金/i.test(String(r.name || "")));
  const bankCy = bankAssetRows.reduce((s, r) => s + Number(r.current || 0), 0);
  const bankPy = bankAssetRows.reduce((s, r) => s + Number(r.prior || 0), 0);

  return {
    COMPANY_NAME: c.legal_name || "",
    CR_NUMBER: c.cr_number || "N/A",
    BR_NUMBER: c.br_number || "N/A",
    REGISTERED_OFFICE: maskPii(c.registered_office || "Hong Kong"),
    PRINCIPAL_ACTIVITIES: c.principal_activities || "General trading",
    DIRECTORS: (c.directors || []).join(", ") || "[Directors]",
    AUDITOR_FIRM: c.auditor_firm || "[Certified Public Accountants (Practising)]",
    CURRENCY: pack.currency || "HKD",
    FY_START: p.from || "",
    FY_END: p.to || "",
    PRIOR_FY_START: p.prior_from || "",
    PRIOR_FY_END: p.prior_to || "",
    YEAR_OF_ASSESSMENT: bir.year_of_assessment || "",
    REVENUE_CY: fmtMoney(is.total_income?.current),
    REVENUE_PY: fmtMoney(is.total_income?.prior),
    EXPENSES_CY: fmtMoney(is.total_expenses?.current),
    EXPENSES_PY: fmtMoney(is.total_expenses?.prior),
    PBT_CY: fmtMoney(is.profit_before_tax?.current),
    PBT_PY: fmtMoney(is.profit_before_tax?.prior),
    TAX_EXPENSE_CY: fmtMoney(is.income_tax?.current),
    NET_PROFIT_CY: fmtMoney(is.net_profit?.current),
    NET_PROFIT_PY: fmtMoney(is.net_profit?.prior),
    BANK_BALANCE_CY: fmtMoney(bankCy),
    BANK_BALANCE_PY: fmtMoney(bankPy),
    TOTAL_ASSETS_CY: fmtMoney(bs.total_assets?.current),
    TOTAL_ASSETS_PY: fmtMoney(bs.total_assets?.prior),
    TOTAL_LIABILITIES_CY: fmtMoney(bs.total_liabilities?.current),
    TOTAL_LIABILITIES_PY: fmtMoney(bs.total_liabilities?.prior),
    NET_ASSETS_CY: fmtMoney(bs.total_equity?.current),
    NET_ASSETS_PY: fmtMoney(bs.total_equity?.prior),
    ADJUSTED_PROFIT: fmtMoney(bir.adjusted_profit_or_loss),
    LOSS_BF: fmtMoney(bir.loss_brought_forward),
    LOSS_UTILISED: fmtMoney(bir.loss_utilised),
    NET_ASSESSABLE_PROFIT: fmtMoney(bir.net_assessable_profit),
    LOSS_CF: fmtMoney(bir.loss_carried_forward),
    PROFITS_TAX_PAYABLE: fmtMoney(bir.tax_payable),
    GENERATED_DATE: new Date().toISOString().slice(0, 10),
  };
}

export const SUPPORTED_PLACEHOLDERS = [
  "COMPANY_NAME", "CR_NUMBER", "BR_NUMBER", "DIRECTORS", "AUDITOR_FIRM", "CURRENCY",
  "FY_START", "FY_END", "PRIOR_FY_END", "YEAR_OF_ASSESSMENT",
  "REVENUE_CY", "REVENUE_PY", "EXPENSES_CY", "EXPENSES_PY", "PBT_CY", "PBT_PY", "NET_PROFIT_CY", "NET_PROFIT_PY",
  "BANK_BALANCE_CY", "BANK_BALANCE_PY", "TOTAL_ASSETS_CY", "TOTAL_LIABILITIES_CY", "NET_ASSETS_CY",
  "ADJUSTED_PROFIT", "LOSS_BF", "LOSS_CF", "PROFITS_TAX_PAYABLE",
];

// ============================================================
// Minimal Zero-Dependency ZIP Reader & Writer (STORE + DEFLATE)
// ============================================================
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

function parseZip(buf) {
  const entries = [];
  // Locate End of Central Directory (EOCD: 0x06054b50)
  let eocdOff = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOff = i;
      break;
    }
  }
  if (eocdOff < 0) throw new Error("Invalid .docx file (not a valid ZIP archive)");

  const totalEntries = buf.readUInt16LE(eocdOff + 10);
  const cdOffset = buf.readUInt32LE(eocdOff + 16);
  let ptr = cdOffset;

  for (let i = 0; i < totalEntries; i++) {
    if (buf.readUInt32LE(ptr) !== 0x02014b50) throw new Error("Corrupt .docx central directory");
    const method = buf.readUInt16LE(ptr + 10);
    const compSize = buf.readUInt32LE(ptr + 20);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localHeaderOff = buf.readUInt32LE(ptr + 42);
    const name = buf.subarray(ptr + 46, ptr + 46 + nameLen).toString("utf8");
    ptr += 46 + nameLen + extraLen + commentLen;

    const lNameLen = buf.readUInt16LE(localHeaderOff + 26);
    const lExtraLen = buf.readUInt16LE(localHeaderOff + 28);
    const dataStart = localHeaderOff + 30 + lNameLen + lExtraLen;
    const compData = buf.subarray(dataStart, dataStart + compSize);

    let data;
    if (method === 0) data = Buffer.from(compData);
    else if (method === 8) data = inflateRawSync(compData);
    else throw new Error(`Unsupported ZIP compression method ${method} in .docx`);

    entries.push({ name, content: data });
  }
  return entries;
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
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compBuf.length, 18);
    local.writeUInt32LE(rawBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(local, 30);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compBuf.length, 20);
    central.writeUInt32LE(rawBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    localParts.push(local, compBuf);
    centralParts.push(central);
    offset += local.length + compBuf.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

/**
 * Replace {{KEY}} placeholders in WordprocessingML XML, safely collapsing split <w:t> runs
 * when Microsoft Word splits a single {{PLACEHOLDER}} across multiple <w:r> elements.
 */
function replacePlaceholdersInWordXml(xml, placeholders) {
  // First pass: direct replacement for contiguous tokens
  let out = xml.replace(/\{\{\s*([A-Z0-9_]+)\s*\}\}/g, (full, key) =>
    key in placeholders ? xmlEsc(placeholders[key]) : full
  );

  // Second pass: per-paragraph split-run repair (handles Word spellcheck/rsid splitting {{KEY}} across <w:t>)
  out = out.replace(/<w:p\b[^>]*>[\s\S]*?<\/w:p>/g, (para) => {
    if (!para.includes("{{")) return para;
    const textParts = [];
    const tRe = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g;
    let m;
    while ((m = tRe.exec(para)) !== null) textParts.push(m[1]);
    const joined = textParts.join("");
    if (!/\{\{\s*[A-Z0-9_]+\s*\}\}/.test(joined)) return para;

    const replaced = joined.replace(/\{\{\s*([A-Z0-9_]+)\s*\}\}/g, (full, key) =>
      key in placeholders ? xmlEsc(placeholders[key]) : full
    );
    if (replaced === joined) return para;

    let first = true;
    return para.replace(/<w:t(?:\s[^>]*)?>[\s\S]*?<\/w:t>/g, () => {
      if (first) {
        first = false;
        return `<w:t xml:space="preserve">${replaced}</w:t>`;
      }
      return `<w:t></w:t>`;
    });
  });

  return out;
}

/**
 * Inject verified CY/PY figures into any uploaded custom firm .docx template.
 */
export function injectDocxTemplate(templateBuf, placeholders) {
  const entries = parseZip(Buffer.from(templateBuf));
  const hasDoc = entries.some((e) => e.name === "word/document.xml");
  if (!hasDoc) throw new Error("Invalid .docx template: missing word/document.xml");

  const updated = entries.map((e) => {
    if (/^word\/(document|header\d*|footer\d*)\.xml$/i.test(e.name)) {
      const xml = e.content.toString("utf8");
      const nextXml = replacePlaceholdersInWordXml(xml, placeholders);
      return { name: e.name, content: Buffer.from(nextXml, "utf8") };
    }
    return e;
  });

  return buildZip(updated);
}

function wPara(text, { bold = false, size = 22, color = "111827", spaceAfter = 120, align = "" } = {}) {
  const pPr = `<w:pPr>${align ? `<w:jc w:val="${align}"/>` : ""}<w:spacing w:after="${spaceAfter}"/></w:pPr>`;
  const rPr = `<w:rPr>${bold ? "<w:b/>" : ""}<w:color w:val="${color}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr>`;
  return `<w:p>${pPr}<w:r>${rPr}<w:t xml:space="preserve">${xmlEsc(text)}</w:t></w:r></w:p>`;
}

function wTable(headers, rows) {
  const cell = (txt, { bold = false, fill = "", right = false } = {}) =>
    `<w:tc><w:tcPr>${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ""}<w:tcMar><w:top w:w="80" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tcMar></w:tcPr>` +
    `<w:p><w:pPr>${right ? '<w:jc w:val="right"/>' : ""}<w:spacing w:after="40"/></w:pPr><w:r><w:rPr>${bold ? "<w:b/>" : ""}${fill ? '<w:color w:val="FFFFFF"/>' : ""}<w:sz w:val="20"/></w:rPr><w:t xml:space="preserve">${xmlEsc(txt)}</w:t></w:r></w:p></w:tc>`;

  const hRow = `<w:tr>${headers.map((h, i) => cell(h, { bold: true, fill: "1E3A5F", right: i > 0 })).join("")}</w:tr>`;
  const dRows = rows.map((r) => `<w:tr>${r.map((v, i) => cell(v, { bold: r._bold, right: i > 0 })).join("")}</w:tr>`).join("");
  return `<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="CBD5E1"/><w:bottom w:val="single" w:sz="4" w:color="CBD5E1"/><w:insideH w:val="single" w:sz="4" w:color="E2E8F0"/></w:tblBorders></w:tblPr>${hRow}${dRows}</w:tbl>`;
}

/**
 * Build a clean, standards-compliant HK SME-FRS Starter .docx Audit Report.
 * If `placeholders` is null, keeps raw {{PLACEHOLDER}} tokens so the firm can customize it in Word.
 */
export function buildDefaultAuditReportDocx(placeholders = null) {
  const P = (k) => (placeholders ? String(placeholders[k] ?? "") : `{{${k}}}`);

  const bodyXml = [
    wPara("DRAFT — FOR PRACTISING HK CPA REVIEW & SIGN-OFF ONLY", { bold: true, size: 20, color: "B91C1C", align: "center", spaceAfter: 160 }),
    wPara(P("COMPANY_NAME"), { bold: true, size: 32, color: "1E3A5F", align: "center", spaceAfter: 80 }),
    wPara(`(CR No.: ${P("CR_NUMBER")} | BR No.: ${P("BR_NUMBER")})`, { size: 20, color: "64748B", align: "center", spaceAfter: 160 }),
    wPara("REPORTS AND FINANCIAL STATEMENTS", { bold: true, size: 26, align: "center", spaceAfter: 80 }),
    wPara(`FOR THE PERIOD FROM ${P("FY_START")} TO ${P("FY_END")}`, { bold: true, size: 22, align: "center", spaceAfter: 280 }),

    wPara("1. REPORT OF THE DIRECTORS (Cap. 622)", { bold: true, size: 24, color: "1E3A5F", spaceAfter: 100 }),
    wPara(`The directors submit their report together with the draft financial statements of ${P("COMPANY_NAME")} for the financial period ended ${P("FY_END")}.`),
    wPara(`Principal Activities: ${P("PRINCIPAL_ACTIVITIES")}`),
    wPara(`Directors: ${P("DIRECTORS")}`),
    wPara(`Results: Net profit / (loss) for the period ended ${P("FY_END")} was ${P("CURRENCY")} ${P("NET_PROFIT_CY")} (Prior period: ${P("CURRENCY")} ${P("NET_PROFIT_PY")}). No final dividend is recommended.`),

    wPara("2. DRAFT INDEPENDENT AUDITOR'S REPORT", { bold: true, size: 24, color: "1E3A5F", spaceAfter: 100 }),
    wPara(`To the Members of ${P("COMPANY_NAME")} (incorporated in Hong Kong with limited liability)`),
    wPara(`Opinion (Draft): We have audited the financial statements of ${P("COMPANY_NAME")} for the period ended ${P("FY_END")} prepared in accordance with the Small and Medium-sized Entity Financial Reporting Standard (SME-FRS) issued by the HKICPA and the Hong Kong Companies Ordinance (Cap. 622).`),
    wPara(`Auditor Firm: ${P("AUDITOR_FIRM")}  |  Date: ${P("GENERATED_DATE")}`, { spaceAfter: 240 }),

    wPara(`3. INCOME STATEMENT SUMMARY (${P("CURRENCY")})`, { bold: true, size: 24, color: "1E3A5F", spaceAfter: 100 }),
    wTable(
      ["Line Item", `Current (${P("FY_END")})`, `Prior (${P("PRIOR_FY_END")})`],
      [
        ["Total Revenue & Other Income", P("REVENUE_CY"), P("REVENUE_PY")],
        ["Total Operating Expenses", P("EXPENSES_CY"), P("EXPENSES_PY")],
        ["Profit / (Loss) Before Tax", P("PBT_CY"), P("PBT_PY")],
        ["Hong Kong Profits Tax", P("TAX_EXPENSE_CY"), "0.00"],
        Object.assign(["Net Profit / (Loss) for the Period", P("NET_PROFIT_CY"), P("NET_PROFIT_PY")], { _bold: true }),
      ]
    ),
    wPara("", { spaceAfter: 140 }),

    wPara(`4. STATEMENT OF FINANCIAL POSITION SUMMARY (${P("CURRENCY")})`, { bold: true, size: 24, color: "1E3A5F", spaceAfter: 100 }),
    wTable(
      ["Line Item", `As at ${P("FY_END")}`, `As at ${P("PRIOR_FY_END")}`],
      [
        ["Cash & Bank Balances", P("BANK_BALANCE_CY"), P("BANK_BALANCE_PY")],
        ["Total Assets", P("TOTAL_ASSETS_CY"), P("TOTAL_ASSETS_PY")],
        ["Total Liabilities", P("TOTAL_LIABILITIES_CY"), P("TOTAL_LIABILITIES_PY")],
        Object.assign(["Net Assets / Total Equity", P("NET_ASSETS_CY"), P("NET_ASSETS_PY")], { _bold: true }),
      ]
    ),
    wPara("", { spaceAfter: 140 }),

    wPara(`5. IRD BIR51 PROFITS TAX COMPUTATION DRAFT (Y/A ${P("YEAR_OF_ASSESSMENT")})`, { bold: true, size: 24, color: "1E3A5F", spaceAfter: 100 }),
    wTable(
      ["Tax Computation Item", `Amount (${P("CURRENCY")})`],
      [
        ["Profit / (Loss) Before Tax", P("PBT_CY")],
        ["Adjusted Assessable Profit / (Loss)", P("ADJUSTED_PROFIT")],
        ["Tax Loss Brought Forward (Loss B/F)", P("LOSS_BF")],
        ["Tax Loss Utilised", P("LOSS_UTILISED")],
        ["Net Assessable Profit", P("NET_ASSESSABLE_PROFIT")],
        ["Tax Loss Carried Forward (Loss C/F)", P("LOSS_CF")],
        Object.assign(["Estimated HK Profits Tax Payable", P("PROFITS_TAX_PAYABLE")], { _bold: true }),
      ]
    ),
  ].join("");

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${bodyXml}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body>
</w:document>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  return buildZip([
    { name: "[Content_Types].xml", content: contentTypes },
    { name: "_rels/.rels", content: rootRels },
    { name: "word/document.xml", content: documentXml },
  ]);
}
