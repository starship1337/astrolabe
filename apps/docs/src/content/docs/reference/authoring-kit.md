---
title: Authoring kit
description: "@astrolabe/editor - createAuthoring, the four kit elements, the textarea adapter, scanElements and inspector changes."
---

`@astrolabe/editor` adds the Astrolabe parts of an editor to the WYSIWYG editor you already have: an insert menu, an
inspector for answers and settings, a live issues list and a preview that grades. Your editor connects through one
interface, `EditorAdapter`. How to use it: [Any WYSIWYG editor](/guides/any-editor/). The kit assembled around a
surface, ready to use, is [`<astl-editor>`](/reference/editor/); a running example on a textarea:
[Authoring kit](/examples/authoring-kit/).

## createAuthoring

`createAuthoring(options)` returns the editor-independent logic (no DOM, so it also runs in workers, servers and
agent tools).

| Option | Type | Meaning |
|---|---|---|
| `engine` | `Engine` | validates and compiles; give it a throw-away secret such as `'editor-preview-only-key'` |
| `descriptors` | `EditorDescriptor[]` | one per component authors can insert and inspect; each tag must be registered in the engine |
| `elements` | `ElementEntry[]` | player elements for `<astl-preview>`, eager or lazy |
| `locale` | `string` | the author's UI locale: labels, issues, template texts |
| `catalogs` | `MessageCatalog[]` | more or overriding messages (any namespace), for example another locale |
| `styleTemplates` | `StyleTemplate[]` | looks the inspector offers per component and for the document, rendered by `<astl-preview>` ([Looks](/guides/looks/)); the inspector also offers each type's [variants](/guides/variants-and-versions/#variants) |

| Member | Returns | Meaning |
|---|---|---|
| `instantiate(tag, source)` | `string` | the descriptor's template with a fresh id: `<idPrefix>-<n>`, the smallest n `source` does not use; `{{t:key}}` becomes an escaped message; with a `companion`, its attribute names the first such element of `source` (or the one `withCompanion` adds) |
| `withCompanion(tag, source)` | `string \| null` | for a descriptor with a `companion` (`{ tag, attribute }`, a gap and its word bank): `source` with that tag's template at the end of the document when it has no such element yet; else `null`. `<astl-insert-menu>` applies it after an insert and keeps the new element selected |
| `inspect(elementHtml)` | `InspectorModel \| null` | the inspector model of one component element: `{ tag, id, label, icon, fields }` |
| `inspectDocument(source)` | `InspectorModel \| null` | the look of the whole exercise: a `style-template` field for `<astl-doc>`; `null` when no template allows the document scope and none is written ([Looks](/guides/looks/#pick-a-look)) |
| `update(elementHtml, change)` | `string` | the element with one `InspectorChange` applied; everything else stays byte-identical |
| `validate(source)` | `ValidationReport` | `{ ok, issues }` from the engine |
| `describe(issue)` | `string` | an issue as a sentence in the authoring locale |
| `assignIds(source)` | `string` | `source` with fresh ids on pages and components that lack one |
| `outline(source)` | `Outline` | pages, their components and error and warning counts |
| `preview(source)` | `Promise<PreviewResult>` | compiles with a random per-session salt and grades locally (`{ ok, view, checker, issues }`) |
| `descriptor(tag)` | `EditorDescriptor \| null` | the descriptor of a tag |
| `t(namespace, key, params?)` | `string` | a message in the authoring locale |
| `engine`, `locale`, `descriptors`, `elements` | | the options |

### Inspector changes

```ts
type InspectorChange =
  | { kind: 'attribute'; name: string; value: string | boolean | null } // true = bare attribute, false/null = remove
  | { kind: 'text-list'; tag: string; values: readonly string[] } // e.g. the <astl-alt> alternatives
  | { kind: 'child-flag'; tag: string; attribute: string; index: number; value: boolean } // e.g. `correct` on option 2
  | { kind: 'child-choice'; tag: string; attribute: string; index: number; value: string | null }; // e.g. `answer` on statement 1
```

Inspector fields come from the `EditorDescriptor` (or from the manifest when it has no `fields`); controls follow
the attribute types: `text`, `number` with `min`, `max` and `step`, `checkbox`, `select` with translated options from
`editor.value.<attribute>.<value>`, `text-list`, `child-flag` and `child-choice` (radios of the enum values, or with
`options: '<tag>'` a select of the ids of those children). Each component's [reference page](/reference/components/)
lists its fields.

## Elements

Call `defineAuthoringElements()` once (nothing is defined on import), then give each element its `authoring` and
`adapter` properties. Use as many as you like.

| Element | Members | What it does |
|---|---|---|
| `<astl-insert-menu>` | `insert(tag): string \| null` | one button per descriptor (label, icon name, description); a press inserts a fresh instance at the cursor |
| `<astl-inspector>` | `model: InspectorModel \| null` | the form for the component at the cursor: answers, alternatives, correct options, scoring, points |
| `<astl-issues>` | `issues: Issue[] \| null`, `validate()` | live validation in the UI locale, 300 ms after the last change, errors first; choosing an issue calls `adapter.select(id)` |
| `<astl-preview>` | `state`, `player`, `refresh(): Promise<void>` | compiles on request and plays the result in `<astl-player>` with local grading; an invalid source shows its errors instead. `state`: `idle`, `loading`, `ready`, `invalid` or `failed` |

All four use native controls, the `--astl-*` tokens (override them on the elements), `data-theme` for the theme, and
the parts `root` and `title` (plus `button`, `icon` and `player` where they have them). See
[Looks](/guides/looks/#override-tokens-with-css).

## Adapters

`EditorAdapter` (`@astrolabe/core`) is the only thing an editor integration implements:

| Member | Meaning |
|---|---|
| `getSource()` / `setSource(source)` | the whole `<astl-doc>` as source HTML |
| `insert(html)` | insert an instantiated template at the cursor |
| `getElement(id)` / `replaceElement(id, html)` | one component element as source HTML, read and replaced in place |
| `getSelection()` | `{ id, tag }` of the component at the cursor, or `null` |
| `select(id)` | move the cursor to a component or a page and focus the editor |
| `onChange(listener)` / `onSelectionChange(listener)` | subscriptions; each returns an unsubscribe function |

`createTextareaAdapter(textarea)` is the reference implementation: it edits the source as text, keeps your
formatting and finds elements by id. `destroy()` removes its listeners. `insert(html)` replaces the selection unless
that would break the source: inside a tag it inserts after the tag, inside or on a component after that
component, outside `<astl-doc>` at the end of the last page. Change events fire on `input` and after the adapter's
own edits; selection events on `select`, `keyup`, `click` and `focus`, only when the component at the caret
changes.

`scanElements(source)` lists pages and components with their `{ tag, id, start, end }` offsets in the text, for
text-based adapters. It tolerates comments, quoting, case and unclosed tags.

## Messages

The kit's own strings are in the namespace `astl.editor` (`editorMessages`, English and Polish). Labels, help texts
and templates of each component come from its own catalogs (`editor.*`, `template.*` keys).
