import type { EditorAdapter } from '@astl/core';
import { createEngine, lazyLatexConverter } from '@astl/engine';
import { openBrief } from '@astl/engine/brief';
import { describe, expect, it } from 'vitest';
import { builtInDefinitions } from '../../components/src/definitions.js';
import { builtInEditors } from '../../components/src/editors.js';
import { createAuthoring } from './authoring.js';
import {
  hasRubric,
  questionAlone,
  type RubricValue,
  readRubric,
  rubricPoints,
  setRubric,
  writeRubric,
} from './rubric.js';

const NONE: RubricValue = { criteria: [], modelAnswer: '', graderNote: '' };

const AREA = `<astl-long-answer id="area" rows="3">
    <astl-rubric points="3">
      <astl-criterion id="method" points="2">Bok razy <em>bok</em></astl-criterion>
      <astl-criterion id="unit">Jednostka w wyniku</astl-criterion>
      <astl-model-answer>P = 4 · 5 = 20 cm²</astl-model-answer>
      <astl-grader-note>
        Sam wynik: 1 punkt.
        Uznaj też inną metodę.
      </astl-grader-note>
    </astl-rubric>
    <astl-prompt>Oblicz pole.</astl-prompt>
  </astl-long-answer>`;

describe('the rubric of an open answer', () => {
  it('reads its criteria in order with their ids and points, its model answer and its note', () => {
    expect(readRubric(AREA)).toEqual({
      criteria: [
        { id: 'method', html: 'Bok razy <em>bok</em>', points: '2' },
        { id: 'unit', html: 'Jednostka w wyniku', points: null },
      ],
      modelAnswer: 'P = 4 · 5 = 20 cm²',
      graderNote: 'Sam wynik: 1 punkt.\nUznaj też inną metodę.',
    });
    expect(hasRubric(AREA)).toBe(true);
    const bare = '<astl-drawing id="d"><astl-prompt>?</astl-prompt></astl-drawing>';
    expect(readRubric(bare)).toEqual(NONE);
    expect(hasRubric(bare)).toBe(false);
  });

  it('writes it back after the other children, each part on its line, and keeps the rest byte-identical', () => {
    const written = writeRubric(AREA, readRubric(AREA));
    expect(readRubric(written)).toEqual(readRubric(AREA));
    expect(written).toBe(`<astl-long-answer id="area" rows="3">
    <astl-prompt>Oblicz pole.</astl-prompt>
    <astl-rubric points="3">
      <astl-criterion id="method" points="2">Bok razy <em>bok</em></astl-criterion>
      <astl-criterion id="unit">Jednostka w wyniku</astl-criterion>
      <astl-model-answer>P = 4 · 5 = 20 cm²</astl-model-answer>
      <astl-grader-note>
        Sam wynik: 1 punkt.
        Uznaj też inną metodę.
      </astl-grader-note>
    </astl-rubric>
  </astl-long-answer>`);
    expect(writeRubric(written, readRubric(written))).toBe(written);
  });

  it('adds one to a question written in one line, or without children, and takes it out without a trace', () => {
    const question = '<astl-long-answer id="q"><astl-prompt>Why?</astl-prompt></astl-long-answer>';
    const rubric: RubricValue = {
      criteria: [{ id: null, html: 'A reason', points: '1' }],
      modelAnswer: 'Because.\nIt rains.',
      graderNote: '',
    };
    const written = writeRubric(question, rubric);
    expect(written).toBe(
      '<astl-long-answer id="q"><astl-prompt>Why?</astl-prompt><astl-rubric points="1"><astl-criterion id="criterion-1" points="1">A reason</astl-criterion><astl-model-answer>\nBecause.\nIt rains.</astl-model-answer></astl-rubric></astl-long-answer>',
    );
    expect(writeRubric(written, NONE)).toBe(question);
    expect(writeRubric(question, NONE)).toBe(question);
    expect(writeRubric('<astl-drawing id="d"/>', { ...NONE, graderNote: 'A & B' })).toBe(
      '<astl-drawing id="d"><astl-rubric><astl-grader-note>A &amp; B</astl-grader-note></astl-rubric></astl-drawing>',
    );
  });

  it('gives a criterion an id when it has none of its own, never one the question has', () => {
    const question =
      '<astl-long-answer id="criterion-1"><astl-prompt>?</astl-prompt><astl-rubric><astl-criterion>A</astl-criterion><astl-criterion id="criterion-2">B</astl-criterion><astl-criterion id="criterion-2">C</astl-criterion><astl-criterion id="4 th">D</astl-criterion></astl-rubric></astl-long-answer>';
    const written = readRubric(writeRubric(question, readRubric(question)));
    expect(written.criteria.map(({ id, html }) => [html, id])).toEqual([
      ['A', 'criterion-3'],
      ['B', 'criterion-2'],
      ['C', 'criterion-4'],
      ['D', 'criterion-5'],
    ]);
  });

  it('adds the points up as the engine does, and says none while a criterion has none it takes', () => {
    const of = (...points: (string | null)[]) =>
      rubricPoints(points.map((p) => ({ id: null, html: '', points: p })));
    expect(of('2', null, '0.5')).toBe(3.5);
    expect(of('0.1', '0.2')).toBe(0.3);
    expect(of()).toBe(0);
    for (const wrong of ['', 'two', '0', '-1', '1001']) expect(of('1', wrong)).toBeNull();
    const wrong = writeRubric(AREA, {
      ...NONE,
      criteria: [{ id: 'method', html: 'A', points: 'two' }],
    });
    expect(wrong).toContain('<astl-rubric>');
  });

  it('makes one rubric of two', () => {
    const two = `<astl-drawing id="d"><astl-rubric points="1"><astl-criterion id="a">A</astl-criterion><astl-model-answer>one</astl-model-answer></astl-rubric><astl-rubric><astl-criterion id="b">B</astl-criterion><astl-model-answer>two</astl-model-answer></astl-rubric></astl-drawing>`;
    expect(writeRubric(two, readRubric(two))).toBe(
      '<astl-drawing id="d"><astl-rubric points="2"><astl-criterion id="a">A</astl-criterion><astl-criterion id="b">B</astl-criterion><astl-model-answer>one</astl-model-answer></astl-rubric></astl-drawing>',
    );
  });

  it('keeps every line of a text as it was typed, wherever the question stands in the source', () => {
    const texts = [
      'one',
      'one\ntwo',
      'one\n\n\ntwo',
      'one\n  in\n    further in',
      '* a\n* b & c < d',
      '1. a\n  still a',
      '{"format":"drawing/1","items":[{"type":"text","text":"a \\"b\\" <c>"}]}',
      'a b',
    ];
    const places = [
      '<astl-drawing id="d"><astl-prompt>?</astl-prompt></astl-drawing>',
      '<astl-drawing id="d">\n  <astl-prompt>?</astl-prompt>\n</astl-drawing>',
      '<astl-drawing id="d">\n\n\t<astl-prompt>?</astl-prompt>\n</astl-drawing>',
      '<astl-drawing id="d"/>',
    ];
    for (const place of places) {
      for (const text of texts) {
        const written = writeRubric(place, { ...NONE, modelAnswer: text, graderNote: text });
        expect(readRubric(written)).toEqual({ ...NONE, modelAnswer: text, graderNote: text });
        expect(writeRubric(written, readRubric(written))).toBe(written);
      }
    }
    // Space around a text says nothing.
    expect(
      readRubric(writeRubric(places[1] ?? '', { ...NONE, modelAnswer: '\n  a  \n  b\n\n' })).modelAnswer,
    ).toBe('a\nb');
  });
});

