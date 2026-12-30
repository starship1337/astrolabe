/**
 * Render invariants of a mounted fixture: upgrade, slot order, visible and unclipped texts, no horizontal overflow,
 * target sizes, keyboard focus rings, content `lang`/`dir`, chrome strings in the UI locale. What one component type
 * adds (its texts, content controls, parts, layout checks) comes from its driver (testing/driver.ts). Test-only.
 */
import { directionOf, type Translate } from '@astl/core';
import { expect } from 'vitest';
import referenceEn from '../../../../player/src/messages/reference/en.json' with { type: 'json' };
import referencePl from '../../../../player/src/messages/reference/pl.json' with { type: 'json' };
import {
  deepActiveElement,
  expectControlsAtInlineStart,
  expectNoSeriousViolations,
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

/** The player's own rows among the content: help, what to compare an open answer with, and a teacher's points. */
const ROWS = '.astl-help, .astl-help-top, .astl-help-mark, .astl-rubric, .astl-teacher-points';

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
 * The content keeps its language and direction: the document, inline `lang` spans, content controls. A row of help or of
 * a rubric, and a question's hint with it (its box, a field's "?" after it), is UI text in the UI language (`locale`);
 * its hints, feedback, criteria and model answer carry their element's language when they show. So are the words a
 * diagram's node says after its own (how it hangs on the others), a chart's summary and the button that shows its table,
 * a step's number in words, and "says:" after who speaks in a bubble. The heading of what to get ready for steps and
 * the label of a margin note are in the language of the content.
 */
