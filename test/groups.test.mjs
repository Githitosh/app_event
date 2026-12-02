/* A group and its members, told from what the accounts say of themselves on X (lib/groups.mjs). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { guessGroups, aboutOf, nearOf, moreNear, listed, moved, relatedTo, findAccounts, bracketOf } from '../src/lib/groups.mjs';

test("a member's name carries its group's name beside its own", () => {
  assert.deepEqual(guessGroups([
    { h: 'Group_A', name: 'グループA【公式】' },
    { h: 'm1', name: '花子（グループA）' }, { h: 'm2', name: '太郎｜グループA' }, { h: 'm3', name: '🌟三郎🌟 グループA' }, { h: 'm4', name: '四郎 グループＡ' },
    { h: 'else', name: 'べつの人' },
  ]), { m1: 'group_a', m2: 'group_a', m3: 'group_a', m4: 'group_a' });
  /* Written in the Latin alphabet, the group's name is a word of its own in the member's. */
  assert.deepEqual(guessGroups([{ h: 'stars', name: 'STARS' }, { h: 'x', name: 'Hanako / Superstars' }, { h: 'y', name: 'Hanako (Stars)' }, { h: 'z', name: 'Taro @ STARS official' }]), { y: 'stars', z: 'stars' });
  /* A name shorter than three letters is found in too many words: nothing is told from it. */
  assert.deepEqual(guessGroups([{ h: 'g', name: 'AB' }, { h: 'm', name: '花子(AB)' }]), {});
});

test("a member's own words name its group's account; a group's words name its members", () => {
  assert.deepEqual(guessGroups([{ h: 'Group_A', name: 'グループA', about: '5人組。' }, { h: 'm1', name: '山田花子', about: 'グループA(＠Group_A)所属 / 青担当' }, { h: 'm2', name: '佐藤', about: 'group_a のファン' }]), { m1: 'group_a' });
  /* A group that names its members (a list of accounts, three or more), also the ones that say nothing themselves. */
  assert.deepEqual(guessGroups([{ h: 'group_a', name: 'GROUP A official', about: 'members: @m1 @m2 @m3' }, { h: 'm1', name: 'Hanako' }, { h: 'm2', name: 'Taro', about: 'I am in @group_a' }]), { m1: 'group_a', m2: 'group_a' });
  /* Both say it of each other, the group with its members' names: the member's words name the group's name too. */
  assert.deepEqual(guessGroups([{ h: 'group_a', name: 'グループA', about: 'メンバー: 山田花子(@m1) 佐藤(@m2) 鈴木(@m3)' }, { h: 'm1', name: '山田花子', about: 'グループA(@group_a)' }]), { m1: 'group_a' });
  /* @group_ab is not @group_a. */
  assert.deepEqual(guessGroups([{ h: 'group_a', name: 'グループA' }, { h: 'm1', name: '山田', about: '@group_ab 所属' }]), {});
});

test('an empty answer is better than a wrong one', () => {
  /* Two members whose group's own account is no favourite: neither is the other's group. */
  assert.deepEqual(guessGroups([{ h: 'm1', name: '花子（グループA）', about: 'グループAの青担当 @group_a' }, { h: 'm2', name: '太郎（グループA）', about: '@group_a' }]), {});
  /* Two accounts that name each other alike; an account that could be in two groups alike. */
  assert.deepEqual(guessGroups([{ h: 'duo', name: 'コンビ名', about: '@m1 @m2' }, { h: 'm1', name: '山田', about: '@duo' }]), {});
  assert.deepEqual(guessGroups([{ h: 'g1', name: 'グループA' }, { h: 'g2', name: 'ユニットB' }, { h: 'm', name: '花子', about: '@g1 @g2' }]), {});
  /* An artist and its staff's account go by the same name: neither is a group. */
  assert.deepEqual(guessGroups([{ h: 'a', name: '山田花子' }, { h: 's', name: '山田花子 STAFF' }]), {});
  assert.deepEqual([guessGroups([]), guessGroups(null), guessGroups([{ h: 'a' }, null, {}])], [{}, {}, {}]);
});

