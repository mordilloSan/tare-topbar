// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.
//
// Starts and stops hiding the bar. This does what extension.js does in Hide Top Bar
// (GPL-3.0-or-later, Thomas Vogt and Mathieu Lutfy), whose code is in src/hide as upstream
// wrote it.

import { PanelVisibilityManager } from '../hide/panelVisibilityManager.js';

import { findModule } from '../core/Modules.js';

export class HideModule {
    constructor(extension) {
        this._extension = extension;
        this._settings = null;
        this._manager = null;
    }

    enable() {
        this._settings = this._extension.getSettings(findModule('hide').schema);
        this._manager = new PanelVisibilityManager(this._settings);
    }

    disable() {
        this._manager?.destroy();
        this._manager = null;
        this._settings = null;
    }
}
