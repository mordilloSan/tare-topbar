# Bluetooth Battery Meter

Copied from https://github.com/maniacx/Bluetooth-Battery-Meter by `tools/vendor.sh bluetooth`.

| | |
|---|---|
| Commit | `e480e74883fe5d24900dc68b8e4e68d96b4533aa` |
| Date | 2026-12-23 |

The files in this folder are upstream's. Change them only to fix something that cannot wait
for upstream, and say so here, because the next `tools/vendor.sh bluetooth` overwrites them.

## Local changes

Make these again after the next `tools/vendor.sh bluetooth`, unless upstream has them by then.
Each one has a comment that starts with "Tare Topbar:" in the code.

- `lib/widgets/onHoverMenu.js`: `destroy()` disconnects its handlers from the settings and from
  the menu. Without that, every hover menu ever made stays in memory until the shell restarts,
  and one is made each time a device connects, the screen unlocks or a setting changes.
- `lib/bluetoothToggle.js` and `lib/hideBackgroundApps.js`: the wait for the Quick Settings
  item is a 100 ms timer and not an idle source. The idle source kept one processor fully busy
  until the item appeared, and for good on a shell where it never does.
- `lib/devices/gattBas/gattBasDevices.js`: `destroy()` destroys its `GattBasDbus` and
  disconnects its handler from the settings. Without that, every Bluetooth LE device that was
  ever connected keeps its D-Bus proxies and stays in memory until the shell restarts.
- `lib/bluezDeviceProxy.js`, `lib/enhancedDeviceSupportManager.js`, `lib/bluetoothToggle.js`
  and `lib/devices/gattBas/gattBasDevices.js`: the manager keeps one BlueZ proxy for each
  device and makes it without waiting for BlueZ. Upstream made a new one for every paired
  device on every sync, and the shell stood still until BlueZ had answered each of them. The
  toggle makes the item of a device once its proxy is ready (`isDeviceKnown`), and the GATT
  device takes the manager's proxy and does not make its own.
