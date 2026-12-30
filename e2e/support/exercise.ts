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
  type MessageParams,
  type Node,
  roundScore,
} from '../../packages/core/dist/index.js';
import {
  createEngine,
  isStorable,
  parseHtml,
  type RefResolver,
  refResolver,
} from '../../packages/engine/dist/index.js';
import { latexConverter } from '../../packages/engine/dist/latex.js';
import { playerMessages } from '../../packages/player/dist/messages.js';
import helpEn from '../../packages/player/src/messages/help/en.json' with { type: 'json' };
import helpPl from '../../packages/player/src/messages/help/pl.json' with { type: 'json' };
import rubricEn from '../../packages/player/src/messages/rubric/en.json' with { type: 'json' };
import rubricPl from '../../packages/player/src/messages/rubric/pl.json' with { type: 'json' };
import { testDefinitions } from '../../packages/player/src/testing/components/index.js';
import { driverOf } from './drivers.js';
import type { Fixture } from './fixtures.mjs';

/** = IN_BROWSER_SECRET of packages/astrolabe/src/engine.ts; astrolabe.js uses it with the page path as salt. */
export const IN_BROWSER_SECRET = 'astrolabe-in-browser-key';

const engines = new Map<string, Engine>();

/** The built-in components and the test-only ones, as the e2e pages and the fixture backend register them. */
export function engineFor(secret: string): Engine {
  let engine = engines.get(secret);
  if (engine === undefined) {
    engine = createEngine({
      components: [...builtInDefinitions, ...testDefinitions],
      secret,
      latex: latexConverter,
    });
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
  /** Open slots (of ungraded types, for the teacher) and how many of them `answers` fills. */
  readonly open: { readonly slots: number; readonly answered: number };
}

/**
 * Slot ids of the key that no scoring group holds and an ungraded type's element has: the open answers for the teacher.
 * An opinion's slots are open too, but it is answered, not marked: the result says nothing of them. Nor of a file: the
 * fixtures' pages have no place for one, and a question that asks for it takes no answer there.
 */
export function openSlotsOf(exercise: Exercise): string[] {
  const grouped = new Set(exercise.key.groups.flatMap((g) => g.slots));
  const ungraded = new Set(exercise.engine.manifests.filter((m) => !m.graded).map((m) => m.tag));
  const forTeacher = new Set(
    componentsOf(exercise)
      .filter((c) => ungraded.has(c.element.tag))
      .flatMap((c) => c.slots),
  );
  return Object.entries(exercise.key.slots)
    .filter(([id, { kind }]) => !grouped.has(id) && forTeacher.has(id) && kind !== 'file')
    .map(([id]) => id);
}

/** The component elements of a view with their slots in the key: their group's, or their open slots. */
function componentsOf(
  exercise: Exercise,
): { readonly element: ElementNode; readonly slots: readonly string[] }[] {
  const tags = new Set(exercise.engine.manifests.map((m) => m.tag));
  const groups = new Map<string, string[]>();
  for (const [id, slot] of Object.entries(exercise.key.slots)) {
    groups.set(slot.group, [...(groups.get(slot.group) ?? []), id]);
  }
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
 * The grading cases a player can reproduce: whole-attempt cases, without what a teacher gave, whose answers are strings
 * a student can type or pick, as each component's driver says (`playable`); empty strings are unanswered. A fixture
 * without graded components (every manifest `graded: false`) and without cases is played with nothing to answer.
 */
export async function playableCases(fixture: Fixture, exercise: Exercise): Promise<Play[]> {
  const components = componentsOf(exercise).map((c) => ({ ...c, driver: driverOf(c.element.tag) }));
  const open = openSlotsOf(exercise);
  const plays: Play[] = [];
  next: for (const c of fixture.grading) {
    if (
      c.page !== undefined ||
      c.element !== undefined ||
      c.elements !== undefined ||
      c.hintsUsed !== undefined ||
      c.external !== undefined
    )
      continue;
    const values: Record<string, string> = {};
    for (const [ref, value] of Object.entries(c.answers)) {
      const id = await exercise.resolve(ref);
      const kind = Object.hasOwn(exercise.key.slots, id) ? exercise.key.slots[id]?.kind : undefined;
      // What keys cannot type (an overlong text, a tab or a line break) is left to the other test levels.
      if (typeof value !== 'string' || !isStorable(value, kind) || /[\t\n\r]/.test(value)) continue next;
      if (value === '') continue;
      values[id] = value.startsWith('@') ? await exercise.resolve(value.slice(1)) : value;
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
    const answered = open.filter((id) => (answers[id] ?? '') !== '').length;
    plays.push({
      name: c.name,
      answers,
      verdicts,
      expect: c.expect,
      result,
      open: { slots: open.length, answered },
    });
  }
  if (plays.length === 0 && fixture.grading.length === 0 && Object.keys(exercise.key.slots).length === 0) {
    const result = exercise.engine.grade(exercise.key, {});
    const expect = { score: 0, max: 0, correct: false };
    const none = { slots: 0, answered: 0 };
    plays.push({ name: 'nothing to answer', answers: {}, verdicts: {}, expect, result, open: none });
  }
  return plays;
}

const i18n = createI18n({
  catalogs: [
    ...playerMessages,
    // The strings of the help module (its rows' labels and Checks) and of the rubrics', in the player's namespace.
    { namespace: 'astl.player', locale: 'en', messages: helpEn },
    { namespace: 'astl.player', locale: 'pl', messages: helpPl },
    { namespace: 'astl.player', locale: 'en', messages: rubricEn },
    { namespace: 'astl.player', locale: 'pl', messages: rubricPl },
    ...builtInEditors.flatMap((editor) => editor.messages ?? []),
  ],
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
