/**
 * `<astl-hotspot>` in a real browser, for what the fixture matrix cannot see: picking with a pointer and with touch,
 * a small area inside a large one, undoing a pick, the markers at the centres, names and roles, the outline under the
 * pointer, and the student's scenario in a player.
 */
import { FLAG_SELECTED } from '@astrolabe/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { elementContext, installTokens } from '../../../player/src/testing/index.js';
import { press } from '../matrix/testing/keyboard.js';
import { mountPlayer, settle } from '../matrix/testing/player.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';
import { centre, click, mouse, tap } from '../testing/pointer.js';
import { HotspotElement, hotspotElement } from './element.js';

const models = (await fixtureModels()).filter((m) => m.name.startsWith('hotspot-'));
const byName = (name: string) => models.find((m) => m.name === name) as FixtureModel;

beforeAll(async () => {
  if (!customElements.get('astl-hotspot')) customElements.define('astl-hotspot', HotspotElement);
  await page.viewport(1100, 1200);
});

afterEach(() => {
  document.body.replaceChildren();
});

/** The fixture's view element in a `width` px canvas, attached like a player does. */
async function mount(name: string, options: { locale?: string; width?: number; disabled?: boolean } = {}) {
  installTokens();
  const model = byName(name);
  const template = document.createElement('template');
  template.innerHTML = model.view;
  const element = document.importNode(
    template.content.querySelector('astl-hotspot') as Element,
    true,
  ) as HotspotElement;
  customElements.upgrade(element);
  element.attach(
    elementContext([hotspotElement], 'astl-hotspot', {
      locale: options.locale ?? 'en',
      number: 0,
      seed: null,
    }),
  );
  element.disabled = options.disabled ?? false;
  const container = document.createElement('div');
  container.className = 'astl-test-canvas astl-theme';
  container.dataset.theme = 'light';
  container.lang = model.metadata.lang;
  container.style.inlineSize = `${options.width ?? 600}px`;
  container.append(element);
  const start = document.createElement('button');
  document.body.append(start, container);
  await element.updateComplete;
  const root = element.shadowRoot as ShadowRoot;
  const labelled = (label: string) =>
    [...element.querySelectorAll('astl-hotspot-region')].find((r) => r.getAttribute('label') === label)?.id ??
    '';
  return {
    element,
    root,
    start,
    region: (label: string) => root.querySelector(`[data-region="${labelled(label)}"]`) as HTMLElement,
    input: (label: string) =>
      root.querySelector(`[data-region="${labelled(label)}"] input`) as HTMLInputElement,
    id: labelled,
  };
}

const picked = (element: HotspotElement) => Object.keys(element.getAnswers());

describe('picking with a pointer', () => {
  it('picks with a click or a tap on an area, and a second press undoes it; one right place takes one pick', async () => {
    const m = await mount('hotspot-single');
    await click(centre(m.region('The tree')));
    await m.element.updateComplete;
    expect(picked(m.element)).toEqual([m.id('The tree')]);
    expect(m.input('The tree').checked).toBe(true);
    await tap(centre(m.region('The house'), 0, 20));
    await m.element.updateComplete;
    expect(picked(m.element)).toEqual([m.id('The house')]);
    expect(m.input('The tree').checked).toBe(false);
    await click(centre(m.region('The house'), 0, 20));
    await m.element.updateComplete;
    expect(m.element.getAnswers()).toEqual({});
  });

  it('keeps a small area inside a large one on top, so a press on it picks it and not the large one', async () => {
    const m = await mount('hotspot-nested');
    const at = centre(m.region('The island'));
    const hit = m.root.elementFromPoint(at.x, at.y);
    expect(hit?.closest('[data-region]')).toBe(m.region('The island'));
    await click(at);
    await m.element.updateComplete;
    expect(picked(m.element)).toEqual([m.id('The island')]);
    // Next to the island, but inside the lake: the lake.
    await click(centre(m.region('The island'), 60, 0));
    await m.element.updateComplete;
    expect(picked(m.element)).toEqual([m.id('The lake')]);
  });

  it('takes a press on a polygon only on its shape, not on the corners of its box', async () => {
    const m = await mount('hotspot-single');
    const box = m.region('The house').getBoundingClientRect();
    // The roof's slope leaves the top left corner of the house's box outside the polygon.
    const hit = m.root.elementFromPoint(box.x + 3, box.y + 3);
    expect(hit?.closest('[data-region]')).not.toBe(m.region('The house'));
  });

  it('does nothing while locked', async () => {
    const m = await mount('hotspot-single', { disabled: true });
    await click(centre(m.region('The pond')));
    await m.element.updateComplete;
    expect(m.element.getAnswers()).toEqual({});
    expect(m.input('The pond').disabled).toBe(true);
  });

  it('outlines an area under the pointer only with `outline`', async () => {
    const m = await mount('hotspot-single');
    const shape = m.region('The tree').querySelector('.shape') as Element;
    await mouse('mouseMoved', centre(m.region('The tree')));
    const outlined = getComputedStyle(shape).stroke;
    m.element.removeAttribute('outline');
    await m.element.updateComplete;
    expect(getComputedStyle(shape).stroke).not.toBe(outlined);
    expect(outlined).not.toBe('rgba(0, 0, 0, 0)');
  });
});

