// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.

import Adw from 'gi://Adw';
import { gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import { addModuleSwitch } from './ModuleSwitch.js';
import { onSettingChanged } from './SettingsSignals.js';
import {
    fmt, addGroup, addGroupReset, showWhen, addSwitchRow, addSliderRow, addColorRow, addSegmentedRow,
    addToggleExpander,
} from './PrefsWidgets.js';


const BACKGROUND_KEYS = [
    'background-style', 'match-background', 'background-color', 'background-opacity', 'corner-radius',
];
const STYLES = () => [
    { name: _('Groups'), value: 'groups', hint: _('The bar is clear, with a background behind each group of items') },
    { name: _('Whole Bar'), value: 'bar', hint: _('The bar is tinted from edge to edge') },
];
const WINDOW_KEYS = ['solid-under-windows', 'solid-opacity'];
const OPACITY_RANGE = { lower: 0, upper: 100, step: 5 };


export function buildAppearancePage(window, settings) {
    const page = new Adw.PreferencesPage({
        title: _('Look'),
        icon_name: 'preferences-desktop-appearance-symbolic',
    });

    const followSwitch = addModuleSwitch(page, settings, 'transparency',
        _('See-Through Top Bar'),
        _('The wallpaper shows through, behind the items or behind the whole bar'));

    const backgroundGroup = followSwitch(addGroup(page, _('Background')));
    addGroupReset(backgroundGroup, settings, BACKGROUND_KEYS);
    const styleRow = addSegmentedRow(backgroundGroup, settings, 'background-style', _('Behind'), null, STYLES());
    const syncStyleHint = () => {
        const style = STYLES().find(option => option.value === settings.get_string('background-style'));
        styleRow.subtitle = style ? style.hint : '';
    };
    onSettingChanged(settings, 'background-style', syncStyleHint);
    syncStyleHint();
    addSwitchRow(backgroundGroup, settings, 'match-background', _('Match What Is Behind'),
        _('The background takes the main colour of the window or wallpaper behind it'));
    const colorRow = addColorRow(backgroundGroup, settings, 'background-color', _('Colour'),
        _('Black suits most wallpapers'));
    showWhen(colorRow, settings, ['match-background'], () => !settings.get_boolean('match-background'));
    addSliderRow(backgroundGroup, settings, 'background-opacity', _('Opacity'),
        _('0% shows only the wallpaper, 100% is a solid colour'), OPACITY_RANGE, fmt.percent);
    const radiusRow = addSliderRow(backgroundGroup, settings, 'corner-radius', _('Corner Radius'),
        null, { lower: 0, upper: 32, step: 2 }, fmt.px);
    showWhen(radiusRow, settings, ['background-style'],
        () => settings.get_string('background-style') === 'groups');

    const windowGroup = followSwitch(addGroup(page, _('Windows')));
    addGroupReset(windowGroup, settings, WINDOW_KEYS);
    const solidRow = addToggleExpander(windowGroup, settings, 'solid-under-windows',
        _('Fill the Bar Under Windows'),
        _('When a window reaches the bar, such as a maximized one'));
    addSliderRow(solidRow, settings, 'solid-opacity', _('Opacity Under Windows'),
        null, OPACITY_RANGE, fmt.percent);

    const overviewGroup = followSwitch(addGroup(page, _('Overview')));
    addSwitchRow(overviewGroup, settings, 'keep-look-in-overview', _('Same Look in the Overview'),
        _('Off: the overview shows the bar the way GNOME draws it there'));

    window.add(page);
}
