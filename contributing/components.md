# Building components

How a built-in component (`packages/components/src/<type>/`) and the elements of the player and the editor are built
and how they must look. The rules in [AGENTS.md](../AGENTS.md) (packages, boundaries, conventions) apply first. A
component of your own outside this repository follows the docs guide
[Write a component](../apps/docs/src/content/docs/guides/custom-component.mdx) instead.

## Before you write code

- Read the contracts in `@astl/core` (`manifest.ts`, `definition.ts`, `player.ts`, `authoring.ts`) and the type
  closest to yours: copy its structure, not its code.
- Look for a shared helper first, and reuse it: `block-styles.ts`, `inline-styles.ts`, `chip-styles.ts`,
  `option-styles.ts`, `math-styles.ts`, `picture-view.ts`, `inline-field.ts` and `width-watch.ts` in
  `packages/components/src`, and `@astl/player/interaction` (`PickAndPlace`, `RovingFocus`, `arrowDelta`) for anything
  that moves or keeps a roving tab stop. An element that repeats a focus ring, a verdict box or a control reset is a
  bug, even with green tests.
- Add the datasets before the tests and the tests before the code ([testing.md](testing.md)).

## The folder

| File | Contents |
|---|---|
| `manifest.ts` | the ComponentManifest: the only per-type schema |
| `definition.ts` | ComponentDefinition (engine side): validate, slots, toView |
| `element.ts` | the custom element (player side), implements PlayerElementApi |
| `editor.ts` | EditorDescriptor: label, icon, template, inspector fields (data only) |
| `messages/ui/<locale>.json` | the student strings (ICU MessageFormat 1): every `ui.*` key and nothing else |
| `messages/<locale>.json` | the authoring strings: issue codes, `editor.*` and `template.*` keys |
| `messages/menu/<locale>.json` | the insert menus' one-line descriptions: `editor.description` and each starter's |
| `ui-messages.ts` | `<type>UiMessages`: the student strings as `MessageCatalog[]`, for `element.ts` only |
| `messages.ts` | `<type>Messages`: every string but the menu lines, one catalog per locale, for `definition.ts` and `editor.ts` |
| `menu-messages.ts` | `<type>MenuMessages`: the menu lines, which editors load when a menu first opens (`menuMessages`) |
| `fixtures/<type>-<case>/` | `source.html`, `view.html`, `key.json`, `meta.json`, `issues.json`, `grading.json` |
| `testing/driver.ts` | `driver`: the fixture matrix driver (`ComponentDriver`, see `src/testing/driver.ts`) |
| `testing/e2e.ts` | `driver`: the end-to-end driver (`E2eDriver`, see `src/testing/e2e.ts`) |

Students never see an issue, an inspector label or a starter, so the element's chunk carries only `ui.*` strings.
`element.ts` imports `ui-messages.ts`, never `messages.ts`: bundlers split by module, not by export, so one module with
both sets would put the authoring strings into the element's chunk (`check-bundles.mjs` fails on that). A translator
translates the three files of a locale. `components/src/elements.browser.test.ts` checks the split; the editor's first
load goes without the menu lines (`check-bundles.mjs` fails on them too).

A new type changes zero files outside its folder, plus one line in each built-in list
(`packages/components/src/{definitions,elements,editors,manifests,menu-messages}.ts`). Run `pnpm fix` after it: the
README's components table and `llms.txt` are written from the manifests.

## The manifest is the documentation

The manifest drives sanitising, validation, the view, the player, the editor, the generated reference on the docs site
and `llms.txt`, so editors and agents learn a component from it:

- A doc comment (`/** ... */`) on the manifest's `export const`, on every attribute and on every child: the reference
  page shows them (`apps/docs/scripts/generate-reference.mjs` reads them).
- `a11y`: the ARIA pattern and the keys that operate it. `cssParts`: the parts a host may style, which are public API:
  renaming or removing one is a breaking change.
