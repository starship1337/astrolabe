/**
 * Music an author writes (`<astl-music>`) in the authoring kit: what a notation says (`musicText`), the card of music and
 * the changes it makes, `insertMusic` over any adapter, and where the kit reads a source: ids, lists of children, the
 * scanner and help texts. The browser tests (`editor-tiptap/src/music.browser.test.ts`) drive the same through the
 * built-in surface.
 */
import { type EditorAdapter, type EditorInsertOptions, MUSIC_KINDS, type MusicKind } from '@astl/core';
import { createEngine } from '@astl/engine';
import { describe, expect, it } from 'vitest';
import { choiceDefinition } from '../../components/src/choice/definition.js';
import { choiceEditor } from '../../components/src/choice/editor.js';
import { createAuthoring, insertMusic } from './authoring.js';
import { helpFormatted, helpText } from './help.js';
import type { InspectorFieldModel, InspectorModel } from './inspect.js';
import { scanElements } from './scan.js';

const engine = createEngine({ components: [choiceDefinition], secret: 'editor-preview-only-key' });
const authoring = (locale: string) => createAuthoring({ engine, descriptors: [choiceEditor], locale });
const [en, pl] = [authoring('en'), authoring('pl')];

const SCALE = 'M:3/4\nL:1/4\nK:C\nC D E |]';
const RHYTHM = 'M:2/4\nL:1/4\nB z |]';
/** A notation with what a source escapes in it: a crescendo's sign, which it does not draw, and an "and". */
const BROKEN = 'L:1/4\nK:C\nC < D E\nw: one & two';
const music = (notation: string, more = '') => `<astl-music id="m1"${more}>${notation}</astl-music>`;
const field = (model: InspectorModel | null, name: string): InspectorFieldModel | undefined =>
  model?.fields.find((one) => 'name' in one && one.name === name);

describe('Authoring.musicText', () => {
  it('says what music there is in the language asked for, whatever the author speaks', () => {
    for (const kit of [en, pl]) {
      expect(kit.musicText(SCALE, 'staff', 'en')).toBe(
        'Music, treble clef, C major, 3/4 time. Quarter notes C, D, E',
      );
      expect(kit.musicText(SCALE, 'staff', 'pl')).toBe(
        'Nuty, klucz wiolinowy, C-dur, metrum 3/4. Ćwierćnuty c, d, e',
      );
      expect(kit.musicText(RHYTHM, 'rhythm', 'en')).toBe('Rhythm, 2/4 time. Quarter note, quarter rest');
      expect(kit.musicText('M:3/4', 'inline', 'pl')).toBe('3/4');
    }
    for (const nothing of ['', ' \n ', 'M:3/4 only', 'T:A title'])
      expect(en.musicText(nothing, 'staff', 'en'), nothing).toBe('');
  });
});

