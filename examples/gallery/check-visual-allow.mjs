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
];
