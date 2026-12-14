// HKSAR Statutory Company Documents (BR, CI, NAR1) Structured Store & Extractor
// Stores structured BR, CI, and NAR1 metadata per client and syncs directly to hk_statpack_meta
// so Draft Audit Reports (.docx) & Statutory Packs (.pdf) carry verified statutory details.
import { getOpsSetting, saveOpsSetting } from "./ops-scheduler.mjs";
import { saveHkStatPackMeta } from "./hk-statpack.mjs";

export function statutorySettingKey(clientId) {
  return `statutory_docs:${clientId}`;
}

export const DEFAULT_STATUTORY_DOCS = {
  company_name_en: "",
  company_name_tc: "",
  cr_number: "",
  incorporation_date: "",
  br_number: "",
  br_branch_no: "000",
  br_valid_from: "",
  br_valid_to: "",
  business_nature: "",
  registered_office: "",
  company_secretary: "",
  nar1_date: "",
  issued_shares: "",
  paid_up_capital: "",
  share_currency: "HKD",
  directors: [],
  shareholders: [],
  source_files: [],
  updated_at: null,
};

export async function getStatutoryDocs(ledger, clientId) {
  const client = await ledger.db.get("SELECT id, name FROM clients WHERE id=?", clientId);
  const org = await ledger.db.get("SELECT legal_name, address FROM org_settings WHERE client_id=?", clientId);
  const saved = await getOpsSetting(ledger.db, statutorySettingKey(clientId), null);
  const data = {
    ...DEFAULT_STATUTORY_DOCS,
    company_name_en: org?.legal_name || client?.name || "",
    registered_office: org?.address || "",
    ...(saved && typeof saved === "object" ? saved : {}),
  };
  if (!Array.isArray(data.directors)) data.directors = [];
  if (!Array.isArray(data.shareholders)) data.shareholders = [];

  const statutoryFiles = await ledger.db.all(
    `SELECT id, name, mime, created_at FROM client_files
     WHERE client_id = ?
       AND (
         LOWER(name) ~ '((^|[^a-z0-9])(nar|nnc|nsc|nr)[\\s_-]?[12]([^a-z0-9]|$)|(^|[^a-z0-9])nd[\\s_-]?2[ab]?([^a-z0-9]|$)|\\bbr\\b|business\\s*reg|\\bci\\b|incorporation|annual\\s*return|statutory|商業登記|周年申報|週年申報|註冊證書)'
         OR id IN (SELECT file_id FROM document_analysis_reviews WHERE client_id = ? AND category = '01_STATUTORY')
         OR folder_id IN (SELECT id FROM client_folders WHERE client_id = ? AND LOWER(name) ~ '(statutory|法定|01_statutory|5\\.)')
       )
     ORDER BY created_at DESC`,
    clientId, clientId, clientId
  );

  return {
    client_id: clientId,
    ...data,
    statutory_files: statutoryFiles,
  };
}

