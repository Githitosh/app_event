/* The readers, asked through a stand-in for fetch whose answers have the shape FxTwitter and vxTwitter
   really give (looked at on 2026-11-29). The accounts and posts are written for the test. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readAccount, ReadFailed, wake, resting, portrait } from '../src/lib/readers.mjs';
import { announcements, mergeAll, linksOf, addEvent, carryOver, onDay, showDay, editKey, applyEdit, memoOf, trimPast, ownName, groupsOf, PAST_DAYS, KEEP_MOST } from '../src/lib/merge.mjs';
import { wholeText, MEMO_MOST } from '../src/lib/extract.mjs';

const json = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => body });
const author = { screen_name: 'Sample_Idol', name: 'さんぷる', protected: false };
const fxPost = (id, text, more = {}) => ({ type: 'status', id, url: `https://x.com/Sample_Idol/status/${id}`, text, author, created_at: 'Sat Nov 28 10:00:00 +0000 2026', created_timestamp: 1795860000, possibly_sensitive: false, replying_to: null, reposted_by: null,
  raw_text: { text, facets: [] }, ...more });
/* A fetch that answers from a table of address → answer, and notes what was asked. */
function standIn(table, asked = []) {
  return async url => {
    asked.push(url);
    const hit = Object.keys(table).find(k => url.startsWith(k));
    if (!hit) return json(404, { code: 404, message: 'User not found' });
    const a = table[hit];
    if (a instanceof Error) throw a;
    return a;
  };
}

test('FxTwitter: the account\'s own posts, without reposts and replies to others', async () => {
  wake();
  const asked = [];
  const fetch = standIn({ 'https://api.fxtwitter.com/2/profile/sample_idol/statuses': json(200, { code: 200, results: [
    fxPost('9003', '【出演情報】\n12/5(土)\n『サンプルフェス』\n📍新宿BLAZE\nOPEN 10:30 / START 11:00\n出番 14:25〜\n🎫 https://t.livepocket.jp/e/sample', { raw_text: { text: '… https://t.co/aaa', facets: [{ type: 'url', original: 'https://t.co/aaa', replacement: 'https://t.livepocket.jp/e/sample', display: 't.livepocket.jp/e/sample' }, { type: 'hashtag', original: 'x' }] } }),
    fxPost('9002', 'よそのグループの告知', { author: { screen_name: 'other', name: 'よそ' }, reposted_by: { screen_name: 'Sample_Idol' } }),
    fxPost('9001', '@fan ありがとう！', { replying_to: { screen_name: 'fan', post: '1' } }),
    fxPost('9000', '続きです（自分への返信）', { replying_to: { screen_name: 'sample_idol', post: '2' } }),
  ], cursor: { top: null, bottom: null } }) }, asked);
  const a = await readAccount('sample_idol', { fetch });
  assert.deepEqual([a.h, a.name, a.via, a.unread, a.locked], ['Sample_Idol', 'さんぷる', 'fx', false, false]);
  assert.deepEqual(a.posts.map(p => p.id), ['9003', '9000']);
  assert.equal(a.posts[0].at, '2026-11-28T10:00:00.000Z');
  assert.deepEqual(a.posts[0].urls, [{ short: 'https://t.co/aaa', full: 'https://t.livepocket.jp/e/sample', shown: 't.livepocket.jp/e/sample' }]);
  assert.deepEqual(asked, ['https://api.fxtwitter.com/2/profile/sample_idol/statuses?count=40']);
});

test('a first read goes further back: the page before, by FxTwitter\'s cursor', async () => {
  wake();
  const asked = [];
  const pages = { '': [['9005', 'いちばん新しい'], ['9004', 'そのまえ']], C1: [['9004', 'そのまえ'], ['9003', 'もっとまえ']], C2: null };
  const fetch = async url => {
    asked.push(url);
    const cursor = new URL(url).searchParams.get('cursor') || '';
    if (!pages[cursor]) return json(404, { code: 404, results: [], cursor: { top: null, bottom: null } });
    return json(200, { code: 200, results: pages[cursor].map(([id, t]) => fxPost(id, t)), cursor: { top: null, bottom: cursor === '' ? 'C1' : 'C2' } });
  };
  fetch.noWait = true;
  assert.deepEqual((await readAccount('sample_idol', { fetch })).posts.map(p => p.id), ['9005', '9004']);
  assert.equal(asked.length, 1);
  asked.length = 0;
  /* three pages asked for: the second comes, the third does not, and what came is kept */
  assert.deepEqual((await readAccount('sample_idol', { fetch, pages: 3 })).posts.map(p => p.id), ['9005', '9004', '9003']);
  assert.deepEqual(asked.map(u => new URL(u).searchParams.get('cursor')), [null, 'C1', 'C2']);
});

test('an announcement that has moved down the account\'s page stays until its day is over', () => {
  const now = Date.parse('2026-11-29T03:00:00Z');
  const p = (id, at, text) => ({ id, h: 'x', name: '', at, text, urls: [], sensitive: false });
  const first = [p('10', '2026-11-20T10:00:00.000Z', '12/20(日) ワンマンライブ\n会場: 渋谷Milkyway\nOPEN 18:00'), p('11', '2026-11-21T10:00:00.000Z', '11/29(日) 対バン\n会場: 池袋EDGE\nOPEN 18:00'), p('12', '2026-11-22T10:00:00.000Z', '12/6(日) 新宿LOFT\nOPEN 18:00')];
  const old = announcements(first, 'a', now);
  assert.equal(old.length, 3);
  /* a week later only newer posts are read; post 12 is still among them and now says something else */
  const later = Date.parse('2026-12-01T03:00:00Z');
  const posts = [p('12', '2026-11-22T10:00:00.000Z', '12/6(日)は中止になりました'), p('13', '2026-11-30T10:00:00.000Z', '12/13(日) 生誕祭\n会場: 渋谷 CLUB QUATTRO\nOPEN 17:30')];
  const list = carryOver(old, announcements(posts, 'a', later), posts, later);
  assert.deepEqual(list.map(x => x.found.date), ['2026-12-20', '2026-12-13']);
  assert.deepEqual(mergeAll([list], '2026-12-01').map(e => e.title), ['生誕祭', 'ワンマンライブ']);
});

