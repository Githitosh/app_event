/* android.mjs: `npm run android`: the app is built, put on an Android device and shown.

   After `git clone`, `npm ci` and this, the app is on the screen:
     1. src/ → www/ (scripts/build.mjs), and www/ into the Android project (cap sync)
     2. a device is found: a phone on USB, or an emulator that is running; when there is none, an
        emulator is started (the first virtual device Android Studio knows; when there is none of those
        either and the SDK's command-line tools are there, one is made: "eventbook")
     3. the debug app is built (Gradle), installed and started

   What it needs: Android Studio (it brings the SDK, the emulator and a JDK). Nothing is installed or
   changed outside the Android SDK's own folders; nothing is downloaded but, when no virtual device
   exists at all, Android's own system image for one (through the SDK's own sdkmanager, which asks first).

     npm run android                    as above (a phone on USB comes before an emulator)
     npm run android:phone              only a phone on USB will do: when none can be used, what to check
     npm run android -- --device ID     that device (adb devices), --avd NAME that virtual device
     npm run android -- --replace       put the app on even when another build of it is there (its data goes)
     npm run android:apk                only build: android/app/build/outputs/apk/debug/app-debug.apk
     npm run android:studio             open the project in Android Studio instead
     npm run android:release            the file that is handed to Google Play: a release (.aab) signed with
                                        the owner's own key, in release/. The key is made on the first run
                                        and kept outside the repository (see "a release" below)

   EVENTBOOK_EMULATOR_FLAGS: more words for the emulator (the tests start it with no window). */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, openSync, mkdirSync, copyFileSync, statSync } from 'node:fs';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
import { read, choose } from './devices.mjs';

const WIN = process.platform === 'win32', MAC = process.platform === 'darwin';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PKG = 'io.github.githitosh.eventbook';
const APK = path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
const argv = process.argv.slice(2);
const flag = name => argv.includes('--' + name);
const value = name => { const i = argv.indexOf('--' + name); return i >= 0 ? argv[i + 1] || '' : ''; };
const say = text => console.log('\n▶ ' + text);
const stop = text => { console.error('\n✖ ' + text + '\n'); process.exit(1); };
const exe = name => (WIN ? name + '.exe' : name);
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* A program run to its end, its words on this screen. A .bat (Windows) is run by the shell, from its own
   folder and by its bare name, so that a folder with a space in its name cannot break the command; each
   word that the shell would cut (a space, a semicolon) is put in quotes. */
function run(cmd, args, opt = {}) {
  const bat = WIN && /\.(bat|cmd)$/i.test(cmd);
  const quoted = w => (/[\s;,=&()^]/.test(w) ? `"${w}"` : w);
  const r = bat
    ? spawnSync([path.basename(cmd), ...args.map(quoted)].join(' '), { stdio: 'inherit', ...opt, shell: true, cwd: path.dirname(cmd), env: { ...process.env, ...opt.env } })
    : spawnSync(cmd, args, { stdio: 'inherit', cwd: root, ...opt, env: { ...process.env, ...opt.env } });
  if (r.error) stop(`${cmd} を実行できませんでした：${r.error.message}`);
  return r.status;
}
const out = (cmd, args, more = {}) => { const r = spawnSync(cmd, args, { encoding: 'utf8', env: { ...process.env, ...more } }); return `${r.stdout || ''}${r.stderr || ''}`; };

