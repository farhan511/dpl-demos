# Release Guard report: FAIL

- Project: Faults Deprecated
- Godot: 4.3-stable \(official\)
- Generated: 2026-12-15T00:09:22Z
- Files scanned: 7
- Errors: 15, warnings: 2, info: 0

| Severity | Check | Code | Location | Message |
|---|---|---|---|---|
| error | deprecated\_api | removed\_api | res://scripts/legacy.gd:1 | \[tool\_keyword\] \`tool\` keyword was removed: use \@tool. |
| error | deprecated\_api | removed\_api | res://scripts/legacy.gd:2 | \[kinematic\_body\_2d\] KinematicBody2D was renamed CharacterBody2D. |
| error | deprecated\_api | removed\_api | res://scripts/legacy.gd:4 | \[export\_keyword\] \`export\` keyword was removed: use the \@export annotation. |
| error | deprecated\_api | removed\_api | res://scripts/legacy.gd:5 | \[onready\_keyword\] \`onready\` keyword was removed: use \@onready. |
| error | deprecated\_api | removed\_api | res://scripts/legacy.gd:6 | \[setget\] \`setget\` was removed: use property set/get blocks. |
| error | deprecated\_api | removed\_api | res://scripts/legacy.gd:7 | \[pool\_arrays\] Pool\*Array types were renamed Packed\*Array. |
| error | deprecated\_api | removed\_api | res://scripts/legacy.gd:11 | \[yield\] \`yield\(\)\` was removed: use await. |
| error | deprecated\_api | removed\_api | res://scripts/legacy.gd:12 | \[file\_class\] File was replaced by FileAccess.open\(\). |
| error | deprecated\_api | removed\_api | res://scripts/legacy.gd:13 | \[instance\_method\] PackedScene.instance\(\) was renamed instantiate\(\). |
| error | deprecated\_api | removed\_api | res://scripts/legacy.gd:14 | \[connect\_string\_method\] connect\(signal, target, "method"\) was replaced by signal.connect\(callable\). |
| error | deprecated\_api | removed\_api | res://scripts/legacy.gd:15 | \[editor\_hint\] Engine.editor\_hint was replaced by Engine.is\_editor\_hint\(\). |
| error | deprecated\_api | removed\_api | res://scripts/legacy.gd:17 | \[math\_renames\] Renamed in Godot 4: snapped\(\), deg\_to\_rad\(\), rad\_to\_deg\(\), linear\_to\_db\(\), db\_to\_linear\(\). |
| error | deprecated\_api | removed\_api | res://scripts/legacy.gd:17 | \[rand\_range\] rand\_range\(\) was replaced by randf\_range\(\) / randi\_range\(\). |
| error | deprecated\_api | removed\_api | res://scripts/legacy.gd:18 | \[os\_window\] OS window functions moved to DisplayServer / Window. |
| error | parse\_errors | script\_parse\_error | res://scripts/legacy.gd | Parse Error: Unexpected "Identifier" in class body. |
| warning | deprecated\_api | deprecated\_api | res://scripts/editor\_tool.gd:6 | \[get\_editor\_interface\] EditorPlugin.get\_editor\_interface\(\) is deprecated since Godot 4.2: use the EditorInterface singleton. |
| warning | deprecated\_api | deprecated\_api | res://scripts/tiles.gd:4 | \[tilemap\] TileMap is deprecated since Godot 4.3: use one TileMapLayer node per layer. |
