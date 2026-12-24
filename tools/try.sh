#!/usr/bin/env bash
# Loads the working tree in a GNOME Shell of its own and reports whether it works.
#
#   tools/try.sh                 start, check every part, save two pictures, stop
#   tools/try.sh <command...>    start, run the command inside the session, stop
#
# tools/try/ has commands for the second form, one scenario each, that check what the default
# run cannot see: tools/try.sh tools/try/hide.sh. "make try" runs everything.
#
# The shell is headless and has its own D-Bus session, settings, home and runtime folders,
# so your own session is not touched and you do not need to log out. It still talks to the
# real Bluetooth service, so the earbud connections ("BudsLink") are off here: this shell
# must not take your earbuds away from your own.
#
# Inside the session a command can use:
#   shell_eval '<JavaScript>'    runs it in the shell and prints the result as JSON
#   shell_shot <file.png>        saves a picture of the screen
#   $TRY_WORK/shell.log          the shell's output
#   $TRY_WORK/session.log        what the session's other programs printed
#
# Extra settings for one run: TRY_SETTINGS="key=value hide:key=value" (a prefix picks the
# .hide, .tray or .bluetooth schema), TRY_EXTENSIONS="uuid uuid" to turn on other installed
# extensions too, TRY_MONITOR=1920x1080 for another screen size or TRY_MONITOR="1280x720
# 1280x720" for two screens, TRY_KEEP=1 to keep the temporary folder.
#
# Needs: gnome-shell, dbus-run-session, gsettings, gdbus, glib-compile-schemas, make
set -euo pipefail

UUID=tare-topbar@tare-os
SCHEMA=org.gnome.shell.extensions.tare-topbar
MONITORS=${TRY_MONITOR:-1280x720}
WAYLAND_NAME=tare-topbar-try
REPO=$(cd "$(dirname "$0")/.." && pwd)

die() {
	echo "try: $*" >&2
	exit 1
}

# Runs JavaScript in the shell. Prints what it evaluates to, as JSON.
shell_eval() {
	local reply
	reply=$(gdbus call --session --dest org.gnome.Shell --object-path /org/gnome/Shell \
		--method org.gnome.Shell.Eval "$1")
	case $reply in
	"(true, "*)
		reply=${reply#"(true, "}
		reply=${reply%")"}
		# gdbus prints the string in quotes, single or double, with the other kind left as is.
		gjs -c 'print(imports.gi.GLib.Variant.parse(null, ARGV[0], null, null).unpack())' "$reply"
		;;
	*) die "the shell could not run: $1 ($reply)" ;;
	esac
}

shell_shot() {
	local file
	file=$(realpath -m "$1")
	gdbus call --session --dest org.gnome.Shell.Screenshot --object-path /org/gnome/Shell/Screenshot \
		--method org.gnome.Shell.Screenshot.Screenshot false false "$file" >/dev/null
}

