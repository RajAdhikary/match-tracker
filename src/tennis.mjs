import { HOUR } from './time.mjs';

const PLURAL = { Quarterfinal: 'quarterfinals', Semifinal: 'semifinals', Final: 'final' };

/** Followed singles matches in one ESPN tournament. `top` maps atp/wta to a Map of athlete id -> ranking. */
export function tennisMatches(ev, top, cfg, now) {
  const out = new Map();
  const eventId = ev.id.split('-')[0];
  for (const g of ev.groupings ?? []) {
    const tour = { 'mens-singles': 'atp', 'womens-singles': 'wta' }[g.grouping.slug];
    if (!tour) continue;
    const who = tour === 'atp' ? 'Men’s' : 'Women’s';
    const big = cfg.bigEvents[tour][eventId];
    for (const c of g.competitions) {
      const round = c.round?.displayName ?? '';
      const players = c.competitors.map((x) => ({
        id: String(x.athlete?.id ?? x.id), name: x.athlete?.displayName ?? 'TBD',
      }));
      const known = players.map((p) => p.name !== 'TBD');
      const ranks = players.map((p, i) => (known[i] ? top[tour].get(p.id) : undefined));
      const rivalry = ranks.length === 2 && ranks.every((r) => r && r <= cfg.rivalryTopN);
      const why = ev.major && cfg.slamRounds.includes(round) ? 'Grand Slam'
        : big && cfg.bigEventRounds.includes(round) ? 'Big event'
        : rivalry ? 'Top-10 clash' : null;
      if (!why) continue;

      const start = Date.parse(c.date);
      const undecided = !known.some(Boolean);
      // ESPN flags some future, undecided matches as cancelled; only trust that once players are known.
      if (c.status.type.name === 'STATUS_CANCELED' && !undecided) continue;
      const done = c.status.type.state === 'post' && !(undecided && start > now);
      if (done && undecided) continue;
      const timeKnown = c.timeValid !== false;
      const merge = undecided && !timeKnown;
      const id = merge ? `t${ev.id}-${tour}-${round}-${c.date.slice(0, 10)}`.replace(/\s/g, '') : `t${ev.id}-${c.id}`;
      out.set(id, {
        id, sport: 'tennis', category: 'Tennis', src: `t:${ev.id}`,
        title: undecided ? `${who} ${merge ? PLURAL[round] ?? round.toLowerCase() : round.toLowerCase()}`
          : players.map((p, i) => p.name + (ranks[i] ? ` (${ranks[i]})` : '')).join(' v '),
        stage: undecided ? 'Players to be decided' : `${who} ${round.toLowerCase()}`,
        event: big ?? ev.name, venue: [c.venue?.court, c.venue?.fullName].filter(Boolean).join(', '),
        why, tv: c.broadcast || '', start, timeKnown, days: 1,
        length: (ev.major && tour === 'atp' ? 4 : 2.5) * HOUR, done,
        url: `https://www.espn.com/tennis/scoreboard/tournament/_/eventId/${ev.id}`,
      });
    }
  }
  return [...out.values()];
}
