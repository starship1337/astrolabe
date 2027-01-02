---
title: Concepts
description: Source, view, key and metadata; slots and scoring; policies; pages; UI locale and content language; opaque ids.
---

Astrolabe has a small model. Once you know these terms, every guide and reference page uses them the same way.

## Source, view, key and metadata

Authors (people, editors or language models) write the **source**: HTML in the
[content format](/reference/content-format/), with the answers in it.

```html
<astl-doc lang="en">
  <p>An elephant is <astl-gap id="g1" answer="grey"><astl-alt>gray</astl-alt></astl-gap>.</p>
</astl-doc>
```

`engine.compile(source, { salt })` turns it into three artefacts:

| Artefact | Who sees it | What it is |
|---|---|---|
| **View** | students (public) | HTML without answers: private attributes and children removed, ids replaced by opaque ids. Its SHA-256 is the `viewHash`, so it can be cached forever under `/v/{viewHash}.html`. |
| **Answer key** | whoever grades (private) | JSON: one entry per slot with its kind and key, the scoring groups, the pages and the `viewHash` it belongs to. |
| **Metadata** | hosts and catalogues (public) | Pages, slot and group counts, the open slots (answers for the teacher), maximum score, element counts, words of text. |

Compiling the same source with the same secret and salt gives a byte-identical view and the same `viewHash`. Keys are
immutable once published: the comparison rules are stored inside each key, so it grades the same way forever.

## Slots and scoring

A **slot** is one answer. A gap has one slot; a closed question with one answer has one `choice` slot; a
question with several answers has one `flag` slot per option. Answers are strings keyed by slot id:

| Slot kind | Answer |
|---|---|
| `text`, `number` | what the student typed |
| `choice` | the opaque id of the picked option |
| `flag` | `"true"` when selected, absent otherwise |
| `mark` | the opaque id of the colour a word is marked in or an area of a picture is painted in, absent for one left alone |
| `count` | the numbers of the parts of a shape painted in a colour (`1 2 5`): any of them, as many as the key says; absent for a colour not used |
| `letter` | one letter of a crossword square, compared in capitals of the content language |
| `fraction` | a fraction or a mixed number, equal in value to an accepted one, or with the same numbers |
| `math` | a formula (LaTeX of the students' notation, maths or chemistry), compared in one normal form |
| `open` | what the student wrote: stored with the attempt for the teacher, never graded |
| `writing` | what the student wrote with bold, lists, formulas and drawings ([its format](/reference/formatted-answers/)): stored for the teacher the same way |
| `drawing` | what the student drew ([its format](/reference/drawings/#the-answer)): stored for the teacher the same way |
| `file` | the address your page gave to a photo, a file or a recording of the student's ([files from students](/guides/files/)): stored for the teacher the same way |

An answer is at most 500 characters, 2000 for an `open` or a `file` slot, 20,000 for a `writing` slot and 100,000 for a
`drawing` or for all the drawings in a text, counted in Unicode code points (a Polish letter counts one); a longer one
counts as unanswered.

**Open answers.** `graded` in a manifest says whether a type is scored. Graded types produce graded slots and add to
the maximum. Ungraded types (`graded: false`) add nothing to it: they have no slots (flash cards, media), or only
`open`, `writing`, `drawing` or `file` slots (a long answer, a drawing, a photo). These are in the key (in no scoring
group) and listed in `Metadata.open`; they get no verdict, the hand-in confirmation never counts them as empty, and the result says the
answers went to the teacher.
A graded type may leave one element ungraded by an attribute its manifest marks `ungraded` (a choice's `opinion`, a
question with no correct answer): that element keeps its answers in open slots, with no verdict, points or Check.

Each graded component forms one **scoring group** with a rule, or one group per part when its definition grades it in
parts (a crossword's words; a square where two words cross counts in both). Authors pick a mode with the `scoring`
attribute; each component maps its modes to one of three rules:

| Rule | Score with n slots, c correct, P points |
|---|---|
| `all-correct` | P when every slot is correct, else 0. Feedback never shows which slot is wrong. |
| `per-slot` | P for each correct slot. |
| `proportional` | P x c / n, exact. |

Where several slots make one answer, a component may have them counted together, as one **item** that is right when all
of them are: in a matching grid with several answers, a row with its ticks. The last two rules then count the items.

Groups get a verdict (`correct`, `partial`, `incorrect` or `empty`); slots get `correct` or `incorrect` when the
student may see them. Results never contain key data, and solutions travel only when the policy reveals them.

What the student sees follows the rule:

- **`all-correct`** shows the group verdict only while the answer is not right, after a check and with the solution
  alike: a mark on each item would tell which ones are wrong, and the task is to get all of them right. The solution
  shows the right answers without marking the student's. A right answer marks every item right, as the other rules
  do: there is nothing left to find out (a crossword's words keep their verdicts at their clues). A word with a square
  still empty is not answered yet, whatever letters the words that cross it left there.
- **`per-slot` and `proportional`** mark each item (a row, a statement, a card, a zone, a word): right, wrong, or, left
  unanswered, "no answer" in the dotted empty style, the same in every type, next to the marked ones. An item of
  several slots has one mark for all of them, which never tells which one is wrong; a row that is rightly left blank is
  marked right.

## Policies

An **attempt policy** says how one attempt may be played. Practice and tests are policies over the same content,
not different content.

| Field | Meaning |
|---|---|
| `mode` | `practice`: check any time. `test`: no checks, one submit. `review`: read only. |
| `navigation` | `free`, or `linear` (no going back to earlier pages). |
| `maxChecks` | practice only; `null` = unlimited. |
| `deadline` | ISO 8601 or `null`. The server enforces it; the player shows the [time left](/reference/player/#time-left) and hands in when it runs out. |
| `passMark` | share of the maximum score needed to pass, 0 to 1, or `null`. |
| `reveal` | what a submit returns: `nothing`, `score`, or `answers` (score and solution). |
| `seed` | per-attempt shuffle seed, or `null` to keep the view order. |

`PRACTICE_POLICY` and `TEST_POLICY` in `@astl/core` are the two common ones. Whoever grades is authoritative:
the player only shows the buttons the policy allows.

## Pages

`<astl-page id label>` splits a document into pages. Pages are first class: each has a heading and a progress
segment in the player, can be checked on its own (`engine.grade(key, answers, { page })`), comes back after a reload
(snapshots store the page) and has its own counts in the metadata. A document without pages is one implicit page.
Its `kind` says how the pages show at first: an `exercise` (the default) one at a time, a `book` two side by side on a
wide player; the reader can switch between the two in either ([Two pages or one](/reference/player/#two-pages-or-one)).
The kind never changes how anything is graded.

Beside the pages a document may have **reference sheets** (`<astl-reference id label>`): formulas, a table or a rule that
students can open on any page, in practice and in a test. A sheet is no page: it has nothing to answer and counts for
nothing, and everything in it is public from the start
([Reference sheets](/reference/content-format/#reference-sheets)).

A host may give students **scratchpads** as well (`<astl-player scratchpad>`): drawing boards to work things out on.
What is on one is no answer and gets no points. There is one for the whole exercise, the student's alone, unless the
document leaves it out (`scratchpad="off"`). A task may have one of its own (`<astl-task scratchpad>`), which goes with
the hand-in for whoever reads how the student got there ([Scratchpads](/reference/player/#scratchpads)).

## UI locale and content language

Two language settings never mix:

- The **UI locale** is the reader's language: buttons, verdict words, announcements and issue messages. Set it with
  `locale` on `<astl-player>`, `locale` in `createAuthoring`, or the locale you pass to `engine.describe`.
- The **content language** is the author's language: `lang` on `<astl-doc>` (or on any element inside). It decides
  grading (a decimal comma in Polish, Turkish dotless i, diacritics) and how screen readers pronounce the text.

An English exercise can have a Polish UI: the text is graded and pronounced as English (`lang="en"`), the buttons and
verdict words are Polish. See [Internationalisation](/guides/i18n/).

## Opaque ids

Authors write readable ids (`g1`, `q1`, option `a`). Views never contain them: every id becomes an **opaque id**,
`k` plus 16 base32 characters (80 bits of an HMAC-SHA-256 of the host secret, the compile salt and the source id).

- The **secret** (at least 16 bytes) belongs to the host and stays stable: it decides every view.
- The **salt** (for example the exercise id) keeps ids of two exercises apart.
- Option ids and option order (`shuffle`) are derived from the same secret, so a student cannot map a view back to
  the source.

In the HTML-with-answers mode the secret is public on purpose (the answers are in the page anyway); a fixed one keeps
ids stable across reloads.

## How the pieces talk

```mermaid
flowchart TD
  accTitle: How the pieces talk
  accDescr {
    engine.compile turns the source (with answers) into a public view and a private key. #lt;astl-player#gt; shows the
    view and sends the answers to a checker, localChecker in the browser or httpChecker over grading protocol 1, which
    passes them to whoever grades: engine.grade(key, answers), with the key.
  }
  source["source (with answers)"]
  compile["engine.compile(source, { salt })"]
  view["view (public)"]
  key["key (private)"]
  player["#lt;astl-player#gt;"]
  checker["Checker:<br/>localChecker (browser) or<br/>httpChecker (protocol 1)"]
  grader["whoever grades:<br/>engine.grade(key, answers)"]
  source --> compile
  compile --> view
  compile --> key
  view --> player
  player -->|answers| checker
  checker --> grader
  key --> grader
```

The player never holds answer logic: verdicts come from a **checker**. `localChecker` grades in the browser (HTML
with answers, previews); `httpChecker` talks to a server through the [grading protocol](/reference/protocol/).
