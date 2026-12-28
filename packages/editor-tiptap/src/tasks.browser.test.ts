/**
 * A task (`astl-task`) in the editor: "Task" in the Layout menu puts one in with a fresh id and the cursor in its
 * instruction, written in place; its number and stars are drawn in its gutter, counted as the engine counts them, and
 * its sub-tasks lettered; its card sets its number, difficulty, Check, colour and tags; the document's card how tasks
 * are numbered. Blocks go in it and move in and out of it, and its questions are its own Check's.
 */
import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import {
  caretAfter,
  caretBefore,
  focusCommandRun,
  kit,
  mountEditor,
  openMenu,
  settled,
  surface,
} from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const doc = (body: string, attributes = '') => `<astl-doc lang="en"${attributes}>${body}</astl-doc>`;
const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');
const tiptap = (editor: AstlEditor) => (surface(editor) as HTMLElement & { editor: Editor }).editor;
const tasks = (editor: AstlEditor) => [
  ...(surface(editor)?.querySelectorAll<HTMLElement>('astl-task') ?? []),
];
const numbers = (editor: AstlEditor) => tasks(editor).map((task) => task.getAttribute('number'));
const card = (editor: AstlEditor) => root(kit(editor).inspector);
const GAP = (id: string) => `<astl-gap id="${id}" answer="x"></astl-gap>`;
const CHOICE =
  '<astl-choice id="q"><astl-prompt>Pick</astl-prompt><astl-option id="a" correct="">Yes</astl-option><astl-option id="b">No</astl-option></astl-choice>';
const TASK = (id: string, inner: string, attributes = '') =>
  `<astl-task id="${id}"${attributes}><astl-instruction>Do ${id}.</astl-instruction>${inner}</astl-task>`;

async function insertTask(editor: AstlEditor): Promise<void> {
  const menu = await openMenu(editor, 'layouts');
  const button = root(menu).querySelector('[data-content="task"]') as HTMLElement;
  expect(text(button)).toContain('Task');
  await userEvent.click(button);
  await settled(editor);
}

describe('"Task" from the Layout menu', () => {
  it('goes in after the paragraph with the cursor, with a fresh id; its instruction written in place, Enter goes on', async () => {
    const { editor } = await mountEditor({
      value: doc(`${TASK('task-1', `<p>${GAP('g1')}</p>`)}<p>Before</p><p>After</p>`),
    });
    await caretAfter(editor, 'Before');
    const before = editor.value;
    await insertTask(editor);
    expect(body(editor)).toContain('<p>Before</p><astl-task id="task-2"><p></p></astl-task><p>After</p>');
    const instruction = tasks(editor)[1]?.querySelector('astl-instruction') as HTMLElement;
    expect(instruction.dataset.placeholder).toBe('Task instruction');
    await userEvent.keyboard('Fill in the gaps.{Enter}The sky is blue.');
    await settled(editor);
    expect(body(editor)).toContain(
      '<astl-task id="task-2"><astl-instruction>Fill in the gaps.</astl-instruction><p>The sky is blue.</p></astl-task>',
    );
    // Numbered after the task before it.
    expect(numbers(editor)).toEqual(['1', '2']);
    for (let i = 0; i < 3; i++) editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
  });

  it('goes after the task the cursor is in, never into it; and is named in Polish', async () => {
    const { editor } = await mountEditor({ value: doc(TASK('t1', '<p>Inside</p>')) });
    await caretAfter(editor, 'Inside');
    await insertTask(editor);
    expect(body(editor)).toMatch(
      /^<astl-task id="t1">.*<\/astl-task><astl-task id="task-1"><p><\/p><\/astl-task>/,
    );
    const pl = await mountEditor({ value: doc('<p>Before</p>'), attributes: { locale: 'pl' } });
    await caretAfter(pl.editor, 'Before');
    const menu = await openMenu(pl.editor, 'layouts');
    expect(text(root(menu).querySelector('[data-content="task"] .label'))).toBe('Zadanie');
  });
});

