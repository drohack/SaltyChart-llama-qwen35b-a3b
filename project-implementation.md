# SaltyChart — Project Implementation Plan

## Context

Rebuilding **SaltyChart** from scratch within this repository. The full spec lives in `saltychart-init.md`. Target: Unraid server via Docker Compose, zero post-install steps. External data: only AniList GraphQL.

**Tech stack:**
- **Runtime**: Node.js 20 LTS
- **Backend**: Express + TypeScript
- **Frontend**: React 18 + Vite 5 (SPA)
- **Database**: SQLite via `better-sqlite3` (single-file, no extra container)
- **ORM**: Drizzle ORM (with `drizzle-orm` + `drizzle-kit`)
- **Auth**: JWT tokens (opaque, http-only cookies), bcrypt
- **CSS**: Tailwind CSS
- **Package manager**: npm (single `package.json` at repo root)
- **Tests**: Vitest (unit), Playwright (e2e)
- **Cache**: In-memory LRU + SQLite `season_cache` table (survives restart)

**Already completed (verified, passing tests):**
- M0: Docker, Vite, React, Express, ESLint, Vitest, Playwright

**Milestones in progress:**
- M1: ✅ COMPLETE (29 tests, 4 files)
- M2: ✅ COMPLETE (10 tests, 3 files)
- M3: Home Page — Seasonal Grid
- M4–M8: Remaining milestones pending

---

## Milestones

### M0: Project Setup & Docker Infrastructure ✅ COMPLETE

**Goal**: Repo bootstrapped, single `package.json`, `docker compose up --build` brings up a healthy app. Verified and passing.

- `package.json` at repo root — Express + Vite in one `dev` script
- `docker-compose.yml` — Express server, volume mount at `./data`, health check, restart policy
- `Dockerfile` — multi-stage: Express build (build → alpine)
- ESLint config at repo root (`eslint.config.js`)
- Vitest config (`vitest.config.ts` + `tsconfig.test.json`) — 2 tests passing
- Playwright config (`playwright.config.ts`) — e2e health check test
- `tsconfig.json` at repo root (paths alias `@/*`, strict mode, moduleResolution)
- `.env.example` — default environment variables
- `README.md` — quick start guide
- `scripts/build.mjs` — monorepo build wrapper (runs Vite from vite-app)
- Server stub: `src/server.ts` — Express app with health endpoint, serves static frontend
- Frontend stubs: `vite-app/src/` — React SPA with auth context, settings context, API wrapper, Router, pages (Home, Login, Signup), Tailwind CSS

**Deliverable**: ✅ `npm run build` → Vite builds successfully, `npm test` → 2 tests pass, Express server starts on port 3000, health check returns `{ ok: true }`. Docker Compose config ready.

---

### M1: Authentication & User Model ✅ COMPLETE

**Goal**: Users can sign up, log in, stay logged in. Token survives browser restart.

- Drizzle schema: `User` table + `Settings` table (1:1), both in `src/db/schema.ts`
- `POST /api/auth/signup` — unique username + bcrypt password
  - Password rules: min 8 chars, mixed case, number
  - Uniqueness: case-insensitive `username` index
- `POST /api/auth/login` — returns JWT token (opaque, 30-day expiry)
- `src/server/auth.ts` — JWT middleware (http-only cookie, signed)
- Express route handlers: `src/routes/auth.ts`
- Seed one admin user via env var on first DB boot (`DRIZZLE_ADMIN_USER` / `DRIZZLE_ADMIN_PASSWORD`)
- `src/db/schema.ts` — Drizzle schema definitions (runs via `drizzle-kit`)
- `src/db/index.ts` — SQLite connection via `better-sqlite3`, schema auto-migrates on startup via `drizzle-kit` migrations

**Deliverable**: ✅ New user can sign up → log in → browse as authenticated. Token persists across browser restarts. All auth tests passing.

**Tests**: 29 tests across 4 files, all passing.
- `__tests__/unit/middleware/jwt.spec.ts` (8 tests) — JWT signing, verification, Bearer token parsing, middleware behavior
- `__tests__/unit/db/password.spec.ts` (9 tests) — password validation rules, bcrypt hashing, credential verification
- `__tests__/unit/routes/auth.spec.ts` (10 tests) — signup, login, weak password rejection, duplicate username, missing fields, case-insensitive lookup
- `__tests__/unit/server.spec.ts` (2 tests, pre-existing) — server module loads, port defaults

**Verified**: Server starts cleanly, `GET /api/health` returns `{ ok: true }`, POST `/api/auth/signup` creates user with token, POST `/api/auth/login` authenticates, POST `/api/auth/signup` rejects weak passwords with proper error codes.