test('what the reader set by hand stays; a group\'s own account is no member', () => {
  const list = [
    { h: 'g', name: 'グループA' }, { h: 'other', name: 'べつのグループ' },
    { h: 'a', name: '花子 グループA', fixed: true },            // taken out of its group by hand: not put back
    { h: 'b', name: '花子@グループA', group: 'other' },         // in another group already
    { h: 'me_1', name: '友だち(グループA)', own: true },        // an account of the reader's own is nobody's member by itself
    { h: 'c', name: '次郎/グループA' },
  ];
  assert.deepEqual(guessGroups(list), { c: 'g' });
  /* An account that has members is not made a member (its agency's account is a favourite too); and a
     member's account is nobody's group. */
  assert.deepEqual(guessGroups([{ h: 'agency', name: 'サンプル事務所' }, { h: 'g', name: 'グループA', about: '@agency 所属' }, { h: 'm', name: '花子(グループA)' }]), { m: 'g' });
  assert.deepEqual(guessGroups([{ h: 'agency', name: 'サンプル事務所' }, { h: 'g', name: 'グループA', about: '@agency 所属' }, { h: 'm', name: '花子(グループA)', group: 'g' }]), {});
  assert.deepEqual(guessGroups([{ h: 'top', name: 'うえ' }, { h: 'g', name: 'グループA', group: 'top' }, { h: 'm', name: '花子(グループA)' }]), {});
  /* (a group that is not among the favourites any more is none) */
  assert.deepEqual(guessGroups([{ h: 'g', name: 'グループA' }, { h: 'm', name: '花子(グループA)', group: 'gone' }]), { m: 'g' });
});

test("a group of the reader's own making is found by its name", () => {
  /* The reader made the group (it is no account of X: it has a name and nothing else). An account whose
     name on X carries that name beside its own is its member; a name of two letters tells nothing. */
  assert.deepEqual(guessGroups([{ h: 'me_abc', name: 'グループA', own: true }, { h: 'm1', name: '花子（グループA）' }, { h: 'm2', name: '太郎', about: 'グループAの太郎です' }, { h: 'me_x', name: '友だち（グループA）', own: true }]), { m1: 'me_abc' });
  assert.deepEqual(guessGroups([{ h: 'me_hn', name: 'hn', own: true }, { h: 'hn_git', name: 'githito (hn)' }]), {});
});

test("an account's own words are kept as text, not too long", () => {
  assert.deepEqual([aboutOf(' a\u0000b\n c '), aboutOf(5), aboutOf(null), [...aboutOf('あ'.repeat(900))].length, [...aboutOf('👩‍🎤'.repeat(300))].length <= 400], ['a b\n c', '', '', 400, true]);
});

test("the favourites as they are listed: the groups' own accounts first, the accounts apart from them, each in the reader's order", () => {
  const list = [{ h: 'Group_A' }, { h: 'a', group: 'group_a' }, { h: 'solo' }, { h: 'me_g', own: true }, { h: 'b', group: 'ME_G', hidden: true }, { h: 'c', group: 'gone' }, { h: 'self', group: 'self' }];
  const names = l => l.map(a => a.h);
  const got = listed(list);
  /* (an account out of sight is listed as any other; a group that is not among the favourites, or an account's own name, is no group) */
  assert.deepEqual([names(got.favs), names(got.groups), names(got.all)], [['a', 'solo', 'b', 'c', 'self'], ['Group_A', 'me_g'], ['Group_A', 'me_g', 'a', 'solo', 'b', 'c', 'self']]);
  assert.deepEqual([listed(null).all, listed([null, {}, { h: 'x' }]).favs.length], [[], 1]);
});

