/* The posts here are written for the test, in the way such announcements are usually written.
   The groups and events are not real. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { extractEvents, announcedIn, tagsOf, tidy, jstDay, noticeIn } from '../src/lib/extract.mjs';
import { announcements, amended, noticesOf, mergeAll, memoOf, groupsOf, picturePosts, eventsInPicture } from '../src/lib/merge.mjs';
import { prefOf, prefOfPlace, venueIn, PREFS, TOWNS_TWICE } from '../src/lib/places.mjs';
import { CITIES, SPOTS } from '../src/lib/towns.mjs';

const POSTED = '2026-11-29T03:00:00Z'; // Sunday, noon in Japan
const one = (text, at = POSTED) => { const e = extractEvents(text, at); assert.equal(e.length, 1, JSON.stringify(e)); return e[0]; };

test('an announcement with OPEN / START and the act\'s own time', () => {
  const e = one(`【出演情報】
12/5(土)
『サンプルアイドルフェス vol.3』
📍新宿BLAZE
OPEN 10:30 / START 11:00
出番 14:25〜
特典会 15:00〜
🎫 https://t.co/abcdefg
#サンプルフェス`);
  assert.deepEqual(
    { date: e.date, open: e.open, start: e.start, turn: e.turn, title: e.title, venue: e.venue, pref: e.pref },
    { date: '2026-12-05', open: '10:30', start: '11:00', turn: '14:25', title: 'サンプルアイドルフェス vol.3', venue: '新宿BLAZE', pref: '東京都' });
  assert.equal(e.kind, 'フェス');
  assert.equal(e.auto, false);
});

test('today, written as 本日, with Japanese labels and prices', () => {
  const e = one(`＼本日／
「ほしぞらナイト」
会場：渋谷 CLUB QUATTRO
🕐 開場17:30 開演18:00
前売¥3,000 当日¥3,500(+1D)
チケット→ https://t.co/xyz`);
  assert.equal(e.date, '2026-11-29');
  assert.equal(e.open, '17:30');
  assert.equal(e.start, '18:00');
  assert.equal(e.title, 'ほしぞらナイト');
  assert.equal(e.venue, '渋谷 CLUB QUATTRO');
  assert.equal(e.pref, '東京都');
  assert.equal(e.price, '前売 ¥3,000 / 当日 ¥3,500（+1D）');
});

test('a month\'s schedule gives one event for each day', () => {
  const list = extractEvents(`🗓12月スケジュール
12/1(火) 渋谷CYCLONE
12/5(土) 新宿ReNY
12/12(土) 大阪・心斎橋VARON
12/20(日) ワンマンライブ@Spotify O-WEST
1/10(日) 名古屋 今池GROW

ご予約お待ちしてます！`, POSTED);
  assert.deepEqual(list.map(e => e.date), ['2026-12-01', '2026-12-05', '2026-12-12', '2026-12-20', '2027-01-10']);
  assert.deepEqual(list.map(e => e.pref), ['東京都', '東京都', '大阪府', '東京都', '愛知県']);
  assert.equal(list[0].venue, '渋谷CYCLONE');
  assert.equal(list[3].venue, 'Spotify O-WEST');
  assert.equal(list[3].title, 'ワンマンライブ');
  assert.equal(list[2].venue, '大阪 心斎橋VARON');
});

test('a list of days, each with its own lines under it', () => {
  const list = extractEvents(`今週末のライブ！

11/30(月)
『月曜から対バン』
会場: 池袋EDGE
OPEN 18:00 START 18:30

12/3(木)
『木曜定期公演』
会場: 秋葉原カルチャーズ劇場
開場 19:00 / 開演 19:30`, POSTED);
  assert.equal(list.length, 2);
  assert.deepEqual([list[0].title, list[0].venue, list[0].open, list[0].start], ['月曜から対バン', '池袋EDGE', '18:00', '18:30']);
  assert.deepEqual([list[1].title, list[1].venue, list[1].open, list[1].start], ['木曜定期公演', '秋葉原カルチャーズ劇場', '19:00', '19:30']);
});

test('a birthday show with the year written', () => {
  const e = one(`🎂生誕祭のお知らせ🎂
2026年12月13日(日)
さくら生誕祭 〜Happy Birthday〜
会場：渋谷Milkyway
開場 18:00／開演 18:30`);
  assert.equal(e.date, '2026-12-13');
  assert.equal(e.title, 'さくら生誕祭 〜Happy Birthday〜');
  assert.equal(e.venue, '渋谷Milkyway');
  assert.equal(e.kind, '生誕祭');
  assert.equal(e.open, '18:00');
  assert.equal(e.start, '18:30');
});

test('the day tickets go on sale is not the event', () => {
  const e = one(`【チケット情報】
12/1(火)20:00〜 発売開始
12/20(日) ワンマンライブ「はじまりの日」
@ 下北沢シャングリラ
OPEN 17:00 / START 18:00`);
  assert.equal(e.date, '2026-12-20');
  assert.equal(e.title, 'はじまりの日');
  assert.equal(e.venue, '下北沢シャングリラ');
  assert.equal(e.kind, 'ワンマンライブ');
});

test('a day in January posted in December is next year', () => {
  const e = one('1/5(火) 新年ライブ at Zepp Shinjuku\nOPEN 17:00 START 18:00', '2026-12-28T10:00:00Z');
  assert.equal(e.date, '2027-01-05');
  assert.equal(e.venue, 'Zepp Shinjuku');
});

test('thanks for a day that is over give nothing; the next day named still counts', () => {
  assert.deepEqual(extractEvents('11/27(金) 渋谷CYCLONE ありがとうございました！\n最高の夜でした✨', POSTED), []);
  assert.deepEqual(extractEvents('本日はありがとうございました！\n新宿BLAZE、楽しかった〜', POSTED), []);
  assert.deepEqual(extractEvents('11/3 文化の日ライブの写真です', POSTED), []);
  const e = one('11/29 渋谷CYCLONE ありがとうございました！\n次は12/5(土) 新宿ReNYでライブです！');
  assert.equal(e.date, '2026-12-05');
  assert.equal(e.venue, '新宿ReNY');
});

test('posts that are not announcements give nothing', () => {
  for (const t of [
    'おはよう☀️ 今日もがんばろうね',
    '今日のお昼は18:00から食べました笑',
    '明日は雨みたい。傘わすれずにね☔',
    '新曲のMV、12/1(火) 20:00 公開です！お楽しみに',
    'チェキ帳 1/2 サイズが出ました',
  ]) assert.deepEqual(extractEvents(t, POSTED), [], t);
  /* (「明日 21:00〜 配信するよ〜」 gave nothing until 2026-12-03: it is a plan told in passing now, below) */
});

test('tomorrow, with a time and a place', () => {
  const e = one('明日は対バンライブ！\n池袋EDGE\n出番 19:10〜19:35\n予約はリプで🙏');
  assert.equal(e.date, '2026-11-30');
  assert.equal(e.turn, '19:10');
  assert.equal(e.venue, '池袋EDGE');
  assert.equal(e.kind, '対バン');
});

test('two days written together', () => {
  const list = extractEvents('12/5(土)・6(日) 2DAYS\n『ふゆフェス』\n会場: 豊洲PIT\nOPEN 12:00', POSTED);
  assert.deepEqual(list.map(e => e.date), ['2026-12-05', '2026-12-06']);
  assert.equal(list[0].venue, '豊洲PIT');
  assert.equal(list[1].title, 'ふゆフェス');
});

