/* settings.mjs: the screens that are about the app itself: the settings (language, calendar, reminders,
   the reader's data), the events changed by hand, the events waiting to be handed to Google Calendar,
   the terms and the privacy policy, and the first screen a new reader sees.

   Nothing on these screens needs a connection. */
import { h, icon, CHEV, confirmBox, toast } from './dom.mjs';
import {
  S, DEMO, VERSION, REMINDERS, hooks, t, W, lang, setLang, nameOf, listOf, rebuild, save, saved, wipe, refresh, refreshAnew, remind, keysOf, titleOf, todayIso, removeOwn,
} from './core.mjs';
import { calendarFile, googleFor, waiting } from './views.mjs';
import { editKey } from '../lib/merge.mjs';
import { ownKey } from '../lib/own.mjs';
import { weekStartOf, regionOf } from '../lib/dates.mjs';
import { pack, unpack, join } from '../lib/backup.mjs';
import { DAYS_BEFORE, isClock } from '../lib/reminders.mjs';
import { PAGES, DATED, UPDATED, CONTACT } from './legal.mjs';
import * as native from './native.mjs';

/* One of a few choices: the chosen one is filled. */
function choice(label, options, now, pick) {
  return h('div', { class: 'seg', role: 'group', 'aria-label': label },
    options.map(([value, text]) => h('button', { type: 'button', class: value === now ? 'on' : '', 'aria-pressed': String(value === now), 'data-value': String(value), text, onclick: () => { if (value !== now) pick(value); } })));
}
const row = (label, control) => h('div', { class: 'setrow' }, h('span', { class: 'setlabel', text: label }), control);
const again = () => { save(); hooks.shell(); hooks.route(true); };
/* Each part of the settings is a box that is opened to be used (the owner asked for it, 2026-12-01):
   closed at first, its name on its bar. Which are open is kept while the app is open, so that a part
   stays open when the screen is drawn again after a choice made in it. */
const opened = new Set();
const fold = (id, title, ...kids) => h('details', { class: 'card fold', id, open: opened.has(id), ontoggle: ev => { if (ev.currentTarget.open) opened.add(id); else opened.delete(id); } },
  h('summary', null, h('h2', { text: title }), icon(CHEV, 'chev')), kids);

function languageCard() {
  return fold('set-lang', t('set.lang'),
    choice(t('set.lang'), [['ja', t('set.lang.ja')], ['en', t('set.lang.en')]], lang(), v => { setLang(v); rebuild(); again(); }));
}
function calendarCard() {
  const set = k => v => { S.settings[k] = v; again(); };
  return fold('set-cal', t('set.cal'), h('p', { text: t('set.cal.lead') }),
    /* The reader's own choice, with no "auto" (the owner, 2026-12-01): Monday and Japan until chosen.
       Three choices of holidays stand in one line. */
    row(t('set.week'), choice(t('set.week'), [['mon', t('set.week.mon')], ['sun', t('set.week.sun')]], weekStartOf(S.settings.weekStart) ? 'mon' : 'sun', set('weekStart'))),
    row(t('set.hol'), choice(t('set.hol'), [['jp', t('set.hol.jp')], ['us', t('set.hol.us')], ['none', t('set.hol.none')]], regionOf(S.settings.holidays), set('holidays'))));
}
/* Reminders: the phone's own notices. Permission is asked for only when one is turned on.
   There are two, and the reader chooses when each comes (the owner asked for it, 2026-12-01): how many
   days before the event's day, and at what time. */
