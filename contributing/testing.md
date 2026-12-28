# Testing

How Astrolabe is tested, how to write a test and when to run what. Commands: [README.md](../README.md#develop).

## The levels

One level owns each concern; a test lives on the lowest level that can see what it checks.

| Level | Runner and files | Owns |
|---|---|---|
| Unit | Vitest in Node, `packages/*/src/**/*.test.ts` | the engine (parse, sanitise, validate, compile, grade), profiles, i18n, definitions, the CLI |
| Conformance | `packages/components/src/conformance.test.ts`, `astl conformance` | every fixture compiles to its goldens and grades as its grading cases say |
| Component | Vitest in Chromium, `packages/*/src/**/*.browser.test.ts` | elements, the player, the authoring kit and the editor in a real browser, with axe; every fixture through the matrix |
| End to end | Playwright, `e2e/*.spec.ts` | the examples and the docs site on production builds: real bundles, keyboard alone, a strict CSP, forced colours |
| Visual | `pnpm check:visual` | every fixture in every state measured in the DOM: overflow, contrast, targets, picks against verdicts, styles alike across types |
| Packages | `pnpm check:pack`, `pnpm host` | the tarballs npm users get, and the host app installed from them |

Property-based tests (fast-check) cover the engine: the sanitiser, the parser, the normaliser, number parsing, grading
bounds and determinism. Shared test helpers live in each package's `src/testing/` (excluded from builds and boundary
checks).

## Datasets first

- Fixtures (`packages/components/src/<type>/fixtures/<type>-<case>/`) are the shared datasets for every level: engine
  goldens and grading cases, element and player rendering, the authoring kit, e2e. Add a dataset before you add a
  test, and make datasets varied: content length, formatting, Polish and English content, option counts, scoring
  modes.
- An accepted answer appears nowhere else on the page, not in a text, a label or the fixture's name: the e2e leak scan
  (`e2e/support/leaks.ts`) searches what the browser gets for every accepted answer as a word, case ignored. So an
  answer of one character, which a page always holds somewhere, never works.
- Graded types keep every point rule: grading cases for empty, all correct, all wrong and malformed answers.
- Ungraded types (`manifest.graded: false`) add no points:
  - without slots (flash cards, media) they need no grading cases: fixtures without slots skip the point rules and play
    "nothing to answer" through the matrix and the e2e tests;
  - with open slots (`slotKinds: ['open']`, `['writing']` or `['drawing']`) they still have answers to enter and store:
    their fixtures need an empty case and one that writes every open slot (scores count only graded parts), one of them
    has a rubric with a model answer, and one a model answer the slot does not take. The
    matrix and the e2e tests enter them by keyboard like any answer. Their drivers count no empty units and show no
    verdict.
