/**
 * A dependency-free ICU MessageFormat 1 subset: `{name}`, `{name, number[, integer|percent]}`,
 * `{name, plural|selectordinal, [offset:n] =0 {..} one {..} few {..} many {..} other {..}}` with `#`,
 * and `{name, select, a {..} other {..}}`, nested to any depth. Apostrophe quoting as in ICU
 * (`''` is a literal apostrophe, `'{'` quotes syntax characters). Dates and times are not supported on purpose:
 * hosts format them and pass strings.
 */
import type { MessageFormatter, MessageParams } from './types.js';

export type MessagePart =
  | { readonly type: 'text'; readonly value: string }
  | {
      readonly type: 'arg';
      readonly name: string;
      readonly style: 'plain' | 'number' | 'integer' | 'percent';
    }
  | {
      readonly type: 'plural';
      readonly name: string;
      readonly ordinal: boolean;
      readonly offset: number;
      readonly options: Readonly<Record<string, readonly MessagePart[]>>;
    }
  | {
      readonly type: 'select';
      readonly name: string;
      readonly options: Readonly<Record<string, readonly MessagePart[]>>;
    }
  | { readonly type: 'pound' };

export class MessageSyntaxError extends Error {
  readonly offset: number;

  constructor(message: string, offset: number) {
    super(`${message} at offset ${offset}`);
    this.name = 'MessageSyntaxError';
    this.offset = offset;
  }
}

const PLURAL_KEYWORDS: ReadonlySet<string> = new Set(['zero', 'one', 'two', 'few', 'many', 'other']);

class Parser {
  private pos = 0;

  constructor(private readonly src: string) {}

  parse(): MessagePart[] {
    const parts = this.message(false);
    if (this.pos < this.src.length) throw new MessageSyntaxError('Unexpected "}"', this.pos);
    return parts;
  }

  /** Parses until an unmatched `}` (not consumed) or the end. */
  private message(inPlural: boolean): MessagePart[] {
    const parts: MessagePart[] = [];
    let buf = '';
    const flush = () => {
      if (buf !== '') parts.push({ type: 'text', value: buf });
      buf = '';
    };
    while (this.pos < this.src.length) {
      const ch = this.src[this.pos] as string;
      if (ch === "'") {
        buf += this.apostrophe(inPlural);
      } else if (ch === '{') {
        flush();
        parts.push(this.argument());
      } else if (ch === '}') {
        break;
      } else if (ch === '#' && inPlural) {
        flush();
        parts.push({ type: 'pound' });
        this.pos++;
      } else {
        buf += ch;
        this.pos++;
      }
    }
    flush();
    return parts;
  }

  private apostrophe(inPlural: boolean): string {
    const next = this.src[this.pos + 1];
    if (next === "'") {
      this.pos += 2;
      return "'";
    }
    if (next === '{' || next === '}' || (inPlural && next === '#')) {
      // Quoted literal until the next lone apostrophe.
      this.pos++;
      let out = '';
      while (this.pos < this.src.length) {
        const ch = this.src[this.pos] as string;
        if (ch === "'") {
          if (this.src[this.pos + 1] === "'") {
            out += "'";
            this.pos += 2;
            continue;
          }
          this.pos++;
          return out;
        }
        out += ch;
        this.pos++;
      }
      return out;
    }
    this.pos++;
    return "'";
  }

  private argument(): MessagePart {
    const start = this.pos;
    this.pos++; // {
    const name = this.word();
    if (name === '') throw new MessageSyntaxError('Missing argument name', this.pos);
    this.space();
    if (this.eat('}')) return { type: 'arg', name, style: 'plain' };
    if (!this.eat(',')) throw new MessageSyntaxError('Expected "," or "}"', this.pos);
    this.space();
    const kind = this.word();
    this.space();
    if (kind === 'number') {
      let style: 'number' | 'integer' | 'percent' = 'number';
      if (this.eat(',')) {
        this.space();
        const s = this.word();
        if (s !== 'integer' && s !== 'percent')
          throw new MessageSyntaxError(`Unsupported number style "${s}"`, this.pos);
        style = s;
        this.space();
      }
      this.expect('}');
      return { type: 'arg', name, style };
    }
    if (kind === 'plural' || kind === 'selectordinal' || kind === 'select') {
      this.expect(',');
      this.space();
      let offset = 0;
      if (kind !== 'select' && this.src.startsWith('offset:', this.pos)) {
        this.pos += 'offset:'.length;
        this.space();
        const n = this.word();
        offset = Number(n);
        if (!Number.isInteger(offset) || offset < 0)
          throw new MessageSyntaxError(`Invalid offset "${n}"`, this.pos);
        this.space();
      }
      // Null prototype: option keys like `__proto__` or `constructor` stay plain data.
      const options: Record<string, readonly MessagePart[]> = Object.create(null);
      while (!this.eat('}')) {
        if (this.pos >= this.src.length) throw new MessageSyntaxError('Unclosed argument', start);
        const key = this.word();
        if (key === '') throw new MessageSyntaxError('Expected an option key', this.pos);
        if (kind !== 'select' && !PLURAL_KEYWORDS.has(key) && !/^=\d+$/.test(key)) {
          throw new MessageSyntaxError(`Invalid plural key "${key}"`, this.pos);
        }
        if (Object.hasOwn(options, key)) throw new MessageSyntaxError(`Duplicate option "${key}"`, this.pos);
        this.space();
        this.expect('{');
        options[key] = this.message(kind !== 'select');
        this.expect('}');
        this.space();
      }
      if (!Object.hasOwn(options, 'other')) throw new MessageSyntaxError('Missing "other" option', start);
      return kind === 'select'
        ? { type: 'select', name, options }
        : { type: 'plural', name, ordinal: kind === 'selectordinal', offset, options };
    }
    throw new MessageSyntaxError(`Unsupported argument type "${kind}"`, this.pos);
  }

