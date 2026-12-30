/**
 * `<astl-recording>` in a real player, with a microphone made of a tone and the browser's own recorder and decoder: what
 * a student sees and hears while they record, listen, keep and record again, how it ends by itself, what stands in for a
 * microphone that is not there, a chosen file, and a hand-in with a recording nobody kept. How any file goes to the host
 * and comes back is tested on `<astl-upload>`.
 */
import {
  type Answers,
  type AttemptPolicy,
  type Checker,
  type PlayerElementApi,
  PlayerEvent,
  PRACTICE_POLICY,
  type SubmitRequest,
  TEST_POLICY,
} from '@astl/core';
import { localChecker } from '@astl/engine';
import { type AstlPlayer, definePlayer, type FileStore, type FileUploadOptions } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import {
  expectNoOverflow,
  expectNoSeriousViolations,
  expectReadableText,
  expectTargetSizes,
  expectVerdictBordersOnly,
} from '../../../player/src/testing/invariants.js';
import { builtInStyleTemplates } from '../../../tokens/src/index.js';
import { text } from '../testing/driver.js';
import { testFiles } from '../testing/files.js';
import { conformanceEngine } from '../testing/fixtures.js';
import { brokenWords, outOf } from '../testing/words.js';
import { recordingElement } from './element.js';

const contexts: AudioContext[] = [];

beforeAll(async () => {
  definePlayer({ elements: [recordingElement], styleTemplates: builtInStyleTemplates });
  await page.viewport(1280, 900);
});
afterEach(async () => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await Promise.all(contexts.splice(0).map((context) => context.close()));
});

/** What the microphone hears: a tone this loud, or nothing at 0. */
function sounding(volume: number): MediaStream {
  const context = new AudioContext();
  contexts.push(context);
  const out = context.createMediaStreamDestination();
  const tone = new OscillatorNode(context, { frequency: 440 });
  tone.connect(new GainNode(context, { gain: volume })).connect(out);
  tone.start();
  return out.stream;
}

interface Microphone {
  /** What the browser gave, in order. */
  readonly streams: MediaStream[];
  readonly asked: () => number;
  /** Whether it is still open: the browser shows that the page listens. */
  readonly open: () => boolean;
}
/** A microphone the browser gives at once. */
function microphone(volume = 0.5): Microphone {
  const streams: MediaStream[] = [];
  const spy = vi.spyOn(navigator.mediaDevices, 'getUserMedia').mockImplementation(async () => {
    const stream = sounding(volume);
    streams.push(stream);
    return stream;
  });
  return {
    streams,
    asked: () => spy.mock.calls.length,
    open: () => streams.some((stream) => stream.getTracks().some((track) => track.readyState === 'live')),
  };
}
/** A microphone the browser asks about: the test says what the student answers. */
function asking() {
  const answers: { give: (stream: MediaStream) => void; refuse: (error: unknown) => void }[] = [];
  vi.spyOn(navigator.mediaDevices, 'getUserMedia').mockImplementation(
    () => new Promise((give, refuse) => answers.push({ give, refuse })),
  );
  return answers;
}

/** A file the host was given: the test says how it ends. */
interface Given {
  readonly file: File;
  readonly options: FileUploadOptions;
  readonly keep: (address: string) => void;
  readonly fail: (error: unknown) => void;
}
interface Host extends FileStore {
  readonly given: Given[];
  readonly removed: string[];
}
function hostOf(more: Partial<FileStore> = {}): Host {
  const given: Given[] = [];
  const removed: string[] = [];
  return {
    kinds: ['audio'],
    given,
    removed,
    upload: (file, options) =>
      new Promise((resolve, reject) => {
        given.push({ file, options, keep: (address) => resolve({ address }), fail: reject });
      }),
    remove: (address) => {
      removed.push(address);
    },
    ...more,
  };
}

type Question = HTMLElement & PlayerElementApi & { readonly updateComplete: Promise<unknown> };
interface Mounted {
  readonly player: AstlPlayer;
  /** The first question. */
  readonly element: Question;
  readonly root: ShadowRoot;
  /** What the first question said changed, in order. */
  readonly changes: Answers[];
  readonly submits: SubmitRequest[];
}

interface Options {
  readonly attrs?: string;
  readonly host?: FileStore | null;
  readonly policy?: AttemptPolicy;
  readonly locale?: string;
  readonly theme?: 'light' | 'dark' | 'hc';
  readonly width?: number;
  readonly answers?: string;
  /** More after the question. */
  readonly after?: string;
  /** The host's checker refuses a hand-in. */
  readonly refuses?: boolean;
}