export function expectContentLanguage(mounted: Mounted, locale: string): void {
  const { model, root } = mounted;
  const doc = root.querySelector('.root > .canvas > astl-doc') as HTMLElement;
  expect([doc.lang, doc.dir], 'astl-doc lang and dir').toEqual([model.metadata.lang, model.metadata.dir]);
  for (const row of doc.querySelectorAll<HTMLElement>(ROWS)) expect(row.lang, 'row lang').toBe(locale);
  for (const said of doc.querySelectorAll<HTMLElement>('.astl-diagram-said'))
    expect(said.lang, 'diagram words lang').toBe(locale);
  for (const words of doc.querySelectorAll<HTMLElement>('.astl-chart-summary, .astl-chart-toggle'))
    expect(words.lang, 'chart words lang').toBe(locale);
  for (const said of doc.querySelectorAll<HTMLElement>('astl-step > .astl-vh'))
    expect(said.lang, 'step number lang').toBe(locale);
  for (const says of doc.querySelectorAll<HTMLElement>('.astl-bubble-who > .astl-vh'))
    expect(says.lang, 'speech bubble lang').toBe(locale);
  for (const head of doc.querySelectorAll<HTMLElement>('.astl-materials-head'))
    expect(head.lang, 'materials heading lang').toBe(model.metadata.lang);
  for (const label of doc.querySelectorAll<HTMLElement>('.astl-note-label'))
    expect(label.lang, 'margin note label lang').toBe(model.metadata.lang);
  const template = document.createElement('template');
  template.innerHTML = model.view;
  // Off the card in the player too: see `expectReference`.
  for (const sheet of template.content.querySelectorAll('astl-reference')) sheet.remove();
  const tagged = (scope: ParentNode) =>
    [...scope.querySelectorAll('[lang], [dir]')]
      .filter(
        (el) =>
          el.localName !== 'astl-doc' &&
          !el.classList.contains('astl-page-heading') &&
          !el.classList.contains('astl-diagram-said') &&
          !el.classList.contains('astl-chart-summary') &&
          !el.classList.contains('astl-chart-toggle') &&
          !el.classList.contains('astl-materials-head') &&
          !el.classList.contains('astl-note-label') &&
          !el.matches('astl-step > .astl-vh, .astl-bubble-who > .astl-vh') &&
          !el.closest(ROWS),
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
 * text entry), verdict-only border styles, readable text (in the model answers too), radios and checkboxes at the
 * inline start, parts apart, and each type's own checks.
 */
export function expectLayout(mounted: Mounted, where: string): void {
  const { root, host, model } = mounted;
  const rootBox = root.querySelector('.root') as HTMLElement;
  const canvas = root.querySelector('.root > .canvas') as HTMLElement;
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
    // A popover or a dialog in the top layer (a formula field's panel, the drawer of the reference sheets) is drawn over
    // the page: it stays in the window, not in a box.
    const bounds =
      el.closest(':popover-open, dialog[open]') !== null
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
    // A picture's words (a chart's, a figure's, those under the notes of music) have no box of their own to be cut by.
    if (style.display === 'inline' || el.localName === 'input' || el instanceof SVGElement) continue;
    const hasText = [...el.childNodes].some(
      (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim(),
    );
    if (!hasText && !['label', 'button', 'legend'].includes(el.localName)) continue;
    // A speech bubble's tail reaches out of the box of its words, to who speaks at the end of the row: it is no text.
    const tail = el.matches('.astl-bubble-words')
      ? Math.max(0, -parseFloat(getComputedStyle(el, '::after').insetInlineEnd))
      : 0;
    expect(el.scrollWidth - tail, `${name} text clipped horizontally`).toBeLessThanOrEqual(
      el.clientWidth + 1,
    );
    if (style.overflowY !== 'visible')
      expect(el.scrollHeight, `${name} text clipped vertically`).toBeLessThanOrEqual(el.clientHeight + 1);
  }
  const models = root.querySelectorAll('.astl-rubric [part="model-answer"]');
  const roots = [root, ...[...mounted.elements.values(), ...models].map((el) => el.shadowRoot as ShadowRoot)];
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
 * Opens each reference sheet of the view from the button over the card, as a student does at any moment: its name and
 * its content on show, in their language and direction, what it holds at work, nothing wider than the drawer, readable,
 * and axe. The page under it stays, and the focus is back on the button at the end.
 */
export async function expectReference(mounted: Mounted, locale: string, where: string): Promise<void> {
  const { model, root, player } = mounted;
  const template = document.createElement('template');
  template.innerHTML = model.view;
  const wanted = [...template.content.querySelectorAll<HTMLElement>('astl-reference')];
  const button = root.querySelector<HTMLButtonElement>('.reference-button');
  expect(
    wanted.map(({ id }) => id),
    'sheets of the view',
  ).toEqual((model.metadata.references ?? []).map(({ id }) => id));
  expect(button === null, 'the button of the sheets').toBe(wanted.length === 0);
  if (button === null) return;
  expect(text(button), 'its name').toBe((locale === 'pl' ? referencePl : referenceEn)['reference.title']);
  const page = player.page;
  const drawer = root.querySelector('dialog.contents-drawer') as HTMLDialogElement;
  /** At rest: the drawer slides in. */
  const shown = async () => {
    await settle(mounted);
    await Promise.all(drawer.getAnimations().map((animation) => animation.finished));
  };
  for (const [index, source] of wanted.entries()) {
    const at = `${where}, sheet ${index + 1}`;
    button.click();
    await shown();
    expect(drawer.matches(':modal'), `${at}: the drawer is open`).toBe(true);
    // The drawer keeps the sheet it showed: back to the list, whose rows are in the view's order.
    if (wanted.length > 1) {
      drawer.querySelector<HTMLButtonElement>('.reference-back')?.click();
      await shown();
      const rows = [...drawer.querySelectorAll<HTMLButtonElement>('.reference-item')];
      expect(rows.map(text), `${at}: list`).toEqual(wanted.map((el) => el.getAttribute('label')));
      expectLayout(mounted, `${at}: list`);
      rows[index]?.click();
      await shown();
    }
    const open = [...drawer.querySelectorAll<HTMLElement>('astl-reference')].filter(visible);
    expect(
      open.map(({ id }) => id),
      `${at}: open`,
    ).toEqual([source.id]);
    const sheet = open[0] as HTMLElement;
    for (const el of [sheet, drawer.querySelector('.reference-title') as HTMLElement])
      expect(
        [el.closest('[lang]')?.getAttribute('lang'), getComputedStyle(el).direction],
        `${at}: language`,
      ).toEqual([source.lang || model.metadata.lang, source.dir || model.metadata.dir]);
    expect(text(drawer.querySelector('.reference-title')), `${at}: name`).toBe(source.getAttribute('label'));
    expect(deepActiveElement()?.className, `${at}: focus on its name`).toBe('reference-title');
    expect(sheet.querySelectorAll('.astl-notice'), `${at}: unsupported notices`).toHaveLength(0);
    for (const { manifest, element } of registrations)
      for (const el of sheet.querySelectorAll(manifest.tag))
        expect(
          el instanceof element && el.shadowRoot?.childElementCount,
          `${at}: <${manifest.tag}>`,
        ).toBeGreaterThan(0);
    expectLayout(mounted, at);
    await expectNoSeriousViolations(mounted.host);
    drawer.querySelector<HTMLButtonElement>('.contents-close')?.click();
    await settle(mounted);
    expect([drawer.open, deepActiveElement() === button, player.page], `${at}: closed`).toEqual([
      false,
      true,
      page,
    ]);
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
