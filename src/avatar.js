// Een mannetje: opbouwen uit een uiterlijk, en bewegen.
import * as THREE from '../vendor/three.module.min.js';
import { Kit, dispose } from './kit.js';
import { SKINS, HAIR_COLORS, COLORS } from './items.js';

const shade = (hex, amount) => `#${new THREE.Color(hex).offsetHSL(0, 0, amount).getHexString()}`;

const HAIR = {
  kaal() {},
  kort(k, c) { cap(k, c); k.round(c, [0.5, 0.13, 0.12], [0.04, 0.5, 0.25], { rz: -0.12 }, 0.06, 2); },
  krul(k, c) {
    for (let n = 0; n < 22; n++) { const a = n * 2.4, y = 0.36 + (n % 4) * 0.09, r = 0.3 - (n % 4) * 0.055; if (y < 0.5 && Math.sin(a) > 0.35) continue; k.ball(c, 0.11, [Math.cos(a) * r, y, Math.sin(a) * r - 0.02]); }
    cap(k, c);
  },
  bob(k, c) { cap(k, c); k.round(c, [0.7, 0.44, 0.34], [0, 0.27, -0.14], {}, 0.13, 2); k.round(c, [0.56, 0.12, 0.1], [0, 0.47, 0.26], {}, 0.05, 2); },
  lang(k, c) { cap(k, c); k.round(c, [0.68, 0.78, 0.24], [0, 0.1, -0.21], {}, 0.12, 2); for (const s of [-1, 1]) k.round(c, [0.12, 0.62, 0.2], [s * 0.31, 0.18, 0.0], {}, 0.06, 2); k.round(c, [0.34, 0.12, 0.1], [0.13, 0.49, 0.26], { rz: -0.3 }, 0.05, 2); },
  staart(k, c) { cap(k, c); k.ball('#e5484d', 0.07, [0, 0.5, -0.32]); k.round(c, [0.2, 0.55, 0.2], [0, 0.23, -0.42], { rx: 0.18 }, 0.1, 2); k.round(c, [0.5, 0.11, 0.1], [0, 0.5, 0.25], {}, 0.05, 2); },
  knot(k, c) { cap(k, c); k.ball(c, 0.16, [0, 0.74, -0.08]); k.round(c, [0.5, 0.1, 0.1], [0, 0.5, 0.25], {}, 0.05, 2); },
  stekel(k, c) { cap(k, c); for (let n = 0; n < 11; n++) { const x = ((n % 4) - 1.5) * 0.15, z = Math.floor(n / 4) * 0.17 - 0.16; k.tube(c, [0.005, 0.1, 0.26], [x, 0.66, z + 0.03], { rx: 0.35 * (z + 0.1) / 0.2, rz: -x * 1.6 }, 7); } },
  afro(k, c) { k.ball(c, 0.44, [0, 0.47, -0.08], { sy: 0.92, sz: 0.88 }); },
  doek(k, c) { cap(k, c); k.round(c, [0.7, 0.62, 0.5], [0, 0.3, -0.09], {}, 0.22, 2); k.round(c, [0.62, 0.12, 0.2], [0, 0.52, 0.19], {}, 0.06, 2); k.round(c, [0.6, 0.2, 0.52], [0, 0.0, 0.03], {}, 0.1, 2); },
};
function cap(k, c) { k.round(c, [0.66, 0.3, 0.6], [0, 0.48, -0.04], {}, 0.14, 2); k.round(c, [0.64, 0.36, 0.2], [0, 0.34, -0.22], {}, 0.1, 2); }

