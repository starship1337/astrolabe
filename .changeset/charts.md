---
"@astl/core": minor
"@astl/engine": minor
"@astl/tokens": minor
"@astl/player": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
"@astl/astrolabe": minor
---

Charts drawn from a table: `<astl-chart type>` holds one table, its data and its text alternative at once: the caption
is the title, the first row's header cells head the categories and the series, each further row is a category with a
value per series, read in the document's language (`2,5` in Polish). `bar` (upright, or across where the names do not
fit and with `orientation="horizontal"`), `line` (a marker shape per series, values below zero under a stronger zero
line), `pie` (slices from the top, a pattern each, shares in the legend) and `pictogram` (`icon` standing for `per`
units, the last one cut). The value axis comes from the data, 1, 2 or 5 times a power of ten (`chartScale`), or from
`min`, `max` and `step`; `unit` shows with its title; `values="none"` hides the numbers; `data` puts the table under
the chart, behind a "Show data" button or for assistive technology only; `variant="sketch"` draws it by hand and
hatches its bars, the labels in the page's face. A number gap in a value cell is the student's bar, point or row: an
outline with a question mark until they type, drawn from their number as they type, framed in its verdict after a
check; the answer never shapes the axis. Series take the palette's slots and a pattern or a marker each, so none
differs by colour alone. A screen reader hears a summary in the UI language and the table; the drawing is hidden from
it. New issues: `CHART_INVALID`, `CHART_TABLE_MISSING`, `CHART_VALUE_INVALID`, `CHART_TOO_MANY_SERIES`,
`CHART_RANGE_INVALID`, `CHART_VALUE_NEGATIVE`, `CHART_GAP_IN_PIE`, `CHART_GAP_HIDDEN` and the warning
`CHART_VALUE_OUT_OF_RANGE`. The number reader and the axis are core's subpaths `@astl/core/numbers` and
`@astl/core/chart`, shared by the engine and the player (the engine's `parseNumber`, `usesDecimalComma` and
`formatNumber` are core's now). The editor's Layout menu inserts each type (`insertChart` for a host's own menu), the
surface draws the chart above its table with the player's drawing, and the style form's "Chart" section
(`EditorStyles.chart`, `editChart`) changes its type, axis, numbers, table and look, keeping its data.
