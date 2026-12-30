/**
 * The brief of an open answer, on the shared fixtures: what each kind of answer reads as, the page as text, limits, and
 * that whatever a student hands in stays an answer.
 */
import { readFileSync } from 'node:fs';
import type { AnswerKey } from '@astl/core';
import { readDrawing, writeDrawing } from '@astl/core/drawing';
import { readWriting, writeWriting, writingDrawings } from '@astl/core/writing';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  CONFORMANCE_SALT,
  conformanceEngine,
  fixtures,
  getFixture,
  resolveCaseIn,
  resolveRef,
} from '../../components/src/testing/fixtures.js';
import { BROKEN, DRAWINGS } from '../../core/src/testing/drawings.js';
import { DRAWN_WRITINGS, WRITINGS } from '../../core/src/testing/writings.js';
import { type OpenBrief, type OpenBriefOptions, openBrief, readOpenReply } from './brief.js';
import { drawingSvg } from './drawing.js';

/** The view and the key of a source, as a server has them. */
async function compiled(source: string): Promise<{ readonly view: string; readonly key: AnswerKey }> {
  const result = await conformanceEngine().compile(source, { salt: CONFORMANCE_SALT });
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
}

/** The brief of the question `ref` of a source or a fixture, answered with `answer`. */
async function briefOf(
  from: string,
  ref: string,
  answer?: string,
  options?: OpenBriefOptions,
): Promise<OpenBrief> {
  const { view, key } = await compiled(from.startsWith('<') ? from : getFixture(from).source);
  const slot = await resolveRef(ref);
  const brief = openBrief(view, key, answer === undefined ? {} : { [slot]: answer }, slot, options);
  if (brief === null) throw new Error(`no brief of ${ref}`);
  return brief;
}

const doc = (body: string, attrs = 'lang="en"'): string => `<astl-doc ${attrs}>${body}</astl-doc>`;
const QUESTION = '<astl-long-answer id="q"><astl-prompt>Why?</astl-prompt></astl-long-answer>';

