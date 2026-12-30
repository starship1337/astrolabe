import { type Issue, isOpaqueId, type StyleTemplate } from '@astl/core';
import { createEngine, leakProbe, refResolver } from '@astl/engine';
import { latexConverter } from '@astl/engine/latex';
import { describe, expect, it } from 'vitest';
import { categoriseDefinition } from '../../components/src/categorise/definition.js';
import { categoriseEditor } from '../../components/src/categorise/editor.js';
import { choiceDefinition } from '../../components/src/choice/definition.js';
import { choiceEditor } from '../../components/src/choice/editor.js';
import { colorDefinition } from '../../components/src/color/definition.js';
import { colorEditor } from '../../components/src/color/editor.js';
import { crosswordDefinition } from '../../components/src/crossword/definition.js';
import { crosswordEditor } from '../../components/src/crossword/editor.js';
import { drawingDefinition } from '../../components/src/drawing/definition.js';
import { drawingEditor } from '../../components/src/drawing/editor.js';
import { dropDefinition } from '../../components/src/drop/definition.js';
import { dropEditor } from '../../components/src/drop/editor.js';
import { gapDefinition } from '../../components/src/gap/definition.js';
import { gapEditor } from '../../components/src/gap/editor.js';
import { imageLabelDefinition } from '../../components/src/image-label/definition.js';
import { imageLabelEditor } from '../../components/src/image-label/editor.js';
import { longAnswerDefinition } from '../../components/src/long-answer/definition.js';
import { longAnswerEditor } from '../../components/src/long-answer/editor.js';
import { matchDefinition } from '../../components/src/match/definition.js';
import { matchEditor } from '../../components/src/match/editor.js';
import { timelineDefinition } from '../../components/src/timeline/definition.js';
import { timelineEditor } from '../../components/src/timeline/editor.js';
import { trueFalseDefinition } from '../../components/src/true-false/definition.js';
import { trueFalseEditor } from '../../components/src/true-false/editor.js';
import { wordBankDefinition } from '../../components/src/word-bank/definition.js';
import { wordBankEditor } from '../../components/src/word-bank/editor.js';
import { wordSearchDefinition } from '../../components/src/word-search/definition.js';
import { wordSearchEditor } from '../../components/src/word-search/editor.js';
import {
  type Authoring,
  createAuthoring,
  noteTargetName,
  pictureHtml,
  pictureSize,
  refusalOf,
  UploadRefused,
} from './authoring.js';
import type { InspectorChange } from './edit.js';
import type { InspectorFieldModel, InspectorModel } from './inspect.js';
import { scanElements } from './scan.js';
import { DEFAULT_STYLES } from './style-model.js';
import { pictureZonesDefinition, pictureZonesEditor } from './testing/picture-fields.js';

const SECRET = 'editor-preview-only-key';
const engine = createEngine({
  components: [gapDefinition, choiceDefinition, categoriseDefinition],
  secret: SECRET,
});
const authoring = (locale = 'pl', extra: Partial<Parameters<typeof createAuthoring>[0]> = {}): Authoring =>
  createAuthoring({ engine, descriptors: [gapEditor, choiceEditor, categoriseEditor], locale, ...extra });
const pl = authoring('pl');
const en = authoring('en');

const field = (model: InspectorModel | null, key: string): InspectorFieldModel => {
  const found = model?.fields.find((f) => ('name' in f ? f.name : f.tag) === key);
  if (found === undefined) throw new Error(`no field ${key}`);
  return found;
};

const GAP = '<astl-gap id="g1" answer="ssak"><astl-alt>ssaki</astl-alt></astl-gap>';
/** Three sentences with a gap each and a Check element after them, a choice and a check for it. */
const CHECKS = [
  '<astl-doc lang="en"><astl-page id="p1">',
  '<p>She <astl-gap id="g1" answer="plays"></astl-gap> tennis.</p>',
  '<p>My parents <astl-gap id="g2" answer="live"></astl-gap> in London.</p>',
  '<p>The bus <astl-gap id="g3" answer="leaves"></astl-gap> at eight.</p>',
  '<astl-check id="c1"></astl-check>',
  '<astl-choice id="q1"><astl-prompt>Which is right?</astl-prompt>',
  '<astl-option id="a" correct>He goes</astl-option><astl-option id="b">He go</astl-option></astl-choice>',
  '<astl-check id="c2" for="q1 g9" label="Check the choice"></astl-check>',
  '</astl-page></astl-doc>',
].join('\n');
const CHOICE = [
  '<astl-choice id="q1" multiple>',
  '      <astl-prompt>Które zwierzęta są ssakami?</astl-prompt>',
  '      <astl-option id="a" correct>Wydra</astl-option>',
  '      <astl-option id="b">Pstrąg</astl-option>',
  '      <astl-option id="c" correct>Kret</astl-option>',
  '    </astl-choice>',
].join('\n');
const DOC = `<astl-doc lang="pl">
  <astl-page id="warm-up" label="Rozgrzewka">
    <p>Lis to ${GAP}.</p>
    ${CHOICE}
  </astl-page>
  <astl-page id="numbers" label="Liczby">
    <p>Połowa to <astl-gap id="g2" type="number" answer="0.5"></astl-gap>.</p>
  </astl-page>
</astl-doc>`;

describe('createAuthoring', () => {
  it('refuses duplicate descriptors, unregistered tags and prefixes that make invalid ids', () => {
    expect(() => authoring('pl', { descriptors: [gapEditor, gapEditor] })).toThrow(/twice/);
    const gapOnly = createEngine({ components: [gapDefinition], secret: SECRET });
    expect(() => createAuthoring({ engine: gapOnly, descriptors: [choiceEditor], locale: 'pl' })).toThrow(
      /no component/,
    );
    expect(() => authoring('pl', { descriptors: [{ ...gapEditor, idPrefix: '1gap' }] })).toThrow(/idPrefix/);
  });

  it('translates kit, descriptor and engine messages, falling back to English, then to the key', () => {
    expect(pl.t('astl.editor', 'preview.show')).toBe('Podgląd');
    expect(en.t('astl.editor', 'preview.show')).toBe('Preview');
    expect(authoring('pl-PL').t('astl.gap', 'editor.label')).toBe('Luka');
    expect(authoring('de').t('astl.gap', 'editor.label')).toBe('Gap');
    expect(pl.t('astl.engine', 'ID_MISSING', { tag: 'astl-gap' })).toBe(
      'Element astl-gap nie ma identyfikatora. Dodaj atrybut id.',
    );
    expect(pl.t('astl.editor', 'no.such.key')).toBe('no.such.key');
    expect(pl.descriptor('astl-gap')).toBe(gapEditor);
    expect(pl.descriptor('astl-nope')).toBeNull();
  });

  it('uses extra catalogs over the built-in ones', () => {
    const custom = authoring('pl', {
      catalogs: [{ namespace: 'astl.editor', locale: 'pl', messages: { 'preview.show': 'Pokaż' } }],
    });
    expect(custom.t('astl.editor', 'preview.show')).toBe('Pokaż');
  });

  it('formats Polish plurals for issue counts', () => {
    const errors = (count: number) => pl.t('astl.editor', 'issues.errors', { count });
    expect([1, 2, 5, 22, 25].map(errors)).toEqual(['1 błąd', '2 błędy', '5 błędów', '22 błędy', '25 błędów']);
    const warnings = (count: number) => pl.t('astl.editor', 'issues.warnings', { count });
    expect([1, 3, 12].map(warnings)).toEqual(['1 ostrzeżenie', '3 ostrzeżenia', '12 ostrzeżeń']);
  });
});

describe('ready styles', () => {
  it('default to DEFAULT_STYLES, each labelled in the authoring locale', () => {
    expect(en.styles.map(({ label, ...preset }) => preset)).toEqual(DEFAULT_STYLES);
    expect(en.styles.map((preset) => preset.label)).toEqual([
      'Note',
      'Tip',
      'Important',
      'Definition',
      'Example',
      'Quote',
      'Highlight',
      'Small print',
    ]);
    expect(pl.styles.map((preset) => preset.label)).toEqual([
      'Uwaga',
      'Wskazówka',
      'Ważne',
      'Definicja',
      'Przykład',
      'Cytat',
      'Wyróżnienie',
      'Mały druk',
    ]);
  });

  it("replace the default: each in the allow-list's normal form, labelled by the host, the kit or its name", () => {
    const styles = authoring('pl', {
      styles: [
        { name: 'frame', label: 'Ramka', style: 'BORDER: 2PX Solid #ABCDEF;  padding: 4px;' },
        { name: 'tip', style: 'color: rgb(17,17,17)', text: true },
        { name: 'plain', style: '' },
      ],
    }).styles;
    expect(styles).toEqual([
      { name: 'frame', label: 'Ramka', style: 'border: 2px solid #abcdef; padding: 4px' },
      { name: 'tip', label: 'Wskazówka', style: 'color: rgb(17, 17, 17)', text: true },
      { name: 'plain', label: 'plain', style: '' },
    ]);
    expect(authoring('pl', { styles: [] }).styles).toEqual([]);
  });

  it('throw for a declaration the allow-list refuses, a name it refuses and a name given twice', () => {
    const one =
      (style: string, name = 'frame') =>
      () =>
        authoring('pl', { styles: [{ name, style }] });
    expect(one('color: #111111; position: fixed; background-image: url(x.png)')).toThrow(
      new TypeError('Style "frame": the style allow-list refuses position, background-image'),
    );
    for (const name of ['', '1st', 'astl-box', 'two words', 'x'.repeat(65)])
      expect(one('color: #111111', name), name).toThrow(TypeError);
    expect(() =>
      authoring('pl', {
        styles: [
          { name: 'frame', style: 'padding: 4px' },
          { name: 'frame', style: 'padding: 8px' },
        ],
      }),
    ).toThrow(new TypeError('Style "frame" is given twice'));
  });
});

describe('instantiate', () => {
  it('gives the smallest unused id', () => {
    expect(pl.instantiate('astl-gap', '<astl-doc lang="pl"></astl-doc>')).toBe(
      '<astl-gap id="gap-1" answer=""></astl-gap>',
    );
    const used =
      '<astl-doc lang="pl"><p><astl-gap id="gap-1" answer="a"></astl-gap><astl-gap id="gap-3" answer="b"></astl-gap></p></astl-doc>';
    expect(pl.instantiate('astl-gap', used)).toContain('id="gap-2"');
  });

  it('counts page ids and local option ids as used', () => {
    const source =
      '<astl-doc lang="pl"><astl-page id="choice-1"><astl-choice id="q"><astl-option id="choice-2"></astl-option></astl-choice></astl-page></astl-doc>';
    expect(pl.instantiate('astl-choice', source)).toContain('id="choice-3"');
  });

  it('fills template texts in the UI locale', () => {
    expect(pl.instantiate('astl-choice', '')).toBe(
      '<astl-choice id="choice-1"><astl-prompt>Wpisz pytanie</astl-prompt>' +
        '<astl-option id="a" correct>Poprawna odpowiedź</astl-option>' +
        '<astl-option id="b">Błędna odpowiedź</astl-option>' +
        '<astl-option id="c">Inna błędna odpowiedź</astl-option></astl-choice>',
    );
    expect(en.instantiate('astl-choice', '')).toContain('<astl-prompt>Type the question</astl-prompt>');
  });

  it('escapes template texts', () => {
    const custom = authoring('pl', {
      catalogs: [{ namespace: 'astl.choice', locale: 'pl', messages: { 'template.prompt': 'A <b> & "c"' } }],
    });
    expect(custom.instantiate('astl-choice', '')).toContain(
      '<astl-prompt>A &lt;b&gt; &amp; &quot;c&quot;</astl-prompt>',
    );
  });

  it('gives ids that never repeat when inserted one after another', () => {
    let source = '<astl-doc lang="pl"><p>x</p></astl-doc>';
    for (let i = 0; i < 5; i++) {
      const gap = pl.instantiate('astl-gap', source);
      source = source.replace('</p>', `${gap}</p>`);
    }
    expect(scanElements(source).map((e) => e.id)).toEqual(['gap-1', 'gap-2', 'gap-3', 'gap-4', 'gap-5']);
  });

  it('throws for a tag without a descriptor', () => {
    expect(() => pl.instantiate('astl-nope', '')).toThrow(/No editor descriptor/);
  });
});

describe('inspect a Check element', () => {
  const element = (source: string, id: string) => {
    const at = scanElements(source).find((e) => e.id === id);
    return at === undefined ? '' : source.slice(at.start, at.end);
  };

  it("lists its page's questions, ticked where it checks them; one another check has says which", () => {
    const model = en.inspect(element(CHECKS, 'c1'), CHECKS);
    expect(model).toMatchObject({ tag: 'astl-check', id: 'c1', label: 'Check button', icon: 'check' });
    expect(field(model, 'label')).toMatchObject({ control: 'text', value: '', label: 'Button text' });
    expect(field(model, 'for')).toEqual({
      kind: 'check-targets',
      name: 'for',
      label: 'Questions it checks',
      help: 'The questions on this page. Those ticked have no Check of their own.',
      targets: [
        { id: 'g1', label: 'Gap 1', checked: true, other: null },
        { id: 'g2', label: 'Gap 2', checked: true, other: null },
        { id: 'g3', label: 'Gap 3', checked: true, other: null },
        // The page's first closed question, though its block is the third.
        { id: 'q1', label: 'Closed question 1', checked: false, other: '“Check the choice”' },
      ],
    });
    const second = en.inspect(element(CHECKS, 'c2'), CHECKS);
    expect(field(second, 'label')).toMatchObject({ value: 'Check the choice' });
    expect(field(second, 'for')).toMatchObject({
      targets: [
        { id: 'g1', checked: false, other: 'Check button 1' },
        { id: 'g2', checked: false, other: 'Check button 1' },
        { id: 'g3', checked: false, other: 'Check button 1' },
        { id: 'q1', checked: true, other: null },
      ],
    });
    // Without the document: what its for names, by id.
    expect(field(en.inspect(element(CHECKS, 'c2')), 'for')).toMatchObject({
      targets: [
        { id: 'q1', label: 'q1', checked: true },
        { id: 'g9', label: 'g9', checked: true },
      ],
    });
  });

  it('numbers each question among those of its type on its page, in page order: gaps and closed questions mixed', () => {
    const choice = (id: string) =>
      `<astl-choice id="${id}"><astl-prompt>Which is right?</astl-prompt>` +
      `<astl-option id="${id}a" correct>He goes</astl-option><astl-option id="${id}b">He go</astl-option></astl-choice>`;
    const source = [
      '<astl-doc lang="pl"><astl-page id="p1">',
      '<p>She <astl-gap id="g1" answer="plays"></astl-gap> tennis.</p>',
      choice('q1'),
      '<p>My parents <astl-gap id="g2" answer="live"></astl-gap> in <astl-gap id="g3" answer="London"></astl-gap>.</p>',
      '<astl-columns><astl-column>',
      choice('q2'),
      '</astl-column><astl-column><p>The bus <astl-gap id="g4" answer="leaves"></astl-gap> at eight.</p>',
      '</astl-column></astl-columns>',
      '<astl-check id="c1" for="g1 q1 g2 g3 q2 g4"></astl-check>',
      '</astl-page><astl-page id="p2">',
      '<p>We <astl-gap id="g5" answer="are"></astl-gap> late.</p>',
      choice('q3'),
      '<astl-check id="c2"></astl-check>',
      '</astl-page></astl-doc>',
    ].join('\n');
    const labels = (authoring: Authoring, id: string) => {
      const targets = field(authoring.inspect(element(source, id), source), 'for');
      return 'targets' in targets ? targets.targets.map((target) => target.label) : [];
    };
    expect(labels(pl, 'c1')).toEqual([
      'Luka 1',
      'Pytanie zamknięte 1',
      'Luka 2',
      'Luka 3',
      'Pytanie zamknięte 2',
      'Luka 4',
    ]);
    expect(labels(en, 'c1')).toEqual([
      'Gap 1',
      'Closed question 1',
      'Gap 2',
      'Gap 3',
      'Closed question 2',
      'Gap 4',
    ]);
    // Each page counts its own.
    expect(labels(pl, 'c2')).toEqual(['Luka 1', 'Pytanie zamknięte 1']);
  });

  it('a question it checks names it (checkedBy); none without the document or a check', () => {
    expect(en.inspect(element(CHECKS, 'g2'), CHECKS)?.checkedBy).toEqual({
      id: 'c1',
      name: 'Check button 1',
    });
    expect(pl.inspect(element(CHECKS, 'q1'), CHECKS)?.checkedBy).toEqual({
      id: 'c2',
      name: '„Check the choice”',
    });
    expect(en.inspect(element(CHECKS, 'g2'))?.checkedBy).toBeUndefined();
    const unchecked = CHECKS.replace('<astl-check id="c1"></astl-check>', '');
    expect(en.inspect(element(unchecked, 'g2'), unchecked)?.checkedBy).toBeUndefined();
  });

  it('writes what its card changes: the button text, the questions ticked (none: an empty for)', () => {
    const html = element(CHECKS, 'c1');
    expect(en.update(html, { kind: 'attribute', name: 'label', value: 'Check the sentences' })).toBe(
      '<astl-check id="c1" label="Check the sentences"></astl-check>',
    );
    expect(en.update(html, { kind: 'attribute', name: 'for', value: 'g1 g2' })).toBe(
      '<astl-check id="c1" for="g1 g2"></astl-check>',
    );
    expect(en.update(html, { kind: 'attribute', name: 'for', value: '' })).toBe(
      '<astl-check id="c1" for=""></astl-check>',
    );
  });
});

