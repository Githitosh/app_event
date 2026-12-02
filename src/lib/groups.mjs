/* groups.mjs: which favourites are a group and its members, told from what the accounts say of
   themselves on X (the owner asked for it, 2026-12-02: 「xアカウントにグループ名など書いてあるので、
   お気に入り入れると自動でグループ設定されるように」).

   Nothing is asked for it: an account's name and its own words about itself (its profile) come with its
   posts from the readers (lib/readers.mjs: `name`, `about`). Only the favourites are looked at, one
   against another: a group is found when its own account is a favourite too. Nothing is searched, and
   no account is read because another one names it.

   An account X is taken for a member of the account Y when X says so and Y does not say as much of X:

     - X's name carries Y's whole name beside a name of its own: 「花子（グループA）」 beside 「グループA」;
     - X's words name Y's account (@group_a), and are no list of accounts;
     - Y's words are a list of accounts (three or more), and X's account is in it: a group that names
       its members;
     - (X's words say Y's name: this alone tells nothing, it only adds to the others.)

   Y may be an account of the reader's own making (a group made in the favourites' 「グループ設定」, or a
   name typed for an event): it has a name and nothing else, so only the first of these can say it.

   An empty answer is better than a wrong one: when two accounts say as much of each other, or an
   account could be in two groups alike, nothing is said, and the reader sets the group by hand
   (the favourites' 「グループ設定」). What the reader set by hand is never changed here. */

