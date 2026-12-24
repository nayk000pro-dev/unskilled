import * as exact from './exact';
import type { GameData } from '../data';
import type { JumpDef } from '../data/schemas';
import { TILE, type TileMap } from './map';
import type { Rng } from './rng';
import type { Enemy, Obstacle } from './types';
import type { World } from './world';
import type { Zone } from './zone';

/**
 * Le saut et les murets. Réglages dans `jump.json`.
 * On ne saute que ce qui est bas : murets et petits rochers. Une haie, une maison, un barrage ou l'eau restent infranchissables.
 */
interface Point { x: number; y: number }
/** Saut en cours. `over` : il franchit quelque chose, sa trajectoire est fixée et les collisions attendent l'arrivée. */
export interface Jump { t: number; time: number; vx: number; vy: number; over: boolean }

const STEP = 6;
/** Écarts essayés de part et d'autre de la direction demandée. */
const TURNS = [0, 0.4, -0.4, 0.7, -0.7, 1, -1];

/** Endroit où l'on retombe après l'obstacle bas qui se trouve devant, ou rien s'il n'y en a pas ou si l'arrivée n'est pas libre. */
export function landing(map: TileMap, obstacles: readonly Obstacle[], from: Point, angle: number, r: number, def: JumpDef): Point | null {
  const small = obstacles.filter((o) => !o.bare && o.r <= def.rock), big = obstacles.filter((o) => o.bare || o.r > def.rock);
  const touches = (list: readonly Obstacle[], p: Point, margin: number) => list.some((o) => exact.hypot(o.x - p.x, o.y - p.y) < o.r + margin);
  for (const turn of TURNS) {
    const a = angle + (turn * def.tolerance * Math.PI) / 180, cos = exact.cos(a), sin = exact.sin(a);
    let crossed = false;
    for (let s = STEP; s <= def.reach; s += STEP) {
      const p = { x: from.x + cos * s, y: from.y + sin * s };
      // Rien de haut sur le chemin, même du bout de l'épaule.
      if ([0, -0.7, 0.7].some((k) => map.wallAt(p.x - sin * r * k, p.y + cos * r * k)) || touches(big, p, r * 0.7)) break;
      if (map.fenceAt(p.x, p.y) || touches(small, p, r * 0.6)) { crossed = true; continue; }
      if (!crossed && s > def.ahead + r) break;
      if (crossed && !map.collide({ ...p }, r + 1) && !touches(obstacles, p, r + 1) && map.reachable(p.x, p.y)) return p;
    }
  }
  return null;
}

/** Saut du héros : par-dessus l'obstacle devant lui, sinon un simple bond dans sa course. */
export function jump(w: World, dx: number, dy: number, pace: number): void {
  const h = w.hero, def = w.data.jump.hero;
  const angle = dx || dy ? exact.atan2(dy, dx) : h.aim;
  const to = w.zone ? landing(w.zone.map, w.obstacles, h, angle, w.character.hero.radius, def) : null;
  h.jump = to
    ? { t: 0, time: def.time, vx: (to.x - h.x) / def.time, vy: (to.y - h.y) / def.time, over: true }
    : { t: 0, time: def.time, vx: dx * pace, vy: dy * pace, over: false };
  h.jumpBuffer = 0;
  h.slideX = h.slideY = 0;
  w.events.push({ type: 'jump', x: h.x, y: h.y });
}

/** Vrai tant que le héros est en l'air au-dessus d'un obstacle : aucune collision. */
export function flying(w: World, dt: number): boolean {
  const h = w.hero, j = h.jump;
  if (!j) return false;
  const span = Math.min(dt, j.time - j.t);
  h.x += j.vx * span; h.y += j.vy * span;
  j.t += dt;
  if (j.t < j.time) return j.over;
  h.jump = null;
  h.jumpRest = w.data.jump.hero.rest;
  w.events.push({ type: 'landed', x: h.x, y: h.y });
  return false;
}

/** Un ennemi dont le chemin n'est coupé que par un muret va droit dessus et saute. Vrai s'il s'en est chargé ; sinon il contourne. */
export function vaults(w: World, e: Enemy, nx: number, ny: number, d: number): 'jump' | 'run' | null {
  const def = w.data.jump.enemies, map = w.zone?.map;
  if (!map || d > def.sight || !map.hurdles(e.x, e.y, w.hero.x, w.hero.y)) return null;
  const r = e.def.radius;
  if (![0, -0.7, 0.7].some((k) => map.fenceAt(e.x + nx * (r + def.ahead) - ny * r * k, e.y + ny * (r + def.ahead) + nx * r * k))) return 'run';
  if ((e.vaultRest ?? 0) > 0) return null;
  const to = landing(map, w.obstacles, e, exact.atan2(ny, nx), r, def);
  if (!to) { e.vaultRest = def.rest; return null; }
  e.vault = { t: 0, time: def.time, vx: (to.x - e.x) / def.time, vy: (to.y - e.y) / def.time, over: true };
  w.events.push({ type: 'vaulted', x: e.x, y: e.y });
  return 'jump';
}

