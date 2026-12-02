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
                                       order; `out`: the favourites put out of sight (lower case)

   Whose such an event is, can be typed too (the owner asked for it, 2026-12-01): a name typed in place
   of a favourite chosen becomes an account of the reader's own, kept among the favourites and chosen
   like them from then on. It is no account of X, and nothing is ever read for it.

     newAccount(name, now, today, taken)  such an account: { h, name, added, own: true }, or null
     HUES, hueOf(v)                       the colours offered for its round picture, and a colour kept

   A favourite's round picture, of X or the reader's own, is the reader's to change (the owner asked for
   it, 2026-12-01): its colour, or a photo chosen on the device.

     photoOf(v)                 a photo as it is kept (a small JPEG written as a data: address), or ''
     fitPhoto(w, h, view)       what of a photo stands in the round frame, as it was moved and enlarged
     fewOf(list, most)          the round pictures shown where there is little room: the first few
     photosOf(pics, accounts)   the photos of these accounts, by their names in small letters */
import { PREFS, prefOfPlace } from './places.mjs';
import { showDay } from './merge.mjs';
import { cleanName } from './names.mjs';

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
    date, until: day(v.until) > date ? v.until : '', open: clock(v.open), start: clock(v.start), end: clock(v.end), title, venue,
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

/* An account of the reader's own. It is kept with the favourites, so it has a name of their shape
   (`me_` and a number of its own, in letters: nobody types it, and it is never shown), beside the name
   the reader typed, which is the one shown. `own` says that it is not X's: it is never read. */
export function newAccount(name, now = Date.now(), today = '', taken = []) {
  const shown = cleanName(name);
  if (!shown) return null;
  const used = new Set((taken || []).map(x => String(x).toLowerCase()));
  let n = Math.floor(now);
  while (used.has('me_' + n.toString(36))) n++;
  return { h: 'me_' + n.toString(36), name: shown, added: day(today), own: true };
}
/* The colour of an account's round picture, when the reader chose one: a hue (the picture's letter
   stays white on it). The ones offered, round the circle of colours. */
export const HUES = [0, 24, 42, 85, 140, 172, 196, 216, 244, 272, 300, 330];
export const hueOf = v => (Number.isInteger(v) && v >= 0 && v < 360 ? v : null);

/* A photo as a favourite's round picture. The reader chooses it on the device; it is made small there
   (app/dom.mjs photoCut: the square the reader fitted, `PHOTO_SIDE` dots wide, as a JPEG) and kept with the
   app's other pieces as a data: address. Only such an address is a photo here: whatever names another
   place, or is no JPEG, or is longer than a small picture can be, is none. */
export const PHOTO_SIDE = 128, PHOTO_MOST = 40000;
export const photoOf = v => (typeof v === 'string' && v.length <= PHOTO_MOST && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v) ? v : '');
/* A photo is fitted into the round frame before it is kept (the owner asked for it, 2026-12-01): moved,
   and enlarged. What stands in the frame is a square cut out of the photo: its middle (x, y, in the
   photo's own dots) and how much the photo is enlarged (1: its shorter side fills the frame; PHOTO_ZOOM
   at most). The square never reaches past the photo's edge: a photo moved too far stops there.
   → { zoom, cut (the square's side), x, y } */
export const PHOTO_ZOOM = 5;
export function fitPhoto(w, h, view) {
  const num = (v, otherwise) => (Number.isFinite(v) ? v : otherwise), at = view || {};
  const zoom = Math.min(PHOTO_ZOOM, Math.max(1, num(at.zoom, 1))), cut = Math.min(w, h) / zoom;
  const within = (v, most) => Math.min(most - cut / 2, Math.max(cut / 2, v));
  return { zoom, cut, x: within(num(at.x, w / 2), w), y: within(num(at.y, h / 2), h) };
}
/* Where there is room for a few round pictures only (under a day's number of events): the first of them,
   as many as fit, and nothing in the place of the others (the owner, 2026-12-02: three at most in a day
   of the calendar, and no "…"; before, one fewer and "…" when there were more). */
export function fewOf(list, most = 3) {
  return Array.isArray(list) ? list.slice(0, Math.max(0, most)) : [];
}
export function photosOf(pics, accounts) {
  const out = {};
  if (!isObj(pics)) return out;
  for (const a of accounts || []) { const k = String(a.h).toLowerCase(), v = photoOf(pics[k]); if (v) out[k] = v; }
  return out;
}

export function ownEvent(o) {
  return {
    id: 'own' + o.id, own: o.id, ownKey: ownKey(o),
    date: o.date, until: o.until, open: o.open, start: o.start, end: o.end || '', title: o.title, auto: false,
    venue: o.venue, pref: o.pref, price: '', kind: '', ticket: '', link: '', memo: o.memo,
    acts: o.h ? [{ h: o.h, turn: '', post: '', at: '', text: '', read: '', pics: [], image: false, keys: [] }] : [],
  };
}

/* `groups` (lib/merge.mjs groupsOf): an event written in for a group's own account has the group's members
   in it, as an event the group's own account announced has (they are shown, and have no words in it). */
export function withOwn(events, own, today, out = new Set(), groups = null) {
  const mine = (own || []).filter(o => o && (o.until || o.date) >= today && !(o.h && out.has(o.h.toLowerCase()))).map(ownEvent);
  for (const e of groups && groups.size ? mine : []) {
    const h = e.acts[0] ? e.acts[0].h.toLowerCase() : '', g = h && groups.get(h);
    if (g && g.main.toLowerCase() === h) for (const m of g.members) e.acts.push({ h: m, turn: '', post: '', at: '', text: '', read: '', pics: [], image: false, keys: [], member: true });
  }
  return [...(events || []), ...mine].sort((a, b) => showDay(a, today).localeCompare(showDay(b, today))
    || (a.start || a.open || '99').localeCompare(b.start || b.open || '99') || a.title.localeCompare(b.title, 'ja'));
}

/* What is on the device and what a backup brings, as one: each event once, the later writing of it. */
export function joinOwn(mine, theirs) {
  const all = new Map();
  for (const o of [...(mine || []), ...(theirs || [])]) { const had = all.get(o.id); if (!had || (o.at || 0) > (had.at || 0)) all.set(o.id, o); }
  return [...all.values()].slice(0, OWN_MOST);
}
