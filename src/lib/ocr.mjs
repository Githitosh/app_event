/* ocr.mjs: the words read out of a picture, made ready for extract.mjs.

   Many announcements have their day, time and place only in the picture (a flyer, a month's schedule,
   a timetable). The page reads the letters in such a picture on the visitor's own device (the engine is
   kept in this repository, vendor/tesseract: no outside service sees the picture). What comes out is
   rough: letters apart, a slash read as a 7. This file tidies it, with no network.

     PREPARATIONS, prepare(pixels, how)      a picture's pixels made ready for the engine, in three ways
     mergeReadings(readings)                 the three readings of one picture as one: { text, unsure }
     tidyOcr(text, postedAt)                 the words, ready for extractEvents
     eventsInPicture(text, post, handle)     [{ found, src }] as lib/merge.mjs keeps them

   Why three readings: one way of preparing a picture is right for some pictures and wrong for others,
   and a small difference between devices changes what the engine reads. Measured on a real picture
   (dark letters on white, a yellow text cursor beside the last letter), disturbed a little in ten ways:
   in greys the last word was read right 4 times of 10 (散歩 came out as 散才, 散旧, 散上 …); with
   coloured marks taken out, 10 of 10; in black and white, 10 of 10. But coloured marks taken out loses
   letters written in colour, and black and white loses letters on a middling ground. So each line is
   read three times and the reading two agree on, or else the surest one, is kept. */
import { extractEvents, jstDay, addDays, nameIn, markedName, labelledName, kindIn, wholeText } from './extract.mjs';
import { knownHall, prefOf } from './places.mjs';

/* The ways a picture is made ready: in greys (everything stays); black and white (what is darker than
   the middle is ink: a pale mark beside a letter goes); coloured marks taken out, then greys (a cursor,
   a highlight, a coloured underline go; so do letters written in colour, which the other two keep). */
export const PREPARATIONS = ['grey', 'ink', 'plain'];
/* `pixels`: RGBA bytes (as a canvas gives them), changed in place. */
export function prepare(pixels, how) {
  const a = pixels;
  for (let i = 0; i < a.length; i += 4) {
    const r = a[i], g = a[i + 1], b = a[i + 2];
    let y = 0.299 * r + 0.587 * g + 0.114 * b;
    if (how === 'plain' && Math.max(r, g, b) - Math.min(r, g, b) > 60) y = 255;
    if (how === 'ink') y = y <= 128 ? 0 : 255;
    a[i] = a[i + 1] = a[i + 2] = Math.round(y);
  }
  return a;
}

/* How much of a line is words this program knows: a hall known by its name, a district, a kind of event.
   Between two readings of a line, the one that says such words is the likelier (Spotify O-WEST against
   Spotiy O-WEST, ワンマンライブ against ワシキジライプ), whatever the other readings say. */
export function familiar(line) {
  const t = String(line || '').normalize('NFKC').replace(/([\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー]) (?=[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー])/gu, '$1');
  const kind = kindIn(t);
  return (knownHall(t) ? 2 : 0) + (prefOf(t) ? 1 : 0) + (kind && kind !== 'イベント' && kind !== 'ライブ' ? 1 : 0);
}

/* Several readings of one picture as one. A reading is its lines: [{ text, confidence, y0, y1 }] (top and
   bottom of the line in the picture). Lines that stand at the same height are the same line read
   several times. Kept is the reading with the most words this program knows; among equals the text
   two readings agree on; else the surest. `unsure`: the kept lines nobody agreed on and the engine
   itself was not sure of (their letters are not to be taken for a name). */
export function mergeReadings(readings) {
  const all = readings.flatMap((lines, pass) => (lines || []).map(l => ({ ...l, pass, key: String(l.text || '').normalize('NFKC').replace(/\s+/g, '') })))
    .filter(l => l.key && Number.isFinite(l.y0) && Number.isFinite(l.y1) && l.y1 > l.y0).sort((a, b) => a.y0 - b.y0);
  const rows = [];
  for (const l of all) {
    const mid = (l.y0 + l.y1) / 2;
    const row = rows.find(r => mid > r.y0 && mid < r.y1 && !r.lines.some(x => x.pass === l.pass));
    if (row) { row.lines.push(l); row.y0 = Math.min(row.y0, l.y0); row.y1 = Math.max(row.y1, l.y1); }
    else rows.push({ y0: l.y0, y1: l.y1, lines: [l] });
  }
  const text = [], unsure = [];
  for (const r of rows.sort((a, b) => a.y0 - b.y0)) {
    const votes = new Map();
    for (const l of r.lines) votes.set(l.key, (votes.get(l.key) || 0) + 1);
    const best = [...r.lines].sort((a, b) => familiar(b.text) - familiar(a.text) || votes.get(b.key) - votes.get(a.key) || b.confidence - a.confidence)[0];
    const agreed = votes.get(best.key) >= 2;
    /* A line only one reading saw, with little confidence, is noise off the picture's ground. */
    if (r.lines.length === 1 && readings.length > 1 && best.confidence < 45) continue;
    const line = String(best.text).replace(/\s+/g, ' ').trim();
    text.push(line);
    if (!agreed && best.confidence < 85) unsure.push(line);
  }
  return { text: text.join('\n'), unsure };
}

const KANA_KANJI = '\\p{sc=Han}\\p{sc=Hiragana}\\p{sc=Katakana}ー々';
const DOW = { 日: 0, 月: 1, 火: 2, 水: 3, 木: 4, 金: 5, 土: 6 };
const real = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return m >= 1 && m <= 12 && d >= 1 && d <= 31 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const days = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400e3);

