/* views.mjs: the screens that show events: today, the weekend, the calendar, search, the favourites,
   one account, and naming an account. Each gives the nodes of its screen; app/main.mjs puts them up.

   An event can be opened, corrected by hand (marked "edited", with what was read shown beside it),
   put away, handed to Google Calendar, written to a calendar file, or shared: all but the first hand
   over only what is on this device. */
import { h, icon, PIN, CHEV, CROSS, STAR, CAL, LEFT, RIGHT, confirmBox, toast } from './dom.mjs';
import {
  S, MAX, DEMO, hooks, nav, t, W, lang, weekStart, region, holidayName, wdClass, kindOf, prefOf, titleOf, priceOf,
  key, has, nameOf, listOf, rebuild, save, within, keysOf, read, keep, pictures, refresh, register, unregister, namesIn, why, stateWord, run,
  addDays, dow, fold, httpsOnly, xPost,
} from './core.mjs';
import { mergeAll, onDay, showDay } from '../lib/merge.mjs';
import { picture } from '../lib/readers.mjs';
import { googleLink, LABELS, signature } from '../lib/calendar.mjs';
import { icsOf } from '../lib/ics.mjs';
import { monthGrid, weekOrder, addMonths } from '../lib/dates.mjs';
import { kindWord, prefWord } from '../lib/i18n.mjs';
import * as native from './native.mjs';

