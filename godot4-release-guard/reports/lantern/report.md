# Release Guard report: FAIL

- Project: Lantern Run \(Release Guard sample\)
- Godot: 4.3-stable \(official\)
- Generated: 2026-12-15T00:09:21Z
- Files scanned: 21
- Errors: 6, warnings: 5, info: 0

| Severity | Check | Code | Location | Message |
|---|---|---|---|---|
| error | deprecated\_api | removed\_api | res://scripts/old\_enemy.gd:4 | \[export\_keyword\] \`export\` keyword was removed: use the \@export annotation. |
| error | deprecated\_api | removed\_api | res://scripts/old\_enemy.gd:8 | \[rand\_range\] rand\_range\(\) was replaced by randf\_range\(\) / randi\_range\(\). |
| error | export\_presets | export\_missing\_file | res://data/levels.txt | A file the game uses will be missing from preset "Windows Desktop": it is not a resource and include\_filter does not match it \(used by res://scripts/main.gd:9\). |
| error | parse\_errors | script\_parse\_error | res://scripts/old\_enemy.gd:1 | Parse Error: Unexpected "Identifier" in class body. |
| error | references | missing\_reference | res://scenes/main.tscn:5 | Referenced file res://art/torch.png does not exist. |
| error | translations | missing\_translation | res://locale/strings.csv:3 | Key "START" has no text for locale "es". |
| warning | deprecated\_api | deprecated\_api | res://scripts/main.gd:5 | \[tilemap\] TileMap is deprecated since Godot 4.3: use one TileMapLayer node per layer. |
| warning | textures | oversized\_texture | res://art/sky\_background.png | Texture is 6000x8 px; the limit is 4096 px per side. |
| warning | translations | unknown\_translation\_key | res://scripts/main.gd:10 | tr\("CREDITS"\) uses a key that is in no translation table, so every locale shows the raw key. |
| warning | unused\_assets | unused\_asset | res://art/old\_logo.png | No scene, resource, script or setting references this file \(by path or UID\). |
| warning | unused\_assets | unused\_asset | res://scripts/old\_enemy.gd | No scene, resource, script or setting references this file \(by path or UID\). |
