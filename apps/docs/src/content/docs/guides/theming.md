---
title: Theming
description: Brand the player and the authoring kit with --astl-* tokens, pick a theme, style the page around them and use ::part().
---

The player and the authoring kit render in their own shadow roots, so your page CSS cannot break them. You style
them through three documented surfaces: **design tokens** (`--astl-*` custom properties), **themes** and **parts**.
For named looks that authors pick per exercise or per component (playful, notebook, calm or your own), register
[style templates](/guides/style-templates/): they use the same tokens and parts.

## Tokens

Every colour, font, size, space, radius, width and duration is a token. The full list with values, swatches and
contrast ratios: [Design tokens](/reference/tokens/).

Each element carries the tokens on its own host, so override them **on the element itself**. A value set on a parent
(such as `body`) does not reach inside.

```css
astl-player,
astl-insert-menu,
astl-inspector,
astl-issues,
astl-preview {
  --astl-accent: #6b2fb3;
  --astl-focus: #5a2599;
  --astl-font-body: "Atkinson Hyperlegible", system-ui, sans-serif;
  --astl-radius-m: 12px;
  --astl-target-min: 48px;
}
```

Component elements (`<astl-gap>`, `<astl-choice>`) sit inside the player and inherit its tokens, so one rule on
`astl-player` styles them too.

A rule without a theme selector applies to every theme. To change one theme only, add its attribute (the player
writes its theme to `data-theme`):

```css
astl-player[data-theme="dark"] {
  --astl-accent: #c7a6ff;
}
@media (prefers-color-scheme: dark) {
  astl-player[data-theme="auto"] {
    --astl-accent: #c7a6ff;
  }
}
```

When you change colours, keep the contrast the themes guarantee: text on its backgrounds at least 4.5:1 (7:1 in high
contrast), and borders, focus rings and verdict colours at least 3:1. The [token reference](/reference/tokens/#contrast)
lists every pair that has to hold; `--astl-on-accent` on `--astl-accent`, for example, is the text of the primary
button.

## Themes

| Theme | What it is |
|---|---|
| `light` | the default of the kit elements |
| `dark` | light text on dark surfaces |
| `hc` | high contrast: black on white, every text pair at least 7:1, selection marked with a bar and bold text |
| `auto` | the default of the player: `light` or `dark`, following `prefers-color-scheme` |

- `<astl-player theme="hc">` picks the player's theme; it writes the value to its own `data-theme`.
- The kit elements read `data-theme` directly: `<astl-inspector data-theme="dark">`. `<astl-preview>` passes its
  theme on to the player inside it.
- Under `forced-colors: active` (Windows high contrast), every colour token becomes a system colour, whatever the
  theme. Under `prefers-reduced-motion: reduce`, both durations become `0ms`.

## The page around the player

To style your own page with the same tokens:

- With the script-tag bundles, link `astrolabe.css` from `astrolabe` (`dist/cdn/`). It sets the tokens on `:root` and on
  `.astl-theme`, with the same `data-theme` values:

  ```html
  <html data-theme="auto">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/astrolabe@0.1/dist/cdn/astrolabe.css" />
  ```

- With a bundler, write the stylesheet for any selector with `tokensCss` from `@astrolabe/tokens`, as the authoring
  kit example does:

  ```ts
  import { tokensCss } from '@astrolabe/tokens';

  const style = document.createElement('style');
  style.textContent = tokensCss(':root');
  document.head.prepend(style);
  ```

`tokensCss(selector)` writes the light values on the selector, the `data-theme="dark"`, `"hc"` and `"auto"` rules,
system colours for `forced-colors: active` and zero durations for `prefers-reduced-motion: reduce`. Then use the
properties in your CSS, for example `background: var(--astl-canvas)`.

## Parts

Parts are named elements inside a shadow root that you can style with `::part()`.

| Element | Parts |
|---|---|
| `<astl-player>` | `player` (the root), `header` (page counter, progress, timer), `canvas` (the exercise), `result` (score and counts), `footer` (navigation and actions), `problem-details` (the errors of an invalid source) |
| `<astl-insert-menu>` | `root`, `title`, `button`, `icon` |
| `<astl-inspector>`, `<astl-issues>` | `root`, `title` |
| `<astl-preview>` | `root`, `title`, `button`, `player` (the `<astl-player>` inside) |

```css
astl-player::part(result) {
  border-inline-start: 4px solid var(--astl-accent);
}
astl-preview::part(root) {
  border-radius: 0;
}
```

Each component also declares part names in its manifest (`cssParts`), for example `input` and `verdict` on
`<astl-gap>`; the [component reference](/reference/components/) lists them. The player mounts components inside
its own shadow root, so these parts are reachable only where you place a component element in a scope of your
own. Inside `<astl-player>`, style components through the tokens, or through the `parts` of a
[style template](/guides/style-templates/#write-a-template).

## What to avoid

- Raw colours inside elements: change tokens instead, so all themes and forced colours keep working.
- Hiding the verdict icon, word or border style: verdicts must never depend on colour alone.
- Shrinking `--astl-target-min` below 44px or removing the focus ring (`--astl-focus`, `--astl-focus-width`).
