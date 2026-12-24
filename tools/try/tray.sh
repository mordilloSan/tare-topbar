#!/usr/bin/env bash
# The fix Tare Topbar keeps for the tray (tools/patches/tray): an icon is put in the bar
# once for each change of the position setting, not twice as often every time.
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

kill "$item"
wait "$item" 2>/dev/null || true
finish
