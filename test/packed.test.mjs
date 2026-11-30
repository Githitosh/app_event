/* A list of announcements as it is written down: each post's words once. The posts are made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { packList, unpackList } from '../src/lib/packed.mjs';

const src = (id, text) => ({ h: 'sample_idol', post: `https://x.com/sample_idol/status/${id}`, at: '2026-11-29T03:00:00.000Z', text, ticket: '', link: '', pics: [] });
const found = date => ({ date, until: '', open: '', start: '19:00', turn: '', title: '定期公演', auto: false, venue: '新宿BLAZE', pref: '東京都', price: '', kind: '定期公演' });

test('a month of events read from one post: its words are written once', () => {
  const schedule = src('1', '12月のスケジュール\n' + 'あ'.repeat(900));
  const list = [...Array.from({ length: 20 }, (x, i) => ({ found: found(`2026-12-${String(i + 1).padStart(2, '0')}`), src: schedule })), { found: found('2027-01-05'), src: src('2', '1月5日 ワンマン') }];
  const kept = packList(list);
  assert.deepEqual([kept.srcs.length, kept.items.length, kept.items[0].s, kept.items[20].s], [2, 21, 0, 1]);
  assert.ok(JSON.stringify(kept).length < JSON.stringify(list).length / 4);
  assert.deepEqual(unpackList(kept), list);
  /* written down and read again, as the device does */
  assert.deepEqual(unpackList(JSON.parse(JSON.stringify(kept))), list);
});

test('a list kept the earlier way is still read; what is not a list is nothing', () => {
  const list = [{ found: found('2026-12-05'), src: src('1', 'x') }];
  assert.deepEqual(unpackList(list), list);
  assert.deepEqual(unpackList([...list, null, { found: found('2026-12-06') }]), list);
  assert.deepEqual([unpackList(null), unpackList('x'), unpackList({}), unpackList({ srcs: [], items: 'x' })], [[], [], [], []]);
  assert.deepEqual(unpackList({ srcs: [list[0].src], items: [{ found: list[0].found, s: 0 }, { found: list[0].found, s: 7 }, null] }), list);
  assert.deepEqual(packList([null, { found: 1 }, 'x']), { srcs: [], items: [] });
});
