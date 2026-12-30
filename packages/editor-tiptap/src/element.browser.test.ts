/**
 * `<astl-editor>` in a real browser: registration, the locale x theme matrix (axe, targets, 320px), the insert /
 * inspect / preview flow, the `components` filter, `value` before the surface exists, the change event, adapters,
 * token forwarding, the preview boundary, and the preview's help layout (`hint-position`, its help parts).
 */
import { TEST_POLICY } from '@astl/core';
import type { AstlPlayer, HintPosition } from '@astl/player';
import { THEMES, tokens } from '@astl/tokens';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { builtInDefinitions } from '../../components/src/definitions.js';
import { builtInEditors } from '../../components/src/editors.js';
import { builtInElements } from '../../components/src/elements.js';
import { fixtures, getFixture } from '../../components/src/testing/fixtures.js';
import type { AstlInspector } from '../../editor/src/elements/inspector.js';
import { expectTargets, root, text, waitFor } from '../../editor/src/testing/kit.js';
import { createTextareaAdapter } from '../../editor/src/textarea.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { expectKeyboardFocusRings, expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import { defineEditor } from './define.js';
import { AstlEditor } from './element.js';
import {
  builtIns,
  expectNoOverflow,
  kit,
  type Mounted,
  mountEditor,
  openMenu,
  ready,
  settled,
  surface,
} from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
  for (const style of document.head.querySelectorAll('style[data-test]')) style.remove();
});

const control = (editor: AstlEditor, name: string) =>
  root(kit(editor).inspector).querySelector<HTMLInputElement & HTMLSelectElement>(`[data-name="${name}"]`);
const heading = (el: HTMLElement) => text(root(el).querySelector('h2'));
/** The tags of the menu's component buttons (named starters carry `data-template` too). */
const menuTags = (editor: AstlEditor) =>
  [...root(kit(editor).menu).querySelectorAll<HTMLElement>('button[data-tag]:not([data-template])')].map(
    (b) => b.dataset.tag,
  );
const issueCodes = (editor: AstlEditor) =>
  [...root(kit(editor).issues).querySelectorAll<HTMLElement>('.issue')].map((i) => i.dataset.code);

describe('defineEditor', () => {
  // First in this file: nothing else has defined anything yet.
  it('defines nothing on import, upgrades an editor with an early value, and a second call adds types', async () => {
    expect(customElements.get('astl-editor')).toBeUndefined();
    const early = document.createElement('astl-editor') as AstlEditor;
    early.value = getFixture('gap/gap-basic').source;
    document.body.append(early);
    const [gap, gapEditor, gapElement] = [builtInDefinitions[0], builtInEditors[0], builtInElements[0]];
    if (!gap || !gapEditor || !gapElement) throw new Error('no built-ins');
    defineEditor({ components: [gap], editors: [gapEditor], elements: [gapElement] });
    expect(customElements.get('astl-editor')).toBe(AstlEditor);
    for (const tag of ['astl-toolbar', 'astl-insert-menu', 'astl-inspector', 'astl-issues', 'astl-preview']) {
      expect(customElements.get(tag), tag).toBeDefined();
    }
    await ready(early);
    expect(early.value).toContain(
      '<astl-gap id="young-cat" answer="kitten"><astl-alt>kitty</astl-alt></astl-gap>',
    );
    expect(menuTags(early)).toEqual(['astl-gap']);
    // The rest of the built-ins: the connected editor offers them, and its surface now keeps them.
    defineEditor(builtIns);
    await ready(early);
    expect(menuTags(early)).toEqual(builtInEditors.map((d) => d.manifest.tag));
    early.value = DATASETS.pl.source;
    expect(early.value).toContain('<astl-choice id="letter">');
  });

  it('takes the same objects again and refuses another object under a taken name', () => {
    defineEditor(builtIns);
    defineEditor({ components: builtInDefinitions, editors: [], elements: [] });
    const [gap, gapEditor, gapElement, look] = [
      builtInDefinitions[0],
      builtInEditors[0],
      builtInElements[0],
      builtIns.styleTemplates?.[0],
    ];
    if (!gap || !gapEditor || !gapElement || !look) throw new Error('no built-ins');
    const none = { components: [], editors: [], elements: [] };
    expect(() => defineEditor({ ...none, components: [{ ...gap }] })).toThrow(
      'Component astl-gap is already registered',
    );
    expect(() => defineEditor({ ...none, editors: [{ ...gapEditor }] })).toThrow(
      'Editor descriptor astl-gap is already registered',
    );
    expect(() => defineEditor({ ...none, elements: [{ ...gapElement }] })).toThrow(
      'Preview element astl-gap is already registered',
    );
    expect(() => defineEditor({ ...none, styleTemplates: [{ ...look }] })).toThrow(
      `Style template ${look.name} is already registered`,
    );
  });
});

