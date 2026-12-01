/* check-aab.mjs: what is in a release made for Google Play (npm run android:release), looked at before
   anybody uploads it.

     node tools/check-aab.mjs release/eventbook-1.0.0-1.aab       (needs unzip)

   - it is an app bundle: its manifest and its code are under base/
   - it is signed (a signature file is in it; scripts/android.mjs has already had jarsigner verify it)
   - the web side is whole and is the one that was built: the page, the one script, the engine that reads
     pictures with its data unpacked, and no .mjs or .gz file
   - nothing native is in it (so Google Play's 16 KB page size rule asks nothing of it) */
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const aab = process.argv[2];
assert.ok(aab && existsSync(aab), 'give the path of an app bundle (.aab)');
const list = execFileSync('unzip', ['-l', aab], { encoding: 'utf8', maxBuffer: 64e6 }).split('\n')
  .map(l => /^\s*(\d+)\s+\S+\s+\S+\s+(.+)$/.exec(l)).filter(Boolean).map(m => [m[2], Number(m[1])]);
const size = new Map(list), names = list.map(([n]) => n);
const web = names.filter(n => n.startsWith('base/assets/public/'));
console.log(`${path.basename(aab)}: ${(statSync(aab).size / 1048576).toFixed(1)} MB, files: ${list.length}, of the web side: ${web.length}, native libraries: ${names.filter(n => n.startsWith('base/lib/')).length}`);

for (const f of ['base/manifest/AndroidManifest.xml', 'base/resources.pb', 'BundleConfig.pb']) assert.ok(size.has(f), 'not an app bundle: no ' + f);
assert.ok(names.some(n => /^base\/dex\/classes\d*\.dex$/.test(n)), 'no code in the bundle');
const signature = names.filter(n => /^META-INF\/[^/]+\.(RSA|EC|DSA)$/.test(n));
console.log('signed:', signature.join(', ') || 'no');
assert.equal(signature.length, 1, 'the bundle is not signed (Google Play takes no unsigned one)');

for (const f of ['index.html', 'app.js', 'vendor/tesseract/tesseract.esm.min.js', 'vendor/tesseract/worker.min.js']) assert.ok(size.has('base/assets/public/' + f), 'not in the app: ' + f);
assert.equal(size.get('base/assets/public/app.js'), statSync(path.join(root, 'www', 'app.js')).size, 'app.js is not the one that was built');
assert.deepEqual(web.filter(n => /\.(mjs|gz)$/.test(n)), []);
assert.equal(size.get('base/assets/public/vendor/tesseract/lang/jpn.traineddata'), gunzipSync(readFileSync(path.join(root, 'src', 'vendor', 'tesseract', 'lang', 'jpn.traineddata.gz'))).length, 'lang/jpn.traineddata');
assert.deepEqual(names.filter(n => n.startsWith('base/lib/')), []);
console.log('ok');
