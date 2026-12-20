# Architecture

## Current web foundation

Three.js is the initial rendering technology to support browser-based iteration and the planned Google AI Studio workflow. Vite provides a repeatable local build. Evaluate native engine and deployment choices against device performance, animation, physics, tooling, multiplayer, accessibility, offline usage and team capacity before committing to a production client. The current prototype does not establish that a web renderer meets worldwide production requirements.

The pure mission state and content IDs are independent of Three.js. The renderer visualizes that state. The app translates keyboard/touch input into state transitions and presents localized controls. Browser storage is versioned, treated as untrusted, and restricted to solo practice. It is not a secure database. No account identity or personal information is stored.

## Target boundaries

| Component | Responsibility |
| --- | --- |
| World client | Rendering, camera, movement, animation, inventory UI and accessibility |
| Game rules | Validated mission state, objectives, content IDs, progression and deterministic rules |
| Content | Regions, missions, items, translations, educational review and asset licensing |
| Persistence | Versioned local practice saves and later authenticated sync |
| Game server (planned) | Authoritative session state, validated actions, replay prevention, match coordination |
| Rtiqa integration (planned) | Shared account authorization, approved achievement and tournament contract |

Scale by independently streamable regions and content bundles, not a single enormous scene. Use documented units and coordinate systems. Profile rendering on low-memory Android devices. Add level-of-detail, instancing, compressed assets and device quality levels where measurements justify them. Keep mission rules separate from network transport and rendering. Do not trust client-supplied XP or completion in online play.

## Security and operations

- No production secrets or service credentials in source or browser bundles.
- Validate backend authorization, request size, mission IDs and event ordering before awarding server-side rewards.
- Separate private sessions, practice progress and verified competitive outcomes.
- Offline practice should remain useful; build explicit conflict reconciliation and replay-safe sync later.
- All production deployment and external service spending require the project owner's decision.
- Maintain dependency locks, security checks, original assets and tests with each change.
