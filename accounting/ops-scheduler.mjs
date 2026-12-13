// JournalBot Operations Scheduler: Automated Backups, Restore Drill, Repeating Docs, Auto-Reversals & SMTP Config.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { createBackup, verifyBackup } from "./backup.mjs";
import { createBooksModules } from "./books-modules.js";
import { Trade } from "./trade.js";

const DEFAULT_DATA_DIR = process.env.JOURNALBOT_DATA_DIR || "/data/journalbot";

export const DEFAULT_BACKUP_CONFIG = {
  enabled: true,
  frequency: "daily", // "daily" | "weekly" | "manual"
  time_hm: "02:00",   // Local/HKT time HH:MM
  retention_days: 30,
  backup_dir: join(DEFAULT_DATA_DIR, "backups"),
  last_run_at: null,
  last_status: null,
  last_file: null,
  last_error: null,
};

export const DEFAULT_AUTOMATION_CONFIG = {
  enabled: true,
  repeating_enabled: true,
  auto_reverse_enabled: true,
  time_hm: "00:15",
  last_run_at: null,
  last_status: null,
  last_summary: null,
};

export const DEFAULT_SMTP_CONFIG = {
  enabled: false,
  host: "",
  port: 587,
  secure: false,
  user: "",
  pass_enc: "",
  from_name: "JournalBot",
  from_email: "",
  reply_to: "",
};

function getEncryptionKey() {
  const secretPath = join(DEFAULT_DATA_DIR, "ops-secrets.key");
  try {
    return readFileSync(secretPath);
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    mkdirSync(DEFAULT_DATA_DIR, { recursive: true, mode: 0o700 });
    const k = randomBytes(32);
    try { writeFileSync(secretPath, k, { mode: 0o600, flag: "wx" }); } catch (err) { if (err.code !== "EEXIST") throw err; }
    return readFileSync(secretPath);
  }
}

export function encryptSecret(plain) {
  if (!plain) return "";
  const key = getEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), enc]).toString("base64");
}

export function decryptSecret(b64) {
  if (!b64) return "";
  const key = getEncryptionKey();
  const data = Buffer.from(b64, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key, data.subarray(0, 12));
  decipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString("utf8");
}

function todayLocal() {
  const d = new Date(Date.now() + 8 * 3600 * 1000); // HKT (UTC+8)
  return d.toISOString().slice(0, 10);
}

function nowLocalHM() {
  const d = new Date(Date.now() + 8 * 3600 * 1000);
  return d.toISOString().slice(11, 16);
}

export async function getOpsSetting(db, key, defaults) {
  const row = await db.get("SELECT value_json FROM ops_settings WHERE key=?", key);
  if (!row) return { ...defaults };
  try { return { ...defaults, ...JSON.parse(row.value_json) }; } catch { return { ...defaults }; }
}

export async function saveOpsSetting(db, key, value) {
  await db.run(
    "INSERT INTO ops_settings (key, value_json, updated_at) VALUES (?, ?, NOW()) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=NOW()",
    key,
    JSON.stringify(value)
  );
  return value;
}

export async function getAllOpsConfig(db) {
  const [backup, automation, smtpRaw] = await Promise.all([
    getOpsSetting(db, "backup_config", DEFAULT_BACKUP_CONFIG),
    getOpsSetting(db, "automation_config", DEFAULT_AUTOMATION_CONFIG),
    getOpsSetting(db, "smtp_config", DEFAULT_SMTP_CONFIG),
  ]);
  const smtp = { ...smtpRaw, has_password: Boolean(smtpRaw.pass_enc) };
  delete smtp.pass_enc;
  return { backup, automation, smtp };
}

export async function updateBackupConfig(db, input = {}) {
  const cur = await getOpsSetting(db, "backup_config", DEFAULT_BACKUP_CONFIG);
  const freq = ["daily", "weekly", "manual"].includes(input.frequency) ? input.frequency : cur.frequency;
  const time_hm = /^\d{2}:\d{2}$/.test(String(input.time_hm || "")) ? String(input.time_hm) : cur.time_hm;
  const retention_days = Math.min(365, Math.max(1, Number(input.retention_days || cur.retention_days || 30)));
  const next = {
    ...cur,
    enabled: input.enabled !== undefined ? Boolean(input.enabled) : cur.enabled,
    frequency: freq,
    time_hm,
    retention_days,
    backup_dir: typeof input.backup_dir === "string" && input.backup_dir.trim() ? resolve(input.backup_dir.trim()) : cur.backup_dir,
  };
  return saveOpsSetting(db, "backup_config", next);
}

