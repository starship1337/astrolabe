/**
 * `<test-open-answer>`: a test-only component with one open slot, a prompt and a text box whose answer is stored for
 * the teacher and never graded. It takes the `open` slot kind through the engine, the player, the server and every
 * shared test level until a real long answer ships.
 *
 * Self-contained on purpose (type imports only, no CSS literal): Node loads this file as it is (the e2e fixture
 * backend), and the e2e servers give it to the browser with its types stripped. The element is plain DOM.
 */
import type {
  Answers,
  ComponentDefinition,
  ComponentManifest,
  EditorDescriptor,
  ElementContext,
  ElementFeedback,
  ElementNode,
  MessageCatalog,
  PlayerElementApi,
  Solution,
  Units,
} from '@astrolabe/core';
import type { ElementRegistration } from '../../../runtime.js';

export const OPEN_ANSWER_TAG = 'test-open-answer';
const PROMPT_TAG = 'test-prompt';
const NAMESPACE = 'test.open-answer';
/** = MAX_OPEN_ANSWER_LENGTH of @astrolabe/core (UTF-16 units here, as `maxlength` counts them: never more). */
const MAX_LENGTH = 2000;

export const openAnswerManifest: ComponentManifest = {
  tag: OPEN_ANSWER_TAG,
  version: 1,
  display: 'block',
  graded: false,
  attributes: [],
  children: [{ tag: PROMPT_TAG, visibility: 'public', content: 'inline', min: 1, max: 1, attributes: [] }],
  scoring: null,
  variants: null,
  slotKinds: ['open'],
  issues: [],
  messages: NAMESPACE,
  a11y: { pattern: 'textbox', keys: [] },
  cssParts: ['input'],
};

export const openAnswerMessages: readonly MessageCatalog[] = [
  {
    namespace: NAMESPACE,
    locale: 'en',
    messages: {
      'ui.label': 'Your answer',
      'editor.label': 'Open answer (test)',
      'editor.description': 'A question the teacher marks',
      'editor.template.reflection': 'Reflection',
      'editor.template.reflection.description': 'What the student learned today',
      'editor.template.opinion': 'Opinion',
      'template.prompt': 'Write your answer in a few sentences.',
      'template.reflection': 'What did you learn today, and what is still unclear?',
      'template.opinion': 'Do you agree? Give two reasons.',
    },
  },
  {
    namespace: NAMESPACE,
    locale: 'pl',
    messages: {
      'ui.label': 'Twoja odpowiedź',
      'editor.label': 'Odpowiedź otwarta (test)',
      'editor.description': 'Pytanie, które ocenia nauczyciel',
      'editor.template.reflection': 'Refleksja',
      'editor.template.reflection.description': 'Czego uczeń dziś się nauczył',
      'editor.template.opinion': 'Opinia',
      'template.prompt': 'Napisz odpowiedź w kilku zdaniach.',
      'template.reflection': 'Czego dziś się nauczyłeś i co jest jeszcze niejasne?',
      'template.opinion': 'Zgadzasz się? Podaj dwa powody.',
    },
  },
];

/** The authoring side: data only, as a component's `editor.ts`. */
export const openAnswerEditor: EditorDescriptor = {
  manifest: openAnswerManifest,
  messages: openAnswerMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'text-align-left',
  idPrefix: 'open',
  template: `<${OPEN_ANSWER_TAG} id="{{id}}"><${PROMPT_TAG}>{{t:template.prompt}}</${PROMPT_TAG}></${OPEN_ANSWER_TAG}>`,
  templates: [
    {
      id: 'reflection',
      label: 'editor.template.reflection',
      description: 'editor.template.reflection.description',
      template: `<h3>{{t:editor.template.reflection}}</h3><${OPEN_ANSWER_TAG} id="{{id}}"><${PROMPT_TAG}>{{t:template.reflection}}</${PROMPT_TAG}></${OPEN_ANSWER_TAG}>`,
    },
    {
      id: 'opinion',
      label: 'editor.template.opinion',
      icon: 'chat-text',
      template: `<${OPEN_ANSWER_TAG} id="{{id}}"><${PROMPT_TAG}>{{t:template.opinion}}</${PROMPT_TAG}></${OPEN_ANSWER_TAG}>`,
    },
  ],
};

