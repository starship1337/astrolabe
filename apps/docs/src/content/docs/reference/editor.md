---
title: Editor
description: "<astl-editor> - defineEditor and its defaults, the attributes, properties, slots, parts and events, the toolbar and its layout, blocks and pages with their heads, theming the surface, a host's own layout, a textarea or your own editor instead of TipTap, and the TipTap extensions for your own TipTap editor."
---

`<astl-editor>` is a ready exercise editor: the [authoring kit](/reference/authoring-kit/) (toolbar, inspector,
issues list, preview) around an editing surface. The surface is TipTap by default. Any other editor plugs in
through an `EditorAdapter` and a `slot="surface"` child, and then TipTap is never loaded.

```ts
import { defineEditor } from '@astl/astrolabe/editor';

defineEditor(); // every built-in component, editor descriptor, preview element and look
```

```html
<astl-editor locale="pl" components="astl-gap astl-choice"></astl-editor>          <!-- TipTap, restricted -->
<astl-editor><textarea slot="surface"></textarea></astl-editor>                    <!-- another editor -->
```

- `@astl/astrolabe/editor`: `defineEditor(options?)` with every built-in as default, `AstlEditor`,
  `createAuthoring` (the kit's logic without an element, which imports no DOM: validate, outline and describe a draft
  on a server or in a test), `createTextareaAdapter`, `tokensCss`, `DEFAULT_FEATURED` (empty), `TOOLBAR_ITEMS` and
  `DEFAULT_TOOLBAR_LAYOUT` ([the toolbar's layout](#its-layout)), `PAGE_ACTIONS` ([pages](#pages)), the built-in lists
  (`builtInDefinitions`, `builtInEditors`, `builtInElements`, `builtInStyleTemplates`) and `@astl/core`.
- `astrolabe-editor.js`: the script-tag bundle of `@astl/astrolabe/editor` (in `dist/cdn/`); it calls
  `defineEditor()` on load and exports the same.
- `@astl/editor-tiptap`: `defineEditor(options)` without defaults (`components`, `editors` and `elements` are
  required), `AstlEditor` and `PAGE_ACTIONS`, for lean installs.
- `@astl/editor-tiptap/tiptap`: `astrolabeExtensions`, `createTiptapAdapter` and `PAGE_ACTIONS`, for
  [your own TipTap editor](#your-own-tiptap-editor); the only entry that imports TipTap.

None of the first three imports TipTap: `<astl-editor>` imports its surface, with TipTap, as a chunk of its own when it
creates it.

## defineEditor

`defineEditor(options)` registers what every `<astl-editor>` offers and defines `<astl-editor>` with the kit
elements. Nothing is defined on import. A second call adds to the first and keeps the options it leaves out; a tag, a
look or a slot kind already registered by another object throws, as two copies would otherwise mix silently.

| Option | Type and meaning, and the default in `@astl/astrolabe/editor` |
|---|---|
| `components` | `ComponentDefinition[]`: the types documents may contain, as for `createEngine`. Default: `builtInDefinitions` |
| `editors` | `EditorDescriptor[]`: toolbar, insert menu and inspector entries, one per type authors can add. Default: the `builtInEditors` of the `components` types |
| `elements` | `ElementEntry[]`: player elements for the preview, eager or lazy, as for `definePlayer`. Default: the `builtInElements` (lazy) of the `components` types |
| `styleTemplates` | `StyleTemplate[]`: looks the inspector offers and the preview renders; `[]`: only the default look. Default: `builtInStyleTemplates` (`playful`, `notebook`) |
| `catalogs` | `MessageCatalog[]`: more or overriding messages, whose keys win; English and Polish are always there. Default: none |
| `menuMessages` | `() => Promise<MessageCatalog[]>`: the insert menus' one-line descriptions, loaded when a menu first opens, so the editor's first load goes without them. Default: the built-ins' (`builtInMenuMessages` of `@astl/components/menu-messages`, loaded by `loadMenuMessages` of `@astl/astrolabe/editor`, which a host that lists the types or the starters itself passes to `createAuthoring`'s `catalogs`); without the umbrella none, and the menus show names only |
| `views` | `{ name, label }[]`: [views](#views) of the host's own, after "Visual" and "HTML". Default: none |
| `latex` | `LatexConverter`: turns `<astl-latex>` into MathML, as for [`createEngine`](/reference/content-format/#formulas). Pass a `lazyLatexConverter()` of your own to know when it has loaded: a page that lists the issues itself checks a document whose report is `pending` again once `ready()` resolves, as `<astl-editor>` does. Default: a `lazyLatexConverter()`, loaded with the first formula |
| `slotKinds`, `profile`, `urlPolicy` | as for `createEngine`. Defaults: none, `DEFAULT_PROFILE`, `isSafeUrl` |
| `uploadAsset` | `(file, { signal }) => Promise<{ src, width?, height?, alt? }>`: your upload, for pictures (below). Its address must pass `urlPolicy`. Reject with `UploadRefused` to tell the author why. Default: none, so pictures are added by address only (or from `pickPicture`) |
| `pickPicture` | `({ signal }) => Promise<{ src, width?, height?, alt? } \| null>`: your own picture library, for pictures (below); `null` when the author closes it without one. Its address must pass `urlPolicy`. Default: none |
| `mathNotation` | `'latex' \| 'mathml' \| 'both'`: how the [formula dialog](#formulas) writes formulas: `latex` as `<astl-latex>`, taking no MathML; `mathml` as `<math>` (what is typed, converted), keeping MathML pasted into it; `both` what is typed as LaTeX and pasted MathML as it is. Formulas already in the source stay as they are. Default: `both` |
| `fonts` | `{ name, stack }[]`: the fonts the [toolbar](#the-toolbar) and the [style form](#styles) offer, by name, with a CSS stack the [allow-list](/reference/content-format/) takes. A stack it refuses throws. Default: `DEFAULT_FONTS`, five system stacks (Arial, Verdana, Georgia, Times New Roman, Courier New) and Handwriting, the [handwriting face](/guides/looks/#the-handwriting-face) (`var(--astl-font-hand)`, "Pismo odręczne" in Polish: the kit shows its message `style.font.<name>` in place of a name where it has one) |
| `styles` | `{ name, style, label?, text? }[]` (`EditorStylePreset`): the [ready styles](#ready-styles) the style menu and the style form offer, in order; `[]`: none. A name the format refuses, a declaration the [allow-list](/reference/content-format/) refuses or a name given twice throws. Default: `DEFAULT_STYLES`, eight styles (below) |
| `featured` | `string[]`: the [toolbar](#the-toolbar)'s inserts shown as buttons, in order, before "Elements": component tags, `tag:template` for a named starter, and `text`, `picture`, `formula`, `page-break`. Unknown names are left out. Default: `DEFAULT_FEATURED`, empty (every insert is in "Elements" and "Templates") |
| `toolbarLayout` | `ToolbarLayout`: the [toolbar](#its-layout)'s items and their order, as groups of item names (`TOOLBAR_ITEMS`), a rule between groups; an item not named is not drawn. Default: `DEFAULT_TOOLBAR_LAYOUT`, the toolbar as it is below |
| `pageActions` | `PageAction[]`: the controls of each [page's head](#pages), in order: `add-title`, `check`, `paper`, `join`, `delete`; one not listed is not drawn. Default: `PAGE_ACTIONS`, all five in this order |
| `registry` | `CustomElementRegistry`: where the elements are defined. Default: the global `customElements` |

An option replaces its default and is never merged with it. Extend a list with the built-ins spread first, for
example a [component of your own](/guides/custom-component/):

```ts
import { builtInDefinitions, builtInEditors, builtInElements, defineEditor } from '@astl/astrolabe/editor';

defineEditor({
  components: [...builtInDefinitions, yesNoDefinition],
  editors: [...builtInEditors, yesNoEditor],
  elements: [...builtInElements, yesNoElement],
});
```

To let authors use fewer types, set the `components` attribute: the other types stay registered, so pasted content
of those types is kept and reported. To register fewer, pass fewer `components`: the default `editors` and `elements`
follow them. A list you pass still replaces its default, and an editor descriptor without its component throws.

```ts
const tags = ['astl-gap', 'astl-choice'];
defineEditor({ components: builtInDefinitions.filter((d) => tags.includes(d.manifest.tag)) });
```

There is no `secret`: the preview compiles in the browser with a random secret and salt, so preview ids never match
published ones.

## Attributes and properties

| Name | Values | Default | Meaning |
|---|---|---|---|
| `locale` (attribute, property) | `en`, `pl` | the editor's `lang`, else the browser languages, else `en` | UI locale of the kit and the surface; also the `lang` of a new document |
| `components` (attribute, property) | space-separated tags, or `string[] \| null` | `null`: every registered type | the types of the toolbar, the inspector, validation and the preview; other types stay in the document and show `ELEMENT_UNKNOWN` |
| `featured` (attribute, property) | space-separated names, or `string[] \| null` | `null` | the toolbar's inserts as buttons, for this editor, in place of the `featured` list of `defineEditor`; `null` keeps that list |
| `toolbarLayout` (property) | `ToolbarLayout \| null` | `null` | the toolbar's items and their order, for this editor, in place of the `toolbarLayout` of `defineEditor`; `null` keeps that layout; a change applies at once ([its layout](#its-layout)) |
| `page-actions` (attribute; property `pageActions`) | space-separated `add-title`, `check`, `paper`, `join`, `delete`, or `PageAction[] \| null` | `null` | the controls of each page's head, in order, for this editor, in place of the `pageActions` of `defineEditor`; `null` keeps that list; a change redraws the heads at once ([pages](#pages)) |
| `view` (attribute, property) | `visual`, `source`, or a host view's name | `visual` | what the editor shows: the text, its HTML, or a host's view ([views](#views)); an unknown name shows the text, and so does `source` on a surface that edits the source as text |
| `views` (attribute, property) | a list of `{ name, label }`, as JSON in the attribute; or `null` | `null` | the host's views, for this editor, in place of the `views` of `defineEditor`; `null` keeps those |
| `panels` (attribute, property) | space-separated `issues`, `inspector`, or `string[] \| null` | `null`: issues, then inspector | the side column's panels, in order; empty: no side column, the surface takes the width ([your own layout](#your-own-layout)) |
| `theme` (attribute, property) | `light`, `dark`, `hc`, `auto` | `auto` | written to `data-theme` and passed to the kit elements and the preview |
| `hint-position` (attribute; property `hintPosition`) | `row`, `top` | `row` | where the preview's player puts a question's hint, as [`hint-position`](/reference/player/#attributes) on `<astl-player>` (another value is `row`): set it as your students' player has it; a change applies at once |
| `field-look` (attribute; property `fieldLook`) | `box`, `line` | `box` | how the preview's fields in running text look, as [`field-look`](/reference/player/#attributes) on `<astl-player>`: set it as your students' player has it; a change applies at once |
| `page-nav` (attribute; property `pageNav`) | `bar`, `contents` | `bar` | how the preview's player shows a view of several pages, as [`page-nav`](/reference/player/#attributes) on `<astl-player>` (another value is `bar`): set it as your students' player has it; a change applies at once |
| `previewPolicy` (property) | `AttemptPolicy \| null` | `null`: `PRACTICE_POLICY` | the policy the preview plays and grades under: the one your students get, when it offers less than practice (no hints, no check of one interaction); a change plays a shown preview again |
| `fileStore` (property) | `FileStore \| null` | `null` | where the preview's questions send the files an author tries them with, as [`fileStore`](/reference/player/#properties) of `<astl-player>`; `null`: they say that files are off. Give it one that forgets ([Files from students](/guides/files/#in-the-editor)); a change applies at once |
| `value` (property) | source HTML (`<astl-doc>`) | an empty `<astl-doc>` in the UI locale's `lang` | reads `adapter.getSource()`, writes `adapter.setSource()`; kept until there is an adapter |
| `adapter` (property) | `EditorAdapter \| null` | TipTap, on a surface the editor creates | setting another adapter swaps the editor; `null` brings the TipTap surface back, with its document, unless a `slot="surface"` child is there |
| `authoring` (read-only property) | `Authoring` | | the kit's logic for these registrations, locale and components: `validate`, `describe`, `outline`, `preview` and more |
| `ready` (read-only property) | `Promise<void>` | | resolves when the editor is first ready: its surface loaded (or your `adapter` set) and the value in place, so `adapter`, `authoring` and `value` are usable |
| `toolbar` (read-only property) | `AstlToolbar \| null` | | the toolbar (`part="toolbar"`) once the editor has rendered: its box, `popupOpen` ([Escape](#escape)), `openMenu(menu)` and `openStyle(target)` |
| `--astl-editor-toolbar-block-size` (custom property) | a length in px | | the toolbar's block size, which the editor keeps on itself and updates when the toolbar wraps ([your own layout](#your-own-layout)) |
| `preview()` (method) | `Promise<void>` | | compiles the value and plays it in the preview, as the preview's own button does; resolves when it plays or shows why it cannot |
| `surface` (slot) | your editor's elements | the TipTap surface | with an `adapter` set (also before `defineEditor` runs) or a `slot="surface"` child when the editor first renders, TipTap is never loaded |
| `toolbar-start`, `toolbar-end` (slots) | your elements | none | at the start and at the end of the toolbar's bar, wrapping with its groups, each with a tab stop of its own ([your elements in the toolbar](#your-elements-in-the-toolbar)) |
| `astl-editor-change` (event) | no detail | | after every change of the document, the author's or `value`; bubbles and is composed |
| `astl-editor-ready` (event) | no detail | | each time an editor becomes ready: first, and again with a new `adapter` (a swap, a reconnect); bubbles and is composed |
| `view-{name}` (slot) | a host view's elements | | shown in the surface's place while `view` is `{name}` |
| `start` (slot) | your elements | no column | a column before the surface, in the work row ([your own layout](#your-own-layout)); there only while the slot has elements |
| `end` (slot) | your elements | no column | a column after the surface and after the side column, if there is one; there only while the slot has elements |
| `astl-editor-view` (event) | `detail: { view }` | | after each change of `view`, the author's or the host's; bubbles and is composed |

The TipTap schema keeps every registered type, whatever `components` says, so pasted content is never dropped. To
check a source as the editor does: `editor.authoring.validate(editor.value)`.

Parts: `work` (the row of the columns), `start` and `end` (the host's columns), `surface`, `toolbar` (with
`toolbar-bar`, `toolbar-button`, `toolbar-button-<name>` for each button by its name ([the buttons' parts](#the-buttons-parts)),
`toolbar-icon-button` for the buttons that are an icon alone, `toolbar-views` for the
view switch and `toolbar-view` for each of its options, `toolbar-separator` for the rule between groups,
`toolbar-icon`, `insert` and `insert-menu` inside it), `status-line`, `source`, `side`, `inspector` (with
`inspector-header`, `inspector-id`, `inspector-actions`, `inspector-issue`, `inspector-field` and `inspector-label`
inside it: [the inspector](#the-inspector), and its help for students as `inspector-help`, `inspector-help-toggle`,
`inspector-help-summary`, `inspector-help-body`, `inspector-help-add`, `inspector-help-move` and
`inspector-help-remove`: [Help for students](#help-for-students); an open answer's rubric as `inspector-rubric`,
`inspector-rubric-picture`, `inspector-rubric-tool`, `inspector-rubric-add`, `inspector-rubric-remove`,
`inspector-rubric-total` and `inspector-rubric-clear`: [Grading an open answer](#grading-an-open-answer); and
`inspector-check-targets` and `inspector-checked-by`: [Check buttons](#check-buttons)), `issues` and `preview` (with its player's help parts
`preview-help`, `preview-check`, `preview-check-summary`, `preview-advice`, `preview-advice-icon`, `preview-help-actions`, `preview-check-button`, `preview-hint-offer`, `preview-hint-button`, `preview-hint-icon`, `preview-hint-cost`, `preview-hints`, `preview-hint`, `preview-hint-label`, `preview-hint-key`, `preview-hint-button-key`, `preview-hint-label-key`, `preview-hint-star`, `preview-help-feedback`, `preview-help-why`, `preview-help-problem` and `preview-help-top`: [Help rows](/guides/looks/#help-rows), and its [rubric parts](/reference/player/#parts) as `preview-rubric`, `preview-rubric-actions` ... `preview-rubric-missing`, and `preview-teacher-points`, `preview-teacher-points-waiting` and `preview-teacher-points-given` for the [points from a teacher](/reference/player/#points-from-a-teacher)). The insert menus have no part of their own:
they are "Elements" and "Templates" in the toolbar (`insert-menu`). Tokens set on `<astl-editor>` reach the kit elements, the preview player and the surface; see
[Looks](/guides/looks/#override-tokens-with-css). The surface has hooks of its own: [Theming the
surface](#theming-the-surface).

The kit never publishes. When the author saves, take `editor.value`, validate it (`editor.authoring.validate`) and
store it; a source with zero errors compiles, warnings are advice.

## A textarea instead of TipTap

Put the textarea (and its label) in `slot="surface"` and set `adapter` to `createTextareaAdapter`, which edits the
source as text and keeps your formatting:

```html
<astl-editor>
  <label slot="surface" for="source">Source (HTML)</label>
  <textarea slot="surface" id="source"></textarea>
</astl-editor>
```

```ts
import { createTextareaAdapter, defineEditor } from '@astl/astrolabe/editor';

defineEditor();
const editor = document.querySelector('astl-editor');
editor.adapter = createTextareaAdapter(editor.querySelector('textarea'));
```

Until the adapter is set, the kit waits: its buttons are disabled and the issues list is empty. The toolbar shows what
the adapter can do: the textarea adapter has no formats, history or blocks, so it gets the featured inserts and the
insert menus only, and the inserts put the snippet at the caret. The textarea is the HTML already (`editsSource`), so
the editor offers no "HTML" view of it: no view switch, unless you add [views](#views). It runs live on the
[authoring kit example](/examples/authoring-kit/) page (`examples/editor-textarea`).

## Your own editor

Any editor works the same way: its element in `slot="surface"`, and an `EditorAdapter` over it in `adapter` (source
in and out, one element by id, the selection, change events). Its optional capabilities turn on more of the toolbar:
`format` and `formatState` the format buttons, `undo` and `redo` the history buttons, `wrap` the types' commands,
`style` the [style controls](#styles) and the layouts. How to write one for CKEditor, Lexical or ProseMirror:
[Any WYSIWYG editor](/guides/any-editor/#writing-an-adapter-for-your-editor).

## The TipTap surface

The surface is a TipTap editor (StarterKit restricted to the content format) in the editor's light DOM, slotted into
`surface`: ProseMirror selection is unreliable inside shadow roots. It is imported on demand, as its own chunk; while
it loads, the surface says "Loading the editor…" in a status message, and if the chunk cannot be loaded, "The editor
could not be loaded. Reload the page to try again." while the kit stays disabled. Its nodes come from the manifests:
inline types are atoms shown as chips, blocks with rich children are framed with their children editable, other
blocks are atoms. A chip shows its answer: an icon, the answer (a gap's, a select's correct option, a drop's word)
and "+2" when two more answers count; without one it says "No answer" with a warning icon and a dashed border, not by
colour alone. Its title names the type and the answer ("Gap: grey"). TipTap adds no `<style>` element: the surface stylesheet is adopted, so the editor works under
the strict policy of the [security checklist](/guides/security/).

- An option, a statement or any child with a flag (a choice's `correct`) has a marker before its text: a toggle
  button named by the flag and the text ("Correct answers: an owl", pressed when set). Space, Enter or a click sets
  or clears it, one undo step. "Add option" under the last child adds an empty one with the cursor in it; a block
  without its prompt has "Add prompt" there too, which puts one at the block's start. In a block whose children are
  marked words in its text (Select words), "Add option" ends its last line with a new marked word ("word", a fresh
  id), selected: what the author types replaces it and stays the word, one undo step with the add.
- Enter in a child adds a sibling: another option after an option, the first option after the prompt. Nothing of
  the answer is copied (an option's `correct`), and each child keeps a local id of its own: a new or pasted copy
  gets `<tag>-<n>`, for example `option-1`. A child loaded without an id gets one too and keeps its answer.
- Backspace or Delete in an empty prompt takes it away. Ctrl/Cmd+A in a prompt or an option selects its text; a
  second press selects the whole exercise.
- A pasted or dropped copy of a component or a page whose id another one has gets a fresh id, as the insert menu
  makes them (`gap-2`), and keeps everything else, its answer too. The ids inside it (a choice's option ids) are local
  to it and stay. Cut and paste is a move: the id stays.
- `<astl-doc>` keeps its attributes as written; rich text keeps `lang` and `dir`, never other attributes.

## The toolbar

The toolbar (`<astl-toolbar>`) spans the editor, above the status line, the text and the side column. By default, in
order: the style menu (paragraph, heading, subheading, your own styles); font and size; bold, italic, underline, link;
text colour, highlight and the hand-drawn mark; alignment and spacing; the bulleted and numbered lists and clear formatting; the `featured`
inserts as buttons, "Elements" and "Templates"; the types' commands on the selection ("Mark word"); the view switch; undo
and redo. A host lays it out with [`toolbarLayout`](#its-layout). Its groups wrap into rows when they do not fit in one
(at 624 px, with 44 px targets, they take three to five), so every button is in view. Under 30rem (a phone) the formats,
from the style menu to clear formatting, are one row that scrolls sideways, with a shade at an edge where more buttons
lie; under it the inserts, the types' commands, the view switch and undo and redo wrap, so none of them is ever out of
view.

- "Elements" opens a popover with every component, "Picture", "Figure or graph", "Formula", "Music", "Badge", the help
  for students, "Check button" and "Page break";
  "Templates" one with every starter;
  "Layout" (when the adapter has `style`) one with the [layouts](#styles), "Frame", "Steps", "Speech bubble", "Margin
  note", "Task", "Horizontal line", "Table" (a picker beside the list, in its place on a phone), the six diagrams and the
  four charts.
  Each entry has its icon, its name and a line on what it does; the lines load when a menu first opens
  (`menuMessages`). Both search as you type (any case, accents ignored); Enter in the search inserts the first match,
  the arrow keys move along the entries.
- Every popup opens under its button and stays inside the viewport, the picture dialog too, also on a page that enlarges
  its text with `zoom`: no wider or taller than the viewport (it scrolls inside), moved along to fit, and above its
  button where it fits only there.

- It is one tab stop: the arrow keys, Home and End move along it (the view switch included), Tab goes on to the text.
  Up or Down on a button with a popup (the style menu, font, size, the colours, the hand-drawn mark, alignment,
  spacing) opens it.
- A press never moves the cursor: a pointer press leaves the focus in the text, and a key press gives it back there,
  the selection kept.
- Each format button shows the state at the cursor: pressed (`aria-pressed`), or unavailable (`aria-disabled`, dashed,
  still in the arrow-key order). In a component's text (an option) only the marks and text styles are available; with a
  component selected, none of them, and the style menu leads to its form.
- Link asks for the address in a small dialog. An address `urlPolicy` refuses is not applied, and the dialog says so;
  "Remove link" takes the link off.
- A featured gap on a selected word makes that word its answer: the word becomes the gap (`{{selection}}` in its
  template). A featured block (a question) goes after the block with the cursor; "Text" adds an empty paragraph
  after it.
- The view switch is a radio group ("Visual", "HTML", then the host's views): the view on show is checked. Each of
  the two says what it shows in its tooltip, which is also its description for a screen reader: "Edit the exercise as
  formatted text", "Edit the exercise as HTML". Away from the text, the format and insert buttons are unavailable.
- An adapter without a capability gets no button for it: no format buttons without `format`, no undo and redo
  without `undo`.

```html
<astl-editor featured="text astl-gap astl-choice picture"></astl-editor>
```

### Its layout

`toolbarLayout`, an option of `defineEditor` or the element's property (which wins; `null` keeps the option's), lays
the toolbar out: a list of groups, each a list of item names, in the order they show, with a rule between groups. A later
`defineEditor` call replaces it. A change applies at once, and the editor keeps its surface, its cursor and its undo
history.

| Name | Item |
|---|---|
| `style` | the style menu |
| `font`, `size` | font and size (with an adapter that has `style`) |
| `bold`, `italic`, `underline`, `link` | the marks and the link |
| `color`, `highlight` | text colour and highlight (`style`) |
| `ink` | the hand-drawn mark (`style` with `setInk`) |
| `align`, `spacing` | alignment and spacing (`style`) |
| `bulleted`, `numbered` | the lists |
| `clear` | clear formatting (`style`) |
| `featured` | the `featured` inserts, in their order |
| `elements`, `templates`, `layouts` | "Elements", "Templates" (while a type has starters) and "Layout" (`style`) |
| `wraps` | the types' commands on the selection ("Mark word") |
| `views` | the view switch (with two views or more) |
| `undo`, `redo` | undo and redo |

`TOOLBAR_ITEMS` lists the names. `DEFAULT_TOOLBAR_LAYOUT` is the toolbar above:

```ts
[
  ['style'], ['font', 'size'], ['bold', 'italic', 'underline', 'link'], ['color', 'highlight', 'ink'],
  ['align', 'spacing'], ['bulleted', 'numbered', 'clear'], ['featured', 'elements', 'templates', 'layouts'], ['wraps'], ['views'], ['undo', 'redo'],
]
```

- An item not named is not drawn, an unknown name is skipped, and a name given twice shows at its first place.
- The adapter's capabilities still apply: an item it cannot do is not drawn, whatever the layout says (no formats
  without `format`, no undo and redo without `undo`), and a group left with nothing goes, with its rule.
- The view switch is a group of its own: named in a group with other items, it parts that group there, with no rule
  after it.
- Undo and redo, as the last group, go to the end of their row; anywhere else they stay where they are.
- The toolbar stays one tab stop, and the arrow keys, Home and End follow the order on show.
- Under 30rem each run of groups of formats alone (`style` to `clear`) is one row that scrolls sideways, and every
  other group wraps, button by button, so none of its buttons is ever out of view; so does a group that mixes formats
  with other items. All of it in the layout's order.

```ts
import { DEFAULT_TOOLBAR_LAYOUT, defineEditor } from '@astl/astrolabe/editor';

// Undo and redo first, then the default without the colours and without "Templates" (a group left empty goes).
const hidden = ['undo', 'redo', 'color', 'highlight', 'templates'];
defineEditor({
  toolbarLayout: [['undo', 'redo'], ...DEFAULT_TOOLBAR_LAYOUT.map((group) => group.filter((name) => !hidden.includes(name)))],
});
```

### The buttons' parts

Each button is a part of its own besides `button`: `button-<name>`, its item's name (`button-bold`, `button-elements`,
`button-undo`). Items of several buttons name each one:

- a featured insert: `button-insert-<name>`, its featured name with a starter's `:` as `_`: `button-insert-astl-gap`,
  `button-insert-astl-choice_multiple-choice`, `button-insert-text`, `button-insert-picture`,
  `button-insert-page-break`;
- a type's command: `button-wrap-<tag>` (`button-wrap-astl-mark-words`);
- a view: `button-view-<name>` (`button-view-visual`, `button-view-source`, a host view's name).

Any other character a CSS name cannot hold becomes `_` too. `<astl-editor>` exports each as `toolbar-button-<name>`:

```css
astl-editor::part(toolbar-button-elements) {
  border-color: var(--astl-accent);
}
```

### Your elements in the toolbar

Children of `<astl-editor>` with `slot="toolbar-start"` or `slot="toolbar-end"` show at the start or at the end of the
toolbar's bar, in its band (`toolbar-bar`), and wrap with its groups. Under 30rem they wrap with the run of actions
beside them (by default the end, after undo and redo), and beside a row of formats take a row of their own (by default
the start, above the formats). A slot without elements takes no room. They are your controls in the toolbar (inside its
`toolbar` role): each keeps a tab stop of its own, before and after the toolbar's one, and the arrow keys pass them by.
A press on one is yours and takes the focus, where the toolbar's own buttons leave it in the text. Their looks are
yours too. `<astl-toolbar>` has the same slots, named `start` and `end`.

```html
<astl-editor>
  <button slot="toolbar-end" type="button">Save</button>
</astl-editor>
```

### Escape

Escape closes the toolbar's open popup: from inside it, and the focus goes back to its button, or from anywhere else in
the editor, as the style panel stays open while the focus is elsewhere. That Escape stops inside the editor, so a keydown
listener on `<astl-editor>` or above it hears only the Escapes no popup used; `defaultPrevented` cannot tell it, as
ProseMirror cancels every Escape in the text. The picture dialog does the same, and so does the whole window in which a
[figure](#figures-and-graphs) is drawn or a [model answer](#grading-an-open-answer) drawn or written. `editor.toolbar.popupOpen` says whether one of the toolbar's
popups is open, for code that runs before it (a listener in the capture phase).

```ts
editor.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMyCard(); // never an Escape that closed a popup of the toolbar
});
```

## Blocks

Each page is one flowing text, as in a word processor. A block component directly on the page (a closed question, a
word bank) is framed; the content between two of them (paragraphs, headings, lists, pictures, with the gaps in their
text) runs unframed. The content format has no blocks: they are a way to show and move a page's content, and the
source stays as it is.

- A frame has a label tab at its top start: the type's icon, its name in bold and a summary, how many items it holds
  of the kinds it repeats (options, words, cards) and its points: "Closed question · 4 items · 1 pt" ("4 elementy ·
  1 pkt" in Polish). Never an id. A press on the tab puts the cursor in the component, or selects one with no text to
  write in, so that the inspector shows it. The line under a task that says what only the settings hold (the numbers of
  a written calculation, the parts of a shape to colour) does the same.
- The frame with the cursor is marked: its border in the accent colour, its tab filled. In the light DOM it carries
  the attribute `data-astl-current` (and the class `astl-frame-current`), on that one frame: a host finds it with
  `editor.querySelector('[data-astl-current]')` to draw a line from it to its own panel. With the cursor in a
  layout's text and in no frame there, or the layout or one of its columns selected whole, the layout carries it
  instead (with the class `astl-layout-current`): the cases where the style targets list the layout before any other
  element. So does a [frame](#styles) (`astl-box`, with the class `astl-box-current`) with the cursor in its title, its
  tag or its own text, in no exercise, figure, layout, steps, speech bubble, task or table there, or selected whole, a
  task (`astl-task`, with the class `astl-task-current`) with the cursor in its own text, steps (`astl-steps`, with the
  class `astl-steps-current`) with the cursor in a title or a step's own text or in what to get ready, a speech bubble
  (`astl-bubble`, with the class `astl-bubble-current`) with the cursor in its words, a margin note (`astl-note`, with the
  class `astl-note-current`) with the cursor in its own text, and a table (its box, with the class `astl-table-current`)
  with the cursor in its caption or a cell's own text. In other text there is none.
  At most one element has it.
- A frame (`astl-box`), a task (`astl-task`), a sub-task and steps are no blocks: the blocks they hold are on the page's
  list, in reading order, their heads aside. A move takes a block next to one into it (its last place going up, its
  first going down), from a step into the next or the one before, and its first or last block out of it; one left
  without content keeps an empty line. No block moves into what to get ready for steps, which holds no questions.
- A frame whose component has errors or warnings is dashed, in the colour of its worst issue, and says them under its
  tab as the issues list does, without the page ("Question 2 has no correct answer."), the severity word first for a
  screen reader. Nothing in the notes takes the focus. The frames follow a moment after each change.
- The [inspector](#the-inspector) moves and deletes the component with the cursor.

A host reads the blocks from the outline and follows the cursor to show the page being edited:

```ts
const { pages } = editor.authoring.outline(editor.value);
// pages[0].blocks: [{ kind: 'text', label: 'Gap', points: 1, errors: 0, ... }, { kind: 'component', tag: 'astl-choice', ... }]
const adapter = editor.adapter;
adapter?.onCursorChange?.(() => {
  const at = adapter.getCursor?.(); // { page: 'animals', index: 1 }, or null
});
adapter?.moveBlock?.({ page: 'animals', index: 1 }, 'up'); // false at the page's start
adapter?.removeBlock?.({ page: 'animals', index: 0 });
```

## The inspector

With a formula selected, the inspector shows the formula's form instead ([Formulas](#formulas)), under its own header
with the heading "Formula". With the cursor in a component, the inspector's header (`part="header"`, also `part="head"`;
`<astl-editor>` exports it as `inspector-header`, and the other parts below as `inspector-id`, `inspector-actions`,
`inspector-issue`, `inspector-field` and `inspector-label`) shows its icon (the descriptor's), its type as the heading
and its `id` in a small monospace chip (`part="id"`) when it has one. For a block component the header goes on with icon
buttons, in `part="actions"`: "Move up", "Move down" and "Delete". Their texts are their accessible names and tooltips.
They act on the cursor's block through the adapter's `moveBlock` and `removeBlock`; an adapter without one of them, or
without `getCursor`, gets no button for it.

Under the header come the element's own issues, the sentences its frame shows, each a banner (`part="issue"`) in its
severity's colour with an icon and the severity word for a screen reader: never colour alone. Below them, the form:
each field is a `part="field"` and its label a `part="label"`. The form has one column; set the custom property
`--astl-inspector-columns` to `2` (on `astl-editor::part(inspector)`, or on your own `<astl-inspector>`) and short fields (a
select, a number, a short text) take one column each, while checkbox groups, lists and fields with an upload span the
row. The per-element look is called "Element style" ("Styl elementu"), so it does not clash with a host's own "Look"
view.

```css
astl-editor::part(inspector) {
  --astl-inspector-columns: 2;
}
```

- A move or a delete is one undo step (Ctrl+Z), and the editor's one live region says what happened ("Block moved up,
  now block 1", "Block 2 deleted"). Moving a question past text joins the text around it into one block.
- At the page's start or end, a move is unavailable (`aria-disabled`, dashed) and keeps the focus; after a delete the
  focus goes back to the text.

### Help for students

A graded element's card opens with "Help for students" ("Pomoc dla ucznia"), right under its head, before its fields,
loaded on first use. It is a disclosure, closed for each element until it is opened: its button (a chevron, the title,
`aria-expanded`) says what the element has while closed ("2 hints (1 important) · explanation · feedback", or "none").
Open, it shows the hints in order, each with its text, its cost, its importance, "Move hint 1 up", "Move hint 1 down" and "Remove hint 1" (icon
buttons, their names also their tooltips; a drag of its handle orders them too), then "Add a hint"; the explanation;
and the four feedback texts ("Correct", "Wrong", "Partly correct", "Skipped"). A hint's cost is a select: "Free", or
10%, 25% or 50% of the question's points, said in points from a compilation of the element alone ("-25%: -0.5 of 2
points"; the share alone while it does not compile); a cost the source has besides those stays as an option of its
own. Its importance is a select too, "Normal" or "Important" (`importance="key"`). "Add a hint" adds a draft: the source
gets the hint with its first text (and what was picked for it), and a draft the focus leaves empty goes, so adding never leaves an empty hint behind (`HELP_EMPTY`). An empty explanation or
feedback text is none; while the element has one, "Remove the explanation" (an icon beside its label) takes it away.
The fields edit plain text: blank lines part paragraphs and a single line break stays one (text alone in a field in a
line of text), so a text edited there loses the formatting it had; one left alone keeps it, and a field whose text has
formatting says so under it before the first change. Parts: `help` (the section), `help-toggle`, `help-summary`,
`help-body`, `help-add`, `help-move` and `help-remove`, which `<astl-editor>` exports as `inspector-help`,
`inspector-help-toggle` and so on.

"Elements" has "Hint", "Explanation" and "Feedback": with the cursor in a graded element they open its card's help at a
new hint (a draft), at its explanation or at the next feedback text it lacks, focused and writing nothing yet; in a
task, outside its questions, they go into the task (the task's help, which its own Check shows: "One Check for the
whole task" must be on, or the warning `TASK_HELP_UNCHECKED` says so); elsewhere they go on the page. A task's help is
a labelled box like a page's, whose "Move to" offers the task's questions. On the surface a question's help is not drawn: the editor shows the exercise as close
to the students' view as it can. Its frame's tab says what it has with tags after its summary ("Closed question · 3
items · 2 pts", then "2 hints", "Explanation", "Feedback"); a tag puts the cursor in the question and opens that part
of its help in the card, focused. The tags are out of the Tab order, as the frame's position line is: the card is the
keyboard's way. A tag fires `astl-help-open` (`HELP_OPEN`), which bubbles out of the editor (`detail: { element,
part }`, `part` one of `hints`, `explanation`, `feedback`); unless a host cancels it, the editor's own inspector opens
the help (`inspector.openHelp(part)`). A host that shows its own `<astl-inspector>` cancels it, shows its card and
calls `openHelp(part)` on it (`HELP_OPEN`, `HelpOpen` and `HelpPart` come from `@astl/astrolabe/editor`, as
`AstlInspector` does). The help stays in the source as the question's children, so a copy or an undo keeps it;
no key selects it on the surface.

Help on the page (outside every question) is a compact labelled box in place, editable like the rest, with a select for
a feedback text's verdict and a cross that takes it away ("Remove the hint"); an empty box has a line that says what to
write there ("Write the hint...") and also goes with Backspace or Delete. A hint's box has a select for its importance.
A page's hints are free, so a hint on the page has no cost to pick; one with a cost (a source written for 0.1) says so, with "Make it free". A hint or the explanation
on the page has "Move to question...": it lists the page's graded questions and moves the box into the chosen one,
after its help, in one undo step (into a field in a line of text as text, its paragraphs joined by line breaks); a
question with an explanation takes no second one, and says so in the list. The preview plays the
exercise under `PRACTICE_POLICY`: a Check for each question, hints, feedback and "Why?" as students get them. A host
whose students get less (an author turned hints off, say) sets that policy as `previewPolicy`, and the preview offers
what they get.

### Advice by score

"Elements" has "Advice by score" ("Rada zależna od wyniku"): the [bands of
scores](/reference/content-format/#advice-by-score) with a text for each. It goes on the page itself, after the block
with the cursor, with two empty bands, below half of the points and from half up, and the cursor in the first. It is by
the points of the whole exercise; where there is such advice already, by those of its page. A reference sheet has no
points, so the menu leaves it out there.

- **The box** says whose points it goes by, in a select. Under it a bar shows the bands from 0 to 100%, in the colours of
  the stripes beside their texts. Each band has two fields, where it begins and ends, and its text, written in place
  like any other. A field is written once it is left; beyond the scale it takes its end.
- **"Add a band"** makes one for the lowest scores that have none, else for the upper half of the widest band. A cross
  takes a band away, as Backspace or Delete does an empty one; the cross in the box's head takes away the whole advice.
- **Scores in two bands or in none** are said in the box at once, in the words of the issues (`SCORE_BANDS_OVERLAP`,
  `SCORE_BANDS_GAP`), until they fit.
- **For a host's own insert menu**: `insertScoreBands(adapter)` (from `@astl/astrolabe/editor`, or `@astl/editor`) does the
  same, with the kit's messages `insert.scoreBands` and `insert.scoreBands.description` for its label and line.

### Grading an open answer

The card of a question that students answer in their own words or with a drawing has "Grading" ("Ocena") under its
fields, loaded on first use: the question's [rubric](/reference/content-format/#rubrics-for-open-answers). Students see it
only once their answer is checked, and all of it is optional.

- **"Model answer"** is made with the student's own tools. "Draw the answer" or "Write the answer" opens the question over
  the whole window with the board or the text editor students have, [drawings](/reference/formatted-answers/#drawings)
  between the lines included where the question takes them. Each change is in the source at once; "Done" or Escape leads
  back to the card, which shows the answer as students will see it, and "Change the drawing" or "Change the text" opens it
  again. A formula typed for [axes](/reference/drawings/#axes-and-graphs) draws its graph there, also where students are to
  draw it themselves. An answer in plain text is a field in the card.
- **"What the points are for"** lists the criteria, a row for each: its text, its points (1 for a new one) and a button
  that removes it. "Add a criterion", or Enter in the last row, adds a row, a draft that goes when it is left empty.
  The card says what the points add up to and writes it as the rubric's `points`. A row edits plain text: one left
  alone keeps its formatting and formulas, and one that has some says so.
- **"Notes for the grader"** are for whoever grades: no student ever gets them.

The surface draws none of it, as it shows the exercise as students get it: what a question holds goes with it in a copy, a
move and an undo, and no key beside it takes it away. The preview shows it where the author compares there, as a student
does. A question that has a rubric but takes none (a worked example, one turned into another type in the source) says so
in its card, with "Remove the grading". Parts: `rubric` (the section), `rubric-picture` (the model answer shown),
`rubric-tool` (the button that makes it), `rubric-add`, `rubric-remove` (a criterion's), `rubric-total` and `rubric-clear`
("Remove the grading"), which `<astl-editor>` exports as `inspector-rubric`, `inspector-rubric-picture` and so on.

### Check buttons

"Elements" has "Check button" ("Przycisk Sprawdź"): one Check for several questions (a
[Check element](/reference/content-format/#checks-for-several-questions)). It goes after the block with the cursor,
with a fresh id (`check-1`) and as its `for` the questions it takes there, the graded inline questions of the run of
text right above it; the source says them, so moving text later does not change what it checks. It stays selected.

- **On the surface** it is the compact button the player shows (`astl-check`, its button `astl-check-button`: its
  `label`, else "Check") with a tag saying how many questions it checks (`astl-check-tag`: "3 questions"; with none,
  "No questions", dashed in the warning colour, and `data-empty` on `astl-check`). While it is selected, its questions
  have a dashed outline in the accent colour (`astl-check-target`), fields in the text and framed questions alike. It is
  a block of its own: the card moves and deletes it, and Backspace or Delete takes it away when it is selected.
- **Its card** has its text ("Button text", empty for "Check") and "Questions it checks" (`part="field
  check-targets"`): every graded question of its page in order, block questions too, each by its number among those
  of its type on the page ("Gap 2", "Closed question 1"), ticked when it checks them. A tick or an untick writes its `for` in the page's order (none
  ticked: an empty `for`, and the warning that it has nothing to check). A question another check has is unavailable
  and says which ("Checked by Check button 2"). `authoring.inspect` gives this model (`check-targets`,
  `CheckTargetsFieldModel`).
- **A question it checks** says so in its card, under its head: "Checked by Check button 1" (`part="checked-by"`), a
  button that selects the check (`adapter.select(id)`); `InspectorModel.checkedBy` has it.
- **An automatic Check.** Where two or more questions of a run of text have no Check element, the player gives them one
  after the last of them; the surface shows it there, dashed (`astl-check astl-check-auto`, its tag "automatic · 3
  questions"), with "Make it a button" (`astl-check-make`), which writes a Check element for them in its place, selected,
  in one undo step. It is not in the source.
- **The outline** lists each page's checks (`OutlinePage.checks`: `{ id, label, targets }`) and automatic ones
  (`OutlinePage.automatic`, the questions of each), says which check has each question (`OutlineComponent.check`), and
  has the check as a block of its own (`kind: 'check'`, labelled "Check button").
- **For a host's own insert menu**: `insertCheck(authoring, adapter)` (from `@astl/astrolabe/editor`, or
  `@astl/editor`) does what the entry does, its `for` filled and, in the TipTap editor, selected in one undo step, and
  returns its HTML. Its label and line are the kit's messages `insert.check` and `insert.check.description`
  (`authoring.t(EDITOR_NAMESPACE, 'insert.check')`). It is no component, so `builtInEditors` does not list it.
- **For a host's own card**: the adapter reports a selected check as `{ id, tag: 'astl-check' }`
  (`getSelection`), with no style targets, so a card that shows `<astl-inspector>` for the selection shows its model.
  The surface's classes are its parts: it lives in the light DOM, so a host's stylesheet reaches them; the button and
  the tag follow `--astl-editor-control-size`, `--astl-editor-control-font-size` and
  `--astl-editor-control-icon-size`.

## The status line

Under the toolbar, the status line (`part="status-line"`) counts the document's elements and points from its outline,
then says "Ready to share" when it has no errors, or how many errors and warnings it has: "4 elements · 5 pts ·
Ready to share", "2 błędy · 0 ostrzeżeń". It follows a moment after each change. It is text to read, not a live
region: the editor's notice line stays its one live region.

## Views

`view` says what the editor shows; the toolbar's view switch sets it, and so may the host. Each change dispatches
`astl-editor-view` (`detail: { view }`).

- `visual` (the default): the text, with the inspector and the issues.
- `source`: the document's HTML ([content format](/reference/content-format/) 1) in a monospace text area, labelled
  "The exercise as HTML", laid out for reading: each page, block, layout, column, list and component on a line of its
  own, indented by its level, a paragraph's text with its elements on one line. The text area grows with the text
  where the browser supports `field-sizing`. Switching back to `visual` applies the edit as one change; only looking, or laying the text out another way, changes
  nothing, and `value` stays as compact as before. With errors it stays on the HTML and lists them under it, and the
  live region says how many: no text is lost.
- A host view: `views` (an option, an attribute or a property) adds `{ name, label }` entries after the two; with
  `view` set to a name, the surface and the side column give way to the `view-{name}` slot. The umbrella has none.
- A surface that edits the source as text (an adapter with `editsSource`, such as the textarea's) is the HTML
  already: there is no `source` view, so without host views the toolbar has no switch, and beside them the surface's
  view is named "HTML".

```html
<astl-editor views='[{"name":"lesson","label":"Lesson"}]'>
  <div slot="view-lesson">The host's own view of the exercise</div>
</astl-editor>
```

## Your own layout

The work row, `part="work"`, is one row from 48rem of the editor's width: the `start` column, the surface, the side
column, the `end` column. Below it the columns stack: `start` above the surface, `end` below it and the side column.
A host puts its own elements in the `start` and `end` slots (a page list, a card). A column is there only while its slot
has elements; an empty slot takes no room and leaves no gap. In another view (HTML, a host view) both are hidden, as the
side column is. Size the column by its content (`width` on your element) or by `astl-editor::part(start)`.

```html
<astl-editor panels="inspector">
  <nav slot="start" style="inline-size: 13rem">The pages</nav>
</astl-editor>
```

The side column and both host columns stay in view while the content scrolls, within the work row, and each scrolls on
its own when taller than the window. Two hooks, set on `<astl-editor>` or an element around it:

- `--astl-editor-sticky-top`: where the sticky columns stop below the top of the window (`--astl-space-4`), e.g. under
  your own header.
- `--astl-editor-layout-gap`: the space between the toolbar, the status line, the work row and the preview
  (`--astl-space-4`); `0px` makes them bands that touch, which you then style with `::part(toolbar)`,
  `::part(status-line)`, `::part(work)` and `::part(preview)`.

To keep the toolbar in view while the page scrolls, make its part sticky (it then travels the whole editor), above the
frames' tabs, and let the columns stop under it. The editor keeps the toolbar's block size on itself as
`--astl-editor-toolbar-block-size` (in px, updated when the toolbar wraps into more rows or fewer), so the columns stop
right under it, and your own elements in the editor read it too:

```css
astl-editor::part(toolbar) {
  position: sticky;
  inset-block-start: 0;
  z-index: 2;
}
astl-editor {
  --astl-editor-sticky-top: calc(var(--astl-editor-toolbar-block-size, 0px) + var(--astl-space-2));
}
```

What the editor scrolls to (the caret, an element, a page or a sheet picked through the adapter's `select`) then stops
just below the toolbar, not under it: the editor reads the toolbar's sticky offset and height whenever its size changes
(one row or two). A picked page or sheet always comes to the top; an element that is in view already stays where it is.
Outside the editor, read the property with
`getComputedStyle(editor).getPropertyValue('--astl-editor-toolbar-block-size')`, or the toolbar's box from
`editor.toolbar`.

`panels` decides the side column. With `panels=""` there is none, and the surface takes the width; put your own
`<astl-inspector>` (or `<astl-issues>`) where you want it, with the editor's `authoring` and `adapter` once it is
ready. It follows the cursor as the built-in one does.

```html
<astl-editor panels=""></astl-editor>
<aside><astl-inspector></astl-inspector></aside>
```

```ts
const editor = document.querySelector('astl-editor');
const inspector = document.querySelector('astl-inspector');
const wire = () => Object.assign(inspector, { authoring: editor.authoring, adapter: editor.adapter });
editor.addEventListener('astl-editor-ready', wire); // again after a swap of the adapter
await editor.ready;
wire();
await editor.preview(); // the preview of the current value, as its own button does
```

## Pages

A document is one page, or several that students see one at a time. In the TipTap surface each page has a head: its
number of all ("Page 2 of 3"), a small "Add title" button, "Check this page", "Paper" (a list: "As in the whole
exercise", "Plain", "Lines", "Squares", "Dots"), from the second page on a "Join with page 1" button and, while there
are other pages, a "Delete page" button (named "Delete page Page 2 of 3"). The numbers follow every change, so every
control has a name of its own that holds the text it shows.

`pageActions` (an option of `defineEditor`, or the element's property or `page-actions` attribute, which wins) lists
the head's controls, in order: `add-title` ("Add title", with "Remove title" beside a page's title), `check`, `paper`,
`join` and `delete`. The default, `PAGE_ACTIONS`, is all five in this order. A control not listed is not drawn, while a
page's title stays in its field and the adapter's `addPage`, `mergePage`, `removePage`, `setPageCheck` and
`setPagePaper` stay for your own
controls, such as a page list beside the text. The head of a [reference sheet](#reference-sheets) takes `paper` and
`delete`. A change applies at once: the heads are drawn again, and the surface keeps
its cursor and its undo history. With [your own TipTap editor](#your-own-tiptap-editor), pass it to
`astrolabeExtensions`.

```html
<astl-editor page-actions="check"></astl-editor> <!-- pages added, joined and deleted from the host's own list -->
```

Each button has `data-action`: `add-title`, `check`, `join`, `delete` and `remove-title`, and so has the paper's list
(`paper`). The head lives in the light DOM, and its classes are the surface's stable hooks for a host's stylesheet:
`astl-page-head` (the head), `astl-page-number`, `astl-page-add-title`, `astl-page-check`, `astl-page-paper` (the
paper's word and its list), `astl-page-join`, `astl-page-delete`, `astl-page-field` (the title's row),
`astl-page-label` (the title field) and `astl-page-remove-title`.

"Paper" shows the page's own [paper](/reference/content-format/#paper), or "As in the whole exercise" for its
document's, which the document's card sets ("Paper of the pages"). A choice writes `paper` on the page in one undo
step, the first one takes it away, and the notice line says it ("Paper of page 2: squares").

"Check this page" is pressed (`aria-pressed`, filled, with a tick) while the page has `check`: in practice students
then get a Check of the page, which checks all its questions at once and shows the page's help. A click turns it on or
off in one undo step and says so on the notice line ("Page 2 has a Check of its own now."). A page with help and
without it has the warning `PAGE_HELP_UNCHECKED`, which this click ends.

A title is optional: a page without a `label` shows no title field, and the player gives it a generated heading nobody
sees ([the player](/reference/player/#untitled-pages)). "Add title" shows the field, with the placeholder "Page title"
and the name "Title of page 2" (no visible label), and puts the cursor in it. A title typed in one go is one undo step,
and Enter goes on to the text under it. Left empty, the field goes again when it loses the focus, and the document is
not touched. A page with a title shows the field with a "Remove title" button beside it: it removes the label in one
undo step, hides the field, moves the focus to "Add title" and says "Removed the title of page 2" on the notice line.

- Ctrl+Enter (Cmd+Enter on macOS), or "Page break" in the toolbar's "Elements", breaks the page at the
  cursor. A paragraph or a heading splits there (at its start the page breaks before it, at its end after it); in a
  component or any other block, the page breaks after that block, which stays whole. The new page gets a fresh id
  (`page-<n>`, which no page or component uses), no title and the `lang` and `dir` of its page, and the cursor goes
  to its first line. A document without pages becomes two. Shift+Enter is still a line break.
- Backspace at the very start of a page, Delete at the very end of the page before it, or the page's join button
  joins it to the page before: its content follows that page's, which keeps its id, title, `lang` and `dir`.
- The page's "Delete page" button deletes the page and everything on it; the cursor goes to the start of the page
  before, or of the next one when it was the first.
- Each is one undo step, and the status message says what happened ("Page 2 added", "Page 2 joined with page 1",
  "Deleted page 2") until the next edit. A page left with nothing a student would see (empty paragraphs, line
  breaks) gets the warning `PAGE_EMPTY` in the issues list, which names the page by its number and title ("Page 3
  (“Animals”) is empty").
- A component that needs another one, such as a gap for a word and its word bank, names one on its own page, or the
  insert adds one at the end of that page.

The host drives pages through the adapter: the TipTap adapter has the five methods, the textarea adapter all but
`removePage`; all are optional in `EditorAdapter`.

```ts
const { pages } = editor.authoring.outline(editor.value); // [{ id, label, check, errors, warnings, points, components, blocks }]
const adapter = editor.adapter; // TipTap's once its surface is open, or the one you set
adapter?.select('intro'); // the page "intro" to the top, the cursor at its start
adapter?.splitPage?.(); // a page break at the cursor: the new page's id, or null when there is no page there
adapter?.addPage?.('intro'); // an empty page after the page "intro" (else after the last one): its id
adapter?.mergePage?.('page-2'); // joins it to the page before: false for the first page or an unknown id
adapter?.removePage?.('page-2'); // deletes it and everything on it: false for the only page or an unknown id
adapter?.setPageCheck?.(true, 'intro'); // "Check this page" on: one undo step; false when it was on already
adapter?.setPagePaper?.('lines', 'intro'); // the page on lines; null for its document's paper
adapter?.setPageCheck?.(false); // off on every page (a document without pages becomes a page when set on)
```

### Reference sheets

A [reference sheet](/reference/content-format/#reference-sheets) (`<astl-reference>`) holds what students look up on any
page: formulas, a table, a rule. On the surface the sheets stand after the pages, or after the content of a document
without pages, each with a head of its own: its number ("Reference 1 of 2"), "Paper", "Delete sheet" and its title.

- "Reference sheet" in the insert menu, beside "Page break", adds an empty sheet: after the one the cursor is in, else
  after the last. The cursor goes to its title, which every sheet needs: the field always shows, and an empty one is an
  error in the issues list. Enter goes on to the text under it, as from a page's title.
- With the cursor in a sheet the insert menu offers only what may stand there, and says so ("In a reference sheet: what
  students read, no questions and no help for them."); the toolbar's buttons for the rest are unavailable. A question
  pasted or written there all the same is kept, with the error `REFERENCE_QUESTION`.
- The keys and commands of pages stop at the sheets: no page break in one, and Backspace or Delete joins none to
  another or to a page. "Delete sheet" deletes it with its content; the cursor goes to the sheet before it, or to the
  next one, or to the end of the pages.
- A source with a sheet between its pages, or out of its place, opens with it after the pages: the first edit writes it
  there.
- The preview shows the sheets as the player does ([in the player](/reference/player/#reference-sheets)).

The head has the page head's classes (`astl-page-head`, `astl-page-number`, `astl-page-paper`, `astl-page-delete`,
`astl-page-field`, `astl-page-label`) in a `section.astl-reference`, so a stylesheet for the one dresses the other.
Adding, deleting and a sheet's paper are one undo step each, said on the notice line ("Reference 1 added"). A host with
a list of its own beside the text reads the sheets from the outline and drives them through the adapter:

```ts
const { references } = editor.authoring.outline(editor.value); // [{ id, label, errors, warnings, components, blocks }]
const adapter = editor.adapter;
adapter?.addReference?.(); // an empty sheet after the last one (or after the sheet with the id you give): its id
adapter?.select('formulas'); // the sheet "formulas" to the top, the cursor at its start
adapter?.setPagePaper?.('squares', 'formulas'); // its paper, as a page's
adapter?.removeReference?.('formulas'); // deletes it: false for an id that is not a sheet's
adapter?.getCursor?.(); // { page: 'formulas', index: 0, reference: true } with the cursor in the sheet
```

## Pictures

"Picture" in the toolbar's "Elements" (or a featured button) asks for a picture in a dialog: a file, which `uploadAsset` stores,
a picture from your own library (`pickPicture`, below), or its address (the only way without either, as the dialog
says); then the alt text, required unless the picture is decorative (`alt=""`), and an optional caption, which makes it
a `<figure>`. The address must pass `urlPolicy`, an uploaded or chosen one too, and the surface shows only pictures
whose address passes.

```ts
import { defineEditor, UploadRefused } from '@astl/astrolabe/editor';

defineEditor({
  // `signal` aborts when the author cancels or picks another file. Check type and size on your server.
  uploadAsset: async (file, { signal }) => {
    const response = await fetch('/assets', { method: 'POST', body: file, signal });
    // Your own words, in the editor's language, shown as they are instead of the generic failure message.
    if (response.status === 413) throw new UploadRefused('This file is too large: the limit is 5 MB.');
    const { url, width, height } = await response.json();
    return { src: url, width, height };
  },
});
```

With `pickPicture`, the dialog offers "Choose from the library" beside the upload (alone without one), and so do the
inspector's [fields for a picture](/reference/authoring-kit/#inspector-changes): a map to mark, a video's poster, the
picture under a drawing. The dialog closes while your library is open, keeping what the author typed, so a modal of your
own takes the pointer and the keys with no top layer to fight; it opens again when the promise settles, with the
picture's address and size and the focus on the alt text. Give the alt text your library keeps for the picture as `alt`:
it fills in the dialog's alt text while that is empty (never over what the author typed, never into a decorative
picture), and in the inspector the element's empty alt attribute; the author may change it there, and the document keeps
its own copy. Resolve with `null` when the author closes the library without a picture: nothing changes. Settle once
your library has closed, so that its own focus trap is gone: the dialog and the fields then give the focus back
themselves (a field to its library button). `signal` aborts when the editor no longer waits (it asked for another
picture, or left the page): close your library then. A rejection says the library did not open, or, with
`UploadRefused`, says your words.

```ts
defineEditor({
  // `openLibrary` is your own modal: it calls back with the chosen asset, or on close without one.
  pickPicture: ({ signal }) =>
    new Promise((resolve) => {
      const library = openLibrary({
        onChoose: ({ url, width, height, alt }) => resolve({ src: url, width, height, alt }),
        onClose: () => resolve(null),
      });
      signal.addEventListener('abort', () => library.close(), { once: true });
    }),
});
```

- A picture file pasted or dropped into the surface goes through the same upload and dialog, where it lands. Without
  `uploadAsset` nothing is inserted, and a status message says why until the next edit.
- The surface shows a picture as the page has it, with nothing beside it: its alt text is the image's own, for screen
  readers, and stands in words only in place of a picture whose address does not pass. A host that shows it beside the
  page reads it with [`EditorStyles.picture`](/reference/authoring-kit/#adapters).
- To change a picture's address or alt text later, select it and press Enter (in a figure: Enter in its caption,
  which stays one line), or press "Edit" in the bar over it. The caption is edited in place. The dialog gives the
  cursor back to the picture.
- The bar has the buttons of the picture at the cursor, "Edit" and its position and width. It lies over the page, so
  that the picture keeps its size and the text its place, however small the picture is: over the picture, which leaves
  what comes after it free to click, or at the start of the sheet under it (a figure's under its caption). It is there
  while the text has the focus. A click on a figure's picture selects the figure.
- Store the file where students can load it: the player shows only pictures its own URL policy allows, and your
  Content Security Policy needs the asset origin in `img-src` ([URLs](/guides/security/#urls-links-and-pictures)).

## Figures and graphs

"Figure or graph" in the toolbar's "Elements" opens the [board](/reference/drawings/#the-board) students draw on, over the
whole window and with every tool: figures and solids with their labels, axes with graphs, number lines, the pen, texts
and formulas. "Done" or Escape puts what is drawn at the cursor, as an
[`<astl-figure>`](/reference/content-format/#figures-and-graphs): on a page in a `<figure>`, whose caption can be typed at
once, and in the text of a prompt, an option or a table's cell alone. Nothing drawn inserts nothing.

- The surface draws it as the page does, in the place and the size it has there. The bar over it has "Edit" and its
  position and width, as [a picture's](#pictures) has.
- To change it, double-click it, select it and press Enter, or press "Edit": the board opens with the drawing. What
  changed on the board is one step to undo on the page, and the caption, the alt text, the place and the size stay.
- Its card in the inspector has "Change the drawing", the paper under it and the alt text. While that is empty the field
  shows the words the exercise describes the figure with; what the author types there takes their place.
- The board loads with the first figure, outside the editor's first load. A host with a menu of its own calls
  `loadFigureDialog()`, sets the `authoring` of an `<astl-figure-dialog>` and calls `ask({ current?, lang? })`. It
  resolves with the drawing, which `insertFigure(adapter, drawing)` puts at the cursor, or with `null` when there is
  nothing to insert.

```ts
import { type AstlFigureDialog, insertFigure, loadFigureDialog } from '@astl/astrolabe/editor';

await loadFigureDialog(); // defines <astl-figure-dialog>
const dialog = document.createElement('astl-figure-dialog') as AstlFigureDialog;
dialog.authoring = editor.authoring;
document.body.append(dialog);

button.addEventListener('click', async () => {
  const drawing = await dialog.ask({ lang: 'pl' }); // the exercise's language, for the numbers on axes
  if (drawing !== null) insertFigure(editor.adapter, drawing);
});
```

## Music

"Music" in the toolbar's "Elements" puts a few notes at the cursor, as an
[`<astl-music>`](/reference/content-format/#music): on a page in a `<figure>`, whose caption can be typed at once, and
in the text of a prompt, an option or a table's cell alone. "Notes in the text" puts a metre in the line of text. What
is put in is selected, and its card in the inspector has its notes to write over:

- **Look**: on a staff, a rhythm without one, or in the line of text.
- **Notes**: the [ABC notation](/reference/content-format/#music), a line for a line, and under it the music as students
  see it. What is typed is on the page at once.
- **Alt text**: while it is empty the field shows the words the exercise describes the music with; what the author types
  there takes their place.
- What cannot be read is told over the fields with its line ("Line 2 of the music: ..."), and the rest of the music is
  drawn. Music with nothing to draw says so on the page.

The surface draws music as the page does. The bar over it has its position and width, as [a picture's](#pictures) has;
music in a line of text has neither. A host with a menu of its own calls `insertMusic(adapter)`, or
`insertMusic(adapter, 'inline')` for notes in the text.

## Formulas

"Formula" in the toolbar's "Elements" (or the featured button `formula`) asks for a formula in a dialog, maths or
chemistry. The author types it as students type formula answers (`3/4` is a fraction, `x^2` a power, `√` from the
palette, functions by their names; `2H2 + O2 -> 2H2O` in chemistry, without `\ce`), or in LaTeX, with a live preview
and the palette in tabs: the students' tabs, the periodic table in chemistry, and for maths "More" (sums, products,
integrals, limits, vectors, a matrix), whose signs write LaTeX the [LaTeX converter](/reference/content-format/#formulas) draws. "On a
line of its own" sets `display="block"`. The dialog shows what goes into the source, and inserts nothing while the
formula is not complete (`3/`, an unclosed bracket) or does not convert, saying why. Words the author selected start
the formula, which takes their place.

- How it writes formulas is `mathNotation` (above): by default what is typed as `<astl-latex>` (`\frac{3}{4}+x^{2}`,
  `\ce{2H2 + O2 -> 2H2O}`), and MathML pasted into the field as `<math>`, cleaned to the subset the format keeps.
- To change a formula, select it with a click: the inspector shows it under the heading "Formula", in the same field
  with its preview and palette, maths or chemistry, and "On a line of its own" (`<astl-formula-form>`). What the author
  types there goes onto the page at once, each change that makes a whole formula, written as `mathNotation` says; the
  formula stays selected and the focus stays in the field, and typing one formula is one step to undo, as typing on
  the page is. While the field holds no whole formula (`3/`, nothing) the page keeps the last one and the form says so.
  A host that shows the inspector in a panel of its own shows it while a formula is selected (`adapter.formula()`,
  followed through `onCursorChange`).
- Or double-click it on the surface, or select it and press Enter: the dialog opens with it (a LaTeX formula as
  students type it where the notation reads all of it, else its LaTeX; a MathML one as its source), and "Save" puts the
  new one in its place, one step to undo.
- The dialog, the form and their formula field load on first use, outside the editor's first load. A host that places
  `<astl-formula-dialog>` itself calls `loadFormulaDialog()` first, sets its `authoring` and calls
  `ask({ current?, text?, lang? })`, which resolves with the source to insert, or `null` when the author cancels; one
  that places `<astl-formula-form>` calls it first too and sets `authoring` and `adapter`.
- A fraction or formula gap's chip on the surface shows its answer drawn, and its card takes the answer (and the
  worked example) in the formula field students type in, with its palette and preview.

## Styles

With an adapter that has `style` (the TipTap surface has it, a textarea does not) authors style what they write. All of
it goes through the [allow-list](/reference/content-format/), lands in the source as `style`, `class` and `<astl-style>`,
keeps the cursor and undoes in one step.

- **Text.** Font, size, text colour and highlight go on the selected words, one span per run. With only a cursor they
  apply to what is typed next. Colours offer the theme's palette first (`var(--astl-palette-N)`, in its soft form for a
  highlight or a background), then a custom colour: the native picker and a hex field.
- **Hand-drawn marks.** "Hand-drawn mark" puts a mark ([`<astl-ink>`](/reference/content-format/#hand-drawn-marks))
  on the selected words: a shape (circle, underline, double underline, wavy underline, box, strike through,
  highlighter) and a colour
  (the accent or one of the palette's). Each stretch of the selection, a block or the text between two links, gets a
  mark of its own with an id of its own (`ink-N`); linked text is left out, and a link does not go over a mark. With
  the cursor in a mark the menu shows its look and changes it, the id kept, and "No mark" takes it off, as clear
  formatting does on a selection. A mark split in two, by Enter or a paste, gets a second id.
- **Blocks.** Alignment and spacing go on the block at the cursor and on every block of a selection. Clear formatting
  takes the marks and text styles of the selection, and the style of each block it covers whole.
- **The style menu.** "Paragraph", "Heading", "Subheading", then "My styles", the document's named styles, then
  "Ready styles" (below). With text selected a named style goes on a span, with only a cursor on the block. An element
  carries one through these controls: another replaces it, the same one again takes it away.
- **The form.** `<astl-style-form>` edits one element: text, background and border, spacing, size and position, its
  named style (with the ready styles in a group of their own), "Own CSS" and "Save as a style". "Own CSS" shows each
  declaration the allow-list refused and why; the source never holds them. "Save as a style" turns the element's own
  style into a named one, and an element's own style still wins over a named one.
- **The rules.** `<astl-style-rules>` has "Text styles" (`<astl-style for>` rules for paragraphs, headings, subheadings,
  quotes, lists, captions and pictures) and "My styles" (add, rename, edit, delete). Renaming changes the label; the name
  elements carry stays. Deleting removes the class everywhere, in one undo step.
- **Pictures, figures and exercises.** Selected, a picture shows its position and width in the [bar over
  it](#pictures), and a corner handle. So does an exercise (a block component) while the cursor is in it: its position
  line at the end of its tab row, which opens its card, and its handle halfway down the frame edge away from the float,
  both clear of the tab and the content; its frame and tab go with it. Positions (`Placement`) are "In the text", "On
  the left", "On the right", "Centred" and "Full width", written in logical forms (`float: inline-start`,
  `margin-inline-end`, `margin-inline: auto`). The width field and the handle write the same percentage, one undo step;
  the field is the keyboard's way. A figure takes the position and the width, its picture fills it. On a narrow page a
  floated picture or exercise gets a line of its own, as in the player (under 30rem), so on a phone an exercise stacks
  above the text that runs beside it on a wide screen. A text block has the width alone.
- **Layouts.** The toolbar's "Layout" lists them: two columns, three columns, wide + narrow, narrow + wide, picture
  beside text (which asks for the picture first). The cursor lands in the first empty column. A layout that ends its
  page gets an empty paragraph after it, to go on writing in. A layout has no row of its own on the surface, so the
  page keeps the place the student sees; its columns have a thin dashed edge to click into. While the cursor is in its
  text (in no exercise or figure there), its columns' edges turn solid, in the accent colour, as wide as before so
  nothing moves, and it carries `data-astl-current`, so a host shows the layout's settings beside the page as it does an exercise's. Its style form
  starts with them, open, under "Columns": "Change layout" (two, three, wide + narrow, narrow + wide: the content
  stays, a column that goes gives its content to the last one left), "Remove layout" (the columns go, their content
  stays in place, one column after another) and "Delete with content", which asks first when the columns hold
  anything; its style sections follow, closed. A standalone page reaches the form from the toolbar's style menu or the
  inspector ("Layout style"). Backspace at the start of an empty layout's first column removes it. Undo takes each
  back.
- **Frames.** "Frame" in the toolbar's "Layout" puts an `astl-box` after the block with the cursor (in the place of an
  empty line, and never in another frame: from inside one, after it), the cursor in its title, written in place
  ("Frame title" while it is empty; an empty title is not written), and an empty line under it. On the surface it is
  drawn as the player draws it, its icon in its title, its tag on a line of its own under it ("Tag" while empty). Enter
  in the title goes on in the tag or the first line; Backspace at the start of the first line goes back to the end of
  the title, never joining them, and at the start of an empty frame takes it away; Delete at the end of the title
  stays there. A block inserted with the cursor in a frame goes in it (first, from its title). While the cursor is in
  it, a dashed line in the accent colour goes around it and its raised title, outside it (a sketch's side strokes give
  way to it), and it carries `data-astl-current`, as a layout does. The surface draws a frame's look as the player
  does, but a sticky note stands straight there. Its style form starts with its settings, open, under "Frame": "Title
  position" (inside, on the border, in a pill, on a tab), "Look" (outline, tinted, card, sticky note, sketch), "Icon", "Colour" (a theme colour, or
  the accent), "Paper" (plain, lines, squares, dots: [its paper](/reference/content-format/#paper)), "Tag after the
  title" (a tag to write in, or taken away with its text), then "Remove frame" (the frame
  goes, its content stays in place, its title a heading and its tag a paragraph before it) and "Delete with content",
  which asks first when it holds anything; its style sections follow, closed ("Frame style" in the toolbar's style
  menu). A frame in a column holds no layout: one inserted there goes after the layout of the column. Undo takes each
  back.
- **Steps.** "Steps" in the toolbar's "Layout" puts an `astl-steps` with three empty steps after the block with the
  cursor (in the place of an empty line, and never in other steps: from inside a step, after them), the cursor in the
  first title, written in place ("Step title" while it is empty; an empty title is not written). On the surface they are
  drawn as the player draws them, in the room the editor has, numbered as they stand, the picture a step opens with
  round and without a handle, as its size is the steps'. Enter in a title goes on in the step's first line; Backspace at
  the start of that line goes back to the end of the title, at the start of a title it joins no steps, and in an empty
  step it takes the step away (the only one takes the steps with it when there is nothing to get ready). A block
  inserted with the cursor in a step goes in it (first, from its title); a layout, a frame or a task goes after the
  steps, and a question inserted from what to get ready goes first in the first step. While the cursor is in a title, in
  a step's own text or in what to get ready, that part has a dashed line in the accent colour around it, outside it, and
  the steps carry `data-astl-current`. Their style form starts with "Steps", open: "Look" (list, pictures, strip), "A
  list of what to get ready" (added first with the cursor in it, or taken away with what it holds; its heading, "You will
  need:", is drawn in the document's language and is no text of the author's), for a strip the colour of each step, then,
  for the step with the cursor, "Add a step after it", "Move up", "Move down" and "Remove this step", and last "Remove
  the steps, keep the content" (each title a heading) and "Delete with content", which asks first when they hold
  anything; a command that would change nothing there is disabled. Undo takes each back.
- **Speech bubbles.** "Speech bubble" in the toolbar's "Layout" puts an `astl-bubble` after the block with the cursor (in
  the place of an empty line), the cursor in its words ("What do they say?" while there are none). On the surface it is
  drawn as the player draws it, "Who speaks?" beside it while nothing says so. Enter goes on with the answer: a bubble
  after it, on the other side, with the name, the picture and the look of the last one there, so a dialogue is typed
  without the mouse; in the middle of the words it takes the rest of them along. Enter in an empty bubble ends the
  dialogue: the bubble becomes a paragraph. Shift+Enter breaks the line. Backspace at the start of the words joins them to
  the bubble before, Delete at their end the one after to them; neither joins a bubble and a paragraph. "Speech bubble" in
  the menu with the cursor in a bubble adds the answer too. The words take the formats of text, never a heading or a list,
  and an inline component; a block inserted there goes after the bubble. While the cursor is in the words, a dashed line
  in the accent colour goes around them and the bubble carries `data-astl-current`. Its style form starts with "Speech
  bubble", open: "Who speaks" (the name), "Picture" (the [picture dialog](#pictures) without a caption),
  "Side" and "Colour", then "Add a bubble after it", "Move up" and "Move down" (past a bubble beside it), "Remove the
  bubble, keep the text" and "Delete with content", which asks first when there are words. A press on who speaks opens
  that form, as the style menu's "Bubble style" does. Undo takes each back.
- **Margin notes.** "Margin note" in the toolbar's "Layout" puts an `astl-note` after the block with the cursor (in the
  place of an empty line; from inside another note, after that one), the cursor in it. With something selected, the note
  is about that and points at it: a picture, a question, a block selected whole, or words (all the words of a paragraph
  are that paragraph). On the surface a note is a card where it is written, as on a phone; the preview shows the margin
  and the arrow. Its head has the label of its kind and the name of what it points at ("Picture: A map of the bay"), or a
  warning that this is not on the page. With the cursor in it, a dashed line in the accent colour goes around the note,
  which carries `data-astl-current`, and another around what it points at (`astl-note-target`). A press on the head opens
  its style form, as the style menu's "Note style" does. The form starts with "Margin note", open: "Kind" (plain, hint,
  tip, you will need), "Colour" and "Points at", a list of what is on its page (the blocks, and in their text the
  pictures, the components and the words a note points at already), then "Remove the note, keep the content" and "Delete
  with content", which asks first when it holds anything. A question, a diagram, a table or a speech bubble inserted with
  the cursor in a note goes in it; a layout, a frame, a task or steps go after it. Backspace in an empty note takes it
  away. What a note points at gets an id when it has none (`about-<n>`), keeps it as the author types, splits, joins, cuts
  and pastes, and has it in the source only while a note points at it; copied together with the note, the copies point at
  each other. An id that came with text from another program is not taken.
- **Tasks.** "Task" in the toolbar's "Layout" puts an `astl-task` with a fresh id (`task-<n>`) after the block with the
  cursor (never in another task: from inside one, after it), the cursor in its instruction, written in place ("Task
  instruction" while it is empty; an empty instruction is not written), and an empty line under it. On the surface its
  number and stars stand in a gutter beside it, counted as the engine counts them (the document's `task-numbering`, a
  task's own `number`), its tags are chips after the instruction with their icons, and its sub-tasks are lettered with
  their levels. The keys are a frame's. With the cursor in its own text it is the selection (`getSelection` gives the
  task), marked with a dashed line around it, and its card in the inspector has its number (empty: the next one), its
  difficulty, "One Check for the whole task", "Scratchpad for this task", the colour of its number, its tags (a list, at
  most 3, the first right after the instruction) and each tag's icon. The document's card (the cursor in no element) has
  "Task numbers" once there is a task, and always "Scratchpad for the whole exercise"
  ([Scratchpads](/reference/content-format/#scratchpads)). Blocks move into a task and its sub-tasks and out of them, and
  a block inserted with the cursor in a task stays in it. `insertTask(adapter)` does the same for a host's menu.
- **Badges.** "Badge" in "Elements" puts a pill holding "1" at the cursor, with a fresh id (`badge-<n>`), selected, so
  the inspector shows its card: its text (written as it is typed), its shape, its fill and its colour (a theme colour,
  or the accent). On the surface a badge is drawn as the player draws it; selected, it keeps its shape and takes the
  selection's colours, so no ring covers the words beside it. `insertBadge(adapter)` does the same for a host's menu.
- **Horizontal lines.** "Horizontal line", in the toolbar's "Layout", puts an `<hr>` after the block with the
  cursor (in the place of an empty line), one undo step, and the cursor at the start of the line after it, a new one
  when the rule ends its page or its column. On the surface a rule sits in a box a pointer can take, though its line is
  one pixel high; a press selects it, and its style form ("Line style": the line's colour, style and thickness, its
  width and the space before and after it) opens in the inspector, as a picture's does.
- **Tables.** "Table", in the toolbar's "Layout", shows a picker beside the list: a grid of squares to point at,
  or to size with the arrow keys, its size read out as it changes ("4 columns × 3 rows"), "Header row" (ticked) and
  "Header column", then a click or Enter inserts an empty table after the block with the cursor (never into a table:
  from a cell, after it), the cursor in its first cell. In a toolbar narrower than 30rem (a phone) the picker takes the
  list's place, with a counter for the columns and one for the rows and "Insert table". Tab goes on to the next cell
  (from the caption into the first), and past the last one into a new row; Shift+Tab goes back, and from the first
  cell out of the editor. At a cell's edge the arrow keys go to the cells around it: left and right in the order they
  are read, up and down in the column (merged cells counted, the caption over every column), and past the table's edge
  to the text beside it. Where nothing beside a table takes the cursor (it is alone on its page, or next to another
  table), the cursor stands between the blocks, and what is typed there becomes a paragraph. While the cursor is in a
  table, its box carries `data-astl-current` and the cell with the cursor has a dashed line in the accent colour inside
  its edge. Its style form starts with its commands, open, under
  "Table", at that cell: rows ("Insert above", "Insert below", "Delete row"), columns ("Insert left", "Insert right",
  "Delete column"; a merged cell across the line grows or shrinks), "Header row" and "Header column", cells ("Merge
  right", "Merge down": their content joined; "Split" undoes a merge), "Title above the table" (a caption) and
  "Delete table", which asks first when it holds anything; a command that would change nothing there is disabled. Its
  style sections follow, closed ("Table" in the toolbar's style menu). A gap or another inline element goes into a cell
  as into a paragraph; a question (a block element) goes into the empty data cell with the cursor, and from a cell
  with text after the table.
- **Diagrams.** The six diagrams, last in the toolbar's "Layout" ("Chain", "Cycle", "Tree", "T-chart", "Radial
  diagram", "Mind map"), put a [diagram](/reference/content-format/#diagrams) after the block with the cursor (from
  inside a diagram, after it), with a fresh id (`diagram-<n>`) and its first words in the editor's language, the cursor
  at the end of its first box; a T-chart's heads get ids made from the diagram's, a mind map is a sketch. On the
  surface it is drawn as the player draws it, in the room the editor has, and the author writes in each box where it
  stands. Enter adds a box after the one with the cursor, hanging where it hangs; Backspace in an empty box takes it
  away. At a box's edge the arrow keys go to the next box in reading order (the down arrow and the one the text runs
  to) or to the box before (the up arrow and the other), wherever the layout draws them, and past the last box or
  before the first out of the diagram. In a tree or a mind map Tab hangs the box on the one before it at its level (which gets an id, `node-<n>`, if
  it has none) and Shift+Tab lifts it a level; in the other shapes Tab leaves the diagram, as elsewhere. While the
  cursor is in a diagram, its box carries `data-astl-current` and the box with the cursor has a dashed line in the
  accent colour inside its edge, as a table's cell does. Its style form
  starts with "Diagram", open: its shape, its look ("Plain" or "Sketch"), the colour of the box with the cursor, "Add a
  box after it", "Make it a branch", "Up a level", "Remove this box" (the boxes that hung on it hang where it hung) and
  "Delete the diagram", which asks first when it holds anything; a command that would change nothing there is
  disabled. Its spacing and text sections follow, closed. A gap or another inline element goes into a box as into a
  paragraph; a question (a block element) goes into the empty box with the cursor, and from a box with text after the
  diagram. `insertDiagram(adapter, shape, words)` does the same for a host's menu.
- **Charts.** The four charts, last in the toolbar's "Layout" ("Bar chart", "Line chart", "Pie chart", "Pictogram"),
  put a [chart](/reference/content-format/#charts) after the block with the cursor, with a fresh id (`chart-<n>`) and
  a table of three categories and one series, its words in the editor's language and numbers to change (a
  pictogram's icon stands for two), the cursor at the end of its title, the caption. On the surface the chart is drawn
  above its table as the player draws it, a field in a value cell the student's question mark, and the table is a
  table as any other: each change to a cell draws it again. While the cursor is in its table, the chart carries
  `data-astl-current`, and the style form starts with "Chart", open, then the table's section: its type (its table
  and data kept), how its bars lie, its axis (from, to, step, unit) for bars and lines, a pictogram's icon and what
  one stands for, its numbers shown or hidden, its table under it, behind a button or for screen readers only (shown
  only while it holds a field), its look ("Plain" or "Sketch"), and "Delete the chart", which asks first when it holds
  a field. `insertChart(adapter, type, words)` does the same for a host's menu.

### Ready styles

Like a word processor's built-in styles, ready styles apply with one click. Picking one writes its `<astl-style>` rule
into the document, labelled in the editor's language at that moment, and sets the class: one undo step takes both.
From then on it is a named style of that exercise: it is listed under "My styles", editable in `<astl-style-rules>`,
and no longer offered under "Ready styles". A document that already has a rule of that name keeps its own, and is not
offered the ready one. The document stays self-contained: the engine and the player see an ordinary named style.

A style of boxes (no `text`) goes on what the cursor is in (the block, the component, the column), words selected or
not, as a paragraph style does. A style of words (`text: true`) goes on the selected words, and with only a cursor on
what the cursor is in. Under "My styles" a rule with the name of a ready style of boxes keeps that way of going on;
the author's own styles go on the selected words.

`DEFAULT_STYLES`, in order (labels are the messages `style.preset.<name>`):

| Name | English | Polish | Kind | Style |
|---|---|---|---|---|
| `note` | Note | Uwaga | boxes | `background-color: #fff4d6; border-inline-start: 4px solid #b7791f; padding: 12px 16px; border-radius: 6px` |
| `tip` | Tip | Wskazówka | boxes | `background-color: #e7f6ec; border-inline-start: 4px solid #2f855a; padding: 12px 16px; border-radius: 6px` |
| `important` | Important | Ważne | boxes | `background-color: #fdecec; border-inline-start: 4px solid #c53030; padding: 12px 16px; border-radius: 6px` |
| `definition` | Definition | Definicja | boxes | `background-color: #eef1fe; border: 1px solid #5a67d8; padding: 12px 16px; border-radius: 6px` |
| `example` | Example | Przykład | boxes | `border: 2px dashed #718096; padding: 12px 16px; border-radius: 6px` |
| `quote` | Quote | Cytat | boxes | `border-inline-start: 3px solid #a0aec0; padding-inline-start: 16px; font-style: italic; color: #4a5568` |
| `highlight` | Highlight | Wyróżnienie | words | `background-color: #fff3a3` |
| `small-print` | Small print | Mały druk | words | `font-size: 14px; color: #4a5568` |

Their text reads at 4.5:1 or more in the light and the dark theme. Pass your own list to replace them, or extend it:

```ts
import { DEFAULT_STYLES, defineEditor } from '@astl/astrolabe/editor';

defineEditor({
  styles: [
    ...DEFAULT_STYLES.filter((style) => style.name !== 'small-print'),
    { name: 'task', label: 'Task', style: 'border: 2px solid #2f56d9; padding: 12px 16px' },
  ],
});
```

A label you give is used in every language; without one the kit's message `style.preset.<name>` is used (add it to
`catalogs` for each language), else the name. Keep padding and margin out of a style of words: on a phone the player
gives whatever has a padding its own, which would pad a word inside its sentence.

An adapter of your own takes a ready style as `style.setClass(where, name, rule)`: the rule goes in with the class in
the same undo step, unless the document has a rule of that name ([EditorStyles](/reference/authoring-kit/)).

### Opening the form and the rules

The style menu and the inspector's style section list what the cursor is in, from the inside out (the block, the
component, the column, the layout; a picture, its figure). Choosing one, or "Manage styles" for the rules, fires
`astl-style-open` (`STYLE_OPEN`), which bubbles out of the editor. `detail.target` is `picture`, `figure`, `block`,
`component`, `column`, `layout` or `rules`.

Do nothing, and it gets a default: the toolbar shows the form or the rules in a popup (`part="style-panel"`), the
inspector shows the form in place. Cancel the event and show them yourself, for instance in a side card:

```ts
import { loadStyleElements, STYLE_OPEN, type StyleOpen } from '@astl/astrolabe/editor';

editor.addEventListener(STYLE_OPEN, async (event) => {
  event.preventDefault();
  const { target } = (event as CustomEvent<StyleOpen>).detail;
  await loadStyleElements(); // defines both elements, outside the editor's first load
  const element = document.createElement(target === 'rules' ? 'astl-style-rules' : 'astl-style-form');
  element.authoring = editor.authoring;
  element.adapter = editor.adapter;
  if (target !== 'rules') element.target = target; // unset: whatever the cursor is in
  card.replaceChildren(element);
});
```

A text block has no id, so the form follows the block at the cursor. `toolbar.openStyle(target)` asks as the style menu
does. `<astl-style-rules>` has its own "Undo", as a host's view disables the toolbar's. The
[TipTap example](/examples/tiptap/) places it in a view of its own, with the editor's `authoring` and `adapter` once it
is ready:

```html
<astl-editor views='[{"name":"styles","label":"Styles"}]'>
  <astl-style-rules slot="view-styles"></astl-style-rules>
</astl-editor>
```

The toolbar's popups export `style-menu`, `style-colors` and `style-panel`, the inspector's section `inspector-style`.
`<astl-style-form>` has the parts `root`, `section`, `field` and `label`; `<astl-style-rules>` has `root` and `title`.

## Theming the surface

The TipTap surface follows the [tokens](/guides/looks/#override-tokens-with-css), and has hooks of its own for a
host's design: custom properties set on `<astl-editor>` or an element around it. Unset, each one keeps the look given
in brackets.

```css
astl-editor {
  --astl-editor-frame-current-ring: 2px;
  --astl-editor-option-border: var(--astl-line);
  --astl-editor-option-gap: var(--astl-space-2);
}
```

- The sheet, the page the author writes on: `--astl-editor-sheet-radius` its corners (`--astl-radius-l`),
  `--astl-editor-sheet-padding` its padding (`--astl-space-4`), `--astl-editor-sheet-border` its border colour
  (`--astl-outline`) and `--astl-editor-sheet-focus-ring` its focus outline, an `outline` value
  (`var(--astl-editor-focus-width) solid var(--astl-focus)`). A host with a focus cue of its own, such as a ring on
  the selected frame, may make the outline quieter; the focus must stay visible.
- The editor's focus ring, on all its controls (the toolbar and its menus, the card's fields and buttons, the sheet
  and the authoring controls on it): `--astl-editor-focus-width` its width (`2px`) and `--astl-editor-focus-offset`
  how far out of the control it is drawn (`1px`), in `--astl-focus`. It never reaches a field or a text beside it:
  the card's fields are `--astl-space-1` apart. The students' ring (`--astl-focus-width`, `--astl-focus-offset`) is
  the player's and stays as it is.
- The frames: `--astl-editor-frame-radius` their corners but the one under the tab (`--astl-radius-m`) and
  `--astl-editor-frame-padding` the space inside them (`--astl-space-3`).
- The frame with the cursor: `--astl-editor-frame-current-ring` the width of a ring in the accent colour inside its
  border (`0px`, none).
- Two states for a frame, the rest and the cursor's: `--astl-editor-frame-border-width` the border width at rest
  (`--astl-outline-width`) and `--astl-editor-frame-current-border-width` the width with the cursor (the rest width;
  the frame keeps its size, the wider border takes from the padding); at rest the tab takes
  `--astl-editor-frame-tab-background` (`--astl-surface`), `--astl-editor-frame-tab-ink` (`--astl-ink-muted`, its type
  name `--astl-ink`) and `--astl-editor-frame-tab-border` its border colour (the frame's). With the cursor the tab
  stays the accent, filled, whatever these say, and a frame with issues keeps its dashed colour on frame and tab. A
  soft tab with no border, in the accent: `--astl-editor-frame-tab-background: var(--astl-accent-soft)`,
  `--astl-editor-frame-tab-ink: var(--astl-accent)`, `--astl-editor-frame-tab-border: transparent`.
- The page heads: for the number `--astl-editor-page-number-font-family` (`--astl-font-body`),
  `--astl-editor-page-number-size` (`--astl-editor-kicker-size`), `--astl-editor-page-number-letter-spacing` (`normal`)
  and `--astl-editor-page-number-text-transform` (`none`); for the title field `--astl-editor-page-title-font-family`
  (`--astl-font-display`), `--astl-editor-page-title-size` (`1.3em`) and `--astl-editor-page-title-weight` (`700`).
- `--astl-editor-column-with-component`: the least width of a layout's column that holds a component
  (`20rem`, or the column's whole width when less): under it the column takes the room it needs from the others, or a
  line of its own, so the editing chrome leaves its text whole.
- `--astl-editor-kicker-size`: the size of the frames' tabs and the pages' numbers (`--astl-size-small`).
- The authoring controls, so that an exercise looks as students see it: on the surface the page heads' buttons
  ("Add title", "Check this page", "Join with page 1", "Delete page") and their paper's list, a page box's select and
  cross, the blocks' "Add option" and "Add prompt", a frame's position line ("In the text") and a picture's buttons; in
  the card
  (`<astl-inspector>`, its help for students and picture fields) its buttons. They are small, and each is recognisable
  as a button at rest, without hover: an add action ("Add option", "Add title", "Add a hint", a list's "Add") has a plus
  and the accent colour; any other text button a 1px line in `--astl-outline` (3:1 at least), and "In the text", which
  opens the style form, the selects' chevron too; an icon alone (move, remove) only its icon. No fill at rest, a subtle
  fill on hover, the focus ring; a pressed "Check this page" keeps its fill and tick, an unavailable button its dashed
  line. A page box's select has the same 1px line, height and corners. `--astl-editor-control-size` their height and
  the least width of an icon alone (`1.75rem`), `--astl-editor-control-font-size` their text (`0.8125rem`) and
  `--astl-editor-control-icon-size` their icons (`0.875rem`). A target never goes under 24px (WCAG 2.5.8), whatever
  the size says. The card's fields and the frames' tags (24px targets) keep their sizes, and so do the markers of
  children with a flag, which stand for the students' radios and checkboxes.
- The cards' hooks of earlier versions are renamed: `--astl-editor-card-radius`, `--astl-editor-card-padding` and
  `--astl-editor-card-current-ring` are the `--astl-editor-frame-*` hooks above; `--astl-editor-card-current-kicker`
  is gone (the tab of the frame with the cursor is filled in the accent).
- The chips (a gap, a choice in the text, a drop): `--astl-editor-chip-background` (`--astl-accent-soft`),
  `--astl-editor-chip-border` the border colour (`--astl-accent`), `--astl-editor-chip-ink` the text colour
  (`--astl-ink`) and `--astl-editor-chip-height` the least height (`auto`).
- The children with a flag (options, statements): `--astl-editor-flag` the colour of a set marker, a correct answer
  (`--astl-success`); `--astl-editor-option-border` a border around each row, drawn inside it so nothing moves
  (`transparent`), `--astl-editor-option-background` its background (`transparent`; a row whose flag is set keeps
  `--astl-success-soft`) and `--astl-editor-option-gap` the space between rows (`0px`).

## Your own TipTap editor

Install `@astl/editor-tiptap`: its `/tiptap` entry has the same building blocks for a TipTap editor you create
yourself (`@astl/astrolabe/editor` does not export them, so that importing it never loads TipTap):

- `astrolabeExtensions(authoring, manifests?, { pictures?, pageActions? })`: the extensions of the content format:
  StarterKit restricted to it, `sub`, `sup`, `mark`, `span`, `lang` and `dir`, pictures and figures, the document, pages
  and reference sheets (with the keys and the heads of [Pages](#pages)) and a node per type (default: the authoring's), labelled in the
  authoring locale. `pictures` (`PictureHooks`) is how the surface asks about pictures: `ask(request)` opens a picture
  dialog (`<astl-picture-dialog>`'s `ask` does) and `refuse()` says that a pasted or dropped file was not inserted (no
  upload). Without it, picture files are left to the browser, Enter on a picture does what it does on any selection and
  the bar over a picture has no "Edit". `pageActions` (`PageAction[]`, default `PAGE_ACTIONS`) are the buttons of each
  page's head, in order, read when the extensions are made: for others, make the editor again (`<astl-editor>`'s own
  surface takes a change at once).
- `createTiptapAdapter(editor, manifests)`: the `EditorAdapter` over that editor, with every optional capability
  (`format`, `formatState`, `undo`, `redo`, `moveBlock`, `removeBlock`, `getCursor`, `onCursorChange`,
  `selectedText`, `focus`, `splitPage`, `addPage`, `mergePage`, `removePage`, `setPageCheck`, `setPagePaper`,
  `addReference`, `removeReference` and `style`), for the kit elements or for `<astl-editor>`'s `adapter`.

```ts
import { Editor } from '@tiptap/core';
import { astrolabeExtensions, createTiptapAdapter } from '@astl/editor-tiptap/tiptap';

const editor = new Editor({ element, injectCSS: false, extensions: astrolabeExtensions(authoring) });
const adapter = createTiptapAdapter(editor, authoring.engine.manifests);
```

## Messages

The surface strings (`surface.label`, `surface.pageNumber`, `surface.pageTitle`, `surface.pageTitleOf`,
`surface.pageAddTitle`, `surface.pageRemoveTitle`, `surface.pageTitleRemoved`, `surface.pageJoin`,
`surface.pageDelete`, `surface.pageAdded`, `surface.pageJoined`, `surface.pageDeleted`, `surface.pageCheck*`, the help
boxes' `surface.hint*`, `surface.move*`, `surface.helpRemove`, `surface.helpPlaceholder` and `help.costFree`, the frames'
tags `surface.helpHints` and `surface.helpOpen`, `surface.loading`,
`surface.failed`, `surface.picture.*`, the frames' `surface.items` and `surface.points`, `surface.blockMoved*`,
`surface.blockRemoved`, `surface.addOption`, the chips' `surface.chip.*`), the block types (`block.*`), the toolbar's
(`toolbar.*`), the insert menus' (`insert.*`), the [style controls'](#styles) (`style.*`, those only the form and the
rules show load with them), the inspector's actions (`inspector.moveUp`, `inspector.moveDown`,
`inspector.delete`), the views' (`view.*`), the status line's (`status.*`), the picture dialog's (`picture.*`) and
`label.text`, a label and its text as one name ("Gap: grey", for the chips, the markers, the issues and the insert
menu's entries) are in the kit's namespace `astl.editor`, in English and Polish. `catalogs` rewords any of them
([Internationalisation](/guides/i18n/)).
