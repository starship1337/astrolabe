/**
 * Figures an author draws (`<astl-figure>`) in the authoring kit: what a drawing says (`figureText`), a figure's card
 * and the changes it makes, `insertFigure` over any adapter, and where the kit reads a source: ids, lists of children,
 * the scanner and help texts. The browser tests (`editor-tiptap/src/figures.browser.test.ts`) drive the same through
 * the built-in surface.
 */
import type { EditorAdapter, EditorInsertOptions } from '@astl/core';
import { writeDrawing } from '@astl/core/drawing';
import { createEngine } from '@astl/engine';
import { describe, expect, it } from 'vitest';
import { categoriseDefinition } from '../../components/src/categorise/definition.js';
import { categoriseEditor } from '../../components/src/categorise/editor.js';
import { choiceDefinition } from '../../components/src/choice/definition.js';
import { choiceEditor } from '../../components/src/choice/editor.js';
import { createAuthoring, insertFigure } from './authoring.js';
import { helpFormatted, helpText } from './help.js';
import type { InspectorFieldModel, InspectorModel } from './inspect.js';
import { scanElements } from './scan.js';

const engine = createEngine({
  components: [choiceDefinition, categoriseDefinition],
  secret: 'editor-preview-only-key',
});
const authoring = (locale: string) =>
  createAuthoring({ engine, descriptors: [choiceEditor, categoriseEditor], locale });
const [en, pl] = [authoring('en'), authoring('pl')];

const TRIANGLE = writeDrawing([
  {
    type: 'polygon',
    points: [
      [40, 140],
      [200, 140],
      [100, 40],
    ],
    names: ['A', 'B', 'C'],
    angles: ['45°', '?', ''],
  },
]);
/** A drawing with a "less than" in it, which a source escapes. */
const TEXT = writeDrawing([{ type: 'text', at: [0, 0], text: 'a < b & c', size: [80, 26] }]);
const HALVES = writeDrawing([
  {
    type: 'axes',
    at: [100, 100],
    x: { from: -2, to: 2, square: 0.5 },
    y: { from: -2, to: 2, square: 0.5 },
    graphs: [{ latex: 'x', from: -1.5, to: 1.5 }],
  },
]);
const figure = (drawing: string, more = '') => `<astl-figure id="f1"${more}>${drawing}</astl-figure>`;
const field = (model: InspectorModel | null, name: string): InspectorFieldModel | undefined =>
  model?.fields.find((one) => 'name' in one && one.name === name);

describe('Authoring.figureText', () => {
  it('says what a drawing shows in the language asked for, whatever the author speaks', () => {
    for (const kit of [en, pl]) {
      expect(kit.figureText(TRIANGLE, 'en')).toBe('Triangle ABC. Angle A: 45°, angle B: ?');
      expect(kit.figureText(TRIANGLE, 'pl')).toBe('Trójkąt ABC. Kąt A: 45°, kąt B: ?');
    }
    expect(en.figureText('nothing', 'en')).toBe('');
    expect(en.figureText('', 'en')).toBe('');
  });
});

describe('the card of a figure', () => {
  it('Given a figure, Then it has its drawing, its alt text with the description behind it, and its paper', () => {
    const model = en.inspect(figure(TRIANGLE, ' alt="A roof" paper="dots"'));
    expect([model?.tag, model?.id, model?.label, model?.icon]).toEqual([
      'astl-figure',
      'f1',
      'Figure',
      'figure',
    ]);
    expect(model?.fields.map((one) => [one.kind, 'name' in one && one.name])).toEqual([
      ['drawing', 'drawing'],
      ['attribute', 'alt'],
      ['attribute', 'paper'],
    ]);
    expect(field(model, 'drawing')).toMatchObject({ value: TRIANGLE, lang: 'en' });
    expect(field(model, 'alt')).toMatchObject({
      value: 'A roof',
      placeholder: 'Triangle ABC. Angle A: 45°, angle B: ?',
      multiline: true,
    });
    expect(field(model, 'paper')).toMatchObject({ value: 'dots' });
    expect(field(en.inspect(figure(TRIANGLE, ' paper="sand"')), 'paper')).toMatchObject({ value: '' });
  });

  it('Given the document, Then the description is in the language of its place: its own, the block around it, the document', () => {
    const says = (html: string, source?: string) => {
      const alt = field(en.inspect(html, source), 'alt');
      return alt !== undefined && 'placeholder' in alt ? alt.placeholder : null;
    };
    const plain = figure(HALVES);
    const english = 'Coordinate axes, x from −2 to 2, y from −2 to 2. Graph of y = x: x from −1.5 to 1.5';
    const polish = 'Układ współrzędnych, x od −2 do 2, y od −2 do 2. Wykres funkcji y = x: x od −1,5 do 1,5';
    expect(says(plain)).toBe(english);
    expect(says(plain, `<astl-doc lang="pl"><p>${plain}</p></astl-doc>`)).toBe(polish);
    expect(says(plain, `<astl-doc lang="pl"><p lang="en">${plain}</p></astl-doc>`)).toBe(english);
    const own = figure(HALVES, ' lang="pl"');
    expect(says(own, `<astl-doc lang="en"><p>${own}</p></astl-doc>`)).toBe(polish);
    expect(field(en.inspect(own), 'drawing')).toMatchObject({ lang: 'pl' });
  });

  it('Given a change, Then the drawing is the whole content, escaped, and the rest stays as written', () => {
    const before = figure(TRIANGLE, " class='wide' alt='A roof'");
    const after = en.update(before, { kind: 'text', value: TEXT });
    expect(after).toBe(
      `<astl-figure id="f1" class='wide' alt='A roof'>${TEXT.replace('&', '&amp;').replace('<', '&lt;')}</astl-figure>`,
    );
    expect(field(en.inspect(after), 'drawing')).toMatchObject({ value: TEXT });
    expect(en.update(before, { kind: 'attribute', name: 'alt', value: null })).toBe(
      figure(TRIANGLE, " class='wide'"),
    );
  });
});

