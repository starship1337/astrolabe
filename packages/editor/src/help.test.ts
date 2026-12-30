import { describe, expect, it } from 'vitest';
import { helpFormatted, helpText, readHelp, textHelp, writeHelp } from './help.js';

const CHOICE = `<astl-choice id="planet">
    <astl-prompt>Which planet?</astl-prompt>
    <astl-option id="mercury" correct>Mercury</astl-option>
    <astl-hint><p>The smallest.</p></astl-hint>
    <astl-option id="venus">Venus</astl-option>
    <astl-hint cost="0.25"><p>A <strong>Roman god</strong>.</p></astl-hint>
    <astl-explanation><p>About 58 million km.</p></astl-explanation>
    <astl-feedback when="incorrect"><p>Not quite.</p></astl-feedback>
    <astl-feedback when="correct">Well done.</astl-feedback>
  </astl-choice>`;

describe('the help of an element', () => {
  it('reads its hints in order with their costs, its explanation and its feedback texts, as written', () => {
    expect(readHelp(CHOICE)).toEqual({
      hints: [
        { html: '<p>The smallest.</p>', cost: null, importance: null },
        { html: '<p>A <strong>Roman god</strong>.</p>', cost: '0.25', importance: null },
      ],
      explanation: '<p>About 58 million km.</p>',
      feedback: { incorrect: '<p>Not quite.</p>', correct: 'Well done.' },
    });
    expect(readHelp('<astl-gap id="g" answer="x"></astl-gap>')).toEqual({
      hints: [],
      explanation: null,
      feedback: {},
    });
  });

  it('writes it back after the other children, each on its line, and keeps the rest byte-identical', () => {
    const help = readHelp(CHOICE);
    const written = writeHelp(CHOICE, help);
    expect(readHelp(written)).toEqual(help);
    expect(written).toBe(`<astl-choice id="planet">
    <astl-prompt>Which planet?</astl-prompt>
    <astl-option id="mercury" correct>Mercury</astl-option>
    <astl-option id="venus">Venus</astl-option>
    <astl-hint><p>The smallest.</p></astl-hint>
    <astl-hint cost="0.25"><p>A <strong>Roman god</strong>.</p></astl-hint>
    <astl-explanation><p>About 58 million km.</p></astl-explanation>
    <astl-feedback when="correct">Well done.</astl-feedback>
    <astl-feedback when="incorrect"><p>Not quite.</p></astl-feedback>
  </astl-choice>`);
  });

  it('adds, reorders and removes, and writes nothing for an element without help', () => {
    const gap = '<astl-gap id="g" answer="Warszawa"><astl-alt>Warsaw</astl-alt></astl-gap>';
    const one = writeHelp(gap, {
      hints: [{ html: 'Nad Wisłą.', cost: '0.5', importance: 'key' }],
      explanation: null,
      feedback: {},
    });
    expect(one).toBe(
      '<astl-gap id="g" answer="Warszawa"><astl-alt>Warsaw</astl-alt><astl-hint cost="0.5" importance="key">Nad Wisłą.</astl-hint></astl-gap>',
    );
    expect(readHelp(one).hints).toEqual([{ html: 'Nad Wisłą.', cost: '0.5', importance: 'key' }]);
    expect(writeHelp(one, { hints: [], explanation: null, feedback: {} })).toBe(gap);
    expect(
      writeHelp('<astl-gap id="g" answer="x"></astl-gap>', { hints: [], explanation: 'Why.', feedback: {} }),
    ).toBe('<astl-gap id="g" answer="x"><astl-explanation>Why.</astl-explanation></astl-gap>');
    const swapped = readHelp(
      writeHelp(CHOICE, { ...readHelp(CHOICE), hints: [...readHelp(CHOICE).hints].reverse() }),
    );
    expect(swapped.hints.map((h) => h.cost)).toEqual(['0.25', null]);
  });

  it('turns field text into paragraphs, or text alone in a line of text, and back', () => {
    expect(textHelp('First line\nsecond line\n\n<Second> & more ', false)).toBe(
      '<p>First line<br>second line</p><p>&lt;Second&gt; &amp; more</p>',
    );
    expect(textHelp(' Nad\nWisłą. ', true)).toBe('Nad Wisłą.');
    expect(helpText('<p>A <strong>Roman god</strong>.</p><p>Second.</p>')).toBe('A Roman god.\n\nSecond.');
    expect(helpText('Nad <em>Wisłą</em>.')).toBe('Nad Wisłą.');
  });

  it('gives a field back what it wrote, line breaks too', () => {
    const typed = 'First line\nsecond line\n\nNext one.';
    expect(helpText(textHelp(typed, false))).toBe(typed);
    expect(helpText('<p>A<br>B</p>')).toBe('A\nB');
  });

  it('says when a text has formatting its field would drop', () => {
    expect(helpFormatted('', false)).toBe(false);
    expect(helpFormatted('<p>Plain &amp; simple.</p>\n<p>Line<br>break.</p>', false)).toBe(false);
    expect(helpFormatted('Nad Wisłą.', true)).toBe(false);
    expect(helpFormatted('<p>A <strong>Roman god</strong>.</p>', false)).toBe(true);
    expect(helpFormatted('<ul><li>One</li></ul>', false)).toBe(true);
    expect(helpFormatted('<p lang="la">Mercurius</p>', false)).toBe(true);
    expect(helpFormatted('<br>', false)).toBe(true);
    expect(helpFormatted('<p>Text</p>', true)).toBe(true);
  });
});
