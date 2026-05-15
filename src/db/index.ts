import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import * as schema from './schema';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'saltychart.db');
const MIGRATIONS_DIR = path.join(__dirname, '..', '..', 'drizzle');

// Ensure data directory exists
if (!existsSync(DATA_DIR)) {
  mkdirSync(DATA_DIR, { recursive: true });
}

const sqlite = new Database(DB_PATH);
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');

export const db = drizzle(sqlite, { schema, logger: process.env.NODE_ENV === 'development' });

/**
 * Test hook: override the db instance used by routes during tests.
 * Call `setTestDb()` before importing routes.
 */
let _testDb: ReturnType<typeof drizzle> | null = null;

export function getDb(): ReturnType<typeof drizzle> {
  return _testDb || db;
}

export function setTestDb(testDb: ReturnType<typeof drizzle>): void {
  _testDb = testDb;
}

export function resetTestDb(): void {
  _testDb = null;
}

/**
 * Run migrations from the drizzle directory.
 * Call this on app startup to ensure the schema is up to date.
 */
export async function runMigrations(): Promise<void> {
  const { migrate } = await import('drizzle-orm/better-sqlite3/migrator');
  if (!existsSync(MIGRATIONS_DIR)) {
    mkdirSync(MIGRATIONS_DIR, { recursive: true });
  }
  await migrate(db, { migrationsFolder: MIGRATIONS_DIR });
}

export function createTestDbConnection(): { db: ReturnType<typeof drizzle>, sqlite: Database.Database } {
  const testDb = new Database(':memory:');
  testDb.pragma('journal_mode = WAL');
  testDb.pragma('foreign_keys = ON');
  return {
    db: drizzle(testDb, { schema }),
    sqlite: testDb,
  };
}
