# AppIndicator and KStatusNotifierItem Support

Copied from https://github.com/ubuntu/gnome-shell-extension-appindicator by `tools/vendor.sh tray`.

| | |
|---|---|
| Commit | `fbc758a467d816ad5d6e9a81148ee7b6b7ba1287` |
| Date | 2026-10-05 |

The files in this folder are upstream's. Change them only to fix something that cannot wait
for upstream, and keep the change as a patch in `tools/patches/tray`: the next
`tools/vendor.sh tray` overwrites the files and then applies those patches.

## Local changes

One patch in `tools/patches/tray` for each. In the code, each one has a comment that
starts with "Tare Topbar:".

- `indicatorStatusIcon.js`: `addIconToPanel()` connects its handler for the position setting
  once for each icon. The handler calls the function again, so each change of the position
  doubled the handlers, and the icon was put in the bar 1, 2, 4, 8... times.
- `appIndicator.js`: a cancellable made for one refresh of an item's properties, or for one
  icon being loaded, lets go of the item's cancellable when it is done. Without that, each one
  stayed in memory until the item left the tray: four for every change of an item's icon.
- `appIndicator.js`: `_getIconData()` gives an item's icon theme its folder only when the
  folder changed. Upstream compared a list with the folders in it, which never matches, so
  the theme read the folder again for every icon it had not shown yet.
