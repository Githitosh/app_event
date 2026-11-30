/* places.mjs: which prefecture a venue is in, and venue names inside a sentence.

   Written here from place names everybody knows (prefectures, cities, the districts where live houses
   are). No outside service is asked. A place that could be two prefectures (日本橋, 府中) is left out:
   an empty answer is better than a wrong one. */

import { CITIES, TOKYO_WARDS, SPOTS } from './towns.mjs';

export const REGIONS = [
  ['北海道・東北', ['北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県']],
  ['関東', ['東京都', '神奈川県', '埼玉県', '千葉県', '茨城県', '栃木県', '群馬県']],
  ['中部', ['新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県']],
  ['関西', ['大阪府', '京都府', '兵庫県', '奈良県', '滋賀県', '和歌山県', '三重県']],
  ['中国・四国', ['鳥取県', '島根県', '岡山県', '広島県', '山口県', '徳島県', '香川県', '愛媛県', '高知県']],
  ['九州・沖縄', ['福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県']],
];
export const PREFS = REGIONS.flatMap(r => r[1]);

/* A single kanji that is a place only when it stands alone (栄, 柏, 堺, 港). */
const alone = k => `(?<![一-龯々])${k}(?![一-龯々])`;

/* District and city names, the more exact ones first. Each row: prefecture, Japanese names, romaji. */
const ROWS = [
  ['神奈川県', '新横浜|横浜|みなとみらい|関内|桜木町|川崎|溝の口|武蔵小杉|藤沢|厚木|相模原|小田原|横須賀|鎌倉|海老名|平塚|茅ヶ崎', 'yokohama|kawasaki|shin-?yokohama'],
  ['埼玉県', 'さいたま|大宮|浦和|川口|所沢|越谷|川越|熊谷|春日部|西川口', 'saitama|omiya'],
  ['千葉県', '千葉|船橋|松戸|幕張|舞浜|本八幡|津田沼|木更津|成田|' + alone('柏'), 'chiba|kashiwa|makuhari'],
  ['茨城県', '水戸|つくば|土浦|日立', 'mito|tsukuba'],
  ['栃木県', '宇都宮|小山|足利', 'utsunomiya'],
  ['群馬県', '高崎|前橋|伊勢崎', 'takasaki|maebashi'],
  ['東京都', '渋谷|新宿|歌舞伎町|新大久保|高田馬場|池袋|大塚|巣鴨|秋葉原|アキバ|上野|浅草|御徒町|神田|御茶ノ水|お茶の水|水道橋|後楽園|飯田橋|四谷|市ヶ谷|原宿|表参道|青山|代々木|初台|恵比寿|代官山|中目黒|目黒|五反田|大崎|品川|六本木|麻布|赤坂|溜池|虎ノ門|新橋|銀座|有楽町|日比谷|丸の内|お台場|台場|有明|豊洲|新木場|東雲|両国|錦糸町|亀戸|押上|北千住|赤羽|王子|蒲田|大森|大井町|白金高輪|下北沢|三軒茶屋|二子玉川|自由が丘|吉祥寺|中野|高円寺|阿佐ヶ谷|荻窪|西荻窪|西永福|下高井戸|明大前|町田|立川|八王子|国分寺|調布|三鷹|練馬|江古田|葛西|東京', 'shibuya|shinjuku|ikebukuro|akihabara|akiba|harajuku|ebisu|roppongi|akasaka|shimokitazawa|shimokita|kichijoji|ueno|asakusa|odaiba|toyosu|shinkiba|daikanyama|otsuka|nakano|koenji|tokyo'],
  ['大阪府', '大阪|梅田|心斎橋|難波|なんば|アメ村|アメリカ村|天王寺|阿倍野|あべの|十三|堀江|南堀江|北堀江|福島区|江坂|高槻|枚方|東大阪|' + alone('堺'), 'osaka|umeda|shinsaibashi|namba|nanba|amemura|horie'],
  ['京都府', '京都|河原町|烏丸|木屋町|祇園', 'kyoto'],
  ['兵庫県', '神戸|三宮|姫路|尼崎|西宮|明石', 'kobe|sannomiya|himeji'],
  ['奈良県', '奈良', 'nara'],
  ['滋賀県', '滋賀|大津|草津市|彦根', 'shiga|otsu'],
  ['和歌山県', '和歌山', 'wakayama'],
  ['三重県', '三重|四日市|鈴鹿|松阪|伊勢市', 'yokkaichi'],
  ['愛知県', '名古屋|大須|今池|新栄|金山|豊橋|岡崎|豊田市|一宮|' + alone('栄'), 'nagoya|osu|imaike|sakae'],
  ['静岡県', '静岡|浜松|沼津|清水区|富士市', 'shizuoka|hamamatsu'],
  ['岐阜県', '岐阜|大垣', 'gifu'],
  ['新潟県', '新潟|長岡|上越', 'niigata'],
  ['富山県', '富山|高岡', 'toyama'],
  ['石川県', '金沢|石川県', 'kanazawa'],
  ['福井県', '福井', 'fukui'],
  ['山梨県', '山梨|甲府', 'kofu'],
  ['長野県', '長野|松本|上田市', 'nagano|matsumoto'],
  ['北海道', '札幌|すすきの|ススキノ|旭川|函館|帯広|釧路|苫小牧|北海道', 'sapporo|susukino|hokkaido'],
  ['宮城県', '仙台|宮城', 'sendai'],
  ['青森県', '青森|弘前|八戸', 'aomori|hirosaki'],
  ['岩手県', '盛岡|岩手', 'morioka'],
  ['秋田県', '秋田', 'akita'],
  ['山形県', '山形|酒田', 'yamagata'],
  ['福島県', '福島県|福島市|郡山|いわき|会津', 'koriyama|iwaki'],
  ['広島県', '広島|福山|尾道|呉市', 'hiroshima'],
  ['岡山県', '岡山|倉敷', 'okayama'],
  ['山口県', '山口|下関|周南', 'yamaguchi'],
  ['鳥取県', '鳥取|米子', 'tottori|yonago'],
  ['島根県', '島根|松江|出雲', 'matsue'],
  ['香川県', '香川|高松', 'takamatsu'],
  ['愛媛県', '愛媛|松山', 'matsuyama'],
  ['徳島県', '徳島', 'tokushima'],
  ['高知県', '高知', 'kochi'],
  ['福岡県', '福岡|天神|博多|中洲|大名|小倉|北九州|久留米', 'fukuoka|tenjin|hakata|kokura'],
  ['佐賀県', '佐賀', 'saga'],
  ['長崎県', '長崎|佐世保', 'nagasaki|sasebo'],
  ['熊本県', '熊本', 'kumamoto'],
  ['大分県', '大分|別府', 'oita|beppu'],
  ['宮崎県', '宮崎', 'miyazaki'],
  ['鹿児島県', '鹿児島', 'kagoshima'],
  ['沖縄県', '沖縄|那覇|コザ|北谷', 'okinawa|naha'],
];
const AREAS = ROWS.map(([pref, ja, en]) => ({
  pref,
  ja: new RegExp(ja),
  en: new RegExp(`(?<![a-z])(?:${en})(?![a-z])`, 'i'),
  words: ja.split('|').filter(w => !w.startsWith('(?')),
}));

