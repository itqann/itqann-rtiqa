# Rtiqa World | رتقاء — عالم المغامرات

Explore • Learn • Discover • Compete

Rtiqa World is an original educational 3D adventure game for a worldwide audience. Players explore, collect backpacks, books, pencils and scientific tools, solve problems and compete through knowledge and cooperation. Android is the first target. The game is independent of the existing Rtiqa Global Android app.

## Unity foundation

This branch replaces the previous web prototype with a Unity project. It contains C# mission rules and a procedural training scene with a third-person explorer, collision-aware movement, camera, equipment pickups, inventory, practice XP, a circuit challenge, local save, and Arabic/English text. The world is a training area. Final art, Arabic shaping and accessibility, native device performance, multiplayer, and the shared account integration require further implementation and Unity verification.

- Unity **6.3 LTS, 6000.3.30f1**
- Universal Render Pipeline **17.3.0**
- C# isolated domain assembly and runtime components
- No paid cloud services, production credentials, copied proprietary game assets or external asset packs

## Open the project

1. Install Unity Hub and Unity Editor 6000.3.30f1, selecting Android Build Support, SDK/NDK Tools and OpenJDK if developing for Android. Use an eligible Unity license.
2. Clone this branch and use Hub's **Add project from disk** to select the repository root (the folder containing Assets, Packages and ProjectSettings).
3. On first import, let Unity resolve packages and compile. The editor setup creates the version-specific URP pipeline, renderer and shared material. If needed, choose **Rtiqa World > Prepare foundation**.
4. Open `Assets/RtiqaWorld/Scenes/TrainingCity.unity` and press Play.
5. Use WASD, arrow keys, or touch direction controls. Gather four tools and use the station interaction button or E. The challenge is a safe conceptual simulation, never a real-world high-voltage repair.

The setup generates Unity serialization files and a package lock after import; review and commit those files once the project has been verified in the licensed Editor. Existing valid generated pipeline data is preserved on repeated preparation. Missing renderer references are repaired with a project-owned renderer asset. Builds require a valid persistent default renderer, active URP quality override, Lit material and enabled training scene. Configuration conflicts are reported rather than overwritten. Use the legacy input handler for the current keyboard and touch prototype. In Player Settings, verify Active Input Handling is Input Manager (Old) or Both before running; the project has no external input package.

## Verification

Run the real domain code without a licensed Unity installation using .NET 8:

```sh
dotnet run --project tests/Domain/Domain.Tests.csproj --configuration Release
python3 tests/validate_project.py
```

In a configured Unity Editor, use Window > General > Test Runner and run EditMode and PlayMode. The included PlayMode smoke test loads the training scene and checks the world, player, camera, HUD, movement, world boundaries and local save decoding. The branch CI runs the independent domain and structural checks and CodeQL; it does not substitute for Unity tests. Unity package resolution, Editor compilation, render pipeline import, PlayMode tests and Android build must be verified before treating this foundation as production-ready. The .NET runner does not test Unity engine APIs or rendering.

See [game vision](docs/GAME_VISION.md), [architecture](docs/ARCHITECTURE.md), [Rtiqa integration](docs/INTEGRATION.md), and [roadmap](docs/ROADMAP.md).

## License

See [LICENSE](LICENSE). Use only assets with documented permission and attribution.
