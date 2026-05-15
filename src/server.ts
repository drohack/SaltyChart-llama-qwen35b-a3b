import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, runMigrations, createTestDbConnection } from './db';
import { authMiddleware } from './middleware/auth';
import { errorHandler } from './middleware/error-handler';
import { createRateLimiter } from './middleware/rate-limit';
import { LruCache } from './anilist/cache';
import { anilistProxyMiddleware } from './anilist/proxy';
import authRoutes from './routes/auth';
import seasonsRoutes from './routes/seasons';
import { hashPassword } from './db/password';

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// AniList cache singleton
export const anilistCache = new LruCache(1000, 3600_000); // 1000 entries, 1h TTL
(app as any).anilistCache = anilistCache; // attach to app for routes to access

app.use(cors());
app.use(morgan('dev'));
app.use(express.json());

// Auth middleware — attaches userId/username to request if token is valid
app.use(authMiddleware);

// Auth routes
app.use('/api/auth', authRoutes);

// Placeholder: health check endpoint
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, db: 'connected', cache: anilistCache.size() > 0 ? 'warm' : 'cold' });
});

// AniList proxy — all GraphQL requests flow through backend
app.post('/api/anilist', anilistProxyMiddleware(anilistCache));

// Seasons routes
app.use('/api/seasons', seasonsRoutes);

// Catch-all: serve index.html for non-API routes (React Router SPA support)
app.get('/seasons/:season/:year', (_req, res) => {
  res.sendFile(path.join(__dirname, '..', 'vite-app', 'dist', 'index.html'));
});

// Placeholder: watchlist routes
// Placeholder: compare routes
// Placeholder: randomize routes
// Placeholder: users routes
// Placeholder: settings routes

// Error handling middleware (must be last)
app.use(errorHandler);
app.use(express.static(path.join(__dirname, '..', 'vite-app', 'dist')));

// Seed admin user via env vars on first boot
async function seedAdmin(): Promise<void> {
  const adminUser = process.env.DRIZZLE_ADMIN_USER;
  const adminPass = process.env.DRIZZLE_ADMIN_PASSWORD;
  if (!adminUser || !adminPass) return;

  try {
    const existing = await db
      .select({ id: 1 })
      .from(db.table('users'))
      .limit(1);

    if (existing.length === 0) {
      const hash = await hashPassword(adminPass);
      await db.insert(db.table('users')).values({
        username: adminUser.toLowerCase(),
        email: `${adminUser.toLowerCase()}@admin.local`,
        passwordHash: hash,
      });
      console.log(`Seeded admin user: ${adminUser}`);
    }
  } catch (err) {
    // Table may not exist yet; ignore
  }
}

// Boot the app
async function boot(): Promise<void> {
  if (process.env.NODE_ENV !== 'test') {
    await runMigrations();
    await seedAdmin();
    // Warm AniList cache from SQLite
    anilistCache.warmFromDb().catch(() => {});
  }

  if (process.env.NODE_ENV !== 'test') {
    app.listen(PORT, () => {
      console.log(`Server listening on port ${PORT}`);
    });
  }
}

boot().catch(console.error);

export default app;

// Export db for test use
export { db };
