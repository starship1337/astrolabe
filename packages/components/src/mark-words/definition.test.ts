import { compareCatalogs, type Issue } from '@astrolabe/core';
import { leakProbe } from '@astrolabe/engine';
import { describe, expect, it } from 'vitest';
import { CONFORMANCE_SALT, conformanceEngine } from '../testing/fixtures.js';
import { markWordsManifest } from './manifest.js';
import { markWordsMessages } from './messages.js';

const engine = conformanceEngine();
const doc = (body: string, lang = 'en') => `<astl-doc lang="${lang}">${body}</astl-doc>`;
const passage = (text: string, attributes = '') =>
  `<astl-mark-words id="t1"${attributes}>${text}</astl-mark-words>`;
const word = (id: string, text: string, correct = false) =>
  `<astl-mark-word id="${id}"${correct ? ' correct' : ''}>${text}</astl-mark-word>`;
const found = (body: string) =>
  engine
    .validate(doc(body))
    .issues.map((i: Issue) => ({ code: i.code, severity: i.severity, path: i.at.path, params: i.params }));

const CAT_DOG_TEXT = `<p>A ${word('cat', 'cat', true)} chases a ${word('dog', 'dog')} round the ${word('tree', 'tree')}.</p>`;
const CAT_DOG = passage(CAT_DOG_TEXT);

describe('mark words validation', () => {
  it('takes words in any text block, inside formatting, and in another language', () => {
    expect(found(CAT_DOG)).toEqual([]);
    const rich = passage(
      `<h3>${word('a', 'Moles', true)}</h3><ul><li><strong>${word('b', 'dig')}</strong></li></ul>` +
        `<blockquote><p><span lang="pl">${word('c', 'kret')}</span></p></blockquote>`,
    );
    expect(found(rich)).toEqual([]);
  });

  it('reports a word without text, and one that holds a link, by word id', () => {
    expect(found(passage(`<p>${word('a', 'yes', true)} ${word('b', '<em> </em>')}</p>`))).toEqual([
      {
        code: 'MARK_WORDS_WORD_EMPTY',
        severity: 'error',
        path: 'astl-doc > astl-mark-words#t1 > p[1] > astl-mark-word#b',
        params: { id: 't1', word: 'b' },
      },
    ]);
    const link = `<a href="https://example.org">link</a>`;
    expect(found(passage(`<p>${word('a', 'yes', true)} ${word('b', link)}</p>`)).map((i) => i.code)).toEqual([
      'MARK_WORDS_WORD_LINK',
    ]);
  });

  it('needs a correct word, and warns when every word is correct', () => {
    expect(found(passage(`<p>${word('a', 'one')} ${word('b', 'two')}</p>`))).toEqual([
      {
        code: 'MARK_WORDS_CORRECT_MISSING',
        severity: 'error',
        path: 'astl-doc > astl-mark-words#t1',
        params: { id: 't1' },
      },
    ]);
    expect(found(passage(`<p>${word('a', 'one', true)} ${word('b', 'two', true)}</p>`))).toEqual([
      {
        code: 'MARK_WORDS_ALL_CORRECT',
        severity: 'warning',
        path: 'astl-doc > astl-mark-words#t1',
        params: { id: 't1' },
      },
    ]);
  });

  it('reports no word, a nested word, a word outside, a duplicate id and an unknown variant with engine codes', () => {
    const codes = (body: string) => found(body).map((i) => i.code);
    expect(codes(passage('<p>No words.</p>'))).toEqual(['CHILD_COUNT']);
    expect(codes(passage(`<p>${word('a', `big ${word('b', 'cat', true)}`, true)}</p>`))).toEqual([
      'CHILD_UNEXPECTED',
    ]);
    expect(codes(`${CAT_DOG}<p>${word('x', 'loose')}</p>`)).toEqual(['CHILD_OUTSIDE']);
    expect(codes(passage(`<p>${word('a', 'one', true)} ${word('a', 'two')}</p>`))).toEqual(['ID_DUPLICATE']);
    expect(codes(passage(`<p>${word('a', 'one', true)}</p>`, ' variant="underline"'))).toEqual([
      'ATTRIBUTE_INVALID',
    ]);
    expect(codes(passage(word('a', 'one', true)))).toEqual(['PLACEMENT_INVALID']);
  });
});

describe('mark words compile', () => {
  it('gives one flag slot per word in reading order, keyed by correct, and leaks nothing', async () => {
    const source = doc(CAT_DOG);
    const result = await engine.compile(source, { salt: CONFORMANCE_SALT });
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    expect(Object.values(result.key.slots).map((s) => [s.kind, s.key])).toEqual([
      ['flag', { correct: true }],
      ['flag', { correct: false }],
      ['flag', { correct: false }],
    ]);
    expect(result.key.groups[0]?.rule).toBe('all-correct');
    expect(result.view).not.toContain('correct');
    expect(leakProbe(source, result.view, engine.manifests)).toEqual([]);
  });

  it('grades the same in every variant, all-correct by default or per word', async () => {
    const graded = async (attributes: string, answers: (ids: string[]) => Record<string, string>) => {
      const result = await engine.compile(doc(passage(CAT_DOG_TEXT, attributes)), { salt: 's' });
      if (!result.ok) throw new Error(JSON.stringify(result.issues));
      const ids = Object.keys(result.key.slots);
      return engine.grade(result.key, answers(ids));
    };
    const catAndDog = (ids: string[]) => ({ [ids[0] ?? '']: 'true', [ids[1] ?? '']: 'true' });
    for (const scoring of ['', ' scoring="per-word"']) {
      const results = await Promise.all(
        markWordsManifest.variants?.values.map((v) => graded(`${scoring} variant="${v}"`, catAndDog)) ?? [],
      );
      expect(results[1]).toEqual(results[0]);
    }
    expect((await graded('', catAndDog)).score).toBe(0);
    expect((await graded(' scoring="per-word" points="3"', catAndDog)).score).toBe(2);
  });
});

describe('mark words messages', () => {
  const [en, pl] = markWordsMessages;

  it('are complete in English and Polish', () => {
    if (en === undefined || pl === undefined) throw new Error('missing catalog');
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of markWordsManifest.issues) {
      expect(en.messages[code], code).toBeDefined();
      expect(pl.messages[code], code).toBeDefined();
    }
  });

  it('describe issues in the UI locale', () => {
    const [issue] = engine.validate(doc(passage(`<p>${word('a', 'kot')}.</p>`), 'pl')).issues;
    expect(issue === undefined ? '' : engine.describe(issue, 'pl')).toBe(
      'Tekst t1 nie ma żadnego poprawnego wyrazu. Oznacz wyrazy, które uczeń ma zaznaczyć.',
    );
  });
});
