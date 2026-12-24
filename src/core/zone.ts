import * as exact from './exact';
import type { GameData } from '../data';
import type { Stretch, ZoneDef } from '../data/schemas';
import { placeEvents, type Wager } from './events';
import { TILE, TileMap } from './map';
import { type Court, offCourt } from './shore';
import { Rng } from './rng';
import { type GadgetPlan, placeGadgets } from './gadgets';
import { placeFences } from './jump';
import { placeSecrets, type SecretsPlan } from './secrets';
import { placeScenes, type ScenePlan } from './scenes';
import type { Obstacle } from './types';

export type RoomKind = 'start' | 'normal' | 'chest' | 'exit';
export interface Room {
  gx: number; gy: number;
  kind: RoomKind;
  /** Salles voisines ouvertes, par indice. */
  links: number[];
  /** Moitié d'une grande salle : le mur qui la sépare de cette voisine n'existe pas. */
  hall?: number;
}
export interface Spawn {
  kind: string; x: number; y: number;
  pack: number;
  /** Modificateurs d'élite, ou null pour un monstre ordinaire. */
  elite: string[] | null;
}
export interface Zone {
  id: string;
  map: TileMap;
  /** Côté d'une salle, en unités du monde. */
  roomSize: number;
  rooms: Room[];
  start: { x: number; y: number };
  exit: { x: number; y: number };
  exitPack: number;
  /** Boss de l'antre, au centre de la salle. */
  boss: { id: string; x: number; y: number } | null;
  chests: { x: number; y: number; pack: number }[];
  obstacles: Obstacle[];
  spawns: Spawn[];
  /** Situations de certaines meutes : ronde, embuscade, tambour… */
  scenes?: ScenePlan[];
  /** Pièges du terrain. */
  gadgets?: GadgetPlan[];
  /** Murets, que le saut franchit. `flat` : alignés le long de x. */
  fences?: { cells: { tx: number; ty: number }[]; flat: boolean }[];
  /** Salle cachée et énigme. */
  secrets?: SecretsPlan;
  /** Tas de feuilles, de neige ou de sable où personne ne se cache. */
  heaps?: { x: number; y: number }[];
  /** Route risquée : plus d'élites, plus fortes, et plus de butin. */
  risk?: boolean;
  /** Événements : autel à pari, meute dorée, navet cousu d'or. */
  altar?: { x: number; y: number; wager: Wager };
  golden?: number;
  treasure?: { x: number; y: number };
  /** Neiges : boule géante, feu de camp, et tracé de la course, du départ à l'arrivée. */
  ball?: { x: number; y: number };
  camp?: { x: number; y: number };
  race?: { x: number; y: number }[];
  /** Plage : trajet du chariot de glaces, terrain de volley, détecteur suivi de ses trois cachettes. */
  cart?: { x: number; y: number }[];
  volley?: Court;
  hunt?: { x: number; y: number }[];
  /** Plaques de verglas. */
  ice?: { x: number; y: number; r: number }[];
  /** Plage : ombre des parasols. */
  shade?: { x: number; y: number; r: number }[];
  /** Refuge : bâtiments et leurs habitants, puits, places des villageois. */
  village?: { places: { id: 'forge' | 'jardin' | 'tour'; x: number; y: number; npc: { x: number; y: number } }[]; well: { x: number; y: number }; spots: { x: number; y: number }[]; /** Campements des visiteurs, par région. */ camps: Partial<Record<'neiges' | 'plage', { x: number; y: number }>> };
}

