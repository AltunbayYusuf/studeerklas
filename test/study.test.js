import test from 'node:test';
import assert from 'node:assert/strict';
import * as s from '../src/study.js';
import * as i from '../src/items.js';
import { botsAt } from '../src/bots.js';

const T = new Date(2026, 11, 23, 15, 0).getTime(), MIN = 60_000;
const fresh = (goal = 25) => ({ coins: 0, total: 0, days: {}, subjects: {}, owned: {}, medals: {}, cheered: 0, dayGoal: 60, session: s.start({ room: 'klas', goal, how: 'lezen', subject: '' }, T) });

test('elke minuut is een munt, ook als er vaak tussendoor wordt bewaard', () => {
  const state = fresh();
  for (let t = 0; t <= 10 * 60; t += 7) s.bank(state, T + t * 1000);
  s.bank(state, T + 10 * MIN);
  assert.equal(state.coins, 10);
  assert.equal(state.total, 600);
});
test('een gehaald doel geeft een bonus en telt niet verder', () => {
  const state = fresh(25);
  const result = s.finish(state, T + 300 * MIN);
  assert.deepEqual(result, { seconds: 1500, coins: 30, bonus: 5, reached: true });
  assert.equal(state.coins, 30);
  assert.equal(state.session, null);
});
test('pauze telt niet mee', () => {
  const state = fresh();
  s.pause(state.session, T + 5 * MIN);
  s.pause(state.session, T + 6 * MIN);
  s.resume(state.session, T + 60 * MIN);
  assert.equal(s.elapsed(state.session, T + 61 * MIN), 360);
});
test('vrij studeren stopt na vier uur', () => assert.equal(s.elapsed(fresh(0).session, T + 900 * MIN), 4 * 3600));
test('een nieuwe dag en week beginnen op nul, met maandag als eerste dag', () => {
  const p = { name: 'a', total: 50, day: { k: s.dayKey(T), s: 50 }, week: { k: s.weekKey(T), s: 50 }, on: null };
  assert.equal(s.timeOf(p, 'day', T), 50);
  assert.equal(s.timeOf(p, 'day', T + 24 * 60 * MIN), 0);
  assert.equal(s.timeOf(p, 'week', T + 24 * 60 * MIN), 50);
  assert.equal(s.timeOf(p, 'week', T + 5 * 24 * 60 * MIN), 0);
  assert.equal(s.weekKey(T), '2026-12-21');
});
test('de ranglijst telt een lopende sessie één keer', () => {
  const on = { room: 'klas', since: T, done: 0, banked: 120, goal: 25 };
  const p = { name: 'a', total: 120, on, seen: T + 2 * MIN };
  assert.equal(s.timeOf(p, 'total', T + 3 * MIN), 180);
  assert.equal(s.timeOf(p, 'total', T + 60 * MIN), 120);
});
test('een reeks telt dagen vanaf tien minuten, en vandaag mag nog leeg zijn', () => {
  const day = (back) => s.dayKey(T - back * 24 * 60 * MIN);
  const days = { [day(1)]: 700, [day(2)]: 600, [day(3)]: 599, [day(4)]: 900 };
  assert.equal(s.streak(days, T), 2);
  assert.equal(s.streak({ ...days, [day(0)]: 600 }, T), 3);
  assert.equal(s.streak({}, T), 0);
  assert.deepEqual(s.lastWeek(days, T).map(({ seconds }) => seconds), [0, 0, 900, 599, 600, 700, 0]);
});
test('medailles en het dagdoel betalen één keer uit', () => {
  const state = fresh(90);
  s.finish(state, T + 90 * MIN);
  const before = state.coins, won = s.rewards(state, T + 90 * MIN);
  assert.deepEqual(won.medals.map(({ id }) => id), ['start', 'uur']);
  assert.equal(won.goal, true);
  assert.equal(state.coins, before + 30 + s.DAY_BONUS);
  assert.deepEqual(s.rewards(state, T + 91 * MIN), { medals: [], goal: false });
  assert.deepEqual(state.subjects, { 'Zonder vak': 5400 });
});
test('na een bericht is de chat vijf minuten dicht', () => {
  assert.equal(s.chatWait(0, T), 0);
  assert.equal(s.chatWait(T, T + 1000), 299);
  assert.equal(s.chatWait(T, T + s.CHAT_GAP), 0);
});
test('stoelen zijn uniek en wie zit blijft zitten', () => {
  const ids = [...'abcdefghijkl'];
  const seats = s.seatPeople(ids, 12);
  assert.equal(new Set(seats.values()).size, 12);
  const next = s.seatPeople(['c', 'z', 'a'], 12, seats);
  assert.equal(next.get('c'), seats.get('c'));
  assert.equal(s.seatPeople([...ids, 'm'], 12).size, 12);
});
test('meubels passen binnen de muren en niet op elkaar', () => {
  const bed = { id: 'huis-bed', x: 0, z: 0, r: 0 };
  assert.equal(i.fits([bed], { id: 'huis-plant', x: 1, z: 2, r: 0 }), false);
  assert.equal(i.fits([bed], { id: 'huis-tapijt', x: 0, z: 0, r: 0 }), true);
  assert.equal(i.fits([], { ...bed, x: 5 }), false);
  assert.equal(i.firstPlace([bed], 'huis-plant').x, 2);
});
test('rommel van een ander wordt opgeschoond', () => {
  assert.deepEqual(i.cleanLook({ skin: 99, hat: '<b>', hair: 'hat-pet' }), i.START_LOOK);
  assert.deepEqual(i.cleanHome({ items: [{ id: 'x' }, { id: 'huis-bed', x: 0.5, z: 0 }] }).items, []);
});
test('bots hebben geldige kleren', () => {
  for (const bot of botsAt(T)) assert.deepEqual(i.cleanLook(bot.look), bot.look);
});