export async function saveStatutoryDocs(ledger, clientId, payload = {}) {
  const cur = await getStatutoryDocs(ledger, clientId);
  const cleanStr = (v, fallback = "") => (v !== undefined ? String(v || "").trim() : fallback);
  const directors = Array.isArray(payload.directors)
    ? payload.directors
        .filter((d) => d && String(d.name || "").trim())
        .map((d) => ({
          name: String(d.name || "").trim(),
          role: String(d.role || "Director").trim(),
          appointed_date: String(d.appointed_date || "").trim(),
          notes: String(d.notes || "").trim(),
        }))
    : cur.directors;

  const shareholders = Array.isArray(payload.shareholders)
    ? payload.shareholders
        .filter((s) => s && String(s.name || "").trim())
        .map((s) => ({
          name: String(s.name || "").trim(),
          shares: String(s.shares || "").trim(),
          share_class: String(s.share_class || "Ordinary").trim(),
          amount: String(s.amount || "").trim(),
        }))
    : cur.shareholders;

  const toSave = {
    company_name_en: cleanStr(payload.company_name_en, cur.company_name_en),
    company_name_tc: cleanStr(payload.company_name_tc, cur.company_name_tc),
    cr_number: cleanStr(payload.cr_number, cur.cr_number),
    incorporation_date: cleanStr(payload.incorporation_date, cur.incorporation_date),
    br_number: cleanStr(payload.br_number, cur.br_number),
    br_branch_no: cleanStr(payload.br_branch_no, cur.br_branch_no || "000"),
    br_valid_from: cleanStr(payload.br_valid_from, cur.br_valid_from),
    br_valid_to: cleanStr(payload.br_valid_to, cur.br_valid_to),
    business_nature: cleanStr(payload.business_nature, cur.business_nature),
    registered_office: cleanStr(payload.registered_office, cur.registered_office),
    company_secretary: cleanStr(payload.company_secretary, cur.company_secretary),
    nar1_date: cleanStr(payload.nar1_date, cur.nar1_date),
    issued_shares: cleanStr(payload.issued_shares, cur.issued_shares),
    paid_up_capital: cleanStr(payload.paid_up_capital, cur.paid_up_capital),
    share_currency: cleanStr(payload.share_currency, cur.share_currency || "HKD"),
    directors,
    shareholders,
    source_files: Array.isArray(payload.source_files) ? payload.source_files : (cur.source_files || []),
    updated_at: new Date().toISOString(),
  };

  await saveOpsSetting(ledger.db, statutorySettingKey(clientId), toSave);

  // Sync verified statutory fields directly into hk_statpack_meta so Audit Report (.docx/.pdf) uses them automatically
  const metaPatch = {};
  if (toSave.cr_number) metaPatch.cr_number = toSave.cr_number;
  if (toSave.br_number) metaPatch.br_number = toSave.br_number;
  if (toSave.registered_office) metaPatch.registered_office = toSave.registered_office;
  if (toSave.business_nature) metaPatch.principal_activities = toSave.business_nature;
  if (toSave.directors.length) metaPatch.directors = toSave.directors.map((d) => d.name).join(", ");
  if (Object.keys(metaPatch).length) {
    await saveHkStatPackMeta(ledger.db, clientId, metaPatch).catch(() => {});
  }

  return getStatutoryDocs(ledger, clientId);
}

/**
 * Parse structured BR / CI / NAR1 fields from Vision LLM OCR text across one or more statutory documents.
 */
