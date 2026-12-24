import * as exact from './exact';
import type { GameData } from '../data';
import type { SceneKind } from '../data/schemas';
import { TILE } from './map';
import type { Rng } from './rng';
import type { Enemy } from './types';
import type { World } from './world';
import type { Room, Spawn, Zone } from './zone';

interface Point { x: number; y: number }
/**
 * Situation d'une meute : ce qu'elle fait avant et pendant le combat.
 * `track` : boucle d'une ronde. `doors` : cases que le barrage ferme. `later` : monstres de la seconde vague.
 */
export interface ScenePlan extends Point { kind: SceneKind; pack: number; room: number; track?: Point[]; doors?: { tx: number; ty: number }[]; later?: Spawn[] }
/** `t` : chemin parcouru, ou temps avant la suite. */
export interface Scene extends ScenePlan { state: 'idle' | 'running' | 'over'; t: number; bait: boolean; shut: boolean; /** Doute de la ronde, de 0 à 1 : à 1, elle attaque. */ alert: number }

const DIRS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);

/** Attribue une situation aux salles ordinaires. Le hasard est à part, et aucune ne revient avant que toutes soient passées. */
export function placeScenes(data: GameData, zone: Zone, rng: Rng, level: number): void {
  const def = data.scenes;
  if (level < def.from) return;
  const all = (Object.keys(def.kinds) as SceneKind[]).filter((k) => def.kinds[k].from <= level && (k !== 'nid' || def.kinds.nid.monsters[zone.id]));
  const cell = (v: number) => Math.floor(v / zone.roomSize);
  const inside = (r: Room, p: Point) => cell(p.x) === r.gx && cell(p.y) === r.gy;
  // Un événement a déjà sa propre histoire.
  const events: Point[] = [zone.altar, zone.ball, zone.camp, zone.volley, zone.race?.[0], zone.cart?.[0], ...(zone.hunt ?? [])].filter((p) => !!p);
  const crossed: Point[] = [...(zone.race ?? []), ...(zone.cart ?? [])];
  let bag: SceneKind[] = [];
  zone.rooms.forEach((r, room) => {
    if (r.kind !== 'normal' || events.some((p) => inside(r, p))) return;
    const packs = [...new Set(zone.spawns.filter((s) => inside(r, s)).map((s) => s.pack))].filter((p) => p !== zone.golden);
    if (packs.length === 0 || rng.next() < def.rest) return;
    if (bag.length === 0) { bag = [...all]; for (let i = bag.length - 1; i > 0; i--) { const j = rng.int(0, i); [bag[i], bag[j]] = [bag[j]!, bag[i]!]; } }
    for (const kind of bag) {
      if (kind === 'barrage' && r.hall !== undefined) continue;
      if (kind === 'barrage' && crossed.some((p) => inside(r, p))) continue;
      const plan = PLACE[kind](data, zone, r, packs, rng);
      if (!plan) continue;
      (zone.scenes ??= []).push({ ...plan, kind, room });
      bag = bag.filter((k) => k !== kind);
      break;
    }
  });
  // Des tas où personne ne se cache : un tas ne suffit pas à trahir une embuscade.
  for (const r of zone.rooms) {
    if (r.kind !== 'normal') continue;
    for (let n = 0; n < 2; n++) {
      if (rng.next() >= def.embuscade.heaps) continue;
      const others = [...zone.spawns, ...(zone.heaps ?? []), ...events, ...crossed, ...(zone.shade ?? []), ...(zone.scenes ?? [])];
      for (let t = 0; t < 12; t++) {
        const p = { x: (r.gx + rng.range(0.14, 0.86)) * zone.roomSize, y: (r.gy + rng.range(0.14, 0.86)) * zone.roomSize };
        if (!free(zone, p.x, p.y, 30) || others.some((o) => exact.hypot(o.x - p.x, o.y - p.y) < 75)) continue;
        (zone.heaps ??= []).push(p);
        break;
      }
    }
  }
}

type Plan = Omit<ScenePlan, 'kind' | 'room'>;
type Place = (data: GameData, zone: Zone, room: Room, packs: number[], rng: Rng) => Plan | null;

