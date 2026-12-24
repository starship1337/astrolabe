/**
 * The kit's picture UI: the two picture fields of the inspector (`picture-regions`, `picture-points`, on the
 * test-only `<test-picture-zones>`), drawn with a pointer and typed in number fields; the host's picture library
 * (`pickPicture`) in the picture dialog and the fields; and the matrix of the grouped insert menu, the picture dialog
 * and both fields: Polish and English, every theme, axe, 44px targets, a 320px column.
 */
import { builtInStyleTemplates, PALETTE, THEMES, tokens } from '@astl/tokens';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { expectKeyboardFocusRings, expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import {
  type Authoring,
  type PickPicture,
  type PictureFields,
  type UploadAsset,
  type UploadedAsset,
  UploadRefused,
} from './authoring.js';
import type { AstlPictureDialog } from './elements/picture-dialog.js';
import { EDITOR_NAMESPACE } from './messages.js';
import {
  authoringWithTests,
  expectNoOverflow,
  expectTargets,
  type Kit,
  mountKit,
  root,
  settle,
  text,
  waitFor,
} from './testing/kit.js';

/** A picture the test server serves (the URL policy needs an absolute http address). */
const PICTURE = new URL('/packages/components/src/gap/fixtures/gap-picture/tree.svg', location.href).href;

const source = (src = PICTURE) => `<astl-doc lang="pl">
  <astl-page id="p1" label="Mapa">
    <p>Lis to <astl-gap id="g1" answer="ssak"></astl-gap>.</p>
    <test-picture-zones id="z1" src="${src}">
      <test-zone id="a" x="10" y="20" width="30" height="40" label="Las"></test-zone>
      <test-zone id="b" shape="circle" x="70" y="30" r="10"></test-zone>
      <test-zone id="c" shape="polygon" points="10,70 40,70 25,95"></test-zone>
      <test-pin id="p" x="60" y="80" label="Rzeka"></test-pin>
    </test-picture-zones>
  </astl-page>
</astl-doc>`;

const pl = authoringWithTests('pl');
const en = authoringWithTests('en');

afterEach(() => {
  document.body.replaceChildren();
});

type Field = HTMLElement & { updateComplete: Promise<unknown> };

/** The inspector showing `<test-picture-zones id="z1">`, and its two picture fields. */
async function inspect(kit: Kit): Promise<{ zones: Field; pins: Field }> {
  kit.adapter.select('z1');
  await settle(kit);
  const [zones, pins] = [...root(kit.inspector).querySelectorAll<Field>('astl-picture-field')];
  if (zones === undefined || pins === undefined) throw new Error('no picture fields');
  await Promise.all([zones.updateComplete, pins.updateComplete]);
  return { zones, pins };
}

/** The element's source as the textarea has it now. */
const zonesSource = (kit: Kit) => kit.adapter.getElement('z1') ?? '';

/** Types `value` in a number field and commits it, as a change. */
async function type(input: HTMLInputElement | undefined, value: string): Promise<void> {
  if (input === undefined) throw new Error('no input');
  input.value = value;
  input.dispatchEvent(new Event('change'));
}

const notes = (field: Field) => [...root(field).querySelectorAll('.note')].map(text);
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Picks a file in a field's (hidden) file input, as the browser's picker does. */
function pickFile(field: Field, name: string): void {
  const input = root(field).querySelector('input[type="file"]') as HTMLInputElement;
  const transfer = new DataTransfer();
  transfer.items.add(new File(['x'], name, { type: 'image/png' }));
  input.files = transfer.files;
  input.dispatchEvent(new Event('change'));
}
/** One opening of a host library the test answers by hand: its signal, and how it ends. */
interface Opening {
  readonly signal: AbortSignal;
  readonly settle: (result: UploadedAsset | null | Error) => void;
}

/** A host picture library whose openings stay open until the test settles them. */
function library(): { readonly openings: Opening[]; readonly pickPicture: PickPicture } {
  const openings: Opening[] = [];
  const pickPicture: PickPicture = ({ signal }) =>
    new Promise((resolve, reject) => {
      openings.push({
        signal,
        settle: (result) => (result instanceof Error ? reject(result) : resolve(result)),
      });
    });
  return { openings, pickPicture };
}

const numbers = (item: Element | null | undefined) => [
  ...(item?.querySelectorAll<HTMLInputElement>('input[type="number"]') ?? []),
];
const item = (field: Field, index: number) => root(field).querySelector(`li[data-index="${index}"]`);

describe('picture-regions and picture-points fields', () => {
  it('draws the zones and pins over the picture, in palette colours and numbered, never by colour alone', async () => {
    const setAttribute = vi.spyOn(Element.prototype, 'setAttribute');
    const kit = await mountKit(source(), { authoring: pl, width: 480 });
    const { zones, pins } = await inspect(kit);
    // Badges are placed through the CSSOM: a strict Content Security Policy blocks a style attribute.
    const styled = setAttribute.mock.calls.filter(
      ([name], k) =>
        name === 'style' && (setAttribute.mock.contexts[k] as Element).classList.contains('badge'),
    );
    setAttribute.mockRestore();
    expect(styled).toEqual([]);
    const shadow = root(zones);
    expect(text(shadow.querySelector('fieldset > legend'))).toBe('Strefy');
    expect(text(shadow.querySelector('fieldset > .note'))).toBe('Części obrazka, które uczeń może wskazać.');
    const img = shadow.querySelector('.canvas img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe(PICTURE);
    expect(img.alt).toBe('');
    await waitFor(() => img.complete && img.naturalWidth > 0);
    // One shape per zone, each in the palette colour of its number, and a numbered badge at its centre.
    const shapes = [...shadow.querySelectorAll('svg .shape')];
    expect(shapes.map((s) => [s.localName, s.getAttribute('class')])).toEqual([
      ['rect', 'shape c1'],
      ['ellipse', 'shape c2'],
      ['polygon', 'shape c3'],
    ]);
    PALETTE.slice(0, 3).forEach((color, k) => {
      expect(getComputedStyle(shapes[k] as Element).stroke, color).toBe(hexToRgb(tokens.themes.light[color]));
    });
    const badges = [...shadow.querySelectorAll<HTMLElement>('.badge')];
    expect(badges.map((b) => [text(b), b.getAttribute('aria-hidden')])).toEqual([
      ['1', 'true'],
      ['2', 'true'],
      ['3', 'true'],
    ]);
    // Rectangle 10,20 30x40: centre 25,40. Circle at 70,30. Triangle 10..40, 70..95: centre 25, 82.5.
    expect(
      badges.map((badge, k) =>
        sitsAt(
          badge,
          ...([
            [25, 40],
            [70, 30],
            [25, 82.5],
          ][k] as [number, number]),
        ),
      ),
    ).toEqual([true, true, true]);
    // Every zone is listed with its number and name, then the values that place it.
    expect(
      [...shadow.querySelectorAll('li[data-index] > fieldset > legend')].map((legend) => [
        text(legend.querySelector('.swatch')),
        legend.querySelector('.swatch')?.getAttribute('aria-hidden'),
        text(legend).slice(1),
      ]),
    ).toEqual([
      ['1', 'true', 'Strefa 1'],
      ['2', 'true', 'Strefa 2'],
      ['3', 'true', 'Strefa 3'],
    ]);
    expect(numbers(item(zones, 0)).map((n) => n.value)).toEqual(['10', '20', '30', '40']);
    expect(numbers(item(zones, 1)).map((n) => n.value)).toEqual(['70', '30', '10']);
    expect(numbers(item(zones, 2)).map((n) => n.value)).toEqual(['10', '70', '40', '70', '25', '95']);
    // Pins: a badge each, with its number, and their x, y and label.
    const pin = root(pins).querySelector<HTMLElement>('.badge.pin') as HTMLElement;
    expect([text(pin), sitsAt(pin, 60, 80)]).toEqual(['1', true]);
    expect(numbers(item(pins, 0)).map((n) => n.value)).toEqual(['60', '80']);
    expect(item(pins, 0)?.querySelector<HTMLInputElement>('input[type="text"]')?.value).toBe('Rzeka');
  });

  it('edits every value with number fields: the source changes, the rest of the element stays as written', async () => {
    const kit = await mountKit(source(), { authoring: pl });
    let { zones } = await inspect(kit);
    await type(numbers(item(zones, 0))[0], '15');
    await settle(kit);
    expect(zonesSource(kit)).toContain('<test-zone id="a" x="15" y="20" width="30" height="40" label="Las">');
    ({ zones } = await inspect(kit));
    // Out of range or not a number: clamped, or nothing written.
    await type(numbers(item(zones, 1))[2], '250');
    await settle(kit);
    expect(zonesSource(kit)).toContain('<test-zone id="b" shape="circle" x="70" y="30" r="100">');
    ({ zones } = await inspect(kit));
    await type(numbers(item(zones, 1))[2], '');
    await settle(kit);
    expect(zonesSource(kit)).toContain('r="100"');
    // A polygon point, then a new point after the last one, then the first removed.
    ({ zones } = await inspect(kit));
    await type(numbers(item(zones, 2))[1], '65.25');
    await settle(kit);
    expect(zonesSource(kit)).toContain('points="10,65.3 40,70 25,95"');
    ({ zones } = await inspect(kit));
    const buttons = (index: number) => [...(item(zones, index)?.querySelectorAll('button') ?? [])];
    expect(buttons(2).map(text)).toEqual([
      'Usuń punkt 1',
      'Usuń punkt 2',
      'Usuń punkt 3',
      'Dodaj punkt',
      'Usuń strefę 3',
    ]);
    // Three points at least: a triangle cannot lose one.
    expect(
      buttons(2)
        .slice(0, 3)
        .map((b) => b.disabled),
    ).toEqual([true, true, true]);
    buttons(2)[3]?.click();
    await settle(kit);
    expect(zonesSource(kit)).toContain('points="10,65.3 40,70 25,95 30,100"');
    ({ zones } = await inspect(kit));
    buttons(2)[0]?.click();
    await settle(kit);
    expect(zonesSource(kit)).toContain('points="40,70 25,95 30,100"');
    // The label: written trimmed; an empty optional one is removed.
    ({ zones } = await inspect(kit));
    const label = item(zones, 0)?.querySelector('input[type="text"]') as HTMLInputElement;
    label.value = '  Stary las  ';
    label.dispatchEvent(new Event('change'));
    await settle(kit);
    expect(zonesSource(kit)).toContain('label="Stary las"');
    ({ zones } = await inspect(kit));
    const cleared = item(zones, 0)?.querySelector('input[type="text"]') as HTMLInputElement;
    cleared.value = ' ';
    cleared.dispatchEvent(new Event('change'));
    await settle(kit);
    expect(zonesSource(kit)).toContain('<test-zone id="a" x="15" y="20" width="30" height="40">');
  });

  it('switches a shape around the same centre and removes or adds zones and pins with buttons', async () => {
    const kit = await mountKit(source(), { authoring: pl });
    let { zones, pins } = await inspect(kit);
    const shape = item(zones, 0)?.querySelector('select') as HTMLSelectElement;
    expect([...shape.options].map((o) => [o.value, o.text, o.selected])).toEqual([
      ['rect', 'Prostokąt', true],
      ['circle', 'Koło', false],
      ['polygon', 'Wielokąt', false],
    ]);
    shape.value = 'circle';
    shape.dispatchEvent(new Event('change'));
    await settle(kit);
    const zone = () => pl.inspect(zonesSource(kit))?.fields[0];
    expect(zone()).toMatchObject({
      regions: [{ id: 'a', shape: 'circle', x: 25, y: 40, r: 15, label: 'Las' }, {}, {}],
    });
    ({ zones } = await inspect(kit));
    const again = item(zones, 0)?.querySelector('select') as HTMLSelectElement;
    again.value = 'polygon';
    again.dispatchEvent(new Event('change'));
    await settle(kit);
    expect(zone()).toMatchObject({
      regions: [
        {
          id: 'a',
          shape: 'polygon',
          points: [
            [10, 25],
            [40, 25],
            [40, 55],
            [10, 55],
          ],
        },
        {},
        {},
      ],
    });
    expect(zonesSource(kit)).not.toMatch(/id="a"[^>]* (?:x|y|r|width|height)=/);
    // Remove zone 2; add a zone and a pin with fresh ids.
    ({ zones, pins } = await inspect(kit));
    const remove = [...(item(zones, 1)?.querySelectorAll('button') ?? [])].at(-1) as HTMLButtonElement;
    expect(text(remove)).toBe('Usuń strefę 2');
    remove.click();
    await settle(kit);
    expect(zonesSource(kit)).not.toContain('id="b"');
    ({ zones, pins } = await inspect(kit));
    (root(zones).querySelector('button[data-add]') as HTMLButtonElement).click();
    await settle(kit);
    ({ zones, pins } = await inspect(kit));
    (root(pins).querySelector('button[data-add]') as HTMLButtonElement).click();
    await settle(kit);
    const written = zonesSource(kit);
    expect(written).toContain(
      '<test-zone id="c" shape="polygon" points="10,70 40,70 25,95"></test-zone>\n      <test-zone id="test-zone-1" shape="rect" x="10" y="10" width="20" height="20"></test-zone>',
    );
    expect(written).toContain('<test-pin id="test-pin-1" x="50" y="50" label="Pinezka 2"></test-pin>');
  });

  it('draws a zone by dragging on the picture and places a pin by clicking it', async () => {
    const kit = await mountKit(source(), { authoring: pl, width: 400 });
    let { zones, pins } = await inspect(kit);
    const canvas = root(zones).querySelector('.canvas') as HTMLElement;
    await waitFor(() => (canvas.querySelector('img') as HTMLImageElement).naturalWidth > 0);
    await settle(kit);
    const box = canvas.getBoundingClientRect();
    const at = (x: number, y: number) => ({ x: (box.width * x) / 100, y: (box.height * y) / 100 });
    await userEvent.dragAndDrop(canvas, canvas, { sourcePosition: at(50, 10), targetPosition: at(90, 60) });
    await settle(kit);
    const drawn = pl.inspect(zonesSource(kit))?.fields[0];
    const region = drawn?.kind === 'picture-regions' ? drawn.regions.at(-1) : undefined;
    expect(region).toMatchObject({ id: 'test-zone-1', shape: 'rect' });
    for (const [value, expected] of [
      [region?.x, 50],
      [region?.y, 10],
      [region?.width, 40],
      [region?.height, 50],
    ] as const) {
      expect(Math.abs((value ?? 0) - expected)).toBeLessThan(2);
    }
    // A finger's moves draw: the browser makes no scroll of them, which the next tap would stop.
    const moved = new TouchEvent('touchmove', { bubbles: true, cancelable: true });
    canvas.dispatchEvent(moved);
    expect(moved.defaultPrevented).toBe(true);
    ({ zones, pins } = await inspect(kit));
    const pinCanvas = root(pins).querySelector('.canvas') as HTMLElement;
    const pinBox = pinCanvas.getBoundingClientRect();
    await userEvent.click(pinCanvas, { position: { x: pinBox.width * 0.3, y: pinBox.height * 0.2 } });
    await settle(kit);
    const placed = pl.inspect(zonesSource(kit))?.fields[1];
    const point = placed?.kind === 'picture-points' ? placed.points.at(-1) : undefined;
    expect(point).toMatchObject({ id: 'test-pin-1', label: 'Pinezka 2' });
    expect(Math.abs((point?.x ?? 0) - 30)).toBeLessThan(2);
    expect(Math.abs((point?.y ?? 0) - 20)).toBeLessThan(2);
  });

  it('shows no picture for an address the URL policy blocks, and takes a new address', async () => {
    const kit = await mountKit(source('javascript:alert(1)'), { authoring: pl });
    let { zones } = await inspect(kit);
    expect(root(zones).querySelector('.canvas img')).toBeNull();
    expect(root(zones).querySelector('.canvas .blank')).not.toBeNull();
    // The zones still show, over the empty frame.
    expect(root(zones).querySelectorAll('svg .shape')).toHaveLength(3);
    expect(notes(zones)).toContain(pl.t(EDITOR_NAMESPACE, 'picture.urlOnly'));
    const address = root(zones).querySelector('input[type="url"]') as HTMLInputElement;
    expect(address.value).toBe('javascript:alert(1)');
    address.value = ` ${PICTURE} `;
    address.dispatchEvent(new Event('change'));
    await settle(kit);
    expect(zonesSource(kit)).toContain(`<test-picture-zones id="z1" src="${PICTURE}">`);
    ({ zones } = await inspect(kit));
    expect(root(zones).querySelector('.canvas img')?.getAttribute('src')).toBe(PICTURE);
  });

  it('uploads the picture with the host hook and refuses an address the URL policy blocks', async () => {
    let next = 'javascript:alert(1)';
    const authoring = authoringWithTests('en', { uploadAsset: async () => ({ src: next }) });
    const kit = await mountKit(source(), { authoring });
    let { zones } = await inspect(kit);
    expect(notes(zones)).not.toContain(en.t(EDITOR_NAMESPACE, 'picture.urlOnly'));
    // A button in the UI language opens the browser's file picker (the native control speaks the browser's).
    const button = root(zones).querySelector('.upload button') as HTMLButtonElement;
    expect(text(button)).toBe(en.t(EDITOR_NAMESPACE, 'picture.file'));
    const input = root(zones).querySelector('input[type="file"]') as HTMLInputElement;
    expect([input.hidden, input.accept]).toEqual([true, 'image/*']);
    let opened = 0;
    input.addEventListener('click', (event) => {
      opened++;
      event.preventDefault();
    });
    button.click();
    expect(opened).toBe(1);
    const pick = (field: Field) => {
      const input = root(field).querySelector('input[type="file"]') as HTMLInputElement;
      const transfer = new DataTransfer();
      transfer.items.add(new File(['x'], '"><img src=x onerror=alert(1)>.png', { type: 'image/png' }));
      input.files = transfer.files;
      input.dispatchEvent(new Event('change'));
    };
    pick(zones);
    await waitFor(() => text(root(zones).querySelector('[role="alert"]')) !== '');
    expect(text(root(zones).querySelector('[role="alert"]'))).toBe(
      en.t(EDITOR_NAMESPACE, 'picture.uploadBlocked'),
    );
    expect(root(zones).innerHTML).not.toContain('onerror');
    expect(zonesSource(kit)).toContain(`src="${PICTURE}"`);
    next = 'https://cdn.example.org/map.svg';
    pick(zones);
    await waitFor(() => zonesSource(kit).includes(next));
    ({ zones } = await inspect(kit));
    expect(text(root(zones).querySelector('[role="status"]'))).toBe(
      en.t(EDITOR_NAMESPACE, 'picture.uploaded'),
    );
  });

  it('writes a late upload on the element it was for, though the cursor moved to another one', async () => {
    let finish: (src: string) => void = () => undefined;
    const authoring = authoringWithTests('pl', {
      uploadAsset: () => new Promise((resolve) => (finish = (src) => resolve({ src }))),
    });
    const second = '<test-picture-zones id="z2"></test-picture-zones>';
    const kit = await mountKit(source().replace('</astl-page>', `${second}\n  </astl-page>`), { authoring });
    const { zones } = await inspect(kit);
    const input = root(zones).querySelector('input[type="file"]') as HTMLInputElement;
    const transfer = new DataTransfer();
    transfer.items.add(new File(['x'], 'map.png', { type: 'image/png' }));
    input.files = transfer.files;
    input.dispatchEvent(new Event('change'));
    kit.adapter.select('z2');
    await settle(kit);
    finish('https://cdn.example.org/late.png');
    await waitFor(() => kit.adapter.getElement('z1')?.includes('late.png'));
    expect(kit.adapter.getElement('z2')).toBe(second);
    const [shown] = [...root(kit.inspector).querySelectorAll<Field>('astl-picture-field')];
    await shown?.updateComplete;
    expect(text(root(shown as Field).querySelector('[role="status"]'))).toBe('');
  });

  it('writes a late upload on its element when the cursor left every component for the look of the document', async () => {
    let finish: (src: string) => void = () => undefined;
    const authoring = authoringWithTests('pl', {
      uploadAsset: () => new Promise((resolve) => (finish = (src) => resolve({ src }))),
      styleTemplates: builtInStyleTemplates,
    });
    const kit = await mountKit(source(), { authoring });
    const { zones } = await inspect(kit);
    pickFile(zones, 'map.png');
    // Outside every component: the inspector shows the document's look.
    const at = kit.textarea.value.indexOf('Lis to');
    kit.textarea.focus();
    kit.textarea.setSelectionRange(at, at);
    kit.textarea.dispatchEvent(new Event('select'));
    await settle(kit);
    expect(root(kit.inspector).querySelector('astl-picture-field')).toBeNull();
    finish('https://cdn.example.org/late.png');
    await waitFor(() => kit.adapter.getElement('z1')?.includes('late.png'));
    expect(kit.textarea.value.startsWith('<astl-doc lang="pl">')).toBe(true);
  });

  it('aborts an upload when the author picks another file, and keeps only the last', async () => {
    const signals: AbortSignal[] = [];
    const finishes: ((src: string) => void)[] = [];
    const authoring = authoringWithTests('en', {
      uploadAsset: (_file, { signal }) => {
        signals.push(signal);
        return new Promise((resolve) => finishes.push((src) => resolve({ src })));
      },
    });
    const kit = await mountKit(source(), { authoring });
    const { zones } = await inspect(kit);
    pickFile(zones, 'one.png');
    pickFile(zones, 'two.png');
    expect(signals.map((signal) => signal.aborted)).toEqual([true, false]);
    finishes[1]?.('https://cdn.example.org/two.png');
    finishes[0]?.('https://cdn.example.org/one.png');
    await waitFor(() => kit.adapter.getElement('z1')?.includes('two.png'));
    await delay(50);
    expect(kit.adapter.getElement('z1')).not.toContain('one.png');
  });

  it('chooses the picture from the host library: on its element, never a blocked address, refusals as the host says them', async () => {
    const { openings, pickPicture } = library();
    const uploads: AbortSignal[] = [];
    let upload: UploadAsset = async () => {
      throw new UploadRefused('Pictures over 5 MB do not fit.');
    };
    const authoring = authoringWithTests('en', {
      pickPicture,
      uploadAsset: (file, options) => {
        uploads.push(options.signal);
        return upload(file, options);
      },
    });
    const kit = await mountKit(source(), { authoring });
    let { zones } = await inspect(kit);
    // Beside the upload, in its block; no "address only" note.
    expect([...root(zones).querySelectorAll('.upload .sources button')].map(text)).toEqual([
      en.t(EDITOR_NAMESPACE, 'picture.file'),
      en.t(EDITOR_NAMESPACE, 'picture.library'),
    ]);
    expect(notes(zones)).not.toContain(en.t(EDITOR_NAMESPACE, 'picture.urlOnly'));
    const alert = () => text(root(zones).querySelector('.upload [role="alert"]'));
    const status = () => text(root(zones).querySelector('.upload [role="status"]'));
    pickFile(zones, 'map.png');
    await waitFor(() => alert() === 'Pictures over 5 MB do not fit.');
    const choose = async (result: UploadedAsset | Error) => {
      (root(zones).querySelector('[data-library]') as HTMLButtonElement).click();
      await zones.updateComplete;
      expect([alert(), status()]).toEqual(['', '']);
      openings.at(-1)?.settle(result);
      await waitFor(() => alert() !== '' || status() !== '');
    };
    await choose({ src: 'javascript:alert(1)' });
    expect(alert()).toBe(en.t(EDITOR_NAMESPACE, 'picture.pickBlocked'));
    await choose(new UploadRefused('The library is offline.'));
    expect(alert()).toBe('The library is offline.');
    await choose(new Error('offline'));
    expect(alert()).toBe(en.t(EDITOR_NAMESPACE, 'picture.pickFailed'));
    // The focus is back on the library's button: a host's modal cannot restore it into this shadow root.
    const onLibrary = () => root(zones).activeElement === root(zones).querySelector('[data-library]');
    await waitFor(onLibrary);
    expect(zonesSource(kit)).toContain(`<test-picture-zones id="z1" src="${PICTURE}">`);
    const chosen = 'https://cdn.example.org/library/map.svg';
    await choose({ src: ` ${chosen} ` });
    expect(zonesSource(kit)).toContain(`<test-picture-zones id="z1" src="${chosen}">`);
    // The same field, with the picture changed under it, keeps the focus on its button.
    await waitFor(onLibrary);
    ({ zones } = await inspect(kit));
    expect(status()).toBe(en.t(EDITOR_NAMESPACE, 'picture.picked'));
    // A pick replaces the upload under way, and an upload the pick; what comes late is dropped.
    upload = () => new Promise(() => undefined);
    pickFile(zones, 'slow.png');
    (root(zones).querySelector('[data-library]') as HTMLButtonElement).click();
    expect(uploads.at(-1)?.aborted).toBe(true);
    const late = openings.at(-1);
    pickFile(zones, 'slower.png');
    expect(late?.signal.aborted).toBe(true);
    late?.settle({ src: 'https://cdn.example.org/library/late.svg' });
    await delay(50);
    expect(zonesSource(kit)).not.toContain('late.svg');
  });

  it("fills in the element's empty alt text from a picked or uploaded picture that comes with one, never over its own, and only where the field names the attribute", async () => {
    const { openings, pickPicture } = library();
    const authoring = authoringWithTests('en', {
      pickPicture,
      uploadAsset: async () => ({ src: 'https://cdn.example.org/library/river.svg', alt: '  A river  ' }),
    });
    const kit = await mountKit(source(), { authoring });
    const status = (field: Field) => text(root(field).querySelector('.upload [role="status"]'));
    const choose = async (field: Field, result: UploadedAsset) => {
      (root(field).querySelector('[data-library]') as HTMLButtonElement).click();
      openings.at(-1)?.settle(result);
      await waitFor(() => status(field) !== '');
    };
    let { zones } = await inspect(kit);
    await choose(zones, { src: 'https://cdn.example.org/library/map.svg', alt: 'A map of the forest' });
    expect(zonesSource(kit)).toContain(
      '<test-picture-zones id="z1" src="https://cdn.example.org/library/map.svg" alt="A map of the forest">',
    );
    // Its own alt text stays, whatever the next picture brings.
    ({ zones } = await inspect(kit));
    await choose(zones, { src: 'https://cdn.example.org/library/lake.svg', alt: 'A lake' });
    expect(zonesSource(kit)).toContain(
      'src="https://cdn.example.org/library/lake.svg" alt="A map of the forest"',
    );
    // Cleared, the next upload's alt text comes in, trimmed.
    kit.adapter.replaceElement('z1', zonesSource(kit).replace(' alt="A map of the forest"', ' alt=""'));
    ({ zones } = await inspect(kit));
    pickFile(zones, 'river.png');
    await waitFor(() => zonesSource(kit).includes('river.svg'));
    expect(zonesSource(kit)).toContain('src="https://cdn.example.org/library/river.svg" alt="A river"');
    // The pins' field names no alt attribute: a picture through it changes no alt text.
    kit.adapter.replaceElement('z1', zonesSource(kit).replace(' alt="A river"', ''));
    const { pins } = await inspect(kit);
    await choose(pins, { src: 'https://cdn.example.org/library/sea.svg', alt: 'The sea' });
    expect(zonesSource(kit)).toContain(
      '<test-picture-zones id="z1" src="https://cdn.example.org/library/sea.svg">',
    );
  });

  it("asks the URL policy with the element's tag and attribute, as the engine does, and sends no referrer", async () => {
    const asked: string[] = [];
    const authoring = authoringWithTests('en', {
      urlPolicy: (url, { tag, attribute }) => {
        asked.push(`${tag}@${attribute}`);
        return tag === 'test-picture-zones' && attribute === 'src' && url === PICTURE;
      },
    });
    const kit = await mountKit(source(), { authoring });
    const { zones } = await inspect(kit);
    const img = root(zones).querySelector('.canvas img') as HTMLImageElement;
    expect([img.getAttribute('src'), img.referrerPolicy]).toEqual([PICTURE, 'no-referrer']);
    expect(asked).toContain('test-picture-zones@src');
    expect(asked).not.toContain('img@src');
  });

  it('lists the first 64 zones, pins and polygon points, and says the others are edited in the source', async () => {
    const zones = Array.from(
      { length: 70 },
      (_, k) => `<test-zone id="z${k}" x="1" y="1" width="2" height="2"></test-zone>`,
    );
    const polygon = Array.from({ length: 70 }, (_, k) => `${k},${k}`).join(' ');
    const many =
      `<astl-doc lang="en"><test-picture-zones id="z1" src="${PICTURE}">${zones.join('')}` +
      `<test-zone id="poly" shape="polygon" points="${polygon}"></test-zone></test-picture-zones></astl-doc>`;
    const kit = await mountKit(many, { authoring: en });
    const { zones: field } = await inspect(kit);
    expect(root(field).querySelectorAll('fieldset[data-tag] > ol.items > li[data-index]')).toHaveLength(64);
    expect(notes(field)).toContain(en.t(EDITOR_NAMESPACE, 'field.more', { shown: 64, count: 71 }));
    // All of them are still drawn.
    expect(root(field).querySelectorAll('svg .shape')).toHaveLength(71);
  });
});

/** Whether the centre of a badge sits at x, y percent of the picture (inside the canvas border), to the pixel. */
function sitsAt(badge: Element, x: number, y: number): boolean {
  const canvas = badge.closest('.canvas') as HTMLElement;
  const outer = canvas.getBoundingClientRect();
  const [left, top] = [outer.left + canvas.clientLeft, outer.top + canvas.clientTop];
  const box = badge.getBoundingClientRect();
  return (
    Math.abs(box.left + box.width / 2 - left - (canvas.clientWidth * x) / 100) <= 1 &&
    Math.abs(box.top + box.height / 2 - top - (canvas.clientHeight * y) / 100) <= 1
  );
}

/** `#rrggbb` as getComputedStyle writes it. */
function hexToRgb(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}

/** Nothing scrolls sideways inside `el`'s shadow root. */
function expectFits(el: Element, at: string): void {
  for (const box of root(el as HTMLElement).querySelectorAll('fieldset, form, .kit')) {
    expect(box.scrollWidth, `${at} <${box.localName}> overflow`).toBeLessThanOrEqual(box.clientWidth);
  }
}

describe('the host library in the picture dialog', () => {
  const parts = (dialog: AstlPictureDialog) => {
    const shadow = root(dialog);
    return {
      native: shadow.querySelector('dialog') as HTMLDialogElement,
      address: shadow.querySelector('input[type="url"]') as HTMLInputElement,
      alt: shadow.querySelector('#alt') as HTMLInputElement,
      library: shadow.querySelector('[data-library]') as HTMLButtonElement,
      submit: shadow.querySelector('button[type="submit"]') as HTMLButtonElement,
      cancel: shadow.querySelector('.actions button[type="button"]') as HTMLButtonElement,
      status: () => text(shadow.querySelector('.upload [role="status"]')),
      alert: () => text(shadow.querySelector('.upload [role="alert"]')),
    };
  };

  /** The insert menu's own picture dialog, asking for a new picture. */
  async function asking(
    options: Parameters<typeof authoringWithTests>[1],
  ): Promise<{ kit: Kit; dialog: AstlPictureDialog; asked: Promise<PictureFields | null> }> {
    const kit = await mountKit(source(), { authoring: authoringWithTests('en', options), width: 480 });
    const dialog = root(kit.menu).querySelector('astl-picture-dialog') as AstlPictureDialog;
    const asked = dialog.ask();
    await waitFor(() => root(dialog).querySelector('dialog')?.open);
    return { kit, dialog, asked };
  }

  const upload: UploadAsset = async () => ({ src: PICTURE });
  const pickPicture: PickPicture = async () => null;
  it.each([
    ['neither hook', {}, [], true],
    ['an upload', { uploadAsset: upload }, ['picture.file'], false],
    ['a library', { pickPicture }, ['picture.library'], false],
    ['both', { uploadAsset: upload, pickPicture }, ['picture.file', 'picture.library'], false],
  ] as const)(
    'with %s, offers its buttons side by side, and says "by address only" only without both',
    async (_, hooks, buttons, urlOnly) => {
      const { dialog } = await asking(hooks);
      const shadow = root(dialog);
      expect([...shadow.querySelectorAll('.upload .sources button')].map(text)).toEqual(
        buttons.map((key) => en.t(EDITOR_NAMESPACE, key)),
      );
      expect(shadow.querySelectorAll('input[type="file"]')).toHaveLength('uploadAsset' in hooks ? 1 : 0);
      expect(
        [...shadow.querySelectorAll('.note')].map(text).includes(en.t(EDITOR_NAMESPACE, 'picture.urlOnly')),
      ).toBe(urlOnly);
    },
  );

  it('steps aside while the library is open, so a host element takes the click, and comes back with the picture and the focus on its alt text', async () => {
    const { openings, pickPicture } = library();
    const { dialog, asked } = await asking({ pickPicture, uploadAsset: upload });
    const at = parts(dialog);
    at.alt.value = 'A map of the forest';
    at.alt.dispatchEvent(new Event('input'));
    // The host's library is a modal of its own, outside the top layer: a modal dialog would make it inert.
    const host = document.body.appendChild(document.createElement('button'));
    host.textContent = 'Forest map';
    let clicks = 0;
    host.addEventListener('click', () => clicks++);
    await userEvent.click(at.library);
    expect(at.native.open).toBe(false);
    await userEvent.click(host);
    expect(clicks).toBe(1);
    expect(openings.map((o) => o.signal.aborted)).toEqual([false]);
    openings[0]?.settle({ src: PICTURE, width: 640, height: 480 });
    await waitFor(() => at.native.open && at.status() !== '');
    expect([at.address.value, at.alt.value]).toEqual([PICTURE, 'A map of the forest']);
    expect(root(dialog).querySelector('img.preview')?.getAttribute('src')).toBe(PICTURE);
    expect(at.status()).toBe(en.t(EDITOR_NAMESPACE, 'picture.picked'));
    expect(deepActiveElement()).toBe(at.alt);
    expectTargets(root(dialog), 'the dialog after a pick');
    expectFits(dialog, 'the dialog after a pick');
    await expectNoSeriousViolations(dialog);
    // A decorative picture has no alt text to type: the focus goes to Insert.
    await userEvent.click(root(dialog).querySelector('input[type="checkbox"]') as HTMLInputElement);
    await userEvent.click(at.library);
    openings[1]?.settle({ src: PICTURE });
    await waitFor(() => at.native.open);
    expect(deepActiveElement()).toBe(at.submit);
    at.submit.click();
    expect(await asked).toEqual({ src: PICTURE, alt: '' });
    // A library that settled is never aborted afterwards.
    expect(openings.map((o) => o.signal.aborted)).toEqual([false, false]);
  });

  it("fills in the alt text the host suggests with a picked or uploaded picture while the dialog's is empty, never over the author's own or into a decorative picture", async () => {
    const { openings, pickPicture } = library();
    const { dialog, asked } = await asking({
      pickPicture,
      uploadAsset: async () => ({ src: PICTURE, alt: '  A forest by a river  ' }),
    });
    const at = parts(dialog);
    const pick = async (result: UploadedAsset) => {
      at.library.click();
      openings.at(-1)?.settle(result);
      await waitFor(() => at.native.open && at.status() !== '');
    };
    const typeAlt = (value: string) => {
      at.alt.value = value;
      at.alt.dispatchEvent(new Event('input'));
    };
    await pick({ src: PICTURE, alt: 'A map of the forest' });
    expect(at.alt.value).toBe('A map of the forest');
    expect(deepActiveElement()).toBe(at.alt);
    typeAlt('My own words');
    await pick({ src: PICTURE, alt: 'Another map' });
    expect(at.alt.value).toBe('My own words');
    typeAlt('');
    const file = root(dialog).querySelector('input[type="file"]') as HTMLInputElement;
    const transfer = new DataTransfer();
    transfer.items.add(new File(['x'], 'forest.png', { type: 'image/png' }));
    file.files = transfer.files;
    file.dispatchEvent(new Event('change'));
    await waitFor(() => at.alt.value !== '');
    expect(at.alt.value).toBe('A forest by a river');
    typeAlt('');
    await userEvent.click(root(dialog).querySelector('input[type="checkbox"]') as HTMLInputElement);
    await pick({ src: PICTURE, alt: 'A map of the forest' });
    expect(at.alt.value).toBe('');
    at.submit.click();
    expect(await asked).toEqual({ src: PICTURE, alt: '' });
  });

  it('changes nothing when the library closes without a picture, and gives the focus back to its button', async () => {
    const { openings, pickPicture } = library();
    const { dialog, asked } = await asking({ pickPicture });
    const at = parts(dialog);
    for (const [input, value] of [
      [at.address, 'https://assets.example.org/typed.png'],
      [at.alt, 'Typed'],
    ] as const) {
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    at.library.click();
    openings[0]?.settle(null);
    await waitFor(() => at.native.open);
    await dialog.updateComplete;
    expect([at.address.value, at.alt.value, at.status(), at.alert()]).toEqual([
      'https://assets.example.org/typed.png',
      'Typed',
      '',
      '',
    ]);
    expect(deepActiveElement()).toBe(at.library);
    at.cancel.click();
    expect(await asked).toBeNull();
  });

  it('asks for the next picture with empty fields, whatever was typed for the last one', async () => {
    const { dialog, asked } = await asking({});
    const at = parts(dialog);
    const caption = () => root(dialog).querySelector('input[type="text"]:not(#alt)') as HTMLInputElement;
    for (const [input, value] of [
      [at.address, PICTURE],
      [at.alt, 'A map of the forest'],
      [caption(), 'The forest in 1900'],
    ] as const) {
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    at.submit.click();
    expect(await asked).toEqual({ src: PICTURE, alt: 'A map of the forest', caption: 'The forest in 1900' });
    const again = dialog.ask();
    await waitFor(() => at.native.open);
    expect([at.address.value, at.alt.value, caption().value]).toEqual(['', '', '']);
    at.cancel.click();
    expect(await again).toBeNull();
  });

  it.each([
    ['the library fails', new Error('offline'), 'picture.pickFailed'],
    ['the library refuses', new UploadRefused('Your library is full.'), 'Your library is full.'],
    ['the library refuses without words', new UploadRefused(' '), 'picture.pickFailed'],
    [
      'the library gives an address the URL policy blocks',
      { src: 'javascript:alert(1)' },
      'picture.pickBlocked',
    ],
  ] as const)('says so when %s, and keeps the address', async (_, result, said) => {
    const { openings, pickPicture } = library();
    const { dialog } = await asking({ pickPicture });
    const at = parts(dialog);
    at.library.click();
    openings[0]?.settle(result);
    await waitFor(() => at.native.open && at.alert() !== '');
    expect(at.alert()).toBe(said.startsWith('picture.') ? en.t(EDITOR_NAMESPACE, said) : said);
    expect(at.address.value).toBe('');
    expect(deepActiveElement()).toBe(at.library);
  });

  it("shows an upload's refusal in the host's words", async () => {
    const { dialog } = await asking({
      uploadAsset: async () => {
        throw new UploadRefused('This file is too big.');
      },
    });
    dialog.ask({ file: new File(['x'], 'big.png', { type: 'image/png' }) });
    await waitFor(() => parts(dialog).alert() !== '');
    expect(parts(dialog).alert()).toBe('This file is too big.');
  });

  it.each(['cancelled', 'asked again', 'disconnected'] as const)(
    'aborts the library and drops what it gives late when the ask is %s meanwhile',
    async (how) => {
      const { openings, pickPicture } = library();
      const { kit, dialog, asked } = await asking({ pickPicture });
      const at = parts(dialog);
      at.library.click();
      expect(at.native.open).toBe(false);
      const again = how === 'asked again' ? dialog.ask() : null;
      if (how === 'cancelled') at.cancel.click();
      if (how === 'disconnected') kit.menu.remove();
      expect(await asked).toBeNull();
      expect(openings[0]?.signal.aborted).toBe(true);
      openings[0]?.settle({ src: PICTURE });
      await delay(50);
      // The ask that ended stays ended; one asked since keeps its own fields.
      expect([at.native.open, at.address.value]).toEqual([how === 'asked again', '']);
      if (again !== null) {
        at.cancel.click();
        expect(await again).toBeNull();
      }
    },
  );
});

// Polish with an upload and a library (their buttons side by side), English with neither (the note instead).
const hosted = authoringWithTests('pl', {
  uploadAsset: async () => ({ src: PICTURE }),
  pickPicture: async () => null,
});
describe.each([
  ['pl', hosted],
  ['en', en],
] as const)('the picture UI in %s', (locale, authoring: Authoring) => {
  it.each(THEMES)('passes axe, keeps 44px targets and fits 320px in the %s theme', async (theme) => {
    const kit = await mountKit(source(), { authoring, theme, width: 320 });
    // The grouped insert menu: components, exercises (named starters), content.
    const menu = root(kit.menu);
    expect([...menu.querySelectorAll('[role="group"] > h3')].map(text)).toEqual(
      locale === 'pl' ? ['Elementy', 'Ćwiczenia', 'Treść'] : ['Components', 'Exercises', 'Content'],
    );
    expectTargets(menu, `${locale} ${theme} menu`);
    await expectNoSeriousViolations(kit.menu);
    // Both picture fields.
    const { zones, pins } = await inspect(kit);
    for (const field of [zones, pins]) {
      expect(getComputedStyle(field).getPropertyValue('--astl-surface').trim(), theme).toBe(
        tokens.themes[theme].surface,
      );
      expectTargets(root(field), `${locale} ${theme} ${field.localName}`, { buttons: 24 });
      expectFits(field, `${locale} ${theme}`);
    }
    expectNoOverflow(kit);
    await expectNoSeriousViolations(kit.inspector);
    await expectKeyboardFocusRings(kit.textarea, [zones, pins]);
    // The picture dialog.
    const dialog = menu.querySelector('astl-picture-dialog') as AstlPictureDialog;
    const asked = kit.menu.insertPicture();
    await waitFor(() => root(dialog).querySelector('dialog')?.open);
    expect(getComputedStyle(dialog).getPropertyValue('--astl-surface').trim(), theme).toBe(
      tokens.themes[theme].surface,
    );
    const native = root(dialog).querySelector('dialog') as HTMLDialogElement;
    expect(text(native.querySelector('h2'))).toBe(authoring.t(EDITOR_NAMESPACE, 'picture.title'));
    expectTargets(root(dialog), `${locale} ${theme} dialog`);
    expectFits(dialog, `${locale} ${theme} dialog`);
    expect(native.getBoundingClientRect().right).toBeLessThanOrEqual(document.documentElement.clientWidth);
    await expectNoSeriousViolations(dialog);
    await userEvent.keyboard('{Escape}');
    expect(await asked).toBeNull();
  });

  it('keeps zones and pins apart by number and outline under forced colours', async () => {
    const kit = await mountKit(source(), { authoring, width: 320 });
    const { zones } = await inspect(kit);
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    try {
      const shape = root(zones).querySelector('svg .shape') as SVGElement;
      expect(getComputedStyle(shape).fill).toBe('none');
      const probe = document.body.appendChild(document.createElement('span'));
      probe.style.color = 'CanvasText';
      expect(getComputedStyle(shape).stroke).toBe(getComputedStyle(probe).color);
      expect([...root(zones).querySelectorAll('.badge')].map(text)).toEqual(['1', '2', '3']);
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    }
  });
});
