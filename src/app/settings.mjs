/* settings.mjs: the screens that are about the app itself: the settings (language, calendar, reminders,
   the reader's data), the events changed by hand, the events waiting to be handed to Google Calendar,
   the terms and the privacy policy, and the first screen a new reader sees.

   Nothing on these screens needs a connection. */
import { h, confirmBox, toast } from './dom.mjs';
import {
  S, DEMO, VERSION, REMINDERS, hooks, t, W, lang, setLang, nameOf, listOf, rebuild, save, saved, wipe, refresh, remind, keysOf, pictureCount, picturesWaiting, titleOf, todayIso,
} from './core.mjs';
import { calendarFile, handToGoogle, waiting } from './views.mjs';
import { editKey } from '../lib/merge.mjs';
import { weekStartOf, regionOf } from '../lib/dates.mjs';
import { googleLink, LABELS } from '../lib/calendar.mjs';
import { pack, unpack, join } from '../lib/backup.mjs';
import { PAGES, DATED, UPDATED, CONTACT } from './legal.mjs';
import * as native from './native.mjs';

/* One of a few choices: the chosen one is filled. */
function choice(label, options, now, pick) {
  return h('div', { class: 'seg', role: 'group', 'aria-label': label },
    options.map(([value, text]) => h('button', { type: 'button', class: value === now ? 'on' : '', 'aria-pressed': String(value === now), 'data-value': String(value), text, onclick: () => { if (value !== now) pick(value); } })));
}
const row = (label, control) => h('div', { class: 'setrow' }, h('span', { class: 'setlabel', text: label }), control);
const again = () => { save(); hooks.shell(); hooks.route(true); };

function languageCard() {
  return h('div', { class: 'card', id: 'set-lang' }, h('h2', { text: t('set.lang') }),
    choice(t('set.lang'), [['ja', t('set.lang.ja')], ['en', t('set.lang.en')]], lang(), v => { setLang(v); rebuild(); again(); }));
}
function calendarCard() {
  const set = k => v => { S.settings[k] = v; again(); };
  return h('div', { class: 'card', id: 'set-cal' }, h('h2', { text: t('set.cal') }), h('p', { text: t('set.cal.lead') }),
    /* "Auto" says what it comes to with the language in use: Monday and Japan with Japanese. */
    row(t('set.week'), choice(t('set.week'), [['auto', t('set.auto', t(weekStartOf(lang()) ? 'set.week.mon' : 'set.week.sun'))], ['mon', t('set.week.mon')], ['sun', t('set.week.sun')]], S.settings.weekStart, set('weekStart'))),
    row(t('set.hol'), choice(t('set.hol'), [['auto', t('set.auto', t('set.hol.' + regionOf(lang())))], ['jp', t('set.hol.jp')], ['us', t('set.hol.us')], ['none', t('set.hol.none')]], S.settings.holidays, set('holidays'))));
}
/* Reminders: the phone's own notices. Permission is asked for only when one is turned on. */
function remindCard() {
  const note = h('p', { class: 'note' });
  const say = () => {
    const st = S.reminders.state;
    note.textContent = st === 'unavailable' ? t('set.remind.none') : st === 'denied' ? t('set.remind.denied')
      : (S.settings.eve || S.settings.morning) && st === 'granted' ? t('set.remind.count', S.reminders.count, REMINDERS) : '';
  };
  const toggle = (k, label) => {
    const box = h('input', { type: 'checkbox', name: k, checked: S.settings[k] || null, onchange: async () => {
      if (box.checked) {
        let st = await native.reminders.permission();
        if (st === 'prompt') st = await native.reminders.ask();
        S.reminders.state = st;
        if (st !== 'granted') { box.checked = false; return say(); }
      }
      S.settings[k] = box.checked; save();
      await remind().catch(() => {});
      say();
    } });
    return h('label', { class: 'switch' }, box, h('span', { text: label }));
  };
  native.reminders.permission().then(st => { S.reminders.state = st; say(); });
  return h('div', { class: 'card', id: 'set-remind' }, h('h2', { text: t('set.remind') }), h('p', { text: t('set.remind.lead') }),
    toggle('eve', t('set.remind.eve')), toggle('morning', t('set.remind.morning')), note);
}
function readingCard() {
  return h('div', { class: 'card', id: 'set-read' }, h('h2', { text: t('set.read') }),
    h('label', { class: 'switch' }, h('input', { type: 'checkbox', name: 'pictures', checked: S.settings.pictures || null, onchange: ev => { S.settings.pictures = ev.currentTarget.checked; save(); if (S.settings.pictures) picturesWaiting(); hooks.status(); } }),
      h('span', null, t('set.pictures'), h('span', { class: 'note', style: 'display:block;margin:0', text: t('set.pictures.note') + ' ' + pictureCount() }))));
}

