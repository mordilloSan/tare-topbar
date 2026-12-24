// A stand-in for the BudsLink service on the session bus: three devices, and a Test
// interface to take them away again.
//   gjs -m budslink-service.js <repository>
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

// The client only talks to a service of the version it was written for.
const { ServiceVersion } = await import(
    GLib.filename_to_uri(`${ARGV[0]}/src/bluetooth/lib/serviceVersion.js`, null));
const NAME = 'io.github.maniacx.BudsLink';
const ROOT = '/io/github/maniacx/BudsLink';
const XML = `
<node>
  <interface name="io.github.maniacx.BudsLink.DeviceManager">
    <method name="ServiceVersion"><arg type="s" direction="out"/></method>
    <method name="ListDevices"><arg type="ao" direction="out"/></method>
    <method name="HoldService"><arg type="s" direction="in"/></method>
    <method name="ReleaseService"><arg type="s" direction="in"/></method>
    <signal name="DeviceAdded"><arg type="o"/></signal>
    <signal name="DeviceRemoved"><arg type="o"/></signal>
  </interface>
  <interface name="io.github.maniacx.BudsLink.Test">
    <method name="RemoveAll"/>
  </interface>
  <interface name="io.github.maniacx.BudsLink.Device">
    <method name="UiAction"><arg type="s" direction="in"/><arg type="i" direction="in"/></method>
    <property name="Alias" type="s" access="read"/>
    <property name="Config" type="s" access="read"/>
    <property name="State" type="s" access="read"/>
  </interface>
</node>`;
const info = Gio.DBusNodeInfo.new_for_xml(XML);
const paths = [1, 2, 3].map(n => `${ROOT}/Devices/hci0/dev_TARE_TEST_${n}`);

Gio.bus_own_name(Gio.BusType.SESSION, NAME, Gio.BusNameOwnerFlags.NONE, connection => {
    const emit = (signal, path) => connection.emit_signal(null, ROOT,
        'io.github.maniacx.BudsLink.DeviceManager', signal, new GLib.Variant('(o)', [path]));
    const manager = (c, sender, path, iface, method, params, invocation) => {
        if (method === 'ServiceVersion')
            invocation.return_value(new GLib.Variant('(s)', [ServiceVersion]));
        else if (method === 'ListDevices')
            invocation.return_value(new GLib.Variant('(ao)', [paths]));
        else if (method === 'RemoveAll') {
            paths.forEach(p => emit('DeviceRemoved', p));
            invocation.return_value(null);
        } else
            invocation.return_value(null);
    };
    connection.register_object(ROOT, info.interfaces[0], manager, null, null);
    connection.register_object(ROOT, info.interfaces[1], manager, null, null);
    for (const path of paths) {
        connection.register_object(path, info.interfaces[2],
            (c, sender, p, iface, method, params, invocation) => invocation.return_value(null),
            (c, sender, p, iface, property) => new GLib.Variant('s', property === 'Alias' ? 'Test buds' : '{}'),
            null);
    }
}, null, null);

new GLib.MainLoop(null, false).run();
