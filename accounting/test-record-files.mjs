import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';
import { openDb } from './db.js';

const listener = createServer();
await new Promise((resolve, reject) => listener.once('error', reject).listen(0, '127.0.0.1', resolve));
const port = listener.address().port;
await new Promise(resolve => listener.close(resolve));
const dir = mkdtempSync(join(tmpdir(), 'journalbot-record-files-'));
const schema = `test_recfiles_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
const server = spawn(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'server.js')], {
  env: { ...process.env, JOURNALBOT_PG_SCHEMA: schema, JOURNALBOT_FILES_DIR: join(dir, 'client-files'), JOURNALBOT_ACCOUNTING_PORT: String(port) },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const root = `http://127.0.0.1:${port}/books/`;
async function request(path, body, method = 'POST') {
  const response = await fetch(root + path, { method, headers: { 'content-type': 'application/json', 'x-journalbot-user-id': '42', 'x-journalbot-username': 'tester' }, body: JSON.stringify(body) });
  return { status: response.status, body: await response.json() };
}
try {
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) {
    if (server.exitCode !== null) throw new Error('Isolated server exited during startup');
    try { ready = (await fetch(root + 'health')).ok; } catch { await new Promise(resolve => setTimeout(resolve, 50)); }
  }
  if (!ready) throw new Error('Isolated server did not start');
  const a = (await request('api/create_client', { name: 'Link test A' })).body.id;
  const b = (await request('api/create_client', { name: 'Link test B' })).body.id;
  await request('api/draft_invoice', { client: a, customer: 'Buyer', number: 'I1', date: '2026-01-01', lines: [{ account: '4000', description: 'Sale', amount: 100 }] });
  const history = await (await fetch(root + 'document-history?' + new URLSearchParams({ client: a, kind: 'invoice', number: 'I1' }))).json();
  assert.equal(history.length, 1);
  assert.equal(history[0].actor_name, 'tester');
  assert.equal(JSON.parse(history[0].after_json).number, 'I1');
  assert.equal(history[0].before_json, null);
  assert.equal((await request('api/update_draft_invoice', { client: a, number: 'I1', memo: 'Updated' })).status, 200);
  const updated = await (await fetch(root + 'document-history?' + new URLSearchParams({ client: a, kind: 'invoice', number: 'I1' }))).json();
  assert.equal(updated.length, 2);
  assert.equal(JSON.parse(updated[0].before_json).memo || '', '');
  assert.equal(JSON.parse(updated[0].after_json).memo, 'Updated');
  assert.equal((await request('api/update_draft_invoice', { client: a, number: 'I1', date: 'bad' })).status, 400);
  assert.equal((await (await fetch(root + 'document-history?' + new URLSearchParams({ client: a, kind: 'invoice', number: 'I1' }))).json()).length, 2);
  await request('api/draft_bill', { client: a, supplier: 'Seller', number: 'B1', date: '2026-01-01', lines: [{ account: '5100', description: 'Rent', amount: 25 }] });
  const line = (await request('api/add_bank_statement_lines', { client: a, lines: [{ date: '2026-01-02', amount: 10 }] })).body.statement_lines[0];
  const file = await (await fetch(root + 'files?client=' + a + '&name=evidence.txt', { method: 'POST', body: 'evidence', headers: { 'content-type': 'text/plain' } })).json();
  for (const [kind, record] of [['invoice', 'I1'], ['bill', 'B1'], ['bank_line', line.id]]) {
    const payload = { client: a, kind, record, file_id: file.id };
    assert.equal((await request('record-files', payload)).status, 200);
    const result = await (await fetch(root + 'record-files?' + new URLSearchParams({ client: a, kind, record }))).json();
    assert.equal(result.attached[0].id, file.id);
  }
  assert.equal((await request('record-files', { client: b, kind: 'invoice', record: 'I1', file_id: file.id })).status, 404);
  assert.equal((await fetch(root + 'files/' + file.id, { method: 'DELETE' })).status, 409);
  assert.equal((await request('files/' + file.id, { client: b }, 'PATCH')).status, 409);
  assert.equal((await request('record-files', { client: a, kind: 'invoice', record: 'I1', file_id: file.id }, 'DELETE')).status, 200);
  await new Promise(resolve => { server.once('exit', resolve); server.kill('SIGTERM'); });
  const backup = dir + '-backup', restored = dir + '-restored';
  try {
    const script = join(dirname(fileURLToPath(import.meta.url)), 'backup.mjs');
    execFileSync(process.execPath, [script, 'create', dir, backup, '--schema', schema]);
    execFileSync(process.execPath, [script, 'restore', backup, restored, '--schema', schema]);
    const restoredDb = await openDb({ schema });
    try {
      assert.equal((await restoredDb.get('SELECT memo FROM documents WHERE client_id=? AND number=?', a, 'I1')).memo, 'Updated');
      assert.equal((await restoredDb.get('SELECT COUNT(*) AS n FROM document_change_history WHERE client_id=? AND number=?', a, 'I1')).n, 2);
      assert.equal((await restoredDb.get('SELECT COUNT(*) AS n FROM record_file_links WHERE client_id=? AND file_id=?', a, file.id)).n, 2);
      assert.equal(readFileSync(join(restored, 'client-files', file.id), 'utf8'), 'evidence');
    } finally { await restoredDb.close(); }
    writeFileSync(join(backup, 'client-files', file.id), 'damaged');
    const damagedRestore = dir + '-damaged-restore';
    assert.throws(() => execFileSync(process.execPath, [script, 'restore', backup, damagedRestore, '--schema', schema], { stdio: 'pipe' }));
    assert.equal(existsSync(damagedRestore), false);
  } finally { rmSync(backup, { recursive: true, force: true }); rmSync(restored, { recursive: true, force: true }); }
  console.log('Supporting-file links passed.');
} finally {
  if (server.exitCode === null && server.signalCode === null) {
    const stopped = new Promise(resolve => server.once('exit', resolve));
    server.kill('SIGTERM');
    await stopped;
  }
  try {
    const cleanup = await openDb({ schema });
    await cleanup.close({ dropSchema: true });
  } catch {}
  rmSync(dir, { recursive: true, force: true });
}
