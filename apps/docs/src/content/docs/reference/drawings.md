---
title: "Drawings"
description: "The board students draw, write and work out on, its axes and graphs, its keys, and its answer: the format of a drawing field by field, its limits, and how to show one outside the player."
---

[`<astl-drawing>`](/reference/components/astl-drawing/) is a question answered on a board: a sheet of squared paper with
a pen, lines and shapes, texts, formulas and chemistry, axes and graphs. This page is about the board and about the
answer it gives.

```html
<astl-drawing id="garden" rows="16">
  <astl-prompt>Draw a plan of the garden, 24 m long and 10 m wide, and work out the length of the path across it.</astl-prompt>
</astl-drawing>
```

## The board

The tools stand in a bar above the sheet; colours, thick and dashed lines, larger and bold writing in one below it. What
is drawn keeps to the squares, 20 px each, on every paper but `plain` (`Alt` lets go of them), and a line shows its
length, a shape its sides. The sheet grows down as it fills. "Full window" opens the same board over the whole window,
with the question at hand. Where the page has no room to draw in, under 560 px, it shows the drawing and a button that
opens the window: so on a phone.

- `tools` says what students get: `draw` (the pen, lines, arrows and shapes), `text`, `formula` and `axes`; all of them
  when it is left out. A board for calculations alone has `tools="formula"`.