test('full-width letters, 時 and 半, a weekday in English', () => {
  const e = one('１２／１９（土）定期公演\n場所：大阪 梅田Zeela\n開場18時半 開演19時');
  assert.deepEqual([e.date, e.open, e.start, e.pref, e.kind], ['2026-12-19', '18:30', '19:00', '大阪府', '定期公演']);
  const f = one('12.26 (sat) ONE MAN LIVE\nat Zepp Nagoya\nopen 16:00 / start 17:00');
  assert.deepEqual([f.date, f.venue, f.pref, f.open, f.start], ['2026-12-26', 'Zepp Nagoya', '愛知県', '16:00', '17:00']);
});

test('a free show, and a title that is only the kind when none is written', () => {
  const e = one('12/6(日) 入場無料！\nイオンモールでリリイベやります\n13:00〜 / 15:00〜');
  assert.equal(e.price, '入場無料');
  assert.equal(e.kind, 'リリースイベント');
  assert.equal(e.start, '13:00');
  const f = one('12/8(火)\nOPEN 18:30 START 19:00\n新宿LOFT');
  assert.equal(f.title, 'イベント');
  assert.equal(f.auto, true);
  assert.equal(f.venue, '新宿LOFT');
});

test('an account in plain letters after @ is not a place', () => {
  const e = one('12/9(水) 対バン\nw/ @sample_group @another_idol\nOPEN 18:00');
  assert.equal(e.venue, '');
});

test('a list keeps each day to itself', () => {
  const list = extractEvents(`🗓スケジュール
12/1(火) 心斎橋VARON
12/5(土) 名古屋 今池GROW
12/12(土) ワンマンライブ@Spotify O-WEST
12/20(日) 札幌 SPiCE
ご予約お待ちしてます！`, POSTED);
  assert.deepEqual(list.map(e => [e.title, e.auto, e.venue, e.pref]), [
    ['イベント', true, '心斎橋VARON', '大阪府'],
    ['イベント', true, '名古屋 今池GROW', '愛知県'],
    ['ワンマンライブ', false, 'Spotify O-WEST', '東京都'],
    ['イベント', true, '札幌 SPiCE', '北海道'],
  ]);
});

test('"after the show" is not looking back', () => {
  const e = one('＼本日／\n「テストアイドルまつり」\n会場：新宿BLAZE\n出番 14:00〜14:25\nOPEN 11:30\n物販は終演後！');
  assert.deepEqual([e.date, e.title, e.venue, e.turn, e.open], ['2026-11-29', 'テストアイドルまつり', '新宿BLAZE', '14:00', '11:30']);
});

test('real ways of writing: deadlines, sales, broadcasts are not the event', () => {
  /* the day to apply by is not the day of the tour */
  assert.deepEqual(extractEvents('🎀【本日まで】 #サンプル 5周年ツアー プレイガイド最速先行受付🎀\n\n『SAMPLE 5th ANNIVERSARY TOUR』\n\n▼プレイガイド最速先行🎫\n受付期間：～11/29(日)23:59', POSTED), []);
  /* a sale that starts today */
  assert.deepEqual(extractEvents('／\n 16th Single SAMPLE LIVE!!\n＼\n\n本日11月29日(日)12:00より\n一般発売がスタート*!(^^)!*\n\nご応募をお待ちしております🌸', POSTED), []);
  /* a radio programme */
  assert.deepEqual(extractEvents('📻✨#サンプルメディア情報✨📻\n\n@sample_radio にて❤️\n「さんぷるのねえ、聞いて？」をお届けします📻\n\n📅11/29(日) 19:30-20:00', POSTED), []);
  assert.deepEqual(extractEvents('ラジオ「青いサンプル室」に出演決定！\n📻11月29日9:30〜放送！', POSTED), []);
  /* a notice in front of the event: the name is the event\'s own line */
  const e = one('🎫💛＼お申し込みは本日まで！／12/17（木）さんぷる生誕祭2026 プレリザーブ受付中💛🎫\n\nプレリザーブ受付は本日23:59までです！\nお忘れなく！✔️\n\n楽しみにしていてください🐈‍⬛🎸\n\n📅12/17（木）\nSAMPLE GROUP さんぷる 生誕祭 2026\n📍SGCホール有明    \n開場　17:30／開演　19:00\n\n⏰受付期間：～11/29(日) 23:59');
  assert.deepEqual([e.date, e.title, e.venue, e.pref, e.open, e.start], ['2026-12-17', 'SAMPLE GROUP さんぷる 生誕祭 2026', 'SGCホール有明', '東京都', '17:30', '19:00']);
  /* a tag in brackets is not the name; the day that is streamed, not the day to pay by */
  const f = one('＼＼【本日まで】🧡さんぷる 生誕オンライン特典会🧡／／\n\n📅 配信日時 \n2026年12月2日（水）18:30〜予定🎂\n\n⚠️ 入金期限 \n本日2026年11月29日（日）23:59まで');
  assert.deepEqual([f.date, f.start, f.title], ['2026-12-02', '18:30', 'さんぷる 生誕オンライン特典会']);
  /* a long hall name with its reading in brackets */
  const g = one('【本日まで】\n🏝️ #SAMPLEEXPO HAWAII2027\nファンクラブツアー3次募集🏝️\n\n2027年3月8日(月) \n「SAMPLEEXPO HAWAII 2027」\n📍TOM MOFFATT WAIKIKI SHELL(トム・モファット・ワイキキ・シェル)\n\n🗓️お申し込み期間:〜11/29(日)23:59まで');
  assert.deepEqual([g.date, g.title, g.venue], ['2027-03-08', 'SAMPLEEXPO HAWAII 2027', 'TOM MOFFATT WAIKIKI SHELL']);
});

test('real ways of writing: the act\'s time on a bill, words quoted in a sentence, the time of a sale', () => {
  const e = one('【 #サンプル遠征 11/29 2日目  】\n\n本日のLIVEでは📱\n「SE〜1曲目」まで、スマートフォンで動画撮影が可能です\n\n▷ 対バンライブ\n「SAMPLE IDOL FESTIVAL 2026 AUTUMN」\n📍 MOONDOG\n\n🎤 LIVE：11:05〜11:25\n📸 特典会：11:40〜13:30\n\n▷ オフ会\n15:00-受付開始');
  assert.deepEqual([e.date, e.title, e.venue, e.turn, e.start], ['2026-11-29', 'SAMPLE IDOL FESTIVAL 2026 AUTUMN', 'MOONDOG', '11:05', '']);
  const f = one('【LIVE情報🎙️】\n\n1月10日(日)\n\n 『SAMPLE GIRLS GIRLS』\n\n会場：ステラボール\n\n本日11/26 20:00より抽選申込開始🎟', '2026-11-26T12:00:00Z');
  assert.deepEqual([f.date, f.title, f.venue, f.pref, f.start], ['2027-01-10', 'SAMPLE GIRLS GIRLS', 'ステラボール', '東京都', '']);
});

