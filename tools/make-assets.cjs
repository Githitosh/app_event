// tools/make-assets.cjs: the app's icon and its opening screen, for the iPhone and Android projects, drawn here.
//
// The mark is the one at the top of the app (a calendar leaf with a star, on the app's light blue): no
// photograph, no lettering, nothing from another site. The pictures this writes are kept in the
// repository, so this is run again only when the mark changes.
//
//   node tools/make-assets.cjs        (needs Playwright with its Chromium: the browser draws)
//
//   ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png   1024 × 1024, filled to its corners and
//                                                                       with no transparency (the App Store
//                                                                       takes no other)
//   ios/App/App/Assets.xcassets/Splash.imageset/*.png                   the mark on nothing: the opening screen
//                                                                       shows it on the phone's own background,
//                                                                       light or dark
//   android/app/src/main/res/mipmap-*/ic_launcher*.png                  the launcher icons (square, round, and
//                                                                       the front layer of the adaptive icon)
//   android/app/src/main/res/drawable*/splash.png                       the mark on white
const { chromium } = require('playwright');
const zlib = require('node:zlib');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const BLUE = '#8FCDF7';
const LEAF = `<rect x="13" y="17" width="38" height="34" rx="7" fill="#fff"/>
<path d="M13 24a7 7 0 0 1 7-7h24a7 7 0 0 1 7 7v4H13z" fill="#FFD166"/>
<rect x="22" y="11" width="5" height="12" rx="2.5" fill="#fff" stroke="#1F82D0" stroke-width="2"/>
<rect x="37" y="11" width="5" height="12" rx="2.5" fill="#fff" stroke="#1F82D0" stroke-width="2"/>
<path d="M32 31.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill="#1F82D0"/>`;
// A picture w × h: `ground` (a colour, or none), and the mark `size` wide in its middle, its own ground
// square (rx 0), rounded, round (rx 32) or left out (`bare`: the leaf alone, for the adaptive icon).
function svg({ w, h, ground, size, rx = 0, bare = false }) {
  const k = size / 64, x = (w - size) / 2, y = (h - size) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
${ground ? `<rect width="${w}" height="${h}" fill="${ground}"/>` : ''}
<g transform="translate(${x} ${y}) scale(${k})">${bare ? '' : `<rect width="64" height="64" rx="${rx}" fill="${BLUE}"/>`}${LEAF}</g></svg>`;
}

// A PNG with no transparency in it at all (colour type 2), from the picture's dots.
function opaquePng(rgba, w, h) {
  const rows = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    const at = y * (1 + w * 3);
    for (let x = 0; x < w; x++) rgba.copy(rows, at + 1 + x * 3, (y * w + x) * 4, (y * w + x) * 4 + 3);
  }
  const table = Array.from({ length: 256 }, (v, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = buf => { let c = 0xffffffff; for (const b of buf) c = table[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4), sum = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type), data]); len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const draw = (spec, raw) => page.evaluate(async ({ markup, w, h, raw }) => {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0, w, h);
    if (!raw) return c.toDataURL('image/png').split(',')[1];
    const dots = x.getImageData(0, 0, w, h).data;
    let s = '';
    for (let i = 0; i < dots.length; i += 32768) s += String.fromCharCode.apply(null, dots.subarray(i, i + 32768));
    return btoa(s);
  }, { markup: svg(spec), w: spec.w, h: spec.h, raw: !!raw });
  const write = async (file, spec, opaque) => {
    const data = Buffer.from(await draw(spec, opaque), 'base64');
    fs.writeFileSync(path.join(root, file), opaque ? opaquePng(data, spec.w, spec.h) : data);
    console.log(file, `${spec.w}×${spec.h}`);
  };

  const ios = 'ios/App/App/Assets.xcassets/';
  await write(ios + 'AppIcon.appiconset/AppIcon-512@2x.png', { w: 1024, h: 1024, size: 1024 }, true);
  for (const name of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) await write(ios + 'Splash.imageset/' + name, { w: 2732, h: 2732, size: 440, rx: 15 });

  const res = 'android/app/src/main/res/';
  for (const [dpi, px] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) {
    await write(`${res}mipmap-${dpi}/ic_launcher.png`, { w: px, h: px, size: px, rx: 13 });
    await write(`${res}mipmap-${dpi}/ic_launcher_round.png`, { w: px, h: px, size: px, rx: 32 });
    // The front layer is 108dp of which a phone shows the middle 72dp, in whatever shape it likes: the
    // leaf is kept inside the 66dp that every shape shows.
    const full = px * 108 / 48;
    await write(`${res}mipmap-${dpi}/ic_launcher_foreground.png`, { w: full, h: full, size: Math.round(full * 0.7), bare: true });
  }
  for (const dir of fs.readdirSync(path.join(root, res)).filter(d => /^drawable/.test(d))) {
    const file = path.join(root, res, dir, 'splash.png');
    if (!fs.existsSync(file)) continue;
    const head = fs.readFileSync(file).subarray(16, 24), w = head.readUInt32BE(0), h = head.readUInt32BE(4);
    await write(`${res}${dir}/splash.png`, { w, h, ground: '#FFFFFF', size: Math.round(Math.min(w, h) * 0.3), rx: 15 }, true);
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
