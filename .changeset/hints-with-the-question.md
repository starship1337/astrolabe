---
"@astl/player": minor
"@astl/editor": patch
"@astl/editor-tiptap": patch
---

With `hint-position="top"` a question's hint goes with the question and takes no room before a hint is given. A field
in a line of text gets a small round "?" right after it, in its line, and the hints given show under that line; a block
question gets its "?" at the end of its first line, which keeps room for it (its `prompt` part), and the hints given
show right above it. Each "?" stood alone on a line of its own above the block that held its question, so a list of
fields put a stack of "?" above the list, none by its field. The "?" is 1.75rem round: `--astl-hint-size` sets another
size (at least 24 px) and `--astl-hint-icon: bulb` draws a light bulb in its place. A block's "?" takes presses on a
44 px square around it (`--astl-target-min`); a field's, in its line, on itself. New parts `hint-icon` (the "?" or the
bulb), `hint` (each hint given) and `hint-label` (its "Hint 1"), forwarded by `<astl-preview>` and as `preview-*` by
`<astl-editor>`. A sub-task's help rows now stay in its body, under its question, where they stood beside it.