test('the days gone by are kept for the calendar: a year of them, read again or moved down the page; what is to come is as before', () => {
  const p = (id, at, text) => ({ id, h: 'x', name: '', at, text, urls: [], sensitive: false });
  const first = [p('10', '2026-11-20T10:00:00.000Z', '12/20(日) ワンマンライブ\n会場: 渋谷Milkyway\nOPEN 18:00'), p('11', '2026-11-21T10:00:00.000Z', '11/29(日) 対バン\n会場: 池袋EDGE\nOPEN 18:00'), p('12', '2026-11-22T10:00:00.000Z', '12/6(日) 定期公演\n会場: 新宿ReNY\nOPEN 18:00')];
  const old = announcements(first, 'a', Date.parse('2026-11-29T03:00:00Z'), PAST_DAYS);
  /* Ten days on: post 11 has moved down the page, post 12 is read again; both their days are over. */
  const later = Date.parse('2026-12-09T03:00:00Z');
  const posts = [p('12', '2026-11-22T10:00:00.000Z', '12/6(日) 定期公演\n会場: 新宿ReNY\nOPEN 18:00'), p('13', '2026-11-30T10:00:00.000Z', '12/13(日) 生誕祭\n会場: 渋谷 CLUB QUATTRO\nOPEN 17:30')];
  /* By themselves the two keep a day, as they did; handed the year, they keep what is over. */
  assert.deepEqual(carryOver(old, announcements(posts, 'a', later), posts, later).map(x => x.found.date), ['2026-12-20', '2026-12-13']);
  const list = carryOver(old, announcements(posts, 'a', later, PAST_DAYS), posts, later, PAST_DAYS);
  assert.deepEqual(list.map(x => x.found.date).sort(), ['2026-11-29', '2026-12-06', '2026-12-13', '2026-12-20']);
  /* The lists of what is to come do not have them; the calendar asks from a year back, and has them. */
  assert.deepEqual(mergeAll([list], '2026-12-09').map(e => e.title), ['生誕祭', 'ワンマンライブ']);
  assert.deepEqual(mergeAll([list], '2025-12-09').map(e => [e.date, e.title]), [['2026-11-29', '対バン'], ['2026-12-06', '定期公演'], ['2026-12-13', '生誕祭'], ['2026-12-20', 'ワンマンライブ']]);
  /* What was over more than a year ago is let go. */
  const year = later + (PAST_DAYS + 30) * 86400e3;
  assert.deepEqual(carryOver(list, [], [], year, PAST_DAYS).map(x => x.found.date), []);
  assert.equal(PAST_DAYS, 365);
});

test('an account is not kept without end: when there are too many announcements, the ones longest over go first', () => {
  const it = (date, until = '') => ({ found: { date, until, title: 't' + date }, src: { h: 'a', post: 'https://x.com/a/status/' + date.replace(/-/g, '') } });
  const list = [it('2026-11-01'), it('2026-12-20'), it('2026-10-01'), it('2026-11-20', '2026-12-10'), it('2026-11-15'), it('2027-01-05')];
  assert.deepEqual(trimPast(list, '2026-12-01', 10), list);
  assert.deepEqual(trimPast(list, '2026-12-01', 6).map(x => x.found.date), list.map(x => x.found.date));
  /* The order is kept; the two longest over go; a run that is still on is not over. */
  assert.deepEqual(trimPast(list, '2026-12-01', 4).map(x => x.found.date), ['2026-12-20', '2026-11-20', '2026-11-15', '2027-01-05']);
  /* What is to come is never let go for room. */
  assert.deepEqual(trimPast(list, '2026-12-01', 1).map(x => x.found.date), ['2026-12-20', '2026-11-20', '2027-01-05']);
  assert.deepEqual([trimPast(null, '2026-12-01'), trimPast([null, {}, it('2026-12-02')], '2026-12-01').length, KEEP_MOST], [[], 1, 400]);
});

test("the members of a group announce the group's event each from their own account: one event, with all of them in it", () => {
  const now = Date.parse('2026-11-29T03:00:00Z');
  const p = (id, text) => ({ id, h: 'x', name: '', at: '2026-11-28T10:00:00.000Z', text, urls: [], sensitive: false });
  const told = l => l.map(e => [e.title, e.start || e.open, e.venue, e.acts.map(a => a.h).join(' ')]);
  /* One names the place; the others do not. The same day, the same name of its own, about the same time. */
  const a = announcements([p('1', '12/5(土)『サンプルフェス 冬の陣』\n📍新宿BLAZE\nOPEN 17:30 / START 18:00')], 'member_a', now);
  const b = announcements([p('2', '12/5(土)『サンプルフェス 冬の陣』に出演します！\nSTART 18:00')], 'member_b', now);
  const c = announcements([p('3', '12月5日(土)\n『サンプルフェス 冬の陣』\nOPEN 17:30')], 'member_c', now);
  assert.deepEqual(told(mergeAll([a, b, c], '2026-11-29')), [['サンプルフェス 冬の陣', '18:00', '新宿BLAZE', 'member_a member_b member_c']]);
  assert.deepEqual(told(mergeAll([b, c, a], '2026-11-29')), [['サンプルフェス 冬の陣', '18:00', '新宿BLAZE', 'member_b member_c member_a']]);   // whoever comes first
  /* Two different places are two events, whatever they are called. */
  const d = announcements([p('4', '12/5(土)『サンプルフェス 冬の陣』\n会場：渋谷WWW\nSTART 18:00')], 'other_d', now);
  assert.deepEqual(told(mergeAll([a, d], '2026-11-29')).map(x => x[3]), ['member_a', 'other_d']);
  /* Far apart in the day (an afternoon show and an evening show) are two. */
  const noon = announcements([p('5', '12/5(土)『サンプルフェス 冬の陣』1部\nSTART 13:00')], 'member_a', now), night = announcements([p('6', '12/5(土)『サンプルフェス 冬の陣』2部\nSTART 18:00')], 'member_b', now);
  assert.equal(mergeAll([noon, night], '2026-11-29').length, 2);
  /* A name any event may have is no reason: two accounts' "ワンマンライブ" on one day stay two when one names no place. */
  const x = announcements([p('7', '12/5(土) ワンマンライブ\n会場：渋谷WWW\nSTART 19:00')], 'solo_x', now), y = announcements([p('8', '12/5(土) ワンマンライブ\n開演 19:00')], 'solo_y', now);
  assert.equal(mergeAll([x, y], '2026-11-29').length, 2);
  assert.deepEqual(['サンプルフェス 冬の陣', 'ほしぐみ定期公演 vol.8', 'かおの話', 'ワンマンライブ', '定期公演 vol.8', '生誕祭', 'LIVE', ''].map(n => !!ownName(n, false)), [true, true, true, false, false, false, false, false]);
  assert.equal(ownName('サンプルフェス 冬の陣', true), '');                                      // a name the app gave is none
});

