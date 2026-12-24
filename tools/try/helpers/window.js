import Gtk from 'gi://Gtk?version=4.0';

const app = new Gtk.Application({ application_id: 'org.tare.TryWindow' });
app.connect('activate', () => {
    const window = new Gtk.ApplicationWindow({
        application: app, title: 'tare-try-window', default_width: 400, default_height: 300,
    });
    window.present();
});
app.run([]);
