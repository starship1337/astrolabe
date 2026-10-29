/** The keyboard helper sends real key events: what drivers of grids and long lists (Home, End, Page keys) need. */
import { afterEach, expect, it } from 'vitest';
import { press, tabs } from './testing/keyboard.js';

afterEach(() => {
  document.body.replaceChildren();
});

it('sends Home, End, PageUp and PageDown as trusted keys with their codes, and the caret follows Home and End', async () => {
  const input = document.createElement('input');
  input.value = 'abcdef';
  document.body.append(input);
  const seen: string[] = [];
  input.addEventListener('keydown', (e) => seen.push(`${e.key}/${e.code}/${e.isTrusted}`));
  input.focus();
  input.setSelectionRange(3, 3);
  await press(['Home']);
  expect(input.selectionStart, 'Home').toBe(0);
  await press(['End']);
  expect(input.selectionStart, 'End').toBe(6);
  await press(['PageUp', 'PageDown']);
  expect(seen).toEqual(['Home/Home/true', 'End/End/true', 'PageUp/PageUp/true', 'PageDown/PageDown/true']);
});

it('moves focus with Tab steps', async () => {
  const buttons = ['a', 'b', 'c'].map((label) => {
    const button = document.createElement('button');
    button.textContent = label;
    return button;
  });
  document.body.append(...buttons);
  buttons[0]?.focus();
  await press(tabs(2));
  expect(document.activeElement).toBe(buttons[2]);
});
