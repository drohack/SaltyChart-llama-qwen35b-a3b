import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import supertest from 'supertest';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { eq } from 'drizzle-orm';
import * as schema from '../../../src/db/schema';
import { setTestDb, resetTestDb } from '../../../src/db';

function makeTestDb() {
  const sqlite = new Database(':memory:');
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  return { sqlite, db: drizzle(sqlite, { schema }) };
}

function seedTables(sqlite: Database.Database): void {
  sqlite.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE UNIQUE INDEX idx_users_username ON users (username);
    CREATE UNIQUE INDEX idx_users_email ON users (email);
  `);
}

describe('auth routes — signup + login', () => {
  let app: express.Express;
  let testDb: ReturnType<typeof drizzle>;
  let sqlite: Database.Database;

  beforeEach(async () => {
    const { sqlite: dbInstance, db: dbInstance2 } = makeTestDb();
    sqlite = dbInstance;
    testDb = dbInstance2;
    setTestDb(dbInstance2);
    seedTables(sqlite);

    const expressLib = await import('express');
    const corsLib = await import('cors');
    const { authMiddleware } = await import('../../../src/middleware/auth');
    const authRouteModule = await import('../../../src/routes/auth');

    app = expressLib.default();
    app.use(corsLib.default());
    app.use(expressLib.default.json());
    app.use(authMiddleware as express.Express.NextFunction);
    app.use('/api/auth', authRouteModule.default);
  });

  afterEach(() => {
    sqlite.close();
    resetTestDb();
  });

  test('POST /api/auth/signup creates user and returns token', async () => {
    const res = await supertest(app).post('/api/auth/signup').send({
      username: 'testuser',
      email: 'test@example.com',
      password: 'SecurePass1',
    });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.username).toBe('testuser');

    const [found] = await testDb
      .select()
      .from(schema.users)
      .where(eq(schema.users.username, 'testuser'))
      .limit(1);
    expect(found).toBeDefined();
    expect(found?.email).toBe('test@example.com');
  });

  test('POST /api/auth/signup rejects weak password', async () => {
    const res = await supertest(app).post('/api/auth/signup').send({
      username: 'weakuser',
      email: 'weak@example.com',
      password: 'weak',
    });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('BAD_REQUEST');
  });

  test('POST /api/auth/signup rejects duplicate username', async () => {
    await supertest(app).post('/api/auth/signup').send({
      username: 'dupe',
      email: 'dupe1@example.com',
      password: 'SecurePass1',
    });
    const res = await supertest(app).post('/api/auth/signup').send({
      username: 'dupe',
      email: 'dupe2@example.com',
      password: 'SecurePass1',
    });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('USER_EXISTS');
  });

  test('POST /api/auth/login returns token for valid credentials', async () => {
    await supertest(app).post('/api/auth/signup').send({
      username: 'loginme',
      email: 'login@example.com',
      password: 'SecurePass1',
    });
    const res = await supertest(app).post('/api/auth/login').send({
      username: 'loginme',
      password: 'SecurePass1',
    });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.username).toBe('loginme');
  });

  test('POST /api/auth/login rejects wrong password', async () => {
    await supertest(app).post('/api/auth/signup').send({
      username: 'wrongpw',
      email: 'wrong@example.com',
      password: 'SecurePass1',
    });
    const res = await supertest(app).post('/api/auth/login').send({
      username: 'wrongpw',
      password: 'BadPassword1',
    });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  test('POST /api/auth/login rejects non-existent user', async () => {
    const res = await supertest(app).post('/api/auth/login').send({
      username: 'ghost',
      password: 'Whatever1',
    });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  test('POST /api/auth/signup rejects missing fields', async () => {
    const res = await supertest(app).post('/api/auth/signup').send({ username: 'incomplete' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('BAD_REQUEST');
  });

  test('POST /api/auth/login rejects missing fields', async () => {
    const res = await supertest(app).post('/api/auth/login').send({ username: 'ghost' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('BAD_REQUEST');
  });

  test('username is lowercased on signup', async () => {
    const res = await supertest(app).post('/api/auth/signup').send({
      username: 'MixedCaseUser',
      email: 'mixed@example.com',
      password: 'SecurePass1',
    });
    expect(res.status).toBe(201);
    expect(res.body.user.username).toBe('mixedcaseuser');
  });

  test('login is case-insensitive', async () => {
    await supertest(app).post('/api/auth/signup').send({
      username: 'CaseUser',
      email: 'case@example.com',
      password: 'SecurePass1',
    });
    const res = await supertest(app).post('/api/auth/login').send({
      username: 'caseuser',
      password: 'SecurePass1',
    });
    expect(res.status).toBe(200);
  });
});
