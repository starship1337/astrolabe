# `<astl-editor>` on TipTap

The exercise editor with everything on: `defineEditor()` from `@astl/astrolabe/editor`, with no options, gives
`<astl-editor>` TipTap, every built-in component and look, the toolbar (formats, then text, gap, closed question,
ordering, sort into groups and picture, and "More" for everything else), block cards, the inspector, the live issues
list and a preview that grades. The example depends on the `@astl/astrolabe` package only.

The page, the kit and the starting exercise are in English. `<astl-editor locale="pl">` switches the UI to Polish;
`lang="pl"` on `<astl-doc>` is the content language.

```bash
pnpm dev:tiptap        # http://localhost:5302 (from the repository root; `pnpm dev` starts every example)
```

| File | What it does |
|---|---|
| `index.html` | the page: `<astl-editor>` and the HTML source it produces |
| `src/main.ts` | `defineEditor()`, the page tokens (`tokensCss`), the starting exercise (`value`) and `astl-editor-change` |

Ctrl+Enter (Cmd+Enter on macOS) or "More", "Page break", breaks the page at the cursor; Backspace at the start of a
page, or its join button ("Join with page 1" on page 2), joins it back
([Pages](../../apps/docs/src/content/docs/reference/editor.md#pages)). Each block's card moves it up or down or deletes
it, one undo step each ([Blocks](../../apps/docs/src/content/docs/reference/editor.md#blocks)).

`<astl-editor>` imports TipTap, as a chunk of its own, only when it creates its own surface. With another editor (a
textarea, CKEditor, Lexical), put its element in `slot="surface"` and set `adapter`; TipTap is then never loaded (see
`examples/editor-textarea`). To build your own TipTap editor around the kit, install `@astl/editor-tiptap` and take
`astrolabeExtensions` and `createTiptapAdapter` from its `/tiptap` entry.

The kit never publishes. When the author saves, take `editor.value`, validate it (`editor.authoring.validate`) and
store it; see the [editor reference](../../apps/docs/src/content/docs/reference/editor.md).
