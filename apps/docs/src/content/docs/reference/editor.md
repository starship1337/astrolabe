---
title: Editor
description: "@astrolabe/editor-tiptap - the <astl-editor> element, defineEditor, its attributes, properties, slot and event, and the TipTap extensions for your own editor."
---

`<astl-editor>` is a ready exercise editor: the [authoring kit](/reference/authoring-kit/) (insert menu, inspector,
issues list, preview) around an editing surface. The surface is TipTap by default. Any other editor plugs in
through an `EditorAdapter` and a `slot="surface"` child, and then TipTap is never loaded.

```ts
import { builtInDefinitions } from '@astrolabe/components/definitions';
import { builtInEditors } from '@astrolabe/components/editors';
import { builtInElements } from '@astrolabe/components/elements';
import { defineEditor } from '@astrolabe/editor-tiptap';
import { builtInStyleTemplates } from '@astrolabe/tokens';

defineEditor({
  components: builtInDefinitions,
  editors: builtInEditors,
  elements: builtInElements,
  styleTemplates: builtInStyleTemplates,
});
```

```html
<astl-editor locale="pl" components="astl-gap astl-choice"></astl-editor>          <!-- TipTap, restricted -->
<astl-editor><textarea slot="surface"></textarea></astl-editor>                    <!-- another editor -->
```

## defineEditor

`defineEditor(options)` registers what every `<astl-editor>` offers and defines `<astl-editor>` with the four kit
elements. Nothing is defined on import. A second call adds to the first; a tag, a look or a slot kind already
registered by another object throws, as two copies would otherwise mix silently.

| Option | Type | Meaning |
|---|---|---|
| `components` | `ComponentDefinition[]` | the types documents may contain, as for `createEngine` |
| `editors` | `EditorDescriptor[]` | insert menu and inspector entries, one per type authors can add |
| `elements` | `ElementEntry[]` | player elements for the preview, eager or lazy, as for `definePlayer` |
| `styleTemplates` | `StyleTemplate[]` | looks the inspector offers and the preview renders |
| `catalogs` | `MessageCatalog[]` | more or overriding messages; English and Polish are always there |
| `slotKinds`, `profile`, `urlPolicy` | | as for `createEngine` |
| `registry` | `CustomElementRegistry` | default: the global `customElements` |

There is no `secret`: the preview compiles in the browser with a random secret and salt, so preview ids never match
published ones.

## Attributes and properties

| Kind | Name | Values | Default | Meaning |
|---|---|---|---|---|
| attribute, property | `locale` | `en`, `pl` | the editor's `lang`, else the browser languages, else `en` | UI locale of the kit and the surface; also the `lang` of a new document |
| attribute, property | `components` | space-separated tags, or `string[] \| null` | `null`: every registered type | the types of the menu, the inspector, validation and the preview; other types stay in the document and show `ELEMENT_UNKNOWN` |
| attribute, property | `theme` | `light`, `dark`, `hc`, `auto` | `auto` | written to `data-theme` and passed to the kit elements |
| property | `value` | source HTML (`<astl-doc>`) | `<astl-doc lang="<locale>"></astl-doc>` | reads `adapter.getSource()`, writes `adapter.setSource()`; kept until there is an adapter |
| property | `adapter` | `EditorAdapter \| null` | TipTap, on a surface the editor creates | setting another adapter swaps the editor; `null` brings the TipTap surface back, with its document, unless a `slot="surface"` child is there |
| property (read only) | `authoring` | `Authoring` | | the kit's logic for these registrations, locale and components, e.g. `editor.authoring.validate(editor.value)` |
| slot | `surface` | your editor's element | the TipTap surface | with an `adapter` set (also before `defineEditor` runs) or a `slot="surface"` child when the editor first renders, TipTap is never loaded |
| event | `astl-editor-change` | no detail | | after every change of the document, the author's or `value`; bubbles and is composed |

The TipTap schema keeps every registered type, whatever `components` says, so pasted content is never dropped.

Parts: `surface`, `insert-menu`, `inspector`, `issues` and `preview`. Tokens set on `<astl-editor>` reach the kit
elements, the preview player and the surface; see [Theming](/guides/theming/).

## Another editor

Put its element in `slot="surface"` and set `adapter` (any [EditorAdapter](/reference/authoring-kit/#adapters)):

```ts
import { createTextareaAdapter } from '@astrolabe/editor';

const editor = document.querySelector('astl-editor');
editor.adapter = createTextareaAdapter(editor.querySelector('textarea'));
```

Until the adapter is set, the kit waits with its buttons disabled.

## The TipTap surface

The surface is a TipTap editor (StarterKit restricted to the content format) in the editor's light DOM, slotted into
`surface`: ProseMirror selection is unreliable inside shadow roots. It is imported on demand, as its own chunk. Its
nodes come from the manifests: inline types are atoms shown as chips (`[grey]`), blocks with rich children are
framed with their children editable, other blocks are atoms. TipTap adds no `<style>` element: the surface
stylesheet is adopted, so the editor works under the strict policy of the [security checklist](/guides/security/).

- Enter in a child adds a sibling: another option after an option, the first option after the prompt. Nothing of
  the answer is copied (an option's `correct`), and each child keeps a local id of its own: a new or pasted copy
  gets `<tag>-<n>`, for example `option-1`.
- `<astl-doc>` keeps its attributes as written; rich text keeps `lang` and `dir`, never other attributes.

## Your own TipTap editor

`@astrolabe/editor-tiptap/tiptap` has the same building blocks for a TipTap editor you create yourself:

| Export | Meaning |
|---|---|
| `astrolabeExtensions(authoring, manifests?)` | the extensions of the content format: StarterKit restricted to it, `sub`, `sup`, `mark`, `span`, `lang` and `dir`, the document, pages and a node per type (default: the authoring's), labelled in the authoring locale |
| `createTiptapAdapter(editor, manifests)` | the `EditorAdapter` over that editor, for the kit elements |

```ts
import { Editor } from '@tiptap/core';
import { astrolabeExtensions, createTiptapAdapter } from '@astrolabe/editor-tiptap/tiptap';

const editor = new Editor({ element, injectCSS: false, extensions: astrolabeExtensions(authoring) });
const adapter = createTiptapAdapter(editor, authoring.engine.manifests);
```

## Messages

The surface strings (`surface.label`, `surface.pageTitle`, `surface.loading`, `surface.failed`) are in the kit's
namespace `astl.editor`, in English and Polish.
