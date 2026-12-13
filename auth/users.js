// JournalBot users: SQLite store, scrypt passwords, sessions, and login lockout.
import { DatabaseSync } from "node:sqlite";
import { randomBytes, scryptSync, timingSafeEqual, randomInt, createHash } from "node:crypto";
import { mkdirSync, writeFileSync, chmodSync } from "node:fs";
import { dirname } from "node:path";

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

const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS users (",
  "  id INTEGER PRIMARY KEY AUTOINCREMENT,",
  "  username TEXT NOT NULL COLLATE NOCASE UNIQUE,",
  "  display_name TEXT NOT NULL,",
  "  password_hash BLOB NOT NULL,",
  "  password_salt BLOB NOT NULL,",
  "  role TEXT NOT NULL CHECK (role IN ('admin', 'staff')),",
  "  active INTEGER NOT NULL DEFAULT 1,",
  "  must_change_password INTEGER NOT NULL DEFAULT 0,",
  "  created_at TEXT NOT NULL,",
  "  last_sign_in TEXT",
  ");",
  "CREATE TABLE IF NOT EXISTS sessions (",
  "  token TEXT PRIMARY KEY,",
  "  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,",
  "  created_at TEXT NOT NULL,",
  "  expires_at TEXT NOT NULL,",
  "  last_seen TEXT NOT NULL",
  ");",
  "CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);",
  "CREATE TABLE IF NOT EXISTS login_attempts (",
  "  attempt_key TEXT PRIMARY KEY,",
  "  failures INTEGER NOT NULL DEFAULT 0,",
  "  locked_until TEXT",
  ");",
  "CREATE TABLE IF NOT EXISTS user_clients (",
  "  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,",
  "  client_id INTEGER NOT NULL,",
  "  PRIMARY KEY (user_id, client_id)",
  ");",
].join("\n");

