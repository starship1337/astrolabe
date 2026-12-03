/**
 * Help for students in `<astl-editor>`: the "Help for students" section of a graded element's card (hints with their
 * cost and order, the explanation, the feedback texts), the menu's "Hint", "Explanation" and "Feedback" (into the
 * interaction at the cursor, else onto the page), labelled boxes on the surface that stay inside a placed component,
 * and the preview playing them in practice.
 */
import { PRACTICE_POLICY } from '@astl/core';
import type { AstlPlayer } from '@astl/player';
import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { builtInEditors } from '../../components/src/editors.js';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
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
  it('adds two hints, a 25% cost, the explanation and "Dobrze" and "Źle": in order in the card, boxes on the page, in the source', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: CHOICE });
    selectNode(editor, 'astl-choice');
    await settled(editor);
    const shadow = await form(editor);
    expect(text(shadow.querySelector('h3'))).toBe('Pomoc dla ucznia');
    // From the card, then from the menu: the menu adds to the interaction at the cursor and focuses its field.
    await press(shadow, 'Dodaj podpowiedź');
    await type(field(shadow, 'hint-0'), 'Najmniejsza planeta.');
    selectNode(editor, 'astl-choice');
    await (await openMenu(editor)).addHelp('hint');
    await settled(editor);
    await waitFor(() => field(shadow, 'hint-1'));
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
    // The card lists the hints in order; the surface shows each under the interaction, labelled.
    expect([...shadow.querySelectorAll('li label[for^="hint-"]')].map(text)).toEqual([
      'Podpowiedź 1',
      'Podpowiedź 2',
    ]);
    const boxes = [...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-help-box') ?? [])];
    // Each head says what the box is, its select the cost or the verdict.
    const head = (b: HTMLElement) => [
      text(b.querySelector('.astl-help-head span')),
      b.querySelector('select')?.selectedOptions[0]?.text ?? '',
    ];
    expect(boxes.map(head)).toEqual([
      ['Podpowiedź', 'Bez kosztu'],
      ['Podpowiedź', '-25%'],
      ['Wyjaśnienie', ''],
      ['Informacja zwrotna', 'Dobrze'],
      ['Informacja zwrotna', 'Źle'],
    ]);
    // Their selects are the kit's controls (its outline, corners and surface), at least 44 px high.
    const select = boxes[0]?.querySelector('select') as HTMLSelectElement;
    const look = getComputedStyle(select);
    const box = getComputedStyle(boxes[0] as HTMLElement);
    expect(look.borderTopStyle).toBe('solid');
    expect(look.borderTopColor).toBe(box.borderTopColor);
    expect(look.borderTopLeftRadius).toBe(box.borderTopLeftRadius);
    expect(select.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    // It draws its chevron itself, inset from the end as the card's selects do, with room before it.
    expect(selectChevron(select)?.end).toBeGreaterThanOrEqual(12);
    expect(selectChevron(select)?.room).toBeGreaterThanOrEqual(4);
    expect(selectChevron(select)?.centred).toBe(true);
    await expectNoSeriousViolations(
      root(kit(editor).inspector).querySelector('astl-help-form') as HTMLElement,
    );
    // "W górę" swaps them, in the source too.
    await press(shadow, 'Przenieś podpowiedź 2 w górę');
    await settled(editor);
    expect(editor.value.indexOf('cost="0.25"')).toBeLessThan(editor.value.indexOf('Najmniejsza planeta.'));
    // The preview plays them in practice.
    const { preview } = kit(editor);
    await preview.refresh();
    const player = preview.player as AstlPlayer;
    await waitFor(() => player.shadowRoot?.querySelector('.astl-help button'));
    expect(text(player.shadowRoot?.querySelector('.astl-help button') ?? null)).toBe('Podpowiedź 1 z 2');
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
    expect(text(preview.player?.shadowRoot?.querySelector('.astl-help button') ?? null)).toBe(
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

  it('takes away every kind of help of every graded type, an empty one the menu added too', async () => {
    const { editor } = await mountEditor({ value: '<astl-doc lang="en"><p>Start.</p></astl-doc>' });
    for (const { manifest } of builtInEditors.filter((d) => d.manifest.graded === true)) {
      const element = editor.authoring.instantiate(manifest.tag, editor.value);
      editor.value =
        manifest.display === 'inline'
          ? `<astl-doc lang="en"><p>A line with ${element} in it.</p></astl-doc>`
          : `<astl-doc lang="en">${element}</astl-doc>`;
      await settled(editor);
      // From the menu, left empty: a hint, the explanation and a feedback text.
      for (const kind of ['hint', 'explanation', 'feedback'] as const) {
        selectNode(editor, manifest.tag);
        await (await openMenu(editor)).addHelp(kind);
        await settled(editor);
      }
      expect(helpIn(editor.value), manifest.tag).toEqual(['hint', 'explanation', 'feedback:correct']);
      const shadow = await form(editor);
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
  });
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
    const shadow = await form(editor);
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
      expect(button?.getAttribute('aria-label'), kind).toBe(name);
      expect(text(button), kind).toBe('Usuń');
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
  it('keeps its help boxes inside its frame, floated or not', async () => {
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
    const outer = frame.getBoundingClientRect();
    const boxes = [...frame.querySelectorAll<HTMLElement>('.astl-help-box')];
    expect(boxes).toHaveLength(2);
    for (const box of boxes) {
      const r = box.getBoundingClientRect();
      expect(r.left).toBeGreaterThanOrEqual(outer.left - 1);
      expect(r.right).toBeLessThanOrEqual(outer.right + 1);
      expect(r.bottom).toBeLessThanOrEqual(outer.bottom + 1);
    }
    expect(getComputedStyle(frame).float).not.toBe('none');
  });
});
