import * as exact from './exact';
import type { GameData } from '../data';
import type { DamageType } from '../data/schemas';
import { TILE } from './map';
import type { Rng } from './rng';
import type { Enemy, Hazard } from './types';
import type { World } from './world';
import { type Room, scaling, type Zone } from './zone';

/**
 * Pièges du terrain. Ils frappent tout le monde, le héros comme les monstres. Un seul genre par salle, et rien ne bouge tant que le héros n'y est pas.
 * claque : objets qui se relèvent d'un coup quand on marche dessus. jets : trous qui soufflent chacun leur tour. rouleau : un gros fruit traverse la salle.
 */
export type GadgetKind = 'claque' | 'jets' | 'rouleau';
export interface GadgetPlan { kind: GadgetKind; room: number; spots: { x: number; y: number }[]; /** Rouleau : d'un mur à l'autre. */ lane?: { x: number; y: number; toX: number; toY: number } }
export interface Gadget extends GadgetPlan {
  /** Temps avant le prochain départ, pour chaque endroit. */
  wait: number[];
  /** Rouleau en route : distance parcourue, sens, et ceux qu'il a déjà renversés. `t` : annonce restante. */
  roll: { t: number; d: number; back: boolean; seen: Set<number> } | null;
  turn: number;
}

const DIRS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);
const far = (a: { x: number; y: number }, b: { x: number; y: number }) => exact.hypot(a.x - b.x, a.y - b.y);

export function placeGadgets(data: GameData, zone: Zone, rng: Rng, level: number): void {
  const def = data.gadgets, kinds = (Object.keys(def.kinds) as GadgetKind[]).filter((k) => def.kinds[k].from <= level);
  if (kinds.length === 0) return;
  const cell = (v: number) => Math.floor(v / zone.roomSize), inside = (r: Room, p: { x: number; y: number }) => cell(p.x) === r.gx && cell(p.y) === r.gy;
  const events = [zone.altar, zone.ball, zone.camp, zone.volley, ...(zone.race ?? []), ...(zone.cart ?? []), ...(zone.hunt ?? [])].filter((p) => !!p);
  let bag: GadgetKind[] = [];
  zone.rooms.forEach((r, room) => {
    // Un événement, un barrage ou un nid ont déjà leur propre histoire.
    if (r.kind !== 'normal' || events.some((p) => inside(r, p)) || zone.scenes?.some((s) => s.room === room && (s.kind === 'barrage' || s.kind === 'nid' || s.kind === 'embuscade')) || rng.next() >= def.rooms) return;
    if (bag.length === 0) { bag = [...kinds]; for (let i = bag.length - 1; i > 0; i--) { const j = rng.int(0, i); [bag[i], bag[j]] = [bag[j]!, bag[i]!]; } }
    for (const kind of bag) {
      const plan = kind === 'rouleau' ? laneIn(data, zone, r, rng) : spotsIn(zone, r, rng, def.kinds[kind].count, kind === 'jets' ? 120 : 85);
      if (!plan) continue;
      (zone.gadgets ??= []).push({ kind, room, ...plan });
      bag = bag.filter((k) => k !== kind);
      return;
    }
  });
}

/** Des endroits dégagés, écartés les uns des autres et des portes. */
function spotsIn(zone: Zone, r: Room, rng: Rng, count: number, gap: number): Pick<GadgetPlan, 'spots'> | null {
  const spots: { x: number; y: number }[] = [], props = [...zone.obstacles, ...(zone.heaps ?? []), ...(zone.shade ?? []), ...zone.chests];
  for (let t = 0; t < 90 && spots.length < count; t++) {
    const p = { x: (r.gx + rng.range(0.13, 0.87)) * zone.roomSize, y: (r.gy + rng.range(0.13, 0.87)) * zone.roomSize };
    if (zone.map.solidAt(p.x, p.y) || DIRS.some((a) => zone.map.solidAt(p.x + exact.cos(a) * 34, p.y + exact.sin(a) * 34)) || props.some((o) => far(o, p) < 70) || spots.some((o) => far(o, p) < gap)) continue;
    spots.push(p);
  }
  // De gauche à droite : les jets partent en vague.
  return spots.length >= 3 ? { spots: spots.sort((a, b) => a.x - b.x) } : null;
}

/** La plus longue allée libre, au hasard parmi celles qui conviennent. */
function laneIn(data: GameData, zone: Zone, r: Room, rng: Rng): Pick<GadgetPlan, 'spots' | 'lane'> | null {
  const { length, width } = data.gadgets.kinds.rouleau, size = zone.roomSize / TILE, lanes: NonNullable<GadgetPlan['lane']>[] = [], posts = [...(zone.shade ?? []), ...(zone.heaps ?? [])];
  for (const flat of [true, false]) for (let v = 1.5; v <= size - 1.5; v += 0.5) {
    const at = (u: number) => ({ x: r.gx * zone.roomSize + (flat ? u : v) * TILE, y: r.gy * zone.roomSize + (flat ? v : u) * TILE });
    const open = (u: number) => { const p = at(u); return [-1, 0, 1].every((k) => !zone.map.solidAt(p.x + (flat ? 0 : k * width * 0.42), p.y + (flat ? k * width * 0.42 : 0))) && zone.obstacles.every((o) => far(o, p) > o.r + width / 2) && posts.every((o) => far(o, p) > width / 2 + 12); };
    let from = 1;
    for (let u = 1; u <= size - 1; u += 0.25) {
      if (open(u) && u < size - 1.01) continue;
      if (u - from >= length) { const a = at(from + 0.3), b = at(u - 0.5); lanes.push({ x: a.x, y: a.y, toX: b.x, toY: b.y }); }
      from = u + 0.25;
    }
  }
  return lanes.length > 0 ? { spots: [], lane: rng.pick(lanes) } : null;
}

