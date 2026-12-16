/**
 * `EditorAdapter.style` over TipTap, as a toolbar and a form use it: marks over mixed spans, one span per run, a named
 * style on a span or a block, one class at a time, the picture at the cursor, targets from the inside out, rules, a
 * layout, each one undo step.
 */
import type { EditorStyles } from '@astl/core';
import { MAX_STYLE_RULES } from '@astl/core/declarations';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { AstlEditor } from './element.js';
import { caretAfter, mountEditor, selectNode, selectText, settled } from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');
const styles = (editor: AstlEditor) => editor.adapter?.style as EditorStyles;

describe('text', () => {
  it('sets declarations on two words of a paragraph, one undo step, in the source', async () => {
    const { editor } = await mountEditor({
      value: '<astl-doc lang="en"><p>One two three four</p></astl-doc>',
    });
    selectText(editor, 'two', 'three');
    expect(styles(editor).state().hasSelection).toBe(true);
    expect(styles(editor).setText({ 'font-size': '18px', color: '#2f56d9' })).toBe(true);
    expect(body(editor)).toBe(
      '<p>One <span style="font-size: 18px; color: rgb(47, 86, 217);">two three</span> four</p>',
    );
    expect(styles(editor).state().text).toEqual({ 'font-size': '18px', color: '#2f56d9' });
    editor.adapter?.undo?.();
    expect(body(editor)).toBe('<p>One two three four</p>');
  });

  const MIXED: readonly {
    readonly name: string;
    readonly source: string;
    readonly select: readonly [string, string?];
    readonly changes: Readonly<Record<string, string | null>>;
    readonly expected: string;
  }[] = [
    {
      name: 'over a span and plain text: one span per run, the property in each',
      source: '<p>a <span style="color: #111111">red</span> plain b</p>',
      select: ['red', 'plain'],
      changes: { 'font-size': '18px' },
      expected:
        '<p>a <span style="color: rgb(17, 17, 17); font-size: 18px;">red</span><span style="font-size: 18px;"> plain</span> b</p>',
    },
    {
      name: 'nested spans become one, the inner value of a property winning',
      source:
        '<p><span style="color: #111111"><span style="color: #222222; font-size: 12px">x</span></span></p>',
      select: ['x'],
      changes: { 'font-weight': '700' },
      expected: '<p><span style="color: rgb(34, 34, 34); font-size: 12px; font-weight: 700;">x</span></p>',
    },
    {
      name: 'a language stays when its style goes, on the part selected',
      source: '<p><span lang="fr" style="color: #111111">bonjour monde</span></p>',
      select: ['monde'],
      changes: { color: null },
      expected:
        '<p><span lang="fr" style="color: rgb(17, 17, 17);">bonjour </span><span lang="fr">monde</span></p>',
    },
    {
      name: 'a span left with nothing goes',
      source: '<p>a <span style="color: #111111">b</span> c</p>',
      select: ['b'],
      changes: { color: null },
      expected: '<p>a b c</p>',
    },
    {
      name: 'what the allow-list refuses is never written',
      source: '<p>word</p>',
      select: ['word'],
      changes: { position: 'fixed', color: 'url(x)', 'font-size': '18px' },
      expected: '<p><span style="font-size: 18px;">word</span></p>',
    },
    {
      name: 'marks stay around the span',
      source: '<p><strong>bold</strong> then</p>',
      select: ['bold'],
      changes: { color: '#111111' },
      expected: '<p><strong><span style="color: rgb(17, 17, 17);">bold</span></strong> then</p>',
    },
  ];
  it.each(MIXED)('$name', async ({ source, select, changes, expected }) => {
    const { editor } = await mountEditor({ value: `<astl-doc lang="en">${source}</astl-doc>` });
    selectText(editor, ...select);
    styles(editor).setText(changes);
    expect(body(editor)).toBe(expected);
    // The source reads back the same: a fixpoint, one step back to the start.
    const printed = editor.value;
    editor.value = printed;
    await settled(editor);
    expect(editor.value).toBe(printed);
  });

  it('says what differs across the selection as mixed', async () => {
    const { editor } = await mountEditor({
      value:
        '<astl-doc lang="en"><p><span style="color: #111111; font-size: 12px">a</span> <span style="color: #222222; font-size: 12px">b</span></p></astl-doc>',
    });
    selectText(editor, 'a', 'b');
    const { text, mixed } = styles(editor).state();
    expect(mixed).toContain('color');
    expect(text.color).toBeUndefined();
  });

  it('with only a cursor, sets what is typed next and changes nothing yet', async () => {
    const { editor } = await mountEditor({ value: '<astl-doc lang="en"><p>Start</p></astl-doc>' });
    await caretAfter(editor, 'Start');
    expect(styles(editor).state().hasSelection).toBe(false);
    styles(editor).setText({ color: '#111111' });
    expect(body(editor)).toBe('<p>Start</p>');
    expect(styles(editor).state().text.color).toBe('#111111');
    await userEvent.keyboard('more');
    expect(body(editor)).toBe('<p>Start<span style="color: rgb(17, 17, 17);">more</span></p>');
  });
});

