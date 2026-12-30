/**
 * Fixture models for UI-level tests and the gallery: each valid fixture compiled, its components in reading order
 * and, per grading case, what a student enters through the UI to send those answers. What a component type adds to
 * that comes from its test driver (`<type>/testing/driver.ts`, see testing/driver.ts), found by glob. Framework-free:
 * no test runner, no DOM (the view is read with the engine's parser).
 */
import {
  type Answers,
  type Compilation,
  type ElementNode,
  type GroupVerdict,
  isUngradedElement,
  type Node,
} from '@astl/core';
import { parseHtml } from '@astl/engine';
import type { ComponentDriver, ComponentModel } from './driver.js';
import {
  compileFixture,
  conformanceEngine,
  type Fixture,
  fixtures,
  type GradingCase,
  type ResolvedCase,
  resolveCaseIn,
} from './fixtures.js';

export type { ComponentModel } from './driver.js';

type DriverModules = Record<string, { readonly driver?: ComponentDriver }>;

// Same spelling rule as in fixtures.ts: `import.meta.glob(` without a type argument, so new drivers are seen.
const driverModules = import.meta.glob('../*/testing/driver.ts', { eager: true }) as DriverModules;
const testDriverModules = import.meta.glob('../../../player/src/testing/components/*/testing/driver.ts', {
  eager: true,
}) as DriverModules;

const byTag = (modules: DriverModules) =>
  Object.entries(modules).map(([path, module]): [string, ComponentDriver] => {
    if (module.driver === undefined) throw new Error(`${path} exports no \`driver\``);
    return [module.driver.tag, module.driver];
  });

/** The matrix driver of every built-in component type, by tag. */
export const drivers: ReadonlyMap<string, ComponentDriver> = new Map(byTag(driverModules));

/** The built-ins' and the test-only components' (packages/player/src/testing/components/). */
const everyDriver: ReadonlyMap<string, ComponentDriver> = new Map([...drivers, ...byTag(testDriverModules)]);

/** The driver of a tag; a component without one fails loudly (it is never treated like another type). */
export function driverOf(tag: string): ComponentDriver {
  const driver = everyDriver.get(tag);
  if (driver === undefined)
    throw new Error(`<${tag}> has no test driver: add <type>/testing/driver.ts (see testing/driver.ts)`);
  return driver;
}

export interface PageModel {
  /** View page id. */
  readonly id: string;
  readonly label: string | null;
  readonly components: readonly ComponentModel[];
}

/**
 * How a grading case reaches the player. Each element's driver splits its values: what a student enters with the
 * keyboard (`inputs`), and strings the UI cannot produce (longer than their slot kind allows, unknown option or
 * category ids, flags other than `"true"`, incomplete arrangements), which go through `setAnswers`; values that are
 * not strings cannot leave a player at all and count as unanswered, so they are dropped.
 */
export interface AnswerPlan {
  readonly name: string;
  readonly case: GradingCase;
  readonly resolved: ResolvedCase;
  /** By element id: what its driver enters with the keyboard (elements left alone have none). */
  readonly inputs: Readonly<Record<string, unknown>>;
  readonly programmatic: Answers;
  /** Slots whose malformed value was dropped. */
  readonly dropped: readonly string[];
  /**
   * Programmatic values the elements reject (an unknown option id, a flag other than "true"): the player keeps what
   * its elements show, so these are never sent.
   */
  readonly rejected: readonly string[];
  /** What the player must send: what the inputs enter and what is set, except the dropped and rejected values. */
  readonly sent: Answers;
  /** Group ids per verdict the case grades to (whole document). */
  readonly verdicts: Readonly<Record<string, GroupVerdict>>;
}

export interface FixtureModel extends Compilation {
  readonly fixture: Fixture;
  /** Fixture folder name, e.g. `gap-basic`. */
  readonly name: string;
  readonly pages: readonly PageModel[];
  /** Every component in document order. */
  readonly components: readonly ComponentModel[];
  readonly plans: readonly AnswerPlan[];
  /**
   * The most informative plan the UI can enter alone (well-formed, nothing set programmatically), or, where no key
   * enters any answer (a file), any well-formed one: most different verdicts, then one with a wrong answer, then the
   * most answers. Used for one-off states (answered, snapshot, submit) and by the gallery.
   */
  readonly mixed: AnswerPlan;
}

/**
 * The case of a fixture with nothing to answer (no slots: every manifest `graded: false`, none with open slots) that
 * has no grading cases of its own: no answers, no points. It still plays every state.
 */
const NOTHING_TO_ANSWER: GradingCase = {
  name: 'nothing to answer',
  answers: {},
  expect: { score: 0, max: 0, correct: false },
};

function elementsIn(nodes: readonly Node[], test: (el: ElementNode) => boolean, out: ElementNode[] = []) {
  for (const node of nodes) {
    if (node.type !== 'element') continue;
    if (test(node)) out.push(node);
    else elementsIn(node.children, test, out);
  }
  return out;
}