export const openAnswerDefinition: ComponentDefinition = {
  manifest: openAnswerManifest,
  messages: openAnswerMessages,
  validate() {},
  slots: (_element, context) => [{ id: context.opaque(), kind: 'open', key: {} }],
  toView(element, context): ElementNode {
    const { id: _id, v: _v, ...rest } = element.attrs;
    return {
      type: 'element',
      tag: OPEN_ANSWER_TAG,
      attrs: { id: context.opaque(), v: '1', ...rest },
      children: element.children.filter((n) => n.type === 'element' && n.tag === PROMPT_TAG),
    };
  },
};

/** The element's look, in tokens; one sheet for every instance, made on first use (there is no DOM in Node). */
let sheet: CSSStyleSheet | null = null;
const STYLES = `
:host { display: block; margin-block: 0 var(--astl-space-4); }
:host([hidden]) { display: none; }
.box { display: flex; flex-direction: column; gap: var(--astl-space-2); }
textarea {
  box-sizing: border-box; inline-size: 100%; min-block-size: 6rem;
  padding-block: var(--astl-space-2); padding-inline: var(--astl-space-3);
  border: var(--astl-outline-width) solid var(--astl-outline); border-radius: var(--astl-radius-m);
  background: var(--astl-surface); color: var(--astl-ink); font: inherit; resize: vertical;
}
textarea:focus-visible { outline: var(--astl-focus-width) solid var(--astl-focus); outline-offset: var(--astl-focus-offset); }
textarea:read-only { background: var(--astl-surface-raised); }
`;

/** Node has no HTMLElement: there the class exists but is never defined as an element. */
const Base = (globalThis.HTMLElement ?? class {}) as typeof HTMLElement;

export class OpenAnswerElement extends Base implements PlayerElementApi {
  #context: ElementContext | null = null;
  #value = '';
  #disabled = false;
  #box: HTMLTextAreaElement | null = null;
  /** Open answers get no verdict and have no solution: both are kept and never shown. */
  feedback: ElementFeedback | null = null;
  solution: Solution | null = null;

  get slotIds(): readonly string[] {
    return this.id === '' ? [] : [this.id];
  }

  getAnswers(): Answers {
    return this.#value === '' || this.id === '' ? {} : { [this.id]: this.#value };
  }

  setAnswers(answers: Answers): void {
    if (!Object.hasOwn(answers, this.id)) return;
    this.#value = answers[this.id] ?? '';
    if (this.#box !== null) this.#box.value = this.#value;
  }

  get disabled(): boolean {
    return this.#disabled;
  }

  set disabled(value: boolean) {
    this.#disabled = value;
    if (this.#box !== null) this.#box.readOnly = value;
  }

  units(): Units {
    return { answered: this.#value.trim() === '' ? 0 : 1, total: 1 };
  }

  attach(context: ElementContext): void {
    this.#context = context;
    this.#render();
  }

  connectedCallback(): void {
    this.#render();
  }

  #render(): void {
    const root = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
    if (this.#box === null) {
      if (sheet === null) {
        sheet = new CSSStyleSheet();
        sheet.replaceSync(STYLES);
      }
      root.adoptedStyleSheets = [sheet];
      const box = document.createElement('div');
      box.className = 'box';
      const input = document.createElement('textarea');
      input.setAttribute('part', 'input');
      input.rows = 4;
      input.maxLength = MAX_LENGTH;
      input.addEventListener('input', () => {
        this.#value = input.value;
        const detail = { answers: { [this.id]: input.value } };
        this.dispatchEvent(new CustomEvent('astl-change', { detail, bubbles: true, composed: true }));
      });
      box.append(document.createElement('slot'), input);
      root.append(box);
      this.#box = input;
    }
    const input = this.#box;
    input.value = this.#value;
    input.readOnly = this.#disabled;
    input.lang = this.closest('[lang]')?.getAttribute('lang') ?? '';
    input.setAttribute('aria-label', this.#context?.t('ui.label') ?? 'Your answer');
  }
}

/** The player registration (`definePlayer({ elements: [...] })`). */
export const openAnswerElement: ElementRegistration = {
  manifest: openAnswerManifest,
  element: OpenAnswerElement,
  messages: openAnswerMessages,
};
