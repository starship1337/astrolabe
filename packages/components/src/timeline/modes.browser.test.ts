/**
 * `<astl-timeline>`'s markers, letters to read and cards to place in a real browser, for what the fixture matrix does
 * not see: a marker as a slider (the first move from above the axis, Page Up by a step, Home and End, Delete back),
 * a drag and a tap and a tap on the axis; a typed fraction; a card picked, aimed and put with the keyboard (announced),
 * taken off with Delete, put back with Escape, dragged onto the axis and back to its row; labels at chosen values;
 * what follows a finger at once. The brief's Gherkin scenarios are marked.
 */
import { type Answers, type ChangeDetail, PlayerEvent } from '@astl/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { elementContext, installTokens } from '../../../player/src/testing/index.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';
import { swipe } from '../testing/pointer.js';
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
  readonly announced: string[];
}

/** The fixture's timeline in a 768 px canvas, after a button where keyboard walks start. */
async function mount(model: FixtureModel, locale = 'en'): Promise<Mounted> {
  installTokens();
  const template = document.createElement('template');
  template.innerHTML = model.view;
  const source = template.content.querySelector(timelineManifest.tag) as Element;
  const element = document.importNode(source, true) as TimelineElement;
  customElements.upgrade(element);
  const announced: string[] = [];
  element.attach(
    elementContext([timelineElement], timelineManifest.tag, { locale, number: 0, seed: null }, announced),
  );
  const changes: Answers[] = [];
  element.addEventListener(PlayerEvent.change, (e) =>
    changes.push((e as CustomEvent<ChangeDetail>).detail.answers),
  );
  const start = document.createElement('button');
  start.textContent = 'start';
  const container = document.createElement('div');
  container.className = 'astl-test-canvas astl-theme';
  container.dataset.theme = 'light';
  container.lang = model.metadata.lang;
  container.style.inlineSize = '768px';
  container.append(element);
  document.body.append(start, container);
  await settled(element);
  return { element, root: element.shadowRoot as ShadowRoot, start, changes, announced };
}

const settled = async (element: TimelineElement) => {
  await element.updateComplete;
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
  await element.updateComplete;
};
const sliders = (m: Mounted) => [...m.root.querySelectorAll<HTMLElement>("[role='slider']")];
const cards = (m: Mounted) => [...m.root.querySelectorAll<HTMLButtonElement>('.card > button')];
const keys = async (m: Mounted, ...names: string[]) => {
  for (const name of names) await userEvent.keyboard(name);
  await settled(m.element);
};
/** The last answer each slot reported. */
const last = (m: Mounted) => Object.assign({}, ...m.changes) as Answers;

/** A point of the axis' band at a share of its width (0 its start, 1 its end), in the top page's coordinates. */
function along(m: Mounted, share: number): { x: number; y: number } {
  const frame = window.frameElement?.getBoundingClientRect() ?? { x: 0, y: 0 };
  const band = (m.root.querySelector('.band') as HTMLElement).getBoundingClientRect();
  return { x: band.left + band.width * share + frame.x, y: band.bottom - 20 + frame.y };
}
function centre(el: Element): { x: number; y: number } {
  const frame = window.frameElement?.getBoundingClientRect() ?? { x: 0, y: 0 };
  const r = el.getBoundingClientRect();
  return { x: r.x + r.width / 2 + frame.x, y: r.y + r.height / 2 + frame.y };
}
async function mouse(
  type: 'mouseMoved' | 'mousePressed' | 'mouseReleased',
  at: { x: number; y: number },
  held = false,
) {
  await cdp().send('Input.dispatchMouseEvent', {
    type,
    ...at,
    button: type === 'mouseMoved' && !held ? 'none' : 'left',
    buttons: held || type === 'mousePressed' ? 1 : 0,
    ...(type === 'mouseMoved' ? {} : { clickCount: 1 }),
  });
}
async function drag(m: Mounted, from: Element, to: { x: number; y: number }): Promise<void> {
  const start = centre(from);
  await mouse('mouseMoved', start);
  await mouse('mousePressed', start);
  for (const f of [0.25, 0.5, 0.75, 1])
    await mouse('mouseMoved', { x: start.x + (to.x - start.x) * f, y: start.y + (to.y - start.y) * f }, true);
  await mouse('mouseReleased', to);
  await settled(m.element);
}
async function tap(m: Mounted, at: { x: number; y: number }): Promise<void> {
  await mouse('mouseMoved', at);
  await mouse('mousePressed', at);
  await mouse('mouseReleased', at);
  await settled(m.element);
}

