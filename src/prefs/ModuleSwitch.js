// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.

// The top of each page: the switch that turns that part of Tare Topbar on, and, while an
// extension that does the same job is still on, a notice with a button to turn that one off.

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import { gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import { EXTENSION_NAMES, conflictOf, findModule } from '../core/Modules.js';
import { onSettingChanged } from './SettingsSignals.js';

let shellSettings = null;

// The extensions the user has switched on. The shell also keeps a list of the ones it was
// told to keep off, which wins.
function enabledExtensions() {
    shellSettings ??= new Gio.Settings({ schema_id: 'org.gnome.shell' });
    const disabled = shellSettings.get_strv('disabled-extensions');
    return shellSettings.get_strv('enabled-extensions').filter(uuid => !disabled.includes(uuid));
}

function turnOffExtension(uuid) {
    Gio.DBus.session.call(
        'org.gnome.Shell.Extensions', '/org/gnome/Shell/Extensions',
        'org.gnome.Shell.Extensions', 'DisableExtension',
        new GLib.Variant('(s)', [uuid]), null, Gio.DBusCallFlags.NONE, -1, null, null);
}

function addConflictNotice(group, module) {
    const row = new Adw.ActionRow({ icon_name: 'dialog-warning-symbolic' });
    row.add_css_class('warning');
    const button = new Gtk.Button({
        label: _('Turn It Off'),
        valign: Gtk.Align.CENTER,
        css_classes: ['suggested-action'],
    });
    row.add_suffix(button);
    group.add(row);

    let conflict = null;
    const sync = () => {
        conflict = conflictOf(module, enabledExtensions());
        row.set_visible(conflict !== null);
        if (conflict === null) return;
        // Translators: %s is the name of another extension, such as "Hide Top Bar".
        row.set_title(_('%s is still on').replace('%s', EXTENSION_NAMES[conflict] ?? conflict));
        row.set_subtitle(_('It does the same job, so this part of Tare Topbar waits until you turn it off'));
    };
    button.connect('clicked', () => {
        if (conflict !== null) turnOffExtension(conflict);
    });
    sync();
    onSettingChanged(shellSettings, 'enabled-extensions', sync);
    onSettingChanged(shellSettings, 'disabled-extensions', sync);
}

// Adds the switch for the part called moduleId to the page. The function it returns makes a
// group of settings follow the switch: greyed out while the part is off.
export function addModuleSwitch(page, settings, moduleId, title, subtitle) {
    const module = findModule(moduleId);
    const group = new Adw.PreferencesGroup();
    page.add(group);

    const row = new Adw.SwitchRow({ title, subtitle });
    settings.bind(module.key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
    group.add(row);
    addConflictNotice(group, module);

    return dependent => {
        settings.bind(module.key, dependent, 'sensitive', Gio.SettingsBindFlags.GET);
        return dependent;
    };
}
