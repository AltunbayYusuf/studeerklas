// Computerklasgenoten voor als er nog niemand anders is. Ze staan altijd als bot aangeduid.
import { hash, weekStart, dayKey, weekKey, OPEN } from './study.js';

const look = (skin, hair, hairColor, top, topColor, legs, hat = 'geen', eyes = 'geen') => ({ skin, hair: `hair-${hair}`, hairColor, top: `top-${top}`, topColor, legs, hat: `hat-${hat}`, eyes: `eyes-${eyes}` });
const BOTS = [
  ['Pixel', look(2, 'krul', 1, 'hoodie', 6, 9, 'koptelefoon'), 'typen', 'Informatica'],
  ['Noor', look(1, 'lang', 3, 'streep', 0, 5, 'geen', 'rond'), 'schrijven', 'Biologie'],
  ['Bram', look(0, 'stekel', 5, 'shirt', 3, 9, 'pet'), 'lezen', 'Geschiedenis'],
  ['Zita', look(4, 'afro', 0, 'jas', 1, 9), 'typen', 'Economie'],
  ['Samir', look(3, 'kort', 0, 'trui', 4, 5, 'geen', 'vierkant'), 'schrijven', 'Wiskunde'],
  ['Hana', look(1, 'doek', 7, 'trui', 7, 9), 'lezen', 'Frans'],
  ['Otis', look(5, 'kort', 0, 'voetbal', 2, 9, 'muts'), 'schrijven', 'Chemie'],
  ['Fien', look(0, 'knot', 4, 'pak', 5, 9, 'kat'), 'lezen', 'Filosofie'],
];
const SLOT = 50 * 60_000;

// Per blok van 50 minuten ligt vast wie er studeert, zodat hun uren kloppen.
export function botsAt(now) {
  return BOTS.map(([name, style, how, subject], n) => {
    const shift = n * 7 * 60_000;
    const slot = Math.floor((now - shift) / SLOT);
    const busy = (at) => hash(`${name}${at}`) % 100 < 62;
    const night = (at) => { const h = new Date(at * SLOT + shift).getHours(); return h < 8 || h > 22; };
    const from = Math.floor((weekStart(now) - shift) / SLOT) + 1;
    let week = 0, day = 0;
    for (let at = from; at < slot; at++) {
      if (!busy(at) || night(at)) continue;
      week += 1500;
      if (dayKey(at * SLOT + shift) === dayKey(now)) day += 1500;
    }
    const since = slot * SLOT + shift;
    const here = hash(`${name}${slot}`) % 100 < 80;
    return {
      id: `bot-${n}`, bot: true, name, look: style, seen: now,
      week: { k: weekKey(now), s: week }, day: { k: dayKey(now), s: day }, total: 90_000 + (hash(name) % 60_000) + week,
      on: here ? { room: OPEN[(slot + n) % OPEN.length], since, done: 0, how, subject } : null,
    };
  });
}
