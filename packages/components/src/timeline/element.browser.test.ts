/**
 * `<astl-timeline>` in a real browser, for what the fixture matrix does not see: picking with the keyboard, units and
 * unknown answers, which labels stand at a width (both ends kept), fields a floor higher where they would meet, years
 * before the common era, stacked fractions, the unit, names of stretches kept inside the axis' box and apart, and the
 * hatching of stretches in high contrast. The brief's Gherkin scenarios are marked.
 */
import { type Answers, type ChangeDetail, PlayerEvent } from '@astl/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { elementContext, installTokens } from '../../../player/src/testing/index.js';
import { press } from '../matrix/testing/keyboard.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';
import { TimelineElement, timelineElement } from './element.js';
import { timelineManifest } from './manifest.js';

const models = (await fixtureModels()).filter((m) =>
  m.components.some((c) => c.tag === timelineManifest.tag),
);
const byName = (name: string) => models.find((m) => m.name === name) as FixtureModel;

beforeAll(async () => {
  if (!customElements.get(timelineManifest.tag)) customElements.define(timelineManifest.tag, TimelineElement);
  await page.viewport(1100, 1400);
});

afterEach(() => {
  document.body.replaceChildren();
});

interface Mounted {
  readonly element: TimelineElement;
  readonly root: ShadowRoot;
  readonly start: HTMLButtonElement;
  readonly changes: Answers[];
}

/** The fixture's timeline in a `width` px canvas (in a theme), after a button where keyboard walks start. */
async function mount(
  model: FixtureModel,
  options: { locale?: string; width?: number; theme?: string; source?: (view: string) => string } = {},
): Promise<Mounted> {
  installTokens();
  const template = document.createElement('template');
  template.innerHTML = options.source?.(model.view) ?? model.view;
  const source = template.content.querySelector(timelineManifest.tag) as Element;
  const element = document.importNode(source, true) as TimelineElement;
  customElements.upgrade(element);
  const context = { locale: options.locale ?? 'en', number: 0, seed: null };
  element.attach(elementContext([timelineElement], timelineManifest.tag, context, []));
  const changes: Answers[] = [];
  element.addEventListener(PlayerEvent.change, (e) =>
    changes.push((e as CustomEvent<ChangeDetail>).detail.answers),
  );
  const start = document.createElement('button');
  start.textContent = 'start';
  const container = document.createElement('div');
  container.className = 'astl-test-canvas astl-theme';
  container.dataset.theme = options.theme ?? 'light';
  container.lang = model.metadata.lang;
  container.style.inlineSize = `${options.width ?? 768}px`;
  container.append(element);
  document.body.append(start, container);
  await settled(element);
  return { element, root: element.shadowRoot as ShadowRoot, start, changes };
}

/** After the update and a frame, when the axis has fitted itself to its width. */
const settled = async (element: TimelineElement) => {
  await element.updateComplete;
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
};
const selects = (m: Mounted) => [...m.root.querySelectorAll('select')];
const shownLabels = (m: Mounted) =>
  [...m.root.querySelectorAll<HTMLElement>('.label:not([data-off])')].map((l) =>
    (l.textContent ?? '').replace(/\s+/g, ' ').trim(),
  );
const floors = (m: Mounted) =>
  [...m.root.querySelectorAll<HTMLElement>('.slot')].map((s) => s.style.getPropertyValue('--astl-tl-floor'));
const rect = (el: Element | null) => (el as Element).getBoundingClientRect();
const ids = (m: Mounted, tag: string) => [...m.element.querySelectorAll(`:scope > ${tag}`)].map((e) => e.id);

describe('picking and answers', () => {
  it('[student] picks an event by its letter in each field with the keyboard; the field reports it and counts as answered', async () => {
    const m = await mount(byName('timeline-piasts'), { locale: 'pl' });
    const [first, second] = selects(m);
    expect([first?.getAttribute('aria-label'), second?.getAttribute('aria-label')]).toEqual([
      'Pole przy 966',
      'Pole przy 972',
    ]);
    expect([...(first as HTMLSelectElement).options].map((o) => o.textContent)).toEqual([
      '-',
      'A',
      'B',
      'C',
      'D',
    ]);
    m.start.focus();
    await press(['Tab', { keys: 'B' }, 'Tab', { keys: 'D' }]);
    await settled(m.element);
    const [koronacja, chrzest, , cedynia] = ids(m, 'astl-timeline-event');
    const [y966, y972] = m.element.slotIds;
    expect(m.changes).toEqual([{ [y966 as string]: chrzest }, { [y972 as string]: cedynia }]);
    expect(m.element.units()).toEqual({ answered: 2, total: 4 });
    expect(koronacja).toBeTruthy();
    // The dash empties the field again.
    const field = second as HTMLSelectElement;
    field.value = '';
    field.dispatchEvent(new Event('change'));
    await settled(m.element);
    expect([m.element.units(), m.changes.at(-1)]).toEqual([
      { answered: 1, total: 4 },
      { [y972 as string]: '' },
    ]);
  });

  it('leaves a field empty for an answer that names no event, and never changes a locked field', async () => {
    const m = await mount(byName('timeline-piasts'));
    const [slot] = m.element.slotIds;
    const [event] = ids(m, 'astl-timeline-event');
    m.element.setAnswers({ [slot as string]: 'kaaaaaaaaaaaaaaaa' });
    expect(m.element.getAnswers()).toEqual({});
    m.element.setAnswers({ [slot as string]: event as string });
    m.element.disabled = true;
    await settled(m.element);
    selects(m)[0]?.focus();
    await press([{ keys: 'C' }]);
    await settled(m.element);
    expect([selects(m)[0]?.disabled, m.element.getAnswers(), m.changes]).toEqual([
      true,
      { [slot as string]: event },
      [],
    ]);
  });
});

