/**
 * Music as its author writes it in an exercise (`astl-music`): a part of the ABC notation, version 2.1
 * (https://abcnotation.com/wiki/abc:standard:v2.1), read into the notes and signs that the engine checks and puts in
 * words and the player draws. No DOM.
 *
 * Reading never stops: what is no notation, or is not drawn here, is left out and told with its line, so that a slip in
 * one line leaves the exercise the rest of its music.
 *
 * Fields: `M:` metre, `L:` unit of length, `K:` key and clef, `Q:` tempo, `w:` words under the notes, on lines of their
 * own, the first three in brackets among the notes too. Those that say something about a tune (`X:`, `T:`, `C:` ...) are
 * read and not drawn: a title stands on the page. Notes with accidentals, octaves and lengths, several on one stem
 * (`[CEG]`), rests, dotted pairs (`>`, `<`), tuplets, ties and slurs, bar lines, repeats with their endings, chord names
 * and words over the notes (`"G"`, `"^clap"`). Notes written without a space between them share a beam.
 */

/** The longest notation, in UTF-16 units. */
export const MAX_MUSIC_LENGTH = 10_000;

export type MusicClef = 'treble' | 'bass';

/** What a note or a rest is drawn as: 1 is a whole note, 4 a quarter note, 64 the shortest; and its dots, 2 at most. */
export interface MusicValue {
  readonly value: number;
  readonly dots: number;
}

export interface MusicHead {
  /** Steps from middle C, which is `C` in the notation; `c` is 7. */
  readonly step: number;
  /** The accidental written before it: sharps above 0, flats below, 0 for a natural; null for none. */
  readonly accidental: number | null;
  /** Held on into the same note after it. */
  readonly tied: boolean;
}

/** What is sung to a note. */
export interface MusicSyllable {
  /** The number of a verse, before its first syllable: `1.`. */
  readonly number: string;
  /** Empty where the syllable before lasts on: its word goes on with a hyphen, or it is held. */
  readonly text: string;
  /** The word goes on with the next syllable. */
  readonly hyphen: boolean;
}

export interface MusicNote extends MusicValue {
  readonly type: 'note' | 'rest';
  /** The place among all notes and rests, from 0. */
  readonly at: number;
  /** The notes on its stem, the lowest first; none in a rest. */
  readonly heads: readonly MusicHead[];
  /** How long it sounds, in whole notes: in a tuplet not what it is drawn as. */
  readonly length: number;
  /** Written together with the next one: they share a beam where both have one. */
  readonly joined: boolean;
  /** A rest that takes its room without being seen, or one for a whole bar whatever the metre. */
  readonly rest: 'seen' | 'hidden' | 'bar';
  /** The first one of a tuplet: its number, and how many notes and rests are in it. */
  readonly tuplet: { readonly number: number; readonly count: number } | null;
  /** Written over it, a line for each: the name of a chord, or words. */
  readonly above: readonly { readonly text: string; readonly chord: boolean }[];
  /** What is sung to it, by verse. */
  readonly words: readonly (MusicSyllable | null)[];
}

export interface MusicBarLine {
  readonly type: 'bar';
  /** A thin line, two of them, a thin and a thick one, or a thick and a thin one. */
  readonly look: 'single' | 'double' | 'final' | 'heavy';
  /** Dots before it: here what came is played again; and after it: from here. */
  readonly ends: boolean;
  readonly starts: boolean;
}

/** An ending for one time only, from here on: `1.`, `2.`. */
export interface MusicEnding {
  readonly type: 'ending';
  readonly label: string;
}

export interface MusicMetre {
  readonly type: 'metre';
  readonly beats: number;
  readonly unit: number;
  /** Written as numbers, as C, or as C with a stroke. */
  readonly look: 'numbers' | 'common' | 'cut';
}

export interface MusicKey {
  readonly type: 'key';
  /** The sharps of the key, or its flats as a number below 0: 7 at most. */
  readonly fifths: number;
  /** The note it is named by, `F#`, `Bb`. */
  readonly tonic: string;
  /** Empty for the old modes, which are written and have no name here. */
  readonly mode: 'major' | 'minor' | '';
}

export interface MusicClefSign {
  readonly type: 'clef';
  readonly clef: MusicClef;
}

export type MusicSign = MusicNote | MusicBarLine | MusicEnding | MusicMetre | MusicKey | MusicClefSign;