const MOST = 400;
/* An account's own words about itself, as they are kept: text, not too long. */
export const aboutOf = v => (typeof v === 'string' ? [...v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').trim()].slice(0, MOST).join('') : '');

const flat = s => String(s || '').normalize('NFKC').toLowerCase();
const low = h => String(h || '').toLowerCase();
/* The accounts a text names: @name. */
const namedIn = text => new Set([...flat(text).matchAll(/(?:^|[^a-z0-9_])@([a-z0-9_]{1,15})(?![a-z0-9_])/g)].map(m => m[1]));

/* The pieces of a name: what stands between its brackets, strokes and signs, without the words any
   official account carries (公式, OFFICIAL, STAFF …). 「花子（グループA）」 → 花子, グループa;
   「グループA【公式】」 → グループa. (A middle dot is left: ザ・サンプルズ is one name.) */
const SIGNS = /[/|()[\]{}<>:@~,!?#*=+"'`^\\【】「」『』《》〈〉〔〕、。★☆♪♡♥◆◇■□●○▼▽▲△※→←↑↓…‥〜]|\p{Extended_Pictographic}|[‍️⃣]/gu;
const PLAIN = /公式|オフィシャル|official|スタッフ|staff|アカウント|account|運営|事務局|information|info/g;
const SPACES = /[\s_.\-–—]+/g;
const piecesOf = name => flat(name).replace(SIGNS, '\n').split('\n').map(p => p.replace(PLAIN, ' ').replace(SPACES, ' ').trim()).filter(Boolean);
/* The name an account goes by, when its name is that and no more (a name in two pieces may be a
   member's: her own and her group's), three letters at least: shorter ones are found in too many words. */
const wholeName = name => { const p = [...new Set(piecesOf(name))]; return p.length === 1 && [...p[0]].length >= 3 && !/^[\d ]+$/.test(p[0]) ? p[0] : ''; };
/* A text as a name is looked for in it; and the name as it is looked for (written in the Latin alphabet
   it is a word of its own in the text). */
const textOf = text => { const t = flat(text).replace(SIGNS, ' ').replace(SPACES, ' '); return { t, tight: t.replace(/ /g, '') }; };
const seekOf = name => (!name ? null : /^[\x20-\x7e]+$/.test(name)
  ? { word: new RegExp('(?<![a-z0-9])' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-z0-9])') }
  : { name, tight: name.replace(/ /g, '') });
const said = (text, seek) => !!seek && (seek.word ? seek.word.test(text.t) : text.t.includes(seek.name) || text.tight.includes(seek.tight));

/* How much X says that it is of Y (see the head of this file). */
function says(x, y) {
  let n = 0;
  if (y.whole && x.pieces.some(p => p !== y.whole) && said(x.nameText, y.seek)) n += 3;
  if (x.named.has(y.k) && x.named.size < 3) n += 2;
  if (y.named.has(x.k) && y.named.size >= 3) n += 2;
  if (n && said(x.aboutText, y.seek)) n += 1;
  return n;
}

/* accounts: [{ h, name, about, own, group, fixed }]: the favourites: an account's name on X and its own
   words about itself; `own`: an account of the reader's own making; `group`: the group it is in now;
   `fixed`: the reader took it out of its group by hand.
   → { [a member's name, in small letters]: its group's own account, in small letters }: what is to be
   set now. Only an account that is in no group, has no members and was not taken out of a group by hand
   is given one; a group's own account is in no group itself; an account of the reader's own is nobody's
   member by itself.
   `about`: the account that was read just now (its name). Then only that account, and the accounts that
   say something of it, are looked at: nothing else can have changed, and the favourites have no limit
   (every one against every other, each time one is read, would be slow with many). */
export function guessGroups(accounts, about = null) {
  const all = (accounts || []).filter(a => a && a.h).map(a => ({
    k: low(a.h), name: String(a.name || ''), about: aboutOf(a.about), own: !!a.own, group: low(a.group), fixed: !!a.fixed,
    pieces: piecesOf(a.name), whole: wholeName(a.name), named: namedIn(aboutOf(a.about)),
  })).map(a => ({ ...a, nameText: textOf(a.name), aboutText: textOf(a.about), seek: seekOf(a.whole) }));
  const here = new Set(all.map(a => a.k));
  for (const a of all) { if (!here.has(a.group) || a.group === a.k) a.group = ''; a.named.delete(a.k); }
  const leads = new Set(all.map(a => a.group).filter(Boolean));
  const to = new Map(), one = about == null ? null : all.find(a => a.k === low(about));
  if (about != null && !one) return {};
  for (const x of all) {
    if (x.own || x.group || x.fixed || leads.has(x.k)) continue;
    if (one && x !== one && !says(x, one)) continue;
    let best = null, most = 0, tie = false;
    for (const y of all) {
      if (y === x || y.group) continue;
      const n = says(x, y);
      if (n < 2 || n <= says(y, x)) continue;
      if (n > most) { best = y; most = n; tie = false; } else if (n === most) tie = true;
    }
    if (best && !tie) to.set(x.k, best.k);
  }
  /* A group's own account is no member: what would make it one is let go. */
  const mains = new Set(to.values());
  return Object.fromEntries([...to].filter(([k]) => !mains.has(k)));
}

/* The favourites as the favourites' screen lists them (the owner asked for it, 2026-12-02: 「グループと
   分けて表示して、お気に入りは表示順変えられるように」): the groups' own accounts (an account another
   favourite is a member of), in the reader's order, above (the owner, the same day: 「グループを上にして」);
   and apart from them the accounts, in theirs.
   → { favs, groups, all }; `all`: the two one after the other, the groups first. That is the order in
   which the favourites stand where several stand together (an event's round pictures and names, a day's
   round pictures in the calendar): what stands higher on the favourites' screen stands first. */
export function listed(accounts) {
  const list = (accounts || []).filter(a => a && a.h), by = new Map(list.map(a => [low(a.h), a])), leads = new Set();
  for (const a of list) { const g = a.group ? by.get(low(a.group)) : null; if (g && g !== a) leads.add(g); }
  const favs = list.filter(a => !leads.has(a)), groups = list.filter(a => leads.has(a));
  return { favs, groups, all: [...groups, ...favs] };
}
/* The favourites with one of them moved among its like (an account among the accounts, a group's own
   account among the groups'): `how` is 'up', 'down' or 'top'. The others of its list keep their order;
   the other list keeps its places among all the favourites. → the favourites, in their new order. */
export function moved(accounts, h, how) {
  const all = (accounts || []).slice(), { favs, groups } = listed(all);
  const mine = [favs, groups].find(l => l.some(a => low(a.h) === low(h)));
  if (!mine) return all;
  const i = mine.findIndex(a => low(a.h) === low(h)), j = how === 'top' ? 0 : how === 'up' ? i - 1 : how === 'down' ? i + 1 : i;
  if (j === i || j < 0 || j >= mine.length) return all;
  const next = mine.slice();
  next.splice(j, 0, next.splice(i, 1)[0]);
  let n = 0;
  return all.map(a => (mine.includes(a) ? next[n++] : a));
}

/* Who goes with a favourite (the owner asked for it, 2026-12-02: where an account is added, a favourite
   is chosen, and its group and the group's accounts are shown, each with a button that adds it).
   Told from what the device has, and from nothing else: the favourite's group and that group's members
   among the favourites; the accounts its own words name (@name); and the accounts its group's words
   name (a group names its members). Nothing is asked for it, and no account is read because it is
   listed here: one is read when the reader adds it.
   accounts: [{ h, about, group, own }] → [{ h, fav (it is a favourite), as ('group', 'member' or
   'named'), from (the favourite whose words name it) }], the group first, then its members, then the
   accounts named; each once, and never the favourite itself. */
export function relatedTo(accounts, h) {
  const list = (accounts || []).filter(a => a && a.h), by = new Map(list.map(a => [low(a.h), a])), me = by.get(low(h));
  if (!me) return [];
  const out = new Map();
  const put = (k, as, from) => { if (k !== low(me.h) && !out.has(k)) out.set(k, { h: by.has(k) ? by.get(k).h : k, fav: by.has(k), as, from }); };
  const main = me.group && by.get(low(me.group)) !== me ? by.get(low(me.group)) || null : null;
  const group = main || (list.some(a => a !== me && low(a.group) === low(me.h)) ? me : null);
  if (main) put(low(main.h), 'group', '');
  if (group) for (const a of list) if (a !== group && low(a.group) === low(group.h)) put(low(a.h), 'member', '');
  for (const src of [me, group]) if (src && !src.own) for (const k of namedIn(aboutOf(src.about))) put(k, 'named', src.h);
  return [...out.values()];
}

/* A word looked for among what the device knows (the owner asked for it, 2026-12-02: where an account
   is added, a word can be typed, not only an account's name, and what is found is listed under it).
   Nothing is asked outside for it: X is not searched from here. Found are the favourites whose names,
   @names, own words or group's name say every word typed; and the accounts a favourite's own words
   name: the ones whose @name says it, or, when none does, the ones named by words that say it.
   accounts: [{ h, name, shown, about, group, own }] → [{ h, fav, from }], the favourites first. */
export function findAccounts(accounts, words) {
  const terms = flat(words).replace(SIGNS, ' ').split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const list = (accounts || []).filter(a => a && a.h), by = new Map(list.map(a => [low(a.h), a]));
  const said = text => terms.every(x => text.includes(x));
  const nameOf = a => (a ? [a.shown, a.name].filter(Boolean).join(' ') : '');
  const out = [], seen = new Set(list.map(a => low(a.h)));
  for (const a of list) if (said(flat([nameOf(a), a.own ? '' : a.h, a.own ? '' : aboutOf(a.about), nameOf(by.get(low(a.group)))].join(' ')))) out.push({ h: a.h, fav: true, from: '' });
  for (const a of list) {
    if (a.own) continue;
    const about = aboutOf(a.about), named = [...namedIn(about)].filter(k => !seen.has(k));
    const byName = named.filter(k => said(k));
    for (const k of byName.length ? byName : said(flat(about)) ? named : []) { seen.add(k); out.push({ h: k, fav: false, from: a.h }); }
  }
  return out;
}
