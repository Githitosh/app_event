/* legal.mjs: the Terms of Use, the Privacy Policy, how the app works and the licences, in both languages.

   Shown inside the app (Settings) with no connection, and written out as web pages for the stores'
   "privacy policy URL" by scripts/legal-pages.mjs (docs/*.html): one text, two places.

   A section is { h, p: [paragraph | [list items]] }. Plain text only: it is shown with textContent. */

export const UPDATED = '2026-12-02';
export const CONTACT = 'https://github.com/Githitosh/app_event/issues';
export const HOSTS = ['api.fxtwitter.com', 'api.vxtwitter.com', 'pbs.twimg.com'];

/* The Terms of Use. Their order follows X's own Terms of Service (the owner asked for that as the model,
   2026-12-01; the version read was the one effective 2026-10-09): who may use it, privacy, the content,
   using it, disclaimers and limits of liability, general. The words are the app's own. The risks are
   named one by one, and for every one of them, as for anything else, the developer bears no
   responsibility whatsoever (the owner's wording: AGENTS.md). The owner also asked (2026-12-01) that
   changes, fixes and updates, bugs and behaviour the developer did not intend, and cyberattacks be
   named, and leaks of personal information, and that the user hold the developer responsible for
   nothing to do with the app. */
const terms = {
  ja: {
    title: "利用規約",
    intro: "この利用規約（以下「本規約」）は、アプリ「イベント予定帳」（以下「本アプリ」）の利用条件を定めるものです。本アプリを利用する前に、本規約をよくお読みください。本アプリを利用することで、本規約に同意したものとみなします。同意できない場合は、本アプリを利用しないでください。",
    sections: [
      { h: "1. 本アプリについて", p: [
        "本アプリは、利用者が指定した X（旧 Twitter）のアカウントの公開投稿から、ライブ・舞台・イベントなどの予定（日付・会場・時間など）を端末の中で読み取り、予定帳として表示する個人向けのアプリです。",
        "本アプリは無料で、現状のまま提供されます。会員登録やログインはありません。",
      ] },
      { h: "2. 利用できる方", p: [
        "本アプリは、本規約に同意した方だけが利用できます。お住まいの国や地域の法令で利用が認められない方は、利用できません。",
        "本アプリを利用できるのは、13歳以上の方です。未成年の方は、保護者（法定代理人）の同意を得たうえで利用してください。保護者の方が未成年の方に利用させる場合は、保護者の方が本規約に同意したものとみなします。",
      ] },
      { h: "3. データの保存場所とプライバシー", p: [
        "お気に入りのアカウント、アイコンに選んだ写真、読み取った予定、手で直した内容、自分で追加した予定、メモ、設定は、この端末に保存されます。",
        "本アプリを削除すると、端末の中のデータは消えます。残しておきたい場合は、設定の「バックアップを書き出す」でファイルにして、ご自分で保管してください。バックアップのファイルや、Googleカレンダーなどに追加した予定は、利用者が置いた場所に残り、その管理は利用者ご自身が行います。",
        "情報の扱いについては、プライバシーポリシーもあわせてお読みください。",
      ] },
      { h: "4. 外部サービスの利用", p: [
        "本アプリは、投稿を読むために次の外部サービスへ、端末から直接通信します。",
        [
          "FxTwitter（api.fxtwitter.com）と vxTwitter（api.vxtwitter.com）：指定されたアカウントの公開投稿を読むための、第三者が運営する無料のサービスです。開発者や X Corp. が運営するものではありません。",
          "X の画像配信先（pbs.twimg.com）：投稿に付いている画像の中の文字を、端末の中で読み取るために使います（投稿の画像そのものは表示しません）。また、お気に入りに登録した X のアカウントのアイコン（プロフィール画像）を取得するために使います。取得したアイコンは、小さくしたものがこの端末に保存され、お気に入りのアイコンとして表示されます。",
        ],
        "これらのサービスは、予告なく停止・変更されることがあります。その場合、新しい投稿は読み取れなくなりますが、端末に保存済みの予定は引き続き表示できます。",
        "「Googleカレンダーに追加」、元の投稿、チケットの販売ページなどのリンクは、ブラウザや各社のアプリで開きます。リンク先のサービスには、それぞれの利用規約とプライバシーポリシーが適用されます。",
        "本アプリが読むのは、利用者が名前を指定したアカウントだけです。検索や、検索の予想表示（サジェスト）はありません。外部サービスに負担をかけないよう、読み取りの回数と間隔を抑えています。",
      ] },
      { h: "5. 本アプリに表示される内容", p: [
        "本アプリに表示される予定やメモのもとになる投稿は、それぞれの投稿者が作成したものです。投稿の文章と画像の権利、および内容についての責任は、それぞれの投稿者や権利者にあります。お気に入りのアイコンとして表示される X のアカウントのアイコン（プロフィール画像）も、それぞれのアカウントの持ち主や権利者のものです。",
        "開発者は、投稿の内容を確かめたり、監視したり、管理したりしていません。表示される内容が完全であること、真実であること、正確であること、信頼できることを保証せず、内容を支持・推奨するものでもありません。",
        "本アプリには、不快な内容、有害な内容、不正確な内容、不適切な内容、誤解を招く内容や偽りの告知（なりすましのアカウントによるものを含みます）が表示されることがあります。表示された内容を利用するかどうか、信頼するかどうかは、利用者ご自身の判断と責任で決めてください。",
        "本アプリは、利用者が自分で予定を確かめるために、投稿の文章（予定の「メモ」として）と元の投稿へのリンクを表示します。投稿の画像は表示しません。お気に入りに登録した X のアカウントについては、そのアカウントのアイコン（プロフィール画像）を小さくしたものを、お気に入りのアイコンとして表示します（自分で選んだ写真や色に変えられます）。表示された内容を、権利者の許可なく転載・再配布しないでください。",
        "見たくない予定は「この予定を表示しない」で、見たくないアカウントは「お気に入りから外す」で、表示されなくなります。投稿そのものに問題がある場合は、元の投稿から X に報告してください。本アプリの表示について問題がある場合は、下の連絡先までお知らせください。",
      ] },
      { h: "6. 読み取った情報の正確さ", p: [
        "予定は、投稿の文章や画像から自動で読み取った推定です。日付・時間・会場・料金などに誤りや抜けがありえます。また、投稿のあとで変更・中止になった内容は反映されないことがあります。",
        "お出かけやチケットの購入の前に、必ず元の投稿や主催者の案内でご確認ください。読み違いは、本アプリの中で手で直せます（直した予定には「編集済み」の印が付きます）。",
      ] },
      { h: "7. 本アプリの利用", p: [
        "本アプリは、利用者ご自身が予定を確かめるという個人的な目的で、本規約と法令に従ってお使いください。",
        "本アプリの内容は、予告なく変わることがあります。開発者は、本アプリの全部または一部の提供を、一時的に、または完全にやめることがあります。更新や不具合の修正、問い合わせへの回答を約束するものではありません。",
        "リマインダーの通知は、端末が自分で出すもので、補助的な機能です。端末の設定や状態によっては届かないことがあります。通知だけに頼らず、ご自身で予定をご確認ください。",
      ] },
      { h: "8. 禁止事項", p: [
        "本アプリを使って、次のことをしてはいけません。",
        [
          "法令や、利用する外部サービスの規約に反する使い方",
          "本アプリを改造するなどして、外部サービスに過度な負担をかける使い方",
          "外部サービスや本アプリの、安全のためのしくみや利用の制限を回避する行為",
          "他人の権利を侵害する使い方、特定の人へのつきまといや迷惑行為につながる使い方",
          "表示された内容を、権利者の許可なく転載・再配布・販売する行為",
          "上のような行為を、ほかの人にさせること、手助けすること",
        ],
      ] },
      { h: "9. 想定されるリスク", p: [
        "本アプリの利用には、次のようなリスクがあります。これらを理解し、受け入れたうえでお使いください。",
        [
          "自分で追加・編集した内容の誤り：自分で追加した予定や、手で直した内容、付けた表示名は、利用者が入力したとおりに表示・通知されます。入力の誤りは、本アプリでは確かめません。",
          "アイコンに選んだ写真：お気に入りのアイコンにした写真は、小さくしたものがこの端末に保存され、バックアップのファイルにも入ります。写真に写っている人や、その写真の権利を持つ人との間のことは、写真を選んだ利用者ご自身のことです。",
          "X のアカウントのアイコン：お気に入りに表示される X のアカウントのアイコンは、読み取り先が伝えたアドレスから取得したものです。古いままになること、取得できないこと、思っていたのと違う画像であることがあります。",
          "読み違い・読み落とし：日付、曜日、時間、会場、都道府県、料金、出演者、題名などが誤って読み取られること、読み取られないことがあります。別の日や、同じような名前の別の会場と取り違えることもあります。",
          "予定のまとめ違い：同じ催しと判断した告知は、1件の予定にまとめて表示します。別の催しが1件にまとまること、同じ催しが別々に表示されることがあります。グループを設定したときは、グループのアカウントが告知した予定に、メンバー全員を表示します。その催しに出演しないメンバーも表示されます。グループは、お気に入りに登録したアカウントの名前やプロフィールの文章から自動で設定されることがあり、関係のないアカウントどうしがグループとメンバーとして設定されることがあります（お気に入りの「グループ設定」で直せます）。アカウントを追加する画面では、お気に入りのプロフィールや投稿に出てくるアカウントを、追加の候補として表示します。関係のないアカウントが表示されること、「グループ」「メンバー」と誤って表示されることがあります。",
          "画像の読み取りの誤り：画像の中の文字は端末の中で機械的に読み取るため、文字や数字を取り違えることがあります。投稿の文章に時刻や場所が書かれていないときは、その投稿の画像から読み取った時刻や場所を予定に入れます（「時刻などは画像から」と表示します）。読み違えた時刻や、別の催しの画像の時刻が入ることがあります。",
          "変更のお知らせの反映：変更・延期・中止などを知らせる投稿があると、それが引用している告知の予定（引用がないときは、その投稿に書かれた日の予定）に反映し、「変更あり」「延期」「中止」と表示します。反映されないこと、別の予定に反映されること、内容を読み違えることがあります。中止と表示されても予定は消えません。",
          "何気ない投稿から読み取った予定：イベントの告知ではない投稿でも、時刻と用事（「23:59 夜食」）や、これからすること（「カップ麺食べる」）が書かれていると、予定として入れます。予定ではない文を予定として読み取ること、別の日の予定として入ること、読み取られないことがあります。時刻が書かれていないときは、投稿された時刻からおおよその時刻を付けて「推測」と表示します。推測した時刻は、実際の時刻とは違うことがあります。",
          "予定の終わりの扱い：終了時刻が入っていない予定は、どの予定も、開始から1時間で終わったものとして扱います。終了時刻を過ぎた予定は、今日の画面や一覧、検索からは外れ、カレンダーにだけ残ります。実際にはまだ続いている予定（長いライブや舞台など）が、今日の画面から外れることがあります。Googleカレンダーやカレンダーファイルに渡す予定の長さも、終了時刻がなければ1時間です。",
          "情報が古いこと：投稿のあとの変更・延期・中止・会場の変更・売り切れは、反映されないことがあります。削除された投稿の予定が残ることもあります。",
          "投稿そのものの誤りや偽り：投稿者の書き間違い、なりすましのアカウント、偽りの告知、詐欺につながるリンクが含まれることがあります。本アプリは、投稿が本当かどうかを確かめません。",
          "その結果として起こること：イベントに参加できない、遅れる、別の場所へ行ってしまう、チケット代・交通費・宿泊費・キャンセル料などの出費が生じる、機会を逃す、といったことがありえます。",
          "外部サービスの停止・変更：FxTwitter、vxTwitter、X、画像の配信先は、開発者が運営するものではありません。予告なく止まる、しくみが変わる、誤った答えを返す、利用が制限されることがあり、その場合、読み取りができなくなったり、誤った内容が表示されたりします。",
          "読み取りの方法に関すること：本アプリの読み取りは、X が公式に提供している方法によるものではなく、第三者のサービスを通じたものです。X の利用規約は、X が公開している方法以外での利用を制限しています。そのため、X や第三者のサービスの判断で読み取りが制限・遮断されることや、利用者と X や第三者のサービスとの間で問題が生じることがありえます。",
          "通知：リマインダーの通知が、届かない、遅れる、鳴らない、思っていたのと違う日時に届くことがあります（端末の設定、省電力の機能、再起動、時刻やタイムゾーンの設定、予定の読み違いなどによります）。",
          "データの消失・破損：端末の故障・紛失・初期化、OS やアプリの更新、アプリの削除、保存領域の不足、不具合などにより、端末の中のデータが消えたり、壊れたりすることがあります。バックアップの書き出しや読み込みが失敗することもあります。",
          "他の人に見られること：端末を他の人が使った場合や、バックアップのファイル・カレンダーのファイルを置いた場所、Googleカレンダーの共有の設定によっては、内容を他の人に見られることがあります。",
          "個人情報などの漏えい：端末の紛失・盗難、他の人による操作、不正アクセスやサイバー攻撃、不具合、外部サービス・リンク先・バックアップの置き場所・Googleカレンダーでの扱いなどにより、利用者の個人情報（お気に入りのアカウント、アイコンに選んだ写真、予定、メモに書いた内容、利用のようす、IPアドレスなど通信で伝わる情報を含みます）やその他の情報が、漏れる、流出する、第三者に知られる、悪用される、といったことがありえます。",
          "リンク先でのトラブル：チケットの販売ページ、投稿の中のリンク、Googleカレンダーなどは、それぞれの運営者のものです。リンク先での購入、申し込み、個人情報の入力、そこで生じたトラブルは、利用者とリンク先との間のことです。",
          "通信と端末への負担：読み取りには通信を使うため、通信料がかかることがあります。画像の文字の読み取りは端末の中で行うため、電池の消耗、発熱、動作が遅くなること、保存領域を使うことがあります。",
          "変更・修正・アップデート：本アプリは、予告なく変更・修正・アップデートされることがあります。それによって、動作や表示が変わる、機能がなくなる、設定や保存した内容が変わる・消える、新しい不具合が生じる、前の版に戻せない、といったことがありえます。アップデートが行われないことや、遅れることもあります。",
          "開発者の意図していない不具合や動作：本アプリには、開発者が意図していない不具合、誤った動作、誤った修正、安全上の欠陥が含まれていることがあります。端末や OS の種類・版によっては、動かない、表示が崩れることがあります。",
          "サイバー攻撃など：不正アクセス、改ざん、ウイルスなどの不正なプログラム、通信の盗み見やなりすまし、本アプリを装った偽のアプリや改変された版、外部サービス・配布元・端末・OS への攻撃、安全上の欠陥の悪用などにより、本アプリが正しく動かない、内容が書き換えられる、データが消える・漏れる、端末に被害が及ぶ、といったことがありえます。",
          "提供の終了：本アプリは、予告なく、更新が止まる、配布が終わる、使えなくなることがあります。",
          "第三者とのトラブル：投稿者、主催者、会場、権利者、外部サービスの運営者、その他の人との間で、本アプリの利用に関して問題が生じることがあります。",
          "法令などの変更：法令、外部サービスの規約、アプリストアの方針の変更により、本アプリの全部または一部が使えなくなることがあります。",
        ],
        "上に挙げたものは例であり、リスクはこれらに限りません。これらのどの場合も、また、ここに挙げていないどのような場合も、開発者は一切の責任を負いません。",
      ] },
      { h: "10. 免責事項", p: [
        "本アプリと、本アプリに表示される内容は、「現状のまま」「使えるときに使えるかぎり」で提供されます。本アプリの利用と、表示された内容の利用は、すべて利用者ご自身の判断と責任で行ってください。",
        "開発者は、明示のものも黙示のものも、いかなる保証もしません。たとえば、次のことを保証しません。",
        [
          "本アプリや表示される内容が、正確であること、完全であること、最新であること、信頼できること、安全であること",
          "本アプリが、利用者の目的や期待に合うこと",
          "本アプリが、中断や誤りや不具合なく使えること、使いつづけられること",
          "データが保存されること、消えないこと、壊れないこと",
          "外部サービスが使えること、その答えが正しいこと",
          "本アプリの利用が、第三者の権利や、外部サービスの規約に反しないこと",
        ],
        "開発者は、本アプリに関して、いかなることに対しても、一切の責任を負いません。",
        "次のことから生じた、いかなる損害・損失・不利益・トラブルについても同じです。",
        [
          "本アプリを使ったこと、または使えなかったこと",
          "本アプリに表示された内容（読み違い、誤り、古い情報を含みます）、およびそれを信じて行動したこと",
          "投稿者、外部サービスの運営者、リンク先の運営者、その他の第三者の行為や、その内容",
          "個人情報その他の情報の漏えい・流出、それが第三者に知られること、悪用されること",
          "データの消失・破損、端末やほかのソフトウェアへの影響",
          "通知が届かないこと、遅れること",
          "本アプリの変更、修正、アップデート（行われたこと、行われなかったこと、遅れたことを含みます）、中断、提供の終了",
          "開発者が意図していない不具合、誤った動作、誤った修正",
          "サイバー攻撃、不正アクセス、改ざん、ウイルスなどの不正なプログラム、安全上の欠陥の悪用",
          "「9. 想定されるリスク」に挙げたこと、その他、本アプリに関係するあらゆること",
        ],
        "責任を負わない損害には、直接の損害、間接の損害、付随的な損害、特別な損害、結果として生じた損害、得られたはずの利益や機会を失ったこと、出費、データを失ったこと、精神的な苦痛など、あらゆる種類のものを含みます。",
        "これは、契約にもとづく請求、不法行為（過失を含みます）にもとづく請求、その他どのような理由による請求であっても同じです。損害が生じるおそれを、開発者が知っていた場合や、知らされていた場合であっても同じです。",
        "利用者は、個人情報の漏えいを含め、本アプリに関するあらゆることについて、開発者に対して一切の責任を問わないものとし、損害の賠償その他いかなる請求もしないものとします。",
        "本アプリに不満がある場合に利用者ができることは、本アプリの利用をやめることだけです。",
      ] },
      { h: "11. 利用者の責任", p: [
        "本アプリは、利用者ご自身の判断と責任でお使いください。お出かけ、チケットの購入、申し込みなどの前に、必ず元の投稿や主催者の案内でご確認ください。",
        "本アプリの利用に関して、利用者と第三者（投稿者、主催者、外部サービスの運営者、その他の人）との間で問題が生じた場合は、利用者が自分の責任と費用で解決するものとします。開発者は一切関与せず、一切の責任を負いません。",
        "利用者が本規約や法令に反して本アプリを使ったことにより、開発者に損害や費用が生じた場合、利用者はそれを賠償するものとします。",
      ] },
      { h: "12. 商標など", p: [
        "X、Twitter、Google、Google カレンダー、その他の名称は、それぞれの権利者の商標または登録商標です。本アプリは、X Corp.、Google LLC、FxTwitter、vxTwitter のいずれとも提携しておらず、これらの承認や後援を受けたものではありません。",
      ] },
      { h: "13. 本規約の変更", p: [
        "本規約は、アプリの更新とあわせて変更することがあります。変更後の規約は、本アプリの中に表示します。変更のあとも本アプリを使いつづけた場合、変更後の規約に同意したものとみなします。",
      ] },
      { h: "14. 一般条項", p: [
        "本規約の定めのどれかが、無効である、または効力を持たないとされた場合でも、その定めは必要な最小限の範囲で改められ、または除かれるものとし、残りの定めは引き続き効力を持ちます。",
        "開発者が本規約の権利や定めを使わなかったとしても、その権利や定めを放棄したことにはなりません。",
        "本規約は日本語で作成し、英語の訳を付けています。両者に違いがある場合は、日本語のものが優先します。",
      ] },
      { h: "15. 準拠法", p: [
        "本規約は、日本法に基づいて解釈されます。",
      ] },
      { h: "16. 連絡先", p: [
        "お問い合わせ・不具合の報告：" + CONTACT,
      ] },
    ],
  },
  en: {
    title: "Terms of Use",
    intro: "These Terms of Use (\"Terms\") set out the conditions for using the app \"Event Book\" (イベント予定帳; the \"App\"). Please read them before using the App. By using the App you agree to these Terms. If you do not agree, do not use the App.",
    sections: [
      { h: "1. About the App", p: [
        "The App is for personal use. From the public posts of the X (formerly Twitter) accounts you name, it reads, on your device, the events they announce (the day, the place, the times) and shows them as a date book.",
        "The App is free and is provided as it is. There is no registration and no sign-in.",
      ] },
      { h: "2. Who may use the App", p: [
        "You may use the App only if you agree to these Terms, and only if the laws of the place where you live do not bar you from using it.",
        "You must be at least 13 years old to use the App. If you are a minor, use it with the consent of your parent or guardian. A parent or guardian who lets a minor use the App is taken to have agreed to these Terms.",
      ] },
      { h: "3. Where your data is kept, and privacy", p: [
        "Your favorite accounts, the photos you chose as their icons, the events that were read, your corrections, the events you added yourself, your notes and your settings are kept on this device.",
        "Deleting the App erases the data on the device. To keep it, write a backup file from Settings and store it yourself. Backup files, and events you added to Google Calendar or elsewhere, stay where you put them and are yours to look after.",
        "Please also read the Privacy Policy, which says how information is handled.",
      ] },
      { h: "4. Outside services", p: [
        "To read posts, the App connects directly from your device to the following outside services.",
        [
          "FxTwitter (api.fxtwitter.com) and vxTwitter (api.vxtwitter.com): free services run by third parties, used to read the public posts of the accounts you name. They are run neither by the developer nor by X Corp.",
          "X's picture host (pbs.twimg.com): used to read, on your device, the words in the pictures attached to posts (the pictures of posts themselves are not shown). It is also used to fetch the icon (profile picture) of an X account you keep as a favorite: a small copy of it is kept on this device and shown as the favorite's icon.",
        ],
        "These services may stop or change without notice. If they do, new posts can no longer be read, but the events already kept on your device can still be shown.",
        "Links such as \"Add to Google Calendar\", the original post and ticket pages open in your browser or in those companies' apps. Each of those services has its own terms and privacy policy.",
        "The App reads only the accounts you name. It does not search, and it offers no search suggestions. It keeps the number and pace of its reads low so as not to burden the outside services.",
      ] },
      { h: "5. What the App shows", p: [
        "The posts behind the events and memos shown in the App are made by those who posted them. The rights in the words and pictures of posts, and the responsibility for what they say, lie with their authors and rights holders. The icon (profile picture) of an X account, shown as a favorite's icon, likewise belongs to the account's holder or its rights holders.",
        "The developer does not check, monitor or control what posts say. The developer does not guarantee that what is shown is complete, true, accurate or reliable, and does not endorse or recommend it.",
        "The App may show things that are offensive, harmful, inaccurate or inappropriate, and things that are misleading or false (including announcements from accounts that pretend to be somebody else). Whether to use or to rely on what is shown is for you to decide, at your own risk.",
        "The App shows the words of a post (as the memo of an event), with a link to the original, so that you can check an event for yourself. It does not show the pictures of posts. For an X account you keep as a favorite, it shows a small copy of the account's icon (profile picture) as the favorite's icon (you can put a photo or a color of your own in its place). Do not copy or redistribute what is shown without the rights holder's permission.",
        "You can stop seeing an event with \"Hide this event\", and an account by removing it from your favorites. If a post itself is a problem, please report it to X from the original post. If the way the App shows something is a problem, please write to the contact below.",
      ] },
      { h: "6. Accuracy of what is read", p: [
        "Events are estimates read automatically from the words and pictures of posts. The day, time, place or price may be wrong or missing, and changes or cancellations made after a post may not be reflected.",
        "Before going out or buying a ticket, always check the original post or the organizer's own notice. You can correct a misreading by hand in the App (a corrected event is marked \"Edited\").",
      ] },
      { h: "7. Using the App", p: [
        "Use the App for your own personal purpose of checking events, and in keeping with these Terms and the law.",
        "The App may change without notice. The developer may stop providing all or part of the App, for a time or for good. Updates, fixes and answers to questions are not promised.",
        "Reminders are given by your device itself and are only an aid. Depending on the device's settings and state they may not arrive. Do not rely on them alone.",
      ] },
      { h: "8. What you must not do", p: [
        "You must not use the App to do any of the following.",
        [
          "Use the App against the law or against the terms of the outside services it uses",
          "Alter the App, or otherwise use it, so as to put an excessive load on the outside services",
          "Get around the safety measures or the limits of the outside services or of the App",
          "Use the App to infringe the rights of others, or to follow or harass a person",
          "Copy, redistribute or sell what is shown without the rights holder's permission",
          "Have somebody else do any of the above, or help them do it",
        ],
      ] },
      { h: "9. Risks", p: [
        "Using the App carries risks such as the following. Use it only if you understand and accept them.",
        [
          "Mistakes in what you wrote yourself: an event you added, a correction you made and a name you gave are shown, and reminded of, exactly as you entered them. The App does not check them.",
          "Photos chosen as icons: a small copy of a photo you choose as a favorite's icon is kept on this device, and goes into a backup file. Anything between you and the people in the photo, or those who hold rights in it, is yours to answer for.",
          "Icons of X accounts: the icon of an X account shown for a favorite is fetched from the address the reading service gives. It may be out of date, may not be fetched at all, or may be a picture you did not expect.",
          "Misreading and missing: the day, the day of the week, the time, the place, the prefecture, the price, the performers or the title may be read wrongly, or not read at all. An event may be taken for another day, or for another place with a similar name.",
          "Events joined or left apart: announcements taken for the same event are shown as one event. Different events may be shown as one, and the same event may be shown as several. When you set up a group, an event announced by the group's account shows all of the group's members, also a member who does not appear in it. A group may be set by itself from the names and the profile words of the accounts you keep as favorites, and accounts that do not belong together may be set as a group and its member (you can change this under \"Groups\" in Favorites). Where an account is added, the accounts that appear in your favorites' profiles and posts are shown as accounts you may add. An account that has nothing to do with a favorite may be shown, and one may be wrongly shown as its \"Group\" or a \"Member\".",
          "Misreading of pictures: the words in a picture are read by a machine on your device, which may take one letter or number for another. When the words of a post give no time or place, the time or place read from the post's picture is put into the event (marked \"Time from a picture\"). A misread time, or the time of another event's picture, may be put in.",
          "Notices of changes: when a post says that an event has changed, is postponed or is cancelled, the App applies it to the event of the announcement that post quotes (or, when it quotes none, to the event on the day it names) and marks the event \"Changed\", \"Postponed\" or \"Cancelled\". A notice may not be applied, may be applied to another event, or may be misread. An event marked as cancelled is not removed.",
          "Plans read from everyday posts: a post that is not an announcement is still read as an event when it gives a time and something to do (\"23:59 late-night snack\") or says what its writer is going to do (\"eating cup noodles\"). A sentence that is no plan may be read as one, a plan may be put on another day, or may not be read at all. When no time is written, an approximate time is told from the time of the post and marked \"Guess\". A guessed time may differ from the real one.",
          "When an event counts as over: an event with no end time is treated as over one hour after it starts, whatever it is. Once its end has passed it is left out of today's screen, the lists and the search, and stays only in the calendar. An event that is in fact still going on (a long concert or play) may be left out of today's screen. The length handed to Google Calendar or written into a calendar file is one hour too when there is no end time.",
          "Out-of-date information: a change, a postponement, a cancellation, a change of place or a sell-out after the post may not be reflected. An event from a post that was deleted may stay.",
          "Posts that are wrong or false: a post may contain its author's own mistakes, may come from an account pretending to be somebody else, may be a false announcement, or may carry a link that leads to fraud. The App does not check whether a post is true.",
          "What may follow: missing an event, arriving late, going to the wrong place, the cost of tickets, travel, lodging or cancellation, and lost opportunities.",
          "Outside services stopping or changing: FxTwitter, vxTwitter, X and the picture host are not run by the developer. They may stop, change, answer wrongly or limit their use without notice; reading may then fail, or what is shown may be wrong.",
          "The way posts are read: the App does not read posts by a means that X itself provides, but through services run by third parties. X's terms restrict the use of X by means other than those X publishes. Reading may therefore be limited or blocked by X or by those services, and issues may arise between you and X or those services.",
          "Reminders: a reminder may not arrive, may be late or silent, or may come at a day and time you did not expect (because of the device's settings, power saving, a restart, the clock or time zone, or a misread event).",
          "Loss of or damage to data: the data on the device may be lost or damaged through a fault, loss or reset of the device, an update of the system or of the App, deleting the App, lack of storage, or a bug. Writing or reading a backup may fail.",
          "Being seen by others: what is kept may be seen by others if they use your device, or depending on where you put backup files and calendar files and on how your Google Calendar is shared.",
          "Leaks of personal information: through the loss or theft of the device, its use by others, unauthorized access or a cyberattack, a bug, or the way the outside services, linked sites, the place where you put a backup or Google Calendar handle things, your personal information (including your favorite accounts, the photos you chose as their icons, your events, what you wrote in memos, how you use the App, and what a connection carries, such as your IP address) and other information may leak, be disclosed, become known to third parties or be misused.",
          "Trouble at linked sites: ticket pages, links inside posts, Google Calendar and the like belong to those who run them. Purchases, applications, personal information you enter there, and any trouble there, are between you and them.",
          "Connection and load on the device: reading uses your connection, which may cost you data charges. Pictures are read on the device, which may use battery, make the device warm or slow, and take up storage.",
          "Changes, fixes and updates: the App may be changed, fixed or updated without notice. That may change how it works or looks, take a feature away, change or erase settings or what was kept, bring new bugs, or leave no way back to the version before. An update may also not come, or come late.",
          "Bugs and behaviour the developer did not intend: the App may contain bugs, wrong behaviour, wrong fixes and security flaws that the developer did not intend. On some devices and system versions it may not run, or may not be shown properly.",
          "Cyberattacks and the like: through unauthorized access, tampering, viruses and other malicious programs, eavesdropping on or impersonation of connections, fake or altered copies passed off as the App, attacks on the outside services, on where the App is distributed, on the device or on its system, or the abuse of a security flaw, the App may not work properly, what it shows may be altered, data may be lost or disclosed, and the device may be harmed.",
          "The App ending: without notice, the App may stop being updated or distributed, or stop working.",
          "Trouble with third parties: issues may arise, in connection with your use of the App, with authors of posts, organizers, venues, rights holders, those who run the outside services, or anyone else.",
          "Changes in law and rules: a change in the law, in the terms of the outside services or in the policies of the app stores may make all or part of the App unusable.",
        ],
        "These are examples; the risks are not limited to them. In every one of these cases, and in any case not named here, the developer bears no responsibility whatsoever.",
      ] },
      { h: "10. Disclaimer", p: [
        "The App, and what it shows, are provided \"as is\" and \"as available\". Your use of the App, and of what it shows, is entirely on your own judgment and at your own risk.",
        "The developer gives no warranty of any kind, express or implied. For example, none of the following is warranted.",
        [
          "That the App or what it shows is accurate, complete, up to date, reliable or safe",
          "That the App fits your purpose or meets your expectations",
          "That the App works without interruption, error or bug, or will go on working",
          "That data is kept, and is not lost or damaged",
          "That the outside services can be used, or that their answers are right",
          "That using the App does not go against the rights of others or the terms of the outside services",
        ],
        "The developer bears no responsibility whatsoever for anything in connection with the App.",
        "The same holds for any loss, damage, disadvantage or trouble of any kind arising from any of the following.",
        [
          "The use of the App, or not being able to use it",
          "What the App shows (including misreadings, mistakes and out-of-date information), and anything done in reliance on it",
          "The acts or the content of authors of posts, of those who run the outside services or the linked sites, or of any other third party",
          "A leak or disclosure of personal or other information, its becoming known to third parties, and its misuse",
          "Loss of or damage to data, and effects on the device or on other software",
          "A reminder that does not arrive, or arrives late",
          "A change, a fix or an update of the App (one that was made, one that was not, one that came late), an interruption of the App, or its ending",
          "Bugs, wrong behaviour and wrong fixes that the developer did not intend",
          "Cyberattacks, unauthorized access, tampering, viruses and other malicious programs, and the abuse of security flaws",
          "Anything named under \"9. Risks\", and anything else whatsoever to do with the App",
        ],
        "The losses for which no responsibility is borne include losses of every kind: direct, indirect, incidental, special and consequential losses, lost profits and opportunities, expenses, lost data, and distress.",
        "This holds whatever the claim is based on, whether contract, tort (including negligence) or anything else, and even if the developer knew, or was told, that the loss might arise.",
        "You do not hold the developer responsible for anything whatsoever to do with the App, a leak of personal information included, and you make no claim against the developer, for compensation or for anything else.",
        "If you are not satisfied with the App, the one thing you can do is stop using it.",
      ] },
      { h: "11. Your responsibility", p: [
        "Use the App on your own judgment and at your own risk. Before going out, buying a ticket or applying for anything, always check the original post or the organizer's own notice.",
        "If an issue arises between you and a third party (an author of a post, an organizer, those who run the outside services, or anyone else) in connection with your use of the App, you settle it at your own responsibility and expense. The developer takes no part in it and bears no responsibility whatsoever.",
        "If your use of the App against these Terms or against the law causes the developer loss or expense, you make it good.",
      ] },
      { h: "12. Trademarks", p: [
        "X, Twitter, Google, Google Calendar and other names are trademarks or registered trademarks of their owners. The App is not affiliated with, endorsed by or sponsored by X Corp., Google LLC, FxTwitter or vxTwitter.",
      ] },
      { h: "13. Changes to these Terms", p: [
        "These Terms may change together with an update of the App. The changed Terms are shown in the App. If you go on using the App after a change, you are taken to have agreed to the changed Terms.",
      ] },
      { h: "14. General", p: [
        "If any provision of these Terms is held to be invalid or unenforceable, it is limited or removed to the least extent necessary, and the rest of these Terms stays in force.",
        "If the developer does not use a right or a provision of these Terms, that is not a waiver of it.",
        "These Terms are written in Japanese, with an English translation. Where the two differ, the Japanese prevails.",
      ] },
      { h: "15. Governing law", p: [
        "These Terms are governed by the laws of Japan.",
      ] },
      { h: "16. Contact", p: [
        "Questions and bug reports: " + CONTACT,
      ] },
    ],
  },
};