const members = (zone: Zone, pack: number) => zone.spawns.filter((s) => s.pack === pack);
const free = (zone: Zone, x: number, y: number, r: number) => !zone.map.solidAt(x, y) && DIRS.every((a) => !zone.map.solidAt(x + exact.cos(a) * r, y + exact.sin(a) * r)) && zone.obstacles.every((o) => exact.hypot(o.x - x, o.y - y) > o.r + r);
const middle = (zone: Zone, r: Room): Point => ({ x: (r.gx + 0.5) * zone.roomSize, y: (r.gy + 0.5) * zone.roomSize });
/** Un point libre de la salle, le milieu d'abord. */
function spot(zone: Zone, r: Room, rng: Rng, ok: (p: Point) => boolean): Point | null {
  const m = middle(zone, r);
  for (let t = 0; t < 40; t++) {
    const p = t === 0 ? m : { x: m.x + rng.range(-0.28, 0.28) * zone.roomSize, y: m.y + rng.range(-0.28, 0.28) * zone.roomSize };
    if (ok(p)) return p;
  }
  return null;
}
/** Remplaçants du menu fretin : jamais le meneur ni un élite. */
const small = (list: Spawn[]) => list.filter((s, i) => i > 0 && !s.elite);

const PLACE: Record<SceneKind, Place> = {
  /** La meute fait le tour de la salle, deux par deux. */
  ronde: (data, zone, r, packs, rng) => {
    const at = (tx: number, ty: number) => ({ x: r.gx * zone.roomSize + (tx + 0.5) * TILE, y: r.gy * zone.roomSize + (ty + 0.5) * TILE });
    const last = zone.roomSize / TILE - 1, sides = Array.from({ length: last - 2 }, (_, i) => i + 1.5);
    const spans = sides.flatMap((p) => sides.filter((q) => q - p >= 4).map((q) => [p, q] as const));
    const near = zone.obstacles.filter((o) => Math.floor(o.x / zone.roomSize) === r.gx && Math.floor(o.y / zone.roomSize) === r.gy);
    const open = (p: Point, q: Point) => {
      const n = Math.ceil(exact.hypot(q.x - p.x, q.y - p.y) / 30);
      return zone.map.clear(p.x, p.y, q.x, q.y, 40) && near.every((o) => Array.from({ length: n + 1 }, (_, k) => exact.hypot(o.x - p.x - ((q.x - p.x) * k) / n, o.y - p.y - ((q.y - p.y) * k) / n)).every((d) => d > o.r + 40));
    };
    // La plus grande boucle rectangulaire qui passe partout.
    const loops = spans.flatMap(([x0, x1]) => spans.map(([y0, y1]) => ({ size: x1 - x0 + y1 - y0, loop: [at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)] }))).sort((p, q) => q.size - p.size);
    const loop = loops.find((l) => l.loop.every((p, i) => open(p, l.loop[(i + 1) % 4]!)))?.loop;
    if (!loop) return null;
    const first = rng.int(0, 3), turned = [...loop.slice(first), ...loop.slice(0, first)], track = rng.next() < 0.5 ? turned : turned.reverse();
    members(zone, packs[0]!).forEach((s, i, list) => { const p = marcher(data, track, 0, i, list.length); s.x = p.x; s.y = p.y; });
    return { ...middle(zone, r), pack: packs[0]!, track };
  },
  /** Tous cachés en cercle autour d'un panier trop beau pour être honnête. */
  embuscade: (data, zone, r, packs, rng) => {
    const def = data.scenes.embuscade, list = members(zone, packs[0]!);
    const ring = (p: Point): Point[] => {
      const out: Point[] = [];
      for (const d of [def.near, def.far, (def.near + def.far) / 2]) {
        for (let i = 0; i < 12 && out.length < list.length; i++) {
          const a = ((i * 5) % 12) * (Math.PI / 6) + (d === def.near ? 0 : 0.26), q = { x: p.x + exact.cos(a) * d, y: p.y + exact.sin(a) * d };
          if (free(zone, q.x, q.y, 22) && zone.map.clear(p.x, p.y, q.x, q.y, 16) && out.every((o) => exact.hypot(o.x - q.x, o.y - q.y) > 52)) out.push(q);
        }
      }
      return out;
    };
    const at = spot(zone, r, rng, (p) => free(zone, p.x, p.y, 40) && ring(p).length >= list.length);
    if (!at) return null;
    ring(at).forEach((q, i) => { if (list[i]) Object.assign(list[i], q); });
    return { ...at, pack: packs[0]! };
  },
  /** Un tambour derrière la meute. Il prend la place d'un petit. */
  tambour: (data, zone, _r, packs, rng) => add(zone, packs[0]!, data.scenes.tambour.monster, 1, rng),
  /** Un nid qui se remplit tant qu'il est debout. Il prend la place de plusieurs petits. */
  nid: (data, zone, _r, packs, rng) => add(zone, packs[0]!, data.scenes.kinds.nid.monsters[zone.id]!, data.scenes.nid.fewer, rng),
  /** Deux bandes se disputent. Elles sont un peu plus nombreuses, mais elles s'abîment. */
  chamaillerie: (data, zone, r, packs, rng) => {
    const def = data.scenes.chamaillerie, pack = packs[0]!, extra = small(members(zone, pack));
    if (extra.length === 0) return null;
    const total = members(zone, pack).length + def.more, a = rng.range(0, Math.PI), c = exact.cos(a), s = exact.sin(a);
    // Deux rangs face à face, un de chaque côté du milieu.
    const ranks = (p: Point) => Array.from({ length: total }, (_, i) => { const side = i % 2 ? 1 : -1, k = (Math.floor(i / 2) - (Math.ceil(total / 2) - 1) / 2) * 56; return { x: p.x + c * side * 34 - s * k, y: p.y + s * side * 34 + c * k }; });
    const at = spot(zone, r, rng, (p) => ranks(p).every((q) => free(zone, q.x, q.y, 20)));
    if (!at) return null;
    for (let i = 0; i < def.more; i++) zone.spawns.push({ ...rng.pick(extra) });
    const list = members(zone, pack);
    ranks(at).forEach((q, i) => Object.assign(list[i]!, q));
    return { ...at, pack };
  },
  /** Les portes se ferment, et une seconde vague tombe du ciel. */
  barrage: (data, zone, r, packs, rng) => {
    const size = zone.roomSize / TILE, mid = (size - 1) / 2, pack = packs[0]!;
    const doors: { tx: number; ty: number }[] = [];
    for (const [ex, ey] of [[0, mid], [size - 1, mid], [mid, 0], [mid, size - 1]] as const) for (let k = -1; k <= 1; k++) {
      const d = { tx: r.gx * size + ex + (ey === mid ? 0 : k), ty: r.gy * size + ey + (ey === mid ? k : 0) };
      if (!zone.map.isSolid(d.tx, d.ty)) doors.push(d);
    }
    let later: Spawn[];
    if (packs.length > 1) {
      // Deux meutes : chacune son tour.
      later = members(zone, packs[1]!);
    } else {
      const list = members(zone, pack), half = Math.ceil(list.length / 2), bench = small(list);
      // Le meneur attend la seconde vague.
      later = [list[0]!, ...list.slice(half + 1)];
      for (let i = 0; i < data.scenes.barrage.more * 2 && bench.length > 0; i++) { const s = { ...rng.pick(bench) }; if (i % 2) later.push(s); else zone.spawns.push(s); }
    }
    zone.spawns = zone.spawns.filter((s) => !later.includes(s));
    for (const s of later) s.pack = pack;
    return { ...middle(zone, r), pack, doors, later };
  },
};

