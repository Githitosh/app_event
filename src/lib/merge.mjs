/* merge.mjs: from an account's posts to its events, and from several accounts' events to one list.
   No network, no files: the page and the tests use the same code. */
import { extractEvents, announcedIn, jstDay, addDays, pictureWorth, wholeText, noticeIn } from './extract.mjs';
import { eventsInPicture } from './ocr.mjs';
import { prefOfPlace, PREFS } from './places.mjs';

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

/* An event's name, when it is a name of its own: 「サンプルフェス 冬の陣」, 「ほしぐみ定期公演」. A word that
   any event may be called by (ライブ, ワンマン, 定期公演 vol.8, 生誕祭) is none: two accounts that both
   write it need not mean the same event. → the name without what people write differently, or ''. */
const ANY_EVENT = /ワンマン|ライブ|live|公演|定期|生誕祭|生誕|対バン|イベント|フェス|出演|情報|告知|お知らせ|解禁|決定|開催|vol|\d+|第|回|部/g;
export const ownName = (title, auto) => { const n = auto ? '' : norm(title); return n.replace(ANY_EVENT, '').length >= 2 ? n : ''; };

/* An event read from a post (`found`, from extract.mjs) joins the list. `src` says whose post it is:
   { h, post (the post's link), at (when posted), text, ticket, link }.
   The same event of the same day at the same place, announced by several accounts, is one event with
   several acts. An account's later post about the same day fills in what the earlier one left open.
   So is the same event of the same day under the same name of its own, at about the same time, when the
   posts do not name two different places (the owner asked for it, 2026-12-02: the members of a group
   announce the group's event each from their own account, one of them with no place: one event, with
   all of them in it).
   `into`: the event this announcement was made one with by hand (mergeAll): it joins that one, whatever
   it says itself, and what was corrected in it by hand is not laid over the event.
   `how.alone`: the announcement was parted from the others by hand: it is an event of its own.
   `how.groupOf(name)`: the group an account is in (mergeAll, groupsOf), or nothing. What an account of
   a group announces for a day on which the group already has an event is that event, when it is at
   about the same time and names no other place: the group was told to the app so that its accounts'
   announcements need not say the same words. Another time of the day, or another place, is something
   of the account's own, and stands by itself.
   A plan told in passing (`found.plan`: lib/extract.mjs; the owner asked for such plans, 2026-12-03) is
   an event of its own, with its account alone: 「23:59 夜食」 is no part of the day's concert, nor of
   the account's other plans of the day. Only the same account's plan of the same day under the same
   name is the same plan (told twice). No rule joins a plan to an event or an event to a plan; made one
   by hand, it is one. Its time, when it was only told from the time of the post, is marked (`guess`). */