function remindCard() {
  const note = h('p', { class: 'note' });
  const say = () => {
    const st = S.reminders.state;
    note.textContent = st === 'unavailable' ? t('set.remind.none') : st === 'denied' ? t('set.remind.denied')
      : (S.settings.eve || S.settings.morning) && st === 'granted' ? t('set.remind.count', S.reminders.count, REMINDERS) : '';
  };
  const changed = async () => { save(); await remind().catch(() => {}); say(); };
  const one = (k, label) => {
    const box = h('input', { type: 'checkbox', name: k, checked: S.settings[k] || null, onchange: async () => {
      if (box.checked) {
        let st = await native.reminders.permission();
        if (st === 'prompt') st = await native.reminders.ask();
        S.reminders.state = st;
        if (st !== 'granted') { box.checked = false; return say(); }
      }
      S.settings[k] = box.checked;
      await changed();
    } });
    const days = h('select', { name: k + 'Days', 'aria-label': label + ' ' + t('set.remind.day'), onchange: () => { S.settings[k + 'Days'] = Number(days.value); changed(); } },
      DAYS_BEFORE.map(d => h('option', { value: String(d), text: t('set.remind.days.' + d), selected: d === S.settings[k + 'Days'] || null })));
    /* A time taken away (the field emptied) is not a time: the one before stays. */
    const at = h('input', { type: 'time', name: k + 'At', value: S.settings[k + 'At'], 'aria-label': label + ' ' + t('set.remind.time'), onchange: () => { if (!isClock(at.value)) { at.value = S.settings[k + 'At']; return; } S.settings[k + 'At'] = at.value; changed(); } });
    return h('div', { class: 'remind' }, h('label', { class: 'switch' }, box, h('span', { text: label })), h('div', { class: 'when' }, days, at));
  };
  native.reminders.permission().then(st => { S.reminders.state = st; say(); });
  return fold('set-remind', t('set.remind'), h('p', { text: t('set.remind.lead') }),
    one('eve', t('set.remind.eve')), one('morning', t('set.remind.morning')), note);
}
/* The reader's own copy of everything: written here, put wherever the reader chooses; and read back. */
async function writeBackup() {
  const text = JSON.stringify(pack(S, Date.now(), VERSION));
  const r = await native.shareFile({ name: `eventbook-backup-${S.today}.json`, mime: 'application/json', text, title: t('backup.name') });
  if (r === 'failed') toast(t('share.failed'));
}
async function readBackup(file) {
  let text = '';
  try { text = await file.text(); } catch (e) { return toast(t('backup.bad')); }
  const got = unpack(text);
  if (!got.ok) return toast(t(got.why === 'newer' ? 'backup.newer' : 'backup.bad'));
  let made = '';
  try { made = W.md(new Date(Date.parse(JSON.parse(text).exportedAt) + 9 * 3600e3).toISOString().slice(0, 10)); } catch (e) { made = '?'; }
  if (!await confirmBox(t('backup.ask', made, got.data.accounts.length), t('dlg.read'), t('dlg.cancel'))) return;
  const all = join(S, got.data);
  S.accounts = all.accounts; S.cache = all.cache; S.edits = all.edits; S.gcal = all.gcal; S.own = all.own; S.pics = all.pics;
  rebuild(); save();
  hooks.route(true); hooks.status();
  refresh(false);
}
function dataCard() {
  const picker = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, id: 'backup-file', onchange: () => { const f = picker.files && picker.files[0]; picker.value = ''; if (f) readBackup(f); } });
  const later = S.events.filter(waiting).length;
  return fold('set-data', t('set.data'), h('p', { text: t('set.data.lead') }),
    DEMO ? null : [
      /* Everything read anew (the owner asked for this button, 2026-12-02): every favourite, and the
         pictures of their posts too, which an update otherwise reads once and never again. */
      h('div', { class: 'rowbtns' }, h('button', { class: 'btn ghost', type: 'button', id: 'anew', text: t('set.anew'), onclick: () => refreshAnew() })),
      h('div', { class: 'rowbtns' },
        h('button', { class: 'btn ghost', type: 'button', id: 'backup-out', text: t('set.backup.out'), onclick: writeBackup }),
        h('button', { class: 'btn ghost', type: 'button', id: 'backup-in', text: t('set.backup.in'), onclick: () => picker.click() }), picker),
      h('p', { class: 'note', text: t('set.backup.note') }),
      h('div', { class: 'rowbtns' }, h('button', { class: 'btn ghost', type: 'button', id: 'ics-all', text: t('set.ics.all'), onclick: () => calendarFile(S.events, `events-${S.today}.ics`) })),
      /* (the way to the events changed by hand is at the foot of today's screen: the owner, 2026-12-01) */
      h('a', { class: 'setlink', href: '#/later', text: t('set.later', later) }),
      h('div', { class: 'rowbtns' }, h('button', { class: 'btn ghost danger', type: 'button', id: 'wipe', text: t('set.wipe'), onclick: async () => {
        if (!await confirmBox(t('set.wipe.ask'), t('dlg.wipe'), t('dlg.cancel'), true)) return;
        await wipe();
        history.replaceState(null, '', location.pathname);
        location.reload();
      } })),
    ]);
}
function aboutCard() {
  return fold('set-about', t('set.about'), h('p', { class: 'num', text: t('app.name') + ' ・ ' + t('set.version', VERSION) }),
    h('a', { class: 'setlink', href: '#/how', text: t('set.how') }),
    h('a', { class: 'setlink', href: '#/terms', text: t('set.terms') }),
    h('a', { class: 'setlink', href: '#/privacy', text: t('set.privacy') }),
    h('a', { class: 'setlink', href: '#/licenses', text: t('set.licenses') }),
    DEMO ? null : h('a', { class: 'setlink', href: '?demo=1', text: t('set.sample') }),
    h('a', { class: 'setlink', href: CONTACT, target: '_blank', rel: 'noopener', text: t('set.contact') }));
}
export function settings() {
  return [
    h('section', { class: 'hero' }, h('h1', { text: t('set.title') })),
    languageCard(), calendarCard(), DEMO ? null : remindCard(), dataCard(), aboutCard(),
  ];
}

