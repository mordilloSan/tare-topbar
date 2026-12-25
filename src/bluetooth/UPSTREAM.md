# Bluetooth Battery Meter

Copied from https://github.com/maniacx/Bluetooth-Battery-Meter by `tools/vendor.sh bluetooth`.

| | |
|---|---|
| Commit | `e480e74883fe5d24900dc68b8e4e68d96b4533aa` |
| Date | 2026-12-23 |

The files in this folder are upstream's. Change them only to fix something that cannot wait
for upstream, and keep the change as a patch in `tools/patches/bluetooth`: the next
`tools/vendor.sh bluetooth` overwrites the files and then applies those patches.

## Local changes

One patch in `tools/patches/bluetooth` for each. In the code, each one has a comment that
starts with "Tare Topbar:".

- `lib/widgets/onHoverMenu.js`: `destroy()` disconnects its handlers from the settings and from
  the menu. Without that, every hover menu ever made stays in memory until the shell restarts,
  and one is made each time a device connects, the screen unlocks or a setting changes.
- `lib/bluetoothToggle.js` and `lib/hideBackgroundApps.js`: the wait for the Quick Settings
  item is a 100 ms timer and not an idle source. The idle source kept one processor fully busy
  until the item appeared, and for good on a shell where it never does.
- `lib/devices/gattBas/gattBasDevices.js`: `destroy()` destroys its `GattBasDbus` and
  disconnects its handler from the settings. Without that, every Bluetooth LE device that was
  ever connected keeps its D-Bus proxies and stays in memory until the shell restarts.
- `lib/devices/gattBas/gattBasDbus.js`: a scan for battery characteristics that is still
  waiting for BlueZ when `destroy()` runs no longer subscribes to them afterwards.
- `lib/bluezDeviceProxy.js`, `lib/enhancedDeviceSupportManager.js`, `lib/bluetoothToggle.js`
  and `lib/devices/gattBas/gattBasDevices.js`: the manager keeps one BlueZ proxy for each
  device and makes it without waiting for BlueZ. Upstream made a new one for every paired
  device on every sync, and the shell stood still until BlueZ had answered each of them. The
  toggle makes the item of a device once its proxy is ready (`isDeviceKnown`), and the GATT
  device takes the manager's proxy and does not make its own.
- `lib/dbusClient.js`: the client keeps the devices BudsLink announces and destroys each one
  when BudsLink removes it, when BudsLink goes away and when the client is destroyed; a device
  that is destroyed disconnects its handlers. Without that, every device ever announced stayed
  in memory and went on reading state updates. `holdService()` also no longer starts its
  heartbeat timer on a client that was destroyed while the call was on its way.
- `lib/bluetoothToggle.js`: `_isBudsLinkInstalled()` makes the device manager again only when
  BudsLink was installed or removed, and not on every change of the list of installed apps.
- `lib/enhancedDeviceSupportManager.js`: a manager that is being destroyed makes no new
  devices. `destroy()` syncs the toggle for each device it destroys, and the sync gave a
  device that was still connected a new GATT device or a new BudsLink client, which nothing
  destroyed: one more each time a setting of those devices changed.
