// Compares the BlueZ proxies the device manager keeps with fresh ones. global._dbus: the result.
(async () => {
    const ext = Main.extensionManager.lookup('tare-topbar@tare-os');
    const base = 'file://' + ext.path + '/src/bluetooth/lib/';
    const { getBluezDeviceProxy } = await import(base + 'bluezDeviceProxy.js');
    const { isGattBas } = await import(base + 'devices/gattBas/gattBasDevices.js');
    const { isGfps } = await import(base + 'devices/budslink/gfpsDevice.js');
    const { isBudsLink } = await import(base + 'devices/budslink/companionDevices.js');
    const meter = ext.stateObj._modules.get('bluetooth')._meter;
    const manager = meter.enhancedDeviceManager;
    const devices = meter._bluetoothToggle._getSortedDevices();
    const view = p => JSON.stringify([p.UUIDs, p.Modalias, p.Name, isGattBas(p), isGfps(p), isBudsLink(p)]);
    let same = 0;
    for (const device of devices) {
        const path = device.get_object_path();
        const kept = manager._bluezProxy(path);
        if (kept.ready && view(kept.proxy) === view(getBluezDeviceProxy(path))) same++;
    }
    const sorted = devices.map(d => d.get_object_path()).filter(p => meter._deviceItems.has(p));

    let syncs = 0;
    const original = meter.sync.bind(meter);
    meter.sync = () => {
        syncs++;
        original();
    };
    const fake = '/org/bluez/hci0/dev_TARE_TEST';
    const knownAtOnce = manager.isDeviceKnown(fake);
    await new Promise(resolve => imports.gi.GLib.timeout_add(0, 500, () => {
        resolve();
        return false;
    }));
    delete meter.sync;
    // The same on a machine with any number of paired devices, none included.
    global._dbus = JSON.stringify({
        keptProxiesMatchFreshOnes: same === devices.length,
        anItemForEachDevice: meter._deviceItems.size === devices.length,
        itemsInSortedOrder: JSON.stringify(sorted) === JSON.stringify([...meter._deviceItems.keys()]),
        newDeviceKnownAtOnce: knownAtOnce,
        newDeviceKnownLater: manager.isDeviceKnown(fake),
        syncAskedForIt: syncs > 0,
        oneProxyForEachDevice: manager._bluezProxies.size === devices.length + 1,
    });
})().catch(e => {
    global._dbus = String(e) + ' ' + e.stack;
});
0