/** Fait avancer le saut d'un ennemi. Vrai tant qu'il est en l'air. */
export function vaulting(w: World, e: Enemy, dt: number): boolean {
  const v = e.vault, def = w.data.jump.enemies;
  if (!v) { if (e.vaultRest) e.vaultRest = Math.max(0, e.vaultRest - dt); return false; }
  // Interrompu en plein vol : les collisions le ramènent du bon côté.
  if (e.state !== 'approach') { delete e.vault; return false; }
  const span = Math.min(dt, v.time - v.t);
  e.x += v.vx * span; e.y += v.vy * span;
  e.vx = e.vy = 0;
  v.t += dt;
  if (v.t < v.time) return true;
  delete e.vault;
  e.vaultRest = def.rest;
  e.cooldown = Math.max(e.cooldown, def.calm);
  return false;
}

/** Hauteur au-dessus du sol, de 0 à 1. */
export const height = (j: Jump | null | undefined): number => (j ? exact.sin(Math.min(1, j.t / j.time) * Math.PI) : 0);

/**
 * Murets : de courts alignements au milieu des salles. Chacun garde une case libre tout autour,
 * si bien que la salle entière se parcourt aussi sans sauter.
 */
export function placeFences(data: GameData, zone: Zone, rng: Rng): void {
  const def = data.jump.fences, { map } = zone, size = zone.roomSize / TILE;
  const keep: Point[] = [zone.start, zone.exit, ...zone.spawns, ...zone.chests, ...zone.obstacles, ...(zone.heaps ?? []), ...(zone.shade ?? []), ...(zone.hunt ?? [])];
  const line = (a: Point, b: Point) => { const n = Math.ceil(exact.hypot(b.x - a.x, b.y - a.y) / 40) || 1; for (let i = 0; i <= n; i++) keep.push({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n }); };
  const path = (list: readonly Point[] = [], loop = false) => list.forEach((p, i) => { const q = list[i + 1] ?? (loop ? list[0] : undefined); if (q) line(p, q); });
  path(zone.race); path(zone.cart);
  for (const s of zone.scenes ?? []) { keep.push(s, ...(s.later ?? [])); path(s.track, true); }
  for (const g of zone.gadgets ?? []) { keep.push(...g.spots); if (g.lane) line(g.lane, { x: g.lane.toX, y: g.lane.toY }); }
  if (zone.secrets?.riddle) keep.push(zone.secrets.riddle, ...zone.secrets.riddle.spots);
  // Ces événements ont besoin de toute la salle.
  const busy = [zone.altar, zone.ball, zone.camp, zone.volley].filter((p) => !!p);
  for (const r of zone.rooms) {
    if (busy.some((p) => Math.floor(p.x / zone.roomSize) === r.gx && Math.floor(p.y / zone.roomSize) === r.gy)) continue;
    if (rng.next() >= def.rooms) continue;
    let left = rng.int(1, def.most);
    for (let t = 0; t < def.tries && left > 0; t++) {
      const flat = rng.next() < 0.5, long = rng.int(def.short, def.long);
      const tx = r.gx * size + rng.int(3, size - 4 - (flat ? long - 1 : 0)), ty = r.gy * size + rng.int(3, size - 4 - (flat ? 0 : long - 1));
      const cells = Array.from({ length: long }, (_, i) => ({ tx: tx + (flat ? i : 0), ty: ty + (flat ? 0 : i) }));
      const open = cells.every((c) => {
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (map.isSolid(c.tx + i, c.ty + j)) return false;
        const x = (c.tx + 0.5) * TILE, y = (c.ty + 0.5) * TILE;
        return keep.every((p) => exact.hypot(p.x - x, p.y - y) > def.clear) && (zone.ice ?? []).every((p) => exact.hypot(p.x - x, p.y - y) > p.r + TILE * 0.75);
      });
      if (!open) continue;
      for (const c of cells) map.setFence(c.tx, c.ty);
      (zone.fences ??= []).push({ cells, flat });
      left--;
    }
  }
}
