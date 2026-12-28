/**
 * Variants and style templates in the authoring kit: the inspector's variant and look selects for a component, the
 * document's look when the cursor is outside every component, and a preview that renders the templates.
 */
import { createEngine } from '@astl/engine';
import type { AstlPlayer } from '@astl/player';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { builtInDefinitions } from '../../components/src/definitions.js';
import { builtInEditors } from '../../components/src/editors.js';
import { builtInElements } from '../../components/src/elements.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import { builtInStyleTemplates } from '../../tokens/src/index.js';
import { createAuthoring } from './authoring.js';
import {
  expectNoOverflow,
  expectTargets,
  type Kit,
  mountKit,
  root,
  settle,
  text,
  waitFor,
} from './testing/kit.js';

const styleTemplates = builtInStyleTemplates;
const engine = createEngine({
  components: builtInDefinitions,
  secret: 'editor-preview-only-key',
  styleTemplates,
});
const authoring = (locale: string) =>
  createAuthoring({ engine, descriptors: builtInEditors, elements: builtInElements, locale, styleTemplates });
const pl = authoring('pl');

const SOURCE = `<astl-doc lang="pl">
  <p>Lis to <astl-gap id="g1" answer="ssak"></astl-gap>.</p>
  <astl-choice id="q1">
    <astl-prompt>Kto pływa?</astl-prompt>
    <astl-option id="a" correct>Wydra</astl-option>
    <astl-option id="b">Kret</astl-option>
  </astl-choice>
</astl-doc>`;

afterEach(() => {
  document.body.replaceChildren();
});

async function caretAt(kit: Kit, needle: string): Promise<void> {
  const at = kit.textarea.value.indexOf(needle);
  kit.textarea.focus();
  kit.textarea.setSelectionRange(at, at);
  kit.textarea.dispatchEvent(new Event('select'));
  await settle(kit);
}

const select = (kit: Kit, name: string) =>
  root(kit.inspector).querySelector<HTMLSelectElement>(`select[data-name="${name}"]`) as HTMLSelectElement;
const choices = (el: HTMLSelectElement) => [...el.options].map((o) => [o.value, o.text]);
const labelOf = (kit: Kit, el: HTMLSelectElement) =>
  text(root(kit.inspector).querySelector(`label[for="${el.id}"]`));

describe('inspector: variant and look', () => {
  it("offers a component's variant and look after its own fields and writes them into its start tag", async () => {
    const kit = await mountKit(SOURCE, { authoring: pl });
    await caretAt(kit, 'Wydra');
    const variant = select(kit, 'variant');
    expect(labelOf(kit, variant)).toBe('Układ');
    expect(choices(variant)).toEqual([
      ['list', 'Lista'],
      ['cards', 'Karty'],
      ['row', 'W rzędzie (A–D)'],
      ['grid', 'Dwie kolumny (A–D)'],
    ]);
    const look = select(kit, 'style-template');
    expect(labelOf(kit, look)).toBe('Styl elementu');
    expect(choices(look)).toEqual([
      ['', 'Jak całe ćwiczenie'],
      ['playful', 'Zabawny'],
      ['notebook', 'Zeszyt'],
    ]);
    // Both come last, after the descriptor's fields.
    const names = [...root(kit.inspector).querySelectorAll('[data-name]')].map((el) =>
      el.getAttribute('data-name'),
    );
    expect(names.slice(-2)).toEqual(['variant', 'style-template']);

    await userEvent.selectOptions(variant, 'cards');
    await userEvent.selectOptions(look, 'playful');
    expect(kit.adapter.getElement('q1')).toMatch(
      /^<astl-choice id="q1" variant="cards" style-template="playful">/,
    );
    await settle(kit);
    await userEvent.selectOptions(select(kit, 'style-template'), '');
    expect(kit.adapter.getElement('q1')).toMatch(/^<astl-choice id="q1" variant="cards">/);
    expectTargets(root(kit.inspector), 'variant and look', { buttons: 24 });
    expectNoOverflow(kit);
    await expectNoSeriousViolations(kit.inspector);
  });

  it("offers the document's look when the cursor is outside every component, and writes it on <astl-doc>", async () => {
    const kit = await mountKit(SOURCE, { authoring: pl });
    await caretAt(kit, 'Lis to');
    expect(text(root(kit.inspector).querySelector('.note'))).toBe(
      'Umieść kursor w elemencie ćwiczenia, aby edytować jego odpowiedzi i ustawienia.',
    );
    const look = select(kit, 'style-template');
    expect(labelOf(kit, look)).toBe('Wygląd całego ćwiczenia');
    expect(choices(look)).toEqual([
      ['', 'Domyślny wygląd'],
      ['playful', 'Zabawny'],
      ['notebook', 'Zeszyt'],
    ]);
    await userEvent.selectOptions(look, 'notebook');
    expect(kit.textarea.value).toBe(
      SOURCE.replace('<astl-doc lang="pl">', '<astl-doc lang="pl" style-template="notebook">'),
    );
    await settle(kit);
    expect(select(kit, 'style-template').value).toBe('notebook');
    expect(kit.inspector.model?.tag).toBe('astl-doc');
    await userEvent.selectOptions(select(kit, 'style-template'), '');
    expect(kit.textarea.value).toBe(SOURCE);
    await expectNoSeriousViolations(kit.inspector);
  });

  it('shows no look controls when the authoring has no templates', async () => {
    const plain = createAuthoring({
      engine,
      descriptors: builtInEditors,
      elements: builtInElements,
      locale: 'en',
    });
    const kit = await mountKit(SOURCE, { authoring: plain });
    await caretAt(kit, 'Lis to');
    // The document's card has the paper of its pages and its scratchpads.
    expect([...root(kit.inspector).querySelectorAll('select')].map((one) => one.dataset.name)).toEqual([
      'paper',
      'scratchpad',
      'scratchpad-graphs',
    ]);
    await caretAt(kit, 'Wydra');
    expect(select(kit, 'variant')).not.toBeNull();
    expect(root(kit.inspector).querySelector('[data-name="style-template"]')).toBeNull();
  });
});

describe('preview with templates', () => {
  it('renders the document and component looks the way the student sees them', async () => {
    const source = SOURCE.replace(
      '<astl-doc lang="pl">',
      '<astl-doc lang="pl" style-template="notebook">',
    ).replace('<astl-choice id="q1">', '<astl-choice id="q1" style-template="playful" variant="cards">');
    const kit = await mountKit(source, { authoring: pl, width: 640 });
    await kit.preview.refresh();
    await waitFor(() => kit.preview.state === 'ready');
    const player = kit.preview.player as AstlPlayer;
    const token = (el: Element, name: string) =>
      getComputedStyle(el).getPropertyValue(`--astl-${name}`).trim();
    const notebook = styleTemplates.find((t) => t.name === 'notebook');
    const playful = styleTemplates.find((t) => t.name === 'playful');
    expect(token(root(player).querySelector('.root') as Element, 'canvas')).toBe(notebook?.light?.canvas);
    const choice = root(player).querySelector('astl-choice') as HTMLElement;
    expect(token(choice, 'accent')).toBe(playful?.light?.accent);
    expect(choice.getAttribute('variant')).toBe('cards');
    await expectNoSeriousViolations(kit.preview);
  });
});
