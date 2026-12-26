// Het podium: tekent de 3D-wereld en regisseert de camera.
import * as THREE from '../vendor/three.module.min.js';
import { Kit, dispose, glow } from './kit.js';
import { Avatar, EMOTE_TIME } from './avatar.js';
import { buildRoom, deskThings, SEAT } from './rooms.js';
import { furniture } from './furniture.js';
import { seatPeople, hash } from './study.js';
import { route, walkAt } from './walk.js';
import { GRID, WALLS, FLOORS, item, footprint } from './items.js';

const CELL = 0.8, HALF = GRID * CELL / 2, FRAME = 1000 / 30;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

function lights(scene, { hemi, sun, points = [] }, reach) {
  scene.add(new THREE.HemisphereLight(...hemi));
  const light = new THREE.DirectionalLight(sun[0], sun[1]);
  light.position.set(...sun[2]);
  light.castShadow = true;
  light.shadow.mapSize.set(1536, 1536);
  light.shadow.bias = -0.0006;
  light.shadow.normalBias = 0.02;
  Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 24 });
  scene.add(light);
  for (const at of points) { const lamp = new THREE.PointLight('#ffb765', 9, 6, 1.6); lamp.position.set(...at); scene.add(lamp); }
}

export class Stage {
  people = new Map(); // id -> { person, avatar, group, seat }
  shot = null;
  onShot = () => {};
  onPick = () => {};
  now = Date.now;
  seats = new Map(); // id -> nummer van de stoel
  walks = new Map(); // id -> { since, from }: wie al binnenliep, komt niet nog eens door de deur

