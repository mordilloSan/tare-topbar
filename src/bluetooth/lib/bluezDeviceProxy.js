'use strict';
import Gio from 'gi://Gio';

const BluezDeviceInterface = `
<node>
  <interface name="org.bluez.Device1">
    <property name="Alias" type="s" access="read"/>
    <property name="Connected" type="b" access="read"/>
    <property name="Paired" type="b" access="read"/>
    <property name="Modalias" type="s" access="read"/>
    <property name="Icon" type="s" access="read"/>
    <property name="Name" type="s" access="read"/>
    <property name="ServicesResolved" type="b" access="read"/>
    <property name="UUIDs" type="as" access="read"/>
  </interface>
</node>`;

const BluezDeviceProxy = Gio.DBusProxy.makeProxyWrapper(BluezDeviceInterface);

export function getBluezDeviceProxy(path) {
    return  new BluezDeviceProxy(Gio.DBus.system, 'org.bluez', path);
}

// Tare Topbar: the same proxy, made without waiting for BlueZ to answer. Its properties read
// as empty until onReady is called, and stay empty if BlueZ did not answer.
export function getBluezDeviceProxyAsync(path, onReady) {
    return new BluezDeviceProxy(Gio.DBus.system, 'org.bluez', path, onReady);
}