describe('inspect', () => {
  it('builds the gap form from its descriptor', () => {
    const model = pl.inspect(
      '<astl-gap id="g1" answer="ssak" case="sensitive" width="12"><astl-alt>ssaki</astl-alt><astl-alt>ssakiem</astl-alt></astl-gap>',
    );
    expect(model).toMatchObject({ tag: 'astl-gap', id: 'g1', label: 'Luka', icon: 'text-t' });
    expect(model?.fields.map((f) => f.label)).toEqual([
      'Odpowiedź',
      'Akceptuj też',
      'Przykład',
      'Brudnopis (bez oceniania)',
      'Typ odpowiedzi',
      'Wielkie litery',
      'Znaki diakrytyczne',
      'Tolerancja (±)',
      'Tylko ten sam zapis',
      'Pole na całości',
      'Szerokość w znakach',
      'Punkty',
      'Pole',
    ]);
    // Not required: a worked example needs none, and the engine reports a missing one (GAP_ANSWER_MISSING) otherwise.
    expect(field(model, 'answer')).toMatchObject({
      control: 'text',
      value: 'ssak',
      required: false,
      help: null,
    });
    expect(field(model, 'astl-alt')).toMatchObject({
      kind: 'text-list',
      values: ['ssaki', 'ssakiem'],
      max: 20,
    });
    expect(field(model, 'type')).toMatchObject({
      control: 'select',
      value: 'text',
      options: [
        { value: 'text', label: 'Tekst' },
        { value: 'number', label: 'Liczba' },
        { value: 'fraction', label: 'Ułamek' },
        { value: 'math', label: 'Wzór' },
        { value: 'chemistry', label: 'Wzór chemiczny' },
      ],
    });
    expect(field(model, 'case')).toMatchObject({ control: 'select', value: 'sensitive' });
    expect(field(model, 'marks')).toMatchObject({ value: 'strict', help: 'Na przykład ą, ę, ł, ż.' });
    expect(field(model, 'tolerance')).toMatchObject({
      control: 'number',
      value: '',
      min: 0,
      max: null,
      step: 'any',
    });
    expect(field(model, 'width')).toMatchObject({
      control: 'number',
      value: '12',
      min: 1,
      max: 40,
      step: '1',
    });
    expect(field(model, 'points')).toMatchObject({ control: 'number', value: '1', min: 0.01, max: 1000 });
  });

  it('builds the choice form: correct options by their text, booleans, scoring modes', () => {
    const model = en.inspect(CHOICE);
    expect(field(model, 'astl-option')).toMatchObject({
      kind: 'child-flag',
      attribute: 'correct',
      label: 'Correct answers',
      children: [
        { index: 0, id: 'a', label: 'Wydra', checked: true },
        { index: 1, id: 'b', label: 'Pstrąg', checked: false },
        { index: 2, id: 'c', label: 'Kret', checked: true },
      ],
    });
    expect(field(model, 'multiple')).toMatchObject({ control: 'checkbox', checked: true });
    expect(field(model, 'shuffle')).toMatchObject({ control: 'checkbox', checked: false });
    expect(field(model, 'scoring')).toMatchObject({
      control: 'select',
      value: 'all',
      help: 'Partial points only count with several correct answers.',
      options: [
        { value: 'all', label: 'All or nothing' },
        { value: 'per-option', label: 'Points for each answer' },
      ],
    });
  });

  it('keeps unknown values visible and labels empty options', () => {
    const model = pl.inspect(
      '<astl-choice id="q" scoring="bogus"><astl-option id="a"> </astl-option><astl-option id="b"><b>B</b> b</astl-option></astl-choice>',
    );
    expect(field(model, 'scoring')).toMatchObject({ value: 'bogus' });
    const scoring = field(model, 'scoring');
    expect(
      scoring.kind === 'attribute' && scoring.control === 'select' ? scoring.options : [],
    ).toContainEqual({
      value: 'bogus',
      label: 'bogus',
    });
    expect(field(model, 'astl-option')).toMatchObject({
      children: [{ label: 'Element 1 (pusty)' }, { label: 'B b' }],
    });
  });

  it('hides what a scratch field never asks for: its answer, alternatives, example and scoring', () => {
    const model = pl.inspect('<astl-gap id="g1" variant="boxes" width="1" scratch></astl-gap>');
    expect(model?.ungraded).toBe(true);
    expect(model?.fields.map((f) => f.label)).toEqual([
      'Brudnopis (bez oceniania)',
      'Typ odpowiedzi',
      'Pole na całości',
      'Szerokość w znakach',
      'Pole',
    ]);
  });

  it('derives fields from the manifest when the descriptor has none', () => {
    const derived = createAuthoring({
      engine,
      descriptors: [{ ...gapEditor, fields: undefined } as unknown as typeof gapEditor, choiceEditor],
      locale: 'pl',
    });
    const gap = derived.inspect('<astl-gap id="g" answer="x"></astl-gap>');
    expect(gap?.fields.map((f) => ('tag' in f ? f.tag : f.name))).toEqual([
      'answer',
      'example',
      'scratch',
      'type',
      'exact',
      'mixed',
      'case',
      'marks',
      'tolerance',
      'width',
      'astl-alt',
      'scoring',
      'points',
      'variant',
    ]);
    // Labels come from `editor.<name>` keys, else the raw name.
    expect(gap?.fields.map((f) => f.label)).toContain('Odpowiedź');
    expect(field(gap, 'astl-alt').label).toBe('astl-alt');
    expect(field(gap, 'scoring')).toMatchObject({
      control: 'select',
      options: [{ value: 'all', label: 'all' }],
    });
  });

  it('adds the variant picker after the fields for a manifest with variants, once', () => {
    const manifest = { ...gapDefinition.manifest, variants: { default: 'box', values: ['box', 'line'] } };
    const catalog = {
      namespace: manifest.messages,
      locale: 'en',
      messages: {
        'editor.variant': 'Look',
        'editor.value.variant.box': 'Box',
        'editor.value.variant.line': 'Line',
      },
    };
    const kit = (fields: typeof gapEditor.fields) =>
      createAuthoring({
        engine: createEngine({ components: [{ ...gapDefinition, manifest }], secret: SECRET }),
        descriptors: [
          {
            ...gapEditor,
            manifest,
            fields,
            messages: [...(gapEditor.messages ?? []), catalog],
          } as typeof gapEditor,
        ],
        locale: 'en',
      });
    const names = (model: InspectorModel | null) => model?.fields.map((f) => ('tag' in f ? f.tag : f.name));
    const listed = kit(gapEditor.fields);
    expect(names(listed.inspect('<astl-gap id="g" answer="x"></astl-gap>'))).toEqual([
      ...(gapEditor.fields ?? []).map((f) => ('tag' in f ? f.tag : f.name)),
      'variant',
    ]);
    expect(field(listed.inspect('<astl-gap id="g" answer="x"></astl-gap>'), 'variant')).toMatchObject({
      control: 'select',
      label: 'Look',
      value: 'box',
      options: [
        { value: 'box', label: 'Box' },
        { value: 'line', label: 'Line' },
      ],
    });
    expect(
      field(listed.inspect('<astl-gap id="g" answer="x" variant="line"></astl-gap>'), 'variant'),
    ).toMatchObject({ value: 'line' });
    // Derived fields get it too; a descriptor that lists it keeps its own place, and there is only that one.
    expect(names(kit(undefined).inspect('<astl-gap id="g" answer="x"></astl-gap>'))?.at(-1)).toBe('variant');
    const own = kit([
      { kind: 'attribute', name: 'variant', label: 'editor.variant' },
      { kind: 'attribute', name: 'answer', label: 'editor.answer' },
    ]);
    expect(names(own.inspect('<astl-gap id="g" answer="x"></astl-gap>'))).toEqual(['variant', 'answer']);
  });

  it('gives a list of values a checkbox for each, labelled from the catalogs; unwritten, the default is ticked', () => {
    const sides = {
      name: 'sides',
      type: 'tokens',
      values: ['top', 'end', 'bottom'],
      default: 'top end',
      visibility: 'public',
    } as const;
    // The same list without a default: nothing has to be ticked.
    const { default: _, ...marks } = { ...sides, name: 'marked' };
    const { attributes } = gapDefinition.manifest;
    const manifest = { ...gapDefinition.manifest, attributes: [sides, marks, ...attributes] };
    const catalog = {
      namespace: manifest.messages,
      locale: 'en',
      messages: {
        'editor.sides': 'Sides',
        'editor.value.sides.top': 'Above',
        'editor.value.sides.end': 'After',
      },
    };
    const kit = createAuthoring({
      engine: createEngine({ components: [{ ...gapDefinition, manifest }], secret: SECRET }),
      descriptors: [
        { ...gapEditor, manifest, fields: undefined, messages: [catalog] } as unknown as typeof gapEditor,
      ],
      locale: 'en',
    });
    const model = (attributes: string) =>
      field(kit.inspect(`<astl-gap id="g"${attributes}></astl-gap>`), 'sides');
    expect(model('')).toEqual({
      kind: 'attribute',
      control: 'checkboxes',
      name: 'sides',
      label: 'Sides',
      help: null,
      options: [
        { value: 'top', label: 'Above', checked: true },
        { value: 'end', label: 'After', checked: true },
        { value: 'bottom', label: 'bottom', checked: false },
      ],
      required: true,
    });
    expect(field(kit.inspect('<astl-gap id="g"></astl-gap>'), 'marked')).toMatchObject({
      options: [{ checked: false }, { checked: false }, { checked: false }],
      required: false,
    });
    const ticked = (attributes: string) => {
      const found = model(attributes);
      return found.kind === 'attribute' && found.control === 'checkboxes'
        ? found.options.filter((o) => o.checked).map((o) => o.value)
        : null;
    };
    expect(ticked(' sides="bottom top"')).toEqual(['top', 'bottom']);
    // As written, though the engine refuses it: nothing is ticked that is not there.
    expect([ticked(' sides=""'), ticked(' sides="left end"')]).toEqual([[], ['end']]);
  });

  it('returns null for unknown elements and non-elements', () => {
    expect(pl.inspect('<astl-gapp id="g"></astl-gapp>')).toBeNull();
    expect(pl.inspect('just text')).toBeNull();
    expect(pl.inspect('<!-- c --> <astl-gap id="g" answer="a"></astl-gap>')?.id).toBe('g');
  });
});

