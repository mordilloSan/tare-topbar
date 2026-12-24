/*
* Dhruva GNOME Extension
* Copyright (C) 2026 NarkAgni
*
* This program is free software: you can redistribute it and/or modify
* it under the terms of the GNU General Public License as published by
* the Free Software Foundation, either version 3 of the License, or
* any later version.
*
* This program is distributed in the hope that it will be useful,
* but WITHOUT ANY WARRANTY; without even the implied warranty of
* MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
* GNU General Public License for more details.
*
* You should have received a copy of the GNU General Public License
* along with this program. If not, see <https://www.gnu.org/licenses/>.
*/

// The keyboard shortcut row of Tare Dock's Layout page, made to work for any shortcut key.

import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gtk from 'gi://Gtk';
import { gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import { onSettingChanged } from './SettingsSignals.js';


const MODIFIER_KEYS = [
    Gdk.KEY_Shift_L, Gdk.KEY_Shift_R, Gdk.KEY_Control_L, Gdk.KEY_Control_R,
    Gdk.KEY_Alt_L, Gdk.KEY_Alt_R, Gdk.KEY_Super_L, Gdk.KEY_Super_R, Gdk.KEY_Meta_L, Gdk.KEY_Meta_R,
];

function openShortcutDialog(window, settings, key) {
    const dialog = new Adw.Window({
        transient_for: window,
        modal: true,
        title: _('Set Shortcut'),
        default_width: 380,
        default_height: 220,
        resizable: false,
    });

    const content = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 16,
        margin_top: 24,
        margin_bottom: 24,
        margin_start: 24,
        margin_end: 24,
        valign: Gtk.Align.CENTER,
        halign: Gtk.Align.CENTER,
    });
    content.append(new Gtk.Image({ icon_name: 'preferences-desktop-keyboard-shortcuts-symbolic', pixel_size: 48 }));
    content.append(new Gtk.Label({
        label: _('Press a key combination, e.g. Super+Alt+T\nEsc cancels, Backspace clears'),
        justify: Gtk.Justification.CENTER,
    }));
    dialog.set_content(content);

    const keys = new Gtk.EventControllerKey();
    keys.connect('key-pressed', (_controller, keyval, keycode, state) => {
        const mask = state & (Gdk.ModifierType.CONTROL_MASK | Gdk.ModifierType.SHIFT_MASK |
            Gdk.ModifierType.ALT_MASK | Gdk.ModifierType.SUPER_MASK);

        if (keyval === Gdk.KEY_Escape && mask === 0) {
            dialog.close();
            return Gdk.EVENT_STOP;
        }
        if ((keyval === Gdk.KEY_BackSpace || keyval === Gdk.KEY_Delete) && mask === 0) {
            settings.set_strv(key, []);
            dialog.close();
            return Gdk.EVENT_STOP;
        }
        if (MODIFIER_KEYS.includes(keyval)) return Gdk.EVENT_PROPAGATE;

        const lower = Gdk.keyval_to_lower(keyval);
        const accel = Gtk.accelerator_name_with_keycode(null, lower, keycode, mask);
        if (!accel || !Gtk.accelerator_valid(lower, mask)) return Gdk.EVENT_PROPAGATE;

        settings.set_strv(key, [accel]);
        dialog.close();
        return Gdk.EVENT_STOP;
    });
    dialog.add_controller(keys);
    dialog.present();
}

export function addShortcutRow(group, window, settings, key, title, subtitle = '') {
    const row = new Adw.ActionRow({ title, subtitle });

    const label = new Gtk.ShortcutLabel({ disabled_text: _('None'), valign: Gtk.Align.CENTER });
    const setBtn = new Gtk.Button({ child: label, valign: Gtk.Align.CENTER, css_classes: ['flat'] });
    const clearBtn = new Gtk.Button({
        icon_name: 'edit-clear-symbolic',
        tooltip_text: _('Remove shortcut'),
        valign: Gtk.Align.CENTER,
        css_classes: ['flat', 'circular'],
    });

    const sync = () => {
        const [accel] = settings.get_strv(key);
        const hasKey = Boolean(accel) && accel.trim() !== '';
        label.set_accelerator(hasKey ? accel : '');
        clearBtn.set_visible(hasKey);
    };
    setBtn.connect('clicked', () => openShortcutDialog(window, settings, key));
    clearBtn.connect('clicked', () => settings.set_strv(key, []));
    onSettingChanged(settings, key, sync);
    sync();

    row.add_suffix(setBtn);
    row.add_suffix(clearBtn);
    group.add(row);
    return row;
}
