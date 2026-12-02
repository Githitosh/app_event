/* The words here are what the engine (vendor/tesseract, Japanese) really gave for pictures made for the
   test in the way flyers, month schedules and timetables are made: letters apart, a slash read as 7.
   The groups and events are not real. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { tidyOcr, eventsInPicture, mergeReadings, prepare, PREPARATIONS, LARGER, READ_MOST, familiar, labelledTimes, picturesSay, waysFor, enoughFor } from '../src/lib/ocr.mjs';
import { picturePosts, addEvent, mergeAll, announcements, memoOf } from '../src/lib/merge.mjs';
import { readAccount, picture, wake } from '../src/lib/readers.mjs';
import { hinted, nameIn, pictureWorth, extractEvents } from '../src/lib/extract.mjs';

const AT = '2026-11-29T03:00:00.000Z';
const NOW = Date.parse(AT);
const SCHEDULE = '12 月 スケ ジュ ー ル\n12/1( 火 ) 渋谷 CYCLONE 対 バ ン\n12/5( 土 ) 新宿 ReNY 主催 ライ ブ\n12/12( 土 ) 心斎橋 VARON 大 阪 遠征\n12/13( 日 ) 名 古屋 今池 GROW 対 バ パン\n12/20( 日 ) Spotify O-WEST ワシ キジ ライプ\n12727( 日 ) 渋谷 Milkyway 生誕 祭\n12731( 木 ) 豊洲 PIT カウ シド タウ ジン\n\nご 予約 は DM ま た は リプ で 受付 中 !\n';
const TIMETABLE = 'TIME TABLE\n\n11/30( 月 ) 池袋 EDGE _ OPEN 18:00 / START 18:30\n| 18:3018:55 くも り ガ ラス\n\n| 19:00 へ 19:25 みか ん ソー ダ\n\n| 19:3019:55 ほし ぞ ら パレ ッ ト\n\n終演 後 特典 会 21:10…22:00\n';
const FLYER = 'ON 中 境 MIMMWN 間 陣 VIE 2.0 27\n画 庫 誠 誠 誠 放\n\nコー フス\n\n2027.1.23 sAr\n\nZepp Shinjuku (TOKYO)\n\n開場 17:00 ノ 開演 18:00\n\n全席 指定 6,800 円 (税込 )\n';
const post = (text, more = {}) => ({ id: '77', h: 'sample_idol', name: 'さんぷる', at: AT, text, urls: [], sensitive: false, pics: [{ url: 'https://pbs.twimg.com/media/AAAAAAAA?format=jpg&name=small', alt: '' }], ...more });

test('the words of a picture are made whole again', () => {
  const t = tidyOcr(SCHEDULE, AT);
  assert.match(t, /^12\/1\(火\) 渋谷 CYCLONE 対バン$/m);
  /* the slash read as 7: the weekday in brackets says which day it is */
  assert.match(t, /^12\/27\(日\) 渋谷 Milkyway 生誕祭$/m);
  assert.match(t, /^12\/31\(木\) 豊洲 PIT /m);
  assert.match(tidyOcr('会 場 : 新宿 BLAZE\n前 売 \\3,000 / 当日 \\3,500', AT), /^会場:新宿 BLAZE\n前売 ¥3,000 \/ 当日 ¥3,500$/);
  /* a number that is no day of that weekday is left as it was read */
  assert.match(tidyOcr('12799(日) なにか', AT), /12799\(日\)/);
  assert.match(tidyOcr('1212(土) 心斎橋 VARON', AT), /^12\/12\(土\) 心斎橋 VARON$/);
});

test('a month\'s schedule in a picture: one event for each day, named by its kind', () => {
  const list = eventsInPicture(SCHEDULE, post('12月のスケジュールです！'), 'sample_idol', NOW);
  assert.deepEqual(list.map(x => [x.found.date, x.found.title, x.found.venue, x.found.pref]), [
    ['2026-12-01', '対バン', '渋谷 CYCLONE', '東京都'], ['2026-12-05', '主催ライブ', '新宿 ReNY', '東京都'], ['2026-12-12', '画像の告知', '心斎橋 VARON', '大阪府'],
    ['2026-12-13', '画像の告知', '名古屋 今池 GROW', '愛知県'], ['2026-12-20', '画像の告知', 'Spotify O-WEST', '東京都'], ['2026-12-27', '生誕祭', '渋谷 Milkyway', '東京都'], ['2026-12-31', '画像の告知', '豊洲 PIT', '東京都'],
  ]);
  assert.ok(list.every(x => x.found.image && x.found.auto && x.src.pics.length === 1 && x.src.post === 'https://x.com/sample_idol/status/77'));
});

