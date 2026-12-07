/**
 * Help for students in the player, in a module of its own: a view that offers help (`hasHelp`) loads it, and so does
 * practice that checks one question at a time; without it (or when its chunk fails) the exercise plays without help.
 *
 * Under each graded interaction that offers help, and under every one where practice checks one question at a time
 * (`checkScope: 'interaction'`), after the block holding it for one in a line of text, a row, in this order:
 * - "Sprawdź" for that interaction alone, counted like any check ("Sprawdź pole 1" for a field in a line of text whose
 *   paragraph holds other fields, their rows under each other after it; the end of the name is hidden otherwise);
 * - "Podpowiedź 1 z 2", one hint at a time from the checker, what the next one costs said beside it before it is used,
 *   and the hints given; with `hintPosition` `top` these go at the top of the question instead, a "?" at its end;
 * - the feedback text of the last verdict, in a box of the verdict's colour and edge;
 * - "Dlaczego?", a disclosure with the explanation.
 * Every control and text of a row has a part of its own (`check-button`, `hint-offer`, `hint-button`, `hint-cost`,
 * `hints`, `help-feedback`, `help-why`, `help-problem`), in a flex row (`help-actions`) inside a flex column (`help`), so
 * a host orders, aligns, spaces or hides them in its own CSS; the DOM goes in the order shown.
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
 * Where a question's hint goes: `row`, in its row with its Check (the default); `top`, at the top of the question, a
 * "?" at its end with the cost beside it and the hints given under it. A page's hint, and the hint of a question that
 * floats or is placed, stays in its row.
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
   * The block its hint goes before at the top of its question (`hintPosition` `top`); null where it has no hints, for a
   * page, and where that block floats or is placed.
   */
  anchor: Element | null;
  /** Its hint's box there, made the first time it is needed. */
  top: HTMLElement | null;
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

