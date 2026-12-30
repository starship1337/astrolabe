---
title: Server
description: "@astl/server - createGradingHandler, the attempt store contract, the in-memory store, responses and limits."
---

`@astl/server` implements the [grading protocol](/reference/protocol/) on the standard Fetch API, so it runs
unchanged on Node 22+, Deno, Bun, Cloudflare Workers and Hono. Its rules mirror the engine's `localChecker`: a player
behaves the same against a server as with local grading. Platform snippets:
[HTML + backend](/guides/html-with-backend/#run-it-on-your-platform).

## createGradingHandler

```ts
import { createGradingHandler, createMemoryAttemptStore } from '@astl/server';

const grading = createGradingHandler({ engine, attempts: createMemoryAttemptStore() });
const response = await grading(request, { attemptId: '123' });
```

| Option | Type | Meaning |
|---|---|---|
| `engine` | `Engine` | grades with `engine.grade` and `engine.solution` |
| `attempts` | `AttemptStore` | where attempts live (see below) |
| `now` | `() => number` | clock in milliseconds, for deadlines and `submittedAt`; default `Date.now` |
| `onError` | `(error, request) => void` | called with every internal failure, for logging; the response stays a generic `500` |

The handler is a `GradingHandler`: `(request: Request, context: { attemptId: string }) => Promise<Response>`.

- **The attempt comes from the host.** The handler takes the attempt id only from `context`, never from the URL,
  the query or the body. Ids must match `ATTEMPT_ID_PATTERN` (`/^[A-Za-z0-9_-]{1,128}$/`); others get `404`.
- **The action comes from the URL.** Only the final path segment is read: `check`, `submit` or `hint`. Anything
  else is `404`; methods other than `POST` are `405`.
- **Bodies.** `Content-Type: application/json` only, at most 1 MiB (`413` above), validated against the protocol
  schema (`400` otherwise). Every response is `Cache-Control: no-store`.

### Rules

| Request | Result |
|---|---|
| `check` under a test or review policy | `403 check_not_allowed` |
| `check` after `maxChecks` | `403 checks_exhausted` |
| `check` after the deadline | `409 attempt_closed` |
| `check` with an unknown `page`, or an `element` (or one of `elements`) that is neither a graded interaction nor an open question whose [rubric](/reference/protocol/#rubrics-of-open-answers) checks bring | `404 not_found` |
| `check` with more than one of `page`, `element` and `elements`, `elements` that is not 1 to 1000 ids, or a `complete` that is not a boolean | `400 invalid_request` |
| `check` with an `element` or `elements` when the policy's `checkScope` is `exercise` | `403 check_not_allowed` |
| `check` | `200 CheckResponse`: the result (hints used taken off), `checksLeft`, feedback, explanations and rubrics when the policy shows them after checks, and the [advice](/reference/protocol/#advice-by-score) for the score |
| `hint` under a policy without hints, or with a store without `recordHint` | `403 hints_not_allowed` |
| `hint` for an element or page without hints | `404 not_found` |
| `hint` after the last one | `403 hints_exhausted` |
| `hint` | `200 HintResponse`, counted in `hintsUsed` first, so parallel requests never get the same hint |
| `submit` | `200 SubmitResponse`: what the policy reveals (`nothing`, `score`, `answers`), `passed` against `passMark`, help when the policy shows it at the hand-in, with the score the [advice](/reference/protocol/#advice-by-score) for it, and the points that [wait for a teacher](#points-a-teacher-gives) under `teacherPoints` |
| `submit` up to 30 s after the deadline (`DEADLINE_GRACE_MS`) | still accepted: the player hands in when its countdown ends |
| a second `submit`, or one later than that | `409 attempt_closed` |
| an unknown attempt | `404 not_found` |
| a store that fails or returns an invalid record, a grading error | `500 internal_error`, `onError` called |

Error bodies are `application/problem+json` (RFC 9457) with a `code`; see
[Errors](/reference/protocol/#errors).

## AttemptStore

The handler needs three operations, four with hints, so any database can back it.

```ts
interface AttemptStore {
  /** null for an unknown attempt. */
  get(id: string): Promise<AttemptRecord | null>;
  /** Counts one check; resolves to the record after counting, or null for an unknown attempt. */
  recordCheck(id: string): Promise<AttemptRecord | null>;
  /** Closes the attempt with its submission; resolves false when it was already submitted (or is unknown). */
  recordSubmit(id: string, submission: Submission): Promise<boolean>;
  /** Counts one hint of a view element or page id; the record after counting, or null. Optional: none, no hints. */
  recordHint?(id: string, element: string): Promise<AttemptRecord | null>;
}

interface AttemptRecord {
  readonly id: string;
  readonly key: AnswerKey; // never leaves the server
  readonly policy: AttemptPolicy;
  readonly checksUsed: number;
  readonly submitted: boolean;
  readonly createdAt: string; // ISO 8601
  readonly hintsUsed?: Readonly<Record<string, number>>; // by view element or page id; absent: none
}

interface Submission {
  readonly answers: Answers; // those their slot's kind may keep, open answers, drawings and addresses of files included
  readonly scratchpads?: Scratchpads; // the working, a drawing by the place of its task; absent: none
  readonly response: SubmitResponse; // what the student got; re-grade the answers to release more later
}
```

A submission keeps the answers for the teacher (slots of the kinds `open`, `writing`, `drawing` and `file`, listed in the
exercise's `Metadata.open`); an answer longer than its kind allows (500 code points, 2000 for open and file slots, 20,000
for writing, 100,000 for a drawing and for all those in a text), or one of a drawing slot that is no drawing, counts as
unanswered and is not stored (the player does not count it as sent either). Open answers are the student's own text:
escape them where a teacher reads them, and guard a CSV export against formulas ([Security](/guides/security/#content)).
The address of a file is one too: look it up among that student's files, never fetch it as it stands ([Files from
students](/guides/files/#when-the-work-is-handed-in)).
Formatted ones are shown with `writingHtml` of `@astl/engine/writing` ([Formatted
answers](/reference/formatted-answers/#show-one-without-the-player)), drawings with `drawingSvg` of
`@astl/engine/drawing` ([Drawings](/reference/drawings/#show-a-drawing-without-the-player)). `openBrief` of
`@astl/engine/brief` puts one together with its question and rubric, for whoever grades it ([Grade open answers with a
model](/guides/grading-with-a-model/)).

It keeps what the student worked out on the [scratchpads of the tasks](/reference/player/#one-for-a-task) that have one
as well: drawings of at most 100,000 code points, each by the place of its task among the tasks of the view
(`"0"` is the first), and nothing else. They change nothing in the result. `drawingSvg` shows one, and `openBrief` puts
that of an open answer's task beside the answer.

Make the writes atomic per attempt (for example `UPDATE ... RETURNING`, or an update conditional on
`submitted = false`), so parallel requests can neither exceed `maxChecks`, get the same hint twice nor submit twice.
The handler validates every record it reads (`isAnswerKey`, `isAttemptPolicy`, the counters, the id).

`recordHint` adds one to `hintsUsed[element]` (a JSON column works). The handler grades every later check and the
submit with these counts, so the costs of the hints come off. Re-grading a stored submission later takes them too:
`engine.grade(key, submission.answers, { hintsUsed: record.hintsUsed })`.

### Points a teacher gives

Under the policy's [`teacherPoints`](/reference/protocol/#points-from-a-teacher) the result of a hand-in says how many
points of the open answers wait for a teacher. Keep what the teacher gives beside the submission, and grade its answers
once more with it. `gradeSubmission` gives the response the student sees now, under the same policy as the hand-in:

```ts
import { gradeSubmission } from '@astl/astrolabe/server';

const { key, policy, hintsUsed } = record;
const response = gradeSubmission(engine, key, submission.answers, policy, {
  hintsUsed,
  submittedAt: submission.response.submittedAt,
  external: { [slot]: { points: 1, by: 'teacher' } }, // slot: a key of metadata.openPoints.slots
});
```

- **What it can take.** From 0 to the points of the question's rubric, which `metadata.openPoints.slots` has by slot.
  More, a slot that takes none, or a `by` that is not `teacher` throws, so check a form of your own first.
- **Some now, some later.** The answers without points still wait. Pass all you have each time: nothing is added to what
  was there before.
- **To the student.** Send `response` to the page, where the player shows it: [Points from a
  teacher](/reference/player/#points-from-a-teacher).

## createMemoryAttemptStore

An `AttemptStore` in a `Map`, for examples, tests and single-process servers. Attempts are lost on restart.

| Member | Meaning |
|---|---|
| `create({ key, policy })` | starts an attempt with a random id; throws a `TypeError` for an invalid key or policy |
| `submission(id)` | the stored `Submission` of an attempt, or `null` |
| `get`, `recordCheck`, `recordSubmit`, `recordHint` | the `AttemptStore` methods |

## Exports

`createGradingHandler`, `createMemoryAttemptStore`, `ATTEMPT_ID_PATTERN`, `DEADLINE_GRACE_MS`, and the types
`GradingHandler`, `GradingHandlerOptions`, `GradingContext`, `AttemptStore`, `AttemptRecord`, `NewAttempt`,
`Submission`, `MemoryAttemptStore`. Full signatures: [API reference](/reference/api/astl/server/).
