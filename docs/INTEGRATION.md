# Existing Rtiqa services

The existing Android/Ktor repository is independent. Its main commit reviewed was c263b464bd109d3aa182608060738a14f46455f7. The following routes were verified from AuthRoutes.kt, GameSyncRoutes.kt and TournamentRoutes.kt.

| Existing route | Intended use |
| --- | --- |
| GET /api/v1/auth/me | Resolve the authenticated account using the approved authorization flow |
| GET /api/v1/games/records | Existing authorized game history |
| POST /api/v1/games/records/sync | Existing server-validated game records; accepts only enabled game types |
| /api/v1/tournaments | Existing tournament registrations, submissions, stages and leaderboards, subject to route-specific auth and eligibility |

Sources: [auth](https://github.com/itqann/rtiqa-global/blob/c263b464bd109d3aa182608060738a14f46455f7/deploy/ktor-starter/src/main/kotlin/com/rtiqa/backend/auth/AuthRoutes.kt), [game sync](https://github.com/itqann/rtiqa-global/blob/c263b464bd109d3aa182608060738a14f46455f7/deploy/ktor-starter/src/main/kotlin/com/rtiqa/backend/games/GameSyncRoutes.kt), [tournaments](https://github.com/itqann/rtiqa-global/blob/c263b464bd109d3aa182608060738a14f46455f7/deploy/ktor-starter/src/main/kotlin/com/rtiqa/backend/tournaments/TournamentRoutes.kt).

The game exposes an engine-independent account adapter using the existing /auth/me path and validates the returned account identifier. Its transport is injected and tested with a local test double. Production authorization transport and verified-adventure interfaces remain unconnected until the existing auth contract, secure token handling, entitlement and age controls are reviewed. No network requests, fake identities, service credentials or server endpoints for 3D adventures are assumed.

Before enabling shared progress:
1. Agree on the approved account token flow and verified identity. Never pass an access token in a URL, log, scene or PlayerPrefs.
2. Extend the existing game's server scoring policy for an explicit adventure mission/session type and authoritative validation.
3. Define idempotency, replay prevention, consent, age eligibility, reconciliation and ranking.
4. Add authenticated client adapter and end-to-end integration tests using a test environment.
5. Reuse tournament and achievement services only through a reviewed contract. Local XP remains practice-only.

No modification was made to the Android repository or its server.
