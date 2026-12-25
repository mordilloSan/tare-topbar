// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.

// What the top bar's background should be. No shell here: the tests load this file.

const HEX_COLOR = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;
const FALLBACK_COLOR = [0, 0, 0];

function clampPercent(value) {
    return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
}

// '#rrggbb' and a percentage to the CSS the bar gets. A colour that is not '#rrggbb' counts as black.
export function backgroundCss(hexColor, opacityPercent) {
    const match = HEX_COLOR.exec(hexColor ?? '');
    const [red, green, blue] = match ? match.slice(1).map(part => parseInt(part, 16)) : FALLBACK_COLOR;
    const alpha = (clampPercent(opacityPercent) / 100).toFixed(2);
    return `background-color: rgba(${red}, ${green}, ${blue}, ${alpha});`;
}

// A window reaches the bar when it is on the bar's monitor and its top edge is at the bar's
// bottom edge or above it. A few pixels of slack make a window that was dragged almost to
// the bar count, as the eye does. Rectangles are { x, y, width, height }.
export const REACH_SLACK_PX = 4;

export function windowReachesBar(windowRect, barRect, slack = REACH_SLACK_PX) {
    const barBottom = barRect.y + barRect.height;
    const overlapsAcross = windowRect.x < barRect.x + barRect.width &&
        windowRect.x + windowRect.width > barRect.x;
    const reachesUp = windowRect.y <= barBottom + slack &&
        windowRect.y + windowRect.height > barRect.y;
    return overlapsAcross && reachesUp;
}

// The room around a group's pill: off the screen's edges and off the next group.
export const GROUP_MARGIN = '3px 6px';
export const MAX_CORNER_RADIUS = 32;

// The CSS for the pill behind one group of items.
export function groupCss(hexColor, opacityPercent, cornerRadius) {
    const radius = Math.round(Math.min(MAX_CORNER_RADIUS, Math.max(0, Number(cornerRadius) || 0)));
    return `${backgroundCss(hexColor, opacityPercent)} border-radius: ${radius}px; margin: ${GROUP_MARGIN};`;
}

// How the bar should look now: null to leave the bar to the theme, or
//   { bar, groups, darkText }
//   bar: the CSS for the whole bar, or null: nothing is drawn there and the wallpaper shows.
//   groups: the CSS for the three groups of items (left, centre, right), or null.
//   darkText: for each group, whether its text and icons must be dark to be read.
//
//   style 'groups': the bar is clear and each group of items has a pill.
//   style 'bar': the whole bar is tinted.
//   inOverview with keepLookInOverview off: the theme's overview bar.
//   a window reaches the bar, with solidUnderWindows on: the whole bar at the "solid"
//   opacity. In the overview the shell hides the windows, so none counts there.
//   matchBehind: the colour is not the chosen one but the one read from the screen, in
//   behind: { bar, groups: [left, centre, right] }, each '#rrggbb' or null when not read yet.
export function panelLook({
    style, color, opacity, solidOpacity, cornerRadius,
    solidUnderWindows, keepLookInOverview, inOverview, windowReaches,
    matchBehind = false, behind = null,
}) {
    if (inOverview && !keepLookInOverview) return null;

    const read = matchBehind ? behind : null;
    const colorOf = found => found ?? color;
    const darkOf = found => Boolean(found) && isLightColor(found);
    const wholeBar = barOpacity => {
        const found = read?.bar ?? null;
        return {
            bar: backgroundCss(colorOf(found), barOpacity),
            groups: null,
            darkText: GROUPS.map(() => darkOf(found)),
        };
    };

    if (solidUnderWindows && windowReaches && !inOverview) return wholeBar(solidOpacity);
    if (style === 'bar') return wholeBar(opacity);

    const found = GROUPS.map(index => read?.groups?.[index] ?? null);
    return {
        bar: null,
        groups: found.map(one => groupCss(colorOf(one), opacity, cornerRadius)),
        darkText: found.map(darkOf),
    };
}

// The three groups of items in the bar: left, centre, right.
const GROUPS = [0, 1, 2];

// The main colour of the top row of a picture, as '#rrggbb', or of that row's columns from
// "from" up to "to". picture is { pixels, width, height, rowstride, channels }, as GdkPixbuf
// gives it.
//
// Only the top row is read. The picture is of one row of the screen, and on a screen scaled
// to 125% or 150% that comes back as two rows of pixels, the second of which was never drawn
// on: it holds what was in memory, mostly black.
//
// Colours that are almost the same (a gradient, the grain of a photo) count as one: they
// are sorted into 16 steps of red, green and blue, and the fullest of those wins. What
// comes back is the average of the colours in it, so a flat colour comes back exactly.
const STEP_BITS = 4;
const STEPS = 1 << STEP_BITS;
const SHIFT = 8 - STEP_BITS;

// How many pixels each step holds. The screen is read several times a second while a window
// moves, and each reading asks for four colours, so this is made once, the first time a
// colour is asked for, and used again every time after.
let counts = null;

function stepOf(red, green, blue) {
    return ((red >> SHIFT) << (2 * STEP_BITS)) | ((green >> SHIFT) << STEP_BITS) | (blue >> SHIFT);
}

export function dominantColor(picture, from = 0, to = picture.width) {
    const { pixels, width, height, channels } = picture;
    const first = Math.max(0, Math.floor(from));
    const last = Math.min(width, Math.ceil(to));
    if (first >= last || height < 1) return null;

    counts ??= new Uint32Array(STEPS ** 3);
    counts.fill(0);
    const start = first * channels;
    const end = last * channels;

    let best = 0;
    for (let offset = start; offset < end; offset += channels) {
        const step = stepOf(pixels[offset], pixels[offset + 1], pixels[offset + 2]);
        if (++counts[step] > counts[best]) best = step;
    }

    // The pixels are gone over again to add up the colours of the fullest step. Adding up
    // every step on the way would take a second, larger array.
    let red = 0, green = 0, blue = 0;
    for (let offset = start; offset < end; offset += channels) {
        if (stepOf(pixels[offset], pixels[offset + 1], pixels[offset + 2]) !== best) continue;
        red += pixels[offset];
        green += pixels[offset + 1];
        blue += pixels[offset + 2];
    }

    const hex = sum => Math.round(sum / counts[best]).toString(16).padStart(2, '0');
    return `#${hex(red)}${hex(green)}${hex(blue)}`;
}

// White text is hard to read on a light background. How light a colour is to the eye is
// its "relative luminance" (WCAG), from 0 for black to 1 for white. Above this, dark text
// reads better; mid colours, such as GNOME's blue, keep white.
const LIGHT_ABOVE = 0.3;

export function isLightColor(hexColor) {
    const match = HEX_COLOR.exec(hexColor ?? '');
    if (!match) return false;
    const [red, green, blue] = match.slice(1).map(part => {
        const value = parseInt(part, 16) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue > LIGHT_ABOVE;
}

// Which row of the screen to read the colours from. The bar's own colour must not be in
// it, or the bar would end up matching itself.
//   The bar clear and in its place: the row at its top edge. The groups' pills stop short
//   of it (GROUP_MARGIN), so it shows exactly what is behind the bar.
//   The whole bar filled, or the bar sliding in or out: the first row below where the bar
//   rests, which the bar never covers.
// barTop is where the bar rests, in screen pixels.
export function sampleRow({ barTop, barHeight, barAtHome, barFilled }) {
    return barAtHome && !barFilled ? barTop + 1 : barTop + barHeight + 1;
}
