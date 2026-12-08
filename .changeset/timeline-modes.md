---
"@astl/components": minor
"@astl/core": minor
"@astl/editor": minor
"@astl/engine": minor
"@astl/player": minor
---

A timeline answers in one of four ways, given by its children: fields with the events' letters (as before); markers
the student moves onto the axis (`<astl-timeline-mark id answer>`, each saying what to mark), sliders by keyboard
and dragged or tapped into place; letters at ticks whose values the student types under the axis
(`<astl-timeline-point id at>`, decimals in the content language and fractions such as `3/4`); or events with a
private place (`<astl-timeline-event id at>`) that the student places as cards (a drag, a tap and a tap on the axis,
or Space, the arrow keys and Space; Escape puts a card back, Delete takes it off). Markers and cards stand every
`snap` (the step without one; `snap="1"` lets a card stand at 1957 on an axis ticked every ten years) and are right
within a private `tolerance`; `labels-at` labels chosen ticks only (`0 5`). Markers, letters and cards are `number`
slots; eleven new issues (TIMELINE_MIXED, TIMELINE_NO_ANSWER, TIMELINE_SNAP, TIMELINE_OFF_SNAP and others). The
editor shows the table of the timeline's way of answering and has three more starters. The engine's `number` slot
takes fractions as typed where its key says `fractions: true`; PickAndPlace moves by `page` destinations with Page
Up and Page Down, and an item that stands at no destination goes to the first on any move; a `child-table` field can
show only while the element has a child of its tag or one with an attribute (`present`).