export async function updateAutomationConfig(db, input = {}) {
  const cur = await getOpsSetting(db, "automation_config", DEFAULT_AUTOMATION_CONFIG);
  const time_hm = /^\d{2}:\d{2}$/.test(String(input.time_hm || "")) ? String(input.time_hm) : cur.time_hm;
  const next = {
    ...cur,
    enabled: input.enabled !== undefined ? Boolean(input.enabled) : cur.enabled,
    repeating_enabled: input.repeating_enabled !== undefined ? Boolean(input.repeating_enabled) : cur.repeating_enabled,
    auto_reverse_enabled: input.auto_reverse_enabled !== undefined ? Boolean(input.auto_reverse_enabled) : cur.auto_reverse_enabled,
    time_hm,
  };
  return saveOpsSetting(db, "automation_config", next);
}

export async function updateSmtpConfig(db, input = {}) {
  const cur = await getOpsSetting(db, "smtp_config", DEFAULT_SMTP_CONFIG);
  const next = {
    ...cur,
    enabled: input.enabled !== undefined ? Boolean(input.enabled) : cur.enabled,
    host: input.host !== undefined ? String(input.host || "").trim() : cur.host,
    port: input.port !== undefined ? Math.min(65535, Math.max(1, Number(input.port) || 587)) : cur.port,
    secure: input.secure !== undefined ? Boolean(input.secure) : cur.secure,
    user: input.user !== undefined ? String(input.user || "").trim() : cur.user,
    pass_enc: input.password ? encryptSecret(input.password) : cur.pass_enc,
    from_name: input.from_name !== undefined ? String(input.from_name || "").trim() : cur.from_name,
    from_email: input.from_email !== undefined ? String(input.from_email || "").trim() : cur.from_email,
    reply_to: input.reply_to !== undefined ? String(input.reply_to || "").trim() : cur.reply_to,
  };
  await saveOpsSetting(db, "smtp_config", next);
  const safe = { ...next, has_password: Boolean(next.pass_enc) };
  delete safe.pass_enc;
  return safe;
}

async function recordJobRun(db, jobType, fn) {
  const start = await db.insert(
    "INSERT INTO ops_job_runs (job_type, status, started_at, summary) VALUES (?, 'running', NOW(), '')",
    jobType
  );
  const runId = start.lastInsertRowid;
  try {
    const result = await fn();
    await db.run(
      "UPDATE ops_job_runs SET status='ok', finished_at=NOW(), summary=?, details_json=? WHERE id=?",
      String(result?.summary || "Completed"),
      JSON.stringify(result || {}),
      runId
    );
    return { run_id: runId, status: "ok", ...result };
  } catch (err) {
    await db.run(
      "UPDATE ops_job_runs SET status='error', finished_at=NOW(), summary=?, details_json=? WHERE id=?",
      String(err?.message || err),
      JSON.stringify({ error: String(err?.message || err) }),
      runId
    );
    throw err;
  }
}

export async function listJobRuns(db, limit = 50) {
  return db.all(
    "SELECT id, job_type, status, started_at, finished_at, summary FROM ops_job_runs ORDER BY id DESC LIMIT ?",
    Math.min(200, Math.max(1, Number(limit) || 50))
  );
}

