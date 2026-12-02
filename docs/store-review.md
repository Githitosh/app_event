# ストア審査のための資料

Google Play / App Store に出すときの、説明の材料と文例です。**審査の通過を約束するものではありません。** とくに下の「気をつける点」の 1 は、出す前に持ち主が判断することです。

いまは Android を先に仕上げています（iPhone 版は保留中）。Google Play に出すまでの流れは次のとおりです。

1. Play Console にデベロッパー登録する（登録料が一度かかります）。
2. 自分の鍵で署名したリリース版（`.aab`）を作る（`npm run android:release`。README「Google Play に出す版を作る」）。**Play Console に入れる文・画像・質問への答えは [store/google-play/](../store/google-play/README.md) にあります**（下の 3 の Google Play 用の文は、そちらが最新です）。
3. Play Console でアプリを作り、ストアの掲載情報（下の 3）、データ セーフティ（下の 4）、コンテンツのレーティング、プライバシーポリシーの URL を入れる。
4. テスト版として出す。**個人のデベロッパーアカウントは、製品版として公開する前に、クローズドテスト（決められた人数のテスター・決められた日数）を求められることがあります。** 人数と日数は Play Console の案内で確かめてください。
5. 製品版として審査に出す。

## 1. 「Webサイトを表示するだけのアプリ」ではないこと

Google Play のポリシー（「WebView とアフィリエイト スパム」「最低限の機能」）も、App Store Review Guidelines 4.2（最低限の機能）も、Webサイトをそのまま包んだだけのアプリを認めていません。このアプリは次のとおりです。

| 見られる点 | このアプリ |
|---|---|
| 表示しているのは遠くのWebサイトか | いいえ。画面・プログラム・画像の文字を読むエンジンは、すべてアプリの中にあります（`www/`）。アプリが開く URL はありません |
| 通信がないと使えないか | いいえ。機内モードで起動し、保存済みの予定の一覧・カレンダー・検索・編集・メモ・`.ics` の書き出し・バックアップ・言語の切り替えが動きます |
| 端末の機能を使っているか | 端末の保存領域（Android：SharedPreferences とアプリ専用フォルダ／iPhone：UserDefaults とアプリ専用フォルダ）、ローカル通知（リマインダー）、共有シート（お気に入りの共有、`.ics`、バックアップ）、ファイルの読み込み（バックアップ）、通信状態の検知 |
| 利用者が作るデータがあるか | 予定の手直し（題名・日時・会場・都道府県）、メモの書き直し、非表示、お気に入りの一覧。どれも端末に残り、バックアップで持ち出せます |
| 同じことがWebでもできるだけではないか | Web版は、ブラウザの保存領域が一定期間で消える・通知がない・ファイルを共有シートに渡せない、という違いがあります |

## 2. 審査向けメモの例

Google Play では「アプリのコンテンツ → アプリのアクセス権」で「すべての機能が特別なアクセス権なしで利用できる」を選び、審査担当者向けのメモ欄があれば下の文を使います。App Store では App Review Information → Notes に入れます。

### 日本語

```
このアプリは、利用者が名前を入力した X（旧Twitter）のアカウントの公開投稿から、
ライブ・舞台・イベントの予定（日付・会場・時間）を端末の中で読み取り、予定帳として
保存・表示するアプリです。

■ Webサイトの表示ではありません
画面・プログラム・画像の文字を読むエンジン（tesseract.js）は、すべてアプリに同梱して
います。アプリが読み込むリモートのWebページはありません。機内モードでも起動し、
保存済みの予定の閲覧・検索・カレンダー表示・編集・メモ・カレンダーファイル(.ics)の
書き出し・バックアップが動作します。

■ 試し方（ログインは不要です）
1. 起動して「はじめる」を押します。
2. いちばん手早い確認：「設定」→「サンプル表示を見る」で、架空のデータによる全画面を
   通信なしで確認できます。
3. 実際の読み取り：上の入力欄に @（公開アカウント名）を入れて「イベントを見る」→
   「お気に入りに登録」。
   例：（提出時に、最近イベントを告知している公開アカウントを2〜3件書く）
4. 予定を開いて「編集」→ 題名や時刻を変えて「保存」→「編集済み」の印が付き、メモの中の同じ言葉も直ります。
5. 機内モードにしてアプリを再起動しても、同じ内容が表示されます。
6. 「設定」で English に切り替えると、表示とカレンダー（週の始まり・祝日）が変わります。

■ データとプライバシー
会員登録・ログイン・広告・アクセス解析・トラッキングはありません。データは端末に
保存されます。通信先は、投稿を読むための
api.fxtwitter.com / api.vxtwitter.com と、投稿の画像の文字を読むため・お気に入りに登録した
アカウントのアイコンを取得するための pbs.twimg.com の3つです（アプリ内の「設定 → アプリ」「プライバシーポリシー」に記載）。

■ 通知
リマインダーはローカル通知です。許可は、利用者が「設定 → 通知」をオンにしたときだけ
求めます。プッシュ通知は使いません。

■ 利用者が見る投稿について
表示するのは、利用者が自分で名前を指定したアカウントの投稿だけです（検索やおすすめは
ありません）。予定を開いて「非表示」で個別に非表示に、「お気に入りから外す」で
アカウントごと非表示にできます。センシティブと印の付いた投稿は読み取りません。
連絡先：https://github.com/Githitosh/app_event/issues
```