/* Halls whose name does not say where they are. */
const HALL_PREF = [
  [/(?:Spotify|TSUTAYA)\s?O-|duo\s?MUSIC|DiverCity|Zepp\s?Haneda|Zepp\s?Tokyo|日本武道館|山野ホール|harevutai|STUDIO\s?COAST|ステラボール|ビッグサイト|TOYOTA\s?ARENA\s?TOKYO/i, '東京都'],
  [/BIGCAT|味園/i, '大阪府'],
  [/ダイアモンドホール/, '愛知県'],
  [/DRUM\s?(?:LOGOS|Be-1)/i, '福岡県'],
];

/* The prefecture a venue (or a line naming a place) is in, or ''. A prefecture's own name wins, then the
   district that comes first in the words: 横浜アリーナ is 神奈川県 whatever follows. */
export function prefOf(text) {
  const t = String(text || '').normalize('NFKC');
  if (!t) return '';
  for (const p of PREFS) if (t.includes(p)) return p;
  for (const [re, p] of HALL_PREF) if (re.test(t)) return p;
  for (const [re, p] of KNOWN_RE) if (re.test(t)) return p;
  let best = '', at = Infinity;
  for (const a of AREAS) {
    const m = a.ja.exec(t);
    if (m && m.index < at) { at = m.index; best = a.pref; }
  }
  if (best) return best;
  /* 愛知, 神奈川, 兵庫: a prefecture named without 都, 府 or 県. */
  for (const p of PREFS) if (p !== '北海道' && t.includes(p.slice(0, -1))) return p;
  for (const a of AREAS) {
    const m = a.en.exec(t);
    if (m && m.index < at) { at = m.index; best = a.pref; }
  }
  return best;
}

/* ---------- a wider list, only to say where a place that was already found is ----------
   The districts above also decide what is taken for a hall in a sentence (新宿BLAZE), so they are few and
   sure. To say which prefecture a place already found is in, the cities of Japan and the places known by
   a name of their own (lib/towns.mjs) are looked at as well: 箱根 is 神奈川県, 軽井沢 is 長野県. */
