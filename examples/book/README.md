# Book

A document of kind `book` (`<astl-doc lang="en" kind="book">`), five pages in HTML with answers. When the player is at
least 56rem wide it shows two pages side by side (1-2, 3-4, 5) and "Next" turns to the next two; narrower, one page at
a time. Checking and scoring are as in any exercise.

```bash
pnpm install
pnpm dev:static        # builds the bundles and serves the repository root
```

Then open <http://localhost:4317/examples/book/>. (`pnpm dev` starts every example at once.)
