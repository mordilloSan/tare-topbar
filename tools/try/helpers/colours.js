// Prints the main colour of the top row of a screenshot, in the form the transparency part
// keeps what it read: for the first range given, which is the monitor with the bar, and for
// each of the others, which are the groups of items.
//   gjs -m colours.js <picture.png> '[[x, width], ...]' <width of the screen> <repository>
// The ranges and the width are in the shell's own units. On a scaled screen the picture has
// more pixels than that.
import GdkPixbuf from 'gi://GdkPixbuf';
import GLib from 'gi://GLib';

const [png, rangesJson, screenWidth, repo] = ARGV;
const { dominantColor } = await import(GLib.filename_to_uri(`${repo}/src/transparency/PanelStyle.js`, null));
const screen = GdkPixbuf.Pixbuf.new_from_file(png);
const scale = screen.get_width() / Number(screenWidth);
// Row 1 and not row 0: it is the row the transparency part reads.
const row = screen.new_subpixbuf(0, Math.round(scale), screen.get_width(), 1).copy();
const picture = {
    pixels: row.get_pixels(), width: row.get_width(), height: 1,
    rowstride: row.get_rowstride(), channels: row.get_n_channels(),
};
const [bar, ...groups] = JSON.parse(rangesJson).map(([x, width]) => dominantColor(picture, x * scale, (x + width) * scale));
// Twice, because shell_eval prints a string as JSON.
print(JSON.stringify(JSON.stringify({ bar, groups })));
