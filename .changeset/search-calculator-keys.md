---
"aresta": patch
---

The Aresta Search calculator accepts a comma as the decimal separator, so `1+1,22` gives `2.22` like `1+1.22`, and Enter copies that result. Malformed numbers such as `1,,2` or `1,2,3` stay rejected. Esc closes the search while it shows a result, instead of only clearing the field.
