/**
 * Render invariants of a mounted fixture: upgrade, slot order, visible and unclipped texts, no horizontal overflow,
 * target sizes, keyboard focus rings, content `lang`/`dir`, chrome strings in the UI locale. Test-only.
 */
import { directionOf, type Translate } from '@astrolabe/core';
import { expect } from 'vitest';
import {
  expectControlsAtInlineStart,
  expectReadableText,
  expectTargetSizes,
  expectVerdictBordersOnly,
  uiTranslator,
} from '../../../../player/src/testing/index.js';
import type { ComponentModel } from '../../testing/models.js';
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

/** Chrome strings, labels, prompts, options and page headings of the current page, in the right locale. */
export function expectTexts(mounted: Mounted, t: Translators, locale: string): void {
  const { model, root, player } = mounted;
  const page = player.page;
  const rootBox = root.querySelector('.root') as HTMLElement;
  expect([rootBox.lang, rootBox.dir], 'chrome lang and dir').toEqual([locale, directionOf(locale)]);

  const buttons = [...root.querySelectorAll<HTMLButtonElement>('.footer button')].map(text);
  if (mounted.player.policy.mode === 'practice')
    expect(buttons, 'footer').toContain(t.player('action.check'));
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
    const items = [...root.querySelectorAll('nav .segment .astl-vh')].map(text);
    expect(items, 'segment names').toEqual(
      model.pages.map((_, n) => t.player('progress.item', { n: n + 1, state: 'none' })),
    );
  }

  const pageElement = pageElements(mounted)[page] as HTMLElement;
  const heading = pageElement.querySelector<HTMLElement>(':scope > .astl-page-heading');
  const label = model.pages[page]?.label ?? null;
  if (model.pages.length === 1 && label === null) {
    // A single page without a label: no generated "Page 1" heading on top of the content's own headings.
    expect(heading, 'no generated heading on a single unlabelled page').toBeNull();
  } else if (heading !== null) {
    expect(visible(heading), 'page heading visible').toBe(true);
    expect(text(heading), 'page heading').toBe(label ?? t.player('page.heading', { n: page + 1 }));
    expect(languageOfText(heading), 'page heading language').toBe(
      label === null ? locale : model.metadata.lang,
    );
  } else {
    expect(heading, 'page heading').not.toBeNull();
  }

  for (const component of model.pages[page]?.components ?? []) {
    const element = mounted.elements.get(component.id) as HTMLElement;
    const shadow = element.shadowRoot as ShadowRoot;
    const at = `<${component.tag}#${component.id}>`;
    const it = t.of(component);
    if (component.kind === 'gap') {
      expect(shadow.querySelector('input')?.getAttribute('aria-label'), `${at} label`).toBe(
        it('ui.label', { n: component.number }),
      );
      continue;
    }
    if (component.kind === 'select') {
      const control = shadow.querySelector('[part~="control"]');
      expect(control?.getAttribute('aria-label'), `${at} label`).toBe(
        it('ui.label', { n: component.number }),
      );
      // A dropdown's placeholder is UI text inside the content: in the UI locale, and saying so.
      const placeholder = control?.querySelector('option[value=""]');
      if (placeholder) {
        expect([text(placeholder), placeholder.getAttribute('lang')], `${at} placeholder`).toEqual([
          it('ui.choose'),
          locale,
        ]);
      }
      continue;
    }
    if (component.kind === 'categorise') {
      const hint = shadow.querySelector('.hint');
      expect(visible(hint) && text(hint), `${at} hint`).toBe(it('ui.hint'));
      expect(text(shadow.querySelector('[part~="unsorted"] > .label')), `${at} unsorted area`).toBe(
        it('ui.unsorted'),
      );
      const prompt = element.querySelector(':scope > astl-prompt');
      if (prompt !== null && text(prompt) !== '') expect(visible(prompt), `${at} prompt visible`).toBe(true);
      for (const child of element.querySelectorAll(':scope > astl-category, :scope > astl-card')) {
        expect(visible(child) && text(child) !== '', `${at} ${child.localName} ${child.id} visible`).toBe(
          true,
        );
      }
      continue;
    }
    const hint = shadow.querySelector('.hint');
    expect(visible(hint) && text(hint), `${at} hint`).toBe(
      component.kind === 'true-false'
        ? it('ui.hint', { count: component.slots.length })
        : component.kind === 'order'
          ? it('ui.hint', { count: component.options.length })
          : it(component.kind === 'multiple' ? 'ui.multiple' : 'ui.single'),
    );
    const prompt = element.querySelector(':scope > astl-prompt');
    if (prompt !== null) expect(visible(prompt) && text(prompt) !== '', `${at} prompt visible`).toBe(true);
    for (const option of element.querySelectorAll(
      ':scope > astl-option, :scope > astl-statement, :scope > astl-item',
    )) {
      expect(visible(option) && text(option) !== '', `${at} ${option.localName} ${option.id} visible`).toBe(
        true,
      );
    }
    if (component.kind === 'true-false') {
      // Every statement offers "True" then "False", in the UI locale (aria-hidden width keepers left out).
      const read = (el: Element) => {
        const copy = el.cloneNode(true) as Element;
        for (const node of copy.querySelectorAll('[aria-hidden="true"]')) node.remove();
        return text(copy);
      };
      const labels = [...shadow.querySelectorAll('[part~="option"]')].map(read);
      const pair = component.options.map((value) => it(`ui.${value}`));
      expect(labels, `${at} labels`).toEqual(component.slots.flatMap(() => pair));
    }
  }
}

