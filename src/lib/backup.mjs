/* backup.mjs: everything the app keeps, as one file the reader can put wherever they like, and back.

   The app has no server, so nothing of the reader's is kept anywhere but on the device. A backup is the
   reader's own copy: the app writes a file, the phone asks where it should go (Files, a mail to
   oneself, a cloud folder the reader already uses), and the same file can be read back in on this or
   another device. No network here: only the shape of the file, and a careful look at a file that comes
   back, since a file from outside may hold anything.

     pack(state, now)      → the object that is written (JSON)
     unpack(text)          → { ok: true, data } | { ok: false, why: 'notjson' | 'format' | 'newer' }
     join(mine, theirs)    → the two as one: nothing of what is here is lost, the newer wins */

import { packList, unpackList } from './packed.mjs';
import { PREFS } from './places.mjs';
import { DAYS_BEFORE, isClock } from './reminders.mjs';
import { cleanName } from './names.mjs';
import { ownItem, joinOwn, hueOf, photosOf, OWN_MOST } from './own.mjs';

export const FORMAT = 'eventbook-backup';
export const VERSION = 1;
export const MAX_ACCOUNTS = 100;

const HANDLE = /^[A-Za-z0-9_]{1,15}$/, DAYISH = /^\d{4}-\d{2}-\d{2}$/, CLOCKISH = /^\d{2}:\d{2}$/;
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v, most) => (typeof v === 'string' ? [...v].slice(0, most).join('') : '');
const num = v => (Number.isFinite(v) && v > 0 ? v : 0);
const day = v => (DAYISH.test(v || '') ? v : '');
const time = v => (CLOCKISH.test(v || '') ? v : '');
const https = v => (/^https:\/\/[^\s"'<>]{1,600}$/i.test(String(v || '')) ? String(v) : '');
const picture = v => (/^https:\/\/pbs\.twimg\.com\/media\/[A-Za-z0-9_-]{6,40}[?.][^\s"'<>]{0,60}$/.test(String(v || '')) ? String(v) : '');

export const SETTINGS = {
  lang: ['ja', 'en'], weekStart: ['auto', 'sun', 'mon'], holidays: ['auto', 'jp', 'us', 'none'],
  /* The two reminders: on or off, how many days before the event's day, and the time of day. */
  eve: [false, true], eveDays: DAYS_BEFORE, eveAt: isClock,
  morning: [false, true], morningDays: DAYS_BEFORE, morningAt: isClock,
  /* The areas whose events are put out of sight: prefectures, each once. */
  areasOut: v => Array.isArray(v) && v.length <= PREFS.length && v.every((p, i) => PREFS.includes(p) && v.indexOf(p) === i),
};
/* The settings a file or the device may hold: what is not one of the choices is left out. */
export function settingsFrom(v) {
  const out = {};
  if (isObj(v)) for (const [k, choices] of Object.entries(SETTINGS)) if (typeof choices === 'function' ? choices(v[k]) : choices.includes(v[k])) out[k] = v[k];
  return out;
}

/* One announcement as the app keeps it ({ found, src }, lib/merge.mjs), or null. */
function item(v) {
  if (!isObj(v) || !isObj(v.found) || !isObj(v.src)) return null;
  const f = v.found, s = v.src;
  if (!day(f.date) || !HANDLE.test(s.h || '') || !str(f.title, 200)) return null;
  const found = {
    date: f.date, until: day(f.until) > f.date ? f.until : '', open: time(f.open), start: time(f.start), turn: time(f.turn),
    title: str(f.title, 200), auto: !!f.auto, venue: str(f.venue, 120), pref: str(f.pref, 8), price: str(f.price, 120), kind: str(f.kind, 30),
  };
  if (f.image) found.image = true;
  const post = /^https:\/\/x\.com\/[A-Za-z0-9_]{1,15}\/status\/\d{1,25}$/.test(s.post || '') ? s.post : '';
  /* text: the post's words, whole (extract.mjs MEMO_MOST); read: the words read off its picture, only
     where a picture was read (ocr.mjs READ_MOST). Both are what the memo of the event starts as. */
  const src = { h: s.h, post, at: str(s.at, 30), text: str(s.text, 1100), ticket: https(s.ticket), link: https(s.link), pics: (Array.isArray(s.pics) ? s.pics : []).map(picture).filter(Boolean).slice(0, 4) };
  if (typeof s.read === 'string') src.read = str(s.read, 700);
  return { found, src };
}
function cacheEntry(v) {
  if (!isObj(v)) return null;
  return {
    v: num(v.v), at: num(v.at), tried: num(v.tried), name: str(v.name, 100),
    /* (as many as the app keeps for an account, lib/merge.mjs KEEP_MOST: of more, the later ones) */
    list: unpackList(v.list).map(item).filter(Boolean).slice(-400),
    state: ['unread', 'locked', 'notfound'].includes(v.state) ? v.state : '', pending: [],
  };
}
const KEYISH = /^[A-Za-z0-9_]{1,25}:\d{4}-\d{2}-\d{2}$/;
/* A correction (lib/merge.mjs applyEdit): the name, day, times, place, prefecture and memo, and whether
   the event was put away. The two go together: a correction made before an event was put away stays. */
function edit(v) {
  if (!isObj(v)) return null;
  const out = { at: num(v.at) || Date.now() };
  for (const [k, most] of [['title', 80], ['venue', 60], ['memo', 2000]]) if (typeof v[k] === 'string') out[k] = str(v[k], most);
  if (v.pref === '' || PREFS.includes(v.pref)) out.pref = v.pref;
  if (day(v.date)) out.date = v.date;
  if (typeof v.until === 'string') out.until = day(v.until);
  for (const k of ['open', 'start']) if (typeof v[k] === 'string') out[k] = time(v[k]);
  if (v.hidden) out.hidden = true;
  /* (made one with another event by hand: the key of an announcement of that event) */
  if (typeof v.join === 'string' && KEYISH.test(v.join)) out.join = v.join;
  /* (parted from the others by hand: an event of its own) */
  if (v.apart === true) out.apart = true;
  return Object.keys(out).length > 1 ? out : null;
}
function marks(v, shape) {
  const out = {};
  if (isObj(v)) for (const [k, x] of Object.entries(v)) { const m = KEYISH.test(k) ? shape(x) : null; if (m) out[k] = m; }
  return out;
}

export function pack(state, now = Date.now(), appVersion = '') {
  const cache = {};
  for (const a of state.accounts || []) {
    const c = (state.cache || {})[String(a.h).toLowerCase()];
    if (c) cache[String(a.h).toLowerCase()] = { v: c.v, at: c.at, tried: c.tried, name: c.name, list: packList(c.list), state: c.state };
  }
  return {
    format: FORMAT, version: VERSION, exportedAt: new Date(now).toISOString(), app: appVersion,
    accounts: state.accounts || [], edits: state.edits || {}, settings: settingsFrom(state.settings), calendar: state.gcal || { sent: {}, later: {} }, cache,
    /* The events the reader wrote in by hand (lib/own.mjs). */
    own: state.own || [],
    /* The photos the reader chose as favourites' round pictures (lib/own.mjs photoOf): small ones. */
    pics: photosOf(state.pics, state.accounts || []),
  };
}

export function unpack(text) {
  let d = text;
  if (typeof text === 'string') { try { d = JSON.parse(text); } catch (e) { return { ok: false, why: 'notjson' }; } }
  if (!isObj(d) || d.format !== FORMAT) return { ok: false, why: 'format' };
  if (!(d.version >= 1) || d.version > VERSION) return { ok: false, why: 'newer' };
  const seen = new Set();
  const accounts = (Array.isArray(d.accounts) ? d.accounts : []).filter(a => isObj(a) && HANDLE.test(a.h || '') && !seen.has(a.h.toLowerCase()) && seen.add(a.h.toLowerCase()))
    /* label: the reader's own name for it; hidden: its events are put out of sight; own: an account of
       the reader's own (lib/own.mjs: never read; its name is the one typed, so one without a name is
       none); hue: the colour chosen for its round picture. */
    .filter(a => a.own !== true || cleanName(a.name))
    .slice(0, MAX_ACCOUNTS).map(a => ({ h: a.h, name: a.own === true ? cleanName(a.name) : str(a.name, 100), added: day(a.added), ...(cleanName(a.label) ? { label: cleanName(a.label) } : {}), ...(a.hidden === true ? { hidden: true } : {}),
      ...(a.own === true ? { own: true } : {}), ...(hueOf(a.hue) != null ? { hue: a.hue } : {}),
      /* group: the group it is a member of, by the name of the group's own account (lib/merge.mjs groupsOf) */
      ...(typeof a.group === 'string' && HANDLE.test(a.group) && a.group.toLowerCase() !== a.h.toLowerCase() ? { group: a.group.toLowerCase() }
        /* nogroup: the reader took it out of its group by hand: it is not put back by itself (lib/groups.mjs) */
        : a.nogroup === true ? { nogroup: true } : {}) }));
  const cache = {};
  if (isObj(d.cache)) for (const a of accounts) { const c = cacheEntry(d.cache[a.h.toLowerCase()]); if (c) cache[a.h.toLowerCase()] = c; }
  const cal = isObj(d.calendar) ? d.calendar : {};
  return {
    ok: true,
    data: {
      accounts, cache, edits: marks(d.edits, edit), settings: settingsFrom(d.settings),
      own: (Array.isArray(d.own) ? d.own : []).map(ownItem).filter(Boolean).slice(0, OWN_MOST),
      pics: photosOf(d.pics, accounts),
      gcal: { sent: marks(cal.sent, x => (isObj(x) && num(x.at) ? { at: x.at, sig: str(x.sig, 400) } : null)), later: marks(cal.later, x => (num(x) ? x : null)) },
    },
  };
}

/* What is on the device and what a file brings, as one. Accounts: those here first, then the file's, a
   hundred at most. What was read of an account: the later reading. A correction: the later one.
   Settings stay as they are here. Returns the new state and how much was added. */
export function join(mine, theirs) {
  const key = h => String(h).toLowerCase();
  const accounts = [...(mine.accounts || [])];
  let added = 0;
  for (const a of theirs.accounts || []) {
    if (accounts.some(x => key(x.h) === key(a.h)) || accounts.length >= MAX_ACCOUNTS) continue;
    accounts.push(a); added++;
  }
  const cache = { ...(mine.cache || {}) };
  for (const a of accounts) {
    const k = key(a.h), theirsC = (theirs.cache || {})[k];
    if (theirsC && (!cache[k] || (theirsC.at || 0) > (cache[k].at || 0))) cache[k] = theirsC;
  }
  const newer = (a, b, at) => { const out = { ...a }; for (const [k, v] of Object.entries(b || {})) if (!out[k] || at(v) > at(out[k])) out[k] = v; return out; };
  const edits = newer(mine.edits || {}, theirs.edits, v => (v && v.at) || 0);
  const gcal = {
    sent: newer((mine.gcal || {}).sent || {}, (theirs.gcal || {}).sent, v => (v && v.at) || 0),
    later: newer((mine.gcal || {}).later || {}, (theirs.gcal || {}).later, v => v || 0),
  };
  /* A favourite's photo: the one here stays; a file brings one where there is none. */
  const pics = { ...photosOf(theirs.pics, accounts), ...photosOf(mine.pics, accounts) };
  return { accounts, cache, edits, gcal, own: joinOwn(mine.own, theirs.own), pics, added, corrections: Object.keys(edits).length - Object.keys(mine.edits || {}).length };
}