/** Installe un meneur de jeu au fond de la meute, contre la perte de `fewer` petits. */
function add(zone: Zone, pack: number, kind: string, fewer: number, rng: Rng): Plan | null {
  const list = members(zone, pack), lead = list[0]!;
  for (let t = 0; t < 60; t++) {
    const a = rng.range(0, Math.PI * 2), d = rng.range(t < 40 ? 100 : 40, 190), p = { x: lead.x + exact.cos(a) * d, y: lead.y + exact.sin(a) * d };
    // Dans une grande salle, il reste dans la moitié de sa meute.
    if (Math.floor(p.x / zone.roomSize) !== Math.floor(lead.x / zone.roomSize) || Math.floor(p.y / zone.roomSize) !== Math.floor(lead.y / zone.roomSize)) continue;
    if (!free(zone, p.x, p.y, 34) || !zone.map.clear(lead.x, lead.y, p.x, p.y, 20)) continue;
    const gone = small(list).slice(-fewer);
    zone.spawns = zone.spawns.filter((s) => !gone.includes(s));
    zone.spawns.push({ kind, ...p, pack, elite: null });
    return { ...p, pack };
  }
  return null;
}

/** Place du `i`-ème marcheur, deux par deux, quand la ronde a fait `t` pas. */
const marcher = (data: GameData, track: Point[], t: number, i: number, count: number) => along(track, t + (count * data.scenes.ronde.gap) / 2 - Math.floor(i / 2) * data.scenes.ronde.gap, i % 2 ? 20 : -20);

