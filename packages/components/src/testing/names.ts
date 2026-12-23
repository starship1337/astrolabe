/** What assistive tech gets of this page from the browser itself. Browser-only, test-only (excluded from the build). */
import { cdp } from 'vitest/browser';

interface Frames {
  readonly frame: { readonly id: string; readonly url: string };
  readonly childFrames?: readonly Frames[];
}

interface Nodes {
  readonly nodes: readonly { readonly role?: { value: string }; readonly name?: { value: string } }[];
}

/** The names of the page's nodes of a role, in order. */
export async function named(role: string): Promise<string[]> {
  const flat = (tree: Frames): Frames['frame'][] => [tree.frame, ...(tree.childFrames ?? []).flatMap(flat)];
  const { frameTree } = (await cdp().send('Page.getFrameTree')) as { frameTree: Frames };
  const frameId = flat(frameTree).find((frame) => frame.url === location.href)?.id;
  const { nodes } = (await cdp().send('Accessibility.getFullAXTree', {
    ...(frameId === undefined ? {} : { frameId }),
  })) as Nodes;
  return nodes.filter((node) => node.role?.value === role).map((node) => node.name?.value ?? '');
}
