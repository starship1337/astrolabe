/**
 * `<astl-player>`: mounts a view, attaches component elements, renders the chrome (pages, actions, results) and
 * drives an AttemptController. It never holds answer logic: verdicts come from a Checker.
 */
import {
  type Answers,
  type AttemptPolicy,
  type AttemptState,
  BADGE_TAG,
  BOX_LABEL_TAG,
  BOX_TAG,
  BOX_TITLE_TAG,
  BUBBLE_TAG,
  CHART_TAG,
  CHECK_FOR_ATTRIBUTE,
  CHECK_TAG,
  type ChangeDetail,
  type Checker,
  CheckerError,
  type CheckResponse,
  COLUMN_TAG,
  COLUMNS_TAG,
  type ComponentManifest,
  checkFor,
  createI18n,
  DIAGRAM_NODE_TAG,
  DIAGRAM_TAG,
  directionOf,
  type ErrorDetail,
  fitsAnswer,
  fitsReference,
  type GradeResult,
  type GroupVerdict,
  helpPolicy,
  type I18n,
  INK_TAG,
  INSTRUCTION_TAG,
  isUngradedElement,
  type JsonValue,
  MATERIALS_TAG,
  MATH_TAG,
  NOTE_TAG,
  negotiateLocale,
  OPEN_SLOT_KIND,
  type PageDetail,
  PICTURE_TAGS,
  type PlayerElementApi,
  PlayerEvent,
  PRACTICE_POLICY,
  REFERENCE_TAG,
  type ReadyDetail,
  roundScore,
  type Scratchpads,
  type SlotVerdict,
  type Snapshot,
  STEP_TAG,
  STEP_TITLE_TAG,
  STEPS_TAG,
  STYLE_TEMPLATE_ATTRIBUTE,
  type StateDetail,
  SUBTASK_TAG,
  type SubmitResponse,
  TASK_LABEL_TAG,
  TASK_TAG,
  type Translate,
} from '@astl/core';
import type { ThemeSetting } from '@astl/tokens';
import {
  type CSSResultGroup,
  html,
  LitElement,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  supportsAdoptingStyleSheets,
  type TemplateResult,
} from 'lit';
import { announce, verdictIcon } from '../a11y.js';
import { type AttemptChange, AttemptController } from '../attempt/controller.js';
import { httpChecker } from '../checker/http.js';
import type { FileStore, PlayerContext } from '../files.js';
import { elementTranslator, PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { loadElements, runtime } from '../runtime.js';
import type { Book } from './book.js';
import type { Contents, ContentsHost, PageNav } from './contents.js';
import type { Help, HintPosition } from './help.js';
import type { MarginNotes } from './notes.js';
import type { Rubrics } from './rubric.js';
import type { SavedLine } from './saved.js';
import type { Scratchpad } from './scratchpad.js';
import { playerStyles } from './styles.js';
import type { ReadView } from './task-pad.js';
import type { TeacherPoints } from './teacher-points.js';
import { refreshStyleTemplateSheet, styleTemplateSheet } from './templates.js';
import {
  cleanView,
  hasHelp,
  hasReferences,
  hasRubrics,
  isBook,
  isStyled,
  isView,
  LoadError,
  loadPictures,
  readView,
  sha256Hex,
  viewTags,
} from './view.js';
import { SLOW_MS } from './waiting.js';

type PlayerElement = HTMLElement & PlayerElementApi;

interface Found {
  readonly element: PlayerElement;
  readonly manifest: ComponentManifest;
}

interface Mounted extends Found {
  /** Page index. */
  readonly page: number;
}

/** What `load()` accepts; omitted fields keep the player's current properties. */
/**
 * How the fields in running text look: `box`, a frame round each (the default), or `line`, a line under each, as in a
 * notebook (`field-look` on the player, which sets the `--astl-field-*` properties the built-in fields read).
 */
export type FieldLook = 'box' | 'line';

export interface LoadInput {
  readonly view: string;
  readonly policy?: AttemptPolicy;
  readonly checker?: Checker | null;
  readonly snapshot?: Snapshot | null;
  readonly response?: SubmitResponse | null;
}

type PageState = 'done' | 'partial' | 'none';

/** What the player asks first: to hand in, or to start over, at the foot or from the line about saved work. */
type Asking = 'submit' | 'reset' | 'saved';
/** The button a question came from, which has the focus again once the student goes back. */
const ASKED_BY: Readonly<Record<Asking, string>> = {
  submit: '.actions .primary',
  reset: '.actions .reset',
  saved: '.saved .button',
};

const SNAPSHOT_DELAY_MS = 300;
/** What the student ticked of the rubrics, among the elements' own states in a snapshot (`ui`): no element id. */
const RUBRICS_UI = 'astl:rubrics';
const VERDICTS: readonly GroupVerdict[] = ['correct', 'partial', 'incorrect', 'empty'];
/** The module that shows the points a teacher gives; null when its chunk failed: results then read without them. */
const importTeacherPoints = () =>
  import('./teacher-points.js').catch((error) => {
    console.error(error);
    return null;
  });
/** Minutes left at which the timer is announced. */
const TIMER_ALERTS: readonly number[] = [5, 1];
const THEMES: readonly ThemeSetting[] = ['light', 'dark', 'hc', 'auto'];

/**
 * Page progress icons (decorative: the visually hidden text says the same): how full a page is, a circle filled from
 * the bottom, half or whole. Never a verdict glyph (a tick, or the half circle split down the middle): answering says
 * nothing about right or wrong.
 */
const PROGRESS_ICONS: Readonly<Record<PageState, TemplateResult | typeof nothing>> = {
  done: html`<svg class="segment-icon" data-icon="done" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    <circle cx="10" cy="10" r="7" fill="currentColor" stroke="currentColor" stroke-width="2.5" />
  </svg>`,
  partial: html`<svg class="segment-icon" data-icon="partial" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    <circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="2.5" />
    <path d="M3 10a7 7 0 0 0 14 0z" fill="currentColor" />
  </svg>`,
  none: nothing,
};

/** A worked example (`example` in the view): answered already, so no question. */
function isExample(element: Element): boolean {
  return (element.getAttribute('example') ?? '').trim() !== '';
}

function pick(values: Readonly<Record<string, string>>, ids: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const id of ids) {
    const value = values[id];
    if (value !== undefined) out[id] = value;
  }
  return out;
}

function codeOf(error: unknown, fallback: string): string {
  if (error instanceof CheckerError) return error.problem.code;
  if (error instanceof LoadError) return error.code;
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && code !== '' ? code : fallback;
}

/**
 * How narrow a player of `width` px is, in the root font size: 1 at 18rem and under, 2 at 12rem and under (about 200%
 * text on a phone), else 0; null when it is not laid out (hidden), which keeps the step it had.
 */
function narrowStep(width: number): 0 | 1 | 2 | null {
  if (width === 0) return null;
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  return width <= 12 * rem ? 2 : width <= 18 * rem ? 1 : 0;
}

/** Roles whose own keyboard use includes ← and → (WAI-ARIA's patterns): a page never turns from inside them. */
const ARROW_ROLES = new Set([
  'combobox',
  'grid',
  'gridcell',
  'listbox',
  'menu',
  'menubar',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
  'radio',
  'radiogroup',
  'scrollbar',
  'separator',
  'slider',
  'spinbutton',
  'tab',
  'tablist',
  'textbox',
  'tree',
  'treegrid',
  'treeitem',
]);

/**
 * Whether an element uses ← and → itself: a field (any input but a button's, a text area, a select), editable text,
 * an element with one of ARROW_ROLES, a focused box that scrolls sideways, or a part of the player that keeps them
 * from the pages (`data-own-keys`, the panel of the reference sheets).
 */
function usesArrowKeys(element: Element): boolean {
  if (element.hasAttribute('data-own-keys')) return true;
  if (element instanceof HTMLInputElement)
    return !['button', 'submit', 'reset', 'image'].includes(element.type);
  if (element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) return true;
  if (element instanceof HTMLElement && element.isContentEditable) return true;
  if (ARROW_ROLES.has(element.getAttribute('role') ?? '')) return true;
  return element.matches(':focus') && element.scrollWidth > element.clientWidth;
}

/** "2:41:07"; under an hour "41:07" and "4:58". */
function clock(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return `${hours > 0 ? `${hours}:${pad(minutes % 60)}` : minutes}:${pad(seconds % 60)}`;
}

export class AstlPlayer extends LitElement {
  static override properties: PropertyDeclarations = {
    view: { attribute: false },
    policy: { attribute: false },
    checker: { attribute: false },
    fileStore: { attribute: false },
    snapshot: { attribute: false },
    response: { attribute: false },
    locale: {},
    src: {},
    integrity: {},
    endpoint: {},
    theme: {},
    styleTemplate: { attribute: STYLE_TEMPLATE_ATTRIBUTE, reflect: true },
    hintPosition: { attribute: 'hint-position', reflect: true },
    fieldLook: { attribute: 'field-look', reflect: true },
    pageNav: { attribute: 'page-nav', reflect: true },
    bookView: { attribute: 'book-view', reflect: true },
    bookChoice: { attribute: 'book-choice', reflect: true },
    bookSwitch: { attribute: 'book-switch', reflect: true },
    pageKeys: { attribute: 'page-keys', reflect: true },
    scratchpad: { type: Boolean },
    persist: { type: Boolean },
  };

  static override styles: CSSResultGroup = playerStyles;

  /** View HTML to play (compiled, no answers). Setting it loads it. */
  declare view: string;
  declare policy: AttemptPolicy;
  /** Grades checks and submits. Default: an HTTP checker for `endpoint`, if set. */
  declare checker: Checker | null;
  /**
   * Where the host keeps files its students attach (a photo of a page, a PDF). None by default: files are off, and a
   * question that asks for one says so. A change applies at once.
   */
  declare fileStore: FileStore | null;
  /** Restored on load when its viewHash matches the view (or is null). */
  declare snapshot: Snapshot | null;
  /**
   * What handing this attempt in brought, for a view whose answers were handed in before: kept by the host, or made
   * again since, with the points a teacher gave (`gradeSubmission`). It shows as after a hand-in, and the answers are the
   * snapshot's. Set later, it shows at once, in the place of the one before. It belongs to the view it was set for:
   * another view plays without it.
   */
  declare response: SubmitResponse | null;
  /** UI locale; default: the `lang` attribute, else the browser languages. */
  declare locale: string | null;
  /** URL of a view to fetch when no view is given. */
  declare src: string | null;
  /** Lowercase hex SHA-256 the fetched `src` must match. */
  declare integrity: string | null;
  /** Grading endpoint (protocol 1) of this attempt. */
  declare endpoint: string | null;
  declare theme: ThemeSetting | null;
  /**
   * The host's default style template (a registered template with the `document` scope), used when the view's
   * `<astl-doc>` names none that this player knows.
   */
  declare styleTemplate: string | null;
  /**
   * Where a question's hint goes (`hint-position`): `row`, in its help row after its Check (the default), or `top`, a
   * "?" at the top of the question with its cost beside it and the hints given under it. A change applies at once.
   */
  declare hintPosition: HintPosition;
  /**
   * How the fields in running text look (`field-look`): `box`, a frame round each (the default), or `line`, a line
   * under each, as in a notebook, a verdict thickening it in its colour and edge. It sets the `--astl-field-*`
   * properties the built-in fields read, which a host may set itself. A change applies at once.
   */
  declare fieldLook: FieldLook;
  /**
   * How a view of several pages shows them (`page-nav`): `bar`, a counter and a numbered button per page (the default),
   * or `contents`, a table of contents beside the card on a wide player and in a drawer on a narrow one. A change
   * applies at once.
   */
  declare pageNav: PageNav;
  /**
   * Keeps the attempt in this browser (`persist`), per view, and restores it as the view loads: the answers, the page,
   * the scratchpad, the order the student saw. A line above the card says when it was saved and offers to start over.
   * Set later, it keeps what is there from then on.
   */
  declare persist: boolean;
  /**
   * How a view of several pages shows (`book-view`): `auto` (the default) lets the reader switch between two pages side
   * by side and one while two have room, starting as the view's kind says (a book with two, an exercise with one);
   * `spread` and `single` fix the view, and the reader gets no switch.
   */
  declare bookView: string;
  /**
   * The reader's view of a view of several pages (`book-choice`): `spread` or `single`, set by the player when the
   * reader picks one (with `astl-book-view`), and by a host that kept it, for the next visit. Null by default: the
   * view's kind decides (two pages for a book, one for an exercise).
   */
  declare bookChoice: string | null;
  /**
   * Where the reader's switch between two pages and one shows (`book-switch`): `header`, above the card (the default),
   * or `none`, nowhere, for a host that shows its own: it shows it while the player has the state `spread-fits`, and
   * sets `book-choice` when the reader picks. A change applies at once.
   */
  declare bookSwitch: string;
  /**
   * What the arrow keys do (`page-keys`): `focus` (the default) turns the pages with ← and → (mirrored right to left)
   * while the focus is in the player, except in a control that uses those keys itself (a field, a list of options, a
   * slider, a grid, a box that scrolls sideways); `page` also while nothing on the page has the focus, for a host with
   * one player; `none` leaves the keys alone.
   */
  declare pageKeys: string;
  /**
   * Scratchpads for the student (`scratchpad`): a drawing board for the whole exercise, at hand on every page unless the
   * document says `scratchpad="off"`, and one more for each task that has the attribute too, at its foot. One opens
   * beside the card where the player has room for both, else over the whole window. What is on the exercise's is the
   * student's alone; what is on a task's is handed in with the answers and shows under the task from then on. No check
   * has any of it, and the snapshot keeps it all. A change applies at once.
   */
  declare scratchpad: boolean;

