// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.

// The four parts of Tare Topbar, and the rule for which of them run.
//
// Nothing here touches the shell, so the settings window and the tests load it too.

export const SCHEMA = 'org.gnome.shell.extensions.tare-topbar';

// key: the switch in SCHEMA that turns the part on.
// schema: where the part keeps its own settings, when it has any.
// replaces: the extensions that do the same job. Two of a kind fight (over the tray's D-Bus
//           name, over the bar's place on screen), so the part stays off while one is on.
// onLockScreen: the lock screen has the top bar and Quick Settings, but no tray, and the bar
//           must not hide or change colour there. Bluetooth stays, as upstream does, so that
//           devices are not reconnected on every lock.
export const MODULES = [
    {
        id: 'transparency',
        key: 'transparency-enabled',
        schema: null,
        replaces: [
            'TransparentTopbar@enrico.sorio.net',
            'transparent-top-bar@zhanghai.me',
            'transparent-top-bar@ftpix.com',
        ],
        onLockScreen: false,
    },
    {
        id: 'hide',
        key: 'hide-enabled',
        schema: `${SCHEMA}.hide`,
        replaces: ['hidetopbar@mathieu.bidon.ca'],
        onLockScreen: false,
    },
    {
        id: 'tray',
        key: 'tray-enabled',
        schema: `${SCHEMA}.tray`,
        replaces: ['appindicatorsupport@rgcjonas.gmail.com', 'ubuntu-appindicators@ubuntu.com'],
        onLockScreen: false,
    },
    {
        id: 'bluetooth',
        key: 'bluetooth-enabled',
        schema: `${SCHEMA}.bluetooth`,
        replaces: ['Bluetooth-Battery-Meter@maniacx.github.com'],
        onLockScreen: true,
    },
];

// The states of an extension (ExtensionState in the shell, by name) in which it holds what it
// uses: from when it starts to turn on until it has finished turning off. An extension that
// is still turning off has not given the bar back yet, so a part must not start under it.
export const HOLDING_STATES = ['ACTIVATING', 'ACTIVE', 'DEACTIVATING'];

// What people call the extensions in "replaces".
export const EXTENSION_NAMES = {
    'TransparentTopbar@enrico.sorio.net': 'Transparent Topbar',
    'transparent-top-bar@zhanghai.me': 'Transparent Top Bar',
    'transparent-top-bar@ftpix.com': 'Transparent Top Bar (Adjustable transparency)',
    'hidetopbar@mathieu.bidon.ca': 'Hide Top Bar',
    'appindicatorsupport@rgcjonas.gmail.com': 'AppIndicator and KStatusNotifierItem Support',
    'ubuntu-appindicators@ubuntu.com': 'Ubuntu AppIndicators',
    'Bluetooth-Battery-Meter@maniacx.github.com': 'Bluetooth Battery Meter',
};

export function findModule(id) {
    return MODULES.find(module => module.id === id);
}

// The extension that keeps this part off, or null. activeExtensions is a list of UUIDs.
export function conflictOf(module, activeExtensions) {
    return module.replaces.find(uuid => activeExtensions.includes(uuid)) ?? null;
}

// The ids of the parts that should be running now, in the order they start.
export function modulesToRun({ isOn, isLocked, activeExtensions }) {
    return MODULES
        .filter(module => isOn(module.key))
        .filter(module => !isLocked || module.onLockScreen)
        .filter(module => conflictOf(module, activeExtensions) === null)
        .map(module => module.id);
}
