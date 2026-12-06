import { checkCatalog, compareCatalogs, isOpaqueId } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { conformanceEngine } from '../testing/fixtures.js';
import { trueFalseManifest } from './manifest.js';
import { trueFalseMessages } from './messages.js';

const engine = conformanceEngine();
const statement = (id: string, answer: string | null, text: string) =>
  `<astl-statement id="${id}"${answer === null ? '' : ` answer="${answer}"`}>${text}</astl-statement>`;
const block = (attrs: string, body: string, lang = 'en') =>
  `<astl-doc lang="${lang}"><astl-true-false id="tf1"${attrs}>${body}</astl-true-false></astl-doc>`;
const found = (attrs: string, body: string) =>
  engine
    .validate(block(attrs, body))
    .issues.map((i) => ({ code: i.code, severity: i.severity, tag: i.at.tag, params: i.params }));
const codes = (attrs: string, body: string) => found(attrs, body).map((i) => i.code);

async function compile(attrs: string, body: string, salt = 's') {
  const result = await engine.compile(block(attrs, body), { salt });
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  const statementIds = [...result.view.matchAll(/<astl-statement id="([^"]*)"/g)].map((m) => m[1] ?? '');
  return { ...result, statementIds };
}

const TWO = statement('s1', 'true', 'Fish swim.') + statement('s2', 'false', 'Cats bark.');

describe('true-false validation', () => {
  it.each([
    [
      'an empty statement',
      statement('s1', 'true', 'A') + statement('s2', 'false', '<em> </em><br>'),
      'TRUE_FALSE_STATEMENT_EMPTY',
      'error',
      { statement: 's2' },
    ],
    [
      'two statements with the same text (case, spaces and edge punctuation aside)',
      statement('s1', 'true', 'Otters  swim.') + statement('s2', 'false', ' otters swim '),
      'TRUE_FALSE_STATEMENT_DUPLICATE',
      'warning',
      { text: 'otters swim' },
    ],
  ])('reports %s', (_name, body, code, severity, params) => {
    expect(found('', body)).toEqual([
      { code, severity, tag: 'astl-statement', params: { id: 'tf1', ...params } },
    ]);
  });

  it('accepts one to twelve statements, a prompt and both scoring modes', () => {
    const twelve = Array.from({ length: 12 }, (_, i) =>
      statement(`s${i}`, i % 2 ? 'true' : 'false', `S${i}`),
    );
    expect(codes('', statement('s1', 'false', 'One.'))).toEqual([]);
    expect(codes(' scoring="per-statement" points="12"', twelve.join(''))).toEqual([]);
    expect(codes(' scoring="all"', `<astl-prompt>True or false?</astl-prompt>${TWO}`)).toEqual([]);
  });

  it('leaves the manifest rules to the engine: counts, required and enum answers, ids, scoring', () => {
    const thirteen = Array.from({ length: 13 }, (_, i) => statement(`s${i}`, 'true', `S${i}`)).join('');
    expect(codes('', '')).toEqual(['CHILD_COUNT']);
    expect(codes('', '<astl-prompt>Only a prompt</astl-prompt>')).toEqual(['CHILD_COUNT']);
    expect(codes('', thirteen)).toEqual(['CHILD_COUNT']);
    expect(codes('', `<astl-prompt>P</astl-prompt><astl-prompt>Q</astl-prompt>${TWO}`)).toEqual([
      'CHILD_COUNT',
    ]);
    expect(codes('', statement('s1', null, 'No answer.'))).toEqual(['ATTRIBUTE_REQUIRED']);
    for (const value of ['', 'yes', 'TRUE', 'true ', '1', 'prawda'])
      expect(codes('', statement('s1', value, 'Bad answer.')), value).toEqual(['ATTRIBUTE_INVALID']);
    expect(codes('', '<astl-statement answer="true">No id.</astl-statement>')).toEqual(['ID_MISSING']);
    expect(codes('', statement('s1', 'true', 'A') + statement('s1', 'false', 'B'))).toEqual(['ID_DUPLICATE']);
    expect(codes(' scoring="per-option"', TWO)).toEqual(['SCORING_MODE_INVALID']);
  });
});

