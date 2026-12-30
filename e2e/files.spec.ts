/**
 * A photo or a file (`<astl-upload>`) and a recording (`<astl-recording>`) as answers on a page whose server keeps files,
 * with the code the docs give a host for it (apps/docs/src/examples/files): the browser's own picker and recorder, a
 * real drag from the desktop, a real connection, and the way back after a reload. What the questions say and show in
 * each state is in their browser tests (packages/components/src/upload and recording).
 */
import { writeFile } from 'node:fs/promises';
import { expect, type Page, type Request, test } from '@playwright/test';
import { FIXTURES_ORIGIN, STATIC_ORIGIN } from './support/env.js';
import {
  confirmSubmit,
  expectNoSeriousViolations,
  expectNoSidewaysScroll,
  focused,
  LABELS,
  player,
  reach,
  waitReady,
} from './support/player.js';

interface Picked {
  readonly name: string;
  readonly mimeType: string;
  readonly buffer: Buffer;
}
const pdf = (name: string, bytes = 0): Picked => ({
  name,
  mimeType: 'application/pdf',
  buffer: Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(bytes, ' ')]),
});
/** A picture any browser shows: some of the page itself. */
const photo = async (page: Page, name: string): Promise<Picked> => ({
  name,
  mimeType: 'image/png',
  buffer: await page.screenshot({ clip: { x: 0, y: 0, width: 400, height: 300 } }),
});

/** A recording made elsewhere, `seconds` of a buzz. */
const wav = (name: string, seconds: number): Picked => {
  const [rate, bytes] = [8000, 8000 * 2 * seconds];
  const buffer = Buffer.alloc(44 + bytes);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + bytes, 4);
  buffer.write('WAVEfmt ', 8);
  for (const [at, value] of [
    [16, 16],
    [24, rate],
    [28, rate * 2],
    [40, bytes],
  ] as const)
    buffer.writeUInt32LE(value, at);
  for (const [at, value] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ] as const)
    buffer.writeUInt16LE(value, at);
  buffer.write('data', 36);
  for (let i = 0; i < bytes / 2; i++) buffer.writeInt16LE(i % 40 < 20 ? 9000 : -9000, 44 + i * 2);
  return { name, mimeType: 'audio/wav', buffer };
};

interface Visit {
  readonly mode?: 'practice' | 'test';
  /** The script that gives the player the host's store; null on a page with no place for files. */
  readonly store?: '/files.js' | '/recordings.js' | null;
  /** More headers of the page. */
  readonly headers?: Readonly<Record<string, string>>;
}
/** The exercise on the page of a host. */
async function visit(
  page: Page,
  exercise: string,
  { mode = 'practice', store = '/files.js', headers = {} }: Visit = {},
): Promise<void> {
  await page.route(`${FIXTURES_ORIGIN}/?*`, async (route) => {
    const response = await route.fetch();
    const html = (await response.text()).replace('<astl-player ', '<astl-player persist ');
    const script = `<script type="module" src="${store}"></script></head>`;
    await route.fulfill({
      response,
      headers: { ...response.headers(), ...headers },
      body: store === null ? html : html.replace('</head>', script),
    });
  });
  await page.goto(`${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise, mode })}`);
  await waitReady(page);
}

/** A question the player shows, not the source a page with the answers in it holds. */
const question = (page: Page, n = 0) =>
  player(page)
    .locator('astl-upload, astl-recording')
    .filter({ has: page.locator('.zone') })
    .nth(n);
/** What the question holds for the teacher. */
const answer = (page: Page, n = 0): Promise<string> =>
  question(page, n).evaluate((el) =>
    Object.values((el as unknown as { getAnswers(): Record<string, string> }).getAnswers()).join(),
  );
const ADDRESS = /^\/files\/[0-9a-f-]{36}$/;
/** The requests about files, as they are made. */
function toFiles(page: Page): Request[] {
  const requests: Request[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/files/') || request.method() === 'POST')
      requests.push(request);
  });
  return requests;
}
const said = (requests: readonly Request[]) =>
  requests.map((r) => `${r.method()} ${new URL(r.url()).pathname.replace(/[0-9a-f-]{36}/, '…')}`);

