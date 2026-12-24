---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/engine': minor
'@astl/tokens': minor
'@astl/player': minor
'@astl/editor': minor
'@astl/editor-tiptap': minor
---

Steps of making something, of an experiment or of a worked example: `<astl-steps>`.

- It holds `<astl-step>`s, each with an optional `<astl-step-title>` and what a page holds (text, pictures, tables,
  questions, Check elements), numbered by the player. `<astl-materials>`, first, lists what to get ready in a box of its
  own, "You will need:". Steps go on a page, in a column, a frame or a task, never in other steps.
- `variant`: `list` (the default) puts the numbers down the side; `pictures` puts the steps in a row joined by arrows,
  each under a round picture; `strip` puts the titles in a row of arrow-shaped boxes over a card for each step, in the
  step's `palette` colour or one by its place. A row is there only where all of it fits: on a phone the steps run down
  the page.
- For screen readers the steps are a list whose items open with their number in words.
- In the editor: "Steps" in the toolbar's "Layout" menu, their titles and content written on the page, and a section of
  the style form for their look, their list of what to get ready, the colours of a strip, and adding, moving and removing
  steps. For a surface of your own: `EditorStyles.steps` and `editSteps`.

Fixed in the text editor, for frames too:

- A page's own hints, explanation and feedback stay on the page when the text around them moves into a frame; before, the
  frame was cut in two.
- Enter with a title and the empty line under it selected empties the title and goes to that line; before, it failed.
