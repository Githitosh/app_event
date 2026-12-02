/* extract.mjs: the events a post announces, read from its words.

   No network and no outside service: only the words of the post and the time it was posted.
   A post is an announcement when it names a day and, with it, a time (OPEN / START / 開場 / 開演 / 出番),
   a place, or a word for an event of any kind (ライブ, コンサート, 舞台, トークショー, サイン会, 個展 …):
   idols, singers, actors, comedians, writers alike. What is not sure is left empty; a post that only
   looks back on a day that has passed gives nothing.
   A post that announces nothing may still say what its writer is going to do (「23:59 夜食」,
   「カップ麺食べる」): one plan is read from it (below: "a plan told in passing").

     extractEvents(text, postedAt) → [{ date, until, open, start, turn, title, venue, pref, price, kind, auto }]
       date   'YYYY-MM-DD' in Japan time
       until  the last day, when the post names a period (a run of a play, an exhibition); else ''
       open / start / turn   'HH:MM' or ''   (doors, start, this act's own time)
       auto   true when the title was not written in the post and is only the kind of event
       plan   true for a plan told in passing; guess: true when its time is told from the time of the post
     announcedIn(text, postedAt)   the same without the plans: what the words of a picture are read with */
import { prefOf, prefOfPlace, venueIn } from './places.mjs';

const DAY = 86400e3;
const JST = 9 * 3600e3;
const DOW = { 日: 0, 月: 1, 火: 2, 水: 3, 木: 4, 金: 5, 土: 6, sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const WJ = '[月火水木金土日]';
const WE = '(?:mon|tue|wed|thu|fri|sat|sun)';
/* The weekday after a date: (土) [土] 【土】 (土・祝) (Sat) (SAT.) 土曜 土曜日 */
const WDAY = `(?:\\s?[(\\[【<]\\s?(${WJ}|${WE})[a-z]*\\.?(?:曜日?)?(?:\\s?[・/,]?\\s?(?:祝日?|休日?))?\\s?[)\\]】>]|\\s?(${WJ})曜日?|\\s(${WE})[a-z]*\\.?(?![a-z]))?`;
const DATE_RES = [
  { re: new RegExp(`(?<!\\d)(20\\d{2})\\s?[./年-]\\s?(\\d{1,2})\\s?[./月-]\\s?(\\d{1,2})(?!\\d)日?${WDAY}`, 'gi'), y: 1, m: 2, d: 3, w: 4 },
  { re: new RegExp(`(?<!\\d)(\\d{1,2})\\s?月\\s?(\\d{1,2})\\s?日${WDAY}`, 'gi'), m: 1, d: 2, w: 3 },
  /* 日程:12/20 is a day; in 18:00/18:30 the 00/18 is not (a digit and a colon stand before it). */
  { re: new RegExp(`(?<![\\d/.])(?<!\\d:)(\\d{1,2})/(\\d{1,2})(?![\\d/:])${WDAY}`, 'gi'), m: 1, d: 2, w: 3 },
  { re: new RegExp(`(?<![\\d./])(?<!\\d:)(\\d{1,2})\\.(\\d{1,2})(?![\\d.:/])${WDAY}`, 'gi'), m: 1, d: 2, w: 3, needW: true },
];
/* 12/5(土)・6(日): a second day of the same month. */
const CONT = new RegExp(`^\\s?([・&,、~-]|と|and)\\s?(\\d{1,2})日?\\s?[(\\[【]\\s?(${WJ}|${WE})[a-z]*\\.?(?:曜日?)?(?:\\s?[・/,]?\\s?(?:祝日?|休日?))?\\s?[)\\]】]`, 'i');
const RELATIVE = [[/明後日|あさって/, 2], [/明日|あした/, 1], [/本日|今日|今夜|今晩|このあと|この後/, 0]];

/* A day that is about tickets or goods going on sale, not the event. */
const SALE = /発売|販売|受付|受注|予約開始|予約スタート|申込|申し込み|応募|募集|エントリー|締切|締め切|〆切|期限|抽選|当落|先行|解禁|配信開始|リリース(?!イベ)|公開|まで(?:に|です|受付)?|入金|発送|お届け|通販|キャンペーン|配信期間|視聴期間|アーカイブ/;
/* 発売中, 受付中, 完売: how things stand, not a day something goes on sale. */
const STANDING = /(?:好評|絶賛)?(?:一般)?(?:発売|販売|受付|予約受付|先行受付|先行販売)中|完売(?:御礼)?|sold\s?out|チケット(?:は|の)?(?:こちら|コチラ)/gi;
const selling = t => SALE.test(String(t || '').replace(STANDING, ' '));
/* A broadcast or a magazine is not an event to go to. */
const MEDIA = /メディア情報|📻|📺|ラジオ|radiko|放送|オンエア|番組|テレビ|TVer|地上波|雑誌|掲載|表紙|誌面/i;
/* Words of a notice about an event (deadlines, sales), not its name. */
const NOTICE = /まで|受付|申し?込|応募|募集|発売|販売|予約|解禁|決定|お知らせ|情報|告知|拡散|リマインド|締切|〆切|間近|まもなく|開催中|スタート|本日|明日|今夜|このあと|この後/;
/* Looking back on a day that is over. */
const RETRO = /ありがとうございました|ありがとうございましたー|ありがとうでした|でした[!。♪✨\s]|終演(?:しました|いたしました|です)|終了しました|無事に?終|お疲れ様でした|おつかれさまでした|楽しかった|レポ|振り返/;
const SIGNAL = /ライブ|live|公演|出演|イベント|対バン|ワンマン|ツーマン|生誕|フェス|fes(?![a-z])|リリイベ|特典会|ステージ|開催|会場|開場|開演|出番|チケット|ticket|予約|定期|主催|お披露目|デビュー|卒業|周年|ツアー|tour|コンサート|concert|舞台|ミュージカル|musical|上演|千秋楽|トークショー|トークイベント|トークライブ|講演|登壇|サイン会|握手会|お渡し会|来店|上映|試写会|個展|展示(?!場)|展覧会|写真展|ファンミ|fan\s?meeting|ディナーショー|リサイタル|寄席|落語|独演会|単独ライブ|ネタライブ|ショー|show(?![a-z])|festival|フェスティバル|ポップアップ|pop\s?up|試合|キックオフ|kick\s?off/i;
const KINDS = [
  ['ワンマンライブ', /ワンマン|単独公演|one\s?man/i],
  ['生誕祭', /生誕/],
  ['定期公演', /定期公演|定期ライブ/],
  ['リリースイベント', /リリイベ|リリースイベント|インストア/],
  ['上映・舞台挨拶', /舞台挨拶|上映会|試写会|上映/],
  ['舞台', /舞台|ミュージカル|musical|上演|千秋楽/i],
  ['トークイベント', /トークショー|トークイベント|トークライブ|講演|登壇|talk\s?(?:show|event|live)/i],
  ['サイン会', /サイン会|握手会|お渡し会|来店イベント/],
  ['展示', /個展|展示(?!場)|展覧会|写真展|原画展/],
  ['ファンミーティング', /ファンミ|fan\s?meeting|ファンクラブイベント|fcイベント/i],
  ['お笑いライブ', /寄席|落語|独演会|漫才|お笑い|単独ライブ|ネタライブ/],
  ['フェス', /フェス|fes(?:tival)?(?![a-z])|サーキット/i],
  ['対バン', /対バン|ツーマン|スリーマン|[2-4２-４]マン/],
  ['主催ライブ', /主催/],
  ['ツアー', /ツアー|tour(?![a-z])/i],
  ['コンサート', /コンサート|concert|リサイタル|ディナーショー/i],
  ['試合', /試合|キックオフ|kick\s?off/i],
  ['ライブ', /ライブ|live|公演/i],
  ['イベント', /イベント|event/i],
];
/* Words in brackets or on a line of their own that are a heading, not the event's name. */
const GENERIC = /^(?:(?:\d{1,2}月の?)?(?:出演|ライブ|イベント|live|event)?(?:情報|決定|解禁|告知|のお知らせ|お知らせ|スケジュール|予定|詳細|追加)*|news|schedule|information|info|拡散希望|拡散|rt希望|本日|今日|明日|明後日|今夜|今週|今週末|来週|来月|今月|リマインド|(?:本日|今日|明日|今夜)?(?:まで|締切|〆切|最終日|開催|発売|解禁)|より|から|にて|まもなく|開催中|チケット(?:情報|発売中|予約|販売中)?|ticket|sold\s?out|完売|発売中|予約受付中|受付中|詳細|タイムテーブル|タイテ|tt|time\s?table|物販|特典会|重大発表|開催決定|出演決定|追加出演|決定|日時|日程|会場|場所|時間|料金|出演者?|出番|open|start|date|place|venue|act|live|pr|注意事項|お願い|ご案内|ありがとう|test|テスト|てすと|(?:live\s?|ticket\s?|event\s?)?info(?:rmation)?|(?:starting\s)?(?:tonight|today|tomorrow)|today'?s\s?\w+|coming\s?soon|new\s?show\s?added|just\s?announced|(?:now\s?)?on\s?sale|pick\s?up|report|member|artist\s?cocktail|日程・会場|公演日程|公演情報|公演スケジュール|ツアー日程|開催概要|概要)[!\s]*$/i;

/* A line that talks to the reader is not the name of an event. */
const TALK_RE = /(?:です|ます|ました|ません|ください|下さい|してね|来てね|きてね|お願い|よろしく|お待ち|しよう|だよ|ですよ|かな|ましょう|たい|ってね|なく|ように|ね|よ|に|あれ|チェック|必見|注目|公開中|配信中)[!?。~♪w\s]*$|。\s*$|予約|リプ|DM|取り?置き|詳細|こちら|↓|▼|※|お楽しみ|ぜひ|是非|皆さ[んま]|みなさ[んま]|ありがとう|一緒に/;
const TALK = { test: s => TALK_RE.test(String(s || '').replace(/\p{Extended_Pictographic}|[\u200d\ufe0f\u{1F3FB}-\u{1F3FF}]/gu, '').trim()) };

const pad = n => String(n).padStart(2, '0');
const isoOf = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const real = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return m >= 1 && m <= 12 && d >= 1 && d <= 31 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
const msOf = iso => Date.parse(iso + 'T00:00:00Z');
const between = (a, b) => Math.round((msOf(a) - msOf(b)) / DAY);
const dowOf = iso => new Date(msOf(iso)).getUTCDay();
/* The day in Japan of a moment. */
export const jstDay = when => new Date((when instanceof Date ? when.getTime() : typeof when === 'number' ? when : Date.parse(when)) + JST).toISOString().slice(0, 10);
export const addDays = (iso, n) => new Date(msOf(iso) + n * DAY).toISOString().slice(0, 10);

/* Letters and marks made plain: full-width digits and signs become the usual ones (１２／５（土）→ 12/5(土)). */
export function tidy(raw) {
  return String(raw || '')
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\u2060\uFE0E\uFE0F]/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[〜～∼]/g, '~')
    .replace(/[‐‑‒–—―]/g, '-')
    .replace(/[\t\u00A0]/g, ' ');
}