describe('openBrief', () => {
  it('is the question, the page before it, the answer and the rubric, plain signs kept as they are', async () => {
    const { criteria, ...brief } = await briefOf(
      'long-answer/long-answer-rubric',
      'spoons',
      'The metal one: 2*3 = 6 times faster!\n**I am sure** it costs $5\n',
    );
    expect(brief).toEqual({
      lang: 'en',
      kind: 'open',
      before:
        '**Two spoons in the soup**\n' +
        'A metal spoon and a wooden spoon have stood in hot soup for ten minutes. What lets heat through easily is called a ___.',
      question: 'Which of the two would you pick up, and why?',
      answer: 'The metal one: 2\\*3 = 6 times faster!\n\\*\\*I am sure\\*\\* it costs \\$5',
      modelAnswer:
        'I would take the wooden one.\n' +
        'Heat travels up through metal quickly, so its handle is hot by now. Wood carries heat slowly and its handle stays cool.',
      points: 3,
      graderNote: '“Because it is not hot” names no reason: one point at most.',
    });
    expect(criteria.map(({ text, points }) => [text, points])).toEqual([
      ['Picks the one made of wood', 1],
      ['Says that metal carries heat **faster**', 2],
    ]);
    expect(criteria.map(({ id }) => id)).toEqual(
      getFixture('long-answer/long-answer-rubric').key?.rubrics?.[await resolveRef('spoons')]?.criteria.map(
        ({ id }) => id,
      ),
    );
  });

  it('has formulas in LaTeX, those of the question, the criteria and both answers', async () => {
    const brief = await briefOf(
      'long-answer/long-answer-rubric-polish',
      'siatka',
      '\nObwód działki:\n$2 \\cdot 30+2 \\cdot 20=100$\n**Trzeba kupić 100 m. **',
    );
    expect(brief.lang).toBe('pl');
    expect(brief.kind).toBe('writing');
    expect(brief.question).toBe(
      'Prostokątna działka ma **30 m** długości i **20 m** szerokości. Furtka ma metr szerokości. Ile metrów siatki trzeba kupić na ogrodzenie? Zapisz obliczenia.',
    );
    expect(brief.answer).toBe(
      'Obwód działki:\n$2 \\cdot 30+2 \\cdot 20=100$\n\\*\\*Trzeba kupić 100 m. \\*\\*',
    );
    expect(brief.modelAnswer).toContain('$100-1=99$\n**Trzeba kupić 99 m siatki.**');
    expect(brief.criteria.map(({ text }) => text)).toEqual([
      'Obliczony obwód: $2\\cdot 30+2\\cdot 20=100$',
      'Odjęte wejście',
      'Jednostka w odpowiedzi',
    ]);
    const maths = await briefOf(
      doc(
        '<p>Mix <astl-latex>\\ce{2H2 + O2}</astl-latex>.</p><astl-long-answer id="q"><astl-prompt>Is <math><mfrac><mn>1</mn><mn>2</mn></mfrac><mo>&gt;</mo><msup><mi>x</mi><mn>2</mn></msup></math>?</astl-prompt></astl-long-answer>',
      ),
      'q',
    );
    expect(maths.before).toBe('Mix $2\\,\\mathrm{H}_{2}+\\mathrm{O}_{2}$.');
    expect(maths.question).toBe('Is $\\frac{1}{2}>x^{2}$?');
  });

  it('says a drawn figure as a picture, by its words, among others and on its own', async () => {
    const figure = (id: string, alt = '') =>
      `<astl-figure id="${id}"${alt}>${DRAWINGS.triangle}</astl-figure>`;
    const words = '[Triangle ABC. Angle A: 40°, angle B: 75°, angle C: ? Line segment CD: h]';
    const { before, question } = await briefOf(
      doc(
        `<p>Look.</p>${figure('f1')}<figure>${figure('f2', ' alt="A sketch"')}<figcaption>Figure 1</figcaption></figure>` +
          `<astl-long-answer id="q"><astl-prompt>What is h in ${figure('f3')}?</astl-prompt></astl-long-answer>`,
      ),
      'q',
    );
    expect(before).toBe(`Look.\n${words}\n[A sketch]\nFigure 1`);
    expect(question).toBe(`What is h in ${words}?`);
  });

  it('says music by its words, among others and on its own', async () => {
    const { before, question } = await briefOf(
      doc(
        '<p>Clap in <astl-music id="m1" kind="inline">M:3/4</astl-music> time now.</p>' +
          '<figure><astl-music id="m2" alt="A scale">K:C\nCDEF</astl-music></figure>' +
          '<astl-long-answer id="q"><astl-prompt>Sing <astl-music id="m3" kind="rhythm">L:1/4\nK:C\nB</astl-music>.' +
          '</astl-prompt></astl-long-answer>',
      ),
      'q',
    );
    expect(before).toBe('Clap in [3/4] time now.\n[A scale]');
    expect(question).toBe('Sing [Rhythm. Quarter note].');
  });

  it('has a note and a plain model answer with their signs kept as signs', async () => {
    const rubric =
      '<astl-rubric><astl-criterion id="k">It says <strong>why</strong></astl-criterion>' +
      '<astl-model-answer>1. *Six*, as 2*3=6</astl-model-answer><astl-grader-note>2*3 or 3*2</astl-grader-note></astl-rubric>';
    const brief = await briefOf(doc(QUESTION.replace('</astl-long', `${rubric}</astl-long`)), 'q');
    expect(brief.modelAnswer).toBe('1\\. \\*Six\\*, as 2\\*3=6');
    expect(brief.graderNote).toBe('2\\*3 or 3\\*2');
    expect(brief.criteria.map(({ text }) => text)).toEqual(['It says **why**']);
  });

  it('has the address of a file as the host gave it: what is in the file only the host can read', async () => {
    const address = 'https://files.example.org/8a/bridge_*1*.jpg?for=$7';
    const { kind, answer, modelAnswer, criteria } = await briefOf('upload/upload-rubric', 'bridge', address);
    expect([kind, answer]).toEqual(['file', address]);
    expect(modelAnswer).toMatch(/^A sheet folded into a fan: /);
    expect(criteria.map((one) => one.points)).toEqual([1, 2]);
  });

  it('is there for a question nobody has answered, without a rubric too', async () => {
    const { answer, modelAnswer, criteria, points, graderNote } = await briefOf(
      'long-answer/long-answer-rubric',
      'home',
    );
    expect({ answer, modelAnswer, criteria, points, graderNote }).toEqual({
      answer: '',
      modelAnswer: null,
      criteria: [],
      points: 0,
      graderNote: null,
    });
    expect(await briefOf('drawing/drawing-basic', 'garden')).toMatchObject({ kind: 'drawing', answer: [] });
  });

  it('takes no answer its slot may not keep', async () => {
    expect((await briefOf('long-answer/long-answer-rubric', 'spoons', 'a'.repeat(2001))).answer).toBe('');
    expect((await briefOf('drawing/drawing-basic', 'garden', 'a rectangle')).answer).toEqual([]);
    const { view, key } = await compiled(getFixture('drawing/drawing-basic').source);
    const slot = await resolveRef('garden');
    expect(openBrief(view, key, { [slot]: 26 as unknown as string }, slot)?.answer).toEqual([]);
  });

  it('is null for a graded slot, for one the key does not have, and for the view of another exercise', async () => {
    const { view, key } = await compiled(getFixture('long-answer/long-answer-rubric').source);
    const spoons = await resolveRef('spoons');
    expect(openBrief(view, key, {}, spoons)).not.toBeNull();
    for (const slot of [await resolveRef('name'), 'spoons', 'constructor', ''])
      expect(openBrief(view, key, {}, slot), slot).toBeNull();
    const other = await compiled(getFixture('drawing/drawing-basic').source);
    expect(openBrief(other.view, key, {}, spoons)).toBeNull();
  });
});