export function addEvent(events, found, src, into = null, how = null) {
  const key = norm(found.venue), alone = !!(how && how.alone), group = how && how.groupOf ? how.groupOf(src.h) : null, plan = !!found.plan;
  /* 東京国際フォーラム and 東京国際フォーラム ホールA are one place: one name holds the other. */
  const there = v => { const k = norm(v); return k === key || (k.length >= 4 && key.length >= 4 && (k.includes(key) || key.includes(k))); };
  let e = into;
  /* (An event that was parted from the others by hand is joined by nothing but what is made one with it by hand.) */
  const seek = fits => { if (!e && !alone) e = events.find(x => !x.alone && !x.plan === !plan && fits(x)) || null; };
  const called = ownName(found.title, found.auto);
  if (plan) seek(x => x.date === found.date && x.acts.some(a => same(a.h, src.h)) && norm(x.title) === norm(found.title));
  else {
    if (key) seek(x => x.date === found.date && x.venue && there(x.venue) && near(x.start || x.open, found.start || found.open));
    seek(x => x.date === found.date && x.acts.some(a => same(a.h, src.h)) && (!key || !x.venue || there(x.venue)));
    if (called) seek(x => x.date === found.date && ownName(x.title, x.auto) === called && near(x.start || x.open, found.start || found.open) && (!key || !x.venue || there(x.venue)));
    if (group) seek(x => x.date === found.date && x.acts.some(a => how.groupOf(a.h) === group) && near(x.start || x.open, found.start || found.open) && (!key || !x.venue || there(x.venue)));
  }
  if (!e) {
    e = {
      id: hash(found.date + '|' + (plan || !key ? src.h.toLowerCase() + '|' + norm(found.title) : key)),
      date: found.date, until: '', open: '', start: '', end: '', title: found.title, auto: !!found.auto,
      venue: '', pref: '', price: '', kind: '', ticket: '', link: '', acts: [],
    };
    if (alone) e.alone = true;
    if (plan) e.plan = true;
    events.push(e);
  }
  if (e.auto && !found.auto) { e.title = found.title; e.auto = false; }
  /* The fuller name of the place is kept. */
  if (e.venue && key && norm(e.venue) !== key && key.includes(norm(e.venue))) { e.venue = found.venue; e.pref = found.pref || e.pref; }
  /* (what a picture added to an event that its post names in words is marked: `filled`) */
  /* (a time that was only told from the time of the post is marked: `guess`) */
  for (const k of ['until', 'open', 'start', 'venue', 'price', 'kind']) if (!e[k] && found[k]) { e[k] = found[k]; if ((found.fill || []).includes(k)) e.filled = true; if (k === 'start' && found.guess) e.guess = true; }
  /* What a notice changed (amended, below) has the last word, whichever announcement was put down first. */
  for (const k of found.over || []) if (found[k] && ['open', 'start', 'venue'].includes(k)) { e[k] = found[k]; if (k === 'venue') e.pref = found.pref || prefOfPlace(e.venue); if (k === 'start') delete e.guess; }
  if (found.changed) e.changed = worse(e.changed, found.changed);
  if (!e.pref) e.pref = found.pref || prefOfPlace(e.venue);
  if (!e.ticket && src.ticket) e.ticket = src.ticket;
  if (!e.link && src.link) e.link = src.link;
  let act = e.acts.find(a => same(a.h, src.h));
  if (!act) { act = { h: src.h, turn: '', post: '', at: '', text: '', read: '', pics: [], image: false, keys: [] }; e.acts.push(act); }
  /* What the reader changed by hand (applyEdits) wins over what was read, and is marked. */
  if (found.edited && !into) {
    for (const k of ['title', 'until', 'open', 'start', 'end', 'venue', 'pref', 'memo']) if (k in found.edited) e[k] = found[k];
    /* (the time written by the reader is no guess) */
    if ('start' in found.edited) delete e.guess;
    /* The row corrected by hand is marked as corrected. A memo written by hand is the memo's own
       matter (noted): it leaves the row as it was read. */
    if (Object.keys(found.edited).some(k => k !== 'memo')) { e.auto = false; e.edited = true; }
    if ('memo' in found.edited) e.noted = true;
  }
  if (found.key && !act.keys.includes(found.key)) act.keys.push(found.key);
  if (found.turn) act.turn = found.turn;
  /* (the words of the notice go with the account's words in the memo: memoOf) */
  if (src.note && (!act.noteAt || String(src.noteAt || '') >= act.noteAt)) { act.note = src.note; act.noteAt = String(src.noteAt || ''); }
  if (!act.at || String(src.at) >= act.at) { act.post = src.post; act.at = src.at; act.text = src.text; act.read = src.read || ''; if ((src.pics || []).length || !act.pics.length) act.pics = src.pics || []; }
  else if (!act.pics.length && (src.pics || []).length) act.pics = src.pics;
  /* Read from a picture's letters only: the page says so and shows the picture. */
  if (found.image && e.acts.length === 1 && !e.fromText) e.image = true;
  if (!found.image) { e.fromText = true; e.image = false; }
  act.image = !!found.image && !e.fromText;
  return e;
}

