/**
 * Formatted answers, read by every test that needs one: the format's own (core), the page made of an answer (engine),
 * the server's and the editor's.
 */

/** Answers as the editor writes them: read and written again they are the same string. */
export const WRITINGS = {
  /** A proof in steps: words with formulas in them, a formula on a line of its own, a conclusion in bold. */
  proof:
    'Najmniejszą z tych liczb oznaczam literą $n$. Dwie następne to $n+1$ i $n+2$.\n' +
    'Dodaję je do siebie:\n' +
    '$n+(n+1)+(n+2)=3n+3$\n' +
    'Suma jest iloczynem liczby 3 i liczby $n+1$, więc **zawsze dzieli się przez 3**.',
  /** An explanation with a list. */
  breath:
    'Podczas biegu **mięśnie** potrzebują więcej *energii*, a do tego potrzebny jest <u>tlen</u>.\n' +
    '\n' +
    'Głębszy i częstszy oddech:\n' +
    '* dostarcza do krwi więcej tlenu,\n' +
    '* szybciej usuwa **dwutlenek węgla**.\n' +
    'Dlatego po biegu oddychamy szybciej.',
  /** An experiment in numbered steps, with its reaction. */
  experiment:
    '1. Do probówki wrzucam cynk.\n' +
    '2. Dolewam kwasu: $\\ce{Zn + 2HCl -> ZnCl2 + H2 ^}$\n' +
    '3. Zbieram **wodór**.',
  /** What looks like the format and is a student's own text: a dialogue, sums, a date, a price, a path. */
  plain:
    '- Dzień dobry - powiedział Janek.\n' +
    '- Ile to 2 * 3 * 4?\n' +
    '3. maja kosztowało 5 $ i 20 zł.\n' +
    '1\\. maja \\$7, \\*gwiazdka\\*, \\<u>, C:\\dom\\\\',
  /** Marks that overlap, end where others begin, and stand next to a formula. */
  marks: '**a *b*** c **d***e* <u>f **g**</u>, ***h***$x^{2}$*i*',
} as const;

/** Answers nobody typed in the editor: a plain text box, a model, a file. Read as they are, written back in one form. */
export const LOOSE_WRITINGS: readonly (readonly [name: string, given: string, written: string])[] = [
  ['lines of Windows, blank ones around', '\r\n\n Ala\r\nma kota \r\n \n', ' Ala\nma kota'],
  ['marks never closed', '**a *b <u>c', '\\*\\*a \\*b \\<u>c'],
  ['marks never opened', 'a** b* c</u>', 'a\\*\\* b\\* c\\</u>'],
  ['a mark in another line', '**a\nb**', '\\*\\*a\nb\\*\\*'],
  ['marks around nothing', 'a <u></u>b **** c', 'a b \\*\\*\\*\\* c'],
  ['spaces inside marks', '** a** b **c **', '\\*\\* a\\*\\* b \\*\\*c \\*\\*'],
  ['a formula never closed', 'za $5 i 6', 'za \\$5 i 6'],
  ['formulas of nothing', 'a $$ b $ $ c', 'a \\$$ b $ $ c'],
  ['a formula with a dollar in it', '$5\\$+x$', '$5\\$+x$'],
  ['spaces around a formula', '$x $ i $\\ce{H2O} $', '$x$ i $\\ce{H2O}$'],
  ['escapes nobody needs', '\\- a\\. \\b \\*c', '\\- a. \\b \\*c'],
  ['items all numbered 1', '1. a\n1. b\n1. c', '1. a\n2. b\n3. c'],
  ['numbers that skip', '1. a\n2. b\n4. c', '1. a\n2. b\n4. c'],
  ['a list of nothing at the end', '* a\n* \n* ', '* a'],
];
