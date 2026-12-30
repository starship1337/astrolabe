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
 *   above the block. Nothing takes room for a hint before one is given. There the "?" asks for the first hint, then
 *   opens and closes the hints given; the next one comes from a round button at the end of the last hint's note, each
 *   asked for once;
 * - the feedback text of the last verdict, in a box of the verdict's colour and edge;
 * - "Dlaczego?", a disclosure with the explanation; with `hintPosition` `top` a question has it with the question
 *   instead, as its hints: a small round "i" right after its "?", after a field's word or in a block's corner, which
 *   opens it where its hints show (under the field's line, above the block). A hint and an explanation are one thing to
 *   see, drawn by the same code: a round button with the question (`trigger`) and the note it shows (`note`), told
 *   apart by their icon, their label and when they show (a hint when asked for, an explanation after a check). An open
 *   note with the question has a "×" (`closer`), and Escape in it or on its button closes it too, the focus going back
 *   to its "?" or "i". Each round button says what it is in a tooltip on a mouse's hover and the keyboard's focus
 *   (`help-tip`, one per player, in the top layer). A page's help, and a floated or placed question's, stays in its row,
 *   round there too with `top`: the hint's button after the Check, the "i" after it opening its note under them.
 * Every control and text of a row has a part of its own (`check-button`, `hint-offer`, `hint-button`, `hint-icon`,
 * `hint-cost`, `hints`, `hint`, `hint-label`, `help-feedback`, `help-why`, `help-problem`), in a flex row
 * (`help-actions`) inside a flex column (`help`), so a host orders, aligns, spaces or hides them in its own CSS; the DOM
 * goes in the order shown. A hint's and an explanation's share a part too, so one rule styles both: `help-button` (the
 * "?", the "i" and the row's hint button), `help-icon`, `help-offer` (a field's "?" with its cost, and its "i"),
 * `help-note` (a hint given, an explanation shown), `help-note-label` and `help-close` (the "×" of an open note with
 * the question, `hint-close` or `why-close` too); an explanation with its question has its own beside them
 * (`why-offer`, `why-button`, `why-icon`, `why`, `why-label`), and a hint its author calls important has `hint-key` on
 * its note, `hint-label-key` on its label, with a star (`hint-star`) in it, and `hint-button-key` on the button that
 * offers it or opens the hints it is one of; it says so in words too. The "?" and the "i" are as large as
 * `--astl-hint-size` says (24 px at least); the "?" draws the icon `--astl-hint-icon` names (`question`, the default,
 * or `bulb`), the "i" the one `--astl-why-icon` names (`info`, the default, or `bubble`), read when the rows are
 * drawn.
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
 * The advice by score (`@astl/core` score-bands.ts) is a box alike in both its places: a page's in its row, after a
 * check of the page or of everything; the document's in the result, after a hand-in, a check of everything or the check
 * that gives the last question its result, which says so (`Help.asking`).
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
  type CheckRequest,
  type CheckResponse,
  type CheckTree,
  type ComponentManifest,
  checkFor,
  checkParts,
  createI18n,
  DOC_TAG,
  type ElementHelp,
  FEEDBACK_VARIANTS,
  type Feedback,
  type GradeResult,
  type GroupResult,
  type GroupVerdict,
  HINT_IMPORTANCES,
  helpPolicy,
  isUngradedElement,
  MATERIALS_TAG,
  type MessageCatalog,
  PAGE_CHECK_ATTRIBUTE,
  type PlayerElementApi,
  planChecks,
  SCORE_BANDS_ATTRIBUTE,
  type ScoreAdvice,
  STEP_TAG,
  STEPS_TAG,
  type SubmitResponse,
  TASK_TAG,
  type Translate,
  type UrlPolicy,
} from '@astl/core';
import { css, html, nothing, render, svg, type TemplateResult } from 'lit';
import { renderVerdict } from '../a11y.js';
import type { AttemptController } from '../attempt/controller.js';
import en from '../messages/help/en.json' with { type: 'json' };
import pl from '../messages/help/pl.json' with { type: 'json' };
import { PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { runtime } from '../runtime.js';
import { adoptMathSheet } from './math.js';
import { anchorOf, holds, place, placed } from './place.js';
import { own, readContent } from './rows.js';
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
  /** What to say of the rubrics a page's check brought (rubric.ts), which the module says with its result; null for none. */
  compared(response: CheckResponse): string | null;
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
  /**
   * What to ask a checker: the check itself or, where it gives the last questions without a result theirs and the
   * document has advice by its score, one that says it completes the others (`CheckRequest.complete`).
   */
  asking(request: CheckRequest): CheckRequest;
  /** The document's advice a response brings, to show with its result, and what to say of it; null for none. */
  advice(response: CheckResponse | SubmitResponse): Advice | null;
}

export interface Advice {
  readonly view: TemplateResult;
  readonly text: string;
}

const COST = /^(?:0|1|0?\.\d{1,6}|1\.0{1,6})$/;
const POINTS = /^\d{1,9}(?:\.\d{1,6})?$/;

/**
 * What a view element offers, from its `HELP_ATTRIBUTES`; null when nothing. Costs outside 0..1 are left out, and
 * points and importances that do not go one to one with the costs.
 */
export function readHelp(el: Element): ElementHelp | null {
  const words = (name: string) => (el.getAttribute(name) ?? '').split(' ').filter(Boolean);
  const hints = words('hints').flatMap((w) => (COST.test(w) ? [Number(w)] : []));
  const points = words('hint-points');
  const levels = words('hint-importance').flatMap((w) => HINT_IMPORTANCES.find((l) => l === w) ?? []);
  const written = new Set(words('feedback'));
  const feedback = FEEDBACK_VARIANTS.filter((v) => written.has(v));
  const explanation = el.hasAttribute('explanation');
  if (hints.length === 0 && feedback.length === 0 && !explanation) return null;
  return {
    hints,
    ...(points.length === hints.length && points.every((w) => POINTS.test(w))
      ? { hintPoints: points.map(Number) }
      : {}),
    ...(levels.length === hints.length ? { hintImportance: levels } : {}),
    explanation,
    feedback,
  };
}

/** Whether the author calls hint `n` (from 1) important. */
const isKey = (entry: Row, n: number): boolean => entry.offer.hintImportance?.[n - 1] === 'key';

/** What a graded interaction without help of its own offers, where practice checks one question at a time. */
const NO_HELP: ElementHelp = { hints: [], explanation: false, feedback: [] };

