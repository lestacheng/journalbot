// 3-Tier Hybrid Document Extraction & Vision LLM OCR Engine
// Tier 1 (Toggleable): Native digital extraction for .pdf (pdftotext), .xlsx, .docx, .csv, .txt
// Tier 2 (Toggleable): Vision LLM OCR for ALL non-(.pdf/.xlsx/.docx) image formats + scanned PDFs (or ALL PDFs when Tier 1 is disabled)
// Tier 3 (Toggleable): Local Tesseract OCR fallback when Vision LLM is disabled, unconfigured, or fails
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { createDecipheriv } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inflateRawSync } from "node:zlib";
import { getOpsSetting, saveOpsSetting } from "./ops-scheduler.mjs";
import { extractXlsxText } from "./doc-prompts.mjs";

const execFileAsync = promisify(execFile);

export const OCR_SETTINGS_KEY = "ocr_settings";
export const DEFAULT_OCR_SETTINGS = {
  enable_tier1_native: true,
  enable_vision_llm: true,
  enable_tesseract_fallback: true,
  preset_id: "",
  max_pdf_pages: 6,
};

const VISION_OCR_PROMPT = [
  "You are an expert Hong Kong CPA document OCR & data extraction engine.",
  "Transcribe ALL visible text, dates, vendor/company names, invoice/receipt/credit-note/cheque/BR/CR numbers, currencies, amounts, and tables from this image accurately.",
  "Preserve multi-column tables in clean Markdown table format and keep Traditional Chinese (繁體中文) and English text exactly as shown.",
  "Never guess or invent missing digits; if a word or number is illegible, write [illegible].",
  "SPECIAL RULE FOR HONG KONG IRD FORM IR56B / BIR56A: Section 11 amount grids have thin vertical box dividers '|' between single digits and two crossed-out '0|0' cents boxes on the far right (不計「角、分」). NEVER read vertical box borders '|' as the digit '1', NEVER include the two crossed-out cents boxes, NEVER put form counts (like 'No. of IR56B = 2') into monetary figures, label each employee's total with their name and role (e.g. 'Director Salary - LAM TO MAN' or 'Staff Salary - CHEN NGA FAN'), and do not duplicate both line (a) and 總額 when they are identical.",
  'At the very end of your response, add one final line starting with AUDIT_JSON: followed by a valid single-line JSON object summarizing the key audit figures: {"doc_type":"","counterparty":"","doc_no":"","doc_date":"YYYY-MM-DD","currency":"HKD","total_amount":0,"figures":[{"label":"","amount":0,"currency":"HKD"}]} (use numeric values without commas; include total_amount and key monetary figures only).',
].join(" ");

function parseAuditJsonFromVisionText(raw) {
  const s = String(raw || "");
  const mTag = s.match(/(?:\*{0,2})AUDIT_JSON(?:\*{0,2})\s*:/i);
  if (!mTag || mTag.index === undefined) return { cleanText: s.trim(), structured: null };
  const idx = mTag.index;
  const before = s.slice(0, idx).trim();
  const after = s.slice(idx + mTag[0].length).trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const m = after.match(/\{[\s\S]*\}/);
  if (!m) return { cleanText: before || s.trim(), structured: null };
  try {
    const parsed = JSON.parse(m[0]);
    return { cleanText: before || s.trim(), structured: parsed && typeof parsed === "object" ? parsed : null };
  } catch {
    return { cleanText: before || s.trim(), structured: null };
  }
}

function mergeStructured(base, next) {
  if (!next || typeof next !== "object") return base || null;
  if (!base) return next;
  const figs = [...(Array.isArray(base.figures) ? base.figures : []), ...(Array.isArray(next.figures) ? next.figures : [])];
  return {
    doc_type: base.doc_type || next.doc_type || "",
    counterparty: base.counterparty || next.counterparty || "",
    doc_no: base.doc_no || next.doc_no || "",
    doc_date: base.doc_date || next.doc_date || "",
    currency: base.currency || next.currency || "HKD",
    total_amount: Number(next.total_amount || 0) || Number(base.total_amount || 0) || 0,
    figures: figs.slice(0, 12),
  };
}

export async function getOcrSettings(db) {
  const saved = await getOpsSetting(db, OCR_SETTINGS_KEY, DEFAULT_OCR_SETTINGS);
  return { ...DEFAULT_OCR_SETTINGS, ...(saved && typeof saved === "object" ? saved : {}) };
}

