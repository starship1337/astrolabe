/**
 * Help for students in `<astl-editor>`: the "Help for students" section of a graded element's card (closed until opened,
 * saying what the element has; hints with their cost and order, a new one a draft until it has text, the explanation,
 * the feedback texts), the menu's "Hint", "Explanation" and "Feedback" (into the interaction at the cursor's card, else
 * onto the page), the surface (a question's help not drawn, its frame's tags opening it in the card; compact boxes on
 * the page, an empty one with a line to type in), and the preview playing them in practice.
 */
import { PRACTICE_POLICY } from '@astl/core';
import type { AstlPlayer } from '@astl/player';
import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { builtInEditors } from '../../components/src/editors.js';
import { expectTargets, root, text, waitFor } from '../../editor/src/testing/kit.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import { selectChevron } from '../../tokens/src/testing/select.js';
import type { AstlEditor } from './element.js';
import {
  caretAfter,
  caretBefore,
  kit,
  mountEditor,
  openMenu,
  selectNode,
  settled,
  surface,
} from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const CHOICE = `<astl-doc lang="pl"><astl-page id="p1">
  <astl-choice id="planet"><astl-prompt>Która planeta jest najbliżej Słońca?</astl-prompt>
    <astl-option id="mercury" correct>Merkury</astl-option><astl-option id="venus">Wenus</astl-option></astl-choice>
  <p>Tekst pod pytaniem.</p>
</astl-page></astl-doc>`;

const form = async (editor: AstlEditor): Promise<ShadowRoot> => {
  const inspector = kit(editor).inspector;
  await waitFor(() => root(inspector).querySelector('astl-help-form')?.shadowRoot?.querySelector('section'));
  return root(inspector).querySelector('astl-help-form')?.shadowRoot as ShadowRoot;
};
/** The section's disclosure button. */
const toggle = (shadow: ShadowRoot) =>
  shadow.querySelector<HTMLButtonElement>('[part~="help-toggle"]') as HTMLButtonElement;
