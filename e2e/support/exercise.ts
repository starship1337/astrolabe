/**
 * What the tests know about an exercise, computed in Node: it is compiled exactly as the page (astrolabe.js) or the
 * server does it, with the same secret and salt, so opaque ids, keys and grades match the browser's.
 */

import { builtInDefinitions } from '../../packages/components/dist/definitions.js';
import { builtInEditors } from '../../packages/components/dist/editors.js';
import {
  type AnswerKey,
  type Answers,
  createI18n,
  type ElementNode,
  type Engine,
  type GradeResult,
  type GroupVerdict,
  MAX_ANSWER_LENGTH,
  type MessageParams,
  type Node,
  roundScore,
} from '../../packages/core/dist/index.js';
import { createEngine, parseHtml, type RefResolver, refResolver } from '../../packages/engine/dist/index.js';
import { playerMessages } from '../../packages/player/dist/messages.js';
import { driverOf } from './drivers.js';
import type { Fixture } from './fixtures.mjs';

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

/** The component elements of a view with the slots of their key group (none for ungraded types). */
function componentsOf(
  exercise: Exercise,
): { readonly element: ElementNode; readonly slots: readonly string[] }[] {
  const tags = new Set(exercise.engine.manifests.map((m) => m.tag));
  const groups = new Map(exercise.key.groups.map((g) => [g.id, g.slots]));
  const out: { element: ElementNode; slots: readonly string[] }[] = [];
  const walk = (nodes: readonly Node[]): void => {
    for (const node of nodes) {
      if (node.type !== 'element') continue;
      if (tags.has(node.tag)) out.push({ element: node, slots: groups.get(node.attrs.id ?? '') ?? [] });
      else walk(node.children);
    }
  };
  walk(parseHtml(exercise.view));
  return out;
}

/**
 * The grading cases a player can reproduce: whole-attempt cases whose answers are strings a student can type or
 * pick, as each component's driver says (`playable`); empty strings are unanswered. A fixture without graded
 * components (every manifest `graded: false`) and without cases is played with nothing to answer.
 */
export async function playableCases(fixture: Fixture, exercise: Exercise): Promise<Play[]> {
  const components = componentsOf(exercise).map((c) => ({ ...c, driver: driverOf(c.element.tag) }));
  const plays: Play[] = [];
  next: for (const c of fixture.grading) {
    if (c.page !== undefined) continue;
    const values: Record<string, string> = {};
    for (const [ref, value] of Object.entries(c.answers)) {
      // What keys cannot type (an overlong text, a tab or a line break) is left to the other test levels.
      if (typeof value !== 'string' || value.length > MAX_ANSWER_LENGTH || /[\t\n\r]/.test(value))
        continue next;
      if (value === '') continue;
      values[await exercise.resolve(ref)] = value.startsWith('@')
        ? await exercise.resolve(value.slice(1))
        : value;
    }
    const answers: Record<string, string> = {};
    for (const { element, slots, driver } of components) {
      const own = Object.fromEntries(
        slots.flatMap((slot) => {
          const value = values[slot];
          return value === undefined ? [] : [[slot, value] as const];
        }),
      );
      if (Object.keys(own).length === 0) continue;
      const entered = driver.playable(element, own);
      if (entered === null) continue next;
      Object.assign(answers, entered);
    }
    const verdicts: Record<string, GroupVerdict> = {};
    for (const [ref, verdict] of Object.entries(c.expect.verdicts ?? {})) {
      verdicts[await exercise.resolve(ref)] = verdict as GroupVerdict;
    }
    const result = exercise.engine.grade(exercise.key, answers);
    plays.push({ name: c.name, answers, verdicts, expect: c.expect, result });
  }
  if (plays.length === 0 && fixture.grading.length === 0 && exercise.key.groups.length === 0) {
    const result = exercise.engine.grade(exercise.key, {});
    const expect = { score: 0, max: 0, correct: false };
    plays.push({ name: 'nothing to answer', answers: {}, verdicts: {}, expect, result });
  }
  return plays;
}

const i18n = createI18n({
  catalogs: [...playerMessages, ...builtInEditors.flatMap((editor) => editor.messages ?? [])],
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
