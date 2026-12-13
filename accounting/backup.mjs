// Offline, verified accounting backup. Run only with all accounting/file writers stopped.
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomUUID } from 'node:crypto';
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [command, sourceArg, destinationArg] = process.argv.slice(2);
if (!['create', 'restore'].includes(command) || !sourceArg || !destinationArg) {
  console.error('Usage: node backup.mjs create <offline-data-directory> <new-backup-directory>\n       node backup.mjs restore <backup-directory> <new-restore-directory>');
  process.exit(2);
}
const source = resolve(sourceArg), destination = resolve(destinationArg);
if (existsSync(destination) || destination === source || destination.startsWith(source + '/')) throw new Error('Destination must be a new directory outside the source.');
const temporary = destination + '.tmp-' + randomUUID();
const digest = path => createHash('sha256').update(readFileSync(path)).digest('hex');
function verify(path) {
  const manifest = JSON.parse(readFileSync(join(path, 'manifest.json'), 'utf8'));
  if (manifest.version !== 1 || !Array.isArray(manifest.files)) throw new Error('Invalid backup manifest.');
  const recordedIds = manifest.files.map(file => file.id).sort();
  if (new Set(recordedIds).size !== recordedIds.length || JSON.stringify(readdirSync(join(path, 'client-files')).sort()) !== JSON.stringify(recordedIds)) throw new Error('Unexpected, missing or duplicate files in backup.');
  for (const file of manifest.files) {
    if (!/^[a-f0-9-]{36}$/.test(file.id) || !/^[a-f0-9]{64}$/.test(file.sha256)) throw new Error('Invalid file entry.');
    const name = join(path, 'client-files', file.id);
    if (!lstatSync(name).isFile() || digest(name) !== file.sha256) throw new Error('File missing or damaged: ' + file.id);
  }
  if (digest(join(path, 'accounting.db')) !== manifest.database_sha256) throw new Error('Database checksum mismatch.');
  const db = new DatabaseSync(join(path, 'accounting.db'), { readOnly: true });
  try {
    if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw new Error('Database integrity check failed.');
    const ids = db.prepare('SELECT id FROM client_files ORDER BY id').all().map(r => r.id);
    if (JSON.stringify(ids) !== JSON.stringify(recordedIds)) throw new Error('Database and file manifest do not match.');
  } finally { db.close(); }
}
try {
  mkdirSync(temporary, { mode: 0o700 });
  if (command === 'create') {
    const input = join(source, 'accounting.db');
    if (!existsSync(input)) throw new Error('Accounting database not found.');
    const db = new DatabaseSync(input, { readOnly: true });
    try { db.exec("VACUUM INTO '" + join(temporary, 'accounting.db').replaceAll("'", "''") + "'"); } finally { db.close(); }
    mkdirSync(join(temporary, 'client-files'), { mode: 0o700 });
    const snapshot = new DatabaseSync(join(temporary, 'accounting.db'), { readOnly: true });
    let ids;
    try { ids = snapshot.prepare('SELECT id FROM client_files ORDER BY id').all().map(r => r.id); } finally { snapshot.close(); }
    const files = ids.map(id => {
      if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error('Invalid file identifier.');
      const from = join(source, 'client-files', id), to = join(temporary, 'client-files', id);
      if (!lstatSync(from).isFile()) throw new Error('File missing or invalid: ' + id);
      cpSync(from, to, { errorOnExist: true });
      return { id, sha256: digest(to) };
    });
    writeFileSync(join(temporary, 'manifest.json'), JSON.stringify({ version: 1, created_at: new Date().toISOString(), database_sha256: digest(join(temporary, 'accounting.db')), files }, null, 2), { mode: 0o600 });
  } else {
    verify(source);
    for (const name of ['accounting.db', 'client-files', 'manifest.json']) cpSync(join(source, name), join(temporary, name), { recursive: true, errorOnExist: true });
  }
  verify(temporary);
  renameSync(temporary, destination);
  console.log(command === 'create' ? 'Verified backup created: ' + destination : 'Verified restore staged: ' + destination);
} catch (error) { rmSync(temporary, { recursive: true, force: true }); console.error(error.message); process.exitCode = 1; }
