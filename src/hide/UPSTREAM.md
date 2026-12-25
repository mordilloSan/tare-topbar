# Hide Top Bar

Copied from https://gitlab.gnome.org/tuxor1337/hidetopbar by `tools/vendor.sh hide`.

| | |
|---|---|
| Commit | `835f343cb00b3af9242ad6581413339c2ba24399` |
| Date | 2026-11-09 |

The files in this folder are upstream's. Change them only to fix something that cannot wait
for upstream, and keep the change as a patch in `tools/patches/hide`: the next
`tools/vendor.sh hide` overwrites the files and then applies those patches.

## Local changes

One patch in `tools/patches/hide` for each. In the code, each one has a comment that
starts with "Tare Topbar:".

- `panelVisibilityManager.js`: `hide()` stops watching the pointer when the bar has to stay
  and the pointer is no longer on it. The listener was only removed by a hide that went
  through, so with intellihide on and no window near the bar it ran the hide check on every
  pointer move, from the first visit to the overview until a window next reached the bar.
- `panelVisibilityManager.js`: `_disablePressureBarrier()` also destroys the `PressureBarrier`
  and disconnects its handler. A new one is made on every change of monitors or of a pressure
  setting, and the old ones stayed until the extension was turned off.
- `intellihide.js`: `_windowCreated()` adds no handlers while intellihide is off. They ran on
  every move and resize of every window only to return at once.
