// JournalBot users: PostgreSQL store, scrypt passwords, SHA-256 hashed sessions, login lockout, and per-client RBAC.
import { randomBytes, scryptSync, timingSafeEqual, randomInt, createHash } from "node:crypto";
import { mkdirSync, writeFileSync, chmodSync } from "node:fs";
import { dirname } from "node:path";
import { openPgDb } from "../accounting/pg-adapter.js";

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SESSION_DAYS = 30;
const MAX_SESSION_DAYS = 90;
const MAX_FAILURES = 5;
const LOCK_SECONDS = 300;

function hashToken(raw) {
  return createHash("sha256").update(String(raw)).digest("hex");
}

/** Open the PostgreSQL database for auth (optional { connectionString, schema } for tests). */
export async function openUsersDb(opts = {}) {
  const options = typeof opts === "string"
    ? { connectionString: process.env.DATABASE_URL, schema: process.env.JOURNALBOT_PG_SCHEMA || null }
    : { connectionString: opts.connectionString || process.env.DATABASE_URL, schema: opts.schema || process.env.JOURNALBOT_PG_SCHEMA || null };
  return openPgDb(options);
}

function nowIso() { return new Date().toISOString(); }
function addDaysIso(days) { return new Date(Date.now() + days * 86400_000).toISOString(); }

function hashPassword(password, salt) {
  return scryptSync(password, salt, SCRYPT_KEYLEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P });
}

export function makePasswordHash(password) {
  const salt = randomBytes(16);
  return { salt, hash: hashPassword(password, salt) };
}

export function verifyPassword(password, salt, hash) {
  const got = hashPassword(password, salt);
  if (got.length !== hash.length) return false;
  return timingSafeEqual(got, hash);
}

export function randomPassword(length = 20) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < length; i++) out += alphabet[randomInt(alphabet.length)];
  return out;
}

export async function ensureBootstrapAdmin(db, passwordFile) {
  const row = await db.get("SELECT COUNT(*) AS n FROM users");
  if (Number(row.n) > 0) return { created: false };
  const username = "admin";
  const password = randomPassword(20);
  const { salt, hash } = makePasswordHash(password);
  const created = nowIso();
  await db.insert(
    "INSERT INTO users (username, display_name, password_hash, password_salt, role, active, must_change_password, created_at) " +
    "VALUES (?, ?, ?, ?, 'admin', 1, 1, ?)",
    username, "Admin", hash, salt, created,
  );
  mkdirSync(dirname(passwordFile), { recursive: true });
  const body = [
    "JournalBot first admin sign-in",
    "=============================",
    "Username: " + username,
    "Password: " + password,
    "",
    "Sign in at /login, then change this password.",
    "This file is only inside the JournalBot data volume.",
    "",
  ].join("\n");
  writeFileSync(passwordFile, body, { mode: 0o600 });
  try { chmodSync(passwordFile, 0o600); } catch { /* ignore */ }
  return { created: true, username, passwordFile };
}

export async function countActiveAdmins(db) {
  const row = await db.get("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND active = 1");
  return Number(row.n);
}

export async function listUsers(db) {
  const rows = await db.all(
    'SELECT id, username, display_name AS "displayName", role, active, must_change_password AS "mustChangePassword", ' +
    'created_at AS "createdAt", last_sign_in AS "lastSignIn" FROM users ORDER BY LOWER(username)',
  );
  return rows.map((u) => ({ ...u, active: !!u.active, mustChangePassword: !!u.mustChangePassword }));
}

export async function getUserById(db, id) {
  const u = await db.get(
    'SELECT id, username, display_name AS "displayName", role, active, must_change_password AS "mustChangePassword", ' +
    'created_at AS "createdAt", last_sign_in AS "lastSignIn" FROM users WHERE id = ?',
    id,
  );
  if (!u) return null;
  return { ...u, active: !!u.active, mustChangePassword: !!u.mustChangePassword };
}

export async function getUserByUsername(db, username) {
  return db.get(
    'SELECT id, username, display_name AS "displayName", role, active, must_change_password AS "mustChangePassword", ' +
    'password_hash AS "passwordHash", password_salt AS "passwordSalt", created_at AS "createdAt", last_sign_in AS "lastSignIn" ' +
    "FROM users WHERE LOWER(username) = LOWER(?)",
    username,
  );
}

export function normalizeUsername(username) { return String(username || "").trim(); }

