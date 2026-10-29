# Authoring kit on a textarea

The smallest editor: a `<textarea>` with the source, wired to `@astrolabe/editor` through `createTextareaAdapter`
(insert menu, inspector, live issues, a preview that grades). See
[Any WYSIWYG editor](../../apps/docs/src/content/docs/guides/any-editor.md); the docs site runs it live on its
authoring kit example page (`pnpm dev:docs`).

The page, the kit and the starting exercise are in English. To switch to Polish, pass `locale: 'pl'` to
`createAuthoring` in `src/main.ts` for the UI (kit and preview) and use `lang="pl"` on `<astl-doc>` for the content.

```bash
pnpm dev:editor        # http://localhost:5301 (from the repository root; `pnpm dev` starts every example)
```
