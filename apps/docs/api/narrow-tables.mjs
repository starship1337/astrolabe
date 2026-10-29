// TypeDoc plugin for the API reference: tables that fit the content column, as the docs e2e checks on every page at
// 1280 px. A default value that only repeats its literal type (`'check'` of the type `"check"`: the members of an
// `as const` object) is dropped, so such objects need no "Default value" column. In table rows a type may break after
// `<`, and an issue code in a sentence after `_`: one long generic type or code would otherwise widen its column.
import { Converter, ReflectionKind } from 'typedoc';
import { MarkdownPageEvent } from 'typedoc-plugin-markdown';

/** `'check'`, `"check"` or `` `check` `` as the value it writes. */
const unquoted = (text) => text.replace(/^(['"`])(.*)\1$/s, '$2');

/** A table row with break opportunities, outside its code spans. */
const breakable = (row) =>
  row
    .split(/(`[^`]*`)/)
    .map((part, i) =>
      i % 2 === 1
        ? part
        : part
            .replaceAll('\\<', '\\<<wbr>')
            .replace(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g, (word) => word.replaceAll('_', '_<wbr>')),
    )
    .join('');

/** @param {import('typedoc').Application} app */
export function load(app) {
  app.converter.on(Converter.EVENT_RESOLVE_BEGIN, (context) => {
    for (const reflection of context.project.getReflectionsByKind(ReflectionKind.Property)) {
      const { type, defaultValue } = reflection;
      if (
        type?.type === 'literal' &&
        defaultValue !== undefined &&
        unquoted(defaultValue) === String(type.value)
      )
        reflection.defaultValue = undefined;
    }
  });
  app.renderer.on(MarkdownPageEvent.END, (page) => {
    page.contents = page.contents
      .split('\n')
      .map((line) => (line.startsWith('| ') ? breakable(line) : line))
      .join('\n');
  });
}