const LATTICE = 6;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Trace un chemin principal sans croisement, puis y accroche des salles annexes. */
function layout(rng: Rng, main: number, side: number): Room[] {
  for (;;) {
    const rooms: Room[] = [{ gx: rng.int(0, LATTICE - 1), gy: rng.int(0, LATTICE - 1), kind: 'start', links: [] }];
    const grow = (from: number): boolean => {
      const r = rooms[from]!;
      const free = DIRS.map(([dx, dy]) => ({ gx: r.gx + dx, gy: r.gy + dy }))
        .filter((p) => p.gx >= 0 && p.gy >= 0 && p.gx < LATTICE && p.gy < LATTICE && !rooms.some((q) => q.gx === p.gx && q.gy === p.gy));
      if (free.length === 0) return false;
      rooms.push({ ...rng.pick(free), kind: 'normal', links: [from] });
      r.links.push(rooms.length - 1);
      return true;
    };
    let ok = true;
    for (let i = 1; i < main && ok; i++) ok = grow(rooms.length - 1);
    if (!ok) continue;
    rooms[main - 1]!.kind = 'exit';
    for (let i = 0; i < side && ok; i++) {
      // Jamais sur la première ni la dernière salle : le détour se choisit en chemin.
      ok = false;
      for (let t = 0; t < 12 && !ok; t++) ok = grow(rng.int(1, main - 2));
    }
    if (!ok) continue;
    if (side > 0) rooms[main]!.kind = 'chest';
    return rooms;
  }
}

/** Vie, force des monstres et chance de butin à ce niveau. Doux au début, de plus en plus raide ensuite. */
export function scaling(def: ZoneDef | undefined, level: number): { life: number; damage: number; luck: number; speed: number; rest: number } {
  if (!def) return { life: 1, damage: 1, luck: 1, speed: 1, rest: 1 };
  const h = def.heights, high = Math.max(0, level - h.from);
  // Passé `far`, la montée devient régulière : le butin et la renommée doivent pouvoir suivre.
  const l = Math.min(level, h.far.from), up = l - 1, mid = Math.max(0, l - h.from), beyond = level - l;
  return { life: (1 + def.levelLife * up) * (1 + h.life * mid + h.steep * mid * mid) * (1 + h.far.life * beyond), damage: (1 + def.levelDamage * up) * (1 + h.damage * mid) * (1 + h.far.damage * beyond), luck: Math.min(h.luckMax, 1 + h.luck * high), speed: 1 + Math.min(h.speedMax, h.speed * high), rest: 1 - Math.min(h.hasteMax, h.haste * high) };
}

