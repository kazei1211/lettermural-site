# Lettermural, the web page
Static page for [Lettermural](https://lettermural.phamnguyen.dev/), a live wallpaper program for Windows. No build step, no dependencies: the files in this folder are the site.

- `engine.js`: pictures to characters, ported from the converter of the program
- `clips/`: the three clips of the demo, cut from royalty-free stock videos: 15 pictures a second, 540 high, no sound, the end fades into the beginning
- `intro.js`: the opening and the breathing logo, ported from `src/tiles.rs` of the program
- `demo.js`: controls, own files, playing. Files are read in the browser and never sent anywhere
- `DESIGN.md`: the rules for the look

Look at it: `node test/serve.js`, then http://localhost:4173

Test (Windows, uses Edge): `node test/check.js <scratch folder> <part>` with the parts `sizes`, `use` (add the path of an MP4), `looks`, `intro`, `safari` (its rules for videos copied in Edge, not Safari itself) and `speed`. `speed` runs alone. `node test/share.js <scratch folder>` makes `share.png` again.

License: GPL-3.0-only, except `clips/`, `app.png` and `share.png`: they show stock videos that keep the terms of their source.
