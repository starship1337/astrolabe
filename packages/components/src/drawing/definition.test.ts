import { type AnswerKey, compareCatalogs, MAX_DRAWING_LENGTH } from '@astl/core';
import { leakProbe } from '@astl/engine';
import { describe, expect, it } from 'vitest';
import { BROKEN, DRAWINGS } from '../../../core/src/testing/drawings.js';
import { conformanceEngine } from '../testing/fixtures.js';
import { drawingManifest } from './manifest.js';
import { drawingMenuMessages } from './menu-messages.js';
import { drawingMessages } from './messages.js';

const engine = conformanceEngine();
const PICTURE = 'https://assets.example.org/map.svg';
const doc = (body: string, lang = 'en') => `<astl-doc lang="${lang}">${body}</astl-doc>`;
const board = (attrs = '', prompt = 'Draw a plan of your room.') =>
  `<astl-drawing id="plan"${attrs}><astl-prompt>${prompt}</astl-prompt></astl-drawing>`;
const found = (body: string) =>
  engine.validate(doc(body)).issues.map((i) => ({ code: i.code, severity: i.severity, path: i.at.path }));

async function compile(body: string, lang = 'en') {
  const result = await engine.compile(doc(body, lang));
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
}

describe('drawing validation', () => {
  it.each([
    ['a blank question', board('', '  ')],
    [
      'a question of only a decorative picture',
      board('', `<img src="${PICTURE}" alt="" width="40" height="40">`),
    ],
    ['a question of only empty formatting', board('', '<strong> </strong>')],
  ])('reports %s: the board takes its name from it', (_name, body) => {
    expect(found(body)).toEqual([
      {
        code: 'DRAWING_PROMPT_MISSING',
        severity: 'error',
        path: 'astl-doc > astl-drawing#plan > astl-prompt[1]',
      },
    ]);
  });

  it('reports a missing question on the element', () => {
    expect(found('<astl-drawing id="plan"></astl-drawing>')).toEqual([
      { code: 'DRAWING_PROMPT_MISSING', severity: 'error', path: 'astl-doc > astl-drawing#plan' },
    ]);
  });

  it('takes a question that is only a described picture', () => {
    expect(found(board('', `<img src="${PICTURE}" alt="A lighthouse at night">`))).toEqual([]);
  });

  it.each([
    ['no alt text', ` src="${PICTURE}"`],
    ['an empty one', ` src="${PICTURE}" alt=""`],
    ['a blank one', ` src="${PICTURE}" alt="  "`],
  ])('reports a picture under the drawing with %s: what one draws on is no decoration', (_name, attrs) => {
    expect(found(board(attrs))).toEqual([
      { code: 'DRAWING_ALT_MISSING', severity: 'error', path: 'astl-doc > astl-drawing#plan' },
    ]);
  });

  it('takes a described picture, and an alt text left behind by one', () => {
    expect(found(board(` src="${PICTURE}" alt="A map of Europe" width="640" height="480"`))).toEqual([]);
    expect(found(board(' alt="A map of Europe"'))).toEqual([]);
  });

  it('leaves manifest rules to the engine: papers, bounds, tools, the one question, no scoring', () => {
    const codes = (body: string) => found(body).map((i) => `${i.code} ${i.severity}`);
    for (const attrs of [
      ' paper="music"',
      ' rows="5"',
      ' rows="61"',
      ' tools=""',
      ' tools="draw paint"',
      ' width="0"',
    ]) {
      expect(codes(board(attrs)), attrs).toEqual(['ATTRIBUTE_INVALID error']);
    }
    for (const attrs of [' rows="6"', ' rows="60"', ' tools="formula draw"', ' tools="text"']) {
      expect(codes(board(attrs)), attrs).toEqual([]);
    }
    expect(
      codes(
        '<astl-drawing id="plan"><astl-prompt>A</astl-prompt><astl-prompt>B</astl-prompt></astl-drawing>',
      ),
    ).toEqual(['CHILD_COUNT error']);
    // Ungraded: scoring and points are not its attributes.
    expect(codes(board(' scoring="all" points="2"'))).toEqual([
      'ATTRIBUTE_REMOVED warning',
      'ATTRIBUTE_REMOVED warning',
    ]);
  });
});