test('events are made one by hand, and parted again: the announcement joins the event it was made one with', () => {
  const now = Date.parse('2026-11-29T03:00:00Z');
  const p = (id, text) => ({ id, h: 'x', name: '', at: '2026-11-28T10:00:00.000Z', text, urls: [], sensitive: false });
  const told = l => l.map(e => [e.title, e.venue, e.acts.map(a => a.h).join(' '), !!e.edited]);
  const idol = announcements([p('11', '12/23(水) ワンマンライブ「ほしぞらの夜」\n会場：渋谷WWW\n開場 18:30 / 開演 19:00')], 'idol', now);
  const actor = announcements([p('12', '12月23日(水) クリスマス朗読会\n開演 19:00')], 'actor', now);
  const third = announcements([p('13', '12月23日(水) おたのしみ会\n開演 19:30')], 'third', now);
  const [k1, k2, k3] = [idol, actor, third].map(l => editKey(l[0].found, l[0].src));
  assert.equal(mergeAll([idol, actor, third], '2026-11-29').length, 3);                         // nothing says they are one
  /* Made one with the first: its name and place stay, the others' accounts are in it, each with its own words. */
  const one = mergeAll([actor, third, idol], '2026-11-29', { [k2]: { join: k1, at: 1 }, [k3]: { join: k2, at: 1 } });   // (one of them by way of the other)
  assert.deepEqual(told(one), [['ほしぞらの夜', '渋谷WWW', 'idol actor third', false]]);
  assert.deepEqual(one[0].acts.map(a => a.keys), [[k1], [k2], [k3]]);
  assert.match(memoOf(one[0]), /ほしぞらの夜[\s\S]*クリスマス朗読会[\s\S]*おたのしみ会/);
  /* What was corrected in a joined announcement before is not laid over the event; the event's own correction is. */
  assert.deepEqual(told(mergeAll([idol, actor], '2026-11-29', { [k2]: { join: k1, title: 'べつの題名', venue: 'よそ', at: 1 } })), [['ほしぞらの夜', '渋谷WWW', 'idol actor', false]]);
  assert.deepEqual(told(mergeAll([idol, actor], '2026-11-29', { [k1]: { title: '直した題名', at: 1 }, [k2]: { join: k1, at: 1 } })), [['直した題名', '渋谷WWW', 'idol actor', true]]);
  /* The event it was made one with is not there (put away, or its favourite out of sight): an event of its own again, as it was read. */
  assert.deepEqual(told(mergeAll([idol, actor], '2026-11-29', { [k1]: { hidden: true, at: 1 }, [k2]: { join: k1, at: 1 } })), [['クリスマス朗読会', '', 'actor', false]]);
  assert.deepEqual(told(mergeAll([actor], '2026-11-29', { [k2]: { join: k1, at: 1 } })), [['クリスマス朗読会', '', 'actor', false]]);
  /* A mark that names no announcement, or its own, is no mark. */
  for (const join of [k2, 'nonsense', 7, '']) assert.equal(mergeAll([idol, actor], '2026-11-29', { [k2]: { join, at: 1 } }).length, 2);
  assert.deepEqual([applyEdit(actor[0], { [k2]: { join: k1, at: 1 } }).found.join, applyEdit(actor[0], { [k2]: { join: k2, at: 1 } }).found.join, applyEdit(actor[0], {}).found.join], [k1, undefined, undefined]);
});

test("a group among the favourites: what a member announces for the day of the group's event is that event; what it does alone stands by itself", () => {
  const now = Date.parse('2026-11-29T03:00:00Z');
  const p = (id, text) => ({ id, h: 'x', name: '', at: '2026-11-28T10:00:00.000Z', text, urls: [], sensitive: false });
  const told = l => l.map(e => [e.date.slice(5), e.title, e.venue, e.acts.map(a => a.h + (a.member ? '*' : '')).join(' ')]);
  const group = announcements([p('1', '12/5(土)『サンプルフェス 冬の陣』\n📍新宿BLAZE\nOPEN 17:30 / START 18:00'), p('2', '12/20(日) 定期公演 vol.8\n会場：渋谷WWW\n開演 19:00')], 'group_a', now);
  const a = announcements([p('11', '12/5(土) ライブ出演します！\n18:00〜'), p('12', '12/5(土) ソロ配信イベント\n会場：自宅スタジオ\n開演 22:00'), p('13', '12/12(土) 個人撮影会\n会場：デモスタジオ\n開演 13:00')], 'member_a', now);
  const b = announcements([p('21', '12月5日(土) 冬のイベントに出ます')], 'member_b', now);
  const other = announcements([p('31', '12/5(土) べつの催し\n開演 18:00')], 'someone', now);
  const favourites = [{ h: 'member_a', group: 'group_a' }, { h: 'Group_A' }, { h: 'member_b', group: 'GROUP_A' }, { h: 'member_c', group: 'group_a' }, { h: 'someone' }];
  const groups = groupsOf(favourites);
  assert.deepEqual([...groups.keys()].sort(), ['group_a', 'member_a', 'member_b', 'member_c']);
  assert.deepEqual([groups.get('member_b').main, groups.get('group_a').members], ['Group_A', ['member_a', 'member_b', 'member_c']]);
  /* The group's own account speaks first, whatever the order of the favourites: its event is the one the
     members' announcements join (another wording, no place: the same day at about the same time), and all
     its members are in it, also the one who announced nothing. Another time or place is the member's own. */
  assert.deepEqual(told(mergeAll([a, group, b, other], '2026-11-29', {}, groups)), [
    ['12-05', 'サンプルフェス 冬の陣', '新宿BLAZE', 'group_a member_a member_b member_c*'],
    ['12-05', 'べつの催し', '', 'someone'],
    ['12-05', 'ソロ配信イベント', '自宅スタジオ', 'member_a'],
    ['12-12', '個人撮影会', 'デモスタジオ', 'member_a'],
    ['12-20', '定期公演 vol.8', '渋谷WWW', 'group_a member_a* member_b* member_c*'],
  ]);
  /* The members shown without having announced it have no words in the memo, and no announcement to correct. */
  const fest = mergeAll([a, group, b, other], '2026-11-29', {}, groups)[0], show = mergeAll([a, group, b, other], '2026-11-29', {}, groups)[4];
  assert.match(memoOf(fest), /サンプルフェス[\s\S]*ライブ出演します[\s\S]*冬のイベントに出ます/);
  assert.deepEqual([memoOf(show), show.acts.map(x => x.keys.length)], ['12/20(日) 定期公演 vol.8\n会場：渋谷WWW\n開演 19:00', [1, 0, 0, 0]]);
  /* Without the group nothing says that they are one. */
  assert.deepEqual(told(mergeAll([a, group, b, other], '2026-11-29')).filter(x => x[0] === '12-05').map(x => x[3]).sort(), ['group_a', 'member_a', 'member_b', 'someone']);
  /* Where the rules take for the group's what a member does alone, the reader parts it by hand: it stands by
     itself and stays so; made one by hand again, it is one. */
  const kb = editKey(b[0].found, b[0].src), kg = editKey(group[0].found, group[0].src);
  assert.deepEqual(told(mergeAll([a, group, b, other], '2026-11-29', { [kb]: { apart: true, at: 1 } }, groups)).filter(x => /member_b(?!\*)/.test(x[3])), [['12-05', '冬のイベントに出ます', '', 'member_b']]);
  assert.deepEqual(told(mergeAll([a, group, b, other], '2026-11-29', { [kb]: { apart: true, join: kg, at: 1 } }, groups))[0][3], 'group_a member_a member_b member_c*');
  assert.deepEqual([applyEdit(b[0], { [kb]: { apart: true, at: 1 } }).found.apart, applyEdit(b[0], { [kb]: { apart: 'yes', at: 1 } }).found.apart], [true, undefined]);
  /* A group is no group while its own account is out of sight, or is a member itself; an account out of sight is in none. */
  assert.equal(groupsOf(favourites.map(x => (x.h === 'Group_A' ? { ...x, hidden: true } : x))).size, 0);
  assert.equal(groupsOf(favourites.map(x => (x.h === 'Group_A' ? { ...x, group: 'someone' } : x))).has('member_a'), false);
  assert.deepEqual(groupsOf(favourites.map(x => (x.h === 'member_b' ? { ...x, hidden: true } : x))).get('group_a').members, ['member_a', 'member_c']);
  assert.deepEqual([groupsOf([{ h: 'self', group: 'self' }]).size, groupsOf(null).size, groupsOf([{ h: 'a', group: 'nobody' }]).size], [0, 0, 0]);
});

