/**
 * The grading endpoint (protocol 1, apps/docs/src/content/docs/reference/protocol.md) on the standard Fetch API, so it
 * runs unchanged on Node 22+, Deno, Bun, Cloudflare Workers and Hono. The rules mirror the engine's `localChecker`, so
 * a player behaves the same against a server as with local grading.
 */
import {
  type AnswerKey,
  type Answers,
  type AttemptPolicy,
  type CheckRequest,
  DRAWING_SLOT_KIND,
  type Engine,
  type GradeOptions,
  type GradeResult,
  type HintRequest,
  helpPolicy,
  isAnswerKey,
  isAnswers,
  isAttemptPolicy,
  JSON_MEDIA_TYPE,
  MAX_REQUEST_BYTES,
  PROBLEM_MEDIA_TYPE,
  ProblemCode,
  type ProblemCodeValue,
  type ProblemDetails,
  ProtocolPath,
  type Scratchpads,
  type SubmitRequest,
  type SubmitResponse,
} from '@astl/core';
import { helpShown, hintCount, isStorable, mayCheck, nextHint, resultHelp } from '@astl/engine';
import type { AttemptRecord, AttemptStore, Submission } from './store.js';

export interface GradingHandlerOptions {
  readonly engine: Engine;
  readonly attempts: AttemptStore;
  /** Clock in milliseconds, for deadlines and `submittedAt`. Default `Date.now`. */
  readonly now?: () => number;
  /**
   * Called with every internal failure (a store that throws or returns an inconsistent record, a grading error), for
   * logging. The response stays a generic `500 internal_error` either way. Default: nothing.
   */
  readonly onError?: (error: unknown, request: Request) => void;
}

/** Which attempt a request is for, as the host resolved it after authorising the request. */
export interface GradingContext {
  readonly attemptId: string;
}

/**
 * Handles `POST {endpoint}/check`, `/submit` and `/hint`. The host passes the attempt: the handler reads only the
 * action (the final path segment) from the URL, so no part of the URL can point it at another attempt.
 */
export type GradingHandler = (request: Request, context: GradingContext) => Promise<Response>;

/** Attempt ids the handler accepts; anything else is answered `404 not_found`. */
export const ATTEMPT_ID_PATTERN: RegExp = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * A submit this late after the deadline still counts: the player hands in when its countdown ends, and that request
 * needs a moment to arrive. Later submits are refused like any submit on a closed attempt.
 */
export const DEADLINE_GRACE_MS = 30_000;

/** Titles are for developers (RFC 9457); players show their own translated messages per `code`. */
const PROBLEMS: Readonly<Record<ProblemCodeValue, { readonly status: number; readonly title: string }>> = {
  invalid_request: { status: 400, title: 'The body is not a valid grading request' },
  unauthorized: { status: 401, title: 'The attempt could not be identified' },
  check_not_allowed: { status: 403, title: 'Checking is not allowed in this attempt' },
  checks_exhausted: { status: 403, title: 'No checks are left in this attempt' },
  hints_not_allowed: { status: 403, title: 'Hints are not offered in this attempt' },
  hints_exhausted: { status: 403, title: 'Every hint of this interaction or page is used' },
  not_found: { status: 404, title: 'Unknown attempt, page or element' },
  method_not_allowed: { status: 405, title: 'Only POST is allowed' },
  attempt_closed: { status: 409, title: 'The attempt is already submitted' },
  payload_too_large: { status: 413, title: 'The body is larger than 1 MiB' },
  internal_error: { status: 500, title: 'Internal server error' },
};

const HEADERS = { 'cache-control': 'no-store' } as const;

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { ...HEADERS, 'content-type': JSON_MEDIA_TYPE },
  });
}

function problem(code: ProblemCodeValue, headers: Readonly<Record<string, string>> = {}): Response {
  const { status, title } = PROBLEMS[code];
  const body: ProblemDetails = { type: `urn:astrolabe:problem:${code}`, title, status, code };
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...HEADERS, ...headers, 'content-type': PROBLEM_MEDIA_TYPE },
  });
}

type Action = typeof ProtocolPath.check | typeof ProtocolPath.submit | typeof ProtocolPath.hint;