describe('update', () => {
  const set = (html: string, name: string, value: string | boolean | null) =>
    pl.update(html, { kind: 'attribute', name, value });

  it('sets, adds and removes attributes in place', () => {
    expect(set(GAP, 'answer', 'kot')).toBe(GAP.replace('answer="ssak"', 'answer="kot"'));
    expect(set(GAP, 'case', 'sensitive')).toBe(
      GAP.replace('answer="ssak"', 'answer="ssak" case="sensitive"'),
    );
    expect(set(set(GAP, 'case', 'sensitive'), 'case', null)).toBe(GAP);
    expect(set(GAP, 'answer', 'ssak')).toBe(GAP);
    expect(set(GAP, 'width', null)).toBe(GAP);
  });

  it('writes booleans bare and keeps equivalent spellings', () => {
    const plain = '<astl-choice id="q"><astl-option id="a">A</astl-option></astl-choice>';
    expect(set(plain, 'multiple', true)).toBe(plain.replace('id="q"', 'id="q" multiple'));
    expect(set(set(plain, 'multiple', true), 'multiple', false)).toBe(plain);
    const spelled = '<astl-choice id="q" multiple="multiple"></astl-choice>';
    expect(set(spelled, 'multiple', true)).toBe(spelled);
    expect(set('<astl-choice id="q" multiple="false"></astl-choice>', 'multiple', true)).toBe(
      '<astl-choice id="q" multiple></astl-choice>',
    );
  });

  it('escapes values and keeps the formatting of multi-line tags', () => {
    const tag = '<astl-gap\n  id="g1"\n  answer=\'x\'\n></astl-gap>';
    expect(set(tag, 'answer', 'a "b" & c')).toBe(
      '<astl-gap\n  id="g1"\n  answer="a &quot;b&quot; &amp; c"\n></astl-gap>',
    );
    expect(set(tag, 'case', 'sensitive')).toBe(
      '<astl-gap\n  id="g1"\n  answer=\'x\' case="sensitive"\n></astl-gap>',
    );
    expect(set('<astl-gap id="g" answer="a &amp; b"></astl-gap>', 'answer', 'a & b')).toBe(
      '<astl-gap id="g" answer="a &amp; b"></astl-gap>',
    );
  });

  it('removes every copy of a duplicated attribute and refuses bad names', () => {
    expect(set('<astl-gap id="g" case="a" case="b"></astl-gap>', 'case', null)).toBe(
      '<astl-gap id="g"></astl-gap>',
    );
    expect(() => set(GAP, 'on click', 'x')).toThrow(/Invalid attribute name/);
  });

  it('replaces text-list children with minimal edits', () => {
    const list = (html: string, values: string[]) =>
      pl.update(html, { kind: 'text-list', tag: 'astl-alt', values });
    const bare = '<astl-gap id="g" answer="a"></astl-gap>';
    expect(list(bare, ['b'])).toBe('<astl-gap id="g" answer="a"><astl-alt>b</astl-alt></astl-gap>');
    expect(list(bare, [])).toBe(bare);
    expect(list(GAP, ['ssaki', 'ssakiem'])).toBe(
      GAP.replace('</astl-alt>', '</astl-alt><astl-alt>ssakiem</astl-alt>'),
    );
    expect(list(GAP, ['ssacy'])).toBe(GAP.replace('>ssaki<', '>ssacy<'));
    expect(list(GAP, [])).toBe('<astl-gap id="g1" answer="ssak"></astl-gap>');
    expect(list(GAP, ['a < b & c'])).toContain('<astl-alt>a &lt; b &amp; c</astl-alt>');
    expect(list('<astl-gap id="g" answer="a"/>', ['b'])).toBe(
      '<astl-gap id="g" answer="a"><astl-alt>b</astl-alt></astl-gap>',
    );
  });

  it('reuses the whitespace between children for new ones and removes it with them', () => {
    const spaced = '<astl-gap id="g" answer="a">\n  <astl-alt>b</astl-alt>\n</astl-gap>';
    const two = pl.update(spaced, { kind: 'text-list', tag: 'astl-alt', values: ['b', 'c'] });
    expect(two).toBe(
      '<astl-gap id="g" answer="a">\n  <astl-alt>b</astl-alt>\n  <astl-alt>c</astl-alt>\n</astl-gap>',
    );
    expect(pl.update(two, { kind: 'text-list', tag: 'astl-alt', values: ['b'] })).toBe(spaced);
    expect(pl.update(two, { kind: 'text-list', tag: 'astl-alt', values: ['c'] })).toBe(
      spaced.replace('>b<', '>c<'),
    );
  });

  it('toggles child flags by index', () => {
    const flag = (html: string, index: number, value: boolean): string =>
      pl.update(html, { kind: 'child-flag', tag: 'astl-option', attribute: 'correct', index, value });
    expect(flag(CHOICE, 1, true)).toBe(
      CHOICE.replace('<astl-option id="b">', '<astl-option id="b" correct>'),
    );
    expect(flag(CHOICE, 0, false)).toBe(
      CHOICE.replace('<astl-option id="a" correct>', '<astl-option id="a">'),
    );
    expect(flag(flag(CHOICE, 0, false), 0, true)).toBe(CHOICE);
    expect(flag(CHOICE, 0, true)).toBe(CHOICE);
    expect(flag(CHOICE, 9, true)).toBe(CHOICE);
  });

  it('builds the categorise form and sets the category of each card by index', () => {
    const html =
      '<astl-categorise id="c"><astl-category id="b">Birds</astl-category><astl-category id="f"> </astl-category>' +
      '<astl-card id="s" category="b">Sparrow</astl-card><astl-card id="t">Trout</astl-card>' +
      '<astl-card id="x" category="gone"><em>Eel</em></astl-card></astl-categorise>';
    expect(field(en.inspect(html), 'astl-card')).toMatchObject({
      kind: 'child-choice',
      attribute: 'category',
      label: 'Group of each card',
      help: 'Each card belongs to exactly one group.',
      control: 'select',
      children: [
        {
          index: 0,
          id: 's',
          label: 'Sparrow',
          value: 'b',
          options: [
            { value: 'b', label: 'Birds' },
            { value: 'f', label: 'Item 2 (empty)' },
          ],
        },
        { index: 1, label: 'Trout', value: '', options: [{ value: '', label: '(not set)' }, {}, {}] },
        { index: 2, label: 'Eel', value: 'gone', options: [{}, {}, { value: 'gone', label: 'gone' }] },
      ],
    });
    const choose = (h: string, index: number, value: string | null): string =>
      pl.update(h, { kind: 'child-choice', tag: 'astl-card', attribute: 'category', index, value });
    expect(choose(html, 1, 'f')).toBe(html.replace('<astl-card id="t">', '<astl-card id="t" category="f">'));
    expect(choose(html, 0, 'f')).toBe(html.replace('id="s" category="b"', 'id="s" category="f"'));
    expect(choose(html, 0, null)).toBe(html.replace('id="s" category="b"', 'id="s"'));
    expect(choose(html, 0, 'b')).toBe(html);
    expect(choose(html, 7, 'b')).toBe(html);
  });

  it('asks for the sets of each card in the layout with two sets, for its one group in the other', () => {
    const cards =
      '<astl-card id="s" category="b">Sparrow</astl-card><astl-card id="t" category="b f">Swims</astl-card>' +
      '<astl-card id="x" category="">Glows</astl-card>';
    const groups =
      '<astl-categorise id="c"><astl-category id="b">Birds</astl-category><astl-category id="f">Fish</astl-category>' +
      `${cards}</astl-categorise>`;
    const names = (html: string) => en.inspect(html)?.fields.map((f) => ('name' in f ? f.name : f.kind));
    const rest = ['child-choice', 'child-table', 'scoring', 'points'];
    // Without the attribute it is the default layout; one the type does not know is the default too.
    for (const html of [groups, en.update(groups, { kind: 'attribute', name: 'variant', value: 'later' })]) {
      expect(names(html)).toEqual(['variant', ...rest]);
      expect(field(en.inspect(html), 'astl-card')).toMatchObject({
        label: 'Group of each card',
        control: 'select',
      });
    }
    const sets = en.update(groups, { kind: 'attribute', name: 'variant', value: 'venn' });
    expect(names(sets)).toEqual(['variant', 'outside', ...rest]);
    const offered = [
      { value: 'b', label: 'Birds' },
      { value: 'f', label: 'Fish' },
    ];
    expect(field(en.inspect(sets), 'astl-card')).toMatchObject({
      label: 'Sets of each card',
      control: 'checkboxes',
      children: [
        { label: 'Sparrow', value: 'b', options: offered },
        { label: 'Swims', value: 'b f', options: offered },
        { label: 'Glows', value: '', options: offered },
      ],
    });
  });

  it('lists a child that is only a picture by its alt text, a decorative one as empty', () => {
    const picture = (alt: string) => `<img src="https://assets.example.org/bird.svg" alt="${alt}">`;
    const html =
      `<astl-categorise id="c"><astl-category id="b">${picture('A bird')}</astl-category>` +
      `<astl-category id="f">${picture('')}</astl-category>` +
      `<astl-card id="s" category="b">${picture('A small bird')} sparrow</astl-card></astl-categorise>`;
    expect(field(en.inspect(html), 'astl-card')).toMatchObject({
      children: [
        {
          label: 'A small bird sparrow',
          options: [
            { value: 'b', label: 'A bird' },
            { value: 'f', label: 'Item 2 (empty)' },
          ],
        },
      ],
    });
  });

  it('lists the groups of a categorise as a table with the palette slot of each, a number from 1 to 8', () => {
    const html =
      '<astl-categorise id="c"><astl-category id="b" palette="3">Birds</astl-category><astl-category id="f">Fish</astl-category>' +
      '<astl-card id="s" category="b">Sparrow</astl-card><astl-card id="t" category="f">Trout</astl-card></astl-categorise>';
    expect(field(en.inspect(html), 'astl-category')).toMatchObject({
      kind: 'child-table',
      label: 'Groups',
      columns: [{ attribute: 'palette', label: 'Colour', control: 'number', min: 1, max: 8, step: '1' }],
      rows: [
        { index: 0, id: 'b', label: 'Birds', values: ['3'] },
        { index: 1, id: 'f', label: 'Fish', values: [''] },
      ],
      min: 2,
      max: 6,
    });
  });

  it('round-trips through inspect', () => {
    const changes: InspectorChange[] = [
      { kind: 'attribute', name: 'answer', value: 'kot' },
      { kind: 'attribute', name: 'type', value: 'number' },
      { kind: 'attribute', name: 'points', value: '2.5' },
      { kind: 'text-list', tag: 'astl-alt', values: ['koty', 'kotek'] },
    ];
    const html = changes.reduce((h, c) => pl.update(h, c), GAP);
    const model = pl.inspect(html);
    expect(field(model, 'answer')).toMatchObject({ value: 'kot' });
    expect(field(model, 'type')).toMatchObject({ value: 'number' });
    expect(field(model, 'points')).toMatchObject({ value: '2.5' });
    expect(field(model, 'astl-alt')).toMatchObject({ values: ['koty', 'kotek'] });
  });
});

describe('child choices', () => {
  const tfEngine = createEngine({ components: [trueFalseDefinition], secret: SECRET });
  const tf = createAuthoring({ engine: tfEngine, descriptors: [trueFalseEditor], locale: 'pl' });
  const TF =
    '<astl-true-false id="tf1"><astl-statement id="s1" answer="true">Ryby pływają.</astl-statement>' +
    '<astl-statement id="s2" answer="maybe"> </astl-statement><astl-statement id="s3">Koty szczekają.</astl-statement>' +
    '</astl-true-false>';
  const choose = (html: string, index: number, value: string | null) =>
    tf.update(html, { kind: 'child-choice', tag: 'astl-statement', attribute: 'answer', index, value });

  it('lists every child by its text with the value written on it and the enum values to pick from', () => {
    const values = [
      { value: 'true', label: 'Prawda' },
      { value: 'false', label: 'Fałsz' },
    ];
    expect(field(tf.inspect(TF), 'astl-statement')).toMatchObject({
      kind: 'child-choice',
      attribute: 'answer',
      label: 'Poprawne odpowiedzi',
      help: null,
      control: 'radios',
      // The same values for every child: no "not set" entry, and an unknown value ("maybe") adds none.
      children: [
        { index: 0, id: 's1', label: 'Ryby pływają.', value: 'true', options: values },
        { index: 1, id: 's2', label: 'Element 2 (pusty)', value: 'maybe', options: values },
        { index: 2, id: 's3', label: 'Koty szczekają.', value: '', options: values },
      ],
    });
  });

  it('sets, adds and removes the attribute of one child by index, in place', () => {
    expect(choose(TF, 0, 'false')).toBe(TF.replace('id="s1" answer="true"', 'id="s1" answer="false"'));
    expect(choose(TF, 2, 'false')).toBe(
      TF.replace('<astl-statement id="s3">', '<astl-statement id="s3" answer="false">'),
    );
    expect(choose(TF, 0, null)).toBe(TF.replace(' answer="true"', ''));
    expect(choose(choose(TF, 0, 'false'), 0, 'true')).toBe(TF);
    expect(choose(TF, 0, 'true')).toBe(TF);
    expect(choose(TF, 9, 'true')).toBe(TF);
  });

  it('offers a child several of the choices as checkboxes while its element has the attribute that allows it', () => {
    const match = createAuthoring({
      engine: createEngine({ components: [matchDefinition], secret: SECRET }),
      descriptors: [matchEditor],
      locale: 'en',
    });
    const rows =
      '<astl-row id="owl" column="f">Owl</astl-row><astl-row id="fox" column="d gone f">Fox</astl-row>' +
      '<astl-row id="carp" column="">Carp</astl-row><astl-row id="ant">Ant</astl-row>';
    const columns = '<astl-column id="f">Forest</astl-column><astl-column id="d">Desert</astl-column>';
    const one = `<astl-match id="m" scoring="all">${rows}${columns}</astl-match>`;
    const several = match.update(one, { kind: 'attribute', name: 'multiple', value: true });
    const offered = [
      { value: 'f', label: 'Forest' },
      { value: 'd', label: 'Desert' },
    ];
    // One column each: a select, with "not set" for a row without one.
    expect(field(match.inspect(one), 'astl-row')).toMatchObject({
      control: 'select',
      children: [{}, {}, { value: '', options: [{ value: '', label: '(not set)' }, ...offered] }, {}],
    });
    // Several: the same choices for each row, and an id that names none, so that it can be cleared.
    expect(field(match.inspect(several), 'astl-row')).toMatchObject({
      control: 'checkboxes',
      children: [
        { label: 'Owl', value: 'f', options: offered },
        { label: 'Fox', value: 'd gone f', options: [...offered, { value: 'gone', label: 'gone' }] },
        { label: 'Carp', value: '', options: offered },
        { label: 'Ant', value: '', options: offered },
      ],
    });
    // Its layout is out then (`unless`): the field every type with variants gets does not bring it back.
    const names = (html: string) => match.inspect(html)?.fields.map((f) => ('name' in f ? f.name : f.kind));
    expect(names(one)).toEqual(['variant', 'multiple', 'child-choice', 'scoring', 'points']);
    expect(names(several)).toEqual(['multiple', 'child-choice', 'scoring', 'points']);
  });

  it('offers the enum values after the choice of none in a select, while the element has the value that reads them', () => {
    const labels = createAuthoring({
      engine: createEngine({ components: [imageLabelDefinition], secret: SECRET }),
      descriptors: [imageLabelEditor],
      locale: 'en',
    });
    const pins =
      '<astl-image-label-pin id="a" x="10" y="10" label="roof"></astl-image-label-pin>' +
      '<astl-image-label-pin id="b" x="20" y="60" side="right" label="door"></astl-image-label-pin>' +
      '<astl-image-label-pin id="c" x="90" y="60" side="top" label="tree"></astl-image-label-pin>';
    const list = `<astl-image-label id="il">${pins}</astl-image-label>`;
    const around = labels.update(list, { kind: 'attribute', name: 'place', value: 'outside' });
    const sides = (html: string) => labels.inspect(html)?.fields.find((f) => f.kind === 'child-choice');
    // Not beside a list, the default, whether or not it is written; what is chosen stays for when it is back.
    for (const place of [null, 'list'])
      expect(
        sides(labels.update(around, { kind: 'attribute', name: 'place', value: place })),
      ).toBeUndefined();
    const values = [
      { value: '', label: 'Automatic' },
      { value: 'left', label: 'Left' },
      { value: 'right', label: 'Right' },
    ];
    expect(sides(around)).toMatchObject({
      attribute: 'side',
      label: 'Side of each field',
      control: 'select',
      children: [
        { id: 'a', label: 'roof', value: '', options: values },
        { id: 'b', label: 'door', value: 'right', options: values },
        { id: 'c', label: 'tree', value: 'top', options: [...values, { value: 'top', label: 'top' }] },
      ],
    });
    const choose = (html: string, index: number, value: string | null) =>
      labels.update(html, {
        kind: 'child-choice',
        tag: 'astl-image-label-pin',
        attribute: 'side',
        index,
        value,
      });
    expect(choose(around, 1, null)).toBe(around.replace(' side="right"', ''));
    expect(sides(choose(around, 0, 'left'))).toMatchObject({ children: [{ value: 'left' }, {}, {}] });
  });

  it('derives a child choice for an enum attribute of a child', () => {
    const derived = createAuthoring({
      engine: tfEngine,
      descriptors: [{ ...trueFalseEditor, fields: undefined } as unknown as typeof trueFalseEditor],
      locale: 'pl',
    });
    expect(derived.inspect(TF)?.fields.map((f) => [f.kind, 'tag' in f ? f.tag : f.name])).toEqual([
      ['attribute', 'true-label'],
      ['attribute', 'false-label'],
      ['child-choice', 'astl-statement'],
      ['attribute', 'scoring'],
      ['attribute', 'points'],
      ['attribute', 'variant'],
    ]);
    expect(field(derived.inspect(TF), 'astl-statement')).toMatchObject({ control: 'radios' });
  });
});