test("a group of the reader's own making: its members' announcements for the same day are one event among themselves", () => {
  const now = Date.parse('2026-11-29T03:00:00Z');
  const p = (id, text) => ({ id, h: 'x', name: '', at: '2026-11-28T10:00:00.000Z', text, urls: [], sensitive: false });
  const told = l => l.map(e => [e.date.slice(5), e.title, e.venue, e.acts.map(a => a.h + (a.member ? '*' : '')).join(' ')]);
  const a = announcements([p('11', '12/5(土)『サンプルフェス 冬の陣』\n📍新宿BLAZE\nOPEN 17:30 / START 18:00'), p('12', '12/12(土) 個人撮影会\n会場：デモスタジオ\n開演 13:00')], 'member_a', now);
  const b = announcements([p('21', '12月5日(土) 冬のイベントに出ます'), p('22', '12/5(土) 深夜の配信\n会場：自宅スタジオ\n開演 23:30')], 'member_b', now);
  const other = announcements([p('31', '12/5(土) べつの催し\n開演 18:00')], 'someone', now);
  /* The group's own account is one of the reader's own (it is no account of X, and nothing is read for it). */
  const favourites = [{ h: 'member_a', group: 'me_abc' }, { h: 'me_abc', name: 'グループA', own: true }, { h: 'member_b', group: 'ME_ABC' }, { h: 'someone' }];
  const groups = groupsOf(favourites);
  assert.deepEqual([groups.get('member_b').main, groups.get('me_abc').members], ['me_abc', ['member_a', 'member_b']]);
  assert.deepEqual(told(mergeAll([a, b, other], '2026-11-29', {}, groups)), [
    ['12-05', 'サンプルフェス 冬の陣', '新宿BLAZE', 'member_a member_b'],        // another wording, no place: the same day, the same group
    ['12-05', 'べつの催し', '', 'someone'],
    ['12-05', '深夜の配信', '自宅スタジオ', 'member_b'],                          // another time and place: the member's own
    ['12-12', '個人撮影会', 'デモスタジオ', 'member_a'],
  ]);
  assert.equal(mergeAll([a, b, other], '2026-11-29').some(e => e.acts.length > 1), false);                     // without the group nothing says that they are one
});

test('vxTwitter answers when FxTwitter does not', async () => {
  wake();
  const asked = [];
  const fetch = standIn({ 'https://api.vxtwitter.com/hoshi_group': json(200, { screen_name: 'hoshi_group', name: 'ほしぐみ', protected: false, latest_tweets: [
    { tweetID: '8002', user_screen_name: 'hoshi_group', user_name: 'ほしぐみ', text: '12月13日(日)\nほしぐみ定期公演 vol.8\n会場：渋谷Milkyway\n開場 18:00／開演 18:30 https://tiget.net/events/1', date_epoch: 1795860000, replyingTo: null, possibly_sensitive: false },
    { tweetID: '8001', user_screen_name: 'other', user_name: 'x', text: 'RT @other: repost', date_epoch: 1795850000, retweet: {} },
    { tweetID: '8000', user_screen_name: 'hoshi_group', user_name: 'ほしぐみ', text: '@fan thanks', date_epoch: 1795840000, replyingTo: 'fan' },
  ] }) }, asked);
  const a = await readAccount('hoshi_group', { fetch });
  assert.deepEqual([a.h, a.name, a.via, a.posts.map(p => p.id).join()], ['hoshi_group', 'ほしぐみ', 'vx', '8002']);
  assert.deepEqual(asked, ['https://api.fxtwitter.com/2/profile/hoshi_group/statuses?count=40', 'https://api.vxtwitter.com/hoshi_group?with_tweets=true']);
  assert.deepEqual(linksOf(a.posts[0].urls), { ticket: 'https://tiget.net/events/1', link: '' });
});

