import { createI18n, type MusicKind } from '@astl/core';
import { readMusic } from '@astl/core/music';
import { describe, expect, it } from 'vitest';
import { engineMessages } from './messages.js';
import { MUSIC_NAMESPACE, musicText } from './music-text.js';

const i18n = createI18n({ catalogs: engineMessages });
const say = (abc: string, kind: MusicKind, lang: string): string => {
  const { music } = readMusic(abc);
  if (music === null) throw new Error(`nothing to draw: ${abc}`);
  return musicText(music, kind, lang, i18n.translator(lang, MUSIC_NAMESPACE));
};

const SONG = `M:3/4
L:1/4
K:G
Q:"Calmly" 1/4=80
"G"D G A | "D"B2 A | "C"G E G | "D"F3 |
w: Lit-tle fish, it swims a-long and on,
w: Lit-tle ship, it sails a-way from home;
"G"D G A | "D"B2 A | "D7"G2 F | "G"G3 |]
w: calls to all the waves: come with me!`;

describe('music in words', () => {
  it.each<readonly [string, MusicKind, string, string, string]>([
    [
      'a tune of a few bars',
      'staff',
      'M:3/4\nL:1/4\nK:G\nD G A | B2 A | F3 |]',
      'Music, treble clef, G major, 3/4 time. Bar 1: quarter notes D, G, A. Bar 2: half note B, quarter note A. Bar 3: dotted half note F',
      'Nuty, klucz wiolinowy, G-dur, metrum 3/4. Takt 1: ćwierćnuty d, g, a. Takt 2: półnuta h, ćwierćnuta a. Takt 3: półnuta z kropką f',
    ],
    [
      'notes without bars, as in a question about their names',
      'staff',
      'L:1/4\nC ^F _B =c ^^G __E _A _E',
      'Music, treble clef. Quarter notes C, F sharp, B flat, C natural, G double sharp, E double flat, A flat, E flat',
      'Nuty, klucz wiolinowy. Ćwierćnuty c, fis, b, c z kasownikiem, gisis, eses, as, es',
    ],
    [
      'a song, with more notes than anyone listens to: its bars, chords and words by verse',
      'staff',
      SONG,
      'Music, treble clef, G major, 3/4 time, tempo: Calmly, quarter note = 80, 8 bars. ' +
        'Above the notes: G, D, C, D, G, D, D7, G. ' +
        'Words of verse 1: Little fish, it swims along and on, calls to all the waves: come with me! ' +
        'Words of verse 2: Little ship, it sails away from home',
      'Nuty, klucz wiolinowy, G-dur, metrum 3/4, tempo: Calmly, ćwierćnuta = 80, 8 taktów. ' +
        'Nad nutami: G, D, C, D, G, D, D7, G. ' +
        'Słowa zwrotki 1: Little fish, it swims along and on, calls to all the waves: come with me! ' +
        'Słowa zwrotki 2: Little ship, it sails away from home',
    ],
    [
      'a rhythm, whatever the pitch of its notes',
      'rhythm',
      'M:4/4\nL:1/4\nK:D\nC D E/F/ G | [CE] G/A/ B z |]\nw: ta ta ti ti ta ta ti ti ta',
      'Rhythm, 4/4 time. Bar 1: 2 quarter notes, 2 eighth notes, quarter note. ' +
        'Bar 2: quarter note, 2 eighth notes, quarter note, quarter rest. Words: ta ta ti ti ta ta ti ti ta',
      'Rytm, metrum 4/4. Takt 1: 2 ćwierćnuty, 2 ósemki, ćwierćnuta. ' +
        'Takt 2: ćwierćnuta, 2 ósemki, ćwierćnuta, pauza ćwierćnutowa. Słowa: ta ta ti ti ta ta ti ti ta',
    ],
    [
      'every value and its rest',
      'rhythm',
      'L:1/4\nC4 C2 C C/ C/4 C/8 C/16 z4 z2 z z/ z/4 z/8 z/16',
      'Rhythm. Whole note, half note, quarter note, eighth note, sixteenth note, thirty-second note, ' +
        'sixty-fourth note, whole rest, half rest, quarter rest, eighth rest, sixteenth rest, thirty-second rest, ' +
        'sixty-fourth rest',
      'Rytm. Cała nuta, półnuta, ćwierćnuta, ósemka, szesnastka, trzydziestodwójka, sześćdziesięcioczwórka, ' +
        'pauza całonutowa, pauza półnutowa, pauza ćwierćnutowa, pauza ósemkowa, pauza szesnastkowa, ' +
        'pauza trzydziestodwójkowa, pauza sześćdziesięcioczwórkowa',
    ],
    [
      'many of a kind, in the plural their number takes',
      'rhythm',
      'L:1/8\nC C C C C z z z2 z2 z2 z2 z2 C3 C3',
      'Rhythm. 5 eighth notes, 2 eighth rests, 5 quarter rests, 2 dotted quarter notes',
      'Rytm. 5 ósemek, 2 pauzy ósemkowe, 5 pauz ćwierćnutowych, 2 ćwierćnuty z kropką',
    ],
    [
      'triplets, ties, several notes on a stem and a bar of silence',
      'staff',
      'M:2/4\nL:1/4\nK:F clef=bass\n(3C,/D,/E,/ F,- | F, [C,E,G,] | [C,-E,]2 | [C,G,]2 | Z |',
      'Music, bass clef, F major, 2/4 time. Bar 1: triplet (eighth notes C, D, E), quarter note F (tied). ' +
        'Bar 2: quarter notes F, C-E-G. Bar 3: half note C (tied)-E. Bar 4: half note C-G. Bar 5: rest for a whole bar',
      'Nuty, klucz basowy, F-dur, metrum 2/4. Takt 1: triola (ósemki c, d, e), ćwierćnuta f z łukiem. ' +
        'Takt 2: ćwierćnuty f, c-e-g. Takt 3: półnuta c z łukiem-e. Takt 4: półnuta c-g. Takt 5: pauza na cały takt',
    ],
    [
      'ties in a rhythm, where no note has a name',
      'rhythm',
      'M:2/4\nL:1/4\nC D- | D2 |',
      'Rhythm, 2/4 time. Bar 1: quarter note, quarter note (tied). Bar 2: half note',
      'Rytm, metrum 2/4. Takt 1: ćwierćnuta, ćwierćnuta z łukiem. Takt 2: półnuta',
    ],
    [
      'repeats, endings and changes in the middle',
      'staff',
      'M:2/4\nL:1/4\nK:C\n|: C D |1 E2 :|2 [M:3/4][K:Em] E3 | [K:bass] C, D, E, |',
      'Music, treble clef, C major, 2/4 time. Bar 1: start of a repeat, quarter notes C, D. ' +
        'Bar 2: ending 1, half note E, repeat. Bar 3: ending 2, 3/4 time, E minor, dotted half note E. ' +
        'Bar 4: bass clef, quarter notes C, D, E',
      'Nuty, klucz wiolinowy, C-dur, metrum 2/4. Takt 1: początek powtórki, ćwierćnuty c, d. ' +
        'Takt 2: zakończenie 1, półnuta e, powtórka. Takt 3: zakończenie 2, metrum 3/4, e-moll, półnuta z kropką e. ' +
        'Takt 4: klucz basowy, ćwierćnuty c, d, e',
    ],
    [
      'an old mode by the signs of its key',
      'staff',
      'K:Ddor\nD E',
      'Music, treble clef. Eighth notes D, E',
      'Nuty, klucz wiolinowy. Ósemki d, e',
    ],
    [
      'an old mode with flats',
      'staff',
      'K:Gdor\nD E',
      'Music, treble clef, key signature B flat. Eighth notes D, E',
      'Nuty, klucz wiolinowy, znaki przy kluczu b. Ósemki d, e',
    ],
    [
      'an old mode with sharps',
      'staff',
      'K:Emix\nD E',
      'Music, treble clef, key signature F sharp, C sharp, G sharp. Eighth notes D, E',
      'Nuty, klucz wiolinowy, znaki przy kluczu fis, cis, gis. Ósemki d, e',
    ],
    ['a metre in a sentence, which says what it is', 'inline', 'M:3/4', '3/4', '3/4'],
    ['a note in a sentence', 'inline', 'L:1/4\nC', 'quarter note', 'ćwierćnuta'],
    [
      'a few in a sentence',
      'inline',
      'L:1/4\nC/C/ C',
      '2 eighth notes, quarter note',
      '2 ósemki, ćwierćnuta',
    ],
    [
      'a clef and a key alone',
      'staff',
      'K:Bb bass',
      'Music, bass clef, B flat major',
      'Nuty, klucz basowy, B-dur',
    ],
    [
      'a room without a sign',
      'rhythm',
      'L:1/4\nC x C',
      'Rhythm. Quarter note, quarter note',
      'Rytm. Ćwierćnuta, ćwierćnuta',
    ],
  ])('tells %s', (_, kind, abc, en, pl) => {
    expect(readMusic(abc).problems).toEqual([]);
    expect(say(abc, kind, 'en')).toBe(en);
    expect(say(abc, kind, 'pl')).toBe(pl);
  });

  it('calls each key by its name', () => {
    const keys = (names: string, lang: string) =>
      names.split(' ').map((key) => say(`K:${key}`, 'staff', lang).split(', ')[2]);
    expect(keys('Cb Gb Db Ab Eb Bb F C G D A E B F# C#', 'pl').join(' ')).toBe(
      'Ces-dur Ges-dur Des-dur As-dur Es-dur B-dur F-dur C-dur G-dur D-dur A-dur E-dur H-dur Fis-dur Cis-dur',
    );
    expect(keys('Abm Ebm Bbm Fm Cm Gm Dm Am Em Bm F#m C#m G#m D#m A#m', 'pl').join(' ')).toBe(
      'as-moll es-moll b-moll f-moll c-moll g-moll d-moll a-moll e-moll h-moll fis-moll cis-moll gis-moll dis-moll ais-moll',
    );
    expect(keys('Bb F#', 'en')).toEqual(['B flat major', 'F sharp major']);
    expect(keys('Ebm C#m', 'en')).toEqual(['E flat minor', 'C sharp minor']);
  });

  it('names every note the same in every octave', () => {
    expect(say('C,,,, C, C c c c’'.replace('’', "'"), 'staff', 'en')).toBe(
      'Music, treble clef. Eighth notes C, C, C, C, C, C',
    );
  });

  it('is never longer than a description may be, in a sentence and by itself', () => {
    const words = `L:1/4\n${'C '.repeat(400)}\nw:${' longword'.repeat(400)}`;
    const long = say(words, 'staff', 'en');
    expect(long).toBe('Music, treble clef, 1 bar…');
    const inline = say(`L:1/4\n${'C D/ '.repeat(200)}`, 'inline', 'pl');
    expect(inline).toHaveLength(1000);
    expect(inline.endsWith('…')).toBe(true);
  });

  it('comes in the words of a host that adds a language', () => {
    const more = createI18n({
      catalogs: [
        ...engineMessages,
        { namespace: MUSIC_NAMESPACE, locale: 'de', messages: { metre: '{metre}-Takt' } },
      ],
    });
    const { music } = readMusic('M:3/4\nC');
    if (music === null) throw new Error('nothing to draw');
    // What it leaves out comes in English.
    expect(musicText(music, 'inline', 'de', more.translator('de', MUSIC_NAMESPACE))).toBe(
      '3/4-Takt, eighth note',
    );
  });
});