/** Point d'une boucle après `d` pas, décalé de `side`. */
export function along(track: Point[], d: number, side = 0): Point & { angle: number } {
  const lengths = track.map((p, i) => { const q = track[(i + 1) % track.length]!; return exact.hypot(q.x - p.x, q.y - p.y); });
  const total = lengths.reduce((a, b) => a + b, 0);
  let left = ((d % total) + total) % total, i = 0;
  while (left > lengths[i]! && i < track.length - 1) left -= lengths[i++]!;
  const p = track[i]!, q = track[(i + 1) % track.length]!, l = lengths[i]! || 1, c = (q.x - p.x) / l, s = (q.y - p.y) / l;
  return { x: p.x + c * left - s * side, y: p.y + s * left + c * side, angle: exact.atan2(s, c) };
}

export const wakeScene = (p: ScenePlan): Scene => ({ ...p, state: 'idle', t: 0, bait: p.kind === 'embuscade', shut: false, alert: 0 });

const packOf = (w: World, s: Scene) => w.enemies.filter((e) => e.alive && e.pack === s.pack);
/** Situation d'un monstre endormi. */
export const sceneOf = (w: World, e: Enemy): Scene | undefined => (e.pack > 0 ? w.scenes.find((s) => s.pack === e.pack) : undefined);

/** Place les monstres d'une situation au début de la zone, et après une chute du héros. */
export function settle(w: World, s: Scene): void {
  if (s.state === 'over') return;
  s.state = 'idle';
  s.t = s.alert = 0;
  bar(w, s, false);
  for (const e of packOf(w, s)) {
    delete e.hidden; delete e.cheered; delete e.dazed;
    if (s.kind === 'embuscade') e.hidden = true;
  }
}

/** Ferme ou rouvre les portes d'une salle barrée. */
function bar(w: World, s: Scene, shut: boolean): void {
  if (s.shut === shut || !s.doors) return;
  s.shut = shut;
  for (const d of s.doors) w.zone!.map.set(d.tx, d.ty, shut);
  w.zone!.map.refresh();
}

/** Le héros est du côté où ce marcheur regarde. */
const faces = (w: World, e: Enemy) => { const dx = w.hero.x - e.x, dy = w.hero.y - e.y; return exact.cos(e.angle) * dx + exact.sin(e.angle) * dy > w.data.scenes.ronde.cone * exact.hypot(dx, dy); };

/** Vrai si ce monstre endormi remarque le héros. */
export function notices(w: World, e: Enemy, d: number, reach: number): boolean {
  const s = sceneOf(w, e), h = w.hero, map = w.zone?.map, def = w.data.scenes;
  if (e.guest) return false;
  const seen = (r: number) => d <= r && (!map || map.sees(e.x, e.y, h.x, h.y));
  if (!s || s.state !== 'idle') return seen(reach);
  switch (s.kind) {
    // On les approche par derrière.
    case 'ronde': return s.alert >= 1 || seen(def.ronde.hear * (faces(w, e) ? 1 : 0.6));
    case 'embuscade': return d <= def.embuscade.step || exact.hypot(s.x - h.x, s.y - h.y) <= def.embuscade.trigger;
    case 'chamaillerie': return seen(def.chamaillerie.sight);
    case 'barrage': return false;
    default: return seen(reach);
  }
}

/** Il jaillit de sa cachette. */
export function pop(w: World, e: Enemy): void {
  delete e.hidden;
  w.events.push({ type: 'scene', what: 'pop', x: e.x, y: e.y, id: e.id });
}

