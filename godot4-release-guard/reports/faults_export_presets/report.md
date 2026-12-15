# Release Guard report: FAIL

- Project: Faults Export Presets
- Godot: 4.3-stable \(official\)
- Generated: 2026-12-15T00:09:23Z
- Files scanned: 5
- Errors: 5, warnings: 2, info: 0

| Severity | Check | Code | Location | Message |
|---|---|---|---|---|
| error | export\_presets | export\_filter\_empty | res://export\_presets.cfg | Preset "Linux selected" exports only selected resources, but none are selected: the export would contain no game files. |
| error | export\_presets | missing\_icon | res://export\_presets.cfg | Preset "Mac" option application/icon points to res://icons/mac\_missing.png, which does not exist. |
| error | export\_presets | export\_filter\_empty | res://export\_presets.cfg | Preset "Web scenes" exports only selected scenes, but none are selected: the export would contain no game files. |
| error | export\_presets | export\_listed\_file\_missing | res://export\_presets.cfg | Preset "Web scenes" lists res://scenes/gone.tscn, which does not exist. |
| error | export\_presets | missing\_main\_scene | res://project.godot | application/run/main\_scene is not set: an exported game has no scene to start. |
| warning | export\_presets | unset\_icon | res://export\_presets.cfg | Preset "Windows" \(Windows Desktop\) has no icon set and the project icon is not set either. |
| warning | export\_presets | unset\_icon | res://project.godot | application/config/icon is not set: the game and exports use the default Godot icon. |