export const wakeGadget = (p: GadgetPlan, data: GameData): Gadget => ({
  ...p, roll: null, turn: 0,
  wait: p.kind === 'claque' ? p.spots.map(() => 0) : p.kind === 'jets' ? p.spots.map((_, i) => 1 + (i / p.spots.length) * data.gadgets.kinds.jets.every) : [1.6],
});

const typeOf = (w: World, kind: GadgetKind): DamageType => (kind === 'jets' && w.zone?.id === 'neiges' ? 'cold' : 'physical');
const power = (w: World) => scaling(w.data.zones[w.zone!.id], w.level).damage;
const falls = (e: Enemy) => e.alive && !e.boss && !e.treasure && !e.hidden && e.state !== 'sleep' && e.way?.under === undefined && !e.way?.on;

export function stepGadgets(w: World, dt: number): void {
  if (w.gadgets.length === 0) return;
  const zone = w.zone!, h = w.hero, def = w.data.gadgets.kinds;
  for (const g of w.gadgets) {
    const r = zone.rooms[g.room]!, here = !h.dead && Math.floor(h.x / zone.roomSize) === r.gx && Math.floor(h.y / zone.roomSize) === r.gy;
    if (g.kind === 'rouleau') { stepRoll(w, g, here, dt); continue; }
    if (!here) continue;
    const kind = g.kind, d = def[kind];
    g.spots.forEach((p, i) => {
      g.wait[i] = Math.max(0, g.wait[i]! - dt);
      if (g.wait[i]! > 0) return;
      if (g.kind === 'claque' && !(h.roll === null && h.jump === null && far(h, p) < def.claque.reach) && !w.enemies.some((e) => falls(e) && far(e, p) < def.claque.reach)) return;
      g.wait[i] = g.kind === 'claque' ? def.claque.rest + d.telegraph : def.jets.every;
      w.hazards.push({ x: p.x, y: p.y, t: d.telegraph, telegraph: d.telegraph, radius: d.radius, inner: 0, damage: d.damage * power(w), type: typeOf(w, kind), gadget: kind });
      w.events.push({ type: 'gadget', what: g.kind === 'claque' ? 'click' : 'hiss', x: p.x, y: p.y });
    });
  }
}

/** Un piège au sol part : les monstres pris dedans tombent aussi. */
export function spring(w: World, z: Hazard): void {
  const kind = z.gadget!, d = w.data.gadgets.kinds[kind];
  w.events.push({ type: 'gadget', what: kind, x: z.x, y: z.y });
  for (const e of [...w.enemies]) if (falls(e) && far(e, z) < z.radius + e.def.radius * 0.5) knock(w, e, d.share, d.stun);
  if (far(w.hero, z) <= z.radius) w.hurt(z.damage, z.type);
}

function knock(w: World, e: Enemy, share: number, stun: number): void {
  if (e.elite) w.strain(e, e.elite.ruptureMax * share);
  else if (!e.def.rooted && e.state !== 'broken') { e.state = 'stagger'; e.t = Math.max(stun, 0.1); e.dazed = e.t; e.healTarget = null; }
  w.harm(e, e.def.life * share * (e.elite ? 0.3 : 1), 'bleed');
}

function stepRoll(w: World, g: Gadget, here: boolean, dt: number): void {
  const def = w.data.gadgets.kinds.rouleau, l = g.lane!, h = w.hero;
  if (!g.roll) {
    if (!here || (g.wait[0]! -= dt) > 0) return;
    g.wait[0] = def.every;
    g.roll = { t: def.telegraph, d: 0, back: g.turn++ % 2 === 1, seen: new Set() };
    const p = rollAt(g);
    w.events.push({ type: 'gadget', what: 'rumble', ...p });
    return;
  }
  const r = g.roll;
  if (r.t > 0) { r.t -= dt; return; }
  r.d += def.speed * dt;
  const p = rollAt(g), reach = def.width / 2;
  if (!h.dead && !r.seen.has(-1) && far(h, p) < reach + w.character.hero.radius * 0.5) { r.seen.add(-1); w.hurt(def.damage * power(w), 'physical'); }
  for (const e of [...w.enemies]) if (falls(e) && !r.seen.has(e.id) && far(e, p) < reach + e.def.radius * 0.6) {
    r.seen.add(e.id);
    knock(w, e, def.share, def.stun);
    w.events.push({ type: 'gadget', what: 'bowled', x: e.x, y: e.y });
  }
  if (r.d < exact.hypot(l.toX - l.x, l.toY - l.y)) return;
  w.events.push({ type: 'gadget', what: 'rouleau', ...p });
  g.roll = null;
}

/** Où en est le rouleau. */
export function rollAt(g: Gadget): { x: number; y: number } {
  const l = g.lane!, total = exact.hypot(l.toX - l.x, l.toY - l.y), k = Math.min(1, g.roll!.d / total), t = g.roll!.back ? 1 - k : k;
  return { x: l.x + (l.toX - l.x) * t, y: l.y + (l.toY - l.y) * t };
}