test('any kind of event: a singer\'s tour, each line led by its city', () => {
  const list = extractEvents(`＜SAMPLE LIVE TOUR 2027 "blue"＞
【大阪】1/16(土) Zepp Namba
【愛知】1/23(土) Zepp Nagoya
【東京】2/6(土)・7(日) 東京国際フォーラム ホールA
【福岡】2/20(土) 福岡サンパレス
チケット一般発売中！`, POSTED);
  assert.deepEqual(list.map(e => [e.date, e.venue, e.pref]), [
    ['2027-01-16', 'Zepp Namba', '大阪府'], ['2027-01-23', 'Zepp Nagoya', '愛知県'],
    ['2027-02-06', '東京国際フォーラム ホールA', '東京都'], ['2027-02-07', '東京国際フォーラム ホールA', '東京都'], ['2027-02-20', '福岡サンパレス', '福岡県'],
  ]);
});

test('any kind of event: halls under their own headings, and a hall the show is named after', () => {
  const list = extractEvents(`■東京公演
2027年1月9日(土) NHKホール
開場17:00 / 開演18:00
■大阪公演
2027年1月16日(土) フェスティバルホール
開場17:00 / 開演18:00`, POSTED);
  assert.deepEqual(list.map(e => [e.date, e.title, e.venue, e.pref, e.start]), [['2027-01-09', '東京公演', 'NHKホール', '東京都', '18:00'], ['2027-01-16', '大阪公演', 'フェスティバルホール', '大阪府', '18:00']]);
  const e = one('1月23日(土)東京国際フォーラム公演\n「Sample Premium Concert 2026 "Stray Cat" - hiss -」\n最速先行受付(年額会員対象)は、本日23:59までとなります。');
  assert.deepEqual([e.date, e.title, e.venue, e.pref, e.kind], ['2027-01-23', 'Sample Premium Concert 2026 "Stray Cat" - hiss', '東京国際フォーラム', '東京都', 'コンサート']);
  /* a festival: the act's own day and time, not the days the festival runs */
  const f = one('LIVE｜「COUNTDOWN SAMPLE 26/27」\n\nさんぷるは、12月31日(木)20:05〜\nEARTH STAGEに出演いたします。\n\n開催日程：2026年12月26日(土)・27日(日)/29日(火)・30日(水)・31日(木)\n会場：幕張メッセ国際展示場1～11ホール・イベントホール');
  assert.deepEqual([f.date, f.start, f.title, f.pref], ['2026-12-31', '20:05', 'COUNTDOWN SAMPLE 26/27', '千葉県']);
});

test('any kind of event: a play\'s run, an exhibition, a talk, a signing, a comedian\'s show', () => {
  const play = one('舞台「さんぷるの森」\n2026年12月5日(土)〜12月14日(月)\n会場：新国立劇場 小劇場\nチケット好評発売中！');
  assert.deepEqual([play.date, play.until, play.title, play.venue, play.pref, play.kind], ['2026-12-05', '2026-12-14', 'さんぷるの森', '新国立劇場 小劇場', '東京都', '舞台']);
  /* a run that has begun is still on */
  const on = one('個展「ひかりの標本」開催中です！\n11/20(金)〜12/6(日) 11:00〜19:00\n場所：渋谷サンプルギャラリー\n入場無料');
  assert.deepEqual([on.date, on.until, on.kind, on.price], ['2026-11-20', '2026-12-06', '展示', '入場無料']);
  /* one that is over is not */
  assert.deepEqual(extractEvents('個展「ひかりの標本」\n11/1(日)〜11/15(日)\n場所：渋谷サンプルギャラリー', POSTED), []);
  const talk = one('新刊発売記念トークショー＆サイン会を開催します！\n12月12日(土) 14:00〜\n会場：紀伊國屋書店 新宿本店 9階イベントスペース\n※要整理券');
  assert.deepEqual([talk.date, talk.start, talk.venue, talk.pref, talk.kind], ['2026-12-12', '14:00', '紀伊國屋書店 新宿本店 9階イベントスペース', '東京都', 'トークイベント']);
  const owarai = one('単独ライブ「さんぷる寄席」\n12/19(土) ルミネtheよしもと\n開場18:30 開演19:00\n前売3,000円');
  assert.deepEqual([owarai.date, owarai.title, owarai.venue, owarai.pref, owarai.kind, owarai.price], ['2026-12-19', 'さんぷる寄席', 'ルミネtheよしもと', '東京都', 'お笑いライブ', '前売 ¥3,000']);
  const greet = one('映画『さんぷるの夏』公開記念舞台挨拶\n12/6(日) 12:30の回上映後\n会場: TOHOシネマズ日比谷\n登壇者(予定): さんぷる太郎');
  assert.deepEqual([greet.date, greet.title, greet.venue, greet.pref, greet.kind], ['2026-12-06', 'さんぷるの夏', 'TOHOシネマズ日比谷', '東京都', '上映・舞台挨拶']);
});

test('any kind of event: what is not one', () => {
  for (const t of [
    /* a television programme */
    '今夜21時〜 サンプルテレビ「うたの時間」に出演します！ぜひご覧ください📺',
    /* the days to apply, under a heading that says so */
    '本日12:00より、追加公演「Sample Concert」の最速先行受付を開始いたしました。\n\n【最速先行/Fastest Lottery Advance】\n11月14日(土)12:00〜11月23日(月祝)23:59\n\n※年会費コースのみお申し込みいただけます。',
    /* a deadline today, with "at" inside the title */
    'Sample Live at anywhere 2026 “Stray Cat”- purr -内で紹介させていただくお便り受付は、本日23:59までとなります。',
    /* a record coming out */
    'New Single「あおいろ」12/9(水)発売！\n予約受付中です',
    /* goods by mail */
    'ツアーグッズの通販は12/1(火)18:00〜12/15(火)23:59です',
  ]) assert.deepEqual(extractEvents(t, POSTED), [], t);
  /* 発売中 is how things stand, not a day of sale: the show still counts */
  const e = one('12/20(日) Zepp Haneda チケット発売中！\nOPEN 17:00 / START 18:00');
  assert.deepEqual([e.date, e.venue, e.open], ['2026-12-20', 'Zepp Haneda', '17:00']);
  /* a heading with its day in it; "会場MAP" is not the hall; これにて is not a place */
  const y = one('【#SAMPLE超惑星 11/29(日)福岡DAY2】\n超惑星 福岡公演DAY2!\n会場MAPと場外ブースのご案内です🪐');
  assert.deepEqual([y.date, y.title, y.venue, y.pref], ['2026-11-29', 'SAMPLE超惑星 福岡DAY2', '', '福岡県']);
  const a = one('改めて\n2027/01/23(土) - hiss - 追加公演\n最初の一歩 これにて完結です。');
  assert.deepEqual([a.date, a.venue], ['2027-01-23', '']);
});

