---
title: Style templates
description: Give a whole exercise or single components a named look (playful, notebook, calm or your own) through tokens and ::part(), without touching grading or accessibility.
---

A style template is a named look: design token overrides for the light and the dark theme, plus `::part()`
declarations for components. Hosts register templates (trusted code, like their own CSS); exercises only name them.
A template never changes behaviour or grading, and it never applies in the high contrast theme or under forced
colours.

## Pick a look

Authors write `style-template` on `<astl-doc>` for the whole exercise, or on one component:

```html
<astl-doc lang="en" style-template="notebook">
  <p>A young cat is called a <astl-gap id="cat" answer="kitten"></astl-gap>.</p>
  <astl-choice id="sky" style-template="playful" variant="cards">
    <astl-prompt>What colour is a clear sky at noon?</astl-prompt>
    <astl-option id="blue" correct>Blue</astl-option>
    <astl-option id="green">Green</astl-option>
  </astl-choice>
</astl-doc>
```

- **The closest one wins:** the component's template, then the document's, then the player's default, which the host
  sets with `<astl-player style-template="calm">` (or the `styleTemplate` property).
- **Scopes.** The document's template styles the whole player: the exercise canvas and the chrome (page navigation,
  timer, buttons, result). A component's template styles that element and everything inside it. Tokens a component
  template does not set come from the document's template.
- **Themes.** Templates have light and dark values; with `theme="auto"` they follow `prefers-color-scheme` like the
  themes do (a value set for light only never reaches a dark system). In `theme="hc"` and under
  `forced-colors: active` nothing of a template applies, so readers who need high contrast always get it, and under
  `prefers-reduced-motion: reduce` durations stay zero whatever a template sets.
- **Templates win over host tokens.** A template's values apply inside the player, over `--astl-*` values the host
  sets on `<astl-player>` itself ([Theming](/guides/theming/)). To adjust a built-in look, register your own template
  under another name.
- **Unknown names are ignored.** A name the player does not know, or a template not made for that place (a
  component-only template on `<astl-doc>`, a template limited to other tags), changes nothing. The engine reports it as
  the warning `STYLE_TEMPLATE_UNKNOWN` with `{ name, tag }` and keeps the attribute in the view, so a player that knows
  more templates can still use it.

The built-in templates, with their colours and contrast ratios: [Built-in style templates](/reference/style-templates/).

## Register templates

Pass the same list to the player, the engine and the authoring kit:

```ts
import { builtInStyleTemplates } from '@astrolabe/tokens';
import { definePlayer } from '@astrolabe/player';
import { createEngine } from '@astrolabe/engine';
import { createAuthoring } from '@astrolabe/editor';

const styleTemplates = [...builtInStyleTemplates, myTemplate];

definePlayer({ elements, styleTemplates }); // players apply them
const engine = createEngine({ components, secret, styleTemplates }); // validation knows them
const authoring = createAuthoring({ engine, descriptors, elements, locale: 'en', styleTemplates }); // the inspector offers them
```

- `definePlayer` can be called again with more templates; players that are already on the page restyle at once. A name
  that another template already took throws (two copies of a bundle would otherwise mix silently).
- `createEngine` throws for a name registered twice or a name that is not lowercase kebab-case (1 to 40 characters,
  starting with a letter).
- Both script-tag bundles, `astrolabe.js` and `astrolabe-player.js`, register `builtInStyleTemplates` on load (and
  `astrolabe.js` gives them to its in-browser engine). Both also export `builtInStyleTemplates` and `definePlayer`,
  so a page can add its own templates.

## In the authoring kit

The inspector shows **Look** after every component's own fields (with "Same as the exercise" to remove it), listing
the templates allowed for that tag, labelled from the templates' catalogs. With the cursor outside every component it
shows **Look of the whole exercise** for `<astl-doc>`. `<astl-preview>` plays the exercise with the templates, the way a
student sees it. Without templates, the kit offers no look controls.

## Write a template