export async function saveOcrSettings(db, patch = {}) {
  const cur = await getOcrSettings(db);
  const next = {
    enable_tier1_native: patch.enable_tier1_native !== undefined ? Boolean(patch.enable_tier1_native) : cur.enable_tier1_native,
    enable_vision_llm: patch.enable_vision_llm !== undefined ? Boolean(patch.enable_vision_llm) : cur.enable_vision_llm,
    enable_tesseract_fallback: patch.enable_tesseract_fallback !== undefined ? Boolean(patch.enable_tesseract_fallback) : cur.enable_tesseract_fallback,
    preset_id: patch.preset_id !== undefined ? String(patch.preset_id || "").trim() : cur.preset_id,
    max_pdf_pages: patch.max_pdf_pages !== undefined ? Math.max(1, Math.min(20, Number(patch.max_pdf_pages) || 6)) : cur.max_pdf_pages,
  };
  await saveOpsSetting(db, OCR_SETTINGS_KEY, next);
  return next;
}

/**
 * Pure-Node .docx text extractor (reads word/document.xml from ZIP archive).
 */
export function extractDocxText(diskPath, maxChars = 40000) {
  try {
    const buf = readFileSync(diskPath);
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
      if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) return { text: "", pages: 0 };
    const cdSize = buf.readUInt32LE(eocd + 12);
    const cdOffset = buf.readUInt32LE(eocd + 16);
    let pos = cdOffset;
    while (pos < cdOffset + cdSize) {
      if (buf.readUInt32LE(pos) !== 0x02014b50) break;
      const method = buf.readUInt16LE(pos + 10);
      const compSize = buf.readUInt32LE(pos + 20);
      const nameLen = buf.readUInt16LE(pos + 28);
      const extraLen = buf.readUInt16LE(pos + 30);
      const commentLen = buf.readUInt16LE(pos + 32);
      const localOffset = buf.readUInt32LE(pos + 42);
      const entryName = buf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");
      pos += 46 + nameLen + extraLen + commentLen;
      if (entryName === "word/document.xml") {
        const lNameLen = buf.readUInt16LE(localOffset + 26);
        const lExtraLen = buf.readUInt16LE(localOffset + 28);
        const dataStart = localOffset + 30 + lNameLen + lExtraLen;
        const raw = buf.subarray(dataStart, dataStart + compSize);
        const xml = (method === 8 ? inflateRawSync(raw) : raw).toString("utf8");
        const plain = xml
          .replace(/<\/w:p>/g, "\n")
          .replace(/<\/w:tr>/g, "\n")
          .replace(/<\/w:tc>/g, "\t")
          .replace(/<[^>]+>/g, "")
          .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
          .replace(/\n{3,}/g, "\n\n")
          .trim()
          .slice(0, maxChars);
        return { text: plain, pages: 1 };
      }
    }
  } catch {}
  return { text: "", pages: 0 };
}

function decryptPresetSecret(encoded) {
  const keyPath = process.env.JOURNALBOT_AI_SECRET_KEY || "/data/journalbot/ai-settings.key";
  const encryptionKey = readFileSync(keyPath);
  const data = Buffer.from(encoded, "base64");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey, data.subarray(0, 12));
  decipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString("utf8");
}

let cachedAutoModel = { url: "", model: "", at: 0 };