/* ---------- where Android's tools are ---------- */
function sdkDir() {
  const local = path.join(root, 'android', 'local.properties');
  const written = existsSync(local) ? (/^sdk\.dir=(.+)$/m.exec(readFileSync(local, 'utf8')) || [])[1] : '';
  const usual = WIN ? path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk') : MAC ? path.join(os.homedir(), 'Library', 'Android', 'sdk') : path.join(os.homedir(), 'Android', 'Sdk');
  return [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT, written && written.trim().replace(/\\([:\\=])/g, '$1'), usual].filter(Boolean).find(d => existsSync(path.join(d, 'platform-tools'))) || '';
}
/* Gradle here needs Java 21. The terminal's own when it is new enough, else the one inside Android Studio. */
function javaHome() {
  const major = home => Number((/version "(\d+)/.exec(out(home ? path.join(home, 'bin', exe('java')) : exe('java'), ['-version'])) || [])[1] || 0);
  if (process.env.JAVA_HOME && major(process.env.JAVA_HOME) >= 21) return process.env.JAVA_HOME;
  const studio = WIN ? [path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Android', 'Android Studio', 'jbr')]
    : MAC ? ['/Applications/Android Studio.app/Contents/jbr/Contents/Home']
      : ['/opt/android-studio/jbr', '/usr/local/android-studio/jbr', path.join(os.homedir(), 'android-studio', 'jbr'), '/snap/android-studio/current/jbr'];
  const found = studio.find(d => existsSync(path.join(d, 'bin', exe('java'))));
  if (found) return found;
  if (major('') >= 21) return '';
  stop('JDK 21 が見つかりません。Android Studio を入れると一緒に入ります（https://developer.android.com/studio）。\n  すでに入っているのにこの文が出るときは、環境変数 JAVA_HOME に JDK 21 の場所を入れてください。');
}

/* Where the virtual devices are kept. The tool that makes them and the emulator that runs them do not
   always look in the same folder (on Linux, with XDG_CONFIG_HOME set, the first writes under
   ~/.config/.android and the second reads ~/.android), so both are told the same one: the folder that has
   virtual devices in it, else the usual ~/.android/avd. Left alone when the owner has set it. */
function avdHome() {
  if (['ANDROID_AVD_HOME', 'ANDROID_USER_HOME', 'ANDROID_SDK_HOME', 'ANDROID_EMULATOR_HOME'].some(k => process.env[k])) return {};
  const places = [path.join(os.homedir(), '.android', 'avd'), process.env.XDG_CONFIG_HOME && path.join(process.env.XDG_CONFIG_HOME, '.android', 'avd')].filter(Boolean);
  const home = places.find(d => existsSync(d) && readdirSync(d).some(f => f.endsWith('.ini'))) || places[0];
  mkdirSync(home, { recursive: true });
  return { ANDROID_AVD_HOME: home };
}

/* ---------- 1. the web side into the Android project ---------- */
say('アプリの中身を作っています（src/ → www/ → android/）');
if (run(process.execPath, [path.join(root, 'scripts', 'build.mjs')])) stop('www/ を作れませんでした。');
if (run(process.execPath, [path.join(root, 'node_modules', '@capacitor', 'cli', 'bin', 'capacitor'), 'sync', 'android'])) stop('android/ へ写せませんでした。先に npm ci を実行してください。');
if (flag('studio')) process.exit(run(process.execPath, [path.join(root, 'node_modules', '@capacitor', 'cli', 'bin', 'capacitor'), 'open', 'android']));

const sdk = sdkDir();
if (!sdk) stop('Android SDK が見つかりません。Android Studio を入れて一度起動すると、SDK も入ります（https://developer.android.com/studio）。\n  別の場所に入れてあるときは、環境変数 ANDROID_HOME にその場所を入れてください。');
const adb = path.join(sdk, 'platform-tools', exe('adb')), emulator = path.join(sdk, 'emulator', exe('emulator'));
const java = javaHome();
const env = { ANDROID_HOME: sdk, ...(java ? { JAVA_HOME: java } : {}), ...avdHome() };
const plugged = () => read(out(adb, ['devices']));
const devices = () => plugged().filter(d => d.state === 'device').map(d => d.id);
const prop = (id, name) => out(adb, ['-s', id, 'shell', 'getprop', name]).trim();

/* What to check when a phone on USB cannot be used: said in full, once, instead of a guess. */
const CHECK = `  1. スマホの「設定 → デバイス情報（端末情報）」で「ビルド番号」を7回タップして「開発者向けオプション」を出し、その中の「USB デバッグ」をオンにする
  2. データ転送のできる USB ケーブルでつなぐ（充電専用のケーブルでは、パソコンから見えません）
  3. スマホの画面に出る「USB デバッグを許可しますか？」で「許可」を押す（画面のロックは外しておく）
  4. Windows では、機種によってメーカーの USB ドライバーが要ります`;
const WAIT = {
  unauthorized: id => `スマホ（${id}）はつながっていますが、このパソコンからの操作がまだ許可されていません。
  スマホの画面に出ている「USB デバッグを許可しますか？」で「許可」を押してから、もう一度実行してください。
  出ていないときは、ケーブルを抜き差しするか、スマホの「開発者向けオプション →『USB デバッグの許可の取り消し』」を押してからつなぎ直します。`,
  offline: id => `スマホ（${id}）が応答しません。画面のロックを外し、ケーブルを抜き差ししてから、もう一度実行してください。`,
  nopermission: id => `スマホ（${id}）を使う権限が、このパソコンにありません（Linux の udev の設定）。
  https://developer.android.com/studio/run/device の「Set up a device for development」を見てください。`,
  none: () => `USB でつないだスマホが見つかりません。次を確かめてから、もう一度実行してください。\n${CHECK}`,
};

/* ---------- a release: what is handed to Google Play ----------
   Google Play takes an app bundle (.aab) signed with a key that is the owner's own ("upload key"). The key
   is never in the repository and never leaves this computer: it is made here on the first run, in the
   owner's home folder (or where EVENTBOOK_KEYSTORE says), and its password is asked for each time (or
   taken from EVENTBOOK_KEYSTORE_PASSWORD, for a machine that cannot be asked). android/app/build.gradle
   reads the same names. */
const ALIAS = process.env.EVENTBOOK_KEY_ALIAS || 'eventbook';
function ask(question, hidden) {
  if (!process.stdin.isTTY) stop('パスワードを尋ねられない環境です。環境変数 EVENTBOOK_KEYSTORE_PASSWORD にパスワードを入れてから実行してください。');
  return new Promise(resolve => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    /* What is typed is not shown. */
    if (hidden) rl._writeToOutput = text => { if (text.includes(question)) process.stdout.write(question); };
    rl.question(question, answer => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer); });
  });
}
async function release() {
  const tool = name => (java ? path.join(java, 'bin', exe(name)) : exe(name));
  const store = path.resolve(process.env.EVENTBOOK_KEYSTORE || path.join(os.homedir(), 'eventbook-keys', 'eventbook-upload.jks'));
  let pass = process.env.EVENTBOOK_KEYSTORE_PASSWORD || '';
  const secret = { EVENTBOOK_KEYSTORE_PASSWORD: '' };
  const keytool = args => spawnSync(tool('keytool'), args, { encoding: 'utf8', env: { ...process.env, ...env, ...secret } });
  if (!existsSync(store)) {
    say('署名の鍵を作ります（はじめの1回だけ）');
    console.log(`  Google Play に出すファイルは、あなただけの鍵で署名します。鍵のファイルはここに作ります：\n    ${store}\n  この鍵とパスワードは、アプリを更新するたびに使います。**なくすと同じ鍵では更新できなくなります。**\n  鍵のファイルは別の場所（USB メモリなど）にも写し、パスワードは紙にも控えてください。他の人には渡さないでください。`);
    if (!pass) {
      pass = await ask('  鍵のパスワードを決めて入力してください（6文字以上。入力した文字は表示されません）：', true);
      if (pass !== await ask('  確認のため、もう一度入力してください：', true)) stop('2回の入力が同じではありませんでした。もう一度実行してください。');
    }
    if (pass.length < 6 || /[^\x21-\x7e]/.test(pass)) stop('パスワードは、半角の英数字・記号で6文字以上にしてください（空白や全角の文字は使えません）。');
    secret.EVENTBOOK_KEYSTORE_PASSWORD = pass;
    mkdirSync(path.dirname(store), { recursive: true });
    const made = keytool(['-genkeypair', '-keystore', store, '-storetype', 'PKCS12', '-alias', ALIAS, '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000',
      '-storepass:env', 'EVENTBOOK_KEYSTORE_PASSWORD', '-keypass:env', 'EVENTBOOK_KEYSTORE_PASSWORD', '-dname', 'CN=Event Book']);
    if (made.status || !existsSync(store)) stop('鍵を作れませんでした：\n' + `${made.stdout || ''}${made.stderr || ''}`.trim());
    console.log('  ✔ 鍵を作りました。');
  } else {
    if (!pass) pass = await ask(`  鍵（${store}）のパスワードを入力してください（入力した文字は表示されません）：`, true);
    secret.EVENTBOOK_KEYSTORE_PASSWORD = pass;
  }
  const seen = keytool(['-list', '-keystore', store, '-alias', ALIAS, '-storepass:env', 'EVENTBOOK_KEYSTORE_PASSWORD']);
  if (seen.status) stop(`鍵を開けませんでした。パスワードが違うか、別の鍵のファイルです（${store}）。`);

  say('Google Play に出すファイルを作っています（Gradle。はじめは数分かかります）');
  const signing = { EVENTBOOK_KEYSTORE: store, EVENTBOOK_KEYSTORE_PASSWORD: pass, EVENTBOOK_KEY_ALIAS: ALIAS, EVENTBOOK_KEY_PASSWORD: pass };
  const built = WIN ? run(path.join(root, 'android', 'gradlew.bat'), ['bundleRelease'], { env: { ...env, ...signing } }) : run('sh', ['gradlew', 'bundleRelease'], { cwd: path.join(root, 'android'), env: { ...env, ...signing } });
  const bundle = path.join(root, 'android', 'app', 'build', 'outputs', 'bundle', 'release', 'app-release.aab');
  if (built || !existsSync(bundle)) stop('ビルドに失敗しました。上のメッセージを見てください。');
  /* Signed, and by this key: Google Play takes no other. */
  const signed = spawnSync(tool('jarsigner'), ['-verify', bundle], { encoding: 'utf8', env: { ...process.env, ...env } });
  if (signed.status || !/jar verified/i.test(`${signed.stdout || ''}${signed.stderr || ''}`)) stop('できたファイルが署名されていません：\n' + `${signed.stdout || ''}${signed.stderr || ''}`.trim());
  const gradleFile = readFileSync(path.join(root, 'android', 'app', 'build.gradle'), 'utf8');
  const code = (/versionCode\s+(\d+)/.exec(gradleFile) || [])[1] || '1', version = (/versionName\s+"([^"]+)"/.exec(gradleFile) || [])[1] || '1.0.0';
  const folder = path.join(root, 'release'), file = path.join(folder, `eventbook-${version}-${code}.aab`);
  mkdirSync(folder, { recursive: true });
  copyFileSync(bundle, file);
  console.log(`\n✔ できました（版 ${version}、番号 ${code}、${(statSync(file).size / 1048576).toFixed(1)} MB）：\n    ${file}\n
  これを Google Play Console の「新しいリリースを作成」でアップロードします。
  掲載文・画像・質問への答えは store/google-play/ にあります（はじめに store/google-play/README.md を読んでください）。
  ・次に更新を出すときは、android/app/build.gradle の versionCode を1つ増やしてから、もう一度このコマンドを実行します。
  ・鍵のファイル（${store}）とパスワードは、なくさないように控えておいてください。\n`);
}