/* The reader's own copy of everything: written here, put wherever the reader chooses; and read back. */
async function writeBackup() {
  const text = JSON.stringify(pack(S, Date.now(), VERSION));
  const r = await native.shareFile({ name: `eventbook-backup-${S.today}.json`, mime: 'application/json', text, title: t('backup.name') });
  if (r === 'saved' || r === 'shared') toast(t('backup.done')); else if (r === 'failed') toast(t('share.failed'));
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
  S.accounts = all.accounts; S.cache = all.cache; S.edits = all.edits; S.gcal = all.gcal;
  rebuild(); save();
  toast(t('backup.joined', all.added, Math.max(0, all.corrections)));
  hooks.route(true); hooks.status();
  refresh(false);
}
function dataCard() {
  const picker = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, id: 'backup-file', onchange: () => { const f = picker.files && picker.files[0]; picker.value = ''; if (f) readBackup(f); } });
  const corrected = Object.keys(S.edits).length, later = S.events.filter(waiting).length;
  return h('div', { class: 'card', id: 'set-data' }, h('h2', { text: t('set.data') }), h('p', { text: t('set.data.lead') }),
    DEMO ? null : [
      h('div', { class: 'rowbtns' },
        h('button', { class: 'btn ghost', type: 'button', id: 'backup-out', text: t('set.backup.out'), onclick: writeBackup }),
        h('button', { class: 'btn ghost', type: 'button', id: 'backup-in', text: t('set.backup.in'), onclick: () => picker.click() }), picker),
      h('p', { class: 'note', text: t('set.backup.note') }),
      h('div', { class: 'rowbtns' }, h('button', { class: 'btn ghost', type: 'button', id: 'ics-all', text: t('set.ics.all'), onclick: () => calendarFile(S.events, `events-${S.today}.ics`) })),
      h('a', { class: 'setlink', href: '#/edits', text: t('set.edits', corrected) }),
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
  return h('div', { class: 'card', id: 'set-about' }, h('h2', { text: t('set.about') }), h('p', { class: 'num', text: t('app.name') + ' ・ ' + t('set.version', VERSION) }),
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
    languageCard(), calendarCard(), DEMO ? null : remindCard(), DEMO ? null : readingCard(), dataCard(), aboutCard(),
  ];
}

/* What the reader changed by hand, with a way back for each. Announcements that tell of the same event
   (several accounts) are one row. */
export function edits() {
  const read = new Map();
  for (const a of S.accounts) for (const it of listOf(a.h)) read.set(editKey(it.found, it.src), it);
  const groups = new Map();
  for (const [k, ed] of Object.entries(S.edits).sort((a, b) => (b[1].at || 0) - (a[1].at || 0))) {
    const it = read.get(k);
    const title = (!ed.hidden && ed.title) || (it && it.found.title) || '', day = (!ed.hidden && ed.date) || (it && it.found.date) || k.split(':')[1] || '';
    const id = JSON.stringify([title, day, !!ed.hidden]);
    if (!groups.has(id)) groups.set(id, { title, day, hidden: !!ed.hidden, gone: !it, keys: [] });
    groups.get(id).keys.push(k);
  }
  const undo = keys => { for (const k of keys) delete S.edits[k]; rebuild(); save(); hooks.route(true); };
  const rows = [...groups.values()].map(g => h('div', { class: 'idol' },
    h('div', { class: 'main' }, h('div', { class: 't' },
      h('div', { class: 'name', text: g.title || t('edits.gone') }),
      h('div', { class: 'handle num', text: [/^\d{4}-\d{2}-\d{2}$/.test(g.day) ? W.mdw(g.day) : '', t(g.hidden ? 'edits.hidden' : 'edits.fixed'), g.gone && g.title ? t('edits.gone') : ''].filter(Boolean).join('・') }))),
    h('button', { class: 'btn small ghost', type: 'button', text: t('edits.revert'), onclick: () => undo(g.keys) })));
  return [
    h('a', { class: 'back', href: '#/settings', text: t('set.back') }),
    h('section', { class: 'hero' }, h('h1', { text: t('edits.title') }), h('p', { class: 'lead', text: t('edits.lead') })),
    rows.length ? h('div', { class: 'box', style: 'margin-top:16px' }, rows) : h('div', { style: 'margin-top:16px' }, h('div', { class: 'empty', text: t('edits.none') })),
    rows.length ? h('div', { class: 'rowbtns' }, h('button', { class: 'btn ghost', type: 'button', text: t('edits.all'), onclick: async () => { if (await confirmBox(t('edits.all.ask'), t('dlg.revert'), t('dlg.cancel'))) undo(Object.keys(S.edits)); } })) : null,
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
      h('a', { class: 'btn small gcal', href: googleLink(e, nameOf, LABELS[lang()]), target: '_blank', rel: 'noopener', text: t('ev.gcal'), onclick: ev => handToGoogle(ev, e) }),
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
