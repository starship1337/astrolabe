/**
 * Render invariants of a mounted fixture: upgrade, slot order, visible and unclipped texts, no horizontal overflow,
 * target sizes, keyboard focus rings, content `lang`/`dir`, chrome strings in the UI locale. What one component type
 * adds (its texts, content controls, parts, layout checks) comes from its driver (testing/driver.ts). Test-only.
 */
import { directionOf, type Translate } from '@astl/core';
import { expect } from 'vitest';
import {
  expectControlsAtInlineStart,
  expectReadableText,
  expectTargetSizes,
  expectVerdictBordersOnly,
  expectVisibleRules,
  uiTranslator,
} from '../../../../player/src/testing/index.js';
import type { ComponentModel, PartSet, PlayerElement } from '../../testing/driver.js';
import { press, tabs } from './keyboard.js';
import {
  type Mounted,
  pageElements,
  recordFocus,
  registrations,
  settle,
  stopName,
  tabStops,
} from './player.js';

export interface Translators {
  /** Player chrome (`astl.player`). */
  readonly player: Translate;
  /** A component's namespace, falling back to `astl.player`. */
  of(component: ComponentModel): Translate;
}

export function translators(locale: string): Translators {
  const player = uiTranslator(registrations, locale);
  const byTag = new Map(
    registrations.map((r) => [r.manifest.tag, uiTranslator(registrations, locale, r.manifest.messages)]),
  );
  return { player, of: (component) => byTag.get(component.tag) ?? player };
}

const visible = (el: Element | null | undefined): el is Element => !!el && el.getClientRects().length > 0;
const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const hidden = (el: Element) => el.closest('.astl-vh') !== null;
/** Inside a box that scrolls sideways (a crossword wider than the page): it may reach past the canvas, its box not. */
/** Inside a box that scrolls sideways (a wide table's), across shadow roots: what it holds may lie past its edge. */
const scrolled = (el: Element): boolean => {
  const up = (box: Element): Element | null =>
    box.parentElement ??
    ((box.getRootNode() as ShadowRoot | Document) instanceof ShadowRoot
      ? (box.getRootNode() as ShadowRoot).host
      : null);
  for (let box = up(el); box !== null; box = up(box)) {
    const overflow = getComputedStyle(box).overflowX;
    if (overflow === 'auto' || overflow === 'scroll') return true;
  }
  return false;
};

/** The language an element's text is read in: the closest `lang` of its first text, across shadow boundaries. */
export function languageOfText(el: Element): string | null {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      (n.textContent ?? '').trim() === '' ? NodeFilter.FILTER_SKIP : NodeFilter.FILTER_ACCEPT,
  });
  let current: Element | null = walker.nextNode()?.parentElement ?? el;
  while (current !== null) {
    const tagged = current.closest('[lang]');
    if (tagged !== null) return tagged.getAttribute('lang');
    const root = current.getRootNode();
    current = root instanceof ShadowRoot ? root.host : null;
  }
  return null;
}

/** Every element under `root`, through open shadow roots (light DOM children of a host come first). */
export function deepElements(root: ParentNode): Element[] {
  const out: Element[] = [];
  for (const el of root.querySelectorAll('*')) {
    out.push(el);
    if (el.shadowRoot) out.push(...deepElements(el.shadowRoot));
  }
  return out;
}

/** `astl-ready` carried the view hash, page count and slot count; the attempt starts `ready`. */
export function expectReady(mounted: Mounted): void {
  const { model, player } = mounted;
  expect(mounted.ready, 'astl-ready detail').toEqual({
    viewHash: model.viewHash,
    pages: model.pages.length,
    slots: model.metadata.slots,
  });
  expect(player.viewHash, 'viewHash').toBe(model.viewHash);
  expect(player.state, 'state').toBe('ready');
}

