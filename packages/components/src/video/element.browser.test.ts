/**
 * `<astl-video>` in a real player, for what the fixture matrix does not see: the Play button of a provider video and
 * the frame it puts in its place (the provider's sites are blocked here: nothing reaches them), and the browser's
 * player of a file with its captions on. What loads from where, under a strict CSP, is e2e/media.spec.ts.
 */
import { PRACTICE_POLICY, TEST_POLICY } from '@astrolabe/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { expectNoSeriousViolations } from '../../../player/src/testing/invariants.js';
import { type Mounted, mountPlayer, settle } from '../matrix/testing/player.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';

const models = await fixtureModels();
const byName = (name: string) => models.find((m) => m.name === name) as FixtureModel;

beforeAll(async () => {
  await cdp().send('Network.enable');
  await cdp().send('Network.setBlockedURLs', { urls: ['*youtube*', '*vimeo*'] });
});

afterAll(async () => {
  await cdp().send('Network.setBlockedURLs', { urls: [] });
});

afterEach(() => {
  document.body.replaceChildren();
});

const open = (name: string, locale = 'en', policy = PRACTICE_POLICY) =>
  mountPlayer(byName(name), { locale, theme: 'light', width: 768, policy });
const videos = (mounted: Mounted) =>
  [...mounted.elements.values()].filter((el) => el.localName === 'astl-video') as HTMLElement[];
