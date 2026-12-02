/* run.cjs: the app as a reader uses it, in a browser the width of a phone.

     npm run test:e2e        (builds www/ first; needs Playwright with its Chromium)

   The two readers of X and the picture host are stood in for here (the posts below are made up), so the
   test asks nobody; the clock is set to noon of 1 December 2026 in Japan. What this shows is the web
   side of the app: the screens (an event in its box, its memo, the link to its post beside its day), the
   two languages and calendars, corrections kept across a restart and taken back, starting and working
   with no connection, the calendar file and the backup. The phone's own parts
   (its storage, its share sheet, its notifications) are stood in for by the browser's and are to be
   seen on a phone (README). */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium, devices } = require('playwright');

const NOW = '2026-12-01T03:00:00Z';
const NAMES = { sample_idol: 'ほしぞらパレット', sample_actor: '森野さんぷる', sample_face: 'かおのあるひと' };
const POSTS = {
  sample_idol: [
    { id: '1001', at: '2026-11-29T03:00:00Z', text: '【出演情報】\n12/5(土)『サンプルフェス 冬の陣』\n📍新宿BLAZE\nOPEN 17:30 / START 18:00\n出番 19:20〜\n前売 ¥3,000\nチケット→ https://t.livepocket.jp/e/sample' },
    { id: '1002', at: '2026-11-28T03:00:00Z', text: '12月23日(水) ワンマンライブ「ほしぞらの夜」\n会場：渋谷WWW\n開場 18:30 / 開演 19:00' },
    { id: '1003', at: '2026-11-27T03:00:00Z', text: '今日はレッスンでした！たのしかった〜' },
  ],
  sample_actor: [
    { id: '2001', at: '2026-11-29T05:00:00Z', text: '舞台「さんぷるの森」\n12/10(木)〜12/20(日)\n会場：サンプル劇場（東京都）\nチケット発売中' },
    { id: '2002', at: '2026-11-29T06:00:00Z', text: '【出演情報】\n12/5(土)『サンプルフェス 冬の陣』\n📍新宿BLAZE\nOPEN 17:30 / START 18:00\n出番 20:00〜' },
  ],
  sample_face: [
    { id: '3001', at: '2026-11-29T07:00:00Z', text: '12/9(水) トークイベント「かおの話」\n会場：サンプル書店\nSTART 19:00' },
  ],
};
/* An account's own picture on X, as the reader tells its address (one account has one; the others'
   answers tell none, and X's picture host answers it with a picture made for the test). */
const FACES = { sample_face: 'https://pbs.twimg.com/profile_images/1234567890/abcDEF12_200x200.jpg' };
/* An account's own words about itself on X, as the reader tells them with its posts (the test writes them in). */
const ABOUT = {};
/* The posts of others an account passed on (reposts), as FxTwitter tells them: among the account's posts,
   with their own author (name and profile) and who passed them on. */
const REPOSTS = {};
const OUTSIDE = ['api.fxtwitter.com', 'api.vxtwitter.com', 'pbs.twimg.com'];

