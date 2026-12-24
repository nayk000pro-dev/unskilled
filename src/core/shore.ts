import * as exact from './exact';
import { call, prize, type Stand } from './events';
import { TILE, type TileMap } from './map';
import type { Rng } from './rng';
import type { Commands } from './types';
import type { World } from './world';
import type { Room, Zone } from './zone';

/** Événements de la Plage : chariot de glaces à escorter, beach-volley contre une otarie, détecteur de trésors. */
type Point = { x: number; y: number };

/** `ice` va de 1 à 0 : une boule de glace par tiers. `ambush` : embuscades déjà venues. `busy` : arrêté par des gourmands. */
export interface Cart extends Stand { track: Point[]; px: number; py: number; leg: number; gone: number; length: number; ice: number; ambush: number; rolling: boolean; busy: boolean }
/** Terrain : le héros du côté des grandes coordonnées, l'otarie en face. */
export interface Court extends Point { along: 'x' | 'y' }
export interface Flight { fromX: number; fromY: number; toX: number; toY: number; t: number; time: number; by: 'hero' | 'seal'; smash: boolean }
export interface Volley extends Stand { court: Court; seal: Point & { px: number; py: number; hop: number }; ball: Flight | null; mine: number; theirs: number; rally: number; count: number; pause: number; lock: number; down: boolean; tries: number }
export interface Hunt extends Stand { left: number; spots: Stand[]; found: number }

const stand = (at: Point): Stand => ({ x: at.x, y: at.y, state: 'open', held: 0, armed: false, swallow: false });
const far = (a: Point, b: Point) => exact.hypot(a.x - b.x, a.y - b.y);

export const wakeCart = (track: Point[]): Cart => {
  const at = track[0]!, length = track.reduce((n, p, i) => n + (i ? far(p, track[i - 1]!) : 0), 0);
  return { ...stand(at), track, px: at.x, py: at.y, leg: 1, gone: 0, length, ice: 1, ambush: 0, rolling: false, busy: false };
};
export const wakeVolley = (court: Court, length: number): Volley => {
  const seal = onCourt(court, -length / 2, 0);
  return { ...stand(onCourt(court, length / 2, 0)), court, seal: { ...seal, px: seal.x, py: seal.y, hop: 0 }, ball: null, mine: 0, theirs: 0, rally: 0, count: 0, pause: 0, lock: 0, down: true, tries: 0 };
};
export const wakeHunt = (at: Point, spots: Point[]): Hunt => ({ ...stand(at), left: 0, spots: spots.map(stand), found: 0 });

/** Point du terrain : `u` dans la longueur (le filet est à 0, le héros du côté positif), `v` dans la largeur. */
export const onCourt = (c: Court, u: number, v: number): Point => (c.along === 'x' ? { x: c.x + u, y: c.y + v } : { x: c.x + v, y: c.y + u });
export const offCourt = (c: Court, p: Point) => (c.along === 'x' ? { u: p.x - c.x, v: p.y - c.y } : { u: p.y - c.y, v: p.x - c.x });
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

// --- Placement -----------------------------------------------------------------------------------

/** Un rectangle de sable sans mur, le plus loin possible des meutes. Les rochers qui gênaient ont été enlevés. */
export function courtAt(zone: Zone, rooms: readonly Room[], rng: Rng, length: number, width: number): Court | null {
  const around = (c: Court, p: Point, margin: number) => { const q = offCourt(c, p); return Math.abs(q.u) < length + margin && Math.abs(q.v) < width + margin; };
  const all: { c: Court; crowd: number }[] = [];
  for (const r of rooms) for (let j = 2; j < zone.roomSize / TILE - 1; j += 0.5) for (let i = 2; i < zone.roomSize / TILE - 1; i += 0.5) for (const along of ['x', 'y'] as const) {
    const c: Court = { x: r.gx * zone.roomSize + i * TILE, y: r.gy * zone.roomSize + j * TILE, along };
    let flat = true;
    for (let u = -1; u <= 1 && flat; u += 0.125) for (let v = -1; v <= 1 && flat; v += 0.2) { const p = onCourt(c, u * (length + 8), v * (width + 8)); flat = !zone.map.solidAt(p.x, p.y); }
    if (flat) all.push({ c, crowd: zone.spawns.filter((s) => around(c, s, 40)).length });
  }
  if (all.length === 0) return null;
  const calm = Math.min(...all.map((a) => a.crowd)), { c } = rng.pick(all.filter((a) => a.crowd === calm));
  zone.obstacles = zone.obstacles.filter((o) => !around(c, o, o.r + 10));
  return c;
}

