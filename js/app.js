import { planningYear, todayInUAE, toDate, toDay, weekday } from './holidays.js';
import { plan, STYLES, WEEKENDS } from './planner.js';
import { breakName, dayName, fullDay, isExpected, leaveText, monthName, planText, plural, range, toICS } from './format.js';

const $ = (id) => document.getElementById(id);
const KEY = 'jisr';
const today = todayInUAE();
const firstYear = planningYear(today);
const years = [firstYear, firstYear + 1, firstYear + 2];

// The link wins over the saved choice. A year that is over falls back to the current plan.
function readState() {
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* storage is optional */ }
  raw = { ...raw, ...Object.fromEntries(new URLSearchParams(location.search)) };
  const leave = Number.parseInt(raw.leave, 10);
  return {
    year: years.includes(Number(raw.year)) ? Number(raw.year) : firstYear,
    leave: Number.isNaN(leave) ? 10 : Math.min(30, Math.max(0, leave)),
    style: Object.hasOwn(STYLES, raw.style) ? raw.style : 'week',
    weekend: Object.hasOwn(WEEKENDS, raw.weekend) ? raw.weekend : 'sat-sun',
  };
}
const state = readState();
let current;

function shareUrl() {
  const url = new URL(location.href);
  url.search = new URLSearchParams(state);
  url.hash = '';
  return url.href;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage is optional */ }
  try { history.replaceState(null, '', shareUrl() + location.hash); } catch { /* blocked in some frames */ }
}

const dayClass = ({ type, holiday }) =>
  type === 'holiday' ? `holiday${holiday.status === 'expected' ? ' expected' : ''}` : type === 'weekend' ? 'weekend in' : 'leave';

function card(b, best) {
  const strip = b.days.map((d) => `<i class="${dayClass(d)}"><small>${dayName(d.day)[0]}</small>${toDate(d.day).getUTCDate()}</i>`).join('');
  const cost = b.leave.length ? `for ${plural(b.leave.length, 'leave day')}` : 'for free';
  return `<li>
    <div class="top"><div><h3>${breakName(b, current.year)}</h3><p class="when">${range(b.start, b.end)}</p></div>${b === best ? '<span class="tag">Best value</span>' : ''}</div>
    <p class="sum"><b>${b.length}</b><span>days off ${cost}</span></p>
    <div class="strip" aria-hidden="true">${strip}</div>
    <p>${b.leave.length ? `Take ${leaveText(b.leave)}.` : 'No leave needed.'}${isExpected(b) ? ' Holiday dates are expected.' : ''}</p>
  </li>`;
}

