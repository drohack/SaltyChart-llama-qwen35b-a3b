import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import { users } from '../db/schema';
import { hashPassword, verifyPassword, validatePassword } from '../db/password';
import { signToken } from '../middleware/auth';
import type { AuthRequest } from '../middleware/auth';

const router = Router();

router.post('/signup', async (req, res) => {
  const { username, email, password } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ error: 'Missing required fields', code: 'BAD_REQUEST' });
  }

  const passwordError = validatePassword(password);
  if (passwordError) {
    return res.status(400).json({ error: passwordError, code: 'BAD_REQUEST' });
  }

  const existing = await getDb()
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, username.toLowerCase()))
    .limit(1);

  if (existing.length > 0) {
    return res.status(409).json({ error: 'Username already taken', code: 'USER_EXISTS' });
  }

  const passwordHash = await hashPassword(password);
  const [createdUser] = await getDb()
    .insert(users)
    .values({ username: username.toLowerCase(), email, passwordHash })
    .returning({
      id: users.id,
      username: users.username,
    });

  const token = signToken({ userId: createdUser.id, username: createdUser.username });
  return res.status(201).json({ token, user: { id: createdUser.id, username: createdUser.username } });
});

router.post('/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Missing required fields', code: 'BAD_REQUEST' });
  }

  const userRow = await getDb()
    .select({
      id: users.id,
      username: users.username,
      passwordHash: users.passwordHash,
    })
    .from(users)
    .where(eq(users.username, username.toLowerCase()))
    .limit(1);

  if (userRow.length === 0) {
    return res.status(401).json({ error: 'Invalid credentials', code: 'INVALID_CREDENTIALS' });
  }

  const valid = await verifyPassword(password, userRow[0].passwordHash);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid credentials', code: 'INVALID_CREDENTIALS' });
  }

  const token = signToken({ userId: userRow[0].id, username: userRow[0].username });
  return res.json({ token, user: { id: userRow[0].id, username: userRow[0].username } });
});

router.get('/me', async (req: AuthRequest, res) => {
  if (!req.userId) {
    return res.status(401).json({ error: 'Unauthorized', code: 'UNAUTHORIZED' });
  }

  const [user] = await getDb()
    .select({
      id: users.id,
      username: users.username,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, req.userId))
    .limit(1);

  if (!user) {
    return res.status(404).json({ error: 'User not found', code: 'USER_NOT_FOUND' });
  }

  return res.json({ user });
});

export default router;
