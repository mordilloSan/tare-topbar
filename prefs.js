// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.

import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import { findModule } from './src/core/Modules.js';
import { buildAboutPage } from './src/prefs/AboutPage.js';
import { buildAppearancePage } from './src/prefs/AppearancePage.js';
import { buildBluetoothPage } from './src/prefs/BluetoothPage.js';
import { buildHidingPage } from './src/prefs/HidingPage.js';
import { buildTrayPage } from './src/prefs/TrayPage.js';
import { disconnectSettingSignals } from './src/prefs/SettingsSignals.js';
import { destroySubpages } from './src/prefs/Subpage.js';


const PREFS_WINDOW_WIDTH = 760;

export default class TareTopbarPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const settingsOf = id => this.getSettings(findModule(id).schema);

        buildAppearancePage(window, settings);
        buildHidingPage(window, settings, settingsOf('hide'));
        buildTrayPage(window, settings, settingsOf('tray'));
        buildBluetoothPage(this, window, settings, settingsOf('bluetooth'));
        buildAboutPage(this, window);
        window.set_search_enabled(true);

        // The same width as Tare Dock's settings window.
        const [, height] = window.get_default_size();
        window.set_default_size(PREFS_WINDOW_WIDTH, height);

        window.connect('close-request', () => {
            disconnectSettingSignals();
            destroySubpages();
            return false;
        });
    }
}
