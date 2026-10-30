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
  type Engine,
  fitsAnswer,
  type GradeResult,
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
  type SubmitResponse,
} from '@astrolabe/core';
import type { AttemptRecord, AttemptStore } from './store.js';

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
 * Handles `POST {endpoint}/check` and `POST {endpoint}/submit`. The host passes the attempt: the handler reads only the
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
  not_found: { status: 404, title: 'Unknown attempt or page' },
  method_not_allowed: { status: 405, title: 'Only POST is allowed' },
  attempt_closed: { status: 409, title: 'The attempt is already submitted' },
  payload_too_large: { status: 413, title: 'The body is larger than 256 KiB' },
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

type Action = typeof ProtocolPath.check | typeof ProtocolPath.submit;

/** The final path segment when it is an action; null otherwise (a trailing slash included). */
function actionOf(url: string): Action | null {
  const last = new URL(url).pathname.split('/').at(-1);
  return last === ProtocolPath.check || last === ProtocolPath.submit ? last : null;
}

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
    typeof r.submitted === 'boolean'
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

/** CheckRequest or SubmitRequest from untrusted JSON; null when it does not match the schema. */
function parseRequest(action: Action, value: unknown): CheckRequest | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const { answers, page } = value as { answers?: unknown; page?: unknown };
  if (!isAnswers(answers)) return null;
  if (action === ProtocolPath.submit || page === undefined) return { answers };
  return typeof page === 'string' ? { answers, page } : null;
}

/**
 * The answers a submission stores: those within the length limit of their slot's kind (open answers 2000 code points,
 * the others 500). Longer ones count as unanswered, so they are not kept either.
 */
function storable(key: AnswerKey, answers: Answers): Answers {
  return Object.fromEntries(
    Object.entries(answers).filter(([id, value]) =>
      fitsAnswer(value, Object.hasOwn(key.slots, id) ? key.slots[id]?.kind : undefined),
    ),
  );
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
 * the GradeResult, and solutions go out with a submit only when the attempt's policy reveals answers.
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
    if (request.page !== undefined && !key.pages.includes(request.page)) return problem(ProblemCode.notFound);
    const max = policy.maxChecks;
    if (max !== null && record.checksUsed >= max) return problem(ProblemCode.checksExhausted);
    // Count first, then decide on the counted record: a parallel check cannot slip past maxChecks.
    const counted = trusted(await attempts.recordCheck(id), id, 'recordCheck');
    if (counted === null) return problem(ProblemCode.notFound);
    if (counted.submitted) return problem(ProblemCode.attemptClosed);
    if (max !== null && counted.checksUsed > max) return problem(ProblemCode.checksExhausted);
    const result = engine.grade(
      key,
      request.answers,
      request.page === undefined ? {} : { page: request.page },
    );
    return json({ result, checksLeft: max === null ? null : Math.max(0, max - counted.checksUsed) });
  }

  async function submit(id: string, sent: Answers): Promise<Response> {
    const record = trusted(await attempts.get(id), id, 'get');
    if (record === null) return problem(ProblemCode.notFound);
    const { policy, key } = record;
    if (record.submitted || policy.mode === 'review' || pastDeadline(policy, now(), DEADLINE_GRACE_MS)) {
      return problem(ProblemCode.attemptClosed);
    }
    const answers = storable(key, sent);
    const result = engine.grade(key, answers);
    const revealed = policy.reveal !== 'nothing';
    const response: SubmitResponse = {
      result: revealed ? result : null,
      solution: policy.reveal === 'answers' ? engine.solution(key) : null,
      passed: revealed && policy.passMark !== null ? passes(result, policy.passMark) : null,
      submittedAt: new Date(now()).toISOString(),
    };
    // Only an explicit `true` closes the attempt for this request: anything else is treated as "already submitted".
    if ((await attempts.recordSubmit(id, { answers, response })) !== true)
      return problem(ProblemCode.attemptClosed);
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
    return action === ProtocolPath.check ? check(id, parsed) : submit(id, parsed.answers);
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