- `variants` change presentation only, never grading: every variant of a source grades the same.
- `graded`, `slotKinds` and an `ungraded` boolean attribute say what is scored. An ungraded element of a graded type
  (a choice's `opinion`) shows no verdict, gives no points, no Check and no help. An ungraded type with a slot takes a
  rubric: where its context has a `model` the element shows the answer alone, under that name, and an answer made in a
  window of its own has `openWindow()`, for the author's model answer.
- The editor descriptor's template and starters are what an author inserts: a starter inserts a whole exercise that
  validates without issues and plays in the preview (`starters.browser.test.ts`).

## How components look

- **Tokens only.** Colours, sizes and fonts come from `--astl-*` tokens (`packages/tokens`); no raw colour outside
  `tokens`. Every element works in the light, dark and high contrast themes, in forced colours and with
  `prefers-reduced-motion`.
- **Words on a fill.** Forced colours (Windows contrast themes) paint the page's colour behind every word, so a label in
  the page's colour on a fill (`--astl-on-accent`, `--astl-surface`) shows as an empty box. The fill's rule sets
  `forced-color-adjust: none`; a fill that may hold what an author coloured gives way to `Canvas` and `CanvasText` there.
- **Shared looks first.** A built-in element lists the shared CSS of its kind last in `static styles`: `blockStyles`
  (`block-styles.ts`) or `inlineStyles` (`inline-styles.ts`). A box takes `astl-box` (its border shows `data-verdict`)
  and `astl-ring` (it draws the focus ring of its control). Own rules never restate shared ones; refine one only with
  a more specific selector.
- **Verdicts never by colour alone**: an icon, a word and a border style. Dashed, dotted and double borders are the
  verdicts' language (`expectVerdictBordersOnly` in `packages/player/src/testing/invariants.ts` runs on every
  fixture): no content box in a component, a fixture or an example uses them.
- **Groups** take `--astl-palette-<n>` and `--astl-palette-<n>-soft` in slot order (`PALETTE` in `@astl/tokens`):
  never red or green, and never colour alone (a label or a pattern too).
- **Sizes.** Targets at least 44 px; a target inside running text (a gap, a marked word) at least 24 px, the WCAG
  2.5.8 inline exception. Visible text at least 14 px and text entries at least 24 px tall (the matrix's invariants,
  `packages/player/src/testing/invariants.ts`). A round control is sized in both dimensions from one expression
  (`max(var(--astl-target-min), calc(1lh + 2 * padding-block + 2 * border))`), or it turns oval with larger text:
  check it at a 200% root font size, not only at a zoom, which scales evenly and hides it.
- **Focus** is always visible. Around an inline atom in running text (a chip), show selection and focus inside the box
  (a fill and an inset outline): an outside ring covers the words beside it. The ring of a control at the edge of a box
  that clips (`overflow`) goes inside too, or it is cut off: `stops` in `packages/components/src/testing/ring.ts` goes
  through an element with Tab and says what is not seen of each ring. A picked box in high contrast needs a cue that is
  not colour (an inset ring).
- **Narrow screens.** Nothing overflows at 320 px. Our own labels wrap with `overflow-wrap: break-word` and keep their
  natural width beside a control (no `min-inline-size: 0` on a cell under its label). A region that scrolls sideways
  shows a visible cue (an edge fade) on the side with more to see.
- **Native controls first**, with their roles and keyboard. Every pointer action has a keyboard way, and touch works
  without a mouse's hover.
- **Nothing moves under a press.** What a pointer presses stays where it is until the release: a page that scrolls, or a
  part that comes or goes, on `pointerdown` or on the focus a press brings takes it from under the pointer, and it gets
  no click. Scroll to what a key reaches.
- **A finger's moves.** What a finger draws on or drags by has `touch-action: none`, and also takes the `touchmove`
  events: `ownTouch`, or the `touchmove` of `PickAndPlace` where a tap is heard as a click (`@astl/player/interaction`).
  Without that, Chromium on a touch screen takes a quick swipe for a scroll and spends the next tap on stopping it.
  Once locked, it has neither: the page scrolls from it.
- **Pictures** take a required `alt` (`alt=""` for decoration).
- **Looks and variants.** The built-in looks (`playful`, `notebook`) and a host's style templates are token and
  `::part()` overrides, off in high contrast and forced colours. A host changes how a component looks through tokens,
  parts and attributes, never through its internals: when a host needs something no knob offers, add the knob.

## CSS rules

- Logical properties only (`margin-inline-start`, never `margin-left`).
- Never write inline styles through `styleMap` or a `style=` binding: lit-html writes its first render as a `style`
  attribute, which a strict CSP (`style-src-attr`) blocks. Set them through CSSOM (`style.setProperty` in a directive
  or `updated()`). Unit and matrix tests never run under a CSP: run `e2e/csp.spec.ts` for every styled element.
- Notes on CSS rules go in JS comments between `css` parts: inside a `css` literal they ship to every student
  (`scripts/check-logical-css.mjs` fails on them).
- A selector that only places things uses `:where()`: `:is()` takes the weight of its most specific argument and
  outweighs the rules it was meant to sit under.
