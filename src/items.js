// Alles wat je kunt dragen, doen of in je huis zetten. Prijs 0 heeft iedereen al.
export const SKINS = ['#ffe0c7', '#f3c49b', '#dfa477', '#c0835a', '#96603d', '#6a4029'];
export const HAIR_COLORS = ['#201a1c', '#4b2e20', '#8a5330', '#c98a3c', '#efcf77', '#b8442c', '#8d8f98', '#3f6fd8', '#e56aa6'];
export const COLORS = ['#e5484d', '#ff8a3d', '#ffd23f', '#3fa66b', '#2ba7b5', '#3559c7', '#7a4fc4', '#f08bb5', '#f5f1e6', '#30343f'];
export const WALLS = ['#f6dd9a', '#f2b5a0', '#a9cfe8', '#c7b6ea', '#f5f1e6', '#35488f'];
export const FLOORS = ['#c98f5a', '#8f5d3b', '#e6cfa6', '#7d8aa8', '#d97b6c'];

const list = (kind, rows) => rows.map(([id, name, price = 0, extra]) => ({ id: `${kind}-${id}`, kind, name, price, ...extra }));

export const ITEMS = [
  ...list('hair', [['kort', 'Kort'], ['krul', 'Krullen'], ['bob', 'Bob'], ['lang', 'Lang'], ['staart', 'Staart'], ['knot', 'Knot'], ['stekel', 'Stekels'], ['afro', 'Afro'], ['doek', 'Hoofddoek'], ['kaal', 'Kaal']]),
  ...list('top', [['shirt', 'T-shirt'], ['trui', 'Trui'], ['streep', 'Streeptrui', 60], ['hoodie', 'Hoodie', 90], ['voetbal', 'Voetbalshirt', 120], ['jas', 'Bomberjas', 180], ['pak', 'Pak met das', 260], ['toga', 'Toga', 400]]),
  ...list('hat', [['geen', 'Niets'], ['pet', 'Pet', 50], ['muts', 'Muts', 70], ['koptelefoon', 'Koptelefoon', 110], ['hoed', 'Vissershoed', 90], ['kat', 'Kattenoren', 140], ['afstudeer', 'Afstudeerhoed', 300], ['kroon', 'Kroon', 600]]),
  ...list('eyes', [['geen', 'Niets'], ['rond', 'Ronde bril'], ['vierkant', 'Vierkante bril', 40], ['zon', 'Zonnebril', 100], ['hart', 'Feestbril', 150]]),
  ...list('emote', [['zwaai', 'Zwaaien'], ['klap', 'Klappen'], ['denk', 'Denken', 40], ['juich', 'Juichen', 60], ['slaap', 'In slaap vallen', 80], ['spier', 'Spierballen', 100], ['dans', 'Dansen', 150], ['robot', 'Robotdans', 220]]),
  ...list('huis', [
    ['plant', 'Plant', 25, { size: [1, 1] }], ['bed', 'Bed', 80, { size: [2, 3] }], ['bureau', 'Bureau', 70, { size: [2, 1] }],
    ['stoel', 'Stoel', 30, { size: [1, 1] }], ['tapijt', 'Tapijt', 45, { size: [3, 2], flat: true }], ['lamp', 'Staande lamp', 40, { size: [1, 1] }],
    ['kast', 'Boekenkast', 90, { size: [2, 1] }], ['bank', 'Zetel', 120, { size: [2, 1] }], ['tafel', 'Salontafel', 50, { size: [2, 1] }],
    ['tv', 'Televisie', 160, { size: [2, 1] }], ['game', 'Gamebureau', 280, { size: [2, 1] }], ['kat', 'Kat', 200, { size: [1, 1] }],
    ['vis', 'Aquarium', 220, { size: [2, 1] }], ['gitaar', 'Gitaar', 130, { size: [1, 1] }], ['piano', 'Piano', 450, { size: [2, 1] }],
    ['trofee', 'Gouden trofee', 800, { size: [1, 1] }],
  ]),
];
const byId = new Map(ITEMS.map((item) => [item.id, item]));
export const item = (id) => byId.get(id);
export const ofKind = (kind) => ITEMS.filter((entry) => entry.kind === kind);

export const START_LOOK = { skin: 1, hair: 'hair-kort', hairColor: 1, top: 'top-trui', topColor: 5, legs: 9, hat: 'hat-geen', eyes: 'eyes-geen' };
export const START_HOME = { wall: 0, floor: 0, items: [{ id: 'huis-bed', x: 0, z: 0, r: 0 }, { id: 'huis-plant', x: 5, z: 0, r: 0 }] };

// Wat van een ander komt, kan van alles zijn. Hier blijft alleen over wat bestaat.
const pick = (value, size, or) => (Number.isInteger(value) && value >= 0 && value < size ? value : or);
export function cleanLook(look) {
  const from = look && typeof look === 'object' ? look : {};
  const piece = (kind) => (item(from[kind])?.kind === kind ? from[kind] : START_LOOK[kind]);
  return {
    skin: pick(from.skin, SKINS.length, 1), hair: piece('hair'), hairColor: pick(from.hairColor, HAIR_COLORS.length, 1),
    top: piece('top'), topColor: pick(from.topColor, COLORS.length, 5), legs: pick(from.legs, COLORS.length, 9), hat: piece('hat'), eyes: piece('eyes'),
  };
}
export function cleanHome(home) {
  const items = [];
  for (const entry of Object.values(home?.items ?? {}).slice(0, 36)) {
    if (item(entry?.id)?.kind !== 'huis') continue;
    const piece = { id: entry.id, x: entry.x, z: entry.z, r: pick(entry.r, 4, 0) };
    if (fits(items, piece)) items.push(piece);
  }
  return { wall: pick(home?.wall, WALLS.length, 0), floor: pick(home?.floor, FLOORS.length, 0), items };
}

// Een huis is 6 bij 6 vakjes. Een tapijt mag onder andere meubels liggen.
export const GRID = 6;
export function footprint({ id, x, z, r }) {
  const [w, d] = r % 2 ? [...item(id).size].reverse() : item(id).size;
  return { x, z, w, d };
}
export function fits(items, piece) {
  const a = footprint(piece);
  if (![a.x, a.z].every(Number.isInteger) || a.x < 0 || a.z < 0 || a.x + a.w > GRID || a.z + a.d > GRID) return false;
  return items.every((other) => {
    if (Boolean(item(other.id).flat) !== Boolean(item(piece.id).flat)) return true;
    const b = footprint(other);
    return a.x + a.w <= b.x || b.x + b.w <= a.x || a.z + a.d <= b.z || b.z + b.d <= a.z;
  });
}
export function firstPlace(items, id) {
  for (const r of [0, 1]) for (let z = 0; z < GRID; z++) for (let x = 0; x < GRID; x++) {
    const piece = { id, x, z, r };
    if (fits(items, piece)) return piece;
  }
  return null;
}
