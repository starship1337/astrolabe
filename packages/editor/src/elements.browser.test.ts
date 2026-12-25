import {
  type EditorAdapter,
  type EditorBlockPlace,
  type EditorSelection,
  type EditorStyles,
  fitsReference,
} from '@astl/core';
import type { AstlPlayer } from '@astl/player';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { deepActiveElement, tabInto } from '../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import { selectChevron } from '../../tokens/src/testing/select.js';
import { defineAuthoringElements } from './define.js';
import { GLYPHS, TYPE_GLYPHS } from './elements/insert-menu.js';
import { AstlInspector } from './elements/inspector.js';
import { type AstlIssues, VALIDATION_DELAY_MS } from './elements/issues.js';
import { type AstlPictureDialog, PREVIEW_DELAY_MS } from './elements/picture-dialog.js';
import { EDITOR_NAMESPACE } from './messages.js';
import {
  authoringFor,
  expectNoOverflow,
  expectTargets,
  type Kit,
  mountKit,
  root,
  settle,
  authoringWithTests as starters,
  text,
  waitFor,
} from './testing/kit.js';
import { createTextareaAdapter } from './textarea.js';

const pl = authoringFor('pl');
const en = authoringFor('en');

const START = `<astl-doc lang="pl">
  <astl-page id="p1" label="Zwierzęta">
    <p>Lis to .</p>
    <p>Kot to <astl-gap id="g2" answer=""></astl-gap>.</p>
  </astl-page>
</astl-doc>`;

const CHOICE = `<astl-doc lang="pl">
  <astl-choice id="q1">
    <astl-prompt>Kto pływa?</astl-prompt>
    <astl-option id="a" correct>Wydra</astl-option>
    <astl-option id="b">Kret</astl-option>
  </astl-choice>
</astl-doc>`;

const TRUE_FALSE = `<astl-doc lang="pl">
  <astl-true-false id="tf1">
    <astl-prompt>Prawda czy fałsz?</astl-prompt>
    <astl-statement id="s1" answer="true">Ziemia krąży wokół Słońca.</astl-statement>
    <astl-statement id="s2">Księżyc jest planetą.</astl-statement>
  </astl-true-false>
</astl-doc>`;

const WORD_SEARCH = `<astl-doc lang="pl">
  <astl-word-search id="ws1" right down>
    <astl-search-word id="w1">kot</astl-search-word>
    <astl-search-word id="w2">Szczeka</astl-search-word>
  </astl-word-search>
</astl-doc>`;

const CATEGORISE = `<astl-doc lang="pl">
  <astl-categorise id="c1">
    <astl-category id="ptaki">Ptaki</astl-category>
    <astl-category id="ryby">Ryby</astl-category>
    <astl-card id="a" category="ptaki">Wróbel</astl-card>
    <astl-card id="b">Pstrąg</astl-card>
  </astl-categorise>
</astl-doc>`;

afterEach(() => {
  document.body.replaceChildren();
});

const caretAt = async (kit: Kit, needle: string, delta = 0) => {
  const at = kit.textarea.value.indexOf(needle) + delta;
  kit.textarea.focus();
  kit.textarea.setSelectionRange(at, at);
  kit.textarea.dispatchEvent(new Event('select'));
  await settle(kit);
};

const control = (kit: Kit, name: string) =>
  root(kit.inspector).querySelector<HTMLInputElement & HTMLSelectElement>(`[data-name="${name}"]`);
const issueItems = (kit: Kit) => [...root(kit.issues).querySelectorAll<HTMLElement>('.issue')];
const summary = (kit: Kit) => text(root(kit.issues).querySelector('.summary'));
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('defineAuthoringElements', () => {
  it('defines nothing on import, then every kit element, idempotently', () => {
    expect(customElements.get('astl-inspector')).toBeUndefined();
    defineAuthoringElements();
    defineAuthoringElements();
    for (const tag of [
      'astl-insert-menu',
      'astl-inspector',
      'astl-issues',
      'astl-preview',
      'astl-picture-dialog',
      'astl-picture-field',
    ]) {
      expect(customElements.get(tag), tag).toBeDefined();
    }
    expect(customElements.get('astl-inspector')).toBe(AstlInspector);
  });

  it('refuses a tag defined by another class', () => {
    const registry = {
      get: (tag: string) => (tag === 'astl-issues' ? class extends HTMLElement {} : undefined),
      define: () => undefined,
    } as unknown as CustomElementRegistry;
    expect(() => defineAuthoringElements(registry)).toThrow(/<astl-issues> is already defined/);
  });
});

describe('subscriptions', () => {
  function countingAdapter(): EditorAdapter & { readonly listeners: () => number } {
    const changes = new Set<() => void>();
    const selections = new Set<(s: EditorSelection | null) => void>();
    return {
      listeners: () => changes.size + selections.size,
      getSource: () => START,
      setSource: () => undefined,
      insert: () => undefined,
      getElement: () => null,
      replaceElement: () => undefined,
      getSelection: () => null,
      select: () => undefined,
      onChange: (l) => {
        changes.add(l);
        return () => changes.delete(l);
      },
      onSelectionChange: (l) => {
        selections.add(l);
        return () => selections.delete(l);
      },
    };
  }

  it.each(['astl-insert-menu', 'astl-inspector', 'astl-issues', 'astl-preview'])(
    '<%s> listens while connected and switches adapters cleanly',
    async (tag) => {
      defineAuthoringElements();
      const [first, second] = [countingAdapter(), countingAdapter()];
      const el = Object.assign(document.createElement(tag), {
        authoring: pl,
        adapter: first,
      }) as unknown as HTMLElement & {
        adapter: EditorAdapter;
        updateComplete: Promise<unknown>;
      };
      document.body.append(el);
      await el.updateComplete;
      expect(first.listeners()).toBe(2);
      el.adapter = second;
      await el.updateComplete;
      expect([first.listeners(), second.listeners()]).toEqual([0, 2]);
      el.remove();
      expect(second.listeners()).toBe(0);
      document.body.append(el);
      expect(second.listeners()).toBe(2);
    },
  );
});

