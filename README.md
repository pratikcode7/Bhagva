# Bhagva

A one-page interactive website about Chhatrapati Shivaji Maharaj.

Open `index.html` in a browser. It is one file with the images, music, styles and code inside. Only the fonts load from the internet.

## Change something

1. Edit the files in `src/`.
2. Run `node build.mjs`. This writes a new `index.html`.

| To replace | Edit |
| --- | --- |
| Home page portrait | `src/assets/portrait.webp` (background removed) |
| Rider on the horse | `src/assets/horse.webp` (background removed) |
| Dark profile in the intro | `src/assets/dark.webp` (black background) |
| Sword in the intro | `src/assets/sword.webp` (handle at the top, background removed) |
| Face on the 3D figure | `src/assets/face.webp` |
| 3D figure | `sculpt.mjs`, then see below |
| Intro music | `src/assets/intro.mp3` |
| Closing quote | `data-replace="closing-quote"` in `src/index.html` |
| Image and music credits | `data-replace="credits"` in `src/index.html` |

## Change the 3D figure

1. Run `npm i --no-save meshoptimizer` once.
2. Edit `sculpt.mjs`, then run `node sculpt.mjs`. This writes `src/assets/figure.bin`.
3. Run `node build.mjs`.

The scene around the figure is in `src/js/spine.js`.

Please check that you have permission to use the images and music before you publish the site.
