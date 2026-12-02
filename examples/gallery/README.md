# Gallery

![The gallery at 1280 px wide with one dataset, categorise-animals, in each of its states side by side](screenshots/categorise.png)

Every dataset (`packages/components/src/*/fixtures/`) in every state (pristine, answered, checked, solution,
disabled), with theme, locale and width switches. Used for visual review. The datasets keep their own content
languages; the player UI is English by default. To switch it to Polish, pick `pl` in the UI locale menu (or open
`?locale=pl`); `pnpm screenshots --locale pl` does the same for the screenshots.

For contributors: after a change to a component, a look or the tokens, look at the states here, then run
`pnpm check:visual`. The gallery is a review tool, not an integration to copy. On the docs site, every component has a
page with a live example ([Components](https://astrolabe.starship.education/reference/components/)).

## Run it

```bash
pnpm dev:gallery       # http://localhost:5299
pnpm screenshots       # every dataset x state x theme at 1280 and 390 px into examples/gallery/shots/
pnpm screenshots --fixture gap-basic --themes hc --widths 390   # a subset
pnpm screenshots --template playful --out /tmp/playful   # every player with a built-in style template as default
```

The datasets name their pictures, audio and video on `https://assets.astrolabe.test/` (`FIXTURE_ASSETS`), an address
that never resolves; the gallery plays them from the dataset folders through its own server instead (`src/main.ts`),
in `pnpm dev:gallery`, `pnpm screenshots` and `pnpm check:visual` alike.

## What to try

- Open `?fixture=categorise-animals` for one dataset, as in the picture above.
- Open `?fixture=video-largest` or `?fixture=audio-basic`: the video, its poster and captions, and the audio play from
  the dataset folders.
- Switch the theme to dark or high contrast, the UI locale, the width and the style template from the controls; each
  sets its query parameter, so the address can be shared.

The Style template menu (or `?template=notebook`) gives every player a built-in template as its default; fixtures
whose documents name their own keep theirs. Headings list the variants and templates each fixture uses.

## What it uses

The workspace packages themselves, not `@astl/astrolabe`: `definePlayer` from `@astl/player`, `builtInElements` and
the datasets from `@astl/components`, `localChecker` from `@astl/engine`, the policies from `@astl/core`, and
`builtInStyleTemplates`, `THEMES` and `tokensCss` from `@astl/tokens`.

## Files

| File | What it does |
|---|---|
| `index.html`, `src/main.ts`, `src/gallery.css` | the page: every dataset in every state, and the controls |
| `gallery-page.mjs` | the gallery in headless Chromium for the two scripts below, on its own Vite server |
| `shoot.mjs` | `pnpm screenshots`: one PNG per figure and a contact sheet per dataset and width |
| `check-visual.mjs`, `visual-rules.js`, `check-visual-allow.mjs` | `pnpm check:visual`: the script, the rules it runs in the page and the accepted exceptions |
