---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/engine': minor
'@astl/player': minor
'@astl/components': minor
'@astl/editor': minor
---

Several answers in a row of a matching task: `<astl-match multiple>` is a grid of checkboxes, for "which animals live
where" or "which statements are true of each planet". A row may fit several columns, or none.

- `column` of a row lists all that fit it, with spaces between them (`column="owl fox"`, `column=""` for none).
- `scoring`: `per-row` (default) gives a row its share when all its cells are right, a row rightly left blank too;
  `per-cell` counts every cell; `all`, all or nothing. A check marks what counts: the row, or each ticked cell.
- The grid is one Tab stop: the arrow keys move from cell to cell, Space ticks. On a phone each row is a card.
- In the authoring kit: the setting "Several answers in a row", a checkbox per column for each row's answers, and the
  starter of the same name.

For components of your own: `items()` of a definition says which slots count together as one item (`ScoringItem`), and
`feedback.items` has their verdicts (`itemVerdict(id)`, `emitChange(answers, item)`); a `child-choice` field with
`multiple` offers a checkbox per choice. **An inspector of your own** needs a control for it (`control: 'checkboxes'`).
**A grader older than this release** counts the cells of a grid scored by the row: upgrade it before the exercises.