async function discoverOpenAiCompatModel(baseUrl, apiKey) {
  if (cachedAutoModel.url === baseUrl && cachedAutoModel.model && Date.now() - cachedAutoModel.at < 300_000) {
    return cachedAutoModel.model;
  }
  try {
    const r = await fetch(`${baseUrl}/models`, {
      headers: { authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(10000),
    });
    if (r.ok) {
      const d = await r.json();
      const ids = (d.data || []).map((m) => String(m.id || "")).filter((id) => id && !/asr|tts|whisper|embed|voice/i.test(id));
      const picked =
        ids.find((id) => /omni|vision|vl|4o|gemini|claude/i.test(id)) ||
        ids.find((id) => /flash/i.test(id)) ||
        ids.find((id) => /pro|v2/i.test(id)) ||
        ids[0] || "";
      if (picked) {
        cachedAutoModel = { url: baseUrl, model: picked, at: Date.now() };
        return picked;
      }
    }
  } catch {}
  return "";
}

function resolveOpenMausBotActiveModel() {
  try {
    const ombDir = process.env.OPENMAUSBOT_DIR || "/data/.openmausbot";
    const botsPath = join(ombDir, "bots.json");
    if (!existsSync(botsPath)) return null;
    const botsRaw = JSON.parse(readFileSync(botsPath, "utf8"));
    const bots = Array.isArray(botsRaw) ? botsRaw : Object.values(botsRaw || {});
    let defBotId = "";
    try {
      const defCfg = JSON.parse(readFileSync(join(ombDir, "default-bot.json"), "utf8"));
      defBotId = String(defCfg?.places?.[""] || "");
    } catch {}
    const bot =
      bots.find((b) => defBotId && b?.id === defBotId) ||
      bots.find((b) => String(b?.name || "").toLowerCase() === "journalbot") ||
      bots[0];
    if (!bot) return null;
    const sel = bot.newThreadModel || bot.modelSelection || null;
    if (!sel || !sel.instanceId) return null;
    const instanceId = String(sel.instanceId);
    const model = String(sel.model || "").trim();
    if (instanceId === "codex" || instanceId === "chatgpt") {
      const codexHome = process.env.CODEX_HOME || "/data/.codex";
      if (existsSync(join(codexHome, "auth.json"))) {
        return {
          id: "openmausbot-codex",
          name: `OpenMausBot (${model || "codex"})`,
          provider: "codex_cli",
          model: model || "gpt-6-luna",
          codexHome,
        };
      }
    }
    // Check if instanceId points to a custom openai-compat provider in config.json
    const cfgPath = process.env.OPENMAUSBOT_CONFIG || join(ombDir, "config.json");
    if (existsSync(cfgPath)) {
      const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
      const inst = cfg?.instances?.[instanceId];
      if (inst?.driver === "openai-compat" && inst?.config?.url && inst?.config?.key) {
        return {
          id: `openmausbot-${instanceId}`,
          name: inst.displayName || instanceId,
          provider: "openai_compatible",
          baseUrl: String(inst.config.url).replace(/\/+$/, ""),
          model: model || "",
          apiKey: String(inst.config.key).trim(),
        };
      }
    }
  } catch {}
  return null;
}

async function resolveVisionPreset(db, preferredPresetId = "") {
  let row = null;
  if (preferredPresetId) {
    row = await db.get("SELECT * FROM ai_presets WHERE id=?", preferredPresetId);
    if (row && row.secret && row.model && row.base_url) {
      const apiKey = decryptPresetSecret(row.secret);
      if (apiKey) {
        return {
          id: row.id,
          name: row.name,
          provider: String(row.provider || "openai"),
          baseUrl: String(row.base_url || "").replace(/\/+$/, ""),
          model: String(row.model || ""),
          apiKey,
        };
      }
    }
  }

  // Primary default: use the active OpenMausBot-connected LLM (e.g., Codex gpt-6-luna)
  const ombActive = resolveOpenMausBotActiveModel();
  if (ombActive) {
    if (ombActive.provider === "openai_compatible" && !ombActive.model) {
      ombActive.model = (await discoverOpenAiCompatModel(ombActive.baseUrl, ombActive.apiKey)) || "mimo-v2-omni";
    }
    return ombActive;
  }

  // Secondary: default ai_presets row in PostgreSQL
  row = await db.get("SELECT * FROM ai_presets ORDER BY is_default DESC, name ASC LIMIT 1");
  if (row && row.secret && row.model && row.base_url) {
    const apiKey = decryptPresetSecret(row.secret);
    if (apiKey) {
      return {
        id: row.id,
        name: row.name,
        provider: String(row.provider || "openai"),
        baseUrl: String(row.base_url || "").replace(/\/+$/, ""),
        model: String(row.model || ""),
        apiKey,
      };
    }
  }

  // Tertiary fallback: OpenMausBot config.json openaiCompat
  try {
    const ombPath = process.env.OPENMAUSBOT_CONFIG || "/data/.openmausbot/config.json";
    const cfg = JSON.parse(readFileSync(ombPath, "utf8"));
    let baseUrl = String(cfg?.openaiCompat?.url || "").replace(/\/+$/, "");
    let apiKey = String(cfg?.openaiCompat?.key || "").trim();
    if ((!baseUrl || !apiKey) && cfg?.instances && typeof cfg.instances === "object") {
      for (const inst of Object.values(cfg.instances)) {
        if (inst?.driver === "openai-compat" && inst?.config?.url && inst?.config?.key) {
          baseUrl = String(inst.config.url).replace(/\/+$/, "");
          apiKey = String(inst.config.key).trim();
          break;
        }
      }
    }
    if (baseUrl && apiKey) {
      const model = (await discoverOpenAiCompatModel(baseUrl, apiKey)) || "mimo-v2-omni";
      return { id: "openmausbot-default", name: "OpenMausBot Provider", provider: "openai_compatible", baseUrl, model, apiKey };
    }
  } catch {}
  return null;
}

function runCodexVisionCli({ model, codexHome, imgBuf, mimeType, prompt, timeoutMs = 90000 }) {
  return new Promise((resolve, reject) => {
    const tmpDir = mkdtempSync(join(tmpdir(), "jb-codex-vocr-"));
    const ext = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
    const imgPath = join(tmpDir, `page.${ext}`);
    const outPath = join(tmpDir, "out.txt");
    writeFileSync(imgPath, imgBuf);

    const args = [
      "exec",
      "--ephemeral",
      "--skip-git-repo-check",
      "-s", "read-only",
      "-m", model,
      "-i", imgPath,
      "-o", outPath,
      prompt,
    ];
    const child = spawn("codex", args, {
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, CODEX_HOME: codexHome || "/data/.codex" },
    });
    let stderr = "";
    child.stderr.on("data", (d) => { stderr = (stderr + d.toString("utf8")).slice(-2000); });
    const timer = setTimeout(() => {
      try { child.kill("SIGKILL"); } catch {}
      try { rmSync(tmpDir, { recursive: true, force: true }); } catch {}
      reject(new Error(`Codex Vision timeout after ${timeoutMs}ms`));
    }, timeoutMs);

    child.on("error", (err) => {
      clearTimeout(timer);
      try { rmSync(tmpDir, { recursive: true, force: true }); } catch {}
      reject(err);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      let text = "";
      try {
        if (existsSync(outPath)) text = readFileSync(outPath, "utf8").trim();
      } catch {}
      try { rmSync(tmpDir, { recursive: true, force: true }); } catch {}
      if (text) return resolve(text);
      reject(new Error(`Codex Vision exited ${code}: ${stderr.slice(0, 260)}`));
    });
  });
}