test('any kind of event: a play on tour, a jazz club\'s way of writing, a shop\'s bulletin', () => {
  const list = extractEvents(`🎄#さんぷるミュージカル 🎄
稽古場より歌唱動画をお届け！

ミュージカル『ジョン＆サンプル』
🎟️チケット好評発売中🎟️

✨日程・会場✨
東京=12/4(金)～20(日) よみうり大手町ホール
大阪=12/24(木)～27(日) 梅田芸術劇場シアター・ドラマシティ
愛知=1/9(土)・10(日) 穂の国とよはし芸術劇場PLAT 主ホール
※公演回毎に出演者が異なります。`, POSTED);
  assert.deepEqual(list.map(e => [e.date, e.until, e.title, e.venue, e.pref, e.kind]), [
    ['2026-12-04', '2026-12-20', 'ジョン&サンプル', 'よみうり大手町ホール', '東京都', '舞台'],
    ['2026-12-24', '2026-12-27', 'ジョン&サンプル', '梅田芸術劇場シアター・ドラマシティ', '大阪府', '舞台'],
    ['2027-01-09', '', 'ジョン&サンプル', '穂の国とよはし芸術劇場PLAT 主ホール', '愛知県', '舞台'],
    ['2027-01-10', '', 'ジョン&サンプル', '穂の国とよはし芸術劇場PLAT 主ホール', '愛知県', '舞台'],
  ]);
  /* the heading in brackets is not the name; the line above the day is */
  const jazz = extractEvents('【Starting tonight】\nさんぷる恒例のステージがついに今夜開幕！\n\nSAMPLE AND THE BOOM BAPS\n"King of Stage at Sample Note Tokyo 2026"\n2026 11.29 sun., 11.30 mon.', POSTED);
  assert.deepEqual(jazz.map(e => [e.date, e.title]), [['2026-11-29', '"King of Stage at Sample Note Tokyo 2026"'], ['2026-11-30', '"King of Stage at Sample Note Tokyo 2026"']]);
  const club = one('【当日のチケット販売について】\n本日の公演につきまして、当日もチケットを販売しております。\n\n11/29(日) \nさんぷる和美\nアルバム発売記念ワンマンライブ\nat Billboard Live TOKYO\n\n[1st]開場15:00 / 開演16:00\n[2nd]開場18:00 / 開演19:00');
  assert.deepEqual([club.title, club.venue, club.pref, club.open, club.start], ['さんぷる和美', 'Billboard Live TOKYO', '東京都', '15:00', '16:00']);
  /* several events in several rooms: not one event */
  assert.deepEqual(extractEvents('本日11/29(日)サンプルレコード渋谷店ではイベントを開催🎊\n\n【イベント①】\nさんぷるシアター\nミニライブ＆特典会\n開演：12:00\n会場：屋上イベントスペース\n\n【イベント②】\nさんぷる愛\nミニライブ＆サイン会\n開演：17:00\n会場：8F クラシックフロア', POSTED), []);
  /* a shop\'s campaign */
  assert.deepEqual(extractEvents('【Sample Fes 2026 winter】\n\nサーキットフェスの開催を記念したコラボキャンペーンが決定！\n対象商品ご購入でポストカードが当たる抽選会を実施！\n\n＜開催期間＞\n12月1日(火)～12月7日(月)', POSTED), []);
});

test('any kind of event: a heading that is the name, a day inside a sentence, a club\'s own name', () => {
  const e = one('【SAMPLE VEGAS2027】\n\n出演日が3月20日に決定！！❤︎\n\nさんぷるの最高潮を見せます🔥\n\n🎫オフィシャル3次先行受付スタート！');
  assert.deepEqual([e.date, e.title], ['2027-03-20', 'SAMPLE VEGAS2027']);
  const b = one('【ISSAMPLE】\n来年デビュー30周年を迎えるさんぷるが毎年大好評のツアーを開催。\n今回は3都市でスペシャルなステージをお届けします✨\nチケットは公式HPにて発売中です！\n\n■12/8(火)-9(水) ビルボードライブ東京\nISSAMPLE\nPremium Live at Billboard Live 2026\n[1st]開演17:30 [2nd]開演20:30\n\n@sample_staff\n#billboardlivetokyo');
  assert.deepEqual([b.date, b.until, b.title, b.venue, b.pref, b.start], ['2026-12-08', '2026-12-09', 'ISSAMPLE', 'ビルボードライブ東京', '東京都', '17:30']);
});

test('any kind of event: a line of praise and a work somebody is known for are not the name', () => {
  const e = one('【Today\'s Artist】さんぷる和美\n\nスタジオサンプル映画『かぐやの物語』主題歌でも知られる彼女が、極上のひとときを描き出します。\n新年の始まりを華やかに彩る色彩豊かなアンサンブルと躍動感あふれるグルーヴが交差するステージをご堪能あれ\n\n1/5(火) ビルボードライブ東京\n[1st]開場17:00 開演18:00');
  assert.deepEqual([e.date, e.venue, e.open, e.title], ['2027-01-05', 'ビルボードライブ東京', '17:00', 'さんぷる和美']);
});

test('the name said to be the name: イベント: …', () => {
  const e = one('テスト\n日時 : 2026年11月30日 am5:00-5:05\nイベント: 朝起きて歯磨きと髭剃り\n会場 : 日本武道館');
  assert.deepEqual([e.date, e.start, e.title, e.venue, e.pref], ['2026-11-30', '05:00', '朝起きて歯磨きと髭剃り', '日本武道館', '東京都']);
  const f = one('公演名：さんぷる冬の陣\n日程：12/20(日)\n会場：なんばグランド花月\n開演 19:00');
  assert.deepEqual([f.date, f.title, f.venue, f.pref, f.start], ['2026-12-20', 'さんぷる冬の陣', 'なんばグランド花月', '大阪府', '19:00']);
});

test('places', () => {
  assert.equal(prefOf('新横浜NEW SIDE BEACH!!'), '神奈川県');
  assert.equal(prefOf('心斎橋VARON'), '大阪府');
  assert.equal(prefOf('Zepp Fukuoka'), '福岡県');
  assert.equal(prefOf('どこかのライブハウス'), '');
  assert.equal(prefOf('光栄です'), '');
  assert.equal(venueIn('会場は新宿BLAZEです'), '新宿BLAZE');
  assert.equal(venueIn('日比谷野音でワンマン'), '日比谷野音');
  assert.equal(venueIn('大阪 梅田芸術劇場シアター・ドラマシティ'), '梅田芸術劇場シアター・ドラマシティ');
  assert.equal(venueIn('よみうり大手町ホール'), 'よみうり大手町ホール');
  assert.equal(venueIn('渋谷にある大手町ホール'), '大手町ホール');
  assert.equal(venueIn('素敵なホールでした'), '');
  assert.equal(prefOf('日本ガイシホール'), '愛知県');
  assert.equal(prefOf('愛知'), '愛知県');
  assert.equal(prefOf('大阪 福島区のライブハウス'), '大阪府');
});

