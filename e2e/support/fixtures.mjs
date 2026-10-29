// The conformance fixtures (packages/interactions/src/<type>/fixtures/<type>-<variant>/), read with node:fs: the
// Vite-based helpers in packages/interactions/src/testing/ do not run under Playwright or plain Node. Same layout and
// rule: names containing `-invalid-` are issue-only fixtures without goldens or grading cases.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const base = join(repoRoot, 'packages/interactions/src');

/**
 * @typedef {{ name: string, page?: string, answers: Record<string, unknown>,
 *   expect: { score: number, max: number, correct: boolean, verdicts?: Record<string, string> } }} GradingCase
 * @typedef {{ id: string, type: string, name: string, valid: boolean, source: string, grading: GradingCase[] }} Fixture
 */

/** @returns {Fixture[]} every fixture, sorted by id */
export function allFixtures() {
  const out = [];
  for (const type of readdirSync(base).sort()) {
    const dir = join(base, type, 'fixtures');
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir).sort()) out.push(readFixture(type, name));
  }
  return out;
}

/** @returns {Fixture} */
export function readFixture(type, name) {
  const folder = join(base, type, 'fixtures', name);
  const grading = join(folder, 'grading.json');
  return {
    id: `${type}/${name}`,
    type,
    name,
    valid: !name.includes('-invalid-'),
    source: readFileSync(join(folder, 'source.html'), 'utf8'),
    grading: existsSync(grading) ? JSON.parse(readFileSync(grading, 'utf8')) : [],
  };
}
