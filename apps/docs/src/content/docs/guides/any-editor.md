---
title: "Authoring with any WYSIWYG editor"
description: "Plug the authoring kit (toolbar and insert menu, inspector, issues, preview) into the editor you already use through one small adapter."
sidebar:
  label: Any WYSIWYG editor
---

The Astrolabe-specific parts of an editor are an **authoring kit**: a toolbar with an insert menu, an inspector for
answers and settings, a live issues list and a preview that grades. It works with the editor you already use (TipTap,
ProseMirror, CKEditor, Lexical, Quill, a plain textarea, your own) through one small interface, `EditorAdapter`.

- [`<astl-editor>`](/reference/editor/) is the kit around a surface, ready to use: TipTap by default, or your editor
  in its `slot="surface"` with your adapter in `adapter`, and then TipTap is never loaded.
- `@astl/editor` has the kit's pieces, for a layout of your own: `createAuthoring` and the elements. It contains no
  WYSIWYG engine; only `@astl/editor-tiptap` imports TipTap.

```mermaid
flowchart TD
  accTitle: The authoring kit between your editor, the engine and the player
  accDescr {
    Your editor (TipTap, CKEditor, a textarea, ...) implements EditorAdapter: getSource, setSource, insert, getElement,
    replaceElement, select and events. #lt;astl-editor adapter#gt;, or the kit elements #lt;astl-insert-menu#gt;,
    #lt;astl-inspector#gt;, #lt;astl-issues#gt; and #lt;astl-preview#gt;, work through it, and createAuthoring connects
    them to the engine (validate, compile) and the player (preview).
  }
  editor["your editor (TipTap, CKEditor, textarea, ...)"]
  kit["#lt;astl-editor adapter#gt;, or the kit elements:<br/>#lt;astl-insert-menu#gt; #lt;astl-inspector#gt;<br/>#lt;astl-issues#gt; #lt;astl-preview#gt;"]
  authoring["createAuthoring({ engine, descriptors, ... })"]
  engine["the engine (validate, compile)"]
  player["the player (preview)"]
  editor --->|"implements EditorAdapter:<br/>getSource / setSource / insert /<br/>getElement / replaceElement /<br/>select / events"| kit
  kit --> authoring
  authoring --> engine
  authoring --> player
```

## The adapter contract

Everything crosses the boundary as source HTML in the [content format](/reference/content-format/), so your
editor may keep any internal model.

```ts
interface EditorAdapter {
  getSource(): string;                         // the whole <astl-doc>
  setSource(source: string): void;
  insert(html: string, options?: EditorInsertOptions): void; // an instantiated template, at the cursor
  getElement(id: string): string | null;       // one component element as source HTML
  replaceElement(id: string, html: string): void; // inspector edits, in place
  getSelection(): { id: string; tag: string } | null; // the component at the cursor
  select(id: string): void;                    // jump to a component or page (from the issues list)
  onChange(listener: () => void): () => void;
  onSelectionChange(listener: (s: { id: string; tag: string } | null) => void): () => void;
  // Optional: commands an editor may offer.
  wrap?(tag: string): boolean;                 // a type's command on the selection ("Mark word")
  splitPage?(): string | null;                 // a page break at the cursor: the new page's id
  addPage?(after?: string): string;            // an empty page after the page `after` (else the last): its id
  mergePage?(id: string): boolean;             // joins a page to the page before it
  removePage?(id: string): boolean;            // deletes a page and everything on it, not the only one
  setPageCheck?(check: boolean, page?: string): boolean; // a page's own Check on or off, or every page's
  setPagePaper?(paper: Paper | null, page: string): boolean; // a page's or a reference sheet's own paper
  addReference?(after?: string): string;       // an empty reference sheet after the sheet `after` (else the last): its id
  removeReference?(id: string): boolean;       // deletes a reference sheet and everything in it
  format?(format: EditorFormat, href?: string): boolean; // bold, italic, underline, link, text styles, lists
  formatState?(): EditorFormatState;           // { active, enabled, href, undo, redo } at the cursor
  undo?(): boolean;
  redo?(): boolean;
  moveBlock?(block: EditorBlockPlace, direction: 'up' | 'down'): boolean; // { page, index }, within its page or column
  removeBlock?(block: EditorBlockPlace): boolean;
  getCursor?(): EditorBlockPlace | null;       // the block with the cursor: the page or the sheet being edited
  onCursorChange?(listener: () => void): () => void;
  selectedText?(): string;                     // plain text selected in one block, for {{selection}}
  formula?(): EditorFormula | null;            // the formula selected as a whole: { latex?, mathml?, block }
  setFormula?(source: string): boolean;        // a formula's source in its place, the focus left where it is
  focus?(): void;                              // back to the editor, the cursor where it was
}
```

