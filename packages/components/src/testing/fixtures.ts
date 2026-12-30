/// <reference types="vite/client" />
/**
 * The conformance fixtures as shared test datasets for every level (engine goldens and grading, elements, player,
 * authoring kit, e2e). Files are bundled by Vite (`import.meta.glob`), so this module works in Node and browser runs.
 *
 * A fixture lives in `<type>/fixtures/<type>-<case>/`: `source.html` and `issues.json` always; valid fixtures also
 * have the goldens `view.html`, `key.json`, `meta.json` and the hand-written `grading.json`. Names containing
 * `-invalid-` are issue-only fixtures. The test-only components (packages/player/src/testing/components/<type>/,
 * outside this package so `astl conformance` of the built-ins never meets them) bring fixtures the same way.
 */

import type {
  AnswerKey,
  Answers,
  CompileResult,
  ComponentManifest,
  Engine,
  ExternalScore,
  GradeOptions,
  GroupVerdict,
  LatexConverter,
  Metadata,
  Severity,
} from '@astl/core';
import { createEngine, isStorable, type RefResolver, refResolver } from '@astl/engine';
import { latexConverter } from '@astl/engine/latex';
import { testDefinitions } from '../../../player/src/testing/components/index.js';
import { builtInStyleTemplates } from '../../../tokens/src/index.js';
import { builtInDefinitions } from '../definitions.js';

/** Secret and salt the goldens are compiled with. */
export const CONFORMANCE_SECRET = 'astrolabe-conformance-secret';
export const CONFORMANCE_SALT = 'fixture';

export interface ExpectedIssue {
  readonly code: string;
  readonly severity: Severity;
  readonly path: string;
}

/**
 * One grading case. Answer keys are refs (`g1`, `q1/a`); a string value `@q1/b` stands for the opaque id of `q1/b`.
 * Non-string values and strings longer than their slot kind allows (500 code points, 2000 for open slots) are
 * deliberately malformed: they must count as unanswered.
 */
export interface GradingCase {
  readonly name: string;
  /** Page ref (`page:p1`) for a per-page check. */
  readonly page?: string;
  /** Element ref (`q1`) for a check of one interaction. */
  readonly element?: string;
  /** Element refs for a check of several interactions at once (a Check element's questions). */
  readonly elements?: readonly string[];
  /** Hints used by element or page ref (`q1`, `page:p1`): their costs come off. */
  readonly hintsUsed?: Readonly<Record<string, number>>;
  /** What a teacher gave open answers, by ref; `{}` while nobody has (`GradeOptions.external`). */
  readonly external?: Readonly<Record<string, ExternalScore>>;
  readonly answers: Readonly<Record<string, unknown>>;
  readonly expect: {
    readonly score: number;
    readonly max: number;
    /** The points that wait for a teacher; none without `external`. */
    readonly waiting?: number;
    readonly correct: boolean;
    /** Group refs to verdicts. */
    readonly verdicts?: Readonly<Record<string, GroupVerdict>>;
  };
}

export interface Fixture {
  /** `<type>/<name>`, e.g. `gap/gap-basic`. */
  readonly id: string;
  readonly type: string;
  readonly name: string;
  /** Its folder relative to `src/testing/`: `../gap/fixtures/gap-basic/`, or a test-only component's. */
  readonly folder: string;
  /** False for issue-only fixtures (`<type>-invalid-*`). */
  readonly valid: boolean;
  readonly source: string;
  readonly issues: readonly ExpectedIssue[];
  /** Goldens; null for invalid fixtures (and before goldens are first generated). */
  readonly view: string | null;
  readonly key: AnswerKey | null;
  readonly metadata: Metadata | null;
  readonly grading: readonly GradingCase[];
}

/** A grading case with refs replaced by opaque ids, ready for `engine.grade` or a checker. */
export interface ResolvedCase {
  readonly name: string;
  /** Possibly malformed on purpose; see `wellFormed`. */
  readonly answers: Answers;
  readonly options: GradeOptions;
  /** Opaque group ids to expected verdicts. */
  readonly verdicts: Readonly<Record<string, GroupVerdict>>;
  /** True when every answer is a string a player could send (no wrong types, nothing overlong). */
  readonly wellFormed: boolean;
  readonly expect: GradingCase['expect'];
}