/** La meute se réveille. `struck` : c'est le héros qui a frappé le premier. */
export function rouse(w: World, e: Enemy, struck: boolean): void {
  const s = sceneOf(w, e);
  if (!s || s.state !== 'idle') return;
  // Le barrage garde la main : il attend que le héros soit entré.
  if (s.kind === 'barrage') return;
  s.state = 'running';
  const def = w.data.scenes, list = packOf(w, s);
  const stun = (seconds: number) => { for (const o of list) if (o.state !== 'broken') { o.state = 'stagger'; o.t = seconds; } };
  if (s.kind === 'ronde' && struck) { stun(def.ronde.stun); for (const o of list) o.dazed = def.ronde.stun; w.events.push({ type: 'scene', what: 'surprise', x: e.x, y: e.y }); }
  if (s.kind === 'ronde' && !struck) w.events.push({ type: 'scene', what: 'spotted', x: e.x, y: e.y });
  if (s.kind === 'chamaillerie') w.events.push({ type: 'scene', what: 'truce', x: s.x, y: s.y });
  if (s.kind === 'embuscade') {
    // En deux temps : les plus proches d'abord, les autres quand on croit avoir tout vu. Démasqués, ils sortent tous, étourdis.
    const far = (o: Enemy) => exact.hypot(o.x - w.hero.x, o.y - w.hero.y);
    [...list].sort((a, b) => far(a) - far(b)).forEach((o, i) => {
      o.state = 'recover'; o.t = def.embuscade.rise + (i < list.length / 2 ? 0 : def.embuscade.late);
      if (struck || i < list.length / 2) pop(w, o);
    });
    if (struck) { stun(def.embuscade.stun); for (const o of list) o.dazed = def.embuscade.stun; }
    w.events.push({ type: 'scene', what: struck ? 'foiled' : 'ambush', x: s.x, y: s.y });
  }
}

/** Un monstre endormi vit sa vie : la ronde marche, les querelleurs se tapent dessus. */
function idle(w: World, s: Scene, dt: number): void {
  const def = w.data.scenes, h = w.hero, list = packOf(w, s);
  if (s.kind === 'ronde' && s.track) {
    const map = w.zone!.map;
    const seen = !h.dead && list.some((e) => e.state === 'sleep' && exact.hypot(h.x - e.x, h.y - e.y) < def.ronde.sight && faces(w, e) && map.sees(e.x, e.y, h.x, h.y));
    if (seen && s.alert === 0) w.events.push({ type: 'scene', what: 'doubt', x: list[0]!.x, y: list[0]!.y });
    s.alert = seen ? s.alert + dt / def.ronde.doubt : Math.max(0, s.alert - dt / 1.5);
    // Un doute : la ronde s'arrête et regarde mieux.
    if (s.alert > 0) return;
    s.t += def.ronde.pace * dt;
    list.forEach((e, i) => {
      if (e.state !== 'sleep') return;
      const p = marcher(w.data, s.track!, s.t, i, list.length);
      e.x = p.x; e.y = p.y; e.angle = p.angle;
    });
    return;
  }
  if (s.kind !== 'chamaillerie' || h.dead || exact.hypot(s.x - h.x, s.y - h.y) > def.chamaillerie.watch || !w.zone!.map.sees(s.x, s.y, h.x, h.y)) return;
  s.t += dt;
  if (s.t < def.chamaillerie.every) return;
  s.t = 0;
  const tired = list.filter((e) => e.life / e.def.life > (e.elite ? def.chamaillerie.elite : def.chamaillerie.floor));
  const e = tired[w.rng.int(0, Math.max(0, tired.length - 1))];
  if (!e) return;
  e.life -= e.def.life * def.chamaillerie.bite;
  w.events.push({ type: 'scene', what: 'scuffle', x: e.x, y: e.y, id: e.id });
}

export function stepScenes(w: World, dt: number): void {
  const def = w.data.scenes, h = w.hero, zone = w.zone;
  if (!zone) return;
  for (const s of w.scenes) {
    if (s.bait && s.state === 'over' && !h.dead && exact.hypot(s.x - h.x, s.y - h.y) < 46) {
      // Le panier était bon, finalement.
      s.bait = false;
      h.lifeCharges = Math.min(w.character.flaskMax, h.lifeCharges + def.embuscade.flask);
      h.manaCharges = Math.min(w.character.flaskMax, h.manaCharges + def.embuscade.flask);
      w.events.push({ type: 'scene', what: 'picnic', x: s.x, y: s.y });
    }
    if (s.state === 'over') continue;
    if (s.kind === 'barrage') { barrage(w, s, dt); continue; }
    if (s.state === 'idle') idle(w, s, dt);
    if (packOf(w, s).length === 0) s.state = 'over';
  }
}