/**
 * Call the configured Vision LLM with one base64 image buffer and return transcribed text.
 */
async function callVisionLlmOnImage(preset, imgBuf, mimeType = "image/jpeg", pageHint = "", customPrompt = "") {
  const basePrompt = customPrompt || VISION_OCR_PROMPT;
  const prompt = pageHint ? `${basePrompt}\n(${pageHint})` : basePrompt;
  if (preset.provider === "codex_cli") {
    return runCodexVisionCli({ model: preset.model, codexHome: preset.codexHome, imgBuf, mimeType, prompt, timeoutMs: 90000 });
  }
  const b64 = imgBuf.toString("base64");
  const timeout = AbortSignal.timeout(75000);

  if (preset.provider === "anthropic" || preset.provider === "anthropic_compatible") {
    const r = await fetch(`${preset.baseUrl}/messages`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": preset.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: preset.model,
        max_tokens: 2048,
        messages: [{
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mimeType, data: b64 } },
            { type: "text", text: prompt },
          ],
        }],
      }),
      signal: timeout,
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d?.error?.message || `Anthropic HTTP ${r.status}`);
    return (d.content || []).map((c) => c.text || "").join("\n").trim();
  }

  if (preset.provider === "gemini") {
    const endpoint = `${preset.baseUrl}/models/${encodeURIComponent(preset.model)}:generateContent`;
    const r = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": preset.apiKey },
      body: JSON.stringify({
        contents: [{
          parts: [
            { inline_data: { mime_type: mimeType, data: b64 } },
            { text: prompt },
          ],
        }],
      }),
      signal: timeout,
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d?.error?.message || `Gemini HTTP ${r.status}`);
    return (d.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("\n").trim();
  }

  // OpenAI-compatible chat/completions (OpenAI, MiMo, OpenRouter, Qwen, Kimi, Zhipu, DeepSeek, Groq, etc.)
  const r = await fetch(`${preset.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${preset.apiKey}`,
    },
    body: JSON.stringify({
      model: preset.model,
      max_tokens: 2400,
      messages: [{
        role: "user",
        content: [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: `data:${mimeType};base64,${b64}` } },
        ],
      }],
    }),
    signal: timeout,
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d?.error?.message || `Vision LLM HTTP ${r.status}`);
  return String(d.choices?.[0]?.message?.content || "").trim();
}

