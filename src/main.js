// De schermen en alles wat je kunt doen. Regels voor tijd en munten staan in study.js.
import { Stage, picture } from './stage.js';
import { ROOMS } from './rooms.js';
import * as study from './study.js';
import * as net from './net.js';
import { item, ofKind, fits, firstPlace, cleanLook, cleanHome, SKINS, HAIR_COLORS, COLORS, WALLS, FLOORS, START_LOOK, START_HOME } from './items.js';

const $ = (id) => document.getElementById(id);
// Bouwt een element. Tekst gaat er altijd als tekst in, want namen komen van anderen.
function h(tag, props = {}, ...kids) {
  const made = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (key.startsWith('on')) made[key] = value;
    else if (key === 'class') made.className = value;
    else if (key === 'style') made.style.cssText = value;
    else if (key === 'value' || key === 'checked' || key === 'disabled') made[key] = value;
    else made.setAttribute(key, value === true ? '' : value);
  }
  made.append(...kids.flat(9).filter((kid) => kid !== null && kid !== undefined && kid !== false));
  return made;
}

// --- Bewaren ---
const KEY = 'studeerklas';
const fresh = () => ({ v: 1, at: 0, name: '', look: structuredClone(START_LOOK), home: structuredClone(START_HOME), owned: { 'huis-bed': 1, 'huis-plant': 1 }, coins: 0, earned: true, quiet: false, total: 0, day: null, week: null, session: null, room: 'klas', goal: 25, how: 'schrijven', subject: '', seat: null, days: {}, subjects: {}, medals: {}, cheered: 0, early: false, dayGoal: 60, goalPaid: '', rest: null, chatAt: 0 });
function read(text) {
  try {
    const found = JSON.parse(text);
    if (found?.v !== 1) return null;
    const known = { ...fresh(), ...found, look: cleanLook(found.look), home: cleanHome(found.home) };
    if (!found.earned) { known.earned = true; known.coins = Math.max(0, known.coins - 100); } // het startgeld van vroeger
    for (const place of [known, known.session]) if (place && !study.OPEN.includes(place.room)) place.room = study.OPEN[0];
    return known;
  } catch { return null; }
}
const phone = matchMedia('(pointer: coarse)').matches;
let state = (() => { try { return read(localStorage.getItem(KEY)); } catch { return null; } })() ?? fresh();
let saving = null;
function save() {
  state.at = net.now();
  const text = JSON.stringify(state);
  try { localStorage.setItem(KEY, text); } catch { /* geen opslag in deze browser */ }
  clearTimeout(saving);
  saving = setTimeout(() => net.writeSave(JSON.stringify(state))?.catch((error) => console.error(error)), 1500);
}

// --- Wie is er ---
let others = [], myEmote = null, view = 'laden', visiting = null;
const myId = () => net.uid ?? 'ik';
const card = () => ({
  name: state.name, look: state.look, home: state.home, total: state.total, seen: net.now(),
  ...(state.day && { day: state.day }), ...(state.week && { week: state.week }), ...(myEmote && { emote: myEmote }),
  ...(state.session && { on: { ...pickSession(state.session), pause: state.session.since === null } }),
});
const pickSession = ({ room, goal, how, subject, seat, since, pausedAt, done, banked }) => ({ room, goal, how, subject, seat, since: since ?? pausedAt ?? 0, done, banked });
function everyone() {
  return [{ ...card(), id: myId(), me: true }, ...others.filter(({ id }) => id !== myId())];
}
const inRoom = (room) => everyone().filter((person) => study.isHere(person, net.now()) && person.on.room === room);
const announce = () => { if (net.uid) net.publish(card()); };

const stage = new Stage($('canvas'), $('tags'));
stage.now = net.now;

const PLACE = { klas: 'de klas', cafe: 'het café', bib: 'de bib' };

// --- Kleine dingen ---
let toastTimer = null;
function toast(text) {
  $('toast').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 4500);
}
let audio = null;
function chime() {
  if (state.quiet) return;
  try {
    audio ??= new AudioContext();
    [523, 659, 784].forEach((tone, n) => {
      const sound = audio.createOscillator(), loud = audio.createGain(), at = audio.currentTime + n * 0.13;
      sound.frequency.value = tone;
      loud.gain.setValueAtTime(0.01, at); loud.gain.exponentialRampToValueAtTime(0.16, at + 0.02); loud.gain.exponentialRampToValueAtTime(0.01, at + 0.6);
      sound.connect(loud).connect(audio.destination);
      sound.start(at); sound.stop(at + 0.65);
    });
  } catch { /* geen geluid */ }
}
let awake = null;
const stayAwake = async () => { try { awake = await navigator.wakeLock?.request('screen'); } catch { awake = null; } };
function ask(title, body, buttons) {
  const dialog = $('dialog');
  dialog.replaceChildren(h('h1', { id: 'dialog-title' }, title), ...body.filter(Boolean), h('div', { class: 'row' }, buttons.map(([text, action, main]) => h('button', { class: `${main ? 'main' : 'side'} grow`, onclick: () => { dialog.close(); action?.(); } }, text))));
  if (!dialog.open) dialog.showModal();
}
const face = (person) => h('img', { alt: '', src: picture(item(person.look.hair), person.look) });
const coins = (n) => [h('i', { class: 'coin' }), ` ${n}`];
const choose = (options, current, onpick) => h('div', { class: 'pick' }, options.map(([value, text]) => h('button', { 'aria-pressed': String(value === current), onclick: () => onpick(value) }, text)));