describe('true-false button names', () => {
  const long = 'x'.repeat(41);
  it.each([
    ['one name alone', ' true-label="Yes"', 'TRUE_FALSE_LABEL_ALONE', {}],
    ['the other name alone', ' false-label="No"', 'TRUE_FALSE_LABEL_ALONE', {}],
    ['an empty name', ' true-label=" " false-label="No"', 'TRUE_FALSE_LABEL_EMPTY', {}],
    [
      'a name over 40 characters',
      ` true-label="${long}" false-label="No"`,
      'TRUE_FALSE_LABEL_TOO_LONG',
      { max: 40 },
    ],
    [
      'the same name twice (case and edge punctuation aside)',
      ' true-label="Yes" false-label="yes."',
      'TRUE_FALSE_LABEL_SAME',
      { text: 'Yes' },
    ],
  ])('reports %s', (_name, attrs, code, params) => {
    expect(found(attrs, TWO)).toEqual([
      { code, severity: 'error', tag: 'astl-true-false', params: { id: 'tf1', ...params } },
    ]);
  });

  it('accepts both names, up to 40 characters each, and keeps them in the view', async () => {
    const forty = 'y'.repeat(40);
    expect(codes(` true-label="${forty}" false-label="Nie"`, TWO)).toEqual([]);
    const result = await compile(' true-label="Tak" false-label="Nie"', TWO);
    expect(result.view).toMatch(
      /<astl-true-false id="k[a-z2-7]{16}" v="1" true-label="Tak" false-label="Nie">/,
    );
  });

  it('Given a true-false with labels "Tak" and "Nie", Then grading is unchanged', async () => {
    const plain = await compile('', TWO);
    const named = await compile(' true-label="Tak" false-label="Nie"', TWO);
    expect(named.key.slots).toEqual(plain.key.slots);
    expect(named.key.groups).toEqual(plain.key.groups);
    const [s1, s2] = plain.statementIds as [string, string];
    for (const answers of [
      {},
      { [s1]: 'true' },
      { [s1]: 'false', [s2]: 'false' },
      { [s1]: 'Tak', [s2]: 'Nie' },
    ]) {
      expect(engine.grade(named.key, answers)).toEqual(engine.grade(plain.key, answers));
    }
  });

  it('describes the name issues in English and Polish', () => {
    const issue = (attrs: string) => {
      const found = engine.validate(block(attrs, TWO)).issues[0];
      if (found === undefined) throw new Error(`no issue for ${attrs}`);
      return found;
    };
    const tooLong = issue(` true-label="${long}" false-label="No"`);
    expect(engine.describe(tooLong, 'en')).toBe(
      'True or false tf1: a button name is longer than 40 characters. Shorten it.',
    );
    expect(engine.describe(tooLong, 'pl')).toBe(
      'Prawda czy fałsz tf1: nazwa przycisku ma więcej niż 40 znaków. Skróć ją.',
    );
    expect(engine.describe(issue(' false-label="No"'), 'pl')).toBe(
      'Prawda czy fałsz tf1: tylko jeden przycisk ma własną nazwę. Nazwij oba przyciski albo żaden.',
    );
  });
});

