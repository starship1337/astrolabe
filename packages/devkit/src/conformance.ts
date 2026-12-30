/**
 * Conformance fixtures on disk: the checks of the components conformance test (goldens, determinism, the engine's
 * leak probe, grading cases and their coverage), for any folder of fixtures and any engine or port under test.
 *
 * A fixture folder holds `source.html` and `issues.json`; valid fixtures (names without `-invalid-`) also hold the
 * goldens `view.html`, `key.json`, `meta.json` and the hand-written `grading.json`. Goldens are compiled with
 * CONFORMANCE_SECRET and CONFORMANCE_SALT. `checkFixture` is pure; `runConformance` adds the file system.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative, sep } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import {
  type AnswerKey,
  type Answers,
  type Engine,
  type ExternalScore,
  type GradeResult,
  type GroupVerdict,
  isOpaqueId,
  type Node,
} from '@astl/core';
import { isStorable, leakProbe, parseHtml, type RefResolver, refResolver } from '@astl/engine';

export const CONFORMANCE_SECRET = 'astrolabe-conformance-secret';
export const CONFORMANCE_SALT = 'fixture';

/** Files a fixture may hold. */
export const FIXTURE_FILES: readonly string[] = [
  'source.html',
  'issues.json',
  'view.html',
  'key.json',
  'meta.json',
  'grading.json',
];

/** One grading case (`grading.json`): refs such as `g1`, `q1/a`, `page:p1`; a value `@q1/b` is the id of `q1/b`. */
export interface GradingCase {
  readonly name: string;
  readonly page?: string;
  /** Element ref (`q1`) for a check of one interaction. */
  readonly element?: string;
  /** Element refs for a check of several interactions at once (a Check element's questions). */
  readonly elements?: readonly string[];
  /** Hints used by element or page ref (`q1`, `page:p1`): their costs come off. */
  readonly hintsUsed?: Readonly<Record<string, number>>;
  /** What a teacher gave open answers, by ref: `{ "points": 1, "by": "teacher" }`; `{}` while nobody has. */
  readonly external?: Readonly<Record<string, ExternalScore>>;
  readonly answers: Readonly<Record<string, unknown>>;
  readonly expect: {
    readonly score: number;
    readonly max: number;
    /** The points that wait for a teacher; none without `external`. */
    readonly waiting?: number;
    readonly correct: boolean;
    readonly verdicts?: Readonly<Record<string, GroupVerdict>>;
  };
}

export interface FixtureCheck {
  /** Why the fixture does not conform; empty when it does. */
  readonly failures: readonly string[];
  /** Goldens to write (file name to content): missing ones, and with `update` the ones that differ. */
  readonly goldens: Readonly<Record<string, string>>;
}

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

function sameJson(expected: string, actual: string): boolean {
  try {
    return isDeepStrictEqual(JSON.parse(expected), JSON.parse(actual));
  } catch {
    return false;
  }
}

function opaqueIdsOnly(nodes: readonly Node[]): boolean {
  return nodes.every(
    (n) =>
      n.type === 'text' ||
      ((n.attrs.id === undefined || isOpaqueId(n.attrs.id)) && opaqueIdsOnly(n.children)),
  );
}

async function resolveAnswers(c: GradingCase, resolve: RefResolver, key: AnswerKey) {
  const answers: Record<string, unknown> = {};
  let wellFormed = true;
  for (const [ref, value] of Object.entries(c.answers)) {
    const id = await resolve(ref);
    // Open slots take longer answers than the other kinds, and a drawing slot only drawings.
    const kind = Object.hasOwn(key.slots, id) ? key.slots[id]?.kind : undefined;
    if (typeof value !== 'string' || !isStorable(value, kind)) wellFormed = false;
    answers[id] = typeof value === 'string' && value.startsWith('@') ? await resolve(value.slice(1)) : value;
  }
  const options: {
    page?: string;
    element?: string;
    elements?: string[];
    hintsUsed?: Record<string, number>;
    external?: Record<string, ExternalScore>;
  } = {};
  if (c.page !== undefined) options.page = await resolve(c.page);
  if (c.element !== undefined) options.element = await resolve(c.element);
  if (c.elements !== undefined) options.elements = await Promise.all(c.elements.map((ref) => resolve(ref)));
  if (c.hintsUsed !== undefined) {
    const used: Record<string, number> = {};
    for (const [ref, n] of Object.entries(c.hintsUsed)) used[await resolve(ref)] = n;
    options.hintsUsed = used;
  }
  if (c.external !== undefined) {
    const given: Record<string, ExternalScore> = {};
    for (const [ref, score] of Object.entries(c.external)) given[await resolve(ref)] = score;
    options.external = given;
  }
  // Malformed answers are passed on as they are: the engine must count them as unanswered.
  return { answers: answers as Answers, options, wellFormed };
}

