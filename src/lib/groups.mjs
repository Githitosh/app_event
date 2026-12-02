/* groups.mjs: which favourites are a group and its members, told from what the accounts say of
   themselves on X (the owner asked for it, 2026-12-02: 「xアカウントにグループ名など書いてあるので、
   お気に入り入れると自動でグループ設定されるように」).

   Nothing is asked for it: an account's name and its own words about itself (its profile) come with its
   posts from the readers (lib/readers.mjs: `name`, `about`). Only the favourites are looked at, one
   against another: a group is found when its own account is a favourite too. Nothing is searched, and
   no account is read because another one names it.

   An account X is taken for a member of the account Y when X says so and Y does not say as much of X:

     - X's name carries Y's whole name beside a name of its own: 「花子（グループA）」 beside 「グループA」;
       and when Y's name is one name written twice, in full and in short (「ほしぞらパレット【ほしパレ】」),
       X's name carries the short one beside a name of its own: 「そら【ほしパレ】」;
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
/* The name written in 【 】 in an account's name on X: the short name of its group, which the group's
   members carry alike (the owner, 2026-12-02: 「アカウント名に【】をつけて、その【】にグループの略称を
   かくことが、そのメンバで共通していることが多い」; members are looked for by it, and by it alone).
   【公式】 and its like say nothing; of several, the last one. → the name as it is written, or '' */
export function bracketOf(name) {
  const all = [...String(name || '').normalize('NFKC').matchAll(/【([^【】]{1,30})】/g)].map(m => m[1].trim()).filter(x => [...flat(x).replace(PLAIN, ' ').replace(SPACES, '')].length >= 2);
  return all.length ? all[all.length - 1] : '';
}
/* (as two accounts' are compared: without what people write differently) */
const bracketKey = name => flat(bracketOf(name)).replace(PLAIN, ' ').replace(SPACES, '');
const fits = p => [...p].length >= 3 && !/^[\d ]+$/.test(p);
/* A name written twice, in full and in short, is one name too: 「ほしぞらパレット【ほしパレ】」 (the owner's
   picture, 2026-12-02: the members of such a group carry the short one, 「そら【ほしパレ】」). The short
   one begins as the full one does, and has its letters in the full one's order.
   → { whole: the name the account goes by (the full one), tag: the short one, or '' } */
const shortFor = (full, short) => {
  const a = [...full.replace(/ /g, '')], b = [...short.replace(/ /g, '')];
  if (b.length >= a.length || a[0] !== b[0]) return false;
  let i = 0;
  for (const c of a) if (c === b[i]) i++;
  return i === b.length;
};
const goesBy = name => {
  const p = [...new Set(piecesOf(name))];
  if (p.length === 1) return { whole: fits(p[0]) ? p[0] : '', tag: '' };
  if (p.length === 2) for (const [full, short] of [[p[0], p[1]], [p[1], p[0]]]) if (fits(full) && fits(short) && shortFor(full, short)) return { whole: full, tag: short };
  return { whole: '', tag: '' };
};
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
  /* (an account whose own name is one name written twice says nothing of a group by it) */
  if (!x.tag && y.whole && x.pieces.some(p => p !== y.whole) && said(x.nameText, y.seek)) n += 3;
  else if (!x.tag && y.tag && x.pieces.includes(y.tag) && x.pieces.some(p => p !== y.tag && p !== y.whole)) n += 3;
  if (x.named.has(y.k) && x.named.size < 3) n += 2;
  if (y.named.has(x.k) && y.named.size >= 3) n += 2;
  if (n && said(x.aboutText, y.seek)) n += 1;
  return n;
}

/* An account as it is looked at here: its name in pieces, the accounts its own words name. */
const seen = a => {
  const name = String(a.name || ''), about = aboutOf(a.about), { whole, tag } = goesBy(name), named = namedIn(about);
  named.delete(low(a.h));
  return { k: low(a.h), h: String(a.h), name, about, own: !!a.own, group: low(a.group), fixed: !!a.fixed, pieces: piecesOf(name), whole, tag, bracket: bracketKey(name), named, nameText: textOf(name), aboutText: textOf(about), seek: seekOf(whole) };
};
/* X is of Y, and Y does not say as much of X. */
const isOf = (x, y) => { const n = says(x, y); return n >= 2 && n > says(y, x); };