  #state: AttemptState = 'loading';
  #generation = 0;
  /** The view string being mounted or mounted. */
  #source: string | null = null;
  #viewHash: string | null = null;
  /** `style-template` of the mounted view's `<astl-doc>`. */
  #documentTemplate: string | null = null;
  #mountedLocale: string | null = null;
  #controller: AttemptController | null = null;
  #unsubscribe: (() => void) | null = null;
  /** The rows of hints, feedback and explanations, when the view offers help or practice checks one question. */
  #help: Help | null = null;
  /** What to compare the open answers with (player/rubric.ts), when the view has any and the policy ever shows it. */
  #rubrics: Rubrics | null = null;
  /** The points a teacher gives (player/teacher-points.ts), since the first result that has some. */
  #teacherPoints: TeacherPoints | null = null;
  /** The last `response` that showed, and the view it showed with. */
  #received: { readonly response: SubmitResponse; readonly view: string } | null = null;
  /**
   * Practice checking one question at a time: the overall result the help module composes from the latest checks
   * once every question has one (no request of its own), else null.
   */
  #overall: CheckResponse | null = null;
  #mounted: Mounted[] = [];
  #pages: HTMLElement[] = [];
  /** The mounted view's `astl-doc`. */
  #doc: HTMLElement | null = null;
  /** Two pages or one for a view of several pages, mounted from its module (player/book.ts); null for one page. */
  #book: Book | null = null;
  /** The view's margin notes (player/notes.ts), and whether they stand in the margin now; null when none may. */
  #notes: MarginNotes | null = null;
  #margin = false;
  /** The player's custom states, for a host's CSS: `spread` while two pages show side by side (`:state(spread)`). */
  readonly #internals = this.attachInternals();
  /**
   * The table of contents (player/contents.ts), mounted with a view of several pages, or with the view's reference
   * sheets in it (player/reference.ts), whatever its pages; null for anything else.
   */
  #contents: Contents | null = null;
  /** The book measures its room again once the contents have moved (beside the card, or into a drawer). */
  #sideMoved = false;
  /** With `persist`, the module that keeps snapshots (player/saved.ts); null when its chunk failed: nothing is kept. */
  #saved: typeof import('./saved.js') | null | undefined;
  /** The line about what it brought back, until it goes. */
  #savedLine: SavedLine | null = null;
  /** Whether the last snapshot was kept, so that a student hears once that nothing is. */
  #kept = true;
  /** The seed of the order a restored snapshot was taken in; undefined where the policy's counts. */
  #order: string | null | undefined;
  /** The mounted view as it was read, and its tasks: the place of a task among them names its scratchpad. */
  #read: ReadView | null = null;
  #tasks: HTMLElement[] = [];
  /**
   * The scratchpads (player/scratchpad.ts), with the attribute; and what is on them, kept with the module or without:
   * on the exercise's, and on those of the tasks that have something on theirs.
   */
  #scratchpad: Scratchpad | null = null;
  #scratch = '';
  #scratches: Scratchpads = {};
  #resize: ResizeObserver | null = null;
  /** How narrow the player is (`narrowStep`); its padding follows. */
  #narrow: 0 | 1 | 2 = 0;
  /** Watches the mark at the top of the shadow root: as wide as the player, 1rem tall, taking no room. */
  #width: ResizeObserver | null = null;
  /** The mark's width when last seen: 0 while hidden. */
  #widthSeen = 0;
  #widthFrame = 0;
  /** Page headings, null where a page has none (a single page without a label). */
  #headings: (HTMLElement | null)[] = [];
  /** The foot's button that shows it waits (a check or a hand-in that took longer than SLOW_MS), or null. */
  #busy: 'check' | 'submit' | null = null;
  #sourceChecker: Checker | null = null;
  #endpointChecker: { readonly endpoint: string; readonly checker: Checker } | null = null;
  #loadError: string | null = null;
  /** Plain-text details of a failed source compile, for the author. */
  #loadDetails: string | null = null;
  /** Problem code of the last failed check or submit, shown until the next one. */
  #problem: string | null = null;
  /** The question that shows. */
  #asking: Asking | null = null;
  #snapshotTimer: ReturnType<typeof setTimeout> | undefined;
  #clock: ReturnType<typeof setInterval> | undefined;
  #alerted = new Set<number>();
  #autoSubmitted = false;
  /** The module that shows the time left where it stays in view; null without a deadline, or when its chunk fails. */
  #time: typeof import('./clock.js') | null = null;
  #i18nCache: { readonly version: number; readonly i18n: I18n } | null = null;

