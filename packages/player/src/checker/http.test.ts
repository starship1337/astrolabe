import { CheckerError, type CheckResponse, type SubmitResponse } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { httpChecker } from './http.js';

interface Call {
  readonly url: string;
  readonly init: RequestInit;
}

function fakeFetch(respond: (call: Call) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const fetch = async (url: string, init: RequestInit) => {
    const call = { url, init };
    calls.push(call);
    return respond(call);
  };
  return { calls, fetch };
}

const json = (body: unknown, status = 200, type = 'application/json') =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': type } });

const RESULT: CheckResponse['result'] = {
  score: 1,
  max: 2,
  correct: false,
  slots: { kd3f: 'correct' },
  groups: [],
  pages: {},
  counts: { correct: 1, partial: 0, incorrect: 1, empty: 0, total: 2 },
};

describe('httpChecker', () => {
  it('POSTs JSON to {endpoint}/check and returns the body', async () => {
    const { calls, fetch } = fakeFetch(() => json({ result: RESULT, checksLeft: 2 }));
    const checker = httpChecker({
      endpoint: 'https://api.example.com/attempts/123/',
      headers: { authorization: 'Bearer t' },
      credentials: 'include',
      fetch,
    });
    const response = await checker.check({ answers: { kd3f: 'ssaki' }, page: 'k7q2' });
    expect(response).toEqual({ result: RESULT, checksLeft: 2 });
    expect(calls).toHaveLength(1);
    const [call] = calls;
    expect(call?.url).toBe('https://api.example.com/attempts/123/check');
    expect(call?.init.method).toBe('POST');
    expect(call?.init.credentials).toBe('include');
    expect(call?.init.headers).toMatchObject({
      'content-type': 'application/json',
      authorization: 'Bearer t',
    });
    expect(JSON.parse(String(call?.init.body))).toEqual({ answers: { kd3f: 'ssaki' }, page: 'k7q2' });
  });

  it('POSTs to {endpoint}/submit', async () => {
    const body: SubmitResponse = {
      result: RESULT,
      solution: { kd3f: 'ssak' },
      passed: true,
      submittedAt: '2026-10-29T08:00:00.000Z',
    };
    const { calls, fetch } = fakeFetch(() => json(body));
    const response = await httpChecker({ endpoint: '/api/attempts/1', fetch }).submit({ answers: {} });
    expect(response).toEqual(body);
    expect(calls[0]?.url).toBe('/api/attempts/1/submit');
    expect(calls[0]?.init.credentials).toBeUndefined();
  });

  it('turns problem documents into CheckerError', async () => {
    const problem = {
      type: 'urn:astrolabe:problem:checks_exhausted',
      title: 'No checks left',
      status: 403,
      code: 'checks_exhausted',
    };
    const { fetch } = fakeFetch(() => json(problem, 403, 'application/problem+json'));
    const error = await httpChecker({ endpoint: '/a', fetch })
      .check({ answers: {} })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(CheckerError);
    expect((error as CheckerError).problem).toEqual(problem);
    expect((error as CheckerError).message).toBe('No checks left');
  });

  it('accepts a problem body with a plain JSON content type and fills a missing type', async () => {
    const { fetch } = fakeFetch(() => json({ title: 'Closed', status: 409, code: 'attempt_closed' }, 409));
    const error = (await httpChecker({ endpoint: '/a', fetch })
      .submit({ answers: {} })
      .catch((e: unknown) => e)) as CheckerError;
    expect(error.problem).toEqual({
      type: 'about:blank',
      title: 'Closed',
      status: 409,
      code: 'attempt_closed',
    });
  });

  it('treats a problem content type as an error even with status 200', async () => {
    const problem = { type: 'x', title: 'x', status: 403, code: 'check_not_allowed' };
    const { fetch } = fakeFetch(() => json(problem, 200, 'application/problem+json'));
    await expect(httpChecker({ endpoint: '/a', fetch }).check({ answers: {} })).rejects.toMatchObject({
      problem: { code: 'check_not_allowed' },
    });
  });

  it('maps error statuses without a problem body', async () => {
    const cases: [number, string][] = [
      [400, 'invalid_request'],
      [401, 'unauthorized'],
      [403, 'unauthorized'],
      [404, 'not_found'],
      [405, 'method_not_allowed'],
      [409, 'attempt_closed'],
      [413, 'payload_too_large'],
      [502, 'internal_error'],
    ];
    for (const [status, code] of cases) {
      const { fetch } = fakeFetch(() => new Response('<html>oops</html>', { status }));
      await expect(httpChecker({ endpoint: '/a', fetch }).check({ answers: {} })).rejects.toMatchObject({
        problem: { code, status },
      });
    }
  });

  it('reports network failures and malformed bodies as internal_error', async () => {
    const offline = fakeFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    await expect(
      httpChecker({ endpoint: '/a', fetch: offline.fetch }).check({ answers: {} }),
    ).rejects.toMatchObject({
      problem: { code: 'internal_error', status: 0, detail: 'Failed to fetch' },
    });
    const garbage = fakeFetch(() => new Response('not json', { status: 200 }));
    await expect(
      httpChecker({ endpoint: '/a', fetch: garbage.fetch }).check({ answers: {} }),
    ).rejects.toMatchObject({
      problem: { code: 'internal_error' },
    });
    const empty = fakeFetch(() => json({ checksLeft: 1 }));
    await expect(
      httpChecker({ endpoint: '/a', fetch: empty.fetch }).check({ answers: {} }),
    ).rejects.toMatchObject({
      problem: { code: 'internal_error' },
    });
    const noDate = fakeFetch(() => json({ result: null }));
    await expect(
      httpChecker({ endpoint: '/a', fetch: noDate.fetch }).submit({ answers: {} }),
    ).rejects.toMatchObject({
      problem: { code: 'internal_error' },
    });
  });

  it('POSTs {element} to {endpoint}/hint and returns the hint; one without html is internal_error', async () => {
    const hint = { html: 'It <em>purrs</em>.', index: 0, left: 1, cost: 0.25 };
    const { calls, fetch } = fakeFetch(() => json(hint));
    const checker = httpChecker({ endpoint: '/api/attempts/1/', fetch });
    expect(await checker.hint?.({ element: 'kd3f' })).toEqual(hint);
    expect(calls[0]?.url).toBe('/api/attempts/1/hint');
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({ element: 'kd3f' });
    for (const bad of [{ ...hint, html: 1 }, { index: 0 }]) {
      const { fetch: send } = fakeFetch(() => json(bad));
      await expect(
        httpChecker({ endpoint: '/a', fetch: send }).hint?.({ element: 'k' }),
      ).rejects.toMatchObject({
        problem: { code: 'internal_error' },
      });
    }
  });

  it('passes feedback, explanations, rubrics and advice on when they are objects', async () => {
    const feedback = { kd3f: { variant: 'partial', html: '<p>Almost.</p>' } };
    const explanations = { kd3f: 'Because.' };
    const rubrics = { kd4f: { modelAnswer: 'So.', criteria: [] } };
    const advice = { document: '<p>Go on.</p>', pages: { k7q2: '<p>Look again.</p>' } };
    const { fetch } = fakeFetch(() =>
      json({ result: RESULT, checksLeft: null, feedback, explanations, rubrics, advice }),
    );
    expect(await httpChecker({ endpoint: '/a', fetch }).check({ answers: {}, element: 'kd3f' })).toEqual({
      result: RESULT,
      checksLeft: null,
      feedback,
      explanations,
      rubrics,
      advice,
    });
    const none = fakeFetch(() =>
      json({ result: RESULT, checksLeft: null, feedback: [], explanations: 'x', rubrics: null, advice: 'y' }),
    );
    expect(await httpChecker({ endpoint: '/a', fetch: none.fetch }).check({ answers: {} })).toEqual({
      result: RESULT,
      checksLeft: null,
    });
  });

  it('defaults missing optional submit fields to null', async () => {
    const { fetch } = fakeFetch(() => json({ submittedAt: '2026-10-29T08:00:00.000Z' }));
    expect(await httpChecker({ endpoint: '/a', fetch }).submit({ answers: {} })).toEqual({
      result: null,
      solution: null,
      passed: null,
      submittedAt: '2026-10-29T08:00:00.000Z',
    });
  });
});
