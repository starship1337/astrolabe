import { compareCatalogs, type GradeResult } from '@astl/core';
import { leakProbe } from '@astl/engine';
import { describe, expect, it } from 'vitest';
import { createAuthoring } from '../../../editor/src/authoring.js';
import { scanElements } from '../../../editor/src/scan.js';
import { builtInEditors } from '../editors.js';
import { conformanceEngine } from '../testing/fixtures.js';
import { selectManifest } from './manifest.js';
import { selectMessages } from './messages.js';

const engine = conformanceEngine();
const option = (id: string, text: string, correct = false) =>
  `<astl-option id="${id}"${correct ? ' correct' : ''}>${text}</astl-option>`;
const select = (attrs: string, body: string) =>
  `<astl-doc lang="en"><p>The otter is a <astl-select id="s1"${attrs}>${body}</astl-select>.</p></astl-doc>`;
const found = (attrs: string, body: string) =>
  engine
    .validate(select(attrs, body))
    .issues.map((i) => ({ code: i.code, severity: i.severity, tag: i.at.tag, params: i.params }));
const codes = (source: string) => engine.validate(source).issues.map((i) => i.code);

const OPTIONS = option('a', 'mammal', true) + option('b', 'fish') + option('c', 'bird');

/** Twelve animal classes; `mammal` is right. */
const CLASSES = [
  'amphibian',
  'arachnid',
  'bird',
  'crustacean',
  'fish',
  'insect',
  'jellyfish',
  'mammal',
  'mollusc',
  'reptile',
  'sponge',
  'worm',
];
const TWELVE = CLASSES.map((text) => option(text, text, text === 'mammal')).join('');

async function compile(source: string, salt = 's') {
  const result = await engine.compile(source, { salt });
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  const options = [...result.view.matchAll(/<astl-option id="(k[a-z2-7]{16})">([^<]*)/g)].map((m) => ({
    id: m[1] ?? '',
    text: m[2] ?? '',
  }));
  return { ...result, options };
}

describe('select validation', () => {
  it.each([
    [
      'no correct option',
      option('a', 'mammal') + option('b', 'fish'),
      'SELECT_CORRECT_MISSING',
      'astl-select',
      {},
    ],
    [
      'two correct options',
      option('a', 'mammal', true) + option('b', 'fish') + option('c', 'swimmer', true),
      'SELECT_MANY_CORRECT',
      'astl-select',
      { count: 2 },
    ],
    [
      'an empty option',
      option('a', 'mammal', true) + option('b', ' \n '),
      'SELECT_OPTION_EMPTY',
      'astl-option',
      { option: 'b' },
    ],
    [
      'two options students cannot tell apart',
      option('a', 'Otter', true) + option('b', ' otter. '),
      'SELECT_OPTION_DUPLICATE',
      'astl-option',
      { text: 'otter.' },
    ],
  ])('reports %s as an error', (_name, body, code, tag, params) => {
    expect(found('', body)).toEqual([{ code, severity: 'error', tag, params: { id: 's1', ...params } }]);
  });

  it('keeps diacritics apart: żółw and zolw are two options', () => {
    expect(found('', option('a', 'żółw', true) + option('b', 'zolw'))).toEqual([]);
  });

  it('leaves manifest rules to the engine', () => {
    expect(codes(select('', option('a', 'mammal', true)))).toEqual(['CHILD_COUNT']);
    const many = Array.from({ length: 51 }, (_, i) => option(`o${i}`, `option ${i}`, i === 0)).join('');
    expect(codes(select('', many))).toEqual(['CHILD_COUNT']);
    expect(codes(select(' variant="radio"', OPTIONS))).toEqual(['ATTRIBUTE_INVALID']);
    const flag = '<astl-option id="a" correct="false">A</astl-option>';
    expect(codes(select('', `${flag}${option('b', 'B')}`))).toEqual(['ATTRIBUTE_INVALID']);
    expect(codes(select('', option('a', 'A', true) + option('a', 'B')))).toEqual(['ID_DUPLICATE']);
    expect(codes(select(' scoring="per-option"', OPTIONS))).toEqual(['SCORING_MODE_INVALID']);
    // Inline: inside text only, never on its own between blocks.
    expect(codes(`<astl-doc lang="en"><astl-select id="s1">${OPTIONS}</astl-select></astl-doc>`)).toEqual([
      'PLACEMENT_INVALID',
    ]);
  });

  it('keeps options plain text: formatting inside one is removed with a warning, its text stays', async () => {
    const source = select('', `${option('a', '<em>mam</em>mal', true)}${option('b', 'fish')}`);
    expect(engine.validate(source).issues.map((i) => [i.code, i.severity, i.at.path])).toEqual([
      ['ELEMENT_REMOVED', 'warning', 'astl-doc > p[1] > astl-select#s1 > astl-option#a > em[1]'],
    ]);
    const result = await compile(source);
    expect(result.options.map((o) => o.text)).toEqual(['mammal', 'fish']);
  });
});

