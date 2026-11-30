/* holidays.mjs: the public holidays of Japan and of the United States, worked out here.

   No network and no outside service: the days are counted from the rules in the two countries' laws,
   so the calendar is the same with the phone in flight mode, and nobody else can change what it shows.

     Japan           国民の祝日に関する法律 (the Act on National Holidays), as it stands from 2020 on:
                     the sixteen holidays, the day in lieu when one falls on a Sunday (振替休日), and
                     the day between two holidays (国民の休日).
                     The spring and autumn equinoxes are worked out by the usual formula (good for
                     1980–2099). The Cabinet announces each year's two days in February of the year
                     before; should an announcement ever differ, it is the announcement that is right.
     United States   5 U.S.C. § 6103: the eleven federal holidays, and the weekday they are kept on
                     when they fall on a Saturday (the Friday before) or a Sunday (the Monday after).

     holidays(year, region) → { 'YYYY-MM-DD': { ja, en, jaShort, enShort, kept? } }      region: 'jp' | 'us'
     holidayOn(iso, region) → the same for one day, or null
   The short names are for the small squares of a month's calendar. */

const DAY = 86400e3;
const pad = n => String(n).padStart(2, '0');
const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const ms = day => Date.parse(day + 'T00:00:00Z');
const plus = (day, n) => new Date(ms(day) + n * DAY).toISOString().slice(0, 10);
const dow = day => new Date(ms(day)).getUTCDay();
/* The n-th (1…) weekday `w` (0 = Sunday) of a month; n = -1 for the last one. */
function nth(y, m, w, n) {
  if (n > 0) {
    const first = dow(iso(y, m, 1));
    return iso(y, m, 1 + ((w - first + 7) % 7) + (n - 1) * 7);
  }
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return iso(y, m, last - ((dow(iso(y, m, last)) - w + 7) % 7));
}

/* The equinoxes in Japan (the day of the month): 1980–2099. */
const spring = y => Math.floor(20.8431 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
const autumn = y => Math.floor(23.2488 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));

const N = (ja, en, jaShort = ja, enShort = en) => ({ ja, en, jaShort, enShort });
function japan(y) {
  const out = {};
  const put = (day, name) => { out[day] = name; };
  put(iso(y, 1, 1), N('元日', "New Year's Day", '元日', "New Year's"));
  put(nth(y, 1, 1, 2), N('成人の日', 'Coming of Age Day', '成人の日', 'Coming of Age'));
  put(iso(y, 2, 11), N('建国記念の日', 'National Foundation Day', '建国記念', 'Foundation'));
  if (y >= 2020) put(iso(y, 2, 23), N('天皇誕生日', "Emperor's Birthday", '天皇誕生日', "Emperor's"));
  put(iso(y, 3, spring(y)), N('春分の日', 'Vernal Equinox Day', '春分の日', 'Equinox'));
  put(iso(y, 4, 29), N('昭和の日', 'Showa Day'));
  put(iso(y, 5, 3), N('憲法記念日', 'Constitution Memorial Day', '憲法記念日', 'Constitution'));
  put(iso(y, 5, 4), N('みどりの日', 'Greenery Day', 'みどりの日', 'Greenery'));
  put(iso(y, 5, 5), N('こどもの日', "Children's Day", 'こどもの日', "Children's"));
  /* 2020 and 2021: three holidays were moved for the Olympic Games, those two years only. */
  put(y === 2020 ? '2020-07-23' : y === 2021 ? '2021-07-22' : nth(y, 7, 1, 3), N('海の日', 'Marine Day'));
  put(y === 2020 ? '2020-08-10' : y === 2021 ? '2021-08-08' : iso(y, 8, 11), N('山の日', 'Mountain Day'));
  put(nth(y, 9, 1, 3), N('敬老の日', 'Respect for the Aged Day', '敬老の日', 'Aged Day'));
  put(iso(y, 9, autumn(y)), N('秋分の日', 'Autumnal Equinox Day', '秋分の日', 'Equinox'));
  put(y === 2020 ? '2020-07-24' : y === 2021 ? '2021-07-23' : nth(y, 10, 1, 2), N('スポーツの日', 'Sports Day', 'スポーツ', 'Sports Day'));
  put(iso(y, 11, 3), N('文化の日', 'Culture Day'));
  put(iso(y, 11, 23), N('勤労感謝の日', 'Labor Thanksgiving Day', '勤労感謝', 'Labor Thanks'));

  /* A holiday on a Sunday: the next day that is not a holiday is a day off. */
  const named = Object.keys(out).sort();
  for (const day of named) {
    if (dow(day) !== 0) continue;
    let next = plus(day, 1);
    while (out[next]) next = plus(next, 1);
    if (next.startsWith(String(y))) out[next] = { ...N('振替休日', 'Substitute Holiday', '振替休日', 'Substitute'), kept: true };
  }
  /* A day with a holiday the day before and the day after is a day off (not a Sunday: that is a Sunday). */
  for (const day of named) {
    const mid = plus(day, 1);
    if (!out[mid] && named.includes(plus(day, 2)) && dow(mid) !== 0) out[mid] = { ...N('国民の休日', "Citizens' Holiday", '国民の休日', 'Holiday'), kept: true };
  }
  return out;
}

