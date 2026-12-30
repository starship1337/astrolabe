/**
 * Music's card in the kit over a plain text field, where nothing else on the page draws music: it draws the notes by
 * itself. The rest of the card is tested on the built-in surface (`editor-tiptap/src/music.browser.test.ts`).
 */
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { authoringFor, mountKit, root, settle, waitFor } from './testing/kit.js';

const RHYTHM = 'M:2/4\nL:1/4\nB z |]';

afterEach(() => {
  document.body.replaceChildren();
});

it('Given music in a text field, When the author goes to it, Then its card shows it drawn and described, and follows the notes', async () => {
  expect(customElements.get('astl-music')).toBeUndefined();
  const source = `<astl-doc lang="en"><p>Clap it: <astl-music id="m1" kind="rhythm">${RHYTHM}</astl-music></p></astl-doc>`;
  const kit = await mountKit(source, { authoring: authoringFor('en') });
  kit.adapter.select('m1');
  await settle(kit);
  const card = root(kit.inspector);
  const preview = () => card.querySelector('.preview astl-music');
  const drawn = () => preview()?.shadowRoot?.querySelector('svg')?.innerHTML || null;
  const before = await waitFor(drawn);
  expect(preview()?.getAttribute('aria-label')).toBe('Rhythm, 2/4 time. Quarter note, quarter rest');
  const field = card.querySelector<HTMLTextAreaElement>('textarea[data-name="music"]') as HTMLTextAreaElement;
  await userEvent.fill(field, 'M:3/4\nL:1/4\nB B B | B z B |]');
  await settle(kit);
  await waitFor(() => drawn() !== before);
  expect(preview()?.getAttribute('aria-label')).toMatch(/^Rhythm, 3\/4 time/);
});