/** Cachettes du détecteur : à quelques pas de marche du départ, et loin les unes des autres. */
export function bury(zone: Zone, from: Point, rng: Rng, near: number, away: number, n: number): Point[] | null {
  const map: TileMap = zone.map, open: Point[] = [], out: Point[] = [];
  map.flowTo(from.x, from.y);
  for (const r of zone.rooms) {
    if (r.kind !== 'normal') continue;
    for (let y = r.gy * zone.roomSize + TILE * 1.5; y < (r.gy + 1) * zone.roomSize - TILE; y += TILE) for (let x = r.gx * zone.roomSize + TILE * 1.5; x < (r.gx + 1) * zone.roomSize - TILE; x += TILE) {
      const steps = map.distanceAt(x, y) * TILE;
      // Un paravent devant la cachette la masquerait à l'écran.
      const hidden = map.solidAt(x + TILE, y) || map.solidAt(x, y + TILE) || map.solidAt(x + TILE, y + TILE);
      if (!hidden && !map.solidAt(x, y) && steps >= near && steps <= away && zone.obstacles.every((o) => far(o, { x, y }) > o.r + 50)) open.push({ x, y });
    }
  }
  while (out.length < n) {
    const left = open.filter((p) => out.every((q) => far(p, q) > 270));
    if (left.length === 0) return null;
    out.push(rng.pick(left));
  }
  return out;
}

// --- Chariot de glaces ---------------------------------------------------------------------------

/** Boules de glace encore entières, de 0 à 3. */
export const scoops = (c: Cart) => Math.ceil(c.ice * 3 - 1e-9);

export function depart(w: World, c: Cart): void {
  c.state = 'running';
  w.events.push({ type: 'cart', what: 'go', x: c.x, y: c.y });
}

/** Il avance tant que le héros est près et qu'aucun gourmand ne l'entoure. La glace fond, sauf sous un parasol. */
function stepCart(w: World, dt: number): void {
  const c = w.cart, def = w.data.events.summer.cart, h = w.hero;
  if (!c) return;
  c.px = c.x; c.py = c.y;
  if (c.state !== 'running') return;
  const licking = w.enemies.filter((e) => e.alive && e.state !== 'sleep' && far(e, c) < def.lick).length;
  c.busy = licking > 0;
  c.rolling = !c.busy && far(h, c) < def.escort;
  const before = scoops(c);
  if (!w.zone!.shade?.some((s) => far(s, c) < s.r)) c.ice -= (dt / def.melt) * (c.busy ? def.greed : 1);
  if (c.ice <= 0) { spoil(w, c); return; }
  if (scoops(c) < before) w.events.push({ type: 'cart', what: 'scoop', x: c.x, y: c.y });
  if (!c.rolling) return;
  let go = def.speed * dt;
  while (go > 0 && c.leg < c.track.length) {
    const to = c.track[c.leg]!, d = far(to, c);
    if (d <= go) { c.x = to.x; c.y = to.y; go -= d; c.gone += d; c.leg++; continue; }
    c.x += ((to.x - c.x) / d) * go; c.y += ((to.y - c.y) / d) * go; c.gone += go; go = 0;
  }
  if (c.leg >= c.track.length) {
    c.state = 'won'; c.rolling = false;
    h.heat = 0;
    w.events.push({ type: 'cart', what: 'won', x: c.x, y: c.y });
    prize(w, c, { ...def.prize, items: def.prize.items + scoops(c) - 1 });
    return;
  }
  if (c.ambush >= def.ambushes.length || c.gone < c.length * def.ambushes[c.ambush]!) return;
  c.ambush++;
  call(w, c, Array.from({ length: def.pack + Math.floor(w.level / def.more) }, () => w.rng.pick(def.kinds)), 0);
  w.events.push({ type: 'cart', what: 'ambush', x: c.x, y: c.y });
}

/** Tout a fondu : il reste une grande flaque bien fraîche. */
function spoil(w: World, c: Cart): void {
  c.state = 'lost'; c.ice = 0; c.rolling = c.busy = false;
  w.slush.push({ x: c.x, y: c.y, r: 110, t: 20 });
  w.events.push({ type: 'cart', what: 'lost', x: c.x, y: c.y });
}

// --- Beach-volley --------------------------------------------------------------------------------

export function kickoff(w: World, v: Volley): void {
  Object.assign(v, { state: 'running', count: w.data.events.summer.volley.count, ball: null, mine: 0, theirs: 0, rally: 0, pause: 0, lock: 0, down: true });
  v.tries++;
  w.events.push({ type: 'volley', what: 'ready', x: v.x, y: v.y });
}