describe('drawing slots', () => {
  it('gives one slot, the element id: in the key and the metadata, in no group, worth nothing', async () => {
    const result = await compile(`<p>Measure your room first.</p>${board(' rows="30"')}`);
    const [id, ...rest] = Object.keys(result.key.slots);
    expect(rest).toEqual([]);
    expect(result.key.slots[id as string]).toEqual({
      kind: 'drawing',
      group: id,
      page: result.key.pages[0],
      key: {},
    });
    expect(result.key.groups).toEqual([]);
    expect(result.metadata).toMatchObject({ slots: 1, open: [id], groups: 0, maxScore: 0 });
    expect(result.view).toContain(`<astl-drawing id="${id}" v="1" rows="30">`);
  });

  it('is never graded: any answer scores nothing, and the solution has nothing for it', async () => {
    const { key } = await compile(board());
    const id = Object.keys(key.slots)[0] as string;
    const answers = [
      ...Object.values(DRAWINGS),
      ...BROKEN.map(([, value]) => value),
      'x'.repeat(MAX_DRAWING_LENGTH + 1),
    ];
    for (const value of answers) {
      const { score, max, correct, slots, counts } = engine.grade(key, { [id]: value });
      expect([score, max, correct, slots, counts.total]).toEqual([0, 0, false, {}, 0]);
    }
    expect(engine.solution(key)).toEqual({});
  });

  it('is never in a scoring group: a key whose group names the slot is refused', async () => {
    const { key } = await compile(board());
    const id = Object.keys(key.slots)[0] as string;
    const page = key.pages[0] as string;
    const tampered: AnswerKey = {
      ...key,
      groups: [{ id, rule: 'all-correct', points: 1, slots: [id], page }],
    };
    expect(() => engine.grade(tampered, { [id]: DRAWINGS.garden })).toThrow(TypeError);
    expect(() => engine.solution(tampered)).toThrow(TypeError);
  });
});

describe('drawing view', () => {
  it('keeps every attribute and the question as written, with an opaque id and nothing that leaks', async () => {
    const body = board(
      ` paper="dots" rows="12" tools="text draw" src="${PICTURE}" alt="Mapa Polski" width="640" height="480" lang="pl"`,
      'Zaznacz <strong>Wisłę</strong>. <span lang="en">Rivers</span>',
    );
    const result = await compile(body, 'pl');
    expect(result.view).toMatch(
      /<astl-drawing id="k[a-z2-7]{16}" v="1" paper="dots" rows="12" tools="text draw" src="https:\/\/assets\.example\.org\/map\.svg" alt="Mapa Polski" width="640" height="480" lang="pl"><astl-prompt>Zaznacz <strong>Wisłę<\/strong>\. <span lang="en">Rivers<\/span><\/astl-prompt><\/astl-drawing>/,
    );
    expect(leakProbe(doc(body, 'pl'), result.view, engine.manifests)).toEqual([]);
  });

  it('takes no picture whose address the URL policy refuses', () => {
    expect(found(board(' src="javascript:alert(1)" alt="A map"'))).toEqual([
      { code: 'URL_BLOCKED', severity: 'warning', path: 'astl-doc > astl-drawing#plan' },
    ]);
  });
});

describe('drawing messages', () => {
  it('are complete in English and Polish', () => {
    for (const [en, pl] of [drawingMessages, drawingMenuMessages]) {
      if (en === undefined || pl === undefined) throw new Error('missing catalog');
      expect(compareCatalogs(en, pl)).toEqual([]);
    }
    for (const { messages } of drawingMessages)
      for (const code of drawingManifest.issues) expect(messages[code], code).toBeDefined();
  });

  it('render issues in the UI locale', () => {
    const [issue] = engine.validate(doc(board(` src="${PICTURE}"`))).issues;
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'en')).toBe(
      'Drawing board plan: the picture under the drawing has no alt text. Say what it shows, for students who cannot see it.',
    );
    expect(engine.describe(issue, 'pl')).toBe(
      'Tablica plan: obraz pod rysunkiem nie ma tekstu alternatywnego. Napisz, co pokazuje, dla uczniów, którzy go nie widzą.',
    );
  });
});