describe('<astl-insert-menu>', () => {
  it("draws its glyphs' rings as paths: the menus fill a <circle>, which only a dot may be", () => {
    for (const [name, glyph] of [...Object.entries(GLYPHS), ...TYPE_GLYPHS]) {
      for (const [, r] of glyph.strings.join('').matchAll(/<circle[^>]*\sr="([\d.]+)"/g))
        expect(Number(r), name).toBeLessThanOrEqual(1.5);
    }
  });

  it('shows one button per descriptor with its label and description', async () => {
    const kit = await mountKit(START, { authoring: pl });
    const buttons = [
      ...root(kit.menu).querySelectorAll<HTMLButtonElement>('[aria-labelledby="group-components"] button'),
    ];
    expect(text(root(kit.menu).querySelector('h2'))).toBe('Wstaw');
    // Named groups: components, the built-ins' named starters, then content.
    expect([...root(kit.menu).querySelectorAll('[role="group"] > h3')].map(text)).toEqual([
      'Elementy',
      'Ćwiczenia',
      'Treść',
    ]);
    // One button per built-in, in list order, each labelled from its own catalog; the first two checked by name.
    expect(buttons.map((b) => b.dataset.tag)).toEqual(pl.descriptors.map((d) => d.manifest.tag));
    expect(buttons.map((b) => text(b.querySelector('.label')))).toEqual(
      pl.descriptors.map((d) => pl.t(d.manifest.messages, d.label)),
    );
    expect(buttons.slice(0, 2).map((b) => text(b.querySelector('.label')))).toEqual([
      'Luka',
      'Pytanie zamknięte',
    ]);
    // Named by both, as the shared message `label.text` joins them.
    expect(buttons[0]?.ariaLabel).toBe('Luka: Uczeń wpisuje słowo, liczbę, ułamek albo wzór.');
    expect(text(buttons[0]?.querySelector('.description'))).toBe(
      'Uczeń wpisuje słowo, liczbę, ułamek albo wzór.',
    );
    expect(buttons[1]?.querySelector('[part~="icon"]')?.getAttribute('data-icon')).toBe('list-checks');
    const english = await mountKit(START, { authoring: en });
    expect([...root(english.menu).querySelectorAll('.label')].map(text).slice(0, 2)).toEqual([
      'Gap',
      'Closed question',
    ]);
    expectTargets(root(kit.menu), 'menu');
    await expectNoSeriousViolations(kit.menu);
  });

  it('inserts a fresh element at the cursor on click', async () => {
    const kit = await mountKit(START, { authoring: pl });
    await caretAt(kit, 'Lis to ', 7);
    await userEvent.click(root(kit.menu).querySelector('[data-tag="astl-gap"]') as HTMLElement);
    expect(kit.textarea.value).toContain('<p>Lis to <astl-gap id="gap-1" answer=""></astl-gap>.</p>');
    await caretAt(kit, '</astl-page>');
    await userEvent.click(root(kit.menu).querySelector('[data-tag="astl-choice"]') as HTMLElement);
    expect(kit.textarea.value).toContain(
      '<astl-choice id="choice-1"><astl-prompt>Wpisz pytanie</astl-prompt>',
    );
  });

  it('lists named starters under Exercises and inserts the one pressed, en and pl', async () => {
    for (const [authoring, titles, label] of [
      [pl, ['Elementy', 'Ćwiczenia', 'Treść'], 'Napisz odpowiedź'],
      [en, ['Components', 'Exercises', 'Content'], 'Write your answer'],
    ] as const) {
      const kit = await mountKit(START, { authoring });
      const groups = [...root(kit.menu).querySelectorAll<HTMLElement>('[role="group"]')];
      expect(groups.map((g) => text(g.querySelector('h3')))).toEqual(titles);
      for (const group of groups) {
        expect(root(kit.menu).getElementById(group.getAttribute('aria-labelledby') ?? '')).toBe(
          group.querySelector('h3'),
        );
      }
      const exercise = root(kit.menu).querySelector<HTMLButtonElement>('[data-template="write-your-answer"]');
      expect(text(exercise?.querySelector('.label'))).toBe(label);
      await caretAt(kit, '</astl-page>');
      exercise?.click();
      expect(kit.textarea.value).toContain(
        '<astl-long-answer id="answer-1" rows="6" minlength="100" maxlength="800"',
      );
      expectTargets(root(kit.menu), 'menu');
      await expectNoSeriousViolations(kit.menu);
      document.body.replaceChildren();
    }
  });

  it('inserts the Word search starter from Exercises: a heading, an instruction and three words that compile', async () => {
    const kit = await mountKit(
      '<astl-doc lang="pl"><astl-page id="p1"><p>Zwierzęta</p></astl-page></astl-doc>',
      {
        authoring: pl,
      },
    );
    await caretAt(kit, '</astl-page>');
    const starter = root(kit.menu).querySelector<HTMLButtonElement>(
      '[data-tag="astl-word-search"][data-template="word-search"]',
    ) as HTMLButtonElement;
    expect(text(starter.querySelector('.label'))).toBe('Wykreślanka');
    expect(text(starter.querySelector('.description'))).toBe('Trzy zwierzęta do znalezienia w siatce liter');
    starter.click();
    expect(kit.textarea.value).toContain(
      '<h3>Ukryte zwierzęta</h3><p>W literach ukryły się trzy zwierzęta. Znajdź je wszystkie.</p>' +
        '<astl-word-search id="word-search-1" right down down-right><astl-search-word id="w1">KOŃ</astl-search-word>' +
        '<astl-search-word id="w2">KOZA</astl-search-word><astl-search-word id="w3">KACZKA</astl-search-word></astl-word-search>',
    );
    await kit.preview.refresh();
    expect(kit.preview.state).toBe('ready');
  });

  it('inserts a picture from Content: the dialog asks for an address (no upload), alt text or decorative, and a caption', async () => {
    const kit = await mountKit(START, { authoring: en });
    await caretAt(kit, '</astl-page>');
    (root(kit.menu).querySelector('[data-content="picture"]') as HTMLButtonElement).click();
    const dialog = root(kit.menu).querySelector('astl-picture-dialog') as HTMLElement & {
      updateComplete: Promise<unknown>;
    };
    await dialog.updateComplete;
    const native = root(dialog).querySelector('dialog') as HTMLDialogElement;
    expect(native.open).toBe(true);
    expect(text(root(dialog).querySelector('.note'))).toBe(en.t(EDITOR_NAMESPACE, 'picture.urlOnly'));
    expect(root(dialog).querySelector('input[type="file"]')).toBeNull();
    const [address, alt, caption] = [
      ...root(dialog).querySelectorAll<HTMLInputElement>('input:not([type="checkbox"])'),
    ];
    const submit = root(dialog).querySelector('button[type="submit"]') as HTMLButtonElement;
    submit.click();
    await dialog.updateComplete;
    expect(text(root(dialog).querySelector('[role="alert"]'))).toBe(
      en.t(EDITOR_NAMESPACE, 'picture.srcMissing'),
    );
    for (const [input, value] of [
      [address, 'javascript:alert(1)'],
      [alt, 'A <b>mole</b> "here"'],
    ] as const) {
      (input as HTMLInputElement).value = value;
      input?.dispatchEvent(new Event('input'));
    }
    submit.click();
    await dialog.updateComplete;
    expect(text(root(dialog).querySelector('[role="alert"]'))).toBe(
      en.t(EDITOR_NAMESPACE, 'picture.srcBlocked'),
    );
    (address as HTMLInputElement).value = 'https://assets.example.org/mole.png';
    address?.dispatchEvent(new Event('input'));
    (caption as HTMLInputElement).value = 'A <mole>';
    caption?.dispatchEvent(new Event('input'));
    expectTargets(root(dialog), 'picture dialog');
    await expectNoSeriousViolations(dialog);
    submit.click();
    expect(native.open).toBe(false);
    await waitFor(() => kit.textarea.value.includes('<figure>'));
    expect(kit.textarea.value).toContain(
      '<figure><img src="https://assets.example.org/mole.png" alt="A &lt;b&gt;mole&lt;/b&gt; &quot;here&quot;"><figcaption>A &lt;mole&gt;</figcaption></figure>',
    );
  });

  it('breaks the page at the caret from Content, Page break, keeping the focus; only for an editor that can', async () => {
    for (const [authoring, label, description] of [
      [pl, 'Podział strony', 'Podziel ćwiczenie na kroki od miejsca kursora'],
      [en, 'Page break', 'Split the exercise into steps at the cursor'],
    ] as const) {
      const kit = await mountKit(START, { authoring });
      const button = root(kit.menu).querySelector<HTMLButtonElement>('[data-content="page-break"]');
      if (button === null) throw new Error('no Page break');
      expect(button.closest('[role="group"]')?.getAttribute('aria-labelledby')).toBe('group-content');
      expect(text(button.querySelector('.label'))).toBe(label);
      expect(text(button.querySelector('.description'))).toBe(description);
      expect(button.querySelector('[part~="icon"]')?.getAttribute('data-icon')).toBe('files');
      await caretAt(kit, '<p>Kot to');
      await userEvent.click(button);
      expect(kit.textarea.value).toBe(
        START.replace('\n    <p>Kot to', '\n    </astl-page><astl-page id="page-1"><p>Kot to'),
      );
      expect(kit.textarea.selectionStart).toBe(kit.textarea.value.indexOf('<p>Kot to'));
      expect(deepActiveElement()).toBe(button);
      expectTargets(root(kit.menu), 'menu');
      await expectNoSeriousViolations(kit.menu);
      // An editor without splitPage: no such button.
      const { splitPage: _, ...adapter } = kit.adapter;
      kit.menu.adapter = adapter;
      await settle(kit);
      expect(root(kit.menu).querySelector('[data-content="page-break"]')).toBeNull();
      document.body.replaceChildren();
    }
  });

  it('adds a reference sheet from Content, its title next, the focus kept; only for an editor that can', async () => {
    for (const [authoring, label, description] of [
      [pl, 'Materiał', 'Strona, którą uczeń ma cały czas pod ręką: zasady, wzory, tabela'],
      [en, 'Reference sheet', 'A sheet students can open at any time: rules, formulas, a table'],
    ] as const) {
      const kit = await mountKit(START, { authoring });
      const button = root(kit.menu).querySelector<HTMLButtonElement>('[data-content="reference"]');
      if (button === null) throw new Error('no Reference sheet');
      expect(button.closest('[role="group"]')?.getAttribute('aria-labelledby')).toBe('group-content');
      expect(text(button.querySelector('.label'))).toBe(label);
      expect(text(button.querySelector('.description'))).toBe(description);
      expect(button.querySelector('[part~="icon"]')?.getAttribute('data-icon')).toBe('reference');
      expect(button.querySelector('[part~="icon"] circle')).toBeNull();
      await caretAt(kit, 'Lis to');
      await userEvent.click(button);
      expect(kit.textarea.value).toBe(
        START.replace(
          '</astl-doc>',
          '<astl-reference id="reference-1" label=""><p></p></astl-reference></astl-doc>',
        ),
      );
      expect(kit.textarea.value.slice(0, kit.textarea.selectionStart).endsWith(' label="')).toBe(true);
      expect(deepActiveElement()).toBe(button);
      expectTargets(root(kit.menu), 'menu');
      await expectNoSeriousViolations(kit.menu);
      const { addReference: _, ...adapter } = kit.adapter;
      kit.menu.adapter = adapter;
      await settle(kit);
      expect(root(kit.menu).querySelector('[data-content="reference"]')).toBeNull();
      expect(kit.menu.insertReference()).toBeNull();
      document.body.replaceChildren();
    }
  });

  it('offers, with the cursor in a reference sheet, only what may stand there, and says so; the next sheet goes after it', async () => {
    const kit = await mountKit(
      START.replace(
        '</astl-doc>',
        '<astl-reference id="a" label="A"><p>x</p></astl-reference><astl-reference id="b" label="B"><p>y</p></astl-reference></astl-doc>',
      ),
      { authoring: pl },
    );
    // An editor that knows its cursor.
    let place: EditorBlockPlace | null = null;
    let moved = () => {};
    const go = async (next: EditorBlockPlace | null) => {
      place = next;
      moved();
      await settle(kit);
    };
    kit.menu.adapter = {
      ...kit.adapter,
      style: {} as EditorStyles,
      getCursor: () => place,
      onCursorChange: (listener) => {
        moved = listener;
        return () => {};
      },
    };
    await settle(kit);
    const offered = () =>
      [...root(kit.menu).querySelectorAll<HTMLElement>('button.insert')].map(
        (b) => `${b.dataset.tag ?? ''}${b.dataset.template ?? ''}${b.dataset.content ?? ''}`,
      );
    const note = () => root(kit.menu).querySelector('[part="reference-note"]');
    const all = offered();
    expect(note()).toBeNull();
    await go({ page: 'a', index: 0, reference: true });
    const refused = pl.descriptors.filter((d) => !fitsReference(d.manifest)).map((d) => d.manifest.tag);
    expect(refused).toEqual(expect.arrayContaining(['astl-gap', 'astl-choice', 'astl-word-bank']));
    const inSheet = offered();
    expect(inSheet.filter((one) => refused.some((tag) => one.startsWith(tag)))).toEqual([]);
    expect(all.filter((one) => !inSheet.includes(one) && !one.startsWith('astl-'))).toEqual([
      'hint',
      'explanation',
      'feedback',
      'check',
      'page-break',
      'task',
    ]);
    expect(inSheet).toEqual(all.filter((one) => inSheet.includes(one)));
    expect(text(note())).toBe('W materiale: to, co uczeń czyta, bez pytań i pomocy do nich.');
    await expectNoSeriousViolations(kit.menu);
    kit.menu.insertReference();
    expect(kit.adapter.getSource()).toContain(
      '</astl-reference><astl-reference id="reference-1" label=""><p></p></astl-reference><astl-reference id="b"',
    );
    await go({ page: 'p1', index: 0 });
    expect(offered()).toEqual(all);
    expect(note()).toBeNull();
  });

  it('inserts nothing when the picture dialog is cancelled, by its button or Escape', async () => {
    const kit = await mountKit(START, { authoring: pl });
    const before = kit.textarea.value;
    const dialog = root(kit.menu).querySelector('astl-picture-dialog') as HTMLElement & {
      updateComplete: Promise<unknown>;
    };
    const native = () => root(dialog).querySelector('dialog') as HTMLDialogElement;
    for (const close of ['button', 'Escape'] as const) {
      const pressed = kit.menu.insertPicture();
      await waitFor(() => native().open);
      if (close === 'button') {
        const cancel = root(dialog).querySelector('.actions button[type="button"]') as HTMLButtonElement;
        expect(text(cancel)).toBe('Anuluj');
        cancel.click();
      } else {
        await userEvent.keyboard('{Escape}');
      }
      expect(await pressed, close).toBeNull();
      expect(native().open, close).toBe(false);
    }
    expect(kit.textarea.value).toBe(before);
  });

  it('aborts and drops an upload when its dialog is cancelled, though the upload ends later', async () => {
    const finishes: ((src: string) => void)[] = [];
    const signals: AbortSignal[] = [];
    const authoring = starters('pl', {
      uploadAsset: (_file, { signal }) => {
        signals.push(signal);
        return new Promise((resolve) => finishes.push((src) => resolve({ src })));
      },
    });
    const kit = await mountKit(START, { authoring });
    const dialog = root(kit.menu).querySelector('astl-picture-dialog') as AstlPictureDialog;
    const cancel = () =>
      (root(dialog).querySelector('.actions button[type="button"]') as HTMLButtonElement).click();
    const first = dialog.ask({ file: new File(['x'], 'a.png', { type: 'image/png' }) });
    await waitFor(() => finishes.length === 1);
    expect(text(root(dialog).querySelector('.upload [role="status"]'))).toBe(
      pl.t(EDITOR_NAMESPACE, 'picture.uploading'),
    );
    expect(signals[0]?.aborted).toBe(false);
    cancel();
    expect(await first).toBeNull();
    expect(signals[0]?.aborted).toBe(true);
    const second = dialog.ask();
    await waitFor(() => root(dialog).querySelector('dialog')?.open);
    finishes[0]?.('https://cdn.example.org/old.png');
    await delay(50);
    await dialog.updateComplete;
    expect((root(dialog).querySelector('input[type="url"]') as HTMLInputElement).value).toBe('');
    expect(text(root(dialog).querySelector('.upload [role="status"]'))).toBe('');
    expect((root(dialog).querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBe(false);
    cancel();
    expect(await second).toBeNull();
  });

  it('uploads the file picked in the picture dialog with the host hook, and refuses a result the URL policy blocks', async () => {
    const files: string[] = [];
    let next = 'https://cdn.example.org/u/1.png';
    const authoring = starters('pl', {
      uploadAsset: async (file) => {
        files.push(file.name);
        return { src: next, width: 640, height: 480 };
      },
    });
    const kit = await mountKit(START, { authoring });
    await caretAt(kit, '</astl-page>');
    const dialog = root(kit.menu).querySelector('astl-picture-dialog') as HTMLElement & {
      updateComplete: Promise<unknown>;
    };
    const pressed = kit.menu.insertPicture();
    await waitFor(() => root(dialog).querySelector('dialog')?.open);
    expect(root(dialog).querySelector('.note')?.textContent).not.toBe(
      pl.t(EDITOR_NAMESPACE, 'picture.urlOnly'),
    );
    const file = root(dialog).querySelector('input[type="file"]') as HTMLInputElement;
    const pick = (name: string) => {
      const transfer = new DataTransfer();
      transfer.items.add(
        new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], name, { type: 'image/svg+xml' }),
      );
      file.files = transfer.files;
      file.dispatchEvent(new Event('change'));
    };
    next = 'javascript:alert(1)';
    pick('<img src=x onerror=alert(1)>.svg');
    await waitFor(() => text(root(dialog).querySelector('[role="alert"]')) !== '');
    expect(text(root(dialog).querySelector('[role="alert"]'))).toBe(
      pl.t(EDITOR_NAMESPACE, 'picture.uploadBlocked'),
    );
    // The file name is never written anywhere.
    expect(root(dialog).innerHTML).not.toContain('onerror');
    const [address] = [...root(dialog).querySelectorAll<HTMLInputElement>('input[type="url"]')];
    expect(address?.value).toBe('');
    next = 'https://cdn.example.org/u/1.png';
    pick('kret.png');
    await waitFor(() => address?.value === next);
    expect(text(root(dialog).querySelector('[role="status"]'))).toBe(
      pl.t(EDITOR_NAMESPACE, 'picture.uploaded'),
    );
    expect(files).toEqual(['<img src=x onerror=alert(1)>.svg', 'kret.png']);
    const alt = root(dialog).querySelector('input[type="text"]') as HTMLInputElement;
    alt.value = 'Kret';
    alt.dispatchEvent(new Event('input'));
    (root(dialog).querySelector('button[type="submit"]') as HTMLButtonElement).click();
    expect(await pressed).toBe(
      '<img src="https://cdn.example.org/u/1.png" alt="Kret" width="640" height="480">',
    );
    expect(kit.textarea.value).toContain(
      '<img src="https://cdn.example.org/u/1.png" alt="Kret" width="640" height="480">',
    );
  });

  it('previews the address once typing pauses, not at each keystroke, and sends no referrer', async () => {
    const kit = await mountKit(START, { authoring: en });
    const dialog = root(kit.menu).querySelector('astl-picture-dialog') as AstlPictureDialog;
    const asked = dialog.ask();
    await waitFor(() => root(dialog).querySelector('dialog')?.open);
    const address = root(dialog).querySelector('input[type="url"]') as HTMLInputElement;
    const started = Date.now();
    for (const typed of ['https://assets.example.org/m', 'https://assets.example.org/mole.png']) {
      address.value = typed;
      address.dispatchEvent(new Event('input'));
      await dialog.updateComplete;
      expect(root(dialog).querySelector('img.preview')).toBeNull();
    }
    const preview = await waitFor(() => root(dialog).querySelector<HTMLImageElement>('img.preview'));
    expect(Date.now() - started).toBeGreaterThanOrEqual(PREVIEW_DELAY_MS - 50);
    expect([preview.getAttribute('src'), preview.referrerPolicy]).toEqual([
      'https://assets.example.org/mole.png',
      'no-referrer',
    ]);
    (root(dialog).querySelector('.actions button[type="button"]') as HTMLButtonElement).click();
    expect(await asked).toBeNull();
  });

  it('writes a decorative picture with an empty alt, and needs the alt text otherwise', async () => {
    const kit = await mountKit(START, { authoring: pl });
    await caretAt(kit, '</astl-page>');
    const dialog = root(kit.menu).querySelector('astl-picture-dialog') as HTMLElement & {
      updateComplete: Promise<unknown>;
    };
    const pressed = kit.menu.insertPicture();
    await waitFor(() => root(dialog).querySelector('dialog')?.open);
    const address = root(dialog).querySelector('input[type="url"]') as HTMLInputElement;
    address.value = 'https://assets.example.org/border.svg';
    address.dispatchEvent(new Event('input'));
    const submit = root(dialog).querySelector('button[type="submit"]') as HTMLButtonElement;
    submit.click();
    await dialog.updateComplete;
    expect(text(root(dialog).querySelector('[role="alert"]'))).toBe(
      pl.t(EDITOR_NAMESPACE, 'picture.altMissing'),
    );
    const decorative = root(dialog).querySelector('input[type="checkbox"]') as HTMLInputElement;
    await userEvent.click(decorative);
    await dialog.updateComplete;
    expect((root(dialog).querySelector('input[type="text"]') as HTMLInputElement).disabled).toBe(true);
    submit.click();
    expect(await pressed).toBe('<img src="https://assets.example.org/border.svg" alt="">');
  });

  it('is disabled without an adapter', async () => {
    defineAuthoringElements();
    const menu = Object.assign(document.createElement('astl-insert-menu'), { authoring: pl });
    document.body.append(menu);
    await (menu as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    expect([...root(menu).querySelectorAll('button')].every((b) => b.disabled)).toBe(true);
  });

  /** The menu's and the preview's buttons once the kit has no editor to drive. */
  async function disabledButtons(kit: Kit): Promise<HTMLButtonElement[]> {
    kit.menu.adapter = null;
    kit.preview.adapter = null;
    await settle(kit);
    const buttons = [
      ...root(kit.menu).querySelectorAll('button'),
      ...root(kit.preview).querySelectorAll('button'),
    ];
    expect(buttons.length).toBeGreaterThan(1);
    expect(buttons.every((b) => b.disabled)).toBe(true);
    return buttons;
  }

  it('shows disabled buttons without colour alone in every theme: a dashed border and no fill', async () => {
    for (const theme of ['light', 'dark', 'hc'] as const) {
      const kit = await mountKit(START, { authoring: pl, theme });
      const enabled = root(kit.menu).querySelector('button') as HTMLButtonElement;
      expect(getComputedStyle(enabled).borderInlineStartStyle, theme).toBe('solid');
      for (const button of await disabledButtons(kit)) {
        const style = getComputedStyle(button);
        expect([style.borderInlineStartStyle, style.backgroundColor], `${theme} ${text(button)}`).toEqual([
          'dashed',
          'rgba(0, 0, 0, 0)',
        ]);
      }
      document.body.replaceChildren();
    }
  });

  it('draws disabled buttons in GrayText under forced colours, still dashed', async () => {
    const kit = await mountKit(START, { authoring: pl });
    const enabled = getComputedStyle(root(kit.menu).querySelector('button') as HTMLButtonElement).color;
    const buttons = await disabledButtons(kit);
    const probe = document.body.appendChild(document.createElement('span'));
    probe.style.color = 'GrayText';
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    try {
      expect(matchMedia('(forced-colors: active)').matches).toBe(true);
      const gray = getComputedStyle(probe).color;
      for (const button of buttons) {
        const style = getComputedStyle(button);
        expect(
          [style.color, style.borderInlineStartColor, style.borderInlineStartStyle],
          text(button),
        ).toEqual([gray, gray, 'dashed']);
      }
      expect(gray).not.toBe(enabled);
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    }
  });
});

describe('<astl-inspector>', () => {
  it('explains what to do when the cursor is not in an exercise element', async () => {
    const kit = await mountKit(START, { authoring: pl });
    await caretAt(kit, 'Lis to');
    expect(text(root(kit.inspector).querySelector('h2'))).toBe('Właściwości');
    expect(text(root(kit.inspector).querySelector('.note'))).toBe(
      'Umieść kursor w elemencie ćwiczenia, aby edytować jego odpowiedzi i ustawienia.',
    );
    await expectNoSeriousViolations(kit.inspector);
  });

  it('edits a gap: answer as you type, selects, numbers on commit, alternatives', async () => {
    const kit = await mountKit(START, { authoring: pl });
    await caretAt(kit, '<astl-gap id="g2"');
    expect(text(root(kit.inspector).querySelector('h2'))).toBe('Luka');
    expect(root(kit.inspector).querySelector('h2')?.getAttribute('data-id')).toBe('g2');
    const answer = control(kit, 'answer') as HTMLInputElement;
    expect(root(kit.inspector).querySelector(`label[for="${answer.id}"]`)?.textContent).toBe('Odpowiedź');
    await userEvent.click(answer);
    await userEvent.keyboard('kot');
    expect(kit.adapter.getElement('g2')).toBe('<astl-gap id="g2" answer="kot"></astl-gap>');
    await settle(kit);
    expect(text(root(kit.inspector).querySelector('h2'))).toBe('Luka');
    expect(root(kit.inspector).querySelector('h2')?.getAttribute('data-id')).toBe('g2');
    expect(deepActiveElement()).toBe(answer);

    const caseSelect = control(kit, 'case') as HTMLSelectElement;
    expect([...caseSelect.options].map((o) => o.text)).toEqual(['Nie mają znaczenia', 'Muszą się zgadzać']);
    await userEvent.selectOptions(caseSelect, 'sensitive');
    expect(kit.adapter.getElement('g2')).toBe('<astl-gap id="g2" answer="kot" case="sensitive"></astl-gap>');

    const points = control(kit, 'points') as HTMLInputElement;
    expect(points.value).toBe('1');
    points.focus();
    points.select();
    await userEvent.keyboard('2');
    expect(kit.adapter.getElement('g2')).not.toContain('points');
    await userEvent.keyboard('{Tab}');
    expect(kit.adapter.getElement('g2')).toContain(' points="2"');

    const add = root(kit.inspector).querySelector<HTMLButtonElement>('[data-add]') as HTMLButtonElement;
    await userEvent.click(add);
    await settle(kit);
    const alt = root(kit.inspector).querySelector<HTMLInputElement>('[data-item="0"]');
    expect(deepActiveElement()).toBe(alt);
    expect(alt?.getAttribute('aria-label')).toBe('Akceptuj też 1');
    await userEvent.keyboard('kotek');
    expect(kit.adapter.getElement('g2')).toContain('<astl-alt>kotek</astl-alt></astl-gap>');
    await userEvent.click(root(kit.inspector).querySelector('.item button') as HTMLElement);
    await settle(kit);
    expect(kit.adapter.getElement('g2')).not.toContain('astl-alt');
    expect(deepActiveElement()).toBe(root(kit.inspector).querySelector('[data-add]'));

    expectTargets(root(kit.inspector), 'gap inspector', { buttons: 24 });
    expectNoOverflow(kit);
    await expectNoSeriousViolations(kit.inspector);
  });

  it('edits a choice: correct options by their text, booleans, scoring', async () => {
    const kit = await mountKit(CHOICE, { authoring: pl });
    await caretAt(kit, 'Wydra');
    expect(text(root(kit.inspector).querySelector('h2'))).toBe('Pytanie zamknięte');
    expect(root(kit.inspector).querySelector('h2')?.getAttribute('data-id')).toBe('q1');
    const flags = [
      ...root(kit.inspector).querySelectorAll<HTMLInputElement>('fieldset[data-tag="astl-option"] input'),
    ];
    expect(flags.map((f) => [text(f.closest('label')), f.checked])).toEqual([
      ['Wydra', true],
      ['Kret', false],
    ]);
    await userEvent.click(flags[1] as HTMLInputElement);
    expect(kit.adapter.getElement('q1')).toContain('<astl-option id="b" correct>Kret</astl-option>');
    await userEvent.click(control(kit, 'multiple') as HTMLInputElement);
    expect(kit.adapter.getElement('q1')).toMatch(/^<astl-choice id="q1" multiple>/);
    await userEvent.selectOptions(control(kit, 'scoring') as HTMLSelectElement, 'per-option');
    expect(kit.adapter.getElement('q1')).toMatch(/^<astl-choice id="q1" multiple scoring="per-option">/);
    await settle(kit);
    expect((control(kit, 'scoring') as HTMLSelectElement).value).toBe('per-option');
    expectTargets(root(kit.inspector), 'choice inspector', { buttons: 24 });
    await expectNoSeriousViolations(kit.inspector);
  });

  it("draws each select's chevron itself: inset from the inline end, room before it, mirrored right to left", async () => {
    const kit = await mountKit(CHOICE, { authoring: pl });
    await caretAt(kit, 'Wydra');
    const selects = [...root(kit.inspector).querySelectorAll('select')];
    expect(selects.length).toBeGreaterThanOrEqual(2);
    // The kit's languages are left to right: a select of its own direction stands for right-to-left text.
    for (const dir of ['ltr', 'rtl']) {
      for (const select of selects) {
        select.dir = dir;
        const chevron = selectChevron(select);
        expect(chevron?.end, `${select.dataset.name} ${dir}`).toBeGreaterThanOrEqual(12);
        expect(chevron?.room, `${select.dataset.name} ${dir}`).toBeGreaterThanOrEqual(4);
        expect(chevron?.centred, `${select.dataset.name} ${dir}`).toBe(true);
      }
    }
  });

  it("lets a host theme the select's chevron with custom properties, the end padding following", async () => {
    const kit = await mountKit(CHOICE, { authoring: pl });
    await caretAt(kit, 'Wydra');
    const select = root(kit.inspector).querySelector('select') as HTMLSelectElement;
    const before = selectChevron(select);
    const style = kit.inspector.style;
    style.setProperty('--astl-select-arrow-inset', '1.5rem');
    style.setProperty('--astl-select-arrow-size', '0.5rem');
    style.setProperty('--astl-select-arrow-stroke', '3px');
    style.setProperty('--astl-select-arrow-color', 'rgb(200, 0, 0)');
    const after = selectChevron(select);
    expect(after?.end).toBeCloseTo((before?.end ?? 0) + 12, 0);
    expect(after?.width).toBe(16);
    // The text still keeps its room before the bigger chevron.
    expect(after?.room).toBeCloseTo(before?.room ?? 0, 0);
    expect(getComputedStyle(select).backgroundImage).toContain('rgb(200, 0, 0)');
  });

  it('heads the form with the type icon, its name and the id in a chip, under the part header', async () => {
    const kit = await mountKit(CHOICE, { authoring: pl });
    await caretAt(kit, 'Wydra');
    const head = root(kit.inspector).querySelector('[part~="header"]') as HTMLElement;
    expect(head.getAttribute('part')).toBe('head header');
    expect(head.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(text(head.querySelector('h2'))).toBe('Pytanie zamknięte');
    // The id is a chip beside the heading, not in it; a document without the id (the settings) has no head.
    expect(text(head.querySelector('[part="id"]'))).toBe('q1');
    expect(head.querySelector('h2')?.contains(head.querySelector('[part="id"]'))).toBe(false);
    expect(getComputedStyle(head.querySelector('[part="id"]') as Element).fontFamily).toContain('mono');
    // Every field and its label are parts for a host.
    const fields = root(kit.inspector).querySelectorAll('[part="field"]');
    expect(fields.length).toBeGreaterThan(3);
    expect(root(kit.inspector).querySelectorAll('[part="label"]').length).toBeGreaterThanOrEqual(
      fields.length,
    );
  });

  it("lists the element's own issues under the head, the sentences its frame shows: an icon, the word, the sentence", async () => {
    const kit = await mountKit(START, { authoring: pl });
    await caretAt(kit, '<astl-gap id="g2"');
    const source = kit.adapter.getSource();
    const own = pl.validate(source).issues.filter((issue) => issue.at.element === 'g2');
    expect(own.length).toBeGreaterThan(0);
    const banners = [...root(kit.inspector).querySelectorAll<HTMLElement>('[part="issue"]')];
    expect(banners.map((b) => b.dataset.code)).toEqual(own.map((issue) => issue.code));
    for (const [i, banner] of banners.entries()) {
      const issue = own[i] as (typeof own)[number];
      expect(banner.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
      expect(text(banner)).toBe(
        `${pl.t(EDITOR_NAMESPACE, `severity.${issue.severity}`)}: ${pl.describe(issue, source, { page: false })}`,
      );
      expect(banner.dataset.severity).toBe(issue.severity);
    }
    // Under the head, above the fields; each severity has its own background (never colour alone: the icon differs).
    const root_ = root(kit.inspector);
    const order = [...root_.querySelectorAll('.head, .issues, .fields')].map((el) => el.className);
    expect(order).toEqual(['head', 'issues', 'fields']);
    // A valid element has none.
    await userEvent.click(control(kit, 'answer') as HTMLElement);
    await userEvent.keyboard('kot');
    await settle(kit);
    expect(root(kit.inspector).querySelectorAll('[part="issue"]')).toHaveLength(
      pl.validate(kit.adapter.getSource()).issues.filter((issue) => issue.at.element === 'g2').length,
    );
    const kit2 = await mountKit(CHOICE, { authoring: pl });
    await caretAt(kit2, 'Wydra');
    expect(root(kit2.inspector).querySelectorAll('[part="issue"]')).toHaveLength(0);
  });

  it('sets its columns from --astl-inspector-columns: short fields side by side, the rest across the row', async () => {
    const kit = await mountKit(CHOICE, { authoring: pl });
    await caretAt(kit, 'Wydra');
    kit.inspector.style.inlineSize = '32rem';
    const area = () => root(kit.inspector).querySelector('.fields') as HTMLElement;
    const rect = (name: string) => (control(kit, name) as HTMLElement).getBoundingClientRect();
    const group = () =>
      (
        root(kit.inspector).querySelector('fieldset[data-tag="astl-option"]') as HTMLElement
      ).getBoundingClientRect();
    // One column by default: every field under the one before.
    expect(getComputedStyle(area()).gridTemplateColumns.split(' ')).toHaveLength(1);
    expect(rect('points').top).toBeGreaterThan(rect('scoring').bottom - 1);
    kit.inspector.style.setProperty('--astl-inspector-columns', '2');
    await settle(kit);
    expect(getComputedStyle(area()).gridTemplateColumns.split(' ')).toHaveLength(2);
    // The select and the number share a row, one column each; the checkbox group spans it.
    expect(Math.abs(rect('points').top - rect('scoring').top)).toBeLessThanOrEqual(2);
    expect(rect('points').left).toBeGreaterThan(rect('scoring').right - 1);
    expect(group().width).toBeGreaterThan(rect('scoring').width + rect('points').width);
    expect(group().width).toBeCloseTo(area().getBoundingClientRect().width, 0);
    await expectNoSeriousViolations(kit.inspector);
  });

  it('edits a true/false block: a True / False choice per statement, named by its text; scoring', async () => {
    const kit = await mountKit(TRUE_FALSE, { authoring: pl });
    await caretAt(kit, 'Ziemia');
    expect(text(root(kit.inspector).querySelector('h2'))).toBe('Prawda czy fałsz');
    expect(root(kit.inspector).querySelector('h2')?.getAttribute('data-id')).toBe('tf1');
    const field = () =>
      root(kit.inspector).querySelector('fieldset[data-tag="astl-statement"]') as HTMLElement;
    const radio = (statement: number, value: string) =>
      field()
        .querySelectorAll('fieldset.choice')
        [statement]?.querySelector(`input[value="${value}"]`) as HTMLInputElement;
    const shown = () =>
      [0, 1].map((s) => (radio(s, 'true').checked ? 'true' : radio(s, 'false').checked ? 'false' : ''));
    expect(text(field().querySelector('legend'))).toBe('Poprawne odpowiedzi');
    // Enum values: radios, no select.
    expect(field().querySelector('select')).toBeNull();
    expect([...field().querySelectorAll('fieldset.choice > legend')].map(text)).toEqual([
      'Ziemia krąży wokół Słońca.',
      'Księżyc jest planetą.',
    ]);
    expect([text(radio(0, 'true').closest('label')), text(radio(0, 'false').closest('label'))]).toEqual([
      'Prawda',
      'Fałsz',
    ]);
    // Compact radios side by side, each value on one line (not the full-width text-input look).
    for (const value of ['true', 'false']) {
      const control = radio(0, value);
      const box = control.getBoundingClientRect();
      expect([Math.round(box.width), Math.round(box.height)], value).toEqual([20, 20]);
      expect(control.closest('label')?.querySelector('span')?.getClientRects().length, value).toBe(1);
    }
    expect(radio(0, 'false').getBoundingClientRect().top).toBe(radio(0, 'true').getBoundingClientRect().top);
    // The second statement has no answer yet: neither radio is checked.
    expect(shown()).toEqual(['true', '']);
    await userEvent.click(radio(1, 'false'));
    expect(kit.adapter.getElement('tf1')).toContain(
      '<astl-statement id="s2" answer="false">Księżyc jest planetą.</astl-statement>',
    );
    await settle(kit);
    // Arrow keys move within one statement's pair.
    radio(0, 'true').focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(kit.adapter.getElement('tf1')).toContain('<astl-statement id="s1" answer="false">');
    await settle(kit);
    expect(shown()).toEqual(['false', 'false']);
    await userEvent.selectOptions(control(kit, 'scoring') as HTMLSelectElement, 'per-statement');
    expect(kit.adapter.getElement('tf1')).toMatch(/^<astl-true-false id="tf1" scoring="per-statement">/);
    expect([...(control(kit, 'scoring') as HTMLSelectElement).options].map((o) => o.text)).toEqual([
      'Wszystko albo nic',
      'Punkty za każde zdanie',
    ]);
    expectTargets(root(kit.inspector), 'true/false inspector', { buttons: 24 });
    expectNoOverflow(kit);
    await expectNoSeriousViolations(kit.inspector);
  });

  it('edits a categorise: the group of each card, picked by the names of the groups, and the colour of each group', async () => {
    const kit = await mountKit(CATEGORISE, { authoring: pl });
    await caretAt(kit, 'Wróbel');
    expect(text(root(kit.inspector).querySelector('h2'))).toBe('Sortowanie do grup');
    expect(root(kit.inspector).querySelector('h2')?.getAttribute('data-id')).toBe('c1');
    const fieldset = root(kit.inspector).querySelector('fieldset[data-tag="astl-card"]') as HTMLElement;
    expect(text(fieldset.querySelector('legend'))).toBe('Grupa każdej karty');
    // Ids of other children: a select per card, no radios.
    expect(fieldset.querySelector('input[type="radio"]')).toBeNull();
    const selects = [...fieldset.querySelectorAll<HTMLSelectElement>('select')];
    const label = (s: HTMLSelectElement) => text(fieldset.querySelector(`label[for="${s.id}"]`));
    expect(selects.map((s) => [label(s), s.value])).toEqual([
      ['Wróbel', 'ptaki'],
      ['Pstrąg', ''],
    ]);
    expect([...(selects[0] as HTMLSelectElement).options].map((o) => [o.value, o.text])).toEqual([
      ['ptaki', 'Ptaki'],
      ['ryby', 'Ryby'],
    ]);
    // An unset group offers "not set" until one is picked.
    expect([...(selects[1] as HTMLSelectElement).options].map((o) => o.value)).toEqual(['', 'ptaki', 'ryby']);
    await userEvent.selectOptions(selects[1] as HTMLSelectElement, 'ryby');
    expect(kit.adapter.getElement('c1')).toContain('<astl-card id="b" category="ryby">Pstrąg</astl-card>');
    await settle(kit);
    await userEvent.selectOptions(
      root(kit.inspector).querySelectorAll<HTMLSelectElement>(
        'fieldset[data-tag="astl-card"] select',
      )[0] as HTMLSelectElement,
      'ryby',
    );
    expect(kit.adapter.getElement('c1')).toContain('<astl-card id="a" category="ryby">Wróbel</astl-card>');
    // The groups as rows: the palette slot of each, a number from 1 to 8, written on commit, removed when emptied.
    const groups = () =>
      root(kit.inspector).querySelector('fieldset[data-tag="astl-category"]') as HTMLElement;
    const slot = (n: number) =>
      groups().querySelectorAll<HTMLInputElement>('input[data-name="palette"]')[n] as HTMLInputElement;
    expect(text(groups().querySelector('legend'))).toBe('Grupy');
    expect([...groups().querySelectorAll('fieldset.row > legend')].map((l) => text(l))).toEqual([
      'Ptaki',
      'Ryby',
    ]);
    expect([slot(1).type, slot(1).value, slot(1).min, slot(1).max, slot(1).step]).toEqual([
      'number',
      '',
      '1',
      '8',
      '1',
    ]);
    await userEvent.click(slot(1));
    await userEvent.keyboard('4');
    expect(kit.adapter.getElement('c1')).toContain('<astl-category id="ryby">Ryby</astl-category>');
    await userEvent.keyboard('{Tab}');
    expect(kit.adapter.getElement('c1')).toContain(
      '<astl-category id="ryby" palette="4">Ryby</astl-category>',
    );
    await settle(kit);
    await userEvent.clear(slot(1));
    await userEvent.keyboard('{Tab}');
    expect(kit.adapter.getElement('c1')).toContain('<astl-category id="ryby">Ryby</astl-category>');
    await userEvent.selectOptions(control(kit, 'scoring') as HTMLSelectElement, 'all');
    expect(kit.adapter.getElement('c1')).toMatch(/^<astl-categorise id="c1" scoring="all">/);
    expectTargets(root(kit.inspector), 'categorise inspector', { buttons: 24 });
    expectNoOverflow(kit);
    await expectNoSeriousViolations(kit.inspector);
  });

  it('edits a word search: the hidden word of each clue typed per entry, the size and a checkbox per direction', async () => {
    const kit = await mountKit(WORD_SEARCH, { authoring: pl });
    await caretAt(kit, 'Szczeka');
    expect(text(root(kit.inspector).querySelector('h2'))).toBe('Wykreślanka');
    expect(root(kit.inspector).querySelector('h2')?.getAttribute('data-id')).toBe('ws1');
    const fieldset = root(kit.inspector).querySelector(
      'fieldset[data-tag="astl-search-word"]',
    ) as HTMLElement;
    expect(text(fieldset.querySelector('legend'))).toBe('Ukryte słowa wskazówek');
    const inputs = [...fieldset.querySelectorAll<HTMLInputElement>('input[type="text"]')];
    const label = (i: HTMLInputElement) => text(fieldset.querySelector(`label[for="${i.id}"]`));
    expect(inputs.map((i) => [label(i), i.value])).toEqual([
      ['kot', ''],
      ['Szczeka', ''],
    ]);
    // Typing a word makes the line a clue: the validation no longer reads "Szczeka" as the word.
    await userEvent.type(inputs[1] as HTMLInputElement, 'pies');
    expect(kit.adapter.getElement('ws1')).toContain(
      '<astl-search-word id="w2" word="pies">Szczeka</astl-search-word>',
    );
    await userEvent.clear(
      root(kit.inspector).querySelectorAll<HTMLInputElement>(
        'fieldset[data-tag="astl-search-word"] input',
      )[1] as HTMLInputElement,
    );
    expect(kit.adapter.getElement('ws1')).toContain('<astl-search-word id="w2">Szczeka</astl-search-word>');
    // The directions written are ticked; the size is empty (automatic) with the note that the grid is made on compile.
    const ticked = ['right', 'down', 'down-right', 'left'].map(
      (name) => (control(kit, name) as HTMLInputElement).checked,
    );
    expect(ticked).toEqual([true, true, false, false]);
    expect((control(kit, 'size') as HTMLInputElement).value).toBe('');
    expect(
      text(
        root(kit.inspector).querySelector(
          `#${(control(kit, 'size') as HTMLInputElement).getAttribute('aria-describedby')}`,
        ),
      ),
    ).toContain('Siatka powstaje przy kompilacji ćwiczenia');
    await userEvent.click(control(kit, 'left') as HTMLInputElement);
    expect(kit.adapter.getElement('ws1')).toMatch(/^<astl-word-search id="ws1" right down left>/);
    expectTargets(root(kit.inspector), 'word search inspector', { buttons: 24 });
    expectNoOverflow(kit);
    await expectNoSeriousViolations(kit.inspector);
  });

  it('makes one line of letters of a word search: the panel then asks for its length, not for the size of the square', async () => {
    const kit = await mountKit(WORD_SEARCH, { authoring: pl });
    kit.adapter.select('ws1');
    await settle(kit);
    const names = () =>
      [...root(kit.inspector).querySelectorAll('[data-name]')].map((c) => (c as HTMLElement).dataset.name);
    expect(names()).toContain('size');
    await userEvent.selectOptions(control(kit, 'layout') as HTMLSelectElement, 'Jedna linia liter');
    await settle(kit);
    expect(names()).toEqual(['layout', 'length', 'right', 'left', 'scoring', 'points']);
    await userEvent.type(control(kit, 'length') as HTMLInputElement, '24');
    await userEvent.tab();
    await userEvent.click(control(kit, 'left') as HTMLInputElement);
    expect(kit.adapter.getElement('ws1')).toMatch(
      /^<astl-word-search id="ws1" right down layout="line" length="24" left>/,
    );
    await kit.preview.refresh();
    expect(kit.preview.state).toBe('ready');
    await expectNoSeriousViolations(kit.inspector);
  });

  it('takes away what a setting rules out, with the setting: nothing is left that no field shows', async () => {
    for (const [source, name, after, back] of [
      [
        '<astl-gap id="q" answer="7" example="8" points="2"><astl-alt>seven</astl-alt></astl-gap>',
        'scratch',
        '<astl-gap id="q" scratch></astl-gap>',
        '<astl-gap id="q"></astl-gap>',
      ],
      [
        '<astl-choice id="q" multiple points="2" scoring="partial"><astl-prompt>Which?</astl-prompt>' +
          '<astl-option id="a" correct>A</astl-option><astl-option id="b">B</astl-option><astl-option id="c" correct>C</astl-option></astl-choice>',
        'opinion',
        '<astl-choice id="q" multiple opinion><astl-prompt>Which?</astl-prompt>' +
          '<astl-option id="a">A</astl-option><astl-option id="b">B</astl-option><astl-option id="c">C</astl-option></astl-choice>',
        '<astl-choice id="q" multiple><astl-prompt>Which?</astl-prompt>' +
          '<astl-option id="a">A</astl-option><astl-option id="b">B</astl-option><astl-option id="c">C</astl-option></astl-choice>',
      ],
    ] as const) {
      const kit = await mountKit(`<astl-doc lang="pl"><p>${source}</p></astl-doc>`, { authoring: pl });
      kit.adapter.select('q');
      await settle(kit);
      const box = () => root(kit.inspector).querySelector(`input[data-name="${name}"]`) as HTMLInputElement;
      box().click();
      await settle(kit);
      expect(kit.adapter.getElement('q'), name).toBe(after);
      box().click();
      await settle(kit);
      expect(kit.adapter.getElement('q'), name).toBe(back);
      document.body.replaceChildren();
    }
  });

  it('puts a card in both of two sets, or in neither, by checkboxes', async () => {
    const task = (attributes: string, cards: string) =>
      `<astl-categorise id="q"${attributes}><astl-category id="fish">Ryba</astl-category>` +
      `<astl-category id="dolphin">Delfin</astl-category>${cards}</astl-categorise>`;
    const cards = (first: string, second: string) =>
      `<astl-card id="a" category="${first}">żyje w wodzie</astl-card><astl-card id="b" category="${second}">ma pióra</astl-card>`;
    const kit = await mountKit(
      `<astl-doc lang="pl">${task(' variant="venn"', cards('fish', 'dolphin'))}</astl-doc>`,
      { authoring: pl },
    );
    kit.adapter.select('q');
    await settle(kit);
    const form = root(kit.inspector);
    const legends = () => [...form.querySelectorAll('.fields > fieldset > legend')].map(text);
    expect(legends()).toEqual(['Zbiory każdej karty', 'Grupy']);
    expect(text(form.querySelector('fieldset[data-tag="astl-card"] > .help'))).toBe(
      'Zaznacz oba zbiory, jeśli karta należy do części wspólnej. Karta bez zaznaczonego zbioru trafia poza zbiory.',
    );
    const tick = async (card: number, set: string) => {
      const group = form.querySelectorAll('fieldset[data-tag="astl-card"] fieldset.choice')[card];
      const label = [...(group?.querySelectorAll('label') ?? [])].find((l) => text(l) === set);
      label?.querySelector('input')?.click();
      await settle(kit);
    };
    await tick(0, 'Delfin');
    expect(kit.adapter.getElement('q')).toBe(task(' variant="venn"', cards('fish dolphin', 'dolphin')));
    // A card with no set ticked is one for the place outside, which an issue asks for until the task has it.
    const issues = () => issueItems(kit).map((item) => item.dataset.code);
    expect(issues()).toEqual([]);
    await tick(1, 'Delfin');
    expect(kit.adapter.getElement('q')).toBe(task(' variant="venn"', cards('fish dolphin', '')));
    await expect.poll(issues).toEqual(['CATEGORISE_CARD_OUTSIDE']);
    control(kit, 'outside')?.click();
    await settle(kit);
    expect(kit.adapter.getElement('q')).toBe(task(' variant="venn" outside', cards('fish dolphin', '')));
    await expect.poll(issues).toEqual([]);
    expectNoOverflow(kit);
  });

  it('gives the right words to the first colour an author adds, and back with the last one', async () => {
    const PROMPT = '<astl-prompt>Które wyrazy?</astl-prompt>';
    const passage = (colours: string, cat: string, sleeps: string) =>
      `<astl-mark-words id="q">${PROMPT}${colours}<p>Mały <astl-mark-word id="a"${cat}>kot</astl-mark-word> <astl-mark-word id="b"${sleeps}>śpi</astl-mark-word>.</p></astl-mark-words>`;
    const kit = await mountKit(`<astl-doc lang="pl">${passage('', ' correct', '')}</astl-doc>`, {
      authoring: pl,
    });
    kit.adapter.select('q');
    await settle(kit);
    const form = root(kit.inspector);
    const fields = () => [...form.querySelectorAll('.fields > fieldset > legend')].map(text);
    const press = async (selector: string) => {
      (form.querySelector(selector) as HTMLElement).click();
      await settle(kit);
    };
    const choose = async (word: number, value: string) => {
      const select = form.querySelectorAll<HTMLSelectElement>('fieldset[data-tag="astl-mark-word"] select')[
        word
      ];
      if (select === undefined) throw new Error(`no select ${word}`);
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      await settle(kit);
    };
    const colour = (n: number) => `<astl-mark-category id="mark-category-${n}"></astl-mark-category>`;
    const [first, second] = [' category="mark-category-1"', ' category="mark-category-2"'];
    expect(fields()).toEqual(['Poprawne wyrazy: 1 z 2', 'Kolory']);
    const add = 'fieldset[data-tag="astl-mark-category"] [data-add]';
    await press(add);
    expect(kit.adapter.getElement('q')).toBe(passage(colour(1), first, ''));
    expect(fields()).toEqual(['Kolory', 'Kolor każdego wyrazu']);
    await press(add);
    await choose(1, 'mark-category-2');
    expect(kit.adapter.getElement('q')).toBe(passage(colour(1) + colour(2), first, second));
    // A dot shows the colour each name stands for: the next free slot of the palette.
    const dots = [...form.querySelectorAll<HTMLElement>('.slot')];
    expect(dots.map((dot) => dot.dataset.slot)).toEqual(['1', '2']);
    expect(new Set(dots.map((dot) => getComputedStyle(dot).backgroundColor)).size).toBe(2);
    await choose(0, '');
    expect(kit.adapter.getElement('q')).toBe(passage(colour(1) + colour(2), '', second));
    // The colour of no word goes alone; the last one gives its words back to the simple task.
    await press('fieldset.row[data-index="0"] button');
    expect(kit.adapter.getElement('q')).toBe(passage(colour(2), '', second));
    await press('fieldset.row[data-index="0"] button');
    expect(kit.adapter.getElement('q')).toBe(passage('', '', ' correct'));
    expect(fields()).toEqual(['Poprawne wyrazy: 1 z 2', 'Kolory']);
    expectNoOverflow(kit);
  });

  it("shows the page's own element at the head of an open answer's grading, and nowhere else", async () => {
    const kit = await mountKit(
      `<astl-doc lang="pl">
  <astl-long-answer id="own"><astl-prompt>Dlaczego?</astl-prompt></astl-long-answer>
  <astl-long-answer id="solved" example="Bo pada."><astl-prompt>A tutaj?</astl-prompt>
    <astl-rubric><astl-model-answer>Bo pada.</astl-model-answer></astl-rubric></astl-long-answer>
  <p>Kot to <astl-gap id="g" answer="ssak"></astl-gap>.</p>
</astl-doc>`,
      { authoring: pl },
    );
    const own = document.createElement('div');
    own.slot = 'rubric';
    own.append(Object.assign(document.createElement('button'), { textContent: 'Zaproponuj' }));
    kit.inspector.append(own);
    const shown = () => own.getClientRects().length > 0;
    const grading = () => root(kit.inspector).querySelector('astl-rubric-form')?.shadowRoot ?? null;
    kit.adapter.select('own');
    await waitFor(shown);
    // Between what the section says of itself and its first field, with the same space above and below.
    const [about, field] = ['.about', '.field'].map((part) =>
      grading()?.querySelector(part)?.getBoundingClientRect(),
    ) as [DOMRect, DOMRect];
    const place = own.getBoundingClientRect();
    expect([place.top - about.bottom, field.top - place.bottom]).toEqual([12, 12]);
    expect(place.width).toBe(field.width);
    await expectNoSeriousViolations(kit.container);
    // A question that has a rubric but takes none says so, with nothing to propose; a graded one has no grading.
    kit.adapter.select('solved');
    await waitFor(() => grading()?.querySelector('[part="rubric-clear"]'));
    expect(shown()).toBe(false);
    kit.adapter.select('g');
    await waitFor(() => grading() === null);
    expect(shown()).toBe(false);
    kit.adapter.select('own');
    await waitFor(shown);
  });

  it('says when an element cannot be edited', async () => {
    const kit = await mountKit('<astl-doc lang="pl"><p><astl-gapp id="x"></astl-gapp></p></astl-doc>', {
      authoring: pl,
    });
    await caretAt(kit, '<astl-gapp');
    expect(text(root(kit.inspector).querySelector('.note'))).toBe(
      'Elementu astl-gapp nie można tu edytować.',
    );
  });
});

describe('<astl-issues>', () => {
  it('lists errors first with an icon and a word, and counts them with Polish plurals', async () => {
    const two = START.replace('Lis to .', 'Lis to <astl-gap id="g1" answer="" bogus="1"></astl-gap>.');
    const kit = await mountKit(two, { authoring: pl });
    expect(summary(kit)).toBe('2 błędy, 1 ostrzeżenie');
    const items = issueItems(kit);
    expect(items.map((i) => [i.dataset.severity, i.dataset.code])).toEqual([
      ['error', 'GAP_ANSWER_MISSING'],
      ['error', 'GAP_ANSWER_MISSING'],
      ['warning', 'ATTRIBUTE_REMOVED'],
    ]);
    expect(text(items[0])).toBe('Błąd: Luka 1 na stronie 1 nie ma odpowiedzi.');
    // Its button is named so too, with no space before the colon.
    expect(
      page.getByRole('button', { name: 'Błąd: Luka 1 na stronie 1 nie ma odpowiedzi.', exact: true }).query(),
    ).toBe(items[0]?.querySelector('button'));
    expect(items[0]?.querySelector('svg')).not.toBeNull();
    expect(text(items[2])).toBe(
      'Ostrzeżenie: Atrybut bogus jest niedozwolony w elemencie astl-gap i został usunięty.',
    );
    const five = await mountKit(
      `<astl-doc lang="pl"><p>${[1, 2, 3, 4, 5].map((n) => `<astl-gap id="x${n}" answer=""></astl-gap>`).join(' ')}</p></astl-doc>`,
      { authoring: pl },
    );
    expect(summary(five)).toBe('5 błędów, 0 ostrzeżeń');
    expectTargets(root(kit.issues), 'issues');
    await expectNoSeriousViolations(kit.issues);
  });

  it('waits for a pause in typing before validating again', async () => {
    const kit = await mountKit(START, { authoring: pl });
    expect(summary(kit)).toBe('1 błąd, 0 ostrzeżeń');
    kit.adapter.replaceElement('g2', '<astl-gap id="g2" answer="kot"></astl-gap>');
    await delay(VALIDATION_DELAY_MS / 3);
    await settle(kit);
    expect(summary(kit)).toBe('1 błąd, 0 ostrzeżeń');
    await waitFor(() => summary(kit) === 'Brak błędów i ostrzeżeń.');
    expect(issueItems(kit)).toEqual([]);
  });

  it('moves the cursor to the element of an issue on click and on Enter', async () => {
    const kit = await mountKit(START, { authoring: pl });
    const button = root(kit.issues).querySelector<HTMLButtonElement>('.issue button') as HTMLButtonElement;
    expect(button.dataset.target).toBe('g2');
    await userEvent.click(button);
    expect(document.activeElement).toBe(kit.textarea);
    expect(kit.textarea.selectionStart).toBe(START.indexOf('<astl-gap id="g2"'));
    kit.textarea.setSelectionRange(0, 0);
    button.focus();
    await userEvent.keyboard('{Enter}');
    expect(document.activeElement).toBe(kit.textarea);
    expect(kit.textarea.selectionStart).toBe(START.indexOf('<astl-gap id="g2"'));
    await settle(kit);
    expect(text(root(kit.inspector).querySelector('h2'))).toBe('Luka');
    expect(root(kit.inspector).querySelector('h2')?.getAttribute('data-id')).toBe('g2');
  });

  it('shows document issues without a button and speaks English too', async () => {
    const kit = await mountKit('<astl-doc><p>x</p></astl-doc>', { authoring: en });
    expect(summary(kit)).toBe('1 error, 1 warning');
    const [missing, none] = issueItems(kit);
    expect(missing?.querySelector('button')).toBeNull();
    expect(text(missing)).toBe('Error: Add the content language to <astl-doc>, for example lang="en".');
    expect(none?.dataset.code).toBe('NO_COMPONENTS');
    await expectNoSeriousViolations(kit.issues);
  });

  it('says nothing while there is no editor (no adapter), then the summary once one is plugged in', async () => {
    defineAuthoringElements();
    const issues = Object.assign(document.createElement('astl-issues'), { authoring: en }) as AstlIssues;
    document.body.append(issues);
    await issues.updateComplete;
    const status = root(issues).querySelector<HTMLElement>('.summary');
    expect(status?.getAttribute('role')).toBe('status');
    expect(status?.hidden).toBe(true);
    // The title only: no "Checking the document" that never ends while an editor loads or after it failed.
    expect(text(root(issues).querySelector('.kit'))).toBe('Problems');
    const textarea = document.body.appendChild(document.createElement('textarea'));
    textarea.setAttribute('aria-label', 'Source');
    textarea.value =
      '<astl-doc lang="en"><p>A dog is a <astl-gap id="g1" answer="mammal"></astl-gap>.</p></astl-doc>';
    issues.adapter = createTextareaAdapter(textarea);
    await issues.updateComplete;
    expect(status?.hidden).toBe(false);
    expect(text(status)).toBe('No errors or warnings.');
    await expectNoSeriousViolations(issues);
  });
});

describe('<astl-preview>', () => {
  const playerRoot = (kit: Kit) => root(kit.preview.player as AstlPlayer);

  it('plays the source and grades it locally', async () => {
    const kit = await mountKit(START.replace('answer=""', 'answer="pies"'), { authoring: pl });
    const button = root(kit.preview).querySelector('button') as HTMLButtonElement;
    expect(text(button)).toBe('Podgląd');
    expect(text(root(kit.preview).querySelector('.note'))).toBe(
      'Naciśnij „Podgląd”, aby wypróbować ćwiczenie tak, jak zobaczy je uczeń.',
    );
    await userEvent.click(button);
    await waitFor(() => kit.preview.state === 'ready');
    expect(text(root(kit.preview).querySelector('button'))).toBe('Odśwież podgląd');
    const gap = playerRoot(kit).querySelector('astl-gap') as HTMLElement;
    await userEvent.click(root(gap).querySelector('input') as HTMLInputElement);
    await userEvent.keyboard('Pies');
    // The gap's own Check: practice checks each question on its own.
    const check = [...playerRoot(kit).querySelectorAll('.astl-help button')].find((b) =>
      text(b)?.startsWith('Sprawdź'),
    ) as HTMLElement;
    await userEvent.click(check);
    await waitFor(() => root(gap).querySelector('.astl-verdict[data-verdict="correct"]'));
    expect(text(root(gap).querySelector('.astl-verdict'))).toBe('Dobrze');
    await expectNoSeriousViolations(kit.preview);
  });

  it('shows the errors instead of an invalid preview, and notes a stale one', async () => {
    const kit = await mountKit(START, { authoring: pl });
    await kit.preview.refresh();
    expect(kit.preview.state).toBe('invalid');
    expect(text(root(kit.preview).querySelector('.note'))).toBe('Popraw ten błąd, aby zobaczyć podgląd:');
    expect([...root(kit.preview).querySelectorAll<HTMLElement>('.issue')].map((i) => i.dataset.code)).toEqual(
      ['GAP_ANSWER_MISSING'],
    );
    expect((kit.preview.player as AstlPlayer).hidden).toBe(true);
    await expectNoSeriousViolations(kit.preview);

    kit.adapter.replaceElement('g2', '<astl-gap id="g2" answer="pies"></astl-gap>');
    await settle(kit);
    expect(text(root(kit.preview).querySelector('[role="status"]'))).toBe(
      'Dokument zmienił się po tym podglądzie. Odśwież go, aby zobaczyć zmiany.',
    );
    await kit.preview.refresh();
    expect(kit.preview.state).toBe('ready');
    expect(text(root(kit.preview).querySelector('[role="status"]'))).toBe('');
    expect((kit.preview.player as AstlPlayer).hidden).toBe(false);
  });
});

/** Tab from the card's first control, in its help for students (which heads the card), to the answer field. */
async function tabPastHelp(kit: Awaited<ReturnType<typeof mountKit>>): Promise<void> {
  for (let i = 0; i < 20 && deepActiveElement() !== control(kit, 'answer'); i++)
    await userEvent.keyboard('{Tab}');
}

describe('keyboard only', () => {
  it('inserts a gap, types its answer, follows the issues and previews', async () => {
    const kit = await mountKit(START, { authoring: pl });
    await caretAt(kit, 'Lis to ', 7);
    await tabInto(kit.menu);
    expect(deepActiveElement()?.getAttribute('data-tag')).toBe('astl-gap');
    await userEvent.keyboard('{Enter}');
    await settle(kit);
    // The type, never the id (#31); the id stays in data for a host.
    expect(text(root(kit.inspector).querySelector('h2'))).toBe('Luka');
    expect(root(kit.inspector).querySelector('h2')?.getAttribute('data-id')).toBe('gap-1');
    await tabInto(kit.inspector);
    await tabPastHelp(kit);
    expect(deepActiveElement()).toBe(control(kit, 'answer'));
    await userEvent.keyboard('ssak');
    expect(kit.textarea.value).toContain('<p>Lis to <astl-gap id="gap-1" answer="ssak"></astl-gap>.</p>');

    // The issues list catches up after the pause: only g2 is still missing its answer.
    await waitFor(() => issueItems(kit).length === 1);
    expect(issueItems(kit)[0]?.querySelector('button')?.dataset.target).toBe('g2');
    await tabInto(kit.issues);
    await userEvent.keyboard('{Enter}');
    expect(document.activeElement).toBe(kit.textarea);
    expect(kit.textarea.selectionStart).toBe(kit.textarea.value.indexOf('<astl-gap id="g2"'));
    await settle(kit);
    await tabInto(kit.inspector);
    await tabPastHelp(kit);
    await userEvent.keyboard('kot');
    await waitFor(() => summary(kit) === 'Brak błędów i ostrzeżeń.');

    await tabInto(kit.preview);
    await userEvent.keyboard('{Enter}');
    await waitFor(() => kit.preview.state === 'ready');
    const player = kit.preview.player as AstlPlayer;
    await tabInto(player);
    await userEvent.keyboard('ssak');
    const response = await player.check();
    expect(response?.result).toMatchObject({ score: 1, max: 2 });
  });
});