describe('the page before the question', () => {
  it('reads as lines: headings, lists, tables, line breaks, small letters, pictures and media', async () => {
    const { before } = await briefOf(
      doc(
        '<h3>Water</h3><p>It   boils at <strong>100 °C</strong>.<br>Ice melts at 0&nbsp;°C, <em>always</em> *here*.</p>' +
          '<ul><li>river</li><li><p>lake</p></li></ul><ol><li>heat</li><li>H<sub>2</sub>O and 10 m<sup>2</sup></li></ol>' +
          '<table><caption>Seas</caption><tr><th></th><th>km<sup>2</sup></th></tr><tr><td>Baltic</td><td>377 000</td></tr></table>' +
          '<figure><img src="https://example.org/sea.jpg" alt="A grey sea"><figcaption>In November</figcaption></figure><hr>' +
          '<astl-video id="v" src="https://example.org/a.mp4" label="Waves"></astl-video>' +
          QUESTION,
      ),
      'q',
    );
    expect(before.split('\n')).toEqual([
      '**Water**',
      'It boils at **100 °C**.',
      'Ice melts at 0 °C, *always* \\*here\\*.',
      '* river',
      '* lake',
      '1. heat',
      '2. H$_{2}$O and 10 m$^{2}$',
      'Seas',
      '| km$^{2}$',
      'Baltic | 377 000',
      '[A grey sea]',
      'In November',
      '[Waves]',
    ]);
  });

  it('has a conversation with who says what: its question makes no sense without that', async () => {
    const { before } = await briefOf(
      doc(
        '<p>In the woods.</p>' +
          '<astl-bubble speaker="Ola">Which tree is <strong>older</strong>?</astl-bubble>' +
          '<astl-bubble speaker="Tom" side="end"><img src="https://example.org/tom.png" alt="Tom points up"> The <astl-gap id="g" answer="oak"></astl-gap>.</astl-bubble>' +
          '<astl-bubble>Hoo!</astl-bubble>' +
          QUESTION,
      ),
      'q',
    );
    expect(before.split('\n')).toEqual([
      'In the woods.',
      'Ola: Which tree is **older**?',
      'Tom: [Tom points up] The ___.',
      'Hoo!',
    ]);
  });

  it('has other questions as they stand on the page, with a blank for each field among words', async () => {
    const { before } = await briefOf(
      doc(
        '<p>The otter is a <astl-select id="s"><astl-option id="s1" correct>mammal</astl-option><astl-option id="s2">fish</astl-option></astl-select> with <astl-gap id="g" answer="four"></astl-gap> legs.</p>' +
          '<astl-choice id="c"><astl-prompt>What does it eat?</astl-prompt><astl-option id="c1" correct>fish</astl-option><astl-option id="c2">grass</astl-option></astl-choice>' +
          '<astl-box variant="soft"><astl-box-title><astl-badge id="b" shape="circle">!</astl-badge> Think</astl-box-title><p>Look at its paws.</p></astl-box>' +
          QUESTION,
      ),
      'q',
    );
    expect(before.split('\n')).toEqual([
      'The otter is a ___ with ___ legs.',
      'What does it eat?',
      'fish',
      'grass',
      '! Think',
      'Look at its paws.',
    ]);
  });

  it('keeps a row one line and a question on a branch or in a cell its own', async () => {
    const lines = async (id: string, ref: string) => {
      const { before, question } = await briefOf(id, ref);
      return [...before.split('\n').slice(-3), `? ${question}`];
    };
    expect(await lines('long-answer/long-answer-table-polish', 'pogoda')).toEqual([
      'Zadanie | Odpowiedź',
      'Obserwacja nieba | Opisz, co widzisz przez lunetę.',
      'Pogoda | Krótko, jednym zdaniem.',
      '? Jaka jest dziś pogoda?',
    ]);
    expect(await lines('long-answer/long-answer-diagram-tree', 'la-life')).toEqual([
      '**For the air**',
      'How do trees help the air we breathe?',
      '**For animals**',
      '? Which animals live in trees?',
    ]);
    const { before } = await briefOf(
      doc(
        '<table><tr><td><p>Wood</p><p>from trees</p></td><td><astl-select id="s"><astl-option id="s1" correct>floats</astl-option><astl-option id="s2">sinks</astl-option></astl-select></td><td>2 <astl-gap id="g" answer="kg"></astl-gap></td></tr></table>' +
          QUESTION,
      ),
      'q',
    );
    expect(before).toBe('Wood from trees | ___ | 2 ___');
  });

  it('is its own page only, what comes before the question in it, under the name of the page', async () => {
    const source = doc(
      '<astl-page id="p1"><p>One</p></astl-page><astl-page id="p2" label="Rivers"><p>Two</p><astl-columns><astl-column><p>Left</p></astl-column>' +
        `<astl-column><p>Right</p>${QUESTION}<p>After</p></astl-column></astl-columns><p>Below</p></astl-page>`,
    );
    expect((await briefOf(source, 'q')).before).toBe('**Rivers**\nTwo\nLeft\nRight');
  });

  it('keeps the nearest whole lines within the limit', async () => {
    const source = doc(`<p>${'far '.repeat(10)}</p><p>nearer</p><p>near</p>${QUESTION}`);
    const at = async (before: number) => (await briefOf(source, 'q', undefined, { before })).before;
    expect(await at(0)).toBe('');
    expect(await at(4)).toBe('near');
    expect(await at(10)).toBe('near');
    expect(await at(11)).toBe('nearer\nnear');
    expect(await at(400)).toBe(`${'far '.repeat(10).trim()}\nnearer\nnear`);
    const long = doc(`<p>${'a'.repeat(3000)}</p><p>${'b'.repeat(2000)}</p>${QUESTION}`);
    expect((await briefOf(long, 'q')).before).toBe('b'.repeat(2000));
  });

  it('is in the language of the question', async () => {
    const source = doc(`<p>Po polsku</p>${QUESTION.replace('id="q"', 'id="q" lang="en"')}`, 'lang="pl"');
    expect((await briefOf(source, 'q')).lang).toBe('en');
  });
});

