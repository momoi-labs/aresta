---
"aresta": patch
---

Work with Omarchy 4.6 and Hyprland 0.57. The dock and the menu bar start again without errors, because they no longer use the window remap guard and the indicator peek that Omarchy 4.6 removed. The `aresta-windows` plugin builds against the Hyprland 0.57 headers and keeps the square title bar seam, the blurred shadow and the tiled shadow isolation. Aresta Search opens Omarchy's new keybindings list from Super+K, the Learn menu and `omarchy-menu-keybindings`, and the menu button opens the search without a round trip through the CLI. The Quake console keys move off `` Super+` `` again under Omarchy 4.6's keycode bindings, so the window cycle key has a single binding.