/* A colour of its own for each account, from its name: no picture is fetched from X. */
export function avatar(handle, name, size) {
  let n = 2166136261;
  for (const c of key(handle)) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0;
  const first = [...String(name || handle || '?').replace(/^[\s@【「『(]+/, '')][0] || '?';
  return h('span', { class: 'av' + (size ? ' ' + size : ''), style: `background:hsl(${n % 360} 62% 46%)`, 'aria-hidden': 'true', text: first.toUpperCase() });
}
const en = () => lang() === 'en';
/* A day as a heading: 12月5日(土) / Sat, Dec 5 — the weekday in its own colour. */
const dayWords = d => (en() ? [h('span', { class: 'w', text: W.wd(d) }), ', ' + W.md(d)] : [W.md(d), h('span', { class: 'w', text: `(${W.wd(d)})` })]);
const dayTags = d => [
  d === S.today ? h('span', { class: 'tag', text: t('tag.today') }) : d === addDays(S.today, 1) ? h('span', { class: 'tag', text: t('tag.tomorrow') }) : null,
  holidayName(d) ? h('span', { class: 'holiday', text: holidayName(d) }) : null,
];
const paren = s => (en() ? ` (${s})` : `（${s}）`);
const timesOf = e => [e.open && `${t('ev.doors')} ${W.clock(e.open)}`, e.start && `${t('ev.start')} ${W.clock(e.start)}`].filter(Boolean).join(t('fact.timeSep'));

/* ---------- handing an event over ---------- */
/* Events as a calendar file, made here and handed to wherever the reader chooses. No connection needed. */
export async function calendarFile(events, name) {
  if (!events.length) return toast(t('ics.none'));
  const text = icsOf(events, { nameOf, labels: LABELS[lang()], name: t('ics.name') });
  const r = await native.shareFile({ name, mime: 'text/calendar', text, title: t('ics.name') });
  if (r === 'saved' || r === 'shared') toast(t('ics.done')); else if (r === 'failed') toast(t('share.failed'));
}
function shareEvent(e) {
  const post = e.acts.map(a => xPost(a.post)).find(Boolean);
  const lines = [titleOf(e), e.until ? W.span(e.date, e.until) : W.long(e.date), timesOf(e), e.venue && e.venue + (e.pref ? paren(prefOf(e)) : ''), post].filter(Boolean);
  native.shareText({ title: titleOf(e), text: lines.join('\n') }).then(r => { if (r === 'copied') toast(t('share.copied')); else if (r === 'failed') toast(t('share.failed')); });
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
  setTimeout(() => { toast(t('gcal.opened')); S.reopen = keys[0]; hooks.route(true); }, 800);
}
export const sentOf = e => keysOf(e).map(k => S.gcal.sent[k]).find(Boolean) || null;
export const waiting = e => keysOf(e).some(k => S.gcal.later[k]);

/* ---------- pieces ---------- */
export function eventCard(e, opened) {
  /* With no doors or start written, a single act's own time is the time to show. */
  const turn = !e.start && !e.open && e.acts.length === 1 ? e.acts[0].turn : '';
  const time = e.start || e.open || turn;
  const names = e.acts.map(a => nameOf(a.h));
  const sent = sentOf(e), later = !sent && waiting(e);
  const tags = [
    e.kind && e.kind !== 'ライブ' && e.kind !== 'イベント' && !e.title.includes(e.kind) ? h('span', { text: kindOf(e) }) : null,
    e.until ? h('span', { class: 'num', text: W.span(e.date, e.until) }) : null,
    e.price === '入場無料' ? h('span', { class: 'free', text: t('ev.free') }) : null,
    e.image ? h('span', { class: 'pic', text: t('ev.fromPicture') }) : null,
    e.edited ? h('span', { class: 'hand', text: t('ev.edited') }) : null,
    sent ? h('span', { class: 'cal', text: t('ev.sent') }) : later ? h('span', { class: 'cal wait', text: t('ev.later') }) : null,
  ].filter(Boolean);
  const holiday = e.until ? '' : holidayName(e.date);
  const facts = [
    [e.until ? t('fact.period') : t('fact.date'), e.until ? `${W.long(e.date)}${en() ? ' – ' : ' 〜 '}${W.mdw(e.until)}` : W.long(e.date)],
    holiday ? [t('fact.holiday'), holiday] : null,
    e.open || e.start ? [t('fact.time'), timesOf(e)] : null,
    e.venue ? [t('fact.venue'), e.venue + (e.pref ? paren(prefOf(e)) : '')] : null,
    e.price ? [t('fact.price'), priceOf(e)] : null,
    e.memo ? [t('fact.memo'), e.memo] : null,
  ].filter(Boolean);
  const ticket = httpsOnly(e.ticket), link = httpsOnly(e.link);
  /* The pictures of a post are fetched when its event is opened, not before. */
  const shots = [];
  const card = h('details', { class: 'ev', 'data-id': e.id, 'data-keys': keysOf(e).join(' '), open: opened || null, ontoggle: () => { if (card.open) for (const f of shots.splice(0)) f(); } },
    h('summary', null,
      h('div', { class: 'time num' + (time ? '' : ' none') }, h('b', { text: time ? W.clock(time) : t('ev.noTime') }), time ? h('span', { text: t(e.start ? 'ev.start' : e.open ? 'ev.doors' : 'ev.turn') }) : null),
      h('div', null,
        tags.length ? h('div', { class: 'tags' }, tags) : null,
        h('h3', { text: titleOf(e) }),
        e.venue ? h('p', { class: 'place' }, icon(PIN), h('span', { text: e.venue + (e.pref ? '・' + prefOf(e) : '') })) : null,
        h('p', { class: 'who' }, e.acts.slice(0, 4).map(a => avatar(a.h, nameOf(a.h))), h('span', { text: names.slice(0, 2).join(t('ev.names')) + (names.length > 2 ? t('ev.others', names.length - 2) : '') }))),
      icon(CHEV, 'chev')),
    h('div', { class: 'body' },
      h('dl', { class: 'facts' }, facts.map(([k, v]) => [h('dt', { text: k }), h('dd', { class: 'num', text: v })])),
      asRead(e),
      e.acts.map(a => {
        const post = xPost(a.post);
        return h('div', { class: 'act' },
          h('div', { class: 'head' },
            avatar(a.h, nameOf(a.h), 'big'),
            h('div', null, has(a.h) ? h('a', { class: 'name', href: '#/account/' + encodeURIComponent(a.h), text: nameOf(a.h) }) : h('span', { class: 'name', text: nameOf(a.h) }), h('div', { class: 'handle', text: '@' + a.h })),
            a.turn ? h('div', { class: 'turn num' }, t('ev.turn'), h('b', { text: t('ev.turnAt', W.clock(a.turn)) })) : null),
          a.text ? h('div', { class: 'text', text: a.text }) : null,
          gallery(a, post, shots),
          post ? h('a', { class: 'src', href: post, target: '_blank', rel: 'noopener', text: t('ev.seePost') }) : null);
      }),
      h('div', { class: 'links' },
        ticket ? h('a', { class: 'btn small', href: ticket, target: '_blank', rel: 'noopener', text: t('ev.ticket') }) : null,
        link ? h('a', { class: 'btn small ghost', href: link, target: '_blank', rel: 'noopener', text: t('ev.more') }) : null,
        /* Google's own page for making an event, with this one filled in: the reader saves it there. */
        h('a', { class: 'btn small ghost gcal', href: googleLink(e, nameOf, LABELS[lang()]), target: '_blank', rel: 'noopener', text: t(sent ? 'ev.gcalAgain' : 'ev.gcal'), onclick: ev => handToGoogle(ev, e) }),
        h('button', { class: 'btn small ghost ics', type: 'button', text: t('ev.ics'), onclick: () => calendarFile([e], `event-${e.date}.ics`) }),
        h('button', { class: 'btn small ghost share', type: 'button', text: t('ev.share'), onclick: () => shareEvent(e) })),
      sent && sent.sig && sent.sig !== signature(e) ? h('p', { class: 'note warn', text: t('ev.changed') }) : null,
      editor(e),
      h('p', { class: 'note', text: t(e.image ? 'ev.notePicture' : 'ev.noteText') })));
  if (opened) setTimeout(() => { for (const f of shots.splice(0)) f(); });
  return card;
}
/* What was read, beside what the reader made of it: a corrected event is never taken for the reading. */
function asRead(e) {
  if (!e.edited || !e.was) return null;
  const say = { title: v => v, date: v => W.long(v), until: v => (v ? W.mdw(v) : ''), open: v => W.clock(v), start: v => W.clock(v), venue: v => v, price: v => v };
  const label = { title: 'edit.title', date: 'edit.date', until: 'edit.until', open: 'edit.doors', start: 'edit.start', venue: 'edit.venue', price: 'edit.price' };
  const rows = Object.keys(say).filter(k => k in e.was).map(k => [h('dt', { text: t(label[k]) }), h('dd', { class: 'num', text: say[k](e.was[k]) || t('fact.empty') })]);
  return rows.length ? h('div', { class: 'was' }, h('p', { text: t('fact.was') }), h('dl', { class: 'facts' }, rows)) : null;
}
/* Correcting an event by hand: its name, day, times, place and price, and a note of one's own; putting
   it away; taking the correction back. The correction is kept for every announcement the event was read
   from, on this device, and stays when the posts are read again. */
function editor(e) {
  const keys = keysOf(e);
  if (DEMO || !keys.length) return null;
  const box = h('div', { class: 'edit' });
  const done = say => { rebuild(); save(); S.reopen = keys[0]; hooks.route(true); if (say) toast(say); };
  const put = (edit, say) => { for (const k of keys) S.edits[k] = { ...edit, at: Date.now() }; done(say); };
  const changed = keys.some(k => S.edits[k]);
  const closed = () => box.replaceChildren(h('div', { class: 'links' },
    h('button', { class: 'btn small ghost', type: 'button', onclick: open, text: t('edit.open') }),
    changed ? h('button', { class: 'btn small ghost', type: 'button', text: t('edit.revert'), onclick: () => { for (const k of keys) delete S.edits[k]; done(t('edit.reverted')); } }) : null));
  const clock = v => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : '');
  /* A time the field cannot show (25:00) is kept as it is unless another is chosen. */
  const timeOf = (field, was) => field.value || (was && !clock(was) ? was : '');
  const field = (label, input, wide) => h('label', { class: 'f' + (wide ? ' wide' : '') }, h('span', { text: label }), input);
  const open = () => {
    const title = h('input', { type: 'text', name: 'title', value: e.title, maxlength: '80', enterkeyhint: 'done' });
    const date = h('input', { type: 'date', name: 'date', value: e.date }), until = h('input', { type: 'date', name: 'until', value: e.until || '' });
    const doors = h('input', { type: 'time', name: 'open', value: clock(e.open) }), start = h('input', { type: 'time', name: 'start', value: clock(e.start) });
    const venue = h('input', { type: 'text', name: 'venue', value: e.venue, maxlength: '60', enterkeyhint: 'done' });
    const price = h('input', { type: 'text', name: 'price', value: e.price, maxlength: '60', enterkeyhint: 'done' });
    const memo = h('textarea', { name: 'memo', rows: '2', maxlength: '500' });
    memo.value = e.memo || '';
    box.replaceChildren(h('div', { class: 'form' },
      field(t('edit.title'), title, true), field(t('edit.date'), date), field(t('edit.until'), until), field(t('edit.doors'), doors), field(t('edit.start'), start),
      field(t('edit.venue'), venue, true), field(t('edit.price'), price, true), field(t('edit.memo'), memo, true),
      h('div', { class: 'links' },
        h('button', { class: 'btn small save', type: 'button', text: t('edit.save'), onclick: () => {
          const now = { title: title.value.trim() || e.title, date: date.value || e.date, until: until.value, open: timeOf(doors, e.open), start: timeOf(start, e.start), venue: venue.value.trim(), price: price.value.trim(), memo: memo.value.trim() };
          /* Saved with nothing changed: nothing is kept, and the event is not marked. */
          if (Object.keys(now).every(k => now[k] === (e[k] || ''))) return closed();
          put(now, t('edit.saved'));
        } }),
        h('button', { class: 'btn small ghost', type: 'button', text: t('edit.cancel'), onclick: closed }),
        h('button', { class: 'btn small ghost danger hide', type: 'button', text: t('edit.hide'), onclick: async () => { if (await confirmBox(t('edit.hide.ask'), t('dlg.hide'), t('dlg.cancel'), true)) put({ hidden: true }); } }))));
    title.focus();
  };
  closed();
  return box;
}
/* The pictures of an act's post: small, or whole when the event was read from them. */
function gallery(a, post, shots) {
  const urls = (a.pics || []).map(u => picture(u, a.image ? 'medium' : 'small')).filter(Boolean).slice(0, 4);
  if (!urls.length) return null;
  const box = h('div', { class: 'pics' + (a.image ? ' big' : '') });
  shots.push(() => box.replaceChildren(...urls.map(u => {
    const img = h('img', { src: u, alt: t('ev.picture'), loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
    return post ? h('a', { href: post, target: '_blank', rel: 'noopener' }, img) : img;
  })));
  return box;
}
export function byDay(list) {
  const out = [];
  let last = '', box = null;
  for (const e of list) {
    /* A run that has begun is listed under today. */
    const d = showDay(e, S.today);
    if (d !== last) {
      last = d;
      /* One box for a day: the day is its heading, the events its rows. */
      box = h('div', { class: 'box' }, h('h3', { class: 'dayhead ' + wdClass(d) }, h('span', null, dayWords(d)), dayTags(d)));
      out.push(box);
    }
    box.append(eventCard(e));
  }
  return out;
}
export const empty = (title, text, ...more) => h('div', { class: 'empty' }, h('b', { text: title }), text, more);
/* What to say when there is nothing to show at all. */
export function nothingYet() {
  if (!S.accounts.length) return empty(t('empty.noAccounts'), t('empty.noAccounts.text'),
    h('a', { class: 'btn', href: '#/add', text: t('empty.noAccounts.go') }), DEMO ? null : h('a', { class: 'alt', href: '?demo=1', text: t('empty.sample') }));
  if (!S.events.length) return empty(run ? t('empty.reading') : t('empty.none'), run ? t('empty.reading.text') : t('empty.none.text'),
    run ? null : h('a', { class: 'btn', href: '#/add', text: t('empty.none.go') }));
  return null;
}
/* The field where an account is named. One name: its events show at once. Several: they are added. */
function askBox(value) {
  const field = h('textarea', { rows: 1, placeholder: t('ask.placeholder'), 'aria-label': t('ask.label'), autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search',
    oninput: () => field.classList.toggle('tall', /\n/.test(field.value) || field.value.length > 60),
    onkeydown: ev => { if (ev.key === 'Enter' && !ev.shiftKey && !/\n/.test(field.value) && !ev.isComposing) { ev.preventDefault(); go(); } } });
  field.value = value || '';
  const go = () => { const v = field.value.trim(); if (v) { field.blur(); S.look = null; location.hash = '#/add?q=' + encodeURIComponent(v); if (nav.lastHash === location.hash) hooks.route(); } };
  return h('div', { class: 'ask' }, field, h('button', { class: 'btn', type: 'button', onclick: go, text: t('ask.go') }));
}
const counter = n => h('span', { class: 'count num' }, String(n), h('small', { text: t('count.events', n) }));
const daysOfWeekend = () => { const d = dow(S.today); return d === 0 ? [S.today] : d === 6 ? [S.today, addDays(S.today, 1)] : [addDays(S.today, 6 - d), addDays(S.today, 7 - d)]; };

/* ---------- the views ---------- */
export function home() {
  const all = S.events;
  const month = within(all, 30);
  const today = all.filter(e => onDay(e, S.today));
  const venues = new Set(month.filter(e => e.venue).map(e => fold(e.venue)));
  const top = new Map();
  for (const e of month) for (const a of e.acts) top.set(a.h, (top.get(a.h) || 0) + 1);
  const chips = [...top].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const areas = new Map();
  for (const e of month) if (e.pref) areas.set(e.pref, (areas.get(e.pref) || 0) + 1);
  const days = h('div', { class: 'days', role: 'tablist', 'aria-label': t('home.days') });
  const list = h('div');
  const head = h('div', { class: 'sec' });
  const show = () => {
    const on = all.filter(e => onDay(e, S.day));
    head.replaceChildren(h('h2', { class: 'dayline ' + wdClass(S.day) }, h('span', null, dayWords(S.day)), dayTags(S.day)), h('span', { class: 'n num', text: t('n.events', on.length) }));
    list.className = on.length ? 'box' : '';
    list.replaceChildren(...(on.length ? on.map(e => eventCard(e)) : [nothingYet() || empty(t('home.dayNone'), t('home.dayNone.text'))]));
    for (const b of days.children) { const sel = b.dataset.day === S.day; b.classList.toggle('on', sel); b.setAttribute('aria-selected', String(sel)); }
  };
  for (let i = 0; i < 30; i++) {
    const d = addDays(S.today, i), n = all.filter(e => onDay(e, d)).length;
    days.append(h('button', { class: 'day num ' + wdClass(d), type: 'button', role: 'tab', 'data-day': d, title: holidayName(d) || null, onclick: () => { S.day = d; show(); } },
      h('span', { class: 'mo', text: i === 0 || d.endsWith('-01') ? W.monthName(Number(d.slice(5, 7))) : '' }),
      h('span', { class: 'wd', text: W.wd(d) }), h('span', { class: 'd', text: String(Number(d.slice(8))) }), h('span', { class: 'c' + (n ? ' has' : ''), text: n ? t('n.short', n) : '–' })));
  }
  show();
  const weekend = all.filter(e => daysOfWeekend().some(x => onDay(e, x))).length;
  const later = S.online && !DEMO ? all.filter(waiting).length : 0;
  return [
    h('section', { class: 'hero' },
      h('p', { class: 'date num', text: W.long(S.today) + (holidayName(S.today) ? ' ・ ' + holidayName(S.today) : '') }),
      h('h1', null, t('home.title'), counter(today.length)),
      askBox(''),
      S.accounts.length ? h('p', { class: 'stats num' },
        h('span', null, icon(STAR), h('b', { text: String(S.accounts.length) }), t('home.favs', MAX)),
        h('span', null, icon(CAL), h('b', { text: month.length.toLocaleString('en-US') }), t('home.month')),
        h('span', null, icon(PIN), h('b', { text: venues.size.toLocaleString('en-US') }), t('home.venues'))) : null,
      chips.length ? h('div', { class: 'chips' }, h('span', { class: 'label', text: t('home.chips') }),
        chips.map(([hdl, n]) => h('a', { class: 'chip', href: '#/account/' + encodeURIComponent(hdl) }, nameOf(hdl), h('span', { class: 'n num', text: String(n) })))) : null),
    later ? h('a', { class: 'banner', href: '#/later', text: t('home.later', later) }) : null,
    days, head, list,
    all.length ? h('a', { class: 'more', href: '#/weekend', text: t('home.weekend', weekend) }) : null,
    all.length ? h('a', { class: 'more', href: '#/search', text: t('home.all', all.length) }) : null,
    areas.size ? [h('div', { class: 'sec' }, h('h2', { text: t('home.areas') }), h('span', { class: 'n', text: t('home.areas.note') })),
      h('div', { class: 'chips' }, [...areas].sort((a, b) => b[1] - a[1]).map(([p, n]) => h('a', { class: 'chip', href: '#/search?area=' + encodeURIComponent(p) }, prefWord(p, lang()), h('span', { class: 'n num', text: String(n) }))))] : null,
  ];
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
  const index = all.map(e => [e, fold([e.title, e.venue, e.pref, prefWord(e.pref, 'en'), e.kind, kindWord(e.kind, 'en'), e.price, e.memo, ...e.acts.flatMap(a => [a.h, nameOf(a.h), a.text])].join(' '))]);
  const out = h('div'), count = h('span', { class: 'n num' }), chips = h('div', { class: 'chips' });
  const show = () => {
    const wanted = state.q.split(/[\s　]+/).map(fold).filter(Boolean);
    const list = index.filter(([e, text]) => (!state.area || e.pref === state.area) && wanted.every(w => text.includes(w))).map(([e]) => e);
    count.textContent = t('n.events', list.length);
    out.replaceChildren(...(list.length ? byDay(list) : [nothingYet() || empty(t('search.none'), t('search.none.text'))]));
    chips.replaceChildren(h('button', { class: 'chip' + (state.area ? '' : ' on'), type: 'button', onclick: () => { state.area = ''; show(); } }, t('search.all')),
      ...[...areas].sort((a, b) => b[1] - a[1]).map(([p, n]) => h('button', { class: 'chip' + (state.area === p ? ' on' : ''), type: 'button', onclick: () => { state.area = state.area === p ? '' : p; show(); } }, prefWord(p, lang()), h('span', { class: 'n num', text: String(n) }))));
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

/* The month as a calendar of the language in use: Japan's (weeks from Monday, Japan's holidays) with
   Japanese, the United States' (weeks from Sunday, federal holidays) with English, unless the reader
   chose otherwise in the settings. The holidays are worked out on the device (lib/holidays.mjs). */
export function calendar(params) {
  const asked = /^\d{4}-\d{2}-\d{2}$/.test(params.get('d') || '') ? params.get('d') : '';
  if (asked) { S.calDay = asked; S.calMonth = asked.slice(0, 7); }
  if (!S.calDay) S.calDay = S.today;
  if (!S.calMonth) S.calMonth = S.calDay.slice(0, 7);
  const start = weekStart(), order = weekOrder(start);
  const title = h('h1', { class: 'cal-title num', 'aria-live': 'polite' });
  const grid = h('div', { class: 'cal', role: 'grid' });
  const head = h('div', { class: 'sec' }), list = h('div');
  const count = day => (day >= S.today ? S.events.filter(e => onDay(e, day)).length : 0);
  const draw = () => {
    const y = Number(S.calMonth.slice(0, 4)), m = Number(S.calMonth.slice(5, 7)), sel = S.calDay;
    title.textContent = W.monthTitle(y, m);
    grid.setAttribute('aria-label', W.monthTitle(y, m));
    grid.replaceChildren(
      h('div', { class: 'cal-row cal-head', role: 'row' }, order.map(i => h('span', { class: 'cal-wd' + (i === 6 ? ' sat' : i === 0 ? ' sun' : ''), role: 'columnheader', 'aria-label': W.wdLong(i), text: W.wdName(i) }))),
      ...monthGrid(y, m, start).map(week => h('div', { class: 'cal-row', role: 'row' }, week.map(({ day, inMonth }) => {
        const n = count(day), hol = holidayName(day);
        return h('button', {
          class: 'cal-day num ' + wdClass(day) + (inMonth ? '' : ' out') + (day === S.today ? ' today' : '') + (day === sel ? ' on' : '') + (day < S.today ? ' past' : ''),
          type: 'button', role: 'gridcell', 'data-day': day, 'aria-selected': String(day === sel), 'aria-label': [W.long(day), hol, t('cal.day', n)].filter(Boolean).join(' ・ '),
          onclick: () => { S.calDay = day; S.calMonth = day.slice(0, 7); draw(); },
        }, h('span', { class: 'd', text: String(Number(day.slice(8))) }), h('span', { class: 'hn', text: holidayName(day, true) }), n ? h('span', { class: 'c', text: String(n) }) : null);
      }))));
    const on = sel >= S.today ? S.events.filter(e => onDay(e, sel)) : [];
    head.replaceChildren(h('h2', { class: 'dayline ' + wdClass(sel) }, h('span', null, dayWords(sel)), dayTags(sel)), h('span', { class: 'n num', text: t('n.events', on.length) }));
    list.className = on.length ? 'box' : '';
    list.replaceChildren(...(on.length ? on.map(e => eventCard(e)) : [sel < S.today ? empty(t('cal.none'), t('cal.past')) : nothingYet() || empty(t('cal.none'), t('cal.none.text'))]));
  };
  const move = n => { S.calMonth = addMonths(S.calMonth, n); draw(); };
  draw();
  return [
    h('section', { class: 'hero cal-top' },
      h('button', { class: 'icon-btn prev', type: 'button', 'aria-label': t('cal.prev'), onclick: () => move(-1) }, icon(LEFT)),
      title,
      h('button', { class: 'icon-btn next', type: 'button', 'aria-label': t('cal.next'), onclick: () => move(1) }, icon(RIGHT)),
      h('button', { class: 'pill today', type: 'button', text: t('cal.today'), onclick: () => { S.calDay = S.today; S.calMonth = S.today.slice(0, 7); draw(); } })),
    grid,
    t('cal.holidays.' + region()) ? h('p', { class: 'note cal-note', text: t('cal.holidays.' + region()) }) : null,
    head, list,
  ];
}

export function favs() {
  const count = new Map();
  for (const e of S.events) for (const a of e.acts) count.set(key(a.h), (count.get(key(a.h)) || 0) + 1);
  const row = a => {
    const c = S.cache[key(a.h)] || {};
    const bad = stateWord(c.state);
    return h('div', { class: 'idol' },
      h('a', { class: 'main', href: '#/account/' + encodeURIComponent(a.h) }, avatar(a.h, a.name, 'big'),
        h('div', { class: 't' }, h('div', { class: 'name', text: a.name || '@' + a.h }),
          h('div', { class: 'handle num' + (bad ? ' bad' : ''), text: '@' + a.h + '・' + (bad || (c.at ? t('favs.updated', W.stamp(c.at, S.today)) : t('favs.never'))) })),
        h('div', { class: 'cnt num' }, h('b', { text: String(count.get(key(a.h)) || 0) }), t('count.events', count.get(key(a.h)) || 0))),
      h('button', { class: 'rm', type: 'button', 'aria-label': t('favs.remove', a.name || a.h), onclick: async () => { if (await confirmBox(t('favs.remove.ask', a.name || '@' + a.h), t('dlg.remove'), t('dlg.cancel'), true)) { unregister(a.h); hooks.route(true); hooks.status(); } } }, icon(CROSS)));
  };
  const share = async () => {
    const r = await native.shareText({ title: t('app.name'), text: t('favs.shareText', S.accounts.length, S.accounts.map(a => '@' + a.h).join(' ')) });
    if (r === 'copied') toast(t('share.copied')); else if (r === 'failed') toast(t('share.failed'));
  };
  return [
    h('section', { class: 'hero' }, h('h1', null, t('favs.title'), h('span', { class: 'count num' }, String(S.accounts.length), h('small', { text: ' / ' + MAX }))),
      h('p', { class: 'lead', text: t('favs.lead') })),
    h('div', { class: S.accounts.length ? 'box' : null, style: 'margin-top:16px' }, S.accounts.length ? S.accounts.map(row) : nothingYet()),
    h('div', { class: 'rowbtns' },
      h('a', { class: 'btn', href: '#/add', text: t('favs.add') }),
      S.accounts.length && !DEMO ? h('button', { class: 'btn ghost', type: 'button', onclick: () => refresh(true), text: t('favs.refresh') }) : null,
      S.accounts.length && !DEMO ? h('button', { class: 'btn ghost', type: 'button', onclick: share, text: t('favs.share') }) : null),
  ];
}

export function account(hdl) {
  const a = S.accounts.find(x => key(x.h) === key(hdl));
  if (!a) { location.replace('#/add?q=' + encodeURIComponent(hdl)); return []; }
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
    h('section', { class: 'profile' }, avatar(a.h, a.name, 'huge'),
      h('div', { style: 'min-width:0;flex:1' }, h('h1', { text: a.name || '@' + a.h }), h('a', { class: 'handle', href: 'https://x.com/' + encodeURIComponent(a.h), target: '_blank', rel: 'noopener', text: '@' + a.h + ' ↗' }))),
    DEMO ? null : h('div', { class: 'rowbtns' }, again), msg,
    h('div', { class: 'sec' }, h('h2', { text: t('account.upcoming') }), h('span', { class: 'n num', text: t('n.events', list.length) })),
    list.length ? byDay(list) : empty(t('account.none'), t('account.none.text')),
  ];
}

/* Naming an account: its events at once, and a button that keeps it. */
export function add(params) {
  const q = params.get('q') || '';
  const names = namesIn(q);
  const out = h('div', { class: 'result' });
  const room = () => MAX - S.accounts.length;
  const addMany = (list, box) => {
    const left = list.filter(x => !has(x));
    const take = left.slice(0, Math.max(0, room()));
    for (const x of take) register({ h: x, name: '' });
    refresh(false);
    box.replaceChildren(h('p', { class: 'msg good', text: t('add.many.done', take.length) + (take.length < left.length ? t('add.many.over', MAX, left.length - take.length) : '') }),
      S.online ? null : h('p', { class: 'msg', text: t('status.offline') }),
      h('a', { class: 'btn', href: '#/favs', text: t('add.seeFavs') }));
    hooks.status();
  };
  const showOne = r => {
    const list = mergeAll([r.list], S.today, S.edits);
    const act = h('div', { class: 'rowbtns' });
    const button = () => act.replaceChildren(has(r.h)
      ? h('a', { class: 'btn ghost', href: '#/favs', text: t('add.registered') })
      : room() <= 0 ? h('p', { class: 'msg bad', text: t('add.full', MAX) })
        : h('button', { class: 'btn', type: 'button', text: t('add.register'), onclick: () => { register(r); hooks.status(); button(); } }));
    button();
    out.replaceChildren(
      h('div', { class: 'card' },
        h('div', { class: 'who' }, avatar(r.h, r.name, 'big'), h('div', { style: 'min-width:0;flex:1' }, h('div', { class: 'name', text: r.name || '@' + r.h }), h('a', { class: 'handle', href: 'https://x.com/' + encodeURIComponent(r.h), target: '_blank', rel: 'noopener', text: '@' + r.h + ' ↗' }))),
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
        e => { if (add.token === token) out.replaceChildren(h('p', { class: 'msg bad', text: why(e) })); });
    }
  } else if (names.length > 1) {
    const fresh = names.filter(x => !has(x));
    out.replaceChildren(h('div', { class: 'card' }, h('h2', { text: t('add.many', names.length) }), h('p', { text: names.map(x => '@' + x).join('　') }),
      fresh.length ? h('button', { class: 'btn', type: 'button', text: t('add.many.go', Math.min(fresh.length, Math.max(0, room()))), 'aria-disabled': String(room() <= 0), onclick: ev => addMany(fresh, ev.currentTarget.parentNode) }) : h('p', { class: 'msg', text: t('add.many.all') }),
      room() < fresh.length ? h('p', { class: 'msg bad', text: t('add.many.room', MAX, Math.max(0, room())) }) : null));
  } else if (q) {
    out.replaceChildren(h('p', { class: 'msg bad', text: t('add.bad') }));
  }
  return [
    h('section', { class: 'hero' }, h('h1', { text: t('add.title') }),
      h('p', { class: 'lead', text: t('add.lead', MAX) }),
      askBox(q),
      h('p', { class: 'hint', text: t('add.hint') })),
    out,
  ];
}