/** The final path segment when it is an action; null otherwise (a trailing slash included). */
function actionOf(url: string): Action | null {
  const last = new URL(url).pathname.split('/').at(-1);
  return last === ProtocolPath.check || last === ProtocolPath.submit || last === ProtocolPath.hint
    ? last
    : null;
}

const usedOf = (record: AttemptRecord, id: string): number => {
  const used = record.hintsUsed;
  return used !== undefined && Object.hasOwn(used, id) ? (used[id] ?? 0) : 0;
};

/** Hints used, what grading takes off: valid counts of a record (the store's own data, checked by `isRecord`). */
const isHintsUsed = (value: unknown): boolean =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((n) => Number.isInteger(n) && (n as number) >= 0);

/** A store record the handler can trust: it is the requested attempt, with a valid key, policy and counters. */
function isRecord(value: unknown, id: string): value is AttemptRecord {
  if (typeof value !== 'object' || value === null) return false;
  const r = value as Partial<AttemptRecord>;
  return (
    r.id === id &&
    isAnswerKey(r.key) &&
    isAttemptPolicy(r.policy) &&
    Number.isInteger(r.checksUsed) &&
    (r.checksUsed as number) >= 0 &&
    typeof r.submitted === 'boolean' &&
    (r.hintsUsed === undefined || isHintsUsed(r.hintsUsed))
  );
}

class TooLarge extends Error {}

/** The body as text, read with a running size check: Content-Length can be missing or wrong. */
async function readBody(request: Request): Promise<string> {
  const declared = Number(request.headers.get('content-length') ?? '');
  if (declared > MAX_REQUEST_BYTES) throw new TooLarge();
  if (request.body === null) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_REQUEST_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw new TooLarge();
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  // Fatal: invalid UTF-8 is a malformed request, not text to guess at.
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

type Parsed =
  | { readonly action: typeof ProtocolPath.check; readonly request: CheckRequest }
  | { readonly action: typeof ProtocolPath.submit; readonly request: SubmitRequest }
  | { readonly action: typeof ProtocolPath.hint; readonly request: HintRequest };

/** The most ids a check of a Check element's questions may name: more than any exercise has graded elements. */
const MAX_CHECK_ELEMENTS = 1000;

/**
 * CheckRequest, SubmitRequest or HintRequest from untrusted JSON; null when it does not match the schema (a check
 * naming more than one of a page, an element and elements included).
 */
function parseRequest(action: Action, value: unknown): Parsed | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const { answers, page, element, elements, complete, scratchpads } = value as {
    answers?: unknown;
    page?: unknown;
    element?: unknown;
    elements?: unknown;
    complete?: unknown;
    scratchpads?: unknown;
  };
  const optional = (v: unknown) => v === undefined || typeof v === 'string';
  if (action === ProtocolPath.hint) {
    return typeof element === 'string' ? { action, request: { element } } : null;
  }
  if (!isAnswers(answers)) return null;
  if (action === ProtocolPath.submit) {
    if (scratchpads === undefined) return { action, request: { answers } };
    return isAnswers(scratchpads) ? { action, request: { answers, scratchpads } } : null;
  }
  const list =
    elements === undefined ||
    (Array.isArray(elements) &&
      elements.length > 0 &&
      elements.length <= MAX_CHECK_ELEMENTS &&
      elements.every((id) => typeof id === 'string'));
  if (!optional(page) || !optional(element) || !list) return null;
  if ([page, element, elements].filter((scope) => scope !== undefined).length > 1) return null;
  if (complete !== undefined && typeof complete !== 'boolean') return null;
  const request: CheckRequest = {
    answers,
    ...(page === undefined ? {} : { page: page as string }),
    ...(element === undefined ? {} : { element: element as string }),
    ...(elements === undefined ? {} : { elements: elements as string[] }),
    ...(complete === undefined ? {} : { complete }),
  };
  return { action, request };
}

/**
 * The answers a submission stores: those their slot's kind may keep (`isStorable`: open answers of 2000 code points,
 * drawings of 100,000, writing of 20,000 and as much again as a drawing may have for those in it, the others of 500).
 * The rest count as unanswered, so they are not kept either.
 */
