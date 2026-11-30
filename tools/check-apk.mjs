/* check-apk.mjs: what is in a built Android app, looked at before anybody installs it.

     node tools/check-apk.mjs android/app/build/outputs/apk/debug/app-debug.apk
     (needs ANDROID_HOME, for aapt2, and unzip)

   - the app's name, version and the Androids it is for
   - the permissions it asks for: only the ones the owner's rules allow (AGENTS.md). In particular not the
     permission for exact alarms, which Google Play keeps for clocks and calendars
   - the web side is whole and is the one that was built: the page, the one script, the engine that reads
     pictures with its data (byte for byte the size it has in src/), and no .mjs file */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const apk = process.argv[2];
assert.ok(apk && existsSync(apk), 'give the path of an APK');
const tools = path.join(process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || '', 'build-tools');
const aapt2 = path.join(tools, readdirSync(tools).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1), 'aapt2');
const badging = execFileSync(aapt2, ['dump', 'badging', apk], { encoding: 'utf8', maxBuffer: 64e6 });
const one = re => (re.exec(badging) || [])[1] || '';

const pkg = one(/^package: name='([^']+)'/m);
const app = { package: pkg, versionName: one(/versionName='([^']+)'/), versionCode: one(/versionCode='([^']+)'/), minSdk: one(/^(?:sdkVersion|minSdkVersion):'(\d+)'/m), targetSdk: one(/^targetSdkVersion:'(\d+)'/m), label: one(/^application-label:'([^']+)'/m) };
console.log(app);
assert.equal(app.package, 'io.github.githitosh.eventbook');
assert.equal(app.label, 'イベント予定帳');
assert.equal(app.minSdk, '24');
assert.ok(Number(app.targetSdk) >= 35, 'target SDK ' + app.targetSdk);

const asked = [...badging.matchAll(/^uses-permission(?:-sdk-\d+)?: name='([^']+)'/gm)].map(m => m[1]).sort();
console.log('permissions:', asked);
const allowed = [
  'android.permission.INTERNET',                 // the posts of the accounts the reader names, and their pictures
  'android.permission.ACCESS_NETWORK_STATE',     // is there a connection at all
  'android.permission.POST_NOTIFICATIONS',       // reminders, when the reader turns them on
  'android.permission.RECEIVE_BOOT_COMPLETED',   // reminders stay after the phone is restarted
  'android.permission.WAKE_LOCK',                // (the notifications plugin, while it shows a reminder)
  pkg + '.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION',   // AndroidX's own, for the app's own messages to itself
];
for (const p of asked) assert.ok(allowed.includes(p), 'a permission nobody decided on: ' + p);
for (const p of allowed.slice(0, 3)) assert.ok(asked.includes(p), 'missing: ' + p);

const list = execFileSync('unzip', ['-l', apk], { encoding: 'utf8', maxBuffer: 64e6 }).split('\n')
  .map(l => /^\s*(\d+)\s+\S+\s+\S+\s+(.+)$/.exec(l)).filter(Boolean).map(m => [m[2], Number(m[1])]);
const size = new Map(list);
const web = list.filter(([name]) => name.startsWith('assets/public/'));
console.log(`files: ${list.length}, of the web side: ${web.length}, native libraries: ${list.filter(([n]) => n.startsWith('lib/')).length}`);
for (const f of ['index.html', 'app.js', 'vendor/tesseract/tesseract.esm.min.js', 'vendor/tesseract/worker.min.js']) assert.ok(size.has('assets/public/' + f), 'not in the app: ' + f);
assert.deepEqual(web.map(([n]) => n).filter(n => n.endsWith('.mjs')), []);
/* The engine's cores and its data: there, and whole. Android's packer unpacks any .gz file and takes the
   ending off its name, so the build unpacks the data itself and the app asks for it by that name: no .gz
   may be left on the web side, and the data must be the unpacked one, to the byte. */
const vendor = path.join(root, 'src', 'vendor', 'tesseract');
for (const f of readdirSync(path.join(vendor, 'core')).map(n => 'core/' + n)) assert.equal(size.get('assets/public/vendor/tesseract/' + f), statSync(path.join(vendor, f)).size, f);
assert.deepEqual(web.map(([n]) => n).filter(n => n.endsWith('.gz')), []);
assert.equal(size.get('assets/public/vendor/tesseract/lang/jpn.traineddata'), gunzipSync(readFileSync(path.join(vendor, 'lang', 'jpn.traineddata.gz'))).length, 'lang/jpn.traineddata');
assert.equal(size.get('assets/public/app.js'), statSync(path.join(root, 'www', 'app.js')).size, 'app.js is not the one that was built');
console.log('the APK is as it should be');
