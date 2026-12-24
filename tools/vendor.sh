#!/usr/bin/env bash
# Copies one upstream project into src/, the way Tare Topbar ships it.
#
#   tools/vendor.sh tray      <checkout of ubuntu/gnome-shell-extension-appindicator>
#   tools/vendor.sh hide      <checkout of tuxor1337/hidetopbar>
#   tools/vendor.sh bluetooth <checkout of maniacx/Bluetooth-Battery-Meter>
#
# The files are copied as upstream wrote them, so that "git diff" after a run shows exactly
# what upstream changed. Upstream's entry points (extension.js, prefs.js) and metadata are left
# behind: src/modules and src/prefs replace them. The translations are merged separately, by
# tools/merge-translations.sh.
#
# Upstream's settings keep their names and defaults, in a schema of their own under Tare
# Topbar's: schemas/org.gnome.shell.extensions.tare-topbar.<module>.gschema.xml. Tare's own
# defaults go in schemas/10_tare-topbar.gschema.override, never in that file.
#
# The changes made to the copies are listed under "Local changes" below. Tare's own fixes to
# upstream's code are patches in tools/patches/<module>, applied in the order of their names.
# Each patch starts with a note on what it is for, which goes into the folder's UPSTREAM.md.
# A patch that no longer fits stops the run: src/<module> is then upstream's code with the
# patches before that one.
set -euo pipefail

usage() {
	sed -n '2,7p' "$0" | sed 's/^# \{0,1\}//' >&2
	exit 2
}

[[ $# -eq 2 ]] || usage
module=$1
upstream=$(realpath "$2")
root=$(cd "$(dirname "$0")/.." && pwd)
target=$root/src/$module

case $module in
tray)
	files=(appIndicator.js dbusMenu.js dbusProxy.js dbusUtils.js iconCache.js indicatorStatusIcon.js
		interfaces.js interfaces-xml logger.js menuUtils.js pixmapsUtils.js promiseUtils.js
		settingsManager.js statusNotifierWatcher.js tools trayIconsManager.js util.js
		preferences/customIconPage.js AUTHORS.md LICENSE)
	schema=schemas/org.gnome.shell.extensions.appindicator.gschema.xml
	name='AppIndicator and KStatusNotifierItem Support'
	url=https://github.com/ubuntu/gnome-shell-extension-appindicator
	;;
hide)
	files=(panelVisibilityManager.js intellihide.js desktopIconsIntegration.js convenience.js COPYING.txt)
	schema=schemas/org.gnome.shell.extensions.hidetopbar.gschema.xml
	name='Hide Top Bar'
	url=https://gitlab.gnome.org/tuxor1337/hidetopbar
	;;
bluetooth)
	files=(lib ui preferences icons stylesheet.css LICENSE)
	schema=schemas/org.gnome.shell.extensions.Bluetooth-Battery-Meter.gschema.xml
	name='Bluetooth Battery Meter'
	url=https://github.com/maniacx/Bluetooth-Battery-Meter
	;;
*) usage ;;
esac

for file in "${files[@]}" "$schema"; do
	[[ -e $upstream/$file ]] || {
		echo "vendor: $upstream has no $file: is it a checkout of $url?" >&2
		exit 1
	}
done

rm -rf "$target"
mkdir -p "$target"
for file in "${files[@]}"; do
	mkdir -p "$target/$(dirname "$file")"
	cp -R "$upstream/$file" "$target/$file"
done

# Local changes.
#
# A GObject type name is taken for as long as the shell runs, and the settings windows of all
# extensions share one program. Upstream's own extension may be installed too, so the type
# names in the copy get Tare Topbar's prefix: with upstream's names, whichever of the two is
# loaded second fails to load at all.
case $module in
tray)
	sed -i "s/GTypeName: 'IconData'/GTypeName: 'TareTopbarTrayIconData'/" "$target/preferences/customIconPage.js"
	;;
bluetooth)
	# Tare Topbar has its own About page, and one translation domain for every module.
	rm -f "$target/preferences/about.js" "$target/ui/about.ui"
	sed -i 's/<interface domain="[^"]*">/<interface domain="tare-topbar@tare-os">/' "$target"/ui/*.ui
	grep -rlZ 'BluetoothBatteryMeter_' "$target" --include='*.js' --include='*.ui' |
		xargs -0 sed -i 's/BluetoothBatteryMeter_/TareTopbarBluetooth_/g'
	;;
esac
if grep -rn "GTypeName: *'" "$target" | grep -v "GTypeName: *'TareTopbar"; then
	echo "vendor: the type names above are upstream's: give them the TareTopbar prefix under Local changes" >&2
	exit 1
fi

# Tare's fixes. A fix that upstream has taken is dropped by deleting its patch.
patches=()
for patch in "$root/tools/patches/$module"/*.patch; do
	[[ -e $patch ]] || continue
	git -C "$root" apply "$patch" || {
		echo "vendor: ${patch#"$root"/} no longer fits upstream's code: write it again or delete it" >&2
		exit 1
	}
	patches+=("$patch")
done

# The schema moves under Tare Topbar's id and path, and takes its translation domain.
sed -E -e 's/(<schemalist)( gettext-domain="[^"]*")?>/\1 gettext-domain="tare-topbar@tare-os">/' \
	-e 's/ id="org\.gnome\.shell\.extensions\.[^"]*"/ id="org.gnome.shell.extensions.tare-topbar.'"$module"'"/' \
	-e 's| path="/org/gnome/shell/extensions/[^"]*"| path="/org/gnome/shell/extensions/tare-topbar/'"$module"'/"|' \
	"$upstream/$schema" >"$root/schemas/org.gnome.shell.extensions.tare-topbar.$module.gschema.xml"

commit=$(git -C "$upstream" rev-parse HEAD)
date=$(git -C "$upstream" log -1 --format=%cs)
cat >"$target/UPSTREAM.md" <<EOF
# $name

Copied from $url by \`tools/vendor.sh $module\`.

| | |
|---|---|
| Commit | \`$commit\` |
| Date | $date |

The files in this folder are upstream's. Change them only to fix something that cannot wait
for upstream, and keep the change as a patch in \`tools/patches/$module\`: the next
\`tools/vendor.sh $module\` overwrites the files and then applies those patches.
EOF
if ((${#patches[@]})); then
	{
		cat <<EOF

## Local changes

One patch in \`tools/patches/$module\` for each. In the code, each one has a comment that
starts with "Tare Topbar:".

EOF
		# The note of a patch is what comes before its first file.
		for patch in "${patches[@]}"; do sed '/^diff --git /,$d; /^$/d' "$patch"; done
	} >>"$target/UPSTREAM.md"
fi

echo "vendor: src/$module is now $name at ${commit:0:12} ($date)"
