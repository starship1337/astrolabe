# HTML with answers

One page, one script, no backend: `index.html` holds a two-page Polish exercise (gaps, one of them a number with a
decimal comma, a multiple choice scored per option and a single choice) inside `<astl-player locale="pl" persist>`.
`astrolabe.js` compiles it in the browser and grades it there, so the answers are in the page source. Progress is
saved in the browser and restored after a reload. See [HTML with answers](../../docs/guides/html-with-answers.md).

## Open it

The page loads the bundles from `packages/cdn/dist`, so build them once and serve the repository root over HTTP (module
scripts do not load from `file://`, and the in-browser compiler needs WebCrypto, which browsers offer on `localhost`
and `https:` only):

```bash
corepack pnpm install
corepack pnpm build:examples
python3 -m http.server 8000      # or any static server, run from the repository root
```

Then open <http://localhost:8000/examples/static-html/>.

## Check it in the terminal

```bash
node packages/devkit/dist/cli.js validate examples/static-html/index.html --locale pl
```

With the package installed, that is `astl validate index.html --locale pl`.