/** With the keyboard: Enter on the button named so opens the browser's picker, which gives `file`. */
async function pick(page: Page, button: string, file: Picked): Promise<void> {
  // Playwright takes a moment to begin to wait, and never sees a picker that a key opened before that.
  const chooser = page.waitForEvent('filechooser');
  await reach(page, button);
  await page.keyboard.press('Enter');
  expect((await chooser).isMultiple()).toBe(false);
  await (await chooser).setFiles(file);
}

test('Given a page that keeps files and only a keyboard, When a student attaches a photo, comes back after a reload, takes another and hands in, Then the picture shows each time and the teacher gets the address of the last', async ({
  page,
}) => {
  await visit(page, 'upload/upload-pages', { mode: 'test' });
  const requests = toFiles(page);
  await page.keyboard.press('Tab');
  await player(page).locator('astl-gap input').first().focus();
  await page.keyboard.type('hexagon');
  await pick(page, 'Choose a file', await photo(page, 'tile.png'));
  await expect(question(page)).toContainText('The picture is attached.');
  await expect(question(page).locator('canvas')).toBeVisible();
  await expect(question(page)).toContainText('tile.png');
  const first = await answer(page);
  expect(first).toMatch(ADDRESS);
  expect(said(requests)).toEqual(['POST /files']);
  // The button it was pressed on is gone: the focus is on the first one there is now.
  expect((await focused(page)).text).toBe('Replace');
  await expectNoSeriousViolations(page);

  await page.reload();
  await waitReady(page);
  await expect(question(page)).toContainText('tile.png');
  await expect(question(page).locator('canvas')).toBeVisible();
  expect(await answer(page)).toBe(first);
  expect(said(requests)).toEqual(['POST /files', 'GET /files/…']);

  await pick(page, 'Replace', pdf('tile.pdf'));
  // A PDF is not what this question asks for, and nothing is sent.
  await expect(question(page).getByText('“tile.pdf” cannot be attached.')).toBeVisible();
  expect(await answer(page)).toBe(first);
  await pick(page, 'Replace', await photo(page, 'honeycomb.png'));
  await expect(question(page)).toContainText('honeycomb.png');
  // On its way it has its name there already, and the first is still the answer.
  await expect.poll(() => answer(page)).not.toBe(first);
  const second = await answer(page);
  expect(second).toMatch(ADDRESS);
  // The host may forget the first once the second is there.
  await expect
    .poll(() => said(requests))
    .toEqual(['POST /files', 'GET /files/…', 'POST /files', 'DELETE /files/…']);
  expect(new URL((requests[3] as Request).url()).pathname).toBe(first);

  const submit = page.waitForRequest((request) => request.url().endsWith('/submit'));
  await reach(page, LABELS.next);
  await page.keyboard.press('Enter');
  await reach(page, LABELS.submit);
  await page.keyboard.press('Enter');
  await confirmSubmit(page);
  expect(Object.values((await submit).postDataJSON().answers)).toEqual(['hexagon', second]);
  await expect(player(page).locator('.result')).toContainText('1 answer');
});

test('Given a file dragged from the desktop, When the student drops it on the question, Then it is attached, and the page stays where it is', async ({
  page,
}, testInfo) => {
  await visit(page, 'upload/upload-basic');
  const path = testInfo.outputPath('model.png');
  await writeFile(path, (await photo(page, 'model.png')).buffer);
  const box = await question(page).boundingBox();
  if (box === null) throw new Error('no question');
  const session = await page.context().newCDPSession(page);
  const drag = (type: 'dragEnter' | 'dragOver' | 'drop', x: number, y: number) =>
    session.send('Input.dispatchDragEvent', {
      type,
      x,
      y,
      data: { items: [], files: [path], dragOperationsMask: 1 },
    });
  const zone = question(page).locator('.zone');
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await drag('dragEnter', x, y);
  await drag('dragOver', x, y);
  await expect(zone).toHaveAttribute('data-over', '');
  await drag('dragOver', x, box.y - 40);
  await expect(zone).not.toHaveAttribute('data-over');
  await drag('dragOver', x, y);
  await drag('drop', x, y);
  await expect(question(page)).toContainText('The picture is attached.');
  await expect(question(page)).toContainText('model.png');
  expect(await answer(page)).toMatch(ADDRESS);
  expect(page.url()).toContain('exercise=');
});

