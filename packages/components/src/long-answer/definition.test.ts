import { type AnswerKey, compareCatalogs, MAX_OPEN_ANSWER_LENGTH } from '@astl/core';
import { leakProbe } from '@astl/engine';
import { describe, expect, it } from 'vitest';
import { conformanceEngine } from '../testing/fixtures.js';
import { longAnswerManifest } from './manifest.js';
import { longAnswerMessages } from './messages.js';

const engine = conformanceEngine();
const PICTURE = 'https://assets.example.org/lamp.svg';
const doc = (body: string, lang = 'en') => `<astl-doc lang="${lang}">${body}</astl-doc>`;
const answer = (attrs = '', prompt = 'Why?') =>
  `<astl-long-answer id="la"${attrs}><astl-prompt>${prompt}</astl-prompt></astl-long-answer>`;
const found = (body: string) =>
  engine.validate(doc(body)).issues.map((i) => ({ code: i.code, severity: i.severity, path: i.at.path }));

async function compile(body: string, lang = 'en') {
  const result = await engine.compile(doc(body, lang));
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
}

describe('long answer validation', () => {
  it.each([
    ['a blank prompt', answer('', '  ')],
    [
      'a prompt with only a decorative picture',
      answer('', `<img src="${PICTURE}" alt="" width="40" height="40">`),
    ],
    ['a prompt with only empty formatting', answer('', '<strong> </strong>')],
  ])('reports %s: the box needs the prompt as its label', (_name, body) => {
    expect(found(body)).toEqual([
      {
        code: 'LONG_ANSWER_PROMPT_MISSING',
        severity: 'error',
        path: 'astl-doc > astl-long-answer#la > astl-prompt[1]',
      },
    ]);
  });

  it('reports a missing prompt on the element (the prompt spec is the one every type shares: optional)', () => {
    expect(found('<astl-long-answer id="la"></astl-long-answer>')).toEqual([
      { code: 'LONG_ANSWER_PROMPT_MISSING', severity: 'error', path: 'astl-doc > astl-long-answer#la' },
    ]);
  });

  it('takes a prompt that is only a described picture', () => {
    expect(found(answer('', `<img src="${PICTURE}" alt="A lighthouse at night">`))).toEqual([]);
  });

  it('reports a minimum above the maximum, and takes them equal', () => {
    const [issue] = engine.validate(doc(answer(' minlength="300" maxlength="200"'))).issues;
    expect([issue?.code, issue?.severity, issue?.params]).toEqual([
      'LONG_ANSWER_LIMITS',
      'error',
      { id: 'la', min: 300, max: 200 },
    ]);
    expect(found(answer(' minlength="200" maxlength="200"'))).toEqual([]);
    expect(found(answer(' minlength="2000"'))).toEqual([]);
    expect(found(answer(' maxlength="1"'))).toEqual([]);
  });

  it('warns of what a formatted answer has no use for, and of nothing else', () => {
    const tools = ' tools="format formula"';
    expect(found(answer(`${tools} rows="8" minwords="60" placeholder="I think"`))).toEqual([]);
    expect(found(answer(`${tools} paper="lines" lines="6" minlength="10" maxlength="300"`))).toEqual(
      Array.from({ length: 3 }, () => ({
        code: 'LONG_ANSWER_PLAIN_ONLY',
        severity: 'warning',
        path: 'astl-doc > astl-long-answer#la',
      })),
    );
    expect(found(answer(' paper="lines" lines="6" minlength="10" maxlength="300"'))).toEqual([]);
  });

  it('warns of more words than a plain answer has room for', () => {
    const codes = (attrs: string) => found(answer(attrs)).map((i) => `${i.code} ${i.severity}`);
    expect(codes(' minwords="50" maxlength="300"')).toEqual([]);
    expect(codes(' minwords="51" maxlength="300"')).toEqual(['LONG_ANSWER_WORDS warning']);
    expect(codes(' minwords="333"')).toEqual([]);
    expect(codes(' minwords="334"')).toEqual(['LONG_ANSWER_WORDS warning']);
    // A formatted one has room for all of them.
    expect(codes(' minwords="2000" tools="format"')).toEqual([]);
  });

  it('leaves manifest rules to the engine: bounds, the one prompt, no scoring', () => {
    const codes = (body: string) => found(body).map((i) => `${i.code} ${i.severity}`);
    for (const attrs of [
      ' rows="0"',
      ' rows="21"',
      ' minlength="2001"',
      ' maxlength="0"',
      ' maxlength="2001"',
      ' minwords="0"',
      ' minwords="2001"',
      ' tools="table"',
      ' tools=""',
    ]) {
      expect(codes(answer(attrs)), attrs).toEqual(['ATTRIBUTE_INVALID error']);
    }
    expect(codes(answer(' rows="1"'))).toEqual([]);
    expect(codes(answer(' rows="20"'))).toEqual([]);
    expect(
      codes(
        '<astl-long-answer id="la"><astl-prompt>A</astl-prompt><astl-prompt>B</astl-prompt></astl-long-answer>',
      ),
    ).toEqual(['CHILD_COUNT error']);
    // Ungraded: scoring and points are not its attributes.
    expect(codes(answer(' scoring="all" points="2"'))).toEqual([
      'ATTRIBUTE_REMOVED warning',
      'ATTRIBUTE_REMOVED warning',
    ]);
  });
});