const NAMED =
  '<astl-doc lang="en"><astl-style name="note" label="Note" style="padding: 8px"></astl-style>' +
  '<astl-style name="big" label="Big" style="font-size: 24px"></astl-style>' +
  '<p>One two</p></astl-doc>';

describe('named styles', () => {
  it('goes on a span, in the place of another; null clears it', async () => {
    const { editor } = await mountEditor({ value: NAMED });
    selectText(editor, 'two');
    styles(editor).setClass('text', 'note');
    expect(body(editor)).toContain('<p>One <span class="note">two</span></p>');
    expect(styles(editor).state().textClass).toBe('note');
    styles(editor).setClass('text', 'big');
    expect(body(editor)).toContain('<p>One <span class="big">two</span></p>');
    styles(editor).setClass('text', null);
    expect(body(editor)).toContain('<p>One two</p>');
  });

  it('goes on the block, in the place of another; one undo step; a reserved name is refused', async () => {
    const { editor } = await mountEditor({ value: NAMED });
    await caretAfter(editor, 'One');
    expect(styles(editor).state().targets[0]).toEqual({
      kind: 'block',
      tag: 'p',
      style: '',
      className: null,
    });
    styles(editor).setClass('block', 'note');
    expect(body(editor)).toContain('<p class="note">One two</p>');
    styles(editor).setClass('block', 'big');
    expect(body(editor)).toContain('<p class="big">One two</p>');
    expect(styles(editor).setClass('block', 'astl-frame')).toBe(false);
    editor.adapter?.undo?.();
    expect(body(editor)).toContain('<p class="note">One two</p>');
  });

  describe("with a ready style's rule", () => {
    const TIP = { name: 'tip', label: 'Tip', style: 'background-color: #e7f6ec; padding: 12px 16px' };
    const RULE =
      '<astl-style name="tip" label="Tip" style="background-color: #e7f6ec; padding: 12px 16px"></astl-style>';
    const PLAIN = '<astl-doc lang="en"><p>One two</p></astl-doc>';

    it('adds the rule with the class, on a block and on text, one undo step taking both', async () => {
      const { editor } = await mountEditor({ value: PLAIN });
      await caretAfter(editor, 'One');
      expect(styles(editor).setClass('block', 'tip', TIP)).toBe(true);
      expect(body(editor)).toBe(`${RULE}<p class="tip">One two</p>`);
      editor.adapter?.undo?.();
      expect(body(editor)).toBe('<p>One two</p>');
      selectText(editor, 'two');
      expect(styles(editor).setClass('text', 'tip', TIP)).toBe(true);
      expect(body(editor)).toBe(`${RULE}<p>One <span class="tip">two</span></p>`);
      editor.adapter?.undo?.();
      expect(body(editor)).toBe('<p>One two</p>');
    });

    it("keeps the document's own rule of its name; refuses another name, nothing to style and a rule past the limit", async () => {
      const own = '<astl-style name="tip" label="Mine" style="color: #111111"></astl-style>';
      const { editor } = await mountEditor({ value: `<astl-doc lang="en">${own}<p>One two</p></astl-doc>` });
      await caretAfter(editor, 'One');
      expect(styles(editor).setClass('block', 'tip', TIP)).toBe(true);
      expect(body(editor)).toBe(`${own}<p class="tip">One two</p>`);
      expect(styles(editor).setClass('block', 'note', TIP)).toBe(false);
      expect(styles(editor).setClass('column', 'tip', TIP)).toBe(false);
      expect(body(editor)).toBe(`${own}<p class="tip">One two</p>`);

      document.body.replaceChildren();
      const full = Array.from(
        { length: MAX_STYLE_RULES },
        (_, i) => `<astl-style name="s${i}" style="padding: 1px"></astl-style>`,
      ).join('');
      const { editor: crowded } = await mountEditor({
        value: `<astl-doc lang="en">${full}<p>One two</p></astl-doc>`,
      });
      await caretAfter(crowded, 'One');
      const before = crowded.value;
      expect(styles(crowded).setClass('block', 'tip', TIP)).toBe(false);
      expect(crowded.value).toBe(before);
    });
  });
});