- Goldens: `UPDATE_GOLDENS=1 pnpm vitest run packages/components/src/conformance.test.ts` rewrites them; then run
  `pnpm exec biome format --write packages/components/src` (the writer rewrites every fixture's JSON) and read the
  diff by hand: views hold no answers, ids are opaque.

## The matrix and its axes

- A test runs on the axes its assertions depend on, never on all of them by default. Every dataset renders, plays its
  mixed plan (every state on screen) and hands in for every width (320, 768, 1280) x theme (light, dark, high
  contrast), each with one UI locale (pl, en) so every pair of width, theme and locale occurs (pairwise: 9
  combinations, `PAIRWISE` in `packages/components/src/matrix/testing/matrix.ts`), with invariant checks: verdict word
  + icon + border style, no overflow at 320 px, target sizes, visible focus, axe with no serious or critical finding.
- What does not depend on theme or width (typing every grading case, the edit, the restore) runs once per locale at
  768 px.
- A jump in the number of tests with few new features is a design smell to fix, not a number to report.

## Drivers

What a type means to the shared tests lives in its two `testing/` drivers, found by folder; shared test code never
branches on a type, and a type without drivers fails loudly.

- `driver.ts` serves the fixture matrix (`packages/components/src/matrix/`, Vitest browser, open loop: the whole key
  script computed from the DOM, then sent): model, keyboard plan and steps, edit, what is shown and should be, texts,
  parts. It imports no test runner: it returns data, the matrix presses and asserts.
- `e2e.ts` serves the e2e tests (`e2e/support/`, Playwright, closed loop: Tab, probe the focus, act): it names its
  controls, enters values and says which grading cases a keyboard can play, importing only types and
  `src/testing/e2e.ts`.

Test-only components for contracts no built-in uses yet live in `packages/player/src/testing/components/<type>/` (a
component folder's layout, outside the components package, so `astl conformance` of the built-ins never meets them).
The shared test levels and the e2e servers pick them up by folder.

## Writing a good test

- **Reproduce first.** For a bug, start from what a user does, as close to how they meet it as you can (an example
  page, the playground, the host app), then write the test at the level that owns the fault. A bug that depends on
  where the cursor is needs the cursor where an author has it, with text and other blocks around.
- **Prove it.** Every new test fails without the change: stash the fix (`git stash push -- <file>`), run, restore.
- **Cover the issue.** Every "Expected" line and acceptance criterion of the issue gets an assertion, sizes included.
- **Assert what stays.** A test that removes a part also asserts that the rest is still there.
- **Positions and fonts.** A test that reads order, "same line" or wrapping from positions sets the viewport first
  (Vitest's default frame is 414 px wide). CI's Linux fonts are wider than macOS's: keep a wide margin, and sweep the
  widths (every 2 px over a range) for where a line breaks instead of checking three widths. To see them on a Mac, put
  `Verdana` first in the font stacks of `packages/tokens/src` (`tokens.ts`, `built-in-templates.ts`) for one run of the
  new browser tests and of `check:visual` on the new fixtures.
- **Focus rings.** Chromium draws `:focus-visible` after a script's `focus()` only once a keyboard was used: start with
  `userEvent.tab()`, and focus with `{ preventScroll: true }` when boxes were measured before. `checkVisibility()` keeps
  `visibility: hidden` elements unless given `{ visibilityProperty: true }`.
- **Settled looks.** Before reading a computed style after a state change, finish running transitions
  (`el.getAnimations().forEach((a) => a.finish())`).
- **Waits.** Wait for the target to exist before comparing two lookups: two nulls are equal.
- **Accessible names and shadow roots.** In e2e assert names with `toHaveAccessibleName`; read a web component's
  accessibility tree with `locator.ariaSnapshot()`, which enters open shadow roots. `getByRole` leaves out what is
  hidden from assistive technology (`includeHidden: true` to count it) and matches names as substrings (`exact: true`
  for short ones). Anchor selectors run from an element with `:scope >`.
- **Drags.** Start a mouse drag with moves of 1 px (a browser starts its own drag of a picture or a link 4 px from the
  press), and check that both ends are in the viewport before pressing.
- **Home and End.** On a Mac they scroll a page that is longer than the window and leave the caret where it is; on a
  shorter page, and on Linux, they move it. Put the caret in place with `caretAfter` or `caretBefore`.
- **Touch.** Chromium treats a finger on Linux as on Android, and on macOS not quite: a tap right after a swipe can be
  lost there alone. A touch test that fails only in CI may have found a fault students meet: log its events there
  before calling it slow.
- **CSP and errors.** Unit and matrix tests never run under a CSP: run `e2e/csp.spec.ts` for styled or picture
  elements. Playwright reports the "ResizeObserver loop" error neither as a console message nor as `pageerror`: catch
  it with an init script that listens for `error` on `window`.
- **Late frames.** The player writes some of a layout a frame after it shows (the margins of paper on lines, the stop of
  the keyboard on a table that scrolls), so on a busy machine a test measures too early and fails by chance. In e2e wait
  for what it writes (`expect.poll`, `toHaveAttribute('tabindex', '0')`) before measuring or running axe, and run a new
  scenario once with every frame late: an init script that calls each `requestAnimationFrame` callback 150 ms later.
- **Fonts arriving late.** Anything measured in text (marks, columns, line breaks) is tested with the web font held
  back (`page.route('**/*.woff2', ...)` with a delay).
- **Pictures that load.** A test that measures words or boxes beside a picture shows one that needs no network: a
  `data:image/svg+xml,` address in the view, which `urlPolicy` lets through, and `await img.decode()` before the first
  measurement. An address with no file answers at any moment of the test, and Chromium then shows the alt text in the
  picture's place, as wide as its words.

## When to run what

- While you work, only the tests of what you changed: `pnpm vitest run <files>`, the matrix for your types with
  `pnpm vitest run packages/components/src/matrix -t '<type>-'`, and the e2e specs you touched with
  `pnpm exec playwright test -c e2e/playwright.config.ts <spec>` after `pnpm build` (`pnpm docs:build` too for the docs
  specs).
- After changing a shared element's DOM or text, `git grep` every package's tests for the selectors and strings it
  renders and run those files too. After a change to what grading shows, run the matrix for every type on that rule.
- Before every commit, `pnpm fix` (Biome formats tests too). Before the long gate, `pnpm typecheck`: the tests compile
  under `tsconfig.tests.json`, which `tsc -b` alone never sees.
- Before a pull request: `pnpm check` and `pnpm e2e`, and `pnpm check:visual` when what the player or a component
  shows changes. Read its text report; take spot screenshots only for what its rules cannot judge. An allow-list entry
  needs a written reason.
- e2e servers take ports 4317, 4322, 4323, 8790 and 8791 (`e2e/support/env.ts`) and never reuse a running server:
  stop your own servers there first, or move the suite with `ASTL_E2E_PORT_OFFSET=100 pnpm e2e`.
- On GitHub, `ci.yml` runs the quick checks on every pull request. The browser tests, e2e, `check:visual` and the host
  app's browser tests run in `full.yml`, which maintainers start on a pull request's branch before its merge
  (`gh workflow run full.yml --ref <branch>`, once per head: a second run cancels the first) and which runs on main
  three times a day.

## A failure that may not be yours

- Read the first error, not the last: a port in use, a missing tool ("command not found"), or a Vite error overlay
  left by a parse error in another test file (later tests then time out with `<vite-error-overlay> intercepts pointer
  events`).
- A gate inside a pipe needs `set -o pipefail`: `pnpm check | tail` reports tail's success.
- Under load (other suites, builds) browser tests time out; browser tests have Vitest's 15 s limit. Run the failed file
  alone and check the machine's load before you blame a change, and never run a full suite beside another one.
- `pnpm check:visual` passes also with "ResizeObserver loop completed with undelivered notifications" in its log, where
  a clean run has none: look for it after a change of layout, and compare with a run on main before blaming the change.
- In CI, `full.yml` shards the browser tests by file, dealt in path order: the slowest file sets a shard's time. Split
  a heavy suite into sibling files named next to each other (`fixtures-1..4`, `matrix/width-*`).
- A flake is not fixed by retrying: reproduce it (a clock that moves 1 ms per read, a held-back response) until it
  fails every time, then fix the cause.

## A look in a real browser

Tests do not see everything. Before a pull request that changes what students or authors see, open what you changed:

- `pnpm dev` (every example and the docs site) or one example (`pnpm dev:static`, `dev:tiptap`, ...), and
  `pnpm host --keep` for what a host gets from the packed packages (a strict CSP, `::part()`, the editor in Node);
- light, dark and high contrast; 320, 768 and 1280 px; a 200% root font size; English and Polish; keyboard only;
- a page-error listener on (`window` `error` events), since some errors show only there.

Say in the pull request what you looked at and what looked wrong.
