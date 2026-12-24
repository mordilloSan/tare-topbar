// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.
//
// Starts and stops the tray. This does what extension.js does in AppIndicator and
// KStatusNotifierItem Support (GPL-2.0-or-later, see src/tray/AUTHORS.md), whose code is in
// src/tray as upstream wrote it.

import * as StatusNotifierWatcher from '../tray/statusNotifierWatcher.js';
import * as Interfaces from '../tray/interfaces.js';
import * as TrayIconsManager from '../tray/trayIconsManager.js';
import * as Util from '../tray/util.js';
import { Logger } from '../tray/logger.js';
import { SettingsManager } from '../tray/settingsManager.js';

import { findModule } from '../core/Modules.js';

const RELOAD_HOOK = '--tare-topbar-tray-on-reload';

export class TrayModule {
    constructor(extension) {
        // Upstream's code asks "the extension" for its folder, its metadata and its settings.
        // It gets this instead, which points at src/tray and at the tray's own schema.
        this._host = {
            metadata: extension.metadata,
            path: `${extension.path}/src/tray`,
            dir: extension.dir.get_child('src').get_child('tray'),
            getSettings: () => extension.getSettings(findModule('tray').schema),
        };
        this._isEnabled = false;
        this._statusNotifierWatcher = null;
        this._watchDog = null;
    }

    // Upstream does this once, when the extension is loaded. Here it waits for the first
    // time the tray is turned on, so that a tray that is off costs nothing.
    _prepare() {
        if (this._watchDog) return;

        Logger.init(this._host);
        Interfaces.initialize(this._host);

        // The watchdog stays alive while the tray is off, as upstream has it: it is how the
        // tray knows that its D-Bus name is free again after being turned off and on quickly.
        this._watchDog = new Util.NameWatcher(StatusNotifierWatcher.WATCHER_BUS_NAME);
        this._watchDogId = this._watchDog.connect('vanished',
            () => this._maybeEnableAfterNameAvailable());

        // A reloaded extension would otherwise leave the old watchdog behind.
        if (typeof global[RELOAD_HOOK] === 'function') global[RELOAD_HOOK]();
        global[RELOAD_HOOK] = () => {
            this._watchDog.disconnect(this._watchDogId);
            this._watchDog.destroy();
            this._watchDog = null;
        };
    }

    enable() {
        this._prepare();
        this._isEnabled = true;
        SettingsManager.initialize(this._host);
        Util.tryCleanupOldIndicators();
        this._maybeEnableAfterNameAvailable();
        TrayIconsManager.TrayIconsManager.initialize();
    }

    disable() {
        this._isEnabled = false;
        TrayIconsManager.TrayIconsManager.destroy();

        if (this._statusNotifierWatcher !== null) {
            this._statusNotifierWatcher.destroy();
            this._statusNotifierWatcher = null;
        }

        SettingsManager.destroy();
    }

    // Unowning a D-Bus name reports nothing when it is done, so the name is watched and
    // taken again only once it has gone.
    _maybeEnableAfterNameAvailable() {
        if (!this._isEnabled || this._statusNotifierWatcher) return;
        if (this._watchDog.nameAcquired && this._watchDog.nameOnBus) return;

        this._statusNotifierWatcher = new StatusNotifierWatcher.StatusNotifierWatcher(
            this._host, this._watchDog);
    }
}