test("the account's own picture on X comes with its posts: its address on X's picture host, or none", async () => {
  wake();
  const FACE = 'https://pbs.twimg.com/profile_images/1321163587679784960/0ZxKlEKB_200x200.jpg';
  const withFace = more => ({ author: { ...author, ...more } });
  /* FxTwitter tells it with each post's author. */
  const fx = standIn({ 'https://api.fxtwitter.com/2/profile/sample_idol/statuses': json(200, { code: 200, results: [
    fxPost('9102', 'よそのグループの告知', { author: { screen_name: 'other', name: 'よそ', avatar_url: 'https://pbs.twimg.com/profile_images/1/other_200x200.jpg' }, reposted_by: { screen_name: 'Sample_Idol' } }),
    fxPost('9101', '12/5(土) サンプルフェス\n新宿BLAZE', withFace({ avatar_url: FACE })),
  ], cursor: { top: null, bottom: null } }) });
  assert.equal((await readAccount('sample_idol', { fetch: fx })).face, FACE);                   // its own, not the reposted account's
  /* An account with no picture of its own (X's common one is on another host), or an address of anybody else's: none. */
  for (const avatar_url of ['https://abs.twimg.com/sticky/default_profile_images/default_profile_200x200.png', 'https://example.com/a.jpg', undefined]) {
    const none = standIn({ 'https://api.fxtwitter.com/2/profile/sample_idol/statuses': json(200, { code: 200, results: [fxPost('9101', '12/5(土) サンプルフェス', withFace({ avatar_url }))], cursor: {} }) });
    assert.equal((await readAccount('sample_idol', { fetch: none })).face, '');
  }
  /* vxTwitter tells it in another size: it is asked for in the one size. */
  const vx = standIn({ 'https://api.vxtwitter.com/hoshi_group': json(200, { screen_name: 'hoshi_group', name: 'ほしぐみ', latest_tweets: [
    { tweetID: '8002', user_screen_name: 'hoshi_group', user_name: 'ほしぐみ', user_profile_image_url: 'https://pbs.twimg.com/profile_images/42/Abc_dEf-9_normal.png', text: '12月13日(日) 定期公演', date_epoch: 1795860000 }] }) });
  assert.equal((await readAccount('hoshi_group', { fetch: vx })).face, 'https://pbs.twimg.com/profile_images/42/Abc_dEf-9_200x200.png');
  /* With no posts, the account's own page tells it. */
  const page = standIn({ 'https://api.fxtwitter.com/quiet_idol': json(200, { code: 200, user: { screen_name: 'Quiet_Idol', name: 'しずか', protected: false, avatar_url: FACE.replace('_200x200', '_400x400') } }) });
  assert.equal((await readAccount('quiet_idol', { fetch: page })).face, FACE);
  /* The address as it is kept is one this makes; the same again gives the same. */
  assert.deepEqual([portrait(FACE), portrait(FACE.replace('_200x200', '')), portrait(FACE.replace('.jpg', '.GIF'))], [FACE, FACE, FACE.replace('.jpg', '.gif')]);
});

test("the account's own words about itself come with its posts, or are not told", async () => {
  wake();
  const ABOUT = 'グループA（@group_a）所属 / 青色担当';
  /* FxTwitter tells them with each post's author (its own, not a reposted account's). */
  const fx = standIn({ 'https://api.fxtwitter.com/2/profile/sample_idol/statuses': json(200, { code: 200, results: [
    fxPost('9102', 'よその告知', { author: { screen_name: 'other', name: 'よそ', description: 'よそのプロフィール' }, reposted_by: { screen_name: 'Sample_Idol' } }),
    fxPost('9101', '12/5(土) サンプルフェス\n新宿BLAZE', { author: { ...author, description: ABOUT } }),
  ], cursor: {} }) });
  assert.equal((await readAccount('sample_idol', { fetch: fx })).about, ABOUT);
  /* An account that says nothing of itself says '' (it is told); an answer without them tells nothing (null). */
  const empty = standIn({ 'https://api.fxtwitter.com/2/profile/sample_idol/statuses': json(200, { code: 200, results: [fxPost('9101', '12/5(土) サンプルフェス', { author: { ...author, description: '' } })], cursor: {} }) });
  const untold = standIn({ 'https://api.fxtwitter.com/2/profile/sample_idol/statuses': json(200, { code: 200, results: [fxPost('9101', '12/5(土) サンプルフェス')], cursor: {} }) });
  assert.deepEqual([(await readAccount('sample_idol', { fetch: empty })).about, (await readAccount('sample_idol', { fetch: untold })).about], ['', null]);
  /* vxTwitter tells them with the account; with no posts, the account's own page does. */
  const vx = standIn({ 'https://api.vxtwitter.com/hoshi_group': json(200, { screen_name: 'hoshi_group', name: 'ほしぐみ', description: '5人組', latest_tweets: [
    { tweetID: '8002', user_screen_name: 'hoshi_group', user_name: 'ほしぐみ', text: '12月13日(日) 定期公演', date_epoch: 1795860000 }] }) });
  assert.equal((await readAccount('hoshi_group', { fetch: vx })).about, '5人組');
  const page = standIn({ 'https://api.fxtwitter.com/quiet_idol': json(200, { code: 200, user: { screen_name: 'Quiet_Idol', name: 'しずか', protected: false, description: ABOUT } }) });
  assert.equal((await readAccount('quiet_idol', { fetch: page })).about, ABOUT);
});