export function validateUsername(username) {
  const u = normalizeUsername(username);
  if (u.length < 2 || u.length > 64) return "Username must be between 2 and 64 characters.";
  if (!/^[A-Za-z0-9._-]+$/.test(u)) return "Username may only use letters, numbers, dots, underscores and hyphens.";
  return null;
}

export function validatePassword(password) {
  if (typeof password !== "string" || password.length < 8) return "Password must be at least 8 characters.";
  if (password.length > 200) return "Password is too long.";
  return null;
}

export async function addUser(db, { username, displayName, password, role }) {
  const errU = validateUsername(username);
  if (errU) throw new Error(errU);
  const errP = validatePassword(password);
  if (errP) throw new Error(errP);
  if (role !== "admin" && role !== "staff") throw new Error("Role must be admin or staff.");
  const name = String(displayName || username).trim() || username;
  if (name.length > 120) throw new Error("Display name is too long.");
  if (await getUserByUsername(db, username)) throw new Error("That username is already taken.");
  const { salt, hash } = makePasswordHash(password);
  const info = await db.insert(
    "INSERT INTO users (username, display_name, password_hash, password_salt, role, active, must_change_password, created_at) " +
    "VALUES (?, ?, ?, ?, ?, 1, 0, ?)",
    normalizeUsername(username), name, hash, salt, role, nowIso(),
  );
  return getUserById(db, Number(info.lastInsertRowid));
}

export async function deleteUser(db, id) {
  const user = await getUserById(db, id);
  if (!user) throw new Error("User not found.");
  if (user.role === "admin" && user.active && (await countActiveAdmins(db)) <= 1) {
    throw new Error("You cannot delete the last active admin.");
  }
  await db.tx(async () => {
    await db.run("DELETE FROM sessions WHERE user_id = ?", id);
    await db.run("DELETE FROM users WHERE id = ?", id);
  });
  return true;
}

export async function setUserActive(db, id, active) {
  const user = await getUserById(db, id);
  if (!user) throw new Error("User not found.");
  if (!active && user.role === "admin" && user.active && (await countActiveAdmins(db)) <= 1) {
    throw new Error("You cannot turn off the last active admin.");
  }
  await db.run("UPDATE users SET active = ? WHERE id = ?", active ? 1 : 0, id);
  if (!active) await db.run("DELETE FROM sessions WHERE user_id = ?", id);
  return getUserById(db, id);
}

export async function resetUserPassword(db, id, newPassword) {
  const errP = validatePassword(newPassword);
  if (errP) throw new Error(errP);
  const user = await getUserById(db, id);
  if (!user) throw new Error("User not found.");
  const { salt, hash } = makePasswordHash(newPassword);
  await db.tx(async () => {
    await db.run("UPDATE users SET password_hash = ?, password_salt = ?, must_change_password = 1 WHERE id = ?", hash, salt, id);
    await db.run("DELETE FROM sessions WHERE user_id = ?", id);
  });
  return true;
}

export async function changeOwnPassword(db, userId, currentPassword, newPassword, keepToken = null) {
  const row = await db.get(
    'SELECT password_hash AS "passwordHash", password_salt AS "passwordSalt" FROM users WHERE id = ?',
    userId,
  );
  if (!row) throw new Error("User not found.");
  if (!verifyPassword(currentPassword, row.passwordSalt, row.passwordHash)) {
    throw new Error("Current password is wrong.");
  }
  const errP = validatePassword(newPassword);
  if (errP) throw new Error(errP);
  const { salt, hash } = makePasswordHash(newPassword);
  await db.run("UPDATE users SET password_hash = ?, password_salt = ?, must_change_password = 0 WHERE id = ?", hash, salt, userId);
  if (keepToken) {
    const keepHash = hashToken(keepToken);
    await db.run("DELETE FROM sessions WHERE user_id = ? AND token != ? AND token != ?", userId, keepHash, keepToken);
  }
  return true;
}

export async function getUserClients(db, userId) {
  const rows = await db.all("SELECT client_id AS id FROM user_clients WHERE user_id = ? ORDER BY client_id", userId);
  return rows.map((r) => Number(r.id));
}

export async function setUserClients(db, userId, clientIds) {
  const ids = [...new Set((Array.isArray(clientIds) ? clientIds : []).map(Number).filter((n) => Number.isSafeInteger(n) && n > 0))];
  await db.tx(async () => {
    await db.run("DELETE FROM user_clients WHERE user_id = ?", userId);
    for (const cid of ids) {
      await db.run("INSERT INTO user_clients (user_id, client_id) VALUES (?, ?)", userId, cid);
    }
  });
  return ids;
}

