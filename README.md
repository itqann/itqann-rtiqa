# Rtiqa World | رتقاء عالم المغامرات

**Explore • Learn • Discover • Compete**

An original educational 3D adventure game for a global audience. Players explore, collect school supplies and scientific tools, solve challenges through knowledge, and earn educational achievements without combat or violence.

لعبة مغامرات تعليمية عالمية أصلية، تجمع الاستكشاف والحقائب والأقلام والكتب والأدوات العلمية والمهمات والإنجازات، ويكون النجاح فيها بالعلم والتعاون.

## Current development stage

This repository is the standalone game foundation. It contains a small playable web training area and the first local mission, not a production online world. The graphics are original procedural geometry. No AI service, account service, backend, multiplayer, payments, tracking, or production deployment is enabled. The first scene demonstrates collecting four objects, returning to a station, choosing a safe conceptual circuit answer, and earning local training XP.

### Run locally

Node.js 24 and npm are required.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Move with WASD, arrow keys, or the on-screen directional pad. Walk close to items to collect them. Open the challenge at the station after collecting the four objects. Arabic and English are supported. Progress is stored locally in the browser when available.

```sh
npm run check
npm run preview
```

The production build is generated in `dist/`. The local save is a practice feature and must never be accepted as authoritative competitive progress.

## Structure

- `src/core/` — content, mission rules, rewards, persistence validation, localization
- `src/game/` — Three.js rendering, camera and world primitives
- `src/main.js` — interface, input and game loop
- `tests/` — deterministic automated tests
- `docs/` — original game vision, architecture and phased delivery
- `.github/` — quality and security workflow and dependency updates

The game is independent of Rtiqa's Android application and website. Integration requires an explicitly reviewed, authenticated API contract later.

Start with [game vision](docs/GAME_VISION.md), [architecture](docs/ARCHITECTURE.md), and [roadmap](docs/ROADMAP.md). AI Studio or other coding tools can build on the existing web project. Do not import or overwrite the Android repository.

## License

See [LICENSE](LICENSE). The repository retains its existing MIT license. Do not include third-party assets unless their rights and attribution are documented.
