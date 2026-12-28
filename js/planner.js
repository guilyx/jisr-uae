// Finds the best way to spend a leave budget around public holidays.
import { holidaysFor, toDay, weekday, yearOf } from './holidays.js';

export const WEEKENDS = { 'sat-sun': [6, 0], 'fri-sun': [5, 6, 0], sun: [0] };
export const STYLES = { short: 6, week: 9, big: 16 };
const MIN_BREAK = 3;

/**
 * Splits the year into runs of days that are already off, then joins neighbouring
 * runs by spending leave on the working days between them. Dynamic programming picks
 * the set of breaks with the most days off that fits the budget. On a tie it
 * spends less leave.
 */
export function plan({ year, budget, weekend = 'sat-sun', style = 'week', from = -Infinity }) {
  const off = WEEKENDS[weekend];
  const maxLength = STYLES[style];
  const holidays = holidaysFor(year);
  const nextNewYear = holidaysFor(year + 1).find((h) => h.id === 'new-year');
  const byDay = new Map();
  for (const h of [...holidays, nextNewYear]) {
    // Two holidays can share a day. The first one names it.
    for (const d of h.days) if (!byDay.has(d)) byDay.set(d, h);
  }
  const isWeekend = (n) => off.includes(weekday(n));
  const isOff = (n) => isWeekend(n) || byDay.has(n);

  const runs = [];
  for (let n = toDay(year, 1, 1) - 7; n <= toDay(year, 12, 31) + 7; n++) {
    if (!isOff(n)) continue;
    if (runs.at(-1)?.end === n - 1) runs.at(-1).end = n;
    else runs.push({ start: n, end: n });
  }

  const makeBreak = (i, j) => {
    const start = runs[i].start;
    const end = runs[j].end;
    const days = [];
    const leave = [];
    const inBreak = new Set();
    for (let n = start; n <= end; n++) {
      const h = byDay.get(n);
      if (h) {
        days.push({ day: n, type: 'holiday', holiday: h });
        if (!isWeekend(n)) inBreak.add(h);
      } else if (isWeekend(n)) days.push({ day: n, type: 'weekend' });
      else {
        days.push({ day: n, type: 'leave' });
        leave.push(n);
      }
    }
    return { start, end, days, leave, length: days.length, holidays: [...inBreak] };
  };

  const options = runs.map((run, i) => {
    const list = [];
    if (run.start < from) return list;
    for (let j = i; j < runs.length && runs[j].end - run.start < maxLength; j++) {
      const b = makeBreak(i, j);
      if (b.leave.length > budget || b.leave.some((n) => yearOf(n) !== year)) break;
      const earned = b.holidays.some((h) => h !== nextNewYear) || (b.holidays.length && b.leave.length);
      if (b.length >= MIN_BREAK && earned) list.push({ b, next: j + 1 });
    }
    return list;
  });

  // best[i][k]: best result using runs i onwards with k leave days left.
  const best = Array.from({ length: runs.length + 1 }, () => new Array(budget + 1).fill(null));
  best[runs.length].fill({ score: 0 });
  for (let i = runs.length - 1; i >= 0; i--) {
    for (let k = 0; k <= budget; k++) {
      let top = { score: best[i + 1][k].score, rest: best[i + 1][k] };
      for (const { b, next } of options[i]) {
        const rest = best[next][k - b.leave.length];
        if (!rest) continue;
        const score = b.length * 1000 - b.leave.length + rest.score;
        if (score > top.score) top = { score, b, rest };
      }
      best[i][k] = top;
    }
  }
  const breaks = [];
  for (let node = best[0][budget]; node; node = node.rest) if (node.b) breaks.push(node.b);

  const used = breaks.reduce((s, b) => s + b.leave.length, 0);
  return {
    year, holidays, breaks, used, byDay, isWeekend,
    unused: budget - used,
    total: breaks.reduce((s, b) => s + b.length, 0),
  };
}