test('a timetable and a flyer in a picture; the post\'s own name for the event is kept', () => {
  const [t] = eventsInPicture(TIMETABLE, post('明日のタイテ出ました！'), 'sample_idol', NOW);
  assert.deepEqual([t.found.date, t.found.open, t.found.start, t.found.venue, t.found.title], ['2026-11-30', '18:00', '18:30', '池袋 EDGE', '画像の告知']);
  const [f] = eventsInPicture(FLYER, post('【解禁】\nワンマンライブ『夜明けのコーラス』開催決定！\n詳細は画像をご覧ください'), 'sample_idol', NOW);
  assert.deepEqual([f.found.date, f.found.open, f.found.start, f.found.venue, f.found.pref, f.found.title, f.found.auto], ['2027-01-23', '17:00', '18:00', 'Zepp Shinjuku (TOKYO)', '東京都', '夜明けのコーラス', false]);
  /* letters that say no day with a time or a place give nothing */
  assert.deepEqual(eventsInPicture('ほし ぞ ら\n= ゃ\n12720dB\nあめ の ち 虹 7 くも り', post('告知です'), 'sample_idol', NOW), []);
  assert.deepEqual(eventsInPicture('12/5(土)\nかわいい', post('告知です'), 'sample_idol', NOW), []);
});

test('a real post: the words say only "test", the plan is in the picture', () => {
  /* what the engine gave for the picture of https://x.com/hn_git/status/2126968684153569321 (made grey first) */
  const READ = 'イベ ント\n\n日 時 : 2026 年 12 月 1 日 qm 7:00 - 7:30\n会 場 : 東京 ドー ム\n\nイベ ント : 犬 の 散歩\n';
  const p = post('test', { id: '2126968684153569321', at: '2026-11-29T09:17:06.000Z' });
  assert.equal(pictureWorth(p.text), 1);
  assert.deepEqual(picturePosts([p], 'hn_git', NOW + 7 * 3600e3).ask.map(x => x.id), ['2126968684153569321']);
  const [e] = eventsInPicture(READ, p, 'hn_git', NOW + 7 * 3600e3);
  assert.deepEqual([e.found.date, e.found.start, e.found.venue, e.found.pref, e.found.title, e.found.auto, e.found.image], ['2026-12-01', '07:00', '東京ドーム', '東京都', '犬の散歩', false, true]);
  assert.equal(e.src.post, 'https://x.com/hn_git/status/2126968684153569321');
  /* the words read off the picture go with the event, tidied: its memo shows them under the post's own */
  assert.equal(e.src.read, 'イベント\n日時:2026年12月1日 am 7:00 - 7:30\n会場:東京ドーム\nイベント:犬の散歩');
  const [merged] = mergeAll([[e]], '2026-11-29');
  assert.equal(memoOf(merged), 'test\n\n【画像から読み取った文章】\nイベント\n日時:2026年12月1日 am 7:00 - 7:30\n会場:東京ドーム\nイベント:犬の散歩');
  assert.equal([...eventsInPicture(READ + 'あ'.repeat(900), p, 'hn_git', NOW + 7 * 3600e3)[0].src.read].length, READ_MOST);
});