/** The form of the element at the cursor, opened (it is closed for each element until then). */
const opened = async (editor: AstlEditor): Promise<ShadowRoot> => {
  const shadow = await form(editor);
  if (toggle(shadow).getAttribute('aria-expanded') !== 'true') await userEvent.click(toggle(shadow));
  await waitFor(() => shadow.querySelector('[part~="help-body"]'));
  return shadow;
};
/** Whether the card's field `name` is there and has the focus (null otherwise, for `waitFor`). */
const hasFocus = (shadow: ShadowRoot | null | undefined, name: string) => {
  const target = shadow === null || shadow === undefined ? null : field(shadow, name);
  return target !== null && shadow?.activeElement === target ? true : null;
};
/** The tags on the surface's frames, in order. */
const tags = (editor: AstlEditor) =>
  [...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-frame-help') ?? [])].map(text);
/** The issue codes of the editor's source now. */
const codes = (editor: AstlEditor) => editor.authoring.validate(editor.value).issues.map((i) => i.code);
/** The TipTap editor behind the surface. */
const tiptap = (editor: AstlEditor) => (surface(editor) as HTMLElement & { editor: Editor }).editor;
const field = (shadow: ShadowRoot, name: string) =>
  shadow.querySelector<HTMLTextAreaElement & HTMLInputElement>(`[data-help="${name}"]`);
const press = async (shadow: ShadowRoot, label: string) => {
  const button = [...shadow.querySelectorAll('button')].find(
    (b) => b.getAttribute('aria-label') === label || text(b) === label,
  );
  if (button === undefined) throw new Error(`no button "${label}"`);
  await userEvent.click(button);
};
const type = async (target: HTMLElement | null, value: string) => {
  if (target === null) throw new Error('no field');
  await userEvent.click(target);
  await userEvent.keyboard(value);
};

describe('the card of a graded element', () => {
  it('adds two hints, a 25% cost, the explanation and "Dobrze" and "Źle": in order in the card, tags on the frame, in the source', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: CHOICE });
    selectNode(editor, 'astl-choice');
    await settled(editor);
    const shadow = await form(editor);
    // Closed until opened: its button says what the question has.
    expect(text(toggle(shadow))).toBe('Pomoc dla ucznia brak');
    expect(toggle(shadow).getAttribute('aria-expanded')).toBe('false');
    expect(shadow.querySelector('[part~="help-body"]')).toBeNull();
    await opened(editor);
    expect(text(shadow.querySelector('h3'))).toBe('Pomoc dla ucznia');
    // From the card, then from the menu: a new hint is a draft, focused, and nothing reaches the source until it has
    // text, so no warning about an empty hint either.
    await press(shadow, 'Dodaj podpowiedź');
    await waitFor(() => hasFocus(shadow, 'hint-0'));
    await settled(editor);
    expect(editor.value).not.toContain('<astl-hint');
    expect(codes(editor)).not.toContain('HELP_EMPTY');
    await type(field(shadow, 'hint-0'), 'Najmniejsza planeta.');
    selectNode(editor, 'astl-choice');
    await (await openMenu(editor)).addHelp('hint');
    await settled(editor);
    await waitFor(() => hasFocus(shadow, 'hint-1'));
    expect(editor.value.match(/<astl-hint/g)).toHaveLength(1);
    expect(codes(editor)).not.toContain('HELP_EMPTY');
    await type(field(shadow, 'hint-1'), 'Jak rzymski bóg.');
    const cost = field(shadow, 'cost-1') as unknown as HTMLSelectElement;
    // The label stays short, the name says the number; the options say the share in the question's points.
    const own = [...(cost.closest('label')?.childNodes ?? [])].filter((n) => n.nodeType === Node.TEXT_NODE);
    expect(own.map((n) => n.textContent?.trim()).join('')).toBe('Koszt');
    await expect.element(page.getByRole('combobox', { name: 'Podpowiedź 2: koszt' })).toBeVisible();
    await waitFor(() => ([...cost.options].at(-1)?.text.includes('punktu') ? true : null));
    expect([...cost.options].map((o) => [o.value, o.text])).toEqual([
      ['0', 'Bez kosztu'],
      ['0.1', '-10%: -0,1 z 1 punktu'],
      ['0.25', '-25%: -0,25 z 1 punktu'],
      ['0.5', '-50%: -0,5 z 1 punktu'],
    ]);
    await userEvent.selectOptions(cost, '0.25');
    await type(field(shadow, 'explanation'), 'Krąży 58 mln km od Słońca.');
    await type(field(shadow, 'feedback-correct'), 'Brawo!');
    await type(field(shadow, 'feedback-incorrect'), 'To nie ta.');
    await settled(editor);
    const choice = editor.value.slice(
      editor.value.indexOf('<astl-choice'),
      editor.value.indexOf('</astl-choice>'),
    );
    expect(choice).toContain('<astl-hint><p>Najmniejsza planeta.</p></astl-hint>');
    expect(choice).toContain('<astl-hint cost="0.25"><p>Jak rzymski bóg.</p></astl-hint>');
    expect(choice).toContain('<astl-explanation><p>Krąży 58 mln km od Słońca.</p></astl-explanation>');
    expect(choice).toContain('<astl-feedback when="correct"><p>Brawo!</p></astl-feedback>');
    expect(choice).toContain('<astl-feedback when="incorrect"><p>To nie ta.</p></astl-feedback>');
    // The card lists the hints in order; the surface draws none of it, the frame's tab says it with tags.
    expect([...shadow.querySelectorAll('li label[for^="hint-"]')].map(text)).toEqual([
      'Podpowiedź 1',
      'Podpowiedź 2',
    ]);
    const boxes = [...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-help-box') ?? [])];
    expect(boxes).toHaveLength(5);
    expect(boxes.filter((b) => b.checkVisibility())).toEqual([]);
    expect(tags(editor)).toEqual(['2 podpowiedzi', 'Wyjaśnienie', 'Informacja zwrotna']);
    // The icon buttons are named by their task, with a tooltip of it; the first hint goes no higher.
    const icons = [...shadow.querySelectorAll<HTMLButtonElement>('li button')].map((b) => [
      b.getAttribute('aria-label'),
      b.title,
      text(b),
      b.getAttribute('aria-disabled') ?? '',
    ]);
    expect(icons).toEqual([
      ['Przenieś podpowiedź 1 w górę', 'Przenieś podpowiedź 1 w górę', '', 'true'],
      ['Przenieś podpowiedź 1 w dół', 'Przenieś podpowiedź 1 w dół', '', ''],
      ['Usuń podpowiedź 1', 'Usuń podpowiedź 1', '', ''],
      ['Przenieś podpowiedź 2 w górę', 'Przenieś podpowiedź 2 w górę', '', ''],
      ['Przenieś podpowiedź 2 w dół', 'Przenieś podpowiedź 2 w dół', '', 'true'],
      ['Usuń podpowiedź 2', 'Usuń podpowiedź 2', '', ''],
    ]);
    expectTargets(shadow, 'help form', { buttons: 24 });
    await expectNoSeriousViolations(
      root(kit(editor).inspector).querySelector('astl-help-form') as HTMLElement,
    );
    // Closed, it says what the question has.
    await userEvent.click(toggle(shadow));
    expect(text(shadow.querySelector('[part~="help-summary"]'))).toBe(
      '2 podpowiedzi · wyjaśnienie · informacja zwrotna',
    );
    await opened(editor);
    // "W górę" swaps them, in the source too.
    await press(shadow, 'Przenieś podpowiedź 2 w górę');
    await settled(editor);
    expect(editor.value.indexOf('cost="0.25"')).toBeLessThan(editor.value.indexOf('Najmniejsza planeta.'));
    // The preview plays them in practice.
    const { preview } = kit(editor);
    await preview.refresh();
    const player = preview.player as AstlPlayer;
    await waitFor(() => player.shadowRoot?.querySelector('.astl-help button'));
    expect(text(player.shadowRoot?.querySelector('.astl-help [part~="hint-button"]') ?? null)).toBe(
      'Podpowiedź 1 z 2',
    );
    // Under a host's policy without hints or checks of one interaction, a shown preview plays again without them.
    editor.previewPolicy = { ...PRACTICE_POLICY, hints: false, checkScope: 'exercise' };
    await waitFor(() => (preview.player?.shadowRoot?.querySelector('.astl-help button') ? null : true));
    await waitFor(() => (preview.state === 'ready' ? true : null));
    const played = preview.player as AstlPlayer;
    expect([...(played.shadowRoot?.querySelectorAll('.astl-help button') ?? [])]).toHaveLength(0);
    expect(played.shadowRoot?.querySelector('astl-choice')).not.toBeNull();
    // Null: practice again.
    editor.previewPolicy = null;
    await waitFor(() => preview.player?.shadowRoot?.querySelector('.astl-help button'));
    expect(text(preview.player?.shadowRoot?.querySelector('.astl-help [part~="hint-button"]') ?? null)).toBe(
      'Podpowiedź 1 z 2',
    );
  });
});

