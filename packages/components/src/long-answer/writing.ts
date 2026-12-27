/**
 * The editor of a formatted answer, on the page and in the whole window: tools over the text, the dock a formula is
 * typed in under it, and a foot that says how much is written. The text itself, and what the keys and the tools do to
 * it, are text.ts; the bars, the dock and the window are a board's (`@astl/player/controls`).
 *
 * A drawing is drawn on a sheet between the lines (sheet.ts), whose tools stand in the place of the text's own while it
 * is open: the text stands still then, and goes on after the drawing. A place too narrow to draw in gives the sheet a
 * window of its own.
 *
 * The engine (ProseMirror) draws the text into an element of its own, which goes with the frame from the page to the
 * window and back. The answer is reported at every change, a formula being typed in the dock too.
 */
import { directionOf, inertStyles } from '@astl/core';
import { formulaText, readFormula } from '@astl/core/formula';
import { readWriting, writingNotation } from '@astl/core/writing';
import {
  type Button,
  CONTROL_WORDS,
  chord,
  controlStyles,
  drawIcon,
  FormulaDock,
  Leaving,
  type OwnIcon,
  type RowPart,
  Tip,
  Toolbars,
  WholeWindow,
} from '@astl/player/controls';
import { styles } from '@astl/player/interaction';
import { keydownHandler } from '@tiptap/pm/keymap';
import { type Command, type EditorState, NodeSelection, type Transaction } from '@tiptap/pm/state';
import { EditorView, type NodeView } from '@tiptap/pm/view';
import {
  type CSSResult,
  css,
  html,
  type LitElement,
  nothing,
  type ReactiveController,
  render,
  type TemplateResult,
} from 'lit';
import { rems, WidthWatch } from '../width-watch.js';
import type { AstlDrawingSheet, createSheet } from './sheet.js';
import {
  addFormula,
  answerOf,
  caretIn,
  closeFormula,
  drawOn,
  editFormula,
  firstOn,
  hasMark,
  type List,
  linesAround,
  listOf,
  nextFormula,
  openFormula,
  openSheet,
  parserFor,
  pastedHtml,
  pastedText,
  pickedDrawing,
  removeDrawing,
  type Sheet,
  stepBack,
  stepOn,
  type TextMark,
  taken,
  textState,
  toggleList,
  toggleMark,
  typeAfterDrawing,
  typeFormula,
} from './text.js';
import { type TextOptions, type TextView, Written, writtenStyles } from './written.js';

/**
 * Narrower than this many px, the bar leaves out what the keyboard does too, sooner where it has the pen as well, and
 * the dock's notations go to it; under `NARROW` there is no room to draw in.
 */
const TIGHT = 420;
const TIGHT_WITH_PEN = 466;
const TIGHTEST = 300;
const NARROW = 560;
/** A window at least this many rem wide has the question beside the text. */
const WIDE = 62.5;

/** The count is announced once typing pauses this long, never on every key. */
const PAUSE_MS = 1000;

const FIELD = '.formula-input';
const TEXT = '.text';
const SHEET = 'astl-drawing-sheet';
const PEN = '.tool.draw';

const dot = (y: number): string => `M4.2 ${y}a.8.8 0 1 0 1.6 0a.8.8 0 1 0-1.6 0`;
const ICONS = {
  italic: ['M10.5 5h7M6.5 19h7M14.2 5L9.8 19'],
  underline: ['M7 4.5v6.3a5 5 0 0 0 10 0V4.5M5.5 20h13'],
  bullets: [`M10 6.5h10M10 12h10M10 17.5h10${dot(6.5)}${dot(12)}${dot(17.5)}`],
  numbers: [
    'M11 6.5h9M11 12h9M11 17.5h9M4.2 5.3l1.7-1v5M4.1 15c.3-1.3 2.8-1.2 2.8.3 0 1.2-2.8 1.9-2.8 3.5H7',
  ],
  saved: ['M7 18.5a4.3 4.3 0 0 1-.5-8.6 5.7 5.7 0 0 1 11-.3 4.5 4.5 0 0 1-.5 8.9zM9.3 13.6l2 2 3.7-3.9'],
} as const satisfies Record<string, OwnIcon>;

/** Keys that do something: `Mod` is the command key of this computer. */
const keys = (bindings: Readonly<Record<string, () => void>>): ReturnType<typeof keydownHandler> =>
  keydownHandler(
    Object.fromEntries(
      Object.entries(bindings).map(([key, press]) => [
        key,
        () => {
          press();
          return true;
        },
      ]),
    ),
  );