The comments of `EditorAdapter` in `@astl/core` give the rules of each method, such as where a page breaks, which
page keeps its title when two join, and what a block is. Each capability turns on its controls and nothing breaks
without it: an adapter without `splitPage` gets no "Page break", one without `format` no format buttons in the
toolbar, one without `undo` no undo and redo buttons. Format, history and block changes are one undo step each.

## Quick start with the built-in textarea adapter

`<astl-editor>` with a textarea in its surface slot, as in `examples/editor-textarea`:

```html
<astl-editor>
  <label slot="surface" for="source">Source (HTML)</label>
  <textarea slot="surface" id="source" rows="20"></textarea>
</astl-editor>
```

```ts
import { createTextareaAdapter, defineEditor } from '@astl/astrolabe/editor';

defineEditor(); // every built-in; nothing is defined on import
const editor = document.querySelector('astl-editor')!;
editor.adapter = createTextareaAdapter(editor.querySelector('textarea')!);
```

Your own editor plugs in the same way: its element in `slot="surface"`, your adapter in `adapter`. `await
editor.ready` (or the `astl-editor-ready` event) tells when `editor.adapter` and `editor.value` are usable.

### The pieces on their own

For a layout of your own, place the kit elements yourself and give each the same `authoring` and `adapter`. With
the `@astl/*` packages, every list is explicit:

```html
<astl-toolbar></astl-toolbar>
<textarea id="source" rows="20" cols="80"></textarea>
<astl-insert-menu></astl-insert-menu>
<astl-inspector></astl-inspector>
<astl-issues></astl-issues>
<astl-preview></astl-preview>
```

```ts
import { createEngine } from '@astl/engine';
import { createAuthoring, createTextareaAdapter, defineAuthoringElements } from '@astl/editor';
import { builtInDefinitions } from '@astl/components/definitions';
import { builtInEditors } from '@astl/components/editors';
import { builtInElements } from '@astl/components/elements';

const engine = createEngine({ components: builtInDefinitions, secret: 'editor-preview-only-key' });
const authoring = createAuthoring({
  engine,
  descriptors: builtInEditors,
  elements: builtInElements, // for the preview
  locale: 'en',
  // uploadAsset: (file) => upload(file), // optional: { src, width?, height? } of a stored picture
  // pickPicture: ({ signal }) => openLibrary(signal), // optional: a picture from your library, or null
});

defineAuthoringElements(); // nothing is defined on import
const adapter = createTextareaAdapter(document.querySelector<HTMLTextAreaElement>('#source')!);
for (const el of document.querySelectorAll('astl-toolbar, astl-insert-menu, astl-inspector, astl-issues, astl-preview')) {
  Object.assign(el, { authoring, adapter });
}
document.querySelector('astl-toolbar')!.featured = ['astl-gap', 'astl-choice']; // buttons before "Elements"
```

## The pieces

