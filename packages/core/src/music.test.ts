/**
 * The notation of music as its standard reads it (https://abcnotation.com/wiki/abc:standard:v2.1): what the notes and
 * signs of a line are, and what an author is told, with the line, of what is not read or not drawn.
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  isMusicNote,
  MAX_MUSIC_LENGTH,
  type Music,
  type MusicNote,
  type MusicProblem,
  type MusicSign,
  readMusic,
} from './music.js';

function music(abc: string): Music {
  const read = readMusic(abc);
  if (read.music === null) throw new Error(`nothing to draw in ${abc}`);
  return read.music;
}
const signs = (abc: string): MusicSign[] => music(abc).lines.flat();
const notesOf = (all: readonly MusicSign[]): MusicNote[] => all.filter(isMusicNote);
const notes = (abc: string): MusicNote[] => notesOf(signs(abc));

/** What notes are drawn as, `4.` for a dotted quarter note; those that share a beam with a hyphen between them. */
const drawn = (abc: string): string =>
  notes(abc)
    .map(({ value, dots, joined }) => `${value}${'.'.repeat(dots)}${joined ? '-' : ' '}`)
    .join('')
    .trim();
/** The heads of notes: steps from middle C, with sharps, flats and naturals after them, and `~` for a tie. */
const heads = (abc: string): string[] =>
  notes(abc).map(({ heads }) =>
    heads
      .map(({ step, accidental, tied }) => {
        const sign =
          accidental === null
            ? ''
            : accidental === 0
              ? 'n'
              : (accidental > 0 ? '#' : 'b').repeat(Math.abs(accidental));
        return `${step}${sign}${tied ? '~' : ''}`;
      })
      .join('+'),
  );
const problems = (abc: string): Omit<MusicProblem, 'bar'>[] =>
  readMusic(abc).problems.map(({ kind, line, sign }) => ({ kind, line, sign }));

/** Each verse under the notes: `.` for none, `_` where the syllable before is held, `-` after one whose word goes on. */
const sung = (abc: string): string[] => {
  const all = notes(abc);
  const verses = Math.max(0, ...all.map(({ words }) => words.length));
  return Array.from({ length: verses }, (_, verse) =>
    all
      .map(({ words }) => {
        const word = words[verse] ?? null;
        if (word === null) return '.';
        const number = word.number === '' ? '' : `(${word.number})`;
        return `${number}${word.text === '' ? '_' : word.text}${word.hyphen ? '-' : ''}`;
      })
      .join(' '),
  );
};

/** The first two lines of a song, as an author writes them. */
const SONG = `
X:1
T:The little boat
M:3/4
L:1/4
Q:"Gently" 1/4=90
K:G
"G"D G A | "D"B2 A | % the tide comes in
w: A lit-tle boat goes
w: 2.~The wa-ter is
"C"G E G | "D"F3 |]
w: out to the sea.
w: clear and_ blue.
`;

