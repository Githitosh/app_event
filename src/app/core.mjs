/* core.mjs: what the app knows, how it is kept on the device, and how accounts are read.

   Name an X account (a singer, an actor, a comedian, an idol: anybody) and its events show, read fresh;
   accounts kept as favourites (a hundred at most) show together.

   The app is its own files: the screens, the code and the engine that reads pictures are all inside it,
   so it starts and shows what it keeps with no connection at all. It connects to three hosts only, and
   only to read: the two readers of X (lib/readers.mjs) for the posts of the accounts somebody named,
   and X's own picture host for the pictures of those posts, which are fetched only to have their letters
   read (no picture of X's is shown). The Content-Security-Policy of index.html holds it to that. The events are read from the posts' words here (lib/extract.mjs); the letters in a
   picture are read on this device (vendor/tesseract), one picture at a time, each picture once.

   Everything is kept on the device (lib/store.mjs, app/native.mjs) and nowhere else: there is no server. */
import { readAccount, ReadFailed, picture, portrait } from '../lib/readers.mjs';
import { announcements, mergeAll, memoOf, carryOver, showDay, picturePosts, editKey, trimPast, groupsOf, amended, noticesOf, RULES, PAST_DAYS } from '../lib/merge.mjs';
import { PREPARATIONS, LARGER, prepare, mergeReadings, picturesSay, waysFor, enoughFor } from '../lib/ocr.mjs';
import { words, langOf, kindWord, prefWord } from '../lib/i18n.mjs';
import { writer, regionOf, weekStartOf } from '../lib/dates.mjs';
import { aboutOf, nearOf, moreNear, guessGroups, listed, moved, relatedTo, findAccounts } from '../lib/groups.mjs';
import { holidayOn } from '../lib/holidays.mjs';
import { createStore } from '../lib/store.mjs';
import { settingsFrom } from '../lib/backup.mjs';
import { packList, unpackList } from '../lib/packed.mjs';
import { plan } from '../lib/reminders.mjs';
import { over, endOf } from '../lib/calendar.mjs';
import { cleanName } from '../lib/names.mjs';
import { PREFS } from '../lib/places.mjs';
import { ownItem, newOwn, fieldsOf, ownKey, withOwn, newAccount, hueOf, photoOf, photosOf, fitPhoto, PHOTO_SIDE, PHOTO_MOST, OWN_MOST } from '../lib/own.mjs';
import { photoOpen, photoCut } from './dom.mjs';
import * as native from './native.mjs';

const FIRST_PAGES = 2;           // a first read goes about forty posts back; later reads take the latest twenty
const TTL = 30 * 60e3;           // an account read less than half an hour ago is not read again by itself
const RETRY = 5 * 60e3;          // an account that could not be read is left alone for five minutes
const PARALLEL = 2, GAP = 500;   // two at a time, half a second between two reads
const PICTURES = 80;             // pictures whose letters are read in one visit, at most
/* The posts whose pictures were read are remembered, so that a picture is read once (the owner,
   2026-12-02: 「一度読み取り掲載したものは、更新の時、再度同じ投稿をこうしんしなくていい。かなり重くなる」).
   Four thousand of them: with many favourites the four hundred of before were forgotten in turn, and
   read again. */
const SEEN_MOST = 4000;
export const REMINDERS = 48;     // reminders the phone is asked to keep (an iPhone keeps 64 at most)
const DAY = 86400e3, JST = 9 * 3600e3;
export const QUERY = new URLSearchParams(location.search);
export const DEMO = QUERY.has('demo');
/* The app's version, written in by the build (scripts/build.mjs, from package.json). */
export const VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';

