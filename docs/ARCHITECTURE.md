# Unity architecture

## Engine and client

Unity 6.3 LTS and URP are the approved client engine. The fixed editor version is recorded in ProjectSettings. The first training district uses a Unity scene, CharacterController and colliders, a third-person follow camera, procedural meshes, UI controls and reusable shared materials. The editor initializer prepares URP assets with lower render scale, 2x MSAA, HDR disabled, limited shadow distance, and a 1024-pixel main shadow map. The runtime targets 30fps. These are initial design settings, not measured performance guarantees.

## Module boundaries

| Assembly or folder | Responsibility |
| --- | --- |
| Core | Engine-independent item definitions, region bounds, mission progression, practice rewards, validated snapshots and service interfaces |
| Runtime | Unity world presentation, movement, camera, pickups, UI input, practice persistence |
| Editor | Idempotent URP and project preparation and build prerequisites |
| Tests and PlayModeTests | Unity-oriented mission and scene smoke tests |
| tests/Domain | Dependency-free .NET runner for the same C# domain implementation |

The region is currently a single bounded practice area. Future regions should use versioned ScriptableObject/content catalogs, async scene loading, pooling, Addressables when measured needs justify them, and original art/animations. Do not put multiplayer transport or account credentials in rendering components. A server-authoritative session and match simulation must be designed separately.

## Quality and accessibility

Reuse materials and primitive meshes, avoid one-off materials per pickup, avoid per-frame HUD rebuilding, profile frame time and memory on a low-end Android device before increasing density, and use region streaming/LOD/compressed textures as maps expand. A basic camera and movement controller are in scope now; skeletal animation, vehicles, camera orbit and a complete city require additional development.

UI text is provided in Arabic and English; legacy Unity UI is only an initial presentation layer. Arabic glyph shaping, bidirectional text, fonts and screen-reader accessibility must be verified and improved using a suitable Unity text system before release. The current layout targets landscape.

Local practice data is intentionally untrusted, bounded and versioned. Account auth and multiplayer are not enabled. Store no tokens in PlayerPrefs. Do not send client-generated training XP to the server as verified achievements. See INTEGRATION.md.

## Build boundary

Editor-generated URP resources and package resolution must be verified using the pinned Editor with a valid license. The current hosted workspace can verify C# domain tests and project structure, but lacks Unity Editor. CI runs domain tests and CodeQL for actions and C# without a Unity license secret; no-build C# analysis cannot fully resolve generated Unity assemblies. Add a licensed Editor runner later with owner-controlled credentials and platform modules; never commit a license file or signing secret.
