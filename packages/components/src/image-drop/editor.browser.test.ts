/**
 * Authoring labels on a picture: the starter "Drag labels onto the picture" after the picture dialog, the inspector's
 * zones (rectangles only, so no shape to choose and none written), the right label of each zone listed by the zone's
 * name, and the preview playing the result.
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

const PICTURE = new URL(
  '/packages/components/src/image-drop/fixtures/image-drop-polish/mapa.svg',
  location.href,
).href;

afterEach(() => {
  document.body.replaceChildren();
});

const issueCodes = (editor: AstlEditor) =>
  [...root(kit(editor).issues).querySelectorAll<HTMLElement>('.issue')].map((i) => i.dataset.code);

it('inserts the starter "Drag labels onto the picture" with its picture, edits a zone and a right label, and previews it', async () => {
  const { editor } = await mountEditor({
    attributes: { locale: 'pl' },
    value: '<astl-doc lang="pl"><p>Mapa.</p></astl-doc>',
  });
  const { inspector, preview } = kit(editor);
  await userEvent.click(surface(editor)?.querySelector('p') as HTMLElement);
  const menu = await openMenu(editor, 'templates');
  await userEvent.click(
    root(menu).querySelector(
      '[aria-labelledby="group-exercises"] [data-template="drag-labels-onto-the-picture"]',
    ) as HTMLElement,
  );
  const dialog = await waitFor(() => pictureDialog(editor));
  const [address, alt] = [
    ...dialog.querySelectorAll<HTMLInputElement>('input[type="url"], input[type="text"]'),
  ];
  await userEvent.fill(address as HTMLInputElement, PICTURE);
  await userEvent.fill(alt as HTMLInputElement, 'Prosta mapa z morzem, rzeką i górami');
  await userEvent.click(dialog.querySelector('button[type="submit"]') as HTMLElement);
  await settled(editor);
  expect(editor.value).toContain(
    `<astl-image-drop id="image-drop-1" src="${PICTURE}" alt="Prosta mapa z morzem, rzeką i górami">`,
  );
  await waitFor(() => issueCodes(editor).length === 0);
  // The surface shows the picture with the three zones numbered on it, and the labels as editable lines.
  const zones = surface(editor)?.querySelector('.astl-zones');
  expect([...(zones?.querySelectorAll('.astl-zone-badge') ?? [])].map(text)).toEqual(['1', '2', '3']);
  expect([...(surface(editor)?.querySelectorAll('.astl-child') ?? [])].map(text)).toEqual([
    'Umieść każdy podpis we właściwej strefie.',
    'Góra',
    'Środek',
    'Dół',
    'Dodatkowy podpis',
  ]);

  await userEvent.click(surface(editor)?.querySelector('.astl-child') as HTMLElement);
  await settled(editor);
  expect(text(root(inspector).querySelector('h2'))).toBe('Podpisy na obrazku');
  expect(root(inspector).querySelector('h2')?.getAttribute('data-id')).toBe('image-drop-1');
  const field = root(inspector).querySelector('astl-picture-field') as HTMLElement;
  // Rectangles only: no shape to choose.
  expect(root(field).querySelectorAll('select')).toHaveLength(0);
  // The right label of each zone, by the zone's number: the third zone takes the extra label.
  const selects = [
    ...root(inspector).querySelectorAll<HTMLSelectElement>(
      'fieldset[data-tag="astl-image-drop-zone"] select',
    ),
  ];
  expect(selects.map((s) => text(root(inspector).querySelector(`label[for="${s.id}"]`)))).toEqual([
    'Strefa 1',
    'Strefa 2',
    'Strefa 3',
  ]);
  await userEvent.selectOptions(selects[2] as HTMLSelectElement, 'l4');
  await waitFor(() => editor.value.includes('answer="l4"'));

  // A zone added with the button has no shape attribute: the zone type has none.
  await userEvent.click(root(field).querySelector('[data-add]') as HTMLElement);
  await waitFor(() =>
    /<astl-image-drop-zone id="image-drop-zone-1" x="10" y="10" width="20" height="20">/.test(editor.value),
  );

  await userEvent.click(root(preview).querySelector('button') as HTMLElement);
  await waitFor(() => preview.state === 'invalid');
  // The new zone has no right label yet: the issues say so.
  await waitFor(() => issueCodes(editor).includes('ATTRIBUTE_REQUIRED'));
  await userEvent.click(root(field).querySelector('li[data-index="3"] button') as HTMLElement);
  await waitFor(() => !editor.value.includes('image-drop-zone-1'));
  await userEvent.click(root(preview).querySelector('button') as HTMLElement);
  await waitFor(() => preview.state === 'ready');
  const player = preview.player as AstlPlayer;
  const drop = root(player).querySelector('astl-image-drop') as HTMLElement;
  const ids = [...drop.querySelectorAll('astl-image-drop-zone')].map((z) => z.id);
  const labels = new Map([...drop.querySelectorAll('astl-image-drop-label')].map((l) => [text(l), l.id]));
  player.setAnswers({
    [ids[0] ?? '']: labels.get('Góra') ?? '',
    [ids[1] ?? '']: labels.get('Środek') ?? '',
    [ids[2] ?? '']: labels.get('Dodatkowy podpis') ?? '',
  });
  const response = await player.check();
  expect(response?.result).toMatchObject({ score: 1, max: 1, correct: true });
});