async function mount({
  attrs = '',
  host = hostOf(),
  policy = PRACTICE_POLICY,
  locale = 'en',
  theme = 'light',
  width = 800,
  answers,
  after = '',
  refuses = false,
}: Options = {}): Promise<Mounted> {
  const engine = conformanceEngine();
  const compiled = await engine.compile(
    `<astl-doc lang="en"><astl-recording id="song"${attrs}><astl-prompt>Sing the <em>first</em> verse.</astl-prompt></astl-recording>${after}</astl-doc>`,
    { salt: 'recording-element-tests' },
  );
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  const local = localChecker(engine, compiled.key, policy);
  const submits: SubmitRequest[] = [];
  const checker: Checker = {
    check: (request) => local.check(request),
    submit: (request) => {
      submits.push(request);
      return refuses ? Promise.reject(new Error('no connection')) : local.submit(request);
    },
  };
  const box = document.createElement('div');
  box.style.inlineSize = `${width}px`;
  const player = document.createElement('astl-player');
  player.locale = locale;
  player.theme = theme;
  player.fileStore = host;
  box.append(player);
  document.body.append(box);
  await player.load({ view: compiled.view, policy, checker });
  const element = player.shadowRoot?.querySelector('astl-recording') as unknown as Question;
  if (answers !== undefined) player.setAnswers({ [element.id]: answers });
  const changes: Answers[] = [];
  element.addEventListener(PlayerEvent.change, (event) =>
    changes.push((event as CustomEvent<{ answers: Answers }>).detail.answers),
  );
  const mounted = { player, element, root: element.shadowRoot as ShadowRoot, changes, submits };
  await settled(mounted);
  return mounted;
}

const later = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function settled({ player, element }: Pick<Mounted, 'player' | 'element'>): Promise<void> {
  await new Promise((resolve) => requestAnimationFrame(resolve));
  await player.updateComplete;
  await element.updateComplete;
}

const nameOf = (one: Element): string => one.getAttribute('aria-label') ?? text(one);
const buttons = ({ root }: Pick<Mounted, 'root'>): string[] =>
  [...root.querySelectorAll('button')].map(nameOf);
const button = ({ root }: Pick<Mounted, 'root'>, name: string): HTMLButtonElement => {
  const found = [...root.querySelectorAll('button')].find((one) => nameOf(one) === name);
  if (found === undefined) throw new Error(`no button "${name}" among ${buttons({ root }).join(', ')}`);
  return found;
};
const press = async (m: Mounted, name: string): Promise<void> => {
  await userEvent.click(button(m, name));
  await settled(m);
};
const shown = (m: Mounted, ...names: string[]) =>
  expect.poll(() => buttons(m), { timeout: 5000 }).toEqual(names);
const zone = ({ root }: Mounted): string => text(root.querySelector('[part="zone"]'));
const note = ({ root }: Mounted): string => text(root.querySelector('#note'));
const time = ({ root }: Mounted): string => text(root.querySelector('.time'));
const live = ({ player }: Mounted): string => text(player.shadowRoot?.querySelector('.root > .live'));
const heard = (m: Mounted, words: string) => expect.poll(() => live(m)).toBe(words);
/** How long the lines of a drawing are, in pixels, dots as 0: those behind the sound and those before it. */
const lines = ({ root }: Mounted): [number[], number[]] =>
  ['path:not(.ahead)', '.ahead'].map((path) =>
    [...(root.querySelector(`.wave ${path}`)?.getAttribute('d') ?? '').matchAll(/v([\d.]+)/g)].map((line) =>
      Math.round(Number(line[1])),
    ),
  ) as [number[], number[]];

const START = ['Record', 'Choose a file'];
const TAKE = ['Play the recording', 'Keep the recording', 'Record again', 'Remove'];
const KEPT = ['Play the recording', 'Record again', 'Remove'];

/** Stops it once there is something on it. */
async function stopped(m: Mounted): Promise<void> {
  await shown(m, 'Stop');
  await later(300);
  await press(m, 'Stop');
  await shown(m, ...TAKE);
}
async function recorded(m: Mounted, name = 'Record'): Promise<void> {
  await press(m, name);
  await stopped(m);
}

function transfer(...files: readonly File[]): DataTransfer {
  const data = new DataTransfer();
  for (const file of files) data.items.add(file);
  Object.defineProperty(data, 'dropEffect', { value: 'none', writable: true });
  return data;
}
/** What the browser does once a student has chosen files in its own window. */
async function choose(m: Mounted, ...files: readonly File[]): Promise<void> {
  const input = m.root.querySelector('input[type="file"]') as HTMLInputElement;
  input.files = transfer(...files).files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await settled(m);
}
/** A tune of a quarter of a second for each letter of `files/<name>`. */
const tune = async (name: string): Promise<File> => (await testFiles().open?.(`files/${name}`)) as File;

/** The same tune in stereo, with nothing on the left side. */
async function onTheRight(tune: File): Promise<File> {
  const mono = new DataView(await tune.arrayBuffer());
  const size = mono.byteLength - 44;
  const stereo = new DataView(new ArrayBuffer(44 + 2 * size));
  for (let i = 0; i < 44; i++) stereo.setUint8(i, mono.getUint8(i));
  stereo.setUint32(4, 36 + 2 * size, true);
  stereo.setUint16(22, 2, true);
  stereo.setUint32(28, 2 * mono.getUint32(28, true), true);
  stereo.setUint16(32, 4, true);
  stereo.setUint32(40, 2 * size, true);
  for (let i = 0; i < size; i += 2) stereo.setInt16(46 + 2 * i, mono.getInt16(44 + i, true), true);
  return new File([stereo], tune.name, { type: tune.type });
}