async function attemptLocked(db, key) {
  const row = await db.get('SELECT failures, locked_until AS "lockedUntil" FROM login_attempts WHERE attempt_key = ?', key);
  if (!row) return null;
  if (row.lockedUntil && Date.parse(row.lockedUntil) > Date.now()) {
    return { locked: true, until: row.lockedUntil, failures: row.failures };
  }
  return { locked: false, failures: row.failures };
}

async function recordFailure(db, key) {
  const row = (await attemptLocked(db, key)) || { failures: 0 };
  const failures = (row.failures || 0) + 1;
  const lockedUntil = failures >= MAX_FAILURES ? new Date(Date.now() + LOCK_SECONDS * 1000).toISOString() : null;
  await db.run(
    "INSERT INTO login_attempts (attempt_key, failures, locked_until) VALUES (?, ?, ?) " +
    "ON CONFLICT(attempt_key) DO UPDATE SET failures = excluded.failures, locked_until = excluded.locked_until",
    key, failures, lockedUntil,
  );
  return { failures, lockedUntil };
}

async function clearAttempts(db, key) {
  await db.run("DELETE FROM login_attempts WHERE attempt_key = ?", key);
}

export async function signIn(db, username, password, sourceKey) {
  const uKey = "user:" + normalizeUsername(username).toLowerCase();
  const iKey = "ip:" + (sourceKey || "unknown");
  for (const key of [uKey, iKey]) {
    const lock = await attemptLocked(db, key);
    if (lock?.locked) return { ok: false, error: "Too many wrong tries. Please wait a few minutes and try again." };
  }
  const row = await getUserByUsername(db, username);
  const fail = async () => {
    await recordFailure(db, uKey);
    await recordFailure(db, iKey);
    return { ok: false, error: "Wrong username or password." };
  };
  if (!row || !row.active) return fail();
  if (!verifyPassword(password, row.passwordSalt, row.passwordHash)) return fail();
  await clearAttempts(db, uKey);
  await clearAttempts(db, iKey);
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const created = nowIso();
  const expiresAt = addDaysIso(SESSION_DAYS);
  await db.run(
    "INSERT INTO sessions (token, user_id, created_at, expires_at, last_seen) VALUES (?, ?, ?, ?, ?)",
    tokenHash, row.id, created, expiresAt, created,
  );
  await db.run("UPDATE users SET last_sign_in = ? WHERE id = ?", created, row.id);
  return { ok: true, user: await getUserById(db, row.id), token, expiresAt };
}

export async function destroySession(db, token) {
  if (!token) return;
  await db.run("DELETE FROM sessions WHERE token = ? OR token = ?", hashToken(token), token);
}

export async function destroyUserSessions(db, userId) {
  await db.run("DELETE FROM sessions WHERE user_id = ?", userId);
}

export async function resolveSession(db, token) {
  if (!token || typeof token !== "string") return null;
  const hashed = hashToken(token);
  const row = await db.get(
    'SELECT s.token, s.created_at AS "createdAt", s.expires_at AS "expiresAt", s.last_seen AS "lastSeen", s.user_id AS "userId", ' +
    'u.username, u.display_name AS "displayName", u.role, u.active, u.must_change_password AS "mustChangePassword" ' +
    "FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? OR s.token = ?",
    hashed, token,
  );
  if (!row) return null;
  if (!row.active) {
    await db.run("DELETE FROM sessions WHERE token = ?", row.token);
    return null;
  }
  const maxAbsolute = Date.parse(row.createdAt) + MAX_SESSION_DAYS * 86400_000;
  if (Date.parse(row.expiresAt) <= Date.now() || (Number.isFinite(maxAbsolute) && maxAbsolute <= Date.now())) {
    await db.run("DELETE FROM sessions WHERE token = ?", row.token);
    return null;
  }
  const newExpiry = addDaysIso(SESSION_DAYS);
  const seen = nowIso();
  await db.run("UPDATE sessions SET last_seen = ?, expires_at = ? WHERE token = ?", seen, newExpiry, row.token);
  return {
    token,
    expiresAt: newExpiry,
    renewed: true,
    user: {
      id: row.userId,
      username: row.username,
      displayName: row.displayName,
      role: row.role,
      active: true,
      mustChangePassword: !!row.mustChangePassword,
      allowedClients: await getUserClients(db, row.userId),
    },
  };
}

export const SESSION_COOKIE = "journalbot_session";
export const SESSION_MAX_AGE_SECONDS = SESSION_DAYS * 86400;
