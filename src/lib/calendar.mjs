/* calendar.mjs: an event as Google Calendar takes it. No network here: only the shapes.

   The page gives each event a link that opens Google Calendar with the event filled in, for the reader
   to save (Google's guide "Invite users to an event": calendar.google.com/calendar/r/eventedit?
   action=TEMPLATE…). One event at a time; Google says such an event is the reader's own from then on
   and is not kept up to date. The owner chose this link over the Calendar API (2026-11-29): no set-up,
   and no script of Google's is loaded by the page.

   Times are Japan time. An event with no time written is an all-day event; so is a run of several
   days. An event with a time lasts an hour when no end is written (the owner, 2026-12-03; two hours
   before).

   In the app (app_event) the same shapes also make a calendar file (ics.mjs), which needs no network at
   all, and the description is written in the language the reader chose (LABELS; Japanese when none is
   given, as on the web page). The app also keeps what of an event went into a calendar (signature).
   An event the reader wrote in by hand (lib/own.mjs: `own`) is not said to be read from a post. */

const DAY = 86400e3, JST = 9 * 3600e3;
const dayMs = iso => Date.parse(iso + 'T00:00:00Z');
const nextDay = iso => new Date(dayMs(iso) + DAY).toISOString().slice(0, 10);
const compact = iso => iso.replace(/-/g, '');
const CLOCK = /^(\d{2}):(\d{2})$/;

/* An event with no end time is an hour long, whatever it is: a meal, a stream, a concert (the owner,
   2026-12-03: 「どのような予定でも、終了時刻ないものは、デフォルトで1時間にして。配信や他の予定も」;
   two hours before). */
export const LENGTH = 3600e3;
/* When the event is: { allDay, start, end } — days 'YYYY-MM-DD' (end is the day after the last) when
   allDay, else moments (ms). The time is the start, else the doors, else the only act's own time. It
   ends at its end time when it has one (the owner asked for it, 2026-12-02: a start time and an end
   time; an end at or before the start is in the night after), else an hour on (LENGTH). */
export function when(e) {
  const turn = e.acts && e.acts.length === 1 ? e.acts[0].turn : '';
  const m = CLOCK.exec(e.start || e.open || turn || '');
  if (e.until || !m) return { allDay: true, start: e.date, end: nextDay(e.until || e.date) };
  /* 25:00 is one in the night of the next day */
  const start = dayMs(e.date) - JST + (Number(m[1]) * 60 + Number(m[2])) * 60e3;
  const last = CLOCK.exec(e.end || '');
  if (!last) return { allDay: false, start, end: start + LENGTH };
  const end = dayMs(e.date) - JST + (Number(last[1]) * 60 + Number(last[2])) * 60e3;
  return { allDay: false, start, end: end > start ? end : end + DAY };
}
/* The moment an event is over: its end (above); with no time, or over several days, the end of its
   last day in Japan. And whether it is over at a moment. An event that is over is no longer among what
   is to come (today's screen, the lists, the search); the calendar keeps it. */
export const endOf = e => { const w = when(e); return w.allDay ? dayMs(w.end) - JST : w.end; };
export const over = (e, now = Date.now()) => now >= endOf(e);

/* The words of a description, in the two languages of the app. */
export const LABELS = {
  ja: {
    acts: 'アカウント：', turn: t => `（出番 ${t}〜）`, and: '、', doors: '開場 ', start: '開始 ', guess: '推測 ', end: '終了 ', between: ' ／ ',
    price: '料金：', ticket: 'チケット：', more: '詳細：', post: '投稿：',
    read: '（イベント予定帳が投稿から読み取った情報です。日時・場所は元の投稿でご確認ください）',
    readPicture: '（イベント予定帳が投稿の画像から読み取った情報です。日時・場所は元の投稿でご確認ください）',
    cut: '…（続きは元の投稿にあります）',
  },
  en: {
    acts: 'With: ', turn: t => ` (on at ${t})`, and: ', ', doors: 'Doors ', start: 'Start ', guess: 'Guess ', end: 'End ', between: ' / ',
    price: 'Price: ', ticket: 'Tickets: ', more: 'Details: ', post: 'Post: ',
    read: '(Read from the post by Event Book. Please check the day and place in the original post.)',
    readPicture: "(Read from the post's picture by Event Book. Please check the day and place in the original post.)",
    cut: '… (the rest is in the original post)',
  },
};

/* What the event's description says: the memo first (the post's words, or what the reader wrote), then
   who, the times and price as read, where it was read from. */
export function describe(e, nameOf = h => '@' + h, memo = '', L = LABELS.ja) {
  const lines = [];
  if (String(memo || '').trim()) lines.push(String(memo).trim(), '');
  if ((e.acts || []).length) lines.push(L.acts + e.acts.map(a => nameOf(a.h) + (a.turn ? L.turn(a.turn) : '')).join(L.and));
  /* (a start time that was only told from the time of the post is said to be a guess: 推測 00:30) */
  const times = [e.open && L.doors + e.open, e.start && (e.guess ? L.guess : L.start) + e.start, e.end && L.end + e.end].filter(Boolean).join(L.between);
  if (times) lines.push(times);
  if (e.price) lines.push(L.price + e.price);
  if (e.ticket) lines.push(L.ticket + e.ticket);
  if (e.link) lines.push(L.more + e.link);
  for (const a of e.acts || []) if (a.post) lines.push(L.post + a.post);
  if (!e.own) lines.push(e.image ? L.readPicture : L.read);
  return lines.join('\n');
}
export const place = e => [e.venue, e.pref && !String(e.venue || '').includes(e.pref) ? e.pref : ''].filter(Boolean).join('　');

/* The event travels to Google inside the link's address, and an address cannot be endless. The description
   is kept to this many bytes as written in an address (a Japanese letter is nine of them): a longer memo
   is cut, and says so. An ordinary post fits whole. */
export const DETAILS_MOST = 5000;
export function fitMemo(e, nameOf, memo, L = LABELS.ja) {
  const text = String(memo || '').trim();
  const size = m => encodeURIComponent(describe(e, nameOf, m, L)).length;
  if (!text || size(text) <= DETAILS_MOST) return text;
  const letters = [...text];
  let lo = 0, hi = letters.length;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (size(letters.slice(0, mid).join('') + L.cut) <= DETAILS_MOST) lo = mid; else hi = mid - 1; }
  return lo ? letters.slice(0, lo).join('') + L.cut : '';
}

/* The link that opens Google Calendar with the event filled in; the memo goes into its description. */
export function googleLink(e, nameOf, memo = '', L = LABELS.ja) {
  const w = when(e);
  const stamp = t => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const dates = w.allDay ? `${compact(w.start)}/${compact(w.end)}` : `${stamp(w.start)}/${stamp(w.end)}`;
  const q = new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates, details: describe(e, nameOf, fitMemo(e, nameOf, memo, L), L) });
  if (!w.allDay) { q.set('stz', 'Asia/Tokyo'); q.set('etz', 'Asia/Tokyo'); }
  if (place(e)) q.set('location', place(e));
  return 'https://calendar.google.com/calendar/r/eventedit?' + q.toString();
}

/* What of an event goes into a calendar, as one line: when the app remembers that an event was handed to
   Google Calendar, it can tell later that the event has changed since (a calendar entry made from a link
   is the reader's own and is not kept up to date). */
export const signature = e => [e.title, e.date, e.until || '', e.open || '', e.start || '', e.venue || ''].join('|') + (e.end ? '|' + e.end : '');