describe('before there is a recording', () => {
  it('[student] offers the microphone and a file, and says how long it may be on both', async () => {
    const m = await mount();
    expect(buttons(m)).toEqual(START);
    expect(note(m)).toBe('At most 60 seconds. You can record as many times as you like.');
    expect([...m.root.querySelectorAll('button')].map((one) => one.getAttribute('aria-describedby'))).toEqual(
      ['note', 'note'],
    );
    expect((m.root.querySelector('input') as HTMLInputElement).accept).toBe('audio/*');
    expect(m.element.units()).toEqual({ answered: 0, total: 1 });
    expect(m.element.pending).toBeNull();
  });

  it.each([
    ['en', 90, 'At most 90 seconds.'],
    ['en', 120, 'At most 2 minutes.'],
    ['en', 181, 'At most 3 minutes 1 second.'],
    ['pl', 5, 'Najdłużej 5 sekund.'],
    ['pl', 62, 'Najdłużej 62 sekundy.'],
    ['pl', 300, 'Najdłużej 5 minut.'],
    ['pl', 141, 'Najdłużej 2 minuty 21 sekund.'],
  ])('[student] reads the limit in words (%s, %i seconds)', async (locale, max, words) => {
    const m = await mount({ locale, attrs: ` max="${max}"` });
    expect(note(m).startsWith(`${words} `), note(m)).toBe(true);
  });

  it('[host] takes smaller files: what fits in one is the limit', async () => {
    const m = await mount({ host: hostOf({ maxBytes: 400_000 }) });
    expect(note(m)).toContain('At most 30 seconds.');
  });

  it.each([
    ['has no place for files', null],
    ['takes files, and never said it takes recordings', { upload: hostOf().upload }],
    ['takes pictures only', hostOf({ kinds: ['image'] })],
  ])('[host] %s: the question says so, and holds no answer', async (_, host) => {
    const m = await mount({ host });
    expect([buttons(m), zone(m)]).toEqual([
      [],
      'You cannot record here. Practise out loud, then do it for your teacher.',
    ]);
    expect(m.element.units()).toEqual({ answered: 0, total: 0 });
  });

  it.each([
    [
      'a page not served over HTTPS',
      () => vi.spyOn(navigator, 'mediaDevices', 'get').mockReturnValue(undefined as never),
    ],
    ['a browser without a recorder', () => vi.stubGlobal('MediaRecorder', undefined)],
    [
      'a recorder of formats nobody opens',
      () => vi.spyOn(MediaRecorder, 'isTypeSupported').mockReturnValue(false),
    ],
  ])('[student] on %s chooses a file: there is no button that could not work', async (_, without) => {
    without();
    const m = await mount();
    expect([buttons(m), note(m)]).toEqual([['Choose a file'], 'At most 60 seconds.']);
    await choose(m, await tune('song.wav'));
    await shown(m, 'Play the recording', 'Keep the recording', 'Replace', 'Remove');
  });
});

