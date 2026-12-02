/* views.mjs: the screens that show events: today, the weekend, the calendar, search, the favourites,
   one account, and naming an account. Each gives the nodes of its screen; app/main.mjs puts them up.

   An event on the screen is as on the web page of the same name (the owner's choices, 2026-11-30): a box
   of its own, its day as the heading with the link to its post on X beside the day, and under it the row
   that says what, when, where and who. Opened, it shows its memo (the post's words, or the reader's own),
   the link to Google Calendar and the editing, and nothing else: what the row says is not said again, and
   the post's picture is not shown. */
import { h, icon, PIN, CHEV, CROSS, PEN, STAR, CAL, LEFT, RIGHT, UP, TOP, LINES, confirmBox, nameBox, formBox, photoOpen, photoDraw, photoCut, toast } from './dom.mjs';
import {
  S, DEMO, hooks, nav, t, W, lang, weekStart, region, holidayName, wdClass, kindOf, prefShown, titleOf, memoFor,
  key, has, nameOf, shownName, givenName, rename, isOwn, hueFor, paint, photoFor, setPhoto, faceFor, faceNow, listOf, pastEvents, groupsNow, setGroups, listedNow, inOrder, moveAccount, lookFurther, foundFor, relatedOf, rebuild, save, within, keysOf, read, keep, pictures, refresh, register, unregister, showAccount, showArea, putAwayCount, showPutAway, namesIn, why, stateWord, run,
  ownOf, addOwn, changeOwn, removeOwn,
  addDays, dow, fold, httpsOnly, xPost,
} from './core.mjs';
import { mergeAll, memoOf, onDay, showDay, editKey } from '../lib/merge.mjs';
import { googleLink, LABELS, signature } from '../lib/calendar.mjs';
import { syncMemo } from '../lib/memo.mjs';
import { PREFS, prefOfPlace } from '../lib/places.mjs';
import { icsOf } from '../lib/ics.mjs';
import { monthGrid, weekOrder, addMonths, monthFlick } from '../lib/dates.mjs';
import { kindWord, prefWord } from '../lib/i18n.mjs';
import { firstLetter, NAME_MOST } from '../lib/names.mjs';
import { bracketOf } from '../lib/groups.mjs';
import { ownKey, withOwn, HUES, photoOf, fitPhoto, fewOf, PHOTO_SIDE, PHOTO_MOST, PHOTO_ZOOM, OWN_MOST } from '../lib/own.mjs';
import * as native from './native.mjs';

/* An account's round picture: the first letter of its name on a colour (one of its own, from its
   name, or the one the reader chose for it), or a photo the reader chose for it on the device (the
   owner asked for both, 2026-12-01: every favourite's picture is the reader's to change). No picture is
   fetched from X, and no picture element is put on the page: a photo is the round's own ground, where
   nothing but a small picture made on the device can stand (lib/own.mjs photoOf). */
const tint = handle => { let n = 2166136261; for (const c of key(handle)) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0; return n % 360; };
function round(handle, name, size, hue, photo) {
  const cls = 'av' + (size ? ' ' + size : '');
  const pic = photoOf(photo);
  if (pic) return h('span', { class: cls + ' photo', style: `background-image:url("${pic}")`, 'aria-hidden': 'true' });
  /* The first letter as the eye sees it: a name the reader wrote may begin with an emoji of several parts. */
  return h('span', { class: cls, style: `background:hsl(${hue != null ? hue : tint(handle)} 62% 46%)`, 'aria-hidden': 'true', text: firstLetter(name || handle).toUpperCase() });
}
/* (Which picture: the photo the reader chose; else, when the reader chose a colour, the letter on it;
   else the account's own picture on X, which a favourite of X has at first (the owner asked for it,
   2026-12-02; core.mjs faceFor: a small copy kept on the device); else the letter on its own colour.) */
const pictureOf = (handle, hue, photo) => photo || (hue == null ? faceFor(handle) : '');
export function avatar(handle, name, size) {
  const hue = hueFor(handle);
  return round(handle, name, size, hue, pictureOf(handle, hue, photoFor(handle)));
}
/* Whose events are on a day, as small round pictures under the day's number of events (the owner asked
   for it, 2026-12-01: in today's strip of days, and in the month's calendar). Each favourite once, in the
   order of the favourites (the owner asked for it, 2026-12-02: the reader's first favourite first); three
   at most, the first three when there are more, and nothing that says so (the owner, 2026-12-02: no "…").
   They say nothing to a screen reader: the day's own words say how many events it has. */
function dayMarks(on) {
  const seen = [];
  for (const e of on) for (const a of e.acts) if (!seen.some(x => key(x) === key(a.h))) seen.push(a.h);
  return h('span', { class: 'marks', 'aria-hidden': 'true' }, fewOf(inOrder(seen, x => x), 3).map(x => avatar(x, nameOf(x), 'tiny')));
}
const en = () => lang() === 'en';
/* A day as a heading: 12月5日(土) / Sat, Dec 5 — the weekday in its own colour. */
const dayWords = d => (en() ? [h('span', { class: 'w', text: W.wd(d) }), ', ' + W.md(d)] : [W.md(d), h('span', { class: 'w', text: `(${W.wd(d)})` })]);
const dayTags = d => [
  d === S.today ? h('span', { class: 'tag', text: t('tag.today') }) : d === addDays(S.today, 1) ? h('span', { class: 'tag', text: t('tag.tomorrow') }) : null,
  holidayName(d) ? h('span', { class: 'holiday', text: holidayName(d) }) : null,
];

/* ---------- handing events over ---------- */
/* Events as a calendar file, made here and handed to wherever the reader chooses. No connection needed.
   Nothing is said when it worked (the owner, 2026-12-01: no passing message for what the screen shows;
   it stood over the foot of the screen, and the next press had to wait for it). Only what could not be
   done is said. */
export async function calendarFile(events, name) {
  if (!events.length) { toast(t('ics.none')); return 'none'; }
  const text = icsOf(events, { nameOf, labels: LABELS[lang()], name: t('ics.name') });
  const r = await native.shareFile({ name, mime: 'text/calendar', text, title: t('ics.name') });
  if (r === 'failed') toast(t('share.failed'));
  return r;
}
/* The link to Google's own page for making an event was pressed. The page opens by itself (it is a
   plain link); here the app remembers that the event was handed over, and as what, so that it can say
   so, and say when the event has changed since. With no connection Google's page cannot open: the
   event is put on a list to hand over later instead. */
export function handToGoogle(ev, e) {
  const keys = keysOf(e);
  if (DEMO || !keys.length) return;
  if (!S.online) {
    ev.preventDefault();
    for (const k of keys) S.gcal.later[k] = Date.now();
    save(); toast(t('gcal.offline'));
    S.reopen = keys[0]; hooks.route(true);
    return;
  }
  const sig = signature(e);
  for (const k of keys) { S.gcal.sent[k] = { at: Date.now(), sig }; delete S.gcal.later[k]; }
  save();
  /* After the other app has come up: the mark shows when the reader is back. */
  setTimeout(() => { S.reopen = keys[0]; hooks.route(true); }, 800);
}
export const sentOf = e => keysOf(e).map(k => S.gcal.sent[k]).find(Boolean) || null;
export const waiting = e => keysOf(e).some(k => S.gcal.later[k]);
/* The link that opens Google Calendar with the event, its memo with it, in the language in use. */
export const googleFor = (e, cls = 'btn small ghost gcal') => h('a', { class: cls, href: googleLink(e, nameOf, memoFor(e), LABELS[lang()]), target: '_blank', rel: 'noopener', text: t(sentOf(e) ? 'ev.gcalAgain' : 'ev.gcal'), onclick: ev => handToGoogle(ev, e) });

/* ---------- pieces ---------- */
/* The memo as it is shown: its https links can be followed, the rest is words. */
const linked = text => String(text).split(/(https:\/\/[\w\-.~:/?#@!$&()*+,;=%]+)/).flatMap((part, i) => {
  if (!(i % 2)) return part ? [part] : [];
  const tail = (/[.,;:!?)]+$/.exec(part) || [''])[0], url = httpsOnly(part.slice(0, part.length - tail.length));
  return url ? [h('a', { href: url, target: '_blank', rel: 'noopener', text: url }), ...(tail ? [tail] : [])] : [part];
});
/* An event: a row that says what, when, where and who; opened, its memo (the post's words, or the
   reader's own), the link to Google Calendar and the editing. What the row already says is not said
   again below it (the owner's choice). The link to its post on X is beside its day (eventBox). */
export function eventCard(e, opened) {
  /* With no doors or start written, a single act's own time is the time to show. */
  const turn = !e.start && !e.open && e.acts.length === 1 ? e.acts[0].turn : '';
  const time = e.start || e.open || turn;
  /* Who: in the order of the favourites, the reader's first favourite first (the owner asked for it, 2026-12-02). */
  const acts = inOrder(e.acts), names = acts.map(a => nameOf(a.h));
  /* The app's own: was it handed to a calendar, has it changed since, is it waiting to be handed over. */
  const sent = sentOf(e), later = !sent && waiting(e);
  const tags = [
    e.own ? h('span', { class: 'own', text: t('own.tag') }) : null,
    e.kind && e.kind !== 'ライブ' && e.kind !== 'イベント' && !e.title.includes(e.kind) ? h('span', { text: kindOf(e) }) : null,
    e.until ? h('span', { class: 'num', text: W.span(e.date, e.until) }) : null,
    e.price === '入場無料' ? h('span', { class: 'free', text: t('ev.free') }) : null,
    /* (read from a picture, whole; or its post names the day and a picture added the time or the place:
       the owner asked for pictures to be read for them, 2026-12-02. Either may be misread: it is said.) */
    e.image ? h('span', { class: 'pic', text: t('ev.fromPicture') }) : e.filled && !e.edited ? h('span', { class: 'pic', text: t('ev.partPicture') }) : null,
    /* (a notice changed it, put it off or called it off: the owner asked for such notices to be followed, 2026-12-02) */
    e.changed ? h('span', { class: 'pic note-' + e.changed, text: t('ev.' + (e.changed === 'cancel' ? 'calledOff' : e.changed === 'postpone' ? 'putOff' : 'changed')) }) : null,
    e.edited ? h('span', { class: 'hand', text: t('ev.edited') }) : null,
    sent ? (sent.sig && sent.sig !== signature(e) ? h('span', { class: 'cal wait', text: t('ev.sentChanged') }) : h('span', { class: 'cal', text: t('ev.sent') })) : later ? h('span', { class: 'cal wait', text: t('ev.later') }) : null,
  ].filter(Boolean);
  const note = memoFor(e);
  const google = googleFor(e);
  /* (Under the time: 開始, 開場, 出番, or when it ends. A time that was only told from the time of the post,
     for a plan told in passing, says 「推測」: the owner asked for that word, 2026-12-03.) */
  return h('details', { class: 'ev', 'data-id': e.id, 'data-keys': keysOf(e).join(' '), open: opened || null },
    h('summary', null,
      h('div', { class: 'time num' + (time ? '' : ' none') }, h('b', { text: time ? W.clock(time) : t('ev.noTime') }), time ? h('span', { text: e.end && (e.start || e.open) ? t('ev.to', W.clock(e.end)) : t(e.start ? (e.guess ? 'ev.guess' : 'ev.start') : e.open ? 'ev.doors' : 'ev.turn') }) : null),
      h('div', null,
        tags.length ? h('div', { class: 'tags' }, tags) : null,
        h('h3', { text: titleOf(e) }),
        e.venue ? h('p', { class: 'place' }, icon(PIN), h('span', { text: e.venue + (e.pref ? '・' + prefShown(e.pref) : '') })) : null,
        acts.length ? h('p', { class: 'who' }, acts.slice(0, 4).map(a => avatar(a.h, nameOf(a.h))), h('span', { text: names.slice(0, 2).join(t('ev.names')) + (names.length > 2 ? t('ev.others', names.length - 2) : '') })) : null),
      icon(CHEV, 'chev')),
    h('div', { class: 'body' },
      note ? h('div', { class: 'memo' }, h('div', { class: 'label' }, t('edit.memo'), e.noted ? h('span', { class: 'hand', text: t('ev.edited') }) : null), h('div', { class: 'text' }, linked(note))) : null,
      editor(e, google, note) || h('div', { class: 'links' }, google)));
}
/* Correcting an event by hand: its name, day, times, place and memo; putting it away; taking the correction
   back. The correction is kept for every announcement the event was read from, on this device.
   The memo follows the rest: a name, day, time or place corrected is corrected in the memo's words too
   (lib/memo.mjs). Nothing follows the memo: the memo rewritten changes the memo only. */