const PICTURE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

describe('the picture at the cursor', () => {
  const FIGURE = `<figure><img src="${PICTURE}" alt="A dot"><figcaption>Under the dot</figcaption></figure>`;

  it('says the address and the alt text of the one selected, or of the figure selected or with the cursor', async () => {
    const { editor } = await mountEditor({
      value: `<astl-doc lang="en"><p>Text <img src="${PICTURE}" alt=""> and <img src="${PICTURE}"> more</p>${FIGURE}</astl-doc>`,
    });
    const picture = () => styles(editor).picture?.();
    await caretAfter(editor, 'Text');
    expect(picture()).toBeNull();
    // Decorative; then one without an alt text.
    await caretAfter(editor, 'Text ');
    await userEvent.keyboard('{ArrowRight}');
    expect(picture()).toEqual({ src: PICTURE, alt: '' });
    await caretAfter(editor, ' and ');
    await userEvent.keyboard('{ArrowRight}');
    expect(picture()).toEqual({ src: PICTURE, alt: null });
    await caretAfter(editor, 'Under');
    expect(picture()).toEqual({ src: PICTURE, alt: 'A dot' });
    selectNode(editor, 'astl-figure');
    expect(picture()).toEqual({ src: PICTURE, alt: 'A dot' });
    await caretAfter(editor, ' more');
    expect(picture()).toBeNull();
  });

  it('gives it another alt text, one undo step, and keeps the rest of it and the cursor', async () => {
    const value = `<p>Text <img src="${PICTURE}" alt="A dot" width="8" height="8" class="small" style="width: 40%;"> more</p>${FIGURE}`;
    const { editor } = await mountEditor({ value: `<astl-doc lang="en">${value}</astl-doc>` });
    await caretAfter(editor, 'Text ');
    await userEvent.keyboard('{ArrowRight}');
    expect(styles(editor).editPicture?.({ alt: 'A small dot' })).toBe(true);
    const edited = value.replace('alt="A dot"', 'alt="A small dot"');
    expect(body(editor)).toBe(edited);
    expect(styles(editor).picture?.()?.alt).toBe('A small dot');
    // The one it has: nothing to undo.
    expect(styles(editor).editPicture?.({ alt: 'A small dot' })).toBe(false);
    await caretAfter(editor, 'Under');
    expect(styles(editor).editPicture?.({ alt: '' })).toBe(true);
    expect(body(editor)).toBe(edited.replace('alt="A dot"', 'alt=""'));
    expect(styles(editor).picture?.()).toEqual({ src: PICTURE, alt: '' });
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(edited);
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(value);
    // No picture at the cursor, no change.
    await caretAfter(editor, 'Text');
    expect(styles(editor).editPicture?.({ alt: 'Lost' })).toBe(false);
    expect(body(editor)).toBe(value);
  });
});

