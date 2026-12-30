import { type AttemptPolicy, type Issue, PRACTICE_POLICY } from '@astl/core';
import type { AstlPlayer, FieldLook, FileStore, HintPosition, PageNav } from '@astl/player';
import {
  type CSSResultGroup,
  css,
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit';
import { AuthoringElement } from './base.js';
import { issueStyles, renderIssues } from './issue-list.js';
import { keepPlayerEvents, registerPlayer } from './play.js';
import { inheritTokens, kitStyles, NarrowCard, narrowCard, narrowMark } from './styles.js';

type PreviewState = 'idle' | 'loading' | 'ready' | 'invalid' | 'failed';

/**
 * The parts of the player's help and of its comparisons with a model answer, forwarded under their own names, so a
 * host's stylesheet for what its students see reaches the preview's too (`astl-preview::part(hint-cost)`).
 */
const PLAYER_PARTS =
  'help, check, check-summary, help-actions, check-button, hint-offer, hint-button, hint-icon, hint-cost, hints, hint, hint-label, hint-key, hint-button-key, hint-label-key, hint-star, help-feedback, help-why, help-problem, help-top, help-offer, help-button, help-icon, help-note, help-note-label, why-offer, why-button, why-icon, why, why-label, hint-close, why-close, help-close, help-tip, rubric, rubric-actions, rubric-button, rubric-reason, rubric-box, rubric-title, model-answer, criteria, criterion, rubric-missing, teacher-points, teacher-points-waiting, teacher-points-given';

/**
 * `<astl-preview>`: a button that compiles the current source with a throw-away salt and plays it in `<astl-player>`
 * with local grading and the authoring's style templates, the way a student sees it, under `policy`. Invalid sources
 * show their errors instead. Tokens set on the preview reach the player; the player's events stay inside.
 */
export class AstlPreview extends AuthoringElement {
  static override properties: PropertyDeclarations = {
    ...AuthoringElement.properties,
    policy: { attribute: false },
    hintPosition: { attribute: 'hint-position', reflect: true },
    fieldLook: { attribute: 'field-look', reflect: true },
    pageNav: { attribute: 'page-nav', reflect: true },
    fileStore: { attribute: false },
  };

  static override styles: CSSResultGroup = [
    kitStyles,
    issueStyles,
    inheritTokens('astl-player'),
    narrowCard,
    css`
      .bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--astl-space-2) var(--astl-space-3);
      }
      astl-player {
        border-radius: var(--astl-radius-m);
        overflow: hidden;
      }
      astl-player[hidden] {
        display: none;
      }
    `,
  ];

  /**
   * The policy the preview plays and grades under, the one the host's students get (default `PRACTICE_POLICY`). A
   * change plays the preview again, once it has been shown.
   */
  declare policy: AttemptPolicy;
  /**
   * Where the player puts a question's hint (`hint-position`), as on `<astl-player>`: `row`, in its help row after its
   * Check (the default), or `top`, at the top of the question; another value is `row`. Set it as the host's students'
   * player has it. A change applies at once.
   */
  declare hintPosition: HintPosition;
  /**
   * How the player's fields in running text look (`field-look`), as on `<astl-player>`: `box` (the default) or `line`,
   * a line under each. Set it as the host's students' player has it. A change applies at once.
   */
  declare fieldLook: FieldLook;
  /**
   * How the player shows a view of several pages (`page-nav`), as on `<astl-player>`: `bar` (the default) or
   * `contents`, a table of contents. Set it as the host's students' player has it. A change applies at once.
   */
  declare pageNav: PageNav;
  /**
   * Where the player's questions send the files an author tries them with (`AstlPlayer.fileStore`). Null, the default:
   * they say that files are off. Set it where the host's students have such a place, best to one that forgets.
   */
  declare fileStore: FileStore | null;

  #state: PreviewState = 'idle';
  #issues: readonly Issue[] = [];
  /** The source the issues are about. */
  #narrow = new NarrowCard(this);
  #source = '';
  #stale = false;
  #generation = 0;

  constructor() {
    super();
    this.policy = PRACTICE_POLICY;
    this.hintPosition = 'row';
    this.fieldLook = 'box';
    this.pageNav = 'bar';
    this.fileStore = null;
  }

  protected override createRenderRoot(): HTMLElement | DocumentFragment {
    const root = super.createRenderRoot();
    keepPlayerEvents(root);
    return root;
  }

  /** `idle`, `loading`, `ready`, `invalid` (errors shown) or `failed`. */
  get state(): PreviewState {
    return this.#state;
  }

  /** The player, once the first preview started. */
  get player(): AstlPlayer | null {
    return this.renderRoot?.querySelector<AstlPlayer>('astl-player') ?? null;
  }

  /** Compiles the current source and plays it. Resolves when the player is ready or the errors are shown. */
  async refresh(): Promise<void> {
    const { authoring, adapter } = this;
    if (authoring === null || adapter === null) return;
    const generation = ++this.#generation;
    this.#stale = false;
    try {
      registerPlayer(authoring);
      this.#set('loading');
      const source = adapter.getSource();
      const { policy } = this;
      const result = await authoring.preview(source, { policy });
      if (generation !== this.#generation) return;
      if (!result.ok) {
        this.#issues = result.issues.filter((i) => i.severity === 'error');
        this.#source = source;
        this.#set('invalid');
        await this.updateComplete;
        return;
      }
      await this.updateComplete;
      const player = this.player;
      if (player === null) throw new Error('astl-player is not rendered');
      await player.load({
        view: result.view,
        checker: result.checker,
        policy,
        snapshot: null,
      });
      if (generation === this.#generation) this.#set('ready');
    } catch {
      if (generation === this.#generation) this.#set('failed');
    }
    await this.updateComplete;
  }

  #set(state: PreviewState): void {
    this.#state = state;
    this.requestUpdate();
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    if (changed.has('policy') && changed.get('policy') !== undefined && this.#state !== 'idle')
      void this.refresh();
  }

  protected override sourceChanged(): void {
    if (this.#state === 'idle' || this.#stale) return;
    this.#stale = true;
    this.requestUpdate();
  }

  protected override selectionChanged(): void {
    // The preview does not depend on the cursor.
  }

  protected override render(): TemplateResult | typeof nothing {
    const { authoring, adapter } = this;
    if (authoring === null) return nothing;
    const state = this.#state;
    const { lang, dir } = this.ui;
    let message: TemplateResult | typeof nothing = nothing;
    if (state === 'idle') message = html`<p class="note">${this.t('preview.hint')}</p>`;
    else if (state === 'loading') message = html`<p class="note">${this.t('preview.loading')}</p>`;
    else if (state === 'failed') message = html`<p class="note">${this.t('preview.failed')}</p>`;
    else if (state === 'invalid') {
      message = html`<p class="note">${this.t('preview.invalid', { count: this.#issues.length })}</p>
        ${renderIssues(this.#issues, authoring, adapter, this.#source)}`;
    }
    const theme = this.getAttribute('data-theme') ?? 'light';
    return html`${narrowMark}<section
      class="kit"
      part="root"
      lang=${lang}
      dir=${dir}
      aria-labelledby="title"
      data-narrow=${this.#narrow.step || nothing}
    >
      <div class="bar">
        <h2 class="title" id="title" part="title">${this.t('preview.title')}</h2>
        <button type="button" class="primary" part="button" ?disabled=${adapter === null} @click=${() => this.refresh()}>
          ${this.t(state === 'idle' ? 'preview.show' : 'preview.refresh')}
        </button>
      </div>
      <div role="status">${this.#stale ? html`<p class="note">${this.t('preview.stale')}</p>` : nothing}</div>
      ${message}
      ${
        state === 'idle'
          ? nothing
          : html`<astl-player part="player" exportparts=${PLAYER_PARTS} locale=${authoring.locale} theme=${theme}
              .hintPosition=${this.hintPosition} .fieldLook=${this.fieldLook} .pageNav=${this.pageNav} .fileStore=${this.fileStore}
              ?hidden=${state !== 'ready'}></astl-player>`
      }
    </section>`;
  }
}
