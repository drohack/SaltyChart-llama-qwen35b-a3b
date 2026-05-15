import bcrypt from 'bcrypt';

const SALT_ROUNDS = 10;

export async function hashPassword(plaintext: string): Promise<string> {
  return bcrypt.hash(plaintext, SALT_ROUNDS);
}

export async function verifyPassword(plaintext: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plaintext, hash);
}

export const PASSWORD_MIN_LENGTH = 8;

export function validatePassword(plaintext: string): string | null {
  if (plaintext.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters`;
  }
  if (!/[a-z]/.test(plaintext)) {
    return 'Password must contain at least one lowercase letter';
  }
  if (!/[A-Z]/.test(plaintext)) {
    return 'Password must contain at least one uppercase letter';
  }
  if (!/\d/.test(plaintext)) {
    return 'Password must contain at least one number';
  }
  return null;
}