const WIDE = new Map(), TWICE = new Set();
const spellings = name => [...new Set([name, name.replace(/(?<=[一-龯])ヶ(?=[一-龯])/g, 'ケ'), name.replace(/(?<=[一-龯])ケ(?=[一-龯])/g, 'ヶ')])];
const know = (name, pref) => { for (const n of spellings(name)) { if (WIDE.has(n) && WIDE.get(n) !== pref) TWICE.add(n); else WIDE.set(n, pref); } };
/* A city of one letter (津, 関, 光, 旭 …) is known only as 津市, and not inside another word (観光市場). */
const ONE = new Map();
for (const a of AREAS) for (const w of a.words) know(w, a.pref);
for (const [pref, names] of CITIES) for (const token of names.split(' ')) {
  const name = token.replace(/\*$/, '');
  if ([...name].length < 2) { if (ONE.has(name)) TWICE.add(name + '市'); else ONE.set(name, pref); continue; }
  know(name + '市', pref);
  if (!token.endsWith('*')) know(name, pref);
}
for (const token of TOKYO_WARDS.split(' ')) { const name = token.replace(/\*$/, ''); know(name + '区', '東京都'); if (!token.endsWith('*')) know(name, '東京都'); }
for (const [pref, names] of SPOTS) for (const name of names.split(' ')) know(name, pref);
/* A name that is a place in two prefectures is not known at all. */
for (const n of TWICE) WIDE.delete(n);
const escaped = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* (longer names first: of two that begin at the same letter, the longer is the place meant) */
const WIDE_RE = new RegExp([...WIDE.keys()].sort((a, b) => b.length - a.length).map(escaped).join('|'));
const ONE_RE = new RegExp(`(?<![一-龯々ぁ-んァ-ヶー])(${[...ONE.keys()].join('|')})市`);
export const TOWNS_KNOWN = WIDE.size + ONE.size, TOWNS_TWICE = [...TWICE].sort();

/* The prefecture of a place that was already found (a venue, a place typed by hand), or ''. As prefOf,
   and beyond it the cities and the places known by name. The place written first counts; of two that
   begin together, the longer (金沢八景 is not 金沢, 北広島 is not 広島, 浜松町 is not 浜松). */
export function prefOfPlace(text) {
  const t = String(text || '').normalize('NFKC');
  if (!t) return '';
  for (const p of PREFS) if (t.includes(p)) return p;
  for (const [re, p] of HALL_PREF) if (re.test(t)) return p;
  for (const [re, p] of KNOWN_RE) if (re.test(t)) return p;
  let best = '', at = Infinity, len = 0;
  const take = (m, pref) => { if (m && pref && (m.index < at || (m.index === at && m[0].length > len))) { at = m.index; len = m[0].length; best = pref; } };
  for (const a of AREAS) take(a.ja.exec(t), a.pref);
  const w = WIDE_RE.exec(t); take(w, w && WIDE.get(w[0]));
  const o = ONE_RE.exec(t); take(o, o && ONE.get(o[1]));
  return best || prefOf(t);
}

/* Large halls, theatres and arenas known by a name of their own, by prefecture: where concerts, plays,
   talks and comedy shows are held. (Names with the city in them are found by the city as well.) */