const CORRECTED = ['title', 'date', 'until', 'open', 'start', 'end', 'venue', 'pref', 'memo'];
function editor(e, google, note) {
  if (e.own) return ownEditor(e, google);
  const keys = keysOf(e);
  if (DEMO || !keys.length) return null;
  const box = h('div', { class: 'edit' });
  const done = () => { rebuild(); save(); S.reopen = keys[0]; hooks.route(true); };
  /* The event's announcements: its own, and the ones made one with it by hand (their mark names the
     event they joined; what was corrected in the event is kept with its own announcements only, so that
     an announcement parted from it again is as it was read). A merged event put away is put away whole. */
  const drawn = () => keys.filter(k => (S.edits[k] || {}).join), own = () => keys.filter(k => !(S.edits[k] || {}).join);
  /* (an announcement parted from the others by hand keeps that mark, whatever is corrected in it) */
  const apart = k => ((S.edits[k] || {}).apart ? { apart: true } : {});
  const put = edit => {
    const row = Object.fromEntries(Object.entries(edit).filter(([f]) => f !== 'join' && f !== 'apart'));
    for (const k of drawn()) { const had = { ...S.edits[k] }; if (row.hidden) had.hidden = true; else delete had.hidden; S.edits[k] = had; }
    for (const k of own()) S.edits[k] = { ...row, ...apart(k), at: Date.now() };
    done();
  };
  const clear = () => { for (const k of own()) { if (apart(k).apart) S.edits[k] = { apart: true, at: Date.now() }; else delete S.edits[k]; } done(); };
  const shown = on => { const m = box.parentNode && box.parentNode.querySelector('.memo'); if (m) m.hidden = !on; };
  /* Put away, with a question first: what was corrected before stays under it, and is there when the
     event is shown again. Its button stands beside the editing's, not among its fields (the owner asked
     for it, 2026-12-01). */
  const away = async () => { if (await confirmBox(t('edit.hide.ask'), t('dlg.hide'), t('dlg.cancel'), true)) put({ ...(S.edits[own()[0] || keys[0]] || {}), hidden: true }); };
  /* Events made one by hand (the owner asked for it, 2026-12-02), under the memo of the opened event
     (the owner, the same day: 「この予定に統合のボタンは、編集画面開いたら表示ではなく、タブ開いたら、
     メモの下につけて」; before, it stood among the fields of the editing and was kept when the editing
     was saved). The other events of the day are listed, each with a box to tick: ticked, it is made one
     with this event, at once (its announcements are marked with one of this event's own), and its
     accounts are in this event. (An event of the reader's own is not among them: it has no announcement
     to join by.)
     What is one with this event already, beside its first account's own announcements, is listed too,
     ticked: made one with it by hand, or by the rules (the same place, the same name, the same group).
     Unticked, it is parted from the event, at once, and stays parted (the owner, 2026-12-02: what a
     member does alone is to stand by itself; where the rules take it for the group's event, the reader
     says otherwise here). */
  const joinsBox = () => {
    const told = new Map();
    for (const acc of S.accounts) for (const it of listOf(acc.h)) told.set(editKey(it.found, it.src), it);
    const tick = (label, on, press) => { const input = h('input', { type: 'checkbox', checked: on || null, onchange: () => press(input.checked) }); return h('label', { class: 'pick' }, input, h('span', { text: label })); };
    const words = (time, name, place, who) => [time ? W.clock(time) : '', name, place, who.join(t('ev.names'))].filter(Boolean).join(' ・ ');
    const first = e.acts.length ? e.acts[0].h : '';
    const parts = new Map();
    for (const a of e.acts) for (const k of a.keys || []) {
      const byHand = !!(S.edits[k] || {}).join;
      if (!byHand && key(a.h) === key(first)) continue;
      const it = told.get(k), id = it ? it.src.h.toLowerCase() + '|' + it.found.title : k;
      if (!parts.has(id)) parts.set(id, { keys: [], label: it ? words(it.found.start || it.found.open, it.found.title, it.found.venue, [nameOf(it.src.h)]) : t('edits.gone') });
      parts.get(id).keys.push(k);
    }
    const others = [...pastEvents(), ...S.events].filter(x => x.id !== e.id && !x.own && x.date === e.date && keysOf(x).length);
    if (!parts.size && !others.length) return null;
    const join = x => {
      const mine = own()[0];
      if (!mine) return;
      for (const k of keysOf(x)) { S.edits[k] = { ...(S.edits[k] || {}), join: mine, at: Date.now() }; delete S.edits[k].apart; }
      done();
    };
    /* (parted: what was made one by hand keeps what was corrected in it before; what the rules had made
       one carries the event's corrections, which are the event's and are left behind) */
    const part = ks => {
      for (const k of ks) {
        const had = S.edits[k] || {};
        S.edits[k] = had.join ? { ...Object.fromEntries(Object.entries(had).filter(([f]) => f !== 'join')), apart: true, at: Date.now() } : { ...(had.hidden ? { hidden: true } : {}), apart: true, at: Date.now() };
      }
      done();
    };
    return h('div', { class: 'f wide joins' }, h('span', { text: t('edit.join') }),
      [...parts.values()].map(p => tick(p.label, true, on => { if (!on) part(p.keys); })),
      others.map(x => tick(words(x.start || x.open, titleOf(x), x.venue, x.acts.map(a => nameOf(a.h))), false, on => { if (on) join(x); })));
  };
  /* (the two are kept together: where the row breaks on a narrow screen, "hide" is still beside "edit") */
  /* (a day with no other event has no such list: nothing stands in its place) */
  const closed = () => { shown(true); box.replaceChildren(...[joinsBox(), h('div', { class: 'links' }, google,
    h('span', { class: 'pair' },
      h('button', { class: 'btn small ghost open', type: 'button', onclick: open, text: t('edit.open') }),
      h('button', { class: 'btn small ghost hide', type: 'button', 'aria-label': t('edit.hide'), text: t('edit.hideShort'), onclick: away })),
    e.edited || e.noted ? h('button', { class: 'btn small ghost undo', type: 'button', text: t('edit.revert'), onclick: clear }) : null)].filter(Boolean)); };
  const clock = v => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : '');
  const field = (label, input, wide) => h('label', { class: 'f' + (wide ? ' wide' : '') }, h('span', { text: label }), input);
  /* The memo as the post gives it: a memo left as that is not kept as a correction, and follows the post. */
  const asRead = memoOf({ ...e, memo: undefined }, nameOf);
  const open = () => {
    const title = h('input', { type: 'text', name: 'title', value: e.title, maxlength: '80', enterkeyhint: 'done' });
    const date = h('input', { type: 'date', name: 'date', value: e.date }), until = h('input', { type: 'date', name: 'until', value: e.until || '' });
    /* The times, in words anybody uses (the owner, 2026-12-02: 「開始時刻、終了時刻」; and 「場所」, not
       「会場」): when it starts and when it ends. The time the doors open is a show's own matter: its
       field is there for an event whose post says one. */
    const doors = h('input', { type: 'time', name: 'open', value: clock(e.open) }), start = h('input', { type: 'time', name: 'start', value: clock(e.start) });
    const end = h('input', { type: 'time', name: 'end', value: clock(e.end) });
    const venue = h('input', { type: 'text', name: 'venue', value: e.venue, maxlength: '60', enterkeyhint: 'done' });
    /* The prefecture: it follows the place as the place is typed (箱根 → 神奈川県), until it is chosen by
       hand, for a place whose name does not say it, or says it wrong. */
    let chose = false;
    const pref = h('select', { name: 'pref', onchange: () => { chose = true; } }, h('option', { value: '', text: t('edit.prefNone') }), PREFS.map(p => h('option', { value: p, text: prefShown(p), selected: p === e.pref || null })));
    venue.addEventListener('input', () => { if (!chose) pref.value = prefOfPlace(venue.value); });
    const memoField = h('textarea', { name: 'memo', rows: '6', maxlength: '2000' });
    memoField.value = note;
    box.replaceChildren(h('div', { class: 'form' },
      field(t('edit.title'), title, true), field(t('edit.date'), date), field(t('edit.until'), until), field(t('edit.start'), start), field(t('edit.end'), end),
      clock(e.open) ? field(t('edit.doors'), doors) : null,
      field(t('edit.venue'), venue, true), field(t('edit.pref'), pref, true), field(t('edit.memo'), memoField, true),
      h('div', { class: 'links' },
        h('button', { class: 'btn small save', type: 'button', text: t('edit.save'), onclick: () => {
          /* Only what was changed here is kept as a correction, beside the corrections made before. So
             the memo rewritten alone is a matter of the memo alone: the row stays as it was read (the
             owner's choice), and is not marked as corrected. */
          const before = { title: e.title, date: e.date, until: e.until || '', open: clock(e.open), start: clock(e.start), end: clock(e.end), venue: e.venue || '', pref: e.pref || '' };
          const typed = { title: title.value.trim() || e.title, date: date.value || e.date, until: until.value, open: doors.value, start: start.value, end: end.value, venue: venue.value.trim(), pref: pref.value };
          const had = S.edits[own()[0] || keys[0]] || {}, next = {};
          for (const k of CORRECTED) if (k in had) next[k] = had[k];
          const changed = {};
          for (const k of Object.keys(typed)) if (typed[k] !== before[k]) changed[k] = next[k] = typed[k];
          /* What was corrected in the row is corrected in the memo too, where the memo says it
             (lib/memo.mjs). The other way round nothing follows: the memo changes the memo only. */
          const memoNow = syncMemo(memoField.value, e, { title: e.title, venue: e.venue, date: e.date, until: e.until, open: e.open, start: e.start, ...changed });
          if (memoNow.trim() === asRead.trim()) delete next.memo; else next.memo = memoNow;
          if (Object.keys(next).length) put(next); else clear();
        } }),
        h('button', { class: 'btn small ghost', type: 'button', text: t('edit.cancel'), onclick: closed }))));
    shown(false);
    title.focus();
  };
  closed();
  return box;
}
/* ---------- the reader's own events ----------
   An event written in by hand (the owner asked for it, 2026-12-01): on the calendar's screen a new one,
   in the event itself the rewriting of it. Whose it is, is chosen among the favourites, or left open.
   There is no post behind it and nothing "as read": it is changed by rewriting and taken away by
   deleting (lib/own.mjs). */
