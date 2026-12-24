// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.
//
// Makes the top bar see-through. The idea is Transparent Topbar's (Enrico Sorio, GPL-3.0),
// which gave the bar a fixed 35% black; this is new code. The bar is clear with a pill behind
// each group of items, or tinted from edge to edge; the colour and opacity are chosen, the
// look is the same in the overview, the bar can turn solid under windows, and the colour can
// be taken from what is behind the bar.

import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import { Pacer } from '../transparency/Pacer.js';
import { dominantColor, panelLook, sampleRow, windowReachesBar } from '../transparency/PanelStyle.js';

Gio._promisify(Shell.Screenshot.prototype, 'screenshot_area');
Gio._promisify(GdkPixbuf.Pixbuf, 'new_from_stream_async', 'new_from_stream_finish');

const STYLE_KEYS = [
    'background-style', 'background-color', 'background-opacity', 'corner-radius',
    'solid-opacity', 'keep-look-in-overview',
];
const WATCH_KEY = 'solid-under-windows';
const MATCH_KEY = 'match-background';

// The colour is not put on the bar itself. The shell writes the bar's own inline style when
// the overview opens and closes, and would wipe it. So the bar gets a class that makes its
// background clear (stylesheet.css), and the colour goes on the box that holds the bar (the
// whole bar) or on the three boxes inside it that hold its items (the groups).
const SEE_THROUGH_CLASS = 'tare-topbar-see-through';
// The theme fades the bar's background over this time; the box fades with it.
const FADE_MS = 250;
const FADE = `transition-duration: ${FADE_MS}ms;`;
// On a group whose background matches something light: stylesheet.css makes its text dark.
const DARK_TEXT_CLASS = 'tare-topbar-dark-text';

// "Match what is behind" reads one row of the screen. While things move it reads at most
// this often, and once more this long after they stop: longer than the shell's own
// animations, so the last reading sees the window, the workspace or the bar at rest.
const READ_INTERVAL_MS = 300;
// A new wallpaper fades in, and apps take a moment to follow a new light or dark style.
const DESKTOP_SETTLE_MS = 1500;

function groupBoxes() {
    return [Main.panel._leftBox, Main.panel._centerBox, Main.panel._rightBox].filter(Boolean);
}

// A group with nothing to show gets no pill: Tare Dock in Panel mode takes the items away.
function hasItems(box) {
    return box.get_children().some(child => child.visible);
}

// Windows that can sit under the bar. Menus, tooltips and the desktop cannot.
const WINDOW_TYPES = [
    Meta.WindowType.NORMAL, Meta.WindowType.DIALOG, Meta.WindowType.MODAL_DIALOG,
    Meta.WindowType.UTILITY,
];

function rectOf(metaRect) {
    return { x: metaRect.x, y: metaRect.y, width: metaRect.width, height: metaRect.height };
}

export class TransparencyModule {
    constructor(extension) {
        this._extension = extension;
        this._settings = null;
        this._isWatchingWindows = false;
        this._stylesBefore = null;
        this._config = null;
        this._applyLaterId = 0;

        // The look that is on the bar now: what panelLook() returned last.
        this._look = null;
        this._barClearedAt = 0;

        // For "match what is behind".
        this._behind = null;
        this._pacer = null;
        this._screenshot = null;
        this._isReading = false;
        this._readings = 0;
        this._desktopSettings = [];
        this._desktopTimerId = 0;
    }

