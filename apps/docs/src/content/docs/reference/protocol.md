---
title: "Grading protocol 1"
description: "How a player that holds only the view gets verdicts, hints and feedback from a backend: three JSON endpoints any language can implement."
sidebar:
  label: Grading protocol
---

How a player that holds only the view gets verdicts from a backend. Any language can implement it; `@astl/server`
is the reference implementation for Fetch-API runtimes (Node 22+, Deno, Bun, Cloudflare Workers, Hono).

## Endpoints

`{endpoint}` identifies one attempt, for example `https://api.example.com/attempts/123`. How the request is
authorised (cookie, bearer token, signed URL) is the host's business, and so is identifying the attempt: the host maps
`{endpoint}` to the attempt it authorised and hands that attempt to the grader. A grader never derives the attempt
from anything else in the request (extra path segments, the query, the body); from the path it reads only the final
segment, the action.

| Method and path | Request body | Success |
|---|---|---|
| `POST {endpoint}/check` | `CheckRequest` | `200` `CheckResponse` |
| `POST {endpoint}/submit` | `SubmitRequest` | `200` `SubmitResponse` |
| `POST {endpoint}/hint` | `HintRequest` | `200` `HintResponse` |

- Request and response bodies are JSON (`Content-Type: application/json`), UTF-8, at most 1 MiB. A server that takes
  less refuses exercises with several large drawings, so check the limits of a proxy in front of it too.