describe('the card and the page in 0.2', () => {
  it("heads the card with the help for students, and says a cost in the question's points, an odd one kept", async () => {
    const value = CHOICE.replace('<astl-choice id="planet">', '<astl-choice id="planet" points="2">').replace(
      '</astl-option></astl-choice>',
      '</astl-option><astl-hint cost="0.3"><p>Najmniejsza.</p></astl-hint></astl-choice>',
    );
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value });
    selectNode(editor, 'astl-choice');
    await settled(editor);
    const shadow = await form(editor);
    expect(text(shadow.querySelector('[part~="help-summary"]'))).toBe('1 podpowiedź');
    await opened(editor);
    const card = root(kit(editor).inspector);
    const help = card.querySelector('astl-help-form') as HTMLElement;
    const fields = card.querySelector('.fields') as HTMLElement;
    // Before the fields, right under the head and its issues.
    expect(help.compareDocumentPosition(fields) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const cost = field(shadow, 'cost-0') as unknown as HTMLSelectElement;
    await waitFor(() => ([...cost.options].at(-1)?.text.includes('punktów') ? true : null));
    expect([...cost.options].map((o) => [o.value, o.text])).toEqual([
      ['0', 'Bez kosztu'],
      ['0.1', '-10%: -0,2 z 2 punktów'],
      ['0.25', '-25%: -0,5 z 2 punktów'],
      ['0.3', '-30%: -0,6 z 2 punktów'],
      ['0.5', '-50%: -1 z 2 punktów'],
    ]);
    expect(cost.value).toBe('0.3');
    await userEvent.selectOptions(cost, '0');
    await settled(editor);
    expect(editor.value).toContain('<astl-hint><p>Najmniejsza.</p></astl-hint>');
  });

  it('marks a hint as important, before its text or after: in the source, in the closed section and in the preview', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: CHOICE });
    selectNode(editor, 'astl-choice');
    await settled(editor);
    const shadow = await opened(editor);
    const level = (n: number) => field(shadow, `importance-${n}`) as unknown as HTMLSelectElement;
    await press(shadow, 'Dodaj podpowiedź');
    await waitFor(() => hasFocus(shadow, 'hint-0'));
    expect([...level(0).options].map((o) => [o.value, o.text])).toEqual([
      ['normal', 'Zwykła'],
      ['key', 'Ważna'],
    ]);
    // A draft keeps what was picked for it until its first text writes it.
    await userEvent.selectOptions(level(0), 'key');
    expect(editor.value).not.toContain('<astl-hint');
    await type(field(shadow, 'hint-0'), 'Policz od Słońca.');
    await settled(editor);
    expect(editor.value).toContain('<astl-hint importance="key"><p>Policz od Słońca.</p></astl-hint>');
    await press(shadow, 'Dodaj podpowiedź');
    await waitFor(() => hasFocus(shadow, 'hint-1'));
    await type(field(shadow, 'hint-1'), 'Ma nazwę po bogu.');
    await userEvent.selectOptions(field(shadow, 'cost-1') as unknown as HTMLSelectElement, '0.5');
    await userEvent.selectOptions(level(1), 'key');
    await settled(editor);
    expect(editor.value).toContain(
      '<astl-hint cost="0.5" importance="key"><p>Ma nazwę po bogu.</p></astl-hint>',
    );
    await expect.element(page.getByRole('combobox', { name: 'Podpowiedź 2: ważność' })).toBeVisible();
    // A usual one is what a hint is without a word: nothing is written.
    await userEvent.selectOptions(level(0), 'normal');
    await settled(editor);
    expect(editor.value).toContain('<astl-hint><p>Policz od Słońca.</p></astl-hint>');
    await userEvent.click(toggle(shadow));
    await waitFor(() => shadow.querySelector('[part~="help-summary"]'));
    expect(text(shadow.querySelector('[part~="help-summary"]'))).toBe('2 podpowiedzi (1 ważna)');
    await expectNoSeriousViolations(
      root(kit(editor).inspector).querySelector('astl-help-form') as HTMLElement,
    );
    // The preview plays it as students see it.
    const { preview } = kit(editor);
    await preview.refresh();
    const player = preview.player as AstlPlayer;
    await waitFor(() => player.shadowRoot?.querySelector('.astl-help button'));
    const button = () => player.shadowRoot?.querySelector<HTMLElement>('.astl-help [part~="hint-button"]');
    button()?.click();
    await waitFor(() => (button()?.getAttribute('part')?.includes('hint-button-key') ? true : null));
    expect(text(button() ?? null)).toBe('Ważna podpowiedź 2 z 2');
  });

  it('keeps an importance it does not know as an option of its own, until another is picked', async () => {
    const value = CHOICE.replace(
      '</astl-option></astl-choice>',
      '</astl-option><astl-hint importance="high"><p>Najmniejsza.</p></astl-hint></astl-choice>',
    );
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value });
    selectNode(editor, 'astl-choice');
    await settled(editor);
    const shadow = await opened(editor);
    const level = field(shadow, 'importance-0') as unknown as HTMLSelectElement;
    expect([level.value, ...[...level.options].map((o) => o.text)]).toEqual([
      'high',
      'Zwykła',
      'Ważna',
      'high',
    ]);
    expect(codes(editor)).toContain('ATTRIBUTE_INVALID');
    await userEvent.selectOptions(level, 'key');
    await settled(editor);
    expect(editor.value).toContain('<astl-hint importance="key"><p>Najmniejsza.</p></astl-hint>');
    expect(codes(editor)).not.toContain('ATTRIBUTE_INVALID');
  });

  it("a page's hint and a task's say how much they matter in their box on the page", async () => {
    const value = `<astl-doc lang="pl"><astl-page id="p1" check>
  <astl-task id="t1" check><p>2 · 3 = <astl-gap id="a" answer="6"></astl-gap></p><astl-hint cost="0.25"><p>Dodaj 3 i 3.</p></astl-hint></astl-task>
  <astl-hint importance="key"><p>Pomyśl o tabliczce.</p></astl-hint>
</astl-page></astl-doc>`;
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value });
    const [task, onPage] = [
      ...(surface(editor)?.querySelectorAll<HTMLSelectElement>('.astl-help-importance') ?? []),
    ];
    expect([task?.value, onPage?.value]).toEqual(['normal', 'key']);
    expect(onPage?.getAttribute('aria-label')).toBe('Ważność podpowiedzi');
    expect([...(onPage?.options ?? [])].map((o) => o.text)).toEqual(['Zwykła', 'Ważna']);
    expect(onPage?.checkVisibility()).toBe(true);
    expectTargets(surface(editor) as HTMLElement, 'help boxes', { buttons: 24, fields: 24 });
    await userEvent.selectOptions(task as HTMLSelectElement, 'key');
    await userEvent.selectOptions(onPage as HTMLSelectElement, 'normal');
    await settled(editor);
    expect(editor.value).toContain('<astl-hint cost="0.25" importance="key"><p>Dodaj 3 i 3.</p></astl-hint>');
    expect(editor.value).toContain('<astl-hint><p>Pomyśl o tabliczce.</p></astl-hint>');
  });

  it("a page's hint has no cost to pick; an older one with a cost says so and goes free in one click", async () => {
    const value = CHOICE.replace(
      '<p>Tekst pod pytaniem.</p>',
      '<p>Tekst pod pytaniem.</p><astl-hint cost="0.25"><p>Pomyśl o kolejności.</p></astl-hint>',
    );
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value });
    const head = surface(editor)?.querySelector(
      '.astl-help-box[data-help="astl-hint"] .astl-help-head',
    ) as HTMLElement;
    expect(head.querySelector<HTMLSelectElement>('select:not(.astl-help-move)')?.checkVisibility()).toBe(
      false,
    );
    expect(text(head.querySelector('.astl-help-notice'))).toBe(
      'Kosztuje 25%: podpowiedzi strony są teraz bez kosztu.',
    );
    await userEvent.click(head.querySelector('.astl-help-free') as HTMLElement);
    await settled(editor);
    expect(editor.value).toContain('<astl-hint><p>Pomyśl o kolejności.</p></astl-hint>');
    expect((head.querySelector('.astl-help-notice') as HTMLElement).checkVisibility()).toBe(false);
  });

  it('moves a page hint into a question, and an explanation only into one without its own', async () => {
    const value = `<astl-doc lang="pl"><astl-page id="p1">
  <p>Stolica Polski to <astl-gap id="capital" answer="Warszawa"></astl-gap>.</p>
  <astl-choice id="planet"><astl-prompt>Która planeta?</astl-prompt><astl-option id="mercury" correct>Merkury</astl-option><astl-option id="venus">Wenus</astl-option><astl-explanation><p>Najbliżej.</p></astl-explanation></astl-choice>
  <astl-hint><p>Pomyśl o mapie.</p><p>I o niebie.</p></astl-hint>
  <astl-explanation><p>Tak to jest.</p></astl-explanation>
</astl-page></astl-doc>`;
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value });
    // The page's box of that kind: a question's own has no "Move to question...".
    const move = (kind: string) =>
      [
        ...(surface(editor)?.querySelectorAll<HTMLSelectElement>(
          `.astl-help-box[data-help="astl-${kind}"] > .astl-help-head .astl-help-move`,
        ) ?? []),
      ].filter((select) => select.checkVisibility())[0] as HTMLSelectElement;
    // The explanation: the choice has one already, so only the gap takes it.
    const explanation = move('explanation');
    explanation.focus();
    expect([...explanation.options].map((o) => [o.text, o.disabled])).toEqual([
      ['Przenieś do pytania...', false],
      ['Luka (capital)', false],
      ['Pytanie zamknięte (planet): ma już wyjaśnienie', true],
    ]);
    // The hint into the gap, a field in a line: its paragraphs as one line with a break.
    const hint = move('hint');
    hint.focus();
    await userEvent.selectOptions(
      hint,
      [...hint.options].find((o) => o.text === 'Luka (capital)')?.value ?? '',
    );
    await settled(editor);
    expect(editor.value).toContain(
      '<astl-gap id="capital" answer="Warszawa"><astl-hint>Pomyśl o mapie.<br>I o niebie.</astl-hint></astl-gap>',
    );
    expect(editor.value).not.toContain('<astl-hint><p>Pomyśl o mapie.</p>');
    // Then the explanation into the gap too.
    const second = move('explanation');
    second.focus();
    await userEvent.selectOptions(
      second,
      [...second.options].find((o) => o.text === 'Luka (capital)')?.value ?? '',
    );
    await settled(editor);
    expect(editor.value).toContain('<astl-explanation>Tak to jest.</astl-explanation></astl-gap>');
  });

  it('"Check this page" in the page head turns the page\'s own Check on and off, which ends the warning of its help', async () => {
    const value = CHOICE.replace(
      '<p>Tekst pod pytaniem.</p>',
      '<p>Tekst pod pytaniem.</p><astl-explanation><p>Bo tak.</p></astl-explanation>',
    );
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value });
    const toggle = editor.querySelector('.astl-page-check') as HTMLButtonElement;
    expect(text(toggle)).toBe('Sprawdź tę stronę');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    const codes = () => editor.authoring.validate(editor.value).issues.map((i) => i.code);
    expect(codes()).toContain('PAGE_HELP_UNCHECKED');
    await userEvent.click(toggle);
    await settled(editor);
    expect(editor.value).toContain('<astl-page id="p1" check="">');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(codes()).not.toContain('PAGE_HELP_UNCHECKED');
    await userEvent.click(toggle);
    await settled(editor);
    expect(editor.value).toContain('<astl-page id="p1">');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
  });
});

