// Studietijd, munten en de ranglijst. Kent het scherm en de server niet, zodat het los te testen is.
const pad = (n) => String(n).padStart(2, '0');
export function dayKey(now) {
  const d = new Date(now);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function weekStart(now) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // een week begint op maandag
  return d.getTime();
}
export const weekKey = (now) => dayKey(weekStart(now));

export const GOALS = [25, 50, 90, 0]; // minuten; 0 is zonder einde
export const MAX_GOAL = 480;
export const cleanGoal = (value) => Math.min(MAX_GOAL, Math.max(1, Math.round(Number(value)) || 1));
// Extra munten voor een gehaald doel: 5 bij 25 minuten, 15 bij 50, 30 bij 90 en daarna langzaam tot 60.
export function goalBonus(goal) {
  if (goal < 25) return 0;
  if (goal < 50) return Math.floor(5 + (goal - 25) * 0.4);
  if (goal < 90) return Math.floor(15 + (goal - 50) * 0.375);
  return Math.min(60, Math.floor(30 + (goal - 90) / 3));
}
export const restAfter = (goal) => (goal < 50 ? 5 : goal < 90 ? 10 : 20); // minuten pauze

// Samen studeren loont: elke extra persoon geeft een kwart munt per minuut meer, tot het dubbele.
export const boost = (people) => Math.min(2, 1 + 0.25 * (Math.max(1, people) - 1));
export const boostText = (people) => `×${String(boost(people)).replace('.', ',')}`;
const POINTS = 240; // vier punten per seconde, zodat ook kwart munten precies tellen
const MAX_FREE = 4 * 3600; // wie vergeet te stoppen, krijgt hoogstens vier uur
export const STALE = 210_000; // zo lang mag iemand niets van zich laten horen
export const PAUSE_MAX = 30 * 60_000; // wie langer op pauze staat, gaat uit de klas
const limit = (session) => (session.goal ? session.goal * 60 : MAX_FREE);

export function start({ room, goal, how, subject, seat }, now) {
  return { room, goal, how, subject, seat, since: now, done: 0, banked: 0 };
}
export function elapsed(session, now) {
  const running = session.since === null ? 0 : Math.max(0, (now - session.since) / 1000);
  return Math.min(limit(session), Math.floor(session.done + running));
}
export const isDone = (session, now) => elapsed(session, now) >= limit(session);
export function pause(session, now) {
  if (session.since !== null) Object.assign(session, { done: elapsed(session, now), since: null, pausedAt: now });
}
export function resume(session, now) {
  if (session.since === null) Object.assign(session, { since: now, pausedAt: null });
}
export const pauseLeft = (session, now) => Math.max(0, session.pausedAt + PAUSE_MAX - now) / 1000;

// Schrijft de tijd sinds de vorige keer bij. Elke volle minuut is een munt, maal wat samen studeren opbrengt.
export function bank(state, now, people = 1) {
  const { session } = state;
  const total = elapsed(session, now);
  const extra = total - session.banked;
  if (extra <= 0) return;
  const day = dayKey(now), week = weekKey(now);
  state.day = { k: day, s: (state.day?.k === day ? state.day.s : 0) + extra };
  state.week = { k: week, s: (state.week?.k === week ? state.week.s : 0) + extra };
  state.days[day] = (state.days[day] ?? 0) + extra;
  for (const old of Object.keys(state.days).sort().slice(0, -60)) delete state.days[old];
  const subject = session.subject || 'Zonder vak';
  state.subjects[subject] = (state.subjects[subject] ?? 0) + extra;
  const names = Object.keys(state.subjects);
  if (names.length > 30) delete state.subjects[names.filter((name) => name !== subject).sort((a, b) => state.subjects[a] - state.subjects[b])[0]];
  const hour = new Date(now).getHours();
  if (hour >= 5 && hour < 8) state.early = true; // wie 's nachts nog bezig is, is geen vroege vogel
  state.total += extra;
  const before = session.points ?? session.banked * 4;
  session.points = before + extra * 4 * (extra * 1000 > STALE ? 1 : boost(people)); // na een lang gat weten we niet wie er was
  state.coins += Math.floor(session.points / POINTS) - Math.floor(before / POINTS);
  session.banked = total;
}
export function finish(state, now, people = 1) {
  bank(state, now, people);
  const { session } = state;
  const reached = session.goal > 0 && isDone(session, now);
  const bonus = reached ? goalBonus(session.goal) : 0, earned = Math.floor((session.points ?? 0) / POINTS);
  state.coins += bonus;
  state.session = null;
  return { seconds: session.banked, coins: earned + bonus, bonus, together: earned - Math.floor(session.banked / 60), reached };
}

// De chat mag niet afleiden: één bericht per vijf minuten. De database bewaakt dit ook.
export const CHAT_GAP = 300_000;
export const chatWait = (last, now) => Math.max(0, Math.ceil((last + CHAT_GAP - now) / 1000));

// Welke ruimtes open zijn. Zet 'cafe' of 'bib' erbij als de klas met twaalf stoelen te klein wordt.
export const OPEN = ['klas'];