### English

```
This app reads, on the device, the events (day, place, times) announced in the public
posts of the X (formerly Twitter) accounts the user names, and keeps them as a date book.

NOT A WEB SITE IN A WRAPPER
Every screen, all the code and the engine that reads the words in pictures (tesseract.js)
are bundled inside the app. The app loads no remote web page. It starts in airplane mode,
where browsing, search, the calendar, editing, notes, calendar-file (.ics) export and
backup all work on what is stored on the device.

HOW TO TRY IT (no sign-in)
1. Launch the app and press "Start" ("はじめる"). The language can be set to English on
   that first screen.
2. Quickest look: Settings > "See a sample (made-up data)" shows every screen with
   made-up data, with no network use.
3. Real reading: type @ and a public account name in the field at the top, press
   "Show events", then "Add to favorites".
   Examples: (fill in 2–3 public accounts that are announcing events at submission time)
4. Open an event, press "Edit", change the title or a time, press "Save": the event
   is marked "Edited", and the same words in its memo are corrected with it.
5. Turn on airplane mode and relaunch: the same content is shown.
6. Settings > English / 日本語 switches the UI and the calendar (first day of the week,
   public holidays of the United States / Japan).

DATA AND PRIVACY
No account, no sign-in, no ads, no analytics, no tracking. Data is kept on the device.
The app connects to api.fxtwitter.com and
api.vxtwitter.com (to read posts) and pbs.twimg.com (to read the words in the posts' pictures, and to
fetch the icon of an account kept as a favorite, of which a small copy is kept on the device). See
Settings > "App" and "Privacy Policy" in the app.

NOTIFICATIONS
Reminders are local notifications. Permission is requested only when the user turns
reminders on in Settings. No push notifications.

CONTENT
Only the posts of accounts the user explicitly names are shown (no search, no
recommendations). An event can be hidden (open it, "Hide") and an account removed
("Remove from favorites"). Posts flagged as sensitive are not read.
Contact: https://github.com/Githitosh/app_event/issues
```

## 3. ストアの説明文の例

### 日本語

**名前**：イベント予定帳　**サブタイトル**（30字まで）：推しの予定を、端末の中の予定帳に

```
Xアカウントを入れるだけで、その投稿からライブ・舞台・イベントの予定を読み取り、
あなたの端末の中に予定帳を作ります。歌手・俳優・芸人・アイドル・作家、どんな
アカウントでも。

● 入れるとすぐ表示
@name を入れると、最新の投稿からこれからのイベント（日付・会場・開場／開演・
出番・料金・チケットのリンク）を表示します。

● お気に入りをまとめて
お気に入りに登録したアカウントの予定を、今日・今週末・カレンダー・
検索でまとめて見られます。同じ日・同じ会場の告知は1件にまとめます。

● オフラインで使える
一度読み取った予定は端末に保存され、機内モードでも見られます。会場へ向かう
地下鉄の中でも、電波のないライブハウスでも。

● 読み違いは手で直せる
題名・日時・会場を直せます。メモ（投稿の文章）には、整理番号や待ち合わせなど
自分の覚え書きも書き足せます。直した予定には「編集済み」の印が付き、いつでも
元に戻せます。

● 画像の告知も読み取る
日付や会場が画像（フライヤー、月間スケジュール）にだけ書かれた告知は、画像の
文字を端末の中で読み取ります。

● カレンダーと通知
Googleカレンダーに追加、カレンダーファイル（.ics）の書き出し、お知らせ（通知）に
対応。お知らせする日（当日〜1週間前）と時刻は、設定で選べます。

● 日本語／English
English を選ぶと、アメリカのカレンダー（日曜始まり・連邦の祝日）になります。

● データは端末に保存
会員登録・ログイン・広告・トラッキングはありません。お気に入りも予定も、
この端末に保存されます。バックアップはファイルで、あなたの好きな場所へ。

ご注意：予定は投稿から自動で読み取った推定です。お出かけ前に元の投稿をご確認
ください。本アプリは X Corp.、Google とは関係ありません。
```

