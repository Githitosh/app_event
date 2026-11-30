/* merge.mjs: from an account's posts to its events, and from several accounts' events to one list.
   No network, no files: the page and the tests use the same code. */
import { extractEvents, jstDay, addDays, pictureWorth } from './extract.mjs';
import { eventsInPicture } from './ocr.mjs';
import { prefOf } from './places.mjs';

/* A name without the things people write differently: width, case, spaces, marks. */
export const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[\s・\-_.,'’!?()「」『』【】[\]~〜:/|&+]+/g, '');
const mins = t => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) : null);
const near = (a, b) => mins(a) == null || mins(b) == null || Math.abs(mins(a) - mins(b)) <= 90;
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
const hash = s => { let n = 2166136261; for (const c of s) n = Math.imul(n ^ c.codePointAt(0), 16777619) >>> 0; return n.toString(16).padStart(8, '0'); };

/* Where tickets are sold. A link to one of these is the ticket link; another link is "more". */
const TICKET = /(?:^|[./])(?:livepocket\.jp|tiget\.net|ticketdive\.com|eplus\.jp|l-tike\.com|pia\.jp|passmarket\.yahoo\.co\.jp|peatix\.com|ticketvillage\.jp|tixplus\.jp|zaiko\.io|confetti-web\.com|teket\.jp|ticket\.rakuten\.co\.jp|cnplayguide\.com|funity\.jp|ticket\.tstar\.jp|moala\.live|ticketboard\.jp|kyodotokyo\.com)(?:[/:?]|$)/i;
const safe = u => (/^https:\/\/[^\s"'<>]+$/i.test(String(u || '')) ? String(u) : '');
/* The ticket link and the other link of a post, from its links ({ short, full, shown }). */
export function linksOf(urls) {
  let ticket = '', link = '';
  for (const u of urls || []) {
    const full = safe(u.full) || safe(u.short);
    if (!full) continue;
    const host = String(u.full || '').replace(/^https?:\/\/(?:www\.|mobile\.)?/i, '');
    if (/^(?:x|twitter)\.com\//i.test(host) || /^pic\./i.test(u.shown || '') || /^(?:pbs|video)\.twimg\.com\//i.test(host)) continue;
    const sells = TICKET.test(host) || TICKET.test(u.shown || '');
    if (sells && !ticket) ticket = full;
    else if (!sells && !link) link = full;
  }
  return { ticket, link };
}

/* The post's words for the page: links as X shows them (shortened), 240 letters at most. */
export function excerpt(text, urls) {
  let t = String(text || '');
  for (const u of urls || []) {
    if (!u.shown || /^pic\./i.test(u.shown)) continue;
    for (const from of new Set([u.short, u.full])) if (from) t = t.split(from).join(u.shown);
  }
  t = t.replace(/https?:\/\/t\.co\/\S+/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  return [...t].length > 240 ? [...t].slice(0, 239).join('') + '…' : t;
}

/* An event read from a post (`found`, from extract.mjs) joins the list. `src` says whose post it is:
   { h, post (the post's link), at (when posted), text, ticket, link }.
   The same event of the same day at the same place, announced by several accounts, is one event with
   several acts. An account's later post about the same day fills in what the earlier one left open. */
export function addEvent(events, found, src) {
  const key = norm(found.venue);
  /* 東京国際フォーラム and 東京国際フォーラム ホールA are one place: one name holds the other. */
  const there = v => { const k = norm(v); return k === key || (k.length >= 4 && key.length >= 4 && (k.includes(key) || key.includes(k))); };
  let e = null;
  if (key) e = events.find(x => x.date === found.date && x.venue && there(x.venue) && near(x.start || x.open, found.start || found.open));
  if (!e) e = events.find(x => x.date === found.date && x.acts.some(a => same(a.h, src.h)) && (!key || !x.venue || there(x.venue)));
  if (!e) {
    e = {
      id: hash(found.date + '|' + (key || src.h.toLowerCase() + '|' + norm(found.title))),
      date: found.date, until: '', open: '', start: '', title: found.title, auto: !!found.auto,
      venue: '', pref: '', price: '', kind: '', ticket: '', link: '', memo: '', acts: [],
    };
    events.push(e);
  }
  if (e.auto && !found.auto) { e.title = found.title; e.auto = false; }
  /* The fuller name of the place is kept. */
  if (e.venue && key && norm(e.venue) !== key && key.includes(norm(e.venue))) { e.venue = found.venue; e.pref = found.pref || e.pref; }
  for (const k of ['until', 'open', 'start', 'venue', 'price', 'kind']) if (!e[k] && found[k]) e[k] = found[k];
  if (!e.pref) e.pref = found.pref || prefOf(e.venue);
  if (!e.ticket && src.ticket) e.ticket = src.ticket;
  if (!e.link && src.link) e.link = src.link;
  let act = e.acts.find(a => same(a.h, src.h));
  if (!act) { act = { h: src.h, turn: '', post: '', at: '', text: '', pics: [], image: false, keys: [] }; e.acts.push(act); }
  /* What the reader changed by hand (applyEdits) wins over what was read, and is marked. */
  if (found.edited) {
    for (const k of ['title', 'until', 'open', 'start', 'venue', 'pref', 'price', 'memo']) if (k in found.edited) e[k] = found[k];
    /* A note of the reader's own is theirs, not a correction of what was read: it does not mark the event. */
    if (Object.keys(found.edited).some(k => k !== 'memo')) {
      e.auto = false; e.edited = true;
      /* What was read, before the reader changed it: the app shows it beside the change. */
      e.was = { ...found.was, ...e.was };
    }
  }
  if (found.key && !act.keys.includes(found.key)) act.keys.push(found.key);
  if (found.turn) act.turn = found.turn;
  if (!act.at || String(src.at) >= act.at) { act.post = src.post; act.at = src.at; act.text = src.text; if ((src.pics || []).length || !act.pics.length) act.pics = src.pics || []; }
  else if (!act.pics.length && (src.pics || []).length) act.pics = src.pics;
  /* Read from a picture's letters only: the page says so and shows the picture. */
  if (found.image && e.acts.length === 1 && !e.fromText) e.image = true;
  if (!found.image) { e.fromText = true; e.image = false; }
  act.image = !!found.image && !e.fromText;
  return e;
}

export const sortEvents = events => events.sort((a, b) =>
  a.date.localeCompare(b.date) || (a.start || a.open || '99').localeCompare(b.start || b.open || '99') || a.title.localeCompare(b.title, 'ja'));

/* What an account's posts announce, as the page keeps it for that account:
   [{ found, src }], days that are over left out. Posts are read oldest first, so a later post about
   the same day has the last word. */
export function announcements(posts, handle, now = Date.now(), keepPastDays = 1) {
  const from = addDays(jstDay(now), -keepPastDays);
  const out = [];
  for (const post of [...posts].sort((a, b) => String(a.at).localeCompare(String(b.at)))) {
    if (post.sensitive || !post.at) continue;
    const { ticket, link } = linksOf(post.urls);
    const src = { h: handle, post: `https://x.com/${handle}/status/${post.id}`, at: post.at, text: excerpt(post.text, post.urls), ticket, link, pics: (post.pics || []).map(p => p.url) };
    for (const found of extractEvents(post.text, post.at)) if ((found.until || found.date) >= from) out.push({ found, src });
  }
  return out;
}

/* The posts whose pictures are worth reading: a post with a picture, of the last three weeks, from whose
   own words no day could be read, and that talks about an event or a schedule, or says next to nothing
   in words (the picture is the message). Those that talk about an event come first, then the newest;
   `most` at most. A picture's description (its alt text), when the writer gave one, is read first: that
   needs no reading of letters. Returns { ready: [{ found, src }] (from descriptions), ask: [post] }. */
/* Ten posts for an account: the owner's number. */
export const PICTURE_POSTS = 10;
export function picturePosts(posts, handle, now = Date.now(), most = PICTURE_POSTS) {
  const ready = [], ask = [];
  const recent = [...posts].filter(p => p && p.at && !p.sensitive && (p.pics || []).length && now - Date.parse(p.at) < 21 * 86400e3)
    .map(p => [p, pictureWorth(p.text)]).filter(x => x[1] > 0)
    .sort((a, b) => b[1] - a[1] || String(b[0].at).localeCompare(String(a[0].at))).map(x => x[0]);
  for (const post of recent) {
    if (extractEvents(post.text, post.at).length) continue;
    const told = post.pics.map(p => p.alt).filter(a => a && a.length > 12).flatMap(a => eventsInPicture(a, post, handle, now));
    if (told.length) ready.push(...told);
    else if (ask.length < most) ask.push(post);
  }
  return { ready, ask };
}
export { eventsInPicture };

/* The rules of extract.mjs as a number: what was kept under older rules is not carried over. */
export const RULES = 6;
/* An account read again: the announcements kept from before whose posts were not among the ones read
   this time (they have moved down the account's page) stay until their day is over; the posts read
   this time speak for themselves. */
export function carryOver(old, fresh, posts, now = Date.now(), keepPastDays = 1) {
  const from = addDays(jstDay(now), -keepPastDays);
  const read = new Set((posts || []).map(p => String(p.id)));
  const idOf = it => (/\/status\/(\d+)$/.exec(String(it.src.post || '')) || [])[1] || '';
  const kept = (old || []).filter(it => it && it.found && it.src && (it.found.until || it.found.date) >= from && idOf(it) && !read.has(idOf(it)));
  return [...kept, ...fresh];
}

/* Is the event on that day? (A run of several days is on every day of it.) */
export const onDay = (e, day) => e.date <= day && day <= (e.until || e.date);
/* The day an event is listed under from `today` on: its day, or today for a run that has begun. */
export const showDay = (e, today) => (e.date < today ? today : e.date);

/* ---------- what the reader changes by hand ----------
   Reading is not always right (a letter misread in a picture, a day taken for another), so an event can
   be corrected or put away. A correction belongs to the announcement it corrects: the post and the day
   that was read from it. It is kept apart from what is read, so reading the post again does not undo it.

     edits   { [key]: { title?, date?, until?, open?, start?, venue?, price?, memo?, hidden?, at } }
     key     '<post id>:<the day as it was read>'

   In the app (app_event) the price can be corrected too, and the reader can keep a note of their own
   with an event (memo): both stay on the device with the other corrections. */
export const editKey = (found, src) => ((/\/status\/(\d+)$/.exec(String((src && src.post) || '')) || [])[1] || String((src && src.h) || '')) + ':' + found.date;
const FIELDS = ['title', 'date', 'until', 'open', 'start', 'venue', 'price', 'memo'];
const MOST = { title: 80, venue: 60, price: 60, memo: 500 };
const DAYISH = /^\d{4}-\d{2}-\d{2}$/, CLOCKISH = /^\d{2}:\d{2}$/;
/* One announcement with its correction, or null when it was put away. */
export function applyEdit(item, edits) {
  const key = editKey(item.found, item.src), edit = edits && edits[key];
  const found = { ...item.found, key };
  if (!edit) return { found, src: item.src };
  if (edit.hidden) return null;
  const changed = {};
  for (const k of FIELDS) {
    if (!(k in edit)) continue;
    const v = String(edit[k] == null ? '' : edit[k]).trim();
    if (k === 'title' && !v) continue;
    if (k === 'date' && !DAYISH.test(v)) continue;
    if (k === 'until' && v && (!DAYISH.test(v) || v <= (changed.date || found.date))) continue;
    if ((k === 'open' || k === 'start') && v && !CLOCKISH.test(v)) continue;
    /* Only what differs from what was read is a change (a form sends every field back). */
    if (v === String(found[k] == null ? '' : found[k])) continue;
    changed[k] = MOST[k] ? [...v].slice(0, MOST[k]).join('') : v;
  }
  if (!Object.keys(changed).length) return { found, src: item.src };
  const was = Object.fromEntries(Object.keys(changed).filter(k => k !== 'memo').map(k => [k, found[k] == null ? '' : found[k]]));
  if ('venue' in changed) changed.pref = prefOf(changed.venue);
  if ('title' in changed) found.auto = false;
  return { found: { ...found, ...changed, edited: changed, was }, src: item.src };
}

/* Several accounts' announcements as one list of events, from `today` on (runs that have begun included),
   with the reader's corrections. */
export function mergeAll(lists, today, edits = {}) {
  const events = [];
  for (const list of lists) {
    for (const item of list || []) {
      if (!item || !item.found || !item.src) continue;
      const it = applyEdit(item, edits);
      if (it && (it.found.until || it.found.date) >= today) addEvent(events, it.found, it.src);
    }
  }
  return events.sort((a, b) => showDay(a, today).localeCompare(showDay(b, today)) || (a.start || a.open || '99').localeCompare(b.start || b.open || '99') || a.title.localeCompare(b.title, 'ja'));
}
