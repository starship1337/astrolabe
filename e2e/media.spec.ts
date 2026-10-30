/**
 * Video and audio under the strict Content Security Policy of the security checklist, with what media need on top:
 * `media-src` for files and `frame-src` for the players of YouTube and Vimeo. A provider video loads nothing from its
 * provider before Play, then only its privacy-friendly player (stubbed here: no request leaves the machine). The
 * fixtures name their media on `FIXTURE_ASSETS`; here they are the fixture folders' files, served on
 * the page's origin with their media types.
 */
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { FIXTURE_ASSETS } from '../packages/components/src/testing/assets.js';
import { STATIC_ORIGIN } from './support/env.js';
import { readFixture, repoRoot } from './support/fixtures.mjs';
import { focused, player, screenshots, waitReady } from './support/player.js';

const CHECKLIST =
  "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'self'";
/** The same, plus what the reference of `<astl-video>` and `<astl-audio>` asks for. */
const MEDIA = `${CHECKLIST}; media-src 'self'; frame-src https://www.youtube-nocookie.com https://player.vimeo.com`;
const SERVED = '/packages/components/src/';
const CDN = '/packages/astrolabe/dist/cdn/astrolabe.js';
const PLAYERS = /^https:\/\/(?:www\.youtube-nocookie\.com|player\.vimeo\.com)\//;
const TYPES: Readonly<Record<string, string>> = { webm: 'video/webm', vtt: 'text/vtt', mp3: 'audio/mpeg' };

const pageWith = (source: string) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Media</title>
    <script type="module" src="${CDN}"></script>
  </head>
  <body>
    <astl-player locale="en">${source}</astl-player>
  </body>
