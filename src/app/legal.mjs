/* legal.mjs: the Terms of Use, the Privacy Policy, how the app works and the licences, in both languages.

   Shown inside the app (Settings) with no connection, and written out as web pages for the stores'
   "privacy policy URL" by scripts/legal-pages.mjs (docs/*.html): one text, two places.

   A section is { h, p: [paragraph | [list items]] }. Plain text only: it is shown with textContent. */

export const UPDATED = '2026-11-30';
export const CONTACT = 'https://github.com/Githitosh/app_event/issues';
export const HOSTS = ['api.fxtwitter.com', 'api.vxtwitter.com', 'pbs.twimg.com'];

const terms = {
  ja: {
    title: '利用規約',
    intro: 'この利用規約（以下「本規約」）は、アプリ「イベント予定帳」（以下「本アプリ」）の利用条件を定めるものです。本アプリを利用することで、本規約に同意したものとみなします。',
    sections: [
      { h: '1. 本アプリについて', p: [
        '本アプリは、利用者が指定した X（旧 Twitter）のアカウントの公開投稿から、ライブ・舞台・イベントなどの予定（日付・会場・時間など）を端末の中で読み取り、予定帳として表示する個人向けのアプリです。',
        '本アプリは無料で、現状のまま提供されます。会員登録やログインはありません。',
      ] },
      { h: '2. データの保存場所', p: [
        'お気に入りのアカウント、読み取った予定、手で直した内容、メモ、設定は、すべて利用者の端末の中だけに保存されます。開発者はサーバーを持たず、これらの情報を受け取ることも、見ることもできません。',
        '本アプリを削除すると、端末の中のデータは消えます。残しておきたい場合は、設定の「バックアップを書き出す」でファイルにして、ご自分で保管してください。バックアップのファイルや、Googleカレンダーなどに追加した予定は、利用者が置いた場所に残り、その管理は利用者ご自身が行います。',
      ] },
      { h: '3. 外部サービスの利用', p: [
        '本アプリは、投稿を読むために次の外部サービスへ、端末から直接通信します。',
        [
          'FxTwitter（api.fxtwitter.com）と vxTwitter（api.vxtwitter.com）：指定されたアカウントの公開投稿を読むための、第三者が運営する無料のサービスです。開発者や X Corp. が運営するものではありません。',
          'X の画像配信先（pbs.twimg.com）：投稿に付いている画像の中の文字を、端末の中で読み取るために使います。画像そのものは表示しません。',
        ],
        'これらのサービスは、予告なく停止・変更されることがあります。その場合、新しい投稿は読み取れなくなりますが、端末に保存済みの予定は引き続き表示できます。',
        '「Googleカレンダーに追加」、元の投稿、チケットの販売ページなどのリンクは、ブラウザや各社のアプリで開きます。リンク先のサービスには、それぞれの利用規約とプライバシーポリシーが適用されます。',
        '本アプリが読むのは、利用者が名前を指定したアカウントだけです。検索や、検索の予想表示（サジェスト）はありません。外部サービスに負担をかけないよう、読み取りの回数と間隔を抑えています。',
      ] },
      { h: '4. 読み取った情報の正確さ', p: [
        '予定は、投稿の文章や画像から自動で読み取った推定です。日付・時間・会場・料金などに誤りや抜けがありえます。また、投稿のあとで変更・中止になった内容は反映されないことがあります。',
        'お出かけやチケットの購入の前に、必ず元の投稿や主催者の案内でご確認ください。読み違いは、本アプリの中で手で直せます（直した予定には「編集済み」の印が付きます）。',
      ] },
      { h: '5. 投稿の内容と権利', p: [
        '投稿の文章と画像の権利は、それぞれの投稿者や権利者にあります。本アプリは、利用者が自分で予定を確かめるために、投稿の文章（予定の「メモ」として）と元の投稿へのリンクを表示します。投稿の画像は表示しません。表示された内容を、権利者の許可なく転載・再配布しないでください。',
        '見たくない予定は「この予定を表示しない」で、見たくないアカウントは「お気に入りから外す」で、表示されなくなります。投稿そのものに問題がある場合は、元の投稿から X に報告してください。本アプリの表示について問題がある場合は、下の連絡先までお知らせください。',
      ] },
      { h: '6. 禁止事項', p: [
        [
          '法令や、利用する外部サービスの規約に反する使い方',
          '本アプリを改造するなどして、外部サービスに過度な負担をかける使い方',
          '他人の権利を侵害する使い方、特定の人へのつきまといや迷惑行為につながる使い方',
        ],
      ] },
      { h: '7. 通知', p: [
        'リマインダーの通知は、端末が自分で出すもので、補助的な機能です。端末の設定や状態によっては届かないことがあります。通知だけに頼らず、ご自身で予定をご確認ください。',
      ] },
      { h: '8. 免責事項', p: [
        '本アプリは現状のまま提供され、正確さ、完全さ、特定の目的への適合、継続して使えることを保証しません。',
        '本アプリを使ったこと、または使えなかったことによる損害（予定の読み違いによるイベントへの不参加、チケット代・交通費などの出費、データの消失を含みます）について、開発者は、法令で認められる範囲で責任を負いません。ただし、開発者の故意または重大な過失による場合は、この限りではありません。',
      ] },
      { h: '9. 商標など', p: [
        'X、Twitter、Google、Google カレンダー、その他の名称は、それぞれの権利者の商標または登録商標です。本アプリは、X Corp.、Google LLC、FxTwitter、vxTwitter のいずれとも提携しておらず、これらの承認や後援を受けたものではありません。',
      ] },
      { h: '10. 本規約の変更', p: [
        '本規約は、アプリの更新とあわせて変更することがあります。変更後の規約は、本アプリの中に表示します。',
      ] },
      { h: '11. 準拠法', p: ['本規約は、日本法に基づいて解釈されます。'] },
      { h: '12. 連絡先', p: ['お問い合わせ・不具合の報告：' + CONTACT] },
    ],
  },
  en: {
    title: 'Terms of Use',
    intro: 'These Terms of Use ("Terms") set out the conditions for using the app "Event Book" (イベント予定帳; the "App"). By using the App you agree to these Terms.',
    sections: [
      { h: '1. About the App', p: [
        'The App is for personal use. From the public posts of the X (formerly Twitter) accounts you name, it reads, on your device, the events they announce (the day, the place, the times) and shows them as a date book.',
        'The App is free and is provided as it is. There is no registration and no sign-in.',
      ] },
      { h: '2. Where your data is kept', p: [
        'Your favorite accounts, the events that were read, your corrections, your notes and your settings are all kept on your device only. The developer has no server and can neither receive nor see any of it.',
        'Deleting the App erases the data on the device. To keep it, write a backup file from Settings and store it yourself. Backup files, and events you added to Google Calendar or elsewhere, stay where you put them and are yours to look after.',
      ] },
      { h: '3. Outside services', p: [
        'To read posts, the App connects directly from your device to the following outside services.',
        [
          'FxTwitter (api.fxtwitter.com) and vxTwitter (api.vxtwitter.com): free services run by third parties, used to read the public posts of the accounts you name. They are run neither by the developer nor by X Corp.',
          "X's picture host (pbs.twimg.com): used to read, on your device, the words in the pictures attached to posts. The pictures themselves are not shown.",
        ],
        'These services may stop or change without notice. If they do, new posts can no longer be read, but the events already kept on your device can still be shown.',
        'Links such as "Add to Google Calendar", the original post and ticket pages open in your browser or in those companies\' apps. Each of those services has its own terms and privacy policy.',
        'The App reads only the accounts you name. It does not search, and it offers no search suggestions. It keeps the number and pace of its reads low so as not to burden the outside services.',
      ] },
      { h: '4. Accuracy of what is read', p: [
        'Events are estimates read automatically from the words and pictures of posts. The day, time, place or price may be wrong or missing, and changes or cancellations made after a post may not be reflected.',
        'Before going out or buying a ticket, always check the original post or the organizer\'s own notice. You can correct a misreading by hand in the App (a corrected event is marked "Edited").',
      ] },
      { h: '5. Posts and their rights', p: [
        'The words and pictures of posts belong to their authors and rights holders. The App shows the words of a post (as the memo of an event), with a link to the original, so that you can check an event for yourself. It does not show the pictures of posts. Do not copy or redistribute what is shown without the rights holder\'s permission.',
        'You can stop seeing an event with "Hide this event", and an account by removing it from your favorites. If a post itself is a problem, please report it to X from the original post. If the way the App shows something is a problem, please write to the contact below.',
      ] },
      { h: '6. What you must not do', p: [
        [
          'Use the App against the law or against the terms of the outside services it uses',
          'Alter the App, or otherwise use it, so as to put an excessive load on the outside services',
          'Use the App to infringe the rights of others, or to follow or harass a person',
        ],
      ] },
      { h: '7. Reminders', p: [
        'Reminders are given by your device itself and are only an aid. Depending on the device\'s settings and state they may not arrive. Do not rely on them alone.',
      ] },
      { h: '8. Disclaimer', p: [
        'The App is provided as it is, with no warranty of accuracy, completeness, fitness for a particular purpose or continued availability.',
        'To the extent the law allows, the developer is not liable for any loss arising from the use of the App or from not being able to use it (including missing an event because it was misread, the cost of tickets or travel, and loss of data). This does not apply where the loss is caused by the developer\'s wilful misconduct or gross negligence.',
      ] },
      { h: '9. Trademarks', p: [
        'X, Twitter, Google, Google Calendar and other names are trademarks or registered trademarks of their owners. The App is not affiliated with, endorsed by or sponsored by X Corp., Google LLC, FxTwitter or vxTwitter.',
      ] },
      { h: '10. Changes to these Terms', p: [
        'These Terms may change together with an update of the App. The changed Terms are shown in the App.',
      ] },
      { h: '11. Governing law', p: ['These Terms are governed by the laws of Japan.'] },
      { h: '12. Contact', p: ['Questions and bug reports: ' + CONTACT] },
    ],
  },
};