function month(year, m, inBreak) {
  const first = toDay(year, m, 1);
  const last = toDay(year, m + 1, 1) - 1;
  const cells = Array((weekday(first) + 6) % 7).fill('<td></td>');
  for (let n = first; n <= last; n++) {
    const planned = inBreak.get(n);
    const holiday = current.byDay.get(n);
    let cls = '';
    let label = '';
    if (holiday) {
      cls = dayClass({ type: 'holiday', holiday });
      label = `${holiday.name}${holiday.status === 'expected' ? ' (expected)' : ''}`;
    } else if (planned) {
      cls = dayClass(planned);
      label = planned.type === 'leave' ? 'Take leave' : 'Weekend in a break';
    } else if (current.isWeekend(n)) cls = 'weekend';
    if (n < today) cls += ' past';
    if (n === today) cls += ' today';
    cells.push(`<td class="${cls}"${label ? ` title="${label}"` : ''}>${n - first + 1}${label ? `<span class="sr">, ${label}</span>` : ''}</td>`);
  }
  while (cells.length % 7) cells.push('<td></td>');
  const rows = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(`<tr>${cells.slice(i, i + 7).join('')}</tr>`);
  const heads = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<th scope="col" abbr="${d}">${d.slice(0, 2)}</th>`).join('');
  return `<table><caption>${monthName(first)}</caption><thead><tr>${heads}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

function listItem(h) {
  const status = h.days.at(-1) < today ? 'Passed'
    : h.source ? `<a href="${h.source}">Confirmed</a>`
    : h.status === 'expected' ? 'Expected' : 'Set by law';
  return `<li><span class="date">${range(h.days[0], h.days.at(-1))}</span><span class="name">${h.name}</span><span class="status${status === 'Expected' ? ' expected' : ''}">${status}</span></li>`;
}

function render() {
  const { year, leave, style, weekend } = state;
  current = plan({ year, budget: leave, style, weekend, from: today });
  const { breaks, used, unused, total } = current;

  $('budget').value = leave;
  $('budget-out').value = leave;
  $('less').disabled = leave === 0;
  $('more').disabled = leave === 30;
  for (const input of document.querySelectorAll('.seg input')) input.checked = String(state[input.name]) === input.value;

  $('headline').textContent = !total ? 'No breaks left to plan.'
    : used ? `${plural(used, 'leave day')} ${used === 1 ? 'becomes' : 'become'} ${total} days off.`
    : `${total} days off, no leave needed.`;
  $('lead').textContent = total
    ? `That's ${plural(breaks.length, 'break')} in the UAE in ${year}, counting weekends and public holidays. You just need to pick the right dates.`
    : `There are no more breaks to plan in ${year} with these choices. Try another year.`;

  $('breaks-title').textContent = `Your ${breaks.length === 1 ? 'break' : `${breaks.length} breaks`} in ${year}`;
  $('breaks-note').textContent = unused && total
    ? `${plural(unused, 'leave day')} to spare. Spend ${unused === 1 ? 'it' : 'them'} any time, or allow longer breaks to use more.` : '';
  const ratio = (b) => (b.leave.length ? b.length / b.leave.length : 0);
  const best = breaks.reduce((a, b) => (ratio(b) > (a ? ratio(a) : 0) ? b : a), null);
  $('cards').innerHTML = breaks.map((b) => card(b, best)).join('') || '<li class="empty">No breaks match these choices.</li>';

  const inBreak = new Map(breaks.flatMap((b) => b.days.map((d) => [d.day, d])));
  $('calendar-title').textContent = `${year} at a glance`;
  $('months').innerHTML = Array.from({ length: 12 }, (_, i) => month(year, i + 1, inBreak)).join('');

  $('holidays-title').textContent = `UAE public holidays in ${year}`;
  $('list').innerHTML = current.holidays.map(listItem).join('');
}

function update(change) {
  Object.assign(state, change);
  render();
  save();
}

let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 3000);
}

$('years').innerHTML = years.map((y) => `<label><input type="radio" name="year" id="year-${y}" value="${y}"><span>${y}</span></label>`).join('');
$('controls').addEventListener('submit', (e) => e.preventDefault());
$('controls').addEventListener('input', ({ target }) => {
  if (target.id === 'budget') update({ leave: Number(target.value) });
  else update({ [target.name]: target.name === 'year' ? Number(target.value) : target.value });
});
$('less').addEventListener('click', () => update({ leave: Math.max(0, state.leave - 1) }));
$('more').addEventListener('click', () => update({ leave: Math.min(30, state.leave + 1) }));

$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(planText(current, framed ? '' : shareUrl()));
    toast('Plan copied');
  } catch { toast("Couldn't copy. Your browser blocked it."); }
});
// Sandboxed previews block downloads, so don't offer one there.
const framed = window.self !== window.top;
$('ics').hidden = framed;
$('ics').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([toICS(current)], { type: 'text/calendar' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `jisr-${state.year}.ics` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Calendar file saved');
});

render();
const lastHoliday = plan({ year: firstYear, budget: 0 }).holidays.at(-1).days.at(-1);
$('reset').textContent = `Jisr resets itself every year. After ${fullDay(lastHoliday)}, it moves on to ${firstYear + 1}.`;

// A tab left open past the reset picks up the new day when the visitor comes back.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && todayInUAE() !== today) location.reload();
});
