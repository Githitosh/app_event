/* What is handed to Google Play with the app (store/google-play/): the words within the lengths the
   store takes, in the owner's wording, and the pictures at the sizes it asks for. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const at = p => new URL('../store/google-play/' + p, import.meta.url);
const text = async p => (await readFile(at(p), 'utf8')).replace(/\n$/, '');
const letters = s => [...s].length;
/* The width and height of a PNG or a JPEG, from its own first lines. */
async function sizeOf(p) {
  const b = await readFile(at(p));
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  for (let i = 2; i < b.length;) {
    const marker = b[i + 1], length = b.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + length;
  }
  return [0, 0];
}

test('the listing: a name, a short line and a description, within what Google Play takes, in both languages', async () => {
  for (const lang of ['ja-JP', 'en-US']) {
    const [title, short, full] = [await text(lang + '/title.txt'), await text(lang + '/short-description.txt'), await text(lang + '/full-description.txt')];
    assert.ok(letters(title) > 0 && letters(title) <= 30, lang + ' title');
    assert.ok(letters(short) > 20 && letters(short) <= 80, `${lang} short description: ${letters(short)}`);
    assert.ok(letters(full) > 400 && letters(full) <= 4000, `${lang} description: ${letters(full)}`);
    assert.equal(/\n/.test(title + short), false);
    /* The owner's wording (AGENTS.md): where things are kept is said plainly; nothing about servers or
       sending. And the store's own rule: no word that ranks the app or tells of a price. */
    assert.doesNotMatch(short + full, /サーバー|送信|server|sent (?:nowhere|to )/i);
    assert.doesNotMatch(title + short + full, /No\.?\s*1|ナンバーワン|無料|\bfree\b|best|最高|ランキング/i);
  }
  assert.equal(await text('ja-JP/title.txt'), 'イベント予定帳');
  assert.equal(await text('en-US/title.txt'), 'Event Book');
  assert.match(await text('ja-JP/full-description.txt'), /この端末に保存されます/);
  for (const notes of ['review-notes-ja.txt', 'review-notes-en.txt']) for (const host of ['api.fxtwitter.com', 'api.vxtwitter.com', 'pbs.twimg.com']) assert.ok((await text(notes)).includes(host), notes + ': ' + host);
});

test('the pictures: the icon, the wide picture and the phone screens, at the sizes asked for', async () => {
  assert.deepEqual(await sizeOf('graphics/icon-512.png'), [512, 512]);
  for (const lang of ['ja', 'en']) {
    assert.deepEqual(await sizeOf(`graphics/feature-graphic-${lang}.jpg`), [1024, 500]);
    const shots = (await readdir(at(`graphics/phone-${lang}/`))).sort();
    assert.ok(shots.length >= 2 && shots.length <= 8, `${lang}: ${shots.length} screens`);
    for (const f of shots) {
      const [w, h] = await sizeOf(`graphics/phone-${lang}/${f}`);
      /* Each side from 320 to 3840 dots, and the long side no more than twice the short one. */
      assert.ok(w >= 320 && h <= 3840 && h <= 2 * w && h > w, `${f}: ${w}×${h}`);
    }
  }
});
