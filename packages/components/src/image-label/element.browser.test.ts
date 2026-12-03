/**
 * `<astl-image-label>` in a real browser, for what the fixture matrix cannot see: a field's focus highlights its pin,
 * a press on a pin focuses its field, pins stay out of the accessibility tree, the fields sit beside the picture or
 * below it, and the student's scenario in a player.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { deepActiveElement, elementContext, installTokens } from '../../../player/src/testing/index.js';
import { mountPlayer, settle } from '../matrix/testing/player.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';
import { centre, click } from '../testing/pointer.js';
import { ImageLabelElement, imageLabelElement } from './element.js';

const models = (await fixtureModels()).filter((m) => m.name.startsWith('image-label-'));
const byName = (name: string) => models.find((m) => m.name === name) as FixtureModel;

beforeAll(async () => {
  if (!customElements.get('astl-image-label')) customElements.define('astl-image-label', ImageLabelElement);
  await page.viewport(1100, 1400);
});

afterEach(() => {
  document.body.replaceChildren();
});

async function mount(name: string, options: { width?: number; disabled?: boolean } = {}) {
  installTokens();
  const model = byName(name);
  const template = document.createElement('template');
  template.innerHTML = model.view;
  const element = document.importNode(
    template.content.querySelector('astl-image-label') as Element,
    true,
  ) as ImageLabelElement;
  customElements.upgrade(element);
  element.attach(
    elementContext([imageLabelElement], 'astl-image-label', { locale: 'en', number: 0, seed: null }),
  );
  element.disabled = options.disabled ?? false;
  const container = document.createElement('div');
  container.className = 'astl-test-canvas astl-theme';
  container.dataset.theme = 'light';
  container.lang = model.metadata.lang;
  container.style.inlineSize = `${options.width ?? 800}px`;
  container.append(element);
  document.body.append(container);
  await element.updateComplete;
  const root = element.shadowRoot as ShadowRoot;
  return {
    element,
    root,
    fields: () => [...root.querySelectorAll<HTMLInputElement>('input')],
    pins: () => [...root.querySelectorAll<HTMLElement>('[part~="pin"]')],
  };
}

describe('pins and fields', () => {
  it('highlights the pin of the focused field, and focuses the field of a pressed pin', async () => {
    const m = await mount('image-label-compass');
    const [first, second] = m.fields();
    first?.focus();
    await m.element.updateComplete;
    expect(m.pins().map((p) => p.hasAttribute('data-active'))).toEqual([true, false, false, false]);
    await click(centre(m.pins()[2] as Element));
    await m.element.updateComplete;
    expect(deepActiveElement()).toBe(m.fields()[2]);
    expect(m.pins().map((p) => p.hasAttribute('data-active'))).toEqual([false, false, true, false]);
    second?.blur();
    // Pins are for the pointer only.
    expect(m.pins().every((p) => p.getAttribute('aria-hidden') === 'true')).toBe(true);
    expect(page.getByRole('textbox', { name: 'Pin 2' }).element()).toBe(second);
  });

  it('puts the fields beside the picture where there is room, below it when narrow', async () => {
    const wide = await mount('image-label-compass', { width: 900 });
    const picture = wide.root.querySelector('.picture') as HTMLElement;
    const answers = wide.root.querySelector('.answers') as HTMLElement;
    expect(answers.getBoundingClientRect().left).toBeGreaterThan(picture.getBoundingClientRect().right - 1);
    document.body.replaceChildren();
    const narrow = await mount('image-label-compass', { width: 360 });
    const below = narrow.root.querySelector('.answers') as HTMLElement;
    expect(below.getBoundingClientRect().top).toBeGreaterThan(
      (narrow.root.querySelector('.picture') as HTMLElement).getBoundingClientRect().bottom - 1,
    );
  });

  it('keeps the answers readable and focusable when locked, and types nothing', async () => {
    const m = await mount('image-label-compass', { disabled: true });
    const [first] = m.fields();
    m.element.setAnswers({ [first?.dataset.pin ?? '']: 'North' });
    await m.element.updateComplete;
    expect(m.fields().every((f) => f.readOnly && !f.disabled)).toBe(true);
    await userEvent.type(first as HTMLInputElement, 'x');
    expect(first?.value).toBe('North');
  });
});

describe('Gherkin: [student] label the pins', () => {
  it('When they focus input 1, Then pin 1 is highlighted; typing "Kraków" and checking marks it correct', async () => {
    const mounted = await mountPlayer(byName('image-label-polish'), {
      locale: 'pl',
      theme: 'light',
      width: 768,
    });
    const element = [...mounted.elements.values()][0] as ImageLabelElement;
    const root = element.shadowRoot as ShadowRoot;
    const input = root.querySelector<HTMLInputElement>('input') as HTMLInputElement;
    expect(input.getAttribute('aria-label')).toBe('Pinezka 1');
    await userEvent.click(input);
    await settle(mounted);
    const pins = [...root.querySelectorAll('[part~="pin"]')];
    expect(pins.map((p) => p.hasAttribute('data-active'))).toEqual([true, false, false]);
    await userEvent.type(input, 'Kraków');
    // Its own Check: practice checks each question on its own.
    const check = [...mounted.root.querySelectorAll<HTMLButtonElement>('.astl-help button')].find((b) =>
      b.textContent?.trim().startsWith('Sprawdź'),
    );
    check?.click();
    await new Promise((resolve) => setTimeout(resolve, 50));
    await settle(mounted);
    const verdict = root.querySelector('li .astl-verdict');
    expect(verdict?.getAttribute('data-verdict')).toBe('correct');
    expect(verdict?.textContent?.trim()).toBe('Dobrze');
    expect(input.getAttribute('data-verdict')).toBe('correct');
    expect(getComputedStyle(input).borderStyle).toBe('solid');
    // The empty fields have no verdict icon, and still end where the checked one does.
    const ends = [...root.querySelectorAll('input')].map((field) => field.getBoundingClientRect().right);
    expect(new Set(ends).size).toBe(1);
  });
});
