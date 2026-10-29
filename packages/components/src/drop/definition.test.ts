import { compareCatalogs, type GradeResult } from '@astrolabe/core';
import { leakProbe } from '@astrolabe/engine';
import { describe, expect, it } from 'vitest';
import { conformanceEngine } from '../testing/fixtures.js';
import { dropManifest } from './manifest.js';
import { dropMessages } from './messages.js';

const engine = conformanceEngine();
const drop = (id: string, answer: string, bank = 'b1') =>
  `<astl-drop id="${id}" bank="${bank}" answer="${answer}"></astl-drop>`;
const BANK =
  '<astl-word-bank id="b1"><astl-word id="kot">kot</astl-word><astl-word id="pies">pies</astl-word>' +
  '<astl-word id="mysz" distractor>mysz</astl-word></astl-word-bank>';
const doc = (body: string) => `<astl-doc lang="pl">${body}</astl-doc>`;
const sentence = (one: string, two: string) => `<p>Na płocie siedzi ${one}, a pod płotem śpi ${two}.</p>`;
const issues = (source: string) =>
  engine
    .validate(source)
    .issues.map((i) => ({ code: i.code, severity: i.severity, tag: i.at.tag, params: i.params }));
const codes = (source: string) => engine.validate(source).issues.map((i) => i.code);

async function compile(source: string, salt = 's') {
  const result = await engine.compile(source, { salt });
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  const ids = (tag: string) => [...result.view.matchAll(new RegExp(`<${tag} id="(k[a-z2-7]{16})"`, 'g'))];
  const words = new Map(
    [...result.view.matchAll(/<astl-word id="(k[a-z2-7]{16})">([^<]*)/g)].map((m) => [
      m[2] ?? '',
      m[1] ?? '',
    ]),
  );
  const drops = [...result.view.matchAll(/<astl-drop id="(k[a-z2-7]{16})" v="1" bank="(k[a-z2-7]{16})">/g)];
  return {
    ...result,
    banks: ids('astl-word-bank').map((m) => m[1] ?? ''),
    words,
    drops: drops.map((m) => ({ id: m[1] ?? '', bank: m[2] ?? '' })),
  };
}

describe('drop validation', () => {
  it('reports a bank that does not exist in the UI locale, and the source does not compile', async () => {
    const source = doc(sentence(drop('d1', 'kot', 'b9'), drop('d2', 'pies')) + BANK);
    const found = engine.validate(source).issues;
    expect(found.map((i) => [i.code, i.severity, i.at.path])).toEqual([
      ['DROP_BANK_UNKNOWN', 'error', 'astl-doc > p[1] > astl-drop#d1'],
    ]);
    const [issue] = found;
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'pl')).toBe(
      'Luka d1 bierze słowa z banku „b9”, ale na tej stronie nie ma banku słów o takim identyfikatorze.',
    );
    expect(engine.describe(issue, 'en')).toBe(
      'Gap d1 takes its words from the bank “b9”, but this page has no word bank with that id.',
    );
    expect((await engine.compile(source)).ok).toBe(false);
  });

  it('takes the bank from anywhere on its page, before or after the text, never from another page', () => {
    expect(codes(doc(BANK + sentence(drop('d1', 'kot'), drop('d2', 'pies'))))).toEqual([]);
    expect(codes(doc(sentence(drop('d1', 'kot'), drop('d2', 'pies')) + BANK))).toEqual([]);
    const paged = doc(
      `<astl-page id="p1">${BANK}</astl-page><astl-page id="p2">${sentence(drop('d1', 'kot'), drop('d2', 'pies'))}</astl-page>`,
    );
    expect(codes(paged)).toEqual(['DROP_BANK_UNKNOWN', 'DROP_BANK_UNKNOWN']);
  });

  it('names a word bank: another component or a page with that id is no bank', () => {
    const gap = '<p>Ala <astl-gap id="g1" answer="ma"></astl-gap> kota.</p>';
    expect(issues(doc(gap + sentence(drop('d1', 'kot', 'g1'), drop('d2', 'pies')) + BANK))).toEqual([
      { code: 'DROP_BANK_UNKNOWN', severity: 'error', tag: 'astl-drop', params: { id: 'd1', bank: 'g1' } },
    ]);
    const paged = doc(
      `<astl-page id="p1">${sentence(drop('d1', 'kot', 'p1'), drop('d2', 'pies'))}${BANK}</astl-page>`,
    );
    expect(codes(paged)).toEqual(['DROP_BANK_UNKNOWN']);
  });

  it('expects a word of its bank, and warns when that word is tagged a distractor', () => {
    expect(issues(doc(sentence(drop('d1', 'krowa'), drop('d2', 'mysz')) + BANK))).toEqual([
      {
        code: 'DROP_ANSWER_UNKNOWN',
        severity: 'error',
        tag: 'astl-drop',
        params: { id: 'd1', bank: 'b1', answer: 'krowa' },
      },
      {
        code: 'DROP_ANSWER_DISTRACTOR',
        severity: 'warning',
        tag: 'astl-drop',
        params: { id: 'd2', bank: 'b1', word: 'mysz' },
      },
    ]);
  });

  it('leaves manifest rules to the engine', () => {
    const body = (one: string) => doc(sentence(one, drop('d2', 'pies')) + BANK);
    expect(codes(body('<astl-drop id="d1" bank="b1"></astl-drop>'))).toEqual(['ATTRIBUTE_REQUIRED']);
    expect(codes(body('<astl-drop id="d1" answer="kot"></astl-drop>'))).toEqual(['ATTRIBUTE_REQUIRED']);
    expect(codes(body('<astl-drop id="d1" bank="b1" answer="kot" scoring="per-slot"></astl-drop>'))).toEqual([
      'SCORING_MODE_INVALID',
    ]);
    expect(codes(body('<astl-drop id="d1" bank="b1" answer="kot">kot</astl-drop>'))).toEqual([
      'CHILD_UNEXPECTED',
    ]);
    // Inline: inside text only, never between blocks and never inside a link.
    expect(codes(doc(drop('d1', 'kot') + BANK))).toEqual(['PLACEMENT_INVALID']);
    expect(codes(doc(`<p><a href="https://example.org/">${drop('d1', 'kot')}</a></p>${BANK}`))).toEqual([
      'PLACEMENT_INVALID',
    ]);
  });
});

