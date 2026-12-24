#!/usr/bin/env bash
# Merges the translations of the three upstream projects into po/, one file per language.
#
#   tools/merge-translations.sh <appindicator checkout> <hidetopbar checkout> <Bluetooth-Battery-Meter checkout>
#
# Tare Topbar has one translation domain, so each language gets one catalogue. Where two
# projects translate the same text, the first one named wins. Text that only Tare Topbar has
# (its own settings pages) is not in any of them and stays in English until someone adds it.
#
# A po/<language>.po that already exists is read first, so translations added here survive.
set -euo pipefail

[[ $# -eq 3 ]] || {
	sed -n '2,4p' "$0" | sed 's/^# \{0,1\}//' >&2
	exit 2
}
command -v msgcat >/dev/null || {
	echo "merge-translations: msgcat is not installed: sudo apt install gettext" >&2
	exit 1
}

appindicator=$(realpath "$1")
hidetopbar=$(realpath "$2")
bluetooth=$(realpath "$3")
root=$(cd "$(dirname "$0")/.." && pwd)
mkdir -p "$root/po"

# Hide Top Bar names some languages with their country; the other two do not.
short_code() {
	case $1 in
	it_IT) echo it ;;
	ru_RU) echo ru ;;
	tr_TR) echo tr ;;
	*) echo "$1" ;;
	esac
}

declare -A sources=()
add() { sources[$1]+="${sources[$1]:+$'\n'}$2"; }

for po in "$root"/po/*.po; do
	[[ -e $po ]] && add "$(basename "$po" .po)" "$po"
done
for po in "$appindicator"/locale/*.po "$bluetooth"/po/*.po; do
	add "$(basename "$po" .po)" "$po"
done
for po in "$hidetopbar"/locale/*/LC_MESSAGES/*.po; do
	add "$(short_code "$(basename "$(dirname "$(dirname "$po")")")")" "$po"
done

for language in "${!sources[@]}"; do
	mapfile -t files <<<"${sources[$language]}"
	merged=$(mktemp)
	msgcat --use-first --no-location --to-code=UTF-8 "${files[@]}" |
		sed -e 's/^"Project-Id-Version: .*\\n"$/"Project-Id-Version: tare-topbar\\n"/' \
			-e 's/^"Language: .*\\n"$/"Language: '"$language"'\\n"/' >"$merged"
	mv "$merged" "$root/po/$language.po"
done

echo "merge-translations: wrote ${#sources[@]} languages to po/"