/** Where an element's row goes: after the block of the page (or column, frame, task or sub-task) that holds it. */
function anchorOf(element: Element): Element {
  let anchor = element;
  while (
    anchor.parentElement !== null &&
    !/^astl-(page|column|doc|box|task|subtask)$/.test(anchor.parentElement.localName)
  ) {
    anchor = anchor.parentElement;
  }
  return anchor;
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
  /** The last top box before a block, so the next goes after it (the fields of a line, in order). */
  const before = new Map<Element, Element>();
  const row = (
    owner: Element,
    offer: ElementHelp,
    extra: Pick<Row, 'label' | 'topLabel' | 'check' | 'named' | 'ownVerdict' | 'groups' | 'slots'>,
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
      anchor: null,
      top: null,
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
    });
    (after.get(anchor) ?? anchor).after(entry.box);
    after.set(anchor, entry.box);
    place(entry.box, anchor);
    if (offer.hints.length > 0 && !placed(anchor)) entry.anchor = anchor;
  }
  host.pages.forEach((page, index) => {
    if (page.localName !== 'astl-page') return;
    // A page with help and without `check` (a 0.1 source) gets its Check all the same: its help needs a check.
    const offer = readHelp(page);
    const checked = each && (offer !== null || page.hasAttribute(PAGE_CHECK_ATTRIBUTE));
    if (offer === null && !checked) return;
    const entry = row(page, offer ?? NO_HELP, {
      label: t('help.labelPage'),
      topLabel: null,
      check: checked ? '' : null,
      named: false,
      ownVerdict: false,
      groups: [],
      slots: new Set(controller.pages[index]?.slotIds ?? []),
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

  const update = (): void => {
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
      // The hint is in its row, or at the top of its question.
      const holder = entry.top !== null && host.hintPosition() === 'top' ? entry.top : entry.box;
      const focused = holder.contains(active);
      update();
      // The last hint takes its button away: the focus goes to that hint, not to the page.
      if (focused && entry.used >= entry.total) {
        holder.querySelector<HTMLElement>('.help-hints li:last-child')?.focus();
      }
    }
  };

  const problemText = (code: string): string => {
    const message = t(`error.${code}`);
    return message === `error.${code}` ? t('error.internal_error') : message;
  };

  /** A question's box for its hint at its top: before its block, after the boxes of the fields before it there. */
  const topBox = (entry: Row, anchor: Element): HTMLElement => {
    const top = document.createElement('div');
    top.className = 'astl-help-top';
    top.setAttribute('part', 'help-top');
    top.setAttribute('role', 'group');
    top.setAttribute('aria-label', entry.topLabel ?? entry.label);
    top.lang = locale;
    const last = before.get(anchor);
    if (last === undefined) anchor.before(top);
    else last.after(top);
    before.set(anchor, top);
    return top;
  };

  const view = (entry: Row): TemplateResult | typeof nothing => {
    const open = !controller.readOnly;
    const next = entry.used < entry.total && help.hints && practice && open ? entry.used : null;
    const cost = next === null ? 0 : (entry.offer.hints[next] ?? 0);
    // In points where the view says them (views compiled before 0.2 only have the share).
    const points = next === null ? undefined : entry.offer.hintPoints?.[next];
    const costId = `astl-help-cost-${rows.indexOf(entry)}`;
    const check = entry.check !== null && open;
    // The hint at the top of the question: its next hint, the hints given and a failed request's problem go there.
    const top = entry.anchor !== null && host.hintPosition() === 'top';
    if (top && entry.top === null) entry.top = topBox(entry, entry.anchor as Element);
    const costView =
      cost > 0
        ? html`<span class="help-cost" part="hint-cost" id=${costId}
            >${points === undefined ? t('help.hintCost', { percent: Math.round(cost * 100) }) : t('help.hintPoints', { points })}</span
          >`
        : nothing;
    const label = next === null ? '' : t('help.hint', { n: next + 1, total: entry.total });
    // At the top, a "?" at the end, its cost before it; in the row, the button with its cost after it.
    const offerView =
      next === null
        ? nothing
        : html`<span class="help-hint" part="hint-offer"
            >${top ? costView : nothing}<button
              type="button"
              class=${top ? 'button help-hint-compact' : 'button'}
              part="hint-button"
              title=${top ? label : nothing}
              aria-describedby=${cost > 0 ? costId : nothing}
              aria-disabled=${entry.pending ? 'true' : nothing}
              ?data-busy=${entry.hintBusy}
              @click=${() => void ask(entry)}
            >
              ${top ? html`<span aria-hidden="true">?</span><span class="astl-vh">${label}</span>` : label}${working(entry.hintBusy, 'help.hintWaiting')}</button
            >${top ? nothing : costView}</span
          >`;
    const hintsView =
      entry.hints.length === 0
        ? nothing
        : html`<ol class="help-hints" part="hints">
            ${entry.hints.map(
              (hint) =>
                html`<li tabindex="-1">
                  <span class="help-label">${t('help.hintItem', { n: hint.n })}</span>${hint.content}
                </li>`,
            )}
          </ol>`;
    const problemView =
      entry.problem === null
        ? nothing
        : html`<p class="help-problem" part="help-problem" role="alert">${problemText(entry.problem)}</p>`;
    if (entry.top !== null) {
      const shown = top && (next !== null || entry.hints.length > 0 || entry.problem !== null);
      entry.top.hidden = !shown;
      render(shown ? html`${offerView}${hintsView}${problemView}` : nothing, entry.top);
    }
    const shows =
      check ||
      entry.feedback !== null ||
      entry.explanation !== null ||
      (!top && (next !== null || entry.hints.length > 0));
    entry.box.hidden = !shows && (top || entry.problem === null);
    if (entry.box.hidden) return nothing;
    return html`${
      !check && (top || next === null)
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
            }${top ? nothing : offerView}
          </div>`
    }
    ${top ? nothing : hintsView}
    ${
      entry.feedback === null || entry.verdict === null
        ? nothing
        : html`<div class="help-feedback" part="help-feedback" data-verdict=${entry.verdict} ?data-own=${entry.ownVerdict}>
            ${renderVerdict(entry.verdict, t, { lang: locale, hiddenWord: entry.ownVerdict })}${entry.feedback}
          </div>`
    }
    ${
      entry.explanation === null
        ? nothing
        : html`<details class="help-why" part="help-why">
            <summary>${t('help.why')}</summary>
            ${entry.explanation}
          </details>`
    }
    ${top ? nothing : problemView}`;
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
        entry.top?.remove();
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
// "Check" comes first, then the hint: its cost stays by its button (closer than "Check" is) and wraps under it. At the
// top of a question the hint is a round "?" at the end of the line, its cost before it, the hints given under them.
// The "?" is as wide as a button of one line is tall, so it stays round with larger text; when its cost wraps, the
// cost's lines and the "?" keep to the end. A hint that takes a while turns its ring (the player's `data-busy`) in
// place of the "?".
const helpSheet = css`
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
    align-items: flex-end;
    gap: var(--astl-space-2);
    margin-block: 0 var(--astl-space-2);
    font-size: var(--astl-size-ui);
    line-height: 1.4;
  }
  .canvas .astl-help-top[hidden] {
    display: none;
  }
  .astl-help-top > :is(.help-hints, .help-problem) {
    align-self: stretch;
  }
  .help-hint-compact {
    justify-content: center;
    inline-size: max(var(--astl-target-min), calc(1lh + 2 * var(--astl-space-2) + 2 * var(--astl-outline-width)));
    block-size: max(var(--astl-target-min), calc(1lh + 2 * var(--astl-space-2) + 2 * var(--astl-outline-width)));
    padding-inline: 0;
    border-radius: 50%;
    font-weight: 700;
  }
  .astl-help-top .help-hint {
    justify-content: flex-end;
    text-align: end;
  }
  .help-hints {
    display: grid;
    gap: var(--astl-space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .help-hints li,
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
  .help-hint-compact[data-busy]::before {
    margin-inline-end: 0;
  }
  .help-hint-compact[data-busy] > [aria-hidden='true'] {
    display: none;
  }
`.styleSheet;

/** Adopts the rows' stylesheet in a player's root, once. */
function adoptHelpSheet(root: Node): void {
  if (helpSheet !== undefined && root instanceof ShadowRoot && !root.adoptedStyleSheets.includes(helpSheet)) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, helpSheet];
  }
}
