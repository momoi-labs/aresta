---
"aresta": minor
---

Aresta Settings can export and import your settings. The Doctor page has a Backup & Restore card. Export writes the settings and the on or off state of the Aresta plugins to a TOML file. Import also takes a plain `settings.toml`. It checks the whole file before it changes anything and shows the line and reason of each error. It saves the current settings to `~/.config/aresta/backups/` first, then applies the file and reloads like a normal change.
