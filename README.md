# Astrolabe

Open-source TypeScript building blocks for interactive exercises: gaps, closed questions and more, with pages,
practice and test modes, accessible web components, Polish and English out of the box.

Astrolabe is deliberately generic. Use it as a script tag on a static page, behind your own backend, or inside your
own product with the WYSIWYG editor you already have.

## Two ways to use it

**1. HTML with answers (no backend).** Write the exercise with its answers and add one script. The page grades in
the browser. Good for homework pages, blogs and quick practice; the answers are visible in the page source.

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@astrolabe/cdn@0.1/dist/astrolabe.js"></script>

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
the browser and grade through a two-endpoint JSON protocol. Any language can implement it; `@astrolabe/server` does
it for Node, Deno, Bun and Workers.

```ts
import { createEngine } from '@astrolabe/engine';
import { builtInDefinitions } from '@astrolabe/components/definitions';

const engine = createEngine({ components: builtInDefinitions, secret: process.env.ASTL_SECRET! });
const compiled = await engine.compile(source, { salt: 'exercise-42' });
// compiled.view -> public HTML for <astl-player>, compiled.key -> keep private, grade with engine.grade(key, answers)
```

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@astrolabe/cdn@0.1/dist/astrolabe-player.js"></script>
<astl-player endpoint="/api/attempts/123" src="/v/3b1f....html"></astl-player>
```

## Documentation

The docs site (Astro Starlight) lives in `apps/docs`: guides, the reference (with pages generated from the manifests,
catalogs and tokens), the TypeScript API, live examples and a playground. `pnpm dev:docs` serves it at
<http://localhost:4321>. Start with the guides:
[HTML with answers](apps/docs/src/content/docs/guides/html-with-answers.md) ·
[HTML + backend](apps/docs/src/content/docs/guides/html-with-backend.md) ·
[Any WYSIWYG editor](apps/docs/src/content/docs/guides/any-editor.md) ·
[Write a component](apps/docs/src/content/docs/guides/custom-component.mdx)

## Packages

| Package | What it does |
|---|---|
| `@astrolabe/core` | Contracts (TypeScript interfaces) and the i18n runtime. No dependencies. |
| `@astrolabe/engine` | Parse, sanitise, validate, compile (view + answer key + metadata) and grade. Runs anywhere: browser, Node, Deno, Bun, Workers. |
| `@astrolabe/server` | Grading endpoint (check / submit) on the standard Fetch API. |
| `@astrolabe/player` | `<astl-player>`: pages, practice and test modes, snapshots, accessible chrome. No answer logic. |
| `@astrolabe/editor` | Authoring kit for any WYSIWYG editor: insert menu, inspector, issues, preview, a textarea adapter. |
| `@astrolabe/components` | The built-in components (below), one folder per type. |
| `@astrolabe/tokens` | Neutral `--astl-*` design tokens with light, dark and high-contrast themes. |
| `@astrolabe/devkit` | `astl` CLI: validate, compile, conformance. |
| `@astrolabe/cdn` | Script-tag bundles: `astrolabe.js` (grades in the browser) and `astrolabe-player.js` (server grading). |

## Components

| Tag | What the student does | Variants |
|---|---|---|
| `astl-gap` (inline) | Types a word or a number in the text. | `inline` (default), `resizable` |
| `astl-choice` | Picks one answer or several. | `list` (default), `cards` |
| `astl-select` (inline) | Picks one answer from a list inside the text. | `dropdown` (default), `search` |
| `astl-true-false` | Marks each statement true or false. | none |
| `astl-order` | Puts items in the right order. | `vertical` (default), `horizontal` |
| `astl-categorise` | Sorts cards into groups. | none |

Variants change the presentation only, never the grading. Style templates (`playful`, `notebook`, `calm` or your own)
give a whole exercise or one component a named look:
[Style templates](apps/docs/src/content/docs/guides/style-templates.md).

## Principles

- **Contracts first.** Every boundary is a TypeScript interface in `@astrolabe/core`; implementations are swappable.
- **One schema per component.** The manifest drives sanitising, validation, the view, the player and the editor.
- **Answers never leak by accident.** Views carry no answers, ids are opaque, results carry no key data.
- **Accessible and multilingual from day one.** WCAG 2.2 AA, keyboard alternatives, RTL, ICU plurals; the UI language
  and the content language are separate.
- **No lock-in.** No WYSIWYG engine, no framework, no backend is required.

## Develop

Needs Node 22.12+ and pnpm (the version is pinned in `package.json`; pnpm switches to it on its own).

| Command | What it does |
|---|---|
| `pnpm install` | install dependencies (once, and after pulling) |
| `pnpm browsers` | download Chromium for the browser tests (once) |
| `pnpm dev` | build everything and start all examples and the docs site; prints their URLs, Ctrl+C stops them |
| `pnpm dev:static` / `dev:server` / `dev:editor` / `dev:tiptap` / `dev:gallery` | start one example |
| `pnpm dev:docs` | the docs site with live examples and the playground on <http://localhost:4321> |
| `pnpm build` | build all packages and the script-tag bundles |
| `pnpm docs:build` | build the docs site into `apps/docs/dist/` (generated reference, API, search, llms.txt, link check) |
| `pnpm test` | unit and component tests (Node + Chromium); `test:node`, `test:browser`, `test:watch` |
| `pnpm e2e` | end-to-end tests on the examples and the docs site (builds both first) |
| `pnpm check` | everything CI runs: lint, boundaries, logical CSS, types, tests |
| `pnpm fix` | format and auto-fix lint issues |
| `pnpm astl validate my-exercise.html --locale en` | check an exercise from the terminal (also `compile`, `conformance`) |
| `pnpm screenshots` | screenshot every dataset in every state into `examples/gallery/shots/` |
| `pnpm clean:build` | delete build output (`pnpm clean` is pnpm's own command and removes node_modules) |

Rules for contributors and coding agents: [AGENTS.md](AGENTS.md). Contributions need a DCO sign-off
([CONTRIBUTING.md](CONTRIBUTING.md)).

## Licence

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
