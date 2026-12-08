---
"@astl/components": minor
"@astl/core": minor
"@astl/editor": minor
"@astl/tokens": minor
---

A new graded type, the timeline (`<astl-timeline>`): an axis of years (`kind="year"`) or numbers from `min` to `max`
by `step` (whole numbers, decimals or fractions such as `1/4`), labelled every `labels` ticks, with an arrow at its
end. Fields above it (`<astl-timeline-slot at answer>`) stand anywhere on the axis, on a tick or between two, each a
native select of the letters of the events listed under the axis (`<astl-timeline-event>`); each field is a `choice`
slot, scored per field (default) or all at once. Stretches (`<astl-timeline-span from to palette>`) mark an era or an
interval in a palette colour, hatched in high contrast, their names under the axis. Years before year 1 read as
"800 BC" ("800 p.n.e."), the others as "AD 400" where the axis reaches back past year 1; a fraction step draws stacked
fractions, and `unit` marks the stretch from 0 to 1. On a narrow screen fewer labels stand (both ends kept, then only
the ends), fields that would meet stand a floor higher with longer pointers, and names of stretches stay inside the
axis' box. The editor's card has the axis, a table of fields with the event of each picked from the events, and a
table of stretches; the insert menu has the starters "Timeline" and "Number line"; the notebook look sets its prompt in the book face. In the authoring kit, a
`child-table` column can be a select of other children's ids (`options`), and a row whose child says nothing can be
named from its attributes (`item`, such as "Field at {at}").
