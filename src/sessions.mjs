import { DAY, localDate } from './time.mjs';

const SOURCE_TZ = 'America/New_York'; // ESPN writes "date only" values as midnight US Eastern

/** One entry per day of play, so a Test becomes five. */
export function sessions(matches, now) {
  const out = [];
  for (const m of matches) {
    for (let d = 0; d < m.days; d++) {
      const start = m.start + d * DAY;
      if (m.done && start > now) continue; // finished early
      out.push({
        ...m, uid: m.days > 1 ? `${m.id}-d${d + 1}` : m.id, day: d + 1,
        stage: m.days > 1 ? `${m.stage}, day ${d + 1}` : m.stage,
        start, end: start + m.length,
        date: m.timeKnown ? null : m.sport === 'tennis' ? localDate(start, SOURCE_TZ) : new Date(start).toISOString().slice(0, 10),
      });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}
