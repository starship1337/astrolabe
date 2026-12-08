/**
 * Help for students in the player, in a module of its own: a view that offers help (`hasHelp`) loads it, and so does
 * practice that checks one question at a time; without it (or when its chunk fails) the exercise plays without help.
 *
 * Under each graded interaction that offers help, and under every one where practice checks one question at a time
 * (`checkScope: 'interaction'`), after the block holding it for one in a line of text, a row, in this order:
 * - "Sprawdź" for that interaction alone, counted like any check ("Sprawdź pole 1" for a field in a line of text whose
 *   paragraph holds other fields, their rows under each other after it; the end of the name is hidden otherwise);
 * - "Podpowiedź 1 z 2", one hint at a time from the checker, what the next one costs said beside it before it is used,
 *   and the hints given; with `hintPosition` `top` these go with the question instead (`Top`): a small "?" in its line,
 *   right after a field in a line of text or at the end of a block's first line, and the hints given under that line or
 *   above the block. Nothing takes room for a hint before one is given;
 * - the feedback text of the last verdict, in a box of the verdict's colour and edge;
 * - "Dlaczego?", a disclosure with the explanation; with `hintPosition` `top` a field in a line of text has it with the
 *   question instead: a small round "i" after the field's word (after its "?"), which opens it in a box under that
 *   line, as a hint given shows.
 * Every control and text of a row has a part of its own (`check-button`, `hint-offer`, `hint-button`, `hint-icon`,
 * `hint-cost`, `hints`, `hint`, `hint-label`, `help-feedback`, `help-why`, `help-problem`), in a flex row
 * (`help-actions`) inside a flex column (`help`), so a host orders, aligns, spaces or hides them in its own CSS; the DOM
 * goes in the order shown. The "?" is as large as `--astl-hint-size` says (24 px at least) and draws the icon
 * `--astl-hint-icon` names (`question`, the default, or `bulb`), read when the rows are drawn.
 * A Check element (`astl-check`) checks its questions at once, as one check, from a row where it is, and they have no
 * Check of their own; so does an automatic one, after the last of the questions of a run of text (paragraphs, lists,
 * headings ending it) that no Check element has, when there are two or more ("Sprawdź", then "2 z 3 poprawnie").
 * At the foot of each page with help of its own, or with `check`, a row like it whose "Sprawdź tę stronę" checks the
 * page's questions at once (practice checking one question at a time); the page's feedback and explanation come only
 * with a check of the page or of everything, never with one question's. Once every question has a result, from its own
 * check or its page's, the player shows the overall result composed from them (`HelpHost.overall`).
 * The texts come with check and submit responses as the policy says (`helpShown` in the engine); the view only says
 * what there is (`HELP_ATTRIBUTES`). A row next to a floated or placed interaction floats with it, below it.
 *
 * What a checker sends is read as hostile, like a view: counts are checked and the HTML is cleaned like view content.
 */
import {
  type AttemptPolicy,
  CHECK_FOR_ATTRIBUTE,
  CHECK_LABEL_ATTRIBUTE,
  CHECK_TAG,
  type Checker,
  CheckerError,
  type CheckResponse,
  type CheckTree,
  type ComponentManifest,
  checkFor,
  checkParts,
  createI18n,
  type ElementHelp,
  FEEDBACK_VARIANTS,
  type Feedback,
  type GradeResult,
  type GroupResult,
  type GroupVerdict,
  helpPolicy,
  inertStyles,
  type MessageCatalog,
  PAGE_CHECK_ATTRIBUTE,
  type PlayerElementApi,
  planChecks,
  type SubmitResponse,
  TASK_TAG,
  type Translate,
  type UrlPolicy,
} from '@astl/core';
import { css, html, nothing, render, type TemplateResult } from 'lit';
import { renderVerdict } from '../a11y.js';
import type { AttemptController } from '../attempt/controller.js';
import en from '../messages/help/en.json' with { type: 'json' };
import pl from '../messages/help/pl.json' with { type: 'json' };
import { PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { runtime } from '../runtime.js';
import { cleanContent } from './view.js';
import { SLOW_MS } from './waiting.js';

/** The help strings of the player namespace: in this module, so a view without help never loads them. */
export const helpMessages: readonly MessageCatalog[] = [
  { namespace: PLAYER_NAMESPACE, locale: 'en', messages: en },
  { namespace: PLAYER_NAMESPACE, locale: 'pl', messages: pl },
];

/** What the player gives the help module: the mounted attempt, and how to check, announce and show problems. */
export interface HelpHost {
  readonly controller: AttemptController;
  /** The mounted elements in view order, with their page index. */
  readonly mounted: readonly {
    readonly element: HTMLElement & PlayerElementApi;
    readonly manifest: ComponentManifest;
    readonly page: number;
  }[];
  /** The page elements, in order. */
  readonly pages: readonly HTMLElement[];
  /** The UI locale. */
  readonly locale: string;
  readonly urlPolicy: UrlPolicy;
  /** The player's shadow root, for the module's stylesheet. */
  readonly root: Node;
  checker(): Checker | null;
  /** Checks one interaction or one page through the player, which shows a failure; resolves either way. */
  check(id: string): Promise<unknown>;
  /** Checks several interactions at once, as one check (a Check element's questions); resolves either way. */
  checkMany(ids: readonly string[]): Promise<unknown>;
  /**
   * The overall result composed from the latest checks once every question has one, null while one has none; returns
   * what to say of it, which the module says with the check that completed it.
   */
  overall(response: CheckResponse | null): string | null;
  announce(message: string): void;
  /** Where a question's hint goes now (`<astl-player hint-position>`). */
  hintPosition(): HintPosition;
}

/**
 * Where a question's hint goes: `row`, in its row with its Check (the default); `top`, with the question: a "?" right
 * after a field in a line of text, the hints given under its line; a "?" at the end of a block's first line, what the
 * next one costs and the hints given above the block. A page's hint, and the hint of a question that floats or is
 * placed, stays in its row.
 */
export type HintPosition = 'row' | 'top';

export interface Help {
  /** Removes the rows and stops listening. */
  destroy(): void;
  /** Draws the rows again: the host changed where hints go. */
  refresh(): void;
}

const COST = /^(?:0|1|0?\.\d{1,6}|1\.0{1,6})$/;
const POINTS = /^\d{1,9}(?:\.\d{1,6})?$/;

/**
 * What a view element offers, from its `HELP_ATTRIBUTES`; null when nothing. Costs outside 0..1 are left out, and
 * points that do not go one to one with the costs.
 */
export function readHelp(el: Element): ElementHelp | null {
  const words = (name: string) => (el.getAttribute(name) ?? '').split(' ').filter(Boolean);
  const hints = words('hints').flatMap((w) => (COST.test(w) ? [Number(w)] : []));
  const points = words('hint-points');
  const written = new Set(words('feedback'));
  const feedback = FEEDBACK_VARIANTS.filter((v) => written.has(v));
  const explanation = el.hasAttribute('explanation');
  if (hints.length === 0 && feedback.length === 0 && !explanation) return null;
  return points.length === hints.length && points.every((w) => POINTS.test(w))
    ? { hints, hintPoints: points.map(Number), explanation, feedback }
    : { hints, explanation, feedback };
}

/** What a graded interaction without help of its own offers, where practice checks one question at a time. */
const NO_HELP: ElementHelp = { hints: [], explanation: false, feedback: [] };

/**
 * Help content from a checker (rich text of format 1) as clean live DOM in a `div`: cleaned in an inert document like
 * a view's content, without components or other custom elements, and without styles (the engine writes none into
 * help; a `style` from elsewhere is parsed under its inert name, so a strict CSP reports nothing, and goes).
 */
export function readContent(content: string, urlPolicy: UrlPolicy): HTMLElement {
  const template = document.createElement('template');
  template.innerHTML = inertStyles(content);
  const holder = template.content.ownerDocument.createElement('div');
  holder.append(template.content);
  cleanContent(holder, { manifests: new Map(), urlPolicy }, false, false);
  for (const el of Array.from(holder.querySelectorAll('*'))) if (el.localName.includes('-')) el.remove();
  const live = document.importNode(holder, true);
  live.className = 'help-content';
  return live;
}

const isFeedback = (v: unknown): v is Feedback =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as Feedback).html === 'string' &&
  FEEDBACK_VARIANTS.includes((v as Feedback).variant);

