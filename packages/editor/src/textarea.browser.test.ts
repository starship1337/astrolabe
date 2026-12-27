import type { EditorSelection } from '@astl/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { fixtures } from '../../components/src/testing/fixtures.js';
import { scanElements } from './scan.js';
import { authoringFor, engine } from './testing/kit.js';
import { createTextareaAdapter, type TextareaAdapter } from './textarea.js';

const authoring = authoringFor('pl');
const registered = new Set(engine.manifests.map((m) => m.tag));

const SOURCE = `<astl-doc lang="pl">
  <astl-page id="p1" label="Rozgrzewka">
    <p>Lis to <astl-gap id="g1" answer="ssak"><astl-alt>ssaki</astl-alt></astl-gap>.</p>
    <astl-choice id="q1">
      <astl-prompt>Kto pływa?</astl-prompt>
      <astl-option id="a" correct>Wydra</astl-option>
      <astl-option id="b">Kret</astl-option>
    </astl-choice>
  </astl-page>
</astl-doc>`;

const offset = (needle: string, delta = 0) => {
  const at = SOURCE.indexOf(needle);
  if (at < 0) throw new Error(`no ${needle}`);
  return at + delta;
};

let textarea: HTMLTextAreaElement;
let adapter: TextareaAdapter;

beforeEach(() => {
  textarea = document.createElement('textarea');
  textarea.setAttribute('aria-label', 'Source');
  textarea.rows = 6;
  textarea.style.cssText = 'inline-size: 600px; font: 14px/20px monospace';
  textarea.value = SOURCE;
  document.body.append(textarea);
  adapter = createTextareaAdapter(textarea);
});

afterEach(() => {
  adapter.destroy();
  document.body.replaceChildren();
});

function record(): { changes: number; selections: (EditorSelection | null)[] } {
  const seen = { changes: 0, selections: [] as (EditorSelection | null)[] };
  adapter.onChange(() => seen.changes++);
  adapter.onSelectionChange((s) => seen.selections.push(s));
  return seen;
}

