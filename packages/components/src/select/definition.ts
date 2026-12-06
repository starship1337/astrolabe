import {
  type CompileContext,
  type ComponentDefinition,
  type ElementNode,
  isElement,
  type Node,
  type SlotSpec,
  type ValidateContext,
} from '@astl/core';
import { kit, normalise } from '@astl/engine';
import { selectManifest } from './manifest.js';
import { selectMessages } from './messages.js';

/** Permutation salt for `shuffle`. */
const SHUFFLE = 'options';

function optionId(option: ElementNode): string {
  return kit.stringAttr(option, 'id') ?? '';
}

function isCorrect(option: ElementNode): boolean {
  return kit.boolAttr(option, 'correct');
}

/** The option as the control shows it: whitespace runs collapse to one space. */
function label(option: ElementNode): string {
  return kit.text(option).replace(/\s+/gu, ' ').trim();
}

/** The local id of the option a worked example shows as chosen, or null for a select to answer. */
function exampleOf(el: ElementNode): string | null {
  const example = kit.stringAttr(el, 'example');
  return example === null || example.trim() === '' ? null : example;
}

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  const options = kit.children(el, 'astl-option');
  const correct = options.filter(isCorrect).length;
  const example = exampleOf(el);
  if (example !== null) {
    // Answered already: it shows one of its options, and a correct one beside it is never asked for.
    if (!options.some((option) => optionId(option) === example))
      ctx.report('SELECT_EXAMPLE_UNKNOWN', { id, option: example });
    if (correct > 0) ctx.report('SELECT_EXAMPLE_WITH_CORRECT', { id }, { severity: 'warning' });
  } else if (correct === 0) ctx.report('SELECT_CORRECT_MISSING', { id });
  else if (correct > 1) ctx.report('SELECT_MANY_CORRECT', { id, count: correct });

  // Plain text in a control: two options that compare equal look the same to the student, so this is an error.
  const seen = new Set<string>();
  for (const option of options) {
    const text = label(option);
    if (text === '') {
      ctx.report('SELECT_OPTION_EMPTY', { id, option: optionId(option) }, { child: option });
      continue;
    }
    const normal = normalise(text, ctx.profile, ctx.lang);
    if (seen.has(normal)) ctx.report('SELECT_OPTION_DUPLICATE', { id, text }, { child: option });
    seen.add(normal);
  }
}

/** One choice slot (the element id), keyed by the opaque id of the correct option; the order does not matter. */
function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  const correct = kit.children(el, 'astl-option').find(isCorrect);
  if (correct === undefined) throw new Error('astl-select: slots() called without a correct option');
  return [{ id: ctx.opaque(), kind: 'choice', key: { correct: ctx.opaque(optionId(correct)) } }];
}

/** The generic public view; with `shuffle`, the options in a keyed order (the source order otherwise). */
function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, selectManifest, ctx);
  if (!kit.boolAttr(el, 'shuffle')) return view;
  const isOption = (n: Node): boolean => isElement(n, 'astl-option');
  const shuffled = ctx.permute(view.children.filter(isOption), { salt: SHUFFLE });
  let next = 0;
  return { ...view, children: view.children.map((n) => (isOption(n) ? (shuffled[next++] ?? n) : n)) };
}

export const selectDefinition: ComponentDefinition = {
  manifest: selectManifest,
  messages: selectMessages,
  validate,
  slots,
  example: (el) => exampleOf(el) !== null,
  toView,
};
