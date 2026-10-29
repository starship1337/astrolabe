/**
 * What the tests know about an exercise, computed in Node: it is compiled exactly as the page (astrolabe.js) or the
 * server does it, with the same secret and salt, so opaque ids, keys and grades match the browser's.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { builtInDefinitions } from '../../packages/components/dist/definitions.js';
import {
  type AnswerKey,
  type Answers,
  createI18n,
  type Engine,
  type GradeResult,
  type GroupVerdict,
  type MessageParams,
  type Node,
  roundScore,
} from '../../packages/core/dist/index.js';
import { createEngine, parseHtml, type RefResolver, refResolver } from '../../packages/engine/dist/index.js';
import { type Fixture, repoRoot } from './fixtures.mjs';

/** = IN_BROWSER_SECRET of packages/astrolabe/src/engine.ts; astrolabe.js uses it with the page path as salt. */
export const IN_BROWSER_SECRET = 'astrolabe-in-browser-key';

const engines = new Map<string, Engine>();

export function engineFor(secret: string): Engine {
  let engine = engines.get(secret);
  if (engine === undefined) {
    engine = createEngine({ components: builtInDefinitions, secret });
    engines.set(secret, engine);
  }
  return engine;
}

export interface Exercise {
  readonly source: string;
  readonly view: string;
  readonly key: AnswerKey;
  readonly engine: Engine;
  /** Fixture refs (`g1`, `q1/a`, `page:p1`) to the opaque ids of this compile. */
  readonly resolve: RefResolver;
}

export async function compileExercise(source: string, secret: string, salt: string): Promise<Exercise> {
  const engine = engineFor(secret);
  const result = await engine.compile(source, { salt });
  if (!result.ok) throw new Error(`does not compile: ${result.issues.map((i) => i.code).join(', ')}`);
  return { source, view: result.view, key: result.key, engine, resolve: refResolver(secret, salt) };
}

/** A grading case as a student can enter it with the keyboard. */
export interface Play {
  readonly name: string;
  /**
   * What the player sends: typed text, the picked option of a single choice, `true` for each ticked option, the
   * category of each sorted card.
   */
  readonly answers: Answers;
  /** Opaque group ids to the verdicts grading.json expects. */
  readonly verdicts: Readonly<Record<string, GroupVerdict>>;
  readonly expect: { readonly score: number; readonly max: number; readonly correct: boolean };
  /** The engine's full result for `answers` (counts for the result summary). */
  readonly result: GradeResult;
}

/** The answers of a true/false statement: the fixed values its radios send, not opaque option ids. */
const STATEMENT_VALUES: ReadonlySet<string> = new Set(['true', 'false']);

/** Order lists of a view: the element (and scoring group) id and the item ids in view order. */
function ordersOf(view: string): { readonly id: string; readonly items: readonly string[] }[] {
  const out: { id: string; items: string[] }[] = [];
  const walk = (nodes: readonly Node[]): void => {
    for (const node of nodes) {
      if (node.type !== 'element') continue;
      if (node.tag !== 'astl-order') walk(node.children);
      else
        out.push({
          id: node.attrs.id ?? '',
          items: node.children.flatMap((c) =>
            c.type === 'element' && c.tag === 'astl-item' ? [c.attrs.id ?? ''] : [],
          ),
        });
    }
  };
  walk(parseHtml(view));
  return out;
}

/**
 * The grading cases a player can reproduce: whole-attempt cases whose answers are strings a student can type or
 * pick (choice answers are option refs `@q1/b`, or `true` / `false` for statements). Flag values other than `true`
 * mean "not ticked", which is what a player sends for them anyway. An order list sends a complete arrangement of its
 * items, or nothing.
 */
export async function playableCases(fixture: Fixture, exercise: Exercise): Promise<Play[]> {
  const plays: Play[] = [];
  next: for (const c of fixture.grading) {
    if (c.page !== undefined) continue;
    const answers: Record<string, string> = {};
    for (const [ref, value] of Object.entries(c.answers)) {
      if (typeof value !== 'string' || value.length > 500 || /[\t\n\r]/.test(value)) continue next;
      const id = await exercise.resolve(ref);
      const kind = exercise.key.slots[id]?.kind;
      if (kind === 'flag') {
        if (value === 'true') answers[id] = value;
      } else if (kind === 'choice') {
        if (value.startsWith('@')) answers[id] = await exercise.resolve(value.slice(1));
        else if (STATEMENT_VALUES.has(value)) answers[id] = value;
        else continue next;
      } else if (kind !== undefined && value !== '') {
        answers[id] = value;
      }
    }
    // Order slots are the items, answered with their 1-based positions: all of them, each its own, or none.
    for (const order of ordersOf(exercise.view)) {
      const placed = order.items.map((item) => answers[item] ?? '');
      const wanted = order.items.map((_, k) => String(k + 1));
      const complete = [...placed].sort().join() === [...wanted].sort().join();
      if (placed.some((position) => position !== '') && !complete) continue next;
    }
    const verdicts: Record<string, GroupVerdict> = {};
    for (const [ref, verdict] of Object.entries(c.expect.verdicts ?? {})) {
      verdicts[await exercise.resolve(ref)] = verdict as GroupVerdict;
    }
    const result = exercise.engine.grade(exercise.key, answers);
    plays.push({ name: c.name, answers, verdicts, expect: c.expect, result });
  }
  return plays;
}

const catalog = (path: string): Record<string, string> =>
  JSON.parse(readFileSync(join(repoRoot, path), 'utf8')) as Record<string, string>;

const CATALOGS = [
  ['astl.player', 'packages/player/src/messages'],
  ['astl.gap', 'packages/components/src/gap/messages'],
  ['astl.choice', 'packages/components/src/choice/messages'],
  ['astl.select', 'packages/components/src/select/messages'],
  ['astl.true-false', 'packages/components/src/true-false/messages'],
  ['astl.order', 'packages/components/src/order/messages'],
  ['astl.categorise', 'packages/components/src/categorise/messages'],
] as const;

const i18n = createI18n({
  catalogs: CATALOGS.flatMap(([namespace, dir]) =>
    (['en', 'pl'] as const).map((locale) => ({
      namespace,
      locale,
      messages: catalog(`${dir}/${locale}.json`),
    })),
  ),
});

/** A UI string of the player (or of `namespace`) as the player formats it, from the catalogs: English by default. */
export function ui(key: string, params?: MessageParams, namespace = 'astl.player', locale = 'en'): string {
  return i18n.t(locale, namespace, key, params);
}

export function scoreText(result: { readonly score: number; readonly max: number }, locale = 'en'): string {
  return ui(
    'result.score',
    { score: roundScore(result.score), max: roundScore(result.max) },
    'astl.player',
    locale,
  );
}
