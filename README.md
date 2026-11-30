# イベント予定帳（アプリ版）

Xアカウントを入力すると、その投稿からライブ・舞台・イベントの予定（日付・会場・開場／開演・出番・料金・チケットのリンク）を読み取り、**端末の中に**予定帳を作るアプリです（[Capacitor](https://capacitorjs.com/) 8）。いまは **Android を先に**仕上げています。iPhone 用のプロジェクト（`ios/`）も同じ内容で保っていますが、Mac がないため確認は保留しています。

Web版 [Githitosh/event](https://github.com/Githitosh/event) の読み取りのしくみをそのまま使い、**オフライン完結型**に作り直したものです。

- 画面・プログラム・画像の文字を読むエンジンは、すべて**アプリ本体に同梱**。Webサイトを表示しているのではないので、機内モードでも起動し、保存済みの予定を見たり直したりできます。
- お気に入り・予定・手で直した内容は、**端末の専用の保存領域だけ**に保存します。サーバーはありません。
- 通信するのは、指定したアカウントの投稿と、その画像を読むときだけです。

## できること

| | |
|---|---|
| **読み取り** | `@name` か `https://x.com/name` を入れると、最新の投稿からこれからのイベントを表示。お気に入りは100件まで。複数まとめて登録も可 |
| **一覧・詳細** | 今日／今週末／カレンダー／さがす（名前・会場・都道府県）。同じ日・同じ会場の告知は1件にまとめて出演者を並べる |
| **手で直す** | 題名・日付・終了日・開場・開演・会場・料金を直せる。自分用のメモも付けられる。「この予定を表示しない」で消せる。直した予定には **「編集済み」** の印が付き、**読み取ったままの内容**も並べて表示。投稿を読み直しても残る。「設定 → 手で直した予定」から1件ずつ元に戻せる |
| **ことば** | 日本語／English を「設定」で切り替え（はじめは日本語）。選んだことばは端末に保存 |
| **カレンダー** | 日本語のときは日本のカレンダー（月曜始まり・土曜は青、日曜と祝日は赤・日本の祝日）、English のときはアメリカのカレンダー（日曜始まり・連邦の祝日・午前／午後の時刻）。週の始まりと祝日は、設定で固定もできる |
| **Googleカレンダー** | 「Googleカレンダーに追加」で、内容の入った予定作成ページを開く（Google 公式のリンク。ログインや API は使わない）。追加した予定には印が付き、あとで内容が変わると知らせる。オフラインのときは「あとで追加」の一覧に入る |
| **カレンダーファイル** | 予定を `.ics` ファイルにして共有シートへ（1件ずつ、または今後の予定すべて）。通信は不要 |
| **バックアップ** | お気に入り・予定・手で直した内容を1つのファイルに書き出し、読み込める（機種変更・入れ直し用）。置き場所は自分で選ぶ |
| **通知** | 前日の20時／当日の8時にお知らせ（端末のローカル通知。どこにも送信しない） |
| **画像の告知** | 日付や会場が画像にだけ書かれた告知は、画像の文字を**端末の中で**読み取る（tesseract.js を同梱） |
| **規約** | 利用規約・プライバシーポリシー・しくみの説明・ライセンスをアプリ内に収録（日本語／English）。はじめて開いたときに同意してから読み取りを始める |

見た目だけ確かめるには、アプリの「設定 → サンプル表示を見る」（架空のデータ。何も保存せず、通信もしません）。

## データが残るしくみ

| 置き場所 | 中身 | 消えるとき |
|---|---|---|
| 端末の保存領域（Capacitor Preferences ＝ iPhone では UserDefaults、Android では SharedPreferences） | お気に入り、手で直した内容、設定、カレンダーに追加した印 | アプリを削除したとき／「この端末のデータをすべて消す」 |
| アプリ専用フォルダのファイル（iPhone では `Library/eventbook/`） | アカウントごとの読み取った予定、画像を読んだ記録 | 同上 |
| **Googleカレンダー**（利用者が追加したもの） | 予定の題名・日時・場所・出演者・元の投稿へのリンク | アプリのデータを消しても**残る** |
| **バックアップのファイル**（利用者が書き出したもの） | お気に入りと予定のすべて | 利用者が置いた場所に**残る** |

ブラウザの保存領域（`localStorage` など）は使いません。iPhone のブラウザは、7日間開かなかったサイトの保存内容を消すことがあり、アプリの中の Web 表示の保存領域も空き容量が足りないと消されることがあるためです（`test/policy.test.mjs` で使っていないことを確かめています）。端末自体のバックアップ（iCloud／Google）を使っていれば、上の2つはそのバックアップにも入ります。

## 通信する相手

アプリが通信する先は次の3つだけです（`src/index.html` の Content-Security-Policy で止めています）。

| 相手 | いつ |
|---|---|
| `api.fxtwitter.com` | 指定したアカウントの最新の投稿を読むとき |
| `api.vxtwitter.com` | FxTwitter が答えないとき |
| `pbs.twimg.com` | 投稿の画像を表示するとき・画像の文字を読むとき（読み取りそのものは端末の中） |

- 読むのは**入力されたアカウントだけ**。検索も、検索の予想表示（サジェスト）もありません。
- 一度に2件ずつ、間を0.5秒。30分以内に読んだアカウントは自動では読み直しません（Web版と同じきまり）。
- 利用規約に同意するまで、どこにも通信しません。端末がオフラインのときも、どこにも問い合わせません。
- 祝日は端末の中で計算しています（`src/lib/holidays.mjs`）。祝日やカレンダーの外部サービスは使いません。
- Googleカレンダー・元の投稿・チケットのページは、リンクとしてブラウザ（または各社のアプリ）で開きます。

> **FxTwitter と vxTwitter は、X の公式 API ではありません**（第三者が運営する無料のサービス）。持ち主の判断（2026年11月29日、`AGENTS.md`）でこの2つを使っています。止まったり形が変わったりすると新しい投稿は読めなくなります（保存済みの予定は残ります）。ストア審査での扱いは [docs/store-review.md](docs/store-review.md) の「気をつける点」を見てください。読み取りの出入口は `src/lib/readers.mjs` の1か所だけなので、別の方法に替えるときはそこを替えます。

## Android で動かす

### パソコンのエミュレータで動かす（Windows・Mac・Linux）

用意するもの：Node.js 22 以上と [Android Studio](https://developer.android.com/studio)。Android Studio を入れて一度起動すると、Android SDK・エミュレータ・JDK・仮想デバイス（エミュレータの端末）が一緒に入ります。

```bash
git clone https://github.com/Githitosh/app_event.git
```

```bash
cd app_event
```

```bash
npm ci
```

```bash
npm run android
```

`npm run android`（`scripts/android.mjs`）が、次のことを順にします。終わると、**エミュレータの画面にアプリが出ています。**

![Android のエミュレータで動いているところ：はじめの画面、カレンダー、編集、English の設定、カレンダーファイルの共有](docs/screens/android-emulator.jpg)

（GitHub Actions の Android エミュレータで撮った画面です。左端は、上の4つのコマンドを実行した直後。予定は架空のものです。）

1. アプリの中身を作る（`src/` → `www/` → `android/`）。
2. 端末を見つける。USB でつないだ実機（「開発者向けオプション → USB デバッグ」がオン）か、動いているエミュレータがあればそれを使い、なければ Android Studio の仮想デバイスでエミュレータを起動する（はじめは数分かかります）。
3. Android のアプリをビルドして（Gradle。はじめは数分かかります）、入れて、起動する。

| こうしたいとき | |
|---|---|
| 仮想デバイスを選ぶ | `npm run android -- --avd 名前`（名前は Android Studio の Device Manager に出ているもの。空白は `_`） |
| つないだ実機を選ぶ | `npm run android -- --device ID`（ID は `adb devices` で出るもの） |
| 作るだけ（APK） | `npm run android:apk` → `android/app/build/outputs/apk/debug/app-debug.apk` |
| Android Studio で開く | `npm run android:studio` |
| 別の鍵で作った版が入っていて上書きできない | `npm run android -- --replace`（端末の中のアプリのデータは消えます） |

うまくいかないとき：

- 「Android SDK が見つかりません」：Android Studio を一度起動して、はじめの設定を終わらせてください。別の場所に入れたときは、環境変数 `ANDROID_HOME` にその場所を入れます。
- 「仮想デバイスがまだありません」：Android Studio の「More Actions → Virtual Device Manager」→「Create Device」で1つ作ります。
- エミュレータが起動しない：Android Studio の Device Manager から一度起動できるか確かめてください（パソコンの仮想化支援が要ります）。
- アプリの中の画面を調べる：パソコンの Chrome で `chrome://inspect` を開きます（起動に失敗したときは、アプリの画面にも理由を表示します）。

`npm ci` は Capacitor の公式パッケージ（`package.json` に版を固定）と、ビルドに使う esbuild だけを入れます。`node tools/check-apk.mjs （APKのパス）` で、できた APK の権限と中身を確かめられます。

### 実機に入れる：GitHub で作られた APK を使う

このリポジトリは、プッシュのたびに GitHub Actions が Android 用のアプリ（APK）を作り、Android のエミュレータで実際に動かして確かめています（`.github/workflows/android.yml`）。その APK を、そのまま自分の端末に入れられます。パソコンに開発の道具は要りません。

1. GitHub の [Actions → Android](https://github.com/Githitosh/app_event/actions/workflows/android.yml) を開き、いちばん上の、緑のチェックが付いた実行を開く。
2. 下の **Artifacts** から `eventbook-debug-apk` をダウンロードする（GitHub にログインが必要です）。zip の中に `app-debug.apk` があります。
3. `app-debug.apk` を Android の端末へ送り（USB、Google ドライブ、メールなど）、端末で開いてインストールする。はじめてのときは「提供元不明のアプリ」の許可を求められます。

> これは**試すための版（デバッグ版）**です。作るたびに署名の鍵が変わるため、前に入れた版の上から入れられないことがあります。そのときは前の版をアンインストールしてから入れ直します（**端末の中のデータは消えます**。先に「設定 → バックアップを書き出す」で書き出しておけば、入れ直したあとに読み込めます）。同じ鍵で作りつづけるには、下の「Google Play に出す版を作る」の鍵を使います。

### Android で確かめる順番

エミュレータでは `test/android/smoke.mjs` が自動で通しています（★の付いた項目）。実機では、とくに★のない項目を見てください。

1. ★ **はじめての起動**：「ようこそ」の画面が出る。ことばを切り替えられる。「はじめる」で始まる。
2. **読み取り**：`@` でアカウントを入れて「イベントを見る」→ 予定が出る →「お気に入りに登録」。（実際の読み取り先へつなぐので、自動の試験には入れていません）
3. ★ **編集が残る**：予定を開いて「編集」→ 題名やメモを変えて「保存」→「編集済み」の印 → アプリを終了して開き直しても残っている。
4. ★ **機内モードで起動**：機内モードにしてアプリを開き直す。画面が出て、上に「オフライン：…」と出る。保存済みの予定を見られる・直せる。
5. ★ **ことばとカレンダー**：「設定」で English に → カレンダーが日曜始まり・アメリカの祝日になる。日本語に戻すと月曜始まり・日本の祝日。「週の始まり」で日曜／月曜に決めておくこともできる。
6. **Googleカレンダー**：予定を開いて「Googleカレンダーに追加」→ ブラウザ（または Google カレンダーのアプリ）で内容の入った画面が開く → 戻ると「カレンダーに追加済み」の印。機内モードでは「あとで追加」に入る。
7. ★ **カレンダーファイル**：「カレンダーファイル（.ics）」→ 共有の画面が出る。
8. ★ **バックアップ**：「設定 → バックアップを書き出す」→ 保存先を選ぶ →「この端末のデータをすべて消す」→「バックアップを読み込む」で元に戻る。（自動の試験は、読み込みと全消去を確かめています）
9. ★ **通知**：「設定 → 通知」をオン →（Android 13 以上では）許可を求められる →「いま n 件の通知を予約しています」。**実際に時刻になって通知が出ること**は、実機で見てください。
10. ★ **画像の告知**：画像の文字を読むエンジンが端末の中で動く。実際の告知画像での読み取りは、画像に日時が書かれた投稿のあるアカウントで見てください。
11. ★ **戻るボタン**：前の画面に戻る。いちばん手前の画面では、アプリが後ろに下がる。
12. **見た目**：ステータスバー／ナビゲーションバーに重ならない。ダークモード。下へ引っぱって更新。

### Google Play に出す版を作る

Google Play に出すのは、**自分の鍵で署名した**リリース版（`.aab`）です。鍵はリポジトリに入れません。

1. 鍵を作る（一度だけ。JDK の `keytool` を使います。できたファイルとパスワードは、なくさないように別の場所にも控えてください）：

```bash
keytool -genkeypair -v -keystore eventbook-upload.jks -alias eventbook -keyalg RSA -keysize 2048 -validity 10000
```

2. 鍵の場所とパスワードを環境変数で渡して作る（`android/app/build.gradle` が読みます。`EVENTBOOK_KEYSTORE` は絶対パスで）：

```bash
EVENTBOOK_KEYSTORE=/path/to/eventbook-upload.jks EVENTBOOK_KEYSTORE_PASSWORD=... EVENTBOOK_KEY_ALIAS=eventbook EVENTBOOK_KEY_PASSWORD=... ./gradlew bundleRelease
```

できたファイルは `android/app/build/outputs/bundle/release/app-release.aab` です。同じ鍵で `assembleRelease` を使えば、上書きで入れ直せる APK も作れます。出すたびに `android/app/build.gradle` の `versionCode` を1つ増やしてください。

審査で見られる点、説明文の例、データ セーフティの答え方は [docs/store-review.md](docs/store-review.md) にまとめています。ストアは「プライバシーポリシーの URL」を求めます。`docs/privacy.html` と `docs/terms.html`（アプリ内の文面から `node scripts/legal-pages.mjs` で作ったもの）を GitHub Pages で公開できます：Settings → Pages → Source「Deploy from a branch」→ Branch `main` / `/docs` → Save。URL は `https://githitosh.github.io/app_event/privacy.html` になります。

利用規約とプライバシーポリシーの文面は**下書き**です。公開の前に、持ち主が内容を確かめてください（法律の助言ではありません）。

### アプリの ID を変える

いまの ID は `io.github.githitosh.eventbook` です。変えるときは次を同じものにします。

- `capacitor.config.json` の `appId`
- `android/app/build.gradle` の `namespace` と `applicationId`（あわせて `android/app/src/main/java/` の下のフォルダと `MainActivity.java` の `package`、`res/values/strings.xml` の `package_name`・`custom_url_scheme`、`tools/check-apk.mjs` と `test/android/smoke.mjs` の中の ID）
- Xcode：**App** → **Signing & Capabilities** → **Bundle Identifier**

## iPhone（保留中）

`ios/` に Xcode のプロジェクトがあり、アプリの中身（`src/`）は Android と同じものが入ります。ただし **Mac がないため、ビルドも起動もまだ誰も確かめていません。** Android 側で直したことは、そのまま iPhone 側にも入るようにしてあります（画面とプログラムは共通で、`npx cap sync` が両方へ写します）。

Mac が使えるようになったら：Xcode（Capacitor 8 が対応する版。[Capacitor の環境の案内](https://capacitorjs.com/docs/getting-started/environment-setup)）を入れて、

```bash
npm run ios
```

Xcode で **App** → **Signing & Capabilities** → **Team** に自分の Apple ID を選び、iPhone（iOS 16.4 以上）をつないで ▶。確かめる順番は Android と同じです。iPhone でとくに見る点：ノッチ／ホームバーとの重なり、共有シート、通知、アプリの中の Web 表示での画像の文字の読み取り。

## Web版から移る

Web版（githitosh.github.io/event）の保存内容は、アプリとは別の場所にあるので自動では移りません。Web版の「一覧を共有」で出るリンクを、アプリの「追加」の欄に貼り付けると、同じアカウントをまとめて登録できます。

## ファイル

| パス | 内容 |
|---|---|
| `src/index.html` | アプリの枠（見た目と、通信先を止める Content-Security-Policy） |
| `src/app/main.mjs` | 起動、画面の切り替え、状態の表示、下へ引っぱって更新 |
| `src/app/core.mjs` | アプリが覚えていること、端末への保存、アカウントの読み取り、画像の文字の読み取り、通知の予約 |
| `src/app/views.mjs` | 今日・今週末・カレンダー・さがす・お気に入り・追加の画面、予定の表示と編集 |
| `src/app/settings.mjs` | 設定、手で直した予定、あとで追加、規約などのページ、はじめの画面 |
| `src/app/native.mjs` | 端末の機能（保存・共有シート・通知・通信の有無）。Capacitor に触れるのはここだけ |
| `src/app/legal.mjs` | 利用規約・プライバシーポリシー・しくみ・ライセンスの文面（日本語／English） |
| `src/lib/readers.mjs`・`extract.mjs`・`places.mjs`・`ocr.mjs` | 投稿の読み取りとイベントの読み取り（Web版と同じファイル） |
| `src/lib/merge.mjs`・`calendar.mjs` | Web版に、料金とメモの手直し・読み取ったままの内容の保持・説明文の2か国語を足したもの |
| `src/lib/holidays.mjs` | 日本と米国の祝日の計算（通信なし） |
| `src/lib/dates.mjs` | 日付・時刻の書き方、月のカレンダーの並び |
| `src/lib/i18n.mjs` | アプリの文言（日本語／English） |
| `src/lib/ics.mjs` | カレンダーファイル（iCalendar） |
| `src/lib/backup.mjs` | バックアップの形と、読み込むときの確かめ |
| `src/lib/reminders.mjs` | どの通知を予約するか |
| `src/lib/store.mjs` | 端末への書き込みの順番と重複の整理 |
| `src/vendor/tesseract/` | 画像の文字を読むエンジン（tesseract.js 7.0.0、Apache-2.0）と日本語の学習データ |
| `scripts/build.mjs` | `src/` → `www/`（1本の `app.js` にまとめる） |
| `scripts/android.mjs` | `npm run android`：ビルドして、エミュレータ（か実機）に入れて表示する |
| `scripts/serve.mjs` | 手元のブラウザで見る |
| `scripts/legal-pages.mjs` | 規約のページ（`docs/*.html`）を書き出す |
| `tools/make-assets.cjs` | アイコンと起動画面を描く（アプリのマークから。写真やよその素材は使っていません） |
| `tools/check-apk.mjs` | できた APK の権限と中身を確かめる |
| `ios/`・`android/` | Capacitor のネイティブプロジェクト |
| `test/` | テスト（`npm test`）。`test/e2e/run.cjs` はブラウザで画面を通すテスト、`test/android/smoke.mjs` は Android のエミュレータでアプリそのものを動かすテスト |
| `.github/workflows/` | プッシュのたびに、テスト、Android のビルド、エミュレータでの実動作の確認をする |
| `docs/` | 審査向けの資料、公開用の規約ページ |

## 手元で動かす

```bash
npm test
```

```bash
npm run serve
```

`http://127.0.0.1:8000/` をブラウザで開きます（`?demo=1` でサンプル表示）。ブラウザでは、端末の保存・共有シートはブラウザのもので代わりをし、通知は使えません。

```bash
npm run test:e2e
```

スマホ幅のブラウザで、はじめの起動から、読み取り・手直し・再起動・オフライン・ことばの切り替え・バックアップまでを通して確かめます（Playwright が必要。読み取り先は代役なので、どこにも通信しません）。`SHOTS=フォルダ名` を付けると、途中の画面を画像で残します（ストアの画面写真の下書きに使えます）。

## 確かめたこと・まだのこと

**確かめたこと**（2026年11月30日）

- `npm test`：100件。Web版から引き継いだ読み取りのテスト53件に、祝日（日本：2026年の全日、2025〜2030年の春分・秋分、振替休日、2020・2021年の特例。米国：2026年の全日と、土日に当たったときの振替）、日付の書き方、文言（日本語と English で同じ項目がそろっていること）、カレンダーファイル、バックアップ、保存、通知の予約、手直し、通信先や権限のきまりのテストを足しました。
- `npm run test:e2e`：15の場面。スマホ幅の Chromium で、読み取り先に代役を立てて確かめました：はじめの画面と同意、アカウントの読み取りと登録、日本のカレンダー（月曜始まり・祝日）、手直しと「編集済み」の印、開き直しても残ること、オフラインで起動して見る・直す、オフラインでの `.ics` と「あとで追加」、通信が戻ってからの Googleカレンダーへのリンク、English と米国のカレンダー、全画面を日本語と English で開く、非表示と元に戻す、バックアップ→全消去→読み込み、バックアップでないファイルの拒否、画像の文字を読むエンジン、サンプル表示。オフラインの場面で、外へ1回も問い合わせていないことも確かめています。
- **Android（GitHub Actions、`.github/workflows/android.yml`）**
  - ビルドが通り、できた APK の中身が意図どおりであること（`tools/check-apk.mjs`）：求める権限は `INTERNET`・`ACCESS_NETWORK_STATE`・`POST_NOTIFICATIONS`・`RECEIVE_BOOT_COMPLETED`・`WAKE_LOCK` だけ（ほかに、AndroidX がアプリの中だけで使う内部の権限が1つ）、ネイティブのライブラリは0、アプリの中身（`app.js`・読み取りエンジン・学習データ）がそろっていること。
  - **`git clone` → `npm ci` → `npm run android`** を、仮想デバイスのある Linux の機械でそのまま実行して、エミュレータ（Android 16）が起動し、アプリが作られ、入り、前面に出ること。
  - Windows の機械で、同じスクリプトでビルドまで通ること（`npm run android:apk`）。
  - **エミュレータでアプリそのものを動かす試験**（`test/android/smoke.mjs`、Android 14 と Android 16）：アプリの中のファイルから起動する／同意が端末の保存領域（SharedPreferences）に入る／機内モードで「オフライン」と出る／オフラインでバックアップを読み込める／予定を手で直せる／**アプリを止めて機内モードのまま開き直しても、すべて残っている**（アプリ専用フォルダのファイルも確認）／English と米国のカレンダー／通知が Android に予約される（設定画面へ飛ばされない）／**画像の文字を読むエンジンが Android の Web 表示の中で実際に文字を読む**／カレンダーファイルが Android の共有の画面に届く／戻るボタン（前の画面へ、はじめの画面ではアプリが下がる）／全消去で端末から消える。この試験の間、端末は機内モードで、外へは問い合わせていません。
  - この確認で見つけて直した不具合：学習データが `.gz` のままだと Android が名前を変えてしまい読み取りエンジンが動かない／通知をオンにすると Android の設定画面へ飛ばされる／起動画面のマークがアプリの上に重なって描かれる／戻るボタンで画面の途中からアプリが下がる。
- `npx cap sync`（iOS・Android とも）が通ること、Xcode のプロジェクトファイルが読めること。

**まだのこと**

- **手に持てる Android の実機での確認。** エミュレータは Pixel 相当の1機種で、Web 表示の版は 113 と 133 です。次は実機で見てください：
  - 実際の読み取り（FxTwitter・vxTwitter へつないで、アカウントの予定が出ること。自動の試験は外へつながないので入れていません）
  - 予約した通知が、時刻になって実際に出ること（機種の省電力の設定によっては遅れることがあります）
  - 「Googleカレンダーに追加」でブラウザや Google カレンダーのアプリが開くこと
  - Web 表示が新しい端末（版 140 以上）での、ステータスバー／ナビゲーションバーとの重なり（エミュレータの版では通らない経路です）
  - ダークモードの見た目、実際の告知画像での文字の読み取りの出来
- **Windows でのエミュレータの起動**（`npm run android` の後半）。GitHub の Windows の機械ではエミュレータを動かせないため、Windows はビルドまでの確認です。
- **iPhone のすべて**（ビルド、起動、実機）。保留中です。
- Google Play・App Store への提出と審査。

実機で動かして困ったことがあれば、Chrome の `chrome://inspect` で出るメッセージと一緒に Issues に書いてください。