/**
 * Checks one fixture against `engine` (which must be created with CONFORMANCE_SECRET). `name` is the folder name;
 * `files` maps file names to contents.
 */
export async function checkFixture(
  name: string,
  files: ReadonlyMap<string, string>,
  engine: Engine,
  options: { readonly update?: boolean } = {},
): Promise<FixtureCheck> {
  const failures: string[] = [];
  const goldens: Record<string, string> = {};
  const golden = (file: string, actual: string, same: (a: string, b: string) => boolean) => {
    const expected = files.get(file);
    if (expected !== undefined && same(expected, actual)) return;
    if (expected === undefined || options.update) goldens[file] = actual;
    else failures.push(`${file} differs from the compiled output`);
  };
  const source = files.get('source.html');
  if (source === undefined) return { failures: ['source.html is missing'], goldens };
  const valid = !name.includes('-invalid-');

  const result = await engine.compile(source, { salt: CONFORMANCE_SALT });
  const issues = result.issues.map((i) => ({ code: i.code, severity: i.severity, path: i.at.path }));
  golden('issues.json', json(issues), sameJson);
  if (result.ok !== valid) {
    const codes = issues.filter((i) => i.severity === 'error').map((i) => i.code);
    failures.push(
      valid ? `does not compile (${codes.join(', ')})` : 'compiles, but an -invalid- fixture must not',
    );
  }
  if (!valid || !result.ok) return { failures, goldens };

  golden('view.html', result.view, (a, b) => a === b);
  golden('key.json', json(result.key), sameJson);
  golden('meta.json', json(result.metadata), sameJson);
  const again = await engine.compile(source, { salt: CONFORMANCE_SALT });
  if (
    !again.ok ||
    again.view !== result.view ||
    JSON.stringify(again.key) !== JSON.stringify(result.key) ||
    JSON.stringify(again.metadata) !== JSON.stringify(result.metadata)
  ) {
    failures.push('compiling twice gives different output');
  }
  for (const leak of leakProbe(source, result.view, engine.manifests)) {
    failures.push(`leak: <${leak.tag}${leak.element ? `#${leak.element}` : ''}> ${leak.kind} ${leak.detail}`);
  }
  if (!opaqueIdsOnly(parseHtml(result.view))) failures.push('the view contains ids that are not opaque');

  // Only components of `graded: false` types without open slots: no answers, so grading cases are optional. Open slots
  // (stored for the teacher, never graded) are answers to enter all the same: they need cases, without point rules.
  const scored = result.key.groups.length > 0;
  const open = result.metadata.open;
  const text = files.get('grading.json');
  if (text === undefined) {
    if (scored) {
      failures.push(
        'grading.json is missing: add cases for empty, all correct, all wrong and malformed answers',
      );
    } else if (open.length > 0) {
      failures.push('grading.json is missing: add an empty case and one that answers every open slot');
    }
    return { failures, goldens };
  }
  let cases: GradingCase[];
  try {
    cases = JSON.parse(text) as GradingCase[];
  } catch {
    failures.push('grading.json is not valid JSON');
    return { failures, goldens };
  }
  const resolve = refResolver(CONFORMANCE_SECRET, CONFORMANCE_SALT);
  const seen: { result: GradeResult; wellFormed: boolean; answered: boolean; open: boolean }[] = [];
  for (const c of cases) {
    const { answers, options: gradeOptions, wellFormed } = await resolveAnswers(c, resolve, result.key);
    const graded = engine.grade(result.key, answers, gradeOptions);
    const { score, max, correct, waiting = 0 } = c.expect;
    const waits = graded.openPoints?.waiting ?? 0;
    if (waits !== waiting) {
      failures.push(`case "${c.name}": ${waits} points wait for a teacher, expected ${waiting}`);
    }
    if (graded.score !== score || graded.max !== max || graded.correct !== correct) {
      failures.push(
        `case "${c.name}": ${graded.score} of ${graded.max} (correct: ${graded.correct}), expected ${score} of ${max} (correct: ${correct})`,
      );
    }
    for (const [ref, verdict] of Object.entries(c.expect.verdicts ?? {})) {
      const id = await resolve(ref);
      const actual = graded.groups.find((g) => g.id === id)?.verdict ?? 'missing';
      if (actual !== verdict) failures.push(`case "${c.name}": ${ref} is ${actual}, expected ${verdict}`);
    }
    const written = (id: string) => typeof answers[id] === 'string' && answers[id] !== '';
    seen.push({
      result: graded,
      wellFormed,
      answered: Object.keys(c.answers).length > 0,
      open: wellFormed && open.length > 0 && open.every(written),
    });
  }
  if (open.length > 0) {
    if (!seen.some((s) => !s.answered)) failures.push('grading.json needs an empty case');
    if (!seen.some((s) => s.open)) failures.push('grading.json needs a case that answers every open slot');
  }
  if (!scored) return { failures, goldens };
  const every = (r: GradeResult, verdict: 'empty' | 'incorrect') =>
    r.counts.total > 0 && r.counts[verdict] === r.counts.total;
  const coverage: [string, boolean][] = [
    ['an empty case', seen.some((s) => !s.answered && every(s.result, 'empty'))],
    ['an all-correct case', seen.some((s) => s.result.correct)],
    ['an all-wrong case', seen.some((s) => every(s.result, 'incorrect'))],
    ['a malformed case', seen.some((s) => !s.wellFormed)],
  ];
  for (const [what, covered] of coverage) if (!covered) failures.push(`grading.json needs ${what}`);
  return { failures, goldens };
}

export interface FixtureOutcome extends FixtureCheck {
  /** Folder path relative to the run's root, with `/` separators. */
  readonly id: string;
  /** Golden files written by this run. */
  readonly written: readonly string[];
}

/**
 * Folders under `root` that contain a `source.html`, sorted. Folders named node_modules or dist inside `root` are
 * skipped; `root` itself may sit in node_modules, as the built-in fixtures do when the components come from npm.
 */
export async function findFixtures(root: string): Promise<string[]> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && e.name === 'source.html')
    .map((e) => e.parentPath)
    .filter((dir) => {
      const parts = relative(root, dir).split(sep);
      return !parts.includes('node_modules') && !parts.includes('dist');
    })
    .sort();
}

