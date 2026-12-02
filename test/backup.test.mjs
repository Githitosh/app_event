/* The reader's own copy of everything, as a file, and back. Accounts and events are made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pack, unpack, join, settingsFrom, FORMAT, VERSION } from '../src/lib/backup.mjs';

test('the areas put out of sight are kept with the settings: prefectures only, each once', () => {
  assert.deepEqual(settingsFrom({ lang: 'ja', areasOut: ['東京都', '神奈川県'] }), { lang: 'ja', areasOut: ['東京都', '神奈川県'] });
  assert.deepEqual(settingsFrom({ areasOut: [] }), { areasOut: [] });
  for (const bad of [['月'], ['東京都', '東京都'], '東京都', [1], { 0: '東京都' }]) assert.deepEqual(settingsFrom({ areasOut: bad }), {});
});

const item = (h, id, date, more = {}) => ({
  found: { date, until: '', open: '17:30', start: '18:00', turn: '', title: 'サンプルライブ', auto: false, venue: '新宿BLAZE', pref: '東京都', price: '', kind: 'ライブ', ...more },
  src: { h, post: `https://x.com/${h}/status/${id}`, at: '2026-11-29T03:00:00.000Z', text: '12/5(土) サンプルライブ', ticket: 'https://t.livepocket.jp/e/s', link: '', pics: ['https://pbs.twimg.com/media/AbCdEf123456?format=jpg&name=small'] },
});
const state = () => ({
  accounts: [{ h: 'sample_idol', name: 'さんぷる', added: '2026-11-29' }, { h: 'Sample_Actor', name: '', added: '2026-11-30' }],
  cache: { sample_idol: { v: 6, at: 1000, tried: 1000, name: 'さんぷる', list: [item('sample_idol', '101', '2026-12-05')], state: '', pending: [{ id: '9' }] }, gone: { at: 5, list: [] } },
  edits: { '101:2026-12-05': { title: '直した題名', pref: '神奈川県', memo: 'メモ', at: 2000 }, '102:2026-12-06': { venue: '渋谷WWW', hidden: true, at: 2100 } },
  settings: { lang: 'en', weekStart: 'sun', holidays: 'jp', eve: true, morning: false, bogus: 1, pictures: false },
  gcal: { sent: { '101:2026-12-05': { at: 3000, sig: 'a|b' } }, later: { '102:2026-12-06': 3100 } },
});

test('a backup holds the favourites, what was read of them, the corrections, the settings and the calendar marks', () => {
  const file = pack(state(), Date.parse('2026-11-30T01:02:03Z'), '1.0.0');
  assert.deepEqual([file.format, file.version, file.exportedAt, file.app], [FORMAT, VERSION, '2026-11-30T01:02:03.000Z', '1.0.0']);
  assert.deepEqual(Object.keys(file.cache), ['sample_idol']);          // only what belongs to a favourite
  assert.equal('pending' in file.cache.sample_idol, false);            // pictures still to be read are read again
  assert.deepEqual(Object.keys(file.cache.sample_idol.list), ['srcs', 'items']);   // each post's words once
  assert.deepEqual(['bogus' in file.settings, 'pictures' in file.settings], [false, false]);   // no switch for pictures: they are always read
  const back = unpack(JSON.stringify(file));
  assert.equal(back.ok, true);
  assert.deepEqual(back.data.accounts, state().accounts);
  assert.deepEqual(back.data.cache.sample_idol.list, state().cache.sample_idol.list);
  assert.deepEqual(back.data.edits, state().edits);
  assert.deepEqual(back.data.settings, { lang: 'en', weekStart: 'sun', holidays: 'jp', eve: true, morning: false });
  assert.deepEqual(back.data.gcal, state().gcal);
});

test('a file that is not a backup is not read', () => {
  assert.deepEqual(unpack('not json'), { ok: false, why: 'notjson' });
  assert.deepEqual(unpack('{"accounts":[]}'), { ok: false, why: 'format' });
  assert.deepEqual(unpack('[1,2]'), { ok: false, why: 'format' });
  assert.deepEqual(unpack(JSON.stringify({ format: FORMAT, version: VERSION + 1 })), { ok: false, why: 'newer' });
  assert.deepEqual(unpack(JSON.stringify({ format: FORMAT })), { ok: false, why: 'newer' });
});

test('a file from outside may hold anything: only what has the right shape comes in', () => {
  const bad = {
    format: FORMAT, version: 1,
    accounts: [{ h: 'ok_name', name: 'x'.repeat(500) }, { h: 'bad name!' }, { h: 'OK_NAME' }, null, 'str', { h: '<script>' }],
    cache: {
      ok_name: { at: 'soon', list: [
        item('ok_name', '5', '2026-12-05', { open: '25:99x', start: 'evening', until: '2026-12-01' }),
        { found: { date: 'tomorrow', title: 'x' }, src: { h: 'ok_name' } },
        { found: { date: '2026-12-05', title: 'x' }, src: { h: 'ok_name', post: 'javascript:alert(1)', ticket: 'http://insecure.example', link: 'https://example.com/a b', pics: ['https://evil.example/x.jpg', 'https://pbs.twimg.com/profile_images/1/a.jpg'] } },
        'junk',
      ], state: 'weird' },
      stranger: { list: [item('stranger', '1', '2026-12-05')] },
    },
    edits: { '5:2026-12-05': { title: 'ok', open: 'late', date: 'x', pref: '月面', price: '¥1', extra: '<b>', at: 1 }, 'not a key': { title: 'x' }, '6:2026-12-06': 'junk', '7:2026-12-07': { pref: '', memo: 'あ'.repeat(3000), hidden: 1, at: 2 } },
    settings: { lang: 'fr', weekStart: 'mon', holidays: 'moon' },
    calendar: { sent: { '5:2026-12-05': { at: 'x' }, '6:2026-12-06': { at: 9, sig: 7 } }, later: 'junk' },
  };
  const { ok, data } = unpack(JSON.stringify(bad));
  assert.equal(ok, true);
  assert.deepEqual(data.accounts.map(a => a.h), ['ok_name']);
  assert.equal(data.accounts[0].name.length, 100);
  assert.deepEqual(Object.keys(data.cache), ['ok_name']);
  const [first, second] = data.cache.ok_name.list;
  assert.equal(data.cache.ok_name.list.length, 2);
  assert.deepEqual([first.found.open, first.found.start, first.found.until, data.cache.ok_name.at, data.cache.ok_name.state], ['', '', '', 0, '']);
  assert.deepEqual([second.src.post, second.src.ticket, second.src.link, second.src.pics], ['', '', '', []]);
  assert.deepEqual(Object.keys(data.edits), ['5:2026-12-05', '7:2026-12-07']);
  assert.deepEqual(data.edits['5:2026-12-05'], { at: 1, title: 'ok', open: '' });
  /* (when an event ends, corrected by hand: a time, or none) */
  assert.deepEqual(unpack(JSON.stringify({ format: FORMAT, version: 1, edits: { '6:2026-12-05': { at: 1, end: '20:30' }, '7:2026-12-05': { at: 1, end: 'late' }, '8:2026-12-05': { at: 1, end: 7 } } })).data.edits, { '6:2026-12-05': { at: 1, end: '20:30' }, '7:2026-12-05': { at: 1, end: '' } });
  /* a correction and "put away" go together: the one stays under the other */
  assert.deepEqual([data.edits['7:2026-12-07'].pref, [...data.edits['7:2026-12-07'].memo].length, data.edits['7:2026-12-07'].hidden], ['', 2000, true]);
  assert.deepEqual(data.settings, { weekStart: 'mon' });
  assert.deepEqual(data.gcal, { sent: { '6:2026-12-06': { at: 9, sig: '' } }, later: {} });
});

