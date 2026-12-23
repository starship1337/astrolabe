# HTML with answers

<img src="screenshots/checked.png" alt="Page 1 of the exercise checked: a verdict on every answer, the sentence's two gaps under the Check they share, the multiple choice partly correct under its own" width="560">

One page, one script, no backend: `index.html` holds a two-page English exercise (gaps, one of them with an
alternative answer and one a number with a decimal point, a multiple choice scored per option and a single choice)
inside `<astl-player locale="en" persist>`. `astrolabe.js`, one script tag with every built-in component and look,
compiles it in the browser and grades it there, so the answers are in the page source. Progress is saved in the
browser and restored after a reload.

For homework pages, blogs and quick practice: anywhere it does no harm that a student can find the answers in the
page source. When it does, see [node-server](../node-server/). On the docs site:
[HTML with answers](https://astrolabe.starship.education/guides/html-with-answers/), and the same exercise with a log
of the player's events in [Player examples](https://astrolabe.starship.education/examples/player/).

## Open it

The page loads the bundle from `packages/astrolabe/dist/cdn/`, so build it once and serve the repository root over
HTTP (module scripts do not load from `file://`, and the in-browser compiler needs WebCrypto, which browsers offer on
`localhost` and `https:` only):

```bash
pnpm install
pnpm dev:static        # builds the bundles and serves the repository root
```

Then open <http://localhost:4317/examples/static-html/>. (`pnpm dev` starts every example at once.)

## What to try

- Type `gray` in the first gap: it counts as well as `grey` (`<astl-alt>`).
- Answer, then press each "Check": the two gaps of the first sentence share one, which checks them at once and says
  how they came out ("2 of 2 correct" above), and the multiple choice has its own. Once every question has a verdict, the
  result counts the points of the whole exercise. The picture above has `gray`, `fish`, and Otter and Trout ticked,
  each checked: the multiple choice is "Partly correct", since it gives a point per option (`scoring="per-option"`).
- Reload the page: your answers are back (`persist`), under a line that says when they were saved. Its "Start over"
  clears them for the next student.
- On page 2, type `0,5` and press its "Check": "Not yet", because an English document reads only `0.5`.

## What it uses

- `astrolabe.js` from `@astl/astrolabe` (`dist/cdn/`, also on jsDelivr): every built-in component and look, the
  compiler and a checker that grades in the page.
- `<astl-player>` with `locale` and `persist`, around the exercise in the Astrolabe format: `<astl-doc>`,
  `<astl-page>`, `<astl-gap>` with `<astl-alt>` and `type="number"`, `<astl-choice>` with `multiple` and
  `scoring="per-option"`.
- `astl validate` from `@astl/devkit` ([below](#check-it-in-the-terminal)).

## Files

Everything is in `index.html`: the page, the script tag and the exercise with its answers.

## In Polish

Set `locale="pl"` on `<astl-player>` for the UI and `lang="pl"` on `<astl-doc>` for the content (then write the
exercise in Polish: a Polish document also accepts a decimal comma).

## Check it in the terminal

```bash
pnpm astl validate examples/static-html/index.html --locale en
```

With `@astl/devkit` installed, that is `astl validate index.html --locale en` (`--locale pl` prints the issues in
Polish).
