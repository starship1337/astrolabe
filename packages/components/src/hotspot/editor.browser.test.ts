/**
 * Authoring a hotspot: the insert menu asks for the picture first (its starter "Find it in the picture" and its own
 * entry), the inspector's places on the picture (drawn with a pointer, then typed exactly), the right places and the
 * preview playing the result.
 */
import { FLAG_SELECTED } from '@astl/core';
import type { AstlPlayer } from '@astl/player';
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { authoringFor, mountKit, root, settle, text, waitFor } from '../../../editor/src/testing/kit.js';
import type { AstlEditor } from '../../../editor-tiptap/src/element.js';
import {
  kit,
  mountEditor,
  openMenu,
  pictureDialog,
  settled,
  surface,
} from '../../../editor-tiptap/src/testing/editor.js';
import { drag } from '../testing/pointer.js';

/** A picture the test server serves (the URL policy needs an absolute http address). */
const PICTURE = new URL('/packages/components/src/hotspot/fixtures/hotspot-single/garden.svg', location.href)
  .href;

afterEach(() => {
  document.body.replaceChildren();
});

const issueCodes = (editor: AstlEditor) =>
  [...root(kit(editor).issues).querySelectorAll<HTMLElement>('.issue')].map((i) => i.dataset.code);

/** The picture dialog of the toolbar's inserts, once it is open. */
const openDialog = (editor: AstlEditor) => waitFor(() => pictureDialog(editor));

it('asks for the picture before it inserts the starter "Find it in the picture", then inspects, edits and previews it', async () => {
  const { editor } = await mountEditor({
    attributes: { locale: 'en' },
    value: '<astl-doc lang="en"><p>Look.</p></astl-doc>',
  });
  const { inspector, preview } = kit(editor);
  await userEvent.click(surface(editor)?.querySelector('p') as HTMLElement);
  const menu = await openMenu(editor, 'templates');
  const before = editor.value;
  await userEvent.click(
    root(menu).querySelector(
      '[aria-labelledby="group-exercises"] [data-template="find-it-in-the-picture"]',
    ) as HTMLElement,
  );
  const dialog = await openDialog(editor);
  // The picture carries the task: its alt text is required, with no decorative choice.
  expect(dialog.querySelector('input[type="checkbox"]')).toBeNull();
  expect(editor.value).toBe(before);
  const [address, alt] = [
    ...dialog.querySelectorAll<HTMLInputElement>('input[type="url"], input[type="text"]'),
  ];
  await userEvent.fill(address as HTMLInputElement, PICTURE);
  await userEvent.click(dialog.querySelector('button[type="submit"]') as HTMLElement);
  expect(text(dialog.querySelector('.messages [role="alert"]'))).toBe(
    'Describe the picture: students who cannot see it need its alt text for the task.',
  );
  await userEvent.fill(alt as HTMLInputElement, 'A garden with a tree, a pond and a house');
  await userEvent.click(dialog.querySelector('button[type="submit"]') as HTMLElement);
  await settled(editor);
  expect(editor.value).toContain(
    `<astl-hotspot id="hotspot-1" multiple="" src="${PICTURE}" alt="A garden with a tree, a pond and a house">`,
  );
  await waitFor(() => issueCodes(editor).length === 0);

  // The right places, by label: the bottom left corner becomes one too.
  await userEvent.click(surface(editor)?.querySelector('.astl-child') as HTMLElement);
  await settled(editor);
  expect(text(root(inspector).querySelector('h2'))).toBe('Find it in the picture');
  expect(root(inspector).querySelector('h2')?.getAttribute('data-id')).toBe('hotspot-1');
  const rights = [
    ...root(inspector).querySelectorAll<HTMLInputElement>('fieldset[data-tag="astl-hotspot-region"] input'),
  ];
  const labels = rights.map((input) => text(input.closest('label')));
  expect(labels).toEqual([
    'Top left corner',
    'Top right corner',
    'Centre',
    'Bottom left corner',
    'Bottom right corner',
  ]);
  expect(rights.map((input) => input.checked)).toEqual([true, false, true, false, true]);
  await userEvent.click(rights[3] as HTMLElement);
  await waitFor(() => /<astl-hotspot-region id="r4"[^>]* correct(="")?>/.test(editor.value));

  await userEvent.click(root(preview).querySelector('button') as HTMLElement);
  await waitFor(() => preview.state === 'ready');
  const player = preview.player as AstlPlayer;
  const areas = [...root(player).querySelectorAll<HTMLElement>('astl-hotspot-region')];
  const right = ['Top left corner', 'Centre', 'Bottom left corner', 'Bottom right corner'];
  player.setAnswers(
    Object.fromEntries(
      areas.filter((a) => right.includes(a.getAttribute('label') ?? '')).map((a) => [a.id, FLAG_SELECTED]),
    ),
  );
  const response = await player.check();
  expect(response?.result).toMatchObject({ score: 1, max: 1, correct: true });
});