/** One English and one Polish dataset: pages with labels, inline and block components. */
const DATASETS = { en: getFixture('gap/gap-pages-two'), pl: getFixture('choice/choice-polish') } as const;
/** UI texts; the cursor starts in the first page's text (en) or in the first question (pl). */
const TEXTS = {
  en: {
    toolbar: 'Format and insert',
    insert: 'Insert',
    surface: 'Exercise content',
    page: 'Page title',
    addTitle: 'Add title',
    inspector: 'Properties',
  },
  pl: {
    toolbar: 'Formatowanie i wstawianie',
    insert: 'Wstaw',
    surface: 'Treść ćwiczenia',
    page: 'Tytuł strony',
    addTitle: 'Dodaj tytuł',
    inspector: 'Pytanie zamknięte',
  },
} as const;

describe.each(['en', 'pl'] as const)('in %s', (locale) => {
  it.each(THEMES)(
    'passes axe, keeps its targets (44px; 24px for the compact buttons of the card) and fits 320px in the %s theme',
    async (theme) => {
      const mounted = await mountEditor({
        attributes: { locale },
        theme,
        value: DATASETS[locale].source,
        width: 320,
      });
      const { editor } = mounted;
      const { toolbar, menu, inspector, issues, preview } = kit(editor);
      expect(editor.dataset.theme).toBe(theme);
      expect(root(toolbar).querySelector('[role="toolbar"]')?.getAttribute('aria-label')).toBe(
        TEXTS[locale].toolbar,
      );
      expect(heading(menu)).toBe(TEXTS[locale].insert);
      expect(heading(inspector)).toBe(TEXTS[locale].inspector);
      const editing = surface(editor) as HTMLElement;
      expect(editing.getAttribute('aria-label')).toBe(TEXTS[locale].surface);
      expect(editing.getAttribute('role')).toBe('textbox');
      expect(editing.lang).toBe(locale);
      // Every kit element takes the theme from <astl-editor>, forwarded through its own :host tokens.
      for (const el of [menu, inspector, issues, preview]) {
        const card = root(el).querySelector('.kit') as HTMLElement;
        expect(getComputedStyle(card).getPropertyValue('--astl-surface').trim(), el.localName).toBe(
          tokens.themes[theme].surface,
        );
        expectTargets(
          root(el),
          `${locale} ${theme} ${el.localName}`,
          el === inspector ? { buttons: 24 } : {},
        );
      }
      const bar = root(toolbar).querySelector('.bar') as HTMLElement;
      expect(getComputedStyle(bar).getPropertyValue('--astl-surface').trim()).toBe(
        tokens.themes[theme].surface,
      );
      expectTargets(root(toolbar), `${locale} ${theme} astl-toolbar`);
      // The surface's own controls: a correct marker, "Add option".
      expectTargets(surface(editor) as HTMLElement, `${locale} ${theme} surface`, {
        buttons: 24,
        fields: 24,
      });
      expect(getComputedStyle(editing).getPropertyValue('--astl-surface').trim()).toBe(
        tokens.themes[theme].surface,
      );
      // A page with a title shows its field (placeholder, no label of its own), one without a button that adds it.
      for (const head of editor.querySelectorAll<HTMLElement>('.astl-page-head')) {
        const field = head.querySelector<HTMLInputElement>('.astl-page-label') as HTMLInputElement;
        const add = head.querySelector<HTMLElement>('.astl-page-add-title') as HTMLElement;
        expect(field.placeholder).toBe(TEXTS[locale].page);
        expect(text(add)).toBe(TEXTS[locale].addTitle);
        const shown = field.checkVisibility() ? field : add;
        expect(add.checkVisibility()).toBe(shown === add);
        expect(shown.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
      }
      await preview.refresh();
      await settled(editor);
      expect(preview.state).toBe('ready');
      expectNoOverflow(mounted);
      await expectNoSeriousViolations(editor);
    },
  );
});

it('shows a focus ring on every stop, keyboard only', async () => {
  const { editor } = await mountEditor({ value: DATASETS.en.source, attributes: { theme: 'hc' } });
  const start = document.createElement('button');
  start.textContent = 'Start';
  editor.before(start);
  const { toolbar, inspector, issues, preview } = kit(editor);
  // In the order of the page: the toolbar, the text, then the side column (problems first) and the preview.
  await expectKeyboardFocusRings(start, [
    toolbar,
    surface(editor) as HTMLElement,
    issues,
    inspector,
    preview,
  ]);
});

describe('authoring', () => {
  const START = `<astl-doc lang="pl"><astl-page id="p1" label="Zwierzęta"><p>Kot to ssak.</p></astl-page></astl-doc>`;

  it('inserts a gap at the cursor, edits it in the inspector, follows the issues and previews it', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: START });
    const { inspector, issues, preview } = kit(editor);
    await userEvent.click(surface(editor)?.querySelector('p') as HTMLElement);
    const menu = await openMenu(editor);
    await userEvent.click(root(menu).querySelector('[data-tag="astl-gap"]') as HTMLElement);
    await settled(editor);
    expect(editor.value).toContain('<astl-gap id="gap-1" answer=""></astl-gap>');
    expect(heading(inspector)).toBe('Luka');
    expect(root(inspector).querySelector('h2')?.getAttribute('data-id')).toBe('gap-1');
    // No answer yet: the chip says so in words, not by colour alone.
    expect(text(surface(editor)?.querySelector('.ProseMirror-selectednode'))).toBe('Brak odpowiedzi');
    // The new gap has no answer yet: the issues list says so, and its button selects the gap.
    await waitFor(() => issueCodes(editor).includes('GAP_ANSWER_MISSING'));
    await userEvent.click(control(editor, 'answer') as HTMLInputElement);
    await userEvent.keyboard('ssak');
    expect(editor.value).toContain('<astl-gap id="gap-1" answer="ssak"></astl-gap>');
    expect(deepActiveElement()).toBe(control(editor, 'answer'));
    await waitFor(() => issueCodes(editor).length === 0);
    expect(text(surface(editor)?.querySelector('.astl-chip'))).toBe('ssak');

    await userEvent.click(root(preview).querySelector('button') as HTMLElement);
    await waitFor(() => preview.state === 'ready');
    const player = preview.player as AstlPlayer;
    const gap = root(player).querySelector('astl-gap') as HTMLElement;
    await userEvent.click(root(gap).querySelector('input') as HTMLInputElement);
    await userEvent.keyboard('ssak');
    const response = await player.check();
    expect(response?.result).toMatchObject({ score: 1, max: 1, correct: true });
    expect(issues.issues).toEqual([]);
  });

  it('inspects a choice under the cursor and marks another option correct', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: DATASETS.pl.source });
    const option = [...(surface(editor)?.querySelectorAll('.astl-child') ?? [])].find(
      (el) => text(el) === 'zebra',
    ) as HTMLElement;
    await userEvent.click(option);
    await settled(editor);
    const { inspector } = kit(editor);
    expect(heading(inspector)).toBe('Pytanie zamknięte');
    expect(root(inspector).querySelector('h2')?.getAttribute('data-id')).toBe('letter');
    const flags = [
      ...root(inspector).querySelectorAll<HTMLInputElement>('fieldset[data-tag="astl-option"] input'),
    ];
    expect(flags.map((f) => [text(f.closest('label')), f.checked])).toEqual([
      ['żaba', true],
      ['zebra', false],
      ['źrebię', false],
    ]);
    await userEvent.click(flags[1] as HTMLInputElement);
    expect(editor.value).toContain('<astl-option id="zebra" correct="">zebra</astl-option>');
    // The block keeps its text and the cursor stays in it: the inspector still shows it.
    await settled(editor);
    expect(heading(inspector)).toBe('Pytanie zamknięte');
    expect(root(inspector).querySelector('h2')?.getAttribute('data-id')).toBe('letter');
  });

  it('moves the cursor to the element of an issue', async () => {
    const source = '<astl-doc lang="en"><p>A <astl-gap id="g1" answer=""></astl-gap> here.</p></astl-doc>';
    const { editor } = await mountEditor({ value: source });
    const button = root(kit(editor).issues).querySelector<HTMLButtonElement>('.issue button') as HTMLElement;
    await userEvent.click(button);
    await settled(editor);
    expect(document.activeElement).toBe(surface(editor));
    expect(text(surface(editor)?.querySelector('.ProseMirror-selectednode'))).toBe('No answer');
    expect(heading(kit(editor).inspector)).toBe('Gap');
    expect(root(kit(editor).inspector).querySelector('h2')?.getAttribute('data-id')).toBe('g1');
  });

  it('fires astl-editor-change, bubbling and composed, on every change and never on its own', async () => {
    const { editor } = await mountEditor({ value: DATASETS.en.source });
    const seen: Event[] = [];
    document.addEventListener('astl-editor-change', (event) => seen.push(event));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(seen).toHaveLength(0);
    await userEvent.click(surface(editor)?.querySelector('p') as HTMLElement);
    await userEvent.keyboard('x');
    expect(seen.length).toBeGreaterThan(0);
    expect(seen[0]).toMatchObject({ bubbles: true, composed: true });
    expect((seen[0] as CustomEvent).detail).toBeUndefined();
    const before = seen.length;
    editor.value = DATASETS.pl.source;
    expect(seen.length).toBe(before + 1);
  });

  it('gives its authoring to the host and follows a locale change', async () => {
    const { editor } = await mountEditor({ value: DATASETS.en.source });
    expect(editor.authoring.locale).toBe('en');
    expect(editor.authoring.validate(editor.value).ok).toBe(true);
    editor.locale = 'pl';
    await settled(editor);
    expect(editor.authoring.locale).toBe('pl');
    expect(heading(kit(editor).menu)).toBe('Wstaw');
    expect(root(kit(editor).toolbar).querySelector('[data-id="elements"]')?.textContent?.trim()).toBe(
      'Elementy',
    );
    expect(surface(editor)?.getAttribute('aria-label')).toBe('Treść ćwiczenia');
    expect(text(editor.querySelector('.astl-page-number'))).toBe('Strona 1 z 2');
    expect((editor.querySelector('.astl-page-label') as HTMLInputElement).placeholder).toBe('Tytuł strony');
    expect(editor.value).toContain('<astl-page id="words" label="Words">');
  });
});

