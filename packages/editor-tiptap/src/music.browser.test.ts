/**
 * Music an author writes (`<astl-music>`) in `<astl-editor>`: "Music" in the insert menu puts a few notes in at the
 * cursor, on a page as a block with a caption to write, in the text of a prompt, an option, a table's cell or a diagram's
 * box as a word would; "Notes in the text" puts a metre in the line. Its notes are written in its card, line by line,
 * with the music as students see it there and on the surface, named by what they hear of it. A line that cannot be read
 * is named in the card, and the rest is still drawn.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import {
  caretAfter,
  expectNoOverflow,
  kit,
  mountEditor,
  openMenu,
  settled,
  surface,
  tiptap,
} from './testing/editor.js';

const SONG =
  'M:3/4\nL:1/4\nK:G\n"G"G A B | "D7"A G F |\nw: One two three, four five six,\n"G"G3 |]\nw: sing!';
const SONG_SAID = expect.stringMatching(/^Music, treble clef, G major, 3\/4 time/);
const RHYTHM = 'M:2/4\nL:1/4\nB z |]';

const doc = (body: string, lang = 'en') => `<astl-doc lang="${lang}">${body}</astl-doc>`;
const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');
const music = (id: string, notation = SONG, more = '') =>
  `<astl-music id="${id}"${more}>${notation}</astl-music>`;
const rhythm = (id: string, more = '') => music(id, RHYTHM, ` kind="rhythm"${more}`);
const metre = (id: string, more = '') => music(id, 'M:3/4', ` kind="inline"${more}`);
const choice = (prompt: string, option: string) =>
  `<astl-choice id="q1"><astl-prompt>${prompt}</astl-prompt><astl-option id="a" correct="">${option}</astl-option><astl-option id="b">No</astl-option></astl-choice>`;

const undo = async (editor: AstlEditor) => {
  editor.adapter?.undo?.();
  await settled(editor);
};
/** The music on the surface, as it is drawn. */
const played = (editor: AstlEditor) => [
  ...(surface(editor)?.querySelectorAll<HTMLElement>('astl-music') ?? []),
];
const pictureOf = (one: Element | null | undefined) => one?.shadowRoot?.querySelector('svg') ?? null;
/** The words in it: syllables, chords, the tempo. */
const wordsOf = (one: Element | null | undefined) =>
  [...(pictureOf(one)?.querySelectorAll('text') ?? [])].map((el) => el.textContent);
const card = (editor: AstlEditor) => root(kit(editor).inspector);
const notation = (editor: AstlEditor) =>
  card(editor).querySelector<HTMLTextAreaElement>('textarea[data-name="music"]') as HTMLTextAreaElement;
const look = (editor: AstlEditor) =>
  card(editor).querySelector<HTMLSelectElement>('select[data-name="kind"]') as HTMLSelectElement;
/** The music in its card. */
const preview = (editor: AstlEditor) => card(editor).querySelector('.preview astl-music');
/** What the forms of the styles there are called. */
const stylesOf = (place: ParentNode) =>
  [...place.querySelectorAll('[data-style-target]')].map((button) => text(button));

/** Picks an entry of the Elements menu, at the cursor. */
async function insert(editor: AstlEditor, name: 'music' | 'music-inline'): Promise<void> {
  const menu = await openMenu(editor);
  await userEvent.click(root(menu).querySelector(`[data-content="${name}"]`) as HTMLElement);
  await settled(editor);
}

beforeEach(() => page.viewport(1280, 900));

afterEach(() => {
  document.body.replaceChildren();
});

// First, while no card has loaded what draws music.
it('Given a document with music, When it opens, Then its music is drawn before the author goes to any', async () => {
  expect(customElements.get('astl-music')).toBeUndefined();
  const { editor } = await mountEditor({ value: doc(`<p>Sing it.</p><p>${music('m1')}</p>`) });
  await waitFor(() => wordsOf(played(editor)[0]).includes('sing!'));
  expect(preview(editor)).toBeNull();
});

