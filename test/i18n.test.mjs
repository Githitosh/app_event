/* The app's words: both languages have the same ones, and the screens ask for none that is missing. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { WORDS, words, kindWord, prefWord, KIND_NAMES, PREF_NAMES } from '../src/lib/i18n.mjs';
import { PREFS } from '../src/lib/places.mjs';
import { DAYS_BEFORE } from '../src/lib/reminders.mjs';
import { PAGES } from '../src/app/legal.mjs';

test('Japanese and English have the same words, of the same kind', () => {
  assert.deepEqual(Object.keys(WORDS.ja).sort(), Object.keys(WORDS.en).sort());
  for (const k of Object.keys(WORDS.ja)) {
    assert.equal(typeof WORDS.ja[k], typeof WORDS.en[k], k);
    if (typeof WORDS.ja[k] === 'string') assert.deepEqual((WORDS.ja[k].match(/\{\d\}/g) || []).sort(), (WORDS.en[k].match(/\{\d\}/g) || []).sort(), k);
  }
});

test('every word a screen asks for is there', async () => {
  const dir = new URL('../src/app/', import.meta.url);
  const asked = new Set();
  for (const f of await readdir(dir)) {
    const code = await readFile(new URL(f, dir), 'utf8');
    for (const m of code.matchAll(/\bt\('([a-zA-Z.]+)'/g)) asked.add(m[1]);
  }
  for (const m of (await readFile(new URL('../src/index.html', import.meta.url), 'utf8')).matchAll(/data-t(?:-label)?="([^"]+)"/g)) asked.add(m[1]);
  assert.ok(asked.size > 100);
  for (const k of asked) assert.ok(k in WORDS.ja || /\.$/.test(k), 'missing: ' + k);
  /* The words made of a stem and an ending (t('state.' + x), t('why.' + x), t('cal.holidays.' + region)) */
  for (const k of ['state.unread', 'state.locked', 'state.notfound', 'why.notfound', 'why.busy', 'why.offline', 'why.other', 'cal.holidays.jp', 'cal.holidays.us', 'cal.holidays.none']) assert.ok(k in WORDS.ja, k);
  /* The days a reminder can come before an event: a word for each (t('set.remind.days.' + n)). */
  for (const n of DAYS_BEFORE) assert.ok('set.remind.days.' + n in WORDS.ja, 'set.remind.days.' + n);
});

test('the values take their places; a missing word shows as its key', () => {
  const ja = words('ja'), en = words('en');
  assert.deepEqual([ja('status.reading', 2, 5), en('status.reading', 2, 5)], ['読み取り中… 2/5', 'Reading… 2/5']);
  assert.deepEqual([ja('n.events', 1), en('n.events', 1), en('n.events', 3), en('count.events', 1), en('count.events', 0)], ['1件', '1 event', '3 events', ' event', ' events']);
  assert.deepEqual([en('ev.others', 2), ja('ev.others', 2)], [' and 2 more', ' ほか2組']);
  assert.equal(en('no.such.word'), 'no.such.word');
  assert.equal(words('fr')('tab.home'), '今日');   // Japanese when the language is not one of the two
});

test("the app's own words for an event, in English; what a post wrote stays as it was written", () => {
  assert.deepEqual([kindWord('フェス', 'en'), kindWord('フェス', 'ja'), kindWord('なにか', 'en'), kindWord('', 'en')], ['Festival', 'フェス', 'なにか', '']);
  assert.deepEqual([prefWord('東京都', 'en'), prefWord('東京都', 'ja'), prefWord('大阪府', 'en')], ['Tokyo', '東京都', 'Osaka']);
  assert.deepEqual([...PREF_NAMES].sort(), [...PREFS].sort());
  assert.ok(KIND_NAMES.length >= 19);
});

test('the terms and the privacy policy are whole in both languages', () => {
  for (const [name, page] of Object.entries(PAGES)) {
    assert.equal(page.ja.sections.length, page.en.sections.length, name);
    for (const l of ['ja', 'en']) {
      assert.ok(page[l].title && page[l].intro, name);
      for (const s of page[l].sections) { assert.ok(s.h && s.p.length, name); for (const x of s.p.flat()) assert.equal(typeof x, 'string'); }
    }
  }
  /* The two languages say the same things in the same order: paragraph for paragraph, list for list. */
  const shape = page => page.sections.map(s => s.p.map(x => (Array.isArray(x) ? x.length : 'p')));
  for (const [name, page] of Object.entries(PAGES)) assert.deepEqual(shape(page.ja), shape(page.en), name);
  /* The owner's wording (AGENTS.md): the risks are named, and of every one of them, as of anything
     else, the terms say that no responsibility whatsoever is borne. Where things are kept is said
     plainly: nothing about servers or sending. */
  const said = { ja: '一切の責任を負いません。まったく責任を負いません。', en: 'bears no responsibility whatsoever' };
  for (const l of ['ja', 'en']) {
    const part = n => JSON.stringify(PAGES.terms[l].sections.find(s => s.h.startsWith(n + '.')));
    assert.ok(PAGES.terms[l].sections.find(s => s.h.startsWith('9.')).p.find(Array.isArray).length >= 12, 'the risks, one by one');
    assert.ok(part(9).includes(said[l]), 'the risks: ' + l);
    assert.ok(part(10).includes(said[l]), 'the disclaimer: ' + l);
    /* Changes, fixes and updates, what the developer did not intend, and cyberattacks: among the risks
       and among what no responsibility is borne for; and the user holds the developer responsible for
       nothing to do with the app. */
    for (const word of (l === 'ja' ? ['アップデート', '意図していない', 'サイバー攻撃', '個人情報'] : ['update', 'did not intend', 'yberattacks', 'personal'])) {
      assert.ok(part(9).includes(word) && part(10).includes(word), word);
    }
    assert.ok(part(10).includes(l === 'ja' ? '一切の責任を問わない' : 'You do not hold the developer responsible for anything whatsoever'), 'not held responsible: ' + l);
    /* The privacy policy says the same of a leak, and points to the terms. */
    assert.ok(JSON.stringify(PAGES.privacy[l]).includes(l === 'ja' ? '漏えい、流出、消失、破損、第三者による取得や悪用などについて、開発者は一切の責任を負いません。' : 'bears no responsibility whatsoever for a leak'), 'the privacy policy: ' + l);
    assert.doesNotMatch(JSON.stringify([PAGES.terms[l], PAGES.privacy[l]]), /サーバー|送信|server|sent (?:nowhere|to )/i);
  }
  const text = l => JSON.stringify([PAGES.terms[l], PAGES.privacy[l]]);
  for (const l of ['ja', 'en']) for (const host of ['api.fxtwitter.com', 'api.vxtwitter.com', 'pbs.twimg.com']) assert.ok(text(l).includes(host), host);
});
