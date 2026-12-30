/**
 * Music (`@astl/core/music`) in words: the description of an `astl-music` whose author wrote none, for whoever does not
 * see it. It says what is drawn: the clef, the key and the metre, then, where there are few of them, the notes bar by
 * bar, else how many bars there are, and what is written over the notes and sung to them. A note goes by its name, as
 * the language calls it, without its octave.
 */
import type { MusicKind, Translate } from '@astl/core';
import {
  isMusicNote,
  type Music,
  type MusicHead,
  type MusicKey,
  type MusicMetre,
  type MusicNote,
  type MusicSign,
  type MusicValue,
} from '@astl/core/music';
import { sentences, shortened } from './sentences.js';

/** The words of these descriptions, beside the messages of the engine's issues. */
export const MUSIC_NAMESPACE = 'astl.music';

/** How many notes and rests are told one by one: more of them nobody listens to. */
const MOST_NOTES = 16;

const LETTERS = 'CDEFGAB';
/** The sharps in the order a key has them; its flats go the other way. */
const SHARPS = 'FCGDAEB';
/** The words for an accidental, by how many half steps it raises its note. */
const ACCIDENTALS: Readonly<Record<string, string>> = {
  '2': '.sharp2',
  '1': '.sharp',
  '0': '.natural',
  '-1': '.flat',
  '-2': '.flat2',
};

/** Notes or rests of one kind that follow each other, told together: `quarter notes D, G, A`. */
interface Run {
  readonly as: MusicValue;
  readonly type: MusicNote['type'] | 'bar';
  /** Each held on into the next note, where none is called by its name. */
  readonly tied: boolean;
  readonly names: string[];
}

class Teller {
  constructor(
    private readonly music: Music,
    private readonly kind: MusicKind,
    private readonly t: Translate,
  ) {}

  tell(): readonly string[] {
    const { music, t } = this;
    const { clef, key, metre, lines } = music;
    const staff = this.kind === 'staff';
    const signs = lines.flat();
    const notes = signs.filter(isMusicNote);
    const bars = this.#bars(signs).map((said) => said.join(', '));
    const about = [
      ...(staff ? [t(`clef.${clef}`), ...this.#key(key)] : []),
      ...(metre === null ? [] : [this.#metre(metre)]),
      ...this.#tempo(),
    ];
    if (this.kind === 'inline') {
      const said = [...about, ...bars];
      // What a metre alone is, the sentence says: "in 3/4 time".
      return said.length === 1 && metre !== null ? [`${metre.beats}/${metre.unit}`] : said;
    }
    const few = notes.length <= MOST_NOTES;
    if (!few) about.push(t('bars', { count: bars.length }));
    return [
      [t(staff ? 'staff' : 'rhythm'), ...about].join(', '),
      ...(few && bars.length > 1
        ? bars.map((said, i) => this.#said(t('bar', { number: i + 1 }), said))
        : few
          ? bars
          : []),
      ...this.#over(notes),
      ...this.#sung(notes),
    ];
  }

  #said(what: string, said: string): string {
    return this.t('said', { what, said });
  }

  // -------------------------------------------------------------------------------------------------- how it begins

  #name(letter: string, accidental: number | null): string {
    return this.t(`name${accidental === null ? '' : (ACCIDENTALS[accidental] ?? '')}`, { letter });
  }

  #key(key: MusicKey | null): readonly string[] {
    if (key === null) return [];
    const { fifths, tonic, mode } = key;
    if (mode !== '') {
      const name = this.#name(tonic.charAt(0), tonic.length === 1 ? null : tonic.endsWith('#') ? 1 : -1);
      // A major key is called with a capital letter where notes have small ones.
      const called = mode === 'major' ? name.charAt(0).toUpperCase() + name.slice(1) : name;
      return [this.t(`key.${mode}`, { name: called })];
    }
    if (fifths === 0) return [];
    const letters = [...SHARPS];
    if (fifths < 0) letters.reverse();
    const names = letters.slice(0, Math.abs(fifths)).map((letter) => this.#name(letter, Math.sign(fifths)));
    return [this.t('key', { names: names.join(', ') })];
  }

  #metre({ beats, unit }: MusicMetre): string {
    return this.t('metre', { metre: `${beats}/${unit}` });
  }

  #tempo(): readonly string[] {
    const { tempo } = this.music;
    if (tempo === null) return [];
    const { text, beat } = tempo;
    const beats = beat === null ? [] : [`${this.#value(beat, 'note', 1)} = ${beat.perMinute}`];
    return [this.t('tempo', { text: [...(text === '' ? [] : [text]), ...beats].join(', ') })];
  }

  // ------------------------------------------------------------------------------------------------------- the notes

  /** What a note or a rest is drawn as, in the number that `count` of them take. */
  #value({ value, dots }: MusicValue, type: Run['type'], count: number): string {
    if (type === 'bar') return this.t('rest.bar');
    const what = this.t(`${type}.${value}`, { count });
    return dots === 0 ? what : this.t(`dots.${dots}`, { what });
  }

