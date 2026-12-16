# lunamustfa.com

Plain HTML, CSS and JS. Netlify publishes the repo root on every push to `main`.

## Embroidery

Everything sewn on the page is drawn in the browser, once per visit, stitch by stitch. Nothing keeps running afterwards.

- `thread.js` draws the thread. It builds a height map of every stitch (strands, twist, stray fibres) and lights it with WebGL 2: sheen that follows the thread's direction, and dark crevices between threads.
- `embroidery.js` holds the motifs, each a small function under `MOTIFS`, and the thread colours. `FLOSS` is how thick the thread is.
- `stitches.js` scatters the motifs, sews the border round the photo, stitches the words over the real text (which stays underneath, see-through, for links, search and screen readers) and unpicks things when clicked. To add a motif, write it in `embroidery.js` and add its name to `BIG` or `SMALL`.

Without WebGL 2 the page falls back to plain type on cloth. People who ask their device for more contrast get plain type too. Anything in an `.emoji` span isn't stitched: wrap any new emoji in the paragraph in one.

## Cloth and paper

`texture/bake.py` makes the weave (`cloth.webp`) and the creased paper over the photo (`paper.webp`); how to run it is at the top of the file. The paper comes from [Texturelabs](https://texturelabs.org) Paper 289. Its terms allow use on a website but not sharing the original file, so don't commit the original here. How strongly the creases show is the `opacity` of `.photo::after` in `style.css`.

To adjust how strongly each cloth layer shows, preview locally and add `?tune`:

```sh
python3 -m http.server 8765
# then open http://localhost:8765/?tune
```

Changes show live and stick in that browser. To make them real, copy them from "Copy settings" into `style.css`, and update `DEFAULTS` at the top of `tune.js` to match.

## Portfolio

`lunamustfa.com/portfolio` shows the portfolio from its own site, password page included (`netlify/edge-functions/portfolio.js`). Nothing from it is kept in this repo, which is public.