function componentsOf(compilation: Compilation): { pages: PageModel[]; components: ComponentModel[] } {
  const doc = parseHtml(compilation.view).find((n): n is ElementNode => n.type === 'element');
  if (doc === undefined) throw new Error('view without <astl-doc>');
  const pageNodes = doc.children.filter(
    (n): n is ElementNode => n.type === 'element' && n.tag === 'astl-page',
  );
  // Every slot of the key by the component it belongs to, in reading order: its scoring group's, or its open slots.
  const groups = new Map<string, string[]>();
  for (const [id, slot] of Object.entries(compilation.key.slots)) {
    groups.set(slot.group, [...(groups.get(slot.group) ?? []), id]);
  }
  const manifests = new Map(conformanceEngine().manifests.map((m) => [m.tag, m]));
  const displays = new Map([...manifests.values()].map((m) => [m.tag, m.display]));
  let inline = 0;
  const components: ComponentModel[] = [];
  const pages = pageNodes.map((page, index): PageModel => {
    const found = elementsIn(page.children, (el) => displays.has(el.tag)).map((el): ComponentModel => {
      const driver = driverOf(el.tag);
      const id = el.attrs.id ?? '';
      // A worked example is no question, nor is a scratch field: the player numbers the others only.
      const example = (el.attrs.example ?? '').trim() !== '';
      const manifest = manifests.get(el.tag);
      const ungraded = manifest !== undefined && isUngradedElement(manifest, el.attrs);
      const number = displays.get(el.tag) === 'inline' && !example && !ungraded ? ++inline : 0;
      const slots = groups.get(id) ?? [];
      // Graded in parts: the groups of its slots that do not carry its own id.
      const parts = compilation.key.groups.filter((g) => g.id !== id && slots.includes(g.slots[0] ?? ''));
      // The shared fields last: a driver's model cannot replace them.
      return {
        ...driver.model(el, { lang: doc.attrs.lang ?? '' }),
        id,
        tag: el.tag,
        page: index,
        slots,
        number,
        groups: parts.map((g) => g.id),
        driver,
      };
    });
    components.push(...found);
    const label = compilation.metadata.pages[index]?.label ?? null;
    return { id: page.attrs.id ?? '', label, components: found };
  });
  return { pages, components };
}

function planOf(
  c: GradingCase,
  resolved: ResolvedCase,
  components: readonly ComponentModel[],
  compilation: Compilation,
): AnswerPlan {
  const dropped: string[] = [];
  const values = new Map<ComponentModel, Record<string, string>>();
  for (const [slot, value] of Object.entries(resolved.answers as Readonly<Record<string, unknown>>)) {
    const component = components.find((i) => i.slots.includes(slot));
    if (typeof value !== 'string' || component === undefined) {
      dropped.push(slot);
      continue;
    }
    if (value !== '') values.set(component, { ...values.get(component), [slot]: value });
  }
  const inputs: Record<string, unknown> = {};
  const programmatic: Record<string, string> = {};
  const rejected: string[] = [];
  const sent: Record<string, string> = {};
  for (const [component, own] of values) {
    const plan = component.driver.plan(component, own);
    if (plan.input !== null) inputs[component.id] = plan.input;
    Object.assign(programmatic, plan.programmatic);
    rejected.push(...plan.rejected);
    Object.assign(sent, plan.sent);
  }
  const result = conformanceEngine().grade(compilation.key, sent);
  return {
    name: c.name,
    case: c,
    resolved,
    inputs,
    programmatic,
    dropped,
    rejected,
    sent,
    verdicts: Object.fromEntries(result.groups.map((g) => [g.id, g.verdict])),
  };
}

async function modelOf(fixture: Fixture): Promise<FixtureModel> {
  const result = await compileFixture(fixture);
  if (!result.ok) throw new Error(`${fixture.id} does not compile`);
  const compilation: Compilation = {
    view: result.view,
    viewHash: result.viewHash,
    key: result.key,
    metadata: result.metadata,
  };
  const { pages, components } = componentsOf(compilation);
  const answerable = Object.keys(compilation.key.slots).length > 0;
  // A case of one interaction, of several (a Check element's), with hints used or with a teacher's points is a grading
  // option, which no keyboard plays.
  const played = fixture.grading.filter(
    (c) =>
      c.element === undefined &&
      c.elements === undefined &&
      c.hintsUsed === undefined &&
      c.external === undefined,
  );
  const cases = fixture.grading.length === 0 && !answerable ? [NOTHING_TO_ANSWER] : played;
  const plans: AnswerPlan[] = [];
  for (const c of cases)
    plans.push(planOf(c, await resolveCaseIn(c, compilation.key), components, compilation));
  // Most informative first: more different verdicts (of groups and of the slots students see, e.g. right and wrong
  // statements in one block), then a wrong answer among them, then more answers.
  const score = (p: AnswerPlan) => {
    const slots = Object.values(conformanceEngine().grade(compilation.key, p.sent).slots);
    const verdicts = [...Object.values(p.verdicts), ...slots];
    return (
      new Set(verdicts).size * 1000 + (verdicts.includes('incorrect') ? 500 : 0) + Object.keys(p.sent).length
    );
  };
  const taken = plans.filter(
    (p) => p.resolved.wellFormed && p.case.page === undefined && p.rejected.length === 0,
  );
  const typed = taken.filter((p) => Object.keys(p.programmatic).length === 0);
  const candidates = typed.some((p) => Object.keys(p.sent).length > 0) ? typed : taken;
  const mixed = candidates.reduce<AnswerPlan | undefined>(
    (best, p) => (best === undefined || score(p) > score(best) ? p : best),
    undefined,
  );
  if (mixed === undefined) throw new Error(`${fixture.id} has no well-formed grading case`);
  return { ...compilation, fixture, name: fixture.name, pages, components, plans, mixed };
}

let cache: Promise<FixtureModel[]> | undefined;

/** Models of every valid fixture, sorted by fixture id. Compiled once per module instance. */
export function fixtureModels(): Promise<FixtureModel[]> {
  cache ??= Promise.all(fixtures.filter((f) => f.valid).map(modelOf));
  return cache;
}
