// Runs the BudsLink client against helpers/budslink-service.js. global._buds: what happened;
// global._budsRemoved and global._budsDestroyed: weak references to the devices.
(async () => {
    const { Gio, GLib } = imports.gi;
    const ext = Main.extensionManager.lookup('tare-topbar@tare-os');
    const { DbusClient } = await import('file://' + ext.path + '/src/bluetooth/lib/dbusClient.js');
    const wait = ms => new Promise(resolve => GLib.timeout_add(0, ms, () => {
        resolve();
        return false;
    }));
    // What the device manager does with the client's signals: keep a device, let it go.
    const follow = client => {
        const devices = new Map();
        client.connect('device-added', (_, path, device) => devices.set(path, device));
        client.connect('device-removed', (_, path) => devices.delete(path));
        return devices;
    };

    const first = new DbusClient();
    const firstDevices = follow(first);
    await wait(1500);
    const added = firstDevices.size;
    const removedRefs = [...firstDevices.values()].map(d => new WeakRef(d));
    await new Promise((resolve, reject) => Gio.DBus.session.call('io.github.maniacx.BudsLink',
        '/io/github/maniacx/BudsLink', 'io.github.maniacx.BudsLink.Test', 'RemoveAll', null, null,
        Gio.DBusCallFlags.NONE, -1, null, (c, r) => {
            try {
                resolve(c.call_finish(r));
            } catch (e) {
                reject(e);
            }
        }));
    await wait(500);
    const keptAfterRemoval = firstDevices.size;
    first.holdService();
    first.destroy();
    await wait(500);
    const heartbeatAfterDestroy = Boolean(first._heartbeatId);
    if (first._heartbeatId)
        GLib.source_remove(first._heartbeatId);

    const second = new DbusClient();
    const secondDevices = follow(second);
    await wait(1500);
    const addedAgain = secondDevices.size;
    const destroyedRefs = [...secondDevices.values()].map(d => new WeakRef(d));
    second.destroy();
    secondDevices.clear();

    global._budsRemoved = removedRefs;
    global._budsDestroyed = destroyedRefs;
    global._buds = JSON.stringify({ added, keptAfterRemoval, heartbeatAfterDestroy, addedAgain });
})().catch(e => {
    global._buds = String(e) + ' ' + e.stack;
});
0
