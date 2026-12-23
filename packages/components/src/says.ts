import type { Node } from '@astl/core';

/** Whether rich content says something: text, or a picture with an alt text. */
export const says = (nodes: readonly Node[]): boolean =>
  nodes.some((n) =>
    n.type === 'text' ? n.value.trim() !== '' : n.tag === 'img' ? !!n.attrs.alt?.trim() : says(n.children),
  );
