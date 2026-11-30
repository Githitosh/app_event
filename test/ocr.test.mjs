/* The words here are what the engine (vendor/tesseract, Japanese) really gave for pictures made for the
   test in the way flyers, month schedules and timetables are made: letters apart, a slash read as 7.
   The groups and events are not real. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { tidyOcr, eventsInPicture, mergeReadings, prepare, PREPARATIONS, READ_MOST } from '../src/lib/ocr.mjs';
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

test('a picture made ready in three ways', () => {
  assert.deepEqual(PREPARATIONS, ['grey', 'ink', 'plain']);
  /* dark grey letter, white ground, a yellow mark, a pink letter */
  const px = () => Uint8ClampedArray.from([68, 68, 68, 255, 255, 255, 255, 255, 212, 167, 44, 255, 224, 65, 138, 255]);
  const lum = a => [a[0], a[4], a[8], a[12]];
  assert.deepEqual(lum(prepare(px(), 'grey')), [68, 255, 166, 121]);     // everything stays, in greys
  assert.deepEqual(lum(prepare(px(), 'ink')), [0, 255, 255, 0]);         // the pale mark goes; the pink letter is ink
  assert.deepEqual(lum(prepare(px(), 'plain')), [68, 255, 255, 255]);    // coloured marks go (and coloured letters with them)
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
