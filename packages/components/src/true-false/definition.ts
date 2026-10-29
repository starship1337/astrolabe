import type {
  CompileContext,
  ComponentDefinition,
  ElementNode,
  SlotSpec,
  ValidateContext,
} from '@astrolabe/core';
import { kit, normalise } from '@astrolabe/engine';
import { trueFalseManifest } from './manifest.js';
import { trueFalseMessages } from './messages.js';

function statementId(statement: ElementNode): string {
  return kit.stringAttr(statement, 'id') ?? '';
}

/**
 * The engine has already checked what the manifest says: 1 to 12 statements, each with an `id` and an `answer` of
 * `true` or `false`. What is left are the texts.
 */
function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  const seen = new Set<string>();
  for (const statement of kit.children(el, 'astl-statement')) {
    const text = kit.text(statement).replace(/\s+/gu, ' ').trim();
    if (text === '') {
      ctx.report(
        'TRUE_FALSE_STATEMENT_EMPTY',
        { id, statement: statementId(statement) },
        { child: statement },
      );
      continue;
    }
    const normal = normalise(text, ctx.profile, ctx.lang);
    // Compared like typed answers (case, spacing, edge punctuation): a likely copy, not always a mistake.
    if (seen.has(normal)) {
      ctx.report('TRUE_FALSE_STATEMENT_DUPLICATE', { id, text }, { severity: 'warning', child: statement });
    }
    seen.add(normal);
  }
}

/** One `choice` slot per statement, in reading order; the key is the statement's answer, `true` or `false`. */
function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  return kit.children(el, 'astl-statement').map((statement) => {
    const answer = kit.stringAttr(statement, 'answer');
    if (answer !== 'true' && answer !== 'false') {
      throw new Error('astl-true-false: slots() called with a statement without a valid answer');
    }
    return { id: ctx.opaque(statementId(statement)), kind: 'choice', key: { correct: answer } };
  });
}

export const trueFalseDefinition: ComponentDefinition = {
  manifest: trueFalseManifest,
  messages: trueFalseMessages,
  validate,
  slots,
  // Drops every `answer`, gives the block and each statement an opaque id and writes `v`.
  toView: (el, ctx) => kit.publicView(el, trueFalseManifest, ctx),
};
