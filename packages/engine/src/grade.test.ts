import { type AnswerKey, DEFAULT_PROFILE, type KeySlot, type ScoringGroup } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';

const engine = createEngine({ components: [], secret: 'a-test-secret-of-32-characters!!' });
const P1 = 'kpageaaaaaaaaaaaa';
const P2 = 'kpagebbbbbbbbbbbb';

const text = (group: string, accept: string[], page = P1): KeySlot => ({
  kind: 'text',
  group,
  page,
  key: { accept, profile: { ...DEFAULT_PROFILE }, lang: 'en' },
});
const flag = (group: string, correct: boolean): KeySlot => ({
  kind: 'flag',
  group,
  page: P1,
  key: { correct },
});

const mark = (group: string, correct: string): KeySlot => ({
  kind: 'mark',
  group,
  page: P1,
  key: { correct },
});

function keyOf(slots: Record<string, KeySlot>, groups: ScoringGroup[]): AnswerKey {
  return { format: 1, lang: 'en', viewHash: 'h', pages: [P1, P2], slots, groups };
}

/** Three gaps in one group, a three-option multiple choice, and a gap on page 2. */
function sample(rule: ScoringGroup['rule'], choiceRule: ScoringGroup['rule'] = 'all-correct'): AnswerKey {
  return keyOf(
    {
      g1: text('G', ['cat']),
      g2: text('G', ['dog']),
      g3: text('G', ['cow']),
      fa: flag('F', true),
      fb: flag('F', false),
      fc: flag('F', true),
      s1: text('S', ['sun'], P2),
    },
    [
      { id: 'G', rule, points: 1, slots: ['g1', 'g2', 'g3'], page: P1 },
      { id: 'F', rule: choiceRule, points: 2, slots: ['fa', 'fb', 'fc'], page: P1 },
      { id: 'S', rule: 'all-correct', points: 1, slots: ['s1'], page: P2 },
    ],
  );
}

const group = (result: ReturnType<typeof engine.grade>, id: string) => result.groups.find((g) => g.id === id);

describe('scoring rules', () => {
  it('all-correct: points only when every slot is right; a multi-slot group marks its slots only when it is right', () => {
    const key = sample('all-correct');
    const partial = engine.grade(key, { g1: 'cat', g2: 'dog', g3: 'pig' });
    expect(group(partial, 'G')).toEqual({ id: 'G', verdict: 'incorrect', score: 0, max: 1 });
    expect(partial.slots).toEqual({});
    const full = engine.grade(key, { g1: 'Cat', g2: 'dog.', g3: ' cow ' });
    expect(group(full, 'G')).toEqual({ id: 'G', verdict: 'correct', score: 1, max: 1 });
    expect(full.slots).toEqual({ g1: 'correct', g2: 'correct', g3: 'correct' });
  });

  it('all-correct with one slot shows the slot verdict', () => {
    const result = engine.grade(sample('all-correct'), { s1: 'moon' });
    expect(result.slots).toEqual({ s1: 'incorrect' });
  });

  it('per-slot: P per correct slot, max P x n, verdicts per answered slot', () => {
    const result = engine.grade(sample('per-slot'), { g1: 'cat', g2: 'pig' });
    expect(group(result, 'G')).toEqual({ id: 'G', verdict: 'partial', score: 1, max: 3 });
    expect(result.slots).toEqual({ g1: 'correct', g2: 'incorrect' });
  });

  it('proportional: P x c / n exactly, totals rounded to 6 decimals', () => {
    const result = engine.grade(sample('proportional'), { g1: 'cat' });
    expect(group(result, 'G')?.score).toBe(1 / 3);
    expect(group(result, 'G')?.verdict).toBe('partial');
    expect(result.score).toBe(0.333333);
    expect(result.pages[P1]).toEqual({ score: 0.333333, max: 3 });
  });

  it('counts items of several slots, where a group has them: right when all their slots are, and marked, not the slots', () => {
    // A grid of ticks: row 1 fits both columns, row 2 the first, nothing fits row 3.
    const grid = (rule: ScoringGroup['rule']) =>
      keyOf(
        {
          a1: flag('T', true),
          a2: flag('T', true),
          b1: flag('T', true),
          b2: flag('T', false),
          c1: flag('T', false),
          c2: flag('T', false),
        },
        [
          {
            id: 'T',
            rule,
            points: 3,
            slots: ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'],
            items: [
              { id: 'a', slots: ['a1', 'a2'] },
              { id: 'b', slots: ['b1', 'b2'] },
              { id: 'c', slots: ['c1', 'c2'] },
            ],
            page: P1,
          },
        ],
      );
    const graded = (rule: ScoringGroup['rule'], ...ticked: string[]) => {
      const result = engine.grade(grid(rule), Object.fromEntries(ticked.map((id) => [id, 'true'])));
      expect(result.slots).toEqual({});
      return group(result, 'T');
    };
    // One wrong cell makes its row wrong; a row rightly left blank is right.
    expect(graded('proportional', 'a1', 'b1')).toEqual({
      id: 'T',
      verdict: 'partial',
      score: 2,
      max: 3,
      items: { a: 'incorrect', b: 'correct', c: 'correct' },
    });
    // A wrong row with nothing ticked has no answer.
    expect(graded('proportional', 'b1', 'c2')).toMatchObject({
      score: 1,
      items: { a: 'empty', b: 'correct', c: 'incorrect' },
    });
    expect(graded('proportional', 'a1', 'a2', 'b1')).toMatchObject({ verdict: 'correct', score: 3 });
    expect(graded('proportional', 'a1', 'b2', 'c1')).toMatchObject({ verdict: 'incorrect', score: 0 });
    // Points for each row, not for each cell.
    expect(graded('per-slot', 'a1', 'b1')).toMatchObject({ score: 6, max: 9 });
    // Nothing ticked at all is no answer, though row c is right as it is.
    expect(graded('proportional')).toEqual({ id: 'T', verdict: 'empty', score: 0, max: 3 });
  });

  it('counts verdicts over groups', () => {
    const result = engine.grade(sample('per-slot'), { g1: 'cat', s1: 'sun' });
    expect(result.counts).toEqual({ correct: 1, partial: 1, incorrect: 0, empty: 1, total: 3 });
    expect(result.correct).toBe(false);
  });
});