test('the accounts an account\'s posts point to come with its posts: whose posts it passed on, and whom its own posts name', async () => {
  wake();
  const repost = (id, who, name, description) => fxPost(id, 'よその告知', { author: { screen_name: who, name, description }, reposted_by: { screen_name: 'Sample_Idol' } });
  const fx = standIn({ 'https://api.fxtwitter.com/2/profile/sample_idol/statuses': json(200, { code: 200, results: [
    repost('9201', 'Group_A', 'グループA【公式】', '5人組'), repost('9202', 'group_a', 'グループA【公式】', '5人組'), repost('9203', 'Taro_A', '太郎｜グループA', ''),
    fxPost('9204', '12/5(土) サンプルフェス\n新宿BLAZE\nw/ @Taro_A @venue_x、連絡は mail@example.com まで'),
    fxPost('9205', '自分のこと @sample_idol も書く'),
    fxPost('9206', 'よその人への返事 @someone', { replying_to: { screen_name: 'someone' } }),
    fxPost('9207', 'メンバーの投稿を引用', { quote: { id: '9300', text: 'きょうのライブ', author: { screen_name: 'Jiro_A', name: '次郎｜グループA', description: '黄色担当' } } }),
    fxPost('9208', '自分の投稿を引用', { quote: { id: '9204', text: '…', author: { screen_name: 'Sample_Idol', name: 'ほしぞらパレット' } } }),
  ], cursor: {} }) });
  const r = await readAccount('sample_idol', { fetch: fx });
  /* The most pointed to first; each once, whatever its letters' case; never the account itself; a reply to somebody else is no post of its own.
     Whose post it quoted is told too, with its name and its own words (the members of a group quote one another). */
  assert.deepEqual(r.near, [{ h: 'Group_A', name: 'グループA【公式】', about: '5人組', n: 2 }, { h: 'Taro_A', name: '太郎｜グループA', about: '', n: 2 }, { h: 'venue_x', name: '', about: '', n: 1 }, { h: 'Jiro_A', name: '次郎｜グループA', about: '黄色担当', n: 1 }]);
  assert.deepEqual(r.posts.map(p => p.id), ['9204', '9205', '9207', '9208']);                    // a post passed on is no post of the account's own, as before; one that quotes is
  /* Which of its own posts a post quotes is told (a notice about an event is written so); a post of somebody else's is none. */
  assert.deepEqual(r.posts.map(p => p.re || ''), ['', '', '', '9204']);
  /* Its own post that it quotes comes whole with the answer: when it is not among the posts asked for
     (it has moved down the account's page), it is read as one of the account's posts all the same. */
  const old = standIn({ 'https://api.fxtwitter.com/2/profile/sample_idol/statuses': json(200, { code: 200, results: [
    fxPost('9301', '【開演時間変更のお知らせ】開演 18:30 に変更となりました', { quote: { id: '9100', text: '12/5(土) サンプルフェス\n新宿BLAZE\nSTART 18:00', created_timestamp: 1795000000, author: { screen_name: 'Sample_Idol', name: 'ほしぞらパレット' } } }),
  ], cursor: {} }) });
  const q = await readAccount('sample_idol', { fetch: old });
  assert.deepEqual(q.posts.map(p => [p.id, p.re || '', p.text.slice(0, 12), p.at.slice(0, 4)]), [['9301', '9100', '【開演時間変更のお知らせ', '2026'], ['9100', '', '12/5(土) サンプル', '2026']]);
  /* vxTwitter's answer does not tell them; nor does the account's own page. */
  const vx = standIn({ 'https://api.vxtwitter.com/hoshi_group': json(200, { screen_name: 'hoshi_group', name: 'ほしぐみ', latest_tweets: [{ tweetID: '8002', user_screen_name: 'hoshi_group', user_name: 'ほしぐみ', text: '12月13日(日) 定期公演', date_epoch: 1795860000 }] }) });
  assert.equal((await readAccount('hoshi_group', { fetch: vx })).near, null);
});

test('no posts from anybody: the account\'s own page says whether it is there', async () => {
  wake();
  const there = standIn({ 'https://api.fxtwitter.com/quiet_idol': json(200, { code: 200, message: 'OK', user: { screen_name: 'Quiet_Idol', name: 'しずか', protected: false } }) });
  assert.deepEqual(await readAccount('quiet_idol', { fetch: there }), { h: 'Quiet_Idol', name: 'しずか', posts: [], via: 'fx', locked: false, unread: true, face: '', about: null, near: null });
  const locked = standIn({ 'https://api.fxtwitter.com/locked_idol': json(200, { code: 200, user: { screen_name: 'locked_idol', name: 'かぎ', protected: true } }) });
  assert.deepEqual([(await readAccount('locked_idol', { fetch: locked })).locked, (await readAccount('locked_idol', { fetch: locked })).unread], [true, false]);
  await assert.rejects(() => readAccount('nobody_here', { fetch: standIn({}) }), e => e instanceof ReadFailed && e.why === 'notfound');
});

test('"too many" rests a reader; with both resting nothing is asked; no network is said so', async () => {
  wake();
  const asked = [];
  const busy = standIn({ 'https://api.fxtwitter.com/2/': json(429, {}), 'https://api.vxtwitter.com/': json(429, {}), 'https://api.fxtwitter.com/a_idol': json(200, { code: 200, user: { screen_name: 'a_idol', name: 'A' } }) }, asked);
  const a = await readAccount('a_idol', { fetch: busy });
  assert.equal(a.unread, true);
  assert.equal(resting(), true);
  asked.length = 0;
  await assert.rejects(() => readAccount('b_idol', { fetch: busy }), e => e.why === 'busy');
  assert.deepEqual(asked, []);
  wake();
  await assert.rejects(() => readAccount('c_idol', { fetch: async () => { throw new TypeError('Failed to fetch'); } }), e => e.why === 'offline');
});

test('only a name is put into the address', async () => {
  wake();
  const asked = [];
  await assert.rejects(() => readAccount('a/../../b?x=1#', { fetch: standIn({}, asked) }));
  assert.ok(asked.every(u => /^https:\/\/api\.(?:fx|vx)twitter\.com\/(?:2\/profile\/)?ab(?:x1)?[/?]|^https:\/\/api\.fxtwitter\.com\/abx1$/.test(u)), asked.join(' '));
});

test('from posts to events, and several accounts\' events as one list', () => {
  const now = Date.parse('2026-11-29T03:00:00Z');
  const p = (id, at, text, urls = []) => ({ id, h: 'x', name: '', at, text, urls, sensitive: false });
  const a = announcements([
    p('3', '2026-11-28T10:00:00.000Z', '【出演情報】\n12/5(土)\n『サンプルフェス』\n📍新宿BLAZE\nOPEN 10:30 / START 11:00\n出番 14:25〜', [{ short: 'https://t.co/a', full: 'https://t.livepocket.jp/e/s', shown: 't.livepocket.jp/e/s' }]),
    p('2', '2026-11-20T10:00:00.000Z', '12/5(土) サンプルフェスに出演します！'),
    p('1', '2026-11-27T10:00:00.000Z', '11/27 渋谷CYCLONE ありがとうございました！'),
    { ...p('4', '2026-11-28T11:00:00.000Z', '12/6(日) 新宿LOFT\nOPEN 18:00'), sensitive: true },
  ], 'Sample_Idol', now);
  assert.equal(a.length, 2);
  const b = announcements([p('7', '2026-11-28T09:00:00.000Z', '12/5(土) サンプルフェス\n新宿 BLAZE\n出番 12:10〜\nOPEN 10:30')], 'hoshi_group', now);
  const events = mergeAll([a, b], '2026-11-29');
  assert.equal(events.length, 1);
  const e = events[0];
  assert.deepEqual([e.date, e.title, e.venue, e.pref, e.open, e.start, e.ticket], ['2026-12-05', 'サンプルフェス', '新宿BLAZE', '東京都', '10:30', '11:00', 'https://t.livepocket.jp/e/s']);
  assert.deepEqual(e.acts.map(x => [x.h, x.turn, x.post]), [['Sample_Idol', '14:25', 'https://x.com/Sample_Idol/status/3'], ['hoshi_group', '12:10', 'https://x.com/hoshi_group/status/7']]);
  assert.equal(mergeAll([a, b], '2026-12-06').length, 0);
});