describe("a rubric a host's own tool writes", () => {
  /** An editor that holds these elements, by their ids. */
  const editor = (elements: Record<string, string>) => {
    const adapter: Pick<EditorAdapter, 'getElement' | 'replaceElement'> = {
      getElement: (id) => elements[id] ?? null,
      replaceElement: (id, html) => {
        elements[id] = html;
      },
    };
    return adapter as EditorAdapter;
  };
  const bare =
    '<astl-long-answer id="q" tools="format formula"><astl-prompt>Oblicz pole.</astl-prompt></astl-long-answer>';

  it('is written with the signs of formatted answers, each criterion in one line with an id of its own', () => {
    const elements = { q: bare };
    const written = setRubric(editor(elements), 'q', {
      modelAnswer: '$P=\\frac{6\\cdot 4}{2}=12$\nPole ma **12 cm²**.',
      criteria: [
        { text: 'Zapisuje wzór $P=\\frac{a\\cdot h}{2}$ i **podstawia** <dane>', points: 2 },
        { text: '1. Podaje *wynik*\nz <u>jednostką</u>', points: 0.5 },
      ],
      graderNote: 'Bez jednostki: 2 punkty.',
    });
    expect(written).toBe(
      `${bare.slice(0, -'</astl-long-answer>'.length)}<astl-rubric points="2.5"><astl-criterion id="criterion-1" points="2">Zapisuje wzór <astl-latex>P=\\frac{a\\cdot h}{2}</astl-latex> i <strong>podstawia</strong> &lt;dane&gt;</astl-criterion><astl-criterion id="criterion-2" points="0.5">Podaje <em>wynik</em> z <u>jednostką</u></astl-criterion><astl-model-answer>\n$P=\\frac{6\\cdot 4}{2}=12$\nPole ma **12 cm²**.</astl-model-answer><astl-grader-note>Bez jednostki: 2 punkty.</astl-grader-note></astl-rubric></astl-long-answer>`,
    );
    expect(elements.q).toBe(written);
  });

  it('leaves what it is not given as it is, and says when there is no such element', () => {
    const elements = { area: AREA };
    const adapter = editor(elements);
    setRubric(adapter, 'area', { criteria: [{ text: 'Podaje wynik', points: 1 }] });
    expect(readRubric(elements.area)).toEqual({
      ...readRubric(AREA),
      criteria: [{ id: 'criterion-1', html: 'Podaje wynik', points: '1' }],
    });
    setRubric(adapter, 'area', { modelAnswer: '20 cm²' });
    expect(readRubric(elements.area)).toEqual({
      ...readRubric(AREA),
      criteria: [{ id: 'criterion-1', html: 'Podaje wynik', points: '1' }],
      modelAnswer: '20 cm²',
    });
    expect(setRubric(adapter, 'gone', { modelAnswer: 'x' })).toBeNull();
    expect(Object.keys(elements)).toEqual(['area']);
  });

  it('compiles, and the brief of the question says the same', async () => {
    const latex = lazyLatexConverter();
    await latex.ready?.();
    const engine = createEngine({ components: builtInDefinitions, secret: 'rubric-test-only-key', latex });
    const rubric = {
      modelAnswer: '$P=\\frac{6\\cdot 4}{2}=12$\n* Pole: **12 cm²**\n* 2 * 6 = 12',
      criteria: [
        { text: 'Zapisuje $P=\\frac{a\\cdot h}{2}$', points: 2 },
        { text: 'Mnoży 6\\*4, a wynik **dzieli** przez *dwa*', points: 1 },
      ],
    };
    const elements = { q: bare };
    setRubric(editor(elements), 'q', rubric);
    const compiled = async (content: string) => {
      const result = await engine.compile(`<astl-doc lang="pl">${content}</astl-doc>`, { salt: 'draft' });
      if (!result.ok) throw new Error(JSON.stringify(result.issues));
      expect(result.issues).toEqual([]);
      return result;
    };
    const { view, key, metadata } = await compiled(`${AREA}<p>Trójkąt</p>${elements.q}`);
    // How a server finds the slot of a question it has the source of: alone, the question has the same one.
    const [slot = ''] = (await compiled(elements.q)).metadata.open;
    expect(metadata.open.indexOf(slot)).toBe(1);
    const brief = openBrief(view, key, {}, slot);
    expect(brief).toMatchObject({ ...rubric, points: 3 });
  });
});

