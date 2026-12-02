/* readers.mjs: an account's latest posts, read through FxTwitter and vxTwitter.

   The owner's decision (2026-11-29): for an account that was named, these free readers answer what X
   itself shows, so the page reads through them. No key, no login, no charge; nothing is posted.

     FxTwitter   api.fxtwitter.com/2/profile/{name}/statuses   the account's latest posts, about twenty at a
                                                               time (&cursor=… gives the twenty before them)
                 api.fxtwitter.com/{name}                      the account itself (is it there, is it locked)
     vxTwitter   api.vxtwitter.com/{name}?with_tweets=true     the latest posts, when FxTwitter does not answer

   Both let a page ask them directly (Access-Control-Allow-Origin: *), so the visitor's own browser asks;
   the same code runs in Node for the tests. Only accounts somebody named are asked for: nothing is
   searched, and no other host is asked.

   The pictures attached to a post are told by their addresses on X's own picture host (pbs.twimg.com);
   nothing is fetched from there here: the page reads the words in them itself. So is the account's own
   picture on X (the owner asked for it, 2026-12-02: a favourite's round picture is, at first, the
   account's own): its address comes with the posts, and the page fetches it, once, itself.

   An account's own words about itself (its profile on X) come with the posts too (`about`; the owner
   asked for it, 2026-12-02: a group and its members are told from them, lib/groups.mjs). Nothing more
   is asked for them.

   So do the accounts an account's posts point to (`near`; the owner asked for it the same day: a
   favourite's group and that group's members are shown to be added): the accounts whose posts it
   reposted or quoted, with their names and their own words as the answer gives them, and the accounts
   its own posts name (@name). They are told from the same answer; none of them is asked about.

   Reposts and replies to other people are left out. A reader that says "too many" rests ten minutes
   while the other goes on. What no reader answers is said to be unread, never made up. */

const FX = 'https://api.fxtwitter.com';
const VX = 'https://api.vxtwitter.com';
const REST_MS = 10 * 60e3;
const rest = { fx: 0, vx: 0 };
/* why: 'notfound' (no such account), 'busy' (too many requests), 'refused', 'offline' */
export class ReadFailed extends Error {
  constructor(why, status = 0) { super(why); this.why = why; this.status = status; }
}
export const resting = (now = Date.now()) => now < rest.fx && now < rest.vx;
export const wake = () => { rest.fx = 0; rest.vx = 0; };

const same = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();
const name15 = h => encodeURIComponent(String(h).replace(/[^A-Za-z0-9_]/g, '').slice(0, 15));

async function get(url, fetcher) {
  let res;
  try { res = await fetcher(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20000) }); }
  catch (e) { throw new ReadFailed('offline'); }
  if (res.status === 429) throw new ReadFailed('busy', 429);
  let d = null;
  try { d = await res.json(); } catch (e) { /* an error page, not an answer */ }
  if (res.status === 404 || (d && d.code === 404)) throw new ReadFailed('notfound', 404);
  if (!res.ok || !d || (d.code && d.code !== 200)) throw new ReadFailed('refused', res.status);
  return d;
}

