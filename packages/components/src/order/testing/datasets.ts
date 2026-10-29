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
  textContent,
} from '@astrolabe/core';
import { parseHtml, serializeHtml } from '@astrolabe/engine';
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
  const correct = slots.map((slot) => solution[slot] ?? '');
  const vertical = el.attrs.variant !== 'horizontal';
  const arrange = (order: readonly string[]): Answers =>
    Object.fromEntries(slots.map((slot, k) => [slot, order[k] ?? '']));
  const graded = (order: readonly string[]): VerdictCase => {
    const answers = arrange(order);
    const result = engine.grade(key, answers);
    const feedback: ElementFeedback = {
      slots: Object.fromEntries(slots.flatMap((s) => (result.slots[s] ? [[s, result.slots[s]]] : []))),
      group: result.groups.find((g) => g.id === id)?.verdict ?? null,
    };
    return { answers, feedback };
  };
  const swapped = [correct[1] ?? '', correct[0] ?? '', ...correct.slice(2)];
  const partial = group.rule === 'proportional' && slots.length > 2;
  const forward = vertical ? '{ArrowDown}' : dir === 'rtl' ? '{ArrowLeft}' : '{ArrowRight}';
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
    solution: Object.fromEntries(slots.map((slot, k) => [slot, correct[k] ?? ''])),
    // One correct order, unless the student's order already is correct.
    solutionTexts: (t, shown) =>
      shown.feedback?.group === 'correct'
        ? []
        : [
            collapse(
              `${t('ui.solution')} ${correct.map((item, k) => `${vertical ? `${k + 1} ` : ''}${texts.get(item) ?? ''}`).join(' ')}`,
            ),
          ],
    labels: (t) => [t('ui.hint', { count: slots.length })],
    // Pick up the first item, move it one place on in reading order, put it down.
    editKeys: ` ${forward} `,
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
