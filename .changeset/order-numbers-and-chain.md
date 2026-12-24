---
'@astl/astrolabe': minor
'@astl/components': minor
---

Two more layouts for a task on order, graded as the list and the row are (per item, or all or nothing):

- `<astl-order variant="numbers">`: the items stay where they are and the student types a number in the box beside each.
  For the paragraphs of a story and longer sentences; pictures alone stand side by side, each over its box. A number
  typed twice counts for neither item, and a note says which; so does a number that is no position.
- `<astl-order variant="chain">`: a row of boxes joined by arrows, filled from the items under it with a drag, with two
  taps or with the keyboard. For a food chain, the letters of a word or the days of a week. Where the boxes do not fit
  in a line, short items stand in lines and longer ones in a column.
- In the authoring kit: both in the setting "Layout", and the starters "Number the sentences" and "Build a chain".

An item that is a picture with an empty alt text now has an issue of its own, `ORDER_ITEM_ALT_EMPTY`; it was reported as
an empty item.
