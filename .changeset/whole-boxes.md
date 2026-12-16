---
'@astl/editor-tiptap': patch
---

A box around words (a speech bubble, a label: a `<span>` with a padding, a border or `display: inline-block`, of its own
or by a named style) stays one box in the editor when a part of it is bold, italic, underlined, highlighted, code, a link
or in a hand-drawn mark. It fell apart into several at each of them, on the surface and in the saved source, with no
change but a save. Bold, a colour, a named style and "clear formatting" on some of its words change those words alone,
and a line break, a field, a formula or pasted words put between its words are in it. After a line break at its end, the
new line shows while the cursor is on it. A box saved in pieces before is one again.
