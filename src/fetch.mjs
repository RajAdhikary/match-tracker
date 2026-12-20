import { cricketMatch } from './cricket.mjs';
import { tennisMatches } from './tennis.mjs';
import { DAY } from './time.mjs';

const SITE = 'https://site.api.espn.com/apis/site/v2/sports';
const CRICKET_DAY = 'https://site.api.espn.com/apis/personalized/v2/scoreboard/header?sport=cricket&region=in&lang=en&dates=';
const CRICKET_WINDOW = 42; // the all-cricket listing stops working about 40 days ahead
const REQUIRED_WINDOW = 30; // failures nearer than this are worth reporting
const TENNIS_WINDOW = 60;

async function getJson(url) {
  let error;
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (r.ok) return await r.json();
      error = `HTTP ${r.status}`;
    } catch (e) { error = e.message; }
  }
  throw new Error(`${error}: ${url}`);
}

async function pool(items, fn, size = 6) {
  let i = 0;
  await Promise.all(Array.from({ length: size }, async () => { while (i < items.length) await fn(items[i++]); }));
}

const ymd = (ms) => new Date(ms).toISOString().slice(0, 10);

/** Returns matches found, which sources answered, and any problems. */
export async function fetchAll(cfg, previous, now) {
  const matches = new Map(), ok = new Set(), problems = [];
  const series = new Map(Object.keys(cfg.cricket.leagues).map((id) => [id, null]));
  for (const m of previous) if (m.series) series.set(m.series, null);
  const addCricket = (e, league) => {
    const m = cricketMatch(e, league, cfg.cricket);
    if (m) { matches.set(m.id, m); series.set(m.series, null); }
  };

  const cricket = async () => {
    const days = Array.from({ length: CRICKET_WINDOW + 1 }, (_, i) => ymd(now + (i - 1) * DAY));
    await pool(days, async (d) => {
      try {
        const j = await getJson(CRICKET_DAY + d.replaceAll('-', ''));
        for (const l of j.sports?.[0]?.leagues ?? []) for (const e of l.events ?? []) addCricket(e, l);
        ok.add(`c:${d}`);
      } catch (e) { if (Date.parse(d) < now + REQUIRED_WINDOW * DAY) problems.push(`Cricket ${d}: ${e.message}`); }
    });
    // Later dates of series we follow.
    const later = [];
    await pool([...series.keys()], async (id) => {
      try {
        const j = await getJson(`${SITE}/cricket/${id}/scoreboard`);
        for (const c of j.leagues?.[0]?.calendar ?? []) {
          const d = c.slice(0, 10);
          if (Date.parse(d) > now && !ok.has(`c:${d}`)) later.push([id, d]);
        }
      } catch (e) { problems.push(`Cricket series ${id}: ${e.message}`); }
    });
    await pool(later, async ([id, d]) => {
      try {
        const j = await getJson(`${SITE}/cricket/${id}/scoreboard?dates=${d.replaceAll('-', '')}`);
        for (const e of j.events ?? []) addCricket(e, { id, name: j.leagues[0].name });
      } catch (e) { problems.push(`Cricket series ${id} on ${d}: ${e.message}`); }
    });
  };

  const tennis = async () => {
    const top = {};
    try {
      for (const tour of ['atp', 'wta']) {
        const j = await getJson(`${SITE}/tennis/${tour}/rankings`);
        top[tour] = new Map(j.rankings[0].ranks.map((r) => [String(r.athlete.id), r.current]));
      }
    } catch (e) { problems.push(`Tennis rankings: ${e.message}`); return; }
    const jobs = [];
    for (const tour of ['atp', 'wta']) for (let i = 0; i <= TENNIS_WINDOW; i += 4) jobs.push([tour, ymd(now + i * DAY)]);
    await pool(jobs, async ([tour, d]) => {
      try {
        const j = await getJson(`${SITE}/tennis/${tour}/scoreboard?dates=${d.replaceAll('-', '')}`);
        for (const ev of j.events ?? []) {
          if (ok.has(`t:${ev.id}`)) continue;
          ok.add(`t:${ev.id}`);
          for (const m of tennisMatches(ev, top, cfg.tennis, now)) matches.set(m.id, m);
        }
      } catch (e) { problems.push(`Tennis ${tour} ${d}: ${e.message}`); }
    });
  };

  await Promise.all([cricket(), tennis()]);
  return { matches: [...matches.values()], ok, problems };
}

/** Keep earlier matches whose source did not answer, plus recent history; let answered sources win. */
export function mergePrevious(found, previous, ok, now) {
  const ids = new Set(found.map((m) => m.id));
  const end = (m) => m.start + (m.days - 1) * DAY + (m.timeKnown ? m.length : DAY);
  const kept = previous.filter((m) => !ids.has(m.id) && end(m) > now - 14 * DAY
    && (end(m) < now ? !/TBC|to be decided/.test(m.title + m.stage) : !ok.has(m.src)));
  return [...found, ...kept].sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
}