describe('"Music" from the insert menu', () => {
  it('Given the cursor in a paragraph, When the author picks it, Then a few notes stand after it, drawn and described, with their card open; one step to undo', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Sing it.</p><p>After</p>') });
    await caretAfter(editor, 'Sing it.');
    const before = body(editor);
    await insert(editor, 'music');
    await waitFor(() => pictureOf(played(editor)[0]));
    expect(body(editor)).toMatch(
      /^<p>Sing it\.<\/p><figure><astl-music id="music-1">M:4\/4\n[^<]+<\/astl-music><\/figure><p>After<\/p>$/,
    );
    const [one] = played(editor);
    expect(one?.getAttribute('role')).toBe('img');
    expect(one?.getAttribute('aria-label')).toMatch(/^Music, treble clef, C major, 4\/4 time/);
    expect(text(card(editor).querySelector('h2'))).toBe('Music');
    expect(notation(editor).value).toMatch(/^M:4\/4\nL:1\/4\nK:C\n/);
    expect(editor.adapter?.getSelection()).toEqual({ id: 'music-1', tag: 'astl-music' });
    // Nothing is wrong with it.
    expect(root(kit(editor).issues).querySelectorAll('[data-code^="MUSIC"]')).toHaveLength(0);
    await undo(editor);
    expect(body(editor)).toBe(before);
  });

  it('Given its card, When the author writes other notes, Then they are on the page and in the card as they are typed, line by line', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Sing it.</p>') });
    await caretAfter(editor, 'Sing it.');
    await insert(editor, 'music');
    const field = notation(editor);
    await userEvent.fill(field, SONG);
    await settled(editor);
    expect(body(editor)).toBe(`<p>Sing it.</p><figure>${music('music-1')}</figure>`);
    await waitFor(() => wordsOf(played(editor)[0]).includes('sing!') || null);
    expect(wordsOf(played(editor)[0])).toEqual(expect.arrayContaining(['One', 'three,', 'D7', 'sing!']));
    expect(wordsOf(preview(editor))).toEqual(expect.arrayContaining(['One', 'three,', 'D7', 'sing!']));
    expect(preview(editor)?.getAttribute('aria-label')).toEqual(SONG_SAID);
    // The field is the same one, the cursor still in it: what is typed next goes on there.
    expect(notation(editor)).toBe(field);
    expect(deepActiveElement()).toBe(field);
    await userEvent.keyboard(' La la.');
    await settled(editor);
    expect(body(editor)).toContain('w: sing! La la.</astl-music>');
  });

  it('puts "Notes in the text" in the line at the cursor, which grows no higher, with nothing over it to press', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Clap in time.</p><p>Clap in time.</p>') });
    await caretAfter(editor, 'Clap in ');
    await insert(editor, 'music-inline');
    await waitFor(() => pictureOf(played(editor)[0]));
    expect(body(editor)).toBe(`<p>Clap in ${metre('music-1')}time.</p><p>Clap in time.</p>`);
    expect(played(editor)[0]?.getAttribute('aria-label')).toBe('3/4');
    expect(look(editor).value).toBe('inline');
    const [line, plain] = [...(surface(editor)?.querySelectorAll('p') ?? [])];
    expect(line?.getBoundingClientRect().height).toBeCloseTo(plain?.getBoundingClientRect().height ?? 0, 0);
    // Where it sits and how wide it is, its line and its letters say.
    const shown = (selector: string) =>
      [...editor.querySelectorAll<HTMLElement>(`.astl-surface ${selector}`)].filter((el) =>
        el.checkVisibility(),
      );
    await userEvent.click(played(editor)[0] as HTMLElement);
    await settled(editor);
    expect(editor.adapter?.getSelection()).toEqual({ id: 'music-1', tag: 'astl-music' });
    expect(shown('.astl-picture-tools')).toEqual([]);
    expect(shown('.astl-picture-handle')).toEqual([]);
  });

  it('speaks Polish to a Polish author, and describes music in the language of the exercise', async () => {
    const { editor } = await mountEditor({
      value: doc(`<p>Tu</p><figure>${music('music-1')}</figure>`, 'en'),
      attributes: { locale: 'pl' },
    });
    await caretAfter(editor, 'Tu');
    const menu = await openMenu(editor);
    const entries = [...root(menu).querySelectorAll<HTMLElement>('[data-content]')];
    expect(entries.slice(0, 5).map((el) => el.dataset.content)).toEqual([
      'picture',
      'figure',
      'formula',
      'music',
      'music-inline',
    ]);
    expect(entries.slice(3, 5).map((el) => text(el.querySelector('.label')))).toEqual([
      'Nuty',
      'Nuty w tekście',
    ]);
    await waitFor(() => pictureOf(played(editor)[0]));
    expect(played(editor)[0]?.getAttribute('aria-label')).toEqual(SONG_SAID);
  });
});

