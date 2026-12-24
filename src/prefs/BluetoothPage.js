// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.

// The way into the settings of Bluetooth Battery Meter (src/bluetooth). Its pages are shown
// as upstream wrote them, each behind a row: they are many, and they follow the devices.

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import { gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import { QuickSettings } from '../bluetooth/preferences/quickSettings.js';
import { Indicator } from '../bluetooth/preferences/indicator.js';
import { BatteryWidgetSettings } from '../bluetooth/preferences/batteryWidgetSettings.js';
import { Device } from '../bluetooth/preferences/device.js';
import { UpowerDevices } from '../bluetooth/preferences/upowerDevices.js';
import { GattBas } from '../bluetooth/preferences/gattBas.js';
import { BudsLinkCompanion } from '../bluetooth/preferences/budslinkCompanion.js';

import { addModuleSwitch } from './ModuleSwitch.js';
import { addSubpageRow } from './Subpage.js';
import { addGroup } from './PrefsWidgets.js';

// Upstream's pages call these with "await".
Gio._promisify(Gio.DBusProxy, 'new');
Gio._promisify(Gio.DBusProxy, 'new_for_bus');
Gio._promisify(Gio.DBusProxy.prototype, 'call');
Gio._promisify(Gio.DBusConnection.prototype, 'call');


// Titles are upstream's own wording, so that upstream's translations apply.
const LOOK_PAGES = () => [
    { title: _('Quick Menu'), subtitle: _('Battery levels in the Bluetooth menu of Quick Settings'), iconName: 'bbm-quick-settings-symbolic', Page: QuickSettings },
    { title: _('Indicator'), subtitle: _('Battery levels in the bar'), iconName: 'bbm-panel-symbolic', Page: Indicator },
    { title: _('Battery Widget Settings'), subtitle: _('Shape, size and colours of the battery icons'), iconName: 'bbm-battery-widget-symbolic', Page: BatteryWidgetSettings },
];

const DEVICE_PAGES = () => [
    { title: _('Device'), subtitle: _('Choose the icon of each paired device, or leave one out'), iconName: 'bbm-bluetooth-symbolic', Page: Device },
    { title: _('UPower'), subtitle: _('Mice, keyboards and controllers that report their battery to the system'), iconName: 'bbm-upower-devices-symbolic', Page: UpowerDevices },
    { title: _('Battery Service (BAS)'), subtitle: _('Devices that report their battery over Bluetooth Low Energy'), iconName: 'bbm-gatt-bas-symbolic', Page: GattBas },
    { title: _('BudsLink Companion'), subtitle: _('Earbuds with a level for each bud and the case'), iconName: 'bbm-earbuds-stem-symbolic', Page: BudsLinkCompanion },
];


export function buildBluetoothPage(prefs, window, settings, bluetoothSettings) {
    // Upstream's pages and rows use its own icons.
    const iconTheme = Gtk.IconTheme.get_for_display(window.get_display());
    const iconsPath = `${prefs.path}/src/bluetooth/icons`;
    if (!iconTheme.get_search_path().includes(iconsPath)) iconTheme.add_search_path(iconsPath);

    const page = new Adw.PreferencesPage({
        title: _('Bluetooth'),
        icon_name: 'bluetooth-active-symbolic',
    });

    const followSwitch = addModuleSwitch(page, settings, 'bluetooth',
        _('Bluetooth Battery Levels'),
        _('See how much battery your headphones, mouse or keyboard have left'));

    const addRows = (group, pages) => {
        for (const { title, subtitle, iconName, Page } of pages) {
            addSubpageRow(group, window, {
                title, subtitle, iconName, build: () => new Page(bluetoothSettings),
            });
        }
    };
    addRows(followSwitch(addGroup(page, _('Look'))), LOOK_PAGES());
    addRows(followSwitch(addGroup(page, _('Devices'))), DEVICE_PAGES());

    window.add(page);
}