describe('child texts', () => {
  const wsEngine = createEngine({ components: [wordSearchDefinition], secret: SECRET });
  const ws = createAuthoring({ engine: wsEngine, descriptors: [wordSearchEditor], locale: 'en' });
  const WS =
    '<astl-word-search id="ws"><astl-search-word id="a">cat</astl-search-word><astl-search-word id="b" word="dog">It <em>barks</em></astl-search-word>' +
    '<astl-search-word id="c"> </astl-search-word></astl-word-search>';
  const write = (html: string, index: number, value: string | null) =>
    ws.update(html, {
      kind: 'child-attributes',
      tag: 'astl-search-word',
      index,
      attributes: { word: value },
    });

  it('lists every child by its text with the free text written on it', () => {
    expect(field(ws.inspect(WS), 'astl-search-word')).toMatchObject({
      kind: 'child-text',
      attribute: 'word',
      label: 'Hidden words of clues',
      children: [
        { index: 0, id: 'a', label: 'cat', value: '' },
        { index: 1, id: 'b', label: 'It barks', value: 'dog' },
        { index: 2, id: 'c', label: 'Item 3 (empty)', value: '' },
      ],
    });
  });

  it('shows the settings of the layout an element has, written or by default, and keeps those of the other', () => {
    const fields = (html: string) =>
      (ws.inspect(html)?.fields ?? []).flatMap((f) => (f.kind === 'attribute' ? [f] : []));
    const names = (html: string) => fields(html).map((f) => f.name);
    const set = (html: string, name: string, value: string) =>
      ws.update(html, { kind: 'attribute', name, value });
    const square = ['size', 'right', 'down', 'down-right', 'left', 'up', 'up-left', 'down-left', 'up-right'];
    const around = (own: readonly string[]) => ['layout', ...own, 'scoring', 'points'];
    // A square, the default: its size and the eight directions. A line: its letters and the two along it.
    expect(names(WS)).toEqual(around(square));
    const line = set(set(WS, 'size', '12'), 'layout', 'line');
    expect(names(line)).toEqual(around(['length', 'right', 'left']));
    expect(names(set(line, 'layout', 'grid'))).toEqual(around(square));
    expect(names(set(line, 'layout', 'snake')), 'a value that is none').toEqual([
      'layout',
      'scoring',
      'points',
    ]);
    // What is written for the square stays for when it is back.
    expect(line).toMatch(/^<astl-word-search id="ws" size="12" layout="line">/);
    // The same direction in both, told of its own default.
    const help = (html: string) => fields(html).find((f) => f.name === 'right')?.help;
    expect([help(WS), help(line)]).toEqual(['None ticked: the first three.', 'None ticked: left to right.']);
    expect(fields(line)[0]).toMatchObject({
      control: 'select',
      label: 'Layout',
      value: 'line',
      options: [
        { value: 'grid', label: 'A square of letters' },
        { value: 'line', label: 'One line of letters' },
      ],
    });
  });

  it('shows the setting of one tool while the list of tools has it', () => {
    const engine = createEngine({ components: [drawingDefinition], secret: SECRET });
    const boards = createAuthoring({ engine, descriptors: [drawingEditor], locale: 'en' });
    const names = (tools: string) =>
      boards
        .inspect(`<astl-drawing id="d"${tools} graphs><astl-prompt>Draw it.</astl-prompt></astl-drawing>`)
        ?.fields.flatMap((f) => (f.kind === 'attribute' ? [f.name] : []));
    expect(names('')).toContain('graphs');
    expect(names(' tools="axes draw"')).toContain('graphs');
    expect(names(' tools="draw text"')).not.toContain('graphs');
  });

  it('writes, changes and removes the attribute of one child by index, in place', () => {
    expect(write(WS, 0, 'cat')).toBe(
      WS.replace('<astl-search-word id="a">', '<astl-search-word id="a" word="cat">'),
    );
    expect(write(WS, 1, 'puppy')).toBe(WS.replace('word="dog"', 'word="puppy"'));
    expect(write(WS, 1, null)).toBe(WS.replace(' word="dog"', ''));
    expect(write(write(WS, 2, 'x'), 2, null)).toBe(WS);
    expect(write(WS, 1, 'dog')).toBe(WS);
    expect(write(WS, 7, 'x')).toBe(WS);
  });
});

describe('choices from another element of the document', () => {
  const kit = createAuthoring({
    engine: createEngine({ components: [dropDefinition, wordBankDefinition], secret: SECRET }),
    descriptors: [dropEditor, wordBankEditor],
    locale: 'en',
  });
  const DROP = '<astl-drop id="d1" answer="b" bank="bank-1"></astl-drop>';
  const DOC =
    `<astl-doc lang="en"><p>The Sun is a ${DROP}.</p><astl-word-bank id="bank-1"><astl-word id="a">star</astl-word>` +
    '<astl-word id="b"><em>planet</em></astl-word><astl-word id="c"> </astl-word></astl-word-bank></astl-doc>';
  const answer = (html: string, source?: string) => field(kit.inspect(html, source), 'answer');

  it('lists the words of the bank the drop names, by their text, when the document is given', () => {
    const words = [
      { value: 'a', label: 'star' },
      { value: 'b', label: 'planet' },
      { value: 'c', label: 'Item 3 (empty)' },
    ];
    expect(answer(DROP, DOC)).toMatchObject({
      kind: 'attribute',
      control: 'select',
      name: 'answer',
      label: 'Correct word',
      value: 'b',
      options: words,
    });
    // Not set yet: "not set" first. A word the bank does not have stays visible, so it can be seen and changed.
    expect(answer(DROP.replace(' answer="b"', ''), DOC)).toMatchObject({
      value: '',
      options: [{ value: '', label: '(not set)' }, ...words],
    });
    expect(answer(DROP.replace('answer="b"', 'answer="moon"'), DOC)).toMatchObject({
      value: 'moon',
      options: [...words, { value: 'moon', label: 'moon' }],
    });
  });

  it('keeps the text field without the document or without the bank it names', () => {
    expect(answer(DROP)).toMatchObject({ control: 'text', value: 'b' });
    expect(answer(DROP.replace('bank-1', 'bank-2'), DOC)).toMatchObject({ control: 'text', value: 'b' });
    expect(answer(DROP.replace(' bank="bank-1"', ''), DOC)).toMatchObject({ control: 'text', value: 'b' });
  });
});

describe('child tables', () => {
  const xwEngine = createEngine({ components: [crosswordDefinition], secret: SECRET });
  const xw = createAuthoring({ engine: xwEngine, descriptors: [crosswordEditor], locale: 'en' });
  const XW =
    '<astl-crossword id="x" rows="5" columns="5"><astl-crossword-word id="crossword-word-3" answer="CAT" row="0" column="0" direction="across">A <em>pet</em></astl-crossword-word>' +
    '<astl-crossword-word id="b" answer="COW" row="0" column="0" direction="sideways"> </astl-crossword-word></astl-crossword>';

  it('lists every child as a row by its text, with a control per column picked by the attribute type', () => {
    const table = field(xw.inspect(XW), 'astl-crossword-word');
    expect(table).toMatchObject({
      kind: 'child-table',
      label: 'Words',
      rows: [
        { index: 0, id: 'crossword-word-3', label: 'A pet', values: ['CAT', '0', '0', 'across', ''] },
        { index: 1, id: 'b', label: 'Item 2 (empty)', values: ['COW', '0', '0', 'sideways', ''] },
      ],
      min: 1,
      max: null,
    });
    if (table.kind !== 'child-table') throw new Error('not a table');
    expect(
      table.columns.map((c) => [c.attribute, c.label, c.control, c.step, c.min, c.max, c.required]),
    ).toEqual([
      ['answer', 'Answer', 'text', 'any', null, null, true],
      ['row', 'Row', 'number', '1', 0, 29, false],
      ['column', 'Column', 'number', '1', 0, 29, false],
      ['direction', 'Direction', 'select', 'any', null, null, false],
      ['key', 'Keyword letter', 'number', '1', 1, 30, false],
    ]);
    expect(table.columns[3]?.options).toEqual([
      { value: 'across', label: 'Across' },
      { value: 'down', label: 'Down' },
    ]);
    // A new row: a local id no child has, and the first value of each required attribute.
    expect(table.added).toEqual({ id: 'crossword-word-4', answer: '' });
  });

  it('adds a row after the last child, changes one cell in place and removes a row', () => {
    const table = field(xw.inspect(XW), 'astl-crossword-word');
    if (table.kind !== 'child-table') throw new Error('not a table');
    const added = xw.update(XW, { kind: 'child-add', tag: 'astl-crossword-word', attributes: table.added });
    expect(added).toBe(
      XW.replace(
        '</astl-crossword>',
        '<astl-crossword-word id="crossword-word-4" answer=""></astl-crossword-word></astl-crossword>',
      ),
    );
    const set = (attributes: Record<string, string | null>) =>
      xw.update(XW, { kind: 'child-attributes', tag: 'astl-crossword-word', index: 1, attributes });
    expect(set({ direction: 'down' })).toBe(XW.replace('sideways', 'down'));
    expect(set({ row: '2', column: '1' })).toBe(
      XW.replace('answer="COW" row="0" column="0"', 'answer="COW" row="2" column="1"'),
    );
    expect(xw.update(added, { kind: 'child-remove', tag: 'astl-crossword-word', index: 2 })).toBe(XW);
  });

  it("makes a column a select of other children's ids by their text, and names a row that says nothing by `item`", () => {
    const tlEngine = createEngine({ components: [timelineDefinition], secret: SECRET });
    const tl = createAuthoring({ engine: tlEngine, descriptors: [timelineEditor], locale: 'en' });
    const TL =
      '<astl-timeline id="t" min="0" max="10" step="1"><astl-timeline-event id="a">Start</astl-timeline-event>' +
      '<astl-timeline-event id="b"> </astl-timeline-event>' +
      '<astl-timeline-slot id="x" at="3" answer="a"></astl-timeline-slot>' +
      '<astl-timeline-slot id="y" at="7" answer="gone"></astl-timeline-slot></astl-timeline>';
    const table = field(tl.inspect(TL), 'astl-timeline-slot');
    if (table.kind !== 'child-table') throw new Error('not a table');
    expect(table.rows.map((r) => [r.label, r.values])).toEqual([
      ['Field at 3', ['3', 'a']],
      ['Field at 7', ['7', 'gone']],
    ]);
    expect(table.columns.map((c) => [c.attribute, c.control])).toEqual([
      ['at', 'text'],
      ['answer', 'select'],
    ]);
    // A table with `present` shows only while there is such a child: none for markers, letters or events' places here.
    const tags = (html: string) =>
      (tl.inspect(html)?.fields ?? []).flatMap((f) => (f.kind === 'child-table' ? [f.tag] : []));
    expect(tags(TL)).toEqual(['astl-timeline-slot', 'astl-timeline-span']);
    const placing =
      '<astl-timeline id="t" min="0" max="10" step="1"><astl-timeline-event id="a" at="3">Start</astl-timeline-event></astl-timeline>';
    expect(tags(placing)).toEqual(['astl-timeline-event', 'astl-timeline-span']);
    // The events by their text (an empty one numbered), whatever a row holds: the inspector adds a value none names.
    expect(table.columns[1]?.options).toEqual([
      { value: 'a', label: 'Start' },
      { value: 'b', label: 'Item 2 (empty)' },
    ]);
  });

  describe('of a type that draws a shape or shows a picture', () => {
    const co = createAuthoring({
      engine: createEngine({ components: [colorDefinition], secret: SECRET }),
      descriptors: [colorEditor],
      locale: 'en',
    });
    const swatch = (color: string, i: number) =>
      `<astl-color-swatch id="s${i}" color="${color}"></astl-color-swatch>`;
    const colouring = (attributes: string, colors: readonly string[], rest = '') =>
      `<astl-color id="c"${attributes}>${colors.map(swatch).join('')}${rest}</astl-color>`;
    const AREAS =
      '<astl-color-region id="a" x="0" y="0" width="9" height="9" label="Hat" answer="s1"></astl-color-region>' +
      '<astl-color-region id="b" x="9" y="9" width="9" height="9"></astl-color-region>';

    it('gives a new row a value of a required list that no other row has, the first when none is left', () => {
      const added = (...colors: string[]) => {
        const table = field(co.inspect(colouring(' shape="circle"', colors)), 'astl-color-swatch');
        if (table.kind !== 'child-table') throw new Error('not a table');
        return table.added;
      };
      expect(added()).toEqual({ id: 'color-swatch-1', color: 'red' });
      expect(added('blue')).toEqual({ id: 'color-swatch-2', color: 'red' });
      expect(added('yellow', 'red')).toEqual({ id: 'color-swatch-3', color: 'orange' });
      const all = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'brown', 'gray'];
      expect(added(...all)).toEqual({ id: 'color-swatch-10', color: 'red' });
    });

    it('shows the fields of a picture, of a circle or of a rectangle alone, by `when`', () => {
      const shown = (attributes: string) =>
        co
          .inspect(colouring(attributes, ['red'], AREAS))
          ?.fields.map((f) =>
            f.kind === 'attribute'
              ? f.name
              : f.kind === 'child-table'
                ? f.columns.map((c) => c.attribute)
                : f.kind,
          );
      const picture = ['shape', 'picture-regions', 'alt', ['color', 'label'], 'child-choice'];
      // By the manifest's default too, and nothing for a shape there is none of.
      expect(shown('')).toEqual([...picture, 'scoring', 'points']);
      expect(shown(' shape="picture"')).toEqual([...picture, 'scoring', 'points']);
      const counts = ['color', 'count', 'label'];
      expect(shown(' shape="circle"')).toEqual(['shape', 'parts', counts, 'scoring', 'points']);
      expect(shown(' shape="rect"')).toEqual(['shape', 'parts', 'columns', counts, 'scoring', 'points']);
      expect(shown(' shape="star"')).toEqual(['shape', 'scoring', 'points']);
    });

    it('names a child that says nothing by the `item` of its table wherever it is listed', () => {
      const model = co.inspect(colouring('', ['green', 'blue', 'mauve'], AREAS));
      const table = field(model, 'astl-color-swatch');
      expect(table.kind === 'child-table' && table.rows.map((r) => r.label)).toEqual([
        'Green',
        'Blue',
        'Colour 3',
      ]);
      const answers = model?.fields.find((f) => f.kind === 'child-choice');
      if (answers?.kind !== 'child-choice') throw new Error('no choice');
      expect(answers.children.map((c) => [c.label, c.value])).toEqual([
        ['Hat', 's1'],
        ['Zone 2', ''],
      ]);
      expect(answers.children[1]?.options.map((o) => [o.value, o.label])).toEqual([
        ['', 'No colour'],
        ['s0', 'Green'],
        ['s1', 'Blue'],
        ['s2', 'Colour 3'],
      ]);
    });
  });
});

