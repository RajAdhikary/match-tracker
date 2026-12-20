import { DAY, addDays, localDate, zoned } from './time.mjs';

const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');

/** RFC 5545: lines are at most 75 bytes, continued with a leading space. */
export function fold(line) {
  const parts = []; let cur = '', size = 0;
  for (const ch of line) {
    const n = Buffer.byteLength(ch);
    if (size + n > 74) { parts.push(cur); cur = ''; size = 0; }
    cur += ch; size += n;
  }
  return [...parts, cur].join('\r\n ');
}

const alarm = (minutes, text) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(text)}`,
  `TRIGGER:-PT${minutes}M`, 'END:VALARM'];

const emoji = (s) => (s.sport === 'cricket' ? '🏏' : '🎾');

export function buildCalendar(list, cfg, now) {
  const tz = cfg.timezone, a = cfg.alerts;
  const time = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: 'numeric', minute: '2-digit' });
  const day = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short' });
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//match-tracker//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:Cricket & tennis', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'];
  const add = (uid, when, summary, extra, alarms) => lines.push('BEGIN:VEVENT', `UID:${uid}@match-tracker`,
    `DTSTAMP:${stamp(now)}`, ...when, `SUMMARY:${esc(summary)}`, ...extra, ...alarms.flat(), 'END:VEVENT');

  for (const s of list) {
    const begins = s.date ? zoned(s.date, '00:00', tz) : s.start;
    const eve = zoned(addDays(s.date ?? localDate(s.start, tz), -1), a.eveningBefore, tz);
    const name = `${emoji(s)} ${s.title}`;
    const alarms = [];
    if (s.day === 1) alarms.push(alarm(Math.round((begins - eve) / 6e4), `Tomorrow: ${name}`));
    if (!s.date) alarms.push(alarm(a.minutesBefore, `In ${a.minutesBefore} minutes: ${name}`));
    const notes = [`${s.stage} · ${s.event}`, s.why, s.tv && `US TV: ${s.tv}`,
      s.date ? 'Start time not announced yet.' : s.sport === 'tennis' ? 'Start time depends on earlier matches on the same court.' : '', s.url];
    add(s.uid,
      s.date ? [`DTSTART;VALUE=DATE:${s.date.replaceAll('-', '')}`, `DTEND;VALUE=DATE:${addDays(s.date, 1).replaceAll('-', '')}`, 'TRANSP:TRANSPARENT']
        : [`DTSTART:${stamp(s.start)}`, `DTEND:${stamp(s.end)}`],
      `${name} (${s.sport === 'cricket' ? s.stage : s.event})`,
      [`LOCATION:${esc(s.venue)}`, `DESCRIPTION:${esc(notes.filter(Boolean).join('\n'))}`, `URL:${s.url}`], alarms);
  }

  const digest = (uid, from, to, title) => {
    const inside = list.filter((s) => {
      const t = s.date ? zoned(s.date, '12:00', tz) : s.start;
      return t >= from && t < to;
    });
    if (!inside.length) return;
    const text = inside.map((s) => `${s.date ? `${day.format(Date.parse(s.date))}, time TBC` : time.format(s.start)}: ${emoji(s)} ${s.title} (${s.stage})`).join('\n');
    add(uid, [`DTSTART:${stamp(from)}`, `DTEND:${stamp(from + 15 * 6e4)}`, 'TRANSP:TRANSPARENT'],
      `${title}: ${inside.length} ${inside.length === 1 ? 'match' : 'matches'}`, [`DESCRIPTION:${esc(text)}`],
      [alarm(0, `${title}\n${text}`)]);
  };
  const today = localDate(now, tz);
  for (let i = 0; i < 14; i++) {
    const d = addDays(today, i);
    digest(`day-${d}`, zoned(d, a.morningDigest, tz), zoned(addDays(d, 1), a.morningDigest, tz), '📋 Today');
    if (new Date(d).getUTCDay() === 0) {
      digest(`week-${d}`, zoned(d, a.weeklyPreview, tz), zoned(addDays(d, 7), a.weeklyPreview, tz), '🗓 Week ahead');
    }
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
