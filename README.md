# Lettermural, the web page
Static page for [Lettermural](https://lettermural.phamnguyen.dev/), a live wallpaper program for Windows. No build step, no dependencies: the files in this folder are the site.

- `engine.js`: pictures to characters, ported from the converter of the program
- `scenes.js`: the three moving pictures of the demo, drawn by code
- `demo.js`: controls, own files, playing. Files are read in the browser and never sent anywhere
- `DESIGN.md`: the rules for the look

Look at it: `node test/serve.js`, then http://localhost:4173

Test (Windows, uses Edge): `node test/check.js <scratch folder> <part>` with the parts `sizes`, `use` (add the path of an MP4), `looks` and `speed`. `speed` runs alone. `node test/share.js <scratch folder>` makes `share.png` again.

License: GPL-3.0-only
