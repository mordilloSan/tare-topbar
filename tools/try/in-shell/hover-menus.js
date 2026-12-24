// Makes and destroys 20 hover menus. global._hoverRefs: weak references to them.
(async () => {
    const ext = Main.extensionManager.lookup('tare-topbar@tare-os');
    const base = 'file://' + ext.path + '/src/bluetooth/lib/';
    const { OnHoverMenu } = await import(base + 'widgets/onHoverMenu.js');
    const data = await import(base + 'dataHandler.js');
    const meter = ext.stateObj._modules.get('bluetooth')._meter;
    const box = new imports.gi.St.BoxLayout({ reactive: true });
    Main.uiGroup.add_child(box);
    const refs = [];
    for (let i = 0; i < 20; i++) {
        const handler = new data.DataHandler(data.createConfig(), data.createProperties());
        const hover = new OnHoverMenu(box, meter.settings, meter.gIcon, '/org/bluez/hci0/dev_' + i,
            'Test', meter.widgetInfo, handler);
        refs.push(new WeakRef(hover));
        hover.destroy();
    }
    global._hoverRefs = refs;
    global._hoverDone = 'made and destroyed ' + refs.length;
})().catch(e => {
    global._hoverDone = String(e) + ' ' + e.stack;
});
0
