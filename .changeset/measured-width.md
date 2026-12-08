---
"@astl/components": patch
---

A true or false and a picture with labels measure their own width rather than being size containers, so in a float, an
inline-block, a flex row or a grid column sized by its content they take the width their content needs: they took
none there (0 px), every statement or field a letter wide. Their layouts switch where they did (true or false beside
its statements from 36rem, the picture beside its fields from 34rem); a resize applies a frame later, with no
ResizeObserver loop, as the player and a match with lines measure theirs.