/** Checks every fixture under `root` and writes the goldens it should (missing ones; with `update`, changed ones). */
export async function runConformance(
  root: string,
  engine: Engine,
  options: { readonly update?: boolean } = {},
): Promise<FixtureOutcome[]> {
  const outcomes: FixtureOutcome[] = [];
  for (const dir of await findFixtures(root)) {
    const files = new Map<string, string>();
    for (const file of FIXTURE_FILES) {
      const content = await readFile(join(dir, file), 'utf8').catch(() => undefined);
      if (content !== undefined) files.set(file, content);
    }
    const name = basename(dir);
    const check = await checkFixture(name, files, engine, options);
    const failures = [...check.failures];
    // `<type>/fixtures/<type>-<case>`, as in the built-in components.
    const parent = dirname(dir);
    if (basename(parent) === 'fixtures' && !name.startsWith(`${basename(dirname(parent))}-`)) {
      failures.unshift(`the folder name must start with "${basename(dirname(parent))}-"`);
    }
    const written: string[] = [];
    for (const [file, content] of Object.entries(check.goldens)) {
      await writeFile(join(dir, file), content);
      written.push(file);
    }
    outcomes.push({
      id: relative(root, dir).split(sep).join('/'),
      failures,
      goldens: check.goldens,
      written,
    });
  }
  return outcomes;
}
