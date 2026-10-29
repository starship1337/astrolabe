# `<astl-editor>` on TipTap

The exercise editor from `@astrolabe/editor-tiptap` with every built-in component: TipTap edits the exercise, the
authoring kit adds the insert menu, the inspector, the live issues list and a preview that grades. Nothing in it is
specific to the gap or the closed question: the editor nodes are derived from the component manifests.

The page, the kit and the starting exercise are in English. `<astl-editor locale="pl">` switches the UI to Polish;
`lang="pl"` on `<astl-doc>` is the content language.

```bash
pnpm dev:tiptap        # http://localhost:5302 (from the repository root; `pnpm dev` starts every example)
```

| File | What it does |
|---|---|
| `index.html` | the page: `<astl-editor>` and the HTML source it produces |
| `src/main.ts` | `defineEditor` with the built-in lists, the starting exercise (`value`) and `astl-editor-change` |

`<astl-editor>` imports TipTap only when it creates its own surface. With another editor (a textarea, CKEditor,
Lexical), put its element in `slot="surface"` and set `adapter`; TipTap is then never loaded. To build your own TipTap
editor around the kit, take `astrolabeExtensions` and `createTiptapAdapter` from `@astrolabe/editor-tiptap/tiptap`.

The kit never publishes. When the author saves, take `editor.value`, validate it (`editor.authoring.validate`) and
store it; see [Authoring with any WYSIWYG editor](../../apps/docs/src/content/docs/guides/any-editor.md).