describe('insertFigure', () => {
  it('Given an adapter, Then the figure goes in as a block, alone where only text stands, with the first free id', () => {
    const source = `<astl-doc lang="en"><p><astl-figure id="figure-1">${TRIANGLE}</astl-figure></p></astl-doc>`;
    const inserted: [string, EditorInsertOptions | undefined][] = [];
    const adapter = {
      getSource: () => source,
      insert: (html: string, options?: EditorInsertOptions) => inserted.push([html, options]),
    } as unknown as EditorAdapter;
    const html = insertFigure(adapter, TEXT);
    expect(html).toMatch(/^<astl-figure id="figure-2">\{.*a &lt; b &amp; c.*\}<\/astl-figure>$/);
    expect(inserted).toEqual([[`<figure>${html}</figure>`, { inline: html }]]);
    const { issues } = engine.validate(`<astl-doc lang="en"><figure>${html}</figure></astl-doc>`);
    expect(issues.map(({ code }) => code)).toEqual(['NO_COMPONENTS']);
  });
});

describe('a source with figures', () => {
  const OPTION = figure(TRIANGLE);
  const CHOICE = `<astl-choice id="q1"><astl-prompt>Which one?</astl-prompt><astl-option id="a" correct>${OPTION}</astl-option><astl-option id="b">${figure(TRIANGLE, ' alt="A square"').replace('f1', 'f2')} or not</astl-option></astl-choice>`;

  it("is scanned with every figure in it, a component's own among them, each after what holds it", () => {
    const source = `<astl-doc lang="en"><p>${OPTION}</p><figure>${OPTION}</figure>${CHOICE}<table><tr><td>${OPTION}</td></tr></table><astl-callout id="c1"><p>${OPTION}</p></astl-callout></astl-doc>`;
    const found = scanElements(source);
    expect(found.map(({ tag }) => tag)).toEqual([
      'astl-figure',
      'astl-figure',
      'astl-choice',
      'astl-figure',
      'astl-figure',
      'astl-figure',
      'astl-callout',
      'astl-figure',
    ]);
    for (const { tag, start, end } of found)
      if (tag === 'astl-figure') expect(source.slice(start, end)).toMatch(/^<astl-figure .*<\/astl-figure>$/);
  });

  it('gets ids for the figures that lack one, and the question keeps its own', () => {
    const source = `<astl-doc lang="en">${CHOICE.replace(' id="f1"', '')}<p>${figure(TRIANGLE).replace('f1', '')}</p></astl-doc>`;
    const out = en.assignIds(source);
    expect(scanElements(out).map(({ id }) => id)).toEqual(['q1', 'figure-1', 'f2', 'figure-2']);
    expect(en.assignIds(out)).toBe(out);
    const codes = en.validate(out).issues.map(({ code }) => code);
    expect(codes.filter((code) => code.startsWith('ID_'))).toEqual([]);
  });

  it('is said by its words in a list of children, in the language of the exercise: never by its drawing', () => {
    const list = (kit: ReturnType<typeof authoring>, source?: string) =>
      kit
        .inspect(CHOICE, source)
        ?.fields.flatMap((one) => (one.kind === 'child-flag' ? one.children.map(({ label }) => label) : []));
    expect(list(en)).toEqual(['Triangle ABC. Angle A: 45°, angle B: ?', 'A square or not']);
    expect(list(en, `<astl-doc lang="pl">${CHOICE}</astl-doc>`)).toEqual([
      'Trójkąt ABC. Kąt A: 45°, kąt B: ?',
      'A square or not',
    ]);
  });

  it('says nothing in the text field of a hint, which would drop it: the field says so', () => {
    const hint = `<p>Look ${OPTION} here.</p>`;
    expect(helpText(hint)).toBe('Look here.');
    expect(helpFormatted(hint, false)).toBe(true);
  });
});
