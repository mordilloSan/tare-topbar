#!/usr/bin/env bash
# Installs what "make check", "make test" and "make pack" need on an Ubuntu runner.
set -euo pipefail

packages=(
	gettext
	gjs
	libglib2.0-bin
	shellcheck
	shfmt
	zip
)

sudo apt-get update
sudo apt-get install --yes --no-install-recommends "${packages[@]}"