describe('removing help in the card', () => {
  /** The help elements in the source, in order, each with its verdict when it has one. */
  const helpIn = (source: string) =>
    [...source.matchAll(/<astl-(hint|explanation|feedback)(?: when="(\w+)")?/g)].map(([, kind, when]) =>
      when === undefined ? kind : `${kind}:${when}`,
    );

  it('opens every graded type at a draft from the menu, writing nothing; typed, its help is written; × takes it away', async () => {
    const { editor } = await mountEditor({ value: '<astl-doc lang="en"><p>Start.</p></astl-doc>' });
    for (const { manifest } of builtInEditors.filter((d) => d.manifest.graded === true)) {
      const element = editor.authoring.instantiate(manifest.tag, editor.value);
      editor.value =
        manifest.display === 'inline'
          ? `<astl-doc lang="en"><p>A line with ${element} in it.</p></astl-doc>`
          : `<astl-doc lang="en">${element}</astl-doc>`;
      await settled(editor);
      // From the menu: the card opens at a new hint, then at the explanation and a feedback text, each focused, and
      // nothing empty reaches the source.
      for (const [kind, focus] of [
        ['hint', 'hint-0'],
        ['explanation', 'explanation'],
        ['feedback', 'feedback-correct'],
      ] as const) {
        selectNode(editor, manifest.tag);
        const before = helpIn(editor.value);
        await (await openMenu(editor)).addHelp(kind);
        await settled(editor);
        const card = await form(editor);
        await waitFor(() => hasFocus(card, focus));
        expect(helpIn(editor.value), `${manifest.tag} ${kind}`).toEqual(before);
        expect(codes(editor), `${manifest.tag} ${kind}`).not.toContain('HELP_EMPTY');
        await type(field(card, focus), kind === 'hint' ? 'A hint.' : 'Some text.');
      }
      await settled(editor);
      expect(helpIn(editor.value), manifest.tag).toEqual(['hint', 'explanation', 'feedback:correct']);
      const shadow = await opened(editor);
      await press(shadow, 'Remove hint 1');
      await press(shadow, 'Remove the explanation');
      await press(shadow, 'Remove the feedback: Correct');
      await settled(editor);
      expect(helpIn(editor.value), manifest.tag).toEqual([]);
      expect(
        editor.authoring.validate(editor.value).issues.map((issue) => issue.code),
        manifest.tag,
      ).not.toContain('HELP_EMPTY');
    }
    // Every graded type in turn: about 6 s here, past the default 15 s on CI's slower browsers (three runs on 2026-12-06).
  }, 45_000);
});

