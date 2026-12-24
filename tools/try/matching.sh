#!/usr/bin/env bash
# "Match What Is Behind": each background takes the colour a screenshot shows behind it, the
# text turns dark over a light window, and reading the screen costs nothing while it is still.
#
#   tools/try.sh tools/try/matching.sh        on the screen as it is
#   tools/try.sh tools/try/matching.sh 1.5    on a screen scaled to 150%
#   TRY_MONITOR="1280x720 1280x720" tools/try.sh tools/try/matching.sh 1 1
#                                             with the bar on the second of two screens
set -euo pipefail
# shellcheck source=tools/try/lib.sh
source "$(dirname "$0")/lib.sh"
MODULE=$(part transparency)
BOXES='[Main.panel._leftBox, Main.panel._centerBox, Main.panel._rightBox]'
DARK="$BOXES.map(b => b.has_style_class_name('tare-topbar-dark-text')).join(',')"
MONITOR='Main.layoutManager.primaryMonitor'
REPO=$(cd "$HERE/../.." && pwd)

# What the part read, next to what a picture of the screen shows in the same places.
matches_the_screen() {
	local ranges
	ranges=$(shell_eval "[[$MONITOR.x, $MONITOR.width], ...$BOXES.map(b => [b.get_transformed_position()[0], b.width])]")
	shell_shot "$TRY_WORK/matching.png"
	expect "$1" "$(shell_eval "JSON.stringify($MODULE._behind)")" \
		"$(gjs -m "$HERE/helpers/colours.js" "$TRY_WORK/matching.png" "$ranges" "$(shell_eval 'global.stage.width')" "$REPO")"
}

if [[ $# -gt 0 ]]; then
	gjs -m "$HERE/helpers/monitors.js" "$@"
	sleep 3
	echo "     the bar's monitor: scale $(shell_eval "global.display.get_monitor_scale($MONITOR.index)"), $(shell_eval "$MONITOR.width") wide, $(shell_eval "$MONITOR.x") from the left"
fi

# The bar stays on screen for this, and at its own place.
shell_do "const hide = $(part hide)._manager; hide._preventHide = true; hide.show(0, 'test')"
ext_set match-background true
ext_set background-opacity 80
sleep 3
matches_the_screen "colours over the wallpaper"
expect "dark text over the wallpaper" "$(shell_eval "$DARK")" '"false,false,false"'

open_window
shell_do "global._w.move_resize_frame(false, $MONITOR.x, 0, Math.round($MONITOR.width / 2), 400)"
sleep 2
matches_the_screen "colours with a light window under the left half"
expect "dark text over the window only" "$(shell_eval "$DARK")" '"true,true,false"'
expect "colour of the clock's text" "$(shell_eval '(c => [c.red, c.green, c.blue].join(","))(Main.panel.statusArea.dateMenu.get_theme_node().get_foreground_color())')" '"34,34,38"'

before=$(shell_eval "$MODULE._readings")
sleep 5
expect "readings of the screen in 5 still seconds" "$(($(shell_eval "$MODULE._readings") - before))" 0

shell_do "global._w.move_resize_frame(false, $MONITOR.x, 100, 600, 300)"
sleep 2
before=$(shell_eval "$MODULE._readings")
shell_do "global._n = 0; imports.gi.GLib.timeout_add(0, 16, () => { global._w.move_frame(false, $MONITOR.x + global._n * 4, 100); return ++global._n < 125; })"
sleep 4
expect "at most 9 readings while a window is dragged for 2 seconds" "$(($(shell_eval "$MODULE._readings") - before <= 9))" 1

close_window
matches_the_screen "colours after the window closed"
expect "dark text after the window closed" "$(shell_eval "$DARK")" '"false,false,false"'

ext_set match-background false
sleep 1
expect "dark text with matching off" "$(shell_eval "$DARK")" '"false,false,false"'
expect "the chosen colour is back" "$(shell_eval "String(Main.panel._centerBox.get_style()).includes('rgba(0, 0, 0, 0.80)')")" true
finish