/** Whether a sign is a note or a rest. */
export const isMusicNote = (sign: MusicSign): sign is MusicNote => 'heads' in sign;

export interface MusicTempo {
  readonly text: string;
  /** How many of which note in a minute; null for words alone. */
  readonly beat: (MusicValue & { readonly perMinute: number }) | null;
}

export interface Music {
  /** What it begins with: key and metre are null where the notation says none. */
  readonly clef: MusicClef;
  readonly key: MusicKey | null;
  readonly metre: MusicMetre | null;
  readonly tempo: MusicTempo | null;
  /** The lines of notes as they are written: each starts a line of music. */
  readonly lines: readonly (readonly MusicSign[])[];
  /** Slurs: the places of the first and the last note under each. */
  readonly slurs: readonly (readonly [from: number, to: number])[];
}

/**
 * What the author has to know. `sign`: no notation; `name`: `H`, the German and Polish name of `B`; `accidental`: a
 * sharp after its note; `unsupported`: notation that is not drawn here; `field`: a field that is not, or whose value
 * cannot be read; `length`: no note is that long; `quote`: text without its second quotation mark; `slur`: one that
 * does not end, or begin; `bar`: not as long as the metre says; `words`: more syllables than notes.
 */
export type MusicProblemKind =
  | 'sign'
  | 'name'
  | 'accidental'
  | 'unsupported'
  | 'field'
  | 'length'
  | 'quote'
  | 'slur'
  | 'bar'
  | 'words';

export interface MusicProblem {
  readonly kind: MusicProblemKind;
  /** The line, from 1, the first one with anything on it. */
  readonly line: number;
  /** What it is about, as written. */
  readonly sign: string;
  /** Of a bar that is too long or too short: its place in the line, from 1, how much is in it, and its metre. */
  readonly bar?: { readonly number: number; readonly has: number; readonly metre: MusicMetre };
}

export interface MusicReading {
  /** Null where nothing can be drawn. */
  readonly music: Music | null;
  readonly problems: readonly MusicProblem[];
  /** The notation as a view has it: what is drawn of it, without comments and blank lines. */
  readonly abc: string;
}

const VALUES: readonly number[] = [1, 2, 4, 8, 16, 32, 64];
/** Lengths are sums of parts of a whole note, thirds of them too: equal give or take less than any note is long. */
const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6;
/** How long a note drawn so is, in whole notes. */
export const lengthOf = ({ value, dots }: MusicValue): number => (2 - 2 ** -dots) / value;

/** The note as long as `length`, in whole notes, or where none is the longest that is shorter. */
function drawnAs(length: number): { readonly drawn: MusicValue; readonly exact: boolean } {
  for (const value of VALUES) {
    for (const dots of [2, 1, 0]) {
      const drawn = { value, dots };
      const least = lengthOf(drawn);
      if (near(least, length) || least < length) return { drawn, exact: near(least, length) };
    }
  }
  return { drawn: { value: 64, dots: 0 }, exact: false };
}

const ACCIDENTALS: Readonly<Record<string, number>> = { '^': 1, '^^': 2, _: -1, __: -2, '=': 0 };
const LETTERS = 'CDEFGAB';
/** The sharps of the major key on a note, and what a mode takes from them. */
const FIFTHS: Readonly<Record<string, number>> = { F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5 };
const MODES: ReadonlyMap<string, number> = new Map([
  ['', 0],
  ['maj', 0],
  ['ion', 0],
  ['m', -3],
  ['min', -3],
  ['aeo', -3],
  ['mix', -1],
  ['dor', -2],
  ['phr', -4],
  ['lyd', 1],
  ['loc', -5],
]);
/** How many notes the ones of a tuplet take the time of, by its number; three or two for the others, by the metre. */
const TUPLETS: Readonly<Record<string, number>> = { 2: 3, 3: 2, 4: 3, 6: 2, 8: 3 };

/** The fields that say something about a tune and are not part of its notes. */
const ABOUT: ReadonlySet<string> = new Set('ABCDFGHNORSTXZr');

