/* legal-pages.mjs: the Terms of Use and the Privacy Policy as web pages (docs/terms.html, docs/privacy.html).

   The stores ask for the address of a privacy policy on the web. The pages are written out from the very
   text the app shows (src/app/legal.mjs), in both languages, so the two cannot drift apart. They are
   plain pages: no script, nothing loaded from another site. Run again whenever the text changes:

     node scripts/legal-pages.mjs

   Then turn on GitHub Pages for the docs/ folder (README) and give the stores
   https://githitosh.github.io/app_event/privacy.html */
import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { PAGES, UPDATED } from '../src/app/legal.mjs';

const docs = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const linked = s => esc(s).replace(/https:\/\/[^\s<）)]+/g, u => `<a href="${u}">${u}</a>`);
const body = (p, lang) => `<section lang="${lang}">
<h1>${esc(p.title)}</h1>
<p class="note">${lang === 'ja' ? '最終更新：' : 'Last updated: '}${UPDATED}</p>
<p>${linked(p.intro)}</p>
${p.sections.map(s => `<h2>${esc(s.h)}</h2>\n${s.p.map(x => (Array.isArray(x) ? `<ul>\n${x.map(li => `<li>${linked(li)}</li>`).join('\n')}\n</ul>` : `<p>${linked(x)}</p>`)).join('\n')}`).join('\n')}
</section>`;
const page = (name, other) => `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${esc(PAGES[name].ja.title)} / ${esc(PAGES[name].en.title)} ｜ イベント予定帳 (Event Book)</title>
<style>
:root { color-scheme: light dark; }
body { margin: 0 auto; max-width: 720px; padding: 24px 16px 64px; font: 16px/1.75 -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", "Noto Sans JP", Meiryo, sans-serif; overflow-wrap: anywhere; }
h1 { font-size: 24px; line-height: 1.3; margin: 0 0 4px; } h2 { font-size: 17px; margin: 28px 0 6px; } p { margin: 8px 0 0; } ul { margin: 8px 0 0; padding-left: 1.3em; }
.note { color: #59636E; font-size: 13px; } nav { font-size: 14px; margin-bottom: 20px; } section + section { margin-top: 56px; padding-top: 32px; border-top: 1px solid #8884; }
</style>
</head>
<body>
<nav><a href="#en">English</a> ・ <a href="${other}.html">${esc(PAGES[other].ja.title)} / ${esc(PAGES[other].en.title)}</a></nav>
${body(PAGES[name].ja, 'ja')}
<div id="en"></div>
${body(PAGES[name].en, 'en')}
</body>
</html>
`;
await mkdir(docs, { recursive: true });
await writeFile(path.join(docs, 'terms.html'), page('terms', 'privacy'));
await writeFile(path.join(docs, 'privacy.html'), page('privacy', 'terms'));
console.log('docs/terms.html, docs/privacy.html');