describe('a task on the surface', () => {
  it('round-trips; draws its number and stars in its gutter, its sub-tasks lettered with their levels; axe passes', async () => {
    const value = doc(
      TASK('t1', `<p>${GAP('g1')}</p>`) +
        '<astl-task id="t2" level="2" check=""><astl-instruction>Read.</astl-instruction><astl-tag icon="pair">in pairs</astl-tag>' +
        `<astl-subtask level="A"><p>${GAP('g2')}</p></astl-subtask><astl-subtask><p>${GAP('g3')}</p></astl-subtask></astl-task>`,
    );
    const { editor } = await mountEditor({ value, width: 1024 });
    expect(editor.value).toBe(value);
    expect(numbers(editor)).toEqual(['1', '2']);
    const second = tasks(editor)[1] as HTMLElement;
    expect(text(second.querySelector('.astl-task-number'))).toBe('2');
    expect(second.querySelectorAll('.astl-task-marks > svg')).toHaveLength(2);
    expect([...second.querySelectorAll('.astl-subtask-marker')].map(text)).toEqual(['a)A', 'b)']);
    // The gutter stands beside what the task holds.
    const gutter = (second.querySelector('.astl-task-gutter') as HTMLElement).getBoundingClientRect();
    const instruction = (second.querySelector('astl-instruction') as HTMLElement).getBoundingClientRect();
    expect(gutter.right).toBeLessThanOrEqual(instruction.left);
    await expectNoSeriousViolations(editor);
  });

  it('without an instruction keeps its content, with tags or not, when loaded and when its instruction is left empty', async () => {
    const value = doc(
      `<astl-task id="t1"><p>Read the text.</p></astl-task>` +
        `<astl-task id="t2"><astl-tag icon="pair">in pairs</astl-tag><p>${GAP('g1')}</p></astl-task><p>Before</p><p>After</p>`,
    );
    const { editor } = await mountEditor({ value });
    // Each task has its instruction to write in, empty and so not written: the source is as it was.
    expect(editor.value).toBe(value);
    expect(tasks(editor).map((task) => task.querySelector('astl-instruction') !== null)).toEqual([
      true,
      true,
    ]);
    // A task put in with its instruction left empty loads again as it was written.
    await caretAfter(editor, 'Before');
    await insertTask(editor);
    await userEvent.keyboard('{Enter}The sky is blue.');
    await settled(editor);
    const written = editor.value;
    expect(written).toContain('<astl-task id="task-1"><p>The sky is blue.</p></astl-task>');
    editor.value = written;
    await settled(editor);
    expect(editor.value).toBe(written);
  });

  it('numbers through the document, from its own number on, or not at all, as the document says', async () => {
    const pages = (attributes: string) =>
      doc(
        `<astl-page id="p1">${TASK('a', '<p>A</p>')}${TASK('b', '<p>B</p>')}</astl-page>` +
          `<astl-page id="p2">${TASK('c', '<p>C</p>', ' number="7"')}${TASK('d', '<p>D</p>')}</astl-page>`,
        attributes,
      );
    const { editor } = await mountEditor({ value: pages('') });
    expect(numbers(editor)).toEqual(['1', '2', '7', '8']);
    editor.value = pages(' task-numbering="doc"');
    await settled(editor);
    expect(numbers(editor)).toEqual(['1', '2', '7', '8']);
    editor.value = pages(' task-numbering="none"').replace(' number="7"', '');
    await settled(editor);
    expect(numbers(editor)).toEqual([null, null, null, null]);
  });
});

describe('the keys in a task', () => {
  it('Backspace at the start of its first line goes to the end of its instruction; Enter in it goes on in its tag', async () => {
    const { editor } = await mountEditor({
      value: doc(
        '<astl-task id="t1"><astl-instruction>Read</astl-instruction><astl-tag>pairs</astl-tag><p>Line</p></astl-task>',
      ),
    });
    await caretBefore(editor, 'Line');
    await userEvent.keyboard('{Backspace}!');
    await settled(editor);
    expect(body(editor)).toContain('<astl-tag>pairs!</astl-tag><p>Line</p>');
    await caretAfter(editor, 'Read');
    await userEvent.keyboard('{Enter}x');
    await settled(editor);
    expect(body(editor)).toContain('<astl-tag>xpairs!</astl-tag>');
  });

  it('Backspace takes an empty task away', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p>') });
    await caretAfter(editor, 'Before');
    await insertTask(editor);
    await focusCommandRun();
    await userEvent.keyboard('{Backspace}');
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p><p></p>');
  });
});

