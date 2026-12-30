import {
  compareCatalogs,
  ENGINE_NAMESPACE,
  EngineIssue,
  type Issue,
  messageParams,
  parseMessage,
} from '@astl/core';
import { describe, expect, it } from 'vitest';
import { FIGURE_NAMESPACE } from './drawing-text.js';
import { createEngine } from './engine.js';
import { engineMessages } from './messages.js';
import { MUSIC_NAMESPACE } from './music-text.js';

const [en, pl, enFigure, plFigure, enMusic, plMusic] = engineMessages;

/** Parameters every engine code is reported with. */
const PARAMS: Record<string, string[]> = {
  SOURCE_TOO_LARGE: ['max'],
  SOURCE_TOO_DEEP: ['max'],
  SOURCE_TOO_COMPLEX: ['max'],
  DOC_ROOT_INVALID: [],
  DOC_FORMAT_UNSUPPORTED: ['format'],
  DOC_LANG_MISSING: [],
  DOC_LANG_INVALID: ['lang'],
  DOC_EMPTY: [],
  DOC_MIXED_PAGES: [],
  NO_COMPONENTS: [],
  PAGE_EMPTY: ['page', 'title', 'titled'],
  PAGE_NESTED: ['page', 'title', 'titled'],
  REFERENCE_EMPTY: ['title', 'titled'],
  REFERENCE_NESTED: [],
  REFERENCE_QUESTION: ['tag', 'title', 'titled'],
  STYLE_REMOVED: ['property', 'tag'],
  STYLE_TOO_LONG: ['max', 'tag'],
  STYLE_UNKNOWN: ['class', 'tag'],
  STYLE_NAME_INVALID: ['name'],
  STYLE_RULES_TOO_MANY: ['max'],
  STYLE_TOO_LARGE: ['max'],
  STYLE_LOW_CONTRAST: ['min', 'ratio', 'tag'],
  COLUMNS_INVALID: ['tag'],
  HELP_UNGRADED: ['tag'],
  HELP_EMPTY: ['tag'],
  HINT_COST_INVALID: ['value'],
  FEEDBACK_WHEN_INVALID: ['value'],
  FEEDBACK_DUPLICATE: ['when'],
  EXPLANATION_DUPLICATE: [],
  RUBRIC_NOT_OPEN: ['tag'],
  RUBRIC_NO_CRITERIA: ['id'],
  RUBRIC_POINTS: ['id', 'points', 'sum'],
  CRITERION_EMPTY: ['id'],
  MODEL_ANSWER_INVALID: ['id', 'kind', 'max'],
  ID_MISSING: ['tag'],
  ID_INVALID: ['id', 'tag'],
  ID_DUPLICATE: ['id'],
  ELEMENT_UNKNOWN: ['tag'],
  ELEMENT_REMOVED: ['tag'],
  ATTRIBUTE_REMOVED: ['attribute', 'tag'],
  ATTRIBUTE_INVALID: ['attribute', 'tag', 'type', 'value', 'values'],
  ATTRIBUTE_REQUIRED: ['attribute', 'tag'],
  CHILD_UNEXPECTED: ['child', 'tag'],
  CHILD_OUTSIDE: ['child', 'parents'],
  CHILD_COUNT: ['child', 'count', 'max', 'min', 'tag'],
  PLACEMENT_INVALID: ['tag'],
  COMPONENT_NESTED: ['parent', 'tag'],
  URL_BLOCKED: ['tag', 'url'],
  IMG_ALT_MISSING: [],
  FIGURE_INVALID: [],
  FIGURE_DRAWING_INVALID: ['max'],
  MUSIC_INVALID: ['max'],
  MUSIC_SIGN: ['line', 'problem', 'sign'],
  MUSIC_BAR: ['bar', 'has', 'line', 'metre'],
  MUSIC_WORDS: ['line', 'sign'],
  SCORING_MODE_INVALID: ['mode', 'modes', 'tag'],
  POINTS_INVALID: ['value'],
  VERSION_UNSUPPORTED: ['tag', 'version'],
  STYLE_TEMPLATE_UNKNOWN: ['name', 'tag'],
  LATEX_INVALID: ['at'],
  LATEX_UNSUPPORTED: ['command'],
  LATEX_TOO_COMPLEX: [],
  LATEX_UNAVAILABLE: [],
};

const issue = (code: string, params: Issue['params'] = {}, namespace = ENGINE_NAMESPACE): Issue => ({
  code,
  severity: 'error',
  namespace,
  params,
  at: { page: null, element: null, tag: null, path: '' },
});

describe('engine messages', () => {
  it('has English and Polish for exactly the engine codes, with the documented parameters', () => {
    expect(en?.locale).toBe('en');
    expect(pl?.locale).toBe('pl');
    expect(Object.keys(en?.messages ?? {}).sort()).toEqual(Object.values(EngineIssue).sort());
    for (const [code, params] of Object.entries(PARAMS)) {
      expect([...messageParams(parseMessage(en?.messages[code] ?? ''))].sort(), code).toEqual(params);
    }
  });

  it('Polish matches English: keys, parameters, syntax and every Polish plural category', () => {
    if (en === undefined || pl === undefined) throw new Error('missing catalog');
    expect(compareCatalogs(en, pl)).toEqual([]);
    // The words a figure and music are described with.
    for (const [namespace, ...words] of [
      [FIGURE_NAMESPACE, enFigure, plFigure],
      [MUSIC_NAMESPACE, enMusic, plMusic],
    ] as const) {
      const [first, second] = words;
      if (first === undefined || second === undefined) throw new Error('missing catalog');
      expect([first, second].map((catalog) => [catalog.namespace, catalog.locale])).toEqual([
        [namespace, 'en'],
        [namespace, 'pl'],
      ]);
      expect(compareCatalogs(first, second)).toEqual([]);
    }
  });

  it('uses no em dash and the right quotes', () => {
    for (const catalog of engineMessages) {
      for (const message of Object.values(catalog.messages)) {
        expect(message).not.toContain(String.fromCodePoint(0x2014));
        // Polish quotes values as „{x}”, never with English or straight opening quotes.
        if (catalog.locale === 'pl')
          expect(message).not.toMatch(new RegExp(`[${String.fromCodePoint(0x201c)}"]\\{`));
      }
    }
  });
});

