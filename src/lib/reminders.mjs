/* reminders.mjs: which reminders the phone should give, for the events the app knows. No network.

   The app asks the phone itself to show a notice at a time (a local notification): nothing is sent to
   anybody, and it comes with the phone in flight mode. Here only the plan is made; app/native.mjs hands
   it to the phone.

     plan(events, opt) → [{ id, at, kind, event }]   soonest first, `most` at most
       opt.eve      'HH:MM' | ''   the evening before the event's day
       opt.morning  'HH:MM' | ''   the morning of the event's day
       opt.now      ms             (reminders whose time has passed are left out)
       opt.most     how many the phone is asked to keep (an iPhone keeps 64 at most; the nearest are kept)

   Times are Japan time, as the events are. A run of several days is reminded of on its first day. */

const DAY = 86400e3, JST = 9 * 3600e3;
const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;
/* The moment of a time of day on a day in Japan. */
const moment = (day, time) => { const m = CLOCK.exec(time); return m ? Date.parse(day + 'T00:00:00Z') - JST + (Number(m[1]) * 60 + Number(m[2])) * 60e3 : NaN; };
/* A number of its own for each reminder, the same each time (the phone tells its notices apart by it). */
export function idOf(key) {
  let n = 2166136261;
  for (const c of String(key)) n = Math.imul(n ^ c.codePointAt(0), 16777619) >>> 0;
  return (n % 2147483000) + 1;
}

export function plan(events, opt = {}) {
  const now = opt.now == null ? Date.now() : opt.now, most = opt.most || 48;
  const out = [];
  for (const e of events || []) {
    if (!e || !/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) continue;
    const eve = opt.eve ? moment(e.date, opt.eve) - DAY : NaN, morning = opt.morning ? moment(e.date, opt.morning) : NaN;
    if (eve > now) out.push({ id: idOf(e.id + '|eve'), at: eve, kind: 'eve', event: e });
    if (morning > now) out.push({ id: idOf(e.id + '|morning'), at: morning, kind: 'morning', event: e });
  }
  return out.sort((a, b) => a.at - b.at || a.id - b.id).slice(0, most);
}