describe('components', () => {
  const SOURCE = getFixture('order/order-basic')
    .source.replace('</astl-doc>', '<p>A <astl-gap id="g9" answer="cat"></astl-gap>.</p></astl-doc>')
    .trim();

  it('filters the menu, the inspector, validation and the preview, and keeps other types in the document', async () => {
    const { editor } = await mountEditor({
      attributes: { components: 'astl-gap astl-choice' },
      value: SOURCE,
    });
    const { inspector, preview } = kit(editor);
    expect(menuTags(editor)).toEqual(['astl-gap', 'astl-choice']);
    await waitFor(() => issueCodes(editor).length > 0);
    expect(issueCodes(editor)).toEqual(['ELEMENT_UNKNOWN']);
    // The order is still in the document and the surface, labelled by its tag; the inspector cannot edit it.
    expect(editor.value).toContain('<astl-order id="');
    const block = surface(editor)?.querySelector('.astl-block') as HTMLElement;
    const titles = [...(surface(editor)?.querySelectorAll('.astl-frame-type') ?? [])].map((t) => text(t));
    expect(titles).toContain('astl-order');
    await userEvent.click(block.querySelector('.astl-child:not(.astl-single)') as HTMLElement);
    await settled(editor);
    expect(text(root(inspector).querySelector('.note'))).toBe('Element astl-order cannot be edited here.');
    await preview.refresh();
    expect(preview.state).toBe('invalid');
    expect([...root(preview).querySelectorAll<HTMLElement>('.issue')].map((i) => i.dataset.code)).toEqual([
      'ELEMENT_UNKNOWN',
    ]);
    // Back to every type: the order is a component again.
    editor.components = null;
    await settled(editor);
    expect(menuTags(editor)).toHaveLength(builtInEditors.length);
    await waitFor(() => issueCodes(editor).length === 0);
    await preview.refresh();
    expect(preview.state).toBe('ready');
  });

  it('takes the property in the attribute form too, a space-separated string', async () => {
    const { editor } = await mountEditor({ value: SOURCE });
    (editor as unknown as { components: string }).components = 'astl-gap  astl-order';
    await settled(editor);
    expect(menuTags(editor)).toEqual(['astl-gap', 'astl-order']);
  });
});

