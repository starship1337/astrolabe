/**
 * The "Watch, then answer" starter in `<astl-editor>` (TipTap): inserted into an empty exercise (a tip callout and the
 * video, then a sentence with a gap) and previewed. A file of its own: a page has one registry of
 * player elements, and the kit's tests (editor.browser.test.ts) preview with loaded elements, the editor with lazy ones.
 */
import type { AstlPlayer } from '@astl/player';
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, waitFor } from '../../../editor/src/testing/kit.js';
import { mountEditor, openMenu, kit as parts, settled } from '../../../editor-tiptap/src/testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

it('inserts the tip and the video, then the sentence with its gap, into an empty exercise', async () => {
  const { editor } = await mountEditor({
    attributes: { locale: 'pl' },
    value: '<astl-doc lang="pl"></astl-doc>',
  });
  const { preview } = parts(editor);
  const menu = await openMenu(editor, 'templates');
  (root(menu).querySelector('[data-template="watch-then-answer"]') as HTMLElement).click();
  await settled(editor);
  await waitFor(() => editor.value.includes('astl-video'));
  expect(editor.value).toBe(
    '<astl-doc lang="pl"><h3>Pszczoły miodne</h3><p>Obejrzyj film, a potem uzupełnij zdanie pod nim.</p>' +
      '<astl-callout id="callout-1" kind="tip"><p>Możesz obejrzeć film tyle razy, ile chcesz.</p></astl-callout>' +
      '<astl-video id="video-1" label="Jak pszczoły robią miód" youtube="https://youtu.be/Bq7mT2kWx4E"></astl-video>' +
      '<p>Pszczoły robią miód z nektaru <astl-gap id="gap-1" answer="kwiatów"></astl-gap>.</p></astl-doc>',
  );
  await userEvent.click(root(preview).querySelector('button') as HTMLElement);
  await waitFor(() => preview.state === 'ready');
  const player = root(preview.player as AstlPlayer);
  expect(
    [...player.querySelectorAll('astl-callout, astl-video, astl-gap')].map((el) => el.localName),
  ).toEqual(['astl-callout', 'astl-video', 'astl-gap']);
});