test('read back in: nothing here is lost, what is missing is added, the newer wins', () => {
  const mine = {
    accounts: [{ h: 'sample_idol', name: 'さんぷる', added: '2026-11-01' }],
    cache: { sample_idol: { at: 5000, list: [item('sample_idol', '200', '2026-12-20')] } },
    edits: { '101:2026-12-05': { title: 'ここで直した', at: 9000 } }, gcal: { sent: {}, later: {} },
  };
  const all = join(mine, unpack(JSON.stringify(pack(state()))).data);
  assert.deepEqual(all.accounts.map(a => a.h), ['sample_idol', 'Sample_Actor']);
  assert.deepEqual([all.added, all.corrections], [1, 1]);
  assert.equal(all.cache.sample_idol.at, 5000);                                  // read later here than in the file
  assert.equal(all.edits['101:2026-12-05'].title, 'ここで直した');                // corrected later here
  assert.equal(all.edits['102:2026-12-06'].hidden, true);
  assert.deepEqual(Object.keys(all.gcal.sent), ['101:2026-12-05']);
  /* The file's reading wins when it is the later one. */
  assert.equal(join({ accounts: mine.accounts, cache: { sample_idol: { at: 1, list: [] } } }, state()).cache.sample_idol.at, 1000);
  const many = { accounts: Array.from({ length: 150 }, (x, i) => ({ h: 'acc_' + i, name: '' })) };
  /* (The favourites have no limit: the owner, 2026-12-02. Every one of them comes in, once.) */
  assert.equal(join(mine, many).accounts.length, mine.accounts.length + 150);
  assert.equal(join(join(mine, many), many).accounts.length, mine.accounts.length + 150);
  assert.equal(unpack(JSON.stringify({ format: FORMAT, version: 1, accounts: [...many.accounts, ...many.accounts] })).data.accounts.length, 150);
});