describe('value', () => {
  it('starts with an empty document in the UI language', async () => {
    defineEditor(builtIns);
    const editor = document.createElement('astl-editor');
    editor.setAttribute('locale', 'pl');
    expect(editor.value).toBe('<astl-doc lang="pl"></astl-doc>');
    document.body.append(editor);
    await ready(editor);
    expect(editor.value).toBe('<astl-doc lang="pl"><p></p></astl-doc>');
    expect(issueCodes(editor)).toEqual(['NO_COMPONENTS']);
  });

  it('is buffered until the surface exists, and kept when the editor moves', async () => {
    defineEditor(builtIns);
    const editor = document.createElement('astl-editor');
    const source = getFixture('select/select-basic').source;
    editor.value = source;
    expect(editor.adapter).toBeNull();
    expect(editor.value).toBe(source);
    document.body.append(editor);
    await ready(editor);
    const loaded = editor.value;
    expect(loaded).toContain('<astl-select id="otter">');
    const column = document.body.appendChild(document.createElement('div'));
    column.append(editor);
    await ready(editor);
    expect(editor.value).toBe(loaded);
    expect(editor.querySelectorAll('.astl-surface')).toHaveLength(1);
  });

  it('gives the caret to an author who tabs in: at the start the first time, then where it was', async () => {
    const { editor } = await mountEditor({
      value: '<astl-doc lang="en"><astl-page id="p1" label="Animals"><p>A cat.</p></astl-page></astl-doc>',
    });
    const start = document.createElement('button');
    start.textContent = 'Start';
    editor.before(start);
    start.focus();
    // The toolbar, then the text, whose page starts with its title field.
    await userEvent.tab();
    await userEvent.tab();
    expect(document.activeElement).toBe(surface(editor));
    await waitFor(() => surface(editor)?.contains(document.getSelection()?.anchorNode ?? null));
    await userEvent.keyboard('X');
    expect(editor.value).toContain('<p>XA cat.</p>');
    await userEvent.tab({ shift: true });
    await userEvent.tab();
    await waitFor(() => surface(editor)?.contains(document.getSelection()?.anchorNode ?? null));
    await userEvent.keyboard('Y');
    expect(editor.value).toContain('<p>XYA cat.</p>');
  });

  it('undoes edits, but never back past the loaded document', async () => {
    const { editor } = await mountEditor({ value: DATASETS.en.source });
    const loaded = editor.value;
    await userEvent.click(surface(editor)?.querySelector('p') as HTMLElement);
    await userEvent.keyboard('{End}!');
    expect(editor.value).not.toBe(loaded);
    // The platform's shortcut (Cmd+Z on macOS, Ctrl+Z elsewhere): the edit goes, then nothing more.
    await userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}');
    expect(editor.value).toBe(loaded);
    await userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}');
    expect(editor.value).toBe(loaded);
  });
});