describe('validate and describe', () => {
  it('describes component and engine issues in the UI locale', () => {
    const report = pl.validate(
      '<astl-doc lang="pl"><p><astl-gap id="g1" answer=""></astl-gap><astl-gap answer="x"></astl-gap></p></astl-doc>',
    );
    expect(report.ok).toBe(false);
    expect(report.issues.map((i) => pl.describe(i))).toEqual([
      'Luka g1 nie ma odpowiedzi.',
      'Element astl-gap nie ma identyfikatora. Dodaj atrybut id.',
    ]);
    expect(report.issues.map((i) => en.describe(i))).toEqual([
      'Gap g1 has no answer.',
      'Element astl-gap has no id. Add an id attribute.',
    ]);
  });

  it('names a block component by its block on its page, a component in text by its number among its type (#31)', () => {
    const source = `<astl-doc lang="pl">
      <astl-page id="p1"><p><astl-gap id="g1" answer="a"></astl-gap></p>
        <astl-choice id="q1"><astl-option id="a" correct>A</astl-option><astl-option id="b">B</astl-option></astl-choice>
        <astl-choice id="q2"><astl-option id="a">A</astl-option><astl-option id="b">B</astl-option></astl-choice>
      </astl-page>
      <astl-page id="p2"><astl-choice id="q3"><astl-option id="a">A</astl-option><astl-option id="b">B</astl-option></astl-choice>
        <p><astl-gap id="g2" answer=""></astl-gap><astl-gap answer="x"></astl-gap></p></astl-page>
    </astl-doc>`;
    const issues = pl.validate(source).issues;
    const of = (code: string, element: string | null) => {
      const issue = issues.find((i) => i.code === code && i.at.element === element);
      if (issue === undefined) throw new Error(`no ${code} on ${element}`);
      return issue;
    };
    // The second question is block 3 of page 1, after the gap's text and the first question: its card's head says
    // "Block 3".
    expect(pl.describe(of('CHOICE_CORRECT_MISSING', 'q2'), source)).toBe(
      'Pytanie 3 na stronie 1 nie ma poprawnej odpowiedzi.',
    );
    expect(en.describe(of('CHOICE_CORRECT_MISSING', 'q2'), source)).toBe(
      'Question 3 on page 1 has no correct answer.',
    );
    expect(pl.outline(source).pages[0]?.blocks.map((b) => b.id ?? b.label)).toEqual(['Luka', 'q1', 'q2']);
    expect(en.describe(of('CHOICE_CORRECT_MISSING', 'q3'), source)).toBe(
      'Question 1 on page 2 has no correct answer.',
    );
    expect(en.describe(of('GAP_ANSWER_MISSING', 'g2'), source)).toBe('Gap 1 on page 2 has no answer.');
    expect(en.describe(of('CHOICE_CORRECT_MISSING', 'q2'))).toBe('Question q2 has no correct answer.');
    // Engine messages about the id itself keep it.
    expect(en.describe(of('ID_MISSING', null), source)).toBe(
      'Element astl-gap has no id. Add an id attribute.',
    );
    const flat =
      '<astl-doc lang="en"><p><astl-gap id="g1" answer="a"></astl-gap><astl-gap id="g2" answer=""></astl-gap></p></astl-doc>';
    const [missing] = en.validate(flat).issues;
    if (missing === undefined) throw new Error('no issue');
    expect(en.describe(missing, flat)).toBe('Gap 2 has no answer.');
  });

  it('leaves the page out of a name for a host that shows the page apart ({ page: false }), in pl and en', () => {
    const paged = `<astl-doc lang="pl">
      <astl-page id="p1"><p>Wstęp.</p></astl-page>
      <astl-page id="p2"><p>Tekst.</p>
        <astl-choice id="q1"><astl-option id="a">A</astl-option><astl-option id="b">B</astl-option></astl-choice>
        <p><astl-gap id="g1" answer=""></astl-gap></p></astl-page>
    </astl-doc>`;
    const flat = `<astl-doc lang="en"><p>Intro.</p>
      <astl-choice id="q1"><astl-option id="a">A</astl-option><astl-option id="b">B</astl-option></astl-choice></astl-doc>`;
    const of = (source: string, code: string, element: string) => {
      const issue = en.validate(source).issues.find((i) => i.code === code && i.at.element === element);
      if (issue === undefined) throw new Error(`no ${code} on ${element}`);
      return issue;
    };
    const question = of(paged, 'CHOICE_CORRECT_MISSING', 'q1');
    const gap = of(paged, 'GAP_ANSWER_MISSING', 'g1');
    // With pages: the question is block 2 of page 2, the gap the first of page 2. Without the page, the numbers stay.
    expect(pl.describe(question, paged, { page: false })).toBe('Pytanie 2 nie ma poprawnej odpowiedzi.');
    expect(en.describe(question, paged, { page: false })).toBe('Question 2 has no correct answer.');
    expect(pl.describe(gap, paged, { page: false })).toBe('Luka 1 nie ma odpowiedzi.');
    expect(en.describe(gap, paged, { page: false })).toBe('Gap 1 has no answer.');
    // The default, and `page: true`, keep the page.
    expect(pl.describe(question, paged)).toBe('Pytanie 2 na stronie 2 nie ma poprawnej odpowiedzi.');
    expect(en.describe(question, paged, { page: true })).toBe('Question 2 on page 2 has no correct answer.');
    expect(en.describe(gap, paged, {})).toBe('Gap 1 on page 2 has no answer.');
    // Without pages a name has no page to leave out.
    const lone = of(flat, 'CHOICE_CORRECT_MISSING', 'q1');
    expect(pl.describe(lone, flat, { page: false })).toBe('Pytanie 2 nie ma poprawnej odpowiedzi.');
    expect(en.describe(lone, flat, { page: false })).toBe('Question 2 has no correct answer.');
    expect(en.describe(lone, flat)).toBe('Question 2 has no correct answer.');
    // Without the document there is no name, with or without the option.
    expect(en.describe(question, undefined, { page: false })).toBe('Question q1 has no correct answer.');
  });

  it('falls back to the engine for namespaces it has no catalogs for', () => {
    const issue: Issue = {
      code: 'X_UNKNOWN',
      severity: 'error',
      namespace: 'acme.thing',
      params: {},
      at: { page: null, element: null, tag: null, path: '' },
    };
    expect(pl.describe(issue)).toBe('X_UNKNOWN');
  });
});

describe('assignIds', () => {
  it('gives pages and components without ids fresh ones and leaves the rest byte-identical', () => {
    const source = `<astl-doc lang="pl">
  <astl-page label="A">
    <p>Lis to <astl-gap answer="ssak"></astl-gap> i <astl-gap id="" answer="kot"></astl-gap>.</p>
    <astl-choice><astl-option id="a" correct>T</astl-option><astl-option id="b">N</astl-option></astl-choice>
    <p><astl-gapp></astl-gapp> <astl-gap id="gap-1" answer="x"></astl-gap></p>
  </astl-page>
  <astl-page id="page-1"><p>.</p></astl-page>
</astl-doc>`;
    const out = pl.assignIds(source);
    expect(out).toBe(
      source
        .replace('<astl-page label', '<astl-page id="page-2" label')
        .replace('<astl-gap answer="ssak">', '<astl-gap id="gap-2" answer="ssak">')
        .replace('<astl-gap id="" answer="kot">', '<astl-gap id="gap-3" answer="kot">')
        .replace('<astl-choice>', '<astl-choice id="choice-1">'),
    );
    expect(pl.validate(out).issues.filter((i) => i.code === 'ID_MISSING' || i.code === 'ID_INVALID')).toEqual(
      [],
    );
    expect(pl.assignIds(out)).toBe(out);
  });
});

describe('outline', () => {
  it('counts again once the LaTeX converter has loaded, and keeps what it counted from then on', () => {
    let here = false;
    const late = createEngine({
      components: [gapDefinition],
      secret: SECRET,
      latex: { convert: (tex, display) => (here ? latexConverter.convert(tex, display) : null) },
    });
    const kit = createAuthoring({ engine: late, descriptors: [gapEditor], locale: 'en' });
    const source =
      '<astl-doc lang="en"><p><astl-latex>\\frac{1}{</astl-latex> <astl-gap id="g1" answer="half"></astl-gap></p></astl-doc>';
    expect(kit.outline(source).errors).toBe(0);
    here = true;
    const counted = kit.outline(source);
    expect(counted.errors).toBe(1);
    expect(kit.outline(source)).toBe(counted);
  });

  it('lists pages, labels, blocks, components, points and issue counts', () => {
    const broken = DOC.replace('answer="0.5"', 'answer=""').replace(
      '<astl-option id="c" correct>',
      '<astl-option id="c">',
    );
    const g1 = { id: 'g1', tag: 'astl-gap', label: 'Luka', points: 1, check: null, errors: 0, warnings: 0 };
    const q1 = {
      id: 'q1',
      tag: 'astl-choice',
      label: 'Pytanie zamknięte',
      points: 1,
      check: null,
      errors: 0,
      warnings: 0,
    };
    const g2 = { id: 'g2', tag: 'astl-gap', label: 'Luka', points: 1, check: null, errors: 1, warnings: 0 };
    expect(pl.outline(broken)).toEqual({
      pages: [
        {
          id: 'warm-up',
          label: 'Rozgrzewka',
          check: false,
          errors: 0,
          warnings: 0,
          components: [g1, q1],
          blocks: [
            {
              kind: 'text',
              id: null,
              tag: null,
              label: 'Luka',
              points: 1,
              components: [g1],
              errors: 0,
              warnings: 0,
            },
            {
              kind: 'component',
              id: 'q1',
              tag: 'astl-choice',
              label: 'Pytanie zamknięte',
              points: 1,
              components: [q1],
              errors: 0,
              warnings: 0,
            },
          ],
          checks: [],
          automatic: [],
          points: 2,
        },
        {
          id: 'numbers',
          label: 'Liczby',
          check: false,
          errors: 1,
          warnings: 0,
          components: [g2],
          blocks: [
            {
              kind: 'text',
              id: null,
              tag: null,
              label: 'Luka',
              points: 1,
              components: [g2],
              errors: 1,
              warnings: 0,
            },
          ],
          checks: [],
          automatic: [],
          points: 1,
        },
      ],
      references: [],
      errors: 1,
      warnings: 0,
      points: 3,
    });
  });

  it('says which pages have check; setPageCheck sets and clears it on a page or on all, as often as asked, a document without pages made one page', () => {
    const two =
      '<astl-doc lang="en"><astl-page id="a"><p>A <astl-gap id="g1" answer="cat"></astl-gap></p></astl-page>' +
      '<astl-page id="b" check><p>B <astl-gap id="g2" answer="dog"></astl-gap></p></astl-page></astl-doc>';
    expect(en.outline(two).pages.map((p) => [p.id, p.check])).toEqual([
      ['a', false],
      ['b', true],
    ]);
    const all = en.setPageCheck(two, true);
    expect(en.outline(all).pages.map((p) => p.check)).toEqual([true, true]);
    expect(en.setPageCheck(all, true)).toBe(all);
    expect(en.setPageCheck(en.setPageCheck(two, true, 'a'), false, 'a')).toBe(two);
    expect(en.outline(en.setPageCheck(two, false)).pages.map((p) => p.check)).toEqual([false, false]);
    const loose = '<astl-doc lang="en"><p>A <astl-gap id="g1" answer="cat"></astl-gap></p></astl-doc>';
    expect(en.outline(loose).pages.map((p) => [p.id, p.check])).toEqual([[null, false]]);
    const paged = en.setPageCheck(loose, true);
    expect(en.outline(paged).pages.map((p) => [p.id, p.check])).toEqual([['page-1', true]]);
    expect(en.setPageCheck(loose, false)).toBe(loose);
    // Clearing keeps the page it became.
    expect(en.setPageCheck(paged, false)).toBe(paged.replace(' check>', '>'));
  });

  it('uses one implicit page without pages and counts document issues in the total only', () => {
    const outline = en.outline('<astl-doc><p><astl-gap id="g" answer="a"></astl-gap></p></astl-doc>');
    const g = { id: 'g', tag: 'astl-gap', label: 'Gap', points: 1, check: null, errors: 0, warnings: 0 };
    expect(outline).toEqual({
      pages: [
        {
          id: null,
          label: null,
          check: false,
          errors: 0,
          warnings: 0,
          components: [g],
          blocks: [
            {
              kind: 'text',
              id: null,
              tag: null,
              label: 'Gap',
              points: 1,
              components: [g],
              errors: 0,
              warnings: 0,
            },
          ],
          checks: [],
          automatic: [],
          points: 1,
        },
      ],
      references: [],
      errors: 1,
      warnings: 0,
      points: 1,
    });
  });

  it("lists a page's Check elements with their questions; each is a block of its own; a question says which has it", () => {
    const outline = en.outline(CHECKS);
    const [page] = outline.pages;
    expect(page?.checks).toEqual([
      { id: 'c1', label: null, targets: ['g1', 'g2', 'g3'], task: false },
      // What `for` names that is no question of the page is left out, as the engine leaves it out.
      { id: 'c2', label: 'Check the choice', targets: ['q1'], task: false },
    ]);
    expect(page?.blocks.map((b) => [b.kind, b.id, b.label, b.points])).toEqual([
      ['text', null, 'Gap', 3],
      ['check', 'c1', 'Check button', null],
      ['component', 'q1', 'Closed question', 1],
      ['check', 'c2', 'Check button', null],
    ]);
    expect(page?.components.map((c) => [c.id, c.check])).toEqual([
      ['g1', 'c1'],
      ['g2', 'c1'],
      ['g3', 'c1'],
      ['q1', 'c2'],
    ]);
    // The unknown id is a warning on the check that names it.
    expect(page?.blocks[3]).toMatchObject({ errors: 0, warnings: 1 });
    // A heading starts a new run: a check after it takes only what follows it.
    const headed = CHECKS.replace('<p>The bus', '<h3>Then</h3><p>The bus');
    expect(en.outline(headed).pages[0]?.checks[0]?.targets).toEqual(['g3']);
    // The two sentences before the heading share an automatic Check; nothing else has none.
    expect(en.outline(headed).pages[0]?.automatic).toEqual([['g1', 'g2']]);
    expect(page?.automatic).toEqual([]);
  });

  it('lists the automatic Checks: the questions of a run no Check element has, two or more; one alone keeps its own', () => {
    const source = `<astl-doc lang="en"><astl-page id="p1">
<p>One ${'<astl-gap id="g1" answer="a"></astl-gap>'}.</p><p>Two ${'<astl-gap id="g2" answer="b"></astl-gap>'}.</p><p>Three ${'<astl-gap id="g3" answer="c"></astl-gap>'}.</p>
<h3>Alone</h3><p>Four ${'<astl-gap id="g4" answer="d"></astl-gap>'}.</p>
</astl-page></astl-doc>`;
    expect(en.outline(source).pages[0]?.automatic).toEqual([['g1', 'g2', 'g3']]);
  });

  it('names a block after a Check element by its number with the check counted, as the surface numbers blocks', () => {
    const broken = CHECKS.replace('<astl-option id="a" correct>', '<astl-option id="a">');
    const issue = en.validate(broken).issues.find((i) => i.at.element === 'q1');
    expect(issue).toBeDefined();
    expect(en.describe(issue as Issue, broken)).toContain('3 on page 1');
  });

  it('gives a Check element without an id a fresh one', () => {
    expect(en.assignIds('<astl-doc><p>x</p><astl-check></astl-check></astl-doc>')).toBe(
      '<astl-doc><p>x</p><astl-check id="check-1"></astl-check></astl-doc>',
    );
  });

  it('lists loose components between pages as an implicit page', () => {
    const outline = en.outline(
      '<astl-doc lang="en"><p><astl-gap id="g" answer="a"></astl-gap></p><astl-page id="p"><p>x</p></astl-page></astl-doc>',
    );
    expect(outline.pages.map((p) => [p.id, p.components.map((i) => i.id)])).toEqual([
      [null, ['g']],
      ['p', []],
    ]);
  });

  it('makes each block component a block and the content between two of them one text block', () => {
    const source = `<astl-doc lang="en"><astl-page id="p1">
      <h3>Animals</h3>
      <p>A <astl-gap id="g1" answer="fox" points="2"></astl-gap> and a <astl-gap id="g2" answer="owl" points="0.5"></astl-gap>.</p>
      <ul><li>one</li></ul>
      ${CHOICE.replace('id="q1"', 'id="q1" points="3"')}
      <astl-categorise id="s1"><astl-category id="x">X</astl-category><astl-card id="c1" category="x">c</astl-card></astl-categorise>
      <p>Just text.</p>
      <p>More text.</p>
    </astl-page><astl-page id="p2"><p>Nothing graded</p></astl-page><astl-page id="p3"></astl-page></astl-doc>`;
    const outline = en.outline(source);
    const [p1, p2, p3] = outline.pages;
    expect(p1?.blocks.map((b) => [b.kind, b.id, b.label, b.points, b.components.map((c) => c.id)])).toEqual([
      ['text', null, 'Gap', 2.5, ['g1', 'g2']],
      ['component', 'q1', 'Closed question', 3, ['q1']],
      ['component', 's1', en.t('astl.categorise', categoriseEditor.label), 1, ['s1']],
      ['text', null, 'Text', null, []],
    ]);
    expect(p1?.points).toBe(6.5);
    expect(p2?.blocks.map((b) => [b.kind, b.label, b.points])).toEqual([['text', 'Text', null]]);
    expect(p2?.points).toBeNull();
    expect(p3?.blocks).toEqual([]);
    expect(outline.points).toBe(6.5);
  });

  it('counts the issues of a block on its components and reads points that are not a number as 1', () => {
    const source =
      '<astl-doc lang="en"><p><astl-gap id="g1" answer="" points="x"></astl-gap></p><astl-choice id="q"><astl-option id="a">A</astl-option><astl-option id="b">B</astl-option></astl-choice></astl-doc>';
    const errorsOn = (id: string) =>
      en.validate(source).issues.filter((i) => i.severity === 'error' && i.at.element === id).length;
    const [text, choice] = en.outline(source).pages[0]?.blocks ?? [];
    expect([text?.points, text?.errors, choice?.errors]).toEqual([1, errorsOn('g1'), errorsOn('q')]);
    expect(errorsOn('g1')).toBeGreaterThan(0);
    expect(errorsOn('q')).toBeGreaterThan(0);
  });
});