const isFeedback = (v: unknown): v is Feedback =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as Feedback).html === 'string' &&
  FEEDBACK_VARIANTS.includes((v as Feedback).variant);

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
  /**
   * A task's help, on its own Check element: the questions that Check has, which the row's Check checks at once (its
   * id is the Check's); null for a question's row or a page's.
   */
  readonly targets: readonly string[] | null;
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
  /** A page's advice for its score, from its check, one of everything or the hand-in. */
  advice: HTMLElement | null;
  /** A field's number among the fields in lines of text, for its "Dlaczego?" with it; 0 for anything else. */
  readonly field: number;
  /** Its explanation with the field (`hintPosition` `top`) is open under the field's line. */
  whyOpen: boolean;
  /** Its hints given with the question (`hintPosition` `top`) show; its "?" opens and closes them. */
  hintsOpen: boolean;
}

/**
 * A question's hint and explanation with the question (`hintPosition` `top`). A field in a line of text: its "?" and its
 * "i" right after it (`mark`), the hints given and the explanation in a box under its line (after a paragraph or a
 * heading, at the end of a list item, under its table for a cell). A block: one box right before it, the hints given
 * and the explanation in it, its "?" and its "i" out of the flow at the end of the block's first line, whose `prompt`
 * part keeps room for them (`corner`; a block without one has them at the end of the box, above it). The boxes are made
 * the first time they are needed.
 */
interface Top {
  readonly element: Element;
  readonly inline: boolean;
  /** A field's line: its box goes into it (`into`) or after it. */
  readonly line: Element;
  readonly into: boolean;
  box: HTMLElement | null;
  /** A field's buttons after it, in one span (`astl-help-mark`): its "?" with its cost (`offer`), then its "i" (`why`). */
  mark: HTMLElement | null;
  offer: HTMLElement | null;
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
  return {
    element,
    inline,
    line: line ?? anchor,
    into,
    box: null,
    mark: null,
    offer: null,
    why: null,
    corner: false,
  };
}

/** What a button with the question gives: a hint, or the explanation. */
type HelpKind = 'hint' | 'why';

/** The drawn icons of the buttons with the question, in a box of 20 by 20, stroked (`svg.help-icon`). */
const GLYPHS = {
  bulb: svg`<path d="M7.5 15.5h5M8.5 18h3M10 2.5a5 5 0 0 0-3 9c.6.5 1 1.2 1 2v.5h4v-.5c0-.8.4-1.5 1-2a5 5 0 0 0-3-9z"></path>`,
  info: svg`<circle cx="10" cy="4.75" r="1.5" fill="currentColor" stroke="none"></circle><path d="M8 8.5h2.25v8M7.5 16.5h5.5"></path>`,
  bubble: svg`<path d="M3.5 4.5h13v8.5h-7l-4 3.5v-3.5h-2z"></path>`,
} as const;

/** The star of the frames' icons: filled before the words of an important hint, drawn in line with advice by score. */
const star = (part: string): TemplateResult =>
  html`<svg class="help-star" part=${part} viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M10 2.5l2.3 4.7 5.2.8-3.8 3.7.9 5.2-4.6-2.4-4.6 2.4.9-5.2-3.8-3.7 5.2-.8z"></path></svg>`;
const STAR = star('hint-star');

/** What advice says, for a screen reader: its text, its blocks parted, which it would run together. */
function said(advice: HTMLElement): string {
  const copy = advice.cloneNode(true) as HTMLElement;
  for (const block of copy.querySelectorAll('p, li, h2, h3, h4, td, th, br')) block.after(' ');
  return copy.textContent.replace(/\s+/g, ' ').trim();
}

/** The block a word's line is in: its nearest container that is no inline box (a paragraph, a list item, a cell). */
function blockOf(word: Element): Element {
  let at = word.parentElement;
  while (at?.parentElement && /^(?:inline|contents)$/.test(getComputedStyle(at).display))
    at = at.parentElement;
  return at ?? word;
}