describe('adapter', () => {
  it('swaps the built-in surface for another editor', async () => {
    const { editor } = await mountEditor({ value: DATASETS.en.source });
    const textarea = document.createElement('textarea');
    textarea.slot = 'surface';
    textarea.setAttribute('aria-label', 'Source');
    textarea.value = '<astl-doc lang="en"><p>Plain.</p></astl-doc>';
    editor.append(textarea);
    editor.adapter = createTextareaAdapter(textarea);
    await settled(editor);
    expect(editor.querySelector('.astl-surface')).toBeNull();
    expect(editor.value).toBe(textarea.value);
    textarea.focus();
    textarea.setSelectionRange(textarea.value.indexOf('.</p>'), textarea.value.indexOf('.</p>'));
    textarea.dispatchEvent(new Event('select'));
    // The textarea has no formatting, history or blocks, and it is the HTML: the toolbar offers only the menus.
    expect(
      [...root(kit(editor).toolbar).querySelectorAll<HTMLElement>('.bar button')].map((b) => b.dataset.id),
    ).toEqual(['elements', 'templates']);
    await userEvent.click(root(await openMenu(editor)).querySelector('[data-tag="astl-gap"]') as HTMLElement);
    expect(textarea.value).toContain('Plain<astl-gap id="gap-1" answer=""></astl-gap>.');
  });

  it('brings the built-in surface back, with its document, when the adapter is set to null', async () => {
    const { editor } = await mountEditor({ value: DATASETS.en.source });
    const loaded = editor.value;
    const first = surface(editor);
    editor.adapter = null;
    await ready(editor);
    expect(surface(editor)).not.toBe(first);
    expect(editor.querySelectorAll('.astl-surface')).toHaveLength(1);
    expect(editor.value).toBe(loaded);
    expect(root(kit(editor).menu).querySelector('button')?.disabled).toBe(false);
  });

  it('keeps its surface, cursor and history when defineEditor registers nothing new', async () => {
    const { editor } = await mountEditor({ value: DATASETS.en.source });
    const editing = surface(editor);
    defineEditor(builtIns);
    defineEditor({ components: builtInDefinitions, editors: builtInEditors, elements: [] });
    await settled(editor);
    expect(surface(editor)).toBe(editing);
  });
});

describe('host API', () => {
  it('resolves ready and fires astl-editor-ready once the surface holds the value, and again for a new adapter', async () => {
    defineEditor(builtIns);
    const editor = document.createElement('astl-editor') as AstlEditor;
    editor.value = DATASETS.en.source;
    const seen: Event[] = [];
    document.addEventListener('astl-editor-ready', (event) => seen.push(event));
    document.body.append(editor);
    await editor.ready;
    expect(editor.adapter).not.toBeNull();
    expect(editor.value).toContain('<astl-gap id="puppy" answer="puppy"></astl-gap>');
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ bubbles: true, composed: true });
    // A host's own editor: ready again, with that adapter.
    const textarea = document.createElement('textarea');
    textarea.slot = 'surface';
    textarea.value = DATASETS.pl.source;
    editor.append(textarea);
    editor.adapter = createTextareaAdapter(textarea);
    await editor.updateComplete;
    expect(seen).toHaveLength(2);
    await editor.ready;
  });

  it('previews on request: preview() plays the value, or shows why it cannot', async () => {
    const { editor } = await mountEditor({ value: DATASETS.en.source });
    const { preview } = kit(editor);
    await editor.preview();
    expect(preview.state).toBe('ready');
    editor.value = '<astl-doc lang="en"><p>A <astl-gap id="g1" answer=""></astl-gap>.</p></astl-doc>';
    await editor.preview();
    expect(preview.state).toBe('invalid');
  });

  it('shows the side panels a host lists, or none, and a host inspector in its own column follows the cursor', async () => {
    defineEditor(builtIns);
    const editor = document.createElement('astl-editor') as AstlEditor;
    editor.setAttribute('panels', 'inspector');
    editor.value = DATASETS.en.source;
    document.body.append(editor);
    await editor.ready;
    await editor.updateComplete;
    expect([...root(editor).querySelectorAll('.side > *')].map((el) => el.localName)).toEqual([
      'astl-inspector',
    ]);
    editor.panels = [];
    await editor.updateComplete;
    expect(root(editor).querySelector('.side')).toBeNull();
    expect(root(editor).querySelector('astl-inspector, astl-issues')).toBeNull();
    // The surface takes the width the panels left.
    expect(root(editor).querySelector('.layout')?.classList.contains('solo')).toBe(true);
    // The host's own column, wired with the editor's authoring and adapter.
    const column = document.body.appendChild(document.createElement('aside'));
    const inspector = column.appendChild(document.createElement('astl-inspector') as AstlInspector);
    inspector.authoring = editor.authoring;
    inspector.adapter = editor.adapter;
    await inspector.updateComplete;
    editor.adapter?.select('sum');
    await inspector.updateComplete;
    expect(heading(inspector)).toBe('Gap');
    expect(root(inspector).querySelector('h2')?.getAttribute('data-id')).toBe('sum');
    const answer = root(inspector).querySelector<HTMLInputElement>(
      '[data-name="answer"]',
    ) as HTMLInputElement;
    await userEvent.fill(answer, '6');
    expect(editor.value).toContain('<astl-gap id="sum" type="number" answer="6" points="2"></astl-gap>');
  });
});

