import { compareCatalogs } from '@astrolabe/core';
import { describe, expect, it } from 'vitest';
import { conformanceEngine } from '../testing/fixtures.js';
import { choiceManifest } from './manifest.js';
import { choiceMessages } from './messages.js';

const engine = conformanceEngine();
const option = (id: string, text: string, correct = false) =>
  `<astl-option id="${id}"${correct ? ' correct' : ''}>${text}</astl-option>`;
const choice = (attrs: string, body: string) =>
  `<astl-doc lang="en"><astl-choice id="q1"${attrs}>${body}</astl-choice></astl-doc>`;
const found = (attrs: string, body: string) =>
  engine
    .validate(choice(attrs, body))
    .issues.map((i) => ({ code: i.code, severity: i.severity, tag: i.at.tag, params: i.params }));

async function compile(attrs: string, body: string, salt = 's') {
  const result = await engine.compile(choice(attrs, body), { salt });
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  const optionIds = [...result.view.matchAll(/<astl-option id="(k[a-z2-7]{16})">([^<]*)/g)].map((m) => ({
    id: m[1] ?? '',
    text: m[2] ?? '',
  }));
  return { ...result, optionIds };
}

describe('choice validation', () => {
  it.each([
    [
      'no correct option',
      '',
      option('a', 'A') + option('b', 'B'),
      'CHOICE_CORRECT_MISSING',
      'error',
      'astl-choice',
      {},
    ],
    [
      'no correct option in a multiple choice',
      ' multiple',
      option('a', 'A') + option('b', 'B'),
      'CHOICE_CORRECT_MISSING',
      'error',
      'astl-choice',
      {},
    ],
    [
      'two correct options in a single choice',
      '',
      option('a', 'A', true) + option('b', 'B', true) + option('c', 'C'),
      'CHOICE_SINGLE_MANY_CORRECT',
      'error',
      'astl-choice',
      { count: 2 },
    ],
    [
      'every option correct in a multiple choice',
      ' multiple',
      option('a', 'A', true) + option('b', 'B', true),
      'CHOICE_ALL_CORRECT',
      'warning',
      'astl-choice',
      {},
    ],
    [
      'an empty option',
      '',
      option('a', 'A', true) + option('b', '<b> </b>'),
      'CHOICE_OPTION_EMPTY',
      'error',
      'astl-option',
      { option: 'b' },
    ],
    [
      'two options with the same text',
      '',
      option('a', 'Otter', true) + option('b', ' otter. '),
      'CHOICE_OPTION_DUPLICATE',
      'warning',
      'astl-option',
      { text: 'otter.' },
    ],
    [
      'an empty prompt',
      '',
      `<astl-prompt> </astl-prompt>${option('a', 'A', true)}${option('b', 'B')}`,
      'CHOICE_PROMPT_EMPTY',
      'warning',
      'astl-prompt',
      {},
    ],
  ])('reports %s', (_name, attrs, body, code, severity, tag, params) => {
    expect(found(attrs, body)).toEqual([{ code, severity, tag, params: { id: 'q1', ...params } }]);
  });

  it('leaves manifest rules to the engine', () => {
    const codes = (attrs: string, body: string) => found(attrs, body).map((i) => i.code);
    expect(codes('', option('a', 'A', true))).toEqual(['CHILD_COUNT']);
    const thirteen = Array.from({ length: 13 }, (_, i) => option(`o${i}`, `O${i}`, i === 0)).join('');
    expect(codes('', thirteen)).toEqual(['CHILD_COUNT']);
    expect(
      codes(
        '',
        `<astl-prompt>P</astl-prompt><astl-prompt>Q</astl-prompt>${option('a', 'A', true)}${option('b', 'B')}`,
      ),
    ).toEqual(['CHILD_COUNT']);
    expect(
      codes('', '<astl-option id="a" correct="false">A</astl-option><astl-option id="b">B</astl-option>'),
    ).toEqual(['ATTRIBUTE_INVALID']);
    expect(codes(' scoring="half"', option('a', 'A', true) + option('b', 'B'))).toEqual([
      'SCORING_MODE_INVALID',
    ]);
    expect(codes('', option('a', 'A', true) + option('a', 'B'))).toEqual(['ID_DUPLICATE']);
  });
});

