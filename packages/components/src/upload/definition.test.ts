import { type AnswerKey, compareCatalogs, MAX_OPEN_ANSWER_LENGTH } from '@astl/core';
import { leakProbe } from '@astl/engine';
import { describe, expect, it } from 'vitest';
import { conformanceEngine } from '../testing/fixtures.js';
import { uploadManifest } from './manifest.js';
import { uploadMenuMessages } from './menu-messages.js';
import { uploadMessages } from './messages.js';

const engine = conformanceEngine();
const doc = (body: string, lang = 'en') => `<astl-doc lang="${lang}">${body}</astl-doc>`;
const upload = (attrs = '', prompt = 'Press a leaf and take a photo of it.') =>
  `<astl-upload id="leaf"${attrs}><astl-prompt>${prompt}</astl-prompt></astl-upload>`;
const found = (body: string) =>
  engine.validate(doc(body)).issues.map((i) => ({ code: i.code, severity: i.severity, path: i.at.path }));

async function compile(body: string, lang = 'en') {
  const result = await engine.compile(doc(body, lang));
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
}

describe('upload validation', () => {
  it.each([
    ['a blank question', upload('', '  ')],
    ['a question of only empty formatting', upload('', '<strong> </strong>')],
    [
      'a question of only a decorative picture',
      upload('', '<img src="https://assets.example.org/leaf.svg" alt="" width="40" height="40">'),
    ],
  ])('reports %s: buttons alone never say what to attach', (_name, body) => {
    expect(found(body)).toEqual([
      {
        code: 'UPLOAD_PROMPT_MISSING',
        severity: 'error',
        path: 'astl-doc > astl-upload#leaf > astl-prompt[1]',
      },
    ]);
  });

  it('reports a missing question on the element, and takes one that is a described picture', () => {
    expect(found('<astl-upload id="leaf"></astl-upload>')).toEqual([
      { code: 'UPLOAD_PROMPT_MISSING', severity: 'error', path: 'astl-doc > astl-upload#leaf' },
    ]);
    const picture =
      '<img src="https://assets.example.org/leaf.svg" alt="A pressed leaf" width="40" height="40">';
    expect(found(upload('', picture))).toEqual([]);
  });

  it('leaves manifest rules to the engine: kinds, limits, the one question, no scoring', () => {
    const codes = (body: string) => found(body).map((i) => `${i.code} ${i.severity}`);
    for (const attrs of [
      ' accept=""',
      ' accept="audio"',
      ' max="0"',
      ' max="101"',
      ' max="1.5"',
      ' max="10MB"',
    ])
      expect(codes(upload(attrs)), attrs).toEqual(['ATTRIBUTE_INVALID error']);
    for (const attrs of [' accept="pdf"', ' accept="pdf image"', ' max="1"', ' max="100"'])
      expect(codes(upload(attrs)), attrs).toEqual([]);
    expect(
      codes('<astl-upload id="leaf"><astl-prompt>A</astl-prompt><astl-prompt>B</astl-prompt></astl-upload>'),
    ).toEqual(['CHILD_COUNT error']);
    expect(codes(upload(' scoring="all-correct" points="2"'))).toEqual([
      'ATTRIBUTE_REMOVED warning',
      'ATTRIBUTE_REMOVED warning',
    ]);
  });
});

describe('upload slots', () => {
  it('gives one slot, the element id: in the key and the metadata, in no group, worth nothing', async () => {
    const result = await compile(upload(' accept="image"'));
    const [id, ...rest] = Object.keys(result.key.slots);
    expect(rest).toEqual([]);
    expect(result.key.slots[id as string]).toEqual({
      kind: 'file',
      group: id,
      page: result.key.pages[0],
      key: {},
    });
    expect(result.key.groups).toEqual([]);
    expect(result.metadata).toMatchObject({ slots: 1, open: [id], groups: 0, maxScore: 0 });
  });

  it('is never graded: any address scores nothing, and the solution has nothing for it', async () => {
    const { key } = await compile(upload());
    const id = Object.keys(key.slots)[0] as string;
    for (const value of [
      '',
      'files/7',
      'https://files.example.org/a.jpg',
      'x'.repeat(MAX_OPEN_ANSWER_LENGTH + 1),
    ]) {
      const { score, max, correct, slots, counts } = engine.grade(key, { [id]: value });
      expect([score, max, correct, slots, counts.total]).toEqual([0, 0, false, {}, 0]);
    }
    expect(engine.solution(key)).toEqual({});
  });

  it('is never in a scoring group: a key whose group names the slot is refused', async () => {
    const { key } = await compile(upload());
    const id = Object.keys(key.slots)[0] as string;
    const page = key.pages[0] as string;
    const tampered: AnswerKey = {
      ...key,
      groups: [{ id, rule: 'all-correct', points: 1, slots: [id], page }],
    };
    expect(() => engine.grade(tampered, { [id]: 'files/7' })).toThrow(TypeError);
  });
});

describe('upload view', () => {
  it('keeps every attribute and the question as written, with an opaque id and nothing that leaks', async () => {
    const body = upload(' accept="image" max="3" lang="pl"', 'Zasusz <em>liść</em> i zrób mu zdjęcie.');
    const result = await compile(body, 'pl');
    expect(result.view).toMatch(
      /<astl-upload id="k[a-z2-7]{16}" v="1" accept="image" max="3" lang="pl"><astl-prompt>Zasusz <em>liść<\/em> i zrób mu zdjęcie\.<\/astl-prompt><\/astl-upload>/,
    );
    expect(leakProbe(doc(body, 'pl'), result.view, engine.manifests)).toEqual([]);
  });

  it('leaves out what has to be done by hand in a rubric: the model answer and the criteria are key data', async () => {
    const rubric =
      '<astl-rubric points="1"><astl-model-answer>A whole leaf, flat and dry.</astl-model-answer></astl-rubric>';
    const body = `<astl-upload id="leaf"><astl-prompt>Press a leaf.</astl-prompt>${rubric}</astl-upload>`;
    const result = await compile(body);
    expect(result.view).not.toContain('flat and dry');
    expect(Object.values(result.key.rubrics ?? {})).toMatchObject([
      { modelAnswer: 'A whole leaf, flat and dry.' },
    ]);
  });
});

describe('upload messages', () => {
  it('are complete in English and Polish', () => {
    for (const [en, pl] of [uploadMessages, uploadMenuMessages]) {
      if (en === undefined || pl === undefined) throw new Error('missing catalog');
      expect(compareCatalogs(en, pl)).toEqual([]);
    }
    for (const { messages } of uploadMessages)
      for (const code of uploadManifest.issues) expect(messages[code], code).toBeDefined();
  });

  it('render issues in the UI locale', () => {
    const [issue] = engine.validate(doc('<astl-upload id="leaf"></astl-upload>')).issues;
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'en')).toBe(
      'Photo or file leaf has no question: without it the student does not know what to attach.',
    );
    expect(engine.describe(issue, 'pl')).toBe(
      '„Zdjęcie albo plik” leaf nie ma polecenia: uczeń nie wie, co ma dołączyć.',
    );
  });
});
