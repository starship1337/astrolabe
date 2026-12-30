/**
 * The contract between the fixture matrix (Vitest browser mode) and one component type: how to model the type's
 * elements in a compiled view, how a keyboard user enters a grading case, and what the element shows. Each type has
 * its driver in `<type>/testing/driver.ts`, exported as `driver` and found by glob (testing/models.ts), so a new type
 * adds no line to the shared test code.
 *
 * The matrix works in an open loop: it computes a whole key script from the DOM, then sends it in one batch
 * (matrix/testing/keyboard.ts). Drivers import no test runner: they read the DOM and return data (steps, shown
 * states, checks) and the shared code presses and asserts, so fixture models (and the gallery) can load them anywhere.
 * Test-only (excluded from the build).
 */
import {
  type Answers,
  type ElementFeedback,
  type ElementNode,
  type GroupVerdict,
  type Node,
  PICTURE_TAGS,
  PICTURES,
  type PlayerElementApi,
  type Solution,
  type Translate,
} from '@astl/core';

export type PlayerElement = HTMLElement & PlayerElementApi;

/** What every component model has, whatever its type. */
export interface ComponentBase {
  /** Opaque element id, also the id of its scoring group (unless it is graded in parts, see `groups`). */
  readonly id: string;
  readonly tag: string;
  /** 0-based page index. */
  readonly page: number;
  /**
   * The element's slots in the key, in order: its scoring group's, or the open slots of an ungraded type; none for an
   * ungraded type without slots.
   */
  readonly slots: readonly string[];
  /** Position among inline components of the document (1-based), as the player numbers them; 0 = block. */
  readonly number: number;
  /** The ids of the groups an element graded in parts is split into (a crossword's words); none for one group. */
  readonly groups: readonly string[];
}

/** One element of a view: the shared fields, what its driver's `model` adds, and the driver. */
export type ComponentModel<M extends object = object> = ComponentBase &
  Readonly<M> & { readonly driver: ComponentDriver<M> };

/** Key names the matrix presses (their Chrome DevTools Protocol definitions are in matrix/testing/keyboard.ts), as Playwright names them. */
export type Key =
  | 'Tab'
  | 'Shift+Tab'
  | 'Enter'
  | 'Space'
  | 'Escape'
  | 'Backspace'
  | 'ArrowDown'
  | 'ArrowUp'
  | 'ArrowLeft'
  | 'ArrowRight'
  | 'Home'
  | 'End'
  | 'PageUp'
  | 'PageDown';

/**
 * A key press; text typed at the caret (like a keyboard layout or an IME commits it); or `keys` typed character by
 * character as key presses, which is what a native select's type-ahead reads (committed text never reaches it).
 */
export type Step = Key | { readonly text: string } | { readonly keys: string };

export const tabs = (count: number): Key[] => Array.from({ length: count }, () => 'Tab' as const);

/** One assertion for the shared code to make: what is checked, the value found, the value expected (`toEqual`). */
export type Check = readonly [what: string, actual: unknown, expected: unknown];

/** Named parts of one component that must not cover each other; null for a part that is not rendered. */
export type PartSet = readonly (readonly [name: string, part: Element | null])[];

/** What one element should show, as the player pushes it. */
export interface ElementState {
  readonly answers: Answers;
  readonly feedback: ElementFeedback | null;
  readonly solution: Solution | null;
  readonly disabled: boolean;
}

/** How a grading case's values for one element reach it. */
export interface DriverPlan<I> {
  /** What the student enters with the keyboard; null for nothing. */
  readonly input: I | null;
  /** Values the UI cannot produce (an overlong text, an unknown option id): set through `setAnswers`. */
  readonly programmatic: Readonly<Record<string, string>>;
  /** The programmatic slots the element rejects: it never shows them, so the player never sends them. */
  readonly rejected: readonly string[];
  /** What the element then holds, so what the player sends for it. */
  readonly sent: Readonly<Record<string, string>>;
}

