/**
 * The grading of an open answer in `<astl-editor>`: the "Grading" section of its card (the model answer, made with the
 * student's own board or text editor over the whole window; the criteria with their points and sum; the notes for the
 * grader), the surface (nothing of it drawn, and no key beside it takes it away), and the preview, which shows it only
 * after a check, as a student sees it.
 */
import { type PlayerElementApi, PlayerEvent } from '@astl/core';
import type { AstlPlayer } from '@astl/player';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { expectTargets, root, text, waitFor } from '../../editor/src/testing/kit.js';
import { drag, drawn, keys, press as pressOn, type WithBoard } from '../../player/src/testing/board.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import {
  caretAfter,
  caretBefore,
  kit,
  mountEditor,
  selectNode,
  settled,
  surface,
  tiptap,
} from './testing/editor.js';

beforeEach(async () => {
  await page.viewport(1280, 900);
});
afterEach(() => {
  document.body.replaceChildren();
});

const doc = (...questions: readonly string[]): string =>
  `<astl-doc lang="pl"><astl-page id="p1">\n  ${questions.join('\n  ')}\n  <p>Tekst pod pytaniem.</p>\n</astl-page></astl-doc>`;

const WORDS =
  '<astl-long-answer id="bieg"><astl-prompt>Dlaczego po biegu oddychasz szybciej?</astl-prompt></astl-long-answer>';
const FORMATTED =
  '<astl-long-answer id="trzy" tools="format formula"><astl-prompt>Uzasadnij, że suma dzieli się przez 3.</astl-prompt></astl-long-answer>';
const DRAWING =
  '<astl-drawing id="plan" rows="12"><astl-prompt>Narysuj odcinek i podpisz go.</astl-prompt></astl-drawing>';
/** A question as an author wrote it by hand: a model answer over several lines, a formatted criterion, a note. */
const WRITTEN = `<astl-long-answer id="bieg" tools="format"><astl-prompt>Dlaczego po biegu oddychasz szybciej?</astl-prompt>
    <astl-rubric points="3">
      <astl-criterion id="energia" points="2">Mięśnie potrzebują <strong>energii</strong></astl-criterion>
      <astl-criterion id="tlen">Do jej uwalniania potrzebny jest tlen</astl-criterion>
      <astl-model-answer>
        Mięśnie zużywają więcej energii:

        * potrzebny jest tlen,
        * **oddychamy** szybciej.
      </astl-model-answer>
      <astl-grader-note>Uznaj też odpowiedź o dwutlenku węgla.</astl-grader-note>
    </astl-rubric></astl-long-answer>`;

/** The grading in the card of the question at the cursor, once it is there. */
const form = (editor: AstlEditor): Promise<ShadowRoot> =>
  waitFor(() => {
    const shadow = root(kit(editor).inspector).querySelector('astl-rubric-form')?.shadowRoot;
    return shadow?.querySelector('section') ? shadow : null;
  });
/** Selects the first question of that type and gives its grading. */
async function grading(editor: AstlEditor, tag: string): Promise<ShadowRoot> {
  selectNode(editor, tag);
  await settled(editor);
  return form(editor);
}
type Field = HTMLTextAreaElement & HTMLInputElement;
const field = (shadow: ShadowRoot, name: string): Field =>
  shadow.querySelector(`[data-rubric="${name}"]`) as Field;
const focused = (shadow: ShadowRoot, name: string) =>
  waitFor(() =>
    shadow.activeElement !== null && shadow.activeElement === field(shadow, name) ? true : null,
  );
const buttonIn = (shadow: ShadowRoot, name: string): HTMLButtonElement | null =>
  [...shadow.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? text(b)) === name) ??
  null;
const press = async (shadow: ShadowRoot, name: string) => {
  const button = buttonIn(shadow, name);
  if (button === null) throw new Error(`no button "${name}"`);
  await userEvent.click(button);
};
/** Undoes the last step with the editor's toolbar (the student's tools, out of sight, have a button of that name too). */
const undo = async (editor: AstlEditor) => {
  [...root(kit(editor).toolbar).querySelectorAll<HTMLButtonElement>('[role="toolbar"] button')]
    .find((b) => (b.getAttribute('aria-label') ?? text(b)) === 'Cofnij')
    ?.click();
  await settled(editor);
};
/** The first question in the source. */
const question = (editor: AstlEditor): string =>
  /<astl-(long-answer|drawing|choice).*<\/astl-\1>/s.exec(editor.value)?.[0] ?? '';