describe('createTextareaAdapter', () => {
  it('reads and replaces the whole source', () => {
    const seen = record();
    expect(adapter.getSource()).toBe(SOURCE);
    adapter.setSource('<astl-doc lang="pl"></astl-doc>');
    expect(textarea.value).toBe('<astl-doc lang="pl"></astl-doc>');
    expect(seen.changes).toBe(1);
  });

  it('keeps the caret in place when a new source changes one spot, such as the document start tag', () => {
    const caret = SOURCE.indexOf('ssaki');
    textarea.setSelectionRange(caret, caret);
    const looked = SOURCE.replace('<astl-doc lang="pl">', '<astl-doc lang="pl" style-template="notebook">');
    adapter.setSource(looked);
    expect(textarea.value).toBe(looked);
    expect(textarea.selectionStart).toBe(looked.indexOf('ssaki'));
    adapter.setSource(SOURCE);
    expect(textarea.selectionStart).toBe(caret);
  });

  it('gets components by id, not pages or unknown ids', () => {
    expect(adapter.getElement('g1')).toBe(
      '<astl-gap id="g1" answer="ssak"><astl-alt>ssaki</astl-alt></astl-gap>',
    );
    expect(adapter.getElement('q1')).toMatch(/^<astl-choice id="q1">[\s\S]*<\/astl-choice>$/);
    expect(adapter.getElement('p1')).toBeNull();
    expect(adapter.getElement('a')).toBeNull();
    expect(adapter.getElement('nope')).toBeNull();
  });

  it('replaces one element and leaves every other character as it was', () => {
    const seen = record();
    const gap = adapter.getElement('g1') ?? '';
    const next = authoring.update(gap, { kind: 'attribute', name: 'answer', value: 'lis' });
    adapter.replaceElement('g1', next);
    expect(textarea.value).toBe(SOURCE.replace(gap, next));
    expect(seen.changes).toBe(1);
    adapter.replaceElement('nope', 'x');
    expect(seen.changes).toBe(1);
  });

  it('keeps a caret inside the replaced element inside it, and shifts later ones', () => {
    textarea.setSelectionRange(offset('answer="ssak"', 9), offset('answer="ssak"', 9));
    adapter.replaceElement('g1', '<astl-gap id="g1" answer="kot"></astl-gap>');
    expect(adapter.getSelection()).toEqual({ id: 'g1', tag: 'astl-gap' });
    expect(textarea.selectionStart).toBe(textarea.selectionEnd);
    const later = textarea.value.indexOf('Kto pływa');
    textarea.setSelectionRange(later, later);
    adapter.replaceElement('g1', '<astl-gap id="g1" answer="kotek"></astl-gap>');
    expect(textarea.value.slice(textarea.selectionStart, textarea.selectionStart + 9)).toBe('Kto pływa');
  });

  it('reports the component at the caret (its start counts, its end does not)', () => {
    const at = (position: number) => {
      textarea.setSelectionRange(position, position);
      return adapter.getSelection();
    };
    expect(at(offset('<astl-gap'))).toEqual({ id: 'g1', tag: 'astl-gap' });
    expect(at(offset('ssaki'))).toEqual({ id: 'g1', tag: 'astl-gap' });
    expect(at(offset('</astl-gap>', 11))).toBeNull();
    expect(at(offset('Wydra'))).toEqual({ id: 'q1', tag: 'astl-choice' });
    expect(at(offset('Lis to'))).toBeNull();
    expect(at(0)).toBeNull();
  });

  it('announces selection changes from keys and clicks, once per element', async () => {
    const seen = record();
    textarea.focus();
    textarea.setSelectionRange(offset('<astl-gap', -1), offset('<astl-gap', -1));
    await userEvent.keyboard('{ArrowRight}');
    await userEvent.keyboard('{ArrowRight}');
    expect(seen.selections).toEqual([{ id: 'g1', tag: 'astl-gap' }]);
    textarea.setSelectionRange(offset('Lis'), offset('Lis'));
    await userEvent.keyboard('{ArrowRight}');
    expect(seen.selections).toEqual([{ id: 'g1', tag: 'astl-gap' }, null]);
    await userEvent.click(textarea);
    expect(seen.selections.length).toBeGreaterThanOrEqual(2);
  });

  it('fires change while the author types', async () => {
    const seen = record();
    textarea.focus();
    textarea.setSelectionRange(offset('Lis to', 3), offset('Lis to', 3));
    await userEvent.keyboard('ek');
    expect(textarea.value).toContain('Lisek to');
    expect(seen.changes).toBe(2);
  });

  it('selects an element: focus, caret at its start, scrolled into view', () => {
    const long = SOURCE.replace('<astl-choice', `${'<p>.</p>\n'.repeat(80)}    <astl-choice`);
    adapter.setSource(long);
    const seen = record();
    adapter.select('q1');
    expect(document.activeElement).toBe(textarea);
    expect(textarea.selectionStart).toBe(long.indexOf('<astl-choice'));
    expect(textarea.selectionEnd).toBe(textarea.selectionStart);
    const line = long.slice(0, textarea.selectionStart).split('\n').length - 1;
    const top = line * 20;
    expect(top).toBeGreaterThanOrEqual(textarea.scrollTop);
    expect(top).toBeLessThan(textarea.scrollTop + textarea.clientHeight);
    expect(seen.selections).toEqual([{ id: 'q1', tag: 'astl-choice' }]);
    adapter.select('p1');
    expect(textarea.selectionStart).toBe(long.indexOf('<astl-page'));
  });

  it('inserts at the caret and selects what it inserted', () => {
    const seen = record();
    const caret = offset('Lis to ', 7);
    textarea.setSelectionRange(caret, caret);
    const gap = authoring.instantiate('astl-gap', adapter.getSource());
    adapter.insert(gap);
    expect(textarea.value).toBe(`${SOURCE.slice(0, caret)}${gap}${SOURCE.slice(caret)}`);
    expect(textarea.value.slice(textarea.selectionStart, textarea.selectionEnd)).toBe(gap);
    expect(adapter.getSelection()).toEqual({ id: 'gap-1', tag: 'astl-gap' });
    expect(seen).toEqual({ changes: 1, selections: [{ id: 'gap-1', tag: 'astl-gap' }] });
    // A second insert goes after the selected element instead of replacing it.
    adapter.insert('<astl-gap id="gap-2" answer=""></astl-gap>');
    expect(scanElements(textarea.value).map((e) => e.id)).toEqual(['p1', 'gap-1', 'gap-2', 'g1', 'q1']);
  });

  it('replaces selected text', () => {
    textarea.setSelectionRange(offset('Lis'), offset('Lis', 3));
    adapter.insert('<astl-gap id="x" answer="Lis"></astl-gap>');
    expect(textarea.value).toBe(SOURCE.replace('Lis to', '<astl-gap id="x" answer="Lis"></astl-gap> to'));
  });

  it('never inserts inside a tag, inside a component or outside the document', () => {
    const insertAt = (start: number, end = start) => {
      adapter.setSource(SOURCE);
      textarea.setSelectionRange(start, end);
      adapter.insert('<X>');
      return textarea.value.indexOf('<X>');
    };
    expect(insertAt(offset('label="', 2))).toBe(offset('label="Rozgrzewka">', 19));
    expect(insertAt(offset('<astl-gap'))).toBe(offset('<astl-gap'));
    expect(insertAt(offset('ssaki'))).toBe(offset('</astl-gap>', 11));
    expect(insertAt(offset('Wydra'))).toBe(offset('</astl-choice>', 14));
    expect(insertAt(offset('Lis'), offset('ssaki'))).toBe(offset('</astl-gap>', 11));
    expect(insertAt(offset('Lis'), offset('<astl-alt>', 3))).toBe(offset('</astl-gap>', 11));
    expect(insertAt(0)).toBe(offset('</astl-page>'));
    expect(insertAt(SOURCE.length)).toBe(offset('</astl-page>'));
  });

  it('selects and replaces a figure in an option, and inserts after the question the caret is in with it', () => {
    const figure = '<astl-figure id="f1">{"format":"drawing/3","items":[]}</astl-figure>';
    const source = SOURCE.replace('Wydra', `Wydra ${figure}`);
    adapter.setSource(source);
    const at = source.indexOf('drawing/3');
    textarea.setSelectionRange(at, at);
    expect(adapter.getSelection()).toEqual({ id: 'f1', tag: 'astl-figure' });
    expect(adapter.getElement('f1')).toBe(figure);
    const next = figure.replace('id="f1"', 'id="f1" alt="An otter"');
    adapter.replaceElement('f1', next);
    expect(textarea.value).toBe(source.replace(figure, next));
    expect(adapter.getSelection()).toEqual({ id: 'f1', tag: 'astl-figure' });
    // Beside it the caret is in the question.
    textarea.setSelectionRange(source.indexOf('Wydra'), source.indexOf('Wydra'));
    expect(adapter.getSelection()).toEqual({ id: 'q1', tag: 'astl-choice' });
    adapter.select('f1');
    adapter.insert('<X>');
    expect(textarea.value).toBe(source.replace(figure, next).replace('</astl-choice>', '</astl-choice><X>'));
  });

  it('splits, adds and joins pages in the source: the caret where each puts it, one change each', () => {
    const seen = record();
    textarea.setSelectionRange(offset('<astl-choice'), offset('<astl-choice'));
    expect(adapter.splitPage()).toBe('page-1');
    const split = SOURCE.replace(
      '\n    <astl-choice',
      '\n    </astl-page><astl-page id="page-1"><astl-choice',
    );
    expect(textarea.value).toBe(split);
    expect(textarea.selectionStart).toBe(split.indexOf('<astl-choice'));
    expect(adapter.getSelection()).toEqual({ id: 'q1', tag: 'astl-choice' });
    expect(seen.changes).toBe(1);
    expect(adapter.addPage('p1')).toBe('page-2');
    expect(textarea.value).toContain(
      '</astl-page><astl-page id="page-2"><p></p></astl-page><astl-page id="page-1">',
    );
    expect(textarea.value.slice(textarea.selectionStart - 3, textarea.selectionStart + 4)).toBe('<p></p>');
    expect(adapter.mergePage('page-2')).toBe(true);
    expect(adapter.mergePage('page-1')).toBe(true);
    expect(adapter.mergePage('p1')).toBe(false);
    expect(seen.changes).toBe(4);
    // Back to one page: what the two pages held, the empty paragraph of the added one too.
    expect(textarea.value).toBe(SOURCE.replace('\n    <astl-choice', '\n    <p></p><astl-choice'));
    // The caret where the joined page started: before the choice.
    expect(textarea.selectionStart).toBe(textarea.value.indexOf('<astl-choice'));
  });

  it('adds and deletes reference sheets in the source: the caret in the title, one change each', async () => {
    const seen = record();
    expect(adapter.addReference()).toBe('reference-1');
    const added = '<astl-reference id="reference-1" label=""><p></p></astl-reference>';
    expect(textarea.value).toBe(SOURCE.replace('</astl-doc>', `${added}</astl-doc>`));
    // What the author types next is the sheet's title.
    textarea.focus();
    await userEvent.keyboard('Ssaki');
    expect(textarea.value).toContain(
      '<astl-reference id="reference-1" label="Ssaki"><p></p></astl-reference>',
    );
    expect(seen.changes).toBe(6);
    // The caret is on no component there, and a sheet is no component to edit.
    expect(adapter.getSelection()).toBeNull();
    expect(adapter.getElement('reference-1')).toBeNull();
    expect(adapter.addReference('reference-1')).toBe('reference-2');
    adapter.select('reference-2');
    expect(textarea.selectionStart).toBe(textarea.value.indexOf('<astl-reference id="reference-2"'));
    expect(adapter.removeReference('reference-2')).toBe(true);
    expect(adapter.removeReference('reference-1')).toBe(true);
    // Everything back as written, but for the white space the first one stood after.
    expect(textarea.value).toBe(SOURCE.replace('</astl-page>\n', '</astl-page>'));
    expect(seen.changes).toBe(9);
    for (const id of ['reference-1', 'p1', 'q1']) expect(adapter.removeReference(id), id).toBe(false);
    expect(seen.changes).toBe(9);
  });

  it('inserts into a sheet at the caret, and from outside the document into its pages, not after the sheets', () => {
    const sheet = '<astl-reference id="r1" label="Ssaki"><p>Kret</p></astl-reference>';
    const insertAt = (source: string, at: number) => {
      adapter.setSource(source);
      textarea.setSelectionRange(at, at);
      adapter.insert('<X>');
      return textarea.value;
    };
    const paged = SOURCE.replace('</astl-doc>', `${sheet}</astl-doc>`);
    expect(insertAt(paged, paged.indexOf('</p></astl-reference>'))).toBe(
      paged.replace('<p>Kret', '<p>Kret<X>'),
    );
    expect(insertAt(paged, paged.length)).toBe(paged.replace('</astl-page>', '<X></astl-page>'));
    const loose = `<astl-doc lang="pl"><p>Lis.</p>${sheet}</astl-doc>`;
    expect(insertAt(loose, 0)).toBe(loose.replace(sheet, `<X>${sheet}`));
  });

  it('stops listening after destroy', async () => {
    const seen = record();
    adapter.destroy();
    textarea.focus();
    await userEvent.keyboard('x');
    expect(seen).toEqual({ changes: 0, selections: [] });
  });
});

