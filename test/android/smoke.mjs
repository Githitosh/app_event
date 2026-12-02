/* smoke.mjs: the app on Android itself (an emulator, in GitHub Actions: .github/workflows/android.yml),
   driven through adb and the web view's own inspector. No package is needed: Node 22 and adb.

     node test/android/smoke.mjs path/to/app-debug.apk [folder for pictures of the screen]

   What a browser cannot show (test/e2e), seen here on a phone's own parts:
     - the app starts, in Android's web view, from its own files
     - what it keeps is written to the phone's storage (SharedPreferences and the app's folder) and is
       there after the app was stopped and started again
     - it starts and works in flight mode, and says that it is offline
     - a backup is read in, an event corrected (its memo follows), the language changed
     - reminders are handed to Android, for the day and the time chosen in the settings; the engine that
       reads pictures runs (WebAssembly, a worker, the
       data from inside the app); a calendar file reaches Android's share sheet; the back button

   Nobody outside is asked: the phone is in flight mode from before the first account is known to the
   app, and the accounts and events are made up. */
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';

const PKG = 'io.github.githitosh.eventbook';
const [apk, shots = ''] = process.argv.slice(2);
assert.ok(apk, 'give the path of the APK');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 64e6 }).trim();
const sh = cmd => { try { return adb('shell', cmd); } catch (e) { return String(e.stdout || '').trim(); } };
/* A picture of the screen, a moment after the app drew it (the emulator shows a frame late). */
const shot = async name => { if (!shots) return; await sleep(900); mkdirSync(shots, { recursive: true }); writeFileSync(path.join(shots, name + '.png'), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6 })); };
const step = async (name, run) => { const t = Date.now(); process.stdout.write(`· ${name} … `); await run(); console.log(`ok (${((Date.now() - t) / 1000).toFixed(1)}s)`); };
const within = (ms, what, promise) => Promise.race([promise, new Promise((x, no) => setTimeout(() => no(new Error(`${what}: no answer in ${ms / 1000}s`)), ms))]);

/* ---------- the web view's inspector ---------- */
/* trouble: errors nobody caught in the app's page (the test fails on any). said: what the app wrote to
   its console as errors; a debug build writes every refused plugin call there (a file that is not there
   yet, a share sheet closed), so these are shown, not counted. */