/* Is month/day that weekday in a year near the post? */
function fits(m, d, w, base) {
  const y0 = Number(base.slice(0, 4));
  return [y0, y0 + 1].some(y => real(y, m, d) && new Date(Date.UTC(y, m - 1, d)).getUTCDay() === w && days(iso(y, m, d), base) >= -7 && days(iso(y, m, d), base) <= 240);
}
/* 12727(日), 1212(土): a day whose slash was read as a 7, or not at all. The weekday in brackets tells
   which reading is a real day; when exactly one is, the day is written out again. */
function mendDay(digits, wd, base) {
  const w = DOW[wd], found = new Set();
  for (let i = 1; i <= 2 && i < digits.length; i++) {
    const m = Number(digits.slice(0, i));
    for (const rest of [digits.slice(i), digits[i] === '7' ? digits.slice(i + 1) : '']) {
      if (!rest || rest.length > 2 || rest.startsWith('0') && rest.length === 1) continue;
      const d = Number(rest);
      if (fits(m, d, w, base)) found.add(`${m}/${d}`);
    }
  }
  return found.size === 1 ? [...found][0] : '';
}

export function tidyOcr(raw, postedAt) {
  const base = jstDay(postedAt || Date.now());
  let t = String(raw || '').normalize('NFKC').replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ');
  /* Letters the engine sets apart: 会 場 : 新宿 BLAZE → 会場:新宿 BLAZE, 12/1( 火 ) → 12/1(火) */
  for (let i = 0; i < 3; i++) t = t.replace(new RegExp(`([${KANA_KANJI}]) (?=[${KANA_KANJI}])`, 'gu'), '$1');
  t = t.replace(/\( /g, '(').replace(/ \)/g, ')').replace(/ ?([:/~]) ?(?=\d)/g, '$1').replace(new RegExp(`([${KANA_KANJI}]) ?: ?`, 'gu'), '$1:');
  /* am before a time comes out as qm (seen on a real picture): mended, as nothing else is written so */
  t = t.replace(/(?<![A-Za-z])qm(?= ?\d{1,2}[:;.]\d{2})/gi, 'am');
  t = t.replace(/\\(?=\d)/g, '¥').replace(/(\d)[oO](\d)/g, '$10$2').replace(/(\d{1,2})[;.](\d{2})(?!\d)(?=\s*(?:~|-|open|start|開場|開演|$))/gim, '$1:$2');
  t = t.replace(/(?<![\d/.])(\d{3,5})\(([月火水木金土日])/g, (m, digits, wd) => { const day = mendDay(digits, wd, base); return day ? `${day}(${wd}` : m; });
  /* Lines with no letter or digit worth reading. */
  return t.split('\n').map(s => s.trim()).filter(s => /[\p{L}\p{N}]/u.test(s) && !/^[\p{P}\p{S}\s\dA-Za-z]{1,2}$/u.test(s)).join('\n');
}

/* The events read in a picture's words. They are kept only with a time or a place beside the day (words
   read off a picture are too rough to trust a bare day), twelve at most, and are marked as read from a
   picture. The name, in this order: the one the post gives in quotes or brackets; the one the picture
   gives by a label (イベント: …, タイトル: …); the post's first line; the kind of event the picture's
   words say (対バン, 生誕祭 …); else only "画像の告知". Other letters read off a picture are not taken
   for a name: they are the least sure thing in it (ワンマンライブ comes out as ワシキジライプ).
   The words read off the picture go with its events (src.read: the memo of an event read from a picture
   shows them, since the page does not show the picture), six hundred letters at most. */
export const READ_MOST = 600;
export function eventsInPicture(raw, post, handle, now = Date.now(), keepPastDays = 1, unsure = []) {
  const from = addDays(jstDay(now), -keepPastDays);
  const words = tidyOcr(raw, post.at);
  /* A name by a label in the picture counts only when its line was read surely. */
  const sure = tidyOcr(String(raw || '').split('\n').filter(l => !unsure.includes(l.replace(/\s+/g, ' ').trim())).join('\n'), post.at);
  const named = markedName(post.text) || labelledName(sure) || nameIn(post.text);
  /* (for reading: 2026 年 12 月 1 日 → 2026年12月1日) */
  const neat = words.replace(/(\d) (?=[年月日時分])/g, '$1').replace(/([年月時]) (?=\d)/g, '$1');
  const read = [...neat].length > READ_MOST ? [...neat].slice(0, READ_MOST - 1).join('') + '…' : neat;
  const src = { h: handle, post: `https://x.com/${handle}/status/${post.id}`, at: post.at, text: wholeText(post.text, post.urls), read, ticket: '', link: '', pics: (post.pics || []).map(p => p.url) };
  const all = extractEvents(words, post.at).filter(e => (e.until || e.date) >= from);
  /* Three or more days with a time or a place: the picture is a schedule, and a row of it whose hall
     could not be told (a letter misread: Spotiy O-WEST) is still a row of it. */
  const schedule = all.filter(e => e.venue || e.open || e.start || e.turn).length >= 3;
  return all
    .filter(e => schedule || e.venue || e.open || e.start || e.turn)
    .slice(0, 12)
    .map(e => ({ found: { ...e, title: named || (e.kind && e.kind !== 'イベント' ? e.kind : '画像の告知'), auto: !named, image: true }, src }));
}