test('three readings of one picture: what two agree on, or else the surest', () => {
  /* what the engine really gave for the same picture made ready in three ways, on a device where the
     reading in greys went wrong (散歩 read as 散才 beside a yellow cursor) */
  const line = (text, confidence, y0, y1) => ({ text, confidence, y0, y1 });
  const same = [line('イベ ント', 95, 40, 108), line('日 時 : 2026 年 12 月 1 日 qm 7:00 - 7:30', 81, 240, 284), line('会 場 : 東京 ドー ム', 91, 318, 362)];
  const readings = [[...same, line('イベ ント : 犬 の 散 才', 51, 390, 440)], [...same, line('イベ ント : 犬 の 散歩', 92, 396, 440)], [...same, line('イベ ント : 犬 の 散歩', 76, 396, 440)]];
  const m = mergeReadings(readings);
  assert.equal(m.text, 'イベ ント\n日 時 : 2026 年 12 月 1 日 qm 7:00 - 7:30\n会 場 : 東京 ドー ム\nイベ ント : 犬 の 散歩');
  assert.deepEqual(m.unsure, []);
  const p = post('test', { id: '2126968684153569321', at: '2026-11-29T09:17:06.000Z' });
  const [e] = eventsInPicture(m.text, p, 'hn_git', NOW + 7 * 3600e3, 1, m.unsure);
  assert.deepEqual([e.found.date, e.found.start, e.found.venue, e.found.title], ['2026-12-01', '07:00', '東京ドーム', '犬の散歩']);
  /* nobody agrees and the engine is not sure: the line's letters are kept for the day and the place,
     but are not taken for the name */
  const split = mergeReadings([[...same, line('イベ ント : 犬 の 散 才', 51, 390, 440)], [...same, line('イベ ント : 犬 の 散 旧', 74, 396, 440)], [...same, line('イベ ント : 犬 の 散 上', 73, 396, 440)]]);
  assert.deepEqual(split.unsure, ['イベ ント : 犬 の 散 旧']);
  const [u] = eventsInPicture(split.text, p, 'hn_git', NOW + 7 * 3600e3, 1, split.unsure);
  assert.deepEqual([u.found.date, u.found.venue, u.found.title, u.found.auto], ['2026-12-01', '東京ドーム', '画像の告知', true]);
  /* a line only one reading saw: kept when the engine was sure of it, dropped when it was noise */
  const lone = mergeReadings([[line('12/5(土) 新宿 BLAZE', 90, 10, 50), line('ｧ ｩ', 20, 300, 320)], [line('12/5(土) 新宿 BLAZE', 88, 12, 50)], [line('OPEN 18:00', 93, 100, 140)]]);
  assert.equal(lone.text, '12/5(土) 新宿 BLAZE\nOPEN 18:00');
  /* two readings agree on a misread hall, the third names a hall this program knows: the third is kept */
  const hall = mergeReadings([[line('12/20( 日 ) Spotify O-WEST ワン マン ライ ブ', 80, 10, 50)], [line('12/20( 日 ) Spotiy O-WEST ワン マン ライ ブ', 90, 10, 50)], [line('12/20( 日 ) Spotiy O-WEST ワン マン ライ ブ', 88, 11, 50)]]);
  assert.equal(hall.text, '12/20( 日 ) Spotify O-WEST ワン マン ライ ブ');
  /* one reading alone is taken as it is */
  assert.equal(mergeReadings([[line('a', 30, 0, 10), line('b', 90, 20, 30)]]).text, 'a\nb');
});

test('a picture made ready in four ways: the fourth keeps the white letters alone, and is read larger', () => {
  assert.deepEqual([PREPARATIONS, LARGER], [['grey', 'ink', 'plain', 'bright'], { bright: 2 }]);
  /* a flyer: white letters, a letter in yellow, on a ground of orange and of dark blue */
  const flyer = Uint8ClampedArray.from([255, 255, 255, 255, 250, 244, 236, 255, 255, 230, 0, 255, 240, 120, 40, 255, 20, 30, 80, 255]);
  assert.deepEqual([0, 4, 8, 12, 16].map(i => prepare(flyer.slice(), 'bright')[i]), [0, 0, 255, 255, 255]);   // only what is white in all three colours is ink
  /* dark grey letter, white ground, a yellow mark, a pink letter */
  const px = () => Uint8ClampedArray.from([68, 68, 68, 255, 255, 255, 255, 255, 212, 167, 44, 255, 224, 65, 138, 255]);
  const lum = a => [a[0], a[4], a[8], a[12]];
  assert.deepEqual(lum(prepare(px(), 'grey')), [68, 255, 166, 121]);     // everything stays, in greys
  assert.deepEqual(lum(prepare(px(), 'ink')), [0, 255, 255, 0]);         // the pale mark goes; the pink letter is ink
  assert.deepEqual(lum(prepare(px(), 'plain')), [68, 255, 255, 255]);    // coloured marks go (and coloured letters with them)
});

