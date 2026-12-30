import { type AnswerKey, compareCatalogs, MAX_OPEN_ANSWER_LENGTH } from '@astl/core';
import { leakProbe } from '@astl/engine';
import { describe, expect, it } from 'vitest';
import { conformanceEngine } from '../testing/fixtures.js';
import { recordingManifest } from './manifest.js';
import { recordingMenuMessages } from './menu-messages.js';
import { recordingMessages } from './messages.js';

const engine = conformanceEngine();
const doc = (body: string, lang = 'en') => `<astl-doc lang="${lang}">${body}</astl-doc>`;
const recording = (attrs = '', prompt = 'Sing the refrain.') =>
  `<astl-recording id="song"${attrs}><astl-prompt>${prompt}</astl-prompt></astl-recording>`;
const found = (body: string) =>
  engine.validate(doc(body)).issues.map((i) => ({ code: i.code, severity: i.severity, path: i.at.path }));

async function compile(body: string, lang = 'en') {
  const result = await engine.compile(doc(body, lang));
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
}

describe('recording validation', () => {
  it('reports no question, or a blank one: a microphone alone never says what to sing into it', () => {
    expect(found(recording('', '<strong> </strong>'))).toEqual([
      {
        code: 'RECORDING_PROMPT_MISSING',
        severity: 'error',
        path: 'astl-doc > astl-recording#song > astl-prompt[1]',
      },
    ]);
    expect(found('<astl-recording id="song"></astl-recording>')).toEqual([
      { code: 'RECORDING_PROMPT_MISSING', severity: 'error', path: 'astl-doc > astl-recording#song' },
    ]);
    // The notes of a song as a picture say it.
    const notes = '<img src="https://assets.example.org/notes.svg" alt="Four notes" width="40" height="40">';
    expect(found(recording('', notes))).toEqual([]);
  });

  it('leaves manifest rules to the engine: the limit, the one question, no scoring', () => {
    const codes = (body: string) => found(body).map((i) => `${i.code} ${i.severity}`);
    for (const attrs of [' max="4"', ' max="601"', ' max="1.5"', ' max="1:30"'])
      expect(codes(recording(attrs)), attrs).toEqual(['ATTRIBUTE_INVALID error']);
    for (const attrs of [' max="5"', ' max="600"']) expect(codes(recording(attrs)), attrs).toEqual([]);
    expect(
      codes(
        '<astl-recording id="song"><astl-prompt>A</astl-prompt><astl-prompt>B</astl-prompt></astl-recording>',
      ),
    ).toEqual(['CHILD_COUNT error']);
    expect(codes(recording(' scoring="all-correct" points="2"'))).toEqual([
      'ATTRIBUTE_REMOVED warning',
      'ATTRIBUTE_REMOVED warning',
    ]);
  });
});

describe('recording slots', () => {
  it('gives one slot, the element id: in the key and the metadata, in no group, worth nothing', async () => {
    const result = await compile(recording(' max="90"'));
    const [id, ...rest] = Object.keys(result.key.slots);
    expect(rest).toEqual([]);
    expect(result.key.slots[id as string]).toEqual({
      kind: 'file',
      group: id,
      page: result.key.pages[0],
      key: {},
    });
    expect(result.key.groups).toEqual([]);
    expect(result.metadata).toMatchObject({ slots: 1, open: [id], groups: 0, maxScore: 0 });
  });

  it('is never graded: any address scores nothing, and a key whose group names the slot is refused', async () => {
    const { key } = await compile(recording());
    const id = Object.keys(key.slots)[0] as string;
    for (const value of ['', 'files/7', 'x'.repeat(MAX_OPEN_ANSWER_LENGTH + 1)]) {
      const { score, max, correct, slots, counts } = engine.grade(key, { [id]: value });
      expect([score, max, correct, slots, counts.total]).toEqual([0, 0, false, {}, 0]);
    }
    expect(engine.solution(key)).toEqual({});
    const page = key.pages[0] as string;
    const tampered: AnswerKey = {
      ...key,
      groups: [{ id, rule: 'all-correct', points: 1, slots: [id], page }],
    };
    expect(() => engine.grade(tampered, { [id]: 'files/7' })).toThrow(TypeError);
  });
});

describe('recording view', () => {
  it('keeps every attribute and the question as written, with an opaque id and nothing that leaks', async () => {
    const body = recording(' max="90" lang="pl"', 'Zaśpiewaj <em>refren</em>.');
    const result = await compile(body, 'pl');
    expect(result.view).toMatch(
      /<astl-recording id="k[a-z2-7]{16}" v="1" max="90" lang="pl"><astl-prompt>Zaśpiewaj <em>refren<\/em>\.<\/astl-prompt><\/astl-recording>/,
    );
    expect(leakProbe(doc(body, 'pl'), result.view, engine.manifests)).toEqual([]);
  });

  it('leaves out what the teacher marks it by: the model answer and the criteria are key data', async () => {
    const rubric =
      '<astl-rubric points="1"><astl-model-answer>In tune from the first note.</astl-model-answer></astl-rubric>';
    const body = `<astl-recording id="song"><astl-prompt>Sing the refrain.</astl-prompt>${rubric}</astl-recording>`;
    const result = await compile(body);
    expect(result.view).not.toContain('In tune');
    expect(Object.values(result.key.rubrics ?? {})).toMatchObject([
      { modelAnswer: 'In tune from the first note.' },
    ]);
  });
});

describe('recording messages', () => {
  it('are complete in English and Polish', () => {
    for (const [en, pl] of [recordingMessages, recordingMenuMessages]) {
      if (en === undefined || pl === undefined) throw new Error('missing catalog');
      expect(compareCatalogs(en, pl)).toEqual([]);
    }
    for (const { messages } of recordingMessages)
      for (const code of recordingManifest.issues) expect(messages[code], code).toBeDefined();
  });

  it('render issues in the UI locale', () => {
    const [issue] = engine.validate(doc('<astl-recording id="song"></astl-recording>')).issues;
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'en')).toBe(
      'Recording song has no question: without it the student does not know what to record.',
    );
    expect(engine.describe(issue, 'pl')).toBe(
      '„Nagranie głosu” song nie ma polecenia: uczeń nie wie, co ma nagrać.',
    );
  });
});
