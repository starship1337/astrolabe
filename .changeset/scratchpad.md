---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/player': minor
---

`<astl-player scratchpad>`: a scratchpad for the student, one drawing board for the whole exercise, at hand on every page
as the reference sheets are.

- It opens beside the card and stays in view while the page scrolls, or over the whole window where the player has no
  room for both, as on a phone. What the student was reading stays where it was on the screen.
- What is on it is no answer: it is never checked nor handed in. It is in the snapshot (`Snapshot.scratchpad`), so
  `persist` and a host that stores snapshots keep it over a reload. "Start over" empties it, a step to take back.
- It works in a test and after the hand-in too.
- For hosts: the state `scratchpad` while it is open beside the card, to give the player more room, and the parts
  `scratchpad`, `scratchpad-title` and `scratchpad-button`. The buttons over the card stand in a row that stays at the top
  of the screen (`contents-bar`).
- Off by default, in a module of its own: a player without the attribute loads none of it.

The table of contents and the reference sheets keep their place while the player is hidden, in a tab panel say.