const own = <T>(record: Readonly<Record<string, T>> | undefined, id: string): T | undefined =>
  typeof record === 'object' && record !== null && Object.hasOwn(record, id) ? record[id] : undefined;

/** The engine's rule for several groups: nothing answered is empty, all right correct, some right partial. */
function overall(verdicts: readonly GroupVerdict[]): GroupVerdict | null {
  if (verdicts.length === 0) return null;
  if (verdicts.every((v) => v === 'empty')) return 'empty';
  if (verdicts.every((v) => v === 'correct')) return 'correct';
  return verdicts.some((v) => v === 'correct' || v === 'partial') ? 'partial' : 'incorrect';
}

const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

/** The order verdicts are told in, as in the result's counts. */
const VERDICT_ORDER: readonly GroupVerdict[] = ['correct', 'partial', 'incorrect', 'empty'];

interface Row {
  /** View element or page id: what the checker's help is keyed by. */
  readonly id: string;
  readonly offer: ElementHelp;
  readonly box: HTMLElement;
  /**
   * Where its hint goes with `hintPosition` `top`; null where it stays in its row: no hints, a page, a question that
   * floats or is placed.
   */
  readonly top: Top | null;
  readonly label: string;
  /**
   * The name of its hint's box at the top of its question ("Podpowiedzi do tego pytania"), not the row's: a screen
   * reader hears two groups there. Null for a page, whose hint stays in its row.
   */
  readonly topLabel: string | null;
  /**
   * The end of the check button's name ("to pytanie", "pole 2"), hidden unless `named`; a page's row says "Sprawdź tę
   * stronę" instead. Null where the row has no Check.
   */
  readonly check: string | null;
  /**
   * The Check shows the end of its name: a field in a line of text whose block holds other fields, their rows under
   * each other after it ("Sprawdź pole 2"). A field alone in its block shows "Sprawdź", like a block question.
   */
  readonly named: boolean;
  /**
   * Its element says its verdict in words itself (a block, right above): the feedback box then keeps the icon beside
   * its text and leaves the word to assistive tech. A field in a line of text shows an icon only, a page nothing.
   */
  readonly ownVerdict: boolean;
  /**
   * Its groups in a result: the element's own id and those it names (graded in parts), as the scoring the key chose has
   * them (a crossword graded whole has one group, by words several); empty for a page.
   */
  readonly groups: readonly string[];
  /** The slots whose change makes its feedback stale. */
  readonly slots: ReadonlySet<string>;
  /** The language and direction of its element: its help is content in that language, the row's labels UI text. */
  readonly lang: string;
  readonly dir: string;
  hints: { readonly n: number; readonly content: HTMLElement }[];
  /** Hints given so far, and how many there are (what the checker says once it was asked). */
  used: number;
  total: number;
  pending: boolean;
  /** Its check, or its hint request, has taken longer than SLOW_MS: that button shows it waits. */
  checkBusy: boolean;
  hintBusy: boolean;
  /** Problem code of the last hint request. */
  problem: string | null;
  verdict: GroupVerdict | null;
  feedback: HTMLElement | null;
  explanation: HTMLElement | null;
  /** A field's number among the fields in lines of text, for its "Dlaczego?" with it; 0 for anything else. */
  readonly field: number;
  /** Its explanation with the field (`hintPosition` `top`) is open under the field's line. */
  whyOpen: boolean;
}

/**
 * A question's hint with the question (`hintPosition` `top`). A field in a line of text: its "?" right after it (`mark`),
 * the hints given in a box under its line (after a paragraph or a heading, at the end of a list item or a cell). A block:
 * one box right before it, the hints given in it, its "?" out of the flow at the end of the block's first line, whose
 * `prompt` part keeps room for it (`corner`; a block without one has its "?" at the end of the box, above it). The boxes
 * are made the first time they are needed.
 */
interface Top {
  readonly element: Element;
  readonly inline: boolean;
  /** A field's line: its box goes into it (`into`) or after it. */
  readonly line: Element;
  readonly into: boolean;
  box: HTMLElement | null;
  mark: HTMLElement | null;
  /** A field's "Dlaczego?" with it: an "i" right after its "?", once a check brings its explanation. */
  why: HTMLElement | null;
  corner: boolean;
}

/** A Check element's row, or an automatic one's: one Check for its questions, then how they came out. */
interface CheckRow {
  /** Its questions, view element ids, in the order it names them. */
  readonly targets: readonly string[];
  readonly box: HTMLElement;
  /** Its button's text: the check's `label`, else "Check". */
  readonly label: string;
  /** The language of an author's label (the content's), else null (UI text). */
  readonly lang: string | null;
  readonly summaryId: string;
  /** Its check has taken longer than SLOW_MS: its button shows it waits. */
  busy: boolean;
}

/**
 * What holds blocks: a page, a column, a frame, a task, a sub-task, and the body the player puts a sub-task's content in
 * beside its letter (`markTasks`), where its rows go too, not beside it.
 */
