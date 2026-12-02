/* dates.mjs: days and times as each language writes them, and the month as a calendar shows it.

   The app speaks Japanese or English. The language brings the words, the order of a date and the clock
   (24 hours / am and pm). The day a week begins with, and whose public holidays are marked
   (holidays.mjs), are the reader's choice and not the language's (the owner, 2026-12-01).

   A week begins here on Monday (JIS X 0301, and the weekend stays together, which suits a list of
   events) and Japan's holidays are marked, until the reader chooses otherwise in the settings
   (weekStart 'mon' | 'sun'; holidays 'jp' | 'us' | 'none').

   Nothing here asks the device for its region or its clock's zone: the events are told in Japan time,
   and every day is a 'YYYY-MM-DD' of Japan. */

const DAY = 86400e3;
const ms = iso => Date.parse(iso + 'T00:00:00Z');
const pad = n => String(n).padStart(2, '0');
export const dow = iso => new Date(ms(iso)).getUTCDay();
export const addDays = (iso, n) => new Date(ms(iso) + n * DAY).toISOString().slice(0, 10);

const WD = { ja: ['日', '月', '火', '水', '木', '金', '土'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
const WD_LONG = { ja: ['日曜日', '月曜日', '火曜日', '水曜日', '木曜日', '金曜日', '土曜日'], en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] };
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const langOf = lang => (lang === 'en' ? 'en' : 'ja');

/* Whose public holidays are marked: Japan's until the reader chooses the United States' or none. There
   is no "auto" that went with the language any more: what was kept as 'auto' before reads as Japan's. */
export const regionOf = chosen => (chosen === 'us' || chosen === 'none' ? chosen : 'jp');
/* The first day of a week: 0 = Sunday, 1 = Monday. Monday until the reader chooses Sunday. */
export const weekStartOf = chosen => (chosen === 'sun' ? 0 : 1);
/* The seven days of a week in the order a calendar shows them. */
export const weekOrder = start => Array.from({ length: 7 }, (x, i) => (i + start) % 7);

/* 'HH:MM' as the language tells the time. Japanese notices write a night's small hours as 25:00;
   in English that is 1:00 AM of the next day. */
export function clock(time, lang) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(time || ''));
  if (!m) return String(time || '');
  if (langOf(lang) === 'ja') return time;
  const h = Number(m[1]), late = h >= 24, h24 = h % 24;
  return `${h24 % 12 || 12}:${m[2]} ${h24 < 12 ? 'AM' : 'PM'}${late ? ' (+1)' : ''}`;
}

/* The writers of days for one language. */
export function writer(lang) {
  const l = langOf(lang), en = l === 'en';
  const y = iso => Number(iso.slice(0, 4)), mo = iso => Number(iso.slice(5, 7)), d = iso => Number(iso.slice(8, 10));
  const wd = iso => WD[l][dow(iso)];
  const md = iso => (en ? `${MONTH[mo(iso) - 1]} ${d(iso)}` : `${mo(iso)}月${d(iso)}日`);
  /* 12月5日(土) / Sat, Dec 5 */
  const mdw = iso => (en ? `${wd(iso)}, ${md(iso)}` : `${md(iso)}(${wd(iso)})`);
  return {
    lang: l,
    wd, md, mdw,
    wdName: i => WD[l][i],
    wdLong: i => WD_LONG[l][i],
    /* 2026年12月5日(土) / Saturday, December 5, 2026 */
    long: iso => (en ? `${WD_LONG.en[dow(iso)]}, ${MONTH_LONG[mo(iso) - 1]} ${d(iso)}, ${y(iso)}` : `${y(iso)}年${md(iso)}(${wd(iso)})`),
    /* 12月5日(土)〜12月14日(月) / Sat, Dec 5 – Mon, Dec 14 */
    span: (from, to) => (en ? `${mdw(from)} – ${mdw(to)}` : `${mdw(from)}〜${mdw(to)}`),
    monthName: m => (en ? MONTH[m - 1] : `${m}月`),
    /* 2026年12月 / December 2026 */
    monthTitle: (year, m) => (en ? `${MONTH_LONG[m - 1]} ${year}` : `${year}年${m}月`),
    clock: time => clock(time, l),
    /* A moment (ms) as a short note of when something was read: the time today, the day and time otherwise. */
    stamp: (t, today) => {
      const at = new Date(t + 9 * 3600e3), day = at.toISOString().slice(0, 10);
      const hm = clock(`${pad(at.getUTCHours())}:${pad(at.getUTCMinutes())}`, l);
      return day === today ? hm : en ? `${MONTH[at.getUTCMonth()]} ${at.getUTCDate()}, ${hm}` : `${at.getUTCMonth() + 1}/${at.getUTCDate()} ${hm}`;
    },
  };
}

/* The month as a calendar shows it: whole weeks, with the days of the months before and after that fill
   the first and the last week. → [[{ day, inMonth }, …7], …] */
export function monthGrid(year, month, weekStart = 0) {
  const first = `${year}-${pad(month)}-01`;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lead = (dow(first) - weekStart + 7) % 7;
  const weeks = Math.ceil((lead + last) / 7);
  const from = addDays(first, -lead);
  return Array.from({ length: weeks }, (w, i) => Array.from({ length: 7 }, (c, j) => {
    const day = addDays(from, i * 7 + j);
    return { day, inMonth: day.slice(0, 7) === first.slice(0, 7) };
  }));
}
/* 'YYYY-MM' moved by n months. */
export function addMonths(ym, n) {
  const at = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1 + n;
  return `${Math.floor(at / 12)}-${pad((at % 12) + 1)}`;
}

/* A slide sideways on the calendar: does it turn the month, and which way? `dx`: how far the finger went
   (to the left: less than nothing), `ms`: in how many thousandths of a second, `width`: how wide the
   calendar is. → 1 (the month after: to the left, as a page is turned), -1 (the month before), 0 (the
   weeks go back). It turns when it went far (a fifth of the calendar's width; 90 dots are always enough),
   or when it was a flick: a short way (24 dots at least), fast (more than three dots in a hundredth of
   a second, from when the finger was put down). */
export function monthFlick(dx, ms, width) {
  const by = Math.abs(dx), far = Math.min(90, width / 5);
  if (!(by >= far || (by >= 24 && by / Math.max(1, ms) > 0.3))) return 0;
  return dx < 0 ? 1 : -1;
}