/** A letter with its accidental and octaves; no instrument needs more of these. */
const NOTE = String.raw`(?:\^\^?|__?|=)?[A-Ga-g][',]{0,4}`;
const LENGTH = String.raw`(?<over>[1-9]\d*)?(?<halves>/*)(?<under>[1-9]\d*)?`;
/** What stands on a line of notes, one sign at a time. */
const SIGN = new RegExp(
  [
    String.raw`(?<space>\s+)`,
    // For the eye of whoever reads the notation, and `y`, room between notes, which find theirs here by themselves.
    '(?<nothing>`+|y\\d*|\\$)',
    '"(?<text>[^"]*)(?<quote>"?)',
    String.raw`\[(?<field>[A-Za-z]):(?<value>[^[\]]*)\]`,
    String.raw`(?<hidden>\[\|\])`,
    String.raw`\[(?<ending>\d[\d,-]*)`,
    String.raw`(?<bar>\[?\|[|\]:]*|:[|\]:]+)(?<label>\d[\d,-]*)?`,
    String.raw`\((?<tuplet>\d)(?::(?<time>\d?))?(?::(?<count>\d?))?`,
    '(?<uneven>>+|<+)',
    String.raw`(?<bars>[ZX])(?<number>\d*)`,
    String.raw`(?:(?<rest>[zx])|(?<note>${NOTE})|\[(?<chord>[^[\]|]*)\])${LENGTH}(?<tie>-?)`,
    '(?<slur>[()])',
    '(?<name>[Hh])',
    '(?<accidental>[#♯♭♮])',
    // Ornaments, grace notes, dynamics, bows, a second voice.
    String.raw`(?<leftOut>![^!\s]+!|\+[^+\s]+\+|\{[^}]*\}?|[.~LMOPSTuv&])`,
    '(?<sign>.)',
  ].join('|'),
  'gsu',
);
/** A note of several on one stem: what is not one, between them, is a sign that is not read. */
const IN_CHORD = new RegExp(`(?<note>${NOTE})${LENGTH}(?<tie>-?)|(?<other>[^A-Ga-g^_=]+|.)`, 'gsu');
const WORD = /(?<text>(?:\\-|[^\s|*_-])+)(?<hyphen>-?)|(?<sign>[|*_-])/g;

type Groups = Readonly<Record<string, string | undefined>>;

/** A note as it is read: what comes after it may still change it. */
interface Draft {
  readonly type: MusicNote['type'];
  readonly at: number;
  readonly heads: readonly MusicHead[];
  readonly rest: MusicNote['rest'];
  readonly above: MusicNote['above'];
  readonly words: (MusicSyllable | null)[];
  /** As it is drawn, in whole notes, and what part of that it takes in its tuplet. */
  written: number;
  readonly part: number;
  tuplet: MusicNote['tuplet'];
  joined: boolean;
  /** Where it stands: its line, its bar and the notation itself. */
  readonly line: number;
  readonly bar: number;
  readonly sign: string;
}
type Sign = Draft | Exclude<MusicSign, MusicNote>;

/** The bar being read: the first of its notes, and whether it may be shorter than the metre, or anything. */
interface Bar {
  readonly number: number;
  readonly first: number;
  readonly part: boolean;
  any: boolean;
}

class Reader {
  readonly #problems: MusicProblem[] = [];
  readonly #kept: string[] = [];
  readonly #lines: Sign[][] = [];
  readonly #notes: Draft[] = [];
  readonly #slurs: (readonly [number, number])[] = [];
  /** Where the slurs begin that have not ended. */
  readonly #open: { readonly from: number; readonly line: number }[] = [];
  /** What holds now, and what the music began with, once it has. */
  #now: Pick<Music, 'clef' | 'key' | 'metre'> = { clef: 'treble', key: null, metre: null };
  #start: Pick<Music, 'clef' | 'key' | 'metre'> | null = null;
  #tempo: MusicTempo | null = null;
  #unit: number | null = null;
  /** Whether there is anything to draw besides notes. */
  #said = false;
  #line = 0;
  /** The signs of the line being read, and those that a field of its own line puts at the start of the next. */
  #signs: Sign[] | null = null;
  #waiting: Sign[] = [];
  /** What the next note gets: words over it, its part of an uneven pair, its tuplet. */
  #above: { readonly text: string; readonly chord: boolean }[] = [];
  #uneven = 1;
  #tuplet: { readonly number: number; readonly part: number; readonly count: number; left: number } | null =
    null;
  #bar: Bar = { number: 0, first: 0, part: true, any: false };
  #barsOnLine = 0;
  /** The first note the next words go to, those of the last ones, and which verse these were. */
  #unsung = 0;
  #sung: readonly Draft[] = [];
  #verse = -1;

