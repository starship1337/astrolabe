# Authoring with any WYSIWYG editor

Astrolabe ships no editor engine. `@astrolabe/editor` is an **authoring kit** that works with the editor you already
use (TipTap, ProseMirror, CKEditor, Lexical, Quill, a plain textarea, your own) through one small interface,
`EditorAdapter`. The kit gives you the Astrolabe-specific parts: an insert menu, an inspector for answers and settings,
a live issues list and a preview that grades.

```
 your editor (TipTap, CKEditor, textarea, ...)
        |  implements EditorAdapter: getSource / setSource / insert / getElement / replaceElement / select / events
        v
 @astrolabe/editor:  <astl-insert-menu>  <astl-inspector>  <astl-issues>  <astl-preview>
        |                createAuthoring({ engine, descriptors, ... })
        v
 @astrolabe/engine (validate, compile)       @astrolabe/player (preview)
```

## The adapter contract

Everything crosses the boundary as source HTML in the [content format](../reference/content-format.md), so your
editor may keep any internal model.

```ts
interface EditorAdapter {
  getSource(): string;                         // the whole <astl-doc>
  setSource(source: string): void;
  insert(html: string): void;                  // an instantiated template, at the cursor
  getElement(id: string): string | null;       // one interaction element as source HTML
  replaceElement(id: string, html: string): void; // inspector edits, in place
  getSelection(): { id: string; tag: string } | null; // the interaction at the cursor
  select(id: string): void;                    // jump to an interaction or page (from the issues list)
  onChange(listener: () => void): () => void;
  onSelectionChange(listener: (s: { id: string; tag: string } | null) => void): () => void;
}
```

## Quick start with the built-in textarea adapter

```html
<textarea id="source" rows="20" cols="80"></textarea>
<astl-insert-menu></astl-insert-menu>
<astl-inspector></astl-inspector>
<astl-issues></astl-issues>
<astl-preview></astl-preview>
```

```ts
import { createEngine } from '@astrolabe/engine';
import { createAuthoring, createTextareaAdapter, defineAuthoringElements } from '@astrolabe/editor';
import { choiceDefinition } from '@astrolabe/interactions/choice/definition';
import { choiceEditor } from '@astrolabe/interactions/choice/editor';
import { choiceElement } from '@astrolabe/interactions/choice/element';
import { gapDefinition } from '@astrolabe/interactions/gap/definition';
import { gapEditor } from '@astrolabe/interactions/gap/editor';
import { gapElement } from '@astrolabe/interactions/gap/element';

const engine = createEngine({ interactions: [gapDefinition, choiceDefinition], secret: 'editor-preview-only-key' });
const authoring = createAuthoring({
  engine,
  descriptors: [gapEditor, choiceEditor],
  elements: [gapElement, choiceElement], // for the preview
  locale: 'pl',
});

defineAuthoringElements();
const adapter = createTextareaAdapter(document.querySelector('#source')!);
for (const el of document.querySelectorAll('astl-insert-menu, astl-inspector, astl-issues, astl-preview')) {
  Object.assign(el, { authoring, adapter });
}
```

## The pieces

| Piece | What it does |
|---|---|
| `createAuthoring(options)` | Pure helpers: `instantiate(tag, source)` (template with fresh unique ids), `inspect(html)` (inspector model from the manifest), `update(html, change)`, `validate(source)`, `describe(issue)`, `assignIds(source)`, `outline(source)`, `preview(source)` |
| `<astl-insert-menu>` | One button per interaction type (label, icon name, description from its descriptor) |
| `<astl-inspector>` | Form for the selected interaction: answers, alternatives, which options are correct, scoring, points. Fields come from the `EditorDescriptor`, controls from the manifest's attribute types |
| `<astl-issues>` | Live validation in the UI language; selecting an issue calls `adapter.select(id)` |
| `<astl-preview>` | Compiles with a throw-away secret and plays the result in `<astl-player>` with local grading |
| `createTextareaAdapter(textarea)` | Reference adapter: edits the source as text, keeps your formatting, finds elements by id |

Use as many pieces as you like; each one only needs `authoring` and `adapter`.

## Writing an adapter for your editor

1. Map interaction elements to your editor's model. Each manifest tells you how: `display: 'inline'` (a gap) is an
   inline atom; `display: 'block'` (a closed question) is a block whose `content: 'inline'` children (prompt, options)
   are editable rich text; private `content: 'text'` children (accepted alternatives) and private attributes are data
   the inspector edits.
2. Serialise your document to the content format in `getSource()` and parse it back in `setSource()`.
3. Implement `getElement` / `replaceElement` for one interaction by id (the inspector uses them).
4. Fire `onChange` after every document change and `onSelectionChange` when the cursor enters or leaves an
   interaction.

A complete TipTap integration (about 300 lines, not shipped as a package) is in
[`examples/tiptap-editor`](../../examples/tiptap-editor); the textarea version is in
[`examples/editor-textarea`](../../examples/editor-textarea).

## Publishing

The kit never publishes. When the author saves, take `adapter.getSource()`, run `engine.validate` (or compile on your
server) and store it. A source with zero errors compiles; warnings are advice.