/* A notice about an event that was announced before changes that event (the owner asked for it,
   2026-12-02: 「変更のお知らせなどあれば、その投稿から対応させて修正かけて」). Seen on real posts: such a
   notice quotes the announcement (「お詫びと訂正…正しくは11/30開催」, 「タイムテーブルが変更となりました」).

   Whose a notice is: the events of the account's own post that it quotes or answers (`re`: lib/readers.mjs);
   of several days of that post, the one the notice names. With no such post: the account's event on the
   day the notice names, announced before it, when there is one such day. Else nobody's: nothing changes.
   What it changes is only what it says (lib/extract.mjs noticeIn): the times with their words, the place
   an event is moved to, the day it is moved to (`day0` keeps the day as it was first read: the reader's
   corrections stay with the event). It is marked (`changed`: 'change', 'postpone', 'cancel'; an event
   called off is marked, not taken away), and the notice's words go into the memo under the
   announcement's. What the notice's own words would give as an event of its own is that event, and is
   not put down twice. Applied again to the same list it changes nothing more.
   list: [{ found, src }] of one account; notes: its posts, or the notices kept of them ({ id, at, text, urls, re }).

   And first, whatever the notices: a plan told in passing gives way to what the post's picture says. A
   post of few words with a flyer (「遊びに行く！」) tells a plan for today in its words, and the day of
   the event in its picture: once the picture was read and gave an event, the plan is let go. */
const WORSE = { change: 1, postpone: 2, cancel: 3 };
const worse = (a, b) => ((WORSE[b] || 0) > (WORSE[a] || 0) ? b : a);
export const NOTICE_WORDS = '【変更のお知らせ】';
export const noticesOf = posts => (posts || []).filter(p => p && p.id && p.at && !p.sensitive && noticeIn(p.text, p.at)).map(p => ({ id: String(p.id), at: p.at, text: p.text, urls: p.urls || [], ...(p.re ? { re: String(p.re) } : {}) }));
export function amended(list, notes) {
  const idOf = it => (/\/status\/(\d+)$/.exec(String(it.src.post || '')) || [])[1] || '';
  const drawn = new Set((list || []).filter(it => it && it.found && it.src && it.found.image).map(idOf).filter(Boolean));
  if (drawn.size) list = list.filter(it => !(it && it.found && it.src && it.found.plan && drawn.has(idOf(it))));
  const all = noticesOf(notes).sort((a, b) => String(a.at).localeCompare(String(b.at)));
  if (!all.length) return list || [];
  let out = (list || []).filter(it => it && it.found && it.src).map(it => ({ found: { ...it.found }, src: { ...it.src } }));
  for (const p of all) {
    const n = noticeIn(p.text, p.at);
    const others = out.filter(it => idOf(it) !== p.id);
    let targets = p.re ? others.filter(it => idOf(it) === p.re) : [];
    if (targets.length) {
      const named = targets.filter(it => n.days.includes(it.found.day0 || it.found.date));
      if (named.length) targets = named;
    } else {
      const before = others.filter(it => String(it.src.at) < String(p.at) && n.days.includes(it.found.day0 || it.found.date));
      if (new Set(before.map(it => it.found.day0 || it.found.date)).size === 1) targets = before;
    }
    if (!targets.length) continue;
    /* (several days of one post, and the notice names none of them: it is about them all, and says of none what changed) */
    const one = new Set(targets.map(it => it.found.day0 || it.found.date)).size === 1;
    for (const it of targets) {
      const f = it.found, over = new Set(f.over || []);
      if (one) {
        for (const k of ['open', 'start']) if (n[k]) { f[k] = n[k]; over.add(k); }
        if (n.turn) f.turn = n.turn;
        if (n.venue) { f.venue = n.venue; f.pref = prefOfPlace(n.venue) || ''; over.add('venue'); }
        if (n.to && n.to !== f.date) { f.day0 = f.day0 || f.date; f.date = n.to; if (f.until && f.until <= f.date) f.until = ''; }
      }
      if (over.size) f.over = [...over];
      f.changed = worse(f.changed, n.kind);
      it.src.note = wholeText(p.text, p.urls); it.src.noteAt = p.at;
    }
    out = others;
  }
  return out;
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
    const src = { h: handle, post: `https://x.com/${handle}/status/${post.id}`, at: post.at, text: wholeText(post.text, post.urls), ticket, link, pics: (post.pics || []).map(p => p.url) };
    for (const found of extractEvents(post.text, post.at)) if ((found.until || found.date) >= from) out.push({ found, src });
  }
  return out;
}

