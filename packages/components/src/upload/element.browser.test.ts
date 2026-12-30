/**
 * `<astl-upload>` in a real player, with a host that answers when a test says so, for what the contract's tests
 * (send-file.test.ts) and the fixture matrix cannot see: how a file gets in, what a student sees and hears while it
 * goes, what stays when it does not arrive, how it comes back after a reload, and a hand-in while one is on its way.
 */
import {
  type Answers,
  type AttemptPolicy,
  type Checker,
  type PlayerElementApi,
  PlayerEvent,
  PRACTICE_POLICY,
  type Snapshot,
  type SubmitRequest,
  TEST_POLICY,
  UploadRefused,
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
import { named } from '../testing/names.js';
import { allSeen, stops } from '../testing/ring.js';
import { brokenWords, outOf } from '../testing/words.js';
import { uploadElement } from './element.js';

beforeAll(async () => {
  definePlayer({ elements: [uploadElement], styleTemplates: builtInStyleTemplates });
  await page.viewport(1280, 900);
});
afterEach(() => {
  document.body.replaceChildren();
  Reflect.deleteProperty(HTMLInputElement.prototype, 'capture');
  vi.restoreAllMocks();
});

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

type Upload = HTMLElement & PlayerElementApi & { readonly updateComplete: Promise<unknown> };
interface Mounted {
  readonly player: AstlPlayer;
  readonly element: Upload;
  readonly root: ShadowRoot;
  /** What the element said changed, in order. */
  readonly changes: Answers[];
  readonly submits: SubmitRequest[];
  readonly snapshots: Snapshot[];
}

interface Options {
  readonly attrs?: string;
  readonly host?: FileStore | null;
  readonly policy?: AttemptPolicy;
  readonly locale?: string;
  readonly theme?: 'light' | 'dark' | 'hc';
  readonly width?: number;
  readonly snapshot?: Snapshot;
  readonly inside?: string;
}

async function mount({
  attrs = '',
  host = hostOf(),
  policy = PRACTICE_POLICY,
  locale = 'en',
  theme = 'light',
  width = 800,
  snapshot,
  inside = '',
}: Options = {}): Promise<Mounted> {
  const engine = conformanceEngine();
  const compiled = await engine.compile(
    `<astl-doc lang="en"><astl-upload id="leaf"${attrs}><astl-prompt>Press a <em>leaf</em> and take a photo of it.</astl-prompt>${inside}</astl-upload></astl-doc>`,
    { salt: 'upload-element-tests' },
  );
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  const local = localChecker(engine, compiled.key, policy);
  const submits: SubmitRequest[] = [];
  const checker: Checker = {
    check: (request) => local.check(request),
    submit: (request) => {
      submits.push(request);
      return local.submit(request);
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
  const snapshots: Snapshot[] = [];
  player.addEventListener(PlayerEvent.snapshot, (event) =>
    snapshots.push((event as CustomEvent<Snapshot>).detail),
  );
  await player.load({ view: compiled.view, policy, checker, snapshot: snapshot ?? null });
  const element = player.shadowRoot?.querySelector('astl-upload') as unknown as Upload;
  const changes: Answers[] = [];
  element.addEventListener(PlayerEvent.change, (event) =>
    changes.push((event as CustomEvent<{ answers: Answers }>).detail.answers),
  );
  const mounted = { player, element, root: element.shadowRoot as ShadowRoot, changes, submits, snapshots };
  await settled(mounted);
  return mounted;
}

async function settled({ player, element }: Pick<Mounted, 'player' | 'element'>): Promise<void> {
  // What the host said is heard a few microtasks later; the frame lets a picture be drawn and the focus go on.
  await new Promise((resolve) => requestAnimationFrame(resolve));
  await player.updateComplete;
  await element.updateComplete;
}

const fileOf = (name: string, type = 'image/jpeg', bytes = 2000): File =>
  new File([new Uint8Array(bytes)], name, { type });
/** A picture the browser can show. */
async function photo(name: string): Promise<File> {
  return (await testFiles().open?.(`files/${name}`)) as File;
}

const buttons = ({ root }: Mounted): string[] => [...root.querySelectorAll('button')].map((one) => text(one));
const button = ({ root }: Mounted, name: string): HTMLButtonElement => {
  const found = [...root.querySelectorAll('button')].find((one) => text(one) === name);
  if (found === undefined) throw new Error(`no button "${name}"`);
  return found;
};
const inputOf = (m: Mounted, name: string): HTMLInputElement =>
  button(m, name).nextElementSibling as HTMLInputElement;
const zone = ({ root }: Mounted): string => text(root.querySelector('[part="zone"]'));
const note = ({ root }: Mounted): string => text(root.querySelector('#note'));
const live = ({ player }: Mounted): string => text(player.shadowRoot?.querySelector('.root > .live'));
const heard = (m: Mounted, words: string) => vi.waitFor(() => expect(live(m)).toBe(words));

function transfer(...files: readonly File[]): DataTransfer {
  const data = new DataTransfer();
  for (const file of files) data.items.add(file);
  // The browser keeps this only for a drag of its own (e2e/files.spec.ts has one).
  Object.defineProperty(data, 'dropEffect', { value: 'none', writable: true });
  return data;
}
/** What the browser does once a student has chosen files in its own window. */
async function choose(m: Mounted, name: string, ...files: readonly File[]): Promise<void> {
  const input = inputOf(m, name);
  input.files = transfer(...files).files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await settled(m);
}
/** Dispatches a drag event at the prompt, which is in the question but not in its shadow tree; whether it was taken. */
function dragged(m: Mounted, type: 'dragenter' | 'dragover' | 'dragleave' | 'drop', data: DataTransfer) {
  const event = new DragEvent(type, {
    dataTransfer: data,
    bubbles: true,
    cancelable: true,
    composed: true,
  });
  m.element.querySelector('astl-prompt')?.dispatchEvent(event);
  return event;
}
async function attach(m: Mounted, host: Host, file: File, address: string): Promise<void> {
  await choose(m, buttons(m).includes('Replace') ? 'Replace' : 'Choose a file', file);
  host.given.at(-1)?.keep(address);
  await settled(m);
}

describe('before there is a file', () => {
  it('[student] says what can be attached and how large, on the button that opens the picker', async () => {
    const m = await mount();
    expect(buttons(m)).toEqual(['Choose a file']);
    const input = inputOf(m, 'Choose a file');
    expect([input.type, input.accept, input.multiple]).toEqual([
      'file',
      'image/jpeg,image/png,image/webp,image/gif,image/avif,application/pdf',
      false,
    ]);
    expect(input.hasAttribute('capture')).toBe(false);
    const words = 'A picture or a PDF, at most 10 MB. You can also drag a file here.';
    expect([
      note(m),
      m.root.getElementById(button(m, 'Choose a file').getAttribute('aria-describedby') ?? ''),
    ]).toEqual([words, m.root.getElementById('note')]);
    const click = vi.spyOn(input, 'click').mockImplementation(() => {});
    button(m, 'Choose a file').click();
    expect(click).toHaveBeenCalledTimes(1);
    expect(m.element.units()).toEqual({ answered: 0, total: 1 });
  });

  it.each([
    [
      'pictures',
      ' accept="image" max="3"',
      {},
      'A picture, at most 3 MB.',
      'image/jpeg,image/png,image/webp,image/gif,image/avif',
    ],
    ['a PDF', ' accept="pdf"', {}, 'A PDF, at most 10 MB.', 'application/pdf'],
    [
      'what the host takes of it',
      '',
      { kinds: ['pdf'] as const },
      'A PDF, at most 10 MB.',
      'application/pdf',
    ],
    [
      'the host’s limit where it is lower',
      ' accept="pdf"',
      { maxBytes: 2.5 * 1024 ** 2 },
      'A PDF, at most 2.6 MB.',
      'application/pdf',
    ],
    [
      'its own limit where that is lower',
      ' accept="pdf" max="1"',
      { maxBytes: 2 * 1024 ** 2 },
      'A PDF, at most 1 MB.',
      'application/pdf',
    ],
  ])('[student] takes %s', async (_, attrs, more, words, accept) => {
    const m = await mount({ attrs, host: hostOf(more) });
    expect(note(m)).toBe(`${words} You can also drag a file here.`);
    expect(inputOf(m, 'Choose a file').accept).toBe(accept);
  });

  it('[student] on a phone starts with the camera, and the picker is there too; a PDF has no camera', async () => {
    Object.defineProperty(HTMLInputElement.prototype, 'capture', { configurable: true, value: '' });
    const m = await mount();
    expect(buttons(m)).toEqual(['Take a photo', 'Choose a file']);
    const input = inputOf(m, 'Take a photo');
    expect([input.accept, input.getAttribute('capture')]).toEqual(['image/*', 'environment']);
    expect(inputOf(m, 'Choose a file').hasAttribute('capture')).toBe(false);
    document.body.replaceChildren();
    expect(buttons(await mount({ attrs: ' accept="pdf"' }))).toEqual(['Choose a file']);
  });

  it('[host] without a place for files says so, holds no answer and takes none; one given later turns it on', async () => {
    const m = await mount({ host: null });
    expect([buttons(m), zone(m)]).toEqual([
      [],
      'Files cannot be attached here. Do the work on paper and show it to your teacher.',
    ]);
    expect(m.element.units()).toEqual({ answered: 0, total: 0 });
    // Taken from the browser, which would open the file in place of the page.
    expect(dragged(m, 'drop', transfer(await photo('leaf.jpg'))).defaultPrevented).toBe(true);
    await settled(m);
    expect([m.changes, m.player.getAnswers()]).toEqual([[], {}]);
    const host = hostOf();
    m.player.fileStore = host;
    await settled(m);
    expect(buttons(m)).toEqual(['Choose a file']);
    await attach(m, host, fileOf('leaf.jpg'), 'files/7');
    expect(m.player.getAnswers()).toEqual({ [m.element.id]: 'files/7' });
  });

  it('[host] is off as well where the host takes nothing the question asks for', async () => {
    const m = await mount({ attrs: ' accept="pdf"', host: hostOf({ kinds: ['image'] }) });
    expect([buttons(m), m.element.units()]).toEqual([[], { answered: 0, total: 0 }]);
  });
});

describe('a file on its way', () => {
  it('[student] Given a picked photo, When the host has kept it, Then the picture shows and the answer is its address', async () => {
    const host = hostOf();
    const m = await mount({ host });
    const file = await photo('leaf.jpg');
    await choose(m, 'Choose a file', file);
    expect(host.given.map((one) => [one.file, one.options.element])).toEqual([[file, m.element.id]]);
    // Its small picture, its name, how far it is, and the way out.
    const bar = m.root.querySelector('[role="progressbar"]') as HTMLElement;
    expect([buttons(m), zone(m)]).toEqual([['Stop'], 'leaf.jpg Stop']);
    expect(bar.ariaLabel).toBe('Sending “leaf.jpg”.');
    await heard(m, 'Sending “leaf.jpg”.');
    // Until the host says how much of it is there, the bar says nothing either.
    expect(bar.hasAttribute('aria-valuenow')).toBe(false);
    host.given[0]?.options.progress(0.256);
    await settled(m);
    expect(bar.getAttribute('aria-valuenow')).toBe('26');
    const [filled, whole] = [bar.firstElementChild as HTMLElement, bar];
    expect(filled.offsetWidth / whole.clientWidth).toBeCloseTo(0.26, 1);
    expect([m.player.getAnswers(), m.element.units()]).toEqual([{}, { answered: 0, total: 1 }]);
    host.given[0]?.keep('files/7');
    await settled(m);
    expect(m.player.getAnswers()).toEqual({ [m.element.id]: 'files/7' });
    // The first change only says that something is on its way.
    expect(m.changes).toEqual([{}, { [m.element.id]: 'files/7' }]);
    expect(m.element.units()).toEqual({ answered: 1, total: 1 });
    await vi.waitFor(() => expect(m.root.querySelector('[part="picture"] canvas')).not.toBeNull());
    expect([text(m.root.querySelector('strong')), buttons(m)]).toEqual(['leaf.jpg', ['Replace', 'Remove']]);
    expect(text(m.root.querySelector('.size'))).toBe(`${Math.ceil(file.size / 1000)} kB`);
    expect(text(m.root.querySelector('.done'))).toBe('The picture is attached.');
    await heard(m, 'The picture is attached.');
  });

  it('[student] shows a PDF by its name, with the sign of a file', async () => {
    const host = hostOf();
    const m = await mount({ host });
    await attach(m, host, fileOf('my tree.pdf', 'application/pdf', 1_250_000), 'files/8');
    const picture = m.root.querySelector('[part="picture"]') as HTMLElement;
    expect([picture.querySelector('canvas'), picture.querySelector('svg') !== null]).toEqual([null, true]);
    expect(zone(m)).toBe('my tree.pdf 1.3 MB The file is attached. Replace Remove');
  });

  it('[student] shows a picture the browser cannot open by its name too', async () => {
    const host = hostOf();
    const m = await mount({ host });
    await attach(m, host, fileOf('leaf.png', 'image/png'), 'files/8');
    expect(m.root.querySelector('[part="picture"] svg')).not.toBeNull();
    expect(zone(m)).toBe('leaf.png 2 kB The picture is attached. Replace Remove');
  });

  it('[student] can be stopped: the host hears it, and the file attached before stays', async () => {
    const host = hostOf();
    const m = await mount({ host });
    await choose(m, 'Choose a file', fileOf('leaf.jpg'));
    button(m, 'Stop').click();
    await settled(m);
    expect(host.given[0]?.options.signal.aborted).toBe(true);
    expect([buttons(m), m.player.getAnswers()]).toEqual([['Choose a file'], {}]);
    await heard(m, 'Sending was stopped.');
    // What the host still says of it comes too late.
    host.given[0]?.keep('files/late');
    await settled(m);
    expect(m.player.getAnswers()).toEqual({});

    await attach(m, host, fileOf('leaf.jpg'), 'files/1');
    await choose(m, 'Replace', fileOf('better.jpg'));
    expect(m.player.getAnswers()).toEqual({ [m.element.id]: 'files/1' });
    button(m, 'Stop').click();
    await settled(m);
    expect([text(m.root.querySelector('strong')), m.player.getAnswers(), host.removed]).toEqual([
      'leaf.jpg',
      { [m.element.id]: 'files/1' },
      [],
    ]);
  });

  it('[student] that does not arrive says so and can be sent again as it is', async () => {
    const host = hostOf();
    const m = await mount({ host });
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const file = fileOf('leaf.jpg');
    await choose(m, 'Choose a file', file);
    const fault = new Error('503');
    host.given[0]?.fail(fault);
    await settled(m);
    const words = '“leaf.jpg” was not sent. Check your connection and try again.';
    expect([note(m), buttons(m)]).toEqual([words, ['Try again', 'Choose a file']]);
    await heard(m, words);
    // The page's maker finds the fault itself in the console.
    expect(errors.mock.calls).toEqual([[fault]]);
    button(m, 'Try again').click();
    await settled(m);
    expect(host.given.map((one) => one.file)).toEqual([file, file]);
    host.given[1]?.keep('files/2');
    await settled(m);
    expect([m.player.getAnswers(), note(m)]).toEqual([{ [m.element.id]: 'files/2' }, '']);
  });

  it('[host] refused shows the host’s own words, and nothing to try again', async () => {
    const host = hostOf();
    const m = await mount({ host });
    await choose(m, 'Choose a file', fileOf('leaf.jpg'));
    host.given[0]?.fail(new UploadRefused('Your class has no space left. Tell your teacher.'));
    await settled(m);
    expect([note(m), buttons(m)]).toEqual([
      'Your class has no space left. Tell your teacher.',
      ['Choose a file'],
    ]);
    await heard(m, 'Your class has no space left. Tell your teacher.');
  });

  it('[student] is given up once the question is gone, and not when the player only moves it', async () => {
    const host = hostOf();
    const m = await mount({ host });
    await choose(m, 'Choose a file', fileOf('leaf.jpg'));
    const { signal } = (host.given[0] as Given).options;
    const parent = m.element.parentElement as HTMLElement;
    parent.append(m.element);
    await settled(m);
    expect([signal.aborted, buttons(m)]).toEqual([false, ['Stop']]);
    m.element.remove();
    await settled(m);
    expect(signal.aborted).toBe(true);
  });
});

describe('a file the question does not take', () => {
  it.each([
    [
      'too large',
      ' max="1"',
      [fileOf('leaf.jpg', 'image/jpeg', 1024 ** 2 + 1)],
      '“leaf.jpg” is 1.1 MB. Choose a picture or a PDF of at most 1 MB.',
    ],
    [
      'of another kind',
      ' accept="image"',
      [fileOf('leaf.pdf', 'application/pdf')],
      '“leaf.pdf” cannot be attached. Choose a JPG, PNG, WebP, GIF or AVIF picture.',
    ],
    [
      'of a kind the browser does not know',
      ' accept="pdf"',
      [fileOf('leaf', '')],
      '“leaf” cannot be attached. Choose a PDF.',
    ],
    [
      'that can carry a script',
      '',
      [fileOf('leaf.svg', 'image/svg+xml')],
      '“leaf.svg” cannot be attached. Choose a PDF or a JPG, PNG, WebP, GIF or AVIF picture.',
    ],
    ['with nothing in it', '', [fileOf('leaf.jpg', 'image/jpeg', 0)], '“leaf.jpg” has nothing in it.'],
    [
      'with another one',
      '',
      [fileOf('one.jpg'), fileOf('two.jpg')],
      'Choose one file. To send several pages, put them in one file or one photo.',
    ],
  ])('[student] %s is not sent, and the student hears why', async (_, attrs, files, words) => {
    const host = hostOf();
    const m = await mount({ attrs, host });
    dragged(m, 'drop', transfer(...files));
    await settled(m);
    expect([note(m), host.given, m.player.getAnswers()]).toEqual([words, [], {}]);
    await heard(m, words);
    // The words go with the next file that is taken.
    await choose(m, 'Choose a file', fileOf('leaf', attrs.includes('pdf') ? 'application/pdf' : 'image/png'));
    expect([note(m), host.given.length]).toEqual(['', 1]);
  });

  it('[student] exactly at the limit is sent', async () => {
    const host = hostOf();
    const m = await mount({ attrs: ' max="1"', host });
    await choose(m, 'Choose a file', fileOf('leaf.jpg', 'image/jpeg', 1024 ** 2));
    expect(host.given).toHaveLength(1);
  });

  it('[student] leaves the attached one where it is', async () => {
    const host = hostOf();
    const m = await mount({ host });
    await attach(m, host, fileOf('leaf.jpg'), 'files/1');
    await choose(m, 'Replace', fileOf('leaf.txt', 'text/plain'));
    expect(m.player.getAnswers()).toEqual({ [m.element.id]: 'files/1' });
    expect([text(m.root.querySelector('strong')), note(m)]).toEqual([
      'leaf.jpg',
      '“leaf.txt” cannot be attached. Choose a PDF or a JPG, PNG, WebP, GIF or AVIF picture.',
    ]);
    expect(button(m, 'Replace').getAttribute('aria-describedby')).toBe('note');
  });
});

describe('another file, or none', () => {
  it('[student] takes the place of the first only when it is there; the host may then forget the first', async () => {
    const host = hostOf();
    const m = await mount({ host });
    await attach(m, host, fileOf('leaf.jpg'), 'files/1');
    await choose(m, 'Replace', fileOf('better.jpg'));
    expect([m.player.getAnswers(), host.removed]).toEqual([{ [m.element.id]: 'files/1' }, []]);
    host.given[1]?.keep('files/2');
    await settled(m);
    expect([m.player.getAnswers(), host.removed]).toEqual([{ [m.element.id]: 'files/2' }, ['files/1']]);
    expect(text(m.root.querySelector('strong'))).toBe('better.jpg');
  });

  it('[host] may keep one file a question, under one address: that is not forgotten', async () => {
    const host = hostOf();
    const m = await mount({ host });
    await attach(m, host, fileOf('leaf.jpg'), 'files/leaf');
    await attach(m, host, fileOf('better.jpg', 'image/jpeg', 5000), 'files/leaf');
    expect([host.removed, zone(m)]).toEqual([[], 'better.jpg 5 kB The picture is attached. Replace Remove']);
    // Its new name is kept with the attempt.
    await vi.waitFor(() =>
      expect(m.snapshots.at(-1)?.ui[m.element.id]).toEqual({
        name: 'better.jpg',
        size: 5000,
        type: 'image/jpeg',
      }),
    );
  });

  it('[student] taken out leaves the question as it was, and the host may forget the file', async () => {
    const fault = new Error('gone already');
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const removed: string[] = [];
    const host = hostOf({
      remove: async (address) => {
        removed.push(address);
        throw fault;
      },
    });
    const m = await mount({ host });
    await attach(m, host, fileOf('leaf.jpg'), 'files/1');
    button(m, 'Remove').click();
    await settled(m);
    expect([m.player.getAnswers(), buttons(m), removed]).toEqual([{}, ['Choose a file'], ['files/1']]);
    await heard(m, 'The file was removed.');
    // A host that could not forget it is the page's trouble, not the student's.
    expect(errors.mock.calls).toEqual([[fault]]);
  });

  it('[student] a new start gives up what is on its way and empties the question, but forgets no file', async () => {
    const host = hostOf();
    const m = await mount({ host });
    await attach(m, host, fileOf('leaf.jpg'), 'files/1');
    await choose(m, 'Replace', fileOf('better.jpg'));
    expect(m.player.reset()).toBe(true);
    await settled(m);
    expect(host.given[1]?.options.signal.aborted).toBe(true);
    expect([m.player.getAnswers(), buttons(m), host.removed]).toEqual([{}, ['Choose a file'], []]);
  });
});

describe('a name too long for its line', () => {
  it.each(['sending', 'attached'])('breaks before the extension, not inside it, while %s', async (state) => {
    const host = hostOf();
    const m = await mount({ host, width: 390 });
    const name = 'my-composition_about_the_heron.pdf';
    if (state === 'attached') await attach(m, host, fileOf(name, 'application/pdf'), 'files/1');
    else await choose(m, 'Choose a file', fileOf(name, 'application/pdf'));
    const shown = m.root.querySelector(state === 'attached' ? 'strong' : '.way p') as HTMLElement;
    expect(shown.textContent?.trim()).toBe(name);
    const extension = document.createRange();
    extension.selectNodeContents(shown);
    extension.setStartAfter(shown.querySelector('wbr') as HTMLElement);
    expect(extension.toString().trim()).toBe('.pdf');
    let broken = 0;
    for (let width = 60; width < 320; width += 4) {
      shown.style.cssText = `display: block; inline-size: ${width}px`;
      if (extension.getClientRects().length > 1) broken += 1;
    }
    expect(broken).toBe(0);
  });
});

describe('a drop', () => {
  it.each(['light', 'dark', 'hc'] as const)(
    '[student] is taken where the place shows it: a doubled edge, in the %s theme too',
    async (theme) => {
      const m = await mount({ theme });
      const place = m.root.querySelector('[part="zone"]') as HTMLElement;
      const edges = () => {
        const { borderTopStyle, outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(place);
        return outlineStyle === 'none' ? [borderTopStyle] : [borderTopStyle, outlineWidth, outlineOffset];
      };
      expect(edges()).toEqual(['solid']);
      dragged(m, 'dragover', transfer(fileOf('leaf.jpg')));
      await settled(m);
      expect(edges()).toEqual(['solid', '2px', '-4px']);
    },
  );

  it('[student] anywhere on the question sends the file', async () => {
    const host = hostOf();
    const m = await mount({ host });
    const data = transfer(fileOf('leaf.jpg'));
    const place = m.root.querySelector('[part="zone"]') as HTMLElement;
    expect(dragged(m, 'dragenter', data).defaultPrevented).toBe(true);
    const over = dragged(m, 'dragover', data);
    await settled(m);
    expect([over.defaultPrevented, over.dataTransfer?.dropEffect, place.dataset.over]).toEqual([
      true,
      'copy',
      '',
    ]);
    dragged(m, 'dragleave', data);
    await settled(m);
    expect(place.dataset.over).toBeUndefined();
    dragged(m, 'dragover', data);
    expect(dragged(m, 'drop', data).defaultPrevented).toBe(true);
    await settled(m);
    expect([host.given.map((one) => one.file.name), place.dataset.over]).toEqual([['leaf.jpg'], undefined]);
  });

  it('[student] of anything but a file is left to the browser', async () => {
    const m = await mount();
    const data = new DataTransfer();
    data.setData('text/plain', 'a leaf');
    expect([
      dragged(m, 'dragover', data).defaultPrevented,
      dragged(m, 'drop', data).defaultPrevented,
    ]).toEqual([false, false]);
  });

  it('[student] on work handed in does nothing, and no file opens in place of the page', async () => {
    const host = hostOf();
    const m = await mount({ host, policy: TEST_POLICY });
    await m.player.submit();
    await settled(m);
    const data = transfer(fileOf('leaf.jpg'));
    const over = dragged(m, 'dragover', data);
    expect([over.defaultPrevented, over.dataTransfer?.dropEffect]).toEqual([true, 'none']);
    expect(dragged(m, 'drop', data).defaultPrevented).toBe(true);
    await settled(m);
    expect([host.given, zone(m)]).toEqual([[], 'No file was attached.']);
  });
});

describe('after a reload', () => {
  const kept = async (host: Host): Promise<Snapshot> => {
    const m = await mount({ host });
    await attach(m, host, await photo('leaf.jpg'), 'files/leaf.jpg');
    await vi.waitFor(() => expect(m.snapshots.at(-1)?.answers).toEqual({ [m.element.id]: 'files/leaf.jpg' }));
    const snapshot = m.snapshots.at(-1) as Snapshot;
    document.body.replaceChildren();
    return snapshot;
  };

  it('[student] the file is there: its name at once, its picture once the host opens it', async () => {
    const snapshot = await kept(hostOf());
    let show = (_: Blob): void => {};
    const open = vi.fn(
      (_: string) =>
        new Promise<Blob>((resolve) => {
          show = resolve;
        }),
    );
    const m = await mount({ host: hostOf({ open }), snapshot });
    const size = `${Math.ceil((await photo('leaf.jpg')).size / 1000)} kB`;
    expect(zone(m)).toBe(`leaf.jpg ${size} The picture is attached. Replace Remove`);
    const place = m.root.querySelector('[part="picture"]') as HTMLElement;
    const box = place.getBoundingClientRect();
    show(await photo('leaf.jpg'));
    await vi.waitFor(() => expect(place.querySelector('canvas')).not.toBeNull());
    // Asked once, whatever is rendered again, and nothing moves when it comes.
    m.element.disabled = true;
    await settled(m);
    expect(open.mock.calls).toEqual([['files/leaf.jpg']]);
    expect(place.getBoundingClientRect()).toEqual(box);
  });

  it('[host] that opens no files shows the name alone, and one that fails too', async () => {
    const snapshot = await kept(hostOf());
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fault = new Error('404');
    for (const host of [hostOf(), hostOf({ open: () => Promise.reject(fault) })]) {
      const m = await mount({ host, snapshot });
      expect([text(m.root.querySelector('strong')), text(m.root.querySelector('.done'))]).toEqual([
        'leaf.jpg',
        'The picture is attached.',
      ]);
      expect(m.root.querySelector('[part="picture"] svg')).not.toBeNull();
      document.body.replaceChildren();
    }
    expect(errors.mock.calls).toEqual([[fault]]);
  });

  it('[host] without what the player kept of it, the file says itself what it is', async () => {
    const snapshot = { ...(await kept(hostOf())), ui: {} };
    const m = await mount({ host: hostOf({ open: () => photo('leaf.jpg') }), snapshot });
    await vi.waitFor(() => expect(m.root.querySelector('[part="picture"] canvas')).not.toBeNull());
    expect(text(m.root.querySelector('strong'))).toBe('leaf.jpg');
    document.body.replaceChildren();
    // And where nobody knows anything of it, only that it is there.
    const bare = await mount({ snapshot });
    expect(zone(bare)).toBe('The file is attached. Replace Remove');
  });

  it('[host] with files off by now still shows that one is attached, with no buttons', async () => {
    const snapshot = await kept(hostOf());
    const m = await mount({ host: null, snapshot });
    expect([buttons(m), text(m.root.querySelector('strong'))]).toEqual([[], 'leaf.jpg']);
    expect(m.player.getAnswers()).toEqual({ [m.element.id]: 'files/leaf.jpg' });
  });
});

describe('handing in', () => {
  const footer = ({ player }: Mounted): string[] =>
    [...(player.shadowRoot?.querySelectorAll<HTMLButtonElement>('.footer button') ?? [])]
      .filter((one) => one.getClientRects().length > 0)
      .map((one) => text(one));
  const press = async (m: Mounted, name: string): Promise<void> => {
    const found = [...(m.player.shadowRoot?.querySelectorAll('button') ?? [])].find(
      (one) => text(one) === name,
    );
    if (found === undefined) throw new Error(`no "${name}" among ${footer(m)}`);
    found.click();
    await settled(m);
  };
  const question = ({ player }: Mounted): string =>
    text(player.shadowRoot?.querySelector('[role="group"] p, .confirm p'));

  it('[student] while a file is on its way asks first; once it is there the question is only whether to hand in', async () => {
    const host = hostOf();
    const m = await mount({ host, policy: TEST_POLICY });
    await choose(m, 'Choose a file', fileOf('leaf.jpg'));
    await press(m, 'Hand in');
    expect(m.submits).toEqual([]);
    expect(question(m)).toBe('A file is still being sent and would not be handed in. Hand in anyway?');
    host.given[0]?.keep('files/1');
    await settled(m);
    expect(question(m)).toBe('Hand in now?');
    await press(m, 'Hand in');
    await vi.waitFor(() => expect(m.submits).toHaveLength(1));
    expect(m.submits[0]?.answers).toEqual({ [m.element.id]: 'files/1' });
    await settled(m);
    expect(zone(m)).toBe('leaf.jpg 2 kB The picture is attached.');
  });

  it('[student] all the same leaves the file out and says so', async () => {
    const host = hostOf();
    const m = await mount({ host, policy: TEST_POLICY });
    await choose(m, 'Choose a file', fileOf('leaf.jpg'));
    await press(m, 'Hand in');
    await press(m, 'Hand in anyway');
    await vi.waitFor(() => expect(m.submits).toHaveLength(1));
    await settled(m);
    expect([m.submits[0]?.answers, host.given[0]?.options.signal.aborted]).toEqual([{}, true]);
    expect([zone(m), buttons(m)]).toEqual(['“leaf.jpg” was not sent before the work was handed in.', []]);
  });

  it('[student] who starts over while a file is on its way is asked first', async () => {
    const host = hostOf();
    const m = await mount({ host });
    await m.player.check();
    await choose(m, 'Choose a file', fileOf('leaf.jpg'));
    await press(m, 'Start over');
    expect([question(m), host.given[0]?.options.signal.aborted]).toEqual([
      'Start over? This deletes all your answers.',
      false,
    ]);
    await press(m, 'Delete and start over');
    expect([buttons(m), host.given[0]?.options.signal.aborted]).toEqual([['Choose a file'], true]);
  });

  it('[teacher] with files off tells nobody that an answer went to the teacher', async () => {
    const off = await mount({ host: null, policy: TEST_POLICY });
    await off.player.submit();
    await settled(off);
    expect(text(off.player.shadowRoot?.querySelector('.root'))).not.toContain('sent to your teacher');
    document.body.replaceChildren();
    const on = await mount({ policy: TEST_POLICY });
    await on.player.submit();
    await settled(on);
    expect(text(on.player.shadowRoot?.querySelector('.root'))).toContain('sent to your teacher');
  });
});

describe('a model answer', () => {
  it('[student] is said in words, and no host is asked for a file of that name', async () => {
    const open = vi.fn(() => Promise.reject(new Error('no such file')));
    const host = hostOf({ open });
    const m = await mount({
      host,
      inside:
        '<astl-rubric points="1"><astl-model-answer>A whole leaf, flat and dry.</astl-model-answer></astl-rubric>',
    });
    const compare = (): HTMLButtonElement =>
      [...(m.player.shadowRoot?.querySelectorAll('button') ?? [])].find((one) =>
        text(one).startsWith('Show the model answer'),
      ) as HTMLButtonElement;
    expect(compare().ariaDisabled).toBe('true');
    expect(text(compare().parentElement)).toContain('Add your work first.');
    await attach(m, host, fileOf('leaf.jpg'), 'files/1');
    compare().click();
    const model = await vi.waitFor(() => {
      const found = m.player.shadowRoot?.querySelector<HTMLElement>('[part~="model-answer"]');
      if (!found?.shadowRoot?.querySelector('[part="model"]')) throw new Error('no model answer');
      return found;
    });
    expect(text(model.shadowRoot?.querySelector('[role="group"]'))).toBe('A whole leaf, flat and dry.');
    expect(model.shadowRoot?.querySelector('[role="group"]')?.ariaLabel).toBe('Model answer');
    expect(model.shadowRoot?.querySelector('button')).toBeNull();
    expect(open).not.toHaveBeenCalled();
  });
});

describe('with a keyboard and a screen reader', () => {
  it('[student] the focus stays in the question whatever becomes of its buttons', async () => {
    const host = hostOf();
    const m = await mount({ host });
    const focused = (): string => text(m.root.activeElement);
    button(m, 'Choose a file').focus();
    await choose(m, 'Choose a file', fileOf('leaf.jpg'));
    expect(focused()).toBe('Stop');
    host.given[0]?.keep('files/1');
    await settled(m);
    expect(focused()).toBe('Replace');
    await userEvent.tab();
    expect(focused()).toBe('Remove');
    await userEvent.keyboard('{Enter}');
    await settled(m);
    expect(focused()).toBe('Choose a file');
    // A student who has gone on is left where they are.
    await choose(m, 'Choose a file', fileOf('leaf.jpg'));
    (m.root.activeElement as HTMLElement | null)?.blur();
    host.given[1]?.keep('files/2');
    await settled(m);
    expect(m.root.activeElement).toBeNull();
  });

  it('[student] on a phone, at the bottom edge of the window: the button with the focus is in sight', async () => {
    const host = hostOf();
    const m = await mount({ host, width: 300 });
    m.player.style.marginBlock = '1500px';
    scrollBy(0, button(m, 'Choose a file').getBoundingClientRect().bottom - innerHeight + 4);
    const focused = (): [string, boolean] => {
      const { top, bottom } = (m.root.activeElement as Element).getBoundingClientRect();
      return [text(m.root.activeElement), top > 0 && bottom < innerHeight];
    };
    button(m, 'Choose a file').focus();
    await choose(m, 'Choose a file', await photo('leaf.jpg'));
    expect(focused()).toEqual(['Stop', true]);
    host.given[0]?.keep('files/1');
    await expect.poll(() => m.root.querySelector('canvas')?.checkVisibility()).toBe(true);
    expect(focused()).toEqual(['Replace', true]);
  });

  it('[student] every stop shows its ring', async () => {
    const host = hostOf();
    const m = await mount({ host });
    expect(await stops(m.root)).toEqual(allSeen('Choose a file'));
    await attach(m, host, fileOf('leaf.jpg'), 'files/1');
    expect(await stops(m.root)).toEqual(allSeen('Replace', 'Remove'));
  });

  it('[student] the question is one group with its prompt for a name; the picture adds nothing to what is read', async () => {
    const host = hostOf();
    const m = await mount({ host });
    await attach(m, host, await photo('leaf.jpg'), 'files/1');
    await vi.waitFor(() => expect(m.root.querySelector('canvas')).not.toBeNull());
    expect(await named('group')).toContain('Press a leaf and take a photo of it.');
    expect(await named('image')).toEqual([]);
    expect(m.root.querySelector('[part="zone"]')?.getAttribute('lang')).toBe('en');
  });
});

describe('the look', () => {
  /** Each state a student meets, one after the other. */
  async function* states(m: Mounted, host: Host): AsyncGenerator<string> {
    yield 'empty';
    await choose(m, inputNames(m), fileOf('wiersz.txt', 'text/plain'));
    yield 'refused';
    const file = await photo('a-long-name-of-a-file-that-a-camera-gave-it-20261230_164512_0001.jpg');
    await choose(m, inputNames(m), file);
    yield 'sending';
    host.given[0]?.options.progress(0.6);
    await settled(m);
    yield 'half way';
    host.given[0]?.fail(new Error('no'));
    await settled(m);
    yield 'failed';
    button(m, m.player.locale === 'pl' ? 'Spróbuj jeszcze raz' : 'Try again').click();
    await settled(m);
    host.given[1]?.keep('files/1');
    await vi.waitFor(() => expect(m.root.querySelector('.attached canvas')).not.toBeNull());
    yield 'attached';
    m.element.disabled = true;
    await settled(m);
    yield 'handed in';
  }
  const inputNames = (m: Mounted): string => (m.player.locale === 'pl' ? 'Wybierz plik' : 'Choose a file');

  it.each(['light', 'dark', 'hc'] as const)(
    '[student] is readable and large enough to press in every state: %s',
    async (theme) => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const host = hostOf();
      const m = await mount({ host, theme });
      for await (const state of states(m, host)) {
        expectTargetSizes(m.root, state);
        expectReadableText(m.root, state);
        expectVerdictBordersOnly(m.root, state);
        await expectNoSeriousViolations(m.player);
      }
    },
  );

  it.each([
    ['the narrowest phone', 320, '100%'],
    ['large text on a phone', 390, '200%'],
  ])('[student] fits %s, in Polish too', async (_, width, size) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    document.documentElement.style.fontSize = size;
    try {
      for (const locale of ['en', 'pl']) {
        const host = hostOf();
        const m = await mount({ host, width, locale });
        const place = m.root.querySelector('fieldset') as HTMLElement;
        for await (const state of states(m, host)) {
          expect(place.scrollWidth, `${locale}, ${state}`).toBeLessThanOrEqual(place.clientWidth);
          expectNoOverflow(m.player.shadowRoot?.querySelector('.canvas') as HTMLElement);
          // The long name of a file breaks where it has to.
          const words = brokenWords(m.root).filter((word) => !/\d/.test(word));
          expect(words, `${locale}, ${state}`).toEqual([]);
          for (const one of m.root.querySelectorAll('button')) {
            expect(one.scrollWidth, `${locale}, ${state}: ${text(one)}`).toBeLessThanOrEqual(one.clientWidth);
            expect(outOf(one, '.zone'), `${locale}, ${state}: ${text(one)}`).toBeLessThanOrEqual(0);
          }
        }
        document.body.replaceChildren();
      }
    } finally {
      document.documentElement.style.fontSize = '';
    }
  });

  it('[student] shows all of the picture, upright or not, in a box that has its size before it', async () => {
    const host = hostOf();
    const m = await mount({ host });
    // One of these is upright (files.ts).
    for (const name of ['leaf.jpg', 'tree.jpg', 'trees.jpg']) {
      await attach(m, host, await photo(name), `files/${name}`);
      const place = m.root.querySelector('[part="picture"]') as HTMLElement;
      const box = place.getBoundingClientRect();
      expect([Math.round(box.width), Math.round(box.height)], name).toEqual([240, 180]);
      const canvas = await vi.waitFor(() => {
        const found = place.querySelector('canvas');
        expect(found).not.toBeNull();
        return found as HTMLCanvasElement;
      });
      expect(Math.max(canvas.width, canvas.height), name).toBe(720);
      expect(getComputedStyle(canvas).objectFit, name).toBe('scale-down');
      expect(place.getBoundingClientRect(), name).toEqual(box);
    }
  });

  it('[student] tells in forced colours how far a file is', async () => {
    const host = hostOf();
    const m = await mount({ host });
    await choose(m, 'Choose a file', fileOf('leaf.jpg'));
    host.given[0]?.options.progress(0.5);
    await settled(m);
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    try {
      const bar = m.root.querySelector('.bar') as HTMLElement;
      const filled = getComputedStyle(bar.firstElementChild as Element).backgroundColor;
      expect(filled).not.toBe(getComputedStyle(bar).backgroundColor);
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    }
  });

  it('[student] keeps the bar still where less motion is asked for', async () => {
    const host = hostOf();
    const m = await mount({ host });
    await choose(m, 'Choose a file', fileOf('leaf.jpg'));
    const running = (): number => m.root.querySelector('.bar > span')?.getAnimations().length ?? 0;
    expect(running()).toBe(1);
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    try {
      expect(running()).toBe(0);
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    }
    host.given[0]?.options.progress(0.5);
    await settled(m);
    expect(running()).toBe(0);
  });
});