describe('true-false slots and view', () => {
  it('grades one choice slot per statement, keyed true or false, in reading order', async () => {
    const result = await compile(' points="3"', `<astl-prompt>Decide.</astl-prompt>${TWO}`);
    expect(Object.keys(result.key.slots)).toEqual(result.statementIds);
    expect(Object.values(result.key.slots).map((s) => [s.kind, s.key])).toEqual([
      ['choice', { correct: 'true' }],
      ['choice', { correct: 'false' }],
    ]);
    expect(result.key.groups).toEqual([
      expect.objectContaining({ rule: 'all-correct', points: 3, slots: result.statementIds }),
    ]);
    expect(result.statementIds.every(isOpaqueId)).toBe(true);
    expect(result.metadata.maxScore).toBe(3);
  });

  it('maps per-statement scoring to the proportional rule', async () => {
    const result = await compile(' scoring="per-statement"', TWO);
    expect(result.key.groups[0]?.rule).toBe('proportional');
  });

  it('keeps answers out of the view: no answer attribute, opaque ids, prompt and statements as written', async () => {
    const result = await compile(
      '',
      `<astl-prompt>Is it <em>true</em>?</astl-prompt>${statement('s1', 'true', '<span lang="de">Hund</span> is dog.')}`,
    );
    expect(result.view).toMatch(
      /<astl-true-false id="k[a-z2-7]{16}" v="1"><astl-prompt>Is it <em>true<\/em>\?<\/astl-prompt><astl-statement id="k[a-z2-7]{16}"><span lang="de">Hund<\/span> is dog\.<\/astl-statement><\/astl-true-false>/,
    );
    expect(result.view).not.toMatch(/answer|s1|tf1/);
  });

  it('grades unanswered statements as unanswered, never as false', async () => {
    const { key, statementIds } = await compile(' scoring="per-statement"', TWO);
    const [s1, s2] = statementIds as [string, string];
    const grade = (answers: Record<string, string>) => {
      const result = engine.grade(key, answers);
      return [result.score, result.groups[0]?.verdict, result.slots];
    };
    expect(grade({})).toEqual([0, 'empty', {}]);
    expect(grade({ [s1]: '', [s2]: '' })).toEqual([0, 'empty', {}]);
    expect(grade({ [s2]: 'false' })).toEqual([0.5, 'partial', { [s2]: 'correct' }]);
    expect(grade({ [s1]: 'true', [s2]: 'false' })).toEqual([
      1,
      'correct',
      { [s1]: 'correct', [s2]: 'correct' },
    ]);
    expect(grade({ [s1]: 'false', [s2]: 'true' })).toEqual([
      0,
      'incorrect',
      { [s1]: 'incorrect', [s2]: 'incorrect' },
    ]);
    expect(engine.solution(key)).toEqual({ [s1]: 'true', [s2]: 'false' });
  });

  it('shows only the block verdict under all-or-nothing scoring with several statements, until all are right', async () => {
    const { key, statementIds } = await compile('', TWO);
    const [s1, s2] = statementIds as [string, string];
    const result = engine.grade(key, { [s1]: 'true', [s2]: 'true' });
    expect([result.groups[0]?.verdict, result.slots]).toEqual(['incorrect', {}]);
    // All right: nothing left to find out, so every statement is marked right, as per-statement scoring marks it.
    const right = engine.grade(key, { [s1]: 'true', [s2]: 'false' });
    expect([right.groups[0]?.verdict, right.slots]).toEqual([
      'correct',
      { [s1]: 'correct', [s2]: 'correct' },
    ]);
    const one = await compile('', statement('s1', 'false', 'One.'));
    const only = one.statementIds[0] as string;
    expect(engine.grade(one.key, { [only]: 'true' }).slots).toEqual({ [only]: 'incorrect' });
  });

  it('compiles deterministically for a salt and differently for another', async () => {
    const [a, b, c] = await Promise.all([
      compile('', TWO, 'x'),
      compile('', TWO, 'x'),
      compile('', TWO, 'y'),
    ]);
    expect(b.view).toBe(a.view);
    expect(c.view).not.toBe(a.view);
  });
});

describe('true-false manifest and catalogs', () => {
  it('lists its issue codes with complete English and Polish messages', () => {
    const [en, pl] = trueFalseMessages;
    if (en === undefined || pl === undefined) throw new Error('needs en and pl');
    expect(checkCatalog(en)).toEqual([]);
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of trueFalseManifest.issues) {
      expect(en.messages[code], code).toBeDefined();
      expect(pl.messages[code], code).toBeDefined();
    }
    expect(en.messages['ui.true']).toBe('True');
    expect(pl.messages['ui.true']).toBe('Prawda');
    expect(pl.messages['ui.false']).toBe('Fałsz');
  });

  it('describes its issues in English and Polish', () => {
    const issue = engine.validate(block('', statement('s1', 'true', 'A') + statement('s2', 'false', ' ')))
      .issues[0];
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'en')).toBe('True or false tf1: statement s2 is empty.');
    expect(engine.describe(issue, 'pl')).toBe('Prawda czy fałsz tf1: zdanie s2 jest puste.');
  });
});
