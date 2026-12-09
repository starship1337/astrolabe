/** Invariant assertions shared by element, player and matrix tests (test-only, excluded from the build). */
import { type GroupVerdict, RULE_TAG, type Translate } from '@astl/core';
import { overStyleColor, parseStyleColor, type StyleColor, styleContrast } from '@astl/core/declarations';
import axe from 'axe-core';
import { expect } from 'vitest';
import type { ElementCase } from './datasets.js';
import { deepActiveElement, focusables, type PlayerElement, tabInto } from './dom.js';
import type { Expectation } from './states.js';

export interface InvariantOptions {
  /** The element's UI translator (its namespace, then `astl.player`). */
  readonly t: Translate;
  /** Position among inline elements, as the element got it in its context. */
  readonly number: number;
  readonly dir: 'ltr' | 'rtl';
  /** Compare slot ids in order (off when the attempt seed differs from the dataset's). Default true. */
  readonly ordered?: boolean;
}

const BORDER: Readonly<Partial<Record<GroupVerdict, string>>> = { correct: 'solid', incorrect: 'dashed' };

function rootOf(element: PlayerElement): ShadowRoot {
  const root = element.shadowRoot;
  if (root === null) throw new Error(`<${element.localName}> has no open shadow root`);
  return root;
}

/** Text a sighted user sees: the node's text without visually hidden parts. */
export function visibleText(node: Element): string {
  const copy = node.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll('.astl-vh, [hidden]')) hidden.remove();
  return (copy.textContent ?? '').replace(/\s+/g, ' ').trim();
}

const borderStyles = (el: Element) => {
  const style = getComputedStyle(el);
  return [
    style.borderBlockStartStyle,
    style.borderBlockEndStyle,
    style.borderInlineStartStyle,
    style.borderInlineEndStyle,
  ];
};

/**
 * Everything one element must satisfy in a state: answers and units, verdict word + icon + border style,
 * `aria-invalid`, solution texts, disabled controls, labels, target sizes and (RTL) control placement.
 */
export function expectElementInvariants(
  element: PlayerElement,
  elementCase: ElementCase,
  expectation: Expectation,
  options: InvariantOptions,
): void {
  const at = `<${element.localName}#${element.id}>`;
  const root = rootOf(element);
  const { t } = options;

  expect(element.getAnswers(), `${at} getAnswers`).toEqual(expectation.answers);
  const answered = elementCase.slotIds.filter((id) => (expectation.answers[id] ?? '').trim() !== '').length;
  expect(element.units(), `${at} units`).toEqual(
    elementCase.unitsPerSlot
      ? { answered, total: elementCase.slotIds.length }
      : { answered: answered > 0 ? 1 : 0, total: 1 },
  );
  if (options.ordered ?? true)
    expect([...element.slotIds], `${at} slotIds`).toEqual([...elementCase.slotIds]);
  else expect([...element.slotIds].sort(), `${at} slotIds`).toEqual([...elementCase.slotIds].sort());

  // Verdicts: icon + word for every verdict pushed; a wrong multi-slot all-correct group shows the group verdict only.
  const shown = [...root.querySelectorAll<HTMLElement>('.astl-verdict')].filter(
    (n) => n.getClientRects().length > 0,
  );
  const feedback = expectation.feedback;
  const expected = new Set<GroupVerdict>(Object.values(feedback?.slots ?? {}));
  if (feedback?.group) expected.add(feedback.group);
  if (expected.size === 0)
    expect(
      shown.map((n) => n.dataset.verdict),
      `${at} verdicts`,
    ).toEqual([]);
  for (const verdict of expected) {
    const node = shown.find((n) => n.dataset.verdict === verdict);
    expect(node, `${at} shows the ${verdict} verdict`).toBeDefined();
    expect(node?.querySelector('svg'), `${at} ${verdict} icon`).not.toBeNull();
    expect(node?.textContent?.trim(), `${at} ${verdict} word`).toBe(t(`verdict.${verdict}`));
    const style = BORDER[verdict];
    if (style !== undefined) {
      const boxes = [...root.querySelectorAll(`[data-verdict="${verdict}"]:not(.astl-verdict)`)];
      expect(
        boxes.some((box) => borderStyles(box).includes(style)),
        `${at} ${verdict} has a ${style} border`,
      ).toBe(true);
    }
  }
  if (feedback && feedback.group !== null && Object.keys(feedback.slots).length === 0) {
    expect(shown, `${at} shows only the group verdict`).toHaveLength(1);
  }
  const invalid = Object.values(feedback?.slots ?? {}).includes('incorrect');
  for (const input of root.querySelectorAll('[part~="input"]')) {
    expect(input.getAttribute('aria-invalid'), `${at} aria-invalid`).toBe(invalid ? 'true' : null);
  }

  // Solution.
  const solutions = [...root.querySelectorAll('[part~="solution"]')];
  if (expectation.solution === null) expect(solutions, `${at} no solution`).toHaveLength(0);
  else
    expect(solutions.map(visibleText), `${at} solution`).toEqual(elementCase.solutionTexts(t, expectation));

  // Disabled: text stays readable and focusable (readonly), choices are disabled.
  expect(element.disabled, `${at} disabled`).toBe(expectation.disabled);
  for (const input of root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')) {
    const locked = input.type === 'radio' || input.type === 'checkbox' ? input.disabled : input.readOnly;
    expect(locked, `${at} ${input.type} locked`).toBe(expectation.disabled);
  }

  expectLabels(element, elementCase, t, options.number);
  expectTargetSizes(root, at);
  expectControlsAtInlineStart(root, options.dir, at);
  expectVerdictBordersOnly(root, at);
  expectReadableText(root, at);
}

