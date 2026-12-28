# Jisr جسر

Jisr means "bridge" in Arabic. It's a one-page site that shows people in the UAE where to put their leave days so they join up with public holidays.

With 10 leave days in 2027, the best plan uses 8 of them and gives 30 days off across four breaks.

## Run it

There is nothing to install or build.

```bash
npm start
```

Then open http://localhost:4173. Run the tests with `npm test` (Node 22 or later).

To deploy, serve this folder from any static host.

## How the yearly reset works

- Islamic holidays are calculated with the browser's Umm al-Qura calendar, so future years need no data entry. They are marked "Expected" because the UAE confirms them by moon sighting.
- When the last holiday of the year is over, usually 3 December, the page moves on to the next year. It uses UAE time.

## When dates are announced

Add the official dates to `js/confirmed.js`. They replace the calculated ones and show as "Confirmed" with a link to the source. Do the same when the Cabinet moves a holiday to make a long weekend.

```js
2027: {
  'eid-al-fitr': {
    dates: ['2027-03-09', '2027-03-10', '2027-03-11'],
    source: 'https://...',
  },
},
```

## How it picks breaks

`js/planner.js` compares every way of joining weekends and holidays with leave. It keeps the set with the most days off that fits the leave budget and the longest break allowed. Every break includes a public holiday and lasts at least three days.

## Brand

- Colours: the UAE flag, softened. Red `#c4273b` for holidays and the bridge, green `#1f7a54` for leave, on white with a pale desert sky. Dark mode has its own set. All of them are variables at the top of `style.css`.
- Type: Alexandria, which covers Latin and Arabic. It is hosted in `fonts/` under the SIL Open Font License.
- Mark: a bridge arch, after Sheikh Zayed Bridge in Abu Dhabi.