describe('a formatted help text in the card', () => {
  it('says that a change there keeps only the text; after one the note goes and Cofnij brings the formatting back', async () => {
    const value = CHOICE.replace(
      '</astl-option></astl-choice>',
      '</astl-option><astl-hint><p>Jak <strong>rzymski</strong> bóg.</p></astl-hint><astl-explanation><p>Najbliżej Słońca.</p></astl-explanation></astl-choice>',
    );
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value });
    selectNode(editor, 'astl-choice');
    await settled(editor);
    const shadow = await opened(editor);
    const hint = field(shadow, 'hint-0') as HTMLTextAreaElement;
    expect(hint.value).toBe('Jak rzymski bóg.');
    const note = shadow.getElementById(hint.getAttribute('aria-describedby') ?? '');
    expect(text(note)).toBe('Ten tekst ma formatowanie. Zmiana w tym polu zostawi sam tekst.');
    // A plain text has no note.
    expect(field(shadow, 'explanation')?.hasAttribute('aria-describedby')).toBe(false);
    await expectNoSeriousViolations(
      root(kit(editor).inspector).querySelector('astl-help-form') as HTMLElement,
    );
    await type(hint, '!');
    await settled(editor);
    expect(editor.value).toContain('<astl-hint><p>Jak rzymski bóg.!</p></astl-hint>');
    await waitFor(() => !hint.hasAttribute('aria-describedby'));
    const undo = [
      ...root(kit(editor).toolbar).querySelectorAll<HTMLButtonElement>('[role="toolbar"] button'),
    ].find((b) => (b.getAttribute('aria-label') ?? text(b)) === 'Cofnij');
    await userEvent.click(undo as HTMLButtonElement);
    await settled(editor);
    await waitFor(() => editor.value.includes('<strong>rzymski</strong>'));
  });
});