/** Une frappe renvoie le ballon si le héros est à la bonne place. Au tout dernier moment, elle smashe. */
export function swing(w: World, cmd: Commands): void {
  const v = w.match, def = w.data.events.summer.volley, h = w.hero;
  if (v?.state !== 'running') return;
  const pressed = cmd.attack && !v.down;
  v.down = cmd.attack;
  const b = v.ball;
  if (!pressed || v.lock > 0 || b?.by !== 'seal') return;
  const left = b.time - b.t, there = exact.hypot(h.x - b.toX, h.y - b.toY) <= def.arm;
  if (!there || left > def.window) {
    v.lock = def.miss;
    if (there) w.events.push({ type: 'volley', what: 'early', x: h.x, y: h.y });
    return;
  }
  const smash = left <= def.perfect, aim = offCourt(v.court, { x: cmd.aimX, y: cmd.aimY });
  const to = onCourt(v.court, clamp(aim.u, -def.length + 18, -34), clamp(aim.v, -def.width + 18, def.width - 18));
  v.rally++;
  v.ball = { fromX: b.toX, fromY: b.toY, toX: to.x, toY: to.y, t: 0, time: smash ? def.smash : def.soft, by: 'hero', smash };
  w.events.push({ type: 'volley', what: smash ? 'smash' : 'hit', x: b.toX, y: b.toY });
}

function stepVolley(w: World, dt: number): void {
  const v = w.match, def = w.data.events.summer.volley, h = w.hero;
  if (!v) return;
  const s = v.seal;
  s.px = s.x; s.py = s.y;
  s.hop = Math.max(0, s.hop - dt * 3);
  if (v.state !== 'running') return;
  // Chacun son côté du filet.
  const at = offCourt(v.court, h), u = clamp(at.u, 16, def.length + 50), side = clamp(at.v, -def.width - 45, def.width + 45);
  if (u !== at.u || side !== at.v) { Object.assign(h, onCourt(v.court, u, side)); w.collide(h, 16); }
  v.lock -= dt;
  const walk = (to: Point, speed: number) => { const d = far(to, s), go = Math.min(d, speed * dt); if (d > 0.5) { s.x += ((to.x - s.x) / d) * go; s.y += ((to.y - s.y) / d) * go; } };
  const home = onCourt(v.court, -def.length / 2, 0);
  if (v.count > 0) {
    const before = Math.ceil(v.count);
    v.count -= dt;
    if (v.count <= 0) serve(w, v);
    else if (Math.ceil(v.count) < before) w.events.push({ type: 'volley', what: 'ready', x: v.x, y: v.y });
    return;
  }
  const b = v.ball;
  if (!b) {
    walk(home, def.seal.speed);
    v.pause -= dt;
    if (v.pause <= 0) serve(w, v);
    return;
  }
  b.t += dt;
  if (b.by === 'seal') {
    walk(home, def.seal.speed);
    if (b.t > b.time + def.late) point(w, v, false);
    return;
  }
  // Plus l'échange dure, plus elle fatigue.
  if (b.t > def.seal.react) walk({ x: b.toX, y: b.toY }, (def.seal.speed + def.seal.keen * v.mine) * Math.max(0.5, 1 - v.rally * def.seal.tire));
  if (b.t < b.time) return;
  if (exact.hypot(s.x - b.toX, s.y - b.toY) <= def.seal.reach) { s.hop = 1; send(w, v, b.toX, b.toY); }
  else point(w, v, true);
}

const serve = (w: World, v: Volley) => { v.rally = 0; v.seal.hop = 1; send(w, v, v.seal.x, v.seal.y); };

/** L'otarie envoie le ballon là où le héros n'est pas. */
function send(w: World, v: Volley, x: number, y: number): void {
  const def = w.data.events.summer.volley, h = w.hero;
  let to = onCourt(v.court, def.length / 2, 0);
  for (let i = 0; i < 12; i++) {
    to = onCourt(v.court, w.rng.range(34, def.length - 18), w.rng.range(-def.width + 18, def.width - 18));
    if (far(to, h) > 70) break;
  }
  v.ball = { fromX: x, fromY: y, toX: to.x, toY: to.y, t: 0, time: Math.max(def.fastest, def.slow - def.quicken * (v.rally + v.mine)), by: 'seal', smash: false };
  w.events.push({ type: 'volley', what: 'hit', x, y });
}

