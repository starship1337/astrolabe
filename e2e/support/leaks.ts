/**
 * Every response the browser gets from a backend, scanned for answer-key data: views with the engine's leak probe,
 * pages for accepted answers, correct option ids and help texts, protocol responses with the server's JSON leak scan
 * (selected options may come back with their verdicts; solutions only from a submit whose policy reveals answers;
 * hints only from a hint request, feedback and explanations only when the policy shows them).
 */
import { expect, type Page } from '@playwright/test';
import type { Answers, AttemptPolicy } from '../../packages/core/dist/index.js';
import { helpShown, leakProbe } from '../../packages/engine/dist/index.js';
import { findLeaks, keySecrets } from '../../packages/server/src/testing/leaks.js';
import type { Exercise } from './exercise.js';

export interface Exchange {
  readonly path: string;
  readonly status: number;
  readonly body: string;
  /** Answers the request carried (protocol requests). */
  readonly answers: Answers;
}

/** Starts recording responses from `origin`; call the result to get them once the page is done. */
export function recordExchanges(page: Page, origin: string): () => Promise<Exchange[]> {
  const pending: Promise<Exchange | null>[] = [];
  page.on('response', (response) => {
    const url = new URL(response.url());
    if (url.origin !== origin) return;
    const sent = response.request().postData();
    pending.push(
      response
        .text()
        .then((body) => ({
          path: url.pathname,
          status: response.status(),
          body,
          answers: sent === null ? {} : ((JSON.parse(sent) as { answers?: Answers }).answers ?? {}),
        }))
        .catch(() => null),
    );
  });
  return async () => (await Promise.all(pending)).filter((e): e is Exchange => e !== null);
}

function containsToken(haystack: string, needle: string): boolean {
  const escaped = needle.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu').test(haystack);
}

/** Fails on key data in any exchange. The attempt's policy decides what a response may carry. */
export function expectNoKeyData(
  exchanges: readonly Exchange[],
  exercise: Exercise,
  policy: AttemptPolicy,
): void {
  const secrets = keySecrets(exercise.key);
  for (const { path, status, body, answers } of exchanges) {
    const at = `${path} ${status}`;
    if (path.startsWith('/v/')) {
      expect(leakProbe(exercise.source, body, exercise.engine.manifests), at).toEqual([]);
      for (const [, id] of body.matchAll(/\sid="([^"]*)"/g))
        expect(id, `${at}: opaque id`).toMatch(/^k[a-z2-7]{16}$/);
    } else if (path.startsWith('/api/')) {
      const ok = status === 200;
      const submit = path.endsWith('/submit');
      const solution = ok && submit && policy.reveal === 'answers';
      const shown = ok ? helpShown(policy, submit ? 'submit' : 'check') : {};
      const help = { ...shown, hint: ok && path.endsWith('/hint') };
      expect(findLeaks(body, secrets, { answers, solution, help }), at).toEqual([]);
      if (!solution) {
        expect(body, at).not.toContain('"accept"');
        expect(body, at).not.toContain('{"correct":true}');
      }
    } else if (path === '/') {
      // One character (a digit in a box) is in the page by chance (its charset, the policy's numbers): only longer
      // answers are looked for, as the engine's view guard does.
      for (const text of secrets.texts.filter((t) => [...t.trim()].length > 1))
        expect(containsToken(body, text), `${at}: "${text}"`).toBe(false);
      for (const id of secrets.correctOptions) expect(body, at).not.toContain(id);
      for (const text of [...secrets.help, ...secrets.rubrics, ...secrets.advice, ...secrets.notes])
        expect(body, `${at}: help`).not.toContain(text);
    }
  }
}
