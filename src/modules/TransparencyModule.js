// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.
//
// Makes the top bar see-through. The idea is Transparent Topbar's (Enrico Sorio, GPL-3.0),
// which gave the bar a fixed 35% black; this is new code. The bar is clear with a pill behind
// each group of items, or tinted from edge to edge; the colour and opacity are chosen, the
// look is the same in the overview, and the bar can turn solid under windows.

import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import { panelLook, windowReachesBar } from '../transparency/PanelStyle.js';

const STYLE_KEYS = [
    'background-style', 'background-color', 'background-opacity', 'corner-radius',
    'solid-opacity', 'keep-look-in-overview',
];
const WATCH_KEY = 'solid-under-windows';

// The colour is not put on the bar itself. The shell writes the bar's own inline style when
// the overview opens and closes, and would wipe it. So the bar gets a class that makes its
// background clear (stylesheet.css), and the colour goes on the box that holds the bar (the
// whole bar) or on the three boxes inside it that hold its items (the groups).
const SEE_THROUGH_CLASS = 'tare-topbar-see-through';
// The theme fades the bar's background over this time; the box fades with it.
const FADE = 'transition-duration: 250ms;';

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
        this._settings.connectObject(`changed::${WATCH_KEY}`, () => {
            this._readSettings();
            this._syncWindowWatch();
        }, this);

        // 'showing' and 'hiding' fire as the overview starts to open or close, which is when
        // the shell's own theme changes the bar too.
        const queueApply = () => this._queueApply();
        Main.overview.connectObject('showing', queueApply, 'hiding', queueApply, this);

        // Items come and go, and show and hide: a group that becomes empty loses its pill.
        for (const box of groupBoxes()) {
            box.connectObject(
                'child-added', (_box, item) => {
                    this._watchItem(item);
                    this._queueApply();
                },
                'child-removed', (_box, item) => {
                    item.disconnectObject(this);
                    this._queueApply();
                },
                this);
            box.get_children().forEach(item => this._watchItem(item));
        }

        this._syncWindowWatch();
    }

    disable() {
        this._settings?.disconnectObject(this);
        Main.overview.disconnectObject(this);
        for (const box of groupBoxes()) {
            box.disconnectObject(this);
            box.get_children().forEach(item => item.disconnectObject(this));
        }
        this._unwatchWindows();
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
        };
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
        item.connectObject('notify::visible', () => this._queueApply(), this);
    }

    // look is what panelLook() returns: null for the bar as the theme draws it.
    _setLook(look) {
        const before = actor => this._stylesBefore.get(actor) ?? null;
        const panelBox = Main.layoutManager.panelBox;

        if (look === null) Main.panel.remove_style_class_name(SEE_THROUGH_CLASS);
        else Main.panel.add_style_class_name(SEE_THROUGH_CLASS);

        panelBox.set_style(look?.bar ? `${look.bar} ${FADE}` : before(panelBox));
        for (const box of groupBoxes())
            box.set_style(look?.groups && hasItems(box) ? look.groups : before(box));
    }

    _syncWindowWatch() {
        if (this._config.solidUnderWindows) this._watchWindows();
        else this._unwatchWindows();
        this._apply();
    }

    _watchWindows() {
        if (this._isWatchingWindows) return;
        this._isWatchingWindows = true;

        const apply = () => this._queueApply();
        global.display.connectObject(
            'window-created', (_display, window) => {
                this._watchWindow(window);
                this._queueApply();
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
        const apply = () => this._queueApply();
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
        }));
    }
}
