# `<astl-editor>` on a textarea

![The editor on a textarea at 1280 px wide: the cursor in the gap's tag, and the inspector shows the gap's answer and what else to accept](screenshots/editor.png)

The smallest editor: `<astl-editor>` with a `<textarea slot="surface">` holding the source, plugged in with
`createTextareaAdapter` from `@astl/astrolabe/editor`. The kit adds the insert menu, the inspector, the live
issues list and a preview that grades. With a `slot="surface"` child, `<astl-editor>` never loads TipTap. The
example depends on the `@astl/astrolabe` package only.

For hosts that already have an editor (a code editor, CKEditor, Lexical) and want the kit around it: the textarea
adapter is the smallest one to start from. On the docs site, the
[authoring kit example](https://astrolabe.starship.education/examples/authoring-kit/) runs this page live, and
[Any WYSIWYG editor](https://astrolabe.starship.education/guides/any-editor/) shows adapters for other editors.

## Run it

```bash
pnpm dev:editor        # http://localhost:5301 (from the repository root; `pnpm dev` starts every example)
```

## What to try

- Put the cursor in the gap's tag: Properties shows its answer, what else to accept and its answer type. Change
  "Answer" and the source follows.
- The cursor starts after "by the ", where a word is missing. "Elements", "Gap" inserts
  `<astl-gap id="gap-2" answer=""></astl-gap>` there, and Problems says "Gap 2 on page 1 has no answer."
- Delete an `answer` attribute: Problems says "Element astl-gap needs the answer attribute." and the status
  line counts the errors.
- "Preview" plays the exercise and grades it.

![The Elements menu open: a search field and the components to insert at the cursor, each with a line on what the student does](screenshots/elements-menu.png)

On a phone the toolbar keeps both menus in view. The textarea is the HTML already, so the editor offers no view switch:

<img src="screenshots/editor-phone.png" alt="The editor on a 390 px wide phone: the toolbar, the status line and the source in the textarea" width="300">

## What it uses

- `@astl/astrolabe/editor`: `defineEditor()`, `createTextareaAdapter(textarea)` and `tokensCss()`.
- `<astl-editor>` with the textarea and its label in `slot="surface"`, and its `adapter` property.
- Vite as the dev server.

## Files

| File | What it does |
|---|---|
| `index.html` | the page: `<astl-editor>` with the `<textarea slot="surface">` |
| `src/main.ts` | `defineEditor()`, the page tokens (`tokensCss`), the starting exercise and `createTextareaAdapter` |
| `src/style.css` | the page around the editor |

## In Polish

The page, the kit and the starting exercise are in English. Set `locale="pl"` on `<astl-editor>` for the UI (kit and
preview) and use `lang="pl"` on `<astl-doc>` for the content.
