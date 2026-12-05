// Storage. Postgres when the host provides one (Vercel with Neon, Netlify DB,
// Render), otherwise SQLite in ./data, which is what Docker and local runs use.
// The SQL is written once, with `?` placeholders, and runs on both.

import "server-only"
import fs from "node:fs"
import path from "node:path"

export type Row = Record<string, unknown>

interface Driver {
  all(sql: string, params: unknown[]): Promise<Row[]>
  run(sql: string, params: unknown[]): Promise<void>
}

export function databaseUrl(): string | undefined {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.NETLIFY_DATABASE_URL ||
    undefined
  )
}

/**
 * Serverless hosts can't keep a SQLite file, so there a database has to be
 * connected. Vercel and Netlify set VERCEL and NETLIFY in every deploy.
 */
export function needsDatabase(): boolean {
  return !databaseUrl() && !!(process.env.VERCEL || process.env.NETLIFY)
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS businesses (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    category TEXT NOT NULL,
    website TEXT,
    domain TEXT,
    phone TEXT,
    cid TEXT,
    monitor_id TEXT,
    report_token TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS prompts (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS areas (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS scans (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    samples INTEGER NOT NULL,
    platforms TEXT NOT NULL,
    status TEXT NOT NULL,
    credits INTEGER NOT NULL DEFAULT 0,
    source TEXT NOT NULL DEFAULT 'manual',
    created_at TEXT NOT NULL,
    completed_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS scan_jobs (
    id TEXT PRIMARY KEY,
    scan_id TEXT NOT NULL,
    prompt_id TEXT NOT NULL,
    area_id TEXT,
    platform TEXT NOT NULL,
    keyword TEXT NOT NULL,
    location TEXT,
    job_id TEXT,
    status TEXT NOT NULL,
    error TEXT,
    runs_answered INTEGER,
    runs_named INTEGER,
    best_rank INTEGER,
    result TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS scan_jobs_scan ON scan_jobs (scan_id)`,
  `CREATE INDEX IF NOT EXISTS scans_business ON scans (business_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
]

function sqliteDriver(): Driver {
  // Loaded only when there is no Postgres, so serverless hosts never need it.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Database = require("better-sqlite3") as typeof import("better-sqlite3")
  const dir = process.env.DATA_DIR || path.join(process.cwd(), "data")
  fs.mkdirSync(dir, { recursive: true })
  const db = new Database(path.join(dir, "tracker.db"))
  db.pragma("journal_mode = WAL")
  return {
    async all(sql, params) {
      return db.prepare(sql).all(...(params as never[])) as Row[]
    },
    async run(sql, params) {
      db.prepare(sql).run(...(params as never[]))
    },
  }
}

function postgresDriver(url: string): Driver {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require("postgres")
  const postgres = (mod.default ?? mod) as typeof import("postgres").default
  const sql = postgres(url, { max: 5, idle_timeout: 20, prepare: false })
  const toPg = (q: string) => {
    let i = 0
    return q.replace(/\?/g, () => `$${++i}`)
  }
  return {
    async all(q, params) {
      return (await sql.unsafe(toPg(q), params as never[])) as unknown as Row[]
    },
    async run(q, params) {
      await sql.unsafe(toPg(q), params as never[])
    },
  }
}

declare global {
  // Survives hot reloads in development.
  var __trackerDb: Promise<Driver> | undefined
}

async function open(): Promise<Driver> {
  const url = databaseUrl()
  const driver = url ? postgresDriver(url) : sqliteDriver()
  for (const statement of SCHEMA) await driver.run(statement, [])
  return driver
}

function driver(): Promise<Driver> {
  globalThis.__trackerDb ??= open().catch((err) => {
    globalThis.__trackerDb = undefined
    throw err
  })
  return globalThis.__trackerDb
}

export async function all<T = Row>(sql: string, ...params: unknown[]): Promise<T[]> {
  return (await (await driver()).all(sql, params)) as T[]
}

export async function one<T = Row>(sql: string, ...params: unknown[]): Promise<T | undefined> {
  return (await all<T>(sql, ...params))[0]
}

export async function run(sql: string, ...params: unknown[]): Promise<void> {
  await (await driver()).run(sql, params)
}

export function newId(prefix: string): string {
  const bytes = crypto.getRandomValues(new Uint8Array(9))
  return prefix + "_" + Buffer.from(bytes).toString("base64url")
}

export function now(): string {
  return new Date().toISOString()
}

export async function getSetting(key: string): Promise<string | undefined> {
  return (await one<{ value: string }>("SELECT value FROM settings WHERE key = ?", key))?.value
}

export async function setSetting(key: string, value: string): Promise<void> {
  await run(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
    key,
    value,
  )
}
