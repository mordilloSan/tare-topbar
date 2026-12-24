// Destroys a GATT scan while it waits for BlueZ. global._gattScan: what it still did.
(async () => {
    const { Gio, GLib } = imports.gi;
    const ext = Main.extensionManager.lookup('tare-topbar@tare-os');
    const { GattBasDbus } = await import('file://' + ext.path + '/src/bluetooth/lib/devices/gattBas/gattBasDbus.js');
    const wait = ms => new Promise(resolve => GLib.timeout_add(0, ms, () => {
        resolve();
        return false;
    }));
    const device = '/org/bluez/hci0/dev_TARE_TEST';
    const characteristic = device + '/service0001/char0002';
    const managed = new GLib.Variant('(a{oa{sa{sv}}})', [{
        [characteristic]: {
            'org.bluez.GattCharacteristic1': {
                UUID: new GLib.Variant('s', '00002a19-0000-1000-8000-00805f9b34fb'),
            },
        },
    }]);
    // BlueZ is on the system bus and cannot be replaced there, so the proxies this code asks
    // for are replaced here, for org.bluez only and for as long as the test runs.
    const counts = { connected: 0, disconnected: 0, startNotify: 0 };
    const real = Gio.DBusProxy.new_for_bus;
    Gio.DBusProxy.new_for_bus = (bus, flags, info, name, path, iface, cancellable) => {
        if (name !== 'org.bluez')
            return real.call(Gio.DBusProxy, bus, flags, info, name, path, iface, cancellable);
        if (iface === 'org.freedesktop.DBus.ObjectManager')
            return Promise.resolve({ call: () => Promise.resolve(managed) });
        return Promise.resolve({
            connect: () => ++counts.connected,
            disconnect: () => ++counts.disconnected,
            call: () => ++counts.startNotify,
        });
    };
    try {
        const scan = new GattBasDbus(device, { updateBatteryProps: () => {} });
        scan.destroy();
        await wait(500);
        const afterEarlyDestroy = { ...counts };

        const whole = new GattBasDbus(device, { updateBatteryProps: () => {} });
        await wait(500);
        const subscribed = counts.connected - afterEarlyDestroy.connected;
        whole.destroy();
        global._gattScan = JSON.stringify({
            handlersLeftAfterDestroyDuringScan: afterEarlyDestroy.connected - afterEarlyDestroy.disconnected,
            notificationsStartedAfterDestroy: afterEarlyDestroy.startNotify,
            subscribedWhenLeftAlone: subscribed,
            handlersLeftAfterNormalDestroy: counts.connected - counts.disconnected -
                (afterEarlyDestroy.connected - afterEarlyDestroy.disconnected),
        });
    } finally {
        Gio.DBusProxy.new_for_bus = real;
    }
})().catch(e => {
    global._gattScan = String(e) + ' ' + e.stack;
});
0
