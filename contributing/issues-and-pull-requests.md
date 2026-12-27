# Issues and pull requests

How to write an issue, decide where a fix belongs, label it and describe a pull request. Security reports never go
into an issue: [SECURITY.md](../SECURITY.md).

## Before you open an issue

- Search the open and closed issues first.
- One problem or one feature per issue. A large piece of work is an epic: one issue that lists its parts, each its own
  issue.
- Describe it in Astrolabe's own terms: a source and an example page, the playground or the host app that show it,
  not a product's screens. Anyone must be able to reproduce it with Astrolabe alone.

## A bug

- **Title**: where, then what a user sees ("Player: after Next or Back the new page starts in the middle of the
  screen").
- **What happened**: the smallest source that shows it (in a code block), where it ran, the browser, the width, the
  theme, the UI locale and the version. The values or events that show it, when you have them.
- **Expected:** one line for each thing that should happen instead. Each becomes an assertion in the fix's tests.
- **A picture** when it is visual, rendered with Astrolabe alone.
- **Where the fault is**, when you know it (below).

## A feature or an enhancement

Use these sections, in this order:

- `## Problem`: who needs what and why, and what exists today (the files, options or elements involved).
- `## Proposal`: the content format, the engine (validation, compile, grading), the player, the editor, keyboard and
  screen readers (an alternative for anything shown by colour, pointer or picture alone), both UI languages.
- `## Open questions`: what the maintainers must decide.
- `## Scenarios` (when behaviour needs them): Given / When / Then.
- `## Acceptance criteria`: checkboxes for the format, the engine, the player, the editor, the docs and the tests at
  their level ([testing.md](testing.md)).
- `## Authoring tools`, with this checkbox:

  ```markdown
  - [ ] Everything that authoring tools read is updated in the same change, so editors and agents learn the new
        element or option from the release: the component's manifest (its documentation, attributes, children and
        ready snippets) or, for a layout element or a document or page attribute, the content format reference with an
        example that validates.
  ```

## Where the fault is

Decide where the fault is before you write a fix, and say it in one line in the issue and in the pull request: a fix in
the wrong place comes back.

- **Astrolabe's** when its own code or shadow DOM draws or does the wrong thing, so any host would see it: fix it here,
  with its test.
- **The host's** when it is the host's page, styles, data or server, or when Astrolabe offers a knob (an attribute, a
  token, a part, an option) that the host does not use.
- When a host needs something no knob offers, the fix is a new knob in Astrolabe, never a host rule that reaches into a
  component's internals: the next release moves them, and the rule breaks or doubles what Astrolabe draws.

## Labels

- Exactly one type: `bug`; `feature` (a new component, element or capability, including variants of a component that
  does not exist yet); `enhancement` (a new variant, option or behaviour of an existing one).
- What it is about: `components`, `layout`, `maths`.
- Where the work lands: `engine` (format, validation, compile, grading, a component's definition), `player`, and
  `editor` only when the issue scopes editor work.
- `interactions`: a new way for students to answer (controls, keyboard, pointer, touch). Variants that only change
  presentation do not get it.
- `accessibility`: only for an issue that designs an alternative to content shown by colour, pointer or picture alone;
  every issue meets WCAG 2.2 AA anyway.
- `i18n`, `testing`, `release/ci` and `documentation` as their descriptions say. Maintainers set `good first issue`,
  `help wanted` and `priority: high` (to do before the others of its milestone).

## Pictures

Contributors attach pictures in GitHub. Maintainers keep the pictures of issues on the orphan branch `issue-assets` (a
folder per topic) and those of pull requests on a branch `pr-assets/<number>`, linked by their raw address: never on
main.

## Pull requests

- One topic per pull request, on a branch rebased onto main: main moves only by fast-forward, so rebase instead of
  merging main into your branch.
- **Title**: what users get, in plain words.
- **Commits**: `type(scope): what and why` (`feat`, `fix`, `test`, `docs`, `refactor`, `style`, `build`, `chore`),
  each signed off ([CONTRIBUTING.md](../CONTRIBUTING.md)).
- **Description**, in this order:
  - the change in a sentence or two, and `Closes #<issue>`;
  - `## Seen` (a bug): what happened, where, and the events or values that show it;
  - `## Where the fault is, and why here`;
  - `## The fix` or `## What changes`;
  - `## Tests`: each new test and what it proves, each failing on main;
  - `## Checks`: what ran on the branch (`pnpm check`, `pnpm e2e`, `pnpm check:visual`, the bundle budgets) with their
    counts, and what was not checked and why.
- In the same pull request: the docs and examples ([docs-and-examples.md](docs-and-examples.md)), the authoring tools'
  sources, and a changeset when users of a public package notice the change ([RELEASING.md](../RELEASING.md)).
- A new dependency needs a one-line reason, an exact version in `pnpm-workspace.yaml` and a release older than 14 days.
- Before the merge a maintainer runs `full.yml` on the branch ([testing.md](testing.md#when-to-run-what)). Fix what
  fails in a new commit on the same branch.