function barrage(w: World, s: Scene, dt: number): void {
  const def = w.data.scenes.barrage, h = w.hero, zone = w.zone!, r = zone.rooms[s.room]!, list = packOf(w, s);
  const u = h.x / TILE - r.gx * (zone.roomSize / TILE), v = h.y / TILE - r.gy * (zone.roomSize / TILE), size = zone.roomSize / TILE;
  const inside = Math.min(u, v) > def.inset && Math.max(u, v) < size - def.inset;
  // Un monstre dehors, ou dans l'embrasure, ne doit pas rester à la porte.
  const home = (e: Enemy) => { const a = e.x / TILE - r.gx * size, b = e.y / TILE - r.gy * size; return Math.min(a, b) > 1.3 && Math.max(a, b) < size - 1.3; };
  if (s.state === 'idle') {
    if (h.dead || !inside) return;
    if (list.length === 0 && !s.later?.length) { s.state = 'over'; return; }
    s.state = 'running';
    s.t = def.rest;
    if (list.every(home)) {
      bar(w, s, true);
      w.events.push({ type: 'scene', what: 'shut', x: h.x, y: h.y });
    }
    for (const e of list) if (e.state === 'sleep') e.state = 'approach';
    return;
  }
  // Le héros, ou un monstre de la meute, est passé au travers : on rouvre, sinon la salle resterait fermée pour toujours.
  const gone = (a: number, b: number) => a < 0 || b < 0 || a > size || b > size;
  if (s.shut && (gone(u, v) || list.some((e) => gone(e.x / TILE - r.gx * size, e.y / TILE - r.gy * size)))) bar(w, s, false);
  if (list.length > 0) { s.t = def.rest; return; }
  if ((s.t -= dt) > 0 || h.dead) return;
  if (s.later?.length) {
    w.events.push({ type: 'scene', what: 'wave', x: h.x, y: h.y });
    for (const p of s.later) {
      let { x, y } = p;
      // Jamais sur le héros.
      for (let t = 0; t < 20 && (exact.hypot(x - h.x, y - h.y) < 150 || w.zone!.map.solidAt(x, y)); t++) { const a = w.rng.range(0, Math.PI * 2), d = w.rng.range(160, 280); if (zone.map.clear(h.x, h.y, h.x + exact.cos(a) * d, h.y + exact.sin(a) * d, 26)) { x = h.x + exact.cos(a) * d; y = h.y + exact.sin(a) * d; } }
      const e = w.spawn(p.kind, x, y, p.elite);
      Object.assign(e, { pack: s.pack, state: 'recover', t: def.land });
      w.events.push({ type: 'scene', what: 'land', x, y, id: e.id });
    }
    s.later = [];
    return;
  }
  s.state = 'over';
  const was = s.shut;
  bar(w, s, false);
  if (was) w.events.push({ type: 'scene', what: 'open', x: h.x, y: h.y });
}

/** Le tambour donne du cœur à sa meute : plus vive, plus dure. */
export function cheer(w: World, e: Enemy): void {
  const atk = e.def.attack;
  if (atk.kind !== 'cheer') return;
  for (const o of w.enemies) if (o !== e && o.alive && o.state !== 'sleep' && !o.boss && !o.treasure && exact.hypot(o.x - e.x, o.y - e.y) < atk.radius) o.cheered = atk.seconds;
  w.events.push({ type: 'scene', what: 'drum', x: e.x, y: e.y, id: e.id });
}

/** Tambour crevé ou nid démoli : la meute reste bouche bée. */
export function silence(w: World, e: Enemy): void {
  const drum = e.def.attack.kind === 'cheer';
  if (!drum && !e.def.rooted) return;
  const list = w.enemies.filter((o) => o !== e && o.alive && o.pack === e.pack && o.state !== 'sleep');
  for (const o of list) {
    delete o.cheered;
    if (o.state !== 'broken') { o.state = 'stagger'; o.t = Math.max(o.t, drum ? w.data.scenes.tambour.stun : w.data.scenes.nid.stun); o.healTarget = null; }
  }
  if (list.length > 0) w.events.push({ type: 'scene', what: drum ? 'silence' : 'razed', x: e.x, y: e.y });
}