  read(text: string): MusicReading {
    const lines = text.split(/\r\n?|\n/);
    const before = lines.findIndex((line) => line.trim() !== '');
    let goesOn = false;
    for (const [i, raw] of lines.entries()) {
      this.#line = i - before + 1;
      const line = raw.replace(/(^|[^\\])%.*$/, '$1').trim();
      if (line === '') continue;
      // `A:|` is a note at the end of a repeat.
      const [, name = '', value = ''] = /^([A-Za-z]):(?![|:])(.*)$/.exec(line) ?? [];
      if (name === '') {
        if (!goesOn) this.#startLine();
        goesOn = line.endsWith('\\');
        this.#verse = -1;
        this.#barsOnLine = 0;
        this.#readSigns(goesOn ? line.slice(0, -1) : line);
      } else if (name === 'w') this.#sing(value);
      else if (ABOUT.has(name) || !this.#readField(name, value.trim(), line)) continue;
      this.#kept.push(line);
    }
    this.#endBar(false);
    for (const { line } of this.#open) this.#tell('slur', '(', line);
    const music = {
      ...(this.#start ?? this.#now),
      tempo: this.#tempo,
      lines: this.#lines
        .filter((signs) => signs.length > 0)
        .map((signs) => signs.map((sign) => ('written' in sign ? this.#finish(sign) : sign))),
      slurs: this.#slurs,
    };
    return {
      music: this.#said || this.#notes.length > 0 ? music : null,
      problems: this.#problems.sort((a, b) => a.line - b.line),
      abc: this.#kept.join('\n'),
    };
  }

  /** Tells a problem, once for a line. */
  #tell(kind: MusicProblemKind, sign: string, line = this.#line, bar?: MusicProblem['bar']): void {
    const told = this.#problems.some(
      (one) => one.kind === kind && one.sign === sign && one.line === line && bar === undefined,
    );
    if (!told) this.#problems.push({ kind, line, sign, ...(bar === undefined ? {} : { bar }) });
    // With a note left out, or those of a second voice, nobody can say how long its bar is.
    if (kind === 'sign' || kind === 'name' || kind === 'quote' || sign === '&') this.#bar.any = true;
  }

  #startLine(): void {
    this.#signs = this.#waiting;
    this.#waiting = [];
    this.#lines.push(this.#signs);
  }

  /** From here on it is notes: what the fields said is what the music begins with. */
  #begin(): void {
    this.#start ??= this.#now;
  }

  /** What a field changes: in the middle of the music a sign says it. */
  #change(change: Partial<Pick<Music, 'clef' | 'key' | 'metre'>>, sign: Sign | null, among: boolean): void {
    this.#now = { ...this.#now, ...change };
    this.#said = true;
    if (this.#start !== null && sign !== null) (among ? this.#signs : this.#waiting)?.push(sign);
  }

  /** Reads a field, among the notes in brackets too. False where it cannot be read, or is not drawn. */
  #readField(name: string, value: string, written: string, among = false): boolean {
    const read =
      (name === 'K' && this.#readKey(value, among)) ||
      (name === 'M' && this.#readMetre(value, among)) ||
      (name === 'L' && this.#readUnit(value)) ||
      (name === 'Q' && this.#start === null && this.#readTempo(value));
    if (!read) this.#tell('field', written);
    return read;
  }

  #readUnit(value: string): boolean {
    const [unit, under = '1'] = /^1(?:\/(\d+))?$/.exec(value) ?? [];
    if (unit === undefined || !VALUES.includes(Number(under))) return false;
    this.#unit = 1 / Number(under);
    return true;
  }

  #readMetre(value: string, among: boolean): boolean {
    const [, beats, unit] = /^(\d{1,2})\/(\d+)$/.exec(value) ?? [];
    let metre: MusicMetre | null;
    if (value === 'none') metre = null;
    else if (value === 'C') metre = { type: 'metre', beats: 4, unit: 4, look: 'common' };
    else if (value === 'C|') metre = { type: 'metre', beats: 2, unit: 2, look: 'cut' };
    else if (Number(beats) > 0 && VALUES.includes(Number(unit)))
      metre = { type: 'metre', beats: Number(beats), unit: Number(unit), look: 'numbers' };
    else return false;
    this.#change({ metre }, metre, among);
    this.#bar.any ||= this.#notes.length > this.#bar.first;
    return true;
  }

  #readKey(value: string, among: boolean): boolean {
    let clef: MusicClef | undefined;
    const words = value.split(/\s+/).filter((word) => {
      const name = /^(?:clef=)?(treble|bass)$/.exec(word)?.[1];
      if (name !== undefined) clef = name as MusicClef;
      return name === undefined;
    });
    const found = /^(?:([A-G])([#b]?)([A-Za-z]*)|none|)$/.exec(words.join(''));
    if (found === null) return false;
    const [key, letter = '', sign = '', mode = ''] = found;
    if (clef !== undefined) this.#change({ clef }, { type: 'clef', clef }, among);
    if (letter === '') {
      // A clef alone leaves the key as it is.
      if (key === '' && clef !== undefined) return true;
      this.#change({ key: null }, { type: 'key', fifths: 0, tonic: '', mode: '' }, among);
      return true;
    }
    const less = MODES.get(mode.slice(0, 3).toLowerCase()) ?? Number.NaN;
    const fifths = (FIFTHS[letter] ?? 0) + (sign === '#' ? 7 : sign === 'b' ? -7 : 0) + less;
    if (!(Math.abs(fifths) <= 7)) return false;
    const read: MusicKey = {
      type: 'key',
      fifths,
      tonic: letter + sign,
      mode: less === 0 ? 'major' : less === -3 ? 'minor' : '',
    };
    this.#change({ key: read }, read, among);
    return true;
  }

  #readTempo(value: string): boolean {
    const text = /"([^"]*)"/.exec(value)?.[1]?.trim() ?? '';
    const beat = value.replace(/"[^"]*"/, '').trim();
    const [, over, under, perMinute] = /^(?:(\d+)\/(\d+)\s*=\s*)?(\d{1,3})$/.exec(beat) ?? [];
    if (beat === '') {
      if (text !== '') this.#tempo = { text, beat: null };
      return text !== '';
    }
    if (perMinute === undefined) return false;
    const { drawn, exact } = drawnAs(over === undefined ? this.#unitLength() : Number(over) / Number(under));
    if (exact) this.#tempo = { text, beat: { ...drawn, perMinute: Number(perMinute) } };
    return exact;
  }

  /** How long a letter alone is: what `L:` says, else by the metre it began with, less for one under three quarters. */
  #unitLength(): number {
    const { metre } = this.#start ?? this.#now;
    return this.#unit ?? (metre !== null && metre.beats / metre.unit < 0.75 ? 1 / 16 : 1 / 8);
  }

  /** The length written after a note, in letters. */
  #lengthIn({ over, halves = '', under }: Groups): number {
    return Number(over ?? 1) / Number(under ?? 2 ** halves.length);
  }

  #readSigns(text: string): void {
    /** A space, a bar line or a rest stands before: the next note shares no beam with the last one. */
    let apart = true;
    for (const found of text.matchAll(SIGN)) {
      const [written] = found;
      const g: Groups = found.groups ?? {};
      if (g.nothing !== undefined) continue;
      if (g.space !== undefined) apart = true;
      else if (g.text !== undefined) this.#write(g.text.trim(), written);
      else if (g.field !== undefined) {
        this.#begin();
        if (g.field === 'Q') this.#tell('field', written);
        else this.#readField(g.field, g.value?.trim() ?? '', written, true);
      } else if (g.bar !== undefined) {
        this.#barLine(g.bar);
        if (g.label !== undefined) this.#ending(g.label);
        apart = true;
      } else if (g.ending !== undefined) this.#ending(g.ending);
      else if (g.tuplet !== undefined) this.#startTuplet(g);
      else if (g.uneven !== undefined) this.#pair(g.uneven);
      else if (g.bars !== undefined) {
        // Several bars of silence have a sign of their own, which is not drawn here.
        if (Number(g.number || 1) !== 1) this.#tell('unsupported', written);
        this.#add('rest', [], 1 / this.#unitLength(), 'bar', written);
        apart = true;
      } else if (g.rest !== undefined) {
        this.#add('rest', [], this.#lengthIn(g), g.rest === 'x' ? 'hidden' : 'seen', written);
        apart = true;
      } else if (g.note !== undefined || g.chord !== undefined) {
        const { heads, length } = this.#headsOf(g);
        if (heads.length === 0) {
          this.#tell('sign', written);
          continue;
        }
        const last = this.#notes.at(-1);
        if (!apart && last !== undefined) last.joined = true;
        this.#add('note', heads, length * this.#lengthIn(g), 'seen', written);
        apart = false;
      } else if (g.slur === '(') this.#open.push({ from: this.#notes.length, line: this.#line });
      else if (g.slur !== undefined) this.#closeSlur();
      else if (g.name !== undefined) this.#tell('name', written);
      else if (g.accidental !== undefined) this.#tell('accidental', written);
      else this.#tell(g.sign === undefined ? 'unsupported' : 'sign', written);
    }
  }

