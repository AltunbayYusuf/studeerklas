// De looproute van de deur naar een stoel. Kent het scherm niet, zodat het los te testen is.
export const SPEED = 2.1; // meter per seconde
export const SIT = 0.8; // zo lang duurt gaan zitten, in seconden
const BESIDE = 1.05, ASIDE = 0.55, BEHIND = 0.78; // naast een tafel, naast een stoel, achter een stoel

// Alle tafels staan in rijen en kijken naar het bord. Je loopt achter een rij langs en dan door een gangpad.
export function route(from, seat) {
  const side = Math.sign(from.x - seat.x) || 1;
  const aisle = seat.x + side * BESIDE;
  const points = [{ x: from.x, z: from.z }];
  const add = (x, z) => { const end = points.at(-1); if (Math.hypot(x - end.x, z - end.z) > 0.01) points.push({ x, z }); };
  if (from.door) add(from.x, from.lane);
  else { // van een andere stoel: eerst opzij, dan achter je eigen rij langs
    const out = from.x - side * BESIDE;
    add(out, from.z);
    add(out, from.z + BEHIND);
  }
  add(aisle, points.at(-1).z);
  add(aisle, seat.z);
  add(seat.x + side * ASIDE, seat.z);
  return points;
}
export const length = (points) => points.slice(1).reduce((sum, { x, z }, n) => sum + Math.hypot(x - points[n].x, z - points[n].z), 0);

// Waar je bent na een aantal seconden. sit loopt van 0 (staat nog) tot 1 (zit).
export function walkAt(points, seat, seconds) {
  let left = seconds * SPEED;
  for (let n = 1; n < points.length; n++) {
    const a = points[n - 1], b = points[n], far = Math.hypot(b.x - a.x, b.z - a.z);
    if (left < far) return { x: a.x + (b.x - a.x) * left / far, z: a.z + (b.z - a.z) * left / far, ry: Math.atan2(b.x - a.x, b.z - a.z), sit: 0, walking: true };
    left -= far;
  }
  const u = Math.min(1, left / SPEED / SIT), end = points.at(-1), soft = u * u * (3 - 2 * u);
  return { x: end.x + (seat.x - end.x) * soft, z: end.z + (seat.z - end.z) * soft, ry: seat.ry, sit: soft, walking: false };
}
