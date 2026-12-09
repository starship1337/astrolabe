/**
 * The fixture matrix driver of `<astl-true-false>` (see testing/driver.ts): one radio pair per statement, each
 * statement a slot answered `true` or `false`. Test-only.
 */
import {
  type ComponentDriver,
  groupShown,
  inputsOf,
  isVisible,
  shownChildren,
  text,
  type VerdictShown,
  verdictExpected,
  verdictShown,
} from '../../testing/driver.js';
import { trueFalseManifest } from '../manifest.js';

/** The values every statement offers, in the order its radios show them. */
const VALUES: readonly string[] = ['true', 'false'];

interface StatementShown {
  /** The statement's slot id (its radios' `name`). */
  readonly id: string;
  /** The checked value, `true` or `false`, or null. */
  readonly picked: string | null;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  /** The "Correct answer: ..." line. */
  readonly solution: string | null;
}

interface TrueFalseShown {
  readonly group: VerdictShown | null;
  readonly statements: readonly StatementShown[];
}

interface TrueFalseModel {
  /** The author's names of the true and the false button, or null for the UI's. */
  readonly names: readonly [string, string] | null;
}

/** The enabled radios of one statement (its pair is named by the statement's slot id). */
const radiosOf = (element: Element, statement: string) =>
  inputsOf(element).filter((r) => !r.disabled && r.name === statement);

/** The texts of the true and the false button. */
const namesOf = (component: TrueFalseModel, t: (key: string) => string): readonly string[] =>
  component.names ?? VALUES.map((value) => t(`ui.${value}`));

