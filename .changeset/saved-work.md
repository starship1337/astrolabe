---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/player': minor
---

`<astl-player persist>` brings back all of a student's work after a reload or a closed tab, and says so.

- The order they saw comes back too (options, cards, rows), also where the host starts an attempt with a new `seed` at
  every visit: `Snapshot.seed`, which `getSnapshot()` and `astl-snapshot` have now. Such an attempt goes on with the
  answers and has its checks to itself; after a hand-in it begins empty, and so does a test of what was an exercise.
- What was typed last is kept: a snapshot goes out as the page goes out of sight, not only 300 ms after a change.
- A line above the card says when the work was saved and offers "Start over" to the next student at a shared computer
  (part `saved`).
- Work nobody touched for 30 days goes. A full storage lets go of the oldest work of other exercises.
- Where the browser keeps nothing, a notice says so once there is work to lose (`astl-error` with the code `not_saved`).

"Start over" asks first where it would take a written or drawn answer or a scratchpad. A double press on "Hand in" no
longer answers the question about empty answers too, which handed a test in by accident. `scratchpad` and `page-nav` set
while a view loads apply to it.