test('a run of several days is on every day of it, and is listed from today while it lasts', () => {
  const now = Date.parse('2026-11-29T03:00:00Z');
  const p = (id, at, text) => ({ id, h: 'x', name: '', at, text, urls: [], sensitive: false });
  const list = announcements([
    p('1', '2026-11-18T10:00:00.000Z', '個展「ひかりの標本」\n11/20(金)〜12/6(日) 11:00〜19:00\n場所：渋谷サンプルギャラリー'),
    p('2', '2026-11-25T10:00:00.000Z', '舞台「さんぷるの森」\n2026年12月5日(土)〜12月14日(月)\n会場：新国立劇場 小劇場'),
    p('3', '2026-11-10T10:00:00.000Z', '写真展「おわった展」\n11/11(水)〜11/20(金)\n場所：渋谷サンプルギャラリー'),
  ], 'actor_a', now);
  const events = mergeAll([list], '2026-11-29');
  assert.deepEqual(events.map(e => [e.title, e.date, e.until]), [['ひかりの標本', '2026-11-20', '2026-12-06'], ['さんぷるの森', '2026-12-05', '2026-12-14']]);
  assert.deepEqual([onDay(events[0], '2026-11-29'), onDay(events[0], '2026-12-07'), onDay(events[1], '2026-12-04'), onDay(events[1], '2026-12-14')], [true, false, false, true]);
  assert.deepEqual([showDay(events[0], '2026-11-29'), showDay(events[1], '2026-11-29')], ['2026-11-29', '2026-12-05']);
  assert.equal(mergeAll([list], '2026-12-07').length, 1);
});

test('an event corrected by hand, or put away', () => {
  const now = Date.parse('2026-11-29T03:00:00Z');
  const p = (id, at, text) => ({ id, h: 'x', name: '', at, text, urls: [], sensitive: false });
  const a = announcements([p('3', '2026-11-28T10:00:00.000Z', '【出演情報】\n12/5(土)\n『サンプルフェス』\n📍新宿BLAZE\nOPEN 10:30 / START 11:00\n出番 14:25〜'), p('4', '2026-11-28T11:00:00.000Z', '12/20(日) ワンマン\n会場: 渋谷Milkyway\nOPEN 18:00')], 'Sample_Idol', now);
  const b = announcements([p('7', '2026-11-28T09:00:00.000Z', '12/5(土) サンプルフェス\n新宿 BLAZE\n出番 12:10〜\nOPEN 10:30')], 'hoshi_group', now);
  assert.equal(editKey(a[0].found, a[0].src), '3:2026-12-05');
  /* nothing changed: as read, with the keys of what each act said */
  const plain = mergeAll([a, b], '2026-11-29');
  assert.deepEqual(plain.map(e => [e.title, !!e.edited, e.acts.map(x => x.keys.join()).join(' ')]), [['サンプルフェス', false, '3:2026-12-05 7:2026-12-05'], ['ワンマン', false, '4:2026-12-20']]);
  /* the name, the day, a time and the place corrected, for both acts of the event: it stays one event */
  const fix = { title: 'サンプルフェス 冬の陣', date: '2026-12-06', start: '12:00', venue: '心斎橋VARON', at: 1 };
  const edits = { '3:2026-12-05': fix, '7:2026-12-05': fix };
  const fixed = mergeAll([a, b], '2026-11-29', edits);
  assert.deepEqual(fixed.map(e => [e.date, e.title, e.open, e.start, e.venue, e.pref, !!e.edited, e.acts.length]), [['2026-12-06', 'サンプルフェス 冬の陣', '10:30', '12:00', '心斎橋VARON', '大阪府', true, 2], ['2026-12-20', 'ワンマン', '18:00', '', '渋谷Milkyway', '東京都', false, 1]]);
  /* the post read again says the same: the correction holds, under the day as it was read */
  assert.deepEqual(fixed[0].acts.map(x => x.keys.join()), ['3:2026-12-05', '7:2026-12-05']);
  /* put away: the other event stays; a time taken out; what makes no sense is not taken */
  assert.deepEqual(mergeAll([a, b], '2026-11-29', { '4:2026-12-20': { hidden: true } }).map(e => e.title), ['サンプルフェス']);
  assert.equal(mergeAll([a], '2026-11-29', { '4:2026-12-20': { open: '' } })[1].open, '');
  const odd = applyEdit(a[1], { '4:2026-12-20': { title: '  ', date: 'あした', start: '25時', until: '2026-12-19' } });
  assert.deepEqual([odd.found.title, odd.found.date, odd.found.start, odd.found.until], ['ワンマン', '2026-12-20', '', '']);
  /* the memo: the words of the post, whole; of each account when several announced it; the reader's own when written */
  assert.equal(memoOf(plain[1]), '12/20(日) ワンマン\n会場: 渋谷Milkyway\nOPEN 18:00');
  assert.equal(memoOf(plain[0], h => h.toUpperCase()), 'SAMPLE_IDOL（@Sample_Idol）\n【出演情報】\n12/5(土)\n『サンプルフェス』\n📍新宿BLAZE\nOPEN 10:30 / START 11:00\n出番 14:25〜\nhttps://x.com/Sample_Idol/status/3\n\nHOSHI_GROUP（@hoshi_group）\n12/5(土) サンプルフェス\n新宿 BLAZE\n出番 12:10〜\nOPEN 10:30\nhttps://x.com/hoshi_group/status/7');
  const noted = mergeAll([a], '2026-11-29', { '4:2026-12-20': { memo: '  友だちと行く\n整理番号 A12  ' } })[1];
  /* a memo written by hand is the memo's matter alone: the row is as it was read, and not marked as corrected */
  assert.deepEqual([memoOf(noted), !!noted.edited, noted.noted, noted.title, noted.open], ['友だちと行く\n整理番号 A12', false, true, 'ワンマン', '18:00']);
  /* what is kept the same as it was read is not a correction; one thing changed among them is */
  const same = { title: 'ワンマン', date: '2026-12-20', until: '', open: '18:00', start: '', venue: '渋谷Milkyway' };
  assert.deepEqual([!!mergeAll([a], '2026-11-29', { '4:2026-12-20': same })[1].edited, applyEdit(a[1], { '4:2026-12-20': same }).found.edited], [false, {}]);
  const one = mergeAll([a], '2026-11-29', { '4:2026-12-20': { ...same, start: '18:30', memo: 'めも' } })[1];
  assert.deepEqual([one.edited, one.noted, one.start, one.title, memoOf(one)], [true, true, '18:30', 'ワンマン', 'めも']);
  assert.equal(memoOf(mergeAll([a], '2026-11-29', { '4:2026-12-20': { memo: '' } })[1]), '');       // a memo emptied stays empty
  assert.equal([...memoOf(mergeAll([a], '2026-11-29', { '4:2026-12-20': { memo: 'あ'.repeat(5000) } })[1])].length, 2000);
  /* the prefecture: the one the corrected place is in; or the one chosen by hand, also none */
  const where = edit => { const x = mergeAll([a], '2026-11-29', { '4:2026-12-20': edit })[1]; return [x.venue, x.pref, !!x.edited]; };
  assert.deepEqual(where({}), ['渋谷Milkyway', '東京都', false]);
  assert.deepEqual(where({ venue: '箱根' }), ['箱根', '神奈川県', true]);
  assert.deepEqual(where({ venue: 'ともだちの家' }), ['ともだちの家', '', true]);
  assert.deepEqual(where({ venue: 'ともだちの家', pref: '長野県' }), ['ともだちの家', '長野県', true]);
  assert.deepEqual(where({ pref: '神奈川県' }), ['渋谷Milkyway', '神奈川県', true]);
  assert.deepEqual(where({ pref: '' }), ['渋谷Milkyway', '', true]);
  assert.deepEqual(where({ pref: '東京都' }), ['渋谷Milkyway', '東京都', false]);            // as the place itself says: not a correction
  assert.deepEqual(where({ pref: 'どこか県' }), ['渋谷Milkyway', '東京都', false]);          // not a prefecture: not taken
  /* corrected to a day that is over: no longer listed */
  assert.deepEqual(mergeAll([a], '2026-11-29', { '4:2026-12-20': { date: '2026-11-01' } }).map(e => e.title), ['サンプルフェス']);
});

