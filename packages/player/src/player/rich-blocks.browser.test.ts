/**
 * Rich blocks in views (`content: 'flow'`): the player keeps their rich content and their public inline children
 * with their public attributes, and cleans the rest as it cleans a page, without pages or components inside.
 */
import { type ComponentManifest, PRACTICE_POLICY } from '@astrolabe/core';
import { AstlElement, type AstlPlayer, definePlayer } from '@astrolabe/player';
import { html, type TemplateResult } from 'lit';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { gapElement } from '../../../components/src/gap/element.js';

const manifest: ComponentManifest = {
  tag: 'test-passage',
  version: 1,
  display: 'block',
  graded: false,
  attributes: [{ name: 'tone', type: 'enum', values: ['warm', 'cold'], visibility: 'public' }],
  content: 'flow',
  children: [
    {
      tag: 'test-term',
      visibility: 'public',
      content: 'inline',
      min: 0,
      max: null,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'note', type: 'string', visibility: 'private' },
      ],
    },
  ],
  scoring: null,
  variants: null,
  slotKinds: [],
  issues: [],
  messages: 'test.passage',
  a11y: { pattern: 'none', keys: [] },
  cssParts: [],
};

class PassageElement extends AstlElement {
  static override manifest: ComponentManifest = manifest;
  get slotIds(): readonly string[] {
    return [];
  }
  getAnswers(): Record<string, string> {
    return {};
  }
  setAnswers(): void {}
  units(): { answered: number; total: number } {
    return { answered: 0, total: 0 };
  }
  protected override render(): TemplateResult {
    return html`<slot></slot>`;
  }
}

const id = (name: string) => `k${name.padEnd(16, 'a')}`;
const SRC = 'https://assets.example.org/mole.png';

beforeAll(() => {
  definePlayer({ elements: [{ manifest, element: PassageElement, messages: [] }, gapElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

async function mount(body: string): Promise<AstlPlayer> {
  const player = document.createElement('astl-player');
  player.setAttribute('locale', 'en');
  document.body.append(player);
  const view = `<astl-doc format="1" lang="en" dir="ltr"><astl-page id="${id('page')}">${body}</astl-page></astl-doc>`;
  await player.load({ view, policy: PRACTICE_POLICY, checker: null, snapshot: null });
  await player.updateComplete;
  return player;
}

describe('rich blocks in a view', () => {
  it('keep their content and public children, cleaned like a page without pages or components', async () => {
    const player = await mount(
      `<test-passage id="${id('passage')}" v="1" tone="warm" secret="x" class="c">` +
        `<h3>Moles</h3><p onclick="x()">A <strong><test-term id="${id('term')}" note="hidden" lang="pl">kret</test-term></strong> ` +
        `digs<script>alert(1)</script>.</p><ul><li>Under <a href="javascript:x()">ground</a></li></ul>` +
        `<figure><img src="${SRC}" alt="A mole"><figcaption>A <em>mole</em></figcaption></figure>` +
        `<astl-page id="${id('inner')}"><p>Not a page</p></astl-page><div>Unwrapped</div>` +
        `<p><astl-gap id="${id('gap')}" v="1"></astl-gap></p></test-passage>`,
    );
    const passage = player.shadowRoot?.querySelector('test-passage') as HTMLElement;
    expect([...passage.attributes].map((a) => a.name).sort()).toEqual(['id', 'tone', 'v']);
    expect([...passage.children].map((c) => c.localName)).toEqual(['h3', 'p', 'ul', 'figure', 'p', 'p']);
    const term = passage.querySelector('strong > test-term') as HTMLElement;
    expect([...term.attributes].map((a) => a.name).sort()).toEqual(['id', 'lang']);
    expect(term.textContent).toBe('kret');
    expect(passage.querySelector('p')?.hasAttribute('onclick')).toBe(false);
    expect(passage.querySelector('script, astl-page, div')).toBeNull();
    expect(passage.querySelector('a')?.hasAttribute('href')).toBe(false);
    expect(passage.querySelector('figure img')?.getAttribute('loading')).toBe('lazy');
    expect(passage.textContent).toContain('Not a page');
    expect(passage.textContent).toContain('Unwrapped');
    // A component never nests: one inside a rich block stays an empty placeholder, not a component of the attempt.
    expect(passage.querySelector('astl-gap')?.children).toHaveLength(0);
    // Shown through the element's slot.
    expect(passage.shadowRoot?.querySelector('slot')?.assignedElements()).toHaveLength(6);
  });
});