  /** The controller's checker: resolves the effective checker on every call. */
  #checkerProxy: Checker = {
    check: (request) => this.#requireChecker().check(this.#help?.asking(request) ?? request),
    submit: async (request) => {
      const response = await this.#requireChecker().submit(request);
      await this.#readyFor(response);
      return response;
    },
  };

  constructor() {
    super();
    this.view = '';
    this.policy = PRACTICE_POLICY;
    this.checker = null;
    this.fileStore = null;
    this.snapshot = null;
    this.response = null;
    this.locale = null;
    this.src = null;
    this.integrity = null;
    this.endpoint = null;
    this.theme = 'auto';
    this.styleTemplate = null;
    this.hintPosition = 'row';
    this.fieldLook = 'box';
    this.pageNav = 'bar';
    this.persist = false;
    this.bookView = 'auto';
    this.bookChoice = null;
    this.bookSwitch = 'header';
    this.pageKeys = 'focus';
    this.scratchpad = false;
  }

  /** `loading`, `ready`, `active`, `checking`, `submitting`, `submitted`, `review` or `error`. */
  get state(): AttemptState {
    return this.#state;
  }

  /** Lowercase hex SHA-256 of the mounted view; null before mounting or without WebCrypto. */
  get viewHash(): string | null {
    return this.#viewHash;
  }

  /** 0-based index of the current page. */
  get page(): number {
    return this.#controller?.page ?? 0;
  }

  /** Plays a view. Resolves when it is mounted (`astl-ready`); rejects with the error code when it cannot. */
  async load(input: LoadInput): Promise<void> {
    if (input.policy !== undefined) this.policy = input.policy;
    if (input.checker !== undefined) this.checker = input.checker;
    if (input.snapshot !== undefined) this.snapshot = input.snapshot;
    if (input.response !== undefined) this.response = input.response;
    this.view = input.view;
    await this.#loadView(input.view);
  }

  /**
   * Practice: grades the answers and shows verdicts; with `id`, a view page (its questions at once) or, under a policy
   * with `checkScope: 'interaction'`, a view element (that interaction only) or a Check element (its questions at once,
   * one check): none of them is an `astl-result`. Failures are shown and emitted, never thrown.
   */
  async check(id?: string): Promise<CheckResponse | null> {
    const controller = this.#controller;
    if (controller === null) return null;
    const check = id === undefined ? null : this.#checkElement(id);
    if (check !== null) return this.#checkMany(checkFor(check.getAttribute(CHECK_FOR_ATTRIBUTE)));
    const run = () =>
      this.#run(() =>
        id === undefined || controller.pages.some((p) => p.id === id)
          ? controller.check(id)
          : controller.checkElement(id),
      );
    // The whole check is the foot's "Check": that button shows it waits.
    return id === undefined ? this.#waiting('check', run) : run();
  }

  /** Runs `work`; once it has taken longer than SLOW_MS the foot's button for `kind` shows that it waits, until done. */
  async #waiting<T>(kind: 'check' | 'submit', work: () => Promise<T>): Promise<T> {
    const slow = setTimeout(() => {
      this.#busy = kind;
      this.requestUpdate();
    }, SLOW_MS);
    try {
      return await work();
    } finally {
      clearTimeout(slow);
      if (this.#busy === kind) {
        this.#busy = null;
        this.requestUpdate();
      }
    }
  }

  /** A Check element of the mounted view by its view id, or null. */
  #checkElement(id: string): Element | null {
    return Array.from(this.#card()?.querySelectorAll(CHECK_TAG) ?? []).find((el) => el.id === id) ?? null;
  }

  /** Several interactions at once, as one check (a Check element's questions, or a group of fields). */
  #checkMany(ids: readonly string[]): Promise<CheckResponse | null> {
    return this.#run(() => {
      const controller = this.#controller as AttemptController;
      return controller.checkElements(ids);
    });
  }

  /** Runs a check with the player's checker; a failure is shown and emitted, never thrown. */
  async #run(check: () => Promise<CheckResponse>): Promise<CheckResponse | null> {
    if (this.#controller === null) return null;
    this.#problem = null;
    if (this.#effectiveChecker() === null) {
      this.#showProblem('no_checker');
      return null;
    }
    try {
      return await check();
    } catch (error) {
      this.#showProblem(codeOf(error, 'internal_error'));
      return null;
    }
  }

  /** Hands the answers in (final). Failures are shown and emitted, never thrown. */
  async submit(): Promise<SubmitResponse | null> {
    const controller = this.#controller;
    if (controller === null) return null;
    this.#closeDialogs();
    this.#problem = null;
    this.#asking = null;
    if (this.#effectiveChecker() === null) {
      this.#showProblem('no_checker');
      return null;
    }
    try {
      const response = await this.#waiting('submit', () => controller.submit());
      await this.updateComplete;
      this.#query('.result')?.focus();
      return response;
    } catch (error) {
      this.#showProblem(codeOf(error, 'internal_error'));
      return null;
    }
  }

  goTo(index: number): boolean {
    return this.#controller?.goTo(index) ?? false;
  }

  /**
   * ← and → turn the pages (`page-keys`): from a keydown anywhere on the page, so that a press with nothing focused
   * reaches the player too, but only while the focus is in this player (or, with `page`, on nothing), outside any
   * control that uses the arrow keys itself, and with no modifier. Right to left, ← goes forward.
   */
  #onKeydown = (event: KeyboardEvent): void => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (this.pageKeys === 'none' || event.defaultPrevented) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (this.#controller === null || this.#pages.length < 2) return;
    // Under an open drawer or dialog the page stays.
    if (this.#dialogs().length > 0) return;
    const path = event.composedPath();
    if (path.includes(this)) {
      if (path.some((node) => node instanceof Element && usesArrowKeys(node))) return;
    } else {
      const target = path[0];
      if (this.pageKeys !== 'page' || (target !== document.body && target !== document.documentElement))
        return;
    }
    const forward = (event.key === 'ArrowRight') !== (this.#doc?.dir === 'rtl');
    if (forward ? this.next() : this.previous()) event.preventDefault();
  };

  /** The next page, or in a spread the next spread. */
  next(): boolean {
    return this.#controller?.goTo(this.#step(1)) ?? false;
  }

  /** The previous page, or in a spread the previous spread. */
  previous(): boolean {
    return this.#controller?.goTo(this.#step(-1)) ?? false;
  }

  /** Clears answers and results and goes back to the first page (not after submitting). */
  reset(): boolean {
    return this.#controller?.reset() ?? false;
  }

  getAnswers(): Answers {
    return this.#controller?.answers ?? {};
  }

  /**
   * Sets answers programmatically (`''` clears); no change events from elements. The attempt keeps what the
   * elements accept (an unknown option id or a flag other than "true" is dropped), so what is checked and handed
   * in is always what the student sees.
   */
  setAnswers(answers: Answers): void {
    const controller = this.#controller;
    if (controller === null || controller.readOnly) return;
    const accepted: Record<string, string> = {};
    const touched: PlayerElement[] = [];
    for (const { element } of this.#mounted) {
      const own = pick(answers, element.slotIds);
      if (Object.keys(own).length === 0) continue;
      element.setAnswers(own);
      const shown = element.getAnswers();
      for (const id of element.slotIds) accepted[id] = shown[id] ?? '';
      touched.push(element);
    }
    const changed = controller.setAnswers(accepted);
    for (const element of touched) {
      if (element.slotIds.some((id) => id in changed)) element.feedback = null;
    }
    this.requestUpdate();
  }

  getSnapshot(): Snapshot | null {
    const controller = this.#controller;
    if (controller === null) return null;
    return {
      ...controller.snapshot(this.#uiState()),
      seed: this.#seed(controller.policy),
      ...(this.#scratch === '' ? {} : { scratchpad: this.#scratch }),
      ...(Object.keys(this.#scratches).length === 0 ? {} : { scratchpads: this.#scratches }),
    };
  }

  /**
   * What is on the scratchpads of the tasks (`scratchpad`), by the place of a task among the tasks of the view (`"0"` is
   * the first): drawings, as `@astl/core/drawing` reads them, of the tasks that have something on theirs. With a slot
   * only that of the task its question stands in, for a tool beside an open answer.
   */
  getScratchpads(slot?: string): Scratchpads {
    if (slot === undefined) return this.#scratches;
    const place = this.#mounted.find(({ element }) => element.slotIds.includes(slot));
    return place === undefined ? {} : pick(this.#scratches, [this.#placeOf(place.element)]);
  }

  /** The place of the task an element stands in among those of the view; -1 outside of any. */
  #placeOf(element: Element): string {
    return `${this.#tasks.findIndex((task) => task.contains(element))}`;
  }

  /** The seed of the order the student sees: the policy's, but for a restored attempt, which keeps its own. */
  #seed(policy: AttemptPolicy): string | null {
    return this.#order === undefined ? policy.seed : this.#order;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener('keydown', this.#onKeydown);
    document.addEventListener('visibilitychange', this.#onLeave);
    window.addEventListener('pagehide', this.#onLeave);
    this.#syncClock();
    this.#resize?.observe(this);
    this.#watchWidth();
    void this.#autoload();
  }

  /** The shadow root also adopts the style template stylesheet, shared by every player and kept up to date. */
  protected override createRenderRoot(): HTMLElement | DocumentFragment {
    const root = super.createRenderRoot();
    if (supportsAdoptingStyleSheets && root instanceof ShadowRoot) {
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, styleTemplateSheet()];
    }
    return root;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener('keydown', this.#onKeydown);
    document.removeEventListener('visibilitychange', this.#onLeave);
    window.removeEventListener('pagehide', this.#onLeave);
    this.#flushSnapshot();
    this.#syncClock();
    this.#resize?.disconnect();
    this.#width?.disconnect();
    cancelAnimationFrame(this.#widthFrame);
  }

  protected override firstUpdated(): void {
    this.#watchWidth();
    this.#card()?.addEventListener(PlayerEvent.change, (event) => {
      const answers = (event as CustomEvent<ChangeDetail>).detail?.answers;
      if (answers) this.#controller?.setAnswers(answers);
      // No answer in it: the element's own state changed (`getUiState`), which the next snapshot keeps.
      if (answers && Object.keys(answers).length === 0) this.#scheduleSnapshot();
      this.requestUpdate();
    });
  }

  protected override updated(changed: PropertyValues<this>): void {
    // The canvas's room changes with the narrow step (its padding), once it shows and with what stands beside it; a
    // resize measures it itself. The notes of a page that turns up have their places when it is painted.
    const beside = [this.#contentsShown() && this.#contents?.side, this.#scratchpad?.side, this.#spread];
    const fit = `${this.#narrow}:${this.#controller?.page}:${beside}`;
    if (fit !== this.#fitted) {
      this.#fitted = fit;
      this.#fitCanvas();
    }
    if (changed.has('theme')) this.dataset.theme = this.#theme();
    this.#contents?.rendered?.();
    if (changed.has('hintPosition')) this.#help?.refresh();
    if (changed.has('pageNav') && this.#controller !== null) void this.#syncContents();
    if (changed.has('scratchpad') && this.#controller !== null) void this.#syncScratchpad();
    if (changed.has('persist') && this.#controller !== null) void this.#syncSaved();
    if (changed.has('fileStore')) {
      this.#refreshElements();
      this.#rubrics?.refresh();
    }
    if (changed.has('bookView') || changed.has('bookChoice')) this.#book?.refresh();
    this.#syncStates();
    this.#scratchpad?.rendered();
    // After the render that moved the contents, so the book measures the room they take; outside this update.
    if (this.#sideMoved) {
      this.#sideMoved = false;
      if (this.#book !== null) queueMicrotask(() => this.#watchSpread());
    }
    if (changed.has('view') && this.view !== '' && this.view !== this.#source) {
      void this.#loadView(this.view).catch(() => undefined);
      return;
    }
    if (changed.has('src') && changed.get('src') !== undefined && this.src && this.view === '') {
      void this.#loadSrc(this.src).catch(() => undefined);
      return;
    }
    const controller = this.#controller;
    const policyChanged = changed.has('policy') && controller !== null && controller.policy !== this.policy;
    const localeChanged =
      changed.has('locale') && controller !== null && this.#mountedLocale !== this.#uiLocale();
    if ((policyChanged || localeChanged) && this.#source !== null) {
      void this.#loadView(this.#source, this.getSnapshot(), this.#sourceChecker).catch(() => undefined);
    } else if (changed.has('response')) void this.#receive();
  }

  protected override render(): TemplateResult {
    const locale = this.#uiLocale();
    const t = this.#i18n().translator(locale, PLAYER_NAMESPACE);
    const controller = this.#controller;
    return html`<div class="mark"></div><div
      class="root"
      part="player"
      lang=${locale}
      dir=${directionOf(locale)}
      data-style-template=${this.#documentTemplate ?? nothing}
      ?data-spread=${this.#spread}
      data-contents=${this.#contentsShown() ? (this.#contents?.side ? 'side' : 'drawer') : nothing}
      data-scratchpad=${this.#scratchpad?.side ? 'side' : nothing}
      data-narrow=${this.#narrow === 0 ? nothing : this.#narrow}
      aria-busy=${this.#state === 'loading' ? 'true' : 'false'}
    >
      ${this.#state === 'loading' ? html`<p class="status">${t('loading')}</p>` : nothing}
      ${this.#loadError === null ? nothing : html`<p class="problem">${this.#errorMessage(t, this.#loadError)}</p>`}
      ${
        this.#loadDetails === null
          ? nothing
          : html`<div class="problem-details" part="problem-details" role="alert">${this.#loadDetails}</div>`
      }
      ${controller === null || !this.#contentsShown() ? nothing : this.#renderContents(controller, t)}
      ${this.#scratchpad?.render() ?? nothing}
      ${
        controller === null
          ? nothing
          : this.#asking === 'saved'
            ? this.#renderQuestion(t, this.#asking)
            : (this.#savedLine?.render(controller, locale, () => this.#ask('saved')) ?? nothing)
      }
      ${controller === null ? nothing : this.#renderHeader(controller, t)}
      <div class="canvas" part="canvas" tabindex="-1" ?hidden=${controller === null}></div>
      ${controller === null ? nothing : this.#renderResult(controller, t)}
      ${this.#problem === null ? nothing : html`<p class="problem">${this.#errorMessage(t, this.#problem)}</p>`}
      ${controller === null ? nothing : this.#renderFooter(controller, t)}
      <div class="astl-vh live" aria-live="polite"></div>
    </div>`;
  }

  /** Whether the table of contents lists the pages: asked for, loaded and a view of several pages. */
  #listed(): boolean {
    return this.pageNav === 'contents' && this.#contents !== null && (this.#controller?.pageCount ?? 0) > 1;
  }

  /** Whether the table of contents shows: with the pages, or with what else is at hand (sheets, a scratchpad, the time). */
  #contentsShown(): boolean {
    return (
      this.#listed() ||
      this.#contents?.sheets === true ||
      this.#scratchpad?.button() != null ||
      (this.#time !== null && this.#left() !== null)
    );
  }

  /** The time left of a test that has a deadline, in ms; null once it is over. */
  #left(): number | null {
    const controller = this.#controller;
    return controller === null || controller.readOnly ? null : controller.timeLeft();
  }

  #renderContents(c: AttemptController, t: Translate): TemplateResult | typeof nothing {
    const left = this.#left();
    return (
      this.#contents?.render({
        current: this.#shown(c.page),
        counter: this.#counter(c, t),
        linear: c.policy.navigation === 'linear' && !c.readOnly,
        listed: this.#listed(),
        scratchpad: this.#scratchpad?.button() ?? nothing,
        clock: this.#time?.renderClock(t, left, clock(left ?? 0)) ?? nothing,
        goTo: (index) => this.goTo(index),
      }) ?? nothing
    );
  }

  #renderHeader(c: AttemptController, t: Translate): TemplateResult | typeof nothing {
    const pages = c.pageCount > 1 && !this.#listed();
    const left = this.#time === null ? this.#left() : null;
    const views = this.#book?.views() ?? nothing;
    if (!pages && left === null && views === nothing) return nothing;
    return html`<div class="header" part="header">
      ${
        pages
          ? html`<p class="counter">${this.#counter(c, t)}</p>
              <nav aria-label=${t('progress.label')}>
                <ol class="progress">
                  ${c.pages.map((_, index) => this.#renderSegment(c, t, index))}
                </ol>
              </nav>`
          : nothing
      }
      ${
        left === null
          ? nothing
          : html`<p class="timer">
              <span class="timer-label" id="timer-label">${t('timer.label')}</span>
              <span role="timer" aria-labelledby="timer-label">${clock(left)}</span>
            </p>`
      }
      ${views}
    </div>`;
  }

  /** "Strona 2 z 4", or in a spread "Strony 1-2 z 4". */
  #counter(c: AttemptController, t: Translate): string {
    const [first, last] = this.#shown(c.page);
    return last > first
      ? t('page.counter.spread', { from: first + 1, to: last + 1, total: c.pageCount })
      : t('page.counter', { n: first + 1, total: c.pageCount });
  }

  #renderSegment(c: AttemptController, t: Translate, index: number): TemplateResult {
    const { answered, total } = this.#pageUnits(index);
    // A page with nothing to answer (text, pictures, flash cards) shows no progress and is read by its number only.
    const state: PageState = answered === 0 ? 'none' : answered >= total ? 'done' : 'partial';
    const [first, last] = this.#shown(c.page);
    // Both pages of a spread are on screen: both are current.
    const current = index >= first && index <= last ? 'step' : nothing;
    const label = html`<span aria-hidden="true">${index + 1}</span>${PROGRESS_ICONS[state]}<span class="astl-vh"
        >${total === 0 ? t('page.heading', { n: index + 1 }) : t('progress.item', { n: index + 1, state })}</span
      >`;
    // Linear attempts show progress only: there is nowhere to jump to.
    const linear = c.policy.navigation === 'linear' && !c.readOnly;
    return html`<li>
      ${
        linear
          ? html`<span class="segment" data-state=${state} aria-current=${current}>${label}</span>`
          : html`<button
              type="button"
              class="segment"
              data-state=${state}
              aria-current=${current}
              @click=${() => this.goTo(index)}
            >
              ${label}
            </button>`
      }
    </li>`;
  }

  #renderResult(c: AttemptController, t: Translate): TemplateResult | typeof nothing {
    const response = this.#overall ?? c.response;
    if (response === null) return nothing;
    const result = response.result;
    const passed = 'passed' in response ? response.passed : null;
    const scored = result !== null && this.#scored(result);
    const teacher = this.#teacherText(t, response);
    const points = this.#teacherPoints?.told(result) ?? null;
    const compared = this.#rubrics?.told(response) ?? null;
    const advice = this.#help?.advice(response);
    const over = this.#autoSubmitted ? (this.#time?.renderTimeUp(this.#uiLocale()) ?? null) : null;
    // Nothing graded and nothing for the teacher (flash cards alone): practice only, instead of a score.
    const practice = result !== null && !scored && teacher === null && points === null && compared === null;
    return html`<section class="result" part="result" tabindex="-1" aria-labelledby="result-title">
      <h2 class="result-title" id="result-title">${(!scored && compared?.title) || t('result.title')}</h2>
      ${over ?? nothing}
      ${
        result === null
          ? html`<p>${over === null ? t('result.submitted') : nothing} ${t('result.later')}</p>`
          : html`${
              scored
                ? html`<p class="score">${this.#scoreText(t, result)}</p>
                    <ul class="counts">
                      ${VERDICTS.filter((v) => result.counts[v] > 0).map(
                        (v) =>
                          html`<li class="astl-verdict" data-verdict=${v}>
                            ${verdictIcon(v)}<span>${t('result.count', { verdict: t(`verdict.${v}`), count: result.counts[v] })}</span>
                          </li>`,
                      )}${points?.given ?? nothing}
                    </ul>`
                : nothing
            }
              ${points?.waiting ?? nothing}
              ${teacher === null ? nothing : html`<p class="teacher">${teacher}</p>`}
              ${compared === null ? nothing : html`<p class="compared">${compared.text}</p>`}
              ${practice ? html`<p class="practice">${t('result.practice')}</p>` : nothing}
              ${passed === null || !scored ? nothing : html`<p class="passed">${t(passed ? 'result.passed' : 'result.notPassed')}</p>`}
              ${advice?.view ?? nothing}`
      }
    </section>`;
  }

  /** Whether a result has a score to show: something graded. */
  #scored(result: GradeResult): boolean {
    return result.max > 0;
  }

  /**
   * The line about the answers of ungraded components (open answers, for the teacher), or null without any: sent to
   * the teacher by a submit (how many, next to a score), not checked by a check, which may bring something to compare
   * them with instead (player/rubric.ts). Those whose points the result has are told of there (player/teacher-points.ts).
   */
  #teacherText(t: Translate, response: CheckResponse | SubmitResponse): string | null {
    const open = this.#openAnswers(this.#teacherPoints?.told(response.result)?.slots);
    if (open.slots === 0 || response.result === null) return null;
    if (!('submittedAt' in response)) return open.unchecked === 0 ? null : t('result.teacher.unchecked');
    return response.result.max === 0
      ? t('result.teacher.sent')
      : t('result.teacher.count', { count: open.answered });
  }

  /**
   * Slots of ungraded components (open answers and drawings: optional, never graded), how many hold an answer the
   * server keeps (one longer than its kind allows is never stored, so it never counts as sent) or were worked out on the
   * scratchpad of their task, and how many a check brings nothing for. All but the questions of the slots `told` of.
   */
  #openAnswers(told?: ReadonlySet<string>): {
    readonly slots: number;
    readonly answered: number;
    readonly unchecked: number;
  } {
    const answers = this.#controller?.answers ?? {};
    let slots = 0;
    let answered = 0;
    let unchecked = 0;
    for (const { element, manifest } of this.#mounted) {
      if (manifest.graded) continue;
      const kind = manifest.slotKinds[0] ?? OPEN_SLOT_KIND;
      // It takes no answer here (files are off): nothing of it goes to the teacher.
      if (element.units().total === 0 || element.slotIds.some((id) => told?.has(id))) continue;
      const compared = this.#rubrics?.has(element) === true;
      const worked = this.#worked(element);
      for (const id of element.slotIds) {
        slots++;
        if (!compared) unchecked++;
        const value = answers[id] ?? '';
        if (worked || (value !== '' && fitsAnswer(value, kind))) answered++;
      }
    }
    return { slots, answered, unchecked };
  }

  #renderFooter(c: AttemptController, t: Translate): TemplateResult | typeof nothing {
    const pages = c.pageCount > 1;
    const actions = this.#renderActions(c, t);
    if (!pages && actions === nothing) return nothing;
    const linear = c.policy.navigation === 'linear' && !c.readOnly;
    return html`<div class="footer" part="footer">
      ${
        pages
          ? html`<div class="nav">
              ${
                linear
                  ? nothing
                  : html`<button
                      type="button"
                      class="button"
                      ?disabled=${!c.canGoTo(this.#step(-1))}
                      @click=${() => this.previous()}
                    >
                      ${t('nav.previous')}
                    </button>`
              }
              <button type="button" class="button" ?disabled=${!c.canGoTo(this.#step(1))} @click=${() => this.next()}>
                ${t('nav.next')}
              </button>
            </div>`
          : nothing
      }
      ${actions}
    </div>`;
  }

  #renderActions(c: AttemptController, t: Translate): TemplateResult | typeof nothing {
    // While a test is handed in, its "Hand in" stays (unavailable) so a slow hand-in can show that it waits.
    if (c.readOnly && !(this.#state === 'submitting' && c.policy.mode === 'test')) return nothing;
    if (this.#asking !== null && this.#asking !== 'saved') return this.#renderQuestion(t, this.#asking);
    if (c.policy.mode === 'practice') {
      // Nothing to answer (flash cards, media, text alone): no Check and no Start over, which would lead nowhere, but
      // the practice-only line from the start (once a result shows, it says so).
      if (!this.#mounted.some(({ element }) => element.slotIds.length > 0)) {
        return c.result === null ? html`<p class="practice-only">${t('result.practice')}</p>` : nothing;
      }
      // Each question has its own Check (and a page with `check` one of its own): no Check here, and "Start over" once
      // every question has a result.
      const each = helpPolicy(c.policy).checkScope === 'interaction';
      const left = c.checksLeft;
      const done = c.result !== null || this.#overall !== null;
      if (each && left === null && !done) return nothing;
      return html`<div class="actions">
        ${left === null ? nothing : html`<span class="hint">${t('checks.left', { count: left })}</span>`}
        ${
          done
            ? html`<button type="button" class="button reset" @click=${() => this.#onReset()}>
                ${t('action.reset')}
              </button>`
            : nothing
        }
        ${
          each
            ? nothing
            : html`<button
                type="button"
                class="button primary"
                aria-disabled=${c.canCheck() ? nothing : 'true'}
                ?data-busy=${this.#busy === 'check'}
                @click=${() => {
                  if (c.canCheck()) void this.check();
                }}
              >
                ${t('action.check')}${this.#busy === 'check' ? html`<span class="astl-vh">${t('action.checking')}</span>` : nothing}
              </button>`
        }
      </div>`;
    }
    if (c.policy.mode === 'test') {
      return html`<div class="actions">
        <button
          type="button"
          class="button primary"
          aria-disabled=${c.canSubmit() ? nothing : 'true'}
          ?data-busy=${this.#busy === 'submit'}
          @click=${() => this.#onSubmit()}
        >
          ${t('action.submit')}${this.#busy === 'submit' ? html`<span class="astl-vh">${t('action.submitting')}</span>` : nothing}
        </button>
      </div>`;
    }
    return nothing;
  }

  #onSubmit(): void {
    if (!this.#controller?.canSubmit()) return;
    if (this.#emptyCount() === 0 && this.#pending === null) {
      void this.submit();
      return;
    }
    this.#ask('submit');
  }

  /** "Start over" at the foot asks first where it would take what nobody types again in a moment. */
  #onReset(): void {
    if (this.#scratched || this.#openAnswers().answered > 0 || this.#pending !== null) this.#ask('reset');
    else this.reset();
  }

  /** Something is on a scratchpad. */
  get #scratched(): boolean {
    return this.#scratch !== '' || Object.keys(this.#scratches).length > 0;
  }

  #ask(asking: Asking): void {
    this.#asking = asking;
    this.requestUpdate();
    void this.updateComplete.then(() => this.#query('.confirm')?.focus());
  }

  #renderQuestion(t: Translate, asking: Asking): TemplateResult {
    const handIn = asking === 'submit';
    const count = handIn ? this.#emptyCount() : 0;
    // What it asks about may be over while it asks: the file has been sent, or it failed, as its question then says.
    const settled = handIn && count === 0 && this.#pending === null;
    const question = !handIn
      ? t('confirm.reset', { scratchpad: this.#scratched ? 'used' : 'empty' })
      : settled
        ? t('confirm.settled')
        : t('confirm.empty', { count, pending: this.#pending ?? 'none' });
    const back = () => {
      this.#asking = null;
      this.requestUpdate();
      void this.updateComplete.then(() => this.#query(ASKED_BY[asking])?.focus());
    };
    // The second press of a double one, on what the first one brought up, is no answer.
    const answer = (act: () => unknown) => (event: MouseEvent) => {
      if (event.detail < 2) act();
    };
    return html`<div
      class="confirm"
      role="group"
      tabindex="-1"
      aria-labelledby="confirm-text"
      @keydown=${(event: KeyboardEvent) => {
        if (event.key === 'Escape') back();
      }}
    >
      <p id="confirm-text">${question}</p>
      <div class="actions">
        <button type="button" class="button" @click=${answer(back)}>${t('confirm.cancel')}</button>
        <button
          type="button"
          class="button primary"
          @click=${answer(() => (handIn ? this.submit() : this.reset()))}
        >
          ${t(settled ? 'action.submit' : handIn ? 'confirm.submit' : 'confirm.startOver')}
        </button>
      </div>
    </div>`;
  }

  #scoreText(t: Translate, result: GradeResult): string {
    return t('result.score', { score: roundScore(result.score), max: roundScore(result.max) });
  }

  #resultAnnouncement(t: Translate, response = this.#controller?.response ?? null): string | null {
    if (response === null) return null;
    const result = response.result;
    if (result === null) return `${t('result.submitted')} ${t('result.later')}`;
    const scored = this.#scored(result);
    const parts = scored ? [t('result.announce', { score: this.#scoreText(t, result) })] : [];
    for (const v of VERDICTS) {
      const count = result.counts[v];
      if (count > 0) parts.push(t('result.countAnnounce', { verdict: t(`verdict.${v}`), count }));
    }
    const teacher = this.#teacherText(t, response);
    const points = this.#teacherPoints?.told(result) ?? null;
    const compared = this.#rubrics?.told(response) ?? null;
    if (points !== null) parts.push(points.text);
    if (teacher !== null) parts.push(teacher);
    if (compared !== null) parts.push(compared.text);
    else if (teacher === null && points === null && !scored) parts.push(t('result.practice'));
    const passed = 'passed' in response ? response.passed : null;
    if (passed !== null && scored) parts.push(t(passed ? 'result.passed' : 'result.notPassed'));
    const advice = this.#help?.advice(response);
    if (advice) parts.push(advice.text);
    return parts.join(' ');
  }

  #errorMessage(t: Translate, code: string): string {
    const key = `error.${code}`;
    const message = t(key);
    return message === key ? t('error.internal_error') : message;
  }

  // Loading

  async #autoload(): Promise<void> {
    if (document.readyState === 'loading') {
      await new Promise((resolve) => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
    }
    await this.updateComplete;
    if (this.#generation > 0 || this.view !== '') return;
    const doc = this.querySelector('astl-doc');
    if (doc !== null) await this.#loadLightDom(doc).catch(() => undefined);
    else if (this.src) await this.#loadSrc(this.src).catch(() => undefined);
  }

  /** Light-DOM content: a view plays directly, a source (author ids, answers) goes through `compileSource`. */
  async #loadLightDom(doc: Element): Promise<void> {
    if (isView(doc)) return this.#loadView(doc.outerHTML);
    const generation = this.#begin();
    const compile = runtime.compileSource;
    if (compile === null) throw this.#fail('source_needs_compiler');
    const lang =
      doc.getAttribute('lang') ||
      doc.parentElement?.closest('[lang]')?.getAttribute('lang') ||
      document.documentElement.lang ||
      '';
    // Serialise through an inert template: the page's own DOM stays untouched.
    const template = document.createElement('template');
    template.innerHTML = doc.outerHTML;
    const copy = template.content.firstElementChild;
    if (lang !== '' && copy !== null && !copy.getAttribute('lang')) copy.setAttribute('lang', lang);
    let compiled: Awaited<ReturnType<typeof compile>>;
    try {
      compiled = await compile(template.innerHTML, { lang, locale: this.#uiLocale() });
    } catch (error) {
      // The compiler's message lists the issues for the author; text only, never parsed as HTML.
      const details = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
      if (generation === this.#generation)
        throw this.#fail(codeOf(error, 'source_invalid'), details.trim() || null);
      return;
    }
    if (generation !== this.#generation) return;
    await this.#loadView(compiled.view, undefined, compiled.checker);
  }

  async #loadSrc(src: string): Promise<void> {
    const generation = this.#begin();
    let text: string;
    try {
      const response = await fetch(src);
      if (!response.ok) throw new LoadError('load_failed');
      text = await response.text();
    } catch {
      if (generation === this.#generation) throw this.#fail('load_failed');
      return;
    }
    if (generation !== this.#generation) return;
    if (this.integrity !== null) {
      const actual = await sha256Hex(text).catch(() => null);
      if (generation !== this.#generation) return;
      if (actual === null || actual !== this.integrity.trim().toLowerCase())
        throw this.#fail('integrity_mismatch');
    }
    await this.#loadView(text);
  }

  async #loadView(view: string, snapshot?: Snapshot | null, sourceChecker?: Checker | null): Promise<void> {
    const generation = this.#begin();
    this.#source = view;
    this.#sourceChecker = sourceChecker ?? null;
    try {
      await this.#mount(view, generation, snapshot);
    } catch (error) {
      if (generation === this.#generation) throw this.#fail(codeOf(error, 'view_invalid'));
    }
  }

  /** Tears the current attempt down and starts a new load generation (older loads then stop). */
  #begin(): number {
    this.#flushSnapshot();
    this.#unsubscribe?.();
    this.#unsubscribe = null;
    this.#help?.destroy();
    this.#help = null;
    this.#rubrics?.destroy();
    this.#rubrics = null;
    this.#teacherPoints?.destroy();
    this.#teacherPoints = null;
    this.#overall = null;
    this.#controller = null;
    this.#mounted = [];
    this.#pages = [];
    this.#doc = null;
    this.#book = null;
    this.#notes = null;
    this.#margin = false;
    this.#query('.root')?.removeAttribute('data-margin');
    this.#fitted = '';
    this.#resize?.disconnect();
    this.#resize = null;
    this.#contents?.destroy();
    this.#contents = null;
    this.#scratchpad?.destroy();
    this.#scratchpad = null;
    this.#scratch = '';
    this.#scratches = {};
    this.#read = null;
    this.#tasks = [];
    this.#headings = [];
    this.#source = null;
    this.#viewHash = null;
    this.#documentTemplate = null;
    this.#loadError = null;
    this.#loadDetails = null;
    this.#problem = null;
    this.#kept = true;
    this.#asking = null;
    this.#alerted.clear();
    this.#autoSubmitted = false;
    this.#time = null;
    this.#card()?.replaceChildren();
    this.#syncClock();
    this.#setState('loading');
    return ++this.#generation;
  }

  async #mount(
    view: string,
    generation: number,
    snapshotOverride: Snapshot | null | undefined,
  ): Promise<void> {
    await this.updateComplete;
    const fragment = readView(view);
    // Never fails the view: without its styles the exercise still plays, unstyled.
    const styling = isStyled(fragment)
      ? import('./styled.js').catch((error) => {
          console.error(error);
          return null;
        })
      : null;
    // The same for help: without its module the exercise plays without hints and feedback texts. It also brings the
    // Check of each question where practice checks one at a time.
    const each = this.policy.mode === 'practice' && helpPolicy(this.policy).checkScope === 'interaction';
    const helping =
      each || hasHelp(fragment)
        ? import('./help.js').catch((error) => {
            console.error(error);
            return null;
          })
        : null;
    // And for what open answers are compared with: without its module nothing is, and they play as any open answer.
    const comparing =
      hasRubrics(fragment) && helpPolicy(this.policy).rubrics !== 'never'
        ? import('./rubric.js').catch((error) => {
            console.error(error);
            return null;
          })
        : null;
    // And for the points a teacher gives, at hand for the hand-in: a test may outlast the files of a deployment.
    if (this.policy.teacherPoints) void importTeacherPoints();
    // And for the table of contents: without its module the pages show in the bar.
    const contenting =
      this.pageNav === 'contents' && fragment.querySelectorAll('astl-page').length > 1
        ? this.#importContents()
        : null;
    // And for reference sheets, which show with the table of contents or alone: without their module the exercise plays
    // without them.
    const referencing = hasReferences(fragment)
      ? import('./reference.js').catch((error) => {
          console.error(error);
          return null;
        })
      : null;
    // And for the time left of a test: without its module it stands over the card, and scrolls away with it.
    const timing =
      this.policy.deadline == null
        ? null
        : import('./clock.js').catch((error) => {
            console.error(error);
            return null;
          });
    // And for what the browser keeps: without its module the exercise begins empty, and says once that nothing is kept.
    const saving = this.persist ? this.#importSaved() : undefined;
    // And for the scratchpad: without its module the exercise plays without one.
    const scratching = this.scratchpad ? this.#importScratchpad() : null;
    // And for hand-drawn marks, their look and their drawing: without their module their words show unmarked.
    const inking =
      fragment.querySelector(INK_TAG) !== null
        ? import('./ink.js').catch((error) => {
            console.error(error);
            return null;
          })
        : null;
    // And for diagrams, their layout, their look and their lines: without their module their nodes stand one under the
    // other.
    const diagramming =
      fragment.querySelector(DIAGRAM_TAG) !== null
        ? import('./diagram.js').catch((error) => {
            console.error(error);
            return null;
          })
        : null;
    // And for steps, their look and the room they need: without their module what they hold stands in its order.
    const stepping =
      fragment.querySelector(STEPS_TAG) !== null
        ? import('./steps.js').catch((error) => {
            console.error(error);
            return null;
          })
        : null;
    // And for speech bubbles, who speaks and their look: without their module their words stand as they are.
    const bubbling =
      fragment.querySelector(BUBBLE_TAG) !== null
        ? import('./bubbles.js').catch((error) => {
            console.error(error);
            return null;
          })
        : null;
    // And for margin notes, their labels, their look and their place beside the text: without their module they stand in
    // it, after what they are about.
    const noting =
      fragment.querySelector(NOTE_TAG) !== null
        ? import('./notes.js').catch((error) => {
            console.error(error);
            return null;
          })
        : null;
    // And for charts, their drawing, their look and their strings: without their module a chart is its table.
    const charting =
      fragment.querySelector(CHART_TAG) !== null
        ? import('./chart.js').catch((error) => {
            console.error(error);
            return null;
          })
        : null;
    const picturing = loadPictures(fragment);
    // And for formulas, their cleaning and their look: without their module they go, as markup the player cannot check.
    const mathing =
      fragment.querySelector(MATH_TAG) !== null
        ? import('./math.js').catch((error) => {
            console.error(error);
            return null;
          })
        : null;
    // And for two pages side by side, in any view of several pages: without its module it plays one page at a time. A
    // book starts with two, anything else with one, until the reader picks.
    const booking =
      fragment.querySelectorAll('astl-page').length > 1
        ? import('./book.js').catch((error) => {
            console.error(error);
            return null;
          })
        : null;
    const start = isBook(fragment) ? 'spread' : 'single';
    const tags = viewTags(fragment);
    // And for fields in running text, each kept with the text glued to it: without its module a line may break
    // between a field and its letters. Started with the elements, as only their manifests say which are fields.
    const wording =
      tags.size > 0
        ? import('./words.js').catch((error) => {
            console.error(error);
            return null;
          })
        : null;
    // And for words tied by a no-break space: without its module a tie holds where its words have no room either, and
    // the line breaks inside one of them.
    const tying = /[\u00A0\u2007\u202F]/.test(fragment.textContent ?? '')
      ? import('./ties.js').catch((error) => {
          console.error(error);
          return null;
        })
      : null;
    try {
      await loadElements(tags);
    } catch (error) {
      // A missing chunk (offline, a new deployment) fails the whole view: without it, its questions would show as
      // notices and grade as unanswered. The cause is for the developer.
      console.error(error);
      throw new LoadError('load_failed');
    }
    const styled = await styling;
    const ink = await inking;
    const diagram = await diagramming;
    const steps = await stepping;
    const bubbles = await bubbling;
    const notes = await noting;
    const chart = await charting;
    await picturing;
    const math = await mathing;
    const words = await wording;
    const ties = await tying;
    const time = await timing;
    if (generation !== this.#generation) return;
    refreshStyleTemplateSheet();
    const styles = styled?.takeStyles(fragment);
    styled?.adoptStyledSheet(this.renderRoot);
    ink?.adoptInkSheet(this.renderRoot);
    diagram?.adoptDiagramSheet(this.renderRoot);
    steps?.adoptStepsSheet(this.renderRoot);
    bubbles?.adoptBubbleSheet(this.renderRoot);
    notes?.adoptNotesSheet(this.renderRoot);
    chart?.adoptChartSheet(this.renderRoot);
    math?.adoptMathSheet(this.renderRoot);
    time?.adoptClockSheet(this.renderRoot);
    cleanView(
      fragment,
      new Map([...runtime.elements].map(([tag, registration]) => [tag, registration.manifest])),
      runtime.urlPolicy,
      math?.cleanMath,
    );
    const viewHash = await sha256Hex(view).catch(() => null);
    // Asked again, as a host may have set it since.
    const saved = this.persist ? await (saving ?? this.#importSaved()) : undefined;
    if (generation !== this.#generation) return;
    this.#saved = saved;
    let candidate = snapshotOverride;
    if (candidate === undefined) {
      const kept = this.snapshot === null ? (saved?.readSaved(viewHash, this.policy) ?? null) : null;
      this.#savedLine = kept === null ? null : (saved?.savedLine(this, kept) ?? null);
      candidate = this.snapshot ?? kept?.snapshot ?? null;
    }
    let snapshot = AttemptController.restorable(candidate, viewHash);
    if (snapshotOverride === undefined) this.#order = snapshot?.seed;
    const locale = this.#uiLocale();
    const i18n = this.#i18n();
    const t = i18n.translator(locale, PLAYER_NAMESPACE);
    const dress = (content: ParentNode): void => {
      styled?.markBoxes(content);
      styled?.markTasks(content, t);
      styled?.markTables(content, t);
      styled?.markPaper(content);
      // Before the hand-drawn marks, which follow the size of the box they are in.
      bubbles?.markBubbles(content, locale);
      ink?.markInk(content);
      diagram?.markDiagrams(content, locale);
      chart?.markCharts(content, locale);
      steps?.markSteps(content, locale);
      this.#notes = notes?.markNotes(content, locale) ?? null;
    };
    const content = document.importNode(fragment, true);
    if (styles !== undefined) styled?.applyStyles(styles, fragment, content);
    dress(content);
    const giveEnds = words?.markWords(content, runtime.elements, this.renderRoot);
    customElements.upgrade(content);
    giveEnds?.();
    const doc = content.firstElementChild as HTMLElement;
    if (!doc.dir) doc.dir = directionOf(doc.lang || locale);
    // The sheets off the card, before its pages are counted: none of them is a page.
    const sheets = [...doc.querySelectorAll<HTMLElement>(REFERENCE_TAG)];
    for (const sheet of sheets) sheet.remove();
    const pages = Array.from(doc.children).filter((el): el is HTMLElement => el.localName === 'astl-page');
    if (pages.length === 0) pages.push(doc);

    const notice = () => {
      const note = document.createElement('span');
      note.className = 'astl-notice';
      note.setAttribute('role', 'note');
      note.lang = locale;
      note.dir = directionOf(locale);
      note.textContent = t('unsupported');
      return note;
    };
    const found: Found[] = [];
    this.#collect(doc, found, notice);
    // What a sheet holds asks nothing: it takes no part in the attempt (no answer, no snapshot, no progress), and stays
    // at work after a hand-in.
    const filed: Found[] = [];
    for (const sheet of sheets) this.#collect(sheet, filed, notice, fitsReference);

    // A single page without a label gets no "Page 1" heading on top of its own content (the canvas is the focus
    // target then); labelled pages and pages of a multi-page view always have one. The generated "Page n" is for
    // screen readers and for the focus after a page change, not for the eyes: visually hidden, still a heading.
    const headings = pages.map((page, index) => {
      if (pages.length === 1 && !page.getAttribute('label')) return null;
      const heading = document.createElement('h2');
      heading.className = 'astl-page-heading';
      heading.tabIndex = -1;
      // The heading follows the content's direction, so it starts where the text starts. An authored label is
      // content. The generated "Page n" is UI text: the UI language on the heading, and a <bdi> that takes its
      // direction from the text itself.
      const label = page.getAttribute('label');
      if (label) {
        heading.textContent = label;
      } else {
        heading.lang = locale;
        heading.classList.add('astl-vh');
        const generated = document.createElement('bdi');
        generated.textContent = t('page.heading', { n: index + 1 });
        heading.append(generated);
      }
      page.prepend(heading);
      return heading;
    });

    let inline = 0;
    const player = this;
    const attach = ({ element, manifest }: Found, model?: string): void => {
      const context: PlayerContext = {
        locale,
        t: elementTranslator(i18n, locale, manifest.messages),
        announce: (message) => this.#announce(message),
        // An example is answered already, a scratch field never asked: no question, no number.
        number:
          manifest.display === 'inline' && !isExample(element) && !isUngradedElement(manifest, element)
            ? ++inline
            : 0,
        seed: this.#seed(this.policy),
        get kept() {
          return player.#saved != null && player.#kept;
        },
        get fileStore() {
          return player.fileStore;
        },
        ...(model === undefined ? {} : { model }),
      };
      element.attach(context);
    };
    const mounted: Mounted[] = found.map((one) => {
      attach(one);
      const page = pages.findIndex((p) => p.contains(one.element));
      return { ...one, page: Math.max(0, page) };
    });
    for (const one of filed) attach(one);

    const canvas = this.#card();
    if (canvas === null) throw new LoadError('view_invalid');
    canvas.replaceChildren(content);
    ties?.watchTies(doc, ink?.drawInk);

    if (snapshot !== null) {
      // A restored answer is what the elements accept (e.g. option ids of an earlier compilation are dropped).
      const accepted: Record<string, string> = {};
      for (const { element } of mounted) {
        const own = pick(snapshot.answers, element.slotIds);
        if (Object.keys(own).length > 0) element.setAnswers(own);
        Object.assign(accepted, pick(element.getAnswers(), element.slotIds));
      }
      snapshot = { ...snapshot, answers: accepted };
    }
    const controller = new AttemptController({
      policy: this.policy,
      checker: this.#checkerProxy,
      pages: pages.map((page, index) => {
        const own = mounted.filter((m) => m.page === index);
        const slots = (list: readonly Mounted[]) => list.flatMap((m) => [...m.element.slotIds]);
        return {
          id: page.id || `page-${index + 1}`,
          slotIds: slots(own),
          ungraded: slots(own.filter((m) => !m.manifest.graded)),
        };
      }),
      snapshot,
      response: this.#responseOf(view),
      viewHash,
      // Handed in as long as they are at hand; the exercise's never is.
      scratchpads: () => (this.scratchpad ? this.#scratches : {}),
    });
    this.#controller = controller;
    this.#time = time;
    this.#mounted = mounted;
    this.#pages = pages;
    this.#doc = doc;
    this.#read = { fragment, styles, dress };
    this.#tasks = [...doc.querySelectorAll<HTMLElement>(TASK_TAG)];
    this.#headings = headings;
    this.#viewHash = viewHash;
    this.#documentTemplate = doc.getAttribute(STYLE_TEMPLATE_ATTRIBUTE);
    this.#mountedLocale = locale;
    if (controller.restored) {
      this.#scratch = snapshot?.scratchpad ?? '';
      this.#scratches = snapshot?.scratchpads ?? {};
    }

    for (const { element } of mounted) {
      const ui = controller.restored ? snapshot?.ui[element.id] : undefined;
      if (ui !== undefined) element.setUiState?.(ui);
      element.disabled = controller.readOnly;
    }
    this.#unsubscribe = controller.subscribe((change) => this.#onChange(change));
    const help = await helping;
    if (generation !== this.#generation) return;
    this.#help =
      help?.mountHelp({
        controller,
        mounted,
        pages,
        locale,
        urlPolicy: runtime.urlPolicy,
        root: this.renderRoot,
        checker: () => this.#effectiveChecker(),
        check: (id) => this.check(id),
        checkMany: (ids) => this.#checkMany(ids),
        overall: (response) => {
          this.#overall = response;
          this.requestUpdate();
          const t = this.#i18n().translator(this.#uiLocale(), PLAYER_NAMESPACE);
          return response === null ? null : this.#resultAnnouncement(t, response);
        },
        compared: (response) => this.#rubrics?.told(response)?.text ?? null,
        announce: (message) => this.#announce(message),
        hintPosition: () => (this.hintPosition === 'top' ? 'top' : 'row'),
      }) ?? null;
    const rubrics = await comparing;
    if (generation !== this.#generation) return;
    this.#rubrics =
      rubrics?.mountRubrics({
        controller,
        mounted,
        locale,
        urlPolicy: runtime.urlPolicy,
        root: this.renderRoot,
        kept: controller.restored ? snapshot?.ui[RUBRICS_UI] : undefined,
        check: (id) => this.check(id),
        attach: (element, manifest, name) => attach({ element, manifest }, name),
        announce: (message) => this.#announce(message),
        changed: () => this.#scheduleSnapshot(),
        worked: (element) => this.#worked(element),
      }) ?? null;
    // Once what shows it is there: the help, the rubrics and the elements follow the attempt's changes.
    await this.#receive();
    const book = pages.length > 1 ? await booking : null;
    if (generation !== this.#generation) return;
    if (book) {
      this.#book = book.mountBook({
        player: this,
        start,
        single: () => this.#scratchpad?.side ?? false,
        room: () => this.#contents?.room() ?? 0,
        locale: () => this.#mountedLocale ?? this.#uiLocale(),
        changed: () => this.#setSpread(),
      });
      this.#watchSpread();
    }
    // Both asked again: a host may have set them since, or no longer want them.
    const contents =
      this.pageNav === 'contents' && pages.length > 1 ? await (contenting ?? this.#importContents()) : null;
    const reference = sheets.length > 0 ? await referencing : null;
    const scratchpad = this.scratchpad ? await (scratching ?? this.#importScratchpad()) : null;
    if (generation !== this.#generation) return;
    const listing = time ?? contents;
    if (reference) {
      this.#mountContents((host) =>
        reference.mountReference({
          ...host,
          sheets,
          doc,
          redraw: () => this.requestUpdate(),
          fit: (content) => this.#fitCanvas(content),
        }),
      );
    } else if (listing && scratchpad === null) this.#mountContents(listing.mountContents);
    if (scratchpad && this.#scratchpad === null) this.#mountScratchpad(scratchpad);
    this.#showPage(controller.page, false);
    this.#setState(controller.state);
    this.#syncClock();
    this.requestUpdate();
    // Ready means rendered: the chrome and every Lit-based element have painted their first frame.
    await this.updateComplete;
    // The sheets are on the page now, where their words are followed as the card's are.
    for (const sheet of sheets) if (sheet.isConnected) ties?.watchTies(sheet, ink?.drawInk);
    await Promise.all(
      [...mounted, ...filed].map(
        ({ element }) => (element as { updateComplete?: Promise<unknown> }).updateComplete,
      ),
    );
    if (generation !== this.#generation) return;
    const ready: ReadyDetail = {
      viewHash: viewHash ?? '',
      pages: pages.length,
      slots: mounted.reduce((n, { element }) => n + element.slotIds.length, 0),
    };
    this.#dispatch(PlayerEvent.ready, ready);
  }

  /** The host's `response` for a view; null for one that showed with another view. */
  #responseOf(view: string | null): SubmitResponse | null {
    const { response } = this;
    const before = this.#received;
    return before !== null && before.response === response && before.view !== view ? null : response;
  }

  /** Shows the host's `response` on the mounted attempt. */
  async #receive(): Promise<void> {
    const controller = this.#controller;
    const view = this.#source;
    const response = this.#responseOf(view);
    if (controller === null || view === null || response === null) return;
    await this.#readyFor(response);
    if (controller !== this.#controller || response !== this.response) return;
    this.#received = { response, view };
    // A hand-in that failed, or came to answers that were handed in before, has nothing more to say.
    this.#problem = null;
    const over = controller.readOnly;
    if (!over) this.#closeDialogs();
    controller.receive(response);
    // The attempt is handed in now: the snapshot says so too.
    if (!over) this.#scheduleSnapshot();
  }

  /** Brings the module for the points a teacher gives, before a response that has some shows. */
  async #readyFor(response: SubmitResponse): Promise<void> {
    const controller = this.#controller;
    if (response.result?.openPoints == null) return;
    const module = await importTeacherPoints();
    if (module === null || controller === null || controller !== this.#controller) return;
    this.#teacherPoints ??= module.mountTeacherPoints({
      controller,
      mounted: this.#mounted,
      locale: this.#mountedLocale ?? this.#uiLocale(),
      root: this.renderRoot,
    });
  }

  /** Finds component elements; unknown custom elements, too new versions and those that do not `fit` become notices. */
  #collect(
    parent: Element,
    found: Found[],
    notice: () => HTMLElement,
    fit: (manifest: ComponentManifest) => boolean = () => true,
  ): void {
    for (const child of Array.from(parent.children)) {
      const tag = child.localName;
      if (
        tag === 'astl-page' ||
        tag === COLUMNS_TAG ||
        tag === COLUMN_TAG ||
        tag === BOX_TAG ||
        tag === TASK_TAG ||
        tag === SUBTASK_TAG ||
        tag === DIAGRAM_TAG ||
        tag === DIAGRAM_NODE_TAG ||
        tag === CHART_TAG ||
        tag === STEPS_TAG ||
        tag === MATERIALS_TAG ||
        tag === STEP_TAG ||
        tag === BUBBLE_TAG ||
        tag === NOTE_TAG ||
        !tag.includes('-')
      ) {
        this.#collect(child, found, notice, fit);
        continue;
      }
      // A Check element is no component: the help module draws it. A badge holds text, a frame's head, a task's and a
      // step's inline text, drawn by the modules of styles and of steps; a mark holds text and formatting, and a figure
      // and music are drawings: each draws in its own module.
      if (
        tag === CHECK_TAG ||
        PICTURE_TAGS.has(tag) ||
        tag === BADGE_TAG ||
        tag === INK_TAG ||
        tag === BOX_TITLE_TAG ||
        tag === BOX_LABEL_TAG ||
        tag === INSTRUCTION_TAG ||
        tag === TASK_LABEL_TAG ||
        tag === STEP_TITLE_TAG
      )
        continue;
      const registration = runtime.elements.get(tag);
      const version = Number.parseInt(child.getAttribute('v') ?? '1', 10);
      if (
        registration &&
        child instanceof registration.element &&
        !(version > registration.manifest.version) &&
        fit(registration.manifest)
      ) {
        found.push({ element: child as PlayerElement, manifest: registration.manifest });
      } else {
        child.replaceWith(notice());
      }
    }
  }

  // Attempt changes

  #onChange(change: AttemptChange): void {
    this.#savedLine = this.#savedLine?.after(change) ?? null;
    switch (change.type) {
      case 'state':
        this.#setState(change.state);
        for (const { element } of this.#mounted) element.disabled = this.#controller?.readOnly ?? true;
        this.#syncClock();
        break;
      case 'answers':
        this.#scheduleSnapshot();
        break;
      case 'page':
        this.#asking = null;
        this.#showPage(change.index, true, change.previous);
        this.#dispatch(PlayerEvent.page, {
          index: change.index,
          count: this.#pages.length,
          id: this.#controller?.pages[change.index]?.id ?? '',
        } satisfies PageDetail);
        this.#scheduleSnapshot();
        break;
      case 'result':
        this.#applyResult();
        // One the host gave is nothing new to it.
        if (change.given) break;
        this.#dispatch(PlayerEvent.result, change.response);
        this.#scheduleSnapshot();
        break;
      case 'element':
      case 'page-check':
        this.#applyResult(change.response);
        this.#scheduleSnapshot();
        break;
      case 'elements':
        // Only its questions: a server that does not know `elements` grades everything, and the rest is not asked.
        this.#applyResult(change.response, new Set(change.ids));
        this.#scheduleSnapshot();
        break;
      case 'reset':
        for (const { element } of this.#mounted) {
          element.setAnswers(Object.fromEntries(element.slotIds.map((id) => [id, ''])));
          element.feedback = null;
          element.solution = null;
        }
        this.#scratch = '';
        this.#scratches = {};
        this.#scratchpad?.clear();
        this.#asking = null;
        this.#showPage(0, true);
        this.#emitSnapshot();
        break;
    }
    this.requestUpdate();
  }

  /**
   * Pushes verdicts, the help texts the response brings and solutions after a revealing submit to the elements, then
   * announces the summary. With `checked`, the response of a check of one element or one page: the verdicts of the
   * elements it graded, no summary.
   */
  #applyResult(checked?: CheckResponse, only?: ReadonlySet<string>): void {
    const controller = this.#controller;
    if (controller === null) return;
    const response = checked ?? controller.response;
    const result = response?.result ?? null;
    const solution = controller.solution;
    const groups = new Map(result?.groups.map((g) => [g.id, g]) ?? []);
    for (const { element } of this.#mounted) {
      if (only !== undefined && !only.has(element.id)) continue;
      // Its groups: those it names (graded in parts) or its own, as the scoring the key chose has them.
      if (checked !== undefined && ![element.id, ...(element.groupIds ?? [])].some((id) => groups.has(id)))
        continue;
      if (result === null) {
        element.feedback = null;
      } else {
        const slots: Record<string, SlotVerdict> = {};
        for (const id of element.slotIds) {
          const verdict = result.slots[id];
          if (verdict !== undefined) slots[id] = verdict;
        }
        const { verdict: group = null, items } = groups.get(element.id) ?? {};
        // An element graded in parts gets the verdicts of the groups it names.
        const named = element.groupIds?.flatMap((id) => {
          const verdict = groups.get(id)?.verdict;
          return verdict === undefined ? [] : [[id, verdict] as const];
        });
        element.feedback = {
          slots,
          group,
          ...(named === undefined ? {} : { groups: Object.fromEntries(named) }),
          ...(items === undefined ? {} : { items }),
          message: response?.feedback?.[element.id] ?? null,
          explanation: response?.explanations?.[element.id] ?? null,
        };
      }
      if (checked !== undefined) continue;
      element.solution = solution === null ? null : pick(solution, element.slotIds);
      element.disabled = controller.readOnly;
    }
    const text =
      checked === undefined
        ? this.#resultAnnouncement(this.#i18n().translator(this.#uiLocale(), PLAYER_NAMESPACE))
        : null;
    // A result that comes with the view is there to read like the rest of it.
    if (text !== null && this.#state !== 'loading') this.#announce(text);
  }

  /** Shows page `index`, in a spread with its neighbour; `from`, the page before, turns the spread when it changes. */
  #showPage(index: number, focus: boolean, from?: number): void {
    const [first, last] = this.#shown(index);
    this.#pages.forEach((page, i) => {
      if (page.localName === 'astl-page') page.hidden = i < first || i > last;
    });
    if (from !== undefined && this.#spread && this.#shown(from)[0] !== first) {
      this.#book?.turn(this.#pages.slice(first, last + 1), from < index ? 1 : -1, this.#doc?.dir === 'rtl');
    }
    if (focus) this.#focusPage(this.#headings[index] ?? this.#card());
  }

  /**
   * Focuses a new page's heading (or the canvas) without the browser's own scroll: after a turn from the card's foot
   * the heading is out of view, and Chromium centres what it scrolls in for focus, so the page started mid-screen under
   * whatever the host shows above the player. Then, when the heading is not in view (or is under the buttons that stay
   * at the top of the screen), the player's top goes to the top of the screen (the host's `scroll-padding-top` and the
   * player's `scroll-margin-top` apply).
   */
  #focusPage(target: HTMLElement | null): void {
    if (target === null) return;
    target.focus({ preventScroll: true });
    const box = target.getBoundingClientRect();
    if (box.top >= (this.#contents?.covered?.() ?? 0) && box.bottom <= innerHeight) return;
    this.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  /** First and last page shown with page `index`: its spread in a spread (the last one may hold one page), else it. */
  #shown(index: number): readonly [number, number] {
    if (!this.#spread) return [index, index];
    const first = index - (index % 2);
    return [first, Math.min(first + 1, this.#pages.length - 1)];
  }

  /** The page "Dalej" (1) or "Wstecz" (-1) goes to: the first page of the next or previous spread in a spread. */
  #step(direction: 1 | -1): number {
    const page = this.#controller?.page ?? 0;
    return this.#spread ? this.#shown(page)[0] + 2 * direction : page + direction;
  }

  /**
   * Follows the player's width (the mark's) without size containment, so in any layout the player takes the width it
   * had: measured at once when rendered or connected, before it is painted, then on every resize. A resize applies a
   * frame later, outside the observer's delivery, which a change of size in a box sized by its content would loop;
   * only a player just shown (from hidden) applies at once, as the mark does not follow the padding.
   */
  #watchWidth(): void {
    const mark = this.#query('.mark');
    if (mark === null || typeof ResizeObserver === 'undefined') return;
    this.#widthSeen = mark.clientWidth;
    this.#setNarrow(narrowStep(this.#widthSeen));
    this.#width ??= new ResizeObserver(([entry]) => {
      const width = entry?.contentRect.width ?? 0;
      const shown = this.#widthSeen === 0;
      this.#widthSeen = width;
      cancelAnimationFrame(this.#widthFrame);
      const apply = () => {
        this.#setNarrow(narrowStep(width));
        this.#fitCanvas();
        this.#syncStates();
      };
      if (shown) apply();
      else this.#widthFrame = requestAnimationFrame(apply);
    });
    this.#width.observe(mark);
  }

  /**
   * Narrow content, the canvas's room (padding aside) at 30rem or less: `data-tight` on the canvas, which the styles
   * and layouts follow (floats, margins, paddings and tasks: styled.ts), and `data-tight="very"` at 14rem or less, as
   * in large text on a phone (speech bubbles: bubbles.ts). Measured, not queried: as a size container the canvas took
   * no width from its content, so a player in a float, an inline-block, a flex row or a grid column sized by its
   * content was 12 px wide once its view had styles or layouts. Measured after each render and with the player's
   * width (`#watchWidth`), as is the room for notes in the margin (player/notes.ts).
   */
  /** The narrow step and visibility the canvas was last measured at (`updated`). */
  #fitted = '';

  #fitCanvas(canvas: HTMLElement | null = this.#card()): void {
    if (canvas === null || canvas.hidden) return;
    const style = getComputedStyle(canvas);
    const room =
      canvas.clientWidth -
      Number.parseFloat(style.paddingInlineStart) -
      Number.parseFloat(style.paddingInlineEnd);
    if (!(room > 0)) return;
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    if (room > 30 * rem) delete canvas.dataset.tight;
    else canvas.dataset.tight = room > 14 * rem ? '' : 'very';
    const root = canvas.closest<HTMLElement>('.root');
    if (canvas === this.#card() && root !== null) this.#margin = this.#notes?.fit(root) ?? false;
  }

  #setNarrow(step: 0 | 1 | 2 | null): void {
    if (step === null || step === this.#narrow) return;
    this.#narrow = step;
    this.requestUpdate();
  }

  /** Whether the book shows two pages side by side now. */
  get #spread(): boolean {
    return this.#book?.spread ?? false;
  }

  /**
   * The book switched between two pages and one, or folds the contents for two: switching keeps the page, without
   * focus, and the contents go where the book needs them.
   */
  #setSpread(): void {
    this.#foldContents();
    this.#showPage(this.#controller?.page ?? 0, false);
    this.#syncStates();
    this.requestUpdate();
  }

  /**
   * A host lays its own parts out around the view (a title as wide as two pages) and may show the reader's switch itself
   * (`book-switch="none"`): `spread` while two pages show, `spread-fits` while the reader may pick two or one,
   * `margin-notes` while the card has a margin for notes, `scratchpad` while the scratchpad is open beside the card.
   * They follow every render and every change of the book's view, of the player's width and of the scratchpad's place.
   */
  #syncStates(): void {
    const { states } = this.#internals;
    for (const [name, on] of [
      ['spread', this.#spread],
      ['spread-fits', this.#book?.choosable],
      ['margin-notes', this.#margin],
      ['scratchpad', this.#scratchpad?.side],
    ] as const) {
      if (on) states.add(name);
      else states.delete(name);
    }
  }

  /** Watches the book's room for a spread: the player's width, less the contents beside the card. */
  #watchSpread(): void {
    const book = this.#book;
    if (book === null) return;
    this.#resize?.disconnect();
    this.#resize = book.watch();
  }

  /** The table of contents' module; null when its chunk fails, and the pages show in the bar. */
  #importContents(): Promise<typeof import('./contents.js') | null> {
    return import('./contents.js').catch((error) => {
      console.error(error);
      return null;
    });
  }

  /** Loads the table of contents when the player shows it and the view has pages, then draws the chrome again. */
  async #syncContents(): Promise<void> {
    const generation = this.#generation;
    if (this.pageNav === 'contents' && this.#contents === null && this.#pages.length > 1) {
      const module = await this.#importContents();
      if (module === null || generation !== this.#generation || this.#contents !== null) return;
      this.#mountContents(module.mountContents);
    }
    this.#foldContents();
    this.#moved();
  }

  /** Mounts the table of contents, or the one with the view's reference sheets. */
  #mountContents(mount: (host: ContentsHost) => Contents): void {
    this.#contents?.destroy();
    this.#contents = mount({
      mounted: this.#mounted,
      pages: this.#pages,
      locale: this.#mountedLocale ?? this.#uiLocale(),
      player: this,
      moved: () => this.#moved(),
    });
    this.#foldContents();
  }

  /**
   * Into the drawer where two pages or the scratchpad need the room; into the bar over the card with the pages in the
   * player's own, where only what else is at hand is left, and where that is the scratchpad or the time alone.
   */
  #foldContents(): void {
    const contents = this.#contents;
    if (contents === null) return;
    const room = !this.#book?.fold && !this.#scratchpad?.side;
    contents.fold(!room || this.pageNav !== 'contents' || !(this.#listed() || contents.sheets));
  }

  /** The scratchpads' module; null when its chunk fails, and the exercise plays without them. */
  #importScratchpad(): Promise<typeof import('./scratchpad.js') | null> {
    return import('./scratchpad.js').catch((error) => {
      console.error(error);
      return null;
    });
  }

  /** Loads the scratchpads when the player gets them, or takes them away; what is on them stays in the snapshot. */
  async #syncScratchpad(): Promise<void> {
    const generation = this.#generation;
    if (this.scratchpad) {
      const module = await this.#importScratchpad();
      if (module === null || generation !== this.#generation || !this.scratchpad) return;
      if (this.#scratchpad !== null || this.#controller === null) return;
      this.#mountScratchpad(module);
    } else {
      this.#scratchpad?.destroy();
      this.#scratchpad = null;
    }
    this.#makeRoom();
  }

  /** Mounts the scratchpads, and the table of contents that holds a button of one: the reference sheets' does too. */
  #mountScratchpad(module: typeof import('./scratchpad.js')): void {
    const [controller, view, doc] = [this.#controller, this.#read, this.#doc];
    if (controller === null || view === null || doc === null) return;
    if (!this.#contents?.sheets) this.#mountContents(module.mountContents);
    this.#scratchpad = module.mountScratchpad({
      player: this,
      doc,
      pages: this.#pages,
      tasks: this.#tasks,
      view,
      controller,
      locale: this.#mountedLocale ?? this.#uiLocale(),
      lang: doc.lang || (this.#mountedLocale ?? this.#uiLocale()),
      value: this.#scratch,
      values: this.#scratches,
      changed: (value, place) => {
        if (place === null) this.#scratch = value;
        else {
          const { [place]: before, ...others } = this.#scratches;
          this.#scratches = value === '' ? others : { ...others, [place]: value };
          if ((before === undefined) !== (value === '')) this.#rubrics?.refresh();
        }
        this.#savedLine?.touch();
        this.#scheduleSnapshot();
      },
      covered: () => this.#contents?.covered?.() ?? 0,
      stay: (index) => {
        // Where the pages only go forward, going on is the student's own step.
        if (this.#spread && index >= 0 && this.policy.navigation !== 'linear') this.goTo(index);
      },
      states: () => this.#syncStates(),
      moved: () => this.#makeRoom(),
      announce: (message) => this.#announce(message),
    });
    this.#foldContents();
  }

  /**
   * The scratchpad opened beside the card or left it: the contents and the book follow, then the chrome. The book does
   * before the render, so two pages never show in the room of one, where what the student reads would move.
   */
  #makeRoom(): void {
    this.#foldContents();
    this.#watchSpread();
    this.#moved();
  }

  /** The contents moved (beside the card, into a drawer, away): the chrome again, then the book's room. */
  #moved(): void {
    this.#sideMoved = true;
    this.requestUpdate();
  }

  /** The module that keeps snapshots; null when its chunk fails. */
  #importSaved(): Promise<typeof import('./saved.js') | null> {
    return import('./saved.js').catch((error) => {
      console.error(error);
      return null;
    });
  }

  /** Keeps the attempt from now on, or no longer. What an earlier visit left comes back only as a view loads. */
  async #syncSaved(): Promise<void> {
    const generation = this.#generation;
    this.#saved = undefined;
    if (!this.persist) return this.#refreshElements();
    const module = await this.#importSaved();
    if (generation !== this.#generation || !this.persist) return;
    this.#saved = module;
    this.#refreshElements();
    if (this.#state !== 'ready') this.#scheduleSnapshot();
  }

  #setState(state: AttemptState): void {
    const previous = this.#state;
    if (state === previous) return;
    this.#state = state;
    this.#dispatch(PlayerEvent.state, { state, previous } satisfies StateDetail);
    this.requestUpdate();
  }

  #fail(code: string, details: string | null = null): LoadError {
    this.#loadError = code;
    this.#loadDetails = details;
    this.#setState('error');
    const message = this.#errorMessage(this.#i18n().translator(this.#uiLocale(), PLAYER_NAMESPACE), code);
    this.#announce(message);
    this.#dispatch(PlayerEvent.error, { code, message } satisfies ErrorDetail);
    return new LoadError(code);
  }

  #showProblem(code: string): void {
    this.#problem = code;
    const message = this.#errorMessage(this.#i18n().translator(this.#uiLocale(), PLAYER_NAMESPACE), code);
    this.#announce(message);
    this.#dispatch(PlayerEvent.error, { code, message } satisfies ErrorDetail);
    this.requestUpdate();
  }

  // Snapshots and storage

  #uiState(): Record<string, JsonValue> {
    const ui: Record<string, JsonValue> = {};
    for (const { element } of this.#mounted) {
      const state = element.getUiState?.();
      if (state !== undefined) ui[element.id] = state;
    }
    const ticked = this.#rubrics?.ui;
    if (ticked !== undefined) ui[RUBRICS_UI] = ticked;
    return ui;
  }

  #scheduleSnapshot(): void {
    clearTimeout(this.#snapshotTimer);
    this.#snapshotTimer = setTimeout(() => this.#emitSnapshot(), SNAPSHOT_DELAY_MS);
  }

  #flushSnapshot(): void {
    if (this.#snapshotTimer !== undefined) this.#emitSnapshot();
  }

  /** The page goes out of sight, perhaps for good: a reload, a closed tab, another app on a phone. */
  #onLeave = (): void => this.#flushSnapshot();

  #emitSnapshot(): void {
    clearTimeout(this.#snapshotTimer);
    this.#snapshotTimer = undefined;
    const controller = this.#controller;
    const snapshot = this.getSnapshot();
    if (controller === null || snapshot === null) return;
    if (this.#saved !== undefined)
      this.#showKept(this.#saved?.writeSaved(snapshot, controller.policy) ?? false);
    this.#dispatch(PlayerEvent.snapshot, snapshot);
  }

  /** Says once that the browser keeps nothing, and shows it until it does again. */
  #showKept(kept: boolean): void {
    if (!kept && this.#kept) this.#showProblem('not_saved');
    else if (this.#problem === (kept ? 'not_saved' : null)) {
      this.#problem = kept ? null : 'not_saved';
      this.requestUpdate();
    }
    if (kept === this.#kept) return;
    this.#kept = kept;
    this.#refreshElements();
  }

  /** The elements read what they say of the places their work is kept in (`kept`, `fileStore`) at each render. */
  #refreshElements(): void {
    for (const { element } of this.#mounted) (element as Partial<LitElement>).requestUpdate?.();
  }

  // Deadline

  #syncClock(): void {
    const state = this.#state;
    const running =
      this.isConnected &&
      this.#controller?.policy.deadline != null &&
      (state === 'ready' || state === 'active' || state === 'checking');
    if (running && this.#clock === undefined) this.#clock = setInterval(() => this.#tick(), 1000);
    if (!running && this.#clock !== undefined) {
      clearInterval(this.#clock);
      this.#clock = undefined;
    }
  }

  #tick(): void {
    const controller = this.#controller;
    const left = controller?.timeLeft() ?? null;
    if (controller === null || left === null) return;
    const t = this.#i18n().translator(this.#uiLocale(), PLAYER_NAMESPACE);
    const due = TIMER_ALERTS.filter((minutes) => left <= minutes * 60_000);
    if (left > 0 && due.length > 0 && !this.#alerted.has(Math.min(...due))) {
      for (const minutes of due) this.#alerted.add(minutes);
      this.#announce(t('timer.minutes', { minutes: Math.ceil(left / 60_000) }));
    }
    if (left === 0 && !this.#autoSubmitted && controller.canSubmit()) {
      this.#autoSubmitted = true;
      this.#closeDialogs();
      this.#announce(t('timer.expired'));
      void this.submit();
    }
    this.requestUpdate();
  }

  // Helpers

  #effectiveChecker(): Checker | null {
    if (this.#sourceChecker !== null) return this.#sourceChecker;
    if (this.checker !== null) return this.checker;
    if (this.endpoint) {
      if (this.#endpointChecker?.endpoint !== this.endpoint) {
        this.#endpointChecker = {
          endpoint: this.endpoint,
          checker: httpChecker({ endpoint: this.endpoint }),
        };
      }
      return this.#endpointChecker.checker;
    }
    return null;
  }

  #requireChecker(): Checker {
    const checker = this.#effectiveChecker();
    if (checker === null) throw new LoadError('no_checker');
    return checker;
  }

  /** Whether something is on the scratchpad of the task an element stands in, which goes with a hand-in. */
  #worked(element: Element): boolean {
    return this.scratchpad && this.#placeOf(element) in this.#scratches;
  }

  /**
   * Units left empty before a hand-in; answers of ungraded components (open answers) and opinions are optional, and a
   * task worked out on its scratchpad is not empty.
   */
  #emptyCount(): number {
    let empty = 0;
    for (const { element, manifest } of this.#mounted) {
      if (!manifest.graded || isUngradedElement(manifest, element) || this.#worked(element)) continue;
      const units = element.units();
      empty += Math.max(0, units.total - units.answered);
    }
    return empty;
  }

  /** What is no answer yet: a file still being sent, a recording the student has not kept. */
  get #pending(): 'sending' | 'unkept' | null {
    const all = this.#mounted.map(({ element }) => element.pending);
    // What waits for the student first: a file on its way may be there by the time they have answered.
    return all.includes('unkept') ? 'unkept' : all.includes('sending') ? 'sending' : null;
  }

  /** Answered and all progress units of page `index`; 0 of 0 when it has nothing to answer. */
  #pageUnits(index: number): { readonly answered: number; readonly total: number } {
    let answered = 0;
    let total = 0;
    for (const { element, page } of this.#mounted) {
      if (page !== index) continue;
      const units = element.units();
      answered += units.answered;
      total += units.total;
    }
    return { answered, total };
  }

  #i18n(): I18n {
    if (this.#i18nCache?.version !== runtime.version) {
      const catalogs = [
        ...playerMessages,
        ...[...runtime.elements.values()].flatMap((r) => r.messages),
        ...runtime.catalogs,
      ];
      this.#i18nCache = { version: runtime.version, i18n: createI18n({ catalogs }) };
    }
    return this.#i18nCache.i18n;
  }

  #uiLocale(): string {
    const requested = this.locale
      ? [this.locale]
      : this.lang
        ? [this.lang]
        : [...(navigator.languages ?? []), navigator.language].filter((l) => !!l);
    return negotiateLocale(requested, this.#i18n().locales(PLAYER_NAMESPACE), 'en');
  }

  #theme(): ThemeSetting {
    const theme = this.theme;
    return theme !== null && THEMES.includes(theme) ? theme : 'auto';
  }

  /**
   * The open dialogs: the player's (a drawer, a sheet's), then those of the scratchpads and of the elements, the model
   * answers among them.
   */
  #dialogs(): HTMLElement[] {
    const inside = [
      ...this.renderRoot.querySelectorAll('astl-scratchpad'),
      ...this.#mounted.map(({ element }) => element),
      ...(this.#rubrics?.models ?? []),
    ];
    return [this.renderRoot, ...inside.map((element) => element.shadowRoot)].flatMap((root) => [
      ...(root?.querySelectorAll<HTMLElement>('dialog[open]') ?? []),
    ]);
  }

  /** Says a message: in the dialog on top while one is open, as nothing outside it is read then. */
  #announce(message: string): void {
    const open = this.#dialogs().map((dialog) => dialog.querySelector<HTMLElement>(':scope > .live'));
    const region = open.findLast((live) => live !== null) ?? this.#query('.root > .live');
    if (region !== null) announce(region, message);
  }

  /** Closes the drawer, the dialog of a reference sheet and a scratchpad's window: what comes next is on the page. */
  #closeDialogs(): void {
    for (const dialog of this.renderRoot.querySelectorAll<HTMLDialogElement>('dialog[open]')) dialog.close();
    this.#scratchpad?.leave();
  }

  /** The exercise's card: a view with reference sheets has another box with its content's looks (`.canvas`). */
  #card(): HTMLElement | null {
    return this.#query('.root > .canvas');
  }

  #query(selector: string): HTMLElement | null {
    return this.renderRoot?.querySelector<HTMLElement>(selector) ?? null;
  }

  #dispatch(type: string, detail: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'astl-player': AstlPlayer;
  }
}