test('a favourite is moved among its like: up, down, to the top', () => {
  const list = [{ h: 'Group_A' }, { h: 'a', group: 'group_a' }, { h: 'solo' }, { h: 'me_g', own: true }, { h: 'b', group: 'me_g' }, { h: 'c' }];
  const names = l => l.map(a => a.h).join(' '), shown = l => names(listed(l).favs) + ' | ' + names(listed(l).groups);
  assert.equal(shown(list), 'a solo b c | Group_A me_g');
  assert.equal(shown(moved(list, 'B', 'up')), 'a b solo c | Group_A me_g');
  assert.equal(shown(moved(list, 'solo', 'down')), 'a b solo c | Group_A me_g');
  assert.equal(shown(moved(list, 'c', 'top')), 'c a solo b | Group_A me_g');
  assert.equal(shown(moved(list, 'me_g', 'up')), 'a solo b c | me_g Group_A');           // a group among the groups
  assert.equal(shown(moved(list, 'me_g', 'top')), 'a solo b c | me_g Group_A');
  /* The other list keeps its places among all the favourites; nothing is lost, and what was given is not changed. */
  assert.equal(names(moved(list, 'c', 'top')), 'Group_A c a me_g solo b');
  assert.equal(names(list), 'Group_A a solo me_g b c');
  /* Moved past an end, or by no way there is, or somebody who is no favourite: as it was. */
  for (const [h, how] of [['a', 'up'], ['a', 'top'], ['c', 'down'], ['Group_A', 'up'], ['me_g', 'down'], ['solo', 'sideways'], ['nobody', 'up']]) assert.equal(names(moved(list, h, how)), names(list), h + ' ' + how);
  assert.deepEqual([moved(null, 'a', 'up'), moved([], 'a', 'up')], [[], []]);
});

test('only the account read just now, and those that speak of it, are looked at', () => {
  const list = [
    { h: 'group_a', name: 'グループA' }, { h: 'm1', name: '花子（グループA）' }, { h: 'm2', name: '太郎', about: '@group_a 所属' },
    { h: 'group_b', name: 'ユニットB' }, { h: 'n1', name: '次郎（ユニットB）' }, { h: 'else', name: 'べつの人' },
  ];
  assert.deepEqual(guessGroups(list), { m1: 'group_a', m2: 'group_a', n1: 'group_b' });
  /* A member read: its own group. A group's own account read: its members. Nothing of the other group. */
  assert.deepEqual([guessGroups(list, 'M1'), guessGroups(list, 'group_a'), guessGroups(list, 'n1'), guessGroups(list, 'else')], [{ m1: 'group_a' }, { m1: 'group_a', m2: 'group_a' }, { n1: 'group_b' }, {}]);
  /* Somebody who is no favourite: nothing. An account that could be in two groups alike is in none, whichever of them was read. */
  const two = [{ h: 'g1', name: 'グループA' }, { h: 'g2', name: 'ユニットB' }, { h: 'm', name: '花子', about: '@g1 @g2' }];
  assert.deepEqual([guessGroups(list, 'nobody'), guessGroups(two, 'g1'), guessGroups(two, 'm')], [{}, {}, {}]);
  /* The favourites have no limit: a thousand of them are told quickly when one is read. */
  const many = Array.from({ length: 1000 }, (x, n) => ({ h: 'acc' + n, name: 'アカウント' + n + '（グループ' + (n % 50) + '番）', about: 'よろしく @acc' + ((n + 1) % 1000) }));
  many.push({ h: 'grp7', name: 'グループ7番' });
  const t0 = Date.now(), got = guessGroups(many, 'grp7');
  assert.deepEqual([Object.keys(got).length, got.acc7, got.acc57, Date.now() - t0 < 2000], [20, 'grp7', 'grp7', true]);
});

