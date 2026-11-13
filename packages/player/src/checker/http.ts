/**
 * Checker over the grading protocol (apps/docs/src/content/docs/reference/protocol.md): `POST {endpoint}/check`,
 * `/submit` and `/hint`.
 */
import {
  type Checker,
  CheckerError,
  type CheckRequest,
  type CheckResponse,
  type HintRequest,
  type HintResponse,
  isProblemDetails,
  JSON_MEDIA_TYPE,
  PROBLEM_MEDIA_TYPE,
  ProblemCode,
  type ProblemCodeValue,
  ProtocolPath,
  type ResultHelp,
  type SubmitRequest,
  type SubmitResponse,
} from '@astl/core';

export interface HttpCheckerOptions {
  /** URL of one attempt, e.g. `/api/attempts/123`; `/check`, `/submit` and `/hint` are appended. */
  readonly endpoint: string;
  /** Extra request headers, e.g. `Authorization`. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Fetch credentials mode (cookies). Default: the browser default (`same-origin`). */
  readonly credentials?: RequestCredentials;
  /** Fetch implementation, for tests or instrumented clients. Default: the global `fetch`. */
  readonly fetch?: (input: string, init: RequestInit) => Promise<Response>;
}

/** Problem codes for error statuses without a problem body. */
const STATUS_CODES: Readonly<Record<number, ProblemCodeValue>> = {
  400: ProblemCode.invalidRequest,
  401: ProblemCode.unauthorized,
  403: ProblemCode.unauthorized,
  404: ProblemCode.notFound,
  405: ProblemCode.methodNotAllowed,
  409: ProblemCode.attemptClosed,
  413: ProblemCode.payloadTooLarge,
};

function problem(code: ProblemCodeValue, status: number, detail?: string): CheckerError {
  return new CheckerError({
    type: `urn:astrolabe:problem:${code}`,
    title: code,
    status,
    code,
    ...(detail === undefined ? {} : { detail }),
  });
}

function parseJson(text: string): unknown {
  try {
    return text === '' ? undefined : JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * The help fields of a response when they are objects. Their entries are the player's to check where it shows them
 * (the help module, loaded with views that offer help), like the HTML in them.
 */
function helpOf({ feedback, explanations }: Record<string, unknown>): ResultHelp {
  const object = (v: unknown) => typeof v === 'object' && v !== null && !Array.isArray(v);
  return {
    ...(object(feedback) ? { feedback: feedback as NonNullable<ResultHelp['feedback']> } : {}),
    ...(object(explanations)
      ? { explanations: explanations as NonNullable<ResultHelp['explanations']> }
      : {}),
  };
}

export function httpChecker(options: HttpCheckerOptions): Checker {
  const base = options.endpoint.replace(/\/+$/, '');
  const send = options.fetch ?? ((input: string, init: RequestInit) => globalThis.fetch(input, init));

  async function post(
    path: string,
    body: CheckRequest | SubmitRequest | HintRequest,
  ): Promise<Record<string, unknown>> {
    const init: RequestInit = {
      method: 'POST',
      headers: {
        'content-type': JSON_MEDIA_TYPE,
        accept: `${JSON_MEDIA_TYPE}, ${PROBLEM_MEDIA_TYPE}`,
        ...options.headers,
      },
      body: JSON.stringify(body),
      ...(options.credentials === undefined ? {} : { credentials: options.credentials }),
    };
    let response: Response;
    let text: string;
    try {
      response = await send(`${base}/${path}`, init);
      text = await response.text();
    } catch (error) {
      throw problem(ProblemCode.internal, 0, error instanceof Error ? error.message : String(error));
    }
    const data = parseJson(text);
    const isProblem = (response.headers.get('content-type') ?? '').includes(PROBLEM_MEDIA_TYPE);
    if (!response.ok || isProblem) {
      if (isProblemDetails(data)) {
        throw new CheckerError({ ...data, type: typeof data.type === 'string' ? data.type : 'about:blank' });
      }
      throw problem(STATUS_CODES[response.status] ?? ProblemCode.internal, response.status);
    }
    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      throw problem(ProblemCode.internal, response.status, 'response is not a JSON object');
    }
    return data as Record<string, unknown>;
  }

  return {
    async check(request: CheckRequest): Promise<CheckResponse> {
      const data = await post(ProtocolPath.check, request);
      if (typeof data.result !== 'object' || data.result === null) {
        throw problem(ProblemCode.internal, 200, 'check response without a result');
      }
      return {
        result: data.result as CheckResponse['result'],
        checksLeft: (data.checksLeft as number | null) ?? null,
        ...helpOf(data),
      };
    },
    async submit(request: SubmitRequest): Promise<SubmitResponse> {
      const data = await post(ProtocolPath.submit, request);
      if (typeof data.submittedAt !== 'string') {
        throw problem(ProblemCode.internal, 200, 'submit response without submittedAt');
      }
      return {
        result: (data.result as SubmitResponse['result']) ?? null,
        solution: (data.solution as SubmitResponse['solution']) ?? null,
        passed: (data.passed as boolean | null) ?? null,
        submittedAt: data.submittedAt,
        ...helpOf(data),
      };
    },
    async hint(request: HintRequest): Promise<HintResponse> {
      const data = await post(ProtocolPath.hint, request);
      if (typeof data.html !== 'string')
        throw problem(ProblemCode.internal, 200, 'hint response without html');
      return data as unknown as HintResponse;
    },
  };
}