test('a favourite put out of sight is kept so in a backup', () => {
  const file = { format: FORMAT, version: 1, accounts: [{ h: 'shown', name: 'A' }, { h: 'hidden_one', name: 'B', hidden: true }, { h: 'not_really', name: 'C', hidden: 'yes' }] };
  assert.deepEqual(unpack(JSON.stringify(file)).data.accounts.map(a => [a.h, a.hidden]), [['shown', undefined], ['hidden_one', true], ['not_really', undefined]]);
});

test("the reader's own name for a favourite is kept in a backup, emoji and all", () => {
  const file = { format: FORMAT, version: 1, accounts: [{ h: 'one', name: 'A', label: '  🌟ほしぞら✨ ' }, { h: 'two', name: 'B', label: '' }, { h: 'three', name: 'C', label: 7 }, { h: 'four', name: 'D', label: 'あ'.repeat(90) }] };
  const got = unpack(JSON.stringify(file)).data.accounts;
  assert.deepEqual(got.map(a => [a.h, a.name, a.label]).slice(0, 3), [['one', 'A', '🌟ほしぞら✨'], ['two', 'B', undefined], ['three', 'C', undefined]]);
  assert.equal([...got[3].label].length, 40);
});

test("an account of the reader's own is kept in a backup as one: never an account of X, its colour a hue", () => {
  const file = { format: FORMAT, version: 1, accounts: [
    { h: 'me_abc123', name: '  友だち\nバンド ', added: '2026-12-01', own: true, hue: 216, hidden: true },
    { h: 'of_x', name: 'X の人', own: 'yes', hue: 400 },
    { h: 'me_noname', name: '   ', own: true },
    { h: 'tinted', name: 'T', hue: 0 },
  ] };
  const got = unpack(JSON.stringify(file)).data.accounts;
  assert.deepEqual(got, [
    { h: 'me_abc123', name: '友だち バンド', added: '2026-12-01', hidden: true, own: true, hue: 216 },
    { h: 'of_x', name: 'X の人', added: '' },                                                     // only `true` makes an account the reader's own
    { h: 'tinted', name: 'T', added: '', hue: 0 },
  ]);
  /* It comes back with the favourites, and is written out again as it is. */
  const all = join({ accounts: [{ h: 'here', name: 'H', added: '2026-11-30' }] }, { accounts: got });
  assert.deepEqual(all.accounts.map(a => [a.h, !!a.own, a.hue]), [['here', false, undefined], ['me_abc123', true, 216], ['of_x', false, undefined], ['tinted', false, 0]]);
  assert.deepEqual(unpack(JSON.stringify(pack({ accounts: all.accounts }))).data.accounts[1], got[0]);
});

