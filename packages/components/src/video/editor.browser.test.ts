/**
 * Authoring a video with the kit: the default template and the "Watch, then answer" starter from the grouped insert
 * menu in English and Polish, the inspector's fields, a pasted YouTube link (the brief's [author] scenario: the view
 * keeps the id, a link to another site is refused with a message) and the preview. The starter in `<astl-editor>`:
 * starter.browser.test.ts.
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

async function caretAt(kit: Kit, at: number): Promise<void> {
  kit.textarea.focus();
  kit.textarea.setSelectionRange(at, at);
  kit.textarea.dispatchEvent(new Event('select'));
  await settle(kit);
}

const codes = (kit: Kit, locale = 'en') =>
  authoringFor(locale)
    .validate(kit.textarea.value)
    .issues.map((i) => i.code);
const menuItem = (kit: Kit, template?: string) =>
  root(kit.menu).querySelector(
    template === undefined
      ? '[data-tag="astl-video"]:not([data-template])'
      : `[data-tag="astl-video"][data-template="${template}"]`,
  ) as HTMLElement;

describe('a video in the authoring kit', () => {
  it('inserts its default template and the "Watch, then answer" starter from their groups, in English and Polish', async () => {
    for (const [locale, components, exercises, title] of [
      ['en', 'Components', 'Exercises', 'Title of the video'],
      ['pl', 'Elementy', 'Ćwiczenia', 'Tytuł filmu'],
    ] as const) {
      const kit = await mountKit(EMPTY(locale), { authoring: authoringFor(locale), width: 640 });
      expect(text(menuItem(kit).closest('[role="group"]')?.querySelector('h3')), locale).toBe(components);
      const starter = menuItem(kit, 'watch-then-answer');
      expect(text(starter.closest('[role="group"]')?.querySelector('h3')), locale).toBe(exercises);
      await caretAt(kit, EMPTY(locale).indexOf('\n') + 1);
      menuItem(kit).click();
      expect(kit.textarea.value, locale).toContain(`<astl-video id="video-1" label="${title}"></astl-video>`);
      // Until the author gives a video, the issues say what is missing.
      expect(codes(kit, locale), locale).toEqual(['VIDEO_SOURCE_MISSING']);
      expectTargets(root(kit.menu), 'menu');
      document.body.replaceChildren();
    }
    const kit = await mountKit(EMPTY('en'), { authoring: authoringFor('en'), width: 640 });
    await caretAt(kit, EMPTY('en').indexOf('\n') + 1);
    menuItem(kit, 'watch-then-answer').click();
    await settle(kit);
    expect(kit.textarea.value).toBe(
      '<astl-doc lang="en">\n' +
        '<h3>Honey bees</h3><p>Watch the video, then complete the sentence below it.</p>' +
        '<astl-callout id="callout-1" kind="tip"><p>You can watch the video as many times as you like.</p></astl-callout>' +
        '<astl-video id="video-1" label="How bees make honey" youtube="https://youtu.be/Bq7mT2kWx4E"></astl-video>' +
        '<p>Bees make honey from the nectar of <astl-gap id="gap-1" answer="flowers"></astl-gap>.</p></astl-doc>',
    );
    expect(codes(kit)).toEqual([]);
    document.body.replaceChildren();

    // After existing content the starter still makes a valid exercise (it opens no page of its own).
    const after = await mountKit('<astl-doc lang="en">\n<p>Before.</p>\n</astl-doc>', {
      authoring: authoringFor('en'),
      width: 640,
    });
    await caretAt(after, '<astl-doc lang="en">\n<p>Before.</p>\n'.length);
    menuItem(after, 'watch-then-answer').click();
    await settle(after);
    expect(after.textarea.value).toContain('<p>Before.</p>');
    expect(codes(after)).toEqual([]);
  });

  // Gherkin "[author] paste a link" (component level: the inspector, the issues and the preview).
  it('keeps the id of a pasted YouTube link for students, and refuses a link to another site with a message', async () => {
    const kit = await mountKit(
      '<astl-doc lang="en">\n  <astl-video id="v1" label="How bees make honey"></astl-video>\n</astl-doc>',
      { authoring: authoringFor('en'), width: 480 },
    );
    kit.adapter.select('v1');
    await settle(kit);
    const inspector = root(kit.inspector);
    expect(text(inspector.querySelector('h2'))).toBe('Video');
    expect(inspector.querySelector('h2')?.getAttribute('data-id')).toBe('v1');
    const labels = [...inspector.querySelectorAll('.field > label')].map(text);
    expect(labels).toEqual([
      'Title',
      'YouTube link',
      'Vimeo link',
      'Video file (mp4 or webm)',
      'Poster (optional)',
      'Captions (WebVTT file)',
      'Language of the captions',
    ]);
    const youtube = inspector.querySelector('[data-name="youtube"]') as HTMLInputElement;
    await userEvent.fill(youtube, 'https://youtu.be/dQw4w9WgXcQ?t=42');
    expect(kit.adapter.getElement('v1')).toContain('youtube="https://youtu.be/dQw4w9WgXcQ?t=42"');
    expect(codes(kit)).toEqual([]);
    await kit.preview.refresh();
    await waitFor(() => kit.preview.state === 'ready');
    const player = kit.preview.player as AstlPlayer;
    const video = root(player).querySelector('astl-video') as HTMLElement;
    expect(video.getAttribute('youtube')).toBe('dQw4w9WgXcQ');
    expect(video.shadowRoot?.querySelector('[part~="play"]')?.getAttribute('aria-labelledby')).toBe(
      'play title',
    );

    await userEvent.fill(youtube, 'https://www.example.org/watch?v=dQw4w9WgXcQ');
    expect(codes(kit)).toEqual(['VIDEO_LINK_INVALID']);
    await kit.issues.validate();
    await settle(kit);
    expect(text(root(kit.issues).querySelector('li[data-code="VIDEO_LINK_INVALID"] .message'))).toBe(
      'Video 1: “https://www.example.org/watch?v=dQw4w9WgXcQ” is neither a YouTube link nor a video id. Paste the link of a video on YouTube.',
    );
    await kit.preview.refresh();
    expect(kit.preview.state).toBe('invalid');
    expectNoOverflow(kit);
    await expectNoSeriousViolations(kit.inspector);
  });
});
