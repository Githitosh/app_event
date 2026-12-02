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
/* (announcedIn: the announcements only. A plan told in passing is read from a post's own words, never
   from a picture's, and a post that tells only such a plan names no day for a picture to add to.) */
import { announcedIn as extractEvents, jstDay, addDays, nameIn, markedName, labelledName, kindIn, wholeText } from './extract.mjs';
import { knownHall, prefOf, venueIn } from './places.mjs';

/* The ways a picture is made ready: in greys (everything stays); black and white (what is darker than
   the middle is ink: a pale mark beside a letter goes); coloured marks taken out, then greys (a cursor,
   a highlight, a coloured underline go; so do letters written in colour, which the other two keep). */
export const PREPARATIONS = ['grey', 'ink', 'plain', 'bright'];
/* 'bright': the white letters alone, as ink on white (the owner asked for it, 2026-12-02: the pictures
   of event posts are read for the time and the place). A flyer has them in white on a ground of
   photographs and colours, where the other three ways read next to nothing (seen on real flyers: OPEN
   13:30 / START 14:30 came out only so). What is white in all three colours is a letter; everything
   else is paper. Such a picture is read twice as large (LARGER): the lines that matter are small. */
export const LARGER = { bright: 2 };
const BRIGHT = 160;
/* `pixels`: RGBA bytes (as a canvas gives them), changed in place. */
export function prepare(pixels, how) {
  const a = pixels;
  for (let i = 0; i < a.length; i += 4) {
    const r = a[i], g = a[i + 1], b = a[i + 2];
    if (how === 'bright') { a[i] = a[i + 1] = a[i + 2] = Math.min(r, g, b) >= BRIGHT ? 0 : 255; continue; }
    let y = 0.299 * r + 0.587 * g + 0.114 * b;
    if (how === 'plain' && Math.max(r, g, b) - Math.min(r, g, b) > 60) y = 255;
    if (how === 'ink') y = y <= 128 ? 0 : 255;
    a[i] = a[i + 1] = a[i + 2] = Math.round(y);
  }
  return a;
}

/* How much of a line is words this program knows: a hall known by its name, a district, a kind of event;
   a time with its word (OPEN 17:30, 開演 18:00), a day. Between two readings of a line, the one that
   says such words is the likelier (Spotify O-WEST against Spotiy O-WEST, ワンマンライブ against
   ワシキジライプ, OPEN 13:30 / START 14:30 against PEN. キ記応 5 k), whatever the other readings say. */