describe.each(fixtures)('$id through the textarea adapter', (fixture) => {
  it('gets and replaces every component without touching the rest of the source', () => {
    adapter.setSource(fixture.source);
    for (const el of scanElements(fixture.source).filter((e) => registered.has(e.tag) && e.id !== null)) {
      const id = el.id ?? '';
      const html = fixture.source.slice(el.start, el.end);
      expect(adapter.getElement(id), id).toBe(html);
      const next = authoring.update(html, { kind: 'attribute', name: 'points', value: '5' });
      adapter.replaceElement(id, next);
      expect(textarea.value, id).toBe(
        fixture.source.slice(0, el.start) + next + fixture.source.slice(el.end),
      );
      adapter.replaceElement(id, html);
      expect(textarea.value, id).toBe(fixture.source);
    }
  });

  it('finds the element at every caret position inside it', () => {
    adapter.setSource(fixture.source);
    const elements = scanElements(fixture.source);
    // A figure in an option is an element of its own there.
    const figures = elements.filter((e) => e.tag === 'astl-figure');
    for (const el of elements.filter((e) => registered.has(e.tag) && e.id !== null)) {
      for (const position of [el.start, Math.floor((el.start + el.end) / 2), el.end - 1]) {
        textarea.setSelectionRange(position, position);
        const { id, tag } = figures.find((one) => one.start < position && position < one.end) ?? el;
        expect(adapter.getSelection(), `${el.id} at ${position}`).toEqual({ id, tag });
      }
    }
  });
});