const HATS = {
  geen() {},
  pet(k) { k.round('#3559c7', [0.7, 0.24, 0.66], [0, 0.57, -0.03], {}, 0.12, 2); k.round('#1b2559', [0.5, 0.05, 0.3], [0, 0.49, 0.38], { rx: 0.1 }, 0.025, 2); k.ball('#ffd23f', 0.04, [0, 0.7, -0.03]); },
  muts(k) { k.round('#e5484d', [0.7, 0.32, 0.66], [0, 0.6, -0.03], {}, 0.16, 2); k.round('#f5f1e6', [0.74, 0.13, 0.7], [0, 0.48, -0.02], {}, 0.06, 2); k.ball('#f5f1e6', 0.1, [0, 0.82, -0.03]); },
  koptelefoon(k) { k.ring('#30343f', [0.36, 0.035, Math.PI], [0, 0.36, -0.02], { sy: 1.1 }); for (const s of [-1, 1]) { k.tube('#ffd23f', [0.13, 0.13, 0.09], [s * 0.36, 0.32, -0.02], { rz: Math.PI / 2 }); k.tube('#30343f', [0.1, 0.1, 0.12], [s * 0.37, 0.32, -0.02], { rz: Math.PI / 2 }); } },
  hoed(k) { k.tube('#e6cfa6', [0.36, 0.42, 0.26], [0, 0.62, -0.03]); k.tube('#d5b886', [0.43, 0.56, 0.1], [0, 0.5, -0.03]); },
  kat(k) { k.ring('#30343f', [0.35, 0.022, Math.PI], [0, 0.34, -0.02], { sy: 1.02 }); for (const s of [-1, 1]) { k.tube('#30343f', [0.005, 0.11, 0.2], [s * 0.2, 0.72, -0.02], { rz: -s * 0.25 }, 4); k.tube('#f08bb5', [0.004, 0.06, 0.12], [s * 0.2, 0.7, 0.05], { rz: -s * 0.25 }, 4); } },
  afstudeer(k) { k.tube('#1b2559', [0.31, 0.34, 0.2], [0, 0.57, -0.03]); k.box('#1b2559', [0.78, 0.04, 0.78], [0, 0.69, -0.03], { ry: 0.5 }); k.tube('#ffd23f', [0.012, 0.012, 0.3], [0.36, 0.55, 0.06]); k.tube('#ffd23f', [0.02, 0.04, 0.1], [0.36, 0.4, 0.06]); },
  kroon(k) { k.tube('#ffc21a', [0.3, 0.28, 0.14], [0, 0.66, -0.03]); for (let n = 0; n < 6; n++) { const a = n * Math.PI / 3; const p = [Math.cos(a) * 0.26, 0.79, Math.sin(a) * 0.26 - 0.03]; k.tube('#ffc21a', [0.005, 0.08, 0.17], p, {}, 5); k.ball(n % 2 ? '#e5484d' : '#2ba7b5', 0.035, [p[0] * 1.1, 0.66, (p[2] + 0.03) * 1.1 - 0.03]); } },
};
const EYES = {
  geen() {},
  rond(k) { for (const s of [-1, 1]) k.ring('#30343f', [0.085, 0.014], [s * 0.125, 0.3, 0.3]); k.box('#30343f', [0.08, 0.018, 0.018], [0, 0.31, 0.3]); },
  vierkant(k) { for (const s of [-1, 1]) for (const [w, h, x, y] of [[0.19, 0.022, 0, 0.07], [0.19, 0.022, 0, -0.07], [0.022, 0.15, 0.09, 0], [0.022, 0.15, -0.09, 0]]) k.box('#e5484d', [w, h, 0.022], [s * 0.125 + x, 0.3 + y, 0.3]); k.box('#e5484d', [0.06, 0.022, 0.022], [0, 0.33, 0.3]); },
  zon(k) { for (const s of [-1, 1]) k.round('#16181f', [0.22, 0.14, 0.04], [s * 0.125, 0.3, 0.29], {}, 0.02, 2); k.box('#16181f', [0.5, 0.03, 0.03], [0, 0.35, 0.29]); },
  hart(k) { for (const s of [-1, 1]) { const x = s * 0.13; for (const t of [-1, 1]) k.ball('#f0447c', 0.062, [x + t * 0.045, 0.33, 0.3], { sz: 0.4 }); k.box('#f0447c', [0.115, 0.115, 0.045], [x, 0.295, 0.3], { rz: Math.PI / 4 }); } k.box('#f0447c', [0.06, 0.02, 0.02], [0, 0.32, 0.29]); },
};
// Romp en mouwen per bovenstuk. sleeve: hoe lang de mouw is, in helften van de arm.
const TOPS = {
  shirt: { sleeve: 1 },
  trui: { sleeve: 2, more(k, c) { k.round(shade(c, -0.08), [0.5, 0.07, 0.34], [0, 0.03, 0], {}, 0.03, 2); k.ring(shade(c, -0.08), [0.13, 0.03], [0, 0.5, 0.01], { rx: Math.PI / 2 }); } },
  streep: { sleeve: 2, more(k) { for (const y of [0.1, 0.23, 0.36]) k.round('#f5f1e6', [0.51, 0.055, 0.35], [0, y, 0], {}, 0.025, 2); } },
  hoodie: { sleeve: 2, more(k, c) { const d = shade(c, -0.08); k.ring(d, [0.2, 0.065], [0, 0.49, -0.05], { rx: Math.PI / 2 - 0.25 }); k.round(d, [0.3, 0.15, 0.05], [0, 0.13, 0.165], {}, 0.02, 2); for (const s of [-1, 1]) k.tube('#f5f1e6', [0.011, 0.011, 0.16], [s * 0.06, 0.36, 0.18]); } },
  voetbal: { sleeve: 1, more(k, c) { k.box('#ffffff', [0.12, 0.44, 0.32], [0, 0.25, 0.008]); k.box(shade(c, -0.15), [0.1, 0.03, 0.01], [0, 0.35, 0.172]); k.box(shade(c, -0.15), [0.03, 0.16, 0.01], [0.035, 0.28, 0.172], { rz: -0.25 }); } },
  jas: { sleeve: 2, more(k) { k.box('#f5f1e6', [0.025, 0.46, 0.02], [0, 0.26, 0.16]); k.round('#30343f', [0.51, 0.09, 0.35], [0, 0.03, 0], {}, 0.03, 2); k.ring('#30343f', [0.14, 0.045], [0, 0.5, 0], { rx: Math.PI / 2 }); } },
  pak: { sleeve: 2, more(k, c) { k.box('#ffffff', [0.17, 0.3, 0.02], [0, 0.36, 0.153]); k.box('#e5484d', [0.055, 0.28, 0.02], [0, 0.33, 0.166]); for (const s of [-1, 1]) k.box(shade(c, -0.1), [0.07, 0.34, 0.02], [s * 0.1, 0.34, 0.163], { rz: s * 0.22 }); } },
  toga: { sleeve: 2, more(k, c) { k.tube(c, [0.26, 0.36, 0.34], [0, -0.1, 0], { sz: 0.78 }); for (const s of [-1, 1]) k.box('#ffd23f', [0.06, 0.48, 0.02], [s * 0.09, 0.24, 0.158]); k.ring('#ffd23f', [0.14, 0.03], [0, 0.5, 0], { rx: Math.PI / 2 }); } },
};