describe('describe', () => {
  const engine = createEngine({
    components: [],
    secret: 'a-test-secret-of-32-characters!!',
    catalogs: [
      { namespace: ENGINE_NAMESPACE, locale: 'uk', messages: { DOC_EMPTY: 'Документ порожній.' } },
      { namespace: 'x.other', locale: 'en', messages: { OTHER_CODE: 'Other {n}.' } },
    ],
  });
  const count = (n: number) =>
    issue('CHILD_COUNT', { tag: 'astl-choice', child: 'astl-option', min: 2, max: 12, count: n });

  it('renders Polish with plural forms', () => {
    expect(engine.describe(count(1), 'pl')).toBe(
      'Element astl-choice zawiera 1 element astl-option, a musi mieć od 2 do 12.',
    );
    expect(engine.describe(count(3), 'pl-PL')).toContain('zawiera 3 elementy astl-option');
    expect(engine.describe(count(13), 'pl')).toContain('zawiera 13 elementów astl-option');
    expect(engine.describe(count(0), 'pl')).toContain('nie zawiera żadnego elementu astl-option');
    expect(engine.describe(issue('POINTS_INVALID', { value: '0' }), 'pl')).toBe(
      '„0” nie jest poprawną liczbą punktów. Użyj liczby od 0,01 do 1000.',
    );
  });

  it('renders English and picks the right bound wording', () => {
    expect(engine.describe(count(1), 'en')).toBe(
      'Element astl-choice has 1 astl-option element, but needs 2 to 12.',
    );
    const bounds = (min: number, max: number) =>
      engine.describe(issue('CHILD_COUNT', { tag: 't', child: 'c', min, max, count: 2 }), 'en');
    expect(bounds(0, 1)).toContain('allows at most 1');
    expect(bounds(1, 1)).toContain('needs exactly 1');
    expect(bounds(3, -1)).toContain('needs at least 3');
    expect(bounds(0, 5)).toContain('allows at most 5');
    expect(engine.describe(issue('SOURCE_TOO_LARGE', { max: 1_000_000 }), 'en')).toContain('1,000,000');
  });

  it('names a page by its number, and by its title when it has one', () => {
    const page = (code: string, number: number, title = '') =>
      issue(code, { page: number, title, titled: title === '' ? 'no' : 'yes' });
    expect(engine.describe(page('PAGE_EMPTY', 3), 'pl')).toBe(
      'Strona 3 jest pusta. Dodaj treść albo usuń stronę.',
    );
    expect(engine.describe(page('PAGE_EMPTY', 3, 'Zwierzęta'), 'pl')).toBe(
      'Strona 3 („Zwierzęta”) jest pusta. Dodaj treść albo usuń stronę.',
    );
    expect(engine.describe(page('PAGE_EMPTY', 1, 'Animals'), 'en')).toBe(
      'Page 1 (“Animals”) is empty. Add content or delete the page.',
    );
    expect(engine.describe(page('PAGE_NESTED', 2), 'en')).toBe(
      'A page is inside other content on page 2. Place pages directly inside <astl-doc>.',
    );
    expect(engine.describe(page('PAGE_NESTED', 2, 'Moles'), 'pl')).toBe(
      'Strona jest wewnątrz innej treści na stronie 2 („Moles”). Umieszczaj strony bezpośrednio w <astl-doc>.',
    );
    // In a document without pages, the content has no page number.
    expect(engine.describe(page('PAGE_NESTED', 0), 'pl')).toBe(
      'Strona jest wewnątrz innej treści. Umieszczaj strony bezpośrednio w <astl-doc>.',
    );
  });

  it('renders params named like Object.prototype members as plain text', () => {
    for (const child of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
      const unexpected = issue('CHILD_UNEXPECTED', { tag: 'x-pick', child });
      expect(engine.describe(unexpected, 'en')).toBe(
        `Element x-pick does not accept <${child}>. Remove it or move it out.`,
      );
      expect(engine.describe(unexpected, 'pl')).toBe(
        `Element x-pick nie przyjmuje <${child}>. Usuń go albo przenieś poza ten element.`,
      );
    }
    expect(engine.describe(issue('CHILD_UNEXPECTED', { tag: 'constructor', child: 'text' }), 'en')).toContain(
      'Element constructor contains loose text',
    );
    expect(engine.describe(issue('constructor'), 'en')).toBe('constructor');
    expect(engine.describe(issue('toString', {}, 'x.other'), 'pl')).toBe('toString');
  });

  it('falls back to English, then to the code, and uses extra catalogs', () => {
    expect(engine.describe(issue('DOC_EMPTY'), 'de')).toBe(
      'The document is empty. Add some text or an exercise element.',
    );
    expect(engine.describe(issue('DOC_EMPTY'), 'uk')).toBe('Документ порожній.');
    expect(engine.describe(issue('OTHER_CODE', { n: 2 }, 'x.other'), 'pl')).toBe('Other 2.');
    expect(engine.describe(issue('NOT_A_CODE'), 'pl')).toBe('NOT_A_CODE');
  });
});