const visible = (el: Element) => el.getClientRects().length > 0;

/**
 * Dashed, dotted and double borders are the verdict language: no other box may use them, except an unavailable
 * button, dashed as the authoring kit draws it (a button is never an answer box), and a horizontal rule, a line of any
 * style between parts of a page that frames nothing.
 */
export function expectVerdictBordersOnly(root: ParentNode, at = 'borders'): void {
  for (const el of root.querySelectorAll('*')) {
    if (!visible(el) || el.closest('[data-verdict]') !== null || el.localName === RULE_TAG) continue;
    if (el.matches('button:disabled, button[aria-disabled="true"]')) continue;
    const odd = borderStyles(el).filter(
      (style) => style !== 'none' && style !== 'solid' && style !== 'hidden',
    );
    expect(odd, `${at} <${el.localName} class="${el.getAttribute('class') ?? ''}"> border`).toEqual([]);
  }
}

/** The first colour drawn behind `el`, up through shadow roots to their hosts: what a line on it is seen against. */
function groundOf(el: Element): StyleColor {
  for (let at: Element | null = el; at !== null; ) {
    const fill = parseStyleColor(getComputedStyle(at).backgroundColor);
    if (fill !== null && fill[3] > 0) return fill;
    const root = at.getRootNode();
    at = at.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
  }
  return [255, 255, 255, 1];
}

/**
 * Every horizontal rule shows its line: a border at its block start, at least a pixel wide, in a style that draws, in a
 * colour of 3:1 on what is behind it (WCAG's minimum for graphics that carry meaning), in every theme.
 */
export function expectVisibleRules(root: ParentNode, at = 'rules'): void {
  for (const rule of root.querySelectorAll(RULE_TAG)) {
    if (!visible(rule)) continue;
    const style = getComputedStyle(rule);
    expect(['none', 'hidden'], `${at} <hr> draws a line`).not.toContain(style.borderBlockStartStyle);
    expect(Number.parseFloat(style.borderBlockStartWidth), `${at} <hr> line width`).toBeGreaterThanOrEqual(1);
    const line = parseStyleColor(style.borderBlockStartColor);
    if (line === null) throw new Error(`${at} <hr> line colour: ${style.borderBlockStartColor}`);
    const ground = groundOf(rule);
    expect(
      styleContrast(overStyleColor(line, ground), ground),
      `${at} <hr> line contrast`,
    ).toBeGreaterThanOrEqual(3);
  }
}

