// De studieruimtes: klas, café en bibliotheek. Elke ruimte heeft twaalf stoelen en vaste camerastandpunten.
import * as THREE from '../vendor/three.module.min.js';
import { Kit, glow } from './kit.js';
import { books } from './furniture.js';

const shade = new THREE.CylinderGeometry(0.1, 0.1, 0.44, 14, 1, false, 0, Math.PI).toNonIndexed(); // kap van een leeslamp

export const ROOMS = { klas: 'Klas', cafe: 'Café', bib: 'Bibliotheek' };
export const SEAT = 0.45; // hoogte van een stoel
const INK = '#1b2559', RED = '#e5484d', YELLOW = '#ffd23f', CREAM = '#f5f1e6', WOOD = '#c08552', DARK = '#6f4630', BLUE = '#3559c7', TEAL = '#1f7a85', LEAF = '#3fa66b';

// Muren kijken alleen naar binnen, zodat de camera er van buiten doorheen ziet.
function shell(k, w, d, h, wall, low, floor) {
  k.plane(floor, [w, d], [0, 0, 0], { rx: -Math.PI / 2 });
  for (const [x, z, ry, wide] of [[0, -d / 2, 0, w], [0, d / 2, Math.PI, w], [-w / 2, 0, Math.PI / 2, d], [w / 2, 0, -Math.PI / 2, d]]) {
    k.at(x, 0, z, ry).plane(wall, [wide, h], [0, h / 2, 0]).box(low, [wide, 0.95, 0.03], [0, 0.475, 0]).box(CREAM, [wide, 0.07, 0.06], [0, 0.97, 0]).box(CREAM, [wide, 0.12, 0.05], [0, 0.06, 0]);
  }
  k.at();
}
function chair(k, { x, z, ry }, paint, leg = '#59607a') {
  k.at(x, 0, z, ry).round(paint, [0.46, 0.06, 0.44], [0, SEAT, 0], {}, 0.025).round(paint, [0.46, 0.34, 0.06], [0, 0.8, -0.25], { rx: -0.1 }, 0.025);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(leg, [0.04, SEAT, 0.04], [a * 0.19, SEAT / 2, b * 0.18]);
  for (const a of [-1, 1]) k.box(leg, [0.035, 0.4, 0.035], [a * 0.17, 0.6, -0.235]);
  k.at();
}
const pane = (k, g, w, h, sky, frame = CREAM) => {
  g.at(...k.where).plane(sky, [w, h], [0, 0, 0.02]);
  k.at(...k.where).box(frame, [w + 0.14, 0.09, 0.1], [0, h / 2, 0.03]).box(frame, [w + 0.24, 0.09, 0.2], [0, -h / 2, 0.06]);
  for (const s of [-1, 0, 1]) k.box(frame, [0.08, h, 0.08], [s * w / 2, 0, 0.03]);
  k.box(frame, [w, 0.05, 0.05], [0, h * 0.18, 0.03]).at();
};
const windowAt = (k, g, where, w, h, sky, frame) => { k.where = where; pane(k, g, w, h, sky, frame); };