/** A keyboard edit of an answered element: focus `focus`, press `steps`; the matrix diffs `getAnswers()`. */
export interface Edit {
  readonly focus: HTMLElement;
  readonly steps: readonly Step[];
}

/**
 * Everything the shared matrix asks one component type. `M` is what `model` adds to each component model (option
 * ids, labels, categories...), `I` what `plan` gives `answer` to enter.
 */
export interface ComponentDriver<M extends object = object, I = unknown> {
  readonly tag: string;
  /** The type's own model of one element of the compiled view, in a document of the content language `lang`. */
  model(element: ElementNode, view: { readonly lang: string }): M;
  /** The non-empty string values of a grading case for this element's slots, split by how they reach it. */
  plan(component: ComponentModel<M>, values: Readonly<Record<string, string>>): DriverPlan<I>;
  /** Units the player counts as empty (the hand-in confirmation) when this element holds `sent`. */
  emptyUnits(component: ComponentModel<M>, sent: Answers): number;
  /**
   * The element's Tab stops in order (fresh attempt: nothing answered yet, or as the player restored it). A control
   * with stops of its own that the page cannot see (the browser's media controls) is listed once per stop.
   */
  stops(element: PlayerElement, component: ComponentModel<M>): readonly HTMLElement[];
  /**
   * Keys from the stop before the element that enter `input` (or only Tab past it for null), Tabs included, ending
   * on its last stop. Called only when `stops` has one.
   */
  answer(element: PlayerElement, component: ComponentModel<M>, input: I | null): readonly Step[];
  /**
   * An edit that changes the element's answers, null when no key alone does (no file is attached, and the browser's own
   * window chooses one). Required for types with slots.
   */
  edit?(element: PlayerElement, component: ComponentModel<M>): Edit | null;
  /** What the element shows (compared with `expected` as plain data). */
  read(element: PlayerElement, component: ComponentModel<M>): unknown;
  /** What the element should show in `state`, with its UI translator. */
  expected(component: ComponentModel<M>, state: ElementState, t: Translate): unknown;
  /** UI strings and visible content of the element in the UI locale (`t` is its translator). */
  texts(element: PlayerElement, component: ComponentModel<M>, t: Translate, locale: string): readonly Check[];
  /** Controls inside the shadow root that show content: they must carry the content `lang`. */
  contentControls?(element: PlayerElement): readonly (Element | null)[];
  /** Sets of parts that must not overlap. */
  overlap(shadow: ShadowRoot): readonly PartSet[];
  /** A measurement taken on a fresh attempt (every page shown once), passed to `layout` later. */
  atRest?(element: PlayerElement): unknown;
  /** Extra layout checks of the type, given what `atRest` measured (undefined for restored attempts). */
  layout?(element: PlayerElement, atRest: unknown): readonly Check[];
}

/** A worked example's answer in the view (`example`), as the player reads it; null for a question. */
export function exampleOf(element: ElementNode): string | null {
  const example = element.attrs.example;
  return example === undefined || example.trim() === '' ? null : example;
}

/** What a worked example shows: its answer, by hand, and the sentence screen readers read instead. */
export interface ExampleShown {
  readonly example: string;
  readonly said: string;
}

/** What `exampleShown` should read for `example`, shown as `shown` (an option's text for an option id). */
export const exampleExpected = (example: string, t: Translate, shown = example): ExampleShown => ({
  example: shown.replace(/\s+/g, ' ').trim(),
  said: t('example.label', { answer: example }).replace(/\s+/g, ' ').trim(),
});

// Reading helpers for drivers: verdict word, icon and border style, visibility, text.

/** The border style of each verdict: verdicts are never told by colour alone. */
export const VERDICT_BORDER: Readonly<Record<GroupVerdict, string>> = {
  correct: 'solid',
  partial: 'double',
  incorrect: 'dashed',
  empty: 'dotted',
};

export const isVisible = (el: Element | null | undefined): el is Element =>
  !!el && el.getClientRects().length > 0;
