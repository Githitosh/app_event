/* What the reader changes by hand in the app: the price and a note of one's own too, marked as edited
   only when it differs from what was read, with what was read kept beside it. The events are made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeAll, applyEdit, editKey } from '../src/lib/merge.mjs';

const item = (h, id, more = {}) => ({
  found: { date: '2026-12-05', until: '', open: '17:30', start: '18:00', turn: '', title: 'サンプルライブ', auto: false, venue: '新宿BLAZE', pref: '東京都', price: '前売 ¥3,000', kind: 'ライブ', ...more },
  src: { h, post: `https://x.com/${h}/status/${id}`, at: '2026-11-29T03:00:00.000Z', text: '', ticket: '', link: '', pics: [] },
});
const K = '101:2026-12-05';

test('a form sends every field back: only what differs from what was read is a change', () => {
  const it = item('sample_idol', '101');
  assert.equal(editKey(it.found, it.src), K);
  const same = { title: 'サンプルライブ', date: '2026-12-05', until: '', open: '17:30', start: '18:00', venue: '新宿BLAZE', price: '前売 ¥3,000', memo: '', at: 1 };
  const [e] = mergeAll([[it]], '2026-11-30', { [K]: same });
  assert.deepEqual([e.edited, e.was, e.title], [undefined, undefined, 'サンプルライブ']);
  const [f] = mergeAll([[it]], '2026-11-30', { [K]: { ...same, start: '18:30', venue: '渋谷WWW' } });
  assert.deepEqual([f.edited, f.start, f.venue, f.pref, f.open], [true, '18:30', '渋谷WWW', '東京都', '17:30']);
  assert.deepEqual(f.was, { start: '18:00', venue: '新宿BLAZE' });               // what was read stays known
});

test('the price can be corrected, and cleared', () => {
  const it = item('sample_idol', '101');
  const [e] = mergeAll([[it]], '2026-11-30', { [K]: { price: '当日 ¥3,500', at: 1 } });
  assert.deepEqual([e.price, e.edited, e.was], ['当日 ¥3,500', true, { price: '前売 ¥3,000' }]);
  const [f] = mergeAll([[it]], '2026-11-30', { [K]: { price: '', at: 1 } });
  assert.deepEqual([f.price, f.edited], ['', true]);
});

test("a note of one's own stays with the event, and is not a correction of what was read", () => {
  const it = item('sample_idol', '101', { title: 'ライブ', auto: true });
  const [e] = mergeAll([[it]], '2026-11-30', { [K]: { memo: '  B列 12番\n整理番号 45  ', at: 1 } });
  assert.deepEqual([e.memo, e.edited, e.auto, e.was], ['B列 12番\n整理番号 45', undefined, true, undefined]);
  /* with a correction beside it, the event is marked, and the note is not among what was read */
  const [f] = mergeAll([[it]], '2026-11-30', { [K]: { memo: 'メモ', title: '生誕祭', at: 1 } });
  assert.deepEqual([f.memo, f.edited, f.auto, f.title, f.was], ['メモ', true, false, '生誕祭', { title: 'ライブ' }]);
  assert.equal([...mergeAll([[it]], '2026-11-30', { [K]: { memo: 'あ'.repeat(900), at: 1 } })[0].memo].length, 500);
});

test('an event announced by two accounts is corrected as one; a day corrected keeps its mark', () => {
  const a = item('sample_idol', '101'), b = item('sample_actor', '202', { title: 'べつの書き方のライブ' });
  const edit = { date: '2026-12-06', venue: '新宿BLAZE', title: 'サンプルライブ', at: 1 };
  const list = mergeAll([[a], [b]], '2026-11-30', { [K]: edit, '202:2026-12-05': edit });
  assert.equal(list.length, 1);
  assert.deepEqual([list[0].date, list[0].title, list[0].edited, list[0].acts.length], ['2026-12-06', 'サンプルライブ', true, 2]);
  assert.deepEqual(list[0].acts.flatMap(x => x.keys).sort(), ['101:2026-12-05', '202:2026-12-05']);
  assert.equal(list[0].was.date, '2026-12-05');
});

test('putting an event away, and what is not a day or a time, as before', () => {
  const it = item('sample_idol', '101');
  assert.equal(applyEdit(it, { [K]: { hidden: true, at: 1 } }), null);
  const out = applyEdit(it, { [K]: { date: 'someday', open: 'late', start: '19:00', title: '', until: '2026-12-01', at: 1 } });
  assert.deepEqual(out.found.edited, { start: '19:00' });
  assert.deepEqual([out.found.date, out.found.open, out.found.title, out.found.until], ['2026-12-05', '17:30', 'サンプルライブ', '']);
});
