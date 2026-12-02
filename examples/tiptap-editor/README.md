# `<astl-editor>` on TipTap

![The TipTap editor at 1280 px wide: the gap with the cursor is framed, and the inspector shows its answer and what else to accept](screenshots/editor.png)

The exercise editor with everything on: `defineEditor()` from `@astl/astrolabe/editor`, with no options, gives
`<astl-editor>` TipTap, every built-in component and look, the toolbar (formats, "Elements" and "Templates", the view
switch between the text and its HTML), a status line, the text with its elements framed, the inspector, the live
issues list and a preview that grades. The example depends on the `@astl/astrolabe` package only.

For hosts that give their authors, such as teachers and tutors, a ready-made exercise editor: one element and one
call, and the host stores what the editor hands over. On the docs site:
[TipTap editor](https://astrolabe.starship.education/examples/tiptap/) and the
[editor reference](https://astrolabe.starship.education/reference/editor/).

## Run it

```bash
pnpm dev:tiptap        # http://localhost:5302 (from the repository root; `pnpm dev` starts every example)
```

## What to try

- Click the gap ("grey"): Properties shows its answer, what else to accept and its answer type.
- Insert from "Elements" or "Templates"; "HTML" shows the exercise as HTML, and "Preview" plays it and grades it.
- Break the page at the cursor with Ctrl+Enter (Cmd+Enter on macOS), then join it back
  ([Pages, the inspector and styles](#pages-the-inspector-and-styles)).
- Open "HTML source" under the editor: what the page receives after every change (`astl-editor-change`).

On a phone the formats scroll sideways in a row of their own, Elements, Templates, the view switch and undo and redo
wrap under it, and Problems and Properties follow the text:

<img src="screenshots/editor-phone.png" alt="The TipTap editor on a 390 px wide phone: the formats in one row, the inserts, the view switch and undo and redo under it, the status line, the text with its gap, and the issues list below" width="300">

## What it uses

- `@astl/astrolabe/editor`: `defineEditor()`, `tokensCss()`, and `loadStyleElements()` for `<astl-style-rules>`.
- `<astl-editor>`: `value`, `views`, `ready`, `authoring` and `adapter`, and the events `astl-editor-ready` and
  `astl-editor-change`.
- Vite as the dev server.

## Files

| File | What it does |
|---|---|
| `index.html` | the page: `<astl-editor>` and the HTML source it produces |
| `src/main.ts` | `defineEditor()`, the page tokens (`tokensCss`), the starting exercise (`value`), the "Styles" view and `astl-editor-change` |
| `src/style.css` | the page around the editor |

## Pages, the inspector and styles

Ctrl+Enter (Cmd+Enter on macOS) or "Elements", "Page break", breaks the page at the cursor; Backspace at the start of a
page, or its join button ("Join with page 1" on page 2), joins it back
([Pages](https://astrolabe.starship.education/reference/editor/#pages)). The inspector moves the element with the
cursor up or down or deletes it, one undo step each
([The inspector](https://astrolabe.starship.education/reference/editor/#the-inspector)).

The toolbar styles text and blocks, the style menu leads to the form of what the cursor is in, and the view "Styles"
shows `<astl-style-rules>` ([Styles](https://astrolabe.starship.education/reference/editor/#styles)).

## TipTap only when needed

`<astl-editor>` imports TipTap, as a chunk of its own, only when it creates its own surface. With another editor (a
textarea, CKEditor, Lexical), put its element in `slot="surface"` and set `adapter`; TipTap is then never loaded (see
[editor-textarea](../editor-textarea/)). To build your own TipTap editor around the kit, install `@astl/editor-tiptap`
and take `astrolabeExtensions` and `createTiptapAdapter` from its `/tiptap` entry.

The kit never publishes. When the author saves, take `editor.value`, validate it (`editor.authoring.validate`) and
store it; see the [editor reference](https://astrolabe.starship.education/reference/editor/).

## In Polish

The page, the kit and the starting exercise are in English. `<astl-editor locale="pl">` switches the UI to Polish;
`lang="pl"` on `<astl-doc>` is the content language.