describe('preview', () => {
  it('compiles to a view without source ids and grades locally', async () => {
    const result = await pl.preview(DOC);
    if (!result.ok) throw new Error('preview failed');
    const ids = [...result.view.matchAll(/ id="([^"]+)"/g)].map((m) => m[1] ?? '');
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.every(isOpaqueId)).toBe(true);
    expect(leakProbe(DOC, result.view, engine.manifests)).toEqual([]);
    const empty = await result.checker.check({ answers: {} });
    expect(empty.result).toMatchObject({ score: 0, max: 3, correct: false });
  });

  it('uses one random salt per session: the same authoring repeats its view, another one differs', async () => {
    const [a, b, c] = await Promise.all([pl.preview(DOC), pl.preview(DOC), authoring('pl').preview(DOC)]);
    if (!a.ok || !b.ok || !c.ok) throw new Error('preview failed');
    expect(b.view).toBe(a.view);
    expect(c.view).not.toBe(a.view);
    const published = await engine.compile(DOC);
    if (!published.ok) throw new Error('compile failed');
    expect(a.view).not.toBe(published.view);
  });

  it('grades with the ids of its own view', async () => {
    let salt = '';
    const spy = createAuthoring({
      engine: {
        ...engine,
        compile: (source, options) => {
          salt = options?.salt ?? '';
          return engine.compile(source, options);
        },
      },
      descriptors: [gapEditor, choiceEditor],
      locale: 'pl',
    });
    const result = await spy.preview(DOC);
    if (!result.ok) throw new Error('preview failed');
    expect(salt).toMatch(/^preview-[0-9a-f]{32}$/);
    const ref = refResolver(SECRET, salt);
    const answers = {
      [await ref('g1')]: 'Ssaki',
      [await ref('q1/a')]: 'true',
      [await ref('q1/c')]: 'true',
      [await ref('g2')]: '0,5',
    };
    const { result: graded } = await result.checker.check({ answers });
    expect(graded).toMatchObject({ score: 3, max: 3, correct: true });
  });

  it('says what is in its view as a compilation does, its open answers by their ids there', async () => {
    const written = createAuthoring({
      engine: createEngine({ components: [longAnswerDefinition], secret: SECRET }),
      descriptors: [longAnswerEditor],
      locale: 'en',
    });
    const result = await written.preview(
      `<astl-doc lang="en"><astl-long-answer id="why"><astl-prompt>Why?</astl-prompt>
        <astl-rubric points="2"><astl-criterion id="a" points="2">A reason</astl-criterion></astl-rubric>
      </astl-long-answer></astl-doc>`,
    );
    if (!result.ok) throw new Error('preview failed');
    const id = /<astl-long-answer id="([^"]+)"/.exec(result.view)?.[1] ?? '';
    expect(result.metadata).toMatchObject({ open: [id], openPoints: { total: 2, slots: { [id]: 2 } } });
  });

  it('returns the blocking issues of an invalid source', async () => {
    const result = await pl.preview(DOC.replace('answer="ssak"', 'answer=""'));
    expect(result.ok).toBe(false);
    expect(result.issues.map((i) => i.code)).toEqual(['GAP_ANSWER_MISSING']);
  });
});

describe('variant and style templates', () => {
  const template = (name: string, extra: Partial<StyleTemplate> = {}): StyleTemplate => ({
    name,
    version: 1,
    scopes: ['document', 'component'],
    messages: `x.style.${name}`,
    catalogs: [
      {
        namespace: `x.style.${name}`,
        locale: 'pl',
        messages: { label: `${name} po polsku`, description: '.' },
      },
    ],
    ...extra,
  });
  const styleTemplates = [
    template('paper'),
    template('page-only', { scopes: ['document'] }),
    template('choices-only', { scopes: ['component'], components: ['astl-choice'] }),
    template('unlabelled', { catalogs: [] }),
  ];
  const styled = authoring('pl', { styleTemplates });
  const options = (f: InspectorFieldModel) =>
    f.kind === 'attribute' && f.control === 'select' ? f.options.map((o) => [o.value, o.label]) : [];

  it('offers the variant after the descriptor fields, labelled from the manifest', () => {
    const model = pl.inspect('<astl-gap id="g" answer="kot" variant="resizable"></astl-gap>');
    expect(model?.fields.at(-1)).toMatchObject({
      kind: 'attribute',
      name: 'variant',
      label: 'Pole',
      value: 'resizable',
    });
    expect(options(field(model, 'variant'))).toEqual([
      ['inline', 'Na słowo, rośnie do 40 znaków'],
      ['resizable', 'Rośnie z odpowiedzią do całej linii'],
      ['boxes', 'Kratka na każdy znak, odstęp między słowami'],
    ]);
    expect(field(en.inspect(CHOICE), 'variant')).toMatchObject({ label: 'Layout', value: 'list' });
    // An unknown value stays visible; the kit labels the field of a type without its own label.
    const unknown = pl.inspect('<astl-choice id="q" variant="tiles"></astl-choice>');
    expect(options(field(unknown, 'variant'))).toContainEqual(['tiles', 'tiles']);
    const bare = authoring('pl', { descriptors: [{ ...gapEditor, messages: [] }, choiceEditor] });
    expect(field(bare.inspect(GAP), 'variant').label).toBe('Wariant');
  });

  it('offers the look with the templates allowed for the tag, labelled from their catalogs', () => {
    expect(options(field(styled.inspect(GAP), 'style-template'))).toEqual([
      ['', 'Jak całe ćwiczenie'],
      ['paper', 'paper po polsku'],
      ['unlabelled', 'unlabelled'],
    ]);
    expect(options(field(styled.inspect(CHOICE), 'style-template')).map(([value]) => value)).toEqual([
      '',
      'paper',
      'choices-only',
      'unlabelled',
    ]);
    const written = styled.inspect('<astl-gap id="g" answer="a" style-template="sparkly"></astl-gap>');
    expect(field(written, 'style-template')).toMatchObject({ value: 'sparkly', label: 'Styl elementu' });
    expect(options(field(written, 'style-template'))).toContainEqual(['sparkly', 'sparkly']);
    // Without templates there is nothing to offer, unless one is written (so it can be removed).
    expect(pl.inspect(GAP)?.fields.some((f) => f.kind === 'attribute' && f.name === 'style-template')).toBe(
      false,
    );
    const kept = pl.inspect('<astl-gap id="g" answer="a" style-template="paper"></astl-gap>');
    expect(field(kept, 'style-template')).toMatchObject({ value: 'paper' });
  });

  it("writes and removes a component's variant and look in its start tag only", () => {
    const set = (html: string, name: string, value: string | null) =>
      styled.update(html, { kind: 'attribute', name, value });
    const carded = set(set(CHOICE, 'variant', 'cards'), 'style-template', 'paper');
    expect(carded).toBe(CHOICE.replace('multiple>', 'multiple variant="cards" style-template="paper">'));
    expect(field(styled.inspect(carded), 'style-template')).toMatchObject({ value: 'paper' });
    expect(set(set(carded, 'variant', null), 'style-template', null)).toBe(CHOICE);
  });

  it("offers the pages' paper, plain (the default) writing none, and edits only the <astl-doc> start tag", () => {
    const model = pl.inspectDocument(DOC);
    expect(model?.fields.map((f) => (f.kind === 'attribute' ? f.name : f.kind))).toEqual([
      'paper',
      'scratchpad',
      'scratchpad-graphs',
    ]);
    expect(field(model, 'paper')).toMatchObject({ label: 'Papier stron', value: '' });
    expect(options(field(model, 'paper'))).toEqual([
      ['', 'Gładki'],
      ['lines', 'Linie'],
      ['squares', 'Kratka'],
      ['dots', 'Kropki'],
    ]);
    const changed = pl.update(DOC, { kind: 'attribute', name: 'paper', value: 'squares' });
    expect(changed).toBe(DOC.replace('<astl-doc lang="pl">', '<astl-doc lang="pl" paper="squares">'));
    expect(field(pl.inspectDocument(changed), 'paper')).toMatchObject({ value: 'squares' });
    expect(pl.update(changed, { kind: 'attribute', name: 'paper', value: null })).toBe(DOC);
  });

  it('offers whether there is a scratchpad for the whole exercise, which there is unless the document says no', () => {
    const scratchpad = field(pl.inspectDocument(DOC), 'scratchpad');
    expect(scratchpad).toMatchObject({ label: 'Brudnopis na całe ćwiczenie', value: '' });
    expect(scratchpad?.help).toContain('Zadanie może mieć własny: włączysz go w karcie zadania.');
    expect(options(scratchpad)).toEqual([
      ['', 'Włączony'],
      ['off', 'Wyłączony'],
    ]);
    const without = pl.update(DOC, { kind: 'attribute', name: 'scratchpad', value: 'off' });
    expect(without).toBe(DOC.replace('<astl-doc lang="pl">', '<astl-doc lang="pl" scratchpad="off">'));
    expect(field(pl.inspectDocument(without), 'scratchpad')).toMatchObject({ value: 'off' });
    expect(pl.update(without, { kind: 'attribute', name: 'scratchpad', value: null })).toBe(DOC);
    // The default written out is the default.
    const written = DOC.replace('<astl-doc lang="pl">', '<astl-doc lang="pl" scratchpad="on">');
    expect(field(pl.inspectDocument(written), 'scratchpad')).toMatchObject({ value: '' });
  });

  it('offers whether a formula draws its graph on the scratchpads, which it does unless the document says no', () => {
    const graphs = field(pl.inspectDocument(DOC), 'scratchpad-graphs');
    expect(graphs).toMatchObject({
      label: 'Wykresy w brudnopisie',
      help: 'Ręcznie tam, gdzie narysowanie wykresu jest zadaniem.',
      value: '',
    });
    expect(options(graphs)).toEqual([
      ['', 'Rysują się z wpisanego wzoru'],
      ['off', 'Uczeń rysuje je ręcznie'],
    ]);
    const changed = pl.update(DOC, { kind: 'attribute', name: 'scratchpad-graphs', value: 'off' });
    expect(changed).toBe(DOC.replace('<astl-doc lang="pl">', '<astl-doc lang="pl" scratchpad-graphs="off">'));
    expect(field(pl.inspectDocument(changed), 'scratchpad-graphs')).toMatchObject({ value: 'off' });
    expect(pl.update(changed, { kind: 'attribute', name: 'scratchpad-graphs', value: null })).toBe(DOC);
  });

  it('Given no scratchpad at all, Then there is nothing to choose of graphs on it, unless it is chosen already', () => {
    const graphs = (attributes: string, task = '') =>
      pl
        .inspectDocument(`<astl-doc lang="pl"${attributes}><p>Policz.</p>${task}</astl-doc>`)
        ?.fields.find((f) => f.kind === 'attribute' && f.name === 'scratchpad-graphs');
    const task = (attributes: string) => `<astl-task id="own"${attributes}><p>Policz.</p></astl-task>`;
    expect(graphs(' scratchpad="off"')).toBeUndefined();
    expect(graphs(' scratchpad="off"', task(''))).toBeUndefined();
    expect(graphs(' scratchpad="off"', task(' scratchpad="off"'))).toBeUndefined();
    // A task's own is one too.
    expect(graphs(' scratchpad="off"', task(' scratchpad'))).toBeDefined();
    expect(graphs(' scratchpad="off" scratchpad-graphs="off"')).toMatchObject({ value: 'off' });
  });

  it("offers the document's look when templates exist, and edits only the <astl-doc> start tag", () => {
    expect(
      pl.inspectDocument(DOC)?.fields.some((f) => f.kind === 'attribute' && f.name === 'style-template'),
    ).toBe(false);
    expect(styled.inspectDocument('<p>no document</p>')).toBeNull();
    const model = styled.inspectDocument(DOC);
    expect(model).toMatchObject({ tag: 'astl-doc', id: null, label: 'Ćwiczenie' });
    expect(field(model, 'style-template')).toMatchObject({ label: 'Wygląd całego ćwiczenia', value: '' });
    expect(options(field(model, 'style-template'))).toEqual([
      ['', 'Domyślny wygląd'],
      ['paper', 'paper po polsku'],
      ['page-only', 'page-only po polsku'],
      ['unlabelled', 'unlabelled'],
    ]);
    const changed = styled.update(DOC, { kind: 'attribute', name: 'style-template', value: 'page-only' });
    expect(changed).toBe(
      DOC.replace('<astl-doc lang="pl">', '<astl-doc lang="pl" style-template="page-only">'),
    );
    expect(field(styled.inspectDocument(changed), 'style-template')).toMatchObject({ value: 'page-only' });
    expect(styled.update(changed, { kind: 'attribute', name: 'style-template', value: null })).toBe(DOC);
    // A written value without templates still shows, so it can be removed.
    expect(field(pl.inspectDocument(changed), 'style-template')).toMatchObject({ value: 'page-only' });
  });

  it('keeps the templates for the preview and translates their labels', () => {
    expect(styled.styleTemplates).toBe(styleTemplates);
    expect(styled.t('x.style.paper', 'label')).toBe('paper po polsku');
    expect(pl.styleTemplates).toEqual([]);
  });
});