const TIMED = /(?:open|start|開場|開演|開始)\s*[:：]?\s*\d{1,2}\s*[:;.]\s*\d{2}/i, DAYED = /\d{1,2}\s*月\s*\d{1,2}\s*日|\d{1,2}\/\d{1,2}\s*\(\s*[月火水木金土日]/;
export function familiar(line) {
  const t = String(line || '').normalize('NFKC').replace(/([\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー]) (?=[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー])/gu, '$1');
  const kind = kindIn(t);
  return (knownHall(t) ? 2 : 0) + (prefOf(t) ? 1 : 0) + (kind && kind !== 'イベント' && kind !== 'ライブ' ? 1 : 0) + (TIMED.test(t) ? 2 : 0) + (DAYED.test(t) ? 1 : 0);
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
  /* After the word for a time, its colon comes out as a letter or a dot (seen on a real flyer: 開場 14s00). */
  t = t.replace(/(open|start|開場|開演|開始) ?:? ?(\d{1,2}) ?[sS;.,] ?(\d{2})(?!\d)/gi, '$1 $2:$3');
  /* 開演 comes out as 開 and another letter (開削, 開着: seen on the same flyer). Beside the time the doors
     open, a second time behind 開 and one letter is the time it starts: nothing else is written so. */
  if (/開場 ?:? ?\d{1,2}:\d{2}/.test(t)) t = t.replace(/開(?![場演始幕店館催設業放発会])\p{sc=Han} ?:? ?(\d{1,2}) ?[:sS;.,] ?(\d{2})(?!\d)/gu, '開演 $1:$2');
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
/* The times a picture gives with their words: OPEN 17:30 / START 18:00, 開場 17:30 開演 18:00. A time
   with no word beside it is not taken (a flyer's timetable is full of them). → { open, start } */
const clockOf = (h, m) => (Number(h) <= 23 && Number(m) <= 59 ? String(h).padStart(2, '0') + ':' + m : '');
export function labelledTimes(words) {
  const t = String(words || '');
  const at = re => { const m = re.exec(t); return m ? clockOf(m[1], m[2]) : ''; };
  const open = at(OPEN_AT), start = at(START_AT);
  /* (the doors open before it starts: two times the other way round were misread) */
  return open && start && open > start ? { open: '', start: '' } : { open, start };
}
const plain = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/* A post that names its day in words, with pictures: the pictures add what the words leave open (the
   owner asked for it, 2026-12-02: 「イベントの投稿は、画像貼ってあること多く、画像読み取りで、日時など
   読んで入力するようにして」; until then only the pictures of posts that name no day were read). For
   each event of the post that has no time: the time a picture gives with its word, and the place when
   the words name none.

   Whose a picture is, is told before anything is taken from it (seen on a real post: two days, a flyer
   for each, and the second flyer's time must not go to the first day):
     1. a picture that names an event's day is that event's;
     2. a picture that names no such day, and the place of one event of the post alone, is that event's;
     3. when one event is left that no picture was taken for, the pictures nobody claimed are its: those
        that give a time, name no other day surely (a day with its weekday, its 月 and 日, or its year:
        a bare 2/2 among misread letters is none), and name no other place than the event's. They must
        all say the same time.
   Anything else adds nothing: an empty answer is better than a wrong one. What is added is marked
   (`fill`: which fields), and what it was read from goes with it (src.read), short: the memo shows it.
   → { items, sure }; `sure`: no further picture of the post could change it. */
const sureDay = (words, iso) => {
  const m = Number(iso.slice(5, 7)), d = Number(iso.slice(8));
  return new RegExp(`(?<!\\d)0?${m}\\s?月\\s?0?${d}\\s?日|(?<![\\d/.])0?${m}/0?${d}\\s?\\(\\s?[月火水木金土日]|20\\d\\d\\s?[./年]\\s?0?${m}\\s?[./月]\\s?0?${d}(?!\\d)`).test(words);
};
/* The places a picture names: a hall this program knows, and what stands behind an at-sign. */
const placesIn = words => {
  const out = [plain(venueIn(words))];
  for (const m of String(words).matchAll(/@\s?([A-Za-z][A-Za-z0-9 .'&-]{2,28}[A-Za-z0-9]|[^\x00-\x7F\s][^\s@]{1,20})/g)) out.push(plain(m[1]));
  return out.filter(p => p.length >= 4);
};
const fitting = (a, b) => a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a));
const OPEN_AT = /(?:open|開場|オープン)\s*[:：]?\s*(\d{1,2}):(\d{2})(?!\d)/i, START_AT = /(?:start|開演|開始|スタート)\s*[:：]?\s*(\d{1,2}):(\d{2})(?!\d)/i;
function settle(readings, own, post, handle, from) {
  const pics = readings.map(words => {
    const told = extractEvents(words, post.at);
    return { words, told, all: plain(words), times: labelledTimes(words), other: told.filter(p => sureDay(words, p.date)), places: placesIn(words), taken: false };
  });
  const got = new Map();
  for (const pic of pics) for (const e of own) {
    const same = pic.told.filter(p => p.date === e.date);
    if (!same.length) continue;
    pic.taken = true;
    if (got.has(e)) continue;
    const p = same.find(x => x.open || x.start) || same[0], one = new Set(pic.told.map(x => x.date)).size === 1;
    /* (a picture of one day: the times with their words are surer than what stands near the day) */
    got.set(e, { ...(one && (pic.times.open || pic.times.start) ? pic.times : { open: p.open || '', start: p.start || '' }), venue: p.venue || '', pref: p.pref || '', pic, sure: true });
  }
  for (const pic of pics) {
    if (pic.taken) continue;
    const mine = own.filter(e => { const v = plain(e.venue); return v.length >= 4 && pic.all.includes(v); });
    if (mine.length !== 1) continue;
    pic.taken = true;
    if (!got.has(mine[0])) got.set(mine[0], { ...pic.times, venue: '', pref: '', pic, sure: true });
  }
  const left = own.filter(e => !got.has(e));
  if (left.length === 1) {
    const v = plain(left[0].venue);
    const free = pics.filter(pic => !pic.taken && (pic.times.open || pic.times.start) && !pic.other.length && !(v.length >= 4 && pic.places.length && !pic.places.some(p => fitting(p, v))));
    if (free.length && free.every(p => p.times.open === free[0].times.open && p.times.start === free[0].times.start)) got.set(left[0], { ...free[0].times, venue: '', pref: '', pic: free[0], sure: false });
  }
  const items = [];
  let sure = true;
  for (const e of own) {
    const timed = !!(e.open || e.start), g = got.get(e);
    if (!timed && !(g && g.sure && (g.open || g.start))) sure = false;
    if (!g || (e.until || e.date) < from) continue;
    const fill = [...(timed ? [] : ['open', 'start'].filter(k => g[k])), ...(!e.venue && g.venue ? ['venue'] : [])];
    if (!fill.length) continue;
    const found = { ...e, fill };
    for (const k of fill) found[k] = g[k];
    if (fill.includes('venue')) found.pref = g.pref || found.pref || '';
    /* What it was read from: the times with their words, as they stand in the picture; else the line of the day. */
    const said = timed ? [] : [OPEN_AT, START_AT].map(re => (re.exec(g.pic.words) || [''])[0].replace(/\s+/g, ' ')).filter(Boolean);
    const line = said.length ? said.join(' / ') : (g.pic.words.split('\n').find(l => sureDay(l, e.date)) || '').slice(0, 80);
    const read = [line, fill.includes('venue') ? g.venue : ''].filter(Boolean).join('\n');
    items.push({ found, src: { h: handle, post: `https://x.com/${handle}/status/${post.id}`, at: post.at, text: wholeText(post.text, post.urls), read, ticket: '', link: '', pics: (post.pics || []).map(p => p.url) } });
  }
  return { items, sure };
}
/* What a post's pictures say, read so far: `readings`: [{ text, unsure }], one for each picture read. For
   a post that names no day: the events of the first picture that has any. For a post that names its
   days: what the pictures add to its events (above). `done`: no further picture is worth reading. */
export function picturesSay(readings, post, handle, now = Date.now(), keepPastDays = 1) {
  const own = extractEvents(post.text, post.at);
  if (!own.length) {
    for (const r of readings || []) { const items = eventsInPicture(r.text, post, handle, now, keepPastDays, r.unsure || []); if (items.length) return { items, done: true }; }
    return { items: [], done: false };
  }
  const neat = raw => tidyOcr(raw, post.at).replace(/(\d) (?=[年月日時分])/g, '$1').replace(/([年月時]) (?=\d)/g, '$1');
  const { items, sure } = settle((readings || []).map(r => neat(r.text)), own, post, handle, addDays(jstDay(now), -keepPastDays));
  return { items, done: sure };
}
/* The ways a picture is made ready for a post, and when it has been read enough: a post that names its
   day needs only the time, which a flyer has in white letters: those first, and no more once a time
   with its word was read. Any other post: all the ways, as before. */
export const waysFor = post => (extractEvents(post.text, post.at).length ? ['bright', 'grey', 'ink'] : PREPARATIONS);
export const enoughFor = post => (extractEvents(post.text, post.at).length ? text => { const t = labelledTimes(tidyOcr(text, post.at)); return !!(t.open || t.start); } : null);
export function eventsInPicture(raw, post, handle, now = Date.now(), keepPastDays = 1, unsure = []) {
  const from = addDays(jstDay(now), -keepPastDays);
  const words = tidyOcr(raw, post.at);
  /* (a post that names its day in words: the picture only adds to its events) */
  if (extractEvents(post.text, post.at).length) return picturesSay([{ text: raw, unsure }], post, handle, now, keepPastDays).items;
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