/** Visible text is at least `min` px (exercises are read by young students). Visually hidden text is exempt. */
export function expectReadableText(root: ParentNode, at = 'text', min = 14): void {
  for (const el of root.querySelectorAll('*')) {
    if (!visible(el) || el.closest('.astl-vh') !== null) continue;
    const hasText = [...el.childNodes].some(
      (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '',
    );
    if (!hasText) continue;
    expect(
      Number.parseFloat(getComputedStyle(el).fontSize),
      `${at} <${el.localName}> font size`,
    ).toBeGreaterThanOrEqual(min);
  }
}

/** Shadow geometry without colours; zero-size shadows count as none. */
function shadowShape(boxShadow: string): string {
  const shadows = boxShadow
    .split(/,(?![^(]*\))/)
    .map((shadow) =>
      shadow
        .replace(/rgba?\([^)]*\)/g, '')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter((shadow) => shadow !== 'none' && /[1-9]/.test(shadow));
  return shadows.length === 0 ? 'none' : shadows.join(',');
}

function selectionShape(row: Element): string {
  const style = getComputedStyle(row);
  const shadow = shadowShape(style.boxShadow);
  const text = row.querySelector('slot')?.parentElement ?? row;
  const bar = getComputedStyle(row, '::before');
  const marker = bar.content === 'none' || bar.content === 'normal' ? '0px' : bar.inlineSize;
  return [
    style.borderBlockStartWidth,
    style.borderInlineStartWidth,
    shadow,
    marker,
    getComputedStyle(text).fontWeight,
  ].join('|');
}

/**
 * Selected option rows differ from unselected ones by shape or weight, not only by colour or the native mark
 * (required in the high contrast theme, where every fill is white).
 */
export function expectSelectionWithoutColour(element: PlayerElement): void {
  const rows = [...rootOf(element).querySelectorAll('[part~="option"]')].filter(visible);
  const selected = rows.filter((row) => row.querySelector('input:checked') !== null);
  const unselected = rows.filter((row) => row.querySelector('input:checked') === null);
  for (const a of selected) {
    for (const b of unselected) {
      expect(selectionShape(a), `<${element.localName}#${element.id}> selected row looks different`).not.toBe(
        selectionShape(b),
      );
    }
  }
}

/** The labels a dataset expects, in the translator's locale (aria-label values or rendered text). */
export function expectLabels(
  element: PlayerElement,
  elementCase: ElementCase,
  t: Translate,
  number: number,
): void {
  const root = rootOf(element);
  const names = [...root.querySelectorAll('[aria-label]')].map((n) => n.getAttribute('aria-label') ?? '');
  const text = (root.textContent ?? '').replace(/\s+/g, ' ');
  for (const label of elementCase.labels(t, number)) {
    expect(
      names.includes(label) || text.includes(label),
      `<${element.localName}#${element.id}> label "${label}"`,
    ).toBe(true);
  }
}

/** Text entry and pickers (a combobox) inside running text: at least 24px tall (WCAG 2.5.8 inline exception). Other targets: 44px. */
export function expectTargetSizes(root: ParentNode, at = 'targets'): void {
  const visible = (el: Element) => el.getClientRects().length > 0;
  for (const input of root.querySelectorAll(
    'input:not([type="radio"]):not([type="checkbox"]), textarea, select, [role="combobox"]',
  )) {
    if (visible(input))
      expect(input.getBoundingClientRect().height, `${at} text entry height`).toBeGreaterThanOrEqual(24);
  }
  // A field in running text (an inline component, such as a gap of words to drop) may be 24 px: the WCAG 2.5.8 inline
  // exception.
  const host = root instanceof ShadowRoot ? root.host : null;
  const min = host !== null && getComputedStyle(host).display === 'inline' ? 24 : 44;
  for (const target of root.querySelectorAll('button, label, [part~="option"]')) {
    if (!visible(target)) continue;
    const box = target.getBoundingClientRect();
    // Within a hundredth of a pixel: layout on fractional pixels rounds.
    expect(box.height, `${at} ${target.localName} height`).toBeGreaterThanOrEqual(min - 0.01);
    if (target.localName === 'button') expect(box.width, `${at} button width`).toBeGreaterThanOrEqual(43.99);
  }
}

/**
 * Radios and checkboxes sit at the inline start of their row: left in LTR, right in RTL. A control alone in its row
 * (a table's cell, its name said to screen readers only) has no text to stand before.
 */
export function expectControlsAtInlineStart(root: ParentNode, dir: 'ltr' | 'rtl', at = 'controls'): void {
  for (const control of root.querySelectorAll<HTMLInputElement>(
    'input[type="radio"], input[type="checkbox"]',
  )) {
    const row = control.closest('label') ?? control.parentElement;
    if (row === null || control.getClientRects().length === 0 || shownText(row) === '') continue;
    const c = control.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    const fromLeft = c.x - r.x;
    const fromRight = r.x + r.width - (c.x + c.width);
    expect(
      dir === 'rtl' ? fromRight < fromLeft : fromLeft < fromRight,
      `${at} control at inline start (${dir})`,
    ).toBe(true);
  }
}

/** The text an element shows, without what is only for screen readers (`astl-vh`). */
function shownText(el: Element): string {
  const copy = el.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll('.astl-vh')) hidden.remove();
  return (copy.textContent ?? '').trim();
}