describe('drop slots and view', () => {
  it("grades one choice slot keyed by the opaque id the bank's view gives the correct word, and leaks nothing", async () => {
    const source = doc(sentence(drop('d1', 'kot'), drop('d2', 'pies')) + BANK);
    const result = await compile(source);
    const [bank] = result.banks;
    expect(result.drops.map((d) => d.bank)).toEqual([bank, bank]);
    expect(Object.entries(result.key.slots).map(([id, slot]) => [id, slot.kind, slot.key])).toEqual([
      [result.drops[0]?.id, 'choice', { correct: result.words.get('kot') }],
      [result.drops[1]?.id, 'choice', { correct: result.words.get('pies') }],
    ]);
    expect(result.key.groups.map((g) => [g.rule, g.points, g.slots.length])).toEqual([
      ['all-correct', 1, 1],
      ['all-correct', 1, 1],
    ]);
    expect(result.view).not.toMatch(/answer|distractor|"kot"|"b1"/);
    expect(leakProbe(source, result.view, engine.manifests)).toEqual([]);

    const [one, two] = result.drops.map((d) => d.id);
    const grade = (answers: Record<string, string>): [number, string[]] => {
      const graded: GradeResult = engine.grade(result.key, answers);
      return [graded.score, graded.groups.map((g) => g.verdict)];
    };
    const word = (text: string) => result.words.get(text) ?? '';
    expect(grade({})).toEqual([0, ['empty', 'empty']]);
    expect(grade({ [one ?? '']: word('kot'), [two ?? '']: word('pies') })).toEqual([
      2,
      ['correct', 'correct'],
    ]);
    expect(grade({ [one ?? '']: word('pies'), [two ?? '']: word('mysz') })).toEqual([
      0,
      ['incorrect', 'incorrect'],
    ]);
    // A word's text is not its id.
    expect(grade({ [one ?? '']: 'kot', [two ?? '']: '' })).toEqual([0, ['incorrect', 'empty']]);
  });

  it('keys each drop to the words of its own bank: the same local id in two banks is two ids', async () => {
    const other =
      '<astl-word-bank id="b2"><astl-word id="kot">Kater</astl-word><astl-word id="pies">Hund</astl-word></astl-word-bank>';
    const source = doc(
      `${sentence(drop('d1', 'kot'), drop('d2', 'pies'))}${BANK}<p>Der ${drop('d3', 'kot', 'b2')} schläft.</p>${other}`,
    );
    const result = await compile(source);
    expect(result.banks).toHaveLength(2);
    expect(result.drops.map((d) => d.bank)).toEqual([result.banks[0], result.banks[0], result.banks[1]]);
    const keys = Object.values(result.key.slots).map((s) => s.key.correct);
    expect(keys).toEqual([result.words.get('kot'), result.words.get('pies'), result.words.get('Kater')]);
    expect(new Set(keys).size).toBe(3);
    expect(leakProbe(source, result.view, engine.manifests)).toEqual([]);
  });

  it('grades the same with reuse on or off: two drops may expect the same word', async () => {
    const reuse = BANK.replace('id="b1"', 'id="b1" reuse');
    const [off, on] = await Promise.all(
      [BANK, reuse].map((bank) => compile(doc(sentence(drop('d1', 'kot'), drop('d2', 'kot')) + bank))),
    );
    if (off === undefined || on === undefined) throw new Error('no compile');
    expect(on.view.replace(' reuse', '')).toBe(off.view);
    const keyOf = (r: typeof off) => ({ ...r.key, viewHash: '' });
    expect(keyOf(on)).toEqual(keyOf(off));
  });
});

describe('drop messages', () => {
  const [en, pl] = dropMessages;

  it('are complete in English and Polish', () => {
    if (en === undefined || pl === undefined) throw new Error('missing catalog');
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of dropManifest.issues) {
      expect(en.messages[code], code).toBeDefined();
      expect(pl.messages[code], code).toBeDefined();
    }
  });
});
