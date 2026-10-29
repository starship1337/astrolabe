/**
 * Fixture models for UI-level tests and the gallery: each valid fixture compiled, its interactions in reading order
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

export type InteractionKind = 'gap' | 'single' | 'multiple';

export interface InteractionModel {
  /** Opaque element id, also the id of its scoring group. */
  readonly id: string;
  readonly tag: string;
  readonly kind: InteractionKind;
  /** 0-based page index. */
  readonly page: number;
  /** Slots of the element's key group, in order. */
  readonly slots: readonly string[];
  /** Option ids in view order (choices only). */
  readonly options: readonly string[];
  /** Position among inline interactions of the document (1-based), as the player numbers them; 0 = block. */
  readonly number: number;
}

export interface PageModel {
  /** View page id. */
  readonly id: string;
  readonly label: string | null;
  readonly interactions: readonly InteractionModel[];
}

/**
 * How a grading case reaches the player. Gaps are typed, options are picked or ticked; strings the UI cannot
 * produce (longer than MAX_ANSWER_LENGTH, unknown option ids, flags other than `"true"`) go through `setAnswers`;
 * values that are not strings cannot leave a player at all and count as unanswered, so they are dropped.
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
  /** Every interaction in document order. */
  readonly interactions: readonly InteractionModel[];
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

function interactionsOf(compilation: Compilation): { pages: PageModel[]; interactions: InteractionModel[] } {
  const doc = parseHtml(compilation.view).find((n): n is ElementNode => n.type === 'element');
  if (doc === undefined) throw new Error('view without <astl-doc>');
  const pageNodes = doc.children.filter(
    (n): n is ElementNode => n.type === 'element' && n.tag === 'astl-page',
  );
  const groups = new Map(compilation.key.groups.map((g) => [g.id, g.slots]));
  const displays = new Map(conformanceEngine().manifests.map((m) => [m.tag, m.display]));
  let inline = 0;
  const interactions: InteractionModel[] = [];
  const pages = pageNodes.map((page, index): PageModel => {
    const found = elementsIn(page.children, (el) => displays.has(el.tag)).map((el): InteractionModel => {
      const id = el.attrs.id ?? '';
      const options = el.children
        .filter((n): n is ElementNode => n.type === 'element' && n.tag === 'astl-option')
        .map((o) => o.attrs.id ?? '');
      const kind: InteractionKind =
        el.tag === 'astl-gap' ? 'gap' : Object.hasOwn(el.attrs, 'multiple') ? 'multiple' : 'single';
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
    interactions.push(...found);
    const label = compilation.metadata.pages[index]?.label ?? null;
    return { id: page.attrs.id ?? '', label, interactions: found };
  });
  return { pages, interactions };
}

function planOf(
  c: GradingCase,
  resolved: ResolvedCase,
  interactions: readonly InteractionModel[],
  compilation: Compilation,
): AnswerPlan {
  const typed: Record<string, string> = {};
  const picked: Record<string, string> = {};
  const ticked: string[] = [];
  const programmatic: Record<string, string> = {};
  const dropped: string[] = [];
  const owner = (slot: string) => interactions.find((i) => i.slots.includes(slot));
  for (const [slot, value] of Object.entries(resolved.answers as Readonly<Record<string, unknown>>)) {
    const interaction = owner(slot);
    if (typeof value !== 'string' || interaction === undefined) {
      dropped.push(slot);
      continue;
    }
    if (value === '') continue;
    if (interaction.kind === 'gap' && value.length <= MAX_ANSWER_LENGTH) typed[slot] = value;
    else if (interaction.kind === 'single' && interaction.options.includes(value)) picked[slot] = value;
    else if (interaction.kind === 'multiple' && value === FLAG_SELECTED) ticked.push(slot);
    else programmatic[slot] = value;
  }
  // Gaps show any string (an overlong one too); choices show only option ids and "true" flags.
  const rejected = Object.keys(programmatic).filter((slot) => owner(slot)?.kind !== 'gap');
  const accepted = Object.fromEntries(
    Object.entries(programmatic).filter(([slot]) => !rejected.includes(slot)),
  );
  const sent: Record<string, string> = { ...typed, ...picked, ...accepted };
  for (const option of ticked) sent[option] = FLAG_SELECTED;
  const result = conformanceEngine().grade(compilation.key, sent);
  return {
    name: c.name,
    case: c,
    resolved,
    typed,
    picked,
    ticked,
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
  const { pages, interactions } = interactionsOf(compilation);
  const plans: AnswerPlan[] = [];
  for (const c of fixture.grading) plans.push(planOf(c, await resolveCase(c), interactions, compilation));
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
  return { ...compilation, fixture, name: fixture.name, pages, interactions, plans, mixed };
}

let cache: Promise<FixtureModel[]> | undefined;

/** Models of every valid fixture, sorted by fixture id. Compiled once per module instance. */
export function fixtureModels(): Promise<FixtureModel[]> {
  cache ??= Promise.all(fixtures.filter((f) => f.valid).map(modelOf));
  return cache;
}