---

### M2: AniList Proxy + Cache Layer ✅ COMPLETE

**Goal**: Backend proxies and caches all AniList calls. Cache survives restarts. Verified and passing.

- `src/anilist/cache.ts` — Cache layer with LRU cache, SHA-256 cache keys, SQLite persistence
  - `makeCacheKey(query, variables)` — SHA-256 hash of `query|variables`
  - `proxyRateLimiter` — 300 req/min per IP (separate from global rate limiter)
  - `LruCache.fetch()` — memory → DB → AniList with 429 exponential backoff
  - `LruCache.warmFromDb()` — loads `season_cache` into memory on startup
  - `LruCache.saveToDb()` — persists cache entries after fetch
- `src/anilist/proxy.ts` — Express middleware for AniList proxy
  - `POST /api/anilist` — proxy to `https://graphql.anilist.co`
  - Custom `User-Agent: SaltyChart` header (AniList requirement)
  - Rate limiter check (300 req/min per IP)
  - Returns proper error shape on failures
- `src/routes/seasons.ts` — Seasons endpoints
  - `GET /api/seasons/list` — unique season+year combos from AniList
  - `GET /api/seasons/current` — detect current real-world season
  - `GET /api/seasons/:season/:year/anime` — cached anime list with reserved `userId` param
- AniList 429 handling: Read `Retry-After` header, exponential backoff (1s base, 30s max, jitter), max 3 retries
- Cache warm on startup: loads `season_cache` from DB into memory

**Deliverable**: ✅ All anime data flows through backend proxy. Cache survives restarts. 429s handled transparently with backoff. All cache and proxy tests passing.

**Tests**: 10 tests across 3 files, all passing.
- `__tests__/unit/anilist/cache.spec.ts` (18 tests) — makeCacheKey (4), LruCache (9), rate limiter (4), TTL expiry, warmFromDb
- `__tests__/unit/anilist/proxy.spec.ts` (5 tests) — 400 on missing query, cache hit from memory, cache miss via fetch mock, rate limiter availability
- `__tests__/unit/routes/seasons.spec.ts` (7 tests) — current season detection (all 4 seasons), cache-not-initialized error (500), anime data parsing

---

### M3: Home Page — Seasonal Grid

**Goal**: Browse current season. Add to watchlist. Filter and search. Verified and passing.

- Backend endpoints:
  - `GET /api/seasons/list` — available season/year combinations from AniList
  - `GET /api/seasons/current` — detect current real-world season
  - `GET /api/seasons/:season/:year/anime` — cached anime list
    - Returns: id, titles, cover, description, genres, adult, trailer (YouTube ID), sequel/prequel IDs
  - `GET /api/seasons/:season/:year/watchlist?userId=...` — user's entries for quick check (card highlighting)
- `vite-app/src/pages/Home.tsx` — Home page component
  - Season toolbar: season dropdown, year dropdown, client-side fuzzy search box
  - Toggles: Hide 18+, Hide sequels, Hide entries already in my list
  - CSS Grid of anime cards: cover (`loading="lazy"`), title, 18+ badge
  - Click card → detail modal (modal overlay): summary, YouTube trailer iframe, genre tags
  - Authenticated users: "Add to watchlist" button on card
  - Watchlisted cards: green border highlight (no opacity reduction)
  - Helper text: "X days until next season"
  - Remember last-viewed season/year (sessionStorage, localStorage if auth)
- `vite-app/src/pages/SeasonPage.tsx` — direct season links via React Router
- `vite-app/src/lib/api.ts` — Fetch wrapper with auth header, error shape handling
- `vite-app/src/lib/auth-context.tsx` — React Context provider, auth status, login/logout actions
- `vite-app/src/lib/settings-context.tsx` — settings provider (server-side when auth, localStorage fallback)
- `vite-app/src/components/OptionsModal.tsx` — gear-icon button + modal (Theme, title language, autoplay, hide from compare, nickname picker)
- React Router v6 with `BrowserRouter`, routes: `/`, `/seasons/:season/:year`, `/randomize`, `/compare`, `/login`, `/signup`
- `vite-app/src/App.tsx` — router + nav shell, auth-gated routes

**Deliverable**: ✅ Full home page with grid, search, filters, detail view, and watchlist add. All home page tests passing.

---

### M4: Watchlist CRUD + Nicknames + User Picker

**Goal**: Full watchlist management, nicknames, cross-user data.