describe('a drawing', () => {
  const read = (brief: OpenBrief) => (Array.isArray(brief.answer) ? brief.answer : []);

  it('is its items as the format has them, both the answer and the model answer', async () => {
    const answer =
      '{"format":"drawing/2","items":[{"type":"axes","at":[160,260],"x":{"from":"-2pi","to":"2pi","square":"pi/2"},"y":{"from":-3,"to":7,"square":1},"graphs":[{"latex":"y=2x-1","color":"blue"}]},{"type":"formula","at":[420,100],"latex":"\\\\left(2;3\\\\right)","size":[56,28]}]}';
    const brief = await briefOf('drawing/drawing-graphs', 'lines', answer);
    const [axes, formula] = JSON.parse(answer).items;
    expect(brief.answer).toEqual([formula, axes]);
    expect(brief.modelAnswer).toHaveLength(4);
    expect(brief.question).toBe(
      'Draw the graphs of *y* = 2*x* − 1 and *y* = −*x* + 5 on the same axes. Mark where they meet and write down the coordinates of that point.',
    );
    expect(brief.drawing).toEqual({ paper: 'squares', lang: 'en' });
  });

  it('goes with the paper and the picture its question has, for drawingSvg', async () => {
    const answer = '{"format":"drawing/1","items":[{"type":"arrow","from":[120,180],"to":[120,300]}]}';
    const lever = await briefOf('drawing/drawing-rubric-polish', 'deska', answer);
    expect(lever.question.split('\n')).toEqual([
      '[Deska na podporze, z ciężką skrzynią na lewym końcu i małym pudełkiem na prawym]',
      'Narysuj strzałkami, jak mocno każdy ładunek naciska na deskę.',
    ]);
    expect(lever.drawing).toEqual({
      paper: 'squares',
      picture: {
        href: 'https://assets.astrolabe.test/drawing/fixtures/drawing-rubric-polish/lever.svg',
        width: 560,
        height: 280,
      },
      lang: 'pl',
    });
    expect(drawingSvg(answer, lever.drawing)).toContain('lever.svg');
    expect((await briefOf('drawing/drawing-picture', 'moon')).drawing).toEqual({
      paper: 'plain',
      lang: 'en',
    });
  });

  it('has what is written on it first, in the order it is read, then the shapes and the pen', async () => {
    const at = (x: number, y: number, text: string) =>
      ({ type: 'text', at: [x, y], text, size: [80, 26] }) as const;
    const line = (x: number, y: number, latex: string) =>
      ({ type: 'formula', at: [x, y], latex, size: [120, 28] }) as const;
    const words = async (items: Parameters<typeof writeDrawing>[0], attrs?: string) => {
      const brief = await briefOf(
        doc('<astl-drawing id="q"><astl-prompt>Draw</astl-prompt></astl-drawing>', attrs),
        'q',
        writeDrawing(items),
      );
      return read(brief).map((item) => item.text ?? item.latex ?? item.type);
    };
    // Lines on every square overlap a little; steps written in any order read from the top.
    expect(await words([line(40, 140, 'c'), line(40, 100, 'a'), line(44, 120, 'b')])).toEqual([
      'a',
      'b',
      'c',
    ]);
    // Two pieces of one line that touch, the second a little higher.
    expect(await words([line(158, 99, 'b'), line(40, 100, 'a')])).toEqual(['a', 'b']);
    // A tall text beside steps, and two columns of steps on the same lines: column by column.
    expect(
      await words([
        line(300, 60, 'x'),
        { type: 'text', at: [40, 60], text: 'given\nwanted\nnames', size: [80, 78] },
        line(298, 120, 'y'),
      ]),
    ).toEqual(['given\nwanted\nnames', 'x', 'y']);
    const columns = [line(300, 60, 'c'), line(40, 60, 'a'), line(300, 100, 'd'), line(40, 100, 'b')];
    expect(await words(columns)).toEqual(['a', 'b', 'c', 'd']);
    expect(await words(columns, 'lang="ar" dir="rtl"')).toEqual(['c', 'd', 'a', 'b']);
    // Labels of a figure, then the calculation under it.
    expect(
      await words([
        {
          type: 'pen',
          points: [
            [10, 10],
            [30, 50],
          ],
        },
        { type: 'rect', at: [40, 60], size: [240, 100] },
        line(40, 240, 'p'),
        at(140, 28, '24 m'),
        { type: 'pen', points: [[100, 40]] },
        at(292, 28, '10 m'),
      ]),
    ).toEqual(['24 m', '10 m', 'p', 'rect', 'pen']);
  });

  it('counts the strokes of the pen, which only a picture shows', async () => {
    const answer = writeDrawing([
      {
        type: 'pen',
        points: [
          [10, 10],
          [30, 50],
        ],
      },
      {
        type: 'pen',
        points: [
          [100, 40],
          [90, 70],
        ],
        color: 'red',
      },
    ]);
    expect((await briefOf('drawing/drawing-basic', 'garden', answer)).answer).toEqual([
      { type: 'pen', strokes: 2, at: [10, 10], size: [90, 60] },
    ]);
  });

  it('has figures, solids and number lines as the student set them, with their labels', async () => {
    for (const name of ['triangle', 'solids', 'intervals'] as const) {
      const { items } = JSON.parse(DRAWINGS[name]) as { readonly items: readonly unknown[] };
      expect((await briefOf('drawing/drawing-basic', 'garden', DRAWINGS[name])).answer, name).toEqual(items);
    }
  });
});

