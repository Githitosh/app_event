/* The memo follows the event when the event is corrected by hand. The posts are written for the test. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { syncMemo } from '../src/lib/memo.mjs';

const ev = (more = {}) => ({ title: '犬の散歩', venue: '東京ドーム', date: '2026-12-01', until: '', open: '', start: '07:00', auto: false, ...more });

test('what is corrected in the event is corrected where the memo says it', () => {
  /* the words read off a real picture (lib/ocr.mjs tidyOcr), under the post's own word */
  const memo = 'test\n\n【画像から読み取った文章】\nイベント\n日時:2026年12月1日 am 7:00 - 7:30\n会場:東京ドーム\nイベント:犬の散歩';
  assert.equal(syncMemo(memo, ev(), ev()), memo);                                                // nothing changed: nothing touched
  assert.equal(syncMemo(memo, ev(), ev({ title: '朝の散歩' })), memo.replace('犬の散歩', '朝の散歩'));
  assert.equal(syncMemo(memo, ev(), ev({ venue: '代々木公園' })), memo.replace('東京ドーム', '代々木公園'));
  assert.equal(syncMemo(memo, ev(), ev({ date: '2026-12-02' })), memo.replace('2026年12月1日', '2026年12月2日'));
  assert.equal(syncMemo(memo, ev(), ev({ start: '07:10' })), memo.replace('am 7:00 - 7:30', 'am 7:10 - 7:30'));
  assert.equal(syncMemo(memo, ev(), ev({ start: '15:00' })), memo.replace('am 7:00 - 7:30', '15:00 - 7:30'));   // no longer the morning: am goes
  assert.equal(syncMemo(memo, ev(), ev({ title: '朝の散歩', venue: '代々木公園', date: '2027-01-05', start: '07:30' })),
    'test\n\n【画像から読み取った文章】\nイベント\n日時:2027年1月5日 am 7:30 - 7:30\n会場:代々木公園\nイベント:朝の散歩');
});

test('a day in the shape it was written, its weekday with it', () => {
  const was = ev({ date: '2026-12-05' }), now = ev({ date: '2026-12-13' });
  assert.equal(syncMemo('12/5(土) サンプルフェス', was, now), '12/13(日) サンプルフェス');
  assert.equal(syncMemo('12月5日（土）開催！', was, now), '12月13日（日）開催！');
  assert.equal(syncMemo('2026.12.05 (sat) OPEN', was, now), '2026.12.13 (sun) OPEN');
  assert.equal(syncMemo('12.5 SAT / 12/5（土・祝）', was, now), '12.13 SAT / 12/13（日・祝）');     // a weekday outside brackets is not known to be one
  /* other days, and numbers that only look alike, are left alone */
  assert.equal(syncMemo('12/15(火) 12/50 112/5 2/5 ¥12.50', was, now), '12/15(火) 12/50 112/5 2/5 ¥12.50');
  /* the last day of a run */
  assert.equal(syncMemo('12/5(土)〜12/14(月) 舞台', ev({ date: '2026-12-05', until: '2026-12-14' }), ev({ date: '2026-12-05', until: '2026-12-20' })), '12/5(土)〜12/20(日) 舞台');
});

test('a time in the shape it was written', () => {
  const was = ev({ open: '18:00', start: '18:30' });
  assert.equal(syncMemo('OPEN 18:00 / START 18:30', was, ev({ open: '18:00', start: '19:00' })), 'OPEN 18:00 / START 19:00');
  /* both at once: the new doors are not taken for the old start */
  assert.equal(syncMemo('OPEN 18:00 / START 18:30', was, ev({ open: '18:30', start: '19:00' })), 'OPEN 18:30 / START 19:00');
  assert.equal(syncMemo('開場18時 開演18時半', was, ev({ open: '17:30', start: '18:00' })), '開場17時30分 開演18時');
  assert.equal(syncMemo('開演 午後6時30分〜', was, ev({ open: '18:00', start: '19:15' })), '開演 19時15分〜');
  assert.equal(syncMemo('pm 6:30 start / 6:30pm', was, ev({ open: '18:00', start: '19:00' })), '19:00 start / 19:00');
  assert.equal(syncMemo('午前9時 集合', ev({ start: '09:00' }), ev({ start: '09:30' })), '午前9時30分 集合');
  assert.equal(syncMemo('09:00 集合', ev({ start: '09:00' }), ev({ start: '10:30' })), '10:30 集合');
  /* another time, and a time inside a longer number, are left alone */
  assert.equal(syncMemo('118:30 8:30 18:300 18時45分', was, ev({ open: '18:00', start: '20:00' })), '118:30 8:30 18:300 18時45分');
  /* a time taken out is not looked for */
  assert.equal(syncMemo('START 18:30', was, ev({ open: '18:00', start: '' })), 'START 18:30');
});

test('a name with other spacing; a name that was not read from the words', () => {
  assert.equal(syncMemo('会場: 新宿 BLAZE（新宿BLAZE）', ev({ venue: '新宿BLAZE' }), ev({ venue: '心斎橋VARON' })), '会場: 心斎橋VARON（心斎橋VARON）');
  assert.equal(syncMemo('対バンのお知らせ', ev({ title: '対バン', auto: true }), ev({ title: '冬の対バン祭' })), '対バンのお知らせ');
  assert.equal(syncMemo('A の会', ev({ title: 'A' }), ev({ title: 'B' })), 'A の会');               // one letter is not a name to look for
  assert.equal(syncMemo('a.b(c)*', ev({ title: 'a.b(c)*' }), ev({ title: '$& $1' })), '$& $1');     // letters that mean something to a pattern
  assert.equal(syncMemo('', ev(), ev({ title: 'x' })), '');
});
