// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.

import {
    GROUP_MARGIN, backgroundCss, dominantColor, groupCss, isLightColor, panelLook, sampleRow,
    windowReachesBar,
} from '../src/transparency/PanelStyle.js';
import { test, assertEqual, assertDeepEqual, assertTrue, assertFalse } from './lib/assert.js';

const BAR = { x: 0, y: 0, width: 1920, height: 32 };
const LOOK = {
    style: 'groups', color: '#000000', opacity: 35, solidOpacity: 100, cornerRadius: 16,
    solidUnderWindows: false, keepLookInOverview: true, inOverview: false, windowReaches: false,
    matchBehind: false, behind: null,
};
const WHITE_TEXT = [false, false, false];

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
    assertDeepEqual(look.groups, [PILL, PILL, PILL]);
    assertDeepEqual(look.darkText, WHITE_TEXT);
});

test('panelLook: "bar" tints the whole bar and no group', () => {
    const look = panelLook({ ...LOOK, style: 'bar' });
    assertEqual(look.bar, TINT);
    assertEqual(look.groups, null);
});

test('panelLook: a style it does not know counts as "groups"', () => {
    assertDeepEqual(panelLook({ ...LOOK, style: 'stripes' }).groups, [PILL, PILL, PILL]);
});

// GNOME gives the bar another background in the overview. A see-through bar must not
// change when the overview opens.
test('panelLook: the overview keeps the look of the desktop', () => {
    assertDeepEqual(panelLook({ ...LOOK, inOverview: true }), panelLook(LOOK));
    assertDeepEqual(panelLook({ ...LOOK, style: 'bar', inOverview: true }), panelLook({ ...LOOK, style: 'bar' }));
});

test('panelLook: with "same look" off the overview is left to the theme', () => {
    assertEqual(panelLook({ ...LOOK, keepLookInOverview: false, inOverview: true }), null);
    assertDeepEqual(panelLook({ ...LOOK, keepLookInOverview: false }).groups, [PILL, PILL, PILL]);
});