/* ---------- 2. a device ---------- */
/* The virtual devices this computer has. When it has none and the SDK's command-line tools are there, one is made. */
function virtualDevice() {
  if (!existsSync(emulator)) stop('Android のエミュレータが入っていません。Android Studio の「SDK Manager → SDK Tools」で「Android Emulator」にチェックを入れてください。');
  const list = () => out(emulator, ['-list-avds'], env).split('\n').map(l => l.trim()).filter(l => /^[\w.-]+$/.test(l));
  const wanted = value('avd');
  if (wanted) return list().includes(wanted) ? wanted : stop(`仮想デバイス「${wanted}」がありません。あるのは：${list().join('、') || '（なし）'}`);
  if (list().length) return list()[0];
  const tools = path.join(sdk, 'cmdline-tools', 'latest', 'bin'), bat = name => path.join(tools, WIN ? name + '.bat' : name);
  if (!existsSync(bat('avdmanager'))) stop('仮想デバイス（エミュレータの端末）がまだありません。\n  Android Studio を開き、「More Actions → Virtual Device Manager」（または「Tools → Device Manager」）→「Create Device」で1つ作ってから、もう一度 npm run android を実行してください。');
  const abi = process.arch === 'arm64' ? 'arm64-v8a' : 'x86_64';
  const images = path.join(sdk, 'system-images');
  const have = existsSync(images) ? readdirSync(images).sort((a, b) => b.localeCompare(a, 'en', { numeric: true })).flatMap(api => readdirSync(path.join(images, api)).filter(tag => existsSync(path.join(images, api, tag, abi))).map(tag => `system-images;${api};${tag};${abi}`)) : [];
  const image = have[0] || `system-images;android-36;google_apis;${abi}`;
  if (!have.length) {
    say(`仮想デバイス用の Android（${image}）を入れます。1〜2GB のダウンロードです。使用許諾を尋ねられたら y で進めてください。`);
    if (run(bat('sdkmanager'), ['--install', image], { env })) stop('Android のシステムイメージを入れられませんでした。Android Studio の Device Manager から仮想デバイスを作ってください。');
  }
  say('仮想デバイス「eventbook」を作ります');
  /* avdmanager asks whether a custom hardware profile is wanted: no. */
  const made = run(bat('avdmanager'), ['create', 'avd', '--force', '-n', 'eventbook', '-k', image, '-d', 'pixel_6'], { input: 'no\n', stdio: ['pipe', 'inherit', 'inherit'], env });
  if (made || !list().includes('eventbook')) stop('仮想デバイスを作れませんでした。Android Studio の Device Manager から作ってください。');
  return 'eventbook';
}
async function device() {
  const pick = choose(plugged(), { device: value('device'), avd: value('avd'), phone: flag('phone') });
  if (pick.missing) stop(`端末 ${pick.missing} がつながっていません。つながっているのは：${plugged().map(d => `${d.id}（${d.state}）`).join('、') || '（なし）'}`);
  if (pick.wait) stop((WAIT[pick.wait] || (id => `スマホ（${id}）は「${pick.wait}」の状態で、まだ使えません。ケーブルを抜き差しして、もう一度実行してください。`))(pick.id));
  if (pick.use) {
    if (pick.others.length) console.log(`  ほかにもつながっています：${pick.others.join('、')}（選ぶには npm run android -- --device ID）`);
    return pick.use;
  }
  if (!value('avd')) console.log('\n  USB でつないだスマホは見つからなかったので、エミュレータで動かします。\n  （スマホに入れたいときは npm run android:phone 。見つからない理由の確かめ方が出ます）');
  const name = virtualDevice();
  const log = path.join(os.tmpdir(), 'eventbook-emulator.log');
  say(`エミュレータ「${name}」を起動しています（はじめは数分かかることがあります）`);
  /* On its own, so that it stays when this script is over. What it says goes to a file. */
  spawn(emulator, ['-avd', name, ...(process.env.EVENTBOOK_EMULATOR_FLAGS || '').split(/\s+/).filter(Boolean)], { detached: true, stdio: ['ignore', openSync(log, 'a'), openSync(log, 'a')], env: { ...process.env, ...env } }).unref();
  for (const until = Date.now() + 8 * 60e3; Date.now() < until; await sleep(3000)) {
    const up = devices().find(d => d.startsWith('emulator-') && out(adb, ['-s', d, 'shell', 'getprop', 'sys.boot_completed']).trim() === '1');
    if (up) { await sleep(4000); return up; }
    process.stdout.write('.');
  }
  return stop(`エミュレータが起動しませんでした。Android Studio の Device Manager から一度起動できるか確かめてください（仮想化支援が要ります）。\n  エミュレータの記録：${log}`);
}

