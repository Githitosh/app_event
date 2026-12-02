/* Events the reader writes in by hand. The events are made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fieldsOf, ownItem, newOwn, ownKey, ownEvent, withOwn, joinOwn, newAccount, HUES, hueOf, photoOf, photosOf, fitPhoto, fewOf, PHOTO_MOST, PHOTO_ZOOM, OWN_MOST } from '../src/lib/own.mjs';
import { memoOf } from '../src/lib/merge.mjs';
import { googleLink, describe, LABELS } from '../src/lib/calendar.mjs';
import { icsOf } from '../src/lib/ics.mjs';

const typed = (more = {}) => ({ title: ' 友だちの ライブ ', date: '2026-12-12', until: '', open: '18:00', start: '18:30', venue: '東京ドーム', memo: 'B列 12番\n19時に入口', h: 'sample_idol', ...more });

test('what was written is put in order; no name or no day is no event', () => {
  assert.deepEqual(fieldsOf(typed()), { date: '2026-12-12', until: '', open: '18:00', start: '18:30', end: '', title: '友だちの ライブ', venue: '東京ドーム', pref: '東京都', memo: 'B列 12番\n19時に入口', h: 'sample_idol' });
  /* When it ends (the owner asked for it, 2026-12-02): a time, or none. */
  assert.deepEqual([fieldsOf(typed({ end: '20:30' })).end, fieldsOf(typed({ end: '25:99' })).end, ownEvent(newOwn(typed({ end: '20:30' }), 1, '2026-12-01', [])).end, ownEvent({ ...newOwn(typed(), 1, '2026-12-01', []), end: undefined }).end], ['20:30', '', '20:30', '']);
  assert.equal(fieldsOf(typed({ title: '   ' })), null);
  assert.equal(fieldsOf(typed({ date: '2026-13-40' })), null);
  assert.equal(fieldsOf(typed({ date: '' })), null);
  assert.equal(fieldsOf(null), null);
  const odd = fieldsOf(typed({ until: '2026-12-01', open: '25:00', start: 'soon', h: 'not a name', pref: '大阪府', venue: 'x'.repeat(200), memo: 7 }));
  assert.deepEqual([odd.until, odd.open, odd.start, odd.h, odd.pref, odd.venue.length, odd.memo], ['', '', '', '', '大阪府', 60, '']);
  assert.equal(fieldsOf(typed({ until: '2026-12-14' })).until, '2026-12-14');               // a run of several days
  assert.equal(fieldsOf(typed({ pref: '' })).pref, '');                                     // none chosen, on purpose
  assert.equal(fieldsOf(typed({ venue: 'どこか' })).pref, '');                              // a place nobody knows: no guess
});

test('a new event has a number of its own; what a file may hold is looked at piece by piece', () => {
  const a = newOwn(typed(), 1733000000000, '2026-12-01', []), b = newOwn(typed(), 1733000000000, '2026-12-01', [a.id]);
  assert.deepEqual([a.id, b.id, a.made, a.at], ['1733000000000', '1733000000001', '2026-12-01', 1733000000000]);
  assert.equal(ownKey(a), 'own1733000000000:2026-12-01');
  assert.match(ownKey(a), /^[A-Za-z0-9_]{1,25}:\d{4}-\d{2}-\d{2}$/);                          // as the marks of a backup are kept
  assert.deepEqual(ownItem(JSON.parse(JSON.stringify(a))), a);
  assert.equal(ownItem({ ...a, id: 'abc' }), null);
  assert.equal(ownItem({ ...a, title: '' }), null);
  assert.equal(ownItem('x'), null);
  assert.equal(newOwn({ title: 'x' }), null);
});

test('as the screens show it: no post, the memo the reader wrote, the favourite it belongs to', () => {
  const o = newOwn(typed(), 1733000000000, '2026-12-01', []), e = ownEvent(o);
  assert.deepEqual([e.id, e.own, e.ownKey, e.title, e.date, e.start, e.venue, e.pref, e.acts.map(a => a.h + '|' + a.post)], ['own1733000000000', o.id, ownKey(o), '友だちの ライブ', '2026-12-12', '18:30', '東京ドーム', '東京都', ['sample_idol|']]);
  assert.equal(memoOf(e), 'B列 12番\n19時に入口');
  assert.deepEqual(ownEvent(newOwn(typed({ h: '' }), 1, '2026-12-01', [])).acts, []);
  /* Handed to a calendar: the memo first, whose it is, the times; not "read from a post". */
  const said = describe(e, () => 'ほしぞら', memoOf(e), LABELS.ja);
  assert.equal(said, 'B列 12番\n19時に入口\n\nアカウント：ほしぞら\n開場 18:00 ／ 開始 18:30');
  assert.doesNotMatch(describe(e, () => 'ほしぞら', memoOf(e), LABELS.en), /Read from/);
  assert.match(describe({ ...e, own: undefined }, () => 'ほしぞら', '', LABELS.ja), /読み取った情報です/);
  const link = new URL(googleLink(e, () => 'ほしぞら', memoOf(e), LABELS.ja));
  assert.deepEqual([link.searchParams.get('text'), link.searchParams.get('dates'), link.searchParams.get('location')], ['友だちの ライブ', '20261212T093000Z/20261212T113000Z', '東京ドーム　東京都']);
  assert.match(icsOf([e], { now: 0 }), /UID:own1733000000000-20261212@[\s\S]*SUMMARY:友だちの ライブ[\s\S]*LOCATION:東京ドーム/);
});