  /** The notes on one stem, from the lowest, and how long the first of them is. */
  #headsOf({ note, chord, tie }: Groups): { readonly heads: readonly MusicHead[]; readonly length: number } {
    const heads: MusicHead[] = [];
    let length: number | null = note === undefined ? null : 1;
    const add = (written: string, tied: boolean): void => {
      const [, sign, letter = '', octaves = ''] = /^([\^_=]*)(.)([',]*)$/.exec(written) ?? [];
      const higher = letter === letter.toLowerCase() ? 1 : 0;
      const octave = [...octaves].reduce((sum, mark) => sum + (mark === "'" ? 1 : -1), higher);
      const step = LETTERS.indexOf(letter.toUpperCase()) + 7 * octave;
      heads.push({ step, accidental: ACCIDENTALS[sign ?? ''] ?? null, tied });
    };
    if (note !== undefined) add(note, tie === '-');
    for (const { groups = {} } of (chord ?? '').matchAll(IN_CHORD)) {
      const g: Groups = groups;
      if (g.note === undefined) {
        const other = g.other?.trim() ?? '';
        if (other !== '') this.#tell('sign', other);
        continue;
      }
      length ??= this.#lengthIn(g);
      add(g.note, tie === '-' || g.tie === '-');
    }
    return { heads: heads.sort((a, b) => a.step - b.step), length: length ?? 1 };
  }

  /** A note or a rest, `letters` long. */
  #add(
    type: Draft['type'],
    heads: readonly MusicHead[],
    letters: number,
    rest: Draft['rest'],
    sign: string,
  ): void {
    this.#begin();
    const tuplet = rest === 'bar' ? null : this.#tuplet;
    const note: Draft = {
      type,
      at: this.#notes.length,
      heads,
      rest,
      above: this.#above,
      words: [],
      written: letters * this.#unitLength() * this.#uneven,
      part: tuplet?.part ?? 1,
      tuplet: tuplet !== null && tuplet.left === tuplet.count ? tuplet : null,
      joined: false,
      line: this.#line,
      bar: this.#bar.number,
      sign,
    };
    this.#above = [];
    this.#uneven = 1;
    if (tuplet !== null && --tuplet.left === 0) this.#tuplet = null;
    if (rest === 'bar') this.#bar.any = true;
    this.#notes.push(note);
    this.#signs?.push(note);
  }