describe('the keyboard', () => {
  it('undoes the pick of a radio with Space, as on a checkbox, and the arrow keys pick the next', async () => {
    const m = await mount('hotspot-single');
    m.start.focus();
    await press(['Tab', 'Space']);
    await m.element.updateComplete;
    const [first] = picked(m.element);
    expect(first).toBeDefined();
    await press(['ArrowDown']);
    await m.element.updateComplete;
    const [second] = picked(m.element);
    expect(second).not.toBe(first);
    await press(['Space']);
    await m.element.updateComplete;
    expect(m.element.getAnswers()).toEqual({});
  });
});

describe('names, roles and markers', () => {
  it('groups the areas under the alt text and names each by its label, else "area n" in the UI language', async () => {
    const single = await mount('hotspot-single');
    expect(
      page.getByRole('radiogroup', { name: 'A garden with a tree, a pond and a small house' }).element(),
    ).toBe(single.root.querySelector('.picture'));
    expect(page.getByRole('radio', { name: 'The pond' }).element()).toBe(single.input('The pond'));
    document.body.replaceChildren();
    const grid = await mount('hotspot-grid', { locale: 'en' });
    const boxes = [...grid.root.querySelectorAll('input')];
    expect(boxes.map((box) => box.type)).toEqual(boxes.map(() => 'checkbox'));
    expect(boxes.slice(0, 3).map((box) => [box.getAttribute('aria-label'), box.lang])).toEqual([
      ['Area 1', 'en'],
      ['Area 2', 'en'],
      ['Area 3', 'en'],
    ]);
    expect(grid.root.querySelector('.picture')?.getAttribute('role')).toBe('group');
  });

  it('puts the marker of a picked area at its centre: a rectangle, a circle, the box of a polygon', async () => {
    const m = await mount('hotspot-single', { width: 800 });
    for (const label of ['The tree', 'The pond', 'The house']) {
      // One right place: each pick replaces the one before.
      m.element.setAnswers({ [m.id(label)]: FLAG_SELECTED });
      await m.element.updateComplete;
      expect(m.root.querySelectorAll('[data-marker]')).toHaveLength(1);
      const marker = centre(m.root.querySelector(`[data-marker="${m.id(label)}"]`) as Element);
      const region = centre(m.region(label));
      expect(Math.hypot(marker.x - region.x, marker.y - region.y), label).toBeLessThan(1);
    }
  });
});

describe('Gherkin: [student] find every right place', () => {
  it("Given a hotspot in multiple mode with five regions, three of them correct, When they pick the three correct regions, Then a marker sits at each region's centre, and Check marks all three correct", async () => {
    const model = byName('hotspot-multiple');
    const mounted = await mountPlayer(model, { locale: 'en', theme: 'light', width: 768 });
    const element = [...mounted.elements.values()][0] as HotspotElement;
    const root = element.shadowRoot as ShadowRoot;
    const fruit = ['The apple', 'The pear', 'The banana'].map(
      (label) =>
        [...element.querySelectorAll('astl-hotspot-region')].find((r) => r.getAttribute('label') === label)
          ?.id ?? '',
    );
    expect(element.querySelectorAll('astl-hotspot-region')).toHaveLength(5);
    for (const id of fruit) {
      await click(centre(root.querySelector(`[data-region="${id}"]`) as Element));
      await settle(mounted);
    }
    for (const id of fruit) {
      const marker = centre(root.querySelector(`[data-marker="${id}"]`) as Element);
      const region = centre(root.querySelector(`[data-region="${id}"]`) as Element);
      expect(Math.hypot(marker.x - region.x, marker.y - region.y), id).toBeLessThan(1);
    }
    const check = [...mounted.root.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Check');
    check?.click();
    await new Promise((resolve) => setTimeout(resolve, 50));
    await settle(mounted);
    for (const id of fruit) {
      const verdict = root.querySelector(`[data-marker="${id}"] .astl-verdict`);
      expect(verdict?.getAttribute('data-verdict'), id).toBe('correct');
      expect(verdict?.textContent?.trim()).toBe('Correct');
      expect(getComputedStyle(root.querySelector(`[data-marker="${id}"]`) as Element).borderStyle).toBe(
        'solid',
      );
    }
    expect(root.querySelector('.group-verdict')?.getAttribute('data-verdict')).toBe('correct');
  });
});
