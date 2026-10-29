/**
 * Every built-in has its two test drivers, each for its own tag: the fixture matrix's (`<type>/testing/driver.ts`)
 * and the end-to-end tests' (`<type>/testing/e2e.ts`). Both are found by folder; this names a missing one up front.
 */
import { expect, it } from 'vitest';
import { builtInManifests } from './manifests.js';
import type { E2eDriver } from './testing/e2e.js';
import { drivers } from './testing/models.js';

const e2e = import.meta.glob('./*/testing/e2e.ts', { eager: true }) as Record<string, { driver?: E2eDriver }>;
const tags = builtInManifests.map((m) => m.tag).sort();

it('every built-in has a matrix driver and an e2e driver, and every driver a built-in', () => {
  expect([...drivers.keys()].sort(), 'testing/driver.ts').toEqual(tags);
  expect(
    Object.values(e2e)
      .map((m) => m.driver?.tag)
      .sort(),
    'testing/e2e.ts',
  ).toEqual(tags);
});