describe('recording', () => {
  it('[student] Given 60 seconds, When they record, listen and keep it, Then the answer is the address of the host', async () => {
    const mic = microphone();
    const host = hostOf();
    const m = await mount({ host });
    await press(m, 'Record');
    await shown(m, 'Stop');
    // As it sounds: what is done to a voice on a call would take a held note and clapping away.
    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith({
      audio: expect.objectContaining({ echoCancellation: false, noiseSuppression: false }),
    });
    expect(m.root.querySelector('.dot.on')).not.toBeNull();
    expect(zone(m)).toBe('Recording 0:00 of 1:00 Stop');
    await heard(m, 'Recording');
    // The button they pressed is gone: the next thing to do has the focus.
    expect(m.root.activeElement).toBe(button(m, 'Stop'));
    expect(m.element.pending).toBe('unkept');
    // The tone is loud and even: the first line stands high, and the rest of the minute is dots.
    await expect.poll(() => lines(m)[0][0]).toBeGreaterThan(20);
    expect(lines(m)[1].every((line) => line === 0)).toBe(true);
    await expect.poll(() => time(m), { timeout: 3000 }).toBe('0:01 of 1:00');
    await press(m, 'Stop');
    await shown(m, ...TAKE);
    expect(mic.open()).toBe(false);
    expect(time(m)).toBe('0:00 of 0:01');
    await heard(m, 'The recording is 1 second long. Listen to it and keep it.');
    expect(m.root.activeElement).toBe(button(m, 'Play the recording'));
    // Nothing has gone anywhere yet.
    expect([host.given, m.player.getAnswers(), m.element.pending]).toEqual([[], {}, 'unkept']);

    await press(m, 'Keep the recording');
    const [given] = host.given;
    expect(given?.file.name).toMatch(/^recording\.(m4a|webm|ogg)$/);
    expect(given?.file.type).toMatch(/^audio\/(mp4|webm|ogg)$/);
    expect(given?.file.size).toBeGreaterThan(1000);
    expect([buttons(m), m.element.pending]).toEqual([['Stop'], 'sending']);
    await heard(m, 'Sending the recording.');
    given?.keep('files/7');
    await shown(m, ...KEPT);
    expect(m.player.getAnswers()).toEqual({ [m.element.id]: 'files/7' });
    expect(m.element.units()).toEqual({ answered: 1, total: 1 });
    expect([zone(m), m.element.pending]).toEqual([
      '0:00 of 0:01 The recording is attached. Record again Remove',
      null,
    ]);
    await heard(m, 'The recording is attached.');
  });

  it('[student] is asked by the browser first: the question says so, and can be called off', async () => {
    const answers = asking();
    const m = await mount();
    await press(m, 'Record');
    expect(buttons(m)).toEqual(['Cancel']);
    expect(zone(m)).toBe(
      'Turning the microphone on 0:00 of 1:00 Your browser may ask whether this page can use it. Cancel',
    );
    await heard(m, 'Turning the microphone on. Your browser may ask whether this page can use it.');
    // Nothing moves when it begins: the button is where it was.
    const before = button(m, 'Cancel').getBoundingClientRect().top;
    const first = sounding(0.5);
    answers[0]?.give(first);
    await shown(m, 'Stop');
    expect(button(m, 'Stop').getBoundingClientRect().top).toBe(before);
    await stopped(m);

    await press(m, 'Record again');
    await press(m, 'Cancel');
    // The take they had is there again.
    expect([buttons(m), m.element.pending]).toEqual([TAKE, 'unkept']);
    await heard(m, 'Recording was cancelled.');
    // Said yes to too late: the page does not listen.
    const late = sounding(0.5);
    answers[1]?.give(late);
    await expect.poll(() => late.getTracks().map((track) => track.readyState)).toEqual(['ended']);
    expect(buttons(m)).toEqual(TAKE);
  });

  it('[student] presses Record at the bottom edge of the window: the button that stops it is in sight', async () => {
    microphone();
    const m = await mount();
    m.player.style.marginBlock = '1500px';
    scrollBy(0, button(m, 'Record').getBoundingClientRect().bottom - innerHeight + 4);
    // As in Safari, where a press gives a button no focus.
    button(m, 'Record').click();
    await shown(m, 'Stop');
    expect(m.root.activeElement).toBeNull();
    const { top, bottom } = button(m, 'Stop').getBoundingClientRect();
    expect(top).toBeGreaterThan(0);
    expect(bottom).toBeLessThan(innerHeight);
  });

  it('[student] records again: the new one takes the place of the kept one only once it is kept', async () => {
    microphone();
    const host = hostOf();
    const m = await mount({ host });
    await recorded(m);
    await press(m, 'Keep the recording');
    host.given[0]?.keep('files/1');
    await shown(m, ...KEPT);
    await recorded(m, 'Record again');
    expect(m.player.getAnswers()).toEqual({ [m.element.id]: 'files/1' });
    // Thought better of it.
    await press(m, 'Remove');
    await shown(m, ...KEPT);
    expect(m.element.pending).toBeNull();
    await heard(m, 'The new recording was removed. The earlier one stays attached.');
    await recorded(m, 'Record again');
    await press(m, 'Keep the recording');
    host.given[1]?.keep('files/2');
    await shown(m, ...KEPT);
    expect([m.player.getAnswers(), host.removed]).toEqual([{ [m.element.id]: 'files/2' }, ['files/1']]);
    await press(m, 'Remove');
    await shown(m, ...START);
    expect([m.player.getAnswers(), host.removed]).toEqual([{}, ['files/1', 'files/2']]);
  });

  it('[student] throws the first one away: they start over, and there is nothing to ask about', async () => {
    microphone();
    const m = await mount();
    await recorded(m);
    await press(m, 'Remove');
    expect([buttons(m), m.element.pending]).toEqual([START, null]);
    await heard(m, 'The recording was removed.');
  });

  it('[student] sees the same lines once the browser has opened what they recorded', async () => {
    microphone();
    // Heard far quieter than it is on the recording.
    vi.spyOn(AnalyserNode.prototype, 'getFloatTimeDomainData').mockImplementation((samples) => {
      samples.fill(0.01);
    });
    const m = await mount();
    await recorded(m);
    await press(m, 'Play the recording');
    // It is heard, so it is open.
    await expect.poll(() => lines(m)[0].length).toBeGreaterThan(0);
    // A fifth of the height, as it was heard; the tone on the recording would fill most of it.
    expect(Math.max(...lines(m).flat())).toBe(9);
  });

  it('[student] looks at another tab for a moment: the drawing has that time too', async () => {
    microphone();
    const m = await mount();
    await press(m, 'Record');
    await shown(m, 'Stop');
    await later(200);
    // A page in the background is woken once a second at most.
    const until = performance.now() + 900;
    while (performance.now() < until);
    await later(100);
    await press(m, 'Stop');
    await shown(m, ...TAKE);
    // The tone is even, and every line of it stands high.
    const [, drawn] = lines(m);
    expect(Math.min(...drawn.slice(0, -3))).toBeGreaterThan(20);
  });

  it('[student] whose browser refuses to record after all: the page does not go on listening', async () => {
    const mic = microphone();
    vi.stubGlobal(
      'MediaRecorder',
      class extends MediaRecorder {
        override start(): void {
          throw new DOMException('', 'NotSupportedError');
        }
      },
    );
    const m = await mount();
    await press(m, 'Record');
    await shown(m, 'Try again', 'Choose a file');
    expect(note(m)).toContain('The microphone does not work.');
    expect([mic.asked(), mic.open()]).toEqual([1, false]);
  });

  it('[student] whose time is up hears so and has the recording', async () => {
    const mic = microphone();
    // The host has room for one second.
    const m = await mount({ host: hostOf({ maxBytes: 13_000 }) });
    await press(m, 'Record');
    await shown(m, ...TAKE);
    expect(mic.open()).toBe(false);
    expect(time(m)).toBe('0:00 of 0:01');
    await heard(m, 'Time is up. The recording is 1 second long. Listen to it and keep it.');
  });

  it('[student] whose microphone hears nothing is told before they keep it', async () => {
    microphone(0);
    const m = await mount();
    await recorded(m);
    const words = 'Nothing can be heard on the recording. Check the microphone and record again.';
    expect(note(m)).toBe(words);
    expect(button(m, 'Keep the recording').getAttribute('aria-describedby')).toBe('note');
    await heard(m, `The recording is 1 second long. ${words}`);
  });

  it('[student] keeps it without the internet: it is still theirs, to keep again', async () => {
    microphone();
    const host = hostOf();
    const m = await mount({ host });
    await recorded(m);
    await press(m, 'Keep the recording');
    host.given[0]?.fail(new Error('no connection'));
    await shown(m, ...TAKE);
    expect(note(m)).toBe('The recording was not sent. Check your connection and keep it again.');
    await press(m, 'Keep the recording');
    expect(host.given[1]?.file).toBe(host.given[0]?.file);
    host.given[1]?.keep('files/1');
    await shown(m, ...KEPT);
  });

  it('[student] presses Stop twice: the second press does nothing to what stands there now', async () => {
    microphone();
    const host = hostOf();
    const m = await mount({ host, width: 390 });
    await recorded(m);
    for (const name of TAKE.slice(1)) button(m, name).dispatchEvent(new MouseEvent('click', { detail: 2 }));
    await settled(m);
    expect([buttons(m), host.given]).toEqual([TAKE, []]);
  });
});

