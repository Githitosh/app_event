// tools/store-listing.cjs: the pictures Google Play asks for, made here from the app itself.
//
//   node scripts/build.mjs && node tools/store-listing.cjs      (needs Playwright with its Chromium)
//
//   store/google-play/graphics/icon-512.png                  the app's icon, 512 × 512
//   store/google-play/graphics/feature-graphic-ja.jpg, -en   the wide picture at the top of the listing, 1024 × 500
//   store/google-play/graphics/phone-ja/*.jpg, phone-en/     the phone's screens, 1200 × 2400 (two to eight are asked for)
//
// The screens are the app's own (www/, as built), opened at a phone's width. The accounts and events in
// them are made up: the two readers of X are stood in for here, so nobody is asked and no real account's
// post is in a picture (a real one would be somebody else's words in the owner's listing). The wide
// picture names no other company: a listing's pictures are not the place for somebody else's name. The clock
// stands at noon of 1 December 2026 in Japan. The text files beside them (ja-JP/, en-US/) are written
// by hand. The pictures are kept in the repository: run this again when the screens change.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { svg, BLUE } = require('./make-assets.cjs');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'store', 'google-play', 'graphics');
const NOW = '2026-12-01T03:00:00Z';
const NAMES = { sample_singer: 'あおいろ音楽室', sample_idol: 'ほしぞらパレット', sample_actor: '森野さんぷる', sample_owarai: 'さんぷる寄席', sample_writer: '本田さんぷる' };
const POSTS = {
  sample_singer: [
    '【LIVE】本日！\n12/1(火) あおいろ音楽室 LIVE TOUR 2026 "blue"\n会場：渋谷サンプルホール\nOPEN 17:00 / START 18:00\n当日券あります',
    '12/12(土) あおいろ音楽室 LIVE TOUR 2026 "blue" 名古屋公演\n会場：名古屋サンプルホール\nOPEN 17:00 / START 18:00',
  ],
  sample_idol: [
    '【出演情報】\n12/1(火)『サンプルアイドルまつり』\n📍新宿サンプルホール\nOPEN 11:30 / START 12:00\n出番 13:10〜\n前売 ¥2,500',
    '【出演情報】\n12/5(土)『週末サンプルフェス』\n📍横浜サンプルアリーナ\nOPEN 10:30 / START 11:00\n出番 12:25〜',
    '12月23日(水) ワンマンライブ「ほしぞらの夜」\n会場：渋谷サンプルホール\n開場 18:30 / 開演 19:00',
  ],
  sample_actor: [
    '舞台「さんぷるの森」\n12/10(木)〜12/20(日)\n会場：サンプル劇場（東京都）\nチケット発売中',
    '12/6(日) 映画『さんぷるの夏』公開記念舞台挨拶\n会場：サンプルシネマズ天神\n開演 13:00',
  ],
  sample_owarai: ['12/1(火) サンプル寄席 冬の陣\n会場：なんばサンプル花月\n開場 18:30 / 開演 19:00'],
  sample_writer: ['12/2(水) 新刊発売記念トークショー＆サイン会\n会場：サンプル書店 新宿本店\n開演 19:00'],
};
const WORDS = {
  ja: { title: 'イベント予定帳', line: ['推しの告知を読み取って、', '端末の中の予定帳に。'], own: ['友だちとライブ', '東京ドーム', '19時に入口で待ち合わせ'], label: '🌟ほしぞら✨' },
  en: { title: 'Event Book', line: ['The events your favorites announce,', 'in a date book on your device.'], own: ['Concert with friends', '東京ドーム', 'Meet at the gate at 7 pm'], label: '🌟Hoshizora✨' },
};