const holds = (el: Element): boolean =>
  /^astl-(page|column|doc|box|task|subtask)$/.test(el.localName) ||
  el.classList.contains('astl-subtask-body');

/** Where an element's row goes: after the block of the page (or column, frame, task or sub-task) that holds it. */
function anchorOf(element: Element): Element {
  let anchor = element;
  while (anchor.parentElement !== null && !holds(anchor.parentElement)) anchor = anchor.parentElement;
  return anchor;
}

/** Blocks of text a field's hints go after (phrasing only), and those they go into, at their end. */
const AFTER_LINE = new Set(['p', 'h2', 'h3', 'h4']);
const INTO_LINE = new Set(['li', 'td', 'th', 'caption', 'figcaption', 'blockquote']);
/** A table's text, whose fields keep their size (the table scrolls). */
const CELLS = new Set(['td', 'th', 'caption']);

/**
 * Where a question's hint goes with `hintPosition` `top`: for a field, the innermost block of text it is in (in none,
 * the block its row follows); null for a field in another element's content, which lays it out itself: its hint stays
 * in its row.
 */
function topOf(element: Element, inline: boolean, anchor: Element): Top | null {
  let line: Element | null = null;
  for (let el = element.parentElement; inline && el !== null && !holds(el); el = el.parentElement) {
    if (el.localName.includes('-')) return null;
    if (line === null && (AFTER_LINE.has(el.localName) || INTO_LINE.has(el.localName))) line = el;
  }
  const into = line !== null && INTO_LINE.has(line.localName);
  return { element, inline, line: line ?? anchor, into, box: null, mark: null, why: null, corner: false };
}

/**
 * What a floated or placed block writes of its place: its row takes the same, and clears the float. `margin` brings a
 * centring an author wrote as `margin: 0 auto`, which the style keeps as the four sides.
 */
const PLACING = [
  'float',
  'width',
  'inline-size',
  'max-width',
  'max-inline-size',
  'margin',
  'margin-inline',
  'margin-inline-start',
  'margin-inline-end',
];

/** Whether a block floats or is placed (`PLACING`): what goes beside it then stays in its row. */
function placed(anchor: Element): boolean {
  return anchor instanceof HTMLElement && PLACING.some((name) => anchor.style.getPropertyValue(name) !== '');
}

function place(box: HTMLElement, anchor: Element): void {
  if (!(anchor instanceof HTMLElement)) return;
  for (const name of PLACING) {
    const value = anchor.style.getPropertyValue(name);
    if (value !== '') box.style.setProperty(name, value);
  }
  const float = anchor.style.getPropertyValue('float');
  if (float !== '' && float !== 'none') box.style.setProperty('clear', float);
}