ext_set() {
	local name=$1 value=$2 schema=$SCHEMA
	if [[ $name == *:* ]]; then
		schema=$SCHEMA.${name%%:*}
		name=${name#*:}
	fi
	gsettings --schemadir "$EXT_DIR/schemas" set "$schema" "$name" "$value"
}

# What the default run checks. Each line of output is one fact; a line starting with FAIL
# makes the run fail.
check_parts() {
	local state running expected
	state=$(shell_eval "Main.extensionManager.lookup('$UUID')?.state ?? -1")
	[[ $state == 1 ]] || {
		echo "FAIL the extension is not running (state $state): $(shell_eval "Main.extensionManager.lookup('$UUID')?.error ?? ''")"
		return
	}
	echo "ok   the extension is running"

	running=$(shell_eval "[...Main.extensionManager.lookup('$UUID').stateObj._running].sort().join(' ')")
	expected=${TRY_EXPECT:-"bluetooth hide transparency tray"}
	if [[ $running == "\"$expected\"" ]]; then
		echo "ok   parts running: $expected"
	else
		echo "FAIL parts running: $running, expected \"$expected\""
	fi
	echo "     top bar look: $(shell_eval 'Main.layoutManager.panelBox.get_style() + " / " + Main.panel.get_style_class_name()')"
	echo "     top bar items: $(shell_eval 'Object.keys(Main.panel.statusArea).join(" ")')"
	echo "     tray name owned: $(shell_eval "Main.extensionManager.lookup('$UUID').stateObj._modules.get('tray')?._watchDog?.nameAcquired ?? false")"
}

log_problems() {
	grep -E 'JS ERROR|JS WARNING|Tare Topbar:|CRITICAL|has been already (disposed|deallocated)' "$TRY_WORK/shell.log" || true
}

default_run() {
	local problems
	check_parts | tee "$TRY_WORK/facts"

	shell_shot "$TRY_OUT/desktop.png"
	shell_eval 'Main.overview.show(); 0' >/dev/null
	sleep 2
	shell_shot "$TRY_OUT/overview.png"
	shell_eval 'Main.overview.hide(); 0' >/dev/null
	sleep 1
	echo "     pictures: $TRY_OUT/desktop.png $TRY_OUT/overview.png"

	# Turning the extension off and on again must leave nothing behind.
	gsettings set org.gnome.shell enabled-extensions "[]"
	sleep 2
	echo "     top bar look when off: $(shell_eval 'Main.layoutManager.panelBox.get_style() + " / " + Main.panel.get_style_class_name()')"
	gsettings set org.gnome.shell enabled-extensions "['$UUID']"
	sleep 3
	[[ $(shell_eval "Main.extensionManager.lookup('$UUID')?.state ?? -1") == 1 ]] ||
		echo "FAIL the extension did not come back after being turned off and on" | tee -a "$TRY_WORK/facts"

	problems=$(log_problems)
	if [[ -n $problems ]]; then
		echo "FAIL the shell log has problems:" | tee -a "$TRY_WORK/facts"
		echo "$problems"
	else
		echo "ok   nothing in the shell log"
	fi
	! grep -q '^FAIL' "$TRY_WORK/facts"
}

stop_shell() {
	if [[ -n ${SHELL_PID:-} ]]; then
		kill "$SHELL_PID" 2>/dev/null || true
		wait "$SHELL_PID" 2>/dev/null || true
	fi
}

# Runs inside the isolated D-Bus session.
inside() {
	local uuid enabled="'$UUID'" pair _
	for uuid in ${TRY_EXTENSIONS:-}; do enabled+=", '$uuid'"; done

	gsettings set org.gnome.shell disable-user-extensions false
	gsettings set org.gnome.shell enabled-extensions "[$enabled]"
	gsettings set org.gnome.shell welcome-dialog-last-shown-version '999'
	gsettings set org.gnome.desktop.session idle-delay 0
	ext_set bluetooth:enable-companion false
	ext_set bluetooth:enable-gfps-device false
	for pair in ${TRY_SETTINGS:-}; do ext_set "${pair%%=*}" "${pair#*=}"; done

	local size monitors=()
	for size in $MONITORS; do monitors+=(--virtual-monitor "$size"); done

	trap stop_shell EXIT
	gnome-shell --headless --unsafe-mode "${monitors[@]}" \
		--wayland-display "$WAYLAND_NAME" >"$TRY_WORK/shell.log" 2>&1 &
	SHELL_PID=$!
	for _ in {1..150}; do
		kill -0 "$SHELL_PID" 2>/dev/null || die "GNOME Shell exited; see $TRY_WORK/shell.log"
		grep -q 'GNOME Shell started' "$TRY_WORK/shell.log" && break
		sleep 0.2
	done
	export WAYLAND_DISPLAY=$WAYLAND_NAME GDK_BACKEND=wayland

	# The shell starts in the overview; leave it and let things settle.
	sleep 2
	shell_eval 'Main.overview.hide(); 0' >/dev/null
	sleep 3

	if [[ $# -gt 0 ]]; then "$@"; else default_run; fi
}

if [[ ${1:-} == __inside ]]; then
	shift
	EXT_DIR=$XDG_DATA_HOME/gnome-shell/extensions/$UUID
	export -f shell_eval shell_shot ext_set die check_parts log_problems
	export UUID SCHEMA EXT_DIR
	inside "$@"
	exit
fi

for tool in gnome-shell dbus-run-session gsettings gdbus glib-compile-schemas make gjs; do
	command -v "$tool" >/dev/null || die "$tool is not installed"
done

work=$(mktemp -d "${TMPDIR:-/tmp}/tare-topbar-try.XXXXXX")
cleanup() {
	if [[ -n ${TRY_KEEP:-} ]]; then echo "try: kept $work" >&2; else rm -rf "$work"; fi
}
trap cleanup EXIT

mkdir -p "$work/home" "$work/config" "$work/cache" "$work/run" "$work/data/gnome-shell/extensions"
chmod 700 "$work/run"
TRY_OUT=${TRY_OUT:-$REPO/build/try}
mkdir -p "$TRY_OUT"

make -C "$REPO" --no-print-directory build >/dev/null
cp -R "$REPO/build/$UUID" "$work/data/gnome-shell/extensions/$UUID"
glib-compile-schemas "$work/data/gnome-shell/extensions/$UUID/schemas"

if ! env -u WAYLAND_DISPLAY -u DISPLAY \
	HOME="$work/home" \
	XDG_DATA_HOME="$work/data" \
	XDG_CONFIG_HOME="$work/config" \
	XDG_CACHE_HOME="$work/cache" \
	XDG_RUNTIME_DIR="$work/run" \
	TRY_WORK="$work" \
	TRY_OUT="$TRY_OUT" \
	dbus-run-session -- "$0" __inside "$@" 2>"$work/session.log"; then
	grep '^try:' "$work/session.log" >&2 || true
	echo "--- last lines of the shell log ---" >&2
	tail -n 25 "$work/shell.log" >&2 || true
	exit 1
fi