/** The content keeps its language and direction: the document, inline `lang` spans, gap inputs, select controls. */
export function expectContentLanguage(mounted: Mounted): void {
  const { model, root } = mounted;
  const doc = root.querySelector('.canvas > astl-doc') as HTMLElement;
  expect([doc.lang, doc.dir], 'astl-doc lang and dir').toEqual([model.metadata.lang, model.metadata.dir]);
  const template = document.createElement('template');
  template.innerHTML = model.view;
  const tagged = (scope: ParentNode) =>
    [...scope.querySelectorAll('[lang], [dir]')]
      .filter((el) => el.localName !== 'astl-doc' && !el.classList.contains('astl-page-heading'))
      .map((el) => `${el.localName}[lang=${el.getAttribute('lang')}][dir=${el.getAttribute('dir')}]`);
  expect(tagged(doc), 'inline lang and dir').toEqual(tagged(template.content));
  for (const component of model.components.filter((i) => i.kind === 'gap')) {
    const element = mounted.elements.get(component.id) as HTMLElement;
    const lang = element.closest('[lang]')?.getAttribute('lang');
    expect(
      element.shadowRoot?.querySelector<HTMLElement>('[part~="input"]')?.lang,
      `gap ${component.id} input lang`,
    ).toBe(lang);
  }
  for (const component of model.components.filter((i) => i.kind === 'select')) {
    const element = mounted.elements.get(component.id) as HTMLElement;
    expect(
      element.shadowRoot?.querySelector<HTMLElement>('[part~="control"]')?.lang,
      `select ${component.id} control lang`,
    ).toBe(element.closest('[lang]')?.getAttribute('lang'));
  }
}

/**
 * Layout of what is visible: nothing wider than the player or the canvas, no clipped text, 44px targets (24px
 * text entry), verdict-only border styles, readable text, radios and checkboxes at the inline start.
 */
export function expectLayout(
  mounted: Mounted,
  where: string,
  options: { readonly restWidths?: boolean } = {},
): void {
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
    const bounds = canvas.contains(el) || el.getRootNode() !== root ? inner : outer;
    const name = `${where}: <${el.localName} class="${el.getAttribute('class') ?? ''}"> ${text(el).slice(0, 30)}`;
    expect(
      box.left >= bounds.left - 0.5 && box.right <= bounds.right + 0.5,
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
  }
  for (const component of model.components) {
    const shadow = mounted.elements.get(component.id)?.shadowRoot as ShadowRoot;
    expectNoOverlap(shadow, component, `${where}: <${component.tag}#${component.id}>`);
    if (component.kind === 'gap' && options.restWidths !== false)
      expectRestWidth(mounted, component, shadow, where);
    if (component.kind !== 'gap')
      expectControlsAtInlineStart(shadow, model.metadata.dir, `${where}: ${component.id}`);
  }
}

/**
 * A gap never gets narrower than at rest, except by the room its verdict icon takes on the same line: answers,
 * verdicts and solutions may widen it or wrap, but must not squeeze the input (an empty gap must stay typeable).
 */
function expectRestWidth(
  mounted: Mounted,
  component: ComponentModel,
  shadow: ShadowRoot,
  where: string,
): void {
  const rest = mounted.restWidths.get(component.id);
  const input = shadow.querySelector('[part~="input"]');
  if (rest === undefined || rest === 0 || !visible(input)) return;
  const icon = shadow.querySelector('.astl-verdict');
  const gap = Number.parseFloat(getComputedStyle(shadow.querySelector('.gap') as Element).columnGap) || 0;
  const room = visible(icon) ? icon.getBoundingClientRect().width + gap : 0;
  expect(
    input.getBoundingClientRect().width,
    `${where}: <astl-gap#${component.id}> input width (${Math.round(rest)}px at rest)`,
  ).toBeGreaterThanOrEqual(rest - room - 1);
}

const overlap = (a: DOMRect, b: DOMRect) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/**
 * The parts of one component never cover each other: a gap's input (a select's control), verdict icon and solution;
 * an option's control, text, solution mark and verdict icon; a choice's question, options and group verdict; a
 * statement's text, its two options and its verdict and solution line; an order's question, items, group verdict and
 * solution, and each item's number, grip, text and verdict icon; a categorise's task, zones and group verdict, and
 * each card's text, verdict icon and solution mark.
 */