if (flag('release')) { await release(); process.exit(0); }

/* ---------- 3. built, installed, started ---------- */
const serial = flag('no-device') ? '' : await device();
say('Android のアプリを作っています（Gradle。はじめは数分かかります）');
const gradle = WIN ? run(path.join(root, 'android', 'gradlew.bat'), ['assembleDebug'], { env }) : run('sh', ['gradlew', 'assembleDebug'], { cwd: path.join(root, 'android'), env });
if (gradle || !existsSync(APK)) stop('ビルドに失敗しました。上のメッセージを見てください。');
if (!serial) { console.log(`\n✔ できました：${APK}\n`); process.exit(0); }

const phone = !serial.startsWith('emulator-');
const name = phone ? `${prop(serial, 'ro.product.model') || serial}（Android ${prop(serial, 'ro.build.version.release')}）` : serial;
/* The app is for Android 7 and later (android/variables.gradle: minSdkVersion). Said here, in words. */
if (phone && Number(prop(serial, 'ro.build.version.sdk')) < 24) stop(`${name} には入れられません。このアプリは Android 7 以上が対象です。`);
say(`${phone ? 'スマホ' : 'エミュレータ'}（${name}）に入れています`);
let put = out(adb, ['-s', serial, 'install', '-r', APK]);
if (/INSTALL_FAILED_UPDATE_INCOMPATIBLE|signatures do not match/i.test(put)) {
  if (!flag('replace')) stop('この端末には、別の鍵で作られた同じアプリが入っているため、上から入れられません。\n  入れ替えるには npm run android -- --replace （端末の中のアプリのデータは消えます。先にアプリの「設定 → バックアップを書き出す」をどうぞ）');
  out(adb, ['-s', serial, 'uninstall', PKG]);
  put = out(adb, ['-s', serial, 'install', '-r', APK]);
}
if (!/Success/.test(put)) stop('端末に入れられませんでした：\n' + put.trim());
out(adb, ['-s', serial, 'shell', 'am', 'start', '-n', `${PKG}/.MainActivity`]);
console.log(`\n✔ アプリを起動しました。${phone ? 'スマホ' : 'エミュレータ'}（${name}）の画面に「イベント予定帳」が出ています。${phone ? '\n  ケーブルを抜いても、アプリはスマホに残ります。' : ''}\n  中の画面を調べるには、パソコンの Chrome で chrome://inspect を開きます。\n`);
