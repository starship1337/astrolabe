# Docs and examples

The docs and the examples are part of every change users notice: a pull request that changes what the packages do
updates them in the same change, or it is not done.

## What lives where

| What | Where | How it stays current |
|---|---|---|
| The docs site (Astro Starlight), https://astrolabe.starship.education | `apps/docs` | hand-written pages in `src/content/docs/`: `start/`, `guides/`, `reference/`, `examples/`, `decisions/`, `playground.mdx` |
| Component, element, issue-code, token and style-template reference | `apps/docs/src/content/docs/reference/generated/` (gitignored) | written on every `dev` and `build` by `apps/docs/scripts/generate-reference.mjs` from the manifests (doc comments included), catalogs, editor descriptors, fixtures and tokens: never edited or committed |
| The API reference | `apps/docs/src/content/docs/reference/api/` (gitignored) | TypeDoc, from the packages' exports and their doc comments |
| The README's components table and `llms.txt` | `README.md` (between its markers), `llms.txt` | `pnpm fix` (`apps/docs/scripts/summaries.mjs`); `pnpm lint` fails while they are stale |
| The CDN addresses of the snippets (`@astl/astrolabe@<minor>/dist/cdn/...`) | `README.md`, `packages/astrolabe/README.md`, `RELEASING.md`, the hand-written docs pages, `apps/docs/src/lib/examples.ts` | they name the umbrella's minor: `pnpm fix` and the version pull request write it (`apps/docs/scripts/cdn-pins.mjs`), `pnpm lint` fails on any other |
| Architecture decisions | `apps/docs/src/content/docs/decisions/` | one record per decision, numbered, listed in `index.md` |
| The examples | `examples/<name>/` | a README each (what to try, what it uses, where its docs are) with screenshots; e2e specs run them |
| The host app | `examples/host-app/` | a project of its own on the packed packages: `pnpm host` |
| The changelogs | `packages/*/CHANGELOG.md` | written from changesets at release ([RELEASING.md](../RELEASING.md)): never by hand |

## What to update with which change

| Change | Update |
|---|---|
| A new component, variant, attribute, child or starter | the manifest's doc comments, `a11y` and `cssParts`, the editor descriptor and its messages; `pnpm fix`; a dataset that shows it (the reference's live example and the gallery come from fixtures); a guide when it brings a new idea |
| A layout element, or a document or page attribute | the content format reference (`reference/content-format.mdx`) with an example that validates, and the authoring kit's insert menu |
| A public API: an export, an option, an event, an attribute of `<astl-player>` or `<astl-editor>` | its reference page (`reference/player.md`, `editor.md`, `authoring-kit.md`, `server.md`, `contracts.md`), the doc comments TypeDoc reads, the quick start when a default changes, and every example that uses it |
| The grading protocol | `reference/protocol.md`, `examples/node-server`, the host app and `@astl/server` together |
| Tokens, parts or looks | `guides/looks.mdx`; the token pages are generated |
| Strings, locales or plural rules | `guides/i18n.md` |
| Anything about answers reaching a view, sanitising or the CSP | `guides/security.md` (and [SECURITY.md](../SECURITY.md) when a class of report changes) |
| Keyboard, screen reader or contrast behaviour | `guides/accessibility.md` and the manifest's `a11y` |
| A change of architecture or of a boundary | a new decision record (the next number, a row in `decisions/index.md`), or an amendment line in the record it changes |
| Something hosts must do differently | the host app, in the same pull request, and a changeset that says what hosts change |
| Anything users of a public package notice | a changeset (`pnpm changeset`) |

## Examples

- Every example runs from the repository root (`pnpm dev` starts them all and prints their addresses) and keeps
  working: e2e specs run them on production builds (`e2e/static-html.spec.ts`, `node-server.spec.ts`,
  `tiptap-editor.spec.ts`, `book.spec.ts`, `notebook.spec.ts` and others).
- An example's README says what to try. When a change alters what it shows, retake its pictures with
  `pnpm screenshots:examples` and look at them before committing.
- The host app (`examples/host-app`) uses Astrolabe as a product does: installed from the packed packages, outside the
  workspace, with its own tools, under a strict CSP. `pnpm host` checks every release candidate through it and CI
  checks every release from npm. When a change is something hosts must adopt (a new option, a changed default, a
  renamed part), change the host app in the same pull request; its pinned version moves only at release
  (`scripts/version.mjs`).
- Examples use only public entries (`@astl/astrolabe/...` or the script-tag bundles), as a host would: never a path
  into `packages/`.

## Writing docs

- Plain English, short sentences, one idea each. Say what works today: no counts that change ("22 components"), no
  promises of what is not built.
- Every code example of exercise HTML validates (`pnpm astl validate`), and every snippet uses public entries.
- Feedback on wording applies to every copy of the same text: the docs, the README, the package descriptions.
- No em dash characters; use "-".
- Check the site before a pull request that touches it: `pnpm dev:docs` for a look, `pnpm docs:build` (the generated
  reference, the API, search, `llms.txt` and the link check), and the docs e2e specs (`e2e/docs.spec.ts`,
  `e2e/docs-a11y.spec.ts`).
- The site is deployed by `docs.yml` after each release that published, so docs merged before a release go live with
  it. Maintainers can deploy it by hand from main (`pnpm docs:deploy`).
