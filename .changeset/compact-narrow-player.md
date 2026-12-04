---
"@astl/player": patch
"@astl/editor": patch
"@astl/editor-tiptap": patch
---

A narrow player gives the exercise more of its width. It sizes its spacing from its own width, in the page's root font size, so it follows larger text, by zoom or by font size. At 18rem and under the space around its card is halved and the card's sides go from 1.5rem to 0.75rem; at 12rem and under the card reaches the player's sides with 0.25rem inside them. The cards of `<astl-preview>`, `<astl-inspector>` and `<astl-issues>` do the same from their width (0.5rem at 20rem and under, 0.25rem at their sides at 13rem and under), so the cards of a narrow column switch together. A closed question on a 390 px phone with 200% text was about one letter wide and its options could not be pressed; now its words stay whole and its options take a press. A phone of 360 px or more at 100% text, and wider screens, keep the spacing they had. The player and the cards measure their width rather than being size containers, so in any layout (a block, a flex or grid item, an inline-block) they take the width they had; in a box that sizes to its content, one that narrow because its content is narrow takes the smaller padding too.

On the editor's surface, a frame's add buttons ("Add option", "Add prompt") wrap their words where one alone is wider than its row: in Polish at 320 px with 200% text, "Dodaj odpowiedź" ran past the frame and the page scrolled sideways. A page's "Remove title" goes under its title where the two do not fit side by side, rather than past the screen.
