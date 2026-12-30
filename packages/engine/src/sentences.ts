/** The longest description of a picture, in UTF-16 units: an author who puts more in one says what matters. */
const LONGEST = 1000;

/** A description no longer than any may be. */
export const shortened = (text: string): string =>
  text.length > LONGEST ? `${[...text].slice(0, LONGEST - 1).join('')}…` : text;

/** What a picture shows, a sentence for each thing it does, as an `alt`: no full stop at its end. */
export function sentences(all: readonly string[], lang: string): string {
  let text = '';
  for (const said of all) {
    const sentence = said.charAt(0).toLocaleUpperCase(lang) + said.slice(1);
    // After a label such as `?` a full stop would read as part of it.
    const next = text === '' ? sentence : `${text}${/[.?!]$/.test(text) ? '' : '.'} ${sentence}`;
    if (next.length > LONGEST) return `${[...(text === '' ? next : text)].slice(0, LONGEST - 1).join('')}…`;
    text = next;
  }
  return text;
}
