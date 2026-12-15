# Release Guard report: FAIL

- Project: Faults References
- Godot: 4.3-stable \(official\)
- Generated: 2026-12-15T00:09:22Z
- Files scanned: 14
- Errors: 12, warnings: 2, info: 0

| Severity | Check | Code | Location | Message |
|---|---|---|---|---|
| error | parse\_errors | script\_parse\_error | res://scripts/loader.gd:3 | Parse Error: Preload file "res://art/missing\_icon.png" does not exist. |
| error | references | missing\_inherited\_scene | res://scenes/child.tscn:3 | Inherited scene base res://scenes/gone\_base.tscn does not exist. Its UID uid://bfrbase0001 is not known either. |
| error | references | missing\_reference | res://scenes/main.tscn:3 | Referenced file res://art/missing.png does not exist. |
| error | references | missing\_reference | res://scenes/main.tscn:4 | Referenced file res://art/hero.png does not exist. Its UID uid://bfrstale001 is not known either. |
| error | references | missing\_reference | res://scenes/main.tscn:5 | Referenced file res://art/gone.png does not exist. Its UID uid://bfrgone0001 is not known either. |
| error | references | missing\_reference | res://scenes/main.tscn:6 | Referenced file res://art/tree.png does not exist. Its UID uid://bfrtree0001 is not known either. |
| error | references | missing\_reference | res://scenes/main.tscn:7 | Referenced file res://art/hero.png does not exist. Its UID uid://bfrhero0001 is not known either. |
| error | references | missing\_reference | res://scenes/main.tscn:9 | Referenced file res://scenes/bin.scn does not exist. |
| error | references | missing\_reference | res://scripts/loader.gd:3 | Script preload res://art/missing\_icon.png does not exist. |
| error | references | missing\_reference | res://scripts/loader.gd:7 | Script load res://levels/nope.tscn does not exist. |
| error | references | unknown\_uid | res://scripts/loader.gd:8 | uid://bfrunknown1 does not match any file in the project. |
| error | references | missing\_reference | res://scripts/loader.gd:11 | Script path res://data/missing.json does not exist. |
| warning | imports | orphan\_import | res://art/hero.png.import | The source file res://art/hero.png no longer exists; delete this .import file. |
| warning | imports | orphan\_import | res://art/moved/tree.png.import | The source file res://art/moved/tree.png no longer exists; delete this .import file. |