**Google Play の「簡単な説明」**（80字まで）：`Xアカウントの投稿からライブ・舞台の予定を読み取り、端末の中に予定帳を作ります。オフラインで見られます。`

**App Store のキーワード**（100字まで、カンマ区切り）：`ライブ,イベント,予定,スケジュール,推し活,舞台,コンサート,カレンダー,オフライン,チケット`

### English

**Name**: Event Book　**Subtitle**: Your favorites' shows, kept offline

```
Enter an X account and Event Book reads the concerts, plays and events its posts
announce, and keeps them as a date book on your device. Singers, actors, comedians,
idols, writers: any account.

• Shows at once
Enter @name to see the coming events read from its latest posts: the day, the venue,
doors and start, the price and the ticket link.

• Your favorites together
Keep the accounts you like and see their events together: today, this weekend, a
calendar, search. The same event announced by several accounts is shown once.

• Works offline
What was read is kept on your device and can be seen in airplane mode.

• Correct it by hand
Fix a title, a day, a time or a venue, and write your own notes into an event's
memo (which starts as the post's words). A corrected event is marked "Edited", and
any correction can be undone.

• Reads pictures too
Announcements whose day and place are only in a picture are read on your device.

• Calendar and reminders
Add to Google Calendar, export calendar files (.ics), get reminders. You choose the
day (from the day itself to a week before) and the time of each reminder.

• English / 日本語
With English the calendar is that of the United States; with Japanese, Japan's.

• Your data is kept on your device
No account, no sign-in, no ads, no tracking. Your favorites and events are kept on
this device. A backup is a file you keep wherever you like.

Note: events are estimates read automatically from posts, most of which are written
in Japanese. Please check the original post before you go. This app is not affiliated
with X Corp. or Google.
```

**Google Play short description** (up to 80 characters): `Reads events from the X accounts you name and keeps them on your device, offline.`

## 4. プライバシーの申告

**App Store（App Privacy）**：「データを収集しません（Data Not Collected）」。開発者は何も受け取らず、解析やトラッキングの部品（SDK）も入っていません。トラッキング：いいえ。`ios/App/App/PrivacyInfo.xcprivacy` に、保存に使う2つの API（UserDefaults：CA92.1、ファイルの日時：C617.1）の理由を書いてあります。

**輸出コンプライアンス**：`Info.plist` に `ITSAppUsesNonExemptEncryption = false`（アプリ独自の暗号は使わず、OS の HTTPS だけ）。

**Google Play（データ セーフティ）**：
- 「アプリはユーザーデータを収集または共有しますか」→ いいえ（開発者は何も受け取りません。投稿を読むときにアカウント名が読み取り先へ送られますが、利用者自身が入力して自分のために行う通信で、開発者にも広告・解析の会社にも渡りません。判断に迷うときは Play Console の「収集」「共有」の定義を確かめてください）。
- 通信はすべて暗号化（HTTPS）。
- データの削除：アカウントがないので、削除の申請の窓口は不要です。アプリ内の「この端末のデータをすべて消す」で端末のデータを消せます。
- 対象 API レベル：`android/variables.gradle` の `targetSdkVersion`（いま 36）。Google Play は毎年、新しい API レベルを求めます。
- ネイティブのライブラリ（`.so`）は入っていません（`tools/check-apk.mjs` が数を表示します）。16KB ページサイズの対応は不要です。

**Android の権限**：`INTERNET`（投稿と画像を読む）、`ACCESS_NETWORK_STATE`（オフラインかどうかを知る）、`POST_NOTIFICATIONS`（リマインダー。オンにしたときに求める）、`RECEIVE_BOOT_COMPLETED`・`WAKE_LOCK`（再起動後もリマインダーを残すため、通知プラグインが使う）。正確な時刻のアラームの権限（`SCHEDULE_EXACT_ALARM`）は外してあります（`AndroidManifest.xml`）。

**年齢区分**：アプリ自体に問題のある内容はありませんが、利用者が指定したアカウントの投稿（第三者の内容）を表示します。質問票には、そのとおり答えてください。

