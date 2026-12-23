---
title: "Drawings"
description: "The answer of a drawing slot: the format drawing/1 field by field, its limits, and how to show one outside the player."
---

What a student draws, writes and works out on a board is the answer of a slot of the kind `drawing`. Like every answer
it is a string; this one is JSON: a scene, never a bitmap. So any player shows it again exactly, a server lays it out
without a browser, and whoever reads it, a person or a model, finds the texts and the formulas in it.

```json
{
  "format": "drawing/1",
  "items": [
    { "type": "rect", "at": [40, 60], "size": [240, 100] },
    { "type": "text", "at": [140, 28], "text": "24 m", "size": [48, 26] },
    { "type": "arrow", "from": [40, 180], "to": [280, 180], "color": "blue" },
    { "type": "formula", "at": [40, 200], "latex": "24^{2}+10^{2}=c^{2}" },
    { "type": "pen", "path": "M20 260l12-1 20 2.5 24-3.5", "color": "green", "thick": true }
  ]
}
```

A drawing is never graded: it is kept for the teacher, like the text of a long answer
([Open answers](/reference/content-format/#open-answers)).

## Read one and write one

```ts
import { readDrawing, writeDrawing } from '@astl/core/drawing';

const items = readDrawing(answers[slotId]); // DrawingItem[], or null when it is no drawing
const answer = writeDrawing(items); // the string again; '' for no items
```

With the umbrella package they come from `@astl/astrolabe/drawing`, together with `drawingSvg` below. `readDrawing`
gives null for everything that breaks the format below, an empty list of items included: such a value counts as
unanswered, and `isStorable(value, 'drawing')` of `@astl/engine`, which `@astl/server` asks before it stores a
submission, says no to it. `writeDrawing` always writes a value that reads back.

## Items

A unit is a CSS pixel at 100%, and a square of the paper is 20 units. `x` grows to the right and `y` down, from the top
left corner of the sheet, in every language. A point is `[x, y]` and a size `[width, height]`. Items later in the list
lie on top of the earlier ones.

| `type` | Must have | May have |
|---|---|---|
| `pen` | `path` | `color`, `thick` |
| `line`, `arrow` | `from`, `to` (an arrow has its head at `to`) | `color`, `thick`, `dashed` |
| `rect`, `ellipse` | `at`, `size`: the box it fills, from its top left corner | `color`, `thick`, `dashed` |
| `text` | `at`, `text`: a line for every line of it | `size`, `color`, `large`, `bold` |
| `formula` | `at`, `latex` | `notation`, `size`, `color`, `large` |

| Field | Value |
|---|---|
| `path` | `M` with the start, then `l` with steps (`l3-4 5 6`) or `L` with points, as SVG writes them; no curves: the player draws a smooth line through the points. A start alone is a dot |
| `latex` | LaTeX of the students' notation, as in a formula gap, in one line |
| `notation` | `maths` (when it is left out) or `chemistry` |
| `color` | `ink` (when it is left out), `blue`, `red` or `green`: a name, since the theme says what it looks like |
| `thick`, `dashed`, `large`, `bold` | `true` or `false`; left out means `false` |
| `size` of a text or a formula | what it took on the student's screen. A program that writes drawings may leave it out: it is then estimated from the number of characters |

Nothing else may stand in an item, or beside `format` and `items`. The paper and a picture under the drawing are not in
the answer: they belong to the question, and its view has them.

## Limits

| What | At most |
|---|---|
| a drawing | 100,000 characters (`MAX_DRAWING_LENGTH`, Unicode code points): a full page of handwriting, over a thousand letters |
| a coordinate or a side | 20,000 units; a side is never below 0 |
| a text | 2000 characters |
| a formula | 500 characters |

## Versions

The version stands in the value, since a question stays published for years while players move on. A reader takes every
version up to its own; a value of a later one reads as no answer, so upgrade the servers that store answers together
with the player, or before it. A change that an older reader would misread or refuse gets a new number.

## Show a drawing without the player

`drawingSvg` gives an SVG document, in Node as in a browser: for a teacher's list, a report, or a model that looks at
pictures.

```ts
import { drawingSvg } from '@astl/engine/drawing';

const svg = drawingSvg(answers[slotId], { paper: 'squares' }); // null when it is no drawing
```

- `paper` and `picture` (`href` with its `width` and `height` in pixels) come from the question, as its view has them;
  a picture the question gives no size has its own. The document holds the picture's address as it is given, and an
  `<img>` loads nothing from inside an SVG: embed the picture as a `data:` URL where the document is shown that way.
- The colours are the light theme's, on white paper. The document ends a square or two past the last thing on it.
- It holds shapes, texts and MathML only: no script, no handler and no `style`, whatever the answer holds.
- Browsers draw the formulas. A renderer that knows no MathML (librsvg, resvg) shows each as a line of text instead:
  `24²+10²=c²`.