/* The year of a date written without one: the nearest such day on or after the post (a few days back is
   read as that day, already over), within eight months. A weekday in brackets settles it. */
function resolve(y, m, d, w, base) {
  if (y) return real(y, m, d) ? isoOf(y, m, d) : '';
  const by = Number(base.slice(0, 4));
  const all = [by, by + 1, by - 1].filter(yy => real(yy, m, d)).map(yy => isoOf(yy, m, d));
  let ok = all.filter(c => between(c, base) >= -7 && between(c, base) <= 240);
  if (w != null) {
    const same = ok.filter(c => dowOf(c) === w);
    if (same.length) ok = same;
    else {
      const other = all.filter(c => dowOf(c) === w && between(c, base) > -40 && between(c, base) < 330);
      if (other.length) ok = other;
    }
  }
  return ok.sort((a, b) => Math.abs(between(a, base)) - Math.abs(between(b, base)))[0] || '';
}

/* The dates written on one line, left to right. */
function datesIn(line, base) {
  const found = [];
  for (const p of DATE_RES) {
    p.re.lastIndex = 0;
    let m;
    while ((m = p.re.exec(line))) {
      const wd = m[p.w] || m[p.w + 1] || m[p.w + 2] || '';
      if (p.needW && !wd) continue;
      found.push({ i: m.index, end: m.index + m[0].length, y: p.y ? Number(m[p.y]) : 0, m: Number(m[p.m]), d: Number(m[p.d]), w: wd ? DOW[wd.toLowerCase()] : null });
    }
  }
  found.sort((a, b) => a.i - b.i || b.end - a.end);
  const out = [];
  for (const f of found) {
    if (out.length && f.i < out[out.length - 1].end) continue;
    out.push(f);
    const more = CONT.exec(line.slice(f.end));
    if (more && Number(more[2]) > f.d) {
      const end = f.end + more[0].length;
      out.push({ i: f.end, end, y: f.y, m: f.m, d: Number(more[2]), w: DOW[more[3].toLowerCase()], joined: /[~-]/.test(more[1]) });
    }
    /* 12/24.12/25は, 12/11.17は: days strung with a dot (seen on real posts). Only behind a day written
       with a slash and no weekday; the bare second day only before what goes on about the days. */
    if (!more && /^\d{1,2}\/\d{1,2}$/.test(line.slice(f.i, f.end))) {
      const rest = line.slice(f.end), whole = /^\.(\d{1,2})\/(\d{1,2})(?![\d/:.])/.exec(rest), bare = whole ? null : /^\.(\d{1,2})(?=\s?(?:は|の|に|も|と|、|,|両日|[(\[【「『]))/.exec(rest);
      if (whole) out.push({ i: f.end, end: f.end + whole[0].length, y: f.y, m: Number(whole[1]), d: Number(whole[2]), w: null });
      else if (bare && Number(bare[1]) > f.d && Number(bare[1]) <= 31) out.push({ i: f.end, end: f.end + bare[0].length, y: f.y, m: f.m, d: Number(bare[1]), w: null });
    }
  }
  for (const f of out) f.iso = resolve(f.y, f.m, f.d, f.w, base);
  /* 12/5(土)〜12/14(月), 12/5(土)〜7(月), 12/5 12:00〜12/14 18:00: a period. Its last day is kept with its
     first, when the period is no longer than two months. */
  const days = [];
  for (const f of out) {
    const a = days[days.length - 1];
    const joined = a && f.iso && (f.joined || /^\s?(?:\d{1,2}\s?(?::|時)\s?\d{0,2}\s?分?\s?)?(?:~|-|→)\s?$/.test(line.slice(a.end, f.i)));
    if (joined && !a.until && f.iso > a.iso && between(f.iso, a.iso) <= 62) { a.until = f.iso; a.end = f.end; continue; }
    if (f.iso) days.push(f);
  }
  return days;
}
/* Is a day written here at all (whatever year it is)? And the same words without their days. */
const dayLike = (p, m) => { const mo = Number(m[p.m]), d = Number(m[p.d]); return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && !(p.needW && !(m[p.w] || m[p.w + 1] || m[p.w + 2])); };
const dated = t => DATE_RES.some(p => [...String(t || '').matchAll(p.re)].some(m => dayLike(p, m)));
const undate = t => DATE_RES.reduce((x, p) => x.replace(p.re, (...m) => (dayLike(p, m) ? ' ' : m[0])), String(t || ''));

const T = '(\\d{1,2})\\s?(?::|時)\\s?(\\d{2}|半)?\\s?分?';
const CLOCK = /\d{1,2}\s?(?::|時)\s?(?:\d{2}|半)?\s?分?\s?(?:~|-)?/g;
const clock = (h, mm) => {
  const H = Number(h), M = mm === '半' ? 30 : Number(mm || 0);
  return H <= 29 && M <= 59 ? `${pad(H)}:${pad(M)}` : '';
};
const OPEN_W = '(?:open|開場|(?<![a-z])op(?![a-z]))';
const START_W = '(?:start|開演|スタート|開始|(?<![a-z])st(?![a-z]))';
const TURN_W = '(?:出番|出演時間|出演時刻|登場時間|登場|出演(?!者|決定|情報|します|させ))';
const SEP = '\\s*(?:は|[:/|▶→>・])?\\s*';
const RE = {
  both: new RegExp(`${OPEN_W}\\s?[/・&]\\s?${START_W}${SEP}${T}\\s?[/・&~-]\\s?${T}`, 'i'),
  open: new RegExp(`${OPEN_W}${SEP}${T}`, 'i'),
  openAfter: new RegExp(`${T}\\s?(?:open|開場)`, 'i'),
  start: new RegExp(`${START_W}${SEP}${T}`, 'i'),
  startAfter: new RegExp(`${T}\\s?(?:start|開演|スタート)`, 'i'),
  turn: new RegExp(`${TURN_W}${SEP}${T}`, 'i'),
  /* 🎤 LIVE：11:05〜11:25, ライブ: 13:55-14:15: the act's own time on a bill of several. */
  stage: new RegExp(`(?:(?:(?<![a-z])live|ライブ|ステージ|(?<![a-z])stage|🎤)\\s*(?:時間)?\\s*:|🎤)\\s*${T}`, 'iu'),
  bare: new RegExp(`(?<!\\d)(?<!\\d:)${T}\\s?(?:~|-|から|より)`, 'i'),
};
/* pm 7:00, 午後7時, 7:00pm are the evening: written as 19:00 before the times are read. am and 午前 are dropped. */
const noon = text => String(text || '')
  .replace(/(?:午後|(?<![a-z])p\.?m\.?)\s?(\d{1,2})(?=\s?(?::|時))/gi, (m, h) => String(Number(h) < 12 ? Number(h) + 12 : h))
  .replace(/(?<![\d:])(\d{1,2})((?::\d{2})?)\s?p\.?m\.?(?![a-z])/gi, (m, h, mm) => (Number(h) < 12 ? Number(h) + 12 : h) + (mm || ':00'))
  .replace(/(?:午前|(?<![a-z])a\.?m\.?)\s?(?=\d{1,2}\s?(?::|時))/gi, '')
  .replace(/(?<![\d:])(\d{1,2})((?::\d{2})?)\s?a\.?m\.?(?![a-z])/gi, (m, h, mm) => h + (mm || ':00'));
/* `bare`: a time with no word beside it is taken for the start (not in a notice: there only what is said). */
function timesIn(raw, bare = true) {
  const text = noon(raw);
  const out = { open: '', start: '', turn: '' };
  let m = RE.both.exec(text);
  if (m) { out.open = clock(m[1], m[2]); out.start = clock(m[3], m[4]); }
  if (!out.open && (m = RE.open.exec(text))) out.open = clock(m[1], m[2]);
  if (!out.open && (m = RE.openAfter.exec(text))) out.open = clock(m[1], m[2]);
  if (!out.start && (m = RE.start.exec(text))) out.start = clock(m[1], m[2]);
  if (!out.start && (m = RE.startAfter.exec(text))) out.start = clock(m[1], m[2]);
  if ((m = RE.turn.exec(text)) || (m = RE.stage.exec(text))) out.turn = clock(m[1], m[2]);
  if (bare && !out.open && !out.start && !out.turn && (m = RE.bare.exec(text))) out.start = clock(m[1], m[2]);
  return out;
}

function priceIn(text) {
  if (/入場無料|観覧無料|観覧フリー|無料ライブ|無料イベント|無料公演|フリーライブ|無銭/.test(text)) return '入場無料';
  const yen = s => '¥' + Number(String(s).replace(/,/g, '')).toLocaleString('en-US');
  const adv = /(?:前売り?|予約|一般|adv(?:ance)?|チケット(?:代|料金)?|料金)\s*(?:券|チケット)?\s*[:/]?\s*[¥\\]?\s?(\d{1,2},?\d{3})\s?円?/i.exec(text);
  const door = /(?:当日|door)\s*(?:券|チケット)?\s*[:/]?\s*[¥\\]?\s?(\d{1,2},?\d{3})\s?円?/i.exec(text);
  const drink = /\+\s?\d?\s?(?:d|drink|ドリンク)/i.test(text) ? '（+1D）' : '';
  const parts = [];
  if (adv) parts.push('前売 ' + yen(adv[1]));
  if (door) parts.push('当日 ' + yen(door[1]));
  return parts.length ? parts.join(' / ') + drink : '';
}

const PICT = /\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]|\u20E3/gu;
const EDGE = /^[\s\-=_~*+|/\\<>「」『』【】()[\]{}・:;,.、。!?◤◢◣◥▼▲▽△■□◆◇●○◎★☆♪♫♡♥‼⁉#@]+|[\s\-=_*+|/\\<>「『【([{・:;,、◤◢◣◥▼▲▽△■□◆◇●○◎★☆♪♫♡♥#@]+$/g;
const PAIRS = [['「', '」'], ['『', '』'], ['【', '】'], ['(', ')'], ['[', ']']];
/* Without pictures and without the marks around it; a bracket left without its partner goes too. */
const bare = s => {
  let t = String(s || '').replace(PICT, ' ').replace(/\s+/g, ' ').replace(EDGE, '').trim();
  for (const [a, b] of PAIRS) if (t.split(a).length !== t.split(b).length) t = t.split(a).join(' ').split(b).join(' ');
  if (t.endsWith('~') && (t.split('~').length - 1) % 2) t = t.slice(0, -1);
  return t.replace(/\s+/g, ' ').trim();
};

/* A venue as written, without what follows it on the line (times, prices, a second sentence). */
function cleanVenue(s) {
  let v = String(s || '').replace(PICT, ' ');
  v = v.replace(/\s*(?:open|start|開場|開演|出番|adv|door|前売|当日|料金|チケット|(?<![a-z])op(?![a-z])|(?<![a-z])st(?![a-z]))[\s:/].*$/i, '');
  v = v.replace(/\s+(?:open|start|開場|開演|出番)\s*$/i, '');
  v = v.replace(/\s*\d{1,2}\s?(?::|時)\s?\d{0,2}.*$/, '');
  v = v.replace(/\s*(?:にて|で開催|で行われ|でお待ち|で会い|にお越し|まで|です|!|。|\/\/).*$/, '');
  /* 「@ サンプルホール に出演するで」, 「@ サンプルホール では、…」, 「@ A / vol.3 @ B」 (seen on real posts) */
  v = v.replace(/\s*(?:に出演|に登場|に参加|に出ます|を開催|では[、,\s]|でも[、,\s]).*$/, '').replace(/\s+\/(?:\s.*)?$/, '');
  v = v.replace(/\s+[#@]\S.*$/, '').replace(/\s*[(\[【][^)\]】]{0,3}$/, '');
  v = bare(v);
  if (v.length > 30) v = bare(v.replace(/\s*\([^()]*\)$/, ''));
  if (v.length < 2 || v.length > 60) return '';
  if (/^[#@]/.test(v) || /^[\d\s:~\-/]+$/.test(v) || GENERIC.test(v)) return '';
  /* 福岡DAY2, 東京 vol.3: a city and which day of a tour, not a hall. */
  if (/^\S{1,6}\s?(?:day\s?\d+|vol\.?\s?\d+|\d+日目|公演)$/i.test(v)) return '';
  return v;
}
function venueOf(lines, dateRest, listed) {
  for (const s of lines) {
    const m = /^[^\p{L}\p{N}]{0,4}(?:会\s?場|場\s?所|開催場所|開催地|venue|place)(?:\s*(?:は|[:/|▶→>・])\s*|\s+)(\S.*)$/iu.exec(s)
      || /^\s*(?:📍|🏠|🏟|🏢|🗺|🚩|⛳|🏛)\s*(\S.*)$/u.exec(s);
    const v = m && cleanVenue(m[1]);
    if (v) return v;
  }
  for (const s of [dateRest, ...lines]) {
    /* "@ 新宿BLAZE", "at Zepp Shinjuku", "＠渋谷〇〇": an at-sign with a space or a Japanese name after it
       is a place; "@name" in plain letters is an account. */
    /* "at" in the middle of a line is a place only before a Japanese name: "Live at anywhere" is a title. */
    const m = /(?:^|[\s(」』】)\]])@\s+(\S[^\n@]{1,40})/.exec(s) || /^[^\p{L}\p{N}]*at\s+(\S[^\n@]{1,40})/iu.exec(s || '')
      || /\sat\s+([^\x00-\x7F][^\n@]{1,40})/i.exec(s) || /@([^\x00-\x7F\s][^\n@]{1,40})/.exec(s);
    const v = m && cleanVenue(m[1]);
    if (v) return v;
  }
  for (const s of [dateRest, ...lines]) {
    const known = venueIn(String(s || '').replace(CLOCK, ' | '));
    const v = known && cleanVenue(known);
    if (v) return v;
  }
  for (const s of lines) {
    const m = /([^\s、。!?「」『』]{2,30})\s?(?:にて|で開催|で行われ)/.exec(s);
    /* これにて完結: a word in hiragana alone is not a hall. */
    const v = m && !/^[@#]/.test(m[1]) && /[一-龯ァ-ヶA-Za-z0-9]/.test(m[1]) && cleanVenue(m[1]);
    if (v && !dated(v)) return v;
  }
  /* 東京国際フォーラム公演: the hall the show is named after. (A city alone, 福岡公演, only says where.) */
  for (const s of [dateRest, ...lines]) {
    const m = /([^\s、。!?「」『』()【】]{2,24})公演/.exec(s || '');
    const v = m && !placeWord(m[1]) && prefOf(m[1]) && !dated(m[1]) && cleanVenue(m[1]);
    if (v) return v;
  }
  /* In a list of days, what stands after the day is the place when it names a district. */
  /* (12/11『サンプルリーグ vol.2 名古屋』: a name in quotes is the event's, whatever city it ends with) */
  if (listed && dateRest && !/^\s*[「『《]/.test(dateRest)) {
    const v = cleanVenue(dateRest);
    if (v && prefOf(v)) return v;
  }
  return '';
}

function cleanTitle(s) {
  let t = String(s || '').replace(PICT, ' ').replace(/(?:^|\s)@[A-Za-z0-9_]{2,15}(?![A-Za-z0-9_])/g, ' ').replace(/#(?=\S)/g, '').replace(/【([^】\n]{1,16})】/g, (m, x) => (GENERIC.test(x.trim()) || NOTICE.test(x) ? ' ' : ` ${x} `));
  t = t.replace(/^\s*(?:本日は?|今日は?|明日は?|今夜は?|今週末は?|次回は?)[、\s]*/, '');
  t = bare(t);
  if (t.length > 60) t = t.slice(0, 59).trimEnd() + '…';
  return t;
}
const usable = t => t.length >= 2 && !GENERIC.test(t) && /[\p{L}\p{N}]/u.test(t) && !/^[\d\s:~\-/.()月日火水木金土年]+$/.test(t);
/* Words a hall's name is made with. */
const HALLISH = /ホール|劇場|シアター|会館|アリーナ|ドーム|スタジアム|体育館|公会堂|音楽堂|センター|プラザ|メッセ|スタジオ|ハウス|広場|公園|zepp|club|hall|studio|theat(?:er|re)|arena|dome/i;
/* A word that only says where (名古屋, 大阪, 札幌): not the name of an event. */
const placeWord = s => s.length <= 6 && !/[A-Za-z0-9]/.test(s) && !!prefOf(s);
/* What stands after the day on its line, without the place and the times. */
const strip = (rest, venue) => {
  let t = String(rest || '');
  if (venue) t = t.replace(venue, ' ').replace(/(?:@|(?<![a-z])at)\s*(?=\s|$)/i, ' ');
  return t.replace(CLOCK, ' ').replace(/\s+/g, ' ').trim();
};
/* A name written in marks: 『…』 and 「…」 as they are; 【…】, ＼…／ and <…> when they are not a notice. */
function markedTitle(text, venue, which) {
  const all = [[/『([^』\n]{2,60})』/g, false], [/「([^」\n]{3,60})」/g, false], [/【([^】\n]{2,60})】/g, true], [/[◤\\]+\s?([^◢/\n]{2,60}?)\s?[◢/]/g, true], [/<([^<>\n]{4,60})>/g, true]];
  const marks = all.filter(m => which === 'quoted' ? !m[1] : which === 'tagged' ? m[1] : true);
  for (const [re, loose] of marks) {
    for (const m of text.matchAll(re)) {
      /* 【#ツアー名 11/29(日)福岡DAY2】: the heading is the name without its day. */
      const t = cleanTitle(loose ? undate(m[1]) : m[1]);
      if (loose && NOTICE.test(t)) continue;
      /* 「SE〜1曲目」まで: words quoted inside a sentence are not the name. */
      /* 映画『…』主題歌で知られる: a work somebody is known for is not the event either. */
      if (/^\s?(?:まで|から|より|を|が|は|も|や|って|という|など|主題歌|挿入歌|エンディング|オープニング|収録|でも)/.test(text.slice(m.index + m[0].length))) continue;
      if (usable(t) && !dated(t) && !placeWord(t) && t !== venue) return t;
    }
  }
  return '';
}
function titleOf(lines, at, dateRest, venue, listed) {
  const text = lines.join('\n');
  /* イベント: …, タイトル: …, 公演名: …: the name said to be the name. */
  for (const s of lines) {
    const m = /^[^\p{L}\p{N}]{0,4}(?:イベント名?|タイトル|公演名|催し物?|title|event)\s*:\s*(\S.*)$/iu.exec(s);
    const t = m ? cleanTitle(m[1]).replace(/[!。]+$/, '').trim() : '';
    if (t && usable(t) && !dated(t) && t !== venue) return t;
  }
  /* A name in quotes first. In a list each day has its own lines, so a name in brackets counts as well. */
  const marked = markedTitle(text, venue, listed ? 'any' : 'quoted');
  if (marked) return marked;
  const plain = s => {
    if (!s || /^(?:[^\p{L}\p{N}]*)(?:会\s?場|場\s?所|日時|日程|時間|料金|チケット|ticket|open|start|開場|開演|出番|出演者?|adv|door|前売|当日|予約|詳細|配信|物販|特典会|📍|🎫|🎟|🕐|⏰|💰)/iu.test(s)) return '';
    if (/^(?:\s*[#@]\S+)+\s*$/.test(s) || /無料|[¥円]|ドリンク|\+\s?1\s?d|別途/i.test(s)) return '';
    let t = cleanTitle(s.replace(/\s*(?:に|へ)?(?:出演|参加)(?:します|させていただきます|決定|が決定).*$/, '').replace(/(?:のお知らせ|開催決定|決定しました).*$/, ''));
    t = t.replace(/[!。]+$/, '').trim();
    /* A line this long that is not in quotes is a sentence about the event, not its name. */
    if ([...t].length > 44) return '';
    if (!usable(t) || timesIn(s).open || timesIn(s).start || RETRO.test(s)) return '';
    return t === venue ? '' : t;
  };
  if (listed) {
    let rest = dateRest || '';
    const t = plain(strip(rest, venue));
    if (t && !placeWord(t)) return t;
    for (const s of lines.slice(1)) { const u = TALK.test(s) ? '' : plain(s); if (u) return u; }
    return '';
  }
  /* What stands after the day on its line; the line above the day; a name in brackets or decorations
     (【…】 at the top of a post is often only a heading: LIVE INFO, 出演情報); the lines under the day
     (a name, not a sentence); and last a heading above (… のお知らせ, … 決定). */
  const tagged = markedTitle(text, venue, 'tagged');
  /* 【#ツアー名 11/29(日)福岡DAY2】: the day stands inside the heading, and the heading is the name. */
  if (tagged && /^[^\p{L}\p{N}【]*【[^】]*】[^\p{L}\p{N}]*$/u.test(lines[at] || '')) return tagged;
  const after = strip(dateRest, venue);
  const own = /^(?:に|は|が|を|の|で|と|も|へ|より|から|まで)/.test(after) ? '' : plain(after);
  if (own) return own;
  const heading = s => /お知らせ|決定|解禁|情報|告知|発表|スケジュール/.test(s);
  const above = [], below = [];
  /* A line about applying or paying is not the name; a tag such as 【本日まで】 in front of a name is only dropped. */
  const name = s => s && !TALK.test(s) && !selling(s.replace(/【[^】\n]{1,12}】/g, ' '));
  for (let i = at - 1; i >= 0 && above.length < 2; i--) if (name(lines[i])) above.push(lines[i]);
  for (let i = at + 1; i < lines.length && i <= at + 3; i++) if (name(lines[i])) below.push(lines[i]);
  const tries = [...above.filter(s => !heading(s) && !/^[【\[][^】\]]*[】\]]\s*$/.test(s.replace(PICT, '').trim())).map(s => () => (dated(s) ? '' : plain(s))), () => tagged,
    ...[...below, ...above.filter(heading)].map(s => () => (dated(s) ? '' : plain(s)))];
  for (const f of tries) { const t = f(); if (t) return t; }
  return '';
}

function kindOf(text) {
  for (const [name, re] of KINDS) if (re.test(text)) return name;
  return '';
}

/* One event from the lines that tell about it. `at` is the index of the line the day stands on. */
function build(date, lines, at, rest, listed, whole, hint = {}) {
  const text = lines.join('\n');
  /* A time on a line about applying or selling (本日20:00より抽選申込開始) is not the event's time. */
  const times = timesIn(lines.filter(s => !selling(s) || /開場|開演|open|start|出番/i.test(s)).join('\n'));
  /* 東京=12/4(金)〜20(日) よみうり大手町ホール: on a line that begins with its city, what stands after the
     day is the hall, whole. */
  const told = hint.hall && !/[@「『]/.test(hint.hall) && (venueIn(hint.hall) || HALLISH.test(hint.hall)) ? cleanVenue(hint.hall.replace(CLOCK, ' ')) : '';
  let venue = told || venueOf(lines, rest, listed);
  /* In a list of days each day has its own kind; the words of the other days say nothing about it. */
  const kind = kindOf(text) || (listed ? '' : kindOf(whole));
  const title = titleOf(lines, at, rest, venue, listed);
  /* 名古屋 今池GROW: the city written before the hall belongs to the place. */
  const before = venue && rest.includes(venue) ? bare(rest.slice(0, rest.indexOf(venue))) : '';
  if (before && placeWord(before) && !venue.includes(before)) venue = before + ' ' + venue;
  if (!(times.open || times.start || times.turn || venue || (listed ? title : SIGNAL.test(text)))) return null;
  /* The wave dash was made plain for reading the words; it is shown as it was written. */
  const wave = t => t.replace(/~/g, '〜');
  /* 福岡公演, 【大阪】: with no hall named, the city still says which prefecture. */
  const city = (/([^\s、。!?「」『』()【】#]{2,8})公演/.exec(rest + '\n' + text) || [])[1] || (/【([^】\n]{2,6})】/.exec(rest) || [])[1] || '';
  /* 『サンプルリーグ vol.2 名古屋』: with no hall named, the city the event's name ends with says the prefecture. */
  const last = venue || !title ? '' : [4, 3, 2].map(n => [...title.replace(PICT, '').trim()].slice(-n).join('')).find(w => placeWord(w)) || '';
  return {
    date: date.iso, until: date.until || '', open: times.open, start: times.start, turn: times.turn,
    title: wave(title || kind || 'イベント'), auto: !title,
    venue: wave(venue), pref: prefOfPlace(venue) || prefOfPlace(hint.city || '') || (placeWord(city) ? prefOf(city) : '') || (last ? prefOf(last) : ''), price: priceIn(text), kind,
  };
}

/* ---------- a plan told in passing ----------
   The owner asked for it (2026-12-03: 「時間と予定など書くだけで、イベントに記入されるようにして。文章
   読み取り、何かする予定あれば、それをカレンダーに記載するようにして」, 「時間なしでも、お気に入りアカウント
   などの何気ない投稿の予定も入るようにして」). A post that announces nothing (above) may still say what
   its writer is going to do: 「23:59 夜食」, 「0時30分にラーメン」, 「お腹すいた。カップ麺食べる」. Such a
   plan is marked `plan`. Each sentence with a time of its own is a plan (「18時 美容院 ⏎ 20時 ごはん」:
   two; `n` tells the second and the later ones of a post apart, for what is corrected by hand); with
   no time written, the first sentence that tells a plan is the post's one plan.

   Its day: the day written, 明日 / 明後日 / 今日, else the day of the post (the day after, when the time
   it gives was over more than an hour before the post: 「0時30分にラーメン」 posted at 23:50).
   Its time: the time written (7時 written after noon, with 19時 still to come, is 19時; 夜8時 is 20時).
   With no time written, the time is told from when the post was written (the owner: 「時間はその投稿の
   日時から推定して。だいたいでよくて」): the next half hour, a quarter of an hour on at least (0:02 → 0:30),
   not before the part of the day the words name (朝 7時, 昼 12時, 夕方 17時, 夜 19時), and marked `guess`:
   the row says 「推測」, not 「開始」. A plan for another day has no time then, but for such a word.
   What it is: with a time, what stands beside the time; with none, a sentence that ends in doing
   something (食べる, 行ってきます, 配信します, 散歩する, …の予定: the words listed below, so that 「眠い」,
   「ありがとうございます」 or 「元気出る」 is no plan). Not what is over (食べた), not wanted only (食べたい),
   not asked (食べる？), not said to the reader (来てね), not a habit (毎日), not for some day (今度, 来週,
   次は), not hung on a reason or a condition (明日早いから寝る, 暇なら行く).

   An empty answer is better than a wrong one: nothing is read from a post that looks back, from an
   announcement whose day is not in its words (OPEN / START, タイムテーブル; an event named with 決定,
   解禁, 詳細: the picture has the day), from a line about tickets, or from a post of many words. */
const PLAN_MOST = 120, PLANS_MOST = 8;
const PLAN_T = /(?<![\d:.])(\d{1,2})(?::(\d{2})(?![\d:])|\s?時(?![間代点期限計報刻差給速折々])\s?(?:(\d{1,2})\s?分|(\d{2})(?!\d)|(半))?)/g;
/* 23:59まで, 5時まで: until then, not when something begins. */
const UNTIL = /^\s?(?:頃|ごろ|くらい|ぐらい|過ぎ|すぎ)?\s?(?:まで|迄|締切|〆切)/;
function planTime(line) {
  PLAN_T.lastIndex = 0;
  let m;
  while ((m = PLAN_T.exec(line))) {
    const H = Number(m[1]), M = m[5] ? 30 : Number(m[2] ?? m[3] ?? m[4] ?? 0);
    if (H <= 29 && M <= 59 && !UNTIL.test(line.slice(m.index + m[0].length))) return { H, M, i: m.index, end: m.index + m[0].length };
  }
  return null;
}
/* The part of the day a word names: the hours written with it that are of the afternoon (夜8時 is 20時),
   and the hour a plan with no time is not put before. */
const PARTS = [
  { re: /朝|モーニング/, pm: [99, 0], at: 7 }, { re: /昼|ランチ/, pm: [1, 5], at: 12 },
  { re: /夕方/, pm: [3, 7], at: 17 }, { re: /夜|晩|夕飯|夕食|ディナー/, pm: [5, 11], at: 19 },
];
const partOf = (s, text) => PARTS.find(p => p.re.test(s)) || (/今夜|今晩/.test(text) ? PARTS[3] : null);
const MORNING = /午前|(?<![a-z])a\.?m\.?(?![a-z])|朝|起き|起床|モーニング|明け方|未明|深夜|夜中/i;
const PLAN_DAYS = /明後日|あさって|明日|あした|本日|今日|今夜|今晩|このあと|この後/g;
const FILLER = /^(?:(?:今から|いまから|これから|そろそろ|とりあえず|さて|よし|では|じゃあ|じゃ|もう|まだ|まず|さっそく|早速|あとで|後で|現在|ただいま|いま|今|やっと|ついに|はい)(?:は|の|も|に|、|,)?\s*)+/;
/* The time said of the moment itself (もう3時か, 現在22時): no plan. */
const CLOCK_TALK = /もう|まだ|やっと|現在|ただいま|いま|今(?![日夜晩から])|気づけば|気付けば/;
const NOT_NOW = /昨日|昨夜|昨晩|今朝|さっき|先ほど|先程|一昨日|おととい|先週|先月|去年|毎日|毎朝|毎晩|毎週|毎回|毎月|毎年|いつも|普段|ふだん/;
/* (and a week's timetable, 「月 21:00 雑談 ⏎ 火 22:00 歌枠」: its days are not today) */
const SOMEDAY = /再?来週|今週|来月|来年|今度|いつか|そのうち|週末|[月火水木金土日]曜|(?:^|\n)\s*[月火水木金土日][\s:(]|スケジュール|schedule|近々|近いうち|将来|老後|年内|今年中|今月中|年末|年始|次は|次回|次こそ|今後|絶対|必ず|いつでも/i;
const ASKED = /\?|何|なに|なん[でのだか]|どこ|どれ|どっち|どう|誰|だれ|いつ(?!も)|なぜ/;
const TO_YOU = /一緒に|みんな|皆|みなさ|ぜひ|是非|ください|下さい|してね|来てね|きてね|見てね|ましょう|どうぞ|お願い|会いに|待ってて|おいで/;
/* (a line about tickets or goods, in the words fans use: 21時からチケ発) */
const WARES = /チケ|物販|グッズ|特典|抽選|当落|先行|完売|sold\s?out/i;
const UNSURE = /もし|[っいしんえけせてねべめれ]たら|だら|なら(?![ぶべびん])|れば|かも|たぶん|多分|おそらく|[いだるたす]から|ので|けど|のに/;
/* What is over, is not done, is only wanted, is being done now. (うた, ぶた: names that end like 食べた.) */
const NOT_TO_COME = /(?:[\p{Script=Han}\p{Script=Hiragana}]た|[いん]だ|ました|でした|ない|ません|たい|て[るた]|で[るた]|ている|でいる|ています|でいます)(?:[よねわなー~]|けど|のに)*$/u;
const notToCome = s => NOT_TO_COME.test(s) && !/(?:うた|ぶた|ふた|はた)$/.test(s);
/* An announcement whose day is not in its words; a post that names an event and says no "now". */
const BILL = /(?<![a-z])(?:open|start)(?![a-z])|開場|開演|出番|タイテ|タイムテーブル|time\s?table/i;
const ANNOUNCING = /決定|解禁|開催|詳細|お知らせ|告知|情報|発表|チケット|ticket|予約|出演|発売|販売|受付/i;
const NOW = /今から|いまから|これから|このあと|この後|今日|本日|今夜|今晩|そろそろ|もうすぐ|まもなく|行ってきます|いってきます|行ってくる|いってくる|向かいます|向かう/;

/* The words a plan ends in. Verbs of doing, written by hand: the forms that say what is to come
   (食べる, 食べます, 食べてくる, 食べよう, 食べに行く, 食べる予定) are made from each. */
const ROWS = { く: ['き', 'いて', 'こ'], ぐ: ['ぎ', 'いで', 'ご'], す: ['し', 'して', 'そ'], つ: ['ち', 'って', 'と'], ぬ: ['に', 'んで', 'の'], ぶ: ['び', 'んで', 'ぼ'], む: ['み', 'んで', 'も'], る: ['り', 'って', 'ろ'], う: ['い', 'って', 'お'] };
const GO = '(?:行く|いく|行きます|いきます|行ってくる|行ってきます|いってきます|行こう?)';
const forms = (dict, one) => {
  const stem = dict.slice(0, -1), [i, te, o] = one ? ['', 'て', 'よ'] : ROWS[dict.slice(-1)];
  const went = !one && dict.endsWith('行く') ? stem + 'って' : stem + te;
  return `${dict}(?:(?:予定|つもり)(?:です|だ)?|ことに(?:した|する|します|しました))?|${stem + i}ます|${went}(?:くる|きます|こよう?)|${stem + o}(?:う|っと)?|${stem + i}に${GO}`;
};
const ONE = v => forms(v, true), FIVE = v => forms(v, false);
/* (done without saying what: 寝る, 帰ります) */
const BY_ITSELF = [...['寝る', '起きる', '出かける', '出掛ける', 'でかける', '着替える'].map(ONE), ...['帰る', '走る', '泳ぐ', '休む', '歩く', '引っ越す'].map(FIVE)].join('|');
/* (done to something, or somewhere: カップ麺食べる, 映画観る, コンビニ行く) */
const WITH_WHAT = [...['食べる', 'たべる', '見る', '観る', '浴びる', '片付ける', '炒める', '茹でる', '煮る', '揚げる', '借りる', '届ける', '調べる', '染める', '預ける', '鍛える', '捨てる', '植える', '温める', '仕上げる', '買い替える', '眺める'].map(ONE),
  ...['行く', '飲む', '呑む', '買う', '作る', 'つくる', '会う', '遊ぶ', '読む', '書く', '描く', '歌う', '踊る', '撮る', '向かう', '洗う', '磨く', '干す', '払う', '登る', '弾く', '焼く', '炊く', '聴く', '並ぶ', '寄る', '泊まる', '戻る', '運ぶ', '探す', '飾る', '塗る', '縫う', '編む', '貼る', '回る', '巡る', '潜る', '滑る', '漕ぐ', '祝う', '食う', '喰う'].map(FIVE),
  '(?<=[\\p{Script=Han}\\p{Script=Katakana}A-Za-z0-9ー]|に|へ|まで)(?:いく|いきます|いってくる|いってきます)'].join('|');
/* (a thing done, with する, やる, 行く or 始める: 散歩する, 配信します, ゲームやる, 買い物行ってきます) */
const DONE = '勉強|大掃除|掃除|洗濯|料理|自炊|散歩|ジョギング|ランニング|ウォーキング|筋トレ|運動|ストレッチ|ヨガ|ジム|買い物|買い出し|仕事|バイト|出勤|出社|退勤|帰宅|外出|お出かけ|おでかけ|出発|移動|自主練|練習|レッスン|リハーサル|リハ|収録|撮影|録音|レコーディング|生配信|配信|歌枠|ゲーム実況|ゲーム|読書|昼寝|仮眠|二度寝|入浴|サウナ|食事|外食|晩酌|飲み会|ランチ|ディナー|朝活|準備|支度|片付け|引っ越し|引越し|旅行|観光|帰省|ドライブ|デート|鑑賞|観劇|観戦|参戦|参加|見学|作業|編集|執筆|制作|作曲|作詞|打ち合わせ|会議|面接|受験|通院|受診|検診|散髪|洗車|釣り|登山|キャンプ|花見|初詣|墓参り|洗い物|皿洗い|断捨離|模様替え|衣替え|仕込み|開店|営業|出店|出張|残業|休憩|早寝|徹夜|スペース|インスタライブ|インライ|ツイキャス|雑談|カラオケ|ボウリング|ショッピング|お参り|参拝';
const THING = `(?:${DONE})を?(?:する|します|しよう?|しよっと|してくる|してきます|しに${GO}|やる|やります|やろう?|(?:に|へ)?${GO}|(?:する)?(?:予定|つもり)(?:です|だ)?|始める|始めます|はじめる|はじめます)`
  + `|(?:お?風呂|サウナ|温泉|銭湯|シャワー|プール|岩盤浴)(?:に|へ)?(?:入る|入ります|はいる|入ってくる|入ってきます|入ろう?)`
  + `|(?:前髪|髪|爪)を?(?:切る|切ります|切ってくる|切ってきます|切りに${GO}|切ろう?)`
  + `|(?<=[\\p{Script=Han}\\p{Script=Katakana}A-Za-z0-9ー]を?)(?:やる|やります|やろう?|始める|始めます)`;
/* (what is said after it changes nothing: 食べるぞ, 行くねー) */
const SAID = '((?:ぞ|ぜ|よ|ね|わ|か)?[ーぅぉぁっ~]*)$';
const ENDS = { thing: new RegExp(`(?:${THING})${SAID}`, 'u'), itself: new RegExp(`(?:${BY_ITSELF})${SAID}`, 'u'), what: new RegExp(`(?:${WITH_WHAT})${SAID}`, 'u') };
/* A remark in brackets at the end: (テスト9) only says that the post is a test, and is no part of the name. */
const REMARK = /\s*\(([^()]{1,12})\)$/;
const onlyTest = s => /^(?:test|テスト|てすと)\s?\d*$/i.test(String(s || '').trim());
const plainly = s => String(s || '').replace(PICT, ' ').replace(/(?:^|\s)@[A-Za-z0-9_]{2,15}(?![A-Za-z0-9_])/g, ' ').replace(/#(?=\S)/g, '').replace(/\s+/g, ' ').replace(/(?:\(笑\)|笑|w+|[\s!。…・、,♪☆★])+$/u, '').trim();
const noDays = s => String(s || '').replace(PLAN_DAYS, ' ').replace(/^\s*(?:は|の|も|に|、|,)\s*/, '').replace(FILLER, '').trim();
/* (開始, スタート: the word a time is said with is no name) */
const named = t => [...t].length >= 2 && !GENERIC.test(t) && !/^(?:開始|終了|開場|開演|スタート|start|open|end)$/i.test(t) && (/[\p{Script=Han}\p{Script=Katakana}A-Za-z]/u.test(t) || [...t].length >= 3);
const cut = t => (x => ([...x].length > 40 ? [...x].slice(0, 39).join('').trimEnd() + '…' : x))(t.replace(/\s*→\s*/g, '→').replace(/~/g, '〜'));
/* The sentence, when it ends in doing something: the plan's name (without what is said after it), or ''. */
function doing(sentence) {
  let s = plainly(sentence), remark = '';
  const r = REMARK.exec(s);
  if (r) { s = plainly(s.slice(0, r.index)); remark = onlyTest(r[1]) ? '' : ` (${r[1]})`; }
  s = noDays(s);
  if (!s || ASKED.test(s) || TO_YOU.test(s) || UNSURE.test(s)) return '';
  for (const [k, re] of Object.entries(ENDS)) {
    const m = re.exec(s);
    if (!m) continue;
    const before = s.slice(0, m.index), core = s.slice(0, s.length - m[1].length).replace(/(?:の|する)?(?:予定|つもり)(?:です|だ)?$/, '');
    /* (食べる alone says nothing of what. 遊びに行く, 飲みに行ってきます say it themselves.) */
    if (k === 'what' && !/に(?:行|い[くきっ])/.test(m[0]) && !([...before.replace(/[をもにでと、\s]+$/, '')].length >= 2 || /[\p{Script=Han}\p{Script=Katakana}A-Za-z0-9]を?$/u.test(before))) continue;
    return named(core) ? core + remark : '';
  }
  /* 歯医者の予定, 映画のつもり */
  const m = /^(.{2,}?)(?:の|な)?(?:予定|つもり)(?:です|だ|だよ)?$/.exec(s);
  return m && named(m[1]) && !notToCome(m[1]) ? m[1] + remark : '';
}
/* What stands beside a time: the plan's name, or ''. */
function beside(text) {
  let s = plainly(text), remark = '';
  const r = REMARK.exec(s);
  if (r) { s = plainly(s.slice(0, r.index)); remark = onlyTest(r[1]) ? '' : ` (${r[1]})`; }
  /* (the time goes, with the word of the part of the day before it and what joins it to the rest: 夜8時に集合 → 集合) */
  s = s.replace(PLAN_T, '\u0001').replace(/(?:(?:朝|昼|夕方|夜|晩|深夜|夜中|早朝)の?)?\s*\u0001\s*(?:頃|ごろ|くらい|ぐらい|過ぎ|すぎ|ちょうど)?\s*(?:から|より|には|に|は|~|-|→|、|,|:)?/g, ' ');
  s = bare(noDays(s.replace(/\s+/g, ' ').trim())).replace(/^(?:の(?=\S)|~|-|→|、|,|:)\s*/, '').replace(/(?:です|だよ|だ|ね|よ)$/, '').trim();
  return named(s) && !notToCome(s) && !ASKED.test(s) ? s + remark : '';
}
/* `day`: the day the post's words name ({ iso, until }), or nothing. → the plans, or []. */
function plansIn(lines, whole, postedAt, base, day) {
  const words = whole.replace(/[#@]\S+/g, ' ').replace(PICT, ' ').replace(/\s+/g, '');
  if ([...words].length > PLAN_MOST || BILL.test(whole)) return [];
  /* (a notice of a change is about an event announced before: lib/merge.mjs amended) */
  if (CALLED_OFF.test(whole) || PUT_OFF.test(whole) || CHANGED.test(whole)) return [];
  const event = SIGNAL.test(whole), now = NOW.test(whole);
  if (event && ANNOUNCING.test(whole) && !now) return [];
  /* The sentences that may tell a plan, in their order: not a line about tickets, not a row of tags. */
  const rows = lines.map(s => undate(noon(s))).filter(s => s.trim() && !selling(s) && !WARES.test(s) && !/^(?:\s*[#@]\S+)+\s*$/.test(s));
  const said = rows.flatMap(s => s.split(/(?<=[。!?])/)).map(s => s.trim()).filter(s => s && !NOT_NOW.test(s));
  const text = rows.join('\n');
  let plus = null;
  if (!day) for (const [re, n] of RELATIVE) if (re.test(text)) { plus = n; break; }
  /* (今度, 来週, 土曜: a day that is not told here) */
  if (!day && plus == null && SOMEDAY.test(text)) return [];
  const when = new Date(postedAt || Date.now()).getTime() + JST, posted = Math.floor((((when % DAY) + DAY) % DAY) / 60e3);
  const today = !day && !plus, first = day ? day.iso : addDays(base, plus || 0);
  const venue = venueOf(lines, '', false), out = [];
  const put = (date, start, title, guess) => {
    const name = cut(title);
    if (out.length < PLANS_MOST && !out.some(p => p.date === date && p.start === start && p.title === name)) out.push({ date, until: (day && day.until) || '', open: '', start, turn: '', title: name, auto: false, venue: venue.replace(/~/g, '〜'), pref: prefOfPlace(venue) || '', price: '', kind: '', plan: true, ...(guess ? { guess: true } : {}) });
  };
  said.forEach((s, i) => {
    const t = planTime(s);
    if (!t || CLOCK_TALK.test(s) || UNSURE.test(s)) return;
    const p = partOf(s, text);
    let H = t.H, date = first;
    if (p && H >= p.pm[0] && H <= p.pm[1]) H += 12;
    const m = H * 60 + t.M;
    if (today && m < posted - 60) {
      /* 7時 written in the afternoon: 19時, when that is still to come. Else it is the day after. */
      if (H >= 1 && H <= 11 && !MORNING.test(s) && m + 720 >= posted - 60) H += 12;
      else if (plus == null) date = addDays(date, 1);
    }
    let title = beside(s);
    /* (the time on a line of its own: 「23:59 ⏎ 夜食」. What stands beside it then is the sentence after it, or before.) */
    if (!title && !plainly(s.replace(PLAN_T, ' ')).replace(/から|より|に|~|-|:/g, '').trim()) title = [said[i + 1], said[i - 1]].map(x => (x && !planTime(x) ? beside(x) : '')).find(Boolean) || '';
    if (title) put(date, clock(H, pad(t.M)), title, false);
  });
  /* No time written: the first sentence that tells a plan. (Not in a post that names an event and says no "now".) */
  const s = !out.length && (!event || now) ? said.find(x => doing(x)) : '';
  if (s) {
    const p = partOf(s, text);
    let date = first, start = '';
    if (today) {
      /* The next half hour, a quarter of an hour on at least; not before the part of the day named. */
      let m = Math.max(Math.ceil((posted + 15) / 30) * 30, p ? p.at * 60 : 0);
      if (m >= 1440 && plus == null) { date = addDays(date, 1); m -= 1440; }
      if (m < 1440) start = clock(Math.floor(m / 60), pad(m % 60));
    } else if (p) start = clock(p.at, '00');
    put(date, start, doing(s), !!start);
  }
  /* (the second and the later ones of a post are told apart: lib/merge.mjs editKey) */
  return out.map((p, n) => (n ? { ...p, n } : p));
}

/* The events a post announces. `postedAt` is when it was posted (ISO time or Date). `plans`: and, when
   it announces none, the plan it tells in passing (above). */
export const announcedIn = (raw, postedAt) => extractEvents(raw, postedAt, false);
export function extractEvents(raw, postedAt, plans = true) {
  const base = jstDay(postedAt || Date.now());
  const whole = tidy(raw).replace(/https?:\/\/\S+/g, ' ');
  const lines = whole.split('\n').map(s => s.replace(/\s+/g, ' ').trim());
  const rows = lines.map((s, i) => {
    const dates = datesIn(s, base);
    const first = dates[0];
    const lead = first ? s.slice(0, first.i).replace(/(?:日\s?時|日\s?程|開催日|公演日|date|when)\s*[:/|▶→>]?/i, '') : '';
    /* 【大阪】12/5(土) Zepp Namba, ■東京公演 12/5(土) …: the place a line of a list begins with. */
    const tag = bare(lead.replace(/[【\[<(]([^】\]>)]{1,12})[】\]>)]/g, ' $1 '));
    const placed = !!tag && (placeWord(tag) || /^(?:\S{1,8}公演|day\s?\d+|\d+日目|初日|千秋楽|vol\.?\s?\d+)$/i.test(tag));
    const after = first ? s.slice(dates[dates.length - 1].end).replace(/^\s*[:/|▶→>・~-]\s*/, '').trim() : '';
    return {
      i, s, dates,
      head: !!first && (!/[\p{L}\p{N}]/u.test(lead) || placed),
      rest: after, city: placed ? tag : '',
      /* only a day and its hours on the line: 11月14日(土)12:00〜11月23日(月祝)23:59 */
      alone: !!first && !/[\p{L}]/u.test(undate(s).replace(/[月火水木金土日祝]/g, '')),
      sale: (selling(s) || (!!first && /~\s*$/.test(s.slice(0, first.i)))) && !/開場|開演|open|start|出番/i.test(s),
      retro: RETRO.test(s),
    };
  });
  /* 【最速先行】 ⏎ 11月14日(土)12:00〜11月23日(月祝)23:59: the heading above says what the days are for. */
  rows.forEach((r, i) => {
    if (!r.alone || r.sale) return;
    let j = i - 1;
    while (j >= 0 && !rows[j].s) j--;
    const up = j >= 0 ? rows[j].s.replace(PICT, '').trim() : '';
    if (up && !rows[j].dates.length && selling(up) && !/開場|開演|出番/.test(up) && (/^[【\[<][^】\]>]*[】\]>]$/.test(up) || /(?:期間|(?:受付|申込|販売|応募|予約|先行)スケジュール)\s*:?$/.test(up))) r.sale = true;
  });
  /* 本日11月29日(日)12:00より ⏎ 一般発売がスタート: the sentence goes on in the next line. */
  rows.forEach((r, i) => { if (r.dates.length && !r.sale && /^(?:\s*\d{1,2}\s?(?::|時)\s?\d{0,2}\s?分?)?\s*(?:より|から|~|-)?\s*$/.test(r.rest) && /より|から|~|-/.test(r.rest) && rows[i + 1] && selling(rows[i + 1].s)) r.sale = true; });
  /* A broadcast or a magazine, with no doors and no hall named: nothing to go to. */
  if (MEDIA.test(whole) && !/開場|開演|(?<![a-z])open(?![a-z])|会\s?場\s*[:/]|📍/i.test(whole)) return [];
  /* A shop's campaign (buy and win) with no doors and no hall named. */
  if (/キャンペーン|プレゼント企画|抽選で\d|フォロー\s?&\s?(?:リポスト|rt)/i.test(whole) && !/開場|開演|(?<![a-z])open(?![a-z])|会\s?場\s*[:/]|📍/i.test(whole)) return [];
  /* A bulletin of several events in several rooms on one day: which time goes with which is not sure. */
  const rooms = new Set(lines.map(s => (/^[^\p{L}\p{N}]{0,4}会\s?場\s*[:/]\s*(\S.*)$/u.exec(s) || [])[1]).filter(Boolean).map(v => v.replace(/\s+/g, '')));
  const bulletin = rooms.size >= 2;
  const ahead = d => (d.until || d.iso) >= base;
  const out = [];
  const push = e => { if (e && !out.some(o => o.date === e.date && o.venue === e.venue && o.title === e.title)) out.push(e); };
  const plan = day => { if (plans) for (const p of plansIn(lines, whole, postedAt, base, day)) push(p); };

  /* A list of days: two or more lines that begin with a day still to come. */
  const heads = rows.filter(r => r.head && !r.sale && r.dates.some(ahead));
  if (new Set(heads.flatMap(r => r.dates.filter(ahead).map(d => d.iso))).size >= 2 && heads.length >= 2) {
    const breaks = rows.filter(r => r.head).map(r => r.i);
    /* ■東京公演 ⏎ 12/5(土) …: a heading right above a day belongs to that day, not to the day before it. */
    const above = i => (i > 0 && rows[i - 1].s && !rows[i - 1].dates.length && (/^[■◆●▼▶◎◇□★☆<【\[]/.test(rows[i - 1].s) || /公演\s*$/.test(rows[i - 1].s)) ? i - 1 : -1);
    const taken = new Set(breaks.map(above).filter(i => i >= 0));
    /* <SAMPLE LIVE TOUR 2027>: the name over a list names the days that have none of their own. */
    const top = lines.slice(0, heads[0].i).join('\n');
    const over = markedTitle(top, '');
    /* ミュージカル『…』 over the list says what kind every day of it is. */
    const overKind = kindOf(top);
    for (const r of heads) {
      const next = breaks.find(i => i > r.i) ?? rows.length;
      /* A day with its place on the same line is whole: what comes after the next empty line is not its. */
      const gap = r.rest ? rows.findIndex(x => x.i > r.i && !x.s) : -1;
      const end = Math.min(next, r.i + 6, gap > 0 ? gap : Infinity);
      const under = rows.slice(r.i + 1, end).filter(x => x.s && !taken.has(x.i) && !/^(?:\s*#\S+)+$/.test(x.s)).map(x => x.s);
      const block = [lines[r.i], ...(above(r.i) >= 0 ? [lines[above(r.i)]] : []), ...under];
      for (const d of r.dates.filter(ahead)) {
        const e = build(d, block, 0, r.rest, true, whole, r.city ? { hall: r.rest, city: r.city } : {});
        if (e && e.auto && over) { e.title = over; e.auto = false; }
        if (e && overKind && (!e.kind || e.kind === 'ライブ' || e.kind === 'イベント')) e.kind = overKind;
        push(e);
      }
    }
    return out;
  }

  /* One announcement: the first day that is not a ticket day and not a day already thanked for. */
  const main = rows.find(r => !r.sale && !r.retro && r.dates.some(ahead)) || rows.find(r => !r.sale && r.dates.some(ahead));
  if (main && bulletin) return out;
  if (main) {
    const today = main.dates.filter(ahead).every(d => d.iso === base && !d.until);
    if (today && RETRO.test(whole)) return out;
    /* 12/5.12は『…』vol.2 @ サンプルベース / vol.3 @ サンプルホール: as many places as days on the line,
       each day has its own, in their order (seen on a real post). */
    const days = main.dates.filter(ahead);
    const places = main.dates.length >= 2 ? [...main.rest.matchAll(/(?<=^|[\s(」』】)\]])@\s+(\S[^\n@]{1,40})|@([^\x00-\x7F\s][^\n@]{1,40})/g)].map(m => cleanVenue(m[1] || m[2])) : [];
    const each = places.length === main.dates.length && places.every(Boolean);
    for (const d of days) {
      const e = build(d, lines, main.i, main.rest, false, whole);
      if (e && each) { e.venue = places[main.dates.indexOf(d)].replace(/~/g, '〜'); e.pref = prefOfPlace(e.venue) || ''; }
      push(e);
    }
    /* (12/5 10時 歯医者: a day and a plan, and nothing of an event) */
    if (!out.length && !RETRO.test(whole)) plan(days[0]);
    return out;
  }
  if (rows.some(r => r.dates.length)) return out;

  /* No day written: 本日, 明日, 明後日 count from the day of the post, when a time or a place stands with them. */
  if (RETRO.test(whole)) return out;
  for (const [re, plus] of RELATIVE) {
    const i = lines.findIndex(s => re.test(s));
    if (i < 0) continue;
    if (selling(lines[i])) break;
    const e = build({ iso: addDays(base, plus) }, lines, i, lines[i].replace(re, ' ').replace(/^\s*(?:は|の|も)\s?/, ''), false, whole);
    if (e && (e.open || e.start || e.turn || e.venue) && SIGNAL.test(whole)) push(e);
    break;
  }
  if (!out.length) plan(null);
  return out;
}

/* A notice about an event that was announced before (the owner asked for it, 2026-12-02: 「変更の
   お知らせなどあれば、その投稿から対応させて修正かけて」): that something of it changed, that it is put
   off, that it is called off. Which event it is about is not told here (lib/merge.mjs amended: the post
   it quotes or answers, or the day it names).
   → null, or { kind: 'cancel' | 'postpone' | 'change', days (the days it names), to (the day the event
   is moved to, or ''), open, start, turn (the times it gives with their words), venue (the place it is
   moved to) }. Only what is said is taken: a time with no word is none, and a day on a line about
   tickets is none. */
const CALLED_OFF = /中止|開催を?見送|開催見合わせ/, MAYBE_OFF = /中止(?:の可能性|となる(?:場合|可能性)|になる(?:場合|可能性)|する(?:場合|可能性)|の場合)/;
const PUT_OFF = /延期/, CHANGED = /変更|訂正|正しくは|誤りが|誤って|誤った|修正|振替/;
export function noticeIn(raw, postedAt) {
  const base = jstDay(postedAt || Date.now());
  const whole = tidy(raw).replace(/https?:\/\/\S+/g, ' ');
  const kind = CALLED_OFF.test(whole) && !MAYBE_OFF.test(whole) ? 'cancel' : PUT_OFF.test(whole) ? 'postpone' : CHANGED.test(whole) ? 'change' : '';
  if (!kind) return null;
  const lines = whole.split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(s => s && !selling(s));
  const days = [];
  let to = '';
  for (const s of lines) for (const d of datesIn(s, base)) {
    days.push(d.iso);
    /* 正しくは11/30, 振替公演:12/20(日), 12/5(土) → 12/20(日); 12/20(日)に延期, 12/20へ変更 */
    if (/(?:正しくは|変更後|振替(?:公演|日程|日)?|延期(?:日程|後)|→|⇒|➡)\s*[:は]?\s*$/.test(s.slice(0, d.i)) || /^\s*(?:に|へ)\s?(?:変更|延期|振替)/.test(s.slice(d.end))) to = d.iso;
  }
  const times = timesIn(lines.join('\n'), false);
  const moved = /会\s?場(?:が|は|を)?\s*[:→]?\s*(\S.{1,40}?)\s?(?:に|へ)\s?変更/.exec(lines.join('\n'));
  return { kind, days: [...new Set(days)], to, open: times.open, start: times.start, turn: times.turn, venue: moved ? cleanVenue(moved[1]) : '' };
}

/* The kind of event a text names (ワンマンライブ, 生誕祭 …), or ''. */
export const kindIn = raw => kindOf(tidy(raw));

/* Does a post talk about an event or a schedule at all (whether or not a day could be read from its
   words)? Its picture is worth reading then. A post that only looks back, or is about a broadcast, is not. */
export function hinted(raw) {
  const t = tidy(raw).replace(/https?:\/\/\S+/g, ' ');
  if (MEDIA.test(t) && !/開場|開演|会\s?場\s*[:/]|📍/.test(t)) return false;
  if (RETRO.test(t) && !/次回|次は|明日|来週|今後|スケジュール|予定/.test(t)) return false;
  return SIGNAL.test(t) || /スケジュール|schedule|予定|タイテ|タイムテーブル|time\s?table|告知|解禁|お知らせ|詳細|フライヤー|日程|\d{1,2}月/i.test(t);
}
/* How much a post's picture is worth reading: 2 when the post talks about an event or a schedule, 1 when
   it says next to nothing in words (a flyer posted with "お知らせ", "test", a hashtag: the picture is
   the message), 0 when it tells of other things, looks back, or is about a broadcast. */
export function pictureWorth(raw) {
  if (hinted(raw)) return 2;
  const t = tidy(raw).replace(/https?:\/\/\S+/g, ' ');
  if (RETRO.test(t) || MEDIA.test(t)) return 0;
  const words = t.replace(/[#@]\S+/g, ' ').replace(PICT, ' ').replace(/[^\p{L}\p{N}]/gu, '');
  return [...words].length <= 24 ? 1 : 0;
}
/* A name given by a label, as it stands in a post or in a picture's words: イベント: …, タイトル: …, 公演名: … */
export function labelledName(raw) {
  for (const s of tidy(raw).split('\n')) {
    const m = /^[^\p{L}\p{N}]{0,4}(?:イベント名?|タイトル|公演名|催し物?|title|event)\s*:\s*(\S.*)$/iu.exec(s.trim());
    const t = m ? cleanTitle(m[1]).replace(/[!。]+$/, '').trim() : '';
    if (t && usable(t) && !dated(t) && [...t].length <= 44) return t;
  }
  return '';
}
/* The name a post gives its event in quotes or brackets, or ''. */
export const markedName = raw => markedTitle(tidy(raw).replace(/https?:\/\/\S+/g, ' '), '');
/* The name a post gives its event in its own words (in quotes, in brackets, or its first line), or ''. */
export function nameIn(raw) {
  const lines = tidy(raw).replace(/https?:\/\/\S+/g, ' ').split('\n').map(s => s.replace(/\s+/g, ' ').trim());
  const marked = markedTitle(lines.join('\n'), '');
  if (marked) return marked;
  for (const s of lines.slice(0, 3)) {
    if (!s || TALK.test(s) || selling(s) || dated(s) || /^(?:\s*[#@]\S+)+\s*$/.test(s)) continue;
    const t = cleanTitle(s).replace(/[!。]+$/, '').trim();
    if (usable(t) && [...t].length <= 44) return t;
  }
  return '';
}

/* Words to look a post up by: its hashtags, without the sign. */
/* The post's words, whole, as the memo of its events keeps them: its links written out in full (so that
   they can be followed), the link to its own pictures left out. X lets some accounts write thousands of
   letters: such a post is cut at a thousand, so that a hundred accounts still fit in the browser's store. */
export const MEMO_MOST = 1000;
export function wholeText(text, urls) {
  let t = String(text || '');
  for (const u of urls || []) {
    if (!u) continue;
    const own = /^pic\./i.test(u.shown || '') || /^https?:\/\/(?:pbs|video)\.twimg\.com\//i.test(u.full || '');
    const full = /^https:\/\/[^\s"'<>]+$/i.test(String(u.full || '')) ? String(u.full) : '';
    if (u.short) t = t.split(u.short).join(own ? '' : full || u.shown || '');
    if (own && u.full) t = t.split(u.full).join('');
  }
  t = t.replace(/https?:\/\/t\.co\/\S+/g, '').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return [...t].length > MEMO_MOST ? [...t].slice(0, MEMO_MOST - 1).join('') + '…' : t;
}
export const tagsOf = raw => [...new Set((tidy(raw).match(/#[^\s#@、。!?()「」]{2,30}/g) || []).map(t => t.slice(1)))].slice(0, 6);
