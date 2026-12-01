/* own.mjs: events the reader writes in by hand. No network.

   The owner asked (2026-12-01) that an event can be added on the calendar's screen, and that the
   account it belongs to can be chosen among the favourites. Such an event is the reader's own: it is not
   read from a post, so there is no post to follow and nothing "as read" to go back to. It is changed
   by rewriting it, and taken away by deleting it. It is kept on the device, and in a backup.

     ownItem(v)                        an event of the reader's own as it is kept, or null
                                       { id, made, date, until, open, start, title, venue, pref, memo, h, at }
     newOwn(fields, now, today, taken)  a new one, with a number of its own
     ownKey(o)                         the name its marks are kept under (handed to a calendar, …)
     ownEvent(o)                       the event as the screens show it (the shape lib/merge.mjs gives)
     withOwn(events, own, today, out)  the events read and the reader's own, as one list in the screens'
                                       order; `out`: the favourites put out of sight (lower case) */
import { PREFS, prefOfPlace } from './places.mjs';
import { showDay } from './merge.mjs';

export const OWN_MOST = 300;
const HANDLE = /^[A-Za-z0-9_]{1,15}$/, DAYISH = /^\d{4}-\d{2}-\d{2}$/, CLOCKISH = /^([01]\d|2[0-3]):[0-5]\d$/, ID = /^\d{1,16}$/;
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const cut = (v, most) => (typeof v === 'string' ? [...v].slice(0, most).join('') : '');
const line = (v, most) => [...(typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim()].slice(0, most).join('').trim();
const day = v => (DAYISH.test(v || '') && !Number.isNaN(Date.parse(v + 'T00:00:00Z')) ? v : '');
const clock = v => (CLOCKISH.test(v || '') ? v : '');

/* What the reader wrote, put in order: a name on one line, a real day, times that are times, a
   prefecture that is one (or the one the place is in), a favourite's @name or none. Null when there is
   no name or no day: that is no event. */
export function fieldsOf(v) {
  if (!isObj(v)) return null;
  const title = line(v.title, 80), date = day(v.date);
  if (!title || !date) return null;
  const venue = line(v.venue, 60);
  return {
    date, until: day(v.until) > date ? v.until : '', open: clock(v.open), start: clock(v.start), title, venue,
    pref: PREFS.includes(v.pref) ? v.pref : v.pref === '' && 'pref' in v ? '' : prefOfPlace(venue),
    memo: cut(v.memo, 2000).replace(/\r\n?/g, '\n').trim(),
    h: HANDLE.test(v.h || '') ? v.h : '',
  };
}
export function ownItem(v) {
  const f = fieldsOf(v);
  if (!f || !ID.test(String(v.id == null ? '' : v.id))) return null;
  return { id: String(v.id), made: day(v.made) || f.date, ...f, at: Number.isFinite(v.at) && v.at > 0 ? v.at : 0 };
}
export function newOwn(fields, now = Date.now(), today = '', taken = []) {
  const f = fieldsOf(fields);
  if (!f) return null;
  let id = Math.floor(now);
  while (taken.includes(String(id))) id++;
  return { id: String(id), made: day(today) || f.date, ...f, at: now };
}
export const ownKey = o => `own${o.id}:${o.made}`;

export function ownEvent(o) {
  return {
    id: 'own' + o.id, own: o.id, ownKey: ownKey(o),
    date: o.date, until: o.until, open: o.open, start: o.start, title: o.title, auto: false,
    venue: o.venue, pref: o.pref, price: '', kind: '', ticket: '', link: '', memo: o.memo,
    acts: o.h ? [{ h: o.h, turn: '', post: '', at: '', text: '', read: '', pics: [], image: false, keys: [] }] : [],
  };
}

export function withOwn(events, own, today, out = new Set()) {
  const mine = (own || []).filter(o => o && (o.until || o.date) >= today && !(o.h && out.has(o.h.toLowerCase()))).map(ownEvent);
  return [...(events || []), ...mine].sort((a, b) => showDay(a, today).localeCompare(showDay(b, today))
    || (a.start || a.open || '99').localeCompare(b.start || b.open || '99') || a.title.localeCompare(b.title, 'ja'));
}

/* What is on the device and what a backup brings, as one: each event once, the later writing of it. */
export function joinOwn(mine, theirs) {
  const all = new Map();
  for (const o of [...(mine || []), ...(theirs || [])]) { const had = all.get(o.id); if (!had || (o.at || 0) > (had.at || 0)) all.set(o.id, o); }
  return [...all.values()].slice(0, OWN_MOST);
}
