/**
 * The grading endpoint (protocol 1, docs/reference/protocol.md) on the standard Fetch API, so it runs unchanged on
 * Node 22+, Deno, Bun, Cloudflare Workers and Hono. The rules mirror the engine's `localChecker`, so a player behaves
 * the same against a server as with local grading.
 */
import {
  type Answers,
  type AttemptPolicy,
  type CheckRequest,
  type Engine,
  type GradeResult,
  isAnswers,
  JSON_MEDIA_TYPE,
  MAX_REQUEST_BYTES,
  PROBLEM_MEDIA_TYPE,
  ProblemCode,
  type ProblemCodeValue,
  type ProblemDetails,
  ProtocolPath,
  type SubmitResponse,
} from '@astrolabe/core';
import type { AttemptStore } from './store.js';

export interface GradingHandlerOptions {
  readonly engine: Engine;
  readonly attempts: AttemptStore;
  /** Clock in milliseconds, for deadlines and `submittedAt`. Default `Date.now`. */
  readonly now?: () => number;
}

/** Handles `POST {endpoint}/check` and `POST {endpoint}/submit`; the attempt id is the path segment before them. */
export type GradingHandler = (request: Request) => Promise<Response>;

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

/** `.../{attemptId}/check` or `.../{attemptId}/submit`; null for any other path. */
function route(url: string): { readonly id: string; readonly action: Action } | null {
  const segments = new URL(url).pathname.split('/').filter((s) => s !== '');
  const action = segments.at(-1);
  const raw = segments.at(-2);
  if ((action !== ProtocolPath.check && action !== ProtocolPath.submit) || raw === undefined) return null;
  try {
    const id = decodeURIComponent(raw);
    return id === '' ? null : { id, action };
  } catch {
    return null;
  }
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

/** Same rule and rounding as the engine's `localChecker`. */
function passes(result: GradeResult, passMark: number): boolean {
  return result.max === 0 || Math.round((result.score / result.max) * 1e6) / 1e6 >= passMark;
}

function pastDeadline(policy: AttemptPolicy, now: number, grace = 0): boolean {
  return policy.deadline !== null && now > Date.parse(policy.deadline) + grace;
}

/**
 * Creates the grading endpoint. It answers only protocol-1 requests and never sends key data: check responses carry
 * the GradeResult, and solutions go out with a submit only when the attempt's policy reveals answers.
 */
export function createGradingHandler(options: GradingHandlerOptions): GradingHandler {
  const { engine, attempts } = options;
  const now = options.now ?? Date.now;

  async function check(id: string, request: CheckRequest): Promise<Response> {
    const record = await attempts.get(id);
    if (record === null) return problem(ProblemCode.notFound);
    const { policy, key } = record;
    if (policy.mode !== 'practice') return problem(ProblemCode.checkNotAllowed);
    if (record.submitted || pastDeadline(policy, now())) return problem(ProblemCode.attemptClosed);
    if (request.page !== undefined && !key.pages.includes(request.page)) return problem(ProblemCode.notFound);
    const max = policy.maxChecks;
    if (max !== null && record.checksUsed >= max) return problem(ProblemCode.checksExhausted);
    // Count first, then decide on the counted record: a parallel check cannot slip past maxChecks.
    const counted = await attempts.recordCheck(id);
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

  async function submit(id: string, answers: Answers): Promise<Response> {
    const record = await attempts.get(id);
    if (record === null) return problem(ProblemCode.notFound);
    const { policy, key } = record;
    if (record.submitted || policy.mode === 'review' || pastDeadline(policy, now(), DEADLINE_GRACE_MS)) {
      return problem(ProblemCode.attemptClosed);
    }
    const result = engine.grade(key, answers);
    const revealed = policy.reveal !== 'nothing';
    const response: SubmitResponse = {
      result: revealed ? result : null,
      solution: policy.reveal === 'answers' ? engine.solution(key) : null,
      passed: revealed && policy.passMark !== null ? passes(result, policy.passMark) : null,
      submittedAt: new Date(now()).toISOString(),
    };
    if (!(await attempts.recordSubmit(id, { answers, response }))) return problem(ProblemCode.attemptClosed);
    return json(response);
  }

  async function handle(request: Request): Promise<Response> {
    if (request.method !== 'POST') return problem(ProblemCode.methodNotAllowed, { allow: 'POST' });
    const target = route(request.url);
    if (target === null) return problem(ProblemCode.notFound);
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
    const parsed = parseRequest(target.action, body);
    if (parsed === null) return problem(ProblemCode.invalidRequest);
    return target.action === ProtocolPath.check
      ? check(target.id, parsed)
      : submit(target.id, parsed.answers);
  }

  return async (request) => {
    try {
      return await handle(request);
    } catch {
      // Storage or grading failed: say so without details (they may describe the key or the database).
      return problem(ProblemCode.internal);
    }
  };
}
