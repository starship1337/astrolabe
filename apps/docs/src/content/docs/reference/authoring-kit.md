---
title: Authoring kit
description: "@astl/editor - createAuthoring, the outline and its blocks, the kit elements and the toolbar, pictures and uploads, the adapter and its capabilities, the textarea adapter, scanElements and inspector changes."
---

`@astl/editor` adds the Astrolabe parts of an editor to the WYSIWYG editor you already have: a toolbar with an
insert menu, an inspector for answers and settings, a live issues list and a preview that grades. Your editor connects through one
interface, `EditorAdapter`. How to use it: [Any WYSIWYG editor](/guides/any-editor/). The kit assembled around a
surface, ready to use, is [`<astl-editor>`](/reference/editor/); a running example on a textarea:
[Authoring kit](/examples/authoring-kit/).

## createAuthoring

`createAuthoring(options)` returns the editor-independent logic (no DOM, so it also runs in workers, servers and
agent tools). `@astl/astrolabe/editor` exports it too, with the built-in lists, and importing that entry in Node
touches no DOM: a server validates a draft and names its issues as the editor does.

```ts
import { builtInEditors, createAuthoring } from '@astl/astrolabe/editor';
import { createEngine } from '@astl/astrolabe/engine';

const authoring = createAuthoring({
  engine: createEngine({ secret: 'editor-preview-only-key' }), // every built-in
  descriptors: builtInEditors,
  locale: 'en',
});
const { issues } = authoring.validate(draft);
const sentences = issues.map((issue) => authoring.describe(issue, draft)); // "Question 1 on page 1 has no correct answer."
```