describe('selection slots', () => {
  it('grades an unselected flag as right when it should stay unselected', () => {
    const key = sample('all-correct', 'proportional');
    const result = engine.grade(key, { fa: 'true' });
    // fa right (selected), fb right (unselected, wrong option), fc wrong (unselected, right option).
    expect(group(result, 'F')).toEqual({ id: 'F', verdict: 'partial', score: 4 / 3, max: 2 });
    expect(result.slots).toEqual({ fa: 'correct' });
    const all = engine.grade(key, { fa: 'true', fb: 'true', fc: 'true' });
    expect(all.slots).toEqual({ fa: 'correct', fb: 'incorrect', fc: 'correct' });
  });

  it('gives an empty verdict and no score when nothing is selected', () => {
    const result = engine.grade(sample('all-correct', 'proportional'), { fb: '', fc: 'false' });
    expect(group(result, 'F')).toEqual({ id: 'F', verdict: 'empty', score: 0, max: 2 });
  });

  it('selects only with the exact string true', () => {
    const result = engine.grade(sample('all-correct'), { fa: 'TRUE', fc: 'yes' });
    expect(group(result, 'F')?.verdict).toBe('empty');
    const right = engine.grade(sample('all-correct'), { fa: 'true', fc: 'true' });
    expect(group(right, 'F')).toEqual({ id: 'F', verdict: 'correct', score: 2, max: 2 });
    // Right as a whole: the selected flags are marked right, the unselected one gets no verdict.
    expect(right.slots).toEqual({ fa: 'correct', fc: 'correct' });
  });
});

describe('marks', () => {
  const NOUN = 'knounaaaaaaaaaaaa';
  const VERB = 'kverbaaaaaaaaaaaa';
  /** cat and fence are nouns, jumped a verb, over takes no mark. */
  const words = (rule: ScoringGroup['rule']) =>
    keyOf({ cat: mark('W', NOUN), jumped: mark('W', VERB), over: mark('W', ''), fence: mark('W', NOUN) }, [
      { id: 'W', rule, points: 4, slots: ['cat', 'jumped', 'over', 'fence'], page: P1 },
    ]);

  it('gives each marked word the verdict of its mark; one left alone is right when it takes none', () => {
    const result = engine.grade(words('proportional'), { cat: NOUN, jumped: VERB, fence: VERB });
    expect(group(result, 'W')).toEqual({ id: 'W', verdict: 'partial', score: 3, max: 4 });
    expect(result.slots).toEqual({ cat: 'correct', jumped: 'correct', fence: 'incorrect' });
    const extra = engine.grade(words('proportional'), { cat: NOUN, over: NOUN });
    expect(group(extra, 'W')).toMatchObject({ verdict: 'partial', score: 1 });
    expect(extra.slots).toEqual({ cat: 'correct', over: 'incorrect' });
  });

  it('is right only with every word in its own mark, and empty without a mark', () => {
    const right = { cat: NOUN, jumped: VERB, fence: NOUN };
    expect(group(engine.grade(words('all-correct'), right), 'W')?.verdict).toBe('correct');
    expect(engine.solution(words('all-correct'))).toEqual(right);
    const swapped = engine.grade(words('all-correct'), { ...right, fence: VERB });
    expect(group(swapped, 'W')?.verdict).toBe('incorrect');
    expect(swapped.slots).toEqual({});
    const none = engine.grade(words('proportional'), { cat: '', jumped: 7 } as unknown as Record<
      string,
      string
    >);
    expect(group(none, 'W')).toEqual({ id: 'W', verdict: 'empty', score: 0, max: 4 });
  });

  it('counts a mark nobody offers as a wrong one', () => {
    const result = engine.grade(words('proportional'), { cat: 'true', over: 'xx' });
    expect(result.slots).toEqual({ cat: 'incorrect', over: 'incorrect' });
  });
});