describe('tokens and the preview boundary', () => {
  const NEW_ACCENT = tokens.themes.dark.accent;

  it('forwards tokens set on <astl-editor> to the kit and the preview player', async () => {
    const { editor } = await mountEditor({ value: DATASETS.en.source });
    editor.style.setProperty('--astl-accent', NEW_ACCENT);
    const { menu, preview } = kit(editor);
    await preview.refresh();
    const player = preview.player as AstlPlayer;
    for (const el of [
      root(menu).querySelector('.kit'),
      root(player).querySelector('.root'),
      surface(editor),
    ]) {
      expect(
        getComputedStyle(el as Element)
          .getPropertyValue('--astl-accent')
          .trim(),
      ).toBe(NEW_ACCENT);
    }
  });

  it('keeps the preview player events inside the preview', async () => {
    const { editor } = await mountEditor({ value: DATASETS.en.source });
    const seen: string[] = [];
    for (const type of ['astl-ready', 'astl-state', 'astl-change', 'astl-result', 'astl-page']) {
      document.addEventListener(type, () => seen.push(type));
      editor.addEventListener(type, () => seen.push(`editor ${type}`));
    }
    const { preview } = kit(editor);
    await preview.refresh();
    const player = preview.player as AstlPlayer;
    const gap = root(player).querySelector('astl-gap') as HTMLElement;
    await userEvent.click(root(gap).querySelector('input') as HTMLInputElement);
    await userEvent.keyboard('puppy');
    expect((await player.check())?.result.score).toBeGreaterThan(0);
    expect(seen).toEqual([]);
  });
});