async function callVisionLlmWithRetry(preset, imgBuf, mimeType = "image/jpeg", pageHint = "", retries = 1, customPrompt = "") {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const out = await callVisionLlmOnImage(preset, imgBuf, mimeType, pageHint, customPrompt);
      if (out) return out;
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 2500));
      }
    }
  }
  if (lastErr) throw lastErr;
  return "";
}

function runCodexTextCli({ model, codexHome, prompt, timeoutMs = 120000 }) {
  return new Promise((resolve, reject) => {
    const tmpDir = mkdtempSync(join(tmpdir(), "jb-codex-txt-"));
    const outPath = join(tmpDir, "out.txt");
    const args = [
      "exec",
      "--ephemeral",
      "--skip-git-repo-check",
      "-s", "read-only",
      "-m", model,
      "-o", outPath,
      prompt,
    ];
    const child = spawn("codex", args, {
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, CODEX_HOME: codexHome || "/data/.codex" },
    });
    let stderr = "";
    child.stderr.on("data", (d) => { stderr = (stderr + d.toString("utf8")).slice(-2000); });
    const timer = setTimeout(() => {
      try { child.kill("SIGKILL"); } catch {}
      try { rmSync(tmpDir, { recursive: true, force: true }); } catch {}
      reject(new Error(`OpenMausBot LLM timeout after ${timeoutMs}ms`));
    }, timeoutMs);

    child.on("error", (err) => {
      clearTimeout(timer);
      try { rmSync(tmpDir, { recursive: true, force: true }); } catch {}
      reject(err);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      let text = "";
      try {
        if (existsSync(outPath)) text = readFileSync(outPath, "utf8").trim();
      } catch {}
      try { rmSync(tmpDir, { recursive: true, force: true }); } catch {}
      if (text) return resolve(text);
      reject(new Error(`OpenMausBot LLM exited ${code}: ${stderr.slice(0, 260)}`));
    });
  });
}

/**
 * Call the connected OpenMausBot LLM (or configured AI preset) with a text prompt.
 * Returns { text, model, provider }.
 */
export async function callConnectedTextLlm(db, { prompt, timeoutMs = 120000 } = {}) {
  const settings = await getOcrSettings(db);
  const preset = await resolveVisionPreset(db, settings.preset_id || "");
  if (!preset) {
    throw new Error("No OpenMausBot LLM provider is connected. Please connect an AI provider in OpenMausBot / Admin settings.");
  }
  const textPrompt = String(prompt || "").trim();
  if (!textPrompt) throw new Error("Prompt is empty");

  if (preset.provider === "codex_cli") {
    const text = await runCodexTextCli({ model: preset.model, codexHome: preset.codexHome, prompt: textPrompt, timeoutMs });
    return { text, model: preset.model, provider: "openmausbot_codex" };
  }

  const timeout = AbortSignal.timeout(timeoutMs);

  if (preset.provider === "anthropic" || preset.provider === "anthropic_compatible") {
    const r = await fetch(`${preset.baseUrl}/messages`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": preset.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: preset.model,
        max_tokens: 4096,
        messages: [{ role: "user", content: textPrompt }],
      }),
      signal: timeout,
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d?.error?.message || `Anthropic HTTP ${r.status}`);
    const text = (d.content || []).map((c) => c.text || "").join("\n").trim();
    return { text, model: preset.model, provider: preset.provider };
  }

  if (preset.provider === "gemini") {
    const endpoint = `${preset.baseUrl}/models/${encodeURIComponent(preset.model)}:generateContent`;
    const r = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": preset.apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: textPrompt }] }],
      }),
      signal: timeout,
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d?.error?.message || `Gemini HTTP ${r.status}`);
    const text = (d.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("\n").trim();
    return { text, model: preset.model, provider: "gemini" };
  }

  // OpenAI-compatible (OpenMausBot openai-compat, OpenAI, OpenRouter, DeepSeek, Kimi, Qwen, etc.)
  const r = await fetch(`${preset.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${preset.apiKey}`,
    },
    body: JSON.stringify({
      model: preset.model,
      max_tokens: 4096,
      messages: [{ role: "user", content: textPrompt }],
    }),
    signal: timeout,
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d?.error?.message || `LLM HTTP ${r.status}`);
  const text = String(d.choices?.[0]?.message?.content || "").trim();
  return { text, model: preset.model, provider: preset.provider };
}