/* The links written in a text, for a reader that does not list them. */
/* Half a second's breath between two pages (none when a test answers). */
const opt400 = fetcher => (fetcher.noWait ? 0 : 400);
const linksIn = text => (String(text || '').match(/https:\/\/[^\s<>"']+/g) || []).map(u => ({ short: u, full: u, shown: u.replace(/^https:\/\/(?:www\.)?/, '') }));
/* A picture of a post: only an address on X's picture host counts; `size` is small (680px), medium
   (1200px) or large. Anything else gives ''. */
const PICTURE = /^https:\/\/pbs\.twimg\.com\/media\/([A-Za-z0-9_-]{6,40})(?:\.(jpg|jpeg|png|webp))?(?:[?:]|$)/i;
export function picture(url, size = 'small') {
  const m = PICTURE.exec(String(url || ''));
  if (!m) return '';
  const ext = (m[2] || (/[?&]format=(jpg|jpeg|png|webp)/i.exec(url) || [])[1] || 'jpg').toLowerCase().replace('jpeg', 'jpg');
  return `https://pbs.twimg.com/media/${m[1]}?format=${ext}&name=${['small', 'medium', 'large'].includes(size) ? size : 'small'}`;
}
/* An account's own picture on X. Only an address on X's picture host, of the kind such pictures have,
   counts, and it is asked for in one size (200 dots wide); anything else gives ''. (An account that
   has set no picture has X's common one, on another host: that is none here, and the round picture is
   drawn from the name.) */
const PORTRAIT = /^https:\/\/pbs\.twimg\.com\/profile_images\/(\d{1,25})\/([A-Za-z0-9_-]{1,80}?)(?:_(?:normal|bigger|mini|200x200|400x400|reasonably_small|x96))?\.(jpg|jpeg|png|webp|gif)$/i;
export function portrait(url) {
  const m = PORTRAIT.exec(String(url || ''));
  return m ? `https://pbs.twimg.com/profile_images/${m[1]}/${m[2]}_200x200.${m[3].toLowerCase()}` : '';
}
/* The pictures of a post, four at most: [{ url (small), alt }]. */
const pictures = list => (Array.isArray(list) ? list : []).map(p => ({ url: picture(p && p.url), alt: String((p && (p.altText || p.alt_text)) || '') })).filter(p => p.url).slice(0, 4);
/* `re`: the account's own earlier post that this one quotes or answers (a notice that something of an
   event changed is written so: lib/merge.mjs amended). */
const shape = (id, h, name, ms, text, sensitive, urls, pics, re) => ({
  id: String(id), h: String(h), name: String(name || ''),
  at: Number.isFinite(ms) && ms > 0 ? new Date(ms).toISOString() : '',
  text: String(text || ''), urls: urls || linksIn(text), sensitive: !!sensitive, pics: pictures(pics),
  ...(re && /^\d{1,25}$/.test(String(re)) ? { re: String(re) } : {}),
});
const facetsOf = st => (st.raw_text && Array.isArray(st.raw_text.facets)
  ? st.raw_text.facets.filter(f => f && f.type === 'url' && f.replacement).map(f => ({ short: f.original || f.replacement, full: f.replacement, shown: f.display || '' }))
  : null);
const whenOf = st => (st.created_timestamp ? st.created_timestamp * 1000 : Date.parse(st.created_at || ''));

const sleep = ms => new Promise(r => setTimeout(r, ms));
const NEAR_MOST = 20;
const TIMELINE = {
  /* `pages`: how many times to ask (each answer is about twenty posts, the next one older). An older
     page that does not come is done without. */
  async fx(h, fetcher, pages = 1) {
    const out = [], seen = new Set();
    let cursor = '', face = '', about = null;
    /* The accounts the posts point to: how often, and what the answer says of them. */
    const near = new Map();
    const point = (who, name, words) => {
      const k = String(who || '').toLowerCase();
      if (!/^[a-z0-9_]{1,15}$/.test(k) || same(k, h)) return;
      const had = near.get(k) || { h: String(who), name: '', about: '', n: 0 };
      had.n++;
      if (typeof name === 'string' && name) had.name = name;
      if (typeof words === 'string' && words) had.about = words;
      near.set(k, had);
    };
    for (let page = 0; page < pages; page++) {
      let d;
      try { d = await get(`${FX}/2/profile/${name15(h)}/statuses?count=40` + (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''), fetcher); }
      catch (e) { if (page === 0) throw e; break; }
      const list = Array.isArray(d.results) ? d.results : [];
      for (const st of list) {
        if (!st || !st.id || !st.author || seen.has(String(st.id))) continue;
        /* (a repost is no post of the account's own: it only tells whose post the account passed on) */
        if (st.reposted_by) { seen.add(String(st.id)); point(st.author.screen_name, st.author.name, st.author.description); continue; }
        const to = st.replying_to && (st.replying_to.screen_name || st.replying_to);
        if (to && !same(to, st.author.screen_name)) continue;
        seen.add(String(st.id));
        for (const m of String(st.text || '').matchAll(/(?:^|[^A-Za-z0-9_@])@([A-Za-z0-9_]{1,15})(?![A-Za-z0-9_])/g)) point(m[1]);
        /* (a post it quoted: the members of a group quote one another, and their group) */
        if (st.quote && st.quote.author) point(st.quote.author.screen_name, st.quote.author.name, st.quote.author.description);
        if (!face) face = portrait(st.author.avatar_url);
        if (about == null && typeof st.author.description === 'string') about = st.author.description;
        /* Its own earlier post that it quotes, or answers: which event a notice is about. The post
           quoted comes whole with the answer, and is the account's own: it is read as one of its posts
           (it may have moved down the account's page, out of what was asked for). */
        const q = st.quote && st.quote.id && st.quote.author && same(st.quote.author.screen_name, st.author.screen_name) ? st.quote : null;
        const re = q ? q.id : to ? (st.replying_to && (st.replying_to.post || st.replying_to.status)) || st.replying_to_status || '' : '';
        out.push(shape(st.id, st.author.screen_name, st.author.name, whenOf(st), st.text, st.possibly_sensitive, facetsOf(st), st.media && st.media.photos, re));
        if (q && !seen.has(String(q.id)) && !q.reposted_by) {
          seen.add(String(q.id));
          out.push(shape(q.id, st.author.screen_name, st.author.name, whenOf(q), q.text, q.possibly_sensitive, facetsOf(q), q.media && q.media.photos));
        }
      }
      cursor = (d.cursor && d.cursor.bottom) || '';
      if (!cursor || !list.length) break;
      if (page + 1 < pages) await sleep(opt400(fetcher));
    }
    return { posts: out, face, about, near: [...near.values()].sort((a, b) => b.n - a.n).slice(0, NEAR_MOST) };
  },
  async vx(h, fetcher) {
    const d = await get(`${VX}/${name15(h)}?with_tweets=true`, fetcher);
    const list = d.latest_tweets || d.tweets;
    if (!Array.isArray(list)) throw new ReadFailed('refused');
    const own = list
      .filter(t => t && (t.tweetID || t.id) && !t.retweet && !/^RT @/.test(String(t.text || '')))
      .filter(t => !t.replyingTo || same(t.replyingTo, t.user_screen_name || d.screen_name || h));
    return {
      posts: own.map(t => shape(t.tweetID || t.id, t.user_screen_name || d.screen_name || h, t.user_name || d.name,
        t.date_epoch ? t.date_epoch * 1000 : Date.parse(t.date || ''), t.text, t.possibly_sensitive, null,
        (Array.isArray(t.media_extended) ? t.media_extended : []).filter(m => m && m.type === 'image'))),
      face: portrait((own[0] || {}).user_profile_image_url || d.profile_image_url),
      about: typeof d.description === 'string' ? d.description : null,
      near: null,
    };
  },
};

/* The account itself: { h, name, locked, face, about }. Throws ReadFailed('notfound') when there is none. */
export async function readProfile(handle, opt = {}) {
  const fetcher = opt.fetch || globalThis.fetch.bind(globalThis);
  const d = await get(`${FX}/${name15(handle)}`, fetcher);
  const u = d.user;
  if (!u || !u.screen_name) throw new ReadFailed('notfound', 404);
  return { h: String(u.screen_name), name: String(u.name || ''), locked: !!u.protected, face: portrait(u.avatar_url), about: typeof u.description === 'string' ? u.description : null };
}

/* An account's latest posts: { h, name, posts, via, locked, unread, face, about, near }.
     near     the accounts its posts point to: [{ h, name, about, n }], the most pointed to first, or null
              when the reader did not tell them
     face     the address of the account's own picture on X (portrait()), or ''
     about    the account's own words about itself (its profile), or null when the reader did not tell them
     opt.pages  how far back to read through FxTwitter (1 = about twenty posts; more for a first read)
     posts    [{ id, h, name, at, text, urls, sensitive }], newest first
     unread   true when the account is there but no reader gave its posts this time
   Throws ReadFailed: 'notfound' when there is no such account, 'busy' when both readers rest,
   'offline' when the network does not answer. */
export async function readAccount(handle, opt = {}) {
  const fetcher = opt.fetch || globalThis.fetch.bind(globalThis);
  const now = Date.now();
  let asked = 0, offline = 0;
  for (const via of ['fx', 'vx']) {
    if (now < rest[via]) continue;
    asked++;
    try {
      const { posts, face, about, near } = await TIMELINE[via](handle, fetcher, Math.max(1, Math.min(5, opt.pages || 1)));
      if (!posts.length) continue; /* nothing to tell the account by: the next reader, then the profile */
      return { h: posts[0].h, name: posts[0].name, posts, via, locked: false, unread: false, face, about, near: near || null };
    } catch (e) {
      if (!(e instanceof ReadFailed)) throw e;
      if (e.why === 'busy') rest[via] = Date.now() + REST_MS;
      if (e.why === 'offline') offline++;
    }
  }
  if (!asked) throw new ReadFailed('busy');
  if (offline === asked) throw new ReadFailed('offline');
  /* No posts from anybody. Is the account there? (FxTwitter says 404 for the posts of some accounts
     that exist, so only the account's own page settles it.) */
  const p = await readProfile(handle, { fetch: fetcher });
  return { h: p.h, name: p.name, posts: [], via: 'fx', locked: p.locked, unread: !p.locked, face: p.face, about: p.about, near: null };
}
