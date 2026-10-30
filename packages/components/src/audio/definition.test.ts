import { compareCatalogs } from '@astrolabe/core';
import { leakProbe } from '@astrolabe/engine';
import { describe, expect, it } from 'vitest';
import { conformanceEngine } from '../testing/fixtures.js';
import { audioManifest } from './manifest.js';
import { audioMessages } from './messages.js';

const engine = conformanceEngine();
const FILE = 'https://media.example.org/bakery.mp3';
const doc = (body: string, lang = 'en') => `<astl-doc lang="${lang}">${body}</astl-doc>`;
const audio = (inner = '', attributes = `src="${FILE}"`) =>
  `<astl-audio id="a1" ${attributes}>${inner}</astl-audio>`;
const codes = (body: string) =>
  engine.validate(doc(body)).issues.map((i) => `${i.code} ${i.severity} ${i.at.path}`);

describe('audio validation', () => {
  it('takes a file alone, or with a title and one transcript', () => {
    expect(codes(audio())).toEqual([]);
    expect(
      codes(audio('<astl-transcript>Anna: Hello!</astl-transcript>', `label="At the bakery" src="${FILE}"`)),
    ).toEqual([]);
  });

  it('leaves the file, one transcript at most and plain text to the engine', () => {
    expect(codes(audio('', ''))).toEqual(['ATTRIBUTE_REQUIRED error astl-doc > astl-audio#a1']);
    expect(codes(audio('<astl-transcript>a</astl-transcript><astl-transcript>b</astl-transcript>'))).toEqual([
      'CHILD_COUNT error astl-doc > astl-audio#a1',
    ]);
    expect(codes(audio('<astl-transcript>Anna: <strong>Hello!</strong></astl-transcript>'))).toEqual([
      'ELEMENT_REMOVED warning astl-doc > astl-audio#a1 > astl-transcript[1] > strong[1]',
    ]);
    expect(
      codes(`${audio()}<p>Text <astl-transcript>Hello</astl-transcript></p>`).map((c) => c.split(' ')[0]),
    ).toEqual(['CHILD_OUTSIDE']);
  });

  it('reports a transcript with nothing in it', () => {
    expect(codes(audio('<astl-transcript>\n   \n</astl-transcript>'))).toEqual([
      'AUDIO_TRANSCRIPT_EMPTY error astl-doc > astl-audio#a1 > astl-transcript[1]',
    ]);
  });
});

describe('audio compile', () => {
  it('keeps the lines of the transcript as written, without the indentation and blank lines around them', async () => {
    const transcript = '\n    Anna: Good morning!\n    Baker: Hello.\n\n    Anna: Two rolls, please.  \n  ';
    const source = doc(
      audio(`<astl-transcript>${transcript}</astl-transcript>`, `label="At the bakery" src="${FILE}"`),
    );
    const result = await engine.compile(source);
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    expect(result.view).toMatch(
      new RegExp(
        `<astl-audio id="k[a-z2-7]{16}" v="1" label="At the bakery" src="${FILE}"><astl-transcript>Anna: Good morning!\nBaker: Hello.\n\nAnna: Two rolls, please.</astl-transcript></astl-audio>`,
      ),
    );
    expect([result.key.slots, result.key.groups]).toEqual([{}, []]);
    expect(result.metadata).toMatchObject({ slots: 0, maxScore: 0, elements: { 'astl-audio': 1 } });
    expect(leakProbe(source, result.view, engine.manifests)).toEqual([]);
  });
});

describe('audio messages', () => {
  const [en, pl] = audioMessages;

  it('are complete in English and Polish', () => {
    if (en === undefined || pl === undefined) throw new Error('missing catalog');
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of audioManifest.issues) {
      expect(en.messages[code], code).toBeDefined();
      expect(pl.messages[code], code).toBeDefined();
    }
  });

  it('render issues in the UI locale', () => {
    const [issue] = engine.validate(doc(audio('<astl-transcript> </astl-transcript>'))).issues;
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'en')).toBe(
      'Audio a1 has an empty transcript. Write what is said, or remove the transcript.',
    );
    expect(engine.describe(issue, 'pl')).toBe(
      'Nagranie a1 ma pustą transkrypcję. Wpisz, co słychać w nagraniu, albo usuń transkrypcję.',
    );
  });
});