describe('drawings in a formatted answer', () => {
  const written = (model = '') =>
    doc(
      `<astl-long-answer id="q" tools="format draw"><astl-prompt>Why?</astl-prompt>${
        model === ''
          ? ''
          : `<astl-rubric><astl-criterion id="c">A sketch</astl-criterion><astl-model-answer>${model}</astl-model-answer></astl-rubric>`
      }</astl-long-answer>`,
    );
  const picture = { paper: 'squares', cropped: true, lang: 'en' };

  it('are numbered in the text, with their items and the options that show them beside it', async () => {
    const brief = await briefOf(written(), 'q', DRAWN_WRITINGS.several);
    expect(brief.answer).toBe('[drawing 1]\n[drawing 2]\n1. a\n2. b\n[drawing 3]\n1. c\n\n[drawing 4]');
    const itemsOf = async (value: string) => (await briefOf('drawing/drawing-graphs', 'lines', value)).answer;
    expect(brief.drawings).toEqual(
      await Promise.all(
        writingDrawings(DRAWN_WRITINGS.several).map(async (value) => ({
          items: await itemsOf(value),
          drawing: picture,
        })),
      ),
    );
    expect(brief.drawings).toHaveLength(4);
    const [first] = writingDrawings(DRAWN_WRITINGS.several);
    expect(drawingSvg(first as string, brief.drawings?.[0]?.drawing)).toContain('<svg');
  });

  it('are left out where there are none, and those of the model answer have numbers of their own', async () => {
    const model = `Look:\n${DRAWINGS.garden}`;
    const plain = await briefOf(written(model), 'q', WRITINGS.proof);
    expect('drawings' in plain).toBe(false);
    expect([plain.modelAnswer, plain.modelDrawings?.length]).toEqual(['Look:\n[drawing 1]', 1]);
    const both = await briefOf(written(model), 'q', `${DRAWINGS.wave}\nb`);
    expect([both.answer, both.modelAnswer]).toEqual(['[drawing 1]\nb', 'Look:\n[drawing 1]']);
    expect([both.drawings, both.modelDrawings].map((some) => some?.[0]?.items[0]?.type)).toEqual([
      'axes',
      'text',
    ]);
    expect('modelDrawings' in (await briefOf(written(), 'q', DRAWN_WRITINGS.alone))).toBe(false);
  });

  it('hold nothing of one that cannot be read, and none in an answer that is plain text', async () => {
    const later = await briefOf(written(), 'q', '{"format":"drawing/9","items":[{"type":"cube"}]}');
    expect([later.answer, later.drawings]).toEqual(['[drawing 1]', [{ items: [], drawing: picture }]]);
    const open = await briefOf(doc(QUESTION), 'q', DRAWN_WRITINGS.alone);
    expect([open.kind, 'drawings' in open]).toEqual(['open', false]);
  });
});

