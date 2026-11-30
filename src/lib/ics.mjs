/* ics.mjs: events as a calendar file (iCalendar, RFC 5545). No network: only the letters of the file.

   The link of calendar.mjs needs Google's page, so it needs a connection. A calendar file needs none:
   it is made on the device and handed to the phone's own calendar (which may keep it in Google
   Calendar, iCloud or anywhere the reader set up), or kept as a file. One event or many.

   Times are told as moments (…Z), so no table of time zones is needed; an event with no time, or a run
   of several days, is told as whole days. The UID of an event stays the same each time, so a calendar
   that is given the file again brings its entry up to date instead of making a second one. */
import { when, describe, place } from './calendar.mjs';
import { memoOf } from './merge.mjs';

const esc = s => String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[;,]/g, c => '\\' + c);
const stamp = t => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '');
const compact = iso => iso.replace(/-/g, '');
const bytes = c => { const n = c.codePointAt(0); return n < 0x80 ? 1 : n < 0x800 ? 2 : n < 0x10000 ? 3 : 4; };
/* A line is 75 bytes at most; a longer one goes on in lines that begin with a space. A letter of several
   bytes is never cut in two. */
export function fold(line) {
  const out = [];
  let now = '', size = 0;
  for (const c of line) {
    const n = bytes(c);
    if (size + n > (out.length ? 74 : 75)) { out.push(now); now = ''; size = 0; }
    now += c; size += n;
  }
  out.push(now);
  return out.join('\r\n ');
}
const https = u => (/^https:\/\/[^\s"'<>]+$/i.test(String(u || '')) ? String(u) : '');

/* events: as merge.mjs makes them. opt: { nameOf, labels (calendar.mjs LABELS[lang]), now, name } */
export function icsOf(events, opt = {}) {
  const made = stamp(opt.now == null ? Date.now() : opt.now);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Githitosh//Event Book//JA', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  if (opt.name) lines.push('X-WR-CALNAME:' + esc(opt.name));
  for (const e of events || []) {
    if (!e || !/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) continue;
    const w = when(e), url = https((e.acts || []).map(a => a.post).find(Boolean)) || https(e.link) || https(e.ticket);
    lines.push('BEGIN:VEVENT', `UID:${esc(e.id || 'event')}-${compact(e.date)}@eventbook.githitosh.github.io`, 'DTSTAMP:' + made);
    if (w.allDay) lines.push('DTSTART;VALUE=DATE:' + compact(w.start), 'DTEND;VALUE=DATE:' + compact(w.end));
    else lines.push('DTSTART:' + stamp(w.start), 'DTEND:' + stamp(w.end));
    lines.push('SUMMARY:' + esc(e.title));
    if (place(e)) lines.push('LOCATION:' + esc(place(e)));
    /* The memo whole: a file, unlike a link's address, has room for it. */
    lines.push('DESCRIPTION:' + esc(describe(e, opt.nameOf, memoOf(e, opt.nameOf), opt.labels)));
    if (url) lines.push('URL:' + url);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