function group(parent, x, y, z) {
  const made = new THREE.Group();
  made.position.set(x, y, z);
  parent.add(made);
  return made;
}

export class Avatar {
  root = new THREE.Group();

  constructor(look) { this.dress(look); }

  dress(look) {
    this.root.children.slice().forEach(dispose);
    const skin = SKINS[look.skin], hair = HAIR_COLORS[look.hairColor], cloth = COLORS[look.topColor], legs = COLORS[look.legs];
    const top = TOPS[look.top.slice(4)];
    const hips = this.hips = group(this.root, 0, 0.62, 0);
    this.torso = group(hips, 0, 0, 0);
    let k = new Kit().round(cloth, [0.48, 0.52, 0.32], [0, 0.25, 0], {}, 0.13, 3).round(legs, [0.44, 0.16, 0.3], [0, -0.01, 0], {}, 0.07, 2).tube(skin, [0.09, 0.1, 0.14], [0, 0.53, 0]);
    top.more?.(k, cloth);
    this.torso.add(k.mesh());

    this.head = group(this.torso, 0, 0.52, 0);
    k = new Kit().round(skin, [0.6, 0.56, 0.54], [0, 0.29, 0], {}, 0.24, 4);
    if (look.hair !== 'hair-doek') for (const s of [-1, 1]) k.ball(skin, 0.075, [s * 0.3, 0.27, 0], { sx: 0.6 });
    k.ball(shade(skin, -0.05), 0.035, [0, 0.235, 0.275]);
    k.ring('#7c2f35', [0.055, 0.013, Math.PI], [0, 0.175, 0.262], { rz: Math.PI, rx: 0.12 });
    for (const s of [-1, 1]) {
      k.ball(look.skin > 3 ? shade(skin, 0.06) : '#f59a8c', 0.045, [s * 0.2, 0.2, 0.225], { sz: 0.4, ry: s * 0.5 });
      k.round(look.hair === 'hair-kaal' || look.hair === 'hair-doek' ? '#4b2e20' : shade(hair, -0.05), [0.1, 0.024, 0.03], [s * 0.125, 0.395, 0.258], { rz: -s * 0.12 }, 0.012, 2);
    }
    const hidden = look.hat !== 'hat-geen' && !/koptelefoon|kat/.test(look.hat) && /afro|knot|stekel|krul/.test(look.hair);
    HAIR[hidden ? 'kort' : look.hair.slice(5)](k, hair);
    HATS[look.hat.slice(4)](k);
    EYES[look.eyes.slice(5)](k);
    this.head.add(k.mesh());
    this.eyes = group(this.head, 0, 0.3, 0);
    k = new Kit();
    for (const s of [-1, 1]) { k.ball('#1c1a22', 0.042, [s * 0.125, 0, 0.252], { sy: 1.35, sz: 0.6 }); k.ball('#ffffff', 0.013, [s * 0.125 + 0.014, 0.022, 0.279]); }
    this.eyes.add(k.mesh(undefined, false));

    this.arms = [-1, 1].map((s) => {
      const upper = group(this.torso, s * 0.275, 0.42, 0);
      upper.add(new Kit().round(cloth, [0.16, 0.29, 0.17], [0, -0.1, 0], {}, 0.075, 2).mesh());
      const fore = group(upper, 0, -0.22, 0);
      k = new Kit().round(top.sleeve > 1 ? cloth : skin, [0.135, 0.26, 0.14], [0, -0.09, 0], {}, 0.065, 2).ball(skin, 0.08, [0, -0.24, 0]);
      fore.add(k.mesh());
      return { upper, fore };
    });
    this.legs = [-1, 1].map((s) => {
      const upper = group(hips, s * 0.115, -0.03, 0);
      upper.add(new Kit().round(legs, [0.19, 0.34, 0.2], [0, -0.13, 0], {}, 0.08, 2).mesh());
      const shin = group(upper, 0, -0.27, 0);
      shin.add(new Kit().round(legs, [0.165, 0.3, 0.17], [0, -0.1, 0], {}, 0.07, 2).round('#f5f1e6', [0.18, 0.05, 0.29], [0, -0.295, 0.045], {}, 0.02, 2).round('#e5484d', [0.17, 0.11, 0.27], [0, -0.24, 0.04], {}, 0.05, 2).mesh());
      return { upper, shin };
    });
  }