describe('listening', () => {
  it('[student] plays, pauses and plays on to the end; the drawing shows how far it is', async () => {
    const m = await mount();
    await choose(m, await tune('song.wav'));
    await shown(m, ...TAKE);
    expect(time(m)).toBe('0:00 of 0:04');
    const [, all] = lines(m);
    // Notes of a tune: some lines are high, and none is heard yet.
    expect(Math.max(...all)).toBeGreaterThan(20);
    expect(new Set(all).size).toBeGreaterThan(5);

    await press(m, 'Play the recording');
    expect(buttons(m)[0]).toBe('Pause the recording');
    await heard(m, 'Playing');
    await expect.poll(() => time(m), { timeout: 3000 }).toBe('0:01 of 0:04');
    await press(m, 'Pause the recording');
    await heard(m, 'Paused');
    const [behind, ahead] = lines(m);
    expect([...behind, ...ahead]).toEqual(all);
    const share = behind.length / all.length;
    expect(share).toBeGreaterThan(0.25);
    expect(share).toBeLessThan(0.6);
    await later(200);
    expect(lines(m)[0]).toHaveLength(behind.length);
    // On from there: under two and a half seconds are left.
    const from = performance.now();
    await press(m, 'Play the recording');
    await expect.poll(() => buttons(m)[0], { timeout: 4000 }).toBe('Play the recording');
    expect(performance.now() - from).toBeLessThan(3200);
    await heard(m, 'End of the recording');
    expect([time(m), lines(m)[0]]).toEqual(['0:00 of 0:04', []]);
  });

  it('[student] presses play before the browser has opened the recording: it plays once that is done', async () => {
    microphone();
    const { decodeAudioData } = BaseAudioContext.prototype;
    const waiting: (() => void)[] = [];
    vi.spyOn(BaseAudioContext.prototype, 'decodeAudioData').mockImplementation(async function (
      this: BaseAudioContext,
      data,
    ) {
      await new Promise<void>((open) => waiting.push(open));
      return decodeAudioData.call(this, data);
    });
    const m = await mount();
    await recorded(m);
    await press(m, 'Play the recording');
    expect(buttons(m)[0]).toBe('Pause the recording');
    // Another press calls it off.
    await press(m, 'Pause the recording');
    expect(buttons(m)[0]).toBe('Play the recording');
    await press(m, 'Play the recording');
    await later(300);
    expect(lines(m)[0]).toEqual([]);
    waiting[0]?.();
    await expect.poll(() => lines(m)[0].length).toBeGreaterThan(0);
    await heard(m, 'End of the recording');
    expect(buttons(m)[0]).toBe('Play the recording');
  });

  it('[student] presses play on one the browser turns out not to open: it stands there by its name', async () => {
    microphone();
    let refuse: (() => void) | undefined;
    vi.spyOn(BaseAudioContext.prototype, 'decodeAudioData').mockImplementation(
      () =>
        new Promise((_, reject) => {
          refuse = () => reject(new DOMException('no sound', 'EncodingError'));
        }),
    );
    const close = vi.spyOn(AudioContext.prototype, 'close');
    const m = await mount();
    await recorded(m);
    await press(m, 'Play the recording');
    close.mockClear();
    refuse?.();
    await shown(m, ...TAKE.slice(1));
    expect(zone(m)).toMatch(/^recording\.(m4a|webm|ogg) /);
    // Nothing goes on playing.
    expect(close).toHaveBeenCalledOnce();
  });

  it('[student] hears it on a phone with its ringer off, and can record again after that', async () => {
    // What Safari has: a page that plays media may not use the microphone.
    const session = { type: 'auto' };
    Object.defineProperty(navigator, 'audioSession', { value: session, configurable: true });
    try {
      const m = await mount();
      await choose(m, await tune('song.wav'));
      await shown(m, ...TAKE);
      expect(session.type).toBe('auto');
      await press(m, 'Play the recording');
      expect(session.type).toBe('playback');
      await press(m, 'Pause the recording');
      expect(session.type).toBe('auto');
    } finally {
      Reflect.deleteProperty(navigator, 'audioSession');
    }
  });

  it('[student] hears one recording at a time, and none while they record', async () => {
    const mic = microphone();
    const m = await mount({
      after: '<astl-recording id="hum"><astl-prompt>Hum it.</astl-prompt></astl-recording>',
    });
    const other = m.player.shadowRoot?.querySelectorAll('astl-recording')[1] as unknown as Question;
    const second = { ...m, element: other, root: other.shadowRoot as ShadowRoot };
    await choose(m, await tune('song.wav'));
    await choose(second, await tune('hum.wav'));
    await shown(second, ...TAKE);
    await press(m, 'Play the recording');
    await press(second, 'Play the recording');
    expect([buttons(m)[0], buttons(second)[0]]).toEqual(['Play the recording', 'Pause the recording']);
    await press(m, 'Record again');
    await shown(m, 'Stop');
    expect(buttons(second)[0]).toBe('Play the recording');
    await later(300);
    // The other one records now: what was recorded here so far is a take.
    await press(second, 'Record again');
    await shown(m, ...TAKE);
    await shown(second, 'Stop');
    expect(mic.streams.map((stream) => stream.getTracks()[0]?.readyState)).toEqual(['ended', 'live']);
  });

  it('[student] turns the page: nothing records or plays where nobody sees it', async () => {
    const mic = microphone();
    const m = await mount();
    await press(m, 'Record');
    await shown(m, 'Stop');
    await later(300);
    m.element.style.display = 'none';
    await expect.poll(() => mic.open()).toBe(false);
    m.element.style.display = '';
    await shown(m, ...TAKE);
    await press(m, 'Play the recording');
    expect(buttons(m)[0]).toBe('Pause the recording');
    m.element.style.display = 'none';
    await expect.poll(() => buttons(m)[0]).toBe('Play the recording');
  });

  it('[student] turns the page while the browser asks: the page does not listen', async () => {
    const answers = asking();
    const m = await mount();
    await press(m, 'Record');
    m.element.style.display = 'none';
    const stream = sounding(0.5);
    answers[0]?.give(stream);
    await expect.poll(() => stream.getTracks()[0]?.readyState).toBe('ended');
    m.element.style.display = '';
    await shown(m, ...START);
  });

  it('[student] leaves the exercise, or starts over: the microphone is let go', async () => {
    const mic = microphone();
    const m = await mount();
    await press(m, 'Record');
    await shown(m, 'Stop');
    m.player.reset();
    await shown(m, ...START);
    await expect.poll(() => mic.open()).toBe(false);
    await press(m, 'Record');
    await shown(m, 'Stop');
    m.player.remove();
    await expect.poll(() => mic.open()).toBe(false);
  });
});

