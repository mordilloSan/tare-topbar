// Destroys a device manager that has a connected Bluetooth LE device and a connected BudsLink
// device, as the toggle does when one of their settings changes. global._managerDestroy: what
// the manager made while it was being destroyed, which nothing would ever destroy.
(async () => {
    const ext = Main.extensionManager.lookup('tare-topbar@tare-os');
    const base = 'file://' + ext.path + '/src/bluetooth/lib/';
    const { EnhancedDeviceSupportManager } = await import(base + 'enhancedDeviceSupportManager.js');
    const { DeviceTypeGattBas } = await import(base + 'devices/gattBas/gattBasDevices.js');
    const { DeviceTypeBudsLink } = await import(base + 'devices/budslink/companionDevices.js');
    const meter = ext.stateObj._modules.get('bluetooth')._meter;

    // What the manager uses of the toggle. As the toggle's does, a sync ends by asking the
    // manager to bring its devices up to date.
    const toggle = {
        settings: meter.settings,
        extPath: meter.extPath,
        sync: () => manager.updateEnhancedDevicesInstance(),
    };
    const manager = new EnhancedDeviceSupportManager(toggle);
    const connected = type => ({
        type, connected: true, dataHandler: null, deviceIcon: 'audio-headphones',
        enhancedDevice: null, alias: 'Tare test',
    });
    const le = connected(DeviceTypeGattBas);
    manager._deviceMap.set('/org/bluez/hci0/dev_TARE_TEST_LE', le);
    manager._deviceMap.set('/org/bluez/hci0/dev_TARE_TEST_BUDS', connected(DeviceTypeBudsLink));
    manager.updateEnhancedDevicesInstance();
    const madeWhileAlive = Boolean(le.enhancedDevice) && Boolean(manager._dbusClient);

    // What each device still has when the manager lets go of it.
    const left = [];
    const drop = manager._deviceMap.delete.bind(manager._deviceMap);
    manager._deviceMap.delete = path => {
        left.push(manager._deviceMap.get(path)?.enhancedDevice);
        return drop(path);
    };
    manager.destroy();

    const devices = left.filter(Boolean);
    global._managerDestroy = JSON.stringify({
        madeWhileAlive,
        devicesMadeWhileDestroyed: devices.length,
        clientMadeWhileDestroyed: Boolean(manager._dbusClient),
    });
    devices.forEach(device => device.destroy());
    manager._dbusClient?.destroy();
})().catch(e => {
    global._managerDestroy = String(e) + ' ' + e.stack;
});
0