describe('targets', () => {
  it('names what the cursor is in, from the inside out', async () => {
    const { editor } = await mountEditor({
      value:
        '<astl-doc lang="en"><astl-columns style="gap: 8px"><astl-column style="flex-grow: 2"><p>In a column</p>' +
        '<astl-choice id="q1"><astl-prompt>Which?</astl-prompt><astl-option id="a" correct="">An owl</astl-option><astl-option id="b">A mole</astl-option></astl-choice>' +
        '</astl-column><astl-column><figure><img src="' +
        PICTURE +
        '" alt="A dot"><figcaption>Caption</figcaption></figure></astl-column></astl-columns></astl-doc>',
    });
    const kinds = () =>
      styles(editor)
        .state()
        .targets.map((t) => `${t.kind}:${t.tag}`);
    await caretAfter(editor, 'In a');
    expect(kinds()).toEqual(['block:p', 'column:astl-column', 'layout:astl-columns']);
    expect(styles(editor).state().targets[1]?.style).toBe('flex-grow: 2');
    await caretAfter(editor, 'An');
    expect(kinds()).toEqual([
      'block:astl-option',
      'component:astl-choice',
      'column:astl-column',
      'layout:astl-columns',
    ]);
    await caretAfter(editor, 'Cap');
    expect(kinds()).toEqual([
      'block:figcaption',
      'figure:figure',
      'picture:img',
      'column:astl-column',
      'layout:astl-columns',
    ]);
  });

  it('sets a style on a column and a layout, in place, one undo step each', async () => {
    const { editor } = await mountEditor({
      value:
        '<astl-doc lang="en"><astl-columns><astl-column><p>A</p></astl-column><astl-column><p>B</p></astl-column></astl-columns></astl-doc>',
    });
    await caretAfter(editor, 'A');
    styles(editor).setTarget('column', { 'flex-grow': '2' });
    styles(editor).setTarget('layout', { gap: '24px' });
    expect(body(editor)).toBe(
      '<astl-columns style="gap: 24px;"><astl-column style="flex-grow: 2;"><p>A</p></astl-column><astl-column><p>B</p></astl-column></astl-columns>',
    );
    editor.adapter?.undo?.();
    expect(body(editor)).toContain('<astl-columns><astl-column style="flex-grow: 2;">');
    editor.adapter?.undo?.();
    expect(body(editor)).toContain('<astl-columns><astl-column><p>A</p>');
  });

  it('sets a style on a component and replaces it from the own field, keeping its class', async () => {
    const { editor } = await mountEditor({
      value:
        '<astl-doc lang="en"><astl-style name="note" label="Note" style="padding: 8px"></astl-style><astl-choice id="q1" class="note" style="padding: 4px"><astl-prompt>Which?</astl-prompt><astl-option id="a" correct="">An owl</astl-option><astl-option id="b">A mole</astl-option></astl-choice></astl-doc>',
    });
    await caretAfter(editor, 'An');
    styles(editor).replaceTarget('component', 'background-color: #fff3cd; position: fixed');
    const element = editor.adapter?.getElement('q1') ?? '';
    expect(element).toContain('class="note"');
    expect(element).toContain('background-color: rgb(255, 243, 205)');
    expect(element).not.toContain('position');
    expect(element).not.toContain('padding');
  });

  it('aligns each text block of a selection', async () => {
    const { editor } = await mountEditor({
      value: '<astl-doc lang="en"><p>One</p><h3>Two</h3><p>Three</p></astl-doc>',
    });
    selectText(editor, 'One', 'Two');
    styles(editor).setTarget('block', { 'text-align': 'center' });
    expect(body(editor)).toBe(
      '<p style="text-align: center;">One</p><h3 style="text-align: center;">Two</h3><p>Three</p>',
    );
  });

  it('clears formatting: marks and spans of the selection, the blocks it covers whole', async () => {
    const { editor } = await mountEditor({
      value:
        '<astl-doc lang="en"><p style="text-align: center">a <strong>b</strong> <a href="https://example.org/">c</a> <span lang="fr" style="color: #111111">d</span></p><p style="color: #222222">kept</p></astl-doc>',
    });
    selectText(editor, 'a', 'd');
    styles(editor).clear();
    expect(body(editor)).toBe(
      '<p>a b <a href="https://example.org/">c</a> <span lang="fr">d</span></p><p style="color: rgb(34, 34, 34);">kept</p>',
    );
    editor.adapter?.undo?.();
    expect(body(editor)).toContain('<strong>b</strong>');
  });

  it('with only a cursor, clears its block', async () => {
    const { editor } = await mountEditor({
      value: '<astl-doc lang="en"><p style="text-align: center"><em>a</em> b</p></astl-doc>',
    });
    await caretAfter(editor, 'b');
    styles(editor).clear();
    expect(body(editor)).toBe('<p><em>a</em> b</p>');
  });
});

