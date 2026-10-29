# HTML with answers

One page, one script, no backend: `index.html` holds a two-page English exercise (gaps, one of them with an
alternative answer and one a number with a decimal point, a multiple choice scored per option and a single choice)
inside `<astl-player locale="en" persist>`. `astrolabe.js`, one script tag with every built-in component and look,
compiles it in the browser and grades it there, so the answers are in the page source. Progress is saved in the
browser and restored after a reload. See
[HTML with answers](../../apps/docs/src/content/docs/guides/html-with-answers.md).

To switch to Polish, set `locale="pl"` on `<astl-player>` for the UI and `lang="pl"` on `<astl-doc>` for the content
(then write the exercise in Polish: a Polish document also accepts a decimal comma).

## Open it

The page loads the bundle from `packages/astrolabe/dist/cdn/`, so build it once and serve the repository root over
HTTP (module scripts do not load from `file://`, and the in-browser compiler needs WebCrypto, which browsers offer on
`localhost` and `https:` only):

```bash
pnpm install
pnpm dev:static        # builds the bundles and serves the repository root
```

Then open <http://localhost:4317/examples/static-html/>. (`pnpm dev` starts every example at once.)

## Check it in the terminal

```bash
pnpm astl validate examples/static-html/index.html --locale en
```

With the package installed, that is `astl validate index.html --locale en` (`--locale pl` prints the issues in
Polish).
