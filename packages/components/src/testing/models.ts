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
  textContent,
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

/**
 * `select`: one option picked from a drop-down or a search list inside text (answered like a single choice).
 * `true-false`: one radio pair per statement, each answered `true` or `false`.
 * `categorise`: cards sorted into groups, each card answered with the id of its group.
 */
export type ComponentKind = 'gap' | 'single' | 'multiple' | 'select' | 'true-false' | 'categorise';

/** Kinds by tag; any other component is a choice, single or `multiple`. */
const KINDS: Readonly<Record<string, ComponentKind>> = {
  'astl-gap': 'gap',
  'astl-select': 'select',
  'astl-true-false': 'true-false',
  'astl-categorise': 'categorise',
};

/** The values every true/false statement offers, in the order its radios show them. */
export const TRUE_FALSE_VALUES: readonly string[] = ['true', 'false'];

export interface ComponentModel {
  /** Opaque element id, also the id of its scoring group. */
  readonly id: string;
  readonly tag: string;
  readonly kind: ComponentKind;
  /** 0-based page index. */
  readonly page: number;
  /** Slots of the element's key group, in order (a true/false block: one per statement). */
  readonly slots: readonly string[];
  /** Option ids in view order (choices and selects), or the values of each statement (true/false). */
  readonly options: readonly string[];
  /** Option texts in view order, whitespace collapsed (choices and selects). */
  readonly labels: readonly string[];
  /** Category ids in view order (categorise only); its slots are its cards, in view order. */
  readonly categories: readonly string[];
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
 * How a grading case reaches the player. Gaps are typed, options are picked or ticked, cards are put into
 * categories; strings the UI cannot produce (longer than MAX_ANSWER_LENGTH, unknown option or category ids, flags
 * other than `"true"`) go through `setAnswers`;
 * values that are not strings cannot leave a player at all and count as unanswered, so they are dropped.
 */
export interface AnswerPlan {
  readonly name: string;
  readonly case: GradingCase;
  readonly resolved: ResolvedCase;
  /** Gap id to typed text. */
  readonly typed: Readonly<Record<string, string>>;
  /**
   * Radio and option slots to the value picked: a single choice or select id to an option id, a statement id to
   * `true` or `false`.
   */
  readonly picked: Readonly<Record<string, string>>;
  /** Option ids ticked in multiple choices. */
  readonly ticked: readonly string[];
  /** Card id to the category id it is put in (categorise). */
  readonly placed: Readonly<Record<string, string>>;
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
      const childrenOf = (tag: string) =>
        el.children.filter((n): n is ElementNode => n.type === 'element' && n.tag === tag);
      const optionNodes = childrenOf('astl-option');
      const kind: ComponentKind =
        KINDS[el.tag] ?? (Object.hasOwn(el.attrs, 'multiple') ? 'multiple' : 'single');
      return {
        id,
        tag: el.tag,
        kind,
        page: index,
        slots: groups.get(id) ?? [],
        options: kind === 'true-false' ? TRUE_FALSE_VALUES : optionNodes.map((o) => o.attrs.id ?? ''),
        labels: optionNodes.map((o) => textContent(o).replace(/\s+/g, ' ').trim()),
        categories: childrenOf('astl-category').map((o) => o.attrs.id ?? ''),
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
  const placed: Record<string, string> = {};
  const programmatic: Record<string, string> = {};
  const dropped: string[] = [];
  const owner = (slot: string) => components.find((i) => i.slots.includes(slot));
  for (const [slot, value] of Object.entries(resolved.answers as Readonly<Record<string, unknown>>)) {
    const component = owner(slot);
    if (typeof value !== 'string' || component === undefined) {
      dropped.push(slot);
      continue;
    }
    if (value === '') continue;
    if (component.kind === 'gap' && value.length <= MAX_ANSWER_LENGTH) typed[slot] = value;
    else if (
      (component.kind === 'single' || component.kind === 'select' || component.kind === 'true-false') &&
      component.options.includes(value)
    )
      picked[slot] = value;
    else if (component.kind === 'multiple' && value === FLAG_SELECTED) ticked.push(slot);
    else if (component.kind === 'categorise' && component.categories.includes(value)) placed[slot] = value;
    else programmatic[slot] = value;
  }
  // Gaps show any string (an overlong one too); choices show only option ids and "true" flags, statements only
  // "true" and "false", cards only category ids.
  const rejected = Object.keys(programmatic).filter((slot) => owner(slot)?.kind !== 'gap');
  const accepted = Object.fromEntries(
    Object.entries(programmatic).filter(([slot]) => !rejected.includes(slot)),
  );
  const sent: Record<string, string> = { ...typed, ...picked, ...placed, ...accepted };
  for (const option of ticked) sent[option] = FLAG_SELECTED;
  const result = conformanceEngine().grade(compilation.key, sent);
  return {
    name: c.name,
    case: c,
    resolved,
    typed,
    picked,
    ticked,
    placed,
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
  // Most informative first: more different verdicts (of groups and of the slots students see, e.g. right and wrong
  // statements in one block), then a wrong answer among them, then more answers.
  const score = (p: AnswerPlan) => {
    const slots = Object.values(conformanceEngine().grade(compilation.key, p.sent).slots);
    const verdicts = [...Object.values(p.verdicts), ...slots];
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