export function expectNoOverlap(shadow: ShadowRoot, component: ComponentModel, where: string): void {
  const part = (name: string, el: Element | null): [string, DOMRect[]] => [
    name,
    visible(el) && !hidden(el) ? [...el.getClientRects()] : [],
  ];
  if (component.kind === 'true-false') {
    const sets = [
      [
        part('question', shadow.querySelector('legend')),
        part('statements', shadow.querySelector('.statements')),
        part('group verdict', shadow.querySelector('.group-verdict')),
      ],
      ...[...shadow.querySelectorAll('[part~="statement"]')].map((row, index) => {
        const [yes, no] = [...row.querySelectorAll('[part~="option"]')];
        return [
          part(`statement ${index + 1} text`, row.querySelector('.text')),
          part(`statement ${index + 1} first option`, yes ?? null),
          part(`statement ${index + 1} second option`, no ?? null),
          part(`statement ${index + 1} verdict`, row.querySelector('.astl-verdict')),
          part(`statement ${index + 1} solution`, row.querySelector('[part~="solution"]')),
        ];
      }),
    ];
    for (const set of sets) expectApart(set, where);
    return;
  }
  if (component.kind === 'categorise') {
    const sets = [
      [
        part('task', shadow.querySelector('legend')),
        ...[...shadow.querySelectorAll('.zone')].map((zone, i) => part(`zone ${i + 1}`, zone)),
        part('group verdict', shadow.querySelector('.group-verdict')),
      ],
      ...[...shadow.querySelectorAll('[part~="card"]')].map((card, index) => [
        part(`card ${index + 1} text`, card.querySelector('.text')),
        part(`card ${index + 1} verdict icon`, card.querySelector('.astl-verdict .astl-verdict-icon')),
        part(`card ${index + 1} mark`, card.querySelector('.mark')),
      ]),
    ];
    for (const set of sets) expectApart(set, where);
    return;
  }
  if (component.kind === 'order') {
    const sets = [
      [
        part('question', shadow.querySelector('legend')),
        part('items', shadow.querySelector('.items')),
        part('group verdict', shadow.querySelector('.group-verdict')),
        part('solution', shadow.querySelector('[part~="solution"]')),
      ],
      ...[...shadow.querySelectorAll('.items > [part~="item"]')].map((row, index) => [
        part(`item ${index + 1} number`, row.querySelector('.number')),
        part(`item ${index + 1} grip`, row.querySelector('.grip')),
        part(`item ${index + 1} text`, row.querySelector('.text')),
        part(`item ${index + 1} verdict icon`, row.querySelector('.astl-verdict .astl-verdict-icon')),
      ]),
    ];
    for (const set of sets) expectApart(set, where);
    return;
  }
  const sets: [string, DOMRect[]][][] =
    component.kind === 'gap' || component.kind === 'select'
      ? [
          [
            part('input', shadow.querySelector('[part~="input"], [part~="control"]')),
            part('verdict icon', shadow.querySelector('.astl-verdict .astl-verdict-icon')),
            part('solution', shadow.querySelector('[part~="solution"]')),
          ],
        ]
      : [
          [
            part('question', shadow.querySelector('legend')),
            part('options', shadow.querySelector('.options')),
            part('group verdict', shadow.querySelector('.group-verdict')),
          ],
          ...[...shadow.querySelectorAll('[part~="option"]')].map((row, index) => [
            part(`option ${index + 1} control`, row.querySelector('input')),
            part(`option ${index + 1} text`, row.querySelector('.text')),
            part(`option ${index + 1} mark`, row.querySelector('.mark')),
            part(`option ${index + 1} verdict icon`, row.querySelector('.astl-verdict .astl-verdict-icon')),
          ]),
        ];
  for (const set of sets) expectApart(set, where);
}

/** No two named parts of a set cover each other by more than a pixel. */
function expectApart(set: readonly [string, DOMRect[]][], where: string): void {
  for (const [i, [nameA, rectsA]] of set.entries()) {
    for (const [nameB, rectsB] of set.slice(i + 1)) {
      const area = Math.max(0, ...rectsA.flatMap((a) => rectsB.map((b) => overlap(a, b))));
      expect(area, `${where}: ${nameA} overlaps ${nameB}`).toBeLessThanOrEqual(1);
    }
  }
}

/**
 * Tabs from the start button through every page and checks the walk: it visits the expected stops in DOM order
 * (page segments, controls, enabled footer buttons) and every stop shows a focus ring of at least 2px.
 */
export async function expectFocusWalk(mounted: Mounted): Promise<void> {
  const pages = mounted.model.pages.length;
  for (let page = 0; page < pages; page++) {
    if (page !== mounted.player.page) {
      mounted.player.goTo(page);
      await settle(mounted);
    }
    const expected = [...tabStops(mounted).map((el) => stopName(mounted, el)), 'end'];
    const recorder = recordFocus(mounted);
    mounted.start.focus();
    await press(tabs(expected.length));
    recorder.stop();
    const records = recorder.records.filter((r) => r.name !== 'start');
    expect(
      records.map((r) => r.name),
      `page ${page + 1}: Tab order`,
    ).toEqual(expected);
    for (const record of records.slice(0, -1)) {
      expect(record.ring, `page ${page + 1}: focus ring on ${record.name}`).toBeGreaterThanOrEqual(2);
    }
  }
  if (mounted.player.page !== 0) {
    mounted.player.goTo(0);
    await settle(mounted);
  }
}