describe('the menu', () => {
  it('puts help outside every interaction on the page, a box whose select sets the verdict', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: CHOICE });
    await caretAfter(editor, 'Tekst pod');
    await (await openMenu(editor)).addHelp('feedback');
    await settled(editor);
    expect(editor.value).toContain('</astl-choice>');
    expect(editor.value).toMatch(
      /<\/p><astl-feedback when="correct"><p><\/p><\/astl-feedback>|<astl-feedback when="correct"><p><\/p><\/astl-feedback>/,
    );
    expect(editor.value.indexOf('<astl-feedback')).toBeGreaterThan(editor.value.indexOf('</astl-choice>'));
    const box = surface(editor)?.querySelector<HTMLElement>('.astl-help-box[data-help="astl-feedback"]');
    const select = box?.querySelector('select') as HTMLSelectElement;
    expect(select.getAttribute('aria-label')).toBe('Dla wyniku');
    // Its select is the kit's control (its outline, corners and surface), compact as the surface's controls.
    const look = getComputedStyle(select);
    const frame = getComputedStyle(box as HTMLElement);
    expect(look.borderTopStyle).toBe('solid');
    expect(look.borderTopColor).toBe(frame.borderTopColor);
    expect(look.borderTopLeftRadius).toBe(frame.borderTopLeftRadius);
    expect(select.getBoundingClientRect().height).toBeGreaterThanOrEqual(24);
    expect(select.getBoundingClientRect().height).toBeLessThanOrEqual(28.5);
    // It draws its chevron itself, inset from the end as the card's selects do, with room before it.
    expect(selectChevron(select)?.end).toBeGreaterThanOrEqual(12);
    expect(selectChevron(select)?.room).toBeGreaterThanOrEqual(4);
    expect(selectChevron(select)?.centred).toBe(true);
    await userEvent.selectOptions(select, 'omitted');
    await settled(editor);
    expect(editor.value).toContain('<astl-feedback when="omitted">');
  });
});

describe('a help box on the page', () => {
  const KINDS = [
    ['hint', 'Usuń podpowiedź'],
    ['explanation', 'Usuń wyjaśnienie'],
    ['feedback', 'Usuń informację zwrotną'],
  ] as const;
  /** The page's help box of that kind, added from the menu where the cursor is (outside the question). */
  const add = async (editor: AstlEditor, kind: (typeof KINDS)[number][0]) => {
    await caretAfter(editor, 'Tekst pod');
    await (await openMenu(editor)).addHelp(kind);
    await settled(editor);
    const box = surface(editor)?.querySelector<HTMLElement>(`.astl-help-box[data-help="astl-${kind}"]`);
    if (box === null || box === undefined) throw new Error(`no ${kind} box`);
    return box;
  };

  it('goes with its "Usuń" button, and empty with Backspace or Delete, for each kind', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: CHOICE });
    const before = editor.value;
    for (const [kind, name] of KINDS) {
      const button = (await add(editor, kind)).querySelector<HTMLButtonElement>('.astl-help-remove');
      // A cross, named and with a tooltip by its task, a compact button and at least a 24 px target.
      expect(button?.getAttribute('aria-label'), kind).toBe(name);
      expect(button?.title, kind).toBe(name);
      expect(text(button), kind).toBe('');
      expect(button?.querySelector('svg[aria-hidden="true"]'), kind).not.toBeNull();
      expect(button?.getBoundingClientRect().height, kind).toBeGreaterThanOrEqual(24);
      expect(button?.getBoundingClientRect().width, kind).toBeGreaterThanOrEqual(24);
      await userEvent.click(button as HTMLButtonElement);
      await settled(editor);
      expect(editor.value, kind).toBe(before);
      for (const key of ['{Backspace}', '{Delete}']) {
        // In the empty box: its line, as an author clicks it.
        await userEvent.click((await add(editor, kind)).querySelector('.astl-help-content p') as HTMLElement);
        await userEvent.keyboard(key);
        await settled(editor);
        expect(editor.value, `${kind} ${key}`).toBe(before);
      }
    }
  });

  it('has a line to type in when empty, which says what to write there; typing fills it', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: CHOICE });
    for (const [kind, placeholder] of [
      ['hint', 'Napisz podpowiedź...'],
      ['explanation', 'Napisz wyjaśnienie...'],
      ['feedback', 'Napisz informację zwrotną...'],
    ] as const) {
      const line = (await add(editor, kind)).querySelector<HTMLElement>(
        '.astl-help-content > p',
      ) as HTMLElement;
      expect(line.dataset.placeholder, kind).toBe(placeholder);
      expect(getComputedStyle(line, '::before').content, kind).toBe(`"${placeholder}"`);
      expect(line.getBoundingClientRect().height, kind).toBeGreaterThan(10);
    }
    // Even a box the source has without a line gets one.
    editor.value = CHOICE.replace(
      '<p>Tekst pod pytaniem.</p>',
      '<p>Tekst pod pytaniem.</p><astl-hint></astl-hint>',
    );
    await settled(editor);
    const line = surface(editor)?.querySelector<HTMLElement>(
      '.astl-help-box[data-help="astl-hint"] .astl-help-content > p',
    ) as HTMLElement;
    expect(line.dataset.placeholder).toBe('Napisz podpowiedź...');
    await userEvent.click(line);
    await userEvent.keyboard('Pomyśl o kolejności.');
    await settled(editor);
    expect(editor.value).toContain('<astl-hint><p>Pomyśl o kolejności.</p></astl-hint>');
    expect(line.dataset.placeholder).toBeUndefined();
  });

  it('keeps a box with text on Backspace at its start: only its button takes it away', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: CHOICE });
    await add(editor, 'hint');
    await userEvent.keyboard('Zajrzyj do tabeli.');
    await caretBefore(editor, 'Zajrzyj');
    await userEvent.keyboard('{Backspace}');
    await settled(editor);
    expect(editor.value).toContain('<astl-hint><p>Zajrzyj do tabeli.</p></astl-hint>');
  });
});

