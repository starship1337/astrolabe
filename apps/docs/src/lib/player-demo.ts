/** The player examples page: an event log for the live player, and the backend flow with a stand-in checker. */
import { type AttemptPolicy, PlayerEvent, PRACTICE_POLICY, TEST_POLICY } from '@astrolabe/core';
import { createEngine, localChecker } from '@astrolabe/engine';
import type { AstlPlayer } from '@astrolabe/player';
import { staticExercise } from './examples.js';
import { interactionDefinitions, interactionElements } from './interactions.js';
import { startLivePlayers } from './live.js';
import { followSiteTheme } from './theme.js';

startLivePlayers(interactionDefinitions, interactionElements);

const MAX_LOG = 12;

function summary(detail: unknown): string {
  const text = JSON.stringify(detail) ?? '';
  return text.length > 140 ? `${text.slice(0, 139)}…` : text;
}

for (const player of document.querySelectorAll<AstlPlayer>('astl-player[data-docs-events]')) {
  const log = player.parentElement?.querySelector<HTMLOListElement>('[data-docs-log]');
  if (!log) continue;
  for (const type of Object.values(PlayerEvent)) {
    player.addEventListener(type, (event) => {
      const item = document.createElement('li');
      const name = document.createElement('code');
      name.textContent = type;
      item.append(name, ` ${summary((event as CustomEvent).detail)}`);
      log.prepend(item);
      while (log.children.length > MAX_LOG) log.lastElementChild?.remove();
    });
  }
}

// The server's side of the backend flow, in the page: a secret only this demo uses.
const server = createEngine({ interactions: interactionDefinitions, secret: 'docs-backend-demo-key' });
const compiled = server.compile(staticExercise, { salt: 'exercise-42' });

for (const root of document.querySelectorAll<HTMLElement>('[data-docs-backend]')) {
  const player = root.querySelector<AstlPlayer>('astl-player');
  if (player === null) continue;
  followSiteTheme((theme) => {
    player.theme = theme;
  });
  const play = async (policy: AttemptPolicy): Promise<void> => {
    const result = await compiled;
    if (!result.ok) return;
    await player.load({
      view: result.view,
      policy,
      checker: localChecker(server, result.key, policy),
      snapshot: null,
    });
  };
  for (const radio of root.querySelectorAll<HTMLInputElement>('input[name="docs-mode"]')) {
    radio.addEventListener('change', () => {
      if (radio.checked) void play(radio.value === 'test' ? TEST_POLICY : PRACTICE_POLICY);
    });
  }
  void play(PRACTICE_POLICY);
}