describe('markers', () => {
  it('[student] moves a marker to three quarters with the arrow keys: the first move puts it at the start, and it is said as the axis says it', async () => {
    const m = await mount(byName('timeline-marks'), 'pl');
    const [a] = sliders(m);
    const [mark] = m.element.slotIds;
    expect([
      a?.getAttribute('aria-label'),
      a?.getAttribute('aria-valuetext'),
      a?.hasAttribute('aria-valuenow'),
    ]).toEqual(['Znacznik A', 'nie ustawiono', false]);
    a?.focus();
    await keys(m, '{ArrowRight}');
    expect([sliders(m)[0]?.getAttribute('aria-valuetext'), last(m)[mark as string]]).toEqual(['0', '0']);
    // Focus stays on the marker as it leaves its row above the axis.
    expect(m.root.activeElement).toBe(sliders(m)[0]);
    await keys(m, '{ArrowRight}', '{ArrowUp}', '{ArrowRight}');
    expect([sliders(m)[0]?.getAttribute('aria-valuetext'), last(m)[mark as string]]).toEqual(['3/4', '0.75']);
    await keys(m, '{End}');
    expect(sliders(m)[0]?.getAttribute('aria-valuetext')).toBe('2');
    await keys(m, '{Home}', '{ArrowDown}');
    expect(sliders(m)[0]?.getAttribute('aria-valuetext')).toBe('0');
    await keys(m, '{Delete}');
    expect([
      sliders(m)[0]?.getAttribute('aria-valuetext'),
      last(m)[mark as string],
      m.element.units(),
    ]).toEqual(['nie ustawiono', '', { answered: 0, total: 2 }]);
  });

  it('[student] Page Up and Page Down move a marker by a step: ten years where it moves by the year', async () => {
    const m = await mount(byName('timeline-marks-years'));
    const [moon] = m.element.slotIds;
    sliders(m)[0]?.focus();
    await keys(m, '{Home}', '{PageUp}', '{PageUp}', '{ArrowRight}', '{PageDown}');
    expect([sliders(m)[0]?.getAttribute('aria-valuetext'), last(m)[moon as string]]).toEqual([
      '1961',
      '1961',
    ]);
  });

  it('[student] a drag puts a marker at the place under the pointer; a tap on a marker and one on the axis put it there', async () => {
    const m = await mount(byName('timeline-marks'));
    const [a, b] = m.element.slotIds;
    await drag(m, sliders(m)[1] as HTMLElement, along(m, 0.75));
    expect(last(m)[b as string]).toBe('1.5');
    const waiting = sliders(m)[0] as HTMLElement;
    await tap(m, centre(waiting));
    expect(m.root.querySelector('.pick[data-held]')).not.toBeNull();
    await tap(m, along(m, 0.125));
    expect([last(m)[a as string], m.element.units()]).toEqual(['0.25', { answered: 2, total: 2 }]);
  });
});

describe('under a finger', () => {
  it('[student, phone] a marker, and the letter of a placed card, follow it at once; once locked, the page scrolls from them', async () => {
    for (const { name, at, to, answer } of [
      { name: 'timeline-marks', at: "[role='slider']", to: 2, answer: '0.5' },
      { name: 'timeline-place', at: '.band [data-item]', to: 0, answer: '1950' },
    ]) {
      const m = await mount(byName(name));
      const [first] = m.element.slotIds as [string];
      if (name === 'timeline-place') m.element.setAnswers({ [first]: '1961' });
      await settled(m.element);
      const handle = m.root.querySelector(at) as Element;
      const tick = m.root.querySelector(`.tick[data-k="${to}"]`) as Element;
      expect(await swipe(handle, tick), name).toEqual([true, true]);
      await settled(m.element);
      expect(last(m)[first], name).toBe(answer);
      m.element.disabled = true;
      await settled(m.element);
      expect(getComputedStyle(m.root.querySelector(at) as Element).touchAction, name).toBe('auto');
      document.body.replaceChildren();
    }
  });
});