/** Every component is upgraded by its registered class and answers its key group's slots in order. */
export function expectUpgradedWithSlots(mounted: Mounted): void {
  const { model, root } = mounted;
  expect(root.querySelectorAll('.astl-notice'), 'unsupported notices').toHaveLength(0);
  expect(mounted.elements.size, 'components found').toBe(model.components.length);
  const counts: Record<string, number> = {};
  for (const component of model.components) {
    const element = mounted.elements.get(component.id);
    const registration = registrations.find((r) => r.manifest.tag === component.tag);
    const at = `<${component.tag}#${component.id}>`;
    expect(registration && element instanceof registration.element, `${at} upgraded`).toBe(true);
    expect(element?.shadowRoot?.childElementCount ?? 0, `${at} rendered`).toBeGreaterThan(0);
    expect([...(element?.slotIds ?? [])], `${at} slotIds = key group slots`).toEqual(component.slots);
    counts[component.tag] = (counts[component.tag] ?? 0) + 1;
  }
  expect(counts, 'components by tag').toEqual(model.metadata.elements);
  const slots = [...mounted.elements.values()].flatMap((el) => [...el.slotIds]);
  expect(slots.sort(), 'every key slot has an element').toEqual(Object.keys(model.key.slots).sort());
}

/** Chrome strings, page headings and each component's texts (from its driver) on the current page, in the locale. */
export function expectTexts(mounted: Mounted, t: Translators, locale: string): void {
  const { model, root, player } = mounted;
  const page = player.page;
  const rootBox = root.querySelector('.root') as HTMLElement;
  expect([rootBox.lang, rootBox.dir], 'chrome lang and dir').toEqual([locale, directionOf(locale)]);

  const buttons = [...root.querySelectorAll<HTMLButtonElement>('.footer button')].map(text);
  const answerable = Object.keys(model.key.slots).length > 0;
  if (mounted.player.policy.mode === 'practice' && answerable)
    expect(buttons, 'footer').toContain(t.player('action.check'));
  if (mounted.player.policy.mode === 'practice' && !answerable) {
    // Nothing to answer: practice only, said from the start, with nothing to check or start over.
    expect(buttons, 'footer').not.toContain(t.player('action.check'));
    expect(buttons, 'footer').not.toContain(t.player('action.reset'));
    expect(text(root.querySelector('.footer .practice-only')), 'practice-only line').toBe(
      t.player('result.practice'),
    );
  }
  if (mounted.player.policy.mode === 'test') expect(buttons, 'footer').toContain(t.player('action.submit'));
  if (model.pages.length > 1) {
    expect(text(root.querySelector('.counter')), 'page counter').toBe(
      t.player('page.counter', { n: page + 1, total: model.pages.length }),
    );
    expect(root.querySelector('nav')?.getAttribute('aria-label'), 'progress label').toBe(
      t.player('progress.label'),
    );
    expect(buttons, 'page buttons').toEqual(
      expect.arrayContaining([...(page > 0 ? [t.player('nav.previous')] : []), t.player('nav.next')]),
    );
    // A page with nothing to answer (flash cards, text) shows no progress: it is read by its number only, never as
    // answered before the student has done anything.
    const items = [...root.querySelectorAll('nav .segment .astl-vh')].map(text);
    expect(items, 'segment names').toEqual(
      model.pages.map((p, n) =>
        p.components.some((c) => c.slots.length > 0)
          ? t.player('progress.item', { n: n + 1, state: 'none' })
          : t.player('page.heading', { n: n + 1 }),
      ),
    );
  }

  const pageElement = pageElements(mounted)[page] as HTMLElement;
  const heading = pageElement.querySelector<HTMLElement>(':scope > .astl-page-heading');
  const label = model.pages[page]?.label ?? null;
  if (model.pages.length === 1 && label === null) {
    // A single page without a label: no generated "Page 1" heading on top of the content's own headings.
    expect(heading, 'no generated heading on a single unlabelled page').toBeNull();
  } else if (heading !== null) {
    // A generated "Page n" is for assistive technology and the focus after a page change: visually hidden, rendered
    // all the same (not display: none), so it stays a heading in the accessibility tree. An authored label shows.
    expect(visible(heading), 'page heading rendered').toBe(true);
    expect(heading.getBoundingClientRect().width > 1, 'page heading on show').toBe(label !== null);
    expect(text(heading), 'page heading').toBe(label ?? t.player('page.heading', { n: page + 1 }));
    expect(languageOfText(heading), 'page heading language').toBe(
      label === null ? locale : model.metadata.lang,
    );
  } else {
    expect(heading, 'page heading').not.toBeNull();
  }

  for (const component of model.pages[page]?.components ?? []) {
    const element = mounted.elements.get(component.id) as PlayerElement;
    const at = `<${component.tag}#${component.id}>`;
    for (const [what, actual, wanted] of component.driver.texts(element, component, t.of(component), locale))
      expect(actual, `${at} ${what}`).toEqual(wanted);
  }
}

