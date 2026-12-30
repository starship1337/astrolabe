---
'@astl/astrolabe': minor
'@astl/components': minor
'@astl/core': minor
'@astl/editor': minor
'@astl/editor-tiptap': minor
'@astl/engine': minor
'@astl/player': minor
'@astl/tokens': minor
---

Music an author writes: `<astl-music>` holds notes in ABC notation, as text, and stands wherever a picture does: in text,
under a caption in a `<figure>`, in a prompt, an option, a card, a table's cell, a reference sheet and help.

- `kind="staff"`, the default, is a song on a staff, with its clef, key, metre and tempo, the names of chords over the
  notes and verses under them. `rhythm` is notes, rests and bar lines without a staff. `inline` is a metre or a note in a
  line of text, as large as the letters around it, on a line that grows no higher.
- The words under the notes are as large as the text around the music. In a narrower column it breaks at its bar lines;
  only a bar wider than the column is drawn smaller. A table scrolls instead of breaking one in a cell. Music takes the
  colours of its place in every theme, and makes no sound.
- It is never the round picture of a bubble or of a step: there it stays with the words, large enough to read.
- Whoever cannot see it hears what it shows. Without an `alt` the engine describes the notes in the language of its place:
  "Rhythm, 4/4 time. Bar 1: 2 quarter notes, 2 eighth notes, quarter note". English and Polish are in `engineMessages`; a
  catalog for the namespace `astl.music` adds a language. `openBrief` has the same words.
- What cannot be read is told with its line, and the rest is drawn: `MUSIC_SIGN`, `MUSIC_BAR` and `MUSIC_WORDS` are
  warnings. `MUSIC_INVALID` is an error, for music with nothing to draw.
- In the editor, "Music" and "Notes in the text" in "Elements" put in a few notes to write over. The card has the
  notation, with the music under it as students see it.
- For a host's own menu: `insertMusic(adapter, kind)`; `authoring.musicText(notation, kind, lang)` gives the description.
- For components of your own: `PICTURES` in `@astl/core` selects music too, and `loadMusic(element)` of
  `@astl/player/music` draws the music in it. `readMusic` of `@astl/core/music` reads the notation.
- Mended: the bar over a picture showed "Edit" where the host has nothing to edit a picture with.
