/**
 * The insert menu with a descriptor companion: inserting the first gap for a word adds a word bank at the end of its
 * page (of the document, without pages) and keeps the new gap selected; the next gap on that page links to that bank
 * and adds none, and a gap on another page gets a bank of its own there, as pages play one at a time.
 */
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { authoringFor, type Kit, mountKit, root, settle } from './testing/kit.js';

afterEach(() => {
  document.body.replaceChildren();
});

/** Puts the caret right after `needle` and presses the menu's gap for a word. */
async function insertAfter(kit: Kit, needle: string): Promise<void> {
  const at = kit.textarea.value.indexOf(needle) + needle.length;
  kit.textarea.focus();
  kit.textarea.setSelectionRange(at, at);
  kit.textarea.dispatchEvent(new Event('select'));
  await settle(kit);
  await userEvent.click(root(kit.menu).querySelector('[data-tag="astl-drop"]') as HTMLElement);
  await settle(kit);
}

it('the first gap for a word brings its word bank; the cursor stays on the gap; a second gap shares the bank', async () => {
  const kit = await mountKit('<astl-doc lang="pl">\n  <p>Kot  mysz.</p>\n</astl-doc>', {
    authoring: authoringFor('pl'),
  });
  await insertAfter(kit, 'Kot ');
  expect(kit.textarea.value).toBe(
    '<astl-doc lang="pl">\n  <p>Kot <astl-drop id="drop-1" answer="a" bank="bank-1"></astl-drop> mysz.</p>\n' +
      '<astl-word-bank id="bank-1"><astl-word id="a">pierwsze słowo</astl-word><astl-word id="b">drugie słowo</astl-word>' +
      '<astl-word id="c" distractor>dodatkowe słowo</astl-word></astl-word-bank></astl-doc>',
  );
  expect(kit.adapter.getSelection()).toEqual({ id: 'drop-1', tag: 'astl-drop' });
  await insertAfter(kit, 'mysz');
  expect(kit.textarea.value.match(/<astl-word-bank /g)).toHaveLength(1);
  expect(kit.textarea.value).toContain('<astl-drop id="drop-2" answer="a" bank="bank-1"></astl-drop>');
});

it('puts the word bank on the page of the gap: an early page gets its own, and so does the next', async () => {
  const authoring = authoringFor('pl');
  const kit = await mountKit(
    '<astl-doc lang="pl">\n  <astl-page id="p1"><p>Kot  mysz.</p></astl-page>\n' +
      '  <astl-page id="p2"><p>Pies  kość.</p></astl-page>\n</astl-doc>',
    { authoring },
  );
  const pageOf = (id: string) => {
    const [first = '', second = ''] = kit.textarea.value.split('<astl-page id="p2">');
    return first.includes(`id="${id}"`) ? 1 : second.includes(`id="${id}"`) ? 2 : 0;
  };
  await insertAfter(kit, 'Kot ');
  expect([pageOf('drop-1'), pageOf('bank-1')]).toEqual([1, 1]);
  expect(kit.textarea.value).toContain('<astl-drop id="drop-1" answer="a" bank="bank-1"></astl-drop>');
  expect(kit.adapter.getSelection()).toEqual({ id: 'drop-1', tag: 'astl-drop' });
  await insertAfter(kit, 'Pies ');
  expect([pageOf('drop-2'), pageOf('bank-2')]).toEqual([2, 2]);
  expect(kit.textarea.value).toContain('<astl-drop id="drop-2" answer="a" bank="bank-2"></astl-drop>');
  expect(authoring.engine.validate(kit.textarea.value).issues).toEqual([]);
});