export function parseStatutoryFromOcrTexts(items = []) {
  const combined = items.map((x) => `=== ${x.name} ===\n${x.text || ""}`).join("\n\n");
  const patch = {};

  // CR Number (6-8 digits near Certificate of Incorporation / Company No. / 公司編號)
  const crM = combined.match(/(?:Company\s*(?:Registration\s*)?No\.?|CR\s*No\.?|公司註冊編號|公司編號|No\.\s*of\s*Company)[^\n0-9]{0,25}(\d{6,8})/i);
  if (crM) patch.cr_number = crM[1];

  // BR Number (8 digits near Business Registration / Certificate No. / 登記證號碼)
  const brM = combined.match(/(?:Business\s*Registration(?:\s*Certificate)?\s*No\.?|Certificate\s*No\.?|商業登記證號碼|登記證號碼|商業登記號碼)[^\n0-9]{0,30}(\d{8})(?:[-–](\d{3}))?/i);
  if (brM) {
    patch.br_number = brM[1];
    if (brM[2]) patch.br_branch_no = brM[2];
  }

  // English company name ending in LIMITED
  const enNameM = combined.match(/\b([A-Z][A-Z0-9\s&.,'()-]{3,80}?\b(?:CO\.?,?\s*)?LIMITED)\b/);
  if (enNameM) patch.company_name_en = enNameM[1].replace(/\s+/g, " ").trim();

  // Traditional Chinese company name ending in 有限公司
  const tcNameM = combined.match(/([\u4e00-\u9fff]{2,30}有限公司)/);
  if (tcNameM) patch.company_name_tc = tcNameM[1].trim();

  // Incorporation date
  const incM = combined.match(/(?:Date\s*of\s*Incorporation|成立日期|incorporated\s*in\s*Hong\s*Kong\s*on)[^\n0-9A-Za-z]{0,25}(\d{1,2}\s+[A-Za-z]+\s+\d{4}|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})/i);
  if (incM) patch.incorporation_date = incM[1].trim();

  // BR Valid From / To
  const brFromM = combined.match(/(?:Date\s*of\s*Commencement|生效日期)[^\n0-9A-Za-z]{0,25}(\d{1,2}[-/]\d{1,2}[-/]\d{4}|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/i);
  if (brFromM) patch.br_valid_from = brFromM[1].trim();
  const brToM = combined.match(/(?:Date\s*of\s*Expiry|屆滿日期)[^\n0-9A-Za-z]{0,25}(\d{1,2}[-/]\d{1,2}[-/]\d{4}|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/i);
  if (brToM) patch.br_valid_to = brToM[1].trim();

  // Business nature
  const natM = combined.match(/(?:Nature\s*of\s*Business|業務性質)[^\nA-Za-z\u4e00-\u9fff]{0,20}([^\n|]{3,80})/i);
  if (natM) patch.business_nature = natM[1].replace(/\*+/g, "").trim();

  // Registered office / Address
  const addrM = combined.match(/(?:Registered\s*Office|Address|註冊辦事處地址|地址)[^\nA-Za-z0-9\u4e00-\u9fff]{0,20}([^\n|]{8,140})/i);
  if (addrM) patch.registered_office = addrM[1].replace(/\*+/g, "").trim();

  // Company secretary
  const secM = combined.match(/(?:Company\s*Secretary|公司秘書)[^\nA-Za-z\u4e00-\u9fff]{0,25}([^\n|]{3,80})/i);
  if (secM && !/particulars|詳情|section/i.test(secM[1])) patch.company_secretary = secM[1].replace(/\*+/g, "").trim();

  // NAR1 Date
  const narDateM = combined.match(/(?:Date\s*to\s*which\s*this\s*Return\s*is\s*Made\s*Up|申報表日期|周年申報表日期)[^\n0-9A-Za-z]{0,25}(\d{1,2}[-/]\d{1,2}[-/]\d{4}|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/i);
  if (narDateM) patch.nar1_date = narDateM[1].trim();

  // Issued shares / Paid-up capital
  const sharesM = combined.match(/(?:Total\s*Number\s*of\s*Issued\s*Shares|已發行股份總數)[^\n0-9]{0,25}([0-9,]+)/i);
  if (sharesM) patch.issued_shares = sharesM[1].trim();
  const capM = combined.match(/(?:Total\s*Amount\s*of\s*Issued\s*Share\s*Capital|Paid[\s-]*up\s*Capital|已發行股本總額|已繳足股本)[^\n0-9]{0,30}(?:HK\$|HKD|\$)?\s*([0-9,]+(?:\.\d{2})?)/i);
  if (capM) patch.paid_up_capital = capM[1].trim();

  // Directors from structured Vision JSON or text
  const directors = [];
  const seenDir = new Set();
  for (const it of items) {
    if (Array.isArray(it.structured?.directors)) {
      for (const d of it.structured.directors) {
        const nm = String(typeof d === "string" ? d : d?.name || "").trim();
        if (nm && !seenDir.has(nm.toUpperCase())) {
          seenDir.add(nm.toUpperCase());
          directors.push({ name: nm, role: "Director", appointed_date: String(d?.appointed_date || ""), notes: "" });
        }
      }
    }
  }
  if (directors.length) patch.directors = directors;

  return patch;
}