  constructor(canvas, tags) {
    this.canvas = canvas;
    this.tags = tags;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 60);
    this.scene = new THREE.Scene();
    const resize = new ResizeObserver(() => this.resize());
    resize.observe(canvas.parentElement);
    this.resize();
    canvas.addEventListener('click', (event) => this.click(event));
    let last = 0;
    const loop = (now) => {
      requestAnimationFrame(loop);
      if (now - last < FRAME - 3 || this.stopped) return;
      last = now;
      this.draw(now / 1000);
    };
    requestAnimationFrame(loop);
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    Object.assign(this, { w, h });
  }
  clear(kind) {
    dispose(this.scene);
    this.camera.clearViewOffset();
    this.scene = new THREE.Scene();
    this.people.forEach(({ tag }) => tag?.remove());
    this.people.clear();
    Object.assign(this, { kind, shot: null, room: null, actor: null });
    this.onShot(null);
  }

  // --- Een studieruimte ---
  showRoom(id) {
    if (this.kind === 'room' && this.roomId === id) return;
    this.clear('room');
    this.roomId = id;
    this.room = buildRoom(id);
    this.scene.background = new THREE.Color(this.room.sky);
    this.scene.add(this.room.root);
    lights(this.scene, this.room, 7.5);
    this.seats = new Map();
    this.arrows = this.room.seats.map(({ x, z }) => {
      const arrow = new Kit().tube('#ffd23f', [0.16, 0.01, 0.42], [0, 0, 0]).mesh(glow, false);
      arrow.position.set(x, 1.3, z);
      arrow.visible = false;
      this.scene.add(arrow);
      return arrow;
    });
  }
  // people: { id, name, look, how, paused, seat, arrived, emote: { id, at } }. arrived: wanneer iemand begon, als dat net was.
  // choosing: jij zit nog niet, dus toon de vrije stoelen.
  setPeople(people, choosing = false) {
    if (this.kind !== 'room') return;
    this.seats = seatPeople(people, this.room.seats.length);
    const taken = new Set(this.seats.values());
    this.arrows.forEach((arrow, n) => { arrow.visible = choosing && !taken.has(n); });
    for (const [id, entry] of this.people) {
      if (this.seats.has(id)) continue;
      dispose(entry.group);
      dispose(entry.avatar.root);
      entry.tag.remove();
      this.people.delete(id);
      if (this.shot?.id === id) this.shot = null;
    }
    for (const person of people) {
      if (!this.seats.has(person.id)) continue;
      let entry = this.people.get(person.id);
      const key = JSON.stringify([person.look, person.how]);
      if (!entry) {
        entry = { at: { x: 0, z: 0, ry: 0, sit: 1 }, group: new THREE.Group(), avatar: new Avatar(person.look), phase: hash(person.id) % 97, tag: document.createElement('div') };
        entry.tag.className = 'tag';
        this.tags.append(entry.tag);
        this.scene.add(entry.group, entry.avatar.root);
        this.people.set(person.id, entry);
      } else if (entry.key !== key) entry.avatar.dress(person.look);
      if (entry.key !== key) {
        if (entry.things) dispose(entry.things);
        entry.things = deskThings(person.how);
        entry.group.add(entry.things);
        entry.key = key;
      }
      this.settle(entry, person);
      const at = person.emote?.at ?? 0;
      if (entry.emoteAt !== undefined && at > entry.emoteAt && this.now() - at < 15_000) {
        entry.playing = { id: person.emote.id, from: performance.now() / 1000 };
      }
      entry.emoteAt = at;
      entry.person = person;
      entry.tag.replaceChildren(person.name, Object.assign(document.createElement('small'), { textContent: person.time }));
      entry.tag.classList.toggle('me', Boolean(person.me));
      entry.tag.classList.toggle('paused', Boolean(person.paused));
    }
  }
  // Zet iemand op zijn stoel. Wie net begon komt door de deur, wie een andere stoel kiest loopt erheen.
  settle(entry, person) {
    const number = this.seats.get(person.id);
    if (entry.number === number) return;
    const seat = this.room.seats[number], now = performance.now() / 1000, before = entry.seat;
    Object.assign(entry, { number, seat, path: null });
    entry.group.position.set(seat.x, 0, seat.z);
    entry.group.rotation.y = seat.ry;
    if (calm.matches) return;
    if (before) Object.assign(entry, { path: route(before, seat), from: now });
    else if (this.room.door && person.arrived) {
      const known = this.walks.get(person.id);
      if (known?.since !== person.arrived) this.walks.set(person.id, { since: person.arrived, from: now });
      Object.assign(entry, { path: route(this.room.door, seat), from: this.walks.get(person.id).from });
      if (!this.shot?.id && known?.since !== person.arrived) { this.view = -1; this.cut(); } // een hoek waarin je de deur ziet
    }
  }
  move(entry, now, step) {
    const { seat, path, avatar } = entry;
    const at = path ? walkAt(path, seat, Math.max(0, now - entry.from)) : { x: seat.x, z: seat.z, ry: seat.ry, sit: 1, walking: false };
    if (at.sit === 1) entry.path = null;
    const { root } = avatar, turn = Math.atan2(Math.sin(at.ry - root.rotation.y), Math.cos(at.ry - root.rotation.y));
    root.position.set(at.x, 0, at.z);
    root.rotation.y += entry.at.placed && at.sit < 1 ? turn * Math.min(1, step * 11) : turn;
    entry.at = { ...at, placed: true };
    if (entry.things) entry.things.visible = at.sit === 1;
  }
  act(id, emote) {
    const entry = this.people.get(id);
    if (!entry) return;
    entry.playing = { id: emote, from: performance.now() / 1000 };
  }
  // De camera filmt altijd de hele ruimte en wisselt van hoek. Met een id kijkt hij even naar die persoon.
  cut(id = null) {
    if (this.kind !== 'room' || (id && !this.people.has(id))) return;
    if (!id) this.view = ((this.view ?? -1) + 1) % this.room.views.length;
    this.shot = { id, from: performance.now() / 1000, long: id ? 6 : 16 };
    this.onShot(id ? this.people.get(id).person : null);
  }
  aim(now) {
    if (!this.shot || now - this.shot.from > this.shot.long) this.cut();
    const { id, from, long } = this.shot;
    const u = calm.matches ? 0.5 : Math.min(1, (now - from) / long);
    if (!id) return this.frame((this.room.views[this.view] + (u - 0.5) * 14) * Math.PI / 180);
    const { seat } = this.people.get(id);
    const f = V(Math.sin(seat.ry), 0, Math.cos(seat.ry)), s = V(f.z, 0, -f.x);
    this.camera.clearViewOffset();
    this.camera.position.set(seat.x, 2.35, seat.z).addScaledVector(f, 2.2).addScaledVector(s, 1.3 - u * 0.4);
    this.camera.lookAt(seat.x, 0.95, seat.z);
    this.lens(this.w / this.h < 1 ? 50 : 42);
  }
  // Zoekt de kleinste afstand waarop elke stoel in beeld past, met boven plaats voor de knoppen.
  frame(angle) {
    const { camera, w, h } = this, tilt = 0.76, room = 1 - 2 * Math.min(90, h * 0.22) / h;
    this.lens(30);
    camera.clearViewOffset();
    const { door } = this.room;
    const points = this.room.seats.flatMap(({ x, z, ry }) => [V(x, 0, z), V(x, 2.1, z), V(x + Math.sin(ry) * 0.9, 0, z + Math.cos(ry) * 0.9)]);
    if (door) points.push(V(door.x, 0, door.lane), V(door.x, 1.9, door.lane));
    const mid = V(0, 0, 0);
    this.room.seats.forEach(({ x, z }) => mid.add(V(x, 0, z).divideScalar(this.room.seats.length)));
    const away = V(Math.sin(angle) * Math.cos(tilt), Math.sin(tilt), Math.cos(angle) * Math.cos(tilt));
    let near = 6, far = 45, box = null;
    for (let step = 0; step < 14; step++) {
      const reach = (near + far) / 2;
      camera.position.copy(mid).addScaledVector(away, reach);
      camera.lookAt(mid);
      camera.updateMatrixWorld();
      box = new THREE.Box2();
      for (const point of points) { const p = point.clone().project(camera); box.expandByPoint(new THREE.Vector2(p.x, p.y)); }
      const wide = 2 - Math.min(0.5, 110 / w); // aan de randen past nog een halve naam
      if (box.max.x - box.min.x > wide || box.max.y - box.min.y > 1 + room - 0.12) near = reach; else far = reach;
    }
    const centre = box.getCenter(new THREE.Vector2());
    camera.setViewOffset(w, h, centre.x * w / 2, (((room - 1) / 2 + 0.03) - centre.y) * h / 2, w, h);
  }
  lens(fov) {
    if (this.camera.fov === fov) return;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }
  // Zet elke naam boven het hoofd, en schuift namen die elkaar raken uit elkaar.
  place() {
    const seen = [];
    for (const { at, tag } of this.people.values()) {
      const p = V(at.x, 2.1 - at.sit * 0.38, at.z).project(this.camera);
      tag.hidden = p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1;
      if (tag.hidden) continue;
      const half = tag.offsetWidth / 2;
      seen.push({ tag, half, tall: tag.offsetHeight, x: THREE.MathUtils.clamp((p.x + 1) / 2 * this.w, half + 4, this.w - half - 4), y: (1 - p.y) / 2 * this.h });
    }
    seen.sort((a, b) => b.y - a.y);
    seen.forEach((one, n) => {
      for (const other of seen.slice(0, n)) if (Math.abs(one.x - other.x) < one.half + other.half + 2 && one.y > other.y - other.tall - 2 && one.y - one.tall < other.y) one.y = other.y - other.tall - 2;
      one.tag.style.transform = `translate(${one.x.toFixed(1)}px, ${one.y.toFixed(1)}px) translate(-50%, -100%)`;
    });
  }

  // --- Je mannetje van dichtbij ---
  showStudio(look) {
    const key = JSON.stringify(look);
    if (this.kind === 'studio') {
      if (this.lookKey !== key) this.actor.dress(look);
      this.lookKey = key;
      return;
    }
    this.clear('studio');
    this.lookKey = key;
    this.scene.background = new THREE.Color('#ffd23f');
    this.actor = new Avatar(look);
    this.scene.add(this.actor.root, new Kit().tube('#e5484d', [1.05, 1.1, 0.12], [0, -0.06, 0], {}, 48).tube('#f5f1e6', [0.9, 0.9, 0.02], [0, 0.0, 0], {}, 48).tube('#f0bf26', [9, 9, 0.02], [0, -0.13, 0], {}, 40).mesh());
    lights(this.scene, { hemi: ['#fff8e6', '#e0a83a', 2.2], sun: ['#ffffff', 1.9, [3, 6, 5]] }, 3);
  }
  // --- De top drie van de ranglijst ---
  showPodium(three) {
    const key = JSON.stringify(three);
    if (this.kind === 'podium' && this.podiumKey === key) return;
    this.clear('podium');
    this.podiumKey = key;
    this.scene.background = new THREE.Color('#3559c7');
    const k = new Kit().tube('#2b4aac', [9, 9, 0.02], [0, -0.01, 0], {}, 40);
    this.actors = three.map((look, n) => {
      const x = [0, -1.05, 1.05][n], h = [0.75, 0.5, 0.32][n];
      k.round(['#ffd23f', '#e8ecf6', '#e8955a'][n], [1, h, 0.9], [x, h / 2, 0], {}, 0.05, 2);
      const avatar = new Avatar(look);
      avatar.root.position.set(x, h, 0);
      this.scene.add(avatar.root);
      return avatar;
    });
    for (let n = 0; n < 46; n++) k.box(['#ffd23f', '#e5484d', '#f5f1e6', '#2ba7b5'][n % 4], [0.09, 0.05, 0.01], [((n * 37) % 60) / 10 - 3, 0.9 + ((n * 53) % 34) / 10, -1.6 - (n % 5) * 0.2], { rz: n });
    this.scene.add(k.mesh());
    lights(this.scene, { hemi: ['#ffffff', '#5f7fe0', 2.1], sun: ['#fff1cf', 1.9, [3, 6, 5]] }, 4);
  }
  // --- Een huis ---
  showHome(home, look, chosen = null) {
    const key = JSON.stringify([home, look, chosen]);
    if (this.kind === 'home' && this.homeKey === key) return;
    this.clear('home');
    this.homeKey = key;
    this.home = home;
    this.scene.background = new THREE.Color('#9fd3ee');
    const S = GRID * CELL, wall = WALLS[home.wall], walls = new Kit();
    walls.box(FLOORS[home.floor], [S + 0.16, 0.16, S + 0.16], [0, -0.08, 0]);
    for (let n = 1; n < GRID; n++) { const p = n * CELL - HALF; walls.box('#000000', [S, 0.002, 0.008], [0, 0.001, p]).box('#000000', [0.008, 0.002, S], [p, 0.001, 0]); }
    walls.parts.slice(1).forEach((part) => { part.paint = `#${new THREE.Color(FLOORS[home.floor]).offsetHSL(0, 0, -0.06).getHexString()}`; });
    walls.box(wall, [S + 0.16, 2.5, 0.12], [0, 1.2, -HALF - 0.06]).box(wall, [0.12, 2.5, S + 0.16], [-HALF - 0.06, 1.2, 0]);
    walls.box('#f5f1e6', [S, 0.14, 0.03], [0, 0.07, -HALF + 0.01]).box('#f5f1e6', [0.03, 0.14, S], [-HALF + 0.01, 0.07, 0]);
    walls.box('#f5f1e6', [1.4, 1.1, 0.05], [0.7, 1.55, -HALF]).box('#bfe7fb', [1.24, 0.94, 0.06], [0.7, 1.55, -HALF]).box('#f5f1e6', [0.05, 0.94, 0.08], [0.7, 1.55, -HALF]).box('#f5f1e6', [1.5, 0.07, 0.18], [0.7, 1.0, -HALF + 0.04]);
    walls.box('#e5484d', [0.05, 0.7, 0.9], [-HALF, 1.6, 0.5]).box('#ffd23f', [0.06, 0.5, 0.7], [-HALF, 1.6, 0.5]).ball('#e5484d', 0.14, [-HALF + 0.02, 1.62, 0.5], { sx: 0.2 });
    const base = walls.mesh();
    this.pieces = home.items.map((piece, n) => {
      const mesh = furniture(piece.id), { x, z, w, d } = footprint(piece);
      mesh.position.set((x + w / 2) * CELL - HALF, 0, (z + d / 2) * CELL - HALF);
      mesh.rotation.y = -piece.r * Math.PI / 2;
      mesh.userData.index = n;
      if (n === chosen) this.scene.add(new Kit().round('#ffd23f', [w * CELL, 0.03, d * CELL], [mesh.position.x, 0.02, mesh.position.z], {}, 0.014).mesh());
      this.scene.add(mesh);
      return mesh;
    });
    this.floor = base;
    this.scene.add(base);
    const used = new Set(home.items.filter(({ id }) => !item(id).flat).flatMap((piece) => { const { x, z, w, d } = footprint(piece); return Array.from({ length: w * d }, (_, n) => `${x + (n % w)},${z + Math.floor(n / w)}`); }));
    const free = [[3, 3], [3, 4], [4, 3], [2, 4], [4, 4], [2, 3], [5, 5], [3, 5], [5, 3], [1, 5], [2, 2], [5, 2]].find((cell) => !used.has(cell.join()));
    if (free) {
      this.actor = new Avatar(look);
      this.actor.root.position.set((free[0] + 0.5) * CELL - HALF, 0, (free[1] + 0.5) * CELL - HALF);
      this.actor.root.rotation.y = Math.PI / 4;
      this.scene.add(this.actor.root);
    }
    lights(this.scene, { hemi: ['#ffffff', '#c9a27a', 2.1], sun: ['#fff0cc', 2.1, [5, 8, 4]] }, 5);
  }
  click(event) {
    if (this.kind === 'studio') return this.onPick({ actor: true });
    if (this.kind === 'room') {
      if (this.shot?.id) return this.cut();
      const box = this.canvas.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top;
      const far = (sx, sy, sz) => { const p = V(sx, sy, sz).project(this.camera); return Math.hypot((p.x + 1) / 2 * this.w - x, (1 - p.y) / 2 * this.h - y); };
      const taken = new Set(this.seats.values());
      const near = [
        ...[...this.people].map(([id, { at }]) => ({ id, far: far(at.x, 1.1, at.z) })),
        ...this.room.seats.flatMap((seat, n) => (taken.has(n) ? [] : [{ seat: n, far: Math.min(far(seat.x, 0.5, seat.z), far(seat.x, 1.3, seat.z)) }])),
      ].sort((a, b) => a.far - b.far)[0];
      if (!(near?.far < 45)) return this.cut();
      return near.id ? this.cut(near.id) : this.onPick({ seat: near.seat });
    }
    if (this.kind !== 'home') return;
    const box = this.canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((event.clientX - box.left) / box.width * 2 - 1, 1 - (event.clientY - box.top) / box.height * 2), this.camera);
    const hit = ray.intersectObjects(this.pieces)[0];
    const point = ray.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), 0), V(0, 0, 0));
    const cell = point && { x: Math.floor((point.x + HALF) / CELL), z: Math.floor((point.z + HALF) / CELL) };
    this.onPick({ index: hit?.object.userData.index ?? null, cell: cell && [cell.x, cell.z].every((v) => v >= 0 && v < GRID) ? cell : null });
  }
  play(id) { this.acting = { id, from: performance.now() / 1000 }; }

  draw(now) {
    if (!this.w) return;
    const emote = (playing) => (playing && now - playing.from < EMOTE_TIME ? { id: playing.id, t: Math.max(0, now - playing.from) } : null);
    const t = calm.matches ? 0 : now;
    if (this.kind === 'room') {
      const step = Math.min(0.1, now - (this.drawn ?? now)), { door } = this.room;
      this.drawn = now;
      let open = false;
      for (const entry of this.people.values()) {
        const { avatar, person, phase, playing } = entry;
        this.move(entry, now, step);
        const { x, z, sit, walking } = entry.at;
        open ||= Boolean(door) && walking && Math.hypot(x - door.x, z - door.z) < 2.3;
        avatar.pose(t + phase, { how: person.how, seat: SEAT, sit, walk: walking, paused: person.paused, emote: walking ? null : emote(playing) });
      }
      if (door) door.leaf.rotation.y += ((open ? 1.75 : 0) - door.leaf.rotation.y) * Math.min(1, step * 8);
      this.arrows.forEach((arrow, n) => { arrow.position.y = 1.3 + Math.sin(t * 3 + n * 0.5) * 0.05; });
      this.aim(now);
    } else if (this.kind === 'studio') {
      this.actor.pose(t, { emote: emote(this.acting) });
      this.actor.root.rotation.y = Math.sin(t * 0.5) * 0.35;
      this.camera.position.set(0, 1.3, 4.9);
      this.camera.lookAt(0, 0.92, 0);
      this.lens(this.w / this.h < 0.8 ? 44 : 34);
    } else if (this.kind === 'podium') {
      this.actors.forEach((avatar, n) => avatar.pose(t + n * 3, { emote: n === 0 && (t % 9) < 3 ? { id: 'juich', t: t % 9 } : null }));
      this.camera.position.set(0, 2.0, 6.1);
      this.camera.lookAt(0, 1.32, 0);
      this.lens(this.w / this.h < 0.8 ? 48 : 36);
    } else if (this.kind === 'home') {
      this.actor?.pose(t, { emote: emote(this.acting) });
      this.camera.position.set(6.4, 6.2, 6.4);
      this.camera.lookAt(-0.15, 0.55, -0.15);
      this.lens(this.w / this.h < 1 ? 46 : 36);
    }
    this.renderer.render(this.scene, this.camera);
    if (this.kind === 'room') this.place();
  }
}