```ts
import type { StyleTemplate } from '@astrolabe/core';

export const storybook: StyleTemplate = {
  name: 'storybook',
  version: 1,
  scopes: ['document', 'component'],
  messages: 'acme.style.storybook',
  catalogs: [
    {
      namespace: 'acme.style.storybook',
      locale: 'en',
      messages: { label: 'Storybook', description: 'Round cards and a book face.' },
    },
    {
      namespace: 'acme.style.storybook',
      locale: 'pl',
      messages: { label: 'Bajka', description: 'Okrągłe karty i książkowa czcionka.' },
    },
  ],
  tokens: { 'font-display': 'Georgia, serif', 'radius-m': '14px', 'radius-l': '20px' },
  light: { accent: '#7a2fb3', focus: '#7a2fb3', selected: '#0b6b70', 'selected-soft': '#e2f5f5' },
  dark: { accent: '#d0a8ff', focus: '#d0a8ff', selected: '#72d7da', 'selected-soft': '#11333a' },
  parts: { 'astl-choice': { option: { 'box-shadow': '0 2px 0 var(--astl-line)' } } },
};
```

| Field | Meaning |
|---|---|
| `name` | What authors write in `style-template`: lowercase kebab-case, 1 to 40 characters, starting with a letter. Keep it apart from variant names such as `cards`. |
| `version` | Bump it when the look changes visibly; exercises keep naming the template. |
| `scopes` | `document`, `component` or both. |
| `components` | Tags it supports at the component scope; leave it out for every registered component. |
| `messages`, `catalogs` | The i18n namespace and its catalogs, with a `label` (the inspector's option) and a one-line `description`, in every UI locale you support. |
| `tokens` | Token overrides for light and dark, by token name without `--astl-` ([Design tokens](/reference/tokens/)). |
| `light`, `dark` | Overrides on top of `tokens` for one theme. |
| `parts` | `::part()` declarations by component tag, then part name (the manifest's `cssParts`, listed on each [component page](/reference/components/)). |

Rules the player enforces:

- **Part properties are limited** to shape, spacing and type: corner radii, `box-shadow`, padding, gaps,
  `font-family`, `font-style`, `letter-spacing` and `line-height` (`PART_PROPERTIES` in `@astrolabe/tokens`). A
  `::part()` rule from outside beats the component's own styles, so borders, outlines, colours, display and text size
  stay with the component: they carry the verdict border styles, focus rings, selection and contrast. Other
  properties are dropped.
- **Values must be safe:** a value with `{`, `}`, `;`, `<`, `>`, a backslash, a line break, a comment opener, an
  unclosed quote or unbalanced `( )` or `[ ]` is dropped, so a template can never break the stylesheet around it.
- Write part values with tokens (`var(--astl-line)`), so they follow the theme.

Colours: a template may set a few colour tokens, as above, or the whole scheme, as the built-ins do. The colours it
leaves out come from the scheme around it, and a component template's text also sits on the backgrounds of the scope
around it, where the component paints none; the check below covers both.

## Check it in CI

`checkStyleTemplate` from `@astrolabe/tokens` returns the problems of a template (an empty list when it is fine): the
name, version, scopes, component tags, messages, token names, unsafe values, colours that are not `#rgb` or `#rrggbb`
(their contrast cannot be checked), part properties and names, accessible minimums (`--astl-target-min` at least 44px,
`--astl-focus-width` 2px, `--astl-outline-width` 1px and text sizes 14px, written in px or rem), and contrast. Every
text pair must reach 4.5:1 and every
border, focus ring and verdict colour 3:1, in light and in dark (the pairs are on the [Design tokens](/reference/tokens/#contrast)
page); component templates are also checked against the backgrounds around them.

```ts
import { builtInManifests } from '@astrolabe/components/manifests';
import { builtInStyleTemplates, checkStyleTemplate } from '@astrolabe/tokens';

// Tags and part names must exist in the manifests.
expect(checkStyleTemplate(storybook, { manifests: builtInManifests })).toEqual([]);
// The same template on components inside an exercise that uses a built-in look.
for (const around of builtInStyleTemplates) {
  expect(checkStyleTemplate(storybook, { within: [around] })).toEqual([]);
}
```

`contrastRatio(a, b)` (WCAG 2) and `templateColors(theme, templates)` (the colours of a theme with templates applied in
order) are exported for your own checks.

## How it works

Every `<astl-player>` adopts one generated stylesheet, shared by all players on the page and rebuilt in place when
registrations change. The document's template is mirrored on the player's root as `data-style-template`; the host's
default matches the player's own `style-template` attribute and applies only when the view names no document
template the player knows. Cascade layers order the scopes (player default, then document, then component), every
rule excludes `[data-theme="hc"]`, and the whole sheet sits inside `@media (forced-colors: none)`. Constructed
stylesheets are not inline styles, so templates work under the strict Content Security Policy of the
[security guide](/guides/security/).

More ways to change the look: [Theming](/guides/theming/). How components change their behaviour instead:
[Variants and versions](/guides/variants-and-versions/).
