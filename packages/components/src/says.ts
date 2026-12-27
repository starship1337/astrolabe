import { type Node, PICTURE_TAGS } from '@astl/core';

/** Whether rich content says something: text, or a picture with an alt text. */
export const says = (nodes: readonly Node[]): boolean =>
  nodes.some((n) =>
    n.type === 'text'
      ? n.value.trim() !== ''
      : PICTURE_TAGS.has(n.tag)
        ? !!n.attrs.alt?.trim()
        : says(n.children),
  );
