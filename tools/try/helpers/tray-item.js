// A tray item (StatusNotifierItem) for the tests: one themed icon and an empty menu. The tray
// only counts an item as ready once it has a menu.
//
//   gjs -m tray-item.js             the icons are the desktop's own
//   gjs -m tray-item.js <folder>    the icons are the SVG files of the folder, which the item
//                                   gives as its own place for icons (IconThemePath)
//
// On SIGUSR1 the item changes its icon 20 times, to an icon it has not shown yet.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const XML = `
<node>
  <interface name="org.kde.StatusNotifierItem">
    <property name="Category" type="s" access="read"/>
    <property name="Id" type="s" access="read"/>
    <property name="Title" type="s" access="read"/>
    <property name="Status" type="s" access="read"/>
    <property name="IconName" type="s" access="read"/>
    <property name="IconThemePath" type="s" access="read"/>
    <property name="Menu" type="o" access="read"/>
    <property name="ItemIsMenu" type="b" access="read"/>
    <method name="Activate"><arg type="i" direction="in"/><arg type="i" direction="in"/></method>
    <method name="SecondaryActivate"><arg type="i" direction="in"/><arg type="i" direction="in"/></method>
    <method name="ContextMenu"><arg type="i" direction="in"/><arg type="i" direction="in"/></method>
    <signal name="NewIcon"/>
    <signal name="NewStatus"><arg type="s"/></signal>
  </interface>
  <interface name="com.canonical.dbusmenu">
    <property name="Version" type="u" access="read"/>
    <property name="Status" type="s" access="read"/>
    <method name="GetLayout">
      <arg type="i" direction="in"/><arg type="i" direction="in"/><arg type="as" direction="in"/>
      <arg type="u" direction="out"/><arg type="(ia{sv}av)" direction="out"/>
    </method>
    <method name="GetGroupProperties">
      <arg type="ai" direction="in"/><arg type="as" direction="in"/><arg type="a(ia{sv})" direction="out"/>
    </method>
    <method name="AboutToShow"><arg type="i" direction="in"/><arg type="b" direction="out"/></method>
    <method name="Event">
      <arg type="i" direction="in"/><arg type="s" direction="in"/><arg type="v" direction="in"/><arg type="u" direction="in"/>
    </method>
    <signal name="LayoutUpdated"><arg type="u"/><arg type="i"/></signal>
  </interface>
</node>`;
const values = {
    Category: new GLib.Variant('s', 'ApplicationStatus'),
    Id: new GLib.Variant('s', 'tare-test-item'),
    Title: new GLib.Variant('s', 'Tare test item'),
    Status: new GLib.Variant('s', 'Active'),
    IconName: new GLib.Variant('s', 'folder-symbolic'),
    IconThemePath: new GLib.Variant('s', ARGV[0] ?? ''),
    Menu: new GLib.Variant('o', '/MenuBar'),
    ItemIsMenu: new GLib.Variant('b', false),
};
const connection = Gio.DBus.session;
connection.register_object('/MenuBar', Gio.DBusNodeInfo.new_for_xml(XML).interfaces[1],
    (c, sender, path, iface, method, params, invocation) => {
        if (method === 'GetLayout')
            invocation.return_value(new GLib.Variant('(u(ia{sv}av))', [1, [0, {}, []]]));
        else if (method === 'GetGroupProperties')
            invocation.return_value(new GLib.Variant('(a(ia{sv}))', [[]]));
        else if (method === 'AboutToShow')
            invocation.return_value(new GLib.Variant('(b)', [false]));
        else
            invocation.return_value(null);
    },
    (c, sender, path, iface, property) => property === 'Version'
        ? new GLib.Variant('u', 3) : new GLib.Variant('s', 'normal'), null);
connection.register_object('/StatusNotifierItem', Gio.DBusNodeInfo.new_for_xml(XML).interfaces[0],
    (c, sender, path, iface, method, params, invocation) => invocation.return_value(null),
    (c, sender, path, iface, property) => values[property] ?? null, null);
connection.call('org.kde.StatusNotifierWatcher', '/StatusNotifierWatcher',
    'org.kde.StatusNotifierWatcher', 'RegisterStatusNotifierItem',
    new GLib.Variant('(s)', [connection.get_unique_name()]), null, Gio.DBusCallFlags.NONE, -1, null,
    (c, result) => {
        try {
            c.call_finish(result);
        } catch (e) {
            printerr(`not registered: ${e.message}`);
        }
    });

const STOCK_ICONS = [
    'user-home', 'user-trash', 'edit-copy', 'edit-paste', 'edit-cut', 'edit-delete',
    'document-open', 'document-save', 'go-next', 'go-previous', 'go-up', 'go-down', 'go-home',
    'list-add', 'list-remove', 'view-refresh', 'window-close', 'system-search', 'open-menu',
    'media-playback-start', 'media-playback-pause', 'media-playback-stop', 'audio-volume-high',
    'audio-volume-muted', 'dialog-information', 'dialog-warning', 'dialog-error', 'emblem-system',
    'preferences-system', 'printer', 'camera-photo', 'mail-unread', 'starred', 'non-starred',
    'zoom-in', 'zoom-out', 'object-select', 'help-about', 'application-exit', 'folder-open',
].map(name => `${name}-symbolic`);

function iconsOf(folder) {
    const names = [];
    const files = Gio.File.new_for_path(folder).enumerate_children('standard::name', 0, null);
    for (let info = files.next_file(null); info; info = files.next_file(null))
        if (info.get_name().endsWith('.svg')) names.push(info.get_name().slice(0, -4));
    return names.sort();
}

const icons = ARGV[0] ? iconsOf(ARGV[0]) : STOCK_ICONS;
let shown = 0;
// An item with icons of its own starts with one of them: the desktop's are not in its folder.
if (ARGV[0]) values.IconName = new GLib.Variant('s', icons[shown++]);
GLib.unix_signal_add(GLib.PRIORITY_DEFAULT, 10 /* SIGUSR1 */, () => {
    let left = 20;
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, 100, () => {
        values.IconName = new GLib.Variant('s', icons[shown++ % icons.length]);
        connection.emit_signal(null, '/StatusNotifierItem', 'org.kde.StatusNotifierItem', 'NewIcon', null);
        return --left > 0;
    });
    return GLib.SOURCE_CONTINUE;
});
new GLib.MainLoop(null, false).run();