// --- Plaatjes voor de winkel ---
let photo = null;
const photos = new Map();
export function picture(entry, look) {
  const key = entry.kind === 'huis' ? entry.id : entry.id + JSON.stringify(look);
  if (photos.has(key)) return photos.get(key);
  if (!photo) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(168, 168, false);
    const scene = new THREE.Scene();
    lights(scene, { hemi: ['#ffffff', '#c9b79a', 2.3], sun: ['#ffffff', 1.8, [3, 6, 5]] }, 3);
    photo = { renderer, scene, camera: new THREE.PerspectiveCamera(30, 1, 0.1, 40) };
  }
  const { renderer, scene, camera } = photo;
  let object, aim, away;
  if (entry.kind === 'huis') {
    object = furniture(entry.id);
    object.geometry.computeBoundingSphere();
    const { center, radius } = object.geometry.boundingSphere;
    aim = center.clone(); away = V(0.55, 0.5, 1).normalize().multiplyScalar(radius * 3.7);
  } else {
    const avatar = new Avatar({ ...look, ...(entry.kind === 'emote' ? {} : { [entry.kind]: entry.id }) });
    avatar.pose(1, entry.kind === 'emote' ? { emote: { id: entry.id.slice(6), t: 1.35 } } : {});
    avatar.head.rotation.y = entry.kind === 'emote' ? avatar.head.rotation.y : 0;
    object = avatar.root;
    if (entry.kind === 'top') { aim = V(0, 0.85, 0); away = V(0.5, 0.15, 1.9); }
    else if (entry.kind === 'emote') { aim = V(0, 1.0, 0); away = V(0.6, 0.2, 4.2); }
    else { aim = V(0, 1.5, 0); away = V(0.7, 0.35, 2.1); }
  }
  scene.add(object);
  camera.position.copy(aim).add(away);
  camera.lookAt(aim);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL();
  dispose(object);
  if (photos.size > 400) photos.clear();
  photos.set(key, url);
  return url;
}
