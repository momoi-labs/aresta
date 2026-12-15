---
"aresta": patch
---

Choose how the Quake console opens and closes in **Aresta Settings > Quake
Console > Animation**: Slide, Fade, Curtain, Dynamic or None. Dynamic stays the
default, and the preview plays the selected style. None opens and closes the
console, its dim and the bar color at once, and disables Duration while keeping
its value for the other styles.

With the updated `aresta-windows` plugin, Hyprland owns the console dim
directly using its `dim_special` strength and animation settings. This stops
the bright flash on open and snaps the dim for None. With an older plugin,
Aresta falls back to drawing the bar dim itself and None keeps Hyprland's dim
animation.

Animated closes capture the console and wait for the cover frame to present
before hiding the window. If capture or presentation misses its 65 ms bound,
Aresta falls back to an instant close instead of animating without a ready
frame. The menu bar keeps the console color until the close finishes.

Desktop clicks recover and no longer get blocked after the console closes or a
toggle stalls. The full-screen panel layer stays hidden at rest and drops its
input mask when idle, while serialized commands, timeouts and a recovery guard
clear stuck open, close or drag states.

When window color matching is on, the menu bar samples the console color once
more, one second after the first read. Apps that paint their final background
shortly after opening update the bar instead of keeping their startup color.
Sampling stops after that single retry, so later background changes wait until
the next open.
