/**
 * Two inspector field options for media: a `url` attribute field with `accept` uploads a file with the host's
 * `uploadAsset` (here a video's file, poster and captions) and takes a picture from its library (`pickPicture`: the
 * poster, the picture under a drawing), and a `multiline` text list edits each child in a text area that keeps its
 * line breaks (an audio's transcript).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import { type PickPicture, type UploadAsset, type UploadedAsset, UploadRefused } from './authoring.js';
import { EDITOR_NAMESPACE } from './messages.js';
import {
  authoringWithTests,
  expectTargets,
  type Kit,
  mountKit,
  root,
  settle,
  text,
  waitFor,
} from './testing/kit.js';

const VIDEO = '<astl-doc lang="en">\n  <astl-video id="v1" label="A ball rolls"></astl-video>\n</astl-doc>';
const DRAWING =
  '<astl-doc lang="en">\n  <astl-drawing id="d1"><astl-prompt>Plan a garden.</astl-prompt></astl-drawing>\n</astl-doc>';
const AUDIO =
  '<astl-doc lang="en">\n  <astl-audio id="a1" src="https://media.example.org/a.mp3"><astl-transcript>One</astl-transcript></astl-audio>\n</astl-doc>';

afterEach(() => {
  document.body.replaceChildren();
});

async function show(kit: Kit, id: string): Promise<ShadowRoot> {
  kit.adapter.select(id);
  await settle(kit);
  return root(kit.inspector);
}

function pick(input: HTMLInputElement, name: string, type: string): void {
  const transfer = new DataTransfer();
  transfer.items.add(new File(['x'], name, { type }));
  input.files = transfer.files;
  input.dispatchEvent(new Event('change'));
}

describe('a url field with accept', () => {
  it('offers an upload of the files it takes, named by its field, and writes the address it gives', async () => {
    const uploaded: string[] = [];
    const upload: UploadAsset = async (file) => {
      uploaded.push(`${file.name} ${file.type}`);
      return { src: `https://cdn.example.org/${file.name}` };
    };
    const authoring = authoringWithTests('en', { uploadAsset: upload });
    const kit = await mountKit(VIDEO, { authoring, width: 480 });
    const inspector = await show(kit, 'v1');
    const buttons = [...inspector.querySelectorAll<HTMLButtonElement>('.upload button')];
    expect(buttons.map((b) => [text(b), b.getAttribute('aria-label')])).toEqual([
      ['Upload a file', 'Upload a file: Video file (mp4 or webm)'],
      ['Upload a file', 'Upload a file: Poster (optional)'],
      ['Upload a file', 'Upload a file: Captions (WebVTT file)'],
    ]);
    const inputs = [...inspector.querySelectorAll<HTMLInputElement>('input[type="file"]')];
    expect(inputs.map((i) => [i.dataset.name, i.accept, i.hidden])).toEqual([
      ['src', 'video/mp4,video/webm', true],
      ['poster', 'image/*', true],
      ['captions', '.vtt,text/vtt', true],
    ]);
    // The button opens the browser's file picker.
    let opened = 0;
    inputs[0]?.addEventListener('click', (event) => {
      opened++;
      event.preventDefault();
    });
    buttons[0]?.click();
    expect(opened).toBe(1);
    pick(inputs[0] as HTMLInputElement, 'ramp.webm', 'video/webm');
    await waitFor(() => kit.adapter.getElement('v1')?.includes('src='));
    expect(kit.adapter.getElement('v1')).toBe(
      '<astl-video id="v1" label="A ball rolls" src="https://cdn.example.org/ramp.webm"></astl-video>',
    );
    expect(uploaded).toEqual(['ramp.webm video/webm']);
    await settle(kit);
    expect(text(root(kit.inspector).querySelector('[role="status"]'))).toBe('Uploaded.');
    expect((root(kit.inspector).querySelector('[data-name="src"]') as HTMLInputElement).value).toBe(
      'https://cdn.example.org/ramp.webm',
    );
    expectTargets(root(kit.inspector), 'inspector', { buttons: 24 });
    await expectNoSeriousViolations(kit.inspector);
  });

  it('refuses an address the URL policy blocks, asked with the tag and attribute, and says a failure', async () => {
    const asked: string[] = [];
    let next: () => Promise<{ src: string }> = async () => ({ src: 'javascript:alert(1)' });
    const authoring = authoringWithTests('pl', {
      uploadAsset: () => next(),
      urlPolicy: (url, { tag, attribute }) => {
        asked.push(`${tag} ${attribute}`);
        return url.startsWith('https://');
      },
    });
    const kit = await mountKit(VIDEO.replace('lang="en"', 'lang="pl"'), { authoring });
    const inspector = await show(kit, 'v1');
    const captions = inspector.querySelector('input[type="file"][data-name="captions"]') as HTMLInputElement;
    // What the upload says, beside its own field.
    const alert = () =>
      text(
        root(kit.inspector)
          .querySelector('input[type="file"][data-name="captions"]')
          ?.closest('.upload')
          ?.querySelector('[role="alert"]'),
      );
    pick(captions, 'ramp.vtt', 'text/vtt');
    await waitFor(() => alert() !== '');
    expect(alert()).toBe(authoring.t(EDITOR_NAMESPACE, 'inspector.uploadBlocked'));
    expect(asked).toContain('astl-video captions');
    expect(kit.adapter.getElement('v1')).not.toContain('captions=');
    next = async () => {
      throw new Error('offline');
    };
    pick(captions, 'ramp.vtt', 'text/vtt');
    await waitFor(() => alert() === authoring.t(EDITOR_NAMESPACE, 'inspector.uploadFailed'));
    // A refusal is the host's own words, already in the editor's language: shown as it is.
    next = async () => {
      throw new UploadRefused('Plik napisów jest za duży.');
    };
    pick(captions, 'ramp.vtt', 'text/vtt');
    await waitFor(() => alert() === 'Plik napisów jest za duży.');
  });

  it('writes a late upload on the element it was for, and aborts it when another file is picked', async () => {
    const signals: AbortSignal[] = [];
    const finishes: ((src: string) => void)[] = [];
    const authoring = authoringWithTests('en', {
      uploadAsset: (_file, { signal }) => {
        signals.push(signal);
        return new Promise((resolve) => finishes.push((src) => resolve({ src })));
      },
    });
    const second = '<astl-video id="v2" label="Another"></astl-video>';
    const kit = await mountKit(VIDEO.replace('</astl-doc>', `  ${second}\n</astl-doc>`), { authoring });
    const inspector = await show(kit, 'v1');
    const src = () => inspector.querySelector('input[type="file"][data-name="src"]') as HTMLInputElement;
    pick(src(), 'one.webm', 'video/webm');
    pick(src(), 'two.webm', 'video/webm');
    expect(signals.map((s) => s.aborted)).toEqual([true, false]);
    await show(kit, 'v2');
    finishes[0]?.('https://cdn.example.org/one.webm');
    finishes[1]?.('https://cdn.example.org/two.webm');
    await waitFor(() => kit.adapter.getElement('v1')?.includes('two.webm'));
    expect(kit.adapter.getElement('v1')).not.toContain('one.webm');
    expect(kit.adapter.getElement('v2')).toBe(second);
    // The message belongs to the element it was for: the inspector shows another one.
    expect(text(root(kit.inspector).querySelector('[role="status"]'))).toBe('');
  });

  it('is an address only without an upload, and for an attribute that is no url', async () => {
    const kit = await mountKit(VIDEO, { authoring: authoringWithTests('en'), width: 480 });
    const inspector = await show(kit, 'v1');
    expect(inspector.querySelectorAll('.upload, input[type="file"]')).toHaveLength(0);
    const model = authoringWithTests('en', {
      uploadAsset: async () => ({ src: 'https://x.example/' }),
    }).inspect('<astl-video id="v1" label="A"></astl-video>');
    const accept = (name: string) =>
      model?.fields.find((f) => f.kind === 'attribute' && f.name === name && f.control === 'text');
    expect(accept('label')).toMatchObject({ accept: null });
    expect(accept('src')).toMatchObject({ accept: 'video/mp4,video/webm' });
  });
});

/** A host's library that stays open until the test closes it: what it was opened with, and how it ends. */
function library() {
  const openings: {
    readonly signal: AbortSignal;
    readonly settle: (result: UploadedAsset | null | Error) => void;
  }[] = [];
  const pickPicture: PickPicture = ({ signal }) =>
    new Promise((resolve, reject) => {
      const settle = (result: UploadedAsset | null | Error) =>
        result instanceof Error ? reject(result) : resolve(result);
      openings.push({ signal, settle });
    });
  return { openings, pickPicture };
}