export async function runTesseractAsync(imgPath) {
  for (const lang of ["chi_tra+eng", "eng"]) {
    try {
      const { stdout } = await execFileAsync("tesseract", [imgPath, "stdout", "-l", lang, "--psm", "6"], {
        encoding: "utf8",
        timeout: 25000,
        maxBuffer: 5 * 1024 * 1024,
      });
      if (String(stdout || "").trim()) return String(stdout).trim();
    } catch {}
  }
  return "";
}

async function renderPdfToJpegs(diskPath, maxPages = 6) {
  const tmpDir = mkdtempSync(join(tmpdir(), "jb-vocr-"));
  try {
    await execFileAsync("pdftoppm", ["-jpeg", "-r", "150", "-f", "1", "-l", String(maxPages), diskPath, join(tmpDir, "p")], { timeout: 30000 });
    const imgs = readdirSync(tmpDir).filter((x) => /\.jpe?g$/i.test(x)).sort();
    const buffers = imgs.map((img) => ({ name: img, path: join(tmpDir, img), buf: readFileSync(join(tmpDir, img)) }));
    return { tmpDir, buffers };
  } catch (e) {
    try { rmSync(tmpDir, { recursive: true, force: true }); } catch {}
    throw e;
  }
}

/**
 * Unified 3-Tier Smart Document Text Extractor.
 * - Native formats (.pdf, .xlsx, .docx, .csv, .txt) use Tier 1 when enable_tier1_native is ON.
 * - All other formats (images: .jpg/.png/.webp/etc.) and scanned PDFs (or ALL PDFs if Tier 1 is OFF)
 *   use Tier 2 Vision LLM OCR when enable_vision_llm is ON, falling back to Tier 3 Tesseract if enabled.
 */
