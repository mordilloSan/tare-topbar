// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.

// The settings of Hide Top Bar (src/hide), laid out the way Tare Dock lays out its own.
// Where a title is upstream's own wording it is kept, so that upstream's translations apply.

import Adw from 'gi://Adw';
import { gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import { addModuleSwitch } from './ModuleSwitch.js';
import { addShortcutRow } from './ShortcutRow.js';
import {
    fmt, addGroup, addGroupReset, showWhen, addSwitchRow, addSliderRow,
} from './PrefsWidgets.js';


const EDGE_KEYS = [
    'mouse-sensitive', 'mouse-sensitive-fullscreen-window', 'mouse-triggers-overview',
    'pressure-threshold', 'pressure-timeout', 'hot-corner',
];
const WINDOW_KEYS = ['enable-intellihide', 'enable-active-window'];
const OVERVIEW_KEYS = ['show-in-overview', 'keep-round-corners'];
const ANIMATION_KEYS = ['animation-time-autohide', 'animation-time-overview'];
const SHORTCUT_KEYS = ['shortcut-keybind', 'shortcut-delay', 'shortcut-toggles'];

const seconds = value => `${value.toFixed(2)} s`;
// 0 means that the bar stays until the shortcut is pressed again.
const secondsOrNever = value => (value < 0.05 ? _('Stays') : `${value.toFixed(1)} s`);


export function buildHidingPage(window, settings, hideSettings) {
    const page = new Adw.PreferencesPage({
        title: _('Hiding'),
        icon_name: 'view-conceal-symbolic',
    });

    const followSwitch = addModuleSwitch(page, settings, 'hide',
        _('Hide the Top Bar'),
        _('The bar slides away and gives its space to your windows'));

    const windowGroup = followSwitch(addGroup(page, _('Windows'), _('When the bar steps out of the way')));
    addGroupReset(windowGroup, hideSettings, WINDOW_KEYS);
    addSwitchRow(windowGroup, hideSettings, 'enable-intellihide',
        _('Only hide panel when a window takes the space'),
        _('Off: the bar is always hidden'));
    const activeRow = addSwitchRow(windowGroup, hideSettings, 'enable-active-window',
        _('Only when the active window takes the space'));
    showWhen(activeRow, hideSettings, ['enable-intellihide'],
        () => hideSettings.get_boolean('enable-intellihide'));

    const edgeGroup = followSwitch(addGroup(page, _('Screen Edge'), _('What brings the bar back')));
    addGroupReset(edgeGroup, hideSettings, EDGE_KEYS);
    addSwitchRow(edgeGroup, hideSettings, 'mouse-sensitive',
        _('Show panel when mouse approaches edge of the screen'));
    const isEdgeOn = () => hideSettings.get_boolean('mouse-sensitive');
    const edgeRows = [
        addSwitchRow(edgeGroup, hideSettings, 'mouse-sensitive-fullscreen-window',
            _('In the above case, also show panel when fullscreen')),
        addSwitchRow(edgeGroup, hideSettings, 'mouse-triggers-overview',
            _('In the above case show overview, too')),
        addSliderRow(edgeGroup, hideSettings, 'pressure-threshold', _('Edge Push'),
            _('How hard the pointer has to push against the edge'),
            { lower: 0, upper: 500, step: 10 }, fmt.px),
        addSliderRow(edgeGroup, hideSettings, 'pressure-timeout', _('Edge Push Time'),
            _('The push has to happen within this time'),
            { lower: 100, upper: 3000, step: 100 }, fmt.ms),
    ];
    for (const row of edgeRows) showWhen(row, hideSettings, ['mouse-sensitive'], isEdgeOn);
    addSwitchRow(edgeGroup, hideSettings, 'hot-corner',
        _('Keep hot corner sensitive, even in hidden state'));

    const overviewGroup = followSwitch(addGroup(page, _('Overview')));
    addGroupReset(overviewGroup, hideSettings, OVERVIEW_KEYS);
    addSwitchRow(overviewGroup, hideSettings, 'show-in-overview', _('Show panel in overview'));
    addSwitchRow(overviewGroup, hideSettings, 'keep-round-corners',
        _('Keep round corners when top bar is hidden'),
        _('For themes that draw rounded screen corners under the bar'));

    const animationGroup = followSwitch(addGroup(page, _('Animation')));
    addGroupReset(animationGroup, hideSettings, ANIMATION_KEYS);
    addSliderRow(animationGroup, hideSettings, 'animation-time-autohide', _('Slide at the Screen Edge'),
        null, { lower: 0, upper: 1, step: 0.05 }, seconds);
    addSliderRow(animationGroup, hideSettings, 'animation-time-overview', _('Slide for the Overview'),
        null, { lower: 0, upper: 1, step: 0.05 }, seconds);

    const shortcutGroup = followSwitch(addGroup(page, _('Keyboard shortcuts')));
    addGroupReset(shortcutGroup, hideSettings, SHORTCUT_KEYS);
    addShortcutRow(shortcutGroup, window, hideSettings, 'shortcut-keybind',
        _('Show the Bar'), _('A key combination that brings the bar back'));
    addSliderRow(shortcutGroup, hideSettings, 'shortcut-delay', _('Hides Again After'),
        null, { lower: 0, upper: 10, step: 0.5 }, secondsOrNever);
    addSwitchRow(shortcutGroup, hideSettings, 'shortcut-toggles',
        _('Pressing the shortcut again rehides the panel'));

    window.add(page);
}
