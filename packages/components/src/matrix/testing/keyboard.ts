/**
 * Keyboard input through the Chrome DevTools Protocol: trusted key and text events, sent as one pipelined batch.
 * Why not `userEvent`: every awaited key round trip waits for a rendered frame (about 16 ms), which makes a matrix of
 * thousands of keyboard-driven cases too slow. Chromium handles queued input in order, so a whole script (Tab to a
 * gap, type, Tab, Space, ..., Enter) costs about one frame.
 */
import { cdp } from 'vitest/browser';

interface KeyDefinition {
  readonly key: string;
  readonly code: string;
  readonly windowsVirtualKeyCode: number;
  readonly text?: string;
}

const KEYS = {
  Tab: { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 },
  Enter: { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' },
  Space: { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, text: ' ' },
  Escape: { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 },
  Backspace: { key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 },
  ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 },
  ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38 },
  ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 },
  ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 },
} as const satisfies Record<string, KeyDefinition>;

export type Key = keyof typeof KEYS;

/**
 * A key press; text typed at the caret (like a keyboard layout or an IME commits it); or `keys` typed character by
 * character as key presses, which is what a native select's type-ahead reads (committed text never reaches it).
 */
export type Step = Key | { readonly text: string } | { readonly keys: string };

export const tabs = (count: number): Key[] => Array.from({ length: count }, () => 'Tab' as const);

/** Sends every step in order without waiting for each, then waits until Chromium has handled them all. */
export async function press(steps: readonly Step[]): Promise<void> {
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