const KNOWN = [
  { h: 'Group_A', name: 'グループA', shown: 'グループA', about: 'メンバー @m1 @m2 @m3 ／ スタッフ @staff_a' },
  { h: 'm1', name: '花子（グループA）', shown: 'はな', about: 'グループA(@group_a)所属 / 姉妹ユニット @unit_b', group: 'group_a' },
  { h: 'solo', name: 'べつの人', shown: 'べつの人', about: 'よろしく ＠Friend_X' },
  { h: 'me_g', name: 'じぶんの会', shown: 'じぶんの会', own: true, about: '@nobody' },
  { h: 'm9', name: 'きゅう', shown: 'きゅう', group: 'me_g' },
];

test("who goes with a favourite: its group, the group's members, and the accounts their own words name", () => {
  const told = (h, list = KNOWN) => relatedTo(list, h).map(x => `${x.h}${x.fav ? '' : '+'}:${x.as}${x.from ? '<' + x.from : ''}`);
  /* A member: its group first; then the accounts the group's words list (a group names its members); then what its own words name. */
  assert.deepEqual(told('M1'), ['Group_A:group', 'm2+:member<Group_A', 'm3+:member<Group_A', 'staff_a+:member<Group_A', 'unit_b+:named<m1']);
  /* The group's own account: its members among the favourites, and the accounts its words list. */
  assert.deepEqual(told('group_a'), ['m1:member', 'm2+:member<Group_A', 'm3+:member<Group_A', 'staff_a+:member<Group_A']);
  /* An account in no group whose words name one account: that is its group, as far as it says. A group of the
     reader's own, and its member (nothing is named by an account that is not X's). */
  assert.deepEqual([told('solo'), told('me_g'), told('m9')], [['friend_x+:group<solo'], ['m9:member'], ['me_g:group']]);
  assert.deepEqual([relatedTo(KNOWN, 'nobody'), relatedTo(null, 'm1'), relatedTo([], '')], [[], [], []]);
});

