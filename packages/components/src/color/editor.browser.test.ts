/**
 * The editor side of `<astl-color>` in a real browser: a circle inserted at once, a picture asked for first where a
 * starter shows one; its card (the fields of a shape or of a picture alone, a colour that none has yet, the colour of
 * each area by name); what the surface draws of it; and the preview playing the result.
 */
import type { AstlPlayer } from '@astl/player';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  authoringFor,
  expectTargets,
  type Kit,
  mountKit,
  root,
  settle,
  text,
  waitFor,
} from '../../../editor/src/testing/kit.js';
import type { AstlEditor } from '../../../editor-tiptap/src/element.js';
import {
  kit,
  mountEditor,
  openMenu,
  pictureDialog,
  settled,
  surface,
} from '../../../editor-tiptap/src/testing/editor.js';
import { questionCheck } from '../../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../../player/src/testing/invariants.js';
import { drag } from '../testing/pointer.js';

/** A picture the test server serves (the URL policy needs an absolute http address). */
const ROBOT = new URL('/packages/components/src/color/fixtures/color-robot/robot.svg', location.href).href;

afterEach(() => {
  document.body.replaceChildren();
});

/** A field of the card by its attribute, or the control of a row of a table of children. */
const field = (inspector: HTMLElement, name: string) =>
  root(inspector).querySelector(`[data-name="${name}"]:not([data-item])`) as HTMLInputElement &
    HTMLSelectElement;
const table = (inspector: HTMLElement) =>
  [...root(inspector).querySelectorAll<HTMLElement>('fieldset[data-tag="astl-color-swatch"]')].find((f) =>
    f.querySelector('[data-add]'),
  ) as HTMLElement;
const cell = (inspector: HTMLElement, row: number, name: string) =>
  table(inspector).querySelector(`.row[data-index="${row}"] [data-name="${name}"]`) as HTMLInputElement &
    HTMLSelectElement;
const rows = (inspector: HTMLElement) =>
  [...table(inspector).querySelectorAll('.row > legend')].map((legend) => text(legend));
const add = (inspector: HTMLElement) =>
  table(inspector).querySelector<HTMLButtonElement>('[data-add]') as HTMLButtonElement;
/** The colour of each area of a picture, one select an area. */
const answers = (inspector: HTMLElement) => [
  ...root(inspector).querySelectorAll<HTMLSelectElement>(
    'fieldset[data-tag="astl-color-region"] .pick select',
  ),
];
/** Types a number into a field and leaves it: a number counts then. */
async function number(input: HTMLInputElement, value: string): Promise<void> {
  await userEvent.clear(input);
  await userEvent.type(input, value);
  await userEvent.tab();
}

