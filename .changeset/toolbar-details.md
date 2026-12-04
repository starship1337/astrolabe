---
"@astl/editor": patch
---

The toolbar's details. The view switch that starts a row of the bar starts where that row's buttons do, no longer on the bar's border; after a group on its row it stays where it was. In a host's layout where the view switch, or undo with redo, is the first group after a run of formats, the switch's frame keeps even padding (it had a group's wider padding at its start), and undo with redo as the last group go to the end of their row, as they do elsewhere. On a phone, the shades at the ends of the scrolling row of formats start a pixel inside its edges: on a zoomed page (125%, 150%) a hairline of a shade showed at an edge with no more buttons that way.