test('a time with its word is known: its line is kept against a surer reading that says nothing; and it is mended as flyers are misread', () => {
  assert.deepEqual([familiar('OPEN 13:30 / START 14:30'), familiar('開演 18:00'), familiar('12月20日(日)'), familiar('PEN. キ記応 5 k'), familiar('16:10〜16:35 (並行B 16:45〜17:45)')], [2, 2, 1, 0, 0]);
  const got = mergeReadings([[{ text: 'PEN. キ記応 5 k', confidence: 91, y0: 100, y1: 130 }], [{ text: 'ロ 4 思 1', confidence: 88, y0: 102, y1: 128 }], [{ text: 'OPEN 13:30 / START 14:30', confidence: 62, y0: 101, y1: 129 }]]);
  assert.equal(got.text, 'OPEN 13:30 / START 14:30');
  /* Behind the word for a time the colon comes out as a letter; 開演 comes out as 開 and another letter,
     beside the time the doors open. With no such time beside it, nothing is mended. */
  assert.equal(tidyOcr('開場 14s00 -\n開着 14s45-', AT), '開場 14:00 -\n開演 14:45-');
  assert.equal(tidyOcr('OPEN 17.30 START 18,00', AT), 'OPEN 17:30 START 18:00');
  assert.equal(tidyOcr('開着 14:45 まで', AT), '開着 14:45 まで');
  /* The times a picture gives with their words; a timetable's times have none and are not taken. */
  assert.deepEqual(labelledTimes('OPEN 13:30 / START 14:30'), { open: '13:30', start: '14:30' });
  assert.deepEqual(labelledTimes('開場 17:30\n開演 18:00'), { open: '17:30', start: '18:00' });
  assert.deepEqual(labelledTimes('14:30〜14:55 (並行A 15:05〜16:05)\n16:10〜16:35'), { open: '', start: '' });
  assert.deepEqual(labelledTimes('OPEN 19:00 / START 18:00'), { open: '', start: '' });            // the other way round: misread
  assert.deepEqual(labelledTimes('START 25:00 OPEN 9:05'), { open: '09:05', start: '' });
});

test('a post that names its day in words: its pictures add the time the words leave open, each picture matched to its event first', () => {
  const said = (p, ...texts) => picturesSay(texts.map(text => ({ text, unsure: [] })), p, 'sample_idol', NOW);
  const told = r => r.items.map(x => [x.found.date, x.found.open, x.found.start, x.found.venue, x.found.fill.join('+'), x.src.read]);
  /* One event, one flyer that names no day: the flyer is the event's. What was added is marked, and the
     words it was read from go with it, short. Another picture could still say otherwise: not done. */
  const one = post('12/5(土) 『サンプルフェス』に出演します！\n@ 新宿BLAZE');
  const flyer = 'ザ ン ブ ル フ ェ ス\n4 思 1 ーー\n16:10〜16:35 (並行B 16:45〜17:45)\nOPEN 13:30 / START 14:30\nTICKET ¥3,500-';
  let r = said(one, flyer);
  assert.deepEqual([told(r), r.done, r.items[0].found.title, r.items[0].found.image], [[['2026-12-05', '13:30', '14:30', '新宿BLAZE', 'open+start', 'OPEN 13:30 / START 14:30']], false, 'サンプルフェス', undefined]);
  /* Its second picture says nothing of a time: the same answer. A second picture with another time: nothing is sure, nothing is added. */
  assert.deepEqual(told(said(one, flyer, 'き ょ う の 衣 装')), told(r));
  assert.deepEqual(told(said(one, flyer, 'OPEN 17:00 / START 18:00')), []);
  /* A flyer that surely names another day, or another place, is not this event's. A bare 2/2 among misread letters is no day. */
  assert.deepEqual(told(said(one, '12月20日(日)\nOPEN 13:30 / START 14:30')), []);
  assert.deepEqual(told(said(one, '@Zepp Shinjuku\nOPEN 13:30 / START 14:30')), []);
  assert.deepEqual(told(said(one, '2/2 思 7\n@新宿BLAZE\nOPEN 13:30 / START 14:30')).map(x => x.slice(0, 3)), [['2026-12-05', '13:30', '14:30']]);
  /* A flyer that names the event's day is the event's, surely: done. It gives the place too, when the words name none. */
  const bare = post('12/5(土) 『サンプルフェス』に出演します！');
  r = said(bare, '12月5日(土)\n会場: 新宿BLAZE\nOPEN 17:30 / START 18:00');
  assert.deepEqual([told(r), r.done, r.items[0].found.pref], [[['2026-12-05', '17:30', '18:00', '新宿BLAZE', 'open+start+venue', 'OPEN 17:30 / START 18:00\n新宿BLAZE']], true, '東京都']);
  /* Two days, a flyer for each (as on a real post): the flyer that names one event's place is that
     event's; the other flyer is then the other event's. Until both are read, nothing is taken. */
  const two = post('12/5.12は『サンプルリーグ』vol.2 @ SAMPLE BASE / vol.3 @ Zepp Shinjuku に出演します');
  assert.deepEqual(extractEvents(two.text, two.at).map(e => [e.date, e.venue]), [['2026-12-05', 'SAMPLE BASE'], ['2026-12-12', 'Zepp Shinjuku']]);
  const first = '4 フ ウ 44 SCOWTEG\nOPEN 13:30 / START 14:30', second = '5 オ フ ワ @Zepp Shinjuku\nOPEN 14:30 / START 15:30';
  r = said(two, first);
  assert.deepEqual([told(r), r.done], [[], false]);
  r = said(two, first, second);
  assert.deepEqual([told(r).map(x => x.slice(0, 4)), r.done], [[['2026-12-05', '13:30', '14:30', 'SAMPLE BASE'], ['2026-12-12', '14:30', '15:30', 'Zepp Shinjuku']], false]);
  /* An event whose words give its time takes none from a picture. */
  assert.deepEqual(told(said(post('12/5(土) 『サンプルフェス』\n@ 新宿BLAZE\nOPEN 17:00 / START 18:00'), flyer)), []);
  /* A post that names no day: as before, the events of the first picture that has any. */
  r = said(post('12月のスケジュールです！'), 'き ょ う', SCHEDULE);
  assert.deepEqual([r.items.length, r.done, r.items[0].found.image], [7, true, true]);
  /* Such a post's pictures are read in every way; a post that names its day needs only the time: the white letters first, and no more once a time with its word was read. */
  assert.deepEqual([waysFor(post('12月のスケジュールです！')), enoughFor(post('12月のスケジュールです！')), waysFor(one)], [PREPARATIONS, null, ['bright', 'grey', 'ink']]);
  assert.deepEqual([enoughFor(one)('4 思 1'), enoughFor(one)('開場 14s00')], [false, true]);
});

