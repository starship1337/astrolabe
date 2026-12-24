/**
 * Authoring a labelled picture: the starter "Label the picture" after the picture dialog, a pin placed with a click,
 * the other accepted answers listed by each pin's answer, capital letters, and the preview playing the result; the
 * fields around the picture, a side picked for one of them, and the preview drawing the lines.
 */
import type { AstlPlayer } from '@astl/player';
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../../editor/src/testing/kit.js';
import type { AstlEditor } from '../../../editor-tiptap/src/element.js';
import {
  kit,
  mountEditor,
  openMenu,
  pictureDialog,
  settled,
  surface,
} from '../../../editor-tiptap/src/testing/editor.js';
import { centre, click } from '../testing/pointer.js';

const PICTURE = new URL(
  '/packages/components/src/image-label/fixtures/image-label-compass/compass.svg',
  location.href,
).href;

afterEach(() => {
  document.body.replaceChildren();
});

const issueCodes = (editor: AstlEditor) =>
  [...root(kit(editor).issues).querySelectorAll<HTMLElement>('.issue')].map((i) => i.dataset.code);

it('inserts the starter "Label the picture" with its picture, places a pin, edits answers and previews it', async () => {
  const { editor } = await mountEditor({
    attributes: { locale: 'en' },
    value: '<astl-doc lang="en"><p>Compass.</p></astl-doc>',
  });
  const { inspector, preview } = kit(editor);
  await userEvent.click(surface(editor)?.querySelector('p') as HTMLElement);
  const menu = await openMenu(editor, 'templates');
  await userEvent.click(
    root(menu).querySelector(
      '[aria-labelledby="group-exercises"] [data-template="label-the-picture"]',
    ) as HTMLElement,
  );
  const dialog = await waitFor(() => pictureDialog(editor));
  const [address, alt] = [
    ...dialog.querySelectorAll<HTMLInputElement>('input[type="url"], input[type="text"]'),
  ];
  await userEvent.fill(address as HTMLInputElement, PICTURE);
  await userEvent.fill(alt as HTMLInputElement, 'A compass rose');
  await userEvent.click(dialog.querySelector('button[type="submit"]') as HTMLElement);
  await settled(editor);
  expect(editor.value).toContain(
    `<astl-image-label id="image-label-1" src="${PICTURE}" alt="A compass rose">`,
  );
  expect(editor.value).toContain('label="Centre" alternatives="Center"');
  await waitFor(() => issueCodes(editor).length === 0);
  // The surface numbers the three pins on the picture.
  expect([...(surface(editor)?.querySelectorAll('.astl-zone-pin') ?? [])].map(text)).toEqual(['1', '2', '3']);

  await userEvent.click(surface(editor)?.querySelector('.astl-child') as HTMLElement);
  await settled(editor);
  expect(text(root(inspector).querySelector('h2'))).toBe('Label the picture');
  expect(root(inspector).querySelector('h2')?.getAttribute('data-id')).toBe('image-label-1');
  // Other accepted answers, listed by each pin's answer.
  const others = [
    ...root(inspector).querySelectorAll<HTMLInputElement>('fieldset[data-tag="astl-image-label-pin"] input'),
  ];
  expect(others.map((input) => text(root(inspector).querySelector(`label[for="${input.id}"]`)))).toEqual([
    'Top',
    'Centre',
    'Bottom',
  ]);
  expect(others.map((input) => input.value)).toEqual(['', 'Center', '']);
  await userEvent.fill(others[0] as HTMLInputElement, 'Up|North');
  others[0]?.dispatchEvent(new Event('change'));
  await waitFor(() => editor.value.includes('label="Top" alternatives="Up|North"'));

  // A click on the picture places a fourth pin.
  const field = root(inspector).querySelector('astl-picture-field') as HTMLElement;
  const canvas = root(field).querySelector('.canvas') as HTMLElement;
  canvas.scrollIntoView({ block: 'center' });
  await click(centre(canvas, canvas.getBoundingClientRect().width / 4, 0));
  await waitFor(() =>
    /<astl-image-label-pin id="image-label-pin-1" x="7\d(\.\d)?" y="\d+(\.\d)?" label="Pin 4">/.test(
      editor.value,
    ),
  );

  await userEvent.selectOptions(
    root(inspector).querySelector<HTMLSelectElement>('select[data-name="case"]') as HTMLSelectElement,
    'sensitive',
  );
  await waitFor(() => editor.value.includes('case="sensitive"'));

  await userEvent.click(root(preview).querySelector('button') as HTMLElement);
  await waitFor(() => preview.state === 'ready');
  const player = preview.player as AstlPlayer;
  const pins = [
    ...(root(player).querySelector('astl-image-label')?.querySelectorAll('astl-image-label-pin') ?? []),
  ];
  player.setAnswers({
    [pins[0]?.id ?? '']: 'North',
    [pins[1]?.id ?? '']: 'Center',
    [pins[2]?.id ?? '']: 'Bottom',
    [pins[3]?.id ?? '']: 'pin 4',
  });
  const response = await player.check();
  // Capital letters matter now: "pin 4" is not "Pin 4".
  expect(response?.result).toMatchObject({ score: 0.75, max: 1, correct: false });
});

