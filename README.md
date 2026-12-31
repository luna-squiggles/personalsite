# lunamustfa.com

Source code for [lunamustfa.com](https://lunamustfa.com), a static website written in HTML, CSS and JavaScript without a build step. Netlify publishes the repository root on each push to `main`.

## Home page

The home page is an interactive poster composed of four sliding letters. The position of each letter determines the accompanying text, and an animated ink layer is drawn behind and in front of the letters. The implementation is contained in `assets/poster.js`, which is configured through the following constants:

| Constant | Purpose |
|---|---|
| `COLS` | Options for each letter and the action attached to each option |
| `SHEETS` | Content of the pop-up panels: songs, museums, coffee shops and the Cube typeface |
| `INK_SECONDS` | Duration of the ink colour transition |
| `INK_DEPTH` | Proportion of the poster's height over which the transition is spread |
| `WIDE`, `PHONE` | Ink shapes for the wide and phone layouts |

The phone layout applies below a width of 700 pixels or a height of 500 pixels. Animation stops when the page is idle and is disabled for visitors who request reduced motion.

## Portfolio

Requests to `/portfolio` are forwarded to a separately hosted site by `netlify/edge-functions/portfolio.js`. Access control is handled by that site, and no portfolio content is stored in this repository.

## Local preview

    python3 -m http.server 8765

The site is then available at `http://localhost:8765`. The `/portfolio` route depends on a Netlify edge function and is not available through this server.

## Typefaces

The site uses Familjen Grotesk and Big Shoulders, both under the SIL Open Font License, and Cube. Licence texts for the first two are in `assets/licences`.