test('with the events read, in the order of the screens; over, or of a favourite out of sight, it is left out', () => {
  const read = [{ id: 'r1', date: '2026-12-12', until: '', open: '', start: '20:00', title: '読み取った予定', acts: [] }, { id: 'r2', date: '2026-12-05', until: '', open: '', start: '', title: '先の予定', acts: [] }];
  const own = [newOwn(typed(), 1, '2026-12-01', []), newOwn(typed({ title: '終わった予定', date: '2026-11-20' }), 2, '2026-11-01', []), newOwn(typed({ title: '期間の予定', date: '2026-11-28', until: '2026-12-03', start: '', open: '', h: 'sample_actor' }), 3, '2026-11-01', [])];
  assert.deepEqual(withOwn(read, own, '2026-12-01').map(e => e.title), ['期間の予定', '先の予定', '友だちの ライブ', '読み取った予定']);
  assert.deepEqual(withOwn(read, own, '2026-12-01', new Set(['sample_actor'])).map(e => e.title), ['先の予定', '友だちの ライブ', '読み取った予定']);
  assert.deepEqual(withOwn(read, [], '2026-12-01').map(e => e.id), ['r2', 'r1']);
  assert.deepEqual(withOwn([], null, '2026-12-01'), []);
  /* An event written in for a group's own account has the group's members in it (shown: no announcement, no words). */
  const groups = new Map([['sample_idol', { main: 'Sample_Idol', members: ['member_a', 'member_b'] }], ['member_a', { main: 'Sample_Idol', members: ['member_a', 'member_b'] }]]);
  const acts = l => l.filter(e => e.own).map(e => e.acts.map(a => a.h + (a.member ? '*' : '')).join(' '));
  assert.deepEqual(acts(withOwn(read, [own[0], newOwn(typed({ title: 'メンバーの予定', h: 'member_a' }), 4, '2026-12-01', []), newOwn(typed({ title: 'だれのでもない', h: '' }), 5, '2026-12-01', [])], '2026-12-01', new Set(), groups)).sort(),
    ['', 'member_a', 'sample_idol member_a* member_b*']);
  assert.deepEqual(acts(withOwn(read, [own[0]], '2026-12-01', new Set(), new Map())), ['sample_idol']);
});

test('a backup brings its own events: each once, the later writing of it', () => {
  const a = newOwn(typed(), 10, '2026-12-01', []), b = newOwn(typed({ title: 'べつの予定' }), 20, '2026-12-01', []);
  const later = { ...a, title: '書き直した', at: 99 };
  assert.deepEqual(joinOwn([a], [later, b]).map(o => o.title), ['書き直した', 'べつの予定']);
  assert.deepEqual(joinOwn([later], [a]).map(o => o.title), ['書き直した']);
  assert.equal(joinOwn(Array.from({ length: OWN_MOST + 20 }, (x, i) => newOwn(typed(), 1000 + i, '2026-12-01', [])), []).length, OWN_MOST);
});

test("a name typed becomes an account of the reader's own: a name of the favourites' shape, never one taken", () => {
  const a = newAccount('  🌟 友だち\nバンド  ', 1764558000000, '2026-12-01', []);
  assert.deepEqual([a.name, a.added, a.own], ['🌟 友だち バンド', '2026-12-01', true]);
  assert.match(a.h, /^me_[0-9a-z]{1,12}$/);
  assert.match(a.h, /^[A-Za-z0-9_]{1,15}$/);                                  // kept, backed up and chosen as any favourite is
  /* Two made in the same moment are two accounts (the names taken are told apart whatever their case). */
  const b = newAccount('べつの名前', 1764558000000, '2026-12-01', [a.h.toUpperCase()]);
  assert.notEqual(b.h, a.h);
  assert.equal([...newAccount('あ'.repeat(90), 5, '2026-12-01').name].length, 40);
  /* No name is no account. */
  assert.deepEqual([newAccount('   '), newAccount(''), newAccount(null), newAccount(7)], [null, null, null, null]);
  /* An event of the reader's own is kept under it like under any favourite. */
  assert.equal(fieldsOf(typed({ h: a.h })).h, a.h);
});