const privacy = {
  ja: {
    title: 'プライバシーポリシー',
    intro: 'アプリ「イベント予定帳」（以下「本アプリ」）は、利用者の個人情報を集めません。開発者はサーバーを持たず、利用者の情報を受け取りません。',
    sections: [
      { h: '1. 集めない情報', p: [
        [
          '会員登録・ログインはありません。氏名、メールアドレス、電話番号を求めません。',
          '広告、アクセス解析、行動の追跡（トラッキング）はありません。そのための部品（SDK）も入っていません。',
          '位置情報、連絡先、写真、カメラ、マイクは使いません。',
        ],
      ] },
      { h: '2. 端末の中に保存する情報', p: [
        '次の情報は、利用者の端末の中（本アプリ専用の保存領域）だけに保存されます。開発者や第三者には送信されません。',
        [
          'お気に入りに登録した X のアカウント名と表示名',
          '投稿から読み取った予定（日付、時間、会場、料金、投稿の文章、画像から読み取った文字、画像のアドレス、元の投稿へのリンク）',
          '手で直した内容、メモ、表示しないようにした予定',
          '設定（ことば、カレンダー、通知）、Googleカレンダーに追加した印',
        ],
        '端末自体のバックアップ（iCloud や Google のバックアップ）を使っている場合、端末の設定に従って、これらがそのバックアップに含まれることがあります。これは利用者と Apple または Google との間の機能で、開発者は関与しません。',
      ] },
      { h: '3. 外部への通信', p: [
        '本アプリが通信する相手は、次の3つだけです。通信は端末から直接行われ、開発者を経由しません。',
        [
          'api.fxtwitter.com、api.vxtwitter.com：利用者が指定したアカウントの公開投稿を読むとき（アカウントを入力したとき、更新したとき）',
          'pbs.twimg.com：投稿に付いている画像の中の文字を読み取るとき（画像は表示しません）',
        ],
        'これらの通信では、インターネットの通信で一般に伝わる情報（IPアドレス、端末やアプリの種類など）と、読みたいアカウントの名前が、相手のサービスに伝わります。本アプリは、利用者を識別するための番号などを付け加えません。各サービスでの情報の扱いは、それぞれのサービスの方針に従います。',
        '機内モードなど通信できないときは、端末に保存済みの予定を表示します。',
      ] },
      { h: '4. 画像の文字の読み取り', p: [
        '画像の中の文字は、本アプリに同梱した読み取りエンジンが、端末の中で読み取ります。画像を外部の読み取りサービスに送ることはありません。',
      ] },
      { h: '5. Googleカレンダーとカレンダーファイル', p: [
        '「Googleカレンダーに追加」を押すと、その予定の内容（題名、日時、場所、出演者、メモ（投稿の文章、または利用者が書き直したもの）、元の投稿へのリンク）を入れたリンクで、Google のページ（またはアプリ）が開きます。利用者がそこで保存すると、予定は利用者の Google アカウントに保存され、Google のプライバシーポリシーが適用されます。本アプリは Google にログインせず、利用者の Google カレンダーを読むこともありません。',
        'カレンダーファイル（.ics）は端末の中で作られ、利用者が選んだアプリや保存先に渡されます。',
      ] },
      { h: '6. 通知', p: [
        'リマインダーは、端末が自分で出す通知（ローカル通知）です。通知のためのサーバーはなく、端末を識別する情報（プッシュ通知のトークンなど）も取得しません。通知の許可は、利用者がリマインダーをオンにしたときにだけ求めます。',
      ] },
      { h: '7. バックアップのファイル', p: [
        'バックアップのファイルは、利用者が「バックアップを書き出す」を押したときにだけ端末の中で作られ、利用者が選んだ場所に保存されます。中身は上の「2」の情報です。',
      ] },
      { h: '8. データの削除', p: [
        '設定の「この端末のデータをすべて消す」、または本アプリの削除で、端末の中のデータは消えます。Googleカレンダーに追加した予定や、書き出したファイルは、利用者が置いた場所でご自身で削除してください。',
      ] },
      { h: '9. お子さまの利用', p: [
        '本アプリは、どなたの個人情報も集めません。13歳未満のお子さまに向けて作られたものではありません。',
      ] },
      { h: '10. このポリシーの変更', p: [
        'このポリシーは、アプリの更新とあわせて変更することがあります。変更後の内容は、本アプリの中に表示します。',
      ] },
      { h: '11. 連絡先', p: ['お問い合わせ：' + CONTACT] },
    ],
  },
  en: {
    title: 'Privacy Policy',
    intro: 'The app "Event Book" (イベント予定帳; the "App") collects no personal information. The developer has no server and receives nothing about you.',
    sections: [
      { h: '1. What is not collected', p: [
        [
          'There is no registration and no sign-in. The App does not ask for your name, e-mail address or phone number.',
          'There are no ads, no analytics and no tracking, and no components (SDKs) for them are included.',
          'The App does not use your location, contacts, photos, camera or microphone.',
        ],
      ] },
      { h: '2. What is kept on your device', p: [
        "The following is kept on your device only (in the App's own storage). It is not sent to the developer or to anyone else.",
        [
          'The names of the X accounts you keep as favorites',
          'The events read from posts (day, times, place, price, the post\'s words, the words read from its pictures, the addresses of its pictures, the link to the original post)',
          'Your corrections, your notes and the events you hid',
          'Your settings (language, calendar, reminders) and the marks of what you added to Google Calendar',
        ],
        "If you use your device's own backup (iCloud or Google backup), this data may be included in that backup according to your device's settings. That is a matter between you and Apple or Google; the developer has no part in it.",
      ] },
      { h: '3. Connections to the outside', p: [
        'The App connects to these three hosts only. The connections are made directly from your device and do not pass through the developer.',
        [
          'api.fxtwitter.com and api.vxtwitter.com: when the public posts of an account you named are read (when you enter an account, or refresh)',
          'pbs.twimg.com: when the words in the pictures attached to posts are read (the pictures are not shown)',
        ],
        'With these connections, what any internet connection carries (your IP address, the kind of device and app) and the name of the account to be read reach those services. The App adds no number or other identifier of its own. How each service treats that information is governed by its own policy.',
        'Without a connection (in flight mode, for one), the App shows the events already kept on your device.',
      ] },
      { h: '4. Reading the words in pictures', p: [
        'The words in a picture are read on your device by an engine that is part of the App. A picture is never sent to an outside service to be read.',
      ] },
      { h: '5. Google Calendar and calendar files', p: [
        'When you press "Add to Google Calendar", Google\'s page (or app) opens through a link that carries the event (its title, day and time, place, performers, its memo (the post\'s words, or what you wrote in their place) and the link to the original post). If you save it there, the event is kept in your Google account under Google\'s privacy policy. The App does not sign in to Google and never reads your Google Calendar.',
        'A calendar file (.ics) is made on your device and handed to the app or place you choose.',
      ] },
      { h: '6. Reminders', p: [
        'Reminders are local notifications given by your device itself. There is no notification server and no device identifier (such as a push token) is obtained. Permission for notifications is asked only when you turn reminders on.',
      ] },
      { h: '7. Backup files', p: [
        'A backup file is made on your device only when you press "Write a backup", and is saved where you choose. It holds the data listed under 2 above.',
      ] },
      { h: '8. Erasing your data', p: [
        '"Erase everything on this device" in Settings, or deleting the App, erases the data on the device. Events you added to Google Calendar and files you wrote out stay where you put them; please delete them there yourself.',
      ] },
      { h: '9. Children', p: [
        "The App collects nobody's personal information. It is not directed at children under 13.",
      ] },
      { h: '10. Changes to this policy', p: [
        'This policy may change together with an update of the App. The changed policy is shown in the App.',
      ] },
      { h: '11. Contact', p: ['Questions: ' + CONTACT] },
    ],
  },
};