describe('without a microphone', () => {
  it.each([
    [
      'NotAllowedError',
      'Your browser does not allow the microphone. Turn it on in the settings of this page, or choose a recording you already have.',
    ],
    ['NotFoundError', 'No microphone was found. Connect one, or choose a recording you already have.'],
    [
      'NotReadableError',
      'The microphone does not work. Check that no other program is using it, or choose a recording you already have.',
    ],
  ])('[student] reads why (%s), and tries again or chooses a file', async (name, words) => {
    const answers = asking();
    const m = await mount();
    await press(m, 'Record');
    answers[0]?.refuse(new DOMException('', name));
    await shown(m, 'Try again', 'Choose a file');
    expect([note(m), m.element.pending]).toEqual([words, null]);
    await heard(m, words);
    // Turned on in the meantime.
    await press(m, 'Try again');
    answers[1]?.give(sounding(0.5));
    await stopped(m);
    expect(note(m)).toBe('');
  });

  it('[student] has a recording and no microphone any more: a file can take its place', async () => {
    const answers = asking();
    const m = await mount();
    await choose(m, await tune('song.wav'));
    await shown(m, ...TAKE);
    await press(m, 'Record again');
    answers[0]?.refuse(new DOMException('', 'NotFoundError'));
    await shown(m, 'Play the recording', 'Keep the recording', 'Record again', 'Choose a file', 'Remove');
    expect(note(m)).toContain('No microphone was found.');
  });
});

