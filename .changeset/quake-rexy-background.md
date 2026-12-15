---
"aresta": patch
---

The menu bar reads the Quake console color a second time one second after the
first read. An app that paints its final background late no longer leaves the
bar with its startup color.

The Quake console no longer flashes the screen bright when it opens. The menu
bar keeps its own dim around the console until the Hyprland dim fades in.

The menu bar keeps the console color while the Quake console closes and returns
to its own color only after the console is gone.

Choose how the Quake console opens and closes in **Aresta Settings > Quake
Console > Animation**: Slide, Fade, Curtain or Dynamic. Dynamic stays the
default, and the preview plays the selected style.

The console no longer covers its window with a flat color when no snapshot is
ready or animations are reduced. The menu bar dim now starts when Hyprland
opens the console, uses the Hyprland dim strength and follows the Hyprland
animation switch.
