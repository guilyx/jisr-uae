// UAE public holidays for any year, under Cabinet Resolution No. 27 of 2024.
// Days are integers (days since 1970-01-01, UTC) so no time zone can shift them.
import { CONFIRMED } from './confirmed.js';

const DAY = 864e5;
export const toDay = (y, m, d) => Date.UTC(y, m - 1, d) / DAY;
export const parseDay = (iso) => Date.parse(`${iso}T00:00:00Z`) / DAY;
export const toDate = (n) => new Date(n * DAY);
export const iso = (n) => toDate(n).toISOString().slice(0, 10);
export const weekday = (n) => toDate(n).getUTCDay();
export const yearOf = (n) => toDate(n).getUTCFullYear();

/** Today's date in the UAE, wherever the visitor is. */
export function todayInUAE(now = new Date()) {
  // UAE is UTC+4 all year.
  return Math.floor((now.getTime() + 4 * 36e5) / DAY);
}

const hijriFormat = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
  day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC',
});
export function hijri(n) {
  const p = Object.fromEntries(hijriFormat.formatToParts(toDate(n)).map((x) => [x.type, x.value]));
  return { d: Number(p.day), m: Number(p.month) };
}

export const NAMES = {
  'new-year': "New Year's Day",
  'eid-al-fitr': 'Eid Al Fitr',
  'eid-al-adha': 'Arafah Day and Eid Al Adha',
  'islamic-new-year': 'Islamic New Year',
  'prophet-birthday': "Prophet's Birthday",
  'national-day': 'National Day (Eid Al Etihad)',
};
const FIXED = new Set(['new-year', 'national-day']);

function islamicId({ d, m }) {
  if (m === 9 && d === 30) return 'eid-al-fitr'; // a 30th day of Ramadan joins the Eid holiday
  if (m === 10 && d <= 3) return 'eid-al-fitr';
  if (m === 12 && d >= 9 && d <= 12) return 'eid-al-adha';
  if (m === 1 && d === 1) return 'islamic-new-year';
  if (m === 3 && d === 12) return 'prophet-birthday';
  return null;
}

/**
 * Holidays that fall in `year`, oldest first.
 * status: 'confirmed' (announced), 'fixed' (set by law), 'expected' (moon sighting pending).
 */
export function holidaysFor(year, confirmed = CONFIRMED) {
  const found = [];
  const add = (id, day) => {
    const last = found.findLast((h) => h.id === id);
    // An Islamic holiday can fall twice in one year, so only join neighbouring days.
    if (last && day - last.days.at(-1) === 1) last.days.push(day);
    else found.push({ id, name: NAMES[id], days: [day], status: FIXED.has(id) ? 'fixed' : 'expected' });
  };
  for (let n = toDay(year, 1, 1); n <= toDay(year, 12, 31); n++) {
    const md = iso(n).slice(5);
    if (md === '01-01') add('new-year', n);
    if (md === '12-02' || md === '12-03') add('national-day', n);
    const id = islamicId(hijri(n));
    if (id) add(id, n);
  }
  const official = confirmed[year] ?? {};
  const kept = found.filter((h) => !official[h.id]);
  for (const [id, { dates, source }] of Object.entries(official)) {
    kept.push({ id, name: NAMES[id], days: dates.map(parseDay), status: 'confirmed', source });
  }
  return kept.sort((a, b) => a.days[0] - b.days[0]);
}

/** The yearly reset: once this year's last holiday is over, plan the next year. */
export function planningYear(today) {
  const y = yearOf(today);
  return holidaysFor(y).some((h) => h.days.at(-1) >= today) ? y : y + 1;
}
