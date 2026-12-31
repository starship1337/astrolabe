---
'@astl/astrolabe': patch
'@astl/components': patch
---

A crossword in rows (`layout="rows"`) fits its lines to a new width without the browser's "ResizeObserver loop" error,
which came when its page was turned to and could show in a host's error monitoring. Students saw nothing of it.