function storable(key: AnswerKey, answers: Answers): Answers {
  return Object.fromEntries(
    Object.entries(answers).filter(([id, value]) =>
      isStorable(value, Object.hasOwn(key.slots, id) ? key.slots[id]?.kind : undefined),
    ),
  );
}

/** The place of a task among those of the view. */
const TASK_PLACE = /^(0|[1-9]\d{0,3})$/;

/** The scratchpads a submission stores: drawings a drawing slot could keep, each by the place of a task. */
function storableScratchpads(scratchpads: Scratchpads = {}): Scratchpads | null {
  const kept = Object.entries(scratchpads).filter(
    ([place, value]) => value !== '' && TASK_PLACE.test(place) && isStorable(value, DRAWING_SLOT_KIND),
  );
  return kept.length === 0 ? null : Object.fromEntries(kept);
}

/** The hints used of a record as grading options: nothing when there are none, so old records grade as before. */
function hintsOf(record: AttemptRecord): GradeOptions {
  return record.hintsUsed === undefined ? {} : { hintsUsed: record.hintsUsed };
}

/** Same rule and rounding as the engine's `localChecker`. */
function passes(result: GradeResult, passMark: number): boolean {
  return result.max === 0 || Math.round((result.score / result.max) * 1e6) / 1e6 >= passMark;
}

/** From the deadline (plus `grace`) on. Fails closed: a deadline or clock that is not a number closes the attempt. */
function pastDeadline(policy: AttemptPolicy, now: number, grace = 0): boolean {
  return policy.deadline !== null && !(now <= Date.parse(policy.deadline) + grace);
}

/**
 * Creates the grading endpoint. It answers only protocol-1 requests and never sends key data: check responses carry
 * the GradeResult and the advice for its score, hints go out one at a time when the policy offers them, feedback,
 * explanations and rubrics (without their points and grader's notes) when the policy shows them (`helpShown`), and
 * solutions with a submit only when the attempt's policy reveals answers.
 */
