/**
 * Descriptor companions (`EditorDescriptor.companion`): an insert names the first companion element of the document,
 * and the companion's template goes at the end of the document when there is none; a named starter that brings
 * gaps and their bank gets fresh ids for all of them and links its gaps to its own bank. Shown with a gap for a word
 * (`astl-drop`) and its word bank, the built-ins that use it.
 */
import { describe, expect, it } from 'vitest';
import { builtInEditors } from '../../components/src/editors.js';
import { conformanceEngine } from '../../components/src/testing/fixtures.js';
import { createAuthoring } from './authoring.js';
import { applyEdits } from './scan.js';

const engine = conformanceEngine();
const en = createAuthoring({ engine, descriptors: builtInEditors, locale: 'en' });
const BANK = '<astl-word-bank id="words"><astl-word id="cat">cat</astl-word></astl-word-bank>';

/** `source` with `html` inserted before the first `marker`, as an editor does at the cursor. */
const inserted = (source: string, html: string, marker: string) => {
  const at = source.indexOf(marker);
  return applyEdits(source, [{ start: at, end: at, text: html }]);
};

describe('EditorDescriptor.companion', () => {
  it('links a new gap to the first word bank of the document and adds no other', () => {
    const source = `<astl-doc lang="en"><p>The  sleeps.</p>${BANK}<astl-word-bank id="more"><astl-word id="a">dog</astl-word></astl-word-bank></astl-doc>`;
    const html = en.instantiate('astl-drop', source);
    expect(html).toBe('<astl-drop id="drop-1" answer="a" bank="words"></astl-drop>');
    expect(en.withCompanion('astl-drop', inserted(source, html, ' sleeps'))).toBeNull();
  });

  it('adds a word bank at the end of a document without one, the one the new gap names', () => {
    const source = '<astl-doc lang="en"><p>The  sleeps.</p></astl-doc>';
    const html = en.instantiate('astl-drop', source);
    expect(html).toBe('<astl-drop id="drop-1" answer="a" bank="bank-1"></astl-drop>');
    const next = en.withCompanion('astl-drop', inserted(source, html, ' sleeps'));
    expect(next).toBe(
      '<astl-doc lang="en"><p>The <astl-drop id="drop-1" answer="a" bank="bank-1"></astl-drop> sleeps.</p>' +
        '<astl-word-bank id="bank-1"><astl-word id="a">first word</astl-word><astl-word id="b">second word</astl-word>' +
        '<astl-word id="c" distractor>extra word</astl-word></astl-word-bank></astl-doc>',
    );
    // A valid gap at once: it expects the first word of the new bank.
    expect(engine.validate(next ?? '').issues).toEqual([]);
  });

  it('puts the bank into the last page, and skips ids the document already uses', () => {
    const source =
      '<astl-doc lang="en"><astl-page id="p1"><p>One.</p></astl-page>' +
      '<astl-page id="p2"><p>The  naps.</p><p><astl-gap id="bank-1" answer="x"></astl-gap></p></astl-page></astl-doc>';
    const html = en.instantiate('astl-drop', source);
    expect(html).toContain('bank="bank-2"');
    const next = en.withCompanion('astl-drop', inserted(source, html, ' naps')) ?? '';
    expect(next.indexOf('<astl-word-bank id="bank-2">')).toBeGreaterThan(next.indexOf('<astl-page id="p2">'));
    expect(next.endsWith('</astl-word-bank></astl-page></astl-doc>')).toBe(true);
  });

  it('does nothing for types without a companion, or when the companion has no descriptor', () => {
    const source = '<astl-doc lang="en"><p>x</p></astl-doc>';
    expect(en.withCompanion('astl-gap', source)).toBeNull();
    const drops = createAuthoring({
      engine,
      descriptors: builtInEditors.filter((d) => d.manifest.tag !== 'astl-word-bank'),
      locale: 'en',
    });
    expect(drops.instantiate('astl-drop', source)).toBe(
      '<astl-drop id="drop-1" answer="a" bank=""></astl-drop>',
    );
    expect(drops.withCompanion('astl-drop', source)).toBeNull();
  });
});

describe('a starter with gaps and their word bank (drag-words)', () => {
  const pl = createAuthoring({ engine, descriptors: builtInEditors, locale: 'pl' });

  it('gives the bank and both gaps fresh ids and links the gaps to its own bank, not the first one', () => {
    const source = `<astl-doc lang="en"><p>The <astl-drop id="drop-1" answer="cat" bank="words"></astl-drop> sleeps.</p>${BANK}</astl-doc>`;
    const html = en.instantiate('astl-word-bank', source, 'drag-words');
    expect(html).toBe(
      '<h3>Drag words into gaps</h3><p>Put the right word in each gap. One word is extra.</p>' +
        '<astl-word-bank id="bank-1"><astl-word id="a">star</astl-word><astl-word id="b">Earth</astl-word>' +
        '<astl-word id="c" distractor>planet</astl-word></astl-word-bank>' +
        '<p>The Sun is a <astl-drop id="drop-2" answer="a" bank="bank-1"></astl-drop>, and the Moon goes round the ' +
        '<astl-drop id="drop-3" answer="b" bank="bank-1"></astl-drop>.</p>',
    );
    // A second whole exercise, valid at once, that needs no other bank.
    const next = inserted(source, html, '</astl-doc>');
    expect(engine.validate(next).issues).toEqual([]);
    expect(en.withCompanion('astl-word-bank', next)).toBeNull();
    expect(en.withCompanion('astl-drop', next)).toBeNull();
  });

  it('comes in the UI language', () => {
    const html = pl.instantiate('astl-word-bank', '', 'drag-words');
    expect(html).toContain(
      '<p>Słońce to <astl-drop id="drop-1" answer="a" bank="bank-1"></astl-drop>, a Księżyc krąży wokół ' +
        '<astl-drop id="drop-2" answer="b" bank="bank-1"></astl-drop>.</p>',
    );
    expect(html).toContain('<astl-word id="b">Ziemi</astl-word>');
    expect(engine.validate(`<astl-doc lang="pl">${html}</astl-doc>`).issues).toEqual([]);
  });
});
