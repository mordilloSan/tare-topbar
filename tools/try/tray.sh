#!/usr/bin/env bash
# The fixes Tare Topbar keeps for the tray (tools/patches/tray): an icon is put in the bar
# once for each change of the position setting, not twice as often every time; an item that
# changes its icon leaves nothing behind for each change; and an item with icons of its own
# has their folder read once.
set -euo pipefail
# shellcheck source=tools/try/lib.sh
source "$(dirname "$0")/lib.sh"
ICON="Main.panel.statusArea[Object.keys(Main.panel.statusArea).find(k => k.startsWith('appindicator-'))]"

gjs -m "$HERE/helpers/tray-item.js" &
item=$!
sleep 4
expect "tray icons" "$(shell_eval "Object.keys(Main.panel.statusArea).filter(k => k.startsWith('appindicator-')).length")" 1

shell_do "global._adds = 0; const add = Main.panel.addToStatusArea.bind(Main.panel); Main.panel.addToStatusArea = (...args) => { global._adds++; return add(...args); }"
for position in left center right left center right; do
	ext_set tray:tray-pos "$position"
	sleep 0.5
done
sleep 1
expect "times the icon was put in the bar for 6 changes of position" "$(shell_eval 'global._adds')" 6
expect "icon is on the right" "$(shell_eval "Main.panel._rightBox.contains($ICON)")" true
ext_set tray:tray-pos left
sleep 1
expect "icon is on the left after one more change" "$(shell_eval "Main.panel._leftBox.contains($ICON)")" true

# The item changes its icon 20 times, to icons it has not shown before, and then 20 times more.
# The first 20 let everything the tray keeps for an item come to be; the next 20 are counted.
change_icons() {
	kill -USR1 "$item"
	sleep 5
}
in_shell tray-cancellables.js
change_icons
before=$(shell_eval 'global._trayTied()')
change_icons
expect "cancellables left tied to the item by 20 changes of its icon" "$(($(shell_eval 'global._trayTied()') - before))" 0

kill "$item"
wait "$item" 2>/dev/null || true
sleep 1

# An item with a folder of icons of its own.
mkdir -p "$TRY_WORK/tray-icons"
cp "$HERE"/../../src/bluetooth/icons/hicolor/scalable/actions/bbm-a*-symbolic.svg \
	"$HERE"/../../src/bluetooth/icons/hicolor/scalable/actions/bbm-b*-symbolic.svg \
	"$HERE"/../../src/bluetooth/icons/hicolor/scalable/actions/bbm-c*-symbolic.svg "$TRY_WORK/tray-icons/"
gjs -m "$HERE/helpers/tray-item.js" "$TRY_WORK/tray-icons" &
item=$!
sleep 4
expect "tray icons, with the item that has its own" "$(shell_eval "Object.keys(Main.panel.statusArea).filter(k => k.startsWith('appindicator-')).length")" 1
change_icons
in_shell tray-search-path.js
change_icons
expect "icons of its own the item shows" "$(shell_eval "Boolean($ICON._icon.gicon)")" true
expect "times the folder of icons was read again for 20 changes of the icon" "$(shell_eval 'global._searchPathsSet()')" 0

kill "$item"
wait "$item" 2>/dev/null || true
finish