- `check` exists only under a practice policy. Under a test policy it answers `403` `check_not_allowed`, so a test
  never leaks verdicts before submission. With `element` it grades one interaction only, when the policy's
  `checkScope` is `interaction` (the practice default); it counts against `maxChecks` like any check. With `elements`
  it grades the interactions a [Check for several questions](/reference/content-format/#checks-for-several-questions)
  names, at once, under the same rule: one check, counted once. Either may name an open question with a
  [rubric](#rubrics-of-open-answers) when checks bring those: it is not graded, the response has its rubric.
- Upgrade the grader with the player or before it. A grader before 0.3 does not know `elements` and grades the whole
  exercise for such a check; a 0.3 player then takes only the results of the check's own questions.
- `hint` gives the next hint of one interaction or page, only when the practice policy offers hints (`hints`, on by
  default in practice). The grader records every hint it gives; later checks and the submit take their costs off.
- `submit` is final: a second submit answers `409` `attempt_closed`.
- Responses never contain answer-key data. Solutions are sent only by `submit` and only when the policy reveals answers.
  Hints, feedback texts and explanations are key-side data too: see [Help for students](#help-for-students), and so are
  the [advice by score](#advice-by-score) and [rubrics](#rubrics-of-open-answers).

## Bodies

TypeScript definitions live in `@astl/core` (`checker.ts`, `result.ts`, `answers.ts`). JSON:

```jsonc
// CheckRequest: page, element or elements, all optional, at most one of them
{ "answers": { "kd3f...": "Gray", "ka0b...": "true" }, "page": "k7q2..." }
{ "answers": { "kd3f...": "Gray" }, "element": "kd3f..." }
{ "answers": { "kd3f...": "Gray", "kx91...": "colour" }, "elements": ["kd3f...", "kx91..."] }
// complete, with any of them: this check gives the last question its result (see "Advice by score")
{ "answers": { "kd3f...": "Gray", "kx91...": "colour" }, "element": "kx91...", "complete": true }

// CheckResponse
{
  "result": {
    "score": 1, "max": 2, "correct": false,
    "slots": { "kd3f...": "correct" },
    "groups": [
      { "id": "kd3f...", "verdict": "correct", "score": 1, "max": 1 },
      { "id": "kx91...", "verdict": "incorrect", "score": 0, "max": 1 }
    ],
    "pages": { "k7q2...": { "score": 1, "max": 2 } },
    "counts": { "correct": 1, "partial": 0, "incorrect": 1, "empty": 0, "total": 2 }
  },
  "checksLeft": null,
  // only when the policy shows them now, and only those with a text
  "feedback": { "kd3f...": { "variant": "correct", "html": "Well done." } },
  "explanations": { "kx91...": "<p>Grey is the British spelling.</p>" },
  // by open question, when the policy shows them now: an answer as the question's slot keeps it, and what it needs
  "rubrics": { "k5tq...": { "modelAnswer": "$5 \\cdot 4=20$", "criteria": [{ "id": "kn3v...", "html": "Gives the unit" }] } },
  // the author's texts for the score: of the whole document, and of the pages checked, by view page id
  "advice": { "document": "<p>Well done, you can go on!</p>", "pages": { "k7q2...": "<p>Look at the map again.</p>" } }
}

// SubmitRequest: scratchpads is optional, a drawing by the place of its task in the view
{ "answers": { "kd3f...": "Gray" }, "scratchpads": { "0": "{\"format\":\"drawing/1\",\"items\":[...]}" } }

// SubmitResponse (feedback, explanations and rubrics as in CheckResponse, when the policy shows them at the hand-in;
// advice with every score)
{ "result": { "...": "as above" }, "solution": { "kd3f...": "grey" }, "passed": true, "submittedAt": "2026-10-29T08:00:00.000Z" }
// its result where a teacher gives points for open answers: those given are in score and max, the others wait
{ "...": "as above", "openPoints": { "waiting": 3, "slots": {
  "k5tq...": { "score": 1, "max": 2, "by": "teacher" }, "kw8d...": { "score": null, "max": 3 } } } }

// HintRequest: a view element id, a view page id for the page's own hints, or a task's Check id for the task's
{ "element": "kd3f..." }

// HintResponse: index is 0-based, left counts the hints still to come, cost is the fraction 0..1 it takes off
{ "html": "It starts with <em>G</em>.", "index": 0, "left": 1, "cost": 0.25 }
```

A group whose slots count together as items (a matching grid with several answers in a row) also has the verdict of each,
`"items": { "<row id>": "correct" }`, and its slots are not in `slots`; it has none while nothing is answered.

Answers are strings only:

| Slot kind | Answer |
|---|---|
| `text`, `number` | what the student typed |
| `choice` | opaque id of the picked option |
| `flag` | `"true"` when selected; absent otherwise |
| `mark` | opaque id of the colour a word is marked in or an area of a picture is painted in; absent for one left alone |
| `count` | numbers of the parts of a shape painted in a colour, one space between them (`1 2 5`); absent for a colour not used |
| `letter` | one letter (a crossword square); compared in capitals of the content language |
| `fraction` | a fraction `n/d` or a mixed number `w n/d`; equal in value, or with `exact` the same numbers |
| `math` | a formula as LaTeX (`\frac{3}{4}`, `\ce{H2O}`); compared in one normal form (`@astl/core/formula`) |
| `open` | what the student wrote, for the teacher; never graded |
| `writing` | what the student wrote with marks, lists, formulas and drawings, for the teacher; never graded: [text with a few signs](/reference/formatted-answers/) |
| `drawing` | what the student drew, for the teacher; never graded: JSON in [the format of drawings](/reference/drawings/#the-answer) |
| `file` | the address of a file the student attached, for the teacher; never graded: text of the host's own, [never to be trusted](/guides/files/#when-the-work-is-handed-in) |

A missing key, `""` or a value longer than its slot kind allows counts as unanswered: 500 characters, 2000 for an `open`
or a `file` slot, 20,000 for a `writing` slot and [100,000 more for the drawings in
it](/reference/formatted-answers/#limits), 100,000 for a `drawing`, counted in Unicode code points. So does a value of a `drawing` slot that is no drawing. Unknown
slot ids are ignored. A server stores a submission's answers within those rules only (`isStorable` of `@astl/engine`),
the ones for the teacher included: `Metadata.open` lists their ids.

A check needs the answers it grades. The player leaves out those of ungraded types (open answers, drawings, files) and sends
them with the submit, so a check stays small however much a student has written or drawn.

`scratchpads` is what the student worked out on [the boards beside the tasks](/reference/player/#scratchpads), for whoever
reads the answers. It is part of a submit alone, and nothing in the response depends on it. The keys are places: `"0"` is
the first `<astl-task>` of the view, `"1"` the second, tasks without a number counted too. The values are drawings, in the
format and within the limit of a `drawing` slot's, and a server stores no others. One that does not know the field leaves
it aside. The player keeps the request under 1 MiB: a scratchpad that would not fit beside the answers stays out.

## Errors

Errors are `application/problem+json` (RFC 9457) with a machine-readable `code`:

| Status | `code` | When |
|---|---|---|
| 400 | `invalid_request` | body is not JSON or does not match the schema (a check with more than one of `page`, `element` and `elements`, or `elements` that is not 1 to 1000 ids, too) |
| 401 | `unauthorized` | the host cannot identify the attempt |
| 403 | `check_not_allowed` | check under a non-practice policy, or of `element` or `elements` when `checkScope` is `exercise` |
| 403 | `checks_exhausted` | practice `maxChecks` used up |
| 403 | `hints_not_allowed` | hint under a policy without hints (tests, `hints: false`) or a grader that records none |
| 403 | `hints_exhausted` | every hint of that interaction or page is used |
| 404 | `not_found` | unknown attempt, page or element, or one of `elements` (for `hint`: one without hints) |
| 405 | `method_not_allowed` | not `POST` |
| 409 | `attempt_closed` | already submitted |
| 413 | `payload_too_large` | body over 1 MiB |
| 500 | `internal_error` | anything else |

```json
{ "type": "urn:astrolabe:problem:check_not_allowed", "title": "Checking is not allowed in this attempt", "status": 403, "code": "check_not_allowed" }
```

## Grading rules

The server grades with `engine.grade(key, answers, { page, element, elements, hintsUsed, external })` from
`@astl/engine` (or a port that passes the conformance fixtures). Rules: see
[Scoring](/reference/content-format/#scoring). Deadlines are enforced by the server; the player
shows the time left and hands in when it runs out.

`hintsUsed` counts the hints given by view element, page or task Check id. Each hint has a `cost`, a fraction 0..1 of
the points: the first `n` hints of an interaction take their costs off each group of it, a page's hints off each group
on that page, a task's off each group of the questions its Check has. A score never goes below 0 and the verdict stays as it was, so a student who needed every hint still sees that
the answer is right.

`external` holds the points a teacher gave open answers: [Points from a teacher](#points-from-a-teacher).

## Help for students

Hints, an explanation and feedback texts (`<astl-hint cost>`, `<astl-explanation>`, `<astl-feedback when>` in the
[content format](/reference/content-format/)) usually give the answer away, so compile moves them into the answer key
(`AnswerKey.help`). The view only says what an interaction or page offers: `hints="0 0.25"` (the cost of each hint),
`hint-importance="normal key"` (how much each matters, when one matters more), `explanation` and
`feedback="correct incorrect"`. A grader sends them as the attempt's policy says:

| `AttemptPolicy` field | Values | Practice default | Test default |
|---|---|---|---|
| `hints` | `true`, `false` | `true` | `false` (never in a test) |
| `checkScope` | `exercise`, `interaction` | `interaction` | `exercise` (always in a test) |
| `feedback` | `never`, `check`, `submit` | `check` | `submit` |
| `explanations` | `never`, `check`, `submit` | `check` | `submit` |

The fields are optional: a policy without them gets its mode's defaults, so policies stored before keep working.
`check` sends help with check responses; `submit` (and `check`) with the submit response, and only when the policy
reveals answers (`reveal: "answers"`), since a feedback text names the right answer as surely as a solution does.
`helpPolicy(policy)` from `@astl/core` and `helpShown(policy, "check" | "submit")` from `@astl/engine` apply these
rules.

What a response carries is for what it graded: each graded interaction's feedback for its verdict and its explanation;
each task's (by its Check id) whose questions were all graded, unless the check named one `element` or `elements` that
are not exactly the task's, its feedback picked by their overall verdict; and, unless the check named `element` or
`elements`, each graded page's own, its feedback picked by the page's overall verdict.
The variants are `correct`, `incorrect`, `partial` (an interaction or page partly right; without its own text it gets
the `incorrect` one) and `omitted` (nothing answered). `resultHelp(key, result, helpShown(policy, moment), element)`
(`element`: the one id, or the list of `elements`)
and `nextHint(key, id, used)` from `@astl/engine` build these bodies.

A grader records hints itself: the request never says how many were used. `@astl/server` keeps them in
`AttemptRecord.hintsUsed` through the store's `recordHint`, and passes them to every later grade. A host that
re-grades a submission later passes them too: `engine.grade(key, answers, { hintsUsed: record.hintsUsed })`.

## Advice by score

The [advice by score](/reference/content-format/#advice-by-score) (`<astl-score-bands>`) may say what the answers are, so
compile moves it into the answer key (`AnswerKey.scoreBands`), and the view only says that there is some (`score-bands`
on `<astl-doc>` or on a page). A grader picks the one band the score is in and sends its text (`advice`):

- **With every score.** No field of the policy asks for it: a response that has the points has the advice for them. A
  submit under `reveal: "nothing"` has neither, one under `reveal: "score"` both.
- **A page's** (`advice.pages`, by view page id) comes for each page the check graded whole: one of the page or of
  everything, never one of `element` or `elements`.
- **The whole document's** (`advice.document`) comes with a submit and with a check of everything. In practice that checks
  a question or a page at a time no single check has the whole score, so the one that gives the last question its result
  says so: `complete: true` beside its scope. The grader then also grades all the answers of the request, with their hints
  taken off, for the band alone: `result` stays that of what was checked, and it is one check against `maxChecks`.
- A player says `complete` only for a view with advice for the whole document. A grader older than 0.39 leaves it aside.

`resultHelp(key, result, shown, element, whole)` from `@astl/engine` builds it (`whole`: the result of all the answers, for a
check that says `complete`), `scoreBandOf(bands, score)` from `@astl/core` picks the band.

## Rubrics of open answers

A [rubric](/reference/content-format/#rubrics-for-open-answers) holds a model answer, so compile moves it into the
answer key (`AnswerKey.rubrics`) and the view only says what a question has to compare with (`rubric`). A grader
sends it as the attempt's policy says:

| `AttemptPolicy` field | Values | Practice default | Test default |
|---|---|---|---|
| `rubrics` | `never`, `check`, `submit` | `check` | `submit` when the policy reveals answers, else `never` |

- `check` sends rubrics with check responses, `submit` (and `check`) with the submit response, unless the policy reveals
  nothing. Set to `submit`, they come at the hand-in with `reveal: "score"` too: a test may keep its correct answers to
  itself and still show how an open question could be answered.
- A check of the exercise or a page brings the rubrics of every open question on it. With `checkScope: "interaction"` a
  check may name one open question alone (`element`), or among others (`elements`): it counts against `maxChecks`,
  grades nothing for it and brings its rubric. One without anything to compare with is `404` `not_found`.
- A response has the model answer and the criteria, with an opaque id each, and never their points or the grader's note:
  `mayCheck(key, policy, ids)`, `helpShown(policy, "check" | "submit")` and `resultHelp(key, result, shown, element)`
  from `@astl/engine` apply these rules.
- What students tick beside the criteria is theirs: the player keeps it in the browser and sends nothing.

## Points from a teacher

No program grades an open answer, so it is in no score. Where a teacher gives it points, by the
[rubric](/reference/content-format/#rubrics-for-open-answers) of its question, the policy says so:

| `AttemptPolicy` field | Values | Default |
|---|---|---|
| `teacherPoints` | `true`, `false` | `false` |

- **After the hand-in they wait.** The result of a submit has `openPoints` then: how many points wait (`waiting`), and
  every open answer whose rubric has points, by its slot, with `score: null`. One left empty waits too. None of it is in
  `score`, `max` or `pages`. Such an answer is never `incorrect`, and `counts` leaves it out.
- **Then the host grades the answers once more**, with what the teacher gave as `external`, beside `hintsUsed`:
  `{ "<slot>": { "points": 1, "by": "teacher" } }`, from 0 to the points of the rubric, parts of a point too. They count
  in `score`, in `max` and in those of the page. Open answers without points still wait.
- **Points nobody could give** are the host's mistake: for more than the rubric has, or for a slot that takes none,
  `grade` throws.
- **What could still change stays unsaid.** While points wait, `passed` is `null` unless they cannot decide it, and
  [advice by score](#advice-by-score) comes only when they cannot bring another text.
- **No check has any of it**, and nothing in a request changes it: the points come from the host alone. A result without
  `external` is as it always was.
- **A model gives no points.** `by` is always `teacher`, and [a model's reply](/guides/grading-with-a-model/) is a
  proposal until a teacher takes it.

`gradeSubmission(engine, key, answers, policy, { hintsUsed, external, submittedAt })` from `@astl/engine` gives the
whole `SubmitResponse`, as a hand-in does: [Points a teacher gives](/reference/server/#points-a-teacher-gives) has an
example. The player shows it as its [`response`](/reference/player/#points-from-a-teacher).
