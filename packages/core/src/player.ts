/**
 * Player element contract. Every component element (built-in or third-party, Lit or not) implements
 * PlayerElementApi; `<astl-player>` talks to elements only through it. No DOM types here on purpose:
 * the player package intersects it with HTMLElement.
 */
import type { Answers, SlotId } from './answers.js';
import type { Checker } from './checker.js';
import type { Feedback } from './help.js';
import type { MessageParams } from './i18n/types.js';
import type { JsonValue } from './json.js';
import type { GroupVerdict, SlotVerdict, Solution } from './result.js';

export interface ElementFeedback {
  /** Verdicts for this element's slots that the student may see. */
  readonly slots: Readonly<Record<SlotId, SlotVerdict>>;
  /** Verdict of the element's scoring group; null when ungraded or graded in parts. */
  readonly group: GroupVerdict | null;
  /** Verdicts of the groups an element graded in parts names in `groupIds` (a crossword's words), by group id. */
  readonly groups?: Readonly<Record<string, GroupVerdict>>;
  /** Verdicts of the items of its group that hold several slots (a row of a grid with several ticks), by item id. */
  readonly items?: Readonly<Record<string, GroupVerdict>>;
  /**
   * The author's feedback for the element's verdict and its explanation (HTML), when the policy shows them. The player
   * shows both under the element, so an element needs to do nothing with them.
   */
  readonly message?: Feedback | null;
  readonly explanation?: string | null;
}

export interface Units {
  readonly answered: number;
  readonly total: number;
}

/** What the player gives each element when it mounts the view. */
export interface ElementContext {
  /** UI locale for labels and announcements (not the content language). */
  readonly locale: string;
  /**
   * Formats a message in the UI locale from the element type's namespace, falling back to the shared `astl.player`
   * namespace (verdict words such as `verdict.correct`, generic labels).
   */
  t(key: string, params?: MessageParams): string;
  /** Polite announcement through the player's single live region. */
  announce(message: string): void;
  /** 1-based position among numbered elements (inline questions), for labels such as "Gap 3". 0 = not numbered. */
  readonly number: number;
  /** Per-attempt seed for UI shuffles; null = keep the view order. */
  readonly seed: string | null;
  /**
   * The player keeps the student's work in this browser now (`persist`): an element may say so. Read it at each render:
   * it changes, and the player then has every Lit element render again.
   */
  readonly kept?: boolean;
  /**
   * Set on a copy of an open answer's element that shows a model answer beside the student's own, under this name
   * ("Model answer"). It is disabled and has its answer; what the student's box has beside the answer goes (its prompt,
   * a counter, lines left to write on), and assistive technology hears this name in the prompt's place. The player sets
   * the frame it draws (`--astl-outline`, `--astl-outline-width`, `--astl-radius-m`) and the space between that and a
   * text (`--astl-model-inset`): there is no frame where the answer fills its place.
   */
  readonly model?: string;
}

export interface PlayerElementApi {
  /** Slot ids this element answers, in reading order. Stable after the element connects. */
  readonly slotIds: readonly SlotId[];
  /**
   * The ids of the groups an element may be graded in (`ComponentDefinition.groups`), as its view names them: the
   * player passes their verdicts in `feedback.groups`. Absent: one group, the element's id.
   */
  readonly groupIds?: readonly string[];
  /** Answered slots only. */
  getAnswers(): Answers;
  /** Unknown ids are ignored; `''` clears a slot. Does not fire a change event. */
  setAnswers(answers: Answers): void;
  /** Shows verdicts; null clears them. Editing a slot clears its own verdict. */
  feedback: ElementFeedback | null;
  /** Shows the correct answers next to the student's; null hides them. */
  solution: Solution | null;
  disabled: boolean;
  /** Progress units, e.g. 3 of 5 cards placed; 0 of 0 while the element takes no answer. */
  units(): Units;
  /**
   * Work that is no answer yet, so a hand-in now would go without it and the player asks first: `sending`, a file on
   * its way; `unkept`, a recording the student makes or has not kept. A change of it that changes no answer sends a
   * `PlayerEvent.change` with none. Null or absent where there is none.
   */
  readonly pending?: 'sending' | 'unkept' | null;
  /** Called by the player once, before the first render. Elements must work with a default context too. */
  attach(context: ElementContext): void;
  /**
   * Non-answer UI state worth restoring after a reload. It goes with each snapshot, so with the next answer: a state
   * that changes by itself sends a `PlayerEvent.change` with no answers (`{ answers: {} }`) to be kept too.
   */
  getUiState?(): JsonValue;
  setUiState?(state: JsonValue): void;
  /**
   * Opens the answer over the whole window, with the question and every tool the student has, and resolves once that
   * window is closed: an editor has the author write a model answer in it. A board draws the graphs of formulas there,
   * also where the student is to draw them. Absent or null where the element has no such window (a plain box of text).
   * Rejects when what draws it does not load.
   */
  readonly openWindow?: (() => Promise<void>) | null;
}

/** DOM events. All bubble and are composed (they cross shadow roots). */
export const PlayerEvent = {
  /** From an element when the student changes an answer. Detail: ChangeDetail. */
  change: 'astl-change',
  /** From `<astl-player>` when the view is mounted and elements are attached. Detail: ReadyDetail. */
  ready: 'astl-ready',
  /** Page changed. Detail: PageDetail. */
  page: 'astl-page',
  /** Attempt state changed. Detail: StateDetail. */
  state: 'astl-state',
  /** A check or submit finished. Detail: the CheckResponse or SubmitResponse. */
  result: 'astl-result',
  /** Snapshot to persist (debounced). Detail: Snapshot. */
  snapshot: 'astl-snapshot',
  /** Loading or grading failed. Detail: ErrorDetail. */
  error: 'astl-error',
  /**
   * From `<astl-player>` when the reader of a view of several pages picks two pages side by side or one. Detail:
   * BookViewDetail.
   */
  bookView: 'astl-book-view',
} as const;

/** Detail of `astl-book-view`: the view the reader picked, two pages side by side or one at a time. */
export interface BookViewDetail {
  readonly view: 'spread' | 'single';
}

/** Detail of `astl-ready`. */
export interface ReadyDetail {
  readonly viewHash: string;
  /** Number of pages. */
  readonly pages: number;
  /** Number of slots across all registered elements. */
  readonly slots: number;
}

export interface ChangeDetail {
  /** Changed slots only; `''` = cleared. Empty when only the element's own state changed (`getUiState`). */
  readonly answers: Answers;
}

export interface PageDetail {
  readonly index: number;
  readonly count: number;
  /** View page id. */
  readonly id: string;
}

export type AttemptState =
  | 'loading'
  | 'ready'
  | 'active'
  | 'checking'
  | 'submitting'
  | 'submitted'
  | 'review'
  | 'error';

export interface StateDetail {
  readonly state: AttemptState;
  readonly previous: AttemptState;
}

export interface ErrorDetail {
  readonly code: string;
  readonly message: string;
}

/**
 * Turns source HTML (with answers) into a view and a checker for it, for `<astl-player>` light-DOM sources. Registered
 * by bundles that ship the engine (the HTML-with-answers mode); the player itself never holds answer logic.
 * - `lang`: content language of the source (filled from the page when the `<astl-doc>` has none);
 * - `locale`: UI locale of the asking player, for the messages of a failed compile.
 * A failed compile throws; the Error message (plain text, one issue per line) is shown to the author.
 */
export type SourceCompiler = (
  source: string,
  context: { readonly lang: string; readonly locale: string },
) => Promise<{ readonly view: string; readonly checker: Checker }>;