    enable() {
        this._settings = this._extension.getSettings();
        // Another extension may have styled these: their styles come back when this one stops.
        this._stylesBefore = new Map(
            [Main.layoutManager.panelBox, ...groupBoxes()].map(actor => [actor, actor.get_style()]));

        this._readSettings();
        for (const key of STYLE_KEYS) {
            this._settings.connectObject(`changed::${key}`, () => {
                this._readSettings();
                this._queueApply();
            }, this);
        }
        for (const key of [WATCH_KEY, MATCH_KEY]) {
            this._settings.connectObject(`changed::${key}`, () => {
                this._readSettings();
                // The look first: there is nothing to match until the bar has one.
                this._syncWindowWatch();
                this._syncMatching();
            }, this);
        }

        // 'showing' and 'hiding' fire as the overview starts to open or close, which is when
        // the shell's own theme changes the bar too. 'shown' and 'hidden' fire at the end,
        // when what is behind the bar has changed for good.
        const sceneChanged = () => this._onSceneChanged();
        Main.overview.connectObject(
            'showing', sceneChanged, 'hiding', sceneChanged,
            'shown', sceneChanged, 'hidden', sceneChanged,
            this);

        // Items come and go, and show and hide: a group that becomes empty loses its pill.
        for (const box of groupBoxes()) {
            box.connectObject(
                'child-added', (_box, item) => {
                    this._watchItem(item);
                    this._onSceneChanged();
                },
                'child-removed', (_box, item) => {
                    item.disconnectObject(this);
                    this._onSceneChanged();
                },
                this);
            box.get_children().forEach(item => this._watchItem(item));
        }

        this._syncWindowWatch();
        this._syncMatching();
    }

    disable() {
        this._settings?.disconnectObject(this);
        Main.overview.disconnectObject(this);
        for (const box of groupBoxes()) {
            box.disconnectObject(this);
            box.get_children().forEach(item => item.disconnectObject(this));
        }
        this._unwatchWindows();
        this._stopMatching();
        this._cancelQueuedApply();

        this._setLook(null);
        this._stylesBefore = null;
        this._config = null;
        this._settings = null;
    }

    // The settings are read when they change, not each time the look is worked out.
    _readSettings() {
        const settings = this._settings;
        this._config = {
            style: settings.get_string('background-style'),
            color: settings.get_string('background-color'),
            opacity: settings.get_int('background-opacity'),
            solidOpacity: settings.get_int('solid-opacity'),
            cornerRadius: settings.get_int('corner-radius'),
            keepLookInOverview: settings.get_boolean('keep-look-in-overview'),
            solidUnderWindows: settings.get_boolean(WATCH_KEY),
            matchBehind: settings.get_boolean(MATCH_KEY),
        };
    }

    // Something that can change the bar's look, or what is behind the bar, has happened.
    _onSceneChanged() {
        this._queueApply();
        this._pacer?.request();
    }

    // A window that is dragged reports every step, and the bar reports every frame as it
    // slides. However many of those arrive before the next frame is drawn, the look is
    // worked out once, just before that frame.
    _queueApply() {
        if (this._applyLaterId) return;
        this._applyLaterId = global.compositor.get_laters().add(Meta.LaterType.BEFORE_REDRAW, () => {
            this._applyLaterId = 0;
            this._apply();
            return false;
        });
    }

    _cancelQueuedApply() {
        if (!this._applyLaterId) return;
        global.compositor.get_laters().remove(this._applyLaterId);
        this._applyLaterId = 0;
    }

    _watchItem(item) {
        item.connectObject('notify::visible', () => this._onSceneChanged(), this);
    }

    // look is what panelLook() returns: null for the bar as the theme draws it.
    _setLook(look) {
        const before = actor => this._stylesBefore.get(actor) ?? null;
        const panelBox = Main.layoutManager.panelBox;
        // A colour that was read changes often, so the groups fade to it as the bar does.
        const fade = look && this._config?.matchBehind ? ` ${FADE}` : '';

        if (this._look?.bar && !look?.bar) this._barClearedAt = GLib.get_monotonic_time();
        this._look = look;

        if (look === null) Main.panel.remove_style_class_name(SEE_THROUGH_CLASS);
        else Main.panel.add_style_class_name(SEE_THROUGH_CLASS);

        panelBox.set_style(look?.bar ? `${look.bar} ${FADE}` : before(panelBox));
        groupBoxes().forEach((box, index) => {
            const css = look?.groups?.[index];
            box.set_style(css && hasItems(box) ? `${css}${fade}` : before(box));
            if (look?.darkText?.[index]) box.add_style_class_name(DARK_TEXT_CLASS);
            else box.remove_style_class_name(DARK_TEXT_CLASS);
        });
    }