  private word(): string {
    const m = /^[^\s{}#,'"]+/u.exec(this.src.slice(this.pos));
    if (!m) return '';
    this.pos += m[0].length;
    return m[0];
  }

  private space(): void {
    while (this.pos < this.src.length && /\s/u.test(this.src[this.pos] as string)) this.pos++;
  }

  private eat(ch: string): boolean {
    if (this.src[this.pos] === ch) {
      this.pos++;
      return true;
    }
    return false;
  }

  private expect(ch: string): void {
    if (!this.eat(ch)) throw new MessageSyntaxError(`Expected "${ch}"`, this.pos);
  }
}

export function parseMessage(message: string): MessagePart[] {
  return new Parser(message).parse();
}

/** Names of all arguments a message uses, including plural and select selectors. */
export function messageParams(parts: readonly MessagePart[]): Set<string> {
  const names = new Set<string>();
  const walk = (list: readonly MessagePart[]) => {
    for (const p of list) {
      if (p.type === 'arg') names.add(p.name);
      if (p.type === 'plural' || p.type === 'select') {
        names.add(p.name);
        for (const sub of Object.values(p.options)) walk(sub);
      }
    }
  };
  walk(parts);
  return names;
}

/** Own-property lookup: option keys such as `constructor` must never resolve to Object.prototype members. */
function option(
  options: Readonly<Record<string, readonly MessagePart[]>>,
  key: string,
): readonly MessagePart[] | undefined {
  return Object.hasOwn(options, key) ? options[key] : undefined;
}

function render(
  parts: readonly MessagePart[],
  params: MessageParams,
  locale: string,
  pound: string | null,
): string {
  let out = '';
  for (const p of parts) {
    switch (p.type) {
      case 'text':
        out += p.value;
        break;
      case 'pound':
        out += pound ?? '#';
        break;
      case 'arg': {
        const v = params[p.name];
        if (v === undefined) out += `{${p.name}}`;
        else if (typeof v === 'number' || p.style !== 'plain')
          out += formatNumber(Number(v), p.style, locale);
        else out += v;
        break;
      }
      case 'select': {
        const v = params[p.name];
        const branch =
          (v !== undefined ? option(p.options, String(v)) : undefined) ?? option(p.options, 'other') ?? [];
        out += render(branch, params, locale, pound);
        break;
      }
      case 'plural': {
        const n = Number(params[p.name]);
        if (Number.isNaN(n)) {
          out += render(option(p.options, 'other') ?? [], params, locale, `{${p.name}}`);
          break;
        }
        const exact = option(p.options, `=${n}`);
        const value = n - p.offset;
        const category = pluralRules(locale, p.ordinal).select(value);
        const branch = exact ?? option(p.options, category) ?? option(p.options, 'other') ?? [];
        out += render(branch, params, locale, formatNumber(value, 'number', locale));
        break;
      }
    }
  }
  return out;
}

const pluralCache = new Map<string, Intl.PluralRules>();

function pluralRules(locale: string, ordinal: boolean): Intl.PluralRules {
  const id = `${locale}|${ordinal ? 'o' : 'c'}`;
  let rules = pluralCache.get(id);
  if (!rules) {
    rules = new Intl.PluralRules(locale, { type: ordinal ? 'ordinal' : 'cardinal' });
    pluralCache.set(id, rules);
  }
  return rules;
}

function formatNumber(
  value: number,
  style: 'plain' | 'number' | 'integer' | 'percent',
  locale: string,
): string {
  if (style === 'integer') return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);
  if (style === 'percent') return new Intl.NumberFormat(locale, { style: 'percent' }).format(value);
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
}

/** Plural categories a locale needs, e.g. `pl` -> one, few, many, other. */
export function pluralCategories(locale: string, ordinal = false): readonly string[] {
  return pluralRules(locale, ordinal).resolvedOptions().pluralCategories as readonly string[];
}

const parsedCache = new Map<string, readonly MessagePart[] | null>();

/** The default MessageFormatter. A message with a syntax error renders as its raw text instead of throwing. */
export const icuFormatter: MessageFormatter = {
  format(message: string, params: MessageParams, locale: string): string {
    let parts = parsedCache.get(message);
    if (parts === undefined) {
      try {
        parts = parseMessage(message);
      } catch {
        parts = null;
      }
      parsedCache.set(message, parts);
    }
    return parts === null ? message : render(parts, params, locale, null);
  },
};