export function createGradingHandler(options: GradingHandlerOptions): GradingHandler {
  const { engine, attempts } = options;
  const now = options.now ?? Date.now;

  /** A store answer the handler can act on; anything inconsistent throws, which fails the request closed (500). */
  function trusted(record: AttemptRecord | null, id: string, from: string): AttemptRecord | null {
    if (record === null || isRecord(record, id)) return record;
    throw new TypeError(`AttemptStore.${from} returned an invalid record for attempt ${id}`);
  }

  async function check(id: string, request: CheckRequest): Promise<Response> {
    const record = trusted(await attempts.get(id), id, 'get');
    if (record === null) return problem(ProblemCode.notFound);
    const { policy, key } = record;
    if (policy.mode !== 'practice') return problem(ProblemCode.checkNotAllowed);
    if (record.submitted || pastDeadline(policy, now())) return problem(ProblemCode.attemptClosed);
    const { page, element, elements } = request;
    if (
      (element !== undefined || elements !== undefined) &&
      helpPolicy(policy).checkScope !== 'interaction'
    ) {
      return problem(ProblemCode.checkNotAllowed);
    }
    if (page !== undefined && !key.pages.includes(page)) return problem(ProblemCode.notFound);
    const named = element === undefined ? elements : [element];
    if (named !== undefined && !mayCheck(key, policy, named)) return problem(ProblemCode.notFound);
    const max = policy.maxChecks;
    if (max !== null && record.checksUsed >= max) return problem(ProblemCode.checksExhausted);
    // Count first, then decide on the counted record: a parallel check cannot slip past maxChecks.
    const counted = trusted(await attempts.recordCheck(id), id, 'recordCheck');
    if (counted === null) return problem(ProblemCode.notFound);
    if (counted.submitted) return problem(ProblemCode.attemptClosed);
    if (max !== null && counted.checksUsed > max) return problem(ProblemCode.checksExhausted);
    const scope =
      page !== undefined
        ? { page }
        : element !== undefined
          ? { element }
          : elements !== undefined
            ? { elements }
            : {};
    const result = engine.grade(key, request.answers, { ...scope, ...hintsOf(counted) });
    const whole = request.complete ? engine.grade(key, request.answers, hintsOf(counted)) : undefined;
    return json({
      result,
      checksLeft: max === null ? null : Math.max(0, max - counted.checksUsed),
      ...resultHelp(key, result, helpShown(policy, 'check'), element ?? elements, whole),
    });
  }

  async function hint(id: string, request: HintRequest): Promise<Response> {
    const record = trusted(await attempts.get(id), id, 'get');
    if (record === null) return problem(ProblemCode.notFound);
    const { policy, key } = record;
    if (!helpPolicy(policy).hints || attempts.recordHint === undefined)
      return problem(ProblemCode.hintsNotAllowed);
    if (record.submitted || pastDeadline(policy, now())) return problem(ProblemCode.attemptClosed);
    const { element } = request;
    const total = hintCount(key, element);
    if (total === 0) return problem(ProblemCode.notFound);
    if (usedOf(record, element) >= total) return problem(ProblemCode.hintsExhausted);
    // Count first, then serve the counted one: parallel requests get a hint each, never the same one twice.
    const counted = trusted(await attempts.recordHint(id, element), id, 'recordHint');
    if (counted === null) return problem(ProblemCode.notFound);
    if (counted.submitted) return problem(ProblemCode.attemptClosed);
    const next = nextHint(key, element, usedOf(counted, element) - 1);
    return next === null ? problem(ProblemCode.hintsExhausted) : json(next);
  }

  async function submit(id: string, sent: SubmitRequest): Promise<Response> {
    const record = trusted(await attempts.get(id), id, 'get');
    if (record === null) return problem(ProblemCode.notFound);
    const { policy, key } = record;
    if (record.submitted || policy.mode === 'review' || pastDeadline(policy, now(), DEADLINE_GRACE_MS)) {
      return problem(ProblemCode.attemptClosed);
    }
    const answers = storable(key, sent.answers);
    const scratchpads = storableScratchpads(sent.scratchpads);
    const result = engine.grade(key, answers, hintsOf(record));
    const revealed = policy.reveal !== 'nothing';
    const response: SubmitResponse = {
      result: revealed ? result : null,
      solution: policy.reveal === 'answers' ? engine.solution(key) : null,
      passed: revealed && policy.passMark !== null ? passes(result, policy.passMark) : null,
      submittedAt: new Date(now()).toISOString(),
      ...(revealed ? resultHelp(key, result, helpShown(policy, 'submit')) : {}),
    };
    const submission: Submission = { answers, ...(scratchpads === null ? {} : { scratchpads }), response };
    // Only an explicit `true` closes the attempt for this request: anything else is treated as "already submitted".
    if ((await attempts.recordSubmit(id, submission)) !== true) return problem(ProblemCode.attemptClosed);
    return json(response);
  }

  async function handle(request: Request, context: GradingContext | undefined): Promise<Response> {
    if (request.method !== 'POST') return problem(ProblemCode.methodNotAllowed, { allow: 'POST' });
    const action = actionOf(request.url);
    // JavaScript callers may leave the context out: no attempt, nothing to grade.
    const id = context?.attemptId;
    if (action === null || typeof id !== 'string' || !ATTEMPT_ID_PATTERN.test(id)) {
      return problem(ProblemCode.notFound);
    }
    // JSON only: other media types are not protocol requests, and requiring this one makes cross-site form posts
    // (which cannot set it without a CORS preflight) fail before they touch an attempt.
    const type = (request.headers.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase();
    if (type !== JSON_MEDIA_TYPE) return problem(ProblemCode.invalidRequest);
    let body: unknown;
    try {
      body = JSON.parse(await readBody(request));
    } catch (error) {
      return problem(error instanceof TooLarge ? ProblemCode.payloadTooLarge : ProblemCode.invalidRequest);
    }
    const parsed = parseRequest(action, body);
    if (parsed === null) return problem(ProblemCode.invalidRequest);
    if (parsed.action === ProtocolPath.check) return check(id, parsed.request);
    return parsed.action === ProtocolPath.hint ? hint(id, parsed.request) : submit(id, parsed.request);
  }

  return async (request, context) => {
    try {
      return await handle(request, context);
    } catch (error) {
      try {
        options.onError?.(error, request);
      } catch {
        // A failing logger must not change the answer.
      }
      // Storage or grading failed: say so without details (they may describe the key or the database).
      return problem(ProblemCode.internal);
    }
  };
}