  /** The notes on one stem, from the lowest. */
  #heads(heads: readonly MusicHead[]): string {
    const all = heads.every(({ tied }) => tied);
    const names = heads.map(({ step, accidental, tied }) => {
      const name = this.#name(LETTERS.charAt(((step % 7) + 7) % 7), accidental);
      return tied && !all ? this.t('tied', { name }) : name;
    });
    const name = names.join('-');
    return all ? this.t('tied', { name }) : name;
  }

  #run({ as, type, tied, names }: Run): string {
    const count = names.length;
    if (type === 'note' && this.kind === 'staff')
      return `${this.#value(as, type, Math.min(count, 2))} ${names.join(', ')}`;
    const one = this.#value(as, type, count);
    const what = count === 1 ? one : this.t('several', { count, what: one });
    return tied ? this.t('tied', { name: what }) : what;
  }

  /** What is in each bar, its notes and the signs among them; the notes of a tuplet in brackets. */
  #bars(signs: readonly MusicSign[]): readonly (readonly string[])[] {
    const { t } = this;
    const staff = this.kind === 'staff';
    const bars: string[][] = [];
    let bar: string[] = [];
    let any = false;
    let runs: Run[] = [];
    let tuplet: { readonly number: number; left: number } | null = null;
    const tellRuns = (): void => {
      const said = runs.map((run) => this.#run(run));
      runs = [];
      if (said.length === 0) return;
      if (tuplet === null) bar.push(...said);
      else bar.push(t('tuplet.of', { tuplet: t('tuplet', { count: tuplet.number }), said: said.join(', ') }));
    };
    const endBar = (): void => {
      tellRuns();
      // Signs without notes go with the bar before them, or with the first one.
      const before = any ? undefined : bars.at(-1);
      if (before !== undefined) before.push(...bar);
      else if (any) bars.push(bar);
      else return;
      bar = [];
      any = false;
    };
    for (const sign of signs) {
      if (isMusicNote(sign)) {
        any = true;
        if (sign.tuplet !== null) {
          tellRuns();
          tuplet = { number: sign.tuplet.number, left: sign.tuplet.count };
        }
        const type = sign.rest === 'bar' ? 'bar' : sign.type;
        const tied = !staff && sign.heads.some((head) => head.tied);
        const last = runs.at(-1);
        const goesOn =
          last?.type === type &&
          last.tied === tied &&
          last.as.value === sign.value &&
          last.as.dots === sign.dots;
        const name = sign.type === 'note' ? this.#heads(sign.heads) : '';
        if (sign.rest === 'hidden') tellRuns();
        else if (goesOn) last.names.push(name);
        else runs.push({ as: sign, type, tied, names: [name] });
        if (tuplet !== null && --tuplet.left === 0) {
          tellRuns();
          tuplet = null;
        }
      } else if (sign.type === 'bar') {
        tellRuns();
        if (sign.ends) bar.push(t('repeat'));
        endBar();
        if (sign.starts) bar.push(t('repeat.start'));
      } else if (sign.type === 'ending') {
        tellRuns();
        bar.push(t('ending', { label: sign.label.replace(/\.$/, '') }));
      } else if (sign.type === 'metre') {
        tellRuns();
        bar.push(this.#metre(sign));
      } else if (staff) {
        tellRuns();
        bar.push(...(sign.type === 'clef' ? [t(`clef.${sign.clef}`)] : this.#key(sign)));
      }
    }
    endBar();
    return bars.length === 0 && bar.length > 0 ? [bar] : bars;
  }

  // ------------------------------------------------------------------------------------------------------- the words

  /** The chords and the words over the notes, one after another. */
  #over(notes: readonly MusicNote[]): readonly string[] {
    const over = notes.flatMap(({ above }) => above.map(({ text }) => text)).filter((text) => text !== '');
    return over.length === 0 ? [] : [this.#said(this.t('above'), over.join(', '))];
  }

  /** What is sung, a verse after another, its syllables put together. */
  #sung(notes: readonly MusicNote[]): readonly string[] {
    const { t } = this;
    const verses = Math.max(0, ...notes.map(({ words }) => words.length));
    return Array.from({ length: verses }, (_, verse) => {
      const text = notes
        .map(({ words }) => words[verse])
        .map((one) => (one == null ? '' : one.text === '' || one.hyphen ? one.text : `${one.text} `));
      const what = verses === 1 ? t('words') : t('verse', { number: verse + 1 });
      return [
        what,
        text
          .join('')
          .replace(/\s+/g, ' ')
          .replace(/[\s,;:]+$/, '')
          .trim(),
      ] as const;
    }).flatMap(([what, text]) => (text === '' ? [] : [this.#said(what, text)]));
  }
}

/** What music shows in words of the namespace `astl.music` (`t`); in a line of text no sentence but a part of one. */
export function musicText(music: Music, kind: MusicKind, lang: string, t: Translate): string {
  const said = new Teller(music, kind, t).tell();
  return kind === 'inline' ? shortened(said.join(', ')) : sentences(said, lang);
}