- `graphs` lets a typed formula draw its graph ([below](#axes-and-graphs)). It is off unless the question has it.
- `paper` is `squares`, `lines`, `dots` or `plain`, and `rows` the height of the sheet in squares.
- `src` with its `alt` lays a picture under the drawing: a map, a figure, a diagram to complete. Give its `width` and
  `height` as well: its place is then known before it loads, and to a server that shows the answer over it.
- An answer that would go over the limit below is not taken: the drawing stays as it was, and the board tells the
  student to delete something.

Every tool has a letter, the first of its name, in the language of the page around the exercise. It works while the
focus is in the board and nothing is being typed, and the tooltip of the button shows it.

| Tool | English | Polish |
|---|---|---|
| Select and move | `V` | `Z` |
| Draw | `D` | `R` |
| Eraser | `E` | `G` |
| Line | `L` | `L` |
| Arrow | `A` | `S` |
| Rectangle | `R` | `P` |
| Circle and ellipse | `O` | `K` |
| Text | `T` | `T` |
| Formula and calculations | `F` | `W` |
| Axes | `G` | `U` |

| Keys | What they do |
|---|---|
| arrow keys | move the cursor on the sheet by a square, or what is selected; with `Shift` by five |
| `Space` or `Enter` | set the point of a line or a shape, begin a text or a formula at the cursor, set axes there, select what is there; once more, open a text, a formula or axes |
| `Shift` while drawing | straight lines, squares and circles; with a click it adds to what is selected |
| `Ctrl+Z`, `Ctrl+Shift+Z` or `Ctrl+Y` | undo and redo (`⌘` on a Mac) |
| `Ctrl+D`, `Ctrl+A` | duplicate what is selected, select everything |
| `Delete` or `Backspace` | delete what is selected |
| `Enter` in a formula | put it on the sheet and go on in the next line; in an empty line, finish |
| `Ctrl+Enter` in a text | put it on the sheet |
| `Escape` | finish what is being typed, close the panel of axes, let go of what is selected or begun; then close the whole window |

After a hand-in the board shows the drawing with nothing to press but "Full window". It has no verdict and no points.

A student's [scratchpad](/reference/player/#scratchpads) is the same board without a question: all of its tools, on
squares, as large as it has room for. A formula draws no graph there: the task beside it may be to draw one. What is on
it has the format of the answer below.

### Axes and graphs

"Axes" puts a coordinate system on the sheet, and students draw on it as in a notebook. Lines and shapes on it keep to
the squares, on `plain` paper too.

- **New axes** run from -4 to 4 with two squares to 1, on a narrow board from -5 to 5 with one.
- **Each axis has a scale of its own.** A square is worth 1, 2 or 5 times a power of ten, or a part of π. An axis runs
  from a whole square to a whole square, at most 24 of them, and has round numbers where there is room for them. One
  that does not reach 0 (the years 1990 to 2025) begins with a zigzag, for the numbers left out.
- **Students set them** by pulling an end of the selected axes, or in the panel their button opens, "Axes: 1 square =
  0.5": from where to where, units of π, what a square is worth. A second press on the axes and `Enter` open it too.

With `graphs` on the question the tool is "Axes and graph", and its panel begins with the field for a formula:

```html
<astl-drawing id="lines" graphs>
  <astl-prompt>Draw the graphs of y = 2x − 1 and y = 5 − x. Where do the two lines meet?</astl-prompt>
</astl-drawing>
```

- **The graph is drawn as the formula is typed**: `y = 2x - 1`, `f(x) = x^2`, or `sin x` alone. Up to four stand on the
  same axes, each in a colour of its own, with its name beside its line.
- **The axes fit themselves to the graphs**: to where they cross the axes and one another and where they turn, a sine in
  units of π. Once the student has set the axes or drawn on them they stay as they are. A graph that lies outside them
  then says so, with a button that fits them.
- **A formula can hold** numbers, `x`, `π` and `e`, the four operations, powers, roots, fractions, brackets and the
  absolute value, `sin`, `cos`, `tan` or `tg`, `cot` or `ctg`, `log`, `ln` and `exp`. For one without a graph (`x = 2`)
  the panel says so, and gives an example.
- **Leave `graphs` out where drawing the graph is the task.** Students then have the axes and draw on them by hand. In
  the editor the board of a [model answer](/reference/editor/#grading-an-open-answer) draws graphs either way.

The formulas are read, not run as code, so graphs work under a strict
[Content Security Policy](/guides/security/#content).

## The answer

What a student draws, writes and works out is the answer of a slot of the kind `drawing`. Like every answer it is a
string; this one is JSON: a scene, never a bitmap. So any player shows it again exactly, a server lays it out without a
browser, and whoever reads it, a person or a model, finds the texts and the formulas in it.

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

With axes on the sheet the format is `drawing/2`:

```json
{
  "format": "drawing/2",
  "items": [
    {
      "type": "axes",
      "at": [120, 280],
      "x": { "from": -2, "to": 6, "square": 0.5 },
      "y": { "from": -2, "to": 6, "square": 0.5 },
      "graphs": [{ "latex": "y=2x-1", "color": "blue" }, { "latex": "y=-x+5", "color": "red" }]
    },
    { "type": "ellipse", "at": [195, 155], "size": [10, 10], "color": "green", "thick": true }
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
| `axes` | `at`: where they cross; `x`, `y` | `fixed`, `graphs` |

| Field | Value |
|---|---|
| `path` | `M` with the start, then `l` with steps (`l3-4 5 6`) or `L` with points, as SVG writes them; no curves: the player draws a smooth line through the points. A start alone is a dot |
| `latex` | LaTeX of the students' notation, as in a formula gap, in one line |
| `notation` | `maths` (when it is left out) or `chemistry` |
| `color` | `ink` (when it is left out), `blue`, `red` or `green`: a name, since the theme says what it looks like |
| `thick`, `dashed`, `large`, `bold` | `true` or `false`; left out means `false` |
| `size` of a text or a formula | what it took on the student's screen. A program that writes drawings may leave it out: it is then estimated from the number of characters |
| `x`, `y` of axes | `{ "from", "to", "square" }`: the numbers an axis runs from and to, and what a square is worth on it. Both ends stand on lines of the squares: `from` and `to` are whole multiples of `square` |
| units of π | the three as strings, whole twelfths of π: `{ "from": "-2pi", "to": "2pi", "square": "pi/6" }`; an end at 0 is the number `0` |
| `fixed` | `true` once the student has set the axes: formulas no longer move them |
| `graphs` | a list of `{ "latex", "color" }`, `color` as above: the formulas whose graphs the axes show |

Nothing else may stand in an item, or beside `format` and `items`. The paper and a picture under the drawing are not in
the answer: they belong to the question, and its view has them.

On axes that go through 0 a number stands `number / square` squares from where they cross. Where an axis does not reach
0, its first two squares are the zigzag: the crossing stands for no number, and `from` is two squares along the axis (on
one below 0, `to` is two squares back). What a student draws on axes by hand is lines and shapes of the drawing, in
units of the sheet like all the others: the axes say what they mean.

## Limits

| What | At most |
|---|---|
| a drawing | 100,000 characters (`MAX_DRAWING_LENGTH`, Unicode code points): a full page of handwriting, over a thousand letters. All the drawings in one [formatted answer](/reference/formatted-answers/#limits) have as much together |
| a coordinate or a side | 20,000 units; a side is never below 0 |
| a text | 2000 characters |
| a formula, a graph's too | 500 characters |
| axes | 10 of them in a drawing |
| an axis | 24 squares, the two of a zigzag included |
| graphs on the same axes | 4 |

## Versions

The version stands in the value, since a question stays published for years while players move on. A reader takes every
version up to its own; a value of a later one reads as no answer, so upgrade the servers that store answers together
with the player, or before it. A change that an older reader would misread or refuse gets a new number.

| Version | What it brought |
|---|---|
| `drawing/1` | the pen, lines, arrows, shapes, texts and formulas |
| `drawing/2` | axes and graphs |

`writeDrawing` names the first version that holds what is on the sheet, so a drawing without axes stays `drawing/1`.

## Show a drawing without the player

`drawingSvg` gives an SVG document, in Node as in a browser: for a teacher's list, a report, or
[a model that looks at pictures](/guides/grading-with-a-model/#a-drawing).

```ts
import { drawingSvg } from '@astl/engine/drawing';

const svg = drawingSvg(answers[slotId], { paper: 'squares', lang: 'pl' }); // null when it is no drawing
```

- `paper` and `picture` (`href` with its `width` and `height` in pixels) come from the question, as its view has them;
  a picture the question gives no size has its own. The document holds the picture's address as it is given, and an
  `<img>` loads nothing from inside an SVG: embed the picture as a `data:` URL where the document is shown that way.
- `cropped: true` leaves the squares something is on and one more around them, as the player shows a drawing
  [in a text](/reference/formatted-answers/#drawings); else the document begins at the sheet's own corner.
- `lang` is the language of the question, for the decimals on axes (`0.5` or `0,5`); English when it is left out.
- The colours are the light theme's, on white paper. The document ends a square or two past the last thing on it.
- It holds shapes, texts and MathML only: no script, no handler and no `style`, whatever the answer holds.
- Browsers draw the formulas. A renderer that knows no MathML (librsvg, resvg) shows each as a line of text instead:
  `24²+10²=c²`.