describe('a recording made elsewhere', () => {
  it('[student] is opened and listened to before it is kept; dropped on the question, too', async () => {
    const host = hostOf();
    const m = await mount({ host });
    const file = await tune('verse.wav');
    m.element.querySelector('astl-prompt')?.dispatchEvent(
      new DragEvent('drop', {
        dataTransfer: transfer(file),
        bubbles: true,
        cancelable: true,
        composed: true,
      }),
    );
    await settled(m);
    await shown(m, ...TAKE);
    await heard(m, 'The recording is 4 seconds long. Listen to it and keep it.');
    expect([host.given, m.element.pending]).toEqual([[], 'unkept']);
    await press(m, 'Keep the recording');
    expect(host.given[0]?.file).toBe(file);
    host.given[0]?.keep('files/1');
    await shown(m, ...KEPT);
  });

  it.each([
    [
      'a picture',
      () => new File(['x'], 'cat.jpg', { type: 'image/jpeg' }),
      {},
      '“cat.jpg” is not a recording. Choose a sound file, such as an MP3, M4A or WAV.',
    ],
    [
      'an empty file',
      () => new File([], 'song.mp3', { type: 'audio/mpeg' }),
      {},
      '“song.mp3” has nothing in it.',
    ],
    [
      'a file nobody can play',
      () => new File(['no sound'], 'song.mp3', { type: 'audio/mpeg' }),
      {},
      '“song.mp3” cannot be played here. Choose another recording.',
    ],
    [
      'one that is too long',
      () => tune('a-long-long-song-of-many.wav'),
      { attrs: ' max="5"' },
      '“a-long-long-song-of-many.wav” is 9 seconds long. Choose a recording of at most 5 seconds.',
    ],
    [
      'one the host has no room for',
      () => tune('song.wav'),
      { host: hostOf({ maxBytes: 26_000 }) },
      '“song.wav” is 57 kB. Choose a recording of at most 26 kB.',
    ],
    [
      'one larger than sound of that length ever is',
      () => new File([new Uint8Array(1_000_001)], 'song.wav', { type: 'audio/wav' }),
      { attrs: ' max="5"' },
      '“song.wav” is 1.1 MB. Choose a recording of at most 1 MB.',
    ],
  ])('[student] chooses %s and reads what is wrong with it', async (_, file, options, words) => {
    const m = await mount(options);
    await choose(m, await file());
    await expect.poll(() => note(m)).toBe(words);
    await heard(m, words);
    expect([buttons(m), m.element.pending]).toEqual([START, null]);
  });

  it('[student] chooses two at once, or one with nothing on it', async () => {
    const m = await mount();
    const file = await tune('song.wav');
    await choose(m, file, file);
    expect(note(m)).toBe('Choose one recording.');
    const silent = new Uint8Array(await file.arrayBuffer()).fill(0, 44);
    await choose(m, new File([silent], 'song.wav', { type: 'audio/wav' }));
    await shown(m, ...TAKE);
    expect(note(m)).toBe('Nothing can be heard on the recording. Choose another one.');
  });

  it('[student] chooses one that is heard on the right side only: it is drawn, and nothing is wrong with it', async () => {
    const m = await mount();
    const file = await tune('song.wav');
    await choose(m, file);
    await shown(m, ...TAKE);
    const drawn = lines(m)[1];
    await press(m, 'Remove');
    await choose(m, await onTheRight(file));
    await shown(m, ...TAKE);
    expect([note(m), lines(m)[1]]).toEqual(['', drawn]);
  });
});

describe('a recording and the hand-in', () => {
  const question = ({ player }: Mounted): string => text(player.shadowRoot?.querySelector('#confirm-text'));
  const inPlayer = async (m: Mounted, name: string): Promise<void> => {
    const found = [...(m.player.shadowRoot?.querySelectorAll('button') ?? [])].find(
      (one) => text(one) === name,
    );
    await userEvent.click(found as HTMLElement);
    await settled(m);
  };

  it('[student] hands in with one they have not kept: they are asked, and it is no part of the work', async () => {
    microphone();
    const host = hostOf();
    const m = await mount({ host, policy: TEST_POLICY });
    await recorded(m);
    await inPlayer(m, 'Hand in');
    expect(question(m)).toContain('A recording is not kept yet and would not be handed in.');
    expect(m.submits).toHaveLength(0);
    await inPlayer(m, 'Hand in anyway');
    await expect.poll(() => zone(m)).toBe('The recording was not kept before the work was handed in.');
    expect([m.submits[0]?.answers, host.given]).toEqual([{}, []]);
  });

  it('[student] calls it off while the player asks: the question is only whether to hand in', async () => {
    asking();
    const m = await mount({ policy: TEST_POLICY });
    await press(m, 'Record');
    await inPlayer(m, 'Hand in');
    expect(question(m)).toContain('A recording is not kept yet and would not be handed in.');
    await press(m, 'Cancel');
    expect([question(m), m.changes]).toEqual(['Hand in now?', [{}, {}]]);
  });

  it('[student] hands in while it records: it stops, and the page does not listen', async () => {
    const mic = microphone();
    const m = await mount({ policy: TEST_POLICY });
    await press(m, 'Record');
    await shown(m, 'Stop');
    await inPlayer(m, 'Hand in');
    await inPlayer(m, 'Hand in anyway');
    await expect.poll(() => mic.open()).toBe(false);
    await later(100);
    expect(zone(m)).toBe('The recording was not kept before the work was handed in.');
  });

  it('[student] whose hand-in fails has the recording again, to keep', async () => {
    microphone();
    const m = await mount({ policy: TEST_POLICY, refuses: true });
    await recorded(m);
    await inPlayer(m, 'Hand in');
    await inPlayer(m, 'Hand in anyway');
    await shown(m, ...TAKE);
    expect([note(m), m.element.pending]).toEqual(['', 'unkept']);
  });

  it('[student] starts over with one they have not kept: they are asked first', async () => {
    microphone();
    const m = await mount();
    await recorded(m);
    await m.player.check();
    await inPlayer(m, 'Start over');
    expect(question(m)).toBe('Start over? This deletes all your answers.');
    await shown(m, ...TAKE);
    await inPlayer(m, 'Delete and start over');
    await shown(m, ...START);
  });

  it('[student] listens to what they handed in, and can change nothing', async () => {
    const m = await mount({ policy: TEST_POLICY, host: testFiles(), answers: 'files/song.wav' });
    await shown(m, ...KEPT);
    await m.player.submit();
    await shown(m, 'Play the recording');
    expect(zone(m)).toBe('0:00 of 0:04 The recording is attached.');
    await press(m, 'Play the recording');
    expect(buttons(m)).toEqual(['Pause the recording']);
  });

  it('[student] sees that nothing was attached', async () => {
    const m = await mount({ policy: TEST_POLICY });
    await m.player.submit();
    await settled(m);
    expect([buttons(m), zone(m)]).toEqual([[], 'No recording was attached.']);
  });

  it('[student] opens the page again: the recording is there to listen to, or its name where it cannot be', async () => {
    const m = await mount({ host: testFiles(), answers: 'files/song.wav' });
    await shown(m, ...KEPT);
    expect(time(m)).toBe('0:00 of 0:04');
    document.body.replaceChildren();
    const other = await mount({ host: testFiles(), answers: 'files/words.pdf' });
    await shown(other, 'Record again', 'Remove');
    expect(zone(other)).toMatch(/^words\.pdf 1 kB The recording is attached\./);
    document.body.replaceChildren();
    // A host that opens nothing.
    const bare = await mount({ answers: 'files/song.wav' });
    expect(zone(bare)).toBe('The recording is attached. Record again Remove');
  });
});