const privacy = {
  ja: {
    title: 'プライバシーポリシー',
    intro: 'アプリ「イベント予定帳」（以下「本アプリ」）での情報の扱いを説明します。本アプリが扱う情報は、この端末に保存されます。',
    sections: [
      { h: '1. 集めない情報', p: [
        [
          '会員登録・ログインはありません。氏名、メールアドレス、電話番号を求めません。',
          '広告、アクセス解析、行動の追跡（トラッキング）はありません。そのための部品（SDK）も入っていません。',
          '位置情報、連絡先、カメラ、マイクは使いません。写真は、お気に入りのアイコンにするために利用者が自分で選んだものだけを読み取ります（下の「2」）。',
        ],
      ] },
      { h: '2. 端末の中に保存する情報', p: [
        '次の情報は、この端末（本アプリ専用の保存領域）に保存されます。',
        [
          'お気に入りに登録した X のアカウント名と表示名、そのアカウントのアイコン（プロフィール画像）を小さくしたもの、そのアカウントのプロフィールの文章（グループとメンバーを見分けるために使います）、そのアカウントの投稿に出てくるほかの X のアカウント（リポストまたは引用された投稿の投稿者、投稿の中に @ で書かれたアカウント）のアカウント名・表示名・プロフィールの文章の一部（追加の候補として表示するために使います）、グループの設定、利用者が自分で入力したアカウント名（利用者が付けた表示名、アイコンの色、アイコンに選んだ写真を小さくしたもの、予定を非表示にする設定を含みます）',
          '投稿から読み取った予定（日付、時間、会場、料金、投稿の文章、画像から読み取った文字、画像のアドレス、元の投稿へのリンク）',
          '手で直した内容、メモ、表示しないようにした予定、自分で追加した予定',
          '設定（言語、カレンダー、通知）、Googleカレンダーに追加した印',
        ],
        '端末自体のバックアップ（iCloud や Google のバックアップ）を使っている場合、端末の設定に従って、これらがそのバックアップに含まれることがあります。これは利用者と Apple または Google との間の機能で、開発者は関与しません。',
      ] },
      { h: '3. 外部への通信', p: [
        '本アプリが通信する相手は、次の3つです。通信は端末から直接行われます。',
        [
          'api.fxtwitter.com、api.vxtwitter.com：利用者が指定したアカウントの公開投稿を読むとき（アカウントを入力したとき、更新したとき）',
          'pbs.twimg.com：投稿に付いている画像の中の文字を読み取るとき（投稿の画像は表示しません）と、お気に入りに登録した X のアカウントのアイコンを取得するとき（アカウントごとに1回。X でアイコンが変わったときは、もう1回）',
        ],
        'これらの通信では、インターネットの通信で一般に伝わる情報（IPアドレス、端末やアプリの種類など）と、読みたいアカウントの名前が、相手のサービスに伝わります。本アプリは、利用者を識別するための番号などを付け加えません。各サービスでの情報の扱いは、それぞれのサービスの方針に従います。',
        '機内モードなど通信できないときは、端末に保存済みの予定を表示します。',
      ] },
      { h: '4. 画像の文字の読み取り', p: [
        '画像の中の文字は、本アプリに同梱した読み取りエンジンが、端末の中で読み取ります。',
      ] },
      { h: '5. Googleカレンダーとカレンダーファイル', p: [
        '「Googleカレンダーに追加」を押すと、その予定の内容（題名、日時、場所、出演者、メモ（投稿の文章、または利用者が書き直したもの）、元の投稿へのリンク）を入れたリンクで、Google のページ（またはアプリ）が開きます。利用者がそこで保存すると、予定は利用者の Google アカウントに保存され、Google のプライバシーポリシーが適用されます。本アプリは Google にログインせず、利用者の Google カレンダーを読むこともありません。',
        'カレンダーファイル（.ics）は端末の中で作られ、利用者が選んだアプリや保存先に渡されます。',
      ] },
      { h: '6. 通知', p: [
        'リマインダーは、端末が自分で出す通知（ローカル通知）です。お知らせする日と時刻は、設定で選べます。通知の許可は、利用者がリマインダーをオンにしたときにだけ求めます。',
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
      { h: '10. 責任について', p: [
        '本アプリが扱う情報（個人情報を含みます）の漏えい、流出、消失、破損、第三者による取得や悪用などについて、開発者は一切の責任を負いません。くわしくは、利用規約の「想定されるリスク」と「免責事項」をお読みください。',
      ] },
      { h: '11. このポリシーの変更', p: [
        'このポリシーは、アプリの更新とあわせて変更することがあります。変更後の内容は、本アプリの中に表示します。',
      ] },
      { h: '12. 連絡先', p: ['お問い合わせ：' + CONTACT] },
    ],
  },
  en: {
    title: 'Privacy Policy',
    intro: 'This policy says how the app "Event Book" (イベント予定帳; the "App") handles information. What the App handles is kept on this device.',
    sections: [
      { h: '1. What is not collected', p: [
        [
          'There is no registration and no sign-in. The App does not ask for your name, e-mail address or phone number.',
          'There are no ads, no analytics and no tracking, and no components (SDKs) for them are included.',
          "The App does not use your location, contacts, camera or microphone. Of your photos it reads only the ones you choose yourself as a favorite's icon (see 2 below).",
        ],
      ] },
      { h: '2. What is kept on your device', p: [
        "The following is kept on this device (in the App's own storage).",
        [
          'The names of the X accounts you keep as favorites, a small copy of each such account\'s icon (profile picture), the words of each such account\'s profile (used to tell a group and its members), the other X accounts that appear in each such account\'s posts (the authors of the posts it reposted or quoted, and the accounts its posts name with an @): their account names, their names and a part of their profiles\' words (used to show them as accounts you may add), your groups, and the account names you typed yourself (including a name you gave one, the color of its icon, a small copy of a photo you chose as its icon, and whether you hid its events)',
          'The events read from posts (day, times, place, price, the post\'s words, the words read from its pictures, the addresses of its pictures, the link to the original post)',
          'Your corrections, your notes, the events you hid and the events you added yourself',
          'Your settings (language, calendar, reminders) and the marks of what you added to Google Calendar',
        ],
        "If you use your device's own backup (iCloud or Google backup), this data may be included in that backup according to your device's settings. That is a matter between you and Apple or Google; the developer has no part in it.",
      ] },
      { h: '3. Connections to the outside', p: [
        'The App connects to these three hosts. The connections are made directly from your device.',
        [
          'api.fxtwitter.com and api.vxtwitter.com: when the public posts of an account you named are read (when you enter an account, or refresh)',
          'pbs.twimg.com: when the words in the pictures attached to posts are read (the pictures of posts are not shown), and when the icon of an X account you keep as a favorite is fetched (once for an account, and once more when its icon on X has changed)',
        ],
        'With these connections, what any internet connection carries (your IP address, the kind of device and app) and the name of the account to be read reach those services. The App adds no number or other identifier of its own. How each service treats that information is governed by its own policy.',
        'Without a connection (in flight mode, for one), the App shows the events already kept on your device.',
      ] },
      { h: '4. Reading the words in pictures', p: [
        'The words in a picture are read on your device by an engine that is part of the App.',
      ] },
      { h: '5. Google Calendar and calendar files', p: [
        'When you press "Add to Google Calendar", Google\'s page (or app) opens through a link that carries the event (its title, day and time, place, performers, its memo (the post\'s words, or what you wrote in their place) and the link to the original post). If you save it there, the event is kept in your Google account under Google\'s privacy policy. The App does not sign in to Google and never reads your Google Calendar.',
        'A calendar file (.ics) is made on your device and handed to the app or place you choose.',
      ] },
      { h: '6. Reminders', p: [
        'Reminders are local notifications given by your device itself. You choose the day and the time of each in Settings. Permission for notifications is asked only when you turn reminders on.',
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
      { h: '10. Responsibility', p: [
        'The developer bears no responsibility whatsoever for a leak, disclosure, loss or damage of the information the App handles (personal information included), or for its being obtained or misused by third parties. See "Risks" and "Disclaimer" in the Terms of Use.',
      ] },
      { h: '11. Changes to this policy', p: [
        'This policy may change together with an update of the App. The changed policy is shown in the App.',
      ] },
      { h: '12. Contact', p: ['Questions: ' + CONTACT] },
    ],
  },
};

const how = {
  ja: {
    title: 'アプリ',
    intro: 'このアプリは、アプリ本体に画面とプログラムをすべて入れてあります。ウェブサイトを表示しているのではないので、機内モードでも起動し、保存済みの予定を見たり、直したりできます。',
    sections: [
      { h: '通信しなくてもできること', p: [[
        '保存済みの予定を見る（今日・カレンダー・さがす）',
        '予定を手で直す、メモを書き直す、表示しないようにする（どれも元に戻せます）',
        'カレンダーファイル（.ics）やバックアップを書き出す・読み込む',
        'リマインダーの通知を受け取る（お知らせする日と時刻は、設定で選べます）',
        '言語・カレンダーの切り替え（日本の祝日・アメリカの祝日は、端末の中で計算しています）',
      ]] },
      { h: '通信が必要なこと', p: [[
        'アカウントの最新の投稿を読む（api.fxtwitter.com、答えないときは api.vxtwitter.com）',
        '投稿の画像の文字を読む（pbs.twimg.com。画像は表示しません。文字の読み取りは端末の中）',
        'お気に入りに登録した X のアカウントのアイコンを取得する（pbs.twimg.com。小さくしたものをこの端末に保存し、次からは通信なしで表示します）',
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
    title: 'App',
    intro: 'Every screen and all the code of this app are inside the app itself. It is not showing a website, so it starts in flight mode, and what is kept can be seen and corrected there.',
    sections: [
      { h: 'What works without a connection', p: [[
        'Seeing the events that are kept (Today, Calendar, Search)',
        'Correcting an event by hand, rewriting its memo, hiding it (each can be undone)',
        'Writing and reading calendar files (.ics) and backups',
        'Getting reminders (you choose the day and the time in Settings)',
        'Changing the language and the calendar (the holidays of Japan and of the United States are worked out on the device)',
      ]] },
      { h: 'What needs a connection', p: [[
        "Reading an account's latest posts (api.fxtwitter.com, or api.vxtwitter.com when that does not answer)",
        "Reading the words in a post's pictures (pbs.twimg.com; the pictures are not shown, and the reading itself is done on the device)",
        "Fetching the icon of an X account you keep as a favorite (pbs.twimg.com; a small copy is kept on this device and shown without a connection from then on)",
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
