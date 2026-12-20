import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cricketMatch } from '../src/cricket.mjs';
import { tennisMatches } from '../src/tennis.mjs';
import { mergePrevious } from '../src/fetch.mjs';
import { sessions } from '../src/sessions.mjs';
import { buildCalendar, fold } from '../src/ics.mjs';
import { zoned } from '../src/time.mjs';

const cfg = JSON.parse(readFileSync(new URL('../config.json', import.meta.url)));
const now = Date.parse('2027-01-10T12:00Z');
const game = (o = {}, ids = ['6', '2'], intl = '1') => ({
  id: '1', date: '2027-01-21T04:00Z', endDate: '2027-01-26T23:59Z', timeValid: true, description: '1st Test, at Nagpur',
  competitors: ids.map((id) => ({ id, displayName: 'T' + id })), class: { internationalClassId: intl, eventType: 'Test' }, status: 'pre', ...o,
});
const tour = { id: '24281', name: 'Australia tour of India 2026/27' };

test('cricket: follows senior India and the leagues, not A teams or warm-ups', () => {
  assert.equal(cricketMatch(game(), tour, cfg.cricket).category, 'India men');
  assert.equal(cricketMatch(game({}, ['3328', '1812']), tour, cfg.cricket).category, 'India women');
  assert.equal(cricketMatch(game({}, ['99', '2']), tour, cfg.cricket), null);
  assert.equal(cricketMatch(game({}, ['6', '2'], '0'), tour, cfg.cricket), null);
  assert.equal(cricketMatch(game({}, ['7', '8'], '0'), { id: '8048', name: 'Indian Premier League' }, cfg.cricket).category, 'IPL');
});

test('a Test has five days, and loses the rest if it ends early', () => {
  const m = cricketMatch(game(), tour, cfg.cricket);
  assert.equal(sessions([m], now).length, 5);
  assert.equal(sessions([{ ...m, done: true }], Date.parse('2027-01-23T13:00Z')).length, 3);
});

const top = { atp: new Map([['a', 1], ['b', 10], ['c', 11]]), wta: new Map() };
const comp = (round, players, o = {}) => ({
  id: Math.random().toString(36).slice(2), date: '2027-01-31T05:00Z', timeValid: false, round: { displayName: round },
  status: { type: { name: 'STATUS_SCHEDULED', state: 'pre' } },
  competitors: players.map((p) => ({ id: p, athlete: { displayName: p === '-' ? 'TBD' : p, id: p } })), ...o,
});
const event = (id, major, comps) => ({ id: `${id}-2027`, name: 'Event', major, groupings: [{ grouping: { slug: 'mens-singles' }, competitions: comps }] });
const cancelled = { status: { type: { name: 'STATUS_CANCELED', state: 'post' } } };

test('tennis: rounds, big events and top-10 clashes', () => {
  const run = (...a) => tennisMatches(event(...a), top, cfg.tennis, now).map((m) => m.why);
  assert.deepEqual(run('154', true, [comp('Round 4', ['a', 'c']), comp('Quarterfinal', ['a', 'c'])]), ['Grand Slam']);
  assert.deepEqual(run('411', false, [comp('Quarterfinal', ['a', 'c']), comp('Semifinal', ['a', 'c'])]), ['Big event']);
  assert.deepEqual(run('999', false, [comp('Final', ['a', 'c']), comp('Round 2', ['a', 'b'])]), ['Top-10 clash']);
});

test('tennis: undecided "cancelled" finals stay, real cancellations go, placeholders merge', () => {
  const run = (comps) => tennisMatches(event('154', true, comps), top, cfg.tennis, now);
  assert.equal(run([comp('Final', ['-', '-'], cancelled)])[0].done, false);
  assert.equal(run([comp('Final', ['a', 'b'], cancelled)]).length, 0);
  assert.equal(run(Array.from({ length: 4 }, () => comp('Quarterfinal', ['-', '-']))).length, 1);
});

test('a failed source keeps known matches; an answering source can remove them', () => {
  const m = cricketMatch(game(), tour, cfg.cricket);
  assert.equal(mergePrevious([], [m], new Set(), now).length, 1);
  assert.equal(mergePrevious([], [m], new Set([m.src]), now).length, 0);
  assert.equal(mergePrevious([{ ...m, title: 'new' }], [m], new Set(), now)[0].title, 'new');
});

test('local times follow daylight saving', () => {
  assert.equal(zoned('2027-01-10', '19:00', 'America/New_York'), Date.parse('2027-01-11T00:00Z'));
  assert.equal(zoned('2027-07-10', '19:00', 'America/New_York'), Date.parse('2027-07-10T23:00Z'));
});

test('calendar: alert timings, digests, all-day dates and line length', () => {
  const list = sessions([cricketMatch(game(), tour, cfg.cricket),
    ...tennisMatches(event('154', true, [comp('Final', ['-', '-'])]), top, cfg.tennis, now)], now);
  const ics = buildCalendar(list, cfg, now), flat = ics.replace(/\r\n /g, '');
  // 04:00Z is 11 PM ET on 20 Jan, so the evening before is 7 PM on the 19th: 28 hours.
  assert.match(flat, /TRIGGER:-PT1680M/);
  assert.equal(flat.match(/TRIGGER:-PT30M/g).length, 5);
  assert.match(flat, /DTSTART;VALUE=DATE:20270131/);
  assert.match(flat, /TRIGGER:-PT300M/);
  assert.match(flat, /UID:day-2027-01-20@/);
  assert.match(flat, /UID:week-2027-01-17@/);
  assert.ok(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
  assert.equal(fold('é'.repeat(60)).replace(/\r\n /g, ''), 'é'.repeat(60));
});
