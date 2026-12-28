// Turns plans into words, plain text and calendar files.
import { iso, toDate } from './holidays.js';

const fmt = (options) => {
  const f = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' });
  return (n) => f.format(toDate(n)).replace(',', '');
};
export const dayName = fmt({ weekday: 'short' });
export const longDay = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
export const fullDay = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const monthName = fmt({ month: 'long' });

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const range = (a, b) => (a === b ? longDay(a) : `${longDay(a)} to ${longDay(b)}`);

const NEXT_NEW_YEAR = (b, year) => b.holidays.some((h) => h.id === 'new-year' && toDate(h.days[0]).getUTCFullYear() !== year);
export function breakName(b, year) {
  if (NEXT_NEW_YEAR(b, year)) return `New Year ${year + 1}`;
  return b.holidays.map((h) => h.name).join(' + ');
}
export const isExpected = (b) => b.holidays.some((h) => h.status === 'expected');

/** Joins neighbouring leave days: "Mon 17 May to Fri 21 May, Mon 24 May". */
export function leaveText(days) {
  const groups = [];
  for (const n of days) {
    if (groups.at(-1)?.at(-1) === n - 1) groups.at(-1).push(n);
    else groups.push([n]);
  }
  return groups.map((g) => range(g[0], g.at(-1))).join(', ');
}

export function planText(p, url) {
  const lines = p.breaks.map((b) => {
    const leave = b.leave.length ? `take ${leaveText(b.leave)}` : 'no leave needed';
    return `${breakName(b, p.year)}: ${range(b.start, b.end)}, ${b.length} days off, ${leave}${isExpected(b) ? ' (expected dates)' : ''}`;
  });
  return [`My UAE time off in ${p.year}: ${plural(p.used, 'leave day')}, ${p.total} days off`, ...lines, url]
    .filter(Boolean).join('\n');
}

const escapeText = (s) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
// RFC 5545 limits a line to 75 octets. All our text is ASCII.
const fold = (line) => line.match(/.{1,74}/g).join('\r\n ');

export function toICS(p, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
  const date = (n) => iso(n).replaceAll('-', '');
  const events = p.breaks.flatMap((b) => [
    'BEGIN:VEVENT',
    `UID:${date(b.start)}-${date(b.end)}@jisr`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${date(b.start)}`,
    `DTEND;VALUE=DATE:${date(b.end + 1)}`,
    `SUMMARY:${escapeText(`Time off: ${breakName(b, p.year)}`)}`,
    `DESCRIPTION:${escapeText(
      (b.leave.length ? `Take leave: ${leaveText(b.leave)}.` : 'No leave needed.') +
      (isExpected(b) ? '\nExpected dates. Check the official announcement.' : ''))}`,
    `STATUS:${isExpected(b) ? 'TENTATIVE' : 'CONFIRMED'}`,
    'TRANSP:OPAQUE',
    'END:VEVENT',
  ]);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Jisr//UAE holiday planner//EN', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR', '']
    .map((l) => (l ? fold(l) : l)).join('\r\n');
}