describe('in <astl-editor>', () => {
  const issues = (editor: AstlEditor) =>
    [...root(kit(editor).issues).querySelectorAll<HTMLElement>('.issue')].map((i) => i.dataset.code);
  const zones = (editor: AstlEditor) => surface(editor)?.querySelector('.astl-zones') as HTMLElement;
  const chips = (editor: AstlEditor) =>
    [...(surface(editor)?.querySelectorAll('.astl-block .astl-chip') ?? [])].map(text);

  async function pressEntry(editor: AstlEditor, selector: string): Promise<void> {
    await userEvent.click(surface(editor)?.querySelector('p') as HTMLElement);
    const menu = await openMenu(editor, selector.includes('data-template') ? 'templates' : 'elements');
    await userEvent.click(root(menu).querySelector(selector) as HTMLElement);
    await settled(editor);
  }

  it('inserts a circle at once, says on the surface what it is, and takes another colour and other numbers', async () => {
    const { editor } = await mountEditor({
      attributes: { locale: 'en' },
      value: '<astl-doc lang="en"><p>Look.</p></astl-doc>',
    });
    await pressEntry(editor, '[aria-labelledby="group-components"] [data-tag="astl-color"]');
    expect(pictureDialog(editor)).toBeNull();
    expect(editor.value).toContain(
      '<astl-color id="colouring-1" shape="circle" parts="8"><astl-prompt>Colour three eighths of the circle.</astl-prompt>' +
        '<astl-color-swatch id="c1" color="blue" count="3"></astl-color-swatch></astl-color>',
    );
    await waitFor(() => issues(editor).length === 0);

    // A circle has no picture: the surface draws none, but a line that says what it is, and the colours by name.
    const says = () => text(surface(editor)?.querySelector('.astl-block-summary'));
    expect(getComputedStyle(zones(editor)).display).toBe('none');
    expect(says()).toBe('A circle in equal parts: 8');
    expect(chips(editor)).toEqual(['[Blue]']);

    const { inspector } = kit(editor);
    editor.adapter?.select('colouring-1');
    await waitFor(() => field(inspector, 'parts'));
    expect(field(inspector, 'columns')).toBeNull();
    expect(root(inspector).querySelector('astl-picture-field')).toBeNull();
    await number(field(inspector, 'parts'), '6');
    // Another colour is one that none has yet, there to mislead until it has a number.
    await userEvent.click(add(inspector));
    await waitFor(() => rows(inspector).length === 2);
    expect(rows(inspector)).toEqual(['Blue', 'Red']);
    await number(cell(inspector, 0, 'count'), '2');
    await waitFor(() =>
      /parts="6">.*color="blue" count="2".*color="red"><\/astl-color-swatch>/s.test(editor.value),
    );
    await settled(editor);
    expect(says()).toBe('A circle in equal parts: 6');
    expect(chips(editor)).toEqual(['[Blue]', '[Red]']);
    await waitFor(() => issues(editor).length === 0);
  });

  it('asks for the picture before it inserts "Colour by a key", and shows it with its areas', async () => {
    const { editor } = await mountEditor({
      attributes: { locale: 'pl' },
      value: '<astl-doc lang="pl"><p>Start.</p></astl-doc>',
    });
    await pressEntry(editor, '[data-template="colour-by-a-key"]');
    const dialog = await waitFor(() => pictureDialog(editor));
    expect(editor.value).not.toContain('astl-color');
    const [address, alt] = [
      ...dialog.querySelectorAll<HTMLInputElement>('input[type="url"], input[type="text"]'),
    ];
    await userEvent.fill(address as HTMLInputElement, ROBOT);
    await userEvent.fill(alt as HTMLInputElement, 'Robot z figur');
    await userEvent.click(dialog.querySelector('button[type="submit"]') as HTMLElement);
    await settled(editor);
    expect(editor.value).toMatch(
      /<astl-color id="colouring-1" scoring="per-region" points="4" src="[^"]*robot\.svg" alt="Robot z figur">/,
    );
    await waitFor(() => issues(editor).length === 0);
    expect(getComputedStyle(zones(editor)).display).not.toBe('none');
    expect(zones(editor).querySelectorAll('.astl-zone')).toHaveLength(4);
    expect(zones(editor).querySelector('img')?.getAttribute('src')).toBe(ROBOT);
    // The picture says it all: no line about a shape.
    expect(text(surface(editor)?.querySelector('.astl-block-summary'))).toBe('');
    // A colour says what it is, and what students read beside it.
    expect(chips(editor)).toEqual(['[Czerwony: zwierzęta]', '[Zielony: rośliny]']);
  });
});

