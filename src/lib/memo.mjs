/* memo.mjs: the memo follows the event.

   An event's memo starts as the words it was read from (the post's, or a picture's). When the reader
   corrects the event by hand (its name, day, times, place), the same thing is corrected where it is
   written in the memo, so that the row and the memo do not say different things: 犬の散才 → 犬の散歩 in
   the row is 犬の散才 → 犬の散歩 in the memo.

   Only what is found written in the memo is changed, each in the way it was written there (12/1(火) stays
   in that shape, am 7:00 stays am); nothing is added. What cannot be found is left as it is. No network. */

const WD = '日月火水木金土', WD_EN = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAYISH = /^\d{4}-\d{2}-\d{2}$/, CLOCKISH = /^\d{2}:\d{2}$/;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const clean = s => String(s == null ? '' : s).trim();

/* A name as it may be written with other spacing: 新宿BLAZE finds 新宿 BLAZE. */
const loose = s => new RegExp([...s.replace(/\s+/g, '')].map(esc).join('[ \\t\\u3000]*'), 'g');

/* A day as it may be written: 2026年12月1日, 2026/12/1, 12/1, 12月1日, 12.1, with or without (火). */
function dayRe(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new RegExp(`(?<![\\d/.\\-])(?:(${y})(\\s*年\\s*|[/.\\-]))?0?${m}(\\s*月\\s*|[/.\\-])0?${d}(?!\\d)(\\s*日)?`
    + `(?:(\\s*[（(]\\s*)([${WD}]|${WD_EN.join('|')})((?:曜日?)?\\.?(?:[・･]?祝)?\\s*)([)）]))?`, 'gi');
}
/* The same day of the week in the letters it was written in: 火 → 水, Tue → Wed, SAT → SUN. */
function weekdayLike(was, iso) {
  const n = new Date(iso + 'T00:00:00Z').getUTCDay();
  if (WD.includes(was)) return WD[n];
  const en = WD_EN[n];
  return was === was.toUpperCase() ? en.toUpperCase() : was[0] === was[0].toUpperCase() ? en[0].toUpperCase() + en.slice(1) : en;
}
function dayAs(m, iso) {
  const [y, mo, d] = iso.split('-').map(Number);
  const [, year, ysep, msep, mark, open, wd, tail, close] = m;
  return (year ? y + ysep : '') + mo + msep + d + (mark || '') + (open ? open + weekdayLike(wd, iso) + tail + close : '');
}

/* A time as it may be written, and the new time written the same way. 19:00 may stand as 19:00, 19時,
   pm 7:00, 午後7時 or 7:00pm; a time written with 午後 or pm is written again by the 24 hours, which
   cannot be misread. */
function swapClock(text, was, now, hold) {
  const H = Number(was.slice(0, 2)), MM = was.slice(3), nH = Number(now.slice(0, 2)), nMM = now.slice(3);
  /* (each way of writing the minutes has one group for 半, empty where 半 cannot be, so that what is
     found is always in the same places) */
  const kanji = MM === '00' ? '時(?:00分)?(?![\\d半])()' : MM === '30' ? '時(?:30分|(半))' : `時0?${Number(MM)}分()`;
  const mins = `(?:([:：])${MM}(?!\\d)|${kanji})`;
  const written = (zero, colon, half) => (colon
    ? (zero ? String(nH).padStart(2, '0') : String(nH)) + colon + nMM
    : nH + '時' + (nMM === '00' ? '' : nMM === '30' && half ? '半' : Number(nMM) + '分'));
  let t = text;
  if (H >= 12) {
    const h12 = H === 12 ? 12 : H - 12;
    t = t.replace(new RegExp(`(?:午後|p\\.?m\\.?)\\s*0?${h12}${mins}`, 'gi'), (all, colon, half) => hold(written(true, colon, half)));
    t = t.replace(new RegExp(`(?<![\\d:：])0?${h12}([:：])${MM}\\s*p\\.?m\\.?(?![a-z])`, 'gi'), (all, colon) => hold(written(true, colon)));
  }
  /* by the 24 hours; a morning time keeps its 午前 or am while it stays in the morning */
  return t.replace(new RegExp(`((?:午前|a\\.?m\\.?)\\s*)?(?<![\\d:：])(0?)${H}${mins}(\\s*a\\.?m\\.?(?![a-z]))?`, 'gi'),
    (all, before, zero, colon, half, after) => hold((nH < 12 && before ? before : '') + written(!!zero || H >= 10 || nH >= 10, colon, half) + (nH < 12 && after ? after : '')));
}

/* The memo with what was corrected in the event corrected in it too.
   before, after: { title, venue, date, until, open, start } (before may say auto: its name was not read
   from the words, so it is not looked for in them). */
export function syncMemo(memo, before, after) {
  let t = String(memo == null ? '' : memo);
  /* What is put in is held aside until the end, so that one correction is not taken for another's
     old words (doors 17:30 → 18:00 and start 18:00 → 18:30 in one go). */
  if (!t || !before || !after || /[-]/.test(t)) return t;
  const out = [], hold = s => { out.push(s); return String.fromCharCode(0xE000 + out.length - 1); };
  const name = (was, now) => {
    was = clean(was); now = clean(now);
    if (!now || was === now || [...was.replace(/\s+/g, '')].length < 2 || out.length > 6000) return;
    t = t.replace(loose(was), () => hold(now));
  };
  if (!before.auto) name(before.title, after.title);
  name(before.venue, after.venue);
  for (const k of ['date', 'until']) {
    const was = clean(before[k]), now = clean(after[k]);
    if (DAYISH.test(was) && DAYISH.test(now) && was !== now) t = t.replace(dayRe(was), (...m) => hold(dayAs(m, now)));
  }
  for (const k of ['open', 'start']) {
    const was = clean(before[k]), now = clean(after[k]);
    if (CLOCKISH.test(was) && CLOCKISH.test(now) && was !== now) t = swapClock(t, was, now, hold);
  }
  return t.replace(/[-]/g, c => (c.charCodeAt(0) - 0xE000 < out.length ? out[c.charCodeAt(0) - 0xE000] : c));
}
