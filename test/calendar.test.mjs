/* Events as Google Calendar takes them. The events are made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { when, describe, googleLink, place, fitMemo, DETAILS_MOST } from '../src/lib/calendar.mjs';

const act = (h, turn = '', keys = ['101:2026-12-05']) => ({ h, turn, post: `https://x.com/${h}/status/101`, at: '', text: '', pics: [], keys });
const ev = (more = {}) => ({ id: 'x', date: '2026-12-05', until: '', open: '17:30', start: '18:00', title: 'サンプルフェス', venue: '新宿BLAZE', pref: '東京都', price: '前売 ¥3,000', kind: 'フェス', ticket: 'https://t.livepocket.jp/e/s', link: '', acts: [act('sample_idol', '19:20')], ...more });

test('when an event is: with a time, two hours from its start; with none, or over several days, whole days', () => {
  const w = when(ev());
  assert.deepEqual([w.allDay, new Date(w.start).toISOString(), new Date(w.end).toISOString()], [false, '2026-12-05T09:00:00.000Z', '2026-12-05T11:00:00.000Z']);
  assert.equal(new Date(when(ev({ start: '' })).start).toISOString(), '2026-12-05T08:30:00.000Z');                  // the doors, when no start is written
  assert.equal(new Date(when(ev({ start: '', open: '' })).start).toISOString(), '2026-12-05T10:20:00.000Z');         // the only act's own time
  assert.deepEqual(when(ev({ start: '', open: '', acts: [act('a'), act('b', '19:00')] })), { allDay: true, start: '2026-12-05', end: '2026-12-06' });
  assert.deepEqual(when(ev({ until: '2026-12-14' })), { allDay: true, start: '2026-12-05', end: '2026-12-15' });   // a run: the day after its last day
  assert.equal(new Date(when(ev({ start: '25:00', open: '' })).start).toISOString(), '2026-12-05T16:00:00.000Z');    // 25:00 is one in the night
  /* With an end time it ends then (the owner asked for a start time and an end time, 2026-12-02); an end
     at or before the start is in the night after; a run of days is whole days, whatever its times. */
  const ends = more => { const x = when(ev(more)); return [x.allDay, new Date(x.start).toISOString().slice(11, 16), new Date(x.end).toISOString().slice(8, 16)]; };
  assert.deepEqual([ends({ end: '20:30' }), ends({ end: '01:00' }), ends({ end: '18:00' }), ends({ end: 'soon' })],
    [[false, '09:00', '05T11:30'], [false, '09:00', '05T16:00'], [false, '09:00', '06T09:00'], [false, '09:00', '05T11:00']]);
  assert.deepEqual(when(ev({ until: '2026-12-14', end: '20:30' })), { allDay: true, start: '2026-12-05', end: '2026-12-15' });
});

test('the link that opens Google Calendar with the event filled in', () => {
  const u = new URL(googleLink(ev(), h => 'さんぷる'));
  assert.equal(u.origin + u.pathname, 'https://calendar.google.com/calendar/r/eventedit');
  assert.deepEqual([u.searchParams.get('action'), u.searchParams.get('text'), u.searchParams.get('dates'), u.searchParams.get('stz'), u.searchParams.get('location')],
    ['TEMPLATE', 'サンプルフェス', '20261205T090000Z/20261205T110000Z', 'Asia/Tokyo', '新宿BLAZE　東京都']);
  assert.match(u.searchParams.get('details'), /^アカウント：さんぷる（出番 19:20〜）\n開場 17:30 ／ 開始 18:00\n料金：前売 ¥3,000\nチケット：https:\/\/t\.livepocket\.jp\/e\/s\n投稿：https:\/\/x\.com\/sample_idol\/status\/101\n（イベント予定帳が投稿から読み取った/);
  const day = new URL(googleLink(ev({ start: '', open: '', acts: [act('a')], venue: '', pref: '' })));
  assert.deepEqual([day.searchParams.get('dates'), day.searchParams.get('stz'), day.searchParams.get('location')], ['20261205/20261206', null, null]);
  assert.equal(place(ev({ venue: '東京都 サンプルホール' })), '東京都 サンプルホール');
  assert.match(describe(ev({ image: true })), /投稿の画像から読み取った/);
  /* A start time that was only told from the time of the post is said to be a guess. */
  assert.match(describe(ev({ open: '', guess: true })), /^推測 18:00$/m);
  assert.match(describe(ev({ open: '' })), /^開始 18:00$/m);
});

test('the memo goes to Google Calendar with the event', () => {
  const memo = '【出演情報】\n12/5(土)『サンプルフェス』\n📍新宿BLAZE\n友だちと行く';
  const details = new URL(googleLink(ev(), h => 'さんぷる', memo)).searchParams.get('details');
  assert.ok(details.startsWith(memo + '\n\nアカウント：さんぷる（出番 19:20〜）\n'), details);
  assert.match(details, /投稿：https:\/\/x\.com\/sample_idol\/status\/101/);
  /* no memo: the description is as before */
  assert.ok(new URL(googleLink(ev(), h => 'さんぷる', '  ')).searchParams.get('details').startsWith('アカウント：さんぷる'));
  /* a memo too long for an address is cut, and says so; the rest of the description stays */
  const long = 'あ'.repeat(3000);
  const cut = fitMemo(ev(), undefined, long);
  assert.ok(cut.length < 3000 && cut.endsWith('…（続きは元の投稿にあります）'));
  const sent = new URL(googleLink(ev(), undefined, long)).searchParams.get('details');
  assert.ok(encodeURIComponent(sent).length <= DETAILS_MOST && encodeURIComponent(sent).length > DETAILS_MOST - 20, String(encodeURIComponent(sent).length));
  assert.match(sent, /投稿：https:\/\/x\.com\/sample_idol\/status\/101\n（イベント予定帳が/);
  assert.equal(fitMemo(ev(), undefined, 'みじかいメモ'), 'みじかいメモ');
});