describe('the card of music', () => {
  it('Given music, Then it has its look, its notation with the music under it, and its alt text over the made one', () => {
    const model = en.inspect(music(SCALE, ' alt="A scale"'));
    expect([model?.tag, model?.id, model?.label, model?.icon]).toEqual([
      'astl-music',
      'm1',
      'Music',
      'music',
    ]);
    expect(model?.fields.map((one) => [one.kind, 'name' in one && one.name])).toEqual([
      ['attribute', 'kind'],
      ['music', 'music'],
      ['attribute', 'alt'],
    ]);
    expect(field(model, 'music')).toMatchObject({ value: SCALE, look: 'staff', alt: 'A scale' });
    expect(field(model, 'alt')).toMatchObject({
      value: 'A scale',
      placeholder: en.musicText(SCALE, 'staff', 'en'),
      multiline: true,
    });
  });

  it('writes no look for a staff, which music has without one, and reads one it does not know as a staff', () => {
    const options = (model: InspectorModel | null) => {
      const kind = field(model, 'kind');
      return kind?.kind === 'attribute' && kind.control === 'select' ? kind : null;
    };
    expect(options(en.inspect(music(SCALE)))?.options.map(({ value }) => value)).toEqual([
      '',
      'rhythm',
      'inline',
    ]);
    const looks = (kind: string) => {
      const model = en.inspect(music(SCALE, kind));
      const notation = field(model, 'music');
      return [options(model)?.value, notation?.kind === 'music' && notation.look];
    };
    expect(looks('')).toEqual(['', 'staff']);
    expect(looks(' kind="staff"')).toEqual(['', 'staff']);
    expect(looks(' kind="rhythm"')).toEqual(['rhythm', 'rhythm']);
    expect(looks(' kind="inline"')).toEqual(['inline', 'inline']);
    expect(looks(' kind="opera"')).toEqual(['', 'staff']);
  });

  it('Given the document, Then the description is in the language of its place, and there is none for nothing to draw', () => {
    const says = (html: string, source?: string) => {
      const notation = field(en.inspect(html, source), 'music');
      return notation?.kind === 'music' ? notation.alt : null;
    };
    const plain = music(SCALE);
    const [english, polish] = [en.musicText(SCALE, 'staff', 'en'), en.musicText(SCALE, 'staff', 'pl')];
    expect(says(plain)).toBe(english);
    expect(says(plain, `<astl-doc lang="pl"><p>${plain}</p></astl-doc>`)).toBe(polish);
    expect(says(plain, `<astl-doc lang="pl"><p lang="en">${plain}</p></astl-doc>`)).toBe(english);
    const own = music(SCALE, ' lang="pl"');
    expect(says(own, `<astl-doc lang="en"><p>${own}</p></astl-doc>`)).toBe(polish);
    // As it is drawn: a rhythm names no notes.
    expect(says(music(RHYTHM, ' kind="rhythm"'))).toBe(en.musicText(RHYTHM, 'rhythm', 'en'));
    // Its own words say nothing about a picture that is not there.
    expect(says(music('T:A title', ' alt="A song"'))).toBe('');
  });

  it('Given a change, Then the notation is the whole content, line by line and escaped, and the rest stays as written', () => {
    const before = music(SCALE, " class='wide' alt='A scale'");
    const after = en.update(before, { kind: 'text', value: BROKEN });
    const escaped = BROKEN.replace('&', '&amp;').replace('<', '&lt;');
    expect(after).toBe(`<astl-music id="m1" class='wide' alt='A scale'>${escaped}</astl-music>`);
    expect(field(en.inspect(after), 'music')).toMatchObject({ value: BROKEN });
    expect(en.update(before, { kind: 'attribute', name: 'kind', value: 'rhythm' })).toContain(
      ' kind="rhythm">',
    );
    expect(en.update(music(SCALE, ' kind="rhythm"'), { kind: 'attribute', name: 'kind', value: null })).toBe(
      music(SCALE),
    );
  });

  it('counts lines as its problems do: from the first one with something in it', () => {
    const notation = '\n   \n\nM:3/4\nK:C\nC D H|\n';
    const source = `<astl-doc lang="en"><p>${music(notation)}</p></astl-doc>`;
    const shown = field(en.inspect(music(notation), source), 'music');
    expect(shown).toMatchObject({ value: 'M:3/4\nK:C\nC D H|\n' });
    const issue = en.validate(source).issues.find(({ code }) => code === 'MUSIC_SIGN');
    expect(issue?.at).toMatchObject({ element: 'm1' });
    const line = Number(issue?.params?.line);
    expect(shown?.kind === 'music' && shown.value.split('\n')[line - 1]).toBe('C D H|');
  });
});

