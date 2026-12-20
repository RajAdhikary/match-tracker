export const DAY = 864e5;
export const HOUR = 36e5;

/** Calendar date (YYYY-MM-DD) of an instant in a time zone. */
export const localDate = (ms, tz) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);

export const addDays = (date, n) => new Date(Date.parse(date + 'T00:00Z') + n * DAY).toISOString().slice(0, 10);

/** Instant at which a wall-clock time occurs in a time zone (DST-aware). */
export function zoned(date, hhmm, tz) {
  const want = Date.parse(`${date}T${hhmm}:00Z`);
  const offset = (ms) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
    }).formatToParts(ms).map((x) => [x.type, +x.value]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ms;
  };
  const guess = want - offset(want);
  return want - offset(guess);
}