test("who goes with a favourite, told from the accounts its posts point to: its group's account, and that group's members", () => {
  const told = list => relatedTo(list, list[0].h).map(x => `${x.h}${x.fav ? '' : '+'}:${x.as}${x.name ? '=' + x.name : ''}`);
  /* A member in no group yet. Its posts pass on the posts of its group's own account and of another
     member, and name a hall: the group (its name is in the member's), the member (its name carries the
     group's too), then the rest, the most pointed to first. */
  const member = [{ h: 'hanako', name: '花子（グループA）', shown: 'はな', about: 'よろしくね', near: [
    { h: 'venue_x', name: 'サンプルホール', about: 'ライブハウス', n: 9 }, { h: 'Group_A_Info', name: 'グループA【公式】', about: '5人組', n: 6 },
    { h: 'taro_a', name: '太郎｜グループA', about: '', n: 3 }, { h: 'someone', name: '', about: '', n: 1 }, { h: 'hanako', name: '花子（グループA）', about: '', n: 4 }] }];
  assert.deepEqual(told(member), ['Group_A_Info+:group=グループA【公式】', 'taro_a+:member=太郎｜グループA', 'venue_x+:near=サンプルホール', 'someone+:near']);
  /* The group's own account, with no member among the favourites yet: whoever says it is of the group is its member. */
  const group = [{ h: 'Group_A', name: 'グループA', shown: 'グループA', about: '', near: [
    { h: 'shop', name: 'CDショップ', about: '', n: 9 }, { h: 'taro_a', name: '太郎（グループA）', about: '', n: 2 }, { h: 'jiro', name: '次郎', about: 'グループA @group_a 所属', n: 5 }] }];
  assert.deepEqual(told(group), ['jiro+:member=次郎', 'taro_a+:member=太郎（グループA）', 'shop+:near=CDショップ']);
  /* A member of a group the device has: what its group's posts point to is looked at too; a favourite is told as one. */
  const both = [{ h: 'm1', name: '花子', shown: '花子', group: 'group_a', near: [{ h: 'taro_a', name: '太郎（グループA）', about: '', n: 1 }] },
    { h: 'Group_A', name: 'グループA', shown: 'グループA', near: [{ h: 'saburo', name: '三郎', about: '@group_a', n: 2 }, { h: 'm1', name: '花子', about: '', n: 7 }] }];
  assert.deepEqual(told(both), ['Group_A:group=グループA', 'saburo+:member=三郎', 'taro_a+:member=太郎（グループA）']);
  /* What is kept of the accounts the posts point to: a few, each once, with a name on one line and a little of its words. */
  const kept = nearOf([{ h: 'a', name: ' x \n y ', about: 'あ'.repeat(300), n: 2.5 }, { h: 'A', n: 9 }, { h: 'bad name' }, null, 'words', { h: 'b', n: 3 }, ...Array.from({ length: 50 }, (x, i) => ({ h: 'more' + i }))]);
  assert.deepEqual([kept.length, kept[0].name, [...kept[0].about].length, kept[0].n, kept[1], nearOf(null), nearOf('x')], [40, 'x y', 160, 1, { h: 'b', name: '', about: '', n: 3 }, [], []]);
  /* What is kept grows as the account is read again and its posts are looked at further back: an account
     met again keeps the larger number and what was known of it; the most pointed to first, the newly
     met before the old among equals; forty at most. */
  const before = [{ h: 'umi_hp', name: 'うみ【ほしパレ】', about: '青', n: 1 }, { h: 'hall_x', name: 'サンプルホール', about: '', n: 3 }];
  const after = moreNear(before, [{ h: 'Umi_HP', name: '', about: '', n: 2 }, { h: 'riku_hp', name: 'りく【ほしパレ】', about: '', n: 1 }, { h: 'sora_hp', name: 'そら【ほしパレ】', about: '', n: 3 }]);
  assert.deepEqual(after.map(x => `${x.h}=${x.name}(${x.n})`), ['sora_hp=そら【ほしパレ】(3)', 'hall_x=サンプルホール(3)', 'Umi_HP=うみ【ほしパレ】(2)', 'riku_hp=りく【ほしパレ】(1)']);
  assert.deepEqual([moreNear(before, []).length, moreNear(null, null), moreNear(before, Array.from({ length: 60 }, (x, i) => ({ h: 'm' + i, n: 5 }))).length], [2, [], 40]);
});

