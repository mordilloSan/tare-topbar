// Makes and destroys 10 GATT battery devices. global._gattRefs: weak references to them;
// global._gattDone: how many D-Bus helpers were not shut down.
(async () => {
    const ext = Main.extensionManager.lookup('tare-topbar@tare-os');
    const base = 'file://' + ext.path + '/src/bluetooth/lib/';
    const { GattBasDevices } = await import(base + 'devices/gattBas/gattBasDevices.js');
    const settings = ext.stateObj._modules.get('bluetooth')._meter.settings;
    const refs = [];
    let callbacksLeft = 0;
    for (let i = 0; i < 10; i++) {
        const device = new GattBasDevices(settings, '/org/bluez/hci0/dev_TARE_TEST_' + i,
            'audio-headphones', () => {});
        device._startGattBasDbus();
        device.updateBatteryProps({ battery1Level: 50 });
        const dbus = device._gattBasDbus;
        refs.push(new WeakRef(device));
        device.destroy();
        callbacksLeft += Object.keys(dbus._callbacks).length;
    }
    global._gattRefs = refs;
    global._gattDone = 'made and destroyed ' + refs.length + ', D-Bus helpers not shut down: ' + callbacksLeft;
})().catch(e => {
    global._gattDone = String(e) + ' ' + e.stack;
});
0