/** Input: statement id to the value picked. */
export const driver: ComponentDriver<TrueFalseModel, Readonly<Record<string, string>>> = {
  tag: trueFalseManifest.tag,
  model: (el) => {
    const [yes = '', no = ''] = ['true-label', 'false-label'].map((name) => (el.attrs[name] ?? '').trim());
    return { names: yes !== '' && no !== '' ? [yes, no] : null };
  },
  // Statements show only "true" and "false": anything else can only be set, and the element rejects it.
  plan(_component, values) {
    const picked: Record<string, string> = {};
    const programmatic: Record<string, string> = {};
    for (const [slot, value] of Object.entries(values)) {
      if (VALUES.includes(value)) picked[slot] = value;
      else programmatic[slot] = value;
    }
    return {
      input: Object.keys(picked).length > 0 ? picked : null,
      programmatic,
      rejected: Object.keys(programmatic),
      sent: picked,
    };
  },
  emptyUnits: (component, sent) => component.slots.filter((s) => sent[s] === undefined).length,
  // One stop per statement: its checked radio, else its first.
  stops: (element, component) =>
    component.slots.flatMap((slot) => {
      const radios = radiosOf(element, slot);
      const control = radios.find((r) => r.checked) ?? radios[0];
      return control === undefined ? [] : [control];
    }),
  answer: (element, component, input) =>
    component.slots.flatMap((slot) => {
      const radios = radiosOf(element, slot);
      if (radios.length === 0) return [];
      const value = input?.[slot];
      if (value === undefined) return ['Tab' as const];
      const index = radios.findIndex((r) => r.value === value);
      if (index < 0) throw new Error(`value ${value} is not rendered`);
      // Tab lands on the first radio when none is checked; arrows move and check.
      return [
        'Tab' as const,
        ...(index === 0 ? ['Space' as const] : Array.from({ length: index }, () => 'ArrowDown' as const)),
      ];
    }),
  edit(element, component) {
    const [first] = inputsOf(element);
    if (first === undefined) throw new Error(`${component.id} has no input`);
    return { focus: first, steps: [first.checked ? 'ArrowDown' : 'Space'] };
  },
  read(element): TrueFalseShown {
    const root = element.shadowRoot as ShadowRoot;
    return {
      group: groupShown(root),
      statements: [...root.querySelectorAll<HTMLElement>('[part~="statement"]')].map((row) => {
        const radios = [...row.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
        const mark = row.querySelector('[part~="solution"]');
        return {
          id: radios[0]?.name ?? '',
          picked: radios.find((r) => r.checked)?.value ?? null,
          locked: radios.length > 0 && radios.every((r) => r.disabled),
          verdict: verdictShown(row.querySelector<HTMLElement>('.astl-verdict'), row),
          solution: isVisible(mark) ? text(mark) : null,
        };
      }),
    };
  },
  expected(component, state, t): TrueFalseShown {
    const { answers, feedback, solution } = state;
    const statements = component.slots.map((id) => {
      const value = answers[id];
      const picked = value !== undefined && VALUES.includes(value) ? value : null;
      const right = solution?.[id];
      // Verdicts only on answered statements; a solution line wherever the answer does not show "correct".
      // Marked one by one (verdicts per statement), an unanswered statement shows "no answer".
      const marked = Object.keys(feedback?.slots ?? {}).length > 0;
      const verdict = picked === null ? (marked ? 'empty' : null) : (feedback?.slots[id] ?? null);
      const answer = right !== undefined && VALUES.includes(right) && verdict !== 'correct';
      const name = namesOf(component, t)[VALUES.indexOf(right ?? '')];
      return {
        id,
        picked,
        locked: state.disabled,
        verdict: verdictExpected(verdict, t),
        solution: answer ? `${t('ui.solution')} ${name ?? ''}` : null,
      };
    });
    // A single statement showing its verdict has no block line repeating it.
    const repeated = statements.length === 1 && statements[0]?.verdict !== null;
    return { group: repeated ? null : verdictExpected(feedback?.group, t), statements };
  },
  texts(element, component, t) {
    const shadow = element.shadowRoot as ShadowRoot;
    const hint = shadow.querySelector('.hint');
    // Every statement offers "True" then "False" in the UI locale, or the author's names (aria-hidden width keepers
    // left out); the hint names the author's buttons.
    const read = (el: Element) => {
      const copy = el.cloneNode(true) as Element;
      for (const node of copy.querySelectorAll('[aria-hidden="true"]')) node.remove();
      return text(copy);
    };
    const pair = namesOf(component, t);
    const count = component.slots.length;
    const [yes = '', no = ''] = pair;
    return [
      [
        'hint',
        isVisible(hint) && text(hint),
        component.names === null ? t('ui.hint', { count }) : t('ui.hintNamed', { count, yes, no }),
      ],
      ...shownChildren(element, 'astl-prompt', 'astl-statement'),
      [
        'labels',
        [...shadow.querySelectorAll('[part~="option"]')].map(read),
        component.slots.flatMap(() => pair),
      ],
    ];
  },
  overlap: (shadow) => [
    [
      ['question', shadow.querySelector('legend')],
      ['statements', shadow.querySelector('.statements')],
      ['group verdict', shadow.querySelector('.group-verdict')],
    ],
    ...[...shadow.querySelectorAll('[part~="statement"]')].flatMap((row, index) => {
      const [yes, no] = [...row.querySelectorAll('[part~="option"]')];
      const text = [`statement ${index + 1} text`, row.querySelector('.text')] as const;
      const solution = [`statement ${index + 1} solution`, row.querySelector('[part~="solution"]')] as const;
      const verdict = [`statement ${index + 1} verdict`, row.querySelector('.astl-verdict')] as const;
      // In a table the verdict and the solution sit on the corners of their answers' radio boxes, over the cells:
      // apart from the text only ("no answer" follows the statement).
      const table = row.getAttribute('role') === 'radiogroup';
      return [
        [
          text,
          [`statement ${index + 1} first option`, yes ?? null] as const,
          [`statement ${index + 1} second option`, no ?? null] as const,
          ...(table ? [] : [verdict, solution]),
        ],
        ...(table
          ? [
              [text, verdict],
              [text, solution],
            ]
          : []),
      ];
    }),
  ],
};