it('inserts nothing when the author cancels the picture', async () => {
  const { editor } = await mountEditor({
    attributes: { locale: 'pl' },
    value: '<astl-doc lang="pl"><p>A.</p></astl-doc>',
  });
  await userEvent.click(surface(editor)?.querySelector('p') as HTMLElement);
  const before = editor.value;
  await userEvent.click(
    root(await openMenu(editor)).querySelector(
      '[aria-labelledby="group-components"] [data-tag="astl-hotspot"]',
    ) as HTMLElement,
  );
  const dialog = await openDialog(editor);
  const cancel = [...dialog.querySelectorAll('button')].find((b) => text(b) === 'Anuluj');
  await userEvent.click(cancel as HTMLElement);
  await settled(editor);
  expect(dialog.hasAttribute('open')).toBe(false);
  expect(editor.value).toBe(before);
});

it('Gherkin: [author] Given a hotspot in the editor, When the author drags a rectangle on the picture and then types x 10, y 20 in its number fields, Then the region moves to 10 %, 20 % without a pointer', async () => {
  const source = `<astl-doc lang="en">
  <astl-hotspot id="h1" src="${PICTURE}" alt="A garden">
    <astl-hotspot-region id="pond" shape="circle" x="57.5" y="73.3" r="12.5" label="The pond" correct></astl-hotspot-region>
    <astl-hotspot-region id="tree" x="6" y="20" width="23" height="58" label="The tree"></astl-hotspot-region>
  </astl-hotspot>
</astl-doc>`;
  const k = await mountKit(source, { authoring: authoringFor('en'), width: 640 });
  k.adapter.select('h1');
  await settle(k);
  const field = root(k.inspector).querySelector('astl-picture-field') as HTMLElement & {
    updateComplete: Promise<unknown>;
  };
  await field.updateComplete;
  const canvas = root(field).querySelector('.canvas') as HTMLElement;
  await waitFor(() => (canvas.querySelector('img') as HTMLImageElement | null)?.complete);
  canvas.scrollIntoView({ block: 'center' });
  const box = canvas.getBoundingClientRect();
  const at = (x: number, y: number) => ({
    x: box.x + (box.width * x) / 100,
    y: box.y + (box.height * y) / 100,
  });
  await drag(at(40, 10), at(60, 40));
  await settle(k);
  const region = () =>
    /<astl-hotspot-region id="hotspot-region-1"[^>]*>/.exec(k.adapter.getElement('h1') ?? '')?.[0];
  /** The new region's numbers, as written. */
  const numbers = () =>
    Object.fromEntries(
      [...(region() ?? '').matchAll(/ (x|y|width|height)="([\d.]+)"/g)].map((m) => [m[1], Number(m[2])]),
    );
  await waitFor(() => region());
  expect(region()).toContain('shape="rect"');
  // Where the pointer went, to the pixel: within a percent of the corners dragged.
  for (const [name, value] of Object.entries({ x: 40, y: 10, width: 20, height: 30 }))
    expect(Math.abs((numbers()[name] ?? -1) - value), name).toBeLessThan(1);
  const { width, height } = numbers();

  await field.updateComplete;
  const third = root(field).querySelector('li[data-index="2"]');
  const [x, y] = [...(third?.querySelectorAll<HTMLInputElement>('input[type="number"]') ?? [])];
  for (const [input, value] of [
    [x, '10'],
    [y, '20'],
  ] as const) {
    if (input === undefined) throw new Error('no number field');
    await userEvent.fill(input, value);
    input.dispatchEvent(new Event('change'));
    await settle(k);
    await field.updateComplete;
  }
  expect(numbers()).toEqual({ x: 10, y: 20, width, height });
});

it('draws the right places solid and the others dashed in the inspector, each numbered in its palette colour', async () => {
  const source = `<astl-doc lang="pl">
  <astl-hotspot id="h1" src="${PICTURE}" alt="Ogród">
    <astl-hotspot-region id="a" x="6" y="20" width="23" height="58"></astl-hotspot-region>
    <astl-hotspot-region id="b" shape="circle" x="57.5" y="73.3" r="12.5" label="Staw" correct></astl-hotspot-region>
  </astl-hotspot>
</astl-doc>`;
  const k = await mountKit(source, { authoring: authoringFor('pl'), width: 640 });
  k.adapter.select('h1');
  await settle(k);
  const field = root(k.inspector).querySelector('astl-picture-field') as HTMLElement & {
    updateComplete: Promise<unknown>;
  };
  await field.updateComplete;
  const shapes = [...root(field).querySelectorAll('.shape')];
  expect(shapes.map((s) => s.classList.contains('unflagged'))).toEqual([true, false]);
  expect(getComputedStyle(shapes[0] as Element).strokeDasharray).not.toBe('none');
  expect(getComputedStyle(shapes[1] as Element).strokeDasharray).toBe('none');
  // The right places list each place by its label, else as the picture field numbers it.
  const rights = [...root(k.inspector).querySelectorAll('fieldset[data-tag="astl-hotspot-region"] label')];
  expect(rights.map(text)).toEqual(['Strefa 1', 'Staw']);
});
