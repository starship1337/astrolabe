/**
 * The end-to-end driver of `<astl-true-false>` (see testing/e2e.ts): one radio pair per statement, named by the
 * statement's slot id. Test-only.
 */
import { type E2eDriver, pickRadio } from '../../testing/e2e.js';

/** The values a statement's radios send. */
const VALUES: readonly string[] = ['true', 'false'];

export const driver: E2eDriver = {
  tag: 'astl-true-false',
  slots: (focus) => (focus.kind === 'radio' ? [focus.name] : []),
  async enter(page, _focus, values) {
    for (const value of values.values()) await pickRadio(page, value);
    return false;
  },
  playable: (_element, values) =>
    Object.values(values).every((value) => VALUES.includes(value)) ? values : null,
};
