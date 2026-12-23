# lunamustfa.com

Plain HTML, CSS and JS. Netlify publishes the repo root on every push to `main`.

## The poster

The home page is a poster: four letters that slide, sentences that change with them, and ink that moves behind and in front.

- `assets/poster.js` does all of it. `COLS` at the top holds the choices for each letter and what clicking them does; `SHEETS` holds the popups (songs, museums, coffee shops, Cube). To add a place to a map or a song to the list, add a row.
- `INK_SECONDS` and `INK_DEPTH` set how slowly and how softly the ink changes colour.
- `WIDE` and `PHONE` are the ink shapes for each layout. Below 700px wide, or 500px tall, the page uses the phone layout.
- Nothing runs while the page is still, and people who ask for reduced motion get none.

Preview with `python3 -m http.server 8765`. Fonts are Familjen Grotesk and Big Shoulders (both OFL, licences in `assets/licences`) and Cube.

## Portfolio

`lunamustfa.com/portfolio` shows the portfolio from its own site, password page included (`netlify/edge-functions/portfolio.js`). Nothing from it is kept in this repo, which is public.