const KNOWN = [
  ['東京都', '東京ドーム(?!シティ)|東京国際フォーラム(?: ?ホール ?[A-E])?|NHKホール|有明アリーナ|東京ガーデンシアター|国立代々木競技場(?: ?第[一二]体育館)?|代々木第[一二]体育館|両国国技館|国立競技場|味の素スタジアム|武蔵野の森総合スポーツプラザ|立川ステージガーデン|東京体育館|オーチャードホール|サントリーホール|東京芸術劇場(?: ?[^\\s、。]{1,8}(?:ホール|イースト|ウエスト))?|新国立劇場(?: ?[大中小]劇場)?|帝国劇場|日生劇場|明治座|新橋演舞場|歌舞伎座|シアタークリエ|東急シアターオーブ|本多劇場|紀伊國屋(?:サザンシアター|ホール)|草月ホール|ルミネtheよしもと|神保町よしもと漫才劇場|ヨシモト∞ホール|浅草公会堂|浅草演芸ホール|新宿末廣亭|Billboard ?Live ?TOKYO|ビルボードライブ東京|ブルーノート東京|BLUE ?NOTE ?TOKYO|COTTON ?CLUB|LIQUIDROOM|ザ・ガーデンホール|東京キネマ倶楽部|日本青年館ホール|かつしかシンフォニーヒルズ|東京ビッグサイト|TOYOTA ?ARENA ?TOKYO|SGCホール有明|ステラボール|TOHOシネマズ ?(?:日比谷|新宿|六本木ヒルズ|日本橋|渋谷|池袋|上野)|新宿バルト9|丸の内ピカデリー'],
  ['神奈川県', 'Kアリーナ横浜|ぴあアリーナMM|横浜BUNTAI|神奈川県民ホール|KAAT(?: ?神奈川芸術劇場)?|Billboard ?Live ?YOKOHAMA|ビルボードライブ横浜|日産スタジアム|横浜スタジアム'],
  ['埼玉県', 'さいたまスーパーアリーナ|ベルーナドーム|大宮ソニックシティ|埼玉スタジアム'],
  ['千葉県', 'ZOZOマリンスタジアム|市川市文化会館|舞浜アンフィシアター|千葉ポートアリーナ|ららアリーナ(?: ?東京ベイ)?|LaLa ?arena ?TOKYO-BAY'],
  ['大阪府', '大阪城ホール|京セラドーム(?:大阪)?|フェスティバルホール|オリックス劇場|グランキューブ大阪|梅田芸術劇場(?: ?(?:メインホール|シアター・ドラマシティ))?|なんばグランド花月|よしもと漫才劇場|NHK大阪ホール|Billboard ?Live ?OSAKA|ビルボードライブ大阪|森ノ宮ピロティホール|COOL ?JAPAN ?PARK ?OSAKA(?: ?[A-Z]+ホール)?|大阪国際会議場|GORILLA ?HALL ?OSAKA|インテックス大阪|ヤンマースタジアム長居'],
  ['愛知県', 'バンテリンドーム(?: ?ナゴヤ)?|日本ガイシホール|愛知県芸術劇場(?: ?[^\\s、。]{1,6}ホール)?|名古屋国際会議場(?: ?センチュリーホール)?|センチュリーホール|御園座|ポートメッセなごや|IGアリーナ|Niterra日本特殊陶業市民会館'],
  ['福岡県', '(?:みずほ)?PayPayドーム(?:福岡)?|マリンメッセ福岡(?: ?[AB]館)?|福岡サンパレス|博多座|福岡国際センター|福岡市民(?:会館|ホール)|西日本総合展示場|北九州ソレイユホール'],
  ['北海道', '札幌ドーム|大和ハウス ?プレミストドーム|真駒内セキスイハイムアイスアリーナ|北海きたえーる|カナモトホール|札幌文化芸術劇場(?: ?hitaru)?'],
  ['宮城県', '仙台サンプラザホール|セキスイハイムスーパーアリーナ|ゼビオアリーナ仙台|東京エレクトロンホール宮城|仙台GIGS'],
  ['兵庫県', '(?:神戸)?ワールド記念ホール|神戸国際会館(?: ?こくさいホール)?|GLION ?ARENA ?KOBE|阪神甲子園球場|兵庫県立芸術文化センター'],
  ['京都府', 'ロームシアター京都|京都劇場|南座'],
  ['広島県', '広島グリーンアリーナ|広島文化学園HBGホール|上野学園ホール'],
  ['新潟県', '朱鷺メッセ|新潟県民会館'],
  ['静岡県', 'エコパアリーナ|ツインメッセ静岡'],
  ['石川県', '本多の森(?:北電)?ホール'],
  ['沖縄県', '沖縄アリーナ|沖縄コンベンションセンター'],
  ['香川県', 'あなぶきアリーナ香川'],
  ['熊本県', '熊本城ホール'],
  ['鹿児島県', '宝山ホール'],
  ['長野県', 'ホクト文化ホール'],
];
const KNOWN_RE = KNOWN.map(([pref, names]) => [new RegExp(names.replace(/ \?/g, '\\s?').replace(/ /g, '\\s?'), 'i'), pref]);
/* Shops where signings and release events are held: the shop's name with its branch. */
const SHOPS = /(?:タワーレコード|TOWER ?RECORDS|HMV(?:&BOOKS)?|SHIBUYA ?TSUTAYA|TSUTAYA|蔦屋書店|紀伊國屋書店|丸善|ジュンク堂書店|三省堂書店|有隣堂|未来屋書店|書泉|アニメイト|ヴィレッジヴァンガード|イオンモール|ららぽーと)[^\n、。!?「」『』]{0,22}/i;
/* A hall told by the last word of its name (…ホール, …劇場, …アリーナ): the name before it has no hiragana. */
const BY_KIND = /[ァ-ヶーA-Za-z0-9一-龯・]{2,16}(?:ホール|劇場|会館|アリーナ|ドーム|スタジアム|シアター|体育館|公会堂|音楽堂|美術館|博物館|ギャラリー|シネマズ?|映画館)(?: ?[A-Z0-9大中小]{1,3}(?:ホール|劇場|館)?)?/;
const PLAIN_KIND = /^(?:コンサート|ライブ|イベント|多目的|メイン|市民|文化|映画|大|中|小)?(?:ホール|劇場|会館|アリーナ|ドーム|スタジアム|シアター|体育館|公会堂|音楽堂|美術館|博物館|ギャラリー|シネマズ?|映画館)/;