describe('select slots and view', () => {
  it('grades one choice slot keyed by the opaque id of the correct option, and leaks nothing', async () => {
    const source = select(' points="2"', OPTIONS);
    const result = await compile(source);
    const slots = Object.values(result.key.slots);
    expect(slots).toEqual([
      {
        kind: 'choice',
        group: result.key.groups[0]?.id,
        page: result.key.pages[0],
        key: { correct: result.options[0]?.id },
      },
    ]);
    expect(result.key.groups[0]).toMatchObject({ rule: 'all-correct', points: 2 });
    expect(result.view).not.toMatch(/correct|points/);
    expect(result.options.map((o) => o.text)).toEqual(['mammal', 'fish', 'bird']);
    expect(leakProbe(source, result.view, engine.manifests)).toEqual([]);
  });

  it('presents, never grades: dropdown, search, no variant and native give the same key and the same grades', async () => {
    const compiled = await Promise.all(
      ['', ' variant="dropdown"', ' variant="search"', ' native'].map((attrs) =>
        compile(select(attrs, TWELVE)),
      ),
    );
    const [plain, dropdown, search, native] = compiled;
    if (plain === undefined || dropdown === undefined || search === undefined || native === undefined)
      throw new Error('no compile');
    expect(search.view).toContain('variant="search"');
    expect(search.view.replace(' variant="search"', '')).toBe(plain.view);
    expect(dropdown.view.replace(' variant="dropdown"', '')).toBe(plain.view);
    // `native` stays in the view (the player reads it) and changes nothing else.
    expect(native.view).toContain(' native>');
    expect(native.view.replace(' native', '')).toBe(plain.view);
    // The key is the same (up to the view hash, which covers the variant and native attributes too).
    const keyOf = (r: typeof plain) => ({ ...r.key, viewHash: '' });
    expect(keyOf(search)).toEqual(keyOf(plain));
    expect(keyOf(dropdown)).toEqual(keyOf(plain));
    expect(keyOf(native)).toEqual(keyOf(plain));
    const slot = Object.keys(plain.key.slots)[0] ?? '';
    const answers = [
      {},
      { [slot]: '' },
      { [slot]: 'mammal' },
      ...plain.options.map((o) => ({ [slot]: o.id })),
    ];
    const grades = (r: typeof plain): GradeResult[] => answers.map((a) => engine.grade(r.key, a));
    expect(grades(search)).toEqual(grades(plain));
    expect(grades(dropdown)).toEqual(grades(plain));
    expect(grades(native)).toEqual(grades(plain));
    expect(grades(plain).map((g) => g.correct)).toEqual([
      false,
      false,
      false,
      ...CLASSES.map((c) => c === 'mammal'),
    ]);
  });

  it('shuffles options at compile time, keyed by the salt; the key does not depend on the order', async () => {
    const orders = new Set<string>();
    for (const salt of ['a', 'b', 'c', 'd']) {
      const result = await compile(select(' shuffle', TWELVE), salt);
      const texts = result.options.map((o) => o.text);
      expect([...texts].sort()).toEqual([...CLASSES].sort());
      orders.add(texts.join());
      const mammal = result.options.find((o) => o.text === 'mammal');
      expect(Object.values(result.key.slots)[0]?.key).toEqual({ correct: mammal?.id });
      expect((await compile(select(' shuffle', TWELVE), salt)).view).toBe(result.view);
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it('keeps the source order without shuffle', async () => {
    const result = await compile(select('', option('z', 'zebra', true) + option('a', 'ant')));
    expect(result.options.map((o) => o.text)).toEqual(['zebra', 'ant']);
  });
});

describe('select examples', () => {
  const PLAIN = option('a', 'mammal') + option('b', 'fish') + option('c', 'bird');

  it('needs no correct option, names one of its own, and warns beside a correct one', () => {
    expect(found(' example="a"', PLAIN)).toEqual([]);
    expect(found(' example="z"', PLAIN)).toEqual([
      {
        code: 'SELECT_EXAMPLE_UNKNOWN',
        severity: 'error',
        tag: 'astl-select',
        params: { id: 's1', option: 'z' },
      },
    ]);
    expect(found(' example="a"', OPTIONS)).toEqual([
      { code: 'SELECT_EXAMPLE_WITH_CORRECT', severity: 'warning', tag: 'astl-select', params: { id: 's1' } },
    ]);
  });

  it('has no slot and no score, and its view names the option it shows by the id the view gives it', async () => {
    const result = await compile(select(' example="b"', PLAIN));
    expect(Object.keys(result.key.slots)).toEqual([]);
    expect(result.metadata.maxScore).toBe(0);
    const fish = result.options.find((o) => o.text === 'fish');
    expect(result.view).toContain(`example="${fish?.id}"`);
  });
});

describe('one child tag, two parents: <astl-option> in <astl-choice> and <astl-select>', () => {
  const source = `<astl-doc lang="en">
  <astl-choice id="q1">
    <astl-prompt>Which animal is a mammal?</astl-prompt>
    <astl-option id="a" correct>The <em>sea</em> otter</astl-option>
    <astl-option id="b">The trout</astl-option>
  </astl-choice>
  <p>A trout is a <astl-select id="s1"><astl-option id="a">mammal</astl-option><astl-option id="b" correct>fish</astl-option></astl-select>.</p>
</astl-doc>`;

  it('validates each option by its parent: rich text in a choice option, plain text in a select option', () => {
    expect(engine.validate(source).issues).toEqual([]);
    const rich = source.replace('>fish<', '><em>fish</em><');
    expect(engine.validate(rich).issues.map((i) => [i.code, i.at.path])).toEqual([
      ['ELEMENT_REMOVED', 'astl-doc > p[1] > astl-select#s1 > astl-option#b > em[1]'],
    ]);
    // Child counts are per parent: 13 options are too many for a choice, fine for a select.
    const thirteen = Array.from({ length: 13 }, (_, i) => option(`o${i}`, `option ${i}`, i === 0)).join('');
    expect(codes(select('', thirteen))).toEqual([]);
    expect(codes(`<astl-doc lang="en"><astl-choice id="q1">${thirteen}</astl-choice></astl-doc>`)).toEqual([
      'CHILD_COUNT',
    ]);
  });

  it('compiles each by its parent: the same local ids get different opaque ids, no flag leaks', async () => {
    const result = await compile(source);
    expect(result.view).toContain('<em>sea</em>');
    expect(leakProbe(source, result.view, engine.manifests)).toEqual([]);
    // View order: the choice's two options, then the select's two.
    const ids = result.options.map((o) => o.id);
    expect(new Set(ids).size).toBe(4);
    expect(Object.values(result.key.slots).map((s) => [s.kind, ids.indexOf(String(s.key.correct))])).toEqual([
      ['choice', 0],
      ['choice', 3],
    ]);
  });

  it('is scanned and inspected per parent by the authoring kit', () => {
    expect(scanElements(source).map((e) => `${e.tag}#${e.id}`)).toEqual(['astl-choice#q1', 'astl-select#s1']);
    const kit = createAuthoring({ engine, descriptors: builtInEditors, locale: 'en' });
    const flags = (tag: string) => {
      const at = scanElements(source).find((e) => e.tag === tag);
      const model = kit.inspect(source.slice(at?.start, at?.end));
      const field = model?.fields.find((f) => f.kind === 'child-flag');
      return field?.kind === 'child-flag' ? field.children.map((c) => [c.label, c.checked]) : [];
    };
    expect(flags('astl-choice')).toEqual([
      ['The sea otter', true],
      ['The trout', false],
    ]);
    expect(flags('astl-select')).toEqual([
      ['mammal', false],
      ['fish', true],
    ]);
  });
});

describe('select editor descriptor', () => {
  it('inserts a valid select with three options, the first correct, and offers the variant, then the system list, after its fields', async () => {
    const kit = createAuthoring({ engine, descriptors: builtInEditors, locale: 'pl' });
    const html = kit.instantiate('astl-select', '<astl-doc lang="pl"><p>x</p></astl-doc>');
    expect(html).toBe(
      '<astl-select id="select-1"><astl-option id="a" correct>poprawna odpowiedź</astl-option>' +
        '<astl-option id="b">błędna odpowiedź</astl-option><astl-option id="c">inna błędna odpowiedź</astl-option></astl-select>',
    );
    expect(engine.validate(`<astl-doc lang="pl"><p>Wydra to ${html}.</p></astl-doc>`).issues).toEqual([]);
    expect(kit.inspect(html)?.fields.map((f) => ['tag' in f ? f.tag : f.name, f.label])).toEqual([
      ['astl-option', 'Poprawna odpowiedź'],
      ['example', 'Przykład'],
      ['shuffle', 'Mieszaj kolejność odpowiedzi'],
      ['points', 'Punkty'],
      ['variant', 'Wariant'],
      ['native', 'Lista systemowa'],
    ]);
  });

  it('Given a select, Then "Przykład" offers its own options by their text, "not set" first; and writes the one picked', () => {
    const kit = createAuthoring({ engine, descriptors: builtInEditors, locale: 'pl' });
    const html =
      '<astl-select id="s1"><astl-option id="gwiazda">gwiazdą</astl-option>' +
      '<astl-option id="planeta">planetą</astl-option></astl-select>';
    const example = kit.inspect(html)?.fields.find((f) => f.kind === 'attribute' && f.name === 'example');
    expect(example).toMatchObject({ control: 'select', value: '' });
    expect(example && 'options' in example ? example.options.map((o) => [o.value, o.label]) : null).toEqual([
      ['', '(nie ustawiono)'],
      ['gwiazda', 'gwiazdą'],
      ['planeta', 'planetą'],
    ]);
    const picked = kit.update(html, { kind: 'attribute', name: 'example', value: 'gwiazda' });
    expect(picked).toContain('<astl-select id="s1" example="gwiazda">');
    expect(engine.validate(`<astl-doc lang="pl"><p>Słońce jest ${picked}.</p></astl-doc>`).issues).toEqual(
      [],
    );
  });

  it('offers "Lista systemowa" / "System list" for the dropdown only: the variant written, else the default', () => {
    const fields = (locale: 'pl' | 'en', attrs: string) =>
      createAuthoring({ engine, descriptors: builtInEditors, locale })
        .inspect(`<astl-select id="s1"${attrs}>${OPTIONS}</astl-select>`)
        ?.fields.flatMap((f) =>
          f.kind === 'attribute' && f.name === 'native' ? [[f.control, f.label]] : [],
        );
    expect(fields('pl', '')).toEqual([['checkbox', 'Lista systemowa']]);
    expect(fields('en', ' variant="dropdown" native')).toEqual([['checkbox', 'System list']]);
    expect(fields('en', ' variant="fancy"')).toEqual([['checkbox', 'System list']]);
    expect(fields('en', ' variant="search"')).toEqual([]);
    expect(fields('en', ' variant="buttons" native')).toEqual([]);
  });
});

describe('select messages', () => {
  const [en, pl] = selectMessages;

  it('are complete in English and Polish', () => {
    if (en === undefined || pl === undefined) throw new Error('missing catalog');
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of selectManifest.issues) {
      expect(en.messages[code], code).toBeDefined();
      expect(pl.messages[code], code).toBeDefined();
    }
  });

  it('render issues in the UI locale', () => {
    const [issue] = engine.validate(select('', option('a', 'A', true) + option('b', 'B', true))).issues;
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'pl')).toBe(
      'Wybór s1 przyjmuje jedną odpowiedź, a poprawnych jest 2. Zaznacz jedną.',
    );
    expect(engine.describe(issue, 'en')).toBe(
      'Choice s1 takes one answer, but 2 options are marked correct. Mark one.',
    );
  });
});