describe('notes', () => {
  it('[author] writes them by letters: capitals from middle C, small ones an octave higher', () => {
    expect(heads('C D E F G A B c d b')).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '13']);
    expect(heads("C, C,, c' c'' C' c, C,'")).toEqual(['-7', '-14', '14', '21', '7', '0', '0']);
  });

  it('[author] writes accidentals before them', () => {
    expect(heads('^F _B =c ^^G __A F')).toEqual(['3#', '6b', '7n', '4##', '5bb', '3']);
  });

  it.each([
    ['1/8', 'A8 A4 A2 A A/2 A/4 A/8', '1 2 4 8 16 32 64'],
    ['1/8', 'A/ A// A///', '16 32 64'],
    ['1/8', 'A6 A3 A3/2 A3/ A7 A7/2', '2. 4. 8. 8. 2.. 4..'],
    ['1/4', 'A A3/2 A/ A4', '4 4. 8 1'],
    ['1/16', 'A A4 A6', '16 4 4.'],
    ['1/1', 'A A/2', '1 2'],
  ])('[author] with a letter of %s writes %s', (unit, abc, expected) => {
    expect(drawn(`L:${unit}\n${abc}`)).toBe(expected);
  });

  it.each([
    ['M:4/4', '8'],
    ['M:3/4', '8'],
    ['M:6/8', '8'],
    ['M:C', '8'],
    ['M:C|', '8'],
    ['M:none', '8'],
    ['K:C', '8'],
    ['M:2/4', '16'],
    ['M:3/8', '16'],
    // A metre in the middle leaves the letters as long as they were.
    ['M:4/4\nB8|\nM:2/4', '1 8'],
    ['M:2/4\nB8|\nM:4/4', '2 16'],
    ['M:2/4\nB8|[M:4/4]', '2 16'],
  ])('[author] who says no length gets one by the metre: %s', (head, expected) => {
    expect(drawn(`${head}\nA`)).toBe(expected);
  });

  it('[author] writes a dotted note and a short one with > between them, the other way round with <', () => {
    expect(drawn('L:1/8\nA>B A<B A>>B A<<B A2>B2')).toBe('8.-16 16-8. 8..-32 32-8.. 4.-8');
    expect(notes('L:1/4\nA>B').map(({ length }) => length)).toEqual([3 / 8, 1 / 8]);
    // Over a bar line, too.
    expect(drawn('L:1/8\nA > | B')).toBe('8. 16');
  });

  it('[author] writes several on one stem: as long as the first, the lowest first', () => {
    expect(heads('[CEG] [gec] [C^FA]')).toEqual(['0+2+4', '7+9+11', '0+3#+5']);
    expect(drawn('L:1/8\n[CEG]2 [C2E2G2] [C2E]2 [CE]/')).toBe('4 4 2 16');
  });

  it('[author] writes rests: seen, only taking their room, and for a whole bar', () => {
    const all = notes('L:1/4\nz2 x Z A');
    expect(all.map(({ type, rest }) => [type, rest])).toEqual([
      ['rest', 'seen'],
      ['rest', 'hidden'],
      ['rest', 'bar'],
      ['note', 'seen'],
    ]);
    expect(drawn('L:1/4\nz2 x Z')).toBe('2 4 1');
    expect(all.map(({ at }) => at)).toEqual([0, 1, 2, 3]);
  });

  it('[student] sees a beam over notes written without a space, a rest or a bar line between them', () => {
    expect(drawn('L:1/8\nAB cd|ef z g ABz`c`d(e)"G"f')).toBe('8-8 8-8 8-8 8 8 8-8 8 8-8-8-8');
  });

  it.each([
    ['M:4/4', '(3ABc d', '2/3 2/3 2/3 1', '3:3'],
    ['M:4/4', '(2AB', '3/2 3/2', '2:2'],
    ['M:4/4', '(4ABcd', '3/4 3/4 3/4 3/4', '4:4'],
    ['M:4/4', '(5ABcde', '2/5 2/5 2/5 2/5 2/5', '5:5'],
    ['M:6/8', '(5ABcde', '3/5 3/5 3/5 3/5 3/5', '5:5'],
    ['M:3/8', '(5ABcde', '1/5 1/5 1/5 1/5 1/5', '5:5'],
    ['M:4/4', '(3:2:2A2B c', '4/3 2/3 1', '3:2'],
    ['M:4/4', '(3::2A2B c', '4/3 2/3 1', '3:2'],
    ['M:4/4', '(6:4ABcdef', '2/3 2/3 2/3 2/3 2/3 2/3', '6:6'],
    ['M:4/4', '(3 A z c', '2/3 2/3 2/3', '3:3'],
  ])('[author] in %s fits notes into the time of others: %s', (metre, abc, lengths, bracket) => {
    const all = notes(`${metre}\n${abc}`);
    const share = (of: string): number => {
      const [over, under = 1] = of.split('/');
      return Number(over) / Number(under) / 8;
    };
    for (const [i, length] of lengths.split(' ').entries())
      expect(all[i]?.length).toBeCloseTo(share(length), 10);
    expect(all).toHaveLength(lengths.split(' ').length);
    expect(all.map(({ tuplet }) => (tuplet ? `${tuplet.number}:${tuplet.count}` : ''))).toEqual([
      bracket,
      ...all.slice(1).map(() => ''),
    ]);
  });

  it('[author] ties notes and slurs them, one slur in another too', () => {
    expect(heads('A2-|A [CE]-[CE] [C-E]')).toEqual(['5~', '5', '0~+2~', '0+2', '0~+2']);
    expect(music('(AB) c (d(ef) | g)').slurs).toEqual([
      [0, 1],
      [4, 5],
      [3, 6],
    ]);
    // One over a tuplet; and one that ends on the note where the next begins.
    expect(music('((3ABc) d').slurs).toEqual([[0, 2]]);
    expect(music('(A(B)c)').slurs).toEqual([[0, 2]]);
  });
});