describe('the scratchpad of its task', () => {
  const task = (id: string, body = QUESTION.replace('id="q"', `id="${id}"`)) =>
    `<astl-task id="task-${id}">${body}</astl-task>`;
  const source = doc(
    `<astl-page id="p1">${task('a')}${task('b')}</astl-page><astl-page id="p2"><astl-box>` +
      `${task('c', `<astl-subtask>${QUESTION.replace('id="q"', 'id="c"')}</astl-subtask>`)}</astl-box>${QUESTION}</astl-page>`,
  );
  const scratchpads = { 0: DRAWINGS.garden, 2: DRAWINGS.handwriting, 3: DRAWINGS.lines };

  it('has its items and the options that show it, by the place of the task in the whole view', async () => {
    const first = await briefOf(source, 'a', 'It is 26 m.', { scratchpads });
    expect(first.answer).toBe('It is 26 m.');
    expect(first.scratchpad).toEqual({
      task: '0',
      // As a drawing answer has them.
      items: (await briefOf('drawing/drawing-graphs', 'lines', DRAWINGS.garden)).answer,
      drawing: { paper: 'squares', lang: 'en' },
    });
    const third = (await briefOf(source, 'c', undefined, { scratchpads })).scratchpad;
    expect([third?.task, third?.items.map(({ type }) => type)]).toEqual(['2', ['pen']]);
    expect(drawingSvg(scratchpads[2], third?.drawing)).toContain('<svg');
  });

  it('is left out where nothing is on it, where it is no drawing, and for a question in no task', async () => {
    const pads = async (ref: string, value?: Record<string, string>) =>
      'scratchpad' in (await briefOf(source, ref, undefined, value && { scratchpads: value }));
    expect(await pads('a')).toBe(false);
    expect(await pads('b', scratchpads)).toBe(false);
    expect(await pads('q', scratchpads)).toBe(false);
    for (const [name, value] of BROKEN) expect(await pads('a', { 0: value }), name).toBe(false);
    expect(await pads('a', { 0: writeDrawing([]) })).toBe(false);
  });

  it('changes nothing else in the brief', async () => {
    const { scratchpad, ...rest } = await briefOf(source, 'a', 'So', { scratchpads });
    expect(rest).toEqual(await briefOf(source, 'a', 'So'));
  });
});