describe('looks', () => {
  /** Each state of the question, one after another in the same place. */
  const STATES: readonly (readonly [name: string, reach: (options: Options) => Promise<Mounted>])[] = [
    ['start', mount],
    [
      'asking',
      async (options) => {
        asking();
        const m = await mount(options);
        await press(m, buttons(m)[0] ?? '');
        return m;
      },
    ],
    [
      'recording',
      async (options) => {
        microphone();
        const m = await mount(options);
        await press(m, buttons(m)[0] ?? '');
        await expect.poll(() => m.root.querySelector('.dot.on')).not.toBeNull();
        await later(150);
        return m;
      },
    ],
    [
      'a take',
      async (options) => {
        const m = await mount(options);
        await choose(m, await tune('song.wav'));
        await expect.poll(() => m.root.querySelector('[part~="play"]')).not.toBeNull();
        return m;
      },
    ],
    [
      'no microphone',
      async (options) => {
        const answers = asking();
        const m = await mount(options);
        await press(m, buttons(m)[0] ?? '');
        answers[0]?.refuse(new DOMException('', 'NotAllowedError'));
        await expect.poll(() => m.root.querySelector('.problem')).not.toBeNull();
        return m;
      },
    ],
    [
      'attached',
      async (options) => {
        const m = await mount({ ...options, host: testFiles(), answers: 'files/song.wav' });
        await expect.poll(() => m.root.querySelector('[part~="play"]')).not.toBeNull();
        return m;
      },
    ],
  ];

  it.each(STATES)('[student] on a small phone and with text twice as large: %s', async (_, reach) => {
    try {
      for (const [size, width] of [
        ['100%', 320],
        ['200%', 390],
      ] as const) {
        document.documentElement.style.fontSize = size;
        const m = await reach({ width, locale: 'pl' });
        expectNoOverflow(m.player.shadowRoot?.querySelector('.canvas') as HTMLElement);
        expect(brokenWords(m.root), size).toEqual([]);
        for (const one of m.root.querySelectorAll('button'))
          expect(outOf(one, '.zone'), `${size}: ${nameOf(one)}`).toBeLessThanOrEqual(0);
        expectTargetSizes(m.root, `${size} at ${width}`);
        document.body.replaceChildren();
        vi.restoreAllMocks();
      }
    } finally {
      document.documentElement.style.fontSize = '';
    }
  });

  it.each(STATES)('[student] can be read in every theme, and with a screen reader: %s', async (_, reach) => {
    for (const theme of ['light', 'dark', 'hc'] as const) {
      const m = await reach({ theme });
      expectReadableText(m.root, theme);
      expectVerdictBordersOnly(m.root, theme);
      await expectNoSeriousViolations(m.player);
      for (const one of m.root.querySelectorAll('[aria-describedby]'))
        expect(m.root.getElementById(one.getAttribute('aria-describedby') ?? ''), nameOf(one)).not.toBeNull();
      document.body.replaceChildren();
      vi.restoreAllMocks();
    }
  });

  it('[student] sees the drawing and the buttons in forced colours', async () => {
    try {
      await cdp().send('Emulation.setEmulatedMedia', {
        features: [{ name: 'forced-colors', value: 'active' }],
      });
      const m = await mount();
      await choose(m, await tune('song.wav'));
      await shown(m, ...TAKE);
      const ground = getComputedStyle(m.root.querySelector('.zone') as Element).backgroundColor;
      for (const path of m.root.querySelectorAll('.wave path'))
        expect(getComputedStyle(path).stroke).not.toBe(ground);
      const play = getComputedStyle(button(m, 'Play the recording'));
      expect(play.color).not.toBe(play.backgroundColor);
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    }
  });
});