describe('the task in its card', () => {
  it('shows with the cursor in its text: its number, difficulty, Check, colour and tags, each written as set', async () => {
    const { editor } = await mountEditor({ value: doc(TASK('t1', `<p>A ${GAP('g1')}</p>`)) });
    await caretAfter(editor, 'Do t1');
    await settled(editor);
    expect(editor.adapter?.getSelection()).toEqual({ id: 't1', tag: 'astl-task' });
    const form = await waitFor(() => card(editor).querySelector('[data-name="level"]'));
    expect(text(card(editor).querySelector('h2'))).toContain('Task');
    await userEvent.selectOptions(form as HTMLSelectElement, '2');
    await settled(editor);
    await userEvent.click(card(editor).querySelector('input[data-name="check"]') as HTMLInputElement);
    await settled(editor);
    expect(body(editor)).toMatch(/^<astl-task id="t1" level="2" check="">/);
    expect(tasks(editor)[0]?.querySelectorAll('.astl-task-marks > svg')).toHaveLength(2);
  });

  it('adds tags right after its instruction from its card, each with its icon', async () => {
    const { editor } = await mountEditor({ value: doc(TASK('t1', `<p>A ${GAP('g1')}</p>`)) });
    await caretAfter(editor, 'Do t1');
    await settled(editor);
    const add = await waitFor(() =>
      card(editor).querySelector<HTMLButtonElement>('[data-tag="astl-tag"] [data-add]'),
    );
    await userEvent.click(add as HTMLButtonElement);
    await settled(editor);
    const field = await waitFor(() =>
      card(editor).querySelector<HTMLInputElement>('fieldset[data-tag="astl-tag"] input[data-item]'),
    );
    await userEvent.fill(field as HTMLInputElement, 'in pairs');
    await settled(editor);
    await waitFor(() => (body(editor).includes('<astl-tag>in pairs</astl-tag>') ? true : null));
    expect(body(editor)).toContain(
      '<astl-instruction>Do t1.</astl-instruction><astl-tag>in pairs</astl-tag><p>',
    );
    const icon = await waitFor(() =>
      card(editor).querySelector<HTMLSelectElement>('fieldset[data-tag="astl-tag"] select[data-index="0"]'),
    );
    await userEvent.selectOptions(icon as HTMLSelectElement, 'pair');
    await settled(editor);
    expect(body(editor)).toContain('<astl-tag icon="pair">in pairs</astl-tag>');
  });

  it("sets how tasks are numbered in the document's card", async () => {
    const { editor } = await mountEditor({
      value: doc(
        `<astl-page id="p1">${TASK('a', '<p>A</p>')}<p>Out</p></astl-page><astl-page id="p2">${TASK('b', '<p>B</p>')}</astl-page>`,
      ),
    });
    await caretAfter(editor, 'Out');
    await settled(editor);
    expect(numbers(editor)).toEqual(['1', '1']);
    const select = await waitFor(() =>
      card(editor).querySelector<HTMLSelectElement>('[data-name="task-numbering"]'),
    );
    await userEvent.selectOptions(select as HTMLSelectElement, 'doc');
    await settled(editor);
    expect(editor.value).toMatch(/^<astl-doc lang="en" task-numbering="doc">/);
    await waitFor(() => (numbers(editor).join() === '1,2' ? true : null));
  });

  it("gives a task a scratchpad of its own, and takes the exercise's away in the document's card", async () => {
    const { editor } = await mountEditor({ value: doc(`${TASK('a', '<p>A</p>')}<p>Out</p>`) });
    const field = (name: string) =>
      card(editor).querySelector<HTMLSelectElement>(`select[data-name="${name}"]`);
    const pick = async (name: string, value: string): Promise<void> => {
      await userEvent.selectOptions((await waitFor(() => field(name))) as HTMLSelectElement, value);
      await settled(editor);
    };
    await caretAfter(editor, 'Out');
    await settled(editor);
    await pick('scratchpad', 'off');
    expect(editor.value).toMatch(/^<astl-doc lang="en" scratchpad="off"><astl-task id="a">/);
    // No scratchpad at all: nothing to set of graphs on it.
    expect(field('scratchpad-graphs')).toBeNull();

    await caretAfter(editor, 'Do a');
    await settled(editor);
    const own = await waitFor(() =>
      card(editor).querySelector<HTMLInputElement>('input[data-name="scratchpad"]'),
    );
    await userEvent.click(own as HTMLInputElement);
    await settled(editor);
    expect(body(editor)).toMatch(/^<astl-task id="a" scratchpad="">/);

    await caretAfter(editor, 'Out');
    await settled(editor);
    await pick('scratchpad-graphs', 'off');
    // Both stay as the text changes.
    await caretAfter(editor, 'Out');
    await userEvent.keyboard('side');
    await settled(editor);
    expect(editor.value).toMatch(
      /^<astl-doc lang="en" scratchpad="off" scratchpad-graphs="off"><astl-task id="a" scratchpad="">.*Outside/s,
    );
    await pick('scratchpad', '');
    await pick('scratchpad-graphs', '');
    expect(editor.value).toMatch(/^<astl-doc lang="en"><astl-task id="a" scratchpad="">/);
  });
});

