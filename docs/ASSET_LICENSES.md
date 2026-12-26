# Rtiqa World — Commercial Asset & License Audit

All visual, 3D, audio, font, and runtime assets shipped in **Rtiqa World** are strictly verified for commercial distribution (`CC0-1.0`, `MIT`, `OFL-1.1`, or original studio-generated procedural assets). Zero non-commercial, watermarked, or unlicensed assets are included.

| Asset Group | Location | License | Source / Notes |
| --- | --- | --- | --- |
| 3D Rendering & GLTF Pipeline | `three` (`THREE.WebGLRenderer`, `GLTFLoader`, PBR materials) | `MIT` | Open-source Three.js core & JSM loaders |
| 3D Explorers, NPCs, Buildings & Props | `src/world/characterFactory.ts`, `src/world/RtiqaWorldEngine.ts`, `src/world/assetRegistry.ts` | `ORIGINAL-PROCEDURAL` | Built mathematically from Three.js primitives (`BoxGeometry`, `CylinderGeometry`, `TorusGeometry`, rounded boxes, articulated joints) |
| Procedural PBR Textures | `src/world/proceduralTextures.ts` | `ORIGINAL-PROCEDURAL` | Synthesized on offscreen `<canvas>` at boot (marble, brickwork, foliage, brushed alloy, contact shadows) |
| Synthesized Sound Effects | `src/core/soundEngine.ts` | `ORIGINAL-PROCEDURAL` | Real-time Web Audio API oscillators and envelopes (no copyrighted `.mp3`/`.wav` samples) |
| Typography (`Cairo`, `Plus Jakarta Sans`) | `index.html` / CSS | `OFL-1.1` | SIL Open Font License 1.1 commercial-safe font families with system sans fallback |
| Future External `.glb`/`.gltf` Hydration | `src/world/assetRegistry.ts` | `CC0-1.0` / `MIT` only | External models loaded via `loadCommercialGltfOrFallback()` must carry an explicit `CC0-1.0` or `MIT` manifest entry; offline/headless runs fall back cleanly to procedural assemblies |
| Upgraded Articulated Vehicles & Landmarks | `src/world/worldVisualUpgrades.ts` | `ORIGINAL-PROCEDURAL` | Multi-part sculpted school bus, train platforms, sports court, coastal cove, windmill & aqueduct |
| **Rigged Humanoid Characters (49-bone, active)** | `public/assets/models/explorer_casual.glb`, `explorer_adventurer.glb`, `explorer_scholar_f.glb` | `CC0-1.0` | Quaternius Modular Men/Women (2026-12-25) via `trebeljahr/quaternius-showcase` (MIT mirror). Animated via `src/world/gltfHydrator.ts` (`solveHumanoidPose`) with live appearance tinting & procedural fallback |
| **Nature, Streetscape & River Vessels (active)** | `public/assets/models/tree_1.glb`–`tree_4.glb`, `bush_1.glb`, `rock_1.glb`, `streetlight_single.glb`, `boat_sail.glb`, `boat_row.glb` | `CC0-1.0` | Quaternius Simple Nature, Modular Streets & Ships packs (2026-12-25). Hydrated progressively via `src/world/gltfHydrator.ts` with LOD & LRU budget (`src/world/assetLodManager.ts`) |
| Progressive Asset Licenses Notice | `public/assets/models/README_LICENSES.txt` | `CC0-1.0` | Exact asset list & public-domain dedication |

## Recommended Commercial-Safe External `.glb` Sources (Optional Future Hydration)

Any future external `.glb`/`.gltf` packs added under `public/assets/` must come strictly from verified commercial-safe licenses with local bundling (zero hotlinking):

| Provider | License | Best Asset Categories | Verification Rule |
| --- | --- | --- | --- |
| [Kenney Assets](https://kenney.nl/assets) | `CC0-1.0` (Public Domain) | Modular city buildings, stylized vehicles, nature props, UI icons | Record pack name + download date in this file |
| [Quaternius](https://quaternius.com/) | `CC0-1.0` (Public Domain) | Rigged humanoids, animations (idle/walk/run/jump), animals, trees | Convert/compress with Draco/glTF-Transform under budget |
| [Poly Haven](https://polyhaven.com/) | `CC0-1.0` (Public Domain) | Seamless 1K/2K PBR textures (`stone`, `wood`, `asphalt`, `grass`) | Keep textures local & `<= 1024px` for mobile/WebGL memory |
| [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets) | `CC0` / `MIT` (per model) | Reference shaders, PBR test calibration props | Verify per-model `LICENSE` before adding |

Do **not** bundle assets under `CC-BY-NC`, `CC-BY-SA` (incompatible terms), watermarked marketplaces, or unlicensed rips.