test('which posts are read for a time: a day in words and no time, a picture, a day not over; what was added is marked and shown in the memo', () => {
  const posts = [
    post('12/5(土) 『サンプルフェス』に出演します！\n@ 新宿BLAZE', { id: '1' }),
    post('12/3(木) 『はやいほう』に出演します！', { id: '2', at: '2026-11-20T03:00:00.000Z' }),
    post('12/6(日) 『時間あり』\nOPEN 17:00 / START 18:00', { id: '3' }),
    post('12/7(月) 『画像なし』に出演します！', { id: '4', pics: [] }),
    post('11/27(金) 『おわったもの』に出演しました', { id: '5', at: '2026-11-26T03:00:00.000Z' }),
    post('12月のスケジュールです！', { id: '6' }),
    post('12/8(火) 『説明つき』に出演します！', { id: '7', pics: [{ url: 'https://pbs.twimg.com/media/CCCCCCCC?format=jpg&name=small', alt: '12月8日(火) 『説明つき』 OPEN 18:00 START 18:30 会場：渋谷Milkyway' }] }),
  ];
  const { ready, ask } = picturePosts(posts, 'sample_idol', NOW);
  /* The nearest day first, before the posts that name no day; a picture's own description needs no reading. */
  assert.deepEqual([ask.map(p => p.id), ready.map(x => [x.found.date, x.found.open, x.found.venue, x.found.fill.join('+')])], [['2', '1', '6'], [['2026-12-08', '18:00', '渋谷Milkyway', 'open+start+venue']]]);
  /* What the picture added joins the event its post announced: the event is the post's, marked as added
     to, with what was read under the post's words in the memo. A time corrected by hand afterwards is the reader's. */
  const words = announcements(posts, 'sample_idol', NOW), fills = picturesSay([{ text: 'OPEN 13:30 / START 14:30' }], posts[0], 'sample_idol', NOW).items;
  const e = mergeAll([[...words, ...fills]], '2026-11-29').find(x => x.date === '2026-12-05');
  assert.deepEqual([e.open, e.start, e.venue, e.title, e.filled, !!e.image, e.acts.length, e.acts[0].keys.length], ['13:30', '14:30', '新宿BLAZE', 'サンプルフェス', true, false, 1, 1]);
  assert.match(memoOf(e), /^12\/5\(土\) 『サンプルフェス』に出演します！\n@ 新宿BLAZE\n\n【画像から読み取った文章】\nOPEN 13:30 \/ START 14:30$/);
  assert.equal(mergeAll([words], '2026-11-29').find(x => x.date === '2026-12-05').filled, undefined);
  const fixed = mergeAll([[...words, ...fills]], '2026-11-29', { [e.acts[0].keys[0]]: { start: '15:00', at: 1 } }).find(x => x.date === '2026-12-05');
  assert.deepEqual([fixed.start, fixed.open, fixed.edited], ['15:00', '13:30', true]);
});

