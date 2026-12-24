// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.

import {
    GROUP_MARGIN, backgroundCss, groupCss, panelLook, windowReachesBar,
} from '../src/transparency/PanelStyle.js';
import { test, assertEqual, assertDeepEqual, assertTrue, assertFalse } from './lib/assert.js';

const BAR = { x: 0, y: 0, width: 1920, height: 32 };
const LOOK = {
    style: 'groups', color: '#000000', opacity: 35, solidOpacity: 100, cornerRadius: 16,
    solidUnderWindows: false, keepLookInOverview: true, inOverview: false, windowReaches: false,
};

test('backgroundCss: a colour and a percentage become an rgba background', () => {
    assertEqual(backgroundCss('#000000', 35), 'background-color: rgba(0, 0, 0, 0.35);');
    assertEqual(backgroundCss('#1A2b3C', 100), 'background-color: rgba(26, 43, 60, 1.00);');
});

test('backgroundCss: a bad colour is black and a bad opacity is clamped', () => {
    assertEqual(backgroundCss('red', 50), 'background-color: rgba(0, 0, 0, 0.50);');
    assertEqual(backgroundCss('#ffffff', 250), 'background-color: rgba(255, 255, 255, 1.00);');
    assertEqual(backgroundCss('#ffffff', -3), 'background-color: rgba(255, 255, 255, 0.00);');
    assertEqual(backgroundCss('#ffffff', NaN), 'background-color: rgba(255, 255, 255, 0.00);');
});

const TINT = 'background-color: rgba(0, 0, 0, 0.35);';
const PILL = `${TINT} border-radius: 16px; margin: ${GROUP_MARGIN};`;

// What Tare wants: nothing behind the empty parts of the bar, a pill behind each group of items.
test('panelLook: "groups" leaves the bar clear and puts the colour behind each group', () => {
    const look = panelLook(LOOK);
    assertEqual(look.bar, null);
    assertEqual(look.groups, PILL);
});

test('panelLook: "bar" tints the whole bar and no group', () => {
    const look = panelLook({ ...LOOK, style: 'bar' });
    assertEqual(look.bar, TINT);
    assertEqual(look.groups, null);
});

test('panelLook: a style it does not know counts as "groups"', () => {
    assertEqual(panelLook({ ...LOOK, style: 'stripes' }).groups, PILL);
});

// GNOME gives the bar another background in the overview. A see-through bar must not
// change when the overview opens.
test('panelLook: the overview keeps the look of the desktop', () => {
    assertDeepEqual(panelLook({ ...LOOK, inOverview: true }), panelLook(LOOK));
    assertDeepEqual(panelLook({ ...LOOK, style: 'bar', inOverview: true }), panelLook({ ...LOOK, style: 'bar' }));
});

test('panelLook: with "same look" off the overview is left to the theme', () => {
    assertEqual(panelLook({ ...LOOK, keepLookInOverview: false, inOverview: true }), null);
    assertEqual(panelLook({ ...LOOK, keepLookInOverview: false }).groups, PILL);
});

// Under a maximized window a clear bar shows a strip of wallpaper above the window. With
// "more solid under windows" the whole bar is filled instead, in either style.
test('panelLook: a window that reaches the bar fills the whole bar, when that is wanted', () => {
    const solid = 'background-color: rgba(0, 0, 0, 1.00);';
    for (const style of ['groups', 'bar']) {
        const wanted = { ...LOOK, style, solidUnderWindows: true };
        assertDeepEqual(panelLook({ ...wanted, windowReaches: true }), { bar: solid, groups: null }, style);
        assertDeepEqual(panelLook({ ...wanted, windowReaches: false }), panelLook({ ...LOOK, style }), style);
        assertDeepEqual(panelLook({ ...LOOK, style, windowReaches: true }), panelLook({ ...LOOK, style }), style);
    }
});

// The shell hides the windows in the overview, so none is under the bar there.
test('panelLook: in the overview no window fills the bar', () => {
    assertDeepEqual(panelLook({ ...LOOK, solidUnderWindows: true, windowReaches: true, inOverview: true }),
        panelLook(LOOK));
});

test('groupCss: the corner radius is clamped to what a bar can show', () => {
    assertEqual(groupCss('#000000', 35, 0), `${TINT} border-radius: 0px; margin: ${GROUP_MARGIN};`);
    assertEqual(groupCss('#000000', 35, 500), `${TINT} border-radius: 32px; margin: ${GROUP_MARGIN};`);
    assertEqual(groupCss('#000000', 35, -4), `${TINT} border-radius: 0px; margin: ${GROUP_MARGIN};`);
});

test('windowReachesBar: a maximized window reaches the bar, one lower down does not', () => {
    assertTrue(windowReachesBar({ x: 0, y: 32, width: 1920, height: 1048 }, BAR));
    assertFalse(windowReachesBar({ x: 200, y: 200, width: 800, height: 600 }, BAR));
});

test('windowReachesBar: a window almost at the bar counts, within the slack', () => {
    assertTrue(windowReachesBar({ x: 200, y: 36, width: 800, height: 600 }, BAR));
    assertFalse(windowReachesBar({ x: 200, y: 37, width: 800, height: 600 }, BAR));
});

test('windowReachesBar: a window on the monitor beside the bar does not count', () => {
    assertFalse(windowReachesBar({ x: 1920, y: 0, width: 1920, height: 1080 }, BAR));
    assertFalse(windowReachesBar({ x: -1920, y: 0, width: 1920, height: 1080 }, BAR));
});

// With the bar hidden it comes back on top of a window, which then is under it.
test('windowReachesBar: a window under the bar counts', () => {
    assertTrue(windowReachesBar({ x: 0, y: 0, width: 1920, height: 1080 }, BAR));
});