test('an event made one with another by hand is kept so in a backup: the mark names an announcement, or is none', () => {
  const file = { format: FORMAT, version: 1, accounts: [], edits: {
    '12:2026-12-23': { join: '11:2026-12-23', at: 5 }, '13:2026-12-23': { join: '<script>', title: '題名', at: 5 }, '14:2026-12-23': { join: 7, at: 5 }, '15:2026-12-23': { join: '11:2026-12-23', hidden: true, at: 5 } } };
  const got = unpack(JSON.stringify(file)).data.edits;
  assert.deepEqual(got, { '12:2026-12-23': { at: 5, join: '11:2026-12-23' }, '13:2026-12-23': { at: 5, title: '題名' }, '15:2026-12-23': { at: 5, hidden: true, join: '11:2026-12-23' } });
  assert.deepEqual(unpack(JSON.stringify(pack({ accounts: [], edits: got }))).data.edits, got);
});

test('groups among the favourites, and events parted by hand, are kept in a backup', () => {
  const file = { format: FORMAT, version: 1,
    accounts: [{ h: 'Group_A', name: 'G' }, { h: 'member_a', name: 'A', group: 'GROUP_A' }, { h: 'member_b', name: 'B', group: 'not a name' }, { h: 'member_c', name: 'C', group: 'member_c' }, { h: 'member_d', name: 'D', group: 7 }],
    edits: { '21:2026-12-05': { apart: true, at: 5 }, '22:2026-12-05': { apart: 'yes', at: 5 } } };
  const got = unpack(JSON.stringify(file)).data;
  assert.deepEqual(got.accounts.map(a => [a.h, a.group]), [['Group_A', undefined], ['member_a', 'group_a'], ['member_b', undefined], ['member_c', undefined], ['member_d', undefined]]);
  assert.deepEqual(got.edits, { '21:2026-12-05': { at: 5, apart: true } });
  assert.deepEqual(unpack(JSON.stringify(pack({ accounts: got.accounts, edits: got.edits }))).data.accounts[1].group, 'group_a');
  /* An account the reader took out of its group is not put back by itself: the mark is kept (it means nothing beside a group). */
  const out = unpack(JSON.stringify({ format: FORMAT, version: 1, accounts: [{ h: 'Group_A', name: 'G' }, { h: 'a', name: 'A', nogroup: true }, { h: 'b', name: 'B', nogroup: 'yes' }, { h: 'c', name: 'C', group: 'group_a', nogroup: true }] })).data;
  assert.deepEqual(out.accounts.map(a => [a.h, a.group, a.nogroup]), [['Group_A', undefined, undefined], ['a', undefined, true], ['b', undefined, undefined], ['c', 'group_a', undefined]]);
});

test('a file with more announcements for an account than the app keeps brings the later ones', () => {
  const it = n => ({ found: { date: '2026-12-05', title: 'イベント' + n }, src: { h: 'many', post: 'https://x.com/many/status/' + (1000 + n), at: '2026-11-01T00:00:00.000Z', text: '告知' + n } });
  const file = { format: FORMAT, version: 1, accounts: [{ h: 'many', name: 'M' }], cache: { many: { v: 6, at: 5, tried: 5, name: 'M', state: '', list: Array.from({ length: 405 }, (x, n) => it(n)) } } };
  const list = unpack(JSON.stringify(file)).data.cache.many.list;
  assert.deepEqual([list.length, list[0].found.title, list[399].found.title], [400, 'イベント5', 'イベント404']);
});

