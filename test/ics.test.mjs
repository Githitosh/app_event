/* Events as a calendar file, and their description in the two languages. The events are made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { icsOf, fold } from '../src/lib/ics.mjs';
import { describe, googleLink, signature, LABELS } from '../src/lib/calendar.mjs';

const act = (h, turn = '') => ({ h, turn, post: `https://x.com/${h}/status/101`, at: '', text: '', pics: [], keys: ['101:2026-12-05'] });
const ev = (more = {}) => ({ id: 'ab12cd34', date: '2026-12-05', until: '', open: '17:30', start: '18:00', title: 'サンプルフェス; 冬, 2026', venue: '新宿BLAZE', pref: '東京都', price: '前売 ¥3,000', kind: 'フェス', ticket: 'https://t.livepocket.jp/e/s', link: '', acts: [act('sample_idol', '19:20')], ...more });
const unfold = text => text.replace(/\r\n /g, '');

test('one event with a time: a moment, two hours long, with its place and where it was read from', () => {
  const text = icsOf([ev()], { now: Date.parse('2026-11-30T00:00:00Z'), nameOf: () => 'さんぷる', name: 'イベント予定帳' });
  assert.ok(text.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:'));
  assert.ok(text.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n'));
  const lines = unfold(text).split('\r\n');
  assert.ok(lines.includes('UID:ab12cd34-20261205@eventbook.githitosh.github.io'));
  assert.ok(lines.includes('DTSTAMP:20261130T000000Z'));
  assert.ok(lines.includes('DTSTART:20261205T090000Z') && lines.includes('DTEND:20261205T110000Z'));   // 18:00 in Japan
  assert.ok(lines.includes('SUMMARY:サンプルフェス\\; 冬\\, 2026'));
  assert.ok(lines.includes('LOCATION:新宿BLAZE　東京都'));
  assert.ok(lines.includes('URL:https://x.com/sample_idol/status/101'));
  assert.match(lines.find(l => l.startsWith('DESCRIPTION:')), /^DESCRIPTION:アカウント：さんぷる（出番 19:20〜）\\n開場 17:30 ／ 開始 18:00\\n料金：前売 ¥3\\,000\\n/);
});

test('no time, or a run of several days: whole days, the last day counted in', () => {
  const lines = unfold(icsOf([ev({ start: '', open: '', acts: [act('a')] }), ev({ id: 'ee', until: '2026-12-14' })])).split('\r\n');
  assert.ok(lines.includes('DTSTART;VALUE=DATE:20261205') && lines.includes('DTEND;VALUE=DATE:20261206'));
  assert.ok(lines.includes('DTEND;VALUE=DATE:20261215'));
  assert.equal(lines.filter(l => l === 'BEGIN:VEVENT').length, 2);
  assert.equal(icsOf([]).split('\r\n').length, 7);
  assert.equal(unfold(icsOf([{ title: 'no day' }, null])).includes('VEVENT'), false);
});

test('a line is 75 bytes at most, and a letter is never cut in two', () => {
  const long = 'DESCRIPTION:' + 'あ'.repeat(120) + '🎤'.repeat(10) + 'abc';
  const out = fold(long);
  for (const l of out.split('\r\n')) assert.ok(Buffer.byteLength(l, 'utf8') <= 75, String(Buffer.byteLength(l, 'utf8')));
  assert.equal(out.replace(/\r\n /g, ''), long);
  assert.equal(out.includes('�'), false);
  assert.equal(fold('SHORT:line'), 'SHORT:line');
  for (const l of icsOf([ev({ title: '長い題名'.repeat(30) })]).split('\r\n')) assert.ok(Buffer.byteLength(l, 'utf8') <= 75);
});

test('the description in English; the memo comes first, in a file whole', () => {
  const e = ev({ image: true });
  assert.equal(describe(e, () => 'Sample', '', LABELS.en).split('\n').slice(0, 3).join('|'), 'With: Sample (on at 19:20)|Doors 17:30 / Start 18:00|Price: 前売 ¥3,000');
  assert.deepEqual([describe({ ...e, end: '20:30' }, () => 'Sample', '', LABELS.en).split('\n')[1], describe({ ...e, open: '', end: '20:30' }, () => 'Sample', '').split('\n')[1]], ['Doors 17:30 / Start 18:00 / End 20:30', '開始 18:00 ／ 終了 20:30']);
  assert.match(describe(e, () => 'Sample', '', LABELS.en), /\(Read from the post's picture by Event Book\./);
  assert.match(describe(e, () => 'Sample', 'B列 12番'), /^B列 12番\n\nアカウント：Sample[\s\S]*（イベント予定帳が投稿の画像から読み取った/);
  assert.match(new URL(googleLink(e, () => 'Sample', 'the post said so', LABELS.en)).searchParams.get('details'), /^the post said so\n\nWith: Sample/);
  assert.deepEqual(Object.keys(LABELS.ja).sort(), Object.keys(LABELS.en).sort());
  /* a memo too long for a link is cut in the language in use; a calendar file takes it whole */
  const long = 'あ'.repeat(3000);
  assert.ok(new URL(googleLink(e, undefined, long, LABELS.en)).searchParams.get('details').includes('… (the rest is in the original post)'));
  const posted = ev({ acts: [{ ...act('sample_idol'), text: long }] });
  assert.ok(unfold(icsOf([posted])).includes('DESCRIPTION:' + long + '\\n\\nアカウント：'));
  /* the reader's own memo, when there is one, is the memo */
  assert.ok(unfold(icsOf([{ ...posted, memo: '自分で書いたメモ' }])).includes('DESCRIPTION:自分で書いたメモ\\n\\nアカウント：'));
});

test('what of an event goes into a calendar, as one line: it tells when the event has changed since', () => {
  assert.equal(signature(ev()), signature(ev({ price: '当日 ¥3,500', memo: 'x' })));
  for (const more of [{ title: 'べつの題名' }, { date: '2026-12-06' }, { until: '2026-12-07' }, { open: '17:00' }, { start: '18:30' }, { end: '20:00' }, { venue: '渋谷WWW' }]) assert.notEqual(signature(ev()), signature(ev(more)));
  /* (An event with no end time is told as it was before there was one: what was handed to a calendar then has not changed.) */
  assert.deepEqual([signature(ev()).split('|').length, signature(ev({ end: '' })) === signature(ev()), signature(ev({ end: '20:00' })).endsWith('|20:00')], [6, true, true]);
});
