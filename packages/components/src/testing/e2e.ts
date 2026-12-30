/**
 * The contract between the end-to-end tests (Playwright: Node driving a real page) and one component type: how a
 * keyboard user answers its elements. The e2e tests work in a closed loop: press Tab, probe what has the focus, act.
 * Each type has its driver in `<type>/testing/e2e.ts`, exported as `driver` and found by folder
 * (e2e/support/drivers.ts), so a new type adds no line to the shared code.
 *
 * Playwright loads these files from the sources, without Vite: they import types, this file and nothing else (what
 * they drive comes from the built packages in dist/). Functions given to `page.evaluate` are serialised into the
 * page, so they must be self-contained: no outer variables, no imports. Test-only (excluded from the build).
 */
import type { Answers, ElementNode } from '@astl/core';
import type { Page } from '@playwright/test';
import type { Key } from './driver.js';

export type { Key } from './driver.js';

/** The focused control, looking through shadow roots. */
export interface Focus {
  /**
   * What it is: `radio`, `checkbox`, `button`, `other` (or `none`) from the shared probe; a control of a component
   * as its driver names it (`gap`, `select`, `card`, `order`...).
   */
  readonly kind: string;
  /** Tag and id of the element whose shadow root holds the focus (a component, or the player for its own buttons). */
  readonly tag: string;
  readonly host: string;
  /** That element's slot ids (`slotIds`), if it has any. */
  readonly slots: readonly string[];
  /** The control's own tag, e.g. `input`, `select`, `button`. */
  readonly localName: string;
  /** The control's `name` (a radio group). */
  readonly name: string;
  /** The control's value (inputs, selects), or what its driver says it is (a card's id). */
  readonly value: string;
  readonly checked: boolean;
  readonly text: string;
  /** The control's `data-*` attributes. */
  readonly data: Readonly<Record<string, string>>;
}

export interface E2eDriver {
  readonly tag: string;
  /** Names the focused control when it is one of this type's (`kind`, maybe `value`): what tests look for. */
  focus?(focus: Focus): Partial<Pick<Focus, 'kind' | 'value'>>;
  /** The slots the focused control answers: pending ones are entered there. */
  slots(focus: Focus): readonly string[];
  /** Enters `values` (slot to value) from the focused control; true when the focus moved on by itself. */
  enter(page: Page, focus: Focus, values: ReadonlyMap<string, string>): Promise<boolean>;
  /**
   * What a student can enter for one element of the view. `values`: a grading case's non-empty string answers for its
   * slots (option refs resolved to ids). Returns what the player then sends, or null when the keyboard cannot
   * produce these answers (the case is left to the other test levels).
   */
  playable(element: ElementNode, values: Readonly<Record<string, string>>): Answers | null;
}

/** The focused control as the shared probe reads it (see E2eDriver.focus for the names drivers add). */
export function probeFocus(page: Page): Promise<Focus> {
  return page.evaluate((): Focus => {
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    if (el === null || el === document.body) {
      return {
        kind: 'none',
        tag: '',
        host: '',
        slots: [],
        localName: '',
        name: '',
        value: '',
        checked: false,
        text: '',
        data: {},
      };
    }
    const root = el.getRootNode();
    const host = root instanceof ShadowRoot ? root.host : null;
    const control = el as Partial<HTMLInputElement>;
    const slotIds = (host as { slotIds?: readonly string[] } | null)?.slotIds;
    const type = control.type;
    return {
      kind:
        type === 'radio' || type === 'checkbox' ? type : el instanceof HTMLButtonElement ? 'button' : 'other',
      tag: host?.localName ?? '',
      host: host?.id ?? '',
      slots: slotIds === undefined ? [] : [...slotIds],
      localName: el.localName,
      name: typeof control.name === 'string' ? control.name : '',
      value: typeof control.value === 'string' ? control.value : '',
      checked: control.checked === true,
      text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(),
      // A DOMStringMap only holds strings.
      data:
        el instanceof HTMLElement || el instanceof SVGElement
          ? ({ ...el.dataset } as Record<string, string>)
          : {},
    };
  });
}

/** Presses keys one after the other (Playwright key names; Home, End, PageUp and PageDown included). */
export async function press(page: Page, ...keys: readonly Key[]): Promise<void> {
  for (const key of keys) await page.keyboard.press(key);
}

/** Moves through the focused radio group with ArrowDown until `value` has the focus, and checks it. */
export async function pickRadio(page: Page, value: string): Promise<void> {
  for (let i = 0; i < 13; i++) {
    const focus = await probeFocus(page);
    if (focus.value === value) {
      if (!focus.checked) await press(page, 'Space');
      return;
    }
    await press(page, 'ArrowDown');
  }
  throw new Error(`option ${value} cannot be reached with the arrow keys`);
}

/**
 * Key presses carrying `text`, one per character, through CDP: what a native select's type-ahead reads.
 * `keyboard.type` sends characters outside the US layout (ż, ł) as committed text, which type-ahead never sees.
 */
export async function typeAhead(page: Page, text: string): Promise<void> {
  const session = await page.context().newCDPSession(page);
  for (const ch of text) {
    await session.send('Input.dispatchKeyEvent', { type: 'keyDown', key: ch, text: ch, unmodifiedText: ch });
    await session.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch });
  }
  await session.detach();
}

/** The light DOM children of a view element with `tag`. */
export const childrenOf = (element: ElementNode, tag: string): ElementNode[] =>
  element.children.filter((n): n is ElementNode => n.type === 'element' && n.tag === tag);