export const text = (el: Element | null | undefined): string =>
  (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
/** What the nodes of a view element say: their text with each picture's alt text, whitespace collapsed. */
export function sayOf(nodes: readonly Node[]): string {
  const parts = nodes.map((n): string =>
    n.type === 'text' ? n.value : PICTURE_TAGS.has(n.tag) ? ` ${n.attrs.alt ?? ''} ` : sayOf(n.children),
  );
  return parts.join('').replace(/\s+/g, ' ').trim();
}
/** What an element's worked example shows: the text of its `example` part (or `shown`), and its hidden sentence. */
export const exampleShown = (root: ShadowRoot, shown?: string): ExampleShown => ({
  example: (shown ?? text(root.querySelector('[part~="example"]'))).replace(/\s+/g, ' ').trim(),
  said: text(root.querySelector('.astl-vh')),
});
export const byId = <T extends { readonly id: string }>(a: T, b: T): number =>
  a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
/** The inputs of an element's shadow root. */
export const inputsOf = (element: Element): HTMLInputElement[] => [
  ...(element.shadowRoot?.querySelectorAll<HTMLInputElement>('input') ?? []),
];

export interface VerdictShown {
  readonly verdict: string;
  /** The verdict word (visually hidden next to inputs and options, visible for groups). */
  readonly word: string;
  readonly icon: boolean;
  /** `data-verdict` and border style of the box that carries the verdict (input, option row, group line). */
  readonly box: string | null;
  readonly border: string;
}

/** Style names on all four sides, collapsed to one when they agree. */
export function borderOf(el: Element): string {
  const s = getComputedStyle(el);
  const sides = new Set([
    s.borderBlockStartStyle,
    s.borderInlineEndStyle,
    s.borderBlockEndStyle,
    s.borderInlineStartStyle,
  ]);
  return [...sides].join(' ');
}

/** The verdict a wrapper (`.astl-verdict`) shows, and the box that carries it; null when none shows. */
export function verdictShown(
  wrapper: HTMLElement | null,
  box: HTMLElement,
  border: (el: Element) => string = borderOf,
): VerdictShown | null {
  if (wrapper === null || !isVisible(wrapper)) return null;
  const word = wrapper.querySelector('.astl-vh, .astl-verdict-word');
  return {
    verdict: wrapper.dataset.verdict ?? '',
    word: text(word),
    icon: isVisible(wrapper.querySelector('svg.astl-verdict-icon')),
    box: box.dataset.verdict ?? null,
    border: border(box),
  };
}

/** The group verdict line of a block component (`.group-verdict`), or null. */
export function groupShown(root: ShadowRoot): VerdictShown | null {
  const group = root.querySelector<HTMLElement>('.group-verdict');
  return group === null
    ? null
    : verdictShown(
        group.querySelector<HTMLElement>('.astl-verdict'),
        group,
        (el) => getComputedStyle(el).borderInlineStartStyle,
      );
}

/** What `verdictShown` should read for a verdict. */
export function verdictExpected(verdict: GroupVerdict | null | undefined, t: Translate): VerdictShown | null {
  if (verdict === null || verdict === undefined) return null;
  return {
    verdict,
    word: t(`verdict.${verdict}`),
    icon: true,
    box: verdict,
    border: VERDICT_BORDER[verdict],
  };
}

/**
 * Every light DOM child of `element` with one of `tags` is visible and not empty (prompts, options...): it has text,
 * or a picture with alt text (an option that shows only a picture).
 */
export function shownChildren(element: Element, ...tags: readonly string[]): Check[] {
  const selector = tags.map((tag) => `:scope > ${tag}`).join(', ');
  return [...element.querySelectorAll(selector)].map((child) => [
    `${child.localName} ${child.id} visible`,
    isVisible(child) &&
      (text(child) !== '' || child.querySelector(`:is(${PICTURES}):not([alt=""])`) !== null),
    true,
  ]);
}