const how = {
  ja: {
    title: 'しくみと、通信する相手',
    intro: 'このアプリは、アプリ本体に画面とプログラムをすべて入れてあります。ウェブサイトを表示しているのではないので、機内モードでも起動し、保存済みの予定を見たり、直したりできます。',
    sections: [
      { h: '通信しなくてもできること', p: [[
        '保存済みの予定を見る（今日・カレンダー・さがす）',
        '予定を手で直す、メモを書き直す、表示しないようにする（どれも元に戻せます）',
        'カレンダーファイル（.ics）やバックアップを書き出す・読み込む',
        'リマインダーの通知を受け取る',
        'ことば・カレンダーの切り替え（日本の祝日・アメリカの祝日は、端末の中で計算しています）',
      ]] },
      { h: '通信が必要なこと', p: [[
        'アカウントの最新の投稿を読む（api.fxtwitter.com、答えないときは api.vxtwitter.com）',
        '投稿の画像の文字を読む（pbs.twimg.com。画像は表示しません。文字の読み取りは端末の中）',
        'Googleカレンダーのページや、元の投稿、チケットのページを開く（ブラウザで開きます）',
      ]] },
      { h: 'データが残るしくみ', p: [
        'データは、端末のアプリ専用の保存領域に書き込みます。ブラウザの保存領域（一定期間で消えることがあります）は使いません。',
        'さらに残しておきたいときは、次の2つが使えます。どちらも、このアプリのデータを消しても残ります。',
        [
          'Googleカレンダーに追加：予定は Google 側に残ります。',
          'バックアップを書き出す：お気に入りと予定をまるごとファイルにして、好きな場所に保管できます。',
        ],
      ] },
      { h: '読み取りのきまり', p: [[
        '読むのは、名前を入力したアカウントだけです。検索や、検索の予想表示はありません。',
        '一度に読むのは2件ずつ、間を0.5秒あけます。30分以内に読んだアカウントは、自動では読み直しません。',
        '読めなかったときは、前に読めた内容をそのまま表示します。作り物は出しません。',
      ]] },
    ],
  },
  en: {
    title: 'How it works, and what it connects to',
    intro: 'Every screen and all the code of this app are inside the app itself. It is not showing a website, so it starts in flight mode, and what is kept can be seen and corrected there.',
    sections: [
      { h: 'What works without a connection', p: [[
        'Seeing the events that are kept (Today, Calendar, Search)',
        'Correcting an event by hand, rewriting its memo, hiding it (each can be undone)',
        'Writing and reading calendar files (.ics) and backups',
        'Getting reminders',
        'Changing the language and the calendar (the holidays of Japan and of the United States are worked out on the device)',
      ]] },
      { h: 'What needs a connection', p: [[
        "Reading an account's latest posts (api.fxtwitter.com, or api.vxtwitter.com when that does not answer)",
        "Reading the words in a post's pictures (pbs.twimg.com; the pictures are not shown, and the reading itself is done on the device)",
        'Opening Google Calendar, the original post or a ticket page (they open in your browser)',
      ]] },
      { h: 'How your data stays', p: [
        "Data is written to the app's own storage on the device, not to a browser's storage (which may be cleared after a while).",
        'To keep it further, there are two ways. Both outlast erasing this app\'s data.',
        [
          'Add to Google Calendar: the event stays with Google.',
          'Write a backup: your favorites and events as one file, kept wherever you like.',
        ],
      ] },
      { h: 'The rules of reading', p: [[
        'Only the accounts you name are read. There is no search and there are no search suggestions.',
        'Two reads at a time, half a second apart. An account read within half an hour is not read again by itself.',
        'What cannot be read is said to be unread, and what was read before stays. Nothing is made up.',
      ]] },
    ],
  },
};

