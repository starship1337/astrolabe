/**
 * The end-to-end driver of every component type (`packages/components/src/<type>/testing/e2e.ts`, contract in
 * packages/components/src/testing/e2e.ts), found by folder like the fixtures: a new type adds no line here.
 */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { E2eDriver } from '../../packages/components/src/testing/e2e.js';
import { repoRoot } from './fixtures.mjs';

const base = join(repoRoot, 'packages/components/src');
const file = (type: string) => join(base, type, 'testing', 'e2e.ts');

/** Drivers by tag. */
export const drivers: ReadonlyMap<string, E2eDriver> = new Map(
  await Promise.all(
    readdirSync(base)
      .filter((type) => existsSync(file(type)))
      .map(async (type) => {
        const { driver } = (await import(pathToFileURL(file(type)).href)) as { driver?: E2eDriver };
        if (driver === undefined) throw new Error(`${file(type)} exports no \`driver\``);
        return [driver.tag, driver] as const;
      }),
  ),
);

/** The driver of a component tag; a component without one fails loudly. */
export function driverOf(tag: string): E2eDriver {
  const driver = drivers.get(tag);
  if (driver === undefined)
    throw new Error(`<${tag}> has no e2e driver: add packages/components/src/<type>/testing/e2e.ts`);
  return driver;
}