function klas() {
  const walls = new Kit(), k = new Kit(), g = new Kit(), seats = [];
  shell(walls, 10.4, 9.8, 3.6, '#f7dc92', '#4f8fc0', '#cf9862');
  for (let n = -5; n < 5; n++) walls.box('#bd8651', [10.4, 0.004, 0.025], [0, 0.002, n + 0.4]);
  for (const z of [-2.3, 0.2, 2.7]) { // zonlicht op de vloer
    windowAt(k, g, [-5.18, 2.05, z, Math.PI / 2], 1.7, 1.6, '#bfe7fb');
    walls.box('#e9b87d', [2.2, 0.006, 1.5], [-3.6, 0.003, z + 0.5], { ry: 0.25 });
  }
  k.round(WOOD, [5.3, 1.75, 0.08], [0, 2.02, -4.84]).box(WOOD, [5.3, 0.06, 0.18], [0, 1.16, -4.76]);
  for (const [x, c] of [[-1.6, '#ffffff'], [-1.4, YELLOW], [1.2, '#f08bb5']]) k.box(c, [0.14, 0.04, 0.04], [x, 1.21, -4.74]);
  k.round(WOOD, [1.9, 0.08, 0.8], [3.4, 0.78, -3.6]).box(WOOD, [1.8, 0.7, 0.06], [3.4, 0.4, -3.3]);
  k.ball(RED, 0.09, [2.8, 0.91, -3.6]).tube(LEAF, [0.008, 0.012, 0.06], [2.8, 1.02, -3.6], {}, 6);
  k.round(BLUE, [0.4, 0.07, 0.3], [3.8, 0.86, -3.6], { ry: 0.3 }).round(YELLOW, [0.36, 0.06, 0.28], [3.8, 0.92, -3.6], { ry: 0.1 });
  k.tube('#8a5a35', [0.03, 0.03, 0.7], [-4, 0.35, -3.7]).ball(BLUE, 0.34, [-4, 1.0, -3.7]).ring(YELLOW, [0.39, 0.02], [-4, 1.0, -3.7], { rz: 0.4 }).ball(LEAF, 0.2, [-3.86, 1.12, -3.52]).tube('#8a5a35', [0.2, 0.26, 0.06], [-4, 0.03, -3.7]);
  k.at(5.0, 0, -0.6, -Math.PI / 2); books(k, 2.4, 1.9, 0.4, 4, WOOD, 3); k.at(5.0, 0, 2.4, -Math.PI / 2); books(k, 2.4, 1.3, 0.4, 3, WOOD, 5);
  k.at(5.0, 1.38, 2.4).tube('#d9734e', [0.16, 0.12, 0.24], [0, 0.05, 0]); for (let n = 0; n < 6; n++) k.ball(LEAF, 0.13, [Math.cos(n) * 0.12, 0.28 + (n % 3) * 0.08, Math.sin(n) * 0.12]); k.at();
  for (const [z, c, d] of [[-1.4, RED, 0.04], [-0.4, CREAM, -0.05], [0.7, TEAL, 0.03]]) k.box(c, [0.03, 0.75, 0.6], [5.16, 2.55, z], { rx: d }).box(YELLOW, [0.035, 0.2, 0.3], [5.15, 2.6, z], { rx: d });
  k.tube(CREAM, [0.27, 0.27, 0.06], [3.7, 2.85, -4.85], { rx: Math.PI / 2 }).box(INK, [0.03, 0.17, 0.02], [3.7, 2.92, -4.81]).box(INK, [0.13, 0.03, 0.02], [3.75, 2.85, -4.81]);
  for (const z of [-1.3, 0.85, 3.0]) for (const x of [-3.2, -1.1, 1.0, 3.1]) {
    const seat = { x, z, ry: Math.PI };
    seats.push(seat);
    chair(k, seat, (seats.length + Math.floor(z)) % 2 ? RED : BLUE);
    k.at(x, 0, z, Math.PI).round('#e8c48f', [1.15, 0.06, 0.62], [0, 0.71, 0.57], {}, 0.025).round('#59607a', [1.0, 0.09, 0.5], [0, 0.63, 0.57]);
    for (const a of [-1, 1]) for (const b of [0.33, 0.81]) k.box('#59607a', [0.045, 0.68, 0.045], [a * 0.52, 0.34, b]);
    k.at();
  }
  return {
    walls, k, g, seats, sky: '#bfe7fb', board: { at: [0, 2.03, -4.79], size: [5.1, 1.56], paint: '#24493f', ink: '#f7f5ea' },
    hemi: ['#fff8e8', '#d0a078', 2.4], sun: ['#ffe9bd', 2.3, [-7, 7.5, -2]], points: [],
    door: { x: -4.25, z: 4.86, lane: 3.95 },
    views: [155, 25, 205], // waar de camera staat, in graden rond de ruimte
  };
}