(async () => {
  const { serve } = await import('../scripts/serve.mjs');
  const server = await serve(0);
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  fs.mkdirSync(out, { recursive: true });

  /* ---------- the icon and the wide picture ---------- */
  const draw = await browser.newPage();
  const png = async (markup, w, h) => Buffer.from(await draw.evaluate(async ({ markup, w, h }) => {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    return c.toDataURL('image/png').split(',')[1];
  }, { markup, w, h }), 'base64');
  fs.writeFileSync(path.join(out, 'icon-512.png'), await png(svg({ w: 512, h: 512, size: 512 }), 512, 512));
  console.log('icon-512.png 512×512');
  const mark = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg({ w: 256, h: 256, size: 256, rx: 14 }));
  for (const lang of ['ja', 'en']) {
    const W = WORDS[lang];
    await draw.setViewportSize({ width: 1024, height: 500 });
    await draw.setContent(`<!doctype html><html lang="${lang}"><body style="margin:0;width:1024px;height:500px;display:flex;align-items:center;gap:44px;padding:0 72px;box-sizing:border-box;
      background:linear-gradient(120deg,#FFFFFF 0%,#E8F5FF 55%,${BLUE} 130%);color:#1F2328;font-family:-apple-system,'Segoe UI','Hiragino Sans','Noto Sans JP','Noto Sans CJK JP',sans-serif">
      <img src="${mark}" width="216" height="216" style="border-radius:48px;box-shadow:0 10px 30px rgba(31,130,208,.25)" alt="">
      <div><div style="font-size:${lang === 'ja' ? 76 : 84}px;font-weight:700;line-height:1.15;letter-spacing:.01em">${W.title}</div>
      <div style="font-size:${lang === 'ja' ? 33 : 30}px;line-height:1.5;margin-top:18px;color:#3B4651">${W.line.join('<br>')}</div></div></body></html>`);
    await draw.screenshot({ path: path.join(out, `feature-graphic-${lang}.jpg`), type: 'jpeg', quality: 92 });
    console.log(`feature-graphic-${lang}.jpg 1024×500`);
  }
  await draw.close();

  await browser.close();

  /* ---------- the phone's screens ----------
     A browser of its own for each language, started in that language: the fields for a day and a time
     are drawn by the browser, in its own language and order (2026/12/26 and 18:30 in Japanese). */
  for (const lang of ['ja', 'en']) {
    const W = WORDS[lang], dir = path.join(out, 'phone-' + lang);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const locale = lang === 'ja' ? 'ja-JP' : 'en-US';
    const browser = await chromium.launch({ args: ['--lang=' + locale], env: { ...process.env, LANGUAGE: locale.replace('-', '_'), LANG: locale.replace('-', '_') + '.UTF-8' } });
    const context = await browser.newContext({ viewport: { width: 400, height: 800 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale, timezoneId: 'Asia/Tokyo' });
    await context.route(u => !u.host.startsWith('127.0.0.1'), route => {
      const url = new URL(route.request().url()), m = /^\/2\/profile\/([^/]+)\/statuses$/.exec(url.pathname);
      if (url.host !== 'api.fxtwitter.com' || !m || !POSTS[m[1]]) return route.fulfill({ status: 404, json: { code: 404, message: 'not found' }, headers: { 'access-control-allow-origin': '*' } });
      const results = url.searchParams.get('cursor') ? [] : POSTS[m[1]].map((text, i) => ({ id: String(9000 + Object.keys(POSTS).indexOf(m[1]) * 10 + i), author: { screen_name: m[1], name: NAMES[m[1]] }, created_timestamp: Date.parse('2026-11-29T03:00:00Z') / 1000 + i * 60, text }));
      return route.fulfill({ json: { code: 200, results, cursor: { bottom: 'older' } }, headers: { 'access-control-allow-origin': '*' } });
    });
    const page = await context.newPage();
    page.on('pageerror', e => { console.error('error in the page: ' + e.message); process.exitCode = 1; });
    await page.clock.install({ time: new Date(NOW) });
    let n = 0;
    const go = async hash => { await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(200); };
    const shot = async name => {
      await page.evaluate(() => { for (const x of document.querySelectorAll('.toast.on')) x.classList.remove('on'); });
      await page.waitForTimeout(450);
      const file = `${String(++n).padStart(2, '0')}-${name}.jpg`;
      await page.screenshot({ path: path.join(dir, file), type: 'jpeg', quality: 90 });
      console.log(`phone-${lang}/${file} 1200×2400`);
    };
    const under = async sel => page.evaluate(s => { const el = document.querySelector(s), top = document.querySelector('.top'); if (el) window.scrollBy(0, el.getBoundingClientRect().top - top.getBoundingClientRect().bottom - 10); }, sel);

    await page.goto(base);
    await page.waitForSelector('#agree');
    if (lang === 'en') await page.click('.welcome-lang button[data-value="en"]');
    await page.click('#agree');
    await page.waitForSelector('.hero h1');
    await go('#/add?q=' + encodeURIComponent(Object.keys(POSTS).map(h => '@' + h).join(' ')));
    await page.click('.result .card button.btn');
    await page.waitForSelector('.result .msg.good');
    /* The accounts are read two at a time, half a second apart: the clock is let run until all are. */
    for (let i = 0; i < 40 && await page.evaluate(n => [...new Set([...document.querySelectorAll('details.ev')].map(d => d.dataset.id))].length < 1 || !window.__allRead, 0); i++) {
      await page.clock.runFor(1000);
      await go('#/favs');
      if (await page.locator('.idol.fav .handle').evaluateAll(l => l.length === 5 && l.every(x => /\d{1,2}:\d{2}/.test(x.textContent)))) await page.evaluate(() => { window.__allRead = true; });
      if (await page.evaluate(() => window.__allRead)) break;
    }

    /* 1. today */
    await go('#/');
    await page.waitForSelector('details.ev');
    await shot('today');
    /* 2. an event opened: its memo, Google Calendar, the editing */
    await page.click('#main details.ev summary');
    await under('#main .box');
    await shot('event');
    /* 3. the calendar, a day chosen */
    await go('#/calendar?d=2026-12-05');
    await page.waitForSelector('.daysum');
    await shot('calendar');
    /* 4. an event of one's own, written in */
    await page.click('.adder .add-own');
    await page.fill('.ownbox input[name="title"]', W.own[0]);
    await page.fill('.ownbox input[name="date"]', '2026-12-26');
    await page.fill('.ownbox input[name="start"]', '18:30');
    await page.fill('.ownbox input[name="venue"]', W.own[1]);
    await page.selectOption('.ownbox select[name="account"]', 'sample_idol');
    await page.fill('.ownbox textarea[name="memo"]', W.own[2]);
    await page.evaluate(() => document.activeElement.blur());
    await under('.ownbox');
    await shot('add-your-own');
    await page.click('.ownbox .save');
    await page.waitForSelector('details.ev[open] .tags .own');
    /* 5. the favourites, one with a name of the reader's own */
    await go('#/favs');
    await page.click('.idol.fav:nth-child(2) .rename');
    await page.fill('dialog.name-box input', W.label);
    await page.click('dialog.name-box .save');
    await page.waitForFunction(() => !document.querySelector('dialog.name-box'));
    await shot('favorites');
    /* 6. the search */
    await go('#/search');
    await page.waitForSelector('details.ev');
    await shot('search');
    /* 7. an event corrected by hand */
    await go('#/calendar?d=2026-12-05');
    await page.click('#main details.ev summary');
    await page.click('.edit .open');
    await page.evaluate(() => document.activeElement.blur());
    await under('#main .box');
    await shot('correct-by-hand');
    /* 8. the settings: the language, the calendar, reminders on a chosen day and time. (A browser has no
       reminders, and says so under them: the picture ends above that line.) */
    await go('#/settings');
    /* The settings' parts are closed until they are pressed: the three the picture is about are opened. */
    await page.evaluate(() => { for (const id of ['set-lang', 'set-cal', 'set-remind']) { const d = document.getElementById(id); if (d) d.open = true; } });
    await page.evaluate(() => { const note = document.querySelector('#set-remind .note'); if (note) note.textContent = ''; window.scrollTo(0, 0); });
    await shot('settings');
    await context.close();
    await browser.close();
  }
  server.close();
})().catch(e => { console.error(e); process.exit(1); });
