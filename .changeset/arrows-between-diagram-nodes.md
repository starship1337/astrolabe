---
"@astl/editor-tiptap": patch
---

The arrow keys go from a diagram's node to the next one on the editing surface, in reading order. At a node's end the
right arrow, and at a node's start the left arrow, put the caret in a gap between two nodes, where nothing could be
seen, and what the author typed next made a node of its own there, so writing over a starter's words node by node left
its words in place and added new nodes. Now, at a node's edge, the down arrow and the arrow the text runs to go to the
next node in reading order, the up arrow and the other one to the node before, wherever the layout draws them; past the
last node or before the first the caret leaves the diagram for the block beside it, or stands beside the diagram where
nothing else can take it. Within a node's lines the arrows move as in any text, and Enter still adds a node.
