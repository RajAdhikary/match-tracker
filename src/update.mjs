import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fetchAll, mergePrevious } from './fetch.mjs';
import { sessions } from './sessions.mjs';
import { buildCalendar } from './ics.mjs';

const at = (p) => new URL(`../${p}`, import.meta.url);
const cfg = JSON.parse(await readFile(at('config.json'), 'utf8'));
const previous = JSON.parse(await readFile(at('data/matches.json'), 'utf8').catch((e) => {
  if (e.code === 'ENOENT') return '[]';
  throw e;
}));

const now = Date.now();
const { matches: found, ok, problems } = await fetchAll(cfg, previous, now);
for (const p of problems) console.warn('warning:', p);
const answered = (prefix) => [...ok].some((k) => k.startsWith(prefix));
if (!answered('c:') && !answered('t:')) {
  console.error('No schedule source answered. Nothing was changed.');
  process.exit(1);
}

const matches = mergePrevious(found, previous, ok, now);
const list = sessions(matches, now);
const upcoming = list.filter((s) => !s.done && (s.date ? s.start + 864e5 : s.end) > now);
const missing = [!answered('c:') && 'cricket', !answered('t:') && 'tennis'].filter(Boolean);

await mkdir(at('public/'), { recursive: true });
const page = (await readFile(at('src/page.html'), 'utf8')).replace('/*DATA*/null', () =>
  JSON.stringify({ updated: now, missing, sessions: upcoming }).replace(/</g, '\\u003c'));
await writeFile(at('public/index.html'), page);
await writeFile(at('public/calendar.ics'), buildCalendar(list, cfg, now));
await writeFile(at('data/matches.json'), JSON.stringify(matches, null, 1) + '\n');
console.log(`${upcoming.length} upcoming entries from ${matches.length} matches; ${problems.length} warnings.`);
