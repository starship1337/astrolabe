# AGENTS.md

Rules for anyone (human or AI agent) changing this repository. Read before writing code.

## What this is

Astrolabe is an open-source (Apache-2.0) TypeScript library for interactive exercises: an isomorphic engine
(validate, compile, grade), a player (`<astl-player>`), an editor-agnostic authoring kit with a ready editor on
TipTap (`<astl-editor>`), a grading endpoint, built-in components, a CLI and one umbrella package with everything on
by default. It must stay generic: anyone can build a product around it, with or without a backend and with any
WYSIWYG editor.

## Packages and the dependency rule

| Package | Owns | May depend on |
|---|---|---|
| `core` | contracts (types), id grammar, i18n runtime | nothing |
| `engine` | parse, sanitise, validate, compile, grade, slot kinds, profiles, `kit` for definitions, `localChecker`; `/latex`: LaTeX to MathML | core, parse5, temml (in `/latex` only, which browsers load on first use) |
| `server` | Fetch-API grading endpoint (protocol 1) | core, engine |
| `tokens` | `--astl-*` CSS tokens and themes, the built-in looks `playful` and `notebook` | nothing |
| `player` | `<astl-player>`, element base classes, eager and lazy element registration, attempt controller, `httpChecker`, a11y helpers; `/interaction`: `PickAndPlace`, `RovingFocus`, `arrowDelta` for elements | core, tokens, lit |
| `editor` | authoring kit over `EditorAdapter`: ids, templates, inspector, issues, insert menu, preview, the textarea adapter; no WYSIWYG engine | core, engine, player, tokens, lit |
| `editor-tiptap` | `<astl-editor>` and `defineEditor`: the kit around a TipTap surface imported on demand; `/tiptap` for hosts with their own TipTap editor | core, engine, editor, player, tokens, lit, `@tiptap/*` |
| `components` | built-ins, one folder per type | core, engine (definitions), player (elements), tokens (a native select's chevron) |
| `devkit` | `astl` CLI | core, engine, components, tokens |
| `astrolabe` | the umbrella, published as `@astl/astrolabe`: default-wired entries (`@astl/astrolabe/engine`, `/player`, `/editor`, `/server`) and the script-tag bundles in `dist/cdn/` | everything above except devkit |

Hard rules (checked by `scripts/check-boundaries.mjs`):

- `core` imports nothing. Every contract lives in `core`.
- Nothing in `player` or in any `<type>/element.ts` imports `engine` or a `definition.ts`: the student bundle has no
  answer logic. The same holds for `components/src/elements.ts` and the umbrella's `src/player.ts` and
  `src/bundles/astrolabe-player.ts`: no engine, server, definitions, editor or editor-tiptap.
- No student-path file (`components/src/elements.ts`, the umbrella's `src/player.ts` and `src/bundles/*`) imports an
  `element.ts` statically: elements are lazy, one `import()` each.
- Nothing in `player` outside `src/interaction/` imports `@astl/player/interaction`: the controllers load with
  the element chunks that use them, never with the first load (the umbrella's `RUNTIME` group leaves them out).
- The umbrella's `engine` and `server` entries import no DOM code (no player, editor, Lit or elements).
- `<type>/definition.ts` never imports `player` or `editor`; `<type>/editor.ts` imports only `core` and its manifest.
- Only `editor-tiptap` imports TipTap, and its main entry only through the dynamic import of its surface;
  `@astl/editor` stays free of any WYSIWYG engine, and no package ships another (no ProseMirror, CKEditor,
  Lexical). Other integrations live in `examples/` or with the host.
- Core code never names a component type. Adding a component changes zero files outside its folder, plus one line
  in each built-in list (`packages/components/src/{definitions,elements,editors,manifests,menu-messages}.ts`); hosts and tests take
  the lists from there. Then `pnpm fix` regenerates the README components table and `llms.txt` from the manifests
  (`pnpm lint` fails while they are stale).
- Variants (`manifest.variants`, the `variant` attribute) change presentation only, never grading: every variant of a
  source grades the same. Style templates are host-registered token and `::part()` overrides, off in `hc` and forced
  colours. A document's `kind` (`exercise`, `book`) is presentation too: a book grades as the same exercise would, and
  the player's spreads (`player/book.ts`) load only with books.
- No Node built-ins (`node:*`) outside `devkit` and tests: engine and server run on Workers, Deno and Bun too.

Defaults (the umbrella, [ADR 0011](apps/docs/src/content/docs/decisions/0011-defaults-umbrella-lazy-elements.md)):

- Defaults that need the built-ins live only in the umbrella (`packages/astrolabe`); the `@astl/*` packages take
  explicit lists.
- Options replace defaults: an option is never merged with its default. Export the built-in lists so hosts extend
  (`[...builtIns, mine]`) or restrict (`.filter(...)`).
- Nothing is defined on import: `definePlayer()` and `defineEditor()` register, and the script-tag bundles call them.

## Component folder (`packages/components/src/<type>/`)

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
| `fixtures/<case>/` | `source.html`, `view.html`, `key.json`, `meta.json`, `issues.json`, `grading.json` |
| `testing/driver.ts` | `driver`: the fixture matrix driver (`ComponentDriver`, see `src/testing/driver.ts`) |
| `testing/e2e.ts` | `driver`: the end-to-end driver (`E2eDriver`, see `src/testing/e2e.ts`) |

Students never see an issue, an inspector label or a starter, so the element's chunk carries only `ui.*` strings.
`element.ts` imports `ui-messages.ts`, never `messages.ts`: bundlers split by module, not by export, so one module
with both sets would put the authoring strings into the element's chunk (`check-bundles.mjs` fails on that). A
translator translates the three files of a locale. `components/src/elements.browser.test.ts` checks the split; the
editor's first load goes without the menu lines (`check-bundles.mjs` fails on them too).

## Conventions

- TypeScript strict, `isolatedDeclarations`, ESM, `.js` extensions in relative imports. Biome formats and lints.
- Lit elements: no decorators. Use `static properties` and `declare` fields, set defaults in the constructor
  (class fields would shadow Lit's reactive accessors).
- Strings: never hardcode UI text. Messages are ICU MF1 with semantic keys; English and Polish are complete;
  plural messages cover every category of their locale (Polish: one, few, many, other).
- Two language axes: UI locale (labels, issues, announcements) and content `lang` (exercise text, grading).
- UI and content languages: Polish and English (other languages only as hidden robustness data in tests).
- CSS: logical properties only (`margin-inline-start`, never `margin-left`); tokens only, no raw colours outside
  `tokens`; respect `prefers-reduced-motion` and `forced-colors`.
- a11y: WCAG 2.2 AA. Native controls first, one live region per player, visible focus, 44px targets (a target inside
  running text, such as a gap or a marked word, at least 24 px: the WCAG 2.5.8 inline exception), verdicts never by
  colour alone (icon + text + border style).
- Elements that move things or keep a roving tab stop use `@astl/player/interaction` (`PickAndPlace`,
  `RovingFocus`, `arrowDelta`), not handlers of their own.
- Groups take `--astl-palette-<n>` and `--astl-palette-<n>-soft` in slot order (`PALETTE`): never red or green, and
  never colour alone (a label or pattern too).
- Notes on CSS rules go in JS comments between `css` parts: inside a `css` literal they ship to every student
  (`scripts/check-logical-css.mjs` fails on them).
- Built-in elements list the shared CSS of their kind last in `static styles`: `blockStyles`
  (`components/src/block-styles.ts`) or `inlineStyles` (`components/src/inline-styles.ts`). A box takes `astl-box`
  (its border shows `data-verdict`) and `astl-ring` (it draws the focus ring of its control). Own rules never restate
  shared ones; refine one only with a more specific selector.
- Bundle budgets (`packages/astrolabe/scripts/check-bundles.mjs`): the player's first load at most 117 KiB raw / 40
  KiB gzip; a type's own chunks at most 35.5 / 11.25 KiB, its first use (shared chunks included) at most 43.5 / 14.75
  KiB; the module of styles, layouts, badges, frames, tasks, tables and paper at most 37.5 / 12.5 KiB, the help for
  students at most 35.5 / 12.75 KiB, the books at most 4.5 / 2.25 KiB, the table of contents at most 12.5 / 4 KiB, the
  hand-drawn marks at most 6 / 2.75 KiB, the words around fields at most 4 / 2 KiB, formulas at most 5.5 / 2.75 KiB
  (the LaTeX converter only behind a dynamic import, never in a player), the formula field with the reader of the
  students' notation (`@astl/player/formula-field`, which the editor's formula dialog and inspector share) at most
  47 / 17.75 KiB (loaded with the first formula gap); the editor's first load 587 + 11
  KiB raw and 180.25 + 3.5 KiB gzip per built-in type; `astrolabe.standalone.js` (everything in one classic script) at
  most 2026 / 586.5 KiB.
- A new `lit/directives/*` or `@tiptap/*` import goes into `optimizeDeps.include` in `vitest.config.ts`: found
  mid-run, it makes Vite reload the browser and test files fail to import.
- Issues are codes + params; never English sentences in code.
- Content format 1 (`@astl/core` content.ts): rich text, pictures (inline `img` with `src` and a required
  `alt`, `alt=""` for decoration; block `figure` directly on a page or in a column) and components. A block with
  `content: 'flow'` (a callout, a passage to mark words in) wraps rich content, and its declared children are inline
  children in that text. One `UrlPolicy` for the engine, the player and the editor.
- Authors' styles: `style` on any element, checked by `cleanStyle` (`@astl/core/declarations`, never in the player's
  first load) in the engine, again in the player's chunk (`player/styled.ts`), and at parse on the surface. Layouts:
  `astl-columns` with 2-4 `astl-column` on a page or in a frame. Frames: `astl-box` (title, tag, then a page's
  content) on a page or in a column, never in a frame (`BOX_NESTED`), two layout levels at most. Named styles:
  `astl-style` first in `astl-doc`, applied by `class`, inlined by the engine: a view holds only `style`. Parse HTML
  with `style` through `inertStyles` (Chromium reports the attribute under a strict CSP from any parser, inert
  documents too).
- Help for students: `astl-hint` (`cost` 0-1), `astl-explanation`, `astl-feedback` (`when`) directly in a graded
  component or on a page. Key-side data: compile moves them into `AnswerKey.help`, the view keeps counts only
  (`hints`, `explanation`, `feedback`), and `findLeaks`/`leakProbe` prove it. `AttemptPolicy`'s help fields are
  optional (`helpPolicy` gives the defaults by mode). The player's `player/help.ts` and the editor's help form are lazy.
- Slot kinds: `text`, `number`, `fraction`, `math`, `choice`, `flag`, `letter` are graded; `open` (`SlotKind.graded: false`) is stored
  for the teacher, never graded, at most 2000 code points (500 for the others), and only ungraded types produce it,
  and the elements of a graded type that a boolean attribute marked `ungraded` in its manifest leaves ungraded (a
  choice's `opinion`: no verdict, no points, no Check, no help; core's `isUngradedElement`).
- Comments explain why, not what. No em dash characters; use "-".

## Definition of done

1. `pnpm check` is green (Biome, boundaries, logical CSS, TypeScript build, tests in Node and Chromium, the packed
   packages, and the host app installed from them: `pnpm host`).
2. New behaviour has tests at the right level: unit (engine, profiles, i18n), component (elements in a real browser,
   with axe; every fixture through the matrix), e2e (examples; every fixture solved by keyboard), conformance
   (fixtures). A new type brings its two `testing/` drivers.
3. Docs and examples updated when a public API changes. The docs site is `apps/docs`: hand-written pages in
   `src/content/docs/`; the component, issue-code and token reference is generated from the manifests, catalogs
   and tokens (`scripts/generate-reference.mjs`, never edited by hand), the API reference by TypeDoc.
4. A visual change leaves `pnpm check:visual` at zero failures. Read its text report; take spot screenshots only for
   what its rules cannot judge (scroll cues, marks on pictures). An allow-list entry needs a written reason.
5. A change users of a public package notice comes with a changeset (`pnpm changeset`; [RELEASING.md](RELEASING.md)).

## Testing: datasets first

- Fixtures (`packages/components/src/<type>/fixtures/<type>-<case>/`) are the shared datasets for every level:
  engine goldens and grading cases, element and player rendering, the authoring kit, e2e. Add a dataset before you
  add a test, and make datasets varied (content length, formatting, Polish and English content, option counts,
  scoring modes).
- Component tests are table-driven. Every dataset renders, plays its mixed plan (every state on screen) and hands in
  for every width (320, 768, 1280) x theme (light, dark, high contrast), each with one UI locale (pl, en) so every pair
  of width, theme and locale occurs (pairwise: 9 combinations, `PAIRWISE` in `matrix/testing/matrix.ts`), with
  invariant checks (verdict word + icon + border style, no overflow at 320px, target sizes, visible focus, axe 0
  serious/critical). What does not depend on theme or width (typing every grading case, the edit, the restore) runs
  once per locale at 768 px. A test belongs on the axes its assertions depend on, never on all of them by default.
- While working, run only the tests of what you changed: `pnpm vitest run <files>`, the matrix for your types with
  `pnpm vitest run packages/components/src/matrix -t '<type>-'`, the e2e specs you touched with
  `pnpm exec playwright test -c e2e/playwright.config.ts <spec>` after `pnpm build`. `pnpm check` and `pnpm e2e` run
  once before a merge.
- Property-based tests (fast-check) for the engine: sanitiser, parser, normaliser, number parsing, grading bounds,
  determinism.
- Shared test helpers live in `src/testing/` (excluded from builds and boundary checks).
- What a type means to the shared tests lives in its two `testing/` drivers, found by folder; shared test code never
  branches on a type, and a type without drivers fails loudly. `driver.ts` serves the fixture matrix (`src/matrix/`,
  Vitest browser, open loop: the whole key script computed from the DOM, then sent): model, keyboard plan and steps,
  edit, what is shown and should be, texts, parts. It imports no test runner: it returns data, the matrix presses and
  asserts. `e2e.ts` serves the e2e tests (`e2e/support/`, Playwright, closed loop: Tab, probe the focus, act): it names
  its controls, enters values and says which grading cases a keyboard can play, importing only types and
  `src/testing/e2e.ts`.
- Graded types keep every point rule: grading cases for empty, all correct, all wrong and malformed answers.
- Ungraded types (`manifest.graded: false`) add no points:
  - without slots (flash cards, media) they need no grading cases: fixtures without slots skip the point rules
    (conformance coverage, graded previews) and play "nothing to answer" through the matrix and the e2e tests;
  - with open slots (`slotKinds: ['open']`, a long answer) they still have answers to enter and store: their fixtures
    need an empty case and one that writes every open slot (scores count only graded parts), and the matrix and the
    e2e tests enter them by keyboard like any answer. Their drivers count no empty units and show no verdict.
- Test-only components for contracts no built-in uses yet live in `packages/player/src/testing/components/<type>/`
  (a component folder's layout; outside the components package, so `astl conformance` of the built-ins never meets
  them). The shared test levels and the e2e servers pick them up by folder.

## Original work

Do not copy code, tests or fixtures from other projects. Work from this repository's specs
(`apps/docs/src/content/docs/`, `packages/core`) only.

## Commands

```bash
pnpm install && pnpm browsers   # once
pnpm dev                        # all examples with URLs
pnpm test                       # Vitest: node + browser (Chromium via Playwright)
pnpm e2e                        # Playwright on the examples and the docs site
pnpm dev:docs                   # the docs site on http://localhost:4321
pnpm check                      # everything CI runs
pnpm check:pack                 # the tarballs npm users get: files, manifests, exports, Node imports, astl
pnpm host                       # examples/host-app on the tarballs, outside the repo: types, seed, build, tests, e2e
pnpm check:visual               # DOM checks of every fixture state, one line per failure
pnpm changeset                  # a changeset for a change users notice: the bump and one changelog sentence
```

CI (`.github/workflows/`): `ci.yml` on pushes to main and on pull requests (lint, typecheck, node tests, build with
budgets, the packed packages; the build kept 14 days as an artifact; beside them the `host` job, `pnpm host --node`);
`docs.yml` builds the docs site and deploys it to GitHub Pages, https://astrolabe.starship.education, after each
release that published and by hand (`pnpm docs:deploy` starts it on main), and builds it on pull requests that touch
it; `full.yml` (browser tests in 6 shards, e2e in 3, `check:visual`, `pnpm host`) by hand on a pull request's branch
before its merge, three times a day on main unless main's commit passed it already, and on demand; `release.yml` on
pushes to main, inert until the repository is public and the variable `RELEASE` is `true`: the version pull request
(`node scripts/version.mjs`, which moves the host app's pin too), then the npm publish with provenance, a tag per
package and the GitHub release, then the release from npm in the host app (`pnpm host --published`)
([RELEASING.md](RELEASING.md)).

Full table: README.md, section Develop. Root scripts never call pnpm recursively (`node --run`,
`scripts/run-all.mjs`).
