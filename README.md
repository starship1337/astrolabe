<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/docs/public/astrolabe-on-dark.svg">
  <img src="apps/docs/public/astrolabe-on-light.svg" alt="" width="64">
</picture>

# Astrolabe

[![ci](https://github.com/starship1337/astrolabe/actions/workflows/ci.yml/badge.svg)](https://github.com/starship1337/astrolabe/actions/workflows/ci.yml)
Documentation: <https://astrolabe.starship.education>

Open-source TypeScript building blocks for interactive exercises: gaps, closed questions and more, with pages,
practice and test modes, accessible web components, Polish and English out of the box.

Astrolabe is deliberately generic. Use it as a script tag on a static page, behind your own backend, or inside your
own product, with its exercise editor on TipTap or with the WYSIWYG editor you already have.

One package has everything on by default: every built-in component, three looks, English and Polish, and the editor.
Every default is one option away ([quick start](apps/docs/src/content/docs/start/quick-start.mdx)).

```bash
npm install @astl/astrolabe
```

## Two ways to use it

**1. HTML with answers (no backend).** Write the exercise with its answers and add one script. The page grades in
the browser. Good for homework pages, blogs and quick practice; the answers are visible in the page source.

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@astl/astrolabe@0.39/dist/cdn/astrolabe.js"></script>

<astl-player locale="en">
  <astl-doc lang="en">
    <p>An elephant is <astl-gap id="g1" answer="grey"><astl-alt>gray</astl-alt></astl-gap>.</p>
    <astl-choice id="q1">
      <astl-prompt>How many legs does a spider have?</astl-prompt>
      <astl-option id="a" correct>Eight</astl-option>
      <astl-option id="b">Six</astl-option>
    </astl-choice>
  </astl-doc>
</astl-player>
```

**2. HTML + backend (answers stay on the server).** Compile the same source on your server, send only the view to
the browser and grade through a two-endpoint JSON protocol. Any language can implement it;
`@astl/astrolabe/server` does it for Node, Deno, Bun and Workers.

```ts
import { createEngine } from '@astl/astrolabe/server';

const engine = createEngine({ secret: process.env.ASTL_SECRET }); // every built-in; only compile needs the secret
const compiled = await engine.compile(source, { salt: 'exercise-42' });
// compiled.view -> public HTML for <astl-player>, compiled.key -> keep private, grade with engine.grade(key, answers)
```

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@astl/astrolabe@0.39/dist/cdn/astrolabe-player.js"></script>
<astl-player endpoint="/api/attempts/123" src="/v/3b1f....html"></astl-player>
```

## Author exercises

`<astl-editor>` is the exercise editor: TipTap with an insert menu, an inspector, a live issues list and a preview
that grades. With your own editor in its `slot="surface"`, TipTap is never loaded.

```html
<astl-editor components="astl-gap astl-choice"></astl-editor>
<script type="module">
  import { defineEditor } from '@astl/astrolabe/editor'; // or the script tag astrolabe-editor.js

  defineEditor();
  const editor = document.querySelector('astl-editor');
  editor.addEventListener('astl-editor-change', () => save(editor.value));
</script>
```

## Documentation

The docs site (Astro Starlight) lives in `apps/docs`: guides, the reference (with pages generated from the manifests,
catalogs and tokens), the TypeScript API, live examples and a playground. `pnpm dev:docs` serves it at
<http://localhost:4321>. Start with the guides:
[Quick start](apps/docs/src/content/docs/start/quick-start.mdx) ·
[HTML with answers](apps/docs/src/content/docs/guides/html-with-answers.md) ·
[HTML + backend](apps/docs/src/content/docs/guides/html-with-backend.md) ·
[Editor](apps/docs/src/content/docs/reference/editor.md) ·
[Any WYSIWYG editor](apps/docs/src/content/docs/guides/any-editor.md) ·
[Looks](apps/docs/src/content/docs/guides/looks.mdx) ·
[Write a component](apps/docs/src/content/docs/guides/custom-component.mdx)

The [examples](examples/README.md) run each way to use it on your machine, each with screenshots and what to try.

## Packages

| Package | What it does |
|---|---|
| `@astl/astrolabe` | Everything on by default: `@astl/astrolabe/engine`, `/player`, `/editor` and `/server` with every built-in, and the script-tag bundles in `dist/cdn/`: `astrolabe.js` (grades in the browser), `astrolabe-player.js` (server grading), `astrolabe-editor.js` (the editor) and `astrolabe.standalone.js` (all of it in one classic script). |
| `@astl/core` | Contracts (TypeScript interfaces) and the i18n runtime. No dependencies. |
| `@astl/engine` | Parse, sanitise, validate, compile (view + answer key + metadata) and grade. Runs anywhere: browser, Node, Deno, Bun, Workers. |
| `@astl/server` | Grading endpoint (check / submit) on the standard Fetch API. |
| `@astl/player` | `<astl-player>`: pages, practice and test modes, snapshots, accessible chrome. No answer logic. |
| `@astl/editor` | Authoring kit for any WYSIWYG editor: insert menu, inspector, issues, preview, a textarea adapter. No WYSIWYG engine. |
| `@astl/editor-tiptap` | `<astl-editor>`: the authoring kit around a TipTap surface, loaded only when no other editor is plugged in. |
| `@astl/components` | The built-in components (below), one folder per type. |
| `@astl/tokens` | Neutral `--astl-*` design tokens with light, dark and high-contrast themes, and the built-in looks. |
| `@astl/devkit` | `astl` CLI: validate, compile, conformance. |

## Components

<!-- components:start: generated from the manifests by apps/docs/scripts/summaries.mjs; run `pnpm fix` after changing a component -->

| Tag | Description | Graded | Variants |
|---|---|---|---|
| `astl-gap` (inline) | The student types a word, a number, a fraction or a formula. | yes | `inline` (default), `resizable`, `boxes` |
| `astl-choice` | The student picks one answer or several. | yes | `list` (default), `cards`, `row`, `grid` |
| `astl-select` (inline) | The student picks one answer inside the text. | yes | `dropdown` (default), `search`, `buttons`, `slashes` |
| `astl-true-false` | The student marks each statement true or false. | yes | `list` (default), `table` |
| `astl-order` | The student puts items in the right order, numbers them or builds a chain. | yes | `vertical` (default), `horizontal`, `numbers`, `chain` |
| `astl-categorise` | The student sorts cards into groups, or into two overlapping sets. | yes | `groups` (default), `venn` |
| `astl-match` | The student matches rows with columns or joins lines. | yes | `grid` (default), `lines` |
| `astl-word-bank` | Words the student puts into the gaps of the text. | no | none |
| `astl-drop` (inline) | The student puts a word from a word bank into the text. | yes | none |
| `astl-word-search` | Hidden words in a grid or a line of letters. | yes | none |
| `astl-memory` | The student turns two cards at a time and finds the pairs. | yes | none |
| `astl-crossword` | Words that cross in a grid of squares, or stand in rows whose marked letters spell a keyword, with numbered clues. | yes | none |
| `astl-timeline` | An axis of years or numbers with fields above it, in which the student picks the letters of events or numbers. | yes | none |
| `astl-arithmetic` | An addition, a subtraction or a multiplication in columns: students write the result digit by digit. | yes | none |
| `astl-color` | Students paint parts of a circle or a rectangle, or areas of a picture. | yes | none |
| `astl-flash-cards` | Cards to learn from, turned over one by one. | no | none |
| `astl-long-answer` | An answer in the student's own words, marked by the teacher. | no: answers for the teacher | none |
| `astl-drawing` | A sheet to draw, write and work out on, marked by the teacher. | no: answers for the teacher | none |
| `astl-upload` | A photo of the student's work, or a PDF, marked by the teacher. | no: answers for the teacher | none |
| `astl-recording` | Singing, a rhythm or reading aloud, marked by the teacher. | no: answers for the teacher | none |
| `astl-mark-words` | The student highlights or crosses out words or letters in a text, in several colours too. | yes | `highlight` (default), `strike` |
| `astl-callout` | A tip, information or a warning in a box. | no | none |
| `astl-hotspot` | The student picks the right places on a picture. | yes | none |
| `astl-image-drop` | The student puts labels on the zones of a picture. | yes | none |
| `astl-image-label` | The student writes a name for each pin on a picture. | yes | none |
| `astl-video` | A video file, or a YouTube or Vimeo video. | no | none |
| `astl-audio` | A sound to listen to, with an optional transcript. | no | none |

<!-- components:end -->

Variants change the presentation only, never the grading. Three looks ship: the default look, `playful` and
`notebook`; a look (or one of your own) styles a whole exercise or one component:
[Looks](apps/docs/src/content/docs/guides/looks.mdx).

## Principles

- **Contracts first.** Every boundary is a TypeScript interface in `@astl/core`; implementations are swappable.
- **One schema per component.** The manifest drives sanitising, validation, the view, the player and the editor.
- **Answers never leak by accident.** Views carry no answers, ids are opaque, results carry no key data.
- **Accessible and multilingual from day one.** WCAG 2.2 AA, keyboard alternatives, ICU plurals; the UI language and
  the content language are separate.
- **No lock-in.** No framework and no backend is required, and TipTap only loads when no other editor is plugged in.

## Develop

Needs Node 22.12+ (22.18+ for `pnpm host`, whose app runs TypeScript in Node) and pnpm (the version is pinned in
`package.json`; pnpm switches to it on its own).

| Command | What it does |
|---|---|
| `pnpm install` | install dependencies (once, and after pulling) |
| `pnpm browsers` | download Chromium for the browser tests (once) |
| `pnpm dev` | build everything and start all examples and the docs site; prints their URLs, Ctrl+C stops them |
| `pnpm dev:static` / `dev:server` / `dev:editor` / `dev:tiptap` / `dev:gallery` | start one example |
| `pnpm dev:docs` | the docs site with live examples and the playground on <http://localhost:4321> |
| `pnpm build` | build all packages and the script-tag bundles |
| `pnpm docs:build` | build the docs site into `apps/docs/dist/` (generated reference, API, search, llms.txt, link check) |
| `pnpm docs:deploy` | start the docs workflow (`docs.yml`) on `main`: GitHub Actions builds the site and deploys it to GitHub Pages; it also runs after each release |
| `pnpm test` | unit and component tests (Node + Chromium); `test:node`, `test:browser`, `test:watch` |
| `pnpm e2e` | end-to-end tests on the examples and the docs site (builds both first) |
| `pnpm check` | everything CI runs: lint, boundaries, logical CSS, types, tests, the packed packages, the host app on them |
| `pnpm check:pack` | build, then pack every public package as the release does and check the tarballs: their files, manifests and exports, the entries importing in Node, `astl` from its tarball |
| `pnpm host` | build and pack, then install the packages into a copy of [the host app](examples/host-app/) outside the repository, as a host installs a release, and run its checks: typecheck, seed, build, node tests, Playwright on its build, a smoke on Vite's dev server; `--node`: without a browser; `--published`: the release it pins, from npm; `--keep`: keep the copy to start it |
| `pnpm fix` | format and auto-fix lint issues |
| `pnpm changeset` | describe a change users of a public package notice: the version bump and a sentence for the changelogs ([RELEASING.md](RELEASING.md)) |
| `pnpm astl validate my-exercise.html --locale en` | check an exercise from the terminal (also `compile`, `conformance`) |
| `pnpm check:visual` | measure every dataset in every state in the DOM (overflow, contrast, targets, picks vs verdicts, styles alike across types); one line per failure |
| `pnpm screenshots` | screenshot every dataset in every state into `examples/gallery/shots/` |
| `pnpm screenshots:examples` | build, then retake the screenshots of the examples' READMEs (`examples/<name>/screenshots/`) |
| `pnpm clean:build` | delete build output (`pnpm clean` is pnpm's own command and removes node_modules) |

Rules for contributors and coding agents: [AGENTS.md](AGENTS.md). Contributions need a DCO sign-off
([CONTRIBUTING.md](CONTRIBUTING.md)).

## Licence

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
