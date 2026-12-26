# Rtiqa World | رتقاء — المعركة المعرفية العالمية

Explore • Learn • Discover • Compete

**Rtiqa World** is an original 3D educational adventure and competitive knowledge arena built for players worldwide. Players explore open worlds, collect backpacks, books, and scientific tools, collaborate in squads, solve interactive scientific duels, and compete through knowledge and strategy.

## Official v1.0 Stack

The active codebase uses **Three.js + WebGL**, **React 19 + TypeScript + Tailwind CSS**, an **Express + WebSocket** server-authoritative backend, **PWA** offline support, and **Capacitor** for Android packaging.

- **Client**: `src/` — Three.js 3D world (`RtiqaWorldEngine.ts`), character rigs, biomes, weather/day-night cycle, scientific duels, Arabic/English/French/Spanish UI (`src/core/i18n.ts`), PWA install/offline hooks.
- **Authoritative Server**: `server.ts`, `server/matchRoomEngine.ts`, `server/persistence.ts` — `10Hz` server simulation, global matchmaking queue, private/public rooms, 20 race-safe loot crates, server-generated & server-graded scientific duels (no solutions sent to clients), anti-bot timing checks, speed-clamp anti-cheat, per-socket rate limiting, SHA-256 hashed session tokens, `90s` disconnect/reconnect snapshots, and child-safe preset messaging.
- **Database Readiness**: PostgreSQL / Supabase compatible schema in `server/schema.sql`, designed to align with the existing Rtiqa Ktor/PostgreSQL backend (`docs/BACKEND_AND_DATABASE_AUDIT.md`, `docs/INTEGRATION.md`). No Firebase or paid services are enabled. Local preview defaults to atomic JSON storage with backup recovery (`RTIQA_DATA_DIR`).
- **Preserved Unity Future Plan**: The future Unity 6.3 LTS (`C#` + URP) migration plan, layout exports, asset checklist, and pure domain stubs are preserved untouched in `/unity_migration/`.

## Prerequisites & Local Development

- **Node.js** `22.x`
- **Bun** `1.x` (lockfile: `bun.lock`)

```sh
# Install exact locked dependencies
bun install --frozen-lockfile

# Start development server (Express + WebSocket + Vite middleware on port 3000)
npm run dev
```

Copy `.env.example` to `.env` only when connecting an external backend or database (`RTIQA_BACKEND_URL`, `DATABASE_URL`). Never commit real credentials.

## Verification & CI Checks

Run the full CI verification suite locally:

```sh
# 1. Dependency lockfile & security audit
bun install --frozen-lockfile
bun audit

# 2. Strict TypeScript checks (client & server)
npm run lint

# 3. Production web & PWA build
npm run build

# 4. Server bundle syntax check
npm run build:server

# 5. Structure & preserved Unity migration package validation
npm run validate:structure

# 6. Authoritative multiplayer, anti-cheat, reconnect & stress tests (13/13)
npm run test:multiplayer

# 7. Pure domain, LOD, asset manifest & anti-cheat unit tests (91/91)
npx --yes tsx --test tests/*.test.ts

# 8. Live 2-player scientific combat & fairness check (8/8, requires dev/prod server on :3000)
node tests/verify_two_player_combat.mjs
```

GitHub Actions (`.github/workflows/quality-security.yml`) runs these checks on pushes and pull requests alongside **CodeQL (`actions`, `javascript-typescript`)** using `security-extended` queries.

## Android Packaging (Capacitor)

See [Android Capacitor Build Guide](docs/ANDROID_CAPACITOR_BUILD.md). Production APK/AAB signing and real-device performance QA must be completed in Android Studio before public release.

## Documentation

- [Engineering Handoff & Operations Guide](docs/ENGINEERING_HANDOFF.md)
- [3D Asset Licenses (CC0-1.0)](docs/ASSET_LICENSES.md)
- [Game Vision](docs/GAME_VISION.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Rtiqa Backend Integration](docs/INTEGRATION.md)
- [Backend & Database Audit](docs/BACKEND_AND_DATABASE_AUDIT.md)
- [Android Capacitor Build](docs/ANDROID_CAPACITOR_BUILD.md)
- [Unity 6.3 LTS Migration Plan (Preserved)](unity_migration/MIGRATION_PLAN.md)
- [Roadmap](docs/ROADMAP.md)

## License

See [LICENSE](LICENSE). Use only original or properly licensed assets with documented attribution.
