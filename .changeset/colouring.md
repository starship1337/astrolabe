---
'@astl/astrolabe': minor
'@astl/components': minor
'@astl/core': minor
'@astl/editor': minor
'@astl/editor-tiptap': minor
'@astl/engine': minor
'@astl/player': minor
'@astl/tokens': minor
---

Colouring (`<astl-color>`): the student picks a colour, then what to paint in it. The same colour again clears it.

- `shape="circle"` or `"rect"` with `parts`: a circle or a rectangle in equal parts, drawn by the player. The author says
  how many parts each colour takes (`count`), and any parts are right: "colour three eighths".
- With a picture (`src`, `alt`) and areas drawn on it (`<astl-color-region>`): each area has its right colour (`answer`),
  or none, and is marked by itself. A colour can have a label in place of its name ("triangles"), so a picture is coloured
  by a key.
- Up to six colours of nine, called what they are: red, orange, yellow, green, blue, purple, pink, brown and gray. Each
  has a pattern too, drawn on what is painted, which stands alone in high contrast.
- `scoring="all"` (default) or `per-region`: points for each area, or for each colour of a shape.
- In the authoring kit: a component, and the starters "Fractions in two colours" and "Colour by a key".

The grader needs this version before the views do: a new slot kind, `count`, holds the numbers of the parts painted in a
colour, and an older grader refuses a key with it.

For hosts and component authors:

- Tokens `--astl-crayon-red` to `--astl-crayon-gray` in every theme, and `--astl-crayon-ground`. A look of your own that
  sets a whole colour scheme sets them too.
- Inspector fields: `when` on a `child-table` and on `picture-regions` and `picture-points`, for a type that takes a
  picture or draws a shape of its own. An insert asks for a picture only where its template shows one. A new row of a
  table starts with a value no other row has.
- The editing surface shows a child without text by its name in the card ("Field at 3"), not as "[?]".
- `RovingFocus` takes SVG elements, and `within`: the element whose writing direction the arrow keys follow.
