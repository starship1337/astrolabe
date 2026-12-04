/**
 * The student page. The server rendered the exercise's view into `<astl-player>` and gave this page one attempt: its
 * grading endpoint and a token that every grading request carries. Answers are graded there, never here.
 */
import { definePlayer, httpChecker, PRACTICE_POLICY, TEST_POLICY, tokensCss } from '@astl/astrolabe/player';

// Astrolabe's tokens for the host's own chrome too: an adopted sheet, which the strict CSP allows.
const tokens = new CSSStyleSheet();
tokens.replaceSync(tokensCss(':root'));
document.adoptedStyleSheets = [...document.adoptedStyleSheets, tokens];

for (const player of document.querySelectorAll('astl-player')) {
  const { endpoint, token, mode } = player.dataset;
  if (endpoint === undefined || token === undefined) continue;
  // Set before definePlayer(): the element keeps them when it upgrades, and then plays the view it holds. The policy
  // only says which buttons to show; the server enforces its own.
  player.policy = mode === 'test' ? TEST_POLICY : PRACTICE_POLICY;
  player.checker = httpChecker({ endpoint, headers: { 'x-attempt-token': token } });
}

definePlayer();

// The site's links say which page this is: the list of exercises.
document.querySelector(`.site-nav a[href="${location.pathname}"]`)?.setAttribute('aria-current', 'page');