- Keep `animation-timeline` out of the rule that holds the `animation` shorthand (the minifier folds it in, and
  Chromium drops it), and never let a scroll-driven animation end on a value that must vanish when nothing scrolls.
- Forced colours drop gradient backgrounds: draw a line as an edge (a border, or a positioned `::before` with one).
- No fallbacks for Baseline features.
- Check CSS in the production build (`pnpm build`, e2e): the minifier changes it.

## Layout and measuring

- Decide a layout in `willUpdate` from the element's width, never by a flip after paint. Elements first render on a
  hidden page with width 0, and in a player the canvas is `display: none` until it is ready: fit from 0 to something
  safe and fit again when the size is known.
- Never put `container-type` on a box whose width may come from its content (a component's host, a fieldset, the
  player's canvas): in a float, an inline-block, a flex row or an auto grid column it takes 0 width. Nor on a picture
  box with absolutely positioned markers. Measure instead: a `ResizeObserver` on a 0-height mark across the element
  (`WidthWatch`), with the change applied in the next frame.
- Never change an observed element's layout inside its own `ResizeObserver` callback: Chromium reports "ResizeObserver
  loop completed with undelivered notifications" on `window`, which hosts' error monitoring catches. Observe a box
  that neither this fit nor another observer's resizes; where there is none (a timeline fits the height of its own
  box), a 0-height mark in it follows its width.
- Compare a laid-out text width with a box in fractions (`getBoundingClientRect()`, less borders and paddings), never
  with `clientWidth` (rounded), and let the doubt go the safe way. Measure again on `document.fonts` `loadingdone`: a
  host's web font arriving late moves words without resizing boxes.
- A layout that needs a measurement measures in `updated()` the first time its parts are laid out, requests an update
  there and overrides `getUpdateComplete` to await it, so tests and the player's ready event get the settled layout.
