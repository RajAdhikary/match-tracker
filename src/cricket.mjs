import { DAY, HOUR } from './time.mjs';

/** Turn one ESPN cricket event (either endpoint's shape) into a match, or null if not followed. */
export function cricketMatch(e, league, cfg) {
  const c = e.competitions?.[0] ?? e;
  const sides = (c.competitors ?? []).map((x) => ({
    id: String(x.team?.id ?? x.id), name: x.team?.displayName ?? x.displayName ?? x.name ?? 'TBC',
  }));
  const kind = c.class ?? e.class ?? {};
  const isInternational = Number(kind.internationalClassId) > 0;
  const team = sides.find((s) => cfg.teams[s.id]);
  const category = cfg.leagues[league.id] ?? (isInternational && team ? cfg.teams[team.id] : null);
  if (!category) return null;

  const start = Date.parse(e.date);
  const format = /test/i.test(kind.eventType ?? kind.generalClassCard ?? '') ? 'Test'
    : /odi|one-day/i.test(`${kind.eventType} ${kind.generalClassCard}`) ? 'ODI' : 'T20';
  // ESPN's endDate for a Test is the day after the last scheduled day.
  const span = Math.round((Date.parse((e.endDate ?? e.date).slice(0, 10)) - Date.parse(e.date.slice(0, 10))) / DAY);
  const status = e.fullStatus?.type ?? c.status?.type ?? e.status?.type ?? {};
  const label = (c.description ?? e.description ?? '').split(',')[0].replace(/\s*\((D\/N|N)\)/, '');
  const short = (s) => (category === 'WPL' ? s.replace(/ Women$/, '') : s);
  const tbc = (s) => (/^tb[acd]$/i.test(s) ? 'TBC' : s);
  return {
    id: `c${e.id}`, sport: 'cricket', category, src: `c:${e.date.slice(0, 10)}`, series: String(league.id),
    title: sides.map((s) => tbc(short(s.name))).join(' v '),
    stage: label, event: league.name.replace(/\s+\d{4}(\/\d+)?$/, ''),
    venue: c.venue?.fullName ?? e.location ?? '',
    start, timeKnown: (c.timeValid ?? e.timeValid) !== false,
    days: format === 'Test' ? Math.min(Math.max(span, 1), 6) : 1,
    length: { Test: 7.5, ODI: 8, T20: 4 }[format] * HOUR,
    done: status.state === 'post' || e.status === 'post',
    url: e.links?.[0]?.href ?? `https://www.espn.in/cricket/series/${league.id}/game/${e.id}`,
  };
}
