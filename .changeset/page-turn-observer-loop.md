---
"@astl/components": patch
---

Turning to a page reports no ResizeObserver loop. A true or false (wide from 36rem), a picture with labels, a match
with lines and a picture to drag labels onto changed their layout inside their own observer's delivery when their page
was shown; the player's height changed there, and the browser skipped the player's own observers of its width and
reported a loop on window, which a host's error monitoring catches: once on every page with a true or false at a
desktop's width, and on every page with a picture to drag onto. The new layout now applies a frame later, while the
page fades in.
