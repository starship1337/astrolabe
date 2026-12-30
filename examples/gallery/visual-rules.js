// The rules of `pnpm check:visual` (check-visual.mjs), run inside a gallery page: DOM measurements and computed
// styles of every player on it, no pixels. A classic script: it defines `window.astlVisualCheck(run)`, which returns
// { failures, unhyphenated }: the failures as { rule, type, fixture, state, element, detail }, and per language this
// browser cannot hyphenate the number of words `word-break` left unjudged. What each rule checks is in RULES below.
(() => {
  /** Rule names and what they check (check-visual.mjs prints these with --rules). */
  const RULES = {
    overflow: 'a box spills its content, or reaches past the container width (not inside a scroller)',
    clipped:
      'a box that hides overflow cuts its text off without an ellipsis (fields included); a checked field cuts its answer off at all',
    'word-break':
      'a word breaks across lines without hyphenation in its own language (in a hyphens: auto box, only judged where this browser hyphenates the language)',
    overlap:
      'interactive or marked boxes (targets, chips, zones, pins, verdict boxes, solution lines) touch or overlap',
    contrast: 'text under 4.5:1 (3:1 when large) against what is behind it',
    border:
      'the edge of an interactive box under 3:1 against what is around it (and no fill that reaches it)',
    mark: 'a drawn mark (a line or a stroke over a grid) under 3:1',
    target: 'a target under 44 by 44 px (24 px in running text or a grid of cells)',
    'pick-verdict': 'a picked box whose edge or fill is close to the success or danger colour (CIEDE2000)',
    'pick-hue': 'a checked control in a picked box in another colour than the box',
    'hc-pick': 'in hc, a picked box without the selected bar (or a line of its own), or without bold text',
    'verdict-early': 'a verdict before any check',
    lookalike: 'a box that is no verdict drawn in the success or danger colour',
    solution: 'a "correct answer" line unlike the others of its kind (icon, colours, size, case)',
    empty: 'an empty slot unlike the others (dotted, muted, no fill), or left unmarked among marked items',
    fill: 'verdict boxes of one verdict filled unlike each other',
    alike: 'the same part (prompt, hint, option, field, chip, button) styled unlike across types',
    'hint-stop': 'a hint that does not end with a full stop',
    placeholder: 'a placeholder in another colour than the muted ink',
    'textarea-lines': 'a text area whose height is not whole lines',
    disabled: 'an unavailable button that looks like an available one',
    media: 'a media file or captions track that failed to load',
    wrap: 'a button label that wraps',
  };

  const TARGETS = [
    'button',
    'a[href]',
    'input:not([type="hidden"])',
    'select',
    'textarea',
    'summary',
    '[role="combobox"]',
    '[role="button"]',
    '[role="checkbox"]',
    '[role="radio"]',
    '[role="option"]',
    '[role="switch"]',
    // Not the empty corner over a grid's row names.
    '[role="gridcell"]:not(:empty)',
  ].join(',');
  /** Boxes that show a pick: options, chips and tiles, a turned card, a lifted item, a selected word, a waiting gap. */
  const PICKED = [
    '[data-selected]',
    '[data-picked]',
    '[data-open]',
    '[data-lifted]',
    '[role="checkbox"][aria-checked="true"]',
    '.control[aria-pressed="true"]',
    '.cell[data-word]',
  ].join(',');
  /** Parts that are choices, not slots: one left unmarked among marked ones (a colour not used) is right. */
  const CHOICE_PARTS = new Set(['option', 'word', 'cell', 'letter', 'area', 'swatch']);
  const INLINE = new Set(['inline', 'inline-block', 'inline-flex', 'inline-grid', 'contents']);
  const BEFORE_CHECK = new Set(['pristine', 'answered', 'disabled']);

  // The flat tree: a slotted node's parent is its slot, a shadow root's child's parent is the host.
  const parentOf = (node) =>
    node.assignedSlot ??
    node.parentElement ??
    (node.parentNode instanceof ShadowRoot ? node.parentNode.host : null);
  function* walk(root) {
    for (const el of root.querySelectorAll('*')) {
      yield el;
      if (el.shadowRoot) yield* walk(el.shadowRoot);
    }
  }
  const within = (inner, outer) => {
    for (let e = inner; e; e = parentOf(e)) if (e === outer) return true;
    return false;
  };
  const closestFlat = (el, test) => {
    for (let e = el; e; e = parentOf(e)) if (e.nodeType === 1 && test(e)) return e;
    return null;
  };

  let styles = new Map();
  const cs = (el) => {
    let s = styles.get(el);
    if (s === undefined) {
      s = getComputedStyle(el);
      styles.set(el, s);
    }
    return s;
  };
  let shownCache = new Map();
  function shown(el) {
    const cached = shownCache.get(el);
    if (cached !== undefined) return cached;
    let result = el.getClientRects().length > 0 && cs(el).visibility === 'visible';
    if (result) {
      const parent = parentOf(el);
      result =
        !el.classList.contains('astl-vh') &&
        Number(cs(el).opacity) > 0 &&
        (parent === null ||
          parent.localName === 'figure' ||
          shown(parent) ||
          cs(parent).display === 'contents');
    }
    shownCache.set(el, result);
    return result;
  }

  // Colours: computed values to [r, g, b, a] (a canvas reads any CSS colour syntax), compositing, WCAG contrast and
  // CIEDE2000 (as the palette tests compute it).
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const paint = canvas.getContext('2d', { willReadFrequently: true });
  const parsed = new Map();
  function rgba(value) {
    let out = parsed.get(value);
    if (out) return out;
    const m = /^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/.exec(value);
    if (m) out = [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
    else {
      paint.clearRect(0, 0, 1, 1);
      paint.fillStyle = 'rgba(0, 0, 0, 0)';
      paint.fillStyle = value;
      paint.fillRect(0, 0, 1, 1);
      const d = paint.getImageData(0, 0, 1, 1).data;
      out = [d[0], d[1], d[2], d[3] / 255];
    }
    parsed.set(value, out);
    return out;
  }
  const over = ([r, g, b, a], [R, G, B, A]) => {
    const o = a + A * (1 - a);
    if (o === 0) return [0, 0, 0, 0];
    return [(r * a + R * A * (1 - a)) / o, (g * a + G * A * (1 - a)) / o, (b * a + B * A * (1 - a)) / o, o];
  };
  const channel = (c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  const contrast = (a, b) => {
    const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  function lab([r, g, b]) {
    const [R, G, B] = [r, g, b].map(channel);
    const xyz = [
      (0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047,
      0.2126729 * R + 0.7151522 * G + 0.072175 * B,
      (0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883,
    ];
    const [fx, fy, fz] = xyz.map((t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116));
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }
  function deltaE(c1, c2) {
    const [L1, a1, b1] = lab(c1);
    const [L2, a2, b2] = lab(c2);
    const rad = Math.PI / 180;
    const meanC = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
    const G = 0.5 * (1 - Math.sqrt(meanC ** 7 / (meanC ** 7 + 25 ** 7)));
    const [ap1, ap2] = [(1 + G) * a1, (1 + G) * a2];
    const [C1, C2] = [Math.hypot(ap1, b1), Math.hypot(ap2, b2)];
    const hue = (b, ap) => (b === 0 && ap === 0 ? 0 : (Math.atan2(b, ap) / rad + 360) % 360);
    const [h1, h2] = [hue(b1, ap1), hue(b2, ap2)];
    let dh = 0;
    if (C1 * C2 !== 0) dh = h2 - h1 > 180 ? h2 - h1 - 360 : h2 - h1 < -180 ? h2 - h1 + 360 : h2 - h1;
    const dH = 2 * Math.sqrt(C1 * C2) * Math.sin((dh / 2) * rad);
    const L = (L1 + L2) / 2;
    const C = (C1 + C2) / 2;
    let h = h1 + h2;
    if (C1 * C2 !== 0) h = Math.abs(h1 - h2) <= 180 ? h / 2 : h < 360 ? (h + 360) / 2 : (h - 360) / 2;
    const T =
      1 -
      0.17 * Math.cos((h - 30) * rad) +
      0.24 * Math.cos(2 * h * rad) +
      0.32 * Math.cos((3 * h + 6) * rad) -
      0.2 * Math.cos((4 * h - 63) * rad);
    const RT =
      -2 * Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((h - 275) / 25) ** 2)) * rad);
    const SL = 1 + (0.015 * (L - 50) ** 2) / Math.sqrt(20 + (L - 50) ** 2);
    const SC = 1 + 0.045 * C;
    const SH = 1 + 0.015 * C * T;
    return Math.sqrt(
      ((L2 - L1) / SL) ** 2 + ((C2 - C1) / SC) ** 2 + (dH / SH) ** 2 + RT * ((C2 - C1) / SC) * (dH / SH),
    );
  }
  const hex = ([r, g, b]) => `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;

  /** The colour behind an element's content (its own background and its ancestors'), or null over a picture. */
  let backgrounds = new Map();
  function background(el) {
    if (backgrounds.has(el)) return backgrounds.get(el);
    const s = cs(el);
    let result;
    if (s.backgroundImage !== 'none' || el.classList.contains('picture')) result = null;
    else {
      const own = rgba(s.backgroundColor);
      const parent = parentOf(el);
      if (own[3] >= 1) result = own;
      else {
        const below = parent ? background(parent) : [255, 255, 255, 1];
        result = below === null ? null : own[3] === 0 ? below : over(own, below);
      }
    }
    backgrounds.set(el, result);
    return result;
  }
  let opacities = new Map();
  function opacity(el) {
    if (opacities.has(el)) return opacities.get(el);
    const parent = parentOf(el);
    const value = Number(cs(el).opacity) * (parent ? opacity(parent) : 1);
    opacities.set(el, value);
    return value;
  }

  const borderSides = ['top', 'right', 'bottom', 'left'];
  /** The visible border sides of a box: [{ width, style, color }]. */
  function borders(el) {
    const s = cs(el);
    return borderSides
      .map((side) => ({
        width: Number.parseFloat(s.getPropertyValue(`border-${side}-width`)),
        style: s.getPropertyValue(`border-${side}-style`),
        color: rgba(s.getPropertyValue(`border-${side}-color`)),
      }))
      .filter((b) => b.width >= 1 && b.style !== 'none' && b.style !== 'hidden' && b.color[3] > 0);
  }
  const hasBox = (el) =>
    borders(el).length > 0 || rgba(cs(el).backgroundColor)[3] > 0 || cs(el).backgroundImage !== 'none';
  const disabled = (el) =>
    closestFlat(el, (e) => e.matches(':disabled, [aria-disabled="true"]') || e.inert) !== null;

  /** The box a target draws: the option label around a radio, the chip or card (`astl-ring`) around a button. */
  function boxOf(target) {
    // A field drawn as boxes (a box gap): its boxes are what the student sees and presses.
    const drawn = closestFlat(target, (e) => e.matches?.('[part~="boxes"]'));
    if (drawn) return drawn;
    let steps = 0;
    for (let e = parentOf(target); e && steps < 3; e = parentOf(e), steps++) {
      if (e.classList?.contains('astl-ring')) return e;
    }
    const label = closestFlat(target, (e) => e.localName === 'label');
    if (label && label !== target) return label;
    return target;
  }
  // A crossword's keyword row is one more row of its grid: boxes that share their borders, each a square's size.
  const inGrid = (el) =>
    closestFlat(el, (e) => e.matches('[part~="grid"], [part~="keyword"], [role="grid"]')) !== null;
  /** In running text: on a line with text around it, inside the first block that holds it. */
  function inline(el) {
    const host = closestFlat(el, (e) => e.shadowRoot !== null && e.localName.startsWith('astl-') && e !== el);
    if (host && host.localName !== 'astl-player' && cs(host).display === 'inline') return true;
    let inner = el;
    let container = el;
    while (container && INLINE.has(cs(container).display)) {
      inner = container;
      container = parentOf(container);
    }
    if (!container || (inner === el && !INLINE.has(cs(el).display))) return false;
    const text = (container.textContent ?? '').replace(/\s+/g, '');
    const own = (el.textContent ?? '').replace(/\s+/g, '');
    return text.length > own.length;
  }

  /**
   * A letter to mark inside a word (the mark-words element): it has no box, so its word stays one word. Letters of a
   * word stand side by side; each takes a tap in the room its place keeps around it, and is picked by the line under it.
   */
  const letterOf = (el) => (el.matches('.inner[part~="word"]') ? el : null);
  const wordOf = (el) => (letterOf(el) ? closestFlat(el, (e) => e.classList?.contains('whole')) : null);
  /** The size a tap finds a target in. */
  function room(el) {
    const { width, height } = el.getBoundingClientRect();
    if (!letterOf(el)) return { width, height };
    const place = getComputedStyle(parentOf(el), '::before');
    return {
      width: Math.max(width, Number.parseFloat(place.width) || 0),
      height: Math.max(height, Number.parseFloat(place.height) || 0),
    };
  }
  /** Whether a pick shows as a line of its own: under or across a word, or under a letter in a word. */
  function lined(el) {
    if (!letterOf(el)) return cs(el).textDecorationLine !== 'none';
    const line = getComputedStyle(el, '::after');
    return line.textDecorationStyle !== 'solid' || Number.parseFloat(line.textDecorationThickness) >= 5;
  }

  /** A short name for an element: tag, classes, part and the start of its text. */
  function describe(el) {
    const classes = [...el.classList].filter((c) => !c.startsWith('astl-')).slice(0, 2);
    const part = el.getAttribute('part');
    const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 24);
    return `<${el.localName}${classes.map((c) => `.${c}`).join('')}${part ? ` part=${part}` : ''}>${text ? ` "${text}"` : ''}`;
  }
  function typeOf(el) {
    const host = closestFlat(
      el,
      (e) =>
        e.shadowRoot !== null &&
        e.localName.startsWith('astl-') &&
        !['astl-player', 'astl-page', 'astl-doc'].includes(e.localName),
    );
    return host ? host.localName.slice(5) : 'player';
  }
  const hostOf = (el) =>
    closestFlat(
      el,
      (e) => e.shadowRoot !== null && e.localName.startsWith('astl-') && e.localName !== 'astl-player',
    );

  /**
   * Whether this browser hyphenates `lang`: a long word of it in a narrow box takes more lines with `hyphens: auto`
   * than with `hyphens: manual`. Headless Chromium on Linux has dictionaries for some languages only (not Polish):
   * there a word in a `hyphens: auto` box breaks without a hyphen where a browser with the dictionary hyphenates it.
   */
  const PROBE_WORDS = { en: 'hyphenation', pl: 'konstantynopolitańczykowianeczka' };
  const hyphenation = new Map();
  function hyphenates(lang, word) {
    if (!hyphenation.has(lang)) {
      const lines = (hyphens) => {
        const box = document.createElement('div');
        box.lang = lang;
        box.style.cssText = `position: absolute; visibility: hidden; inline-size: 3em; font: 16px/20px sans-serif; overflow-wrap: normal; word-break: normal; hyphens: ${hyphens}`;
        box.textContent = PROBE_WORDS[lang.split('-')[0].toLowerCase()] ?? word;
        document.body.append(box);
        const count = Math.round(box.getBoundingClientRect().height / 20);
        box.remove();
        return count;
      };
      hyphenation.set(lang, lines('auto') > lines('manual'));
    }
    return hyphenation.get(lang);
  }

  /** The most common value of `key` among `items`, to judge the others against. */
  function mode(items, key) {
    const counts = new Map();
    for (const item of items) counts.set(item[key], (counts.get(item[key]) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  }

  window.astlVisualCheck = () => {
    styles = new Map();
    shownCache = new Map();
    backgrounds = new Map();
    opacities = new Map();
    const failures = [];
    const seen = new Set();
    /** Per language this browser cannot hyphenate, the broken words in `hyphens: auto` boxes left unjudged. */
    const unhyphenated = {};
    /** Signatures collected over the whole page, judged at the end (rule, group, signature, where). */
    const alike = [];

    for (const figure of document.querySelectorAll('figure.state')) {
      const { fixture, state } = figure.dataset;
      const pages = document.querySelectorAll(
        `figure.state[data-fixture="${fixture}"][data-state="${state}"]`,
      );
      const where = pages.length > 1 ? `${state} p${figure.dataset.page}` : state;
      const fail = (rule, el, detail = '') => {
        const line = { rule, type: typeOf(el), fixture, state: where, element: describe(el), detail };
        const key = JSON.stringify(line);
        if (seen.has(key)) return;
        seen.add(key);
        failures.push(line);
      };
      const frame = figure.querySelector('.frame');
      const player = frame?.querySelector('astl-player');
      const root = player?.shadowRoot;
      if (!frame || !root) continue;
      const canvasBox = root.querySelector('.canvas');
      const token = (name) => rgba(cs(canvasBox).getPropertyValue(`--astl-${name}`).trim() || 'transparent');
      const success = token('success');
      const danger = token('danger');
      const successSoft = token('success-soft');
      const dangerSoft = token('danger-soft');
      const muted = token('ink-muted');
      const hc = player.dataset.theme === 'hc' || player.getAttribute('theme') === 'hc';
      const frameRect = frame.getBoundingClientRect();
      const all = [...walk(root)].filter((el) => !(el instanceof SVGElement) || el.localName === 'svg');
      const visible = all.filter(shown);
      const inCanvas = (el) => within(el, canvasBox);
      // A fixture that names its own looks (for the document or its components) has nothing to be alike with.
      const mixed =
        root.querySelector('.root[data-style-template]') !== null ||
        canvasBox.querySelector('[style-template]') !== null;
      // The style template in force: a fixture may name its own, for the document or a component.
      const templateOf = (el) =>
        closestFlat(el, (e) => e.hasAttribute('style-template'))?.getAttribute('style-template') ??
        root.querySelector('.root')?.dataset.styleTemplate ??
        '';

      // Clippers and scrollers: what they hold is judged through them.
      const clipper = new Map();
      const clipperOf = (el) => {
        if (clipper.has(el)) return clipper.get(el);
        const parent = parentOf(el);
        const value =
          parent === null || parent === frame
            ? null
            : cs(parent).overflowX !== 'visible' || cs(parent).overflowY !== 'visible'
              ? parent
              : clipperOf(parent);
        clipper.set(el, value);
        return value;
      };

      for (const el of visible) {
        const s = cs(el);
        if (el instanceof SVGElement) continue;
        const rect = el.getBoundingClientRect();
        // overflow: past the container, or spilling out of a visible box.
        if (clipperOf(el) === null && (rect.right > frameRect.right + 1 || rect.left < frameRect.left - 1)) {
          fail(
            'overflow',
            el,
            `reaches ${Math.round(Math.max(rect.right - frameRect.right, frameRect.left - rect.left))} px past the container`,
          );
        }
        const block = !INLINE.has(s.display) || s.display === 'inline-block';
        const scroller = ['auto', 'scroll'].includes(s.overflowX);
        const field = el.matches('input:not([type="radio"], [type="checkbox"], [type="range"]), select');
        // A field whose text is transparent draws none of its own (a box gap's boxes show it): it cuts nothing off.
        const drawsText = !/^rgba\(.*,\s*0\)$/.test(s.color);
        if (field) {
          if (!drawsText) {
            // Nothing of its own to cut off.
          } else if (el.scrollWidth > el.clientWidth + 1 && s.textOverflow !== 'ellipsis') {
            fail('clipped', el, `${el.scrollWidth - el.clientWidth} px of its text cut off`);
          } else if (
            el.scrollWidth > el.clientWidth + 1 &&
            el.matches('[data-verdict]') &&
            el !== el.getRootNode().activeElement
          ) {
            // After a check the student reads the answer the verdict marks: an ellipsis there hides part of it.
            fail('clipped', el, `checked answer cut off (${el.scrollWidth - el.clientWidth} px)`);
          }
        } else if (block && !scroller && el.clientWidth > 0) {
          const over = el.scrollWidth - el.clientWidth;
          const hides = s.overflowX !== 'visible';
          if (over > 1 && hides && s.textOverflow !== 'ellipsis' && !el.classList.contains('picture')) {
            fail('clipped', el, `${over} px of its content cut off`);
          }
          const overY = el.scrollHeight - el.clientHeight;
          if (
            overY > 1 &&
            s.overflowY !== 'visible' &&
            !['auto', 'scroll'].includes(s.overflowY) &&
            el.localName !== 'textarea'
          ) {
            if (!el.classList.contains('picture') && !el.matches('.astl-vh'))
              fail('clipped', el, `${overY} px cut off at the bottom`);
          }
        }

        // textarea-lines and placeholder
        if (el.localName === 'textarea') {
          const lineHeight = Number.parseFloat(s.lineHeight) || Number.parseFloat(s.fontSize) * 1.2;
          const inside =
            el.clientHeight - Number.parseFloat(s.paddingTop) - Number.parseFloat(s.paddingBottom);
          const lines = inside / lineHeight;
          if (Math.abs(lines - Math.round(lines)) > 0.15)
            fail('textarea-lines', el, `${lines.toFixed(2)} lines high`);
        }
        if (el.matches('input[placeholder], textarea[placeholder]') && el.value === '' && el.placeholder) {
          const color = rgba(getComputedStyle(el, '::placeholder').color);
          if (deltaE(color, muted) > 2)
            fail('placeholder', el, `${hex(color)} instead of the muted ink ${hex(muted)}`);
        }
      }

      // Text: contrast, broken words.
      for (const el of visible) {
        if (el instanceof SVGElement || el.localName === 'option' || el.localName === 'select') continue;
        const nodes = [...el.childNodes, ...(el.shadowRoot ? el.shadowRoot.childNodes : [])].filter(
          (n) => n.nodeType === Node.TEXT_NODE && n.data.trim() !== '',
        );
        for (const node of nodes) {
          const parent = node.assignedSlot ?? el;
          if (!shown(parent) || disabled(parent)) continue;
          const s = cs(parent);
          // Text past the edge of the box it is in (a border or a fill), where nothing between clips it.
          const box = closestFlat(parent, (e) => hasBox(e) || clipperOf(e) === e);
          if (box !== null && hasBox(box) && within(box, root.host ?? box)) {
            const edge = box.getBoundingClientRect();
            const range = document.createRange();
            range.selectNodeContents(node);
            const past = Math.max(
              0,
              ...[...range.getClientRects()].map((r) => Math.max(r.right - edge.right, edge.left - r.left)),
            );
            // Text a scroller or a clipper holds (the box itself, or inside it) is scrolled or cut, not spilled.
            const clip = clipperOf(parent);
            if (past > 1 && (clip === null || !within(clip, box))) {
              fail('overflow', box, `text spills ${Math.round(past)} px past its edge`);
            }
          }
          const behind = background(parent);
          if (behind !== null && !el.closest('svg')) {
            const ink = rgba(s.color);
            const fg = over([ink[0], ink[1], ink[2], ink[3] * opacity(parent)], behind);
            const ratio = contrast(fg, behind);
            const size = Number.parseFloat(s.fontSize);
            const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
            if (ratio < (large ? 3 : 4.5) - 0.005) {
              fail('contrast', parent, `${ratio.toFixed(2)}:1, ${hex(fg)} on ${hex(behind)}`);
            }
          }
          const words = node.data.match(/[\p{L}\p{N}]{10,}/gu) ?? [];
          if (words.length === 0) continue;
          let from = 0;
          for (const word of words) {
            const start = node.data.indexOf(word, from);
            from = start + word.length;
            const range = document.createRange();
            range.setStart(node, start);
            range.setEnd(node, start + word.length);
            const lines = new Set(
              [...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)),
            );
            if (lines.size < 2) continue;
            const lang = closestFlat(parent, (e) => e.hasAttribute('lang'))?.getAttribute('lang') ?? '';
            if (s.hyphens !== 'auto' || lang === '') {
              fail(
                'word-break',
                parent,
                `"${word}" breaks across lines (hyphens: ${s.hyphens}${lang ? `, lang ${lang}` : ', no lang'})`,
              );
            } else if (!hyphenates(lang, word)) {
              // Broken without a hyphen by this browser only: not judged, counted for check-visual.mjs's notice.
              unhyphenated[lang] = (unhyphenated[lang] ?? 0) + 1;
            }
          }
        }
      }

      // Targets: size, edge contrast.
      const targets = visible.filter(
        (el) => el.matches(TARGETS) && !disabled(el) && inCanvas(el) && !(el.localName === 'a' && inline(el)),
      );
      for (const target of targets) {
        const box = boxOf(target);
        const min = inGrid(target) || inline(target) ? 24 : 44;
        // Boxes drawn for a field are each pressed on their own (the caret goes there): each is a target.
        const drawn = box.matches('[part~="boxes"]') ? [...box.querySelectorAll('[part~="box"]')] : [box];
        const small = drawn.map(room).find((rect) => rect.width < min - 0.5 || rect.height < min - 0.5);
        if (small !== undefined) {
          fail('target', box, `${Math.round(small.width)} x ${Math.round(small.height)} px, needs ${min}`);
        }
        for (const el of new Set([box, target])) {
          const edges = borders(el);
          if (edges.length === 0) continue;
          const parent = parentOf(el);
          const outside = parent ? background(parent) : null;
          if (outside === null) continue;
          const fill = over(rgba(cs(el).backgroundColor), outside);
          const edge = Math.max(...edges.map((b) => contrast(over(b.color, outside), outside)));
          if (edge < 3 && contrast(fill, outside) < 3) {
            fail('border', el, `edge ${edge.toFixed(2)}:1 (${hex(edges[0].color)} on ${hex(outside)})`);
          }
        }
      }

      // Overlap: interactive and marked boxes touch or overlap.
      const boxes = [
        ...new Set([
          ...targets.map(boxOf),
          ...visible.filter(
            (el) =>
              inCanvas(el) &&
              el.matches('[data-verdict], [part~="solution"], .chip, [part~="zone"], [part~="pin"]') &&
              !el.matches('.astl-verdict, .group-verdict'),
          ),
        ]),
      ].filter((el) => !inGrid(el));
      const rects = boxes.map((el) =>
        cs(el).display === 'inline' ? [...el.getClientRects()] : [el.getBoundingClientRect()],
      );
      // What a closed <details> holds (its summary aside) is laid out as if open but not drawn, where the boxes after
      // the details are: it meets only boxes of the same details (the match element's drop-down lists).
      const folded = (el) => {
        const near = closestFlat(
          el,
          (e) => e.localName === 'summary' || (e.localName === 'details' && !e.open),
        );
        return near?.localName === 'details' ? near : null;
      };
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const [a, b] = [boxes[i], boxes[j]];
          if (within(a, b) || within(b, a)) continue;
          if (folded(a) !== folded(b)) continue;
          if (wordOf(a) !== null && wordOf(a) === wordOf(b)) continue;
          const zoneOf = (el) => closestFlat(el, (e) => e.dataset?.zone !== undefined)?.dataset.zone;
          if (zoneOf(a) !== undefined && zoneOf(a) === zoneOf(b)) continue;
          const touch = rects[i].some((r) =>
            rects[j].some(
              (q) =>
                Math.max(r.left, q.left) - Math.min(r.right, q.right) < 1 &&
                Math.max(r.top, q.top) - Math.min(r.bottom, q.bottom) < 1,
            ),
          );
          if (touch) fail('overlap', a, `with ${describe(b)}`);
        }
      }

      // Drawn marks: lines and strokes over the task (not icons), at least 3:1. A shape drawn twice, once its fill and
      // once its edge, is one mark: it is seen by whichever stands out more.
      const GEOMETRY = 'd points x y width height rx ry cx cy r x1 y1 x2 y2'.split(' ');
      for (const svgEl of visible.filter(
        (el) =>
          el.localName === 'svg' && inCanvas(el) && !closestFlat(el, (e) => e.matches('button, label, a')),
      )) {
        const box = svgEl.getBoundingClientRect();
        if (box.width < 40 && box.height < 40) continue;
        const behind = background(parentOf(svgEl));
        if (behind === null) continue;
        const marks = new Map();
        for (const shape of svgEl.querySelectorAll('line, path, polyline, rect, circle, ellipse, polygon')) {
          // The squares under a figure are its ground, as those of a page are.
          if (shape.getClientRects().length === 0 || shape.closest('.astl-picture-paper') !== null) continue;
          const s = getComputedStyle(shape);
          if (s.visibility !== 'visible' || (s.pointerEvents === 'stroke' && rgba(s.stroke)[3] === 0))
            continue;
          const paintValue = s.stroke !== 'none' && Number.parseFloat(s.strokeWidth) > 0 ? s.stroke : s.fill;
          if (!paintValue || paintValue === 'none' || paintValue.startsWith('url')) continue;
          const color = rgba(paintValue);
          const alpha =
            color[3] *
            Number(s.opacity) *
            Number(paintValue === s.stroke ? s.strokeOpacity : s.fillOpacity) *
            opacity(svgEl);
          if (alpha === 0) continue;
          const seenColor = over([color[0], color[1], color[2], alpha], behind);
          const ratio = contrast(seenColor, behind);
          const place = shape.getBoundingClientRect();
          const drawn = [...GEOMETRY.map((name) => shape.getAttribute(name)), place.x, place.y].join(' ');
          if ((marks.get(drawn)?.ratio ?? 0) >= ratio) continue;
          const detail = `${shape.localName} ${ratio.toFixed(2)}:1 (${hex(seenColor)} on ${hex(behind)})`;
          marks.set(drawn, { ratio, detail });
        }
        for (const { ratio, detail } of marks.values()) if (ratio < 3) fail('mark', svgEl, detail);
      }

      // Picks: far from the verdict colours, one hue, and in hc a bar and bold text.
      for (const box of visible.filter((el) => el.matches(PICKED) && inCanvas(el))) {
        if (box.closest('[data-verdict]') || box.hasAttribute('data-verdict')) continue;
        const s = cs(box);
        const edges = borders(box);
        // A pick shown by its control alone (a radio in a table cell) has no box to judge.
        if (edges.length === 0 && rgba(s.backgroundColor)[3] === 0) continue;
        if (!hc) {
          // A mark in the colour of a group: the palette's tests keep those colours from the verdict colours.
          if (box.hasAttribute('data-palette')) continue;
          for (const edge of edges.slice(0, 1)) {
            const d = Math.min(deltaE(edge.color, success), deltaE(edge.color, danger));
            if (d < 25)
              fail('pick-verdict', box, `edge ${hex(edge.color)} is ${d.toFixed(1)} from a verdict colour`);
          }
          const fill = rgba(s.backgroundColor);
          if (fill[3] > 0) {
            const d = Math.min(deltaE(fill, successSoft), deltaE(fill, dangerSoft));
            if (d < 7) fail('pick-verdict', box, `fill ${hex(fill)} is ${d.toFixed(1)} from a verdict fill`);
          }
          const input = box.querySelector('input:checked');
          if (input && edges[0]) {
            const mark = rgba(cs(input).backgroundColor);
            if (mark[3] > 0 && deltaE(mark, edges[0].color) > 10) {
              fail('pick-hue', box, `control ${hex(mark)}, box ${hex(edges[0].color)}`);
            }
          }
        } else {
          const bar = getComputedStyle(box, '::before');
          const barred =
            lined(box) ||
            (bar.content !== 'none' && bar.content !== 'normal' && Number.parseFloat(bar.inlineSize) >= 5) ||
            borderSides.some((side) => Number.parseFloat(s.getPropertyValue(`border-${side}-width`)) >= 5) ||
            (s.outlineStyle !== 'none' && Number.parseFloat(s.outlineWidth) >= 2) ||
            (/inset/.test(s.boxShadow) &&
              s.boxShadow
                .split(/,(?![^(]*\))/)
                .some(
                  (shadow) =>
                    /inset/.test(shadow) &&
                    /\s([3-9]|\d{2,})(\.\d+)?px/.test(shadow.replace(/rgba?\([^)]*\)/g, '')),
                ));
          if (!barred) fail('hc-pick', box, 'no selected bar');
          const text = (box.textContent ?? '').trim() !== '';
          const weights = [box, ...box.querySelectorAll('*')].filter(
            (e) => e.nodeType === 1 && (e.textContent ?? '').trim() !== '',
          );
          // A letter in a word keeps its weight: bold, it would move the rest of the word.
          if (
            text &&
            !box.matches('.cell') &&
            !letterOf(box) &&
            !weights.some((e) => Number(cs(e).fontWeight) >= 600)
          ) {
            fail('hc-pick', box, 'text not bold');
          }
        }
      }

      // Verdicts: none before a check; boxes in the verdict colours only as verdicts.
      if (BEFORE_CHECK.has(state)) {
        for (const el of visible.filter(
          (e) => e.matches('[data-verdict], .astl-verdict-icon') && inCanvas(e),
        )) {
          fail('verdict-early', el, `in state ${state}`);
        }
      }
      if (!hc) {
        for (const el of visible) {
          if (
            !inCanvas(el) ||
            el.closest('[data-verdict]') ||
            closestFlat(el, (e) => e.matches('[data-verdict], [part~="solution"], .astl-verdict'))
          )
            continue;
          const edge = borders(el)[0];
          if (!edge) continue;
          const d = Math.min(deltaE(edge.color, success), deltaE(edge.color, danger));
          if (d < 10)
            fail('lookalike', el, `edge ${hex(edge.color)} is ${d.toFixed(1)} from a verdict colour`);
        }
      }

      // Solution lines, verdict boxes and empty slots: collected for the whole page.
      // Lines only: a mark on a picture (a hotspot's point) is no line.
      for (const el of visible.filter((e) => e.matches('[part~="solution"]:not(.point)') && inCanvas(e))) {
        // A field in a word draws its solution at the end of its word (a span of the player's): inline, as in the field.
        const end = closestFlat(el, (e) => e.classList?.contains('astl-word-end') === true);
        const host = end ?? hostOf(el);
        const kind = host && cs(host).display === 'inline' ? 'inline' : 'block';
        const icon = [...el.querySelectorAll('svg')].find(shown);
        const texts = [];
        const collect = (node) => {
          for (const child of node.childNodes) {
            if (child.nodeType === Node.TEXT_NODE && child.data.trim() !== '') texts.push(child);
            else if (child.nodeType === 1 && shown(child) && child.localName !== 'svg') collect(child);
          }
        };
        collect(el);
        const named = el.querySelector('.astl-solution-label');
        const first = named ? named.firstChild : texts[0];
        const label = named ?? (first ? (first.parentElement ?? el) : el);
        const signature = [
          icon
            ? `icon ${hex(rgba(cs(icon).color))} ${(icon.getBoundingClientRect().height / Number.parseFloat(cs(el).fontSize)).toFixed(2)}em`
            : 'no icon',
          `label ${hex(rgba(cs(label).color))} ${cs(label).fontWeight}`,
          kind === 'block'
            ? cs(el).fontSize
            : `${(Number.parseFloat(cs(el).fontSize) / Number.parseFloat(cs(host).fontSize)).toFixed(2)}em`,
          // The author's own word for a label (the name of a colour) keeps its case.
          kind === 'block' &&
          named &&
          !named.querySelector('bdi') &&
          /^\p{Ll}/u.test(named.textContent.trim())
            ? 'lowercase'
            : 'case ok',
        ].join(', ');
        // A drawn formula (a formula gap's solution) is in the math face's own weight: alike with other formulas only.
        const formula = label.closest?.('math') ? ' formula' : '';
        if (!mixed)
          alike.push({
            rule: 'solution',
            group: `${kind} ${templateOf(el)}${formula}`,
            signature,
            fail: () => fail('solution', el, signature),
          });
      }
      if (state === 'checked' || state === 'solution') {
        const verdictBoxes = visible.filter(
          (e) =>
            inCanvas(e) &&
            e.matches('[data-verdict]') &&
            !e.matches('.astl-verdict, .group-verdict') &&
            hasBox(e),
        );
        for (const el of verdictBoxes) {
          const verdict = el.dataset.verdict;
          const s = cs(el);
          const edge = borders(el)[0];
          const soft = token(
            `${verdict === 'correct' ? 'success' : verdict === 'incorrect' ? 'danger' : verdict === 'partial' ? 'warning' : 'surface'}-soft`,
          );
          const fill = rgba(s.backgroundColor);
          const filled =
            fill[3] > 0 && deltaE(fill, soft) < 2
              ? 'soft fill'
              : fill[3] > 0
                ? `fill ${hex(fill)}`
                : 'no fill';
          if (verdict === 'empty') {
            const behind = background(parentOf(el));
            const own = behind === null ? fill : over(fill, behind);
            const shows = deltaE(own, token('surface')) < 1 ? 'surface' : hex(own);
            const signature = `${edge ? `${edge.style} ${hex(edge.color)}` : 'no edge'}, ${shows}`;
            if (edge?.style !== 'dotted') fail('empty', el, `${signature}, not dotted`);
            if (!mixed)
              alike.push({
                rule: 'empty',
                group: templateOf(el),
                signature,
                fail: () => fail('empty', el, signature),
              });
          } else if (verdict !== 'empty') {
            if (!mixed)
              alike.push({
                rule: 'fill',
                group: `${verdict} ${templateOf(el)}`,
                signature: filled.startsWith('fill') ? 'other fill' : filled,
                fail: () => fail('fill', el, `${verdict}: ${filled}`),
              });
          }
        }
        // Unmarked items among marked ones of the same part (slots, not choices).
        const hosts = new Set(verdictBoxes.map(hostOf).filter(Boolean));
        for (const host of hosts) {
          const items = [...walk(host.shadowRoot)].filter(
            (e) => e.classList.contains('astl-box') && shown(e),
          );
          const byPart = new Map();
          for (const item of items) {
            const part = item.getAttribute('part') ?? '';
            if (CHOICE_PARTS.has(part)) continue;
            byPart.set(part, [...(byPart.get(part) ?? []), item]);
          }
          for (const group of byPart.values()) {
            if (!group.some((e) => e.hasAttribute('data-verdict'))) continue;
            for (const item of group.filter((e) => !e.hasAttribute('data-verdict')))
              fail('empty', item, 'unmarked among marked items');
          }
        }
      }

      // Parts alike across types: prompts, hints, options, fields, chips and plain buttons. A diagram's boxes and a
      // margin note set their text smaller, and with it the parts of what they hold: those are alike among themselves.
      const push = (group, el, signature) =>
        alike.push({
          rule: 'alike',
          group: `${group} ${templateOf(el)} ${closestFlat(el, (e) => e.matches('astl-diagram, astl-note'))?.localName ?? ''}`,
          signature,
          fail: () => fail('alike', el, `${group}: ${signature}`),
        });
      for (const el of visible.filter((e) => inCanvas(e) && !mixed)) {
        const s = cs(el);
        const part = el.getAttribute('part') ?? '';
        if (part.split(' ').includes('prompt') && el.localName !== 'astl-prompt') {
          push(
            'prompt',
            el,
            `${s.fontFamily.split(',')[0]} ${s.fontSize} ${s.fontWeight} ${hex(rgba(s.color))}`,
          );
        }
        if (el.classList.contains('hint') || part.split(' ').includes('hint')) {
          push(
            'hint',
            el,
            `${s.fontFamily.split(',')[0]} ${s.fontSize} ${s.fontWeight} ${hex(rgba(s.color))}`,
          );
          const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
          if (text !== '' && !/[.?!…:]$/.test(text)) fail('hint-stop', el, `"${text.slice(-30)}"`);
        }
        if (
          part.split(' ').includes('option') &&
          borders(el).length >= 3 &&
          !el.matches(PICKED) &&
          !el.querySelector('input:checked')
        ) {
          push(
            `option ${hostOf(el)?.getAttribute('variant') ?? ''}`,
            el,
            `radius ${s.borderTopLeftRadius}, shadow ${s.boxShadow === 'none' ? 'none' : s.boxShadow.replace(/rgba?\([^)]*\)|#\w+/g, '').trim()}`,
          );
        }
        if (el.matches('input:not([type="radio"], [type="checkbox"]), textarea') && borders(el).length >= 3) {
          push('field', el, `radius ${s.borderTopLeftRadius}`);
        }
        if (el.classList.contains('chip') && borders(el).length >= 3)
          push('chip', el, `radius ${s.borderTopLeftRadius}`);
        const plainButton =
          el.localName === 'button' &&
          borders(el).length > 0 &&
          !el.querySelector('slot, svg') &&
          !parentOf(el)?.classList?.contains('astl-ring') &&
          !el.matches('.chip, .control, [part~="option"], [part~="cell"]');
        if (plainButton) {
          push('button', el, `${s.fontSize} ${s.fontWeight} radius ${s.borderTopLeftRadius}`);
          const lineHeight = Number.parseFloat(s.lineHeight) || Number.parseFloat(s.fontSize) * 1.4;
          const inside =
            el.clientHeight - Number.parseFloat(s.paddingTop) - Number.parseFloat(s.paddingBottom);
          if (inside > lineHeight * 1.5) fail('wrap', el, `${Math.round(inside / lineHeight)} lines`);
        }
      }
      for (const el of root.querySelectorAll('.footer .button, .footer button')) {
        if (!shown(el) || mixed) continue;
        push('button', el, `${cs(el).fontSize} ${cs(el).fontWeight} radius ${cs(el).borderTopLeftRadius}`);
      }

      // Unavailable buttons unlike available ones; media that failed to load.
      const footerButtons = [...root.querySelectorAll('.footer .button')].filter(shown);
      const look = (el) => {
        const s = cs(el);
        return [
          s.borderTopStyle,
          hex(rgba(s.borderTopColor)),
          hex(rgba(s.color)),
          hex(over(rgba(s.backgroundColor), background(parentOf(el)) ?? [255, 255, 255, 1])),
        ].join(' ');
      };
      for (const off of footerButtons.filter(
        (b) => b.disabled || b.getAttribute('aria-disabled') === 'true',
      )) {
        const on = footerButtons.find(
          (b) =>
            !b.disabled &&
            b.getAttribute('aria-disabled') !== 'true' &&
            !b.classList.contains('primary') === !off.classList.contains('primary'),
        );
        if (on && look(on) === look(off))
          fail('disabled', off, `looks like "${(on.textContent ?? '').trim()}"`);
      }
      for (const media of visible.filter((e) => e.matches('video, audio'))) {
        if (media.error) fail('media', media, `error ${media.error.code}`);
        for (const track of media.querySelectorAll('track'))
          if (track.readyState === 3) fail('media', media, `captions ${track.src} failed`);
      }
    }

    // Alike: each value judged against the most common one of its group on this page.
    for (const rule of new Set(alike.map((a) => a.rule))) {
      const ofRule = alike.filter((a) => a.rule === rule);
      for (const group of new Set(ofRule.map((a) => a.group))) {
        const items = ofRule.filter((a) => a.group === group);
        const common = mode(items, 'signature');
        for (const item of items) if (item.signature !== common) item.fail();
      }
    }
    return { failures, unhyphenated };
  };
  window.astlVisualRules = RULES;
})();
