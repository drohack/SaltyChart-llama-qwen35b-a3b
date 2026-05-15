import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import jwt from 'jsonwebtoken';
import { signToken, verifyToken, authMiddleware } from '../../../src/middleware/auth';
import type { AuthRequest } from '../../../src/middleware/auth';

describe('JWT functions', () => {
  test('signToken produces a JWT string with 3 parts', () => {
    const token = signToken({ userId: 1, username: 'testuser' });
    expect(token).toBeDefined();
    expect(typeof token).toBe('string');
    const parts = token.split('.');
    expect(parts.length).toBe(3);
  });

  test('signToken embeds userId and username', () => {
    const token = signToken({ userId: 42, username: 'decodeme' });
    const decoded = jwt.decode(token);
    expect(decoded).toMatchObject({ userId: 42, username: 'decodeme' });
  });

  test('verifyToken returns payload for a valid token', () => {
    const token = signToken({ userId: 7, username: 'verify' });
    const payload = verifyToken(token);
    expect(payload).toMatchObject({ userId: 7, username: 'verify' });
  });

  test('verifyToken returns null for invalid tokens', () => {
    expect(verifyToken('not-a-real-jwt')).toBeNull();
    expect(verifyToken('')).toBeNull();
  });
});

describe('authMiddleware', () => {
  test('attaches userId and username for valid Bearer token', () => {
    const token = signToken({ userId: 3, username: 'mwuser' });
    const req = { headers: { authorization: `Bearer ${token}` } } as unknown as AuthRequest;
    const res = {} as Express.Response;
    const next = vi.fn();

    authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.userId).toBe(3);
    expect(req.username).toBe('mwuser');
  });

  test('passes through with undefined userId for missing Authorization', () => {
    const req = { headers: {} } as unknown as AuthRequest;
    const res = {} as Express.Response;
    const next = vi.fn();

    authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.userId).toBeUndefined();
  });

  test('passes through with undefined userId for bad Bearer format', () => {
    const req = { headers: { authorization: 'BadFormat' } } as unknown as AuthRequest;
    const res = {} as Express.Response;
    const next = vi.fn();

    authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.userId).toBeUndefined();
  });

  test('passes through with undefined userId for invalid token', () => {
    const req = { headers: { authorization: 'Bearer invalid.token.here' } } as unknown as AuthRequest;
    const res = {} as Express.Response;
    const next = vi.fn();

    authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.userId).toBeUndefined();
  });
});