const trouble = [], said = [];
let cdp = null;
function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url), waiting = new Map();
    let id = 0;
    const send = (method, params = {}) => new Promise((res, rej) => { waiting.set(++id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
    /* A connection that goes away answers nothing more: whoever waits on it is told so, instead of
       waiting for ever (an app that has just started may close its inspector's first connection: the
       test once ended there, with nothing said). */
    const gone = why => { reject(new Error(why)); for (const w of waiting.values()) w.rej(new Error(why)); waiting.clear(); };
    ws.addEventListener('open', () => resolve({ send, close: () => ws.close() }));
    ws.addEventListener('error', e => gone('inspector: ' + (e.message || 'could not connect')));
    ws.addEventListener('close', () => gone('inspector: the connection was closed'));
    ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data);
      if (m.id && waiting.has(m.id)) { const w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w.rej(new Error(m.error.message)); else w.res(m.result); }
      else if (m.method === 'Runtime.exceptionThrown') trouble.push('error in the app: ' + ((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text));
      else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') said.push(m.params.args.map(a => (typeof a.value === 'string' ? a.value : a.description || JSON.stringify(a.value) || '')).join(' ').slice(0, 300));
    });
  });
}
/* The app's page, once the app is up: the inspector of its process, reached through adb. */
async function inspect() {
  if (cdp) { try { cdp.close(); } catch (e) { /* it went with the app */ } cdp = null; }
  for (const until = Date.now() + 90e3; ;) {
    const pid = sh(`pidof ${PKG}`).split(/\s+/)[0];
    if (pid && sh('cat /proc/net/unix').includes('webview_devtools_remote_' + pid)) {
      try { adb('forward', '--remove', 'tcp:9222'); } catch (e) { /* none yet */ }
      adb('forward', 'tcp:9222', 'localabstract:webview_devtools_remote_' + pid);
      try {
        const pages = await (await fetch('http://127.0.0.1:9222/json', { signal: AbortSignal.timeout(5000) })).json();
        const page = pages.find(p => p.type === 'page' && /^https:\/\/localhost\//.test(p.url));
        /* Each answer is waited for a while and no longer: when none comes, the app is asked again. */
        if (page) {
          const made = await within(10e3, 'the inspector', connect(page.webSocketDebuggerUrl));
          await within(10e3, 'the inspector', made.send('Runtime.enable'));
          cdp = made;
          return;
        }
      } catch (e) { /* not listening yet, or it closed: asked again */ }
    }
    if (Date.now() > until) throw new Error('the app did not show a page to inspect');
    await sleep(1000);
  }
}
/* A function run in the app's page; what it gives back (awaited) comes back here. */
async function page(fn, ...args) {
  const expression = `Promise.resolve((${fn})(...${JSON.stringify(args)})).then(v => JSON.stringify(v === undefined ? null : v))`;
  const r = await within(240e3, 'the app', cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }));
  if (r.exceptionDetails) throw new Error('in the app: ' + ((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text));
  return JSON.parse(r.result.value);
}
const text = sel => page(s => { const el = document.querySelector(s); return el ? el.textContent : null; }, sel);
const count = sel => page(s => document.querySelectorAll(s).length, sel);
const click = sel => page(s => { const el = document.querySelector(s); if (!el) throw new Error('nothing to press: ' + s); el.click(); }, sel);
const go = hash => page(h => { location.hash = h; }, hash);
/* A choice made in a list, or a time set: the field tells the page when it is done (change). */
const choose = (sel, value) => page((s, v) => { const el = document.querySelector(s); if (!el) throw new Error('no field: ' + s); el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }, sel, value);
const fill = (sel, value) => page((s, v) => { const el = document.querySelector(s); if (!el) throw new Error('no field: ' + s); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, sel, value);
async function waitFor(sel, wanted = null, ms = 30e3) {
  for (const until = Date.now() + ms; ;) {
    const got = await text(sel);
    if (got != null && (wanted == null || wanted.test(got))) return got;
    if (Date.now() > until) throw new Error(`waited for ${sel}${wanted ? ' to say ' + wanted : ''}; it says: ${got}`);
    await sleep(400);
  }
}
/* Before a picture of an opened event: a passing message is taken away, and the event's box is brought
   up under the app's top bar, so that the picture shows the event and not what is above it. */
const bringUp = () => page(() => {
  for (const x of document.querySelectorAll('.toast.on')) x.classList.remove('on');
  const ev = document.querySelector('details.ev[open]'), top = document.querySelector('.top');
  if (ev) window.scrollBy(0, (ev.closest('.box') || ev).getBoundingClientRect().top - (top ? top.getBoundingClientRect().bottom : 0) - 44);
});
const native = (plugin, method, options = {}) => page((p, m, o) => window.Capacitor.nativePromise(p, m, o), plugin, method, options);
/* What is in front on the phone, as Android tells it. */
const front = () => sh('dumpsys window | grep mCurrentFocus');
const eventually = async (ok, ms = 30e3) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(500)) if (ok()) return true; return false; };
/* Each waits for the phone to have done it: on a slow machine a key pressed now may be acted on later,
   after the next thing was asked for. */
const start = async () => {
  adb('shell', 'am', 'start', '-W', '-n', `${PKG}/.MainActivity`);
  await eventually(() => front().includes(PKG));
  await inspect();
};
const stop = async () => {
  adb('shell', 'input', 'keyevent', 'KEYCODE_HOME');     // to the back first: the app writes what it keeps
  await eventually(() => !front().includes(PKG));
  await sleep(1000);
  adb('shell', 'am', 'force-stop', PKG);
  await sleep(800);
};

