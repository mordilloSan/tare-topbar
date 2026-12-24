#!/usr/bin/env bash
# The see-through bar with "Fill the Bar Under Windows" on: the look is worked out once a
# frame however often windows move, it follows the window, and a closed window is let go of.
set -euo pipefail
# shellcheck source=tools/try/lib.sh
source "$(dirname "$0")/lib.sh"
MODULE=$(part transparency)
BAR='Main.layoutManager.panelBox.get_style()'

ext_set solid-under-windows true
sleep 1
open_window

shell_do "const m = $MODULE; global._looks = 0; const apply = m._apply.bind(m); m._apply = () => { global._looks++; apply(); }"
sleep 1
shell_do 'global._looks = 0; for (let i = 0; i < 50; i++) global._w.move_frame(true, 40 + i * 4, 120 + i)'
sleep 1
expect "times the look is worked out for 50 window moves in one frame" "$(shell_eval 'global._looks')" 1

shell_do 'global._w.move_frame(true, 40, 0)'
sleep 1
expect "bar is filled with a window at the top" "$(shell_eval "String($BAR).includes('1.00')")" true
shell_do 'global._w.move_frame(true, 40, 300)'
sleep 1
expect "bar is see-through with the window lower" "$(shell_eval "$BAR")" null

close_window
expect "handler left on the closed window" "$(shell_eval 'imports.gi.GObject.signal_handler_find(global._w, {signalId: "position-changed"}) !== 0')" false
finish