// --- Navigatie ---
const TABS = [['klas', 'Studeren', 'M3 8l9-4 9 4-9 4zM7 10v5c0 1.5 2 3 5 3s5-1.5 5-3v-5M21 8v6'], ['ik', 'Mannetje', 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-6.5 8-6.5s8 2.5 8 6.5'], ['huis', 'Huis', 'M3 11l9-8 9 8M5.5 9.5V20h13V9.5M10 20v-6h4v6'], ['voort', 'Voortgang', 'M12 3v5M12 21a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM9 14l2 2 4-4'], ['rang', 'Ranglijst', 'M4 20v-7h5v7zM9.5 20V5h5v15zM15 20v-10h5v10z']];
function go(next, who = null) {
  view = next;
  visiting = who;
  wish = null; chosen = null;
  render();
  $('panel').scrollTop = 0;
}
// De rustige modus toont alleen een timer, voor wie de klas niet op zijn scherm wil. Je zit wel gewoon in de klas.
const quiet = () => state.quiet && view === 'klas';
function setQuiet(on) {
  state.quiet = on;
  emotesOpen = false;
  save(); render();
}
function render() {
  const busy = view === 'klas' && Boolean(state.session);
  const app = $('app');
  app.dataset.view = view;
  app.toggleAttribute('data-busy', busy);
  app.toggleAttribute('data-quiet', quiet());
  document.querySelector('meta[name=theme-color]').content = quiet() ? '#101114' : '#1b2559';
  stage.stopped = quiet(); // wat je niet ziet, hoeft niet getekend
  const tabs = ['laden', 'login', 'nieuw'].includes(view) ? [] : TABS;
  $('nav').replaceChildren(...tabs.map(([id, name, path]) => {
    const button = h('button', { onclick: () => go(id), 'aria-current': id === view && 'page' }, name);
    button.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`);
    return button;
  }));
  $('top').replaceChildren(...top(busy));
  const scroll = $('panel').scrollTop;
  $('panel').replaceChildren(...VIEWS[view]().flat(9).filter(Boolean));
  $('panel').scrollTop = scroll;
  tick();
}
function top(busy) {
  if (['laden', 'login', 'nieuw'].includes(view) || quiet()) return [];
  const purse = h('div', { class: 'coins', 'aria-label': `${state.coins} munten` }, coins(state.coins));
  if (view !== 'klas') return [purse];
  const calmer = h('button', { class: 'calmer', id: 'quiet', onclick: () => setQuiet(true) }, 'Rustig');
  calmer.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>');
  if (busy) return [h('div', { class: 'timer' }, h('b', { id: 'clock' }), h('span', { id: 'clock-note' })), calmer, purse];
  if (study.OPEN.length < 2) return [calmer, purse];
  return [h('div', { class: 'rooms', role: 'group', 'aria-label': 'Kies een ruimte' }, study.OPEN.map((id) => [id, ROOMS[id]]).map(([id, name]) => h('button', { 'aria-pressed': String(id === state.room), onclick: () => { state.room = id; save(); render(); } }, name === 'Bibliotheek' ? 'Bib' : name, h('small', { 'data-count': id })))), calmer, purse];
}

// --- Elke seconde: tijden, camera en lijsten ---
let together = 1; // met hoeveel mensen je nu studeert, jij erbij
let ticks = 0, lowerId = null, listKey = '';
function tick() {
  const now = net.now();
  if (state.rest && now >= state.rest) { state.rest = null; save(); chime(); toast('Je pauze is voorbij. Klaar voor de volgende ronde?'); if (view === 'klas') return render(); }
  if ($('rest')) $('rest').textContent = study.clock(Math.max(0, (state.rest - now) / 1000));
  if (state.session?.since === null) {
    state.session.pausedAt ??= now;
    if (!study.pauseLeft(state.session, now)) return stop(true);
  }
  if (state.session && state.session.since !== null) {
    const people = Math.max(1, study.crew(everyone(), now));
    if (people !== together) {
      study.bank(state, now, together); // tot hier gold de vorige multiplier
      if (study.boost(people) > study.boost(together)) toast(`Jullie studeren met ${people}. Je munten gaan nu ${study.boostText(people)}.`);
      together = people;
      save();
    }
    if (study.isDone(state.session, now)) return stop();
    if (study.elapsed(state.session, now) - state.session.banked >= 60) {
      study.bank(state, now, together);
      celebrate(study.rewards(state, now));
      save();
      announce();
      document.querySelector('.coins')?.replaceChildren(...coins(state.coins));
    }
  }
  if (view === 'klas') {
    const here = inRoom(state.room);
    stage.showRoom(state.room);
    stage.setPeople(here.map((person) => ({ id: person.id, look: person.look, how: person.on.how, paused: person.on.pause, emote: person.emote, name: person.name, me: person.me, time: person.on.pause ? 'pauze' : `${study.clock(study.sessionTime(person.on, now))}${person.on.goal ? ` / ${person.on.goal}m` : ''}`, seat: person.on.seat, arrived: arrived(person.on, now) })), !state.session);
    const mine = stage.seats.get(myId()); // koos iemand op hetzelfde moment jouw stoel, dan schuif jij misschien op
    if (state.session && mine !== undefined && mine !== state.session.seat) { state.session.seat = mine; save(); announce(); }
    const all = everyone(), sum = all.reduce((total, person) => total + study.timeOf(person, 'day', now), 0);
    const lines = study.ranking(all, 'week', now).filter(({ seconds }) => seconds).slice(0, 3).map(({ person, seconds }) => [person.name, study.spoken(seconds)]);
    const text = JSON.stringify([state.room, lines, Math.floor(sum / 60)]);
    if (text !== stage.boardText || stage.boardRoom !== stage.room) { stage.boardText = text; stage.boardRoom = stage.room; stage.room.write(`Vandaag samen: ${study.spoken(sum)}`, lines); }
    for (const spot of document.querySelectorAll('[data-count]')) { const n = inRoom(spot.dataset.count).length; spot.textContent = n || ''; }
    showHere(here, now);
    showChat(now);
    lowerThird();
  }
  if (view === 'rang') showRanking(now);
  if (state.session && $('clock')) {
    const { session } = state, spent = study.elapsed(session, now);
    $('clock').textContent = study.clock(session.goal ? session.goal * 60 - spent : spent);
    $('clock-note').textContent = session.since === null ? `Pauze, nog ${study.clock(study.pauseLeft(session, now))}` : session.goal ? `van ${study.spoken(session.goal * 60)}` : 'vrij studeren';
  }
}
setInterval(() => {
  ticks += 1;
  tick();
}, 1000);

const plan = ({ goal }) => (goal ? `van ${study.spoken(goal * 60)}` : 'vrij');
const line = (person, extra, small, onclick, planned) => h('button', { onclick }, extra, face(person), h('span', {}, h('b', {}, person.me ? `${person.name} (jij)` : person.name), small), h('span', { class: 'time' }, h('span', { 'data-time': person.id }), planned && h('small', {}, planned)));
function showHere(here, now) {
  const list = $('here');
  if (!list) return;
  const key = JSON.stringify([state.room, here.map(({ id, look, on, name }) => [id, look, name, on.subject, on.pause, on.goal])]);
  if (key !== listKey || !list.children.length) {
    listKey = key;
    $('here-title').textContent = here.length ? `Nu in ${PLACE[state.room]}` : 'Hier is nog niemand';
    list.replaceChildren(...here.map((person) => h('li', { class: 'with' }, line(person, null, h('small', {}, person.on.pause ? 'pauze' : person.on.subject || person.on.how), () => stage.cut(person.id), plan(person.on)), !person.me && cheerButton(person))));
  }
  for (const person of here) { const spot = list.querySelector(`[data-time="${CSS.escape(person.id)}"]`); if (spot) spot.textContent = study.clock(study.sessionTime(person.on, now)); }
  showBoost(now);
}
// Wat samen studeren nu oplevert.
function showBoost(now) {
  const spot = $('boost'), busy = Boolean(state.session), others = study.crew(everyone().filter(({ me }) => !me), now), all = others + 1;
  if (!spot) return;
  const text = others === 0 ? `Studeer je samen met iemand, dan krijg je munten ${study.boostText(2)}.`
    : busy ? `Jullie studeren met ${all}: munten ${study.boostText(all)}.`
      : `${others === 1 ? 'Er studeert nu 1 iemand' : `Er studeren nu ${others} mensen`}. Doe mee en je krijgt munten ${study.boostText(all)}.`;
  if (spot.textContent !== text) spot.textContent = text;
  spot.classList.toggle('on', others > 0);
}
stage.onShot = (person) => { lowerId = person?.id ?? null; lowerThird(); };
function lowerThird() {
  const person = lowerId && view === 'klas' ? inRoom(state.room).find(({ id }) => id === lowerId) : null;
  if (!person) return $('lower').replaceChildren();
  $('lower').replaceChildren(h('div', { class: 'who' }, h('b', {}, person.name), h('span', {}, [person.on.pause ? 'pauze' : `${study.clock(study.sessionTime(person.on, net.now()))} ${plan(person.on)}`, person.on.subject].filter(Boolean).join(', '))));
}

// --- Aanmoedigen ---
const cheeredAt = new Map();
function cheerButton(person) {
  const button = h('button', { class: 'cheer', 'aria-label': `Moedig ${person.name} aan`, title: 'Moedig aan', onclick: () => cheer(person) });
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11v9H4v-9zM7 11l4-8c1.5 0 2.5 1 2.5 2.5V9H19a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7"/></svg>';
  return button;
}
async function cheer(person) {
  const now = net.now();
  if (now - (cheeredAt.get(person.id) ?? 0) < 60_000) return toast(`Je moedigde ${person.name} net al aan.`);
  cheeredAt.set(person.id, now);
  try { await net.cheer(person.id); } catch (error) { cheeredAt.delete(person.id); return toast(net.message(error)); }
  state.cheered += 1;
  toast(`Je moedigt ${person.name} aan.`);
  celebrate(study.rewards(state, now));
  save();
  tick();
}
function cheered(name) {
  toast(`${name} moedigt je aan!`);
  if (state.session && view === 'klas') stage.act(myId(), 'juich');
}
function celebrate({ medals, goal }) {
  if (!medals.length && !goal) return;
  setTimeout(() => toast(prizes({ medals, goal }).join(' ')), $('toast').textContent ? 2500 : 0);
  chime();
  document.querySelector('.coins')?.replaceChildren(...coins(state.coins));
}
const prizes = ({ medals, goal }) => [goal && `Dagdoel gehaald, ${study.DAY_BONUS} munten extra.`, ...medals.map(({ name, coins }) => coins ? `Medaille: ${name}, ${coins} munten.` : `Medaille: ${name}.`)].filter(Boolean);

// --- Chat ---
let talk = [], draft = '', chatOpen = false, chatKey = '';
function chatBlock() {
  chatKey = '';
  const input = h('input', { type: 'text', id: 'message', maxlength: 140, value: draft, autocomplete: 'off', placeholder: 'Bericht aan je klas', oninput: (event) => { draft = event.target.value; } });
  return h('div', { class: 'chat' }, h('h2', {}, 'Klaschat'), h('ul', { id: 'talk', 'aria-live': 'off' }),
    h('form', { class: 'row', onsubmit: (event) => { event.preventDefault(); say(input); } }, h('label', { class: 'grow', 'aria-label': 'Bericht aan je klas' }, input), h('button', { class: 'side on', id: 'send' }, 'Stuur')),
    h('p', { class: 'note' }, 'Je kunt om de 5 minuten één bericht sturen.'));
}
async function say(input) {
  const text = draft.trim(), now = net.now(), before = state.chatAt;
  if (!text) return input.focus();
  if (study.chatWait(before, now)) return;
  state.chatAt = now;
  draft = input.value = '';
  tick();
  if (net.uid) {
    try { await net.sendChat(text); } catch (error) {
      state.chatAt = before;
      draft = input.value = text;
      toast(error?.code === 'PERMISSION_DENIED' ? 'Dat lukte niet. Je kunt maar één bericht per 5 minuten sturen.' : net.message(error));
    }
  } else {
    talk.push({ id: `ik-${now}`, from: myId(), text, at: now });
  }
  save();
  tick();
}
function showChat(now) {
  const list = $('talk');
  if (!list) return;
  const wait = study.chatWait(state.chatAt, now), names = new Map(everyone().map((person) => [person.id, person.me ? 'Jij' : person.name]));
  $('send').disabled = wait > 0;
  $('send').textContent = wait ? study.clock(wait) : 'Stuur';
  const key = JSON.stringify(talk.map(({ id, from }) => [id, names.get(from)]));
  if (key === chatKey) return;
  chatKey = key;
  list.replaceChildren(...(talk.length ? talk.slice(-40).map(({ from, text, at }) => h('li', { class: from === myId() && 'mine' }, h('b', {}, names.get(from) ?? 'Oud-klasgenoot'), h('small', {}, new Date(at).toLocaleTimeString('nl', { hour: '2-digit', minute: '2-digit' })), h('span', {}, text))) : [h('li', { class: 'none' }, 'Nog geen berichten.')]));
  list.scrollTop = list.scrollHeight;
}

// --- Studeren ---
let emotesOpen = false;
// Een snelle keuze, of precies zoveel minuten als je wilt.
function goalPicker() {
  const set = (goal) => { state.goal = goal; save(); render(); };
  const input = h('input', { type: 'number', id: 'minutes', inputmode: 'numeric', min: 1, max: study.MAX_GOAL, value: state.goal || '', placeholder: 'Vrij', onchange: (event) => { if (event.target.value) set(study.cleanGoal(event.target.value)); else render(); } });
  const step = (by) => set(study.cleanGoal(by > 0 ? Math.floor(state.goal / 5) * 5 + 5 : Math.ceil(state.goal / 5) * 5 - 5));
  return h('div', {}, h('span', { class: 'label' }, 'Hoe lang?'), choose(study.GOALS.map((n) => [n, n ? `${n} min` : 'Vrij']), state.goal, set),
    h('div', { class: 'exact' }, h('button', { class: 'side', 'aria-label': '5 minuten minder', onclick: () => step(-1) }, '−'), h('label', {}, input, ' minuten'), h('button', { class: 'side', 'aria-label': '5 minuten meer', onclick: () => step(1) }, '+')));
}
function studyView() {
  const calmView = quiet(), loud = calmView && h('button', { class: 'plainly', id: 'loud', onclick: () => setQuiet(false) }, 'Toon de klas');
  const list = [h('p', { class: 'boost', id: 'boost' }), h('h2', { id: 'here-title' }), h('ul', { class: 'list', id: 'here' })];
  if (state.session) {
    const paused = state.session.since === null;
    return [
      calmView && h('div', { class: 'focus' }, h('b', { id: 'clock' }), h('span', { id: 'clock-note' })),
      h('div', { class: 'row' },
        h('button', { class: 'side grow', id: 'pause', onclick: togglePause }, paused ? 'Ga verder' : 'Pauze'),
        !calmView && h('button', { class: `side grow${emotesOpen ? ' on' : ''}`, 'aria-expanded': String(emotesOpen), onclick: () => { emotesOpen = !emotesOpen; chatOpen = false; render(); } }, 'Emotes'),
        h('button', { class: `side grow${chatOpen ? ' on' : ''}`, 'aria-expanded': String(chatOpen), onclick: () => { chatOpen = !chatOpen; emotesOpen = false; render(); } }, 'Chat'),
        h('button', { class: 'side grow', id: 'stop', onclick: () => ask('Stoppen met studeren?', [h('p', {}, 'De minuten tot nu toe en je munten blijven van jou.')], [['Blijf studeren'], ['Stop', () => stop(), true]]) }, 'Stop')),
      emotesOpen && h('div', { class: 'emotes' }, ofKind('emote').filter(owns).map((entry) => h('button', { class: 'card', onclick: () => doEmote(entry.id) }, h('img', { alt: '', src: picture(entry, state.look) }), entry.name))),
      chatOpen && chatBlock(),
      ...list,
      loud,
    ];
  }
  const subject = h('input', { type: 'text', id: 'subject', maxlength: 24, value: state.subject, placeholder: 'Bijvoorbeeld wiskunde', autocomplete: 'off', oninput: (event) => { state.subject = event.target.value.slice(0, 24); save(); } });
  return [
    state.rest && h('div', { class: 'block rest' }, h('div', { class: 'row' }, h('p', { class: 'grow' }, 'Pauze, nog ', h('b', { id: 'rest' })), h('button', { class: 'side', onclick: () => { state.rest = null; save(); render(); } }, 'Stop pauze'))),
    goalPicker(),
    h('button', { class: 'main', id: 'start', onclick: () => begin() }, 'Begin met studeren'),
    !calmView && h('p', { class: 'note' }, 'Of tik in de klas op een vrije stoel: je mannetje loopt binnen, gaat zitten en je tijd begint.'),
    ...list,
    h('div', {}, h('label', { class: 'label', for: 'subject' }, 'Wat studeer je?'), subject),
    !calmView && h('div', {}, h('span', { class: 'label' }, 'Wat doet je mannetje?'), choose([['schrijven', 'Schrijven'], ['typen', 'Laptop'], ['lezen', 'Lezen']], state.how, (how) => { state.how = how; save(); render(); })),
    h('p', { class: 'note' }, phone ? 'Verlaat je de app of vergrendel je je scherm, dan staat je tijd stil.' : 'Je studeert in volledig scherm. Ga je eruit, dan staat je tijd stil.'),
    !calmView && chatBlock(),
    loud,
    h('p', { class: 'note' }, 'Tip voor iPhone: zet ook een Focus aan via Instellingen, dan krijg je geen meldingen. Laat dit scherm open terwijl je studeert.'),
  ];
}
// Alleen wie net begon, zien we binnenlopen.
const arrived = (on, now) => (!on.pause && !on.done && now - on.since < 15_000 ? on.since : 0);
function begin(seat = study.freeSeat(new Set(stage.seats.values()), stage.room.seats.length, state.seat ?? study.hash(myId()) % 12)) {
  state.rest = null;
  state.seat = seat ?? null;
  together = 1;
  state.session = study.start({ room: state.room, goal: state.goal, how: state.how, subject: state.subject.trim(), seat }, net.now());
  emotesOpen = chatOpen = false;
  save(); announce(); stayAwake(); fillScreen(); render();
}
function moveTo(seat) {
  state.seat = state.session.seat = seat;
  save(); announce(); tick();
}
function togglePause() {
  if (state.session.since === null) { study.resume(state.session, net.now()); stayAwake(); fillScreen(); } else { study.pause(state.session, net.now()); study.bank(state, net.now(), together); }
  save(); announce(); render();
}
// late: je pauze duurde te lang.
function stop(late = false) {
  const { goal } = state.session, result = study.finish(state, net.now(), together), won = study.rewards(state, net.now());
  awake?.release?.().catch(() => {});
  if (inFull()) document.exitFullscreen().catch(() => {});
  save(); announce(); render();
  if (result.reached || won.goal || won.medals.length) chime();
  if (result.seconds < 60) return toast(late ? 'Je zat een half uur op pauze, dus je bent uit de klas.' : 'Een sessie telt vanaf één minuut mee voor munten.');
  ask(result.reached ? 'Doel gehaald!' : late ? 'Je bent uit de klas' : 'Goed gewerkt', [late && h('p', {}, 'Je zat een half uur op pauze. Je tijd en munten van daarvoor zijn van jou.'), h('p', { class: 'big' }, study.spoken(result.seconds)), h('p', {}, ...coins(result.coins), result.bonus ? ` munten, met ${result.bonus} extra omdat je je doel haalde.` : ' munten verdiend.'), result.together > 0 && h('p', {}, `Daarvan ${result.together} door samen te studeren.`), ...prizes(won).map((text) => h('p', {}, text))], [result.reached ? [`${study.restAfter(goal)} min pauze`, () => { state.rest = net.now() + study.restAfter(goal) * 60_000; save(); render(); }] : ['Naar de winkel', () => go('ik')], ['Klaar', null, true]]);
}
function doEmote(id) {
  myEmote = { id: id.slice(6), at: net.now() };
  tick();
  announce();
}

// Wie de app verlaat, staat stil. Kom je snel terug, dan loopt de tijd vanzelf verder.
let leftAt = null, filled = false; // filled: deze sessie draait in volledig scherm
const inFull = () => Boolean(document.fullscreenElement);
function fillScreen() {
  filled = false;
  if (!phone) document.documentElement.requestFullscreen?.().catch((error) => console.warn(error)); // lukt het niet, dan studeer je gewoon in het venster
}
function hold(now) {
  const { session } = state;
  if (!session || session.since === null) return false;
  study.pause(session, now); study.bank(state, now, together); save(); announce();
  return true;
}
function away() {
  const now = net.now();
  if (hold(now)) leftAt = now;
}
function back() {
  const { session } = state, now = net.now();
  if (session) stayAwake();
  if (leftAt !== null && session) {
    const gone = Math.round((now - leftAt) / 1000), stay = filled && !inFull();
    if (gone < 60 && !stay) { study.resume(session, now); toast(`Je was ${gone} s weg. Die tijd telt niet mee.`); } else toast(`Je was ${gone < 60 ? `${gone} s` : study.spoken(gone)} weg. Je tijd staat op pauze.`);
    save(); announce(); render();
  }
  leftAt = null;
}
document.addEventListener('visibilitychange', () => (document.hidden ? away() : back()));
document.addEventListener('fullscreenchange', () => {
  if (inFull()) { filled = true; return; }
  if (filled && hold(net.now())) { toast('Je ging uit volledig scherm. Je tijd staat op pauze.'); render(); }
});

// --- Mannetje en winkel ---
const LOOK_TABS = [['hair', 'Haar'], ['skin', 'Huid'], ['top', 'Kleren'], ['hat', 'Hoofd'], ['eyes', 'Bril'], ['emote', 'Emotes']];
let lookTab = 'hair', wish = null, chosen = null;
const owns = (entry) => entry.price === 0 || (state.owned[entry.id] ?? 0) > 0;
const priceTag = (entry) => (owns(entry) ? null : h('small', {}, coins(entry.price)));
const wear = (change) => { Object.assign(state.look, change); wish = null; save(); announce(); render(); };
const dots = (colors, current, name, onpick) => h('div', { class: 'dots', role: 'group', 'aria-label': name }, colors.map((color, n) => h('button', { style: `background:${color}`, 'aria-label': `${name} ${n + 1}`, 'aria-pressed': String(n === current), onclick: () => onpick(n) })));

function lookPanel() {
  const tried = wish && wish.kind !== 'emote' ? { ...state.look, [wish.kind]: wish.id } : state.look;
  stage.showStudio(tried);
  const cards = lookTab === 'skin' ? null : h('div', { class: 'grid' }, ofKind(lookTab).filter((entry) => view !== 'nieuw' || owns(entry)).map((entry) => {
    const on = wish ? wish === entry : state.look[lookTab] === entry.id;
    return h('button', { class: 'card', 'aria-pressed': String(on), onclick: () => {
      if (entry.kind === 'emote') { stage.play(entry.id.slice(6)); wish = owns(entry) ? null : entry; render(); } else if (owns(entry)) wear({ [entry.kind]: entry.id });
      else { wish = entry; render(); }
    } }, h('img', { alt: '', src: picture(entry, state.look) }), entry.name, priceTag(entry));
  }));
  return [
    h('div', { class: 'tabs' }, LOOK_TABS.filter(([id]) => view !== 'nieuw' || id === 'skin' || ofKind(id).filter(owns).length > 1).map(([id, name]) => h('button', { 'aria-pressed': String(id === lookTab), onclick: () => { lookTab = id; wish = null; render(); } }, name))),
    lookTab === 'hair' && dots(HAIR_COLORS, state.look.hairColor, 'Haarkleur', (n) => wear({ hairColor: n })),
    lookTab === 'skin' && dots(SKINS, state.look.skin, 'Huidskleur', (n) => wear({ skin: n })),
    lookTab === 'top' && [dots(COLORS, state.look.topColor, 'Kleur bovenstuk', (n) => wear({ topColor: n }))],
    cards,
    lookTab === 'top' && h('div', {}, h('span', { class: 'label' }, 'Broek'), dots(COLORS, state.look.legs, 'Kleur broek', (n) => wear({ legs: n }))),
  ];
}
function buyBar(onbuy) {
  if (!wish) return null;
  const short = wish.price - state.coins;
  return h('div', { class: 'buy' }, h('p', {}, wish.name, h('small', {}, short > 0 ? `Nog ${short} ${short === 1 ? 'munt' : 'munten'}: dat is ${study.spoken(short * 60)} studeren` : `Kost ${wish.price} munten`)),
    h('button', { class: 'plain', onclick: () => { wish = null; render(); } }, 'Nee'),
    h('button', { id: 'buy', disabled: short > 0, onclick: () => { const entry = wish; state.coins -= entry.price; state.owned[entry.id] = (state.owned[entry.id] ?? 0) + 1; wish = null; onbuy(entry); toast(`${entry.name} is van jou.`); celebrate(study.rewards(state, net.now())); save(); announce(); render(); } }, 'Koop'));
}
const lookView = () => [...lookPanel(), buyBar((entry) => { if (entry.kind !== 'emote') state.look[entry.kind] = entry.id; })];

// --- Huis ---
const placed = (id) => state.home.items.filter((piece) => piece.id === id).length;
function putDown(id) {
  const piece = firstPlace(state.home.items, id);
  if (!piece) return toast('Er is geen plaats meer. Haal eerst iets weg.');
  state.home.items.push(piece);
  chosen = state.home.items.length - 1;
}
function homeView() {
  if (visiting) return visitView();
  stage.showHome(state.home, state.look, chosen);
  const piece = state.home.items[chosen];
  return [
    h('h1', {}, 'Jouw huis'),
    h('p', { class: 'note' }, 'Tik een meubel aan en tik dan op de vloer om het te verzetten.'),
    h('div', { class: 'grid' }, ofKind('huis').map((entry) => {
      const left = (state.owned[entry.id] ?? 0) - placed(entry.id);
      return h('button', { class: 'card', 'aria-pressed': String(wish === entry), onclick: () => { chosen = null; if (left > 0) { putDown(entry.id); save(); announce(); } else wish = entry; render(); } }, h('img', { alt: '', src: picture(entry) }), entry.name, h('small', {}, left > 0 ? `zet neer (${left})` : coins(entry.price)));
    })),
    h('div', {}, h('span', { class: 'label' }, 'Muren'), dots(WALLS, state.home.wall, 'Muurkleur', (n) => { state.home.wall = n; save(); announce(); render(); })),
    h('div', {}, h('span', { class: 'label' }, 'Vloer'), dots(FLOORS, state.home.floor, 'Vloerkleur', (n) => { state.home.floor = n; save(); announce(); render(); })),
    wish ? buyBar((entry) => putDown(entry.id)) : piece && h('div', { class: 'buy' }, h('p', {}, item(piece.id).name), h('button', { class: 'plain', onclick: () => { state.home.items.splice(chosen, 1); chosen = null; save(); announce(); render(); } }, 'Weg'), h('button', { class: 'plain', onclick: turnPiece }, 'Draai'), h('button', { onclick: () => { chosen = null; render(); } }, 'Klaar')),
  ];
}
const rest = () => state.home.items.filter((_, n) => n !== chosen);
function turnPiece() {
  const piece = state.home.items[chosen];
  for (let step = 1; step < 4; step++) {
    const next = { ...piece, r: (piece.r + step) % 4 };
    for (const [dx, dz] of [[0, 0], [-1, 0], [0, -1], [-1, -1], [-2, 0], [0, -2]]) {
      const moved = { ...next, x: next.x + dx, z: next.z + dz };
      if (!fits(rest(), moved)) continue;
      state.home.items[chosen] = moved;
      save(); announce();
      return render();
    }
  }
  toast('Hier is geen plaats om te draaien.');
}
stage.onPick = ({ actor, index, cell, seat }) => {
  if (seat !== undefined) return state.session ? moveTo(seat) : begin(seat);
  if (actor) { stage.play('zwaai'); return; }
  if (visiting) return;
  if (index !== null && index !== chosen && !(chosen !== null && item(state.home.items[index].id).flat)) { chosen = index; wish = null; return render(); }
  const piece = state.home.items[chosen];
  if (!piece || !cell) { if (chosen !== null) { chosen = null; render(); } return; }
  for (const [dx, dz] of [[0, 0], [-1, 0], [0, -1], [-1, -1], [-2, 0], [0, -2]]) {
    const moved = { ...piece, x: cell.x + dx, z: cell.z + dz };
    if (!fits(rest(), moved)) continue;
    state.home.items[chosen] = moved;
    save(); announce();
    return render();
  }
  toast('Dat past daar niet.');
};
function visitView() {
  const person = everyone().find(({ id }) => id === visiting) ?? null;
  if (!person) { visiting = null; return homeView(); }
  stage.showHome(person.home, person.look);
  const now = net.now();
  return [
    h('h1', {}, `Bij ${person.name} thuis`),
    h('p', {}, `Vandaag ${study.spoken(study.timeOf(person, 'day', now))}, deze week ${study.spoken(study.timeOf(person, 'week', now))}, in totaal ${study.spoken(study.timeOf(person, 'total', now))} gestudeerd.`),
    study.isHere(person, now) && h('button', { class: 'main', onclick: () => { state.room = person.on.room; go('klas'); setTimeout(() => stage.cut(person.id), 50); } }, `Kijk mee in ${PLACE[person.on.room]}`),
    h('button', { class: 'side', onclick: () => go('rang') }, 'Terug naar de ranglijst'),
  ];
}

// --- Voortgang ---
function progressView() {
  const now = net.now(), today = state.days[study.dayKey(now)] ?? 0, run = study.streak(state.days, now);
  stage.showStudio(state.look);
  const week = study.lastWeek(state.days, now), top = Math.max(state.dayGoal * 60, ...week.map(({ seconds }) => seconds));
  const subjects = Object.entries(state.subjects).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const won = Object.keys(state.medals).length;
  return [
    h('div', { class: 'facts' }, h('p', {}, h('b', {}, String(run)), run === 1 ? 'dag op rij' : 'dagen op rij'), h('p', {}, h('b', {}, study.spoken(today)), 'vandaag'), h('p', {}, h('b', {}, study.spoken(state.total)), 'in totaal')),
    h('div', {}, h('h2', {}, `Dagdoel: ${study.spoken(state.dayGoal * 60)}`), h('span', { class: 'bar tall' }, h('i', { style: `width:${Math.min(100, today / state.dayGoal / 0.6)}%` })),
      h('p', { class: 'note' }, today >= state.dayGoal * 60 ? 'Gehaald voor vandaag.' : `Nog ${study.spoken(state.dayGoal * 60 - today + 59)}. Haal je het, dan krijg je ${study.DAY_BONUS} munten.`)),
    choose([[30, '30 min'], [60, '1 u'], [120, '2 u'], [180, '3 u']], state.dayGoal, (n) => { state.dayGoal = n; celebrate(study.rewards(state, net.now())); save(); render(); }),
    h('h2', {}, 'Laatste 7 dagen'),
    h('div', { class: 'week', role: 'img', 'aria-label': week.map(({ name, seconds }) => `${name} ${study.spoken(seconds)}`).join(', ') }, week.map(({ name, seconds, today: now7 }) => h('div', { class: now7 && 'now' }, h('small', {}, seconds >= 60 ? (seconds >= 3600 ? `${Math.floor(seconds / 3600)}u${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}` : `${Math.floor(seconds / 60)}m`) : ''), h('i', { style: `height:${Math.max(3, seconds / top * 84)}px` }), name))),
    subjects.length > 0 && h('div', {}, h('h2', {}, 'Per vak'), h('ul', { class: 'subjects' }, subjects.map(([name, seconds]) => h('li', {}, h('b', {}, name), h('span', {}, study.spoken(seconds)), h('span', { class: 'bar' }, h('i', { style: `width:${seconds / subjects[0][1] * 100}%` })))))),
    h('h2', {}, `Medailles: ${won} van ${study.MEDALS.length}`),
    h('ul', { class: 'medals' }, study.MEDALS.map(({ id, name, how, coins: prize }) => h('li', { class: state.medals[id] && 'won' }, h('b', {}, name), h('span', {}, how), h('small', {}, state.medals[id] ? 'Behaald' : prize > 0 && coins(prize))))),
    installBlock(),
    net.online && net.uid && h('div', { class: 'block' }, h('h2', {}, `Account ${net.accountName()}`), h('button', { class: 'side', onclick: logOut }, 'Log uit'), h('button', { class: 'side', onclick: passwordDialog }, 'Wijzig wachtwoord'), h('button', { class: 'side', onclick: removeDialog }, 'Verwijder account')),
  ];
}
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function installBlock() {
  if (!net.online || installed) return null;
  return h('div', { class: 'block' }, h('h2', {}, 'Zet Studeerklas op je beginscherm'), h('p', {}, /iPhone|iPad/.test(navigator.userAgent) ? 'Open deze pagina in Safari, tik op de deelknop en kies Zet op beginscherm. Daarna log je één keer opnieuw in.' : 'Open het menu van je browser en kies App installeren of Toevoegen aan startscherm.'));
}
// Een venster met wachtwoordvelden. Blijft open zolang het niet lukt.
function secretDialog(title, text, fields, action, work) {
  const inputs = fields.map(([id, label, complete]) => [h('label', { class: 'label', for: id }, label), h('input', { type: 'password', id, autocomplete: complete })]);
  const error = h('p', { class: 'error', role: 'alert' }), send = h('button', { class: 'main grow' }, action);
  $('dialog').replaceChildren(h('h1', { id: 'dialog-title' }, title), text && h('p', {}, text), h('form', { style: 'display:grid;gap:12px', onsubmit: async (event) => {
    event.preventDefault();
    send.disabled = true;
    try { await work(...inputs.map(([, input]) => input.value)); $('dialog').close(); } catch (problem) { error.textContent = net.message(problem); send.disabled = false; }
  } }, inputs.map((pair) => h('div', {}, pair)), error, h('div', { class: 'row' }, h('button', { type: 'button', class: 'side grow', onclick: () => $('dialog').close() }, 'Annuleer'), send)));
  $('dialog').showModal();
}
const passwordDialog = () => secretDialog('Wijzig wachtwoord', '', [['old-word', 'Huidig wachtwoord', 'current-password'], ['new-word', 'Nieuw wachtwoord', 'new-password']], 'Wijzig', async (old, next) => { await net.changePassword(old, next); toast('Je wachtwoord is gewijzigd.'); });
const removeDialog = () => secretDialog('Account verwijderen?', 'Je tijd, munten, mannetje en huis zijn dan voorgoed weg.', [['old-word', 'Wachtwoord', 'current-password']], 'Verwijder', async (word) => { clearTimeout(saving); await net.removeAccount(word); forget(); });

// --- Ranglijst en klas ---
let span = 'week', rankKey = '';
function rankView() {
  rankKey = '';
  return [
    h('div', { class: 'row' }, h('h1', { class: 'grow' }, 'Ranglijst')),
    choose([['day', 'Vandaag'], ['week', 'Deze week'], ['total', 'Altijd']], span, (next) => { span = next; render(); }),
    h('ul', { class: 'list rank', id: 'rank' }),
    inviteBlock(),
  ];
}
function showRanking(now) {
  const rows = study.ranking(everyone(), span, now), most = Math.max(1, rows[0]?.seconds ?? 1);
  const key = JSON.stringify([span, rows.map(({ person }) => [person.id, person.name, person.look])]);
  if (key !== rankKey) {
    rankKey = key;
    $('rank').replaceChildren(...rows.map(({ person }, n) => h('li', { class: person.me && 'me' }, line(person, h('span', { class: 'place' }, String(n + 1)), h('span', { class: 'bar' }, h('i', { 'data-bar': person.id })), () => (person.me ? go('huis') : go('huis', person.id))))));
    stage.showPodium(rows.slice(0, 3).map(({ person }) => person.look));
  }
  for (const { person, seconds } of rows) {
    const id = CSS.escape(person.id);
    $('rank').querySelector(`[data-time="${id}"]`).textContent = study.spoken(seconds);
    $('rank').querySelector(`[data-bar="${id}"]`).style.width = `${seconds / most * 100}%`;
  }
}
async function copy(text, done) { try { await navigator.clipboard.writeText(text); toast(done); } catch { toast(text); } }
function inviteBlock() {
  if (!net.online) return h('div', { class: 'block' }, h('h2', {}, 'Dit is de proefversie'), h('p', {}, 'In de online versie studeer je samen met je vrienden in één klas.'));
  return h('div', { class: 'block' }, h('h2', {}, 'Nodig je vrienden uit'), h('p', {}, 'Iedereen met de link komt in deze klas.'), h('button', { class: 'side', onclick: () => copy(location.origin + location.pathname, 'De link is gekopieerd.') }, 'Kopieer link'));
}
const openClass = () => net.enter(card(), (people) => { others = people; tick(); }, cheered, (messages) => { talk = messages; tick(); }).catch((error) => { console.error(error); toast(net.message(error)); });
async function logOut() {
  if (state.session) study.finish(state, net.now(), together);
  clearTimeout(saving);
  await net.writeSave(JSON.stringify(state)).catch(() => {});
  await net.signOut();
  forget();
}
function forget() {
  others = []; talk = []; draft = '';
  state = fresh();
  try { localStorage.removeItem(KEY); } catch { /* geen opslag */ }
  go('login');
}

// --- Eerste keer ---
function newView() {
  const name = h('input', { type: 'text', id: 'name', maxlength: 16, value: state.name, autocomplete: 'off', oninput: (event) => { state.name = event.target.value; $('ready').disabled = !state.name.trim(); } });
  return [
    h('h1', {}, 'Maak je mannetje'),
    h('div', {}, h('label', { class: 'label', for: 'name' }, 'Hoe heet je?'), name),
    h('button', { class: 'main', id: 'ready', disabled: !state.name.trim(), onclick: () => { state.name = state.name.trim().slice(0, 16); state.ready = true; save(); if (net.uid) openClass(); go('klas'); } }, 'Naar de klas'),
    ...lookPanel(),
    h('p', { class: 'note' }, 'Met studeren verdien je munten: elke minuut één, en meer als je samen studeert. Daarmee koop je kleren, emotes en meubels.'),
  ];
}
let signUp = true;
function loginView() {
  stage.showStudio(state.look);
  const name = h('input', { type: 'text', id: 'user', maxlength: 16, autocomplete: 'username', autocapitalize: 'none' });
  const word = h('input', { type: 'password', id: 'word', autocomplete: signUp ? 'new-password' : 'current-password' });
  const error = h('p', { class: 'error', role: 'alert' }), send = h('button', { class: 'main' }, signUp ? 'Maak account' : 'Log in');
  return [
    h('h1', {}, 'Studeer samen met je vrienden'),
    choose([[true, 'Nieuw hier'], [false, 'Inloggen']], signUp, (next) => { signUp = next; render(); }),
    h('form', { style: 'display:grid;gap:12px', onsubmit: async (event) => {
      event.preventDefault();
      error.textContent = '';
      if (!net.NAME.test(name.value.trim())) { error.textContent = 'Een naam heeft 3 tot 16 tekens: letters, cijfers, - en _.'; return; }
      send.disabled = true;
      try { await net.signIn(name.value.trim(), word.value, signUp); state.name ||= name.value.trim(); await enterApp(); } catch (problem) { error.textContent = net.message(problem); send.disabled = false; }
    } }, h('div', {}, h('label', { class: 'label', for: 'user' }, 'Gebruikersnaam'), name), h('div', {}, h('label', { class: 'label', for: 'word' }, 'Wachtwoord'), word), error, send),
  ];
}
const VIEWS = { laden: () => [h('p', { class: 'wait' }, 'De klas gaat open…')], login: loginView, nieuw: newView, klas: studyView, ik: lookView, huis: homeView, voort: progressView, rang: rankView };

async function enterApp() {
  const found = read(await net.loadSave());
  if (found && (found.at > state.at || !state.ready)) state = found;
  resumeSession();
  if (state.ready && net.uid) openClass();
  go(state.ready ? 'klas' : 'nieuw');
}
// Na herladen staat een sessie op pauze.
function resumeSession() {
  const { session } = state;
  if (session && session.since !== null) {
    session.since = null;
    session.pausedAt = state.at; // toen was je hier voor het laatst
    session.done = session.banked;
  }
}

if (net.online) {
  navigator.serviceWorker?.register('sw.js').catch((error) => console.error(error));
  net.connect(() => (net.uid ? enterApp() : go('login'))).catch((error) => { console.error(error); if (state.ready) { resumeSession(); go('klas'); return toast('Geen internet. Je tijd wordt hier bewaard, je vrienden zie je straks weer.'); } $('panel').replaceChildren(h('p', { class: 'wait' }, 'Geen verbinding. Kijk of je internet hebt en herlaad de pagina.')); });
} else {
  const known = state.ready; // stond er al iets in deze browser?
  resumeSession();
  go(known ? 'klas' : 'nieuw');
  if (globalThis.claude?.use) net.loadSave().then((text) => {
    const found = read(text);
    if (found?.ready && (found.at > state.at || !known)) { state = found; resumeSession(); go('klas'); }
  }).catch((error) => console.error(error));
}