// Under a maximized window a clear bar shows a strip of wallpaper above the window. With
// "more solid under windows" the whole bar is filled instead, in either style.
test('panelLook: a window that reaches the bar fills the whole bar, when that is wanted', () => {
    const solid = 'background-color: rgba(0, 0, 0, 1.00);';
    for (const style of ['groups', 'bar']) {
        const wanted = { ...LOOK, style, solidUnderWindows: true };
        assertDeepEqual(panelLook({ ...wanted, windowReaches: true }),
            { bar: solid, groups: null, darkText: WHITE_TEXT }, style);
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

// "Match what is behind": each group takes the main colour of what is behind it.
const BEHIND = { bar: '#222226', groups: ['#222226', '#ebebed', '#3a2f5b'] };
const MATCH = { ...LOOK, matchBehind: true, behind: BEHIND, opacity: 80 };

test('panelLook: with matching on, each group gets the colour behind it at the chosen opacity', () => {
    const look = panelLook(MATCH);
    assertEqual(look.bar, null);
    assertDeepEqual(look.groups, [
        groupCss('#222226', 80, 16), groupCss('#ebebed', 80, 16), groupCss('#3a2f5b', 80, 16),
    ]);
});

test('panelLook: a group over something light gets dark text, the others keep white', () => {
    assertDeepEqual(panelLook(MATCH).darkText, [false, true, false]);
});

test('panelLook: with matching on, the whole bar takes the colour behind the bar', () => {
    const light = { ...BEHIND, bar: '#ebebed' };
    assertDeepEqual(panelLook({ ...MATCH, style: 'bar', behind: light }),
        { bar: backgroundCss('#ebebed', 80), groups: null, darkText: [true, true, true] });
});

test('panelLook: with matching on, a window that reaches the bar fills it with the colour behind', () => {
    assertDeepEqual(
        panelLook({ ...MATCH, solidUnderWindows: true, windowReaches: true }),
        { bar: backgroundCss('#222226', 100), groups: null, darkText: WHITE_TEXT });
});

test('panelLook: until a colour has been read, matching uses the chosen colour and white text', () => {
    const look = panelLook({ ...MATCH, behind: { bar: null, groups: ['#ebebed', null, null] } });
    assertDeepEqual(look.groups,
        [groupCss('#ebebed', 80, 16), groupCss('#000000', 80, 16), groupCss('#000000', 80, 16)]);
    assertDeepEqual(look.darkText, [true, false, false]);
    assertDeepEqual(panelLook({ ...MATCH, behind: null }).groups,
        [groupCss('#000000', 80, 16), groupCss('#000000', 80, 16), groupCss('#000000', 80, 16)]);
});

test('panelLook: with matching off, the colours that were read are not used', () => {
    assertDeepEqual(panelLook({ ...LOOK, behind: BEHIND }), panelLook(LOOK));
});

// A picture as GdkPixbuf gives it: rows of pixels, each row "rowstride" bytes long.
function picture(rows, channels = 4, padding = 0) {
    const width = rows[0].length;
    const rowstride = width * channels + padding;
    const pixels = new Uint8Array(rowstride * rows.length);
    rows.forEach((row, y) => row.forEach(([red, green, blue], x) => {
        pixels.set([red, green, blue, 255].slice(0, channels), y * rowstride + x * channels);
    }));
    return { pixels, width, height: rows.length, rowstride, channels };
}
const GREY = [0x22, 0x22, 0x26];
const WHITE = [0xff, 0xff, 0xff];
const RED = [0xe0, 0x1b, 0x24];

test('dominantColor: the colour most of the pixels have, whatever the rest are', () => {
    assertEqual(dominantColor(picture([[GREY, GREY, WHITE, GREY, RED, GREY]])), '#222226');
});

test('dominantColor: only the columns asked for count', () => {
    const strip = picture([[GREY, GREY, GREY, GREY, WHITE, WHITE, RED, WHITE]]);
    assertEqual(dominantColor(strip, 0, 4), '#222226');
    assertEqual(dominantColor(strip, 4, 8), '#ffffff');
    assertEqual(dominantColor(strip, 6, 7), '#e01b24');
});

test('dominantColor: colours that are almost the same count as one, and come back as their average', () => {
    const noisy = picture([[[0x22, 0x22, 0x26], [0x24, 0x22, 0x26], [0x22, 0x24, 0x28], WHITE]]);
    assertEqual(dominantColor(noisy), '#232327');
});

test('dominantColor: reads pixels with or without alpha', () => {
    assertEqual(dominantColor(picture([[WHITE, GREY, GREY]], 3, 2)), '#222226');
    assertEqual(dominantColor(picture([[WHITE, GREY, GREY]], 4, 4)), '#222226');
});

// On a screen scaled to 125% or 150%, one row of the screen comes back as two rows of pixels,
// and the second one holds whatever was in memory: mostly black, and different every time.
test('dominantColor: only the top row counts, what is under it may be junk', () => {
    const JUNK = [0, 0, 0];
    assertEqual(dominantColor(picture([[GREY, GREY, WHITE], [JUNK, JUNK, JUNK]])), '#222226');
    assertEqual(dominantColor(picture([[WHITE, WHITE, GREY], [JUNK, JUNK, JUNK]], 3, 2), 0, 2), '#ffffff');
});

test('dominantColor: columns outside the picture are left out, and no columns give no colour', () => {
    const strip = picture([[GREY, WHITE, WHITE]]);
    assertEqual(dominantColor(strip, -5, 1), '#222226');
    assertEqual(dominantColor(strip, 1, 50), '#ffffff');
    assertEqual(dominantColor(strip, 2, 2), null);
    assertEqual(dominantColor(strip, 7, 9), null);
});

// The screen is read several times a second while a window moves, and each reading asks for
// four colours. The space the pixels are counted in is made once and used again.
test('dominantColor: after the first time, it makes no arrays to count in', () => {
    const strip = picture([[GREY, GREY, WHITE, RED]]);
    dominantColor(strip);

    const kinds = ['Uint8Array', 'Uint16Array', 'Uint32Array', 'Float32Array', 'Float64Array'];
    const real = kinds.map(kind => globalThis[kind]);
    let made = 0;
    kinds.forEach((kind, index) => {
        globalThis[kind] = new Proxy(real[index], {
            construct(target, args) {
                made++;
                return new target(...args);
            },
        });
    });
    try {
        dominantColor(strip);
        dominantColor(strip, 1, 3);
    } finally {
        kinds.forEach((kind, index) => {
            globalThis[kind] = real[index];
        });
    }
    assertEqual(made, 0);
});

test('dominantColor: what one picture held does not count in the next', () => {
    assertEqual(dominantColor(picture([[WHITE, WHITE, WHITE, WHITE, WHITE]])), '#ffffff');
    assertEqual(dominantColor(picture([[GREY, GREY, WHITE]])), '#222226');
    assertEqual(dominantColor(picture([[RED, GREY, WHITE]]), 0, 1), '#e01b24');
});

test('isLightColor: light backgrounds need dark text, dark and mid ones keep white', () => {
    assertTrue(isLightColor('#ffffff'));
    assertTrue(isLightColor('#ebebed'));
    assertTrue(isLightColor('#f6d32d'));
    assertFalse(isLightColor('#000000'));
    assertFalse(isLightColor('#222226'));
    assertFalse(isLightColor('#3584e4'));
    assertFalse(isLightColor('not a colour'));
});

// Where on the screen to read the colours: a row the bar's own colour does not cover.
test('sampleRow: with the bar clear and in place, the row at its top edge, above the groups', () => {
    assertEqual(sampleRow({ barTop: 0, barHeight: 32, barAtHome: true, barFilled: false }), 1);
    assertEqual(sampleRow({ barTop: 1080, barHeight: 32, barAtHome: true, barFilled: false }), 1081);
});

test('sampleRow: with the bar filled, or sliding in, the first row below where the bar rests', () => {
    assertEqual(sampleRow({ barTop: 0, barHeight: 32, barAtHome: true, barFilled: true }), 33);
    assertEqual(sampleRow({ barTop: 0, barHeight: 32, barAtHome: false, barFilled: false }), 33);
});