    _syncMatching() {
        if (this._config.matchBehind) this._startMatching();
        else this._stopMatching();
    }

    _startMatching() {
        if (this._pacer) return;
        this._screenshot = new Shell.Screenshot();
        this._pacer = new Pacer(() => this._readBehind().catch(logError), READ_INTERVAL_MS, {
            startTimer: (milliseconds, callback) =>
                GLib.timeout_add(GLib.PRIORITY_DEFAULT, milliseconds, callback),
            stopTimer: id => GLib.source_remove(id),
        });

        // Nothing that is watched here moves when the wallpaper or the light and dark style
        // changes, but what is behind the bar does.
        const background = new Gio.Settings({ schema_id: 'org.gnome.desktop.background' });
        const appearance = new Gio.Settings({ schema_id: 'org.gnome.desktop.interface' });
        const desktopChanged = () => this._onDesktopChanged();
        background.connectObject('changed', desktopChanged, this);
        appearance.connectObject(
            'changed::color-scheme', desktopChanged, 'changed::accent-color', desktopChanged, this);
        this._desktopSettings = [background, appearance];

        this._pacer.request();
    }

    _stopMatching() {
        if (!this._pacer) return;
        this._pacer.stop();
        this._pacer = null;
        this._screenshot = null;
        // A reading that is still on its way is for nobody now.
        this._readings++;
        this._behind = null;

        this._desktopSettings.forEach(settings => settings.disconnectObject(this));
        this._desktopSettings = [];
        if (this._desktopTimerId) GLib.source_remove(this._desktopTimerId);
        this._desktopTimerId = 0;
    }

