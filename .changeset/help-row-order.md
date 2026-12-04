---
"@astl/player": patch
---

Help rows put "Check" first, then the hint with its cost beside it, then the feedback and "Why?"; a Check element's row and a page's go the same way, and the DOM, so the reading and tab order, is the order shown. Every control and text of a row has a part of its own (`help-actions`, `check-button`, `hint-offer`, `hint-button`, `hint-cost`, `hints`, `help-feedback`, `help-why`, `help-problem`), the controls in a flex row inside the row's flex column, so a host orders, aligns, spaces or hides them in its own stylesheet. `<astl-player hint-position="top">` (property `hintPosition`, type `HintPosition`) puts a question's hint at the top of the question: a round "?" at the end of its line, the next hint's cost before it and the hints given under them (`help-top`); a page's hint, and that of a question that floats or is placed, stays in its row. A change of it applies at once.
