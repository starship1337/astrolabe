---
title: "0004 String answers, slots and three scoring rules"
---

- Status: accepted (2026-10-29)

## Decision
- Answers on the wire are `Record<slotId, string>`; flags are `"true"`. Any language can store and grade them.
- Components produce slots of registered kinds (`text`, `number`, `choice`, `flag`, or your own); each graded
  component is one scoring group with rule `all-correct`, `per-slot` or `proportional` (exact, not rounded).
- `all-correct` groups with several slots report only the group verdict, so feedback cannot be used to probe which
  part is wrong. Unselected flags get no verdict; a group with nothing selected is `empty`.
- Text comparison profiles are stored inside each key, so a published key grades the same forever.

## Consequences
The grading contract is small enough to port (about 200 lines) and is pinned by conformance fixtures.

- Amended 2026-10-30: a definition may grade its component in parts (`groups()`, a crossword's words), one group
  per part with the component's rule and points, where a slot may sit in several groups; keys keep their format, so
  any engine grades them. The built-in `letter` kind (one letter, in capitals of the content language) joins the
  slot kinds.
- Amended 2026-12-06: a multi-slot `all-correct` group that is correct marks its answered slots `correct` (selected
  flags only), so a right answer looks the same under every rule; a wrong one still reports only the group verdict,
  and so does one part of a component graded in parts (a crossword's word keeps its verdict at its clue). Nothing
  can be probed from slots that are all right.
- Amended 2026-12-24: a definition may say what the two rules that count, count (`items()`): slots that make one answer
  together, a row of a matching grid with several ticks, are one item, right when all of them are. The key names a
  group's `items`, its result has a verdict for each, and their slots get none, so a check never tells which of them is
  wrong. One group per row would have multiplied the points by the rows and called a row that is rightly left blank
  unanswered; one slot per row would have needed a kind of answer that holds a set. A grader older than 0.33 does not
  know `items` and counts every slot.
- Amended 2026-12-24: the built-in `mark` kind (one of several marks on an item, or none: a word coloured as a noun or
  a verb) joins the slot kinds. It is a selection slot, as a flag is: left alone it gets no verdict, and it is right
  where no mark belongs. A `choice` slot would have called every word left alone rightly unanswered, and a flag per
  word and colour would have counted a word in the wrong colour twice. Which answers select a slot is now the kind's to
  say (`selects`); a kind that does not say so keeps `"true"`. A grader older than 0.33 refuses a key with this kind.
- Amended 2026-12-30: the built-in `count` kind (how many of a set of like items are marked, whichever they are: three of
  a circle's eight parts painted blue) joins the slot kinds, a selection slot too, one per colour. Its answer lists the
  items' numbers, so that a saved attempt shows the parts the student painted. A slot per part could not say that any
  three are right, and a `number` slot with the count alone would lose which ones they were. A grader older than 0.39
  refuses a key with this kind.
- Amended 2026-12-31: a part of a component graded in parts is `empty` until every slot of it has an answer (selection
  slots answer by being left, too). A slot may sit in several parts, so what is in a word of a crossword may all come
  from the words that cross it, and a student who had written three words across saw the words down marked wrong. The
  points stay the same, and keys need nothing new.