/* ---------- small things ---------- */
export const todayIso = () => new Date(Date.now() + JST).toISOString().slice(0, 10);
const ms = iso => Date.parse(iso + 'T00:00:00Z');
export const addDays = (iso, n) => new Date(ms(iso) + n * DAY).toISOString().slice(0, 10);
export const dow = iso => new Date(ms(iso)).getUTCDay();
export const fold = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[\s・\-_.,'’!?()「」『』【】[\]~〜:/|&+#@]+/g, '');
export const httpsOnly = u => (/^https:\/\/[^\s"'<>]+$/i.test(String(u || '')) ? String(u) : '');
export const xPost = u => (/^https:\/\/x\.com\/[A-Za-z0-9_]{1,15}\/status\/\d+$/.test(String(u || '')) ? u : '');
export const key = hdl => String(hdl).toLowerCase();
const sleep = t => new Promise(r => setTimeout(r, t));

/* ---------- what the app knows ----------
   accounts   the favourites, in the order they were added: [{ h, name, added }]
              (label: the reader's name for it; hidden: its events are out of sight; own: an account of
              the reader's own, typed where an event is written in and never read; hue: its colour)
   cache      what was read of each: { [name in small letters]: { at, tried, name, list, state } }
              list = [{ found, src }] (lib/merge.mjs), state = '' | 'unread' | 'locked' | 'notfound'
   edits      what the reader corrected or put away by hand, by announcement (lib/merge.mjs applyEdit)
   seen       what was read in the pictures of a post, by the post's id: { v, at, items } (a picture is read once)
   settings   lang 'ja' | 'en', weekStart, holidays, and the two reminders: eve, morning (on or off), each
              with its days before the event (…Days) and its time of day (…At) (lib/backup.mjs SETTINGS);
              areasOut: the areas (prefectures) whose events are put out of sight
   agreed     the day the reader agreed to the terms ('' before): nothing is read from outside until then
   gcal       sent:  { [announcement key]: { at, sig } }  handed to Google Calendar, and as what
              later: { [announcement key]: at }           asked for while offline, to hand over later */
export const S = {
  accounts: [], cache: {}, events: [], today: todayIso(), day: '', look: null, note: '', reopen: '',
  edits: {}, seen: {}, agreed: '', gcal: { sent: {}, later: {} },
  own: [],          // the events the reader wrote in by hand (lib/own.mjs)
  pics: {},         // the photos the reader chose as favourites' round pictures, by name in small letters (lib/own.mjs photoOf)
  faces: {},        // the favourites' own pictures on X, small: { [name]: { from (its address), pic, done, tried } }
  settings: { lang: 'ja', weekStart: 'mon', holidays: 'jp', eve: false, eveDays: 1, eveAt: '20:00', morning: false, morningDays: 0, morningAt: '08:00', areasOut: [] },
  online: true, unsaved: false, reminders: { state: '', count: 0 },
  calDay: '', calMonth: '',
};
/* What the screens are told when something changes (app/main.mjs sets them). */
export const hooks = { status: () => {}, redraw: () => {}, route: () => {}, shell: () => {} };
/* Where the app is: the address of the screen that is up. */
export const nav = { lastPath: null, lastHash: null };

/* ---------- the language, and the calendar that goes with it ---------- */
export let t = words('ja');
export let W = writer('ja');
export function setLang(lang) {
  S.settings.lang = langOf(lang);
  t = words(S.settings.lang);
  W = writer(S.settings.lang);
  document.documentElement.lang = S.settings.lang;
  document.title = t('app.name');
}
export const lang = () => S.settings.lang;
export const region = () => regionOf(S.settings.holidays);
export const weekStart = () => weekStartOf(S.settings.weekStart);
/* The holiday a day is, by the calendar in use, in the language in use ('' when it is none). */
export function holidayName(iso, short) {
  const r = region();
  const hol = r === 'none' ? null : holidayOn(iso, r);
  return hol ? hol[S.settings.lang + (short ? 'Short' : '')] : '';
}
export const wdClass = iso => (dow(iso) === 6 ? 'sat' : dow(iso) === 0 ? 'sun' : '') + (holidayName(iso) ? ' hol' : '');
/* The fixed words the app gives an event, in the language in use. */
export const kindOf = e => kindWord(e.kind, S.settings.lang);
/* A prefecture as it is shown: 東京, 神奈川, 大阪, without 都, 府 or 県 (the owner's choice; 北海道 as it
   is), Tokyo in English. Kept whole everywhere else (what is stored, the place sent to a calendar). */
export const prefShown = p => (S.settings.lang === 'en' ? prefWord(p, 'en') : p === '北海道' ? p : String(p || '').replace(/[都府県]$/, ''));
/* The memo of an event: the reader's own words, else the words it was read from (lib/merge.mjs). */
export const memoFor = e => memoOf(e, nameOf);
export const titleOf = e => (e.auto ? kindWord(e.title, S.settings.lang) : e.title);

/* ---------- kept on the device ---------- */
const store = createStore(native.backend, () => { if (!S.unsaved) { S.unsaved = true; hooks.status(); } });
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
export async function restore() {
  const [settings, agreed] = await Promise.all([store.get('settings', {}), store.get('agreed', '')]);
  Object.assign(S.settings, settingsFrom(settings));
  S.agreed = typeof agreed === 'string' ? agreed : '';
  setLang(S.settings.lang);
  if (DEMO) { Object.assign(S, sample()); return; }
  const [accounts, edits, gcal, seen, own, pics, faces] = await Promise.all([store.get('accounts', []), store.get('edits', {}), store.get('gcal', {}), store.get('seen', {}), store.get('own', []), store.get('pics', {}), store.get('faces', {})]);
  /* The reader's own events; one that ended a year ago is let go, as the events read are (the days
     gone by are kept for the calendar: lib/merge.mjs PAST_DAYS). */
  const since = addDays(S.today, -PAST_DAYS);
  S.own = (Array.isArray(own) ? own : []).map(ownItem).filter(o => o && (o.until || o.date) >= since).slice(0, OWN_MOST);
  S.accounts = (Array.isArray(accounts) ? accounts : []).filter(x => x && /^[A-Za-z0-9_]{1,15}$/.test(x.h));
  for (const a of S.accounts) {
    const label = cleanName(a.label); if (label) a.label = label; else delete a.label;
    if (a.own !== true) delete a.own;
    if (hueOf(a.hue) == null) delete a.hue;
    if (typeof a.group !== 'string' || !/^[A-Za-z0-9_]{1,15}$/.test(a.group) || key(a.group) === key(a.h)) delete a.group; else a.group = key(a.group);
    if (a.nogroup !== true || a.group) delete a.nogroup;
  }
  S.pics = photosOf(pics, S.accounts);
  S.faces = {};
  for (const a of S.accounts) { const f = !a.own && faceOf(obj(faces)[key(a.h)]); if (f) S.faces[key(a.h)] = f; }
  S.edits = obj(edits); S.seen = obj(seen);
  /* (each post's words are written down once: lib/packed.mjs) */
  for (const [k, v] of Object.entries(S.seen)) { if (v && typeof v === 'object') v.items = unpackList(v.items); else delete S.seen[k]; }
  S.gcal = { sent: obj(obj(gcal).sent), later: obj(obj(gcal).later) };
  S.cache = {};
  await Promise.all(S.accounts.map(async a => { const c = await store.get('cache/' + key(a.h), null); if (c && typeof c === 'object' && !Array.isArray(c)) S.cache[key(a.h)] = { ...c, list: unpackList(c.list) }; }));
}
export function save() {
  /* The sample keeps nothing but the settings (the language chosen while looking at it). */
  store.set('settings', S.settings);
  if (DEMO) return;
  store.set('agreed', S.agreed);
  store.set('accounts', S.accounts);
  for (const a of S.accounts) if (S.cache[key(a.h)]) store.set('cache/' + key(a.h), { ...S.cache[key(a.h)], list: packList(S.cache[key(a.h)].list) });
  /* (Which posts' pictures were read: kept long, so that none is read twice: SEEN_MOST.) */
  const newest = Object.entries(S.seen).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, SEEN_MOST);
  store.set('seen', Object.fromEntries(newest.map(([id, k]) => [id, { ...k, items: packList(k.items) }])));
  /* A correction is kept for two hundred days: its event is long over by then. So are the calendar marks. */
  /* (And as long as its event is kept for the calendar: a correction, or an event put away, must not
     come undone while the event can still be seen there. The day is the one in the mark's name, or the
     day the event was corrected to; an event of the reader's own keeps its marks while it is kept.) */
  const old = v => !v || Date.now() - ((typeof v === 'number' ? v : v.at) || 0) > 200 * DAY;
  const since = addDays(S.today, -PAST_DAYS), mine = new Set(S.own.map(ownKey));
  const shown = (k, v) => mine.has(k) || [(/:(\d{4}-\d{2}-\d{2})$/.exec(k) || [])[1], v && v.date, v && v.until].some(d => typeof d === 'string' && d >= since);
  for (const [k, v] of Object.entries(S.edits)) if (old(v) && !shown(k, v)) delete S.edits[k];
  for (const part of [S.gcal.sent, S.gcal.later]) for (const [k, v] of Object.entries(part)) if (old(v) && !shown(k, v)) delete part[k];
  store.set('edits', S.edits);
  store.set('gcal', S.gcal);
  store.set('own', S.own);
  store.set('pics', S.pics);
  store.set('faces', S.faces);
}
/* Answers when what was handed over is on the device (before the app goes to the back). */
export const saved = () => store.flush();
/* Everything gone from the device: as on the first day. */
export async function wipe() {
  await store.flush();
  await native.wipe();
  await native.reminders.replace([]).catch(() => {});
}

export const has = hdl => S.accounts.some(a => key(a.h) === key(hdl));
/* A favourite's name as it is shown: the reader's own (`label`: written in the favourites, emoji and all;
   the owner asked for it, 2026-12-01), else the name X gives (`name`, read again with the posts), else
   its @name. Everything that shows a favourite's name asks here. */
export const shownName = a => (a ? a.label || a.name || '@' + a.h : '');
export const nameOf = hdl => { const a = S.accounts.find(x => key(x.h) === key(hdl)); return (a && (a.label || a.name)) || (S.look && key(S.look.h) === key(hdl) && S.look.name) || '@' + hdl; };
/* The name X gives a favourite, whatever the reader calls it (an event is still found by it). */
export const givenName = hdl => (S.accounts.find(a => key(a.h) === key(hdl)) || {}).name || '';
/* The reader's own name for a favourite; none, or the same as X's, and X's name is shown again. */
export function rename(hdl, label) {
  const a = S.accounts.find(x => key(x.h) === key(hdl));
  if (!a) return '';
  const v = cleanName(label);
  /* An account of the reader's own has no other name than the one written: an empty one changes nothing. */
  if (a.own) { if (v) a.name = v; }
  else if (v && v !== a.name) a.label = v; else delete a.label;
  rebuild(); save();
  return a.own ? a.name : a.label || '';
}
/* An account of the reader's own (the owner asked for it, 2026-12-01): a name typed where an event is
   written in by hand (lib/own.mjs newAccount). It is among the favourites, so that it can be chosen from
   then on, put out of sight, renamed and taken out as they are; but it is no account of X: nothing is
   ever read for it (refresh, read), and it has no page on X. The colour of its round picture is the
   reader's to choose, in the favourites. */
export const isOwn = hdl => S.accounts.some(a => a.own && key(a.h) === key(hdl));
export const hueFor = hdl => { const a = S.accounts.find(x => key(x.h) === key(hdl)); return a ? hueOf(a.hue) : null; };
export function paint(hdl, hue) {
  const a = S.accounts.find(x => key(x.h) === key(hdl));
  if (!a) return;
  if (hueOf(hue) == null) delete a.hue; else a.hue = hue;
  save();
}
/* A favourite's round picture can be a photo (the owner asked for it, 2026-12-01, for every favourite):
   one the reader chose on the device, fitted and made small there (dom.mjs photoOpen, photoCut) and kept on the device with
   the app's other pieces. Nothing but such a small picture is kept as one (lib/own.mjs photoOf); no
   photo, and the round is the first letter on its colour again. */
export const photoFor = hdl => S.pics[key(hdl)] || '';
/* ---------- the favourites' own pictures on X ----------
   A favourite of X has, at first, the account's own picture on X as its round picture (the owner asked
   for it, 2026-12-02). Its address comes with the account's posts (lib/readers.mjs portrait(): nothing
   but X's picture host for such pictures). The picture is fetched once, made small on the device as a
   photo the reader chose is (dom.mjs), and kept on the device; it is fetched again only when the account
   has another picture on X (another address), and, when it could not be had, a day later. Nothing is
   shown from another site's address, and the page works with no connection as before. The reader's own
   photo, or a colour the reader chose, stands in its place (views.mjs avatar). An account of the
   reader's own has none: it is no account of X. */
const faceOf = v => (v && typeof v === 'object' && typeof v.from === 'string' && portrait(v.from) === v.from
  ? { from: v.from, pic: photoOf(v.pic), done: v.done === true && !!photoOf(v.pic), tried: Number.isFinite(v.tried) ? v.tried : 0 } : null);
export const faceFor = hdl => { const f = S.faces[key(hdl)]; return (f && f.pic) || ''; };
const faceJobs = [], facing = new Map();
let faceBusy = false;
function wantFace(hdl, url) {
  const from = portrait(url);
  if (DEMO || !S.agreed || !from || !has(hdl) || isOwn(hdl)) return;
  const had = S.faces[key(hdl)];
  if (had && had.from === from && (had.done || Date.now() - (had.tried || 0) < DAY)) return;
  if (!faceJobs.some(j => key(j.h) === key(hdl))) faceJobs.push({ h: hdl, from });
  fetchFaces();
}
/* One account's picture, fetched and made small. Only an address that readers.mjs made is asked for.
   What was kept before stays when the picture cannot be had. (One fetch for an account at a time: who
   asks while it is on the way gets the same answer.) */
function fetchFace(hdl, from) {
  const k = key(hdl);
  if (facing.has(k)) return facing.get(k);
  const going = (async () => {
    if (portrait(from) !== from) return '';
    let pic = '';
    try {
      const res = await fetch(from, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
      const got = res.ok ? await photoOpen(await res.blob()) : null;
      if (got) pic = photoCut(got, fitPhoto(got.w, got.h), PHOTO_SIDE, PHOTO_MOST);
    } catch (e) { /* not this time: the picture kept before stays, and it is asked for again in a day */ }
    if (!has(hdl)) return '';
    const had = S.faces[k];
    S.faces[k] = pic ? { from, pic, done: true, tried: Date.now() } : { from, pic: (had && had.pic) || '', done: false, tried: Date.now() };
    save();
    if (pic) { dirty.now = true; hooks.redraw(false); }
    return pic;
  })().finally(() => facing.delete(k));
  facing.set(k, going);
  return going;
}
/* One at a time, and nothing while the phone has no connection (the pictures still wanted are asked
   for when it is back: picturesWaiting). */
async function fetchFaces() {
  if (faceBusy) return;
  faceBusy = true;
  try {
    while (faceJobs.length && S.online) {
      const job = faceJobs.shift();
      if (!has(job.h)) continue;
      await fetchFace(job.h, job.from);
      if (faceJobs.length) await sleep(GAP);
    }
  } finally { faceBusy = false; }
}
/* The account's picture as X has it now, at once: for the reader who asks for it (「Xから取得」 in the
   box of a favourite's name and icon; the account was read just before, so the address is the newest).
   Answers when the picture is on the device, or could not be had. */
export async function faceNow(hdl) {
  const k = key(hdl), from = portrait((S.cache[k] || {}).face);
  if (DEMO || !S.agreed || !from || !has(hdl) || isOwn(hdl)) return;
  const had = S.faces[k];
  if (had && had.from === from && had.done && !facing.has(k)) return;
  const waiting = faceJobs.findIndex(j => key(j.h) === k);
  if (waiting >= 0) faceJobs.splice(waiting, 1);
  await fetchFace(hdl, from);
}
export function setPhoto(hdl, photo) {
  if (!has(hdl)) return;
  const v = photoOf(photo);
  if (v) S.pics[key(hdl)] = v; else delete S.pics[key(hdl)];
  save();
}
export const listOf = hdl => { const c = S.cache[key(hdl)]; return c && Array.isArray(c.list) ? c.list : []; };
/* Groups among the favourites (the owner asked for them, 2026-12-02): a group's own account of X, and its
   members, each a favourite too (`group` on a member: the group's own account, by its name in small
   letters; lib/merge.mjs groupsOf says who is in which, and mergeAll what that does to the events).
   `groupsNow()`: { [the group's own account]: [its members] }, as kept. `setGroups(next)`: the same
   shape, kept in place of what was there: an account is a member of one group at most, a group's own
   account is no member, and nobody is in a group of the reader's own making or of themselves. */
/* The favourites as they are listed (the owner asked for it, 2026-12-02): the accounts in the reader's
   order, the groups' own accounts apart from them (lib/groups.mjs listed). That order says who stands
   first where several favourites stand together: `inOrder(list)` puts a list of them (an event's
   accounts; `of`: how one of the list tells its account's name) into it, the reader's first favourite
   first; what is no favourite comes after them, as it stood. `moveAccount`: one of them moved among
   its like ('up', 'down', 'top'). */
export const listedNow = () => listed(S.accounts);
/* What the device knows of the favourites, for the screen where an account is added (the owner asked
   for it, 2026-12-02): a word is looked for among them and the accounts their own words name
   (`foundFor`), and a favourite is chosen to see who goes with it (`relatedOf`): lib/groups.mjs. Nothing
   is asked outside for either: an account listed there is read when the reader adds it, not before. */
const known = () => S.accounts.map(a => ({ h: a.h, name: a.name, shown: shownName(a), about: (S.cache[key(a.h)] || {}).about, near: (S.cache[key(a.h)] || {}).near, own: a.own, group: a.group }));
const addable = x => x.fav || namesIn('@' + x.h).length === 1;
export const foundFor = words => findAccounts(known(), words).filter(addable);
export const relatedOf = hdl => relatedTo(known(), hdl).filter(addable);
export function inOrder(list, of = x => x.h) {
  const rank = new Map(listed(S.accounts).all.map((a, i) => [key(a.h), i]));
  const at = x => { const r = rank.get(key(of(x))); return r == null ? 1e9 : r; };
  return [...(list || [])].sort((a, b) => at(a) - at(b));
}
export function moveAccount(hdl, how) {
  S.accounts = moved(S.accounts, hdl, how);
  rebuild(); save();
}
export function groupsNow() {
  const out = {};
  for (const a of S.accounts) if (a.group && has(a.group)) (out[key(a.group)] || (out[key(a.group)] = [])).push(key(a.h));
  return out;
}
/* A favourite's group is set by itself when the accounts say so of themselves on X (the owner asked for
   it, 2026-12-02; lib/groups.mjs tells it from their names and their own words): when an account
   becomes a favourite, and whenever a favourite is read. Only an account that is in no group is given
   one: what the reader set by hand stays as it is, and an account the reader took out of its group
   (`nogroup`) is not put back. Nothing is taken out of a group here. → whether anything was set. */
function autoGroups(hdl) {
  if (DEMO) return false;
  /* (an account of the reader's own goes by the name it is shown under: it has no other) */
  const told = guessGroups(S.accounts.map(a => ({ h: a.h, name: a.own ? shownName(a) : a.name, about: (S.cache[key(a.h)] || {}).about, own: a.own, group: a.group, fixed: a.nogroup })), hdl);
  let set = false;
  for (const a of S.accounts) { const g = told[key(a.h)]; if (g && !a.group && has(g)) { a.group = g; set = true; } }
  return set;
}
/* (What the box of the groups is saved with. An account taken out of its group there is marked
   (`nogroup`), so that it is not put back by itself; put into a group, the mark is gone.)
   `fresh`: { name, members }: a group made there by typing its name (the owner asked for it, 2026-12-02:
   a group is made here too, not only from an account of X). The name typed is an account of the reader's
   own, kept among the favourites as a name typed for an event is (`whose`); a name a favourite is shown
   under already is that favourite. */
export function setGroups(next, fresh = null) {
  next = { ...(next || {}) };
  if (fresh && cleanName(fresh.name) && Array.isArray(fresh.members) && fresh.members.length) {
    const hdl = whose({ who: fresh.name });
    if (hdl) next[key(hdl)] = [...(Array.isArray(next[key(hdl)]) ? next[key(hdl)] : []), ...fresh.members];
  }
  const of = new Map(), mains = new Set();
  for (const [main, members] of Object.entries(next)) {
    const m = S.accounts.find(a => key(a.h) === key(main));
    if (!m || !Array.isArray(members) || !members.length) continue;
    mains.add(key(main));
    for (const h of members) if (has(h) && key(h) !== key(main) && !of.has(key(h))) of.set(key(h), key(main));
  }
  for (const a of S.accounts) {
    const g = !mains.has(key(a.h)) && of.get(key(a.h)), had = !!a.group && has(a.group);
    if (g && mains.has(g)) { a.group = g; delete a.nogroup; } else { delete a.group; if (had) a.nogroup = true; }
  }
  rebuild(); save();
}
/* A favourite can be put out of sight (the owner asked for it, 2026-12-01): it stays a favourite and is
   still read, but its events are left out of every list, of the calendar and of the reminders, until it
   is shown again. An event that another favourite announced too stays, under that one's name. */
export function rebuild() {
  const out = new Set(S.accounts.filter(a => a.hidden).map(a => key(a.h)));
  /* An area put out of sight (the owner asked for it, 2026-12-01): its events are left out as a
     favourite's are, of every list, of the calendar and of the reminders. */
  const away = new Set(S.settings.areasOut || []);
  /* An event of the reader's own that was put away (edits, under its own key) is left out too. */
  const own = S.own.filter(o => !(S.edits[ownKey(o)] || {}).hidden);
  const groups = groupsOf(S.accounts);
  /* What is to come: an event whose end has passed is over, and is in no list but the calendar's (the
     owner, 2026-12-03: 「終了時刻過ぎたら今日のところには掲載しないで」; with no end time written it is
     an hour long: lib/calendar.mjs). */
  const now = Date.now();
  S.events = withOwn(mergeAll(S.accounts.filter(a => !a.hidden).map(a => listOf(a.h)), S.today, S.edits, groups), own, S.today, out, groups).filter(e => !away.has(e.pref) && !over(e, now));
  gone = null;
  remindSoon();
}
/* The next moment at which the screens are no longer right: an event to come is over, or the day in
   Japan changes (main.mjs draws them again then, at a quiet moment). */
export function nextTurn(now = Date.now()) {
  const midnight = Date.parse(addDays(todayIso(), 1) + 'T00:00:00Z') - JST;
  return Math.min(midnight, ...S.events.map(endOf).filter(t => t > now));
}
/* The events that are over (the owner asked for it, 2026-12-02: the calendar keeps the days gone by):
   the days gone by, and what of today is over already (2026-12-03). They are in no list but the
   calendar's: S.events is what is to come. Made when the calendar asks for them, once for each time the
   events are made anew; with the same corrections, and without what was put away or out of sight, as
   the events to come. */
let gone = null;
export function pastEvents() {
  if (gone) return gone;
  const out = new Set(S.accounts.filter(a => a.hidden).map(a => key(a.h))), away = new Set(S.settings.areasOut || []);
  const own = S.own.filter(o => !(S.edits[ownKey(o)] || {}).hidden), since = addDays(S.today, -PAST_DAYS);
  const groups = groupsOf(S.accounts);
  gone = withOwn(mergeAll(S.accounts.filter(a => !a.hidden).map(a => listOf(a.h)), since, S.edits, groups), own, since, out, groups)
    /* (what is not among the events to come: its day is gone by, or its end has passed. 「23:59 夜食」 is
       yesterday's from midnight on, though its hour is not over yet.) */
    .filter(e => ((e.until || e.date) < S.today || over(e)) && !away.has(e.pref));
  return gone;
}
/* The events put away by hand, each once (an event that two favourites announced is kept under two
   keys; the settings' list of them counts in the same way). And all of them brought back at once: what
   was corrected in them stays. */
export function putAwayCount() {
  const read = new Map();
  for (const a of S.accounts) for (const it of listOf(a.h)) read.set(editKey(it.found, it.src), it);
  const mine = new Map(S.own.map(o => [ownKey(o), o]));
  const seen = new Set();
  for (const [k, ed] of Object.entries(S.edits)) {
    if (!ed || !ed.hidden) continue;
    const it = read.get(k), o = mine.get(k);
    seen.add(JSON.stringify(o ? [o.title, o.date, k] : [ed.title || (it && it.found.title) || '', ed.date || (it && it.found.date) || k.split(':')[1] || '', '']));
  }
  return seen.size;
}
export function showPutAway() {
  for (const [k, ed] of Object.entries(S.edits)) {
    if (!ed || !ed.hidden) continue;
    const left = Object.fromEntries(Object.entries(ed).filter(([f]) => f !== 'hidden'));
    if (Object.keys(left).some(f => f !== 'at')) S.edits[k] = left; else delete S.edits[k];
  }
  rebuild(); save();
}
/* An area's events are put out of sight, or brought back. They are kept with the settings. */
export function showArea(pref, on) {
  if (!PREFS.includes(pref)) return;
  const away = new Set(S.settings.areasOut || []);
  if (on) away.delete(pref); else away.add(pref);
  S.settings.areasOut = PREFS.filter(p => away.has(p));
  rebuild(); save();
}
/* ---------- the reader's own events (lib/own.mjs) ----------
   Written in by hand on the calendar's screen (the owner asked for it, 2026-12-01), with one of the
   favourites chosen as whose it is, or none. Changed by rewriting, taken away by deleting. */
export const ownOf = id => S.own.find(o => o.id === id) || null;
/* Whose such an event is: the favourite chosen (`h`), or the name typed in its place (`who`). A name
   typed is the favourite's that is shown under it (or its @name); else it becomes an account of the
   reader's own, kept among the favourites. → the @name, or '' for nobody's. (The favourites have no
   limit: the owner, 2026-12-02.) */
function whose(fields) {
  const name = cleanName(fields.who);
  if (!name) return fields.h || '';
  const same = s => String(s).normalize('NFKC').toLowerCase();
  const had = S.accounts.find(a => same(shownName(a)) === same(name) || same('@' + a.h) === same(name));
  if (had) return had.h;
  const a = newAccount(name, Date.now(), S.today, S.accounts.map(x => x.h));
  if (!a) return '';
  S.accounts.push(a);
  return a.h;
}
/* → the event; 'full' (no more events of the reader's own), or null (no event: no name or no day). */
export function addOwn(fields) {
  /* (No room: an event of the reader's own that is over makes room, the one longest over first.) */
  if (S.own.length >= OWN_MOST) {
    const over = S.own.filter(o => (o.until || o.date) < S.today).sort((a, b) => (a.until || a.date).localeCompare(b.until || b.date))[0];
    if (!over) return 'full';
    S.own = S.own.filter(o => o !== over);
    delete S.gcal.sent[ownKey(over)]; delete S.gcal.later[ownKey(over)]; delete S.edits[ownKey(over)];
  }
  if (!fieldsOf(fields)) return null;
  const hdl = whose(fields);
  const o = newOwn({ ...fields, h: hdl }, Date.now(), S.today, S.own.map(x => x.id));
  if (!o) return null;
  S.own.push(o);
  rebuild(); save();
  return o;
}
export function changeOwn(id, fields) {
  const o = ownOf(id);
  if (!o || !fieldsOf(fields)) return null;
  const hdl = whose(fields);
  Object.assign(o, fieldsOf({ ...fields, h: hdl }), { at: Date.now() });
  rebuild(); save();
  return o;
}
export function removeOwn(id) {
  const o = ownOf(id);
  if (!o) return;
  S.own = S.own.filter(x => x.id !== id);
  delete S.gcal.sent[ownKey(o)]; delete S.gcal.later[ownKey(o)]; delete S.edits[ownKey(o)];
  rebuild(); save();
}
export function showAccount(hdl, on) {
  const a = S.accounts.find(x => key(x.h) === key(hdl));
  if (!a) return;
  if (on) delete a.hidden; else a.hidden = true;
  rebuild(); save();
}
export const within = (list, days) => { const end = addDays(S.today, days); return list.filter(e => showDay(e, S.today) < end); };
/* The announcements an event was read from: what a correction and a calendar mark belong to. */
/* The names an event's marks are kept under: those of the announcements it was read from, or its own. */
export const keysOf = e => (e.own ? [e.ownKey] : e.acts.flatMap(a => a.keys || []));

/* ---------- reading ---------- */
/* One account read now. Its events replace the ones kept; when it could not be read, what was kept stays. */
export async function read(hdl) {
  /* An account of the reader's own is not X's: nobody is asked about it. */
  if (isOwn(hdl)) throw new ReadFailed('notfound');
  const now = Date.now();
  const had = S.cache[key(hdl)];
  const old = had && had.v === RULES ? had : null;
  /* (everything anew, asked for in the settings: as far back as a first read, and every picture again) */
  const all = anew.delete(key(hdl));
  const r = await readAccount(hdl, { pages: !all && old && old.at ? 1 : FIRST_PAGES });
  const got = !r.unread && !r.locked;
  /* Posts that talk about an event but name no day in words: what their pictures say. A picture read
     before is not read again; the others wait their turn (pictures()). */
  const { ready, ask } = got ? picturePosts(r.posts, r.h, now) : { ready: [], ask: [] };
  /* (A picture read before the words read off it were kept with its events is read once more: the
     memo of its events needs them.) */
  const whole = k => !(k.items || []).some(it => it && it.src && it.src.read == null);
  /* A post whose picture was read is not read again, whatever has changed in the rules since (the owner,
     2026-12-02: reading the same posts' pictures at every update made the app heavy; only what was not
     read yet is read). A picture that could not be had is tried again a day later. Everything is read
     again only when the reader asks for it (the settings' 「全更新」). */
  const known = p => { const k = all ? null : S.seen[p.id]; return k && whole(k) && (!k.failed || now - k.at < DAY) ? k : null; };
  /* (The days gone by are kept for the calendar, a year of them: lib/merge.mjs PAST_DAYS.) */
  const fresh = got ? [...announcements(r.posts, r.h, now, PAST_DAYS), ...ready, ...ask.flatMap(p => (known(p) || {}).items || [])] : [];
  return {
    h: r.h, name: r.name || (had && had.name) || '', face: r.face || (had && had.face) || '',
    /* (the account's own words about itself: what was kept stays when the reader did not tell them) */
    about: typeof r.about === 'string' ? r.about : (had && had.about) || '',
    /* (the accounts its posts point to: the ones met before are kept beside the ones this answer told) */
    near: moreNear((had && had.near) || [], r.near || []),
    at: got ? now : (old && old.at) || 0, tried: now,
    /* An announcement that has moved down the account's page since it was read stays until its day is over.
       A notice among the posts (a change, a day put off, an event called off) changes the event it is
       about (lib/merge.mjs amended); the notices are kept, for what a picture adds later. */
    list: got ? amended(trimPast(carryOver(old && old.list, fresh, r.posts, now, PAST_DAYS), todayIso()), r.posts) : (old && old.list) || [],
    notes: got ? noticesOf(r.posts) : (old && old.notes) || [],
    state: r.locked ? 'locked' : r.unread ? 'unread' : '',
    pending: got ? ask.filter(p => !known(p)).map(p => ({ id: p.id, at: p.at, text: p.text, pics: p.pics.slice(0, 2) })) : (old && old.pending) || [],
  };
}
const intoCache = hdl => items => { const c = S.cache[key(hdl)]; if (c) c.list = amended([...c.list, ...items], c.notes); };
/* The members of a group are looked for further back (the owner, 2026-12-02: 「アカウント名やプロフィール
   から、同じグループを検知して、検索結果にメンバーを、表示して」). Who can be listed is who the device
   has seen, and it sees the accounts that the favourites' posts point to: so, when a favourite is chosen
   where an account is added (or its name is looked for), its posts, its group's and the posts of that
   group's members among the favourites are read further back (five answers each, about a hundred
   posts), only for the accounts they point to: no event is read from them, and no picture. Gently: one
   account at a time, six accounts at most, each once a day; not while the favourites are being read;
   stopped when a reader says "too many". Nobody is read but favourites the reader named. */
const DIG_PAGES = 5, DIG_MOST = 6;
export const dig = { busy: false, done: 0, total: 0 };
export function lookFurther(hdl) {
  if (DEMO || !S.agreed || !S.online || dig.busy || run) return;
  const me = S.accounts.find(a => key(a.h) === key(hdl));
  if (!me) return;
  const main = me.group && has(me.group) ? key(me.group) : S.accounts.some(a => a.group && key(a.group) === key(me.h)) ? key(me.h) : '';
  const names = [key(me.h), ...(main ? [main, ...S.accounts.filter(a => a.group && key(a.group) === main).map(a => key(a.h))] : [])];
  const now = Date.now();
  const due = k => { const a = S.accounts.find(x => key(x.h) === k), c = S.cache[k]; return !!a && !a.own && !!c && !!c.at && now - (c.dug || 0) > DAY; };
  const todo = [...new Set(names)].filter(due).slice(0, DIG_MOST);
  if (!todo.length) return;
  Object.assign(dig, { busy: true, done: 0, total: todo.length });
  hooks.status();
  (async () => {
    for (const k of todo) {
      try {
        const r = await readAccount(k, { pages: DIG_PAGES });
        const c = S.cache[k];
        if (c && has(k)) { c.near = moreNear(c.near, r.near || []); c.dug = Date.now(); dirty.now = true; }
      } catch (e) {
        if (e instanceof ReadFailed && (e.why === 'busy' || e.why === 'offline')) break;
        const c = S.cache[k];
        if (c) c.dug = Date.now();
      }
      dig.done++; hooks.status();
      if (dig.done < dig.total) await sleep(GAP);
    }
    dig.busy = false; save(); hooks.status(); hooks.redraw(true);
  })();
}
/* Everything anew (the owner asked for it, 2026-12-02: a button in the settings, 「全更新」: 「そのボタン
   押すと全て改めて更新するようにして」): every favourite is read now, as far back as a first read, and
   the pictures of its posts are read again, also those read before. What is kept stays until it is read. */
const anew = new Set();
export function refreshAnew() {
  if (DEMO || !S.agreed) return;
  if (!S.online) return hooks.status();
  for (const a of S.accounts) if (!a.own) { anew.add(key(a.h)); const c = S.cache[key(a.h)]; if (c) c.tried = 0; }
  refresh(true);
}
export function keep(entry) {
  const a = S.accounts.find(x => key(x.h) === key(entry.h));
  if (a) { a.h = entry.h; if (entry.name) a.name = entry.name; }
  S.cache[key(entry.h)] = { v: RULES, at: entry.at, tried: entry.tried, name: entry.name, list: entry.list, state: entry.state, pending: entry.pending || [], notes: entry.notes || [], face: portrait(entry.face),
    about: aboutOf(entry.about != null ? entry.about : (S.cache[key(entry.h)] || {}).about),
    near: nearOf(entry.near != null ? entry.near : (S.cache[key(entry.h)] || {}).near), dug: (S.cache[key(entry.h)] || {}).dug || 0 };
  pictures(entry.h, entry.pending, intoCache(entry.h));
  wantFace(entry.h, entry.face);
  if (a) autoGroups(entry.h);
}

/* ---------- the letters in pictures ----------
   One picture at a time, each post's pictures once. The engine (vendor/tesseract, inside the app) starts
   only when a picture is waiting, and is let go a minute after the last one. A picture that cannot be
   fetched or read is left alone for a day. */
export const pic = { jobs: [], ids: new Set(), busy: false, done: 0, total: 0, asked: 0, engine: null, off: false, rest: 0 };
/* Where the engine finds its parts: all inside the app. (The tests start the engine the same way.) */
export const ENGINE = at => ({ workerPath: at('vendor/tesseract/worker.min.js'), corePath: at('vendor/tesseract/core'), langPath: at('vendor/tesseract/lang'), gzip: false, workerBlobURL: false, cacheMethod: 'none' });
/* `ways`: the ways the picture is made ready, in their order; `enough`: asked after each reading whether
   what was read will do (lib/ocr.mjs waysFor, enoughFor: a post that names its day needs only the time). */
async function letters(url, ways = PREPARATIONS, enough = null) {
  if (!pic.engine) {
    try {
      const at = p => new URL(p, document.baseURI).href;
      /* Loaded from the app's own folder when the first picture waits, not before. */
      const T = (await import(at('vendor/tesseract/tesseract.esm.min.js'))).default;
      /* The data is in the app itself, unpacked by the build (scripts/build.mjs says why), so the engine
         keeps no second copy of it. */
      pic.engine = await T.createWorker('jpn', 1, ENGINE(at));
    } catch (e) { throw Object.assign(new Error('the engine did not start'), { engine: true }); }
  }
  const res = await fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!res.ok) throw new Error('picture ' + res.status);
  const blob = await res.blob();
  /* The picture is read up to four times, each time made ready in another way (lib/ocr.mjs says why),
     and each line is kept as two readings agree on it, or else as the surest reads it. When the first
     two readings agree on every line, the third is not needed. */
  let shot = null;
  try {
    const bmp = await createImageBitmap(blob);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(bmp, 0, 0, c.width, c.height);
    shot = { c, x, bmp, first: x.getImageData(0, 0, c.width, c.height) };
  } catch (e) { /* the web view cannot hand the pixels over: the picture is read once, as it is */ }
  /* (`k`: how much larger the picture was drawn for this reading: its lines are told where they stand in the picture as it is) */
  const linesOf = (data, k = 1) => ((data && data.blocks) || []).flatMap(b => (b.paragraphs || []).flatMap(p => p.lines || [])).map(l => ({ text: l.text, confidence: l.confidence, y0: l.bbox.y0 / k, y1: l.bbox.y1 / k }));
  if (!shot) {
    const { data } = await pic.engine.recognize(blob, {}, { blocks: true });
    return mergeReadings([linesOf(data)]);
  }
  const readings = [];
  for (const how of ways) {
    /* A flyer's white letters are read larger (lib/ocr.mjs LARGER): drawn again from the picture, as
       large as a phone can hold (2400 dots on the long side). */
    const larger = Math.min(LARGER[how] || 1, 2400 / Math.max(shot.c.width, shot.c.height));
    let c = shot.c, x = shot.x, im;
    if (larger > 1.2) {
      c = document.createElement('canvas');
      c.width = Math.round(shot.c.width * larger); c.height = Math.round(shot.c.height * larger);
      x = c.getContext('2d', { willReadFrequently: true });
      x.imageSmoothingQuality = 'high';
      x.drawImage(shot.bmp, 0, 0, c.width, c.height);
      im = x.getImageData(0, 0, c.width, c.height);
    } else im = new ImageData(new Uint8ClampedArray(shot.first.data), shot.c.width, shot.c.height);
    prepare(im.data, how);
    x.putImageData(im, 0, 0);
    const { data } = await pic.engine.recognize(c, {}, { blocks: true });
    readings.push(linesOf(data, c.width / shot.c.width));
    if (enough && enough(mergeReadings(readings).text)) break;
    const same = readings.length === 2 && readings[0].length === readings[1].length && readings[0].every((l, i) => l.text.replace(/\s+/g, '') === readings[1][i].text.replace(/\s+/g, ''));
    if (same) break;
  }
  return mergeReadings(readings);
}
export function pictures(hdl, posts, sink) {
  /* Always, with no switch (the owner's choice): many announcements have their day only in the picture. */
  if (DEMO || pic.off || !S.online) return;
  for (const post of posts || []) {
    /* A post whose pictures are waiting or being read is not asked for twice. */
    if (pic.asked >= PICTURES || pic.ids.has(post.id)) continue;
    pic.ids.add(post.id); pic.jobs.push({ h: hdl, post, sink }); pic.total++; pic.asked++;
  }
  if (pic.busy || !pic.jobs.length) return;
  pic.busy = true; clearTimeout(pic.rest); hooks.status();
  (async () => {
    while (pic.jobs.length && !pic.off && S.online) {
      const job = pic.jobs.shift();
      let items = [], failed = false;
      try {
        /* A post's pictures are read one after another until they have given what they can: an event,
           for a post that names no day; a time for each of its events, for a post that names its days
           (lib/ocr.mjs picturesSay: two flyers for two days are both read, and each is matched to its
           day before its time is taken). */
        const read = [];
        for (const p of job.post.pics) {
          read.push(await letters(picture(p.url, 'medium'), waysFor(job.post), enoughFor(job.post)));
          const said = picturesSay(read, job.post, job.h, Date.now(), PAST_DAYS);
          items = said.items;
          if (said.done) break;
        }
      } catch (e) { if (e && e.engine) { pic.off = true; break; } failed = true; }
      S.seen[job.post.id] = { v: RULES, at: Date.now(), items, ...(failed ? { failed: true } : {}) };
      const c = S.cache[key(job.h)];
      if (c && c.pending) c.pending = c.pending.filter(p => p.id !== job.post.id);
      if (items.length) { job.sink(items); dirty.now = true; }
      pic.done++; hooks.status();
    }
    pic.busy = false; pic.jobs.length = 0; pic.ids.clear(); pic.done = pic.total = 0;
    save(); hooks.status(); hooks.redraw(true);
    pic.rest = setTimeout(() => { if (!pic.busy && pic.engine) { pic.engine.terminate(); pic.engine = null; } }, 60e3);
  })();
}
/* The pictures that were left waiting (the app was closed, or had no connection) are read now. */
export function picturesWaiting() {
  for (const a of S.accounts) { pictures(a.h, (S.cache[key(a.h)] || {}).pending, intoCache(a.h)); wantFace(a.h, (S.cache[key(a.h)] || {}).face); }
}
const stale = (a, now) => { const c = S.cache[key(a.h)]; return !c || (now - (c.at || 0) > TTL && now - (c.tried || 0) > RETRY); };

/* `run`: the reading that is going on, or null. `dirty.now`: something was read that the screen does not show yet. */
export let run = null;
export const dirty = { now: false };
/* The favourites that are due (or all of them) are read, two at a time. Nothing is read before the
   reader has agreed to the terms, and nothing is asked of anybody while the phone has no connection:
   what is kept is shown as it is. */
export function refresh(all) {
  if (DEMO || !S.agreed) return;
  if (!S.online) return hooks.status();
  const now = Date.now();
  /* (An account of the reader's own is never read: it is no account of X.) */
  const due = S.accounts.filter(a => !a.own && (all ? now - ((S.cache[key(a.h)] || {}).tried || 0) > 15e3 : stale(a, now)))
    .sort((a, b) => ((S.cache[key(a.h)] || {}).at || 0) - ((S.cache[key(b.h)] || {}).at || 0)).map(a => a.h);
  if (run) { for (const x of due) if (!run.todo.includes(x)) { run.todo.push(x); run.total++; } return hooks.status(); }
  if (!due.length) return hooks.status();
  S.note = '';
  run = { todo: due, done: 0, total: due.length };
  hooks.status();
  const worker = async () => {
    while (run.todo.length) {
      const hdl = run.todo.shift();
      if (has(hdl)) {
        try { keep(await read(hdl)); }
        catch (e) {
          const c = S.cache[key(hdl)] || (S.cache[key(hdl)] = { at: 0, name: '', list: [], state: '' });
          c.tried = Date.now();
          if (e instanceof ReadFailed && e.why === 'notfound') c.state = 'notfound';
          else if (e instanceof ReadFailed && (e.why === 'busy' || e.why === 'offline')) { S.note = e.why; run.todo.length = 0; }
          else c.state = 'unread';
        }
        dirty.now = true;
      }
      run.done++;
      hooks.status();
      if (run.todo.length) await sleep(GAP);
    }
  };
  Promise.all(Array.from({ length: Math.min(PARALLEL, due.length) }, worker)).then(() => {
    run = null; save(); hooks.status(); hooks.redraw(true);
  });
}

/* ---------- favourites ---------- */
export function register(entry) {
  if (has(entry.h)) { keep(entry); return 'already'; }
  S.accounts.push({ h: entry.h, name: entry.name || '', added: S.today });
  if (entry.at || entry.state) keep(entry);
  rebuild(); save();
  return 'added';
}
export function unregister(hdl) {
  /* An account of the reader's own taken out: its events stay, as nobody's (it has no @name to show). */
  if (isOwn(hdl)) for (const o of S.own) if (key(o.h) === key(hdl)) { o.h = ''; o.at = Date.now(); }
  S.accounts = S.accounts.filter(a => key(a.h) !== key(hdl));
  delete S.cache[key(hdl)]; delete S.pics[key(hdl)]; delete S.faces[key(hdl)];
  /* (a group whose own account is taken out is no group any more: its members are favourites as before) */
  for (const a of S.accounts) if (a.group && key(a.group) === key(hdl)) delete a.group;
  store.remove('cache/' + key(hdl));
  rebuild(); save();
}
/* The accounts written in a field: @name, a link to the account, or names apart by spaces or lines.
   A list shared from the web page of the same name (…?add=name,name) is read too. */
export function namesIn(text) {
  const out = [];
  const add = x => { if (/^[A-Za-z0-9_]{1,15}$/.test(x) && !/^(?:home|explore|search|i|intent|share|hashtag|settings|notifications|messages|compose|login|signup|status)$/i.test(x) && !out.some(y => key(y) === key(x))) out.push(x); };
  const listed = String(text || '').replace(/https?:\/\/\S*[?&]add=([A-Za-z0-9_,]+)\S*/gi, (m, list) => { list.split(',').forEach(add); return ' '; });
  const rest = listed.replace(/https?:\/\/(?:mobile\.|www\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})(?:[/?#]\S*)?/gi, (m, x) => { add(x); return ' '; });
  const plain = rest.replace(/https?:\/\/\S+/g, ' ');
  for (const m of plain.matchAll(/(?:^|[^A-Za-z0-9_@.])@([A-Za-z0-9_]{1,15})(?![A-Za-z0-9_@.])/g)) add(m[1]);
  for (const part of plain.split(/[\s,、]+/)) if (part.length >= 2 && /^[A-Za-z0-9_]{1,15}$/.test(part)) add(part);
  return out;
}
export const why = e => (e instanceof ReadFailed && ['notfound', 'busy', 'offline'].includes(e.why) ? t('why.' + e.why) : t('why.other'));
export const stateWord = state => (['unread', 'locked', 'notfound'].includes(state) ? t('state.' + state) : '');

/* ---------- reminders ----------
   The phone is asked to remind of the events the app knows, the nearest first. Asked again whenever the
   events change, a moment later, so that many changes in a row ask once. */
let remindTimer = 0, remindSig = null, reminding = Promise.resolve();
export function remindSoon() { clearTimeout(remindTimer); remindTimer = setTimeout(() => { remind().catch(() => {}); }, 1500); }
/* One asking at a time: a day and then a time chosen in a row are two askings, and the later one must be
   the one the phone is left with. */
export function remind() { reminding = reminding.catch(() => {}).then(remindNow); return reminding; }
async function remindNow() {
  if (DEMO) return;
  const state = await native.reminders.permission();
  S.reminders.state = state;
  /* The reminders the reader turned on, each on the day and at the time the reader chose. */
  const when = ['eve', 'morning'].filter(k => S.settings[k]).map(k => ({ kind: k, days: S.settings[k + 'Days'], time: S.settings[k + 'At'] }));
  const on = state === 'granted' && when.length;
  const list = on ? plan(S.events, { when, most: REMINDERS }).map(r => {
    const e = r.event, time = e.start || e.open;
    /* The day is said when the event is not today or tomorrow, or has no time to say. */
    const body = [r.days > 1 || !time ? W.mdw(e.date) : '', time ? `${W.clock(time)} ${t(e.start ? 'ev.start' : 'ev.doors')}` : '', e.venue].filter(Boolean).join(' ・ ');
    return { id: r.id, at: r.at, title: t(r.days === 0 ? 'remind.today' : r.days === 1 ? 'remind.tomorrow' : 'remind.inDays', titleOf(e), r.days), body, route: '#/calendar?d=' + e.date };
  }) : [];
  const sig = JSON.stringify(list);
  if (sig === remindSig) return;
  if (state === 'granted') S.reminders.count = await native.reminders.replace(list, t('remind.channel'));
  else S.reminders.count = 0;
  remindSig = sig;
}

/* Made-up accounts and events, to see what the app looks like before anything is added. Nothing of it
   is kept, and nothing is read from outside while it shows. */
function sample() {
  const J = writer('ja');
  const today = todayIso(), sat0 = addDays(today, (6 - dow(today) + 7) % 7), sat = sat0 === today ? addDays(today, 7) : sat0;
  const acc = [['sample_singer', 'あおいろ音楽室（サンプル歌手）'], ['sample_actor', '森野さんぷる（サンプル俳優）'], ['sample_owarai', 'さんぷる寄席（サンプル芸人）'], ['sample_idol', 'ほしぞらパレット（サンプルアイドル）'], ['sample_writer', '本田さんぷる（サンプル作家）']];
  const cache = Object.fromEntries(acc.map(([hdl, name]) => [hdl, { at: Date.now(), tried: Date.now(), name, list: [], state: '' }]));
  const ev = (date, until, open, start, title, venue, pref, price, kind, acts, ticket) => {
    for (const [i, turn] of acts) cache[acc[i][0]].list.push({
      found: { date, until, open, start, turn, title, auto: false, venue, pref, price, kind },
      src: { h: acc[i][0], post: '', at: new Date().toISOString(), ticket: ticket ? 'https://example.com/ticket' : '', link: '', text: `【出演情報】\n${J.mdw(date)}${until ? '〜' + J.md(until) : ''}\n『${title}』\n📍${venue}\n${open ? `開場 ${open} / ` : ''}${start ? `開演 ${start}` : ''}${turn ? `\n出番 ${turn}〜` : ''}\n（サンプルの投稿文です）` },
    });
  };
  ev(today, '', '17:00', '18:00', 'あおいろ音楽室 LIVE TOUR 2026 "blue"', 'サンプルホール東京', '東京都', '前売 ¥6,800', 'ツアー', [[0, '']], true);
  ev(addDays(today, -3), addDays(today, 6), '', '13:00', '舞台「さんぷるの森」', 'デモ劇場 小劇場', '東京都', '前売 ¥8,000', '舞台', [[1, '']], true);
  ev(today, '', '18:30', '19:00', 'サンプル寄席 冬の陣', 'なんばサンプル花月', '大阪府', '前売 ¥3,000', 'お笑いライブ', [[2, '19:40']]);
  ev(today, '', '11:30', '12:00', 'サンプルアイドルまつり', '渋谷サンプルホール', '東京都', '前売 ¥2,500 / 当日 ¥3,000（+1D）', 'フェス', [[3, '13:10']], true);
  ev(addDays(today, 1), '', '', '19:00', '新刊発売記念トークショー＆サイン会', 'サンプル書店 新宿本店', '東京都', '', 'トークイベント', [[4, '']]);
  ev(addDays(today, 3), '', '17:30', '18:30', 'あおいろ音楽室 LIVE TOUR 2026 "blue"', 'デモホール名古屋', '愛知県', '前売 ¥6,800', 'ツアー', [[0, '']], true);
  ev(sat, '', '10:30', '11:00', '週末サンプルフェス', '名古屋デモホール', '愛知県', '前売 ¥3,000', 'フェス', [[3, '12:25'], [0, '15:00']], true);
  ev(addDays(sat, 1), '', '', '13:00', '映画『さんぷるの夏』公開記念舞台挨拶', 'サンプルシネマズ天神', '福岡県', '', '上映・舞台挨拶', [[1, '']]);
  ev(addDays(today, 12), addDays(today, 20), '', '', '個展「ひかりの標本」', '横浜サンプルギャラリー', '神奈川県', '入場無料', '展示', [[4, '']]);
  ev(addDays(today, 20), '', '18:00', '18:30', 'サンプル寄席 単独ライブ', '札幌デモホール', '北海道', '', 'お笑いライブ', [[2, '']]);
  return { accounts: acc.map(([hdl, name]) => ({ h: hdl, name, added: today })), cache };
}