function ownFields(o) {
  const clock = v => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : '');
  const field = (label, input, wide) => h('label', { class: 'f' + (wide ? ' wide' : '') }, h('span', { text: label }), input);
  const title = h('input', { type: 'text', name: 'title', value: o.title || '', maxlength: '80', enterkeyhint: 'done' });
  const date = h('input', { type: 'date', name: 'date', value: o.date || S.today }), until = h('input', { type: 'date', name: 'until', value: o.until || '' });
  /* (When it starts and when it ends: the owner's words, 2026-12-02. The time the doors open is not
     asked for here; what was written for one before is kept as it is.) */
  const start = h('input', { type: 'time', name: 'start', value: clock(o.start) }), end = h('input', { type: 'time', name: 'end', value: clock(o.end) });
  const venue = h('input', { type: 'text', name: 'venue', value: o.venue || '', maxlength: '60', enterkeyhint: 'done' });
  /* The prefecture follows the place as it is typed, until it is chosen by hand. */
  let chose = (o.pref || '') !== prefOfPlace(o.venue || '');
  const pref = h('select', { name: 'pref', onchange: () => { chose = true; } }, h('option', { value: '', text: t('edit.prefNone') }), PREFS.map(p => h('option', { value: p, text: prefShown(p), selected: p === o.pref || null })));
  venue.addEventListener('input', () => { if (!chose) pref.value = prefOfPlace(venue.value); });
  /* Whose event it is: one of the favourites, or a name typed here (the owner asked for it, 2026-12-01,
     in place of "(none)"). A name typed is kept among the favourites as an account of the reader's own
     (core.mjs addOwn), and is chosen like them from then on; left empty, the event is nobody's. (An
     account that is a favourite no longer stays chosen under its @name.) */
  const typed = h('input', { class: 'who-new', type: 'text', name: 'who', maxlength: '400', placeholder: t('own.account.name'), 'aria-label': t('own.account.name'), autocomplete: 'off', enterkeyhint: 'done' });
  const who = h('select', { name: 'account', 'aria-label': t('own.account'), onchange: () => { typed.hidden = !!who.value; if (!who.value) typed.focus(); } },
    h('option', { value: '', text: t('own.account.new') }),
    S.accounts.map(a => h('option', { value: a.h, text: a.own ? shownName(a) : shownName(a) + '（@' + a.h + '）', selected: key(a.h) === key(o.h || '') || null })),
    o.h && !has(o.h) ? h('option', { value: o.h, text: '@' + o.h, selected: true }) : null);
  typed.hidden = !!who.value;
  const memo = h('textarea', { name: 'memo', rows: '4', maxlength: '2000' });
  memo.value = o.memo || '';
  const form = h('div', { class: 'form' },
    field(t('edit.title'), title, true), field(t('edit.date'), date), field(t('edit.until'), until), field(t('edit.start'), start), field(t('edit.end'), end),
    field(t('edit.venue'), venue, true), field(t('edit.pref'), pref, true),
    h('div', { class: 'f wide' }, h('span', { text: t('own.account') }), who, typed), field(t('edit.memo'), memo, true));
  /* What was written, or null (and a word why) when it is no event yet: no name, no day, or a day gone by
     (an event that is over is not shown anywhere). */
  const value = () => {
    if (!title.value.trim()) { toast(t('own.needTitle')); title.focus(); return null; }
    if (!date.value) { toast(t('own.needDate')); date.focus(); return null; }
    /* (An event that is over already, seen in the calendar, can still be rewritten: it stays where it is.) */
    const over = !!o.id && (o.until || o.date) < S.today;
    if (!over && (until.value > date.value ? until.value : date.value) < S.today) { toast(t('own.past')); date.focus(); return null; }
    return { title: title.value, date: date.value, until: until.value, open: clock(o.open), start: start.value, end: end.value, venue: venue.value, pref: pref.value, memo: memo.value, h: who.value, who: who.value ? '' : typed.value };
  };
  return { form, value, title };
}
/* The screens go to the event's day, so that what was written is seen at once. */
function followOwn(o) {
  /* (An event that is over stays under its own day, in the calendar; today's strip has no such day.) */
  const over = (o.until || o.date) < S.today;
  const day = !over && o.date < S.today ? S.today : o.date;
  S.calDay = day; S.calMonth = day.slice(0, 7);
  if (!over && day < addDays(S.today, 30)) S.day = day;
  S.reopen = ownKey(o);
}
function ownEditor(e, google) {
  const o = ownOf(e.own);
  if (DEMO || !o) return null;
  const box = h('div', { class: 'edit' });
  const shown = on => { const m = box.parentNode && box.parentNode.querySelector('.memo'); if (m) m.hidden = !on; };
  /* Put away as any event is (the owner, 2026-12-01: put away, not deleted), by the button beside the
     editing's, with a question first, or by sliding its box. It is brought back, or deleted for good, in
     the settings' list of events put away. */
  const away = async () => { if (await confirmBox(t('edit.hide.ask'), t('dlg.hide'), t('dlg.cancel'), true)) putAway(e); };
  const closed = () => { shown(true); box.replaceChildren(h('div', { class: 'links' }, google,
    h('span', { class: 'pair' },
      h('button', { class: 'btn small ghost open', type: 'button', onclick: open, text: t('edit.open') }),
      h('button', { class: 'btn small ghost hide', type: 'button', 'aria-label': t('edit.hide'), text: t('edit.hideShort'), onclick: away })))); };
  const open = () => {
    const f = ownFields(o);
    f.form.append(h('div', { class: 'links' },
      h('button', { class: 'btn small save', type: 'button', text: t('edit.save'), onclick: () => {
        const v = f.value();
        if (!v) return;
        const now = changeOwn(o.id, v);
        if (!now) return toast(t('own.needDate'));
        followOwn(now); hooks.route(true); hooks.status();
      } }),
      h('button', { class: 'btn small ghost', type: 'button', text: t('edit.cancel'), onclick: closed })));
    box.replaceChildren(f.form);
    shown(false);
    f.title.focus();
  };
  closed();
  return box;
}
/* ---------- many events to Google Calendar at once ---------- */
/* At the foot of the calendar (the owner asked for it, 2026-12-01): a period is chosen, and its events
   are written as one calendar file, which Google Calendar's own import reads in at once (on a
   computer: Settings, Import & export). The app signs in nowhere and asks Google nothing, so it does
   not write into a calendar itself. Under the file's button every event of the period has its link to
   Google's page, one by one: that is the way on a phone. What is handed over is marked, as with the
   link, and is left out of the next file unless the reader asks for it.
   The period, and whether the box is open, are kept while the app is open: the screen is drawn again
   when an event is handed over. Its pieces have names of their own (not the names of an event's
   form): it stands on the same screen as the events. */
const bulk = { from: '', to: '', all: false, open: false };
function bulkBox() {
  if (!bulk.from || bulk.from < S.today) { bulk.from = S.today; bulk.to = addDays(S.today, 30); }
  if (bulk.to < bulk.from) bulk.to = bulk.from;
  const body = h('div', { class: 'in' });
  const draw = () => {
    const list = S.events.filter(e => e.date <= bulk.to && (e.until || e.date) >= bulk.from);
    const done = list.filter(sentOf).length, chosen = bulk.all ? list : list.filter(e => !sentOf(e));
    const day = (name, label) => h('label', null, h('span', { text: label }), h('input', { type: 'date', name, value: bulk[name], min: S.today, onchange: ev => {
      const v = ev.target.value;
      if (/^\d{4}-\d{2}-\d{2}$/.test(v)) { bulk[name] = v < S.today ? S.today : v; if (bulk.to < bulk.from) bulk[name === 'from' ? 'to' : 'from'] = bulk[name]; }
      draw();
    } }));
    body.replaceChildren(...[
      h('p', { class: 'note', text: t('bulk.lead') }),
      h('div', { class: 'period' }, day('from', t('bulk.from')), day('to', t('bulk.to'))),
      h('p', { class: 'count num', text: t('bulk.count', list.length, done) }),
      done ? h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'all', checked: bulk.all, onchange: ev => { bulk.all = ev.target.checked; draw(); } }), h('span', { text: t('bulk.all') })) : null,
      h('div', { class: 'go' }, h('button', { class: 'btn small file', type: 'button', disabled: !chosen.length, text: t('bulk.file', chosen.length), onclick: async () => {
        const r = await calendarFile(chosen, `events-${bulk.from}_${bulk.to}.ics`);
        if (r !== 'saved' && r !== 'shared') return;
        for (const e of chosen) { const sig = signature(e); for (const k of keysOf(e)) { S.gcal.sent[k] = { at: Date.now(), sig }; delete S.gcal.later[k]; } }
        save(); hooks.route(true);
      } })),
      list.length ? [
        h('p', { class: 'each', text: t('bulk.each') }), h('p', { class: 'note', text: t('bulk.phone') }),
        h('div', { class: 'box' }, list.map(e => h('div', { class: 'idol later' },
          h('div', { class: 'main' }, h('div', { class: 't' }, h('div', { class: 'name', text: titleOf(e) }),
            h('div', { class: 'handle num', text: [W.mdw(showDay(e, bulk.from)), e.venue, sentOf(e) ? t('ev.sent') : waiting(e) ? t('ev.later') : ''].filter(Boolean).join('・') }))),
          h('div', { class: 'links' }, googleFor(e))))),
      ] : null,
    ].flat(Infinity).filter(Boolean));
  };
  draw();
  return h('details', { class: 'box bulk', id: 'bulk', open: bulk.open, ontoggle: ev => { bulk.open = ev.currentTarget.open; } },
    h('summary', null, h('span', { text: t('bulk.title') }), icon(CHEV, 'chev')), body);
}

/* The button under the calendar, and the fields it opens: a new event for the day chosen. Today's
   screen has the same button under the day's events (the owner asked for it there, 2026-12-01): `day`
   answers the day chosen on the screen the button stands on, when it is pressed. */
function ownAdder(day = () => S.calDay) {
  const box = h('div', { class: 'adder' });
  const closed = () => box.replaceChildren(h('div', { class: 'rowbtns' }, h('button', { class: 'btn ghost add-own', type: 'button', text: t('own.add'), onclick: open })));
  const open = () => {
    const f = ownFields({ date: day() >= S.today ? day() : S.today });
    f.form.append(h('div', { class: 'links' },
      h('button', { class: 'btn small save', type: 'button', text: t('own.save'), onclick: () => {
        const v = f.value();
        if (!v) return;
        const o = addOwn(v);
        if (o === 'full') return toast(t('own.full', OWN_MOST));
        if (!o) return toast(t('own.needDate'));
        followOwn(o); hooks.route(true); hooks.status();
      } }),
      h('button', { class: 'btn small ghost', type: 'button', text: t('edit.cancel'), onclick: closed })));
    /* The bar at the top of the open box closes it again, as the bar of any box that is opened to be
       used does (the owner asked for it, 2026-12-02: 「タブを開いた後、1番上のタブのところを押すと閉じる
       ように」): the way back is not only the button under all the fields. What was typed is let go, as
       with that button. */
    const shut = () => { closed(); const again = box.querySelector('.add-own'); if (again) again.focus({ preventScroll: true }); };
    box.replaceChildren(h('div', { class: 'box ownbox' },
      h('div', { class: 'dayhead' }, h('h3', null, h('button', { class: 'shut', type: 'button', 'aria-expanded': 'true', onclick: shut }, h('span', { text: t('own.new') }), icon(CHEV, 'chev')))),
      h('div', { class: 'edit' }, f.form)));
    f.title.focus();
  };
  closed();
  return box;
}

/* An event in its box: its day as the heading, and beside the day the link to its post on X (the owner's
   choice: beside the day, a line above the event's row); under them the event's row. Each event has a box
   of its own, so that every link is beside its own day, also when several events are on one day.
   The post is the first account's when several announced the event: the memo names the others.
   (The app's own: a public holiday is named beside the day, by the calendar in use.) */
export function eventBox(e, d) {
  const post = e.acts.map(a => xPost(a.post)).find(Boolean);
  const box = h('div', { class: 'box' },
    h('div', { class: 'dayhead ' + wdClass(d) },
      h('h3', null, dayWords(d)), dayTags(d),
      post ? h('a', { class: 'xlink', href: post, target: '_blank', rel: 'noopener', text: t('ev.seePost') }) : null),
    eventCard(e));
  return slideAway(box, e);
}
/* An event is put away by sliding its box sideways (the owner asked for it, 2026-12-01: quickly, one
   after another, and as putting away, not as deleting). The box follows the finger, or the mouse. Let
   go past a third of its width, the event is put away at once, with no question and no message: it is
   brought back at the foot of today's screen. Let go sooner, it comes back. Up and down, the page
   scrolls as ever (touch-action: pan-y), and a press without a slide opens the event as before. With
   the keys, Delete on the event's row does the same. Under the box, as it moves, stands the word for
   what the slide does. An event of the reader's own is put away like any other. */
