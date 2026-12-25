<div align="center">

<img src="media/tare-logo.svg" alt="Tare logo" width="160">

<h1>Tare Topbar</h1>

<p>The top bar of tare-OS, for GNOME Shell.<br>
Four top-bar extensions joined into one, with one settings window.</p>

<a href="https://github.com/tare-OS/tare-topbar/releases"><img src="https://img.shields.io/badge/GNOME_Shell-46_to_51-4A86CF?style=flat-square&logo=gnome&logoColor=white" alt="GNOME Shell 46 to 51"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL_v3-blue.svg?style=flat-square" alt="GPL-3.0 license"></a>

<p>
<a href="#what-it-does"><b>What it does</b></a> &nbsp;·&nbsp;
<a href="#installation"><b>Install</b></a> &nbsp;·&nbsp;
<a href="#development"><b>Development</b></a> &nbsp;·&nbsp;
<a href="#credits"><b>Credits</b></a>
</p>

</div>

> **Tare Topbar is unofficial and is maintained on its own.** The authors of the extensions it joins did not make it and do not support it. Please report problems with it <a href="https://github.com/mordilloSan/tare-topbar/issues">here</a>, not to them.
>
> Tare Topbar was developed with the help of generative AI. See <a href="#use-of-ai">Use of AI</a>.

Tare Topbar makes the GNOME top bar see-through, hides it when it is in the way, shows the tray icons of your apps and tells you how much battery your Bluetooth devices have left. Each of the four is a part you can switch off.

It works on the top bar GNOME draws, which is on the primary monitor.

## What it does

| Part | What you get | Where it comes from |
| --- | --- | --- |
| **See-through bar** | The bar is clear, with a rounded background behind each group of items: left, centre and right. Or the whole bar is tinted. You choose the colour, the opacity and the corners, or let each background take the main colour of the window or wallpaper behind it. The bar looks the same in the overview, and can fill up while a window reaches it. | New code. The idea is <a href="https://github.com/esorio/transparent-topbar">Transparent Topbar</a>'s. |
| **Hiding** | The bar slides away and comes back at the screen edge, in the overview or with a shortcut. It can stay until a window needs the space. | <a href="https://gitlab.gnome.org/tuxor1337/hidetopbar">Hide Top Bar</a> |
| **Tray** | Tray icons of apps: AppIndicator, KStatusNotifierItem and legacy X11 icons. | <a href="https://github.com/ubuntu/gnome-shell-extension-appindicator">AppIndicator and KStatusNotifierItem Support</a> |
| **Bluetooth** | Battery levels of headphones, mice and keyboards, in the bar and in Quick Settings. | <a href="https://github.com/maniacx/Bluetooth-Battery-Meter">Bluetooth Battery Meter</a> |

The settings window is built like <a href="https://github.com/tare-OS/tare-dock">Tare Dock</a>'s: a page for each part, a reset button for each group. The many pages of Bluetooth Battery Meter open from the Bluetooth page, as their author wrote them.

### With the extensions it replaces

Two extensions that do the same job fight: over the tray's name on D-Bus, over the bar's place on the screen. So a part of Tare Topbar waits while the extension it replaces is on, and starts when you turn that one off. The settings window tells you when this is the case, with a button to turn the other one off.

Settings are not carried over from those extensions. Tare Topbar keeps its own, under `/org/gnome/shell/extensions/tare-topbar/`.

### With Tare Dock

Tare Dock in Panel mode takes the top bar's contents into the dock, tray icons included. Tare Topbar's tray is what puts them there, so it replaces AppIndicator for the dock too.

## How it differs from the extensions it joins

The see-through bar is new code. The other three parts are the code of their projects, copied into `src/hide`, `src/tray` and `src/bluetooth` as their authors wrote it. The `UPSTREAM.md` in each of those folders names the commit the code was copied from.

Tare Topbar adds two things to that code:

- **One extension:** the four parts share one extension ID and one settings window, and keep their settings under one path. Each part starts and stops by itself, and waits while the extension it replaces is on.
- **Fixes:** where the copied code kept memory it no longer needed, or did work for nothing, Tare Topbar fixes it. Each fix is a patch in `tools/patches/`, and "Local changes" in the folder's `UPSTREAM.md` says what it is for.

Two kinds of test check a change. The unit tests (`make test`) check the code that needs no desktop. The scenarios (`make try`) run the extension in a GNOME Shell of its own and check what it does there, the fixes to the copied code included.

## Installation

Tare Topbar needs GNOME Shell 46 or newer.

### Before you install

Please read and understand what Tare Topbar changes before you install it. Its code was written with generative AI and has been tested on few machines. It runs inside GNOME Shell, the program that draws your desktop, so a fault in it can disturb your whole session.

The <a href="https://github.com/mordilloSan/tare-topbar/commits/main">commits</a> say what each change does and why. If the desktop misbehaves after you turn Tare Topbar on, turn it off from a terminal:

```bash
gnome-extensions disable tare-topbar@tare-os
```

### From the source code

```bash
git clone https://github.com/tare-OS/tare-topbar.git
cd tare-topbar
make install
```

Restart GNOME Shell so it picks up the extension (on Wayland: log out and log back in), then enable it:

```bash
gnome-extensions enable tare-topbar@tare-os
```

<details>
<summary><b>Uninstall</b></summary>
<br>

```bash
gnome-extensions uninstall tare-topbar@tare-os
```

To also remove all of Tare Topbar's settings:

```bash
dconf reset -f /org/gnome/shell/extensions/tare-topbar/
```

</details>

<details>
<summary><b>Something not working?</b></summary>
<br>

- A part that stays off: look at its page in the settings. It says so when another extension is in its way.
- To see what went wrong, follow the log while you make it happen again:

```bash
journalctl -f -o cat /usr/bin/gnome-shell
```

</details>
<br>

## Reporting problems

Please report problems with Tare Topbar, and ask about it, in its <a href="https://github.com/mordilloSan/tare-topbar/issues">issue tracker</a>. Please don't take them to the projects under <a href="#credits">Credits</a>: their authors have nothing to do with Tare Topbar.

Say which GNOME Shell you have (`gnome-shell --version`), which part the problem is in and which other extensions are on. The shell's log helps. Run this after the problem happened:

```bash
journalctl -b -o cat /usr/bin/gnome-shell
```

### Security problems

Please don't report a security problem in a public issue. Use GitHub's <a href="https://github.com/mordilloSan/tare-topbar/security/advisories/new">private vulnerability reporting</a>, so that only the maintainer sees the report until a fixed release is out. <a href="SECURITY.md">SECURITY.md</a> says what to put in it.

## Memory

Tare Topbar runs inside GNOME Shell, so the memory it uses is part of the shell's. This is what turning it on added, in three runs each:

| | JavaScript memory | Private memory |
| --- | --- | --- |
| GNOME Shell with no extensions | 9.2 MB | 117 MB |
| Tare Topbar adds | 0.8 MB | 0.7 to 1.2 MB |
| Tare Topbar and <a href="https://github.com/tare-OS/tare-dock">Tare Dock</a> together add | 3.1 to 3.2 MB | 6.7 to 8.3 MB |

Most of Tare Topbar's share is its code, which the shell loads whether a part is on or off. Tray icons, Bluetooth devices and open windows add to it.

Two things keep it small:

- A part that is turned off lets go of everything it made. Each part was turned off and on 25 times, and the shell's JavaScript memory was within 0.03 MB of what it was before.
- The fixes to the copied code (see <a href="#how-it-differs-from-the-extensions-it-joins">How it differs</a>) remove what grew with use. One example: a tray icon that changed often left four small objects behind for each change, until its app quit.

How it was measured: on 2026-12-25, at commit `188507b`, with GNOME Shell 51.0 and GJS 1.90.1, in a headless session of 1280 by 720 with the settings of a fresh install, the earbud connections (BudsLink) off, one Bluetooth mouse connected, no tray icons and no windows. JavaScript memory is what GJS reports for the shell (`System.dumpMemoryInfo`: its heap and what it allocated for it); private memory is `Private_Clean` plus `Private_Dirty` in `/proc/PID/smaps_rollup`. Both were read after a garbage collection, before the extension was turned on and 20 seconds after. Pictures kept on the graphics card are not counted.

## Development

Everything is done with `make` from the project folder:

| Command | What it does |
| --- | --- |
| `make build` | Collect the files that ship in `build/` and compile the translations |
| `make install` | Install your local copy into GNOME Shell |
| `make check` | Check the schemas, the translations and the scripts |
| `make test` | Run the unit tests |
| `make try` | Run the extension and the scenarios of `tools/try/` in a GNOME Shell of their own |
| `make pack` | Run the checks and the tests, then build the extension zip in `build/` |
| `make uninstall` | Remove the local install |
| `make clean` | Remove build files |
| `make help` | List these commands |

Each command prints a `✓` or `✗` for every step it runs. Add `V=1` to also see the commands and the name of every test, as in `make V=1 test`.

Releases are not made from here: merging a `dev/vX.Y.Z` pull request into `main` builds the zip and publishes the release on GitHub.

### Trying a change without logging out

```bash
tools/try.sh
```

This loads the working tree in a headless GNOME Shell of its own, with its own settings, and reports whether the extension runs, which parts are on and what the shell logged. It saves a picture of the desktop and of the overview in `build/try/`. Your own session is not touched. The comment at the top of the script lists what else it can do.

`tools/try/` holds scenarios for the same shell, one script for each part. A scenario moves windows and the pointer, changes settings and prints one fact a line, `ok` or `FAIL`:

```bash
tools/try.sh tools/try/hide.sh
```

The matching scenario takes a scale for the screen, and the number of the screen that gets the bar when `TRY_MONITOR` names more than one:

```bash
TRY_MONITOR=1920x1080 tools/try.sh tools/try/matching.sh 1.5
TRY_MONITOR="1280x720 1280x720" tools/try.sh tools/try/matching.sh 1 1
```

They check what a unit test cannot: that nothing stays in memory after it is destroyed, that the shell does no work when there is nothing to decide, and that the bar still hides, shows and takes its colours when it should. `make try` runs the default check and every scenario, and takes a few minutes. The Bluetooth scenario needs a shell built with Bluetooth; it reads the devices paired on the machine and connects to none.

### How the code is laid out

| Where | What |
| --- | --- |
| `extension.js`, `src/core/Modules.js` | Which parts run: the switches, the lock screen, the extensions in the way |
| `src/modules/` | One file per part that starts and stops it |
| `src/transparency/` | The see-through bar's rules, free of GNOME Shell so that the tests can load them |
| `src/tray/`, `src/hide/`, `src/bluetooth/` | The three projects' own files, as their authors wrote them |
| `src/prefs/` | The settings window |
| `schemas/` | Tare Topbar's settings, one schema per project, and Tare's defaults in `10_tare-topbar.gschema.override` |

### Taking a new version of one of the projects

Each of the three folders has an `UPSTREAM.md` that names the commit it was copied from. To update one, check out the project and run:

```bash
tools/vendor.sh tray ~/src/gnome-shell-extension-appindicator
tools/vendor.sh hide ~/src/hidetopbar
tools/vendor.sh bluetooth ~/src/Bluetooth-Battery-Meter
```

The script copies the files, writes the project's schema under Tare Topbar's path and renames what would clash with the original extension. It then applies Tare's own fixes to upstream's code, which are the patches in `tools/patches/`, and lists them in the folder's `UPSTREAM.md`. A patch that no longer fits stops the run. `git diff` then shows what upstream changed.

To fix something in upstream's code, change it in `src/`, mark the change with a comment that starts with `Tare Topbar:` and save it as a patch: `git diff src/hide/intellihide.js > tools/patches/hide/0004-what-it-fixes.patch`. Put a note on what it is for above the first `diff --git` line of the patch, and the same note under "Local changes" in the folder's `UPSTREAM.md`. `make test` fails while a marked change has no patch, or a patch has no note in `UPSTREAM.md`. When upstream takes a fix, delete its patch. Run `make test` and `tools/try.sh` afterwards: the tests tell you when a default in `10_tare-topbar.gschema.override` or a key on a settings page no longer exists.

`tools/merge-translations.sh` merges the three projects' translations into `po/`. Text that only Tare Topbar has is translated there too. Those translations were made by a machine and carry the comment `Machine translation, not reviewed.`: when you correct one, remove its comment.

## Use of AI

AI tools are used to develop Tare Topbar. They help write its code, tests and documentation, and they made the translations of the text that only Tare Topbar has. Those translations carry the comment `Machine translation, not reviewed.` in `po/` until a person corrects them.

Some projects do not accept work made with AI. So please don't take Tare Topbar's code, its fixes or its analysis to the projects under <a href="#credits">Credits</a> as they are. If something here is useful to one of them, check it yourself and write it up in your own words.

## Maintainers

Tare Topbar is maintained by <a href="https://github.com/mordilloSan">@mordilloSan</a>. The authors of the projects under <a href="#credits">Credits</a> are not involved in it.

## Credits

Tare Topbar joins the work of these projects. Their authors keep the copyright of their work; none of them supports Tare Topbar, so report its problems here.

- <a href="https://github.com/ubuntu/gnome-shell-extension-appindicator">AppIndicator and KStatusNotifierItem Support</a>, by Jonas Kümmerlin, Marco Trevisan and <a href="src/tray/AUTHORS.md">many other authors</a>. GPL-2.0-or-later.
- <a href="https://github.com/maniacx/Bluetooth-Battery-Meter">Bluetooth Battery Meter</a>, by maniacx and contributors. GPL-3.0-or-later.
- <a href="https://gitlab.gnome.org/tuxor1337/hidetopbar">Hide Top Bar</a>, by Thomas Vogt, Mathieu Lutfy and contributors. GPL-3.0-or-later.
- <a href="https://github.com/esorio/transparent-topbar">Transparent Topbar</a>, by Enrico Sorio, for the idea of the see-through bar. GPL-3.0.
- <a href="https://github.com/narkagni/dhruva">Dhruva</a>, by NarkAgni, whose settings widgets came here by way of Tare Dock. GPL-3.0-or-later.

<a href="NOTICE">NOTICE</a> has the details.

<div align="center">
<sub>Released under the <a href="LICENSE">GPL-3.0 license</a></sub>
</div>