/* Halls known by a name of their own, wherever the district is written or not. */
const HALLS = [
  /Zepp\s?(?:Shinjuku|DiverCity|Haneda|Namba|Osaka Bayside|Nagoya|Fukuoka|Sapporo|Yokohama|Tokyo)(?:\s?\((?:TOKYO|OSAKA)\))?/i,
  /KT\s?Zepp\s?Yokohama/i,
  /(?:Spotify|TSUTAYA)\s?O-(?:EAST|WEST|nest|Crest)/i,
  /duo\s?MUSIC\s?EXCHANGE/i,
  /CLUB\s?QUATTRO/i,
  /豊洲PIT|日比谷野外大?音楽堂|日比谷野音|大阪城野外音楽堂|大阪城野音|日本武道館|中野サンプラザ|横浜アリーナ|パシフィコ横浜|幕張メッセ|東京ドームシティ(?:ホール)?|TOKYO DOME CITY HALL|LINE CUBE SHIBUYA|渋谷公会堂|山野ホール|品川インターシティホール|上野恩賜公園野外ステージ|上野水上音楽堂|新宿アルタ|お台場(?:フジテレビ)?[^\s]{0,8}(?:広場|ステージ)/i,
  /harevutai|ヒューリックホール東京|EX\s?THEATER\s?ROPPONGI|GARDEN\s?新木場FACTORY|USEN\s?STUDIO\s?COAST|BIGCAT|なんばHatch|味園ユニバース|ダイアモンドホール|DRUM\s?LOGOS|DRUM\s?Be-1/i,
];
const DISTRICTS = AREAS.flatMap(a => a.words).sort((a, b) => b.length - a.length).join('|');
const NAME = "[A-Za-z0-9][A-Za-z0-9\\-'.&+!]*(?: ?[A-Za-z0-9\\-'.&+!]+){0,3}";
const SUFFIX = 'ホール|劇場|会館|シアター|スタジオ|ステージ|広場|公園|センター|プラザ|音楽堂|野音|ドーム|アリーナ|スクエア|ガーデン|ライブハウス|カルチャーズ劇場|公会堂|文化会館|体育館';
/* 新宿BLAZE, 渋谷 CLUB QUATTRO, 心斎橋VARON, 秋葉原カルチャーズ劇場, 白金高輪SELENE b2 … */
const NEAR = new RegExp(
  `(?:${DISTRICTS})(?:[ ・]?(?:${NAME})(?:[ ・]?[ァ-ヶー一-龯]{1,10}(?:${SUFFIX}))?|[ ・]?[ァ-ヶーA-Za-z0-9一-龯]{1,14}(?:${SUFFIX}))`,
);

/* Does the text name a hall or a shop known by its own name (not one only put together from a district)? */
export const knownHall = text => HALLS.concat(KNOWN_RE.map(k => k[0]), SHOPS).some(re => re.test(String(text || '')));

/* A venue named in the words, or ''. */
export function venueIn(text) {
  const t = String(text || '');
  /* A hall known by its own name comes before a name only put together from a district and a word. */
  const first = list => list.map(re => re.exec(t)).filter(Boolean).sort((a, b) => a.index - b.index || b[0].length - a[0].length)[0];
  const best = first(HALLS.concat(KNOWN_RE.map(k => k[0]), SHOPS)) || first([NEAR]);
  if (best) return best[0].trim();
  const m = BY_KIND.exec(t);
  if (!m || PLAIN_KIND.test(m[0])) return '';
  /* よみうり大手町ホール: the name may begin before the letters the pattern takes, back to the last space
     or mark, as long as no particle stands in between (渋谷にある大手町ホール stays 大手町ホール). */
  const lead = (/[^\s、。!?「」『』()【】:=@#]{1,12}$/.exec(t.slice(0, m.index)) || [''])[0];
  return ((lead && !/[のなでにはがをともへやか]/.test(lead) ? lead : '') + m[0]).trim();
}
