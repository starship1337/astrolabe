import {
  type ComponentDefinition,
  type ElementNode,
  element,
  text,
  type ValidateContext,
} from '@astrolabe/core';
import { kit } from '@astrolabe/engine';
import { audioManifest } from './manifest.js';
import { audioMessages } from './messages.js';

const TRANSCRIPT = 'astl-transcript';

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  for (const transcript of kit.children(el, TRANSCRIPT)) {
    if (kit.text(transcript).trim() === '')
      ctx.report('AUDIO_TRANSCRIPT_EMPTY', { id }, { child: transcript });
  }
}

/** A transcript's lines as written, without the indentation of the source around them and blank lines at its ends. */
const lines = (value: string): string =>
  value
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();

/** Ungraded and without slots. The view keeps the transcript's lines (the student sees its line breaks). */
export const audioDefinition: ComponentDefinition = {
  manifest: audioManifest,
  messages: audioMessages,
  validate,
  slots: () => [],
  toView(el, ctx) {
    const view = kit.publicView(el, audioManifest, ctx);
    const children = view.children.map((child) =>
      child.type === 'element' && child.tag === TRANSCRIPT
        ? element(child.tag, child.attrs, [text(lines(kit.text(child)))])
        : child,
    );
    return element(view.tag, view.attrs, children);
  },
};
