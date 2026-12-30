// The conformance fixtures (packages/components/src/<type>/fixtures/<type>-<case>/), read with node:fs: the
// Vite-based helpers in packages/components/src/testing/ do not run under Playwright or plain Node. Same layout and
// rule: names containing `-invalid-` are issue-only fixtures without goldens or grading cases. The test-only
// components of packages/player/src/testing/components/<type>/ (`testOnly`) bring fixtures the same way.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const base = join(repoRoot, 'packages/components/src');
/** Where the test-only components live: never built, never shipped. */
export const testComponentsDir = join(repoRoot, 'packages/player/src/testing/components');

/**
 * @typedef {{ name: string, page?: string, element?: string, elements?: string[], hintsUsed?: Record<string, number>,
 *   external?: Record<string, unknown>, answers: Record<string, unknown>,
 *   expect: { score: number, max: number, waiting?: number, correct: boolean,
 *     verdicts?: Record<string, string> } }} GradingCase
 * @typedef {{ id: string, type: string, name: string, valid: boolean, testOnly: boolean, source: string, view: string,
 *   grading: GradingCase[] }} Fixture `view` is `''` for one that is not valid
 */

/** @returns {Fixture[]} every fixture, sorted by id */
export function allFixtures() {
  const out = [];
  for (const root of [base, testComponentsDir]) {
    for (const type of readdirSync(root).sort()) {
      const dir = join(root, type, 'fixtures');
      if (!existsSync(dir)) continue;
      for (const name of readdirSync(dir).sort()) out.push(readFixture(type, name));
    }
  }
  return out.sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** @returns {Fixture} */
export function readFixture(type, name) {
  const testOnly = !existsSync(join(base, type, 'fixtures', name));
  const folder = join(testOnly ? testComponentsDir : base, type, 'fixtures', name);
  const grading = join(folder, 'grading.json');
  const view = join(folder, 'view.html');
  return {
    id: `${type}/${name}`,
    type,
    name,
    valid: !name.includes('-invalid-'),
    testOnly,
    source: readFileSync(join(folder, 'source.html'), 'utf8'),
    view: existsSync(view) ? readFileSync(view, 'utf8') : '',
    grading: existsSync(grading) ? JSON.parse(readFileSync(grading, 'utf8')) : [],
  };
}