test('the prefecture of a place already found: the cities of Japan and places known by name', () => {
  /* the owner's own post (2026-11-30): 会場 : 箱根, and no prefecture came out */
  const [e] = extractEvents('テスト2\n日時 : 2026年12月2日 am5:00-5:30\nイベント: ジョギング\n会場 : 箱根', '2026-11-30T09:00:00Z');
  assert.deepEqual([e.date, e.start, e.title, e.venue, e.pref], ['2026-12-02', '05:00', 'ジョギング', '箱根', '神奈川県']);
  const at = (place, pref) => assert.equal(prefOfPlace(place), pref, place);
  at('箱根', '神奈川県'); at('箱根湯本', '神奈川県'); at('軽井沢プリンスホテル', '長野県'); at('北軽井沢', '群馬県');
  at('湯布院', '大分県'); at('石垣島', '沖縄県'); at('ハウステンボス', '長崎県'); at('USJ', '大阪府'); at('富士急ハイランド', '山梨県');
  at('ひたちなか', '茨城県'); at('龍ヶ崎', '茨城県'); at('龍ケ崎市', '茨城県'); at('塩釜', '宮城県'); at('四条畷', '大阪府'); at('世田谷', '東京都'); at('大田区', '東京都'); at('大田市', '島根県');
  /* what the short list of districts already knew stays */
  at('新横浜NEW SIDE BEACH!!', '神奈川県'); at('心斎橋VARON', '大阪府'); at('Zepp Fukuoka', '福岡県'); at('日本武道館', '東京都'); at('愛知', '愛知県'); at('渋谷 CLUB QUATTRO', '東京都');
  /* the place written first counts; of two that begin together, the longer */
  at('北広島', '北海道'); at('東広島市', '広島県'); at('金沢八景', '神奈川県'); at('金沢21世紀美術館', '石川県'); at('浜松町', '東京都'); at('浜松窓枠', '静岡県');
  at('長岡京', '京都府'); at('長岡', '新潟県'); at('大和郡山', '奈良県'); at('東京ディズニーランド', '千葉県'); at('草津温泉', '群馬県'); at('草津市', '滋賀県'); at('飛騨高山', '岐阜県');
  /* an empty answer is better than a wrong one: a family name or a common word is a city only with 市; a
     name that is a city in two prefectures is not known; a city of one letter is not found inside a word */
  at('小林', ''); at('小林市', '宮崎県'); at('国立劇場', ''); at('国立市', '東京都'); at('高山', ''); at('日向', ''); at('中間', ''); at('東海', '');
  at('府中', ''); at('府中市', ''); at('伊達', ''); assert.deepEqual(TOWNS_TWICE, ['伊達', '伊達市', '府中', '府中市']);
  at('光市', '山口県'); at('観光市場', ''); at('津市', '三重県'); at('日光', '栃木県'); at('自宅', ''); at('どこかのライブハウス', '');
  /* the list itself: every prefecture, the 792 cities (two written in a second spelling as well) */
  assert.deepEqual(CITIES.map(c => c[0]).sort(), [...PREFS].sort()); assert.deepEqual(SPOTS.map(c => c[0]).sort(), [...PREFS].sort());
  assert.equal(CITIES.reduce((n, c) => n + c[1].split(' ').length, 0), 792 + 2);
  /* what decides whether words are a place at all is not widened: only the districts do that */
  assert.equal(prefOf('箱根'), '');
});

test('days strung with a dot, a place behind an at-sign and what follows it, as real posts write them', () => {
  /* 12/5.12/6は…, 12/5.12は…: two days; the place stands behind an at-sign that follows a bracket, and
     ends where the sentence goes on. */
  let e = extractEvents('12/5.12/6は『サンプルクリスマス 2026』@ サンプルホール に出演するで🐙\n\nクリスマス両日出演💝', POSTED);
  assert.deepEqual(e.map(x => [x.date, x.title, x.venue]), [['2026-12-05', 'サンプルクリスマス 2026', 'サンプルホール'], ['2026-12-06', 'サンプルクリスマス 2026', 'サンプルホール']]);
  /* As many places as days on the line: each day has its own, in their order. */
  e = extractEvents('12/5.12は『サンプルリーグ 入れ替え戦』vol.2 @ SAMPLE BASE / vol.3 @ Zepp Shinjuku に出演するで🔥', POSTED);
  assert.deepEqual(e.map(x => [x.date, x.title, x.venue, x.pref]), [['2026-12-05', 'サンプルリーグ 入れ替え戦', 'SAMPLE BASE', ''], ['2026-12-12', 'サンプルリーグ 入れ替え戦', 'Zepp Shinjuku', '東京都']]);
  assert.equal(one('12/13は『サンプルフェス in OSAKA』 @なんばHatch に出演するで🐙 大阪ヒロフェス‼️').venue, 'なんばHatch');
  assert.equal(one('12/20 は「サンプルグレース Vol.9」@ BananaHall に出演するで🐙 大阪3man🎶お楽しみに💖').venue, 'BananaHall');
  assert.equal(one('12/5『サンプル舞闘会』 @ Zepp Osaka Bayside では、OPEN中、終演後にグッズ販売を行います').venue, 'Zepp Osaka Bayside');
  assert.equal(one('12/5は『サンプル単独公演』@ BIGCAT を開催するで🐙').venue, 'BIGCAT');
  /* A day written with its weekday, or a number that is no later day, is not strung on: as before. */
  assert.deepEqual(extractEvents('12/5(土).6(日) サンプルフェス\n@ 新宿BLAZE', POSTED).map(x => x.date), ['2026-12-05']);
  assert.deepEqual(extractEvents('12/5.3は ライブ @ 新宿BLAZE', POSTED).map(x => x.date), ['2026-12-05']);
  /* In a list of days, a name in quotes behind the day is the event's name, not its place; the city it
     ends with still says the prefecture. */
  e = extractEvents('12/11『サンプルリーグ入れ替え戦vol.2名古屋🍤』\n12/17『サンプルリーグ vol.3東京🗼』\nに出演します🔥🔥', POSTED);
  assert.deepEqual(e.map(x => [x.date, x.title, x.venue, x.pref]), [['2026-12-11', 'サンプルリーグ入れ替え戦vol.2名古屋', '', '愛知県'], ['2026-12-17', 'サンプルリーグ vol.3東京', '', '東京都']]);
});

test('a notice about an event announced before: what it says has changed, a day put off, an event called off', () => {
  const none = { days: [], to: '', open: '', start: '', turn: '', venue: '' };
  assert.equal(noticeIn('12/5(土) 『サンプルフェス』に出演します！', POSTED), null);
  assert.equal(noticeIn('12/5(土) サンプルフェス\n雨天の場合は中止となる場合があります', POSTED), null);
  assert.deepEqual(noticeIn('⚠️お詫びと訂正⚠️\nフライヤーの日付に誤りがありました。\n正しくは12/6開催となります。', POSTED), { ...none, kind: 'change', days: ['2026-12-06'], to: '2026-12-06' });
  assert.deepEqual(noticeIn('【開演時間変更のお知らせ】\n12/5(土)の公演は、開場17:30／開演18:30 に変更となりました。', POSTED), { ...none, kind: 'change', days: ['2026-12-05'], open: '17:30', start: '18:30' });
  /* A timetable that changed: the act's own time, with its sign; the other times have no word and are not taken. */
  assert.deepEqual(noticeIn('【お知らせ】\nタイムテーブルが変更となりました。\n🎤13:55〜14:15\n📸14:30〜15:45', POSTED), { ...none, kind: 'change', turn: '13:55' });
  assert.deepEqual(noticeIn('12/5(土)の公演は、12/20(日)に延期となりました。', POSTED), { ...none, kind: 'postpone', days: ['2026-12-05', '2026-12-20'], to: '2026-12-20' });
  assert.deepEqual(noticeIn('【公演延期のお知らせ】\n振替公演：12/20(日)', POSTED), { ...none, kind: 'postpone', days: ['2026-12-20'], to: '2026-12-20' });
  assert.deepEqual(noticeIn('【公演中止のお知らせ】\n12/5(土)『サンプルフェス』は中止となりました。', POSTED), { ...none, kind: 'cancel', days: ['2026-12-05'] });
  assert.deepEqual(noticeIn('会場が新宿BLAZEに変更となりました', POSTED), { ...none, kind: 'change', venue: '新宿BLAZE' });
  /* A day on a line about tickets is not the event's. */
  assert.deepEqual(noticeIn('チケット発売日が12/1に変更となりました', POSTED), { ...none, kind: 'change' });
});