describe('the axis at a width', () => {
  it('[student] labels every 20 years on a wide screen, and on a phone keeps only the ends rather than lose one', async () => {
    const wide = await mount(byName('timeline-piasts'));
    expect(shownLabels(wide)).toEqual(['950', '970', '990', '1010', '1030', '1050']);
    document.body.replaceChildren();
    const phone = await mount(byName('timeline-piasts'), { width: 280 });
    expect(shownLabels(phone)).toEqual(['950', '1050']);
    // A labelled tick is the longer one.
    const majors = [...phone.root.querySelectorAll<HTMLElement>('.tick[data-major]')].map((t) => t.dataset.k);
    expect(majors).toEqual(['0', '10']);
  });

  it('[student] puts a field a floor higher where it would meet the one before (966 and 972), its pointer reaching the axis', async () => {
    const m = await mount(byName('timeline-piasts'));
    expect(floors(m)).toEqual(['0', '1', '0', '0']);
    const [low, high] = [...m.root.querySelectorAll('.pick')].map(rect);
    expect((high as DOMRect).bottom).toBeLessThan((low as DOMRect).top);
    const line = rect(m.root.querySelector('.line'));
    for (const pointer of m.root.querySelectorAll('.pointer'))
      expect(Math.round(rect(pointer).bottom)).toBe(Math.round(line.top));
    // Wide enough, the two stand side by side.
    document.body.replaceChildren();
    const wide = await mount(byName('timeline-piasts'), { width: 2400 });
    expect(floors(wide)).toEqual(['0', '0', '0', '0']);
  });

  it('[student] reads years before the common era as BC and the others as AD, year 0 unlabelled, in the UI language', async () => {
    const en = await mount(byName('timeline-eras'));
    expect(shownLabels(en)).toEqual(['800 BC', '600 BC', '400 BC', '200 BC', 'AD 200', 'AD 400']);
    expect(selects(en).map((s) => s.getAttribute('aria-label'))).toEqual([
      'Field at 753 BC',
      'Field at 490 BC',
      'Field at 44 BC',
      'Field at AD 313',
    ]);
    document.body.replaceChildren();
    const pl = await mount(byName('timeline-eras'), { locale: 'pl' });
    expect(shownLabels(pl).slice(0, 1).concat(shownLabels(pl).slice(-1))).toEqual(['800 p.n.e.', '400 n.e.']);
    expect(pl.root.querySelector('.scroller > .astl-vh')?.textContent).toBe('Oś od 800 p.n.e. do 400 n.e.');
  });

  it('draws a fraction step as stacked fractions, names fields in fractions, and marks the unit from 0 to 1', async () => {
    const m = await mount(byName('timeline-fractions'), {
      source: (view) => view.replace('labels="4"', 'labels="1"'),
    });
    const quarter = [...m.root.querySelectorAll('.label')][1] as HTMLElement;
    expect([...quarter.querySelectorAll('.frac > span')].map((s) => s.textContent)).toEqual(['1', '4']);
    const [, , , , , , oneAndAHalf] = m.root.querySelectorAll('.label');
    expect((oneAndAHalf?.textContent ?? '').replace(/\s+/g, '')).toBe('112');
    expect(selects(m).map((s) => s.getAttribute('aria-label'))).toEqual([
      'Field at 1/4',
      'Field at 3/4',
      'Field at 1 1/2',
    ]);
    const ticks = [...m.root.querySelectorAll('.tick')].map(rect);
    const unit = rect(m.root.querySelector('.unit'));
    const middle = (r: DOMRect | undefined) => (r as DOMRect).x + (r as DOMRect).width / 2;
    expect([Math.round(unit.left), Math.round(unit.right)]).toEqual([
      Math.round(middle(ticks[0])),
      Math.round(middle(ticks[4])),
    ]);
    expect(rect(quarter).height).toBeLessThanOrEqual(rect(m.root.querySelector('.labels')).height);
  });

  it('[student] keeps the names of stretches inside the axis box on a phone, a line apart where they would meet', async () => {
    const m = await mount(byName('timeline-eras'), { width: 280 });
    const box = rect(m.root.querySelector('.scroller'));
    const [republic, empire] = [...m.root.querySelectorAll('.era')].map(rect);
    for (const name of [republic, empire] as DOMRect[]) {
      expect(name.left).toBeGreaterThanOrEqual(box.left - 0.5);
      expect(name.right).toBeLessThanOrEqual(box.right + 0.5);
    }
    const apart =
      (republic as DOMRect).right <= (empire as DOMRect).left ||
      (republic as DOMRect).bottom <= (empire as DOMRect).top;
    expect(apart).toBe(true);
  });

  it('hatches a stretch only where the theme carries non-colour cues (high contrast)', async () => {
    const hc = await mount(byName('timeline-eras'), { theme: 'hc' });
    expect(getComputedStyle(hc.root.querySelector('.span') as Element).backgroundSize).toMatch(/^6px 6px/);
    document.body.replaceChildren();
    const light = await mount(byName('timeline-eras'));
    expect(getComputedStyle(light.root.querySelector('.span') as Element).backgroundSize).toMatch(/^0px 0px/);
  });
});