**プライバシーポリシーの URL**：`docs/privacy.html` を GitHub Pages で公開（README）。**サポートの URL**：`https://github.com/Githitosh/app_event/issues` か、同じく公開したページ。

## 5. 気をつける点

1. **X の投稿の読み取り方（いちばん大きい点）**
   このアプリは、X の公式 API ではなく、第三者のサービス（FxTwitter・vxTwitter）を通して公開投稿を読みます。Google Play のデベロッパー ポリシー（「デバイスやネットワークでの不正行為」）は、サービスや API を、その利用規約に反する形で使うアプリを認めていません。App Store Review Guidelines 5.2.2 も、第三者のサービスの内容を使うアプリに、そのサービスの利用規約で認められていることを求めています。審査で、X の内容を使う根拠（許諾）を尋ねられることがあり、答えられないと通らないことがあります。また、X の利用規約は、許可のない自動的な取得を制限しています。
   これは持ち主の判断で採っている方式です（`AGENTS.md`。2026年11月30日に、この方式のまま進めると確かめました）。ストアに出すときの選び方は次のとおりです。
   - このまま出して、尋ねられたら方式を正直に説明する（通らないことがありえます）。
   - （X の公式 API に替える案は、有料である限り選びません。持ち主が 2026年12月2日に「有料の限り、使用しない。無料で、可能な限り、進める」と決めています。）
   - ストアには出さず、自分の端末に入れて使う（Android は APK をそのまま入れられます：README「Android で動かす」。iPhone は Xcode から実機へ）。
2. **第三者の内容（Google Play「ユーザー作成コンテンツ」／App Store Guideline 1.2）**：予定を開くと、メモとして**投稿の文章がそのまま**出ます（2026年11月30日の持ち主の選択。Web版と同じ。投稿の画像は表示しません）。**お気に入りに登録した X のアカウントのアイコン（プロフィール画像）は、小さくしたものを端末に保存して表示します**（2026年12月2日の持ち主の選択。それまでは取得も表示もしていませんでした。アイコンの権利がアカウントの持ち主にあることは利用規約に書いてあります。審査で第三者の画像の表示について聞かれたら、この点を説明してください）。元の投稿へのリンクを日付の行に付け、権利が投稿者にあることは利用規約に書いてあります。表示するのは利用者が指定したアカウントだけで、非表示・アカウントの削除ができ、連絡先もアプリ内にあります。それでも、通報のしくみを求められることがあります。そのときは、予定の詳細に「この投稿を X で報告する」案内を足すのが近道です。
3. **審査中に読み取り先が止まっていたら**：審査の人の画面に何も出ないと、未完成と見なされます。審査メモに「サンプル表示」の場所を書いてあるのは、そのためです。提出の直前に、例に挙げるアカウントで予定が出ることを確かめてください。
4. **名前と商標**：アプリ名・説明・画面写真に、X や Twitter のロゴを使わないでください（文中で名前に触れるのは説明として必要な範囲に）。アプリ名「イベント予定帳」が App Store で使えるかは、App Store Connect で確かめてください。
5. **画面写真**：`SHOTS=shots npm run test:e2e` で、架空のデータの画面を画像にできます（下書き用。ストアの決まった大きさには、Xcode のシミュレータで撮り直してください）。実在のアカウントの投稿を画面写真に使うと、権利の問題になります。
6. **iPad**：Xcode のプロジェクトは iPhone と iPad の両方が対象になっています。iPad でも出すなら iPad の画面写真が要ります。iPhone だけにするなら、Xcode の **App** → **General** → **Supported Destinations** から iPad を外します。

## 6. 出す前の確認

- [ ] 実機で README の「Android で確かめる順番」を通した（iPhone を出すときは iPhone でも）
- [ ] アプリの ID（applicationId / Bundle Identifier）を決めた（Google Play に一度出すと変えられません）
- [ ] 署名の鍵を作り、ファイルとパスワードを安全な場所に控えた
- [ ] 利用規約・プライバシーポリシーの文面を持ち主が読み、連絡先を確かめた（`src/app/legal.mjs` → `node scripts/legal-pages.mjs`）
- [ ] `docs/privacy.html` を公開し、URL を開けることを確かめた
- [ ] 上の「気をつける点」1 を決めた
- [ ] バージョン（`package.json`、Xcode の Version / Build、`android/app/build.gradle` の `versionName` / `versionCode`）をそろえた
