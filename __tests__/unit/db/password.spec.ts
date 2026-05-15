import { describe, test, expect } from 'vitest';
import { hashPassword, verifyPassword, validatePassword, PASSWORD_MIN_LENGTH } from '../../../src/db/password';

describe('password utilities', () => {
  describe('validatePassword', () => {
    test('rejects passwords shorter than minimum length', () => {
      expect(validatePassword('Ab1')).not.toBeNull();
      expect(validatePassword('')).not.toBeNull();
    });

    test('rejects passwords without lowercase letter', () => {
      expect(validatePassword('ABCDEF12')).not.toBeNull();
    });

    test('rejects passwords without uppercase letter', () => {
      expect(validatePassword('abcdef12')).not.toBeNull();
    });

    test('rejects passwords without a number', () => {
      expect(validatePassword('Abcdefgh')).not.toBeNull();
    });

    test('accepts valid password', () => {
      expect(validatePassword('Abcdefgh1')).toBeNull();
    });

    test('accepts password at minimum length with all requirements', () => {
      expect(validatePassword('Aa123456')).toBeNull();
    });
  });

  describe('hashPassword', () => {
    test('produces a hash that differs from plaintext', async () => {
      const hash = await hashPassword('TestPass1');
      expect(hash).not.toBe('TestPass1');
      expect(hash.length).toBeGreaterThan(0);
    });
  });

  describe('verifyPassword', () => {
    test('verifies correct password', async () => {
      const hash = await hashPassword('CorrectPass1');
      expect(await verifyPassword('CorrectPass1', hash)).toBe(true);
    });

    test('rejects wrong password', async () => {
      const hash = await hashPassword('CorrectPass1');
      expect(await verifyPassword('WrongPass1', hash)).toBe(false);
    });
  });
});