/* The posts whose pictures are worth reading: a post with a picture, of the last three weeks, from whose
   own words no day could be read, and that talks about an event or a schedule, or says next to nothing
   in words (the picture is the message). Those that talk about an event come first, then the newest;
   `most` at most. A picture's description (its alt text), when the writer gave one, is read first: that
   needs no reading of letters. Returns { ready: [{ found, src }] (from descriptions), ask: [post] }.

   And the posts that name a day in words but no time, with a picture (the owner asked for it,
   2026-12-02: an event's post often has its time and place only in the picture): the picture is read
   for what the words leave open (lib/ocr.mjs fillsInPicture). Only for a day that is not over; the
   nearest day first; `most` of them too, beside the others. They stand first in `ask`. */
/* Ten posts for an account: the owner's number (ten of each kind since 2026-12-02). */
export const PICTURE_POSTS = 10;
export function picturePosts(posts, handle, now = Date.now(), most = PICTURE_POSTS) {
  const ready = [], ask = [], fill = [], today = jstDay(now);
  const open = [...posts].filter(p => p && p.at && !p.sensitive && (p.pics || []).length)
    .map(p => [p, announcedIn(p.text, p.at).filter(e => (e.until || e.date) >= today && !e.open && !e.start).map(e => e.date).sort()[0]]).filter(x => x[1])
    .sort((a, b) => a[1].localeCompare(b[1]) || String(b[0].at).localeCompare(String(a[0].at))).map(x => x[0]);
  for (const post of open) {
    const told = post.pics.map(p => p.alt).filter(a => a && a.length > 12).flatMap(a => eventsInPicture(a, post, handle, now));
    if (told.length) ready.push(...told);
    else if (fill.length < most) fill.push(post);
  }
  const recent = [...posts].filter(p => p && p.at && !p.sensitive && (p.pics || []).length && now - Date.parse(p.at) < 21 * 86400e3)
    .map(p => [p, pictureWorth(p.text)]).filter(x => x[1] > 0)
    .sort((a, b) => b[1] - a[1] || String(b[0].at).localeCompare(String(a[0].at))).map(x => x[0]);
  for (const post of recent) {
    /* (a plan told in passing is no announcement: the picture of such a post is still read, and what it
       says has the last word: amended) */
    if (announcedIn(post.text, post.at).length) continue;
    const told = post.pics.map(p => p.alt).filter(a => a && a.length > 12).flatMap(a => eventsInPicture(a, post, handle, now));
    if (told.length) ready.push(...told);
    else if (ask.length < most) ask.push(post);
  }
  return { ready, ask: [...fill, ...ask] };
}
export { eventsInPicture };

/* The rules of extract.mjs as a number: what was kept under older rules is not carried over. */
export const RULES = 9;
/* The days gone by are kept, to be seen in the calendar (the owner asked for it, 2026-12-02: an event
   that is over is not taken away there). Not without end, on a device with little room: an account's
   announcements stay for a year after their day (PAST_DAYS: the app hands it to announcements and
   carryOver, which by themselves keep a day), and KEEP_MOST of them at most for an account; when there
   are more, the ones longest over go first (trimPast). What is to come is never let go for room. */
export const PAST_DAYS = 365, KEEP_MOST = 400;
export function trimPast(list, today, most = KEEP_MOST) {
  const all = (list || []).filter(it => it && it.found && it.src);
  if (all.length <= most) return all;
  const end = it => it.found.until || it.found.date;
  const over = all.map((it, i) => [end(it), i]).filter(x => x[0] < today).sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]);
  const gone = new Set(over.slice(0, all.length - most).map(x => x[1]));
  return all.filter((it, i) => !gone.has(i));
}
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

/* The groups among the favourites (the owner asked for them, 2026-12-02): a group has its own account of
   X, and members, each a favourite too (`group` on a member: the name of the group's own account).
   → Map(an account's name in small letters → { main, members }) for every account that is in a group,
   the group's own account and its members. An account put out of sight is in none; nor is a member whose
   group's own account is out of sight, gone, or itself a member. The group's own account may be one of
   the reader's own making (the owner asked for it, 2026-12-02: a group is made here too, not only from
   an account of X): nothing is read for it, so its members' announcements for the same day are one
   event among themselves, and what the reader writes in for it has its members in it (lib/own.mjs). */