/** @param {string} dbPath */
export function openUsersDb(dbPath) {
  mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
  return db;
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

export function ensureBootstrapAdmin(db, passwordFile) {
  const row = db.prepare("SELECT COUNT(*) AS n FROM users").get();
  if (row.n > 0) return { created: false };
  const username = "admin";
  const password = randomPassword(20);
  const { salt, hash } = makePasswordHash(password);
  const created = nowIso();
  db.prepare(
    "INSERT INTO users (username, display_name, password_hash, password_salt, role, active, must_change_password, created_at) " +
    "VALUES (?, ?, ?, ?, 'admin', 1, 1, ?)",
  ).run(username, "Admin", hash, salt, created);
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

export function countActiveAdmins(db) {
  return db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND active = 1").get().n;
}

export function listUsers(db) {
  return db.prepare(
    "SELECT id, username, display_name AS displayName, role, active, must_change_password AS mustChangePassword, " +
    "created_at AS createdAt, last_sign_in AS lastSignIn FROM users ORDER BY username COLLATE NOCASE",
  ).all().map((u) => ({ ...u, active: !!u.active, mustChangePassword: !!u.mustChangePassword }));
}

export function getUserById(db, id) {
  const u = db.prepare(
    "SELECT id, username, display_name AS displayName, role, active, must_change_password AS mustChangePassword, " +
    "created_at AS createdAt, last_sign_in AS lastSignIn FROM users WHERE id = ?",
  ).get(id);
  if (!u) return null;
  return { ...u, active: !!u.active, mustChangePassword: !!u.mustChangePassword };
}

export function getUserByUsername(db, username) {
  return db.prepare(
    "SELECT id, username, display_name AS displayName, role, active, must_change_password AS mustChangePassword, " +
    "password_hash AS passwordHash, password_salt AS passwordSalt, created_at AS createdAt, last_sign_in AS lastSignIn " +
    "FROM users WHERE username = ? COLLATE NOCASE",
  ).get(username);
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

export function addUser(db, { username, displayName, password, role }) {
  const errU = validateUsername(username);
  if (errU) throw new Error(errU);
  const errP = validatePassword(password);
  if (errP) throw new Error(errP);
  if (role !== "admin" && role !== "staff") throw new Error("Role must be admin or staff.");
  const name = String(displayName || username).trim() || username;
  if (name.length > 120) throw new Error("Display name is too long.");
  if (getUserByUsername(db, username)) throw new Error("That username is already taken.");
  const { salt, hash } = makePasswordHash(password);
  const info = db.prepare(
    "INSERT INTO users (username, display_name, password_hash, password_salt, role, active, must_change_password, created_at) " +
    "VALUES (?, ?, ?, ?, ?, 1, 0, ?)",
  ).run(normalizeUsername(username), name, hash, salt, role, nowIso());
  return getUserById(db, Number(info.lastInsertRowid));
}

export function deleteUser(db, id) {
  const user = getUserById(db, id);
  if (!user) throw new Error("User not found.");
  if (user.role === "admin" && user.active && countActiveAdmins(db) <= 1) {
    throw new Error("You cannot delete the last active admin.");
  }
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(id);
  db.prepare("DELETE FROM users WHERE id = ?").run(id);
  return true;
}

export function setUserActive(db, id, active) {
  const user = getUserById(db, id);
  if (!user) throw new Error("User not found.");
  if (!active && user.role === "admin" && user.active && countActiveAdmins(db) <= 1) {
    throw new Error("You cannot turn off the last active admin.");
  }
  db.prepare("UPDATE users SET active = ? WHERE id = ?").run(active ? 1 : 0, id);
  if (!active) db.prepare("DELETE FROM sessions WHERE user_id = ?").run(id);
  return getUserById(db, id);
}

export function resetUserPassword(db, id, newPassword) {
  const errP = validatePassword(newPassword);
  if (errP) throw new Error(errP);
  const user = getUserById(db, id);
  if (!user) throw new Error("User not found.");
  const { salt, hash } = makePasswordHash(newPassword);
  db.prepare("UPDATE users SET password_hash = ?, password_salt = ?, must_change_password = 1 WHERE id = ?").run(hash, salt, id);
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(id);
  return true;
}

export function changeOwnPassword(db, userId, currentPassword, newPassword, keepToken = null) {
  const row = db.prepare(
    "SELECT password_hash AS passwordHash, password_salt AS passwordSalt FROM users WHERE id = ?",
  ).get(userId);
  if (!row) throw new Error("User not found.");
  if (!verifyPassword(currentPassword, row.passwordSalt, row.passwordHash)) {
    throw new Error("Current password is wrong.");
  }
  const errP = validatePassword(newPassword);
  if (errP) throw new Error(errP);
  const { salt, hash } = makePasswordHash(newPassword);
  db.prepare("UPDATE users SET password_hash = ?, password_salt = ?, must_change_password = 0 WHERE id = ?").run(hash, salt, userId);
  if (keepToken) {
    const keepHash = hashToken(keepToken);
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND token != ? AND token != ?").run(userId, keepHash, keepToken);
  }
  return true;
}

export function getUserClients(db, userId) {
  return db.prepare("SELECT client_id AS id FROM user_clients WHERE user_id = ? ORDER BY client_id").all(userId).map((r) => Number(r.id));
}

export function setUserClients(db, userId, clientIds) {
  const ids = [...new Set((Array.isArray(clientIds) ? clientIds : []).map(Number).filter((n) => Number.isSafeInteger(n) && n > 0))];
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("DELETE FROM user_clients WHERE user_id = ?").run(userId);
    const ins = db.prepare("INSERT INTO user_clients (user_id, client_id) VALUES (?, ?)");
    for (const cid of ids) ins.run(userId, cid);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  return ids;
}

function attemptLocked(db, key) {
  const row = db.prepare("SELECT failures, locked_until AS lockedUntil FROM login_attempts WHERE attempt_key = ?").get(key);
  if (!row) return null;
  if (row.lockedUntil && Date.parse(row.lockedUntil) > Date.now()) {
    return { locked: true, until: row.lockedUntil, failures: row.failures };
  }
  return { locked: false, failures: row.failures };
}

function recordFailure(db, key) {
  const row = attemptLocked(db, key) || { failures: 0 };
  const failures = (row.failures || 0) + 1;
  const lockedUntil = failures >= MAX_FAILURES ? new Date(Date.now() + LOCK_SECONDS * 1000).toISOString() : null;
  db.prepare(
    "INSERT INTO login_attempts (attempt_key, failures, locked_until) VALUES (?, ?, ?) " +
    "ON CONFLICT(attempt_key) DO UPDATE SET failures = excluded.failures, locked_until = excluded.locked_until",
  ).run(key, failures, lockedUntil);
  return { failures, lockedUntil };
}

function clearAttempts(db, key) { db.prepare("DELETE FROM login_attempts WHERE attempt_key = ?").run(key); }

export function signIn(db, username, password, sourceKey) {
  const uKey = "user:" + normalizeUsername(username).toLowerCase();
  const iKey = "ip:" + (sourceKey || "unknown");
  for (const key of [uKey, iKey]) {
    const lock = attemptLocked(db, key);
    if (lock?.locked) return { ok: false, error: "Too many wrong tries. Please wait a few minutes and try again." };
  }
  const row = getUserByUsername(db, username);
  const fail = () => {
    recordFailure(db, uKey);
    recordFailure(db, iKey);
    return { ok: false, error: "Wrong username or password." };
  };
  if (!row || !row.active) return fail();
  if (!verifyPassword(password, row.passwordSalt, row.passwordHash)) return fail();
  clearAttempts(db, uKey);
  clearAttempts(db, iKey);
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const created = nowIso();
  const expiresAt = addDaysIso(SESSION_DAYS);
  db.prepare("INSERT INTO sessions (token, user_id, created_at, expires_at, last_seen) VALUES (?, ?, ?, ?, ?)").run(tokenHash, row.id, created, expiresAt, created);
  db.prepare("UPDATE users SET last_sign_in = ? WHERE id = ?").run(created, row.id);
  return { ok: true, user: getUserById(db, row.id), token, expiresAt };
}

export function destroySession(db, token) {
  if (!token) return;
  db.prepare("DELETE FROM sessions WHERE token = ? OR token = ?").run(hashToken(token), token);
}

export function destroyUserSessions(db, userId) { db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId); }

export function resolveSession(db, token) {
  if (!token || typeof token !== "string") return null;
  const hashed = hashToken(token);
  const row = db.prepare(
    "SELECT s.token, s.created_at AS createdAt, s.expires_at AS expiresAt, s.last_seen AS lastSeen, s.user_id AS userId, " +
    "u.username, u.display_name AS displayName, u.role, u.active, u.must_change_password AS mustChangePassword " +
    "FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? OR s.token = ?",
  ).get(hashed, token);
  if (!row) return null;
  if (!row.active) {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(row.token);
    return null;
  }
  const maxAbsolute = Date.parse(row.createdAt) + MAX_SESSION_DAYS * 86400_000;
  if (Date.parse(row.expiresAt) <= Date.now() || (Number.isFinite(maxAbsolute) && maxAbsolute <= Date.now())) {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(row.token);
    return null;
  }
  const newExpiry = addDaysIso(SESSION_DAYS);
  const seen = nowIso();
  db.prepare("UPDATE sessions SET last_seen = ?, expires_at = ? WHERE token = ?").run(seen, newExpiry, row.token);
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
      allowedClients: getUserClients(db, row.userId),
    },
  };
}

export const SESSION_COOKIE = "journalbot_session";
export const SESSION_MAX_AGE_SECONDS = SESSION_DAYS * 86400;