/** Whether a word (a line box of it) sticks out of its block's content box, at either side. */
function overflows(word: Element, block: Element): boolean {
  const box = block.getBoundingClientRect();
  const style = getComputedStyle(block);
  const start = box.left + Number.parseFloat(style.borderLeftWidth) + Number.parseFloat(style.paddingLeft);
  const end = box.right - Number.parseFloat(style.borderRightWidth) - Number.parseFloat(style.paddingRight);
  return Array.from(word.getClientRects()).some((r) => r.left < start - 0.5 || r.right > end + 0.5);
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
      | 'top'
      | 'label'
      | 'topLabel'
      | 'check'
      | 'named'
      | 'ownVerdict'
      | 'groups'
      | 'slots'
      | 'field'
      | 'targets'
    >,
  ) => {
    const box = document.createElement('div');
    box.className = 'astl-help';
    box.setAttribute('part', 'help');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', extra.label);
    box.lang = locale;
    box.addEventListener('keydown', (event) => onEscape(entry, event, true));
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
      advice: null,
      whyOpen: false,
      hintsOpen: false,
    };
    rows.push(entry);
    return entry;
  };

  // Practice checking one question at a time: every graded question gets a row with its Check, help or not.
  const each = practice && help.checkScope === 'interaction';
  // An opinion (an element an `ungraded` attribute leaves ungraded) has no Check and no help, as an ungraded type.
  const isGraded = ({ element, manifest }: HelpHost['mounted'][number]) =>
    manifest.graded && element.slotIds.length > 0 && !isUngradedElement(manifest, element);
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
    // Steps stand in a list of the player's own (steps.ts), which the view does not have.
    children: (node) =>
      node.localName === STEPS_TAG
        ? Array.from(node.querySelectorAll(`:scope > ${MATERIALS_TAG}, :scope > * > ${STEP_TAG}`))
        : Array.from(node.children),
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
    // The player numbers the fields in lines of text a student answers: a scratch field is never asked.
    if (inline && !isUngradedElement(manifest, element)) field++;
    const graded = isGraded(mounted);
    const offer = manifest.graded ? (readHelp(element) ?? (each && graded ? NO_HELP : null)) : null;
    if (offer === null) continue;
    const n = field;
    const anchor = anchorOf(element);
    const entry = row(element, offer, {
      top:
        (offer.hints.length > 0 || offer.explanation) && !placed(anchor)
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
      targets: null,
    });
    (after.get(anchor) ?? anchor).after(entry.box);
    after.set(anchor, entry.box);
    place(entry.box, anchor);
  }
  host.pages.forEach((page, index) => {
    if (page.localName !== 'astl-page') return;
    // A page with help and without `check` (a 0.1 source) gets its Check all the same: its help needs a check.
    // So does one with advice by its own score.
    const offer = readHelp(page) ?? (page.hasAttribute(SCORE_BANDS_ATTRIBUTE) ? NO_HELP : null);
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
      targets: null,
    });
    entry.box.dataset.page = '';
    page.append(entry.box);
  });
  // A task's help is on its own Check element: one row for both, in it, its Check first where practice checks a
  // question at a time, then the help as a page's row has it; elsewhere the row offers the hints, and a whole check or
  // the hand-in brings the rest.
  const mountedById = new Map(host.mounted.map(({ element }) => [element.id, element]));
  const tasks = new Set<Element>();
  for (const page of host.pages) {
    for (const element of page.querySelectorAll<HTMLElement>(CHECK_TAG)) {
      const offer = readHelp(element);
      if (offer === null) continue;
      const mounted = checkFor(element.getAttribute(CHECK_FOR_ATTRIBUTE)).flatMap((id) => {
        const question = questionIds.has(id) ? mountedById.get(id) : undefined;
        return question === undefined ? [] : [question];
      });
      if (mounted.length === 0) continue;
      const entry = row(element, offer, {
        top: null,
        label: t('help.labelTask'),
        topLabel: null,
        check: each ? '' : null,
        named: false,
        ownVerdict: false,
        groups: mounted.flatMap((question) => [question.id, ...(question.groupIds ?? [])]),
        slots: new Set(mounted.flatMap((question) => question.slotIds)),
        field: 0,
        targets: mounted.map((question) => question.id),
      });
      entry.box.dataset.task = '';
      element.dataset.shown = '';
      element.append(entry.box);
      tasks.add(element);
    }
  }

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
    if (tasks.has(element)) continue;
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

  const content = (value: unknown, { lang, dir }: Pick<Row, 'lang' | 'dir'>): HTMLElement | null => {
    if (typeof value !== 'string') return null;
    const shown = readContent(value, host.urlPolicy);
    if (lang) shown.lang = lang;
    if (dir) shown.dir = dir;
    // A view may have no formula while its help has some.
    if (shown.querySelector('math') !== null) adoptMathSheet(host.root);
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
      entry.advice = content(own(response.advice?.pages, entry.id), entry);
    }
  };

  /** A box of advice by score, in a page's row and in the result. Its text is content, whatever it stands beside. */
  const adviceView = (advice: HTMLElement): TemplateResult =>
    html`<div class="help-advice" part="advice">
      ${star('advice-icon')}<span class="astl-vh">${t('help.advice')}</span>
      <div class="canvas">${advice}</div>
    </div>`;
  const doc = host.pages[0]?.closest<HTMLElement>(DOC_TAG) ?? null;
  /** The document's advice as last read, so drawing the result again keeps its text in place. */
  let read: { readonly html: string; readonly advice: Advice | null } | null = null;
  const advice = (response: CheckResponse | SubmitResponse): Advice | null => {
    const html = response.advice?.document;
    if (typeof html !== 'string') return null;
    if (read?.html !== html) {
      const text = content(html, { lang: doc?.lang ?? '', dir: doc?.dir ?? '' });
      read = { html, advice: text && { view: adviceView(text), text: said(text) } };
    }
    return read.advice;
  };

  /**
   * The words a field's buttons went into (`words.ts`). Where a word has two or more side by side at its end (a field's
   * "?" and "i", the "?" of two of its fields), they keep together, never one alone at the start of the next line; only
   * a word wider than its whole line with them lets them go on to the next line (`data-wrap`), rather than make the page
   * scroll sideways. Measured after each drawing and when such a word's block changes its size.
   */
  const marked = new Set<HTMLElement>();
  const watched = new Set<Element>();
  let resized: ResizeObserver | null = null;
  const fitWords = (): void => {
    for (const word of marked) word.removeAttribute('data-wrap');
    const crowded = [...marked].filter(
      (word) => word.isConnected && word.querySelectorAll('.astl-help-mark > :not([hidden])').length > 1,
    );
    const wide = crowded.filter((word) => {
      const block = blockOf(word);
      if (!watched.has(block)) {
        watched.add(block);
        resized ??= new ResizeObserver(() => requestAnimationFrame(fitWords));
        resized.observe(block);
      }
      return overflows(word, block);
    });
    for (const word of wide) word.setAttribute('data-wrap', '');
  };

  /**
   * The tooltip of the round buttons with the question (a "?", an "i", the next hint's, a "×"): what each is, in the
   * words of its `data-tip`, while a mouse or a pen is over it or the keyboard's focus is on it, never on a touch, which
   * presses at once. One per player, in the top layer (a manual popover), so no box clips it, a table's or a narrow
   * card's included; anchored to its button (`anchor-name`), above it, below where the window has no room above. It
   * stays while the pointer goes on to it and goes with Escape (WCAG 1.4.13), and comes back only once the pointer and
   * the focus have left that button. Screen readers have the button's own name: they never get the tooltip.
   */
  const tipRoot = host.root instanceof ShadowRoot ? host.root : null;
  const tip = document.createElement('span');
  tip.className = 'astl-help-tip';
  tip.setAttribute('part', 'help-tip');
  tip.setAttribute('aria-hidden', 'true');
  tip.popover = 'manual';
  tip.lang = locale;
  tipRoot?.append(tip);
  /** The button the tooltip names, the one Escape sent it away from, and the timer of its going. */
  let tipFor: HTMLElement | null = null;
  let tipOff: HTMLElement | null = null;
  let tipGoing = 0;
  const onTipKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    tipOff = tipFor;
    hideTip();
  };
  const hideTip = (): void => {
    clearTimeout(tipGoing);
    if (tip.matches(':popover-open')) tip.hidePopover();
    tipFor?.style.removeProperty('anchor-name');
    tipFor = null;
    document.removeEventListener('keydown', onTipKey, true);
  };
  const showTip = (button: HTMLElement): void => {
    clearTimeout(tipGoing);
    if (button === tipOff || !button.isConnected) return;
    if (tipFor !== button) {
      tipFor?.style.removeProperty('anchor-name');
      button.style.setProperty('anchor-name', '--astl-help-tip');
      tipFor = button;
    }
    tip.textContent = button.dataset.tip ?? '';
    if (!tip.isConnected) tipRoot?.append(tip);
    if (tip.isConnected && !tip.matches(':popover-open')) {
      tip.showPopover();
      document.addEventListener('keydown', onTipKey, true);
    }
  };
  const tipOf = (target: EventTarget | null): HTMLElement | null =>
    target instanceof Element ? target.closest<HTMLElement>('[data-tip]') : null;
  const listening = new AbortController();
  const options = { signal: listening.signal };
  tipRoot?.addEventListener(
    'pointerover',
    (event) => {
      const { pointerType } = event as PointerEvent;
      if (pointerType !== 'mouse' && pointerType !== 'pen') return;
      const button = tipOf(event.target);
      if (button !== null) showTip(button);
      else if (event.target === tip) clearTimeout(tipGoing);
    },
    options,
  );
  tipRoot?.addEventListener(
    'pointerout',
    (event) => {
      const from = event.target === tip ? tipFor : tipOf(event.target);
      const to = (event as PointerEvent).relatedTarget;
      if (from === null || (to instanceof Node && (from.contains(to) || tip.contains(to)))) return;
      if (from === tipOff) tipOff = null;
      if (from !== tipFor) return;
      // A moment later: the pointer may be on its way to the tooltip.
      clearTimeout(tipGoing);
      tipGoing = window.setTimeout(hideTip, 150);
    },
    options,
  );
  tipRoot?.addEventListener(
    'focusin',
    (event) => {
      const button = tipOf(event.target);
      if (button?.matches(':focus-visible')) showTip(button);
    },
    options,
  );
  tipRoot?.addEventListener(
    'focusout',
    (event) => {
      const button = tipOf(event.target);
      if (button === null) return;
      if (button === tipOff) tipOff = null;
      if (button === tipFor) hideTip();
    },
    options,
  );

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
    if (marked.size > 0) fitWords();
    // A button keeps its tooltip through a drawing, in its new words ("?" asked: "Podpowiedzi"); one gone takes it.
    if (tipFor?.isConnected) tip.textContent = tipFor.dataset.tip ?? '';
    else if (tipFor !== null) hideTip();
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
  const summaryOf = (targets: readonly string[]): string | null => {
    const results = targets.map((id) => {
      const entry = rows.find((r) => r.id === id);
      return entry === undefined ? undefined : latest.get(entry);
    });
    if (results.some((groups) => groups === undefined)) return null;
    const correct = results.filter(
      (groups) => overall((groups ?? []).map((g) => g.verdict)) === 'correct',
    ).length;
    return t('help.checkSummary', { correct, total: targets.length });
  };

  const checkView = (check: CheckRow): TemplateResult | typeof nothing => {
    check.box.hidden = controller.readOnly;
    if (controller.readOnly) return nothing;
    const summary = summaryOf(check.targets);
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
      entry.hintsOpen = true;
      entry.used = index + 1;
      entry.total = isCount(hint.left) ? entry.used + hint.left : Math.max(entry.total, entry.used);
      host.announce(
        t('help.hintAnnounce', {
          n: index + 1,
          key: isKey(entry, index + 1) ? 'yes' : 'no',
          text: shown.textContent?.trim() ?? '',
        }),
      );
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
      // A hint given takes the button that asked for it away (the row's at the last hint; with the question the next
      // hint's, which goes into the new hint's note; never the "?", which stays to open and close them): the focus
      // goes to the hint given, not to the page.
      if (focused && !active?.isConnected) {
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
   * Makes the boxes of a question's hint and explanation with it, the first time they are needed: a block's box right
   * before it, its "?" and "i" at the end of its first line where that line is a part of its own (`prompt`, as every
   * built-in's is); a field's "?" and "i" right after it, or where letters follow it in its word after the word's end
   * that the field draws its verdict in (`wordEnd`), so in the word that never breaks around it (`words.ts`); its box
   * under its line (under its table for a cell), after the boxes of the fields before it there.
   */
  const build = (entry: Row, top: Top): void => {
    const box = document.createElement('div');
    box.className = 'astl-help-top';
    box.setAttribute('part', 'help-top');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', entry.topLabel ?? entry.label);
    box.lang = locale;
    box.addEventListener('keydown', (event) => onEscape(entry, event));
    top.box = box;
    if (!top.inline) {
      top.corner = top.element.shadowRoot?.querySelector('[part~="prompt"]') != null;
      box.toggleAttribute('data-corner', top.corner);
      top.element.before(box);
      return;
    }
    box.dataset.line = '';
    const mark = document.createElement('span');
    mark.className = 'astl-help-mark';
    mark.lang = locale;
    const offer = (kind: 'hint' | 'why') => {
      const span = document.createElement('span');
      span.className = 'astl-help-offer';
      span.setAttribute('part', `${kind}-offer help-offer`);
      span.hidden = true;
      mark.append(span);
      return span;
    };
    top.offer = offer('hint');
    top.why = offer('why');
    top.mark = mark;
    mark.addEventListener('keydown', (event) => onEscape(entry, event));
    ((top.element as { wordEnd?: HTMLElement | null }).wordEnd ?? top.element).after(mark);
    const word = mark.closest<HTMLElement>('.astl-word');
    if (word !== null) marked.add(word);
    // A field in a table's cell has its box under the table (after the box the player scrolls it in): a note open in
    // the cell would widen its column, and a table too wide for its column scrolls its fields out of sight.
    const table = CELLS.has(top.line.localName) ? top.line.closest('table') : null;
    const below = table === null ? null : (table.closest('.astl-table') ?? table);
    const line = below ?? top.line;
    const last = under.get(line);
    if (last !== undefined) last.after(box);
    else if (below !== null) below.after(box);
    else if (top.into) top.line.append(box);
    else top.line.after(box);
    under.set(line, box);
  };

  /**
   * The icon of a button with the question (`help-icon`, and its kind's part): the "?" draws a question mark or a light
   * bulb (the frames' `tip` icon), the "i" of an explanation an "i" as information signs draw it or a speech bubble,
   * as the host's CSS asks (`--astl-hint-icon`, `--astl-why-icon`).
   */
  const glyph = (kind: HelpKind): TemplateResult => {
    const shape = kind === 'hint' ? icon : whyIcon;
    if (shape === 'question')
      return html`<span class="help-icon" part="hint-icon help-icon" aria-hidden="true">?</span>`;
    return html`<svg class="help-icon" part="${kind}-icon help-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${GLYPHS[shape]}</svg>`;
  };

  /**
   * A button that gives help with a question, the same for a hint and an explanation: `help-button` and its kind's part
   * (`hint-button`, `why-button`); round with the question (`compact`: its icon, its name for screen readers, and what
   * it is in its tooltip, `tip`, its name unless said), its name as text in a row. `key`: an important hint's.
   */
  const trigger = (
    kind: HelpKind,
    compact: boolean,
    name: string,
    state: {
      readonly describedBy?: string | undefined;
      readonly disabled?: boolean;
      readonly busy?: boolean;
      readonly expanded?: boolean;
      readonly controls?: string;
      readonly tip?: string;
      readonly key?: boolean;
    },
    press: () => void,
  ): TemplateResult =>
    html`<button
      type="button"
      class="button${compact ? ' help-hint-compact' : ''}${state.key === true ? ' help-key' : ''}"
      part="${kind}-button help-button${state.key === true ? ' hint-button-key' : ''}"
      data-tip=${compact ? (state.tip ?? name) : nothing}
      aria-describedby=${state.describedBy ?? nothing}
      aria-disabled=${state.disabled === true ? 'true' : nothing}
      aria-expanded=${state.expanded === undefined ? nothing : String(state.expanded)}
      aria-controls=${state.controls ?? nothing}
      ?data-busy=${state.busy === true}
      @click=${press}
    >
      ${compact ? html`${glyph(kind)}<span class="astl-vh">${name}</span>` : html`${state.key === true ? STAR : nothing}${name}`}${working(state.busy === true, 'help.hintWaiting')}
    </button>`;

  /**
   * What a button with the question shows, the same for a hint given and an explanation opened: its label
   * (`help-note-label`, and `hint-label` or `why-label`) above its text, in a `help-note` framed alike.
   */
  const note = (kind: HelpKind, label: string, content: HTMLElement | null, key = false): TemplateResult =>
    html`<span class="help-label" part="${kind}-label help-note-label${key ? ' hint-label-key' : ''}"
        >${key ? STAR : nothing}${label}</span
      >${content}`;

  /**
   * The button with the question that opens and closes a kind's note: a field's "?" or "i" after it, a block's in the
   * corner of its box (never the next hint's, in a note of that box).
   */
  const triggerOf = (entry: Row, kind: HelpKind): HTMLElement | null | undefined =>
    (
      (withQuestion(entry) === null
        ? entry.box.querySelector('.help-actions')
        : kind === 'why'
          ? entry.top?.why
          : entry.top?.offer) ?? entry.top?.box?.querySelector('.help-corner')
    )?.querySelector<HTMLElement>(`[part~="${kind}-button"]`);

  /** Closes a kind's note with the question and gives the focus back to the button that opens it. */
  const close = (entry: Row, kind: HelpKind): void => {
    if (kind === 'why') entry.whyOpen = false;
    else entry.hintsOpen = false;
    update();
    triggerOf(entry, kind)?.focus();
  };

  /** Escape in a note with the question, or on its button, closes it; in a row, an explanation's (its hints stay). */
  const onEscape = (entry: Row, event: KeyboardEvent, row = false): void => {
    if (event.key !== 'Escape') return;
    const target = event.composedPath()[0];
    const why = target instanceof Element && target.closest('[part~="why"], [part~="why-offer"]') !== null;
    if (why ? !entry.whyOpen : row || !entry.hintsOpen) return;
    event.preventDefault();
    event.stopPropagation();
    close(entry, why ? 'why' : 'hint');
  };

  /** The "×" in an open note with the question: `help-close`, and `hint-close` or `why-close`. */
  const closer = (entry: Row, kind: HelpKind): TemplateResult =>
    html`<button
      type="button"
      class="help-close"
      part="${kind}-close help-close"
      data-tip=${t(kind === 'why' ? 'help.closeWhy' : 'help.closeHint')}
      @click=${() => close(entry, kind)}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M5.5 5.5l9 9M14.5 5.5l-9 9"></path></svg
      ><span class="astl-vh">${t(kind === 'why' ? 'help.closeWhy' : 'help.closeHint')}</span>
    </button>`;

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
    const key = next !== null && isKey(entry, next + 1);
    const label =
      next === null ? '' : t('help.hint', { n: next + 1, total: entry.total, key: key ? 'yes' : 'no' });
    const button = (compact: boolean) =>
      trigger(
        'hint',
        compact,
        label,
        { describedBy: cost > 0 ? costId : undefined, disabled: entry.pending, busy: entry.hintBusy, key },
        () => void ask(entry),
      );
    const given = entry.hints.length > 0;
    const hintsId = `astl-help-hints-${rows.indexOf(entry)}`;
    // With the question the "?" opens the hints and closes them again; it asks for the first one, and the next ones
    // come from a button in the last hint's note, each costing once.
    const toggle = () =>
      given
        ? trigger(
            'hint',
            true,
            entry.topLabel ?? label,
            {
              expanded: entry.hintsOpen,
              controls: hintsId,
              tip: t('help.hints'),
              key: entry.hints.some((hint) => isKey(entry, hint.n)),
            },
            () => {
              entry.hintsOpen = !entry.hintsOpen;
              update();
            },
          )
        : trigger(
            'hint',
            true,
            label,
            {
              describedBy: cost > 0 ? costId : undefined,
              disabled: entry.pending,
              busy: entry.hintBusy,
              // Nothing to point at before the first hint: it controls the hints once they are given.
              expanded: false,
              key,
            },
            () => void ask(entry),
          );
    const offered = help.hints && practice && open && (next !== null || given);
    const shut = top !== null && !entry.hintsOpen;
    // With the question the next hint's button is round too, the "?"'s icon, in the last hint's note at its end (under
    // its "×"), what it costs before it: it goes on into each new note.
    const nextView =
      top !== null && given && next !== null && !shut
        ? html`<span class="help-hint help-next" part="hint-offer">${costView}${button(true)}</span>`
        : nothing;
    const hintsView = !given
      ? nothing
      : html`<ol class="help-hints" part="hints" id=${hintsId} ?hidden=${shut}>
            ${entry.hints.map((hint, i) => {
              const own = isKey(entry, hint.n);
              const name = t('help.hintItem', { n: hint.n, key: own ? 'yes' : 'no' });
              return html`<li
                tabindex="-1"
                class="help-note${own ? ' help-key' : ''}"
                part="hint help-note${own ? ' hint-key' : ''}"
              >
                ${note('hint', name, hint.content, own)}${
                  i === 0 && top !== null ? closer(entry, 'hint') : nothing
                }${i === entry.hints.length - 1 ? nextView : nothing}
              </li>`;
            })}
          </ol>`;
    const problemView =
      entry.problem === null
        ? nothing
        : html`<p class="help-problem" part="help-problem" role="alert">${problemText(entry.problem)}</p>`;
    // An explanation with the question, the same as a hint: an "i" after a field's "?" opens it under its line, an "i"
    // after a block's "?", in its corner, above the block, as its hints given show.
    const why = top !== null && entry.explanation !== null;
    const whyId = `astl-help-why-${rows.indexOf(entry)}`;
    const whyNote = (shown: boolean) =>
      shown
        ? html`<div class="help-note" part="why help-note" id=${whyId} ?hidden=${!entry.whyOpen}>
          ${note('why', t('help.explanation'), entry.explanation)}${closer(entry, 'why')}
        </div>`
        : nothing;
    const whyButton = () =>
      trigger(
        'why',
        true,
        entry.targets !== null
          ? t('help.whyTask')
          : entry.groups.length === 0
            ? t('help.whyPage')
            : entry.field > 0
              ? t('help.whyField', { n: entry.field })
              : t('help.whyQuestion'),
        { expanded: entry.whyOpen, controls: whyId, tip: t('help.explanation') },
        () => {
          entry.whyOpen = !entry.whyOpen;
          update();
        },
      );
    if (entry.top?.box) {
      const { box, mark } = entry.top;
      const shown = (given && entry.hintsOpen) || entry.problem !== null || (why && entry.whyOpen);
      if (top === null) {
        box.hidden = true;
        render(nothing, box);
        if (!entry.top.inline) (entry.top.element as HTMLElement).style.removeProperty('--astl-help-marks');
      } else if (top.inline) {
        // A field: its "?" right after it, its cost after that, then its "i"; the hints given, a problem and its
        // explanation once opened under its line.
        box.hidden = !shown;
        render(
          given || entry.problem !== null || why ? html`${hintsView}${problemView}${whyNote(why)}` : nothing,
          box,
        );
      } else {
        // A block: the hints given, a problem and its explanation above it, then what the first hint costs; its "?"
        // and its "i" at the end of the block's first line, whose prompt keeps a room for each (`--astl-help-marks`).
        const buttons = Number(offered) + Number(why);
        box.hidden = !shown && buttons === 0;
        box.toggleAttribute('data-offer', buttons > 0);
        const element = top.element as HTMLElement;
        if (buttons > 0) element.style.setProperty('--astl-help-marks', String(buttons));
        else element.style.removeProperty('--astl-help-marks');
        render(
          html`${hintsView}${problemView}${whyNote(why)}${
            offered && !given && cost > 0 ? html`<span class="help-hint">${costView}</span>` : nothing
          }${
            buttons === 0
              ? nothing
              : html`<span class="help-corner">${
                  offered
                    ? html`<span class="astl-help-offer" part="hint-offer help-offer">${toggle()}</span>`
                    : nothing
                }${
                  why
                    ? html`<span class="astl-help-offer" part="why-offer help-offer">${whyButton()}</span>`
                    : nothing
                }</span>`
          }`,
          box,
        );
      }
      const { offer, why: whyOffer } = entry.top;
      if (mark !== null && offer !== null && whyOffer !== null) {
        offer.hidden = top === null || !offered;
        render(offer.hidden ? nothing : html`${toggle()}${given ? nothing : costView}`, offer);
        whyOffer.hidden = !why;
        render(why ? whyButton() : nothing, whyOffer);
        mark.hidden = offer.hidden && whyOffer.hidden;
        // A field never takes its buttons' room in its line (`--astl-inline-line`, which inline components read; the
        // line itself is `--astl-line-room` in a box as wide as its content, `styled.ts`), one room each
        // (`--astl-help-marks`), but in a table's cell, whose fields keep their size and make the table scroll
        // instead: there it keeps its whole width (`--astl-inline-min`, which a select's buttons read) and no room at
        // its end (`data-loose`): its buttons follow it, and go on under it where the column has no room for them
        // beside it (under each other where it is narrower than both), so neither they nor a check (its verdict, its
        // "i") make the column wider than the field itself.
        const field = entry.top.element as HTMLElement;
        const inCell = CELLS.has(entry.top.line.localName);
        const buttons = Number(!offer.hidden) + Number(!whyOffer.hidden);
        const loose = inCell && !mark.hidden;
        // Letter boxes measure the room at the field's end: told when it goes or comes back.
        if (mark.hasAttribute('data-loose') !== loose) {
          mark.toggleAttribute('data-loose', loose);
          (field as { requestUpdate?: () => void }).requestUpdate?.();
        }
        for (const el of [field, mark]) {
          if (buttons > 0) el.style.setProperty('--astl-help-marks', String(buttons));
          else el.style.removeProperty('--astl-help-marks');
        }
        if (mark.hidden || inCell) field.style.removeProperty('--astl-inline-line');
        else
          field.style.setProperty(
            '--astl-inline-line',
            'calc(var(--astl-line-room, 100%) - var(--astl-help-marks) * var(--astl-help-room))',
          );
        if (mark.hidden || !inCell) field.style.removeProperty('--astl-inline-min');
        else field.style.setProperty('--astl-inline-min', 'max-content');
        // After the end of its word (letters or a full stop after it), a field that sizes itself to its line keeps
        // its buttons' room there (letter boxes measure them): told when they show, hide or change.
        const key = mark.hidden || inCell ? '' : String(buttons);
        if ((field as { wordEnd?: HTMLElement | null }).wordEnd && mark.dataset.room !== key) {
          mark.dataset.room = key;
          (field as { requestUpdate?: () => void }).requestUpdate?.();
        }
      }
    }
    // In the row, the button with its cost after it.
    // In the row, the button with its cost after it, then the explanation: a page's, and a floated or placed
    // question's, stay in its row, round there too where hints go with the question (`round`), the bulb after its
    // Check and the "i" after that, which opens its note under them.
    const round = host.hintPosition() === 'top';
    const offerView =
      next === null
        ? nothing
        : html`<span class="help-hint" part="hint-offer">${button(round)}${costView}</span>`;
    const rowWhy = entry.explanation !== null && !why;
    // How its questions came out, after its Check, as a Check element's row says it: a task's row, and a page's with the
    // advice for how they did.
    const counted = entry.targets ?? (entry.advice === null ? null : asked(entry.slots).map(({ id }) => id));
    const summary = check && counted !== null ? summaryOf(counted) : null;
    const summaryId = `astl-help-summary-${rows.indexOf(entry)}`;
    const shows =
      check ||
      entry.feedback !== null ||
      entry.advice !== null ||
      rowWhy ||
      (top === null && (next !== null || entry.hints.length > 0));
    entry.box.hidden = !shows && (top !== null || entry.problem === null);
    if (entry.box.hidden) return nothing;
    return html`${
      !check && (top !== null || next === null) && !(rowWhy && round)
        ? nothing
        : html`<div class="help-actions" part="help-actions">
            ${
              check
                ? html`<button
                    type="button"
                    class="button"
                    part="check-button"
                    aria-describedby=${summary === null ? nothing : summaryId}
                    aria-disabled=${controller.canCheck() ? nothing : 'true'}
                    ?data-busy=${entry.checkBusy}
                    @click=${() => {
                      if (!controller.canCheck()) return;
                      const targets = entry.targets;
                      void waiting(
                        (on) => {
                          entry.checkBusy = on;
                        },
                        () => (targets === null ? host.check(entry.id) : host.checkMany(targets)),
                      );
                    }}
                  >
                    ${
                      entry.targets !== null
                        ? html`${t('help.checkTask')}<span class="astl-vh">
                            ${t('help.checkMany', { count: entry.targets.length })}</span
                          >`
                        : entry.groups.length === 0
                          ? t('help.checkPage')
                          : entry.named
                            ? `${t('action.check')} ${entry.check}`
                            : html`${t('action.check')}<span class="astl-vh"> ${entry.check}</span>`
                    }${working(entry.checkBusy, 'action.checking')}
                  </button>${
                    summary === null
                      ? nothing
                      : html`<span class="help-summary" part="check-summary" id=${summaryId}>${summary}</span>`
                  }`
                : nothing
            }${top !== null ? nothing : offerView}${
              rowWhy && round
                ? html`<span class="astl-help-offer" part="why-offer help-offer">${whyButton()}</span>`
                : nothing
            }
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
    ${entry.advice === null ? nothing : adviceView(entry.advice)}
    ${
      !rowWhy
        ? nothing
        : round
          ? whyNote(true)
          : html`<details class="help-why help-note" part="help-why help-note">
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
  const questions = each ? rows.filter((r) => r.groups.length > 0 && r.targets === null) : [];
  /** The questions with a slot among these. */
  const asked = (slots: ReadonlySet<string>): Row[] =>
    questions.filter((entry) => [...entry.slots].some((id) => slots.has(id)));
  let composed = false;
  /** What the latest check brought for the whole result, which is that of the check that completed it. */
  let whole: ScoreAdvice | undefined;
  const take = (response: CheckResponse | SubmitResponse, only: ReadonlySet<string> | null = null): void => {
    whole = response.advice;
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
    return host.overall({
      result,
      checksLeft: controller.checksLeft,
      ...(whole === undefined ? {} : { advice: whole }),
    });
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
      // An open answer has no row: its check brings what to compare it with (rubric.ts), and no result.
      const entry = rows.find((r) => r.id === change.id);
      if (entry === undefined) return;
      apply(change.response, new Set([change.id]));
      take(change.response);
      say(told(entry), compose());
    } else if (change.type === 'elements') {
      // Only its questions: a server that does not know `elements` grades everything, and the rest is not asked.
      const ids = new Set(change.ids);
      const same = (targets: readonly string[]) =>
        targets.length === ids.size && targets.every((id) => ids.has(id));
      // A task's help comes with a check of its questions, all of them: its row is told what it brings.
      const task = rows.find((r) => r.targets !== null && same(r.targets));
      apply(change.response, task === undefined ? ids : new Set([...ids, task.id]));
      take(change.response, ids);
      const check = checkRows.find((c) => same(c.targets));
      const targets = check?.targets ?? task?.targets ?? null;
      say(targets === null ? null : summaryOf(targets), task?.feedback?.textContent?.trim(), compose());
    } else if (change.type === 'page-check') {
      apply(change.response, null);
      take(change.response);
      // What the page's check says: its feedback text, else how its questions came out.
      const counts = change.response.result.counts;
      const row = rows.find((r) => r.id === change.id);
      const page =
        told(row) ??
        VERDICT_ORDER.flatMap((v) =>
          counts[v] > 0 ? [t('result.countAnnounce', { verdict: t(`verdict.${v}`), count: counts[v] })] : [],
        ).join(' ');
      say(page, row?.advice && said(row.advice), host.compared(change.response), compose());
    } else if (change.type === 'answers') {
      const changed = Object.keys(change.answers);
      for (const entry of rows) {
        if (changed.some((id) => entry.slots.has(id))) {
          entry.verdict = null;
          entry.feedback = null;
          entry.advice = null;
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
        entry.advice = null;
      }
    }
    update();
  });
  update();

  return {
    destroy() {
      unsubscribe();
      resized?.disconnect();
      hideTip();
      listening.abort();
      tip.remove();
      for (const word of marked) word.removeAttribute('data-wrap');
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
    asking(request) {
      if (doc?.hasAttribute(SCORE_BANDS_ATTRIBUTE) !== true) return request;
      const { page, element, elements } = request;
      const slots = page === undefined ? [] : (controller.pages.find((p) => p.id === page)?.slotIds ?? []);
      const now =
        page === undefined
          ? questions.filter(({ id }) => id === element || elements?.includes(id))
          : asked(new Set(slots));
      const last = now.length > 0 && questions.every((entry) => now.includes(entry) || latest.has(entry));
      return last ? { ...request, complete: true } : request;
    },
    advice,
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
// its cost after it, free to go on to the next line (the only break the "?" makes: Chromium breaks after a box as its
// parent says, so a "?" with no cost keeps the word's nowrap and the "?" of the word's next field stays beside it, but
// in a word wider than its line with them, `data-wrap`); the hints given go in a box under that line. A field's "i" (its
// explanation, after a check) stands right after its "?", in the same span (`astl-help-mark`), alike, and opens its
// note in that box. The field keeps a room for each of its buttons shown (`--astl-help-marks`) and is never wider than
// its line less those rooms (`--astl-inline-line`). In a table's cell the field keeps no room (`data-loose`): its
// buttons follow it after a space, where the line may break, as one box that goes on to the next line whole where the
// column has no room for it beside the field (its verdict too, which may go under the field there) and puts its buttons
// under each other where the column is narrower than both, so neither they nor a check widen the column. A hint given
// and an explanation shown are framed alike
// (`help-note`); the next hint's round button stands at the end of the last hint's note, under its "×", what it costs
// before it. A block's box takes no room until it holds something (the hints given, a problem, the explanation, what
// the first hint costs, above the block); its "?" and its "i" stand out of the flow at the end of the block's first line
// (`help-corner`), as tall as a line of the content (the box keeps the content's type; only its texts take the UI's),
// and the block's `prompt` part keeps a room for each at its end while they show (`--astl-help-marks`, set on the
// block). A block without that part has them at the end of the box, above it. A block's "?" stands in no line of text,
// so it takes presses on a square of `--astl-target-min` around it (centred on it, whatever its border), as every such
// target does, a row's round buttons too; a field's takes them on itself, so it never takes a press meant for a field
// on the line above or below.
// A hint that takes a while turns its ring (the player's `data-busy`) in place of the "?", its icon hidden. The tooltip
// of the round buttons is a popover in the top layer, above its button by anchor positioning (`position-area`), below
// it where the window has no room above, ink on the surface's colour; a line round it shows under forced colours.
const helpSheet = css`
  .canvas {
    --astl-help-hint: max(24px, var(--astl-hint-size, 1.75rem));
    --astl-help-room: calc(var(--astl-help-hint) + var(--astl-space-1));
    --astl-help-close: 24px;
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
  .canvas :is(.astl-help, .astl-help-top, .astl-help-mark, .astl-help-mark > *, .help-note, .help-hints)[hidden] {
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
  .canvas
    .astl-help-top[data-corner]:has(
      > .help-hints:not([hidden]),
      > .help-problem,
      > .help-note:not([hidden]),
      > .help-hint
    ) {
    padding-block-end: var(--astl-space-3);
  }
  .astl-help-top > :is(.help-hints, .help-problem, .help-note) {
    font-size: var(--astl-size-ui);
    line-height: 1.4;
  }
  .astl-help-top > :is(.help-hint, .help-corner) {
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
    gap: var(--astl-space-1);
    block-size: 1lh;
  }
  .astl-help-top:not([data-corner]) .help-corner {
    position: static;
    block-size: auto;
  }
  .canvas .astl-help-top[data-corner][data-offer] + *::part(prompt) {
    padding-inline-end: calc(
      var(--astl-help-marks, 1) * var(--astl-help-room) + var(--astl-space-2) - var(--astl-space-1)
    );
  }
  .help-note > .help-next {
    display: flex;
    justify-content: flex-end;
    margin-block-start: var(--astl-space-2);
  }
  .help-note:has(> .help-close) > .help-next {
    margin-inline-end: calc(var(--astl-space-1) - var(--astl-help-close) - var(--astl-space-2));
  }
  .canvas :not(.astl-word-end):has(+ .astl-help-mark:not([hidden], [data-loose])) {
    margin-inline-end: calc(var(--astl-help-marks, 1) * var(--astl-help-room));
  }
  .canvas .astl-help-mark {
    display: inline;
    margin-inline-start: calc(var(--astl-space-1) - var(--astl-help-marks, 1) * var(--astl-help-room));
    line-height: 1;
  }
  .canvas .astl-help-mark > :not([hidden]) ~ .astl-help-offer {
    margin-inline-start: var(--astl-space-1);
  }
  .canvas :is(.astl-help-offer:has(> .help-cost), .astl-word[data-wrap] .astl-help-offer) {
    text-wrap-mode: wrap;
  }
  .canvas .astl-word-end + .astl-help-mark {
    margin-inline-start: var(--astl-space-1);
  }
  .canvas :has(+ .astl-help-mark[data-loose]:not([hidden]))::after {
    content: ' ';
    text-wrap-mode: wrap;
  }
  .canvas .astl-help-mark[data-loose] {
    display: inline-flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--astl-space-1);
    margin-inline-start: 0;
    vertical-align: middle;
  }
  .canvas .astl-help-mark[data-loose] > .astl-help-offer {
    margin-inline-start: 0;
  }
  .astl-help-offer > * {
    vertical-align: middle;
  }
  .astl-help-offer > .help-cost {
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
  :is(.astl-help-top, .help-actions) .help-hint-compact {
    position: relative;
  }
  :is(.astl-help-top, .help-actions) .help-hint-compact::after {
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
  .help-note,
  .help-feedback {
    box-sizing: border-box;
    max-inline-size: 100%;
    padding-block: var(--astl-space-2);
    padding-inline: var(--astl-space-3);
    border: var(--astl-outline-width) solid var(--astl-line);
    border-radius: var(--astl-radius-m);
    background: var(--astl-surface-raised);
    color: var(--astl-ink);
  }
  .help-note.help-key {
    border-color: var(--astl-accent);
    background: var(--astl-accent-soft);
  }
  .button.help-key:not([aria-disabled='true']) {
    border-color: var(--astl-accent);
    background: var(--astl-accent-soft);
    color: var(--astl-accent);
  }
  .button.help-key:hover {
    text-decoration: underline;
  }
  .help-hint-compact.help-key:not([aria-disabled='true']) {
    background: var(--astl-accent);
    color: var(--astl-on-accent);
  }
  .help-star {
    inline-size: 1em;
    block-size: 1em;
    margin-inline-end: var(--astl-space-1);
    fill: currentColor;
    vertical-align: -0.125em;
  }
  .help-note:has(> .help-close) {
    position: relative;
    padding-inline-end: calc(var(--astl-help-close) + var(--astl-space-2));
  }
  .help-close {
    position: absolute;
    inset-block-start: var(--astl-space-1);
    inset-inline-end: var(--astl-space-1);
    display: inline-grid;
    place-items: center;
    inline-size: var(--astl-help-close);
    block-size: var(--astl-help-close);
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--astl-ink-muted);
    cursor: pointer;
  }
  .help-close::after {
    content: '';
    position: absolute;
    inset: calc(50% - var(--astl-target-min) / 2);
  }
  .help-close:hover {
    color: var(--astl-ink);
  }
  .help-close:focus-visible {
    outline: var(--astl-focus-width) solid var(--astl-focus);
    outline-offset: 0;
  }
  .help-close > svg {
    inline-size: 70%;
    block-size: 70%;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }
  .astl-help-tip {
    position-anchor: --astl-help-tip;
    position-area: block-start;
    position-try-fallbacks: flip-block;
    inset: auto;
    max-inline-size: 16rem;
    margin-block: 0 var(--astl-space-1);
    margin-inline: 0;
    padding-block: var(--astl-space-1);
    padding-inline: var(--astl-space-2);
    border: var(--astl-outline-width) solid transparent;
    border-radius: var(--astl-radius-s);
    background: var(--astl-ink);
    color: var(--astl-surface);
    forced-color-adjust: none;
    font: 600 var(--astl-size-small) / 1.4 var(--astl-font-body);
  }
  .help-label {
    display: block;
    color: var(--astl-ink-muted);
    font-size: var(--astl-size-small);
    font-weight: 600;
  }
  .help-key > .help-label {
    color: var(--astl-accent);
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
  .help-advice {
    box-sizing: border-box;
    display: flex;
    align-items: flex-start;
    align-self: stretch;
    gap: var(--astl-space-3);
    max-inline-size: 100%;
    padding-block: var(--astl-space-3);
    padding-inline: var(--astl-space-3) var(--astl-space-4);
    border: var(--astl-outline-width) solid transparent;
    border-radius: var(--astl-radius-m);
    background: var(--astl-accent-soft);
    color: var(--astl-ink);
    font-size: 1.0625rem;
    line-height: 1.5;
  }
  .result > .help-advice {
    margin-block-start: var(--astl-space-4);
  }
  :host([data-theme='hc']) .help-advice {
    border-color: var(--astl-ink);
  }
  .help-advice > .help-star {
    flex: none;
    inline-size: 1.375rem;
    block-size: 1lh;
    margin: 0;
    fill: none;
    stroke: var(--astl-accent);
    stroke-width: 1.8;
    stroke-linejoin: round;
  }
  .help-advice > .canvas {
    display: block;
    flex: 1;
    min-inline-size: 0;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: transparent;
    font-size: inherit;
    line-height: inherit;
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
