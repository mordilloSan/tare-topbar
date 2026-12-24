// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.
//
// Starts and stops the Bluetooth battery levels. This does what extension.js does in
// Bluetooth Battery Meter (GPL-3.0-or-later, maniacx), whose code is in src/bluetooth as
// upstream wrote it.

import Gio from 'gi://Gio';

import { BluetoothBatteryMeter } from '../bluetooth/lib/bluetoothToggle.js';

import { findModule } from '../core/Modules.js';

Gio._promisify(Gio.DBusProxy, 'new');
Gio._promisify(Gio.DBusProxy, 'new_for_bus');
Gio._promisify(Gio.DBusProxy.prototype, 'call');
Gio._promisify(Gio.DBusConnection.prototype, 'call');
Gio._promisify(Gio.InputStream.prototype, 'read_bytes_async');
Gio._promisify(Gio.OutputStream.prototype, 'write_all_async');

// The name of the battery button among the top bar's items (Main.panel.statusArea).
const STATUS_AREA_ROLE = 'tare-topbar-bluetooth';

export class BluetoothModule {
    constructor(extension) {
        this._extension = extension;
        this._settings = null;
        this._meter = null;
    }

    enable() {
        this._settings = this._extension.getSettings(findModule('bluetooth').schema);
        this._meter = new BluetoothBatteryMeter(
            this._settings, `${this._extension.path}/src/bluetooth`, STATUS_AREA_ROLE);
    }

    disable() {
        this._meter?.destroy();
        this._meter = null;
        this._settings = null;
    }
}