/** Mounts the rows into a mounted view and keeps them in step with the attempt. */
export function mountHelp(host: HelpHost): Help {
  const { controller, locale } = host;
  const policy: AttemptPolicy = controller.policy;
  const help = helpPolicy(policy);
  const practice = policy.mode === 'practice';
  const t: Translate = createI18n({
    catalogs: [...playerMessages, ...helpMessages, ...runtime.catalogs],
  }).translator(locale, PLAYER_NAMESPACE);
  adoptHelpSheet(host.root);

  const rows: Row[] = [];
  const after = new Map<Element, Element>();
  /** The last box of hints a field's line took, so the next goes after it (the fields of a line, in order). */
  const under = new Map<Element, Element>();
  const row = (
    owner: Element,
    offer: ElementHelp,
    extra: Pick<
      Row,
      'top' | 'label' | 'topLabel' | 'check' | 'named' | 'ownVerdict' | 'groups' | 'slots' | 'field'
    >,
  ) => {
    const box = document.createElement('div');
    box.className = 'astl-help';
    box.setAttribute('part', 'help');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', extra.label);
    box.lang = locale;
    const entry: Row = {
      id: owner.id,
      offer,
      box,
      ...extra,
      lang: owner.closest('[lang]')?.getAttribute('lang') ?? '',
      dir: owner.closest('[dir]')?.getAttribute('dir') ?? '',
      hints: [],
      used: 0,
      total: offer.hints.length,
      pending: false,
      checkBusy: false,
      hintBusy: false,
      problem: null,
      verdict: null,
      feedback: null,
      explanation: null,
      whyOpen: false,
    };
    rows.push(entry);
    return entry;
  };

  // Practice checking one question at a time: every graded question gets a row with its Check, help or not.
  const each = practice && help.checkScope === 'interaction';
  const isGraded = ({ element, manifest }: HelpHost['mounted'][number]) =>
    manifest.graded && element.slotIds.length > 0;
  // There a Check element checks its questions at once, as one check, and they have no Check of their own; its row
  // sits in it. Elsewhere it does not show.
  const questionIds = new Set(host.mounted.filter(isGraded).map(({ element }) => element.id));
  const explicit = each
    ? host.pages.flatMap((page) =>
        Array.from(page.querySelectorAll<HTMLElement>(CHECK_TAG), (element) => ({
          element,
          targets: checkFor(element.getAttribute(CHECK_FOR_ATTRIBUTE)).filter((id) => questionIds.has(id)),
        })).filter((check) => check.targets.length > 0),
      )
    : [];
  // The questions of a run of text that no Check element has, two or more, share an automatic one after the last of
  // them: the rule of the engine and the editor (`planChecks`), over the view in the DOM. A view's checks name their
  // questions (`for`), as the engine resolved them.
  const byElement = new Map<Element, HelpHost['mounted'][number]>(host.mounted.map((m) => [m.element, m]));
  const tree: CheckTree<Element> = {
    tag: (node) => node.localName,
    children: (node) => Array.from(node.children),
    component: (node) => {
      const mounted = byElement.get(node);
      if (mounted === undefined) return null;
      return { id: node.id || null, graded: isGraded(mounted), block: mounted.manifest.display === 'block' };
    },
    checkFor: (node) =>
      node.hasAttribute(CHECK_FOR_ATTRIBUTE)
        ? checkFor(node.getAttribute(CHECK_FOR_ATTRIBUTE)).filter((id) => questionIds.has(id))
        : null,
  };
  const automatic = each
    ? host.pages.flatMap((page) =>
        planChecks(checkParts(Array.from(page.children), tree)).uncovered.filter((run) => run.length > 1),
      )
    : [];
  const covered = new Set([...explicit.flatMap((check) => check.targets), ...automatic.flat()]);
  // The graded fields in a line of text per block: their rows sit under each other after it.
  const fields = new Map<Element, number>();
  for (const mounted of host.mounted) {
    if (mounted.manifest.display !== 'inline' || !isGraded(mounted)) continue;
    const anchor = anchorOf(mounted.element);
    fields.set(anchor, (fields.get(anchor) ?? 0) + 1);
  }
  let field = 0;
  for (const mounted of host.mounted) {
    const { element, manifest } = mounted;
    const inline = manifest.display === 'inline';
    if (inline) field++;
    const graded = isGraded(mounted);
    const offer = manifest.graded ? (readHelp(element) ?? (each && graded ? NO_HELP : null)) : null;
    if (offer === null) continue;
    const n = field;
    const anchor = anchorOf(element);
    const entry = row(element, offer, {
      top:
        (offer.hints.length > 0 || (inline && offer.explanation)) && !placed(anchor)
          ? topOf(element, inline, anchor)
          : null,
      label: inline ? t('help.labelField', { n }) : t('help.label'),
      topLabel: inline ? t('help.topLabelField', { n }) : t('help.topLabel'),
      check:
        each && graded && !covered.has(element.id)
          ? inline
            ? t('help.checkField', { n })
            : t('help.check')
          : null,
      named: inline && (fields.get(anchor) ?? 0) > 1,
      ownVerdict: !inline,
      groups: [element.id, ...(element.groupIds ?? [])],
      slots: new Set(element.slotIds),
      field: inline ? n : 0,
    });
    (after.get(anchor) ?? anchor).after(entry.box);
    after.set(anchor, entry.box);
    place(entry.box, anchor);
  }
  host.pages.forEach((page, index) => {
    if (page.localName !== 'astl-page') return;
    // A page with help and without `check` (a 0.1 source) gets its Check all the same: its help needs a check.
    const offer = readHelp(page);
    const checked = each && (offer !== null || page.hasAttribute(PAGE_CHECK_ATTRIBUTE));
    if (offer === null && !checked) return;
    const entry = row(page, offer ?? NO_HELP, {
      top: null,
      label: t('help.labelPage'),
      topLabel: null,
      check: checked ? '' : null,
      named: false,
      ownVerdict: false,
      groups: [],
      slots: new Set(controller.pages[index]?.slotIds ?? []),
      field: 0,
    });
    entry.box.dataset.page = '';
    page.append(entry.box);
  });

  const checkRows: CheckRow[] = [];
  const checkRow = (
    box: HTMLElement,
    targets: readonly string[],
    label: string | null,
    lang: string | null,
    auto = false,
  ) => {
    box.className = 'astl-help';
    box.setAttribute('part', 'help check');
    box.dataset.check = auto ? 'auto' : '';
    box.lang = locale;
    const own = label?.trim() ?? '';
    checkRows.push({
      targets,
      box,
      label: own === '' ? t('action.check') : own,
      lang: own === '' ? null : lang,
      summaryId: `astl-check-summary-${checkRows.length}`,
      busy: false,
    });
  };
  for (const { element, targets } of explicit) {
    const box = document.createElement('div');
    element.dataset.shown = '';
    element.append(box);
    // A Check without a label at the end of a task (a task's own) says it checks the task, in the UI's language.
    const label = element.getAttribute(CHECK_LABEL_ATTRIBUTE);
    const task =
      label === null && element.parentElement?.localName === TASK_TAG && element.nextElementSibling === null;
    checkRow(
      box,
      targets,
      task ? t('help.checkTask') : label,
      task ? null : (element.closest('[lang]')?.getAttribute('lang') ?? null),
    );
  }
  const elementOf = new Map(host.mounted.map(({ element }) => [element.id, element]));
  for (const run of automatic) {
    const last = elementOf.get(run.at(-1) ?? '');
    if (last === undefined) continue;
    const box = document.createElement('div');
    const anchor = anchorOf(last);
    (after.get(anchor) ?? anchor).after(box);
    after.set(anchor, box);
    place(box, anchor);
    checkRow(box, run, null, null, true);
  }

  const content = (value: unknown, entry: Row): HTMLElement | null => {
    if (typeof value !== 'string') return null;
    const shown = readContent(value, host.urlPolicy);
    if (entry.lang) shown.lang = entry.lang;
    if (entry.dir) shown.dir = entry.dir;
    return shown;
  };

  /** Takes in what a response says of the rows it graded (`only`: a check of one interaction, or of a few). */
  const apply = (response: CheckResponse | SubmitResponse, only: ReadonlySet<string> | null): void => {
    const result: GradeResult | null = response.result;
    if (result === null) return;
    for (const entry of rows) {
      if (only !== null && !only.has(entry.id)) continue;
      const verdicts = result.groups.filter((g) => entry.groups.includes(g.id)).map((g) => g.verdict);
      const graded = entry.groups.length === 0 ? Object.hasOwn(result.pages, entry.id) : verdicts.length > 0;
      if (!graded) continue;
      const feedback = own(response.feedback, entry.id);
      entry.verdict = isFeedback(feedback)
        ? feedback.variant === 'omitted'
          ? 'empty'
          : feedback.variant
        : overall(verdicts);
      entry.feedback = isFeedback(feedback) ? content(feedback.html, entry) : null;
      entry.explanation = content(own(response.explanations, entry.id), entry) ?? entry.explanation;
    }
  };

  /** The icon of the "?" with a question: a host's CSS picks it (`--astl-hint-icon`), read once a drawing. */
  let icon: 'question' | 'bulb' = 'question';
  /** The icon of a field's "Dlaczego?" with it: an "i", or a speech bubble (`--astl-why-icon: bubble`). */
  let whyIcon: 'info' | 'bubble' = 'info';
  const update = (): void => {
    const style =
      host.hintPosition() === 'top' && host.root instanceof ShadowRoot
        ? getComputedStyle(host.root.host)
        : null;
    icon = style?.getPropertyValue('--astl-hint-icon').trim() === 'bulb' ? 'bulb' : 'question';
    whyIcon = style?.getPropertyValue('--astl-why-icon').trim() === 'bubble' ? 'bubble' : 'info';
    for (const entry of rows) render(view(entry), entry.box);
    for (const check of checkRows) render(checkView(check), check.box);
  };

  /**
   * Runs a check, and once it has taken longer than SLOW_MS says so through `busy` (its button shows a turning ring
   * and, to assistive tech, that it is checking) until it is done, whatever its outcome.
   */
  const waiting = async (busy: (on: boolean) => void, work: () => Promise<unknown>): Promise<void> => {
    let shown = false;
    const slow = setTimeout(() => {
      shown = true;
      busy(true);
      update();
    }, SLOW_MS);
    try {
      await work();
    } finally {
      clearTimeout(slow);
      if (shown) {
        busy(false);
        update();
      }
    }
  };

  /** What a waiting button says to assistive tech, after its name. */
  const working = (busy: boolean, key: string): TemplateResult | typeof nothing =>
    busy ? html`<span class="astl-vh">${t(key)}</span>` : nothing;

  /** How a check's questions came out ("2 of 3 correct"), once each has a result; null while one has none. */
  const summaryOf = (check: CheckRow): string | null => {
    const results = check.targets.map((id) => {
      const entry = rows.find((r) => r.id === id);
      return entry === undefined ? undefined : latest.get(entry);
    });
    if (results.some((groups) => groups === undefined)) return null;
    const correct = results.filter(
      (groups) => overall((groups ?? []).map((g) => g.verdict)) === 'correct',
    ).length;
    return t('help.checkSummary', { correct, total: check.targets.length });
  };

  const checkView = (check: CheckRow): TemplateResult | typeof nothing => {
    check.box.hidden = controller.readOnly;
    if (controller.readOnly) return nothing;
    const summary = summaryOf(check);
    return html`<div class="help-actions" part="help-actions">
      <button
        type="button"
        class="button"
        part="check-button"
        aria-describedby=${summary === null ? nothing : check.summaryId}
        aria-disabled=${controller.canCheck() ? nothing : 'true'}
        ?data-busy=${check.busy}
        @click=${() => {
          if (!controller.canCheck()) return;
          void waiting(
            (on) => {
              check.busy = on;
            },
            () => host.checkMany(check.targets),
          );
        }}
      >
        <span lang=${check.lang ?? nothing}>${check.label}</span><span class="astl-vh">
          ${t('help.checkMany', { count: check.targets.length })}</span
        >${working(check.busy, 'action.checking')}
      </button>
      ${summary === null ? nothing : html`<span class="help-summary" part="check-summary" id=${check.summaryId}>${summary}</span>`}
    </div>`;
  };

  const ask = async (entry: Row): Promise<void> => {
    const checker = host.checker();
    if (entry.pending) return;
    entry.pending = true;
    entry.problem = null;
    update();
    const slow = setTimeout(() => {
      entry.hintBusy = true;
      update();
    }, SLOW_MS);
    try {
      if (checker?.hint === undefined) throw checker === null ? 'no_checker' : 'hints_not_allowed';
      const hint = await checker.hint({ element: entry.id });
      const index = isCount(hint.index) ? hint.index : entry.used;
      const shown = content(hint.html, entry) as HTMLElement;
      entry.hints = [...entry.hints, { n: index + 1, content: shown }];
      entry.used = index + 1;
      entry.total = isCount(hint.left) ? entry.used + hint.left : Math.max(entry.total, entry.used);
      host.announce(t('help.hintAnnounce', { n: index + 1, text: shown.textContent?.trim() ?? '' }));
    } catch (error) {
      const code =
        error instanceof CheckerError
          ? error.problem.code
          : typeof error === 'string'
            ? error
            : 'internal_error';
      if (code === 'hints_exhausted') entry.total = entry.used;
      entry.problem = code;
      host.announce(problemText(code));
    } finally {
      clearTimeout(slow);
      entry.pending = false;
      entry.hintBusy = false;
      const active = host.root instanceof ShadowRoot ? host.root.activeElement : document.activeElement;
      // The hint is in its row, or with its question: its "?" beside a field or in its box, the hints in the box.
      const top = withQuestion(entry);
      const focused = (top === null ? [entry.box] : [top.box, top.mark]).some((el) => el?.contains(active));
      update();
      // The last hint takes its button away: the focus goes to that hint, not to the page.
      if (focused && entry.used >= entry.total) {
        (top?.box ?? entry.box).querySelector<HTMLElement>('.help-hints li:last-child')?.focus();
      }
    }
  };

  const problemText = (code: string): string => {
    const message = t(`error.${code}`);
    return message === `error.${code}` ? t('error.internal_error') : message;
  };

  /** Where a question's hint goes now: with the question (`hintPosition` `top`), or null for its row. */
  const withQuestion = (entry: Row): Top | null =>
    entry.top !== null && host.hintPosition() === 'top' ? entry.top : null;

  /**
   * Makes the boxes of a question's hint with it, the first time they are needed: a block's box right before it, its
   * "?" at the end of its first line where that line is a part of its own (`prompt`, as every built-in's is); a field's
   * "?" right after it, or where letters follow it in its word after the word's end that the field draws its verdict
   * in (`wordEnd`), so in the word that never breaks around it (`words.ts`); its box under its line, after the boxes of
   * the fields before it there.
   */
  const build = (entry: Row, top: Top): void => {
    const box = document.createElement('div');
    box.className = 'astl-help-top';
    box.setAttribute('part', 'help-top');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', entry.topLabel ?? entry.label);
    box.lang = locale;
    top.box = box;
    if (!top.inline) {
      top.corner = top.element.shadowRoot?.querySelector('[part~="prompt"]') != null;
      box.toggleAttribute('data-corner', top.corner);
      top.element.before(box);
      return;
    }
    box.dataset.line = '';
    const mark = document.createElement('span');
    mark.className = 'help-hint astl-help-mark';
    mark.setAttribute('part', 'hint-offer');
    mark.lang = locale;
    top.mark = mark;
    ((top.element as { wordEnd?: HTMLElement | null }).wordEnd ?? top.element).after(mark);
    const why = document.createElement('span');
    why.className = 'help-why-mark';
    why.setAttribute('part', 'why-offer');
    why.lang = locale;
    why.hidden = true;
    top.why = why;
    mark.after(why);
    const last = under.get(top.line);
    if (last !== undefined) last.after(box);
    else if (top.into) top.line.append(box);
    else top.line.after(box);
    under.set(top.line, box);
  };

  /** A field's "Dlaczego?" icon: an "i" as information signs draw it, or a speech bubble where the host's CSS asks. */
  const whyGlyph = (): TemplateResult =>
    whyIcon === 'bubble'
      ? html`<svg class="help-icon" part="why-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path
            d="M3.5 4.5h13v8.5h-7l-4 3.5v-3.5h-2z"
          ></path></svg>`
      : html`<svg class="help-icon" part="why-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false"
          ><circle cx="10" cy="4.75" r="1.5" fill="currentColor" stroke="none"></circle><path
            d="M8 8.5h2.25v8M7.5 16.5h5.5"
          ></path></svg>`;

  /** The "?"'s icon: a question mark, or a light bulb (the frames' `tip` icon) where the host's CSS asks for one. */
  const glyph = (): TemplateResult =>
    icon === 'bulb'
      ? html`<svg class="help-icon" part="hint-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path
            d="M7.5 15.5h5M8.5 18h3M10 2.5a5 5 0 0 0-3 9c.6.5 1 1.2 1 2v.5h4v-.5c0-.8.4-1.5 1-2a5 5 0 0 0-3-9z"
          ></path></svg>`
      : html`<span class="help-icon" part="hint-icon" aria-hidden="true">?</span>`;

  const view = (entry: Row): TemplateResult | typeof nothing => {
    const open = !controller.readOnly;
    const next = entry.used < entry.total && help.hints && practice && open ? entry.used : null;
    const cost = next === null ? 0 : (entry.offer.hints[next] ?? 0);
    // In points where the view says them (views compiled before 0.2 only have the share).
    const points = next === null ? undefined : entry.offer.hintPoints?.[next];
    const costId = `astl-help-cost-${rows.indexOf(entry)}`;
    const check = entry.check !== null && open;
    // With the question: its next hint, the hints given and a failed request's problem go there.
    const top = withQuestion(entry);
    if (top !== null && top.box === null) build(entry, top);
    const costView =
      cost > 0
        ? html`<span class="help-cost" part="hint-cost" id=${costId}
            >${points === undefined ? t('help.hintCost', { percent: Math.round(cost * 100) }) : t('help.hintPoints', { points })}</span
          >`
        : nothing;
    const label = next === null ? '' : t('help.hint', { n: next + 1, total: entry.total });
    const button = (compact: boolean) =>
      html`<button
        type="button"
        class=${compact ? 'button help-hint-compact' : 'button'}
        part="hint-button"
        title=${compact ? label : nothing}
        aria-describedby=${cost > 0 ? costId : nothing}
        aria-disabled=${entry.pending ? 'true' : nothing}
        ?data-busy=${entry.hintBusy}
        @click=${() => void ask(entry)}
      >
        ${compact ? html`${glyph()}<span class="astl-vh">${label}</span>` : label}${working(entry.hintBusy, 'help.hintWaiting')}
      </button>`;
    const hintsView =
      entry.hints.length === 0
        ? nothing
        : html`<ol class="help-hints" part="hints">
            ${entry.hints.map(
              (hint) =>
                html`<li tabindex="-1" part="hint">
                  <span class="help-label" part="hint-label">${t('help.hintItem', { n: hint.n })}</span>${hint.content}
                </li>`,
            )}
          </ol>`;
    const problemView =
      entry.problem === null
        ? nothing
        : html`<p class="help-problem" part="help-problem" role="alert">${problemText(entry.problem)}</p>`;
    // A field's explanation with the question: an "i" after its "?" opens it under its line, as a hint given shows.
    const why = top?.inline === true && entry.explanation !== null;
    const whyId = `astl-help-why-${rows.indexOf(entry)}`;
    if (entry.top?.box) {
      const { box, mark } = entry.top;
      const given = entry.hints.length > 0 || entry.problem !== null;
      if (top === null) {
        box.hidden = true;
        render(nothing, box);
      } else if (top.inline) {
        // A field: its "?" right after it, its cost after that; the hints given, a problem and its explanation once
        // opened under its line.
        const opened = why && entry.whyOpen;
        box.hidden = !given && !opened;
        render(
          given || why
            ? html`${hintsView}${problemView}${
                why
                  ? html`<div class="help-why-text" part="why" id=${whyId} lang=${entry.lang} ?hidden=${!opened}>
                      <span class="help-label" part="why-label" lang=${locale}>${t('help.why')}</span
                      >${entry.explanation}
                    </div>`
                  : nothing
              }`
            : nothing,
          box,
        );
      } else {
        // A block: the hints given and a problem above it, then what the next one costs, its "?" at the end of the
        // block's first line.
        box.hidden = !given && next === null;
        box.toggleAttribute('data-offer', next !== null);
        render(
          html`${hintsView}${problemView}${
            next === null
              ? nothing
              : html`<span class="help-hint" part="hint-offer"
                  >${costView}<span class="help-corner">${button(true)}</span></span
                >`
          }`,
          box,
        );
      }
      if (mark !== null) {
        mark.hidden = top === null || next === null;
        render(mark.hidden ? nothing : html`${button(true)}${costView}`, mark);
        // A field never takes the "?"'s room in its line (`--astl-inline-line`, which inline components read), but in
        // a table's cell, whose fields keep their size and make the table scroll instead: there it keeps its whole
        // width (`--astl-inline-min`, which a select's buttons read), so its column takes it with its "?".
        const field = entry.top.element as HTMLElement;
        const inCell = CELLS.has(entry.top.line.localName);
        if (mark.hidden || inCell) field.style.removeProperty('--astl-inline-line');
        else field.style.setProperty('--astl-inline-line', 'calc(100% - var(--astl-help-room))');
        if (mark.hidden || !inCell) field.style.removeProperty('--astl-inline-min');
        else field.style.setProperty('--astl-inline-min', 'max-content');
      }
      const { why: whyMark } = entry.top;
      if (whyMark !== null) {
        whyMark.hidden = !why;
        render(
          why
            ? html`<button
                type="button"
                class="button help-hint-compact"
                part="why-button"
                title=${t('help.why')}
                aria-expanded=${entry.whyOpen ? 'true' : 'false'}
                aria-controls=${whyId}
                @click=${() => {
                  entry.whyOpen = !entry.whyOpen;
                  update();
                }}
              >
                ${whyGlyph()}<span class="astl-vh">${t('help.whyField', { n: entry.field })}</span>
              </button>`
            : nothing,
          whyMark,
        );
      }
    }
    // In the row, the button with its cost after it.
    const offerView =
      next === null
        ? nothing
        : html`<span class="help-hint" part="hint-offer">${button(false)}${costView}</span>`;
    const shows =
      check ||
      entry.feedback !== null ||
      (entry.explanation !== null && !why) ||
      (top === null && (next !== null || entry.hints.length > 0));
    entry.box.hidden = !shows && (top !== null || entry.problem === null);
    if (entry.box.hidden) return nothing;
    return html`${
      !check && (top !== null || next === null)
        ? nothing
        : html`<div class="help-actions" part="help-actions">
            ${
              check
                ? html`<button
                    type="button"
                    class="button"
                    part="check-button"
                    aria-disabled=${controller.canCheck() ? nothing : 'true'}
                    ?data-busy=${entry.checkBusy}
                    @click=${() => {
                      if (!controller.canCheck()) return;
                      void waiting(
                        (on) => {
                          entry.checkBusy = on;
                        },
                        () => host.check(entry.id),
                      );
                    }}
                  >
                    ${
                      entry.groups.length === 0
                        ? t('help.checkPage')
                        : entry.named
                          ? `${t('action.check')} ${entry.check}`
                          : html`${t('action.check')}<span class="astl-vh"> ${entry.check}</span>`
                    }${working(entry.checkBusy, 'action.checking')}
                  </button>`
                : nothing
            }${top !== null ? nothing : offerView}
          </div>`
    }
    ${top !== null ? nothing : hintsView}
    ${
      entry.feedback === null || entry.verdict === null
        ? nothing
        : html`<div class="help-feedback" part="help-feedback" data-verdict=${entry.verdict} ?data-own=${entry.ownVerdict}>
            ${renderVerdict(entry.verdict, t, { lang: locale, hiddenWord: entry.ownVerdict })}${entry.feedback}
          </div>`
    }
    ${
      entry.explanation === null || why
        ? nothing
        : html`<details class="help-why" part="help-why">
            <summary>${t('help.why')}</summary>
            ${entry.explanation}
          </details>`
    }
    ${top !== null ? nothing : problemView}`;
  };

  /**
   * The latest result of each question (its groups), from its own check, its page's or one of everything: once every
   * question has one, the overall result is theirs, with no request of its own. An answer changed since makes its
   * question's stale.
   */
  const latest = new Map<Row, readonly GroupResult[]>();
  const questions = each ? rows.filter((r) => r.groups.length > 0) : [];
  let composed = false;
  const take = (response: CheckResponse | SubmitResponse, only: ReadonlySet<string> | null = null): void => {
    for (const entry of questions) {
      if (only !== null && !only.has(entry.id)) continue;
      const own = response.result?.groups.filter((g) => entry.groups.includes(g.id)) ?? [];
      if (own.length > 0) latest.set(entry, own);
    }
  };
  const compose = (): string | null => {
    const done = questions.length > 0 && questions.every((entry) => latest.has(entry));
    if (!done) {
      if (composed) host.overall(null);
      composed = false;
      return null;
    }
    const groups = questions.flatMap((entry) => latest.get(entry) ?? []);
    const counts = { correct: 0, partial: 0, incorrect: 0, empty: 0, total: groups.length };
    for (const g of groups) counts[g.verdict]++;
    const sum = (pick: (g: GroupResult) => number) =>
      Math.round(groups.reduce((n, g) => n + pick(g), 0) * 1e6) / 1e6;
    const result: GradeResult = {
      score: sum((g) => g.score),
      max: sum((g) => g.max),
      correct: counts.correct === groups.length,
      slots: {},
      groups,
      pages: {},
      counts,
    };
    composed = true;
    return host.overall({ result, checksLeft: controller.checksLeft });
  };
  const say = (...parts: readonly (string | null | undefined)[]): void => {
    const text = parts.filter(Boolean).join(' ');
    if (text !== '') host.announce(text);
  };
  /** A row's verdict and feedback text, said after its check, as sentences. */
  const told = (entry: Row | undefined): string | null => {
    if (entry?.verdict == null) return null;
    const said = [t(`verdict.${entry.verdict}`), entry.feedback?.textContent?.trim()]
      .filter(Boolean)
      .join('. ');
    return /[.!?…]$/.test(said) ? said : `${said}.`;
  };

  const unsubscribe = controller.subscribe((change) => {
    if (change.type === 'result') {
      apply(change.response, null);
      take(change.response);
      // The player says a whole result itself.
      compose();
    } else if (change.type === 'element') {
      apply(change.response, new Set([change.id]));
      take(change.response);
      say(told(rows.find((r) => r.id === change.id)), compose());
    } else if (change.type === 'elements') {
      // Only its questions: a server that does not know `elements` grades everything, and the rest is not asked.
      const ids = new Set(change.ids);
      apply(change.response, ids);
      take(change.response, ids);
      const check = checkRows.find(
        (c) => c.targets.length === ids.size && c.targets.every((id) => ids.has(id)),
      );
      say(check === undefined ? null : summaryOf(check), compose());
    } else if (change.type === 'page-check') {
      apply(change.response, null);
      take(change.response);
      // What the page's check says: its feedback text, else how its questions came out.
      const counts = change.response.result.counts;
      const page =
        told(rows.find((r) => r.id === change.id)) ??
        VERDICT_ORDER.flatMap((v) =>
          counts[v] > 0 ? [t('result.countAnnounce', { verdict: t(`verdict.${v}`), count: counts[v] })] : [],
        ).join(' ');
      say(page, compose());
    } else if (change.type === 'answers') {
      const changed = Object.keys(change.answers);
      for (const entry of rows) {
        if (changed.some((id) => entry.slots.has(id))) {
          entry.verdict = null;
          entry.feedback = null;
          latest.delete(entry);
        }
      }
      compose();
    } else if (change.type === 'reset') {
      latest.clear();
      compose();
      for (const entry of rows) {
        entry.verdict = null;
        entry.feedback = null;
        entry.explanation = null;
      }
    }
    update();
  });
  update();

  return {
    destroy() {
      unsubscribe();
      for (const entry of rows) {
        entry.box.remove();
        entry.top?.box?.remove();
        entry.top?.mark?.remove();
      }
      for (const check of checkRows) {
        check.box.parentElement?.removeAttribute('data-shown');
        check.box.remove();
      }
    },
    refresh: update,
  };
}

