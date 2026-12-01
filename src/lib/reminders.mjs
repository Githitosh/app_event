/* reminders.mjs: which reminders the phone should give, for the events the app knows. No network.

   The app asks the phone itself to show a notice at a time (a local notification): nothing is sent to
   anybody, and it comes with the phone in flight mode. Here only the plan is made; app/native.mjs hands
   it to the phone.

     plan(events, opt) → [{ id, at, kind, days, event }]   soonest first, `most` at most
       opt.when     [{ kind, days, time }]   one for each reminder the reader turned on: `days` days before
                                             the event's day (0: on the day itself), at `time` ('HH:MM').
                                             The reader chooses both in the settings (the owner asked for
                                             it, 2026-12-01); `kind` tells the reminders apart.
       opt.now      ms             (reminders whose time has passed are left out)
       opt.most     how many the phone is asked to keep (an iPhone keeps 64 at most; the nearest are kept)

   Times are Japan time, as the events are. A run of several days is reminded of on its first day. */

const DAY = 86400e3, JST = 9 * 3600e3;
const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;
/* What the reader can choose: how many days before the event's day, and a time of day. */
export const DAYS_BEFORE = [0, 1, 2, 3, 7];
export const isClock = v => typeof v === 'string' && CLOCK.test(v);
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
    const taken = new Set();
    for (const w of opt.when || []) {
      const days = w ? Number(w.days) : NaN;
      const at = Number.isInteger(days) && days >= 0 && isClock(w.time) ? moment(e.date, w.time) - days * DAY : NaN;
      /* Two reminders set to the same moment are one. */
      if (!(at > now) || taken.has(at)) continue;
      taken.add(at);
      out.push({ id: idOf(e.id + '|' + w.kind), at, kind: w.kind, days, event: e });
    }
  }
  return out.sort((a, b) => a.at - b.at || a.id - b.id).slice(0, most);
}