/**
 * The content keeps its language and direction: the document, inline `lang` spans, content controls. A row of help, and
 * a question's hint with it (its box, a field's "?" after it), is UI text in the UI language (`locale`); its hints and
 * feedback carry their element's language when they show. So are the words a diagram's node says after its own (how it
 * hangs on the others), a chart's summary and the button that shows its table.
 */
export function expectContentLanguage(mounted: Mounted, locale: string): void {
  const { model, root } = mounted;
  const doc = root.querySelector('.canvas > astl-doc') as HTMLElement;
  expect([doc.lang, doc.dir], 'astl-doc lang and dir').toEqual([model.metadata.lang, model.metadata.dir]);
  for (const row of doc.querySelectorAll<HTMLElement>('.astl-help, .astl-help-top, .astl-help-mark'))
    expect(row.lang, 'help row lang').toBe(locale);
  for (const said of doc.querySelectorAll<HTMLElement>('.astl-diagram-said'))
    expect(said.lang, 'diagram words lang').toBe(locale);
  for (const words of doc.querySelectorAll<HTMLElement>('.astl-chart-summary, .astl-chart-toggle'))
    expect(words.lang, 'chart words lang').toBe(locale);
  const template = document.createElement('template');
  template.innerHTML = model.view;
  const tagged = (scope: ParentNode) =>
    [...scope.querySelectorAll('[lang], [dir]')]
      .filter(
        (el) =>
          el.localName !== 'astl-doc' &&
          !el.classList.contains('astl-page-heading') &&
          !el.classList.contains('astl-diagram-said') &&
          !el.classList.contains('astl-chart-summary') &&
          !el.classList.contains('astl-chart-toggle') &&
          !el.closest('.astl-help, .astl-help-top, .astl-help-mark'),
      )
      .map((el) => `${el.localName}[lang=${el.getAttribute('lang')}][dir=${el.getAttribute('dir')}]`);
  expect(tagged(doc), 'inline lang and dir').toEqual(tagged(template.content));
  for (const component of model.components) {
    const element = mounted.elements.get(component.id) as PlayerElement;
    const lang = element.closest('[lang]')?.getAttribute('lang');
    for (const control of component.driver.contentControls?.(element) ?? []) {
      expect((control as HTMLElement | null)?.lang, `<${component.tag}#${component.id}> control lang`).toBe(
        lang,
      );
    }
  }
}

/**
 * Layout of what is visible: nothing wider than the player or the canvas, no clipped text, 44px targets (24px
 * text entry), verdict-only border styles, readable text, radios and checkboxes at the inline start, parts apart,
 * and each type's own checks.
 */
