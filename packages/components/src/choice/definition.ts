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
import { choiceManifest } from './manifest.js';
import { choiceMessages } from './messages.js';

/** Permutation salt for `shuffle`: `slots` and `toView` must use the same one to agree on the order. */
const SHUFFLE = 'options';

function optionId(option: ElementNode): string {
  return kit.stringAttr(option, 'id') ?? '';
}

function isCorrect(option: ElementNode): boolean {
  return kit.boolAttr(option, 'correct');
}

/** Options in the order the view shows them. */
function viewOrder(el: ElementNode, ctx: CompileContext): ElementNode[] {
  const options = kit.children(el, 'astl-option');
  return kit.boolAttr(el, 'shuffle') ? ctx.permute(options, { salt: SHUFFLE }) : options;
}

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  const options = kit.children(el, 'astl-option');
  const correct = options.filter(isCorrect).length;
  const multiple = kit.boolAttr(el, 'multiple');
  if (kit.boolAttr(el, 'opinion')) {
    // A question with no right answer: an option marked correct would promise a verdict it never gets.
    for (const option of options.filter(isCorrect)) {
      ctx.report('CHOICE_OPINION_CORRECT', { id, option: optionId(option) }, { child: option });
    }
  } else if (correct === 0) ctx.report('CHOICE_CORRECT_MISSING', { id });
  else if (!multiple && correct > 1) ctx.report('CHOICE_SINGLE_MANY_CORRECT', { id, count: correct });
  else if (multiple && correct === options.length)
    ctx.report('CHOICE_ALL_CORRECT', { id }, { severity: 'warning' });

  const seen = new Set<string>();
  for (const option of options) {
    // A picture names an option by its alt text, as a screen reader reads it: a picture-only option needs one.
    const label = kit.label(option);
    if (label === '') {
      // Literal codes, so the docs can tell each one's severity.
      if (kit.hasPicture(option))
        ctx.report('CHOICE_OPTION_ALT_EMPTY', { id, option: optionId(option) }, { child: option });
      else ctx.report('CHOICE_OPTION_EMPTY', { id, option: optionId(option) }, { child: option });
      continue;
    }
    const normal = normalise(label, ctx.profile, ctx.lang);
    if (seen.has(normal)) {
      ctx.report('CHOICE_OPTION_DUPLICATE', { id, text: label }, { severity: 'warning', child: option });
    }
    seen.add(normal);
  }

  for (const prompt of kit.children(el, 'astl-prompt')) {
    if (kit.text(prompt).trim() === '') {
      ctx.report('CHOICE_PROMPT_EMPTY', { id }, { severity: 'warning', child: prompt });
    }
  }
}

function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  const options = viewOrder(el, ctx);
  const multiple = kit.boolAttr(el, 'multiple');
  // An opinion keeps the same slots as a question, open ones: what the student picked, never graded.
  if (kit.boolAttr(el, 'opinion')) {
    return multiple
      ? options.map((o) => ({ id: ctx.opaque(optionId(o)), kind: 'open', key: {} }))
      : [{ id: ctx.opaque(), kind: 'open', key: {} }];
  }
  if (multiple) {
    return options.map((o) => ({
      id: ctx.opaque(optionId(o)),
      kind: 'flag',
      key: { correct: isCorrect(o) },
    }));
  }
  const correct = options.find(isCorrect);
  if (correct === undefined) throw new Error('astl-choice: slots() called without a correct option');
  return [{ id: ctx.opaque(), kind: 'choice', key: { correct: ctx.opaque(optionId(correct)) } }];
}

function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, choiceManifest, ctx);
  if (!kit.boolAttr(el, 'shuffle')) return view;
  const isOption = (n: Node): boolean => isElement(n, 'astl-option');
  const shuffled = ctx.permute(view.children.filter(isOption), { salt: SHUFFLE });
  let next = 0;
  return { ...view, children: view.children.map((n) => (isOption(n) ? (shuffled[next++] ?? n) : n)) };
}

export const choiceDefinition: ComponentDefinition = {
  manifest: choiceManifest,
  messages: choiceMessages,
  validate,
  slots,
  toView,
};
