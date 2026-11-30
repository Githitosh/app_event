/* build.mjs: src/ → www/, the folder Capacitor copies into the app.

   The app is its own files and nothing else: nothing is fetched from a CDN, at build time or when the
   app runs. What goes into www/:

     index.html             the page (its styles are inside it)
     app.js                 src/app/main.mjs with everything it imports (src/lib, src/app, and
                            Capacitor's official plugin packages from node_modules, at the versions
                            pinned in package.json), put into one script by esbuild
     vendor/tesseract/      the engine that reads the letters in pictures, as it is, but for its
                            Japanese data, which is unpacked (jpn.traineddata.gz → jpn.traineddata):
                            Android's packer unpacks every .gz file it is given and takes the ending
                            off its name, so a .gz in the app would not be found there
     icon-*.png

   The script is written for the web views the app asks for: iOS 16.4 (the Xcode project's deployment
   target; the events are read with regular expressions that look behind, which an older iPhone cannot
   even load) and Android System WebView 100 (capacitor.config.json). It is not made smaller or older.

   One script, named .js, on purpose: an iPhone's web view only runs a module that is served as
   JavaScript, and Capacitor on iOS does not know the ending .mjs. The sources keep .mjs so that the
   tests run them in Node as they are.

     node scripts/build.mjs */
import { build } from 'esbuild';
import { cp, rm, mkdir, readFile, writeFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = (...p) => path.join(root, ...p);
const pkg = JSON.parse(await readFile(at('package.json'), 'utf8'));

await rm(at('www'), { recursive: true, force: true });
await mkdir(at('www'), { recursive: true });

await build({
  entryPoints: [at('src', 'app', 'main.mjs')],
  outfile: at('www', 'app.js'),
  bundle: true, format: 'esm', target: ['es2022', 'safari16.4', 'chrome100'],
  minify: false, sourcemap: 'linked', legalComments: 'none', charset: 'utf8',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  banner: { js: `/* イベント予定帳 ${pkg.version}: built by scripts/build.mjs from src/ and the @capacitor/* packages (MIT). Do not edit: edit src/. */` },
  logLevel: 'warning',
});

await cp(at('src', 'index.html'), at('www', 'index.html'));
for (const icon of ['icon-180.png', 'icon-192.png', 'icon-512.png']) await cp(at('src', icon), at('www', icon));
await cp(at('src', 'vendor'), at('www', 'vendor'), { recursive: true, filter: from => !from.endsWith('.gz') });
await writeFile(at('www', 'vendor', 'tesseract', 'lang', 'jpn.traineddata'), gunzipSync(await readFile(at('src', 'vendor', 'tesseract', 'lang', 'jpn.traineddata.gz'))));
console.log(`www/ built (version ${pkg.version})`);