test('a name written twice, in full and in short: the members carry the short one; a group that passes on nobody\'s posts has its members told from the other favourites\' posts', () => {
  const G = { h: 'hoshi_info', name: 'ほしぞらパレット【ほしパレ】' };
  /* A member's name carries the group's short name beside its own: nothing else says so here. */
  assert.deepEqual(guessGroups([G, { h: 'sora_hp', name: 'そら【ほしパレ】' }, { h: 'umi_hp', name: 'うみ｜ほしパレ' }]), { sora_hp: 'hoshi_info', umi_hp: 'hoshi_info' });
  /* Two members say nothing of each other. A short name of two letters is found in too many names; a
     second name that is no short form of the first is somebody else's. */
  assert.deepEqual(guessGroups([{ h: 'sora_hp', name: 'そら【ほしパレ】' }, { h: 'umi_hp', name: 'うみ【ほしパレ】' }]), {});
  assert.deepEqual(guessGroups([{ h: 'g2', name: 'ほしぞらパレット【ほし】' }, { h: 'x', name: 'そら【ほし】' }]), {});
  assert.deepEqual(guessGroups([{ h: 'g3', name: 'ほしぞらパレット【つきのひかり】' }, { h: 'x', name: 'そら【つきのひかり】' }]), {});
  /* An account whose own name is one name written twice is nobody's member by it; and an account that
     goes by the short name alone is no member either. */
  assert.deepEqual(guessGroups([G, { h: 'fan', name: 'ほしパレ' }]), {});
  assert.deepEqual(guessGroups([G, { h: 'staff', name: 'ほしぞらパレット【ほしパレ】スタッフ' }]), {});
  /* The group's own account passes on nobody's posts. One member among the favourites quoted another
     member; a favourite that has nothing to do with the group passed on a third member's post. */
  const list = [{ ...G, shown: 'ほしぞらパレット【ほしパレ】', about: '5人組', near: [] },
    { h: 'sora_hp', name: 'そら【ほしパレ】', shown: 'そら', group: 'hoshi_info', near: [{ h: 'umi_hp', name: 'うみ【ほしパレ】', about: '', n: 1 }, { h: 'hall_x', name: 'サンプルホール', about: '', n: 3 }] },
    { h: 'other', name: 'べつのひと', shown: 'べつのひと', near: [{ h: 'riku_hp', name: 'りく【ほしパレ】', about: '', n: 2 }, { h: 'umi_hp', name: 'うみ【ほしパレ】', about: '', n: 1 }, { h: 'shop_x', name: 'ショップ', about: '', n: 5 }] }];
  const told = h => relatedTo(list, h).map(x => `${x.h}${x.fav ? '' : '+'}:${x.as}=${x.name}`);
  /* The group chosen: every account the device has seen that says it is of the group, and nobody else
     from the others' posts. */
  assert.deepEqual(told('hoshi_info'), ['umi_hp+:member=うみ【ほしパレ】', 'riku_hp+:member=りく【ほしパレ】', 'sora_hp:member=そら']);
  /* A member chosen: its group, the group's members wherever they were seen, then what its own posts point to. */
  assert.deepEqual(told('sora_hp'), ['hoshi_info:group=ほしぞらパレット【ほしパレ】', 'riku_hp+:member=りく【ほしパレ】', 'umi_hp+:member=うみ【ほしパレ】', 'hall_x+:near=サンプルホール']);
  assert.deepEqual(told('other'), ['shop_x+:near=ショップ', 'riku_hp+:near=りく【ほしパレ】', 'umi_hp+:near=うみ【ほしパレ】']);
  /* The group's name typed, in short or in full: its members, all of them at once. */
  const found = words => findAccounts(list, words).map(x => `${x.h}${x.fav ? '' : '+'}${x.as ? ':' + x.as : ''}`);
  assert.deepEqual([found('ほしパレ'), found('ほしぞらパレット'), found('そら')],
    [['hoshi_info', 'sora_hp', 'umi_hp+:member', 'riku_hp+:member'], ['hoshi_info', 'sora_hp', 'umi_hp+:member', 'riku_hp+:member'], ['sora_hp', 'riku_hp+:member', 'umi_hp+:member']]);
});

test('the name in 【 】 in an account\'s name: members are looked for by it, and by it alone', () => {
  assert.deepEqual([bracketOf('そら【ほしパレ】'), bracketOf('ほしぞらパレット【ほしパレ】【公式】'), bracketOf('ほしぞら【公式】'), bracketOf('そら（ほしパレ）'), bracketOf('【A】'), bracketOf(null)], ['ほしパレ', 'ほしパレ', '', '', '', '']);
  /* A group whose 【 】 is no short form of its own name: nothing but the 【 】 says who its members are.
     One member is a favourite; its posts pass on another member's, a hall's, and a member of another group's. */
  const list = [{ h: 'smp_info', name: 'サンプル学園【SMP】', shown: 'サンプル学園【SMP】', near: [] },
    { h: 'sora_s', name: 'そら【SMP】', shown: 'そら', near: [{ h: 'umi_s', name: 'うみ【ＳＭＰ】', about: '', n: 1 }, { h: 'hall_x', name: 'サンプルホール', about: '', n: 3 }, { h: 'riku_o', name: 'りく【OTR】', about: '', n: 2 }] }];
  const told = h => relatedTo(list, h).map(x => `${x.h}${x.fav ? '' : '+'}:${x.as}`);
  /* The group chosen: whoever carries its 【 】, wherever the device saw it, is a member; nobody else is listed for it. */
  assert.deepEqual(told('smp_info'), ['umi_s+:member']);
  /* A member chosen: who carries the same 【 】 is a member; the rest of what its posts point to comes after. */
  assert.deepEqual(told('sora_s'), ['umi_s+:member', 'hall_x+:near', 'riku_o+:near']);
  /* Words with a name in 【 】: that name alone is looked for (the other words are not asked for too). */
  const found = words => findAccounts(list, words).map(x => `${x.h}${x.fav ? '' : '+'}${x.as ? ':' + x.as : ''}`);
  /* (a favourite found by its name is told so: its group's posts are then looked at further back) */
  assert.deepEqual(findAccounts(list, 'サンプル学園').filter(x => x.called).map(x => x.h), ['smp_info']);
  assert.deepEqual([found('サンプル学園【SMP】'), found('なにか ほかの言葉【ｓｍｐ】'), found('サンプル学園'), found('【OTR】')], [['smp_info', 'sora_s', 'umi_s+:member'], ['smp_info', 'sora_s', 'umi_s+:member'], ['smp_info', 'umi_s+:member'], ['riku_o+']]);
});

