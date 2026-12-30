---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/editor': minor
'@astl/editor-tiptap': minor
'@astl/engine': minor
'@astl/player': minor
'@astl/server': minor
---

What to do next, by the score: `<astl-score-bands>` holds a text for each band of scores (`<astl-score-band min max>`,
whole percentages), by the points of the whole document or, with `score="page"`, of the page it stands on.

- Students get the text for their score with the result: in the result card after a hand-in, a check of everything or,
  in practice, once every question has its result; for a page in its row, after its own Check. Screen readers say it with
  the result.
- The texts are in the answer key (`AnswerKey.scoreBands`), as help is; the view only says that there is some. A checker
  sends the one for the score as `advice`, wherever it sends the points: `CheckResponse`, `SubmitResponse`. The check that
  gives the last question its result says so (`CheckRequest.complete`).
- In the editor: "Advice by score" in "Elements" puts a box on the page, with a bar of the bands, where each begins and
  ends, and its text. Scores in two bands or in none are said at once.
- New issue codes: `SCORE_BANDS_OVERLAP`, `SCORE_BAND_RANGE_INVALID` and `SCORE_BANDS_DUPLICATE` are errors,
  `SCORE_BANDS_GAP` and `SCORE_BANDS_UNGRADED` warnings.
- For a host's stylesheet: `advice` and `advice-icon` (`preview-*` on `<astl-editor>`). For its own insert menu:
  `insertScoreBands(adapter)`.
- Upgrade the grader with the player or before it: an older one sends no advice.