| Piece | What it does |
|---|---|
| `createAuthoring(options)` | Pure helpers (no DOM): `instantiate(tag, source, templateId?, selection?)` (the template, or a named starter, with a fresh id: `<idPrefix>-<n>`, the smallest n the source does not use, and `{{selection}}` the selected text), `templates(tag)` (named starters), `inspect(html, source?)` (inspector model; with the document, a drop lists the words of its bank), `update(html, change)`, `validate(source)`, `describe(issue, source?)` (with the document, a component named by its block's number on its page, or in text by its number among its type, never by its id; with `{ page: false }` without its page), `assignIds(source)`, `outline(source)` (pages and their blocks, and the reference sheets), `preview(source)`, `t(namespace, key)` |
| `<astl-toolbar>` | A word processor's toolbar: text style, marks, link, lists (each when the adapter can), the `featured` inserts as buttons, "Elements" and "Templates" (the insert menu in a searchable popover, components and content or the starters), the types' commands, the views you give it (`views`, `view`: two or more make a radio group that fires `astl-toolbar-view`) and undo and redo. One tab stop with the arrow keys; a press never moves the cursor |
| `<astl-inspector>` actions | With an adapter that has `getCursor` and `moveBlock` or `removeBlock`, the inspector's head offers "Move up", "Move down" and "Delete" for the block component with the cursor |
| `<astl-insert-menu>` | Named groups: "Components" (one button per type: label, icon name, description from its descriptor), "Exercises" (named starters) and "Content" ("Picture", through `<astl-picture-dialog>`: upload with `uploadAsset`, your library with `pickPicture` or an address, alt text, caption; "Figure or graph", drawn on the board of `<astl-figure-dialog>`; "Music", written in its card), the ones in `groups`; a press inserts at the cursor. The descriptions are `menuMessages` of `createAuthoring`, loaded when the menu first opens |
| `<astl-inspector>` | Form for the component at the cursor: answers, alternatives, which options are correct, scoring, points, zones and pins on a picture. Fields come from the `EditorDescriptor` (or the manifest), controls from the attribute types |
| `<astl-issues>` | Live validation in the UI language (300 ms after the last change), errors first; selecting an issue calls `adapter.select(id)` |
| `<astl-preview>` | Compiles with the engine you gave `createAuthoring` plus a random per-session salt (preview ids never match published views) and plays the result in `<astl-player>` with local grading; an invalid source shows its errors instead |
| `createTextareaAdapter(textarea)` | Reference adapter: edits the source as text, keeps your formatting, finds elements by id |
| `scanElements(source)` | Pages, components, figures and music with their offsets in the text, for text-based adapters; tolerant of comments, quoting, case and unclosed tags |

Use as many pieces as you like; each element only needs its `authoring` and `adapter` properties. Pictures pasted
or dropped into your editor are your editor's to handle: hand the file to `<astl-picture-dialog>`'s `ask({ file })`,
which uploads it with `uploadAsset` and asks for the alt text, then insert `pictureHtml(fields)` with
`adapter.insert`. The elements use native controls, the `--astl-*` tokens (override them on the elements) and
`::part(root)`, `::part(title)`.

### Inspector models and changes

`inspect(html, source?)` returns `{ tag, id, label, icon, fields }`. Each field is plain data: an attribute control
(`text`, of several lines with `multiline`, `number` with min, max and step, `checkbox`, `select` with translated
options from `editor.value.<attribute>.<value>`, or with the document a select of what another element holds, e.g. the
words of a drop's bank, `checkboxes` for a list of values, labelled the same way, e.g. the tools of a drawing), a
`text-list` (accepted alternatives), `child-flag`s (which options are correct, each labelled by its text), `child-text`s
(a free-text attribute per child, e.g. the word each clue hides), `child-choice`s (one value of an enum attribute per
child, e.g. whether each statement is true or false; with `options`, the id of another child, e.g. the group of each
card, or, when its `control` is `checkboxes`, the ids of any number of them with spaces between, e.g. the columns each row
of a grid matches or the sets a card of a Venn diagram belongs to; a select whose first choice is `""` lets a child take none of them, e.g. the colour of each word in a
passage) or a `child-table` (a row of attribute controls per child, with add and remove, e.g. a
crossword's words, or a timeline's fields with a select of the events for each).

Some settings rule others out, e.g. an opinion has no points: a field with `unless` in its descriptor is gone from the
model while the element has that attribute, or a child of that tag (a passage with colours to mark in has no "correct
words"). With an inspector of your own, take its value away when an author sets the attribute, as the built-in one does.

`update(html, change)` applies one change and leaves everything else byte-identical:

```ts
type InspectorChange =
  | { kind: 'attribute'; name: string; value: string | boolean | null } // true = bare attribute, false/null = remove
  | { kind: 'text-list'; tag: string; values: readonly string[] }
  | { kind: 'child-flag'; tag: string; attribute: string; index: number; value: boolean }
  | { kind: 'child-choice'; tag: string; attribute: string; index: number; value: string | null } // null = remove
  | { kind: 'child-attributes'; tag: string; index: number; attributes: Record<string, string | null> }; // child-text
```

### The textarea adapter

`insert(html)` replaces the selection, except where that would break the source: inside a tag it inserts after the
tag, inside or on a component after that component (components do not nest), outside `<astl-doc>` at the end of
the last page. The inserted element is selected, so the inspector shows it. `replaceElement` keeps the caret inside
the element it replaces. `splitPage()`, `addPage(after?)` and `mergePage(id)` write only page tags (an empty
paragraph too, where a page would be left without a line, and in the middle of a paragraph its tags closed before the
break and opened again after it), so the rest of the source stays as written. Change events fire on `input` and after
the adapter's own edits; selection events on `select`, `keyup`, `click` and `focus`, only when the component at the
caret changes.

## Writing an adapter for your editor

1. Map component elements to your editor's model. Each manifest tells you how: `display: 'inline'` (a gap) is an
   inline atom; `display: 'block'` (a closed question) is a block whose `content: 'inline'` children (prompt, options)
   are editable rich text; private `content: 'text'` children (accepted alternatives) and private attributes are data
   the inspector edits. A [figure](/reference/content-format/#figures-and-graphs) (`<astl-figure>`) and
   [music](/reference/content-format/#music) (`<astl-music>`) are inline atoms too, wherever a picture may stand.
   `loadFigures(element)` of `@astl/player/figure` draws the figures in an element, from their `drawing` attribute, and
   `loadMusic(element)` of `@astl/player/music` the music, from its `music`.
2. Serialise your document to the content format in `getSource()` and parse it back in `setSource()`.
3. Implement `getElement` / `replaceElement` for one component by id (the inspector uses them). A cursor inside the
   element stays inside it through `replaceElement`: the inspector writes while the author types in the card (a hint,
   a table row) and follows the element at the cursor.
4. Fire `onChange` after every document change and `onSelectionChange` when the cursor enters or leaves a
   component.
5. Optionally, the capabilities: `format` and `formatState` for the toolbar's formats, `undo` and `redo`,
   `moveBlock`, `removeBlock` and `getCursor` over the page's blocks (as `outline(source)` lists them),
   `onCursorChange` so the toolbar and a host follow the cursor, `addReference` and `removeReference` for
   [reference sheets](/reference/editor/#reference-sheets), and `style` for the
   [style controls and layouts](/reference/authoring-kit/#adapters). An editor that edits the source as text (a code
   editor) sets `editsSource: true`: `<astl-editor>` then offers no "HTML" view of its own.

The TipTap integration is the package `@astl/editor-tiptap`: `<astl-editor>` uses it, and its `/tiptap` entry
has the extensions and the adapter for a TipTap editor of your own ([how it maps the manifests](/examples/tiptap/)).
The textarea version is `examples/editor-textarea`, live on the [authoring kit example](/examples/authoring-kit/)
page. Every option, method and element: [Editor](/reference/editor/) and the
[authoring kit reference](/reference/authoring-kit/).

## Secrets

The authoring kit runs the engine in the author's browser (live validation, preview). `<astl-editor>` gives its
engine a random secret per page. With the pieces on their own, give that engine a throw-away secret such as
`'editor-preview-only-key'`, never your production secret. Publishing compiles on your server with the real secret;
preview views and keys never need to match published ones.

## Publishing

The kit never publishes. When the author saves, take the source (`editor.value`, or `adapter.getSource()`), validate
it (`editor.authoring.validate`, `engine.validate`, or compile on your server) and store it. A source with zero errors
compiles; warnings are advice.
