# Release Guard report: FAIL

- Project: Faults Translations
- Godot: 4.3-stable \(official\)
- Generated: 2026-12-15T00:09:23Z
- Files scanned: 14
- Errors: 7, warnings: 1, info: 0

| Severity | Check | Code | Location | Message |
|---|---|---|---|---|
| error | translations | missing\_translation | res://locale/po/de.po | Key "OPTIONS" is missing for locale "de". |
| error | translations | missing\_translation | res://locale/po/de.po | Key "QUIT" is missing for locale "de". |
| error | translations | missing\_translation | res://locale/po/fr.po:8 | Key "QUIT" has no text for locale "fr". |
| error | translations | missing\_translation | res://locale/po/fr.po:12 | Key "OPTIONS" has no text for locale "fr". |
| error | translations | missing\_translation | res://locale/semi.csv:2 | Key "OK" has no text for locale "de". |
| error | translations | missing\_translation | res://locale/ui.csv:3 | Key "BYE" has no text for locale "fr". |
| error | translations | missing\_translation | res://locale/ui.csv:7 | Key "EMPTY\_EN" has no text for locale "en". |
| warning | translations | unknown\_translation\_key | res://scripts/ui.gd:6 | tr\("NOT\_A\_KEY"\) uses a key that is in no translation table, so every locale shows the raw key. |
