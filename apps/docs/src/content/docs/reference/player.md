---
title: Player
description: The <astl-player> element - attributes, properties, methods, events with their detail types, states, error codes and parts.
---

`<astl-player>` mounts a view, attaches the component elements, renders the chrome (pages, actions, results) and
runs one attempt. It never holds answer logic: verdicts come from a [checker](/reference/contracts/).

Define it once with the elements you use (`astrolabe.js` and `astrolabe-player.js` do this for the built-ins):

```ts
import { definePlayer } from '@astl/player';
import { builtInElements } from '@astl/components/elements';

definePlayer({ elements: builtInElements }); // or only some, e.g. [gapElement]
```

| `definePlayer` option | Type and meaning |
|---|---|
| `elements` | `ElementEntry[]`: component elements. A registration (`{ manifest, element, messages }`) is defined under its manifest tag right away; a `LazyElement` (`{ tag, load }`) is imported the first time a view contains its tag, and a load that fails shows `load_failed` (the next view tries again). The built-ins are lazy. |
| `catalogs` | `MessageCatalog[]`: more or overriding messages, for example another UI locale |
| `styleTemplates` | `StyleTemplate[]`: named looks that `style-template` picks on `<astl-doc>`, a component or the player: [Looks](/guides/looks/) |
| `compileSource` | `SourceCompiler`: turns a light-DOM source into a view and a checker (HTML with answers); `astrolabe.js` registers one |
| `urlPolicy` | `UrlPolicy`: which links, pictures and `url` attributes of a view stay; the engine's policy, or the player removes what it kept. Default `isSafeUrl`; one policy per page, the last call that passes one sets it. An address stays only when the policy answers `true` ([URLs](/guides/security/#urls-links-and-pictures)) |
| `registry` | `CustomElementRegistry`: where the elements are defined. Default: the global `customElements` |

Calling it again is safe: a tag already defined by the same class, or a lazy element with the same `load`, is skipped; a tag taken by another class, another loader or the other kind of entry throws.

## What it plays

The player loads the first of these that it finds:

1. the `view` property (or `load({ view })`);
2. an `<astl-doc>` in its light DOM: a compiled view plays directly; a source (with author ids and answers) goes
   through `compileSource`, and without one the player shows `source_needs_compiler`;
3. the `src` attribute: fetched, checked against `integrity`, then played.

## Attributes

