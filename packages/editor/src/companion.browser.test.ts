/**
 * The insert menu with a descriptor companion: inserting the first gap for a word adds a word bank at the end of the
 * document and keeps the new gap selected; the next gap links to that bank and adds none.
 */
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { authoringFor, mountKit, root, settle } from './testing/kit.js';

afterEach(() => {
  document.body.replaceChildren();
});

it('the first gap for a word brings its word bank; the cursor stays on the gap; a second gap shares the bank', async () => {
  const kit = await mountKit('<astl-doc lang="pl">\n  <p>Kot  mysz.</p>\n</astl-doc>', {
    authoring: authoringFor('pl'),
  });
  const insertAfter = async (needle: string) => {
    const at = kit.textarea.value.indexOf(needle) + needle.length;
    kit.textarea.focus();
    kit.textarea.setSelectionRange(at, at);
    kit.textarea.dispatchEvent(new Event('select'));
    await settle(kit);
    await userEvent.click(root(kit.menu).querySelector('[data-tag="astl-drop"]') as HTMLElement);
    await settle(kit);
  };
  await insertAfter('Kot ');
  expect(kit.textarea.value).toBe(
    '<astl-doc lang="pl">\n  <p>Kot <astl-drop id="drop-1" answer="a" bank="bank-1"></astl-drop> mysz.</p>\n' +
      '<astl-word-bank id="bank-1"><astl-word id="a">pierwsze słowo</astl-word><astl-word id="b">drugie słowo</astl-word>' +
      '<astl-word id="c" distractor>dodatkowe słowo</astl-word></astl-word-bank></astl-doc>',
  );
  expect(kit.adapter.getSelection()).toEqual({ id: 'drop-1', tag: 'astl-drop' });
  await insertAfter('mysz');
  expect(kit.textarea.value.match(/<astl-word-bank /g)).toHaveLength(1);
  expect(kit.textarea.value).toContain('<astl-drop id="drop-2" answer="a" bank="bank-1"></astl-drop>');
});