describe('long answer slots', () => {
  it('gives one open slot, the element id: in the key and the metadata, in no group, worth nothing', async () => {
    const result = await compile(`<p>Name a bird.</p>${answer(' rows="3"')}`);
    const [id, ...rest] = Object.keys(result.key.slots);
    expect(rest).toEqual([]);
    expect(result.key.slots[id as string]).toEqual({
      kind: 'open',
      group: id,
      page: result.key.pages[0],
      key: {},
    });
    expect(result.key.groups).toEqual([]);
    expect(result.metadata).toMatchObject({ slots: 1, open: [id], groups: 0, maxScore: 0 });
    expect(result.view).toContain(`<astl-long-answer id="${id}" v="1" rows="3">`);
  });

  it.each([
    ['', 'open'],
    [' tools="format"', 'writing'],
    [' tools="formula"', 'writing'],
    [' tools="formula format"', 'writing'],
    [' tools="draw"', 'writing'],
  ])('with%s has a slot of the kind that holds it: %s', async (attrs, kind) => {
    const { key } = await compile(answer(attrs));
    expect(Object.values(key.slots).map((slot) => slot.kind)).toEqual([kind]);
  });

  it('is never graded: any answer scores nothing, and the solution has nothing for it', async () => {
    const { key } = await compile(answer());
    const id = Object.keys(key.slots)[0] as string;
    for (const value of [
      'Because.',
      'x'.repeat(MAX_OPEN_ANSWER_LENGTH),
      'x'.repeat(MAX_OPEN_ANSWER_LENGTH + 1),
    ]) {
      const result = engine.grade(key, { [id]: value });
      expect([result.score, result.max, result.correct, result.slots, result.counts.total]).toEqual([
        0,
        0,
        false,
        {},
        0,
      ]);
    }
    expect(engine.solution(key)).toEqual({});
  });

  it('is never in a scoring group: a key whose group names the open slot is refused', async () => {
    const { key } = await compile(answer());
    const id = Object.keys(key.slots)[0] as string;
    const page = key.pages[0] as string;
    const tampered: AnswerKey = {
      ...key,
      groups: [{ id, rule: 'all-correct', points: 1, slots: [id], page }],
    };
    expect(() => engine.grade(tampered, { [id]: 'Because.' })).toThrow(TypeError);
    expect(() => engine.solution(tampered)).toThrow(TypeError);
  });
});

describe('long answer examples', () => {
  it('store nothing: no open slot, the example written in the view', async () => {
    const result = await compile(answer(' example="I would grow beans."'));
    expect(Object.keys(result.key.slots)).toEqual([]);
    expect(result.metadata.open).toEqual([]);
    expect(result.view).toContain('example="I would grow beans."');
  });
});

describe('long answer view', () => {
  it('keeps every attribute and the prompt as written, with an opaque id and nothing that leaks', async () => {
    const body = answer(
      ' rows="8" minlength="80" maxlength="600" placeholder="I think" lang="pl"',
      'Dlaczego <strong>rzeki</strong> są ważne? <span lang="en">Rivers</span>',
    );
    const result = await compile(body, 'pl');
    expect(result.view).toMatch(
      /<astl-long-answer id="k[a-z2-7]{16}" v="1" rows="8" minlength="80" maxlength="600" placeholder="I think" lang="pl"><astl-prompt>Dlaczego <strong>rzeki<\/strong> są ważne\? <span lang="en">Rivers<\/span><\/astl-prompt><\/astl-long-answer>/,
    );
    expect(leakProbe(doc(body, 'pl'), result.view, engine.manifests)).toEqual([]);
  });
});

describe('long answer messages', () => {
  const [en, pl] = longAnswerMessages;

  it('are complete in English and Polish', () => {
    if (en === undefined || pl === undefined) throw new Error('missing catalog');
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of longAnswerManifest.issues) {
      expect(en.messages[code], code).toBeDefined();
      expect(pl.messages[code], code).toBeDefined();
    }
  });

  it('render issues in the UI locale', () => {
    const [issue] = engine.validate(doc(answer(' minlength="300" maxlength="200"'))).issues;
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'en')).toBe(
      'Long answer la asks for at least 300 characters but takes at most 200.',
    );
    expect(engine.describe(issue, 'pl')).toBe(
      'Długa odpowiedź la wymaga co najmniej 300 znaków, a przyjmuje najwyżej 200.',
    );
    const said = (attrs: string) =>
      engine
        .validate(doc(answer(attrs)))
        .issues.map((one) => [engine.describe(one, 'en'), engine.describe(one, 'pl')]);
    expect([...said(' tools="format" paper="lines"'), ...said(' minwords="80" maxlength="300"')]).toEqual([
      [
        'Long answer la: “paper” is for plain text and does nothing beside “tools”.',
        'Długa odpowiedź la: „paper” działa tylko w zwykłym tekście, obok „tools” nic nie robi.',
      ],
      [
        'Long answer la asks for at least 80 words but takes at most 300 characters, which may be too few.',
        'Długa odpowiedź la wymaga co najmniej 80 słów, a przyjmuje najwyżej 300 znaków, więc może zabraknąć miejsca.',
      ],
    ]);
  });
});
