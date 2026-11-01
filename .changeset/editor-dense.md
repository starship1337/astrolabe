---
"@astl/astrolabe": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
"@astl/player": minor
---

`<astl-editor>` is laid out by its host: columns, bands and two states for a frame; page titles are optional.

- The work row (`part="work"`) takes two host slots: `start`, a column before the surface, and `end`, a column after the surface and the side column. A column is there only while its slot has elements (no track, no gap); from 48rem they are columns, below it `start` is above the surface and `end` below it; in another view both are hidden. Like the side column they stay in view (`--astl-editor-sticky-top`, default `--astl-space-4`, which the side column uses too) and scroll on their own when taller than the window. `--astl-editor-layout-gap` is the space between the toolbar, the status line, the work row and the preview. New parts `work`, `start` and `end`.
- The toolbar's icon-only buttons also have the part `icon-button`, the view switch `views`, its options `view` and the rule between groups `separator` (an element now, not a border of the group; it is drawn the same), exported by `<astl-editor>` as `toolbar-icon-button`, `toolbar-views`, `toolbar-view` and `toolbar-separator`.
- Frames: the hooks `--astl-editor-frame-border-width`, `--astl-editor-frame-current-border-width` (the frame keeps its size when the cursor comes in), `--astl-editor-frame-tab-background`, `--astl-editor-frame-tab-ink` and `--astl-editor-frame-tab-border` draw a rest state and the cursor's; defaults are today's look, a frame with issues keeps its dashed colour, the tab with the cursor stays the accent. The frame with the cursor has `data-astl-current` in the light DOM, for a host that draws a line from it.
- Page titles are optional. A page without a label shows its number and a small "Add title" button before "Join with page n" and "Delete page"; it shows the field (placeholder "Page title", named "Title of page 2", no visible label) and focuses it, and an empty field goes again on blur without changing the document. With a label, the field has a "Remove title" button: one undo step, the focus moves to "Add title", the notice line says "Removed the title of page 2". New hooks `--astl-editor-page-number-{font-family,size,letter-spacing,text-transform}` and `--astl-editor-page-title-{font-family,size,weight}`. New messages `surface.pageAddTitle`, `surface.pageRemoveTitle`, `surface.pageTitleOf` and `surface.pageTitleRemoved`.
- The player's generated "Page n" heading (a page without a label in a view of several pages) is visually hidden, still a heading in the accessibility tree that takes the focus; labelled pages are unchanged.
- The inspector's header shows the type's icon and name, the `id` in a monospace chip and icon buttons "Move up", "Move down" and "Delete" (their texts are the names and tooltips); under it the element's own issues as banners (icon, severity word, the sentence its frame shows). Parts `header`, `issue`, `field`, `label` and `id`. `--astl-inspector-columns` (default 1): with 2, selects, numbers and short texts sit side by side and everything else spans the row.

Changed:

- The inspector's per-element look field is "Element style" ("Styl elementu", message `inspector.styleTemplate`), not "Look" ("Wygląd").
- On the surface the page head has no visible title label: `.astl-page-title` is gone and `.astl-page-field` is a `div` that holds the title field and "Remove title"; a page without a label has no title field until "Add title".