const onLibrary = (shadow: ShadowRoot, name: string): HTMLButtonElement =>
  shadow.querySelector(`[data-library="${name}"]`) as HTMLButtonElement;

describe("the host's library at a url field", () => {
  it('is offered where pictures go, beside the upload or without one, and named by its field', async () => {
    const { pickPicture } = library();
    const uploadAsset: UploadAsset = async () => ({ src: 'https://cdn.example.org/a.png' });
    for (const [options, uploads] of [
      [{ pickPicture, uploadAsset }, 3],
      [{ pickPicture }, 0],
    ] as const) {
      const kit = await mountKit(VIDEO, { authoring: authoringWithTests('en', options), width: 480 });
      const inspector = await show(kit, 'v1');
      expect(
        [...inspector.querySelectorAll<HTMLElement>('[data-library]')].map((b) => b.dataset.library),
      ).toEqual(['poster']);
      expect(inspector.querySelectorAll('input[type="file"]')).toHaveLength(uploads);
      const named = page.getByRole('button', {
        name: 'Choose from the library Poster (optional)',
        exact: true,
      });
      await expect.element(named).toBeInTheDocument();
      const row = [
        ...(onLibrary(inspector, 'poster').parentElement as HTMLElement).querySelectorAll('button'),
      ];
      expect(new Set(row.map((one) => Math.round(one.getBoundingClientRect().top))).size).toBe(1);
      expectTargets(inspector, 'the card', { buttons: 24 });
      await expectNoSeriousViolations(kit.inspector);
      document.body.replaceChildren();
    }
  });

  it('writes the address and the alt text of the chosen picture, never over an alt text of its own, and gives the focus back', async () => {
    const { openings, pickPicture } = library();
    const authoring = authoringWithTests('en', {
      pickPicture,
      uploadAsset: async () => ({ src: 'https://cdn.example.org/river.png', alt: '  A river  ' }),
    });
    const kit = await mountKit(DRAWING, { authoring, width: 480 });
    const inspector = await show(kit, 'd1');
    const choose = async (result: UploadedAsset | null) => {
      onLibrary(inspector, 'src').click();
      openings.at(-1)?.settle(result);
      await waitFor(() => inspector.activeElement === onLibrary(inspector, 'src'));
      (inspector.activeElement as HTMLElement).blur();
    };
    await choose({ src: ' https://cdn.example.org/plan.png ', alt: 'A plan of a garden' });
    expect(kit.adapter.getElement('d1')).toContain(
      '<astl-drawing id="d1" src="https://cdn.example.org/plan.png" alt="A plan of a garden">',
    );
    expect(text(inspector.querySelector('.upload [role="status"]'))).toBe('Chosen from the library.');
    await choose({ src: 'https://cdn.example.org/lake.png', alt: 'A lake' });
    const lake = 'src="https://cdn.example.org/lake.png" alt="A plan of a garden"';
    expect(kit.adapter.getElement('d1')).toContain(lake);
    // Closed without a picture: nothing changes, and nothing is said.
    await choose(null);
    expect(kit.adapter.getElement('d1')).toContain(lake);
    const said = [...inspector.querySelectorAll('.upload :is([role="status"], [role="alert"])')].map(text);
    expect(said).toEqual(['', '']);
    // An uploaded picture brings its alt text too, once there is none.
    kit.adapter.replaceElement(
      'd1',
      (kit.adapter.getElement('d1') ?? '').replace('alt="A plan of a garden"', 'alt=" "'),
    );
    await settle(kit);
    pick(inspector.querySelector('input[type="file"]') as HTMLInputElement, 'river.png', 'image/png');
    await waitFor(() => kit.adapter.getElement('d1')?.includes('alt="A river"'));
    expect(kit.adapter.getElement('d1')).toContain('src="https://cdn.example.org/river.png"');
  });

  it('says why nothing was written, and drops a pick that an upload or another pick replaced', async () => {
    const { openings, pickPicture } = library();
    const uploads: AbortSignal[] = [];
    const authoring = authoringWithTests('en', {
      pickPicture,
      uploadAsset: (_file, { signal }) => {
        uploads.push(signal);
        return new Promise(() => undefined);
      },
    });
    const kit = await mountKit(DRAWING, { authoring, width: 480 });
    const inspector = await show(kit, 'd1');
    const before = kit.adapter.getElement('d1');
    const alert = () => text(inspector.querySelector('.upload [role="alert"]'));
    for (const [result, said] of [
      [{ src: 'javascript:alert(1)' }, authoring.t(EDITOR_NAMESPACE, 'picture.pickBlocked')],
      [new UploadRefused('The library is offline.'), 'The library is offline.'],
      [new Error('offline'), authoring.t(EDITOR_NAMESPACE, 'picture.pickFailed')],
    ] as const) {
      onLibrary(inspector, 'src').click();
      openings.at(-1)?.settle(result);
      await waitFor(() => alert() === said);
    }
    onLibrary(inspector, 'src').click();
    const replaced = openings.at(-1);
    pick(inspector.querySelector('input[type="file"]') as HTMLInputElement, 'slow.png', 'image/png');
    expect(replaced?.signal.aborted).toBe(true);
    onLibrary(inspector, 'src').click();
    expect(uploads.map((signal) => signal.aborted)).toEqual([true]);
    replaced?.settle({ src: 'https://cdn.example.org/late.png' });
    await settle(kit);
    expect(kit.adapter.getElement('d1')).toBe(before);
  });
});

