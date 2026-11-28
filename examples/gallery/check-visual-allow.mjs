// Accepted exceptions of `pnpm check:visual` (check-visual.mjs). An entry matches failures by `rule` and, when given,
// `type`, `fixture`, a piece of the printed `element` and a piece of the `detail`; `why` says why the failure is
// accepted. Keep it short: a failure that can be fixed is fixed, not listed here.
export const ALLOWED = [
  {
    rule: 'overlap',
    type: 'image-label',
    fixture: 'image-label-volcano',
    element: 'part=pin',
    why:
      'Pins 1 and 2 mark points 13% of the picture apart: on a 236 px picture their 24 px badges touch. A pin is no ' +
      'target (its field is, in the list), and both numbers stay whole.',
  },
  {
    rule: 'clipped',
    type: 'gap',
    detail: 'checked answer cut off',
    why:
      'Open follow-up (visual QA 2026-11-28): a gap is an <input> and cannot wrap; after a check a long answer in a ' +
      "narrow line ends in an ellipsis. Showing it whole needs the select search field's wrapped copy in the gap, " +
      'which changes how the gap sizes itself in running text, so it is its own change.',
  },
  {
    rule: 'clipped',
    type: 'image-label',
    detail: 'checked answer cut off',
    why: 'Same open follow-up as the gap: an image-label field is an <input>; in playful at 320 px 2 px of an answer cut.',
  },
];