describe('choice pictures in options', () => {
  const picture = (alt: string) => `<img src="https://assets.example.org/cat.svg" alt="${alt}">`;
  const codes = (body: string) => found('', body).map((i) => i.code);

  it('counts a picture with alt text as an option, named by its alt text', () => {
    expect(codes(option('a', picture('Kot'), true) + option('b', `${picture('')} Pies`))).toEqual([]);
  });

  it('needs alt text on a picture that is the whole option', () => {
    expect(found('', option('a', picture(''), true) + option('b', 'Pies'))).toEqual([
      {
        code: 'CHOICE_OPTION_ALT_EMPTY',
        severity: 'error',
        tag: 'astl-option',
        params: { id: 'q1', option: 'a' },
      },
    ]);
    // Text-free content without a picture is still just empty.
    expect(codes(option('a', '<em> </em>', true) + option('b', 'Pies'))).toEqual(['CHOICE_OPTION_EMPTY']);
  });

  it('compares options as students perceive them: two pictures with the same alt look alike', () => {
    expect(codes(option('a', picture('Kot'), true) + option('b', ` kot `))).toEqual([
      'CHOICE_OPTION_DUPLICATE',
    ]);
  });

  it('describes the alt issue in English and Polish', () => {
    const issue = engine.validate(choice('', option('a', picture(''), true) + option('b', 'B'))).issues[0];
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'en')).toBe(
      'Question q1: option a shows only a picture, and its alt text is empty. Describe the picture in its alt text, so every student can tell the options apart.',
    );
    expect(engine.describe(issue, 'pl')).toBe(
      'Pytanie q1: odpowiedź a to sam obrazek z pustym tekstem alternatywnym. Opisz obrazek w tekście alternatywnym, żeby każdy uczeń odróżnił odpowiedzi.',
    );
  });
});

describe('choice slots and view', () => {
  it('grades a single choice with one choice slot keyed by the opaque option id', async () => {
    const result = await compile(
      ' points="2"',
      `<astl-prompt>Pick <em>one</em></astl-prompt>${option('a', 'A')}${option('b', 'B', true)}`,
    );
    const slots = Object.values(result.key.slots);
    expect(slots).toHaveLength(1);
    expect(slots[0]).toMatchObject({ kind: 'choice', key: { correct: result.optionIds[1]?.id } });
    expect(result.key.groups[0]).toMatchObject({ rule: 'all-correct', points: 2 });
    expect(result.view).toContain('<astl-prompt>Pick <em>one</em></astl-prompt>');
    expect(result.view).not.toMatch(/correct|points/);
  });

  it('grades a multiple choice with one flag per option, keyed by the option ids', async () => {
    const result = await compile(
      ' multiple scoring="per-option"',
      option('a', 'A', true) + option('b', 'B') + option('c', 'C', true),
    );
    expect(Object.keys(result.key.slots)).toEqual(result.optionIds.map((o) => o.id));
    expect(Object.values(result.key.slots).map((s) => [s.kind, s.key.correct])).toEqual([
      ['flag', true],
      ['flag', false],
      ['flag', true],
    ]);
    expect(result.key.groups[0]?.rule).toBe('proportional');
    expect(result.view).toMatch(/<astl-choice id="k[a-z2-7]{16}" v="1" multiple>/);
  });

  it('shuffles options at compile time, keyed by the salt, and keeps flags in view order', async () => {
    const body = ['Ann', 'Bob', 'Cid', 'Dan', 'Eve', 'Fay']
      .map((t, i) => option(`o${i}`, t, i % 2 === 0))
      .join('');
    const orders = new Set<string>();
    for (const salt of ['a', 'b', 'c', 'd']) {
      const result = await compile(' multiple shuffle', body, salt);
      const texts = result.optionIds.map((o) => o.text);
      expect([...texts].sort()).toEqual(['Ann', 'Bob', 'Cid', 'Dan', 'Eve', 'Fay']);
      orders.add(texts.join());
      expect(Object.keys(result.key.slots)).toEqual(result.optionIds.map((o) => o.id));
      const correct = Object.values(result.key.slots).map((s) => s.key.correct);
      expect(correct).toEqual(texts.map((t) => ['Ann', 'Cid', 'Eve'].includes(t)));
      const again = await compile(' multiple shuffle', body, salt);
      expect(again.view).toBe(result.view);
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it('keeps the source order without shuffle', async () => {
    const result = await compile('', option('z', 'Zed', true) + option('a', 'Ann'));
    expect(result.optionIds.map((o) => o.text)).toEqual(['Zed', 'Ann']);
  });
});

describe('choice messages', () => {
  const [en, pl] = choiceMessages;

  it('are complete in English and Polish', () => {
    if (en === undefined || pl === undefined) throw new Error('missing catalog');
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of choiceManifest.issues) {
      expect(en.messages[code], code).toBeDefined();
      expect(pl.messages[code], code).toBeDefined();
    }
  });

  it('render issues in the UI locale', () => {
    const [issue] = engine.validate(choice('', option('a', 'A', true) + option('b', 'B', true))).issues;
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'pl')).toBe(
      'Pytanie q1 przyjmuje jedną odpowiedź, a poprawnych jest 2. Zaznacz jedną albo pozwól na kilka odpowiedzi.',
    );
  });
});
