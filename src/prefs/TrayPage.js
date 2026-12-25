// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.

// The settings of AppIndicator and KStatusNotifierItem Support (src/tray), laid out the way
// Tare Dock lays out its own. Where a title is upstream's own wording it is kept, so that
// upstream's translations apply.

import Adw from 'gi://Adw';
import { gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import { CustomIconPage } from '../tray/preferences/customIconPage.js';
import { addModuleSwitch } from './ModuleSwitch.js';
import { addSubpageRow } from './Subpage.js';
import {
    fmt, addGroup, addGroupReset, addSwitchRow, addSliderRow, addSegmentedRow,
} from './PrefsWidgets.js';


const PLACE_KEYS = ['tray-pos', 'compact-mode-enabled', 'legacy-tray-enabled'];
const LOOK_KEYS = ['icon-size', 'icon-opacity', 'icon-saturation', 'icon-brightness', 'icon-contrast'];

const POSITIONS = () => [
    { name: _('Left'), value: 'left' },
    { name: _('Center'), value: 'center' },
    { name: _('Right'), value: 'right' },
];

// An icon size of 0 leaves the size to the bar.
const sizeOrAutomatic = value => (value < 1 ? _('Automatic') : fmt.px(value));
const outOf255 = value => fmt.percent(value / 255 * 100);
const signedFraction = value => `${value > 0 ? '+' : ''}${Math.round(value * 100)}%`;


export function buildTrayPage(window, settings, traySettings) {
    const page = new Adw.PreferencesPage({
        title: _('Tray'),
        icon_name: 'view-app-grid-symbolic',
    });

    const followSwitch = addModuleSwitch(page, settings, 'tray',
        _('Tray Icons'),
        _('Apps that keep running in the background show their icon in the bar'));

    const placeGroup = followSwitch(addGroup(page, _('Icons')));
    addGroupReset(placeGroup, traySettings, PLACE_KEYS);
    addSegmentedRow(placeGroup, traySettings, 'tray-pos', _('Tray Horizontal Alignment'), null, POSITIONS());
    addSwitchRow(placeGroup, traySettings, 'compact-mode-enabled',
        _('Compact Mode'), _('Puts tray indicators closer together'));
    addSwitchRow(placeGroup, traySettings, 'legacy-tray-enabled',
        _('Enable Legacy Tray Icons support'), _('Add X11 legacy tray icons to the panel area'));

    const lookGroup = followSwitch(addGroup(page, _('Icon Look')));
    addGroupReset(lookGroup, traySettings, LOOK_KEYS);
    addSliderRow(lookGroup, traySettings, 'icon-size', _('Icon Size'),
        null, { lower: 0, upper: 96, step: 2 }, sizeOrAutomatic);
    addSliderRow(lookGroup, traySettings, 'icon-opacity', _('Opacity'),
        null, { lower: 0, upper: 255, step: 5 }, outOf255);
    addSliderRow(lookGroup, traySettings, 'icon-saturation', _('Desaturation'),
        _('100% makes every icon grey'), { lower: 0, upper: 1, step: 0.1 }, fmt.fraction);
    addSliderRow(lookGroup, traySettings, 'icon-brightness', _('Brightness'),
        null, { lower: -1, upper: 1, step: 0.1 }, signedFraction);
    addSliderRow(lookGroup, traySettings, 'icon-contrast', _('Contrast'),
        null, { lower: -1, upper: 1, step: 0.1 }, signedFraction);

    const customGroup = followSwitch(addGroup(page, _('Custom Icons')));
    addSubpageRow(customGroup, window, {
        title: _('Custom Icons'),
        subtitle: _('Give the tray icon of an app another icon'),
        build: () => new CustomIconPage(traySettings, { CUSTOM_ICONS: 'custom-icons' }),
    });

    window.add(page);
}
