/**
 * Grading protocol over HTTP. Any backend in any language can implement it:
 *
 *   POST {endpoint}/check    body CheckRequest   -> 200 CheckResponse
 *   POST {endpoint}/submit   body SubmitRequest  -> 200 SubmitResponse
 *   POST {endpoint}/hint     body HintRequest    -> 200 HintResponse
 *
 * `{endpoint}` identifies one attempt (e.g. `/api/attempts/123`); how it is authorised is up to the host
 * (cookie, bearer token). Errors are `application/problem+json` (RFC 9457) with a `code` from ProblemCode.
 */

export const PROTOCOL_VERSION = 1;

export const JSON_MEDIA_TYPE = 'application/json';
export const PROBLEM_MEDIA_TYPE = 'application/problem+json';

export const ProtocolPath = {
  check: 'check',
  submit: 'submit',
  hint: 'hint',
} as const;

export const ProblemCode = {
  /** 400: body is not valid JSON or does not match the request schema. */
  invalidRequest: 'invalid_request',
  /** 401: the host could not identify the attempt. */
  unauthorized: 'unauthorized',
  /** 403: checking is not allowed under this policy (tests). */
  checkNotAllowed: 'check_not_allowed',
  /** 403: the practice policy's maxChecks is used up. */
  checksExhausted: 'checks_exhausted',
  /** 403: the policy offers no hints (tests, or a practice policy with `hints: false`). */
  hintsNotAllowed: 'hints_not_allowed',
  /** 403: every hint of that interaction or page is used. */
  hintsExhausted: 'hints_exhausted',
  /** 404: unknown attempt, page or element. */
  notFound: 'not_found',
  /** 405: wrong method. */
  methodNotAllowed: 'method_not_allowed',
  /** 409: the attempt is already submitted. */
  attemptClosed: 'attempt_closed',
  /** 413: body too large. */
  payloadTooLarge: 'payload_too_large',
  /** 500: unexpected server error. */
  internal: 'internal_error',
} as const;

export type ProblemCodeValue = (typeof ProblemCode)[keyof typeof ProblemCode];

export interface ProblemDetails {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail?: string;
  readonly code: ProblemCodeValue;
}

/** Largest request body servers should accept, in bytes: a hand-in with several full drawings fits. */
export const MAX_REQUEST_BYTES: number = 1024 * 1024;

export function isProblemDetails(value: unknown): value is ProblemDetails {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Partial<ProblemDetails>;
  return typeof v.title === 'string' && typeof v.status === 'number' && typeof v.code === 'string';
}