describe('letters to read', () => {
  it('[student] types a value at each letter, a fraction too, in a field named by the letter; labels stand at the chosen values only', async () => {
    const reading = await mount(byName('timeline-reading'), 'pl');
    expect(
      [...reading.root.querySelectorAll('.label:not([data-off])')].map((l) => l.textContent?.trim()),
    ).toEqual(['0', '5']);
    expect(
      [...reading.root.querySelectorAll<HTMLElement>('.tick[data-major]')].map((t) => t.dataset.k),
    ).toEqual(['0', '5']);
    const first = reading.root.querySelector('.values input') as HTMLInputElement;
    expect([first.getAttribute('aria-label'), first.inputMode]).toEqual([
      'Wartość przy literze A',
      'decimal',
    ]);
    document.body.replaceChildren();
    const halves = await mount(byName('timeline-reading-fractions'));
    const input = halves.root.querySelector('.values input') as HTMLInputElement;
    expect(input.inputMode).toBe('text');
    input.focus();
    await userEvent.keyboard('3/4');
    await settled(halves.element);
    const [a] = halves.element.slotIds;
    expect([last(halves)[a as string], halves.element.units()]).toEqual(['3/4', { answered: 1, total: 2 }]);
  });
});

describe('cards to place', () => {
  it('[student] places a card with the keyboard: Space picks it (announced), Home, Page Up and the arrows aim, Space puts it; Delete takes it off', async () => {
    const m = await mount(byName('timeline-place'), 'pl');
    const [moon] = m.element.slotIds;
    cards(m)[0]?.focus();
    await keys(m, ' ');
    expect(cards(m)[0]?.getAttribute('aria-pressed')).toBe('true');
    expect(m.announced.at(-1)).toContain('Podniesiono: A, Pierwsi ludzie na Księżycu');
    await keys(m, '{Home}', '{PageUp}', '{ArrowRight}');
    expect(m.root.querySelector('.ghost')).not.toBeNull();
    expect(m.announced.at(-1)).toBe('1961');
    await keys(m, ...Array.from({ length: 8 }, () => '{ArrowRight}'), ' ');
    expect(last(m)[moon as string]).toBe('1969');
    expect(m.announced.at(-1)).toBe('Położono: A, Pierwsi ludzie na Księżycu, 1969.');
    expect(cards(m)[0]?.querySelector('.where')?.textContent).toBe('(1969)');
    expect(m.root.querySelector('.band [data-item]')?.textContent?.trim()).toBe('A');
    await keys(m, '{Delete}');
    expect([last(m)[moon as string], m.root.querySelector('.band [data-item]')]).toEqual(['', null]);
    expect(m.announced.at(-1)).toBe('Zdjęto z osi: A, Pierwsi ludzie na Księżycu.');
  });

  it('[student] Escape puts a picked card back where it was, announced', async () => {
    const m = await mount(byName('timeline-place'));
    cards(m)[1]?.focus();
    await keys(m, ' ', '{End}', '{Escape}');
    expect([m.changes, cards(m)[1]?.getAttribute('aria-pressed')]).toEqual([[], 'false']);
    expect(m.announced.at(-1)).toContain('Stays where it was');
  });

  it('[student] drags a card onto the axis, where it snaps to the year under it; its letter dragged back to the row takes it off', async () => {
    const m = await mount(byName('timeline-place'));
    const gagarin = m.element.slotIds[3] as string;
    // 1961 on 1950 to 2000.
    await drag(m, cards(m)[3] as HTMLElement, along(m, 11 / 50));
    expect(last(m)[gagarin]).toBe('1961');
    const placed = m.root.querySelector('.band [data-item]') as HTMLElement;
    await drag(m, placed, centre(m.root.querySelector('.tray') as HTMLElement));
    expect(last(m)[gagarin]).toBe('');
  });

  it('[student] a tap on a card and one on the axis place it', async () => {
    const m = await mount(byName('timeline-place'));
    const sputnik = m.element.slotIds[1] as string;
    await tap(m, centre(cards(m)[1] as HTMLElement));
    await tap(m, along(m, 7 / 50));
    expect(last(m)[sputnik]).toBe('1957');
  });
});
