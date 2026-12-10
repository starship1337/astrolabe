---
"@astl/core": minor
"@astl/engine": minor
"@astl/tokens": minor
"@astl/player": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

Diagrams and mind maps: `<astl-diagram shape>` draws boxes (`<astl-node>`) joined by arrows or lines, laid out by the
player from its shape, never from coordinates: `chain`, `cycle`, `tree`, `tchart` (two columns under two heads),
`radial` and `mindmap` (a tree round a centre, tapering branches on both sides, the words on them). A node's `parent`
hangs it on another in a tree, a T-chart and a map; a node holds what a table's data cell holds, so its gaps, selects,
words from a bank and long answers grade as on the page. `palette` colours a node (a map's main branches take the next
slots), `variant="sketch"` draws it all by hand with a wobble from the diagram's `id` (a keyed `seed` in the view),
with no background of its own. Where a shape does not fit, it takes its narrow form: a column, an outline, columns one
under the other; it is laid out again when its width, a node or the page's faces change. A screen reader hears a list
named by its shape, each node with how it hangs on the others; the view holds the nodes in reading order with their
`level`s, never an id or a parent. New issues: `DIAGRAM_INVALID`, `DIAGRAM_TOO_FEW_NODES`, `DIAGRAM_TOO_MANY_NODES`,
`DIAGRAM_PARENT_UNKNOWN`, `DIAGRAM_PARENT_LOOP`, `DIAGRAM_TOO_DEEP`, `DIAGRAM_TCHART_INVALID` and the warning
`DIAGRAM_NODE_LONG`. The editor draws diagrams on its surface with the player's own layout (`@astl/player/diagram`),
the author writing in the nodes: Enter adds a node, Tab hangs it on the node before it and Shift+Tab lifts it, Backspace
in an empty one takes it away; the Layout menu inserts each shape (`insertDiagram` for a host's own menu), and the
style form's "Diagram" section (`EditorStyles.diagram`, `editDiagram`) changes its shape, look and a node's colour and
adds, hangs, lifts and removes nodes.
