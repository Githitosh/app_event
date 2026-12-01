/* Which reminders the phone is asked to give. The events are made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, idOf, DAYS_BEFORE, isClock } from '../src/lib/reminders.mjs';

const ev = (id, date, more = {}) => ({ id, date, until: '', title: 'サンプル', ...more });
const at = iso => Date.parse(iso);

/* As the app starts with: the evening before at 20:00, and the morning of the day at 8:00. */
const EVE = { kind: 'eve', days: 1, time: '20:00' }, MORNING = { kind: 'morning', days: 0, time: '08:00' };

test('the evening before and the morning of the day, in Japan time, soonest first', () => {
  const list = plan([ev('b', '2026-12-06'), ev('a', '2026-12-05')], { when: [EVE, MORNING], now: at('2026-12-01T00:00:00Z') });
  assert.deepEqual(list.map(r => [r.event.id, r.kind, r.days, new Date(r.at).toISOString()]), [
    ['a', 'eve', 1, '2026-12-04T11:00:00.000Z'], ['a', 'morning', 0, '2026-12-04T23:00:00.000Z'],
    ['b', 'eve', 1, '2026-12-05T11:00:00.000Z'], ['b', 'morning', 0, '2026-12-05T23:00:00.000Z'],
  ]);
});

test('the reader chooses the day and the time of each reminder', () => {
  const events = [ev('a', '2026-12-12')], now = at('2026-12-01T00:00:00Z');
  const when = (days, time) => plan(events, { when: [{ kind: 'eve', days, time }], now }).map(r => [r.days, new Date(r.at).toISOString()]);
  assert.deepEqual(when(7, '09:30'), [[7, '2026-12-05T00:30:00.000Z']]);            // a week before, 9:30 in Japan
  assert.deepEqual(when(3, '21:15'), [[3, '2026-12-09T12:15:00.000Z']]);
  assert.deepEqual(when(0, '00:00'), [[0, '2026-12-11T15:00:00.000Z']]);            // the first minute of the day itself
  assert.deepEqual(when(0, '23:59'), [[0, '2026-12-12T14:59:00.000Z']]);
  /* The number of a reminder is the event's and the reminder's own, whatever day and time were chosen:
     a reminder moved is the same reminder to the phone. */
  const id = (days, time) => plan(events, { when: [{ kind: 'eve', days, time }], now })[0].id;
  assert.equal(id(1, '20:00'), id(3, '07:00'));
  assert.equal(id(1, '20:00'), idOf('a|eve'));
  /* Two reminders set to the same moment are one; what is not a day or a time plans nothing. */
  assert.equal(plan(events, { when: [{ kind: 'eve', days: 1, time: '08:00' }, { kind: 'morning', days: 1, time: '08:00' }], now }).length, 1);
  for (const bad of [{ kind: 'eve', days: 1, time: '' }, { kind: 'eve', days: 1, time: '25:00' }, { kind: 'eve', days: -1, time: '08:00' }, { kind: 'eve', days: 1.5, time: '08:00' }, { kind: 'eve', time: '08:00' }, null]) {
    assert.deepEqual(plan(events, { when: [bad], now }), []);
  }
  assert.deepEqual(DAYS_BEFORE, [0, 1, 2, 3, 7]);
  assert.deepEqual(['08:00', '23:59', '8:00', '24:00', '', null, 800].map(isClock), [true, true, false, false, false, false, false]);
});

test('a reminder whose time has passed is left out; only the reminders turned on are planned', () => {
  const events = [ev('a', '2026-12-05')];
  assert.deepEqual(plan(events, { when: [EVE, MORNING], now: at('2026-12-04T12:00:00Z') }).map(r => r.kind), ['morning']);
  assert.deepEqual(plan(events, { when: [EVE, MORNING], now: at('2026-12-05T00:00:00Z') }), []);
  assert.deepEqual(plan(events, { when: [EVE], now: at('2026-12-01T00:00:00Z') }).map(r => r.kind), ['eve']);
  assert.deepEqual(plan(events, { when: [], now: at('2026-12-01T00:00:00Z') }), []);
  assert.deepEqual(plan(events, { now: at('2026-12-01T00:00:00Z') }), []);
  assert.deepEqual(plan([{ id: 'x' }, null, ev('y', 'soon')], { when: [EVE], now: 0 }), []);
});

test('a run of several days is reminded of on its first day only', () => {
  const list = plan([ev('run', '2026-12-05', { until: '2026-12-14' })], { when: [MORNING], now: at('2026-12-01T00:00:00Z') });
  assert.deepEqual(list.map(r => new Date(r.at).toISOString()), ['2026-12-04T23:00:00.000Z']);
});

test('the phone keeps a limited number: the nearest ones', () => {
  const events = Array.from({ length: 80 }, (x, i) => ev('e' + i, `2027-01-${String((i % 28) + 1).padStart(2, '0')}`));
  const list = plan(events, { when: [EVE, MORNING], now: at('2026-12-01T00:00:00Z'), most: 48 });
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