export function listBackups(backupDir) {
  if (!backupDir || !existsSync(backupDir)) return [];
  const entries = readdirSync(backupDir).filter((name) => /^backup-\d{8}-\d{6}$/.test(name)).sort().reverse();
  return entries.map((name) => {
    const dir = join(backupDir, name);
    let manifest = null;
    try { manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")); } catch {}
    let totalBytes = 0;
    try {
      if (manifest?.dump?.size) totalBytes += Number(manifest.dump.size);
      for (const f of manifest?.client_files || []) totalBytes += Number(f.size || 0);
    } catch {}
    return {
      name,
      created_at: manifest?.created_at || statSync(dir).mtime.toISOString(),
      engine: manifest?.engine || "postgresql",
      dump_size: manifest?.dump?.size || 0,
      total_size: totalBytes,
      files_count: (manifest?.client_files || []).length,
    };
  });
}

function pruneOldBackups(backupDir, retentionDays) {
  if (!existsSync(backupDir) || !retentionDays || retentionDays < 1) return 0;
  const cutoff = Date.now() - retentionDays * 86400 * 1000;
  let removed = 0;
  for (const name of readdirSync(backupDir)) {
    if (!/^backup-\d{8}-\d{6}$/.test(name)) continue;
    const full = join(backupDir, name);
    try {
      const st = statSync(full);
      if (st.isDirectory() && st.mtimeMs < cutoff) {
        rmSync(full, { recursive: true, force: true });
        removed++;
      }
    } catch {}
  }
  return removed;
}

export async function runBackupNow(db, { dataDir = DEFAULT_DATA_DIR, databaseUrl = process.env.DATABASE_URL, schema = db.schema || null } = {}) {
  const cfg = await getOpsSetting(db, "backup_config", DEFAULT_BACKUP_CONFIG);
  mkdirSync(cfg.backup_dir, { recursive: true, mode: 0o700 });
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
  const name = `backup-${stamp}`;
  const outDir = join(cfg.backup_dir, name);

  try {
    const res = await recordJobRun(db, "backup", async () => {
      const manifest = createBackup(dataDir, outDir, { databaseUrl, schema });
      const pruned = pruneOldBackups(cfg.backup_dir, cfg.retention_days);
      return {
        name,
        path: outDir,
        dump_size: manifest.dump.size,
        files: manifest.client_files.length,
        pruned,
        summary: `Created ${name} (${(manifest.dump.size / 1024).toFixed(1)} KB dump, ${manifest.client_files.length} files${pruned ? `, pruned ${pruned} old` : ""})`,
      };
    });
    await saveOpsSetting(db, "backup_config", {
      ...cfg,
      last_run_at: new Date().toISOString(),
      last_status: "ok",
      last_file: name,
      last_error: null,
    });
    return res;
  } catch (err) {
    await saveOpsSetting(db, "backup_config", {
      ...cfg,
      last_run_at: new Date().toISOString(),
      last_status: "error",
      last_error: String(err?.message || err),
    });
    throw err;
  }
}

export async function runRestoreDrill(db, backupName) {
  const cfg = await getOpsSetting(db, "backup_config", DEFAULT_BACKUP_CONFIG);
  const safe = basename(String(backupName || ""));
  if (!/^backup-\d{8}-\d{6}$/.test(safe)) throw new Error("Invalid backup name.");
  const targetDir = join(cfg.backup_dir, safe);
  if (!existsSync(targetDir)) throw new Error(`Backup not found: ${safe}`);
  return recordJobRun(db, "restore_drill", async () => {
    const check = verifyBackup(targetDir);
    return {
      name: safe,
      ...check,
      summary: `Restore drill PASSED for ${safe}: ${check.toc_entries} PostgreSQL objects, ${check.files_verified} files verified`,
    };
  });
}

export async function runScheduledAutomation(ledger, { asOf = todayLocal(), repeating = true, autoReverse = true } = {}) {
  const db = ledger.db;
  const cfg = await getOpsSetting(db, "automation_config", DEFAULT_AUTOMATION_CONFIG);
  const books = createBooksModules(ledger);
  const trade = new Trade(ledger);

  try {
    const res = await recordJobRun(db, "automation", async () => {
      const clients = await db.all("SELECT id, name FROM clients ORDER BY id");
      const reversed = [];
      const generated = [];
      const errors = [];

      for (const c of clients) {
        if (autoReverse) {
          try {
            const revRes = await ledger.processDueReversals(c.id, { as_of: asOf });
            for (const entry of revRes?.entries || []) {
              reversed.push({ client: c.name, reversal_entry: entry.entry_no, date: entry.date });
            }
          } catch (e) {
            errors.push({ client: c.name, type: "auto_reverse", error: e.message });
          }
        }
        if (repeating) {
          try {
            const gen = await books.generate_repeating(c.id, { as_of: asOf, limit: 50 });
            const items = Array.isArray(gen) ? gen : (gen?.items || []);
            for (const item of items) {
              if ((item.kind === "invoice" || item.kind === "bill") && item.payload && Array.isArray(item.payload.lines) && item.payload.lines.length) {
                const contact = item.payload.contact || item.payload.customer || item.payload.supplier;
                if (contact) {
                  try {
                    const draft = await trade.createDraft(c.id, item.kind, {
                      contact,
                      date: item.date || asOf,
                      due_date: item.payload.due_date || undefined,
                      memo: item.payload.memo || `Repeating ${item.kind}`,
                      currency: item.payload.currency || undefined,
                      tax_mode: item.payload.tax_mode || undefined,
                      lines: item.payload.lines,
                    });
                    generated.push({ client: c.name, kind: item.kind, number: draft.number, date: item.date });
                    continue;
                  } catch (e) {
                    errors.push({ client: c.name, type: `repeating_${item.kind}`, error: e.message });
                  }
                }
              }
              generated.push({ client: c.name, ...item });
            }
          } catch (e) {
            errors.push({ client: c.name, type: "repeating", error: e.message });
          }
        }
      }

      const summary = `Auto-reversed ${reversed.length} journal(s), generated ${generated.length} repeating doc(s)${errors.length ? `, ${errors.length} error(s)` : ""}`;
      return { as_of: asOf, reversed, generated, errors, summary };
    });

    await saveOpsSetting(db, "automation_config", {
      ...cfg,
      last_run_at: new Date().toISOString(),
      last_status: res.errors?.length ? "partial" : "ok",
      last_summary: res.summary,
    });
    return res;
  } catch (err) {
    await saveOpsSetting(db, "automation_config", {
      ...cfg,
      last_run_at: new Date().toISOString(),
      last_status: "error",
      last_summary: String(err?.message || err),
    });
    throw err;
  }
}

export function startOpsScheduler(ledger, { dataDir = DEFAULT_DATA_DIR } = {}) {
  let busy = false;
  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      const db = ledger.db;
      const today = todayLocal();
      const hm = nowLocalHM();

      // 1. Check scheduled backup
      const bcfg = await getOpsSetting(db, "backup_config", DEFAULT_BACKUP_CONFIG);
      if (bcfg.enabled && bcfg.frequency !== "manual" && hm >= bcfg.time_hm) {
        const lastDate = bcfg.last_run_at ? new Date(new Date(bcfg.last_run_at).getTime() + 8 * 3600 * 1000).toISOString().slice(0, 10) : null;
        const dueDaily = bcfg.frequency === "daily" && lastDate !== today;
        const dueWeekly = bcfg.frequency === "weekly" && (!bcfg.last_run_at || (Date.now() - new Date(bcfg.last_run_at).getTime()) >= 6.5 * 86400 * 1000);
        if (dueDaily || dueWeekly) {
          await runBackupNow(db, { dataDir }).catch((e) => console.error("Scheduled backup failed:", e.message));
        }
      }

      // 2. Check scheduled automation (repeating docs + auto-reversals)
      const acfg = await getOpsSetting(db, "automation_config", DEFAULT_AUTOMATION_CONFIG);
      if (acfg.enabled && (acfg.repeating_enabled || acfg.auto_reverse_enabled) && hm >= acfg.time_hm) {
        const lastDate = acfg.last_run_at ? new Date(new Date(acfg.last_run_at).getTime() + 8 * 3600 * 1000).toISOString().slice(0, 10) : null;
        if (lastDate !== today) {
          await runScheduledAutomation(ledger, {
            asOf: today,
            repeating: acfg.repeating_enabled,
            autoReverse: acfg.auto_reverse_enabled,
          }).catch((e) => console.error("Scheduled automation failed:", e.message));
        }
      }
    } catch (e) {
      console.error("Ops scheduler tick error:", e.message);
    } finally {
      busy = false;
    }
  };
  const timer = setInterval(tick, 60_000);
  if (timer.unref) timer.unref();
  return () => clearInterval(timer);
}
