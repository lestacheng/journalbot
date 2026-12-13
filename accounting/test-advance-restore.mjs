import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { Ledger } from './ledger.js';
import { callTool } from './tools.js';

const root = mkdtempSync(join(tmpdir(), 'advance-restore-'));
const data = join(root, 'data'), backup = join(root, 'backup'), restore = join(root, 'restore');
mkdirSync(join(data, 'client-files'), { recursive: true });
const schema = `test_adv_restore_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
let db = null;
let restored = null;
try {
  db = await openDb({ schema });
  const ledger = new Ledger(db), client = 'Advance restore sample';
  const call = (name, args = {}) => callTool(ledger, name, { client, ...args });
  await call('create_client', { name: client, currency: 'HKD' });
  const advance = await call('record_advance', { kind: 'invoice', contact: 'Buyer', date: '2026-01-01', amount: 500, bank_account: '1010' });
  await call('draft_invoice', { number: 'I1', customer: 'Buyer', date: '2026-01-02', lines: [{ account: '4000', amount: 800 }] });
  await call('issue_invoice', { number: 'I1' });
  await call('allocate_advance', { id: advance.id, document: 'I1', date: '2026-01-03', amount: 200 });
  const before = await call('receivables_ageing', { as_of: '2026-01-03' });
  await db.close();
  db = null;

  const script = join(dirname(fileURLToPath(import.meta.url)), 'backup.mjs');
  execFileSync(process.execPath, [script, 'create', data, backup, '--schema', schema], { stdio: 'pipe' });
  execFileSync(process.execPath, [script, 'restore', backup, restore, '--schema', schema], { stdio: 'pipe' });

  restored = await openDb({ schema });
  const l = new Ledger(restored);
  assert.deepEqual(await callTool(l, 'receivables_ageing', { client, as_of: '2026-01-03' }), before);
  assert.equal((await callTool(l, 'list_advances', { client, kind: 'invoice' }))[0].available, 300);
  console.log('Advance backup and restore passed.');
} finally {
  if (db) await db.close({ dropSchema: true }).catch(() => {});
  if (restored) {
    await restored.close({ dropSchema: true }).catch(() => {});
  } else {
    try {
      const cleanup = await openDb({ schema });
      await cleanup.close({ dropSchema: true });
    } catch {}
  }
  rmSync(root, { recursive: true, force: true });
}
