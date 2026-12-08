---
"@astl/player": patch
"@astl/tokens": patch
---

A player whose view has styles or layouts (columns, a frame, a styled paragraph) takes the width it had in any layout
a host puts it in: in a flex column, a flex row, a grid column sized auto or an inline-block it was 12 px wide, as its
canvas was a size container. The canvas now measures its room (`data-tight` at 30rem or less, as the player measures
its own width), and its floats, margins, paddings and tasks follow that. `taskCss` takes the selector of narrow content
(`.canvas[data-tight]`) as well as a container query.
