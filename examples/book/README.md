# Book

![The water cycle book at 1600 px wide: pages 1 and 2 side by side, the switch "Two pages" and "One page" above them](screenshots/two-pages.png)

A document of kind `book` (`<astl-doc lang="en" kind="book">`), five pages in HTML with answers. When each page of a
spread gets at least 37.5rem (from about 1334 px of player at 100% text), it shows two pages side by side (1-2, 3-4, 5),
each as wide as an exercise's at most, and "Next" turns to the next two; narrower, one page at a time, as an exercise.
While two pages fit, the reader can switch to one page and back; an exercise of several pages offers the same switch,
starting with one page. Checking and scoring are as in any exercise.

For longer reading with questions along the way, such as a chapter or a lesson, laid out like an open book on a wide
screen. `kind` sets how a document starts, never how it grades, so the same book runs in practice or in test mode.
On the docs site: [Two pages or one](https://astrolabe.starship.education/reference/player/#two-pages-or-one) in the player reference.

## Open it

```bash
pnpm install
pnpm dev:static        # builds the bundles and serves the repository root
```

Then open <http://localhost:4317/examples/book/>. (`pnpm dev` starts every example at once.)

## What to try

- Press "Next": pages 3 and 4 ("Pages 3-4 of 5").
- Press "One page" above the card: one page at a time, and "Two pages" brings the spread back.
- Make the window narrower (1280 px is too narrow for two pages): one page at a time ("Page 3 of 5"). On a phone:

<img src="screenshots/one-page-phone.png" alt="The same book on a 390 px wide phone: page 1 of 5 on its own" width="300">

## What it uses

`astrolabe.js` from `@astl/astrolabe` (`dist/cdn/`), as in [static-html](../static-html/), and `<astl-doc kind="book">`
with one `<astl-page label="...">` per page.

## Files

Everything is in `index.html`: the page, the script tag and the book with its answers.