    _onDesktopChanged() {
        this._pacer?.request();
        if (this._desktopTimerId) GLib.source_remove(this._desktopTimerId);
        this._desktopTimerId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, DESKTOP_SETTLE_MS, () => {
            this._desktopTimerId = 0;
            this._pacer?.request();
            return GLib.SOURCE_REMOVE;
        });
    }

    // Reads one row of the screen and takes from it the main colour behind the whole bar
    // and behind each group of items. The picture is unpacked off the shell's own thread.
    async _readBehind() {
        const monitor = Main.layoutManager.primaryMonitor;
        const panelBox = Main.layoutManager.panelBox;
        // Nothing to match while the theme draws the bar, or while the bar cannot be seen.
        if (this._isReading || !this._screenshot || !this._look || !monitor || !panelBox.visible) return;

        const [, barY] = panelBox.get_transformed_position();
        const barHeight = panelBox.height;
        if (barY + barHeight <= monitor.y) return;

        // The bar's own colour takes FADE_MS to go after the bar stops being filled.
        const stillFading = GLib.get_monotonic_time() - this._barClearedAt < FADE_MS * 1000;
        const row = sampleRow({
            barTop: monitor.y,
            barHeight,
            barAtHome: Math.round(barY) === monitor.y,
            barFilled: Boolean(this._look.bar) || stillFading,
        });
        if (row >= monitor.y + monitor.height) return;

        const reading = ++this._readings;
        this._isReading = true;
        try {
            const stream = Gio.MemoryOutputStream.new_resizable();
            await this._screenshot.screenshot_area(monitor.x, row, monitor.width, 1, stream);
            stream.close(null);
            const pixbuf = await GdkPixbuf.Pixbuf.new_from_stream_async(
                Gio.MemoryInputStream.new_from_bytes(stream.steal_as_bytes()), null);
            if (reading === this._readings) this._useReading(pixbuf, monitor);
        } finally {
            this._isReading = false;
        }
    }

    _useReading(pixbuf, monitor) {
        const picture = {
            pixels: pixbuf.get_pixels(),
            width: pixbuf.get_width(),
            height: pixbuf.get_height(),
            rowstride: pixbuf.get_rowstride(),
            channels: pixbuf.get_n_channels(),
        };
        // On a screen that is scaled the picture has more pixels than the screen has points.
        const scale = picture.width / monitor.width;
        const behind = {
            bar: dominantColor(picture),
            groups: groupBoxes().map(box => {
                if (!hasItems(box)) return null;
                const left = box.get_transformed_position()[0] - monitor.x;
                return dominantColor(picture, left * scale, (left + box.width) * scale);
            }),
        };

        if (JSON.stringify(behind) === JSON.stringify(this._behind)) return;
        this._behind = behind;
        this._queueApply();
    }

    _syncWindowWatch() {
        // Windows are watched to know when one reaches the bar, and when what is behind the
        // bar may have changed.
        if (this._config.solidUnderWindows || this._config.matchBehind) this._watchWindows();
        else this._unwatchWindows();
        this._apply();
    }

    _watchWindows() {
        if (this._isWatchingWindows) return;
        this._isWatchingWindows = true;

        const apply = () => this._onSceneChanged();
        global.display.connectObject(
            'window-created', (_display, window) => {
                this._watchWindow(window);
                this._onSceneChanged();
            },
            'restacked', apply,
            'window-entered-monitor', apply,
            'window-left-monitor', apply,
            this);
        global.window_manager.connectObject(
            'switch-workspace', apply,
            'minimize', apply,
            'unminimize', apply,
            'map', apply,
            'destroy', apply,
            this);
        Main.layoutManager.connectObject('monitors-changed', apply, this);
        Main.layoutManager.panelBox.connectObject(
            'notify::y', apply, 'notify::height', apply, 'notify::visible', apply, this);

        for (const actor of global.get_window_actors()) this._watchWindow(actor.meta_window);
    }

    // A window has no 'destroy' signal, so the shell does not let go of these handlers, or
    // of the window, by itself: they go when the window does ('unmanaged').
    _watchWindow(window) {
        if (!window) return;
        const apply = () => this._onSceneChanged();
        window.connectObject(
            'position-changed', apply,
            'size-changed', apply,
            'unmanaged', () => window.disconnectObject(this),
            this);
    }

    _unwatchWindows() {
        if (!this._isWatchingWindows) return;
        this._isWatchingWindows = false;

        global.display.disconnectObject(this);
        global.window_manager.disconnectObject(this);
        Main.layoutManager.disconnectObject(this);
        Main.layoutManager.panelBox.disconnectObject(this);
        for (const actor of global.get_window_actors()) actor.meta_window?.disconnectObject(this);
    }

    _aWindowReachesBar() {
        const panelBox = Main.layoutManager.panelBox;
        if (!panelBox.visible) return false;

        // Where the bar is now, which is above the screen while it is hidden.
        const [x, y] = panelBox.get_transformed_position();
        const barRect = { x, y, width: panelBox.width, height: panelBox.height };
        const workspace = global.workspace_manager.get_active_workspace();

        return global.get_window_actors().some(actor => {
            const window = actor.meta_window;
            return window &&
                WINDOW_TYPES.includes(window.get_window_type()) &&
                window.showing_on_its_workspace() &&
                window.located_on_workspace(workspace) &&
                windowReachesBar(rectOf(window.get_frame_rect()), barRect);
        });
    }

    _apply() {
        if (!this._config) return;
        // True from the moment the overview starts to open until it starts to close.
        const inOverview = Main.overview.visibleTarget === true;
        const { solidUnderWindows } = this._config;

        this._setLook(panelLook({
            ...this._config,
            inOverview,
            windowReaches: solidUnderWindows && !inOverview && this._aWindowReachesBar(),
            behind: this._behind,
        }));
    }
}
