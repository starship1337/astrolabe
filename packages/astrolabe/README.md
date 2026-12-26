# @astl/astrolabe

Astrolabe with everything on by default: the engine, player, editor and server entries wired with the built-in
components and looks, plus the script-tag bundles in `dist/cdn/` (`astrolabe.js` grades in the browser,
`astrolabe-player.js` plays views graded by a server, `astrolabe-editor.js` is the exercise editor,
`astrolabe.standalone.js` is all of it in one classic script).

## Install

```sh
npm install @astl/astrolabe
```

## Use it from plain HTML

No install: one script tag, and the exercise is HTML with its answers in it. The page grades in the browser.

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@astl/astrolabe@0.36/dist/cdn/astrolabe.js"></script>

<astl-player locale="en">
  <astl-doc lang="en">
    <p>An elephant is <astl-gap id="g1" answer="grey"><astl-alt>gray</astl-alt></astl-gap>.</p>
  </astl-doc>
</astl-player>
```

`astrolabe-player.js` (views graded by your server), `astrolabe-editor.js` (the editor) and `astrolabe.css` (the
tokens for the page) sit in the same folder. These modules load each component when a page first uses it.

Everything in one file, the editor and the styles included: `astrolabe.standalone.js` is a classic script (no
`type="module"`) that loads nothing else and puts its exports on `window.Astrolabe`. To host it yourself, download it
from the [latest GitHub release](https://github.com/starship1337/astrolabe/releases/latest/download/astrolabe.standalone.js).

```html
<script src="https://cdn.jsdelivr.net/npm/@astl/astrolabe@0.36/dist/cdn/astrolabe.standalone.js"></script>
```

## Use it with a bundler or on a server

Each entry comes wired with every built-in:

| Entry | What it gives |
|---|---|
| `@astl/astrolabe/player` | `definePlayer()`: `<astl-player>` with every built-in element and look |
| `@astl/astrolabe/editor` | `defineEditor()`: `<astl-editor>`, the exercise editor |
| `@astl/astrolabe/engine` | `createEngine()`: validate, compile and grade with every built-in component |
| `@astl/astrolabe/server` | the engine and `createGradingHandler`, the grading endpoint |
| `@astl/astrolabe/writing` | the formatted answers students hand in: read one, or show it as HTML |
| `@astl/astrolabe/drawing` | the drawings students hand in: read one, or show it as an SVG picture |
| `@astl/astrolabe/brief` | an open answer with its question, model answer and criteria as JSON, for a person or a model that grades it |

```ts
import { definePlayer } from '@astl/astrolabe/player';

definePlayer(); // <astl-player> with every built-in element, look and style template
```

## This package or the single ones

Start here. The single `@astl/*` packages take explicit lists instead of defaults: pick them when you want only some
of the components, or only one part, such as the engine on a server.

Documentation: <https://astrolabe.starship.education/start/quick-start/>

## License

Apache-2.0, see [LICENSE](https://github.com/starship1337/astrolabe/blob/main/LICENSE).
