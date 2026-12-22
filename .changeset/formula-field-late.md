---
'@astl/components': patch
---

A formula gap (`type="math"`, `type="chemistry"`) keeps the focus, the caret and the text as typed when a student starts
typing before its formula field has loaded, on a slow connection: the field used to be replaced under the student's
hands, and the next keys were lost.