describe('a placed interaction', () => {
  it('draws no help boxes, floated or not; its tab, with the tags, stays over its frame', async () => {
    await page.viewport(1280, 900);
    const { editor } = await mountEditor({
      value: `<astl-doc lang="en"><astl-choice id="q" style="float: inline-start; width: 40%; margin-inline-end: 16px">
        <astl-prompt>Pick one</astl-prompt><astl-option id="a" correct>A</astl-option><astl-option id="b">B</astl-option>
        <astl-hint><p>Not B.</p></astl-hint><astl-explanation><p>A is first.</p></astl-explanation></astl-choice>
        <p>Text beside the question, long enough to wrap around it and to go on below it as well.</p></astl-doc>`,
    });
    const frame = surface(editor)?.querySelector<HTMLElement>(
      '.astl-block[data-astl-position="start"]',
    ) as HTMLElement;
    const boxes = [...frame.querySelectorAll<HTMLElement>('.astl-help-box')];
    expect(boxes).toHaveLength(2);
    expect(boxes.filter((b) => b.checkVisibility())).toEqual([]);
    expect(tags(editor)).toEqual(['1 hint', 'Explanation']);
    const outer = frame.getBoundingClientRect();
    const tab = surface(editor)?.querySelector<HTMLElement>('.astl-frame-tab') as HTMLElement;
    expect(tab.getBoundingClientRect().left).toBeGreaterThanOrEqual(outer.left - 1);
    expect(tab.getBoundingClientRect().right).toBeLessThanOrEqual(outer.right + 1);
    expect(getComputedStyle(frame).float).not.toBe('none');
  });
});

describe('a question on the surface', () => {
  const QUESTION = `<astl-doc lang="en"><astl-page id="p1">
  <astl-choice id="q" points="2"><astl-prompt>Which city lies on the Thames?</astl-prompt>
    <astl-option id="london" correct>London</astl-option><astl-option id="paris">Paris</astl-option>
    <astl-hint cost="0.25"><p>It is in England.</p></astl-hint><astl-hint><p>It is the capital.</p></astl-hint>
    <astl-explanation><p>London grew up on the Thames.</p></astl-explanation>
    <astl-feedback when="incorrect"><p>Not that one.</p></astl-feedback></astl-choice>
  <p>Text under the question.</p>
</astl-page></astl-doc>`;

  it('draws none of its help: its tab says what it has, and each tag opens that help in the card, focused', async () => {
    const { editor } = await mountEditor({ value: QUESTION });
    expect(
      [...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-help-box') ?? [])].filter((b) =>
        b.checkVisibility(),
      ),
    ).toEqual([]);
    expect(tags(editor)).toEqual(['2 hints', 'Explanation', 'Feedback']);
    const tag = (name: string) =>
      [...(surface(editor)?.querySelectorAll<HTMLButtonElement>('.astl-frame-help') ?? [])].find(
        (b) => text(b) === name,
      ) as HTMLButtonElement;
    // Out of the Tab order, as the frame's position line is: the card is the keyboard's way.
    expect(tag('2 hints').tabIndex).toBe(-1);
    expect(tag('2 hints').title).toBe('Open in the card');
    for (const [name, focus] of [
      ['Explanation', 'explanation'],
      ['2 hints', 'hint-0'],
      ['Feedback', 'feedback-incorrect'],
    ] as const) {
      // From the text under the question: the press puts the cursor in it and opens its help there.
      await caretAfter(editor, 'Text under');
      await settled(editor);
      await userEvent.click(tag(name));
      await settled(editor);
      expect(editor.adapter?.getSelection()?.id, name).toBe('q');
      // The card it opens may be a new one (the cursor was outside every question): looked up each time.
      await waitFor(() =>
        hasFocus(root(kit(editor).inspector).querySelector('astl-help-form')?.shadowRoot, focus),
      );
      const shadow = await form(editor);
      expect(toggle(shadow).getAttribute('aria-expanded'), name).toBe('true');
    }
    // A host that shows its own inspector takes the request (the event's detail says the element and the part).
    const asked: unknown[] = [];
    editor.addEventListener('astl-help-open', (event) => {
      asked.push((event as CustomEvent).detail);
      event.preventDefault();
    });
    await caretAfter(editor, 'Text under');
    await settled(editor);
    await userEvent.click(tag('Feedback'));
    expect(asked).toEqual([{ element: 'q', part: 'feedback' }]);
    expectTargets(surface(editor) as HTMLElement, 'surface with tags', { buttons: 24, fields: 24 });
    await expectNoSeriousViolations(editor);
  });

  it('shows help an ungraded block holds, which the engine warns of, so its cross can take it away', async () => {
    const { editor } = await mountEditor({
      value:
        '<astl-doc lang="en"><astl-callout id="c"><p>A note.</p><astl-hint><p>Stray.</p></astl-hint></astl-callout></astl-doc>',
    });
    const box = surface(editor)?.querySelector<HTMLElement>('.astl-help-box') as HTMLElement;
    expect(box.checkVisibility()).toBe(true);
    expect(tags(editor)).toEqual([]);
    expect(codes(editor)).toContain('HELP_UNGRADED');
    await userEvent.click(box.querySelector('.astl-help-remove') as HTMLElement);
    await settled(editor);
    expect(editor.value).not.toContain('<astl-hint');
  });

  it('keeps its help in a copy and through undo, though no key reaches it on the surface', async () => {
    const { editor } = await mountEditor({ value: QUESTION });
    // A copy of the whole question, pasted under the text: its help goes with it.
    selectNode(editor, 'astl-choice');
    const view = tiptap(editor).view;
    const { dom } = view.serializeForClipboard(view.state.selection.content());
    await caretAfter(editor, 'under the question.');
    view.pasteHTML(dom.innerHTML);
    await settled(editor);
    expect(editor.value.match(/<astl-explanation>/g)).toHaveLength(2);
    expect(editor.value.match(/<astl-hint/g)).toHaveLength(4);
    // Delete at the end of the last option selects no hidden help box (none can be selected) and takes nothing.
    await caretAfter(editor, 'Paris');
    const before = editor.value;
    await userEvent.keyboard('{Delete}{Delete}');
    await settled(editor);
    expect(editor.value).toBe(before);
    // The card takes a hint away; undo brings it back.
    selectNode(editor, 'astl-choice');
    await settled(editor);
    const shadow = await opened(editor);
    await press(shadow, 'Remove hint 1');
    await settled(editor);
    expect(editor.value.match(/<astl-hint/g)).toHaveLength(3);
    const undo = [
      ...root(kit(editor).toolbar).querySelectorAll<HTMLButtonElement>('[role="toolbar"] button'),
    ].find((b) => (b.getAttribute('aria-label') ?? text(b)) === 'Undo');
    await userEvent.click(undo as HTMLButtonElement);
    await settled(editor);
    await waitFor(() => (editor.value.match(/<astl-hint/g)?.length === 4 ? true : null));
  });
});