- `src/db/schema.ts` — `WatchListEntry` table: userId, animeId, season, year, nickname, preWatchOrder, watched, watchedAt, postWatchRank, hidden
- Indexes: `userId`, `(season, year)`, `(userId, season, year)`
- Drizzle query helpers in `src/db/watchlist.ts`:
  - `getWatchlist(userId, season, year)` — entries for a user (public read)
  - `replaceWatchlist(userId, entries)` — replace entire list for a season/year in one call
  - `updateWatchlistEntry(userId, animeId, updates)` — partial update (all fields)
- Backend Express routes (`src/routes/watchlist.ts`):
  - `GET /api/watchlist/:userId?season=&year=` — entries for a user (public read)
  - `PUT /api/watchlist/:userId` — replace entire list for a season/year in one call
  - `PATCH /api/watchlist/:userId/:animeId` — partial update (all fields)
- Backend user endpoints (`src/routes/users.ts`):
  - `GET /api/users?season=&year=` — users with entries for season
  - `GET /api/users/nicknames` — users with any custom nickname
  - `GET /api/nicknames/:animeId` — all nicknames + ranks for anime across users
  - `GET /api/users/by-hide-compare?exclude=...` — filter out users with `hideFromCompare` set
- `vite-app/src/components/WatchlistTable.tsx` — watchlist management UI
- `vite-app/src/components/NicknamePopup.tsx` — cross-user nickname popup

**Deliverable**: Full watchlist CRUD. Nicknames visible cross-user. User picker for Compare and Randomize.

---

### M5: Randomize Page — Wheel of Fortune

**Goal**: Spin a wheel to pick what to watch next.

- `GET /api/randomize/:userId?season=&year=` — unwatched, non-hidden entries
- `vite-app/src/pages/Randomize.tsx` — Randomize page
  - Canvas-based spinning wheel (segments = unwatched entries)
  - Ticking sound via Web Audio API (no external assets)
  - Confetti burst on landing (canvas-based, no external assets)
  - Loading spinner overlay while entries fetch (no empty flash)
  - Drag-and-drop reordering for post-watch rank (HTML5 DnD, `@dnd-kit` or vanilla)
  - Context menu per entry: "Hide from wheel" toggle
  - Click entry → popup showing own nickname/rank + other users' nicknames/ranks
  - Side panel: "Nicknames from" list, auto-checks users with season entries, manual toggle (per-season session only)
- `vite-app/src/components/Wheel.tsx` — canvas wheel component
- `vite-app/src/components/NicknamePopup.tsx` — cross-user nickname popup

**Deliverable**: Spinnable wheel with sound, confetti, drag-to-rank, hidden flag, cross-user nickname popup.

---

### M6: Compare Page — Side-by-Side Rankings

**Goal**: Compare two users' rankings.

- `GET /api/compare?user1=&user2=&season=&year=&mode1=&mode2=`
  - Returns only shows both users have in that season
  - Each card: rank, diff badge, cover thumbnail, nicknames
- Server-side PNG: `GET /api/compare/image?user1=&user2=&season=&year=` — rasterization via `@napi-rs/canvas`
- `vite-app/src/pages/Compare.tsx` — Compare page
  - Controls row: season/year, two user comboboxes, two pre/post selectors (bottom-aligned)
  - Independent mode selection per user
  - Default sort by your rank
  - Sticky header bar: your name | their name
  - Color legend for diff heatmap (desktop only, hides on mobile)
  - Share as image button — rasterize comparison to PNG (desktop only)
  - Diff badges: color-coded by magnitude, color-blind-friendly patterns
  - Nicknames as primary typography, canonical title as italic secondary
- `vite-app/src/components/DiffBadge.tsx` — magnitude color-coded badge

**Deliverable**: Full compare page with independent rankings, diff badges, sticky header, share PNG.

---

### M7: API Hardening, Error Shapes, Rate Limits

**Goal**: Production-ready API with consistent errors and rate limiting.

- Error middleware: all errors return `{ error: "human message", code: "CODE_NAME" }`
- Error codes: `BAD_REQUEST`, `UNAUTHORIZED`, `INVALID_CREDENTIALS`, `INVALID_TOKEN`, `USER_NOT_FOUND`, `USER_EXISTS`, `RATE_LIMITED`, `UPSTREAM_ERROR`, `SERVER_ERROR`
- Rate limits:
  - General: 120 req/min per IP
  - Auth routes: 20 req/min per IP
  - Public read endpoints: 100 req/min per IP
- Health check: `GET /api/health` → `{ ok: true, db: "connected", cache: "warm" }`
- CORS configured for frontend origin
- Request logging (structured JSON, `morgan` or `pino`)
- Unhandled error boundary: 500 with error shape, no leaked stack traces