// Rows sit in the content's flow, in the UI's type size. A page's row opens with a line across the page, under its
// floats. The feedback box has the verdict's colour and edge (solid, double, dashed, dotted), never colour alone;
// under a block, which says its verdict in words right above, it keeps the icon beside the text, the word hidden.
// "Check" comes first, then the hint: its cost stays by its button (closer than "Check" is) and wraps under it.
// With the question the hint is a round "?" in a line of text: `--astl-hint-size` (default 1.75rem, at least 24 px, the
// WCAG 2.5.8 size a target in a line of text may have), its icon a third of it smaller. After a field (after the end of
// its word, where letters follow it) it sits in the field's word, which never breaks before it (`words.ts`). Right
// after a field it stands in the room the field keeps at its end (a margin, which letter boxes leave free); after a
// word's end it takes that room itself, as nothing then could part a margin from its "?". Its middle is on the text's,
// its cost after it, free to go on to the next line; the hints given go in a box under that line. The field is never
// wider than its line less that room (`--astl-inline-line`). A block's box takes no
// room until it holds something (the hints given, a problem, what the next one costs, above the block); its "?" stands
// out of the flow at the end of the block's first line, as tall as a line of the content (the box keeps the content's
// type; only its texts take the UI's), and the block's `prompt` part keeps that much room at its end while it shows. A
// block without that part has its "?" at the end of the box, above it. A block's "?" stands in no line of text, so it
// takes presses on a square of `--astl-target-min` around it (centred on it, whatever its border), as every such target
// does; a field's takes them on itself, so it never takes a press meant for a field on the line above or below. A hint that takes a while turns its ring (the
// player's `data-busy`) in place of the "?", its icon hidden.
const helpSheet = css`
  .canvas {
    --astl-help-hint: max(24px, var(--astl-hint-size, 1.75rem));
    --astl-help-room: calc(var(--astl-help-hint) + var(--astl-space-1));
  }
  .canvas .astl-help {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--astl-space-2);
    margin-block: 0 var(--astl-space-4);
    font-size: var(--astl-size-ui);
    line-height: 1.4;
  }
  .canvas .astl-help[hidden] {
    display: none;
  }
  .canvas astl-check[data-shown] {
    display: block;
  }
  .help-summary {
    font-weight: 600;
  }
  .canvas .astl-help[data-page] {
    clear: both;
    padding-block-start: var(--astl-space-3);
    border-block-start: var(--astl-outline-width) solid var(--astl-line);
  }
  .help-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-2) var(--astl-space-5);
  }
  .help-hint {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-1) var(--astl-space-2);
  }
  .help-cost {
    color: var(--astl-ink-muted);
    font-size: var(--astl-size-small);
  }
  .canvas .astl-help-top {
    display: flex;
    flex-direction: column;
    gap: var(--astl-space-2);
    margin-block: 0 var(--astl-space-2);
  }
  .canvas .astl-help-top[data-line] {
    margin-block: var(--astl-space-2) var(--astl-space-3);
  }
  .canvas .astl-help-top[data-corner] {
    position: relative;
    margin-block: 0;
  }
  .canvas .astl-help-top[data-corner]:has(.help-hints, .help-problem, .help-cost) {
    padding-block-end: var(--astl-space-3);
  }
  .canvas :is(.astl-help-top, .astl-help-mark)[hidden] {
    display: none;
  }
  .astl-help-top > :is(.help-hints, .help-problem) {
    font-size: var(--astl-size-ui);
    line-height: 1.4;
  }
  .astl-help-top > .help-hint {
    align-self: flex-end;
    justify-content: flex-end;
    text-align: end;
  }
  .astl-help-top .help-corner {
    position: absolute;
    inset-block-start: 100%;
    inset-inline-end: 0;
    z-index: 1;
    display: flex;
    align-items: center;
    block-size: 1lh;
  }
  .astl-help-top:not([data-corner]) .help-corner {
    display: contents;
  }
  .canvas .astl-help-top[data-corner][data-offer] + *::part(prompt) {
    padding-inline-end: calc(var(--astl-help-hint) + var(--astl-space-2));
  }
  .canvas :not(.astl-word-end):has(+ .astl-help-mark:not([hidden])) {
    margin-inline-end: var(--astl-help-room);
  }
  .canvas .astl-help-mark {
    display: inline;
    margin-inline-start: calc(-1 * var(--astl-help-hint));
    line-height: 1;
    text-wrap-mode: wrap;
  }
  .canvas .astl-word-end + .astl-help-mark {
    margin-inline-start: var(--astl-space-1);
  }
  .canvas .help-why-mark {
    margin-inline-start: var(--astl-space-1);
    line-height: 1;
  }
  .canvas .help-why-mark[hidden] {
    display: none;
  }
  .help-why-mark > .button {
    vertical-align: middle;
  }
  .canvas .astl-help-mark:has(+ .help-why-mark:not([hidden])) {
    text-wrap-mode: nowrap;
  }
  .help-why-text[hidden] {
    display: none;
  }
  .astl-help-mark > * {
    vertical-align: middle;
  }
  .astl-help-mark > .help-cost {
    margin-inline-start: var(--astl-space-2);
  }
  .help-hint-compact {
    display: inline-grid;
    place-items: center;
    inline-size: var(--astl-help-hint);
    block-size: var(--astl-help-hint);
    min-inline-size: 0;
    min-block-size: 0;
    padding: 0;
    border-radius: 50%;
    font-size: calc(var(--astl-help-hint) * 0.6);
    font-weight: 700;
    line-height: 1;
  }
  .astl-help-top .help-hint-compact {
    position: relative;
  }
  .astl-help-top .help-hint-compact::after {
    content: '';
    position: absolute;
    inset: calc(50% - var(--astl-target-min) / 2);
  }
  .help-icon {
    display: block;
  }
  svg.help-icon {
    inline-size: 70%;
    block-size: 70%;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .help-hint-compact[data-busy] > .help-icon {
    visibility: hidden;
  }
  .help-hints {
    display: grid;
    gap: var(--astl-space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .help-hints li,
  .help-why-text,
  .help-feedback,
  .help-why {
    box-sizing: border-box;
    max-inline-size: 100%;
    padding-block: var(--astl-space-2);
    padding-inline: var(--astl-space-3);
    border: var(--astl-outline-width) solid var(--astl-line);
    border-radius: var(--astl-radius-m);
    background: var(--astl-surface-raised);
    color: var(--astl-ink);
  }
  .help-label {
    display: block;
    color: var(--astl-ink-muted);
    font-size: var(--astl-size-small);
    font-weight: 600;
  }
  .help-feedback {
    border-style: var(--astl-verdict-border);
    border-color: var(--astl-verdict-color);
    background: var(--astl-verdict-soft);
  }
  .help-feedback[data-own] {
    display: flex;
    align-items: flex-start;
    gap: var(--astl-space-2);
  }
  .help-feedback[data-own] > .astl-verdict {
    block-size: 1lh;
  }
  .help-feedback[data-own] > .help-content {
    flex: 1;
    min-inline-size: 0;
  }
  .help-content > :first-child {
    margin-block-start: 0;
  }
  .help-content > :last-child {
    margin-block-end: 0;
  }
  .help-why {
    padding-block: 0;
  }
  .help-why summary {
    display: flex;
    align-items: center;
    min-block-size: var(--astl-target-min);
    min-inline-size: var(--astl-target-min);
    cursor: pointer;
    font-weight: 600;
  }
  .help-why[open] {
    padding-block-end: var(--astl-space-2);
  }
  .help-problem {
    margin: 0;
    color: var(--astl-ink);
  }
`.styleSheet;

/** Adopts the rows' stylesheet in a player's root, once. */
function adoptHelpSheet(root: Node): void {
  if (helpSheet !== undefined && root instanceof ShadowRoot && !root.adoptedStyleSheets.includes(helpSheet)) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, helpSheet];
  }
}