test('a notice changes the event it is about: the one its post quotes, or the one on the day it names', () => {
  const NOW = Date.parse(POSTED);
  const post = (id, at, text, more = {}) => ({ id, h: 'sample_idol', name: 'さんぷる', at, text, urls: [], sensitive: false, pics: [], ...more });
  const first = post('100', '2026-11-20T03:00:00.000Z', '12/5(土) 『サンプルフェス』に出演します！\n@ 新宿BLAZE\nOPEN 17:00 / START 18:00');
  const list = posts => amended(announcements(posts, 'sample_idol', NOW), posts);
  const events = (posts, edits = {}) => mergeAll([list(posts)], '2026-11-29', edits);
  const row = e => [e.date, e.open, e.start, e.venue, e.changed || ''];
  /* It quotes the announcement: the times it gives with their words are the event's; the event is marked,
     and the notice's words stand under the announcement's in the memo. */
  const later = post('101', '2026-11-25T03:00:00.000Z', '【開演時間変更のお知らせ】\n開場 17:30 / 開演 18:30 に変更となりました。', { re: '100' });
  let e = events([first, later]);
  assert.deepEqual([e.length, row(e[0]), e[0].title, e[0].acts[0].keys], [1, ['2026-12-05', '17:30', '18:30', '新宿BLAZE', 'change'], 'サンプルフェス', ['100:2026-12-05']]);
  assert.match(memoOf(e[0]), /OPEN 17:00 \/ START 18:00\n\n【変更のお知らせ】\n【開演時間変更のお知らせ】\n開場 17:30 \/ 開演 18:30 に変更となりました。$/);
  assert.deepEqual(noticesOf([first, later]), [{ id: '101', at: '2026-11-25T03:00:00.000Z', text: later.text, urls: [], re: '100' }]);
  /* Applied again, nothing more changes; the notices kept do the same as the posts. */
  assert.deepEqual(amended(list([first, later]), [first, later]), list([first, later]));
  assert.deepEqual(amended(announcements([first], 'sample_idol', NOW), noticesOf([first, later])), list([first, later]));
  /* What it changed has the last word, whoever's announcement of the event was put down first; a time
     corrected by hand afterwards is the reader's. */
  const other = announcements([post('900', '2026-11-21T03:00:00.000Z', '12/5(土) サンプルフェス\n@ 新宿BLAZE\nSTART 18:00', { h: 'sample_actor' })], 'sample_actor', NOW);
  assert.deepEqual(row(mergeAll([other, list([first, later])], '2026-11-29')[0]), ['2026-12-05', '17:30', '18:30', '新宿BLAZE', 'change']);
  assert.equal(events([first, later], { '100:2026-12-05': { start: '19:00', at: 1 } })[0].start, '19:00');
  /* It quotes nothing, and names the day: the account's event on that day, announced before it. Its own
     words do not make a second event. */
  e = events([first, post('102', '2026-11-26T03:00:00.000Z', '12/5(土)の公演は、開演時間が変更となりました。\n開演 18:30')]);
  assert.deepEqual([e.length, row(e[0])], [1, ['2026-12-05', '17:00', '18:30', '新宿BLAZE', 'change']]);
  /* A day put off: the event moves to the new day and keeps its place and its name; what the reader
     corrected in it by hand stays with it (kept under the day as it was first read). */
  e = events([first, post('103', '2026-11-26T03:00:00.000Z', '【延期のお知らせ】\n12/20(日)に延期となりました。', { re: '100' })], { '100:2026-12-05': { venue: '渋谷WWW', at: 1 } });
  assert.deepEqual([e.length, row(e[0]), e[0].title, e[0].acts[0].keys], [1, ['2026-12-20', '17:00', '18:00', '渋谷WWW', 'postpone'], 'サンプルフェス', ['100:2026-12-05']]);
  /* An event called off is marked, not taken away. */
  e = events([first, post('104', '2026-11-26T03:00:00.000Z', '【公演中止のお知らせ】\n12/5(土)『サンプルフェス』は中止となりました。')]);
  assert.deepEqual([e.length, row(e[0])], [1, ['2026-12-05', '17:00', '18:00', '新宿BLAZE', 'cancel']]);
  /* Two days in one post, and the notice names one of them: only that day changes. */
  const two = post('200', '2026-11-20T03:00:00.000Z', '12/5.12/6は『サンプルクリスマス』@ サンプルホール に出演するで');
  e = events([two, post('201', '2026-11-26T03:00:00.000Z', '12/6(日)の開演は 19:00 に変更となりました', { re: '200' })]);
  assert.deepEqual(e.map(row), [['2026-12-05', '', '', 'サンプルホール', ''], ['2026-12-06', '', '19:00', 'サンプルホール', 'change']]);
  /* A notice that is about nothing the device knows changes nothing. */
  e = events([first, post('105', '2026-11-26T03:00:00.000Z', '12/9(水)の配信は時間が変更となりました。開始 21:00')]);
  assert.deepEqual(row(e.find(x => x.date === '2026-12-05')), ['2026-12-05', '17:00', '18:00', '新宿BLAZE', '']);
});

/* ---------- a plan told in passing (the owner asked for it, 2026-12-03) ---------- */
/* (the day of these posts: Wednesday, 2026-12-02 in Japan; `at('18:30')` is that time there) */
const at = hm => { const [h, m] = hm.split(':').map(Number); return new Date(Date.UTC(2026, 11, 2, h - 9, m)).toISOString(); };
const plans = (text, hm) => extractEvents(text, at(hm)).map(e => [e.date.slice(5), e.start, e.title, e.plan ? (e.guess ? 'guess' : 'plan') : 'event']);

