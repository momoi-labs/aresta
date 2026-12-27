---
"aresta": minor
---

Add `aresta-update` (`~/.local/bin/aresta-update`) and Omarchy `post-update` and
`post-boot` hooks so `omarchy update` keeps Aresta up to date and automatically
rebuilds `aresta-windows.so` whenever Hyprland updates, deferring plugin load
until restart when the running compositor is still on the previous ABI.