const licenses = {
  ja: {
    title: 'ライセンス',
    intro: 'このアプリには、次のオープンソースソフトウェアが入っています。どれもアプリ本体に同梱しており、実行時に外部から読み込むことはありません。',
    sections: [
      { h: 'tesseract.js 7.0.0 / tesseract.js-core 6.1.2', p: ['画像の文字を端末の中で読み取るエンジン。Apache License 2.0。© Tesseract.js contributors'] },
      { h: 'tessdata（日本語の学習データ）', p: ['@tesseract.js-data/jpn 1.0.0（tesseract-ocr/tessdata）。Apache License 2.0。'] },
      { h: 'Capacitor 8 と公式プラグイン', p: ['アプリの土台（@capacitor/core、ios、android、app、filesystem、local-notifications、network、preferences、share）。MIT License。© Ionic / Capacitor contributors'] },
      { h: 'Apache License 2.0 / MIT License の全文', p: ['各ライセンスの全文は、このアプリのソースコード（https://github.com/Githitosh/app_event）の vendor/tesseract と node_modules に入っています。'] },
    ],
  },
  en: {
    title: 'Licenses',
    intro: 'This app includes the following open-source software. All of it is inside the app; nothing is loaded from outside when the app runs.',
    sections: [
      { h: 'tesseract.js 7.0.0 / tesseract.js-core 6.1.2', p: ['The engine that reads the words in pictures on the device. Apache License 2.0. © Tesseract.js contributors'] },
      { h: 'tessdata (Japanese data)', p: ['@tesseract.js-data/jpn 1.0.0 (tesseract-ocr/tessdata). Apache License 2.0.'] },
      { h: 'Capacitor 8 and its official plugins', p: ["The app's foundation (@capacitor/core, ios, android, app, filesystem, local-notifications, network, preferences, share). MIT License. © Ionic / Capacitor contributors"] },
      { h: 'Full text of the Apache License 2.0 and the MIT License', p: ["The full texts are in this app's source code (https://github.com/Githitosh/app_event), under vendor/tesseract and node_modules."] },
    ],
  },
};

export const PAGES = { terms, privacy, how, licenses };
export const DATED = ['terms', 'privacy'];