/* ---------- made-up accounts and events, some days from now (Japan time) ---------- */
const day = n => new Date(Date.now() + 9 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
const item = (h, id, found, words) => ({
  found: { until: '', open: '', start: '', turn: '', auto: false, venue: '', pref: '', price: '', kind: 'ライブ', ...found },
  src: { h, post: `https://x.com/${h}/status/${id}`, at: new Date().toISOString(), text: '（試験用の、架空の投稿です）\n' + words, ticket: '', link: '', pics: [] },
});
const D1 = day(2), D2 = day(5);
/* The name the reader gives a favourite in the test: emoji of one part and of several. */
const NAME = '🌟ほしぞら👩‍🎤';
const backup = {
  format: 'eventbook-backup', version: 1, exportedAt: new Date().toISOString(), app: 'smoke',
  accounts: [{ h: 'sample_idol', name: 'ほしぞらパレット', added: day(0) }, { h: 'sample_actor', name: '森野さんぷる', added: day(0) }],
  edits: {}, settings: {}, calendar: { sent: {}, later: {} },
  cache: {
    sample_idol: { v: 6, at: Date.now(), tried: Date.now(), name: 'ほしぞらパレット', state: '', list: [item('sample_idol', '1001', { date: D1, open: '17:30', start: '18:00', title: 'サンプルフェス 冬の陣', venue: '新宿BLAZE', pref: '東京都', price: '前売 ¥3,000', kind: 'フェス' }, '『サンプルフェス 冬の陣』\n📍新宿BLAZE\nOPEN 17:30 / START 18:00')] },
    sample_actor: { v: 6, at: Date.now(), tried: Date.now(), name: '森野さんぷる', state: '', list: [item('sample_actor', '2001', { date: D2, until: day(9), title: 'さんぷるの森', venue: 'サンプル劇場', pref: '東京都', kind: '舞台' }, '舞台「さんぷるの森」\n会場：サンプル劇場（東京都）')] },
  },
};

/* ---------- the test ---------- */
console.log('device:', sh('getprop ro.product.model'), '· Android', sh('getprop ro.build.version.release'), '· API', sh('getprop ro.build.version.sdk'));
for (const k of ['window_animation_scale', 'transition_animation_scale', 'animator_duration_scale']) sh(`settings put global ${k} 0`);
sh('cmd connectivity airplane-mode disable');
try { adb('uninstall', PKG); } catch (e) { /* it was not there */ }
console.log(adb('install', '-g', apk));
sh('logcat -c');

try {
  await step('a first start: the app is up in Android\'s web view, from its own files', async () => {
    await start();
    const about = await page(() => ({ platform: window.Capacitor.getPlatform(), native: window.Capacitor.isNativePlatform(), at: location.href, agent: navigator.userAgent, online: navigator.onLine }));
    console.log('\n  ', about);
    assert.deepEqual([about.platform, about.native, about.at.replace(/#.*$/, '')], ['android', true, 'https://localhost/']);
    assert.equal(await waitFor('.welcome h1'), 'イベント予定帳');
    assert.equal(await page(() => getComputedStyle(document.querySelector('.tabs')).display), 'none');
    await shot('01-welcome');

  });

  await step('the room the phone keeps for its bars is known to the page: nothing of the app is under them', async () => {
    await click('#agree');
    await waitFor('.hero h1');
    const room = await page(() => {
      const css = getComputedStyle(document.documentElement), r = sel => document.querySelector(sel).getBoundingClientRect();
      return { top: css.getPropertyValue('--safe-area-inset-top'), bottom: css.getPropertyValue('--safe-area-inset-bottom'), bar: r('.top .wrap').top, tabs: Math.round(window.innerHeight - r('.tabs .wrap').bottom), width: innerWidth, height: innerHeight, dpr: devicePixelRatio };
    });
    console.log('\n  ', room);
    assert.match(room.top, /^\d+px$/);                         // Capacitor has told the page
    assert.ok(room.bar >= parseInt(room.top, 10) && room.tabs >= parseInt(room.bottom, 10), 'the app is under a bar');
    await shot('02-home-empty');
  });

  await step('the agreement is in the phone\'s own storage (SharedPreferences)', async () => {
    assert.match((await native('Preferences', 'get', { key: 'eventbook.agreed' })).value, /^"\d{4}-\d{2}-\d{2}"$/);
    assert.match(sh(`run-as ${PKG} cat shared_prefs/CapacitorStorage.xml`), /eventbook\.agreed/);
  });

  await step('flight mode: the app says it is offline', async () => {
    sh('cmd connectivity airplane-mode enable');
    await waitFor('#status', /オフライン/, 40e3);
    /* Android may tell the page a moment before the plugin hears of it: in the end both say so. */
    for (const until = Date.now() + 20e3; (await native('Network', 'getStatus')).connected;) { if (Date.now() > until) throw new Error('flight mode is on, and Android still says it is connected'); await sleep(500); }
  });

  await step('a backup is read in (offline): the favourites and their events are there', async () => {
    await go('#/settings');
    await waitFor('#backup-file');
    await page(json => {
      const input = document.getElementById('backup-file'), files = new DataTransfer();
      files.items.add(new File([json], 'eventbook-backup.json', { type: 'application/json' }));
      input.files = files.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, JSON.stringify(backup));
    await waitFor('dialog.ask-box');
    await click('dialog.ask-box button[value="yes"]');
    await go('#/favs');
    await waitFor('.idol .name', /ほしぞらパレット/);
    assert.equal(await count('.idol'), 2);
    /* A favourite's name is rewritten, emoji and all: it is the name shown, and it goes into the
       phone's own storage (seen again below, after the app was stopped). */
    await click('.idol.fav .rename');
    await waitFor('dialog.name-box input');
    await fill('dialog.name-box input', NAME);
    await click('dialog.name-box .save');
    assert.equal(await waitFor('.idol.fav .name', /ほしぞら👩/), NAME);
    /* A favourite's photo. The phone's own chooser cannot be driven from here, so a picture made in the
       page (red on the left, blue on the right) is handed to the box as the chooser hands one over. It
       stands in the round frame it is fitted in; a finger on the screen (a real one, as far as an
       emulator has one) moves it; what the frame holds is made small in the app, is the round picture,
       and goes into the phone's own storage (seen again below, after the app was stopped). */
    await click('.idol.fav .rename');
    assert.equal(await waitFor('dialog.name-box .photo .pick'), '写真を選ぶ');
    await page(async () => {
      const c = document.createElement('canvas'); c.width = 300; c.height = 200;
      const g = c.getContext('2d'); g.fillStyle = '#e00000'; g.fillRect(0, 0, 150, 200); g.fillStyle = '#0000e0'; g.fillRect(150, 0, 150, 200);
      const blob = await new Promise(done => c.toBlob(done, 'image/png'));
      const handed = new DataTransfer(); handed.items.add(new File([blob], 'photo.png', { type: 'image/png' }));
      const field = document.querySelector('dialog.name-box input[type="file"]');
      field.files = handed.files;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const STAGE = 'dialog.name-box .photo .fit:not([hidden]) .stage';
    for (const until = Date.now() + 20e3; await count(STAGE) !== 1;) { if (Date.now() > until) throw new Error('the photo was not put into the frame'); await sleep(300); }
    /* What the frame holds a little right of its middle: blue at first (the photo's middle is in the frame's). */
    const rightOfMiddle = () => page(sel => { const [r, , b] = document.querySelector(sel).getContext('2d').getImageData(250, 200, 1, 1).data; return r > 150 && b < 100 ? 'red' : b > 150 && r < 100 ? 'blue' : r + ',' + b; }, STAGE);
    assert.equal(await rightOfMiddle(), 'blue');
    /* A finger put on the frame and moved to the right: the photo follows it (the red half comes over),
       and the page behind does not move. */
    /* (A finger reaches the app only while the app is in front. On a slow emulator Android now and then
       puts a box of its own over it, saying that its launcher does not answer: that box is closed and
       the app brought back before the finger is put down, and the finger is put down again when the
       photo did not move. In the end the photo must have followed it.) */
    for (let tries = 1; ; tries++) {
      if (!front().includes(PKG)) {
        sh('am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS');
        sh(`am start -n ${PKG}/.MainActivity`);
        await eventually(() => front().includes(PKG), 20e3);
        await sleep(1000);
      }
      const at = await page(sel => { const el = document.querySelector(sel); el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: (r.left + r.width / 2) * devicePixelRatio, y: (r.top + r.height / 2) * devicePixelRatio, by: 70 * devicePixelRatio }; }, STAGE);
      sh(`input swipe ${Math.round(at.x - at.by / 2)} ${Math.round(at.y)} ${Math.round(at.x + at.by / 2)} ${Math.round(at.y)} 500`);
      let moved = false;
      for (const until = Date.now() + 6e3; !(moved = await rightOfMiddle() === 'red') && Date.now() < until;) await sleep(300);
      if (moved) break;
      if (tries >= 4) throw new Error(`the photo did not follow the finger: ${await rightOfMiddle()} (in front: ${front().replace(/\s+/g, ' ')})`);
      console.log(`\n   (the finger did not reach the app, try ${tries}; in front: ${front().replace(/\s+/g, ' ')})`);
    }
    await shot('03-photo-fitted');
    await click('dialog.name-box .save');
    for (const until = Date.now() + 20e3; await count('.idol.fav .av.photo') !== 1;) { if (Date.now() > until) throw new Error('the photo is not the round picture'); await sleep(300); }
    assert.match(await page(() => document.querySelector('.idol.fav .av.photo').getAttribute('style')), /^background-image:url\("data:image\/jpeg;base64,[A-Za-z0-9+/=]+"\)$/);
    assert.equal(await text('.idol.fav .name'), NAME);
    await shot('03-favourites');
    await go('#/calendar?d=' + D1);
    assert.equal(await waitFor('#main details.ev h3'), 'サンプルフェス 冬の陣');
    /* The event in its box: the link to its post on X beside its day; no picture of a post anywhere. */
    assert.equal(await page(() => document.querySelector('#main .box .dayhead .xlink').getAttribute('href')), 'https://x.com/sample_idol/status/1001');
    assert.equal(await text('#main details.ev .place'), '新宿BLAZE・東京');
    /* The chosen day at a glance, above its event: how many, where (no prefecture), whose. */
    assert.deepEqual([await text('#main .daysum .count'), await text('#main .daysum .places'), await text('#main .daysum .names')], ['1件', '新宿BLAZE', NAME]);
    assert.equal(await count('img'), 0);
    await shot('03-calendar');
    /* The month is turned by a finger flicked sideways over the calendar (the owner asked for it,
       2026-12-02; a real finger, as on the photo above, put down again when it did not reach the app):
       to the left for a month after, to the right for a month before. The day chosen, and its event
       under the calendar, stay as they were. */
    const shown = () => page(() => document.querySelector('.cal-day:not(.out)').dataset.day.slice(0, 7));
    const flick = async (to, turned) => {
      for (let tries = 1; ; tries++) {
        if (!front().includes(PKG)) {
          sh('am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS');
          sh(`am start -n ${PKG}/.MainActivity`);
          await eventually(() => front().includes(PKG), 20e3);
          await sleep(1000);
        }
        const at = await page(() => { const el = document.querySelector('.cal'); el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: (r.left + r.width / 2) * devicePixelRatio, y: (r.top + r.height / 2) * devicePixelRatio, by: r.width * 0.6 * devicePixelRatio }; });
        sh(`input swipe ${Math.round(at.x - to * at.by / 2)} ${Math.round(at.y)} ${Math.round(at.x + to * at.by / 2)} ${Math.round(at.y)} 250`);
        let now = '';
        for (const until = Date.now() + 6e3; !turned(now = await shown()) && Date.now() < until;) await sleep(300);
        if (turned(now)) return now;
        if (tries >= 4) throw new Error(`the month was not turned by the finger: ${now} (in front: ${front().replace(/\s+/g, ' ')})`);
        console.log(`\n   (the finger did not reach the app, try ${tries}; in front: ${front().replace(/\s+/g, ' ')})`);
      }
    };
    const month = await shown();
    const after = await flick(-1, now => now > month);
    await shot('03-calendar-flicked');
    await flick(1, now => now < after);
    assert.equal(await text('#main details.ev h3'), 'サンプルフェス 冬の陣');
  });

  await step('an event is corrected by hand, with a note: its memo follows the correction', async () => {
    await click('#main details.ev summary');
    /* Opened: the memo (the post's words), Google Calendar and the editing, and nothing else. */
    assert.match(await text('details.ev[open] .memo .text'), /『サンプルフェス 冬の陣』[\s\S]*START 18:00/);
    assert.deepEqual(await page(() => [...document.querySelectorAll('details.ev[open] .body > *')].map(x => x.className)), ['memo', 'edit']);
    await click('#main details.ev .edit .open');
    await fill('.edit input[name="title"]', '直した題名');
    await fill('.edit input[name="start"]', '18:30');
    await fill('.edit textarea[name="memo"]', 'B列 12番\n' + await page(() => document.querySelector('.edit textarea[name="memo"]').value));
    await bringUp();
    await shot('04-edit-form');
    await click('.edit .save');
    assert.equal(await waitFor('details.ev[open] .tags .hand'), '編集済み');
    assert.equal(await text('details.ev[open] h3'), '直した題名');
    assert.match(await text('details.ev[open] .memo .text'), /^B列 12番\n[\s\S]*『直した題名』[\s\S]*START 18:30/);
    await bringUp();
    await shot('04-edited');
  });

  await step("an event of the reader's own is added on the calendar, with a favourite chosen as whose it is", async () => {
    await go('#/calendar?d=' + D1);
    await waitFor('.adder .add-own');
    await click('.adder .add-own');
    await waitFor('.ownbox input[name="title"]');
    await fill('.ownbox input[name="title"]', 'じぶんの予定');
    await fill('.ownbox input[name="start"]', '21:00');
    /* Whose it is, can be typed too: the field for a name stands under the choice until a favourite is chosen. */
    assert.equal(await page(() => document.querySelector('.ownbox input[name="who"]').hidden), false);
    await choose('.ownbox select[name="account"]', 'sample_idol');
    assert.equal(await page(() => document.querySelector('.ownbox input[name="who"]').hidden), true);
    await bringUp();
    await shot('04-own-form');
    await click('.ownbox .save');
    assert.equal(await waitFor('details.ev[open] .tags .own'), '自分で追加');
    assert.deepEqual([await text('#main .daysum .count'), await count('#main details.ev')], ['2件', 2]);
  });

  await step('the app is stopped and started again, still in flight mode: everything is there', async () => {
    await stop();
    const kept = sh(`run-as ${PKG} sh -c 'ls files/eventbook files/eventbook/cache'`);
    console.log('\n   files/eventbook:', kept.replace(/\s+/g, ' '));
    assert.match(kept, /sample_idol\.json/);
    assert.match(kept, /sample_actor\.json/);
    assert.match(sh(`run-as ${PKG} cat shared_prefs/CapacitorStorage.xml`), /eventbook\.accounts[\s\S]*sample_idol/);
    assert.match(sh(`run-as ${PKG} cat shared_prefs/CapacitorStorage.xml`), /eventbook\.own/);
    /* The favourite's photo is a file in the app's own folder, not in the preferences. */
    assert.match(kept, /pics\.json/);
    assert.match(sh(`run-as ${PKG} cat files/eventbook/pics.json`), /^\{"sample_idol":"data:image\/jpeg;base64,/);
    assert.doesNotMatch(sh(`run-as ${PKG} cat shared_prefs/CapacitorStorage.xml`), /data:image/);
    await start();
    await waitFor('.hero h1', /今日のイベント/);                  // not the first screen: the agreement was kept
    await waitFor('#status', /オフライン/, 40e3);
    /* The favourite's photo came back out of the phone's storage. */
    await go('#/favs');
    await waitFor('.idol.fav .name', /ほしぞら👩/);
    assert.equal(await count('.idol.fav .av.photo'), 1);
    await go('#/calendar?d=' + D1);
    assert.equal(await waitFor('#main details.ev h3'), '直した題名');
    /* The reader's own event came back out of the phone's storage. Deleted here, it is gone. */
    assert.equal(await count('#main details.ev'), 2);
    await page(() => { [...document.querySelectorAll('#main details.ev')].find(d => d.querySelector('.tags .own')).querySelector('summary').click(); });
    assert.equal(await waitFor('details.ev[open] h3'), 'じぶんの予定');
    assert.equal(await text('details.ev[open] .who span:not(.av)'), NAME);
    /* It is put away as any event is, with no question, by a slide of its box (the browser's test
       slides) or, as here, the Delete key on its row. No button on the event deletes it: in the
       settings' list of events put away it is deleted for good, and is gone from the phone. */
    assert.equal(await text('details.ev[open] .edit .hide'), '非表示');
    await page(() => { document.querySelector('details.ev[open] summary').dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true })); });
    for (const until = Date.now() + 15e3; await count('#main details.ev') !== 1;) { if (Date.now() > until) throw new Error('the event was not put away'); await sleep(300); }
    await go('#/edits');
    assert.equal(await waitFor('.idol.hidden .name'), 'じぶんの予定');
    await click('.idol.hidden .drop');
    await waitFor('dialog.ask-box');
    await click('dialog.ask-box button[value="yes"]');
    for (const until = Date.now() + 15e3; await count('.idol.hidden') !== 0;) { if (Date.now() > until) throw new Error('the event was not deleted'); await sleep(300); }
    await go('#/calendar?d=' + D1);
    await waitFor('#main details.ev');
    assert.equal(await count('#main details.ev'), 1);
    assert.equal(await count('#main details.ev .tags .hand'), 1);
    assert.equal(await text('#main .daysum .names'), NAME);                 // the name the reader gave, emoji whole, out of the phone's storage
    await click('#main details.ev summary');
    assert.match(await text('details.ev[open] .memo .text'), /^B列 12番\n[\s\S]*『直した題名』[\s\S]*START 18:30/);
    assert.equal(await text('details.ev[open] .memo .label .hand'), '編集済み');
    await bringUp();
    await shot('05-after-restart-offline');
    /* Put away, and shown again from the settings: what was corrected is still there. */
    await click('details.ev[open] .edit .hide');                 // "hide" stands beside "edit", not among the fields (the owner, 2026-12-01)
    await waitFor('dialog.ask-box');
    await click('dialog.ask-box button[value="yes"]');
    await waitFor('#main .empty');
    await go('#/edits');
    assert.equal(await waitFor('.idol.hidden .name'), '直した題名');
    await shot('05-hidden');
    await click('.idol.hidden button');
    assert.equal(await waitFor('.idol.fixed .name'), '直した題名');
    assert.equal(await count('.idol.hidden'), 0);
  });

  await step('English: the words; the calendar is the reader\'s choice (Monday and Japan until chosen, no "auto")', async () => {
    await go('#/settings');
    await waitFor('#set-lang');
    await click('#set-lang button[data-value="en"]');
    assert.equal(await waitFor('.hero h1', /Settings/), 'Settings');
    assert.equal(await text('.tabs a[data-tab="calendar"] span'), 'Calendar');
    await go('#/calendar?d=' + D1);
    assert.equal(await waitFor('.cal-head .cal-wd'), 'Mon');                 // the language does not choose the calendar (the owner, 2026-12-01)
    assert.equal(await waitFor('#main .dayhead .xlink'), 'See the post on X ↗');
    assert.equal(await text('#main details.ev .place'), '新宿BLAZE・Tokyo');
    /* The reader chooses the United States' calendar in the settings: there is no "auto" there. */
    await go('#/settings');
    await waitFor('#set-cal');
    assert.equal(await count('#set-cal button[data-value="auto"]'), 0);
    await click('#set-cal button[data-value="sun"]');
    await click('#set-cal button[data-value="us"]');
    await go('#/calendar?d=' + D1);
    assert.equal(await waitFor('.cal-head .cal-wd', /Sun/), 'Sun');
    await shot('06-calendar-english');
    await go('#/settings');
    await waitFor('#set-cal');
    await click('#set-cal button[data-value="mon"]');
    await click('#set-cal button[data-value="jp"]');
    await click('#set-lang button[data-value="ja"]');
    await waitFor('.hero h1', /設定/);
    await go('#/calendar');
    assert.equal(await waitFor('.cal-head .cal-wd', /月/), '月');
  });

  await step('reminders are handed to Android (local notifications), for the day and the time chosen', async () => {
    await go('#/settings');
    await waitFor('#set-remind input[name="eve"]');
    console.log('\n   permission:', await native('LocalNotifications', 'checkPermissions'));
    await click('#set-remind input[name="eve"]');
    await waitFor('#set-remind .note', /件の通知を予約/, 30e3);
    /* The app is still in front: Android's settings were not opened (they would be, for an exact alarm). */
    assert.ok(front().includes(PKG), 'the app is not in front: ' + front());
    const pending = async () => (await native('LocalNotifications', 'getPending')).notifications;
    const times = list => list.map(n => new Date(n.schedule && n.schedule.at).getTime()).sort((a, b) => a - b);
    const japan = (d, time) => Date.parse(`${d}T${time}:00+09:00`);
    const said = list => list.map(n => `${n.title} | ${n.body} | ${n.schedule && n.schedule.at}`);
    let waiting = await pending();
    console.log('\n  ', said(waiting));
    /* As the app starts with: the evening before, at 20:00 in Japan. The two events (a run is reminded of
       on its first day). */
    assert.deepEqual(times(waiting), [japan(day(1), '20:00'), japan(day(4), '20:00')]);
    assert.ok(waiting.some(n => /^明日：直した題名/.test(n.title)));
    /* Another day and time are chosen: Android is asked again, for those. */
    await choose('#set-remind select[name="eveDays"]', '0');
    await choose('#set-remind input[name="eveAt"]', '07:30');
    const wanted = JSON.stringify([japan(D1, '07:30'), japan(D2, '07:30')]);
    for (const until = Date.now() + 20e3; ;) {
      waiting = await pending();
      if (JSON.stringify(times(waiting)) === wanted) break;
      if (Date.now() > until) throw new Error('the reminders were not moved: ' + said(waiting).join(' / '));
      await sleep(500);
    }
    console.log('  ', said(waiting));
    assert.ok(waiting.some(n => /^今日：直した題名/.test(n.title)));
    await page(() => document.getElementById('set-remind').scrollIntoView({ block: 'center' }));
    await shot('06-reminders');
    await click('#set-remind input[name="eve"]');                 // turned off again: Android is told
    for (const until = Date.now() + 20e3; (await pending()).length;) { if (Date.now() > until) throw new Error('the reminders were not taken back'); await sleep(500); }
  });

  await step('the engine that reads pictures runs in the web view (WebAssembly, a worker, the data inside the app)', async () => {
    const read = await page(async () => {
      const at = p => new URL(p, document.baseURI).href;
      const T = (await import(at('vendor/tesseract/tesseract.esm.min.js'))).default;
      /* As src/app/core.mjs starts it (ENGINE): every part from inside the app, the data unpacked. */
      const worker = await T.createWorker('jpn', 1, { workerPath: at('vendor/tesseract/worker.min.js'), corePath: at('vendor/tesseract/core'), langPath: at('vendor/tesseract/lang'), gzip: false, workerBlobURL: false, cacheMethod: 'none' });
      const c = Object.assign(document.createElement('canvas'), { width: 900, height: 280 }), x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = '#000'; x.font = 'bold 56px sans-serif';
      x.fillText('12/5(土) 新宿BLAZE', 30, 100);
      x.fillText('OPEN 17:30 START 18:00', 30, 210);
      const { data } = await worker.recognize(c);
      await worker.terminate();
      return data.text;
    });
    console.log('\n   read:', JSON.stringify(read));
    assert.match(read.replace(/\s+/g, ''), /17:30/);
    assert.match(read.replace(/\s+/g, ''), /18:00/);
  });

  await step('a calendar file is made on the phone and reaches Android\'s share sheet', async () => {
    await go('#/settings');
    await waitFor('#ics-all');
    await click('#ics-all');
    await eventually(() => /Chooser|Resolver/.test(front()), 20e3);
    const focus = front();
    console.log('\n   in front:', focus.replace(/\s+/g, ' '));
    const name = (/events-\d{4}-\d{2}-\d{2}\.ics/.exec(sh(`run-as ${PKG} ls cache/share`)) || [''])[0];
    assert.ok(name, 'no calendar file was written for the share sheet');
    const made = sh(`run-as ${PKG} cat cache/share/${name}`).replace(/\r?\n /g, '');
    /* Both events, the corrected one with its memo first in the description. */
    assert.match(made, /BEGIN:VCALENDAR[\s\S]*SUMMARY:直した題名[\s\S]*DESCRIPTION:B列 12番\\n[\s\S]*SUMMARY:さんぷるの森[\s\S]*END:VCALENDAR/);
    assert.match(focus, /Chooser|Resolver/);
    await shot('07-share-sheet');
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
    await eventually(() => front().includes(PKG), 20e3);
    await sleep(500);
  });

  await step('Android\'s back button goes to the screen before', async () => {
    await go('#/favs');
    await waitFor('.idol');
    await go('#/settings');
    await waitFor('#set-lang');
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
    await waitFor('.idol .name', null, 15e3);
    assert.match(await page(() => location.hash), /^#\/favs/);
    /* On the first screen the app steps aside; it is as it was when it comes back. */
    await go('#/');
    await waitFor('.hero h1', /今日のイベント/);
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
    assert.ok(await eventually(() => front() && !front().includes(PKG), 20e3), 'the app did not step aside: ' + front());
    await start();
    await waitFor('.hero h1', /今日のイベント/);
  });

  await step('everything is erased from the phone on request', async () => {
    await go('#/settings');
    await waitFor('#wipe');
    await click('#wipe');
    await waitFor('dialog.ask-box');
    await click('dialog.ask-box button[value="yes"]');
    await sleep(3000);
    await inspect();
    await waitFor('.welcome h1');
    assert.doesNotMatch(sh(`run-as ${PKG} cat shared_prefs/CapacitorStorage.xml`), /eventbook\./);
    assert.doesNotMatch(sh(`run-as ${PKG} sh -c 'ls files/eventbook 2>&1'`), /\.json/);
  });

  assert.deepEqual(trouble, []);
  if (said.length) console.log('written to the console as errors (shown, not counted):\n  ' + [...new Set(said)].join('\n  '));
  console.log('all ok');
} catch (e) {
  try { await shot('99-failed'); } catch (x) { /* the phone is gone */ }
  console.error('\nFAILED\n', e);
  console.error('\nin front: ' + front());
  console.error('\nerrors in the app:\n' + trouble.join('\n') + '\nwritten to its console:\n' + [...new Set(said)].join('\n'));
  console.error('\nAndroid\'s log (errors):\n' + sh('logcat -d -t 400 *:E').split('\n').filter(l => /eventbook|Capacitor|chromium|AndroidRuntime|WebView/i.test(l)).slice(-60).join('\n'));
  process.exitCode = 1;
} finally {
  sh('cmd connectivity airplane-mode disable');
  if (cdp) cdp.close();
}
