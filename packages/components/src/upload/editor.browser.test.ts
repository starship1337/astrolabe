/**
 * Authoring a question answered with a file: the default template and the starter from the grouped insert menu, in
 * English and Polish, what the inspector writes (what can be attached and how large), and the preview, where files are
 * off until the host gives it a place for them.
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
  `<astl-doc lang="en">\n  <astl-upload id="leaf"${attrs}><astl-prompt>Press a leaf and take a photo of it.</astl-prompt></astl-upload>\n</astl-doc>`;

afterEach(() => document.body.replaceChildren());

async function caretAt(kit: Kit, needle: string): Promise<void> {
  const at = kit.textarea.value.indexOf(needle);
  kit.textarea.focus();
  kit.textarea.setSelectionRange(at, at);
  kit.textarea.dispatchEvent(new Event('select'));
  await settle(kit);
}

/** The inspector of `<astl-upload id="leaf">` with these attributes, its fields and what it writes. */
async function inspected(attrs: string, locale = 'en') {
  const kit = await mountKit(doc(attrs), { authoring: authoringFor(locale), width: 640 });
  await caretAt(kit, 'Press a leaf');
  const shadow = root(kit.inspector);
  const kinds = () => [...shadow.querySelectorAll<HTMLInputElement>('fieldset[data-name="accept"] input')];
  return {
    kit,
    shadow,
    kinds,
    /** Each checkbox: ticked or not, and whether it can change. */
    states: () => kinds().map((box) => [box.value, box.checked, box.disabled]),
    max: () => shadow.querySelector('[data-name="max"]') as HTMLInputElement,
    tag: () => kit.adapter.getElement('leaf')?.split('>')[0],
    codes: () =>
      authoringFor('en')
        .validate(kit.textarea.value)
        .issues.map((issue) => issue.code),
  };
}

describe('a photo or a file in the insert menu', () => {
  it.each([
    ['en', 'Components', 'Photo or file', 'Exercises', 'A photo of your work'],
    ['pl', 'Elementy', 'Zdjęcie albo plik', 'Ćwiczenia', 'Zdjęcie własnej pracy'],
  ])(
    'is a component and a starter, both without issues (%s)',
    async (locale, group, label, starters, named) => {
      const kit = await mountKit(START, { authoring: authoringFor(locale), width: 640 });
      const button = (selector: string) => root(kit.menu).querySelector(selector) as HTMLButtonElement;
      const item = button('[data-tag="astl-upload"]:not([data-template])');
      const starter = button('[data-template="photo-of-a-model"]');
      const read = (one: HTMLElement) => [
        text(one.closest('[role="group"]')?.querySelector('h3')),
        text(one.querySelector('.label')),
      ];
      expect([read(item), read(starter)]).toEqual([
        [group, label],
        [starters, named],
      ]);
      for (const one of [item, starter]) {
        await caretAt(kit, '</astl-doc>');
        one.click();
        await settle(kit);
      }
      const source = kit.textarea.value;
      expect(
        [...source.matchAll(/<astl-upload id="([^"]*)"( accept="image")?>/g)].map(([tag]) => tag),
      ).toEqual(['<astl-upload id="upload-1">', '<astl-upload id="upload-2" accept="image">']);
      expect(authoringFor(locale).validate(source).issues).toEqual([]);
    },
  );
});

describe('a photo or a file in the inspector', () => {
  it('has what can be attached and the largest file, both from the source, and says where files work', async () => {
    const { kit, shadow, states, max } = await inspected(' accept="image" max="3"');
    expect(text(shadow.querySelector('h2'))).toBe('Photo or file');
    expect(states()).toEqual([
      ['image', true, true],
      ['pdf', false, false],
    ]);
    expect(max().value).toBe('3');
    expect(text(shadow.querySelector('form') ?? shadow.querySelector('section'))).toContain(
      'Files work only on a page that has a place to keep them.',
    );
    expectTargets(shadow, 'inspector', { buttons: 24 });
    expectNoOverflow(kit);
    await expectNoSeriousViolations(kit.inspector);
  });

  it('writes what is ticked, never an empty list, and the limit once its field is left', async () => {
    const { kit, kinds, states, max, tag, codes } = await inspected('');
    expect(states()).toEqual([
      ['image', true, false],
      ['pdf', true, false],
    ]);
    kinds()[0]?.focus();
    await userEvent.keyboard(' ');
    await settle(kit);
    expect(tag()).toBe('<astl-upload id="leaf" accept="pdf"');
    // The last one stays: a question that takes nothing is no question.
    expect(states()).toEqual([
      ['image', false, false],
      ['pdf', true, true],
    ]);
    await userEvent.fill(max(), '25');
    await userEvent.tab();
    await settle(kit);
    expect(tag()).toBe('<astl-upload id="leaf" accept="pdf" max="25"');
    expect(codes()).toEqual([]);
  });
});

describe('a photo or a file in the preview', () => {
  it('says that files are off; with the place for them a host gives the preview, an author tries one', async () => {
    const kit = await mountKit(doc(''), { authoring: authoringFor('en'), width: 640 });
    const played = async () => {
      await kit.preview.refresh();
      await waitFor(() => kit.preview.state === 'ready');
      const player = kit.preview.player as AstlPlayer;
      return root(root(player).querySelector('astl-upload') as HTMLElement);
    };
    const off = await played();
    expect(text(off.querySelector('.zone'))).toMatch(/^Files cannot be attached here\./);
    const files = testFiles();
    kit.preview.fileStore = files;
    await expect.poll(() => off.querySelectorAll('button').length).toBeGreaterThan(0);
    const input = off.querySelector('input[type="file"]') as HTMLInputElement;
    await userEvent.upload(input, new File(['%PDF-1.7\n'], 'leaf.pdf', { type: 'application/pdf' }));
    await expect.poll(() => text(off.querySelector('.done'))).toBe('The file is attached.');
    expect([...files.kept.keys()]).toEqual(['files/leaf.pdf']);
    // Played again it starts over, still with a place for files.
    const again = await played();
    expect(again.querySelector('.done')).toBeNull();
    expect(again.querySelectorAll('button').length).toBeGreaterThan(0);
  });
});
