/* Which reminders the phone is asked to give. The events are made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, idOf } from '../src/lib/reminders.mjs';

const ev = (id, date, more = {}) => ({ id, date, until: '', title: 'サンプル', ...more });
const at = iso => Date.parse(iso);

test('the evening before and the morning of the day, in Japan time, soonest first', () => {
  const list = plan([ev('b', '2026-12-06'), ev('a', '2026-12-05')], { eve: '20:00', morning: '08:00', now: at('2026-12-01T00:00:00Z') });
  assert.deepEqual(list.map(r => [r.event.id, r.kind, new Date(r.at).toISOString()]), [
    ['a', 'eve', '2026-12-04T11:00:00.000Z'], ['a', 'morning', '2026-12-04T23:00:00.000Z'],
    ['b', 'eve', '2026-12-05T11:00:00.000Z'], ['b', 'morning', '2026-12-05T23:00:00.000Z'],
  ]);
});

test('a reminder whose time has passed is left out; only the kinds turned on are planned', () => {
  const events = [ev('a', '2026-12-05')];
  assert.deepEqual(plan(events, { eve: '20:00', morning: '08:00', now: at('2026-12-04T12:00:00Z') }).map(r => r.kind), ['morning']);
  assert.deepEqual(plan(events, { eve: '20:00', morning: '08:00', now: at('2026-12-05T00:00:00Z') }), []);
  assert.deepEqual(plan(events, { eve: '20:00', morning: '', now: at('2026-12-01T00:00:00Z') }).map(r => r.kind), ['eve']);
  assert.deepEqual(plan(events, { now: at('2026-12-01T00:00:00Z') }), []);
  assert.deepEqual(plan([{ id: 'x' }, null, ev('y', 'soon')], { eve: '20:00', now: 0 }), []);
});

test('a run of several days is reminded of on its first day only', () => {
  const list = plan([ev('run', '2026-12-05', { until: '2026-12-14' })], { morning: '08:00', now: at('2026-12-01T00:00:00Z') });
  assert.deepEqual(list.map(r => new Date(r.at).toISOString()), ['2026-12-04T23:00:00.000Z']);
});

test('the phone keeps a limited number: the nearest ones', () => {
  const events = Array.from({ length: 80 }, (x, i) => ev('e' + i, `2027-01-${String((i % 28) + 1).padStart(2, '0')}`));
  const list = plan(events, { eve: '20:00', morning: '08:00', now: at('2026-12-01T00:00:00Z'), most: 48 });
  assert.equal(list.length, 48);
  assert.ok(list.every((r, i) => !i || list[i - 1].at <= r.at));
  assert.ok(Math.max(...list.map(r => r.at)) < at('2027-01-10T00:00:00Z'));
});

test('each reminder has a number of its own, the same each time, that the phone can take', () => {
  const ids = ['a|eve', 'a|morning', 'b|eve', 'ab12cd34|eve'].map(idOf);
  assert.equal(new Set(ids).size, 4);
  assert.deepEqual(ids, ['a|eve', 'a|morning', 'b|eve', 'ab12cd34|eve'].map(idOf));
  for (const id of ids) assert.ok(Number.isInteger(id) && id > 0 && id < 2 ** 31);
});