/** No horizontal scrolling inside a fixed-width container. */
export function expectNoOverflow(container: HTMLElement): void {
  expect(container.scrollWidth, 'horizontal overflow').toBeLessThanOrEqual(container.clientWidth);
}

/** Widest focus ring (outline width or box-shadow spread) on the element or its ancestors up to its shadow host. */
export function focusRingWidth(active: Element): number {
  let widest = 0;
  let el: Element | null = active;
  const host = (active.getRootNode() as ShadowRoot).host ?? null;
  while (el !== null) {
    const style = getComputedStyle(el);
    if (style.outlineStyle !== 'none') widest = Math.max(widest, Number.parseFloat(style.outlineWidth) || 0);
    if (style.boxShadow !== 'none') {
      for (const shadow of style.boxShadow.split(/,(?![^(]*\))/)) {
        const spread = [...shadow.matchAll(/(-?[\d.]+)px/g)].map((m) => Number(m[1]))[3] ?? 0;
        widest = Math.max(widest, spread);
      }
    }
    if (el === host) break;
    el = el.parentElement ?? host;
  }
  return widest;
}

/** Tabs from `start` through `targets` (in DOM order) and checks a visible focus ring on each keyboard stop. */
export async function expectKeyboardFocusRings(
  start: HTMLElement,
  targets: readonly Element[],
): Promise<void> {
  start.focus();
  for (const target of targets) {
    if (
      target instanceof HTMLButtonElement
        ? target.disabled
        : focusables(target.shadowRoot ?? target).length === 0
    ) {
      continue;
    }
    const active = await tabInto(target);
    expect(
      focusRingWidth(active),
      `focus ring on <${active.localName}> in <${target.localName}>`,
    ).toBeGreaterThanOrEqual(2);
  }
  expect(deepActiveElement()).not.toBeNull();
}

/** axe-core with no serious or critical violations. */
export async function expectNoSeriousViolations(context: Element): Promise<void> {
  const results = await axe.run(context, { resultTypes: ['violations'] });
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(
    serious.map(
      (v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} ${n.failureSummary ?? ''}`).join(' | ')}`,
    ),
  ).toEqual([]);
}