describe('music in the text of a component', () => {
  const BOX =
    '<astl-diagram shape="chain"><astl-node>Start</astl-node><astl-node>End</astl-node></astl-diagram>';
  const CELL = '<table><tbody><tr><td>Here</td><td>There</td></tr></tbody></table>';

  it.each([
    ['a prompt', choice('Which one?', 'Yes'), 'Which one?', '</astl-prompt>'],
    ['an option', choice('Which one?', 'Yes'), 'Yes', '</astl-option>'],
    ["a table's cell", CELL, 'Here', '</td>'],
    ["a diagram's box", BOX, 'Start', '</astl-node>'],
  ])(
    'goes in %s at the cursor, selected with its card, and what is typed beside it goes there',
    async (_, source, words, end) => {
      const { editor } = await mountEditor({ value: doc(source) });
      await caretAfter(editor, words);
      await insert(editor, 'music');
      await waitFor(() => pictureOf(played(editor)[0]));
      expect(body(editor)).toContain(`${words}<astl-music id="music-1">M:4/4\n`);
      expect(body(editor)).not.toContain('<figure>');
      expect(editor.adapter?.getSelection()).toEqual({ id: 'music-1', tag: 'astl-music' });
      expect(text(card(editor).querySelector('h2'))).toBe('Music');
      tiptap(editor).view.focus();
      await userEvent.keyboard('{ArrowRight}');
      await userEvent.keyboard('x');
      await settled(editor);
      expect(body(editor)).toContain(`</astl-music>x${end}`);
      // Everything else is as it was.
      expect(body(editor).replace(/<astl-music[\s\S]*<\/astl-music>x/, '')).toBe(source);
    },
  );

  it('is what the card and the engine see, not the question around it', async () => {
    const source = choice('Which one?', rhythm('clap'));
    const { editor } = await mountEditor({ value: doc(source) });
    await waitFor(() => pictureOf(played(editor)[0]));
    expect(body(editor)).toBe(source);
    await userEvent.click(played(editor)[0] as HTMLElement);
    await settled(editor);
    expect(editor.adapter?.getSelection()).toEqual({ id: 'clap', tag: 'astl-music' });
    expect(editor.adapter?.getElement('clap')).toBe(rhythm('clap'));
    // The question's own card names its options by what the music says, not by its notation.
    await caretAfter(editor, 'Which one?');
    await settled(editor);
    const says = text(card(editor).querySelector('.fields'));
    expect(says).toContain('Rhythm, 2/4 time. Quarter note, quarter rest');
    expect(says).not.toContain('L:1/4');
  });
});

