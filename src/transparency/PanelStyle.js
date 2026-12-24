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
//   { bar, groups }: the CSS for the whole bar and for each group of items. Either can be
//   null, which means nothing is drawn there and the wallpaper shows.
//
//   style 'groups': the bar is clear and each group of items (left, centre, right) has a pill.
//   style 'bar': the whole bar is tinted.
//   inOverview with keepLookInOverview off: the theme's overview bar.
//   a window reaches the bar, with solidUnderWindows on: the whole bar at the "solid"
//   opacity. In the overview the shell hides the windows, so none counts there.
export function panelLook({
    style, color, opacity, solidOpacity, cornerRadius,
    solidUnderWindows, keepLookInOverview, inOverview, windowReaches,
}) {
    if (inOverview && !keepLookInOverview) return null;
    if (solidUnderWindows && windowReaches && !inOverview)
        return { bar: backgroundCss(color, solidOpacity), groups: null };
    if (style === 'bar') return { bar: backgroundCss(color, opacity), groups: null };
    return { bar: null, groups: groupCss(color, opacity, cornerRadius) };
}
