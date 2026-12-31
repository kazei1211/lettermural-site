# Design of the page
Style: Dither terminal (68), the same as the window of the program, chosen by the owner, 31 December 2026. Palette: its own black, warm white and one red.

- **Job:** show in five seconds what Lettermural does, and let people try it. One main button, Try your own picture, under the picture of the demo, beside Pause: on wide windows at its right border, level with the bottom of the small original.
- **Structure:** one column of 1200 at most. Heading left, text right; the demo over the full width, arranged like the window of the program: picture left, controls right in 304, below 1000 under each other; below it sections with the heading in the left 30 %. No cards. The header stays at the top, on narrow windows only the menu; the item of the part in view is white with the torn red line.
- **Density:** 112 between sections, 72 on phones; 24 to 32 between blocks; rows with 1 px lines.
- **Type:** Consolas, else the fixed-width font of the system. No font is loaded. Body 16, small 14, labels of the icons 13, heading 52, sections 28 in capitals, names of the controls 16. Sizes in rem, limits in em, so the text size of the browser works.
- **Shape:** no round corners, lines 1 px, torn edges only on the main button, stamps and the line under the active choice.
- **Depth:** none on the page. Light and shade exist only inside the pictures and clips.
- **Color:** the ink marks the words desktop and letters in the heading, section headings, names of the controls, the bold start of a row, the main button, stamps (2 on the page), active choice, measured numbers and the small arrow. Errors are amber, with a sentence.
- **Motion:** the opening of the program first (`intro.js`, 2 s; 0.55 s after a reload and for a link to a part of the page); any key, click or scroll ends it. Then the word letters in the heading is typed once, 0.12 s a letter. The logo breathes once when pointed at. After that only the demo moves, 15 pictures a second, with a Pause button. With reduced motion there is no opening, no typing and no breathing. It rests out of view, in a hidden tab, and from the start with reduced motion.
- **Numbers:** only measured ones, with computer, date and what is still open. A new measurement changes the table and the text behind the "i".
- **Demo:** same words as the program for the same things. A press on the picture takes a color only after Pick color. Large changes of the program's converter belong into `engine.js` too.