export function groupsOf(accounts) {
  const low = h => String(h).toLowerCase(), seen = (accounts || []).filter(a => a && a.h && !a.hidden);
  const byName = new Map(seen.map(a => [low(a.h), a])), out = new Map();
  for (const a of seen) {
    const main = typeof a.group === 'string' && a.group ? byName.get(low(a.group)) : null;
    if (!main || main === a || main.group) continue;
    let g = out.get(low(main.h));
    if (!g) { g = { main: main.h, members: [] }; out.set(low(main.h), g); }
    g.members.push(a.h);
    out.set(low(a.h), g);
  }
  return out;
}

/* Is the event on that day? (A run of several days is on every day of it.) */
export const onDay = (e, day) => e.date <= day && day <= (e.until || e.date);
/* The day an event is listed under from `today` on: its day, or today for a run that has begun. */
export const showDay = (e, today) => (e.date < today ? today : e.date);

/* ---------- what the reader changes by hand ----------
   Reading is not always right (a letter misread in a picture, a day taken for another), so an event can
   be corrected or put away. A correction belongs to the announcement it corrects: the post and the day
   that was read from it. It is kept apart from what is read, so reading the post again does not undo it.

     edits   { [key]: { title?, date?, until?, open?, start?, venue?, pref?, memo?, hidden?, at } }
     key     '<post id>:<the day as it was read>' */
/* (`day0`: the day as it was first read, of an event that a notice moved to another day: amended)
   (`n`: the second and the later plans that one post tells in passing, lib/extract.mjs: '<post id>_<n>:<day>') */
export const editKey = (found, src) => ((/\/status\/(\d+)$/.exec(String((src && src.post) || '')) || [])[1] || String((src && src.h) || '')) + (found.n ? '_' + found.n : '') + ':' + (found.day0 || found.date);
/* (`end`: the time an event ends. No post is read for it: the reader writes it in.) */
const FIELDS = ['title', 'date', 'until', 'open', 'start', 'end', 'venue', 'memo'];
const DAYISH = /^\d{4}-\d{2}-\d{2}$/, CLOCKISH = /^\d{2}:\d{2}$/, KEYISH = /^[A-Za-z0-9_]{1,25}:\d{4}-\d{2}-\d{2}$/;
/* One announcement with its correction, or null when it was put away. */
export function applyEdit(item, edits) {
  const key = editKey(item.found, item.src), edit = edits && edits[key];
  const found = { ...item.found, key };
  if (!edit) return { found, src: item.src };
  if (edit.hidden) return null;
  /* Made one with another event by hand (`join`: the key of an announcement of that event); or parted
     from the others by hand (`apart`): an event of its own, whatever the rules would make of it. */
  if (typeof edit.join === 'string' && KEYISH.test(edit.join) && edit.join !== key) found.join = edit.join;
  else if (edit.apart === true) found.apart = true;
  const changed = {};
  for (const k of FIELDS) {
    if (!(k in edit)) continue;
    const v = String(edit[k] == null ? '' : edit[k]).trim();
    /* The memo is the reader's own words: any, or none; two thousand letters at most. */
    if (k === 'memo') { changed.memo = [...v].slice(0, 2000).join(''); continue; }
    if (k === 'title' && !v) continue;
    if (k === 'date' && !DAYISH.test(v)) continue;
    if (k === 'until' && v && (!DAYISH.test(v) || v <= (changed.date || found.date))) continue;
    if ((k === 'open' || k === 'start' || k === 'end') && v && !CLOCKISH.test(v)) continue;
    /* Kept the same as it was read: not a correction. */
    if (v === String(found[k] == null ? '' : found[k])) continue;
    changed[k] = v;
  }
  /* The prefecture: the one chosen by hand (one of the 47, or none), else the one the corrected place
     is in. Chosen the same as the place as read gives it, it is not a correction. */
  const chosen = 'pref' in edit && (edit.pref === '' || PREFS.includes(edit.pref)) ? edit.pref : null;
  if (chosen != null) { if ('venue' in changed || chosen !== (found.pref || prefOfPlace(found.venue))) changed.pref = chosen; }
  else if ('venue' in changed) changed.pref = prefOfPlace(changed.venue);
  if ('title' in changed) found.auto = false;
  /* (a start time written by the reader is no guess any more) */
  if ('start' in changed) delete found.guess;
  return { found: { ...found, ...changed, edited: changed }, src: item.src };
}

