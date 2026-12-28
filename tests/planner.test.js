import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holidaysFor, iso, parseDay, planningYear, todayInUAE } from '../js/holidays.js';
import { plan, STYLES } from '../js/planner.js';
import { planText, toICS } from '../js/format.js';

const dates = (year, id) => holidaysFor(year, {}).filter((h) => h.id === id).map((h) => h.days.map(iso));

test('calculated Islamic dates match known years', () => {
  assert.deepEqual(dates(2025, 'eid-al-fitr'), [['2025-03-30', '2025-03-31', '2025-04-01']]);
  assert.equal(dates(2024, 'eid-al-fitr')[0][1], '2024-04-10');
  assert.equal(dates(2025, 'eid-al-adha')[0][0], '2025-06-05');
  assert.equal(dates(2027, 'eid-al-fitr')[0][0], '2027-03-09');
});

test('a 30th day of Ramadan joins Eid Al Fitr', () => {
  assert.equal(dates(2024, 'eid-al-fitr')[0].length, 4);
});

test('an Islamic holiday can fall twice in one year', () => {
  assert.equal(dates(2033, 'eid-al-fitr').length, 2);
});

test('announced dates replace calculated ones', () => {
  const official = { 2028: { 'prophet-birthday': { dates: ['2028-08-04'], source: 'x' } } };
  const found = holidaysFor(2028, official).filter((h) => h.id === 'prophet-birthday');
  assert.deepEqual(found.map((h) => [h.days.map(iso), h.status]), [[['2028-08-04'], 'confirmed']]);
});

test('resets to the next year once the last holiday is over', () => {
  assert.equal(planningYear(parseDay('2027-01-01')), 2027);
  assert.equal(planningYear(parseDay('2027-12-03')), 2027);
  assert.equal(planningYear(parseDay('2027-12-04')), 2028);
});

test('today follows UAE time', () => {
  assert.equal(iso(todayInUAE(new Date('2026-12-31T20:00:00Z'))), '2027-01-01');
  assert.equal(iso(todayInUAE(new Date('2026-12-31T19:59:00Z'))), '2026-12-31');
});

test('best 2027 plan with 10 leave days', () => {
  const p = plan({ year: 2027, budget: 10 });
  assert.equal(p.used, 8);
  assert.equal(p.total, 30);
  assert.deepEqual(p.breaks[1].leave.map(iso), ['2027-03-08', '2027-03-12']);
});

test('every plan obeys its rules, and more leave never gives less time off', () => {
  for (let year = 2027; year <= 2040; year++) {
    for (const weekend of ['sat-sun', 'fri-sun', 'sun']) {
      for (const style of Object.keys(STYLES)) {
        let previous = 0;
        for (let budget = 0; budget <= 30; budget += 3) {
          const p = plan({ year, budget, weekend, style });
          assert.ok(p.used <= budget);
          assert.ok(p.total >= previous);
          previous = p.total;
          p.breaks.forEach((b, i) => {
            assert.ok(b.length >= 3 && b.length <= STYLES[style]);
            assert.ok(b.holidays.length > 0);
            assert.ok(b.leave.every((n) => iso(n).startsWith(String(year))));
            if (i) assert.ok(b.start > p.breaks[i - 1].end + 1);
          });
        }
      }
    }
  }
});

test('breaks that already started are left out', () => {
  const p = plan({ year: 2027, budget: 10, from: parseDay('2027-04-01') });
  assert.ok(p.breaks.every((b) => iso(b.start) >= '2027-04-01'));
});

test('exports', () => {
  const p = plan({ year: 2027, budget: 10 });
  const ics = toICS(p, new Date('2026-12-28T00:00:00Z'));
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 4);
  assert.match(ics, /DTSTART;VALUE=DATE:20270306\r\nDTEND;VALUE=DATE:20270315/);
  assert.match(ics, /DTSTAMP:20261228T000000Z/);
  assert.ok(ics.split('\r\n').every((l) => l.length <= 75));
  assert.match(planText(p, ''), /8 leave days, 30 days off/);
});
