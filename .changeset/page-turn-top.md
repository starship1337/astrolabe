---
"@astl/player": patch
---

After Next, Back, a page picked in the table of contents or Start again, the new page starts at the top of the screen
when its heading was out of view: the player moves the focus to the heading without the browser's own scroll (which
centred it, so the page started mid-screen under the host page's content) and brings its own top into view, under the
page's `scroll-padding-top`. Nothing moves when the heading is already in view.