/* The accounts a favourite's posts point to, as they are kept (lib/readers.mjs `near`): a few, each with
   its name on X and a little of its own words. */
const NEAR_MOST = 40, NEAR_WORDS = 160;
export function nearOf(v) {
  const out = [], had = new Set();
  for (const x of Array.isArray(v) ? v : []) {
    if (!x || typeof x.h !== 'string' || !/^[A-Za-z0-9_]{1,15}$/.test(x.h) || had.has(low(x.h)) || out.length >= NEAR_MOST) continue;
    had.add(low(x.h));
    out.push({ h: x.h, name: [...String(typeof x.name === 'string' ? x.name : '').replace(/\s+/g, ' ').trim()].slice(0, 80).join(''), about: [...aboutOf(x.about)].slice(0, NEAR_WORDS).join(''), n: Number.isInteger(x.n) && x.n > 0 ? x.n : 1 });
  }
  return out;
}

/* What is kept of them grows as the account is read again, and when its posts are looked at further
   back (the owner, 2026-12-02: the members of a group are to be listed; seen on a real member's posts:
   the latest twenty point to one fellow member, a hundred to three). An account met again keeps the
   larger number and what is known of it; forty at most, the most pointed to first, the newly met before
   the old among equals. */
export function moreNear(kept, fresh) {
  const by = new Map();
  for (const x of [...nearOf(fresh), ...nearOf(kept)]) {
    const had = by.get(low(x.h));
    if (!had) by.set(low(x.h), { ...x });
    else { had.n = Math.max(had.n, x.n); if (!had.name && x.name) had.name = x.name; if (!had.about && x.about) had.about = x.about; }
  }
  return nearOf([...by.values()].map((x, i) => ({ x, i })).sort((a, b) => b.x.n - a.x.n || a.i - b.i).map(({ x }) => x));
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
  const all = (accounts || []).filter(a => a && a.h).map(seen);
  const here = new Set(all.map(a => a.k));
  for (const a of all) if (!here.has(a.group) || a.group === a.k) a.group = '';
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
   is chosen, and the account of the group or unit it belongs to and the accounts of that unit's members
   are shown, each with a button that adds it). Told from what the device has, and from nothing else:

     - the favourite's group and that group's members among the favourites;
     - the accounts its own words name (@name), and the ones its group's words name (a group names its
       members);
     - the accounts its posts point to, and its group's posts: whose posts it reposted or quoted (their
       names and their own words come with the answer), and whom its own posts name;
     - and, in the posts of any other favourite, whoever says it is of the favourite or of its group (a
       group's own account seldom passes on its members' posts: the members pass on one another's);
     - and whoever carries the same name in 【 】 as the favourite or its group (`bracketOf`): a member.

   Each is then told as the group ('group': the favourite says it is of it, by the rules at the head of
   this file), as a member ('member': it says it is of the favourite, or of the favourite's group), or as
   neither ('named' in a profile, 'near' in the posts). Nothing is asked for it, and no account is read
   because it is listed here: one is read when the reader adds it.
   accounts: [{ h, name, about, group, own, near: [{ h, name, about, n }] }]
   → [{ h, name (on X, when it is known), fav (it is a favourite), as, from (the favourite whose profile
   names it) }]: the groups first, then the members, then the rest (the most pointed to first); each
   once, and never the favourite itself. */
export function relatedTo(accounts, h) {
  const list = (accounts || []).filter(a => a && a.h), by = new Map(list.map(a => [low(a.h), a])), me = by.get(low(h));
  if (!me) return [];
  const mine = seen(me);
  const main = me.group && by.get(low(me.group)) !== me ? by.get(low(me.group)) || null : null;
  const group = main || (list.some(a => a !== me && low(a.group) === low(me.h)) ? me : null);
  /* Whoever is spoken of, with what is known of each: a favourite as the device has it, another by what
     the posts' answer said of it (or by its @name alone). */
  const known = new Map();
  const meet = (as, name, about, why, from, n = 0) => {
    const k = low(as);
    if (k === mine.k) return;
    const had = known.get(k);
    if (had) {
      had.n += n;
      if (!had.fav && had.h === k) had.h = as;           // (its @name as X writes it, when that is told)
      if (!had.name && name) had.name = name;
      if (!had.about && about) had.about = about;
      return;
    }
    const fav = by.get(k);
    if (!fav && /^me_/.test(k)) return;                  // (no account of X is named so: such names are the reader's own accounts')
    known.set(k, fav ? { h: fav.h, name: String(fav.shown || fav.name || ''), about: fav.about, fav: true, why, from, n, group: fav.group } : { h: as, name: name || '', about: about || '', fav: false, why, from, n });
  };
  if (main) meet(main.h, '', '', 'group', '');
  if (group) for (const a of list) if (a !== group && low(a.group) === low(group.h)) meet(a.h, '', '', 'member', '');
  for (const src of [me, group]) if (src && !src.own) for (const k of namedIn(aboutOf(src.about))) meet(k, '', '', 'named', src.h);
  for (const src of [me, group]) if (src && !src.own) for (const x of nearOf(src.near)) meet(x.h, x.name, x.about, 'near', '', x.n);
  /* The group the favourite is of: the one the device has for it, or one of those spoken of. */
  const looked = new Map([...known].map(([k, x]) => [k, seen({ h: x.h, name: x.fav ? (by.get(k).name || x.name) : x.name, about: x.about })]));
  const others = [...looked.values()];
  /* (An account that has members of its own is a group's own account, and no member. And when the
     favourite could be of two alike, neither is told as its group: an empty answer is better than a
     wrong one.) */
  const leads = group === me || others.some(y => isOf(y, mine));
  const could = main || leads ? [] : others.filter(y => isOf(mine, y)).map(y => ({ y, n: says(mine, y) })).sort((a, b) => b.n - a.n);
  const groups = main ? [seen(main)] : could.length && (could.length === 1 || could[0].n > could[1].n) ? [could[0].y] : [];
  /* (a member: whoever says it is of the favourite itself, or of the favourite's group; or carries the
     same name in 【 】 as one of them: the owner, 2026-12-02) */
  const lead = [mine, ...groups];
  const alike = y => !!y.bracket && lead.some(g => g.k !== y.k && g.bracket === y.bracket);
  /* In the posts of the other favourites: whoever says it is of the favourite, or of its group. */
  const far = new Map();
  for (const a of list) {
    if (a === me || a === group || a.own) continue;
    for (const x of nearOf(a.near)) {
      const k = low(x.h);
      if (k === mine.k || by.has(k) || known.has(k)) continue;
      const c = far.get(k) || { h: x.h, name: '', about: '', n: 0 };
      c.n += x.n;
      if (!c.name && x.name) c.name = x.name;
      if (!c.about && x.about) c.about = x.about;
      far.set(k, c);
    }
  }
  for (const [k, c] of far) {
    const y = seen(c);
    if (!lead.some(g => isOf(y, g)) && !alike(y)) continue;
    meet(c.h, c.name, c.about, 'near', '', c.n);
    looked.set(k, y);
  }
  const out = [];
  for (const [k, x] of known) {
    const y = looked.get(k);
    const as = x.why === 'group' || groups.some(g => g.k === k) ? 'group'
      : x.why === 'member' || lead.some(g => g.k !== k && isOf(y, g)) || alike(y) ? 'member' : x.why;
    out.push({ h: x.h, name: x.name, fav: x.fav, as, from: x.from, n: x.n });
  }
  const rank = { group: 0, member: 1, named: 2, near: 3 };
  return out.map((x, i) => ({ x, i })).sort((a, b) => rank[a.x.as] - rank[b.x.as] || b.x.n - a.x.n || a.i - b.i).map(({ x }) => ({ h: x.h, name: x.name, fav: x.fav, as: x.as, from: x.from }));
}

/* A word looked for among what the device knows (the owner asked for it, 2026-12-02: where an account
   is added, a word can be typed, not only an account's name, and what is found is listed under it).
   Nothing is asked outside for it: X is not searched from here. Found are the favourites whose names,
   @names, own words or group's name say every word typed; and the accounts a favourite's own words
   name: the ones whose @name says it, or, when none does, the ones named by words that say it; and the
   accounts a favourite's posts point to, by their names on X, their @names and their own words.
   A favourite found by its name (its name on X, the name the reader gave it, its @name) brings who
   goes with it (the owner, the same day: a group's name typed lists the group's members, all of them
   at once, to be added one after another): its group's account and that group's members, as
   `relatedTo` tells them (`as`: 'group' or 'member').
   accounts: [{ h, name, shown, about, group, own, near }] → [{ h, name, fav, from, as }]: the favourites
   first, then the groups and the members, then the rest. */
const WITH_MOST = 10;                            // (a word that so many favourites say is no group's name)
export function findAccounts(accounts, words) {
  /* (words with a name in 【 】: that name alone is looked for, the owner, 2026-12-02: 「【】付きの検索
     では、【記載のグループ名】で検索し」) */
  const terms = flat(bracketOf(words) || words).replace(SIGNS, ' ').split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const list = (accounts || []).filter(a => a && a.h), by = new Map(list.map(a => [low(a.h), a]));
  const said = text => terms.every(x => text.includes(x));
  const nameOf = a => (a ? [a.shown, a.name].filter(Boolean).join(' ') : '');
  const favs = [], rest = [], had = new Set(list.map(a => low(a.h))), called = [];
  for (const a of list) {
    if (!said(flat([nameOf(a), a.own ? '' : a.h, a.own ? '' : aboutOf(a.about), nameOf(by.get(low(a.group)))].join(' ')))) continue;
    const byName = said(flat([nameOf(a), a.own ? '' : a.h].join(' ')));
    favs.push({ h: a.h, name: '', fav: true, from: '', as: '', ...(byName ? { called: true } : {}) });
    if (byName) called.push(a);
  }
  /* Who goes with the favourites the word is a name of: its group, and that group's members. */
  const role = new Map();
  if (called.length <= WITH_MOST) for (const f of called) for (const x of relatedTo(list, f.h)) if (!x.fav && (x.as === 'group' || x.as === 'member') && !role.has(low(x.h))) role.set(low(x.h), x);
  for (const a of list) {
    if (a.own) continue;
    const about = aboutOf(a.about), named = [...namedIn(about)].filter(k => !had.has(k));
    const byName = named.filter(k => said(k));
    for (const k of byName.length ? byName : said(flat(about)) ? named : []) { had.add(k); rest.push({ h: k, name: '', fav: false, from: a.h, as: '' }); }
  }
  for (const a of list) {
    if (a.own) continue;
    for (const x of nearOf(a.near)) {
      const k = low(x.h);
      if (had.has(k) || !said(flat([x.name, x.h, x.about].join(' ')))) continue;
      had.add(k); rest.push({ h: x.h, name: x.name, fav: false, from: '', as: '' });
    }
  }
  for (const [k, x] of role) if (!had.has(k)) { had.add(k); rest.push({ h: x.h, name: x.name, fav: false, from: '', as: x.as }); }
  /* (what is known of an account by its @name alone has its name when the posts' answer gave one) */
  const names = new Map();
  for (const a of list) for (const x of nearOf(a.near)) if (x.name && !names.has(low(x.h))) names.set(low(x.h), x);
  const told = rest.map(x => ({ ...(x.name || !names.has(low(x.h)) ? x : { ...x, h: names.get(low(x.h)).h, name: names.get(low(x.h)).name }), as: role.has(low(x.h)) ? role.get(low(x.h)).as : '' }));
  const rank = { group: 0, member: 1, '': 2 };
  return [...favs, ...told.map((x, i) => ({ x, i })).sort((a, b) => rank[a.x.as] - rank[b.x.as] || a.i - b.i).map(({ x }) => x)];
}