describe('the signs between them', () => {
  it.each([
    ['A|A', 'single'],
    ['A||A', 'double'],
    ['A|]', 'final'],
    ['A[|A', 'heavy'],
    ['A|:A', 'single starts'],
    ['A:|A', 'single ends'],
    ['A::A', 'single ends starts'],
    ['A:|:A', 'single ends starts'],
    ['A:||:A', 'single ends starts'],
    ['A:|]', 'final ends'],
    ['A[|:A', 'heavy starts'],
    ['A||:A', 'double starts'],
  ])('[author] ends a bar with %s: %s', (abc, expected) => {
    const bar = signs(abc)[1];
    if (bar?.type !== 'bar') throw new Error(`no bar line in ${abc}`);
    expect([bar.look, ...(bar.ends ? ['ends'] : []), ...(bar.starts ? ['starts'] : [])].join(' ')).toBe(
      expected,
    );
  });

  it('[student] sees one bar line where a line of the notation begins with the one before it', () => {
    expect(signs('| A | B |\n| c |]').map((sign) => (sign.type === 'bar' ? sign.look : sign.type))).toEqual([
      'note',
      'single',
      'note',
      'single',
      'note',
      'final',
    ]);
  });

  it('[author] writes endings for one time only', () => {
    const labels = (abc: string) =>
      signs(abc).flatMap((sign) => (sign.type === 'ending' ? [sign.label] : []));
    expect(labels('|:A|[1B:|[2c|]')).toEqual(['1.', '2.']);
    expect(labels('|:A|1B:|2c|]')).toEqual(['1.', '2.']);
    expect(labels('|:A|[1,3B:|[2-4 c|]')).toEqual(['1, 3.', '2-4.']);
  });

  it.each([
    ['C', 0, 'major'],
    ['G', 1, 'major'],
    ['D major', 2, 'major'],
    ['Emaj', 4, 'major'],
    ['F#', 6, 'major'],
    ['C#', 7, 'major'],
    ['F', -1, 'major'],
    ['Bb', -2, 'major'],
    ['Cb', -7, 'major'],
    ['Am', 0, 'minor'],
    ['A minor', 0, 'minor'],
    ['EMin', 1, 'minor'],
    ['F#m', 3, 'minor'],
    ['Dm', -1, 'minor'],
    ['Bbm', -5, 'minor'],
    ['D dorian', 0, ''],
    ['Gmix', 0, ''],
    ['E Phr', 0, ''],
    ['Flyd', 0, ''],
    ['Bloc', 0, ''],
  ])('[student] sees the signs of the key %s', (key, fifths, mode) => {
    const [, tonic] = /^([A-G][#b]?)/.exec(key) ?? [];
    expect(music(`K:${key}\nA`).key).toEqual({ type: 'key', fifths, tonic, mode });
  });

  it.each(['K:none', 'K:', 'K:clef=bass', 'K:bass'])('[author] says no key: %s', (key) => {
    const { key: read, clef } = music(`${key}\nA`);
    expect([read, clef]).toEqual([null, key.includes('bass') ? 'bass' : 'treble']);
  });

  it('[author] writes the clef with the key', () => {
    const { key, clef } = music('K:Dm clef=bass\nA');
    expect([key?.tonic, key?.mode, clef]).toEqual(['D', 'minor', 'bass']);
  });

  it.each([
    ['3/4', { beats: 3, unit: 4, look: 'numbers' }],
    ['12/8', { beats: 12, unit: 8, look: 'numbers' }],
    ['C', { beats: 4, unit: 4, look: 'common' }],
    ['C|', { beats: 2, unit: 2, look: 'cut' }],
  ])('[student] sees the metre %s', (metre, expected) => {
    expect(music(`M:${metre}\nA`).metre).toEqual({ type: 'metre', ...expected });
  });

  it('[author] writes a metre alone, for the middle of a sentence', () => {
    expect(readMusic('M:3/4')).toEqual({
      music: {
        clef: 'treble',
        key: null,
        metre: { type: 'metre', beats: 3, unit: 4, look: 'numbers' },
        tempo: null,
        lines: [],
        slurs: [],
      },
      problems: [],
      abc: 'M:3/4',
    });
  });

  it.each([
    ['1/4=120', { text: '', beat: { value: 4, dots: 0, perMinute: 120 } }],
    ['3/8 = 60', { text: '', beat: { value: 4, dots: 1, perMinute: 60 } }],
    ['"Gently" 1/4=90', { text: 'Gently', beat: { value: 4, dots: 0, perMinute: 90 } }],
    ['1/2=60 "Slow"', { text: 'Slow', beat: { value: 2, dots: 0, perMinute: 60 } }],
    ['"With joy"', { text: 'With joy', beat: null }],
    // As older notations have it: so many letters a minute.
    ['120', { text: '', beat: { value: 4, dots: 0, perMinute: 120 } }],
  ])('[student] sees the tempo %s', (tempo, expected) => {
    expect(music(`L:1/4\nQ:${tempo}\nA`).tempo).toEqual(expected);
  });

  it('[author] changes key, metre and clef in the middle, on a line of its own or between two bars', () => {
    const abc = 'M:3/4\nL:1/4\nK:G\nA3 |\nM:2/4\nK:D bass\nA2 | [K:C] [M:3/4] [L:1/8] A6 |]';
    expect(music(abc).lines.map((line) => line.map(({ type }) => type))).toEqual([
      ['note', 'bar'],
      ['metre', 'clef', 'key', 'note', 'bar', 'key', 'metre', 'note', 'bar'],
    ]);
    expect(drawn(abc)).toBe('2. 2 2.');
    // What it begins with stays what it was.
    expect([music(abc).metre?.beats, music(abc).key?.tonic, music(abc).clef]).toEqual([3, 'G', 'treble']);
    expect(readMusic(abc).problems).toEqual([]);
  });

  it('[student] sees chord names and other words over the notes', () => {
    expect(notes('"G"A "^clap""Am7" B c').map(({ above }) => above)).toEqual([
      [{ text: 'G', chord: true }],
      [
        { text: 'clap', chord: false },
        { text: 'Am7', chord: true },
      ],
      [],
    ]);
  });
});

describe('words', () => {
  it.each([
    ['one syllable a note', 'A B c', 'dog cat bird', 'dog cat bird'],
    ['a word in syllables', 'A B c d', 'lit-tle boat- man', 'lit- tle boat- man'],
    ['one held', 'A B c d', 'blue__ sky', 'blue _ _ sky'],
    ['one held inside a word', 'A B c d', 'a-_ way now', 'a- _- way now'],
    ['a syllable over two notes, by two hyphens', 'A B c', 'a--way', 'a- _- way'],
    ['a note without words', 'A B c', 'dog * bird', 'dog . bird'],
    ['two words on a note', 'A B', 'of~the sea', 'of the sea'],
    ['a hyphen in a word', 'A B', String.raw`south\-west wind`, 'south-west wind'],
    ['the next bar', 'A B c | d e', 'dog | cat', 'dog . . cat .'],
    ['a bar line where the bar is over anyway', 'A B | c d', 'dog cat | bird fish', 'dog cat bird fish'],
    ['a bar left out', 'A | B | c', 'dog | | cat', 'dog . cat'],
    ['fewer than notes', 'A B c', 'dog', 'dog . .'],
    ['none on a rest', 'A z B', 'dog cat', 'dog . cat'],
    ['none on a chord more than on a note', '[CE] B', 'dog cat', 'dog cat'],
    ['the number of a verse', 'A B', '1.~One day', '(1.)One day'],
    ['its number apart from the words', 'A B', '2. Two days', '(2.)Two days'],
    ['numbers to count by', 'A B c', '1 2 3', '1 2 3'],
  ])('[student] reads under the notes %s', (_, abc, words, expected) => {
    // The spaces of two words on one note are plain ones here.
    expect(sung(`${abc}\nw: ${words}`)).toEqual([expected]);
    expect(readMusic(`${abc}\nw: ${words}`).problems).toEqual([]);
  });

  it('[student] reads the verses of a song under each other', () => {
    expect(sung(SONG)).toEqual([
      'A lit- tle boat goes out to the sea.',
      '(2.)The wa- ter is . clear and _ blue.',
    ]);
    expect(readMusic(SONG).problems).toEqual([]);
  });

  it('[author] writes the words after several lines of notes, and other fields between two verses', () => {
    expect(sung('A B\nc d\nw: one two three four\nT:The second verse\nw: five six')).toEqual([
      'one two three four',
      'five six . .',
    ]);
    // The next line of notes has words of its own.
    expect(sung('A B\nw: one two\nc d\nw: three four')).toEqual(['one two three four']);
  });

  it('[student] sees a syllable held on from the line before', () => {
    expect(sung('A B\nw: one day\nc d\nw: _ now')).toEqual(['one day _ now']);
  });
});

describe('what the author is told', () => {
  it.each([
    ['A H B', 'name', 'H'],
    ['A h B', 'name', 'h'],
    ['A F# B', 'accidental', '#'],
    ['A B♭', 'accidental', '♭'],
    ['A ? B', 'sign', '?'],
    ['A i B', 'sign', 'i'],
    ['A🎵B', 'sign', '🎵'],
    ['A ] B', 'sign', ']'],
    ['[C?E]', 'sign', '?'],
    ['A []', 'sign', '[]'],
    ['>A', 'sign', '>'],
    ['A0', 'sign', '0'],
    ['A/0', 'sign', '0'],
    ['(1A', 'sign', '(1'],
    ["c'''''", 'sign', "'"],
    ['.A', 'unsupported', '.'],
    ['~A', 'unsupported', '~'],
    ['TA', 'unsupported', 'T'],
    ['!trill!A', 'unsupported', '!trill!'],
    ['{gf}A', 'unsupported', '{gf}'],
    ['A & B', 'unsupported', '&'],
    ['A [|] B', 'unsupported', '[|]'],
    ['"_below"A', 'unsupported', '"_below"'],
    ['Z4', 'unsupported', 'Z4'],
    ['A5', 'length', 'A5'],
    ['A32', 'length', 'A32'],
    ['z/16', 'length', 'z/16'],
    ['(3A5', 'length', 'A5'],
    ['"G A', 'quote', '"G A'],
    ['(A B', 'slur', '('],
    ['A B)', 'slur', ')'],
    ['[M:3]A', 'field', '[M:3]'],
    ['A [Q:1/4=80] B', 'field', '[Q:1/4=80]'],
    ['A [V:2] B', 'field', '[V:2]'],
  ] as const)('[author] writes %s: a problem of its %s', (abc, kind, sign) => {
    // On the fifth line, as the others stand before it.
    expect(problems(`X:1\n\nM:none\nL:1/8\n${abc}\n`)).toEqual([{ kind, line: 5, sign }]);
  });

  it.each([
    'M:3',
    'M:3/5',
    'M:0/4',
    'M:4/4/4',
    'L:3/8',
    'L:1/3',
    'L:',
    'K:H',
    'K:X',
    'K:G foo',
    'K:Fbxyz',
    'K:G#',
    'K:Fb',
    'K:D ^g',
    'K:C alto',
    'Q:',
    'Q:fast',
    'Q:5/8=100',
    'Q:1/4',
    'V:1',
    'P:AABB',
    'U:T=!trill!',
    'W:words below',
    'm:~G2',
  ])('[author] writes a field that is not read, or not drawn: %s', (field) => {
    expect(problems(`${field}\nA B`)).toEqual([{ kind: 'field', line: 1, sign: field }]);
    // The notes are there all the same.
    expect(heads(`${field}\nA B`)).toEqual(['5', '6']);
  });

  it('[author] says something about the tune: it is no notation, and nothing is wrong with it', () => {
    const about = 'X:1\nT:The boat\nC:trad.\nO:Poland\nR:waltz\nZ:me\nN:a note\nS:by ear\nB:a book\nr:here\n';
    expect(readMusic(`${about}A`)).toEqual(readMusic('A'));
  });

  it('[author] is told once for a line of a sign, and of others by themselves', () => {
    expect(problems('A H H ?\nH')).toEqual([
      { kind: 'name', line: 1, sign: 'H' },
      { kind: 'sign', line: 1, sign: '?' },
      { kind: 'name', line: 2, sign: 'H' },
    ]);
  });

  it('[author] reads the problems in the order of the lines', () => {
    // A slur that never ends is known at the end, a length only once `>` cannot change it any more.
    expect(problems('(A5 B\nH').map(({ kind, line }) => [kind, line])).toEqual([
      ['slur', 1],
      ['length', 1],
      ['name', 2],
    ]);
  });

  it('[author] counts lines from the first with anything on it, blank ones and comments too', () => {
    expect(problems('\n  \nA\n\n% a comment\nH').map(({ line }) => line)).toEqual([4]);
    expect(problems('A\r\nH\rh').map(({ line }) => line)).toEqual([2, 3]);
  });

  it.each([
    ['too long', 'A B c d | e f g a b |', [1, 2, 5]],
    ['too short', 'A B c d | e f g | a b c d |', [1, 2, 3]],
    ['too long after a repeat', 'A B c d :| e f g a b |]', [1, 2, 5]],
    ['too long as the last one, on the line of its notes', 'A B c d | e f g a b\nw: one two', [1, 2, 5]],
    ['too long by an uneven pair', 'A B c d>e | f4', [1, 1, 5]],
    ['too long on the second line', 'A B c d |\ne f g a | A B c d e |', [2, 2, 5]],
    ['too long over two lines, told on the second', 'A B c\nd e | f4 |', [2, 1, 5]],
    ['with a rest too many', 'A B c d | z4 A |', [1, 2, 5]],
    ['a little too long', 'A B c d/ e | f4 |', [1, 1, 4.5]],
  ])('[author] writes a bar %s', (_, abc, [line, number, has]) => {
    expect(readMusic(`M:4/4\nL:1/4\n${abc}`).problems).toEqual([
      {
        kind: 'bar',
        line: (line ?? 0) + 2,
        sign: '',
        bar: { number, has, metre: { type: 'metre', beats: 4, unit: 4, look: 'numbers' } },
      },
    ]);
  });

  it.each([
    ['a pickup, and what it leaves for the last bar', 'A | B c d e | f g a |]'],
    ['parts of a bar around a repeat', '|: A | B c d e | f g a :| A | B c d e |]'],
    ['parts of a bar around a double bar line', 'A B c || d | e4 |'],
    ['parts of a bar in two endings', '|: A B c d | [1 e f g :| [2 e2 |]'],
    ['a triplet', 'A B (3c/d/e/ f |'],
    ['triplets and dots', '(3A/B/c/ (3A/B/c/ (3A/B/c/ (3A/B/c/ | A>B c<d |'],
    ['a rest for the whole bar', 'A B c d | Z | A B c d |'],
    ['a change of the metre', 'A B c d | [M:3/4] A B c |\nM:2/4\nA B | c d |'],
    ['a metre that changes inside a bar', 'A B [M:3/4] c d e | A B c |'],
    ['no metre', '[M:none] A B c d e f | A |'],
  ])('[author] writes a bar with fewer or more notes, and nothing is wrong: %s', (_, abc) => {
    expect(readMusic(`M:4/4\nL:1/4\n${abc}`).problems).toEqual([]);
  });

  it.each([
    ['a note by its German name', 'A H c d', 'name'],
    ['a sign that is none', 'A ? c d', 'sign'],
    ['a second voice', 'A B c d & e f', 'unsupported'],
    ['words without their end', 'A B "C c d', 'quote'],
  ])('[author] writes a slip, and nobody says how long its bar is: %s', (_, bar, kind) => {
    expect(problems(`M:4/4\nL:1/4\n${bar} |\ne f g a | b |`)).toEqual([
      expect.objectContaining({ kind, line: 3 }),
      expect.objectContaining({ kind: 'bar', line: 4 }),
    ]);
  });

  it('[author] writes more syllables than notes: the first of them is named', () => {
    expect(problems('A B z\nw: one two three four')).toEqual([{ kind: 'words', line: 2, sign: 'three' }]);
    expect(problems('w: one')).toEqual([{ kind: 'words', line: 1, sign: 'one' }]);
    // Held once more than there are notes: nothing is lost.
    expect(problems('A B\nw: one two__')).toEqual([]);
  });

  it('[student] sees the rest of a line with a slip in it', () => {
    expect(heads('A H B F# c')).toEqual(['5', '6', '3', '7']);
    expect(drawn('L:1/8\nA5 A20 A/16')).toBe('2 1.. 64');
  });
});

describe('what a view has', () => {
  it('[student] gets no title, no comment and nothing else that is not drawn', () => {
    expect(readMusic(SONG).abc).toBe(
      `M:3/4
L:1/4
Q:"Gently" 1/4=90
K:G
"G"D G A | "D"B2 A |
w: A lit-tle boat goes
w: 2.~The wa-ter is
"C"G E G | "D"F3 |]
w: out to the sea.
w: clear and_ blue.`,
    );
    expect(readMusic('V:1\nK:X\nA % the answer is B\n%%scale 2').abc).toBe('A');
  });

  it.each([
    ['nothing', ''],
    ['blank lines', ' \n\n'],
    ['words of a comment', '% later'],
    ['only what it is about', 'X:1\nT:A song'],
    ['only a length', 'L:1/8'],
    ['what is no notation', '???'],
    ['bar lines alone', '| | |'],
    ['more than anyone writes', `${'A'.repeat(MAX_MUSIC_LENGTH)}B`],
  ])('[author] writes %s: there is nothing to draw', (_, abc) => {
    expect(readMusic(abc).music).toBeNull();
  });

  /** What a hand, a paste or a script brings: signs of the notation in any order, and anything else. */
  const anyAbc = fc.oneof(
    fc.string({ unit: 'grapheme', maxLength: 200 }),
    fc
      .array(
        fc.constantFrom(
          ...'ABcdefzxZH|:[](){}<>/^_=,\'"!+~.%\\-*#&`$ \n123408'.split(''),
          'K:G\n',
          'M:3/4\n',
          'L:1/4\n',
          'Q:1/4=90\n',
          'T:x\n',
          '\nw: ',
          '\nw: a-b _ | 1. ',
          '[K:',
          '[M:C|]',
          '"^',
          '(3',
          '[1',
          ':|',
          '|]',
        ),
        { maxLength: 80 },
      )
      .map((parts) => parts.join('')),
  );

  it('[student] is shown the same as the author saw: what a view keeps reads the same again', () => {
    fc.assert(
      fc.property(anyAbc, (abc) => {
        const read = readMusic(abc);
        const again = readMusic(read.abc);
        expect(again.music).toEqual(read.music);
        expect(again.abc).toBe(read.abc);
        // Whatever it was, it can be drawn.
        for (const { value, dots, length } of notesOf(read.music?.lines.flat() ?? [])) {
          expect([1, 2, 4, 8, 16, 32, 64]).toContain(value);
          expect(dots).toBeLessThanOrEqual(2);
          expect(length).toBeGreaterThan(0);
          expect(length).toBeLessThan(10);
        }
      }),
      { numRuns: 2000 },
    );
  });

  it.each(['[', '[K:', '!', '"', '(', '{', '+', 'A', 'w: -', '\n', '[A', '|:', '_', "'"])(
    '[host] reads the longest notation in no time: %s again and again',
    (part) => {
      const abc = part.repeat(Math.floor(MAX_MUSIC_LENGTH / part.length));
      const from = performance.now();
      readMusic(abc);
      expect(performance.now() - from).toBeLessThan(1000);
    },
  );
});
