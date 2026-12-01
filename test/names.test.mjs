/* A name the reader gives a favourite: emoji and all, never cut inside a letter. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { letters, cleanName, firstLetter, NAME_MOST } from '../src/lib/names.mjs';

test('letters are counted as the eye sees them', () => {
  assert.deepEqual(letters('あa🌟'), ['あ', 'a', '🌟']);
  assert.equal(letters('👩‍🎤🇯🇵👍🏽1️⃣').length, 4);            // a joined emoji, a flag, a skin tone, a keycap
  assert.equal(letters('が').length, 1);                        // か with its mark written apart
});

test('a name is kept as written, on one line, with its emoji whole', () => {
  assert.equal(cleanName('  🌟ほしぞら✨  '), '🌟ほしぞら✨');
  assert.equal(cleanName('ほしぞら\n\tパレット'), 'ほしぞら パレット');
  assert.equal(cleanName('a\u0000b\u2028c'), 'a b c');
  assert.equal(cleanName('👩‍🎤 推し'), '👩‍🎤 推し');
  assert.equal(cleanName(''), '');
  assert.equal(cleanName('   '), '');
  for (const v of [null, undefined, 12, {}, ['a']]) assert.equal(cleanName(v), '');
});

test('a long name is cut between letters, never inside one', () => {
  const long = '🇯🇵'.repeat(NAME_MOST + 5);
  assert.equal(cleanName(long), '🇯🇵'.repeat(NAME_MOST));
  assert.equal(cleanName('👩‍🎤'.repeat(3), 2), '👩‍🎤👩‍🎤');
  assert.equal(letters(cleanName('あ'.repeat(100))).length, NAME_MOST);
  assert.equal(cleanName('ab cd', 3), 'ab');                     // no space left at the end
});

test('the letter of an account\'s round picture is the first one, whole', () => {
  assert.equal(firstLetter('ほしぞらパレット'), 'ほ');
  assert.equal(firstLetter('🌟ほしぞら'), '🌟');
  assert.equal(firstLetter('🇯🇵日本'), '🇯🇵');
  assert.equal(firstLetter('👩‍🎤 推し'), '👩‍🎤');
  assert.equal(firstLetter('【公式】さんぷる'), '公');
  assert.equal(firstLetter('@sample_idol'), 's');
  assert.equal(firstLetter(''), '?');
  assert.equal(firstLetter(null), '?');
});
