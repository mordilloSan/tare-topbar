// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.

// A row that opens another page of settings on top of the window, with a back button.
// The settings pages that come from other projects are shown this way, as they wrote them.

import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';

const builtPages = [];

// build() returns the page to show. It runs the first time the row is opened, because some
// of these pages start talking to Bluetooth devices as soon as they exist.
export function addSubpageRow(group, window, { title, subtitle = '', iconName = null, build }) {
    const row = new Adw.ActionRow({ title, subtitle, activatable: true });
    if (iconName) row.add_prefix(new Gtk.Image({ icon_name: iconName }));
    row.add_suffix(new Gtk.Image({ icon_name: 'go-next-symbolic', css_classes: ['dim-label'] }));

    let navigationPage = null;
    row.connect('activated', () => {
        if (!navigationPage) {
            const page = build();
            builtPages.push(page);

            const toolbar = new Adw.ToolbarView();
            toolbar.add_top_bar(new Adw.HeaderBar());
            toolbar.set_content(page);
            navigationPage = new Adw.NavigationPage({ title, child: toolbar });
        }
        window.push_subpage(navigationPage);
    });

    group.add(row);
    return row;
}

// For when the window closes: the pages that watch devices stop watching.
export function destroySubpages() {
    for (const page of builtPages) page.destroy?.();
    builtPages.length = 0;
}
