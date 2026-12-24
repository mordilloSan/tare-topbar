// Sets the scale of the monitor through Mutter, to the scale it supports that is nearest:
//   gjs -m monitor-scale.js 1.5
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const call = (method, parameters) => Gio.DBus.session.call_sync('org.gnome.Mutter.DisplayConfig',
    '/org/gnome/Mutter/DisplayConfig', 'org.gnome.Mutter.DisplayConfig', method, parameters, null,
    Gio.DBusCallFlags.NONE, -1, null);
const wanted = Number(ARGV[0]);
const [serial, monitors] = call('GetCurrentState', null).recursiveUnpack();
const [[connector], modes] = monitors[0];
// A mode is (id, width, height, refresh rate, preferred scale, supported scales, properties).
const mode = modes.find(m => m[6]['is-current']) ?? modes[0];
const scale = mode[5].reduce((best, s) => Math.abs(s - wanted) < Math.abs(best - wanted) ? s : best);
// 1: for this session only. One logical monitor at 0,0, not rotated, primary.
call('ApplyMonitorsConfig', new GLib.Variant('(uua(iiduba(ssa{sv}))a{sv})',
    [serial, 1, [[0, 0, scale, 0, true, [[connector, mode[0], {}]]]], {}]));