function putAway(e) {
  const keys = keysOf(e);
  if (!keys.length) return;
  /* (an announcement made one with the event by hand keeps its own mark: it is put away with the event) */
  const joined = k => (S.edits[k] || {}).join;
  const had = Object.fromEntries(Object.entries(S.edits[keys.find(k => !joined(k)) || keys[0]] || {}).filter(([f]) => f !== 'join' && f !== 'apart'));
  for (const k of keys) S.edits[k] = joined(k) ? { ...S.edits[k], hidden: true, at: Date.now() } : { ...had, ...((S.edits[k] || {}).apart ? { apart: true } : {}), hidden: true, at: Date.now() };
  rebuild(); save(); hooks.route(true);
}
function slideAway(box, e) {
  if (DEMO || !keysOf(e).length) return box;
  const wrap = h('div', { class: 'swipe' }, h('div', { class: 'under', 'aria-hidden': 'true' }, h('span', { text: t('edit.hideShort') }), h('span', { text: t('edit.hideShort') })), box);
  const far = () => Math.min(160, box.offsetWidth / 3);
  const place = (x, eased) => {
    box.style.transition = eased ? 'transform .18s ease' : 'none';
    box.style.transform = x ? `translateX(${Math.round(x)}px)` : '';
    wrap.classList.toggle('sliding', !!x);
    wrap.classList.toggle('far', Math.abs(x) >= far());
  };
  let from = null, dx = 0, sliding = false;
  box.addEventListener('pointerdown', ev => {
    /* Anywhere on the box, its links and buttons too (half of the day's bar is a link): only a field
       being written in is left alone. A link that is slid is not followed, and is not dragged away. */
    if ((ev.pointerType === 'mouse' && ev.button !== 0) || ev.target.closest('input, textarea, select')) return;
    from = { x: ev.clientX, y: ev.clientY, id: ev.pointerId }; dx = 0; sliding = false;
  });
  box.addEventListener('dragstart', ev => ev.preventDefault());
  box.addEventListener('pointermove', ev => {
    if (!from || ev.pointerId !== from.id) return;
    /* (a mouse let go outside the box, and back over it with no button held: nothing is slid) */
    if (!sliding && ev.pointerType === 'mouse' && !(ev.buttons & 1)) { from = null; return; }
    const x = ev.clientX - from.x, y = ev.clientY - from.y;
    if (!sliding) {
      if (Math.abs(x) < 12 || Math.abs(x) < Math.abs(y) * 1.5) return;
      sliding = true;
      try { box.setPointerCapture(ev.pointerId); } catch (err) { /* a pointer that cannot be held is followed while it stays over the box */ }
    }
    dx = x; place(dx);
  });
  const end = ev => {
    if (!from || ev.pointerId !== from.id) return;
    const was = sliding, x = dx;
    from = null; sliding = false;
    if (!was) return;
    /* A slide is not a press: the event does not open or close at its end. */
    box.dataset.slid = '1'; setTimeout(() => { delete box.dataset.slid; }, 400);
    if (ev.type === 'pointercancel' || Math.abs(x) < far()) return place(0, true);
    putAway(e);
  };
  box.addEventListener('pointerup', end);
  box.addEventListener('pointercancel', end);
  box.addEventListener('click', ev => { if (box.dataset.slid) { ev.preventDefault(); ev.stopPropagation(); delete box.dataset.slid; } }, true);
  box.addEventListener('keydown', ev => { if (ev.key === 'Delete' && ev.target.matches && ev.target.matches('summary')) { ev.preventDefault(); putAway(e); } });
  return wrap;
}
/* The events of one chosen day (today's strip of days, the calendar). The day is said once (the owner's
   choice, 2026-12-01): by each event's own box, beside the link to its post. Only a day with no event
   has a line of its own, above what is said about it. */
function dayEvents(head, list, day, on, none) {
  head.className = on.length ? 'daysum' : 'sec';
  /* (a day whose events name no place, or no favourite, has no line for it: nothing is written in its stead) */
  head.replaceChildren(...(on.length ? daySummary(on).filter(Boolean) : [h('h2', { class: 'dayline ' + wdClass(day) }, h('span', null, dayWords(day)), dayTags(day)), h('span', { class: 'n num', text: t('n.events', 0) })]));
  list.replaceChildren(...(on.length ? on.map(e => eventBox(e, day)) : [none()]));
}
/* The chosen day at a glance, above its events (the owner asked for it, 2026-12-01): how many events,
   where (the places by their names, without the prefecture) and whose (the favourites that announced
   them). It is made from the events as they are shown, so a place corrected by hand, an event put away
   or a favourite put out of sight is followed here at once. */
const unique = list => [...new Map(list.filter(Boolean).map(x => [fold(x), x])).values()];
function daySummary(on) {
  const places = unique(on.map(e => e.venue)), names = unique(inOrder(on.flatMap(e => e.acts)).map(a => nameOf(a.h)));
  return [
    h('p', { class: 'count num', text: t('n.events', on.length) }),
    places.length ? h('p', { class: 'places', 'aria-label': t('day.places') }, icon(PIN), h('span', { text: places.join(t('day.sep')) })) : null,
    names.length ? h('p', { class: 'names', 'aria-label': t('day.names') }, icon(STAR), h('span', { text: names.join(t('day.sep')) })) : null,
  ];
}
/* A list of events, each under its day. A run that has begun is listed under today. */
export const byDay = list => list.map(e => eventBox(e, showDay(e, S.today)));
export const empty = (title, text, ...more) => h('div', { class: 'empty' }, h('b', { text: title }), text, more);
/* What to say when there is nothing to show at all. */
export function nothingYet() {
  if (!S.accounts.length) return empty(t('empty.noAccounts'), t('empty.noAccounts.text'),
    h('a', { class: 'btn', href: '#/add', text: t('empty.noAccounts.go') }), DEMO ? null : h('a', { class: 'alt', href: '?demo=1', text: t('empty.sample') }));
  if (!S.events.length) return empty(run ? t('empty.reading') : t('empty.none'), run ? t('empty.reading.text') : null,
    run ? null : h('a', { class: 'btn', href: '#/add', text: t('empty.none.go') }));
  return null;
}
/* The field where an account is named. One name: its events show at once. Several: they are added.
   (`words`: the field's own words, where it stands on the screen that adds an account: a word that is
   no account's name is looked for there too.) */
function askBox(value, words = {}) {
  const field = h('textarea', { rows: 1, placeholder: words.placeholder || t('ask.placeholder'), 'aria-label': words.label || t('ask.label'), autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search',
    oninput: () => { field.classList.toggle('tall', /\n/.test(field.value) || field.value.length > 60); if (words.typed) words.typed(field.value); },
    onkeydown: ev => { if (ev.key === 'Enter' && !ev.shiftKey && !/\n/.test(field.value) && !ev.isComposing) { ev.preventDefault(); go(); } } });
  field.value = value || '';
  const go = () => { const v = field.value.trim(); if (v) { field.blur(); S.look = null; location.hash = '#/add?q=' + encodeURIComponent(v); if (nav.lastHash === location.hash) hooks.route(); } };
  return h('div', { class: 'ask' }, field, h('button', { class: 'btn', type: 'button', onclick: go, text: words.go || t('ask.go') }));
}
const counter = n => h('span', { class: 'count num' }, String(n), h('small', { text: t('count.events', n) }));
const daysOfWeekend = () => { const d = dow(S.today); return d === 0 ? [S.today] : d === 6 ? [S.today, addDays(S.today, 1)] : [addDays(S.today, 6 - d), addDays(S.today, 7 - d)]; };

/* ---------- the views ---------- */
export function home() {
  const all = S.events;
  const month = within(all, 30);
  const venues = new Set(month.filter(e => e.venue).map(e => fold(e.venue)));
  const shows = new Map();
  for (const e of month) for (const a of e.acts) shows.set(key(a.h), (shows.get(key(a.h)) || 0) + 1);
  /* Every favourite, in the order of the favourites' screen, each with a button that puts its events out
     of sight or brings them back (the owner asked for it, 2026-12-01). */
  const favChip = a => {
    const name = shownName(a);
    return h('span', { class: 'chip fav' + (a.hidden ? ' off' : '') },
      h('a', { href: '#/account/' + encodeURIComponent(a.h) }, name, a.hidden ? null : h('span', { class: 'n num', text: String(shows.get(key(a.h)) || 0) })),
      DEMO ? null : h('button', { type: 'button', 'aria-pressed': String(!!a.hidden), 'aria-label': t(a.hidden ? 'home.show.label' : 'home.hide.label', name), text: t(a.hidden ? 'home.show' : 'favs.mute'),
        onclick: () => { showAccount(a.h, !!a.hidden); hooks.route(true); hooks.status(); } }));
  };
  const areas = new Map();
  for (const e of month) if (e.pref) areas.set(e.pref, (areas.get(e.pref) || 0) + 1);
  /* An area with the button that puts its events out of sight, or brings them back, as a favourite has
     (the owner asked for it, 2026-12-01): it is pressed here, and is no link to the search any more.
     The areas out of sight come last, each with the button that brings it back. */
  const away = S.settings.areasOut || [];
  const areaChip = (p, n, off) => h('span', { class: 'chip fav area' + (off ? ' off' : '') },
    h('span', { class: 'name' }, prefShown(p), off ? null : h('span', { class: 'n num', text: String(n) })),
    h('button', { type: 'button', 'aria-pressed': String(off), 'aria-label': t(off ? 'home.show.label' : 'home.hide.label', prefShown(p)), text: t(off ? 'home.show' : 'home.hide'),
      onclick: () => { showArea(p, off); hooks.route(true); hooks.status(); } }));
  const days = h('div', { class: 'days', role: 'tablist', 'aria-label': t('home.days') });
  const list = h('div');
  const head = h('div', { class: 'sec' });
  /* The heading is the chosen day's (the owner, 2026-12-01): its date, what it is called (today's,
     tomorrow's, the day after tomorrow's events; any later day is "events" and no more) and how many
     there are. "Today" is never said over another day. */
  const date = h('p', { class: 'date num' }), title = h('h1');
  const show = () => {
    const on = all.filter(e => onDay(e, S.day));
    date.textContent = W.long(S.day) + (holidayName(S.day) ? ' ・ ' + holidayName(S.day) : '');
    title.replaceChildren(t(['home.title', 'home.title.tomorrow', 'home.title.after'][[0, 1, 2].findIndex(n => addDays(S.today, n) === S.day)] || 'home.title.later'), counter(on.length));
    dayEvents(head, list, S.day, on, () => nothingYet() || empty(t('home.dayNone'), t('home.dayNone.text')));
    for (const b of days.children) { const sel = b.dataset.day === S.day; b.classList.toggle('on', sel); b.setAttribute('aria-selected', String(sel)); }
  };
  for (let i = 0; i < 30; i++) {
    const d = addDays(S.today, i), on = all.filter(e => onDay(e, d)), n = on.length;
    days.append(h('button', { class: 'day num ' + wdClass(d), type: 'button', role: 'tab', 'data-day': d, title: holidayName(d) || null, onclick: () => { S.day = d; show(); } },
      h('span', { class: 'mo', text: i === 0 || d.endsWith('-01') ? W.monthName(Number(d.slice(5, 7))) : '' }),
      h('span', { class: 'wd', text: W.wd(d) }), h('span', { class: 'd', text: String(Number(d.slice(8))) }), h('span', { class: 'c' + (n ? ' has' : ''), text: n ? t('n.short', n) : '–' }), dayMarks(on)));
  }
  show();
  const weekend = all.filter(e => daysOfWeekend().some(x => onDay(e, x))).length;
  const later = S.online && !DEMO ? all.filter(waiting).length : 0;
  return [
    h('section', { class: 'hero' },
      date, title,
      askBox('')),
    later ? h('a', { class: 'banner', href: '#/later', text: t('home.later', later) }) : null,
    days, head, list,
    /* Under the last of the day's events: an event written in by hand, for the day chosen in the strip
       (the same button and fields as under the calendar). */
    DEMO ? null : ownAdder(() => S.day),
    all.length ? h('a', { class: 'more', href: '#/weekend', text: t('home.weekend', weekend) }) : null,
    all.length ? h('a', { class: 'more', href: '#/search', text: t('home.all', all.length) }) : null,
    areas.size || away.length ? [h('div', { class: 'sec' }, h('h2', { text: t('home.areas') }), h('span', { class: 'n', text: t('home.areas.note') })),
      /* The sample keeps nothing, so nothing is put out of sight there: its areas stay links to the search. */
      h('div', { class: 'chips areas' }, [...areas].sort((a, b) => b[1] - a[1]).map(([p, n]) => (DEMO
        ? h('a', { class: 'chip', href: '#/search?area=' + encodeURIComponent(p) }, prefShown(p), h('span', { class: 'n num', text: String(n) })) : areaChip(p, n, false))),
        DEMO ? null : away.map(p => areaChip(p, 0, true)))] : null,
    /* The numbers and the favourites come last (the owner, 2026-12-01): above the events they pushed the
       events off the screen as the favourites grew. */
    S.accounts.length ? h('div', { class: 'homefoot' },
      h('p', { class: 'stats num' },
        h('span', null, icon(STAR), h('b', { text: String(S.accounts.length) }), t('home.favs')),
        h('span', null, icon(CAL), h('b', { text: month.length.toLocaleString('en-US') }), t('home.month')),
        h('span', null, icon(PIN), h('b', { text: venues.size.toLocaleString('en-US') }), t('home.venues'))),
      h('div', { class: 'chips' }, h('span', { class: 'label', text: t('home.chips') }), listedNow().all.map(favChip))) : null,
    /* The last thing on the screen (the owner asked for it here, 2026-12-01, out of the settings): the
       way to the events changed by hand, and the button that brings back at once what was put away
       (by a slide, mostly). */
    DEMO ? null : tidy(),
  ];
}
function tidy() {
  const changed = Object.keys(S.edits).length, away = putAwayCount();
  return h('div', { class: 'tidy' },
    h('a', { class: 'more', href: '#/edits', text: t('set.edits', changed) }),
    away ? h('div', { class: 'rowbtns' }, h('button', { class: 'btn ghost clear-away', type: 'button', text: t('home.clear', away),
      onclick: () => { showPutAway(); hooks.route(true); hooks.status(); } })) : null);
}