it('puts the fields around the picture, on the side an author picks, and draws the lines in the preview', async () => {
  const pin = (id: string, x: number, label: string) =>
    `<astl-image-label-pin id="${id}" x="${x}" y="50" label="${label}"></astl-image-label-pin>`;
  const { editor } = await mountEditor({
    attributes: { locale: 'pl' },
    value:
      `<astl-doc lang="pl"><astl-image-label id="il" src="${PICTURE}" alt="Róża wiatrów"><astl-prompt>Podpisz.</astl-prompt>` +
      `${pin('w', 20, 'zachód')}${pin('s', 49, 'środek')}${pin('e', 80, 'wschód')}</astl-image-label></astl-doc>`,
    width: 1400,
  });
  const { inspector, preview } = kit(editor);
  await userEvent.click(surface(editor)?.querySelector('.astl-child') as HTMLElement);
  await settled(editor);
  const place = () => root(inspector).querySelector('select[data-name="place"]') as HTMLSelectElement;
  /** The select of each pin, by its name and what it says; without them, nothing. */
  const sides = () =>
    [...root(inspector).querySelectorAll<HTMLSelectElement>('.pick select')].map((select) => [
      text(root(inspector).querySelector(`label[for="${select.id}"]`)),
      text(select.selectedOptions[0] as Element),
    ]);
  expect([...place().options].map(text)).toEqual(['W ponumerowanej liście', 'Wokół obrazka, z liniami']);
  expect(sides()).toEqual([]);
  await userEvent.selectOptions(place(), 'outside');
  await waitFor(() => editor.value.includes('place="outside"'));
  await settled(editor);
  expect(sides()).toEqual([
    ['zachód', 'Automatycznie'],
    ['środek', 'Automatycznie'],
    ['wschód', 'Automatycznie'],
  ]);
  const middle = root(inspector).querySelector('.pick select[data-index="1"]') as HTMLSelectElement;
  expect([...middle.options].map(text)).toEqual(['Automatycznie', 'Lewa', 'Prawa']);
  await userEvent.selectOptions(middle, 'right');
  await waitFor(() => /<astl-image-label-pin id="s"[^>]* side="right"/.test(editor.value));
  expect(issueCodes(editor)).toEqual([]);

  await userEvent.click(root(preview).querySelector('button') as HTMLElement);
  await waitFor(() => preview.state === 'ready');
  const label = root(preview.player as AstlPlayer).querySelector('astl-image-label') as HTMLElement;
  await waitFor(() => root(label).querySelectorAll('[part~="line"]').length === 3);
  const lists = [...root(label).querySelectorAll<HTMLElement>('.answers')];
  expect(lists.map((list) => [list.dataset.side, list.children.length])).toEqual([
    ['left', 1],
    ['right', 2],
  ]);

  // Back to the automatic side, and to the list: the sides go with their setting.
  await userEvent.selectOptions(
    root(inspector).querySelector('.pick select[data-index="1"]') as HTMLSelectElement,
    '',
  );
  await waitFor(() => !editor.value.includes('side='));
  await userEvent.selectOptions(place(), 'list');
  await waitFor(() => editor.value.includes('place="list"') || !editor.value.includes('place='));
  await settled(editor);
  expect(sides()).toEqual([]);
});
