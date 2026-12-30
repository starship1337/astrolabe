/**
 * Authoring a question answered with a recording: the default template and the starter from the grouped insert menu, in
 * English and Polish, the limit in the inspector, and the preview, where recordings are off until the host gives it a
 * place for them.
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
import { testFiles } from '../testing/files.js';

const START = '<astl-doc lang="en">\n  <p>Answer the question below.</p>\n</astl-doc>';
const doc = (attrs: string): string =>
  `<astl-doc lang="en">\n  <astl-recording id="song"${attrs}><astl-prompt>Sing the refrain.</astl-prompt></astl-recording>\n</astl-doc>`;

afterEach(() => document.body.replaceChildren());

async function caretAt(kit: Kit, needle: string): Promise<void> {
  const at = kit.textarea.value.indexOf(needle);
  kit.textarea.focus();
  kit.textarea.setSelectionRange(at, at);
  kit.textarea.dispatchEvent(new Event('select'));
  await settle(kit);
}

describe('a recording in the insert menu', () => {
  it.each([
    ['en', 'Components', 'Voice recording', 'Exercises', 'Reading aloud'],
    ['pl', 'Elementy', 'Nagranie głosu', 'Ćwiczenia', 'Czytanie na głos'],
  ])(
    'is a component and a starter, both without issues (%s)',
    async (locale, group, label, starters, named) => {
      const kit = await mountKit(START, { authoring: authoringFor(locale), width: 640 });
      const button = (selector: string) => root(kit.menu).querySelector(selector) as HTMLButtonElement;
      const item = button('[data-tag="astl-recording"]:not([data-template])');
      const starter = button('[data-template="reading-aloud"]');
      const read = (one: HTMLElement) => [
        text(one.closest('[role="group"]')?.querySelector('h3')),
        text(one.querySelector('.label')),
      ];
      expect([read(item), read(starter)]).toEqual([
        [group, label],
        [starters, named],
      ]);
      // A sign of its own, not the one of a type without any.
      expect(item.querySelector('svg path')?.getAttribute('d')).toMatch(/^M10 2\.8a2\.6/);
      for (const one of [item, starter]) {
        await caretAt(kit, '</astl-doc>');
        one.click();
        await settle(kit);
      }
      const source = kit.textarea.value;
      expect([...source.matchAll(/<astl-recording [^>]*>/g)].map(([tag]) => tag)).toEqual([
        '<astl-recording id="recording-1">',
        '<astl-recording id="recording-2" max="30">',
      ]);
      expect(authoringFor(locale).validate(source).issues).toEqual([]);
    },
  );
});

describe('a recording in the inspector', () => {
  it('has the longest recording, from the source and back, and says where recordings work', async () => {
    const kit = await mountKit(doc(' max="90"'), { authoring: authoringFor('en'), width: 640 });
    await caretAt(kit, 'Sing the refrain');
    const shadow = root(kit.inspector);
    const max = shadow.querySelector('[data-name="max"]') as HTMLInputElement;
    expect([text(shadow.querySelector('h2')), max.value]).toEqual(['Voice recording', '90']);
    expect(text(shadow.querySelector('form') ?? shadow.querySelector('section'))).toContain(
      'Recordings work only on a page that has a place to keep them.',
    );
    expectTargets(shadow, 'inspector', { buttons: 24 });
    expectNoOverflow(kit);
    await expectNoSeriousViolations(kit.inspector);
    await userEvent.fill(max, '120');
    await userEvent.tab();
    await settle(kit);
    expect(kit.adapter.getElement('song')?.split('>')[0]).toBe('<astl-recording id="song" max="120"');
  });
});

describe('a recording in the preview', () => {
  it('says that recordings are off; with the place for them a host gives the preview, an author tries one', async () => {
    const kit = await mountKit(doc(''), { authoring: authoringFor('en'), width: 640 });
    await kit.preview.refresh();
    await waitFor(() => kit.preview.state === 'ready');
    const player = kit.preview.player as AstlPlayer;
    const played = root(root(player).querySelector('astl-recording') as HTMLElement);
    expect(text(played.querySelector('.zone'))).toMatch(/^You cannot record here\./);
    const files = testFiles();
    kit.preview.fileStore = files;
    await expect.poll(() => played.querySelectorAll('button').length).toBe(2);
    const song = (await files.open?.('files/song.wav')) as File;
    await userEvent.upload(played.querySelector('input[type="file"]') as HTMLInputElement, song);
    await expect.poll(() => played.querySelectorAll('button').length).toBe(4);
    await userEvent.click(played.querySelectorAll('button')[1] as HTMLElement);
    await expect.poll(() => text(played.querySelector('.done'))).toBe('The recording is attached.');
    expect([...files.kept.keys()]).toEqual(['files/song.wav']);
  });
});