describe('in the authoring kit', () => {
  const CIRCLE = `<astl-doc lang="pl">
  <astl-color id="k" shape="circle" parts="8" scoring="per-region" points="2">
    <astl-prompt>Pokoloruj.</astl-prompt>
    <astl-color-swatch id="c1" color="red" count="3"></astl-color-swatch>
  </astl-color>
</astl-doc>`;

  async function open(source: string, locale = 'pl'): Promise<Kit> {
    const k = await mountKit(source, { authoring: authoringFor(locale), width: 640 });
    k.adapter.select('k');
    await settle(k);
    return k;
  }
  const codes = (k: Kit) =>
    [...root(k.issues).querySelectorAll<HTMLElement>('.issue')].map((i) => i.dataset.code);

  it('turns a circle into a picture to paint: its areas are drawn and take a colour by name', async () => {
    const k = await open(CIRCLE);
    const shape = field(k.inspector, 'shape');
    expect([...shape.options].map((o) => text(o))).toEqual([
      'Obszary na obrazku',
      'Części koła',
      'Części prostokąta',
    ]);
    await userEvent.selectOptions(shape, 'picture');
    const picture = await waitFor(
      () =>
        root(k.inspector).querySelector('astl-picture-field') as
          | (HTMLElement & { updateComplete: Promise<unknown> })
          | null,
    );
    await waitFor(() => codes(k).includes('COLOR_PICTURE_MISSING'));
    // Of a circle alone: how many parts, and how many of them in a colour.
    expect(field(k.inspector, 'parts')).toBeNull();
    expect(cell(k.inspector, 0, 'count')).toBeNull();
    expect(answers(k.inspector)).toEqual([]);

    await picture.updateComplete;
    const address = root(picture).querySelector('input[type="url"]') as HTMLInputElement;
    await userEvent.fill(address, ROBOT);
    await userEvent.tab();
    await userEvent.fill(field(k.inspector, 'alt'), 'Robot z figur');
    await settle(k);
    await picture.updateComplete;
    const canvas = root(picture).querySelector('.canvas') as HTMLElement;
    await waitFor(() => (canvas.querySelector('img') as HTMLImageElement | null)?.complete);
    canvas.scrollIntoView({ block: 'center' });
    const box = canvas.getBoundingClientRect();
    const at = (x: number, y: number) => ({
      x: box.x + (box.width * x) / 100,
      y: box.y + (box.height * y) / 100,
    });
    await drag(at(31, 45), at(69, 79));
    await waitFor(() => answers(k.inspector).length === 1);
    await waitFor(() => codes(k).includes('COLOR_ANSWER_MISSING'));
    const [answer] = answers(k.inspector);
    expect([...(answer?.options ?? [])].map((o) => text(o))).toEqual(['Bez koloru', 'Czerwony']);
    await userEvent.selectOptions(answer as HTMLSelectElement, 'c1');
    await waitFor(() => codes(k).length === 0);
    expect(k.adapter.getElement('k')).toMatch(/<astl-color-region id="color-region-1"[^>]* answer="c1">/);

    // A colour that goes is chosen no more: the area is to be left as it is.
    await userEvent.click(add(k.inspector));
    await waitFor(() => rows(k.inspector).length === 2);
    await userEvent.click(table(k.inspector).querySelector('.row[data-index="0"] button') as HTMLElement);
    await waitFor(() => rows(k.inspector).length === 1);
    expect(rows(k.inspector)).toEqual(['Pomarańczowy']);
    expect(k.adapter.getElement('k')).not.toContain('answer=');
    expectTargets(root(k.inspector), 'inspector', { buttons: 24 });
    await expectNoSeriousViolations(k.inspector);
  });

  it('plays the edited circle in the preview: any parts are right, as many as its colour has', async () => {
    const k = await open(CIRCLE.replace('lang="pl"', 'lang="en"'), 'en');
    await number(cell(k.inspector, 0, 'count'), '2');
    await waitFor(() => k.textarea.value.includes('count="2"'));
    await k.preview.refresh();
    await waitFor(() => k.preview.state === 'ready');
    const player = k.preview.player as AstlPlayer;
    const element = root(player).querySelector('astl-color') as HTMLElement;
    const parts = await waitFor(() => {
      const areas = [...(element.shadowRoot?.querySelectorAll<SVGElement>('[part~="area"]') ?? [])];
      return areas.length === 8 ? areas : null;
    });
    for (const i of [6, 1]) {
      const area = parts[i] as SVGElement;
      area.focus();
      await userEvent.keyboard(' ');
    }
    await userEvent.click(questionCheck(root(player)) as HTMLButtonElement);
    await waitFor(() => root(player).querySelector('.result .score'));
    expect(text(root(player).querySelector('.result .score'))).toBe('2 of 2 points');
  });
});
