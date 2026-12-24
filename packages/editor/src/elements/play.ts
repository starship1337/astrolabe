/** The page's `<astl-player>` for what an authoring writes: the preview's, and the one a model answer is written in. */
import { isSafeUrl, PlayerEvent } from '@astl/core';
import { definePlayer } from '@astl/player';
import type { Authoring } from '../authoring.js';

/** Authorings whose elements are already registered with the player. */
const registered = new WeakSet<Authoring>();

/** Has the page's players know the authoring's elements, style templates and URL policy. */
export function registerPlayer(authoring: Authoring): void {
  if (registered.has(authoring)) return;
  definePlayer({
    elements: authoring.elements,
    styleTemplates: authoring.styleTemplates,
    // The page's players share one policy: the default never replaces one a host set for its students.
    ...(authoring.urlPolicy === isSafeUrl ? {} : { urlPolicy: authoring.urlPolicy }),
  });
  registered.add(authoring);
}

/**
 * Keeps the events of a player under `root` there: an author's attempt is not a student's, and its results, answers and
 * state never reach the host page.
 */
export function keepPlayerEvents(root: Node): void {
  for (const type of Object.values(PlayerEvent))
    root.addEventListener(type, (event) => event.stopPropagation());
}