/* The memo of an event: what the reader wrote, else the words it was read from, whole: the post's own
   words, and under them the words read off its picture when the event was read from a picture (the owner
   asked for them there, 2026-11-30). When several accounts announced it, each one's words under its name,
   with the link to its post. */
export const PICTURE_WORDS = '【画像から読み取った文章】';
const wordsOf = a => [a.text, a.note ? NOTICE_WORDS + '\n' + a.note : '', a.read ? PICTURE_WORDS + '\n' + a.read : ''].filter(Boolean).join('\n\n');
export function memoOf(e, nameOf = h => '@' + h) {
  if (typeof e.memo === 'string') return e.memo;
  const acts = (e.acts || []).filter(a => a.text || a.read);
  /* (a member shown in its group's event without having announced it has no words, and is not counted) */
  if ((e.acts || []).filter(a => !a.member).length <= 1) return acts.length ? wordsOf(acts[0]) : '';
  return acts.map(a => `${nameOf(a.h)}（@${a.h}）\n${wordsOf(a)}` + (a.post ? '\n' + a.post : '')).join('\n\n');
}

/* Several accounts' announcements as one list of events, from `today` on (runs that have begun included),
   with the reader's corrections.
   Events can be made one by hand (the owner asked for it, 2026-12-02: in the editing, events are chosen
   and made one with the event that is edited). An announcement made one with another event
   (edits[key].join: the key of an announcement of that event) joins it after everything else has found
   its place; when the event it was joined to is not there (put away, gone, its favourite out of sight),
   it is an event of its own again, as it was read. An announcement parted from the others by hand
   (edits[key].apart) is an event of its own: it is put down after the rules have had their say, so that
   nothing joins it by them; what is made one with it by hand joins it all the same.
   `groups` (groupsOf): the groups among the favourites (the owner asked for them, 2026-12-02). The
   group's own account speaks first, so that its events are the ones the members' announcements join;
   and an event the group's own account announced has the group's members in it, also those who did not
   announce it themselves (they are shown, and have no words in it). */
export function mergeAll(lists, today, edits = {}, groups = null) {
  const events = [], low = h => String(h).toLowerCase();
  const groupOf = groups && groups.size ? h => groups.get(low(h)) || null : null;
  const isMain = h => { const g = groupOf && groupOf(h); return !!g && low(g.main) === low(h); };
  const how = groupOf ? { groupOf } : null;
  let drawn = [];
  const all = [], alone = [];
  for (const list of lists) {
    for (const item of list || []) {
      if (!item || !item.found || !item.src) continue;
      const it = applyEdit(item, edits);
      if (it && (it.found.until || it.found.date) >= today) all.push(it);
    }
  }
  for (const first of groupOf ? [true, false] : [null]) {
    for (const it of all) {
      if (first != null && isMain(it.src.h) !== first) continue;
      if (it.found.join) drawn.push(it); else if (it.found.apart) alone.push(it); else addEvent(events, it.found, it.src, null, how);
    }
  }
  for (const it of alone) addEvent(events, it.found, it.src, null, { alone: true });
  const holds = k => events.find(e => e.acts.some(a => a.keys.includes(k)));
  for (let moved = true; drawn.length && moved;) {
    moved = false;
    const still = [];
    for (const it of drawn) { const into = holds(it.found.join); if (into) { addEvent(events, it.found, it.src, into); moved = true; } else still.push(it); }
    drawn = still;
  }
  for (const it of drawn) addEvent(events, it.found, it.src, null, how);
  if (groupOf) {
    for (const e of events) {
      const g = e.acts.map(a => groupOf(a.h)).find((x, i) => x && isMain(e.acts[i].h));
      /* (a plan the group's own account told in passing is its own: the members are not in it) */
      if (!g || e.plan) continue;
      for (const m of g.members) if (!e.acts.some(a => same(a.h, m))) e.acts.push({ h: m, turn: '', post: '', at: '', text: '', read: '', pics: [], image: false, keys: [], member: true });
    }
  }
  return events.sort((a, b) => showDay(a, today).localeCompare(showDay(b, today)) || (a.start || a.open || '99').localeCompare(b.start || b.open || '99') || a.title.localeCompare(b.title, 'ja'));
}