describe('noteTargetName', () => {
  const all = [
    ...['p', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'hr', 'img', 'figure', 'figcaption', 'span'],
    ...['table', 'caption', 'thead', 'tbody', 'tr', 'th', 'td'],
    ...['astl-columns', 'astl-column', 'astl-box', 'astl-box-title', 'astl-box-tag', 'astl-bubble'],
    ...['astl-task', 'astl-subtask', 'astl-instruction', 'astl-tag', 'astl-ink', 'astl-badge'],
    ...['astl-steps', 'astl-step', 'astl-step-title', 'astl-materials', 'astl-diagram', 'astl-node'],
    ...['astl-chart', 'astl-figure'],
  ];

  it.each([
    ['en', en],
    ['pl', pl],
  ])('Given whatever a note can point at, Then it has a name of its own in %s, no tag', (_, one) => {
    for (const tag of all) expect(noteTargetName(one, { tag, text: '' }), tag).not.toMatch(/^$|astl-|[<>{}]/);
    expect(noteTargetName(one, { tag: 'x-other', text: '' })).toBe('x-other');
  });

  it('Given a component, Then it is named as in the menu; what it says follows, cut when it is long', () => {
    expect(noteTargetName(en, { tag: 'astl-choice', text: 'Pick one' })).toBe('Closed question: Pick one');
    expect(noteTargetName(pl, { tag: 'astl-gap', text: 'lis' })).toBe('Luka: lis');
    expect(noteTargetName(pl, { tag: 'p', text: 'Zasada' })).toBe('Akapit: Zasada');
    const long = 'One two three four five six seven eight nine ten';
    expect(noteTargetName(en, { tag: 'h2', text: long })).toBe(
      'Heading: One two three four five six seven eight…',
    );
    expect(noteTargetName(en, { tag: 'h2', text: 'x'.repeat(40) })).toBe(`Heading: ${'x'.repeat(40)}`);
  });
});

describe('named starters', () => {
  // The long answer's own starter, "Write your answer": texts in an attribute (the placeholder) and in elements.
  const LONG = 'astl-long-answer';
  const starters = (locale: string, descriptor = longAnswerEditor) =>
    createAuthoring({
      engine: createEngine({ components: [gapDefinition, longAnswerDefinition], secret: SECRET }),
      descriptors: [gapEditor, descriptor],
      locale,
    });

  it('lists the named starters of a type, none for a type without or an unknown tag', () => {
    const kit = starters('pl');
    expect(kit.templates(LONG).map((template) => template.id)).toEqual([
      'write-your-answer',
      'solve-step-by-step',
    ]);
    expect(starters('pl', { ...longAnswerEditor, templates: [] }).templates(LONG)).toEqual([]);
    expect(kit.templates('astl-nope')).toEqual([]);
  });

  it('instantiates a starter with a fresh id and its texts in the UI locale; the default stays the default', () => {
    const doc = '<astl-doc lang="pl"><astl-long-answer id="answer-1"></astl-long-answer></astl-doc>';
    expect(starters('pl').instantiate(LONG, doc, 'write-your-answer')).toBe(
      '<h3>Moja ulubiona książka</h3><p>Odpowiedz kilkoma pełnymi zdaniami. Twoją odpowiedź przeczyta nauczyciel.</p>' +
        '<astl-long-answer id="answer-2" rows="6" minlength="100" maxlength="800" placeholder="Najbardziej podobała mi się książka">' +
        '<astl-prompt>Która książka najbardziej Ci się podobała w tym roku i dlaczego?</astl-prompt></astl-long-answer>',
    );
    expect(starters('en').instantiate(LONG, '', 'write-your-answer')).toContain(
      '<astl-long-answer id="answer-1" rows="6" minlength="100" maxlength="800" placeholder="The book I enjoyed most was">',
    );
    expect(starters('pl').instantiate(LONG, '')).toBe(
      '<astl-long-answer id="answer-1"><astl-prompt>Wpisz pytanie</astl-prompt></astl-long-answer>',
    );
  });

  it('escapes starter texts, in elements and in attributes', () => {
    const kit = createAuthoring({
      engine: createEngine({ components: [longAnswerDefinition], secret: SECRET }),
      descriptors: [longAnswerEditor],
      locale: 'pl',
      catalogs: [
        {
          namespace: 'astl.long-answer',
          locale: 'pl',
          messages: { 'template.write.question': '<b>"x" & y</b>', 'template.write.placeholder': '"a" <b>' },
        },
      ],
    });
    const html = kit.instantiate(LONG, '', 'write-your-answer');
    expect(html).toContain('<astl-prompt>&lt;b&gt;&quot;x&quot; &amp; y&lt;/b&gt;</astl-prompt>');
    expect(html).toContain('placeholder="&quot;a&quot; &lt;b&gt;"');
  });

  it('throws for a starter the type does not have', () => {
    expect(() => starters('pl').instantiate(LONG, '', 'nope')).toThrow(/has no template "nope"/);
    expect(() => starters('pl').instantiate('astl-gap', '', 'write-your-answer')).toThrow(/has no template/);
  });

  it('refuses starter ids that are not distinct kebab-case names', () => {
    const named = (...ids: string[]) => ({
      ...longAnswerEditor,
      templates: ids.map((id) => ({ id, label: 'editor.label', template: longAnswerEditor.template })),
    });
    expect(() => starters('pl', named('Two words'))).toThrow(/template ids must be distinct kebab-case/);
    expect(() => starters('pl', named('same', 'same'))).toThrow(/template ids must be distinct kebab-case/);
    expect(() => starters('pl', named('-dash'))).toThrow(/template ids/);
    expect(starters('pl', named('one', 'two-2')).templates(LONG)).toHaveLength(2);
  });
});