describe('answers and pages', () => {
  it('treats malformed, empty and overlong answers as unanswered and ignores unknown slots', () => {
    const key = sample('per-slot');
    const answers = { g1: 'cat'.padEnd(501, 't'), g2: '', g3: 7, zz: 'cat' } as unknown as Record<
      string,
      string
    >;
    expect(group(engine.grade(key, answers), 'G')?.verdict).toBe('empty');
    expect(engine.grade(key, null as unknown as Record<string, string>).score).toBe(0);
    expect(engine.grade(key, { g1: 'c'.repeat(500) }).slots).toEqual({ g1: 'incorrect' });
  });

  it('grades one page when asked', () => {
    const key = sample('per-slot');
    const result = engine.grade(key, { g1: 'cat', s1: 'sun' }, { page: P2 });
    expect(result.groups.map((g) => g.id)).toEqual(['S']);
    expect(result).toMatchObject({ score: 1, max: 1, correct: true, pages: { [P2]: { score: 1, max: 1 } } });
    expect(result.slots).toEqual({ s1: 'correct' });
  });

  it('grades nothing for an unknown page', () => {
    const result = engine.grade(sample('per-slot'), { s1: 'sun' }, { page: 'knopeaaaaaaaaaaaa' });
    expect(result).toEqual({
      score: 0,
      max: 0,
      correct: false,
      slots: {},
      groups: [],
      pages: {},
      counts: { correct: 0, partial: 0, incorrect: 0, empty: 0, total: 0 },
    });
  });

  it('reports every page of the key, also pages without groups', () => {
    const key = keyOf({ g1: text('G', ['cat']) }, [
      { id: 'G', rule: 'all-correct', points: 1, slots: ['g1'], page: P1 },
    ]);
    expect(engine.grade(key, {}).pages).toEqual({ [P1]: { score: 0, max: 1 }, [P2]: { score: 0, max: 0 } });
  });
});

describe('solution', () => {
  it('lists the answer that shows each slot, without unselected flags', () => {
    const key = keyOf(
      {
        g1: text('G', ['kot', 'kotek']),
        n1: { kind: 'number', group: 'N', page: P1, key: { values: [0.5], tolerance: 0, lang: 'pl' } },
        c1: { kind: 'choice', group: 'C', page: P2, key: { correct: 'koptionaaaaaaaaaa' } },
        fa: flag('F', true),
        fb: flag('F', false),
      },
      [
        { id: 'G', rule: 'all-correct', points: 1, slots: ['g1'], page: P1 },
        { id: 'N', rule: 'all-correct', points: 1, slots: ['n1'], page: P1 },
        { id: 'C', rule: 'all-correct', points: 1, slots: ['c1'], page: P2 },
        { id: 'F', rule: 'all-correct', points: 1, slots: ['fa', 'fb'], page: P1 },
      ],
    );
    expect(engine.solution(key)).toEqual({ g1: 'kot', n1: '0,5', c1: 'koptionaaaaaaaaaa', fa: 'true' });
    expect(engine.solution(key, { page: P2 })).toEqual({ c1: 'koptionaaaaaaaaaa' });
  });
});

describe('malformed keys', () => {
  it('throws a TypeError instead of grading garbage', () => {
    const good = sample('all-correct');
    const broken: unknown[] = [
      { ...good, format: 2 },
      { ...good, groups: [{ ...good.groups[0], rule: 'most' }] },
      { ...good, groups: [{ ...good.groups[0], slots: ['missing'] }] },
      { ...good, slots: { ...good.slots, g1: { ...good.slots.g1, kind: 'unknown' } } },
      { ...good, slots: { ...good.slots, g1: { ...good.slots.g1, key: { accept: [] } } } },
      // A scoring group naming an open slot: open answers are stored for the teacher, never graded.
      { ...good, slots: { ...good.slots, g1: { kind: 'open', group: 'G', page: P1, key: {} } } },
      // Items that are no list, hold nothing, repeat an id, or do not share the group's slots among them.
      ...[
        'g1',
        [null],
        [
          { id: 'a', slots: ['g1', 'g2', 'g3'] },
          { id: 'b', slots: [] },
        ],
        [
          { id: 'a', slots: ['g1', 'g2'] },
          { id: 'a', slots: ['g3'] },
        ],
        [{ id: 'a', slots: ['g1', 'g2'] }],
        [
          { id: 'a', slots: ['g1', 'g2'] },
          { id: 'b', slots: ['g2', 'g3'] },
        ],
        [{ id: 'a', slots: ['g1', 'g2', 'g3', 's1'] }],
      ].map((items) => ({ ...good, groups: [{ ...good.groups[0], items }] })),
    ];
    for (const key of broken) {
      expect(() => engine.grade(key as AnswerKey, {})).toThrow(TypeError);
      expect(() => engine.solution(key as AnswerKey)).toThrow(TypeError);
    }
  });
});
