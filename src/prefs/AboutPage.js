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

// Tare Dock's About page, with Tare Topbar's links and credits.

import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import Gio from 'gi://Gio';
import { gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';


// The projects Tare Topbar is made of. NOTICE has the same list with the licences.
const CREDITS = () => [
    {
        title: 'AppIndicator and KStatusNotifierItem Support',
        subtitle: _('Tray icons. By Jonas Kümmerlin, Marco Trevisan and many other authors'),
        url: 'https://github.com/ubuntu/gnome-shell-extension-appindicator',
    },
    {
        title: 'Bluetooth Battery Meter',
        subtitle: _('Bluetooth battery levels. By maniacx and contributors'),
        url: 'https://github.com/maniacx/Bluetooth-Battery-Meter',
    },
    {
        title: 'Hide Top Bar',
        subtitle: _('Hiding the bar. By Thomas Vogt, Mathieu Lutfy and contributors'),
        url: 'https://gitlab.gnome.org/tuxor1337/hidetopbar',
    },
    {
        title: 'Transparent Topbar',
        subtitle: _('The idea of the see-through bar. By Enrico Sorio'),
        url: 'https://github.com/esorio/transparent-topbar',
    },
    {
        title: 'Dhruva',
        subtitle: _('The widgets of this settings window, by way of Tare Dock. By NarkAgni'),
        url: 'https://github.com/narkagni/dhruva',
    },
];


export function buildAboutPage(prefs, window) {
    const page = new Adw.PreferencesPage({
        title: _('About'),
        icon_name: 'help-about-symbolic'
    });
    window.add(page);

    const open = url => Gio.AppInfo.launch_default_for_uri(url, window.get_display().get_app_launch_context());
    const addLink = (group, { title, subtitle, icon = null, url }) => {
        const row = new Adw.ActionRow({ title, subtitle, activatable: true });
        if (icon) row.set_icon_name(icon);
        row.add_suffix(new Gtk.Image({
            icon_name: 'adw-external-link-symbolic',
            valign: Gtk.Align.CENTER,
            css_classes: ['dim-label']
        }));
        row.connect('activated', () => open(url));
        group.add(row);
    };

    buildAboutHero(prefs, page);

    const links = new Adw.PreferencesGroup({ title: _('Links') });
    page.add(links);
    addLink(links, {
        title: _('GitHub Repository'),
        subtitle: 'github.com/tare-OS/tare-topbar',
        icon: 'system-software-install-symbolic',
        url: 'https://github.com/tare-OS/tare-topbar',
    });

    const credits = new Adw.PreferencesGroup({
        title: _('Credits'),
        description: _('Tare Topbar joins the work of these projects into one extension'),
    });
    page.add(credits);
    for (const credit of CREDITS()) addLink(credits, credit);

    const disclaimer = new Adw.PreferencesGroup();
    page.add(disclaimer);
    disclaimer.add(new Adw.ActionRow({
        title: _('Disclaimer'),
        subtitle: _('Tare Topbar is an independent open-source project. The projects above do not support it: report problems with Tare Topbar to Tare Topbar.'),
        icon_name: 'dialog-information-symbolic'
    }));
}

function buildAboutHero(prefs, page) {
    const group = new Adw.PreferencesGroup();
    page.add(group);

    const heroBox = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 12,
        halign: Gtk.Align.CENTER,
        margin_top: 24,
        margin_bottom: 12
    });

    const logo = Gtk.Image.new_from_file(`${prefs.path}/icons/logo.svg`);
    logo.set_pixel_size(128);
    heroBox.append(logo);

    heroBox.append(new Gtk.Label({
        label: '<span size="xx-large" weight="bold">Tare Topbar</span>',
        use_markup: true,
        margin_top: 8
    }));
    heroBox.append(new Gtk.Label({
        label: _('A see-through top bar that hides, with tray icons and Bluetooth battery levels'),
        wrap: true,
        justify: Gtk.Justification.CENTER,
        css_classes: ['dim-label'],
        margin_bottom: 4
    }));
    heroBox.append(new Gtk.Label({
        label: `Version ${prefs.metadata['version-name']}  •  GPL-3.0`,
        css_classes: ['dim-label', 'caption']
    }));

    const row = new Adw.ActionRow();
    row.set_child(heroBox);
    group.add(row);
}