describe('the card for each element', () => {
  it('is closed for each element until opened; a draft hint left empty goes without a trace', async () => {
    const value = CHOICE.replace(
      '<p>Tekst pod pytaniem.</p>',
      '<p>Tekst pod pytaniem.</p><astl-choice id="moon"><astl-prompt>Który to księżyc?</astl-prompt><astl-option id="luna" correct>Księżyc</astl-option><astl-option id="sun">Słońce</astl-option></astl-choice>',
    );
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value });
    selectNode(editor, 'astl-choice');
    await settled(editor);
    const shadow = await opened(editor);
    await press(shadow, 'Dodaj podpowiedź');
    await waitFor(() => hasFocus(shadow, 'hint-0'));
    expect(shadow.querySelector('li[data-draft]')).not.toBeNull();
    // The focus leaves the draft with no text: it goes, and nothing was written.
    (field(shadow, 'explanation') as HTMLTextAreaElement).focus();
    await waitFor(() => (field(shadow, 'hint-0') === null ? true : null));
    expect(editor.value).not.toContain('<astl-hint');
    // Another question's card starts closed.
    await caretAfter(editor, 'Który to');
    await settled(editor);
    const other = await form(editor);
    await waitFor(() => (toggle(other).getAttribute('aria-expanded') === 'false' ? true : null));
    expect(text(other.querySelector('[part~="help-summary"]'))).toBe('brak');
  });
});

describe("a task's help", () => {
  const TASK = `<astl-doc lang="pl"><astl-page id="p1">
  <astl-task id="t1" check>
    <astl-instruction>Uzupełnij wynik.</astl-instruction>
    <p>2 · 3 = <astl-gap id="a" variant="boxes" answer="6"></astl-gap></p>
    <p>Tekst w zadaniu.</p>
  </astl-task>
</astl-page></astl-doc>`;

  it('goes into the task from the menu, is kept through a round trip, and moves only into its questions', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: TASK });
    await caretAfter(editor, 'Tekst w');
    await (await openMenu(editor)).addHelp('hint');
    await settled(editor);
    const hint = editor.value.indexOf('<astl-hint');
    expect(hint).toBeGreaterThan(editor.value.indexOf('<astl-task'));
    expect(hint).toBeLessThan(editor.value.indexOf('</astl-task>'));
    const box = surface(editor)?.querySelector<HTMLElement>('.astl-help-box[data-help="astl-hint"]');
    expect(box).not.toBeNull();
    await type(box?.querySelector<HTMLElement>('.astl-help-content p') ?? null, 'Pomnóż 2 · 3.');
    await settled(editor);
    expect(editor.value).toMatch(/<astl-hint><p>Pomnóż 2 · 3\.<\/p><\/astl-hint>\s*<\/astl-task>/);
    expect(codes(editor)).not.toContain('TASK_HELP_UNCHECKED');
    // The task's questions are where it can move to.
    const move = box?.querySelector<HTMLSelectElement>('.astl-help-move');
    move?.dispatchEvent(new FocusEvent('focus'));
    const options = [...(move?.options ?? [])].filter((o) => o.value !== '').map(text);
    expect(options).toHaveLength(1);
    // Without the task's own Check its help could never show, and the editor says so.
    expect(editor.value).toMatch(/<astl-task id="t1" check(="")?>/);
    editor.value = editor.value.replace(/<astl-task id="t1" check(="")?>/, '<astl-task id="t1">');
    await settled(editor);
    expect(codes(editor)).toContain('TASK_HELP_UNCHECKED');
  });
});