describe('insertMusic', () => {
  const insert = (kind?: MusicKind) => {
    const source = `<astl-doc lang="en"><p>${music(SCALE).replace('m1', 'music-1')}</p></astl-doc>`;
    const inserted: [string, EditorInsertOptions | undefined][] = [];
    const adapter = {
      getSource: () => source,
      insert: (html: string, options?: EditorInsertOptions) => inserted.push([html, options]),
    } as unknown as EditorAdapter;
    return { html: insertMusic(adapter, kind), inserted };
  };

  it('Given an adapter, Then the music goes in as a block, alone where only text stands, with the first free id', () => {
    const { html, inserted } = insert();
    expect(html).toMatch(/^<astl-music id="music-2">M:4\/4\n[^<]+<\/astl-music>$/);
    expect(inserted).toEqual([[`<figure>${html}</figure>`, { inline: html }]]);
    expect(insert('rhythm').html).toMatch(/^<astl-music id="music-2" kind="rhythm">/);
  });

  it('puts what is for a line of text in that line', () => {
    const { html, inserted } = insert('inline');
    expect(html).toBe('<astl-music id="music-2" kind="inline">M:3/4</astl-music>');
    expect(inserted).toEqual([[html, undefined]]);
  });

  it('puts in what can be drawn, with nothing to report', () => {
    for (const kind of MUSIC_KINDS) {
      const { html } = insert(kind);
      const { issues } = engine.validate(`<astl-doc lang="en"><p>${html}</p></astl-doc>`);
      expect(
        issues.map(({ code }) => code),
        kind,
      ).toEqual(['NO_COMPONENTS']);
      const model = en.inspect(html);
      expect(field(model, 'music'), kind).toMatchObject({ look: kind });
      expect(field(model, 'music'), kind).not.toMatchObject({ alt: '' });
    }
  });
});

describe('a source with music', () => {
  const OPTION = music(SCALE);
  const CHOICE = `<astl-choice id="q1"><astl-prompt>Which one?</astl-prompt><astl-option id="a" correct>${OPTION}</astl-option><astl-option id="b">${music(RHYTHM, ' alt="Clap it"').replace('m1', 'm2')} or not</astl-option></astl-choice>`;

  it("is scanned with all of it, a component's own too, each after what holds it", () => {
    const source = `<astl-doc lang="en"><p>${OPTION}</p><figure>${OPTION}</figure>${CHOICE}<table><tr><td>${OPTION}</td></tr></table></astl-doc>`;
    const found = scanElements(source);
    expect(found.map(({ tag }) => tag)).toEqual([
      'astl-music',
      'astl-music',
      'astl-choice',
      'astl-music',
      'astl-music',
      'astl-music',
    ]);
    for (const { tag, start, end } of found)
      if (tag === 'astl-music')
        expect(source.slice(start, end)).toMatch(/^<astl-music [\s\S]*<\/astl-music>$/);
  });

  it('gets ids where it lacks one, and the question keeps its own', () => {
    const source = `<astl-doc lang="en">${CHOICE.replace(' id="m1"', '')}<p>${music(SCALE).replace('m1', '')}</p></astl-doc>`;
    const out = en.assignIds(source);
    expect(scanElements(out).map(({ id }) => id)).toEqual(['q1', 'music-1', 'm2', 'music-2']);
    expect(en.assignIds(out)).toBe(out);
    const codes = en.validate(out).issues.map(({ code }) => code);
    expect(codes.filter((code) => code.startsWith('ID_'))).toEqual([]);
  });

  it('is said by its words in a list of children, in the language of the exercise: never by its notation', () => {
    const list = (kit: ReturnType<typeof authoring>, source?: string) =>
      kit
        .inspect(CHOICE, source)
        ?.fields.flatMap((one) => (one.kind === 'child-flag' ? one.children.map(({ label }) => label) : []));
    expect(list(en)).toEqual([en.musicText(SCALE, 'staff', 'en'), 'Clap it or not']);
    expect(list(en, `<astl-doc lang="pl">${CHOICE}</astl-doc>`)).toEqual([
      en.musicText(SCALE, 'staff', 'pl'),
      'Clap it or not',
    ]);
  });

  it('says nothing in the text field of a hint, which would drop it: the field says so', () => {
    const hint = `<p>Look ${OPTION} here.</p>`;
    expect(helpText(hint)).toBe('Look here.');
    expect(helpFormatted(hint, false)).toBe(true);
  });
});