// Keep the call spelled exactly `import.meta.glob(` (no type argument): Vitest only skips its file-system module
// cache for modules containing that text, and a cached glob would not see new fixture files.
const files = import.meta.glob(
  ['../*/fixtures/*/*.{html,json}', '../../../player/src/testing/components/*/fixtures/*/*.{html,json}'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

function load(): Fixture[] {
  const grouped = new Map<
    string,
    { type: string; name: string; folder: string; files: Map<string, string> }
  >();
  for (const [path, content] of Object.entries(files)) {
    const match =
      /^(\.\.|\.\.\/\.\.\/\.\.\/player\/src\/testing\/components)\/([^/]+)\/fixtures\/([^/]+)\/([^/]+)$/.exec(
        path,
      );
    if (match === null) continue;
    const [, base = '', type = '', name = '', file = ''] = match;
    const id = `${type}/${name}`;
    const folder = `${base}/${type}/fixtures/${name}/`;
    const entry = grouped.get(id) ?? { type, name, folder, files: new Map<string, string>() };
    entry.files.set(file, content);
    grouped.set(id, entry);
  }
  return [...grouped.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([id, { type, name, folder, files: content }]) => {
      const json = <T>(file: string, fallback: T): T => {
        const text = content.get(file);
        return text === undefined ? fallback : (JSON.parse(text) as T);
      };
      return {
        id,
        type,
        name,
        folder,
        valid: !name.includes('-invalid-'),
        source: content.get('source.html') ?? '',
        issues: json<ExpectedIssue[]>('issues.json', []),
        view: content.get('view.html') ?? null,
        key: json<AnswerKey | null>('key.json', null),
        metadata: json<Metadata | null>('meta.json', null),
        grading: json<GradingCase[]>('grading.json', []),
      };
    });
}

/** Every fixture, sorted by id. */
export const fixtures: readonly Fixture[] = load();

export function getFixture(id: string): Fixture {
  const found = fixtures.find((f) => f.id === id);
  if (found === undefined) throw new Error(`Unknown fixture ${id}`);
  return found;
}

/** URL of a fixture's folder (a `file:` URL under Node). */
export function fixtureUrl(fixture: Fixture): URL {
  return new URL(fixture.folder, import.meta.url);
}

/** The manifest of a built-in or test-only component, by tag. */
export function manifestOf(tag: string): ComponentManifest | undefined {
  return [...builtInDefinitions, ...testDefinitions].find((d) => d.manifest.tag === tag)?.manifest;
}

/** An engine with the built-in and the test-only components, the style templates and the conformance secret. */
export function createConformanceEngine(latex: LatexConverter): Engine {
  return createEngine({
    components: [...builtInDefinitions, ...testDefinitions],
    secret: CONFORMANCE_SECRET,
    styleTemplates: builtInStyleTemplates,
    latex,
  });
}

let engine: Engine | undefined;

/** The engine the goldens are made with: it has its LaTeX converter at once, as a server does. */
export function conformanceEngine(): Engine {
  engine ??= createConformanceEngine(latexConverter);
  return engine;
}

/** Compiles a fixture source the way its goldens were made. */
export function compileFixture(fixture: Fixture, salt: string = CONFORMANCE_SALT): Promise<CompileResult> {
  return conformanceEngine().compile(fixture.source, { salt });
}

/** Opaque id of a ref under the conformance secret and salt: `g1`, `q1/a`, `page:p1`, `page:#0`. */
export const resolveRef: RefResolver = refResolver(CONFORMANCE_SECRET, CONFORMANCE_SALT);

/** Resolves a case's refs; lengths are judged as for slots other than open ones (see `resolveCaseIn`). */
export function resolveCase(c: GradingCase): Promise<ResolvedCase> {
  return resolveCaseIn(c);
}

/** `resolveCase` with the fixture's key: open slots take their longer answers and stay well-formed. */
export async function resolveCaseIn(c: GradingCase, key?: AnswerKey): Promise<ResolvedCase> {
  const answers: Record<string, unknown> = {};
  let wellFormed = true;
  for (const [ref, value] of Object.entries(c.answers)) {
    const id = await resolveRef(ref);
    const kind = key !== undefined && Object.hasOwn(key.slots, id) ? key.slots[id]?.kind : undefined;
    if (typeof value !== 'string' || !isStorable(value, kind)) wellFormed = false;
    answers[id] =
      typeof value === 'string' && value.startsWith('@') ? await resolveRef(value.slice(1)) : value;
  }
  const verdicts: Record<string, GroupVerdict> = {};
  for (const [ref, verdict] of Object.entries(c.expect.verdicts ?? {}))
    verdicts[await resolveRef(ref)] = verdict;
  return {
    name: c.name,
    answers: answers as Answers,
    options: await optionsOf(c),
    verdicts,
    wellFormed,
    expect: c.expect,
  };
}

/** A case's grade options with its refs resolved. */
async function optionsOf(c: GradingCase): Promise<GradeOptions> {
  const options: {
    page?: string;
    element?: string;
    elements?: string[];
    hintsUsed?: Record<string, number>;
    external?: Record<string, ExternalScore>;
  } = {};
  if (c.page !== undefined) options.page = await resolveRef(c.page);
  if (c.element !== undefined) options.element = await resolveRef(c.element);
  if (c.elements !== undefined) options.elements = await Promise.all(c.elements.map(resolveRef));
  if (c.hintsUsed !== undefined) {
    const used: Record<string, number> = {};
    for (const [ref, n] of Object.entries(c.hintsUsed)) used[await resolveRef(ref)] = n;
    options.hintsUsed = used;
  }
  if (c.external !== undefined) {
    const given: Record<string, ExternalScore> = {};
    for (const [ref, score] of Object.entries(c.external)) given[await resolveRef(ref)] = score;
    options.external = given;
  }
  return options;
}