test('a schedule in a picture keeps a row whose hall was misread', () => {
  const read = '12 月スケジュール\n12/1(火) 渋谷 CYCLONE 対バン\n12/5(土) 新宿 ReNY 主催ライブ\n12/12(土) 心斎橋 VARON 大阪遠征\n12/20(日) Spotiy O-WEST ワンマンライブ\n12/27(日) 渋谷 Milkyway 生誕祭';
  const list = eventsInPicture(read, post('12月のスケジュールです！'), 'sample_idol', NOW);
  assert.deepEqual(list.map(x => [x.found.date, x.found.title, x.found.venue]), [['2026-12-01', '対バン', '渋谷 CYCLONE'], ['2026-12-05', '主催ライブ', '新宿 ReNY'], ['2026-12-12', '画像の告知', '心斎橋 VARON'], ['2026-12-20', 'ワンマンライブ', ''], ['2026-12-27', '生誕祭', '渋谷 Milkyway']]);
});

test('am and pm, 午前 and 午後', () => {
  const at = (t) => extractEvents(`12/20(日) ワンマンライブ\n会場: 渋谷Milkyway\n${t}`, AT)[0];
  assert.deepEqual([at('OPEN pm 6:00 / START pm 6:30').open, at('OPEN pm 6:00 / START pm 6:30').start], ['18:00', '18:30']);
  assert.equal(at('午後7時開演').start, '19:00');
  assert.equal(at('開演 7:00pm').start, '19:00');
  assert.equal(at('am 7:00 - 7:30').start, '07:00');
  assert.equal(at('午前11時30分開演').start, '11:30');
  assert.equal(at('START 12:30pm').start, '12:30');
  assert.equal(at('開場 18:00 / 開演 18:30').start, '18:30');
});

test('which posts\' pictures are worth reading', () => {
  const posts = [
    post('12月のスケジュールです！', { id: '1', at: '2026-11-28T10:00:00.000Z' }),
    post('おはよう☀️', { id: '2' }),
    post('【出演情報】\n12/5(土)\n『サンプルフェス』\n📍新宿BLAZE\nOPEN 10:30', { id: '3' }),
    post('今日のライブありがとうございました！', { id: '4' }),
    post('詳細は画像で！ライブ告知です', { id: '5', pics: [] }),
    post('次のライブはこちら！', { id: '6', at: '2026-10-01T10:00:00.000Z' }),
    post('ライブのお知らせ（説明つき）', { id: '7', pics: [{ url: 'https://pbs.twimg.com/media/BBBBBBBB?format=jpg&name=small', alt: '12/20(日) ワンマンライブ 会場：渋谷Milkyway OPEN 18:00 START 18:30' }] }),
    post('ラジオ出演情報📻 今夜21時から放送！', { id: '8' }),
  ];
  const { ready, ask } = picturePosts(posts, 'sample_idol', NOW);
  /* first the post that talks about a schedule, then those that say next to nothing in words */
  assert.deepEqual(ask.map(p => p.id), ['1', '2']);
  assert.equal(pictureWorth('今日は友達とカフェに行ってきました。パンケーキがふわふわでおいしかった〜！また行きたいな'), 0);
  /* ten posts for an account: those that talk about an event first, then the newest */
  const many = Array.from({ length: 14 }, (_, i) => post(i === 12 ? '12月のスケジュールです！' : 'みてね', { id: String(100 + i), at: new Date(NOW - (i + 1) * 3600e3).toISOString() }));
  const ten = picturePosts(many, 'sample_idol', NOW).ask.map(p => p.id);
  assert.deepEqual(ten, ['112', '100', '101', '102', '103', '104', '105', '106', '107', '108']);
  /* a picture's own description is read without reading letters */
  assert.deepEqual(ready.map(x => [x.found.date, x.found.venue, x.found.open, x.found.image]), [['2026-12-20', '渋谷Milkyway', '18:00', true]]);
  assert.equal(hinted('明日のタイテ出ました！'), true);
  assert.equal(hinted('おなかすいた'), false);
  assert.equal(nameIn('【解禁】\nワンマンライブ『夜明けのコーラス』開催決定！'), '夜明けのコーラス');
  assert.equal(nameIn('12月のスケジュールです！'), '');
});