/** `level` ouvre les meutes et les élites élémentaires. `trial` : trois salles de combat d'affilée, sans détour ni événement, pour le défi. */
export function generateZone(data: GameData, id: string, seed: number, level = 1, risk = false, trial = false): Zone {
  const def = data.zones[id];
  if (!def) throw new Error(`Zone inconnue : ${id}`);
  const rng = new Rng(seed ^ 0x20e);
  const size = data.rooms.size;
  const rooms = trial ? layout(rng, 4, 0) : layout(rng, def.main, def.side);
  const map = new TileMap(LATTICE * size, LATTICE * size);
  const zone: Zone = {
    id, map, roomSize: size * TILE, rooms, start: { x: 0, y: 0 }, exit: { x: 0, y: 0 }, exitPack: -1, boss: null, chests: [], obstacles: [], spawns: [], risk,
  };
  const modifiers = Object.keys(data.elites.modifiers).filter((m) => (data.elites.modifiers[m]!.level ?? 1) <= level);
  const packs = def.packs.filter((p) => (p.level ?? 1) <= level);
  let pack = 0, guardPack = -1;
  const draw = (): string[] => {
    const mods = [rng.pick(modifiers)];
    const h = def.heights;
    if (!risk && level > h.pairFrom && rng.next() < Math.min(h.pairMax, h.pair * (level - h.pairFrom))) mods.push(rng.pick(modifiers.filter((m) => !mods.includes(m))));
    while (risk && mods.length < data.village.risk.modifiers) mods.push(rng.pick(modifiers.filter((m) => !mods.includes(m))));
    return mods;
  };

  const eliteChance = Math.max(risk ? data.village.risk.eliteChance : 0, Math.min(def.heights.eliteMax, def.eliteChance + def.heights.elite * Math.max(0, level - def.heights.from)));
  const crowd = def.heights.crowd.filter((l) => l <= level).length;

  const placePack = (list: readonly string[], x: number, y: number, guard: boolean): void => {
    pack++;
    // Le renfort copie un monstre de la meute, jamais son meneur.
    const monsters = [...list, ...Array.from({ length: crowd }, () => list[rng.int(1, list.length - 1)]!)];
    const eliteIndex = guard || rng.next() < eliteChance ? 0 : -1;
    monsters.forEach((kind, i) => {
      // En cercle autour du meneur, en évitant les murs.
      let px = x, py = y;
      for (let t = 0; i > 0 && t < 20; t++) {
        const a = rng.range(0, Math.PI * 2), d = rng.range(45, 130);
        px = x + exact.cos(a) * d; py = y + exact.sin(a) * d;
        if (map.clear(x, y, px, py, 28)) break;
        px = x; py = y;
      }
      zone.spawns.push({ kind, x: px, y: py, pack, elite: i === eliteIndex ? draw() : null });
    });
  };

  // Les murs d'abord : le placement des meutes a besoin de la carte complète.
  const markers: { mark: string; room: Room; x: number; y: number }[] = [];
  // Parfois, deux salles voisines n'en font qu'une.
  const pairs = rooms.flatMap((r, i) => (r.kind === 'normal' ? r.links.filter((l) => l > i && rooms[l]!.kind === 'normal').map((l) => [i, l] as const) : []));
  if (!trial && pairs.length > 0 && rng.next() < data.rooms.hallChance) { const [a, b] = rng.pick(pairs); rooms[a]!.hall = b; rooms[b]!.hall = a; }
  const used = new Set<readonly string[]>();
  rooms.forEach((room) => {
    const pool = room.hall !== undefined ? data.rooms.halls : data.rooms[room.kind];
    const doors = room.links.map((l) => [rooms[l]!.gx - room.gx, rooms[l]!.gy - room.gy] as const);
    // Une symétrie au hasard multiplie les variantes ; une même forme ne revient pas dans la zone tant qu'il en reste d'autres.
    let grid: string[][] | null = null;
    for (let t = 0; !grid; t++) {
      const template = rng.pick(t < 40 && room.kind === 'normal' && room.hall === undefined ? pool.filter((p) => !used.has(p)) : pool);
      const turned = turn(template, rng.next() < 0.5, rng.next() < 0.5, rng.next() < 0.5);
      if (!opens(turned, doors)) continue;
      used.add(template);
      grid = turned;
    }
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const mark = grid[j]![i]!;
        const tx = room.gx * size + i, ty = room.gy * size + j;
        map.set(tx, ty, mark === '#', mark === '~');
        if (mark !== '#' && mark !== '.' && mark !== '~') markers.push({ mark, room, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE });
      }
    }
  });
  const mid = (size - 1) / 2;
  for (const room of rooms) {
    for (const link of room.links) {
      const other = rooms[link]!;
      const dx = other.gx - room.gx, dy = other.gy - room.gy, half = room.hall === link ? mid - 1 : 1;
      for (let k = -half; k <= half; k++) {
        const tx = room.gx * size + mid + (dx ? dx * mid : k), ty = room.gy * size + mid + (dy ? dy * mid : k);
        map.set(tx, ty, false);
      }
    }
  }
  for (const { mark, room, x, y } of markers) {
    if (mark === 'S') zone.start = { x, y };
    if (mark === 'X') zone.exit = { x, y };
    if (mark === 'o') zone.obstacles.push({ x, y, r: rng.range(22, 30) });
    if (mark === 'C') zone.chests.push({ x, y, pack: -1 });
    if (mark === 'p') {
      const guard = room.kind === 'chest' || (room.kind === 'exit' && zone.exitPack < 0);
      placePack(room.kind === 'chest' ? def.guards : rng.weighted(packs).monsters, x, y, guard);
      if (room.kind === 'chest') guardPack = pack;
      if (room.kind === 'exit' && guard) zone.exitPack = pack;
    }
  }
  for (const c of zone.chests) c.pack = guardPack;
  if (!trial) placeEvents(data, zone, new Rng(seed ^ 0xe7e), level);
  freeze(data, zone, new Rng(seed ^ 0x1ce));
  shelter(data, zone, new Rng(seed ^ 0x5ade));
  if (!trial) placeScenes(data, zone, new Rng(seed ^ 0x5ce0e), level);
  placeGadgets(data, zone, new Rng(seed ^ 0x9ad9e7), level);
  if (!trial) placeSecrets(data, zone, new Rng(seed ^ 0x5ec2e7), level);
  placeFences(data, zone, new Rng(seed ^ 0xfe9ce));
  return zone;
}