describe('a multi-line text list', () => {
  it('edits each child in a text area whose line breaks reach the source', async () => {
    const kit = await mountKit(AUDIO, { authoring: authoringWithTests('en'), width: 480 });
    const inspector = await show(kit, 'a1');
    const area = inspector.querySelector(
      'fieldset[data-tag="astl-transcript"] textarea',
    ) as HTMLTextAreaElement;
    expect([area.getAttribute('aria-label'), area.value]).toEqual(['Transcript 1', 'One']);
    area.focus();
    area.setSelectionRange(3, 3);
    await userEvent.keyboard('{Enter}Two{Enter}Three');
    expect(kit.adapter.getElement('a1')).toContain('<astl-transcript>One\nTwo\nThree</astl-transcript>');
    // One transcript at most: no Add while it is there; Remove takes it out.
    const add = inspector.querySelector(
      'fieldset[data-tag="astl-transcript"] [data-add]',
    ) as HTMLButtonElement;
    expect(add.disabled).toBe(true);
    expect(authoringWithTests('en').inspect(kit.adapter.getElement('a1') ?? '')?.fields[2]).toMatchObject({
      kind: 'text-list',
      multiline: true,
      values: ['One\nTwo\nThree'],
    });
    await expectNoSeriousViolations(kit.inspector);
  });

  it('keeps one line per child for a text list without it', async () => {
    const kit = await mountKit(
      '<astl-doc lang="en"><p>A <astl-gap id="g1" answer="cat"><astl-alt>kitten</astl-alt></astl-gap>.</p></astl-doc>',
      { authoring: authoringWithTests('en') },
    );
    const inspector = await show(kit, 'g1');
    expect(inspector.querySelectorAll('textarea')).toHaveLength(0);
    expect(inspector.querySelectorAll('fieldset[data-tag="astl-alt"] input[type="text"]')).toHaveLength(1);
  });
});