test('Given a file the question or the page does not take, When the student picks it, Then they read why; one over the limit is never sent', async ({
  page,
}) => {
  await visit(page, 'upload/upload-pdf');
  const requests = toFiles(page);
  const input = question(page).locator('input[type="file"]');
  await input.setInputFiles(pdf('story.pdf', 2 * 1024 ** 2));
  await expect(question(page)).toContainText('“story.pdf” is 2.1 MB. Choose a PDF of at most 2 MB.');
  expect(requests).toEqual([]);
  // The host looks into the file itself, and says so in its own words.
  await input.setInputFiles({ ...pdf('story.pdf'), buffer: Buffer.from('<h1>My story</h1>') });
  await expect(question(page)).toContainText('This is not a picture, a PDF or a recording.');
  expect(said(requests)).toEqual(['POST /files']);
  expect(await answer(page)).toBe('');
  await input.setInputFiles(pdf('story.pdf'));
  await expect(question(page)).toContainText('The file is attached.');
  expect(await answer(page)).toMatch(ADDRESS);
});

test('Given a phone whose connection breaks, When the photo does not arrive, Then "Try again" sends the same one, and "Stop" gives it up', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await visit(page, 'upload/upload-basic');
  const input = question(page).locator('input[type="file"]').last();
  await page.route('**/files', (route) => route.abort('internetdisconnected'));
  await input.setInputFiles(await photo(page, 'model.png'));
  await expect(question(page)).toContainText(
    '“model.png” was not sent. Check your connection and try again.',
  );
  await expectNoSidewaysScroll(page);
  await expectNoSeriousViolations(page);
  await page.unroute('**/files');

  // Now it takes its time: the student may stop it.
  let arrived = false;
  await page.route('**/files', async () => {
    arrived = true;
  });
  await question(page).getByRole('button', { name: 'Try again' }).tap();
  await expect(question(page).getByRole('progressbar', { name: 'Sending “model.png”.' })).toBeVisible();
  await expect.poll(() => arrived).toBe(true);
  await question(page).getByRole('button', { name: 'Stop' }).tap();
  await expect(question(page).getByRole('progressbar')).toHaveCount(0);
  expect(await answer(page)).toBe('');
  await page.unroute('**/files');

  await input.setInputFiles(await photo(page, 'model.png'));
  await expect(question(page)).toContainText('The picture is attached.');
  await expectNoSidewaysScroll(page);
  await context.close();
});

test('Given a page with no place for files, When a student opens the question, Then it says so with no button, and the hand-in asks for nothing and sends no answer', async ({
  page,
}) => {
  await visit(page, 'upload/upload-basic', { mode: 'test', store: null });
  await expect(question(page)).toContainText(
    'Files cannot be attached here. Do the work on paper and show it to your teacher.',
  );
  await expect(question(page).getByRole('button')).toHaveCount(0);
  const submit = page.waitForRequest((request) => request.url().endsWith('/submit'));
  await reach(page, LABELS.submit);
  await page.keyboard.press('Enter');
  // No question first: there was nothing to answer.
  expect((await submit).postDataJSON().answers).toEqual({});
  // HTML with answers has no place for files either until its page gives one.
  await page.goto(`${STATIC_ORIGIN}/e2e/fixtures/upload/upload-basic.html`);
  await waitReady(page);
  await expect(question(page)).toContainText('Files cannot be attached here.');
});

