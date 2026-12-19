# Argent Lion Rampant

A browser-based designer for coats of arms and flags, with four modes:

| Mode | What it offers |
|---|---|
| **Strict** | Traditional European heraldry: the seven tinctures, eight furs, the ordinaries and subordinaries, nine lines of partition, and charges with a documented heraldic history. The rule of tincture is checked live and a blazon is written as you work. Heraldic traditions (England, Scotland, France, the Empire, Iberia, Poland-Lithuania…) steer the generator. |
| **Fantasy** | Medieval-feeling arms from anywhere in the world: regional beasts, weapons and symbols (kris, katana, lotus, tamga, adinkra, chakana, longship…), natural-dye pigments beside the tinctures, and charges tagged by world region. |
| **Whimsy** | Anything goes: modern objects and symbols, any colour, any shape. |
| **Modern** | National-flag vocabulary: horizontal and vertical bands with free ratios, Nordic crosses, hoist triangles, Y-palls, cantons, fimbriation, and flag emblems (stars, suns, crescents, wheels, maple leaf, taegeuk…) tagged by flag region. |

Features: flag and shield shapes (heater, French, Iberian, Norman kite, lozenge, oval, rectangle with
preset ratios, pennant, swallowtail, burgee, gonfalon, double pennon); field divisions; ordinaries with
lines of partition and fimbriation; charge groups with heraldic auto-arrangement (two and one, between
an ordinary, on an ordinary, in orle, semé…) or free drag placement; counterchanging; live blazon;
rule-of-tincture checking; region-aware random generation; a flag sheet with ZIP export; a simulated
cloth view (three renderers: 2D canvas, WebGL, three.js); SVG, PNG and JPEG export; a printable colouring sheet (PDF line art); undo/redo; autosave; light and dark themes.

## Run it

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run build
```

The build in `dist/` is static and works from any folder (relative base). The included GitHub Actions
workflow publishes it to GitHub Pages on every push to `main`.

## Commons artwork

The geometry and about 100 charges are original drawings in `src/charges/original.js` (MIT). Beasts,
birds, monsters and most detailed objects come from Wikimedia Commons. 154 files are curated in
`tools/commons-sources.json` with licence and author metadata in `tools/commons-meta.json`, but the
SVG files themselves are **not yet in the repository**: Wikimedia rate-limited the original-file host
from the build machine. Fetch them once from your own connection:

```bash
COMMONS_CONTACT="you@example.org" npm run assets:commons
```

```bash
npm run assets:credits
```

The script downloads each file politely (one at a time, honouring `Retry-After`), recolours it into a
template (main tincture, shading, detail tincture, ink), writes `public/charges/commons/*.svg` and
`src/data/commons-manifest.json`, and caches originals in `.cache/`. Commit the generated files so
builds don't depend on Wikimedia. Until then the picker shows how many Commons charges are pending.

The curation was done from file names and categories without seeing the images, so give the results a
visual pass (see `docs/ASSESSMENT.md`, section A.6).

## Heraldicon artwork

165 more charges come from [Heraldicon](https://heraldicon.org/charges/), picked from its most-favourited
public charges with a free licence (CC BY, CC BY-SA or public domain). The list is in
`tools/heraldicon-sources.json`. Heraldicon tags every colour in a charge (primary, outline, armed and
so on), so the script maps colours from those tags instead of guessing:

```bash
npm run assets:heraldicon && npm run assets:credits
```

It writes `public/charges/heraldicon/*.svg`, `src/data/heraldicon-manifest.json` and each charge's
licence, uploader and original source in `tools/heraldicon-meta.json`, and skips any charge whose
licence is no longer free.

Licences: 85 public domain or CC0, 4 CC BY, 65 CC BY-SA (several dual-licensed with GFDL). Credits
travel with exports: SVG metadata, the flag-sheet ZIP, and the Credits dialog. See `CREDITS.md`.

## Project layout

```
src/
  geometry/   shapes, lines of partition, divisions, ordinaries, arrangement engine
  render/     SVG renderer (pure string output), furs, cloth view (cloth/: simulation + renderers)
  charges/    original drawings and the Commons registry
  ui/         editor panels, pickers, flag sheet, export
  blazon.js   blazon / flag description generator
  rules.js    rule of tincture and contrast checks
  random.js   seeded, region-aware generator per mode
  modes.js    what each mode allows
  regions.js  heraldic traditions, world regions, themes and flag regions
tools/        Commons fetch + recolour pipeline, credits writer
test/         vitest unit tests and visual galleries (GALLERY_OUT=dir npm test)
docs/         assessment of authenticity and workflow options
```

## Licence

Code and original artwork: MIT (`LICENSE`). Wikimedia Commons and Heraldicon charges keep their own licences
(`CREDITS.md`). The interface is inspired by [Iron Kings Flags](https://ironkings.co/flags/); no code
or artwork is shared with it.