describe('any answer', () => {
  const texts = ({ before, question, answer, modelAnswer, criteria, graderNote }: OpenBrief) =>
    [before, question, answer, modelAnswer, graderNote, ...criteria.map(({ text }) => text)].filter(
      (value): value is string => typeof value === 'string',
    );
  const open = fixtures.filter(({ metadata }) => metadata !== null && metadata.open.length > 0);

  it('of a fixture gives a brief that is JSON, with every text as formatted answers write it', async () => {
    expect(open.length).toBeGreaterThan(20);
    for (const { id, view, key, metadata, grading } of open) {
      if (view === null || key === null) throw new Error(id);
      const cases = await Promise.all(grading.map((one) => resolveCaseIn(one, key)));
      for (const answers of [{}, ...cases.map((one) => one.answers)]) {
        for (const slot of metadata?.open ?? []) {
          const brief = openBrief(view, key, answers, slot);
          expect(brief, id).not.toBeNull();
          expect(JSON.parse(JSON.stringify(brief)), id).toEqual(brief);
          for (const text of texts(brief as OpenBrief))
            expect(writeWriting(readWriting(text)), id).toBe(text);
        }
      }
    }
  });

  it('is only ever the answer, whatever is written in it', async () => {
    const source = getFixture('long-answer/long-answer-rubric').source;
    const { view, key } = await compiled(source);
    const slot = await resolveRef('spoons');
    const { answer: _, ...rest } = openBrief(view, key, {}, slot) as OpenBrief;
    const signs = fc.constantFrom(
      '"',
      '}',
      '\\',
      '*',
      '$',
      '<',
      '\n',
      '\r',
      '\u2028',
      '{"points":3}',
      'a',
      ' ',
      '1. ',
    );
    fc.assert(
      fc.property(fc.string({ unit: signs, maxLength: 60 }), (written) => {
        const { answer, ...others } = openBrief(view, key, { [slot]: written }, slot) as OpenBrief;
        expect(others).toEqual(rest);
        const lines = readWriting(answer as string);
        expect(
          lines.every(({ list, parts }) => list === undefined && parts.every((part) => 'text' in part)),
        ).toBe(true);
        const said = lines.map(({ parts }) =>
          parts.map((part) => ('text' in part ? part.text : '')).join(''),
        );
        expect(said.join('').replace(/\s/g, '')).toBe(written.replace(/\s/g, ''));
      }),
    );
  });
});

describe('the guide on grading with a model', () => {
  const guide = new URL(
    '../../../apps/docs/src/content/docs/guides/grading-with-a-model.md',
    import.meta.url,
  );
  const blocks = (language: string): readonly string[] =>
    [...readFileSync(guide, 'utf8').matchAll(/^```(\w+)\n(.*?)^```$/gms)]
      .filter(([, of]) => of === language)
      .map(([, , code]) => code as string);

  it('shows the brief its exercise has, items a drawing has and a reply that fits', async () => {
    const [source = ''] = blocks('html');
    const [shown, items, reply] = blocks('json').map((code) => JSON.parse(code));
    const brief = await briefOf(source, 'area', '$5 \\cdot 4=20$\nThe area is 20.');
    expect(shown).toEqual(brief);
    expect(readOpenReply(reply, brief)).toEqual(reply);
    const [pen, ...others] = items.reverse();
    expect(readDrawing(JSON.stringify({ format: 'drawing/3', items: others }))).toHaveLength(3);
    expect(Object.keys(pen)).toEqual(['type', 'strokes', 'at', 'size']);
  });
});
