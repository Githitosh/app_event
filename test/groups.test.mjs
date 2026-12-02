/* A group and its members, told from what the accounts say of themselves on X (lib/groups.mjs). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { guessGroups, aboutOf } from '../src/lib/groups.mjs';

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
