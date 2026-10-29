# TipTap + the Astrolabe authoring kit

A teaching example, not a package: TipTap 3 edits the exercise, `@astrolabe/editor` adds the insert menu, the
inspector, the live issues list and a preview that grades. Nothing in it is specific to the gap or the closed
question: the editor nodes are derived from the interaction manifests.

The page, the kit and the starting exercise are in English. To switch to Polish, pass `locale: 'pl'` to
`createAuthoring` in `src/main.ts` for the UI (kit and preview) and use `lang="pl"` on `<astl-doc>` for the content.

```bash
pnpm dev:tiptap        # http://localhost:5302 (from the repository root; `pnpm dev` starts every example)
```

| File | What it does |
|---|---|
| `src/nodes.ts` | TipTap nodes from the manifests: inline atoms (a gap, shown as a chip such as `[grey]`), blocks with rich children (a closed question with its prompt and options), the page with an editable label, the document with its `lang` |
| `src/adapter.ts` | `EditorAdapter`: source in and out, one element by id, the selection, change events |
| `src/main.ts` | Wiring: engine, `createAuthoring`, the editor, the adapter, the four kit elements |

## The pattern

1. **Map elements to your editor's model, from the manifest.** `display: 'inline'` without rich children is an
   inline atom: keep all its attributes and its private text children (accepted alternatives) as data. A block with
   `content: 'inline'` children is a container whose children (prompt, options) are editable rich text; keep child
   attributes (an option's `correct`) on the child. Keep unknown attributes (`lang`, `dir`) too, so nothing is lost.
2. **Serialise to the content format and parse it back** (`getSource`, `setSource`). Write the real `<astl-*>` tags.
3. **One element by id** (`getElement`, `replaceElement`): the inspector reads an element, applies a change with
   `authoring.update` and writes it back. Apply attribute-only changes in place, so the cursor stays where it was.
4. **Selection**: report the interaction at the cursor (a selected atom, the block around the cursor), move to one
   on `select(id)` and focus the editor.
5. **Events**: call the `onChange` listeners after every document change and the `onSelectionChange` listeners when
   the cursor enters or leaves an interaction.

Two details that save debugging time:

- Keep `<astl-*>` custom elements out of the editing surface. The preview defines them, and an editor that renders
  `<astl-gap>` would get a live player input inside the document. Here, node views render chips and frames instead,
  and serialising and parsing happen in documents without a window (`document.implementation.createHTMLDocument`,
  `DOMParser`), where custom elements are never upgraded.
- Never replace or nest into the interaction at the cursor when inserting: insert after it.

## Other editors

The same five steps apply; only the vocabulary changes.

- **ProseMirror**: this example without the TipTap wrappers (node specs with `toDOM` / `parseDOM`, node views).
- **CKEditor 5**: model elements for the atoms and blocks, with upcast and downcast converters for the `<astl-*>`
  tags; the editing view can use UI elements or widgets for the chips.
- **Lexical**: a decorator node for inline atoms, element nodes for blocks and their children, `importDOM` /
  `exportDOM` for the content format.
- **Quill, Slate and others**: an embed or void inline element for atoms, a block element for blocks, and the
  editor's HTML import and export.
- **A plain textarea**: `createTextareaAdapter` in `@astrolabe/editor` does all of this on text, see
  [`examples/editor-textarea`](../editor-textarea).

The kit never publishes. When the author saves, take `adapter.getSource()`, validate it (`engine.validate`) and store
it; see [Authoring with any WYSIWYG editor](../../apps/docs/src/content/docs/guides/any-editor.md).
