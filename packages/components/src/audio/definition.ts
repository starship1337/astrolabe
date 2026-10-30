import { type ComponentDefinition, type ElementNode, element, text, type ValidateContext } from '@astrolabe/core';
import { kit } from '@astrolabe/engine';
import { audioManifest } from './manifest.js';
import { audioMessages } from './messages.js';

const TRANSCRIPT = 'astl-transcript';

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  for (const transcript of kit.children(el, TRANSCRIPT)) {
    if (kit.text(transcript).trim() === '') ctx.report('AUDIO_TRANSCRIPT_EMPTY', { id }, { child: transcript });
  }
}

/**
 * Ungraded and without slots. The view keeps the transcript's lines as written, without the blank lines and
 * indentation the source may have around them (they would show: the student sees its line breaks).
 */
export const audioDefinition: ComponentDefinition = {
  manifest: audioManifest,
  messages: audioMessages,
  validate,
  slots: () => [],
  toView(el, ctx) {
    const view = kit.publicView(el, audioManifest, ctx);
    const children = view.children.map((child) =>
      child.type === 'element' && child.tag === TRANSCRIPT
        ? element(child.tag, child.attrs, [text(kit.text(child).trim())])
        : child,
    );
    return element(view.tag, view.attrs, children);
  },
};
