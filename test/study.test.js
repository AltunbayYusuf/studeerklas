import test from 'node:test';
import assert from 'node:assert/strict';
import * as s from '../src/study.js';
import * as i from '../src/items.js';
import { route, walkAt, length, SPEED, SIT } from '../src/walk.js';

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
  assert.deepEqual(result, { seconds: 1500, coins: 30, bonus: 5, together: 0, reached: true });
  assert.equal(state.coins, 30);
  assert.equal(state.session, null);
});
test('na een half uur pauze ben je uit de klas, ook als je app dicht is', () => {
  const state = fresh();
  s.pause(state.session, T + 5 * MIN);
  assert.equal(s.pauseLeft(state.session, T + 15 * MIN), 1200);
  assert.equal(s.pauseLeft(state.session, T + 35 * MIN), 0);
  const person = { on: { ...state.session, since: state.session.pausedAt, pause: true }, seen: T + 5 * MIN };
  assert.equal(s.isHere(person, T + 34 * MIN), true);
  assert.equal(s.isHere(person, T + 35 * MIN), false);
  s.resume(state.session, T + 20 * MIN);
  assert.equal(state.session.pausedAt, null);
});
test('elk aantal minuten mag, en een langer doel geeft nooit minder extra', () => {
  assert.deepEqual([25, 50, 90, 180].map(s.goalBonus), [5, 15, 30, 60]);
  for (let goal = 1; goal <= s.MAX_GOAL; goal++) assert.ok(s.goalBonus(goal) >= s.goalBonus(goal - 1));
  assert.deepEqual(['37', '0', '', '9999', '12.4', 'x'].map(s.cleanGoal), [37, 1, 1, 480, 12, 1]);
  const state = fresh(37);
  assert.equal(s.finish(state, T + 60 * MIN).seconds, 37 * 60);
});
test('samen studeren levert meer munten op, maar niet meer tijd', () => {
  assert.deepEqual([0, 1, 2, 3, 5, 9].map(s.boost), [1, 1, 1.25, 1.5, 2, 2]);
  const state = fresh(0);
  for (let t = 7; t <= 20 * 60; t += 7) s.bank(state, T + t * 1000, 2);
  s.bank(state, T + 20 * MIN, 2);
  assert.equal(state.coins, 25);
  assert.equal(state.total, 1200);
  for (let n = 21; n <= 30; n++) s.bank(state, T + n * MIN); // de ander is weg
  assert.deepEqual(s.finish(state, T + 30 * MIN), { seconds: 1800, coins: 35, bonus: 0, together: 5, reached: false });
});
test('een vroege vogel studeert in de ochtend, niet in de nacht', () => {
  for (const [hour, early] of [[1, undefined], [4, undefined], [6, true], [9, undefined]]) {
    const at = new Date(2026, 11, 23, hour, 10).getTime(), state = fresh();
    state.session.since = at;
    s.bank(state, at + MIN);
    assert.equal(state.early, early);
  }
});
test('na een lang gat telt de multiplier niet', () => {
  const state = fresh(0);
  s.bank(state, T + 60 * MIN, 5);
  assert.equal(state.coins, 60);
});
test('alleen wie nu echt studeert telt mee voor de multiplier', () => {
  const on = { since: T, done: 0, goal: 25 }, at = T + 2 * MIN;
  assert.equal(s.crew([{ on, seen: at }, { on: { ...on, pause: true }, seen: at }, { on: null, seen: at }, { on, seen: T - 10 * MIN }, { on: { ...on, goal: 1 }, seen: at }], at), 1);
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
test('munten komen alleen van studeren', () => {
  const state = { ...fresh(), session: null, cheered: 10, owned: { 'huis-bed': 9, 'top-jas': 1, 'hat-pet': 4 } };
  assert.deepEqual(s.rewards(state, T).medals.map(({ id }) => id), ['stijl', 'huis', 'moed']);
  assert.equal(state.coins, 0);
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
test('je zit op de stoel die je koos, en bij een botsing ziet iedereen hetzelfde', () => {
  const people = [...'abcdefghijkl'].map((id) => ({ id }));
  assert.equal(new Set(s.seatPeople(people, 12).values()).size, 12);
  assert.equal(s.seatPeople([...people, { id: 'm' }], 12).size, 12);
  const both = [{ id: 'b', seat: 4 }, { id: 'a', seat: 4 }, { id: 'c', seat: 99 }];
  const seats = s.seatPeople(both, 12);
  assert.equal(seats.get('a'), 4);
  assert.equal(new Set(seats.values()).size, 3);
  assert.deepEqual([...s.seatPeople(both.reverse(), 12)].sort(), [...seats].sort());
  assert.equal(s.freeSeat(new Set([3, 4]), 5, 3), 0);
  assert.equal(s.freeSeat(new Set([0, 1]), 2), undefined);
});
test('je loopt van de deur naar elke stoel zonder door een tafel te gaan', () => {
  const seats = [-1.3, 0.85, 3.0].flatMap((z) => [-3.2, -1.1, 1.0, 3.1].map((x) => ({ x, z, ry: Math.PI })));
  const door = { x: -4.25, z: 5.56, lane: 3.95, door: true };
  for (const seat of seats) for (const from of [door, ...seats.filter((other) => other !== seat)]) {
    const path = route(from, seat), time = length(path) / SPEED;
    for (let t = from.door ? 0 : 0.6; t < time; t += 0.05) {
      const at = walkAt(path, seat, t);
      for (const { x, z } of seats) assert.ok(Math.abs(at.x - x) > 0.6 || Math.abs(at.z - (z - 0.57)) > 0.33, `tafel op ${x},${z}`);
    }
    const end = walkAt(path, seat, time + SIT);
    assert.ok(Math.hypot(end.x - seat.x, end.z - seat.z) < 1e-6 && end.sit === 1);
    assert.ok(time < 8);
  }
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