(async () => {
  const { serve } = await import('../../scripts/serve.mjs');
  const server = await serve(0);
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const context = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, acceptDownloads: true });
  const net = { off: false, asked: [], face: null }, trouble = [];
  const cors = { 'access-control-allow-origin': '*' };
  await context.route(u => OUTSIDE.includes(u.host) || u.host === 'calendar.google.com', route => {
    const url = new URL(route.request().url());
    if (url.host === 'calendar.google.com') return route.fulfill({ contentType: 'text/html', body: '<title>calendar</title>' });
    net.asked.push(url.host + url.pathname);
    if (net.off) return route.abort('internetdisconnected');
    if (url.host === 'pbs.twimg.com' && net.face && Object.values(FACES).includes(url.origin + url.pathname)) return route.fulfill({ contentType: 'image/png', body: net.face, headers: cors });
    const m = /^\/2\/profile\/([^/]+)\/statuses$/.exec(url.pathname);
    if (url.host === 'api.fxtwitter.com' && m && POSTS[m[1]]) {
      const h = m[1];
      const results = url.searchParams.get('cursor') ? [] : POSTS[h].map(p => ({ id: p.id, author: { screen_name: h, name: NAMES[h], ...(FACES[h] ? { avatar_url: FACES[h] } : {}), ...(ABOUT[h] != null ? { description: ABOUT[h] } : {}) }, created_timestamp: Date.parse(p.at) / 1000, text: p.text,
        /* (its own earlier post that it quotes, whole, as FxTwitter tells it) */
        ...(p.quote ? { quote: (q => ({ id: q.id, text: q.text, created_timestamp: Date.parse(q.at) / 1000, author: { screen_name: h, name: NAMES[h] } }))(POSTS[h].find(x => x.id === p.quote)) } : {}) }));
      if (!url.searchParams.get('cursor')) for (const p of REPOSTS[h] || []) results.push({ id: p.id, author: { screen_name: p.who, name: p.name, description: p.about }, reposted_by: { screen_name: h, name: NAMES[h] }, created_timestamp: Date.parse('2026-11-30T03:00:00Z') / 1000, text: p.text });
      return route.fulfill({ json: { code: 200, results, cursor: { bottom: 'older' } }, headers: cors });
    }
    return route.fulfill({ status: 404, json: { code: 404, message: 'not found' }, headers: cors });
  });
  /* The connection as the test says it is: the app asks the browser (navigator.onLine and its events). */
  await context.addInitScript(() => {
    window.__off = sessionStorage.getItem('__off') === '1';
    Object.defineProperty(Navigator.prototype, 'onLine', { configurable: true, get: () => !window.__off });
  });
  const watch = page => {
    page.on('pageerror', e => trouble.push('error: ' + e.message));
    /* Not trouble: a read that is refused while the test has the connection off, and the picture engine's
       own remarks about settings its data does not have. */
    page.on('console', m => { if (m.type() === 'error' && !/internetdisconnected|ERR_INTERNET_DISCONNECTED|404|^Warning: Parameter not found/i.test(m.text())) trouble.push('console: ' + m.text()); });
  };
  let page = await context.newPage();
  watch(page);
  await page.clock.install({ time: new Date(NOW) });
  const connection = async on => {
    net.off = !on;
    await page.evaluate(v => { sessionStorage.setItem('__off', v ? '0' : '1'); window.__off = !v; window.dispatchEvent(new Event(v ? 'online' : 'offline')); }, on);
  };
  const text = sel => page.locator(sel).first().innerText();
  /* The settings' parts are closed until they are pressed (the owner, 2026-12-01). One step below
     presses them as a reader would; everywhere else the journey opens them all when it goes there. */
  const unfold = () => page.evaluate(() => { for (const d of document.querySelectorAll('details.fold:not([open])')) d.open = true; });
  const go = async hash => { await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(150); if (/^#\/settings/.test(hash)) await unfold(); };
  /* The words of the last passing message, if there was one. Nothing is said when something worked (the
     owner, 2026-12-01: the message stood over the foot of the screen, and the next press had to wait). */
  const lastSaid = () => page.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
  const step = async (name, run) => { process.stdout.write('· ' + name + ' … '); await run(); console.log('ok'); };
  const fileOf = async download => fs.readFileSync(await download.path(), 'utf8');
  /* SHOTS=<folder>: pictures of the screens along the way (for the eye, and for a store's listing). */
  /* The clock stands still here, so a message that would be gone after a moment is taken away by hand. */
  const shot = async name => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.evaluate(() => { for (const x of document.querySelectorAll('.toast.on')) x.classList.remove('on'); }); await page.waitForTimeout(450); await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); } };

  await step('first start: the first screen, in either language; nothing is read before the reader agrees', async () => {
    await page.goto(base);
    await page.waitForSelector('.welcome h1');
    assert.equal(await text('.welcome h1'), 'イベント予定帳');                               // the app's name, and no more (the owner, 2026-12-01)
    /* Where things are kept is said plainly, and no more than that (the owner's wording, 2026-12-01). */
    assert.match(await text('.welcome'), /この端末に保存されます。/);
    assert.doesNotMatch(await text('.welcome'), /サーバー|送信/);
    assert.equal(await page.locator('.tabs').isVisible(), false);
    await shot('01-welcome');
    await page.click('.welcome-lang button[data-value="en"]');
    assert.equal(await text('.welcome h1'), 'Event Book');
    assert.equal(await page.getAttribute('html', 'lang'), 'en');
    await page.click('.welcome-lang button[data-value="ja"]');
    await page.click('.welcome a[href="#/terms"]');
    assert.equal(await text('.legal h1'), '利用規約');
    assert.match(await text('.legal'), /api\.fxtwitter\.com/);
    /* The risks are named, and for every one of them, and for anything else, no responsibility is borne. */
    assert.match(await text('.legal'), /9\. 想定されるリスク[\s\S]*読み違い・読み落とし[\s\S]*外部サービスの停止・変更[\s\S]*データの消失・破損[\s\S]*どのような場合も、開発者は一切の責任を負いません。/);
    assert.match(await text('.legal'), /9\. 想定されるリスク[\s\S]*変更・修正・アップデート：[\s\S]*開発者の意図していない不具合や動作：[\s\S]*サイバー攻撃など：[\s\S]*10\. 免責事項/);
    assert.match(await text('.legal'), /10\. 免責事項[\s\S]*開発者は、本アプリに関して、いかなることに対しても、一切の責任を負いません。/);
    assert.match(await text('.legal'), /9\. 想定されるリスク[\s\S]*個人情報などの漏えい：[\s\S]*10\. 免責事項[\s\S]*個人情報その他の情報の漏えい・流出/);
    assert.match(await text('.legal'), /10\. 免責事項[\s\S]*利用者は、個人情報の漏えいを含め、本アプリに関するあらゆることについて、開発者に対して一切の責任を問わないものとし、/);
    assert.equal(await page.locator('.legal h2').count(), 16);
    assert.doesNotMatch(await text('.legal'), /サーバー|送信/);
    await page.click('.back');
    await go('#/favs');                                   // any address is the first screen until then
    assert.equal(await page.locator('.welcome').count(), 1);
    assert.deepEqual(net.asked, []);
    await page.click('#agree');
    await page.waitForSelector('.hero h1');
    assert.match(await text('.hero h1'), /今日のイベント/);
    assert.equal(await page.locator('.tabs').isVisible(), true);
  });

  await step('an account is named: its events show, read from its posts; it is kept as a favourite', async () => {
    await page.fill('.ask textarea', '@sample_idol');
    await page.click('.ask .btn');
    await page.waitForSelector('.result details.ev');
    assert.deepEqual(await page.locator('.result details.ev h3').allInnerTexts(), ['サンプルフェス 冬の陣', 'ほしぞらの夜']);
    /* Each event in its box: its day as the heading, the link to its post on X beside the day. */
    assert.deepEqual(await page.locator('.result .box .dayhead h3').allInnerTexts(), ['12月5日(土)', '12月23日(水)']);
    assert.deepEqual(await page.locator('.result .box .dayhead .xlink').evaluateAll(l => l.map(a => a.getAttribute('href'))), ['https://x.com/sample_idol/status/1001', 'https://x.com/sample_idol/status/1002']);
    assert.equal(await text('.result .dayhead .xlink'), 'Xの投稿を見る ↗');
    assert.equal(await text('.result details.ev .place'), '新宿BLAZE・東京');                   // the prefecture without 都
    /* Opened: the memo (the post's words, whole), Google Calendar and the editing, and nothing else. */
    await page.click('.result details.ev summary');
    assert.match(await text('.result details.ev[open] .memo .text'), /^【出演情報】[\s\S]*OPEN 17:30 \/ START 18:00[\s\S]*前売 ¥3,000/);
    assert.equal(await page.locator('.result details.ev[open] .memo .text a').getAttribute('href'), 'https://t.livepocket.jp/e/sample');
    assert.deepEqual(await page.locator('.result details.ev[open] .body > *').evaluateAll(l => l.map(x => x.className)), ['memo', 'edit']);
    assert.deepEqual(await page.locator('.result details.ev[open] .edit .links .btn').allInnerTexts(), ['Googleカレンダーに追加 ↗', '編集', '非表示']);
    assert.equal(await page.locator('img').count(), 0);                                          // no picture of a post is shown
    await shot('02-add-account');
    await page.click('.result .rowbtns button');
    await go('#/add?q=' + encodeURIComponent('https://x.com/sample_actor'));
    await page.waitForSelector('.result details.ev');
    await page.click('.result .rowbtns button');
    await go('#/add?q=no_such_account');
    await page.waitForSelector('.result .msg.bad');
    assert.match(await text('.result .msg.bad'), /アカウントが見つかりません/);
    await go('#/favs');
    assert.deepEqual(await page.locator('.idol .name').allInnerTexts(), ['ほしぞらパレット', '森野さんぷる']);
    assert.ok(net.asked.every(a => OUTSIDE.some(h => a.startsWith(h))));
  });

  await step("Japanese: Japan's calendar (weeks from Monday, Japan's holidays), the same event of two accounts as one", async () => {
    await go('#/calendar');
    assert.equal(await text('.cal-title'), '2026年12月');
    assert.deepEqual(await page.locator('.cal-head .cal-wd').allInnerTexts(), ['月', '火', '水', '木', '金', '土', '日']);
    assert.equal(await text('.cal-day[data-day="2026-12-05"] .c'), '1');
    assert.equal(await text('.cal-day[data-day="2026-12-15"] .c'), '1');               // a day of the play's run
    assert.equal(await page.locator('.cal-day[data-day="2026-12-25"].hol').count(), 0);
    assert.equal(await text('.cal-note'), '日本の祝日を表示しています');
    await page.click('.cal-day[data-day="2026-12-05"]');
    assert.deepEqual(await page.locator('#main details.ev h3').allInnerTexts(), ['サンプルフェス 冬の陣']);
    /* The day is said once: in the event's own bar, as large as a section's heading. No line above it. */
    assert.equal(await page.locator('#main .dayline').count(), 0);
    assert.deepEqual(await page.locator('#main .dayhead h3').allInnerTexts(), ['12月5日(土)']);
    assert.equal(await page.locator('#main .dayhead h3').evaluate(el => getComputedStyle(el).fontSize), '17px');
    await shot('03-calendar-ja');
    assert.equal(await page.locator('#main details.ev .who .av').count(), 2);
    assert.equal(await text('#main details.ev .time b'), '18:00');
    await page.click('.cal-top .next');
    assert.equal(await text('.cal-title'), '2027年1月');
    assert.equal(await text('.cal-day[data-day="2027-01-01"].hol .hn'), '元日');
    assert.equal(await text('.cal-day[data-day="2027-01-11"].hol .hn'), '成人の日');
    await page.click('.cal-day[data-day="2027-01-11"]');
    assert.match(await text('.sec:has(.dayline)'), /1月11日\(月\).*成人の日.*0件/s);       // a day with no event: its own line
    await page.click('.cal-top .today');
    assert.equal(await text('.cal-title'), '2026年12月');
    /* The month is turned by a flick sideways on the calendar too (the owner asked for it, 2026-12-02): to
       the left for the month after, to the right for the month before. The weeks move with the finger
       inside the frame and the days' names stay; a short, slow slide goes back; a slide up or down turns
       nothing; and a flick is not a press: no day is chosen at its end. */
    const weeks = () => page.locator('.cal .cal-row').evaluateAll(l => l.map(r => { const m = getComputedStyle(r).transform; return m === 'none' ? 0 : Number(m.replace(')', '').split(',')[4]); }));
    const chosen = () => page.locator('.cal-day[aria-selected="true"]').evaluateAll(l => l.map(d => d.dataset.day));
    const slide = async (bx, by, letGo = true) => {
      await page.waitForFunction(() => !document.querySelector('.cal.sliding, .cal.eased'));
      const box = await page.locator('.cal').boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + bx, y + by, { steps: 8 });
      if (letGo) await page.mouse.up();
    };
    const under = await text('.sec:has(.dayline), .daysum');
    assert.deepEqual(await chosen(), ['2026-12-01']);
    await slide(-40, 2, false);
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.cal .cal-row:not(.cal-head)')).transform.replace(/\s/g, '').endsWith(',-40,0)'));
    const moved = await weeks();
    assert.deepEqual([moved[0], [...new Set(moved.slice(1))], await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)], [0, [-40], true]);
    await page.waitForTimeout(400);                                                    // (held: this is no flick)
    await page.mouse.up();
    await page.waitForFunction(() => !document.querySelector('.cal.sliding, .cal.eased'));
    assert.deepEqual([await text('.cal-title'), await chosen(), [...new Set(await weeks())]], ['2026年12月', ['2026-12-01'], [0]]);
    await slide(-200, 3);
    assert.deepEqual([await text('.cal-title'), await chosen(), await text('.cal-day[data-day="2027-01-01"].hol .hn')], ['2027年1月', [], '元日']);
    assert.equal(await text('.sec:has(.dayline), .daysum'), under);                    // the day chosen is the day it was
    await slide(200, -3);
    assert.deepEqual([await text('.cal-title'), await chosen()], ['2026年12月', ['2026-12-01']]);
    await slide(200, 2);
    assert.equal(await text('.cal-title'), '2026年11月');
    await slide(-200, 2);
    assert.equal(await text('.cal-title'), '2026年12月');
    await slide(8, 150);
    assert.deepEqual([await text('.cal-title'), await chosen()], ['2026年12月', ['2026-12-01']]);
    /* (a mouse let go under the calendar, and moved over it afterwards with no button held, slides nothing) */
    await slide(8, 400);
    const over = await page.locator('.cal').boundingBox();
    await page.mouse.move(over.x + 40, over.y + 120);
    await page.mouse.move(over.x + 240, over.y + 124, { steps: 6 });
    assert.deepEqual([[...new Set(await weeks())], await page.locator('.cal.sliding').count(), await text('.cal-title')], [[0], 0, '2026年12月']);
    /* (a day is pressed as before, at once after a flick) */
    await page.click('.cal-day[data-day="2026-12-05"]');
    assert.deepEqual(await chosen(), ['2026-12-05']);
    await page.click('.cal-top .today');
    assert.deepEqual([await text('.cal-title'), await chosen()], ['2026年12月', ['2026-12-01']]);
  });

  await step('an event is corrected by hand: marked as edited, and its memo follows the correction', async () => {
    await go('#/calendar?d=2026-12-05');
    assert.equal(await page.locator('#main .box .dayhead .xlink').getAttribute('href'), 'https://x.com/sample_idol/status/1001');
    await page.click('#main details.ev summary');
    /* Two accounts announced it: each one's words under its name. */
    assert.match(await text('details.ev[open] .memo .text'), /ほしぞらパレット（@sample_idol）[\s\S]*サンプルフェス 冬の陣[\s\S]*森野さんぷる（@sample_actor）[\s\S]*出番 20:00〜/);
    assert.equal(await page.locator('details.ev[open] .memo .label .hand').count(), 0);
    assert.equal(await page.locator('details.ev[open] .edit .undo').count(), 0);          // nothing to take back yet
    await page.click('.edit .open');
    assert.equal(await page.locator('details.ev[open] .memo').isVisible(), false);          // while editing, the memo is in the form
    assert.equal(await page.inputValue('.edit select[name="pref"]'), '東京都');
    assert.equal(await page.locator('.edit select[name="pref"] option:checked').innerText(), '東京');
    /* The fields in words anybody uses (the owner, 2026-12-02): when it starts and when it ends, and its
       place. The time the doors open has a field because this event's post says one. */
    assert.deepEqual((await page.locator('.edit .f > span').allInnerTexts()).slice(0, 8), ['題名', '日付', '終了日（期間のとき）', '開始時刻', '終了時刻', '開場時刻', '場所', '都道府県']);
    assert.deepEqual([await page.inputValue('.edit input[name="start"]'), await page.inputValue('.edit input[name="end"]'), await page.inputValue('.edit input[name="open"]')], ['18:00', '', '17:30']);
    await page.fill('.edit input[name="title"]', '直した題名');
    await page.fill('.edit input[name="start"]', '18:30');
    await page.fill('.edit textarea[name="memo"]', 'B列 12番\n' + await page.inputValue('.edit textarea[name="memo"]'));
    await page.evaluate(() => document.activeElement.blur());
    await shot('04-edit-form');
    await page.click('.edit .save');
    await page.waitForSelector('details.ev[open] .tags .hand');
    assert.equal(await text('details.ev[open] h3'), '直した題名');
    assert.equal(await text('details.ev[open] .tags .hand'), '編集済み');
    assert.deepEqual([await text('details.ev[open] .time b'), await text('details.ev[open] .time span')], ['18:30', '開始']);   // 「開始」, not 「開演」 (the owner, 2026-12-02)
    /* What was corrected in the row is corrected in the memo's words too; what the reader wrote stays. */
    const memo = await text('details.ev[open] .memo .text');
    assert.match(memo, /^B列 12番\n[\s\S]*『直した題名』[\s\S]*OPEN 17:30 \/ START 18:30[\s\S]*『直した題名』/);
    assert.doesNotMatch(memo, /サンプルフェス 冬の陣|START 18:00/);
    assert.equal(await text('details.ev[open] .memo .label .hand'), '編集済み');
    assert.equal(await text('details.ev[open] .edit .undo'), '元に戻す');
    await page.locator('details.ev[open]').scrollIntoViewIfNeeded();
    await shot('05-edited');
  });

  await step('the app is closed and opened: everything is still there', async () => {
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.reload();
    await page.waitForSelector('.cal-day');
    await page.click('.cal-day[data-day="2026-12-05"]');
    assert.deepEqual(await page.locator('#main details.ev h3').allInnerTexts(), ['直した題名']);
    assert.equal(await page.locator('#main details.ev .tags .hand').count(), 1);
  });

  await step('started with no connection: what is kept shows, nobody is asked, corrections still work', async () => {
    await connection(false);
    net.asked.length = 0;
    await page.reload();
    await page.waitForSelector('.hero h1');
    assert.match(await text('#status'), /オフライン/);
    await shot('06-offline-home');
    await go('#/search');
    assert.equal((await page.locator('details.ev h3').allInnerTexts()).length, 3);
    await page.click('details.ev summary');
    await page.click('.edit .open');
    await page.fill('.edit input[name="venue"]', '新宿BLAZE 2F');
    await page.click('.edit .save');
    await page.waitForSelector('details.ev[open] .tags .hand');
    assert.equal(await text('details.ev[open] .place'), '新宿BLAZE 2F・東京');
    assert.match(await text('details.ev[open] .memo .text'), /📍新宿BLAZE 2F\n/);
    await go('#/add?q=sample_writer');
    assert.match(await text('.result .msg.bad'), /オフラインのため/);
    assert.deepEqual(net.asked, []);
  });

  await step('no connection: a calendar file is made on the device; "add to Google Calendar" waits on a list', async () => {
    /* The settings: each part is a box that is opened to be used, closed at first, its name on its bar.
       A part stays open when the screen is drawn again after a choice made in it. */
    await page.evaluate(() => { location.hash = '#/settings'; });
    await page.waitForSelector('details.fold');
    assert.deepEqual([await page.locator('details.fold').count(), await page.locator('details.fold[open]').count()], [5, 0]);
    assert.deepEqual(await page.locator('details.fold > summary').allInnerTexts(), ['言語（Language）', 'カレンダー', '通知（リマインダー）', 'データ', 'このアプリについて']);
    assert.equal(await page.locator('#set-cal .seg').first().isVisible(), false);
    await page.click('#set-cal > summary');
    await page.click('#set-cal .setrow:nth-of-type(1) button[data-value="sun"]');
    assert.deepEqual([await page.locator('#set-cal[open]').count(), await page.locator('details.fold[open]').count(), await page.locator('#set-cal button[data-value="sun"].on').count()], [1, 1, 1]);
    await page.click('#set-cal .setrow:nth-of-type(1) button[data-value="mon"]');
    await page.click('#set-cal > summary');
    assert.equal(await page.locator('details.fold[open]').count(), 0);
    /* The way to the events changed by hand is no part of the settings any more: it is at the foot of today's screen. */
    await page.click('#set-data > summary');
    assert.equal(await page.locator('#set-data a[href="#/edits"]').count(), 0);
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#ics-all')]);
    assert.equal(download.suggestedFilename(), 'events-2026-12-01.ics');
    const ics = (await fileOf(download)).replace(/\r\n /g, '');
    assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 3);
    /* The memo is the first thing in an event's description. */
    assert.match(ics, /BEGIN:VEVENT[\s\S]*DTSTART:20261205T093000Z[\s\S]*SUMMARY:直した題名[\s\S]*LOCATION:新宿BLAZE 2F　東京都[\s\S]*DESCRIPTION:B列 12番\\n/);
    await go('#/search');
    await page.click('details.ev summary');
    const pages = context.pages().length;
    await page.click('details.ev[open] .gcal');
    await page.waitForSelector('details.ev[open] .tags .cal.wait');
    assert.equal(context.pages().length, pages);
    assert.equal(await text('details.ev[open] .tags .cal.wait'), 'あとで追加');
    await shot('07-offline-later');
  });

  await step('the connection is back: the waiting event is handed to Google Calendar, and marked', async () => {
    await connection(true);
    await page.waitForFunction(() => !/オフライン/.test(document.getElementById('status').textContent));
    await go('#/');
    assert.match(await text('.banner'), /追加待ちの予定が 1 件/);
    await page.click('.banner');
    await shot('08-later-list');
    const [popup] = await Promise.all([context.waitForEvent('page'), page.click('.later .gcal')]);
    const link = new URL(popup.url());
    assert.equal(link.origin + link.pathname, 'https://calendar.google.com/calendar/r/eventedit');
    assert.deepEqual([link.searchParams.get('action'), link.searchParams.get('text'), link.searchParams.get('dates'), link.searchParams.get('location')], ['TEMPLATE', '直した題名', '20261205T093000Z/20261205T103000Z', '新宿BLAZE 2F　東京都']);
    assert.match(link.searchParams.get('details'), /^B列 12番\n[\s\S]*\n\nアカウント：ほしぞらパレット（出番 19:20〜）、森野さんぷる（出番 20:00〜）\n開場 17:30 ／ 開始 18:30\n/);
    await popup.close();
    await page.clock.runFor(1500);
    await page.waitForSelector('.empty');
    await go('#/calendar?d=2026-12-05');
    assert.equal(await text('#main details.ev .tags .cal'), 'カレンダーに追加済み');
    /* Corrected again after it was handed over: the app says the calendar entry does not follow. */
    await page.click('#main details.ev summary');
    await page.click('.edit .open');
    await page.fill('.edit input[name="start"]', '19:00');
    await page.click('.edit .save');
    await page.waitForSelector('details.ev[open] .tags .cal.wait');
    assert.equal(await text('details.ev[open] .tags .cal.wait'), 'カレンダー追加後に変更');
    assert.equal(await text('details.ev[open] .gcal'), 'Googleカレンダーにもう一度追加 ↗');
    assert.match(await text('details.ev[open] .memo .text'), /START 19:00/);
  });

  await step("English: the words and the clock with AM and PM; the calendar is the reader's choice (Monday and Japan until chosen, no \"auto\")", async () => {
    await go('#/settings');
    await page.click('#set-lang button[data-value="en"]');
    assert.equal(await text('.hero h1'), 'Settings');
    assert.deepEqual(await page.locator('.tabs a span').allInnerTexts(), ['Today', 'Calendar', 'Search', 'Favorites', 'Settings']);
    await go('#/calendar?d=2026-12-05');
    assert.equal(await text('.cal-title'), 'December 2026');
    /* The language does not choose the calendar (the owner, 2026-12-01): weeks from Monday, Japan's holidays. */
    assert.deepEqual(await page.locator('.cal-head .cal-wd').allInnerTexts(), ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    assert.equal(await page.locator('.cal-row:nth-child(2) .cal-day').first().getAttribute('data-day'), '2026-11-30');
    assert.equal(await page.locator('.cal-day[data-day="2026-12-25"].hol').count(), 0);
    assert.equal(await text('.cal-note'), 'Showing the public holidays of Japan');
    assert.equal(await text('#main details.ev .time b'), '7:00 PM');
    assert.equal(await text('#main details.ev .tags .hand'), 'Edited');
    assert.equal(await text('#main .dayhead h3'), 'Sat, Dec 5');
    assert.equal(await text('#main .dayhead .xlink'), 'See the post on X ↗');
    assert.equal(await text('#main details.ev .place'), '新宿BLAZE 2F・Tokyo');
    assert.equal(await text('#main details.ev .tags .cal'), 'Changed since added');
    await page.click('#main details.ev summary');
    assert.match(await text('details.ev[open] .memo .label'), /^Memo\s*Edited$/);
    assert.deepEqual(await page.locator('details.ev[open] .edit .links .btn').allInnerTexts(), ['Add to Google Calendar again ↗', 'Edit', 'Hide', 'Undo changes']);
    /* The description that goes to a calendar is in the language in use; the memo stays as written. */
    assert.match(new URL(await page.locator('details.ev[open] .gcal').getAttribute('href')).searchParams.get('details'), /^B列 12番\n[\s\S]*\n\nWith: ほしぞらパレット \(on at 19:20\), 森野さんぷる \(on at 20:00\)\nDoors 17:30 \/ Start 19:00\n/);
    /* (The event was announced by two accounts: the other one's announcement is listed under the memo, ticked, to be parted from it.) */
    assert.deepEqual([await text('details.ev[open] .edit .joins > span'), await page.locator('details.ev[open] .edit .joins .pick input:checked').count()], ['Merge into this event', 1]);
    await page.click('details.ev[open] .edit .open');
    assert.deepEqual([await page.locator('.edit .form .f > span').allInnerTexts(), await page.locator('details.ev[open] .edit .joins').count()], [['Title', 'Date', 'Last day (for a run)', 'Start time', 'End time', 'Doors', 'Place', 'Prefecture', 'Memo'], 0]);
    assert.equal(await page.locator('.edit select[name="pref"] option:checked').innerText(), 'Tokyo');
    await page.click('.edit .links .ghost:not(.hide)');
    await shot('09-calendar-en');
    await page.click('.cal-top .next');
    assert.equal(await text('.cal-day[data-day="2027-01-11"].hol .hn'), 'Coming of Age');
    assert.equal(await page.locator('.cal-day[data-day="2027-01-18"].hol').count(), 0);
    /* The settings: two choices of the week's first day and three of holidays, each in one line, and no
       "auto" among them. Monday and Japan are chosen until the reader chooses. */
    const choices = n => page.locator(`#set-cal .setrow:nth-of-type(${n}) .seg button`).evaluateAll(l => l.map(b => [b.textContent, b.classList.contains('on'), b.offsetTop]));
    const said = async n => (await choices(n)).map(([text, on]) => text + (on ? '*' : ''));
    const lines = async n => new Set((await choices(n)).map(c => c[2])).size;
    await go('#/settings');
    assert.deepEqual([await said(1), await said(2)], [['Monday*', 'Sunday'], ['Japan*', 'U.S.', 'None']]);
    assert.deepEqual([await lines(1), await lines(2)], [1, 1]);
    assert.equal(await page.locator('#set-cal button[data-value="auto"]').count(), 0);
    assert.doesNotMatch(await text('#set-cal'), /Auto/);
    /* The reader chooses the United States' calendar: weeks from Sunday, the federal holidays. */
    await page.click('#set-cal .setrow:nth-of-type(1) button[data-value="sun"]');
    await page.click('#set-cal .setrow:nth-of-type(2) button[data-value="us"]');
    assert.deepEqual([await said(1), await said(2)], [['Monday', 'Sunday*'], ['Japan', 'U.S.*', 'None']]);
    await go('#/calendar?d=2026-12-05');
    assert.deepEqual(await page.locator('.cal-head .cal-wd').allInnerTexts(), ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    assert.equal(await page.locator('.cal-row:nth-child(2) .cal-day').first().getAttribute('data-day'), '2026-11-29');
    assert.equal(await text('.cal-day[data-day="2026-12-25"].hol .hn'), 'Christmas');
    assert.equal(await text('.cal-note'), 'Showing the federal holidays of the United States');
    await page.click('.cal-top .next');
    assert.equal(await text('.cal-day[data-day="2027-01-18"].hol .hn'), 'MLK Day');
    assert.equal(await page.locator('.cal-day[data-day="2027-01-11"].hol').count(), 0);
    await page.reload();                                            // the language and the choice are kept on the device
    await page.waitForSelector('.cal-title');
    assert.equal(await page.getAttribute('html', 'lang'), 'en');
    assert.equal(await text('.tabs a.on span'), 'Calendar');
    assert.equal(await text('.cal-head .cal-wd'), 'Sun');
    /* Back to Monday and Japan, and to Japanese: the same choices in Japanese, the holidays' in one line. */
    await go('#/settings');
    await page.click('#set-cal .setrow:nth-of-type(2) button[data-value="none"]');
    await go('#/calendar');
    assert.equal(await page.locator('.cal-day.hol').count(), 0);
    assert.equal(await page.locator('.cal-note').count(), 0);
    await go('#/settings');
    await page.click('#set-cal .setrow:nth-of-type(1) button[data-value="mon"]');
    await page.click('#set-cal .setrow:nth-of-type(2) button[data-value="jp"]');
    await page.click('#set-lang button[data-value="ja"]');
    assert.equal(await text('.hero h1'), '設定');
    assert.deepEqual([await said(1), await said(2)], [['月曜*', '日曜'], ['日本*', 'アメリカ', '表示しない']]);
    assert.deepEqual([await lines(1), await lines(2)], [1, 1]);
    assert.equal(await text('#set-cal p'), '週の始まりと、カレンダーに表示する祝日を選べます。');
    await shot('09b-settings-calendar');
  });

  await step('saving a correction with nothing changed keeps nothing; every screen opens in both languages', async () => {
    await go('#/search?q=' + encodeURIComponent('ほしぞらの夜'));
    await page.click('details.ev summary');
    await page.click('.edit .open');
    await page.click('.edit .save');
    assert.equal(await page.locator('details.ev .hand').count(), 0);
    assert.equal(await page.locator('.edit .undo').count(), 0);                  // no "undo": there is nothing to undo
    /* The memo rewritten alone is a matter of the memo alone: the row is not marked as corrected, and
       taking it back brings the post's words back. */
    await page.click('.edit .open');
    await page.fill('.edit textarea[name="memo"]', '友だちと行く');
    await page.click('.edit .save');
    await page.waitForSelector('details.ev[open] .memo .label .hand');
    assert.equal(await text('details.ev[open] .memo .text'), '友だちと行く');
    assert.equal(await page.locator('details.ev .tags .hand').count(), 0);
    assert.equal(await text('details.ev[open] h3'), 'ほしぞらの夜');
    await page.click('.edit .undo');
    await page.waitForFunction(() => !document.querySelector('details.ev .hand'));
    assert.match(await text('details.ev[open] .memo .text'), /^12月23日\(水\) ワンマンライブ「ほしぞらの夜」\n会場：渋谷WWW/);
    for (const lang of ['en', 'ja']) {
      await go('#/settings');
      await page.click(`#set-lang button[data-value="${lang}"]`);
      for (const [hash, sel] of [['#/', '.hero h1'], ['#/weekend', '.hero h1'], ['#/calendar', '.cal-title'], ['#/search?area=' + encodeURIComponent('東京都'), '.hero h1'], ['#/favs', '.hero h1'],
        ['#/account/sample_idol', '.profile h1'], ['#/add', '.hero h1'], ['#/settings', '.hero h1'], ['#/edits', '.hero h1'], ['#/later', '.hero h1'], ['#/how', '.legal h1'], ['#/terms', '.legal h1'], ['#/privacy', '.legal h1'], ['#/licenses', '.legal h1']]) {
        await go(hash);
        assert.ok((await text(sel)).trim().length > 0, hash);
        assert.equal(/\b[a-z]+\.[a-z.]+\b/.test(await text('.hero h1, .legal h1, .cal-title, .profile h1')), false, hash);   // no word left as its key
      }
      assert.equal(await page.locator('.tabs a.on').count(), 1);
    }
    await go('#/account/sample_idol');
    assert.deepEqual([await text('.profile h1'), await page.locator('details.ev').count()], ['ほしぞらパレット', 2]);
    /* Today's screen: a day with no event has its line; a day with one is said by the event's bar. */
    await go('#/');
    /* The button that shows an account's events: a grey frame, as the field beside it has, and bold
       letters (the owner, 2026-12-01). */
    assert.deepEqual(await page.locator('.ask .btn').evaluate(b => { const c = getComputedStyle(b), f = getComputedStyle(document.querySelector('.ask textarea')); return [c.borderTopStyle, c.borderTopWidth, c.borderTopColor === f.borderTopColor, c.borderTopColor, c.fontWeight]; }),
      ['solid', '1px', true, 'rgb(209, 217, 224)', '700']);
    /* The numbers and the favourites come last on it, under the events and not above them; after them
       only the way to the events changed by hand (the owner, 2026-12-01). */
    assert.deepEqual(await page.evaluate(() => { const m = document.getElementById('main'); return [m.lastElementChild.className, m.lastElementChild.previousElementSibling.className]; }), ['tidy', 'homefoot']);
    assert.deepEqual(await page.evaluate(() => { const m = document.getElementById('main'), foot = m.querySelector('.homefoot'); return [foot.className, !!foot.querySelector('.stats'), foot.querySelectorAll('.chips .chip').length, m.querySelectorAll('.hero .stats, .hero .chips').length, !!(m.querySelector('.days').compareDocumentPosition(foot) & Node.DOCUMENT_POSITION_FOLLOWING)]; }), ['homefoot', true, 2, 0, true]);
    assert.deepEqual(await page.locator('.hero > *').evaluateAll(l => l.map(x => x.className.split(' ')[0])), ['date', '', 'ask']);
    assert.match(await text('#main .sec:has(.dayline)'), /12月1日\(火\).*今日.*0件/s);
    /* The heading is the chosen day's (the owner, 2026-12-01): its date, what it is called and how many.
       Today's, tomorrow's and the day after's events by their names, any later day's "イベント予定":
       "today" is never said over another day. */
    const heading = async () => [await text('.hero .date'), (await text('.hero h1')).replace(/\s+/g, '')];
    assert.deepEqual(await heading(), ['2026年12月1日(火)', '今日のイベント0件']);
    await page.click('.days .day[data-day="2026-12-05"]');
    assert.equal(await page.locator('#main .dayline').count(), 0);
    assert.deepEqual(await page.locator('#main .dayhead h3').allInnerTexts(), ['12月5日(土)']);
    assert.deepEqual(await heading(), ['2026年12月5日(土)', 'イベント予定1件']);
    await page.click('.days .day[data-day="2026-12-02"]');
    assert.deepEqual(await heading(), ['2026年12月2日(水)', '明日のイベント0件']);
    await page.click('.days .day[data-day="2026-12-03"]');
    assert.deepEqual(await heading(), ['2026年12月3日(木)', '明後日のイベント0件']);
    await page.click('.days .day[data-day="2026-12-04"]');
    assert.deepEqual(await heading(), ['2026年12月4日(金)', 'イベント予定0件']);
    await page.click('.days .day[data-day="2026-12-01"]');
    assert.equal(await page.locator('#main .dayline').count(), 1);
    assert.deepEqual(await heading(), ['2026年12月1日(火)', '今日のイベント0件']);
    /* The tab "today" goes back to today (the owner, 2026-12-01): pressed on today's screen with another
       day chosen, and coming from another screen. */
    const chosen = () => page.locator('.days .day.on').getAttribute('data-day');
    await page.click('.days .day[data-day="2026-12-05"]');
    assert.deepEqual([await chosen(), (await heading())[1]], ['2026-12-05', 'イベント予定1件']);
    await page.click('.tabs a[data-tab="home"]');
    assert.deepEqual([await chosen(), ...(await heading())], ['2026-12-01', '2026年12月1日(火)', '今日のイベント0件']);
    await page.click('.days .day[data-day="2026-12-05"]');
    await go('#/favs');
    await page.click('.tabs a[data-tab="home"]');
    await page.waitForSelector('.days .day.on');
    assert.deepEqual([await chosen(), ...(await heading())], ['2026-12-01', '2026年12月1日(火)', '今日のイベント0件']);
    await go('#/weekend');
    assert.match(await text('.hero .date'), /12月5日\(土\) ・ 12月6日\(日\)/);
    assert.equal(await page.locator('details.ev').count(), 1);
  });

  await step("today's screen: the chosen day at a glance follows a correction; a favourite's events are put out of sight and brought back", async () => {
    await go('#/');
    await page.click('.days .day[data-day="2026-12-05"]');
    /* Under the strip of days: how many events, where (the place by its name, no prefecture), whose. */
    const glance = async () => [await text('.daysum .count'), await text('.daysum .places'), await text('.daysum .names')];
    assert.deepEqual(await glance(), ['1件', '新宿BLAZE 2F', 'ほしぞらパレット・森野さんぷる']);
    /* A place corrected by hand is corrected there too, at once. */
    await page.click('#main details.ev summary');
    await page.click('.edit .open');
    await page.fill('.edit input[name="venue"]', '東京ドーム');
    await page.click('.edit .save');
    await page.waitForFunction(() => document.querySelector('.daysum .places').textContent === '東京ドーム');
    assert.deepEqual(await glance(), ['1件', '東京ドーム', 'ほしぞらパレット・森野さんぷる']);
    await page.evaluate(() => document.querySelector('.days').scrollIntoView());
    await shot('10-day-at-a-glance');
    await page.click('.edit .open');
    await page.fill('.edit input[name="venue"]', '新宿BLAZE 2F');
    await page.click('.edit .save');
    await page.waitForFunction(() => document.querySelector('.daysum .places').textContent === '新宿BLAZE 2F');
    /* Every favourite is at the bottom, each with a button that puts its events out of sight. */
    const chips = () => page.locator('.homefoot .chip.fav').evaluateAll(l => l.map(x => x.innerText.replace(/\s+/g, ' ').trim()));
    assert.deepEqual(await chips(), ['ほしぞらパレット 2 ミュート', '森野さんぷる 2 ミュート']);
    await page.click('.homefoot .chip.fav:has-text("森野さんぷる") button');
    await page.waitForSelector('.homefoot .chip.fav.off');
    /* out of sight: the name in white on grey, not struck through (the owner, 2026-12-01) */
    assert.deepEqual(await page.locator('.homefoot .chip.fav.off a').evaluate(a => { const s = getComputedStyle(a); return [s.textDecorationLine, s.color, s.backgroundColor]; }), ['none', 'rgb(255, 255, 255)', 'rgb(175, 184, 193)']);
    assert.deepEqual(await chips(), ['ほしぞらパレット 2 ミュート', '森野さんぷる 表示']);
    assert.equal(await page.locator('.homefoot .note').count(), 0);                               // no explaining line under the favourites (the owner, 2026-12-01)
    await page.evaluate(() => document.querySelector('.homefoot').scrollIntoView({ block: 'end' }));
    await shot('10-favourite-hidden');
    assert.deepEqual(await glance(), ['1件', '新宿BLAZE 2F', 'ほしぞらパレット']);            // what two announced stays, under the other's name
    await go('#/calendar');
    assert.equal(await page.locator('.cal-day[data-day="2026-12-15"] .c').count(), 0);          // the play's run is out of sight
    await go('#/favs');
    assert.deepEqual(await page.locator('.idol .name').allInnerTexts(), ['ほしぞらパレット', '森野さんぷる']);   // it is still a favourite
    assert.deepEqual(await page.locator('.hero > *').evaluateAll(l => l.map(x => x.tagName + ':' + x.textContent.replace(/\d+$/, ''))), ['H1:お気に入り', 'BUTTON:']);   // the favourites' screen has its name and no explaining line (and, at the right end of that line, the small button for the order: no word)
    assert.match(await text('.idol:has-text("森野さんぷる") .handle'), /ミュート中/);
    /* On the favourites' screen too, one press of the button beside a favourite brings its events back
       or puts them out of sight (the owner asked for it, 2026-12-01). */
    const sights = () => page.locator('.idol.fav .sight').allInnerTexts();
    const said = () => text('.idol:has-text("森野さんぷる") .handle');
    assert.deepEqual(await sights(), ['ミュート', '表示']);
    /* The word ミュート (the owner's word for it, 2026-12-01) is a light grey, about the frame's; 表示 keeps a link's colour. */
    assert.deepEqual(await page.locator('.idol.fav .sight').evaluateAll(l => l.map(b => getComputedStyle(b).color)), ['rgb(175, 184, 193)', 'rgb(43, 139, 214)']);
    assert.equal(await text('.idol.fav:has-text("森野さんぷる") .cnt'), '0件');
    await page.click('.idol.fav:has-text("森野さんぷる") .sight');
    await page.waitForFunction(() => [...document.querySelectorAll('.idol.fav .sight')].every(b => b.textContent === 'ミュート'));
    assert.doesNotMatch(await said(), /ミュート中/);
    assert.notEqual(await text('.idol.fav:has-text("森野さんぷる") .cnt'), '0件');
    await page.click('.idol.fav:has-text("森野さんぷる") .sight');
    await page.waitForFunction(() => [...document.querySelectorAll('.idol.fav .sight')].some(b => b.textContent === '表示'));
    assert.deepEqual(await sights(), ['ミュート', '表示']);
    assert.match(await said(), /ミュート中/);
    await shot('10b-favourites-button');
    /* Kept on the device; brought back with the same button. */
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.reload();
    await page.waitForSelector('.idol');
    await go('#/');
    assert.equal(await page.locator('.homefoot .chip.fav.off').count(), 1);
    await page.click('.homefoot .chip.fav.off button');
    await page.waitForFunction(() => !document.querySelector('.homefoot .chip.fav.off'));
    assert.equal(await page.locator('.homefoot .note').count(), 0);
    await go('#/calendar');
    assert.equal(await text('.cal-day[data-day="2026-12-15"] .c'), '1');
    /* An area has the same button (the owner asked for it, 2026-12-01): pressed on today's screen, it
       puts the area's events out of sight, or brings them back. Its name is no link to the search. */
    await go('#/');
    const areas = () => page.locator('.chips.areas .chip').evaluateAll(l => l.map(x => x.innerText.replace(/\s+/g, ' ').trim()));
    const counted = () => page.locator('.days .day .c.has').count();
    assert.deepEqual([await areas(), await page.locator('.chips.areas a').count(), await counted()], [['東京 3 非表示'], 0, 13]);
    await page.click('.chips.areas .chip:has-text("東京") button');
    await page.waitForSelector('.chips.areas .chip.off');
    assert.equal(new URL(page.url()).hash.replace(/^#\/?/, ''), '');                              // it went nowhere
    assert.deepEqual([await areas(), await counted()], [['東京 表示'], 0]);
    assert.deepEqual(await page.locator('.chips.areas .chip.off .name').evaluate(a => { const s = getComputedStyle(a); return [s.color, s.backgroundColor]; }), ['rgb(255, 255, 255)', 'rgb(175, 184, 193)']);
    assert.equal(await page.locator('.chips.areas + .note').count(), 0);                          // nor under the areas
    await page.evaluate(() => document.querySelector('.chips.areas').scrollIntoView({ block: 'center' }));
    await shot('10c-area-hidden');
    await go('#/calendar');
    assert.equal(await page.locator('.cal-day .c').count(), 0);                                  // out of the calendar too
    /* Kept on the device; brought back with the same button. */
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.reload();
    await page.waitForSelector('.cal-title');
    await go('#/');
    assert.deepEqual(await areas(), ['東京 表示']);
    await page.click('.chips.areas .chip.off button');
    await page.waitForFunction(() => !document.querySelector('.chips.areas .chip.off'));
    assert.deepEqual([await areas(), await counted(), await page.locator('.chips.areas + .note').count()], [['東京 3 非表示'], 13, 0]);
  });

  await step("a favourite's name is rewritten in the favourites, emoji and all, and is the name shown everywhere", async () => {
    await go('#/favs');
    await page.click('.idol.fav:has-text("ほしぞらパレット") .rename');
    await page.waitForSelector('dialog.name-box[open]');
    assert.equal(await page.inputValue('dialog.name-box input'), 'ほしぞらパレット');
    assert.match(await text('dialog.name-box'), /名前とアイコンを編集[\s\S]*絵文字も使えます[\s\S]*X の名前：ほしぞらパレット/);
    assert.equal(await text('dialog.name-box .links .fromx'), 'Xから取得');                       // an account of X can be set to what X has (below)
    await page.fill('dialog.name-box input', '  🌟ほしぞら👩‍🎤✨  ');
    await shot('10-name-box');
    await page.click('dialog.name-box .save');
    await page.waitForFunction(() => !document.querySelector('dialog.name-box'));
    const NEW = '🌟ほしぞら👩‍🎤✨';
    assert.deepEqual(await page.locator('.idol.fav .name').allInnerTexts(), [NEW, '森野さんぷる']);
    assert.equal(await text('.idol.fav .av'), '🌟');                                             // the round picture takes its first letter, whole
    assert.match(await text('.idol.fav .handle'), /^@sample_idol・/);                            // the account itself is the same
    await shot('10-favourites-renamed');
    /* Everywhere: the event's row, the day at a glance, the favourites at the bottom, the account's
       own screen, what is searched (by the new name, and still by X's), what goes to a calendar. */
    await go('#/');
    await page.click('.days .day[data-day="2026-12-05"]');
    assert.equal(await text('.daysum .names'), NEW + '・森野さんぷる');
    assert.equal(await text('#main details.ev .who span:not(.av)'), NEW + '、森野さんぷる');
    assert.match((await page.locator('.homefoot .chip.fav').allInnerTexts())[0], new RegExp('^' + NEW));
    await page.click('#main details.ev summary');
    assert.match(new URL(await page.locator('details.ev[open] .gcal').getAttribute('href')).searchParams.get('details'), new RegExp('アカウント：' + NEW + '（出番 19:20〜）、森野さんぷる'));
    await go('#/account/sample_idol');
    assert.equal(await text('.profile h1'), NEW);
    await go('#/search?q=' + encodeURIComponent('ほしぞら👩‍🎤'));
    assert.equal(await page.locator('details.ev').count(), 2);
    await go('#/search?q=' + encodeURIComponent('ほしぞらパレット'));
    assert.equal(await page.locator('details.ev').count(), 2);
    /* Kept on the device; and when the posts are read again, X's name does not take its place. */
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.reload();
    await page.waitForSelector('details.ev');
    await go('#/account/sample_idol');
    await page.click('.rowbtns button:not(.rename)');
    await page.waitForFunction(() => /更新/.test(document.querySelector('.msg').textContent));
    assert.equal(await text('.profile h1'), NEW);
    /* The account's own screen has the same box, under a button that says what it does. */
    assert.equal(await text('.rowbtns .rename'), '名前とアイコンを編集');
    await page.click('.rowbtns .rename');
    assert.equal(await page.inputValue('dialog.name-box input'), NEW);
    await page.click('dialog.name-box button[value="no"]');
    await page.waitForFunction(() => !document.querySelector('dialog.name-box'));
    assert.equal(await text('.profile h1'), NEW);
    /* X's name is had back with 「Xから取得」 (the owner asked for the button, 2026-12-02): the account is
       read again, now, and the box is set to what X has. It is kept when the box is saved, as all else
       in the box. A name left empty is X's name too. */
    await go('#/favs');
    await page.click('.idol.fav .rename');
    assert.equal(await page.inputValue('dialog.name-box input'), NEW);
    assert.deepEqual([await page.locator('dialog.name-box .reset').count(), await page.locator('dialog.name-box .links > *').allInnerTexts()], [0, ['Xから取得', '戻る', '保存']]);
    const readAgain = net.asked.length;
    await page.click('dialog.name-box .fromx');
    await page.waitForFunction(() => document.querySelector('dialog.name-box input[name="label"]').value === 'ほしぞらパレット');
    assert.deepEqual(net.asked.slice(readAgain), ['api.fxtwitter.com/2/profile/sample_idol/statuses']);
    assert.deepEqual([await page.locator('dialog.name-box .said').isVisible(), await page.getAttribute('dialog.name-box .fromx', 'aria-disabled')], [false, 'false']);
    assert.deepEqual(await page.locator('.idol.fav .name').allInnerTexts(), [NEW, '森野さんぷる']);   // not kept before the box is saved
    await page.click('dialog.name-box .save');
    await page.waitForFunction(() => !document.querySelector('dialog.name-box'));
    assert.deepEqual(await page.locator('.idol.fav .name').allInnerTexts(), ['ほしぞらパレット', '森野さんぷる']);
    await page.click('.idol.fav .rename');
    await page.fill('dialog.name-box input', '推し');
    await page.press('dialog.name-box input', 'Enter');
    await page.waitForFunction(() => !document.querySelector('dialog.name-box'));
    assert.equal(await text('.idol.fav .name'), '推し');
    await page.click('.idol.fav .rename');
    await page.fill('dialog.name-box input', '   ');
    await page.click('dialog.name-box .save');
    await page.waitForFunction(() => !document.querySelector('dialog.name-box'));
    assert.equal(await text('.idol.fav .name'), 'ほしぞらパレット');
  });

  await step("the calendar: an event of the reader's own is added, with a favourite chosen as whose it is; rewritten; deleted", async () => {
    await go('#/calendar?d=2026-12-26');
    assert.equal(await page.locator('.cal-day[data-day="2026-12-26"] .c').count(), 0);
    assert.equal(await text('.adder .add-own'), '＋ 予定を追加');
    await page.click('.adder .add-own');
    assert.equal(await text('.ownbox .dayhead h3'), '予定を追加');
    /* The bar at the top of the open box closes it again (the owner asked for it, 2026-12-02): the whole
       bar is pressed, and the button that opens the box is back. Nothing was kept. */
    const bar = await page.locator('.ownbox .dayhead').boundingBox(), press = await page.locator('.ownbox .dayhead .shut').boundingBox();
    assert.deepEqual([await page.getAttribute('.ownbox .dayhead .shut', 'aria-expanded'), Math.round(press.width) >= Math.round(bar.width) - 1, press.height >= 44, await page.locator('.ownbox .dayhead .shut .chev').count()], ['true', true, true, 1]);
    await page.fill('.ownbox input[name="title"]', '書きかけ');
    await page.click('.ownbox .dayhead .shut');
    assert.deepEqual([await page.locator('.ownbox').count(), await text('.adder .add-own'), await page.evaluate(() => document.activeElement.className), await page.locator('.cal-day[data-day="2026-12-26"] .c').count()], [0, '＋ 予定を追加', 'btn ghost add-own', 0]);
    await page.click('.adder .add-own');
    assert.equal(await page.inputValue('.ownbox input[name="title"]'), '');
    assert.equal(await page.inputValue('.ownbox input[name="date"]'), '2026-12-26');             // the day chosen on the calendar
    assert.equal(await page.locator('.ownbox .note').count(), 0);                                 // the fields, and no explaining line above them
    /* Whose it is: one of the favourites, or a name typed (the next step); nothing typed, nobody's. */
    assert.deepEqual(await page.locator('.ownbox select[name="account"] option').allInnerTexts(), ['新しく入力', 'ほしぞらパレット（@sample_idol）', '森野さんぷる（@sample_actor）']);
    /* Nothing is added without a name. */
    await page.click('.ownbox .save');
    assert.match(await text('.toast'), /題名を入れてください/);
    /* A passing message stands on grey, in the page's own ink: nothing here has a black ground (the owner, 2026-12-01). */
    assert.deepEqual(await page.locator('.toast').evaluate(b => { const s = getComputedStyle(b); return [s.backgroundColor, s.color]; }), ['rgb(216, 222, 228)', 'rgb(31, 35, 40)']);
    assert.equal(await page.locator('.ownbox').count(), 1);
    await page.fill('.ownbox input[name="title"]', '友だちとライブ');
    await page.fill('.ownbox input[name="start"]', '18:30');
    await page.fill('.ownbox input[name="venue"]', '東京ドーム');
    assert.equal(await page.inputValue('.ownbox select[name="pref"]'), '東京都');                 // the prefecture follows the place
    await page.selectOption('.ownbox select[name="account"]', 'sample_idol');
    await page.fill('.ownbox textarea[name="memo"]', '19時に入口\nB列 12番');
    await page.evaluate(() => document.querySelector('.ownbox').scrollIntoView());
    await shot('10-own-form');
    await page.click('.ownbox .save');
    await page.waitForSelector('details.ev[open] .tags .own');
    assert.equal(await page.locator('.ownbox').count(), 0);
    assert.equal(await text('.cal-day[data-day="2026-12-26"] .c'), '1');
    assert.deepEqual([await text('.daysum .count'), await text('.daysum .places'), await text('.daysum .names')], ['1件', '東京ドーム', 'ほしぞらパレット']);
    assert.deepEqual([await text('details.ev[open] .tags .own'), await text('details.ev[open] h3'), await text('details.ev[open] .time b'), await text('details.ev[open] .place'), await text('details.ev[open] .who span:not(.av)')],
      ['自分で追加', '友だちとライブ', '18:30', '東京ドーム・東京', 'ほしぞらパレット']);
    assert.equal(await text('details.ev[open] .memo .text'), '19時に入口\nB列 12番');
    assert.equal(await page.locator('#main .box .dayhead .xlink').count(), 0);                    // no post behind it
    assert.deepEqual(await page.locator('details.ev[open] .edit .links .btn').allInnerTexts(), ['Googleカレンダーに追加 ↗', '編集', '非表示']);   // put away as any event is; no button deletes it
    const link = new URL(await page.locator('details.ev[open] .gcal').getAttribute('href'));
    assert.deepEqual([link.searchParams.get('text'), link.searchParams.get('dates'), link.searchParams.get('location'), link.searchParams.get('details')],
      ['友だちとライブ', '20261226T093000Z/20261226T103000Z', '東京ドーム　東京都', '19時に入口\nB列 12番\n\nアカウント：ほしぞらパレット\n開始 18:30']);
    assert.equal(await text('details.ev[open] .time span'), '開始');
    await page.locator('details.ev[open]').scrollIntoViewIfNeeded();
    await shot('10-own-event');
    /* It is with the others everywhere: today's strip, the search (by the memo's words too), the account's own count. */
    await go('#/search?q=' + encodeURIComponent('B列 12番'));
    assert.deepEqual(await page.locator('details.ev h3').allInnerTexts(), ['直した題名', '友だちとライブ']);
    await go('#/');
    assert.equal(await text('.days .day[data-day="2026-12-26"] .c'), '1件');
    /* Kept on the device. Rewritten: the day changed, the account taken away; the screen goes to its day. */
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.reload();
    await page.waitForSelector('.hero h1');
    await go('#/calendar?d=2026-12-26');
    await page.click('#main details.ev summary');
    await page.click('.edit .open');
    assert.deepEqual([await page.inputValue('.edit input[name="title"]'), await page.inputValue('.edit select[name="account"]'), await page.inputValue('.edit textarea[name="memo"]')], ['友だちとライブ', 'sample_idol', '19時に入口\nB列 12番']);
    /* When it ends is written in too (the owner asked for a start time and an end time, 2026-12-02); the
       time the doors open is not asked for in an event of the reader's own. */
    assert.deepEqual([await page.inputValue('.edit input[name="start"]'), await page.inputValue('.edit input[name="end"]'), await page.locator('.edit input[name="open"]').count()], ['18:30', '', 0]);
    await page.fill('.edit input[name="end"]', '21:00');
    await page.fill('.edit input[name="date"]', '2026-12-27');
    await page.selectOption('.edit select[name="account"]', '');
    await page.click('.edit .save');
    await page.waitForSelector('.cal-day[data-day="2026-12-27"].on');
    /* Under its time the row says when it ends; Google Calendar gets it from the start to the end. */
    const ended = new URL(await page.locator('details.ev[open] .gcal').getAttribute('href'));
    assert.deepEqual([await text('details.ev[open] .time b'), await text('details.ev[open] .time span'), ended.searchParams.get('dates'), ended.searchParams.get('details').split('\n').pop()],
      ['18:30', '〜21:00', '20261227T093000Z/20261227T120000Z', '開始 18:30 ／ 終了 21:00']);
    assert.equal(await page.locator('.cal-day[data-day="2026-12-26"] .c').count(), 0);
    assert.equal(await text('#main .dayhead h3'), '12月27日(日)');
    assert.equal(await page.locator('details.ev[open] .who').count(), 0);
    assert.equal(await page.locator('.daysum .names').count(), 0);
    /* An event that ended before today is not written in. */
    await page.click('.adder .add-own');
    await page.fill('.ownbox input[name="title"]', 'きのうの予定');
    await page.fill('.ownbox input[name="date"]', '2026-11-30');
    await page.click('.ownbox .save');
    assert.match(await text('.toast'), /今日より前に終わる予定は追加できません/);
    await page.click('.ownbox .links .ghost');
    assert.equal(await page.locator('.ownbox').count(), 0);
    /* Put away by sliding its box sideways (the owner asked for it, 2026-12-01: quickly, and as putting
       away, not as deleting): no question is asked. A short slide comes back, and is not a press (the
       event stays open); a long one puts the event away at once, either way sideways. No button on the
       event deletes it, among the fields or beside "edit". */
    await page.click('#main details.ev[open] .edit .open');
    assert.deepEqual(await page.locator('.edit .form .links > *').allInnerTexts(), ['保存', '戻る']);
    await page.click('.edit .links .ghost');
    const slide = async (by, of = '#main .swipe') => {
      await page.locator(of + ' .box .dayhead').first().evaluate(el => el.scrollIntoView({ block: 'center' }));   // clear of the bars at the top and the foot
      /* The box is back in its place before it is slid again (it comes back in a moment, not at once). */
      await page.waitForFunction(sel => { const b = document.querySelector(sel + ' .box'); return Math.abs(b.getBoundingClientRect().left - b.parentNode.getBoundingClientRect().left) < 1; }, of);
      const r = await page.locator(of + ' .box .dayhead').first().boundingBox();
      /* From the box's far edge, so that the pointer stays on the screen the whole way. */
      const x = by < 0 ? r.x + r.width - 24 : r.x + 24, y = r.y + r.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + by, y + 3, { steps: 8 });
      await page.mouse.up();
    };
    const moved = () => page.locator('#main .swipe .box').evaluate(b => b.style.transform);
    await slide(-60);
    assert.deepEqual([await moved(), await page.locator('#main details.ev[open]').count(), await page.locator('dialog.ask-box').count()], ['', 1, 0]);
    await slide(-220);
    await page.waitForFunction(() => !document.querySelector('.cal-day[data-day="2026-12-27"] .c'));
    assert.deepEqual([await page.locator('dialog.ask-box').count(), await page.locator('#main .swipe').count()], [0, 0]);
    assert.doesNotMatch(await lastSaid(), /非表示/);                                              // put away, and nothing said about it
    /* It is among the events put away, by its name, and is brought back from there. */
    await go('#/edits');
    assert.deepEqual(await page.locator('.idol.hidden:has-text("友だちとライブ") .btn').allInnerTexts(), ['表示する', '削除']);
    assert.match(await text('.idol.hidden:has-text("友だちとライブ") .handle'), /12月27日\(日\)・自分で追加/);
    await page.click('.idol.hidden:has-text("友だちとライブ") .btn:not(.drop)');
    await go('#/calendar');
    assert.equal(await text('.cal-day[data-day="2026-12-27"] .c'), '1');
    /* Slid the other way, it is put away again; in the settings it is deleted for good, with a question first. */
    await page.click('.cal-day[data-day="2026-12-27"]');
    await slide(220);
    await page.waitForFunction(() => !document.querySelector('.cal-day[data-day="2026-12-27"] .c'));
    await shot('10d-slid-away');
    await go('#/edits');
    await page.click('.idol.hidden:has-text("友だちとライブ") .drop');
    assert.match(await text('dialog.ask-box'), /この予定を削除しますか/);
    await page.click('dialog.ask-box button[value="yes"]');
    await page.waitForFunction(() => ![...document.querySelectorAll('.idol')].some(x => x.textContent.includes('友だちとライブ')));
    await go('#/calendar');
    assert.equal(await page.locator('.cal-day[data-day="2026-12-27"] .c').count(), 0);                 // gone, not put away
    /* Today's screen has the same button, under the last of the day's events (the owner asked for it
       there, 2026-12-01): the event is written in for the day chosen in the strip, and is there at once. */
    await go('#/');
    await page.click('.days .day[data-day="2026-12-06"]');
    assert.deepEqual(await page.evaluate(() => { const m = document.getElementById('main'), a = m.querySelector('.adder'), F = Node.DOCUMENT_POSITION_FOLLOWING;
      return [m.querySelectorAll('.adder').length, a.previousElementSibling === m.querySelector('.days').nextElementSibling.nextElementSibling, !!(a.compareDocumentPosition(m.querySelector('.more')) & F), a.textContent]; }), [1, true, true, '＋ 予定を追加']);
    await page.click('#main .adder .add-own');
    assert.equal(await page.inputValue('.ownbox input[name="date"]'), '2026-12-06');
    assert.deepEqual(await page.locator('.ownbox .f > span').allInnerTexts(), ['題名', '日付', '終了日（期間のとき）', '開始時刻', '終了時刻', '場所', '都道府県', 'アカウント', 'メモ']);
    await page.fill('.ownbox input[name="title"]', '今日の画面から');
    await page.click('.ownbox .save');
    await page.waitForFunction(() => (document.querySelector('.days .day[data-day="2026-12-06"] .c') || {}).textContent === '1件');
    assert.deepEqual([await page.locator('.days .day.on').getAttribute('data-day'), await page.locator('#main details.ev h3').allInnerTexts(), await page.locator('#main .ownbox').count()], ['2026-12-06', ['今日の画面から'], 0]);
    await shot('10e-today-add');
    /* (taken away again: put away with the Delete key, then deleted for good in the list of events changed by hand) */
    await page.focus('#main details.ev summary');
    await page.keyboard.press('Delete');
    await page.waitForFunction(() => (document.querySelector('.days .day[data-day="2026-12-06"] .c') || {}).textContent === '–');
    await go('#/edits');
    await page.click('.idol.hidden:has-text("今日の画面から") .drop');
    await page.click('dialog.ask-box button[value="yes"]');
    await page.waitForFunction(() => ![...document.querySelectorAll('.idol')].some(x => x.textContent.includes('今日の画面から')));
  });

  await step("a name typed where an event is written in is an account of the reader's own: among the favourites, chosen from then on, never read, its colour chosen there", async () => {
    const before = net.asked.length;
    /* Today's screen: whose the event is, is a favourite chosen or a name typed under the choice (the
       owner asked for it, 2026-12-01, in place of "(none)"). */
    await go('#/');
    await page.click('.days .day[data-day="2026-12-06"]');
    await page.click('#main .adder .add-own');
    assert.deepEqual([await page.inputValue('.ownbox select[name="account"]'), await page.locator('.ownbox input[name="who"]').isVisible(), await page.getAttribute('.ownbox input[name="who"]', 'placeholder')], ['', true, 'アカウント名']);
    await page.selectOption('.ownbox select[name="account"]', 'sample_idol');
    assert.equal(await page.locator('.ownbox input[name="who"]').isVisible(), false);            // a favourite chosen: nothing to type
    await page.selectOption('.ownbox select[name="account"]', '');
    await page.fill('.ownbox input[name="title"]', '友だちのバンド');
    await page.fill('.ownbox input[name="who"]', '  友だちバンド🎸 ');
    await page.evaluate(() => document.querySelector('.ownbox select[name="pref"]').scrollIntoView());
    await shot('10f-own-account');
    await page.click('.ownbox .save');
    await page.waitForFunction(() => (document.querySelector('.days .day[data-day="2026-12-06"] .c') || {}).textContent === '1件');
    assert.deepEqual([await text('#main details.ev .who span:not(.av)'), await text('.daysum .names')], ['友だちバンド🎸', '友だちバンド🎸']);
    /* It is among the favourites now, as the reader's own: no @name, and nothing about reading. */
    assert.equal(await page.locator('.homefoot .chip.fav').count(), 3);
    await go('#/favs');
    const row = '.idol.fav:has-text("友だちバンド")';
    assert.deepEqual([(await text('.hero .count')).replace(/\s+/g, ''), await text(row + ' .name'), await text(row + ' .handle'), (await text(row + ' .cnt')).replace(/\s+/g, '')], ['3', '友だちバンド🎸', '自分で追加', '1件']);
    const hdl = (await page.getAttribute(row + ' a.main', 'href')).split('/').pop();
    assert.match(hdl, /^me_[0-9a-z]{1,12}$/);
    await shot('10g-own-account-favs');
    /* It is no account of X. Nobody is asked about it: not when all the favourites are read again, not
       when the name it is kept under is named. */
    await page.click('.rowbtns button:has-text("すべて更新")');
    await go('#/add?q=' + encodeURIComponent('@' + hdl));
    assert.equal(await text('.result .msg.bad'), '@name か https://x.com/name の形で入れてください。');
    await page.waitForTimeout(300);
    assert.deepEqual(net.asked.slice(before).filter(x => x.includes(hdl)), []);
    /* Its own screen: its name, whose it is, its events. No link to X, nothing to read again. */
    await go('#/account/' + hdl);
    assert.deepEqual([await text('.profile h1'), await text('.profile .handle'), await page.locator('.profile a').count(), await page.locator('#main .rowbtns .btn').allInnerTexts(), await page.locator('#main details.ev h3').allInnerTexts()],
      ['友だちバンド🎸', '自分で追加', 0, ['名前とアイコンを編集'], ['友だちのバンド']]);
    /* Chosen from then on, on the calendar too. The same name typed again is the same account, not another. */
    await go('#/calendar?d=2026-12-06');
    await page.click('.adder .add-own');
    assert.deepEqual(await page.locator('.ownbox select[name="account"] option').allInnerTexts(), ['新しく入力', 'ほしぞらパレット（@sample_idol）', '森野さんぷる（@sample_actor）', '友だちバンド🎸']);
    await page.fill('.ownbox input[name="title"]', 'もうひとつ');
    await page.fill('.ownbox input[name="who"]', '友だちバンド🎸');
    await page.click('.ownbox .save');
    await page.waitForFunction(() => (document.querySelector('.cal-day[data-day="2026-12-06"] .c') || {}).textContent === '2');
    await page.click('#main details.ev[open] .edit .open');
    assert.deepEqual([await page.inputValue('.edit select[name="account"]'), await page.locator('.edit input[name="who"]').isVisible()], [hdl, false]);
    await page.click('.edit .links .ghost');
    await go('#/favs');
    assert.deepEqual([(await text('.hero .count')).replace(/\s+/g, ''), (await text(row + ' .cnt')).replace(/\s+/g, '')], ['3', '2件']);
    /* The colour of its round picture is the reader's to choose, with its name (the pen): a few
       colours, one of them chosen. Nothing is kept when the box is left without saving. */
    const first = await page.getAttribute(row + ' .av', 'style');
    await page.click(row + ' .rename');
    await page.waitForSelector('dialog.name-box');
    assert.deepEqual([await text('dialog.name-box h2'), await page.locator('dialog.name-box .hues .dot').count(), await page.locator('dialog.name-box .hues .dot[aria-pressed="true"]').count(), await page.locator('dialog.name-box .fromx').count()],
      ['名前とアイコンを編集', 12, 0, 0]);
    await page.click('dialog.name-box .dot[data-hue="216"]');
    await page.click('dialog.name-box button[value="no"]');
    await page.waitForFunction(() => !document.querySelector('dialog.name-box'));
    assert.equal(await page.getAttribute(row + ' .av', 'style'), first);
    await page.click(row + ' .rename');
    await page.waitForSelector('dialog.name-box');
    await page.click('dialog.name-box .dot[data-hue="216"]');
    assert.deepEqual(await page.locator('dialog.name-box .dot[aria-pressed="true"]').evaluateAll(l => l.map(d => d.dataset.hue)), ['216']);
    await page.fill('dialog.name-box input', '友だちバンド');
    await shot('10h-own-account-colour');
    await page.click('dialog.name-box .save');
    await page.waitForFunction(() => !document.querySelector('dialog.name-box'));
    assert.deepEqual([await text(row + ' .name'), await page.getAttribute(row + ' .av', 'style')], ['友だちバンド', 'background:hsl(216 62% 46%)']);
    /* (A favourite of X has the same box: the next step.) */
    /* Kept on the device, the name and the colour, and its events show them. */
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.reload();
    await page.waitForSelector('.hero h1');
    await go('#/calendar?d=2026-12-06');
    assert.deepEqual(await page.locator('#main details.ev .who').evaluateAll(l => l.map(w => [w.querySelector('.av').getAttribute('style'), w.querySelector('span:not(.av)').textContent])),
      [['background:hsl(216 62% 46%)', '友だちバンド'], ['background:hsl(216 62% 46%)', '友だちバンド']]);
    await shot('10i-own-account-events');
    /* Taken out of the favourites as any of them is: its events stay, as nobody's. */
    await go('#/favs');
    await page.click(row + ' .rm:not(.rename)');
    await page.click('dialog.ask-box button[value="yes"]');
    await page.waitForFunction(() => document.querySelectorAll('.idol.fav').length === 2);
    await go('#/calendar?d=2026-12-06');
    assert.deepEqual([(await page.locator('#main details.ev h3').allInnerTexts()).sort(), await page.locator('#main details.ev .who').count()], [['もうひとつ', '友だちのバンド'].sort(), 0]);
    await page.click('.adder .add-own');
    assert.deepEqual(await page.locator('.ownbox select[name="account"] option').allInnerTexts(), ['新しく入力', 'ほしぞらパレット（@sample_idol）', '森野さんぷる（@sample_actor）']);
    await page.click('.ownbox .links .ghost');
    /* (the two events taken away again: put away, then deleted for good in the list of events changed by hand) */
    for (const left of [1, 0]) {
      await page.focus('#main details.ev summary');
      await page.keyboard.press('Delete');
      await page.waitForFunction(n => document.querySelectorAll('#main details.ev').length === n, left);
    }
    await go('#/edits');
    for (const name of ['もうひとつ', '友だちのバンド']) {
      await page.click(`.idol.hidden:has-text("${name}") .drop`);
      await page.click('dialog.ask-box button[value="yes"]');
      await page.waitForFunction(n => ![...document.querySelectorAll('.idol')].some(x => x.textContent.includes(n)), name);
    }
  });

  await step("a favourite's round picture is the reader's to change: the colour of an account of X too, and a photo chosen on the device, fitted into the round frame", async () => {
    const before = net.asked.length;
    await go('#/favs');
    const row = '.idol.fav:has-text("ほしぞらパレット")', other = '.idol.fav:has-text("森野さんぷる")';
    const first = await page.getAttribute(row + ' .av', 'style');
    assert.match(first, /^background:hsl\(\d+ 62% 46%\)$/);                                       // the colour its name gives
    /* The box of an account of X: its name, the colours, the photo (the owner asked for it,
       2026-12-01). The name is not asked for at once: a phone's keys would stand over the rest. */
    await page.click(row + ' .rename');
    await page.waitForSelector('dialog.name-box[open]');
    assert.deepEqual([await text('dialog.name-box h2'), await page.locator('dialog.name-box .hues .dot').count(), await page.locator('dialog.name-box .hues .dot[aria-pressed="true"]').count(),
      await page.locator('dialog.name-box .photo .btn:visible').allInnerTexts(), await page.evaluate(() => document.activeElement.tagName)],
    ['名前とアイコンを編集', 12, 0, ['写真を選ぶ'], 'H2']);
    await page.click('dialog.name-box .dot[data-hue="140"]');
    assert.equal(await page.getAttribute('dialog.name-box .photo .face .av', 'style'), 'background:hsl(140 62% 46%)');   // the picture as it will be
    await page.click('dialog.name-box .save');
    await page.waitForFunction(() => !document.querySelector('dialog.name-box'));
    assert.deepEqual([await page.getAttribute(row + ' .av', 'style'), await text(row + ' .name'), await text(row + ' .av')], ['background:hsl(140 62% 46%)', 'ほしぞらパレット', 'ほ']);
    /* A chosen colour pressed again is let go: the colour its name gives is back. */
    await page.click(row + ' .rename');
    await page.waitForSelector('dialog.name-box[open]');
    assert.deepEqual(await page.locator('dialog.name-box .dot[aria-pressed="true"]').evaluateAll(l => l.map(d => d.dataset.hue)), ['140']);
    await page.click('dialog.name-box .dot[data-hue="140"]');
    await page.click('dialog.name-box .save');
    await page.waitForFunction(() => !document.querySelector('dialog.name-box'));
    assert.equal(await page.getAttribute(row + ' .av', 'style'), first);
    /* A photo chosen on the device (here: a picture made for the test, red, green and blue side by side,
       wider than it is high). A file that is no picture is said to be none, in the box, and nothing changes. */
    const png = Buffer.from(await page.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 300; c.height = 200;
      const g = c.getContext('2d');
      ['#e00000', '#00c000', '#0000e0'].forEach((col, i) => { g.fillStyle = col; g.fillRect(i * 100, 0, 100, 200); });
      return c.toDataURL('image/png').split(',')[1];
    }), 'base64');
    const photoIn = async sel => (/^background-image:url\("(data:image\/jpeg;base64,[A-Za-z0-9+/=]+)"\)$/.exec(await page.locator(sel).first().getAttribute('style')) || [])[1] || '';
    const choose = async (at, file) => {
      await page.click(at + ' .rename');
      await page.waitForSelector('dialog.name-box[open]');
      await page.setInputFiles('dialog.name-box input[type="file"]', file);
    };
    /* The round frame a photo just chosen is fitted in, and what it holds: the colours of four dots across its middle. */
    const stage = 'dialog.name-box .photo .fit:not([hidden]) .stage';
    const held = () => page.locator(stage).evaluate(c => {
      const g = c.getContext('2d');
      return [20, 120, 280, 380].map(x => { const [r, gr, b] = g.getImageData(x, 200, 1, 1).data; return r > 150 && gr < 100 && b < 100 ? 'red' : gr > 130 && r < 100 && b < 100 ? 'green' : b > 150 && r < 100 && gr < 100 ? 'blue' : `${r},${gr},${b}`; });
    });
    await choose(row, { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture') });
    await page.waitForSelector('dialog.name-box .photo .msg.bad:visible');
    assert.deepEqual([await text('dialog.name-box .photo .msg.bad'), await page.locator('dialog.name-box .photo .face .av.photo').count(), await page.locator('dialog.name-box .photo .fit').isVisible()], ['この写真は読み込めませんでした。', 0, false]);
    await page.setInputFiles('dialog.name-box input[type="file"]', { name: 'photo.png', mimeType: 'image/png', buffer: png });
    await page.waitForSelector(stage);
    /* The photo stands in a round frame, its middle at first; the colours are put away while there is a photo. */
    assert.deepEqual([await page.locator('dialog.name-box .photo .msg.bad').isVisible(), await page.locator('dialog.name-box .photo .btn:visible').allInnerTexts(), await page.locator('dialog.name-box .photo .face').isVisible(),
      await page.locator('dialog.name-box .hues').isVisible(), await page.inputValue('dialog.name-box .photo .zoom'), await text('dialog.name-box .photo .zoomrow span')],
    [false, ['写真を選ぶ', '写真を外す'], false, false, '1', '拡大']);
    assert.deepEqual([await held(), await page.locator(stage).evaluate(c => { const s = getComputedStyle(c); return [s.borderTopLeftRadius, s.touchAction, s.width]; })], [['red', 'green', 'green', 'blue'], ['50%', 'none', '200px']]);
    await page.locator(stage).scrollIntoViewIfNeeded();
    await shot('10j-photo-box');
    await page.click('dialog.name-box .save');
    await page.waitForFunction(() => !document.querySelector('dialog.name-box'));
    /* What is kept is a small JPEG, as a data: address: the photo's middle, a square. It is the round's
       own ground: no picture element is on the page. */
    const kept = await photoIn(row + ' .av');
    assert.ok(kept && kept.length < 40000, 'a small picture');
    const seen = await page.evaluate(async src => {
      const im = new Image(); im.src = src; await im.decode();
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      /* which of red, green and blue a dot is */
      const at = x => { const [r, gr, b] = g.getImageData(x, 64, 1, 1).data; return r > 150 && gr < 100 && b < 100 ? 'red' : gr > 130 && r < 100 && b < 100 ? 'green' : b > 150 && r < 100 && gr < 100 ? 'blue' : `${r},${gr},${b}`; };
      return [im.naturalWidth, im.naturalHeight, at(8), at(44), at(64), at(84), at(120)];
    }, kept);
    assert.deepEqual(seen, [128, 128, 'red', 'green', 'green', 'green', 'blue']);              // the middle square: a quarter red, half green, a quarter blue
    assert.deepEqual([await page.locator(row + ' .av.photo').count(), await text(row + ' .av'), await page.locator('img').count(), await page.locator(other + ' .av.photo').count()], [1, '', 0, 0]);
    await shot('10k-photo-favourites');
    /* The button opens the device's own chooser, through a field of its own each time (the owner,
       2026-12-01: on an iPhone the chooser, opened again, stayed with the photo chosen before): chosen,
       put away, and chosen again, the chooser is asked afresh, and the photo chosen is in the frame. */
    await page.click(row + ' .rename');
    await page.waitForSelector('dialog.name-box[open]');
    const asked = [];
    for (const turn of [1, 2, 3]) {
      await page.evaluate(n => { document.querySelector('dialog.name-box input[type="file"]').dataset.was = String(n); }, turn);
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('dialog.name-box .photo .pick')]);
      asked.push([chooser.isMultiple(), await page.evaluate(() => [document.querySelectorAll('dialog.name-box input[type="file"]').length, document.querySelector('dialog.name-box input[type="file"]').dataset.was || 'new'])]);
      if (turn === 2) continue;                                                                    // (the chooser left without a photo: nothing changes, and it opens again)
      await chooser.setFiles({ name: 'photo.png', mimeType: 'image/png', buffer: png });
      await page.waitForSelector(stage);
      if (turn === 1) { await page.click('dialog.name-box .photo .drop'); assert.equal(await page.locator('dialog.name-box .photo .fit').isVisible(), false); }
    }
    assert.deepEqual(asked, [[false, [1, 'new']], [false, [1, 'new']], [false, [1, 'new']]]);
    assert.deepEqual(await held(), ['red', 'green', 'green', 'blue']);
    await page.click('dialog.name-box button[value="no"]');
    await page.waitForFunction(() => !document.querySelector('dialog.name-box'));
    assert.equal(await photoIn(row + ' .av'), kept);                                               // left without saving: the picture kept is as it was
    /* A photo just chosen is fitted into the round frame before it is kept (the owner asked for it,
       2026-12-01: its place and its size). Two fingers moved apart enlarge it (here the browser is told
       of fingers as a phone tells of them); so does the slider. Enlarged twice, the frame holds the
       photo's green middle. */
    await choose(row, { name: 'photo.png', mimeType: 'image/png', buffer: png });
    await page.waitForSelector(stage);
    await page.locator(stage).scrollIntoViewIfNeeded();
    assert.equal(await page.locator(stage).evaluate(c => {
      const r = c.getBoundingClientRect(), mx = r.left + r.width / 2, my = r.top + r.height / 2;
      const say = (type, id, x) => c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: my, bubbles: true, cancelable: true }));
      say('pointerdown', 11, mx - 20); say('pointerdown', 12, mx + 20);
      say('pointermove', 11, mx - 40); say('pointermove', 12, mx + 40);
      say('pointerup', 11, mx - 40); say('pointerup', 12, mx + 40);
      return document.querySelector('dialog.name-box .photo .zoom').value;
    }), '2');
    assert.deepEqual(await held(), ['green', 'green', 'green', 'green']);
    await page.locator('dialog.name-box .photo .zoom').fill('1');
    assert.deepEqual(await held(), ['red', 'green', 'green', 'blue']);
    await page.locator('dialog.name-box .photo .zoom').fill('2');
    assert.deepEqual(await held(), ['green', 'green', 'green', 'green']);
    /* Moved with a finger: the photo follows it; moved further than its edge, it stops there. */
    const slide = async by => {
      const r = await page.locator(stage).boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + by, y + 2, { steps: 6 });
      await page.mouse.up();
    };
    await slide(-100);
    assert.deepEqual(await held(), ['green', 'green', 'blue', 'blue']);
    await slide(-150);
    assert.deepEqual(await held(), ['blue', 'blue', 'blue', 'blue']);
    await slide(-150);
    assert.deepEqual(await held(), ['blue', 'blue', 'blue', 'blue']);
    await shot('10l-photo-fitted');
    /* What the frame holds when the box is saved is the picture that is kept. */
    await page.click('dialog.name-box .save');
    await page.waitForFunction(() => !document.querySelector('dialog.name-box'));
    const fitted = await photoIn(row + ' .av');
    assert.notEqual(fitted, kept);
    assert.deepEqual(await page.evaluate(async src => {
      const im = new Image(); im.src = src; await im.decode();
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      return [im.naturalWidth, ...[8, 64, 120].map(x => { const [r, gr, b] = g.getImageData(x, 64, 1, 1).data; return b > 150 && r < 100 && gr < 100 ? 'blue' : `${r},${gr},${b}`; })];
    }, fitted), [128, 'blue', 'blue', 'blue']);
    /* (the first picture again, for what follows) */
    await choose(row, { name: 'photo.png', mimeType: 'image/png', buffer: png });
    await page.waitForSelector(stage);
    await page.click('dialog.name-box .save');
    await page.waitForFunction(() => !document.querySelector('dialog.name-box'));
    assert.equal(await photoIn(row + ' .av'), kept);
    /* It is its picture everywhere, and is kept on the device. */
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.reload();
    await page.waitForSelector('.hero h1');
    await go('#/account/sample_idol');
    assert.deepEqual([await photoIn('.profile .av'), await photoIn('#main details.ev .who .av.photo')], [kept, kept]);
    await go('#/');
    await page.click('.days .day[data-day="2026-12-05"]');
    assert.deepEqual(await page.locator('#main details.ev .who .av').evaluateAll(l => l.map(x => x.classList.contains('photo'))), [true, false]);
    /* Under a day's number of events stand the round pictures of the favourites whose events are on it,
       small (the owner asked for it, 2026-12-01): in today's strip of days, and in the month's calendar.
       Each favourite once; a day with no event has none. */
    /* (the round pictures of a day stand within the day: none is cut off or stands over the next day) */
    const inside = sel => page.locator(sel).evaluate(d => { const r = d.getBoundingClientRect(); return [...d.querySelectorAll('.marks .av')].every(a => { const b = a.getBoundingClientRect(); return b.left >= r.left && b.right <= r.right && b.width > 0; }); });
    const marks = sel => page.locator(sel).evaluate(d => [(d.querySelector('.c') || {}).textContent || '', [...d.querySelectorAll('.marks > *')].map(x => (x.classList.contains('etc') ? '…' : x.classList.contains('photo') ? 'photo' : x.textContent)), (d.querySelector('.marks') || d).getAttribute('aria-hidden')]);
    assert.deepEqual(await marks('.days .day[data-day="2026-12-05"]'), ['1件', ['photo', '森'], 'true']);
    assert.deepEqual(await marks('.days .day[data-day="2026-12-06"]'), ['–', [], 'true']);
    assert.deepEqual(await page.locator('.days .day[data-day="2026-12-05"] .marks .av').first().evaluate(a => { const s = getComputedStyle(a); return [s.width, s.height, s.borderTopLeftRadius]; }), ['14px', '14px', '50%']);
    await go('#/calendar?d=2026-12-05');
    assert.deepEqual(await marks('.cal-day[data-day="2026-12-05"]'), ['1', ['photo', '森'], 'true']);
    assert.equal(await page.locator('.cal-day[data-day="2026-12-06"] .marks').count(), 0);
    assert.deepEqual(await page.locator('.cal-day[data-day="2026-12-05"] .marks .av').first().evaluate(a => { const s = getComputedStyle(a); return [s.width, s.height]; }), ['12px', '12px']);
    /* More favourites on a day than there is room for: the first three, and nothing in the place of
       the fourth (the owner, 2026-12-02: three at most, and no "…"). (Two events are written in for the
       day, each under a name typed there.) */
    for (const [name, who] of [['よていA', '甲'], ['よていB', '乙']]) {
      await page.click('.adder .add-own');
      await page.fill('.ownbox input[name="title"]', name);
      await page.fill('.ownbox input[name="who"]', who);
      await page.click('.ownbox .save');
      await page.waitForFunction(t => [...document.querySelectorAll('#main details.ev h3')].some(x => x.textContent === t), name);
    }
    assert.deepEqual(await marks('.cal-day[data-day="2026-12-05"]'), ['3', ['photo', '森', '甲'], 'true']);
    assert.deepEqual(await page.evaluate(() => [document.querySelectorAll('.dayfaces .face').length, document.querySelectorAll('.marks .etc').length, Math.max(...[...document.querySelectorAll('.cal-day .marks')].map(m => m.children.length))]), [4, 0, 3]);
    assert.equal(await inside('.cal-day[data-day="2026-12-05"]'), true);
    await shot('10m-calendar-marks');
    await go('#/');
    await page.click('.days .day[data-day="2026-12-05"]');
    assert.deepEqual(await marks('.days .day[data-day="2026-12-05"]'), ['3件', ['photo', '森', '甲'], 'true']);
    assert.equal(await inside('.days .day[data-day="2026-12-05"]'), true);
    await shot('10n-today-marks');
    /* (the two events and the two names taken away again) */
    for (const name of ['よていA', 'よていB']) {
      await page.locator(`#main details.ev:has-text("${name}") summary`).focus();
      await page.keyboard.press('Delete');
      await page.waitForFunction(t => ![...document.querySelectorAll('#main details.ev h3')].some(x => x.textContent === t), name);
    }
    await go('#/edits');
    for (const name of ['よていA', 'よていB']) {
      await page.click(`.idol.hidden:has-text("${name}") .drop`);
      await page.click('dialog.ask-box button[value="yes"]');
      await page.waitForFunction(n => ![...document.querySelectorAll('.idol')].some(x => x.textContent.includes(n)), name);
    }
    await go('#/favs');
    for (const who of ['甲', '乙']) {
      await page.click(`.idol.fav:has(.name:text-is("${who}")) .rm:not(.rename)`);
      await page.click('dialog.ask-box button[value="yes"]');
      await page.waitForFunction(n => ![...document.querySelectorAll('.idol.fav .name')].some(x => x.textContent === n), who);
    }
    assert.equal(await page.locator('.idol.fav').count(), 2);
    await go('#/');
    await page.click('.days .day[data-day="2026-12-05"]');
    assert.deepEqual(await marks('.days .day[data-day="2026-12-05"]'), ['1件', ['photo', '森'], 'true']);
    /* Taken out again: the first letter on its colour is back. */
    await go('#/favs');
    await page.click(row + ' .rename');
    await page.waitForSelector('dialog.name-box[open]');
    assert.deepEqual([await page.locator('dialog.name-box .photo .face .av.photo').count(), await page.locator('dialog.name-box .hues').isVisible()], [1, false]);   // the picture kept, small; no frame: it was fitted when it was chosen
    await page.click('dialog.name-box .photo .drop');
    assert.deepEqual([await page.locator('dialog.name-box .photo .face .av.photo').count(), await page.locator('dialog.name-box .photo .btn:visible').allInnerTexts(), await page.locator('dialog.name-box .hues').isVisible()], [0, ['写真を選ぶ'], true]);
    await page.click('dialog.name-box .save');
    await page.waitForFunction(() => !document.querySelector('dialog.name-box'));
    assert.deepEqual([await page.getAttribute(row + ' .av', 'style'), await text(row + ' .av')], [first, 'ほ']);
    /* The other favourite is given the photo, and keeps it for the backup below. A picture pasted into
       the box is taken as one chosen. A box left without saving keeps nothing. Nobody outside was asked
       for any of this. */
    await page.click(other + ' .rename');
    await page.waitForSelector('dialog.name-box[open]');
    await page.evaluate(b64 => {
      const handed = new DataTransfer();
      handed.items.add(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'pasted.png', { type: 'image/png' }));
      document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: handed, bubbles: true, cancelable: true }));
    }, png.toString('base64'));
    await page.waitForSelector(stage);
    assert.deepEqual(await held(), ['red', 'green', 'green', 'blue']);
    await page.click('dialog.name-box button[value="no"]');
    await page.waitForFunction(() => !document.querySelector('dialog.name-box'));
    assert.equal(await page.locator(other + ' .av.photo').count(), 0);
    await choose(other, { name: 'photo.png', mimeType: 'image/png', buffer: png });
    await page.waitForSelector(stage);
    await page.click('dialog.name-box .save');
    await page.waitForFunction(() => !document.querySelector('dialog.name-box'));
    assert.equal(await photoIn(other + ' .av'), kept);
    assert.deepEqual(net.asked.slice(before).filter(x => !/^api\.fxtwitter\.com\/2\/profile\/sample_(?:idol|actor)\/statuses$/.test(x)), []);
  });

  await step("a favourite of X has, at first, the account's own picture on X: fetched once, kept small on the device; a colour or a photo the reader chose stands in its place", async () => {
    /* (What X's picture host answers with here is made for the test: orange on the left, teal on the right.) */
    const made = cols => page.evaluate(c2 => {
      const c = document.createElement('canvas'); c.width = 200; c.height = 200;
      const g = c.getContext('2d'); c2.forEach((col, i) => { g.fillStyle = col; g.fillRect(i * 200 / c2.length, 0, 200 / c2.length, 200); });
      return c.toDataURL('image/png').split(',')[1];
    }, cols);
    net.face = Buffer.from(await made(['#f08000', '#008080']), 'base64');
    const FACE = 'pbs.twimg.com/profile_images/1234567890/abcDEF12_200x200.jpg';
    const before = net.asked.length, askedOfHost = () => net.asked.slice(before).filter(x => x.startsWith('pbs.twimg.com'));
    const pictureIn = async sel => (/^background-image:url\("(data:image\/jpeg;base64,[A-Za-z0-9+/=]+)"\)$/.exec(await page.locator(sel).first().getAttribute('style')) || [])[1] || '';
    /* An account that is only looked at is not asked for its picture. */
    await go('#/add?q=' + encodeURIComponent('@sample_face'));
    await page.waitForSelector('.result .rowbtns button');
    assert.deepEqual([await text('.result .who .name'), await page.locator('.result .who .av.photo').count(), askedOfHost()], ['かおのあるひと', 0, []]);
    /* Kept as a favourite: its picture is fetched from X's picture host, once, and is its round picture. */
    await page.click('.result .rowbtns button');
    await go('#/favs');
    const row = '.idol.fav:has(a.main[href="#/account/sample_face"])';              // (by its @name: the reader gives it another name below)
    await page.waitForSelector(row + ' .av.photo');
    const face = await pictureIn(row + ' .av');
    assert.ok(face && face.length < 40000, 'a small picture, kept as a data: address');
    assert.deepEqual(askedOfHost(), [FACE]);
    assert.deepEqual(await page.evaluate(async src => {
      const im = new Image(); im.src = src; await im.decode();
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      const at = x => { const [r, gr, b] = g.getImageData(x, 64, 1, 1).data; return r > 200 && gr > 90 && gr < 170 && b < 60 ? 'orange' : r < 60 && gr > 90 && gr < 170 && b > 90 && b < 170 ? 'teal' : `${r},${gr},${b}`; };
      return [im.naturalWidth, im.naturalHeight, at(20), at(108)];
    }, face), [128, 128, 'orange', 'teal']);
    /* It is the round's own ground, as a photo the reader chose is: no picture element, and nothing shown
       from another site's address. An account whose picture is not told keeps its letter. */
    assert.deepEqual([await page.locator('img').count(), await text(row + ' .av'), await page.locator('.idol.fav:has-text("ほしぞらパレット") .av.photo').count(), await text('.idol.fav:has-text("ほしぞらパレット") .av')], [0, '', 0, 'ほ']);
    await shot('10o-x-picture');
    /* It is with the account's events, and under their day. */
    await go('#/calendar?d=2026-12-09');
    assert.deepEqual([await page.locator('#main details.ev h3').allInnerTexts(), await pictureIn('#main details.ev .who .av'), await pictureIn('.cal-day[data-day="2026-12-09"] .marks .av')], [['かおの話'], face, face]);
    /* The box: the picture as it is, and the colours beside it. A colour chosen is the letter on that
       colour; let go again, the account's own picture is back. */
    await go('#/favs');
    const box = async () => { await page.click(row + ' .rename'); await page.waitForSelector('dialog.name-box[open]'); };
    const kept = async () => { await page.click('dialog.name-box .save'); await page.waitForFunction(() => !document.querySelector('dialog.name-box')); };
    await box();
    assert.deepEqual([await pictureIn('dialog.name-box .photo .face .av'), await page.locator('dialog.name-box .hues').isVisible(), await page.locator('dialog.name-box .photo .btn:visible').allInnerTexts()], [face, true, ['写真を選ぶ']]);
    await page.click('dialog.name-box .dot[data-hue="216"]');
    assert.equal(await page.getAttribute('dialog.name-box .photo .face .av', 'style'), 'background:hsl(216 62% 46%)');
    await kept();
    assert.deepEqual([await page.getAttribute(row + ' .av', 'style'), await text(row + ' .av')], ['background:hsl(216 62% 46%)', 'か']);
    await box();
    await page.click('dialog.name-box .dot[data-hue="216"]');
    assert.equal(await pictureIn('dialog.name-box .photo .face .av'), face);
    await kept();
    assert.equal(await pictureIn(row + ' .av'), face);
    /* A photo the reader chose stands in its place; taken out, the account's own picture is back. */
    await box();
    await page.setInputFiles('dialog.name-box input[type="file"]', { name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from(await made(['#00c000']), 'base64') });
    await page.waitForSelector('dialog.name-box .photo .fit:not([hidden]) .stage');
    await kept();
    const own = await pictureIn(row + ' .av');
    assert.ok(own && own !== face, "the reader's photo, not the account's picture");
    await box();
    assert.deepEqual([await pictureIn('dialog.name-box .photo .face .av'), await page.locator('dialog.name-box .photo .btn:visible').allInnerTexts()], [own, ['写真を選ぶ', '写真を外す']]);
    await page.click('dialog.name-box .photo .drop');
    assert.equal(await pictureIn('dialog.name-box .photo .face .av'), face);
    await kept();
    assert.equal(await pictureIn(row + ' .av'), face);
    /* 「Xから取得」 (the owner asked for it, 2026-12-02). The reader has given the favourite a name and a
       photo of their own; meanwhile the account has another picture on X. The button reads the account
       again, now, and sets the box to what X has: its name there and its picture as it is now. The
       reader's own name and photo are let go when the box is saved, and not before. */
    await box();
    await page.fill('dialog.name-box input[name="label"]', 'じぶんの呼び名');
    await page.setInputFiles('dialog.name-box input[type="file"]', { name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from(await made(['#00c000']), 'base64') });
    await page.waitForSelector('dialog.name-box .photo .fit:not([hidden]) .stage');
    await kept();
    assert.deepEqual([await text(row + ' .name'), await pictureIn(row + ' .av')], ['じぶんの呼び名', own]);
    const FACE2 = 'pbs.twimg.com/profile_images/1234567890/newFACE99_200x200.jpg';
    FACES.sample_face = 'https://' + FACE2;
    net.face = Buffer.from(await made(['#008080', '#f08000']), 'base64');
    await box();
    assert.deepEqual(await page.locator('dialog.name-box .links > *').allInnerTexts(), ['Xから取得', '戻る', '保存']);
    await page.click('dialog.name-box .fromx');
    await page.waitForFunction(() => document.querySelector('dialog.name-box input[name="label"]').value === 'かおのあるひと' && !!document.querySelector('dialog.name-box .photo .face .av.photo') && document.querySelector('dialog.name-box .fromx').getAttribute('aria-disabled') === 'false');
    const newer = await pictureIn('dialog.name-box .photo .face .av');
    assert.ok(newer && newer !== face && newer !== own, 'the picture X has now');
    assert.deepEqual([askedOfHost(), await page.locator('dialog.name-box .photo .fit').isVisible(), await page.locator('dialog.name-box .hues').isVisible(), await page.locator('dialog.name-box .said').isVisible()], [[FACE, FACE2], false, true, false]);
    assert.deepEqual([await text(row + ' .name'), await pictureIn(row + ' .av')], ['じぶんの呼び名', own]);   // not kept before the box is saved
    await kept();
    assert.deepEqual([await text(row + ' .name'), await pictureIn(row + ' .av'), await text(row + ' .handle')], ['かおのあるひと', newer, '@sample_face・更新 12:00']);
    /* Kept on the device: it is there with no connection, and is not asked for again while the account
       has the same picture on X. With no connection 「Xから取得」 says so, in the box, and nothing changes. */
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await connection(false);
    await page.reload();
    await page.waitForSelector('.hero h1');
    await go('#/favs');
    assert.equal(await pictureIn(row + ' .av'), newer);
    await box();
    await page.fill('dialog.name-box input[name="label"]', 'オフラインの名前');
    await page.click('dialog.name-box .fromx');
    assert.deepEqual([await text('dialog.name-box .said'), await page.locator('dialog.name-box .said').evaluate(x => x.classList.contains('bad')), await page.inputValue('dialog.name-box input[name="label"]'), await pictureIn('dialog.name-box .photo .face .av')],
      ['通信できませんでした。電波の状態を確かめて、もう一度お試しください。', true, 'オフラインの名前', newer]);
    await page.click('dialog.name-box button[value="no"]');
    await page.waitForFunction(() => !document.querySelector('dialog.name-box'));
    await connection(true);
    await page.waitForTimeout(500);
    assert.deepEqual(askedOfHost(), [FACE, FACE2]);
    FACES.sample_face = 'https://' + FACE;
    /* (taken out of the favourites again: its picture goes with it) */
    await page.click(row + ' .rm:not(.rename)');
    await page.click('dialog.ask-box button[value="yes"]');
    await page.waitForFunction(() => document.querySelectorAll('.idol.fav').length === 2);
    net.face = null;
  });

  await step("the calendar's foot: a period's events go to Google Calendar at once, as one calendar file; each has its own link too", async () => {
    await go('#/calendar');
    /* The last thing on the screen (the owner asked for it there, 2026-12-01), closed until it is pressed. */
    assert.equal(await page.evaluate(() => document.getElementById('main').lastElementChild.id), 'bulk');
    assert.equal(await page.locator('#bulk[open]').count(), 0);
    await page.click('#bulk > summary');
    assert.equal(await text('#bulk > summary'), 'まとめてGoogleカレンダーに追加');
    const period = async () => [await page.inputValue('#bulk input[name="from"]'), await page.inputValue('#bulk input[name="to"]')];
    const rows = () => page.locator('#bulk .idol .name').allInnerTexts();
    const said = async () => [await text('#bulk .count'), await text('#bulk .file'), await page.locator('#bulk .file').isDisabled()];
    /* From today to thirty days on, until the reader chooses. What was handed over before is counted,
       and left out of the file unless the reader asks for it. */
    assert.deepEqual(await period(), ['2026-12-01', '2026-12-31']);
    assert.deepEqual(await said(), ['この期間の予定：3件（うち追加済み 1件）', '2件をまとめて書き出す（.ics）', false]);
    assert.deepEqual(await rows(), ['直した題名', 'さんぷるの森', 'ほしぞらの夜']);
    assert.match(await text('#bulk .idol:has-text("直した題名") .handle'), /12月5日\(土\)・新宿BLAZE 2F・カレンダーに追加済み/);
    await page.check('#bulk .check input');
    assert.deepEqual(await said(), ['この期間の予定：3件（うち追加済み 1件）', '3件をまとめて書き出す（.ics）', false]);
    await page.uncheck('#bulk .check input');
    /* A period is chosen: only its events (a run that reaches into it too). An end before the
       beginning brings the beginning with it; a period with no event has nothing to write. */
    await page.fill('#bulk input[name="from"]', '2026-12-08');
    assert.deepEqual([await rows(), await said()], [['さんぷるの森', 'ほしぞらの夜'], ['この期間の予定：2件', '2件をまとめて書き出す（.ics）', false]]);
    assert.equal(await page.locator('#bulk .check').count(), 0);
    await page.fill('#bulk input[name="to"]', '2026-12-06');
    assert.deepEqual([await period(), await rows(), await said()], [['2026-12-06', '2026-12-06'], [], ['この期間の予定：0件', '0件をまとめて書き出す（.ics）', true]]);
    await page.fill('#bulk input[name="to"]', '2026-12-15');
    await page.fill('#bulk input[name="from"]', '2026-12-15');
    assert.deepEqual([await period(), await rows()], [['2026-12-15', '2026-12-15'], ['さんぷるの森']]);
    /* One file for the period's events; each is marked as handed over, and the box stays open. */
    await page.fill('#bulk input[name="from"]', '2026-12-08');
    await page.fill('#bulk input[name="to"]', '2026-12-25');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#bulk .file')]);
    assert.equal(download.suggestedFilename(), 'events-2026-12-08_2026-12-25.ics');
    const ics = (await fileOf(download)).replace(/\r\n /g, '');
    assert.deepEqual(ics.match(/^SUMMARY:.*$/gm).map(l => l.trim()), ['SUMMARY:さんぷるの森', 'SUMMARY:ほしぞらの夜']);
    await page.waitForFunction(() => /うち追加済み 2件/.test(document.querySelector('#bulk .count').textContent));
    assert.doesNotMatch(await lastSaid(), /カレンダーファイル/);                                  // nothing is said when it worked
    assert.equal(await page.locator('#bulk[open]').count(), 1);
    assert.deepEqual([await period(), await said()], [['2026-12-08', '2026-12-25'], ['この期間の予定：2件（うち追加済み 2件）', '0件をまとめて書き出す（.ics）', true]]);
    assert.match(await text('#bulk .idol:has-text("ほしぞらの夜") .handle'), /12月23日\(水\)・渋谷WWW・カレンダーに追加済み/);
    /* Each event of the period has its link to Google's own page, for a phone. */
    const link = new URL(await page.locator('#bulk .idol:has-text("ほしぞらの夜") .gcal').getAttribute('href'));
    assert.deepEqual([link.origin + link.pathname, link.searchParams.get('text')], ['https://calendar.google.com/calendar/r/eventedit', 'ほしぞらの夜']);
    assert.equal(await text('#bulk .idol:has-text("ほしぞらの夜") .gcal'), 'Googleカレンダーにもう一度追加 ↗');
    await page.evaluate(() => document.getElementById('bulk').scrollIntoView({ block: 'start' }));
    await page.evaluate(() => window.scrollBy(0, -70));
    await shot('11-bulk');
    /* The mark is on the event itself too. */
    await page.click('.cal-day[data-day="2026-12-23"]');
    assert.equal(await text('#main details.ev .tags .cal'), 'カレンダーに追加済み');
  });

  await step('the settings: the day and the time of each reminder are chosen and kept; the words the owner asked for', async () => {
    await go('#/settings');
    assert.doesNotMatch(await text('#main'), /サーバー|送信/);
    assert.match(await text('#main'), /この端末に保存されます。/);
    assert.equal(await text('#ics-all'), 'カレンダー書き出し（.ics）');
    assert.equal(await text('#set-about a[href="#/how"]'), 'アプリ ›');
    assert.deepEqual(await page.locator('#set-remind .switch span').allInnerTexts(), ['お知らせ 1', 'お知らせ 2']);
    const chosen = async () => [await page.inputValue('#set-remind select[name="eveDays"]'), await page.inputValue('#set-remind input[name="eveAt"]'), await page.inputValue('#set-remind select[name="morningDays"]'), await page.inputValue('#set-remind input[name="morningAt"]')];
    assert.deepEqual(await chosen(), ['1', '20:00', '0', '08:00']);                       // as the app starts: the evening before, and the morning of the day
    assert.deepEqual(await page.locator('#set-remind select[name="eveDays"] option').allInnerTexts(), ['当日', '前日', '2日前', '3日前', '1週間前']);
    await page.selectOption('#set-remind select[name="eveDays"]', '3');
    await page.fill('#set-remind input[name="eveAt"]', '07:15');
    await page.selectOption('#set-remind select[name="morningDays"]', '7');
    await page.fill('#set-remind input[name="morningAt"]', '21:40');
    await page.locator('#set-remind input[name="morningAt"]').blur();
    await shot('10-reminders');
    await page.click('#set-lang button[data-value="en"]');
    assert.deepEqual(await chosen(), ['3', '07:15', '7', '21:40']);
    assert.deepEqual(await page.locator('#set-remind .switch span').allInnerTexts(), ['Reminder 1', 'Reminder 2']);
    assert.deepEqual(await page.locator('#set-remind select[name="eveDays"] option').allInnerTexts(), ['On the day', 'The day before', '2 days before', '3 days before', 'A week before']);
    assert.equal(await text('#ics-all'), 'Calendar export (.ics)');
    assert.equal(await text('#set-about a[href="#/how"]'), 'App ›');
    assert.doesNotMatch(await text('#main'), /server|sent/i);
    await page.click('#set-about a[href="#/how"]');
    assert.equal(await text('.legal h1'), 'App');
    await go('#/terms');
    assert.match(await text('.legal'), /9\. Risks[\s\S]*in any case not named here, the developer bears no responsibility whatsoever\./);
    assert.match(await text('.legal'), /10\. Disclaimer[\s\S]*The developer bears no responsibility whatsoever for anything in connection with the App\./);
    await go('#/settings');
    await page.click('#set-lang button[data-value="ja"]');
    await page.click('#set-about a[href="#/how"]');
    assert.equal(await text('.legal h1'), 'アプリ');
    /* Kept on the device: there after the app was closed and opened. */
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.reload();
    await page.waitForSelector('.legal h1');
    await go('#/settings');
    assert.deepEqual(await chosen(), ['3', '07:15', '7', '21:40']);
    /* A time taken away is not a time: the one before stays. */
    await page.fill('#set-remind input[name="eveAt"]', '');
    await page.locator('#set-remind input[name="eveAt"]').blur();
    assert.equal(await page.inputValue('#set-remind input[name="eveAt"]'), '07:15');
  });

  await step("an event is put away and corrections are made: each is taken back apart; the foot of today's screen leads there, and clears what was put away", async () => {
    /* Corrected first, then put away: the correction stays under it. */
    await go('#/search?q=' + encodeURIComponent('ほしぞらの夜'));
    await page.click('details.ev summary');
    await page.click('.edit .open');
    await page.fill('.edit input[name="venue"]', '渋谷WWW X');
    await page.click('.edit .save');
    await page.waitForSelector('details.ev[open] .tags .hand');
    /* "Hide" stands beside "edit" (the owner asked for it there, 2026-12-01), not among the fields; it asks first. */
    assert.deepEqual((await page.locator('details.ev[open] .edit .links .btn').allInnerTexts()).slice(1), ['編集', '非表示', '元に戻す']);
    /* The two stand side by side, also where the row of buttons breaks on a phone. */
    assert.deepEqual(await page.locator('details.ev[open] .edit .pair .btn').evaluateAll(l => [l.length, new Set(l.map(b => b.offsetTop)).size]), [2, 1]);
    await page.click('details.ev[open] .edit .open');
    assert.deepEqual(await page.locator('.edit .form .links > *').allInnerTexts(), ['保存', '戻る']);
    await page.click('.edit .form .links .ghost');
    await page.click('details.ev[open] .edit .hide');
    assert.match(await text('dialog.ask-box'), /この予定を表示しないようにしますか/);
    await shot('11-confirm');
    await page.click('dialog.ask-box button[value="yes"]');
    await page.waitForSelector('.empty');
    await go('#/edits');
    assert.deepEqual(await page.locator('.sec h2').allInnerTexts(), ['直した予定', '表示しない予定']);
    assert.deepEqual(await page.locator('.idol.fixed .name').allInnerTexts(), ['直した題名']);
    assert.deepEqual(await page.locator('.idol.hidden .name').allInnerTexts(), ['ほしぞらの夜']);
    assert.match(await text('.idol.hidden .handle'), /12月23日\(水\)・編集済み/);
    assert.equal(await text('.idol.hidden button'), '表示する');                       // the owner's word for it (2026-12-01), not 「また表示する」
    await shot('12-edits');
    /* Shown again: its correction is still there, and is now among the corrected. */
    await page.click('.idol.hidden button');
    assert.equal(await page.locator('.idol.hidden').count(), 0);
    assert.deepEqual((await page.locator('.idol.fixed .name').allInnerTexts()).sort(), ['ほしぞらの夜', '直した題名'].sort());
    await go('#/search?q=' + encodeURIComponent('ほしぞらの夜'));
    assert.equal(await page.locator('details.ev').count(), 1);
    assert.equal(await text('details.ev .place'), '渋谷WWW X・東京');
    /* That one correction taken back; then the event put away again, and every hidden one shown. */
    await go('#/edits');
    await page.click('.idol.fixed:has-text("ほしぞらの夜") button');
    assert.deepEqual(await page.locator('.idol.fixed .name').allInnerTexts(), ['直した題名']);
    await go('#/search?q=' + encodeURIComponent('ほしぞらの夜'));
    assert.equal(await text('details.ev .place'), '渋谷WWW・東京');
    /* An event read is put away by a slide too, with no question; the slide may begin on the link in
       the day's bar, which is then not followed. */
    const bar = await page.locator('.swipe .box .dayhead .xlink').first().boundingBox();
    await page.mouse.move(bar.x + bar.width / 2, bar.y + bar.height / 2);
    await page.mouse.down();
    await page.mouse.move(bar.x + bar.width / 2 - 230, bar.y + bar.height / 2 + 3, { steps: 8 });
    await page.mouse.up();
    await page.waitForSelector('.empty');
    assert.deepEqual([await page.locator('dialog.ask-box').count(), context.pages().length], [0, 1]);
    await go('#/edits');
    await page.click('.back-hidden');
    await page.click('dialog.ask-box button[value="yes"]');
    await page.waitForFunction(() => !document.querySelector('.idol.hidden'));
    assert.deepEqual(await page.locator('.idol.fixed .name').allInnerTexts(), ['直した題名']);      // the corrections are not touched
    await go('#/search?q=' + encodeURIComponent('ほしぞらの夜'));
    assert.equal(await page.locator('details.ev').count(), 1);
    /* Put away once more, with the Delete key on its row (what a slide does, for the keys). */
    await page.focus('details.ev summary');
    await page.keyboard.press('Delete');
    await page.waitForSelector('.empty');
    /* The foot of today's screen (the owner asked for it there, 2026-12-01, out of the settings): the
       way to the events changed by hand, and the button that brings back at once what was put away. */
    await go('#/');
    assert.equal(await page.evaluate(() => document.getElementById('main').lastElementChild.className), 'tidy');
    assert.match(await text('.tidy .more'), /^手で直した予定（\d+件）›$/);
    assert.deepEqual([await page.locator('.tidy .more').getAttribute('href'), await text('.tidy .clear-away')], ['#/edits', '非表示をクリア（1件）']);
    await page.click('.tidy .more');
    await page.waitForSelector('.idol.hidden');
    assert.deepEqual([await text('.back'), await text('.tabs a.on span'), await page.locator('.idol.hidden .name').allInnerTexts()], ['‹ 今日', '今日', ['ほしぞらの夜']]);
    await page.click('.back');
    await page.waitForSelector('.tidy .clear-away');
    await page.evaluate(() => document.querySelector('.tidy').scrollIntoView({ block: 'end' }));
    await shot('12b-today-foot');
    await page.click('.tidy .clear-away');
    await page.waitForFunction(() => !document.querySelector('.tidy .clear-away'));
    assert.doesNotMatch(await lastSaid(), /クリア/);                                              // cleared, and nothing said about it
    await go('#/edits');
    assert.deepEqual([await page.locator('.idol.hidden').count(), await page.locator('.idol.fixed .name').allInnerTexts()], [0, ['直した題名']]);
    await go('#/search?q=' + encodeURIComponent('ほしぞらの夜'));
    assert.equal(await page.locator('details.ev').count(), 1);
  });

  let backup = '';
  await step('a backup is written; everything is erased; the backup brings it back', async () => {
    await go('#/settings');
    if (process.env.SHOTS) { await page.screenshot({ path: `${process.env.SHOTS}/13-settings.png`, fullPage: true }); await go('#/'); await shot('14-home'); await go('#/privacy'); await shot('15-privacy'); await go('#/settings'); }
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#backup-out')]);
    assert.equal(download.suggestedFilename(), 'eventbook-backup-2026-12-01.json');
    backup = await download.path();
    const file = JSON.parse(fs.readFileSync(backup, 'utf8'));
    assert.deepEqual([file.format, file.accounts.map(a => a.h), Object.keys(file.edits).length >= 2], ['eventbook-backup', ['sample_idol', 'sample_actor'], true]);
    /* The photo chosen for a favourite is in the file: a small picture, as a data: address. */
    assert.deepEqual([Object.keys(file.pics), /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(file.pics.sample_actor), file.pics.sample_actor.length < 40000], [['sample_actor'], true, true]);
    const [all] = await Promise.all([page.waitForEvent('download'), page.click('#ics-all')]);
    assert.equal(((await fileOf(all)).match(/BEGIN:VEVENT/g) || []).length, 3);
    await page.click('#wipe');
    await Promise.all([page.waitForNavigation(), page.click('dialog.ask-box button[value="yes"]')]);
    await page.waitForSelector('.welcome h1');
    assert.equal(await page.evaluate(() => Object.keys(localStorage).filter(k => /eventbook/.test(k)).length), 0);
    net.off = true;                                                 // what comes back comes from the file, not from the readers
    await page.click('#agree');
    await page.waitForSelector('.hero h1');
    assert.equal(await page.locator('details.ev').count(), 0);
    await go('#/settings');
    await page.setInputFiles('#backup-file', backup);
    await page.click('dialog.ask-box button[value="yes"]');
    await go('#/calendar?d=2026-12-05');
    assert.deepEqual(await page.locator('#main details.ev h3').allInnerTexts(), ['直した題名']);
    assert.equal(await page.locator('#main details.ev .tags .hand').count(), 1);
    assert.equal(await text('#main details.ev .tags .cal'), 'カレンダー追加後に変更');      // handed over at 18:30, corrected to 19:00 since
    await page.click('#main details.ev summary');
    assert.match(await text('details.ev[open] .memo .text'), /^B列 12番\n[\s\S]*START 19:00/);      // the memo came back with it
    await go('#/favs');
    assert.equal(await page.locator('.idol').count(), 2);
    /* The favourite's photo came back with it. */
    assert.equal(await page.getAttribute('.idol.fav:has-text("森野さんぷる") .av', 'style'), 'background-image:url("' + file.pics.sample_actor + '")');
    net.off = false;
  });

  await step('a file that is not a backup is refused', async () => {
    const bad = backup.replace(/[^/\\]+$/, 'not-a-backup.json');
    fs.writeFileSync(bad, '{"accounts":[{"h":"evil"}]}');
    await go('#/settings');
    await page.setInputFiles('#backup-file', bad);
    await page.waitForSelector('.toast.on');
    assert.match(await text('.toast'), /読み込めません/);
    await go('#/favs');
    assert.equal(await page.locator('.idol').count(), 2);
  });

  await step('the calendar keeps the days gone by: an event that is over stays there, faint, with what was corrected in it; the other screens show what is to come', async () => {
    /* An event of the reader's own for tomorrow, beside the favourites' events. */
    await go('#/calendar?d=2026-12-02');
    await page.click('.adder .add-own');
    await page.fill('.ownbox input[name="title"]', 'あしたの予定');
    await page.click('.ownbox .save');
    await page.waitForFunction(() => (document.querySelector('.cal-day[data-day="2026-12-02"] .c') || {}).textContent === '1');
    assert.deepEqual(await page.locator('.cal-day.past .c').count(), 0);                           // nothing is over yet
    /* A week later the app is opened again: the favourites are read again, and what is over is not let go. */
    const before = net.asked.length;
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.clock.pauseAt(new Date('2026-12-08T03:00:00Z'));
    await page.reload();
    await page.waitForSelector('.hero h1');
    await page.waitForFunction(() => /最終更新/.test(document.getElementById('status').textContent));
    for (const until = Date.now() + 15e3; net.asked.length < before + 2 && Date.now() < until;) await page.waitForTimeout(200);
    assert.ok(net.asked.length >= before + 2, 'the favourites were read again');
    await page.waitForTimeout(600);
    /* Today's screen and the search have what is to come, and no more. */
    await go('#/');
    assert.equal(await text('.hero .date'), '2026年12月8日(火)');
    assert.equal(await page.locator('.days .day').first().getAttribute('data-day'), '2026-12-08');
    await go('#/search?q=' + encodeURIComponent('直した題名'));
    assert.equal(await page.locator('details.ev').count(), 0);
    await go('#/search?q=' + encodeURIComponent('あしたの予定'));
    assert.equal(await page.locator('details.ev').count(), 0);
    /* The calendar has the days gone by: the day's number of events and its round pictures, faint. */
    await go('#/calendar');
    const cell = day => page.locator(`.cal-day[data-day="${day}"]`).evaluate(d => [d.classList.contains('past'), (d.querySelector('.c') || {}).textContent || '', d.querySelectorAll('.marks .av').length,
      ...['.d', '.c', '.marks'].map(s => (d.querySelector(s) ? getComputedStyle(d.querySelector(s)).opacity : ''))]);
    assert.deepEqual(await cell('2026-12-05'), [true, '1', 2, '0.45', '0.45', '0.45']);
    assert.deepEqual(await cell('2026-12-02'), [true, '1', 0, '0.45', '0.45', '0.45']);
    assert.deepEqual((await cell('2026-12-08')).slice(0, 1).concat((await cell('2026-12-10')).slice(0, 2), (await cell('2026-12-10')).slice(3)), [false, false, '1', '1', '1', '1']);
    await shot('16-calendar-past');
    /* A day gone by, chosen: its events are listed, faint, with what was corrected by hand still in them. */
    await page.click('.cal-day[data-day="2026-12-05"]');
    assert.deepEqual([await page.locator('#main details.ev h3').allInnerTexts(), await text('#main .box .dayhead h3'), await text('.daysum .count'), await page.locator('#main details.ev .tags .hand').count()],
      [['直した題名'], '12月5日(土)', '1件', 1]);
    /* (faint too: the large round pictures under the calendar, of whose events were on that day) */
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#main .gone')].map(x => x.className.split(' ')[0] + ' ' + getComputedStyle(x).opacity)), ['dayfaces 0.6', 'daysum 0.6', 'gone 0.6']);
    await page.click('#main details.ev summary');
    assert.match(await text('details.ev[open] .memo .text'), /^B列 12番\n[\s\S]*START 19:00/);
    /* (It was handed to a calendar and corrected, before: both are still known of it.) */
    assert.deepEqual(await page.locator('details.ev[open] .edit .links .btn').allInnerTexts(), ['Googleカレンダーにもう一度追加 ↗', '編集', '非表示', '元に戻す']);
    await page.locator('#main .daysum').evaluate(el => el.scrollIntoView());
    await shot('16-past-day');
    /* A day with none says so, and no more; today and the days to come are not faint. */
    await page.click('.cal-day[data-day="2026-12-03"]');
    assert.deepEqual([await text('#main .empty'), await page.locator('#main .gone').count()], ['この日のイベントは見つかっていません', 2]);
    await page.click('.cal-day[data-day="2026-12-10"]');
    assert.deepEqual([await page.locator('#main details.ev h3').allInnerTexts(), await page.locator('#main .gone').count()], [['さんぷるの森'], 0]);
    /* An event of the reader's own that is over is there too, and can still be rewritten: it stays under its day. */
    await page.click('.cal-day[data-day="2026-12-02"]');
    assert.deepEqual(await page.locator('#main details.ev h3').allInnerTexts(), ['あしたの予定']);
    await page.click('#main details.ev summary');
    await page.click('details.ev[open] .edit .open');
    await page.fill('.edit input[name="title"]', 'すぎた予定');
    await page.click('.edit .save');
    await page.waitForFunction(() => [...document.querySelectorAll('#main details.ev h3')].some(x => x.textContent === 'すぎた予定'));
    assert.deepEqual([await page.locator('.cal-day.on').getAttribute('data-day'), await text('#main .box .dayhead h3'), await page.locator('#main .gone').count()], ['2026-12-02', '12月2日(水)', 2]);
    assert.doesNotMatch(await lastSaid(), /今日より前/);
    /* Kept on the device: there again when the app is opened once more. */
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.reload();
    await page.waitForSelector('.hero h1');
    await go('#/calendar');
    assert.deepEqual([(await cell('2026-12-05')).slice(0, 3), (await cell('2026-12-02')).slice(0, 2)], [[true, '1', 2], [true, '1']]);
  });

  await step('events are made one by hand under the memo of the opened event, and parted again; the list of events changed by hand has them', async () => {
    /* (The second favourite now announces something for the day of the first one's concert, under
       another name and with no place: nothing says that the two are one, and they are two events.) */
    POSTS.sample_actor.push({ id: '2003', at: '2026-12-07T03:00:00Z', text: '12月23日(水) クリスマス朗読会\n開演 19:00' });
    await go('#/account/sample_actor');
    await page.click('.rowbtns button:not(.rename)');
    await page.waitForFunction(() => [...document.querySelectorAll('#main details.ev h3')].some(x => x.textContent === 'クリスマス朗読会'));
    await go('#/calendar?d=2026-12-23');
    const day = async () => (await page.locator('#main details.ev').evaluateAll(l => l.map(d => [d.querySelector('h3').textContent, d.querySelectorAll('.who .av').length, (d.querySelector('.who span:not(.av)') || {}).textContent || '']))).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const cell = () => page.locator('.cal-day[data-day="2026-12-23"]').evaluate(d => [d.querySelector('.c').textContent, d.querySelectorAll('.marks .av').length]);
    assert.deepEqual([await day(), await cell(), await text('.daysum .count')], [[['ほしぞらの夜', 1, 'ほしぞらパレット'], ['クリスマス朗読会', 1, '森野さんぷる']], ['2', 2], '2件']);
    /* Whose events are on the day chosen: their round pictures, large (six times the small ones in the
       calendar's days), side by side right under the calendar, each with its name (the owner asked for
       it, 2026-12-02). A day pressed, they are seen without scrolling: above the bar at the foot. */
    const faces = () => page.locator('.dayfaces').evaluate(f => ({ hidden: f.hidden, who: [...f.querySelectorAll('.face')].map(x => x.querySelector('.n').textContent + ' ' + getComputedStyle(x.querySelector('.av')).width), after: f.previousElementSibling.className, label: f.getAttribute('aria-label') }));
    assert.deepEqual(await faces(), { hidden: false, who: ['ほしぞらパレット 72px', '森野さんぷる 72px'], after: 'cal', label: 'この日の予定のアカウント' });
    assert.equal(await page.locator('.cal-day[data-day="2026-12-23"] .marks .av').first().evaluate(a => getComputedStyle(a).width), '12px');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.click('.cal-day[data-day="2026-12-23"]');
    assert.ok(await page.evaluate(() => { const f = document.querySelector('.dayfaces').getBoundingClientRect(), bar = document.querySelector('.tabs').getBoundingClientRect(), top = document.querySelector('header, .top, .bar') ; return f.bottom <= bar.top && f.top >= 0; }));
    await shot('17-day-faces');
    /* A day with no event has none. */
    await page.click('.cal-day[data-day="2026-12-24"]');
    assert.equal((await faces()).hidden, true);
    await page.click('.cal-day[data-day="2026-12-23"]');
    /* The concert, opened, lists the day's other event under its memo, with a box to tick (the owner
       asked for it, 2026-12-02: events are chosen and made one with this one; and, the same day, there,
       under the memo, not among the fields of the editing). Ticked, the two are one at once: nothing is
       to be saved. */
    const open = async title => { if (!await page.locator(`#main details.ev[open]:has(h3:text-is("${title}"))`).count()) await page.click(`#main details.ev:has(h3:text-is("${title}")) summary`); };
    /* (an event that is alone on its day has no such list, and nothing stands in its place: under the memo come the buttons) */
    await page.click('.cal-day[data-day="2026-12-12"]');
    await page.click('#main details.ev summary');
    assert.deepEqual(await page.locator('details.ev[open] .edit').evaluate(b => [[...b.childNodes].map(c => c.nodeName + '.' + (c.className || '')), b.textContent.includes('null')]), [['DIV.links'], false]);
    await page.click('.cal-day[data-day="2026-12-23"]');
    const picks = () => page.locator('details.ev[open] .edit .joins .pick').evaluateAll(l => l.map(p => [p.textContent, p.querySelector('input').checked]));
    await open('ほしぞらの夜');
    assert.deepEqual([await text('details.ev[open] .edit .joins > span'), await picks()], ['この予定に統合', [['19:00 ・ クリスマス朗読会 ・ 森野さんぷる', false]]]);
    assert.deepEqual(await page.locator('details.ev[open] .edit .joins .pick input').evaluate(i => { const s = getComputedStyle(i); return [s.width, s.height]; }), ['20px', '20px']);
    /* (under the memo, above the buttons; and not among the editing's fields) */
    assert.deepEqual(await page.locator('details.ev[open] .body').evaluate(b => [...b.children].map(c => c.className).concat([...b.querySelector('.edit').children].map(c => c.className))), ['memo', 'edit', 'f wide joins', 'links']);
    await page.locator('details.ev[open] .edit .joins').scrollIntoViewIfNeeded();
    await shot('17-join-list');
    await page.click('details.ev[open] .edit .open');
    assert.equal(await page.locator('details.ev[open] .edit .joins').count(), 0);
    await page.click('details.ev[open] .edit .form .links .ghost');
    await page.check('details.ev[open] .edit .joins .pick input');
    await page.waitForFunction(() => document.querySelectorAll('#main details.ev').length === 1);
    assert.equal(await page.locator('#main details.ev[open]').count(), 1);                    // (the event stays open: what was done is seen)
    /* One event: the concert's name and place, and both accounts in it, each with its own words in the
       memo. Its row was not corrected, and is not marked so. */
    assert.deepEqual([await day(), await cell(), await text('.daysum .count'), await text('.daysum .names'), await text('#main details.ev .place'), await page.locator('#main details.ev .tags .hand').count()],
      [[['ほしぞらの夜', 2, 'ほしぞらパレット、森野さんぷる']], ['1', 2], '1件', 'ほしぞらパレット・森野さんぷる', '渋谷WWW・東京', 0]);
    assert.match(await text('details.ev[open] .memo .text'), /ほしぞらパレット（@sample_idol）[\s\S]*ほしぞらの夜[\s\S]*森野さんぷる（@sample_actor）[\s\S]*クリスマス朗読会/);
    await shot('17-joined');
    /* Kept on the device; and the opened event lists what was made one with it, ticked. Unticked, it
       is an event of its own again. */
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.reload();
    await page.waitForSelector('.hero h1');
    await go('#/calendar?d=2026-12-23');
    assert.deepEqual(await day(), [['ほしぞらの夜', 2, 'ほしぞらパレット、森野さんぷる']]);
    await open('ほしぞらの夜');
    assert.deepEqual(await picks(), [['19:00 ・ クリスマス朗読会 ・ 森野さんぷる', true]]);
    await page.uncheck('details.ev[open] .edit .joins .pick input');
    await page.waitForFunction(() => document.querySelectorAll('#main details.ev').length === 2);
    assert.deepEqual([await day(), await cell()], [[['ほしぞらの夜', 1, 'ほしぞらパレット'], ['クリスマス朗読会', 1, '森野さんぷる']], ['2', 2]]);
    /* Made one again, the other way round: the event that was opened is the one that stays. Corrected by
       hand afterwards, the one event is corrected; put away, it is put away whole. */
    for (const d of await page.locator('#main details.ev[open] summary').all()) await d.click();
    await open('クリスマス朗読会');
    assert.deepEqual(await picks(), [['19:00 ・ ほしぞらの夜 ・ 渋谷WWW ・ ほしぞらパレット', false]]);
    await page.check('details.ev[open] .edit .joins .pick input');
    await page.waitForFunction(() => document.querySelectorAll('#main details.ev').length === 1);
    assert.equal(await text('#main details.ev h3'), 'クリスマス朗読会');
    await page.click('details.ev[open] .edit .open');
    await page.fill('.edit input[name="title"]', 'クリスマスの会');
    await page.click('.edit .save');
    await page.waitForFunction(() => document.querySelector('#main details.ev h3').textContent === 'クリスマスの会');
    assert.deepEqual([await day(), await page.locator('#main details.ev .tags .hand').count()], [[['クリスマスの会', 2, 'ほしぞらパレット、森野さんぷる']], 1]);   // (who: in the order of the favourites, whoever's event it was made one with)
    await page.focus('#main details.ev summary');
    await page.keyboard.press('Delete');
    await page.waitForFunction(() => !document.querySelector('.cal-day[data-day="2026-12-23"] .c'));
    assert.equal(await page.locator('#main details.ev').count(), 0);
    /* The list of events changed by hand has all of it, each to be taken back apart: shown again, the
       event is one, corrected; parted there, it is two; the correction undone, the name is as it was read. */
    await go('#/edits');
    await page.click('.rowbtns .back-hidden');
    await page.click('dialog.ask-box button[value="yes"]');
    await page.waitForSelector('.idol.joined');
    assert.deepEqual([await page.locator('.sec h2').allInnerTexts(), await page.locator('.idol.joined .name').allInnerTexts(), await text('.idol.joined .handle'), await text('.idol.joined .btn')],
      [['直した予定', '統合した予定', '分けた予定'], ['ほしぞらの夜'], '12月23日(水)・「クリスマスの会」に統合', '統合を解除']);   // (what was unticked above stays parted, and is listed as such)
    await shot('17-edits-joined');
    await go('#/calendar?d=2026-12-23');
    assert.deepEqual(await day(), [['クリスマスの会', 2, 'ほしぞらパレット、森野さんぷる']]);
    await go('#/edits');
    await page.click('.idol.joined .btn');
    await page.waitForFunction(() => !document.querySelector('.idol.joined'));
    await go('#/calendar?d=2026-12-23');
    assert.deepEqual(await day(), [['ほしぞらの夜', 1, 'ほしぞらパレット'], ['クリスマスの会', 1, '森野さんぷる']]);
    await go('#/edits');
    await page.click('.idol.fixed:has-text("クリスマスの会") .btn');
    await go('#/calendar?d=2026-12-23');
    assert.deepEqual(await day(), [['ほしぞらの夜', 1, 'ほしぞらパレット'], ['クリスマス朗読会', 1, '森野さんぷる']]);
  });

  await step("a group is set up among the favourites: what a member announces for the day of the group's event is that event; what it does alone stands by itself", async () => {
    const day = async () => (await page.locator('#main details.ev').evaluateAll(l => l.map(d => [d.querySelector('h3').textContent, d.querySelectorAll('.who .av').length, (d.querySelector('.who span:not(.av)') || {}).textContent || '']))).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const row = h => `.idol.fav:has(a.main[href="#/account/${h}"])`;
    /* (What was parted by hand in the step before is left to the rules again, in the list of events changed by hand.) */
    await go('#/edits');
    assert.deepEqual([await page.locator('.idol.apart .name').allInnerTexts(), await text('.idol.apart .btn')], [['クリスマス朗読会'], '元に戻す']);
    await page.click('.idol.apart .btn');
    await page.waitForFunction(() => !document.querySelector('.idol.apart'));
    await go('#/calendar?d=2026-12-23');
    assert.deepEqual(await day(), [['ほしぞらの夜', 1, 'ほしぞらパレット'], ['クリスマス朗読会', 1, '森野さんぷる']]);   // two accounts, two wordings, one of them with no place: two events
    /* The favourites have a button for the groups (the owner asked for it, 2026-12-02). In its box the
       group's own account is chosen, and the other favourites are ticked as its members. */
    await go('#/favs');
    assert.equal(await text('.favsec .groups'), 'グループ設定');
    await page.click('.favsec .groups');
    await page.waitForSelector('dialog.form-box[open]');
    const members = () => page.locator('dialog.form-box .members .pick').evaluateAll(l => l.map(p => [p.querySelector('span:last-child').textContent, p.querySelector('input').checked, p.querySelector('input').disabled]));
    assert.deepEqual([await text('dialog.form-box h2'), await page.locator('dialog.form-box .groups > .main > span').allInnerTexts(), await page.locator('dialog.form-box select option').allInnerTexts(), await page.locator('dialog.form-box .members').isVisible(), await page.locator('dialog.form-box .links .btn').allInnerTexts()],
      ['グループ設定', ['グループのアカウント'], ['（選ぶ）', 'ほしぞらパレット（@sample_idol）', '森野さんぷる（@sample_actor）', '新しく入力'], false, ['戻る', '保存']]);
    await page.selectOption('dialog.form-box select', 'sample_idol');
    assert.deepEqual([await text('dialog.form-box .members > span'), await members()], ['メンバー', [['森野さんぷる', false, false]]]);
    await page.check('dialog.form-box .members .pick input');
    await shot('18-groups-box');
    /* (nothing is kept before the box is saved) */
    await page.click('dialog.form-box button[value="no"]');
    await page.waitForFunction(() => !document.querySelector('dialog.form-box'));
    assert.doesNotMatch(await text(row('sample_actor') + ' .handle'), /メンバー/);
    await page.click('.favsec .groups');
    await page.waitForSelector('dialog.form-box[open]');
    await page.selectOption('dialog.form-box select', 'sample_idol');
    await page.check('dialog.form-box .members .pick input');
    await page.click('dialog.form-box .save');
    await page.waitForFunction(() => !document.querySelector('dialog.form-box'));
    /* The favourites say who is in which group. */
    assert.deepEqual([(await text(row('sample_actor') + ' .handle')).replace(/^.*・/, ''), (await text(row('sample_idol') + ' .handle')).replace(/^.*・/, '')], ['ほしぞらパレット のメンバー', 'グループ（メンバー1人）']);
    await shot('18-groups-favourites');
    /* The day of the group's concert: what the member announced for it (another name, no place, the same
       time) is the group's event, under the group's name and place, with both of them in it. */
    await go('#/calendar?d=2026-12-23');
    assert.deepEqual([await day(), await text('#main details.ev .place'), await text('.daysum .count')], [[['ほしぞらの夜', 2, 'ほしぞらパレット、森野さんぷる']], '渋谷WWW・東京', '1件']);   // (who: the groups' own accounts first, then the accounts, as the favourites' screen lists them)
    await page.click('#main details.ev summary');
    assert.match(await text('details.ev[open] .memo .text'), /ほしぞらの夜[\s\S]*クリスマス朗読会/);
    await shot('18-group-event');
    /* What the member does alone stands by itself: its play, on days on which the group has nothing. */
    await page.click('.cal-day[data-day="2026-12-12"]');
    assert.deepEqual(await day(), [['さんぷるの森', 1, '森野さんぷる']]);
    /* Where the rules take for the group's what the member does alone, the reader says otherwise: its
       announcement is listed in the opened event, under the memo, ticked; unticked, it is parted and
       stays so. The group's event still has its members in it. */
    await page.click('.cal-day[data-day="2026-12-23"]');
    await page.click('#main details.ev:has(h3:text-is("ほしぞらの夜")) summary');
    assert.deepEqual(await page.locator('details.ev[open] .edit .joins .pick').evaluateAll(l => l.map(p => [p.textContent, p.querySelector('input').checked])), [['19:00 ・ クリスマス朗読会 ・ 森野さんぷる', true]]);
    await page.uncheck('details.ev[open] .edit .joins .pick input');
    await page.waitForFunction(() => document.querySelectorAll('#main details.ev').length === 2);
    assert.deepEqual(await day(), [['ほしぞらの夜', 2, 'ほしぞらパレット、森野さんぷる'], ['クリスマス朗読会', 1, '森野さんぷる']]);
    /* Kept on the device, the group and what was parted; left to the rules again, it is the group's event once more. */
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.reload();
    await page.waitForSelector('.hero h1');
    await go('#/calendar?d=2026-12-23');
    assert.equal((await day()).length, 2);
    await go('#/edits');
    await page.click('.idol.apart .btn');
    await page.waitForFunction(() => !document.querySelector('.idol.apart'));
    await go('#/calendar?d=2026-12-23');
    assert.deepEqual(await day(), [['ほしぞらの夜', 2, 'ほしぞらパレット、森野さんぷる']]);
    /* The group's own account put out of sight: the member's announcement stands by itself, as any favourite's. */
    await go('#/favs');
    await page.click(row('sample_idol') + ' .sight');
    await go('#/calendar?d=2026-12-23');
    assert.deepEqual(await day(), [['クリスマス朗読会', 1, '森野さんぷる']]);
    await go('#/favs');
    await page.click(row('sample_idol') + ' .sight');
    /* The box again: the group as it is kept; the member unticked, the group is no group any more. */
    await page.click('.favsec .groups');
    await page.waitForSelector('dialog.form-box[open]');
    assert.deepEqual([await page.inputValue('dialog.form-box select'), await members()], ['sample_idol', [['森野さんぷる', true, false]]]);
    await page.selectOption('dialog.form-box select', 'sample_actor');
    assert.deepEqual(await members(), [['ほしぞらパレット', false, true]]);                    // a group's own account is no member of another
    await page.selectOption('dialog.form-box select', 'sample_idol');
    await page.uncheck('dialog.form-box .members .pick input');
    await page.click('dialog.form-box .save');
    await page.waitForFunction(() => !document.querySelector('dialog.form-box'));
    assert.doesNotMatch((await text(row('sample_actor') + ' .handle')) + (await text(row('sample_idol') + ' .handle')), /メンバー|グループ/);
    await go('#/calendar?d=2026-12-23');
    assert.deepEqual(await day(), [['ほしぞらの夜', 1, 'ほしぞらパレット'], ['クリスマス朗読会', 1, '森野さんぷる']]);
  });

  await step("a favourite's group is set by itself from what the accounts say of themselves on X; the reader's own choice stays", async () => {
    await page.clock.resume();
    const day = async () => (await page.locator('#main details.ev').evaluateAll(l => l.map(d => [d.querySelector('h3').textContent, d.querySelectorAll('.who .av').length, (d.querySelector('.who span:not(.av)') || {}).textContent || '']))).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const row = h => `.idol.fav:has(a.main[href="#/account/${h}"])`;
    const says = async h => (await text(row(h) + ' .handle')).replace(/^.*・/, '');
    const readAll = async () => {
      const before = net.asked.length;
      await go('#/favs');
      await page.clock.fastForward(20e3);                                            // (an account read a moment ago is not read again at once)
      await page.click('.rowbtns button:has-text("すべて更新")');
      await page.waitForFunction(() => !document.querySelector('#reload.spin'));
      return net.asked.slice(before).filter(x => x.startsWith('api.fxtwitter.com'));
    };
    /* A member of the group, with an account of its own: its name on X carries the group's name, and its
       own words there name the group's account. Kept as a favourite, it is a member of the group at once
       (the owner asked for it, 2026-12-02): nothing is set by hand, and nobody is asked anything more. */
    NAMES.sample_sora = 'そらの（ほしぞらパレット）';
    ABOUT.sample_sora = 'ほしぞらパレット（@sample_idol）青色担当';
    POSTS.sample_sora = [{ id: '5001', at: '2026-12-07T04:00:00Z', text: '12月23日(水) みんな来てね！\n19:00〜' }];
    const before = net.asked.length;
    await go('#/add?q=' + encodeURIComponent('@sample_sora'));
    await page.waitForSelector('.result .rowbtns button');
    await page.click('.result .rowbtns button');
    await go('#/favs');
    assert.deepEqual([await says('sample_sora'), await says('sample_idol'), net.asked.slice(before).filter(x => !x.includes('sample_sora'))], ['ほしぞらパレット のメンバー', 'グループ（メンバー1人）', []]);
    await shot('19-group-by-itself');
    /* What it announces for the day of the group's concert is the group's event. */
    await go('#/calendar?d=2026-12-23');
    assert.deepEqual(await day(), [['ほしぞらの夜', 2, 'ほしぞらパレット、そらの（ほしぞらパレット）'], ['クリスマス朗読会', 1, '森野さんぷる']]);
    /* An account the reader took out of the group by hand (the step before) is not put back, whatever
       it says of itself on X now. */
    ABOUT.sample_actor = '俳優。ほしぞらパレット（@sample_idol）にも出演';
    assert.equal((await readAll()).length >= 3, true);
    assert.doesNotMatch(await text(row('sample_actor') + ' .handle'), /メンバー/);
    /* It is the reader's to change afterwards, in the same box: unticked there, the member is in no group,
       and stays so when its account is read again; ticked again, it is a member as before. */
    const members = () => page.locator('dialog.form-box .members .pick').evaluateAll(l => l.map(p => [p.querySelector('span:last-child').textContent, p.querySelector('input').checked]));
    const tick = async (name, on) => {
      await go('#/favs');
      await page.click('.favsec .groups');
      await page.waitForSelector('dialog.form-box[open]');
      await page.selectOption('dialog.form-box select', 'sample_idol');
      const had = await members();
      await page.locator(`dialog.form-box .members .pick:has(span:text-is("${name}")) input`).setChecked(on);
      await page.click('dialog.form-box .save');
      await page.waitForFunction(() => !document.querySelector('dialog.form-box'));
      return had;
    };
    assert.deepEqual(await tick('そらの（ほしぞらパレット）', false), [['森野さんぷる', false], ['そらの（ほしぞらパレット）', true]]);
    assert.doesNotMatch((await text(row('sample_sora') + ' .handle')) + (await text(row('sample_idol') + ' .handle')), /メンバー|グループ/);
    await readAll();
    assert.doesNotMatch(await text(row('sample_sora') + ' .handle'), /メンバー/);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.reload();
    await page.waitForSelector('.hero h1');
    await readAll();
    assert.doesNotMatch(await text(row('sample_sora') + ' .handle'), /メンバー/);            // kept on the device, also that it was taken out
    await tick('そらの（ほしぞらパレット）', true);
    assert.equal(await says('sample_sora'), 'ほしぞらパレット のメンバー');
    /* The other way round: a member kept as a favourite before its group's own account is. Nothing is
       set, and nobody is asked about the account its words name; when the group's own account is kept
       too, the member is found. */
    const keepIt = async h => {
      await go('#/add?q=' + encodeURIComponent('@' + h));
      await page.waitForSelector('.result .rowbtns button');
      await page.click('.result .rowbtns button');
      await go('#/favs');
      await page.waitForSelector(row(h));
    };
    NAMES.sample_luna = 'るな'; ABOUT.sample_luna = 'つきのひかり @sample_moon 所属';
    POSTS.sample_luna = [{ id: '6001', at: '2026-12-07T05:00:00Z', text: '12月26日(土) 見にきてね\n18:00〜' }];
    NAMES.sample_moon = 'つきのひかり【公式】'; ABOUT.sample_moon = '';
    POSTS.sample_moon = [{ id: '7001', at: '2026-12-07T06:00:00Z', text: '12月26日(土) 定期公演「つきのひかりの夜」\n会場：サンプルホール\n開演 18:00' }];
    const asked = net.asked.length;
    await keepIt('sample_luna');
    assert.doesNotMatch(await text(row('sample_luna') + ' .handle'), /メンバー/);
    assert.deepEqual(net.asked.slice(asked).filter(x => x.includes('sample_moon')), []);
    await keepIt('sample_moon');
    assert.deepEqual([await says('sample_luna'), await says('sample_moon'), await says('sample_sora')], ['つきのひかり【公式】 のメンバー', 'グループ（メンバー1人）', 'ほしぞらパレット のメンバー']);
    await go('#/calendar?d=2026-12-26');
    assert.deepEqual(await day(), [['つきのひかりの夜', 2, 'つきのひかり【公式】、るな']]);
    /* (the favourites as they were before this: the accounts kept here are taken out again) */
    await go('#/favs');
    for (const h of ['sample_luna', 'sample_moon', 'sample_sora']) {
      await page.click(row(h) + ' .rm:not(.rename)');
      await page.click('dialog.ask-box button[value="yes"]');
      await page.waitForFunction(x => !document.querySelector(`.idol.fav a.main[href="#/account/${x}"]`), h);
    }
    assert.deepEqual([await page.locator('.idol.fav .name').allInnerTexts(), (await text(row('sample_idol') + ' .handle')).includes('グループ')], [['ほしぞらパレット', '森野さんぷる'], false]);
  });

  await step("a group is made by the reader too: its own account need not be an account of X; it is typed in the box, and kept among the favourites", async () => {
    const day = async () => (await page.locator('#main details.ev').evaluateAll(l => l.map(d => [d.querySelector('h3').textContent, d.querySelectorAll('.who .av').length, (d.querySelector('.who span:not(.av)') || {}).textContent || '']))).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const row = h => `.idol.fav:has(a.main[href="#/account/${h}"])`;
    const members = () => page.locator('dialog.form-box .members .pick').evaluateAll(l => l.map(p => [p.querySelector('span:last-child').textContent, p.querySelector('input').checked]));
    const before = net.asked.length;
    await go('#/favs');
    await page.click('.favsec .groups');
    await page.waitForSelector('dialog.form-box[open]');
    /* The last choice makes a group by its name (the owner asked for it, 2026-12-02): a field for the name, and every favourite to tick. */
    assert.deepEqual([await page.locator('dialog.form-box select option').allInnerTexts(), await page.locator('dialog.form-box .who-new').isVisible()], [['（選ぶ）', 'ほしぞらパレット（@sample_idol）', '森野さんぷる（@sample_actor）', '新しく入力'], false]);
    await page.selectOption('dialog.form-box select', { label: '新しく入力' });
    assert.deepEqual([await page.locator('dialog.form-box .who-new').isVisible(), await page.getAttribute('dialog.form-box .who-new', 'placeholder'), await members()], [true, 'グループ名', [['ほしぞらパレット', false], ['森野さんぷる', false]]]);
    /* Members ticked and no name: the box says so, in the box, and stays; nothing is kept. */
    await page.check('dialog.form-box .members .pick:has(span:text-is("森野さんぷる")) input');
    await page.click('dialog.form-box .save');
    assert.deepEqual([await page.locator('dialog.form-box[open]').count(), await text('dialog.form-box .said'), await members(), await page.locator('.toast.on').count()], [1, 'グループ名を入れてください。', [['ほしぞらパレット', false], ['森野さんぷる', true]], 0]);
    await page.fill('dialog.form-box .who-new', 'ほしもり座');
    assert.equal(await page.locator('dialog.form-box .said').isVisible(), false);
    await shot('20-group-of-ones-own');
    await page.click('dialog.form-box .save');
    await page.waitForFunction(() => !document.querySelector('dialog.form-box'));
    /* The group is among the favourites, as an account of the reader's own; nobody was asked about it. */
    const made = '.idol.fav:has(.name:text-is("ほしもり座"))';
    const hdl = (await page.getAttribute(made + ' a.main', 'href')).split('/').pop();
    assert.match(hdl, /^me_[0-9a-z]{1,12}$/);
    assert.deepEqual([(await text('.hero .count')).replace(/\s+/g, ''), await text(made + ' .handle'), (await text(row('sample_actor') + ' .handle')).replace(/^.*・/, ''), net.asked.slice(before)], ['3', '自分で追加・グループ（メンバー1人）', 'ほしもり座 のメンバー', []]);
    /* It is chosen like the others from then on (it has no @name); one more member is ticked. */
    await page.click('.favsec .groups');
    await page.waitForSelector('dialog.form-box[open]');
    assert.deepEqual([await page.inputValue('dialog.form-box select'), await page.locator('dialog.form-box select option').allInnerTexts(), await members()],
      [hdl, ['（選ぶ）', 'ほしぞらパレット（@sample_idol）', '森野さんぷる（@sample_actor）', 'ほしもり座', '新しく入力'], [['ほしぞらパレット', false], ['森野さんぷる', true]]]);
    await page.check('dialog.form-box .members .pick:has(span:text-is("ほしぞらパレット")) input');
    await page.click('dialog.form-box .save');
    await page.waitForFunction(() => !document.querySelector('dialog.form-box'));
    assert.equal(await text(made + ' .handle'), '自分で追加・グループ（メンバー2人）');
    /* What its members announce for the same day is one event among themselves (two wordings, one of them
       with no place: two events until now). */
    await go('#/calendar?d=2026-12-23');
    assert.deepEqual(await day(), [['ほしぞらの夜', 2, 'ほしぞらパレット、森野さんぷる']]);
    /* An event written in for the group has its members in it. */
    await page.click('.cal-day[data-day="2026-12-24"]');
    await page.click('.adder .add-own');
    await page.fill('.ownbox input[name="title"]', 'ほしもり座の集まり');
    await page.selectOption('.ownbox select[name="account"]', hdl);
    await page.click('.ownbox .save');
    await page.waitForSelector('details.ev[open] .tags .own');
    assert.deepEqual([await page.locator('details.ev[open] .who .av').count(), await text('.daysum .names')], [3, 'ほしもり座・ほしぞらパレット・森野さんぷる']);
    /* Kept on the device; the group taken out of the favourites, its members are members of nothing, and
       the day's two announcements are two events again. */
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.reload();
    await page.waitForSelector('.hero h1');
    await go('#/favs');
    assert.equal(await text(made + ' .handle'), '自分で追加・グループ（メンバー2人）');
    await page.click(made + ' .rm:not(.rename)');
    await page.click('dialog.ask-box button[value="yes"]');
    await page.waitForFunction(() => document.querySelectorAll('.idol.fav').length === 2);
    assert.doesNotMatch((await text(row('sample_actor') + ' .handle')) + (await text(row('sample_idol') + ' .handle')), /メンバー|グループ/);
    await go('#/calendar?d=2026-12-23');
    assert.equal((await day()).length, 2);
    assert.deepEqual(net.asked.slice(before).filter(x => x.includes(hdl)), []);
  });

  await step("the favourites are put in the reader's order, and listed apart from the groups; who stands first in an event and on a day follows that order", async () => {
    const names = sel => page.locator(sel + ' .idol.fav .name').allInnerTexts();
    const row = h => `.idol.fav[data-h="${h}"]`;
    /* (which of a day's round pictures is a photo: 森野さんぷる has one, ほしぞらパレット has none) */
    const marks = () => page.locator('.cal-day[data-day="2026-12-13"] .marks .av').evaluateAll(l => l.map(a => a.classList.contains('photo')));
    const who = async () => { await go('#/calendar?d=2026-12-13'); return [await text('#main details.ev:has(h3:text-is("サンプル合同祭")) .who span:not(.av)'), await text('.daysum .names'), await marks()]; };
    /* A day on which both favourites have an event of their own, and one they announce together. */
    POSTS.sample_idol.push({ id: '1010', at: '2026-12-07T07:00:00Z', text: '12/13(日)『サンプル合同祭』\n会場：サンプルホール\n開演 15:00' });
    POSTS.sample_actor.push({ id: '2010', at: '2026-12-07T08:00:00Z', text: '12/13(日)『サンプル合同祭』\n会場：サンプルホール\n開演 15:00' });
    await go('#/favs');
    await page.clock.fastForward(20e3);
    await page.click('.rowbtns button:has-text("すべて更新")');
    await page.waitForFunction(() => !document.querySelector('#reload.spin'));
    /* (The member the reader put into a group by hand in the step before is found again by itself, by
       what it says of itself on X, once that group is gone: it is taken out by hand, and stays out.) */
    if (await page.locator('.grouplist').count()) {
      await page.click('.favsec .groups');
      await page.waitForSelector('dialog.form-box[open]');
      await page.uncheck('dialog.form-box .members .pick input:checked');
      await page.click('dialog.form-box .save');
      await page.waitForFunction(() => !document.querySelector('dialog.form-box'));
    }
    assert.deepEqual([await names('.favlist'), await page.locator('.grouplist').count(), await page.getAttribute('.favhead .sort', 'aria-label'), await page.getAttribute('.favhead .sort', 'aria-pressed')], [['ほしぞらパレット', '森野さんぷる'], 0, '並べ替え', 'false']);
    assert.deepEqual(await who(), ['ほしぞらパレット、森野さんぷる', 'ほしぞらパレット・森野さんぷる', [false, true]]);
    /* The way to add an account and the button for the order stand at the top of the screen, above the
       lists (the owner asked for it, 2026-12-02); the button for the order is a small one with three
       lines and no word. The buttons at the foot are the others. */
    await go('#/favs');
    assert.deepEqual(await page.evaluate(() => { const top = document.querySelector('.favtop'), box = document.querySelector('.favlist, .grouplist'); return [[...top.children].map(c => c.tagName + (c.getAttribute('href') || '') + ':' + c.textContent.trim()), !!(top.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING), [...document.querySelectorAll('.rowbtns .btn')].map(b => b.textContent)]; }),
      [['A#/add:＋ アカウントを追加'], true, ['すべて更新', '一覧を共有']]);
    /* (the small button: on the heading's own line, at its right end; three lines, no word) */
    assert.deepEqual(await page.locator('.favhead .sort').evaluate(b => { const r = b.getBoundingClientRect(), h1 = document.querySelector('.favhead h1').getBoundingClientRect(), main = document.querySelector('#main').getBoundingClientRect(), pad = parseFloat(getComputedStyle(document.querySelector('#main')).paddingRight) || 0;
      return [r.width, r.height, b.textContent, b.querySelectorAll('svg path').length >= 1, r.top < h1.bottom && r.bottom > h1.top, r.left > h1.left, Math.abs(r.right - (main.right - pad)) <= 1]; }), [44, 44, '', true, true, true, true]);
    /* 「並べ替え」: each row has three buttons in the place of its others (to the top, up, down), is no
       way to the account's screen, and moves among its like; one that would move nothing is not to be pressed. */
    await go('#/favs');
    await page.click('.favhead .sort');
    const buttons = h => page.locator(row(h) + ' .move').evaluateAll(l => l.map(b => [b.className.replace('rm move ', ''), b.getAttribute('aria-label'), b.disabled]));
    assert.deepEqual([await page.getAttribute('.favhead .sort', 'aria-label'), await page.getAttribute('.favhead .sort', 'aria-pressed'), await page.locator('.idol.fav.sorting').count(), await page.locator('.idol.fav a.main, .idol.fav .sight, .idol.fav .rename').count()], ['完了', 'true', 2, 0]);
    assert.deepEqual(await buttons('sample_idol'), [['top', 'ほしぞらパレット を先頭へ', true], ['up', 'ほしぞらパレット を上へ', true], ['down', 'ほしぞらパレット を下へ', false]]);
    assert.deepEqual((await buttons('sample_actor')).map(b => b[2]), [false, false, true]);
    await page.click(row('sample_actor') + ' .move.up');
    assert.deepEqual([await names('.favlist'), await page.evaluate(() => (document.activeElement.closest('.idol.fav') || {}).dataset.h)], [['森野さんぷる', 'ほしぞらパレット'], 'sample_actor']);
    await page.click(row('sample_idol') + ' .move.top');
    assert.deepEqual(await names('.favlist'), ['ほしぞらパレット', '森野さんぷる']);
    await page.click(row('sample_idol') + ' .move.down');
    assert.deepEqual(await names('.favlist'), ['森野さんぷる', 'ほしぞらパレット']);
    await shot('21-favourites-in-order');
    await page.click('.favhead .sort');
    assert.deepEqual([await page.getAttribute('.favhead .sort', 'aria-label'), await page.locator('.idol.fav.sorting').count(), await page.locator('.idol.fav a.main').count(), await names('.favlist')], ['並べ替え', 0, 2, ['森野さんぷる', 'ほしぞらパレット']]);
    /* The reader's first favourite stands first: in the event they announce together, in the day at a
       glance, among the day's round pictures in the calendar, and in today's list of the favourites. */
    assert.deepEqual(await who(), ['森野さんぷる、ほしぞらパレット', '森野さんぷる・ほしぞらパレット', [true, false]]);
    await go('#/');
    assert.deepEqual(await page.locator('.homefoot .chips .chip.fav a').evaluateAll(l => l.map(a => a.firstChild.textContent)), ['森野さんぷる', 'ほしぞらパレット']);
    /* Kept on the device; and the rows are rows again when the screen is opened anew. */
    await go('#/favs');
    await page.click('.favhead .sort');
    await go('#/');
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.reload();
    await page.waitForSelector('.hero h1');
    await go('#/favs');
    assert.deepEqual([await names('.favlist'), await page.locator('.idol.fav.sorting').count()], [['森野さんぷる', 'ほしぞらパレット'], 0]);
    /* A group's own account is listed above the accounts, each list under a heading of its own (the
       owner, 2026-12-02: 「グループを上にして」); in an event it stands before them. */
    await page.click('.favsec .groups');
    await page.waitForSelector('dialog.form-box[open]');
    await page.selectOption('dialog.form-box select', 'sample_idol');
    await page.check('dialog.form-box .members .pick input');
    await page.click('dialog.form-box .save');
    await page.waitForFunction(() => !document.querySelector('dialog.form-box'));
    assert.deepEqual([await names('.favlist'), await page.locator('#main .sec h2').allInnerTexts(), await names('.grouplist'), (await text('.hero .count')).replace(/\s+/g, '').replace('/100', '')], [['森野さんぷる'], ['グループ', 'アカウント'], ['ほしぞらパレット'], '2']);
    assert.deepEqual(await page.locator('#main .sec, #main .box').evaluateAll(l => l.map(x => (x.classList.contains('sec') ? x.querySelector('h2').textContent : x.className.replace('box ', '')))), ['グループ', 'grouplist', 'アカウント', 'favlist']);
    /* The button that sets the groups up stands at the right end of the line of the heading 「グループ」
       (the owner asked for it, 2026-12-02); the buttons at the foot are the two others. */
    assert.deepEqual(await page.locator('.favsec').evaluate(sec => { const b = sec.querySelector('.groups').getBoundingClientRect(), h2 = sec.querySelector('h2').getBoundingClientRect(), r = sec.getBoundingClientRect();
      return [sec.querySelector('.groups').textContent, b.top < h2.bottom && b.bottom > h2.top, Math.abs(b.right - r.right) <= 1, b.left > h2.right, [...document.querySelectorAll('.rowbtns .btn')].map(x => x.textContent)]; }), ['グループ設定', true, true, true, ['すべて更新', '一覧を共有']]);
    await shot('21-favourites-and-groups');
    await page.click('.favhead .sort');
    assert.deepEqual([(await buttons('sample_actor')).map(b => b[2]), (await buttons('sample_idol')).map(b => b[2])], [[true, true, true], [true, true, true]]);   // one of its like: nowhere to move
    await page.click('.favhead .sort');
    assert.equal((await who())[0], 'ほしぞらパレット、森野さんぷる');
    await go('#/');
    assert.deepEqual(await page.locator('.homefoot .chips .chip.fav a').evaluateAll(l => l.map(a => a.firstChild.textContent)), ['ほしぞらパレット', '森野さんぷる']);
    /* (as it was before this: no group, and the favourites in the order they were kept in) */
    await go('#/favs');
    await page.click('.favsec .groups');
    await page.waitForSelector('dialog.form-box[open]');
    await page.uncheck('dialog.form-box .members .pick input');
    await page.click('dialog.form-box .save');
    await page.waitForFunction(() => !document.querySelector('dialog.form-box'));
    await page.click('.favhead .sort');
    await page.click(row('sample_idol') + ' .move.top');
    await page.click('.favhead .sort');
    assert.deepEqual([await names('.favlist'), await page.locator('.grouplist').count()], [['ほしぞらパレット', '森野さんぷる'], 0]);
  });

  await step('a notice that quotes an announcement changes its event; the settings read everything anew', async () => {
    const ev = '#main details.ev:has(h3:text-is("ほしぞらの夜"))';
    const seen = async () => [(await text(ev + ' .time')).replace(/\s+/g, ''), await page.locator(ev + ' .tags .note-change').allInnerTexts()];
    const again = async () => { await go('#/favs'); await page.clock.fastForward(20e3); await page.click('.rowbtns button:has-text("すべて更新")'); await page.waitForFunction(() => !document.querySelector('#reload.spin')); await go('#/calendar?d=2026-12-23'); await page.waitForSelector(ev); };
    await go('#/calendar?d=2026-12-23');
    assert.deepEqual(await seen(), ['19:00開始', []]);
    /* The account says, quoting its announcement of the concert, that it begins later (the owner asked
       for such notices to be followed, 2026-12-02): the event has the new times, is marked, and has
       the notice's words under the announcement's in its memo. */
    POSTS.sample_idol.push({ id: '1090', at: '2026-12-08T01:00:00Z', text: '【開演時間変更のお知らせ】\n開場 19:00 / 開演 19:30 に変更となりました。', quote: '1002' });
    await again();
    assert.deepEqual(await seen(), ['19:30開始', ['変更あり']]);
    await page.click(ev + ' summary');
    assert.match(await text('details.ev[open] .memo .text'), /開場 18:30 \/ 開演 19:00[\s\S]*【変更のお知らせ】\n【開演時間変更のお知らせ】\n開場 19:00 \/ 開演 19:30 に変更となりました。/);
    await shot('21-notice');
    /* The notice taken back on X: the event is as its announcement says again. */
    POSTS.sample_idol.pop();
    await again();
    assert.deepEqual(await seen(), ['19:00開始', []]);
    /* The settings have a button that reads everything anew (the owner asked for it, 2026-12-02): every
       favourite of X now, though it was read a moment ago, and as far back as a first read. */
    await go('#/settings');
    if (!await page.locator('#set-data[open]').count()) await page.click('#set-data > summary');
    assert.equal(await text('#set-data #anew'), '全更新');
    const asked = net.asked.length;
    await page.click('#set-data #anew');
    await page.waitForFunction(() => document.querySelector('#reload.spin'));
    await page.waitForFunction(() => !document.querySelector('#reload.spin'));
    const count = h => net.asked.slice(asked).filter(a => a === `api.fxtwitter.com/2/profile/${h}/statuses`).length;
    assert.deepEqual([count('sample_idol'), count('sample_actor')], [2, 2]);
  });

  await step('a plan told in passing is an event of its own; a time told from the time of the post says 「推測」', async () => {
    /* The owner asked for it (2026-12-03), with posts like these: a time and a word; and no time at all,
       when the time is told from the time of the post (the next half hour, a quarter of an hour on at least). */
    const now = await page.evaluate(() => Date.now()), jst = ms => new Date(ms + 9 * 3600e3).toISOString();
    const posted = now - 60e3, mins = Number(jst(posted).slice(11, 13)) * 60 + Number(jst(posted).slice(14, 16)), m = Math.ceil((mins + 15) / 30) * 30;
    const guess = jst(Date.parse(jst(posted).slice(0, 10) + 'T00:00:00Z') - 9 * 3600e3 + m * 60e3), day = guess.slice(0, 10), clock = guess.slice(11, 16);
    const refresh = async () => { await go('#/favs'); await page.clock.fastForward(20e3); await page.click('.rowbtns button:has-text("すべて更新")'); await page.waitForFunction(() => !document.querySelector('#reload.spin')); await go('#/calendar?d=' + day); };
    const row = name => `#main details.ev:has(h3:text-is("${name}"))`, under = async name => (await text(row(name) + ' .time')).replace(/\s+/g, '');
    await go('#/calendar?d=' + day);
    const before = await page.locator('#main details.ev').count();
    POSTS.sample_idol.push({ id: '1095', at: new Date(posted).toISOString(), text: 'お腹すいた。カップ麺食べる（テスト9）' }, { id: '1096', at: new Date(posted + 20e3).toISOString(), text: '23:59 夜食（テスト）' });
    await refresh();
    /* Two events more on the day, each by itself: the one with no time says 「推測」 under the time that
       was told for it, the one with its time says 「開始」. */
    assert.equal(await page.locator('#main details.ev').count(), before + (day === jst(posted).slice(0, 10) ? 2 : 1));
    assert.equal(await under('カップ麺食べる'), clock + '推測');
    if (day === jst(posted).slice(0, 10)) assert.equal(await under('夜食'), '23:59開始');
    /* Opened: the post's words are its memo, and Google Calendar is told that the time is a guess. */
    await page.click(row('カップ麺食べる') + ' summary');
    assert.equal(await text('details.ev[open] .memo .text'), 'お腹すいた。カップ麺食べる（テスト9）');
    assert.match(decodeURIComponent(await page.locator('details.ev[open] .gcal').getAttribute('href')), new RegExp('推測[ +]' + clock));
    await shot('22-plan');
    /* The time written by the reader: it is no guess any more. */
    await page.click('details.ev[open] .edit .open');
    await page.fill('details.ev[open] input[name="start"]', '22:15');
    await page.click('details.ev[open] .save');
    await page.waitForFunction(() => [...document.querySelectorAll('#main details.ev .time')].some(x => x.textContent.replace(/\s+/g, '') === '22:15開始'));
    assert.equal(await under('カップ麺食べる'), '22:15開始');
    /* The correction taken back: it is a guess again. (The two posts are taken away again; what was read
       of them stays until its day is over, as an announcement that has moved down the account's page does.) */
    if (!await page.locator('details.ev[open]').count()) await page.click(row('カップ麺食べる') + ' summary');
    await page.click('details.ev[open] .edit .undo');
    await page.waitForFunction(c => [...document.querySelectorAll('#main details.ev .time')].some(x => x.textContent.replace(/\s+/g, '') === c + '推測'), clock);
    POSTS.sample_idol.splice(-2);
  });

  await step("an event whose end has passed leaves today's screen by itself; the calendar keeps all of today, not faint, and the day gone by faint", async () => {
    /* The owner asked for it (2026-12-03): an event with no end time is an hour long, whatever it is; once
       its end has passed it is not listed under today; the calendar has all of today in its usual ink,
       whatever the hour, and a day is faint from the day after on. The plan read in the step before
       (「カップ麺食べる」, with 「23:59 夜食」 on the same day) is such an event. */
    const jst = ms => new Date(ms + 9 * 3600e3).toISOString(), clock = () => page.evaluate(() => Date.now());
    const today = jst(await clock()).slice(0, 10), tomorrow = jst(Date.parse(today + 'T00:00:00+09:00') + 86400e3).slice(0, 10);
    const names = () => page.locator('#main details.ev h3').allInnerTexts(), counted = async () => [Number((await text('.hero .count')).replace(/\D+/g, '')), await text(`.days .day[data-day="${today}"] .c`)];
    await go('#/');
    await page.click(`.days .day[data-day="${today}"]`);
    const before = await names(), n = before.length;
    assert.ok(before.includes('カップ麺食べる') && before.includes('夜食'), JSON.stringify(before));
    assert.deepEqual(await counted(), [n, n + '件']);
    const start = (await text('#main details.ev:has(h3:text-is("カップ麺食べる")) .time')).slice(0, 5), end = Date.parse(`${today}T${start}:00+09:00`) + 3600e3;
    /* Half a minute before the hour is over it is still there; a minute later it has gone, with nothing
       pressed: the heading's number and the day's number in the strip follow. */
    await page.clock.fastForward(end - await clock() - 30e3);
    assert.ok((await names()).includes('カップ麺食べる'));
    await page.clock.fastForward(60e3);
    await page.waitForFunction(() => ![...document.querySelectorAll('#main details.ev h3')].some(x => x.textContent === 'カップ麺食べる'));
    assert.deepEqual([await names(), await counted()], [before.filter(x => x !== 'カップ麺食べる'), [n - 1, (n - 1) + '件']]);
    /* It is not among what is to come any more (the search), and the calendar still has it: all of
       today's events in the order of their times, nothing of today faint. */
    await go('#/search?q=' + encodeURIComponent('カップ麺'));
    assert.equal(await page.locator('details.ev').count(), 0);
    await go('#/calendar?d=' + today);
    const cell = day => page.locator(`.cal-day[data-day="${day}"]`).evaluate(d => [d.classList.contains('today'), d.classList.contains('past'), (d.querySelector('.c') || {}).textContent || '', getComputedStyle(d.querySelector('.d')).opacity]);
    const faint = () => page.evaluate(() => [...document.querySelectorAll('#main .gone')].length);
    assert.deepEqual([await names(), await cell(today), await faint()], [before, [true, false, String(n), '1'], 0]);
    assert.equal(await page.locator('#main details.ev:has(h3:text-is("カップ麺食べる"))').evaluate(d => getComputedStyle(d).opacity), '1');
    await shot('23-today-over');
    /* Midnight in Japan, the calendar still open: today is the next day, and the day gone by is faint,
       with all its events (「23:59 夜食」 too, whose hour is not over yet: it is yesterday's). */
    await page.clock.fastForward(Date.parse(tomorrow + 'T00:00:00+09:00') - await clock() + 5e3);
    await page.waitForFunction(d => (document.querySelector('.cal-day.today') || { dataset: {} }).dataset.day === d, tomorrow);
    assert.deepEqual([await names(), await cell(today), (await faint()) > 0], [before, [false, true, String(n), '0.45'], true]);
    await go('#/');
    assert.deepEqual([await text('.hero .date'), (await names()).includes('夜食')], [`${Number(tomorrow.slice(0, 4))}年${Number(tomorrow.slice(5, 7))}月${Number(tomorrow.slice(8))}日(${'日月火水木金土'[new Date(tomorrow + 'T00:00:00Z').getUTCDay()]})`, false]);
  });

  await step("where an account is added: a word is looked for among what the device knows, and a favourite is chosen to see who goes with it, each with a button that adds it", async () => {
    const rows = () => page.locator('.result .idol.found').evaluateAll(l => l.map(r => [r.querySelector('.name').textContent, r.querySelector('.handle').textContent, (r.querySelector('.kept, .take') || {}).textContent || '']));
    const chips = () => page.locator('.favpick .chip.pick').evaluateAll(l => l.map(c => c.textContent + (c.getAttribute('aria-pressed') === 'true' ? '*' : '')));
    const look = async words => { await page.fill('.ask textarea', words); await page.click('.ask .btn'); };
    /* What the accounts say of themselves on X: the group's own account names a member and a sister group. */
    ABOUT.sample_idol = 'メンバー：@sample_sora ／ 姉妹グループ @sample_moon';
    await go('#/favs');
    await page.clock.fastForward(20e3);
    await page.click('.rowbtns button:has-text("すべて更新")');
    await page.waitForFunction(() => !document.querySelector('#reload.spin'));
    /* The way there: the button at the top of the favourites' screen opens a box in its own place, as a
       tab is opened (the owner asked for it, 2026-12-02): the heading is still the favourites', the box
       has the fields, and under it the favourites are listed as before, to be looked at while an account
       is looked for. The bar at the top of the box closes it again. */
    await go('#/favs');
    assert.deepEqual([await text('.favtop a'), await page.getAttribute('.favtop a', 'aria-expanded'), await page.locator('.addbox').count()], ['＋ アカウントを追加', 'false', 0]);
    await page.click('.favtop a');
    await page.waitForSelector('.addbox');
    assert.deepEqual(await page.evaluate(() => { const box = document.querySelector('.addbox'), list = document.querySelector('.favlist, .grouplist');
      return [location.hash, document.querySelector('.hero h1').firstChild.textContent, box.querySelector('.shut').textContent.trim(), box.querySelector('.shut').getAttribute('aria-expanded'), !!document.querySelector('.favtop'),
        !!(document.querySelector('.hero').compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING), !!(box.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING), [...document.querySelectorAll('.idol.fav .name')].map(x => x.textContent)]; }),
      ['#/add', 'お気に入り', 'アカウントを追加', 'true', false, true, true, ['ほしぞらパレット', '森野さんぷる']]);
    await shot('22-add-box-open');
    await page.click('.addbox .shut');
    await page.waitForSelector('.favtop a');
    assert.deepEqual([await page.evaluate(() => location.hash), await page.locator('.addbox').count(), await page.locator('.idol.fav').count()], ['#/favs', 0, 2]);
    /* The first field takes a word too, and its button says so; under it a second field, with the favourites to choose among. */
    await go('#/add');
    assert.deepEqual([await page.getAttribute('.ask textarea', 'placeholder'), await text('.ask .btn'), await page.getAttribute('.favfind', 'placeholder'), await chips(), await page.locator('.result > *').count()],
      ['@アカウント名・キーワード', '検索', 'お気に入りからさがす', ['ほしぞらパレット', '森野さんぷる'], 0]);
    assert.equal(await text('.favpick'), 'ほしぞらパレット\n森野さんぷる');                       // the favourites, and nothing else written there
    /* The button that hands a word to X's own search is there from the start (the owner asked for it,
       2026-12-02), and follows the word as it is typed. */
    assert.deepEqual([await text('.addbody > .onxrow .onx'), await page.getAttribute('.addbody > .onxrow .onx', 'href'), await page.getAttribute('.addbody > .onxrow .onx', 'target')], ['X からさがす ↗', 'https://x.com/search?f=user', '_blank']);
    await page.fill('.ask textarea', 'ほしぞら');
    assert.equal(await page.getAttribute('.addbody > .onxrow .onx', 'href'), 'https://x.com/search?q=' + encodeURIComponent('ほしぞら') + '&f=user');
    /* A word that is no account's name: what the device knows is looked through, and what is found is
       listed under the fields: the accounts that are no favourites yet (a favourite is not listed: the
       owner, 2026-12-02). Nobody is asked: X is not searched from here; the button hands the word to
       X's own search. */
    const before = net.asked.length;
    await look('メンバー');
    await page.waitForSelector('.result .sec h2');
    assert.deepEqual([await text('.result .sec h2'), await text('.result .sec .n'), await rows()],
      ['「メンバー」の検索結果', '2件のアカウント', [['@sample_sora', 'ほしぞらパレット のプロフィールより', '追加'], ['@sample_moon', 'ほしぞらパレット のプロフィールより', '追加']]]);
    /* (the same button stands under what was found, for the same word) */
    assert.deepEqual([await page.getAttribute('.addbody > .onxrow .onx', 'href'), await page.getAttribute('.result .onx', 'href'), await text('.result .onx'), await page.getAttribute('.result .onx', 'target'), net.asked.slice(before)],
      ['https://x.com/search?q=' + encodeURIComponent('メンバー') + '&f=user', 'https://x.com/search?q=' + encodeURIComponent('メンバー') + '&f=user', 'X からさがす ↗', '_blank', []]);
    await shot('22-word-found');
    await look('姉妹 グループ');                                                         // every word typed is to be said
    await page.waitForFunction(() => document.querySelector('.result .sec h2').textContent.includes('姉妹'));
    assert.deepEqual((await rows()).map(r => r[0]), ['@sample_sora', '@sample_moon']);
    await look('どこにもない言葉');
    await page.waitForFunction(() => document.querySelector('.result .sec h2').textContent.includes('どこにもない'));
    /* Nothing found: the button under that line hands the word to X's own search (the owner, 2026-12-02: 「検索ヒットしなかった時も」). */
    assert.deepEqual([await text('.result .sec .n'), await rows(), await text('.result .msg'), await page.locator('.addbody > .onxrow .onx').count(), await page.getAttribute('.result .onx', 'href'), net.asked.slice(before)],
      ['0件のアカウント', [], '見つかりませんでした。', 1, 'https://x.com/search?q=' + encodeURIComponent('どこにもない言葉') + '&f=user', []]);
    /* A word written as an account's name is taken for one, as before; when there is no such account,
       what the device knows of the word is listed under the answer. */
    await look('sora');
    await page.waitForSelector('.result .msg.bad');
    await page.waitForSelector('.result .sec h2');
    assert.deepEqual([await text('.result .sec h2'), (await rows()).map(r => r[0] + '|' + r[2])], ['「sora」の検索結果', ['@sample_sora|追加']]);
    /* The second field: the favourites are looked through as it is typed in, and one is chosen. Its group
       and the accounts its words name are listed, each with the button that adds it. */
    await go('#/add');
    await page.fill('.favfind', '森野');
    assert.deepEqual(await chips(), ['森野さんぷる']);
    await page.fill('.favfind', '');
    await page.click('.favpick .chip.pick[data-h="sample_idol"]');
    await page.waitForSelector('.result .sec h2');
    assert.deepEqual([await text('.result .sec h2'), await text('.result .sec .n'), await rows(), await chips()],
      ['ほしぞらパレット のグループとアカウント', '2件のアカウント', [['@sample_sora', 'ほしぞらパレット のプロフィールより', '追加'], ['@sample_moon', 'ほしぞらパレット のプロフィールより', '追加']], ['ほしぞらパレット*', '森野さんぷる']]);
    /* A favourite chosen: its posts are looked at further back for whom they point to (the owner asked
       for a group's members to be listed, 2026-12-02): the favourite itself is asked, as far back as its
       answers go, once; chosen again the same day, nothing is asked. Nobody else is asked. */
    /* (but for the name that was looked up as an account's a moment ago) */
    const dug = () => net.asked.slice(before).filter(a => a.endsWith('/statuses') && !a.endsWith('/sora/statuses'));
    await page.waitForTimeout(1500);
    const first = dug();
    assert.ok(first.length >= 1 && first.every(a => a === 'api.fxtwitter.com/2/profile/sample_idol/statuses'), JSON.stringify(first));
    await page.click('.favpick .chip.pick[data-h="sample_idol"]');
    await page.waitForTimeout(800);
    assert.deepEqual(dug(), first);
    /* With a favourite chosen, the button searches X for that account's name, there where X lists the
       accounts it finds (the owner asked for it, 2026-12-02): the one at the top, and the one under the
       list. A word typed in the first field takes its place at the top; the field emptied, the name is back. */
    assert.deepEqual([await page.getAttribute('.addbody > .onxrow .onx', 'href'), await page.getAttribute('.result .onx', 'href')], ['https://x.com/search?q=' + encodeURIComponent('ほしぞらパレット') + '&f=user', 'https://x.com/search?q=' + encodeURIComponent('ほしぞらパレット') + '&f=user']);
    await page.fill('.ask textarea', 'べつの言葉');
    assert.equal(await page.getAttribute('.addbody > .onxrow .onx', 'href'), 'https://x.com/search?q=' + encodeURIComponent('べつの言葉') + '&f=user');
    /* A name with its group's short name in 【 】 is looked for on X by that alone, brackets and all (the
       owner asked for it, 2026-12-02: the members of a group carry the same 【 】 in their names). */
    await page.fill('.ask textarea', 'ほしぞらパレット【ほしパレ】');
    assert.equal(await page.getAttribute('.addbody > .onxrow .onx', 'href'), 'https://x.com/search?q=' + encodeURIComponent('【ほしパレ】') + '&f=user');
    await page.fill('.ask textarea', '');
    assert.equal(await page.getAttribute('.addbody > .onxrow .onx', 'href'), 'https://x.com/search?q=' + encodeURIComponent('ほしぞらパレット') + '&f=user');
    await shot('22-who-goes-with-it');
    await page.click('.favpick .chip.pick[data-h="sample_actor"]');
    await page.waitForFunction(() => document.querySelector('.result .sec h2').textContent.startsWith('森野'));
    assert.deepEqual([await rows(), await text('.result .sec .n'), await text('.result .msg')], [[], '0件のアカウント', '見つかりませんでした。']);   // (its own words name a favourite: nothing to add)
    assert.deepEqual([await page.getAttribute('.addbody > .onxrow .onx', 'href'), await page.getAttribute('.result .onx', 'href')], ['https://x.com/search?q=' + encodeURIComponent('森野さんぷる') + '&f=user', 'https://x.com/search?q=' + encodeURIComponent('森野さんぷる') + '&f=user']);   // (nobody listed: X is searched for the account chosen)
    /* Whose posts a favourite passed on is told with its posts (the owner asked for it, 2026-12-02: the
       group's account of a favourite and that group's members are shown, each with the button that adds
       it): such an account has its name on X here, and is told as a member when its name says so. An
       account that only had its post passed on is listed after them. Nobody but the favourites was read
       for it, and such an account is found by a word too. */
    REPOSTS.sample_idol = [
      { id: '7701', who: 'sample_sora', name: 'そらの（ほしぞらパレット）', about: '青色担当', text: 'きょうもありがとう' },
      { id: '7702', who: 'Sample_Hall', name: 'サンプルホール', about: '渋谷のライブハウス', text: '今月のスケジュール' },
      { id: '7703', who: 'sample_sora', name: 'そらの（ほしぞらパレット）', about: '青色担当', text: 'リハーサルでした' }];
    const told = net.asked.length;
    await go('#/favs');
    await page.clock.fastForward(20e3);
    await page.click('.rowbtns button:has-text("すべて更新")');
    await page.waitForFunction(() => !document.querySelector('#reload.spin'));
    await go('#/add');
    await page.click('.favpick .chip.pick[data-h="sample_idol"]');
    await page.waitForSelector('.result .sec h2');
    assert.deepEqual([await text('.result .sec .n'), await rows()],
      ['3件のアカウント', [['そらの（ほしぞらパレット）', '@sample_sora・メンバー', '追加'], ['@sample_moon', 'ほしぞらパレット のプロフィールより', '追加'], ['サンプルホール', '@Sample_Hall', '追加']]]);
    assert.deepEqual([...new Set(net.asked.slice(told).map(x => x.split('/')[3] || x))].sort(), ['sample_actor', 'sample_idol']);
    assert.equal(await page.getAttribute('.result .idol.found[data-h="sample_sora"] .take', 'aria-label'), '追加 @sample_sora');
    await page.evaluate(() => document.querySelector('.favfind').scrollIntoView({ block: 'start' }));
    await shot('22-group-and-members');
    await look('ライブハウス');
    await page.waitForFunction(() => document.querySelector('.result .sec h2').textContent.includes('ライブハウス'));
    assert.deepEqual(await rows(), [['サンプルホール', '@Sample_Hall', '追加']]);
    /* A group's name typed lists the group's members (the owner asked for it, 2026-12-02: all of them
       at once, to be added one after another): the favourite the word is the name of is not listed, who
       goes with it is. */
    await look('ほしぞら');
    await page.waitForFunction(() => document.querySelector('.result .sec h2').textContent.includes('ほしぞら'));
    assert.deepEqual(await rows(), [['そらの（ほしぞらパレット）', '@sample_sora・メンバー', '追加']]);
    await go('#/add');
    /* (the member's own posts pass on another member's: told when the member is read) */
    REPOSTS.sample_sora = [{ id: '7711', who: 'sample_umi', name: 'うみ（ほしぞらパレット）', about: '緑色担当', text: 'おつかれさまでした' }];
    /* Added by its button, the account is a favourite at once, under the name that was told of it, and is
       read as one: the row is a favourite's; and it is found to be the group's member by what it says of
       itself. Nobody else was read. */
    await page.click('.favpick .chip.pick[data-h="sample_idol"]');
    await page.waitForSelector('.result .idol.found[data-h="sample_sora"] .take');
    const asked = net.asked.length;
    await page.click('.result .idol.found[data-h="sample_sora"] .take');
    await page.waitForFunction(() => { const r = document.querySelector('.result .idol.found[data-h="sample_sora"]'); return r && r.querySelector('.kept') && r.querySelector('.name').textContent === 'そらの（ほしぞらパレット）'; });
    await page.waitForFunction(() => document.querySelector('.result .idol.found[data-h="sample_sora"] .handle').textContent.includes('のメンバー'));
    assert.deepEqual([(await rows())[0], [...new Set(net.asked.slice(asked).map(x => x.split('/')[3] || x))]], [['そらの（ほしぞらパレット）', '@sample_sora・ほしぞらパレット のメンバー', '登録済み'], ['sample_sora']]);
    /* (and it stands among the favourites under the box, on the same screen: what was added is seen there) */
    assert.deepEqual(await page.locator('.idol.fav .name').allInnerTexts(), ['ほしぞらパレット', '森野さんぷる', 'そらの（ほしぞらパレット）']);
    /* The list keeps its rows where they are while it is added from (one row after another is pressed):
       the member that the read just told of comes after them, though a member stands before the others
       when the list is opened anew. The group's own account passed on no post of that member: it was
       told by the member that was added. */
    await page.waitForSelector('.result .idol.found[data-h="sample_umi"]');
    assert.deepEqual(await rows(), [['そらの（ほしぞらパレット）', '@sample_sora・ほしぞらパレット のメンバー', '登録済み'], ['@sample_moon', 'ほしぞらパレット のプロフィールより', '追加'],
      ['サンプルホール', '@Sample_Hall', '追加'], ['うみ（ほしぞらパレット）', '@sample_umi・メンバー', '追加']]);
    await go('#/favs');
    await go('#/add');
    await page.click('.favpick .chip.pick[data-h="sample_idol"]');
    await page.waitForSelector('.result .idol.found[data-h="sample_umi"]');
    assert.deepEqual((await rows()).map(r => r[0] + '|' + r[1]), ['うみ（ほしぞらパレット）|@sample_umi・メンバー', '@sample_moon|ほしぞらパレット のプロフィールより', 'サンプルホール|@Sample_Hall']);
    delete REPOSTS.sample_idol; delete REPOSTS.sample_sora;
    await go('#/favs');
    assert.equal((await text('.hero .count')).trim(), '3');
    /* (the favourites as they were before this) */
    await page.click('.idol.fav[data-h="sample_sora"] .rm:not(.rename)');
    await page.click('dialog.ask-box button[value="yes"]');
    await page.waitForFunction(() => document.querySelectorAll('.idol.fav').length === 2);
    assert.deepEqual([await page.locator('.idol.fav .name').allInnerTexts(), await page.locator('.grouplist').count()], [['ほしぞらパレット', '森野さんぷる'], 0]);
  });

  await step('the engine that reads pictures starts from the app\'s own files and reads', async () => {
    await page.clock.resume();
    const read = await page.evaluate(async () => {
      const at = p => new URL(p, document.baseURI).href;
      const T = (await import(at('vendor/tesseract/tesseract.esm.min.js'))).default;
      const worker = await T.createWorker('jpn', 1, { workerPath: at('vendor/tesseract/worker.min.js'), corePath: at('vendor/tesseract/core'), langPath: at('vendor/tesseract/lang'), gzip: false, workerBlobURL: false, cacheMethod: 'none' });
      const c = Object.assign(document.createElement('canvas'), { width: 900, height: 280 }), x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = '#000'; x.font = 'bold 56px sans-serif';
      x.fillText('12/5 OPEN 17:30', 30, 100);
      x.fillText('START 18:00', 30, 210);
      const { data } = await worker.recognize(c);
      await worker.terminate();
      return data.text;
    });
    assert.match(read.replace(/\s+/g, ''), /17:30/);
    assert.match(read.replace(/\s+/g, ''), /18:00/);
    assert.deepEqual(net.asked, net.asked.filter(a => !/tesseract|traineddata/.test(a)));
  });

  await step('the sample shows made-up events, keeps nothing and asks nobody', async () => {
    net.asked.length = 0;
    await page.goto(base + '?demo=1');
    await page.waitForSelector('details.ev');
    assert.equal(await page.locator('#demo').isVisible(), true);
    assert.ok(await page.locator('details.ev').count() >= 2);
    assert.deepEqual(net.asked, []);
    await page.goto(base + '#/favs');
    await page.waitForSelector('.idol');
    assert.deepEqual(await page.locator('.idol .name').allInnerTexts(), ['ほしぞらパレット', '森野さんぷる']);
  });

  assert.deepEqual(trouble, []);
  await browser.close();
  server.close();
  console.log('all ok');
})().catch(e => { console.error('\nFAILED\n', e); process.exit(1); });