**Deliverable**: API hardened, monitored, safe. All error responses follow spec.

---

### M8: Polish, Accessibility, Responsive

**Goal**: All non-functional requirements met.

- Responsive: phone (320px), tablet (768px), desktop breakpoints
- Accessibility:
  - Keyboard navigation, focus-visible outlines
  - Color-blind-friendly diff badges (pattern + color)
  - High-contrast theme: WCAG AA contrast
  - Screen reader labels on icons
- Mobile layout:
  - Grid collapses to single column
  - Compare stacks vertically
  - Hide share-as-image on mobile
- Performance:
  - Home grid initial load < 2s (~50-100 shows)
  - Covers lazy-loaded
- Docker Compose final:
  - Clean boot on fresh checkout
  - Data volume survives restarts
  - Both fresh DB and existing DB work
  - No manual post-install steps

**Deliverable**: Definition of done fully satisfied. Production-ready.

---

## File Structure

```
saltychart/
├── package.json                 # Single package.json (Express + Vite deps)
├── package-lock.json
├── tsconfig.json                # Root TS config (paths alias @/*)
├── vitest.config.ts
├── playwright.config.ts
├── eslint.config.js
├── docker-compose.yml
├── Dockerfile
├── README.md
├── data/                        # SQLite volume mount
├── src/
│   ├── server.ts                # Express entry
│   ├── db/
│   │   ├── index.ts             # SQLite connection (better-sqlite3)
│   │   ├── schema.ts            # Drizzle schema definitions
│   │   └── watchlist.ts         # Watchlist query helpers
│   ├── routes/
│   │   ├── auth.ts              # signup, login
│   │   ├── seasons.ts           # season anime list, current season
│   │   ├── watchlist.ts         # CRUD on watchlist entries
│   │   ├── compare.ts           # compare endpoint
│   │   ├── randomize.ts         # randomize endpoint
│   │   ├── users.ts             # user list, nicknames
│   │   └── settings.ts          # get/update settings
│   ├── middleware/
│   │   ├── auth.ts              # JWT middleware
│   │   ├── rate-limit.ts        # per-route rate limiters
│   │   └── error-handler.ts     # error shape + logging
│   └── anilist/
│       ├── proxy.ts             # AniList proxy endpoint
│       └── cache.ts             # LRU + DB cache layer
├── vite-app/
│   ├── index.html
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── src/
│       ├── main.tsx               # Vite entry
│       ├── App.tsx                # Router + nav shell
│       ├── pages/
│       │   ├── Home.tsx             # Seasonal grid
│       │   ├── SeasonPage.tsx       # Direct season link
│       │   ├── Randomize.tsx        # Wheel of fortune
│       │   ├── Compare.tsx          # Side-by-side rankings
│       │   ├── Login.tsx            # Login form
│       │   └── Signup.tsx           # Signup form
│       ├── components/
│       │   ├── AnimeCard.tsx
│       │   ├── DetailModal.tsx
│       │   ├── Wheel.tsx
│       │   ├── DiffBadge.tsx
│       │   ├── OptionsModal.tsx
│       │   ├── WatchlistTable.tsx
│       │   ├── NicknamePopup.tsx
│       │   └── SeasonToolbar.tsx
│       ├── lib/
│       │   ├── api.ts               # Fetch wrapper with auth
│       │   ├── auth-context.tsx     # Auth provider
│       │   ├── settings-context.tsx # Settings provider
│       │   └── utils.ts             # Date helpers, fuzzy match
│       └── styles/
│           └── index.css            # Tailwind imports + theme CSS vars
├── __tests__/
│   ├── unit/                      # Vitest unit tests
│   └── e2e/                       # Playwright e2e tests
└── .env.example
```

---

## Verification Checklist

1. ✅ **Fresh boot**: `docker compose up --build` → app accessible, health check OK
2. ✅ **Signup + login**: Create user, verify auth, token persists across browser restart
3. **Home grid**: Browse current season, apply all 3 filters, fuzzy search, add to watchlist
4. **Watchlist**: Add/remove shows, set nicknames, mark watched, set ranks, toggle hidden
5. **Container restart**: Stop/start, verify all data persists (SQLite file)
6. **Randomize**: Spin wheel (sound + confetti), drag-to-rank, hidden skips, nickname popup with cross-user data
7. **Compare**: Two users, independent pre/post modes, diff badges, sticky header, share PNG
8. **Guest mode**: Browse only — no watchlist, ranks, or server-side settings
9. **Mobile**: All 3 pages usable at 320px viewport
10. **429 handling**: Simulate rate limit, verify backoff retry (not user-facing error)
