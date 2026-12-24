#!/usr/bin/env bash
# Shared by the scenarios in this folder. A scenario runs inside tools/try.sh:
#
#   tools/try.sh tools/try/hide.sh
#
# It prints one fact a line, "ok" or "FAIL", and fails when any fact did. What shell_eval
# prints is JSON, so a string is expected with its quotes: expect "name" "$(...)" '"text"'.

HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
EXTENSION="Main.extensionManager.lookup('$UUID')"
NOW='imports.gi.GLib.get_monotonic_time()'
failed=0

# The JavaScript that reaches one part of the extension: $(part hide)._manager
part() {
	echo "$EXTENSION.stateObj._modules.get('$1')"
}

# expect <what> <value> <expected value>
expect() {
	if [[ $2 == "$3" ]]; then
		echo "ok   $1: $2"
	else
		echo "FAIL $1: $2, expected $3"
		failed=1
	fi
}

# Runs JavaScript in the shell for what it does, not for its value.
shell_do() {
	shell_eval "$1; 0" >/dev/null
}

# Runs a file from in-shell/ in the shell. Such a file leaves its findings in a global.
in_shell() {
	shell_eval "$(<"$HERE/in-shell/$1")" >/dev/null
}

# Lets the shell free what nothing refers to any more.
collect() {
	for _ in 1 2 3; do
		shell_do 'imports.system.gc()'
		sleep 1
	done
}

# Opens the test window and keeps it in global._w.
open_window() {
	gjs -m "$HERE/helpers/window.js" &
	WINDOW_PID=$!
	sleep 4
	shell_do 'global._w = global.get_window_actors().map(a => a.meta_window).find(w => w.get_title() === "tare-try-window")'
}

close_window() {
	kill "$WINDOW_PID"
	wait "$WINDOW_PID" 2>/dev/null || true
	sleep 2
}

# A pointer for the scenario to move. It does not always land where it is sent, so
# pointer_to looks and sends it again. The shell's own hot corner is turned off: a pointer
# that lands in it would open the overview, where the bar behaves differently.
make_pointer() {
	gsettings set org.gnome.desktop.interface enable-hot-corners false
	shell_do 'global._ptr = global.stage.context.get_backend().get_default_seat().create_virtual_device(imports.gi.Clutter.InputDeviceType.POINTER_DEVICE)'
}

pointer_to() {
	for _ in 1 2 3 4 5; do
		shell_do "global._ptr.notify_absolute_motion($NOW, $1, $2)"
		sleep 0.3
		[[ $(shell_eval 'global.get_pointer().slice(0, 2).join(",")') == "\"$1,$2\"" ]] && return
	done
	echo "FAIL the pointer did not go to $1,$2"
	failed=1
}

# The last line of a scenario.
finish() {
	expect "problems in the shell log" "$(log_problems | head -5)" ""
	exit "$failed"
}