// --- Voortgang ---
const DAY_MIN = 600; // vanaf tien minuten telt een dag mee voor je reeks
function dayBefore(now, back) {
  const d = new Date(now);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - back);
  return d.getTime();
}
// Dagen op rij. Vandaag mag nog leeg zijn, dan loopt de reeks van gisteren nog.
export function streak(days, now) {
  const counts = (back) => (days[dayKey(dayBefore(now, back))] ?? 0) >= DAY_MIN;
  let n = 0;
  for (let back = counts(0) ? 0 : 1; counts(back); back++) n += 1;
  return n;
}
export const lastWeek = (days, now) => Array.from({ length: 7 }, (_, n) => {
  const at = dayBefore(now, 6 - n);
  return { name: ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'][new Date(at).getDay()], seconds: days[dayKey(at)] ?? 0, today: n === 6 };
});
export const DAY_BONUS = 15;
const HOUR = 3600;
const most = (days) => Math.max(0, ...Object.values(days));
const count = (owned, test) => Object.entries(owned).reduce((sum, [id, n]) => sum + (test(id) ? n : 0), 0);
// Munten verdien je alleen met studeren. De medailles voor iets anders zijn voor de eer.
export const MEDALS = [
  ['start', 'Eerste minuut', 'Studeer 1 minuut', 10, (s) => s.total >= 60],
  ['uur', 'Op dreef', 'Studeer 1 uur in totaal', 20, (s) => s.total >= HOUR],
  ['tien', 'Doorzetter', 'Studeer 10 uur in totaal', 100, (s) => s.total >= 10 * HOUR],
  ['vijftig', 'Boekenwurm', 'Studeer 50 uur in totaal', 300, (s) => s.total >= 50 * HOUR],
  ['honderd', 'Professor', 'Studeer 100 uur in totaal', 600, (s) => s.total >= 100 * HOUR],
  ['reeks3', 'Drie op rij', 'Studeer 3 dagen op rij', 30, (s, now) => streak(s.days, now) >= 3],
  ['reeks7', 'Volle week', 'Studeer 7 dagen op rij', 100, (s, now) => streak(s.days, now) >= 7],
  ['reeks30', 'Onstopbaar', 'Studeer 30 dagen op rij', 500, (s, now) => streak(s.days, now) >= 30],
  ['dag4', 'Marathon', 'Studeer 4 uur op één dag', 80, (s) => most(s.days) >= 4 * HOUR],
  ['vroeg', 'Vroege vogel', 'Studeer tussen 5 en 8 uur in de ochtend', 40, (s) => Boolean(s.early)],
  ['vakken', 'Alleskunner', 'Studeer 3 verschillende vakken', 30, (s) => Object.keys(s.subjects).filter((name) => name !== 'Zonder vak').length >= 3],
  ['stijl', 'Stijlicoon', 'Koop 5 kledingstukken', 0, (s) => count(s.owned, (id) => /^(top|hat|eyes)-/.test(id)) >= 5],
  ['huis', 'Binnenhuisarchitect', 'Heb 8 meubels', 0, (s) => count(s.owned, (id) => id.startsWith('huis-')) >= 8],
  ['moed', 'Supporter', 'Moedig 10 keer iemand aan', 0, (s) => s.cheered >= 10],
].map(([id, name, how, coins, test]) => ({ id, name, how, coins, test }));

// Geeft wat er nieuw verdiend is, en betaalt het meteen uit.
export function rewards(state, now) {
  const found = MEDALS.filter(({ id, test }) => !state.medals[id] && test(state, now));
  for (const { id, coins } of found) { state.medals[id] = dayKey(now); state.coins += coins; }
  const day = dayKey(now), goal = (state.days[day] ?? 0) >= state.dayGoal * 60 && state.goalPaid !== day;
  if (goal) { state.goalPaid = day; state.coins += DAY_BONUS; }
  return { medals: found, goal };
}

// Hoe lang iemand studeerde, met de lopende sessie erbij.
// Bij een pauze is since het begin van de pauze. Dan blijf je in de klas, ook met de app dicht, tot de pauze te lang duurt.
export const isHere = (person, now) => Boolean(person.on) && (person.on.pause ? now - person.on.since < PAUSE_MAX : now - person.seen < STALE);
export function sessionTime(on, now) {
  return elapsed({ goal: on.goal ?? 0, done: on.done ?? 0, since: on.pause ? null : on.since }, now);
}
// Wie nu echt studeert: niet op pauze en niet voorbij het eigen doel.
export const crew = (people, now) => people.filter((person) => isHere(person, now) && !person.on.pause && sessionTime(person.on, now) < limit(person.on)).length;
export function timeOf(person, span, now) {
  const live = isHere(person, now) ? Math.max(0, sessionTime(person.on, now) - (person.on.banked ?? 0)) : 0;
  if (span === 'total') return (person.total || 0) + live;
  const key = span === 'day' ? dayKey(now) : weekKey(now);
  return (person[span]?.k === key ? person[span].s : 0) + live;
}
export const ranking = (people, span, now) => people
  .map((person) => ({ person, seconds: timeOf(person, span, now) }))
  .sort((a, b) => b.seconds - a.seconds || a.person.name.localeCompare(b.person.name));

export function clock(seconds) {
  const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60, s = Math.floor(seconds) % 60;
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}
export function spoken(seconds) {
  const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60;
  return h ? `${h} u${m ? ` ${pad(m)}` : ''}` : `${m} min`;
}

// Iedereen zit op de stoel die hij koos. Kiezen twee mensen dezelfde, dan schuift er één op, bij elke kijker dezelfde.
export function seatPeople(people, count) {
  const seats = new Map(), taken = new Set(), order = [...people].sort((a, b) => (a.id < b.id ? -1 : 1));
  const give = (id, seat) => { seats.set(id, seat); taken.add(seat); };
  for (const { id, seat } of order) if (Number.isInteger(seat) && seat >= 0 && seat < count && !taken.has(seat)) give(id, seat);
  for (const { id } of order) if (!seats.has(id) && taken.size < count) give(id, freeSeat(taken, count, hash(id) % count));
  return seats;
}
export function freeSeat(taken, count, wish = 0) {
  for (let n = 0; n < count; n++) if (!taken.has((wish + n) % count)) return (wish + n) % count;
  return undefined;
}
export function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return h >>> 0;
}
