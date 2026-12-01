/* native.mjs: what the app asks of the phone itself. The only module that touches Capacitor.

   Everything here stays on the device: the phone's own storage, its share sheet, its notices, whether it
   is connected. No address of any outside service appears in this file.

     backend     where the app's data is written (lib/store.mjs)
                   small pieces (favourites, corrections, settings)  → Preferences
                                                                       (UserDefaults / SharedPreferences)
                   bulky pieces (what was read of each account, and
                   the photos chosen for favourites' round pictures)  → files in the app's own folder
                                                                       (Library/eventbook on an iPhone)
                 Neither is the web view's localStorage, which an iPhone may clear.
     shareText / shareFile   the phone's share sheet (a file is written to the app's cache folder first)
     reminders   local notifications: made by the phone, sent to nobody
     online / onNetwork / onResume

   The plugins are Capacitor's own official packages, at the versions pinned in package.json; the build
   (scripts/build.mjs) puts them into the app's one script. In a browser (npm run serve, the tests) they
   answer with their web stand-ins: Preferences → localStorage, files → IndexedDB, a shared file → a
   download. */
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { LocalNotifications } from '@capacitor/local-notifications';
import { App } from '@capacitor/app';
import { Network } from '@capacitor/network';
import { routed } from '../lib/store.mjs';

export const isNative = Capacitor.isNativePlatform();
export const platform = Capacitor.getPlatform();   // 'ios' | 'android' | 'web'

/* ---------- storage ---------- */
const PREFIX = 'eventbook.', FOLDER = 'eventbook';
const prefs = {
  get: async key => (await Preferences.get({ key: PREFIX + key })).value,
  set: (key, text) => Preferences.set({ key: PREFIX + key, value: text }),
  remove: key => Preferences.remove({ key: PREFIX + key }),
};
const fileOf = key => `${FOLDER}/${String(key).replace(/[^A-Za-z0-9_/-]/g, '_')}.json`;
const files = {
  /* A file that is not there, or cannot be read, is nothing kept: what it held is read again. */
  async get(key) {
    try {
      const r = await Filesystem.readFile({ path: fileOf(key), directory: Directory.Library, encoding: Encoding.UTF8 });
      return typeof r.data === 'string' ? r.data : null;
    } catch (e) { return null; }
  },
  set: (key, text) => Filesystem.writeFile({ path: fileOf(key), data: text, directory: Directory.Library, encoding: Encoding.UTF8, recursive: true }),
  async remove(key) { try { await Filesystem.deleteFile({ path: fileOf(key), directory: Directory.Library }); } catch (e) { /* it was not there */ } },
};
export const bulky = key => key === 'seen' || key === 'pics' || key === 'faces' || String(key).startsWith('cache/');
export const backend = routed(key => (bulky(key) ? 'files' : 'prefs'), { prefs, files });

/* Everything the app wrote on the device, gone. */
export async function wipe() {
  try {
    const { keys } = await Preferences.keys();
    for (const k of keys) if (k.startsWith(PREFIX)) await Preferences.remove({ key: k });
  } catch (e) { /* nothing was kept */ }
  try { await Filesystem.rmdir({ path: FOLDER, directory: Directory.Library, recursive: true }); } catch (e) { /* no folder yet */ }
}

/* ---------- connected or not ---------- */
export async function online() {
  try { return !!(await Network.getStatus()).connected; } catch (e) { return navigator.onLine !== false; }
}
export function onNetwork(tell) {
  try { Network.addListener('networkStatusChange', s => tell(!!s.connected)); } catch (e) { /* the page's own events below */ }
  if (!isNative) return;
  window.addEventListener('online', () => tell(true));
  window.addEventListener('offline', () => tell(false));
}
/* The app comes back to the front / goes to the back. */
export function onResume(tell) {
  if (isNative) App.addListener('resume', tell);
  else document.addEventListener('visibilitychange', () => { if (!document.hidden) tell(); });
}
/* Android's back button. A question that is open is closed. On the first screen the app steps aside (it
   is not closed: what it was showing is there when it comes back). From any other screen, the screen
   before; and when there is none before it (the app was opened on that screen, by a reminder), the first.
   The web view is not asked whether it "can go back": it says no to screens that were not reached by a
   touch, and the app would step aside from the middle of itself. */