  /** The note as it is drawn. */
  #finish({ line, bar: _, sign, written, part, tuplet, words, ...note }: Draft): MusicNote {
    const { drawn, exact } = drawnAs(note.rest === 'bar' ? 1 : written);
    if (!exact) this.#tell('length', sign, line);
    return {
      ...note,
      ...drawn,
      length: lengthOf(drawn) * part,
      tuplet: tuplet === null ? null : { number: tuplet.number, count: tuplet.count },
      words: Array.from(words, (word) => word ?? null),
    };
  }

  /** Words over the next note: the name of a chord, or with `^` anything else. */
  #write(text: string, written: string): void {
    if (!/".*"$/s.test(written)) this.#tell('quote', written);
    if (/^[_<>@]/.test(text)) this.#tell('unsupported', written);
    else if (text.startsWith('^')) this.#above.push({ text: text.slice(1).trim(), chord: false });
    else if (text !== '') this.#above.push({ text, chord: true });
  }

  /** `A>B`: the first half as long again and the second half as long; more of them divide by two again; `<` turns it. */
  #pair(sign: string): void {
    const last = this.#notes.at(-1);
    if (last === undefined) {
      this.#tell('sign', sign);
      return;
    }
    const short = 2 ** -sign.length;
    last.written *= sign.startsWith('>') ? 2 - short : short;
    this.#uneven = sign.startsWith('>') ? short : 2 - short;
  }

  #startTuplet({ tuplet = '', time, count }: Groups): void {
    const number = Number(tuplet);
    const { metre } = this.#now;
    const three = metre !== null && metre.unit === 8 && metre.beats > 3 && metre.beats % 3 === 0;
    const takes = Number(time) || (TUPLETS[tuplet] ?? (three ? 3 : 2));
    const long = Number(count) || number;
    if (number < 2) this.#tell('sign', `(${tuplet}`);
    else this.#tuplet = { number, part: takes / number, count: long, left: long };
  }

  #closeSlur(): void {
    const from = this.#open.pop()?.from;
    const to = this.#notes.length - 1;
    if (from === undefined || to < from) this.#tell('slur', ')');
    else if (to > from) this.#slurs.push([from, to]);
  }

  #ending(numbers: string): void {
    this.#begin();
    this.#signs?.push({
      type: 'ending',
      label: `${numbers.replace(/,(?=\d)/g, ', ').replace(/[,-]+$/, '')}.`,
    });
    this.#bar = { ...this.#bar, part: true };
  }

  #barLine(sign: string): void {
    this.#begin();
    const ends = sign.startsWith(':');
    const starts = sign.endsWith(':');
    const look = sign.startsWith('[')
      ? 'heavy'
      : sign.includes(']')
        ? 'final'
        : /^\|\|/.test(sign)
          ? 'double'
          : 'single';
    const plain = look === 'single' && !ends && !starts;
    const empty = this.#notes.length === this.#bar.first;
    this.#endBar(plain);
    // One bar line between two bars: the one that a line of the notation begins with is the last one's.
    if (!(plain && empty)) this.#signs?.push({ type: 'bar', look, ends, starts });
  }

  /** The bar ends, at a plain bar line or at another, where a part of one may stand on either side. */
  #endBar(plain: boolean): void {
    const { number, first, part, any } = this.#bar;
    const notes = this.#notes.slice(first);
    if (notes.length === 0) {
      if (!plain) this.#bar = { ...this.#bar, part: true };
      return;
    }
    this.#barsOnLine++;
    this.#bar = { number: number + 1, first: this.#notes.length, part: !plain, any: false };
    const { metre } = this.#now;
    if (metre === null || any) return;
    const has = notes.reduce((sum, note) => sum + note.written * note.part, 0) * metre.unit;
    if (near(has, metre.beats) || (has < metre.beats && (part || !plain))) return;
    this.#tell('bar', '', notes.at(-1)?.line, { number: this.#barsOnLine, has, metre });
  }

  /**
   * Words under the notes, a syllable each: from the first note without any on, or as another verse where the line
   * before was words too. Rests have none.
   */
  #sing(text: string): void {
    this.#verse++;
    if (this.#verse === 0) {
      this.#sung = this.#notes.slice(this.#unsung).filter(({ type }) => type === 'note');
      this.#unsung = this.#notes.length;
    }
    const notes = this.#sung;
    let at = 0;
    let bar = notes[0]?.bar ?? 0;
    let number = '';
    let hyphen = false;
    const put = (syllable: MusicSyllable | null): void => {
      const note = notes[at++];
      if (note === undefined) return;
      note.words[this.#verse] = syllable;
      bar = note.bar;
    };
    for (const { groups = {} } of text.matchAll(WORD)) {
      const g: Groups = groups;
      if (g.sign === '|') {
        bar++;
        while ((notes[at]?.bar ?? bar) < bar) at++;
      } else if (g.sign === '*') put(null);
      else if (g.sign !== undefined) {
        // Held, or after a hyphen still between two syllables.
        put({ number: '', text: '', hyphen: hyphen || g.sign === '-' });
      } else {
        let word = (g.text ?? '').replaceAll('\\-', '-').replaceAll('~', ' ');
        const [, verse, rest = ''] = at === 0 && number === '' ? (/^(\d+\.)\s*(.*)$/.exec(word) ?? []) : [];
        if (verse !== undefined) [number, word] = [verse, rest];
        if (word === '') continue;
        if (notes[at] === undefined) {
          this.#tell('words', word);
          return;
        }
        hyphen = g.hyphen === '-';
        put({ number, text: word, hyphen });
        number = '';
      }
    }
  }
}

/** Reads the notation of an `astl-music`; more than `MAX_MUSIC_LENGTH` of it is no music. */
export function readMusic(text: string): MusicReading {
  return text.length > MAX_MUSIC_LENGTH ? { music: null, problems: [], abc: '' } : new Reader().read(text);
}