const codes = (editor: AstlEditor) => editor.authoring.validate(editor.value).issues.map((i) => i.code);
/** The student's tool the card opened over the whole window. */
const opened = (shadow: ShadowRoot, tag: string): Promise<WithBoard> =>
  waitFor(() => {
    const element = shadow.querySelector<AstlPlayer>('.tool astl-player')?.renderRoot.querySelector(tag);
    return element?.shadowRoot?.querySelector('dialog[open]') ? (element as WithBoard) : null;
  });
/** Whether no window is open and the focus is back on the button that opened it. */
const back = async (shadow: ShadowRoot) => {
  await waitFor(() => (shadow.querySelector('.tool')?.hasAttribute('inert') ? true : null));
  await focused(shadow, 'model');
};
/** What the card shows of the model answer: the student's element with it, once it is drawn. */
const picture = (shadow: ShadowRoot): Promise<HTMLElement> =>
  waitFor(() => shadow.querySelector<HTMLElement>('.picture > *'));

describe('the card of an open answer', () => {
  it('takes a model answer, criteria with their sum and a note, and writes them after the prompt', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: doc(WORDS) });
    const shadow = await grading(editor, 'astl-long-answer');
    expect(text(shadow.querySelector('h3'))).toBe('Ocena');
    expect(text(shadow.querySelector('output'))).toBe('');
    // Several lines: what is typed stays as typed, and each is a line of the source.
    await userEvent.click(field(shadow, 'model'));
    await userEvent.keyboard('Mięśnie zużywają więcej energii.{Enter}Potrzebny jest tlen.');
    expect(field(shadow, 'model').value).toBe('Mięśnie zużywają więcej energii.\nPotrzebny jest tlen.');
    expect(codes(editor)).toContain('RUBRIC_NO_CRITERIA');
    // A new criterion has the focus and is in the source with its first text; Enter goes on to the next.
    await press(shadow, 'Dodaj kryterium');
    await focused(shadow, 'criterion-0');
    expect(editor.value).not.toContain('<astl-criterion');
    await userEvent.keyboard('Mięśnie potrzebują energii{Enter}');
    await focused(shadow, 'criterion-1');
    await userEvent.keyboard('Potrzebny jest tlen & oddech{Enter}');
    await focused(shadow, 'criterion-2');
    expect(editor.value.match(/<astl-criterion/g)).toHaveLength(2);
    // Left empty, the last row goes without a trace.
    await userEvent.fill(field(shadow, 'points-1'), '1.5');
    await userEvent.click(field(shadow, 'note'));
    await waitFor(() => (field(shadow, 'criterion-2') === null ? true : null));
    await userEvent.keyboard('Uznaj też inne słowa.');
    await settled(editor);
    expect(text(shadow.querySelector('output'))).toBe('Razem 2,5 pkt');
    expect(question(editor)).toBe(
      `<astl-long-answer id="bieg"><astl-prompt>Dlaczego po biegu oddychasz szybciej?</astl-prompt><astl-rubric points="2.5"><astl-criterion id="criterion-1" points="1">Mięśnie potrzebują energii</astl-criterion><astl-criterion id="criterion-2" points="1.5">Potrzebny jest tlen &amp; oddech</astl-criterion><astl-model-answer>
Mięśnie zużywają więcej energii.
Potrzebny jest tlen.</astl-model-answer><astl-grader-note>Uznaj też inne słowa.</astl-grader-note></astl-rubric></astl-long-answer>`,
    );
    expect(codes(editor)).toEqual([]);
  });

  it('takes a criterion away with its points, the focus on the one before; undo brings both back', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: doc(WRITTEN) });
    const before = editor.value;
    const shadow = await grading(editor, 'astl-long-answer');
    expect(text(shadow.querySelector('output'))).toBe('Razem 3 pkt');
    await press(shadow, 'Usuń kryterium 2');
    await focused(shadow, 'criterion-0');
    expect(text(shadow.querySelector('output'))).toBe('Razem 2 pkt');
    expect(question(editor)).toContain('<astl-rubric points="2"><astl-criterion id="energia" points="2">');
    expect(question(editor)).not.toContain('id="tlen"');
    await undo(editor);
    await waitFor(() => (field(shadow, 'criterion-1') === null ? null : true));
    expect(editor.value).toBe(before);
    expect(text(shadow.querySelector('output'))).toBe('Razem 3 pkt');
    // The last one goes too: the button that adds one has the focus then.
    await press(shadow, 'Usuń kryterium 1');
    await press(shadow, 'Usuń kryterium 1');
    await focused(shadow, 'add');
    expect(text(shadow.querySelector('output'))).toBe('');
    expect(question(editor)).toContain('<astl-rubric><astl-model-answer>');
  });

  it('is easy to hit, to read and to name, in a narrow card as well', async () => {
    for (const [width, theme] of [
      [1024, 'light'],
      [360, 'dark'],
    ] as const) {
      const { editor } = await mountEditor({
        attributes: { locale: 'pl' },
        value: doc(WRITTEN),
        width,
        theme,
      });
      const shadow = await grading(editor, 'astl-long-answer');
      await picture(shadow);
      expect([...shadow.querySelectorAll('li > textarea')].map((e) => e.getAttribute('aria-label'))).toEqual([
        'Kryterium 1',
        'Kryterium 2',
      ]);
      expectTargets(shadow, `grading at ${width}`, { buttons: 24 });
      const card = root(kit(editor).inspector).querySelector('.kit') as HTMLElement;
      expect(card.scrollWidth, `card at ${width}`).toBeLessThanOrEqual(card.clientWidth);
      await expectNoSeriousViolations(shadow.host);
      document.body.replaceChildren();
    }
  });

  it('has a drawing made on the student’s own board, and shows it as the student will see it', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: doc(DRAWING) });
    const shadow = await grading(editor, 'astl-drawing');
    expect(shadow.querySelector('.picture')).toBeNull();
    // Nothing of the author's own work on the board is told to the page.
    const heard: string[] = [];
    for (const type of Object.values(PlayerEvent)) document.addEventListener(type, () => heard.push(type));
    await press(shadow, 'Narysuj rozwiązanie');
    const board = await opened(shadow, 'astl-drawing');
    expect(text(board)).toBe('Narysuj odcinek i podpisz go.');
    // Each change is in the source at once, and the board goes on under it.
    await keys(board, 'L');
    await drag(board, [100, 100], [300, 100]);
    expect(question(editor)).toContain('<astl-model-answer>{"format":"drawing/1","items":[{"type":"line"');
    await drag(board, [100, 200], [300, 200]);
    expect(question(editor).match(/"type":"line"/g)).toHaveLength(2);
    await pressOn(board, 'Gotowe');
    await back(shadow);
    expect(text(field(shadow, 'model'))).toBe('Zmień rysunek');
    const copy = await picture(shadow);
    expect(copy.localName).toBe('astl-drawing');
    expect(drawn(copy as WithBoard)).toHaveLength(2);
    expect([...(copy.shadowRoot?.querySelectorAll('button') ?? [])].some((b) => b.checkVisibility())).toBe(
      false,
    );
    expect(shadow.querySelector('.picture')?.getAttribute('aria-label')).toBe('Przykładowe rozwiązanie');
    // A press on the picture opens the board again, with the drawing on it; Escape ends it too.
    await userEvent.click(shadow.querySelector('.picture') as HTMLElement);
    const again = await opened(shadow, 'astl-drawing');
    expect(drawn(again)).toHaveLength(2);
    await userEvent.keyboard('{Escape}');
    await back(shadow);
    expect(heard).toEqual([]);
  });

  it('opens the board in the sizes of a page, however dense the card is, and keeps its Escape from the host', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: doc(DRAWING) });
    const card = kit(editor).inspector;
    card.style.setProperty('--astl-target-min', '28px');
    card.style.setProperty('--astl-size-ui', '12px');
    const heard: string[] = [];
    card.addEventListener('keydown', ({ key }) => heard.push(key));
    const shadow = await grading(editor, 'astl-drawing');
    await press(shadow, 'Narysuj rozwiązanie');
    const board = await opened(shadow, 'astl-drawing');
    const done = [...(board.shadowRoot?.querySelectorAll('button') ?? [])].find((b) => text(b) === 'Gotowe');
    expect(done?.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    expect(getComputedStyle(done as HTMLElement).fontSize).toBe('16px');
    await userEvent.keyboard('{Escape}');
    await back(shadow);
    expect(heard).toEqual([]);
  });

  it('has formatted text written in the student’s own editor, from the keyboard alone', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: doc(FORMATTED) });
    const shadow = await grading(editor, 'astl-long-answer');
    field(shadow, 'model').focus();
    expect(text(field(shadow, 'model'))).toBe('Napisz rozwiązanie');
    await userEvent.keyboard('{Enter}');
    await opened(shadow, 'astl-long-answer');
    await waitFor(() => deepActiveElement()?.getAttribute('contenteditable') === 'true');
    await userEvent.keyboard('Suma to 3n + 3.{Enter}* dzieli się{Enter}przez 3');
    await userEvent.keyboard('{Escape}');
    await back(shadow);
    expect(question(editor)).toContain(
      '<astl-model-answer>\nSuma to 3n + 3.\n* dzieli się\n* przez 3</astl-model-answer>',
    );
    expect(text(field(shadow, 'model'))).toBe('Zmień tekst');
    const copy = await picture(shadow);
    // Its lists and formulas are drawn by a module of their own.
    await waitFor(() => copy.shadowRoot?.querySelector('li'));
    expect([...(copy.shadowRoot?.querySelectorAll('li') ?? [])].map(text)).toEqual(['dzieli się', 'przez 3']);
    expect(copy.shadowRoot?.querySelector('button, [contenteditable="true"]')).toBeNull();
  });

  it('has a drawing between the lines of a formatted answer, made and shown with the student’s own tools', async () => {
    const { editor } = await mountEditor({
      attributes: { locale: 'pl' },
      value: doc(FORMATTED.replace('format formula', 'format formula draw')),
    });
    const shadow = await grading(editor, 'astl-long-answer');
    await press(shadow, 'Napisz rozwiązanie');
    const answer = await opened(shadow, 'astl-long-answer');
    await waitFor(() => deepActiveElement()?.getAttribute('contenteditable') === 'true');
    await userEvent.keyboard('Liczby na osi:');
    await pressOn(answer, 'Rysunek');
    const sheet = await waitFor(() => answer.shadowRoot?.querySelector<WithBoard>('astl-drawing-sheet'));
    await waitFor(() => sheet.shadowRoot?.querySelector('.sheet') === sheet.shadowRoot?.activeElement);
    await keys(sheet, 'L');
    await drag(sheet, [40, 100], [340, 100]);
    await pressOn(sheet, 'Gotowe');
    await waitFor(() => deepActiveElement()?.getAttribute('contenteditable') === 'true');
    await userEvent.keyboard('Każda trzecia.{Escape}');
    await back(shadow);
    const line = '{"format":"drawing/1","items":[{"type":"line","from":[40,100],"to":[340,100]}]}';
    expect(question(editor)).toContain(
      `<astl-model-answer>\nLiczby na osi:\n${line}\nKażda trzecia.</astl-model-answer>`,
    );
    expect(codes(editor)).toEqual(['RUBRIC_NO_CRITERIA']);
    const copy = await picture(shadow);
    await waitFor(() => copy.shadowRoot?.querySelector('.drawn svg'));
    expect(copy.shadowRoot?.querySelector('.drawn [role="img"]')?.ariaLabel).toBe('Rysunek, 1 element');
    expect([...(copy.shadowRoot?.querySelectorAll('.text > p') ?? [])].map(text)).toEqual([
      'Liczby na osi:',
      'Każda trzecia.',
    ]);
    expect(copy.shadowRoot?.querySelector('button, [contenteditable="true"]')).toBeNull();
  });

  it('writes into the question it was opened for, whatever is selected meanwhile', async () => {
    const other = DRAWING.replace('plan', 'drugi').replace('Narysuj odcinek i podpisz go.', 'Narysuj koło.');
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: doc(DRAWING, other) });
    const shadow = await grading(editor, 'astl-drawing');
    await press(shadow, 'Narysuj rozwiązanie');
    const board = await opened(shadow, 'astl-drawing');
    editor.adapter?.select('drugi');
    await settled(editor);
    await keys(board, 'L');
    await drag(board, [100, 100], [300, 100]);
    expect(editor.adapter?.getElement('plan')).toContain('"type":"line"');
    expect(editor.adapter?.getElement('drugi')).not.toContain('astl-rubric');
    await pressOn(board, 'Gotowe');
    await waitFor(() => (shadow.querySelector('.tool')?.hasAttribute('inert') ? true : null));
    expect(shadow.querySelector('.picture')).toBeNull();
    expect(text(field(shadow, 'model'))).toBe('Narysuj rozwiązanie');
  });

  it('keeps the formatting of a criterion until its text is changed there, and says so', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: doc(WRITTEN) });
    const shadow = await grading(editor, 'astl-long-answer');
    const first = field(shadow, 'criterion-0');
    expect(first.value).toBe('Mięśnie potrzebują energii');
    const about = () => shadow.getElementById(first.getAttribute('aria-describedby') ?? '');
    expect(text(about())).toBe('Ten tekst ma formatowanie. Zmiana w tym polu zostawi sam tekst.');
    // Its points are not its text.
    await userEvent.fill(field(shadow, 'points-0'), '1');
    await userEvent.tab();
    await settled(editor);
    expect(question(editor)).toContain(
      '<astl-criterion id="energia" points="1">Mięśnie potrzebują <strong>energii</strong></astl-criterion>',
    );
    first.focus();
    first.setSelectionRange(first.value.length, first.value.length);
    await userEvent.keyboard('.');
    await settled(editor);
    expect(question(editor)).toContain(
      '<astl-criterion id="energia" points="1">Mięśnie potrzebują energii.</astl-criterion>',
    );
    expect(first.hasAttribute('aria-describedby')).toBe(false);
  });

  it('waits for the errors of the question before its tool opens; the criteria can be written all the same', async () => {
    const value = doc(DRAWING.replace(/<astl-prompt>.*<\/astl-prompt>/, ''));
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value });
    const shadow = await grading(editor, 'astl-drawing');
    const button = field(shadow, 'model');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(text(shadow.getElementById(button.getAttribute('aria-describedby') ?? ''))).toBe(
      'Najpierw popraw błędy w tym pytaniu.',
    );
    await userEvent.click(button, { force: true });
    await press(shadow, 'Dodaj kryterium');
    await focused(shadow, 'criterion-0');
    await userEvent.keyboard('Odcinek');
    await settled(editor);
    expect(question(editor)).toContain('>Odcinek</astl-criterion>');
    expect(shadow.querySelector('.tool')).toBeNull();
  });

  it('is not there for a question that takes none; one it has all the same goes with a button', async () => {
    const choice =
      '<astl-choice id="tlen"><astl-prompt>Czego potrzebujesz?</astl-prompt><astl-option id="a" correct>Tlenu</astl-option><astl-option id="b">Azotu</astl-option></astl-choice>';
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: doc(choice) });
    selectNode(editor, 'astl-choice');
    await settled(editor);
    expect(root(kit(editor).inspector).querySelector('astl-rubric-form')).toBeNull();
    const rubric = '<astl-rubric><astl-criterion id="k">Tlen</astl-criterion></astl-rubric>';
    // Another type of question, and a worked example of a type that takes one.
    for (const [tag, bare] of [
      ['astl-choice', choice],
      ['astl-long-answer', WORDS.replace('id="bieg"', 'id="bieg" example="Bo tak."')],
    ] as const) {
      editor.value = doc(bare);
      await settled(editor);
      const without = question(editor);
      editor.value = doc(bare.replace(/(<\/astl-(choice|long-answer)>)$/, `${rubric}$1`));
      await settled(editor);
      expect(codes(editor), tag).toContain('RUBRIC_NOT_OPEN');
      const shadow = await grading(editor, tag);
      expect(shadow.querySelectorAll('textarea, input'), tag).toHaveLength(0);
      expect(text(shadow.querySelector('section')), tag).toContain('To pytanie z niej nie korzysta');
      await press(shadow, 'Usuń ocenę');
      await settled(editor);
      expect(question(editor), tag).toBe(without);
    }
  });

  it('is in the card of the question alone, not in that of the task around it', async () => {
    const task = `<astl-task id="t"><astl-instruction>Odpowiedz.</astl-instruction>${WRITTEN}</astl-task>`;
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: doc(task) });
    await grading(editor, 'astl-long-answer');
    await caretAfter(editor, 'Odpowiedz');
    await settled(editor);
    const card = root(kit(editor).inspector);
    expect(text(card.querySelector('h2'))).toContain('Zadanie');
    expect(card.querySelector('astl-rubric-form')).toBeNull();
  });
});

