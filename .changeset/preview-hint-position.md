---
"@astl/editor": patch
"@astl/editor-tiptap": patch
---

`<astl-editor>` and `<astl-preview>` take `hint-position` (property `hintPosition`), with the player's values and default (`row`, `top`; another value is `row`), and pass it on to the preview's player, so a host gives the preview its students' help layout; a change applies at once, and a player the preview makes again takes it too. The preview's player's help parts are forwarded: under their own names on `<astl-preview>` (`help`, `check`, `check-summary`, `help-actions`, `check-button`, `hint-offer`, `hint-button`, `hint-cost`, `hints`, `help-feedback`, `help-why`, `help-problem`, `help-top`), and as `preview-help`, `preview-help-actions`, `preview-hint-cost` and the rest on `<astl-editor>`.
