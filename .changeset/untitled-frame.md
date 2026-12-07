---
"@astl/editor-tiptap": patch
---

A frame without a title and a task without an instruction keep their content when the editor loads them, and when
one is inserted or pasted: the editor gives each its empty title or instruction back before its content, where the
content used to go after it, leaving an empty line inside. The editor writes such a frame or task itself while its
title or instruction is empty, so the next load broke it. A fixture now has both.
