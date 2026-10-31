# `<astl-editor>` on a textarea

The smallest editor: `<astl-editor>` with a `<textarea slot="surface">` holding the source, plugged in with
`createTextareaAdapter` from `@astrolabe/astrolabe/editor`. The kit adds the insert menu, the inspector, the live
issues list and a preview that grades. With a `slot="surface"` child, `<astl-editor>` never loads TipTap. The
example depends on the `@astrolabe/astrolabe` package only; the docs site runs it live on its authoring kit example
page (`pnpm dev:docs`). See [Any WYSIWYG editor](../../apps/docs/src/content/docs/guides/any-editor.md) for adapters
of other editors.

The page, the kit and the starting exercise are in English. To switch to Polish, set `locale="pl"` on `<astl-editor>`
for the UI (kit and preview) and use `lang="pl"` on `<astl-doc>` for the content.

```bash
pnpm dev:editor        # http://localhost:5301 (from the repository root; `pnpm dev` starts every example)
```
