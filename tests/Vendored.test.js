// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.

import { MODULES } from '../src/core/Modules.js';
import { test, assertEqual, assertTrue } from './lib/assert.js';
import { exists, listFiles, listFilesDeep, readText } from './lib/project.js';

const DOMAIN = JSON.parse(readText('metadata.json'))['gettext-domain'];
const VENDORED = MODULES.filter(module => module.schema).map(module => module.id);

// Credit is owed to the exact work that was copied, and the next update starts from it.
test('vendored: each copied project says which upstream commit it is', () => {
    for (const id of VENDORED) {
        assertTrue(exists('src', id, 'UPSTREAM.md'), `src/${id}/UPSTREAM.md exists:`);
        assertTrue(/\| Commit \| `[0-9a-f]{40}` \|/.test(readText('src', id, 'UPSTREAM.md')),
            `src/${id}/UPSTREAM.md names a commit:`);
    }
});

test('vendored: each copied project keeps its licence text and is named in NOTICE', () => {
    const notice = readText('NOTICE');
    for (const id of VENDORED) {
        assertTrue(exists('src', id, 'LICENSE') || exists('src', id, 'COPYING.txt'), `src/${id} has a licence:`);
        assertTrue(notice.includes(`src/${id}\n`), `NOTICE names src/${id}:`);
    }
});

// Tare Topbar has one set of translations. A layout file that still asks for upstream's
// would show the Bluetooth settings in English only.
test('vendored: the Bluetooth settings layouts use Tare Topbar\'s translations', () => {
    const layouts = listFiles('src/bluetooth/ui', '.ui');
    assertTrue(layouts.length > 0, 'there are layout files:');
    for (const file of layouts) {
        const domain = readText('src/bluetooth/ui', file).match(/<interface domain="([^"]*)"/)?.[1];
        assertEqual(domain, DOMAIN, file);
    }
});

test('vendored: the schemas of the copied projects live under Tare Topbar\'s path', () => {
    for (const { id, schema } of MODULES.filter(module => module.schema)) {
        const xml = readText('schemas', `${schema}.gschema.xml`);
        assertTrue(xml.includes(`id="${schema}"`), `${schema} has its id:`);
        assertTrue(xml.includes(`path="/org/gnome/shell/extensions/tare-topbar/${id}/"`), `${schema} has its path:`);
    }
});

// A GObject type name is taken for as long as the shell runs. With upstream's names, Tare
// Topbar and the extension a part comes from could not both be loaded: the second one fails,
// and when that is Tare Topbar, all of it does. tools/vendor.sh renames them.
test('vendored: every named GObject type carries Tare Topbar\'s prefix', () => {
    let found = 0;
    for (const id of VENDORED) {
        for (const file of listFilesDeep(`src/${id}`, '.js')) {
            for (const [, name] of readText(file).matchAll(/GTypeName:\s*'([^']+)'/g)) {
                assertTrue(name.startsWith('TareTopbar'), `${file}: ${name} starts with TareTopbar:`);
                found++;
            }
        }
    }
    assertTrue(found > 0, 'found named types to check:');
});

// The lines a patch adds to one file that carry the mark of a local change.
function marksAddedTo(patch, file) {
    const parts = patch.split(/^diff --git /m).slice(1).filter(part => part.startsWith(`a/${file} `));
    return parts.join('').split('\n').filter(line => line.startsWith('+') && line.includes('Tare Topbar:')).length;
}

function readPatches(id) {
    const folder = `tools/patches/${id}`;
    if (!exists(folder)) return [];
    return listFiles(folder, '.patch').map(name => ({ name: `${folder}/${name}`, text: readText(folder, name) }));
}

// tools/vendor.sh replaces a copied folder with upstream's files. A change made there by hand
// comes back only if a patch in tools/patches holds it. Such a change is told apart from
// upstream's code by a comment that starts with "Tare Topbar:".
test('vendored: every local change to a copied project is kept as a patch', () => {
    for (const id of VENDORED) {
        const patches = readPatches(id);
        for (const file of listFilesDeep(`src/${id}`, '.js')) {
            const marked = readText(file).split('Tare Topbar:').length - 1;
            const kept = patches.reduce((count, patch) => count + marksAddedTo(patch.text, file), 0);
            assertEqual(kept, marked, `${file}: changes marked "Tare Topbar:" that a patch holds:`);
        }
    }
});

// The text before the first file of a patch says what the change is for, and tools/vendor.sh
// copies it into UPSTREAM.md.
test('vendored: UPSTREAM.md describes every patch', () => {
    for (const id of VENDORED) {
        const notes = readText('src', id, 'UPSTREAM.md');
        for (const patch of readPatches(id)) {
            const note = patch.text.split(/^diff --git /m)[0].trim();
            assertTrue(note !== '', `${patch.name} starts with a note:`);
            assertTrue(notes.includes(note), `src/${id}/UPSTREAM.md has the note of ${patch.name}:`);
        }
    }
});