export async function extractDocumentTextSmart(db, { diskPath, filename = "", mime = "", maxPages, forceVision = false, disableTesseract = false, customPrompt = "" } = {}) {
  const cfg = await getOcrSettings(db);
  const allowTesseract = Boolean(cfg.enable_tesseract_fallback) && !disableTesseract;
  const allowTier1Pdf = Boolean(cfg.enable_tier1_native) && !forceVision;
  const limitPages = Number(maxPages || cfg.max_pdf_pages || 6);
  const lower = String(filename || "").toLowerCase();
  const mimeL = String(mime || "").toLowerCase();

  const isPdf = mimeL === "application/pdf" || lower.endsWith(".pdf");
  const isXlsx = mimeL.includes("spreadsheetml") || lower.endsWith(".xlsx");
  const isDocx = mimeL.includes("wordprocessingml") || lower.endsWith(".docx");
  const isPlain = mimeL.startsWith("text/") || mimeL === "application/csv" || /\.(csv|txt)$/i.test(lower);

  // Structured non-PDF digital formats (.xlsx, .docx, .csv, .txt)
  if (isXlsx) {
    const x = extractXlsxText(diskPath, 40000);
    return { text: x.text || "", pages: x.pages || 1, isScanned: (x.text || "").replace(/\s+/g, "").length < 10, ocrUsed: false, engine: "tier1_xlsx" };
  }
  if (isDocx) {
    const d = extractDocxText(diskPath, 40000);
    return { text: d.text || "", pages: d.pages || 1, isScanned: (d.text || "").replace(/\s+/g, "").length < 10, ocrUsed: false, engine: "tier1_docx" };
  }
  if (isPlain) {
    const t = readFileSync(diskPath, "utf8").slice(0, 40000);
    return { text: t, pages: 1, isScanned: false, ocrUsed: false, engine: "tier1_text" };
  }

  // PDF files: Tier 1 pdftotext first (if enabled and not forceVision), else Vision LLM OCR -> Tesseract fallback
  if (isPdf) {
    let pages = 0;
    let text = "";
    if (allowTier1Pdf) {
      try {
        const { stdout } = await execFileAsync("pdftotext", ["-layout", diskPath, "-"], { encoding: "utf8", timeout: 15000, maxBuffer: 5 * 1024 * 1024 });
        const p = String(stdout || "").split("\f").map((x) => x.trim()).filter(Boolean);
        pages = p.length;
        text = p.map((body, i) => `--- Page ${i + 1} ---\n${body}`).join("\n\n");
        if (text.replace(/\s+/g, "").length >= 40) {
          return { text, pages, isScanned: false, ocrUsed: false, engine: "tier1_pdftotext", structured: null };
        }
      } catch {}
    }

    // Scanned PDF OR Tier 1 disabled OR forceVision -> render to JPEG pages and run Tier 2 Vision LLM (fallback Tier 3 Tesseract unless disabled)
    let rendered = null;
    try {
      rendered = await renderPdfToJpegs(diskPath, limitPages);
      const imgs = rendered.buffers;
      pages = Math.max(pages, imgs.length);

      if ((cfg.enable_vision_llm || forceVision) && imgs.length) {
        try {
          const preset = await resolveVisionPreset(db, cfg.preset_id);
          if (preset) {
            const parts = [];
            const pageOutputs = [];
            let combinedStructured = null;
            for (let i = 0; i < imgs.length; i++) {
              try {
                const out = await callVisionLlmWithRetry(preset, imgs[i].buf, "image/jpeg", `PDF Page ${i + 1} of ${imgs.length}: ${filename}`, 1, customPrompt);
                if (out) {
                  pageOutputs.push(out);
                  const { cleanText, structured } = parseAuditJsonFromVisionText(out);
                  combinedStructured = mergeStructured(combinedStructured, structured);
                  parts.push(`--- Page ${i + 1} (Vision LLM OCR) ---\n${cleanText}`);
                }
              } catch (pgErr) {
                console.warn(`[vision-ocr] page ${i + 1} error:`, pgErr?.message || pgErr);
              }
            }
            if (parts.length) {
              return { text: parts.join("\n\n").slice(0, 40000), pages, pageOutputs, isScanned: true, ocrUsed: true, engine: `${preset.provider === "codex_cli" ? "openmausbot_codex" : "tier2_vision_llm"}:${preset.model}`, structured: combinedStructured };
            }
          }
        } catch (err) { console.warn("[vision-ocr] pdf error:", err?.message || err); }
      }

      if (allowTesseract && imgs.length) {
        const parts = [];
        for (let i = 0; i < imgs.length; i++) {
          const out = await runTesseractAsync(imgs[i].path);
          if (out) parts.push(`--- Page ${i + 1} (Tesseract OCR) ---\n${out}`);
        }
        if (parts.length) {
          return { text: parts.join("\n\n").slice(0, 40000), pages, isScanned: true, ocrUsed: true, engine: "tier3_tesseract", structured: null };
        }
      }
    } catch {} finally {
      if (rendered?.tmpDir) {
        try { rmSync(rendered.tmpDir, { recursive: true, force: true }); } catch {}
      }
    }
    return { text, pages, isScanned: true, ocrUsed: false, engine: "none", structured: null };
  }

  // ALL OTHER FORMATS (images: .jpg, .jpeg, .png, .webp, .bmp, .tif, etc.) -> Tier 2 Vision LLM OCR first!
  const imgMime = mimeL.startsWith("image/")
    ? mimeL
    : lower.endsWith(".png") ? "image/png" : lower.endsWith(".webp") ? "image/webp" : "image/jpeg";

  if (cfg.enable_vision_llm || forceVision) {
    try {
      const preset = await resolveVisionPreset(db, cfg.preset_id);
      if (preset) {
        const imgBuf = readFileSync(diskPath);
        const out = await callVisionLlmWithRetry(preset, imgBuf, imgMime, `Image document: ${filename}`, 1);
        if (out) {
          const { cleanText, structured } = parseAuditJsonFromVisionText(out);
          return { text: `--- Image (Vision LLM OCR) ---\n${cleanText}`.slice(0, 40000), pages: 1, isScanned: true, ocrUsed: true, engine: `${preset.provider === "codex_cli" ? "openmausbot_codex" : "tier2_vision_llm"}:${preset.model}`, structured };
        }
      }
    } catch (err) { console.warn("[vision-ocr] image error:", err?.message || err); }
  }

  if (allowTesseract) {
    const out = await runTesseractAsync(diskPath);
    if (out) {
      return { text: `--- Image (Tesseract OCR) ---\n${out}`.slice(0, 40000), pages: 1, isScanned: true, ocrUsed: true, engine: "tier3_tesseract", structured: null };
    }
  }

  return { text: "", pages: 1, isScanned: true, ocrUsed: false, engine: "none", structured: null };
}
