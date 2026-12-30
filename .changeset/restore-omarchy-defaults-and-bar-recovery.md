---
"aresta": minor
---

Add **Restore Omarchy defaults** under **Doctor > Backup & Restore** to switch
back to Tokyo Night, restore Omarchy's default bar and dock pins, turn off
Aresta features and managed authorization, and reset each feature's settings to
Aresta defaults after saving a backup. **Undo** returns to the previous setup,
including theme, wallpaper, and shell layouts.

Fix the menu bar staying hidden or loading without widgets when switching
between Aresta's bar and Omarchy's bar: `plugins/bar/Bar.qml` now honors
Omarchy's `bar-off` toggle and `syncHidden` IPC, clears `bar-off` on bar
switches, and requests a plugin rescan when placed widgets arrive without
compiled components.
