/**
 * Documents in a file. A source file is one `<astl-doc>` and is checked as it is (so stray content is reported); an
 * HTML page (HTML with answers) holds its documents inside `<astl-player>`, and each one is checked on its own.
 */
const PAGE = /<(?:!doctype|html|head|body|astl-player)\b/i;
const DOC = /<astl-doc\b[\s\S]*?<\/astl-doc\s*>/gi;

export function documentsIn(text: string): string[] {
  if (!PAGE.test(text)) return [text];
  return text.match(DOC) ?? [text];
}