export function weekend() {
  const days = daysOfWeekend();
  const list = S.events.filter(e => days.some(x => onDay(e, x)));
  return [
    h('a', { class: 'back', href: '#/', text: t('weekend.back') }),
    h('section', { class: 'hero' },
      h('p', { class: 'date num', text: days.map(x => W.mdw(x)).join(' ・ ') }),
      h('h1', null, t('weekend.title'), counter(list.length))),
    list.length ? byDay(list) : h('div', { style: 'margin-top:18px' }, nothingYet() || empty(t('weekend.none'), t('weekend.none.text'))),
  ];
}

export function search(params) {
  const state = { q: params.get('q') || '', area: params.get('area') || '' };
  const all = S.events;
  const areas = new Map();
  for (const e of all) if (e.pref) areas.set(e.pref, (areas.get(e.pref) || 0) + 1);
  /* Found by the words as written and by the app's own words in either language. */
  const index = all.map(e => [e, fold([e.title, e.venue, e.pref, prefWord(e.pref, 'en'), e.kind, kindWord(e.kind, 'en'), e.price, memoFor(e), ...e.acts.flatMap(a => [a.h, nameOf(a.h), givenName(a.h)])].join(' '))]);
  const out = h('div'), count = h('span', { class: 'n num' }), chips = h('div', { class: 'chips' });
  const show = () => {
    const wanted = state.q.split(/[\s　]+/).map(fold).filter(Boolean);
    const list = index.filter(([e, text]) => (!state.area || e.pref === state.area) && wanted.every(w => text.includes(w))).map(([e]) => e);
    count.textContent = t('n.events', list.length);
    out.replaceChildren(...(list.length ? byDay(list) : [nothingYet() || empty(t('search.none'), t('search.none.text'))]));
    chips.replaceChildren(h('button', { class: 'chip' + (state.area ? '' : ' on'), type: 'button', onclick: () => { state.area = ''; show(); } }, t('search.all')),
      ...[...areas].sort((a, b) => b[1] - a[1]).map(([p, n]) => h('button', { class: 'chip' + (state.area === p ? ' on' : ''), type: 'button', onclick: () => { state.area = state.area === p ? '' : p; show(); } }, prefShown(p), h('span', { class: 'n num', text: String(n) }))));
    history.replaceState(null, '', '#/search' + (state.q || state.area ? '?' + new URLSearchParams(Object.entries(state).filter(([, v]) => v)) : ''));
    nav.lastHash = location.hash;
  };
  const q = h('input', { type: 'search', name: 'q', value: state.q, placeholder: t('search.placeholder'), 'aria-label': t('search.label'), autocomplete: 'off', enterkeyhint: 'search', oninput: () => { state.q = q.value; show(); } });
  show();
  return [
    h('section', { class: 'hero' }, h('h1', { text: t('search.title') }), h('p', { class: 'lead', text: t('search.lead') }),
      h('div', { class: 'search', role: 'search' }, q, h('button', { class: 'btn', type: 'button', onclick: () => q.blur(), text: t('search.go') })), chips),
    h('div', { class: 'sec' }, h('h2', { text: t('search.upcoming') }), count), out,
  ];
}

/* The month is turned by a flick sideways on the calendar too (the owner asked for it, 2026-12-02), as a
   page is: to the left for the month after, to the right for the month before. The weeks move with the
   finger inside the calendar's frame (the days' names stay). Let go after a fifth of the calendar's
   width, or after a quick flick (lib/dates.mjs monthFlick), the month is turned, and the new month's
   weeks come in from the side they were drawn from; let go sooner, the weeks go back. The page scrolls up and down as ever
   (touch-action: pan-y), and a flick is not a press: no day is chosen at its end. The two buttons above
   the calendar turn the month as before. `turn(n)`: the month n months on is drawn into the calendar. */
function flickMonth(grid, turn) {
  /* (Where the weeks stand: `eased`, they go there in a moment; else they are there at once.) */
  const place = (x, eased) => {
    grid.classList.toggle('sliding', !eased);
    grid.classList.toggle('eased', !!eased);
    grid.style.setProperty('--slide', Math.round(x) + 'px');
  };
  let from = null, dx = 0, sliding = false, slidAt = -1e9, settle = 0;
  const rest = () => { clearTimeout(settle); grid.classList.remove('sliding', 'eased'); grid.style.removeProperty('--slide'); };
  const home = () => { clearTimeout(settle); place(0, true); settle = setTimeout(rest, 300); };
  grid.addEventListener('transitionend', ev => { if (ev.propertyName === 'transform' && grid.classList.contains('eased')) rest(); });
  grid.addEventListener('pointerdown', ev => {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    from = { x: ev.clientX, y: ev.clientY, id: ev.pointerId, at: ev.timeStamp }; dx = 0; sliding = false;
  });
  grid.addEventListener('dragstart', ev => ev.preventDefault());
  grid.addEventListener('pointermove', ev => {
    if (!from || ev.pointerId !== from.id) return;
    /* (a mouse let go outside the calendar, and back over it with no button held: nothing is slid) */
    if (!sliding && ev.pointerType === 'mouse' && !(ev.buttons & 1)) { from = null; return; }
    const x = ev.clientX - from.x, y = ev.clientY - from.y;
    if (!sliding) {
      if (Math.abs(x) < 12 || Math.abs(x) < Math.abs(y) * 1.5) return;
      sliding = true; clearTimeout(settle);
      try { grid.setPointerCapture(ev.pointerId); } catch (err) { /* a pointer that cannot be held is followed while it stays over the calendar */ }
    }
    dx = x; place(dx);
  });
  const end = ev => {
    if (!from || ev.pointerId !== from.id) return;
    const was = sliding, x = dx, on = ev.type === 'pointercancel' ? 0 : monthFlick(dx, ev.timeStamp - from.at, grid.offsetWidth);
    from = null; sliding = false;
    if (!was) return;
    slidAt = ev.timeStamp;
    if (!on) return home();
    turn(on);
    /* The new month's weeks stand beside where the old ones were let go, and come in from there. */
    place(x + on * grid.offsetWidth);
    void grid.offsetWidth;
    home();
  };
  grid.addEventListener('pointerup', end);
  grid.addEventListener('pointercancel', end);
  /* (The press a browser makes of a slide's end chooses no day.) */
  grid.addEventListener('click', ev => { if (ev.timeStamp - slidAt < 100) { ev.preventDefault(); ev.stopPropagation(); slidAt = -1e9; } }, true);
}

/* The month as a calendar: weeks from Monday and Japan's holidays, until the reader chooses otherwise in
   the settings (weeks from Sunday; the United States' federal holidays, or none). The language does not
   choose it. The holidays are worked out on the device (lib/holidays.mjs). */
export function calendar(params) {
  const asked = /^\d{4}-\d{2}-\d{2}$/.test(params.get('d') || '') ? params.get('d') : '';
  /* A day asked for in the address is gone to once; after that the day chosen on the screen is the day
     (the address would otherwise take the calendar back to its day whenever the screen is drawn again). */
  if (asked) { S.calDay = asked; S.calMonth = asked.slice(0, 7); history.replaceState(null, '', '#/calendar'); }
  if (!S.calDay) S.calDay = S.today;
  if (!S.calMonth) S.calMonth = S.calDay.slice(0, 7);
  const start = weekStart(), order = weekOrder(start);
  const title = h('h1', { class: 'cal-title num', 'aria-live': 'polite' });
  const grid = h('div', { class: 'cal', role: 'grid' });
  const head = h('div', { class: 'sec' }), list = h('div');
  /* Whose events are on the day chosen: their round pictures, large (six times the small ones in the
     calendar's days), side by side right under the calendar, each with its name (the owner asked for it,
     2026-12-02: on a phone, a day chosen, it is seen without scrolling which accounts have an event).
     Each account once, in the order of the favourites; made from the events as they are shown, like the
     small ones. A day with no event has none. */
  const faces = h('div', { class: 'dayfaces', role: 'list', 'aria-label': t('cal.faces'), hidden: true });
  /* The days gone by keep their events (the owner asked for it, 2026-12-02: an event that is over is
     not taken away from the calendar). They are faint, the day in the calendar and what is listed of it.
     Today has all its events, also the ones that are over by the clock (they are in no other list any
     more), and nothing of today is faint: a day is faint from the day after on (the owner, 2026-12-03:
     「カレンダーのところでは、時間関係なく今日の日では、文字は薄くせず全て記載しておいて。日を跨いだら、
     昨日は薄くしておいて」). */
  const byTime = (a, b) => (a.start || a.open || '99').localeCompare(b.start || b.open || '99') || a.title.localeCompare(b.title, 'ja');
  const eventsOn = day => (day > S.today ? S.events.filter(e => onDay(e, day)) : [...pastEvents(), ...S.events].filter(e => onDay(e, day)).sort(byTime));
  const draw = () => {
    const y = Number(S.calMonth.slice(0, 4)), m = Number(S.calMonth.slice(5, 7)), sel = S.calDay;
    title.textContent = W.monthTitle(y, m);
    grid.setAttribute('aria-label', W.monthTitle(y, m));
    grid.replaceChildren(
      h('div', { class: 'cal-row cal-head', role: 'row' }, order.map(i => h('span', { class: 'cal-wd' + (i === 6 ? ' sat' : i === 0 ? ' sun' : ''), role: 'columnheader', 'aria-label': W.wdLong(i), text: W.wdName(i) }))),
      ...monthGrid(y, m, start).map(week => h('div', { class: 'cal-row', role: 'row' }, week.map(({ day, inMonth }) => {
        const on = eventsOn(day), n = on.length, hol = holidayName(day);
        return h('button', {
          class: 'cal-day num ' + wdClass(day) + (inMonth ? '' : ' out') + (day === S.today ? ' today' : '') + (day === sel ? ' on' : '') + (day < S.today ? ' past' : ''),
          type: 'button', role: 'gridcell', 'data-day': day, 'aria-selected': String(day === sel), 'aria-label': [W.long(day), hol, t('cal.day', n)].filter(Boolean).join(' ・ '),
          onclick: () => { S.calDay = day; S.calMonth = day.slice(0, 7); draw(); inSight(); },
        }, h('span', { class: 'd', text: String(Number(day.slice(8))) }), h('span', { class: 'hn', text: holidayName(day, true) }), n ? h('span', { class: 'c', text: String(n) }) : null, n ? dayMarks(on) : null);
      }))));
    const on = eventsOn(sel);
    const who = [];
    for (const e of on) for (const a of e.acts) if (!who.some(x => key(x) === key(a.h))) who.push(a.h);
    faces.replaceChildren(...inOrder(who, x => x).map(x => h('div', { class: 'face', role: 'listitem', 'data-h': key(x) }, avatar(x, nameOf(x), 'six'), h('span', { class: 'n', text: nameOf(x) }))));
    faces.hidden = !who.length;
    dayEvents(head, list, sel, on, () => (sel < S.today ? empty(t('cal.none')) : nothingYet() || empty(t('cal.none'), t('cal.none.text'))));
    for (const part of [head, list]) part.classList.toggle('gone', sel < S.today);
    faces.classList.toggle('gone', sel < S.today && who.length > 0);
  };
  /* A day pressed: when the pictures under the calendar stand below the foot of the screen (a small
     phone, a browser with its bars), the page moves up just enough for them to be seen. */
  const inSight = () => {
    const bar = document.querySelector('.tabs');
    if (faces.hidden || !bar) return;
    const over = faces.getBoundingClientRect().bottom + 6 - bar.getBoundingClientRect().top;
    if (over > 0) window.scrollBy(0, over);
  };
  const move = n => { S.calMonth = addMonths(S.calMonth, n); draw(); };
  flickMonth(grid, move);
  draw();
  return [
    h('section', { class: 'hero cal-top' },
      h('button', { class: 'icon-btn prev', type: 'button', 'aria-label': t('cal.prev'), onclick: () => move(-1) }, icon(LEFT)),
      title,
      h('button', { class: 'icon-btn next', type: 'button', 'aria-label': t('cal.next'), onclick: () => move(1) }, icon(RIGHT)),
      h('button', { class: 'pill today', type: 'button', text: t('cal.today'), onclick: () => { S.calDay = S.today; S.calMonth = S.today.slice(0, 7); draw(); } })),
    grid,
    faces,
    t('cal.holidays.' + region()) ? h('p', { class: 'note cal-note', text: t('cal.holidays.' + region()) }) : null,
    DEMO ? null : ownAdder(),
    head, list,
    /* The last thing on the screen: many events handed to Google Calendar at once. */
    DEMO ? null : bulkBox(),
  ];
}