/** A drawing one works on. */
interface Drawing {
  readonly sheet: AstlDrawingSheet;
  /** The text it is in, as it was. */
  readonly open: Sheet;
  /** In a window of its own: how high the answer was on the page, which keeps its place there; null in the text. */
  readonly away: number | null;
}

export class Writing extends Written implements ReactiveController {
  readonly #host: LitElement;
  readonly #options: TextOptions;
  readonly #tip: Tip;
  readonly #rows: Toolbars;
  readonly #window: WholeWindow;
  readonly #dock: FormulaDock;
  readonly #leaving: Leaving;
  readonly #watch: WidthWatch;
  #listening: AbortController | null = null;

  #view: TextView | null = null;
  /** The answer last reported or taken: another one comes from outside. */
  #value = '';
  #state: EditorState;
  /** The engine's view of the text, while the element is on the page. */
  #editor: EditorView | null = null;
  #drawing: Drawing | null = null;
  /** What makes a sheet, once it has loaded. */
  #create: typeof createSheet | null = null;
  #coming: Promise<void> | null = null;
  /** The last change did not fit into an answer. */
  #full = false;
  /** A press of the mouse is being taken. */
  #pressed = false;
  /** The frame's own width on the page, in px. */
  #place = 0;
  #pause: ReturnType<typeof setTimeout> | undefined;

  // What the next render does: gives the focus to an element, keeps in sight what is being written.
  #focus: string | null = null;
  #beginning: string | undefined;
  #reveal = false;
  #focused = false;

