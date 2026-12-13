// PostgreSQL async database adapter for JournalBot (pg.Pool + AsyncLocalStorage transactions).
import pg from "pg";
import { AsyncLocalStorage } from "node:async_hooks";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// Parse BIGINT (OID 20) and NUMERIC (OID 1700) as JS Numbers so cents & sums stay numeric.
pg.types.setTypeParser(20, (val) => (val === null ? null : Number(val)));
pg.types.setTypeParser(1700, (val) => (val === null ? null : Number(val)));

const txStore = new AsyncLocalStorage();
const here = dirname(fileURLToPath(import.meta.url));
const DEFAULT_SCHEMA_SQL = join(here, "..", "migrations", "001_initial_schema.sql");

/** Convert SQLite-style `?` placeholders into PostgreSQL `$1, $2, ...` while ignoring string literals. */
export function convertPlaceholders(sql) {
  let out = "";
  let idx = 0;
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      out += ch;
    } else if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      out += ch;
    } else if (ch === "?" && !inSingle && !inDouble) {
      idx++;
      out += "$" + idx;
    } else {
      out += ch;
    }
  }
  return out;
}

export class PgDb {
  /**
   * @param {object} opts
   * @param {string} [opts.connectionString]
   * @param {string} [opts.schema] Optional isolated PostgreSQL schema (great for parallel tests).
   */
  constructor({ connectionString = process.env.DATABASE_URL, schema = null } = {}) {
    if (!connectionString) {
      throw new Error("DATABASE_URL is required to connect to PostgreSQL.");
    }
    this.connectionString = connectionString;
    this.schema = schema;
    if (schema && !/^[a-z0-9_]+$/i.test(schema)) throw new Error("Invalid PostgreSQL schema name");
    this.pool = new pg.Pool({
      connectionString,
      max: Number(process.env.PG_POOL_MAX || 20),
      idleTimeoutMillis: 30_000,
      ...(schema ? { options: `-c search_path=${schema},public` } : {}),
    });
  }

  get inTransaction() {
    return Boolean(txStore.getStore());
  }

  async #query(sql, params = []) {
    const pgSql = convertPlaceholders(sql);
    const client = txStore.getStore() || this.pool;
    return client.query(pgSql, params);
  }

  async get(sql, ...params) {
    const res = await this.#query(sql, params);
    return res.rows[0];
  }

  async all(sql, ...params) {
    const res = await this.#query(sql, params);
    return res.rows;
  }

  async run(sql, ...params) {
    const res = await this.#query(sql, params);
    const first = res.rows && res.rows[0];
    return {
      changes: res.rowCount ?? 0,
      lastInsertRowid: first && first.id !== undefined ? Number(first.id) : undefined,
      row: first,
    };
  }

  /** Execute an INSERT and return { lastInsertRowid, changes, row } via RETURNING id. */
  async insert(sql, ...params) {
    const trimmed = sql.trim().replace(/;$/, "");
    const withReturning = /\bRETURNING\b/i.test(trimmed) ? trimmed : `${trimmed} RETURNING id`;
    return this.run(withReturning, ...params);
  }

  async exec(sql) {
    const client = txStore.getStore() || this.pool;
    await client.query(sql);
  }

  /** Run fn inside a PostgreSQL transaction; nested calls automatically join the active transaction. */
  async tx(fn) {
    if (txStore.getStore()) return fn();
    const client = await this.pool.connect();
    try {
      if (this.schema) await client.query(`SET search_path TO "${this.schema}", public`);
      await client.query("BEGIN");
      const result = await txStore.run(client, fn);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      try { await client.query("ROLLBACK"); } catch {}
      throw err;
    } finally {
      client.release();
    }
  }

  /** Initialize schema (and optional isolated test schema) idempotently. */
  async init(schemaFile = DEFAULT_SCHEMA_SQL) {
    if (this.schema) {
      await this.pool.query(`CREATE SCHEMA IF NOT EXISTS "${this.schema}"`);
    }
    const sql = readFileSync(schemaFile, "utf8");
    await this.tx(async () => {
      await this.exec(sql);
    });
    return this;
  }

  async close({ dropSchema = false } = {}) {
    if (dropSchema && this.schema) {
      try { await this.pool.query(`DROP SCHEMA IF EXISTS "${this.schema}" CASCADE`); } catch {}
    }
    await this.pool.end();
  }
}

export async function openPgDb(opts = {}) {
  const db = new PgDb(opts);
  await db.init();
  return db;
}