test('a plan told in passing: a time and what is planned, with no day written', () => {
  /* The owner's own posts: a time and a word; the time in letters; and the remark that the post is a test. */
  assert.deepEqual(plans('23:59 夜食（テスト）', '23:56'), [['12-02', '23:59', '夜食', 'plan']]);
  assert.deepEqual(plans('0時30分にラーメン（テスト8）', '00:00'), [['12-02', '00:30', 'ラーメン', 'plan']]);
  /* A time that was over more than an hour before the post is the day after's. */
  assert.deepEqual(plans('0時30分にラーメン', '23:50'), [['12-03', '00:30', 'ラーメン', 'plan']]);
  assert.deepEqual(plans('7時に起きる', '23:10'), [['12-03', '07:00', '起きる', 'plan']]);
  assert.deepEqual(plans('12:00 ランチ', '12:40'), [['12-02', '12:00', 'ランチ', 'plan']]);
  /* 7時, 9時 written after noon: 19時, 21時, while that is still to come; later, the next morning. */
  assert.deepEqual(plans('9時から配信するよ〜', '18:30'), [['12-02', '21:00', '配信する', 'plan']]);
  assert.deepEqual(plans('3時に歯医者', '10:00'), [['12-02', '15:00', '歯医者', 'plan']]);
  assert.deepEqual(plans('8時に集合', '21:30'), [['12-03', '08:00', '集合', 'plan']]);
  /* The part of the day, and 午後 / pm, say which. */
  assert.deepEqual(plans('夜8時に集合', '10:00'), [['12-02', '20:00', '集合', 'plan']]);
  assert.deepEqual(plans('午後7時に散歩', '09:00'), [['12-02', '19:00', '散歩', 'plan']]);
  assert.deepEqual(plans('7pm ジム', '09:00'), [['12-02', '19:00', 'ジム', 'plan']]);
  /* What is said to the reader after it is no part of it; nor a tag's sign. */
  assert.deepEqual(plans('21時から配信します！みんな来てね', '18:30'), [['12-02', '21:00', '配信します', 'plan']]);
  assert.deepEqual(plans('21時から #スペース やります', '15:00'), [['12-02', '21:00', 'スペース やります', 'plan']]);
  /* The time on a line of its own: what stands under it. */
  assert.deepEqual(plans('23:59\n夜食', '23:50'), [['12-02', '23:59', '夜食', 'plan']]);
  /* 明日, 今日, and a day written: the day is theirs, and the time is as written. */
  assert.deepEqual(plans('明日7時にジョギング', '22:00'), [['12-03', '07:00', 'ジョギング', 'plan']]);
  assert.deepEqual(plans('明日 21:00〜 配信するよ〜', '12:00'), [['12-03', '21:00', '配信する', 'plan']]);
  assert.deepEqual(plans('12/5 10時 歯医者', '15:00'), [['12-05', '10:00', '歯医者', 'plan']]);
  /* Each sentence with a time of its own is a plan; the later ones of a post are numbered. */
  assert.deepEqual(plans('18時 美容院\n20時 ごはん', '15:00'), [['12-02', '18:00', '美容院', 'plan'], ['12-02', '20:00', 'ごはん', 'plan']]);
  assert.deepEqual(extractEvents('18時 美容院\n20時 ごはん', at('15:00')).map(e => e.n), [undefined, 1]);
  assert.deepEqual(plans('7時起床→8時出発→9時到着', '15:00'), [['12-03', '07:00', '起床→出発→到着', 'plan']]);
  assert.deepEqual(plans('明日のスケジュール\n7時 起床\n9時 出発', '22:00'), [['12-03', '07:00', '起床', 'plan'], ['12-03', '09:00', '出発', 'plan']]);
  /* An announcement is read as before, and is no plan. */
  assert.deepEqual(plans('今日は19時から渋谷でライブ', '10:00'), [['12-02', '19:00', 'ライブ', 'event']]);
  assert.equal(extractEvents('12/5(土) 『サンプルフェス』\n@ 新宿BLAZE\nSTART 18:00', at('15:00'))[0].plan, undefined);
  assert.deepEqual(announcedIn('23:59 夜食', at('23:56')), []);
});

test('a plan told in passing: no time written, and the time told from the time of the post', () => {
  /* The owner's own post (0:02 → 0:30, and 「推測」 on the row): the next half hour, a quarter of an hour on at least. */
  assert.deepEqual(plans('お腹すいた。カップ麺食べる（テスト 9）', '00:02'), [['12-02', '00:30', 'カップ麺食べる', 'guess']]);
  assert.deepEqual(plans('カップ麺食べる', '00:15'), [['12-02', '00:30', 'カップ麺食べる', 'guess']]);
  assert.deepEqual(plans('カップ麺食べる', '00:16'), [['12-02', '01:00', 'カップ麺食べる', 'guess']]);
  assert.deepEqual(plans('お風呂入って寝る〜', '23:40'), [['12-03', '00:00', 'お風呂入って寝る', 'guess']]);
  /* The ways a plan is said: plainly, politely, going and coming back, meaning to; and what is said after it. */
  assert.deepEqual(plans('レッスン行ってきます💪', '09:40'), [['12-02', '10:00', 'レッスン行ってきます', 'guess']]);
  assert.deepEqual(plans('散歩してくるー', '16:44'), [['12-02', '17:00', '散歩してくる', 'guess']]);
  assert.deepEqual(plans('カレー作るぞ', '17:10'), [['12-02', '17:30', 'カレー作る', 'guess']]);
  assert.deepEqual(plans('映画観に行く！', '11:00'), [['12-02', '11:30', '映画観に行く', 'guess']]);
  assert.deepEqual(plans('カップ麺食べよっと', '00:02'), [['12-02', '00:30', 'カップ麺食べよっと', 'guess']]);
  assert.deepEqual(plans('髪切ってくる', '14:00'), [['12-02', '14:30', '髪切ってくる', 'guess']]);
  assert.deepEqual(plans('そろそろ寝る', '01:20'), [['12-02', '02:00', '寝る', 'guess']]);
  assert.deepEqual(plans('今からちょっとだけ配信する😸', '00:23'), [['12-02', '01:00', 'ちょっとだけ配信する', 'guess']]);
  /* The part of the day the words name: not before it. */
  assert.deepEqual(plans('今夜ラーメン食べる', '10:00'), [['12-02', '19:00', 'ラーメン食べる', 'guess']]);
  assert.deepEqual(plans('朝ごはん食べる', '08:10'), [['12-02', '08:30', '朝ごはん食べる', 'guess']]);
  /* Another day: no time, but for such a word. */
  assert.deepEqual(plans('明日ラーメン食べる', '22:00'), [['12-03', '', 'ラーメン食べる', 'plan']]);
  assert.deepEqual(plans('明日の夜ラーメン食べる', '10:00'), [['12-03', '19:00', '夜ラーメン食べる', 'guess']]);
  assert.deepEqual(plans('明日は歯医者の予定', '20:00'), [['12-03', '', '歯医者', 'plan']]);
  assert.deepEqual(plans('12/5 歯医者行く', '15:00'), [['12-05', '', '歯医者行く', 'plan']]);
  /* A post that names an event tells a plan only with a word of now. */
  assert.deepEqual(plans('今からインスタライブします', '20:05'), [['12-02', '20:30', 'インスタライブします', 'guess']]);
  assert.deepEqual(plans('ライブ行ってきます！', '16:00'), [['12-02', '16:30', 'ライブ行ってきます', 'guess']]);
  assert.deepEqual(plans('ライブ行く！', '16:00'), []);
});

test('what is no plan: over, wanted, asked, said to the reader, a habit, some day, the time of the moment', () => {
  for (const t of [
    'おはよう☀️ 今日もがんばる！', 'ありがとうございます', 'よろしくお願いします', '楽しみにしてます', '眠い', '今日寒い', '思う', '食べる',
    'ラーメン食べた', 'ラーメン食べてる', 'ラーメン食べない', 'ラーメン食べたい', 'ラーメン食べる？', '何食べる？', 'みんなで食べる', '一緒に行こう', '会いに行くね',
    '毎日コーヒー飲む', '今度ラーメン食べる', '来週映画観る', '土曜 19時 飲み', '次は絶対行く', '暇なら行く', '明日早いから寝る',
    'もう3時か…', '現在22時です', 'まだ5時', '3時間寝た', 'あと1時間', '24時間テレビ', '2:1で勝った', '23時に帰宅した', '昨日は23時に寝た', '3時のおやつ美味しかった',
    '元気出る', '落ち着く', 'うまくいく', '頑張っていく', '新曲出します', '写真載せる', 'いってきます', 'リプ返します', 'ダイエットする',
    /* tickets, releases, and announcements whose day is in the picture */
    '23:59まで受付', '21時に情報解禁！', 'チケット発売は21時から！', 'こちら後30分後の21時からチケ発です🎫', '12/5 21:00 MV公開',
    'ワンマンライブ開催決定！OPEN 18:00 START 19:00', 'ライブ決定！19時から！詳細は画像を', 'ライブやります！', 'ワンマンやります', 'タイムテーブル\n12:00 グループA\n12:30 グループB', '【配信スケジュール】\n月 21:00 雑談\n火 22:00 歌枠\n水 お休み', '今週の配信\n月 21:00 雑談\n火 22:00 歌枠',
    /* looking back; a notice of a change; a day and no plan */
    '今日はありがとうございました！帰ってラーメン食べる', '予定変更！19時からラーメン', '12/5(土) 楽しみ！', '#拡散希望', 'テスト',
  ]) assert.deepEqual(extractEvents(t, at('15:00')), [], t);
  /* A post of many words tells no plan. */
  assert.deepEqual(extractEvents('今日はとても良い天気で、朝から洗濯をして掃除をして、それから少し遠くの公園まで歩いて、紅葉を見て、帰りに喫茶店に寄って本を読んで、気がついたら夕方になっていて、慌てて帰ってきて、いまは家でのんびりしているところです。21時からカレー食べる', at('15:00')), []);
});