/* What was corrected and what was put away by hand, each with its own way back (the owner asked for the
   two apart). A correction made before an event was put away is kept under it, so the two do not undo each
   other: shown again, the event still has its correction. Announcements that tell of the same event
   (several accounts) are one row. */
const CORRECTED = ['title', 'date', 'until', 'open', 'start', 'end', 'venue', 'pref', 'memo'];
const corrected = x => CORRECTED.some(k => k in x);
export function edits() {
  const read = new Map();
  for (const a of S.accounts) for (const it of listOf(a.h)) read.set(editKey(it.found, it.src), it);
  /* What is left of a correction when one of the two is taken back; nothing left: it is gone. */
  const without = { fixed: x => Object.fromEntries(Object.entries(x).filter(([f]) => !CORRECTED.includes(f))), hidden: x => Object.fromEntries(Object.entries(x).filter(([f]) => f !== 'hidden')),
    /* (an event made one with another by hand is parted from it: an event of its own again) */
    joined: x => Object.fromEntries(Object.entries(x).filter(([f]) => f !== 'join')),
    /* (an event parted from the others by hand is left to the rules again) */
    apart: x => Object.fromEntries(Object.entries(x).filter(([f]) => f !== 'apart')) };
  const back = (kind, keys) => {
    for (const k of keys) { const left = without[kind](S.edits[k] || {}); if (Object.keys(left).some(f => f !== 'at')) S.edits[k] = left; else delete S.edits[k]; }
    rebuild(); save(); hooks.route(true);
  };
  const all = Object.entries(S.edits).filter(([, x]) => x).sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
  /* The reader's own events by the key their marks are kept under: one put away is named here, and can
     be deleted for good here (there is no button for that on the event itself). */
  const mine = new Map(S.own.map(o => [ownKey(o), o]));
  const drop = async o => { if (await confirmBox(t('own.delete.ask'), t('dlg.delete'), t('dlg.cancel'), true)) { removeOwn(o.id); hooks.route(true); } };
  const rows = kind => {
    const groups = new Map();
    for (const [k, ed] of all.filter(([, x]) => (kind === 'hidden' ? x.hidden : kind === 'joined' ? x.join && !x.hidden : kind === 'apart' ? x.apart && !x.join && !x.hidden : corrected(x) && !x.hidden && !x.join))) {
      const it = read.get(k), o = mine.get(k);
      /* (an event made one with another is named as it was read, with the event it was made one with) */
      const asRead = kind === 'joined' || (kind === 'apart' && !corrected(ed));
      const title = o ? o.title : (!asRead && ed.title) || (it && it.found.title) || '', day = o ? o.date : (!asRead && ed.date) || (it && it.found.date) || k.split(':')[1] || '';
      const into = kind === 'joined' ? read.get(ed.join) : null, intoName = into ? (S.edits[ed.join] || {}).title || into.found.title : '';
      const id = JSON.stringify([title, day, o ? k : '', kind === 'joined' ? ed.join : '']);
      if (!groups.has(id)) groups.set(id, { title, day, gone: !it && !o, own: o || null, also: kind === 'hidden' && corrected(ed), into: intoName, keys: [] });
      groups.get(id).keys.push(k);
    }
    return [...groups.values()].map(g => h('div', { class: 'idol ' + kind },
      h('div', { class: 'main' }, h('div', { class: 't' },
        h('div', { class: 'name', text: g.title || t('edits.gone') }),
        h('div', { class: 'handle num', text: [/^\d{4}-\d{2}-\d{2}$/.test(g.day) ? W.mdw(g.day) : '', g.own ? t('own.tag') : '', g.also ? t('edits.fixed') : '', g.into ? t('edits.joinedInto', g.into) : '', g.gone && g.title ? t('edits.gone') : ''].filter(Boolean).join('・') }))),
      h('button', { class: 'btn small ghost', type: 'button', text: t(kind === 'hidden' ? 'edits.show' : kind === 'joined' ? 'edits.part' : 'edits.revert'), onclick: () => back(kind, g.keys) }),
      g.own ? h('button', { class: 'btn small ghost danger drop', type: 'button', text: t('own.deleteShort'), onclick: () => drop(g.own) }) : null));
  };
  const part = (kind, heading, allLabel, question) => {
    const list = rows(kind);
    if (!list.length) return null;
    return [
      h('div', { class: 'sec' }, h('h2', { text: heading }), h('span', { class: 'n num', text: String(list.length) })),
      h('div', { class: 'box' }, list),
      h('div', { class: 'rowbtns' }, h('button', { class: 'btn ghost back-' + kind, type: 'button', text: allLabel, onclick: async () => { if (await confirmBox(question, t('dlg.revert'), t('dlg.cancel'))) back(kind, Object.keys(S.edits)); } })),
    ];
  };
  const fixed = part('fixed', t('edits.fixedTitle'), t('edits.backFixed'), t('edits.backFixed.ask'));
  const hidden = part('hidden', t('edits.hiddenTitle'), t('edits.backHidden'), t('edits.backHidden.ask'));
  const joined = part('joined', t('edits.joinedTitle'), t('edits.backJoined'), t('edits.backJoined.ask'));
  const apart = part('apart', t('edits.apartTitle'), t('edits.backApart'), t('edits.backApart.ask'));
  return [
    h('a', { class: 'back', href: '#/', text: t('weekend.back') }),
    h('section', { class: 'hero' }, h('h1', { text: t('edits.title') }), h('p', { class: 'lead', text: t('edits.lead') })),
    fixed, hidden, joined, apart,
    fixed || hidden || joined || apart ? null : h('div', { style: 'margin-top:16px' }, h('div', { class: 'empty', text: t('edits.none') })),
  ];
}

