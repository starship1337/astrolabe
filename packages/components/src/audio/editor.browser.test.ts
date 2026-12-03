/**
 * Authoring an audio with the kit: the default template from the grouped insert menu in English and Polish, the
 * file's address and the transcript in the inspector (a text area: its line breaks stay), and the preview, where the
 * student opens the transcript.
 */
import type { AstlPlayer } from '@astl/player';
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
  waitFor,
} from '../../../editor/src/testing/kit.js';
import { expectNoSeriousViolations } from '../../../player/src/testing/invariants.js';

const EMPTY = (lang: string) => `<astl-doc lang="${lang}">\n</astl-doc>`;

afterEach(() => {
  document.body.replaceChildren();
});

const codes = (kit: Kit, locale = 'en') =>
  authoringFor(locale)
    .validate(kit.textarea.value)
    .issues.map((i) => i.code);

async function insertAudio(kit: Kit, source: string): Promise<void> {
  const at = source.indexOf('\n') + 1;
  kit.textarea.focus();
  kit.textarea.setSelectionRange(at, at);
  kit.textarea.dispatchEvent(new Event('select'));
  await settle(kit);
  (root(kit.menu).querySelector('[data-tag="astl-audio"]:not([data-template])') as HTMLElement).click();
  await settle(kit);
}

describe('an audio in the authoring kit', () => {
  it('inserts its default template from the Components group, in English and Polish', async () => {
    for (const [locale, group, inserted] of [
      [
        'en',
        'Components',
        '<astl-audio id="audio-1" label="Title of the recording"><astl-transcript>Type what is said in the recording.</astl-transcript></astl-audio>',
      ],
      [
        'pl',
        'Elementy',
        '<astl-audio id="audio-1" label="Tytuł nagrania"><astl-transcript>Wpisz, co słychać w nagraniu.</astl-transcript></astl-audio>',
      ],
    ] as const) {
      const kit = await mountKit(EMPTY(locale), { authoring: authoringFor(locale), width: 640 });
      const item = root(kit.menu).querySelector(
        '[data-tag="astl-audio"]:not([data-template])',
      ) as HTMLElement;
      expect(text(item.closest('[role="group"]')?.querySelector('h3')), locale).toBe(group);
      await insertAudio(kit, EMPTY(locale));
      expect(kit.textarea.value, locale).toContain(inserted);
      // Until the author gives the file, the engine says it is required.
      expect(codes(kit, locale), locale).toEqual(['ATTRIBUTE_REQUIRED']);
      document.body.replaceChildren();
    }
  });

  it('takes the file and a transcript of several lines in the inspector, and previews them', async () => {
    const kit = await mountKit(EMPTY('en'), { authoring: authoringFor('en'), width: 480 });
    await insertAudio(kit, EMPTY('en'));
    const inspector = root(kit.inspector);
    expect(text(inspector.querySelector('h2'))).toBe('Audio');
    expect(inspector.querySelector('h2')?.getAttribute('data-id')).toBe('audio-1');
    await userEvent.fill(
      inspector.querySelector('[data-name="src"]') as HTMLInputElement,
      'https://media.example.org/bakery.mp3',
    );
    const area = inspector.querySelector(
      'fieldset[data-tag="astl-transcript"] textarea',
    ) as HTMLTextAreaElement;
    expect(text(inspector.querySelector('fieldset[data-tag="astl-transcript"] legend'))).toBe('Transcript');
    await userEvent.fill(area, '');
    await userEvent.keyboard('Anna: Good morning!{Enter}Baker: Hello.');
    expect(kit.adapter.getElement('audio-1')).toBe(
      '<astl-audio id="audio-1" label="Title of the recording" src="https://media.example.org/bakery.mp3">' +
        '<astl-transcript>Anna: Good morning!\nBaker: Hello.</astl-transcript></astl-audio>',
    );
    expect(codes(kit)).toEqual([]);
    expectTargets(inspector, 'inspector', { buttons: 24 });
    expectNoOverflow(kit);
    await expectNoSeriousViolations(kit.inspector);

    await kit.preview.refresh();
    await waitFor(() => kit.preview.state === 'ready');
    const player = kit.preview.player as AstlPlayer;
    const audio = root(player).querySelector('astl-audio') as HTMLElement;
    const summary = audio.shadowRoot?.querySelector('summary') as HTMLElement;
    await userEvent.click(summary);
    const transcript = audio.querySelector('astl-transcript') as HTMLElement;
    await waitFor(() => transcript.getClientRects().length > 0);
    expect(transcript.innerText.split('\n')).toEqual(['Anna: Good morning!', 'Baker: Hello.']);
  });
});