test('the colours offered for its round picture are hues, each once; only a hue is kept as a colour', () => {
  assert.ok(HUES.length >= 8 && HUES.every((x, i) => hueOf(x) === x && HUES.indexOf(x) === i));
  assert.deepEqual([hueOf(0), hueOf(359), hueOf(360), hueOf(-1), hueOf(12.5), hueOf('120'), hueOf(null), hueOf(undefined)], [0, 359, null, null, null, null, null, null]);
});

test("a favourite's photo is a small JPEG written as a data: address, and nothing else", () => {
  const small = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';
  assert.equal(photoOf(small), small);
  /* Whatever names another place, is another kind of picture, or is no picture at all, is no photo. */
  for (const v of ['https://pbs.twimg.com/media/abc.jpg', 'data:image/png;base64,iVBORw0KGgo=', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:text/html;base64,PGI+', 'data:image/jpeg;base64,', 'data:image/jpeg;base64,ab cd',
    'data:image/jpeg;base64,abcd") , url("https://example.com/x', 'data:image/jpeg,abcd', '', null, undefined, 7, {}, [small]]) assert.equal(photoOf(v), '', String(v));
  /* Nor is one longer than a small picture can be. */
  const head = 'data:image/jpeg;base64,';
  assert.equal(photoOf(head + 'A'.repeat(PHOTO_MOST - head.length)).length, PHOTO_MOST);
  assert.equal(photoOf(head + 'A'.repeat(PHOTO_MOST - head.length + 1)), '');
});

test('the photos kept are those of the favourites, by their names in small letters', () => {
  const small = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';
  const accounts = [{ h: 'Sample_Idol' }, { h: 'me_abc' }, { h: 'plain' }];
  assert.deepEqual(photosOf({ sample_idol: small, me_abc: small, plain: 'https://example.com/a.jpg', gone: small, Sample_Idol: 'x' }, accounts), { sample_idol: small, me_abc: small });
  assert.deepEqual([photosOf(null, accounts), photosOf([small], accounts), photosOf('x', accounts), photosOf({ plain: small }, null)], [{}, {}, {}, {}]);
});

test('a photo is fitted into the round frame: its middle at first, moved and enlarged, never past its edge', () => {
  /* At first: the middle of the photo, its shorter side filling the frame. */
  assert.deepEqual(fitPhoto(300, 200), { zoom: 1, cut: 200, x: 150, y: 100 });
  assert.deepEqual(fitPhoto(200, 300, null), { zoom: 1, cut: 200, x: 100, y: 150 });
  /* Moved: along its longer side only, and no further than its edge. */
  assert.deepEqual(fitPhoto(300, 200, { x: 120, y: 60 }), { zoom: 1, cut: 200, x: 120, y: 100 });
  assert.deepEqual([fitPhoto(300, 200, { x: -50 }).x, fitPhoto(300, 200, { x: 900 }).x], [100, 200]);
  /* Enlarged: a smaller square of the photo, which can then be moved every way. */
  assert.deepEqual(fitPhoto(300, 200, { zoom: 2 }), { zoom: 2, cut: 100, x: 150, y: 100 });
  assert.deepEqual(fitPhoto(300, 200, { zoom: 2, x: 290, y: 10 }), { zoom: 2, cut: 100, x: 250, y: 50 });
  /* Not smaller than the frame, not larger than is of use; what is no number is as nothing was said. */
  assert.deepEqual([fitPhoto(300, 200, { zoom: 0.2 }).zoom, fitPhoto(300, 200, { zoom: 99 }).zoom, fitPhoto(300, 200, { zoom: 99 }).cut], [1, PHOTO_ZOOM, 200 / PHOTO_ZOOM]);
  assert.deepEqual(fitPhoto(300, 200, { zoom: NaN, x: 'left', y: undefined }), { zoom: 1, cut: 200, x: 150, y: 100 });
});

test('where there is room for a few round pictures: all of them, or one fewer and "…"', () => {
  assert.deepEqual(fewOf([], 3), { shown: [], more: false });
  assert.deepEqual(fewOf(['a', 'b', 'c'], 3), { shown: ['a', 'b', 'c'], more: false });
  assert.deepEqual(fewOf(['a', 'b', 'c', 'd'], 3), { shown: ['a', 'b'], more: true });
  assert.deepEqual(fewOf(['a', 'b', 'c', 'd', 'e', 'f']), { shown: ['a', 'b'], more: true });
  assert.deepEqual([fewOf(null), fewOf('abcd'), fewOf(['a', 'b'], 1)], [{ shown: [], more: false }, { shown: [], more: false }, { shown: [], more: true }]);
});
