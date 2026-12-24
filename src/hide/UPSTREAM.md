# Hide Top Bar

Copied from https://gitlab.gnome.org/tuxor1337/hidetopbar by `tools/vendor.sh hide`.

| | |
|---|---|
| Commit | `835f343cb00b3af9242ad6581413339c2ba24399` |
| Date | 2026-11-09 |

The files in this folder are upstream's. Change them only to fix something that cannot wait
for upstream, and say so here, because the next `tools/vendor.sh hide` overwrites them.

## Local changes

Make these again after the next `tools/vendor.sh hide`, unless upstream has them by then.
Each one has a comment that starts with "Tare Topbar:" in the code.

- `panelVisibilityManager.js`: `hide()` stops watching the pointer when the bar has to stay
  and the pointer is no longer on it. The listener was only removed by a hide that went
  through, so with intellihide on and no window near the bar it ran the hide check on every
  pointer move, from the first visit to the overview until a window next reached the bar.
