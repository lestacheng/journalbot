#!/usr/bin/env node
// JournalBot PostgreSQL online backup & restore (pg_dump custom format + client-files SHA-256 verification).
// Usage:
//   node accounting/backup.mjs create <files-dir> <new-backup-dir> [--schema <schema>]
//   node accounting/backup.mjs restore <backup-dir> <new-files-dir> [--schema <schema>]
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const sha256 = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");

function parseArgs(argv) {
  const pos = [];
  let schema = process.env.JOURNALBOT_PG_SCHEMA || null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--schema" && argv[i + 1]) { schema = argv[++i]; continue; }
    pos.push(argv[i]);
  }
  return { cmd: pos[0], src: pos[1], dst: pos[2], schema };
}

function listFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => statSync(join(dir, f)).isFile())
    .sort();
}

export function createBackup(filesDir, outDir, { databaseUrl = process.env.DATABASE_URL, schema = null } = {}) {
  if (!databaseUrl) throw new Error("DATABASE_URL is required for PostgreSQL backup.");
  if (existsSync(outDir)) throw new Error(`Backup directory already exists: ${outDir}`);
  mkdirSync(outDir, { recursive: true, mode: 0o700 });
  const dumpFile = join(outDir, "journalbot.dump");
  const pgArgs = ["--format=custom", "--no-owner", "--no-privileges", "-f", dumpFile];
  if (schema) pgArgs.push("-n", schema);
  pgArgs.push(databaseUrl);
  execFileSync("pg_dump", pgArgs, { stdio: "pipe" });

  const filesOut = join(outDir, "client-files");
  mkdirSync(filesOut, { recursive: true, mode: 0o700 });
  const fileManifest = [];
  const srcFilesDir = existsSync(join(filesDir, "client-files")) ? join(filesDir, "client-files") : filesDir;
  for (const name of listFiles(srcFilesDir)) {
    const src = join(srcFilesDir, name);
    const dst = join(filesOut, name);
    cpSync(src, dst);
    fileManifest.push({ name, size: statSync(dst).size, sha256: sha256(dst) });
  }
  const manifest = {
    version: 2,
    engine: "postgresql",
    schema: schema || "public",
    created_at: new Date().toISOString(),
    dump: { file: "journalbot.dump", size: statSync(dumpFile).size, sha256: sha256(dumpFile) },
    client_files: fileManifest,
  };
  writeFileSync(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2), { mode: 0o600 });
  return manifest;
}

export function verifyBackup(backupDir) {
  const manifestPath = join(backupDir, "manifest.json");
  if (!existsSync(manifestPath)) throw new Error("manifest.json not found in backup directory.");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const dumpFile = join(backupDir, manifest.dump.file);
  if (!existsSync(dumpFile)) throw new Error(`Dump file missing: ${manifest.dump.file}`);
  if (sha256(dumpFile) !== manifest.dump.sha256) throw new Error("Backup dump SHA-256 checksum mismatch.");
  let verifiedFiles = 0;
  for (const f of manifest.client_files || []) {
    const p = join(backupDir, "client-files", f.name);
    if (!existsSync(p)) throw new Error(`Backup client file missing: ${f.name}`);
    if (sha256(p) !== f.sha256) throw new Error(`Backup client file checksum mismatch: ${f.name}`);
    verifiedFiles++;
  }
  // Verify pg_dump archive readability via pg_restore --list (non-destructive)
  const toc = execFileSync("pg_restore", ["--list", dumpFile], { stdio: "pipe" }).toString("utf8");
  const tocEntries = toc.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith(";")).length;
  return {
    verified: true,
    engine: manifest.engine || "postgresql",
    schema: manifest.schema || "public",
    created_at: manifest.created_at,
    dump_size: manifest.dump.size,
    toc_entries: tocEntries,
    files_verified: verifiedFiles,
  };
}

export function restoreBackup(backupDir, targetFilesDir, { databaseUrl = process.env.DATABASE_URL, schema = null } = {}) {
  if (!databaseUrl) throw new Error("DATABASE_URL is required for PostgreSQL restore.");
  const manifest = JSON.parse(readFileSync(join(backupDir, "manifest.json"), "utf8"));
  const dumpFile = join(backupDir, manifest.dump.file);
  if (sha256(dumpFile) !== manifest.dump.sha256) throw new Error("Backup dump checksum mismatch; restore aborted.");
  for (const f of manifest.client_files || []) {
    const p = join(backupDir, "client-files", f.name);
    if (!existsSync(p) || sha256(p) !== f.sha256) throw new Error(`Backup file damaged or missing: ${f.name}`);
  }
  const pgArgs = ["--no-owner", "--no-privileges", "--clean", "--if-exists", "-d", databaseUrl];
  if (schema) pgArgs.push("-n", schema);
  pgArgs.push(dumpFile);
  execFileSync("pg_restore", pgArgs, { stdio: "pipe" });

  const dstFiles = join(targetFilesDir, "client-files");
  mkdirSync(dstFiles, { recursive: true, mode: 0o700 });
  for (const f of manifest.client_files || []) {
    cpSync(join(backupDir, "client-files", f.name), join(dstFiles, f.name));
  }
  return { restored: true, files: (manifest.client_files || []).length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { cmd, src, dst, schema } = parseArgs(process.argv.slice(2));
  if (!["create", "restore"].includes(cmd) || !src || !dst) {
    console.error("Usage: node accounting/backup.mjs create <data-dir> <new-backup-dir> [--schema <schema>]");
    console.error("       node accounting/backup.mjs restore <backup-dir> <new-restore-dir> [--schema <schema>]");
    process.exit(2);
  }
  if (cmd === "create") {
    const m = createBackup(resolve(src), resolve(dst), { schema });
    console.log(JSON.stringify({ ok: true, engine: "postgresql", files: m.client_files.length }));
  } else {
    const r = restoreBackup(resolve(src), resolve(dst), { schema });
    console.log(JSON.stringify({ ok: true, ...r }));
  }
}