| Option | Type | Meaning |
|---|---|---|
| `engine` | `Engine` | validates and compiles; give it a throw-away secret such as `'editor-preview-only-key'` |
| `descriptors` | `EditorDescriptor[]` | one per component authors can insert and inspect; each tag must be registered in the engine |
| `elements` | `ElementEntry[]` | player elements for `<astl-preview>`, eager or lazy |
| `locale` | `string` | the author's UI locale: labels, issues, template texts |
| `catalogs` | `MessageCatalog[]` | more or overriding messages (any namespace), for example another locale; `await loadMenuMessages()` (`@astl/astrolabe/editor`) gives the built-ins' insert menu descriptions, each type's and each starter's one line, which a page of starters of the host's own shows (`<astl-editor>` loads them itself) |
| `styleTemplates` | `StyleTemplate[]` | looks the inspector offers per component and for the document, rendered by `<astl-preview>` ([Looks](/guides/looks/)); the inspector also offers each type's [variants](/guides/variants-and-versions/#variants) |
| `urlPolicy` | `UrlPolicy` | the engine's URL policy: editors show only pictures it allows, and `<astl-preview>` sets it as the page's player policy (the default never replaces a policy the page set). Default `isSafeUrl` ([URLs](/guides/security/#urls-links-and-pictures)) |
| `uploadAsset` | `UploadAsset` | the host's upload, `(file, { signal })` to a Promise of `{ src, width?, height?, alt? }`: stores a picture file (or a component's media file, through a `url` field with `accept`) and gives its address (and size in pixels, and the alt text the host suggests for it: the picture dialog and the inspector's fields for a picture fill it in where theirs is empty). The picture dialog, pasted and dropped pictures, picture fields and `url` fields with `accept` use it; the address must pass `urlPolicy`, or nothing is written. `signal` aborts when the author cancels or picks another file. Reject with `UploadRefused` to tell the author why. Without it, pictures are added by address only (or from `pickPicture`), and the UI says so; files too |
| `fonts` | `EditorFont[]` | what the font menus offer, `{ name, stack }`: `stack` must pass the [allow-list](/reference/content-format/), or this throws a `TypeError`; the kit's message `style.font.<name>` shows in place of a name where its catalogs have one. Default `DEFAULT_FONTS`, five system stacks and Handwriting (`var(--astl-font-hand)`, "Pismo odręczne" in Polish) |
| `styles` | `EditorStylePreset[]` | the [ready styles](/reference/editor/#ready-styles) the style menu and the style form offer, `{ name, style, label?, text? }`; `[]`: none. A name `isStyleName` refuses, a declaration the [allow-list](/reference/content-format/) refuses or a name given twice throws a `TypeError`. Default `DEFAULT_STYLES`, eight styles |
| `pickPicture` | `PickPicture` | the host's own picture library, `({ signal })` to a Promise of `{ src, width?, height?, alt? }`, or `null` when the author closes it without one; `alt`, the alt text the library keeps for the picture, fills in the picture dialog's or the element's empty alt text, which the author may change there. The picture dialog, picture fields and `url` fields that take pictures offer it beside the upload; the address must pass `urlPolicy`, or nothing is written. The picture dialog closes while the library is open, keeping what the author typed, so a modal of the host's own takes the pointer and the keys; it opens again when the library settles. `signal` aborts when the editor no longer waits (the picture dialog was asked for another picture or left the page, a field started another upload or pick): close the library then |

| Member | Returns | Meaning |
|---|---|---|
| `fonts` | `EditorFont[]` | the `fonts` option, or its default |
| `styles` | `EditorStylePreset[]` | the `styles` option, or its default, each `style` in the allow-list's normal form and each with its `label`: the host's, else the kit's message `style.preset.<name>` in the authoring locale, else the name |
| `addMessages(catalogs)` | `void` | adds the catalogs of a part of the kit that loads later, under the host's `catalogs`, which may override them; `t` has them at once |
| `instantiate(tag, source)` | `string` | the descriptor's template with a fresh id: `<idPrefix>-<n>`, the smallest n `source` does not use; `{{t:key}}` becomes an escaped message; other components written without an id get fresh ones too; an element of a type with a `companion` and that attribute empty names the first such element of the template, else of `source` (`withCompanion` then names one of the element's own page). A third argument, the id of a named starter, instantiates that starter instead. A fourth, the text the author selected (default `''`), escaped, takes the place of `{{selection}}`, so a gap made from a word takes it as its answer. Throws for an unknown tag or starter |
| `withCompanion(tag, source, id?)` | `string \| null` | for a descriptor with a `companion` (`{ tag, attribute }`, a gap and its word bank): `source` where the element `id` (default: the first whose companion is not on its page) names a companion element of its own page, as pages play one at a time: the first one there, else that tag's template added at the end of the page; `null` when nothing changes. `<astl-insert-menu>` applies it after inserting a default template and keeps the new element selected |
| `templates(tag)` | `EditorTemplate[]` | the [named starters](#named-starters) of a type (its descriptor's `templates`), none without |
| `inspect(elementHtml, source?)` | `InspectorModel \| null` | the inspector model of one component element: `{ tag, id, label, icon, fields }`, or of a [Check element](/reference/editor/#check-buttons) (its `label` and a `check-targets` field), a badge, a task, a [figure](/reference/editor/#figures-and-graphs) (a `drawing` field, its alt text and its paper) or [music](/reference/editor/#music) (its look, a `music` field and its alt text); with the whole document `source`, fields offer what other elements hold (a drop lists the words of its bank, a check its page's questions), a figure and music are described in the language of their place and a question a check has says which (`checkedBy: { id, name }`) |
| `inspectDocument(source)` | `InspectorModel \| null` | the whole exercise: the paper of its pages (`paper`, plain writing none, [the content format](/reference/content-format/#paper)), whether it has [a scratchpad](/reference/content-format/#scratchpads) for all of it (`scratchpad`), whether a formula draws its graph on its scratchpads (`scratchpad-graphs`, as long as there is one, a task's own included), and its look, a `style-template` field when a template allows the document scope or one is written ([Looks](/guides/looks/#pick-a-look)); `null` without `<astl-doc>` |
| `update(elementHtml, change)` | `string` | the element with one `InspectorChange` applied; everything else stays byte-identical |
| `validate(source)` | `ValidationReport` | `{ ok, issues }` from the engine, with `pending: true` while [LaTeX formulas](/reference/content-format/#formulas) wait for their converter to load |
| `describe(issue, source?)` | `string` | an issue as a sentence in the authoring locale; with the document it is about, a component is named as the author sees it, never by its id (`issue.at` keeps the id): a block component by its block's number on its page, as its card's head shows it ("Question 2 on page 1" for block 2), a component in text by its number among its type on its page ("Gap 3 on page 1"). One in a reference sheet is named by its sheet ("Callout 2 in reference sheet 1"). A third argument, the options `{ page: false }`, leaves the page or the sheet out ("Question 2"), for a host that shows it apart; the default keeps it. A document without pages has no page to leave out |
| `assignIds(source)` | `string` | `source` with fresh ids on pages, reference sheets and components that lack one |
| `figureText(drawing, lang)` | `string` | what a drawing shows, in words, in the language `lang` of the content: what the exercise says of a [figure](/reference/content-format/#figures-and-graphs) without an alt text of its own. `''` for a drawing that cannot be read |
| `musicText(notation, kind, lang)` | `string` | the same for [music](/reference/content-format/#music): what its `notation` shows, drawn as `kind` says (`staff`, `rhythm` or `inline`). `''` where there is nothing to draw |
| `outline(source)` | `Outline` | pages with their [blocks](#outline-and-blocks), components, points and error and warning counts; each page's `check` says whether it has its own Check in practice (`false` for the implicit page of a document without pages); beside them the [reference sheets](/reference/content-format/#reference-sheets) (`references`), each with its blocks, components and counts |
| `setPageCheck(source, check, page?)` | `string` | `source` with `check` set (`true`) or cleared on the page `page`, or on every page when it is left out: a page's own Check in practice ([the content format](/reference/content-format/#help-for-students)). A document without pages becomes one page with a fresh id (`page-<n>`, after the named styles at its head) and `check`; clearing keeps the pages as they are, so a document that became one page stays one. Byte-identical when nothing changes (set already, cleared already, an unknown id). In an editor, the adapter's `setPageCheck` does it as one undo step |
| `preview(source, options?)` | `Promise<PreviewResult>` | compiles with a random per-session salt and grades locally (`{ ok, view, metadata, checker, issues }`, the [metadata](/reference/contracts/) of that view), under `options.policy` (default `PRACTICE_POLICY`) |
| `descriptor(tag)` | `EditorDescriptor \| null` | the descriptor of a tag |
| `t(namespace, key, params?)` | `string` | a message in the authoring locale |
| `engine`, `locale`, `descriptors`, `elements` | | the options |
| `styleTemplates`, `urlPolicy` | | the options, with their defaults |
| `uploadAsset` | `UploadAsset \| null` | the host's upload, or `null` |
| `pickPicture` | `PickPicture \| null` | the host's picture library, or `null` |

`UploadRefused` is what `uploadAsset` or `pickPicture` rejects with to tell the author why: `new UploadRefused(message,
options?)` is an `Error` whose message, already in the editor's locale, is shown as it is instead of the generic
failure text (a blank one keeps that text). It is known by its name, `UploadRefused`, so another copy of the package
counts too. A [place for students' files](/guides/files/) refuses one with the same error, which `@astl/core` has.

`pictureHtml({ src, alt, width?, height?, caption? })` writes the source of a picture as the picture dialog gives it:
an `<img>` (it sits in text), or with a caption a `<figure>` with its `<figcaption>`. Every value is escaped and only the
attributes of the [content format](/reference/content-format/#pictures) are written; `alt: ''` is a decorative picture.

`insertCheck(authoring, adapter)` inserts a [Check element](/reference/editor/#check-buttons) at the cursor as the insert
menu's "Check button" does, for a host's own menu: after the block the cursor is in, with a fresh id and its `for` the
questions of the run of text right above it (one undo step in the TipTap editor). It returns its HTML.

`insertScoreBands(adapter)` inserts [advice by score](/reference/editor/#advice-by-score) on the page with the cursor as the
insert menu does.

`insertFigure(adapter, drawing)` inserts a [figure or a graph](/reference/editor/#figures-and-graphs) as the insert menu
does once its board closes, with a fresh id: on a page in a `<figure>` with room for a caption, in the text of a prompt, an
option or a table's cell alone. `drawing` is what `<astl-figure-dialog>` resolves with, or JSON of your own in
[the format of drawings](/reference/drawings/#items). It returns the HTML of the `<astl-figure>`.

`insertMusic(adapter, kind?)` inserts [music](/reference/editor/#music) as the insert menu does, a few notes to write
over, with a fresh id: placed as a figure is, or with `'inline'` in the text itself. It returns the HTML of the
`<astl-music>`.

`setRubric(adapter, id, { modelAnswer, criteria, graderNote })` writes the
[rubric](/reference/content-format/#rubrics-for-open-answers) of the open question `id`, for a host's own tool that
proposes one ([an example](/guides/grading-with-a-model/#a-rubric-to-propose)). It comes with the form of the inspector,
outside the first load: `const { setRubric } = await loadRubricForm()`. The texts are as a
[brief](/guides/grading-with-a-model/#the-brief) has them: a criterion is `{ text, points }`, its text a line with the
signs of [formatted answers](/reference/formatted-answers/), whose formulas are written as `<astl-latex>`; the model answer
is what the question's slot would keep, and the note is plain text. A part left out stays as it is. It is one
`replaceElement`, so one undo step in the TipTap editor. It returns the question's HTML, or `null` when the document has
no such element any more.

### Outline and blocks

`outline(source)` is what a host shows next to the editor: a list of pages, each with its blocks. A block is a block
component directly on the page, a Check element, or the content between two of them (paragraphs, headings, lists,
pictures, with the inline components in their text): the same blocks `EditorAdapter.moveBlock`, `removeBlock` and `getCursor` take by
their place, `{ page, index }`. The content format has no blocks. A layout is not one: the blocks in its columns are on
the page's list, in reading order.

```ts
interface Outline {
  pages: OutlinePage[];
  references: OutlineReference[]; // its reference sheets, in no page's content, count or number
  errors: number; warnings: number; points: number | null;
}
interface OutlinePage {
  id: string | null; // null for a document without pages
  label: string | null;
  errors: number; warnings: number; // on the page, its content and its components
  points: number | null; // the sum of its blocks' points, null when nothing on it is graded
  components: OutlineComponent[]; // each with `check`: the id of the Check element that has it, or null
  blocks: OutlineBlock[];
  checks: OutlineCheck[]; // its Check elements, in reading order
  automatic: string[][]; // the questions of each run of text no check has, two or more: an automatic Check each
}
interface OutlineReference {
  id: string | null; label: string | null; // its title
  errors: number; warnings: number;
  components: OutlineComponent[];
  blocks: OutlineBlock[];
}
interface OutlineBlock {
  kind: 'component' | 'text' | 'check';
  id: string | null; tag: string | null; // the component's or the check's, null for a text block
  label: string; // the component's type ("Closed question"), "Check button", else "Gap" for text with a graded component, else "Text"
  points: number | null; // a component's points (default 1), or the sum of those in the text
  components: OutlineComponent[]; // its component, or those in its text
  errors: number; warnings: number;
}
interface OutlineCheck {
  id: string | null;
  label: string | null; // its button's text, null for "Check"
  targets: string[]; // the source ids of its questions, as the engine and the player take them
  task: boolean; // a task's own Check (`check` on an astl-task, whose id it has): every graded question in the task
}
```

The page with the cursor is `adapter.getCursor?.()?.page`, which changes on `onCursorChange`; in a reference sheet it is
the sheet's id, and the place has `reference: true`.

### Named starters

A type can bring whole exercises with sample content next to its default `template`, which stays what its own entry
inserts: `templates: [{ id, label, description?, icon?, template }]` on its `EditorDescriptor`. Ids are kebab-case and
unique in the type (`createAuthoring` throws otherwise); each template has the placeholders of `template` (exactly one
`{{id}}`, texts as `{{t:key}}` from the type's catalogs, so a starter comes in every UI language).

A starter of a type with [zones or pins on a picture](#inspector-changes) that shows one asks for the picture first, in
the picture dialog, and nothing is inserted without it; one that shows none, as its field has a `when` that does not
hold (a circle to paint), goes in at once. So does the type's own `template`.

A starter can hold more components than its own, such as the word bank's "Drag words into gaps": `{{id}}` goes on the
type's own element (the bank) and the others (its gaps) are written without an id. Each insert gives them fresh ones,
and every element of a type with a `companion` (a gap) that leaves the attribute out names the starter's own bank.

### Inspector changes

```ts
type InspectorChange =
  | { kind: 'attribute'; name: string; value: string | boolean | null } // true = bare attribute, false/null = remove
  | { kind: 'text-list'; tag: string; values: readonly string[] } // e.g. the <astl-alt> alternatives
  | { kind: 'child-flag'; tag: string; attribute: string; index: number; value: boolean } // e.g. `correct` on option 2
  | { kind: 'child-choice'; tag: string; attribute: string; index: number; value: string | null } // e.g. `answer` on statement 1
  | { kind: 'child-attributes'; tag: string; index: number; attributes: Record<string, string | null> } // a zone's shape and coordinates
  | { kind: 'child-add'; tag: string; attributes: Record<string, string> } // a new empty child after the last of its tag; the first at the end, or, one that leads a rich block, before its text
  | { kind: 'child-remove'; tag: string; index: number } // one child, its content included
  | { kind: 'text'; value: string }; // the element's whole content as plain text (a badge's)
```

Inspector fields come from the `EditorDescriptor` (or from the manifest when it has no `fields`); controls follow
the attribute types: `text`, `number` with `min`, `max` and `step`, `checkbox`, `select` with translated options from
`editor.value.<attribute>.<value>`, `checkboxes` for a list of values (`options: [{ value, label, checked }]`, labelled
as a select's; a change writes the ticked ones with spaces between them, and with none left, unless the model says
`required`, takes the attribute away), `text-list`, `child-flag`,
`child-text` (a text input per child for a free-text attribute, e.g. the word each clue of a word search hides; an
empty input removes it, through a `child-attributes` change), `child-choice` (radios of the enum values, or with
`options: '<tag>'` a select of the ids of those children, or, while the element has the attribute that `multiple` names
(always with `multiple: true`), a checkbox for each: the value is then the ticked ids with spaces between them, `""` for
none; with `none`, a message
key, a child may take none of them, the first choice of a select, which takes the attribute away, and with `options` the
field shows only while there is something to choose: the colour of each word; with `when: { attribute, values }`, only
while the element's attribute has one of those values: the side of a pin's field while `place` is `outside`),
`check-targets` (a Check
element's only:
`{ kind: 'check-targets', name: 'for', targets: [{ id, label, checked, other }] }`, a checkbox per graded question of
its page, written as `for` through an `attribute` change),
`text` (a badge's only: `{ kind: 'text', name: 'text', label, help, value }`, its text, written whole through a `text` change; its
shape, fill and colour are `select` fields),
`music` (music's only: `{ kind: 'music', name: 'music', label, help, value, look, alt }`, its notation, written whole
through a `text` change too, and under it the music drawn as `look` says)
and `child-table` (`{ kind: 'child-table', tag, columns: [{ attribute, label, options? }], label, help?, item?, present?, when? }`: a row per
child, named by its text (a child that says nothing by the message `item`, with `n` and the child's attributes, e.g.
"Field at {at}", here and wherever else a field lists it), with a text, number or select control per column (with
`options`, a child tag, a select of the ids of those children by their text: a timeline field's event; with `present`,
shown only while the element has such a child, or one with that attribute: a timeline's markers; with `when`, as above:
how many parts of a circle to paint in each colour), Remove per row and Add, through `child-attributes`, `child-remove`
and `child-add` changes; a crossword's words). A new row has a value for each attribute its children need: of a list of
values, the first that no other row has. An `attribute` field with
`options: { from, tag }` is a select of the ids of the `tag` children of the element whose id is in the attribute
`from`, by their text (a drop's answer among the words of its bank `bank`); without the document or that element it
keeps its own control. An `attribute` or `child-choice` field with `variants` shows only while the element shows one of
them (its `variant` when the manifest has that value, else the default): a select's `native` switch is for its dropdown
alone, and a sorting task asks for the group of each card, or in its layout with two sets for the sets of each. An
`attribute` field takes `when` too: a word search has a size for its square and a number of letters for its line, and a
board says whether formulas draw graphs while its list of `tools` has `axes`. What is written in a field that `variants` or
`when` hides stays for when it is back.
An `attribute` field with `multiline` is a text area that keeps line breaks (a long answer's worked example).
Any field with `unless` hides while the element has that attribute (a choice's points beside its `opinion`), or a child
of that tag (the right words of a passage with colours to mark in). As an author sets the attribute, the inspector takes
away what is written in the fields it hides: with an inspector of your own do the same, or an issue asks the author to
remove what no field shows. With the first such child an author adds, the flagged children choose it in the `child-choice`
of that tag, and with the last one gone they have their flag again.
In a rich block (`content: 'flow'`), a child that is a letter or a part of a word is listed with that word: "o (dog)".
A `child-table` with a `palette` column says which colour each row shows (`rows[].palette`: its own, else the next free
one), which the inspector draws beside its text.
An `attribute` field with `formula: { by, values }` holds a formula while the element's attribute `by` has one of the
`values` keys (a gap's `answer` by its `type`): for `maths` and `chemistry` the inspector takes it in the formula field
students type in (`<astl-formula-input>`, loaded on first use: its palette and preview), for `fraction` a text box,
and the editor's chip draws the value as a formula where the notation reads all of it.
Each component's [reference page](/reference/components/) lists its fields.

Two field options are for media:

- `{ kind: 'attribute', name, label, help?, accept, alt? }` on a `url` attribute: next to its address, an upload of the
  files `accept` names (a file input's `accept`, e.g. `video/mp4,video/webm`) through `uploadAsset`, and for pictures
  (`image/*`) one from `pickPicture`. The address goes to the element it was for, when `urlPolicy` allows it, and with
  `alt`, the element's attribute that holds the picture's alt text, the `alt` it comes with fills that in while it is
  empty; the field says what happened.
- `{ kind: 'text-list', tag, label, help?, multiline: true }`: each child in a text area that keeps its line breaks
  (a transcript), not on one line.

Two field kinds are for components with a picture (`<astl-picture-field>` draws them):

- `{ kind: 'picture-regions', tag, src, alt?, label, help?, when? }`: zones on the picture of the element's `url` attribute `src`,
  one child of `tag` each. A zone has `id`, `shape` (`rect`, `circle` or `polygon`), `x` and `y` (a rectangle's top-left
  corner, a circle's centre), `width` and `height` (rectangle), `r` (circle, a share of the width), `points` (polygon:
  `x,y x,y ...`) and an optional `label`. Every coordinate is a percentage of the picture: x of its width from the left
  edge, y of its height from the top.
- `{ kind: 'picture-points', tag, src, alt?, label, help?, when? }`: pins on the picture, one child of `tag` each, with `id`,
  `x`, `y` (percent) and `label`.

Both show the picture, take its address, an upload or a picture from `pickPicture` (with `alt`, the element's attribute
that holds the picture's alt text, an upload's or a pick's `alt` fills it in while it is empty), and draw each zone or
pin in the palette colour of its number
(`--astl-palette-1` to `-8`) with the number on it, so no zone is told apart by colour alone. Authors drag on the
picture to draw a zone or click it to place a pin, and edit every value in number fields (no pointer needed):
add, remove, change the shape around the same centre, add or remove polygon points, label. With
`when: { attribute, values }` the field shows only while the element's attribute has one of those values, for a type
that takes a picture or draws a shape of its own; the editing surface draws no picture then either.

## Elements

Call `defineAuthoringElements()` once (nothing is defined on import), then give each element its `authoring` and
`adapter` properties. Use as many as you like.

| Element | Members | What it does |
|---|---|---|
| `<astl-toolbar>` | `featured: string[]`, `views: { name, label, description? }[]`, `view`, `layout: ToolbarLayout`, `menu`, `popupOpen`, `openMenu(menu)`, `openStyle(target)` | a word processor's toolbar, by default (`layout`: `DEFAULT_TOOLBAR_LAYOUT`, groups of `TOOLBAR_ITEMS`; [its layout](/reference/editor/#its-layout)): text style, with an adapter that has `style` also font, size, colours, alignment, spacing and clear formatting; bold, italic, underline, link, lists, then the `featured` inserts (component tags, `tag:template`, `text`, `picture`, `formula`, `page-break`), "Elements" and "Templates" (the insert menu in a popover, with a search: the components, "Picture", "Formula", "Music" and "Page break", or the starters), the types' commands, the `views` as a radio group when there are two or more (a `description` is the option's tooltip and its description for a screen reader; a press fires `astl-toolbar-view`, `detail.view`; away from the first view the other buttons are unavailable), undo and redo. One tab stop with the arrow keys; a press never moves the cursor, and buttons the adapter has no capability for are left out. `openMenu('elements' \| 'templates')` opens a menu; `openStyle(target)` asks for a form or the rules ([below](#styles)); `popupOpen` is true while a popup is open, and an Escape that closes one stops at the toolbar's root. Slots: `start` and `end`, the host's elements at the bar's ends, each with its own tab stop. Parts: `toolbar`, `button` (every button) and `button-<name>` (each by its name: `button-bold`, `button-insert-astl-gap`, `button-wrap-<tag>`, `button-view-<name>`; [the buttons' parts](/reference/editor/#the-buttons-parts)), `icon-button` (the ones that are an icon alone), `views` (the view switch) and `view` (each of its options), `separator` (the rule that opens each group but the first and the view switch), `icon`, `insert`, `menu`, `style-menu`, `style-colors`, `style-panel` |
| `<astl-insert-menu>` | `insert(tag, template?): string \| null`, `add(tag, template?)`, `insertPicture(): Promise<string \| null>`, `insertFigure(): Promise<string \| null>`, `insertFormula(): Promise<string \| null>`, `insertMusic(kind?): string \| null`, `insertPageBreak()`, `insertReference(): string \| null`, `insertLayout(name): Promise<string \| null>`, `insertFrame(): string \| null`, `insertSteps(): string \| null`, `insertBubble(): string \| null`, `insertNote(): string \| null`, `insertTask(): string \| null`, `insertRule(): string \| null`, `pickTable(): Promise<void>`, `insertTable(shape?): string \| null`, `insertDiagram(shape): string \| null`, `insertBadge(): string \| null`, `addHelp(kind): Promise<string \| null>`, `addScoreBands(): string \| null`, `filter`, `groups`, `dialog`, `figureDialog`, `formulaDialog`, `picking` | buttons in the named groups of `groups` (default all four): "Components" (each type with its default template), "Exercises" (the named starters, when any), "Content" ("Picture", "Figure or graph" (`insertFigure`: the board of [figures and graphs](/reference/editor/#figures-and-graphs)), "Formula" (`insertFormula`: the [formula dialog](/reference/editor/#formulas), the selected words its start), "Music" and "Notes in the text" (`insertMusic()` and `insertMusic('inline')`: [music](/reference/editor/#music), its card open on its notes), "Badge" (`insertBadge`), "Hint", "Explanation" and "Feedback" (`addHelp`: into the graded element at the cursor, else onto the page), "Advice by score" (`addScoreBands()`: [on the page itself](/reference/editor/#advice-by-score)), "Page break" when the adapter has `splitPage`, and "Reference sheet" (`insertReference()`: an empty one, its id) when it has `addReference`) and "Layout" (when the adapter has `style`: the layouts, `layoutHtml(name)` being the source of each, "Frame" (`insertFrame()`, its source `FRAME_SOURCE`), "Steps" (`insertSteps()`, its source `STEPS_SOURCE`), "Speech bubble" (`insertBubble()`, its source `BUBBLE_SOURCE`; with the cursor in one, its answer), "Margin note" (`insertNote()`, its source `NOTE_SOURCE`; with something selected, about that), "Task" (`insertTask()`, with a fresh id, its source `taskHtml(id)`), "Horizontal line", `insertRule()`, then "Table": `pickTable()` shows a picker beside the list (`picking`, reflected as an attribute), a grid of squares to point at or size with the arrow keys (up to 12 columns and 10 body rows, more added in the table) and a header row and a header column to tick, Enter or a click inserting it (`insertTable(shape?)`, its source `tableHtml(shape)`); in a toolbar narrower than 30rem (a phone) the picker takes the list's place, with counters and an "Insert table" button; then the six diagrams, "Chain", "Cycle", "Tree", "T-chart", "Radial diagram" and "Mind map" (`insertDiagram(shape)`, with a fresh id and the first words of the message `insert.diagram.words.<shape>`, its source `diagramHtml(shape, id, words)`)); each button's name is its label and description. A press inserts at the cursor, and `astl-inserted` fires (`detail.html`). With the cursor in a [reference sheet](/reference/editor/#reference-sheets) only what may stand there is offered, under a line that says so (`part="reference-note"`). `filter` shows only the entries whose label or description holds it (any case, accents ignored); `dialog` is a picture dialog to use instead of its own, `figureDialog` a figure dialog, `formulaDialog` a formula dialog |
| `<astl-inspector>` | `model: InspectorModel \| null` | the form for the component at the cursor: answers, alternatives, correct options, scoring, points; while a formula is selected (`adapter.formula()`), `<astl-formula-form>` under the heading "Formula" instead. Its header (`part="header"`, also `part="head"`) shows the type's icon, the type as the heading ("Gap") and the `id` in a monospace chip (`part="id"`, also in `data-id` of the heading); for a block component it has the icon buttons "Move up", "Move down" and "Delete" (`part="actions"`, their texts the names and tooltips), through the adapter's `moveBlock` and `removeBlock`. Under it the element's own issues as banners (`part="issue"`: icon, severity word, the sentence its frame shows), then the fields (`part="field"`, each label `part="label"`), and with an adapter that has `style` a section (`part="style"`) with what the cursor is in, each opening its form ([below](#styles)). A graded element's help for students heads the form (`<astl-help-form>`, its parts forwarded); `openHelp(part): Promise<void>` opens it at `hints`, `explanation` or `feedback`, the part's first field focused, as a tag on the surface asks with `astl-help-open` (`HELP_OPEN`, cancelable, `detail: { element, part }`). `--astl-inspector-columns` (default `1`) sets the form's columns: with `2`, selects, numbers and short texts sit side by side and everything else spans the row. Slot `rubric`: your own element at the head of an open answer's "Grading", a button that proposes criteria, say, which [`setRubric`](#createauthoring) writes; it shows with a question that takes a rubric |
| `<astl-issues>` | `issues: Issue[] \| null`, `validate()` | live validation in the UI locale, 300 ms after the last change, errors first; choosing an issue calls `adapter.select(id)` |
| `<astl-preview>` | `state`, `player`, `policy`, `hintPosition`, `fieldLook`, `pageNav`, `fileStore`, `refresh(): Promise<void>` | compiles on request and plays the result in `<astl-player>` with local grading, under `policy` (default `PRACTICE_POLICY`; a change plays a shown preview again); an invalid source shows its errors instead. `state`: `idle`, `loading`, `ready`, `invalid` or `failed`. `hintPosition` (attribute `hint-position`, default `row`) goes on to the player, as its [`hint-position`](/reference/player/#attributes): set it as your students' player has it; a change applies at once. So does `fieldLook` (attribute `field-look`, default `box`), as the player's [`field-look`](/reference/player/#attributes), and `pageNav` (attribute `page-nav`, default `bar`), as the player's [`page-nav`](/reference/player/#attributes). `fileStore` (default `null`: files are off) is the player's too: a place for the files an author tries a question with, best [one that forgets](/guides/files/#in-the-editor). The player's help parts are the preview's too, under their own names (`help`, `help-actions`, `hint-cost` and the rest, `help-top` included), so your stylesheet for the students' help rows reaches the preview's with `astl-preview::part(...)` |
| `<astl-picture-dialog>` | `ask(request?): Promise<PictureFields \| null>` | a modal dialog for one picture: a file (uploaded with `uploadAsset`), a picture from the host's library (`pickPicture`: the dialog closes while the library is open, then opens again with the picture and the focus on the alt text) or an address, the alt text (required, or "decorative" for `alt=""`; an upload's or a pick's `alt` fills it in while it is empty and the picture is not decorative) and, for a new picture, an optional caption. The address must pass `urlPolicy`. `request`: `{ current?, file?, caption?, decorative? }`; `null` when the author cancels. The insert menu has its own unless given one |
| `<astl-figure-dialog>` | `ask(request?): Promise<string \| null>` | the [board](/reference/drawings/#the-board) students draw on, over the whole window and with every tool, for one figure or graph. `request`: `{ current?, lang? }`, the drawing to change and the language of the content (for the numbers on axes; the UI's when left out). "Done" and Escape both resolve with the drawing; `null` when nothing changed or nothing is on the board. Call `loadFigureDialog()` first. The toolbar, the inspector and `<astl-editor>` have their own |
| `<astl-formula-dialog>` | `ask(request?): Promise<string \| null>` | a modal dialog for one formula, maths or chemistry: typed as students type formula answers or in LaTeX, with a live preview and the palette in tabs ("More" for maths: LaTeX the converter draws), "On a line of its own" (`display="block"`), the source it writes shown; written as `authoring.mathNotation` says. `request`: `{ current?: { latex?, mathml?, block }, text?, lang? }`; resolves with the source, `null` when the author cancels. Call `loadFormulaDialog()` first. The toolbar and `<astl-editor>` have their own |
| `<astl-formula-form>` | | the selected formula (`adapter.formula()`) changed in place: the formula dialog's field with its preview and palette, maths or chemistry, "On a line of its own" and the source line; each change that makes a whole formula goes onto the page at once (`adapter.setFormula`), written as `authoring.mathNotation` says, the formula still selected and the focus in the field. While the field holds no whole formula the page keeps the last one and the form says why (`role="status"`). Another formula selected, or an undo, fills it again. It draws nothing while no formula is selected and has no heading: the inspector shows it under one. Call `loadFormulaDialog()` first. Parts: `form`, `field`, `label` |
| `<astl-picture-field>` | `field`, `authoring` | the inspector's picture fields (above); it fires `astl-field-change` with an `InspectorChange` |
| `<astl-style-form>` | `target`, `rule` | the [style form](#styles) of an element at the cursor (`target`: a kind, or `null` for the innermost) or of a rule (`rule`: `{ name }` or `{ for }`). Call `loadStyleElements()` first. Parts: `root`, `section`, `field`, `label` |
| `<astl-style-rules>` | | the document's [rules](#styles): text styles and named styles. Call `loadStyleElements()` first. Parts: `root`, `title` |
| `<astl-help-form>` | `element`, `inline` | a graded element's help for students (hints with their cost, importance and order, a new one a draft until it has text, the explanation, the feedback texts), edited through `replaceElement`; a disclosure, closed for each element until opened, that says what the element has while closed. The inspector shows it for the element at the cursor. Call `loadHelpForm()` first. Parts: `help`, `help-toggle`, `help-summary`, `help-body`, `help-add`, `help-move`, `help-remove` |
| `<astl-rubric-form>` | `element` | an open answer's [rubric](/reference/content-format/#rubrics-for-open-answers), edited through `replaceElement`: the model answer, shown as students will see it and made in the student's own board or text editor over the whole window (a field for plain text); the criteria with their points and what they add up to, a new one a draft until it has text; the notes for the grader. In an element that has a rubric but takes none, a button removes it. The inspector shows it under the fields of the element at the cursor ([in the editor](/reference/editor/#grading-an-open-answer)). Call `loadRubricForm()` first. Slot `start`: your own element before its fields (the inspector's `rubric`). Parts: `rubric`, `rubric-picture`, `rubric-tool`, `rubric-add`, `rubric-remove`, `rubric-total`, `rubric-clear` |

All of them use native controls, the `--astl-*` tokens (override them on the elements), `data-theme` for the theme, and
the parts `root` and `title` (plus `button`, `icon` and `player` where they have them). See
[Looks](/guides/looks/#override-tokens-with-css).

In a narrow column (a small phone, larger text), the cards of `<astl-issues>`, `<astl-inspector>` and `<astl-preview>`
take less padding, from their own width in the page's root font size: 0.5rem at 20rem and under, and 0.25rem at their
sides at 13rem and under, so they switch together in a column of one width; the [player](/reference/player/#narrow-players)
in the preview does the same. They measure their width rather than being size containers, so in any layout they take
the width they had; in a box that sizes to its content, a card that narrow because its content is short takes the
smaller padding too.

### Styles

`<astl-style-form>` and `<astl-style-rules>` are outside the kit's first load: `loadStyleElements()` defines them where
`defineAuthoringElements` defined the kit, once, and resolves when they are. The toolbar and the inspector do that
themselves on first use. Each asks for a form or the rules with the event `astl-style-open` (`STYLE_OPEN`, cancelable,
`detail: { target }`, a target kind or `'rules'`), and shows them itself unless a host cancels it. How an author uses them:
[Styles in the editor](/reference/editor/#styles).

## Adapters

`EditorAdapter` (`@astl/core`) is the only thing an editor integration implements:

| Member | Meaning |
|---|---|
| `getSource()` / `setSource(source)` | the whole `<astl-doc>` as source HTML |
| `insert(html, options?)` | insert an instantiated template at the cursor, never into a component (after it). A rich-text editor puts a snippet of blocks after the element the cursor is in on its page, or in the place of an empty paragraph. With `{ replaceSelection: true }`, an inline snippet takes the place of the selected text. With `{ inline }` that snippet goes in instead where no block does: into the text of a prompt or an option, a table's cell or a diagram's box |
| `getElement(id)` / `replaceElement(id, html)` | one component element as source HTML, read and replaced in place |
| `getSelection()` | `{ id, tag }` of the component at the cursor, or `null` |
| `select(id)` | move the cursor to a component, a page or a reference sheet, focus the editor and scroll to it, so that it shows; a page or a sheet, as near the top as the editor can bring it |
| `onChange(listener)` / `onSelectionChange(listener)` | subscriptions; each returns an unsubscribe function |
| `editsSource` (optional) | `true` when the editor shows and edits the source HTML as text (the textarea adapter, a code editor): `<astl-editor>` then names its view "HTML" and offers no HTML view of its own |
| `wrap(tag)` (optional) | runs the `wrap` command of a type on the selection (`EditorDescriptor.wrap`): on the words it touches, or on the part of a word it is inside; returns whether the document changed |
| `splitPage()` (optional) | a page break at the cursor (a paragraph or a heading splits there; any other block stays whole, the break after it): the new page's id (`page-<n>`, with the `lang` and `dir` of its page), or `null` when the cursor is on no page |
| `addPage(after?)` (optional) | an empty page after the page `after`, else after the last page: its id |
| `mergePage(id)` (optional) | joins the page to the page before it, which keeps its id, title, `lang` and `dir`; `false` for the first page or an unknown id |
| `removePage(id)` (optional) | deletes the page and everything on it, the cursor at the start of the page before (of the next one for the first page); `false` for the only page or an unknown id |
| `setPageCheck(check, page?)` (optional) | sets (`true`) or clears `check` on the page `page`, or on every page when it is left out, one undo step said on the notice line; a document without pages becomes one page with a fresh id and `check` in the same step. `false` when it was so already or for an unknown id. The page head's "Check this page" takes the same step |
| `setPagePaper(paper, page)` (optional) | sets the [paper](/reference/content-format/#paper) of the page or the reference sheet `page` (`PAPERS`), or with `null` takes it away so it has its document's, one undo step said on the notice line. `false` when it was so already or for an unknown id. "Paper" in its head takes the same step |
| `addReference(after?)` (optional) | an empty [reference sheet](/reference/content-format/#reference-sheets) after the sheet `after`, else after the last one, so after the pages: its id (`reference-<n>`). The cursor goes to its title |
| `removeReference(id)` (optional) | deletes the reference sheet and everything in it, the cursor in the sheet before it, or in the next one, or at the end of the pages; `false` for an id that is not a sheet's |
| `format(format, href?)`, `formatState()` (optional) | toggles `bold`, `italic`, `underline`, `link` (with `href`; without, removes it), `paragraph`, `heading`, `subheading`, `bulleted` or `numbered` on the selection, one undo step; the state is `{ active, enabled, href, undo, redo }` at the cursor, for the toolbar's pressed and unavailable buttons |
| `undo()`, `redo()` (optional) | the editor's history; each returns whether the document changed |
| `moveBlock(place, direction)`, `removeBlock(place)` (optional) | moves a [block](#outline-and-blocks) `{ page, index }` one place `'up'` or `'down'` within its page, the cursor with it, or deletes it; one undo step each, `false` when nothing changes |
| `getCursor()`, `onCursorChange(listener)` (optional) | the block with the cursor, `{ page, index }` (with `reference: true` in a reference sheet, whose id is then `page`) or `null`, and a subscription to every cursor move and change (what `getCursor` and `formatState` return may have changed) |
| `selectedText()` (optional) | the plain text of the selection within one text block, else `''`: what `{{selection}}` takes |
| `formula()`, `setFormula(source)` (optional) | the formula selected as a whole, `{ latex?, mathml?, block }` (an `<astl-latex>`'s LaTeX or a `<math>`'s source, and `display="block"`), or `null`, which `onCursorChange` follows; and a formula's source put in its place, the formula still selected and the focus left where it is, changes written one after another undone together as typing is; `false` without a selected formula or a formula in `source`. The inspector's formula form needs both |
| `focus()` (optional) | focuses the editor with its cursor where it was; the toolbar calls it after a key press |
| `style` (optional) | `EditorStyles`, below: turns on the style controls, the form, the rules and the layouts. `onCursorChange` tells them when to read it again |

`EditorStyles`, each command one undo step that keeps the cursor. What it writes passes the allow-list
(`@astl/core/declarations`); every change returns whether the document changed:

| Member | Meaning |
|---|---|
| `state()` | at the cursor: `textEnabled` (the text takes styles), `hasSelection`, `text` (the declarations of the selected text, those it has throughout), `mixed` (the properties with more than one value), `textClass`, `targets`, what the cursor is in from the inside out, each `{ kind, tag, style, className }`, and `ink` (optional), the hand-drawn mark on all of the selected text or at the cursor, `{ shape, palette }` (`palette`: a slot of the author palette, `null` for the accent), or `null` |
| `setText(changes)` | declarations on the selected text, one span per run, its other declarations kept; a value of `null` removes one. With only a cursor, on what is typed next |
| `setTarget(kind, changes)` | declarations on a target: `picture`, `figure` (its picture then fills it), `block` (every text block of the selection, a table's cell among them), `component`, `column`, `layout`, `frame` (an `astl-box`), `steps` (an `astl-steps`), `bubble` (an `astl-bubble`), `note` (an `astl-note`), `rule` (a selected horizontal rule), `table`, `diagram` (an `astl-diagram`), `chart` (an `astl-chart`, before its table's target while the cursor is in its table) |
| `replaceTarget(kind, style)` | a target's whole style |
| `setClass('text' \| kind, name \| null, rule?)` | sets the named style, replacing any, or takes it away. With `rule` (a ready style, `{ name, label, style }` of the same name), a document without a rule of that name gets it in the same undo step; one of the document's own stays as it is. `false`, changing nothing, for a `rule` of another name or with `for`, a new rule past the limit, or a class that changes nothing (no target, or already there) |
| `clear()` | takes the marks and text styles of the selection, and the styles of the blocks it covers whole |
| `setInk(look)` (optional) | a [hand-drawn mark](/reference/content-format/#hand-drawn-marks) `{ shape, palette }` on the selected text, one mark with a fresh id per stretch of text, linked text left out; with only a cursor, on the mark it is in, its id kept. `null` takes the marks off. Absent: no "Hand-drawn mark" button |
| `rules()` | the document's rules, `{ name?, label?, for?, style }`, in order |
| `setRule(rule)` | adds or changes a rule, found by its `name` or its `for`; a `for` rule with no style goes |
| `removeRule({ name } \| { for })` | removes a rule; a named one's class leaves every element |
| `saveRule(kind, label)` | turns a target's own style into a new named style with this label, the target carrying it: its name, or `null` |
| `insertLayout(html)` | inserts a layout's, a frame's, steps', a speech bubble's, a margin note's, a table's, a diagram's or a chart's source at the cursor, the cursor in its first empty block (a frame's title, the first step's title, a table's first cell) or in a bubble's words, in a diagram at the end of its first box, in a chart at the end of its title; a margin note whose source has no `for` gets one for what is selected (its own id, or a new one, `about-<n>`), in the same undo step; a frame never goes into a frame, nor a layout into a frame in a column, nor a layout, a frame, a task or steps into steps or into a margin note, nor a note into a note, nor a table into a table, nor a diagram into a diagram, nor anything into a bubble: from inside one, it goes after it |
| `layout()` (optional) | the layout the cursor is in, `{ shape, columns, empty }` (`shape`: `two`, `three`, `wide-narrow`, `narrow-wide`, or `null` for another), or `null` |
| `editLayout(edit)` (optional) | on the layout the cursor is in, one undo step: `unwrap` (its content stays in place, one column after another), `delete` (with its content; ask first when `layout().empty` is false), or a shape (the content stays; a column that goes gives its content to the last one left). `false`, changing nothing, without a layout or for the shape it has |
| `picture()` (optional) | the picture at the cursor, `{ src, alt }`: the selected one, or that of the figure selected or with the cursor in its caption (`alt`: `''` for a decorative picture, `null` without one), or `null`, as for a [figure](/reference/editor/#figures-and-graphs) its author drew and for [music](/reference/editor/#music), which have cards of their own. For a host that shows a picture's alt text beside the page, as the surface does not |
| `editPicture({ alt })` (optional) | another alt text for the picture at the cursor (`''`: decorative), one undo step, the rest of it kept. `false`, changing nothing, without a picture or for the alt text it has |
| `frame()` (optional) | the frame (`astl-box`) the cursor is in, `{ look, tag, empty }` (`look`: its `title-place`, `variant`, `icon`, `palette` and `paper` as written, an absent one its default), or `null` |
| `editFrame(edit)` (optional) | on the frame the cursor is in, one undo step: `{ attribute, value }` (one of its look, `null` for its default), `{ tag: true \| false }` (a tag added, the cursor in it, or taken away), `unwrap` (its content stays in place, its title a heading and its tag a paragraph before it) or `delete` (with its content; ask first when `frame().empty` is false). `false`, changing nothing, without a frame or for what it has |
| `steps()` (optional) | the [steps](/reference/content-format/#steps) the cursor is in (or selected), `{ variant, materials, steps, current, can, empty }` (`variant`: as written, `null` for the default; `materials`: whether they have a list of what to get ready; `steps`: each one's `{ title, palette }`; `current`: the index of the step with the cursor, `null` in what to get ready; `can`: per command, whether it would change them now), or `null` |
| `editSteps(edit)` (optional) | on the steps the cursor is in, one undo step: `{ variant }` (`null` for the default), `{ materials: true \| false }` (a list to get ready added, the cursor in it, or taken away with what it holds), `{ step, palette }` (the colour of the step at that index, `null` for the one by its place), `add` (an empty step after the one with the cursor, or last, the cursor in its title), `up` and `down` (the step with the cursor changes places with its neighbour), `remove` (that step, with its content), `unwrap` (the content stays in place, each title a heading) or `delete` (with their content; ask first when `steps().empty` is false). `false`, changing nothing, without steps or for an edit `can` says no to |
| `bubble()` (optional) | the [speech bubble](/reference/content-format/#speech-bubbles) the cursor is in (or selected), `{ speaker, side, palette, picture, can, empty }` (`speaker`: the name, `''` without one; `side`: `start` or `end`; `palette`: its slot, `null` without one; `picture`: who speaks, `{ src, alt }`, or `null`; `can`: per command, whether it would change it now; `empty`: no words), or `null` |
| `editBubble(edit)` (optional) | on the speech bubble the cursor is in, one undo step: `{ attribute: 'speaker' \| 'side' \| 'palette', value }` (`null` for none, or the default), `{ picture: { src, alt } }` (the picture of who speaks, its other attributes kept when it is the same file; `null` takes it away), `add` (a bubble after it, on the other side, with the name, the picture and the look of the last one there, the cursor in it), `up` and `down` (it changes places with the bubble beside it), `unwrap` (its words stay, a paragraph) or `delete` (with its words; ask first when `bubble().empty` is false). `false`, changing nothing, without a bubble or for an edit `can` says no to |
| `note()` (optional) | the [margin note](/reference/content-format/#margin-notes) the cursor is in (or selected), `{ kind, palette, target, current, targets, empty }` (`kind`: `hint`, `tip`, `materials`, or `null` without one; `palette`: its slot, `null` without one; `target`: the id it points at, as written, or `null`; `targets`: what on its page it can point at, in reading order, each `{ tag, text }`, which `noteTargetName(authoring, target)` names in the authoring locale; `current`: the index of what it points at among them, `null` for nothing or for what is not on the page; `empty`: nothing in it), or `null` |
| `editNote(edit)` (optional) | on the margin note the cursor is in, one undo step: `{ attribute: 'kind' \| 'palette', value }` (`null` for none, or the default), `{ target }` (the index in `targets` of what it is to point at, which gets an id when it has none; `null` for nothing), `unwrap` (its content stays in place) or `delete` (with its content; ask first when `note().empty` is false). `false`, changing nothing, without a note, for a value the format does not have or for what it has |
| `table()` (optional) | the table the cursor is in, `{ rows, columns, headerRow, headerColumn, caption, can, empty }` (`can`: per command and for `headerRow` and `headerColumn`, whether it would change the table now, at the cell with the cursor), or `null` |
| `editTable(edit)` (optional) | on the table the cursor is in, at the cell with the cursor, one undo step: `row-before`, `row-after`, `row-delete`, `column-before`, `column-after`, `column-delete` (a merged cell across the line grows or shrinks, one that starts on a deleted row moves on), `merge-right`, `merge-down` (`colspan`, `rowspan`, their content joined, one question at most), `split`, `{ headerRow }` (the first row as `th scope="col"` in a `thead`), `{ headerColumn }` (each body row's first cell as `th scope="row"`), `{ caption }` (added, the cursor in it, or taken away) or `delete` (ask first when `table().empty` is false). `false`, changing nothing, without a table or for an edit `can` says no to |
| `diagram()` (optional) | the [diagram](/reference/content-format/#diagrams) the cursor is in (or selected), `{ shape, variant, nodes, node, can, empty }` (`node`: the box with the cursor, `{ palette, level }`, its level below the first box, or `null`; `can`: per command, whether it would change the diagram now), or `null` |
| `editDiagram(edit)` (optional) | on the diagram the cursor is in, one undo step: `{ attribute: 'shape' \| 'variant', value }` (`null`, or `plain` for the variant, its default), `{ palette }` (the box with the cursor, a slot of the palette, `null` for none), `add` (an empty box after it, hanging where it hangs, the cursor in it), `branch` (in a tree or a mind map, the box hung on the one before it at its level, which gets a fresh id, `node-<n>`, if it has none), `lift` (in a tree or a mind map, a level up), `remove` (the box; the boxes that hung on it hang where it hung) or `delete` (with its content; ask first when `diagram().empty` is false). `false`, changing nothing, without a diagram or for an edit `can` says no to |
| `chart()` (optional) | the [chart](/reference/content-format/#charts) the cursor is in (or selected), `{ attributes, categories, series, fields }` (`attributes`: those written, of `type`, `orientation`, `values`, `data`, `icon`, `per`, `min`, `max`, `step`, `unit` and `variant`; `fields`: whether its table holds a field), or `null` |
| `editChart(edit)` (optional) | on the chart the cursor is in, one undo step: `{ attribute, value }` (one of those attributes, its table and data kept; `null`, or the attribute's default, for none) or `delete` (with its table; ask first when `chart().fields` is true). `false`, changing nothing, without a chart, for a value the attribute cannot take or one it has |

`createTextareaAdapter(textarea)` is the reference implementation: it edits the source as text, keeps your
formatting and finds elements by id. It has the page methods and none of the other optional capabilities: the
toolbar shows its inserts only, and they go at the caret. `destroy()` removes its listeners. `insert(html)` replaces the selection unless
that would break the source: inside a tag it inserts after the tag, inside or on a component after that
component, outside `<astl-doc>` at the end of the last page. Its page methods change only what a break or a join
needs (page tags, the tags of a paragraph broken in the middle, an empty paragraph for a page left without one), so
the rest of the source stays as written. Change events fire on `input` and after the adapter's own edits; selection
events on `select`, `keyup`, `click` and `focus`, only when the component at the caret changes.

`scanElements(source)` lists pages, tasks and components with their `{ tag, id, start, end }` offsets in the text, for
text-based adapters, a task before the components it holds. It tolerates comments, quoting, case and unclosed tags.
`tableHtml({ columns, rows, headerRow, headerColumn })` is the source of a new, empty table within the format's
limits: a header row of `th scope="col"` cells in a `thead` over `rows` body rows, each starting with a `th
scope="row"` with a header column. `insertTask(adapter)` inserts a task with a fresh id (`task-<n>`) through `EditorStyles.insertLayout`, the cursor in
its instruction, for a host's own menu, and returns its source; `taskHtml(id)` is that source. `insertDiagram(adapter, shape, words)` inserts a diagram of `shape` with a fresh id (`diagram-<n>`) and its boxes with `words` through `EditorStyles.insertLayout`, the cursor at the end of its first box, and returns its source, or `null` without `style`; `diagramHtml(shape, id, words)` is that source (a T-chart's heads `<id>-a` and `<id>-b`, its other items under them in turn; a mind map a sketch). `insertChart(adapter, type, words)` inserts a chart of `type` with a fresh id (`chart-<n>`) and a table of three categories through `EditorStyles.insertLayout`, the cursor at the end of its title, and returns its source; `chartHtml(type, id, words)` is that source (`words`: the title, the categories' header, the series' header, then the three categories). A task's card
(`inspect`) has its `number`, `level`, `check`, `scratchpad` and `palette`, its tags as a `text-list` field (the first
added right after its instruction) and their icons as a `child-choice` field; `inspectDocument` has `task-numbering`
once the document has a task.

## Messages

The kit's own strings are in the namespace `astl.editor` (`editorMessages`, English and Polish; what only the style form
and rules say loads with them, and `catalogs` rewords those too). Labels, help texts
and templates of each component come from its own catalogs (`editor.*`, `template.*` keys).