test('Given a page that takes recordings and only a keyboard, When a student records, listens, records again, comes back after a reload and hands in, Then the recording plays each time and the teacher gets the address of the last', async ({
  page,
}) => {
  await visit(page, 'recording/recording-pages', { mode: 'test', store: '/recordings.js' });
  const requests = toFiles(page);
  const button = (name: string) => question(page).getByRole('button', { name, exact: true });
  /** Records a second and listens to it, from the button named so. */
  const record = async (from: string) => {
    await reach(page, from);
    await page.keyboard.press('Enter');
    await expect(question(page)).toContainText('Recording');
    await expect(question(page)).toContainText('0:01 of 0:15');
    // The focus goes on to what comes next by itself.
    await expect(button('Stop')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(button('Play the recording')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(button('Pause the recording')).toBeFocused();
    await expect(button('Play the recording')).toBeFocused();
  };
  await page.keyboard.press('Tab');
  await player(page).locator('astl-gap input').first().focus();
  await page.keyboard.type('3');
  await record('Record');
  // Theirs alone until they keep it.
  expect([said(requests), await answer(page)]).toEqual([[], '']);
  await expectNoSeriousViolations(page);
  await reach(page, 'Keep the recording');
  await page.keyboard.press('Enter');
  await expect(question(page)).toContainText('The recording is attached.');
  const first = await answer(page);
  expect(first).toMatch(ADDRESS);
  expect(said(requests)).toEqual(['POST /files']);
  // The server looked into the file, and knows it for a sound.
  const { headers } = await page.evaluate(async (address) => {
    const response = await fetch(address);
    return { headers: Object.fromEntries(response.headers) };
  }, first);
  expect(headers['content-type']).toMatch(/^audio\/(mp4|webm|ogg)$/);

  requests.length = 0;
  await page.reload();
  await waitReady(page);
  await button('Play the recording').focus();
  expect(await answer(page)).toBe(first);
  expect(said(requests)).toEqual(['GET /files/…']);
  await page.keyboard.press('Enter');
  await expect(button('Pause the recording')).toBeFocused();
  await expect(button('Play the recording')).toBeFocused();

  await record('Record again');
  expect(await answer(page)).toBe(first);
  await reach(page, 'Keep the recording');
  await page.keyboard.press('Enter');
  await expect(question(page)).toContainText('The recording is attached.');
  const second = await answer(page);
  expect(second).toMatch(ADDRESS);
  expect(second).not.toBe(first);
  await expect.poll(() => said(requests)).toEqual(['GET /files/…', 'POST /files', 'DELETE /files/…']);

  const submit = page.waitForRequest((request) => request.url().endsWith('/submit'));
  await reach(page, LABELS.next);
  await page.keyboard.press('Enter');
  await reach(page, LABELS.submit);
  await page.keyboard.press('Enter');
  await confirmSubmit(page);
  expect(Object.values((await submit).postDataJSON().answers)).toEqual(['3', second]);
});

test('Given a page whose own policy forbids the microphone, When a student records on a phone, Then they read why, and a recording of theirs is listened to and kept', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await visit(page, 'recording/recording-basic', {
    store: '/recordings.js',
    headers: { 'permissions-policy': 'microphone=()' },
  });
  const requests = toFiles(page);
  const button = (name: string) => question(page).getByRole('button', { name, exact: true });
  await button('Record').tap();
  await expect(question(page)).toContainText('Your browser does not allow the microphone.');
  await expectNoSidewaysScroll(page);
  await expectNoSeriousViolations(page);

  const input = question(page).locator('input[type="file"]');
  await input.setInputFiles({ ...wav('song.wav', 1), buffer: Buffer.from('<h1>My song</h1>') });
  await expect(question(page)).toContainText('“song.wav” cannot be played here.');
  await input.setInputFiles(wav('song.wav', 2));
  await button('Play the recording').tap();
  await expect(question(page)).toContainText('0:01 of 0:02');
  await expect(button('Play the recording')).toBeVisible();
  await expectNoSidewaysScroll(page);
  expect(requests).toEqual([]);
  await button('Keep the recording').tap();
  await expect(question(page)).toContainText('The recording is attached.');
  expect(await answer(page)).toMatch(ADDRESS);
  await context.close();
});

test('Given a page that takes files and never said it takes recordings, When a student opens the question, Then it asks for the teacher in person', async ({
  page,
}) => {
  await visit(page, 'recording/recording-basic');
  await expect(question(page)).toContainText(
    'You cannot record here. Practise out loud, then do it for your teacher.',
  );
  await expect(question(page).getByRole('button')).toHaveCount(0);
});
