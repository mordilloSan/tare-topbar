// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.

import { MODULES, SCHEMA } from '../src/core/Modules.js';
import { test, assertEqual, assertTrue } from './lib/assert.js';
import { exists, listFiles, parsesAs, readOverrides, readSchemaKeys, readText } from './lib/project.js';

const OVERRIDE_FILE = '10_tare-topbar.gschema.override';

test('schemas: every part has its on/off switch, and its own schema when it names one', () => {
    const own = readSchemaKeys(SCHEMA);
    for (const module of MODULES) {
        assertEqual(own.get(module.key), 'b', module.key);
        if (module.schema) assertTrue(exists('schemas', `${module.schema}.gschema.xml`), module.schema);
    }
});

test('schemas: metadata.json names the schema the code uses', () => {
    assertEqual(JSON.parse(readText('metadata.json'))['settings-schema'], SCHEMA);
});

// A default for a key that upstream renamed or dropped would stop the schemas compiling on
// the user's machine, and with them the whole extension.
test('schemas: Tare\'s defaults name keys that exist, with values of the right type', () => {
    for (const [schemaId, values] of readOverrides(OVERRIDE_FILE)) {
        const keys = readSchemaKeys(schemaId);
        for (const [key, text] of values) {
            assertTrue(keys.has(key), `${schemaId} ${key} exists:`);
            assertTrue(parsesAs(keys.get(key), text), `${schemaId} ${key}=${text} is a "${keys.get(key)}":`);
        }
    }
});

// GSettings stops the program that asks for a key the schema does not have, so a mistyped
// key on a settings page closes the settings window. Each page takes its settings objects by
// these names.
const SETTINGS_SCHEMA = {
    settings: SCHEMA,
    hideSettings: `${SCHEMA}.hide`,
    traySettings: `${SCHEMA}.tray`,
    bluetoothSettings: `${SCHEMA}.bluetooth`,
};
// addModuleSwitch takes the name of a part there, not a key.
const ROW_CALL = /add(?!ModuleSwitch)\w+\(\s*\w+,\s*(?:window,\s*)?(\w+),\s*'([a-z0-9-]+)'/g;
const GROUP_RESET = /addGroupReset\(\s*\w+,\s*(\w+),\s*(\w+)\)/g;
const SHOW_WHEN = /showWhen\(\s*\w+,\s*(\w+),\s*\[([^\]]*)\]/g;
const GETTER = /\b(\w*[sS]ettings)\.get_(?:boolean|int|double|string|strv)\('([a-z0-9-]+)'\)/g;

function keysUsedBy(source) {
    const used = [];
    for (const [, settings, key] of source.matchAll(ROW_CALL)) used.push([settings, key]);
    for (const [, settings, key] of source.matchAll(GETTER)) used.push([settings, key]);
    for (const [, settings, list] of source.matchAll(SHOW_WHEN))
        for (const [, key] of list.matchAll(/'([a-z0-9-]+)'/g)) used.push([settings, key]);
    for (const [, settings, constant] of source.matchAll(GROUP_RESET)) {
        const list = source.match(new RegExp(`const ${constant} = \\[([^\\]]*)\\]`))[1];
        for (const [, key] of list.matchAll(/'([a-z0-9-]+)'/g)) used.push([settings, key]);
    }
    return used;
}

test('settings pages: every key a page uses is in the schema it is read from', () => {
    let checked = 0;
    for (const file of listFiles('src/prefs', 'Page.js')) {
        for (const [settings, key] of keysUsedBy(readText('src/prefs', file))) {
            const schemaId = SETTINGS_SCHEMA[settings];
            assertTrue(schemaId !== undefined, `${file}: "${settings}" is a known settings object:`);
            assertTrue(readSchemaKeys(schemaId).has(key), `${file}: ${schemaId} has "${key}":`);
            checked++;
        }
    }
    // The patterns above must keep finding the pages' keys, or this test checks nothing.
    assertTrue(checked > 40, `found ${checked} keys, expected more than 40:`);
});
