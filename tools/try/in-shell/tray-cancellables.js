// Counts the cancellables of the tray that are tied to a longer-lived one. One is made for each
// thing the tray waits for, and one that is done has to let go, or it stays until the item
// leaves the tray. global._trayTied(): how many more are tied now than when this ran.
(async () => {
    const ext = Main.extensionManager.lookup('tare-topbar@tare-os');
    const { CancellableChild } = await import('file://' + ext.path + '/src/tray/util.js');
    const proto = CancellableChild.prototype;
    const tie = proto._connectToParent;
    const untie = proto._disconnectFromParent;
    let tied = 0;
    proto._connectToParent = function () {
        tie.call(this);
        if (this._connectId) tied++;
    };
    proto._disconnectFromParent = function () {
        const was = Boolean(this._connectId);
        untie.call(this);
        if (was && !this._connectId) tied--;
    };
    global._trayTied = () => tied;
})().catch(e => {
    global._trayTied = () => String(e) + ' ' + e.stack;
});
0