function cafe() {
  const walls = new Kit(), k = new Kit(), g = new Kit(), seats = [];
  shell(walls, 10.4, 9, 3.6, '#d8694a', '#7b3327', '#efe0c4');
  for (let x = 0; x < 13; x++) for (let z = 0; z < 11; z++) if ((x + z) % 2) walls.box('#8c4a37', [0.8, 0.004, 0.8], [-4.8 + x * 0.8, 0.002, -4.0 + z * 0.8]);
  for (const z of [-1.9, 1.5]) {
    windowAt(k, g, [-5.18, 1.95, z, Math.PI / 2], 2.7, 1.9, '#29396f', DARK);
    g.at(-5.15, 1.2, z, Math.PI / 2);
    for (let n = 0; n < 5; n++) { const h = 0.5 + ((n * 37) % 5) * 0.16; g.box('#1c2853', [0.46, h, 0.01], [-1.1 + n * 0.54, h / 2 - 0.1, 0]); for (let w = 0; w < 4; w++) if ((n * 5 + w * 3) % 4) g.box('#ffd98a', [0.08, 0.1, 0.012], [-1.2 + n * 0.54 + (w % 2) * 0.18, 0.12 + Math.floor(w / 2) * 0.24, 0.002]); }
    g.ball('#fff3c9', 0.12, [0.95, 1.3, 0], { sz: 0.1 });
  }
  k.round(TEAL, [6.4, 1.0, 0.7], [1.2, 0.5, -3.1], {}, 0.04).round('#e8c48f', [6.6, 0.08, 0.86], [1.2, 1.03, -3.1], {}, 0.03);
  for (let n = 0; n < 9; n++) k.box('#17626b', [0.05, 0.84, 0.02], [-1.6 + n * 0.7, 0.5, -2.745]);
  k.round('#c9ced8', [1.1, 0.6, 0.5], [-0.9, 1.38, -3.2], {}, 0.06).box('#30343f', [0.9, 0.16, 0.06], [-0.9, 1.35, -2.94]).round(RED, [1.14, 0.1, 0.54], [-0.9, 1.7, -3.2]);
  for (const x of [-1.2, -0.6]) k.tube(CREAM, [0.07, 0.05, 0.1], [x, 1.13, -2.9]);
  k.box('#dff3f6', [1.5, 0.5, 0.5], [1.4, 1.33, -3.1]).box('#30343f', [1.54, 0.04, 0.54], [1.4, 1.6, -3.1]);
  for (let n = 0; n < 5; n++) k.ball(['#d9925a', '#f08bb5', '#7b4a2e', YELLOW, '#d9925a'][n], 0.11, [0.86 + n * 0.27, 1.2, -2.86], { sy: 0.7 });
  for (const y of [1.75, 2.35]) { k.box(DARK, [2.3, 0.06, 0.3], [3.8, y, -4.3]); for (let n = 0; n < 8; n++) k.tube([CREAM, TEAL, RED, YELLOW][(n + (y > 2 ? 1 : 0)) % 4], [0.07, 0.07, 0.2 + (n % 3) * 0.06], [2.85 + n * 0.27, y + 0.15, -4.3]); }
  k.round(DARK, [3.5, 1.35, 0.07], [0.4, 2.5, -4.46]);
  const tables = [[-3.3, -0.9], [0.1, -0.85], [3.4, -0.75], [-2.4, 1.75], [0.95, 1.85], [3.95, 2.0]];
  tables.forEach(([x, z], n) => {
    k.tube('#e8c48f', [0.56, 0.56, 0.06], [x, 0.71, z], {}, 28).tube('#30343f', [0.05, 0.05, 0.7], [x, 0.35, z]).tube('#30343f', [0.28, 0.32, 0.04], [x, 0.02, z]);
    k.tube(CREAM, [0.05, 0.04, 0.08], [x, 0.78, z + 0.36]).tube('#5b3422', [0.042, 0.042, 0.01], [x, 0.82, z + 0.36]);
    for (const s of [-1, 1]) { const seat = { x: x + s * 0.72, z, ry: -s * Math.PI / 2 }; if (seat.x > 4.85) continue; seats.push(seat); chair(k, seat, n % 2 ? YELLOW : TEAL, DARK); }
    k.tube('#30343f', [0.012, 0.012, 1.0], [x, 3.1, z], {}, 6);
    g.at().ball('#ffe3a1', 0.15, [x, 2.45, z]);
    k.tube(n % 2 ? RED : TEAL, [0.07, 0.3, 0.24], [x, 2.6, z]);
  });
  for (const [x, z] of [[4.75, -2.1], [-4.7, 3.9], [4.6, 3.95]]) { k.tube('#f5f1e6', [0.24, 0.18, 0.4], [x, 0.2, z]); for (let n = 0; n < 9; n++) k.ball(n % 2 ? LEAF : '#2e8655', 0.2, [x + Math.cos(n * 2.4) * 0.17, 0.6 + n * 0.08, z + Math.sin(n * 2.4) * 0.17], { sx: 0.7, rz: Math.cos(n * 2.4) * -0.6 }); }
  return {
    walls, k, g, seats, sky: '#3a1e2a', board: { at: [0.4, 2.5, -4.41], size: [3.3, 1.18], paint: '#2b2226', ink: '#ffe9c2' },
    hemi: ['#ffe6c8', '#a35a45', 2.3], sun: ['#ffc37d', 1.7, [3, 8, 5]], points: [[-2.8, 2.2, 0.4], [2.6, 2.2, 0.6]],
    views: [35, -35, 150], // waar de camera staat, in graden rond de ruimte
  };
}