const turn = (template: readonly string[], flipX: boolean, flipY: boolean, swap: boolean): string[][] => template.map((_, j) => template.map((_, i) => {
  const a = flipX ? template.length - 1 - i : i, b = flipY ? template.length - 1 - j : j;
  return swap ? template[a]![b]! : template[b]![a]!;
}));

/** Vrai si toutes les portes demandées et tout ce que contient la salle communiquent. */
export function opens(grid: readonly (readonly string[])[], doors: readonly (readonly [number, number])[]): boolean {
  const size = grid.length, mid = (size - 1) / 2, wall = (m: string | undefined) => m === undefined || m === '#' || m === '~';
  const goals = doors.map(([dx, dy]) => [mid + dx * (mid - 1), mid + dy * (mid - 1)] as const);
  grid.forEach((row, j) => row.forEach((m, i) => { if (!wall(m) && m !== '.' && m !== 'o') goals.push([i, j]); }));
  if (goals.length === 0) return true;
  const seen = new Set<number>(), queue = [goals[0]!];
  for (const [i, j] of queue) {
    if (wall(grid[j]?.[i]) || seen.has(j * size + i)) continue;
    seen.add(j * size + i);
    for (const [dx, dy] of DIRS) queue.push([i + dx, j + dy]);
  }
  return goals.every(([i, j]) => seen.has(j * size + i));
}

/** Région et boss de ce niveau. Le trajet est dans `route.json`. */
export function stretchAt(data: GameData, level: number): Stretch {
  const { start, loop } = data.route, n = Math.floor((level - 1) / Object.values(data.zones)[0]!.zonesPerBoss);
  return start[n] ?? loop[(n - start.length) % loop.length]!;
}

/** Plaques de verglas, sur le sol libre et loin de l'entrée. Le héros y va plus vite, mais y glisse. */
function freeze(data: GameData, zone: Zone, rng: Rng): void {
  const ice = data.zones[zone.id]!.ice;
  if (!ice) return;
  for (const r of zone.rooms) {
    if (r.kind === 'start' || rng.next() >= ice.rooms) continue;
    for (let t = 0; t < 20; t++) {
      const x = (r.gx + rng.range(0.22, 0.78)) * zone.roomSize, y = (r.gy + rng.range(0.22, 0.78)) * zone.roomSize, size = rng.range(ice.min, ice.max);
      const open = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4).every((a) => !zone.map.solidAt(x + exact.cos(a) * size, y + exact.sin(a) * size)) && !zone.map.solidAt(x, y);
      if (!open || exact.hypot(zone.start.x - x, zone.start.y - y) < size + 120 || (zone.camp && exact.hypot(zone.camp.x - x, zone.camp.y - y) < size + 60)) continue;
      (zone.ice ??= []).push({ x, y, r: size });
      break;
    }
  }
}

