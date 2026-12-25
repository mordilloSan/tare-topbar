// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.

import {
    HOLDING_STATES, MODULES, EXTENSION_NAMES, conflictOf, findModule, modulesToRun,
} from '../src/core/Modules.js';
import { test, assertEqual, assertDeepEqual, assertTrue } from './lib/assert.js';

const ALL_ON = () => true;
const run = options => modulesToRun({ isOn: ALL_ON, isLocked: false, activeExtensions: [], ...options });

test('modulesToRun: every part runs when all are on and nothing is in the way', () => {
    assertDeepEqual(run({}), ['transparency', 'hide', 'tray', 'bluetooth']);
});

test('modulesToRun: a part that is switched off does not run', () => {
    assertDeepEqual(run({ isOn: key => key !== 'hide-enabled' }), ['transparency', 'tray', 'bluetooth']);
});

// The lock screen shows the bar and Quick Settings. A bar that hid, changed colour or showed
// tray icons there would be wrong; the Bluetooth levels in Quick Settings are wanted.
test('modulesToRun: on the lock screen only the Bluetooth levels run', () => {
    assertDeepEqual(run({ isLocked: true }), ['bluetooth']);
});

test('modulesToRun: a part waits while the extension it replaces is on', () => {
    assertDeepEqual(run({ activeExtensions: ['hidetopbar@mathieu.bidon.ca'] }),
        ['transparency', 'tray', 'bluetooth']);
    assertDeepEqual(run({ activeExtensions: ['appindicatorsupport@rgcjonas.gmail.com'] }),
        ['transparency', 'hide', 'bluetooth']);
    assertDeepEqual(run({ activeExtensions: ['Bluetooth-Battery-Meter@maniacx.github.com'] }),
        ['transparency', 'hide', 'tray']);
});

test('modulesToRun: an unrelated extension changes nothing', () => {
    assertDeepEqual(run({ activeExtensions: ['tare-dock@tare-os'] }),
        ['transparency', 'hide', 'tray', 'bluetooth']);
});

test('conflictOf: names the extension in the way, or null', () => {
    assertEqual(conflictOf(findModule('tray'), ['a@b', 'ubuntu-appindicators@ubuntu.com']),
        'ubuntu-appindicators@ubuntu.com');
    assertEqual(conflictOf(findModule('tray'), ['a@b']), null);
});

test('MODULES: every extension a part replaces has a name to show', () => {
    for (const module of MODULES)
        for (const uuid of module.replaces) assertTrue(uuid in EXTENSION_NAMES, uuid);
});

// Hide Top Bar puts the bar back in place as its last act. A part that started while it was
// still turning off took the hidden bar's position for the bar's place, and left the bar
// stuck above the screen.
test('HOLDING_STATES: an extension is in the way until it has finished turning off', () => {
    assertTrue(HOLDING_STATES.includes('DEACTIVATING'));
    assertTrue(HOLDING_STATES.includes('ACTIVATING'));
    assertTrue(HOLDING_STATES.includes('ACTIVE'));
    assertEqual(HOLDING_STATES.includes('INACTIVE'), false);
});