test('an event read from a picture is marked so, until a post says it in words', () => {
  const p = post('12月のスケジュールです！');
  const pic = eventsInPicture(SCHEDULE, p, 'sample_idol', NOW);
  const events = mergeAll([pic], '2026-11-29');
  assert.equal(events.length, 7);
  assert.ok(events.every(e => e.image && e.acts[0].image && e.acts[0].pics.length === 1));
  /* the same day and place said in a post's words: no longer "from a picture", and the name is the post's */
  const words = announcements([post('12/20(日) ワンマンライブ「はじまりの日」\n@ Spotify O-WEST\nOPEN 17:00 / START 18:00', { id: '88', at: '2026-11-29T04:00:00.000Z' })], 'sample_idol', NOW);
  const both = mergeAll([[...pic, ...words]], '2026-11-29');
  const e = both.find(x => x.date === '2026-12-20');
  assert.deepEqual([both.length, e.title, e.image, e.open, e.acts.length, e.acts[0].image], [7, 'はじまりの日', false, '17:00', 1, false]);
});

test('the readers tell a post\'s pictures by their addresses on X\'s picture host only', async () => {
  assert.equal(picture('https://pbs.twimg.com/media/HYQnWhma4AADd9i.jpg'), 'https://pbs.twimg.com/media/HYQnWhma4AADd9i?format=jpg&name=small');
  assert.equal(picture('https://pbs.twimg.com/media/HYQnWhma4AADd9i?format=png&name=orig', 'medium'), 'https://pbs.twimg.com/media/HYQnWhma4AADd9i?format=png&name=medium');
  for (const bad of ['https://evil.example/media/x.jpg', 'https://pbs.twimg.com.evil.example/media/abcdefgh.jpg', 'javascript:alert(1)', 'https://pbs.twimg.com/ext_tw_video_thumb/1/pu/img/x.jpg', '']) assert.equal(picture(bad), '', bad);
  wake();
  const json = (status, body) => ({ status, ok: status === 200, json: async () => body });
  const fx = async () => json(200, { code: 200, cursor: {}, results: [{ id: '1', text: 'スケジュール', author: { screen_name: 'a_idol', name: 'A' }, created_timestamp: 1795860000, media: { photos: [{ type: 'photo', url: 'https://pbs.twimg.com/media/AAAAAAAA.jpg', altText: '説明' }, { url: 'https://evil.example/x.jpg' }], videos: [{ url: 'https://video.twimg.com/x.mp4' }] } }] });
  assert.deepEqual((await readAccount('a_idol', { fetch: fx })).posts[0].pics, [{ url: 'https://pbs.twimg.com/media/AAAAAAAA?format=jpg&name=small', alt: '説明' }]);
  wake();
  const vx = async url => (url.includes('fxtwitter') ? json(404, { code: 404 }) : json(200, { screen_name: 'b_idol', name: 'B', latest_tweets: [{ tweetID: '2', user_screen_name: 'b_idol', user_name: 'B', text: 'タイテ', date_epoch: 1795860000, media_extended: [{ type: 'image', url: 'https://pbs.twimg.com/media/BBBBBBBB.png', altText: null }, { type: 'video', url: 'https://video.twimg.com/y.mp4', thumbnail_url: 'https://pbs.twimg.com/ext_tw_video_thumb/1/pu/img/y.jpg' }] }] }));
  assert.deepEqual((await readAccount('b_idol', { fetch: vx })).posts[0].pics, [{ url: 'https://pbs.twimg.com/media/BBBBBBBB?format=png&name=small', alt: '' }]);
});