describe('pictureHtml, uploadAsset and pickPicture', () => {
  const SRC = 'https://assets.example.org/mole.svg';

  it('writes an img with only the attributes of the content format, every value escaped', () => {
    expect(pictureHtml({ src: `${SRC}?a=1&b="2"`, alt: "A <b>mole</b> 'here'" })).toBe(
      `<img src="${SRC}?a=1&amp;b=&quot;2&quot;" alt="A &lt;b&gt;mole&lt;/b&gt; &#39;here&#39;">`,
    );
    expect(pictureHtml({ src: SRC, alt: '', width: 320, height: 200 })).toBe(
      `<img src="${SRC}" alt="" width="320" height="200">`,
    );
    // Sizes that are not positive whole numbers are left out.
    for (const size of [0, -3, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(pictureHtml({ src: SRC, alt: 'x', width: size, height: size })).toBe(
        `<img src="${SRC}" alt="x">`,
      );
    }
  });

  it('writes a figure when there is a caption, trimmed and escaped', () => {
    expect(pictureHtml({ src: SRC, alt: 'Mole', caption: '  A <mole> & co  ' })).toBe(
      `<figure><img src="${SRC}" alt="Mole"><figcaption>A &lt;mole&gt; &amp; co</figcaption></figure>`,
    );
    expect(pictureHtml({ src: SRC, alt: 'Mole', caption: '   ' })).toBe(`<img src="${SRC}" alt="Mole">`);
  });

  it('writes pictures the engine accepts as written', () => {
    const inline = pictureHtml({ src: SRC, alt: 'Kret', width: 40, height: 30 });
    const figure = pictureHtml({ src: SRC, alt: '', caption: 'Kret w ogrodzie' });
    const source = `<astl-doc lang="pl"><p>Zwierzę ${inline}: <astl-gap id="g1" answer="kret"></astl-gap></p>${figure}</astl-doc>`;
    expect(pl.validate(source).issues).toEqual([]);
  });

  it('keeps the host upload and picture library, none by default', async () => {
    expect(pl.uploadAsset).toBeNull();
    expect(pl.pickPicture).toBeNull();
    const upload = async (file: File) => ({ src: `${SRC}#${file.name}` });
    const pick = async () => ({ src: SRC, width: 40 });
    const kit = authoring('pl', { uploadAsset: upload, pickPicture: pick });
    expect(kit.uploadAsset).toBe(upload);
    expect(kit.pickPicture).toBe(pick);
    const { signal } = new AbortController();
    expect(await kit.uploadAsset?.(new File(['x'], 'a.png'), { signal })).toEqual({ src: `${SRC}#a.png` });
    expect(await kit.pickPicture?.({ signal })).toEqual({ src: SRC, width: 40 });
  });

  it('tells a refusal by its name, so a refusal from another copy of the package counts too', () => {
    const cause = new Error('413');
    const refused = new UploadRefused('Plik jest za duży.', { cause });
    expect(refused).toBeInstanceOf(Error);
    expect(refused).toMatchObject({ name: 'UploadRefused', message: 'Plik jest za duży.', cause });
    expect(refusalOf(refused)).toBe('Plik jest za duży.');
    const elsewhere = Object.assign(new Error('Too large.'), { name: 'UploadRefused' });
    expect(refusalOf(elsewhere)).toBe('Too large.');
    // Anything else, and a refusal without words, leaves the generic failure text.
    for (const error of [
      new Error('offline'),
      new UploadRefused('  '),
      { name: 'UploadRefused', message: 'x' },
      'x',
    ]) {
      expect(refusalOf(error)).toBeUndefined();
    }
  });

  it('reads a size once, as a positive safe integer, whatever a caller passes', () => {
    expect([12, '12', 0, -1, 1.5, 1e20, '1e3', '012', ' 12', Number.NaN, null, {}].map(pictureSize)).toEqual([
      12,
      12,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    // A value that changes each time it is read is read once (and is no number, so no size).
    let reads = 0;
    const tricky = { toString: () => (reads++ === 0 ? '5' : '5" onerror="x') };
    const html = pictureHtml({ src: SRC, alt: 'x', width: tricky as unknown as number });
    expect(html).toBe(`<img src="${SRC}" alt="x">`);
    const named = pictureHtml({ src: { toString: () => '"><b>' } as unknown as string, alt: 'x' });
    expect(named).toBe('<img src="&quot;&gt;&lt;b&gt;" alt="x">');
  });
});

describe('picture fields', () => {
  const pictures = createAuthoring({
    engine: createEngine({ components: [pictureZonesDefinition], secret: SECRET }),
    descriptors: [pictureZonesEditor],
    locale: 'pl',
  });
  const ZONES = [
    '<test-picture-zones id="z" src="https://assets.example.org/map.svg">',
    '  <test-zone id="a" x="10" y="20" width="30" height="40" label="Las"></test-zone>',
    '  <test-zone id="b" shape="circle" x="50" y="50" r="10"></test-zone>',
    '  <test-zone id="c" shape="polygon" points="10,10 90,10  50,80.5"></test-zone>',
    '  <test-zone id="d" shape="star" x="-5" y="250" width="abc"></test-zone>',
    '  <test-pin id="p" x="12.5" y="80" label="Rzeka"></test-pin>',
    '</test-picture-zones>',
  ].join('\n');

  it('models zones and pins in percent, with the address of the picture and the alt text the field names', () => {
    const [regions, points, ...rest] =
      pictures.inspect(
        ZONES.replace('<test-picture-zones id="z"', '<test-picture-zones id="z" alt="Mapa lasu"'),
      )?.fields ?? [];
    expect(rest).toEqual([]);
    const zone = { width: 0, height: 0, r: 0, points: [], label: '', flagged: false };
    expect(regions).toEqual({
      kind: 'picture-regions',
      tag: 'test-zone',
      label: 'Strefy',
      help: 'Części obrazka, które uczeń może wskazać.',
      elementTag: 'test-picture-zones',
      srcAttribute: 'src',
      src: 'https://assets.example.org/map.svg',
      altAttribute: 'alt',
      alt: 'Mapa lasu',
      shapes: ['rect', 'circle', 'polygon'],
      flag: null,
      regions: [
        { ...zone, index: 0, id: 'a', shape: 'rect', x: 10, y: 20, width: 30, height: 40, label: 'Las' },
        { ...zone, index: 1, id: 'b', shape: 'circle', x: 50, y: 50, r: 10 },
        {
          ...zone,
          index: 2,
          id: 'c',
          shape: 'polygon',
          x: 0,
          y: 0,
          points: [
            [10, 10],
            [90, 10],
            [50, 80.5],
          ],
        },
        // An unknown shape reads as a rectangle; numbers are clamped to 0..100, unreadable ones read as 0.
        { ...zone, index: 3, id: 'd', shape: 'rect', x: 0, y: 100 },
      ],
    });
    expect(points).toMatchObject({
      kind: 'picture-points',
      tag: 'test-pin',
      label: 'Pinezki',
      srcAttribute: 'src',
      src: 'https://assets.example.org/map.svg',
      altAttribute: null,
      alt: '',
      points: [{ index: 0, id: 'p', x: 12.5, y: 80, label: 'Rzeka' }],
    });
    expect(pictures.inspect('<test-picture-zones id="z"></test-picture-zones>')?.fields).toMatchObject([
      { kind: 'picture-regions', src: '', regions: [] },
      { kind: 'picture-points', src: '', points: [] },
    ]);
  });

  it('sets and removes several attributes of one child at once, the rest byte for byte', () => {
    const moved = pictures.update(ZONES, {
      kind: 'child-attributes',
      tag: 'test-zone',
      index: 1,
      attributes: { x: '60', r: null, label: 'Staw "duży"' },
    });
    expect(moved).toBe(
      ZONES.replace(
        '<test-zone id="b" shape="circle" x="50" y="50" r="10">',
        '<test-zone id="b" shape="circle" x="60" y="50" label="Staw &quot;duży&quot;">',
      ),
    );
    const missing = { kind: 'child-attributes', tag: 'test-zone', index: 7, attributes: { x: '1' } } as const;
    expect(pictures.update(ZONES, missing)).toBe(ZONES);
  });

  it('adds a child after the last of its tag, on its own line, escaped; the first one after the other children', () => {
    const zone = pictures.update(ZONES, {
      kind: 'child-add',
      tag: 'test-zone',
      attributes: { id: 'zone-1', shape: 'rect', label: '<b>"x"</b>' },
    });
    expect(zone).toBe(
      ZONES.replace(
        '"abc"></test-zone>',
        '"abc"></test-zone>\n  <test-zone id="zone-1" shape="rect" label="&lt;b&gt;&quot;x&quot;&lt;/b&gt;"></test-zone>',
      ),
    );
    const zonesOnly = '<test-picture-zones id="z">\n  <test-zone id="a"></test-zone>\n</test-picture-zones>';
    expect(pictures.update(zonesOnly, { kind: 'child-add', tag: 'test-pin', attributes: { id: 'p' } })).toBe(
      '<test-picture-zones id="z">\n  <test-zone id="a"></test-zone>\n  <test-pin id="p"></test-pin>\n</test-picture-zones>',
    );
    expect(
      pictures.update('<test-picture-zones id="z"></test-picture-zones>', {
        kind: 'child-add',
        tag: 'test-pin',
        attributes: { id: 'p', x: '1', y: '2' },
      }),
    ).toBe('<test-picture-zones id="z"><test-pin id="p" x="1" y="2"></test-pin></test-picture-zones>');
    expect(() => pictures.update(ZONES, { kind: 'child-add', tag: 'Test Pin', attributes: {} })).toThrow(
      /Invalid tag name/,
    );
    expect(() =>
      pictures.update(ZONES, { kind: 'child-add', tag: 'test-pin', attributes: { 'x y': '1' } }),
    ).toThrow(/Invalid attribute name/);
  });

  it('offers the shapes of the zone spec, draws the zones of a child flag solid, and names zones and pins in other fields', () => {
    // The test type, its zones without circles and a flag on them: what a hotspot's right places are.
    const manifest = {
      ...pictureZonesEditor.manifest,
      children: pictureZonesEditor.manifest.children.map((c) =>
        c.tag !== 'test-zone'
          ? c
          : {
              ...c,
              attributes: [
                ...c.attributes.map((a) => (a.name === 'shape' ? { ...a, values: ['rect', 'polygon'] } : a)),
                { name: 'right', type: 'boolean', visibility: 'private' } as const,
              ],
            },
      ),
    };
    const fields = [
      { kind: 'picture-regions', tag: 'test-zone', src: 'src', label: 'editor.field.zones' },
      { kind: 'child-flag', tag: 'test-zone', attribute: 'right', label: 'right' },
      { kind: 'child-text', tag: 'test-pin', attribute: 'label', label: 'pins' },
      { kind: 'picture-points', tag: 'test-pin', src: 'src', label: 'editor.field.pins' },
    ] as const;
    const flagged = createAuthoring({
      engine: createEngine({ components: [{ ...pictureZonesDefinition, manifest }], secret: SECRET }),
      descriptors: [{ ...pictureZonesEditor, manifest, fields }],
      locale: 'pl',
    });
    const source = ZONES.replace('id="a"', 'id="a" right').replace('label="Rzeka"', '');
    const [regions, rights, pins] = flagged.inspect(source)?.fields ?? [];
    expect(regions).toMatchObject({ shapes: ['rect', 'polygon'], flag: 'right' });
    expect(regions?.kind === 'picture-regions' && regions.regions.map((r) => r.flagged)).toEqual([
      true,
      false,
      false,
      false,
    ]);
    // By label, else as the picture field numbers them.
    expect(rights?.kind === 'child-flag' && rights.children.map((c) => c.label)).toEqual([
      'Las',
      'Strefa 2',
      'Strefa 3',
      'Strefa 4',
    ]);
    expect(pins?.kind === 'child-text' && pins.children.map((c) => c.label)).toEqual(['Pinezka 1']);
    // Without a shape attribute, rectangles only.
    const flat = {
      ...manifest,
      children: manifest.children.map((c) =>
        c.tag === 'test-zone' ? { ...c, attributes: c.attributes.filter((a) => a.name !== 'shape') } : c,
      ),
    };
    const rects = createAuthoring({
      engine: createEngine({ components: [{ ...pictureZonesDefinition, manifest: flat }], secret: SECRET }),
      descriptors: [{ ...pictureZonesEditor, manifest: flat, fields: [fields[0]] }],
      locale: 'pl',
    });
    expect(rects.inspect(ZONES)?.fields[0]).toMatchObject({ shapes: ['rect'], flag: null });
  });

  it('removes one child with the space before it, nothing for an index it does not have', () => {
    expect(pictures.update(ZONES, { kind: 'child-remove', tag: 'test-zone', index: 2 })).toBe(
      ZONES.replace('\n  <test-zone id="c" shape="polygon" points="10,10 90,10  50,80.5"></test-zone>', ''),
    );
    expect(pictures.update(ZONES, { kind: 'child-remove', tag: 'test-pin', index: 1 })).toBe(ZONES);
    const added = pictures.update(ZONES, { kind: 'child-add', tag: 'test-pin', attributes: { id: 'q' } });
    expect(pictures.update(added, { kind: 'child-remove', tag: 'test-pin', index: 1 })).toBe(ZONES);
  });
});

describe('layouts and named styles', () => {
  const RULE = '<astl-style name="note" label="Note" style="color: #000"></astl-style>';
  const question = (id: string, attrs = '') =>
    `<astl-choice id="${id}"${attrs}><astl-prompt>Which?</astl-prompt><astl-option id="a" correct>One</astl-option><astl-option id="b">Two</astl-option></astl-choice>`;
  const SOURCE =
    `<astl-doc lang="en">${RULE}<astl-page id="p1"><p>Top</p><astl-columns>` +
    `<astl-column><p>A <astl-gap id="g1" answer="x"></astl-gap></p>${question('q1')}</astl-column>` +
    `<astl-column>${question('q2')}</astl-column></astl-columns><p>End</p></astl-page></astl-doc>`;

  it('Given components in columns, Then the outline lists its blocks in reading order, and no named style', () => {
    const { pages, points } = en.outline(SOURCE);
    expect(pages).toHaveLength(1);
    expect(pages[0]?.blocks.map((b) => [b.kind, b.id])).toEqual([
      ['text', null],
      ['text', null],
      ['component', 'q1'],
      ['component', 'q2'],
      ['text', null],
    ]);
    expect(pages[0]?.components.map((c) => c.id)).toEqual(['g1', 'q1', 'q2']);
    expect(points).toBe(3);
  });

  it('Given a frame, Then the outline lists the blocks it holds in reading order, its title and tag aside', () => {
    const framed =
      `<astl-doc lang="en"><astl-page id="p1"><p>Top</p><astl-box title-place="border"><astl-box-title>Remember</astl-box-title>` +
      `<astl-box-tag>note</astl-box-tag><p>A <astl-gap id="g1" answer="x"></astl-gap></p>${question('q1')}</astl-box>` +
      `<p>End</p></astl-page></astl-doc>`;
    const { pages, points } = en.outline(framed);
    expect(pages[0]?.blocks.map((b) => [b.kind, b.id])).toEqual([
      ['text', null],
      ['text', null],
      ['component', 'q1'],
      ['text', null],
    ]);
    expect(points).toBe(2);
    // Its questions are numbered as the outline counts them.
    const source = framed.replace('id="a" correct', 'id="a"');
    const issue = en.validate(source).issues.find((i) => i.at.element === 'q1');
    expect(issue === undefined ? '' : en.describe(issue, source)).toContain('3');
  });

  it('Given steps, Then the outline lists the blocks they hold in reading order, their titles aside', () => {
    const steps =
      `<astl-doc lang="en"><astl-page id="p1"><p>Top</p><astl-steps variant="strip"><astl-materials><p>a bowl</p></astl-materials>` +
      `<astl-step><astl-step-title>Mix</astl-step-title><p>A <astl-gap id="g1" answer="x"></astl-gap></p>${question('q1')}</astl-step>` +
      `<astl-step><p>Bake</p></astl-step></astl-steps><p>End</p></astl-page></astl-doc>`;
    const { pages, points } = en.outline(steps);
    expect(pages[0]?.blocks.map((b) => [b.kind, b.id])).toEqual([
      ['text', null],
      ['text', null],
      ['text', null],
      ['component', 'q1'],
      ['text', null],
      ['text', null],
    ]);
    expect(points).toBe(2);
    const source = steps.replace('id="a" correct', 'id="a"');
    const issue = en.validate(source).issues.find((i) => i.at.element === 'q1');
    expect(issue === undefined ? '' : en.describe(issue, source)).toContain('4');
  });

  it('Given a margin note, Then the outline lists the blocks it holds in reading order, where it is written', () => {
    const noted =
      `<astl-doc lang="en"><astl-page id="p1"><p id="rule">Top</p><astl-note for="rule" kind="hint"><p>Look</p>${question('q1')}` +
      `</astl-note><p>End</p>${question('q2')}</astl-page></astl-doc>`;
    const { pages, points } = en.outline(noted);
    expect(pages[0]?.blocks.map((b) => [b.kind, b.id])).toEqual([
      ['text', null],
      ['text', null],
      ['component', 'q1'],
      ['text', null],
      ['component', 'q2'],
    ]);
    expect(points).toBe(2);
    const source = noted.replaceAll('id="a" correct', 'id="a"');
    const issue = en.validate(source).issues.find((i) => i.at.element === 'q1');
    expect(issue === undefined ? '' : en.describe(issue, source)).toContain('3');
  });

  it('Given only named styles and a component, Then the outline has no text block', () => {
    const { pages } = en.outline(`<astl-doc lang="en">${RULE}${question('q1')}</astl-doc>`);
    expect(pages[0]?.blocks.map((b) => b.id)).toEqual(['q1']);
  });

  it('Given an issue of a component in a column, Then it is named by the same number as in the outline', () => {
    const source = SOURCE.replaceAll('id="a" correct', 'id="a"');
    const issue = (id: string) => {
      const found = en.validate(source).issues.find((i) => i.at.element === id);
      if (found === undefined) throw new Error(`no issue of ${id}`);
      return found;
    };
    expect(en.describe(issue('q1'), source)).toContain('3');
    expect(en.describe(issue('q2'), source)).toContain('4');
  });

  it('Given components without ids in columns, Then each gets one, and neither a layout nor a named style does', () => {
    const out = en.assignIds(SOURCE.replace('id="q2"', '').replace('id="g1"', ''));
    expect(out).toContain('<astl-columns>');
    expect(out).toContain('<astl-column>');
    expect(out).toContain(RULE);
    expect(out).not.toMatch(/<astl-gap answer|<astl-choice>/);
    expect(en.validate(out).issues.filter((i) => i.code.includes('ID'))).toEqual([]);
  });

  it('Given a component with a style and a class, When the inspector edits it, Then both stay as written', () => {
    const look = ' class="note" style="color: #123456; margin: 0 0 8px"';
    const html = question('q1', look);
    expect(en.inspect(html)?.tag).toBe('astl-choice');
    const edited = en.update(html, { kind: 'attribute', name: 'points', value: '2' });
    expect(edited).toContain(look);
    expect(edited).toContain('points="2"');
    const flagged = en.update(edited, {
      kind: 'child-flag',
      tag: 'astl-option',
      attribute: 'correct',
      index: 1,
      value: true,
    });
    expect(flagged).toContain(look);
  });

  it('Given a child with a style and a class, When the inspector edits it, Then both stay as written', () => {
    const child = '<astl-option id="b" class="note" style="color: #123456">Two</astl-option>';
    const html = question('q1').replace('<astl-option id="b">Two</astl-option>', child);
    const flagged = en.update(html, {
      kind: 'child-flag',
      tag: 'astl-option',
      attribute: 'correct',
      index: 1,
      value: true,
    });
    expect(flagged).toContain('class="note" style="color: #123456"');
    expect(flagged).toMatch(/<astl-option id="b"[^>]* correct/);
  });
});

describe('tasks', () => {
  const GAP = (id: string) => `<astl-gap id="${id}" answer="x"></astl-gap>`;
  const TASK =
    '<astl-task id="t1" level="2" check><astl-instruction><strong>Fill</strong> in.</astl-instruction>' +
    '<astl-tag icon="pair">in pairs</astl-tag><astl-tag>notebook</astl-tag>' +
    `<p>A ${GAP('g1')}</p><astl-subtask level="A"><p>B ${GAP('g2')}</p></astl-subtask></astl-task>`;
  const SOURCE = `<astl-doc lang="en"><astl-page id="p1"><p>Top ${GAP('g0')}</p>${TASK}<p>End</p></astl-page></astl-doc>`;
  const element = (source: string, id: string) => {
    const at = scanElements(source).find((e) => e.id === id);
    return at === undefined ? '' : source.slice(at.start, at.end);
  };

  it('Given a task, Then the outline lists the blocks it and its sub-tasks hold in reading order, its head aside', () => {
    const { pages } = en.outline(SOURCE);
    expect(pages[0]?.blocks.map((b) => [b.kind, b.components.map((c) => c.id)])).toEqual([
      ['text', ['g0']],
      ['text', ['g1']],
      ['text', ['g2']],
      ['text', []],
    ]);
    // Its own Check takes its questions, under its own name.
    expect(pages[0]?.checks).toEqual([{ id: 't1', label: null, targets: ['g1', 'g2'], task: true }]);
    expect(en.inspect(element(SOURCE, 'g2'), SOURCE)?.checkedBy).toEqual({
      id: 't1',
      name: "The task's Check",
    });
  });

  it('Given a task, Then its card has its number, difficulty, Check, colour and tags, each as written', () => {
    const model = en.inspect(element(SOURCE, 't1'), SOURCE);
    expect(model).toMatchObject({ tag: 'astl-task', id: 't1', label: 'Task', icon: 'task' });
    expect(field(model, 'number')).toMatchObject({ control: 'number', value: '', min: 1, step: '1' });
    expect(field(model, 'level')).toMatchObject({ control: 'select', value: '2' });
    expect(field(model, 'check')).toMatchObject({ control: 'checkbox', checked: true });
    expect(field(model, 'palette')).toMatchObject({ control: 'select', value: '' });
    const tags = model?.fields.filter((f) => f.kind !== 'attribute' && 'tag' in f && f.tag === 'astl-tag');
    expect(tags?.map((f) => f.kind)).toEqual(['text-list', 'child-choice']);
    expect(tags?.[0]).toMatchObject({ values: ['in pairs', 'notebook'], max: 3 });
    expect(tags?.[1]?.kind === 'child-choice' ? tags[1].children.map((c) => [c.label, c.value]) : []).toEqual(
      [
        ['in pairs', 'pair'],
        ['notebook', ''],
      ],
    );
  });

  it("Given a card's tags, When the first is added, Then it goes right after the instruction, or first without one", () => {
    const task = '<astl-task id="t1"><astl-instruction>Do.</astl-instruction><p>A</p></astl-task>';
    expect(en.update(task, { kind: 'text-list', tag: 'astl-tag', values: ['pairs'] })).toBe(
      '<astl-task id="t1"><astl-instruction>Do.</astl-instruction><astl-tag>pairs</astl-tag><p>A</p></astl-task>',
    );
    expect(
      en.update('<astl-task id="t1"><p>A</p></astl-task>', {
        kind: 'text-list',
        tag: 'astl-tag',
        values: ['x'],
      }),
    ).toBe('<astl-task id="t1"><astl-tag>x</astl-tag><p>A</p></astl-task>');
  });

  it("Given tasks, Then the document's card says how they are numbered; without any, it does not", () => {
    const numbering = (source: string) =>
      en.inspectDocument(source)?.fields.find((f) => f.kind === 'attribute' && f.name === 'task-numbering');
    expect(numbering(SOURCE)).toMatchObject({ control: 'select', value: '' });
    expect(
      numbering(SOURCE.replace('<astl-doc lang="en">', '<astl-doc lang="en" task-numbering="doc">')),
    ).toMatchObject({ value: 'doc' });
    // The default written out is the default.
    expect(
      numbering(SOURCE.replace('<astl-doc lang="en">', '<astl-doc lang="en" task-numbering="page">')),
    ).toMatchObject({ value: '' });
    expect(numbering(`<astl-doc lang="en"><p>${GAP('g1')}</p></astl-doc>`)).toBeUndefined();
    expect(pl.inspectDocument(SOURCE)?.fields.at(1)).toMatchObject({ label: 'Numeracja zadań' });
  });

  it("Given a task, Then its card gives it a scratchpad of its own, whatever the document's says", () => {
    const scratchpad = (html: string, kit = en) =>
      kit.inspect(html)?.fields.find((f) => f.kind === 'attribute' && f.name === 'scratchpad');
    const task = `<astl-task id="t1"><p>${GAP('g1')}</p></astl-task>`;
    expect(scratchpad(task)).toMatchObject({
      control: 'checkbox',
      label: 'Scratchpad for this task',
      checked: false,
    });
    expect(scratchpad(task, pl)).toMatchObject({
      label: 'Brudnopis przy tym zadaniu',
      help: expect.stringContaining('przy pytaniu otwartym podlega ocenie'),
    });
    const own = en.update(task, { kind: 'attribute', name: 'scratchpad', value: '' });
    expect(own).toBe(task.replace('id="t1"', 'id="t1" scratchpad=""'));
    expect(scratchpad(own)).toMatchObject({ checked: true });
    expect(en.validate(`<astl-doc lang="en" scratchpad="off">${own}</astl-doc>`).ok).toBe(true);
    expect(en.update(own, { kind: 'attribute', name: 'scratchpad', value: null })).toBe(task);
    // What the document's says works on a task too.
    expect(scratchpad(task.replace('id="t1"', 'id="t1" scratchpad="off"'))).toMatchObject({ checked: false });
    expect(scratchpad(task.replace('id="t1"', 'id="t1" scratchpad="on"'))).toMatchObject({ checked: true });
  });

  it('Given a task without an id, Then it gets one, and a gap in it its own', () => {
    const out = en.assignIds(SOURCE.replace(' id="t1"', '').replace(' id="g2"', ''));
    expect(out).toMatch(/<astl-task id="task-\d+"/);
    expect(en.validate(out).issues.filter((i) => i.code.includes('ID'))).toEqual([]);
  });
});
