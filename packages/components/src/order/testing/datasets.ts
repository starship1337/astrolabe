/**
 * Element-level datasets from the order fixtures (test-only, excluded from the build): every valid fixture compiled
 * as its goldens are, one ElementCase per `<astl-order>`, with an arrangement per verdict, the feedback the engine
 * grades it to and the engine's solution. So element tests and the matrix run on the same data.
 */
import {
  type AnswerKey,
  type Answers,
  type ElementFeedback,
  type ElementNode,
  isElement,
  type Node,
  type SlotVerdict,
  textContent,
} from '@astl/core';
import { parseHtml, serializeHtml } from '@astl/engine';
import type { Dataset, ElementCase, VerdictCase } from '../../../../player/src/testing/index.js';
import { compileFixture, conformanceEngine, fixtures } from '../../testing/fixtures.js';

const engine = conformanceEngine();

function ordersIn(nodes: readonly Node[], out: ElementNode[] = []): ElementNode[] {
  for (const node of nodes) {
    if (!isElement(node)) continue;
    if (node.tag === 'astl-order') out.push(node);
    else ordersIn(node.children, out);
  }
  return out;
}

const collapse = (text: string) => text.replace(/\s+/g, ' ').trim();

/** The arrangement one place on: no item stays in its place. */
const rotated = <T>(list: readonly T[]): T[] => [...list.slice(1), ...list.slice(0, 1)];

function elementCase(el: ElementNode, key: AnswerKey, dir: 'ltr' | 'rtl'): ElementCase {
  const id = el.attrs.id ?? '';
  const items = el.children.filter((n): n is ElementNode => isElement(n, 'astl-item'));
  const texts = new Map(items.map((item) => [item.attrs.id ?? '', collapse(textContent(item))]));
  const group = key.groups.find((g) => g.id === id);
  if (group === undefined) throw new Error(`no group for ${id}`);
  const slots = group.slots;
  const solution = engine.solution(key);
  // Item ids in the correct order: the solution gives each item (slot) its 1-based position.
  const correct = [...slots].sort((a, b) => Number(solution[a]) - Number(solution[b]));
  const layout = el.attrs.variant ?? 'vertical';
  // Numbers and boxes give each item its position by itself; a list is one answer.
  const listed = layout === 'vertical' || layout === 'horizontal';
  const numbered = layout === 'vertical' || layout === 'numbers';
  const arrange = (order: readonly string[]): Answers =>
    Object.fromEntries(order.map((item, k) => [item, String(k + 1)]));
  const graded = (order: readonly string[]): VerdictCase => {
    const answers = arrange(order);
    const result = engine.grade(key, answers);
    const visible: Record<string, SlotVerdict> = {};
    for (const slot of slots) {
      const verdict = result.slots[slot];
      if (verdict !== undefined) visible[slot] = verdict;
    }
    const feedback: ElementFeedback = {
      slots: visible,
      group: result.groups.find((g) => g.id === id)?.verdict ?? null,
    };
    return { answers, feedback };
  };
  // The first two swapped: the others (at least one, a list has 3 items or more) stay in place.
  const swapped = [correct[1] ?? '', correct[0] ?? '', ...correct.slice(2)];
  const partial = group.rule === 'proportional';
  const forward = layout === 'vertical' ? '{ArrowDown}' : dir === 'rtl' ? '{ArrowLeft}' : '{ArrowRight}';
  return {
    tag: 'astl-order',
    id,
    inline: false,
    slotIds: slots,
    answered: arrange(correct),
    verdicts: {
      correct: graded(correct),
      incorrect: graded(rotated(correct)),
      ...(partial ? { partial: graded(swapped) } : {}),
      empty: { answers: {}, feedback: { slots: {}, group: 'empty' } },
    },
    solution: arrange(correct),
    // One correct order, unless the student's order already is correct.
    solutionTexts: (t, shown) =>
      shown.feedback?.group === 'correct'
        ? []
        : [
            collapse(
              `${t(layout === 'chain' ? 'ui.chain.solution' : 'ui.solution')} ${correct.map((item, k) => `${numbered ? `${k + 1} ` : ''}${texts.get(item) ?? ''}`).join(' ')}`,
            ),
          ],
    labels: (t) => [
      listed ? t('ui.hint', { count: slots.length }) : t(`ui.${layout}.hint`, { count: slots.length }),
    ],
    // Pick up the first item, move it one place on in reading order, put it down; delete the first number; send the
    // item in the first box back.
    editKeys: listed ? ` ${forward} ` : layout === 'numbers' ? '{Backspace}' : '{Enter}',
    ...(listed ? {} : { unitsPerSlot: true }),
  };
}

/** One dataset per valid order fixture, in fixture order. */
export async function orderDatasets(): Promise<Dataset[]> {
  const out: Dataset[] = [];
  for (const fixture of fixtures.filter((f) => f.type === 'order' && f.valid)) {
    const result = await compileFixture(fixture);
    if (!result.ok) throw new Error(`${fixture.id} does not compile`);
    const doc = parseHtml(result.view).find((n): n is ElementNode => isElement(n, 'astl-doc'));
    if (doc === undefined) throw new Error(`${fixture.id}: no astl-doc`);
    const dir = doc.attrs.dir === 'rtl' ? 'rtl' : 'ltr';
    const orders = ordersIn(doc.children);
    out.push({
      name: fixture.name,
      lang: doc.attrs.lang ?? 'en',
      dir,
      markup: orders.map((el) => serializeHtml([el])).join('\n'),
      elements: orders.map((el) => elementCase(el, result.key, dir)),
      seed: null,
    });
  }
  return out;
}