export function onBack() {
  if (platform !== 'android') return;
  App.addListener('backButton', () => {
    const asked = document.querySelector('dialog[open]');
    if (asked) return asked.close('no');
    if (/^#?\/?$/.test(location.hash)) return App.minimizeApp();
    const here = location.href;
    history.back();
    setTimeout(() => { if (location.href === here) location.hash = '#/'; }, 400);
  });
}
export function onPause(tell) {
  if (isNative) App.addListener('pause', tell);
  document.addEventListener('visibilitychange', () => { if (document.hidden) tell(); });
}

/* ---------- the share sheet ---------- */
const cancelled = e => /cancel|abort/i.test(String((e && (e.message || e.name)) || e));
/* → 'shared' | 'copied' | 'cancelled' | 'failed' */
export async function shareText({ title, text }) {
  if (isNative) {
    try { await Share.share({ title, text, dialogTitle: title }); return 'shared'; } catch (e) { return cancelled(e) ? 'cancelled' : 'failed'; }
  }
  if (navigator.share) {
    try { await navigator.share({ title, text }); return 'shared'; } catch (e) { if (cancelled(e)) return 'cancelled'; }
  }
  try { await navigator.clipboard.writeText(text); return 'copied'; } catch (e) { return 'failed'; }
}
/* A file made on the device, handed to wherever the reader chooses. → 'shared' | 'saved' | 'cancelled' | 'failed' */
export async function shareFile({ name, mime, text, title }) {
  if (isNative) {
    let uri = '';
    try {
      uri = (await Filesystem.writeFile({ path: 'share/' + name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8, recursive: true })).uri;
    } catch (e) { return 'failed'; }
    try { await Share.share({ title, files: [uri], dialogTitle: title }); return 'shared'; } catch (e) { return cancelled(e) ? 'cancelled' : 'failed'; }
  }
  try {
    const url = URL.createObjectURL(new Blob([text], { type: mime }));
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30e3);
    return 'saved';
  } catch (e) { return 'failed'; }
}

/* ---------- reminders (local notifications) ---------- */
const CHANNEL = 'reminders';
export const reminders = {
  /* 'granted' | 'denied' | 'prompt' | 'unavailable' */
  async permission() {
    if (!isNative) return 'unavailable';
    try { const p = (await LocalNotifications.checkPermissions()).display; return p === 'granted' || p === 'denied' ? p : 'prompt'; } catch (e) { return 'unavailable'; }
  },
  /* Asked only when the reader turns reminders on. */
  async ask() {
    if (!isNative) return 'unavailable';
    try { const p = (await LocalNotifications.requestPermissions()).display; return p === 'granted' ? p : 'denied'; } catch (e) { return 'unavailable'; }
  },
  /* The phone's reminders become exactly these: [{ id, at (ms), title, body, route }]. → how many are set */
  async replace(list, channelName) {
    if (!isNative) return 0;
    const waiting = (await LocalNotifications.getPending()).notifications || [];
    if (waiting.length) await LocalNotifications.cancel({ notifications: waiting.map(n => ({ id: n.id })) });
    if (!list.length) return 0;
    if (platform === 'android') { try { await LocalNotifications.createChannel({ id: CHANNEL, name: channelName || 'Reminders', importance: 3 }); } catch (e) { /* it is there already */ } }
    await LocalNotifications.schedule({
      notifications: list.map(n => ({
        id: n.id, title: n.title, body: n.body, schedule: { at: new Date(n.at), allowWhileIdle: true },
        /* Around its time, not to the second. Said outright: the plugin otherwise wants Android's
           permission for exact alarms, and without it opens Android's settings and waits there. */
        isExactNotification: false,
        extra: { route: n.route }, ...(platform === 'android' ? { channelId: CHANNEL } : {}),
      })),
    });
    return list.length;
  },
  /* A reminder was touched: the app is told which screen it was about. */
  onOpen(tell) {
    if (!isNative) return;
    LocalNotifications.addListener('localNotificationActionPerformed', a => { const r = a && a.notification && a.notification.extra && a.notification.extra.route; if (typeof r === 'string') tell(r); });
  },
};