/* The events whose "add to Google Calendar" was pressed with no connection: handed over from here, one
   by one, when there is one (Google's page takes one event at a time). */
export function later() {
  const list = S.events.filter(waiting);
  /* A mark whose event is over or gone is dropped. */
  const live = new Set(list.flatMap(keysOf));
  let dropped = false;
  for (const k of Object.keys(S.gcal.later)) if (!live.has(k)) { delete S.gcal.later[k]; dropped = true; }
  if (dropped) save();
  const drop = e => { for (const k of keysOf(e)) delete S.gcal.later[k]; save(); hooks.route(true); };
  const rows = list.map(e => h('div', { class: 'idol later' },
    h('div', { class: 'main' }, h('div', { class: 't' }, h('div', { class: 'name', text: titleOf(e) }), h('div', { class: 'handle num', text: [W.mdw(e.date), e.venue].filter(Boolean).join('・') }))),
    h('div', { class: 'links' },
      googleFor(e, 'btn small gcal'),
      h('button', { class: 'btn small ghost', type: 'button', text: t('later.drop'), onclick: () => drop(e) }))));
  return [
    h('a', { class: 'back', href: '#/settings', text: t('set.back') }),
    h('section', { class: 'hero' }, h('h1', { text: t('later.title') }), h('p', { class: 'lead', text: t('later.lead') }),
      S.online ? null : h('p', { class: 'msg bad', text: t('later.offline') })),
    rows.length ? h('div', { class: 'box', style: 'margin-top:16px' }, rows) : h('div', { style: 'margin-top:16px' }, h('div', { class: 'empty', text: t('later.none') })),
  ];
}

/* The terms, the privacy policy, how the app works, the licences: all inside the app. */
export function page(name) {
  const p = PAGES[name][lang()];
  return [
    h('a', { class: 'back', href: S.agreed || DEMO ? '#/settings' : '#/', text: S.agreed || DEMO ? t('set.back') : '‹ ' + t('welcome.title') }),
    h('article', { class: 'legal' },
      h('h1', { text: p.title }),
      DATED.includes(name) ? h('p', { class: 'note num', text: t('legal.updated', UPDATED) }) : null,
      h('p', { text: p.intro }),
      p.sections.map(s => [h('h2', { text: s.h }), s.p.map(x => (Array.isArray(x) ? h('ul', null, x.map(li => h('li', { text: li }))) : h('p', { text: x })))])),
  ];
}

/* The first screen: what the app does and keeps, in the reader's language, before anything is read. */
export function welcome() {
  return [
    h('section', { class: 'welcome' },
      h('div', { class: 'welcome-lang' }, choice(t('set.lang'), [['ja', t('set.lang.ja')], ['en', t('set.lang.en')]], lang(), v => { setLang(v); save(); hooks.shell(); hooks.route(true); })),
      h('h1', { text: t('welcome.title') }),
      h('p', { class: 'lead', text: t('welcome.lead') }),
      h('ul', { class: 'points' }, ['welcome.b1', 'welcome.b2', 'welcome.b3'].map(k => h('li', { text: t(k) }))),
      h('p', { class: 'note', text: t('welcome.agree') }),
      h('div', { class: 'rowbtns' }, h('a', { class: 'btn ghost', href: '#/terms', text: t('welcome.terms') }), h('a', { class: 'btn ghost', href: '#/privacy', text: t('welcome.privacy') })),
      h('button', { class: 'btn go', type: 'button', id: 'agree', text: t('welcome.go'), onclick: async () => {
        S.agreed = todayIso(); save(); await saved();
        hooks.shell(); location.hash = '#/'; hooks.route(); refresh(false);
      } })),
  ];
}