describe('music on the surface', () => {
  const PLACES = `<h2>Songs</h2><p>See ${rhythm('m1')} there, in ${metre('m2')}.</p><figure>${music('m3', SONG, ' alt="A song"')}<figcaption>To sing</figcaption></figure><figure><figcaption>First</figcaption>${rhythm('m4')}</figure><table><tbody><tr><td>${rhythm('m5')}</td></tr></tbody></table>${choice(`Which ${metre('m6')}?`, rhythm('m7'))}<astl-bubble speaker="Ola">${rhythm('m8')}Listen!</astl-bubble>`;

  it('stands in every place a picture has as written, drawn, named, and opaque to the text; axe passes', async () => {
    const { editor } = await mountEditor({ value: doc(PLACES) });
    expect(body(editor)).toBe(PLACES);
    await waitFor(() => played(editor).length === 8 && played(editor).every(pictureOf));
    const clap = 'Rhythm, 2/4 time. Quarter note, quarter rest';
    expect(played(editor).map((one) => one.getAttribute('aria-label'))).toEqual([
      clap,
      '3/4',
      'A song',
      clap,
      clap,
      '3/4',
      clap,
      clap,
    ]);
    expect(surface(editor)?.textContent).not.toContain('L:1/4');
    // In a bubble it is what Ola sings, not her face.
    expect(played(editor).at(-1)?.closest('.astl-bubble-words')).not.toBeNull();
    // An edit elsewhere leaves them alone.
    await caretAfter(editor, 'Songs');
    await userEvent.keyboard('!');
    await settled(editor);
    expect(body(editor)).toBe(PLACES.replace('Songs', 'Songs!'));
    await expectNoSeriousViolations(editor);
  });

  it('stays with the words of a step it opens, never its round picture, as in the player', async () => {
    const step = (opens: string) =>
      `<astl-step><astl-step-title>Clap</astl-step-title>${opens}<p>Twice.</p></astl-step>`;
    const value = doc(
      `<astl-steps variant="pictures">${step(`<p>${rhythm('m1')}</p>`)}${step(`<figure>${rhythm('m2')}</figure>`)}</astl-steps>`,
    );
    const { editor } = await mountEditor({ value });
    expect(editor.value).toBe(value);
    await waitFor(() => played(editor).length === 2 && played(editor).every(pictureOf));
    expect(surface(editor)?.querySelector('.astl-step-picture')).toBeNull();
    for (const one of played(editor)) expect(getComputedStyle(one).borderRadius).toBe('0px');
  });

  it('keeps its source through the HTML view, line by line, and takes what is written there', async () => {
    const { editor } = await mountEditor({ value: doc(PLACES) });
    editor.view = 'source';
    await settled(editor);
    editor.view = 'visual';
    await settled(editor);
    expect(body(editor)).toBe(PLACES);
    editor.value = doc(`<p>One</p><figure>${music('m1', 'K:C\nC\nw: solo')}</figure>`);
    await waitFor(() => played(editor).length === 1 && pictureOf(played(editor)[0]));
    expect(wordsOf(played(editor)[0])).toContain('solo');
  });

  it('says so in its place when there is nothing in it to draw, and the problem names it', async () => {
    const { editor } = await mountEditor({
      value: doc(`<p>One</p><figure>${music('m1', 'T:A title')}</figure>`),
    });
    await waitFor(() => surface(editor)?.querySelector('.astl-picture-alt') ?? null);
    expect(text(surface(editor)?.querySelector('.astl-picture'))).toBe(
      'Music (not shown: there is nothing in it to draw)',
    );
    expect(body(editor)).toContain(music('m1', 'T:A title'));
    const issue = await waitFor(() => root(kit(editor).issues).querySelector('[data-code="MUSIC_INVALID"]'));
    await userEvent.click(issue.querySelector('button') ?? issue);
    await settled(editor);
    expect(editor.adapter?.getSelection()).toEqual({ id: 'm1', tag: 'astl-music' });
    // Nothing is shown under its notes either, until there is something.
    expect(preview(editor)).toBeNull();
    await userEvent.fill(notation(editor), 'K:C\nC D E');
    await waitFor(() => pictureOf(preview(editor)) && pictureOf(played(editor)[0]));
    expect(surface(editor)?.querySelector('.astl-picture-alt')).toBeNull();
  });

  it('grows with the width its author gives it, by a drag of its corner too', async () => {
    const { editor } = await mountEditor({
      value: doc(
        `<figure>${rhythm('m1')}</figure><figure style="width: 80%">${music('m2')}</figure><figure>${music('m3', SONG, ' style="width: 60%"')}</figure>`,
      ),
    });
    await waitFor(() => played(editor).length === 3 && played(editor).every(pictureOf));
    const width = (n: number) => pictureOf(played(editor)[n])?.getBoundingClientRect().width ?? 0;
    const column = surface(editor)?.querySelector('figure')?.getBoundingClientRect().width ?? 0;
    await waitFor(() => Math.abs(width(1) - column * 0.8) < 2 || null);
    expect(width(2)).toBeCloseTo(column * 0.6, -1);
    const natural = width(0);
    expect(natural).toBeLessThan(column * 0.6);
    await userEvent.click(played(editor)[0] as HTMLElement);
    await settled(editor);
    const place = surface(editor)?.querySelector('figure') as HTMLElement;
    const handle = place.querySelector('.astl-picture-handle') as HTMLElement;
    // Only a real pointer can be captured.
    handle.setPointerCapture = () => {};
    const at = handle.getBoundingClientRect().left;
    const pointer = (type: string, dx: number) =>
      handle.dispatchEvent(new PointerEvent(type, { clientX: at + dx, pointerId: 1, cancelable: true }));
    pointer('pointerdown', 0);
    pointer('pointermove', -100);
    pointer('pointerup', -100);
    await settled(editor);
    expect(body(editor)).toMatch(/^<figure style="width: \d+%;?"><astl-music id="m1" kind="rhythm" /);
    await waitFor(() => width(0) > natural + 20 || null);
  });

  it('says where it sits in its bar, which has no "Edit": its notes are in its card', async () => {
    const { editor } = await mountEditor({ value: doc(`<p>One</p><figure>${music('m1')}</figure>`) });
    await waitFor(() => pictureOf(played(editor)[0]));
    await userEvent.dblClick(played(editor)[0] as HTMLElement);
    await settled(editor);
    const bar = await waitFor(() => {
      const one = editor.querySelector<HTMLElement>('.astl-surface .astl-picture-tools');
      return one?.checkVisibility() ? one : null;
    });
    expect([...bar.children].filter((el) => el.checkVisibility()).map((el) => text(el))).toEqual([
      'In the text',
    ]);
    expect(bar.getAttribute('aria-label')).toMatch(/^Music, treble clef/);
    expect(root(editor).querySelector('dialog[open]')).toBeNull();
    expect(notation(editor).value).toBe(SONG);
  });

  it('gets an id of its own when it is pasted again, in a question too', async () => {
    const { editor } = await mountEditor({
      value: doc(`<p>Start</p>${choice('Which?', `Yes ${rhythm('music-1')}`)}`),
    });
    await caretAfter(editor, 'Start');
    tiptap(editor).view.pasteHTML(
      `<p>one</p><figure>${rhythm('music-1')}</figure><p>${rhythm('music-1')} two</p>`,
    );
    await settled(editor);
    const ids = [...body(editor).matchAll(/<astl-music id="([^"]+)"/g)].map(([, id]) => id);
    expect([...ids].sort()).toEqual(['music-1', 'music-2', 'music-3']);
    // Its notes come along, line by line.
    expect(body(editor).split(RHYTHM)).toHaveLength(4);
  });

  it('is left at the end of its caption by Enter, which starts a line under it', async () => {
    const { editor } = await mountEditor({
      value: doc(`<figure>${music('m1')}<figcaption>A song</figcaption></figure><p>After</p>`),
    });
    await caretAfter(editor, 'A song');
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('Next');
    await settled(editor);
    expect(body(editor)).toBe(
      `<figure>${music('m1')}<figcaption>A song</figcaption></figure><p>Next</p><p>After</p>`,
    );
  });

  it('goes with a hint into a gap in a sentence, and is never its notation as text', async () => {
    const { editor } = await mountEditor({
      value: doc(
        `<p>It has <astl-gap id="g1" answer="3"></astl-gap> beats.</p><astl-hint><p>Look.</p><figure>${rhythm('m1')}<figcaption>A bar</figcaption></figure></astl-hint>`,
      ),
    });
    const move = await waitFor(() =>
      surface(editor)?.querySelector<HTMLSelectElement>('.astl-help-box .astl-help-move'),
    );
    move.dispatchEvent(new FocusEvent('focus'));
    await userEvent.selectOptions(move, [...move.options].at(-1) as HTMLOptionElement);
    await settled(editor);
    expect(body(editor)).toBe(
      `<p>It has <astl-gap id="g1" answer="3"><astl-hint>Look.<br>${rhythm('m1')} A bar</astl-hint></astl-gap> beats.</p>`,
    );
  });
});