/* A favourite's name and its round picture are the reader's to change (the owner asked for it,
   2026-12-01): on the favourites' screen (the pen beside each) and on the account's own. The name written
   is the one shown everywhere; X's own name is kept beside it and can be had back. The picture is the
   first letter on a colour (the one its name gives, or one chosen among a few; a chosen colour pressed
   again is let go), or a photo chosen on the device (or pasted into the box), which is fitted into the
   round frame, made small there and kept on the device (dom.mjs photoOpen, photoCut). The same box for
   every favourite, of X or the reader's own. Nothing is kept until the box is saved. */
async function editName(a) {
  let hue = hueFor(a.h), photo = photoFor(a.h);
  const face = h('span', { class: 'face' }), bad = h('p', { class: 'msg bad', hidden: true, text: t('favs.photo.bad') });
  const dots = HUES.map((x, i) => h('button', { class: 'dot', type: 'button', style: `background:hsl(${x} 62% 46%)`, 'data-hue': String(x), 'aria-label': t('favs.color') + ' ' + (i + 1),
    onclick: () => { hue = hue === x ? null : x; draw(); } }));
  const hues = h('div', { class: 'hues', role: 'group', 'aria-label': t('favs.color') }, h('span', { text: t('favs.color') }), dots);

  /* A photo just chosen is fitted into the round frame before it is kept (the owner asked for it,
     2026-12-01: its place and its size): moved with a finger, enlarged with two fingers or with the
     slider under it (with the keys: the arrows, + and -). What the frame holds when the box is saved is
     the picture that is kept: only that small picture, so a photo is fitted when it is chosen. */
  let fresh = null, view = null;       // the photo opened, and what of it stands in the frame (lib/own.mjs fitPhoto)
  const stage = h('canvas', { class: 'stage', width: '400', height: '400', tabindex: '0', role: 'img', 'aria-label': t('favs.photo.frame') });
  const zoom = h('input', { class: 'zoom', type: 'range', min: '1', max: String(PHOTO_ZOOM), step: '0.01', value: '1', 'aria-label': t('favs.photo.zoom') });
  const fit = h('div', { class: 'fit', hidden: true }, stage, h('div', { class: 'zoomrow' }, h('span', { text: t('favs.photo.zoom') }), zoom));
  const look = to => { view = fitPhoto(fresh.w, fresh.h, to); photoDraw(fresh, view, stage); zoom.value = String(view.zoom); };
  zoom.addEventListener('input', () => { if (fresh) look({ ...view, zoom: Number(zoom.value) }); });
  /* The fingers on the frame: where each is; and where their middle was, and how far apart they were,
     when the frame was last drawn. The dot of the photo under the fingers' middle stays under it. */
  const fingers = new Map();
  let held = null;
  const hold = () => {
    const p = [...fingers.values()];
    held = p.length ? { at: [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length], far: p.length > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0 } : null;
  };
  stage.addEventListener('pointerdown', ev => {
    if (!fresh) return;
    try { stage.setPointerCapture(ev.pointerId); } catch (e) { /* no finger the browser knows */ }
    fingers.set(ev.pointerId, [ev.clientX, ev.clientY]);
    hold(); ev.preventDefault();
  });
  stage.addEventListener('pointermove', ev => {
    if (!fresh || !held || !fingers.has(ev.pointerId)) return;
    const was = held, box = stage.getBoundingClientRect();
    fingers.set(ev.pointerId, [ev.clientX, ev.clientY]);
    hold();
    const next = fitPhoto(fresh.w, fresh.h, { ...view, zoom: was.far && held.far ? view.zoom * held.far / was.far : view.zoom });
    const part = (at, i) => (at[i] - (i ? box.top : box.left)) / (i ? box.height : box.width) - 0.5;
    look({ zoom: next.zoom, x: view.x + part(was.at, 0) * view.cut - part(held.at, 0) * next.cut, y: view.y + part(was.at, 1) * view.cut - part(held.at, 1) * next.cut });
  });
  for (const k of ['pointerup', 'pointercancel']) stage.addEventListener(k, ev => { fingers.delete(ev.pointerId); hold(); });
  /* (two fingers on the frame enlarge the photo, not the page) */
  for (const k of ['gesturestart', 'gesturechange']) stage.addEventListener(k, ev => ev.preventDefault());
  stage.addEventListener('wheel', ev => { if (!fresh) return; ev.preventDefault(); look({ ...view, zoom: view.zoom * (ev.deltaY < 0 ? 1.1 : 1 / 1.1) }); }, { passive: false });
  stage.addEventListener('keydown', ev => {
    if (!fresh) return;
    const step = view.cut / 20, by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
    if (by) look({ ...view, x: view.x + by[0], y: view.y + by[1] });
    else if (ev.key === '+' || ev.key === '=') look({ ...view, zoom: view.zoom * 1.1 });
    else if (ev.key === '-') look({ ...view, zoom: view.zoom / 1.1 });
    else return;
    ev.preventDefault();
  });
  /* A file handed over (chosen, or pasted): a picture is put into the frame; anything else is said to be none. */
  const take = async f => {
    const got = await photoOpen(f);
    bad.hidden = !!got;
    if (!got) return;
    fresh = got; fingers.clear(); held = null;
    draw(); look(null);
  };
  /* The device's own chooser: the file chosen is handed to the page, and to nobody else. Each time it
     is opened it is asked for through a field of its own, so that it begins afresh: on an iPhone a
     chooser opened again through the same field could come back to the photo chosen before, and not to
     the photos to choose from (the owner, 2026-12-01). What the chooser shows is the phone's own
     screen: the page can open it, and no more. */
  const field = () => { const f = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { const got = f.files && f.files[0]; f.value = ''; if (got) take(got); } }); return f; };
  let file = field();
  const pick = () => { const next = field(); file.replaceWith(next); file = next; file.click(); };
  const drop = h('button', { class: 'btn small ghost drop', type: 'button', text: t('favs.photo.drop'), onclick: () => { photo = ''; fresh = null; bad.hidden = true; draw(); } });
  /* The box as it stands: the round picture as it will be, or the frame a photo is being fitted in.
     While there is a photo, the colours are put away: nothing of them would show. */
  const draw = () => {
    dots.forEach((d, i) => d.setAttribute('aria-pressed', String(HUES[i] === hue)));
    face.replaceChildren(round(a.h, shownName(a), 'big', hue, fresh ? '' : pictureOf(a.h, hue, photo)));
    face.hidden = !!fresh; fit.hidden = !fresh;
    hues.hidden = !!(fresh || photo);
    drop.hidden = !(fresh || photo);
  };
  draw();
  const more = [hues,
    h('div', { class: 'photo', role: 'group', 'aria-label': t('favs.photo') }, h('span', { text: t('favs.photo') }), fit, face,
      h('button', { class: 'btn small ghost pick', type: 'button', text: t('favs.photo.pick'), onclick: pick }), drop, file, bad)];
  /* 「Xから取得」 (the owner asked for it, 2026-12-02): the account is read again, now, and the box is set
     to what X has: the account's name there, and its own picture (the reader's photo and the colour
     chosen are let go; the picture is fetched if X has another one). Like all else in the box it is
     kept when the box is saved; what was read of the account (its posts, its name on X) is kept as it
     is read. With no connection, or when the account cannot be read, the box says so, and nothing in it
     changes. It stands in the place of the button that had X's name back: this one has it back too, and a
     name left empty is X's name as before. An account of the reader's own has no such button. */
  const lead = () => t('favs.rename.lead', NAME_MOST) + (!a.own && a.name ? '\n' + t('favs.rename.given', a.name) : '');
  const said = h('p', { class: 'msg said', hidden: true });
  const say = (text, wrong) => { said.textContent = text || ''; said.hidden = !text; said.classList.toggle('bad', !!wrong); };
  let asked = false;
  const fromX = a.own ? null : h('button', { class: 'btn small ghost fromx', type: 'button', text: t('favs.fromx'), onclick: async () => {
    if (fromX.getAttribute('aria-disabled') === 'true') return;
    if (!S.online) return say(t('why.offline'), true);
    fromX.setAttribute('aria-disabled', 'true');
    say(t('account.reading'));
    try {
      keep(await read(a.h));
      rebuild(); save(); hooks.status();
      asked = true;
      await faceNow(a.h);
      photo = ''; fresh = null; hue = null; bad.hidden = true;
      const box = fromX.closest('dialog');
      if (box) {
        const field = box.querySelector('input[name="label"]'), words = box.querySelector('h2 + p');
        if (field) field.value = a.name || '';
        if (words) words.textContent = lead();
      }
      draw(); say('');
    } catch (e) { say(why(e), true); }
    fromX.setAttribute('aria-disabled', 'false');
  } });
  more.push(said);
  /* A picture pasted while the box is open is taken as one chosen. */
  const pasted = ev => { const f = [...((ev.clipboardData || {}).files || [])].find(x => /^image\//.test(x.type)); if (f) { ev.preventDefault(); take(f); } };
  document.addEventListener('paste', pasted);
  const v = await nameBox({ title: t('favs.edit'), lead: lead(), value: shownName(a), save: t('edit.save'), cancel: t('edit.cancel'), aside: fromX, more });
  document.removeEventListener('paste', pasted);
  /* (the box left without saving after the account was read again: the screen behind shows what was read) */
  if (v == null) { if (asked) { hooks.route(true); hooks.status(); } return; }
  /* (a photo that cannot be written small keeps the picture there was) */
  if (fresh) photo = photoCut(fresh, view, PHOTO_SIDE, PHOTO_MOST) || photo;
  rename(a.h, v); paint(a.h, hue); setPhoto(a.h, photo);
  hooks.route(true); hooks.status();
}

/* Groups among the favourites (the owner asked for them, 2026-12-02: in the favourites, a group is set
   up, with the group's own account as its main account and the members put into it). One box for all
   groups: the group's own account is chosen among the favourites, and the other favourites are ticked
   as its members. A favourite is a member of one group at most; a group's own account is no member.
   The group's own account need not be an account of X (the owner asked for it the same day: 「グループも、
   Xアカウントだけでなく、こちらで作れるようにして」): an account of the reader's own is chosen like the
   others, and the last line, 「新しく入力」, makes a group by its name typed there, which is kept among the
   favourites as an account of the reader's own (as a name typed for an event is). Nothing is kept until
   the box is saved. What a group does to the events: lib/merge.mjs. */
async function editGroups() {
  const NEW = '+';                    // (no account's name: the group typed in here)
  const draft = new Map(Object.entries(groupsNow()).map(([g, list]) => [g, new Set(list)]));
  const typed = h('input', { class: 'who-new', type: 'text', name: 'group', maxlength: '400', placeholder: t('group.name'), 'aria-label': t('group.name'), autocomplete: 'off', enterkeyhint: 'done', hidden: true });
  const said = h('p', { class: 'msg bad said', hidden: true, text: t('group.needName') });
  const pick = h('select', { name: 'main', 'aria-label': t('group.main') }, h('option', { value: '', text: t('group.pick') }),
    S.accounts.map(a => h('option', { value: key(a.h), text: a.own ? shownName(a) : shownName(a) + '（@' + a.h + '）' })),
    h('option', { value: NEW, text: t('own.account.new') }));
  const list = h('div', { class: 'members', role: 'group', 'aria-label': t('group.members') });
  const draw = () => {
    const g = pick.value, mine = draft.get(g) || new Set();
    list.hidden = !g; typed.hidden = g !== NEW; said.hidden = true;
    list.replaceChildren(h('span', { text: t('group.members') }), ...S.accounts.filter(a => key(a.h) !== g).map(a => {
      const k = key(a.h), leads = (draft.get(k) || new Set()).size > 0;      // a group's own account is no member
      const input = h('input', { type: 'checkbox', checked: mine.has(k) || null, disabled: leads || null, 'data-h': a.h,
        onchange: () => {
          for (const set of draft.values()) set.delete(k);
          /* (ticked: it is a member of this group and of no other; and the account whose members are
             ticked is a group's own account from then on, and no member itself) */
          if (input.checked) { for (const set of draft.values()) set.delete(g); if (!draft.has(g)) draft.set(g, new Set()); draft.get(g).add(k); }
        } });
      return h('label', { class: 'pick' + (leads ? ' off' : '') }, input, avatar(a.h, shownName(a)), h('span', { text: shownName(a) }));
    }));
  };
  pick.addEventListener('change', () => { draw(); if (pick.value === NEW) typed.focus(); });
  typed.addEventListener('input', () => { said.hidden = true; });
  const first = [...draft.keys()].find(g => draft.get(g).size);
  if (first) pick.value = first;
  draw();
  const body = h('div', { class: 'groups' }, h('label', { class: 'main' }, h('span', { text: t('group.main') }), pick, typed), list, said);
  /* (a group typed in has a name before it is kept: the box says so, and stays) */
  const fresh = () => draft.get(NEW) || new Set();
  const check = () => { if (!fresh().size || typed.value.trim()) return true; pick.value = NEW; draw(); said.hidden = false; typed.focus(); return false; };
  if (!await formBox({ title: t('favs.groups'), body, save: t('edit.save'), cancel: t('edit.cancel'), check })) return;
  setGroups(Object.fromEntries([...draft].filter(([g]) => g !== NEW).map(([g, set]) => [g, [...set]])), fresh().size ? { name: typed.value, members: [...fresh()] } : null);
  hooks.route(true); hooks.status();
}

/* The favourites' screen. The groups' own accounts are listed first, under a heading of their own, and
   the accounts under them, under theirs (the owner asked for it, 2026-12-02: 「グループと分けて表示して、
   お気に入りは表示順変えられるように」, and then 「グループを上にして」); with no group there is one list
   and no heading. 「並べ替え」 turns the rows into rows to be put in order:
   each has three buttons (to the top, up, down) in the place of the others, and moves among its like;
   「完了」 turns them back. A row that was moved stays under the finger where the page can follow it. The
   order is kept with the favourites, and says who stands first where several favourites stand together
   (core.mjs inOrder). It is left when another screen is opened. */
let sorting = false;
if (typeof window !== 'undefined') window.addEventListener('hashchange', () => { sorting = false; });
/* `adding`: what stands in the box where an account is added, when that box is open (add(), below:
   the same screen under the address of the adding). */
export function favs(adding = null) {
  const ofX = S.accounts.filter(a => !a.own);
  const groups = groupsNow();
  const lists = listedNow();
  if (S.accounts.length < 2 || DEMO) sorting = false;
  const move = (a, how) => {
    const row = () => document.querySelector(`.idol.fav[data-h="${key(a.h)}"]`), was = row(), top = was ? was.getBoundingClientRect().top : 0;
    moveAccount(a.h, how); hooks.route(true); hooks.status();
    const now = row();
    if (!now) return;
    window.scrollBy(0, now.getBoundingClientRect().top - top);
    const next = now.querySelector(`.move.${how}:not([disabled])`) || now.querySelector('.move:not([disabled])');
    if (next) next.focus({ preventScroll: true });
  };
  const count = new Map();
  for (const e of S.events) for (const a of e.acts) count.set(key(a.h), (count.get(key(a.h)) || 0) + 1);
  const row = a => {
    const c = S.cache[key(a.h)] || {};
    const bad = stateWord(c.state);
    const name = shownName(a);
    const among = lists.groups.includes(a) ? lists.groups : lists.favs, at = among.indexOf(a);
    return h('div', { class: 'idol fav' + (sorting ? ' sorting' : ''), 'data-h': key(a.h) },
      /* (a row that is being put in order is no way to the account's screen) */
      h(sorting ? 'div' : 'a', { class: 'main', href: sorting ? null : '#/account/' + encodeURIComponent(a.h) }, avatar(a.h, name, 'big'),
        h('div', { class: 't' }, h('div', { class: 'name', text: name }),
          /* (An account of the reader's own has no @name and is never read: it says whose it is.) */
          h('div', { class: 'handle num' + (bad ? ' bad' : ''), text: (a.own ? t('own.tag') : '@' + a.h + '・' + (bad || (c.at ? t('favs.updated', W.stamp(c.at, S.today)) : t('favs.never')))) + (a.hidden ? '・' + t('favs.hidden') : '')
            /* (which group it is in, or that it is a group's own account, and of how many) */
            + (a.group && has(a.group) ? '・' + t('favs.memberOf', nameOf(a.group)) : '') + ((groups[key(a.h)] || []).length ? '・' + t('favs.groupOf', groups[key(a.h)].length) : '') }))),
      sorting ? [['top', TOP, at > 0], ['up', UP, at > 0], ['down', CHEV, at < among.length - 1]].map(([how, d, can]) =>
        h('button', { class: 'rm move ' + how, type: 'button', disabled: !can, 'aria-label': t('favs.' + how, name), onclick: () => move(a, how) }, icon(d))) : null,
      /* Its events are put out of sight, or brought back, with one press here too: the same button as
         on today's screen (the owner asked for it, 2026-12-01). */
      sorting ? null : h('div', { class: 'side' },
        h('div', { class: 'cnt num' }, h('b', { text: String(count.get(key(a.h)) || 0) }), t('count.events', count.get(key(a.h)) || 0)),
        DEMO ? null : h('button', { class: 'sight', type: 'button', 'aria-pressed': String(!!a.hidden), 'aria-label': t(a.hidden ? 'home.show.label' : 'home.hide.label', name), text: t(a.hidden ? 'home.show' : 'favs.mute'),
          onclick: () => { showAccount(a.h, !!a.hidden); hooks.route(true); hooks.status(); } })),
      DEMO || sorting ? null : h('button', { class: 'rm rename', type: 'button', title: t('favs.edit'), 'aria-label': t('favs.edit.label', name), onclick: () => editName(a) }, icon(PEN)),
      sorting ? null : h('button', { class: 'rm', type: 'button', 'aria-label': t('favs.remove', name), onclick: async () => { if (await confirmBox(t('favs.remove.ask', name), t('dlg.remove'), t('dlg.cancel'), true)) { unregister(a.h); hooks.route(true); hooks.status(); } } }, icon(CROSS)));
  };
  const share = async () => {
    /* (The accounts of X only: one of the reader's own has no @name anybody else could add.) */
    const r = await native.shareText({ title: t('app.name'), text: t('favs.shareText', ofX.length, ofX.map(a => '@' + a.h).join(' ')) });
    if (r === 'copied') toast(t('share.copied')); else if (r === 'failed') toast(t('share.failed'));
  };
  const setup = S.accounts.length && !DEMO ? h('button', { class: 'btn small ghost groups', type: 'button', onclick: editGroups, text: t('favs.groups') }) : null;
  return [
    /* The way to add an account, and the button that puts the favourites in order, stand at the top,
       above the groups (the owner asked for it, 2026-12-02: at the foot they went down as the
       favourites grew, and had to be scrolled to). The button for the order is a small one with three
       lines and no word (the owner: 「三のような、線を3本かいた小さいボタンをつけるだけでいい」), at the
       right end of the heading's own line (the owner, the same day: 「三ボタンは、お気に入りと同じ行の
       右端にして」); its name is said to a screen reader. */
    h('section', { class: 'hero favhead' }, h('h1', null, t('favs.title'), h('span', { class: 'count num', text: String(S.accounts.length) })),
      S.accounts.length > 1 && !DEMO ? h('button', { class: 'icon-btn sort', type: 'button', 'aria-pressed': String(sorting), 'aria-label': t(sorting ? 'favs.sort.done' : 'favs.sort'), title: t(sorting ? 'favs.sort.done' : 'favs.sort'),
        onclick: () => { sorting = !sorting; hooks.route(true); } }, icon(LINES)) : null),
    /* 「＋ アカウントを追加」 opens a box in its own place, as a tab is opened (the owner, 2026-12-02): the
       bar at the top of the open box closes it again, as the bar of any box that is opened to be used
       does; under the box the favourites are listed as before, to be looked at while an account is
       looked for. */
    adding ? h('div', { class: 'box ownbox addbox' },
      h('div', { class: 'dayhead' }, h('h3', null, h('button', { class: 'shut', type: 'button', 'aria-expanded': 'true', onclick: () => { location.hash = '#/favs'; } }, h('span', { text: t('add.title') }), icon(CHEV, 'chev')))),
      h('div', { class: 'addbody' }, adding))
      : h('div', { class: 'favtop' }, h('a', { class: 'btn', href: '#/add', 'aria-expanded': 'false', text: t('favs.add') })),
    S.accounts.length || adding ? null : h('div', { style: 'margin-top:16px' }, nothingYet()),
    /* The heading 「グループ」 has the button that sets the groups up at the right end of its line (the
       owner asked for it, 2026-12-02: 「グループ設定ボタンは、グループの文字の行の右端につけて」; before,
       it stood among the buttons at the foot). So the heading is there as soon as there is a favourite,
       also before there is a group: the button is how the first one is made. The accounts then have
       their heading too. (The sample has no such button, and its headings are as before.) */
    lists.groups.length || setup ? h('div', { class: 'sec favsec' }, h('h2', { text: t('favs.groupsTitle') }), setup) : null,
    lists.groups.length ? h('div', { class: 'box grouplist' }, lists.groups.map(row)) : null,
    (lists.groups.length || setup) && lists.favs.length ? h('div', { class: 'sec' }, h('h2', { text: t('favs.accountsTitle') })) : null,
    lists.favs.length ? h('div', { class: 'box favlist', style: lists.groups.length || setup ? null : 'margin-top:16px' }, lists.favs.map(row)) : null,
    ofX.length && !DEMO ? h('div', { class: 'rowbtns' },
      h('button', { class: 'btn ghost', type: 'button', onclick: () => refresh(true), text: t('favs.refresh') }),
      h('button', { class: 'btn ghost', type: 'button', onclick: share, text: t('favs.share') })) : null,
  ];
}

export function account(hdl) {
  const a = S.accounts.find(x => key(x.h) === key(hdl));
  if (!a) { location.replace('#/add?q=' + encodeURIComponent(hdl)); return []; }
  /* An account of the reader's own: its name, the events written in for it, and the box for its name and
     colour. It has no page on X and nothing to read again. */
  if (a.own) {
    const mine = withOwn([], S.own.filter(o => key(o.h) === key(a.h) && !(S.edits[ownKey(o)] || {}).hidden), S.today);
    return [
      h('a', { class: 'back', href: '#/favs', text: t('account.back') }),
      h('section', { class: 'profile' }, avatar(a.h, shownName(a), 'huge'),
        h('div', { style: 'min-width:0;flex:1' }, h('h1', { text: shownName(a) }), h('div', { class: 'handle', text: t('own.tag') }))),
      h('div', { class: 'rowbtns' }, h('button', { class: 'btn ghost small rename', type: 'button', text: t('favs.edit'), onclick: () => editName(a) })),
      h('div', { class: 'sec' }, h('h2', { text: t('account.upcoming') }), h('span', { class: 'n num', text: t('n.events', mine.length) })),
      byDay(mine),
    ];
  }
  const c = S.cache[key(a.h)] || {};
  const list = mergeAll([listOf(a.h)], S.today, S.edits);
  const msg = h('p', { class: 'msg' + (stateWord(c.state) ? ' bad' : ''), text: stateWord(c.state) || (c.at ? t('favs.updated', W.stamp(c.at, S.today)) : '') });
  const again = h('button', { class: 'btn ghost small', type: 'button', text: t('account.refresh'), onclick: async () => {
    if (!S.online) { msg.className = 'msg bad'; msg.textContent = t('why.offline'); return; }
    again.setAttribute('aria-disabled', 'true'); msg.className = 'msg'; msg.textContent = t('account.reading');
    try { keep(await read(a.h)); rebuild(); save(); hooks.route(true); hooks.status(); }
    catch (e) { again.setAttribute('aria-disabled', 'false'); msg.className = 'msg bad'; msg.textContent = why(e); }
  } });
  return [
    h('a', { class: 'back', href: '#/favs', text: t('account.back') }),
    h('section', { class: 'profile' }, avatar(a.h, shownName(a), 'huge'),
      h('div', { style: 'min-width:0;flex:1' }, h('h1', { text: shownName(a) }), h('a', { class: 'handle', href: 'https://x.com/' + encodeURIComponent(a.h), target: '_blank', rel: 'noopener', text: '@' + a.h + ' ↗' }))),
    DEMO ? null : h('div', { class: 'rowbtns' }, again, h('button', { class: 'btn ghost small rename', type: 'button', text: t('favs.edit'), onclick: () => editName(a) })), msg,
    h('div', { class: 'sec' }, h('h2', { text: t('account.upcoming') }), h('span', { class: 'n num', text: t('n.events', list.length) })),
    list.length ? byDay(list) : empty(t('account.none'), t('account.none.text')),
  ];
}

/* Naming an account: its events at once, and a button that keeps it. */
/* Where an account is added. In the first field an account is named (@name, its address on X, or its
   name alone), or a word is typed that is no account's name (the owner asked for it, 2026-12-02:
   「アカウント名だけでなく、通常のキーワード検索ができ、検索結果が下に表示されるように」): the word is
   looked for among what the device knows (the favourites, and the accounts their own words name), and
   what is found is listed under the fields. X itself is not searched from here (no service is asked: the
   owner's rule for anything that searches); a button hands the word to X's own search, in the browser.
   In the second field a favourite is chosen (the owner, the same day): its group and the group's
   accounts are listed, each with a button that adds it. An account listed is read when it is added,
   not before. */
/* The list that is on the screen where an account is added: the accounts added from it (`h`), and the
   order its rows stand in (`order`): a list that is added from, one row after another, keeps its rows
   where they are (the owner, 2026-12-02: 「クリックしていき、追加をサクサクできるように」); what is found
   while it is on the screen comes after them. */
const taken = { at: '', h: new Set(), order: [] };
export function add(params) {
  const q = params.get('q') || '', of = params.get('of') || '';
  /* A word, not a name: nothing in it is written as an account is (@name, an address), and some part of
     it could be no account's name. */
  const worded = !/@[A-Za-z0-9_]|https?:\/\//.test(q) && q.split(/[\s,、]+/).filter(Boolean).some(p => !/^[A-Za-z0-9_]{2,15}$/.test(p));
  /* (The name an account of the reader's own is kept under is no account of X: it is not read.) */
  const names = worded ? [] : namesIn(q).filter(x => !isOwn(x));
  const out = h('div', { class: 'result' });
  /* An account in a list: a favourite (a way to its own screen), or one that is none yet, with the
     button that adds it. Added, it is read with the others that are due, as any favourite is. */
  const rowOf = x => {
    const a = x.fav ? S.accounts.find(y => key(y.h) === key(x.h)) : null;
    return h('div', { class: 'idol found', 'data-h': key(x.h) },
      h(a ? 'a' : 'div', { class: 'main', href: a ? '#/account/' + encodeURIComponent(a.h) : null }, avatar(x.h, a ? shownName(a) : x.name || x.h, 'big'),
        h('div', { class: 't' }, h('div', { class: 'name', text: a ? shownName(a) : x.name || '@' + x.h }),
          /* (what it is to the favourite chosen: its group, a member of it; or whose profile names it) */
          h('div', { class: 'handle num', text: a ? (a.own ? t('own.tag') : '@' + a.h) + (a.group && has(a.group) ? '・' + t('favs.memberOf', nameOf(a.group)) : '')
            : [x.name ? '@' + x.h : '', x.as === 'group' || x.as === 'member' ? t('add.as.' + x.as) : x.from ? t('add.from', nameOf(x.from)) : ''].filter(Boolean).join('・') }))),
      a ? h('span', { class: 'kept', text: t('add.kept') })
        : DEMO ? null : h('button', { class: 'btn small take', type: 'button', text: t('add.take'), 'aria-label': t('add.take') + ' @' + x.h, onclick: () => { taken.h.add(key(x.h)); register({ h: x.h, name: x.name || '' }); refresh(false); hooks.route(true); hooks.status(); } }));
  };
  const settled = list => {
    const at = new Map(taken.order.map((k, i) => [k, i])), place = x => (at.has(key(x.h)) ? at.get(key(x.h)) : 1e9);
    const out = list.map((x, i) => ({ x, i })).sort((a, b) => place(a.x) - place(b.x) || a.i - b.i).map(({ x }) => x);
    taken.order = out.map(x => key(x.h));
    return out;
  };
  const rows = list => (list.length ? h('div', { class: 'box' }, settled(list).slice(0, 60).map(rowOf)) : h('p', { class: 'msg', text: t('add.none') }));
  /* What is listed is what can be added: an account that is a favourite already is not (the owner,
     2026-12-02: 「お気に入りのものを表示しても意味ない」), but for the one that was added from the list
     just now, which stays, and says so. */
  /* (the same list drawn again, as when an account was added from it or a read came in: not opened anew) */
  if (taken.at !== q + '|' + of || nav.lastHash !== location.hash) { taken.at = q + '|' + of; taken.h.clear(); taken.order = []; }
  const fresh = list => list.filter(x => !x.fav || taken.h.has(key(x.h)));
  /* The favourite chosen in the second field. */
  const chosen = S.accounts.find(a => key(a.h) === key(of)) || null;
  /* The button that hands the word to X's own search, in the browser, where X lists the accounts it
     finds: there from the start (the owner, 2026-12-02: 「はじめからxから探すというボタンは表示して
     おいて」), for the word that stands in the field as it is typed; and, with a favourite chosen and
     nothing typed, for that account's name on X (the owner, the same day: 「xから探すはお気に入りでも
     実行できるようにして。検索ヒットしなかった時も」). The same button stands under what was found, and
     under the line that says nothing was: who is not listed here is looked for there. The app itself asks
     nobody to search (see above): what X finds is seen on X, and the account is named here. */
  /* A name with its group's short name in 【 】 is looked for on X by that alone, brackets and all (the
     owner, 2026-12-02: 「メンバーの検索には、【】のところだけ検索して」: the members of a group carry the
     same 【 】 in their names, and X lists them for it). */
  const xWords = words => (bracketOf(words) ? '【' + bracketOf(words) + '】' : String(words || '').trim());
  const onXFor = words => 'https://x.com/search?' + (xWords(words) ? 'q=' + encodeURIComponent(xWords(words)) + '&' : '') + 'f=user';
  const onXLink = words => h('a', { class: 'btn ghost onx', href: onXFor(words), target: '_blank', rel: 'noopener', text: t('add.onX') });
  const onXRow = words => h('div', { class: 'rowbtns onxrow' }, onXLink(words));
  const xWord = chosen ? String((chosen.own ? shownName(chosen) : chosen.name || shownName(chosen)) || chosen.h) : '';
  const onX = onXLink(q || xWord);
  /* (a favourite found by its name: its group's posts are looked at further back for its members, once a day) */
  const found = words => { const all = foundFor(words), hits = fresh(all), named = all.find(x => x.fav && x.called); if (named) lookFurther(named.h); return [
    h('div', { class: 'sec' }, h('h2', { text: t('add.found', words) }), h('span', { class: 'n num', text: t('add.many', hits.length) })), rows(hits), onXRow(words)]; };
  const pickBox = () => {
    const field = h('input', { class: 'favfind', type: 'search', name: 'fav', placeholder: t('add.fav'), 'aria-label': t('add.fav'), autocomplete: 'off', autocapitalize: 'off', enterkeyhint: 'search' });
    const chips = h('div', { class: 'chips favpick' });
    const draw = () => {
      const all = listedNow().all, words = field.value.trim();
      const hits = words ? foundFor(words).filter(x => x.fav).map(x => all.find(a => key(a.h) === key(x.h))).filter(Boolean) : all;
      chips.replaceChildren(...hits.slice(0, 30).map(a => h('button', { class: 'chip pick', type: 'button', 'aria-pressed': String(a === chosen), 'data-h': key(a.h), text: shownName(a),
        onclick: () => { S.look = null; location.hash = '#/add?of=' + encodeURIComponent(a.h); if (nav.lastHash === location.hash) hooks.route(); } })), ...(hits.length > 30 ? [h('span', { class: 'label', text: '…' })] : []));
    };
    field.addEventListener('input', draw);
    draw();
    return h('div', { class: 'favfind-box' }, field, chips);
  };
  /* (The favourites have no limit: the owner, 2026-12-02. Their number is said, and no more.) */
  const addMany = (list, box) => {
    const left = list.filter(x => !has(x));
    for (const x of left) register({ h: x, name: '' });
    refresh(false);
    box.replaceChildren(h('p', { class: 'msg good', text: t('add.many.done', left.length) }),
      S.online ? null : h('p', { class: 'msg', text: t('status.offline') }),
      h('a', { class: 'btn', href: '#/favs', text: t('add.seeFavs') }));
    hooks.status();
  };
  const showOne = r => {
    const list = mergeAll([r.list], S.today, S.edits);
    const act = h('div', { class: 'rowbtns' });
    const button = () => act.replaceChildren(has(r.h)
      ? h('a', { class: 'btn ghost', href: '#/favs', text: t('add.registered') })
      : h('button', { class: 'btn', type: 'button', text: t('add.register'), onclick: () => { register(r); hooks.status(); button(); } }));
    button();
    out.replaceChildren(
      h('div', { class: 'card' },
        h('div', { class: 'who' }, avatar(r.h, has(r.h) ? nameOf(r.h) : r.name, 'big'), h('div', { style: 'min-width:0;flex:1' }, h('div', { class: 'name', text: has(r.h) ? nameOf(r.h) : r.name || '@' + r.h }), h('a', { class: 'handle', href: 'https://x.com/' + encodeURIComponent(r.h), target: '_blank', rel: 'noopener', text: '@' + r.h + ' ↗' }))),
        stateWord(r.state) ? h('p', { class: 'msg bad', text: stateWord(r.state) }) : null, act),
      h('div', { class: 'sec' }, h('h2', { text: t('account.upcoming') }), h('span', { class: 'n num', text: t('n.events', list.length) })),
      ...(list.length ? byDay(list) : [empty(r.state ? t('add.cannot') : t('account.none'), r.state ? stateWord(r.state) : t('account.none.text'))]));
  };
  if (names.length === 1) {
    const hdl = names[0];
    if (S.look && key(S.look.h) === key(hdl)) showOne(S.look);
    else if (!S.online) out.replaceChildren(h('p', { class: 'msg bad', text: t('add.offline') }), has(hdl) ? h('a', { class: 'btn ghost', href: '#/account/' + encodeURIComponent(hdl), text: t('add.registered') }) : null);
    else {
      out.replaceChildren(h('p', { class: 'msg', text: t('add.reading', hdl) }));
      const token = (add.token = {});
      read(hdl).then(r => {
        S.look = r;
        if (has(r.h)) { keep(r); rebuild(); save(); hooks.status(); }
        else pictures(r.h, r.pending, items => { r.list = [...r.list, ...items]; const c = S.cache[key(r.h)]; if (c && has(r.h)) c.list = [...c.list, ...items]; });
        if (add.token === token) showOne(r);
      },
        /* (A name that is no account's may have been meant as a word: what the device knows of it is listed too.) */
        e => { if (add.token === token) out.replaceChildren(h('p', { class: 'msg bad', text: why(e) }), ...(/@|https?:\/\//.test(q) ? [onXRow(q)] : found(q))); });
    }
  } else if (names.length > 1) {
    const fresh = names.filter(x => !has(x));
    out.replaceChildren(h('div', { class: 'card' }, h('h2', { text: t('add.many', names.length) }), h('p', { text: names.map(x => '@' + x).join('　') }),
      fresh.length ? h('button', { class: 'btn', type: 'button', text: t('add.many.go', fresh.length), onclick: ev => addMany(fresh, ev.currentTarget.parentNode) }) : h('p', { class: 'msg', text: t('add.many.all') })));
  } else if (q && worded) {
    out.replaceChildren(...found(q.trim()));
  } else if (q) {
    out.replaceChildren(h('p', { class: 'msg bad', text: t('add.bad') }));
  } else if (chosen) {
    const list = fresh(relatedOf(chosen.h));
    lookFurther(chosen.h);
    out.replaceChildren(h('div', { class: 'sec' }, h('h2', { text: t('add.related', shownName(chosen)) }), h('span', { class: 'n num', text: t('add.many', list.length) })), rows(list), onXRow(xWord));
  }
  /* Where an account is added is the favourites' screen with its box open (the owner asked for it,
     2026-12-02: 「お気に入りのアカウントを追加のボタンを押すと、タブが開くように表示して。つまり、追加の
     検索画面の下にはスクロールすると、お気に入りのグループやアカウントが見れるようにして。そうすると確認
     しながら検索できる」): the fields and what was found stand in a box at the top, and under it the
     favourites' groups and accounts, as on their own screen. */
  return favs([
    h('p', { class: 'lead', text: t('add.lead') }),
    askBox(q, { placeholder: t('add.placeholder'), label: t('add.label'), go: t('search.go'), typed: v => { onX.href = onXFor(String(v || '').trim() ? v : xWord); } }),
    h('div', { class: 'rowbtns onxrow' }, onX),
    h('p', { class: 'hint', text: t('add.hint') }),
    S.accounts.length ? pickBox() : null,
    out,
  ]);
}