  // how: wat het mannetje doet. seat: hoogte van de stoel, of 0 als het staat. sit: van 0 (staat) tot 1 (zit). walk: loopt. emote: { id, t } met t in seconden.
  pose(t, { how = 'staan', seat = 0, sit = seat ? 1 : 0, walk = false, emote = null, paused = false } = {}) {
    const [l, r] = this.arms, [legL, legR] = this.legs;
    const breath = Math.sin(t * 1.9) * 0.012;
    const p = { y: 0.62 + (seat + 0.09 - 0.62) * sit, x: 0, lean: 0, turn: 0, roll: 0, head: [0.03, Math.sin(t * 0.37) * 0.18, 0], l: [0.05, -0.1, -0.12], r: [0.05, 0.1, -0.12], legs: [-1.5 * sit, 1.5 * sit], spread: 0, swing: 0, bend: 0 };
    if (walk) stride(p, t);
    if (sit === 1 && !paused) study(p, t, how);
    if (paused && sit === 1) Object.assign(p, { lean: -0.12, head: [-0.08, Math.sin(t * 0.5) * 0.5, 0], l: [-0.5, -0.05, -0.55], r: [-0.5, 0.05, -0.55] });
    if (emote) EMOTES[emote.id]?.(p, emote.t, Boolean(seat));
    this.hips.position.set(p.x, p.y, 0);
    this.hips.rotation.set(0, p.turn, p.roll);
    this.torso.rotation.set(p.lean + breath, 0, 0);
    this.torso.scale.y = 1 + breath;
    this.head.rotation.set(...p.head);
    l.upper.rotation.set(p.l[0], 0, p.l[1]); l.fore.rotation.set(p.l[2], 0, p.lf ?? 0);
    r.upper.rotation.set(p.r[0], 0, p.r[1]); r.fore.rotation.set(p.r[2], 0, p.rf ?? 0);
    for (const [leg, s] of [[legL, -1], [legR, 1]]) {
      const lift = s < 0 ? p.liftL ?? 0 : p.liftR ?? 0;
      leg.upper.rotation.set(p.legs[0] - lift - s * p.swing, 0, s * p.spread);
      leg.shin.rotation.x = p.legs[1] + lift * 1.4 + Math.max(0, s * p.bend);
    }
    const blink = p.closed || (t * 0.29) % 1 < 0.035;
    this.eyes.scale.y = blink ? 0.12 : 1;
  }
}