describe('the card of music', () => {
  const VALUE = doc(`<p>Before</p><figure>${music('m1')}</figure><p>After</p>`);

  async function mountSelected(width = 1024, locale = 'en') {
    const mounted = await mountEditor({ value: VALUE, width, attributes: { locale } });
    await waitFor(() => pictureOf(played(mounted.editor)[0]));
    await userEvent.click(played(mounted.editor)[0] as HTMLElement);
    await settled(mounted.editor);
    await waitFor(() => pictureOf(preview(mounted.editor)));
    return mounted;
  }

  it('Given a sign it does not know on line 5, Then the card says the line, the rest is drawn, and the exercise plays', async () => {
    const { editor } = await mountSelected();
    const broken = SONG.replace('six,\n"G"G3', 'six,\n"G"H3 G');
    await userEvent.fill(notation(editor), broken);
    const banner = await waitFor(() => card(editor).querySelector<HTMLElement>('[data-code="MUSIC_SIGN"]'));
    expect(text(banner)).toContain('6');
    expect(notation(editor).value.split('\n')[5]).toContain('H3');
    // What can be read is there.
    expect(wordsOf(played(editor)[0])).toEqual(expect.arrayContaining(['One', 'D7', 'sing!']));
    expect(
      editor.authoring.validate(editor.value).issues.filter(({ severity }) => severity === 'error'),
    ).toEqual(expect.not.arrayContaining([expect.objectContaining({ code: 'MUSIC_SIGN' })]));
    await userEvent.fill(notation(editor), SONG);
    await waitFor(() => card(editor).querySelector('[data-code="MUSIC_SIGN"]') === null || null);
  });

  it('keeps an empty line added over the first one while it is written in', async () => {
    const { editor } = await mountSelected();
    const field = notation(editor);
    field.focus();
    field.setSelectionRange(0, 0);
    await userEvent.keyboard('{Enter}{ArrowUp}');
    await settled(editor);
    expect(field.value).toBe(`\n${SONG}`);
    expect(field.selectionStart).toBe(0);
    await userEvent.keyboard('Q:1/4=100');
    await settled(editor);
    expect(field.value).toBe(`Q:1/4=100\n${SONG}`);
    expect(body(editor)).toContain(`<astl-music id="m1">Q:1/4=100\n${SONG}</astl-music>`);
  });

  it('writes how it looks and its alt text, with the description there while it is empty', async () => {
    const { editor } = await mountSelected();
    expect([...look(editor).options].map((one) => text(one))).toEqual([
      'On a staff',
      'Rhythm, without a staff',
      'In the line of text',
    ]);
    await userEvent.selectOptions(look(editor), 'rhythm');
    await settled(editor);
    expect(body(editor)).toContain('<astl-music id="m1" kind="rhythm">');
    for (const shown of [played(editor)[0], preview(editor)])
      expect(shown?.getAttribute('kind')).toBe('rhythm');
    const alt = card(editor).querySelector('textarea[data-name="alt"]') as HTMLTextAreaElement;
    expect(alt.value).toBe('');
    expect(alt.placeholder).toMatch(/^Rhythm, 3\/4 time/);
    await userEvent.fill(alt, 'A rhythm to clap');
    await settled(editor);
    expect(body(editor)).toContain('<astl-music id="m1" kind="rhythm" alt="A rhythm to clap">');
    await waitFor(() => played(editor)[0]?.getAttribute('aria-label') === 'A rhythm to clap' || null);
    await userEvent.selectOptions(look(editor), 'On a staff');
    await userEvent.clear(alt);
    await settled(editor);
    expect(editor.value).toBe(VALUE);
    expect(played(editor)[0]?.hasAttribute('kind')).toBe(false);
    // Its look is a press away, not what the card opens with: it is no picture without anything else to set.
    expect(card(editor).querySelector('astl-style-form')).toBeNull();
    expect(stylesOf(card(editor))).toEqual([
      'Block style',
      'Style of the music and caption',
      'Style of the music',
    ]);
    // In the toolbar's menu it is called so too, and over the form that opens there.
    const bar = root(kit(editor).toolbar);
    await userEvent.click(bar.querySelector('[data-id="style"]') as HTMLElement);
    const menu = await waitFor(() => bar.querySelector<HTMLElement>('#style:popover-open'));
    expect(stylesOf(menu)).toEqual([
      'Block style…',
      'Style of the music and caption…',
      'Style of the music…',
      'Manage styles…',
    ]);
    await userEvent.click(menu.querySelector('[data-style-target="picture"]') as HTMLElement);
    const panel = await waitFor(() => bar.querySelector<HTMLElement>('#panel:popover-open'));
    expect(panel.ariaLabel).toBe('Style of the music');
  });

  it("takes the place of a picture's look, which opens by itself: between the two each has its own", async () => {
    const { editor } = await mountEditor({
      value: doc(
        `<p><img src="https://assets.example.org/a.png" alt="A leaf"> and ${rhythm('m1')} here.</p>`,
      ),
    });
    await waitFor(() => pictureOf(played(editor)[0]));
    const picture = surface(editor)?.querySelector('.astl-picture:has(img)') as HTMLElement;
    for (let i = 0; i < 2; i++) {
      await userEvent.click(picture);
      await waitFor(() => card(editor).querySelector('astl-style-form'));
      expect(notation(editor)).toBeNull();
      await userEvent.click(played(editor)[0] as HTMLElement);
      await waitFor(() => notation(editor));
      expect(card(editor).querySelector('astl-style-form')).toBeNull();
    }
  });

  it('has the notes of the music that is selected, when another one was before', async () => {
    const { editor } = await mountEditor({
      value: doc(`<figure>${music('m1')}</figure><p>and</p><figure>${rhythm('m2')}</figure>`),
    });
    await waitFor(() => played(editor).length === 2 && played(editor).every(pictureOf));
    for (const [n, written, kind] of [
      [0, SONG, ''],
      [1, RHYTHM, 'rhythm'],
      [0, SONG, ''],
    ] as const) {
      await userEvent.click(played(editor)[n] as HTMLElement);
      await settled(editor);
      expect(notation(editor).value).toBe(written);
      expect(look(editor).value).toBe(kind);
    }
  });

  it('fits a phone, passes axe, and speaks Polish', async () => {
    await page.viewport(390, 760);
    const mounted = await mountSelected(390, 'pl');
    const { editor } = mounted;
    expectNoOverflow(mounted);
    expect(text(card(editor).querySelector('h2'))).toBe('Nuty');
    expect(text(card(editor).querySelector('.preview figcaption'))).toBe('Podgląd');
    expect(stylesOf(card(editor))).toEqual(['Styl bloku', 'Styl nut z podpisem', 'Styl nut']);
    await expectNoSeriousViolations(editor);
  });
});