test('a word is looked for among what the device knows: the favourites, and the accounts their own words name', () => {
  const told = (words, list = KNOWN) => findAccounts(list, words).map(x => `${x.h}${x.fav ? '' : '+'}${x.as ? ':' + x.as : ''}${x.from ? '<' + x.from : ''}${x.name ? '=' + x.name : ''}`);
  /* The accounts a favourite's posts point to are found by their names on X, their @names and their own words. */
  const near = [{ h: 'hanako', name: '花子', shown: '花子', about: 'よろしく @taro_a', near: [{ h: 'Group_A_Info', name: 'グループA【公式】', about: '5人組のユニット', n: 6 }, { h: 'Taro_A', name: '太郎｜グループA', about: '', n: 3 }] }];
  assert.deepEqual([told('公式', near), told('ユニット', near), told('taro', near), told('グループA 太郎', near), told('花子', near)],
    [['Group_A_Info+=グループA【公式】'], ['Group_A_Info+=グループA【公式】'], ['hanako', 'Taro_A+<hanako=太郎｜グループA'], ['Taro_A+=太郎｜グループA'], ['hanako', 'Taro_A+:group=太郎｜グループA']]);   // (a favourite found by its name brings who goes with it: below)
  /* A favourite is found by its name on X, the name the reader gave it, its @name, its own words, or its group's name.
     Found by its name, it brings who goes with it (the owner asked for it, 2026-12-02: a group's name typed
     lists the group's members, all at once): its group's members, told as members, before the rest. Found
     by its own words only, it brings nobody. */
  const M = ['m2+:member', 'm3+:member', 'staff_a+:member'];
  assert.deepEqual([told('グループA'), told('はな'), told('ＧＲＯＵＰ_a'), told('よろしく'), told('じぶんの会')], [['Group_A', 'm1', ...M, 'unit_b+<m1'], ['m1', ...M], ['Group_A', 'm1', ...M, 'unit_b+<m1'], ['solo', 'friend_x+<solo'], ['me_g', 'm9']]);
  /* An account that is no favourite yet is found by its @name in a favourite's words, alone; or, when no @name says the word, with the others those words name. */
  assert.deepEqual([told('@m2'), told('unit'), told('スタッフ'), told('姉妹')], [['Group_A', 'm2+<Group_A'], ['m1', 'unit_b+<m1'], ['Group_A', 'm2+<Group_A', 'm3+<Group_A', 'staff_a+<Group_A'], ['m1', 'unit_b+<m1']]);
  /* Every word typed is to be said; nothing typed, nothing found. Nothing is found in an account that is not X's but its names. */
  assert.deepEqual([told('グループ 所属'), told('グループ よろしく'), told(''), told('   '), told('nobody'), findAccounts(null, 'a')], [['m1', 'unit_b+<m1'], [], [], [], [], []]);
});
