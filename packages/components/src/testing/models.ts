/**
 * Fixture models for UI-level tests and the gallery: each valid fixture compiled, its components in reading order
 * and, per grading case, what a student enters through the UI to send those answers. Framework-free: no test
 * runner, no DOM (the view is read with the engine's parser).
 */
import {
  type Answers,
  type Compilation,
  type ElementNode,
  FLAG_SELECTED,
  type GroupVerdict,
  MAX_ANSWER_LENGTH,
  type Node,
} from '@astrolabe/core';
import { parseHtml } from '@astrolabe/engine';
import {
  compileFixture,
  conformanceEngine,
  type Fixture,
  fixtures,
  type GradingCase,
  type ResolvedCase,
  resolveCase,
} from './fixtures.js';

export type ComponentKind = 'gap' | 'single' | 'multiple' | 'order';

export interface ComponentModel {
  /** Opaque element id, also the id of its scoring group. */
  readonly id: string;
  readonly tag: string;
  readonly kind: ComponentKind;
  /** 0-based page index. */
  readonly page: number;
  /** Slots of the element's key group, in order. */
  readonly slots: readonly string[];
  /** Option ids (choices) or item ids (orders) in view order. */
  readonly options: readonly string[];
  /** Position among inline components of the document (1-based), as the player numbers them; 0 = block. */
  readonly number: number;
}

export interface PageModel {
  /** View page id. */
  readonly id: string;
  readonly label: string | null;
  readonly components: readonly ComponentModel[];
}

/**
 * How a grading case reaches the player. Gaps are typed, options are picked or ticked, order items are moved into
 * a complete arrangement; strings the UI cannot produce (longer than MAX_ANSWER_LENGTH, unknown option ids, flags
 * other than `"true"`, incomplete arrangements) go through `setAnswers`; values that are not strings cannot leave a
 * player at all and count as unanswered, so they are dropped.
 */
export interface AnswerPlan {
  readonly name: string;
  readonly case: GradingCase;
  readonly resolved: ResolvedCase;
  /** Gap id to typed text. */
  readonly typed: Readonly<Record<string, string>>;
  /** Single choice id to the option id picked. */
  readonly picked: Readonly<Record<string, string>>;
  /** Option ids ticked in multiple choices. */
  readonly ticked: readonly string[];
  /** Order id to the item ids the student arranges, by position. */
  readonly arranged: Readonly<Record<string, readonly string[]>>;
  readonly programmatic: Answers;
  /** Slots whose malformed value was dropped. */
  readonly dropped: readonly string[];
  /**
   * Programmatic values the elements reject (an unknown option id, a flag other than "true"): the player keeps what
   * its elements show, so these are never sent.
   */
  readonly rejected: readonly string[];
  /** What the player must send: everything above except the dropped and rejected values. */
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
   * The most informative plan the UI can enter alone (well-formed, nothing set programmatically): most different
   * verdicts, then one with a wrong answer, then the most answers. Used for one-off states (answered, snapshot,
   * submit) and by the gallery.
   */
  readonly mixed: AnswerPlan;
}

/** True when `order` holds every id of `ids` exactly once: what an order element shows and sends. */
export function isArrangement(order: readonly string[], ids: readonly string[]): boolean {
  const known = new Set(ids);
  return (
    order.length === ids.length && new Set(order).size === ids.length && order.every((id) => known.has(id))
  );
}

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
  const groups = new Map(compilation.key.groups.map((g) => [g.id, g.slots]));
  const displays = new Map(conformanceEngine().manifests.map((m) => [m.tag, m.display]));
  let inline = 0;
  const components: ComponentModel[] = [];
  const pages = pageNodes.map((page, index): PageModel => {
    const found = elementsIn(page.children, (el) => displays.has(el.tag)).map((el): ComponentModel => {
      const id = el.attrs.id ?? '';
      const options = el.children
        .filter(
          (n): n is ElementNode => n.type === 'element' && (n.tag === 'astl-option' || n.tag === 'astl-item'),
        )
        .map((o) => o.attrs.id ?? '');
      const kind: ComponentKind =
        el.tag === 'astl-gap'
          ? 'gap'
          : el.tag === 'astl-order'
            ? 'order'
            : Object.hasOwn(el.attrs, 'multiple')
              ? 'multiple'
              : 'single';
      return {
        id,
        tag: el.tag,
        kind,
        page: index,
        slots: groups.get(id) ?? [],
        options,
        number: displays.get(el.tag) === 'inline' ? ++inline : 0,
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
  const typed: Record<string, string> = {};
  const picked: Record<string, string> = {};
  const ticked: string[] = [];
  const programmatic: Record<string, string> = {};
  const dropped: string[] = [];
  const placed = new Map<ComponentModel, Map<string, string>>();
  const owner = (slot: string) => components.find((i) => i.slots.includes(slot));
  for (const [slot, value] of Object.entries(resolved.answers as Readonly<Record<string, unknown>>)) {
    const component = owner(slot);
    if (typeof value !== 'string' || component === undefined) {
      dropped.push(slot);
      continue;
    }
    if (value === '') continue;
    if (component.kind === 'gap' && value.length <= MAX_ANSWER_LENGTH) typed[slot] = value;
    else if (component.kind === 'single' && component.options.includes(value)) picked[slot] = value;
    else if (component.kind === 'multiple' && value === FLAG_SELECTED) ticked.push(slot);
    else if (component.kind === 'order')
      placed.set(component, (placed.get(component) ?? new Map()).set(slot, value));
    else programmatic[slot] = value;
  }
  // Moving items always gives a complete arrangement: anything else can only be set.
  const arranged: Record<string, string[]> = {};
  for (const [component, values] of placed) {
    const order = component.slots.map((slot) => values.get(slot) ?? '');
    if (isArrangement(order, component.options)) arranged[component.id] = order;
    else for (const [slot, value] of values) programmatic[slot] = value;
  }
  // Gaps show any string (an overlong one too); choices show only option ids and "true" flags; orders only complete
  // arrangements.
  const rejected = Object.keys(programmatic).filter((slot) => owner(slot)?.kind !== 'gap');
  const accepted = Object.fromEntries(
    Object.entries(programmatic).filter(([slot]) => !rejected.includes(slot)),
  );
  const sent: Record<string, string> = { ...typed, ...picked, ...accepted };
  for (const option of ticked) sent[option] = FLAG_SELECTED;
  for (const [id, order] of Object.entries(arranged)) {
    const slots = components.find((i) => i.id === id)?.slots ?? [];
    slots.forEach((slot, k) => {
      sent[slot] = order[k] ?? '';
    });
  }
  const result = conformanceEngine().grade(compilation.key, sent);
  return {
    name: c.name,
    case: c,
    resolved,
    typed,
    picked,
    ticked,
    arranged,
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
  const plans: AnswerPlan[] = [];
  for (const c of fixture.grading) plans.push(planOf(c, await resolveCase(c), components, compilation));
  // Most informative first: more different verdicts, then a wrong answer among them, then more answers.
  const score = (p: AnswerPlan) => {
    const verdicts = Object.values(p.verdicts);
    return (
      new Set(verdicts).size * 1000 + (verdicts.includes('incorrect') ? 500 : 0) + Object.keys(p.sent).length
    );
  };
  const candidates = plans.filter(
    (p) => p.resolved.wellFormed && p.case.page === undefined && Object.keys(p.programmatic).length === 0,
  );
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
