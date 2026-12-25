#!/usr/bin/env bash
# The fixes Tare Topbar keeps for the Bluetooth part (tools/patches/bluetooth): nothing made
# for a device stays in memory once it is destroyed, a device manager that is destroyed makes
# nothing new, the wait at start-up does not keep a processor busy, and BlueZ is asked about
# devices without waiting for it.
#
# Needs a shell built with Bluetooth. It reads the properties of the devices paired on this
# machine and connects to none; BudsLink is a stand-in on this session's own bus.
set -euo pipefail
# shellcheck source=tools/try/lib.sh
source "$(dirname "$0")/lib.sh"
METER="$(part bluetooth)._meter"
REPO=$(cd "$HERE/../.." && pwd)
APPS_CHANGED="imports.gi.Shell.AppSystem.get_default().emit('installed-changed')"
alive() {
	shell_eval "global.$1.filter(r => r.deref()).length"
}

pid=$(shell_eval 'new imports.gi.Gio.Credentials().get_unix_pid()')
# Milliseconds of processor time the shell uses while this sleeps for $1 seconds.
shell_cpu_for() {
	local user system before
	read -r user system < <(cut -d' ' -f14,15 "/proc/$pid/stat")
	before=$((user + system))
	sleep "$1"
	read -r user system < <(cut -d' ' -f14,15 "/proc/$pid/stat")
	echo $(((user + system - before) * 1000 / $(getconf CLK_TCK)))
}

sleep 2
expect "Bluetooth part started" "$(shell_eval "Boolean($METER._bluetoothToggle)")" true

in_shell hover-menus.js
in_shell gatt-devices.js
in_shell gatt-scan.js
in_shell manager-destroy.js
sleep 3
expect "hover menus" "$(shell_eval 'global._hoverDone')" '"made and destroyed 20"'
expect "GATT devices" "$(shell_eval 'global._gattDone')" '"made and destroyed 10, D-Bus helpers not shut down: 0"'
expect "GATT scan destroyed while it waited for BlueZ" "$(shell_eval 'global._gattScan')" \
	'"{\"handlersLeftAfterDestroyDuringScan\":0,\"notificationsStartedAfterDestroy\":0,\"subscribedWhenLeftAlone\":1,\"handlersLeftAfterNormalDestroy\":0}"'
expect "device manager destroyed with devices connected" "$(shell_eval 'global._managerDestroy')" \
	'"{\"madeWhileAlive\":true,\"devicesMadeWhileDestroyed\":0,\"clientMadeWhileDestroyed\":false}"'

gjs -m "$HERE/helpers/budslink-service.js" "$REPO" &
budslink=$!
sleep 2
in_shell budslink-client.js
sleep 6
kill "$budslink"
wait "$budslink" 2>/dev/null || true
expect "BudsLink client" "$(shell_eval 'global._buds')" \
	'"{\"added\":3,\"keptAfterRemoval\":0,\"heartbeatAfterDestroy\":false,\"addedAgain\":3}"'

collect
expect "hover menus still in memory" "$(alive _hoverRefs)" 0
expect "GATT devices still in memory" "$(alive _gattRefs)" 0
expect "BudsLink devices still in memory after BudsLink removed them" "$(alive _budsRemoved)" 0
expect "BudsLink devices still in memory after the client was destroyed" "$(alive _budsDestroyed)" 0

# The device manager only exists with the companion setting on, which tools/try.sh turns off.
# BudsLink is not on this bus and is not installed here, so no earbuds are touched.
ext_set bluetooth:enable-companion true
sleep 2
in_shell bluez-proxies.js
sleep 2
expect "BlueZ proxies the device manager keeps" "$(shell_eval 'global._dbus')" \
	'"{\"keptProxiesMatchFreshOnes\":true,\"anItemForEachDevice\":true,\"itemsInSortedOrder\":true,\"newDeviceKnownAtOnce\":false,\"newDeviceKnownLater\":true,\"syncAskedForIt\":true,\"oneProxyForEachDevice\":true}"'
before=$(shell_eval "$METER.enhancedDeviceManager._bluezProxies.size")
shell_do "for (let i = 0; i < 20; i++) $METER.sync()"
expect "proxies made by 20 more syncs" "$(($(shell_eval "$METER.enhancedDeviceManager._bluezProxies.size") - before))" 0
expect "device manager kept when the list of apps changes" \
	"$(shell_eval "const m = $METER; const before = m.enhancedDeviceManager; $APPS_CHANGED; before !== null && m.enhancedDeviceManager === before")" true
expect "device manager made again when BudsLink is installed" \
	"$(shell_eval "const m = $METER; const before = m.enhancedDeviceManager; const s = m._appSystem; const real = imports.gi.Shell.AppSystem.prototype.lookup_app; s.lookup_app = id => id.includes('BudsLink') ? {} : real.call(s, id); $APPS_CHANGED; m.enhancedDeviceManager !== before && m.isBudsLinkInstalled")" true
expect "device manager made again when BudsLink is removed" \
	"$(shell_eval "const m = $METER; const before = m.enhancedDeviceManager; delete m._appSystem.lookup_app; $APPS_CHANGED; m.enhancedDeviceManager !== before && !m.isBudsLinkInstalled")" true

# Hiding BudsLink among the background apps waits for an item of Quick Settings in the same
# way as the part itself does, further down.
BACKGROUND='Main.panel.statusArea.quickSettings._backgroundApps'
shell_do "global._apps = $BACKGROUND; Main.panel.statusArea.quickSettings._backgroundApps = null"
ext_set bluetooth:hide-budslink-background-apps true
sleep 1
expect "shell uses under 0.5 s of processor in 3 s of waiting for the background apps" "$(($(shell_cpu_for 3) < 500))" 1
shell_do 'Main.panel.statusArea.quickSettings._backgroundApps = global._apps'
sleep 1
expect "background apps are filtered once their item is there" "$(shell_eval "Boolean($METER._hideBackgroundApps._backgroundApps) && !($BACKGROUND.quickSettingsItems[0]._proxy instanceof imports.gi.Gio.DBusProxy)")" true
ext_set bluetooth:hide-budslink-background-apps false
sleep 1
expect "the shell's own list of background apps is back" "$(shell_eval "$BACKGROUND.quickSettingsItems[0]._proxy instanceof imports.gi.Gio.DBusProxy")" true
ext_set bluetooth:enable-companion false

# The part waits for the Bluetooth item of Quick Settings. Take it away and start the part.
ext_set bluetooth-enabled false
sleep 1
shell_do 'global._bt = Main.panel.statusArea.quickSettings._bluetooth; Main.panel.statusArea.quickSettings._bluetooth = null'
ext_set bluetooth-enabled true
sleep 1
expect "shell uses under 0.5 s of processor in 3 s of waiting for Quick Settings" "$(($(shell_cpu_for 3) < 500))" 1
shell_do 'Main.panel.statusArea.quickSettings._bluetooth = global._bt'
sleep 2
expect "Bluetooth part started once the item is there" "$(shell_eval "Boolean($METER._bluetoothToggle)")" true
finish
