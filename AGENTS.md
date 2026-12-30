# AGENTS.md

Rules for anyone (human or AI agent) changing this repository. Read this file before writing code, then the guide for
the area you change.

## What this is

Astrolabe is an open-source (Apache-2.0) TypeScript library for interactive exercises: an isomorphic engine
(validate, compile, grade), a player (`<astl-player>`), an editor-agnostic authoring kit with a ready editor on
TipTap (`<astl-editor>`), a grading endpoint, built-in components, a CLI and one umbrella package with everything on
by default. It must stay generic: anyone can build a product around it, with or without a backend and with any
WYSIWYG editor.

## Where to read what

| Read | Before you |
|---|---|
| [contributing/components.md](contributing/components.md) | add or change a component, an element of the player or the editor, a style or a look |
| [contributing/testing.md](contributing/testing.md) | write, run or fix tests |
| [contributing/docs-and-examples.md](contributing/docs-and-examples.md) | change anything users of the packages see: every feature and most fixes |
| [contributing/issues-and-pull-requests.md](contributing/issues-and-pull-requests.md) | open an issue or a pull request, or start a fix |
| [CONTRIBUTING.md](CONTRIBUTING.md) | set the repository up and sign your commits |
| [RELEASING.md](RELEASING.md) | write a changeset or take part in a release |
| [README.md](README.md#develop) | look for a command |
| [Decisions](apps/docs/src/content/docs/decisions/index.md) | change an architecture choice: the records say why things are as they are |
| [Content format](apps/docs/src/content/docs/reference/content-format.mdx), [Contracts](apps/docs/src/content/docs/reference/contracts.md) | change the format or a boundary |

## How a change goes

1. **An issue first.** Work from an issue with acceptance criteria, or open one
   ([contributing/issues-and-pull-requests.md](contributing/issues-and-pull-requests.md)). For a bug, reproduce it as a
   user meets it (an example page, the docs playground, the host app) before you change code, and decide where the
   fault is: Astrolabe's when its own code draws or does the wrong thing for any host, the host's when it does not use
   a knob Astrolabe offers.
2. **A branch from main**, kept up to date by rebasing onto main: main moves only by fast-forward.
3. **Datasets, then tests, then code** ([contributing/testing.md](contributing/testing.md)). Every "Expected" line and
   acceptance criterion of the issue gets an assertion, and every new test fails without the change.
4. **Authoring tools in the same change.** Editors and agents learn a component or an option from what a release
   ships: the component's manifest (its doc comments, attributes, children, variants, `a11y` and `cssParts`), its
   editor descriptor and starters, or, for a layout element or a document or page attribute, the content format
   reference with an example that validates. `pnpm fix` then regenerates the README's components table and `llms.txt`.
5. **Docs and examples in the same change** ([contributing/docs-and-examples.md](contributing/docs-and-examples.md)),
   and a changeset when users of a public package notice the change (`pnpm changeset`, [RELEASING.md](RELEASING.md)).
6. **Checks.** While you work, only the tests of your change; before the pull request `pnpm check` and `pnpm e2e`,
   `pnpm check:visual` for a visual change, and a look in a real browser at what you changed (light, dark and high
   contrast; 320 and 1280 px; English and Polish).
7. **A pull request** that says what changes, where the fault was, which tests prove it and what ran. Maintainers run
   `full.yml` on its branch before the merge.

## Packages and the dependency rule

| Package | Owns | May depend on |
|---|---|---|
| `core` | contracts (types), id grammar, i18n runtime | nothing |
| `engine` | parse, sanitise, validate, compile, grade, slot kinds, profiles, `kit` for definitions, `localChecker`; `/latex`: LaTeX to MathML | core, parse5, temml (in `/latex` only, which browsers load on first use) |
| `server` | Fetch-API grading endpoint (protocol 1) | core, engine |
| `tokens` | `--astl-*` CSS tokens and themes, the built-in looks `playful` and `notebook` | nothing |
| `player` | `<astl-player>`, element base classes, eager and lazy element registration, attempt controller, `httpChecker`, a11y helpers; `/interaction`: `PickAndPlace`, `RovingFocus`, `arrowDelta` for elements; `/board`: the board a drawing is made on; `/controls`: its bars of buttons, its window and its formula dock, for other work in a frame | core, tokens, lit |
| `editor` | authoring kit over `EditorAdapter`: ids, templates, inspector, issues, insert menu, preview, the textarea adapter; no WYSIWYG engine | core, engine, player, tokens, lit |
| `editor-tiptap` | `<astl-editor>` and `defineEditor`: the kit around a TipTap surface imported on demand; `/tiptap` for hosts with their own TipTap editor | core, engine, editor, player, tokens, lit, `@tiptap/*` |
| `components` | built-ins, one folder per type | core, engine (definitions), player (elements), tokens (a native select's chevron), `@tiptap/pm` (ProseMirror, for the editor of a formatted long answer only) |
| `devkit` | `astl` CLI | core, engine, components, tokens |
| `astrolabe` | the umbrella, published as `@astl/astrolabe`: default-wired entries (`@astl/astrolabe/engine`, `/player`, `/editor`, `/server`) and the script-tag bundles in `dist/cdn/` | everything above except devkit |

Hard rules (checked by `scripts/check-boundaries.mjs`):

- `core` imports nothing. Every contract lives in `core`.
- Nothing in `player` or in any `<type>/element.ts` imports `engine` or a `definition.ts`: the student bundle has no
  answer logic. The same holds for `components/src/elements.ts` and the umbrella's `src/player.ts` and
  `src/bundles/astrolabe-player.ts`: no engine, server, definitions, editor or editor-tiptap.
- No student-path file (`components/src/elements.ts`, the umbrella's `src/player.ts` and `src/bundles/*`) imports an
  `element.ts` statically: elements are lazy, one `import()` each.
- Nothing else in `player` imports `src/interaction/` (`@astl/player/interaction`: the controllers) or `src/board/`
  (`@astl/player/board`: the board of a drawing, made with them; `@astl/player/controls`: what it is worked with): they
  load with the element chunks that use them, never with the first load (the umbrella's `RUNTIME` group leaves them
  out). Three exceptions: the scratchpads' module (`src/player/scratchpad.ts`) loads their board with `import()`, the
  first time one opens, and the small pictures of what is on them with the first that has something on it; the module of
  the figures authors draw (`src/player/figure.ts`), itself lazy, makes them with the same `src/board/picture.ts`; that
  of the music they write (`src/player/music.ts`), lazy too, puts its pictures together with `src/board/nodes.ts`.
- The umbrella's `engine` and `server` entries import no DOM code (no player, editor, Lit or elements).
- `<type>/definition.ts` never imports `player` or `editor`; `<type>/editor.ts` imports only `core` and its manifest.
- Only `editor-tiptap` imports TipTap, and its main entry only through the dynamic import of its surface;
  `@astl/editor` stays free of any WYSIWYG engine, and no package ships another (no CKEditor, Lexical). Other
  integrations live in `examples/` or with the host. The editor of a student's formatted answer
  (`components/src/long-answer/writing.ts`) works on the same engine, ProseMirror, through `@tiptap/pm`: its element
  loads it with `import()`, with the first such answer to write, so no element, definition or list of built-ins holds
  it ([ADR 0012](apps/docs/src/content/docs/decisions/0012-formatted-answers-on-prosemirror.md)).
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
- Components, elements and styles follow [contributing/components.md](contributing/components.md): shared styles,
  verdict borders, group palettes, sizes, styles a strict CSP allows, layout and measuring, `@astl/player/interaction`
  for anything that moves, and the bundle budgets of `packages/astrolabe/scripts/check-bundles.mjs`.
- Issues are codes + params; never English sentences in code.
- Comments explain why, not what. No em dash characters; use "-".

## Content format and grading, in short

- Content format 1 (`@astl/core` content.ts): rich text, pictures (inline `img` with `src` and a required
  `alt`, `alt=""` for decoration; block `figure` directly on a page or in a column), figures and graphs their author
  drew (`astl-figure`, holding a drawing of core's `drawing` subpath, wherever an `img` stands: code that looks for
  pictures takes `PICTURES`; the engine writes the `alt` it lacks, `drawing-text.ts`; the player's `player/figure.ts` is
  lazy), music they wrote (`astl-music`, holding ABC notation as core's `music` subpath reads it, a picture in the same
  places; `music-text.ts` writes the `alt` it lacks; the player's `player/music.ts`, lazy, draws it from `src/music/`)
  and components. A block with `content: 'flow'` (a callout, a passage to mark words in) wraps rich content, and its
  declared children are inline children in that text. One `UrlPolicy` for the engine, the player and the editor.
- Authors' styles: `style` on any element, checked by `cleanStyle` (`@astl/core/declarations`, never in the player's
  first load) in the engine, again in the player's chunk (`player/styled.ts`), and at parse on the surface. Layouts:
  `astl-columns` with 2-4 `astl-column` on a page or in a frame. Frames: `astl-box` (title, tag, then a page's
  content) on a page or in a column, never in a frame (`BOX_NESTED`), two layout levels at most. Steps: `astl-steps`
  (`variant`), an optional `astl-materials`, then `astl-step`s, each with an optional `astl-step-title` and a page's
  blocks, where a frame goes or in one, never in steps (`STEPS_NESTED`); the player's lazy `player/steps.ts` numbers
  them and puts a row only where it fits, on the editor's surface too. Speech bubbles: `astl-bubble` (`speaker`, `side`,
  `palette`), a paragraph's content where a frame goes, in one or in a step; its first child, an `img`, is who speaks
  (the player's lazy `player/bubbles.ts`; `tokens`' `bubble.ts` says which styles are the row's). Margin notes:
  `astl-note` (`kind`, `palette`, `for`: the id of what it is about on its page, which any rich element may have for a
  note alone), a step's content where a frame goes, in one or in a step, never in a note; the compiler writes it after
  the block it is about, the player's lazy `player/notes.ts` puts it in a margin where there is room and draws the
  arrow, and the TipTap surface keeps those ids on one element each (`notes.ts`). Diagrams:
  `astl-diagram` (`shape`, `variant`; its boxes `astl-node`, with `parent` and `palette`) where a frame goes, laid out
  from the shape by the player's lazy `player/diagram.ts`: the view holds the boxes in reading order with their
  `level`, never an `id` or a `parent`. Charts: `astl-chart` (`type`, the axis, `values`, `data`, `variant`) around
  one table, its data, where a diagram goes, drawn by the player's lazy `player/chart.ts` with core's `numbers` and
  `chart` subpaths (shared with the engine); a number gap in a value cell is the student's bar. Named styles:
  `astl-style` first in `astl-doc`, applied by `class`, inlined by the engine: a view holds only `style`. Parse HTML
  with `style` through `inertStyles` (Chromium reports the attribute under a strict CSP from any parser, inert
  documents too).
- Help for students: `astl-hint` (`cost` 0-1), `astl-explanation`, `astl-feedback` (`when`) directly in a graded
  component, on a page, or in a task with `check` (the task's, on its Check element: keyed by the Check's view id with
  `KeyHelp.elements`, its questions; shown in that Check's row). Key-side data: compile moves them into `AnswerKey.help`, the view keeps counts only
  (`hints`, `explanation`, `feedback`), and `findLeaks`/`leakProbe` prove it. `AttemptPolicy`'s help fields are
  optional (`helpPolicy` gives the defaults by mode). The player's `player/help.ts` and the editor's help form are lazy.
- Advice by score: `astl-score-bands` (`score`: `document` or `page`) on a page, where its help stands, with
  `astl-score-band` (`min`, `max`, whole percentages): the text for a score. Key-side data like help
  (`AnswerKey.scoreBands`, a bare `score-bands` in the view on the page or `astl-doc`), without a field in the policy: a
  checker sends it (`ResultHelp.advice`) with every score a student sees. Where no check has the whole score, the one that
  gives the last question its result says `CheckRequest.complete`. Core's `scoreBandFaults` finds overlaps and gaps for
  the engine's issues and the editor's box alike.
- Rubrics: `astl-rubric` (`points`) directly in an ungraded component with a slot, with `astl-criterion` (`id`, `points`),
  one `astl-model-answer` (an answer of the question's slot as text, never HTML) and one `astl-grader-note`. Key-side data
  like help: `AnswerKey.rubrics`; the view says only what there is (`rubric="criteria model-answer"`). `AttemptPolicy.rubrics`
  says when a checker sends it, never with the points or the note; nothing grades by it, and what a student ticks stays in
  `Snapshot.ui`. The player's `player/rubric.ts` and the editor's rubric form are lazy.
- Slot kinds: `text`, `number`, `fraction`, `math`, `choice`, `flag`, `mark` (a word or an area in one of several colours),
  `count` (as many parts of a shape as the key says, whichever they are), `letter` are graded;
  `open` (`SlotKind.graded: false`) is stored
  for the teacher, never graded, at most 2000 code points (500 for the others), and so are `writing` (at most 20,000:
  text with marks, lists and formulas, core's `writing` subpath, never read as Markdown), `drawing` (at most 100,000: a
  scene of core's `drawing` subpath; anything else counts as unanswered, engine's `isStorable`) and `file` (at most 2000:
  the address the host gave a file, `AstlPlayer.fileStore`; without a store files are off, and recordings until its
  `kinds` name `audio`). Only ungraded types
  produce them, and the elements of a graded type that a boolean attribute marked `ungraded` in its manifest leaves
  ungraded (a choice's `opinion`, a gap's `scratch`: `open` slots, no verdict, no points, no Check, no help, no field
  number; core's `isUngradedElement`).

## Definition of done

1. `pnpm check` is green (Biome, boundaries, logical CSS, TypeScript build, tests in Node and Chromium, the packed
   packages, and the host app installed from them: `pnpm host`), and so is `pnpm e2e`.
2. New behaviour has tests at the right level: unit (engine, profiles, i18n), component (elements in a real browser,
   with axe; every fixture through the matrix), e2e (examples; every fixture solved by keyboard), conformance
   (fixtures). A new type brings its two `testing/` drivers. Datasets come first, and every new test fails without the
   change ([contributing/testing.md](contributing/testing.md)).
3. Authoring tools, docs and examples are updated in the same change
   ([contributing/docs-and-examples.md](contributing/docs-and-examples.md)). The docs site is `apps/docs`:
   hand-written pages in `src/content/docs/`; the component, issue-code and token reference is generated from the
   manifests, catalogs and tokens (`scripts/generate-reference.mjs`, never edited by hand), the API reference by
   TypeDoc.
4. A visual change leaves `pnpm check:visual` at zero failures. Read its text report; take spot screenshots only for
   what its rules cannot judge (scroll cues, marks on pictures). An allow-list entry needs a written reason.
5. A change users of a public package notice comes with a changeset (`pnpm changeset`; [RELEASING.md](RELEASING.md)).
6. The issue's acceptance criteria are met, and the pull request says where the fault was and why the fix is there
   ([contributing/issues-and-pull-requests.md](contributing/issues-and-pull-requests.md)).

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