function stride(p, t) {
  const swing = Math.sin(t * 9), pass = Math.cos(t * 9);
  p.swing = swing * 0.6; p.bend = pass * 0.8;
  p.y += Math.abs(pass) * 0.035;
  p.lean = 0.05;
  p.head = [0, 0, 0];
  p.l = [-swing * 0.6, -0.1, -0.35]; p.r = [swing * 0.6, 0.1, -0.35];
}
function study(p, t, how) {
  const beat = Math.floor(t / 11) % 4, inside = t % 11;
  p.lean = 0.12;
  if (beat === 3 && inside < 3.2) { // even opkijken en nadenken
    p.head = [-0.12, Math.sin(inside * 1.4) * 0.45, 0.06];
    p.l = [-0.75, 0.12, -0.85]; p.r = [-1.05, -0.1, -1.75];
    return;
  }
  p.head = [0.27, Math.sin(t * 0.8) * 0.08, 0];
  if (how === 'typen') {
    p.l = [-0.72, 0.16, -0.85 + Math.sin(t * 13) * 0.05]; p.r = [-0.72, -0.16, -0.85 + Math.sin(t * 11 + 1) * 0.05];
    p.head = [0.12, Math.sin(t * 0.6) * 0.1, 0];
  } else if (how === 'lezen') {
    const page = inside > 8 && inside < 9 ? Math.sin((inside - 8) * Math.PI) : 0;
    p.l = [-0.75, 0.05, -0.95]; p.r = [-0.75 - page * 0.2, -0.05 - page * 0.5, -0.95 - page * 0.3];
    p.head[1] = Math.sin(t * 1.3) * 0.16;
  } else {
    p.l = [-0.72, 0.3, -0.85];
    p.r = [-0.78 + Math.sin(t * 5) * 0.03, -0.18 + Math.sin(t * 1.1) * 0.1, -0.85 + Math.sin(t * 9) * 0.05];
  }
}

export const EMOTE_TIME = 4.5;
const EMOTES = {
  zwaai(p, t) { p.r = [-0.2, 2.5, 0]; p.rf = 0.35 + Math.sin(t * 9) * 0.45; p.head = [-0.05, 0.1, 0.12]; p.lean = 0; },
  klap(p, t) { const c = Math.abs(Math.sin(t * 9)) * 0.32; p.l = [-1.1, 0.35 - c, -0.8]; p.r = [-1.1, -0.35 + c, -0.8]; p.lf = 0.35; p.rf = -0.35; p.head = [0, 0, Math.sin(t * 4.5) * 0.08]; p.lean = 0; },
  denk(p, t) { p.r = [-1.0, -0.35, -1.9]; p.l = [-0.5, 0.35, -1.0]; p.head = [-0.18, 0.35, 0.16 + Math.sin(t * 1.5) * 0.05]; p.lean = 0.02; },
  juich(p, t, seated) { const j = Math.abs(Math.sin(t * 6)); p.y += seated ? j * 0.05 : j * 0.24; p.l = [0, -2.7 + Math.sin(t * 12) * 0.12, 0]; p.r = [0, 2.7 - Math.sin(t * 12) * 0.12, 0]; p.head = [-0.2, 0, 0]; p.lean = 0; },
  slaap(p, t, seated) { p.closed = true; p.lean = seated ? 0.42 : 0.1; p.head = [0.5 + Math.sin(t * 1.6) * 0.05, 0, 0.18]; p.l = seated ? [-1.1, 0.3, -0.75] : [0, -0.08, 0]; p.r = seated ? [-1.1, -0.3, -0.75] : [0, 0.08, 0]; },
  spier(p, t) { const f = Math.sin(t * 5) * 0.25; p.l = [0, -1.5, 0]; p.lf = -1.75 + f; p.r = [0, 1.5, 0]; p.rf = 1.75 - f; p.head = [-0.05, Math.sin(t * 2.5) * 0.5, 0]; p.lean = 0; },
  dans(p, t, seated) { const b = Math.sin(t * 7); p.x = b * 0.07; p.y += Math.abs(b) * 0.05; p.roll = b * 0.1; p.head = [0, b * 0.25, -b * 0.15]; p.l = [-0.9 - b * 0.7, -0.35, -0.9]; p.r = [-0.9 + b * 0.7, 0.35, -0.9]; p.lean = 0; if (!seated) { p.liftL = Math.max(0, b) * 0.7; p.liftR = Math.max(0, -b) * 0.7; p.turn = Math.sin(t * 1.75) * 0.5; } },
  robot(p, t, seated) { const s = Math.floor(t * 2.6) % 4; p.head = [0, [0.6, 0, -0.6, 0][s], 0]; p.l = [[0, -1.5, -1.5, 0][s], -0.15, [0, 0, -1.5, -1.5][s]]; p.r = [[-1.5, 0, 0, -1.5][s], 0.15, [-1.5, -1.5, 0, 0][s]]; p.lean = 0; if (!seated) p.turn = [0.4, 0, -0.4, 0][s]; },
};