describe('createTextareaAdapter and tasks', () => {
  const TASK =
    '<astl-doc lang="pl"><astl-task id="t1"><astl-instruction>Uzupełnij.</astl-instruction>' +
    '<p>Kot ma <astl-gap id="g1" answer="cztery"></astl-gap> łapy.</p></astl-task></astl-doc>';

  it('Given a caret in a gap in a task, Then the gap is the selection; in the task text, the task', () => {
    textarea.value = TASK;
    textarea.setSelectionRange(TASK.indexOf('answer'), TASK.indexOf('answer'));
    expect(adapter.getSelection()).toEqual({ id: 'g1', tag: 'astl-gap' });
    textarea.setSelectionRange(TASK.indexOf('Kot'), TASK.indexOf('Kot'));
    expect(adapter.getSelection()).toEqual({ id: 't1', tag: 'astl-task' });
    expect(adapter.getElement('t1')).toBe(
      TASK.slice(TASK.indexOf('<astl-task'), TASK.indexOf('</astl-doc>')),
    );
  });

  it('Given a caret in a task, When a snippet goes in, Then it stays at the caret, in the task', () => {
    textarea.value = TASK;
    const at = TASK.indexOf('</astl-task>');
    textarea.setSelectionRange(at, at);
    adapter.insert('<p>Nowy akapit.</p>');
    expect(textarea.value).toContain('łapy.</p><p>Nowy akapit.</p></astl-task>');
  });
});
