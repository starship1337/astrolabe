---
"@astl/astrolabe": minor
"@astl/core": minor
"@astl/engine": minor
"@astl/player": minor
"@astl/components": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

Formats of printed tests. `astl-choice` gets the `row` and `grid` variants: the options lettered A, B, C... (round
letters for one answer, square for several, filled when picked; the letter is part of each option's name), side by
side in a row that wraps, or in two columns read down, A and B on the left and C and D on the right, one column in a
block narrower than 30rem. `astl-true-false` gets variants, `list` (as before) and `table`: the statements in the rows
of a table with one column per answer, headed by the buttons' names, each row a radio group named by its statement,
the columns kept beside the statements on a phone. `astl-select` gets `slashes`: the options printed in brackets
between slashes, "(Mars / Saturn / Venus)", the picked one circled, the same radio group as `buttons`, wrapping only
after a slash. `astl-choice` also gets `opinion`, a question with no correct answer: no option may be `correct`
(`CHOICE_OPINION_CORRECT`), and the choice is kept as open slots with no verdict, no points, no Check of its own and no
help. Behind it, a manifest may mark a boolean attribute of a graded type `ungraded`: an element that sets it produces
open slots only, and core's `isUngradedElement` and `isGradedQuestion` tell it apart for the engine (keys, metadata,
checks, help), the player (the Check rows, the hand-in's empty answers) and the editor (the outline, the surface, the
card, where an inspector field's new `unless` hides what an opinion has no use for). Four starters: a test question
A–D, an opinion question, true or false in a table, options in brackets.

`@astl/astrolabe/editor` exports `loadMenuMessages`, the built-ins' insert menu descriptions (each type's and each
starter's one line) that `<astl-editor>` loads when a menu first opens: a host that lists the starters itself adds them
to `createAuthoring`'s `catalogs`, or their descriptions show as keys.