function bib() {
  const walls = new Kit(), k = new Kit(), g = new Kit(), seats = [];
  shell(walls, 10.4, 9.4, 4.2, '#4560ad', '#5a3626', '#a8693f');
  for (let n = 0; n < 13; n++) walls.box('#935831', [0.02, 0.004, 9.4], [-4.8 + n * 0.8, 0.002, 0]);
  walls.round('#b8383f', [6.6, 0.02, 7.0], [0, 0.012, 0.75], {}, 0.009).round('#e0b64f', [6.3, 0.022, 6.7], [0, 0.013, 0.75], {}, 0.009).round('#b8383f', [6.1, 0.024, 6.5], [0, 0.014, 0.75], {}, 0.009);
  for (const [n, x] of [-4.1, -2.35, 2.35, 4.1].entries()) { k.at(x, 0, -4.45); books(k, 1.7, 3.0, 0.42, 7, DARK, n + 2); }
  for (const [n, z] of [-2.6, -0.8, 1.0, 2.8].entries()) { k.at(4.95, 0, z, -Math.PI / 2); books(k, 1.75, 3.0, 0.42, 7, DARK, n + 11); }
  k.at();
  k.box('#e0b64f', [0.04, 3.2, 0.05], [4.45, 1.6, 0.1], { rz: 0.16 }).box('#e0b64f', [0.04, 3.2, 0.05], [4.45, 1.6, 0.6], { rz: 0.16 }); for (let n = 0; n < 8; n++) k.box('#e0b64f', [0.05, 0.04, 0.5], [4.68 - n * 0.06, 0.3 + n * 0.37, 0.35]);
  for (const z of [-2.0, 0.6, 3.2]) { windowAt(k, g, [-5.18, 2.2, z, Math.PI / 2], 1.5, 2.2, '#ffd2a1', DARK); walls.box('#cf8a55', [1.6, 0.006, 1.3], [-4.0, 0.003, z + 0.4], { ry: 0.25 }); }
  k.round('#e0b64f', [2.6, 1.55, 0.08], [0, 2.35, -4.64]);
  k.round(DARK, [2.4, 0.95, 0.5], [0, 0.48, -4.3]).ball('#e0b64f', 0.2, [0.7, 1.16, -4.3]).ring(DARK, [0.25, 0.018], [0.7, 1.16, -4.3], { rz: 0.4 }).round(RED, [0.4, 0.08, 0.3], [-0.6, 1.0, -4.3], { ry: 0.3 });
  for (const z of [-0.95, 2.45]) {
    k.round('#8a5535', [5.3, 0.08, 1.35], [0, 0.71, z], {}, 0.035).box('#74452a', [4.9, 0.1, 1.1], [0, 0.63, z]);
    for (const x of [-2.4, 2.4]) k.box('#74452a', [0.12, 0.66, 1.0], [x, 0.33, z]);
    for (const x of [-0.82, 0.82]) { k.tube('#e0b64f', [0.1, 0.12, 0.03], [x, 0.765, z]).tube('#e0b64f', [0.015, 0.015, 0.36], [x, 0.94, z], {}, 8).put(shade, '#1f8a5b', [x, 1.1, z], { rz: Math.PI / 2 }); g.box('#fff0b8', [0.4, 0.02, 0.15], [x, 1.095, z]); }
    for (const x of [-1.64, 0, 1.64]) for (const s of [-1, 1]) { const seat = { x, z: z + s * 0.95, ry: s > 0 ? Math.PI : 0 }; seats.push(seat); chair(k, seat, '#a5492f', DARK); }
  }
  return {
    walls, k, g, seats, sky: '#1d2a59', board: { at: [0, 2.35, -4.59], size: [2.4, 1.36], paint: '#f8efd8', ink: '#4b2a1c' },
    hemi: ['#fff0d8', '#a07458', 2.9], sun: ['#ffc98f', 2.1, [-7, 7, 2]], points: [[0, 2.0, 0.6]],
    views: [30, 150, -30], // waar de camera staat, in graden rond de ruimte
  };
}

