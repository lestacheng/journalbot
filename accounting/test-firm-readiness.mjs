import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { openDb } from './db.js';
import { Ledger } from './ledger.js';
import { callTool } from './tools.js';
import { openUsersDb, ensureBootstrapAdmin, addUser, signIn, resolveSession, changeOwnPassword, setUserClients, getUserClients } from '../auth/users.js';

function req(port, method, path, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ hostname: '127.0.0.1', port, path, method, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null; try { json = JSON.parse(text); } catch {}
        resolve({ status: res.statusCode, text, json });
      });
    });
    r.on('error', reject);
    if (body) r.write(body);
    r.end();
  });
}

const dir = mkdtempSync(join(tmpdir(), 'jb-firm-'));
const srvSchema = `test_firm_srv_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
let proc = null;
let db = null;
let udb = null;
try {
  // ---- Part 1: Opening balances, Balance Sheet FY split, Year-End Close, Opening Accum Dep ----
  db = await openDb(':memory:');
  const ledger = new Ledger(db);
  const client = 'Firm Audit HK Ltd';
  const call = (name, args = {}) => callTool(ledger, name, { client, ...args });
  await call('create_client', { name: client });
  await call('update_org_settings', { financial_year_end: '12-31' });

  // Opening / conversion balances
  const ob = await call('post_opening_balances', {
    date: '2025-01-01',
    balances: [
      { account: '1010', debit: 50000 },
      { account: '1500', debit: 10000 },
      { account: '1510', credit: 2000 },
      { account: '3000', credit: 58000 },
    ],
  });
  assert.equal(ob.posted, true);

  // Onboarding existing fixed asset with pre-existing accum_dep
  const fa = await call('add_fixed_asset', {
    name: 'Existing Server',
    purchase_date: '2024-01-01',
    purchase_price: 10000,
    opening_accum_dep: 2000,
    useful_life_years: 5,
  });
  assert.equal(fa.accum_dep, 2000);
  await assert.rejects(() => call('add_fixed_asset', {
    name: 'Bad Asset',
    purchase_price: 1000,
    opening_accum_dep: 1500,
  }), /exceed/);

  // 2025 activity: +10,000 income, -3,000 rent => 2025 net profit = 7,000
  const j25 = await call('draft_journal_entry', {
    date: '2025-06-15',
    lines: [{ account: '1010', debit: 10000 }, { account: '4000', credit: 10000 }],
  });
  await call('post_journal_entry', { entry_no: j25.entry_no });
  const j25e = await call('draft_journal_entry', {
    date: '2025-07-01',
    lines: [{ account: '5100', debit: 3000 }, { account: '1010', credit: 3000 }],
  });
  await call('post_journal_entry', { entry_no: j25e.entry_no });

  // 2026 activity: +4,000 income
  const j26 = await call('draft_journal_entry', {
    date: '2026-02-10',
    lines: [{ account: '1010', debit: 4000 }, { account: '4000', credit: 4000 }],
  });
  await call('post_journal_entry', { entry_no: j26.entry_no });

  // Balance Sheet as of 2026-03-31 separates prior years (7,000) vs current year (4,000)
  const bsBefore = await call('balance_sheet', { as_of: '2026-03-31' });
  assert.equal(bsBefore.balanced, true);
  assert.equal(bsBefore.prior_years_earnings, 7000);
  assert.equal(bsBefore.current_year_earnings, 4000);
  assert.equal(bsBefore.total_equity, 69000);

  // Close 2025 financial year & lock 2025-12-31
  const closed = await call('close_financial_year', { year_end: '2025-12-31', lock_period: true });
  assert.equal(closed.closed, true);
  assert.equal(closed.net_profit, 7000);
  assert.equal(closed.lock_date, '2025-12-31');

  // After closing 2025, prior_years_earnings is 0 (moved into 3100 Retained earnings), current_year_earnings is 4,000, still balanced!
  const bsAfter = await call('balance_sheet', { as_of: '2026-03-31' });
  assert.equal(bsAfter.balanced, true);
  assert.equal(bsAfter.prior_years_earnings, 0);
  assert.equal(bsAfter.current_year_earnings, 4000);
  assert.equal(bsAfter.total_equity, 69000);
  const reLine = bsAfter.equity.find((e) => e.code === '3100');
  assert.equal(reLine?.amount, 7000);
  await db.close({ dropSchema: true });
  db = null;

  // ---- Part 2: Hashed session tokens, password-change revocation, per-client assignments ----
  udb = await openUsersDb({ schema: `test_firm_users_${Date.now()}_${Math.floor(Math.random() * 1e6)}` });
  await ensureBootstrapAdmin(udb, join(dir, 'init-pw.txt'));
  const staff = await addUser(udb, { username: 'alice', displayName: 'Alice', password: 'Password1234', role: 'staff' });
  const s1 = await signIn(udb, 'alice', 'Password1234', '127.0.0.1');
  const s2 = await signIn(udb, 'alice', 'Password1234', '127.0.0.1');
  assert.equal(s1.ok, true);
  assert.equal(s2.ok, true);
  // Raw token must NOT be stored in sessions table
  const rawRow = await udb.get('SELECT token FROM sessions WHERE token = ?', s1.token);
  assert.equal(rawRow, undefined, 'Session token must be hashed at rest');
  // Resolving by raw token works
  assert.equal((await resolveSession(udb, s1.token))?.user.username, 'alice');
  // Changing password with keepToken revokes s2 while keeping s1
  await changeOwnPassword(udb, staff.id, 'Password1234', 'NewPassword5678', s1.token);
  assert.ok(await resolveSession(udb, s1.token), 'Current session stays valid');
  assert.equal(await resolveSession(udb, s2.token), null, 'Other sessions revoked on password change');
  // Per-client assignment
  await setUserClients(udb, staff.id, [1, 3]);
  assert.deepEqual(await getUserClients(udb, staff.id), [1, 3]);
  assert.deepEqual((await resolveSession(udb, s1.token)).user.allowedClients, [1, 3]);
  await udb.close({ dropSchema: true });
  udb = null;

  // ---- Part 3: Live accounting/server.js HTTP checks (MCP guardrail, RBAC, Per-Client, Journal Attachments) ----
  const port = 18810 + Math.floor(Math.random() * 1000);
  proc = spawn(process.execPath, ['accounting/server.js'], {
    env: {
      ...process.env,
      JOURNALBOT_ACCOUNTING_PORT: String(port),
      JOURNALBOT_PG_SCHEMA: srvSchema,
      JOURNALBOT_FILES_DIR: join(dir, 'files'),
    },
    stdio: 'pipe',
  });
  let ready = false;
  for (let i = 0; i < 40; i++) {
    try {
      const h = await req(port, 'GET', '/books/health');
      if (h.status === 200) { ready = true; break; }
    } catch {}
    await sleep(100);
  }
  assert.ok(ready, 'accounting server started');

  const adminHdr = { 'content-type': 'application/json', 'x-journalbot-user-id': '1', 'x-journalbot-username': 'admin', 'x-journalbot-user-role': 'admin' };
  const c1Res = await req(port, 'POST', '/books/api/create_client', { headers: adminHdr, body: JSON.stringify({ name: 'Client One' }) });
  const c2Res = await req(port, 'POST', '/books/api/create_client', { headers: adminHdr, body: JSON.stringify({ name: 'Client Two' }) });
  assert.equal(c1Res.status, 200);
  assert.equal(c2Res.status, 200);
  const c1Id = c1Res.json.id;
  const c2Id = c2Res.json.id;

  // Staff blocked from admin-only write (update_org_settings)
  const staffHdr = { 'content-type': 'application/json', 'x-journalbot-user-id': '2', 'x-journalbot-username': 'alice', 'x-journalbot-user-role': 'staff', 'x-journalbot-allowed-clients': String(c1Id) };
  const staffLock = await req(port, 'POST', '/books/api/update_org_settings', { headers: staffHdr, body: JSON.stringify({ client: c1Id, lock_date: '2026-01-31' }) });
  assert.equal(staffLock.status, 403);

  // Per-client RBAC: staff sees only Client One, gets 403 on Client Two
  const staffClients = await req(port, 'GET', '/books/api/list_clients', { headers: staffHdr });
  assert.equal(staffClients.status, 200);
  assert.equal(staffClients.json.length, 1);
  assert.equal(staffClients.json[0].id, c1Id);
  const c2Forbidden = await req(port, 'GET', `/books/api/trial_balance?client=${c2Id}`, { headers: staffHdr });
  assert.equal(c2Forbidden.status, 403);

  // AI/MCP draft-only guardrail: draft_journal_entry allowed, post_journal_entry blocked
  const mcpDraft = await req(port, 'POST', '/books/mcp', {
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'tools/call',
      params: { name: 'draft_journal_entry', arguments: { client: c1Id, date: '2026-01-05', lines: [{ account: '1010', debit: 100 }, { account: '3000', credit: 100 }] } },
    }),
  });
  assert.equal(mcpDraft.status, 200);
  assert.ok(!mcpDraft.json.result.isError, 'MCP draft_journal_entry should succeed');
  const entryNo = JSON.parse(mcpDraft.json.result.content[0].text).entry_no;

  const mcpPost = await req(port, 'POST', '/books/mcp', {
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 2, method: 'tools/call',
      params: { name: 'post_journal_entry', arguments: { client: c1Id, entry_no: entryNo } },
    }),
  });
  assert.equal(mcpPost.status, 200);
  assert.equal(mcpPost.json.result.isError, true);
  assert.match(mcpPost.json.result.content[0].text, /Blocked by accounting guardrail/);

  // Manual journal attachment via /books/record-files
  const up = await req(port, 'POST', `/books/files?client=${c1Id}&name=workpaper.pdf`, {
    headers: { 'content-type': 'application/pdf', ...adminHdr },
    body: Buffer.from('%PDF-1.4 test'),
  });
  assert.equal(up.status, 201);
  const link = await req(port, 'POST', '/books/record-files', {
    headers: adminHdr,
    body: JSON.stringify({ client: c1Id, kind: 'journal', record: String(entryNo), file_id: up.json.id }),
  });
  assert.equal(link.status, 200);
  const linked = await req(port, 'GET', `/books/record-files?client=${c1Id}&kind=journal&record=${entryNo}`, { headers: adminHdr });
  assert.equal(linked.status, 200);
  assert.equal(linked.json.attached.length, 1);
  assert.equal(linked.json.attached[0].name, 'workpaper.pdf');

  // Audit log recorded actions
  const audit = await req(port, 'GET', `/books/audit-log?client=${c1Id}`, { headers: adminHdr });
  assert.equal(audit.status, 200);
  assert.ok(audit.json.some((r) => r.action === 'draft_journal_entry' && r.source === 'mcp'));

  console.log('Firm readiness tests passed.');
} finally {
  if (proc) proc.kill('SIGTERM');
  if (db) await db.close({ dropSchema: true }).catch(() => {});
  if (udb) await udb.close({ dropSchema: true }).catch(() => {});
  try {
    const cleanup = await openDb({ schema: srvSchema });
    await cleanup.close({ dropSchema: true });
  } catch {}
  rmSync(dir, { recursive: true, force: true });
}