function point(w: World, v: Volley, mine: boolean): void {
  const def = w.data.events.summer.volley, b = v.ball!;
  if (mine) v.mine++; else v.theirs++;
  v.ball = null;
  v.pause = def.rest;
  // Entre deux points, l'otarie arrose tout le monde.
  w.hero.heat = 0;
  w.events.push({ type: 'volley', what: mine ? 'mine' : 'theirs', x: b.toX, y: b.toY });
  if (v.mine >= def.points) {
    v.state = 'won';
    w.events.push({ type: 'volley', what: 'won', x: v.x, y: v.y });
    prize(w, v, { ...def.prize, gem: v.theirs === 0 ? 1 : def.prize.gem });
  } else if (v.theirs >= def.points) beaten(w, v);
}

function beaten(w: World, v: Volley): void {
  v.ball = null;
  v.state = v.tries >= w.data.events.summer.volley.tries ? 'lost' : 'open';
  v.armed = false;
  w.events.push({ type: 'volley', what: 'lost', x: v.x, y: v.y });
}

// --- Détecteur de trésors ------------------------------------------------------------------------

export function listen(w: World, k: Hunt): void {
  k.state = 'running'; k.left = w.data.events.summer.hunt.seconds;
  w.events.push({ type: 'hunt', what: 'go', x: k.x, y: k.y });
}

/** Force du signal, de 0 à 1, selon le chemin à parcourir jusqu'à la cachette la plus proche. */
export function signal(w: World): number {
  const k = w.hunt, h = w.hero, map = w.zone?.map;
  if (k?.state !== 'running' || !map) return 0;
  const steps = k.spots.filter((s) => s.state === 'open').map((s) => (map.clear(h.x, h.y, s.x, s.y) ? far(h, s) : Math.max(far(h, s), map.distanceAt(s.x, s.y) * TILE * 0.85)));
  return clamp(1 - (Math.min(...steps) - 50) / w.data.events.summer.hunt.range, 0, 1);
}

/** Cachettes assez proches pour creuser. */
export const diggable = (w: World): Stand[] => (w.hunt?.state === 'running' ? w.hunt.spots.filter((s) => s.state === 'open' && far(s, w.hero) < w.data.events.summer.hunt.reach) : []);

export function dig(w: World, s: Stand): void {
  const k = w.hunt!, def = w.data.events.summer.hunt;
  s.state = 'won';
  k.found++;
  k.left = Math.min(def.seconds, k.left + def.more);
  const last = k.found >= k.spots.length;
  w.events.push({ type: 'hunt', what: last ? 'won' : k.found === 2 ? 'trap' : 'found', x: s.x, y: s.y });
  if (last) { k.state = 'won'; prize(w, s, def.prize); return; }
  if (k.found === 2) {
    // Quelqu'un dormait dessus.
    w.drop(w.loot('rare'), s.x, s.y);
    call(w, s, Array.from({ length: def.pack + Math.floor(w.level / def.crowd) }, () => def.guard), 0);
    return;
  }
  w.dropRandom(s.x, s.y, 0.35, 0.14, 0.03);
  w.character.gain(def.first);
  w.events.push({ type: 'materials', found: def.first });
}

/** Les piles ne s'usent pas pendant un combat. */
export const resting = (w: World) => w.enemies.some((e) => e.alive && e.state !== 'sleep' && far(e, w.hero) < 600);

function stepHunt(w: World, dt: number): void {
  const k = w.hunt;
  if (k?.state !== 'running' || resting(w)) return;
  k.left -= dt;
  if (k.left > 0) return;
  k.state = 'lost';
  w.events.push({ type: 'hunt', what: 'lost', x: w.hero.x, y: w.hero.y });
}

// -------------------------------------------------------------------------------------------------

export function stepShore(w: World, dt: number): void {
  if (w.hero.dead) return;
  stepCart(w, dt);
  stepVolley(w, dt);
  stepHunt(w, dt);
}

/** À l'ombre du chariot, le héros est au frais. */
export const parasol = (w: Pick<World, 'cart'>, at: Point) => w.cart?.state === 'running' && far(w.cart, at) < 105;

/** Une mort fait fondre la glace, perd le match et vide les piles. */
export function forfeitShore(w: World): void {
  if (w.cart?.state === 'running') spoil(w, w.cart);
  if (w.match?.state === 'running') beaten(w, w.match);
  if (w.hunt?.state === 'running') { w.hunt.state = 'lost'; w.events.push({ type: 'hunt', what: 'lost', x: w.hero.x, y: w.hero.y }); }
}
