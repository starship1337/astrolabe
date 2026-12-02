# Book

![The water cycle book at 1280 px wide: pages 1 and 2 side by side](screenshots/two-pages.png)

A document of kind `book` (`<astl-doc lang="en" kind="book">`), five pages in HTML with answers. When the player is at
least 56rem wide it shows two pages side by side (1-2, 3-4, 5) and "Next" turns to the next two; narrower, one page at
a time. Checking and scoring are as in any exercise.

For longer reading with questions along the way, such as a chapter or a lesson, laid out like an open book on a wide
screen. `kind` changes how a document shows, never how it grades, so the same book runs in practice or in test mode.
On the docs site: [Books](https://astrolabe.starship.education/reference/player/#books) in the player reference.

## Open it

```bash
pnpm install
pnpm dev:static        # builds the bundles and serves the repository root
```

Then open <http://localhost:4317/examples/book/>. (`pnpm dev` starts every example at once.)

## What to try

- Press "Next": pages 3 and 4 ("Pages 3-4 of 5").
- Make the window narrower than 56rem: one page at a time ("Page 3 of 5"). On a phone:

<img src="screenshots/one-page-phone.png" alt="The same book on a 390 px wide phone: page 1 of 5 on its own" width="300">

## What it uses

`astrolabe.js` from `@astl/astrolabe` (`dist/cdn/`), as in [static-html](../static-html/), and `<astl-doc kind="book">`
with one `<astl-page label="...">` per page.

## Files

Everything is in `index.html`: the page, the script tag and the book with its answers.
