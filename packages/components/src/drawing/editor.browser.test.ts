/**
 * Authoring a drawing with the kit: the default template and the "Draw it and work it out" starter from the grouped insert
 * menu, in English and Polish, and what the inspector writes: the paper, the height, what the student gets and whether
 * a formula draws its graph, a picture.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  authoringFor,
  expectNoOverflow,
  expectTargets,
  type Kit,
  mountKit,
  root,
  settle,
  text,
} from '../../../editor/src/testing/kit.js';
import { expectNoSeriousViolations } from '../../../player/src/testing/invariants.js';

const START = '<astl-doc lang="en">\n  <p>Answer the question below.</p>\n</astl-doc>';
const doc = (attrs: string): string =>
  `<astl-doc lang="en">\n  <astl-drawing id="room"${attrs}><astl-prompt>Draw a plan of your room.</astl-prompt></astl-drawing>\n</astl-doc>`;

afterEach(() => document.body.replaceChildren());

async function caretAt(kit: Kit, needle: string): Promise<void> {
  const at = kit.textarea.value.indexOf(needle);
  kit.textarea.focus();
  kit.textarea.setSelectionRange(at, at);
  kit.textarea.dispatchEvent(new Event('select'));
  await settle(kit);
}

/** The inspector of `<astl-drawing id="room">` with these attributes, its fields and what it writes. */
async function inspected(attrs: string, locale = 'en') {
  const kit = await mountKit(doc(attrs), { authoring: authoringFor(locale), width: 640 });
  await caretAt(kit, 'Draw a plan');
  const shadow = root(kit.inspector);
  const tools = (): HTMLInputElement[] => [
    ...shadow.querySelectorAll<HTMLInputElement>('fieldset[data-name="tools"] input'),
  ];
  return {
    kit,
    shadow,
    control: (name: string) =>
      shadow.querySelector(`[data-name="${name}"]`) as HTMLInputElement & HTMLSelectElement,
    tools,
    /** Each checkbox: ticked or not, and whether it can change. */
    states: () => tools().map((box) => [box.value, box.checked, box.disabled]),
    tag: () => kit.adapter.getElement('room')?.split('>')[0],
    codes: () =>
      authoringFor('en')
        .validate(kit.textarea.value)
        .issues.map((issue) => issue.code),
  };
}

async function tick(kit: Kit, box: HTMLInputElement | undefined): Promise<void> {
  await userEvent.click(box as HTMLInputElement);
  await settle(kit);
}

describe('a drawing in the insert menu', () => {
  it.each([
    ['en', 'Components', 'Drawing board', 'Exercises', 'Draw it and work it out'],
    ['pl', 'Elementy', 'Tablica', 'Ćwiczenia', 'Narysuj i oblicz'],
  ])(
    'is a component and a starter, both without issues (%s)',
    async (locale, group, label, starters, named) => {
      const kit = await mountKit(START, { authoring: authoringFor(locale), width: 640 });
      const button = (selector: string) => root(kit.menu).querySelector(selector) as HTMLButtonElement;
      const item = button('[data-tag="astl-drawing"]:not([data-template])');
      const starter = button('[data-template="draw-and-work-out"]');
      const read = (one: HTMLElement) => [
        text(one.closest('[role="group"]')?.querySelector('h3')),
        text(one.querySelector('.label')),
      ];
      expect([read(item), read(starter)]).toEqual([
        [group, label],
        [starters, named],
      ]);
      for (const one of [item, starter]) {
        await caretAt(kit, '</astl-doc>');
        one.click();
        await settle(kit);
      }
      const source = kit.textarea.value;
      expect([...source.matchAll(/<astl-drawing id="([^"]*)">/g)].map(([, id]) => id)).toEqual([
        'drawing-1',
        'drawing-2',
      ]);
      expect(authoringFor(locale).validate(source).issues).toEqual([]);
    },
  );
});

describe('a drawing in the inspector', () => {
  it('has the paper, the height in squares, what the student gets and a picture, each from the source', async () => {
    const { kit, shadow, control, states } = await inspected(' paper="dots" rows="12" tools="formula draw"');
    expect(text(shadow.querySelector('h2'))).toBe('Drawing board');
    expect([control('paper').value, control('rows').value, control('src').value]).toEqual(['dots', '12', '']);
    expect([...control('paper').options].map((option) => option.value)).toEqual([
      'squares',
      'lines',
      'dots',
      'plain',
    ]);
    expect(states()).toEqual([
      ['draw', true, false],
      ['text', false, false],
      ['formula', true, false],
      ['axes', false, false],
    ]);
    expectTargets(shadow, 'inspector', { buttons: 24 });
    expectNoOverflow(kit);
    await expectNoSeriousViolations(kit.inspector);
  });

  it('writes what is ticked in the order of the list, and never an empty one', async () => {
    const { kit, tools, states, tag, codes } = await inspected('');
    expect(states()).toEqual([
      ['draw', true, false],
      ['text', true, false],
      ['formula', true, false],
      ['axes', true, false],
    ]);
    await tick(kit, tools()[0]);
    expect(tag()).toBe('<astl-drawing id="room" tools="text formula axes"');
    await tick(kit, tools()[2]);
    await tick(kit, tools()[3]);
    expect(tag()).toBe('<astl-drawing id="room" tools="text"');
    // The last one stays: a board with nothing to use is no board.
    expect(states()).toEqual([
      ['draw', false, false],
      ['text', true, true],
      ['formula', false, false],
      ['axes', false, false],
    ]);
    await tick(kit, tools()[0]);
    expect(tag()).toBe('<astl-drawing id="room" tools="draw text"');
    expect(states()[1]).toEqual(['text', true, false]);
    expect(codes()).toEqual([]);
  });

  it('is worked with the keyboard: Tab to each checkbox, Space ticks it, and the focus stays on it', async () => {
    const { kit, shadow, tools, tag } = await inspected('');
    tools()[0]?.focus();
    await userEvent.keyboard('{Tab} ');
    await settle(kit);
    expect(tag()).toBe('<astl-drawing id="room" tools="draw formula axes"');
    expect(shadow.activeElement).toBe(tools()[1]);
  });

  it('asks whether a formula draws its graph, off to begin with, only where the student gets axes', async () => {
    const { kit, tools, control, tag, codes } = await inspected('');
    expect(control('graphs').checked).toBe(false);
    await tick(kit, control('graphs'));
    expect([tag(), codes()]).toEqual(['<astl-drawing id="room" graphs', []]);
    await tick(kit, tools()[3]);
    expect([tag(), control('graphs')]).toEqual([
      '<astl-drawing id="room" graphs tools="draw text formula"',
      null,
    ]);
    // As it was, once there are axes again.
    await tick(kit, tools()[3]);
    expect(control('graphs').checked).toBe(true);
  });

  it('says so where a picture has no alternative text', async () => {
    const { codes } = await inspected(' src="https://assets.example.org/plan.svg"');
    expect(codes()).toEqual(['DRAWING_ALT_MISSING']);
  });
});
