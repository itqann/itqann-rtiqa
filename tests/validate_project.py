"""Structural checks that do not require the Unity Editor."""
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
assert (root / "ProjectSettings/ProjectVersion.txt").read_text().strip() == "m_EditorVersion: 6000.3.30f1"
manifest = json.loads((root / "Packages/manifest.json").read_text())["dependencies"]
assert manifest["com.unity.render-pipelines.universal"] == "17.3.0"
assert manifest["com.unity.ugui"] == "2.0.0"
asset_root = root / "Assets"
metadata = {}
for path in asset_root.rglob("*.meta"):
    guid = re.search(r"^guid: ([0-9a-f]{32})$", path.read_text(), re.M)
    assert guid, path
    original = Path(str(path)[:-5])
    assert original.exists(), str(path)
    assert guid[1] not in metadata, str(path)
    metadata[guid[1]] = original
for path in asset_root.rglob("*"):
    if path.suffix == ".meta" or path.name.startswith("."):
        continue
    assert Path(str(path) + ".meta").is_file(), path
scene = root / "Assets/RtiqaWorld/Scenes/TrainingCity.unity"
build_settings = (root / "ProjectSettings/EditorBuildSettings.asset").read_text()
assert str(scene.relative_to(root)) in build_settings
for guid in re.findall(r"guid: ([0-9a-f]{32})", scene.read_text() + build_settings):
    assert guid in metadata, guid
assert not (root / "package.json").exists()
for asmdef in asset_root.rglob("*.asmdef"):
    assert json.loads(asmdef.read_text())["name"]
print(f"Project structure OK: {len(metadata)} unique asset GUIDs and build-scene references")