describe('rules', () => {
  it('adds, renames, edits and deletes; deleting takes the class from every element; undo restores all of it', async () => {
    const { editor } = await mountEditor({
      value:
        '<astl-doc lang="en"><p>One <span lang="fr">deux</span></p><astl-choice id="q1"><astl-prompt>Which?</astl-prompt><astl-option id="a" correct="">An owl</astl-option><astl-option id="b">A mole</astl-option></astl-choice></astl-doc>',
    });
    const rules = styles(editor);
    expect(rules.setRule({ name: 'note', label: 'Note', style: 'padding: 8px; position: fixed' })).toBe(true);
    expect(rules.rules()).toEqual([{ name: 'note', label: 'Note', style: 'padding: 8px' }]);
    expect(editor.value).toContain('<astl-style name="note" label="Note" style="padding: 8px"></astl-style>');
    expect(rules.setRule({ name: 'note', label: 'A note', style: 'padding: 8px' })).toBe(true);
    expect(rules.setRule({ name: 'note', label: 'A note', style: 'padding: 12px' })).toBe(true);
    expect(rules.rules()).toEqual([{ name: 'note', label: 'A note', style: 'padding: 12px' }]);
    expect(rules.setRule({ name: 'astl-x', style: '' })).toBe(false);
    await caretAfter(editor, 'One');
    rules.setClass('block', 'note');
    selectText(editor, 'deux');
    rules.setClass('text', 'note');
    await caretAfter(editor, 'An');
    rules.setClass('component', 'note');
    expect(editor.value.match(/class="note"/g)).toHaveLength(3);
    expect(rules.removeRule({ name: 'note' })).toBe(true);
    expect(editor.value).not.toContain('note');
    expect(editor.value).toContain('<span lang="fr">deux</span>');
    expect(editor.authoring.validate(editor.value).issues.filter((i) => i.code === 'STYLE_UNKNOWN')).toEqual(
      [],
    );
    editor.adapter?.undo?.();
    expect(editor.value.match(/class="note"/g)).toHaveLength(3);
    expect(rules.rules()).toHaveLength(1);
    expect(rules.removeRule({ name: 'none' })).toBe(false);
  });

  it("a tag's rule without declarations goes; a tag's rule reaches every element of the tag on the surface", async () => {
    const { editor } = await mountEditor({
      value: '<astl-doc lang="en"><h3>One</h3><h3>Two</h3></astl-doc>',
    });
    const rules = styles(editor);
    rules.setRule({ for: 'h3', style: 'color: #2f56d9' });
    expect(editor.value).toContain('<astl-style for="h3" style="color: #2f56d9"></astl-style>');
    const headings = [...editor.querySelectorAll('h3')];
    expect(headings.map((h) => getComputedStyle(h).color)).toEqual(['rgb(47, 86, 217)', 'rgb(47, 86, 217)']);
    rules.setRule({ for: 'h3', style: '' });
    expect(rules.rules()).toEqual([]);
  });

  it("saves a target's own style as a named one, in one undo step", async () => {
    const { editor } = await mountEditor({
      value: '<astl-doc lang="en"><p style="padding: 8px">One</p><p>Two</p></astl-doc>',
    });
    await caretAfter(editor, 'One');
    const name = styles(editor).saveRule('block', 'Ramka uwagi');
    expect(name).toBe('ramka-uwagi');
    expect(editor.value).toContain(
      '<astl-style name="ramka-uwagi" label="Ramka uwagi" style="padding: 8px"></astl-style>',
    );
    expect(body(editor)).toContain('<p class="ramka-uwagi">One</p>');
    // The same label again gets a name of its own.
    await caretAfter(editor, 'Two');
    expect(styles(editor).saveRule('block', 'Ramka uwagi')).toBe('ramka-uwagi-1');
    editor.adapter?.undo?.();
    editor.adapter?.undo?.();
    expect(body(editor)).toBe('<p style="padding: 8px;">One</p><p>Two</p>');
    expect(styles(editor).rules()).toEqual([]);
  });
});