function unitedStates(y) {
  const out = {};
  const fixed = (year, m, d, name) => {
    const day = iso(year, m, d), w = dow(day);
    /* Kept on the nearest weekday: it can be the last day of the year before. */
    const kept = w === 6 ? plus(day, -1) : w === 0 ? plus(day, 1) : '';
    if (day.startsWith(String(y))) out[day] = name;
    if (kept && kept.startsWith(String(y)) && !out[kept]) out[kept] = { ja: name.ja + '（振替）', en: name.en + ' (observed)', jaShort: name.jaShort, enShort: name.enShort, kept: true };
  };
  const newYear = N('元日', "New Year's Day", '元日', "New Year's");
  fixed(y, 1, 1, newYear);
  fixed(y + 1, 1, 1, newYear);
  out[nth(y, 1, 1, 3)] = N('キング牧師記念日', 'Martin Luther King Jr. Day', 'キング牧師', 'MLK Day');
  out[nth(y, 2, 1, 3)] = N('大統領の日', "Presidents' Day", '大統領の日', "Presidents'");
  out[nth(y, 5, 1, -1)] = N('戦没将兵追悼記念日', 'Memorial Day', '追悼記念日', 'Memorial');
  if (y >= 2021) fixed(y, 6, 19, N('ジューンティーンス', 'Juneteenth', '6月19日', 'Juneteenth'));
  fixed(y, 7, 4, N('独立記念日', 'Independence Day', '独立記念日', 'July 4th'));
  out[nth(y, 9, 1, 1)] = N('レイバー・デー', 'Labor Day', '労働者の日', 'Labor Day');
  out[nth(y, 10, 1, 2)] = N('コロンブス・デー', 'Columbus Day', 'コロンブス', 'Columbus');
  fixed(y, 11, 11, N('復員軍人の日', 'Veterans Day', '復員軍人', 'Veterans'));
  out[nth(y, 11, 4, 4)] = N('感謝祭', 'Thanksgiving Day', '感謝祭', 'Thanksgiving');
  fixed(y, 12, 25, N('クリスマス', 'Christmas Day', 'クリスマス', 'Christmas'));
  return out;
}

const made = { jp: new Map(), us: new Map() };
export function holidays(year, region) {
  const y = Number(year);
  if (!made[region] || !Number.isInteger(y)) return {};
  if (!made[region].has(y)) made[region].set(y, Object.freeze(region === 'jp' ? japan(y) : unitedStates(y)));
  return made[region].get(y);
}
export const holidayOn = (day, region) => holidays(Number(String(day).slice(0, 4)), region)[day] || null;