/** Parasols de la Plage : presque un par salle, sur le sol libre et loin des rochers. */
function shelter(data: GameData, zone: Zone, rng: Rng): void {
  const sun = data.zones[zone.id]!.sun;
  if (!sun) return;
  for (const r of zone.rooms) {
    if (rng.next() >= sun.rooms) continue;
    for (let t = 0; t < 30; t++) {
      const x = (r.gx + rng.range(0.2, 0.8)) * zone.roomSize, y = (r.gy + rng.range(0.2, 0.8)) * zone.roomSize, size = rng.range(sun.min, sun.max);
      const open = !zone.map.solidAt(x, y) && Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4).every((a) => !zone.map.solidAt(x + exact.cos(a) * 70, y + exact.sin(a) * 70));
      const props = [...zone.obstacles, ...zone.chests, zone.exit, zone.start, ...(zone.altar ? [zone.altar] : [])];
      if (zone.cart) props.push(zone.cart[0]!, zone.cart[zone.cart.length - 1]!);
      if (zone.hunt) props.push(...zone.hunt);
      const court = zone.volley && offCourt(zone.volley, { x, y }), { length, width } = data.events.summer.volley;
      if (!open || props.some((o) => exact.hypot(o.x - x, o.y - y) < 80) || (court && Math.abs(court.u) < length + size && Math.abs(court.v) < width + size)) continue;
      (zone.shade ??= []).push({ x, y, r: size });
      break;
    }
  }
}

/** Antre du boss : une seule grande salle, quatre rochers, la sortie derrière lui. */
export function generateLair(data: GameData, id: string, seed: number, level = 1, chosen?: string): Zone {
  const def = data.zones[id];
  if (!def) throw new Error(`Zone inconnue : ${id}`);
  const rng = new Rng(seed ^ 0xb055);
  const template = data.rooms.boss;
  const here = stretchAt(data, level);
  const boss = chosen ?? (here.zone === id ? here : [...data.route.start, ...data.route.loop].find((s) => s.zone === id)!).boss;
  const size = template.length;
  const map = new TileMap(size, size);
  const middle = (size / 2) * TILE;
  const zone: Zone = {
    id, map, roomSize: size * TILE, rooms: [{ gx: 0, gy: 0, kind: 'exit', links: [] }],
    start: { x: 0, y: 0 }, exit: { x: 0, y: 0 }, exitPack: 1, boss: { id: boss, x: middle, y: middle }, chests: [], obstacles: [], spawns: [],
  };
  template.forEach((row, ty) => [...row].forEach((mark, tx) => {
    const x = (tx + 0.5) * TILE, y = (ty + 0.5) * TILE;
    map.set(tx, ty, mark === '#');
    if (mark === 'S') zone.start = { x, y };
    if (mark === 'X') zone.exit = { x, y };
    if (mark === 'o') zone.obstacles.push({ x, y, r: rng.range(26, 32) });
  }));
  // Le lac d'Odile : une piste au centre, et quatre plaques entre les rochers.
  if (boss === 'odile') zone.ice = [[0, 0, 150], [-1, -1, 120], [1, -1, 120], [-1, 1, 120], [1, 1, 120]].map(([x, y, r]) => ({ x: middle + x! * 215, y: middle + y! * 215, r: r! }));
  // La terrasse de Bernard : quatre parasols entre les rochers.
  if (def.sun) zone.shade = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => ({ x: middle + x! * 205, y: middle + y! * 205, r: def.sun!.max }));
  return zone;
}

/** Étape de la partie : des zones de plus en plus dures, et un boss à la fin de chaque série. */
export function stageAt(stage: number, zonesPerBoss: number): { level: number; boss: boolean } {
  const cycle = zonesPerBoss + 1;
  const boss = stage % cycle === zonesPerBoss;
  return { boss, level: stage - Math.floor(stage / cycle) + (boss ? 0 : 1) };
}

/** Première étape de ce niveau. */
export function stageFor(level: number, zonesPerBoss: number, boss = false): number {
  return level - 1 + Math.floor((level - 1) / zonesPerBoss) + (boss ? zonesPerBoss - ((level - 1) % zonesPerBoss) : 0);
}