describe('the surface', () => {
  it('draws nothing of it, and no key beside it takes it away or writes into it', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: doc(WRITTEN) });
    const before = editor.value;
    const asked = question(editor);
    // As the author wrote it, line by line.
    expect(asked).toContain(/<astl-rubric.*<\/astl-rubric>/s.exec(WRITTEN)?.[0]);
    const seen = surface(editor)?.innerText ?? '';
    for (const words of ['Mięśnie', 'tlen', 'dwutlenku', 'Ocena']) expect(seen, words).not.toContain(words);
    for (const [caret, needle, keys] of [
      [caretAfter, 'oddychasz szybciej?', ['{Delete}', '{Delete}']],
      [caretAfter, 'oddychasz szybciej?', ['{ArrowRight}', '{Backspace}']],
      [caretAfter, 'oddychasz szybciej?', ['{ArrowRight}', 'x']],
      [caretBefore, 'Tekst pod', ['{Backspace}']],
    ] as const) {
      editor.value = before;
      await settled(editor);
      await caret(editor, needle);
      for (const key of keys) {
        await userEvent.keyboard(key);
        // ProseMirror reads where the browser put the caret a task later.
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      await settled(editor);
      expect(question(editor), keys.join(', ')).toBe(asked);
    }
    // The prompt is still the author's to write, up to its end.
    editor.value = before;
    await settled(editor);
    await caretAfter(editor, 'oddychasz szybciej?');
    await userEvent.keyboard(' Wyjaśnij.');
    await settled(editor);
    expect(editor.value).toBe(before.replace('szybciej?', 'szybciej? Wyjaśnij.'));
  });

  it('keeps it in a copy, a move and undo, and lets it go with its question', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: doc(WRITTEN) });
    const before = editor.value;
    selectNode(editor, 'astl-long-answer');
    const { view } = tiptap(editor);
    const { dom } = view.serializeForClipboard(view.state.selection.content());
    await caretAfter(editor, 'Tekst pod pytaniem.');
    view.pasteHTML(dom.innerHTML);
    await settled(editor);
    expect(editor.value.match(/<astl-rubric points="3">/g)).toHaveLength(2);
    expect(editor.value.match(/<astl-grader-note>Uznaj też/g)).toHaveLength(2);
    await undo(editor);
    expect(editor.value).toBe(before);
    expect(editor.adapter?.moveBlock?.({ page: 'p1', index: 0 }, 'down')).toBe(true);
    await settled(editor);
    expect(editor.value.indexOf('<astl-rubric')).toBeGreaterThan(editor.value.indexOf('Tekst pod'));
    await undo(editor);
    expect(editor.value).toBe(before);
    selectNode(editor, 'astl-long-answer');
    await userEvent.keyboard('{Delete}');
    await settled(editor);
    expect(editor.value).not.toContain('astl-rubric');
    await undo(editor);
    expect(editor.value).toBe(before);
  });
});

describe('the preview', () => {
  it('shows nothing of it until the author compares there, as a student does; the notes never', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: doc(WRITTEN) });
    const { preview } = kit(editor);
    await preview.refresh();
    const page = (preview.player as AstlPlayer).shadowRoot as ShadowRoot;
    const shown = () => text(page.querySelector('[part~="rubric"]'));
    const compare = await waitFor(() => page.querySelector<HTMLButtonElement>('[part~="rubric-button"]'));
    expect(text(compare)).toBe('Porównaj z rozwiązaniem');
    const element = page.querySelector('astl-long-answer') as HTMLElement & PlayerElementApi;
    element.shadowRoot?.querySelector<HTMLElement>('[contenteditable="true"]')?.focus();
    await userEvent.keyboard('Bo potrzebuję tlenu.');
    expect(shown()).not.toContain('Mięśnie');
    await userEvent.click(compare);
    await waitFor(() => page.querySelectorAll('[part~="criterion"]').length === 2);
    expect(shown()).toContain('Mięśnie potrzebują energii');
    expect(shown()).not.toContain('dwutlenku');
  });
});
