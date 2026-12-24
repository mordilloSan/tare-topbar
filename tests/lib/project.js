// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.

// Reads the project's own files for the tests.

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const root = Gio.File.new_for_uri(import.meta.url).get_parent().get_parent().get_parent();

export function readText(...parts) {
    const [, bytes] = root.resolve_relative_path(parts.join('/')).load_contents(null);
    return new TextDecoder().decode(bytes);
}

export function exists(...parts) {
    return root.resolve_relative_path(parts.join('/')).query_exists(null);
}

export function listFiles(folder, suffix) {
    const names = [];
    const children = root.resolve_relative_path(folder).enumerate_children(
        'standard::name', Gio.FileQueryInfoFlags.NONE, null);
    for (let info = children.next_file(null); info; info = children.next_file(null))
        if (info.get_name().endsWith(suffix)) names.push(info.get_name());
    return names.sort();
}

// Paths from the project's root of the files under folder, at any depth.
export function listFilesDeep(folder, suffix) {
    const paths = [];
    const children = root.resolve_relative_path(folder).enumerate_children(
        'standard::name,standard::type', Gio.FileQueryInfoFlags.NONE, null);
    for (let info = children.next_file(null); info; info = children.next_file(null)) {
        const path = `${folder}/${info.get_name()}`;
        if (info.get_file_type() === Gio.FileType.DIRECTORY) paths.push(...listFilesDeep(path, suffix));
        else if (path.endsWith(suffix)) paths.push(path);
    }
    return paths.sort();
}

// A Map of key name to type, for the schema with this id.
export function readSchemaKeys(schemaId) {
    const xml = readText('schemas', `${schemaId}.gschema.xml`);
    const keys = new Map();
    for (const [, attributes] of xml.matchAll(/<key\s+([^>]*)>/g)) {
        const name = attributes.match(/name="([^"]+)"/)[1];
        const type = attributes.match(/type="([^"]+)"/)?.[1] ?? null;
        keys.set(name, type);
    }
    return keys;
}

// The override file as a Map of schema id to a Map of key to the text of its value.
export function readOverrides(fileName) {
    const sections = new Map();
    let current = null;
    for (const line of readText('schemas', fileName).split('\n')) {
        const text = line.trim();
        if (text === '' || text.startsWith('#')) continue;
        const section = text.match(/^\[(.+)\]$/);
        if (section) {
            current = new Map();
            sections.set(section[1], current);
            continue;
        }
        const index = text.indexOf('=');
        current.set(text.slice(0, index), text.slice(index + 1));
    }
    return sections;
}

export function parsesAs(type, text) {
    try {
        GLib.Variant.parse(new GLib.VariantType(type), text, null, null);
        return true;
    } catch {
        return false;
    }
}
