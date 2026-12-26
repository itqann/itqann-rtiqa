# Rtiqa World — Engineering Handoff & Operations Guide

> **Scope**: Authoritative run, build, server, database, environment secret, security, and Android preparation guide for independent engineering review prior to staging/production rollout. No paid services, production databases, or GitHub pushes are enabled by default.
> **Preserved Future Plan**: `/unity_migration/` (Unity 6.3 LTS / C# / URP) is untouched.

---

## 1. Local Development & Builds

**Prerequisites**: Node.js `22.x` (or `20+`) and Bun `1.x` (`bun.lock`).

```sh
# Install locked dependencies
bun install --frozen-lockfile

# Start dev server (Express + WebSocket /ws + Vite middleware on port 3000)
npm run dev

# Type-check client and server
npm run lint

# Build production web & PWA bundle (dist/)
npm run build

# Bundle server syntax check (/tmp/rtiqa-server-build)
npm run build:server

# Run production server (serves dist/ + /api/v1/* + /ws)
npm run start
```

---

## 2. Environment Variables & Secrets (No Values Committed)

Copy `.env.example` to `.env` locally (never commit `.env`):

| Variable | Required | Purpose | Safe Default When Unset |
| --- | --- | --- | --- |
| `PORT` | No | HTTP/WS listening port | `3000` |
| `NODE_ENV` | Prod | `production` enables `trust proxy` and serves `dist/` | `development` |
| `RTIQA_SIGNING_SECRET` | Prod (recommended) | HMAC-SHA256 key signing `/api/v1/learning/challenge` tokens | Ephemeral `crypto.randomBytes(32)` in memory |
| `RTIQA_DATA_DIR` | No | Directory for local atomic JSON persistence & backups | `.data/` (gitignored) |
| `DATABASE_URL` | Optional (Prod) | PostgreSQL / Supabase connection string (apply `server/schema.sql`) | Local atomic JSON storage (`local-atomic-json`) |
| `RTIQA_BACKEND_URL` | Optional | Existing Rtiqa Ktor backend integration (`docs/INTEGRATION.md`) | Standalone server mode |

**Never** prefix secrets with `VITE_`. **Never** commit `.env`, `*.keystore`, `*.jks`, `.data/`, or test screenshots.

---

## 3. Database & Persistence Setup

- **Local/Preview Mode**: Uses `server/persistence.ts` atomic JSON storage with backup recovery under `.data/`.
- **Production PostgreSQL Mode**:
  1. Provision a PostgreSQL instance (e.g., managed Postgres or self-hosted).
  2. Apply `server/schema.sql`.
  3. Set `DATABASE_URL` and `RTIQA_SIGNING_SECRET` in the server's secret manager.
  4. See `docs/BACKEND_AND_DATABASE_AUDIT.md` and `docs/INTEGRATION.md` for Ktor/PostgreSQL contract alignment.
  5. Note: Current `server/persistence.ts` defaults to `local-atomic-json`; switching runtime reads/writes to PostgreSQL query execution is required before multi-instance horizontal scaling.

---

## 4. Verification Suite

```sh
# 1. Pure domain, LOD, asset manifest & anti-cheat unit tests (91 tests)
npx --yes tsx --test tests/*.test.ts

# 2. Project structure & Unity migration integrity check
npm run validate:structure

# 3. Server bundle build check
npm run build:server

# 4. Strict TypeScript checks (client + server)
npm run lint

# 5. Production Vite + Workbox PWA build
npm run build

# 6. Authoritative multiplayer stress tests (13 scenarios, starts isolated server on :3100)
npm run test:multiplayer

# 7. End-to-end 2-player live scientific combat & fairness verification (8 checks, requires running server on :3000)
node tests/verify_two_player_combat.mjs
```

---

## 5. Rate Limiting & Auth Safeguards

- `server.ts` enforces **three independent per-IP 60s sliding-window buckets**:
  - `POST /api/v1/auth/session`: `20 req/min` per IP.
  - `/api/*`: `120 req/min` per IP.
  - Static / Vite dev modules: `1500 req/min` (dev) / `600 req/min` (prod).
  - Every `429` response returns a `Retry-After` header.
- `onlineClient.ts` deduplicates concurrent `ensureSession()` calls, caches verified checks for `30s`, respects `Retry-After` backoff on `429/5xx`, and **only** clears tokens / creates a new session on `401`.
- Community events and city incidents enforce a `2s` per-account contribution cooldown and halt XP awards once the target goal is reached.
- Learning verification (`/api/v1/learning/verify`) validates HMAC-SHA256 signature (`timingSafeEqual`), account ownership, `500ms` min elapsed time, `10min` expiry, and replay-ID locking.
- `POST /api/v1/profile/sync` never permits client overwrites of XP, coins, gems, or verified education records.
- Authoritative competitive duels (`/ws` `duel:request`/`duel:answer`), dodge i-frames (`ability:dodge`), race-safe loot pickup (`loot:pickup`), and speed clamping (`player:state`) run strictly server-side.

---

## 6. Android Packaging (Future Release via Capacitor)

Full instructions live in `docs/ANDROID_CAPACITOR_BUILD.md`. Summary:
1. Build web assets: `npm run build`.
2. Add Android platform once: `npm install @capacitor/android && npx cap add android`.
3. Configure `android:screenOrientation="sensorLandscape"`, `INTERNET` permission, and `hardwareAccelerated="true"`.
4. Point `capacitor.config.ts` `server.url` to your HTTPS production server for online play (leave unset for offline-capable bundle).
5. Sync and open Android Studio: `npm run cap:sync && npm run cap:open`.
6. Sign APK/AAB with an external release keystore (never committed to Git).

---

## 7. Bundled 3D Asset Licenses

All 12 bundled `.glb` assets under `public/assets/models/` are **CC0-1.0** (Quaternius) and verified for commercial safety in `docs/ASSET_LICENSES.md` and `public/assets/models/README_LICENSES.txt`.
Workbox caches `.glb` files on demand via `CacheFirst` (excluded from install precache).

---

## 8. Pre-Launch Checklist Before Global Release

- [ ] Remove legacy screenshot artifact `v3-lobby.png` from repository root before pushing to GitHub.
- [ ] Run PostgreSQL driver migration against `server/schema.sql` and add distributed Redis/Postgres state if running > 1 server instance.
- [ ] Migrate guest bearer tokens from browser `localStorage` to `HttpOnly; Secure; SameSite=None; Partitioned` cookies or Rtiqa's central OAuth/JWT SSO for production accounts.
- [ ] Move client-assisted `POST /api/v1/duels/scientific-exchange` grading fully server-side if used for ranked rewards (currently official duels use WS `duel:request`/`duel:answer`).
- [ ] Configure HTTPS termination, WAF/DDoS protection, structured logging, backups, and secret rotation for `RTIQA_SIGNING_SECRET`.
- [ ] Complete real-device GPU performance profiling, Android Studio signed APK/AAB build, and touch/battery QA on low- and mid-tier phones.
- [ ] Complete Unity 6.3 LTS Editor/PlayMode verification separately when transitioning to `/unity_migration/`.