describe('blocks and a task', () => {
  it('a component goes in the task with the cursor; blocks move into a task and out of it', async () => {
    const { editor } = await mountEditor({ value: doc(TASK('t1', '<p>Inside</p>')) });
    await caretAfter(editor, 'Inside');
    editor.adapter?.insert(CHOICE);
    await settled(editor);
    expect(body(editor)).toBe(TASK('t1', `<p>Inside</p>${CHOICE}`));
    const block = { page: null, index: 1 };
    // Down from the task's last place: out of it.
    expect(editor.adapter?.moveBlock?.(block, 'down')).toBe(true);
    expect(body(editor)).toBe(`${TASK('t1', '<p>Inside</p>')}${CHOICE}`);
    expect(editor.adapter?.moveBlock?.(block, 'up')).toBe(true);
    expect(body(editor)).toBe(TASK('t1', `<p>Inside</p>${CHOICE}`));
  });

  it("a task's own help stays in it when the text around it goes out, with a line to write in", async () => {
    const hint = '<astl-hint><p>Look again.</p></astl-hint>';
    const { editor } = await mountEditor({
      value: doc(`${TASK('t1', `<p>One</p>${hint}`, ' check')}<p>After</p>`),
    });
    expect(editor.adapter?.moveBlock?.({ page: null, index: 0 }, 'up')).toBe(true);
    expect(body(editor)).toBe(`<p>One</p>${TASK('t1', `<p></p>${hint}`, ' check=""')}<p>After</p>`);
  });

  it("its questions are its own Check's: no automatic Check in it; without check, the automatic one is in it", async () => {
    const two = `<p>One ${GAP('g1')} two ${GAP('g2')}</p>`;
    const checked = await mountEditor({
      value: doc(`<astl-page id="p" check>${TASK('t1', two, ' check')}</astl-page>`),
    });
    await settled(checked.editor);
    expect(surface(checked.editor)?.querySelector('.astl-check-auto')).toBeNull();
    const plain = await mountEditor({ value: doc(`<astl-page id="p" check>${TASK('t2', two)}</astl-page>`) });
    const auto = await waitFor(() => surface(plain.editor)?.querySelector<HTMLElement>('.astl-check-auto'));
    expect(auto.closest('astl-task')).not.toBeNull();
    void tiptap;
  });
});
