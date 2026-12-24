/**
 * Keyboard input through the Chrome DevTools Protocol: trusted key and text events, sent as one pipelined batch.
 * Why not `userEvent`: every awaited key round trip waits for a rendered frame (about 16 ms), which makes a matrix of
 * thousands of keyboard-driven cases too slow. Chromium handles queued input in order, so a whole script (Tab to a
 * gap, type, Tab, Space, ..., Enter) costs about one frame. Key names and steps are in testing/driver.ts, where
 * component drivers (which import no test runner) take them from.
 */
import { cdp } from 'vitest/browser';
import type { Key, Step } from '../../testing/driver.js';

export { type Key, type Step, tabs } from '../../testing/driver.js';

interface KeyDefinition {
  readonly key: string;
  readonly code: string;
  readonly windowsVirtualKeyCode: number;
  readonly text?: string;
  /** Held with it: 8 is Shift. */
  readonly modifiers?: number;
}

const KEYS: Readonly<Record<Key, KeyDefinition>> = {
  Tab: { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 },
  'Shift+Tab': { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8 },
  Enter: { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' },
  Space: { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, text: ' ' },
  Escape: { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 },
  Backspace: { key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 },
  ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 },
  ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38 },
  ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 },
  ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 },
  Home: { key: 'Home', code: 'Home', windowsVirtualKeyCode: 36 },
  End: { key: 'End', code: 'End', windowsVirtualKeyCode: 35 },
  PageUp: { key: 'PageUp', code: 'PageUp', windowsVirtualKeyCode: 33 },
  PageDown: { key: 'PageDown', code: 'PageDown', windowsVirtualKeyCode: 34 },
};

/** Whether the page shows the browser's media controls, in its tree or any shadow tree. */
function mediaControls(root: Document | ShadowRoot = document): boolean {
  if (root.querySelector('video[controls], audio[controls]') !== null) return true;
  return [...root.querySelectorAll('*')].some((el) => el.shadowRoot !== null && mediaControls(el.shadowRoot));
}

/** Sends every step in order without waiting for each, then waits until Chromium has handled them all. */
export async function press(steps: readonly Step[]): Promise<void> {
  // The browser's media controls take their Tab stops once they fit, which their element learns after a layout (a
  // frame after it shows) and works out in a task of its own: two frames first, on pages that have them.
  if (mediaControls()) {
    for (let frame = 0; frame < 2; frame++) await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  const session = cdp();
  const sent: Promise<unknown>[] = [];
  for (const step of steps) {
    if (typeof step === 'object' && 'keys' in step) {
      for (const ch of step.keys) {
        sent.push(
          session.send('Input.dispatchKeyEvent', { type: 'keyDown', key: ch, text: ch, unmodifiedText: ch }),
        );
        sent.push(session.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch }));
      }
      continue;
    }
    if (typeof step === 'object') {
      sent.push(session.send('Input.insertText', { text: step.text }));
      continue;
    }
    const key: KeyDefinition = KEYS[step];
    const { text, ...rest } = key;
    sent.push(
      session.send('Input.dispatchKeyEvent', {
        type: text === undefined ? 'rawKeyDown' : 'keyDown',
        ...rest,
        ...(text === undefined ? {} : { text, unmodifiedText: text }),
      }),
    );
    sent.push(session.send('Input.dispatchKeyEvent', { type: 'keyUp', ...rest }));
  }
  await Promise.all(sent);
}
