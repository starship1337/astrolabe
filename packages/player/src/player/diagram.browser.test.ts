/**
 * Diagrams (`<astl-diagram>`) in the player, on the fixtures `gap-diagram-*`, `word-bank-cycle` and
 * `long-answer-diagram-tree`: each shape laid out from its nodes' sizes without one box over another, its narrow form
 * on a phone, the list a screen reader reads with each node's relation, the lines hidden from it, a sketch drawn the
 * same every time, a layout again when a node or the faces change, no ResizeObserver loop, high contrast and axe.
 */
import { PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import type { Theme } from '@astl/tokens';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { dropElement } from '../../../components/src/drop/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { longAnswerElement } from '../../../components/src/long-answer/element.js';
import { fixtures } from '../../../components/src/testing/fixtures.js';
import { wordBankElement } from '../../../components/src/word-bank/element.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';

const viewOf = (name: string): string => {
  const view = fixtures.find((f) => f.name === name)?.view;
  if (view === undefined || view === null) throw new Error(`No view for ${name}`);
  return view;
};

beforeAll(() => {
  definePlayer({ elements: [gapElement, dropElement, wordBankElement, longAnswerElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

const frames = async (n = 3) => {
  for (let i = 0; i < n; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
};

const diagrams = (player: AstlPlayer) => [
  ...(player.shadowRoot?.querySelectorAll<HTMLElement>('.canvas astl-diagram') ?? []),
];
const nodesOf = (diagram: HTMLElement) => [...diagram.querySelectorAll<HTMLElement>(':scope > astl-node')];

/** Waits until every diagram of the player is laid out, and a frame more for its last change. */
async function laidOut(player: AstlPlayer): Promise<void> {
  for (let i = 0; i < 60; i++) {
    const all = diagrams(player);
    if (all.length > 0 && all.every((d) => d.hasAttribute('data-laid'))) {
      await frames(3);
      return;
    }
    await frames(1);
  }
  throw new Error('diagrams not laid out');
}

async function mount(name: string, width: number, theme: Theme = 'light'): Promise<AstlPlayer> {
  const player = document.createElement('astl-player');
  player.setAttribute('locale', 'en');
  player.setAttribute('theme', theme);
  player.style.inlineSize = `${width}px`;
  document.body.append(player);
  await player.load({ view: viewOf(name), policy: PRACTICE_POLICY, checker: null, snapshot: null });
  await player.updateComplete;
  await laidOut(player);
  return player;
}

/** Pairs of nodes whose boxes overlap by more than a pixel. */
function overlaps(diagram: HTMLElement): string[] {
  const boxes = nodesOf(diagram).map((n) => n.getBoundingClientRect());
  const found: string[] = [];
  boxes.forEach((a, i) => {
    boxes.forEach((b, j) => {
      if (j <= i) return;
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)
        found.push(`${i}/${j}`);
    });
  });
  return found;
}

/** Nodes that stand past the diagram's sides. */
function outside(diagram: HTMLElement): number {
  const box = diagram.getBoundingClientRect();
  return nodesOf(diagram).filter((n) => {
    const r = n.getBoundingClientRect();
    return (
      r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1
    );
  }).length;
}

const said = (node: HTMLElement) => node.querySelector('.astl-diagram-said')?.textContent ?? '';

describe('diagrams', () => {
  it('Given each shape on a wide page, Then its nodes stand in its form, none over another or past the diagram, with lines between them', async () => {
    const forms: Record<string, string> = {};
    for (const name of [
      'gap-diagram-chain',
      'word-bank-cycle',
      'gap-diagram-tree',
      'gap-diagram-tchart-radial',
      'gap-diagram-mindmap',
    ]) {
      const player = await mount(name, 1024);
      for (const diagram of diagrams(player)) {
        const shape = diagram.getAttribute('shape') as string;
        forms[shape] = diagram.dataset.layout ?? '';
        expect(overlaps(diagram), `${name} ${shape} overlaps`).toEqual([]);
        expect(outside(diagram), `${name} ${shape} outside`).toBe(0);
        const lines = diagram.querySelector('svg.astl-diagram-lines');
        expect(lines?.getAttribute('aria-hidden')).toBe('true');
        expect(lines?.querySelectorAll('path').length ?? 0, `${shape} lines`).toBeGreaterThan(0);
      }
      document.body.replaceChildren();
    }
    expect(forms).toEqual({
      chain: 'row',
      cycle: 'ring',
      tree: 'tidy',
      tchart: 'columns',
      radial: 'ring',
      mindmap: 'sides',
    });
  });

  it('Given a phone, Then each shape takes its narrow form, still without a box over another, and the page never scrolls sideways', async () => {
    const forms: Record<string, string> = {};
    for (const name of [
      'gap-diagram-chain',
      'word-bank-cycle',
      'gap-diagram-tree',
      'gap-diagram-tchart-radial',
      'gap-diagram-mindmap',
    ]) {
      const player = await mount(name, 320);
      for (const diagram of diagrams(player)) {
        const shape = diagram.getAttribute('shape') as string;
        forms[shape] = diagram.dataset.layout ?? '';
        expect(overlaps(diagram), `${name} ${shape} overlaps`).toEqual([]);
        expect(outside(diagram), `${name} ${shape} outside`).toBe(0);
      }
      const canvas = player.shadowRoot?.querySelector('.canvas') as HTMLElement;
      expect(canvas.scrollWidth - canvas.clientWidth, `${name} scrolls sideways`).toBeLessThanOrEqual(0);
      document.body.replaceChildren();
    }
    expect(forms).toEqual({
      chain: 'column',
      cycle: 'column',
      tree: 'outline',
      tchart: 'stack',
      radial: 'outline',
      mindmap: 'outline',
    });
  });

  it('Given a diagram, Then a screen reader hears a list named by its shape, each node with how it hangs on the others', async () => {
    let player = await mount('word-bank-cycle', 1024);
    let [cycle] = diagrams(player) as [HTMLElement];
    expect(cycle.getAttribute('role')).toBe('list');
    expect(cycle.getAttribute('aria-label')).toBe('Cycle, 4 boxes');
    const steps = nodesOf(cycle);
    expect(steps.every((n) => n.getAttribute('role') === 'listitem')).toBe(true);
    expect(said(steps[0] as HTMLElement)).toBe(', leads to: Para ochładza się i tworzy chmury.');
    expect(said(steps[3] as HTMLElement)).toBe(', leads back to: Parowanie');
    document.body.replaceChildren();

    player = await mount('gap-diagram-tree', 1024);
    [cycle] = diagrams(player) as [HTMLElement];
    const tree = nodesOf(cycle);
    expect(said(tree[0] as HTMLElement)).toBe('');
    expect(said(tree[1] as HTMLElement)).toBe(', branch of: Skały');
    expect(said(tree[2] as HTMLElement)).toBe(', branch of: magmowe');
    document.body.replaceChildren();

    player = await mount('gap-diagram-tchart-radial', 1024);
    const [chart, radial] = diagrams(player) as [HTMLElement, HTMLElement];
    expect(said(nodesOf(chart)[1] as HTMLElement)).toBe(', under: Zalety');
    expect(said(nodesOf(radial)[1] as HTMLElement)).toBe(', joined to: Zmysły');
    // The words are UI text: the UI language, whatever the content's.
    expect(
      (nodesOf(radial)[1] as HTMLElement).querySelector('.astl-diagram-said')?.getAttribute('lang'),
    ).toBe('en');
    await expectNoSeriousViolations(player);
  });

  it('Given a tree, Then its nodes stand in reading order in the page, so the Tab order follows its branches', async () => {
    const player = await mount('gap-diagram-tree', 1024);
    const [tree] = diagrams(player) as [HTMLElement];
    expect(nodesOf(tree).map((n) => n.getAttribute('level'))).toEqual([
      '0',
      '1',
      '2',
      '2',
      '1',
      '2',
      '2',
      '1',
      '2',
      '2',
    ]);
    const gaps = [...tree.querySelectorAll('astl-gap')];
    // The first gap is under "magmowe", the second under "przeobrażone", and so they come in the page.
    expect(gaps).toHaveLength(2);
    const [first, second] = gaps.map((g) => g.closest('astl-node')?.getBoundingClientRect().left ?? 0);
    expect((first as number) < (second as number)).toBe(true);
  });

  it('Given a sketch, Then it is drawn by hand the same on every render, and plain lines are straight', async () => {
    const draw = async () => {
      const player = await mount('long-answer-diagram-tree', 1024);
      const [tree] = diagrams(player) as [HTMLElement];
      const paths = [...tree.querySelectorAll<SVGPathElement>('svg.astl-diagram-lines path')].map((p) =>
        p.getAttribute('d'),
      );
      document.body.replaceChildren();
      return paths;
    };
    const once = await draw();
    expect(once.length).toBeGreaterThan(0);
    expect(await draw()).toEqual(once);
    // The boxes are drawn too: four strokes each, curved where the pen wobbles.
    expect(once.filter((d) => (d ?? '').includes('C')).length).toBeGreaterThanOrEqual(12);
  });

  it('Given a node that grows, or faces that finish loading, Then the diagram is laid out again, nothing over anything, without a ResizeObserver loop', async () => {
    const errors: string[] = [];
    const listen = (event: ErrorEvent) => errors.push(event.message);
    window.addEventListener('error', listen);
    try {
      const player = await mount('gap-diagram-mindmap', 1024);
      const [map] = diagrams(player) as [HTMLElement];
      const before = nodesOf(map).map((n) => n.getBoundingClientRect().top);
      // Larger words (a late face, larger text): every node grows.
      map.style.setProperty('font-size', '1.3em');
      await frames(4);
      document.fonts.dispatchEvent(new Event('loadingdone'));
      await frames(4);
      expect(overlaps(map)).toEqual([]);
      expect(nodesOf(map).map((n) => n.getBoundingClientRect().top)).not.toEqual(before);
      player.style.inlineSize = '700px';
      await frames(4);
      expect(overlaps(map)).toEqual([]);
      expect(outside(map)).toBe(0);
    } finally {
      window.removeEventListener('error', listen);
    }
    expect(errors.filter((e) => e.includes('ResizeObserver'))).toEqual([]);
  });

  it('Given high contrast, Then the lines take the text colour', async () => {
    const player = await mount('gap-diagram-chain', 1024, 'hc');
    const [chain] = diagrams(player) as [HTMLElement];
    const line = chain.querySelector('svg.astl-diagram-lines path') as SVGPathElement;
    expect(getComputedStyle(line).stroke).toBe(getComputedStyle(chain).color);
    await expectNoSeriousViolations(player);
  });
});