const shadow = (el: HTMLElement) => el.shadowRoot as ShadowRoot;
const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('a YouTube or Vimeo video', () => {
  // Gherkin "[student] privacy-friendly video" (component level; the requests themselves: e2e/media.spec.ts).
  it('is a Play button named by the title that says what it loads, and nothing of the provider before Play', async () => {
    const mounted = await open('video-providers');
    const [bees, flowers] = videos(mounted) as [HTMLElement, HTMLElement];
    await expect
      .element(page.getByRole('button', { name: 'Play How bees make honey' }))
      .toHaveAccessibleDescription('Loads the YouTube player');
    await expect
      .element(page.getByRole('button', { name: 'Play A flower opens in the morning' }))
      .toHaveAccessibleDescription('Loads the Vimeo player');
    for (const video of [bees, flowers]) {
      expect(shadow(video).querySelector('iframe')).toBeNull();
      // Nothing of the provider in its shadow tree either: no address, no thumbnail, no script.
      expect(shadow(video).innerHTML).not.toMatch(/https?:|\/\//);
      expect(shadow(video).querySelectorAll('iframe, img, script, link')).toHaveLength(0);
    }
    await expectNoSeriousViolations(mounted.host);
  });

  it("puts the provider's privacy-friendly player in its place on Play, sandboxed and titled, and gives it the focus", async () => {
    const mounted = await open('video-providers');
    const [bees, flowers] = videos(mounted) as [HTMLElement, HTMLElement];
    (shadow(bees).querySelector('[part~="play"]') as HTMLElement).focus();
    await userEvent.keyboard('{Enter}');
    await settle(mounted);
    const frame = shadow(bees).querySelector('iframe') as HTMLIFrameElement;
    expect({
      src: frame.getAttribute('src'),
      title: frame.title,
      sandbox: frame.getAttribute('sandbox'),
      allow: frame.getAttribute('allow'),
      referrer: frame.getAttribute('referrerpolicy'),
    }).toEqual({
      src: 'https://www.youtube-nocookie.com/embed/Bq7mT2kWx4E?autoplay=1',
      title: 'How bees make honey',
      sandbox: 'allow-scripts allow-same-origin',
      allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture',
      referrer: 'strict-origin-when-cross-origin',
    });
    expect(shadow(bees).activeElement).toBe(frame);
    expect(shadow(bees).querySelector('[part~="play"]')).toBeNull();
    // The title stays above the player; the other video still waits for its Play.
    expect(text(shadow(bees).querySelector('[part~="title"]'))).toBe('How bees make honey');
    expect(shadow(flowers).querySelector('iframe')).toBeNull();
    await userEvent.click(shadow(flowers).querySelector('[part~="play"]') as HTMLElement);
    await settle(mounted);
    expect(shadow(flowers).querySelector('iframe')?.getAttribute('src')).toBe(
      'https://player.vimeo.com/video/312345678?autoplay=1&dnt=1',
    );
    await expectNoSeriousViolations(mounted.host);
  });

  it('speaks the UI language, keeps the title in the content language, and still plays once handed in', async () => {
    const mounted = await open('video-polish', 'pl', TEST_POLICY);
    mounted.player.setAnswers({});
    await mounted.player.submit();
    await settle(mounted);
    const [, slow] = videos(mounted) as [HTMLElement, HTMLElement];
    const play = shadow(slow).querySelector('[part~="play"]') as HTMLButtonElement;
    expect([
      text(play.querySelector('.play')),
      text(shadow(slow).querySelector('.loads')),
      play.lang,
    ]).toEqual(['Odtwórz', 'Wczytuje odtwarzacz Vimeo', 'pl']);
    expect(slow.closest('[lang]')?.getAttribute('lang')).toBe('pl');
    expect(play.disabled).toBe(false);
    play.click();
    await settle(mounted);
    expect(shadow(slow).querySelector('iframe')).not.toBeNull();
  });

  it('shows its focus ring, and fills the column at 16:9 with a large target', async () => {
    const mounted = await open('video-providers');
    const [bees] = videos(mounted) as [HTMLElement];
    const play = shadow(bees).querySelector('[part~="play"]') as HTMLButtonElement;
    mounted.start.focus();
    for (let i = 0; i < 8 && shadow(bees).activeElement !== play; i++) await userEvent.keyboard('{Tab}');
    expect(shadow(bees).activeElement).toBe(play);
    expect(getComputedStyle(play).outlineStyle).toBe('solid');
    const box = play.getBoundingClientRect();
    expect(Math.round(box.width)).toBe(Math.round(bees.getBoundingClientRect().width));
    expect(box.width / box.height).toBeCloseTo(16 / 9, 1);
  });
});

describe('a video file', () => {
  it("plays in the browser's player, labelled by the title, loading nothing before Play, captions on", async () => {
    const mounted = await open('video-file');
    const [ramp] = videos(mounted) as [HTMLElement];
    const video = shadow(ramp).querySelector('video') as HTMLVideoElement;
    expect({
      controls: video.controls,
      preload: video.preload,
      poster: video.poster,
      crossorigin: video.getAttribute('crossorigin'),
      name: text(shadow(ramp).getElementById(video.getAttribute('aria-labelledby') ?? '')),
      // Nothing fetched or loading: no data, no resource picked yet.
      loaded:
        video.readyState !== 0 ||
        video.networkState === HTMLMediaElement.NETWORK_LOADING ||
        video.currentSrc !== '',
    }).toEqual({
      controls: true,
      preload: 'none',
      poster: 'https://assets.astrolabe.test/video/fixtures/video-file/ramp.svg',
      crossorigin: 'anonymous',
      name: 'A ball rolls down a ramp',
      loaded: false,
    });
    const track = video.querySelector('track') as HTMLTrackElement;
    expect([track.kind, track.srclang, track.label, track.default]).toEqual([
      'captions',
      'en',
      'English',
      true,
    ]);
    await expect.poll(() => video.textTracks[0]?.mode).toBe('showing');
    await expectNoSeriousViolations(mounted.host);
  });

  it('names the captions in the UI language, in their own language, and loads a file without captions plainly', async () => {
    const polish = await open('video-polish', 'en');
    const [rownia] = videos(polish) as [HTMLElement];
    const track = shadow(rownia).querySelector('track') as HTMLTrackElement;
    expect([track.srclang, track.label]).toEqual(['pl', 'Polish']);
    document.body.replaceChildren();
    const inPolish = await open('video-file', 'pl');
    expect(shadow(videos(inPolish)[0] as HTMLElement).querySelector('track')?.label).toBe('angielski');
    document.body.replaceChildren();
    const minimal = await open('video-minimal');
    const video = shadow(videos(minimal)[0] as HTMLElement).querySelector('video') as HTMLVideoElement;
    expect([
      video.querySelector('track'),
      video.hasAttribute('crossorigin'),
      video.hasAttribute('poster'),
    ]).toEqual([null, false, false]);
  });
});