describe('the help layout of the preview', () => {
  /**
   * Two pages, a question with hints on each, the first one important, the second with a cost; two fields that share a
   * Check.
   */
  const HINTED =
    '<astl-doc lang="en">' +
    '<astl-page id="p1" label="Rivers"><astl-choice id="q1"><astl-prompt>Which animal lives by the river?</astl-prompt>' +
    '<astl-option id="a" correct>An otter</astl-option><astl-option id="b">A mole</astl-option>' +
    '<astl-hint importance="key"><p>It swims.</p></astl-hint><astl-hint cost="0.25"><p>It eats fish.</p></astl-hint>' +
    '<astl-explanation><p>Otters swim and fish in rivers.</p></astl-explanation>' +
    '<astl-feedback when="correct"><p>Well done.</p></astl-feedback></astl-choice>' +
    '<p>An otter eats <astl-gap id="g1" answer="fish"></astl-gap> and a mole eats <astl-gap id="g2" answer="worms"></astl-gap>.</p>' +
    '</astl-page>' +
    '<astl-page id="p2" label="Fields"><astl-choice id="q2"><astl-prompt>Which animal digs tunnels?</astl-prompt>' +
    '<astl-option id="c">An otter</astl-option><astl-option id="d" correct>A mole</astl-option>' +
    '<astl-hint><p>It lives underground.</p></astl-hint><astl-hint cost="0.25"><p>It has big paws.</p></astl-hint>' +
    '</astl-choice></astl-page></astl-doc>';
  /** The player's help parts, each forwarded as `preview-<name>`. */
  const HELP_PARTS = [
    'help',
    'check',
    'check-summary',
    'help-actions',
    'check-button',
    'hint-offer',
    'hint-button',
    'hint-icon',
    'hint-cost',
    'hints',
    'hint',
    'hint-label',
    'hint-key',
    'hint-button-key',
    'hint-label-key',
    'hint-star',
    'help-feedback',
    'help-why',
    'help-problem',
    'help-top',
    'help-offer',
    'help-button',
    'help-icon',
    'help-note',
    'help-note-label',
    'why-offer',
    'why-button',
    'why-icon',
    'why',
    'why-label',
    'hint-close',
    'why-close',
    'help-close',
    'help-tip',
  ];

  /** The parts only a hint and an explanation with the question show (`hint-position="top"`), after a check. */
  const FIELD_PARTS = ['help-offer', 'why-offer', 'why-button', 'why-icon', 'why', 'why-label', 'why-close'];

  const player = (editor: AstlEditor) => kit(editor).preview.player as AstlPlayer;
  /** The hint buttons of the questions' help, wherever it is. */
  const hintButtons = (editor: AstlEditor) => [
    ...root(player(editor)).querySelectorAll<HTMLElement>('[part~="hint-button"]'),
  ];
  /** Where each hint button is: at the top of its question or in its row. */
  const hintsAt = (editor: AstlEditor) =>
    hintButtons(editor).map((button) => (button.closest('.astl-help-top') !== null ? 'top' : 'row'));
  const update = async (editor: AstlEditor) => {
    await settled(editor);
    await player(editor).updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  const follows = (a: Node, b: Node) =>
    Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

  it('passes hint-position on to the preview and its player: row by default, the attribute set before it connects, an unknown value as row', async () => {
    const plain = await mountEditor({ value: HINTED });
    expect(plain.editor.hintPosition).toBe('row');
    expect(plain.editor.getAttribute('hint-position')).toBe('row');
    expect(kit(plain.editor).preview.hintPosition).toBe('row');
    await plain.editor.preview();
    expect(hintsAt(plain.editor)).toEqual(['row', 'row']);
    document.body.replaceChildren();

    const { editor } = await mountEditor({ value: HINTED, attributes: { 'hint-position': 'top' } });
    expect(kit(editor).preview.hintPosition).toBe('top');
    await editor.preview();
    expect(player(editor).hintPosition).toBe('top');
    expect(hintsAt(editor)).toEqual(['top', 'top']);
    // In the DOM as on screen: the hint, the question, then its Check.
    const [hint] = hintButtons(editor);
    const first = root(player(editor)).querySelector('astl-choice') as HTMLElement;
    const check = first.parentElement?.querySelector<HTMLElement>('[part~="check-button"]') as HTMLElement;
    expect(follows(hint as HTMLElement, first) && follows(first, check)).toBe(true);
    // A value the player does not know: in the row, as on the player.
    editor.hintPosition = 'left' as HintPosition;
    await update(editor);
    expect(kit(editor).preview.hintPosition).toBe('left');
    expect(player(editor).hintPosition).toBe('left');
    expect(hintsAt(editor)).toEqual(['row', 'row']);
  });

  it('applies a change at once and keeps it through the HTML view, another preview, the next page and a new locale', async () => {
    const { editor } = await mountEditor({ value: HINTED });
    await editor.preview();
    expect(hintsAt(editor)).toEqual(['row', 'row']);
    editor.setAttribute('hint-position', 'top');
    await update(editor);
    expect(hintsAt(editor)).toEqual(['top', 'top']);
    // The HTML view and back.
    editor.view = 'source';
    await update(editor);
    editor.view = 'visual';
    await update(editor);
    expect(hintsAt(editor)).toEqual(['top', 'top']);
    // Played again.
    await editor.preview();
    expect(hintsAt(editor)).toEqual(['top', 'top']);
    // The next page: its question's "?" at its top too, on screen.
    expect(player(editor).next()).toBe(true);
    await update(editor);
    const second = hintButtons(editor)[1] as HTMLElement;
    expect(second.checkVisibility()).toBe(true);
    expect(second.closest('.astl-help-top')?.nextElementSibling?.localName).toBe('astl-choice');
    // Another UI locale: a new authoring, the same layout.
    editor.locale = 'pl';
    await update(editor);
    await editor.preview();
    expect(hintsAt(editor)).toEqual(['top', 'top']);
    expect(root(player(editor)).querySelector('.astl-help-top')?.getAttribute('aria-label')).toBe(
      'Podpowiedzi do tego pytania',
    );
    // Back to the row.
    editor.hintPosition = 'row';
    await update(editor);
    expect(hintsAt(editor)).toEqual(['row', 'row']);
  });

  it("forwards the preview player's help parts as preview-*: a host's stylesheet on astl-editor lays its rows out", async () => {
    // Wide enough for a row on one line, where the order shows in where things are.
    await page.viewport(1280, 800);
    const style = document.createElement('style');
    style.dataset.test = '';
    style.textContent = `
      astl-editor::part(preview-help-actions) { column-gap: 40px; }
      astl-editor::part(preview-hint-offer) { order: -1; }
      astl-editor::part(preview-hint-cost) { display: none; }
      ${HELP_PARTS.map((name) => `astl-editor::part(preview-${name}) { --astl-test-${name}: on; }`).join('\n')}
    `;
    document.head.append(style);
    const { editor } = await mountEditor({ value: HINTED });
    await editor.preview();
    const shadow = root(player(editor));
    const row = shadow.querySelector<HTMLElement>('.astl-help') as HTMLElement;
    const hint = row.querySelector<HTMLElement>('[part~="hint-button"]') as HTMLElement;
    const check = row.querySelector<HTMLElement>('[part~="check-button"]') as HTMLElement;
    expect(hint.getBoundingClientRect().right).toBeLessThan(check.getBoundingClientRect().left);
    expect(Math.round(check.getBoundingClientRect().left - hint.getBoundingClientRect().right)).toBe(40);
    // Every help part there reaches the host's rule: a hint asked for, the question answered and checked, the fields
    // checked together, then the hint at the top.
    hint.click();
    await vi.waitFor(() => expect(row.querySelector('[part~="hint-cost"]')).not.toBeNull());
    const first = shadow.querySelector('astl-choice') as HTMLElement;
    await userEvent.click(root(first).querySelector('input') as HTMLInputElement);
    check.click();
    await vi.waitFor(() => expect(row.querySelector('[part~="help-why"]')).not.toBeNull());
    const shared = shadow.querySelector<HTMLElement>('[part~="check"] [part~="check-button"]') as HTMLElement;
    shared.click();
    await vi.waitFor(() => expect(shadow.querySelector('[part~="check-summary"]')).not.toBeNull());
    const seen = new Set<string>();
    const look = () => {
      for (const element of shadow.querySelectorAll<HTMLElement>('[part]')) {
        for (const name of (element.getAttribute('part') ?? '').split(/\s+/)) {
          if (!HELP_PARTS.includes(name)) continue;
          expect(getComputedStyle(element).getPropertyValue(`--astl-test-${name}`), name).toBe('on');
          seen.add(name);
        }
      }
    };
    // The row's "Why?" there, then the question's "i" in its corner with the question.
    look();
    editor.hintPosition = 'top';
    await update(editor);
    look();
    // All but a failed hint request's problem, which needs the checker to refuse.
    expect([...seen].sort()).toEqual(HELP_PARTS.filter((name) => name !== 'help-problem').sort());
    expect(getComputedStyle(shadow.querySelector('[part~="hint-cost"]') as HTMLElement).display).toBe('none');
  });

  it("plays the points a teacher gives under the host's policy, and forwards their parts as preview-* too", async () => {
    const names = ['teacher-points', 'teacher-points-waiting'];
    const style = document.createElement('style');
    style.dataset.test = '';
    style.textContent = names
      .map((name) => `astl-editor::part(preview-${name}) { --astl-test-${name}: on; }`)
      .join('\n');
    document.head.append(style);
    const { editor } = await mountEditor({
      value:
        '<astl-doc lang="en"><astl-page id="p1"><astl-long-answer id="q1"><astl-prompt>Why?</astl-prompt>' +
        '<astl-rubric><astl-criterion id="c1" points="2">Says why</astl-criterion></astl-rubric>' +
        '</astl-long-answer></astl-page></astl-doc>',
    });
    editor.previewPolicy = { ...TEST_POLICY, teacherPoints: true };
    await settled(editor);
    await editor.preview();
    await player(editor).submit();
    const line = root(player(editor)).querySelector('[part~="teacher-points"]') as HTMLElement;
    expect(text(line)).toBe('Waiting for your teacher, up to 2 points');
    for (const name of names)
      expect(getComputedStyle(line).getPropertyValue(`--astl-test-${name}`), name).toBe('on');
  });

  it("forwards a field's buttons with it and its explanation's note as preview-* too", async () => {
    const style = document.createElement('style');
    style.dataset.test = '';
    style.textContent = FIELD_PARTS.map(
      (name) => `astl-editor::part(preview-${name}) { --astl-test-${name}: on; }`,
    ).join('\n');
    document.head.append(style);
    const { editor } = await mountEditor({
      value:
        '<astl-doc lang="en"><astl-page id="p1"><p>An otter eats <astl-gap id="g1" answer="fish">' +
        '<astl-hint>It lives in water.</astl-hint><astl-explanation>Otters eat fish.</astl-explanation>' +
        '</astl-gap>.</p></astl-page></astl-doc>',
    });
    await editor.preview();
    editor.hintPosition = 'top';
    await update(editor);
    const shadow = root(player(editor));
    const gap = shadow.querySelector('astl-gap') as HTMLElement;
    const input = root(gap).querySelector('input') as HTMLInputElement;
    input.value = 'meat';
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    (shadow.querySelector('[part~="check-button"]') as HTMLElement).click();
    await vi.waitFor(() => expect(shadow.querySelector('[part~="why-button"]')).not.toBeNull());
    (shadow.querySelector('[part~="why-button"]') as HTMLElement).click();
    await vi.waitFor(() => expect(shadow.querySelector<HTMLElement>('[part~="why"]')?.hidden).toBe(false));
    const seen = new Set<string>();
    for (const element of shadow.querySelectorAll<HTMLElement>('[part]')) {
      for (const name of (element.getAttribute('part') ?? '').split(/\s+/)) {
        if (!FIELD_PARTS.includes(name)) continue;
        expect(getComputedStyle(element).getPropertyValue(`--astl-test-${name}`), name).toBe('on');
        seen.add(name);
      }
    }
    expect([...seen].sort()).toEqual([...FIELD_PARTS].sort());
  });

  it('passes page-nav on to the preview and its player: bar by default, contents from the attribute', async () => {
    const plain = await mountEditor({ value: HINTED });
    expect([plain.editor.pageNav, kit(plain.editor).preview.pageNav]).toEqual(['bar', 'bar']);
    document.body.replaceChildren();

    const { editor } = await mountEditor({ value: HINTED, attributes: { 'page-nav': 'contents' } });
    expect(kit(editor).preview.pageNav).toBe('contents');
    await editor.preview();
    expect(player(editor).pageNav).toBe('contents');
    await expect.poll(() => root(player(editor)).querySelectorAll('.contents-item').length).toBe(2);
  });

  it('passes a place for files on to the preview and its player: none by default', async () => {
    const { editor } = await mountEditor({ value: HINTED });
    await editor.preview();
    expect([editor.fileStore, kit(editor).preview.fileStore, player(editor).fileStore]).toEqual([
      null,
      null,
      null,
    ]);
    const files = { upload: async () => ({ address: 'files/1' }) };
    editor.fileStore = files;
    await expect.poll(() => player(editor).fileStore).toBe(files);
  });
});

describe('every valid fixture', () => {
  // One test per fixture: all 211 in one test took 15.3 s on the CI runner, over the 15 s limit, and a failure now
  // names its fixture.
  it.each(fixtures.filter((f) => f.valid))(
    '$id loads into the surface with no serious axe violation and no overflow at 320px',
    async (fixture) => {
      const mounted: Mounted = await mountEditor({ width: 320 });
      const { editor } = mounted;
      editor.value = fixture.source;
      await settled(editor);
      expectNoOverflow(mounted, fixture.id);
      await expectNoSeriousViolations(surface(editor) as HTMLElement);
    },
  );
});