| Attribute | Values and meaning |
|---|---|
| `locale` | A BCP 47 tag: the UI locale (buttons, messages, announcements). Matched against the available catalogs, with English as the fallback. Default: the player's `lang`, else the browser languages. |
| `theme` | `light`, `dark`, `hc` or `auto`: the colour theme; `auto` (the default) follows `prefers-color-scheme`. Written to the player's `data-theme`. |
| `src` | A URL: a view to fetch when no view is given. |
| `integrity` | A lowercase hex SHA-256: the `viewHash` the fetched `src` must match; a mismatch (or an empty value) shows `integrity_mismatch`. |
| `endpoint` | A URL: the grading endpoint of this attempt (protocol 1). Creates an `httpChecker` when no `checker` is set. |
| `persist` | Boolean: keep the attempt in this browser and bring it back the next time the view loads here ([Work kept in the browser](#work-kept-in-the-browser)), and a book reader's pick of two pages or one (key `astl:book-view`). Off by default. |
| `style-template` | A registered template name: the default look where neither the view's `<astl-doc>` nor a component names one (property `styleTemplate`): [Looks](/guides/looks/#pick-a-look). |
| `field-look` | `box` or `line`: how the fields in running text look (property `fieldLook`). `box`, the default: a frame round each. `line`: a line under each, as in a notebook, with no frame and no fill (a gap, its letter boxes, a select, a drop); after a check the line takes the verdict's colour and edge, thicker (solid, dashed, dotted: readable without colour), and the focus ring is as ever. It sets the properties the built-in fields read, which a host may set itself, on the player or around it: `--astl-field-edge` (the top and sides, `0px` for none), `--astl-field-line` (the line under the field), `--astl-field-verdict-line` (that line after a check), `--astl-field-radius` and `--astl-field-fill`. A change applies at once. |
| `hint-position` | `row` or `top`: where a question's hint goes (property `hintPosition`). `row`, the default: in its [help row](#help-for-students), after its Check. `top`: with the question, a small round "?" in its line that takes no room of its own (see [Hints with the question](#hints-with-the-question)). A page's hint, and the hint of a question that floats or is placed, stays in its row. Another value is `row`. A change applies at once. |
| `page-nav` | `bar` or `contents`: how a view of several pages shows them (property `pageNav`). `bar`, the default: a counter and a numbered button per page above the card. `contents`: a [table of contents](#table-of-contents), beside the card on a wide player and in a drawer on a narrow one. Another value is `bar`. A change applies at once. A view's [reference sheets](#reference-sheets) show under either. |
| `book-view` | `auto`, `spread` or `single`: how a view of several pages shows ([two pages or one](#two-pages-or-one), property `bookView`). `auto`, the default: the reader picks two pages side by side or one while two have room, starting as the view's `kind` says. `spread`: two pages while each has room, and no choice. `single`: one page at a time at any width, and no choice. Another value is `auto`. A change applies at once. |
| `book-choice` | `spread` or `single`: the reader's view of a view of several pages under `book-view="auto"` (property `bookChoice`), which wins over its `kind`. The player sets it when the reader picks one, with `astl-book-view`; a host that kept the pick sets it for the next visit, and a host with its own switch sets it on every pick. Default: none, the `kind` decides (two pages for a book, one for an exercise). |
| `book-switch` | `header` or `none`: where the reader's switch between two pages and one shows (property `bookSwitch`). `header`, the default: above the card, while two pages fit. `none`: nowhere, for a host that shows its own ([two pages or one](#two-pages-or-one)). Another value is `header`. A change applies at once. |
| `page-keys` | `focus`, `page` or `none`: what the arrow keys do (property `pageKeys`). `focus`, the default: ← and → turn the pages (a spread at a time; mirrored right to left) while the focus is in the player, except in a control that uses them itself (a field, a list of options, a slider, a grid, a box that scrolls sideways) or with a modifier key. `page`: also while nothing on the page has the focus, for a host with one player. `none`: the keys do nothing. |
| `scratchpad` | Boolean: [scratchpads](#scratchpads) for the student, one drawing board for the whole exercise and one for each task that has its own, as the document says (property `scratchpad`). Off by default. Set `persist` with it, or store the snapshots yourself: else a reload empties them. A change applies at once. |

## Properties

| Property | Type and meaning |
|---|---|
| `view` | `string`: the view HTML to play. Setting it loads it. Default `''`. |
| `policy` | `AttemptPolicy`: which buttons and rules apply. Default `PRACTICE_POLICY`. Changing it reloads the view and keeps the answers. |
| `checker` | `Checker \| null`: grades checks and submits. Default `null`: an HTTP checker for `endpoint`, if set. |
| `fileStore` | `FileStore \| null`: where the files and the recordings go that students answer with ([Files from students](/guides/files/)). Default `null`: files are off, and a question that asks for one says so. Recordings are off until its `kinds` name `'audio'`. A change applies at once. |
| `snapshot` | `Snapshot \| null`: restored on load when its `viewHash` matches the view (or is `null`), in the order the student saw (`Snapshot.seed`), whatever the policy's `seed`. It wins over what `persist` kept. Default `null`. |
| `response` | `SubmitResponse \| null`: what handing these answers in brought, for a view whose answers were handed in before. It shows as after a hand-in; the answers come from `snapshot`. Set later, it takes the place of the result there is, at once ([Points from a teacher](#points-from-a-teacher)). It belongs to the view it was set for: another view plays without it. Default `null`. |
| `locale`, `theme`, `src`, `integrity`, `endpoint`, `persist`, `bookView`, `bookChoice`, `scratchpad` | The attributes above. |
| `state` (read only) | `AttemptState`: `loading`, `ready`, `active`, `checking`, `submitting`, `submitted`, `review` or `error`. |
| `viewHash` (read only) | `string \| null`: SHA-256 of the mounted view; `null` before mounting or without WebCrypto. |
| `page` (read only) | `number`: the 0-based index of the current page. |

## Methods

| Method | Meaning |
|---|---|
| `load(options): Promise<void>` | Plays a view: `options` is `{ view, policy?, checker?, snapshot?, response? }`, and omitted fields keep the current properties, so a page that shows one attempt after another gives each its `snapshot` and `response`, or `null`. Resolves when it is mounted (`astl-ready`); rejects with the error code when it cannot. |
| `check(id?): Promise<CheckResponse \| null>` | Practice: grades and shows verdicts. With `id`, a view page (its questions at once, then its help) or, under `checkScope: 'interaction'`, a view element (that interaction only, its verdict and help) or a [Check element](#checks-for-several-questions) (its questions at once, one check): none of them is an `astl-result`, but each counts as a check. Failures are shown and emitted as `astl-error`, never thrown. |
| `submit(): Promise<SubmitResponse \| null>` | Hands the answers in (final) and moves the focus to the result. Failures are shown and emitted, never thrown. |
| `goTo(index): boolean` | Goes to a page; `false` when not allowed (linear navigation, unknown page). |
| `next(): boolean`, `previous(): boolean` | One page forward or back. |
| `reset(): boolean` | Clears answers, results and the scratchpads and goes to the first page; not after a hand-in. |
| `getAnswers(): Answers` | The current answers, by slot id. |
| `setAnswers(answers): void` | Sets answers without change events (`''` clears). Only what the elements accept is kept. |
| `getScratchpads(slot?): Scratchpads` | What is on the [scratchpads](#scratchpads) of the tasks, by the place of a task in the view (`"0"` is the first): drawings, of the tasks that have something on theirs. With the id of a slot, only that of the task its question stands in. |
| `getSnapshot(): Snapshot \| null` | Everything needed to restore the attempt later: the answers, the page, what the elements keep, the `seed` of the order the student sees and, in `scratchpads` and `scratchpad`, what is on the [scratchpads](#scratchpads). |

## Events

All events bubble and are composed (they cross shadow roots). Names are in `PlayerEvent` of `@astl/core`.

| Event | Detail | When |
|---|---|---|
| `astl-ready` | `ReadyDetail`: `{ viewHash: string; pages: number; slots: number }` | the view is mounted and every element has rendered |
| `astl-change` | `ChangeDetail`: `{ answers: Answers }` (changed slots only, `''` = cleared; empty when no answer changed) | a student changed an answer, or something an element keeps beside its answers (sent by the element) |
| `astl-page` | `PageDetail`: `{ index: number; count: number; id: string }` | the page changed |
| `astl-state` | `StateDetail`: `{ state: AttemptState; previous: AttemptState }` | the attempt state changed |
| `astl-result` | `CheckResponse \| SubmitResponse` | a check or a hand-in finished; not for a `response` you set |
| `astl-snapshot` | `Snapshot` | there is progress worth saving: 300 ms after the last change, at once when the page goes out of sight or the student starts over |
| `astl-error` | `ErrorDetail`: `{ code: string; message: string }` | loading, checking or handing in failed, or the browser keeps nothing (`not_saved`); `message` is in the UI locale |
| `astl-book-view` | `BookViewDetail`: `{ view: 'spread' \| 'single' }` | the reader of a book picked two pages or one |

```ts
import { PlayerEvent, type Snapshot } from '@astl/core';

const player = document.querySelector('astl-player')!;
player.addEventListener(PlayerEvent.snapshot, (event) => {
  const snapshot = (event as CustomEvent<Snapshot>).detail;
  void fetch('/api/drafts/123', { method: 'PUT', body: JSON.stringify(snapshot) });
});
```

## Error codes

`astl-error` and the player's own notices use these codes; each has a message `error.<code>` in the `astl.player`
catalog.

| Code | Meaning |
|---|---|
| `invalid_request`, `unauthorized`, `check_not_allowed`, `checks_exhausted`, `not_found`, `method_not_allowed`, `attempt_closed`, `payload_too_large`, `internal_error` | a problem from the checker: the [grading protocol](/reference/protocol/#errors) codes |
| `no_checker` | there is nothing to grade with (no `checker`, no `endpoint`, no compiled source) |
| `load_failed` | `src` could not be fetched, or a lazy element the view uses did not load |
| `not_saved` | with `persist`, this browser keeps nothing: its storage is blocked, or full of other data ([Work kept in the browser](#work-kept-in-the-browser)) |
| `view_invalid` | the view is not one `<astl-doc>` |
| `integrity_mismatch` | the fetched view does not match `integrity` |
| `source_needs_compiler` | a source with answers is in the light DOM, but no `compileSource` is registered (use `astrolabe.js`) |
| `source_invalid` | the source does not compile; its errors are listed under the notice for the author |

## Behaviour by policy

| Policy | Buttons | Notes |
|---|---|---|
| `practice` | per question "Check" (its own verdict) and "Hint" (help fields), one "Check" for several questions where a Check element or a run of text has them; per page with `check` "Check this page"; "Show the model answer" under [an open question that has one](#comparing-an-open-answer); "Start over" once every question has a result, which asks first where it would take an answer for the teacher, one still being sent or not kept yet included, or a [scratchpad](#scratchpads). Under `checkScope: 'exercise'`: one "Check" at the foot for everything, and no check of one question | "x checks left" once at the foot when `maxChecks` is set, one count for the attempt; a Check is `aria-disabled` when no check is possible |
| `test` | "Hand in" | asks "Hand in anyway?" when answers are empty or a file is still being sent; shows what `reveal` allows |
| `review` | none | read only; with [`response`](#points-from-a-teacher), its result too |

## Checks in practice

Practice checks one question at a time (`checkScope: 'interaction'`, the default of `PRACTICE_POLICY`): every graded
question gets a row under it with its own "Check" (after its paragraph, for a field in a line of text; at the same
float and width, for a placed component), unless a [Check for several questions](#checks-for-several-questions) has
it, and there is no Check for everything at the foot. A question's check shows
its verdict on it alone, read out with its feedback text, and never brings the help of its page.

A page with `check` (["Check this page"](/reference/content-format/#help-for-students) in the editor) has "Check this
page" at its foot: one request for all its questions (`check(pageId)`), which gives each its verdict and then shows
the page's feedback and explanation. A page with help of its own but without `check` (a source written for 0.1) gets
the same button, as its help needs a check of the page.

Once every question has a result, from its own check or its page's, the foot shows the overall result, composed from
those checks with no request of its own, and "Start over"; a changed answer makes its question's result stale, and the
overall result goes until it is checked again. "x checks left" counts every check of the attempt, once at the foot.
The overall result is not an `astl-result`: neither is a check of one question or of one page. Under
`checkScope: 'exercise'` the foot has one "Check" for everything, as before 0.2, and that one is.

## Checks for several questions

Where practice checks one question at a time, a [Check element](/reference/content-format/#checks-for-several-questions)
has a row where it is with one "Check" (its `label`, or "Check" in the UI language, named with how many questions it
checks, "Check 3 questions"). Its questions have no Check of their own; their rows keep their hints, feedback and
"Why?". A press is one request for all of them (`CheckRequest.elements`), one check against `maxChecks`: each question
shows its verdict, the row says how they came out ("2 of 3 correct", which the button is described by), the live region
reads it out, and the focus stays on the button. A changed answer takes that away until the next check. `check(id)`
with the check's view id does the same.

The questions of a run of text that no Check element has share an automatic Check after the last of them, when there
are two or more, worked out as the player plays (three sentences with a gap each: one Check after the third). A
question alone keeps its own Check.

A check's row is `.astl-help[data-check]` (`data-check="auto"` for an automatic one), with the parts `help check`;
its summary has the part `check-summary`. In a test, and in practice that checks everything at once, Check elements do
not show and there are no automatic ones. The player takes from a response only the results of the check's questions:
a grader that does not know `elements` (before 0.3) grades the whole exercise, and the rest is left unshown.

## Help for students

A view that offers help (`hints`, `explanation` or `feedback` on an element, a page or a task's Check, see
[the content format](/reference/content-format/#help-for-students)) loads the player's help module with it, and so
does practice that checks one question at a time; other views never download it. The rows of the questions carry it,
a page's help sits at the page's foot, and a task's in the row of its own Check, at the task's end:

- **"Check"**: that question's check (above).
- **"Hint 1 of 2"**: asks the checker for the next hint (`Checker.hint`); the hint shows in a list and is read out. A
  hint that costs says so beside its button before it is asked for, in points where the view says them ("Costs 0.5
  points"; a view compiled before 0.2 says the share, "Costs 25% of the points"). Only in practice with `hints`.
- **The feedback box**: the text for the verdict, in a box coloured by it, after a check (or a revealing hand-in).
  It opens with the verdict's icon and word; under a block, which says its verdict in words right above, the word
  is left to screen readers and the icon stays on the first line of the text.
- **"Why?"**: a disclosure with the explanation, once the checker sent it.

A row goes in that order, a Check element's row and a page's too: "Check" first, then the hint and its cost, then the
feedback and "Why?" (a Check element's summary after its button); the DOM, and so the reading and tab order, is the
order shown. Every control and text has a part of its own, the controls in a flex row inside the row's flex column, so a
host orders, aligns, spaces or hides them in its own stylesheet ([Looks](/guides/looks/#help-rows)); `hint-position`
moves a question's hint to the question itself.

### Advice by score

The [advice by score](/reference/content-format/#advice-by-score) is a box with a star, "Advice" for screen readers, that
says what to do next. It is the same box in both places, and is read out with the result:

- **The whole document's** stands in the result card under the score: after the hand-in, after a check of everything,
  and in practice once every question has its result. Each check after that brings the advice for the new score.
- **A page's** stands in the page's row, after a check of the page or of everything, with how its questions came out
  beside the Check ("2 of 3 correct").

Changing an answer keeps it until the next check, as the result it goes with stays; "Start over" takes it away.

### Hints with the question

With `hint-position="top"` a question's hint goes with the question, and nothing takes room for it before a hint is
given:
- **A field in a line of text** (a gap, a select): a small round "?" after the field, in its line, at the end of its
  word when letters follow it (["Fields in a word"](#fields-in-a-word)); the next hint's cost, when it has one, after
  the "?". The "?" never goes on to the next line without its field, and the field is never wider than its line less
  the "?"'s room (`--astl-inline-line`, which inline components read: a field of your own should too). In a table's
  cell the field keeps its size and its "?" follows it, going on under it where the column has no room for it beside,
  and so do its verdict and its "i" after a check: neither a hint nor a check makes the column wider than the field
  itself, and the table scrolls only when its fields do not fit. A hint given shows in a box under the field's line:
  after its paragraph or heading, at the end of its list item, under the table for a field in a cell, after the boxes
  of the fields before it there.
- **A block question** (a choice, true or false, matching, ...): the "?" at the end of the question's first line (its
  prompt, or the line that says what to do), which keeps room for it while it shows (the question's `prompt` part,
  which every built-in has); a question of your own without that part gets its "?" at the end of a line above it. The
  hints given show in a box right above the question, the "?" staying on its first line; the first hint's cost, when
  it has one, shows above the question at its end, over the "?".
- **An explanation** goes with its question too, as its hints do: once a check brings it, a small round "i", named
  "Explanation (field 2)" ("Explanation for this question") for screen readers, opens it and closes it again; nothing
  takes room before that, and the question's row has no "Why?" of its own. A field's "i" stands after the field's word
  (after its verdict, and right after its "?") and opens the explanation under the field's line; the field keeps a
  room for its "i" as for its "?", so a field as wide as its line keeps both in it. A block question's "i" stands
  right after its "?" at the end of its first line (alone there when it has no hints), which keeps a room for each, and
  opens the explanation above the question, where its hints show.
- **A page's help**, and that of a question that floats or is placed, stays in its row, round there too: the hint's
  button after the Check, the same round button as the "?" ("Hint 1 of 2", the hints given under the row's controls),
  and after a check an "i" after it ("Explanation for this page") that opens the explanation under them. With
  `hint-position="row"` every hint is a text button and every explanation a "Why?" in its row.
- **A task's help** has one row with its Check: "Check the task", how its questions came out ("2 of 3 correct"), the
  hint's round button, and after a check of the task an "i" ("Explanation for this task"); the hints given, its
  feedback and its explanation under them. Its fields have no "?" or "i" of their own unless their own help gives them
  one. Where questions are not checked one at a time (a test, `checkScope: 'exercise'`) the row has no Check: it offers
  the hints, and the whole check or a revealing hand-in brings the rest.

The "?" asks for the first hint and opens it; after that it opens and closes the hints given, asking for nothing: the
next hint comes from a round button at the end of the last hint's note, the "?"'s look and icon, its cost before it
("Hint 2 of 2" its name and tooltip), so each hint is asked for, and its cost counted, once; it goes on into each new
note, and the focus with it goes to the hint given. The "i" opens and closes its explanation alike; both say so to
screen readers
(`aria-expanded`, and `aria-controls` once there is something to open). An open note has a "×" in its corner (the
hints' first note, the explanation), named "Close the hint" or "Close the explanation" for screen readers, 24 px and
taking presses on a square of `--astl-target-min` (44 px) around it; Escape closes the note too while the focus is in
it or on its "?" or "i". Either gives the focus back to that "?" or "i", and a closed note takes no room.

A hint and an explanation are one thing to see, told apart only by their icon, their label and when they show (a hint
when asked for, an explanation after a check): the "i" is the same button as the "?", the explanation shown the same
note as a hint given, framed alike, its label ("Explanation") where a hint's is ("Hint 1"). Whatever a host sets for one it
sets for the other: `hint-position` places both, `--astl-hint-size` sizes both, and the shared parts style both
(`help-button`, `help-icon`, `help-note`, `help-note-label`, below); each keeps its own parts beside them, and its own
icon: `--astl-hint-icon: bulb` draws a light bulb in place of the question mark, `--astl-why-icon: bubble` a speech
bubble in place of the "i".

A hint its author calls important (`importance="key"`) stands out: its note has the accent's edge and fill and a star
before its label, "Important hint 2"; the button that offers it is drawn in the accent, round or with words, and so is
the "?" that opens it once it was given. It is named, and read out when it comes, as "Important hint 2 of 2". Each has a
[part of its own](/guides/looks/#how-much-a-hint-matters).

The "?" is named "Hint 1 of 2" for screen readers; the box is a group named "Hints for this question" ("Hints for
field 2"; the row keeps "Help with this question"); in the DOM, and so in the reading and tab order, a field's "?"
comes right after the field and a block's box right before the block. When a hint given takes its button away (the
row's at the last hint, the next hint's in a note) the focus goes to that hint; the "?" keeps it.

Each round button says what it is in a tooltip (part `help-tip`) while a mouse is over it or the keyboard's focus is on
it, never on a touch: "Hint 1 of 2", "Hints" once one is given, "Hint 2 of 2", "Explanation", "Close the hint". It is
one element per player in the top layer (a popover), so no box clips it, a table's or a narrow card's included,
anchored to its button with CSS anchor positioning: above it, below where the window has no room above, inside the
window at its edge. It stays while the pointer goes on to it and goes with Escape, coming back once the pointer has
left that button (WCAG 1.4.13); screen readers never get it, as they have the button's name. The buttons carry their
words in `data-tip` and no `title`.

The "?" is 1.75rem round, `--astl-hint-size` on the player (or any element around it) sets
another size, never under 24 px (WCAG 2.5.8, for a target in a line of text); `--astl-hint-icon: bulb` draws a light
bulb in place of the question mark (read when the rows are drawn; so is `--astl-why-icon`). A block's "?", in no line of text, takes presses on
a square of `--astl-target-min` (44 px) around it, whatever its size; a field's takes them on itself, so it never
takes a press meant for a field on the line above or below. The parts below reach the rest ([Looks](/guides/looks/#help-rows)).

What the checker sends is cleaned like view content, in the element's language. Changing an answer clears its
feedback; "Start over" clears feedback and explanations (hints already given stay, as the checker counts them). Hints
are not restored from a snapshot: a reload asks the checker again, which continues where it was (`index`, `left`).

With `navigation: 'linear'` there is no "Back" button and the page progress is not clickable. With a `deadline` the
player shows the [time left](#time-left) and hands in when it runs out.

## Fields in a word

A field in running text is kept with what is glued to it: the letters and punctuation up to the spaces around it
("bia[ł]e.", "o[ł]ówek"), letters in formatting too (a bold or coloured letter), other fields among them, and
its "?". A line never breaks between a field and its letters, before its "?" or before a full stop after it; a word
wider than its whole line still breaks between its letters, as a long word does, never right next to a field, so the
player never scrolls sideways. Where letters follow a field, its verdict and correct answer show at the end of the
word ("bia[ł]e ✓"), never inside it, its "?" after them; punctuation that closes the word stays right after its
letters or the field, and the verdict and "?" come after it, as a footnote's mark does ("wielbłą[d]. ✓ ?",
"(o[ł]ówek), ✓"), while opening punctuation stays before; screen readers still get them on the field. Two fields of
one word ("k[o]t[e]k") have their "?" side by side after it; they part only where the word is wider than its whole
line with them, the later "?" then going on to the next line. Only the
mounted copy changes (spans the player adds around each such word): the view, the answers and an editor's source stay
as they are, so an author writes "bia<astl-gap …></astl-gap>e" with no spaces and nothing around the word.

A box that an author's `style` draws in the line stays one box wherever a field stands in it, and the field's verdict
and "?" stay in it: a speech bubble (`display: inline-block`), a label (a padding, a border). What is glued to a label
from outside, as a full stop after it, stays with it; a bubble has lines of its own, so what follows it may start the
next line, as after a picture. A bubble with no width is as wide as its words and its fields at their whole size, and
goes on to another line only where its own line has no room for them.

A field of your own takes part when its manifest says `display: 'inline'`; to show its verdict at the end of its word
too, give it a `wordEnd` property: the player sets it, where letters follow the field, to an empty span after the
word's last letter, to draw in (the built-in fields draw in a shadow root of it, in their own styles).

## Words tied by a no-break space

A no-break space (`&nbsp;`) keeps a short word with the next one ("z&nbsp;kapturem") and a sign with its numbers
("43&nbsp;·&nbsp;11"): no line breaks between them while the two fit one line together. Where they do not, in a narrow
card or a match on a phone, the space gives way before a word breaks: the next word goes to the next line whole. The
groups of a number ("2&nbsp;000") part only where the number is wider than its line, and a word wider than its line
breaks as any long word does. Beside a picture (`<img …>&nbsp;headphones`) a line may always end, no-break space or not:
where the word goes to the next line, it starts at the line's edge and has the whole line.

The player measures it in the box the text stands in, again at each new width and when a font arrives late. Only the
mounted copy changes (an ordinary space stands where the no-break one gave way): the view and an editor's source keep
theirs. A word tied to a field is part of the field's word ([above](#fields-in-a-word)), and a table's column is never
narrower than its tied words.

## Untitled pages

A page with a `label` shows it as its heading. A page without one, in a view of several pages, gets a generated
heading, "Page 2" in the UI language, which is visually hidden: it is still an `<h2>` in the accessibility tree, and the
focus goes to it when the page changes, but nothing is drawn, so a lesson of untitled pages is not a stack of "Page n"
headings. A view of one page without a label has no generated heading; the canvas takes the focus.

## Two pages or one

Any view of more than one page can show two pages side by side, a spread (1-2, 3-4, ...; an odd last page alone),
with a line between them. Its `<astl-doc kind>` only sets the view a reader starts in: a book (`kind="book"`) starts
with two pages, an exercise (the default) with one. A spread shows when each of its pages gets at least 37.5rem (in
the page's root font size), after the player's padding, the card's padding and border and the spine: its canvas grows
to two pages of an exercise, each page at most as wide as an exercise's, so the card stops at 1518px. At 100% text
that takes a player of 1334px. With a [table of contents](#table-of-contents) beside the card, a spread that fits only
without it folds the contents into their drawer (the button with the counter above the card), and they come back
beside the card when the reader picks one page or the player has room for both (1678px with the default contents).
"Next" and "Back" move a spread, both pages are current in the progress, the counter says "Pages 1-2 of 5", and the
focus goes to the heading of the page it turned to (the spread's first for "Next" and "Back"). The new spread slides in
(240 ms), not under `prefers-reduced-motion: reduce` or `forced-colors: active`. Narrower, or with one page, it plays
one page at a time; a resize switches between the two and keeps the page.

While a spread fits and `book-view` is `auto`, the end of the header above the card holds the reader's switch, a
group named "Page layout" with two toggle buttons, "Two pages" and "One page", the current one pressed
(`aria-pressed`). A pick keeps the page and the focus, sets `book-choice` and sends `astl-book-view`; with `persist`
the player also keeps it in `localStorage` (key `astl:book-view`, one for every view of several pages) and starts the
next one with it. The reader's pick wins over the kind: a book starts with one page for a reader who picked one, an
exercise with two for a reader who picked two. A host that keeps the pick itself listens to the event and sets
`book-choice` on the next visit. `book-view` `spread` or `single` fixes the view for the reader, and the player offers
no switch: `single` keeps a host's views on one page. While two pages show, the player has the custom state `spread`
(`astl-player:state(spread)` in a host's CSS), so a host can lay its own parts out around the view, such as a title
as wide as the spread or as wide as one page. A host that wants the switch in its own toolbar sets `book-switch="none"`:
the player draws none, has the custom state `spread-fits` while the reader may pick (two pages fit and `book-view` is
`auto`), and follows `book-choice`, which the host's switch sets; with `book-switch="none"` the header above the card is
gone when nothing else is in it, so the card starts level with the table of contents. Policies, checks, scores,
snapshots and the other events are the same for every kind and view.

The arrow keys turn the pages too (`page-keys`): → is "Next" and ← is "Back" (the other way round right to left), a
spread at a time, with the same rules (no way back under linear navigation) and the same focus on the new page's
heading.

## Table of contents

With `page-nav="contents"`, a view of several pages shows a table of contents in place of the counter and the numbered
buttons, one row per page:
- its number, and its title: the page's `label`, else "Page 2" in the UI language;
- what the page holds, as an icon or two: practice where it has something to answer (an element with slots: a graded
  component, a long answer, a drawing board, a photo), theory where it has nothing to answer (text, pictures, media, flash
  cards), both where it has something to answer and a block of text of its own (an ungraded element that wraps rich
  text, such as a callout);
- on a page with something to answer, a ring around the number that fills as it is answered: how much, never whether
  right.

The current page is marked (`aria-current="step"`; both pages of a spread), and so is it for a screen reader, which
reads each row as its number, title, kind and how much is answered ("3 Practice 1, practice, partly answered"). A row
goes to its page and moves the focus to the page's heading; under linear navigation the rows only show.

At 50rem wide and over (in the page's root font size), the list sits in a column of its own at the start of the card,
20rem wide, and stays in view while the page scrolls. Taller than the screen, it scrolls by itself, and to the current
page's row at each page. A book's spread keeps the rest of the width for its two pages, or shows one page at a time when
they do not fit. Narrower, the top of the player shows a button, "Contents" with the counter, which opens the list in a
drawer from the start edge: a modal dialog over the dimmed page, 80% of the screen and at most 24rem wide, that slides
in (not under `prefers-reduced-motion: reduce`). Picking a page closes it and moves the focus to the page's heading;
Escape, a click beside it or its close button close it and give the focus back to the button. A view of one page shows
neither.

Set the column's width with `--astl-contents-size` and the drawer's with `--astl-contents-drawer-size` (`100%` covers
the screen) on the player; the rows, the button and the drawer have [parts](#parts). The list loads as a module of its
own, with the players that show it; without it (a chunk that fails to load), the pages show in the bar.

## Reference sheets

A view with [reference sheets](/reference/content-format/#reference-sheets) (formulas, a periodic table, a rule of
grammar) keeps them at hand on every page: the student opens one without leaving the page they are on, and it stays open
while they answer. [A live example](/examples/reference-sheets/).

- **With `page-nav="contents"`** the panel of the [table of contents](#table-of-contents) has two tabs, "Contents" and
  "Reference". The second lists the sheets; one opens in the list's place, under its title, and "List" goes back. A
  single sheet shows at once, with no list. Beside the card the sheet scrolls by itself, so a question and its rule are
  on the screen together. In a narrower player each tab has a button above the card, which stays at the top of the screen
  while the page scrolls and opens the drawer on its tab. A view of one page shows the sheets alone, in the same places.
- **With `page-nav="bar"`** a "Reference" button above the card opens them in the drawer, at any width.
- **"Enlarge"** shows the open sheet in a dialog as wide as the window, at most 70rem, in the size of the exercise's
  text: a periodic table fits there whole. On a phone the open sheet takes the whole screen instead, without this button.
  What is still too wide, a table say, scrolls in a box of its own.
- **Under every policy**, a test too, from the start to the review after the hand-in. A sheet is no page: opening one
  turns no page, counts as no answer, and tells the host nothing.
- **The keyboard:** the arrow keys move between the tabs, and turn no pages while the focus is in the panel
  (`page-keys`). The focus goes to a sheet's title when it opens and back to its row when it closes; Escape closes the
  dialog and the drawer and gives the focus back to the button that opened them.
- The panel keeps its tab, the open sheet and how far each sheet is scrolled until another view loads. A sheet that
  plays a recording plays on while it moves to the dialog, where the browser can move it whole (`moveBefore`).

Sheets take the look of the exercise: its fonts, colours, paper and named styles, in the size of the UI's text in the
panel. The sizes of the column and of the drawer's list are the table of contents' (`--astl-contents-size`,
`--astl-contents-drawer-size`); an open sheet widens the drawer to 40rem. The sheets load as a module of their own, with
the views that have any; without it (a chunk that fails to load), the exercise plays without them.

## Time left

In a policy with a `deadline` the player counts down to it, in hours, minutes and seconds ("2:41:07") and under an hour
in minutes and seconds ("4:58"). The clock stays on the screen while the page scrolls:

- **beside the card**, at the head of the panel of the [table of contents](#table-of-contents) or of the
  [reference sheets](#reference-sheets), over all that scrolls in it;
- **in a narrower player**, over the buttons above the card, in the bar that stays at the top of the screen;
- **in a view without them**, in a bar of its own above the card.

What takes the focus under the clock scrolls out from under it. In large text on a small screen the words "Time left"
give way to the number, and stay its name for screen readers.

The last five minutes are in the colours of a warning (`--astl-warning` on `--astl-warning-soft`), with an edge in high
contrast and forced colours; 5 and 1 minutes left are announced. At zero the player hands in what is there, and the
result begins with "Time is up. Your answers have been handed in."; so does a view that opens after its deadline. A
review and a test handed in show no clock.

`deadline` is a moment, not a length. A test that takes 45 minutes from when a student starts it gets one then, and keeps
it with the attempt, so that a reload goes on counting instead of starting again:

```js
player.policy = { ...TEST_POLICY, deadline: new Date(Date.now() + 45 * 60_000).toISOString() };
```

The clock is a display: where the time has to hold, [the server enforces it](/guides/security/). It is the
[part](#parts) `timer`, and loads as a module of its own, with the policies that have a deadline; without it (a chunk that
fails to load) the time stands in the header above the card, and scrolls away with it.

## Margin notes

A [margin note](/reference/content-format/#margin-notes) stands beside what it is about where the player has the room, and
in the text where it has not.

- **With room**, a player of 1012px and over at 100% text, the card grows by a margin at the end of the text (on the left
  in a language read from the right), up to 1164px. A note stands in it with its first line level with the first line of what it is about, and
  an arrow runs from the note to that. A note about nothing in particular (no `for`) is level with the block before it,
  without an arrow. Notes that would meet move down, and the page grows to hold the last one.
- **The text stays as wide as ever**, at most as wide as without notes, and the card has its width on every page of the
  view, so nothing moves as the pages turn: a page without a note has its text in the middle. An exercise with no margin
  note looks as it always did.
- **In the text**, right after what it is about, a note stands on a narrower player, with two pages side by side, beside
  an open scratchpad and on paper; so does, at any width, one in a column that has another column after it, or in steps in
  a row. Beside a [table of contents](#table-of-contents) the margin needs a player of 1356px, with the default contents.
- **An arrow crosses nothing**: where a picture, a question or other words stand between a note and what it is about, it
  is not drawn. The note keeps its place, and screen readers have the tie in any case (`aria-details`).
- The place is worked out again whenever the page changes size or a font arrives late, through the CSSOM, which a strict
  Content Security Policy allows.

While the card has the margin the player has the custom state `margin-notes`, so a host can lay out what is around the
player, such as a title as wide as the card:

```css
.title {
  max-inline-size: 760px;
}
.exercise:has(> astl-player:state(margin-notes)) .title {
  max-inline-size: 1164px;
}
```

A host that keeps the player in a column narrower than 1012px has the notes in the text. Notes load as a module of their
own, with the views that have them; without it (a chunk that fails to load) they are blocks of the text too, with no
heading.

## Scratchpads

With the `scratchpad` attribute students have [drawing boards](/reference/drawings/#the-board) of their own to work
things out on, as on the sheet of paper beside a book. The document says which
([`scratchpad`](/reference/content-format/#scratchpads)): one for the whole exercise, one for a task, or both.
[A live example](/examples/scratchpad/).

- **Beside the card** in a player with room for both, from 972 px at 100% text: a panel as tall as the screen, which
  stays in view while the page scrolls. The contents go into their drawer and a spread of two pages shows one of them
  alone for that time, and what the student was reading stays where it was on the screen. "Full window" on the board
  makes the most of the room.
- **Over the whole window** in a narrower player, a phone say, as a drawing board opens there.
- **All the tools of the board.** A formula typed for axes draws its graph, unless the document leaves that to the
  student (`scratchpad-graphs="off"`).
- **It is no answer.** No check has it and it gives no points, and it is in neither `getAnswers()` nor `astl-change`.
- **In the snapshot** it is a string like [a drawing's answer](/reference/drawings/#the-answer) of up to 100,000
  characters. `persist` keeps it over a reload, and a host that stores snapshots stores it with them, or leaves its
  field out. "Start over" empties it, which "Undo" on the board takes back.

### One for the whole exercise

It is at hand on every page, unless the document leaves it out (`scratchpad="off"`). Its button, "Scratchpad", stands at
the foot of the [table of contents](#table-of-contents) beside the card, else in the row of buttons above the card,
after those of the contents and of the [reference sheets](#reference-sheets): under either `page-nav`, and with a view
of one page too. The row stays at the top of the screen while the page scrolls. This one is for the student alone, and
says so ("Not graded" in a test): it is in the snapshot (`Snapshot.scratchpad`) and in no request, and they go on with
it after the hand-in.

### One for a task

A [task](/reference/content-format/#tasks) with `scratchpad` has one of its own, whether there is one for the whole
exercise or not.

- **Its button** stands at the foot of the task, in one row with the task's Check, or with that of its only question.
  Once there is something on the scratchpad, the button is a small picture of it. The button of another task turns the
  panel beside the card to its scratchpad; with another page the panel closes.
- **What the task says** stands above the sheet over the whole window, with its pictures, "…" in the place of a field;
  "Question" hides it for more room.
- **It is handed in.** A submit has what is on the scratchpads beside the answers
  ([`scratchpads`](/reference/protocol/#bodies)), for a teacher who wants to see how a student got there, and
  `getScratchpads()` has it before. A task with something on its scratchpad does not count as empty when the student
  hands in, and an open question in it can be [compared with its model answer](#comparing-an-open-answer).
- **After the hand-in** it stands under its task as "Your scratchpad", large, with nothing to change on it, and so in a
  review.
- **In the snapshot** they are `scratchpads`, by the place of their task among the tasks of the view (`"0"` is the
  first).

A snapshot may hold a scratchpad that the document does not give: from before 0.38, say, when every numbered task had
its own. With something on it, it stays at hand beside the others, a task's handed in as ever, until "Start over".

### Loading, and room for one

The scratchpads load as a module of their own, and the board the first time one opens. When the module fails to load,
the exercise plays without them. When the board does, a message under the button says so and another press tries again;
some browsers need a reload of the page for that.

While one is open beside the card the player has the custom state `scratchpad`, already as it measures its room. So a
host that keeps the player in a column gives it more there, and the scratchpad opens beside the card on a wide screen.
The two take up to 1576px with the player's own space around them, which a host may change (`part="player"`):

```css
.exercise {
  max-inline-size: 50rem;
}
.exercise:has(> astl-player:state(scratchpad)) {
  max-inline-size: 1576px;
}
```

## Drawing boards

[`<astl-drawing>`](/reference/components/astl-drawing/) asks for an answer drawn and worked out on
[a board](/reference/drawings/#the-board), which takes the room its column gives it:

- **560 px and over:** the board is on the page. Its tools stay at the top of the screen while a high sheet scrolls,
  under the player's own bar where one stays there too, and "Full window" opens it over the whole window.
- **Less, as on a phone:** the page shows the drawing and a button, "Open the board" ("Continue on the board" once
  there is a drawing). A finger that scrolls the page never draws. In the window it opens, the tools stand at the bottom
  under the thumb, two fingers move the sheet and zoom, and the board keeps above a keyboard on the screen. A phone on
  its side has the board on the page, and the same window.

The whole window is a modal dialog of the player's own, not the browser's full screen: it works in a frame, and
"Done" or Escape leads back to the page. That Escape stays in the player, so a dialog of yours around it stays open. The
question stays at hand in the window.

A drawing is an answer like any other. `getAnswers()`, `astl-change`, snapshots (`persist`) and the hand-in carry it as
a string of up to 100,000 characters, so a host that stores answers needs room for that. It is never checked and earns
no points: after a hand-in the result says that it goes to the teacher, and the board only shows it. The arrow keys move
the cursor of a board and turn no page (`page-keys`) while the focus is in it.

## Comparing an open answer

No program grades an answer in a student's own words or a drawing. So its question can hold a
[rubric](/reference/content-format/#rubrics-for-open-answers), a model answer and what the points are for, and once
students have answered they go through their own work with it. [A live example](/examples/open-answers/).

- **In practice** the question has a button under it, "Show the model answer" ("Check what you have" where there
  are criteria alone). Until there is an answer it waits, and says why beside it ("Write your answer first."). The first
  press is the question's own check, one of `maxChecks`; from then on the button hides and shows what came. A page's own
  Check brings the rubrics of its questions too, open under each one that has an answer; with `checkScope: 'exercise'` the
  buttons come only with such a check, or with the one of everything.
- **After a hand-in** there is no button: what the policy reveals shows at once. Under a question left empty that is the
  model answer alone.
- **The model answer** comes right under the student's own and looks as an answer does: a text with its lists and
  formulas, a drawing as high as what is on it, with "Full window".
- **The criteria** are checkboxes, "Compare it with yours. What do you have?". The line under them says what is missing
  ("Missing: “Gives the unit in the result”.") and is read out after each tick.
- **Nothing is graded by it.** The ticks show no points, change no result and go nowhere. The snapshot has them
  (`Snapshot.ui`, under `astl:rubrics`), so `persist` keeps them over a reload. What the checker sent is not in it: the
  button asks again. "Start over" clears the ticks.

When a rubric comes is the policy's to say, [`AttemptPolicy.rubrics`](/reference/protocol/#rubrics-of-open-answers): with a
check in practice, unless you set `submit` or `never`; in a test at the hand-in when it reveals the answers, or when you
set `submit`. It loads as a module of its own, with the views that have any. Without it (a chunk that fails to load) the
exercise plays as if there were none.

### Your own element under a question

A question with a rubric has a place for an element of your page, after what the student compares: a teacher's comment, or
a button that asks [a model](/guides/grading-with-a-model/#in-the-exercise) what is missing. Make it a child of the player
with the slot `open-` and the id of the answer, one of `metadata.open` and a key of `getAnswers()`:

```js
const comment = document.createElement('p');
comment.slot = `open-${metadata.open[0]}`;
comment.textContent = 'Read your last step again.';
document.querySelector('astl-player').append(comment);
```

- **It stays your page's.** Your stylesheet draws it, in the font and the colour of the text around it. The keyboard and
  screen readers come to it where it shows.
- **It shows from the start**, in a test too, before and after the hand-in. Add it when it has something to say. While
  there is none, the place takes no room.
- **The place comes with the rubric.** A question without a rubric has none, and under a policy that never shows rubrics
  no question has one.

## Points from a teacher

Where a teacher gives points for the open answers, set the policy's
[`teacherPoints`](/reference/protocol/#points-from-a-teacher). After the hand-in the result then says how many points
wait ("2 points wait for your teacher."), beside the score of the rest, and a line under each such answer says what it
is worth. Once your server has [graded the answers again](/reference/server/#points-a-teacher-gives), give the player
the response:

```js
player.response = await (await fetch('/attempts/123/result')).json();
```

- **The points given** are in the score then, with a line of their own ("From your teacher: 1 of 2 points"), and the
  line under the answer says how many of them are its own. On a page that is open, screen readers hear the new result,
  and the focus stays where it is.
- **When the student comes back later**, set `response` with the view, its policy and the `snapshot` with the answers.
  The view opens handed in, or in `review`, with its verdicts and its result. Nothing is asked of the checker.
- **It is no verdict.** The lines have icons of their own, no colour, edge or word of right and wrong. An answer that
  waits is not a wrong one.
- **Without it** (its module comes with the first result that has such points, and a chunk can fail to load) the result
  says that the answers go to the teacher, as for any open answer.

## Work kept in the browser

With `persist` the player keeps the attempt in this browser (`localStorage`), so a reload or a closed tab costs the
student nothing. When the same view loads here again, they are where they were: the answers, the drawings, the page, the
[scratchpads](#scratchpads), and the options, cards and rows in the order they saw. What was typed last is kept too: the
player saves as the page goes out of sight. Nothing is sent anywhere.

- **A line above the card** says when the work was saved and offers "Start over", for the next student at a shared
  computer. It asks first. The line goes with the first page turned after a change and with a hand-in, so it never moves
  a question while the student works on it.
- **A new attempt at every visit.** What is kept says which attempt it comes from, by the `seed` of its policy. Under
  another seed it is a new attempt: it goes on with the answers, in the order the student saw, with its checks to itself,
  and begins empty when the one before it was handed in. Under the same seed, or none, it is the same attempt, and one
  that was handed in stays so.
- **A test after an exercise.** A test begins empty where the same view was played in practice, whose answers the
  student could check. What comes back follows the policy the view loads with, so set the attempt's `policy` before the
  view.
- **How long.** There is one entry per view (key `astl:snapshot:<viewHash>`), so a changed exercise begins empty. Work
  that nobody touched for 30 days goes as the next view loads. When the storage is full, the work of other exercises
  goes, the oldest first. The same exercise in two tabs shares one entry: the last change stays.
- **An attached file** is not in it, only its address, its name and its size. The file is where your
  [store](/guides/files/) keeps it, which may be this browser too.
- **Where the browser keeps nothing**, as with blocked storage, a notice says so once there is work to lose, with an
  `astl-error` of the code `not_saved`. It goes when the browser keeps the work again.

Set while the student works, `persist` keeps what is there from then on; it brings nothing back until a view loads. To
keep the work in your own storage instead, listen to `astl-snapshot` and set `snapshot`; what a shared computer keeps is
in the [security checklist](/guides/security/#attempts).

## Narrow players

The player sizes its spacing from its own width, in the page's root font size, so it follows larger text, by zoom or
by font size:
- At 18rem and under, the space around its card is 0.5rem (1rem otherwise) and the card's sides 0.75rem (1.5rem
  otherwise); the card keeps 1.5rem above and below.
- At 12rem and under, the card reaches the player's sides and keeps 0.25rem inside them.

A 390 px phone at 100% text, a player of about 20rem, keeps the full spacing; with 200% text the same phone takes the
second step. The player measures its width rather than being a size container, so in any layout it takes the width it
would have anyway: a block, a flex or grid item, an inline-block. In a box that sizes to its content, a player that
narrow because its content is narrow takes the smaller spacing too. A resize applies a frame later.

## Parts

`player`, `header`, `canvas`, `result`, `footer`, `problem-details`, `help` on each row of help, `help check` on the row
of a check for several questions and `check-summary` on what it says after a check; in a row, `help-actions` (its
controls), `check-button`, `hint-offer` (the next hint's button with its cost), `hint-button`, `hint-icon` (the "?" or
the bulb in it, with the question), `hint-cost`, `hints` (the hints given), `hint` (each of them), `hint-label` (its
"Hint 1"), and for a hint its author calls [important](/reference/content-format/#help-for-students), beside those,
`hint-button-key` (the button that offers it, or opens the hints it is one of), `hint-key` (the hint given),
`hint-label-key` (its "Important hint 2") and `hint-star` (the star before the words); `help-feedback`, `help-why` and `help-problem`; with the question, `why-offer`, `why-button` and
`why-icon` (a question's "i") and `why` with `why-label` (its explanation opened); `help-top`, a question's box of
hints with it (`hint-position="top"`); `hint-close` and `why-close`, the "×" of an open note with the question;
`help-tip`, the tooltip of a round button; shared by a hint and an explanation, beside their own: `help-button` (the
"?", the "i" and a row's hint button), `help-icon` (their icons), `help-offer` (a question's "?" with its cost, and its
"i"), `help-note` (a hint given, an explanation shown, the row's "Why?"), `help-note-label` (their labels) and
`help-close` (the "×"); `advice`, the box of [advice by score](#advice-by-score) in a page's row and in the result, and
`advice-icon` (its star); with `page-nav="contents"`, `contents` (the list beside the card), `contents-title`,
`contents-item` (each row), `contents-button` (the button that opens the drawer) and `contents-drawer` (the drawer);
in a view with [reference sheets](#reference-sheets), those too, whatever the `page-nav`, and `contents-bar` (the row of
buttons above the card), `contents-tab` (each tab), `reference-button` (with `contents-button`: "Reference"),
`reference-title` (the open sheet's), `reference-sheet` (the sheet, which scrolls) and `reference-dialog` ("Enlarge");
under [an open question with a rubric](#comparing-an-open-answer), `rubric` (all of it), `rubric-actions` (its button's
row), `rubric-button`, `rubric-reason` (why the button waits), `rubric-box` (what came), `rubric-title` (its titles),
`model-answer`, `criteria` (the group), `criterion` (each of them, with its checkbox) and `rubric-missing` (the line under
them); under an open answer with [points from a teacher](#points-from-a-teacher), `teacher-points` (the line that says
so) with `teacher-points-waiting` or `teacher-points-given`; with [`scratchpad`](#scratchpads), `scratchpad` (the panel
beside the card), `scratchpad-title`,
`scratchpad-button` (with `contents-button`) and `contents-bar` too, and in a task that has its own `task-scratchpad`
(what stands at its foot), `task-scratchpad-button` and `task-scratchpad-title` ("Your scratchpad", after a hand-in);
with a `deadline`, `timer` (the [time left](#time-left)) and `contents-bar` around it above the card;
with [`persist`](#work-kept-in-the-browser), `saved` (the line about what came back); in a book,
`book-views` (the reader's switch between two pages and one). See [Looks](/guides/looks/#parts).

## Element contract

Component elements talk to the player only through `PlayerElementApi` (`@astl/core`): `slotIds`,
`getAnswers()`, `setAnswers()`, `feedback`, `solution`, `disabled`, `units()` and `attach(context)`; an element graded
in parts also lists its `groupIds` and gets their verdicts in `feedback.groups`, and one whose slots count together as
items (the rows of a grid with several ticks) gets the items' in `feedback.items`. An open answer's element shows a
[model answer](#comparing-an-open-answer) where its context has a `model`, and with `openWindow()` a host opens it over the
whole window, as an editor does for an author to make one. One that takes [files](/guides/files/) finds the page's place
for them in its context (`PlayerContext.fileStore`), and says with `pending` that one is still on its way, or a recording
not kept yet. The base classes
`AstlElement` and `SingleSlotElement` in `@astl/player` implement most of it; see
[Write your own component](/guides/custom-component/) and the [API reference](/reference/api/astl/player/).
