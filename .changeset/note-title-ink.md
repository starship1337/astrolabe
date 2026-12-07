---
"@astl/tokens": patch
---

A sticky note without a palette slot has its title in ink, and the contrast pairs no longer ask the accent to read on
the note's paper: a look that sets only its accent, one that reads on the page, failed the check on `note` since
0.12.0 (a purple at 4.1:1 on the dark note), so a host that checks its authors' looks refused looks it took before.