- A source copy of an element inside `<astl-player>` stays inert (`AstlElement`'s `connectedCallback` returns before
  Lit's): code that an observer or a timer runs reads `this.shadowRoot?.`, never `this.renderRoot`.
- When a re-render replaces the focused control, give the focus back to its successor (by its data id). A button that
  its own press disables hands the focus on to the group's next enabled control.

## Lit

- No decorators: `static properties` and `declare` fields, defaults set in the constructor (class fields would shadow
  Lit's reactive accessors).
- White space between a tag and its `${...}` is a text node, so `:empty` no longer matches: write `>${...}</tag>` when
  CSS keys on `:empty`.
- A nested template inside `<svg>` is `svg`, not `html`: an `html` `<circle>` is an unknown HTML element that tests
  find and nothing draws.
- A button whose name comes from several boxes of content gets stray spaces in its accessible name: give it the whole
  name as `aria-label`, its visible text first.
- A data hook names one thing in its element (`button[data-add]`): never put the same hook on a nested control too.

## Strings and answers

- No UI text in code: ICU MessageFormat 1 with semantic keys, English and Polish complete, plural messages with every
  category of their locale (Polish: one, few, many, other). Issues are codes with params, never sentences in code.
- A view never holds answers, a source id or a value made from one (an unkeyed hash of a short id is a dictionary
  lookup away from it): a number per element that a view needs comes from the compile's HMAC digests, as opaque ids
  do. Hints, explanations and feedback are key-side data. `findLeaks` and `leakProbe` prove it in tests.

## Bundle size and lazy loading

- Elements are lazy, one `import()` each, and the player's path holds no answer logic: the hard rules in
  [AGENTS.md](../AGENTS.md#packages-and-the-dependency-rule), checked by `scripts/check-boundaries.mjs`.
- A new module in `packages/tokens/src`, in `core` or in `player` (outside the folders the umbrella's `RUNTIME` group
  leaves out in `packages/astrolabe/vite.config.ts`) lands in the player's first load, whoever imports it. A new lazy
  player module (an `import('./x.js')`, like `help`, `book` or `contents`) is left out of that group, module and
  messages folder, and gets its markers and budget in `check-bundles.mjs`.
- A module that a lazy chunk loads by dynamic import stays a dynamic entry: import it dynamically from every other
  place too. A lazy module's own look lives in that module, never in the shared module of styles.
- An element that shows a plain control until its module is here hands the new one what the student is doing: the text
  as typed, the selection and the focus (`#goOn` in `gap/element.ts`). See it in the built bundle with the chunk's
  request held back (`page.route('**/chunks/<name>-*', ...)`).
- A new `lit/directives/*` or `@tiptap/*` import goes into `optimizeDeps.include` in `vitest.config.ts`: found mid-run,
  it makes Vite reload the browser and test files fail to import.
- Build (`pnpm build`) as soon as the first chunk of a new element exists, not at the end. Measure a budget change
  against a fresh build of current main. A raised budget needs its reason in a dated note in `check-bundles.mjs` and
  the new number below.

Budgets (`packages/astrolabe/scripts/check-bundles.mjs`, raw / gzip): the player's first load at most 139 / 47.75 KiB; a
type's own chunks at most 35.5 / 11.25 KiB, its first use (shared chunks included) at most 49.5 / 18.5 KiB, but the
drawing element's, with the board it is drawn on, 126 / 48 KiB, the first axes on a board at most 45.5 / 19.25 KiB more,
with the graphs of formulas, and the first figure on one at most 28 / 12 KiB more; a formatted answer at most 43.25 / 18
KiB to show and 307 / 101.5 KiB to write, with the engine of its editor, and the first drawing in one at most 17 / 7.75
KiB more to show and 63.25 / 24.75 KiB to draw; the module of styles, layouts, badges, frames, tasks, tables and paper
at most 38.75 / 13 KiB, the help for students at most 41.75 / 15 KiB, rubrics at most 18 / 8.25 KiB, a teacher's points
at most 5 / 2.5 KiB, the books at most 4.5 / 2.25 KiB, the table of contents at most 13.75 / 4.75 KiB, the reference
sheets at most 33.25 / 11.25 KiB, the scratchpads at most 36.75 / 13.25 KiB with the contents that hold a button of one,
122.5 / 46.5 KiB once one opens with its board and 44.75 / 18.25 KiB for the small picture of what is on one, the clock
of a test at most 21.25 / 8 KiB with the contents it stands over, what the player keeps in the browser at most 3.25 /
1.75 KiB, the hand-drawn marks at most 6.5 / 3 KiB, diagrams and mind maps at most 23.5 / 9.5 KiB, charts at most 28.5 /
10.75 KiB, figures an author drew at most 47.25 / 19.25 KiB, music at most 42.25 / 19.25 KiB, steps at most 14.5 / 5.25
KiB, speech bubbles at most 6.75 / 2.75 KiB, margin notes at most 12 / 5.75 KiB, the words around fields at most 4.5 /
2.25 KiB, tied words at most 2.5 / 1.5 KiB, formulas at most 5.5 / 2.75 KiB (the LaTeX converter only behind a dynamic
import, never in a player), the formula field with the reader of the students' notation (`@astl/player/formula-field`,
which the editor's formula dialog and inspector share) at most 53.75 / 19.75 KiB (loaded with the first formula gap or
formula on a board or in a text); the editor's first load 773.5 + 11 KiB raw and 244.75 + 3.5 KiB gzip per built-in
type; `astrolabe.standalone.js` (everything in one classic script) at most 2886.5 / 858.75 KiB.

## The editor side

- `editor.ts` is data only and imports only `core` and its manifest. The authoring kit (`@astl/editor`) never imports
  a WYSIWYG engine; only `editor-tiptap` imports TipTap. The editor of a student's formatted answer is on ProseMirror,
  behind a dynamic import
  ([ADR 0012](../apps/docs/src/content/docs/decisions/0012-formatted-answers-on-prosemirror.md)).
- A setting that another one rules out gets `unless` in its field: the inspector hides it then, and takes away what was
  written in it. The definition still reports both together: other tools write source too.
- On the TipTap surface, the children of a block with `content: 'flow'` (a passage to mark words in), other than its
  lead, are marks in the text, not nodes: code that adds or counts children handles both.
- A change to an element on the TipTap surface patches only what changed: replacing a block's whole content moves the
  cursor out of it.
- ProseMirror cancels every Escape keydown in the text: a popup that uses Escape stops it at its own root.
- After a change to a shared kit element's DOM or text, search every package's tests for the selectors and strings it
  renders (`git grep`) and run those files too.

## Checklist

- [ ] The folder complete, the type in the five built-in lists, `pnpm fix` run.
- [ ] Doc comments on the manifest, its attributes and children; `a11y` and `cssParts` filled in.
- [ ] English and Polish strings in all three catalogs.
- [ ] Datasets varied enough ([testing.md](testing.md)), both drivers, the grading cases.
- [ ] Light, dark, high contrast and forced colours; 320, 768 and 1280 px; 200% root font size; keyboard only.
- [ ] Bundle budgets kept (`pnpm build`), or raised with a reason.
- [ ] Docs and examples updated ([docs-and-examples.md](docs-and-examples.md)), a changeset written.
