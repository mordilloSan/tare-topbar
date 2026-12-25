#!/usr/bin/env bash
# The fixes Tare Topbar keeps for the hide part (tools/patches/hide): it does no work for
# windows or for the pointer when there is nothing to decide, pressure barriers do not pile
# up, and the bar still hides and comes back when it should.
set -euo pipefail
# shellcheck source=tools/try/lib.sh
source "$(dirname "$0")/lib.sh"
MANAGER="$(part hide)._manager"
BAR_Y='Math.round(Main.layoutManager.panelBox.y)'
HIDDEN="-$(shell_eval 'Main.layoutManager.panelBox.height')"
WATCHING_POINTER="$MANAGER._signalsHandler.has('pointerListener')"
PRESSURE_HANDLERS="($MANAGER._signalsHandler._entries.get('panelPressure') ?? []).length"
ON_WINDOW="$MANAGER._intellihide._windowSignals.has(global._w.get_compositor_private())"
# 50 pointer moves along the row $1, 20 ms apart.
sweep() {
	shell_do "global._n = 0; imports.gi.GLib.timeout_add(0, 20, () => { global._ptr.notify_absolute_motion($NOW, 400 + global._n * 5, $1); return ++global._n < 50; })"
	sleep 2
}

make_pointer
pointer_to 900 400
shell_do "global._overlapChecks = 0; const ih = $MANAGER._intellihide; const check = ih._checkOverlap.bind(ih); ih._checkOverlap = () => { global._overlapChecks++; check(); }"
shell_do "global._hideChecks = 0; const m = $MANAGER; const menus = m._handleMenus.bind(m); m._handleMenus = () => { global._hideChecks++; menus(); }"

echo "     intellihide off, as Tare has it"
open_window
shell_do 'global._w.move_resize_frame(false, 0, 200, 600, 300)'
sleep 1
expect "intellihide handlers on a new window" "$(shell_eval "$ON_WINDOW")" false
shell_do "global._overlapChecks = 0; global._n = 0; imports.gi.GLib.timeout_add(0, 20, () => { global._w.move_frame(false, global._n * 4, 200); return ++global._n < 50; })"
sleep 2
expect "overlap checks for 50 window moves" "$(shell_eval 'global._overlapChecks')" 0

expect "pressure handlers at the start" "$(shell_eval "$PRESSURE_HANDLERS")" 1
for threshold in 101 102 103 104 105; do
	ext_set hide:pressure-threshold "$threshold"
done
sleep 1
expect "pressure handlers after 5 changes of a pressure setting" "$(shell_eval "$PRESSURE_HANDLERS")" 1
expect "bar is hidden" "$(shell_eval "$BAR_Y")" "$HIDDEN"
pointer_to 900 3
shell_do "global._n = 0; imports.gi.GLib.timeout_add(0, 10, () => { global._ptr.notify_relative_motion($NOW, 0, -40); return ++global._n < 40; })"
sleep 2
expect "bar shows when the pointer presses against the top edge" "$(shell_eval "$BAR_Y")" 0
pointer_to 900 400
sleep 1
expect "bar hides when the pointer leaves it" "$(shell_eval "$BAR_Y")" "$HIDDEN"

echo "     intellihide on"
ext_set hide:enable-intellihide true
sleep 2
expect "intellihide handlers on the window" "$(shell_eval "$ON_WINDOW")" true
expect "bar shows with no window near it" "$(shell_eval "$BAR_Y")" 0
shell_do 'global._w.move_frame(false, 100, 0)'
sleep 2
expect "bar hides with a window under it" "$(shell_eval "$BAR_Y")" "$HIDDEN"
pointer_to 400 10
shell_do "$MANAGER.show(0.1, 'mouse-enter')"
sleep 1
expect "pointer is watched while it is on the revealed bar" "$(shell_eval "$WATCHING_POINTER")" true
sweep 400
expect "bar hides again when the pointer leaves it" "$(shell_eval "$BAR_Y")" "$HIDDEN"
expect "pointer is watched after that" "$(shell_eval "$WATCHING_POINTER")" false
shell_do 'global._w.move_frame(false, 100, 300)'
sleep 2
expect "bar shows when the window moves away" "$(shell_eval "$BAR_Y")" 0

# The bar may not hide now. A pointer that came to it was watched for good after it had
# left again, and every move of it ran the check for hiding.
pointer_to 400 10
shell_do "$MANAGER.show(0.1, 'mouse-enter')"
sleep 1
expect "pointer is watched while it is on a bar that stays" "$(shell_eval "$WATCHING_POINTER")" true
shell_do 'global._hideChecks = 0'
sweep 400
expect "at most 1 check for hiding during 50 pointer moves below a bar that stays" "$(($(shell_eval 'global._hideChecks') <= 1))" 1
expect "pointer is watched after it left a bar that stays" "$(shell_eval "$WATCHING_POINTER")" false
expect "bar is still there" "$(shell_eval "$BAR_Y")" 0

close_window
finish
