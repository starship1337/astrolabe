---
"@astl/components": patch
---

A select's list whose options are all short (three letters at most: a letter or two, yes or no) is as wide as its
longest option, not as "Choose…": it shows "…" for "Choose…" (part `placeholder`), the word kept for screen readers,
and keeps its width once an option is picked. A host's CSS keeps the whole word, and the old width, with
`--astl-select-choose: full`. Lists with longer options, the native select, the search and the buttons are as they
were.