test('plans told in passing are events of their own; a guessed time is marked until the reader writes one', () => {
  const NOW = Date.parse(at('15:10')), post = (id, hm, text, more = {}) => ({ id, h: 'sample_idol', name: 'さんぷる', at: at(hm), text, urls: [], sensitive: false, pics: [], ...more });
  const posts = [
    post('300', '09:00', '12/2(水) 『サンプルフェス』に出演します！\n@ 新宿BLAZE\nOPEN 17:00 / START 18:00'),
    post('301', '12:00', '13時にラーメン'),
    post('302', '12:02', 'お腹すいた。カップ麺食べる'),
    post('303', '12:05', '18時 美容院\n20時 ごはん'),
    post('304', '12:30', '13時にラーメン！'),
  ];
  const list = announcements(posts, 'sample_idol', NOW), events = (edits = {}, lists = [list], groups = null) => mergeAll(lists, '2026-12-02', edits, groups);
  const row = e => [e.start, e.title, e.plan ? (e.guess ? 'guess' : 'plan') : 'event', e.acts.map(a => a.keys.join('+')).join(',')];
  /* The day's concert, and each plan by itself: 「18時 美容院」 is no part of the concert that begins at 18時,
     and the two plans of 12:30 are two. The same plan told twice is one. */
  assert.deepEqual(events().map(row), [
    ['12:30', 'カップ麺食べる', 'guess', '302:2026-12-02'], ['13:00', 'ラーメン', 'plan', '301:2026-12-02+304:2026-12-02'],
    ['18:00', 'サンプルフェス', 'event', '300:2026-12-02'], ['18:00', '美容院', 'plan', '303:2026-12-02'], ['20:00', 'ごはん', 'plan', '303_1:2026-12-02'],
  ]);
  assert.equal(new Set(events().map(e => e.id)).size, 5);
  assert.equal(events().find(e => e.title === 'ラーメン').acts[0].text, '13時にラーメン！');
  /* The second plan of a post is corrected and put away by itself. */
  assert.deepEqual(events({ '303_1:2026-12-02': { hidden: true, at: 1 } }).map(e => e.title), ['カップ麺食べる', 'ラーメン', 'サンプルフェス', '美容院']);
  assert.deepEqual(row(events({ '303_1:2026-12-02': { title: '晩ごはん', at: 1 } }).find(e => e.start === '20:00')), ['20:00', '晩ごはん', 'plan', '303_1:2026-12-02']);
  /* A time written by the reader is no guess; the name corrected, the time is still one. */
  let e = events({ '302:2026-12-02': { start: '13:30', at: 1 } }).find(x => x.title === 'カップ麺食べる');
  assert.deepEqual([e.start, e.guess, e.edited], ['13:30', undefined, true]);
  e = events({ '302:2026-12-02': { title: 'カップ麺', at: 1 } }).find(x => x.title === 'カップ麺');
  assert.deepEqual([e.start, e.guess, e.edited], ['12:30', true, true]);
  /* Made one with the concert by hand, a plan is in it. */
  assert.deepEqual(events({ '303:2026-12-02': { join: '300:2026-12-02', at: 1 } }).map(x => x.title), ['カップ麺食べる', 'ラーメン', 'サンプルフェス', 'ごはん']);
  /* A group: its event at about the same time is not what a member's plan is; and a plan of the group's
     own account has no members in it. */
  const groups = groupsOf([{ h: 'sample_group' }, { h: 'sample_idol', group: 'sample_group' }]);
  const theirs = announcements([post('400', '09:00', '12/2(水) 『おひるのサンプル会』\n@ サンプルホール\nSTART 13:00'), post('401', '12:10', '機材の搬入行ってきます')], 'sample_group', NOW);
  const all = events({}, [theirs, list], groups), who = t => all.find(x => x.title === t).acts.map(a => a.h + (a.member ? '*' : ''));
  assert.deepEqual([who('おひるのサンプル会'), who('ラーメン'), who('機材の搬入行ってきます')], [['sample_group', 'sample_idol*'], ['sample_idol'], ['sample_group']]);
  /* Another account's plan of the same name is another plan. */
  const other = announcements([post('500', '12:01', '13時にラーメン', { h: 'sample_actor' })], 'sample_actor', NOW);
  assert.equal(events({}, [list, other]).filter(x => x.title === 'ラーメン').length, 2);
});

test('a plan told in passing gives way to what the picture of its post says', () => {
  const NOW = Date.parse(at('15:10'));
  const p = { id: '600', h: 'sample_idol', name: 'さんぷる', at: at('15:00'), text: '遊びに行く！', urls: [], sensitive: false, pics: [{ url: 'https://pbs.twimg.com/media/AAAAAAAA?format=jpg&name=small', alt: '' }] };
  const words = announcements([p], 'sample_idol', NOW);
  assert.deepEqual(words.map(it => [it.found.title, it.found.start, !!it.found.guess]), [['遊びに行く', '15:30', true]]);
  /* Its picture is still asked for, as the picture of any post that names no day. */
  assert.deepEqual(picturePosts([p], 'sample_idol', NOW).ask.map(x => x.id), ['600']);
  /* The picture read, and an event in it: the plan is let go. A picture that says nothing leaves it. */
  const drawn = eventsInPicture('12/20(日)\n『サンプルフェス』\n@ 新宿BLAZE\nOPEN 17:00 / START 18:00', p, 'sample_idol', NOW);
  assert.deepEqual(amended([...words, ...drawn], []).map(it => [it.found.date, it.found.title, !!it.found.image]), [['2026-12-20', '遊びに行く', true]]);
  assert.deepEqual(amended(words, []), words);
  /* The words of a picture tell no plan. */
  assert.deepEqual(eventsInPicture('カップ麺食べる\n23:59 夜食', { ...p, text: 'test' }, 'sample_idol', NOW), []);
});

test('small things', () => {
  assert.deepEqual(tagsOf('#サンプルフェス ＃アイドル #a'), ['サンプルフェス', 'アイドル']);
  assert.equal(tidy('１２／５（土）ＯＰＥＮ １８：００'), '12/5(土)OPEN 18:00');
  assert.equal(jstDay('2026-11-29T15:30:00Z'), '2026-11-30');
});