export function buildRoom(id) {
  const room = { klas, cafe, bib }[id]();
  const root = new THREE.Group();
  const walls = room.walls.mesh();
  walls.castShadow = false;
  const things = room.k.mesh();
  root.add(walls, things, room.g.mesh(glow, false));
  const { at, size } = room.board;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round(1024 * size[1] / size[0]);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ map: texture }));
  board.position.set(...at);
  root.add(board);
  const { seats, sky, hemi, sun, points, views } = room;
  const door = room.door && doorway(root, room.door);
  return { root, door, seats, sky, hemi, sun, points, views, write: (title, lines) => { chalk(canvas, room.board, title, lines); texture.needsUpdate = true; } };
}

// Een deur die opendraait als er iemand binnenkomt.
function doorway(root, { x, z, lane }) {
  const frame = new Kit().at(x, 0, z, Math.PI).plane('#7a6a86', [1.1, 2.2], [0, 1.1, 0.004]).mesh(glow, false);
  const posts = new Kit().at(x, 0, z, Math.PI);
  for (const s of [-1, 1]) posts.box(CREAM, [0.1, 2.3, 0.09], [s * 0.58, 1.15, 0.03]);
  posts.box(CREAM, [1.26, 0.1, 0.09], [0, 2.3, 0.03]);
  const leaf = new THREE.Group();
  leaf.position.set(x - 0.52, 0, z - 0.05);
  leaf.add(new Kit().round(TEAL, [1.04, 2.2, 0.05], [0.52, 1.1, 0], {}, 0.015).box('#bfe7fb', [0.5, 0.6, 0.06], [0.52, 1.6, 0]).ball(YELLOW, 0.045, [0.93, 1.02, -0.05]).mesh());
  root.add(frame, posts.mesh(), leaf);
  return { x, z: z + 0.7, lane, door: true, leaf };
}

function chalk(canvas, { paint, ink }, title, lines) {
  const c = canvas.getContext('2d'), { width: w, height: h } = canvas, tight = w / h > 2.6;
  c.fillStyle = paint;
  c.fillRect(0, 0, w, h);
  c.fillStyle = c.strokeStyle = ink;
  c.textBaseline = 'middle';
  c.font = `700 ${h * 0.17}px Gabarito, sans-serif`;
  c.fillText(title, w * 0.05, h * 0.18, w * 0.9);
  c.lineWidth = 4;
  c.beginPath(); c.moveTo(w * 0.05, h * 0.3); c.lineTo(w * 0.95, h * 0.31); c.stroke();
  const size = h * (tight ? 0.145 : 0.12);
  c.font = `500 ${size}px Gabarito, sans-serif`;
  lines.slice(0, 3).forEach(([left, right], n) => {
    const y = h * (0.45 + n * 0.2);
    c.textAlign = 'left'; c.fillText(left, w * 0.05, y, w * 0.6);
    c.textAlign = 'right'; c.fillText(right, w * 0.95, y, w * 0.3);
  });
  c.textAlign = 'left';
}

// Wat iemand voor zich op tafel heeft.
export function deskThings(how) {
  const k = new Kit().at(0, 0.745, 0.52);
  if (how === 'typen') k.round('#c9ced8', [0.4, 0.025, 0.27], [0, 0.012, 0]).box('#59607a', [0.34, 0.005, 0.12], [0, 0.027, -0.03]).round('#c9ced8', [0.4, 0.27, 0.02], [0, 0.14, 0.165], { rx: 0.25 }, 0.01).box('#8fc7f2', [0.36, 0.23, 0.004], [0, 0.142, 0.151], { rx: 0.25 });
  else if (how === 'lezen') { k.box(RED, [0.5, 0.015, 0.32], [0, 0.01, 0]); for (const s of [-1, 1]) { k.box('#ffffff', [0.23, 0.035, 0.29], [s * 0.118, 0.03, 0], { rz: s * 0.12 }); for (let n = 0; n < 4; n++) k.box('#a9aec0', [0.16, 0.004, 0.012], [s * 0.118, 0.052, -0.08 + n * 0.05], { rz: s * 0.12 }); } }
  else { k.box('#ffffff', [0.36, 0.015, 0.28], [-0.03, 0.01, 0]).box(BLUE, [0.02, 0.018, 0.28], [-0.2, 0.012, 0]); for (let n = 0; n < 5; n++) k.box('#8fa4e0', [0.26 - (n % 2) * 0.06, 0.004, 0.01], [-0.02, 0.019, 0.09 - n * 0.04]); k.tube(YELLOW, [0.012, 0.012, 0.18], [-0.13, 0.09, -0.06], { rx: 0.5, rz: 0.4 }, 6).round(RED, [0.2, 0.05, 0.08], [0.32, 0.025, 0.06], { ry: 0.3 }); }
  return k.mesh();
}