describe('a question alone', () => {
  const authoring = createAuthoring({
    engine: createEngine({ components: builtInDefinitions, secret: 'rubric-test-only-key' }),
    descriptors: builtInEditors,
    locale: 'en',
  });
  const says = (html: string) => {
    const { takes, kind } = questionAlone(authoring, `<astl-doc lang="pl">${html}</astl-doc>`, html);
    return [takes, kind];
  };
  const prompt = '<astl-prompt>Dlaczego?</astl-prompt>';

  it('is in its document, with its named styles and without its rubric', () => {
    const style = '<astl-style name="quiet" label="Quiet" style="color: #333333"></astl-style>';
    const source = `<astl-doc lang="pl" style="font-size: 20px">
  ${style}
  <astl-page id="one"><p>Tekst</p>${AREA}</astl-page>
  <astl-page id="two"><p>Dalej</p></astl-page>
</astl-doc>`;
    const alone = questionAlone(authoring, source, AREA);
    expect(alone.source).toBe(
      `<astl-doc lang="pl" style="font-size: 20px">${style}${writeRubric(AREA, NONE)}</astl-doc>`,
    );
    expect(authoring.validate(alone.source).issues).toEqual([]);
    expect([alone.lang, alone.takes, alone.kind]).toEqual(['pl', true, 'open']);
  });

  it('says what kind of answer it takes, as the engine sees it, whatever rubric it has', () => {
    expect(says(`<astl-long-answer id="q">${prompt}</astl-long-answer>`)).toEqual([true, 'open']);
    expect(says(`<astl-long-answer id="q" tools="format">${prompt}</astl-long-answer>`)).toEqual([
      true,
      'writing',
    ]);
    const wrong =
      '<astl-rubric points="9"><astl-model-answer>no drawing</astl-model-answer><astl-criterion></astl-criterion></astl-rubric>';
    expect(says(`<astl-drawing id="q">${prompt}${wrong}</astl-drawing>`)).toEqual([true, 'drawing']);
  });

  it('says when it takes none, or has errors of its own first', () => {
    const options = '<astl-option id="a" correct>A</astl-option><astl-option id="b">B</astl-option>';
    expect(says(`<astl-choice id="q">${prompt}${options}</astl-choice>`)[0]).toBe(false);
    expect(says(`<astl-long-answer id="q" example="Bo tak.">${prompt}</astl-long-answer>`)[0]).toBe(false);
    expect(says('<astl-drawing id="q"></astl-drawing>')).toEqual([true, null]);
  });
});
