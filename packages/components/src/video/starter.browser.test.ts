/**
 * The "Watch, then answer" starter in `<astl-editor>` (TipTap): inserted into an empty exercise as two pages (a tip
 * callout and the video, then a sentence with a gap) and previewed. A file of its own: a page has one registry of
 * player elements, and the kit's tests (editor.browser.test.ts) preview with loaded elements, the editor with lazy ones.
 */
import type { AstlPlayer } from '@astrolabe/player';
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, waitFor } from '../../../editor/src/testing/kit.js';
import { mountEditor, kit as parts, settled } from '../../../editor-tiptap/src/testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

it('inserts two pages into an empty exercise: the tip and the video, then the sentence with its gap', async () => {
  const { editor } = await mountEditor({
    attributes: { locale: 'pl' },
    value: '<astl-doc lang="pl"></astl-doc>',
  });
  const { menu, preview } = parts(editor);
  (root(menu).querySelector('[data-template="watch-then-answer"]') as HTMLElement).click();
  await settled(editor);
  await waitFor(() => editor.value.includes('astl-video'));
  expect(editor.value).toBe(
    '<astl-doc lang="pl"><astl-page id="page-1" label="Obejrzyj"><h3>Obejrzyj i odpowiedz</h3>' +
      '<p>Obejrzyj film, a potem przejdź na następną stronę i uzupełnij zdanie.</p>' +
      '<astl-callout id="callout-1" kind="tip"><p>Możesz obejrzeć film tyle razy, ile chcesz.</p></astl-callout>' +
      '<astl-video id="video-1" label="Jak pszczoły robią miód" youtube="https://youtu.be/Bq7mT2kWx4E"></astl-video></astl-page>' +
      '<astl-page id="page-2" label="Odpowiedz"><p>Pszczoły robią miód z nektaru <astl-gap id="gap-1" answer="kwiatów"></astl-gap>.</p></astl-page></astl-doc>',
  );
  await userEvent.click(root(preview).querySelector('button') as HTMLElement);
  await waitFor(() => preview.state === 'ready');
  const player = root(preview.player as AstlPlayer);
  expect(
    [...player.querySelectorAll('astl-callout, astl-video, astl-gap')].map((el) => el.localName),
  ).toEqual(['astl-callout', 'astl-video', 'astl-gap']);
});