test("the photos chosen for favourites go into a backup and come back: small pictures only, of its accounts only", () => {
  const small = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==', other = 'data:image/jpeg;base64,/9j/2wBDAAYEBQ==';
  const state = { accounts: [{ h: 'Sample_Idol', name: 'A' }, { h: 'me_abc', name: 'B', own: true }], pics: { sample_idol: small, me_abc: other, gone: small } };
  const file = pack(state);
  assert.deepEqual(file.pics, { sample_idol: small, me_abc: other });                              // only the favourites' photos are written
  const got = unpack(JSON.stringify(file));
  assert.deepEqual(got.data.pics, { sample_idol: small, me_abc: other });
  /* A file from outside may hold anything: only a small JPEG made as a data: address comes in. */
  const odd = unpack(JSON.stringify({ format: FORMAT, version: 1, accounts: [{ h: 'one', name: 'A' }, { h: 'two', name: 'B' }, { h: 'three', name: 'C' }],
    pics: { one: 'https://pbs.twimg.com/media/abc.jpg', two: 'data:image/svg+xml;base64,PHN2Zz4=', three: small, four: small } }));
  assert.deepEqual(odd.data.pics, { three: small });
  assert.deepEqual(unpack(JSON.stringify({ format: FORMAT, version: 1, accounts: [{ h: 'one', name: 'A' }], pics: 'none' })).data.pics, {});
  /* Read in beside what is here: the photo here stays, a file brings one where there is none. */
  const all = join({ accounts: [{ h: 'sample_idol', name: 'A' }, { h: 'here', name: 'H' }], pics: { sample_idol: other } }, got.data);
  assert.deepEqual(all.pics, { sample_idol: other, me_abc: other });
});

test("the reader's own events go into a backup and come back, looked at piece by piece", () => {
  const mine = { id: '1733000000000', made: '2026-12-01', date: '2026-12-12', until: '', open: '18:00', start: '18:30', end: '20:30', title: '友だちのライブ', venue: '東京ドーム', pref: '東京都', memo: 'B列', h: 'sample_idol', at: 5 };
  const file = pack({ accounts: [], own: [mine] }, 0);
  assert.deepEqual(file.own, [mine]);
  assert.deepEqual(unpack(JSON.stringify(file)).data.own, [mine]);
  const odd = { ...file, own: [mine, { ...mine, id: 'x' }, { title: 'no day' }, 'words', null] };
  assert.deepEqual(unpack(JSON.stringify(odd)).data.own.map(o => o.id), ['1733000000000']);
  assert.deepEqual(unpack(JSON.stringify({ format: FORMAT, version: 1 })).data.own, []);           // an older backup has none
  /* Joined with what is here: each once, the later writing of it. */
  assert.deepEqual(join({ own: [mine] }, { own: [{ ...mine, title: '書き直した', at: 9 }, { ...mine, id: '2', title: 'べつの予定' }] }).own.map(o => o.title), ['書き直した', 'べつの予定']);
});

test('the settings the device may hold', () => {
  assert.deepEqual(settingsFrom({ lang: 'en', pictures: true, morning: 'yes', eve: true }), { lang: 'en', eve: true });
  /* When a reminder comes: one of the days offered and a time of day, or it is left out. */
  assert.deepEqual(settingsFrom({ eveDays: 3, eveAt: '07:15', morningDays: 0, morningAt: '23:59' }), { eveDays: 3, eveAt: '07:15', morningDays: 0, morningAt: '23:59' });
  assert.deepEqual(settingsFrom({ eveDays: 5, eveAt: '7:15', morningDays: '1', morningAt: '24:00' }), {});
  assert.deepEqual(settingsFrom(null), {});
  assert.deepEqual(settingsFrom([1]), {});
});
