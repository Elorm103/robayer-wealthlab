/**
 * House style: no long dashes in anything a visitor reads. AI answers are
 * the one place the wording is not ours, so they are tidied on the way out.
 * A dash used as a range ("2024\u20132026") or a bullet is left alone.
 */
export function withoutLongDashes(text: string): string {
  return text
    .replace(/^([ \t]*)\u2014[ \t]+/gm, '$1- ')
    .replace(/[ \t]*\u2014[ \t]*(?=\n|$)/g, '')
    .replace(/([,;:.!?])[ \t]*\u2014[ \t]*/g, '$1 ')
    .replace(/[ \t]*\u2014[ \t]*/g, ', ');
}
