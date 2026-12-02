/* The owner's rules (AGENTS.md), held by a test: the app asks only the two readers and X's picture host,
   loads nothing from another site, keeps nothing in the web view's own storage, and ships no .mjs file
   (an iPhone's web view would not run it). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';

const at = p => new URL('../' + p, import.meta.url);
const files = async dir => Promise.all((await readdir(at(dir))).filter(f => /\.(mjs|html)$/.test(f)).map(async f => [dir + f, await readFile(at(dir + f), 'utf8')]));
const READERS = ['api.fxtwitter.com', 'api.vxtwitter.com'], PICTURES = 'pbs.twimg.com';

test('the page may ask its own files, the two readers and the picture host, and nobody else', async () => {
  const html = await readFile(at('src/index.html'), 'utf8');
  const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  const part = name => (csp.split(';').map(s => s.trim()).find(s => s.startsWith(name + ' ')) || '').split(' ').slice(1);
  const own = ["'self'", 'capacitor://localhost'];
  assert.deepEqual(part('default-src'), own);
  assert.deepEqual(part('connect-src').sort(), [...own, ...READERS.map(h => 'https://' + h), 'https://' + PICTURES].sort());
  /* The picture host may be fetched from, to read a picture's letters; no picture of X's is shown. */
  assert.deepEqual(part('img-src').sort(), [...own, 'data:'].sort());
  assert.deepEqual(part('script-src').sort(), [...own, "'unsafe-inline'", "'wasm-unsafe-eval'"].sort());
  assert.deepEqual(part('worker-src'), own);
  assert.deepEqual([part('base-uri'), part('form-action')], [["'none'"], ["'none'"]]);
  /* No script, style, font or picture from another site in the page itself. */
  assert.deepEqual([...html.matchAll(/<(?:script|link|img|iframe)[^>]+(?:src|href)="([^"]+)"/g)].map(m => m[1]).filter(u => /^(?:[a-z]+:)?\/\//i.test(u)), []);
  assert.equal(/@import|url\(\s*['"]?https?:/i.test(html), false);
});

test('the only addresses that are asked are in lib/readers.mjs; the picture host is asked for pictures of posts and for favourites\' own pictures on X', async () => {
  const all = [...await files('src/lib/'), ...await files('src/app/')];
  for (const [name, code] of all) {
    const fetched = /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource/.test(code);
    if (name === 'src/lib/readers.mjs') { for (const h of READERS) assert.ok(code.includes('https://' + h), h); continue; }
    /* core.mjs fetches two things, both from X's picture host and nowhere else: a post's picture, to
       read its letters, and a favourite's own picture on X, to keep a small copy of it as the
       favourite's round picture (the owner asked for it, 2026-12-02; before, an account's picture was
       never fetched). Each address comes from readers.mjs, which lets nothing else through: picture()
       for a post's, portrait() for an account's. */
    if (name === 'src/app/core.mjs') {
      assert.equal((code.match(/\bfetch\(/g) || []).length, 2);
      assert.match(code, /letters\(picture\(p\.url, 'medium'\), waysFor\(job\.post\), enoughFor\(job\.post\)\)/);
      assert.match(code, /const from = portrait\(url\);\n  if \(DEMO \|\| !S\.agreed \|\| !from \|\| !has\(hdl\) \|\| isOwn\(hdl\)\) return;/);
      assert.match(code, /faceJobs\.push\(\{ h: hdl, from \}\)/);
      /* (the one place that fetches an account's picture lets nothing through but an address portrait() made;
         the reader who asks for the picture at once, with 「Xから取得」, asks through the same place) */
      assert.match(code, /if \(portrait\(from\) !== from\) return '';\n    let pic = '';\n    try \{\n      const res = await fetch\(from, \{ mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' \}\)/);
      assert.match(code, /const k = key\(hdl\), from = portrait\(\(S\.cache\[k\] \|\| \{\}\)\.face\);\n  if \(DEMO \|\| !S\.agreed \|\| !from \|\| !has\(hdl\) \|\| isOwn\(hdl\)\) return;/);
      continue;
    }
    assert.equal(fetched, false, name + ' asks the network');
    for (const h of READERS) assert.equal(code.includes('https://' + h), false, name + ' names a reader');
  }
  const hosts = new Set(all.flatMap(([, code]) => [...code.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)].map(m => m[1].toLowerCase())));
  /* Addresses that are only written or opened as links (the post on X, Google's page for a new event,
     the contact page), or stand in the sample and in the standards' names. */
  const known = [...READERS, PICTURES, 'x.com', 'calendar.google.com', 'github.com', 'example.com', 'www.w3.org', 'eventbook.githitosh.github.io'];
  for (const h of hosts) assert.ok(known.includes(h), 'an address nobody decided on: ' + h);
  /* No picture element is put on a screen at all, and nothing is shown from another site's address. An
     account's round picture is drawn from its name, or is a photo the reader chose on the device (the
     owner asked for it, 2026-12-01), or, for a favourite of X, a small copy of the account's own picture
     on X, made and kept on the device (the owner asked for it, 2026-12-02). A photo is opened in dom.mjs photoOpen, the one place where a picture is
     opened (and never put on the page as a picture: it is drawn into the frame it is fitted in, and
     made small), and is shown as the round's own ground in views.mjs, the one place where a picture is
     named: nothing but a data: address made here can stand there (photoOf). */
  for (const [name, code] of all) {
    assert.equal(/h\('img'|<img\b|createElement\('img'\)/.test(code), false, name + ' shows a picture');
    assert.equal((code.match(/new Image\(/g) || []).length, name === 'src/app/dom.mjs' ? 1 : 0, name + ' opens a picture');
    assert.equal((code.match(/url\(/g) || []).length, name === 'src/app/views.mjs' ? 1 : 0, name + ' names a picture');
  }
  const code = Object.fromEntries(all);
  assert.match(code['src/app/views.mjs'], /const pic = photoOf\(photo\);\n  if \(pic\) return h\('span', \{ class: cls \+ ' photo', style: `background-image:url\("\$\{pic\}"\)`/);
  assert.match(code['src/lib/own.mjs'], /export const photoOf = v => \(typeof v === 'string' && v\.length <= PHOTO_MOST && \/\^data:image\\\/jpeg;base64,\[A-Za-z0-9\+\/\]\+=\{0,2\}\$\/\.test\(v\) \? v : ''\);/);
});

test('nothing is kept in the web view\'s own storage, and nothing of Google\'s is loaded', async () => {
  for (const [name, code] of [...await files('src/lib/'), ...await files('src/app/')]) {
    const said = code.replace(/\/\*[\s\S]*?\*\//g, '');   // what the code does, not what its notes say
    assert.equal(/\b(?:localStorage|sessionStorage|indexedDB|document\.cookie)\b/.test(said), false, name);
    assert.equal(/googleapis|gapi\.|accounts\.google|gstatic/.test(said), false, name);
  }
});

test('reminders are asked for around their time: no exact alarm, so Android\'s settings are never opened for one', async () => {
  assert.match(await readFile(at('src/app/native.mjs'), 'utf8'), /isExactNotification: false,/);
  assert.match(await readFile(at('android/app/src/main/AndroidManifest.xml'), 'utf8'), /android\.permission\.SCHEDULE_EXACT_ALARM" tools:node="remove"/);
});

test('what is built for the phone has no .mjs file in it, and no .gz (Android would unpack and rename it)', async () => {
  const build = await readFile(at('scripts/build.mjs'), 'utf8');
  assert.match(build, /outfile: at\('www', 'app\.js'\)/);
  assert.match(build, /filter: from => !from\.endsWith\('\.gz'\)/);
  assert.match(build, /'jpn\.traineddata'\), gunzipSync\(/);
  assert.match(await readFile(at('src/app/core.mjs'), 'utf8'), /langPath: at\('vendor\/tesseract\/lang'\), gzip: false,/);
  assert.match(await readFile(at('src/index.html'), 'utf8'), /<script type="module" src="app\.js"><\/script>/);
  const vendor = await readdir(at('src/vendor/'), { recursive: true });
  assert.deepEqual(vendor.filter(f => /\.mjs$/.test(f)), []);
});

test('the page looks the same in an older web view: no colour is left for the browser to mix', async () => {
  /* The app runs in Android web views from version 100 (capacitor.config.json); color-mix() came with
     111. A frame or a ground whose colour such a web view cannot work out is not drawn at all. */
  const html = await readFile(at('src/index.html'), 'utf8');
  const css = /<style>([\s\S]*?)<\/style>/.exec(html)[1].replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal(/color-mix\s*\(/.test(css), false);
  /* The colours let through in part are written out, for the light page and for the dark one. */
  for (const name of ['--edge', '--ring', '--link-edge', '--ok-bg', '--ok-edge', '--warn-bg', '--warn-edge', '--bar', '--bar-foot']) {
    assert.equal(css.split(name + ':').length - 1, 2, name);
    assert.ok(css.includes('var(' + name + ')'), name);
  }
});

test("an account's own picture on X is asked of X's picture host only, and of nobody when it has none", async () => {
  const { portrait, picture } = await import('../src/lib/readers.mjs');
  assert.equal(portrait('https://pbs.twimg.com/profile_images/1321163587679784960/0ZxKlEKB_normal.jpg'), 'https://pbs.twimg.com/profile_images/1321163587679784960/0ZxKlEKB_200x200.jpg');
  for (const u of ['https://abs.twimg.com/sticky/default_profile_images/default_profile_200x200.png', 'https://example.com/profile_images/1/a_normal.jpg', 'http://pbs.twimg.com/profile_images/1/a_normal.jpg',
    'https://pbs.twimg.com.example.com/profile_images/1/a_normal.jpg', 'https://pbs.twimg.com/profile_images/1/a_normal.jpg?x=https://example.com', 'https://pbs.twimg.com/profile_images/../media/a.jpg',
    'https://pbs.twimg.com/media/Gabc123xyz.jpg', 'data:image/jpeg;base64,AAAA', '', null]) assert.equal(portrait(u), '', String(u));
  /* (and a post's picture is still told apart from it) */
  assert.equal(picture('https://pbs.twimg.com/profile_images/1/a_normal.jpg'), '');
});
