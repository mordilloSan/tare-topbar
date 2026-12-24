// Lays the monitors out through Mutter, left to right:
//   gjs -m monitors.js <scale> [<number of the primary monitor, from 0>]
// The scale is the one the monitors support that is nearest to the one asked for.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const call = (method, parameters) => Gio.DBus.session.call_sync('org.gnome.Mutter.DisplayConfig',
    '/org/gnome/Mutter/DisplayConfig', 'org.gnome.Mutter.DisplayConfig', method, parameters, null,
    Gio.DBusCallFlags.NONE, -1, null);
const wanted = Number(ARGV[0] ?? 1);
const primary = Number(ARGV[1] ?? 0);
const [serial, monitors] = call('GetCurrentState', null).recursiveUnpack();

let x = 0;
const layout = monitors.map(([[connector], modes], index) => {
    // A mode is (id, width, height, refresh rate, preferred scale, supported scales, properties).
    const mode = modes.find(m => m[6]['is-current']) ?? modes[0];
    const scale = mode[5].reduce((best, s) => Math.abs(s - wanted) < Math.abs(best - wanted) ? s : best);
    // A logical monitor is (x, y, scale, rotation, primary, its monitors).
    const logical = [x, 0, scale, 0, index === primary, [[connector, mode[0], {}]]];
    x += Math.round(mode[1] / scale);
    return logical;
});
// 1: for this session only.
call('ApplyMonitorsConfig', new GLib.Variant('(uua(iiduba(ssa{sv}))a{sv})', [serial, 1, layout, {}]));