export function expectLayout(mounted: Mounted, where: string): void {
  const { root, host, model } = mounted;
  const rootBox = root.querySelector('.root') as HTMLElement;
  const canvas = root.querySelector('.canvas') as HTMLElement;
  for (const [name, box] of [
    ['host', host],
    ['player', rootBox],
    ['canvas', canvas],
  ] as const) {
    expect(box.scrollWidth, `${where}: ${name} horizontal overflow`).toBeLessThanOrEqual(box.clientWidth);
  }
  const outer = rootBox.getBoundingClientRect();
  const inner = canvas.getBoundingClientRect();
  for (const el of deepElements(rootBox)) {
    if (!visible(el) || hidden(el)) continue;
    const box = el.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) continue;
    // A popover in the top layer (a formula field's panel) is drawn over the page: it stays in the window, not in a box.
    const bounds =
      el.closest(':popover-open') !== null
        ? { left: 0, right: document.documentElement.clientWidth }
        : canvas.contains(el) || el.getRootNode() !== root
          ? inner
          : outer;
    const name = `${where}: <${el.localName} class="${el.getAttribute('class') ?? ''}"> ${text(el).slice(0, 30)}`;
    expect(
      scrolled(el) || (box.left >= bounds.left - 0.5 && box.right <= bounds.right + 0.5),
      `${name} inside its box (${Math.round(box.left)}..${Math.round(box.right)} in ${Math.round(bounds.left)}..${Math.round(bounds.right)})`,
    ).toBe(true);
    const style = getComputedStyle(el);
    if (style.display === 'inline' || el.localName === 'input' || el.localName === 'svg') continue;
    const hasText = [...el.childNodes].some(
      (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim(),
    );
    if (!hasText && !['label', 'button', 'legend'].includes(el.localName)) continue;
    expect(el.scrollWidth, `${name} text clipped horizontally`).toBeLessThanOrEqual(el.clientWidth + 1);
    if (style.overflowY !== 'visible')
      expect(el.scrollHeight, `${name} text clipped vertically`).toBeLessThanOrEqual(el.clientHeight + 1);
  }
  const roots = [root, ...[...mounted.elements.values()].map((el) => el.shadowRoot as ShadowRoot)];
  for (const shadow of roots) {
    expectTargetSizes(shadow, where);
    expectVerdictBordersOnly(shadow, where);
    expectReadableText(shadow, where);
    expectVisibleRules(shadow, where);
  }
  for (const component of model.components) {
    const element = mounted.elements.get(component.id) as PlayerElement;
    const shadow = element.shadowRoot as ShadowRoot;
    const at = `${where}: <${component.tag}#${component.id}>`;
    expectNoOverlap(component.driver.overlap(shadow), at);
    expectControlsAtInlineStart(shadow, model.metadata.dir, at);
    for (const [what, actual, wanted] of component.driver.layout?.(
      element,
      mounted.atRest.get(component.id),
    ) ?? [])
      expect(actual, `${at} ${what}`).toEqual(wanted);
  }
}

const overlap = (a: DOMRect, b: DOMRect) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/**
 * The parts of one component never cover each other: in each set (its driver's `overlap`), no two visible parts
 * overlap by more than a pixel (visually hidden parts left out).
 */
export function expectNoOverlap(sets: readonly PartSet[], where: string): void {
  for (const set of sets) {
    const rects = set.map(([name, el]): [string, DOMRect[]] => [
      name,
      visible(el) && !hidden(el) ? [...el.getClientRects()] : [],
    ]);
    for (const [i, [nameA, rectsA]] of rects.entries()) {
      for (const [nameB, rectsB] of rects.slice(i + 1)) {
        const area = Math.max(0, ...rectsA.flatMap((a) => rectsB.map((b) => overlap(a, b))));
        expect(area, `${where}: ${nameA} overlaps ${nameB}`).toBeLessThanOrEqual(1);
      }
    }
  }
}

/**
 * Tabs from the start button through every page and checks the walk: it visits the expected stops in DOM order
 * (page segments, controls, enabled footer buttons) and every stop shows a focus ring of at least 2px that leaves the
 * text after its component readable.
 */
export async function expectFocusWalk(mounted: Mounted): Promise<void> {
  const pages = mounted.model.pages.length;
  for (let page = 0; page < pages; page++) {
    if (page !== mounted.player.page) {
      mounted.player.goTo(page);
      await settle(mounted);
    }
    const stops = tabStops(mounted);
    // A stop listed twice in a row is a Tab that keeps the focus there (a crossword's next clue on the same square;
    // the browser's own media controls, stops inside the media element that no focus event tells apart).
    const moves = stops.filter((el, i) => el !== stops[i - 1]);
    const expected = [...moves.map((el) => stopName(mounted, el)), 'end'];
    const recorder = recordFocus(mounted);
    mounted.start.focus();
    await press(tabs(stops.length + 1));
    recorder.stop();
    const records = recorder.records.filter((r) => r.name !== 'start');
    expect(
      records.map((r) => r.name),
      `page ${page + 1}: Tab order`,
    ).toEqual(expected);
    for (const record of records.slice(0, -1)) {
      expect(record.ring, `page ${page + 1}: focus ring on ${record.name}`).toBeGreaterThanOrEqual(2);
      expect(record.covers, `page ${page + 1}: focus ring on ${record.name} over the text after it`).toBe(
        false,
      );
    }
  }
  if (mounted.player.page !== 0) {
    mounted.player.goTo(0);
    await settle(mounted);
  }
}