  constructor(host: LitElement, options: TextOptions) {
    super(host, options, CONTROL_WORDS);
    const { words } = this;
    this.#host = host;
    this.#options = options;
    this.#state = textState([], []);
    this.#tip = new Tip(host.renderRoot as ShadowRoot);
    this.#rows = new Toolbars(host);
    this.#window = new WholeWindow(host, words, {
      leave: () => {
        if (this.#drawing === null) this.#shrink();
        else this.#drawing.sheet.done();
      },
      fitted: () => {
        this.#reveal = true;
      },
    });
    this.#dock = new FormulaDock(host, this.#rows, words, {
      typed: (latex) => {
        this.#do(typeFormula(latex));
        return openFormula(this.#state)?.latex === latex;
      },
      next: () => this.#run(nextFormula),
      done: () => this.#run(closeFormula),
    });
    // A formula is done once nobody types it, with a click in the text too.
    this.#leaving = new Leaving(host.renderRoot as ShadowRoot, '.dock', () => this.#do(closeFormula));
    this.#watch = new WidthWatch((width) => {
      if (width === this.#place) return;
      this.#place = width;
      host.requestUpdate();
    });
    host.addController(this);
  }

  // ------------------------------------------------------------------------------------------------- life

  hostConnected(): void {
    this.#tip.start();
    this.#listening = new AbortController();
    this.#window.listen(this.#listening.signal);
    this.#leaving.listen(this.#listening.signal);
    this.#host.requestUpdate();
  }

  hostDisconnected(): void {
    this.#listening?.abort();
    this.#tip.stop();
    this.#watch.stop();
    this.#rest();
  }

  /** Lets the engine and the window go; the text and its history stay. */
  #rest(): void {
    clearTimeout(this.#pause);
    this.#drawing = null;
    this.#editor?.destroy();
    this.#editor = null;
    this.#do(closeFormula);
    if (!this.#window.open) return;
    this.#window.hide();
    this.#options.closed?.();
  }

  hostUpdate(): void {
    this.#focused = this.#root.activeElement?.closest('.board') != null;
  }

  hostUpdated(): void {
    const root = this.#root;
    this.#watch.watch(root.querySelector('.astl-width-mark'));
    this.#window.updated();
    const active = root.activeElement;
    // Whatever had the focus may be gone (the dock, a tool): the text has it then, or the sheet in it.
    if (this.#focused && active === null) this.#focus ??= this.#drawing === null ? TEXT : SHEET;
    // The dock's field may come late, with its module: only to who still waits for it.
    if (this.#focus === FIELD && active === null) this.#focus = null;
    const target = this.#focus === null ? null : root.querySelector<HTMLElement>(this.#focus);
    if (target !== null) {
      this.#focus = null;
      if (target === this.#editor?.dom) this.#editor.focus();
      else target.focus({ preventScroll: true });
    }
    if (this.#dock.grew()) this.#reveal = true;
    if (this.#reveal) {
      this.#reveal = false;
      this.#show();
    }
  }

  /** The modules of the formula field and of the sheet, and what they load. */
  override get loading(): Promise<void> | null {
    return this.#dock.loading ?? (this.#create === null ? this.#coming : null) ?? super.loading;
  }

  /** Opens the whole window, the focus in the text. */
  open(): void {
    if (!this.#window.open) this.#expand();
  }

  /** Who wrote the answer in another field goes on after its `beginning`. */
  focus(beginning?: string): void {
    this.#beginning = beginning;
    this.#focus = TEXT;
    this.#host.requestUpdate();
  }

  get #root(): ShadowRoot {
    return this.#host.renderRoot as ShadowRoot;
  }

  /** Scrolls the formula being typed into sight, over the dock, or the caret. */
  #show(): void {
    const root = this.#root;
    const formula = root.querySelector('.text .open');
    if (formula !== null) {
      root.querySelector<HTMLElement>('.page')?.style.setProperty('--dock', `${this.#dock.height}px`);
      formula.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } else if (this.#editor?.hasFocus()) {
      this.#state = this.#state.apply(this.#state.tr.scrollIntoView());
      this.#editor.updateState(this.#state);
    }
  }

  // ------------------------------------------------------------------------------------------------- the text

  /** Says a message, in the whole window or on the page. */
  #say(text: string): void {
    if (!this.#window.say(text)) this.#options.announce(text);
  }

  #do(command: Command): void {
    command(this.#state, this.#dispatch, this.#editor ?? undefined);
  }

  /** What a tool does; the text goes on having the focus, unless the keyboard is on a tool of the bar. */
  #run(command: Command): void {
    this.#do(command);
    if (openFormula(this.#state) !== null) return;
    if (this.#root.activeElement?.closest('.tool:not(.dock .tool)') == null) this.#focus = TEXT;
    this.#host.requestUpdate();
  }

  /** What changes the text beside a formula that is being typed: that one is done then. */
  #edit(command: Command): void {
    this.#do(closeFormula);
    this.#run(command);
  }

  #step(back: boolean): void {
    const { doc } = this.#state;
    this.#run(back ? stepBack : stepOn);
    if (this.#state.doc !== doc) this.#say(this.words.t(back ? 'controls.undone' : 'controls.redone'));
  }

  #toggleFormula(): void {
    if (!this.#view?.tools.includes('formula')) return;
    // The text has the focus first: only then the dock's field takes it, whenever it is there.
    if (openFormula(this.#state) === null && this.#root.activeElement === null) this.#editor?.focus();
    this.#run(openFormula(this.#state) === null ? addFormula(this.#dock.notation) : closeFormula);
  }

  /** Tells the element what the answer is now. */
  #report(): void {
    const value = answerOf(this.#state.doc);
    if (value !== this.#value) {
      this.#value = value;
      this.#options.report(value);
      this.#countSoon();
    }
    this.#host.requestUpdate();
  }

  readonly #dispatch = (tr: Transaction): void => {
    const before = this.#state;
    const state = before.apply(tr);
    this.#state = state;
    this.#editor?.updateState(state);
    const { t } = this.words;
    if (tr.docChanged) {
      this.#full = state === before;
      if (this.#full) this.#say(t('writing.full'));
    }
    const formula = openFormula(state);
    if (formula !== null && formula.session !== openFormula(before)?.session) {
      const { latex } = formula;
      this.#dock.fill(latex, latex === '' ? this.#dock.notation : writingNotation(latex));
      this.#focus = FIELD;
    }
    this.#reveal ||= formula !== null;
    const { selection } = state;
    if (formula === null && selection instanceof NodeSelection && !selection.eq(before.selection)) {
      const picked = pickedDrawing(state);
      if (picked === null) {
        const latex = selection.node.attrs.latex as string;
        const read = readFormula(latex, { notation: writingNotation(latex), decimalComma: true });
        this.#say(t('writing.formula.is', { formula: formulaText(read) }));
      } else this.#say(t('writing.drawing.is', { drawing: this.named(picked.value) }));
    }
    this.#report();
  };

  #countSoon(): void {
    clearTimeout(this.#pause);
    this.#pause = setTimeout(() => {
      const least = this.#view?.least ?? null;
      // Who left the text meanwhile hears what they went on to: the next question, the result of a check.
      if (least !== null && this.#editor?.hasFocus()) this.#say(this.said(this.#value, least));
    }, PAUSE_MS);
  }

  /** What changed outside: another value (a restored answer, a new start). */
  #take(view: TextView): void {
    const { value, tools } = view;
    if (this.#view === null || value !== this.#value) {
      this.#value = value;
      this.#full = false;
      this.#drawing = null;
      this.#state = textState(readWriting(value), tools, this.#beginning);
      this.#editor?.updateState(this.#state);
    }
    this.#beginning = undefined;
    this.#view = view;
  }

  /** A press on a formula opens it, one on the formula that is open too. */
  readonly #press = (_editor: EditorView, _pos: number, _node: unknown, pos: number): boolean =>
    editFormula(pos)(this.#state, this.#dispatch);

  // ------------------------------------------------------------------------------------------------- drawings

  /** There is no room to draw in: a sheet has a window of its own. */
  get #cramped(): boolean {
    const { open, phone, size } = this.#window;
    return open ? phone || size[0] < NARROW : this.#place < NARROW;
  }

  /** Opens the drawing that is picked, else a new one where the caret is. */
  #draw(): void {
    const view = this.#view;
    if (view === null || this.#drawing !== null) return;
    if (this.#create === null) {
      this.#coming ??= import('./sheet.js').then(
        (module) => {
          this.#create = module.createSheet;
          if (this.#editor !== null) this.#draw();
        },
        () => {
          // A chunk that failed (offline, a new deployment) may load with the next press.
          this.#coming = null;
        },
      );
      return;
    }
    this.#do(closeFormula);
    const open = openSheet(this.#state);
    const away = this.#cramped ? this.#host.offsetHeight : null;
    const { words } = this;
    let mine = this.#value;
    const sheet = this.#create({
      name: words.t('writing.draw'),
      value: firstOn(open),
      away: away !== null,
      graphs: view.graphs,
      // In the text from its first line on: whatever ends the work, nothing of it is lost.
      fits: (value) => drawOn(open, value) !== null,
      report: (value) => {
        // An answer from outside takes the place of what is on the sheet too.
        if (this.#value !== mine) return;
        this.#state = drawOn(open, value) ?? this.#state;
        this.#report();
        mine = this.#value;
      },
      announce: (text) => this.#say(text),
      closed: () => this.#putAway(),
      t: words.t,
      get ui() {
        return words.ui;
      },
      get lang() {
        return words.lang;
      },
    });
    const { lang } = words;
    const still = (slot: string, lines: ReturnType<typeof linesAround>[0], first: number): TemplateResult =>
      html`<div
        class="text still"
        slot=${slot}
        lang=${lang || nothing}
        dir=${directionOf(lang)}
        @click=${(event: MouseEvent) => this.#goTo(event, first)}
        >${this.elements(lines)}</div
      >`;
    const [over, under] = linesAround(open);
    const written = under.filter(({ drawing }) => drawing === undefined).length;
    render(
      away === null
        ? [still('over', over, 0), still('under', under, -written)]
        : html`<div slot="question">${view.task.content}</div>`,
      sheet,
    );
    this.#drawing = { sheet, open, away };
    this.#focus = SHEET;
    this.#host.requestUpdate();
  }

  /** Done with the sheet: what is on it is in the text already, and the text goes on after it. */
  #putAway(): void {
    const drawing = this.#drawing;
    if (drawing === null) return;
    this.#drawing = null;
    const { open } = drawing;
    if (this.#state === open.before) this.#state = drawOn(open, firstOn(open)) ?? this.#state;
    this.#editor?.updateState(this.#state);
    // Where it has a window of its own there is a keyboard on the screen: the text does not call it up.
    this.#focus = drawing.away === null ? TEXT : PEN;
    this.#reveal = true;
    this.#host.requestUpdate();
  }

  /** A press on the text around a sheet, whose lines are counted from `first`: it goes on there. */
  #goTo(event: MouseEvent, first: number): void {
    const text = event.currentTarget as Element;
    const line = [...text.querySelectorAll('p, li')].findLastIndex(
      (one) => one.getBoundingClientRect().top <= event.clientY,
    );
    this.#drawing?.sheet.done();
    this.#state = caretIn(this.#state, first + Math.max(0, line));
    this.#editor?.updateState(this.#state);
  }

  #remove(): void {
    this.#run(removeDrawing);
    this.#say(this.words.t('writing.drawing.removed'));
  }

  /** A drawing in the text: its picture, and what to do with it once it is picked. */
  readonly #picture = ({ attrs }: { readonly attrs: { readonly value?: string } }): NodeView => {
    const dom = this.drawing(attrs.value as string);
    const pill = document.createElement('div');
    return {
      dom,
      selectNode: () => {
        const { t } = this.words;
        const button = (key: string, icon: Button['icon'], press: () => void): Button => {
          const words = t(key);
          return { label: words, words, icon: icon as OwnIcon, look: 'words', press };
        };
        dom.classList.add('picked');
        dom.append(pill);
        const buttons = [
          button('writing.drawing.open', 'pen', () => this.#draw()),
          button('writing.drawing.remove', 'delete', () => this.#remove()),
        ];
        render(this.#rows.render('drawing', t('writing.draw'), 'pill', buttons), pill);
      },
      deselectNode: () => {
        dom.classList.remove('picked');
        pill.remove();
      },
      stopEvent: (event) => pill.contains(event.target as Element),
      ignoreMutation: () => true,
    };
  };

  /** The engine's element, made where it can be let go of again: on the page. */
  #page(view: TextView): Node | typeof nothing {
    if (!this.#host.isConnected) return nothing;
    this.#editor ??= new EditorView(null, {
      state: this.#state,
      dispatchTransaction: this.#dispatch,
      domParser: parserFor(view.tools),
      transformPastedHTML: inertStyles,
      clipboardParser: pastedHtml,
      clipboardTextParser: pastedText,
      transformPasted: (slice) => taken(slice, view.tools),
      clipboardTextSerializer: ({ content }) => content.textBetween(0, content.size, '\n'),
      nodeViews: { drawing: this.#picture },
      // A second press right after the first is one more on the same formula, not on a word of the text.
      handleClickOn: this.#press,
      // Nor does the browser select a word beside a drawing.
      handleDoubleClickOn: (editor, pos, node, at) =>
        node.type.name === 'drawing' || this.#press(editor, pos, node, at),
      handleTripleClickOn: this.#press,
      handleTextInput: (_editor, _from, _to, text) => typeAfterDrawing(text)(this.#state, this.#dispatch),
      handleKeyDown: (editor, event) => {
        if (event.key === 'Escape' && this.#window.open) this.#shrink();
        else if (event.key === 'Enter' && pickedDrawing(this.#state) !== null) this.#draw();
        else return this.#keys(editor, event);
        return true;
      },
      // Who presses a place sees it: the text stays where it is, or the release would fall on something else.
      handleScrollToSelection: () => this.#pressed,
      handleDOMEvents: {
        // The engine takes the press right after this, before anything else can run.
        mousedown: () => {
          this.#pressed = true;
          queueMicrotask(() => {
            this.#pressed = false;
          });
          return false;
        },
        // The first press picked it, and the mouse is up: a sheet under it sooner would take the press for its own.
        dblclick: (_editor, event) => {
          if (pickedDrawing(this.#state) === null || (event.target as Element).closest('.picture') === null)
            return false;
          this.#draw();
          return true;
        },
        // The field of formulas is there by the first one: what is typed at once goes in it, not in the text.
        focus: () => {
          if (this.#view?.tools.includes('formula')) this.#dock.load();
          return false;
        },
        // Several lines at once, as the clipboard of a phone's keyboard gives them: put in by Chromium itself, they
        // would leave the caret short of their end by a letter for each paragraph.
        beforeinput: (editor, event) => {
          if (event.inputType !== 'insertText' || !event.data?.includes('\n')) return false;
          event.preventDefault();
          return editor.pasteText(event.data);
        },
      },
      // Under the bar, which stays in the window over a long text, and over the edge of the window.
      scrollThreshold: { top: 120, bottom: 72, left: 0, right: 0 },
      scrollMargin: { top: 120, bottom: 72, left: 5, right: 5 },
      attributes: (state) => {
        const { task, placeholder } = this.#view as TextView;
        const { t, lang } = this.words;
        const blank = state.doc.content.size === 2 && openFormula(state) === null;
        return {
          class: blank ? 'text blank' : 'text',
          role: 'textbox',
          'aria-multiline': 'true',
          'aria-labelledby': task.id,
          'aria-describedby': 'count',
          'aria-placeholder': placeholder ?? t('writing.hint'),
          spellcheck: 'false',
          tabindex: '0',
          dir: directionOf(lang),
          ...(lang === '' ? {} : { lang }),
          // Nobody types in a drawing: a phone shows no keyboard for it.
          ...(pickedDrawing(state) === null ? {} : { inputmode: 'none' }),
        };
      },
    });
    return this.#editor.dom;
  }

  // ------------------------------------------------------------------------------------------------- the frame

  #expand(): void {
    this.#window.show(this.#host.offsetHeight);
    this.#focus = this.#drawing !== null ? SHEET : openFormula(this.#state) === null ? TEXT : FIELD;
  }

  #shrink(): void {
    this.#do(closeFormula);
    this.#window.hide();
    this.#focus = '[data-row="window"] .tool';
    this.#options.closed?.();
  }

  /** A press on a tool leaves the focus in the text or in the dock's field. */
  readonly #onMouseDown = (event: MouseEvent): void => {
    const target = event.target as Element;
    if (target.closest('.tool, .dock') !== null && !target.matches('input')) event.preventDefault();
  };

  /** In the text and on the tools alike. */
  readonly #keys = keys({
    'Mod-z': () => this.#step(true),
    'Mod-Shift-z': () => this.#step(false),
    'Mod-y': () => this.#step(false),
    'Mod-e': () => this.#toggleFormula(),
  });

  /** Who goes out of the text or the dock may leave the formula that is open now, never one that opens later. */
  readonly #onFocusOut = (): void => {
    if (openFormula(this.#state) !== null) this.#leaving.focusOut();
  };

  /** In the dock, where the field undoes what is typed in it by itself. */
  readonly #dockKeys = keys({
    Escape: () => this.#run(closeFormula),
    'Mod-Enter': () => this.#run(closeFormula),
    'Mod-e': () => this.#run(closeFormula),
  });
  readonly #fieldKeys = keys({ Enter: () => this.#run(nextFormula) });

  readonly #onKey = (event: KeyboardEvent): void => {
    const editor = this.#editor;
    if (editor === null || this.#drawing !== null || event.defaultPrevented || event.isComposing) return;
    const target = event.target as HTMLElement;
    const done =
      target.closest('.dock') === null
        ? this.#keys(editor, event)
        : this.#dockKeys(editor, event) || (target.matches(FIELD) && this.#fieldKeys(editor, event));
    if (done) event.preventDefault();
  };

  /** The tools a place of this many px has room for. */
  #tools(room: number): readonly RowPart[] {
    const state = this.#state;
    const { t } = this.words;
    const { tools } = this.#view as TextView;
    const draws = tools.includes('draw');
    const tight = room < (draws ? TIGHT_WITH_PEN : TIGHT);
    const mark = (name: TextMark, icon: Button['icon'], letter: string): Button => ({
      label: t(`writing.${name}`),
      icon: icon as OwnIcon,
      ...chord(letter),
      pressed: hasMark(state, name),
      press: () => this.#edit(toggleMark(name)),
    });
    const list = (name: List, digit: string): Button => ({
      label: t(`writing.${name}`),
      icon: ICONS[name],
      ...chord(digit, true),
      pressed: listOf(state) === name,
      press: () => this.#edit(toggleList(name)),
    });
    const typing = openFormula(state) !== null;
    const formula: Button = {
      label: t('writing.formula'),
      icon: 'formula',
      ...chord('E'),
      pressed: typing,
      press: () => this.#toggleFormula(),
    };
    const pen: Button = { label: t('writing.draw'), icon: 'pen', look: 'draw', press: () => this.#draw() };
    const groups: readonly (readonly RowPart[])[] = [
      ...(tools.includes('format') && !(tight && typing)
        ? [
            [
              mark('bold', 'bold', 'B'),
              ...(room < TIGHTEST && draws ? [] : [mark('italic', ICONS.italic, 'I')]),
              ...(room < TIGHTEST || (tight && draws) ? [] : [mark('underline', ICONS.underline, 'U')]),
            ],
            [list('bullets', '8'), ...(tight ? [] : [list('numbers', '7')])],
          ]
        : []),
      [
        ...(tools.includes('formula') ? [formula, ...(tight && typing ? this.#dock.notations() : [])] : []),
        ...(draws && !(tight && typing) ? [pen] : []),
      ],
    ];
    return groups
      .filter((group) => group.length > 0)
      .flatMap((group, i): readonly RowPart[] => (i === 0 || tight ? group : ['rule', ...group]));
  }

  #history(room: number): readonly Button[] {
    const { t } = this.words;
    const undo: Button = {
      label: t('controls.undo'),
      icon: 'undo',
      ...chord('Z'),
      off: !stepBack(this.#state),
      press: () => this.#step(true),
    };
    const redo: Button = {
      label: t('controls.redo'),
      icon: 'redo',
      ...chord('Z', true),
      off: !stepOn(this.#state),
      press: () => this.#step(false),
    };
    return room < TIGHT ? [undo] : [undo, redo];
  }

  #foot(view: TextView, whole: boolean): TemplateResult {
    const { t } = this.words;
    const label = t('controls.window');
    const saved = view.kept && this.#value !== '';
    return html`<div class="foot">
      ${saved ? html`<p class="saved">${drawIcon(ICONS.saved)}${t('writing.saved')}</p>` : nothing}
      ${this.count(this.#value, view.least)}
      ${
        whole
          ? nothing
          : this.#rows.render('window', label, 'group', [
              { label, words: label, icon: 'window', look: 'words', press: () => this.#expand() },
            ])
      }
    </div>`;
  }

  #frame(view: TextView): TemplateResult {
    const whole = this.#window.open;
    const phone = whole && this.#window.phone;
    const room = whole ? this.#window.size[0] : this.#place;
    const beside = whole && rems(room) >= WIDE;
    const { t, ui } = this.words;
    const label = t('controls.tools');
    const typing = openFormula(this.#state) !== null;
    const narrow = room < NARROW;
    const task = beside
      ? { ...view.task, content: html`<p class="title">${t('writing.task')}</p>${view.task.content}` }
      : view.task;
    // The notations: beside the field, in a narrow window as one button; on a narrow page in the bar.
    const notations = !narrow ? this.#dock.notations() : whole ? [this.#dock.chemistry()] : [];
    const sheet = this.#drawing?.sheet;
    if (sheet !== undefined) sheet.first = whole ? (this.#window.task(task) as Button) : null;
    return html`<div
      class="board"
      part="input"
      lang=${ui.lang}
      dir=${ui.dir}
      data-own-keys
      ?data-beside=${beside}
      ${styles({ '--rows': `${view.rows}`, ...this.#window.edges })}
      @keydown=${this.#onKey}
      @mousedown=${this.#onMouseDown}
      @focusout=${this.#onFocusOut}
    >
      ${
        sheet !== undefined
          ? whole
            ? this.#window.strip(task)
            : nothing
          : whole
            ? html`${this.#rows.render('tools', label, 'bar top', [
                this.#window.task(task),
                'push',
                ...(phone ? [] : [...this.#tools(room), 'push' as const]),
                ...this.#history(TIGHT),
                this.#window.done(),
              ])}${this.#window.strip(task, phone && typing)}`
            : this.#rows.render('tools', label, room < TIGHTEST ? 'bar close' : 'bar', [
                ...this.#tools(room),
                'push',
                ...this.#history(room),
              ])
      }
      ${sheet === undefined ? html`<div class="page">${this.#page(view)}</div>` : html`${sheet}`}
      ${this.#full ? html`<p class="notice">${t('writing.full')}</p>` : nothing}
      ${typing ? this.#dock.render(t('writing.formula.field'), notations, narrow) : nothing}
      ${
        !phone
          ? this.#foot(view, whole)
          : typing
            ? nothing
            : html`<div class="bar bottom"
                >${this.#rows.render('phone', label, 'group', this.#tools(room))}${this.count(this.#value, view.least)}</div
              >`
      }
    </div>`;
  }

  override render(view: TextView): TemplateResult {
    if (view.locked) {
      if (this.#editor !== null) this.#rest();
      this.#view = null;
      return super.render(view);
    }
    this.#take(view);
    // Not laid out yet (a player shows its content once it is ready): as wide as a player's card leaves in this window,
    // so that little moves when it is.
    this.#place ||= this.#host.clientWidth || Math.min(this.#window.size[0] - 64, 692);
    // Nothing goes on where there is no room for it any more (a tablet turned upright).
    if (this.#drawing?.away === null && this.#cramped) this.#drawing.sheet.done();
    const mark = html`<div class="astl-width-mark"></div>`;
    const { sheet, away = null } = this.#drawing ?? {};
    // In its own window a sheet has the question too, and all of the answer is behind it.
    const frame = away === null ? this.#frame(view) : html`${sheet}`;
    if (this.#window.open) return html`${mark}${this.#window.render(view.task, frame)}`;
    return away === null
      ? html`${mark}${view.task.content}${frame}`
      : html`${mark}<div class="away" ${styles({ 'block-size': `${away}px` })}>${frame}</div>`;
  }
}

export const writingStyles: readonly CSSResult[] = [
  ...writtenStyles,
  ...controlStyles,
  css`
    .board:not(.window *):has(.text:focus-visible) {
      outline: var(--astl-focus-width) solid var(--astl-focus);
      outline-offset: var(--astl-focus-offset);
    }
    .page {
      overflow: auto hidden;
      scrollbar-width: thin;
    }
    .bar.close {
      gap: 1px;
      padding-inline: 2px;
    }
    .bar.close .tool:focus-visible:not([aria-pressed='true']),
    .foot .tool:focus-visible {
      outline-offset: -1px;
    }
    .page > .text {
      position: relative;
      min-inline-size: fit-content;
      cursor: text;
    }
    .page > .text:focus-visible {
      outline: none;
    }
    .text.blank::before {
      content: attr(aria-placeholder) / '';
      position: absolute;
      color: var(--astl-ink-muted);
      pointer-events: none;
    }
    .text .formula {
      display: inline-block;
      padding-inline: 1px;
      border-radius: 5px;
      cursor: pointer;
      scroll-margin-block: calc(var(--astl-sticky-top, 0px) + var(--astl-target-min) + 26px)
        calc(var(--dock, 0px) + 16px);
    }
    @media (hover: hover) {
      .text .formula:hover {
        background: var(--astl-accent-soft);
      }
    }
    .text .formula:is(.open, .ProseMirror-selectednode) {
      outline: 2px solid var(--astl-accent);
      outline-offset: 3px;
    }
    .text .formula:empty {
      min-inline-size: 1.6em;
      block-size: 1.3em;
      vertical-align: -0.25em;
    }
    .text.ProseMirror-hideselection {
      caret-color: transparent;
    }
    .text.ProseMirror-hideselection ::selection {
      background: transparent;
    }
    .text img {
      display: inline;
      margin: 0;
      border: 0;
    }
  `,
  // A drawing in the text, picked; and the text around the sheet it is drawn on, as far from the sides as the sheet is.
  // What is open over the sheet (the palette of figures) goes on past the frame where that is lower.
  css`
    .page .drawn > .picture {
      cursor: pointer;
    }
    .picked > .picture {
      outline: 2.5px solid var(--astl-accent);
      outline-offset: 1px;
    }
    .drawn .pill {
      position: absolute;
      inset-block-end: 6px;
      inset-inline-start: 6px;
      z-index: 1;
      flex-wrap: wrap;
      max-inline-size: calc(100% - 12px);
      padding: 1px;
      border: 1px solid var(--astl-line);
      border-radius: calc(var(--astl-radius-s) + 2px);
      background: var(--astl-surface);
      color: var(--astl-ink);
      box-shadow: 0 2px 10px color-mix(in srgb, var(--astl-ink) 14%, transparent);
      font: 400 var(--astl-size-ui) / 1.4 var(--astl-font-body);
      white-space: normal;
      cursor: default;
    }
    .drawn .words {
      padding-inline: 10px;
    }
    astl-drawing-sheet {
      --astl-text-inset: clamp(16px, 4%, 34px);
    }
    .board:has(> astl-drawing-sheet[data-open]) {
      overflow: visible;
    }
    .text.still {
      min-block-size: 0;
      cursor: text;
    }
    .still[slot='over'] {
      padding-block-end: 0;
    }
    .still[slot='under'] {
      padding-block-start: 0;
    }
    [slot='question'] > .prompt {
      margin-block-end: 0;
    }
    .away {
      overflow: hidden;
    }
  `,
  css`
    .notice {
      flex: none;
      margin: 0;
      padding: var(--astl-space-2) clamp(12px, 4%, 34px);
      border-block-start: 1px solid var(--astl-warning);
      background: var(--astl-warning-soft);
      font-weight: 600;
    }
    .saved {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin: 0;
      color: var(--astl-ink-muted);
    }
    .saved > .icon {
      inline-size: 22px;
      block-size: 22px;
    }
    @media print {
      .saved,
      .foot .tool,
      .drawn .pill {
        display: none;
      }
      .text.blank::before {
        content: none;
      }
    }
  `,
  // The whole window: a column of text no wider than one reads with ease, the question over it or beside it.
  css`
    .window .page {
      flex: 1;
      min-block-size: 0;
      overflow: auto;
      overscroll-behavior: contain;
    }
    .window .text {
      min-block-size: 100%;
      padding-block: 28px 40vh;
      padding-inline: max(16px, (100% - 47rem) / 2);
      font-size: max(var(--astl-size-content), 19px);
    }
    .window astl-drawing-sheet {
      --astl-text-inset: max(16px, (100% - 47rem) / 2);
    }
    .window .still {
      min-block-size: 0;
    }
    .window .still[slot='over'] {
      padding-block-end: 0;
    }
    .window .still[slot='under'] {
      padding-block-start: 0;
    }
    .window .foot {
      padding-inline: 28px;
    }
    .strip > .prompt {
      margin-block-end: 0;
    }
    .bar.bottom {
      justify-content: flex-start;
      gap: 0;
    }
    .bar.bottom > .count {
      padding-inline-end: 10px;
    }
    .board[data-beside]:has(> .strip:not([hidden])) {
      display: grid;
      grid-template: auto minmax(0, 1fr) auto auto auto / minmax(18rem, 27rem) minmax(0, 1fr);
    }
    [data-beside] > :is(.bar, .foot) {
      grid-column: 1 / -1;
    }
    [data-beside] > :is(.page, .notice, .dock) {
      grid-column: 2;
    }
    [data-beside] > .page {
      grid-row: 2;
    }
    [data-beside] > .notice {
      grid-row: 3;
    }
    [data-beside] > .dock {
      grid-row: 4;
    }
    [data-beside] > .foot {
      grid-row: 5;
    }
    [data-beside] > .strip {
      grid-area: 2 / 1 / 5 / 2;
      max-block-size: none;
      padding: 26px 28px;
      border-block-end: 0;
      border-inline-end: 1px solid var(--astl-line);
    }
    .strip > .title {
      margin: 0;
      margin-block-end: var(--astl-space-3);
      font-weight: 800;
    }
  `,
];