</html>`;

/**
 * Serves `source` in a page under `policy`, the media files of the repository with their types, and a stub for each
 * provider's player; any other address outside the page's origin fails. Returns every address the page asked for.
 */
async function mediaPage(page: Page, path: string, source: string, policy = MEDIA): Promise<string[]> {
  const asked: string[] = [];
  page.on('request', (request) => asked.push(request.url()));
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === STATIC_ORIGIN && url.pathname === path) {
      return route.fulfill({
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': policy },
        body: pageWith(source),
      });
    }
    const type = TYPES[url.pathname.split('.').at(-1) ?? ''];
    if (url.origin === STATIC_ORIGIN && type !== undefined) {
      return route.fulfill({ path: join(repoRoot, decodeURIComponent(url.pathname)), contentType: type });
    }
    if (url.origin === STATIC_ORIGIN) return route.continue();
    if (PLAYERS.test(url.href)) {
      return route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<!doctype html><title>Player</title>',
      });
    }
    return route.abort();
  });
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { cspViolations: string[] }).cspViolations = seen;
    document.addEventListener('securitypolicyviolation', (event) =>
      seen.push(`${event.effectiveDirective}: ${event.blockedURI || 'inline'}`),
    );
  });
  await page.goto(`${STATIC_ORIGIN}${path}`);
  await waitReady(page);
  return asked;
}

const violations = (page: Page) =>
  page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations);
const outside = (asked: readonly string[]) => asked.filter((url) => !url.startsWith(`${STATIC_ORIGIN}/`));

/** Tabs until a control of `kind` (as the components' e2e drivers name them) has the focus. */
async function tabTo(page: Page, kind: string): Promise<void> {
  for (let step = 0; step < 40; step++) {
    await page.keyboard.press('Tab');
    if ((await focused(page)).kind === kind) return;
  }
  throw new Error(`no ${kind} took the focus`);
}

// Gherkin "[student] privacy-friendly video" (e2e: every request of the page).
test('Given a YouTube and a Vimeo video under a strict CSP, When a student presses Play on each, Then nothing loads from a provider before, and only its privacy-friendly player after', async ({
  page,
}) => {
  const asked = await mediaPage(
    page,
    '/media/providers.html',
    readFixture('video', 'video-providers').source,
  );
  await expect(player(page).getByRole('button', { name: 'Play How bees make honey' })).toBeVisible();
  expect(outside(asked), 'before Play').toEqual([]);

  await tabTo(page, 'video-play');
  await page.keyboard.press('Enter');
  await expect(player(page).locator('astl-video iframe')).toHaveCount(1);
  await expect
    .poll(() => outside(asked))
    .toEqual(['https://www.youtube-nocookie.com/embed/Bq7mT2kWx4E?autoplay=1']);
  // The provider's frame has the focus: the student goes on in its player.
  expect(await focused(page)).toMatchObject({ tag: 'astl-video', localName: 'iframe' });

  await tabTo(page, 'video-play');
  await page.keyboard.press('Enter');
  await expect(player(page).locator('astl-video iframe')).toHaveCount(2);
  await expect
    .poll(() => outside(asked).slice(1))
    .toEqual(['https://player.vimeo.com/video/312345678?autoplay=1&dnt=1']);
  expect(await violations(page)).toEqual([]);
  await screenshots(page, 'media-providers-playing');
});

test("Given the checklist's CSP without frame-src, When a student presses Play, Then the browser blocks the provider's player: the policy needs frame-src", async ({
  page,
}) => {
  const source = readFixture('video', 'video-providers').source;
  const asked = await mediaPage(page, '/media/no-frame-src.html', source, CHECKLIST);
  await tabTo(page, 'video-play');
  await page.keyboard.press('Enter');
  await expect
    .poll(() => violations(page))
    .toEqual([expect.stringMatching(/^frame-src: https:\/\/www\.youtube-nocookie\.com/)]);
  expect(outside(asked)).toEqual([]);
});

test('Given a video file with captions and an audio with a transcript under the strict CSP, When a student plays them from the keyboard, Then the files and captions load from the page origin, captions show and the transcript opens', async ({
  page,
}) => {
  const fixtures = ['video-file', 'audio-basic'].map((name) => readFixture(name.split('-')[0] ?? '', name));
  const source = fixtures
    .map((f) => f.source.replaceAll(FIXTURE_ASSETS, `${STATIC_ORIGIN}${SERVED}`))
    .join('')
    // One document: the second source's root goes.
    .replace(/<\/astl-doc>\s*<astl-doc lang="en">/, '');
  const asked = await mediaPage(page, '/media/files.html', source);
  // Before Play the players load the files' metadata (their length), from the page's origin.
  const audio = player(page).locator('.canvas astl-audio audio');
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.readyState)).toBeGreaterThan(0);

  await tabTo(page, 'video-player');
  await page.keyboard.press('Space');
  const video = player(page).locator('astl-video video');
  // Playing: not how far it got, which a loaded machine slows down.
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(false);
  await expect
    .poll(() =>
      video.evaluate((v: HTMLVideoElement) => [v.textTracks[0]?.mode, v.textTracks[0]?.cues?.length]),
    )
    .toEqual(['showing', 3]);
  await video.evaluate((v: HTMLVideoElement) => {
    v.pause();
    v.currentTime = 1;
  });

  await tabTo(page, 'transcript');
  await page.keyboard.press('Enter');
  // The view's transcript: the page's own source (HTML with answers) stays inert in the player.
  const transcript = player(page).locator('.canvas astl-audio astl-transcript');
  await expect(transcript).toBeVisible();
  expect((await transcript.innerText()).split('\n')).toEqual([
    'Anna: Good morning! Two rolls, please.',
    'Baker: Here you are. Anything else?',
    'Anna: No, thank you. Have a nice day!',
  ]);
  expect(outside(asked)).toEqual([]);
  const media = asked.filter((url) => /\.(webm|vtt)$/.test(url)).map((url) => new URL(url).pathname);
  expect([...new Set(media)].sort()).toEqual([
    `${SERVED}video/fixtures/video-file/ramp.en.vtt`,
    `${SERVED}video/fixtures/video-file/ramp.webm`,
  ]);
  expect(await violations(page)).toEqual([]);
  await screenshots(page, 'media-files-playing');
});
