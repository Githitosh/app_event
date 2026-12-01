/* names.mjs: a name the reader gives a favourite, in place of the name X gives it. No network.

   The owner asked (2026-12-01) that a favourite's name can be rewritten in the favourites, emoji and
   all, and that the name written is the one shown everywhere. A name is letters as the eye sees them: an
   emoji made of several parts (👩‍🎤, 🇯🇵, 👍🏽) is one letter, and is never cut in two.

     letters(s)            the letters of a text, as the eye sees them
     cleanName(v, most)    a name as it is kept: one line, no control characters, `most` letters at most
     firstLetter(name)     the letter drawn in an account's round picture */

export const NAME_MOST = 40;

const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
export const letters = s => (segmenter ? [...segmenter.segment(String(s))].map(x => x.segment) : [...String(s)]);

export function cleanName(v, most = NAME_MOST) {
  if (typeof v !== 'string') return '';
  /* The joiners and selectors that hold an emoji together stay; what cannot be seen and only breaks a
     line or a field goes. */
  const one = v.replace(/[\u0000-\u001F\u007F-\u009F\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim();
  return letters(one).slice(0, most).join('').trim();
}

export function firstLetter(name) {
  return letters(String(name == null ? '' : name).replace(/^[\s@【「『(（]+/, ''))[0] || '?';
}