test('links and the words shown', () => {
  assert.deepEqual(linksOf([{ short: 'https://t.co/a', full: 'https://example.com/info', shown: 'example.com/info' }, { short: 'https://t.co/b', full: 'https://tiget.net/events/1', shown: 'tiget.net/events/1' }, { short: 'https://t.co/c', full: 'https://x.com/a/status/1', shown: 'x.com/a/status/1' }, { short: 'http://bad', full: 'javascript:alert(1)', shown: '' }]),
    { ticket: 'https://tiget.net/events/1', link: 'https://example.com/info' });
  /* the post's words, whole: a link is written out in full, the link to the post's own pictures left out */
  const urls = [{ short: 'https://t.co/a', full: 'https://t.livepocket.jp/e/sample-long-address', shown: 't.livepocket.jp/e/sam…' }, { short: 'https://t.co/p', full: 'https://x.com/a/status/1/photo/1', shown: 'pic.x.com/abc' }];
  assert.equal(wholeText('チケット→ https://t.co/a です\n\n\n\n詳しくは画像で  https://t.co/p', urls), 'チケット→ https://t.livepocket.jp/e/sample-long-address です\n\n詳しくは画像で');
  assert.equal(wholeText('チケット→ https://t.livepocket.jp/e/sample-long-address です', urls), 'チケット→ https://t.livepocket.jp/e/sample-long-address です');
  assert.equal(wholeText('あやしい https://t.co/x', [{ short: 'https://t.co/x', full: 'javascript:alert(1)', shown: 'example.com/x' }]), 'あやしい example.com/x');
  const long = 'あ'.repeat(300);
  assert.equal(wholeText(long, []), long);                                   // an ordinary post is kept whole
  assert.equal([...wholeText('あ'.repeat(MEMO_MOST + 500), [])].length, MEMO_MOST);
});

test('one account, one day: a later post fills in what the first left open', () => {
  const events = [];
  const blank = { open: '', start: '', turn: '', venue: '', pref: '', price: '', kind: '' };
  addEvent(events, { ...blank, date: '2026-12-05', title: 'ライブ', auto: true }, { h: 'a', post: 'p1', at: '2026-11-20T00:00:00Z', text: 't1' });
  addEvent(events, { ...blank, date: '2026-12-05', open: '18:00', start: '18:30', turn: '19:00', title: 'ふゆのライブ', auto: false, venue: '新宿 BLAZE', pref: '東京都' }, { h: 'A', post: 'p2', at: '2026-11-25T00:00:00Z', text: 't2' });
  addEvent(events, { ...blank, date: '2026-12-05', open: '18:00', turn: '20:00', title: 'べつの名前', auto: false, venue: '新宿BLAZE' }, { h: 'b', post: 'p3', at: '2026-11-26T00:00:00Z', text: 't3' });
  addEvent(events, { ...blank, date: '2026-12-05', open: '11:00', title: '昼の部', auto: false, venue: '新宿BLAZE' }, { h: 'c', post: 'p4', at: '2026-11-26T00:00:00Z', text: 't4' });
  assert.equal(events.length, 2);
  assert.deepEqual([events[0].title, events[0].venue, events[0].open, events[0].acts.map(a => a.h + a.turn + a.post).join(' ')], ['ふゆのライブ', '新宿 BLAZE', '18:00', 'a19:00p2 b20:00p3']);
  assert.equal(events[1].title, '昼の部');
  /* the same hall written shorter and fuller is one place, and the fuller name is kept */
  const two = [];
  addEvent(two, { ...blank, date: '2027-01-23', title: 'コンサート', auto: false, venue: '東京国際フォーラム', pref: '東京都' }, { h: 'a', post: 'p1', at: '2026-11-20T00:00:00Z', text: 't1' });
  addEvent(two, { ...blank, date: '2027-01-23', open: '16:30', start: '17:30', title: 'コンサート', auto: false, venue: '東京国際フォーラム ホールA', pref: '東京都' }, { h: 'a', post: 'p2', at: '2026-11-13T00:00:00Z', text: 't2' });
  assert.deepEqual(two.map(e => [e.venue, e.open, e.acts.length, e.acts[0].post]), [['東京国際フォーラム ホールA', '16:30', 1, 'p1']]);
});
